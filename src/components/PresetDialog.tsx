import { useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Input } from '@project/components/ui/input';
import { cn } from '@project/components/lib/utils';
import { PRESETS, type Preset } from '../audio/presets';

type Props = { open: boolean; onOpenChange: (o: boolean) => void; current: string; userPresets: Preset[]; onPick: (p: Preset) => void };

const CATS = ['Todos', 'Trap & Rap', 'Funk', 'Pagode', 'Meus'] as const;

export function PresetDialog({ open, onOpenChange, current, userPresets, onPick }: Props) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<(typeof CATS)[number]>('Todos');
  const list = useMemo(() => {
    const all = cat === 'Meus' ? userPresets : cat === 'Todos' ? [...PRESETS, ...userPresets] : PRESETS.filter(p => p.category === cat);
    return all.filter(p => p.name.toLowerCase().includes(q.toLowerCase()));
  }, [q, cat, userPresets]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl border-primary/40 bg-card">
        <DialogHeader>
          <DialogTitle className="gold-text font-display text-2xl tracking-widest">PRESETS VOCAIS</DialogTitle>
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-2">
          {CATS.map(c => (
            <button key={c} onClick={() => setCat(c)} className={cn('rounded-full border px-3 py-1 text-xs font-bold tracking-wide transition', cat === c ? 'border-primary bg-primary text-primary-foreground' : 'border-primary/30 text-muted-foreground hover:text-foreground')}>
              {c}
            </button>
          ))}
          <Input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar preset…" className="ml-auto h-8 w-48" />
        </div>
        <div className="grid max-h-[55vh] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
          {list.map(p => (
            <button
              key={p.name}
              onClick={() => { onPick(p); onOpenChange(false); }}
              className={cn('rounded-lg border p-3 text-left transition hover:border-primary hover:bg-primary/10', current === p.name ? 'border-primary bg-primary/15' : 'border-border')}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-foreground">{p.name}</span>
                <span className="text-[10px] uppercase tracking-wider text-primary">{p.category}</span>
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground">{p.description}</div>
            </button>
          ))}
          {list.length === 0 && <p className="col-span-full py-8 text-center text-sm text-muted-foreground">Nenhum preset encontrado.</p>}
        </div>
        <p className="text-[11px] text-muted-foreground">Nomes de artistas são apenas referências de sonoridade. Processamentos originais, sem clonagem de voz.</p>
      </DialogContent>
    </Dialog>
  );
}
