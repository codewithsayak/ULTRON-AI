import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowUp,
  AtSign,
  CornerDownLeft,
  Image as ImageIcon,
  Paperclip,
  Square,
  Wand2,
  Sparkles,
} from "lucide-react";
import { useUltron } from "../../lib/store";
import { cn } from "../../lib/cn";
import { estimateTokens } from "../../lib/utils";

const MAX_CHARS = 12000;

export function Composer({
  onSend,
  onStop,
}: {
  onSend: (text: string) => void;
  onStop: () => void;
}) {
  const { runtime, behavior, personas, activePersonaId } = useUltron();
  const [value, setValue] = useState("");
  const [focused, setFocused] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const persona = personas.find((p) => p.id === activePersonaId) ?? personas[0];
  const streaming = runtime.isStreaming;
  const tokens = estimateTokens(value);
  const canSend = value.trim().length > 0 && !streaming;

  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(el.scrollHeight, 224)}px`;
  }, [value]);

  useEffect(() => {
    const focus = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement?.tagName !== "TEXTAREA" && document.activeElement?.tagName !== "INPUT") {
        e.preventDefault();
        textareaRef.current?.focus();
      }
    };
    window.addEventListener("keydown", focus);
    return () => window.removeEventListener("keydown", focus);
  }, []);

  const submit = () => {
    if (!canSend) return;
    onSend(value);
    setValue("");
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
    if (e.key === "Escape" && streaming) {
      e.preventDefault();
      onStop();
    }
  };

  return (
    <div className="relative px-4 pb-4 pt-1 lg:px-8 lg:pb-6">
      {/* Fade so transcript doesn't hard-cut behind the composer */}
      <div className="pointer-events-none absolute inset-x-0 -top-16 h-16 bg-gradient-to-t from-void to-transparent" />

      <div className="mx-auto w-full max-w-[860px]">
        <div
          className={cn(
            "prompt-shell relative rounded-2xl",
            focused && "is-focused",
            streaming && "border-plasma/30",
          )}
        >
          {/* Streaming scan line across the top edge */}
          {streaming && (
            <div className="absolute inset-x-0 top-0 h-px overflow-hidden rounded-t-2xl">
              <div className="h-px w-1/3 animate-sweep bg-gradient-to-r from-transparent via-plasma to-transparent" />
            </div>
          )}

          {focused && (
            <div className="pointer-events-none absolute -inset-px rounded-2xl opacity-40">
              <div className="hud-corners absolute inset-0 opacity-70" />
            </div>
          )}

          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => setValue(e.target.value.slice(0, MAX_CHARS))}
            onKeyDown={onKeyDown}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder={
              streaming
                ? "ULTRON is generating — press Esc or the stop key to interrupt…"
                : `Direct ${persona.name} — ask anything, ⌘⏎ or Enter to transmit`
            }
            rows={1}
            aria-label="Message ULTRON"
            className="relative block max-h-56 w-full resize-none bg-transparent px-4 pb-1 pt-3.5 text-[14px] leading-relaxed text-slate-100 placeholder:text-slate-600 focus:outline-none"
          />

          {/* Toolbar */}
          <div className="flex items-center gap-1 px-2.5 pb-2.5 pt-1">
            <ToolChip icon={<Paperclip size={12} />} label="Attach" disabled />
            <ToolChip icon={<ImageIcon size={12} />} label="Vision" disabled />
            <ToolChip icon={<AtSign size={12} />} label="Context" disabled />
            <ToolChip icon={<Wand2 size={12} />} label="Enhance" disabled />

            <div className="flex-1" />

            <div className="mr-2 hidden items-center gap-2 font-mono text-[10px] text-slate-600 sm:flex">
              <span className="tabular-nums">
                {tokens} <span className="text-slate-700">tok</span>
              </span>
              <span className="text-slate-700">·</span>
              <span className="tabular-nums">
                {value.length}
                <span className="text-slate-700">/{MAX_CHARS}</span>
              </span>
            </div>

            {streaming ? (
              <button
                onClick={onStop}
                className="group flex h-8 items-center gap-2 rounded-lg border border-rose-400/25 bg-rose-500/[0.08] px-3 text-[12px] font-medium text-rose-300 transition hover:border-rose-400/40 hover:bg-rose-500/[0.14]"
              >
                <Square size={10} className="fill-current" />
                Stop
              </button>
            ) : (
              <button
                onClick={submit}
                disabled={!canSend}
                className={cn(
                  "flex h-8 items-center gap-1.5 rounded-lg px-3 text-[12px] font-semibold transition-all duration-200",
                  canSend
                    ? "btn-plasma"
                    : "cursor-not-allowed border border-slate-400/10 bg-white/[0.025] text-slate-600",
                )}
              >
                <Sparkles size={12} />
                Transmit
                <ArrowUp size={13} strokeWidth={2.6} className="hidden sm:block" />
              </button>
            )}
          </div>
        </div>

        <div className="mt-2 flex items-center justify-between px-1 font-mono text-[9.5px] uppercase tracking-[0.14em] text-slate-600">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <CornerDownLeft size={9} /> send
            </span>
            <span className="hidden sm:flex items-center gap-1">shift + enter — newline</span>
            <span className="hidden md:flex items-center gap-1">esc — interrupt</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span
              className={cn(
                "h-1 w-1 rounded-full",
                behavior.streamResponse ? "bg-lime-core" : "bg-slate-600",
              )}
            />
            {behavior.streamResponse ? "stream" : "batch"} · ctx {behavior.maxContextMessages}
          </div>
        </div>
      </div>
    </div>
  );
}

function ToolChip({
  icon,
  label,
  disabled,
}: {
  icon: React.ReactNode;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      title={disabled ? `${label} — attach in a future link` : label}
      className={cn(
        "flex h-7 items-center gap-1.5 rounded-md px-2 font-mono text-[10px] uppercase tracking-[0.12em] transition",
        disabled
          ? "cursor-not-allowed text-slate-700"
          : "text-slate-500 hover:bg-white/[0.05] hover:text-plasma-soft",
      )}
    >
      {icon}
      <span className="hidden md:inline">{label}</span>
    </button>
  );
}
