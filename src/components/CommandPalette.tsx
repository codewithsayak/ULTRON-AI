import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowRight,
  Brain,
  Command as CommandIcon,
  MessageSquare,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Terminal,
  Users,
} from "lucide-react";
import { useUltron } from "../lib/store";
import { cn } from "../lib/cn";
import { titleFrom } from "../lib/utils";

interface Item {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: React.ReactNode;
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const {
    setView,
    newConversation,
    conversations,
    selectConversation,
    personas,
    activePersonaId,
    setActivePersona,
    provider,
    pushToast,
  } = useUltron();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const items = useMemo<Item[]>(() => {
    const nav: Item[] = [
      { id: "nav-console", group: "Navigate", label: "Open console", hint: "01", icon: <Terminal size={14} />, run: () => setView("console") },
      { id: "nav-telemetry", group: "Navigate", label: "Open telemetry", hint: "02", icon: <Activity size={14} />, run: () => setView("telemetry") },
      { id: "nav-memory", group: "Navigate", label: "Open memory vault", hint: "03", icon: <Brain size={14} />, run: () => setView("memory") },
      { id: "nav-personas", group: "Navigate", label: "Open persona forge", hint: "04", icon: <Users size={14} />, run: () => setView("personas") },
      { id: "nav-settings", group: "Navigate", label: "Open settings", hint: "05", icon: <Settings2 size={14} />, run: () => setView("settings") },
    ];

    const actions: Item[] = [
      {
        id: "act-new",
        group: "Actions",
        label: "New transmission",
        hint: "clear thread",
        icon: <Plus size={14} />,
        run: () => newConversation(),
      },
      {
        id: "act-copy",
        group: "Actions",
        label: "Copy repository link",
        icon: <ArrowRight size={14} />,
        run: () => {
          navigator.clipboard?.writeText("https://github.com/codewithsayak/ULTRON-AI");
          pushToast({ title: "Link copied", variant: "success" });
        },
      },
    ];

    const personaItems: Item[] = personas.map((p) => ({
      id: `persona-${p.id}`,
      group: "Personas",
      label: p.id === activePersonaId ? `Bound — ${p.name}` : `Bind ${p.name}`,
      hint: p.codename,
      icon: <Sparkles size={14} />,
      run: () => {
        setActivePersona(p.id);
        pushToast({ title: `${p.name} bound`, variant: "success" });
      },
    }));

    const threadItems: Item[] = conversations.slice(0, 12).map((c) => ({
      id: `thread-${c.id}`,
      group: "Threads",
      label: titleFrom(c.title, 52),
      hint: `${c.messages.length} msg`,
      icon: <MessageSquare size={14} />,
      run: () => selectConversation(c.id),
    }));

    return [...nav, ...actions, ...personaItems, ...threadItems];
  }, [
    setView,
    newConversation,
    personas,
    activePersonaId,
    setActivePersona,
    conversations,
    selectConversation,
    pushToast,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        i.group.toLowerCase().includes(q) ||
        i.hint?.toLowerCase().includes(q),
    );
  }, [items, query]);

  useEffect(() => setIndex(0), [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setIndex((i) => Math.min(i + 1, filtered.length - 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setIndex((i) => Math.max(i - 1, 0));
      } else if (e.key === "Enter") {
        e.preventDefault();
        const item = filtered[index];
        if (item) {
          item.run();
          onClose();
        }
      } else if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, filtered, index, onClose]);

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-idx="${index}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [index]);

  if (!open) return null;

  const groups = filtered.reduce<Record<string, { item: Item; idx: number }[]>>((acc, item, idx) => {
    (acc[item.group] ??= []).push({ item, idx });
    return acc;
  }, {});

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center px-4 pt-[12vh]">
      <div className="absolute inset-0 bg-void/70 backdrop-blur-sm" onClick={onClose} />
      <div className="glass-strong hud-corners relative w-full max-w-[560px] animate-rise overflow-hidden rounded-2xl shadow-[0_40px_120px_-30px_rgba(0,0,0,0.9)]">
        <div className="flex items-center gap-3 border-b border-slate-400/10 px-4 py-3">
          <Search size={15} className="shrink-0 text-plasma/70" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command, thread, or persona…"
            className="flex-1 bg-transparent text-[13.5px] text-slate-100 placeholder:text-slate-600 focus:outline-none"
          />
          <span className="flex items-center gap-0.5 rounded border border-slate-400/15 px-1.5 py-0.5 font-mono text-[9px] text-slate-500">
            esc
          </span>
        </div>

        <div ref={listRef} className="max-h-[380px] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center py-10">
              <CommandIcon size={20} className="mb-2 text-slate-700" />
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-slate-600">no commands match</p>
            </div>
          ) : (
            Object.entries(groups).map(([group, entries]) => (
              <div key={group} className="mb-1">
                <div className="px-2 py-1.5 font-mono text-[9px] uppercase tracking-[0.2em] text-slate-600">
                  {group}
                </div>
                {entries.map(({ item, idx }) => (
                  <button
                    key={item.id}
                    data-idx={idx}
                    onMouseEnter={() => setIndex(idx)}
                    onClick={() => {
                      item.run();
                      onClose();
                    }}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition",
                      idx === index
                        ? "bg-plasma/[0.09] text-slate-100 shadow-[inset_0_0_0_1px_rgba(34,211,238,0.18)]"
                        : "text-slate-400 hover:bg-white/[0.03]",
                    )}
                  >
                    <span className={cn("shrink-0", idx === index ? "text-plasma" : "text-slate-600")}>
                      {item.icon}
                    </span>
                    <span className="flex-1 truncate text-[12.5px]">{item.label}</span>
                    {item.hint && (
                      <span className="shrink-0 font-mono text-[9.5px] uppercase tracking-wider text-slate-600">
                        {item.hint}
                      </span>
                    )}
                    {idx === index && <ArrowRight size={12} className="shrink-0 text-plasma" />}
                  </button>
                ))}
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-400/10 bg-black/25 px-4 py-2">
          <div className="flex items-center gap-3 font-mono text-[9px] uppercase tracking-wider text-slate-600">
            <span>↑↓ navigate</span>
            <span>↵ run</span>
            <span>esc close</span>
          </div>
          <span className="font-mono text-[9px] uppercase tracking-wider text-slate-600">
            {provider.kind === "demo" ? "simulator" : provider.model}
          </span>
        </div>
      </div>
    </div>
  );
}
