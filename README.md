# ULTRON OS // Neural Console

A futuristic AI chat / command-center interface built with **only HTML, CSS and vanilla JS** — no frameworks, no build step, no external dependencies.

It ships with a simulated neural core **and** can link to a **local [llamafile](https://github.com/Mozilla-Ocho/llamafile)** server (OpenAI-compatible API) so you can chat with a model running on your own machine. Nothing is deployed or sent to the cloud.

## Run it

1. **Start your llamafile** (its OpenAI-compatible server listens on `http://localhost:8080/v1`):
   ```bash
   ./your-model.llamafile
   ```
   If the browser later blocks the request (CORS), restart it with CORS enabled, e.g.:
   ```bash
   ./your-model.llamafile --cors
   ```

2. **Serve this folder** (any static server works):
   ```bash
   python3 -m http.server 8000
   # open http://localhost:8000
   ```
   Opening `index.html` directly from disk also works in most browsers.

3. The console **auto-detects llamafile** on load and switches to the `LLAMAFILE` core. You can also link manually via **TEST LINK** in the *LOCAL CORE LINK* panel (endpoint + model id are editable; the model id is auto-filled from `/v1/models`).

4. Flip **SIMULATION** on to force the built-in simulated core; flip it off to use the local model again.

## Features

- Boot sequence, animated particle field, glassmorphism panels, neon cyan/violet theme
- Chat with streaming (SSE) replies, typing indicator, markdown + copyable code blocks
- Model registry with online/idle/busy/offline states; offline cores are rerouted
- Sessions: create / switch / auto-rename / purge (in-memory)
- Live latency & token telemetry, suggestion chips, toasts, mobile drawer, reduced-motion support

## Files

| File | Purpose |
|---|---|
| `index.html` | Layout |
| `styles.css` | Theme |
| `script.js` | Chat engine, llamafile client, simulation core |
