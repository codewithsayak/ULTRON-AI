import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useUltron } from "../lib/store";
import { cn } from "../lib/cn";

export function Toasts() {
  const { toasts, dismissToast } = useUltron();

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[90] flex w-full max-w-[340px] flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            "pointer-events-auto flex animate-rise items-start gap-3 rounded-xl border px-3.5 py-3 backdrop-blur-2xl",
            t.variant === "success" && "border-lime-core/25 bg-lime-core/[0.06]",
            t.variant === "error" && "border-rose-400/25 bg-rose-500/[0.07]",
            t.variant === "info" && "border-plasma/25 bg-plasma/[0.06]",
          )}
        >
          <span
            className={cn(
              "mt-0.5 shrink-0",
              t.variant === "success" && "text-lime-core",
              t.variant === "error" && "text-rose-400",
              t.variant === "info" && "text-plasma",
            )}
          >
            {t.variant === "success" ? (
              <CheckCircle2 size={14} />
            ) : t.variant === "error" ? (
              <AlertTriangle size={14} />
            ) : (
              <Info size={14} />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[12.5px] font-medium text-slate-100">{t.title}</div>
            {t.description && (
              <div className="mt-0.5 text-[11.5px] leading-snug text-slate-400">{t.description}</div>
            )}
          </div>
          <button
            onClick={() => dismissToast(t.id)}
            className="shrink-0 rounded p-0.5 text-slate-600 transition hover:text-slate-300"
          >
            <X size={12} />
          </button>
        </div>
      ))}
    </div>
  );
}
