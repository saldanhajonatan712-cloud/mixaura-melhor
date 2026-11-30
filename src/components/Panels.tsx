import { useEffect, useState } from 'react';
import { cn } from '@project/components/lib/utils';
import { Knob } from './Knob';
import { Meter } from './Meter';
import { Spectrum } from './Spectrum';
import { PARAM_DEFS } from '../audio/params';
import type { Plugin } from '../hooks/usePlugin';

function MeterColumn({ title, analyser, db, setDb }: { title: string; analyser: AnalyserNode | null; db: number; setDb: (v: number) => void }) {
  return (
    <div className="gold-frame flex w-[108px] flex-col items-center gap-2 rounded-xl p-2">
      <div className="text-base font-bold tracking-wide">{title}</div>
      <div className="h-44 md:h-52"><Meter analyser={analyser} /></div>
      <Knob label="+" value={db} min={-24} max={12} def={0} display={`${db.toFixed(1)} dB`} onChange={setDb} size={46} />
    </div>
  );
}

export function KnobPanel({ pl, knobSize = 'medium' }: { pl: Plugin; knobSize?: 'small' | 'medium' | 'large' }) {
  const ks = knobSize === 'small' ? 60 : knobSize === 'large' ? 90 : 74;
  const active = pl.power && !pl.clean;
  const row1 = PARAM_DEFS.slice(0, 8);
  const row2 = PARAM_DEFS.slice(8);
  const k = (d: (typeof PARAM_DEFS)[number]) => (
    <Knob key={d.key} label={d.label} value={pl.params[d.key]} min={d.min} max={d.max} def={d.def} display={d.fmt(pl.params[d.key])} onChange={v => pl.setParam(d.key, v)} size={ks} active={active} />
  );
  return (
    <div className="flex gap-3 overflow-x-auto bg-black p-3">
      <MeterColumn title="INPUT" analyser={pl.engine?.inAnalyser ?? null} db={pl.inputDb} setDb={pl.setInputDb} />
      <div className="carbon gold-frame flex min-w-[640px] flex-1 flex-col justify-center gap-5 rounded-xl px-4 py-6 lg:pt-14">
        <div className="grid grid-cols-8 gap-2">{row1.map(k)}</div>
        <div className="grid grid-cols-7 gap-2 px-[6%]">{row2.map(k)}</div>
      </div>
      <MeterColumn title="OUTPUT" analyser={pl.engine?.outAnalyser ?? null} db={pl.masterDb} setDb={pl.setMasterDb} />
    </div>
  );
}

export function EqSection({ pl }: { pl: Plugin }) {
  return (
    <div className="fire-frame mx-3 mb-3 grid gap-4 rounded-xl p-3 md:grid-cols-[1fr_240px]">
      <div>
        <div className="mb-1 text-sm font-bold tracking-widest text-primary">— PARAMETRIC EQ • SPECTRUM ANALYZER</div>
        <div className="flex gap-2">
          <div className="flex flex-col justify-between py-1 text-right text-xs font-bold">
            {['dB', '+12', '+6', '0', '-6', '-12'].map(l => <span key={l}>{l}</span>)}
          </div>
          <div className="relative h-48 flex-1 rounded border border-primary/30 bg-black">
            <Spectrum engine={pl.engine} version={pl.version} />
            {!pl.engine && <div className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">Ative o microfone ou carregue um áudio para ver o espectro em tempo real</div>}
          </div>
        </div>
      </div>
      <div className="flex flex-col justify-center gap-4">
        <button
          onClick={() => { pl.ensure(); pl.setMagicOn(!pl.magicOn); }}
          aria-pressed={pl.magicOn}
          aria-label="MÁGICA"
          className={cn('photo-btn relative aspect-[245/78] w-full rounded-2xl transition', pl.magicOn ? 'magic-on brightness-110' : 'brightness-[0.6] saturate-[0.6] hover:brightness-75')}
          style={{ backgroundImage: 'url(/ui/btn-magica.jpg)' }}
        >
          <span className={cn('absolute right-4 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full', pl.magicOn ? 'bg-[#fff1a0] shadow-[0_0_10px_#ffd000]' : 'bg-black/70')} />
        </button>
        <MagicStatus pl={pl} />
        <button
          onClick={() => { pl.ensure(); pl.setClean(!pl.clean); }}
          aria-pressed={pl.clean}
          aria-label="CLEAN (bypass)"
          title="Compara com o sinal original (bypass)"
          className={cn('photo-btn relative aspect-[245/80] w-full rounded-2xl transition', pl.clean ? 'brightness-125 shadow-[0_0_18px_rgba(255,255,255,0.45)]' : 'brightness-90 hover:brightness-110')}
          style={{ backgroundImage: 'url(/ui/btn-clean.jpg)' }}
        >
          {pl.clean && <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[10px] font-bold text-white">BYPASS ATIVO</span>}
        </button>
      </div>
    </div>
  );
}

/** Shows what the adaptive MÁGICA is detecting and correcting right now (read from the engine). */
function MagicStatus({ pl }: { pl: Plugin }) {
  const [info, setInfo] = useState(pl.engine?.magicInfo);
  useEffect(() => {
    const id = setInterval(() => setInfo(pl.engine ? { ...pl.engine.magicInfo } : undefined), 500);
    return () => clearInterval(id);
  }, [pl.engine]);
  if (!pl.magicOn) return null;
  const text = !info?.voice ? 'MÁGICA aguardando voz…' : info.notes.length ? info.notes.join(' • ') : 'voz equilibrada — ajuste fino';
  return <div className="-my-2 min-h-[2rem] rounded-md border border-primary/30 bg-black/70 px-2 py-1 text-center text-[10px] leading-tight text-primary">{text}</div>;
}
