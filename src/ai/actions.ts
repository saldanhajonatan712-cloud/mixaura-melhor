import { PARAM_DEFS, type ParamKey, type Params } from '../audio/params';
import type { Plugin } from '../hooks/usePlugin';
import { isHex, type Visual } from '../hooks/useVisual';

export type Action = Record<string, unknown> & { type?: unknown };
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const hex = (v: unknown) => (isHex(v) ? (v.startsWith('#') ? v : `#${v}`) : undefined);

/** Actions that can't be undone with a click wait for the user's confirmation. */
export function needsConfirm(a: Action, pl: Plugin) {
  if (a.type === 'resetParams') return 'Voltar todos os controles aos valores padrão?';
  if (a.type === 'savePreset' && typeof a.name === 'string' && pl.userPresets.some(u => u.name === a.name)) return `Substituir o preset do usuário "${a.name}"?`;
  return null;
}

/** Runs one AI action against the real controls. Returns a short log line, or an error for anything unsupported. */
export function runAction(a: Action, pl: Plugin, v: Visual): string {
  switch (a.type) {
    case 'setParams': {
      const values = (a.values ?? {}) as Record<string, unknown>;
      const patch: Partial<Params> = {};
      for (const d of PARAM_DEFS) {
        const n = num(values[d.key]);
        if (n !== null) patch[d.key as ParamKey] = Math.min(d.max, Math.max(d.min, n));
      }
      if (!Object.keys(patch).length) return '⚠ nenhum controle válido';
      pl.patchParams(patch);
      return `🎛 ${Object.entries(patch).map(([k, x]) => `${PARAM_DEFS.find(d => d.key === k)!.label} ${PARAM_DEFS.find(d => d.key === k)!.fmt(x as number)}`).join(', ')}`;
    }
    case 'setMagic': {
      const amt = num(a.amount);
      if (amt !== null) pl.setMagic(Math.min(100, Math.max(0, amt)));
      if (typeof a.on === 'boolean') { pl.ensure(); pl.setMagicOn(a.on); }
      return `✨ MÁGICA ${typeof a.on === 'boolean' ? (a.on ? 'ligada' : 'desligada') : ''} ${amt !== null ? `${Math.round(amt)}%` : ''}`;
    }
    case 'setClean': pl.setClean(Boolean(a.on)); return `CLEAN ${a.on ? 'ativado' : 'desativado'}`;
    case 'setPower': pl.setPower(Boolean(a.on)); return `Power ${a.on ? 'ON' : 'OFF'}`;
    case 'loadPreset': {
      const p = pl.allPresets.find(x => x.name.toLowerCase() === String(a.name).toLowerCase());
      if (!p) return `⚠ preset "${String(a.name)}" não existe`;
      pl.pick(p);
      return `📂 Preset ${p.name}`;
    }
    case 'savePreset': {
      const name = String(a.name ?? '').trim().slice(0, 60);
      if (!name) return '⚠ nome inválido';
      if (pl.allPresets.some(p => p.name === name && !pl.userPresets.includes(p))) return '⚠ não é possível substituir um dos 32 presets originais';
      pl.saveUser(name);
      return `💾 Preset "${name}" salvo`;
    }
    case 'resetParams': pl.reset(); return '↺ Controles no padrão';
    case 'dragonColor': {
      if (a.reset) { v.setColor('gold'); return '🐉 Cor original'; }
      const body = hex(a.body), detail = hex(a.detail), eyes = hex(a.eyes);
      if (!body && !detail && !eyes) return '⚠ cor inválida';
      const i = num(a.intensity);
      v.setCustom(c => ({ ...c, body: body ?? c?.body, detail: detail ?? c?.detail, eyes: eyes ?? c?.eyes, intensity: i !== null ? Math.min(1, Math.max(0.1, i)) : c?.intensity ?? 0.85 }));
      return `🐉 Dragão ${[body && `escamas ${body}`, detail && `detalhes ${detail}`, eyes && `olhos ${eyes}`].filter(Boolean).join(', ')}`;
    }
    case 'fire': { const n = num(a.intensity); if (n === null) return '⚠ intensidade inválida'; v.setFire(Math.min(2, Math.max(0, n))); return `🔥 Fogo ${Math.round(n * 100)}%`; }
    case 'uiAccent': {
      if (a.reset) { v.setAccent(null); return '🎨 Destaque dourado'; }
      const c = hex(a.color); if (!c) return '⚠ cor inválida';
      v.setAccent(c); return `🎨 Destaque ${c}`;
    }
    case 'knobSize': {
      if (a.size !== 'small' && a.size !== 'medium' && a.size !== 'large') return '⚠ tamanho inválido';
      v.setKnobSize(a.size); return `Knobs ${a.size}`;
    }
    case 'animations': v.setAnimations(Boolean(a.on)); return `Animações ${a.on ? 'ligadas' : 'desligadas'}`;
    default: return `⚠ ação não suportada: ${String(a.type)}`;
  }
}
