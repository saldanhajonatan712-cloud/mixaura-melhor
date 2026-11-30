import { ChevronDown, ChevronLeft } from 'lucide-react';
import { cn } from '@project/components/lib/utils';
import { DragonFire } from './DragonFire';
import { DRAGON_COLORS, type DragonColorKey } from '../dragon/colors';
import type { AudioEngine } from '../audio/engine';
import type { Visual } from '../hooks/useVisual';

const ART = '/mix-aura-art.jpeg';
// Header crop of the reference artwork: rows 66–242 of the 1536×1024 image.
const artBg = { backgroundImage: `url(${ART})`, backgroundSize: '100% auto', backgroundPosition: '0 7.78%' } as const;

type Props = { color: DragonColorKey; setColor: (c: DragonColorKey) => void; engine: AudioEngine | null; presetName: string; onPresets: () => void; onPrev: () => void };

export function TopBar({ color, setColor, presetName, onPresets, onPrev }: Omit<Props, 'engine'>) {
  return (
    <div className="flex items-center gap-3 border-b border-primary/40 bg-gradient-to-b from-[#1a120a] to-black px-3 py-2">
      <span className="gold-text font-display text-2xl font-black leading-none">M</span>
      <span className="text-lg font-semibold">Mix Aura <span className="text-muted-foreground">(VST3)</span></span>
      <div className="ml-auto flex items-center gap-2">
        <div className="hidden items-center gap-1.5 sm:flex" title="Cor do dragão">
          {(Object.keys(DRAGON_COLORS) as DragonColorKey[]).map(k => (
            <button
              key={k}
              title={DRAGON_COLORS[k].label}
              aria-label={DRAGON_COLORS[k].label}
              onClick={() => setColor(k)}
              className={cn('h-6 w-6 rounded-full border-2 transition hover:scale-110', color === k ? 'border-primary shadow-[0_0_10px_hsl(var(--primary))]' : 'border-[#5a4520]')}
              style={{ background: `radial-gradient(circle at 35% 30%, #fff9, ${DRAGON_COLORS[k].swatch} 45%, #000 130%)` }}
            />
          ))}
        </div>
        <button onClick={onPrev} aria-label="Preset anterior" className="metal-btn grid h-9 w-10 place-items-center"><ChevronLeft className="h-5 w-5" /></button>
        <button onClick={onPresets} className="metal-btn flex h-9 min-w-[160px] items-center justify-between gap-2 px-4 font-semibold">
          <span className="max-w-[140px] truncate">Presets</span><ChevronDown className="h-4 w-4" />
        </button>
        <span className="sr-only">{presetName}</span>
      </div>
    </div>
  );
}

const MASK = 'radial-gradient(ellipse 15% 95% at 60% 55%, #000 65%, transparent 100%)';
const masked = { maskImage: MASK, WebkitMaskImage: MASK } as const;

export function Hero({ visual, engine }: { visual: Visual; engine: AudioEngine | null }) {
  const { color, custom, fire, animations } = visual;
  return (
    <div className="relative w-full overflow-hidden" style={{ aspectRatio: '1536 / 176', minHeight: 120 }}>
      <div className="absolute inset-0" style={artBg} />
      {/* dragon layer: same artwork, masked to the dragon, recolored and breathing */}
      <div className={cn('absolute inset-0', animations && 'dragon-breathe')} style={{ isolation: 'isolate', ...masked }}>
        <div className="absolute inset-0" style={{ ...artBg, filter: custom ? 'grayscale(1) brightness(1.15) contrast(1.2)' : DRAGON_COLORS[color].filter }} />
        {custom?.body && <div className="absolute inset-0" style={{ background: custom.body, mixBlendMode: 'color', opacity: custom.intensity }} />}
        {custom?.detail && <div className="absolute inset-0" style={{ background: custom.detail, mixBlendMode: 'overlay', opacity: 0.45 * custom.intensity }} />}
      </div>
      <div
        className={cn('absolute h-[10%] w-[1.6%] rounded-full', animations && 'eye-glow')}
        style={{ left: '68.6%', top: '13%', mixBlendMode: 'screen', background: custom?.eyes ? `radial-gradient(circle, #fff, ${custom.eyes} 45%, transparent 70%)` : undefined }}
      />
      {animations && fire > 0 && <DragonFire engine={engine} intensity={fire} />}
    </div>
  );
}
