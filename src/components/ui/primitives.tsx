import { cn } from "../../lib/cn";
import type { ReactNode } from "react";

/* ------------------------------ Panel ------------------------------ */

export function Panel({
  children,
  className,
  corner = true,
  glow = false,
}: {
  children: ReactNode;
  className?: string;
  corner?: boolean;
  glow?: boolean;
}) {
  return (
    <div
      className={cn(
        "glass relative rounded-2xl",
        corner && "hud-corners",
        glow && "glow-plasma-sm",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function PanelHeader({
  title,
  meta,
  action,
  icon,
}: {
  title: string;
  meta?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-400/[0.08] px-5 py-3.5">
      <div className="flex min-w-0 items-center gap-2.5">
        {icon && <span className="text-plasma/70">{icon}</span>}
        <h2 className="truncate font-display text-[13px] font-semibold tracking-wide text-slate-200">
          {title}
        </h2>
        {meta && <span className="micro shrink-0">{meta}</span>}
      </div>
      {action}
    </div>
  );
}

/* ------------------------------ Stat ------------------------------ */

export function Stat({
  label,
  value,
  unit,
  hint,
  tone = "plasma",
  className,
}: {
  label: string;
  value: string | number;
  unit?: string;
  hint?: string;
  tone?: "plasma" | "violet" | "lime" | "magenta" | "slate";
  className?: string;
}) {
  const tones = {
    plasma: "text-plasma-soft",
    violet: "text-violet-core",
    lime: "text-lime-core",
    magenta: "text-magenta-core",
    slate: "text-slate-300",
  } as const;

  return (
    <div className={cn("min-w-0", className)}>
      <div className="micro mb-1 truncate">{label}</div>
      <div className="flex items-baseline gap-1">
        <span className={cn("font-display text-[19px] font-semibold tabular-nums tracking-tight", tones[tone])}>
          {value}
        </span>
        {unit && <span className="font-mono text-[10px] text-slate-500">{unit}</span>}
      </div>
      {hint && <div className="mt-0.5 truncate font-mono text-[10px] text-slate-600">{hint}</div>}
    </div>
  );
}

/* ------------------------------ Meter ------------------------------ */

export function Meter({
  value,
  max = 100,
  tone = "plasma",
  className,
  height = 3,
}: {
  value: number;
  max?: number;
  tone?: "plasma" | "violet" | "lime" | "magenta";
  className?: string;
  height?: number;
}) {
  const pct = Math.max(0, Math.min(100, (value / (max || 1)) * 100));
  const gradients = {
    plasma: "from-plasma to-violet-core",
    violet: "from-violet-core to-magenta-core",
    lime: "from-lime-core to-plasma",
    magenta: "from-magenta-core to-violet-core",
  } as const;
  return (
    <div
      className={cn("w-full overflow-hidden rounded-full bg-white/[0.06]", className)}
      style={{ height }}
    >
      <div
        className={cn("h-full rounded-full bg-gradient-to-r transition-all duration-500", gradients[tone])}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/* ------------------------------ Spark ------------------------------ */

export function Sparkline({
  data,
  className,
  tone = "#22d3ee",
  height = 34,
}: {
  data: number[];
  className?: string;
  tone?: string;
  height?: number;
}) {
  if (!data.length) {
    return (
      <div className={cn("flex items-center justify-center", className)} style={{ height }}>
        <span className="micro opacity-60">no signal</span>
      </div>
    );
  }
  const w = 100;
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const range = max - min || 1;
  const pts = data.map((v, i) => {
    const x = (i / Math.max(1, data.length - 1)) * w;
    const y = height - ((v - min) / range) * (height - 6) - 3;
    return [x, y] as const;
  });
  const line = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
  const area = `${line} L${w},${height} L0,${height} Z`;
  const id = `spark-${tone.replace(/[^a-z0-9]/gi, "")}`;

  return (
    <svg
      viewBox={`0 0 ${w} ${height}`}
      preserveAspectRatio="none"
      className={cn("w-full", className)}
      style={{ height }}
      aria-hidden
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={tone} stopOpacity="0.35" />
          <stop offset="100%" stopColor={tone} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={tone} strokeWidth="1.3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/* ------------------------------ Toggle ------------------------------ */

export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="group flex w-full items-center justify-between gap-4 rounded-xl px-3 py-3 text-left transition hover:bg-white/[0.025]"
    >
      <span className="min-w-0">
        <span className="block text-[13.5px] text-slate-200">{label}</span>
        {description && (
          <span className="mt-0.5 block text-[12px] leading-snug text-slate-500">{description}</span>
        )}
      </span>
      <span
        className={cn(
          "relative h-[22px] w-[38px] shrink-0 rounded-full border transition-colors duration-300",
          checked
            ? "border-plasma/50 bg-plasma/25"
            : "border-slate-500/25 bg-white/[0.04]",
        )}
      >
        <span
          className={cn(
            "absolute top-1/2 h-[15px] w-[15px] -translate-y-1/2 rounded-full transition-all duration-300",
            checked
              ? "left-[19px] bg-plasma shadow-[0_0_10px_rgba(34,211,238,0.8)]"
              : "left-[3px] bg-slate-400",
          )}
        />
      </span>
    </button>
  );
}

/* ------------------------------ Segmented ------------------------------ */

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  size = "sm",
}: {
  options: { value: T; label: string; icon?: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  size?: "sm" | "md";
}) {
  return (
    <div className="inline-flex rounded-lg border border-slate-400/12 bg-black/30 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "flex items-center gap-1.5 rounded-[6px] font-medium transition-all duration-200",
            size === "sm" ? "px-2.5 py-1 text-[11px]" : "px-3 py-1.5 text-[12.5px]",
            value === o.value
              ? "bg-plasma/12 text-plasma-soft shadow-[inset_0_0_0_1px_rgba(34,211,238,0.2)]"
              : "text-slate-500 hover:text-slate-300",
          )}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------ Badge ------------------------------ */

export function StatusDot({
  tone = "live",
  className,
}: {
  tone?: "live" | "idle" | "warn" | "off";
  className?: string;
}) {
  const colors = {
    live: "bg-lime-core",
    idle: "bg-plasma",
    warn: "bg-ember",
    off: "bg-slate-600",
  } as const;
  return (
    <span className={cn("relative inline-flex h-1.5 w-1.5 shrink-0", className)}>
      {tone === "live" && (
        <span className={cn("absolute inset-0 rounded-full animate-ping-slow", colors[tone])} />
      )}
      <span className={cn("relative inline-flex h-1.5 w-1.5 rounded-full", colors[tone])} />
    </span>
  );
}

/* ------------------------------ Field ------------------------------ */

export function Field({
  label,
  hint,
  children,
  htmlFor,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  htmlFor?: string;
}) {
  return (
    <label htmlFor={htmlFor} className="block">
      <span className="micro mb-1.5 flex items-center justify-between">
        <span>{label}</span>
        {hint && <span className="normal-case tracking-normal text-slate-600">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

export const inputClass =
  "w-full rounded-lg border border-slate-400/12 bg-black/35 px-3 py-2 font-mono text-[12.5px] text-slate-200 placeholder:text-slate-600 outline-none transition focus:border-plasma/45 focus:bg-plasma/[0.02] focus:shadow-[0_0_0_3px_rgba(34,211,238,0.08)]";

/* ------------------------------ Slider ------------------------------ */

export function Slider({
  value,
  onChange,
  min = 0,
  max = 1,
  step = 0.05,
  format,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  format?: (v: number) => string;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="flex items-center gap-3">
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1 w-full cursor-pointer appearance-none rounded-full outline-none [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-plasma [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(34,211,238,0.9)] [&::-moz-range-thumb]:h-3 [&::-moz-range-thumb]:w-3 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-plasma"
        style={{
          background: `linear-gradient(90deg, #22d3ee ${pct}%, rgba(148,163,184,0.16) ${pct}%)`,
        }}
      />
      <span className="w-11 shrink-0 text-right font-mono text-[11px] tabular-nums text-plasma-soft">
        {format ? format(value) : value}
      </span>
    </div>
  );
}

/* ------------------------------ Empty ------------------------------ */

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-plasma/20 bg-plasma/[0.05] text-plasma/70">
        {icon}
      </div>
      <h3 className="font-display text-[14px] font-semibold text-slate-200">{title}</h3>
      <p className="mt-1.5 max-w-[320px] text-[12.5px] leading-relaxed text-slate-500">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
