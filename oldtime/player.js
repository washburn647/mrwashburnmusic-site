/* Plays a tune's recordings together: each decoded whole and started on the same sample, so
   they never drift apart and can start anywhere, each through its own volume and a place in the
   room (the jam's seats). A compressor keeps the whole from clipping when sliders go up.
   They play at any speed (speed: 1 as recorded, 0.5 half as fast) without changing pitch, on
   the audio thread (stretch.js). A browser without that (no AudioWorklet) plays them as
   recorded, as buffers (canSlow is false).
   Also keeps how loud each recording is over time, so the jam knows who is playing.
   A tune recorded rep by rep (reps.js) plays its reps in their order (load's reps), for as long as it
   goes, till end() brings the outros. Without AudioWorklet it plays its recordings as they are. */

import { INSTRUMENTS, DEFAULT_LEVEL } from './clean.js';
import { planOf, lengthOf, sourceAt, endAt, repAt } from './reps.js';

export const SPEEDS = [0.5, 0.6, 0.7, 0.75, 0.8, 0.85, 0.9, 1, 1.1, 1.2];

const PAN = { fiddle: 0, guitar: 0.35, banjo: -0.35, bass: 0.17, dulcimer: -0.17 };
const STEP = 0.05;   // seconds per loudness reading

/* A slider's level (0 to 1) as a gain: the recording as it is at DEFAULT_LEVEL, twice as
   loud at the top. */
export const gainOf = (v) => (v <= 0 ? 0 : (v / DEFAULT_LEVEL) ** 2);

export class Mixer {
  constructor() {
    this.ctx = null;
    this.bufs = {};
    this.lens = {};
    this.env = {};
    this.speed = 1;
    this.t0 = 0;
    this.node = null;
    this.worklet = null;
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
    this.plan = null;      // a rep tune's order (reps.js), while it plays that way
    this.tune = null;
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
      // The recordings at any speed, on the audio thread; or else as buffers.
      this.worklet = (async () => {
        try {
          if (!this.ctx.audioWorklet || typeof AudioWorkletNode !== 'function') return false;
          await this.ctx.audioWorklet.addModule(new URL('./stretch.js', import.meta.url));
          this.node = new AudioWorkletNode(this.ctx, 'oldtime-stretch', {
            numberOfInputs: 0, numberOfOutputs: INSTRUMENTS.length, outputChannelCount: INSTRUMENTS.map(() => 1),
          });
          INSTRUMENTS.forEach((inst, i) => this.node.connect(this.gains[inst], i));
          return true;
        } catch (e) {
          this.node = null;
          return false;
        }
      })();
    }
    return this.ctx;
  }

  /* Whether it can play slower or faster (once a tune has loaded). */
  get canSlow() { return !!this.node; }

  /* Loads a tune's recordings (files: { inst: url }). progress(0..1) as they come. Resolves
     to the instruments that loaded; a newer load makes an older one give up. tune: one recorded
     rep by rep (clean.js's reps), to play that way. */
  async load(files, progress = () => {}, tune = null) {
    const id = ++this.loadId;
    this.stop();
    this.plan = null;
    this.tune = tune?.reps ? tune : null;
    this.node?.port.postMessage({ plan: null });
    this.bufs = {};
    this.lens = {};
    this.env = {};
    this.pos = 0;
    this.duration = 0;
    const ctx = this.audio();
    const slow = await this.worklet;
    const stems = INSTRUMENTS.map(() => null);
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
          const data = mono(await decode(ctx, b));
          this.env[inst] = loudness(data, ctx.sampleRate);
          this.lens[inst] = data.length / ctx.sampleRate;
          this.duration = Math.max(this.duration, this.lens[inst]);
          if (slow) stems[INSTRUMENTS.indexOf(inst)] = data;
          else {
            const buf = ctx.createBuffer(1, data.length, ctx.sampleRate);
            buf.copyToChannel(data, 0);
            this.bufs[inst] = buf;
          }
        } catch (e) { /* a file that won't decode is left out */ }
      }
      tick();
    }
    if (id !== this.loadId) return null;
    // The recordings go over to the audio thread (moved, not copied).
    if (slow) this.node.port.postMessage({ load: stems }, stems.filter(Boolean).map((d) => d.buffer));
    this.deal();
    return Object.keys(this.lens);
  }

  /* A rep tune's reps in a new order, from the intro, with no End yet. */
  deal() {
    if (!this.tune || !this.node) return;
    this.plan = planOf(this.tune);
    this.node.port.postMessage({ plan: this.plan });
    this.duration = lengthOf(this.plan);
  }

  /* Is it a rep tune, playing that way? */
  get looping() { return !!this.plan; }
  /* The rep it's on, or that End made the outro (-1: none yet). */
  get rep() { return this.plan ? repAt(this.plan, this.time()) : 0; }
  get ending() { return this.plan ? this.plan.end : -1; }

  /* End: the outros, at the start of a rep soon. Again, before they've begun: on as before. */
  end() {
    const p = this.plan;
    if (!p) return -1;
    const t = this.time();
    if (p.end >= 0 && repAt(p, t) < p.end) p.end = -1;
    else if (p.end < 0) p.end = endAt(p, t);
    else return p.end;
    this.node.port.postMessage({ end: p.end });
    this.duration = lengthOf(p);
    if (this.playing) {
      clearTimeout(this.endTimer);
      this.endTimer = setTimeout(() => this.ended(), ((this.duration - t) / this.speed + 0.2) * 1000);
    }
    return p.end;
  }

  /* The time in the recording that is being heard now: where it started from, until the
     sound gets out. */
  time() {
    if (!this.playing) return this.pos;
    const late = (this.ctx.outputLatency || 0) + (this.ctx.baseLatency || 0);
    return Math.max(this.pos, Math.min(this.duration, this.pos + (this.ctx.currentTime - this.t0 - late) * this.speed));
  }

  /* When (on the audio context's clock) the recordings reach t seconds, while playing. */
  when(t) { return this.t0 + (t - this.pos) / this.speed; }

  play() {
    const ctx = this.audio();
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older browsers */ }
    ctx.resume?.();
    if (this.playing || !Object.keys(this.lens).length) return;
    if (this.pos >= this.duration - 0.05) { this.pos = 0; this.deal(); }
    const t0 = ctx.currentTime + 0.06;
    this.sources = [];
    if (this.node) this.node.port.postMessage({ play: { at: t0, pos: this.pos, speed: this.speed } });
    else {
      for (const [inst, buf] of Object.entries(this.bufs)) {
        if (this.pos >= buf.duration) continue;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(this.gains[inst]);
        src.start(t0, this.pos);
        this.sources.push(src);
      }
    }
    this.t0 = t0;
    this.startedAt = t0 - this.pos / this.speed;
    this.playing = true;
    clearTimeout(this.endTimer);
    this.endTimer = setTimeout(() => this.ended(), ((this.duration - this.pos) / this.speed + 0.2) * 1000);
  }

  /* Slower or faster (SPEEDS), going on from where it is. */
  setSpeed(v) {
    const speed = this.node ? Math.max(0.25, Math.min(2, v)) : 1;
    if (speed === this.speed) return;
    const was = this.playing;
    if (was) this.pause();
    this.speed = speed;
    if (was) this.play();
  }

  ended() {
    if (!this.playing) return;
    if (this.pos + (this.ctx.currentTime - this.t0) * this.speed < this.duration - 0.02) {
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
    if (this.playing) this.node?.port.postMessage({ stop: true });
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
    if (this.plan) t = sourceAt(this.plan, INSTRUMENTS.indexOf(inst), t);
    if (t < 0) return false;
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

/* One channel, a stereo recording's two together, as its own Float32Array. */
function mono(buf) {
  const o = new Float32Array(buf.length);
  const n = buf.numberOfChannels;
  for (let c = 0; c < n; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) o[i] += d[i] / n;
  }
  return o;
}

/* When the recording (d, at rate samples a second) has sound in it: 1 for each STEP that is
   loud enough, next to the loudest parts of this recording (a quiet instrument still counts as
   playing). */
export function loudness(d, rate) {
  const step = Math.max(1, Math.round(rate * STEP));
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
