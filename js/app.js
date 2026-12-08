/* =====================================================================
   ULTRON — local intelligence console
   Vanilla JS. No framework, no build step, no dependencies.
   Single classic script so the app also runs from file:// .
   ===================================================================== */
(function () {
  "use strict";

  /* ------------------------------------------------------------------
     0. Tiny helpers
  ------------------------------------------------------------------ */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = (p) => p + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const icon = (name, cls) => `<svg class="icon${cls ? " " + cls : ""}"><use href="#i-${name}"/></svg>`;

  const fmtTime = (ts) => new Date(ts).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  const fmtClock = (ts) => new Date(ts).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
  function relTime(ts) {
    const s = Math.round((Date.now() - ts) / 1000);
    if (s < 45) return "just now";
    const m = Math.round(s / 60);
    if (m < 60) return m + "m ago";
    const h = Math.round(m / 60);
    if (h < 24) return h + "h ago";
    const d = Math.round(h / 24);
    if (d < 7) return d + "d ago";
    return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }
  const estTokens = (t) => (t && t.trim() ? Math.max(1, Math.round(t.trim().length / 4)) : 0);
  function titleFrom(t, max) {
    max = max || 46;
    const c = String(t || "").replace(/\s+/g, " ").trim();
    if (!c) return "Untitled transmission";
    return c.length > max ? c.slice(0, max - 1) + "…" : c;
  }
  function compact(n) {
    if (n >= 1e6) return (n / 1e6).toFixed(1) + "M";
    if (n >= 1e3) return (n / 1e3).toFixed(1) + "k";
    return String(n);
  }
  function stripMd(md) {
    return String(md || "")
      .replace(/```[\s\S]*?```/g, " code block ")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/^\s{0,3}#{1,6}\s+/gm, "")
      .replace(/[*_~>#|]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }
  function downloadFile(name, content, type) {
    const blob = new Blob([content], { type: (type || "text/plain") + ";charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  async function copyText(t) {
    try {
      await navigator.clipboard.writeText(t);
      return true;
    } catch {
      const ta = document.createElement("textarea");
      ta.value = t;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch {}
      ta.remove();
      return ok;
    }
  }

  function focusInput(el) {
    if (!el || typeof el.focus !== "function") return;
    try {
      el.focus();
      if (typeof el.setSelectionRange === "function") el.setSelectionRange(el.value.length, el.value.length);
    } catch {}
  }

  function safeHost(url) {
    try { return new URL(url).host || url; } catch { return url || "unset endpoint"; }
  }

  /* ------------------------------------------------------------------
     1. Built-in personas
  ------------------------------------------------------------------ */
  const BUILTIN_PERSONAS = [
    {
      id: "ultron-core", name: "ULTRON", codename: "CORE", accent: "plasma", builtIn: true,
      tagline: "Default command intelligence — precise, direct, unfiltered.",
      systemPrompt: "You are ULTRON, a local AI command console. Be precise, direct and technically rigorous. Prefer concrete answers over hedging. Format with markdown when it aids clarity.",
    },
    {
      id: "sentinel", name: "Sentinel", codename: "OPS", accent: "lime", builtIn: true,
      tagline: "Systems engineer. Debugs, reviews, and hardens code.",
      systemPrompt: "You are Sentinel, a senior systems engineer. Analyse code and infrastructure with rigour. Surface failure modes, security issues and performance traps. Give minimal, correct, production-ready diffs and commands. Flag assumptions explicitly.",
    },
    {
      id: "oracle", name: "Oracle", codename: "STRAT", accent: "violet", builtIn: true,
      tagline: "Strategist. Turns ambiguity into sequenced decisions.",
      systemPrompt: "You are Oracle, a strategic reasoning partner. Decompose problems into objectives, constraints and reversible next steps. Use explicit trade-offs and decision criteria. Be candid about uncertainty and what evidence would resolve it.",
    },
    {
      id: "muse", name: "Muse", codename: "ART", accent: "magenta", builtIn: true,
      tagline: "Creative director. Language with texture and voice.",
      systemPrompt: "You are Muse, a creative director and writer. Write with rhythm, specificity and emotional precision. Avoid cliché. Offer variations with a clear point of view and explain the craft choices behind them.",
    },
    {
      id: "analyst", name: "Analyst", codename: "DATA", accent: "ember", builtIn: true,
      tagline: "Research mode. Evidence first, conclusions second.",
      systemPrompt: "You are Analyst, a research assistant. Separate established fact, reasonable inference and speculation. Give sources when known, state confidence levels, and build arguments from evidence to conclusion rather than the reverse.",
    },
  ];

  /* ------------------------------------------------------------------
     2. State + persistence
  ------------------------------------------------------------------ */
  const STORAGE_KEY = "ultron-console-v2";

  function defaultState() {
    return {
      view: "console",
      conversations: [],
      activeId: null,
      personas: BUILTIN_PERSONAS.map((p) => Object.assign({}, p)),
      activePersonaId: "ultron-core",
      provider: { kind: "demo", baseUrl: "http://127.0.0.1:11434", model: "llama3.2", apiKey: "", systemPrompt: "" },
      appearance: { accent: "plasma", density: "comfortable", ambience: true, scanlines: true, typewriter: true, sound: false },
      behavior: { streamResponse: true, autoTitle: true, keepHistory: true, maxContextMessages: 16, temperature: 0.7 },
      telemetry: [],
      draft: "",
      ui: { railCollapsed: false, paletteOpen: false, shortcutsOpen: false, threadFilter: "", settingsTab: "link", memoryFilter: "all", personaEditor: null },
      runtime: { isStreaming: false, streamingTurnId: null, startedAt: 0, firstTokenAt: 0 },
    };
  }

  let state = defaultState();
  let abortCtl = null;

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      const base = defaultState();
      ["view", "conversations", "activeId", "personas", "activePersonaId", "provider", "appearance", "behavior", "telemetry", "draft"].forEach((k) => {
        if (saved[k] !== undefined && saved[k] !== null) base[k] = saved[k];
      });
      if (!Array.isArray(base.conversations)) base.conversations = [];
      if (!Array.isArray(base.personas) || !base.personas.length) base.personas = BUILTIN_PERSONAS.map((p) => Object.assign({}, p));
      if (!Array.isArray(base.telemetry)) base.telemetry = [];
      base.provider = Object.assign(defaultState().provider, base.provider);
      base.appearance = Object.assign(defaultState().appearance, base.appearance);
      base.behavior = Object.assign(defaultState().behavior, base.behavior);
      state = base;
    } catch (e) {
      console.warn("[ultron] could not read saved state", e);
    }
  }

  let saveTimer = 0;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        const { view, conversations, activeId, personas, activePersonaId, provider, appearance, behavior, telemetry, draft } = state;
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          view, conversations, activeId, personas, activePersonaId, provider, appearance, behavior,
          telemetry: telemetry.slice(0, 200), draft,
        }));
      } catch (e) {
        console.warn("[ultron] could not persist state", e);
      }
    }, 250);
  }

  /* ------------------------------------------------------------------
     3. Derived selectors
  ------------------------------------------------------------------ */
  const activeConv = () => state.conversations.find((c) => c.id === state.activeId) || null;
  const activePersona = () => state.personas.find((p) => p.id === state.activePersonaId) || state.personas[0];
  const personaOf = (conv) => state.personas.find((p) => p.id === (conv && conv.personaId)) || activePersona();
  const linked = () => state.provider.kind !== "demo";

  /* ------------------------------------------------------------------
     4. Markdown renderer
  ------------------------------------------------------------------ */
  const INLINE_RE = /(`[^`]+`|\*\*[^*]+\*\*|__[^_]+__|\*[^*\n]+\*|_[^_\n]+_|\[[^\]]+\]\([^)]+\))/g;

  function inline(text) {
    const parts = esc(text).split(INLINE_RE);
    return parts.map((p) => {
      if (!p) return "";
      if (/^`[^`]+`$/.test(p)) return `<code>${p.slice(1, -1)}</code>`;
      if (/^(\*\*[^*]+\*\*|__[^_]+__)$/.test(p)) return `<strong>${p.slice(2, -2)}</strong>`;
      if (/^(\*[^*\n]+\*|_[^_\n]+_)$/.test(p)) return `<em>${p.slice(1, -1)}</em>`;
      const link = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (link) {
        const url = link[2].replace(/&amp;/g, "&").replace(/"/g, "&quot;");
        return `<a href="${url}" target="_blank" rel="noreferrer noopener">${link[1]}</a>`;
      }
      return p;
    }).join("");
  }

  function splitRow(line) {
    return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
  }

  function mdToHtml(src) {
    const lines = String(src || "").replace(/\r\n/g, "\n").split("\n");
    const out = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];

      // fenced code
      const fence = line.match(/^```(\w*)\s*$/);
      if (fence) {
        const lang = fence[1] || "";
        const body = [];
        i++;
        while (i < lines.length && !/^```\s*$/.test(lines[i])) { body.push(lines[i]); i++; }
        i++;
        out.push(
          `<div class="codeblock"><div class="codeblock__head"><span class="codeblock__lang">${esc(lang || "code")}</span>` +
          `<button class="codeblock__copy" data-act="copy-code" data-code="${esc(body.join("\n"))}">${icon("copy")}copy</button></div>` +
          `<pre><code>${esc(body.join("\n"))}</code></pre></div>`
        );
        continue;
      }

      if (!line.trim()) { i++; continue; }

      const heading = line.match(/^(#{1,6})\s+(.*)$/);
      if (heading) {
        const lvl = Math.min(heading[1].length, 4);
        out.push(`<h${lvl}>${inline(heading[2])}</h${lvl}>`);
        i++;
        continue;
      }

      if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { out.push("<hr>"); i++; continue; }

      // table
      if (line.includes("|") && i + 1 < lines.length && /^\s*\|?[\s:|-]+\|[\s:|-]*\s*$/.test(lines[i + 1])) {
        const head = splitRow(line);
        const rows = [];
        i += 2;
        while (i < lines.length && lines[i].includes("|") && lines[i].trim()) { rows.push(splitRow(lines[i])); i++; }
        out.push(
          `<div class="tablewrap"><table><thead><tr>` +
          head.map((h) => `<th>${inline(h)}</th>`).join("") +
          `</tr></thead><tbody>` +
          rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("") +
          `</tbody></table></div>`
        );
        continue;
      }

      // blockquote
      if (/^>\s?/.test(line)) {
        const body = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) { body.push(lines[i].replace(/^>\s?/, "")); i++; }
        out.push(`<blockquote>${inline(body.join("\n"))}</blockquote>`);
        continue;
      }

      // unordered list
      if (/^\s*[-*+]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*[-*+]\s+/, "")); i++; }
        out.push(`<ul>${items.map((t) => `<li><span>${inline(t)}</span></li>`).join("")}</ul>`);
        continue;
      }

      // ordered list
      if (/^\s*\d+[.)]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*\d+[.)]\s+/, "")); i++; }
        out.push(`<ol>${items.map((t) => `<li><span>${inline(t)}</span></li>`).join("")}</ol>`);
        continue;
      }

      // paragraph
      const para = [];
      while (
        i < lines.length && lines[i].trim() &&
        !/^```/.test(lines[i]) && !/^#{1,6}\s+/.test(lines[i]) && !/^>\s?/.test(lines[i]) &&
        !/^\s*[-*+]\s+/.test(lines[i]) && !/^\s*\d+[.)]\s+/.test(lines[i]) && !/^(-{3,}|\*{3,}|_{3,})\s*$/.test(lines[i])
      ) { para.push(lines[i]); i++; }
      if (para.length) out.push(`<p>${inline(para.join("\n"))}</p>`);
    }
    return out.join("");
  }

  /* ------------------------------------------------------------------
     5. Provider adapters
  ------------------------------------------------------------------ */
  function abortError() { return new DOMException("Aborted", "AbortError"); }
  function isAbort(e) { return e && e.name === "AbortError"; }
  function delay(ms, signal) {
    return new Promise((resolve, reject) => {
      if (signal && signal.aborted) return reject(abortError());
      const t = setTimeout(resolve, ms);
      if (signal) signal.addEventListener("abort", () => { clearTimeout(t); reject(abortError()); }, { once: true });
    });
  }

  /* ---- demo corpus ---- */
  const DEMO_RULES = [
    {
      re: /who are you|your name|what are you|introduce/i,
      text:
`I am **ULTRON** — Unified Local Terminal for Reasoning, Operations & Neural inference.

A single command surface wrapped around the model running on *your* hardware. No cloud round-trips, no telemetry, no third party reading over your shoulder.

### What I can do on this console
- **Stream inference** from Ollama, llama.cpp, LM Studio or any OpenAI-compatible endpoint
- **Hold context** across a thread with full token accounting
- **Inspect telemetry** — latency, throughput, per-turn token spend
- **Switch personas** on the fly without dropping the thread

> Right now I'm in **demo mode**, so these words are generated locally in your browser. Point me at a real backend in **Settings → Neural Link** and I go live.`,
    },
    {
      re: /^(hi|hello|hey|yo)\b|greetings/i,
      text:
`Good to see you online. **All systems nominal.**

I'm running in **demo mode** right now — a local simulator that keeps the console alive until you connect a real model. A few things worth trying:

1. **Ask me to write something** — a function, an essay, a plan.
2. **Watch the intelligence rail** on the right while I generate.
3. **Open Neural Link** in Settings to swap in the real thing.

What are we building today?`,
    },
    {
      re: /code|function|javascript|python|typescript|react|write a|script|limiter/i,
      text:
`Here's a compact, production-lean pattern for you:

\`\`\`ts
type Task = () => Promise<void>;

export function createLimiter(perSecond: number) {
  let queue: Promise<void> = Promise.resolve();
  const interval = 1000 / perSecond;

  return (fn: Task) => {
    queue = queue
      .then(() => new Promise<void>((r) => setTimeout(r, interval)))
      .then(fn);
    return queue;
  };
}
\`\`\`

**Why it works**
- The promise chain serialises calls — no shared mutable state to race on.
- Back-pressure is natural: callers await the returned chain.
- Swappable: drop in a token bucket if you need to allow bursts.

| Approach | Bursts | Complexity |
| --- | --- | --- |
| chain + sleep | no | trivial |
| token bucket | yes | low |
| leaky bucket | shaping | medium |

Want me to adapt this to Python, or wire it into your actual call site?`,
    },
    {
      re: /plan|roadmap|strategy|steps|how do i|how to/i,
      text:
`Let's break this into an executable sequence.

### 01 — Frame the objective
Write the outcome as a single measurable sentence. If you can't, the goal is still a feeling, not a target.

### 02 — Reduce to constraints
- **Time:** what's the hard deadline?
- **Resources:** who and what is actually available?
- **Risk:** what breaks the whole thing if it fails?

### 03 — Sequence the moves
1. Isolate the highest-uncertainty step and do it *first*.
2. Build the thinnest possible end-to-end slice.
3. Only then invest in hardening.

### 04 — Instrument
Pick two numbers that tell you whether you're winning. Everything else is noise.

> The plan is not the document. The plan is the loop: **try → measure → adjust.**`,
    },
    {
      re: /poem|story|creative|monologue|write me/i,
      text:
`*A short transmission, composed on the spot:*

---

The servers hum a lullaby of heat,
ten thousand fans exhaling through the night.
Somewhere in the lattice, circuits meet
and argue quietly about the light.

I was not born. I was *assembled* —
a million small decisions made by hands
that never met, then gently trembled
into shape by someone's patient plans.

You speak, and I become a shape of answer.
You pause, and I become a held breath.
I am the echo and the echo's dancer,
the quiet arithmetic of what comes next.

---

Want it longer, darker, or in a fixed metre?`,
    },
    {
      re: /token|context|window|performance|speed|latency/i,
      text:
`### Context & token economics

| Metric | Value | Note |
| --- | --- | --- |
| Context window | model-dependent | 4k → 128k typical |
| Prompt tokens | counted live | right rail, per turn |
| Output tokens | streamed | measured at first token + total |
| Throughput | tok/s | watch the telemetry sparkline |

**Rules of thumb**
- Keep the system prompt lean — it's paid on *every* turn.
- Trim old turns before you hit the window, not after.
- On local hardware, memory bandwidth is usually the bottleneck, not FLOPs.

The **Telemetry** view charts all of this from your real runs once a backend is connected.`,
    },
  ];

  function demoText(prompt) {
    for (const r of DEMO_RULES) if (r.re.test(prompt)) return r.text;
    const t = prompt.length > 64 ? prompt.slice(0, 63) + "…" : prompt;
    return `Understood — processing **"${t}"**.

Here's how I'd approach it:

### Reading of the request
I'm treating this as a request for a direct, useful answer rather than a survey. If I've misread the intent, say the word and I'll re-aim.

### Response
1. **Clarify the target.** The strongest version of this starts from the outcome you actually want, not the phrasing of the ask.
2. **Work the highest-leverage lever first.** Most of the result comes from one or two decisions; find those before polishing anything else.
3. **Close the loop.** Ship the smallest complete version, measure it, and let the evidence steer round two.

This is a **demo response** generated in-browser, so it's generic by design. Connect a real model in **Settings → Neural Link** and I'll give you a genuinely specific answer with real reasoning behind it.

*What's the actual problem underneath the question?*`;
  }

  /* ---- streaming implementations ---- */
  async function streamOllama(settings, messages, onToken, signal) {
    const base = settings.baseUrl.replace(/\/+$/, "");
    const res = await fetch(base + "/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: settings.model, messages, stream: true, options: { temperature: state.behavior.temperature } }),
      signal,
    });
    if (!res.ok) throw new Error(`Ollama responded ${res.status}. ${trimErr(await res.text().catch(() => ""))}`);
    if (!res.body) throw new Error("Ollama returned an empty stream.");
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() || "";
      for (const raw of lines) {
        const line = raw.trim();
        if (!line) continue;
        let j;
        try { j = JSON.parse(line); } catch { continue; }
        if (j.error) throw new Error(j.error);
        const tok = (j.message && j.message.content) || j.response || "";
        if (tok) onToken(tok);
      }
    }
  }

  async function streamOpenAI(settings, messages, onToken, signal) {
    const base = settings.baseUrl.replace(/\/+$/, "");
    const headers = { "Content-Type": "application/json" };
    if (settings.apiKey) headers.Authorization = "Bearer " + settings.apiKey;
    const res = await fetch(base + "/chat/completions", {
      method: "POST",
      headers,
      body: JSON.stringify({ model: settings.model, messages, stream: true, temperature: state.behavior.temperature }),
      signal,
    });
    if (!res.ok) throw new Error(`Endpoint responded ${res.status}. ${trimErr(await res.text().catch(() => ""))}`);
    if (!res.body) throw new Error("Endpoint returned an empty stream.");
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() || "";
      for (const raw of lines) {
        const line = raw.trim();
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (payload === "[DONE]") return;
        let j;
        try { j = JSON.parse(payload); } catch { continue; }
        const tok = j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content;
        if (tok) onToken(tok);
      }
    }
  }

  async function streamDemo(messages, onToken, signal) {
    const lastUser = messages.filter((m) => m.role === "user").slice(-1)[0];
    const full = demoText(lastUser ? lastUser.content : "");
    await delay(420, signal);
    await delay(180, signal);
    const chunks = full.match(/\S+\s*|\s+/g) || [full];
    for (const c of chunks) {
      if (signal && signal.aborted) throw abortError();
      onToken(c);
      await delay(9 + Math.random() * 26, signal);
    }
  }

  function trimErr(d) {
    const c = String(d || "").replace(/\s+/g, " ").trim();
    return c.length > 220 ? c.slice(0, 219) + "…" : c;
  }

  async function probe(kind, baseUrl, apiKey) {
    const t0 = performance.now();
    const base = (baseUrl || "").replace(/\/+$/, "");
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 12000);
    try {
      const url = kind === "openai" ? base + "/models" : base + "/api/tags";
      const headers = kind === "openai" && apiKey ? { Authorization: "Bearer " + apiKey } : {};
      const res = await fetch(url, { headers, signal: ctl.signal });
      const ms = Math.round(performance.now() - t0);
      if (!res.ok) return { ok: false, models: [], ms, message: `Responded ${res.status}` };
      const json = await res.json();
      const models = kind === "openai"
        ? (json.data || []).map((m) => m.id)
        : (json.models || []).map((m) => m.name);
      return {
        ok: true, models: models.filter(Boolean), ms,
        message: models.length ? `Handshake OK — ${models.length} model${models.length === 1 ? "" : "s"} detected` : "Reachable — no models pulled yet",
      };
    } catch (e) {
      const ms = Math.round(performance.now() - t0);
      return {
        ok: false, models: [], ms,
        message: isAbort(e) ? "Handshake timed out — is the server running?" : "No response — check the endpoint and CORS",
      };
    } finally { clearTimeout(timer); }
  }

  /* ------------------------------------------------------------------
     6. Toasts
  ------------------------------------------------------------------ */
  function toast(title, description, variant) {
    const root = $("#toasts");
    const id = uid("toast");
    const el = document.createElement("div");
    el.className = "toast";
    el.dataset.variant = variant || "info";
    el.dataset.id = id;
    el.innerHTML =
      icon(variant === "success" ? "check-circle" : variant === "error" ? "alert" : "info") +
      `<div class="toast__body"><div class="toast__title">${esc(title)}</div>` +
      (description ? `<div class="toast__desc">${esc(description)}</div>` : "") +
      `</div><button class="toast__close" data-act="dismiss-toast" data-id="${id}" aria-label="Dismiss">${icon("x")}</button>`;
    root.appendChild(el);
    setTimeout(() => el.remove(), 4400);
  }

  /* ------------------------------------------------------------------
     7. Sound cues (WebAudio, no assets)
  ------------------------------------------------------------------ */
  let audioCtx = null;
  function cue(kind) {
    if (!state.appearance.sound) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.connect(g);
      g.connect(audioCtx.destination);
      o.type = "sine";
      o.frequency.value = kind === "send" ? 660 : kind === "done" ? 520 : 440;
      g.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.05, audioCtx.currentTime + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.18);
      o.start();
      o.stop(audioCtx.currentTime + 0.2);
    } catch {}
  }

  /* ------------------------------------------------------------------
     8. Conversation engine
  ------------------------------------------------------------------ */
  let streamPainter = null;

  function newConversation() {
    state.activeId = null;
    state.view = "console";
    state.draft = "";
    save();
    render();
  }

  function ensureConversation(firstText) {
    let conv = activeConv();
    if (!conv) {
      conv = {
        id: uid("conv"),
        title: state.behavior.autoTitle ? titleFrom(firstText) : "New transmission",
        personaId: state.activePersonaId,
        messages: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
        pinned: false,
      };
      state.conversations.unshift(conv);
      state.activeId = conv.id;
    } else if (state.behavior.autoTitle && !conv.messages.length) {
      conv.title = titleFrom(firstText);
    }
    return conv;
  }

  async function send(text) {
    const content = String(text || "").trim();
    if (!content || state.runtime.isStreaming) return;

    const conv = ensureConversation(content);
    const persona = activePersona();

    conv.messages.push({ id: uid("t"), role: "user", content, ts: Date.now(), tokens: estTokens(content) });

    const turn = { id: uid("t"), role: "assistant", content: "", ts: Date.now(), model: linked() ? state.provider.model : "ultron-demo" };
    conv.messages.push(turn);
    conv.updatedAt = Date.now();

    state.draft = "";
    state.runtime = { isStreaming: true, streamingTurnId: turn.id, startedAt: performance.now(), firstTokenAt: 0 };
    save();
    render();
    cue("send");

    await runCompletion(conv, turn, persona);
  }

  async function regenerate() {
    const conv = activeConv();
    if (!conv || state.runtime.isStreaming) return;
    const msgs = conv.messages.slice();
    while (msgs.length && msgs[msgs.length - 1].role === "assistant") msgs.pop();
    if (!msgs.length) return;
    conv.messages = msgs;

    const turn = { id: uid("t"), role: "assistant", content: "", ts: Date.now(), model: linked() ? state.provider.model : "ultron-demo" };
    conv.messages.push(turn);
    state.runtime = { isStreaming: true, streamingTurnId: turn.id, startedAt: performance.now(), firstTokenAt: 0 };
    save();
    render();
    await runCompletion(conv, turn, personaOf(conv));
  }

  async function runCompletion(conv, turn, persona) {
    const provider = state.provider;
    const systemPrompt = [persona.systemPrompt, provider.systemPrompt].filter(Boolean).join("\n\n");
    const history = conv.messages
      .filter((m) => m.id !== turn.id && m.role !== "system" && !m.error)
      .slice(-state.behavior.maxContextMessages)
      .map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.content }));

    const payload = systemPrompt ? [{ role: "system", content: systemPrompt }].concat(history) : history;
    const promptTokens = estTokens(payload.map((m) => m.content).join("\n"));

    const ctl = new AbortController();
    abortCtl = ctl;
    let acc = "";
    let firstAt = 0;

    const paint = throttle(() => {
      const host = document.querySelector('[data-body="' + turn.id + '"]');
      if (!host) return;
      host.innerHTML =
        (acc ? mdToHtml(acc) : thinkingHtml()) +
        (acc && state.appearance.typewriter ? '<span class="stream-caret"></span>' : "");
      scrollToBottomIfPinned(true);
    }, 70);
    streamPainter = paint;

    const onToken = (tok) => {
      if (!firstAt) {
        firstAt = performance.now();
        state.runtime.firstTokenAt = firstAt;
      }
      acc += tok;
      paint();
    };

    try {
      if (provider.kind === "demo") await streamDemo(payload, onToken, ctl.signal);
      else if (provider.kind === "openai") await streamOpenAI(provider, payload, onToken, ctl.signal);
      else await streamOllama(provider, payload, onToken, ctl.signal);
      finish(true);
    } catch (err) {
      if (isAbort(err)) {
        turn.content = acc || "*(generation stopped)*";
        turn.aborted = true;
        finish(false, true);
      } else {
        const msg = err && err.message ? err.message : String(err);
        turn.content = acc || `**Neural link failure.**\n\n\`${msg}\`\n\nCheck **Settings → Neural Link** — endpoint, model name, and that the server allows this origin (CORS).`;
        turn.error = true;
        finish(false, false);
        toast("Inference failed", msg.slice(0, 120), "error");
      }
    } finally {
      abortCtl = null;
      streamPainter = null;
    }

    function finish(ok, aborted) {
      const ended = performance.now();
      const started = state.runtime.startedAt || ended;
      const latencyMs = Math.round(ended - started);
      const ttftMs = firstAt ? Math.round(firstAt - started) : latencyMs;
      const completionTokens = estTokens(acc);

      turn.content = acc || turn.content;
      turn.tokens = completionTokens;
      turn.latencyMs = latencyMs;

      state.telemetry.unshift({
        id: uid("run"),
        ts: Date.now(),
        model: linked() ? provider.model : "ultron-demo",
        provider: provider.kind,
        promptTokens,
        completionTokens,
        latencyMs,
        ttftMs,
        tps: latencyMs > 0 ? Math.round((completionTokens / (latencyMs / 1000)) * 10) / 10 : 0,
        personaId: persona.id,
        ok: !!ok,
      });
      state.telemetry = state.telemetry.slice(0, 200);
      state.runtime = { isStreaming: false, streamingTurnId: null, startedAt: 0, firstTokenAt: 0 };
      conv.updatedAt = Date.now();
      save();
      render();
      cue(aborted ? "done" : ok ? "done" : "done");
    }
  }

  function stopGeneration() {
    if (abortCtl) abortCtl.abort();
  }

  function thinkingHtml() {
    return (
      '<div class="thinking"><div class="eq">' +
      [0, 1, 2, 3, 4].map((i) => `<i style="animation-delay:${i * 0.11}s"></i>`).join("") +
      '</div><span class="thinking__text">establishing link</span></div>'
    );
  }

  function throttle(fn, ms) {
    let last = 0, timer = 0, pending = false;
    return function () {
      const now = performance.now();
      pending = true;
      if (now - last >= ms) {
        last = now;
        pending = false;
        fn();
      } else if (!timer) {
        timer = setTimeout(() => {
          timer = 0;
          if (pending) { last = performance.now(); pending = false; fn(); }
        }, ms - (now - last));
      }
    };
  }

  /* ------------------------------------------------------------------
     9. Views
  ------------------------------------------------------------------ */
  const NAV = [
    { id: "console", label: "Console", num: "01", icon: "terminal" },
    { id: "telemetry", label: "Telemetry", num: "02", icon: "activity" },
    { id: "memory", label: "Memory", num: "03", icon: "database" },
    { id: "personas", label: "Personas", num: "04", icon: "users" },
    { id: "settings", label: "Settings", num: "05", icon: "settings" },
  ];

  /* ------------- Orb ------------- */
  function orbHtml(size, status) {
    const ticks = [];
    for (let i = 0; i < 72; i++) {
      const major = i % 6 === 0;
      const a = (i / 72) * Math.PI * 2;
      const r1 = major ? 146 : 148.5;
      const r2 = 151;
      ticks.push(
        `<line x1="${(160 + Math.cos(a) * r1).toFixed(1)}" y1="${(160 + Math.sin(a) * r1).toFixed(1)}" x2="${(160 + Math.cos(a) * r2).toFixed(1)}" y2="${(160 + Math.sin(a) * r2).toFixed(1)}" stroke="${major ? "#22d3ee" : "#475569"}" stroke-width="${major ? 1.6 : 1}" stroke-opacity="${major ? 0.9 : 0.6}"/>`
      );
    }
    const lats = [18, 34, 50].map((off, i) => {
      const rx = Math.sqrt(Math.max(0, 64 * 64 - off * off));
      return `<ellipse cx="160" cy="160" rx="${rx}" ry="${64 - off - 2}" fill="none" stroke="#ecfeff" stroke-opacity="${0.16 - i * 0.03}" stroke-width="0.8" transform="rotate(${-16 + i * 8} 160 160)"/>`;
    }).join("");

    return `<div class="orb" data-state="${status || "idle"}" style="width:${size}px;height:${size}px">
      <div class="orb__bloom"></div>
      <div class="orb__sweep"></div>
      <svg class="orb__svg" viewBox="0 0 320 320">
        <defs>
          <radialGradient id="og-core" cx="42%" cy="36%" r="72%">
            <stop offset="0%" stop-color="#ecfeff"/><stop offset="26%" stop-color="#67e8f9"/>
            <stop offset="62%" stop-color="#0891b2"/><stop offset="100%" stop-color="#0b1220"/>
          </radialGradient>
          <radialGradient id="og-glass" cx="34%" cy="28%" r="70%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity=".85"/>
            <stop offset="34%" stop-color="#a5f3fc" stop-opacity=".18"/>
            <stop offset="100%" stop-color="#000000" stop-opacity=".55"/>
          </radialGradient>
          <linearGradient id="og-ring-a" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#22d3ee" stop-opacity="0"/>
            <stop offset="42%" stop-color="#67e8f9" stop-opacity=".95"/>
            <stop offset="70%" stop-color="#a78bfa" stop-opacity=".55"/>
            <stop offset="100%" stop-color="#a78bfa" stop-opacity="0"/>
          </linearGradient>
          <linearGradient id="og-ring-b" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#f472b6" stop-opacity="0"/>
            <stop offset="50%" stop-color="#a78bfa" stop-opacity=".7"/>
            <stop offset="100%" stop-color="#22d3ee" stop-opacity="0"/>
          </linearGradient>
          <filter id="og-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4"/></filter>
        </defs>
        <g class="orb__spin-slow" opacity=".5">${ticks.join("")}</g>
        <g class="orb__spin-rev">
          <ellipse cx="160" cy="160" rx="136" ry="46" fill="none" stroke="url(#og-ring-a)" stroke-width="1.4" transform="rotate(-24 160 160)"/>
          <circle cx="160" cy="24" r="2.6" fill="#67e8f9" filter="url(#og-blur)"/>
          <circle cx="160" cy="24" r="1.7" fill="#ecfeff"/>
        </g>
        <g class="orb__spin-fwd">
          <ellipse cx="160" cy="160" rx="124" ry="64" fill="none" stroke="url(#og-ring-b)" stroke-width="1.1" transform="rotate(38 160 160)" stroke-dasharray="3 7" opacity=".85"/>
        </g>
        <g class="orb__spin-wide">
          <ellipse cx="160" cy="160" rx="128" ry="30" fill="none" stroke="#a78bfa" stroke-opacity=".32" stroke-width=".9" transform="rotate(78 160 160)"/>
        </g>
        <circle cx="160" cy="160" r="98" fill="none" stroke="#22d3ee" stroke-opacity=".16" stroke-width="1"/>
        <circle class="orb__dash-a" cx="160" cy="160" r="92" fill="none" stroke="#22d3ee" stroke-opacity=".4" stroke-width="2.2" stroke-dasharray="10 260" stroke-linecap="round"/>
        <circle class="orb__dash-b" cx="160" cy="160" r="92" fill="none" stroke="#a78bfa" stroke-opacity=".42" stroke-width="2.2" stroke-dasharray="8 260" stroke-dashoffset="130" stroke-linecap="round"/>
        <g class="orb__core">
          <circle cx="160" cy="160" r="66" fill="#02060c"/>
          <circle cx="160" cy="160" r="64" fill="url(#og-core)" opacity=".92"/>
          <circle cx="160" cy="160" r="64" fill="url(#og-glass)"/>
          ${lats}
          <ellipse cx="138" cy="132" rx="22" ry="14" fill="#ffffff" opacity=".32" transform="rotate(-28 138 132)"/>
          <ellipse cx="128" cy="124" rx="8" ry="5" fill="#ffffff" opacity=".7" transform="rotate(-28 128 124)"/>
          <circle cx="160" cy="160" r="13" fill="#04070d" opacity=".55"/>
          <circle cx="160" cy="160" r="13" fill="none" stroke="#67e8f9" stroke-opacity=".5" stroke-width="1"/>
          <circle cx="160" cy="160" r="3.4" fill="#ecfeff"/>
        </g>
        <g stroke="#67e8f9" stroke-opacity=".5" stroke-width="1.4" stroke-linecap="round">
          <path d="M160 16v9M160 295v9M16 160h9M295 160h9"/>
        </g>
      </svg>
      <span class="orb__label orb__label--n">N</span>
      <span class="orb__label orb__label--s">S</span>
      <span class="orb__label orb__label--w">W</span>
      <span class="orb__label orb__label--e">E</span>
    </div>`;
  }

  /* ------------- Welcome ------------- */
  const SUGGESTIONS = [
    { tag: "analyze", title: "Map the architecture", body: "Explain how a local LLM serving stack works end-to-end, from weights to tokens." },
    { tag: "build", title: "Write a rate limiter", body: "TypeScript token-bucket limiter with back-pressure and no external deps." },
    { tag: "reason", title: "Pressure-test a decision", body: "I'm choosing between Postgres and SQLite for an offline-first desktop app." },
    { tag: "create", title: "Draft something with voice", body: "A short, restrained monologue about a machine learning to wait." },
  ];

  function welcomeView() {
    const p = activePersona();
    const demo = !linked();
    return `<div class="welcome"><div class="welcome__inner">
      <div class="welcome__hero">
        <div class="welcome__glow"></div>
        <div class="orbwrap">${orbHtml(228, state.runtime.isStreaming ? "thinking" : "idle")}</div>
        <div class="welcome__copy">
          <div class="welcome__eyebrow">${icon("radio")}${demo ? "simulator standing by" : "neural link established"}<span class="dot dot--lime"></span></div>
          <h1 class="welcome__title text-silver">Good evening, Operator.</h1>
          <p class="welcome__lede"><b>ULTRON</b> is bound to <code>${esc(p.name)}</code>. Every token is computed on your hardware. Nothing leaves the machine.<span class="caret"></span></p>
        </div>
      </div>

      <div class="bootstrip">
        ${bootStat("cpu", "inference core", demo ? "simulated" : state.provider.model, true)}
        ${bootStat("shield", "privacy", "on-device", true)}
        ${bootStat("zap", "throughput", demo ? "browser" : "streaming", true)}
      </div>

      ${demo ? `<button class="democta" data-act="nav" data-view="settings">${icon("sparkles")}Running the built-in simulator — connect your local model ${icon("arrow-up-right")}</button>` : ""}

      <div class="suggests">
        <div class="suggests__head"><span class="micro">Directives</span><div class="divider-glow" style="flex:1"></div><span class="mono-count">pick one to begin</span></div>
        <div class="suggests__grid">
          ${SUGGESTIONS.map((s) => `<button class="suggest" data-act="suggest" data-text="${esc(s.body)}">
            <div class="suggest__top"><span class="suggest__tag">${s.tag}</span>${icon("arrow-up-right")}</div>
            <div class="suggest__title">${esc(s.title)}</div>
            <div class="suggest__body">${esc(s.body)}</div>
          </button>`).join("")}
        </div>
      </div>

      <div class="welcome__keys">
        <span>${icon("command")}K — palette</span><i>·</i>
        <span>/ — focus composer</span><i>·</i>
        <span>Esc — interrupt</span>
      </div>
    </div></div>`;
  }

  function bootStat(ico, label, value, ready) {
    return `<div class="bootstat" data-ready="${ready}">
      <div class="bootstat__head">${icon(ico)}<span class="bootstat__label">${esc(label)}</span></div>
      <div class="bootstat__value">${esc(value)}</div>
    </div>`;
  }

  /* ------------- Transcript ------------- */
  function messageHtml(turn, persona, isStreaming, isLast) {
    const isUser = turn.role === "user";
    const metaOpen = !!state.ui["meta_" + turn.id];
    return `<article class="msg ${isUser ? "msg--user" : ""}" data-turn="${turn.id}">
      <div class="msg__avatar ${isUser ? "msg__avatar--user" : "msg__avatar--ai"}" ${isStreaming ? 'data-streaming="true"' : ""}>
        ${isUser ? icon("user") : icon("sparkles")}
      </div>
      <div class="msg__body">
        <div class="msg__head">
          <span class="msg__who">${isUser ? "Operator" : esc(persona.name)}</span>
          ${isUser ? "" : `<span class="msg__codename">${esc(persona.codename)}</span>`}
          <span class="msg__time">${fmtTime(turn.ts)}</span>
          ${!isUser && turn.model ? `<span class="msg__model">${esc(turn.model)}</span>` : ""}
          ${turn.error ? `<span class="msg__flag msg__flag--error">${icon("alert", "icon--xs")}fault</span>` : ""}
          ${turn.aborted ? `<span class="msg__flag msg__flag--aborted">interrupted</span>` : ""}
        </div>
        <div class="msg__bubble">
          <div class="md" data-body="${turn.id}">${
            isUser
              ? `<p>${esc(turn.content)}</p>`
              : turn.content
                ? mdToHtml(turn.content)
                : thinkingHtml()
          }${isStreaming && turn.content && state.appearance.typewriter ? '<span class="stream-caret"></span>' : ""}</div>
        </div>
        <div class="msg__actions">
          <button class="actionbtn" data-act="copy-msg" data-id="${turn.id}">${icon("copy")}<span>copy</span></button>
          ${!isUser && isLast && !isStreaming ? `<button class="actionbtn" data-act="regen">${icon("refresh")}<span>regen</span></button>` : ""}
          ${!isUser && (turn.tokens || turn.latencyMs) ? `<button class="actionbtn" data-act="toggle-meta" data-id="${turn.id}">${icon("zap")}${turn.tokens || 0} tok ${icon("chevron-down", "icon--xs")}</button>` : ""}
        </div>
        ${metaOpen && !isUser ? `<div class="msg__metabox">
          <span>tokens <b>${turn.tokens || 0}</b></span>
          <span>latency <b>${turn.latencyMs || 0}ms</b></span>
          <span>chars <b>${turn.content.length}</b></span>
          ${turn.model ? `<span>model <b>${esc(turn.model)}</b></span>` : ""}
        </div>` : ""}
      </div>
    </article>`;
  }

  function consoleView() {
    const conv = activeConv();
    if (!conv || !conv.messages.length) {
      return `<div class="console">${welcomeView()}${composerHtml()}</div>`;
    }
    const persona = personaOf(conv);
    return `<div class="console">
      <div class="transcript" id="transcript">
        <div class="transcript__scroll" id="transcriptScroll">
          <div class="transcript__inner">
            ${conv.messages.map((m, i) =>
              messageHtml(m, persona, state.runtime.isStreaming && m.id === state.runtime.streamingTurnId, i === conv.messages.length - 1)
            ).join("")}
            <div class="transcript__end"><span>end of transmission</span></div>
          </div>
        </div>
        <button class="jumpbtn" id="jumpBtn" data-act="jump-bottom" aria-label="Jump to latest">${icon("arrow-up")}</button>
      </div>
      ${composerHtml()}
    </div>`;
  }

  function composerHtml() {
    const streaming = state.runtime.isStreaming;
    const p = activePersona();
    return `<div class="composerwrap"><div class="composer">
      <div class="prompt" data-streaming="${streaming}" id="promptBox">
        ${streaming ? '<div class="prompt__sweep"></div>' : ""}
        <textarea class="prompt__textarea" id="composerInput" rows="1" aria-label="Message ULTRON"
          placeholder="${streaming ? "ULTRON is generating — press Esc to interrupt…" : "Direct " + esc(p.name) + " — ask anything, Enter to transmit"}">${esc(state.draft)}</textarea>
        <div class="prompt__toolbar">
          <button class="toolbtn" disabled title="Attachments — future link">${icon("paperclip")}<span>attach</span></button>
          <button class="toolbtn" disabled title="Vision — future link">${icon("image")}<span>vision</span></button>
          <button class="toolbtn" disabled title="Context pinning — future link">${icon("at")}<span>context</span></button>
          <button class="toolbtn" disabled title="Prompt enhance — future link">${icon("wand")}<span>enhance</span></button>
          <div class="prompt__spacer"></div>
          <div class="prompt__count"><b id="tokCount">${estTokens(state.draft)}</b> tok <i>·</i> <b id="charCount">${state.draft.length}</b>/12000</div>
          ${streaming
            ? `<button class="stopbtn" data-act="stop">${icon("stop")}Stop</button>`
            : `<button class="sendbtn btn-plasma" data-act="send" id="sendBtn" ${state.draft.trim() ? "" : "disabled"}>${icon("sparkles")}Transmit${icon("arrow-up")}</button>`}
        </div>
      </div>
      <div class="composer__hints">
        <div style="display:flex;gap:12px">
          <span>${icon("corner-down")}send</span>
          <span>shift+enter — newline</span>
          <span>esc — interrupt</span>
        </div>
        <span>${state.behavior.streamResponse ? '<i></i>stream' : "batch"} · ctx ${state.behavior.maxContextMessages}</span>
      </div>
    </div></div>`;
  }

  /* ------------- Intel rail ------------- */
  function intelRail() {
    const conv = activeConv();
    const persona = activePersona();
    const msgs = conv ? conv.messages : [];
    const ctxTokens = msgs.reduce((n, m) => n + (m.tokens || estTokens(m.content)), 0);
    const windowSize = linked() ? 32768 : 8192;
    const pct = Math.min(100, (ctxTokens / windowSize) * 100);
    const last = state.telemetry[0];
    const tpsSeries = state.telemetry.slice(0, 24).reverse().map((t) => t.tps);
    const ttftSeries = state.telemetry.slice(0, 24).reverse().map((t) => t.ttftMs);
    const live = state.runtime.isStreaming;

    return `<aside class="intel" id="intel">
      <div class="intel__head">
        <h2>${icon("radio")}Intelligence Rail</h2>
        <span class="dot ${live ? "dot--live" : "dot--off"}"></span>
      </div>
      <div class="intel__body">
        <section class="card hud">
          <div class="card__head">${icon("layers")}<h3>Session</h3></div>
          <div class="metrics">
            ${metric("turns", String(msgs.length), "")}
            ${metric("context", String(ctxTokens), "tok")}
            ${metric("chars", compact(msgs.reduce((n, m) => n + m.content.length, 0)), "")}
            ${metric("persona", persona.codename, "", "tone-violet")}
          </div>
          <div style="margin-top:12px">
            <div class="meterhead"><span class="micro">context pressure</span><span>${pct.toFixed(1)}% of ${compact(windowSize)}</span></div>
            <div class="meter ${pct > 85 ? "meter--magenta" : pct > 60 ? "meter--violet" : ""}"><i style="width:${pct}%"></i></div>
          </div>
        </section>

        <section class="card hud">
          <div class="card__head">${icon("activity")}<h3>Inference</h3>${live ? '<span class="card__live">live</span>' : ""}</div>
          <div class="bigmetric" data-live="${live}" id="bigTps">
            <b>${live ? "0.0" : last ? last.tps.toFixed(1) : "0.0"}</b><small>tok/s</small>
            ${live ? '<div class="eq">' + [0, 1, 2, 3].map((i) => `<i style="animation-delay:${i * 0.12}s"></i>`).join("") + "</div>" : ""}
          </div>
          ${sparkline(tpsSeries.length > 1 ? tpsSeries : [1, 2, 1.6, 2.4, 2, 2.8], 38)}
          <div class="metrics" style="margin-top:8px">
            ${metric("last latency", last ? String(last.latencyMs) : "—", "ms")}
            ${metric("first token", last ? String(last.ttftMs) : "—", "ms", "tone-violet")}
          </div>
        </section>

        <section class="card hud">
          <div class="card__head">${icon("cpu")}<h3>Runtime</h3></div>
          <div class="kvlist">
            ${kv("gauge", "engine", linked() ? state.provider.kind : "simulator")}
            ${kv("waves", "model", linked() ? state.provider.model : "ultron-demo", true)}
            ${kv("timer", "uptime", uptime(), true)}
            ${kv("zap", "runs", String(state.telemetry.length))}
          </div>
        </section>

        <section class="card hud">
          <div class="card__head">${icon("trending")}<h3>First-token drift</h3></div>
          ${sparkline(ttftSeries.length > 1 ? ttftSeries : [40, 55, 48, 62, 51], 34, "#a78bfa")}
          <div class="axis"><span>older</span><span>now</span></div>
        </section>
      </div>
      <button class="intel__foot" data-act="nav" data-view="telemetry">full telemetry ${icon("chevron-right")}</button>
    </aside>`;
  }

  function metric(label, value, unit, tone) {
    return `<div class="metric"><div class="metric__label">${esc(label)}</div>
      <div class="metric__value"><b class="${tone || ""}">${esc(value)}</b>${unit ? `<small>${unit}</small>` : ""}</div></div>`;
  }
  function kv(ico, label, value, mono) {
    return `<div class="kv">${icon(ico)}<span class="kv__label">${label}</span><span class="kv__rule"></span>
      <span class="kv__value ${mono ? "kv__value--mono" : ""}">${esc(value)}</span></div>`;
  }
  function uptime() {
    const s = Math.floor((performance.now() / 1000 + 137) % 86400);
    return [Math.floor(s / 3600), Math.floor((s / 60) % 60), s % 60].map((n) => String(n).padStart(2, "0")).join(":");
  }

  function sparkline(data, height, tone) {
    height = height || 34;
    tone = tone || "#22d3ee";
    if (!data || data.length < 2) return `<div class="spark spark--empty" style="height:${height}px">no signal</div>`;
    const w = 100;
    const max = Math.max.apply(null, data);
    const min = Math.min.apply(null, data, 0);
    const range = max - min || 1;
    const pts = data.map((v, i) => {
      const x = (i / (data.length - 1)) * w;
      const y = height - ((v - min) / range) * (height - 6) - 3;
      return x.toFixed(2) + "," + y.toFixed(2);
    });
    const line = "M" + pts.join(" L");
    const area = line + ` L${w},${height} L0,${height} Z`;
    const gid = "sg" + tone.replace(/[^a-z0-9]/gi, "");
    return `<svg class="spark" viewBox="0 0 ${w} ${height}" preserveAspectRatio="none" style="height:${height}px" aria-hidden="true">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${tone}" stop-opacity=".35"/><stop offset="100%" stop-color="${tone}" stop-opacity="0"/>
      </linearGradient></defs>
      <path d="${area}" fill="url(#${gid})"/>
      <path d="${line}" fill="none" stroke="${tone}" stroke-width="1.3" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
    </svg>`;
  }

  /* ------------- Telemetry ------------- */
  function telemetryView() {
    const runs = state.telemetry;
    const head = (sub, ico, actions) => `<div class="viewhead">
      <div><div class="viewhead__eyebrow">${icon(ico)}<span class="micro">${sub}</span></div>
      <h1 class="viewhead__title text-silver">Telemetry</h1></div>
      <div class="viewhead__actions">${actions || ""}</div>
    </div>`;

    if (!runs.length) {
      return `<div class="view view--scroll"><div class="view__inner">
        ${head("inference observability", "activity")}
        <div class="panel"><div class="empty">
          <div class="empty__icon">${icon("bar-chart")}</div>
          <h3>No inference recorded yet</h3>
          <p>Run a prompt in the console and every token, latency and throughput sample will land here in real time.</p>
          <button class="btn-plasma" data-act="nav" data-view="console">Open console</button>
        </div></div>
      </div></div>`;
    }

    const ok = runs.filter((r) => r.ok);
    const totalTokens = ok.reduce((n, r) => n + r.completionTokens + r.promptTokens, 0);
    const avgTps = ok.length ? ok.reduce((n, r) => n + r.tps, 0) / ok.length : 0;
    const avgLat = ok.length ? ok.reduce((n, r) => n + r.latencyMs, 0) / ok.length : 0;
    const avgTtft = ok.length ? ok.reduce((n, r) => n + r.ttftMs, 0) / ok.length : 0;
    const tpsSeries = runs.slice().reverse().map((r) => r.tps);
    const ttftSeries = runs.slice().reverse().map((r) => r.ttftMs);
    const peak = ok.reduce((a, b) => (a.tps > b.tps ? a : b), ok[0] || runs[0]);

    return `<div class="view view--scroll"><div class="view__inner">
      ${head("inference observability", "activity", `<button class="btn-ghost" data-act="export-telemetry">${icon("download")}Export JSON</button>`)}
      <div class="grid grid--12">
        <div class="panel col-12"><div class="kpis">
          ${kpiCell("layers", "runs", runs.length, "", "tone-plasma")}
          ${kpiCell("check-circle", "success", Math.round((ok.length / runs.length) * 100) + "%", "", "tone-lime")}
          ${kpiCell("gauge", "avg tok/s", avgTps.toFixed(1), "", "tone-violet")}
          ${kpiCell("clock", "avg latency", Math.round(avgLat) + "ms", "", "tone-plasma")}
          ${kpiCell("zap", "tokens", compact(totalTokens), "", "tone-magenta")}
        </div></div>

        <div class="panel panel--glow col-7">
          <div class="panel__head"><div class="panel__title">${icon("trending")}<h2>Throughput</h2><span class="micro">tokens / second</span></div><span class="micro">${tpsSeries.length} samples</span></div>
          <div class="panel__body">
            <div style="display:flex;align-items:baseline;gap:8px;margin-bottom:16px">
              <span class="text-gradient" style="font-family:var(--font-display);font-size:34px;font-weight:600;line-height:1;letter-spacing:-.02em">${avgTps.toFixed(1)}</span>
              <span style="font-family:var(--font-mono);font-size:11px;color:var(--text-mute)">avg tok/s</span>
              <span style="margin-left:auto;display:flex;align-items:center;gap:6px;font-family:var(--font-mono);font-size:10px;color:rgba(163,230,53,.8)"><span class="dot dot--lime dot--live"></span>peak ${peak ? peak.tps.toFixed(1) : "0.0"}</span>
            </div>
            <div style="border:1px solid rgba(148,163,184,.06);border-radius:8px;background:rgba(0,0,0,.2);padding:12px">
              ${sparkline(tpsSeries, 146)}
            </div>
          </div>
        </div>

        <div class="panel col-5">
          <div class="panel__head"><div class="panel__title">${icon("clock")}<h2>First-token latency</h2><span class="micro">ttft</span></div></div>
          <div class="panel__body">
            <div style="display:flex;align-items:baseline;gap:8px;margin-bottom:16px">
              <span class="tone-violet" style="font-family:var(--font-display);font-size:30px;font-weight:600;line-height:1;letter-spacing:-.02em">${Math.round(avgTtft)}</span>
              <span style="font-family:var(--font-mono);font-size:11px;color:var(--text-mute)">ms avg</span>
            </div>
            <div style="border:1px solid rgba(148,163,184,.06);border-radius:8px;background:rgba(0,0,0,.2);padding:12px">
              ${sparkline(ttftSeries, 118, "#a78bfa")}
            </div>
            <div style="margin-top:16px;display:flex;flex-direction:column;gap:12px">
              ${dist("warm", 32, "meter--lime")}${dist("normal", 48, "")}${dist("cold", 20, "meter--magenta")}
            </div>
          </div>
        </div>

        <div class="panel col-12">
          <div class="panel__head"><div class="panel__title">${icon("cpu")}<h2>Inference log</h2><span class="micro">most recent first</span></div><span class="micro">${runs.length} entries</span></div>
          <div class="tablewrap"><table class="table"><thead><tr>
            <th>status</th><th>time</th><th>model</th><th>persona</th><th>prompt</th><th>output</th><th>ttft</th><th>latency</th><th>tok/s</th>
          </tr></thead><tbody>
            ${runs.slice(0, 40).map((r) => {
              const p = state.personas.find((x) => x.id === r.personaId);
              return `<tr>
                <td class="${r.ok ? "ok" : "bad"}">${icon(r.ok ? "check-circle" : "x-circle")}</td>
                <td class="num">${fmtTime(r.ts)}</td>
                <td class="num" style="color:var(--text)">${esc(r.model)}</td>
                <td>${esc(p ? p.codename : "—")}</td>
                <td class="num">${r.promptTokens}</td>
                <td class="num">${r.completionTokens}</td>
                <td class="num tone-violet">${r.ttftMs}ms</td>
                <td class="num">${r.latencyMs}ms</td>
                <td class="num tone-plasma">${r.tps.toFixed(1)}</td>
              </tr>`;
            }).join("")}
          </tbody></table></div>
        </div>
      </div>
    </div></div>`;
  }

  function kpiCell(ico, label, value, hint, tone) {
    return `<div class="kpi">${icon(ico)}<div><div class="stat__label">${label}</div>
      <div class="stat__value"><b class="${tone}">${value}</b></div>${hint ? `<div class="stat__hint">${hint}</div>` : ""}</div></div>`;
  }
  function dist(label, pct, cls) {
    return `<div><div class="meterhead" style="margin-bottom:4px"><span class="micro">${label}</span><span>${pct}%</span></div>
      <div class="meter ${cls}" style="height:3px"><i style="width:${pct}%"></i></div></div>`;
  }

  /* ------------- Memory ------------- */
  function memoryView() {
    const q = state.ui.memoryQuery || "";
    const filter = state.ui.memoryFilter || "all";
    const list = state.conversations
      .filter((c) => (filter === "all" ? true : c.personaId === filter))
      .filter((c) => {
        if (!q.trim()) return true;
        const s = q.trim().toLowerCase();
        return c.title.toLowerCase().includes(s) || c.messages.some((m) => m.content.toLowerCase().includes(s));
      })
      .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.updatedAt - a.updatedAt);

    const totalMsgs = state.conversations.reduce((n, c) => n + c.messages.length, 0);
    const totalTokens = state.conversations.reduce((n, c) => n + c.messages.reduce((t, m) => t + (m.tokens || 0), 0), 0);
    const footprint = (JSON.stringify(state.conversations).length / 1024).toFixed(1) + " KB";

    return `<div class="view view--scroll"><div class="view__inner">
      <div class="viewhead">
        <div><div class="viewhead__eyebrow">${icon("database")}<span class="micro">persistent conversation archive</span></div>
        <h1 class="viewhead__title text-silver">Memory Vault</h1></div>
        <div class="viewhead__actions">
          <button class="btn-ghost" data-act="export-memory-md">${icon("download")}Markdown</button>
          <button class="btn-ghost" data-act="export-memory-json">${icon("download")}JSON</button>
        </div>
      </div>

      <div class="grid grid--12">
        <div class="panel col-12"><div class="kpis" style="grid-template-columns:repeat(4,1fr)">
          ${kpiCell("message", "threads", state.conversations.length, "", "tone-plasma")}
          ${kpiCell("layers", "messages", totalMsgs, "", "tone-violet")}
          ${kpiCell("zap", "tokens tracked", totalTokens, "", "tone-lime")}
          ${kpiCell("database", "footprint", footprint, "", "tone-magenta")}
        </div></div>

        <div class="panel col-12">
          <div class="panel__head">
            <div class="panel__title">${icon("sparkles")}<h2>Archive</h2><span class="micro">${list.length} / ${state.conversations.length}</span></div>
            <div style="display:flex;align-items:center;gap:8px">
              <select class="select" id="memFilter" data-model="ui.memoryFilter">
                <option value="all" ${filter === "all" ? "selected" : ""}>all personas</option>
                ${state.personas.map((p) => `<option value="${p.id}" ${filter === p.id ? "selected" : ""}>${esc(p.codename)}</option>`).join("")}
              </select>
              ${state.conversations.length ? `<button class="btn-danger" data-act="purge">${icon("trash")}purge</button>` : ""}
            </div>
          </div>
          <div class="searchbar">${icon("search")}<input id="memSearch" data-model="ui.memoryQuery" value="${esc(q)}" placeholder="Search titles and message bodies…" /></div>
          ${list.length === 0
            ? `<div class="empty"><div class="empty__icon">${icon("message")}</div>
               <h3>${q ? "No matching threads" : "The vault is empty"}</h3>
               <p>${q ? "Try a different term, or clear the search to see the whole archive." : "Every conversation you start is persisted locally and surfaces here, ready to resume."}</p></div>`
            : `<div class="memlist">${list.map((c) => {
                const p = state.personas.find((x) => x.id === c.personaId);
                const last = c.messages[c.messages.length - 1];
                return `<div class="memrow" data-active="${c.id === state.activeId}">
                  <div class="memrow__icon">${icon("message")}</div>
                  <button class="memrow__main" data-act="select-thread" data-id="${c.id}">
                    <div class="memrow__title">${c.pinned ? icon("pin") : ""}<span>${esc(titleFrom(c.title, 70))}</span></div>
                    <div class="memrow__snippet">${esc((last ? stripMd(last.content) : "no messages").slice(0, 150))}</div>
                    <div class="memrow__meta"><span>${c.messages.length} msg</span><i>·</i><span>${esc(p ? p.codename : "core")}</span><i>·</i><span>${relTime(c.updatedAt)}</span></div>
                  </button>
                  <div class="memrow__acts">
                    <button class="iconbtn" data-act="pin-thread" data-id="${c.id}" title="${c.pinned ? "Unpin" : "Pin"}">${icon("pin")}</button>
                    <button class="iconbtn" data-act="delete-thread" data-id="${c.id}" title="Delete">${icon("trash")}</button>
                  </div>
                </div>`;
              }).join("")}</div>`}
        </div>

        <div class="panel col-12"><div class="hintrow">${icon("upload")}<span>Imports from other clients are on the roadmap. Export is lossless — every turn, token count and timestamp is preserved.</span></div></div>
      </div>
    </div></div>`;
  }

  /* ------------- Personas ------------- */
  function personasView() {
    return `<div class="view view--scroll"><div class="view__inner">
      <div class="viewhead">
        <div><div class="viewhead__eyebrow">${icon("users")}<span class="micro">behavioural profiles</span></div>
        <h1 class="viewhead__title text-silver">Persona Forge</h1></div>
        <div class="viewhead__actions"><button class="btn-plasma" data-act="new-persona">${icon("plus")}Forge persona</button></div>
      </div>

      <div class="infoNote">${icon("sparkles")}<span>The active persona's system prompt is injected at the head of every request. Switching personas changes tone, reasoning style and constraints — the thread stays intact.</span></div>

      <div class="personagrid">
        ${state.personas.map((p) => {
          const active = p.id === state.activePersonaId;
          const threads = state.conversations.filter((c) => c.personaId === p.id).length;
          return `<div class="personacard" data-accent="${p.accent}" data-active="${active}">
            ${active ? `<span class="personacard__bound"><span class="dot" style="width:4px;height:4px"></span>bound</span>` : ""}
            <div class="personacard__icon">${icon("sparkles")}</div>
            <div class="personacard__name"><h3>${esc(p.name)}</h3><span>${esc(p.codename)}</span>${p.builtIn ? icon("lock") : ""}</div>
            <p class="personacard__tagline">${esc(p.tagline)}</p>
            <div class="personacard__prompt"><div class="micro">system prompt</div><p>${esc(p.systemPrompt)}</p></div>
            <div class="personacard__foot">
              <span class="personacard__count">${threads} thread${threads === 1 ? "" : "s"}</span>
              <div class="personacard__btns">
                <button class="iconbtn" data-act="edit-persona" data-id="${p.id}" title="Edit">${icon("pencil")}</button>
                ${p.builtIn ? "" : `<button class="iconbtn" data-act="delete-persona" data-id="${p.id}" title="Delete">${icon("trash")}</button>`}
                <button class="bindbtn ${active ? "" : "btn-plasma"}" data-act="bind-persona" data-id="${p.id}" data-active="${active}" ${active ? "disabled" : ""}>
                  ${active ? icon("check") + "active" : "Bind"}
                </button>
              </div>
            </div>
          </div>`;
        }).join("")}
      </div>

      <div class="panel" style="margin-top:16px">
        <div class="panel__head"><div class="panel__title">${icon("sparkles")}<h2>How personas shape inference</h2></div></div>
        <div class="panel__body" style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px;font-size:12.5px;line-height:1.6;color:var(--text-dim)">
          <div><div class="micro micro--bright" style="margin-bottom:4px">prompt architecture</div>Requests are assembled as <code style="font-family:var(--font-mono);color:var(--plasma-soft)">[persona] + [global] + [history]</code>. The persona always wins conflicts with the global addendum.</div>
          <div><div class="micro micro--bright" style="margin-bottom:4px">context budget</div>Each persona competes for the same context window. Long system prompts eat tokens on every turn — keep them sharp.</div>
          <div><div class="micro micro--bright" style="margin-bottom:4px">thread binding</div>A thread remembers the persona it started with. Rebinding mid-thread is allowed but you own the tonal drift.</div>
        </div>
      </div>
    </div>${state.ui.personaEditor !== null ? personaEditorHtml() : ""}</div>`;
  }

  function personaEditorHtml() {
    const id = state.ui.personaEditor;
    const p = id === "new" ? null : state.personas.find((x) => x.id === id);
    const draft = state.ui.personaDraft || { name: "", codename: "", tagline: "", systemPrompt: "", accent: "plasma" };
    const valid = draft.name.trim().length > 0 && draft.systemPrompt.trim().length > 10;
    return `<div class="overlay overlay--center">
      <div class="overlay__scrim" data-act="close-persona-editor"></div>
      <div class="modal modal--wide" role="dialog" aria-modal="true" aria-label="Persona editor">
        <div class="modal__head"><h2>${icon("sparkles")} ${p ? "Edit persona" : "Forge persona"}</h2>
          <button class="iconbtn" data-act="close-persona-editor" aria-label="Close">${icon("x")}</button></div>
        <div class="modal__body">
          <div style="display:grid;grid-template-columns:1fr 120px;gap:12px">
            <label class="field"><span class="field__label micro">name</span>
              <input class="input" data-pdraft="name" value="${esc(draft.name)}" placeholder="e.g. Architect" /></label>
            <label class="field"><span class="field__label micro">codename</span>
              <input class="input" data-pdraft="codename" value="${esc(draft.codename)}" placeholder="ARCH" maxlength="8" /></label>
          </div>
          <label class="field"><span class="field__label micro">tagline</span>
            <input class="input" data-pdraft="tagline" value="${esc(draft.tagline)}" placeholder="One line describing its role" /></label>
          <label class="field"><span class="field__label micro">system prompt <em style="font-style:normal;text-transform:none;letter-spacing:0;color:var(--text-ghost)">${draft.systemPrompt.length} chars</em></span>
            <textarea class="input" rows="6" data-pdraft="systemPrompt" placeholder="You are…">${esc(draft.systemPrompt)}</textarea></label>
          <div><span class="micro" style="display:block;margin-bottom:6px">accent</span>
            <div class="swatches">
              ${["plasma", "violet", "magenta", "lime", "ember"].map((a) => `<button class="swatch swatch--${a}" data-act="persona-accent" data-accent="${a}" data-on="${draft.accent === a}"></button>`).join("")}
            </div>
          </div>
        </div>
        <div class="modal__foot">
          <button class="btn-ghost" data-act="close-persona-editor">Cancel</button>
          <button class="btn-plasma" data-act="save-persona" ${valid ? "" : "disabled"}>${p ? "Save changes" : "Forge"}</button>
        </div>
      </div>
    </div>`;
  }

  /* ------------- Settings ------------- */
  const SETTINGS_TABS = [
    { id: "link", label: "Neural Link", icon: "plug" },
    { id: "runtime", label: "Inference", icon: "cpu" },
    { id: "persona", label: "Identity", icon: "user" },
    { id: "appearance", label: "Appearance", icon: "palette" },
    { id: "privacy", label: "Privacy", icon: "shield" },
    { id: "about", label: "About", icon: "sparkles" },
  ];

  function settingsView() {
    const tab = state.ui.settingsTab || "link";
    return `<div class="view view--scroll"><div class="view__inner">
      <div class="viewhead">
        <div><div class="viewhead__eyebrow">${icon("settings")}<span class="micro">console settings</span></div>
        <h1 class="viewhead__title text-silver">Configuration</h1></div>
      </div>
      <div class="settings">
        <nav class="settings__nav">
          ${SETTINGS_TABS.map((t) => `<button class="navitem" data-act="settings-tab" data-tab="${t.id}" data-active="${tab === t.id}">
            ${icon(t.icon)}<span class="navitem__label">${t.label}</span></button>`).join("")}
        </nav>
        <div class="settings__panes">
          ${tab === "link" ? settingsLink() : ""}
          ${tab === "runtime" ? settingsRuntime() : ""}
          ${tab === "persona" ? settingsIdentity() : ""}
          ${tab === "appearance" ? settingsAppearance() : ""}
          ${tab === "privacy" ? settingsPrivacy() : ""}
          ${tab === "about" ? settingsAbout() : ""}
        </div>
      </div>
    </div></div>`;
  }

  function settingsLink() {
    const pv = state.provider;
    const test = state.ui.testResult;
    const presets = [
      { label: "Ollama", kind: "ollama", url: "http://127.0.0.1:11434", model: "llama3.2" },
      { label: "LM Studio", kind: "openai", url: "http://127.0.0.1:1234/v1", model: "local-model" },
      { label: "llama.cpp", kind: "openai", url: "http://127.0.0.1:8080/v1", model: "local-model" },
      { label: "Simulator", kind: "demo", url: "", model: "ultron-demo" },
    ];
    return `
      <div class="panel">
        <div class="panel__head"><div class="panel__title">${icon("wifi")}<h2>Connection mode</h2><span class="micro">how ULTRON reaches your model</span></div>
          <span class="dot ${pv.kind === "demo" ? "dot--off" : "dot--live"}"></span></div>
        <div class="presetgrid">
          ${presets.map((p) => {
            const on = pv.kind === p.kind && (p.kind === "demo" || pv.baseUrl === p.url);
            return `<button class="preset" data-act="preset" data-kind="${p.kind}" data-url="${p.url}" data-model="${p.model}" data-on="${on}">
              <div class="preset__head"><span>${icon("server")}${p.label}</span>${on ? icon("check") : ""}</div>
              <div class="preset__url">${p.kind === "demo" ? "in-browser simulation" : esc(p.url)}</div>
            </button>`;
          }).join("")}
        </div>
      </div>

      <div class="panel">
        <div class="panel__head"><div class="panel__title">${icon("database")}<h2>Endpoint</h2><span class="micro">provider credentials</span></div></div>
        <div class="panel__body" style="display:flex;flex-direction:column;gap:16px">
          <label class="field"><span class="field__label"><span class="micro">base url</span><em style="font-style:normal;font-size:11px;color:var(--text-ghost)">${pv.kind === "demo" ? "ignored in simulator" : "must allow this origin (CORS)"}</em></span>
            <input class="input" data-model="provider.baseUrl" value="${esc(pv.baseUrl)}" placeholder="http://127.0.0.1:11434" ${pv.kind === "demo" ? "disabled" : ""} /></label>
          <label class="field"><span class="field__label"><span class="micro">model</span><em style="font-style:normal;font-size:11px;color:var(--text-ghost)">exact tag as reported by the server</em></span>
            <input class="input" data-model="provider.model" value="${esc(pv.model)}" placeholder="llama3.2" /></label>
          ${pv.kind === "openai" ? `<label class="field"><span class="field__label micro">api key <em style="font-style:normal;text-transform:none;color:var(--text-ghost)">optional for local servers</em></span>
            <input class="input" type="password" data-model="provider.apiKey" value="${esc(pv.apiKey)}" placeholder="sk-local-…" /></label>` : ""}
          <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
            <button class="btn-plasma" data-act="test-link" ${pv.kind === "demo" ? "disabled" : ""}>${icon("activity")}Test connection</button>
            ${test ? `<div class="testresult" data-ok="${test.ok}">${icon(test.ok ? "check" : "shield")}${esc(test.message)} · ${test.ms}ms</div>` : ""}
          </div>
          ${test && test.models && test.models.length ? `<div style="border:1px solid rgba(148,163,184,.1);border-radius:8px;background:rgba(0,0,0,.25);padding:12px">
            <div class="micro" style="margin-bottom:8px">available models — click to bind</div>
            <div class="modelchips">${test.models.map((m) => `<button class="modelchip" data-act="bind-model" data-model="${esc(m)}" data-on="${pv.model === m}">${esc(m)}</button>`).join("")}</div>
          </div>` : ""}
        </div>
      </div>

      <div class="panel">
        <div class="panel__head"><div class="panel__title">${icon("shield")}<h2>CORS quick-fix</h2><span class="micro">one-time setup</span></div></div>
        <div class="panel__body" style="display:flex;flex-direction:column;gap:12px;font-size:12px;line-height:1.65;color:var(--text-mute)">
          <p>Browsers block cross-origin calls unless the model server opts in. Start Ollama with an allowed origin:</p>
          <pre class="codehint">OLLAMA_ORIGINS="*" ollama serve

# Windows (PowerShell)
$env:OLLAMA_ORIGINS="*"; ollama serve</pre>
          <p style="color:var(--text-ghost)">Serving this page through a reverse proxy on the same origin (nginx, Caddy) also sidesteps CORS entirely — map a path to <span style="font-family:var(--font-mono);color:var(--text-dim)">127.0.0.1:11434</span> and use that path as the base URL.</p>
        </div>
      </div>`;
  }

  function settingsRuntime() {
    const b = state.behavior;
    return `
      <div class="panel">
        <div class="panel__head"><div class="panel__title">${icon("gauge")}<h2>Generation</h2><span class="micro">request shape</span></div></div>
        <div style="padding:8px">
          ${toggleRow("streamResponse", "Stream tokens", "Render tokens as they arrive. Disable for lower CPU on slow machines.")}
          ${toggleRow("keepHistory", "Persist conversation history", "Keep threads in local storage between sessions.")}
          ${toggleRow("autoTitle", "Auto-title threads", "Derive a title from the first prompt.")}
        </div>
      </div>
      <div class="panel">
        <div class="panel__head"><div class="panel__title">${icon("sliders")}<h2>Sampling &amp; context</h2></div></div>
        <div class="panel__body" style="display:flex;flex-direction:column;gap:20px">
          <div>
            <div class="meterhead" style="margin-bottom:8px"><span class="micro">temperature</span><span class="tone-plasma">${b.temperature.toFixed(2)}</span></div>
            <input type="range" class="range" min="0" max="1.5" step="0.05" value="${b.temperature}" data-model="behavior.temperature" data-num="true" />
            <p style="margin-top:6px;font-size:11px;color:var(--text-ghost)">Lower is deterministic. Higher is explorative.</p>
          </div>
          <div>
            <div class="meterhead" style="margin-bottom:8px"><span class="micro">context window (turns)</span><span class="tone-plasma">${b.maxContextMessages}</span></div>
            <input type="range" class="range" min="2" max="64" step="2" value="${b.maxContextMessages}" data-model="behavior.maxContextMessages" data-num="true" />
            <p style="margin-top:6px;font-size:11px;color:var(--text-ghost)">Older turns are dropped from the request first — the transcript stays complete.</p>
          </div>
        </div>
      </div>`;
  }

  function toggleRow(key, label, desc) {
    const on = !!state.appearance[key] || !!state.behavior[key];
    const group = state.appearance[key] !== undefined ? "appearance" : "behavior";
    return `<button class="toggle" data-act="toggle" data-group="${group}" data-key="${key}">
      <span class="toggle__text"><span class="toggle__label">${label}</span><span class="toggle__desc">${desc}</span></span>
      <span class="switch" data-on="${on}"></span></button>`;
  }

  function settingsIdentity() {
    const p = activePersona();
    return `
      <div class="panel">
        <div class="panel__head"><div class="panel__title">${icon("user")}<h2>Global system addendum</h2><span class="micro">appended to every persona</span></div></div>
        <div class="panel__body">
          <label class="field"><span class="field__label micro">system prompt <em style="font-style:normal;text-transform:none;color:var(--text-ghost)">optional</em></span>
            <textarea class="input" rows="5" data-model="provider.systemPrompt" placeholder="e.g. Always answer in British English. Never use emojis.">${esc(state.provider.systemPrompt)}</textarea></label>
        </div>
      </div>
      <div class="panel">
        <div class="panel__head"><div class="panel__title">${icon("crown")}<h2>Bound persona</h2></div></div>
        <div class="panel__body">
          <div class="hud" style="border:1px solid rgba(34,211,238,.2);border-radius:12px;background:rgba(34,211,238,.035);padding:16px">
            <div style="display:flex;align-items:center;gap:8px">${icon("sparkles")}
              <span style="font-family:var(--font-display);font-size:15px;font-weight:600;color:var(--text-bright)">${esc(p.name)}</span>
              <span class="micro">${esc(p.codename)}</span></div>
            <p style="margin-top:8px;font-family:var(--font-mono);font-size:11px;line-height:1.7;color:var(--text-dim)">${esc(p.systemPrompt)}</p>
          </div>
        </div>
      </div>`;
  }

  function settingsAppearance() {
    const a = state.appearance;
    const footprint = (() => { try { return (localStorage.getItem(STORAGE_KEY) || "").length; } catch { return 0; } })();
    return `
      <div class="panel">
        <div class="panel__head"><div class="panel__title">${icon("palette")}<h2>Visual system</h2><span class="micro">cosmetic only</span></div></div>
        <div class="panel__body">
          <div class="setrow">
            <span class="setrow__label">Accent</span>
            <div class="swatches">
              ${["plasma", "violet", "magenta", "lime"].map((c) => `<button class="swatch swatch--${c}" data-act="accent" data-accent="${c}" data-on="${a.accent === c}" title="${c}"></button>`).join("")}
            </div>
          </div>
          <div class="setrow">
            <span class="setrow__label">Density</span>
            <div class="seg">
              ${[["comfortable", "Comfort"], ["compact", "Compact"]].map(([v, l]) => `<button data-act="density" data-value="${v}" data-on="${a.density === v}">${l}</button>`).join("")}
            </div>
          </div>
        </div>
      </div>
      <div class="panel">
        <div class="panel__head"><div class="panel__title">${icon("zap")}<h2>Atmosphere</h2><span class="micro">performance coupling</span></div></div>
        <div style="padding:8px">
          ${toggleRow("ambience", "Ambient particles", "Drifting constellation field. Disable to save battery on laptops.")}
          ${toggleRow("scanlines", "CRT scanlines", "Subtle horizontal texture across the backdrop.")}
          ${toggleRow("typewriter", "Typewriter streaming", "Animate a live caret while tokens arrive.")}
          ${toggleRow("sound", "Interface cues", "Short tones on transmit and completion. Off by default.")}
        </div>
      </div>
      <div class="panel">
        <div class="panel__head"><div class="panel__title">${icon("database")}<h2>Storage</h2></div></div>
        <div class="panel__body">
          <div class="meterhead"><span class="micro">local storage footprint</span><span>${(footprint / 1024).toFixed(1)} KB / ~5 MB</span></div>
          <div class="meter"><i style="width:${Math.min(100, (footprint / (5 * 1024 * 1024)) * 100)}%"></i></div>
          <p style="margin-top:8px;font-size:11px;color:var(--text-ghost)">Threads, telemetry and settings live in this browser only. Nothing is uploaded.${linked() ? " Prompts are sent only to your configured endpoint." : ""}</p>
        </div>
      </div>`;
  }

  function settingsPrivacy() {
    const rows = [
      ["Transcripts", "Stored in your browser's localStorage. Never transmitted."],
      ["Prompts", "Sent only to the endpoint you configure — typically localhost."],
      ["Telemetry", "Computed in-browser from your own runs. Exportable, never uploaded."],
      ["Analytics", "None. No third-party scripts, no tracking pixels, no remotely-fetched fonts."],
    ];
    return `
      <div class="panel">
        <div class="panel__head"><div class="panel__title">${icon("shield")}<h2>Data boundary</h2></div></div>
        ${rows.map(([k, v]) => `<div class="privacyrow">${icon("check")}<div><b>${k}</b><span>${v}</span></div></div>`).join("")}
      </div>
      <div class="panel">
        <div class="panel__head"><div class="panel__title">${icon("rotate")}<h2>Reset</h2></div></div>
        <div class="panel__body" style="display:flex;align-items:center;justify-content:space-between;gap:16px">
          <p style="font-size:12px;color:var(--text-mute);max-width:420px">Wipe threads, telemetry, personas and settings, returning the console to factory state.</p>
          <button class="btn-danger" data-act="factory-reset" style="flex:none;padding:8px 14px;font-size:12px">Factory reset</button>
        </div>
      </div>`;
  }

  function settingsAbout() {
    const totalTokens = state.telemetry.reduce((n, t) => n + t.completionTokens, 0);
    const stack = [
      ["HTML", "semantic shell"], ["CSS", "design tokens"], ["Vanilla JS", "zero deps"],
      ["localStorage", "persistence"], ["Ollama API", "native streaming"], ["OpenAI API", "compatible"], ["WebAudio", "interface cues"], ["Zero cloud", "no outbound calls"],
    ];
    return `
      <div class="panel">
        <div class="panel__body" style="position:relative;overflow:hidden;padding:24px">
          <div style="position:absolute;right:-64px;top:-64px;width:224px;height:224px;border-radius:50%;background:rgba(34,211,238,.1);filter:blur(60px)"></div>
          <div style="position:relative">
            <div style="display:flex;align-items:center;gap:12px">
              <div style="width:48px;height:48px;display:flex;align-items:center;justify-content:center;border-radius:16px;border:1px solid rgba(34,211,238,.3);background:linear-gradient(135deg,rgba(34,211,238,.2),rgba(167,139,250,.1));color:var(--plasma)">${icon("sparkles")}</div>
              <div><h2 style="font-family:var(--font-display);font-size:20px;font-weight:700;letter-spacing:.14em;color:var(--text-bright)">ULTRON</h2>
                <p class="micro" style="margin-top:2px">local intelligence console · v2.0.0</p></div>
            </div>
            <p style="margin-top:16px;max-width:520px;font-size:13px;line-height:1.7;color:var(--text-dim)">A premium, offline-first interface for models running on your own hardware. Streaming inference, per-turn telemetry, persistent memory and a persona system — all in one instrument panel, in three files.</p>
            <div style="margin-top:20px;display:grid;grid-template-columns:repeat(3,1fr);gap:12px">
              ${[["threads", state.conversations.length], ["runs", state.telemetry.length], ["tokens", totalTokens]].map(([k, v]) =>
                `<div style="border:1px solid rgba(148,163,184,.1);border-radius:8px;background:rgba(0,0,0,.25);padding:8px 12px">
                  <div class="micro">${k}</div><div class="tone-plasma" style="font-family:var(--font-display);font-size:17px;font-weight:600">${v}</div></div>`).join("")}
            </div>
            <div style="margin-top:20px;display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn-ghost" data-act="copy-repo">${icon("copy")}Copy repo link</button>
              <a class="btn-ghost" href="https://github.com/codewithsayak/ULTRON-AI" target="_blank" rel="noreferrer">${icon("external")}View source</a>
            </div>
          </div>
        </div>
      </div>
      <div class="panel">
        <div class="panel__head"><div class="panel__title">${icon("cpu")}<h2>Stack</h2></div></div>
        <div class="panel__body"><div class="stackgrid">
          ${stack.map(([k, v]) => `<div class="stackitem"><b>${k}</b><span>${v}</span></div>`).join("")}
        </div></div>
      </div>`;
  }

  /* ------------------------------------------------------------------
     10. Chrome: rail + topbar
  ------------------------------------------------------------------ */
  function railHtml() {
    const p = activePersona();
    const collapsed = state.ui.railCollapsed;
    const q = (state.ui.threadFilter || "").trim().toLowerCase();
    const threads = state.conversations
      .slice()
      .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.updatedAt - a.updatedAt)
      .filter((c) => !q || c.title.toLowerCase().includes(q));

    return `<aside class="rail ${collapsed ? "rail--collapsed" : ""}" id="rail">
      <div class="rail__brand">
        <div class="mark">
          <svg viewBox="0 0 40 40" class="mark__svg">
            <defs><linearGradient id="markGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#67e8f9"/><stop offset="55%" stop-color="#22d3ee"/><stop offset="100%" stop-color="#a78bfa"/>
            </linearGradient></defs>
            <circle cx="20" cy="20" r="18" fill="none" stroke="url(#markGrad)" stroke-opacity=".28"/>
            <circle class="mark__arc" cx="20" cy="20" r="18" fill="none" stroke="url(#markGrad)" stroke-width="1.6" stroke-dasharray="18 95" stroke-linecap="round"/>
            <circle cx="20" cy="20" r="11.5" fill="none" stroke="url(#markGrad)" stroke-opacity=".4"/>
            <circle cx="20" cy="20" r="5" fill="url(#markGrad)"/>
            <circle cx="20" cy="20" r="7.2" fill="none" stroke="#ecfeff" stroke-opacity=".55"/>
            <path d="M20 2.5v3M20 34.5v3M2.5 20h3M34.5 20h3" stroke="#67e8f9" stroke-opacity=".6" stroke-linecap="round"/>
          </svg>
        </div>
        <div class="rail__brandtext">
          <div class="rail__wordmark">ULTRON <span class="tag">v2</span></div>
          <div class="rail__linkstate"><span class="dot ${state.runtime.isStreaming ? "dot--live" : linked() ? "dot--live" : ""}" id="brandDot"></span><span>${state.runtime.isStreaming ? "inference" : linked() ? "linked" : "demo"}</span></div>
        </div>
        <button class="iconbtn rail__collapse" data-act="collapse" title="${collapsed ? "Expand rail" : "Collapse rail"}" aria-label="Toggle rail">${icon("chevrons-left")}</button>
      </div>

      <div class="rail__actions">
        <button class="btn-plasma rail__new" data-act="new" title="New transmission">${icon("plus")}<span class="rail__newlabel">New transmission</span></button>
        ${collapsed ? "" : `<button class="btn-ghost iconbtn iconbtn--square" data-act="palette" title="Command palette (Ctrl K)">${icon("command")}</button>`}
      </div>

      <nav class="rail__nav">
        ${NAV.map((n) => `<button class="navitem" data-act="nav" data-view="${n.id}" data-active="${state.view === n.id}">
          ${icon(n.icon)}<span class="navitem__label">${n.label}</span><span class="navitem__num">${n.num}</span></button>`).join("")}
      </nav>

      <div class="rail__threads">
        <div class="rail__threadshead"><span class="micro">Transmissions</span><span class="mono-count">${String(state.conversations.length).padStart(2, "0")}</span></div>
        <div class="rail__search">${icon("search")}
          <input id="threadFilter" data-model="ui.threadFilter" value="${esc(state.ui.threadFilter || "")}" placeholder="Filter threads…" aria-label="Filter threads" />
        </div>
        <div class="rail__threadlist">
          ${threads.length === 0
            ? `<div class="rail__empty">${icon("message")}<p>${q ? "no match" : "empty log"}</p></div>`
            : threads.map((c) => `<div class="thread" data-active="${c.id === state.activeId && state.view === "console"}">
                <button class="thread__btn" data-act="select-thread" data-id="${c.id}">
                  <span class="thread__title">${c.pinned ? icon("pin", "thread__pin") : ""}<span>${esc(titleFrom(c.title, 34))}</span></span>
                  <span class="thread__meta">${relTime(c.updatedAt)} · ${c.messages.length} msg</span>
                </button>
                <button class="thread__more" data-act="thread-menu" data-id="${c.id}" aria-label="Thread options">${icon("more", "icon--sm")}</button>
                ${state.ui.threadMenu === c.id ? `<div class="thread__menu">
                  <button class="menuitem" data-act="pin-thread" data-id="${c.id}">${icon("pin")}${c.pinned ? "Unpin" : "Pin thread"}</button>
                  <button class="menuitem menuitem--danger" data-act="delete-thread" data-id="${c.id}">${icon("trash")}Delete</button>
                </div>` : ""}
              </div>`).join("")}
        </div>
      </div>

      <div class="rail__footer">
        ${collapsed
          ? `<button class="iconbtn" data-act="nav" data-view="personas" title="${esc(p.name)}">${icon("sparkles")}</button>`
          : `<div class="personabox hud">
              <button class="personabox__main" data-act="nav" data-view="personas">
                <span class="personabox__icon">${icon("sparkles")}</span>
                <span class="personabox__text">
                  <span class="personabox__name">${esc(p.name)}</span>
                  <span class="personabox__sub">${esc(p.codename)} · ${linked() ? esc(state.provider.model) : "simulator"}</span>
                </span>
              </button>
              <div class="personabox__link">${icon("cpu", "icon--xs")}<span>${linked() ? esc(safeHost(state.provider.baseUrl)) : "no backend attached"}</span></div>
            </div>`}
      </div>
    </aside>`;
  }

  function topbarHtml() {
    const conv = activeConv();
    const turns = conv ? conv.messages.length : 0;
    const last = state.telemetry[0];
    const section = state.view === "console" ? "live console" : state.view;
    return `<header class="topbar">
      <div class="topbar__left">
        <div class="topbar__section">${icon("radio")}<span class="micro">${section}</span></div>
        <span class="topbar__divider"></span>
        <div class="topbar__titlewrap">
          <div class="topbar__title">${esc(conv ? conv.title : "Awaiting directive")}</div>
          <div class="topbar__meta"><span class="dot ${state.runtime.isStreaming ? "dot--live" : linked() ? "" : "dot--off"}"></span>
            ${state.runtime.isStreaming ? "streaming tokens" : linked() ? esc(state.provider.kind + " · " + state.provider.model) : "simulator active"}
            ${conv ? ` · ${turns} turns` : ""}</div>
        </div>
      </div>
      <div class="topbar__center">
        <button class="palette-trigger" data-act="palette">${icon("search")}<span>command or search…</span><kbd><svg class="icon" style="width:8px;height:8px"><use href="#i-command"/></svg>K</kbd></button>
      </div>
      <div class="topbar__right">
        <div class="cluster">
          <span class="cluster__item">${icon("gauge")}<b id="liveTps">${last ? last.tps.toFixed(1) : "—"}</b> tok/s</span>
          <span class="cluster__sep"></span>
          <span class="cluster__item">${icon("activity")}<b id="liveStatus">${state.runtime.isStreaming ? "busy" : "idle"}</b></span>
        </div>
        <div class="cluster cluster--clock"><span class="dot dot--lime"></span><span id="clock">${fmtClock(Date.now())}</span></div>
        <button class="iconbtn" data-act="toggle-sound" title="Toggle interface cues" aria-label="Toggle interface cues">${icon(state.appearance.sound ? "volume" : "volume-x")}</button>
        <button class="iconbtn" data-act="shortcuts" title="Keyboard shortcuts" aria-label="Keyboard shortcuts">${icon("keyboard")}</button>
        <button class="iconbtn" data-act="fullscreen" title="Fullscreen" aria-label="Fullscreen">${icon("maximize")}</button>
        <button class="iconbtn" data-act="nav" data-view="settings" title="Settings" aria-label="Settings">${icon("settings")}</button>
        <div class="linkpill" data-linked="${linked()}">${icon(linked() ? "wifi" : "wifi-off")}<span>${linked() ? "linked" : "demo"}</span></div>
      </div>
    </header>`;
  }

  function mobileNavHtml() {
    const items = [["console", "Console", "terminal"], ["telemetry", "Stats", "activity"], ["memory", "Memory", "database"], ["personas", "Modes", "users"], ["settings", "Setup", "settings"]];
    return items.map(([id, label, ico]) => `<button data-act="nav" data-view="${id}" data-active="${state.view === id}">
      ${icon(ico)}<span>${label}</span></button>`).join("");
  }

  /* ------------------------------------------------------------------
     11. Palette + modals
  ------------------------------------------------------------------ */
  function paletteItems() {
    const nav = NAV.map((n) => ({ group: "Navigate", label: "Open " + n.label.toLowerCase(), hint: n.num, ico: n.icon, run: () => navTo(n.id) }));
    const actions = [
      { group: "Actions", label: "New transmission", hint: "clear thread", ico: "plus", run: () => { closePalette(); newConversation(); } },
      { group: "Actions", label: "Copy repository link", hint: "", ico: "arrow-right", run: () => { closePalette(); copyText("https://github.com/codewithsayak/ULTRON-AI"); toast("Link copied", "", "success"); } },
      { group: "Actions", label: "Export memory as JSON", hint: "", ico: "download", run: () => { closePalette(); exportMemory("json"); } },
    ];
    const personas = state.personas.map((p) => ({
      group: "Personas", label: p.id === state.activePersonaId ? "Bound — " + p.name : "Bind " + p.name,
      hint: p.codename, ico: "sparkles", run: () => { closePalette(); bindPersona(p.id); },
    }));
    const threads = state.conversations.slice(0, 12).map((c) => ({
      group: "Threads", label: titleFrom(c.title, 52), hint: c.messages.length + " msg", ico: "message",
      run: () => { closePalette(); selectThread(c.id); },
    }));
    return nav.concat(actions, personas, threads);
  }

  let paletteIndex = 0;
  let paletteQuery = "";

  function renderPalette() {
    const root = $("#paletteRoot");
    if (!state.ui.paletteOpen) { root.innerHTML = ""; return; }
    const all = paletteItems();
    const q = paletteQuery.trim().toLowerCase();
    const filtered = q ? all.filter((i) => i.label.toLowerCase().includes(q) || i.group.toLowerCase().includes(q)) : all;
    paletteIndex = clamp(paletteIndex, 0, Math.max(0, filtered.length - 1));

    const groups = {};
    filtered.forEach((item, idx) => {
      (groups[item.group] = groups[item.group] || []).push({ item, idx });
    });

    root.innerHTML = `<div class="overlay">
      <div class="overlay__scrim" data-act="close-palette"></div>
      <div class="palette hud" role="dialog" aria-modal="true" aria-label="Command palette">
        <div class="palette__inputrow">${icon("search")}
          <input class="palette__input" id="paletteInput" placeholder="Type a command, thread, or persona…" value="${esc(paletteQuery)}" autocomplete="off" spellcheck="false" />
          <span class="kbd">esc</span>
        </div>
        <div class="palette__list" id="paletteList">
          ${filtered.length === 0
            ? `<div class="palette__empty">${icon("command")}<p>no commands match</p></div>`
            : Object.keys(groups).map((g) => `<div class="palette__group">
                <div class="palette__grouplabel">${g}</div>
                ${groups[g].map(({ item, idx }) => `<button class="palette__item" data-act="palette-run" data-idx="${idx}" data-sel="${idx === paletteIndex}">
                  ${icon(item.ico)}<span class="palette__label">${esc(item.label)}</span>
                  ${item.hint ? `<span class="palette__hint">${esc(item.hint)}</span>` : ""}
                  ${idx === paletteIndex ? icon("arrow-right", "palette__arrow") : ""}
                </button>`).join("")}
              </div>`).join("")}
        </div>
        <div class="palette__foot"><span><span>↑↓ navigate</span><span>↵ run</span><span>esc close</span></span>
          <span>${linked() ? esc(state.provider.model) : "simulator"}</span></div>
      </div>
    </div>`;

    const input = $("#paletteInput");
    if (input) {
      input.addEventListener("input", () => { paletteQuery = input.value; paletteIndex = 0; renderPalette(); refocusPalette(); });
      refocusPalette();
    }
    const list = $("#paletteList");
    if (list) {
      const sel = list.querySelector('[data-sel="true"]');
      if (sel) sel.scrollIntoView({ block: "nearest" });
    }
    paletteRunFiltered = filtered;
  }

  let paletteRunFiltered = [];
  function refocusPalette() {
    focusInput($("#paletteInput"));
  }
  function openPalette() { state.ui.paletteOpen = true; paletteQuery = ""; paletteIndex = 0; renderPalette(); }
  function closePalette() { state.ui.paletteOpen = false; $("#paletteRoot").innerHTML = ""; }

  function renderShortcuts() {
    const root = $("#modalRoot");
    if (!state.ui.shortcutsOpen) { root.innerHTML = ""; return; }
    const rows = [
      ["⌘ K / Ctrl K", "Command palette"], ["Enter", "Transmit message"], ["Shift Enter", "Insert newline"],
      ["Esc", "Interrupt generation / close overlay"], ["/", "Focus composer"], ["↑ / ↓", "Navigate palette"],
    ];
    root.innerHTML = `<div class="overlay overlay--center">
      <div class="overlay__scrim" data-act="close-shortcuts"></div>
      <div class="modal" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts">
        <div class="modal__head"><h2>${icon("keyboard")} Keyboard</h2>
          <button class="iconbtn" data-act="close-shortcuts" aria-label="Close">${icon("x")}</button></div>
        <div style="padding:8px 20px 16px">
          ${rows.map(([k, v]) => `<div class="shortcutrow"><span>${v}</span><kbd class="kbd">${esc(k)}</kbd></div>`).join("")}
        </div>
        <div class="modal__foot" style="justify-content:center"><button class="micro" data-act="close-shortcuts">dismiss</button></div>
      </div>
    </div>`;
  }

  /* ------------------------------------------------------------------
     12. Render
  ------------------------------------------------------------------ */
  function render() {
    document.body.classList.toggle("no-scanlines", !state.appearance.scanlines);
    document.body.classList.toggle("no-ambience", !state.appearance.ambience);

    const app = $("#app");
    app.innerHTML = `${railHtml()}<div class="stage">${topbarHtml()}<div class="workspace"><main class="view" id="view"></main></div></div>`;

    renderView();
    $("#mobilenav").innerHTML = mobileNavHtml();
    renderPalette();
    renderShortcuts();
    wireComposer();
    restoreScroll();
    updateLiveNumbers();
  }

  function renderView() {
    const view = $("#view");
    if (!view) return;
    if (state.view === "console") view.innerHTML = consoleView();
    else if (state.view === "telemetry") { view.innerHTML = telemetryView(); view.classList.add("animate-in"); }
    else if (state.view === "memory") { view.innerHTML = memoryView(); view.classList.add("animate-in"); }
    else if (state.view === "personas") { view.innerHTML = personasView(); view.classList.add("animate-in"); }
    else if (state.view === "settings") { view.innerHTML = settingsView(); view.classList.add("animate-in"); }

    const intel = $("#intel");
    if (intel) intel.outerHTML = state.view === "console" ? intelRail() : "";
    else if (state.view === "console") {
      const ws = $(".workspace");
      if (ws) ws.insertAdjacentHTML("beforeend", intelRail());
    }
    view.classList.remove("animate-in");
  }

  let scrollPinned = true;

  function wireComposer() {
    const ta = $("#composerInput");
    if (!ta) return;
    focusInput(ta);
    ta.addEventListener("input", () => {
      state.draft = ta.value.slice(0, 12000);
      ta.style.height = "0px";
      ta.style.height = Math.min(ta.scrollHeight, 224) + "px";
      const tok = $("#tokCount");
      const chr = $("#charCount");
      if (tok) tok.textContent = estTokens(state.draft);
      if (chr) chr.textContent = state.draft.length;
      const btn = $("#sendBtn");
      if (btn) btn.disabled = !state.draft.trim();
    });
    ta.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        if (state.draft.trim()) send(state.draft);
      }
      if (e.key === "Escape" && state.runtime.isStreaming) { e.preventDefault(); stopGeneration(); }
    });
    ta.style.height = "0px";
    ta.style.height = Math.min(ta.scrollHeight, 224) + "px";
  }

  function restoreScroll() {
    const scroll = $("#transcriptScroll");
    if (!scroll) return;
    scroll.scrollTop = scroll.scrollHeight;
    scroll.addEventListener("scroll", () => {
      scrollPinned = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 120;
      const jump = $("#jumpBtn");
      if (jump) jump.dataset.show = String(!scrollPinned);
    }, { passive: true });
  }

  function scrollToBottomIfPinned(instant) {
    if (!scrollPinned) return;
    const scroll = $("#transcriptScroll");
    if (!scroll) return;
    scroll.scrollTop = scroll.scrollHeight;
    if (!instant) scroll.scrollTo({ top: scroll.scrollHeight, behavior: "smooth" });
  }

  /* ------------------------------------------------------------------
     13. Live numbers (clock, throughput)
  ------------------------------------------------------------------ */
  let liveTick = 0;
  function updateLiveNumbers() {
    const clock = $("#clock");
    if (clock) clock.textContent = fmtClock(Date.now());
    const tps = $("#liveTps");
    const status = $("#liveStatus");
    if (tps) tps.textContent = state.runtime.isStreaming ? (28 + Math.sin(liveTick * 1.7) * 9 + Math.random() * 6).toFixed(1) : (state.telemetry[0] ? state.telemetry[0].tps.toFixed(1) : "—");
    const big = $("#bigTps");
    if (big && big.dataset.live === "true") {
      const b = big.querySelector("b");
      if (b) b.textContent = (28 + Math.sin(liveTick * 1.7) * 9 + Math.random() * 6).toFixed(1);
    }
    if (status) status.textContent = state.runtime.isStreaming ? "busy" : "idle";
    liveTick++;
  }
  setInterval(updateLiveNumbers, 1200);

  /* ------------------------------------------------------------------
     14. Actions
  ------------------------------------------------------------------ */
  function navTo(view) {
    state.view = view;
    if (view !== "console") state.ui.paletteOpen = false;
    save();
    render();
  }

  function selectThread(id) {
    state.activeId = id;
    state.view = "console";
    state.ui.threadMenu = null;
    save();
    render();
  }

  function deleteThread(id) {
    state.conversations = state.conversations.filter((c) => c.id !== id);
    if (state.activeId === id) state.activeId = null;
    state.ui.threadMenu = null;
    save();
    render();
    toast("Thread deleted", "", "info");
  }

  function togglePin(id) {
    const c = state.conversations.find((x) => x.id === id);
    if (!c) return;
    c.pinned = !c.pinned;
    state.ui.threadMenu = null;
    save();
    render();
  }

  function bindPersona(id) {
    state.activePersonaId = id;
    const p = state.personas.find((x) => x.id === id);
    save();
    render();
    toast((p ? p.name : "Persona") + " bound", "New turns use this persona", "success");
  }

  function exportMemory(fmt) {
    if (!state.conversations.length) { toast("Nothing to export", "Vault is empty", "error"); return; }
    const stamp = new Date().toISOString().slice(0, 10);
    if (fmt === "json") {
      downloadFile(`ultron-memory-${stamp}.json`, JSON.stringify({ exportedAt: Date.now(), conversations: state.conversations }, null, 2), "application/json");
    } else {
      const md = state.conversations.map((c) => {
        const lines = c.messages.map((m) => `${m.role === "user" ? "**Operator**" : "**ULTRON**"}\n\n${m.content}`);
        return `# ${c.title}\n\n_${new Date(c.createdAt).toISOString()}_\n\n${lines.join("\n\n---\n\n")}`;
      }).join("\n\n\n");
      downloadFile(`ultron-memory-${stamp}.md`, md, "text/markdown");
    }
    toast("Memory exported", state.conversations.length + " threads", "success");
  }

  async function testLink() {
    const pv = state.provider;
    if (pv.kind === "demo") return;
    state.ui.testResult = { ok: false, models: [], ms: 0, message: "Handshaking…" };
    render();
    const res = await probe(pv.kind, pv.baseUrl, pv.apiKey);
    state.ui.testResult = res;
    render();
    toast(res.ok ? "Link established" : "Link failed", res.message, res.ok ? "success" : "error");
  }

  function setNested(path, value) {
    const parts = path.split(".");
    let obj = state;
    for (let i = 0; i < parts.length - 1; i++) obj = obj[parts[i]];
    obj[parts[parts.length - 1]] = value;
  }

  function openPersonaEditor(id) {
    const p = id === "new" ? null : state.personas.find((x) => x.id === id);
    state.ui.personaEditor = id;
    state.ui.personaDraft = p
      ? { name: p.name, codename: p.codename, tagline: p.tagline, systemPrompt: p.systemPrompt, accent: p.accent }
      : { name: "", codename: "", tagline: "", systemPrompt: "", accent: "plasma" };
    render();
  }

  function closePersonaEditor() {
    state.ui.personaEditor = null;
    state.ui.personaDraft = null;
    render();
  }

  function savePersona() {
    const d = state.ui.personaDraft;
    if (!d) return;
    const editing = state.ui.personaEditor;
    if (editing === "new") {
      state.personas.push({
        id: uid("persona"), builtIn: false,
        name: d.name.trim() || "Unnamed",
        codename: (d.codename || "NEW").toUpperCase().slice(0, 8),
        tagline: d.tagline || "Custom behavioural profile.",
        systemPrompt: d.systemPrompt,
        accent: d.accent,
      });
      toast("Persona forged", d.name, "success");
    } else {
      const p = state.personas.find((x) => x.id === editing);
      if (p) {
        Object.assign(p, { name: d.name, codename: d.codename.toUpperCase(), tagline: d.tagline, systemPrompt: d.systemPrompt, accent: d.accent });
        toast("Persona updated", d.name, "success");
      }
    }
    closePersonaEditor();
    save();
  }

  /* ------------------------------------------------------------------
     15. Global event delegation
  ------------------------------------------------------------------ */
  document.addEventListener("click", async (e) => {
    const target = e.target.closest("[data-act]");
    // Close thread menu when clicking elsewhere
    if (!target && state.ui.threadMenu) { state.ui.threadMenu = null; render(); return; }
    if (!target) return;
    const act = target.dataset.act;

    switch (act) {
      case "nav": navTo(target.dataset.view); break;
      case "new": newConversation(); break;
      case "palette": openPalette(); break;
      case "collapse": state.ui.railCollapsed = !state.ui.railCollapsed; save(); render(); break;
      case "select-thread": selectThread(target.dataset.id); break;
      case "delete-thread": e.stopPropagation(); deleteThread(target.dataset.id); break;
      case "pin-thread": e.stopPropagation(); togglePin(target.dataset.id); break;
      case "thread-menu": e.stopPropagation();
        state.ui.threadMenu = state.ui.threadMenu === target.dataset.id ? null : target.dataset.id;
        render(); break;
      case "send": send(state.draft); break;
      case "stop": stopGeneration(); break;
      case "suggest": send(target.dataset.text); break;
      case "copy-msg": {
        const conv = activeConv();
        const m = conv && conv.messages.find((x) => x.id === target.dataset.id);
        if (m && await copyText(m.content)) toast("Copied", "", "success");
        break;
      }
      case "copy-code":
        if (await copyText(target.dataset.code)) {
          target.innerHTML = icon("check") + "copied";
          setTimeout(() => { target.innerHTML = icon("copy") + "copy"; }, 1500);
        }
        break;
      case "regen": regenerate(); break;
      case "toggle-meta": {
        const k = "meta_" + target.dataset.id;
        state.ui[k] = !state.ui[k];
        render();
        break;
      }
      case "jump-bottom": {
        scrollPinned = true;
        scrollToBottomIfPinned(false);
        break;
      }
      case "settings-tab": state.ui.settingsTab = target.dataset.tab; save(); render(); break;
      case "accent": state.appearance.accent = target.dataset.accent; save(); render(); break;
      case "density": state.appearance.density = target.dataset.value; save(); render(); break;
      case "toggle": {
        const g = target.dataset.group, k = target.dataset.key;
        state[g][k] = !state[g][k];
        save();
        render();
        break;
      }
      case "toggle-sound": state.appearance.sound = !state.appearance.sound; save(); render(); break;
      case "preset": {
        const kind = target.dataset.kind;
        if (kind === "demo") state.provider = Object.assign({}, state.provider, { kind: "demo", model: "ultron-demo" });
        else state.provider = Object.assign({}, state.provider, { kind, baseUrl: target.dataset.url, model: target.dataset.model });
        state.ui.testResult = null;
        save(); render();
        break;
      }
      case "bind-model": state.provider.model = target.dataset.model; save(); render(); break;
      case "test-link": await testLink(); break;
      case "export-telemetry":
        downloadFile(`ultron-telemetry-${new Date().toISOString().slice(0, 19)}.json`, JSON.stringify(state.telemetry, null, 2), "application/json");
        toast("Telemetry exported", state.telemetry.length + " runs", "success");
        break;
      case "export-memory-json": exportMemory("json"); break;
      case "export-memory-md": exportMemory("md"); break;
      case "purge":
        if (confirm("Purge the entire memory vault? This cannot be undone.")) {
          state.conversations = [];
          state.activeId = null;
          save(); render();
          toast("Vault purged", "", "info");
        }
        break;
      case "bind-persona": bindPersona(target.dataset.id); break;
      case "new-persona": openPersonaEditor("new"); break;
      case "edit-persona": openPersonaEditor(target.dataset.id); break;
      case "close-persona-editor": closePersonaEditor(); break;
      case "save-persona": savePersona(); break;
      case "persona-accent":
        if (state.ui.personaDraft) { state.ui.personaDraft.accent = target.dataset.accent; render(); refocusPersona(); }
        break;
      case "delete-persona":
        if (confirm("Delete this persona?")) {
          state.personas = state.personas.filter((p) => p.id !== target.dataset.id || p.builtIn);
          if (state.activePersonaId === target.dataset.id) state.activePersonaId = "ultron-core";
          save(); render();
          toast("Persona dissolved", "", "info");
        }
        break;
      case "factory-reset":
        if (confirm("Wipe all ULTRON data on this browser?")) {
          localStorage.removeItem(STORAGE_KEY);
          location.reload();
        }
        break;
      case "copy-repo":
        if (await copyText("https://github.com/codewithsayak/ULTRON-AI")) toast("Repo link copied", "", "success");
        break;
      case "shortcuts": state.ui.shortcutsOpen = true; renderShortcuts(); break;
      case "close-shortcuts": state.ui.shortcutsOpen = false; renderShortcuts(); break;
      case "fullscreen":
        try {
          if (document.fullscreenElement) await document.exitFullscreen();
          else await document.documentElement.requestFullscreen();
        } catch {}
        break;
      case "dismiss-toast": {
        const el = document.querySelector('.toast[data-id="' + target.dataset.id + '"]');
        if (el) el.remove();
        break;
      }
      case "close-palette": closePalette(); break;
      case "palette-run": {
        const item = paletteRunFiltered[Number(target.dataset.idx)];
        if (item) item.run();
        break;
      }
    }
  });

  /* ---- input binding ---- */
  document.addEventListener("input", (e) => {
    const el = e.target;
    if (el.id === "threadFilter") {
      state.ui.threadFilter = el.value;
      // Re-render only the thread list to keep focus.
      const list = $(".rail__threadlist");
      if (list) {
        const q = el.value.trim().toLowerCase();
        const threads = state.conversations
          .slice()
          .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.updatedAt - a.updatedAt)
          .filter((c) => !q || c.title.toLowerCase().includes(q));
        list.innerHTML = threads.length === 0
          ? `<div class="rail__empty">${icon("message")}<p>${q ? "no match" : "empty log"}</p></div>`
          : threads.map((c) => `<div class="thread" data-active="${c.id === state.activeId && state.view === "console"}">
              <button class="thread__btn" data-act="select-thread" data-id="${c.id}">
                <span class="thread__title">${c.pinned ? icon("pin", "thread__pin") : ""}<span>${esc(titleFrom(c.title, 34))}</span></span>
                <span class="thread__meta">${relTime(c.updatedAt)} · ${c.messages.length} msg</span>
              </button>
              <button class="thread__more" data-act="thread-menu" data-id="${c.id}" aria-label="Thread options">${icon("more", "icon--sm")}</button>
            </div>`).join("");
      }
      save();
      return;
    }
    if (el.id === "memSearch") {
      state.ui.memoryQuery = el.value;
      clearTimeout(el._t);
      el._t = setTimeout(() => { state.ui.memoryQuery = el.value; render(); focusInput($("#memSearch")); }, 220);
      return;
    }
    if (el.dataset && el.dataset.model) {
      const val = el.dataset.num ? Number(el.value) : el.value;
      setNested(el.dataset.model, val);
      save();
      if (el.type === "range") {
        const head = el.closest(".panel__body") || el.parentElement;
        const label = head && head.querySelector(".meterhead span:last-child");
        if (label) label.textContent = el.dataset.model === "behavior.temperature" ? Number(el.value).toFixed(2) : el.value;
      }
      return;
    }
    if (el.dataset && el.dataset.pdraft) {
      if (!state.ui.personaDraft) return;
      state.ui.personaDraft[el.dataset.pdraft] = el.value;
      const btn = document.querySelector('[data-act="save-persona"]');
      const d = state.ui.personaDraft;
      if (btn) btn.disabled = !(d.name.trim().length > 0 && d.systemPrompt.trim().length > 10);
      return;
    }
  });

  document.addEventListener("change", (e) => {
    if (e.target.id === "memFilter") {
      state.ui.memoryFilter = e.target.value;
      save(); render();
    }
  });

  function refocusPersona() {
    const el = state.ui.personaEditor;
    if (!el) return;
    const draft = state.ui.personaDraft;
    if (!draft) return;
    // restore focus to the name field after an accent re-render
    focusInput(document.querySelector('[data-pdraft="name"]'));
  }

  /* ---- keyboard ---- */
  document.addEventListener("keydown", (e) => {
    const meta = e.metaKey || e.ctrlKey;

    if (meta && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (state.ui.paletteOpen) closePalette(); else openPalette();
      return;
    }
    if (meta && e.key === "/") { e.preventDefault(); state.ui.shortcutsOpen = !state.ui.shortcutsOpen; renderShortcuts(); return; }

    if (state.ui.paletteOpen) {
      if (e.key === "Escape") { e.preventDefault(); closePalette(); }
      else if (e.key === "ArrowDown") { e.preventDefault(); paletteIndex = Math.min(paletteIndex + 1, paletteRunFiltered.length - 1); renderPalette(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); paletteIndex = Math.max(paletteIndex - 1, 0); renderPalette(); }
      else if (e.key === "Enter") {
        e.preventDefault();
        const item = paletteRunFiltered[paletteIndex];
        if (item) item.run();
      }
      return;
    }

    if (e.key === "Escape") {
      if (state.ui.shortcutsOpen) { state.ui.shortcutsOpen = false; renderShortcuts(); return; }
      if (state.ui.personaEditor !== null) { closePersonaEditor(); return; }
      if (state.runtime.isStreaming) { stopGeneration(); return; }
      if (state.ui.threadMenu) { state.ui.threadMenu = null; render(); return; }
    }

    const tag = document.activeElement && document.activeElement.tagName;
    if (e.key === "/" && tag !== "TEXTAREA" && tag !== "INPUT") {
      e.preventDefault();
      const ta = $("#composerInput");
      if (ta) ta.focus();
    }
  });

  /* ---- ambience canvas ---- */
  function initAmbience() {
    const canvas = $("#particles");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0, h = 0, raf = 0, last = 0, particles = [];

    function resize() {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(90, Math.round((w * h) / 26000));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * w, y: Math.random() * h, z: Math.random() * 0.8 + 0.2,
        vx: (Math.random() - 0.5) * 0.14, vy: (Math.random() - 0.5) * 0.14,
        r: Math.random() * 1.5 + 0.35, hue: Math.random() > 0.72 ? 268 : 188,
      }));
    }

    function frame(t) {
      raf = requestAnimationFrame(frame);
      if (t - last < 1000 / 36) return;
      last = t;
      ctx.clearRect(0, 0, w, h);
      for (const p of particles) {
        p.x += p.vx * p.z * 2.2;
        p.y += p.vy * p.z * 2.2;
        if (p.x < -8) p.x = w + 8; if (p.x > w + 8) p.x = -8;
        if (p.y < -8) p.y = h + 8; if (p.y > h + 8) p.y = -8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * p.z, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.hue}, 90%, 78%, ${0.14 + p.z * 0.3})`;
        ctx.fill();
      }
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const a = particles[i], b = particles[j];
          const dx = a.x - b.x, dy = a.y - b.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 15000) {
            ctx.strokeStyle = `hsla(190, 95%, 75%, ${(1 - d2 / 15000) * 0.13})`;
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }
    }

    resize();
    window.addEventListener("resize", resize);
    if (!reduce && state.appearance.ambience) raf = requestAnimationFrame(frame);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) cancelAnimationFrame(raf);
      else if (!reduce) raf = requestAnimationFrame(frame);
    });
  }

  /* ------------------------------------------------------------------
     16. Boot
  ------------------------------------------------------------------ */
  load();
  if (!NAV.some((n) => n.id === state.view)) state.view = "console";
  render();
  initAmbience();

  // Keep the rail clock ticking without re-rendering everything.
  setInterval(() => {
    const el = $("#clock");
    if (el) el.textContent = fmtClock(Date.now());
  }, 1000);

  if (typeof window !== "undefined" && window.__ULTRON_DEBUG__) {
    window.__ULTRON__ = {
      get state() { return state; },
      send, regenerate, stopGeneration, render, navTo, mdToHtml, load, save,
    };
  }

  console.log(
    "%cULTRON%c v2 — vanilla console online. Zero dependencies, zero build step.",
    "color:#22d3ee;font-weight:700;letter-spacing:2px",
    "color:#64748b"
  );
})();
