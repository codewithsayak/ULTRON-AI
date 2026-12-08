export type ProviderKind = "ollama" | "openai" | "demo";

export interface ProviderSettings {
  kind: ProviderKind;
  baseUrl: string;
  model: string;
  apiKey: string;
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface StreamHandlers {
  onToken: (token: string) => void;
  onDone: () => void;
  onError: (err: Error) => void;
  signal?: AbortSignal;
}

export interface StreamHandle {
  abort: () => void;
}

const DEFAULT_TIMEOUT = 240_000;

/* ------------------------------------------------------------------ */
/*  Provider adapters                                                  */
/* ------------------------------------------------------------------ */

/** Streams tokens from a local Ollama daemon (native NDJSON API). */
export async function streamOllama(
  settings: ProviderSettings,
  messages: ChatMessage[],
  handlers: StreamHandlers,
): Promise<void> {
  const base = settings.baseUrl.replace(/\/+$/, "");
  const res = await fetch(`${base}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: settings.model,
      messages,
      stream: true,
      options: { temperature: 0.7 },
    }),
    signal: handlers.signal,
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Ollama responded ${res.status}. ${trimError(detail)}`);
  }
  if (!res.body) throw new Error("Ollama returned an empty stream.");

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const json = JSON.parse(trimmed) as {
          message?: { content?: string };
          response?: string;
          done?: boolean;
          error?: string;
        };
        if (json.error) throw new Error(json.error);
        const token = json.message?.content ?? json.response ?? "";
        if (token) handlers.onToken(token);
      } catch (e) {
        if (e instanceof SyntaxError) continue;
        throw e;
      }
    }
  }
  handlers.onDone();
}

/** Streams tokens from any OpenAI-compatible endpoint (llama.cpp, LM Studio, vLLM, oobabooga...). */
export async function streamOpenAI(
  settings: ProviderSettings,
  messages: ChatMessage[],
  handlers: StreamHandlers,
): Promise<void> {
  const base = settings.baseUrl.replace(/\/+$/, "");
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(settings.apiKey ? { Authorization: `Bearer ${settings.apiKey}` } : {}),
    },
    body: JSON.stringify({
      model: settings.model,
      messages,
      stream: true,
      temperature: 0.7,
    }),
    signal: handlers.signal,
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Endpoint responded ${res.status}. ${trimError(detail)}`);
  }
  if (!res.body) throw new Error("Endpoint returned an empty stream.");

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const raw of lines) {
      const line = raw.trim();
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (payload === "[DONE]") {
        handlers.onDone();
        return;
      }
      try {
        const json = JSON.parse(payload) as {
          choices?: { delta?: { content?: string } }[];
        };
        const token = json.choices?.[0]?.delta?.content ?? "";
        if (token) handlers.onToken(token);
      } catch {
        /* ignore keep-alive fragments */
      }
    }
  }
  handlers.onDone();
}

/* ------------------------------------------------------------------ */
/*  Demo engine — simulates an on-device model so the UI is alive      */
/*  before a real backend is wired up.                                 */
/* ------------------------------------------------------------------ */

const DEMO_RESPONSES: { match: RegExp; reply: string }[] = [
  {
    match: /who are you|your name|what are you|introduce/i,
    reply: `I am **ULTRON** — Unified Local Terminal for Reasoning, Operations & Neural inference.

A single command surface wrapped around the model running on *your* hardware. No cloud round-trips, no telemetry, no third party reading over your shoulder. Every token is computed inches from where you're sitting.

### What I can do on this console
- **Stream inference** from Ollama, llama.cpp, LM Studio or any OpenAI-compatible endpoint
- **Hold context** across a thread with full token accounting
- **Inspect telemetry** — latency, throughput, per-turn token spend
- **Switch personas** on the fly without dropping the thread

> Right now I'm in **demo mode**, so these words are generated locally in your browser. Point me at a real backend in **Settings → Neural Link** and I go live.`,
  },
  {
    match: /hi|hello|hey|yo\b|greetings/i,
    reply: `Good to see you online. **All systems nominal.**

I'm running in **demo mode** right now — a local simulator that keeps the console alive until you connect a real model. A few things worth trying:

1. **Ask me to write something** — a function, an essay, a plan.
2. **Hit the telemetry rail** on the right to watch token flow in real time.
3. **Open Neural Link** in Settings and paste your Ollama endpoint to swap in the real thing.

What are we building today?`,
  },
  {
    match: /code|function|javascript|python|typescript|react|write a|script/i,
    reply: `Here's a compact, production-lean pattern for you:

\`\`\`ts
type RateLimiter = (fn: () => Promise<void>) => Promise<void>;

export function createLimiter(perSecond: number): RateLimiter {
  let queue: Promise<void> = Promise.resolve();
  const interval = 1000 / perSecond;

  return (fn) => {
    queue = queue.then(
      () => new Promise((r) => setTimeout(r, interval)),
    ).then(fn);
    return queue;
  };
}
\`\`\`

**Why it works**
- The promise chain serialises calls — no shared mutable state to race on.
- Back-pressure is natural: callers await the returned chain.
- Swappable: drop in a token-bucket if you need bursts.

Want me to adapt this to Python, or wire it into your actual call site?`,
  },
  {
    match: /plan|roadmap|strategy|steps|how do i|how to/i,
    reply: `Let's break this into an executable sequence.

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

> The plan is not the document. The plan is the loop: **try → measure → adjust.**

Tell me the actual objective and I'll turn this into a concrete checklist.`,
  },
  {
    match: /poem|story|creative|write me/i,
    reply: `*A short transmission, composed on the spot:*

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
    match: /token|context|window|performance|speed|latency/i,
    reply: `### Context & token economics

| Metric | Value | Note |
| --- | --- | --- |
| Context window | model-dependent | 4k → 128k typical |
| Prompt tokens | counted live | right rail, per turn |
| Output tokens | streamed | measured at first-token + total |
| Throughput | tok/s | watch the telemetry sparkline |

**Rules of thumb**
- Keep the system prompt lean — it's paid on *every* turn.
- Trim old turns before you hit the window, not after.
- For local hardware, memory bandwidth is usually the bottleneck, not FLOPs.

The **Telemetry** view in this console charts all of this from your real runs once a backend is connected.`,
  },
];

const DEMO_FALLBACK = (prompt: string) => `Understood — processing **"${truncate(prompt, 64)}"**.

Here's how I'd approach it:

### Reading of the request
I'm treating this as a request for a direct, useful answer rather than a survey. If I've misread the intent, say the word and I'll re-aim.

### Response
1. **Clarify the target.** The strongest version of this starts from the outcome you actually want, not the phrasing of the ask.
2. **Work the highest-leverage lever first.** Most of the result comes from one or two decisions; find those before polishing anything else.
3. **Close the loop.** Ship the smallest complete version, measure it, and let the evidence steer round two.

This is a **demo response** generated in-browser, so it's generic by design. Connect a real model in **Settings → Neural Link** and I'll give you a genuinely specific answer with real reasoning behind it.

*What's the actual problem underneath the question?*`;

function truncate(s: string, n: number) {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

/** Streams a simulated reply, chunk-by-chunk, like a real local model would. */
export async function streamDemo(
  messages: ChatMessage[],
  handlers: StreamHandlers,
): Promise<void> {
  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  const prompt = lastUser?.content ?? "";
  const matched = DEMO_RESPONSES.find((r) => r.match.test(prompt));
  const full = matched ? matched.reply : DEMO_FALLBACK(prompt);

  // Simulate model warm-up + first-token latency.
  await delay(420, handlers.signal);
  await delay(180, handlers.signal);

  const chunks = full.match(/\S+\s*|\s+/g) ?? [full];
  for (const chunk of chunks) {
    if (handlers.signal?.aborted) throw new DOMException("Aborted", "AbortError");
    handlers.onToken(chunk);
    // Vary cadence slightly for a natural, human-adjacent rhythm.
    await delay(9 + Math.random() * 26, handlers.signal);
  }
  handlers.onDone();
}

function delay(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException("Aborted", "AbortError"));
    const t = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(t);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });
}

function trimError(detail: string): string {
  const clean = detail.replace(/\s+/g, " ").trim();
  return clean.length > 220 ? `${clean.slice(0, 219)}…` : clean;
}

export function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
}

/* ------------------------------------------------------------------ */
/*  Health / discovery                                                 */
/* ------------------------------------------------------------------ */

export interface HealthResult {
  ok: boolean;
  models: string[];
  latencyMs: number;
  message: string;
}

export async function probeOllama(baseUrl: string): Promise<HealthResult> {
  const base = baseUrl.replace(/\/+$/, "");
  const started = performance.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT > 30000 ? 12000 : 12000);
  try {
    const res = await fetch(`${base}/api/tags`, { signal: controller.signal });
    const latencyMs = Math.round(performance.now() - started);
    if (!res.ok) {
      return { ok: false, models: [], latencyMs, message: `Daemon responded ${res.status}` };
    }
    const json = (await res.json()) as { models?: { name: string }[] };
    const models = (json.models ?? []).map((m) => m.name).filter(Boolean);
    return {
      ok: true,
      models,
      latencyMs,
      message: models.length
        ? `Handshake OK — ${models.length} model${models.length === 1 ? "" : "s"} detected`
        : "Daemon reachable — no models pulled yet (run `ollama pull <model>`)",
    };
  } catch (e) {
    const latencyMs = Math.round(performance.now() - started);
    return {
      ok: false,
      models: [],
      latencyMs,
      message:
        e instanceof DOMException && e.name === "AbortError"
          ? "Handshake timed out — is Ollama running?"
          : "No response — check the endpoint and that the server allows CORS",
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function probeOpenAI(baseUrl: string, apiKey: string): Promise<HealthResult> {
  const base = baseUrl.replace(/\/+$/, "");
  const started = performance.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(`${base}/models`, {
      headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
      signal: controller.signal,
    });
    const latencyMs = Math.round(performance.now() - started);
    if (!res.ok) {
      return { ok: false, models: [], latencyMs, message: `Endpoint responded ${res.status}` };
    }
    const json = (await res.json()) as { data?: { id: string }[] };
    const models = (json.data ?? []).map((m) => m.id).filter(Boolean);
    return {
      ok: true,
      models,
      latencyMs,
      message: models.length ? `Handshake OK — ${models.length} models exposed` : "Endpoint reachable",
    };
  } catch (e) {
    const latencyMs = Math.round(performance.now() - started);
    return {
      ok: false,
      models: [],
      latencyMs,
      message:
        e instanceof DOMException && e.name === "AbortError"
          ? "Handshake timed out"
          : "No response — check the endpoint and CORS policy",
    };
  } finally {
    clearTimeout(timer);
  }
}

export function streamChat(
  settings: ProviderSettings,
  messages: ChatMessage[],
  handlers: StreamHandlers,
) {
  if (settings.kind === "demo") return streamDemo(messages, handlers);
  if (settings.kind === "openai") return streamOpenAI(settings, messages, handlers);
  return streamOllama(settings, messages, handlers);
}
