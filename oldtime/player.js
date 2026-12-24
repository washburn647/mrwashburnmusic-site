/* Plays a tune's recordings together: each decoded whole and started on the same sample, so
   they never drift apart and can start anywhere, each through its own volume and a place in the
   room (the jam's seats). A compressor keeps the whole from clipping when sliders go up.
   Also keeps how loud each recording is over time, so the jam knows who is playing. */

import { INSTRUMENTS, DEFAULT_LEVEL } from './clean.js';

const PAN = { fiddle: 0, guitar: 0.35, banjo: -0.35, bass: 0.17, dulcimer: -0.17 };
const STEP = 0.05;   // seconds per loudness reading

/* A slider's level (0 to 1) as a gain: the recording as it is at DEFAULT_LEVEL, twice as
   loud at the top. */
export const gainOf = (v) => (v <= 0 ? 0 : (v / DEFAULT_LEVEL) ** 2);

export class Mixer {
  constructor() {
    this.ctx = null;
    this.bufs = {};
    this.env = {};
    this.gains = {};
    this.panners = {};
    this.pans = {};
    this.levels = {};
    this.sources = [];
    this.pos = 0;
    this.startedAt = 0;
    this.playing = false;
    this.duration = 0;
    this.loadId = 0;
    this.onended = null;
  }

  audio() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.comp = this.ctx.createDynamicsCompressor();
      this.comp.threshold.value = -3;
      this.comp.knee.value = 6;
      this.comp.ratio.value = 12;
      this.comp.attack.value = 0.003;
      this.comp.release.value = 0.25;
      this.comp.connect(this.ctx.destination);
      for (const inst of INSTRUMENTS) {
        const g = this.ctx.createGain();
        g.gain.value = gainOf(this.levels[inst] ?? DEFAULT_LEVEL);
        let out = g;
        if (this.ctx.createStereoPanner) {
          const p = this.ctx.createStereoPanner();
          p.pan.value = this.pans?.[inst] ?? PAN[inst];
          g.connect(p);
          out = p;
          this.panners[inst] = p;
        }
        out.connect(this.comp);
        this.gains[inst] = g;
      }
    }
    return this.ctx;
  }

  /* Loads a tune's recordings (files: { inst: url }). progress(0..1) as they come. Resolves
     to the instruments that loaded; a newer load makes an older one give up. */
  async load(files, progress = () => {}) {
    const id = ++this.loadId;
    this.stop();
    this.bufs = {};
    this.env = {};
    this.pos = 0;
    this.duration = 0;
    const ctx = this.audio();
    const list = Object.entries(files);
    let done = 0;
    const tick = () => progress(Math.min(1, ++done / (list.length * 2)));
    const bytes = await Promise.all(list.map(async ([inst, url]) => {
      try {
        const r = await fetch(url);
        if (!r.ok) throw new Error(String(r.status));
        const b = await r.arrayBuffer();
        tick();
        return [inst, b];
      } catch (e) {
        tick();
        return [inst, null];
      }
    }));
    for (const [inst, b] of bytes) {
      if (id !== this.loadId) return null;
      if (b) {
        try {
          const buf = mono(ctx, await decode(ctx, b));
          this.bufs[inst] = buf;
          this.env[inst] = loudness(buf);
          this.duration = Math.max(this.duration, buf.duration);
        } catch (e) { /* a file that won't decode is left out */ }
      }
      tick();
    }
    return id === this.loadId ? Object.keys(this.bufs) : null;
  }

  /* The time in the recording that is being heard now: where it started from, until the
     sound gets out. */
  time() {
    if (!this.playing) return this.pos;
    const late = (this.ctx.outputLatency || 0) + (this.ctx.baseLatency || 0);
    return Math.max(this.pos, Math.min(this.duration, this.ctx.currentTime - this.startedAt - late));
  }

  play() {
    const ctx = this.audio();
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older browsers */ }
    ctx.resume?.();
    if (this.playing || !Object.keys(this.bufs).length) return;
    if (this.pos >= this.duration - 0.05) this.pos = 0;
    const t0 = ctx.currentTime + 0.06;
    this.sources = [];
    for (const [inst, buf] of Object.entries(this.bufs)) {
      if (this.pos >= buf.duration) continue;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.gains[inst]);
      src.start(t0, this.pos);
      this.sources.push(src);
    }
    this.startedAt = t0 - this.pos;
    this.playing = true;
    clearTimeout(this.endTimer);
    this.endTimer = setTimeout(() => this.ended(), (this.duration - this.pos + 0.2) * 1000);
  }

  ended() {
    if (!this.playing) return;
    if (this.ctx.currentTime - this.startedAt < this.duration - 0.02) {
      this.endTimer = setTimeout(() => this.ended(), 100);
      return;
    }
    this.stop();
    this.pos = this.duration;
    this.onended?.();
  }

  stop() {
    clearTimeout(this.endTimer);
    for (const s of this.sources) { try { s.stop(); } catch (e) { /* not started */ } }
    this.sources = [];
    this.playing = false;
  }

  pause() {
    if (!this.playing) return;
    this.pos = this.time();
    this.stop();
  }

  seek(t) {
    const was = this.playing;
    this.stop();
    this.pos = Math.max(0, Math.min(this.duration, t));
    if (was) this.play();
  }

  level(inst, v) {
    this.levels[inst] = v;
    const g = this.gains[inst];
    if (g) g.gain.setTargetAtTime(gainOf(v), this.ctx.currentTime, 0.03);
  }

  /* Where in the room an instrument is: -1 left to 1 right. */
  pan(inst, v) {
    this.pans[inst] = v;
    if (this.panners[inst]) this.panners[inst].pan.value = v;
  }

  /* Is the instrument's recording sounding at time t? */
  sounding(inst, t) {
    const e = this.env[inst];
    if (!e) return false;
    const i = Math.floor(t / STEP);
    for (let k = Math.max(0, i - 2); k <= Math.min(e.length - 1, i + 2); k++) if (e[k]) return true;
    return false;
  }
}

function decode(ctx, bytes) {
  return new Promise((resolve, reject) => {
    const p = ctx.decodeAudioData(bytes, resolve, reject);
    if (p && p.then) p.then(resolve, reject);
  });
}

/* One channel: a stereo recording's two, together. */
function mono(ctx, buf) {
  if (buf.numberOfChannels === 1) return buf;
  const out = ctx.createBuffer(1, buf.length, buf.sampleRate);
  const o = out.getChannelData(0);
  const n = buf.numberOfChannels;
  for (let c = 0; c < n; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) o[i] += d[i] / n;
  }
  return out;
}

/* When the recording has sound in it: 1 for each STEP that is loud enough, next to the
   loudest parts of this recording (a quiet instrument still counts as playing). */
export function loudness(buf) {
  const d = buf.getChannelData(0);
  const step = Math.max(1, Math.round(buf.sampleRate * STEP));
  const n = Math.ceil(d.length / step);
  const rms = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    let sum = 0;
    const end = Math.min(d.length, (k + 1) * step);
    for (let i = k * step; i < end; i += 4) sum += d[i] * d[i];
    rms[k] = Math.sqrt(sum / Math.max(1, (end - k * step) / 4));
  }
  const sorted = Array.from(rms).sort((a, b) => a - b);
  const loud = sorted[Math.floor(sorted.length * 0.9)] || 0;
  const floor = Math.max(0.004, loud * 0.12);
  return Uint8Array.from(rms, (v) => (v > floor ? 1 : 0));
}
