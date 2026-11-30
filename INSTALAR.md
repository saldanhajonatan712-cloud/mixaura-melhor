# Mix Aura — conteúdo do pacote e como usar

**Este pacote é o código-fonte da versão web do Mix Aura (React + Web Audio).**
Ele NÃO contém um plugin VST3 compilado (`.vst3`), porque nenhum binário VST3 foi compilado neste projeto:
o ambiente de desenvolvimento do Zite não tem JUCE/VST3 SDK nem compilador Windows (MSVC).
Por isso o pacote não é instalável numa DAW, e nenhuma compatibilidade com Windows 64 bits/DAWs é declarada.

## Usar a versão web
A forma suportada é pelo link publicado do app no Zite. O código depende do monorepo do Zite
(pacotes `zitejs` e `@project/components`), então ele não roda sozinho com `npm install` fora do Zite;
este ZIP serve como cópia de segurança e referência do código.

## Caminho para um VST3 real (Windows 64 bits)
O DSP em `src/audio/` (engine.ts, worklet.ts, params.ts, presets.ts) é a referência para portar para C++/JUCE.
Um VST3 instalável teria esta estrutura, gerada pelo build JUCE/CMake no Windows:
```
Mix Aura.vst3/
  Contents/
    x86_64-win/Mix Aura.vst3   (DLL)
    Resources/moduleinfo.json
```
instalado em `C:\Program Files\Common Files\VST3\`.
