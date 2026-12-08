# ULTRON

**A super-futuristic premium frontend for your local AI.**

A single-page command console for models running on your own hardware. **Three files, zero
dependencies, zero build step** — open `index.html` and it runs.

No cloud. No telemetry. No third-party scripts. Fonts are bundled locally.

---

## Run it

```bash
# Option 1 — just open the file
open index.html          # macOS   (xdg-open / start on Linux/Windows)

# Option 2 — serve it (recommended: needed for fetch to a local model on some browsers)
python3 -m http.server 8080
# → http://localhost:8080
```

There is nothing to install and nothing to compile. The app boots in **simulator mode** — a
local, in-browser engine that streams believable replies, so every part of the UI works before
you connect a model.

## Connect your local model

Open **Settings → Neural Link** and pick a target:

| Target | Base URL | Protocol |
| --- | --- | --- |
| Ollama | `http://127.0.0.1:11434` | native `/api/chat` NDJSON stream |
| LM Studio | `http://127.0.0.1:1234/v1` | OpenAI-compatible SSE |
| llama.cpp server | `http://127.0.0.1:8080/v1` | OpenAI-compatible SSE |
| Built-in simulator | — | in-browser |

Hit **Test connection** to handshake and list the models the server exposes, then click one to
bind it.

### If the browser blocks the request (CORS)

Browsers refuse cross-origin calls unless the model server opts in:

```bash
OLLAMA_ORIGINS="*" ollama serve
```

Alternatively serve this page behind a reverse proxy on the same origin and point the base URL
at the proxied path — that sidesteps CORS entirely.

> **Note:** opening `index.html` directly via `file://` works for the simulator, but browsers
> treat `file://` as an opaque origin, so calls to a local model server will usually be blocked.
> Use `python3 -m http.server` for real inference.

## What's inside

- **Console** — streaming chat with a layered SVG orbital core, markdown + code rendering, copy
  and regenerate, per-turn token and latency accounting, and a real abort path.
- **Telemetry** — throughput sparklines, first-token drift, success rate, and a full inference
  log with JSON export.
- **Memory Vault** — every thread persisted in `localStorage`, searchable across message bodies,
  pinnable, exportable to Markdown or JSON.
- **Persona Forge** — five built-in behavioural profiles plus custom personas with their own
  system prompts and accents.
- **Neural Link** — provider configuration, live handshake, model discovery, CORS guidance.
- **Appearance** — accent, density, ambient particles, scanlines, typewriter caret, UI cues.
- **Command palette** (`Ctrl/⌘ K`) — jump to views, threads and personas from the keyboard.

## Keyboard

| Key | Action |
| --- | --- |
| `⌘K` / `Ctrl K` | Command palette |
| `Enter` | Transmit |
| `Shift Enter` | Newline |
| `Esc` | Interrupt generation / close overlay |
| `/` | Focus composer |

## Files

```
index.html        markup + inline icon sprite (no icon library)
css/styles.css    design tokens, layout, components, motion
js/app.js         state, inference adapters, markdown, all five views
assets/fonts/     self-hosted woff2 (Space Grotesk, Inter, JetBrains Mono) + OFL licences
favicon.svg
```

`js/app.js` is a single classic script — not an ES module — so the app also boots from `file://`
without a server. It is organised in numbered sections: helpers → personas → state/persistence →
markdown → provider adapters → toasts/cues → conversation engine → views → chrome → event wiring.

## Architecture notes

- **Streaming** is real: Ollama NDJSON and OpenAI SSE are parsed incrementally, and generation is
  cancelled through an `AbortController`, so **Stop** halts mid-token.
- **Telemetry** is captured from wall-clock timings on each run — TTFT, total latency, tokens/s —
  never randomised.
- **Markdown** is rendered by a dependency-free parser (fenced code, tables, quotes, nested
  lists, inline formatting) with HTML escaped on the way in.
- **Persistence** debounces to `localStorage`; threads, personas, settings and run history all
  survive a reload.
- **Rendering** is string-template based with one delegated click listener. Focus and scroll are
  preserved explicitly across re-renders so typing is never interrupted.

Built with vanilla HTML, CSS and JavaScript. No React, no bundler, no package manager.

## License

MIT
