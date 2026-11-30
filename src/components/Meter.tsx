import { useEffect, useRef } from 'react';

const SCALE = [0, -6, -12, -18, -24, -36, -48, -60];
const toPos = (db: number) => Math.min(1, Math.max(0, (db + 60) / 60));

/** LED meter reading the real signal: left = RMS, right = sample peak, with peak-hold line and clip LED. */
export function Meter({ analyser }: { analyser: AnalyserNode | null }) {
  const bars = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  const hold = useRef<HTMLDivElement>(null);
  const clip = useRef<HTMLDivElement>(null);
  const readout = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!analyser) return;
    const buf = new Float32Array(analyser.fftSize);
    let raf = 0, rmsVis = 0, peakHold = -60, holdT = 0, clipUntil = 0, frame = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      analyser.getFloatTimeDomainData(buf);
      let sum = 0, max = 0;
      for (let i = 0; i < buf.length; i++) { const v = Math.abs(buf[i]); sum += v * v; if (v > max) max = v; }
      const rmsDb = 10 * Math.log10(sum / buf.length + 1e-12);
      const pkDb = 20 * Math.log10(max + 1e-6);
      const now = performance.now();
      rmsVis = Math.max(toPos(rmsDb), rmsVis - 0.02);
      if (pkDb > peakHold) { peakHold = pkDb; holdT = now + 1200; }
      else if (now > holdT) peakHold = Math.max(-60, peakHold - 0.6);
      if (max >= 0.98) clipUntil = now + 1500;
      if (bars[0].current) bars[0].current.style.clipPath = `inset(${(1 - rmsVis) * 100}% 0 0 0)`;
      if (bars[1].current) bars[1].current.style.clipPath = `inset(${(1 - toPos(pkDb)) * 100}% 0 0 0)`;
      if (hold.current) hold.current.style.bottom = `${toPos(peakHold) * 100}%`;
      if (clip.current) clip.current.dataset.on = String(now < clipUntil);
      if (readout.current && ++frame % 6 === 0) readout.current.textContent = peakHold <= -59 ? '-∞' : `${peakHold.toFixed(1)}`;
    };
    tick();
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analyser]);

  return (
    <div className="flex h-full flex-col gap-1">
      <div ref={clip} data-on="false" title="Clipping" className="mx-auto h-2 w-[64px] rounded-sm bg-[#2a0503] ring-1 ring-black transition-colors data-[on=true]:bg-[#ff2a10] data-[on=true]:shadow-[0_0_10px_#ff2a10]" />
      <div className="flex min-h-0 flex-1 gap-1">
        <div className="relative w-5 text-[8px] font-semibold leading-none text-primary/70">
          {SCALE.map(s => <span key={s} className="absolute right-0 translate-y-1/2" style={{ bottom: `${toPos(s) * 100}%` }}>{s}</span>)}
        </div>
        <div className="relative flex h-full gap-0 rounded-sm bg-black p-1 ring-1 ring-[#5a4010]">
          {bars.map((ref, i) => {
            const bg = { backgroundImage: 'url(/ui/meter-leds.jpg)', backgroundSize: '200% 100%', backgroundPosition: i ? '100% 0' : '0 0' };
            return (
              <div key={i} className="relative h-full w-[24px]">
                <div className="absolute inset-0" style={{ ...bg, filter: 'brightness(0.22) saturate(0.7)' }} />
                <div ref={ref} className="absolute inset-0" style={{ ...bg, filter: 'brightness(1.15) drop-shadow(0 0 4px rgba(255,160,0,0.5))', clipPath: 'inset(100% 0 0 0)' }} />
              </div>
            );
          })}
          <div ref={hold} className="pointer-events-none absolute inset-x-1 h-[2px] bg-[#fff1a0] shadow-[0_0_6px_#ffd000]" style={{ bottom: '0%' }} />
        </div>
      </div>
      <div className="text-center font-mono text-[10px] text-primary">PK <span ref={readout}>-∞</span></div>
    </div>
  );
}
