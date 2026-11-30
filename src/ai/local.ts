import { PARAM_DEFS, type ParamKey } from '../audio/params';
import type { Action } from './actions';

/** Offline command parser: lets voice/text commands work without internet or when the AI service is down. */
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const SYN: Record<ParamKey, string[]> = {
  clean: ['clean', 'limpeza'], clarity: ['clarity', 'clareza'], warmth: ['warmth', 'calor', 'corpo'], air: ['air', 'ar'],
  presence: ['presence', 'presenca'], comp: ['comp', 'compressor', 'compressao'], deess: ['de-ess', 'deess', 'de ess', 'deesser', 'sibilancia'],
  width: ['width', 'largura', 'abertura estereo'], delay: ['delay', 'eco'], time: ['time', 'mix do delay'], reverb: ['reverb', 'reverberacao'],
  size: ['size', 'tamanho'], bright: ['bright', 'brilho'], intensity: ['intensity', 'intensidade', 'saturacao'], output: ['output', 'saida', 'volume'],
};

export function parseLocal(text: string, presets: string[]): { actions: Action[]; reply: string } {
  const t = norm(text);
  const actions: Action[] = [];
  const off = /\b(desligar|desliga|desative|desativar|tirar|off)\b/.test(t);
  const on = /\b(ligar|liga|ative|ativar|ligue|on)\b/.test(t);
  if (/\b(zerar|resetar|reset|padrao)\b/.test(t)) actions.push({ type: 'resetParams' });
  const save = t.match(/salvar(?: como)?(?: preset)? (.+)/);
  if (save) actions.push({ type: 'savePreset', name: text.slice(text.length - save[1].length).trim() });
  else if (/\b(preset|carregar|carregue)\b/.test(t)) {
    const hit = presets.filter(p => t.includes(norm(p))).sort((a, b) => b.length - a.length)[0];
    if (hit) actions.push({ type: 'loadPreset', name: hit });
  }
  if (t.includes('magica') || t.includes('magic')) {
    const n = t.match(/magic\w*\D{0,12}(\d{1,3})/);
    actions.push({ type: 'setMagic', on: !off || on, ...(n ? { amount: Number(n[1]) } : {}) });
  }
  if (/\bbypass\b/.test(t) || (/\bclean\b/.test(t) && (on || off) && !/\d/.test(t))) actions.push({ type: 'setClean', on: !off });
  if (/\b(power|plugin)\b/.test(t) && (on || off)) actions.push({ type: 'setPower', on: !off });
  const values: Record<string, number> = {};
  for (const d of PARAM_DEFS) {
    for (const w of SYN[d.key]) {
      const re = new RegExp(`(mais|menos|aumentar|aumente|diminuir|diminua|baixar|baixe|subir|suba)?\\s*(?:o |a )?\\b${w}\\b(?:\\s*(?:em|para|a|no|=)?\\s*(-?\\d+(?:[.,]\\d+)?))?`);
      const m = t.match(re);
      if (!m || (!m[1] && !m[2])) continue;
      if (m[2]) values[d.key] = Number(m[2].replace(',', '.'));
      else values[d.key] = NaN; // relative, resolved by caller
      (values as Record<string, number>)[`__dir_${d.key}`] = /mais|aument|subir|suba/.test(m[1] ?? '') ? 1 : -1;
      break;
    }
  }
  if (Object.keys(values).some(k => !k.startsWith('__'))) actions.push({ type: 'setParams', values, relative: true });
  return {
    actions,
    reply: actions.length ? 'Modo offline: executei o comando localmente.' : 'Estou sem conexão com a IA agora. Comandos simples funcionam offline, por exemplo: "presença 60", "ligar mágica", "mais brilho", "preset Trap Brilhante".',
  };
}

/** Resolves relative ("mais brilho") values against current params. */
export function resolveRelative(a: Action, params: Record<ParamKey, number>): Action {
  if (a.type !== 'setParams' || !a.relative) return a;
  const src = a.values as Record<string, number>;
  const out: Record<string, number> = {};
  for (const d of PARAM_DEFS) {
    if (!(d.key in src)) continue;
    out[d.key] = Number.isNaN(src[d.key]) ? params[d.key] + (src[`__dir_${d.key}`] ?? 1) * (d.max - d.min) * 0.1 : src[d.key];
  }
  return { type: 'setParams', values: out };
}
