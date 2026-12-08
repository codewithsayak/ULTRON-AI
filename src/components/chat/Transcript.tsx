import { useEffect, useRef } from "react";
import { ArrowUp } from "lucide-react";
import { useUltron } from "../../lib/store";
import { MessageRow } from "./Message";

export function Transcript() {
  const { conversations, activeId, personas, activePersonaId, runtime, regenerate } = useUltron();
  const conv = conversations.find((c) => c.id === activeId);
  const persona = personas.find((p) => p.id === (conv?.personaId ?? activePersonaId)) ?? personas[0];

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const pinnedRef = useRef(true);

  // Track whether the user is at the bottom so we don't yank them mid-read.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onScroll = () => {
      const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
      pinnedRef.current = distance < 120;
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  const lastContent = conv?.messages[conv.messages.length - 1]?.content;

  useEffect(() => {
    if (!pinnedRef.current) return;
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: runtime.isStreaming ? "auto" : "smooth" });
  }, [lastContent, runtime.isStreaming, activeId, conv?.messages.length]);

  if (!conv || conv.messages.length === 0) return null;

  return (
    <div className="relative flex-1 overflow-hidden">
      <div
        ref={scrollRef}
        className="mask-fade-b h-full overflow-y-auto px-4 pb-2 pt-6 lg:px-8"
      >
        <div className="mx-auto max-w-[860px] space-y-6 pb-8">
          {conv.messages.map((turn, i) => (
            <MessageRow
              key={turn.id}
              turn={turn}
              persona={persona}
              isStreaming={runtime.isStreaming && turn.id === runtime.streamingTurnId}
              isLast={i === conv.messages.length - 1}
              onRegenerate={regenerate}
            />
          ))}
          <ConversationFooter />
        </div>
      </div>

      <button
        onClick={() => {
          const el = scrollRef.current;
          el?.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
        }}
        className="absolute bottom-3 right-6 flex h-8 w-8 items-center justify-center rounded-full border border-slate-400/15 bg-carbon/80 text-slate-400 opacity-0 backdrop-blur transition hover:border-plasma/35 hover:text-plasma-soft"
        style={{ opacity: undefined }}
        aria-label="Jump to latest"
      >
        <ArrowUp size={13} />
      </button>
    </div>
  );
}

function ConversationFooter() {
  return (
    <div className="flex items-center gap-3 pt-2">
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-slate-400/15 to-transparent" />
      <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-slate-700">
        end of transmission
      </span>
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-slate-400/15 to-transparent" />
    </div>
  );
}
