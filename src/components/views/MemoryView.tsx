import { useMemo, useState } from "react";
import {
  Brain,
  Download,
  MessageSquare,
  Pin,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { useUltron } from "../../lib/store";
import { cn } from "../../lib/cn";
import { EmptyState, Panel, PanelHeader, Stat } from "../ui/primitives";
import { bytes, download, relativeTime, stripMarkdown, titleFrom } from "../../lib/utils";
import { ViewShell } from "./TelemetryView";

export function MemoryView() {
  const {
    conversations,
    activeId,
    selectConversation,
    deleteConversation,
    togglePin,
    clearAllConversations,
    pushToast,
    personas,
  } = useUltron();
  const [query, setQuery] = useState("");
  const [personaFilter, setPersonaFilter] = useState<string>("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...conversations]
      .filter((c) => (personaFilter === "all" ? true : c.personaId === personaFilter))
      .filter((c) =>
        q
          ? c.title.toLowerCase().includes(q) ||
            c.messages.some((m) => m.content.toLowerCase().includes(q))
          : true,
      )
      .sort((a, b) => {
        if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
        return b.updatedAt - a.updatedAt;
      });
  }, [conversations, query, personaFilter]);

  const totalMessages = conversations.reduce((n, c) => n + c.messages.length, 0);
  const totalTokens = conversations.reduce(
    (n, c) => n + c.messages.reduce((t, m) => t + (m.tokens ?? 0), 0),
    0,
  );
  const footprint = bytes(JSON.stringify(conversations).length);

  const exportAll = () => {
    download(
      `ultron-memory-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify({ exportedAt: Date.now(), conversations }, null, 2),
      "application/json",
    );
    pushToast({ title: "Memory exported", description: `${conversations.length} threads`, variant: "success" });
  };

  const exportMarkdown = () => {
    const md = conversations
      .map((c) => {
        const lines = c.messages.map((m) => {
          const who = m.role === "user" ? "**Operator**" : "**ULTRON**";
          return `${who}\n\n${m.content}`;
        });
        return `# ${c.title}\n\n_${new Date(c.createdAt).toISOString()}_\n\n${lines.join("\n\n---\n\n")}`;
      })
      .join("\n\n\n");
    download(`ultron-memory-${new Date().toISOString().slice(0, 10)}.md`, md, "text/markdown");
    pushToast({ title: "Markdown export", description: "Archive written", variant: "success" });
  };

  return (
    <ViewShell
      title="Memory Vault"
      subtitle="Persistent conversation archive"
      icon={<Brain size={14} />}
      action={
        <div className="flex gap-2">
          <button onClick={exportMarkdown} className="btn-ghost flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px]">
            <Download size={12} /> Markdown
          </button>
          <button onClick={exportAll} className="btn-ghost flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px]">
            <Download size={12} /> JSON
          </button>
        </div>
      }
    >
      <div className="grid gap-4 lg:grid-cols-12">
        <Panel className="lg:col-span-12">
          <div className="grid grid-cols-2 divide-x divide-slate-400/[0.07] md:grid-cols-4">
            <div className="px-5 py-4"><Stat label="threads" value={conversations.length} /></div>
            <div className="px-5 py-4"><Stat label="messages" value={totalMessages} tone="violet" /></div>
            <div className="px-5 py-4"><Stat label="tokens tracked" value={totalTokens} tone="lime" /></div>
            <div className="px-5 py-4"><Stat label="footprint" value={footprint} tone="magenta" /></div>
          </div>
        </Panel>

        <Panel className="lg:col-span-12">
          <PanelHeader
            title="Archive"
            meta={`${filtered.length} / ${conversations.length}`}
            icon={<Sparkles size={13} />}
            action={
              <div className="flex items-center gap-2">
                <select
                  value={personaFilter}
                  onChange={(e) => setPersonaFilter(e.target.value)}
                  className="rounded-md border border-slate-400/12 bg-black/40 px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-slate-400 outline-none"
                >
                  <option value="all">all personas</option>
                  {personas.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.codename}
                    </option>
                  ))}
                </select>
                {conversations.length > 0 && (
                  <button
                    onClick={() => {
                      if (confirm("Purge the entire memory vault? This cannot be undone.")) {
                        clearAllConversations();
                        pushToast({ title: "Vault purged", variant: "info" });
                      }
                    }}
                    className="flex items-center gap-1.5 rounded-md border border-rose-400/20 bg-rose-500/[0.06] px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-rose-300/90 transition hover:bg-rose-500/[0.12]"
                  >
                    <Trash2 size={11} /> purge
                  </button>
                )}
              </div>
            }
          />

          <div className="border-b border-slate-400/[0.07] px-4 py-2.5">
            <div className="relative">
              <Search size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-600" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search titles and message bodies…"
                className="w-full rounded-lg border border-slate-400/10 bg-black/30 py-2 pl-9 pr-3 text-[12.5px] text-slate-200 placeholder:text-slate-600 outline-none transition focus:border-plasma/35"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={<MessageSquare size={20} />}
              title={query ? "No matching threads" : "The vault is empty"}
              body={
                query
                  ? "Try a different term, or clear the search to see the whole archive."
                  : "Every conversation you start is persisted locally and surface here, ready to resume."
              }
            />
          ) : (
            <ul className="divide-y divide-slate-400/[0.05]">
              {filtered.map((c) => {
                const persona = personas.find((p) => p.id === c.personaId);
                const last = c.messages[c.messages.length - 1];
                return (
                  <li
                    key={c.id}
                    className={cn(
                      "group flex items-start gap-3 px-4 py-3.5 transition hover:bg-white/[0.02]",
                      activeId === c.id && "bg-plasma/[0.035]",
                    )}
                  >
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-400/10 bg-white/[0.025]">
                      <MessageSquare size={13} className="text-slate-500" />
                    </div>
                    <button onClick={() => selectConversation(c.id)} className="min-w-0 flex-1 text-left">
                      <div className="flex items-center gap-2">
                        {c.pinned && <Pin size={10} className="text-plasma/70" />}
                        <span className="truncate text-[13px] font-medium text-slate-200">
                          {titleFrom(c.title, 70)}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-[11.5px] text-slate-500">
                        {last ? stripMarkdown(last.content).slice(0, 140) : "no messages"}
                      </p>
                      <div className="mt-1 flex items-center gap-2 font-mono text-[9px] uppercase tracking-wider text-slate-600">
                        <span>{c.messages.length} msg</span>
                        <span className="text-slate-700">·</span>
                        <span>{persona?.codename ?? "core"}</span>
                        <span className="text-slate-700">·</span>
                        <span>{relativeTime(c.updatedAt)}</span>
                      </div>
                    </button>
                    <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
                      <IconAction label={c.pinned ? "Unpin" : "Pin"} onClick={() => togglePin(c.id)}>
                        <Pin size={12} className={c.pinned ? "text-plasma" : undefined} />
                      </IconAction>
                      <IconAction label="Delete" onClick={() => deleteConversation(c.id)} danger>
                        <Trash2 size={12} />
                      </IconAction>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel className="lg:col-span-12">
          <div className="flex items-center gap-3 px-5 py-4 text-[12px] text-slate-500">
            <Upload size={13} className="text-slate-600" />
            <span>
              Imports from other clients are on the roadmap. Export is lossless — every turn, token count
              and timestamp is preserved.
            </span>
          </div>
        </Panel>
      </div>
    </ViewShell>
  );
}

function IconAction({
  children,
  label,
  onClick,
  danger,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      title={label}
      className={cn(
        "rounded-md p-1.5 transition hover:bg-white/[0.06]",
        danger ? "text-slate-600 hover:text-rose-400" : "text-slate-600 hover:text-plasma-soft",
      )}
    >
      {children}
    </button>
  );
}
