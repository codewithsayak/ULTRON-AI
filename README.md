# ULTRON

**A super-futuristic premium frontend for your local AI.**

ULTRON is an offline-first command console for models running on your own hardware. It speaks
natively to **Ollama**, to any **OpenAI-compatible** server (LM Studio, llama.cpp, vLLM,
oobabooga), and ships with a built-in **simulator** so the interface is fully alive before you
connect anything.

No cloud. No telemetry. No third-party scripts or remotely-fetched fonts.

---

## Quick start

```bash
npm install
npm run dev      # → http://localhost:5173
```

```bash
npm run build    # typecheck + production bundle in dist/
npm run preview  # serve the production build
```

Out of the box the console runs in **simulator mode** — a local, in-browser engine that streams
believable replies so every pixel of the UI can be exercised without a backend.

## Connect your local model

Open **Settings → Neural Link** and pick a target:

| Target | Base URL | Protocol |
| --- | --- | --- |
| Ollama | `http://127.0.0.1:11434` | native `/api/chat` NDJSON stream |
| Ollama (via dev proxy) | `/ollama` | same, CORS-free |
| LM Studio | `http://127.0.0.1:1234/v1` | OpenAI-compatible SSE |
| llama.cpp server | `http://127.0.0.1:8080/v1` | OpenAI-compatible SSE |
| Built-in simulator | — | in-browser |

Hit **Test connection** to handshake, list the models the server exposes, and bind one with a
click.

### If the browser blocks the request (CORS)

Browsers refuse cross-origin calls unless the model server opts in. Either allow this origin:

```bash
OLLAMA_ORIGINS="*" ollama serve
```

...or use the built-in dev proxy — set the base URL to `/ollama`. `vite.config.ts` forwards it to
`127.0.0.1:11434`, which keeps requests same-origin and sidesteps CORS entirely.

## What's inside

- **Console** — streaming chat with a live orbital core, markdown + code rendering, copy and
  regenerate, per-turn token/latency accounting and a real abort path.
- **Telemetry** — throughput sparklines, first-token (TTFT) drift, success rate, and a full
  inference log with JSON export.
- **Memory Vault** — every thread persisted locally, searchable across message bodies, pinnable,
  exportable to Markdown or JSON.
- **Persona Forge** — five built-in behavioural profiles plus custom personas with their own
  system prompts and accents.
- **Neural Link** — provider configuration, live handshake, model discovery, CORS guidance.
- **Appearance** — accent, density, ambient particles, scanlines, typewriter caret, UI cues.
- **Command palette** (`⌘K` / `Ctrl K`) — jump to views, threads and personas from the keyboard.

## Keyboard

| Key | Action |
| --- | --- |
| `⌘K` / `Ctrl K` | Command palette |
| `Enter` | Transmit |
| `Shift Enter` | Newline |
| `Esc` | Interrupt generation / close overlay |
| `/` | Focus composer |

## Architecture

```
src/
├─ lib/
│  ├─ ai/providers.ts   # Ollama NDJSON, OpenAI SSE, simulator, health probes
│  ├─ store.ts          # Zustand + persistence, streaming orchestration
│  ├─ markdown.tsx      # dependency-free renderer (code, tables, lists…)
│  ├─ personas.ts       # built-in behavioural profiles
│  └─ types.ts          # shared domain types
├─ components/
│  ├─ Ambience.tsx      # canvas constellation field, aurora, scanlines
│  ├─ CoreOrb.tsx       # layered SVG orbital reactor
│  ├─ Sidebar / TopBar / IntelRail
│  ├─ chat/             # transcript, message, composer, welcome
│  └─ views/            # console, telemetry, memory, personas, settings
└─ styles/index.css     # design tokens, HUD utilities, keyframes
```

State lives in one persisted Zustand store. Streaming is orchestrated through an `AbortController`
so generation can be interrupted mid-token; telemetry is captured from real wall-clock timings,
not simulated numbers.

Built with React 19, Vite 6, Tailwind CSS 4 and TypeScript in strict mode.

## License

MIT
