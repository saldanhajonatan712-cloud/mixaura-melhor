/**
 * AudioWorklet DSP that the Web Audio built-in nodes can't do. Runs on the audio thread.
 *  - mode "clean": downward expander (with noise-floor tracking + hold, so words aren't cut),
 *    dynamic hiss reduction (only between phrases) and de-click (spike interpolation).
 *  - mode "deess": dynamic split-band de-esser (only attenuates the >5.5 kHz band while sibilance dominates).
 * Loaded from a Blob URL so it ships with the app bundle.
 */
export const WORKLET_SRC = /* js */ `
const dB = v => Math.pow(10, v / 20);
const coef = (ms) => Math.exp(-1 / (sampleRate * ms / 1000));
class AuraDyn extends AudioWorkletProcessor {
  constructor(o) {
    super();
    this.mode = o.processorOptions.mode;
    this.p = { amount: 0.6, depth: 4 };
    this.port.onmessage = e => Object.assign(this.p, e.data);
    this.env = 0; this.floor = 0.003; this.g = 1; this.hold = 0; this.hg = 1;
    this.lp = [0, 0]; this.prev = [0, 0]; this.prev2 = [0, 0]; this.dev = [0.001, 0.001];
    this.eHi = 0; this.eFull = 0; this.hiG = 1; this.grMax = 0; this.tick = 0;
    this.aAtk = coef(1); this.aRel = coef(80); this.gOpen = coef(2); this.gClose = coef(140);
    this.lpC = 1 - Math.exp(-2 * Math.PI * (this.mode === 'clean' ? 5000 : 5500) / sampleRate);
    this.holdLen = Math.floor(sampleRate * 0.08);
  }
  process(inputs, outputs) {
    const inp = inputs[0], out = outputs[0];
    if (!inp || !inp.length) return true;
    const n = inp[0].length, ch = Math.min(inp.length, out.length);
    if (this.mode === 'clean') this.clean(inp, out, n, ch); else this.deess(inp, out, n, ch);
    return true;
  }
  clean(inp, out, n, ch) {
    const a = Math.max(0, Math.min(1, this.p.amount));
    const ratio = 1 + 2 * a, range = dB(-18 * a), hissFloor = 1 - 0.55 * a;
    for (let i = 0; i < n; i++) {
      let x = 0;
      for (let c = 0; c < ch; c++) x += Math.abs(inp[c][i]);
      x /= ch;
      this.env = x > this.env ? this.aAtk * this.env + (1 - this.aAtk) * x : this.aRel * this.env + (1 - this.aRel) * x;
      // noise floor: drops quickly, rises very slowly (~speech never drags it up)
      this.floor += (this.env - this.floor) * (this.env < this.floor ? 0.002 : 0.000004);
      this.floor = Math.max(1e-5, Math.min(0.05, this.floor));
      const thr = this.floor * 4;
      let target = 1;
      if (this.env >= thr) this.hold = this.holdLen;
      else if (this.hold > 0) this.hold--;
      else target = Math.max(range, Math.pow(this.env / thr, ratio - 1));
      const k = target > this.g ? this.gOpen : this.gClose;
      this.g = k * this.g + (1 - k) * target;
      const hTarget = this.g < 0.98 ? hissFloor : 1;
      this.hg += (hTarget - this.hg) * 0.0005;
      for (let c = 0; c < ch; c++) {
        let s = inp[c][i];
        if (a > 0.05) { // de-click: replace samples that jump far beyond the recent slope
          const pred = 2 * this.prev[c] - this.prev2[c];
          const d = Math.abs(s - pred);
          if (d > 8 * this.dev[c] && d > 0.03) s = this.prev[c] + Math.sign(s - this.prev[c]) * Math.min(Math.abs(s - this.prev[c]), 3 * this.dev[c]);
          this.dev[c] = 0.999 * this.dev[c] + 0.001 * Math.max(1e-4, d);
        }
        this.prev2[c] = this.prev[c]; this.prev[c] = s;
        this.lp[c] += this.lpC * (s - this.lp[c]);
        out[c][i] = (this.lp[c] + (s - this.lp[c]) * this.hg) * this.g;
      }
    }
    for (let c = ch; c < out.length; c++) out[c].set(out[0]);
  }
  deess(inp, out, n, ch) {
    const depth = Math.max(0, Math.min(12, this.p.depth));
    for (let i = 0; i < n; i++) {
      let hi = 0, full = 0;
      for (let c = 0; c < ch; c++) { const s = inp[c][i]; this.lp[c] += this.lpC * (s - this.lp[c]); hi += Math.abs(s - this.lp[c]); full += Math.abs(s); }
      this.eHi = hi > this.eHi ? this.aAtk * this.eHi + (1 - this.aAtk) * hi : this.aRel * this.eHi + (1 - this.aRel) * hi;
      this.eFull = full > this.eFull ? this.aAtk * this.eFull + (1 - this.aAtk) * full : this.aRel * this.eFull + (1 - this.aRel) * full;
      const r = this.eHi / (this.eFull + 1e-6);
      const gr = r > 0.4 ? Math.min(depth, 20 * Math.log10(r / 0.4) * 2.5) : 0;
      const t = dB(-gr);
      this.hiG += (t - this.hiG) * (t < this.hiG ? 0.02 : 0.002);
      this.grMax = Math.max(this.grMax, gr);
      for (let c = 0; c < ch; c++) { const s = inp[c][i]; out[c][i] = this.lp[c] + (s - this.lp[c]) * this.hiG; }
    }
    for (let c = ch; c < out.length; c++) out[c].set(out[0]);
    if (++this.tick % 40 === 0) { this.port.postMessage({ gr: this.grMax }); this.grMax = 0; }
  }
}
registerProcessor('aura-dyn', AuraDyn);
`;
