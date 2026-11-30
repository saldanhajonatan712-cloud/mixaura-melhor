import { useEffect, useRef } from 'react';
import type { AudioEngine } from '../audio/engine';

// Mouth position inside the header artwork (fractions of width/height).
const MOUTH = { x: 0.705, y: 0.47 };

type P = { x: number; y: number; vx: number; vy: number; age: number; life: number; ember: boolean };

/** Living fire jet: particles are born inside the dragon's mouth and expelled forward, pulsing in breath cycles. */
export function DragonFire({ engine, intensity = 1 }: { engine: AudioEngine | null; intensity?: number }) {
  const level = useRef(intensity);
  level.current = intensity;
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current!;
    const g = cv.getContext('2d')!;
    const ps: P[] = [];
    const buf = engine ? new Uint8Array(engine.outAnalyser.fftSize) : null;
    let raf = 0, last = performance.now(), energy = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (document.hidden) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const W = cv.clientWidth, H = cv.clientHeight;
      const dpr = Math.min(devicePixelRatio, 1.5);
      if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      if (engine && buf) {
        engine.outAnalyser.getByteTimeDomainData(buf);
        let s = 0; for (let i = 0; i < buf.length; i += 8) { const v = (buf[i] - 128) / 128; s += v * v; }
        energy = energy * 0.8 + Math.min(1, Math.sqrt(s / (buf.length / 8)) * 5) * 0.2;
      }
      const t = now / 1000;
      const breath = (0.55 + 0.45 * Math.pow(Math.sin(t * 0.9) * 0.5 + 0.5, 2) + energy * 0.5) * level.current;
      const mx = MOUTH.x * W, my = MOUTH.y * H;
      const n = Math.floor(breath * 260 * dt * (W / 1000) + Math.random());
      for (let i = 0; i < n; i++) {
        const ember = Math.random() < 0.1;
        const a = (Math.random() - 0.5) * 0.35 + 0.08;
        const sp = H * (ember ? 0.9 + Math.random() : 1.6 + Math.random() * 1.2);
        ps.push({ x: mx + Math.random() * 4, y: my + (Math.random() - 0.5) * H * 0.03, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, age: 0, life: ember ? 1.4 : 0.5 + Math.random() * 0.4, ember });
      }
      g.globalCompositeOperation = 'lighter';
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i];
        p.age += dt;
        const k = p.age / p.life;
        if (k >= 1 || p.x > W) { ps.splice(i, 1); continue; }
        p.vx *= 1 - 1.1 * dt; p.vy += (p.ember ? -0.1 : -0.25) * H * dt; p.vy += (Math.random() - 0.5) * H * 2 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.ember) {
          g.fillStyle = `rgba(255,${180 - k * 80},60,${1 - k})`;
          g.fillRect(p.x, p.y, 1.6, 1.6);
          continue;
        }
        const r = H * (0.01 + Math.pow(k, 0.7) * 0.12);
        const gg = k < 0.15 ? 240 : 240 - (k - 0.15) * 220;
        const grad = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        grad.addColorStop(0, `rgba(255,${gg},${k < 0.1 ? 180 : 40},${0.35 * (1 - k) * (k < 0.06 ? k / 0.06 : 1)})`);
        grad.addColorStop(1, 'rgba(255,60,0,0)');
        g.fillStyle = grad;
        g.beginPath(); g.arc(p.x, p.y, r, 0, Math.PI * 2); g.fill();
      }
      // glow inside the mouth and on the head
      const glow = g.createRadialGradient(mx, my, 0, mx, my, H * 0.35);
      glow.addColorStop(0, `rgba(255,200,80,${0.35 * breath})`);
      glow.addColorStop(1, 'rgba(255,80,0,0)');
      g.fillStyle = glow;
      g.fillRect(mx - H * 0.4, my - H * 0.4, H * 0.8, H * 0.8);
      g.globalCompositeOperation = 'source-over';
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [engine]);

  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" />;
}
