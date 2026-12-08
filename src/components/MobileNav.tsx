import { Activity, Brain, Settings2, Terminal, Users } from "lucide-react";
import { useUltron } from "../lib/store";
import { cn } from "../lib/cn";
import type { ViewId } from "../lib/types";

const ITEMS: { id: ViewId; label: string; icon: typeof Terminal }[] = [
  { id: "console", label: "Console", icon: Terminal },
  { id: "telemetry", label: "Stats", icon: Activity },
  { id: "memory", label: "Memory", icon: Brain },
  { id: "personas", label: "Modes", icon: Users },
  { id: "settings", label: "Setup", icon: Settings2 },
];

export function MobileNav() {
  const { view, setView } = useUltron();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-slate-400/10 bg-abyss/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-2xl md:hidden">
      {ITEMS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          onClick={() => setView(id)}
          className={cn(
            "flex flex-1 flex-col items-center gap-1 py-2.5 transition",
            view === id ? "text-plasma-soft" : "text-slate-500",
          )}
        >
          <Icon size={17} strokeWidth={view === id ? 2.2 : 1.7} />
          <span className="font-mono text-[8.5px] uppercase tracking-[0.12em]">{label}</span>
          {view === id && <span className="absolute top-0 h-[2px] w-8 rounded-full bg-plasma shadow-[0_0_8px_rgba(34,211,238,0.9)]" />}
        </button>
      ))}
    </nav>
  );
}

export function ShortcutsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  const rows: [string, string][] = [
    ["⌘ K / Ctrl K", "Command palette"],
    ["Enter", "Transmit message"],
    ["Shift Enter", "Insert newline"],
    ["Esc", "Interrupt generation / close overlay"],
    ["/", "Focus composer"],
    ["↑ / ↓", "Navigate palette"],
  ];
  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-void/80 backdrop-blur-md" onClick={onClose} />
      <div className="glass-strong hud-corners relative w-full max-w-[420px] animate-rise overflow-hidden rounded-2xl">
        <div className="border-b border-slate-400/10 px-5 py-3.5">
          <h2 className="font-display text-[14px] font-semibold text-slate-100">Keyboard</h2>
        </div>
        <ul className="divide-y divide-slate-400/[0.06]">
          {rows.map(([k, v]) => (
            <li key={k} className="flex items-center justify-between px-5 py-2.5">
              <span className="text-[12.5px] text-slate-400">{v}</span>
              <kbd className="rounded border border-slate-400/15 bg-black/40 px-2 py-0.5 font-mono text-[10.5px] text-slate-300">
                {k}
              </kbd>
            </li>
          ))}
        </ul>
        <div className="border-t border-slate-400/10 bg-black/20 px-5 py-2.5 text-center">
          <button onClick={onClose} className="micro transition hover:text-plasma-soft">
            dismiss
          </button>
        </div>
      </div>
    </div>
  );
}
