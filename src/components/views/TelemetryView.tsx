import { useMemo } from "react";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Clock,
  Cpu,
  Download,
  Gauge,
  Layers,
  TrendingUp,
  XCircle,
  Zap,
} from "lucide-react";
import { useUltron } from "../../lib/store";
import { cn } from "../../lib/cn";
import { EmptyState, Meter, Panel, PanelHeader, Sparkline, Stat, StatusDot } from "../ui/primitives";
import { download, formatTime } from "../../lib/utils";

export function TelemetryView() {
  const { telemetry, personas, pushToast } = useUltron();

  const stats = useMemo(() => {
    if (!telemetry.length) return null;
    const ok = telemetry.filter((t) => t.ok);
    const totalTokens = ok.reduce((n, t) => n + t.completionTokens + t.promptTokens, 0);
    const avgTps = ok.length ? ok.reduce((n, t) => n + t.tokensPerSecond, 0) / ok.length : 0;
    const avgLatency = ok.length ? ok.reduce((n, t) => n + t.latencyMs, 0) / ok.length : 0;
    const avgTtft = ok.length ? ok.reduce((n, t) => n + t.ttftMs, 0) / ok.length : 0;
    const best = ok.reduce((a, b) => (a.tokensPerSecond > b.tokensPerSecond ? a : b), ok[0]);
    return { ok: ok.length, total: telemetry.length, totalTokens, avgTps, avgLatency, avgTtft, best };
  }, [telemetry]);

  const tpsSeries = useMemo(
    () => [...telemetry].reverse().map((t) => t.tokensPerSecond),
    [telemetry],
  );
  const latencySeries = useMemo(() => [...telemetry].reverse().map((t) => t.ttftMs), [telemetry]);

  const exportJson = () => {
    download(
      `ultron-telemetry-${new Date().toISOString().slice(0, 19)}.json`,
      JSON.stringify(telemetry, null, 2),
      "application/json",
    );
    pushToast({ title: "Telemetry exported", description: `${telemetry.length} runs`, variant: "success" });
  };

  if (!telemetry.length) {
    return (
      <ViewShell title="Telemetry" subtitle="Inference observability" icon={<Activity size={14} />}>
        <Panel className="overflow-hidden">
          <EmptyState
            icon={<BarChart3 size={20} />}
            title="No inference recorded yet"
            body="Run a prompt in the console and every token, latency and throughput sample will land here in real time."
            action={
              <button
                onClick={() => useUltron.getState().setView("console")}
                className="btn-plasma rounded-lg px-4 py-2 text-[12.5px]"
              >
                Open console
              </button>
            }
          />
        </Panel>
      </ViewShell>
    );
  }

  return (
    <ViewShell
      title="Telemetry"
      subtitle="Inference observability"
      icon={<Activity size={14} />}
      action={
        <button onClick={exportJson} className="btn-ghost flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px]">
          <Download size={12} /> Export JSON
        </button>
      }
    >
      <div className="grid gap-4 lg:grid-cols-12">
        {/* KPI row */}
        <Panel className="lg:col-span-12">
          <div className="grid grid-cols-2 divide-x divide-slate-400/[0.07] md:grid-cols-5">
            {[
              { label: "runs", value: stats!.total, icon: <Layers size={12} />, tone: "plasma" as const },
              { label: "success", value: `${Math.round((stats!.ok / stats!.total) * 100)}%`, icon: <CheckCircle2 size={12} />, tone: "lime" as const },
              { label: "avg tok/s", value: stats!.avgTps.toFixed(1), icon: <Gauge size={12} />, tone: "violet" as const },
              { label: "avg latency", value: `${Math.round(stats!.avgLatency)}ms`, icon: <Clock size={12} />, tone: "plasma" as const },
              { label: "tokens", value: compact(stats!.totalTokens), icon: <Zap size={12} />, tone: "magenta" as const },
            ].map((k) => (
              <div key={k.label} className="flex items-center gap-3 px-5 py-4">
                <span className="text-slate-600">{k.icon}</span>
                <Stat label={k.label} value={k.value} tone={k.tone} />
              </div>
            ))}
          </div>
        </Panel>

        {/* Throughput */}
        <Panel className="lg:col-span-7" glow>
          <PanelHeader
            title="Throughput"
            meta="tokens / second"
            icon={<TrendingUp size={13} />}
            action={<span className="micro">{tpsSeries.length} samples</span>}
          />
          <div className="p-5">
            <div className="mb-4 flex items-baseline gap-2">
              <span className="font-display text-[34px] font-semibold leading-none tracking-tight text-plasma-gradient">
                {stats!.avgTps.toFixed(1)}
              </span>
              <span className="font-mono text-[11px] text-slate-500">avg tok/s</span>
              <span className="ml-auto flex items-center gap-1.5 font-mono text-[10px] text-lime-core/80">
                <StatusDot tone="live" /> peak {stats!.best.tokensPerSecond.toFixed(1)}
              </span>
            </div>
            <div className="relative h-[170px] rounded-lg border border-slate-400/[0.06] bg-black/20 p-3">
              <Sparkline data={tpsSeries} height={146} />
              <div className="pointer-events-none absolute inset-3 flex flex-col justify-between">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-px w-full bg-slate-400/[0.05]" />
                ))}
              </div>
            </div>
          </div>
        </Panel>

        {/* TTFT */}
        <Panel className="lg:col-span-5">
          <PanelHeader title="First-token latency" meta="ttft" icon={<Clock size={13} />} />
          <div className="p-5">
            <div className="mb-4 flex items-baseline gap-2">
              <span className="font-display text-[30px] font-semibold leading-none tracking-tight text-violet-core">
                {Math.round(stats!.avgTtft)}
              </span>
              <span className="font-mono text-[11px] text-slate-500">ms avg</span>
            </div>
            <div className="rounded-lg border border-slate-400/[0.06] bg-black/20 p-3">
              <Sparkline data={latencySeries} tone="#a78bfa" height={118} />
            </div>
            <div className="mt-4 space-y-3">
              <Distribution label="warm" pct={32} tone="lime" />
              <Distribution label="normal" pct={48} tone="plasma" />
              <Distribution label="cold" pct={20} tone="magenta" />
            </div>
          </div>
        </Panel>

        {/* Run log */}
        <Panel className="lg:col-span-12">
          <PanelHeader
            title="Inference log"
            meta="most recent first"
            icon={<Cpu size={13} />}
            action={<span className="micro">{telemetry.length} entries</span>}
          />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-[12px]">
              <thead>
                <tr className="border-b border-slate-400/[0.07] bg-white/[0.015]">
                  {["status", "time", "model", "persona", "prompt", "output", "ttft", "latency", "tok/s"].map(
                    (h) => (
                      <th
                        key={h}
                        className="px-4 py-2 text-left font-mono text-[9px] font-medium uppercase tracking-[0.16em] text-slate-600"
                      >
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {telemetry.slice(0, 40).map((run) => {
                  const persona = personas.find((p) => p.id === run.personaId);
                  return (
                    <tr
                      key={run.id}
                      className="border-b border-slate-400/[0.04] transition hover:bg-plasma/[0.025]"
                    >
                      <td className="px-4 py-2">
                        {run.ok ? (
                          <CheckCircle2 size={13} className="text-lime-core/80" />
                        ) : (
                          <XCircle size={13} className="text-rose-400/80" />
                        )}
                      </td>
                      <td className="px-4 py-2 font-mono text-[11px] text-slate-500">{formatTime(run.ts)}</td>
                      <td className="px-4 py-2 font-mono text-[11px] text-slate-300">{run.model}</td>
                      <td className="px-4 py-2 text-slate-400">{persona?.codename ?? "—"}</td>
                      <td className="px-4 py-2 font-mono text-[11px] tabular-nums text-slate-500">{run.promptTokens}</td>
                      <td className="px-4 py-2 font-mono text-[11px] tabular-nums text-slate-500">{run.completionTokens}</td>
                      <td className="px-4 py-2 font-mono text-[11px] tabular-nums text-violet-core/80">{run.ttftMs}ms</td>
                      <td className="px-4 py-2 font-mono text-[11px] tabular-nums text-slate-400">{run.latencyMs}ms</td>
                      <td className="px-4 py-2">
                        <span className="font-mono text-[11px] tabular-nums text-plasma-soft">
                          {run.tokensPerSecond.toFixed(1)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </ViewShell>
  );
}

function Distribution({ label, pct, tone }: { label: string; pct: number; tone: "lime" | "plasma" | "magenta" }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-slate-500">{label}</span>
        <span className="font-mono text-[9.5px] tabular-nums text-slate-500">{pct}%</span>
      </div>
      <Meter value={pct} tone={tone} height={3} />
    </div>
  );
}

export function ViewShell({
  title,
  subtitle,
  icon,
  action,
  children,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[1240px] px-5 py-6 lg:px-8 lg:py-8">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-plasma/70">
              {icon}
              <span className="font-mono text-[9.5px] uppercase tracking-[0.22em]">{subtitle}</span>
            </div>
            <h1 className={cn("mt-1 font-display text-[26px] font-bold tracking-tight text-silver-gradient")}>
              {title}
            </h1>
          </div>
          {action}
        </div>
        {children}
      </div>
    </div>
  );
}

function compact(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}
