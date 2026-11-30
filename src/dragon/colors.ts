export type DragonColorKey = 'gold' | 'blue' | 'red' | 'green' | 'purple' | 'ice';

/** Recolors the same dragon artwork (scales, lighting and detail preserved) via a color filter on the dragon layer only. */
export const DRAGON_COLORS: Record<DragonColorKey, { label: string; swatch: string; filter: string }> = {
  gold: { label: 'Dourado original', swatch: '#e5b33a', filter: 'none' },
  blue: { label: 'Azul elétrico', swatch: '#2a7bff', filter: 'hue-rotate(195deg) saturate(1.4)' },
  red: { label: 'Vermelho infernal', swatch: '#d4200f', filter: 'hue-rotate(-18deg) saturate(1.5) brightness(0.95)' },
  green: { label: 'Verde esmeralda', swatch: '#14a85a', filter: 'hue-rotate(95deg) saturate(1.3)' },
  purple: { label: 'Roxo místico', swatch: '#8a3cff', filter: 'hue-rotate(250deg) saturate(1.3)' },
  ice: { label: 'Branco gelo', swatch: '#e6f0f8', filter: 'grayscale(1) brightness(1.5) contrast(1.1)' },
};
