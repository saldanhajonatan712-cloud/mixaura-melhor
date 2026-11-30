import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Hero, TopBar } from '../components/Header';
import { PresetBar } from '../components/PresetBar';
import { EqSection, KnobPanel } from '../components/Panels';
import { PresetDialog } from '../components/PresetDialog';
import { usePlugin } from '../hooks/usePlugin';
import { useVisual } from '../hooks/useVisual';
import { AuraChat } from '../components/AuraChat';

export const Route = createFileRoute('/')({
  ssr: false,
  head: () => ({ meta: [{ title: 'Mix Aura — Professional Vocal Processing' }] }),
  component: MixAura,
});

function MixAura() {
  const pl = usePlugin();
  const visual = useVisual();
  const [presetsOpen, setPresetsOpen] = useState(false);
  useEffect(() => { document.documentElement.classList.add('dark'); }, []);

  return (
    <div className="min-h-screen bg-background p-2 md:p-6">
      <div className="frame mx-auto max-w-[1536px] overflow-hidden rounded-xl">
        <TopBar color={visual.custom ? ('custom' as never) : visual.color} setColor={visual.setColor} presetName={pl.presetName} onPresets={() => setPresetsOpen(true)} onPrev={() => pl.step(-1)} />
        <Hero visual={visual} engine={pl.engine} />
        <PresetBar pl={pl} openPresets={() => setPresetsOpen(true)} />
        <KnobPanel pl={pl} knobSize={visual.knobSize} />
        <EqSection pl={pl} />
        <Features />
        <StatusBar pl={pl} />
      </div>
      <AuraChat pl={pl} visual={visual} />
      <PresetDialog open={presetsOpen} onOpenChange={setPresetsOpen} current={pl.presetName} userPresets={pl.userPresets} onPick={pl.pick} />
    </div>
  );
}

function Features() {
  return (
    <div className="bg-black px-3 pb-3">
      <img src="/ui/footer.jpg" alt="32 presets em produção • Atualizações vitalícias inclusas • Compra única sem mensalidade • Mix Aura, facilitando a sua mixagem" className="w-full rounded-lg" />
    </div>
  );
}

function StatusBar({ pl }: { pl: ReturnType<typeof usePlugin> }) {
  const [fps, setFps] = useState(0);
  useEffect(() => {
    let n = 0, raf = 0, last = performance.now();
    const tick = (t: number) => { n++; if (t - last > 1000) { setFps(n); n = 0; last = t; } raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  const e = pl.engine;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-primary/30 bg-black px-4 py-2 text-sm font-semibold">
      <span>Sample Rate: {e ? `${e.ctx.sampleRate / 1000}kHz` : '—'} &nbsp;|&nbsp; Latency: {e ? `${e.latencyMs.toFixed(1)}ms` : '—'} &nbsp;|&nbsp; Fonte: {pl.source === 'mic' ? 'Microfone' : pl.source === 'file' ? pl.fileName : 'nenhuma'}</span>
      <span className="flex items-center gap-3">
        <DownloadZip />
        v2.1.0 • UI {fps} fps
      </span>
    </div>
  );
}

/** Downloads the real ZIP only after checking it arrived complete and is a ZIP (PK signature + end-of-central-directory). */
function DownloadZip() {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      const res = await fetch('/mix-aura-projeto.zip', { cache: 'no-store' });
      if (!res.ok) throw new Error(`arquivo indisponível (${res.status})`);
      const buf = new Uint8Array(await res.arrayBuffer());
      const len = Number(res.headers.get('content-length') ?? buf.length);
      const tail = buf.subarray(Math.max(0, buf.length - 65557));
      let eocd = false;
      for (let i = tail.length - 22; i >= 0; i--) if (tail[i] === 0x50 && tail[i + 1] === 0x4b && tail[i + 2] === 5 && tail[i + 3] === 6) { eocd = true; break; }
      if (buf.length < 1000 || buf[0] !== 0x50 || buf[1] !== 0x4b || !eocd || (len && buf.length !== len && !res.headers.get('content-encoding'))) throw new Error('o ZIP chegou incompleto ou corrompido');
      const url = URL.createObjectURL(new Blob([buf], { type: 'application/zip' }));
      const a = document.createElement('a'); a.href = url; a.download = 'mix-aura-projeto.zip'; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast.success(`ZIP validado e baixado (${(buf.length / 1024).toFixed(0)} KB)`);
    } catch (e) {
      toast.error(`Falha no download: ${e instanceof Error ? e.message : 'erro desconhecido'}`);
    } finally { setBusy(false); }
  };
  return <button onClick={run} disabled={busy} className="rounded border border-primary px-3 py-1 font-bold text-primary hover:bg-primary hover:text-primary-foreground disabled:opacity-50">{busy ? 'Verificando…' : '⬇ Baixar projeto (ZIP)'}</button>;
}
