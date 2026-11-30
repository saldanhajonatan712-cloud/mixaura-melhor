export type ParamKey =
  | 'clean' | 'clarity' | 'warmth' | 'air' | 'presence' | 'comp' | 'deess' | 'width'
  | 'delay' | 'time' | 'reverb' | 'size' | 'bright' | 'intensity' | 'output';

export type Params = Record<ParamKey, number>;

export type ParamDef = { key: ParamKey; label: string; min: number; max: number; def: number; fmt: (v: number) => string };

const pct = (v: number) => `${Math.round(v)}%`;
const db = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}dB`;

export const PARAM_DEFS: ParamDef[] = [
  { key: 'clean', label: 'CLEAN', min: 0, max: 100, def: 62, fmt: pct },
  { key: 'clarity', label: 'CLARITY', min: 0, max: 100, def: 48, fmt: pct },
  { key: 'warmth', label: 'WARMTH', min: 0, max: 100, def: 35, fmt: pct },
  { key: 'air', label: 'AIR', min: 0, max: 100, def: 71, fmt: pct },
  { key: 'presence', label: 'PRESENCE', min: 0, max: 100, def: 54, fmt: pct },
  { key: 'comp', label: 'COMP', min: -40, max: 0, def: -3, fmt: db },
  { key: 'deess', label: 'DE-ESS', min: 0, max: 12, def: 4.5, fmt: db },
  { key: 'width', label: 'WIDTH', min: 0, max: 100, def: 28, fmt: pct },
  { key: 'delay', label: 'DELAY', min: 0, max: 800, def: 120, fmt: v => `${Math.round(v)}ms` },
  { key: 'time', label: 'TIME', min: 0, max: 60, def: 6.5, fmt: v => `${v.toFixed(1)}%` },
  { key: 'reverb', label: 'REVERB', min: 0, max: 100, def: 22, fmt: pct },
  { key: 'size', label: 'SIZE', min: 0, max: 100, def: 50, fmt: pct },
  { key: 'bright', label: 'BRIGHT', min: -6, max: 12, def: 6, fmt: db },
  { key: 'intensity', label: 'INTENSITY', min: 0, max: 100, def: 75, fmt: pct },
  { key: 'output', label: 'OUTPUT', min: -24, max: 12, def: -6, fmt: v => `${v > 0 ? '+' : ''}${Math.round(v)}dB` },
];

export const DEFAULT_PARAMS = Object.fromEntries(PARAM_DEFS.map(d => [d.key, d.def])) as Params;

/** MÁGICA: combines the existing effects into one movement; output is compensated so it isn't just louder. */
export function applyMagic(p: Params, amount: number): Params {
  const m = Math.max(0, Math.min(1, amount));
  return {
    ...p,
    // Base movement only; the engine's adaptive stage (analyzeMagic) adds the per-voice EQ and level corrections.
    clean: Math.min(100, p.clean + 15 * m),
    clarity: Math.min(100, p.clarity + 15 * m),
    warmth: Math.min(100, p.warmth + 10 * m),
    air: Math.min(100, p.air + 12 * m),
    presence: Math.min(100, p.presence + 15 * m),
    comp: Math.max(-40, p.comp - 10 * m),
    deess: Math.min(12, p.deess + 3 * m),
    width: Math.min(100, p.width + 15 * m),
    reverb: Math.min(100, p.reverb + 6 * m),
    time: Math.min(60, p.time + 3 * m),
    bright: Math.min(12, p.bright + 1.5 * m),
    intensity: Math.min(100, p.intensity + 12 * m),
    output: p.output - 2 * m,
  };
}
