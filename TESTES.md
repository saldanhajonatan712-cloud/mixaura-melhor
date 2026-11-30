# Mix Aura — Registro de testes (atualização IA AURA / DSP)

## Executados de verdade
- Compilação/typecheck: OK.
- DSP CLEAN (worklet, simulado em Node com sinal sintético, amount 70%):
  ruído sozinho -58.7 dB → -73.0 dB; voz -13.5 dB → -13.5 dB (sem perda); pausa após a voz -58.7 → -70.6 dB; clique de 0.60 → 0.001.
- De-esser dinâmico (depth 8 dB): vogal 300 Hz inalterada (-13.5 → -13.5); sibilante 8 kHz -17.0 → -19.7 dB.
- Parser offline de comandos: "presença 60", "ligar mágica em 40", "mais brilho", "desligar clean", "carregar preset…", "zerar tudo" (pede confirmação), "salvar preset…" → ações corretas.
- 32 presets: arquivo presets.ts não foi alterado.

## NÃO testados (exigem navegador real, microfone e pessoa)
- Microfone da IA (Web Speech API) e respostas faladas — implementados; dependem do navegador (Chrome/Edge/Safari; Firefox não tem reconhecimento de voz).
- Respostas da OpenAI — a última tentativa retornou "429 sem créditos"; sem créditos, a AURA cai no modo offline local.
- Escuta com voz real em níveis diferentes, latência, CPU/memória e compatibilidade entre navegadores.

## Limitações conhecidas
- Redução de ruído é por expansor + redução dinâmica de chiado (não espectral), para não "robotizar" a voz.
- Cores do dragão são efeitos de cor aplicados sobre a imagem original, não partes pintadas separadamente.
- O botão CLEAN continua sendo o bypass de comparação (como já era); o knob CLEAN é que faz HPF + redução de ruído + expansor + de-click.

## Rodada: visual dos controles + voz neural
- Typecheck: OK. presets.ts, engine.ts e params.ts sem alterações nesta rodada (sem regressão de áudio).
- Knobs: mesmo componente, mesmas props e mesma lógica de arrastar/roda/teclado/duplo-clique; só o desenho mudou (metal escovado, escala gravada, ponteiro que gira pelo valor real).
- Voz neural (OpenAI gpt-4o-mini-tts, voz "shimmer", instruções pt-BR suaves): chamada real retornou 429 "sem créditos". Sem créditos, a AURA usa automaticamente a melhor voz pt-BR do navegador (prioriza vozes "Natural"/Google), que NÃO tem a mesma naturalidade.
- Não validado aqui (precisa de pessoa + navegador): microfone com permissão, qualidade da voz, celular/desktop visual.

## Rodada: exportação ZIP
- Causa dos problemas: o ZIP antigo era montado sem filtro e levava `.env.local`, `dist/` e `.tsbuildinfo`. Ele também não tinha nenhum VST3, porque nenhum plugin VST3 foi compilado (não existe compilador JUCE/Windows aqui).
- Agora: `scripts/package.py` monta o ZIP a partir de uma lista fixa de arquivos, testa o CRC, extrai numa pasta limpa e compara o SHA-256 de cada arquivo com o original. Se algum teste falhar, ele aborta sem substituir o ZIP anterior.
- Botão de download: baixa o arquivo, confere a assinatura ZIP e o tamanho, e só depois salva e mostra a mensagem de sucesso.
