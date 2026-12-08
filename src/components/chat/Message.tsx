import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Copy,
  RotateCcw,
  Sparkles,
  User,
  Zap,
} from "lucide-react";
import type { ChatTurn, Persona } from "../../lib/types";
import { cn } from "../../lib/cn";
import { copyText, formatTime } from "../../lib/utils";
import { Markdown } from "../../lib/markdown";
import { StatusDot } from "../ui/primitives";

export function MessageRow({
  turn,
  persona,
  isStreaming,
  isLast,
  onRegenerate,
}: {
  turn: ChatTurn;
  persona: Persona;
  isStreaming: boolean;
  isLast: boolean;
  onRegenerate: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [metaOpen, setMetaOpen] = useState(false);
  const isUser = turn.role === "user";

  const onCopy = async () => {
    if (await copyText(turn.content)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <article className={cn("group/msg relative animate-rise", isUser ? "pl-0" : "pl-0")}>
      <div className={cn("flex gap-3.5", isUser && "flex-row-reverse")}>
        {/* Avatar */}
        <div className="relative mt-0.5 shrink-0">
          {isUser ? (
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-400/15 bg-white/[0.04]">
              <User size={14} className="text-slate-400" />
            </div>
          ) : (
            <div className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-plasma/30 bg-gradient-to-br from-plasma/20 to-violet-core/10 shadow-[0_0_16px_-4px_rgba(34,211,238,0.5)]">
              <Sparkles size={13} className="text-plasma-soft" />
              {isStreaming && (
                <span className="absolute inset-0 animate-ping-slow rounded-lg border border-plasma/50" />
              )}
            </div>
          )}
        </div>

        {/* Body */}
        <div className={cn("min-w-0 flex-1", isUser && "flex flex-col items-end")}>
          {/* Header */}
          <div className={cn("mb-1.5 flex items-center gap-2", isUser && "flex-row-reverse")}>
            <span className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-slate-400">
              {isUser ? "Operator" : persona.name}
            </span>
            {!isUser && (
              <span className="rounded border border-plasma/20 bg-plasma/[0.06] px-1 py-px font-mono text-[8.5px] uppercase tracking-[0.14em] text-plasma/70">
                {persona.codename}
              </span>
            )}
            <span className="font-mono text-[9.5px] text-slate-600">{formatTime(turn.ts)}</span>
            {turn.model && !isUser && (
              <span className="hidden font-mono text-[9.5px] text-slate-700 sm:inline">
                {turn.model}
              </span>
            )}
            {turn.error && (
              <span className="flex items-center gap-1 rounded border border-rose-400/25 bg-rose-500/10 px-1.5 py-px font-mono text-[9px] uppercase tracking-wider text-rose-300">
                <AlertTriangle size={9} /> fault
              </span>
            )}
            {turn.aborted && (
              <span className="rounded border border-ember/25 bg-ember/10 px-1.5 py-px font-mono text-[9px] uppercase tracking-wider text-ember">
                interrupted
              </span>
            )}
          </div>

          {/* Bubble */}
          <div
            className={cn(
              "relative max-w-full",
              isUser
                ? "rounded-2xl rounded-tr-md border border-slate-400/12 bg-gradient-to-br from-slate-700/25 to-slate-800/15 px-4 py-2.5"
                : "w-full rounded-2xl rounded-tl-md border border-slate-400/[0.08] bg-white/[0.018] px-4 py-3.5",
            )}
          >
            {!isUser && (
              <div className="pointer-events-none absolute -inset-px rounded-2xl bg-gradient-to-b from-plasma/[0.05] to-transparent opacity-0 transition-opacity duration-500 group-hover/msg:opacity-100" />
            )}

            {isUser ? (
              <p className="whitespace-pre-wrap break-words text-[14px] leading-relaxed text-slate-100">
                {turn.content}
              </p>
            ) : turn.content ? (
              <Markdown source={turn.content} />
            ) : (
              <ThinkingIndicator />
            )}

            {isStreaming && turn.content && (
              <span className="ml-0.5 inline-block h-[15px] w-[7px] translate-y-[2px] animate-blink rounded-[1px] bg-plasma shadow-[0_0_8px_rgba(34,211,238,0.9)]" />
            )}
          </div>

          {/* Actions */}
          <div
            className={cn(
              "mt-1.5 flex items-center gap-0.5 opacity-0 transition-opacity duration-200 group-hover/msg:opacity-100",
              isUser && "flex-row-reverse",
            )}
          >
            <ActionButton onClick={onCopy} label={copied ? "Copied" : "Copy"}>
              {copied ? <Check size={12} className="text-lime-core" /> : <Copy size={12} />}
            </ActionButton>
            {!isUser && isLast && !isStreaming && (
              <ActionButton onClick={onRegenerate} label="Regenerate">
                <RotateCcw size={12} />
              </ActionButton>
            )}
            {!isUser && (turn.tokens || turn.latencyMs) && (
              <button
                onClick={() => setMetaOpen((v) => !v)}
                className="flex items-center gap-1 rounded px-1.5 py-1 font-mono text-[9.5px] text-slate-600 transition hover:bg-white/5 hover:text-slate-300"
              >
                <Zap size={10} />
                {turn.tokens ?? 0} tok
                <ChevronDown size={9} className={cn("transition", metaOpen && "rotate-180")} />
              </button>
            )}
          </div>

          {metaOpen && (
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 rounded-lg border border-slate-400/10 bg-black/30 px-3 py-2 font-mono text-[10px] text-slate-500">
              <span>
                tokens <span className="text-plasma-soft">{turn.tokens ?? 0}</span>
              </span>
              <span>
                latency <span className="text-plasma-soft">{turn.latencyMs ?? 0}ms</span>
              </span>
              <span>
                chars <span className="text-plasma-soft">{turn.content.length}</span>
              </span>
              {turn.model && (
                <span>
                  model <span className="text-plasma-soft">{turn.model}</span>
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

function ActionButton({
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
      className="flex items-center gap-1 rounded px-1.5 py-1 font-mono text-[9.5px] uppercase tracking-wider text-slate-600 transition hover:bg-white/5 hover:text-slate-300"
    >
      {children}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

const THINK_PHASES = ["establishing link", "compiling context", "sampling tokens", "synthesising"];

export function ThinkingIndicator() {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setPhase((p) => (p + 1) % THINK_PHASES.length), 1400);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="flex items-center gap-3 py-0.5">
      <div className="flex items-end gap-[3px]">
        {[0, 1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className="equalizer-bar w-[2.5px] rounded-full bg-gradient-to-t from-plasma/40 to-plasma-soft"
            style={{ height: 14, animationDelay: `${i * 0.11}s` }}
          />
        ))}
      </div>
      <span className="font-mono text-[11px] text-plasma/70">
        {THINK_PHASES[phase]}
        <span className="animate-blink">_</span>
      </span>
      <StatusDot tone="live" />
    </div>
  );
}
