import { useEffect, useRef } from 'react';
import type { AudioEngine } from '../audio/engine';

const FMIN = 20;
const FMAX = 20000;
const BANDS = 140;
const LABELS = [50, 100, 250, 500, 1000, 2500, 5000, 10000, 20000];
const NODES = [80, 280, 1800, 4500, 7500, 12000];

type Ember = { x: number; y: number; vx: number; vy: number; life: number };

export function Spectrum({ engine, version }: { engine: AudioEngine | null; version: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const eqCurve = useRef<Float32Array | null>(null);
  const curveFreqs = useRef(new Float32Array(200).map((_, i) => FMIN * Math.pow(FMAX / FMIN, i / 199)));

  // Recompute the EQ curve only when parameters change.
  useEffect(() => {
    if (!engine) return;
    const id = setTimeout(() => { eqCurve.current = engine.getEqResponse(curveFreqs.current); }, 60);
    return () => clearTimeout(id);
  }, [engine, version]);

  useEffect(() => {
    const cv = canvas.current!;
    const g = cv.getContext('2d')!;
    let raf = 0;
    const embers: Ember[] = [];
    const freq = engine ? new Uint8Array(engine.outAnalyser.frequencyBinCount) : null;
    const wave = engine ? new Uint8Array(engine.outAnalyser.fftSize) : null;
    const smooth = new Float32Array(BANDS);

    const draw = () => {
      raf = requestAnimationFrame(draw);
      const dpr = Math.min(window.devicePixelRatio, 2);
      const W = cv.clientWidth, H = cv.clientHeight;
      if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      const xOf = (f: number) => (Math.log(f / FMIN) / Math.log(FMAX / FMIN)) * W;
      const yOfDb = (db: number) => H / 2 - (db / 15) * (H / 2 - 12);

      g.strokeStyle = 'rgba(255,170,60,0.08)';
      g.lineWidth = 1;
      for (const db of [-12, -6, 0, 6, 12]) { g.beginPath(); g.moveTo(0, yOfDb(db)); g.lineTo(W, yOfDb(db)); g.stroke(); }
      g.fillStyle = 'rgba(255,210,140,0.55)';
      g.font = '10px "JetBrains Mono", monospace';
      for (const f of LABELS) {
        const x = xOf(f);
        g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke();
        g.fillText(f >= 1000 ? `${f / 1000}k` : `${f}`, x + 3, H - 4);
      }

      if (engine && freq && wave) {
        engine.outAnalyser.getByteFrequencyData(freq);
        const nyq = engine.ctx.sampleRate / 2;
        const bw = W / BANDS;
        for (let b = 0; b < BANDS; b++) {
          const f0 = FMIN * Math.pow(FMAX / FMIN, b / BANDS);
          const f1 = FMIN * Math.pow(FMAX / FMIN, (b + 1) / BANDS);
          const i0 = Math.floor((f0 / nyq) * freq.length);
          const i1 = Math.max(i0 + 1, Math.floor((f1 / nyq) * freq.length));
          let m = 0;
          for (let i = i0; i < i1 && i < freq.length; i++) m = Math.max(m, freq[i]);
          smooth[b] = Math.max(m / 255, smooth[b] * 0.9);
          const h = smooth[b] * (H - 16);
          const x = b * bw;
          const grad = g.createLinearGradient(0, H, 0, H - h);
          grad.addColorStop(0, 'rgba(255,60,0,0.9)');
          grad.addColorStop(0.6, 'rgba(255,150,20,0.9)');
          grad.addColorStop(1, 'rgba(255,230,120,1)');
          g.fillStyle = grad;
          g.fillRect(x + 1, H - h, bw - 2, h);
          if (smooth[b] > 0.55 && Math.random() < smooth[b] * 0.15 && embers.length < 220) {
            embers.push({ x: x + bw / 2, y: H - h, vx: (Math.random() - 0.5) * 0.6, vy: -0.6 - Math.random() * 1.4, life: 1 });
          }
        }
        // waveform
        engine.outAnalyser.getByteTimeDomainData(wave);
        g.beginPath();
        g.strokeStyle = 'rgba(255,240,200,0.35)';
        for (let i = 0; i < wave.length; i += 8) {
          const x = (i / wave.length) * W;
          const y = H / 2 + ((wave[i] - 128) / 128) * (H / 2.5);
          if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
      }

      // embers
      g.globalCompositeOperation = 'lighter';
      for (let i = embers.length - 1; i >= 0; i--) {
        const e = embers[i];
        e.x += e.vx; e.y += e.vy; e.vy *= 0.99; e.life -= 0.012;
        if (e.life <= 0) { embers.splice(i, 1); continue; }
        g.fillStyle = `rgba(255,${120 + 100 * e.life},40,${e.life})`;
        g.beginPath(); g.arc(e.x, e.y, 1.6 * e.life + 0.5, 0, Math.PI * 2); g.fill();
      }
      g.globalCompositeOperation = 'source-over';

      // EQ curve (real filter response)
      const curve = eqCurve.current;
      if (curve) {
        const fr = curveFreqs.current;
        g.beginPath();
        for (let i = 0; i < fr.length; i++) {
          const x = xOf(fr[i]), y = yOfDb(curve[i]);
          if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.strokeStyle = '#ffc94a';
        g.lineWidth = 2.5;
        g.shadowColor = '#ff8a00';
        g.shadowBlur = 12;
        g.stroke();
        g.shadowBlur = 0;
        for (const f of NODES) {
          const idx = Math.round((Math.log(f / FMIN) / Math.log(FMAX / FMIN)) * (fr.length - 1));
          const x = xOf(f), y = yOfDb(curve[idx]);
          g.fillStyle = '#ffd36a';
          g.shadowColor = '#ffae00'; g.shadowBlur = 14;
          g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill();
          g.shadowBlur = 0;
        }
      }
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [engine]);

  return <canvas ref={canvas} className="h-full w-full" />;
}
