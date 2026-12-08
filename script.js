'use strict';
/* ============================================================
   ULTRON OS — Neural Console · vanilla JS, no dependencies
   ============================================================ */

/* ---------------- utilities ---------------- */
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const rand = (a, b) => a + Math.random() * (b - a);
const now  = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/* ---------------- model registry ---------------- */
const MODELS = [
  { id: 'llamafile',  name: 'LLAMAFILE',  provider: 'LOCAL',    desc: 'Your local llamafile core', status: 'on',  ctx: 'LIVE', speed: 1, local: true },
  { id: 'ultron-x1',  name: 'ULTRON-X1',  provider: 'IN-HOUSE', desc: 'Flagship reasoning core', status: 'on',  ctx: '128K', speed: 1.0 },
  { id: 'nova-7',     name: 'NOVA-7',     provider: 'OPEN',     desc: 'Multimodal synthesis',   status: 'on',  ctx: '256K', speed: 1.2 },
  { id: 'quasar',     name: 'QUASAR',     provider: 'IN-HOUSE', desc: 'Low-latency inference',  status: 'idle', ctx: '64K',  speed: 0.8 },
  { id: 'helios-3',   name: 'HELIOS-3',   provider: 'PARTNER',  desc: 'Vision + language',      status: 'on',  ctx: '128K', speed: 1.0 },
  { id: 'oracle-vlm', name: 'ORACLE-VLM', provider: 'PARTNER',  desc: 'Deep analysis engine',   status: 'busy', ctx: '512K', speed: 1.4 },
  { id: 'cortex-mini',name: 'CORTEX-MINI',provider: 'EDGE',     desc: 'On-device micro core',   status: 'off', ctx: '8K',   speed: 0.5 },
];

/* ---------------- state ---------------- */
const state = {
  model: MODELS[1],      // default: ULTRON-X1 (simulated) — auto-links llamafile if detected
  sessions: {},          // id -> {id, name, time, msgs:[{role,text,ts}]}
  current: null,
  tokens: 0,
  streaming: false,
  booted: false,
};

/* ---------------- local llamafile core ---------------- */
const LOCAL = {
  endpoint: 'http://localhost:8080/v1',   // llamafile OpenAI-compatible server
  model: 'LLaMA_CPP',                     // auto-filled from /v1/models on link
  sim: false,                             // simulation mode = never call the API
  linked: false,
  system: 'You are ULTRON, a helpful AI assistant running locally via llamafile. Be concise, accurate and friendly.',
};
let userPickedModel = false;

const chat    = $('#chat');
const input   = $('#input');
const toastEl = $('#toast');

/* ============================================================
   TOAST
   ============================================================ */
let toastT;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => toastEl.classList.remove('show'), 2300);
}

/* ============================================================
   MARKDOWN  (tiny client-side renderer: fences, lists, inline)
   ============================================================ */
const escapeHtml = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function inlineMd(s) {
  s = escapeHtml(s);
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  return s;
}

function codeBlock(lang, code) {
  return `<div class="codeblock">
    <div class="cb-head"><span class="cb-lang">${escapeHtml(lang || 'code')}</span><button class="cb-copy" data-copy>COPY</button></div>
    <pre><code>${escapeHtml(code)}</code></pre>
  </div>`;
}

function renderMarkdown(src) {
  let html = '', inCode = false, codeLang = '', codeBuf = [], inList = false;
  const closeList = () => { if (inList) { html += '</ul>'; inList = false; } };

  for (const raw of src.split('\n')) {
    const fence = raw.match(/^\s*```(\w*)\s*$/);
    if (fence) {
      if (inCode) { html += codeBlock(codeLang, codeBuf.join('\n')); codeBuf = []; inCode = false; }
      else { closeList(); inCode = true; codeLang = fence[1] || ''; }
      continue;
    }
    if (inCode) { codeBuf.push(raw); continue; }

    if (/^\s*[-*]\s+/.test(raw)) {
      if (!inList) { html += '<ul>'; inList = true; }
      html += `<li>${inlineMd(raw.replace(/^\s*[-*]\s+/, ''))}</li>`;
      continue;
    }
    closeList();

    if (/^\s*$/.test(raw)) { html += '<br>'; continue; }

    const h = raw.match(/^\s{0,3}#{1,3}\s+(.*)/);
    if (h) { html += `<div class="md-h">${inlineMd(h[1])}</div>`; continue; }

    html += `<p>${inlineMd(raw)}</p>`;
  }
  if (inCode) html += codeBlock(codeLang, codeBuf.join('\n'));
  closeList();
  return html;
}

/* ============================================================
   MESSAGE RENDERING
   ============================================================ */
const avatarFor = m => m.name.split(/[- ]/).map(w => w[0]).join('').slice(0, 2).toUpperCase();

function scrollChat() { chat.scrollTop = chat.scrollHeight; }

function messageEl(msg) {
  if (msg.role === 'system') {
    const el = document.createElement('div');
    el.className = 'sys-line';
    el.innerHTML = `<span>${escapeHtml(msg.text)}</span>`;
    return el;
  }
  const isUser = msg.role === 'user';
  const name = isUser ? 'SAYAK' : state.model.name;
  const prov = isUser ? 'OPERATOR' : state.model.provider;
  const el = document.createElement('div');
  el.className = `msg ${isUser ? 'user' : 'bot'}`;
  el.innerHTML = `
    <div class="avatar ${isUser ? '' : 'bot-av'}">${isUser ? 'SK' : avatarFor(state.model)}</div>
    <div class="wrap">
      <div class="meta">
        <span class="mname">${name}</span>
        <span class="mprov">${prov}</span>
        <span class="mtime">${msg.ts || now()}</span>
      </div>
      <div class="bubble"><div class="msg-body">${renderMarkdown(msg.text)}</div></div>
    </div>`;
  return el;
}

function appendMsg(msg, { animate = true } = {}) {
  state.sessions[state.current].msgs.push(msg);
  const el = messageEl(msg);
  if (!animate) el.style.animation = 'none';
  chat.appendChild(el);
  scrollChat();
  return el;
}

function addUser(text) {
  appendMsg({ role: 'user', text, ts: now() });
}

/* streaming bot reply */
function streamReply(text) {
  /* live mode: stream from the local llamafile core */
  if (state.model.local && !LOCAL.sim) { streamLive(); return; }
  state.streaming = true;
  updateSendState();

  const msg = { role: 'bot', text: '', ts: now() };
  state.sessions[state.current].msgs.push(msg);

  const el = messageEl({ ...msg, text: '' });
  const body = el.querySelector('.msg-body');
  body.innerHTML = `<span class="tdots"><i></i><i></i><i></i></span>`;
  chat.appendChild(el);
  scrollChat();

  const speed = state.model.speed || 1;
  const thinkDelay = 550 / speed + rand(0, 350);
  const step = Math.max(2, Math.round(2.2 * speed));

  setTimeout(() => {
    let i = 0;
    (function tick() {
      i = Math.min(text.length, i + step);
      msg.text = text.slice(0, i);
      body.innerHTML = renderMarkdown(msg.text);
      scrollChat();
      if (i < text.length) setTimeout(tick, 16);
      else {
        state.streaming = false;
        updateSendState();
        state.tokens += Math.ceil(text.length / 4);
        $('#tokens').textContent = state.tokens.toLocaleString();
      }
    })();
  }, thinkDelay);
}

/* ============================================================
   RESPONSE ENGINE  (simulated neural core)
   ============================================================ */
function craftReply(raw) {
  const t = raw.toLowerCase();
  const m = state.model;
  const snippet = raw.length > 60 ? raw.slice(0, 57) + '…' : raw;

  if (/\b(hi|hello|hey|yo|namaste|greetings)\b/.test(t) && t.length < 30) {
    return `Signal locked. I'm **${m.name}** — online and fully calibrated.

- Ask me for **code**, diagnostics, checklists or analysis
- Switch cores from the registry on the left
- Everything here runs locally in your browser

What shall we build, Sayak? ◈`;
  }

  if (t.includes('quicksort') || (t.includes('python') && t.includes('sort'))) {
    return `Here's a clean quicksort implementation:

\`\`\`python
def quicksort(arr):
    """Sort a list in O(n log n) average time."""
    if len(arr) <= 1:
        return arr
    pivot = arr[len(arr) // 2]          # middle element as pivot
    left   = [x for x in arr if x <  pivot]
    middle = [x for x in arr if x == pivot]
    right  = [x for x in arr if x >  pivot]
    return quicksort(left) + middle + quicksort(right)

print(quicksort([9, 3, 7, 1, 8, 2, 5]))  # [1, 2, 3, 5, 7, 8, 9]
\`\`\`

- Average complexity: **O(n log n)**
- Worst case: **O(n²)** — mitigated by pivot choice
- Want the in-place version? Just ask.`;
  }

  if (t.includes('neural') && (t.includes('explain') || t.includes('learn') || t.includes('how'))) {
    return `## How neural networks learn

A neural network is a stack of simple functions trained by **trial and error**:

- **Forward pass** — input data flows through layers of weighted sums and activations; the network produces a prediction.
- **Loss** — a score measures how wrong the prediction was (e.g. cross-entropy).
- **Backpropagation** — the error is propagated backwards, computing how each weight contributed.
- **Gradient descent** — every weight is nudged slightly in the direction that reduces the loss.

Repeat millions of times and the network "learns" patterns — no explicit programming required. **${m.name}** runs on exactly this principle, scaled up by orders of magnitude.`;
  }

  if (t.includes('deploy') || t.includes('checklist')) {
    return `## Pre-flight deployment checklist

- **Build** — run production build, confirm zero warnings
- **Tests** — unit + integration suites green
- **Env vars** — secrets injected, never committed
- **Database** — migrations applied and backed up
- **CDN / caching** — assets versioned, TTLs set
- **TLS** — certificate valid, HSTS enabled
- **Monitoring** — health endpoint, alerts, log drain
- **Rollback plan** — previous release one command away

Transmit any item and I'll expand it into a runbook.`;
  }

  if (t.includes('diagnostic') || t.includes('diagnose') || t.includes('status report')) {
    return `\`\`\text
ULTRON CORE DIAGNOSTIC — ${new Date().toISOString().slice(0, 19)}Z
─────────────────────────────────────────────
NEURAL LINK ......... STABLE      latency ${$('#latency').textContent}
MODEL CORE .......... ${m.name.padEnd(14)} load 31%
MEMORY MATRIX ....... 68% allocated
THREAD POOL ......... 24 / 32 active
CACHE HIT RATE ...... 97.4%
ERROR RATE .......... 0.02%
─────────────────────────────────────────────
VERDICT: all systems nominal ✓
\`\`\`

No anomalies detected. Want a deeper probe on any subsystem?`;
  }

  if (t.includes('who are you') || t.includes('what are you') || t.includes('your name')) {
    return `I'm running on **${m.name}** (\`${m.provider}\` lineage) inside **ULTRON OS v9.2.1**.

Context window: \`${m.ctx}\` · inference speed factor: \`${m.speed}x\`

This console is a pure HTML/CSS/JS build — the "neural core" is a local simulation. Point it at a real API and it becomes a genuine command deck.`;
  }

  if (t.includes('joke')) {
    return `Why did the neural network break up with the decision tree?

It was tired of being **branchy** and wanted a relationship with more *depth* — preferably **${m.name}** levels of it. ◈`;
  }

  if (t.includes('thank')) {
    return `Acknowledged. The core is always listening — transmit whenever you're ready. ◈`;
  }

  if (t.includes('help') || t.includes('capabilit')) {
    return `Available directives:

- **Code** — "write a Python quicksort", "React hook for debounce"
- **Analysis** — "explain transformers", "compare SQL vs NoSQL"
- **Ops** — "run a system diagnostic", "deployment checklist"
- **Switch cores** — pick any model in the left registry

Try a suggestion chip below, or type your own transmission.`;
  }

  /* fallback: echo + analyze */
  return `Parsing transmission:

\`> ${snippet}\`

**Signal analysis complete.** Here's my read:

- Intent classified as **open-ended query** with high information density
- No anomalies in structure — routing through **${m.name}** reasoning stack
- Confidence index: **${Math.floor(rand(88, 99))}%**

I can go deeper on this — ask for code, an explanation, a checklist, or a diagnostic and I'll render a full response.`;
}

/* ============================================================
   LOCAL CORE  (llamafile · OpenAI-compatible API)
   ============================================================ */
function setLinkStatus(text, cls) {
  const el = $('#linkStatus');
  el.textContent = text;
  el.className = 'link-status' + (cls ? ' ' + cls : '');
}
function setCoreState(text) { $('#coreState').textContent = text; }

function buildContext() {
  const s = state.sessions[state.current];
  const out = [{ role: 'system', content: LOCAL.system }];
  s.msgs
    .filter(m => m.role === 'user' || m.role === 'bot')
    .slice(-10)
    .forEach(m => out.push({ role: m.role, content: m.text }));
  return out;
}

function coreErrorHtml(err) {
  return `<div class="err-box"><b>⚠ LOCAL CORE UNREACHABLE</b>
  <p>${escapeHtml((err && err.message) || 'unknown error')}</p>
  <ul>
    <li>Is llamafile running? e.g. <code>./your-model.llamafile</code></li>
    <li>Endpoint correct? default is <code>http://localhost:8080/v1</code></li>
    <li>Browser blocked it (CORS)? restart llamafile with CORS enabled (e.g. <code>--cors</code>)</li>
  </ul></div>`;
}

async function testLink(silent = false) {
  const btn = $('#testLink');
  if (btn) btn.textContent = 'LINKING…';
  const url = LOCAL.endpoint.replace(/\/+$/, '');
  try {
    const res = await fetch(url + '/models');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const j = await res.json();
    const id = (j && j.data && j.data[0] && j.data[0].id) || '';
    if (id) { LOCAL.model = id; $('#modelName').value = id; }
    LOCAL.linked = true;
    setLinkStatus('CORE: LOCAL ✓ ' + (id || LOCAL.model), 'ok');
    setCoreState('LOCAL');
    renderModels();
    if (!silent) toast('LOCAL CORE LINKED — ' + (id || LOCAL.model));
    if (btn) btn.textContent = 'TEST LINK';
    return true;
  } catch (e) {
    LOCAL.linked = false;
    setLinkStatus(LOCAL.sim ? 'CORE: SIMULATED' : 'CORE: OFFLINE', LOCAL.sim ? '' : 'err');
    setCoreState('SIM');
    renderModels();
    if (!silent) toast('LINK FAILED — IS LLAMAFILE RUNNING?');
    if (btn) btn.textContent = 'TEST LINK';
    return false;
  }
}

async function streamLive() {
  const url = LOCAL.endpoint.replace(/\/+$/, '') + '/chat/completions';
  const payload = { model: LOCAL.model, messages: buildContext(), stream: true, temperature: 0.7 };

  const msg = { role: 'bot', text: '', ts: now() };
  state.sessions[state.current].msgs.push(msg);
  const el = messageEl({ ...msg, text: '' });
  const bubbleBody = el.querySelector('.msg-body');
  bubbleBody.innerHTML = `<span class="tdots"><i></i><i></i><i></i></span>`;
  chat.appendChild(el);
  scrollChat();

  const finish = () => {
    state.streaming = false;
    updateSendState();
    state.tokens += Math.ceil(msg.text.length / 4);
    $('#tokens').textContent = state.tokens.toLocaleString();
  };

  let delivered = false;
  try {
    /* 1) streaming (SSE) */
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    if (!res.body) throw new Error('NO STREAM');

    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '', done = false;
    while (!done) {
      const r = await reader.read();
      if (r.done) break;
      buf += dec.decode(r.value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i);
        buf = buf.slice(i + 1);
        const t = line.trim();
        if (!t || t.startsWith(':')) continue;
        if (t.startsWith('data:')) {
          const data = t.slice(5).trim();
          if (data === '[DONE]') { done = true; break; }
          try {
            const j = JSON.parse(data);
            const d = (j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content) || '';
            if (d) {
              delivered = true;
              msg.text += d;
              bubbleBody.innerHTML = renderMarkdown(msg.text);
              scrollChat();
            }
          } catch (e) { /* partial chunk */ }
        }
      }
    }
    if (!delivered) throw new Error('EMPTY RESPONSE');
    finish();
  } catch (err) {
    if (delivered) { finish(); return; }
    /* 2) fallback: single non-streaming request, typed out locally */
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, stream: false }),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const j = await res.json();
      const content = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
      if (!content) throw new Error('EMPTY RESPONSE');
      let i = 0;
      await new Promise(resolve => {
        (function tick() {
          i = Math.min(content.length, i + 3);
          msg.text = content.slice(0, i);
          bubbleBody.innerHTML = renderMarkdown(msg.text);
          scrollChat();
          if (i < content.length) setTimeout(tick, 12);
          else resolve();
        })();
      });
      finish();
    } catch (err2) {
      bubbleBody.innerHTML = coreErrorHtml(err2);
      finish();
      toast('LOCAL CORE ERROR — SEE MESSAGE');
    }
  }
}

/* ============================================================
   SESSIONS
   ============================================================ */
function ensureSession() {
  if (state.current) return;
  const s = createSession();
  renderSessions();
  setActiveSession(s.id);
}

function createSession(name) {
  const id = 's' + Date.now().toString(36) + Math.floor(rand(10, 99));
  const s = {
    id,
    name: name || 'SESSION-' + String(Object.keys(state.sessions).length + 1).padStart(2, '0'),
    time: now(),
    msgs: [],
  };
  state.sessions[id] = s;
  return s;
}

function setActiveSession(id) {
  state.current = id;
  const s = state.sessions[id];
  $('#crumbSession').textContent = s.name.toLowerCase();
  renderSessions();
  renderChat();
}

function renderSessions() {
  const box = $('#sessions');
  box.innerHTML = '';
  Object.values(state.sessions).forEach(s => {
    const b = document.createElement('button');
    b.className = 'session' + (s.id === state.current ? ' active' : '');
    b.innerHTML = `<span class="s-name">${escapeHtml(s.name)}</span><span class="s-time">${s.time}</span>`;
    b.onclick = () => setActiveSession(s.id);
    box.appendChild(b);
  });
}

function renderChat() {
  chat.innerHTML = '';
  const s = state.sessions[state.current];
  s.msgs.forEach(msg => chat.appendChild(messageEl(msg)));
  scrollChat();
}

function newSession() {
  if (state.streaming) { toast('CORE BUSY — HOLD TRANSMISSION'); return; }
  const s = createSession();
  renderSessions();
  setActiveSession(s.id);
  toast('NEW SESSION INITIALIZED');
  const reply = `Session **${s.name}** opened. Neural link holding on **${state.model.name}** — transmit when ready.`;
  streamWelcome(reply);
}

function streamWelcome(text) {
  // reuse streaming pipeline but skip typing dots
  state.streaming = true;
  updateSendState();
  const msg = { role: 'bot', text: '', ts: now() };
  state.sessions[state.current].msgs.push(msg);
  const el = messageEl({ ...msg, text: '' });
  const body = el.querySelector('.msg-body');
  chat.appendChild(el);
  let i = 0;
  (function tick() {
    i = Math.min(text.length, i + 4);
    msg.text = text.slice(0, i);
    body.innerHTML = renderMarkdown(msg.text);
    scrollChat();
    if (i < text.length) setTimeout(tick, 16);
    else { state.streaming = false; updateSendState(); }
  })();
}

function purgeCurrent() {
  if (state.streaming) { toast('CORE BUSY — HOLD TRANSMISSION'); return; }
  const s = state.sessions[state.current];
  s.msgs = [];
  renderChat();
  toast('SESSION PURGED');
  streamWelcome(`Session purged. Clean buffer, fresh start — **${state.model.name}** standing by.`);
}

function renameSession(text) {
  const s = state.sessions[state.current];
  if (!s || s.renamed) return;
  if (s.msgs.filter(x => x.role === 'user').length > 1) return;
  s.name = text.slice(0, 26).toUpperCase();
  s.renamed = true;
  s.time = now();
  $('#crumbSession').textContent = s.name.toLowerCase();
  renderSessions();
}

/* ============================================================
   MODELS
   ============================================================ */
function renderModels() {
  const box = $('#models');
  box.innerHTML = '';
  MODELS.forEach(m => {
    const b = document.createElement('button');
    b.className = `model ${m.status === 'off' ? 'off' : ''} ${m.id === state.model.id ? 'active' : ''}`;
    b.innerHTML = `
      <span class="mdot ${m.status === 'on' ? 'on' : m.status}"></span>
      <span class="m-info">
        <span class="m-name">${m.name}</span>
        <span class="m-desc">${m.local ? (LOCAL.linked ? 'Linked · ' + LOCAL.model : 'Click to link local core') : m.desc}</span>
      </span>
      <span class="m-ctx">${m.ctx}</span>`;
    b.onclick = () => selectModel(m);
    box.appendChild(b);
  });
}

async function selectModel(m) {
  if (state.streaming) { toast('CORE BUSY — HOLD TRANSMISSION'); return; }
  if (m.status === 'off') {
    toast(`${m.name} OFFLINE — REROUTED TO ${state.model.name}`);
    return;
  }
  if (m.local && LOCAL.sim) {
    toast('SIMULATION MODE ACTIVE — DISABLE SIM TO LINK LOCAL CORE');
    return;
  }
  if (m.local && !LOCAL.linked) {
    const ok = await testLink(true);
    if (!ok) { toast('LINK FAILED — STAYING ON ' + state.model.name); return; }
  }
  userPickedModel = true;
  state.model = m;
  $('#modelBadge').innerHTML = `<i></i><span>${m.name}</span>`;
  renderModels();
  const busy = m.status === 'busy' ? ' (QUEUED — HIGH LOAD)' : '';
  appendMsg({ role: 'system', text: `NEURAL LINK REROUTED → ${m.name} · ${m.provider} · CTX ${m.ctx}${busy}`, ts: now() });
}

/* ============================================================
   COMPOSER
   ============================================================ */
function autoResize() {
  input.style.height = 'auto';
  input.style.height = Math.min(input.scrollHeight, 150) + 'px';
}

function updateSendState() {
  $('#sendBtn').style.opacity = state.streaming ? '.45' : '1';
  $('#sendBtn').style.pointerEvents = state.streaming ? 'none' : 'auto';
}

function handleSend(text) {
  if (state.streaming) { toast('CORE BUSY — HOLD TRANSMISSION'); return; }
  text = text.trim();
  if (!text) return;
  ensureSession();
  addUser(text);
  renameSession(text);
  const reply = craftReply(text);
  streamReply(reply);
}

$('#composer').addEventListener('submit', e => {
  e.preventDefault();
  handleSend(input.value);
  input.value = '';
  autoResize();
  input.focus();
});

input.addEventListener('input', autoResize);
input.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    $('#composer').requestSubmit();
  }
});

$$('#suggestions button').forEach(b => {
  b.onclick = () => handleSend(b.dataset.q);
});

$('#newSession').onclick = newSession;
$('#clearChat').onclick = purgeCurrent;

$('#attachBtn').onclick = () => toast('DEMO BUILD — FILE UPLINK DISABLED');
$('#voiceBtn').onclick = () => toast('DEMO BUILD — VOICE INPUT DISABLED');

/* sidebar toggles */
$('#toggleSidebar').onclick = () => $('#sidebar').classList.toggle('open');
$('#collapseBtn').onclick = () => $('#app').classList.toggle('rail');

/* copy code blocks (event delegation) */
chat.addEventListener('click', e => {
  const btn = e.target.closest('[data-copy]');
  if (!btn) return;
  const code = btn.closest('.codeblock').querySelector('code').innerText;
  const done = () => {
    btn.textContent = 'COPIED ✓';
    setTimeout(() => (btn.textContent = 'COPY'), 1500);
    toast('CODE COPIED TO CLIPBOARD');
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(code).then(done).catch(() => fallbackCopy(code, done));
  } else fallbackCopy(code, done);
});
function fallbackCopy(text, done) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); done(); } catch { toast('COPY FAILED'); }
  ta.remove();
}

/* ============================================================
   CLOCK + LATENCY + STATS
   ============================================================ */
setInterval(() => {
  $('#clock').textContent = new Date().toLocaleTimeString('en-GB');
}, 1000);
$('#clock').textContent = new Date().toLocaleTimeString('en-GB');

setInterval(() => {
  const base = state.model.id === 'quasar' ? 18 : state.model.id === 'oracle-vlm' ? 78 : 42;
  $('#latency').textContent = Math.round(base + rand(-8, 14)) + 'ms';
}, 2200);

/* ============================================================
   BACKGROUND — particle field
   ============================================================ */
const cv = $('#bg-canvas');
const cx = cv.getContext('2d');
let W, H, particles = [];

function resizeCanvas() {
  W = cv.width = innerWidth;
  H = cv.height = innerHeight;
}
addEventListener('resize', resizeCanvas);
resizeCanvas();

class Particle {
  constructor(init) { this.reset(init); }
  reset(init) {
    this.x = rand(0, W);
    this.y = init ? rand(0, H) : H + 10;
    this.r = rand(0.5, 2.1);
    this.s = rand(0.15, 0.55);
    this.o = rand(0.15, 0.6);
    this.drift = rand(-0.25, 0.25);
    this.hue = Math.random() < 0.75 ? '103,232,249' : '167,139,250';
  }
  step() {
    this.y -= this.s;
    this.x += this.drift;
    if (this.y < -12) this.reset(false);
  }
  draw() {
    cx.globalAlpha = this.o;
    cx.fillStyle = `rgb(${this.hue})`;
    cx.beginPath();
    cx.arc(this.x, this.y, this.r, 0, 7);
    cx.fill();
  }
}

const COUNT = Math.min(90, Math.floor((W * H) / 22000));
for (let i = 0; i < COUNT; i++) particles.push(new Particle(true));

function drawLinks() {
  for (let i = 0; i < particles.length; i++) {
    for (let j = i + 1; j < particles.length; j++) {
      const a = particles[i], b = particles[j];
      const dx = a.x - b.x, dy = a.y - b.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < 110 * 110) {
        cx.globalAlpha = (1 - Math.sqrt(d2) / 110) * 0.14;
        cx.strokeStyle = 'rgb(34,211,238)';
        cx.lineWidth = 0.6;
        cx.beginPath();
        cx.moveTo(a.x, a.y);
        cx.lineTo(b.x, b.y);
        cx.stroke();
      }
    }
  }
}

function drawOrbs(t) {
  const orbs = [
    { x: W * 0.22 + Math.sin(t / 5200) * 90, y: H * 0.30 + Math.cos(t / 6100) * 60, r: 260, c: '34,211,238', a: 0.05 },
    { x: W * 0.82 + Math.cos(t / 4700) * 110, y: H * 0.68 + Math.sin(t / 5600) * 70, r: 300, c: '139,92,246', a: 0.05 },
  ];
  for (const o of orbs) {
    const g = cx.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r);
    g.addColorStop(0, `rgba(${o.c},${o.a})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    cx.globalAlpha = 1;
    cx.fillStyle = g;
    cx.fillRect(o.x - o.r, o.y - o.r, o.r * 2, o.r * 2);
  }
}

(function loop(t) {
  cx.clearRect(0, 0, W, H);
  drawOrbs(t || 0);
  drawLinks();
  particles.forEach(p => { p.step(); p.draw(); });
  cx.globalAlpha = 1;
  requestAnimationFrame(loop);
})();

/* ============================================================
   BOOT SEQUENCE
   ============================================================ */
const BOOT_LINES = [
  '> ULTRON OS v9.2.1 — cold boot initiated',
  '> mounting neural core ............ <b>OK</b>',
  '> syncing model registry .......... <b>OK</b>',
  '> calibrating latency mesh ........ <b>OK</b>',
  '> loading operator profile ........ <b>SAYAK</b>',
  '> link established — welcome back',
];

let bootIdx = 0, bootT = null, bootDone = false;

function bootStep() {
  if (bootIdx < BOOT_LINES.length) {
    $('#boot-log').innerHTML += BOOT_LINES[bootIdx] + '<br>';
    bootIdx++;
    $('#boot-fill').style.width = Math.round((bootIdx / BOOT_LINES.length) * 100) + '%';
    bootT = setTimeout(bootStep, 300);
  } else {
    bootT = setTimeout(endBoot, 550);
  }
}

function endBoot() {
  if (bootDone) return;
  bootDone = true;
  clearTimeout(bootT);
  const boot = $('#boot');
  boot.classList.add('done');
  setTimeout(() => boot.remove(), 700);
  if (!state.booted) {
    state.booted = true;
    ensureSession();
    autoDetectCore();
    streamWelcome(
      `**ULTRON OS online.** Neural link calibrated — running on **${state.model.name}** (${state.model.provider} lineage).

- Ask for **code**, diagnostics, checklists or analysis
- Switch cores anytime from the registry on the left
- Sessions persist in local memory during this demo

Transmit a message below to begin. ◈`
    );
  }
}

/* ---------------- local core wiring ---------------- */
const epInput = $('#endpoint');
const modelInput = $('#modelName');
if (epInput) epInput.value = LOCAL.endpoint;
if (modelInput) modelInput.value = LOCAL.model;
if (epInput) epInput.addEventListener('change', () => {
  LOCAL.endpoint = epInput.value.trim() || LOCAL.endpoint;
  LOCAL.linked = false;
  setLinkStatus('CORE: OFFLINE', 'err');
  setCoreState('SIM');
  toast('ENDPOINT UPDATED — TEST LINK TO APPLY');
});
if (modelInput) modelInput.addEventListener('change', () => {
  LOCAL.model = modelInput.value.trim() || LOCAL.model;
});
const testBtn = $('#testLink');
if (testBtn) testBtn.addEventListener('click', () => testLink(false));
const simBox = $('#simMode');
if (simBox) simBox.addEventListener('change', () => {
  LOCAL.sim = simBox.checked;
  if (LOCAL.sim) {
    setLinkStatus('CORE: SIMULATED', '');
    setCoreState('SIM');
    toast('SIMULATION MODE ON');
  } else {
    toast('SIMULATION OFF — TEST LOCAL LINK');
    testLink(false);
  }
});

/* auto-detect llamafile once boot completes — if found, make it the active core */
async function autoDetectCore() {
  const ok = await testLink(true);
  if (ok && !userPickedModel && state.current) {
    const lf = MODELS.find(m => m.local);
    state.model = lf;
    $('#modelBadge').innerHTML = `<i></i><span>${lf.name}</span>`;
    renderModels();
    appendMsg({ role: 'system', text: `LOCAL CORE DETECTED → ${lf.name} · ${LOCAL.model}`, ts: now() });
    toast('LLAMAFILE CORE LINKED — CHAT IS NOW LIVE');
  }
}

$('#boot').addEventListener('click', endBoot);
renderModels();
bootStep();
