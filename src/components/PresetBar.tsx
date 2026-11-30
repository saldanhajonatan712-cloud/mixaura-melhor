import { useEffect, useRef, useState } from 'react';
import { Crown, FolderOpen, Mic, Pause, Play, Upload } from 'lucide-react';
import { Input } from '@project/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@project/components/ui/popover';
import { cn } from '@project/components/lib/utils';
import { Knob } from './Knob';
import type { Plugin } from '../hooks/usePlugin';
import type { AudioEngine } from '../audio/engine';

function MiniBars({ engine }: { engine: AudioEngine | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!, g = cv.getContext('2d')!;
    const data = engine ? new Uint8Array(engine.outAnalyser.frequencyBinCount) : null;
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const W = (cv.width = cv.clientWidth), H = (cv.height = cv.clientHeight);
      const n = 48, bw = W / n;
      if (data && engine) engine.outAnalyser.getByteFrequencyData(data);
      for (let i = 0; i < n; i++) {
        const idx = Math.floor(Math.pow(i / n, 2) * (data ? data.length * 0.5 : 1));
        const v = data ? data[idx] / 255 : 0.04;
        const h = Math.max(2, v * H);
        const grad = g.createLinearGradient(0, H, 0, 0);
        grad.addColorStop(0, '#ff5a00'); grad.addColorStop(1, '#ffd84a');
        g.fillStyle = grad;
        g.fillRect(i * bw + 1, H - h, bw - 2, h);
      }
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [engine]);
  return <canvas ref={ref} className="h-8 w-full" />;
}

export function PresetBar({ pl, openPresets }: { pl: Plugin; openPresets: () => void }) {
  const [saveName, setSaveName] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <div className="relative grid grid-cols-1 items-center gap-2 bg-black px-3 pb-2 pt-2 lg:grid-cols-[1fr_190px_1fr]">
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={openPresets} aria-label="Biblioteca de presets" className="metal-btn grid h-9 w-11 place-items-center text-primary"><FolderOpen className="h-5 w-5" /></button>
        <div className="metal-field flex h-9 min-w-0 flex-1 items-center gap-2 px-3">
          <span className="flex-1 truncate font-semibold">Preset: {pl.presetName}</span>
          <button aria-label="Anterior" onClick={() => pl.step(-1)} className="text-foreground hover:text-primary">◀</button>
          <button aria-label="Próximo" onClick={() => pl.step(1)} className="text-foreground hover:text-primary">▶</button>
        </div>
        <Popover>
          <PopoverTrigger asChild><button className="metal-btn h-9 px-4 font-bold">Save</button></PopoverTrigger>
          <PopoverContent className="w-64 space-y-2">
            <Input placeholder="Nome do preset" value={saveName} onChange={e => setSaveName(e.target.value)} />
            <button className="metal-btn h-9 w-full font-bold disabled:opacity-40" disabled={!saveName.trim()} onClick={() => { pl.saveUser(saveName.trim()); setSaveName(''); }}>Salvar preset</button>
          </PopoverContent>
        </Popover>
        <button onClick={openPresets} className="metal-btn h-9 px-4 font-bold">Load</button>
        <div className="flex gap-1" title="A/B: clique recupera, Shift+clique regrava">
          {(['A', 'B'] as const).map(s => (
            <button key={s} onClick={e => (e.shiftKey ? pl.storeSlot(s) : pl.recallSlot(s))}
              className={cn('metal-btn h-9 w-9 font-black', pl.slots.active === s && '!bg-primary !text-primary-foreground', pl.slots[s] && 'text-primary')}>{s}</button>
          ))}
        </div>
      </div>

      <div className="relative z-10 flex flex-col items-center lg:-mb-16 lg:-mt-6">
        <Crown className="h-7 w-7 fill-primary/30 text-primary drop-shadow-[0_0_8px_hsl(var(--primary))]" />
        <div className={cn('magic-bezel rounded-full p-2', pl.magicOn && 'magic-on')}>
          <Knob label="MAGIC" value={pl.magic} min={0} max={100} def={60} display={`${Math.round(pl.magic)}%`} onChange={pl.setMagic} size={104} active={pl.magicOn && pl.power} />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1"><MiniBars engine={pl.engine} /></div>
        <button onClick={pl.startMic} className={cn('metal-btn grid h-9 w-9 place-items-center', pl.source === 'mic' && 'text-primary')} aria-label="Microfone" title="Microfone"><Mic className="h-4 w-4" /></button>
        <button onClick={() => fileRef.current?.click()} className={cn('metal-btn grid h-9 w-9 place-items-center', pl.source === 'file' && 'text-primary')} aria-label="Carregar áudio" title={pl.fileName || 'Carregar áudio'}><Upload className="h-4 w-4" /></button>
        <input ref={fileRef} type="file" accept="audio/*" hidden onChange={e => { const f = e.target.files?.[0]; if (f) pl.loadFile(f); e.target.value = ''; }} />
        <button disabled={pl.source === 'none'} onClick={pl.togglePlay} className="metal-btn grid h-9 w-9 place-items-center disabled:opacity-40" aria-label="Play/Pause">
          {pl.playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>
        <button onClick={() => { pl.ensure(); pl.setPower(!pl.power); }} className="flex items-center gap-2 px-2 text-lg font-black">
          <span className={cn('h-5 w-5 rounded-full border border-black', pl.power ? 'bg-[radial-gradient(circle_at_35%_30%,#fff6a0,#ffb000_50%,#a35a00)] shadow-[0_0_12px_#ffb000]' : 'bg-[#333]')} />
          {pl.power ? 'ON' : 'OFF'}
        </button>
      </div>
    </div>
  );
}
