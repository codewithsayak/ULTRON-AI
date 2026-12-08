import { useState } from "react";
import {
  Activity,
  Check,
  Crown,
  Cpu,
  Database,
  Gauge,
  Palette,
  Plug,
  RotateCcw,
  Server,
  Settings2,
  Shield,
  Sliders,
  Sparkles,
  User,
  Volume2,
  Wifi,
  Zap,
} from "lucide-react";
import { useUltron } from "../../lib/store";
import { cn } from "../../lib/cn";
import {
  Field,
  Meter,
  Panel,
  PanelHeader,
  Segmented,
  Slider,
  StatusDot,
  Toggle,
  inputClass,
} from "../ui/primitives";
import { probeOllama, probeOpenAI, type HealthResult } from "../../lib/ai/providers";
import { useMemo } from "react";
import { ViewShell } from "./TelemetryView";

type Section = "link" | "persona" | "runtime" | "appearance" | "privacy" | "about";

const SECTIONS: { id: Section; label: string; icon: typeof Cpu }[] = [
  { id: "link", label: "Neural Link", icon: Plug },
  { id: "runtime", label: "Inference", icon: Cpu },
  { id: "persona", label: "Identity", icon: User },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "privacy", label: "Privacy", icon: Shield },
  { id: "about", label: "About", icon: Sparkles },
];

export function SettingsView() {
  const [section, setSection] = useState<Section>("link");

  return (
    <ViewShell title="Configuration" subtitle="Console settings" icon={<Settings2 size={14} />}>
      <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
        <nav className="space-y-0.5 lg:sticky lg:top-4 lg:self-start">
          {SECTIONS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setSection(id)}
              data-active={section === id}
              className="rail-item w-full"
            >
              <Icon size={14} className="shrink-0" />
              <span className="flex-1 text-left">{label}</span>
            </button>
          ))}
        </nav>

        <div className="min-w-0 space-y-4">
          {section === "link" && <LinkSection />}
          {section === "runtime" && <RuntimeSection />}
          {section === "persona" && <IdentitySection />}
          {section === "appearance" && <AppearanceSection />}
          {section === "privacy" && <PrivacySection />}
          {section === "about" && <AboutSection />}
        </div>
      </div>
    </ViewShell>
  );
}

/* ------------------------------ Neural link ------------------------------ */

function LinkSection() {
  const { provider, setProvider, pushToast } = useUltron();
  const [test, setTest] = useState<HealthResult | null>(null);
  const [testing, setTesting] = useState(false);

  const runTest = async () => {
    setTesting(true);
    setTest(null);
    const result =
      provider.kind === "openai"
        ? await probeOpenAI(provider.baseUrl, provider.apiKey)
        : await probeOllama(provider.baseUrl);
    setTest(result);
    setTesting(false);
    pushToast({
      title: result.ok ? "Link established" : "Link failed",
      description: result.message,
      variant: result.ok ? "success" : "error",
    });
  };

  const presets = [
    { label: "Ollama", kind: "ollama" as const, url: "http://127.0.0.1:11434", model: "llama3.2" },
    { label: "LM Studio", kind: "openai" as const, url: "http://127.0.0.1:1234/v1", model: "local-model" },
    { label: "llama.cpp", kind: "openai" as const, url: "http://127.0.0.1:8080/v1", model: "local-model" },
    { label: "Simulator", kind: "demo" as const, url: "", model: "ultron-demo" },
  ];

  return (
    <>
      <Panel>
        <PanelHeader
          title="Connection mode"
          meta="how ULTRON reaches your model"
          icon={<Wifi size={13} />}
          action={<StatusDot tone={provider.kind === "demo" ? "off" : "live"} />}
        />
        <div className="grid gap-2.5 p-5 sm:grid-cols-2">
          {presets.map((p) => {
            const active = provider.kind === p.kind && (p.kind === "demo" || provider.baseUrl === p.url);
            return (
              <button
                key={p.label}
                onClick={() => {
                  if (p.kind === "demo") {
                    setProvider({ kind: "demo", model: "ultron-demo" });
                    pushToast({ title: "Simulator active", description: "No backend required", variant: "info" });
                  } else {
                    setProvider({ kind: p.kind, baseUrl: p.url, model: p.model });
                  }
                  setTest(null);
                }}
                className={cn(
                  "group relative overflow-hidden rounded-xl border p-3.5 text-left transition-all duration-200",
                  active
                    ? "border-plasma/40 bg-plasma/[0.06] shadow-[0_0_30px_-14px_rgba(34,211,238,0.6)]"
                    : "border-slate-400/[0.09] bg-white/[0.015] hover:border-slate-400/20 hover:bg-white/[0.03]",
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Server size={13} className={active ? "text-plasma" : "text-slate-500"} />
                    <span className="text-[13px] font-medium text-slate-200">{p.label}</span>
                  </span>
                  {active && <Check size={13} className="text-plasma" />}
                </div>
                <div className="mt-1 font-mono text-[10px] text-slate-600">
                  {p.kind === "demo" ? "in-browser simulation" : p.url}
                </div>
              </button>
            );
          })}
        </div>
      </Panel>

      <Panel>
        <PanelHeader title="Endpoint" meta="provider credentials" icon={<Database size={13} />} />
        <div className="space-y-4 p-5">
          <Field label="base url" hint={provider.kind === "demo" ? "ignored in simulator" : "must allow this origin (CORS)"}>
            <input
              value={provider.baseUrl}
              onChange={(e) => setProvider({ baseUrl: e.target.value })}
              placeholder="http://127.0.0.1:11434"
              disabled={provider.kind === "demo"}
              className={cn(inputClass, provider.kind === "demo" && "opacity-40")}
            />
          </Field>

          <Field label="model" hint="exact tag as reported by the server">
            <input
              value={provider.model}
              onChange={(e) => setProvider({ model: e.target.value })}
              placeholder="llama3.2"
              className={inputClass}
            />
          </Field>

          {provider.kind === "openai" && (
            <Field label="api key" hint="optional for local servers">
              <input
                type="password"
                value={provider.apiKey}
                onChange={(e) => setProvider({ apiKey: e.target.value })}
                placeholder="sk-local-…"
                className={inputClass}
              />
            </Field>
          )}

          <div className="flex items-center gap-3 pt-1">
            <button
              onClick={runTest}
              disabled={testing || provider.kind === "demo"}
              className={cn(
                "flex items-center gap-2 rounded-lg px-4 py-2 text-[12.5px] font-semibold transition",
                provider.kind === "demo"
                  ? "cursor-not-allowed border border-slate-400/10 text-slate-600"
                  : "btn-plasma",
              )}
            >
              <Activity size={13} className={testing ? "animate-pulse" : undefined} />
              {testing ? "Handshaking…" : "Test connection"}
            </button>
            {test && (
              <div
                className={cn(
                  "flex items-center gap-2 rounded-lg border px-3 py-1.5 font-mono text-[10.5px]",
                  test.ok
                    ? "border-lime-core/25 bg-lime-core/[0.06] text-lime-core/90"
                    : "border-rose-400/25 bg-rose-500/[0.06] text-rose-300",
                )}
              >
                {test.ok ? <Check size={11} /> : <Shield size={11} />}
                {test.message} · {test.latencyMs}ms
              </div>
            )}
          </div>

          {test?.models && test.models.length > 0 && (
            <div className="rounded-lg border border-slate-400/10 bg-black/25 p-3">
              <div className="micro mb-2">available models — click to bind</div>
              <div className="flex flex-wrap gap-1.5">
                {test.models.map((m) => (
                  <button
                    key={m}
                    onClick={() => setProvider({ model: m, kind: test.models.length ? provider.kind : provider.kind })}
                    className={cn(
                      "rounded-md border px-2 py-1 font-mono text-[10.5px] transition",
                      provider.model === m
                        ? "border-plasma/40 bg-plasma/10 text-plasma-soft"
                        : "border-slate-400/12 text-slate-400 hover:border-plasma/30 hover:text-plasma-soft",
                    )}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </Panel>

      <Panel>
        <PanelHeader title="CORS quick-fix" meta="one-time setup" icon={<Shield size={13} />} />
        <div className="space-y-3 p-5 text-[12px] leading-relaxed text-slate-500">
          <p>
            Browsers block cross-origin calls unless the model server opts in. Start Ollama with an
            allowed origin:
          </p>
          <pre className="overflow-x-auto rounded-lg border border-slate-400/10 bg-black/40 p-3 font-mono text-[11px] text-plasma-soft/90">
{`OLLAMA_ORIGINS="*" ollama serve

# Windows (PowerShell)
$env:OLLAMA_ORIGINS="*"; ollama serve`}
          </pre>
          <p className="text-slate-600">
            In this project's dev server, requests to <span className="font-mono text-slate-400">/ollama</span> are
            proxied to <span className="font-mono text-slate-400">127.0.0.1:11434</span>, sidestepping CORS
            entirely — set the base URL to <span className="font-mono text-plasma-soft/80">/ollama</span> to use it.
          </p>
        </div>
      </Panel>
    </>
  );
}

/* ------------------------------ Runtime ------------------------------ */

function RuntimeSection() {
  const { behavior, setBehavior } = useUltron();
  return (
    <>
      <Panel>
        <PanelHeader title="Generation" meta="request shape" icon={<Gauge size={13} />} />
        <div className="divide-y divide-slate-400/[0.05] p-2">
          <Toggle
            checked={behavior.streamResponse}
            onChange={(v) => setBehavior({ streamResponse: v })}
            label="Stream tokens"
            description="Render tokens as they arrive. Disable for lower CPU on slow machines."
          />
          <Toggle
            checked={behavior.keepHistory}
            onChange={(v) => setBehavior({ keepHistory: v })}
            label="Persist conversation history"
            description="Keep threads in local storage between sessions."
          />
          <Toggle
            checked={behavior.autoTitle}
            onChange={(v) => setBehavior({ autoTitle: v })}
            label="Auto-title threads"
            description="Derive a title from the first prompt."
          />
        </div>
      </Panel>

      <Panel>
        <PanelHeader title="Sampling & context" icon={<Sliders size={13} />} />
        <div className="space-y-5 p-5">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="micro">temperature</span>
              <span className="font-mono text-[11px] text-plasma-soft">{behavior.temperature.toFixed(2)}</span>
            </div>
            <Slider value={behavior.temperature} min={0} max={1.5} step={0.05} onChange={(v) => setBehavior({ temperature: v })} format={(v) => v.toFixed(2)} />
            <p className="mt-1.5 text-[11px] text-slate-600">Lower is deterministic. Higher is explorative.</p>
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="micro">context window (turns)</span>
              <span className="font-mono text-[11px] text-plasma-soft">{behavior.maxContextMessages}</span>
            </div>
            <Slider
              value={behavior.maxContextMessages}
              min={2}
              max={64}
              step={2}
              onChange={(v) => setBehavior({ maxContextMessages: v })}
              format={(v) => String(v)}
            />
            <p className="mt-1.5 text-[11px] text-slate-600">
              Older turns are dropped from the request first — the transcript stays complete.
            </p>
          </div>
        </div>
      </Panel>
    </>
  );
}

/* ------------------------------ Identity ------------------------------ */

function IdentitySection() {
  const { provider, setProvider, personas, activePersonaId } = useUltron();
  const active = personas.find((p) => p.id === activePersonaId);
  return (
    <>
      <Panel>
        <PanelHeader title="Global system addendum" meta="appended to every persona" icon={<User size={13} />} />
        <div className="p-5">
          <Field label="system prompt" hint="optional">
            <textarea
              rows={5}
              value={provider.systemPrompt}
              onChange={(e) => setProvider({ systemPrompt: e.target.value })}
              placeholder="e.g. Always answer in British English. Never use emojis."
              className={cn(inputClass, "resize-y leading-relaxed")}
            />
          </Field>
        </div>
      </Panel>
      <Panel>
        <PanelHeader title="Bound persona" icon={<Crown size={13} />} />
        <div className="p-5">
          <div className="hud-corners rounded-xl border border-plasma/20 bg-plasma/[0.035] p-4">
            <div className="flex items-center gap-2">
              <Sparkles size={14} className="text-plasma" />
              <span className="font-display text-[15px] font-semibold text-slate-100">{active?.name}</span>
              <span className="font-mono text-[9px] uppercase tracking-widest text-slate-500">{active?.codename}</span>
            </div>
            <p className="mt-2 font-mono text-[11px] leading-relaxed text-slate-400">{active?.systemPrompt}</p>
          </div>
        </div>
      </Panel>
    </>
  );
}

/* ------------------------------ Appearance ------------------------------ */

function AppearanceSection() {
  const { appearance, setAppearance, telemetry, conversations, personas, provider } = useUltron();

  const storage = useMemo(() => {
    try {
      const raw = localStorage.getItem("ultron-console-v1") ?? "";
      return raw.length;
    } catch {
      return 0;
    }
  }, [conversations, telemetry, personas]);

  return (
    <>
      <Panel>
        <PanelHeader title="Visual system" meta="cosmetic only" icon={<Palette size={13} />} />
        <div className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <span className="text-[13px] text-slate-300">Accent</span>
            <div className="flex gap-2">
              {(["plasma", "violet", "magenta", "lime"] as const).map((a) => {
                const colors = {
                  plasma: "from-cyan-300 to-cyan-500",
                  violet: "from-violet-300 to-violet-500",
                  magenta: "from-pink-300 to-pink-500",
                  lime: "from-lime-300 to-lime-500",
                } as const;
                return (
                  <button
                    key={a}
                    onClick={() => setAppearance({ accent: a })}
                    className={cn(
                      "h-7 w-7 rounded-full border-2 bg-gradient-to-br transition",
                      colors[a],
                      appearance.accent === a ? "border-white/80 scale-110" : "border-transparent opacity-60 hover:opacity-100",
                    )}
                    title={a}
                  />
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-slate-400/[0.05] pt-4">
            <span className="text-[13px] text-slate-300">Density</span>
            <Segmented
              value={appearance.density}
              onChange={(v) => setAppearance({ density: v })}
              options={[
                { value: "comfortable", label: "Comfort" },
                { value: "compact", label: "Compact" },
              ]}
            />
          </div>
        </div>
      </Panel>

      <Panel>
        <PanelHeader title="Atmosphere" meta="performance coupling" icon={<Zap size={13} />} />
        <div className="divide-y divide-slate-400/[0.05] p-2">
          <Toggle
            checked={appearance.ambience}
            onChange={(v) => setAppearance({ ambience: v })}
            label="Ambient particles"
            description="Drifting constellation field. Disable to save battery on laptops."
          />
          <Toggle
            checked={appearance.scanlines}
            onChange={(v) => setAppearance({ scanlines: v })}
            label="CRT scanlines"
            description="Subtle horizontal texture across the backdrop."
          />
          <Toggle
            checked={appearance.typewriter}
            onChange={(v) => setAppearance({ typewriter: v })}
            label="Typewriter streaming"
            description="Animate a live caret while tokens arrive."
          />
          <Toggle
            checked={appearance.sound}
            onChange={(v) => setAppearance({ sound: v })}
            label="Interface cues"
            description="Short tones on transmit and completion. Off by default."
          />
        </div>
      </Panel>

      <Panel>
        <PanelHeader title="Storage" icon={<Database size={13} />} />
        <div className="p-5">
          <div className="mb-2 flex items-center justify-between">
            <span className="micro">local storage footprint</span>
            <span className="font-mono text-[11px] text-slate-400">{(storage / 1024).toFixed(1)} KB / ~5 MB</span>
          </div>
          <Meter value={Math.min(100, (storage / (5 * 1024 * 1024)) * 100)} height={4} />
          <p className="mt-2 text-[11px] text-slate-600">
            Threads, telemetry and settings live in this browser only. Nothing is uploaded.
            {provider.kind !== "demo" && " Prompts are sent only to your configured endpoint."}
          </p>
        </div>
      </Panel>
    </>
  );
}

/* ------------------------------ Privacy ------------------------------ */

function PrivacySection() {
  return (
    <>
      <Panel>
        <PanelHeader title="Data boundary" icon={<Shield size={13} />} />
        <ul className="divide-y divide-slate-400/[0.05]">
          {[
            ["Transcripts", "Stored in your browser's localStorage. Never transmitted."],
            ["Prompts", "Sent only to the endpoint you configure — typically localhost."],
            ["Telemetry", "Computed in-browser from your own runs. Exportable, never uploaded."],
            ["Analytics", "None. No third-party scripts, no tracking pixels, no fonts fetched remotely."],
          ].map(([k, v]) => (
            <li key={k} className="flex items-start gap-3 px-5 py-3.5">
              <Check size={13} className="mt-0.5 shrink-0 text-lime-core/80" />
              <div>
                <div className="text-[12.5px] font-medium text-slate-200">{k}</div>
                <div className="text-[11.5px] text-slate-500">{v}</div>
              </div>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel>
        <PanelHeader title="Reset" icon={<RotateCcw size={13} />} />
        <div className="flex items-center justify-between gap-4 p-5">
          <p className="text-[12px] text-slate-500">
            Wipe threads, telemetry, personas and settings, returning the console to factory state.
          </p>
          <button
            onClick={() => {
              if (confirm("Wipe all ULTRON data on this browser?")) {
                localStorage.removeItem("ultron-console-v1");
                location.reload();
              }
            }}
            className="shrink-0 rounded-lg border border-rose-400/25 bg-rose-500/[0.07] px-3.5 py-2 text-[12px] text-rose-300 transition hover:bg-rose-500/[0.14]"
          >
            Factory reset
          </button>
        </div>
      </Panel>
    </>
  );
}

/* ------------------------------ About ------------------------------ */

function AboutSection() {
  const { telemetry, conversations, pushToast } = useUltron();
  const totalTokens = telemetry.reduce((n, t) => n + t.completionTokens, 0);
  return (
    <>
      <Panel className="overflow-hidden">
        <div className="relative p-6">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-plasma/10 blur-3xl" />
          <div className="relative">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-plasma/30 bg-gradient-to-br from-plasma/20 to-violet-core/10">
                <Sparkles size={20} className="text-plasma" />
              </div>
              <div>
                <h2 className="font-display text-[20px] font-bold tracking-[0.14em] text-slate-100">ULTRON</h2>
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">
                  local intelligence console · v1.0.0
                </p>
              </div>
            </div>
            <p className="mt-4 max-w-[520px] text-[13px] leading-relaxed text-slate-400">
              A premium, offline-first interface for models running on your own hardware. Streaming
              inference, per-turn telemetry, persistent memory and a persona system — all in one
              instrument panel.
            </p>
            <div className="mt-5 grid grid-cols-3 gap-3">
              {[
                ["threads", conversations.length],
                ["runs", telemetry.length],
                ["tokens", totalTokens],
              ].map(([k, v]) => (
                <div key={k} className="rounded-lg border border-slate-400/10 bg-black/25 px-3 py-2">
                  <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-slate-600">{k}</div>
                  <div className="font-display text-[17px] font-semibold text-plasma-soft">{v}</div>
                </div>
              ))}
            </div>
            <div className="mt-5 flex gap-2">
              <button
                onClick={() => {
                  navigator.clipboard?.writeText("https://github.com/codewithsayak/ULTRON-AI");
                  pushToast({ title: "Repository link copied", variant: "success" });
                }}
                className="btn-ghost rounded-lg px-3 py-1.5 text-[12px]"
              >
                Copy repo link
              </button>
              <button
                onClick={() => window.open("https://github.com/codewithsayak/ULTRON-AI", "_blank")}
                className="btn-ghost rounded-lg px-3 py-1.5 text-[12px]"
              >
                View source
              </button>
            </div>
          </div>
        </div>
      </Panel>
      <Panel>
        <PanelHeader title="Stack" icon={<Cpu size={13} />} />
        <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-4">
          {[
            ["React 19", "UI runtime"],
            ["Vite 6", "dev server + build"],
            ["Tailwind 4", "design tokens"],
            ["Zustand", "state + persistence"],
            ["Ollama API", "native streaming"],
            ["OpenAI API", "compatible endpoints"],
            ["TypeScript", "strict mode"],
            ["Zero cloud", "no outbound calls"],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg border border-slate-400/[0.08] bg-white/[0.015] px-3 py-2.5">
              <div className="text-[12px] font-medium text-slate-200">{k}</div>
              <div className="font-mono text-[9.5px] uppercase tracking-wider text-slate-600">{v}</div>
            </div>
          ))}
        </div>
      </Panel>
      <div className="flex items-center gap-2 px-1 pb-4 text-[11px] text-slate-600">
        <Volume2 size={12} />
        <span>Built to feel like Mission Control, not a chat clone.</span>
      </div>
    </>
  );
}
