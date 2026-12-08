import { useEffect, useState } from "react";
import { ArrowUpRight, Command, Cpu, Radio, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { useUltron } from "../../lib/store";
import { CoreOrb } from "../CoreOrb";
import { cn } from "../../lib/cn";

const SUGGESTIONS = [
  {
    tag: "analyze",
    title: "Map the architecture",
    body: "Explain how a local LLM serving stack works end-to-end, from weights to tokens.",
  },
  {
    tag: "build",
    title: "Write a rate limiter",
    body: "TypeScript token-bucket limiter with back-pressure and no external deps.",
  },
  {
    tag: "reason",
    title: "Pressure-test a decision",
    body: "I'm choosing between Postgres and SQLite for an offline-first desktop app.",
  },
  {
    tag: "create",
    title: "Draft something with voice",
    body: "A short, restrained monologue about a machine learning to wait.",
  },
];

export function Welcome({ onPick }: { onPick: (text: string) => void }) {
  const { provider, personas, activePersonaId, setView, pushToast } = useUltron();
  const persona = personas.find((p) => p.id === activePersonaId) ?? personas[0];
  const [boot, setBoot] = useState(0);

  useEffect(() => {
    const steps = [420, 780, 1080];
    const timers = steps.map((ms, i) => setTimeout(() => setBoot(i + 1), ms));
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <div className="relative flex-1 overflow-y-auto">
      <div className="mx-auto flex min-h-full w-full max-w-[980px] flex-col justify-center px-5 py-10 lg:px-8">
        {/* Orb + headline */}
        <div className="relative flex flex-col items-center text-center">
          <div className="pointer-events-none absolute -top-24 h-[420px] w-[420px] rounded-full opacity-60 blur-3xl"
            style={{ background: "radial-gradient(circle, rgba(34,211,238,0.14), transparent 65%)" }}
          />
          <div className="relative animate-float">
            <CoreOrb size={228} state="idle" />
          </div>

          <div className="relative z-10 -mt-2">
            <div className="mx-auto mb-4 flex w-fit items-center gap-2 rounded-full border border-plasma/20 bg-plasma/[0.05] px-3 py-1">
              <Radio size={10} className="text-plasma" />
              <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-plasma/85">
                {provider.kind === "demo" ? "simulator standing by" : "neural link established"}
              </span>
              <span className="h-1 w-1 rounded-full bg-lime-core shadow-[0_0_6px_rgba(163,230,53,0.9)]" />
            </div>

            <h1 className="font-display text-[34px] font-bold leading-[1.05] tracking-[-0.02em] sm:text-[46px]">
              <span className="text-silver-gradient">Good evening, Operator.</span>
            </h1>
            <p className="mx-auto mt-3 max-w-[480px] text-[14px] leading-relaxed text-slate-400">
              <span className="text-plasma-gradient font-semibold">ULTRON</span> is bound to{" "}
              <span className="font-mono text-[12.5px] text-slate-300">{persona.name}</span>. Every token
              is computed on your hardware. Nothing leaves the machine.
              <span className="cursor-blink" />
            </p>
          </div>
        </div>

        {/* Boot telemetry strip */}
        <div className="mx-auto mt-8 grid w-full max-w-[640px] grid-cols-3 gap-2">
          <BootStat
            ready={boot >= 1}
            icon={<Cpu size={12} />}
            label="inference core"
            value={provider.kind === "demo" ? "simulated" : provider.model}
          />
          <BootStat ready={boot >= 2} icon={<ShieldCheck size={12} />} label="privacy" value="on-device" />
          <BootStat
            ready={boot >= 3}
            icon={<Zap size={12} />}
            label="throughput"
            value={provider.kind === "demo" ? "browser" : "streaming"}
          />
        </div>

        {provider.kind === "demo" && (
          <button
            onClick={() => setView("settings")}
            className="mx-auto mt-4 flex items-center gap-2 rounded-lg border border-ember/25 bg-ember/[0.06] px-3.5 py-2 text-[12px] text-ember/90 transition hover:border-ember/40 hover:bg-ember/[0.1]"
          >
            <Sparkles size={12} />
            Running the built-in simulator — connect your local model
            <ArrowUpRight size={12} />
          </button>
        )}

        {/* Suggestions */}
        <div className="mt-10">
          <div className="mb-3 flex items-center gap-2">
            <span className="micro">Directives</span>
            <div className="divider-glow flex-1" />
            <span className="font-mono text-[9px] text-slate-700">pick one to begin</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {SUGGESTIONS.map((s, i) => (
              <button
                key={s.title}
                onClick={() => {
                  onPick(s.body);
                  pushToast({ title: "Directive queued", description: s.title, variant: "info" });
                }}
                className="group relative overflow-hidden rounded-xl border border-slate-400/[0.09] bg-white/[0.018] p-3.5 text-left transition-all duration-300 hover:-translate-y-0.5 hover:border-plasma/30 hover:bg-plasma/[0.035] hover:shadow-[0_8px_30px_-12px_rgba(34,211,238,0.4)]"
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded border border-slate-400/12 bg-black/30 px-1.5 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.16em] text-slate-500 group-hover:border-plasma/25 group-hover:text-plasma/70">
                    {s.tag}
                  </span>
                  <ArrowUpRight
                    size={13}
                    className="text-slate-700 transition group-hover:text-plasma"
                  />
                </div>
                <div className="mt-2 text-[13px] font-medium text-slate-200">{s.title}</div>
                <div className="mt-1 text-[12px] leading-snug text-slate-500">{s.body}</div>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-plasma/60 to-transparent opacity-0 transition group-hover:opacity-100" />
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 flex items-center justify-center gap-4 font-mono text-[9.5px] uppercase tracking-[0.16em] text-slate-700">
          <span className="flex items-center gap-1.5">
            <Command size={9} /> K — palette
          </span>
          <span className="text-slate-800">·</span>
          <span>/ — focus composer</span>
          <span className="text-slate-800">·</span>
          <span>Esc — interrupt</span>
        </div>
      </div>
    </div>
  );
}

function BootStat({
  ready,
  icon,
  label,
  value,
}: {
  ready: boolean;
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border px-2.5 py-2 text-left transition-all duration-500",
        ready
          ? "border-slate-400/12 bg-white/[0.025] opacity-100"
          : "border-slate-400/[0.06] bg-transparent opacity-40",
      )}
    >
      <div className="flex items-center gap-1.5">
        <span className={cn("transition", ready ? "text-plasma" : "text-slate-600")}>{icon}</span>
        <span className="truncate font-mono text-[8.5px] uppercase tracking-[0.14em] text-slate-600">
          {label}
        </span>
      </div>
      <div className="mt-1 truncate font-mono text-[11px] text-slate-300">
        {ready ? value : <span className="text-slate-700">handshake…</span>}
      </div>
    </div>
  );
}
