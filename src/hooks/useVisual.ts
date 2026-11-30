import { useEffect, useState } from 'react';
import type { DragonColorKey } from '../dragon/colors';

export type DragonCustom = { body?: string; detail?: string; eyes?: string; intensity: number };
export type KnobSize = 'small' | 'medium' | 'large';

export function hexToHslTriple(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return `${h.toFixed(0)} ${(s * 100).toFixed(0)}% ${(l * 100).toFixed(0)}%`;
}

export const isHex = (v: unknown): v is string => typeof v === 'string' && /^#?[0-9a-f]{6}$/i.test(v.trim());

export function useVisual() {
  const [color, setColor] = useState<DragonColorKey>('gold');
  const [custom, setCustom] = useState<DragonCustom | null>(null);
  const [fire, setFire] = useState(1);
  const [accent, setAccent] = useState<string | null>(null);
  const [knobSize, setKnobSize] = useState<KnobSize>('medium');
  const [animations, setAnimations] = useState(true);

  useEffect(() => {
    const root = document.documentElement;
    const hsl = accent ? hexToHslTriple(accent) : null;
    if (hsl) { root.style.setProperty('--primary', hsl); root.style.setProperty('--ring', hsl); }
    else { root.style.removeProperty('--primary'); root.style.removeProperty('--ring'); }
  }, [accent]);

  const pickPreset = (k: DragonColorKey) => { setColor(k); setCustom(null); };

  return { color, setColor: pickPreset, custom, setCustom, fire, setFire, accent, setAccent, knobSize, setKnobSize, animations, setAnimations };
}

export type Visual = ReturnType<typeof useVisual>;
