import { applyMagic, DEFAULT_PARAMS, type Params } from './params';
import { WORKLET_SRC } from './worklet';

const dbToGain = (db: number) => Math.pow(10, db / 20);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export type MagicInfo = { active: boolean; voice: boolean; notes: string[]; corrections: { low: number; lowMid: number; highMid: number; high: number; level: number } };

/**
 * Mix Aura DSP chain on the Web Audio API (audio thread, independent of the UI and the AI).
 *
 * input → [bypass | HPF → CLEAN worklet (expander + hiss + de-click) → mud → clarity → warmth → presence
 *          → bright → air → MÁGICA adaptive EQ + auto-level → dynamic de-esser worklet → saturation → comp → makeup]
 *       → dry + delay send + reverb send (pre-HPF, damped) → width (Haas) → output trim → master → limiter → safe clip → out
 */
export class AudioEngine {
  ctx: AudioContext;
  inputGain: GainNode;
  inAnalyser: AnalyserNode;
  outAnalyser: AnalyserNode;
  /** Live MÁGICA analysis (what it detected and what it's correcting). */
  magicInfo: MagicInfo = { active: false, voice: false, notes: [], corrections: { low: 0, lowMid: 0, highMid: 0, high: 0, level: 0 } };
  deessGr = 0;
  workletReady = false;
  private procIn: GainNode;
  private bypassGain: GainNode;
  private eq: Record<'hp' | 'mud' | 'clarity' | 'warmth' | 'presence' | 'deess' | 'bright' | 'brightTame' | 'air', BiquadFilterNode>;
  private adapt: Record<'low' | 'lowMid' | 'highMid' | 'high', BiquadFilterNode>;
  private autoGain: GainNode;
  private cleanSlot: GainNode;
  private deessSlot: GainNode;
  private cleanNode: AudioWorkletNode | null = null;
  private deessNode: AudioWorkletNode | null = null;
  private shaper: WaveShaperNode;
  private satWet: GainNode;
  private satDry: GainNode;
  private comp: DynamicsCompressorNode;
  private makeup: GainNode;
  private delayNode: DelayNode;
  private delaySend: GainNode;
  private feedback: GainNode;
  private convolver: ConvolverNode;
  private reverbSend: GainNode;
  private reverbDamp: BiquadFilterNode;
  private hassDelay: DelayNode;
  private outputTrim: GainNode;
  master: GainNode;
  private limiter: DynamicsCompressorNode;
  private clipper: WaveShaperNode;
  private source: AudioNode | null = null;
  private lastSize = -1;
  private lastIntensity = -1;
  private sizeTimer: ReturnType<typeof setTimeout> | null = null;
  private magicAmt = 0;
  private magicOn = false;
  private lastRaw: Params = DEFAULT_PARAMS;
  private freqBuf: Float32Array<ArrayBuffer>;
  private timeBuf: Float32Array<ArrayBuffer>;
  private rmsSmooth = -60;

  constructor() {
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    this.ctx = ctx;
    const g = (v = 1) => { const n = ctx.createGain(); n.gain.value = v; return n; };
    const f = (type: BiquadFilterType, freq: number, q = 0.9) => {
      const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = freq; n.Q.value = q; return n;
    };

    this.inputGain = g();
    this.inputGain.channelCount = 2;
    this.inputGain.channelCountMode = 'explicit';
    this.inAnalyser = ctx.createAnalyser();
    this.inAnalyser.fftSize = 2048;
    this.inAnalyser.smoothingTimeConstant = 0.85;
    this.freqBuf = new Float32Array(this.inAnalyser.frequencyBinCount);
    this.timeBuf = new Float32Array(this.inAnalyser.fftSize);
    this.procIn = g();
    this.bypassGain = g(0);
    this.eq = {
      hp: f('highpass', 80, 0.707),
      mud: f('peaking', 300, 1.1), // LOW MID
      clarity: f('peaking', 2200, 0.9), // HIGH MID
      warmth: f('lowshelf', 160), // LOW
      presence: f('peaking', 4200, 1.0), // presence band (broad, no harsh peak)
      deess: f('peaking', 7500, 3), // static fallback until the dynamic de-esser loads
      bright: f('highshelf', 6500, 0.6), // HIGH (shelf, starts below AIR)
      brightTame: f('peaking', 3200, 2.5), // controls harshness when BRIGHT is pushed
      air: f('highshelf', 13000, 0.7), // AIR (only above 13 kHz, so it doesn't duplicate BRIGHT)
    };
    this.adapt = {
      low: f('lowshelf', 120),
      lowMid: f('peaking', 350, 1),
      highMid: f('peaking', 3000, 0.9),
      high: f('highshelf', 9000, 0.7),
    };
    this.autoGain = g();
    this.cleanSlot = g();
    this.deessSlot = g();
    this.shaper = ctx.createWaveShaper();
    this.shaper.oversample = '4x';
    this.satWet = g(0);
    this.satDry = g(1);
    const satSum = g();
    this.comp = ctx.createDynamicsCompressor();
    this.comp.knee.value = 10;
    this.makeup = g();

    this.delayNode = ctx.createDelay(1.5);
    this.delaySend = g(0);
    this.feedback = g(0.3);
    const delayTone = f('lowpass', 5500, 0.7);
    const delayHp = f('highpass', 250, 0.7);
    this.convolver = ctx.createConvolver();
    this.reverbSend = g(0);
    const reverbHp = f('highpass', 220, 0.7); // keeps lows out of the reverb so the voice doesn't get muddy
    this.reverbDamp = f('lowpass', 7000, 0.7);
    const fxSum = g();

    const splitter = ctx.createChannelSplitter(2);
    const merger = ctx.createChannelMerger(2);
    this.hassDelay = ctx.createDelay(0.05);
    this.outputTrim = g();
    this.master = g();
    this.outAnalyser = ctx.createAnalyser();
    this.outAnalyser.fftSize = 4096;
    this.outAnalyser.smoothingTimeConstant = 0.78;

    // wiring
    this.inputGain.connect(this.inAnalyser);
    this.inputGain.connect(this.procIn);
    this.inputGain.connect(this.bypassGain);
    const e = this.eq, a = this.adapt;
    this.procIn.connect(e.hp).connect(this.cleanSlot);
    this.cleanSlot.connect(e.warmth).connect(e.mud).connect(e.clarity).connect(e.presence)
      .connect(e.deess).connect(e.bright).connect(e.brightTame).connect(e.air)
      .connect(a.low).connect(a.lowMid).connect(a.highMid).connect(a.high).connect(this.autoGain).connect(this.deessSlot);
    this.deessSlot.connect(this.satDry).connect(satSum);
    this.deessSlot.connect(this.shaper).connect(this.satWet).connect(satSum);
    satSum.connect(this.comp).connect(this.makeup);
    this.makeup.connect(fxSum);
    this.makeup.connect(this.delaySend).connect(delayHp).connect(this.delayNode).connect(delayTone).connect(fxSum);
    delayTone.connect(this.feedback).connect(this.delayNode);
    this.makeup.connect(this.reverbSend).connect(reverbHp).connect(this.convolver).connect(this.reverbDamp).connect(fxSum);
    fxSum.connect(splitter);
    splitter.connect(merger, 0, 0);
    splitter.connect(this.hassDelay, 1).connect(merger, 0, 1);
    merger.connect(this.outputTrim).connect(this.master);
    this.bypassGain.connect(this.master);
    // Output protection: fast limiter at -1.5 dBFS + soft clipper that never exceeds 0 dBFS.
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -1.5;
    this.limiter.knee.value = 0;
    this.limiter.ratio.value = 20;
    this.limiter.attack.value = 0.001;
    this.limiter.release.value = 0.08;
    this.clipper = ctx.createWaveShaper();
    this.clipper.curve = makeSafeClip();
    this.master.connect(this.limiter).connect(this.clipper).connect(this.outAnalyser).connect(ctx.destination);

    this.master.gain.value = dbToGain(-3);
    this.setParams(DEFAULT_PARAMS, 0, false);
    void this.loadWorklets();
    setInterval(() => this.analyzeMagic(), 200);
  }

  private async loadWorklets() {
    try {
      const url = URL.createObjectURL(new Blob([WORKLET_SRC], { type: 'application/javascript' }));
      await this.ctx.audioWorklet.addModule(url);
      URL.revokeObjectURL(url);
      const mk = (mode: string) => new AudioWorkletNode(this.ctx, 'aura-dyn', { processorOptions: { mode }, outputChannelCount: [2] });
      this.cleanNode = mk('clean');
      this.deessNode = mk('deess');
      this.deessNode.port.onmessage = ev => { this.deessGr = (ev.data as { gr: number }).gr; };
      // splice them in: slot → worklet → next stage
      this.cleanSlot.disconnect();
      this.cleanSlot.connect(this.cleanNode).connect(this.eq.warmth);
      this.deessSlot.disconnect();
      const satIn = this.deessSlot;
      this.deessNode.connect(this.satDry);
      this.deessNode.connect(this.shaper);
      satIn.connect(this.deessNode);
      this.workletReady = true;
      this.setParams(this.lastRaw, this.magicAmt, this.magicOn);
    } catch (err) {
      console.warn('Mix Aura: AudioWorklet unavailable, using static CLEAN/de-ess fallback', err);
    }
  }

  connectSource(node: AudioNode) {
    this.source?.disconnect();
    this.source = node;
    node.connect(this.inputGain);
  }

  disconnectSource() {
    this.source?.disconnect();
    this.source = null;
  }

  setBypass(bypass: boolean) {
    const t = this.ctx.currentTime;
    this.procIn.gain.setTargetAtTime(bypass ? 0 : 1, t, 0.03);
    // bypass sits ~3 dB lower than unity so switching doesn't jump in level vs the processed path
    this.bypassGain.gain.setTargetAtTime(bypass ? dbToGain(-3) : 0, t, 0.03);
  }

  setInputDb(db: number) { this.inputGain.gain.setTargetAtTime(dbToGain(db), this.ctx.currentTime, 0.02); }
  setMasterDb(db: number) { this.master.gain.setTargetAtTime(dbToGain(Math.min(6, db)), this.ctx.currentTime, 0.02); }

  setParams(raw: Params, magicAmount: number, magicOn: boolean) {
    this.lastRaw = raw; this.magicAmt = magicAmount; this.magicOn = magicOn;
    const p = magicOn ? applyMagic(raw, magicAmount) : raw;
    const t = this.ctx.currentTime;
    const set = (param: AudioParam, v: number, tc = 0.05) => param.setTargetAtTime(v, t, tc);
    const e = this.eq;
    const c = p.clean / 100;
    // CLEAN = HPF + noise reduction + expander + de-click (the last three in the worklet)
    set(e.hp.frequency, 50 + c * 70);
    this.cleanNode?.port.postMessage({ amount: c });
    set(e.warmth.gain, (p.warmth / 100) * 5); // LOW: body
    set(e.mud.gain, -c * 3 - (p.warmth / 100) * 1.5); // LOW MID: anti-mud follows warmth so the body stays clean
    set(e.clarity.gain, (p.clarity / 100) * 4.5); // HIGH MID: intelligibility
    set(e.presence.gain, (p.presence / 100) * 4.5); // PRESENCE
    if (this.deessNode) { set(e.deess.gain, 0); this.deessNode.port.postMessage({ depth: p.deess }); }
    else set(e.deess.gain, -p.deess * 0.6);
    set(e.bright.gain, p.bright * 0.55); // HIGH
    set(e.brightTame.gain, -Math.max(0, p.bright) * 0.25); // tames 3 kHz harshness when bright goes up
    set(e.air.gain, (p.air / 100) * 5); // AIR

    if (Math.abs(p.intensity - this.lastIntensity) > 0.5) {
      this.lastIntensity = p.intensity;
      this.shaper.curve = makeSatCurve(1 + p.intensity / 15);
    }
    set(this.satWet.gain, (p.intensity / 100) * 0.45);
    set(this.satDry.gain, 1 - (p.intensity / 100) * 0.3);

    // COMPRESSOR: threshold from COMP, ratio grows gently with depth, program-friendly timings, capped makeup
    const depth = -p.comp / 40;
    set(this.comp.threshold, p.comp);
    set(this.comp.ratio, 2 + depth * 2.5);
    set(this.comp.attack, 0.012 - depth * 0.006);
    set(this.comp.release, 0.16);
    set(this.makeup.gain, dbToGain(Math.min(5, -p.comp * 0.22)));

    set(this.delayNode.delayTime, Math.max(0.001, p.delay / 1000), 0.08);
    set(this.delaySend.gain, p.delay < 1 ? 0 : (p.time / 100) * 0.8);
    set(this.feedback.gain, 0.15 + (p.time / 60) * 0.3);
    set(this.reverbSend.gain, (p.reverb / 100) * 0.7);
    set(this.reverbDamp.frequency, 9500 - (p.size / 100) * 4500); // bigger rooms are darker (damping)
    set(this.hassDelay.delayTime, (p.width / 100) * 0.015);
    // Gain staging: compensate the energy added by EQ boosts, saturation, delay and reverb.
    const boost = (p.warmth / 100) * 5 * 0.3 + (p.clarity / 100) * 4.5 * 0.3 + (p.presence / 100) * 4.5 * 0.3 + Math.max(0, p.bright) * 0.55 * 0.3 + (p.air / 100) * 5 * 0.15;
    const fxComp = -boost - (p.intensity / 100) * 1.5 - (p.reverb / 100) * 2 - (p.delay < 1 ? 0 : p.time / 100) * 2.5;
    this.outputTrim.gain.setTargetAtTime(dbToGain(clamp(p.output + fxComp, -30, 6)), t, 0.1);

    if (Math.abs(p.size - this.lastSize) > 1) {
      if (this.sizeTimer) clearTimeout(this.sizeTimer);
      const size = p.size;
      this.sizeTimer = setTimeout(() => { this.lastSize = size; this.convolver.buffer = makeImpulse(this.ctx, 0.4 + (size / 100) * 3.6); }, this.lastSize < 0 ? 0 : 120);
    }
  }

  /** MÁGICA adaptive stage: measures the incoming voice and steers 4 EQ bands + level toward a balanced vocal. */
  private analyzeMagic() {
    const m = this.magicOn ? this.magicAmt : 0;
    const t = this.ctx.currentTime;
    const corr = this.magicInfo.corrections;
    if (m <= 0 || this.ctx.state !== 'running') {
      for (const k of ['low', 'lowMid', 'highMid', 'high'] as const) { corr[k] = 0; this.adapt[k].gain.setTargetAtTime(0, t, 0.4); }
      corr.level = 0; this.autoGain.gain.setTargetAtTime(1, t, 0.4);
      this.magicInfo = { active: false, voice: false, notes: [], corrections: corr };
      return;
    }
    this.inAnalyser.getFloatTimeDomainData(this.timeBuf);
    let sum = 0;
    for (let i = 0; i < this.timeBuf.length; i++) sum += this.timeBuf[i] ** 2;
    const rmsDb = 10 * Math.log10(sum / this.timeBuf.length + 1e-12);
    const voice = rmsDb > -50;
    if (!voice) { this.magicInfo = { ...this.magicInfo, active: true, voice: false }; return; } // hold settings in pauses
    this.rmsSmooth += (rmsDb - this.rmsSmooth) * 0.15;
    this.inAnalyser.getFloatFrequencyData(this.freqBuf);
    const hz = this.ctx.sampleRate / this.inAnalyser.fftSize;
    const band = (lo: number, hi: number) => {
      let s = 0, n = 0;
      for (let i = Math.floor(lo / hz); i <= Math.ceil(hi / hz) && i < this.freqBuf.length; i++) { s += Math.pow(10, this.freqBuf[i] / 10); n++; }
      return 10 * Math.log10(s / Math.max(1, n) + 1e-12);
    };
    const ref = band(500, 1500);
    // Typical balanced vocal tilt relative to the 500–1500 Hz core.
    const target = { low: -3, lowMid: -1, highMid: -9, high: -20 };
    const meas = { low: band(90, 220) - ref, lowMid: band(220, 500) - ref, highMid: band(1800, 4500) - ref, high: band(6000, 12000) - ref };
    const notes: string[] = [];
    const steer = (k: keyof typeof target, maxCut: number, maxBoost: number) => {
      const want = clamp((target[k] - meas[k]) * 0.45, -maxCut, maxBoost) * m;
      corr[k] += (want - corr[k]) * 0.25;
      this.adapt[k].gain.setTargetAtTime(corr[k], t, 0.3);
    };
    steer('low', 4, 3); steer('lowMid', 4, 1.5); steer('highMid', 3, 3.5); steer('high', 3, 3.5);
    if (meas.lowMid - target.lowMid > 3) notes.push('voz embolada → cortando médios-graves');
    if (meas.low - target.low < -4) notes.push('falta corpo → somando graves');
    if (meas.highMid - target.highMid < -3) notes.push('pouca definição → realçando médios-agudos');
    if (meas.highMid - target.highMid > 4) notes.push('médios-agudos agressivos → suavizando');
    if (meas.high - target.high < -4) notes.push('falta brilho → abrindo agudos');
    if (meas.high - target.high > 5) notes.push('agudos em excesso → controlando');
    const lvl = clamp(-20 - this.rmsSmooth, -6, 6) * m;
    corr.level += (lvl - corr.level) * 0.2;
    this.autoGain.gain.setTargetAtTime(dbToGain(corr.level), t, 0.4);
    if (Math.abs(corr.level) > 2) notes.push(corr.level > 0 ? 'nível baixo → subindo' : 'nível alto → reduzindo');
    this.magicInfo = { active: true, voice: true, notes, corrections: corr };
  }

  /** Combined magnitude (dB) of the EQ stage at the given frequencies — the real curve drawn on screen. */
  getEqResponse(freqs: Float32Array<ArrayBuffer>): Float32Array {
    const total = new Float32Array(freqs.length);
    const mag = new Float32Array(freqs.length);
    const phase = new Float32Array(freqs.length);
    for (const filter of [...Object.values(this.eq), ...Object.values(this.adapt)]) {
      filter.getFrequencyResponse(freqs, mag, phase);
      for (let i = 0; i < freqs.length; i++) total[i] += 20 * Math.log10(Math.max(1e-5, mag[i]));
    }
    return total;
  }

  get latencyMs() {
    return ((this.ctx.baseLatency || 0) + ((this.ctx as AudioContext & { outputLatency?: number }).outputLatency || 0)) * 1000;
  }
}

function makeSatCurve(drive: number): Float32Array<ArrayBuffer> {
  const n = 2048;
  const curve = new Float32Array(n);
  const norm = Math.tanh(drive);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    // slight asymmetry adds even harmonics (warmth) without harsh odd-order buzz
    curve[i] = clamp(Math.tanh(drive * (x + 0.08 * x * x)) / norm, -1, 1);
  }
  return curve;
}

function makeImpulse(ctx: AudioContext, seconds: number) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const pre = Math.floor(ctx.sampleRate * 0.015); // short pre-delay keeps the dry voice in front
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = pre; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - (i - pre) / (len - pre), 3.2) * 0.6;
  }
  return buf;
}

/** Unity gain below -2 dBFS, then a soft knee that never exceeds 0 dBFS. */
function makeSafeClip(): Float32Array<ArrayBuffer> {
  const n = 4096;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const a = Math.abs(x);
    curve[i] = a < 0.8 ? x : Math.sign(x) * (0.8 + 0.2 * Math.tanh((a - 0.8) / 0.2));
  }
  return curve;
}
