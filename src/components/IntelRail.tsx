import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Brain,
  ChevronRight,
  Cpu,
  Gauge,
  Layers,
  Radio,
  Timer,
  Waves,
  Zap,
} from "lucide-react";
import { useUltron } from "../lib/store";
import { cn } from "../lib/cn";
import { Meter, Sparkline, StatusDot } from "./ui/primitives";
import { estimateTokens } from "../lib/utils";

export function IntelRail() {
  const { conversations, activeId, personas, activePersonaId, runtime, telemetry, provider } =
    useUltron();
  const conv = conversations.find((c) => c.id === activeId);
  const persona = personas.find((p) => p.id === activePersonaId) ?? personas[0];

  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 1200);
    return () => clearInterval(t);
  }, []);

  const messages = conv?.messages ?? [];
  const contextChars = messages.reduce((n, m) => n + m.content.length, 0);
  const contextTokens = messages.reduce((n, m) => n + (m.tokens ?? estimateTokens(m.content)), 0);
  const window = provider.kind === "demo" ? 8192 : 32768;
  const contextPct = Math.min(100, (contextTokens / window) * 100);

  const lastRun = telemetry[0];
  const throughputSeries = useMemo(
    () => telemetry.slice(0, 24).reverse().map((t) => t.tokensPerSecond),
    [telemetry],
  );
  const latencySeries = useMemo(
    () => telemetry.slice(0, 24).reverse().map((t) => t.ttftMs),
    [telemetry],
  );

  const liveTps = runtime.isStreaming
    ? Math.round((28 + Math.sin(tick * 1.7) * 9 + Math.random() * 6) * 10) / 10
    : 0;

  return (
    <aside className="relative hidden h-full w-[292px] shrink-0 flex-col border-l border-slate-400/[0.07] bg-abyss/40 backdrop-blur-2xl xl:flex">
      <div className="flex h-[64px] shrink-0 items-center justify-between border-b border-slate-400/[0.07] px-4">
        <div className="flex items-center gap-2">
          <Radio size={12} className="text-plasma/70" />
          <span className="font-display text-[12px] font-semibold tracking-wide text-slate-200">
            Intelligence Rail
          </span>
        </div>
        <StatusDot tone={runtime.isStreaming ? "live" : "off"} />
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        {/* Session */}
        <Section icon={<Layers size={11} />} title="Session">
          <div className="grid grid-cols-2 gap-2.5">
            <Metric label="turns" value={String(messages.length)} />
            <Metric label="context" value={String(contextTokens)} unit="tok" />
            <Metric label="chars" value={compact(contextChars)} />
            <Metric label="persona" value={persona.codename} tone="violet" />
          </div>
          <div className="mt-3">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="micro">context pressure</span>
              <span className="font-mono text-[9.5px] tabular-nums text-slate-500">
                {contextPct.toFixed(1)}% of {compact(window)}
              </span>
            </div>
            <Meter
              value={contextPct}
              tone={contextPct > 85 ? "magenta" : contextPct > 60 ? "violet" : "plasma"}
              height={4}
            />
          </div>
        </Section>

        {/* Live inference */}
        <Section icon={<Activity size={11} />} title="Inference" live={runtime.isStreaming}>
          <div className="mb-2 flex items-baseline gap-1.5">
            <span
              className={cn(
                "font-display text-[26px] font-semibold tabular-nums leading-none tracking-tight",
                runtime.isStreaming ? "text-plasma text-glow-plasma" : "text-slate-500",
              )}
            >
              {runtime.isStreaming ? liveTps.toFixed(1) : lastRun ? lastRun.tokensPerSecond.toFixed(1) : "0.0"}
            </span>
            <span className="font-mono text-[10px] text-slate-600">tok/s</span>
            {runtime.isStreaming && (
              <span className="ml-auto flex items-end gap-[2px]">
                {[0, 1, 2, 3].map((i) => (
                  <span
                    key={i}
                    className="equalizer-bar w-[2px] rounded-full bg-plasma"
                    style={{ height: 10, animationDelay: `${i * 0.12}s` }}
                  />
                ))}
              </span>
            )}
          </div>
          <Sparkline
            data={throughputSeries.length > 1 ? throughputSeries : [1, 2, 1.6, 2.4, 2, 2.8]}
            height={38}
          />
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Metric label="last latency" value={lastRun ? String(lastRun.latencyMs) : "—"} unit="ms" />
            <Metric label="first token" value={lastRun ? String(lastRun.ttftMs) : "—"} unit="ms" tone="violet" />
          </div>
        </Section>

        {/* Runtime */}
        <Section icon={<Cpu size={11} />} title="Runtime">
          <ul className="space-y-2">
            <Row icon={<Gauge size={10} />} label="engine" value={provider.kind === "demo" ? "simulator" : provider.kind} />
            <Row icon={<Waves size={10} />} label="model" value={provider.kind === "demo" ? "ultron-demo" : provider.model} mono />
            <Row
              icon={<Timer size={10} />}
              label="uptime"
              value={formatUptime(tick * 1.2 + 137)}
              mono
            />
            <Row icon={<Zap size={10} />} label="runs" value={String(telemetry.length)} />
          </ul>
        </Section>

        {/* TTFT series */}
        <Section icon={<Brain size={11} />} title="First-token drift">
          <Sparkline
            data={latencySeries.length > 1 ? latencySeries : [40, 55, 48, 62, 51]}
            tone="#a78bfa"
            height={34}
          />
          <div className="mt-1.5 flex justify-between font-mono text-[8.5px] uppercase tracking-wider text-slate-700">
            <span>older</span>
            <span>now</span>
          </div>
        </Section>
      </div>

      <button
        onClick={() => useUltron.getState().setView("telemetry")}
        className="group flex shrink-0 items-center justify-between border-t border-slate-400/[0.07] px-4 py-3 transition hover:bg-plasma/[0.04]"
      >
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500 group-hover:text-plasma-soft">
          full telemetry
        </span>
        <ChevronRight size={12} className="text-slate-600 transition group-hover:translate-x-0.5 group-hover:text-plasma" />
      </button>
    </aside>
  );
}

function Section({
  icon,
  title,
  children,
  live,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  live?: boolean;
}) {
  return (
    <section className="hud-corners rounded-xl border border-slate-400/[0.08] bg-white/[0.016] p-3">
      <header className="mb-2.5 flex items-center gap-1.5">
        <span className="text-plasma/60">{icon}</span>
        <h3 className="font-mono text-[9px] uppercase tracking-[0.2em] text-slate-500">{title}</h3>
        {live && (
          <span className="ml-auto flex items-center gap-1 rounded-full border border-plasma/25 bg-plasma/[0.06] px-1.5 py-px font-mono text-[8px] uppercase tracking-wider text-plasma">
            live
          </span>
        )}
      </header>
      {children}
    </section>
  );
}

function Metric({
  label,
  value,
  unit,
  tone = "slate",
}: {
  label: string;
  value: string;
  unit?: string;
  tone?: "slate" | "violet" | "plasma";
}) {
  const tones = {
    slate: "text-slate-200",
    violet: "text-violet-core",
    plasma: "text-plasma-soft",
  } as const;
  return (
    <div className="rounded-lg border border-slate-400/[0.06] bg-black/20 px-2 py-1.5">
      <div className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-slate-600">{label}</div>
      <div className="mt-0.5 flex items-baseline gap-0.5">
        <span className={cn("font-display text-[14px] font-semibold tabular-nums", tones[tone])}>
          {value}
        </span>
        {unit && <span className="font-mono text-[8.5px] text-slate-600">{unit}</span>}
      </div>
    </div>
  );
}

function Row({
  icon,
  label,
  value,
  mono,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <li className="flex items-center gap-2">
      <span className="text-slate-600">{icon}</span>
      <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-slate-600">{label}</span>
      <span className="h-px flex-1 bg-slate-400/[0.07]" />
      <span
        className={cn(
          "truncate text-[11px] text-slate-300",
          mono && "font-mono text-[10.5px] text-plasma-soft/90",
        )}
      >
        {value}
      </span>
    </li>
  );
}

function compact(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

function formatUptime(sec: number) {
  const s = Math.floor(sec % 60);
  const m = Math.floor((sec / 60) % 60);
  const h = Math.floor(sec / 3600);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
