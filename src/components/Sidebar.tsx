import { useMemo, useState } from "react";
import {
  Activity,
  Brain,
  ChevronsLeft,
  Command,
  Cpu,
  MessageSquare,
  MoreHorizontal,
  Pin,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Terminal,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useUltron } from "../lib/store";
import { cn } from "../lib/cn";
import { relativeTime, titleFrom } from "../lib/utils";
import type { ViewId } from "../lib/types";
import { StatusDot } from "./ui/primitives";

const NAV: { id: ViewId; label: string; hint: string; icon: typeof Terminal }[] = [
  { id: "console", label: "Console", hint: "01", icon: Terminal },
  { id: "telemetry", label: "Telemetry", hint: "02", icon: Activity },
  { id: "memory", label: "Memory", hint: "03", icon: Brain },
  { id: "personas", label: "Personas", hint: "04", icon: Users },
  { id: "settings", label: "Settings", hint: "05", icon: Settings2 },
];

export function Sidebar({
  collapsed,
  onToggleCollapse,
  onOpenPalette,
}: {
  collapsed: boolean;
  onToggleCollapse: () => void;
  onOpenPalette: () => void;
}) {
  const {
    view,
    setView,
    conversations,
    activeId,
    selectConversation,
    newConversation,
    deleteConversation,
    togglePin,
    activePersonaId,
    personas,
    provider,
    runtime,
  } = useUltron();

  const [query, setQuery] = useState("");
  const [menuFor, setMenuFor] = useState<string | null>(null);

  const sorted = useMemo(() => {
    const list = [...conversations].sort((a, b) => {
      if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
      return b.updatedAt - a.updatedAt;
    });
    const q = query.trim().toLowerCase();
    return q ? list.filter((c) => c.title.toLowerCase().includes(q)) : list;
  }, [conversations, query]);

  const persona = personas.find((p) => p.id === activePersonaId) ?? personas[0];
  const linkLive = provider.kind !== "demo";

  return (
    <aside
      className={cn(
        "relative z-20 flex h-full shrink-0 flex-col border-r border-slate-400/[0.07] bg-abyss/60 backdrop-blur-2xl transition-[width] duration-300 ease-out",
        collapsed ? "w-[72px]" : "w-[272px]",
      )}
    >
      {/* Brand */}
      <div className="flex h-[64px] items-center gap-3 border-b border-slate-400/[0.07] px-4">
        <UltronMark className="shrink-0" />
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="font-display text-[15px] font-bold tracking-[0.16em] text-slate-100">
                ULTRON
              </span>
              <span className="rounded border border-plasma/25 bg-plasma/[0.07] px-1 py-px font-mono text-[8px] uppercase tracking-widest text-plasma/80">
                v1
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-slate-500">
              <StatusDot tone={runtime.isStreaming ? "live" : linkLive ? "live" : "idle"} />
              {runtime.isStreaming ? "inference" : linkLive ? "linked" : "demo"}
            </div>
          </div>
        )}
        <button
          onClick={onToggleCollapse}
          className={cn(
            "rounded-md p-1.5 text-slate-500 transition hover:bg-white/5 hover:text-slate-200",
            collapsed && "absolute -right-3 top-5 z-30 border border-slate-400/15 bg-carbon",
          )}
          title={collapsed ? "Expand rail" : "Collapse rail"}
        >
          <ChevronsLeft size={14} className={cn("transition-transform", collapsed && "rotate-180")} />
        </button>
      </div>

      {/* New + palette */}
      <div className={cn("flex gap-2 px-3 pt-3.5", collapsed && "flex-col items-center px-3")}>
        <button
          onClick={newConversation}
          className={cn(
            "btn-plasma flex items-center justify-center gap-2 rounded-lg text-[12.5px]",
            collapsed ? "h-9 w-9" : "h-9 flex-1",
          )}
        >
          <Plus size={15} strokeWidth={2.5} />
          {!collapsed && "New transmission"}
        </button>
        {!collapsed && (
          <button
            onClick={onOpenPalette}
            className="btn-ghost flex h-9 w-9 items-center justify-center rounded-lg"
            title="Command palette — ⌘K"
          >
            <Command size={14} />
          </button>
        )}
      </div>

      {/* Nav */}
      <nav className={cn("mt-4 space-y-0.5", collapsed ? "px-2" : "px-2")}>
        {NAV.map(({ id, label, hint, icon: Icon }) => (
          <button
            key={id}
            data-active={view === id}
            onClick={() => setView(id)}
            className={cn("rail-item w-full", collapsed && "justify-center px-0")}
            title={collapsed ? label : undefined}
          >
            <Icon size={15} className="shrink-0" />
            {!collapsed && (
              <>
                <span className="flex-1 text-left">{label}</span>
                <span className="font-mono text-[9px] text-slate-600">{hint}</span>
              </>
            )}
          </button>
        ))}
      </nav>

      {/* Threads */}
      {!collapsed && (
        <div className="mt-5 flex min-h-0 flex-1 flex-col">
          <div className="flex items-center justify-between px-4 pb-2">
            <span className="micro">Transmissions</span>
            <span className="font-mono text-[10px] text-slate-600">
              {String(conversations.length).padStart(2, "0")}
            </span>
          </div>

          <div className="px-3 pb-2">
            <div className="group relative">
              <Search
                size={12}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-600 group-focus-within:text-plasma/70"
              />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter threads…"
                className="w-full rounded-md border border-transparent bg-white/[0.025] py-1.5 pl-7 pr-7 font-mono text-[11px] text-slate-300 placeholder:text-slate-600 outline-none transition focus:border-plasma/25 focus:bg-black/30"
              />
              {query && (
                <button
                  onClick={() => setQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-300"
                >
                  <X size={11} />
                </button>
              )}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
            {sorted.length === 0 ? (
              <div className="px-3 py-8 text-center">
                <MessageSquare size={16} className="mx-auto mb-2 text-slate-700" />
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-600">
                  {query ? "no match" : "empty log"}
                </p>
              </div>
            ) : (
              <ul className="space-y-0.5">
                {sorted.map((c) => (
                  <li key={c.id} className="group/thread relative">
                    <button
                      onClick={() => selectConversation(c.id)}
                      className={cn(
                        "flex w-full flex-col gap-0.5 rounded-lg px-2.5 py-2 pr-7 text-left transition",
                        activeId === c.id && view === "console"
                          ? "bg-plasma/[0.07] text-slate-100 shadow-[inset_0_0_0_1px_rgba(34,211,238,0.12)]"
                          : "text-slate-400 hover:bg-white/[0.03] hover:text-slate-200",
                      )}
                    >
                      <span className="flex items-center gap-1.5">
                        {c.pinned && <Pin size={9} className="shrink-0 text-plasma/70" />}
                        <span className="truncate text-[12.5px] leading-tight">
                          {titleFrom(c.title, 34)}
                        </span>
                      </span>
                      <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-wider text-slate-600">
                        {relativeTime(c.updatedAt)}
                        <span className="text-slate-700">·</span>
                        {c.messages.length} msg
                      </span>
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuFor(menuFor === c.id ? null : c.id);
                      }}
                      className="absolute right-1.5 top-2 rounded p-1 text-slate-600 opacity-0 transition hover:bg-white/10 hover:text-slate-200 group-hover/thread:opacity-100"
                    >
                      <MoreHorizontal size={13} />
                    </button>
                    {menuFor === c.id && (
                      <>
                        <div className="fixed inset-0 z-40" onClick={() => setMenuFor(null)} />
                        <div className="absolute right-1 top-8 z-50 w-36 overflow-hidden rounded-lg border border-slate-400/15 bg-carbon/95 py-1 shadow-2xl backdrop-blur-xl">
                          <MenuItem
                            icon={<Pin size={12} />}
                            label={c.pinned ? "Unpin" : "Pin thread"}
                            onClick={() => {
                              togglePin(c.id);
                              setMenuFor(null);
                            }}
                          />
                          <MenuItem
                            icon={<Trash2 size={12} />}
                            label="Delete"
                            danger
                            onClick={() => {
                              deleteConversation(c.id);
                              setMenuFor(null);
                            }}
                          />
                        </div>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {collapsed && <div className="flex-1" />}

      {/* Footer — active persona / model */}
      <div className="border-t border-slate-400/[0.07] p-3">
        {collapsed ? (
          <button
            onClick={() => setView("personas")}
            className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg border border-slate-400/12 bg-white/[0.02] text-plasma/80 transition hover:border-plasma/30"
            title={persona.name}
          >
            <Sparkles size={14} />
          </button>
        ) : (
          <div className="hud-corners rounded-xl border border-slate-400/10 bg-white/[0.02] p-2.5">
            <button
              onClick={() => setView("personas")}
              className="flex w-full items-center gap-2.5 text-left"
            >
              <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-plasma/25 bg-gradient-to-br from-plasma/20 to-violet-core/10">
                <Sparkles size={13} className="text-plasma-soft" />
                <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-abyss bg-lime-core" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[12px] font-medium text-slate-200">{persona.name}</div>
                <div className="truncate font-mono text-[9px] uppercase tracking-[0.16em] text-slate-500">
                  {persona.codename} · {provider.kind === "demo" ? "simulator" : provider.model}
                </div>
              </div>
            </button>
            <div className="mt-2 flex items-center gap-1.5 border-t border-slate-400/[0.07] pt-2">
              <Cpu size={10} className="text-slate-600" />
              <span className="truncate font-mono text-[9px] text-slate-600">
                {provider.kind === "demo" ? "no backend attached" : safeHost(provider.baseUrl)}
              </span>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}

function MenuItem({
  icon,
  label,
  onClick,
  danger,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-[12px] transition",
        danger
          ? "text-rose-400/90 hover:bg-rose-500/10"
          : "text-slate-300 hover:bg-white/[0.05]",
      )}
    >
      {icon}
      {label}
    </button>
  );
}

export function UltronMark({ className }: { className?: string }) {
  return (
    <div className={cn("relative h-9 w-9", className)}>
      <svg viewBox="0 0 40 40" className="h-full w-full">
        <defs>
          <linearGradient id="mark-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#67e8f9" />
            <stop offset="55%" stopColor="#22d3ee" />
            <stop offset="100%" stopColor="#a78bfa" />
          </linearGradient>
        </defs>
        <circle cx="20" cy="20" r="18" fill="none" stroke="url(#mark-grad)" strokeOpacity="0.28" />
        <circle
          cx="20"
          cy="20"
          r="18"
          fill="none"
          stroke="url(#mark-grad)"
          strokeWidth="1.6"
          strokeDasharray="18 95"
          strokeLinecap="round"
        >
          <animateTransform
            attributeName="transform"
            type="rotate"
            from="0 20 20"
            to="360 20 20"
            dur="9s"
            repeatCount="indefinite"
          />
        </circle>
        <circle cx="20" cy="20" r="11.5" fill="none" stroke="url(#mark-grad)" strokeOpacity="0.4" />
        <circle cx="20" cy="20" r="5" fill="url(#mark-grad)" />
        <circle cx="20" cy="20" r="7.2" fill="none" stroke="#ecfeff" strokeOpacity="0.55" />
        <path d="M20 2.5v3M20 34.5v3M2.5 20h3M34.5 20h3" stroke="#67e8f9" strokeOpacity="0.6" strokeLinecap="round" />
      </svg>
    </div>
  );
}

/** Never let a half-typed endpoint crash the rail. */
function safeHost(url: string): string {
  try {
    return new URL(url).host || url;
  } catch {
    return url || "unset endpoint";
  }
}
