import { cn } from "../lib/cn";

interface CoreOrbProps {
  size?: number;
  state?: "idle" | "listening" | "thinking" | "speaking";
  className?: string;
}

/**
 * The ULTRON core — a layered orbital reactor built from pure SVG + CSS.
 * Every ring is a separate physical layer so the whole thing parallaxes
 * like a hologram rather than a flat illustration.
 */
export function CoreOrb({ size = 320, state = "idle", className }: CoreOrbProps) {
  const active = state === "thinking" || state === "speaking";
  const pulse = state === "listening";

  return (
    <div
      className={cn("relative select-none", className)}
      style={{ width: size, height: size }}
      aria-hidden
    >
      {/* Ambient bloom */}
      <div
        className={cn(
          "absolute inset-0 rounded-full blur-[60px] transition-opacity duration-700",
          active ? "opacity-90" : "opacity-60",
        )}
        style={{
          background:
            "radial-gradient(circle at 50% 50%, rgba(34,211,238,0.38), rgba(139,92,246,0.22) 42%, rgba(244,114,182,0.1) 62%, transparent 72%)",
        }}
      />

      {/* Orbiting halo gradient sweep */}
      <div
        className="absolute inset-[6%] rounded-full opacity-70"
        style={{
          background:
            "conic-gradient(from 0deg, transparent 0deg, rgba(34,211,238,0.55) 42deg, transparent 96deg, transparent 210deg, rgba(167,139,250,0.45) 268deg, transparent 330deg)",
          maskImage: "radial-gradient(circle, transparent 62%, #000 63%, #000 71%, transparent 72%)",
          WebkitMaskImage:
            "radial-gradient(circle, transparent 62%, #000 63%, #000 71%, transparent 72%)",
          animation: `orbit ${active ? 7 : 16}s linear infinite`,
        }}
      />

      <svg viewBox="0 0 320 320" width={size} height={size} className="absolute inset-0">
        <defs>
          <radialGradient id="orb-core" cx="42%" cy="36%" r="72%">
            <stop offset="0%" stopColor="#ecfeff" />
            <stop offset="26%" stopColor="#67e8f9" />
            <stop offset="62%" stopColor="#0891b2" />
            <stop offset="100%" stopColor="#0b1220" />
          </radialGradient>
          <radialGradient id="orb-glass" cx="34%" cy="28%" r="70%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
            <stop offset="34%" stopColor="#a5f3fc" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.55" />
          </radialGradient>
          <linearGradient id="ring-a" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0" />
            <stop offset="42%" stopColor="#67e8f9" stopOpacity="0.95" />
            <stop offset="70%" stopColor="#a78bfa" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#a78bfa" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="ring-b" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f472b6" stopOpacity="0" />
            <stop offset="50%" stopColor="#a78bfa" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
          </linearGradient>
          <filter id="orb-blur" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2.4" />
          </filter>
        </defs>

        {/* Outer tick ring */}
        <g
          style={{ transformOrigin: "160px 160px", animation: "orbit 64s linear infinite" }}
          opacity={0.5}
        >
          {Array.from({ length: 72 }).map((_, i) => {
            const major = i % 6 === 0;
            const angle = (i / 72) * Math.PI * 2;
            const r1 = major ? 146 : 148.5;
            const r2 = 151;
            return (
              <line
                key={i}
                x1={160 + Math.cos(angle) * r1}
                y1={160 + Math.sin(angle) * r1}
                x2={160 + Math.cos(angle) * r2}
                y2={160 + Math.sin(angle) * r2}
                stroke={major ? "#22d3ee" : "#475569"}
                strokeWidth={major ? 1.6 : 1}
                strokeOpacity={major ? 0.9 : 0.6}
              />
            );
          })}
        </g>

        {/* Elliptical orbit 1 */}
        <g style={{ transformOrigin: "160px 160px", animation: "orbit-rev 22s linear infinite" }}>
          <ellipse
            cx="160"
            cy="160"
            rx="136"
            ry="46"
            fill="none"
            stroke="url(#ring-a)"
            strokeWidth="1.4"
            transform="rotate(-24 160 160)"
          />
          <circle cx="160" cy="24" r="2.6" fill="#67e8f9" filter="url(#orb-blur)" />
          <circle cx="160" cy="24" r="1.7" fill="#ecfeff" />
        </g>

        {/* Elliptical orbit 2 */}
        <g style={{ transformOrigin: "160px 160px", animation: "orbit 28s linear infinite" }}>
          <ellipse
            cx="160"
            cy="160"
            rx="124"
            ry="64"
            fill="none"
            stroke="url(#ring-b)"
            strokeWidth="1.1"
            transform="rotate(38 160 160)"
            strokeDasharray="3 7"
            opacity="0.85"
          />
        </g>

        {/* Elliptical orbit 3 — wide */}
        <g style={{ transformOrigin: "160px 160px", animation: "orbit-rev 40s linear infinite" }}>
          <ellipse
            cx="160"
            cy="160"
            rx="128"
            ry="30"
            fill="none"
            stroke="#a78bfa"
            strokeOpacity="0.32"
            strokeWidth="0.9"
            transform="rotate(78 160 160)"
          />
        </g>

        {/* Mid containment ring */}
        <circle
          cx="160"
          cy="160"
          r="98"
          fill="none"
          stroke="#22d3ee"
          strokeOpacity="0.16"
          strokeWidth="1"
        />
        <circle
          cx="160"
          cy="160"
          r="92"
          fill="none"
          stroke="#22d3ee"
          strokeOpacity="0.4"
          strokeWidth="2.2"
          strokeDasharray="10 260"
          strokeLinecap="round"
          style={{
            transformOrigin: "160px 160px",
            animation: `orbit ${active ? 3.4 : 9}s linear infinite`,
          }}
        />
        <circle
          cx="160"
          cy="160"
          r="92"
          fill="none"
          stroke="#a78bfa"
          strokeOpacity="0.42"
          strokeWidth="2.2"
          strokeDasharray="8 260"
          strokeDashoffset="130"
          strokeLinecap="round"
          style={{
            transformOrigin: "160px 160px",
            animation: `orbit-rev ${active ? 4.6 : 12}s linear infinite`,
          }}
        />

        {/* Core sphere */}
        <g style={{ transformOrigin: "160px 160px", animation: "breathe 5.2s ease-in-out infinite" }}>
          <circle cx="160" cy="160" r="66" fill="#02060c" />
          <circle cx="160" cy="160" r="64" fill="url(#orb-core)" opacity="0.92" />
          <circle cx="160" cy="160" r="64" fill="url(#orb-glass)" />
          {/* Latitude wires */}
          {[18, 34, 50].map((off, i) => (
            <ellipse
              key={off}
              cx="160"
              cy="160"
              rx={Math.sqrt(Math.max(0, 64 * 64 - off * off))}
              ry={64 - off - 2}
              fill="none"
              stroke="#ecfeff"
              strokeOpacity={0.16 - i * 0.03}
              strokeWidth="0.8"
              transform={`rotate(${-16 + i * 8} 160 160)`}
            />
          ))}
          {/* Specular highlight */}
          <ellipse cx="138" cy="132" rx="22" ry="14" fill="#ffffff" opacity="0.32" transform="rotate(-28 138 132)" />
          <ellipse cx="128" cy="124" rx="8" ry="5" fill="#ffffff" opacity="0.7" transform="rotate(-28 128 124)" />
          {/* Aperture */}
          <circle cx="160" cy="160" r="13" fill="#04070d" opacity={0.55} />
          <circle cx="160" cy="160" r="13" fill="none" stroke="#67e8f9" strokeOpacity="0.5" strokeWidth="1" />
          <circle
            cx="160"
            cy="160"
            r={pulse ? 5 : 3.4}
            fill="#ecfeff"
            style={{ transition: "r 0.4s ease" }}
          >
            {active && (
              <animate attributeName="r" values="3.2;6.4;3.2" dur="1.8s" repeatCount="indefinite" />
            )}
          </circle>
        </g>

        {/* Crosshair brackets */}
        <g stroke="#67e8f9" strokeOpacity="0.5" strokeWidth="1.4" strokeLinecap="round">
          <path d="M160 16 v9 M160 295 v9 M16 160 h9 M295 160 h9" />
        </g>
      </svg>

      {/* Micro labels — HUD flourishes */}
      <div className="pointer-events-none absolute inset-0">
        <span className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1 font-mono text-[9px] tracking-[0.3em] text-plasma/45">
          N
        </span>
        <span className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1 font-mono text-[9px] tracking-[0.3em] text-plasma/45">
          S
        </span>
        <span className="absolute left-0 top-1/2 -translate-x-2.5 -translate-y-1/2 font-mono text-[9px] tracking-[0.3em] text-plasma/45">
          W
        </span>
        <span className="absolute right-0 top-1/2 translate-x-2 -translate-y-1/2 font-mono text-[9px] tracking-[0.3em] text-plasma/45">
          E
        </span>
      </div>
    </div>
  );
}
