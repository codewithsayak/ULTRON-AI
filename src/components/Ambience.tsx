import { useEffect, useRef } from "react";
import { useUltron } from "../lib/store";

/**
 * Full-screen atmospheric backdrop: perspective grid, drifting particles,
 * aurora blooms and a slow scan sweep. Canvas particles are capped and
 * paused when the tab is hidden so it stays cheap.
 */
export function Ambience() {
  const { appearance } = useUltron();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!appearance.ambience) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let width = 0;
    let height = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    type Particle = {
      x: number;
      y: number;
      z: number;
      vx: number;
      vy: number;
      r: number;
      hue: number;
    };
    let particles: Particle[] = [];

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(90, Math.round((width * height) / 26000));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        z: Math.random() * 0.8 + 0.2,
        vx: (Math.random() - 0.5) * 0.14,
        vy: (Math.random() - 0.5) * 0.14,
        r: Math.random() * 1.5 + 0.35,
        hue: Math.random() > 0.72 ? 268 : 188,
      }));
    };

    resize();
    window.addEventListener("resize", resize);

    let last = 0;
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      if (t - last < 1000 / 36) return; // ~36fps ceiling for battery
      last = t;

      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.x += p.vx * p.z * 2.2;
        p.y += p.vy * p.z * 2.2;
        if (p.x < -8) p.x = width + 8;
        if (p.x > width + 8) p.x = -8;
        if (p.y < -8) p.y = height + 8;
        if (p.y > height + 8) p.y = -8;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * p.z, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.hue}, 90%, 78%, ${0.14 + p.z * 0.3})`;
        ctx.fill();
      }

      // Constellations — short links between near neighbours.
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const a = particles[i];
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 15000) {
            const alpha = (1 - d2 / 15000) * 0.13;
            ctx.strokeStyle = `hsla(190, 95%, 75%, ${alpha})`;
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }
    };

    if (!reduce) raf = requestAnimationFrame(frame);

    const onVisibility = () => {
      if (document.hidden) cancelAnimationFrame(raf);
      else if (!reduce) raf = requestAnimationFrame(frame);
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [appearance.ambience]);

  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-void">
      {/* Perspective floor */}
      <div
        className="absolute inset-x-0 bottom-0 h-[46vh] opacity-[0.5]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(34,211,238,0.16) 1px, transparent 1px), linear-gradient(90deg, rgba(34,211,238,0.16) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
          transform: "perspective(420px) rotateX(62deg) scale(2.2)",
          transformOrigin: "bottom center",
          maskImage: "linear-gradient(to top, #000, transparent 82%)",
          WebkitMaskImage: "linear-gradient(to top, #000, transparent 82%)",
        }}
      />

      {/* Top horizon grid */}
      <div className="absolute inset-0 backdrop-grid opacity-70" />

      {/* Aurora blooms */}
      <div
        className="absolute -left-[18%] -top-[22%] h-[62vh] w-[62vw] rounded-full blur-[120px]"
        style={{ background: "radial-gradient(circle, rgba(34,211,238,0.16), transparent 68%)" }}
      />
      <div
        className="absolute -right-[16%] top-[6%] h-[54vh] w-[48vw] rounded-full blur-[130px]"
        style={{ background: "radial-gradient(circle, rgba(167,139,250,0.15), transparent 68%)" }}
      />
      <div
        className="absolute -bottom-[26%] left-[26%] h-[52vh] w-[52vw] rounded-full blur-[140px]"
        style={{ background: "radial-gradient(circle, rgba(244,114,182,0.09), transparent 68%)" }}
      />

      {appearance.ambience && (
        <canvas ref={canvasRef} className="absolute inset-0 opacity-80" />
      )}

      {/* Slow scan sweep */}
      <div className="absolute inset-0 overflow-hidden">
        <div
          className="absolute inset-x-0 h-[30vh] animate-scan"
          style={{
            background:
              "linear-gradient(180deg, transparent, rgba(34,211,238,0.045) 45%, rgba(34,211,238,0.075) 50%, rgba(34,211,238,0.045) 55%, transparent)",
          }}
        />
      </div>

      {appearance.scanlines && <div className="scanlines absolute inset-0" />}
      <div className="noise absolute inset-0" />
      <div className="vignette absolute inset-0" />
    </div>
  );
}
