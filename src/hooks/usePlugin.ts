import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { AudioEngine } from '../audio/engine';
import { DEFAULT_PARAMS, type ParamKey, type Params } from '../audio/params';
import { PRESETS, type Preset } from '../audio/presets';

const USER_KEY = 'mixaura.userPresets';

export function usePlugin() {
  const [engine, setEngine] = useState<AudioEngine | null>(null);
  const [params, setParams] = useState<Params>(PRESETS[0].params);
  const [presetName, setPresetName] = useState(PRESETS[0].name);
  const [magic, setMagic] = useState(60);
  const [magicOn, setMagicOn] = useState(false);
  const [clean, setClean] = useState(false);
  const [power, setPower] = useState(true);
  const [inputDb, setInputDb] = useState(0);
  const [masterDb, setMasterDb] = useState(-3);
  const [slots, setSlots] = useState<{ A: { name: string; params: Params } | null; B: { name: string; params: Params } | null; active: 'A' | 'B' | null }>({ A: null, B: null, active: null });
  const [userPresets, setUserPresets] = useState<Preset[]>([]);
  const [source, setSource] = useState<'none' | 'mic' | 'file'>('none');
  const [fileName, setFileName] = useState('');
  const [playing, setPlaying] = useState(false);
  const audioEl = useRef<HTMLAudioElement | null>(null);
  const elSource = useRef<MediaElementAudioSourceNode | null>(null);
  const micStream = useRef<MediaStream | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => { try { setUserPresets(JSON.parse(localStorage.getItem(USER_KEY) || '[]')); } catch { /* ignore */ } }, []);

  const ensure = useCallback(() => {
    if (engine) { void engine.ctx.resume(); return engine; }
    const e = new AudioEngine();
    setEngine(e);
    return e;
  }, [engine]);

  useEffect(() => { if (engine) { engine.setParams(params, magic / 100, magicOn); setVersion(v => v + 1); } }, [engine, params, magic, magicOn]);
  useEffect(() => { engine?.setBypass(clean || !power); }, [engine, clean, power]);
  useEffect(() => { engine?.setInputDb(inputDb); }, [engine, inputDb]);
  useEffect(() => { engine?.setMasterDb(masterDb); }, [engine, masterDb]);

  const stopMic = () => { micStream.current?.getTracks().forEach(t => t.stop()); micStream.current = null; };

  const startMic = async () => {
    const e = ensure();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      audioEl.current?.pause();
      stopMic();
      micStream.current = stream;
      e.connectSource(e.ctx.createMediaStreamSource(stream));
      setSource('mic');
      setPlaying(true);
      toast('Microfone ativo — use fones de ouvido para evitar microfonia.');
    } catch {
      toast.error('Não foi possível acessar o microfone.');
    }
  };

  const loadFile = (file: File) => {
    const e = ensure();
    stopMic();
    if (!audioEl.current) {
      audioEl.current = new Audio();
      audioEl.current.loop = true;
      audioEl.current.onplay = () => setPlaying(true);
      audioEl.current.onpause = () => setPlaying(false);
    }
    if (!elSource.current) elSource.current = e.ctx.createMediaElementSource(audioEl.current);
    audioEl.current.src = URL.createObjectURL(file);
    e.connectSource(elSource.current);
    setSource('file');
    setFileName(file.name);
    void audioEl.current.play();
  };

  const togglePlay = () => {
    ensure();
    if (source === 'file' && audioEl.current) { if (audioEl.current.paused) void audioEl.current.play(); else audioEl.current.pause(); }
    else if (source === 'mic') { stopMic(); engine?.disconnectSource(); setSource('none'); setPlaying(false); }
  };

  const setParam = (k: ParamKey, v: number) => setParams(p => ({ ...p, [k]: v }));
  const patchParams = (patch: Partial<Params>) => { setParams(p => ({ ...p, ...patch })); setPresetName(n => (n.endsWith(' (IA)') ? n : `${n} (IA)`)); };
  const pick = (p: Preset) => { setParams(p.params); setPresetName(p.name); setSlots(s => ({ ...s, active: null })); };
  const allPresets = [...PRESETS, ...userPresets];
  const step = (d: number) => {
    const i = allPresets.findIndex(p => p.name === presetName);
    pick(allPresets[(i + d + allPresets.length) % allPresets.length]);
  };

  const storeSlot = (slot: 'A' | 'B') => { setSlots(s => ({ ...s, [slot]: { name: presetName, params }, active: slot })); toast(`Configuração atual salva em ${slot}`); };
  const recallSlot = (slot: 'A' | 'B') => {
    const s = slots[slot];
    if (!s) return storeSlot(slot);
    setParams(s.params); setPresetName(s.name); setSlots(x => ({ ...x, active: slot }));
  };

  const saveUser = (name: string) => {
    const p: Preset = { name, category: 'Trap & Rap', description: 'Preset do usuário', params };
    const next = [...userPresets.filter(u => u.name !== name), p];
    setUserPresets(next);
    localStorage.setItem(USER_KEY, JSON.stringify(next));
    setPresetName(name);
    toast.success(`Preset "${name}" salvo`);
  };

  const reset = () => { setParams(DEFAULT_PARAMS); setPresetName('Init'); };

  return {
    engine, params, setParam, patchParams, allPresets, presetName, pick, step, magic, setMagic, magicOn, setMagicOn, clean, setClean, power, setPower,
    inputDb, setInputDb, masterDb, setMasterDb, slots, storeSlot, recallSlot, userPresets, saveUser, reset,
    source, fileName, playing, startMic, loadFile, togglePlay, version, ensure,
  };
}

export type Plugin = ReturnType<typeof usePlugin>;
