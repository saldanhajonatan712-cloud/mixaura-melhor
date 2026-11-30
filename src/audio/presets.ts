import type { Params } from './params';

export type Preset = { name: string; category: 'Trap & Rap' | 'Funk' | 'Pagode'; description: string; params: Params };

type Row = [string, Preset['category'], string, ...number[]];

// clean, clarity, warmth, air, presence, comp, deess, width, delay, time, reverb, size, bright, intensity, output
// Original processing chains inspired by general production traits of each style — no voice cloning.
const ROWS: Row[] = [
  ['Matuê Style', 'Trap & Rap', 'Melódico, aéreo, delay largo e brilho', 70, 55, 30, 85, 60, -18, 6, 60, 375, 22, 28, 65, 7, 45, -3],
  ['Teto Style', 'Trap & Rap', 'Voz fina e presente, ambiência curta', 75, 60, 20, 80, 70, -20, 7, 45, 250, 15, 18, 40, 8, 40, -3],
  ['WIU Style', 'Trap & Rap', 'Lead emotivo, reverb espaçoso', 68, 50, 35, 78, 55, -16, 5, 55, 430, 18, 35, 75, 6, 35, -3],
  ['Orochi Style', 'Trap & Rap', 'Rap agressivo, compressão forte, seco', 72, 65, 40, 60, 75, -26, 6, 25, 0, 0, 10, 30, 5, 70, -4],
  ['Veigh Style', 'Trap & Rap', 'Melódico suave, médios limpos', 70, 52, 38, 75, 58, -17, 5, 50, 330, 16, 26, 55, 5, 38, -3],
  ['Filipe Ret Style', 'Trap & Rap', 'Grave encorpado, voz próxima', 55, 45, 65, 55, 60, -19, 4, 30, 200, 8, 15, 35, 3, 45, -3],
  ['KayBlack Style', 'Trap & Rap', 'Drill escuro, punch e saturação', 65, 58, 50, 55, 72, -24, 6, 30, 160, 10, 12, 30, 4, 65, -4],
  ['L7NNON Style', 'Trap & Rap', 'Rap clássico, claro e direto', 70, 62, 45, 60, 65, -20, 5, 25, 0, 0, 12, 30, 4, 45, -3],
  ['Major RD Style', 'Trap & Rap', 'Drill com ataque e bastante presença', 66, 60, 42, 62, 78, -25, 7, 35, 180, 12, 14, 35, 6, 60, -4],
  ['MC Cabelinho Style', 'Trap & Rap', 'Melódico funkeado, brilho e largura', 68, 52, 35, 78, 62, -18, 6, 65, 300, 18, 25, 50, 7, 42, -3],
  ['Trap Melódico', 'Trap & Rap', 'Lead aéreo com delay sincronizado', 70, 50, 30, 85, 55, -18, 6, 70, 400, 25, 32, 70, 8, 40, -3],
  ['Trap Dark', 'Trap & Rap', 'Escuro, saturado e espacial', 60, 45, 60, 40, 55, -22, 4, 50, 500, 20, 40, 85, -2, 70, -4],
  ['Boom Bap', 'Trap & Rap', 'Rap anos 90, quente e seco', 55, 50, 70, 35, 60, -21, 4, 15, 0, 0, 8, 25, 0, 55, -3],
  ['Drill BR', 'Trap & Rap', 'Agressivo, curto e na cara', 68, 62, 40, 55, 80, -27, 7, 30, 140, 10, 10, 25, 5, 72, -4],
  ['Rap Consciente', 'Trap & Rap', 'Inteligível, natural, foco na letra', 72, 68, 45, 55, 62, -16, 5, 20, 0, 0, 10, 30, 3, 25, -2],
  ['Trap Autotune Lead', 'Trap & Rap', 'Lead polido estilo hit, muito ar', 75, 55, 25, 92, 65, -20, 8, 60, 350, 20, 30, 60, 10, 35, -3],
  ['Funk Mandrake', 'Funk', 'Voz crua, pesada e saturada', 55, 50, 55, 40, 70, -28, 5, 20, 0, 0, 8, 20, 2, 85, -5],
  ['Funk Consciente', 'Funk', 'Clara, entendível, ambiência leve', 68, 62, 45, 60, 62, -18, 5, 35, 220, 10, 16, 35, 4, 40, -3],
  ['Funk Ostentação', 'Funk', 'Brilhante e larga, estilo clipe', 70, 55, 35, 80, 68, -20, 6, 60, 280, 15, 22, 45, 8, 45, -3],
  ['Funk Automotivo', 'Funk', 'Cortante para sistema de som', 65, 60, 30, 70, 80, -30, 7, 25, 120, 12, 8, 20, 9, 80, -6],
  ['Funk de Pista', 'Funk', 'Punch e presença para baile', 66, 58, 40, 65, 75, -25, 6, 35, 180, 12, 14, 30, 6, 65, -4],
  ['Funk Melódico', 'Funk', 'Romântico, suave e espaçoso', 70, 50, 45, 75, 55, -17, 5, 55, 320, 18, 30, 60, 5, 35, -3],
  ['Funk BH', 'Funk', 'Seco e percussivo, voz à frente', 62, 60, 40, 55, 72, -24, 6, 20, 0, 0, 6, 20, 4, 60, -4],
  ['Funk 150 BPM', 'Funk', 'Rápido, comprimido e brilhante', 66, 62, 35, 70, 76, -27, 7, 30, 100, 10, 8, 20, 7, 70, -5],
  ['Brega Funk', 'Funk', 'Melódico dançante com delay curto', 68, 55, 40, 72, 65, -20, 6, 50, 200, 16, 20, 40, 6, 45, -3],
  ['Pagode Romântico', 'Pagode', 'Quente, aveludado, reverb de sala', 60, 48, 70, 60, 50, -15, 5, 40, 280, 8, 32, 60, 2, 25, -2],
  ['Pagode Moderno', 'Pagode', 'Polido, brilhante e comprimido', 68, 55, 50, 72, 62, -19, 6, 45, 250, 10, 25, 50, 6, 35, -3],
  ['Pagode Ao Vivo', 'Pagode', 'Palco: presença forte e ambiência ampla', 66, 60, 50, 60, 70, -22, 6, 50, 0, 0, 38, 80, 4, 40, -3],
  ['Pagode Acústico', 'Pagode', 'Natural, intimista, pouca compressão', 55, 45, 60, 55, 45, -10, 4, 30, 0, 0, 20, 40, 2, 15, -1],
  ['Pagode Anos 90', 'Pagode', 'Calor analógico, médios redondos', 50, 45, 75, 40, 55, -17, 4, 30, 200, 8, 28, 55, -1, 50, -3],
  ['Samba de Raiz', 'Pagode', 'Orgânico, roda de samba', 50, 50, 60, 45, 55, -12, 4, 35, 0, 0, 25, 50, 1, 20, -2],
  ['Pagodão Baiano', 'Pagode', 'Energia de trio, punch e brilho', 64, 58, 45, 65, 72, -24, 6, 40, 150, 10, 18, 40, 6, 60, -4],
];

const KEYS = ['clean', 'clarity', 'warmth', 'air', 'presence', 'comp', 'deess', 'width', 'delay', 'time', 'reverb', 'size', 'bright', 'intensity', 'output'] as const;

export const PRESETS: Preset[] = ROWS.map(([name, category, description, ...v]) => ({
  name,
  category,
  description,
  params: Object.fromEntries(KEYS.map((k, i) => [k, v[i]])) as Params,
}));
