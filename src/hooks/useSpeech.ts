import { useEffect, useRef, useState } from 'react';
import { speakAura } from '../lib/ai.functions';

export type MicState = 'idle' | 'listening' | 'unsupported' | 'denied' | 'error';

type Rec = {
  lang: string; interimResults: boolean; continuous: boolean;
  start: () => void; stop: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

/** Browser speech recognition (pt-BR) + spoken replies. Runs locally in the browser; no audio leaves except via the browser's own service. */
export function useSpeech(onFinal: (text: string) => void) {
  const [state, setState] = useState<MicState>('idle');
  const [interim, setInterim] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const rec = useRef<Rec | null>(null);
  const cb = useRef(onFinal);
  cb.current = onFinal;

  useEffect(() => () => rec.current?.stop(), []);

  const toggle = () => {
    if (state === 'listening') { rec.current?.stop(); return; }
    const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) { setState('unsupported'); return; }
    audio.current?.pause(); window.speechSynthesis?.cancel();
    const r = new Ctor();
    r.lang = 'pt-BR'; r.interimResults = true; r.continuous = false;
    r.onresult = e => {
      let fin = '', mid = '';
      for (let i = e.resultIndex; i < e.results.length; i++) (e.results[i].isFinal ? (fin += e.results[i][0].transcript) : (mid += e.results[i][0].transcript));
      setInterim(mid);
      if (fin.trim()) { setInterim(''); cb.current(fin); }
    };
    r.onerror = e => setState(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'denied' : e.error === 'no-speech' || e.error === 'aborted' ? 'idle' : 'error');
    r.onend = () => { setInterim(''); setState(s => (s === 'listening' ? 'idle' : s)); };
    rec.current = r;
    try { r.start(); setState('listening'); } catch { setState('error'); }
  };

  const audio = useRef<HTMLAudioElement | null>(null);
  const [engine, setEngine] = useState<'neural' | 'browser' | null>(null);
  const stopVoice = () => { audio.current?.pause(); window.speechSynthesis?.cancel(); setSpeaking(false); };

  /** Fallback: best local voice (prefers neural "Natural"/Google pt-BR voices), sentence by sentence so nothing gets cut. */
  const browserSpeak = (text: string) => {
    const synth = window.speechSynthesis;
    if (!synth) { setSpeaking(false); return; }
    const voices = synth.getVoices().filter(v => v.lang.replace('_', '-').toLowerCase().startsWith('pt-br'));
    const rank = (v: SpeechSynthesisVoice) => (/natural|neural|online/i.test(v.name) ? 3 : 0) + (/google/i.test(v.name) ? 2 : 0) + (/francisca|thalita|luciana|maria/i.test(v.name) ? 1 : 0);
    const voice = voices.sort((x, y) => rank(y) - rank(x))[0];
    const parts = text.match(/[^.!?]+[.!?]*/g) ?? [text];
    synth.cancel();
    parts.forEach((part, i) => {
      const u = new SpeechSynthesisUtterance(part.trim());
      u.lang = 'pt-BR'; u.rate = 1.02; u.pitch = 1;
      if (voice) u.voice = voice;
      if (i === 0) u.onstart = () => setSpeaking(true);
      if (i === parts.length - 1) u.onend = u.onerror = () => setSpeaking(false);
      synth.speak(u);
    });
  };

  const speak = async (text: string) => {
    if (!voiceOn || typeof window === 'undefined') return;
    const clean = text.replace(/[⚠✨🎛🐉🔥🎨📂💾↺⏳🎙🔊]/gu, '').trim().slice(0, 800);
    if (!clean) return;
    stopVoice();
    setSpeaking(true);
    try {
      const { audio: b64 } = await speakAura({ data: { text: clean } });
      const el = new Audio(`data:audio/mpeg;base64,${b64}`);
      audio.current = el;
      el.onended = el.onerror = () => setSpeaking(false);
      await el.play();
      setEngine('neural');
    } catch {
      setEngine('browser');
      browserSpeak(clean);
    }
  };

  return { state, interim, speaking, voiceOn, setVoiceOn: (v: boolean) => { if (!v) stopVoice(); setVoiceOn(v); }, toggle, speak, engine };
}
