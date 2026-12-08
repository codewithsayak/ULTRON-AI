import { useEffect, useState } from "react";
import {
  Activity,
  Bell,
  CircleDot,
  Command,
  Gauge,
  Keyboard,
  Maximize2,
  Minimize2,
  Radio,
  Search,
  Settings2,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useUltron } from "../lib/store";
import { cn } from "../lib/cn";
import { formatClock } from "../lib/utils";
import { StatusDot } from "./ui/primitives";

export function TopBar({
  onOpenPalette,
  onOpenShortcuts,
}: {
  onOpenPalette: () => void;
  onOpenShortcuts: () => void;
}) {
  const { provider, runtime, setView, view, appearance, setAppearance, telemetry, activeId, conversations } =
    useUltron();
  const [now, setNow] = useState(Date.now());
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      clearInterval(t);
      document.removeEventListener("fullscreenchange", onFs);
    };
  }, []);

  const conv = conversations.find((c) => c.id === activeId);
  const turnCount = conv?.messages.length ?? 0;
  const lastRun = telemetry[0];
  const linkLive = provider.kind !== "demo";

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      /* ignore */
    }
  };

  return (
    <header className="relative z-20 flex h-[64px] shrink-0 items-center gap-3 border-b border-slate-400/[0.07] bg-abyss/45 px-4 backdrop-blur-2xl lg:px-6">
      {/* Left: context */}
      <div className="flex min-w-0 items-center gap-3">
        <div className="hidden items-center gap-2 sm:flex">
          <Radio size={12} className="text-plasma/60" />
          <span className="micro">{view === "console" ? "live console" : view}</span>
        </div>
        <span className="hidden h-3 w-px bg-slate-400/15 sm:block" />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate text-[13px] font-medium text-slate-200">
              {conv ? conv.title : "Awaiting directive"}
            </span>
            {conv && (
              <span className="shrink-0 rounded border border-slate-400/12 bg-white/[0.03] px-1.5 py-px font-mono text-[9px] uppercase tracking-wider text-slate-500">
                {turnCount} turns
              </span>
            )}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.16em] text-slate-600">
            <StatusDot tone={runtime.isStreaming ? "live" : linkLive ? "idle" : "off"} />
            {runtime.isStreaming
              ? "streaming tokens"
              : linkLive
                ? `${provider.kind} · ${provider.model}`
                : "simulator active"}
          </div>
        </div>
      </div>

      <div className="flex-1" />

      {/* Center: search / palette trigger */}
      <button
        onClick={onOpenPalette}
        className="group hidden h-8 w-[240px] items-center gap-2 rounded-lg border border-slate-400/10 bg-black/25 px-2.5 text-left transition hover:border-plasma/25 hover:bg-black/40 xl:flex"
      >
        <Search size={12} className="text-slate-600 group-hover:text-plasma/70" />
        <span className="flex-1 font-mono text-[10.5px] text-slate-600">command or search…</span>
        <span className="flex items-center gap-0.5 rounded border border-slate-400/15 px-1 py-px font-mono text-[9px] text-slate-500">
          <Command size={8} />K
        </span>
      </button>

      {/* Right: instrumentation cluster */}
      <div className="flex items-center gap-1">
        <div className="mr-1 hidden items-center gap-3 rounded-lg border border-slate-400/10 bg-black/25 px-3 py-1.5 lg:flex">
          <span className="flex items-center gap-1.5 font-mono text-[10px] text-slate-500">
            <Gauge size={11} className="text-plasma/60" />
            <span className="text-plasma-soft tabular-nums">
              {lastRun ? lastRun.tokensPerSecond.toFixed(1) : "—"}
            </span>
            tok/s
          </span>
          <span className="h-3 w-px bg-slate-400/15" />
          <span className="flex items-center gap-1.5 font-mono text-[10px] text-slate-500">
            <Activity size={11} className="text-violet-core/70" />
            <span className="tabular-nums text-slate-400">{runtime.isStreaming ? "busy" : "idle"}</span>
          </span>
        </div>

        <div className="mr-1 hidden items-center gap-1.5 rounded-lg border border-slate-400/10 bg-black/25 px-2.5 py-1.5 font-mono text-[10px] tabular-nums text-slate-400 md:flex">
          <CircleDot size={9} className="text-lime-core/80" />
          {formatClock(now)}
        </div>

        <IconButton
          label={appearance.sound ? "Mute cues" : "Enable cues"}
          onClick={() => setAppearance({ sound: !appearance.sound })}
        >
          {appearance.sound ? <Volume2 size={14} /> : <VolumeX size={14} />}
        </IconButton>
        <IconButton label="Keyboard shortcuts" onClick={onOpenShortcuts}>
          <Keyboard size={14} />
        </IconButton>
        <IconButton label="Fullscreen" onClick={toggleFullscreen}>
          {fullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
        </IconButton>
        <IconButton label="Settings" onClick={() => setView("settings")}>
          <Settings2 size={14} />
        </IconButton>

        <div className="ml-1.5 flex items-center gap-1.5 rounded-lg border border-slate-400/10 bg-black/25 px-2.5 py-1.5">
          {linkLive ? (
            <>
              <Wifi size={11} className="text-lime-core" />
              <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-lime-core/90">
                linked
              </span>
            </>
          ) : (
            <>
              <WifiOff size={11} className="text-ember" />
              <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-ember/90">
                demo
              </span>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

function IconButton({
  children,
  label,
  onClick,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      className={cn(
        "flex h-8 w-8 items-center justify-center rounded-lg text-slate-500",
        "transition hover:bg-white/[0.05] hover:text-plasma-soft",
      )}
    >
      {children}
    </button>
  );
}

export function NotificationsButton() {
  const { telemetry } = useUltron();
  const failures = telemetry.filter((t) => !t.ok).length;
  return (
    <IconButton label="Alerts" onClick={() => undefined}>
      <div className="relative">
        <Bell size={14} />
        {failures > 0 && (
          <span className="absolute -right-1 -top-1 flex h-1.5 w-1.5 rounded-full bg-rose-400" />
        )}
      </div>
    </IconButton>
  );
}
