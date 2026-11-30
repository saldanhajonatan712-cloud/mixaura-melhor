# Mix Aura — Projeto web e plugin VST3

## Como abrir
1. Node.js 20+
2. `npm install` (dependências em package.json: react, three, @tanstack/react-start, lucide-react, tailwind)
3. O projeto roda dentro de um workspace ZiteJS (TanStack Start). Componentes de UI importados de `@project/components` são shadcn/ui padrão.

## Estrutura
- `src/audio/engine.ts` — cadeia DSP real (Web Audio): HPF, EQ (mud, clarity, warmth, presence, de-ess, bright, air), saturação, compressor, delay com feedback, reverb por convolução, largura estéreo (Haas), output, bypass.
- `src/audio/params.ts` — os 16 parâmetros originais + lógica do módulo MÁGICA.
- `src/audio/presets.ts` — 32 presets vocais (valores reais de cada parâmetro).
- `public/mix-aura-art.jpeg` + `src/components/Header.tsx` + `src/components/DragonFire.tsx` — arte original do dragão (imagem de referência), com respiração, brilho dos olhos, jato de fogo animado por partículas saindo da boca (reage ao áudio) e 6 cores aplicadas só ao dragão (`src/dragon/colors.ts`).
- `src/components/` — knobs, medidores, espectro em tempo real, barra de presets, painéis.
- `src/hooks/usePlugin.ts` — estado do plugin, A/B, presets do usuário, fontes (mic/arquivo).
- `Source/` + `CMakeLists.txt` — plugin nativo JUCE, interface MIX AURA e DSP C++; compilação Windows x64 Release e testes DSP pelo workflow do GitHub Actions.

## Pendente (não implementado)
- Dragão com mandíbula/asas/cauda articuladas em 3D: exige um modelo 3D riggeado feito por artista (ex.: .glb); a arte atual é a imagem 2D animada.
- De-esser dinâmico (atual é corte estático em 7.5 kHz).
- Medição de CPU (indisponível no navegador).

## IA AURA
- `src/lib/ai.functions.ts` (servidor) chama a OpenAI com a chave guardada no servidor; nada sensível vai ao navegador.
- `src/ai/actions.ts` executa as ações (knobs, MÁGICA, CLEAN, presets, cores do dragão, fogo, cor de destaque, tamanho dos knobs, animações). Reset e substituição de preset pedem confirmação.
- Se a IA falhar, o áudio e os controles manuais continuam funcionando (o áudio roda 100% local).

## Segurança de áudio
- Limitador (-1.5 dBFS) + soft clipper no final; master inicial -3 dB.
- Compensação automática de ganho para agudos, saturação, delay e reverb; makeup do compressor limitado a +6 dB.
- Mudanças de preset com rampa suave de ganho (sem saltos de volume).
