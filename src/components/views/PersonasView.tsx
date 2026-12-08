import { useState } from "react";
import { Check, Lock, Pencil, Plus, Sparkles, Trash2, Users, X } from "lucide-react";
import { useUltron } from "../../lib/store";
import { cn } from "../../lib/cn";
import { Panel, PanelHeader, inputClass } from "../ui/primitives";
import type { Persona } from "../../lib/types";
import { ViewShell } from "./TelemetryView";

const ACCENTS = {
  plasma: { ring: "border-plasma/40", bg: "from-plasma/20 to-plasma/5", text: "text-plasma-soft", dot: "bg-plasma" },
  violet: { ring: "border-violet-core/40", bg: "from-violet-core/20 to-violet-core/5", text: "text-violet-core", dot: "bg-violet-core" },
  magenta: { ring: "border-magenta-core/40", bg: "from-magenta-core/20 to-magenta-core/5", text: "text-magenta-core", dot: "bg-magenta-core" },
  lime: { ring: "border-lime-core/40", bg: "from-lime-core/20 to-lime-core/5", text: "text-lime-core", dot: "bg-lime-core" },
  ember: { ring: "border-ember/40", bg: "from-ember/20 to-ember/5", text: "text-ember", dot: "bg-ember" },
} as const;

export function PersonasView() {
  const {
    personas,
    activePersonaId,
    setActivePersona,
    addPersona,
    updatePersona,
    deletePersona,
    pushToast,
    conversations,
    setView,
  } = useUltron();

  const [editing, setEditing] = useState<Persona | null>(null);
  const [creating, setCreating] = useState(false);

  return (
    <ViewShell
      title="Persona Forge"
      subtitle="Behavioural profiles"
      icon={<Users size={14} />}
      action={
        <button
          onClick={() => setCreating(true)}
          className="btn-plasma flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[12px]"
        >
          <Plus size={13} /> Forge persona
        </button>
      }
    >
      <div className="mb-4 flex items-center gap-2 rounded-xl border border-plasma/15 bg-plasma/[0.035] px-4 py-2.5">
        <Sparkles size={13} className="text-plasma" />
        <p className="text-[12px] text-slate-400">
          The active persona's system prompt is injected at the head of every request. Switching personas
          changes tone, reasoning style and constraints — the thread stays intact.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {personas.map((p) => {
          const accent = ACCENTS[p.accent] ?? ACCENTS.plasma;
          const active = p.id === activePersonaId;
          const threadCount = conversations.filter((c) => c.personaId === p.id).length;
          return (
            <Panel
              key={p.id}
              corner
              className={cn(
                "group relative overflow-hidden p-4 transition-all duration-300 hover:-translate-y-0.5",
                active ? cn("border", accent.ring, "shadow-[0_0_40px_-16px_rgba(34,211,238,0.5)]") : "hover:border-slate-400/20",
              )}
            >
              {active && (
                <div className="absolute right-3 top-3 flex items-center gap-1 rounded-full border border-plasma/30 bg-plasma/10 px-1.5 py-px font-mono text-[8px] uppercase tracking-[0.16em] text-plasma">
                  <span className="h-1 w-1 rounded-full bg-plasma" /> bound
                </div>
              )}

              <div
                className={cn(
                  "mb-3 flex h-11 w-11 items-center justify-center rounded-xl border bg-gradient-to-br",
                  accent.ring,
                  accent.bg,
                )}
              >
                <Sparkles size={17} className={accent.text} />
              </div>

              <div className="flex items-center gap-1.5">
                <h3 className="font-display text-[15px] font-semibold text-slate-100">{p.name}</h3>
                <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-slate-600">
                  {p.codename}
                </span>
                {p.builtIn && <Lock size={9} className="text-slate-700" />}
              </div>
              <p className="mt-1 min-h-[34px] text-[12px] leading-snug text-slate-500">{p.tagline}</p>

              <div className="mt-3 rounded-lg border border-slate-400/[0.07] bg-black/25 p-2.5">
                <div className="micro mb-1">system prompt</div>
                <p className="line-clamp-3 font-mono text-[10.5px] leading-relaxed text-slate-500">
                  {p.systemPrompt}
                </p>
              </div>

              <div className="mt-3 flex items-center justify-between">
                <span className="font-mono text-[9.5px] uppercase tracking-wider text-slate-600">
                  {threadCount} thread{threadCount === 1 ? "" : "s"}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setEditing(p)}
                    className="rounded-md p-1.5 text-slate-600 transition hover:bg-white/[0.06] hover:text-slate-200"
                    title="Edit"
                  >
                    <Pencil size={12} />
                  </button>
                  {!p.builtIn && (
                    <button
                      onClick={() => {
                        deletePersona(p.id);
                        pushToast({ title: "Persona dissolved", variant: "info" });
                      }}
                      className="rounded-md p-1.5 text-slate-600 transition hover:bg-rose-500/10 hover:text-rose-400"
                      title="Delete"
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setActivePersona(p.id);
                      pushToast({ title: `${p.name} bound`, description: "New turns use this persona", variant: "success" });
                    }}
                    disabled={active}
                    className={cn(
                      "ml-1 flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition",
                      active
                        ? "cursor-default border border-plasma/25 bg-plasma/[0.08] text-plasma"
                        : "btn-plasma",
                    )}
                  >
                    {active ? <><Check size={11} /> active</> : "Bind"}
                  </button>
                </div>
              </div>

              <button
                onClick={() => {
                  setActivePersona(p.id);
                  setView("console");
                }}
                className="pointer-events-none absolute inset-0"
                tabIndex={-1}
                aria-hidden
              />
            </Panel>
          );
        })}
      </div>

      <Panel className="mt-4">
        <PanelHeader title="How personas shape inference" icon={<Sparkles size={13} />} />
        <div className="grid gap-4 p-5 text-[12.5px] leading-relaxed text-slate-400 md:grid-cols-3">
          <div>
            <div className="micro-bright mb-1">prompt architecture</div>
            Requests are assembled as <span className="font-mono text-plasma-soft">[persona] + [global] + [history]</span>.
            The persona always wins conflicts with the global addendum.
          </div>
          <div>
            <div className="micro-bright mb-1">context budget</div>
            Each persona competes for the same context window. Long system prompts eat tokens on every
            single turn — keep them sharp.
          </div>
          <div>
            <div className="micro-bright mb-1">thread binding</div>
            A thread remembers the persona it started with. Rebinding mid-thread is allowed but you own
            the tonal drift.
          </div>
        </div>
      </Panel>

      {(editing || creating) && (
        <PersonaEditor
          persona={editing}
          onClose={() => {
            setEditing(null);
            setCreating(false);
          }}
          onSave={(draft) => {
            if (editing) {
              updatePersona(editing.id, draft);
              pushToast({ title: "Persona updated", description: draft.name, variant: "success" });
            } else {
              addPersona({
                name: draft.name ?? "Unnamed",
                codename: draft.codename ?? "NEW",
                tagline: draft.tagline ?? "",
                systemPrompt: draft.systemPrompt ?? "",
                accent: draft.accent ?? "plasma",
              });
              pushToast({ title: "Persona forged", description: draft.name, variant: "success" });
            }
            setEditing(null);
            setCreating(false);
          }}
        />
      )}
    </ViewShell>
  );
}

function PersonaEditor({
  persona,
  onClose,
  onSave,
}: {
  persona: Persona | null;
  onClose: () => void;
  onSave: (patch: Partial<Persona>) => void;
}) {
  const [name, setName] = useState(persona?.name ?? "");
  const [codename, setCodename] = useState(persona?.codename ?? "");
  const [tagline, setTagline] = useState(persona?.tagline ?? "");
  const [systemPrompt, setSystemPrompt] = useState(persona?.systemPrompt ?? "");
  const [accent, setAccent] = useState<Persona["accent"]>(persona?.accent ?? "plasma");

  const valid = name.trim().length > 0 && systemPrompt.trim().length > 10;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-void/80 backdrop-blur-md" onClick={onClose} />
      <div className="glass-strong hud-corners relative w-full max-w-[600px] animate-rise overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-400/10 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Sparkles size={14} className="text-plasma" />
            <h2 className="font-display text-[14px] font-semibold text-slate-100">
              {persona ? "Edit persona" : "Forge persona"}
            </h2>
          </div>
          <button onClick={onClose} className="rounded-md p-1 text-slate-500 hover:bg-white/5 hover:text-slate-200">
            <X size={15} />
          </button>
        </div>

        <div className="max-h-[70vh] space-y-4 overflow-y-auto p-5">
          <div className="grid grid-cols-[1fr_120px] gap-3">
            <label className="block">
              <span className="micro mb-1.5 block">name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Architect" className={inputClass} />
            </label>
            <label className="block">
              <span className="micro mb-1.5 block">codename</span>
              <input
                value={codename}
                onChange={(e) => setCodename(e.target.value.toUpperCase().slice(0, 8))}
                placeholder="ARCH"
                className={inputClass}
              />
            </label>
          </div>

          <label className="block">
            <span className="micro mb-1.5 block">tagline</span>
            <input value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="One line describing its role" className={inputClass} />
          </label>

          <label className="block">
            <span className="micro mb-1.5 flex items-center justify-between">
              <span>system prompt</span>
              <span className="normal-case tracking-normal text-slate-600">{systemPrompt.length} chars</span>
            </span>
            <textarea
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              rows={6}
              placeholder="You are…"
              className={cn(inputClass, "resize-y leading-relaxed")}
            />
          </label>

          <div>
            <span className="micro mb-1.5 block">accent</span>
            <div className="flex gap-2">
              {(Object.keys(ACCENTS) as (keyof typeof ACCENTS)[]).map((a) => (
                <button
                  key={a}
                  onClick={() => setAccent(a)}
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-lg border transition",
                    accent === a ? ACCENTS[a].ring : "border-slate-400/10",
                  )}
                >
                  <span className={cn("h-3 w-3 rounded-full", ACCENTS[a].dot)} />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-400/10 bg-black/20 px-5 py-3">
          <button onClick={onClose} className="btn-ghost rounded-lg px-3.5 py-1.5 text-[12.5px]">
            Cancel
          </button>
          <button
            disabled={!valid}
            onClick={() => onSave({ name, codename, tagline, systemPrompt, accent })}
            className={cn(
              "rounded-lg px-4 py-1.5 text-[12.5px] font-semibold transition",
              valid ? "btn-plasma" : "cursor-not-allowed border border-slate-400/10 text-slate-600",
            )}
          >
            {persona ? "Save changes" : "Forge"}
          </button>
        </div>
      </div>
    </div>
  );
}
