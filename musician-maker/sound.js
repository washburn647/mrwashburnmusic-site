/* Sound: the site's sampled instruments, the backing groove that grows with the combo,
   pattern calls, cue words and game sound effects. Kyle's recordings (takes on "bum" and in
   syllables, cue words, groove loops) are used wherever they're on the site; anything missing
   or failing to load falls back to a sampled or synthesized stand-in, so the stream always plays. */

import * as samples from '/assets/sounds/samples.js';
import { onsets, ALL, MALL } from './steps.js';
import { TONES } from '/assets/patterns/patterns.js';

let ctx = null;
let master = null;
let fxBus = null; // every sound but the call and the groove: quieted while a call plays (clear)
let grooveBus = null;
let loopBus = null; // Kyle's groove loops, ducked as one
const inst = {};
let kyle = null; // recorded voice, once Kyle's takes are on the site
let loops = {}; // Kyle's groove loops: layer → bpm → { buffer, start, beats }
let grooves = []; // grooves.json, made in the studio's Groove Lab
let G = null; // the groove playing

export const HITS = ['claves', 'log-drum-low', 'log-drum-high', 'bass-drum', 'snare', 'shaker', 'tambourine',
  'cymbal', 'triangle', 'cowbell', 'agogo', 'guiro', 'bongo-high', 'bongo-low', 'conga', 'finger-cymbals', 'sleigh-bells'];
const PITCHED = { bass: [36, 52], horn: [60, 74], marimba: [60, 88], trombone: [40, 55], harp: [52, 84], xylophone: [60, 89], piano: [52, 81] };
/* The tuned instruments do re mi is played on (Play It, task 'tune'). 'bowl' and 'beep' (a
   phone's keys) are synthesized. */
export const TUNED = ['harp', 'xylophone', 'marimba', 'piano', 'bowl', 'beep'];

export function ac() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    grooveBus = ctx.createGain();
    grooveBus.connect(master);
    fxBus = ctx.createGain();
    fxBus.connect(master);
    loopBus = ctx.createGain();
    loopBus.gain.value = 1;
    loopBus.connect(grooveBus);
    samples.setup(ctx, master);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

/* A bus of its own for a screen that schedules sounds ahead (a task intro's practice round):
   everything made inside into(bus, fn) goes through it, so fading the bus out silences what
   is still to come when the learner moves on. */
let route = null;
export function bus() {
  const g = ac().createGain();
  g.connect(master);
  return g;
}
export function into(b, fn) {
  const was = route;
  route = b;
  try { return fn(); } finally { route = was; }
}
export function fadeBus(b) {
  if (!ctx || !b) return;
  b.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
  setTimeout(() => b.disconnect(), 400);
}

/* Output delay: what the learner hears lags the audio clock by this much. */
export const latency = () => (ctx ? (ctx.outputLatency || 0) + (ctx.baseLatency || 0) : 0);

let loading = null;
export function load() {
  loading ||= Promise.allSettled([
    ...HITS.map(async (n) => { inst[n] = await samples.instrument(n); }),
    ...Object.entries(PITCHED).map(async ([n, [lo, hi]]) => { inst[n] = await samples.instrument(n, { lo, hi }); }),
    (async () => {
      kyle = await samples.takes('kyle');
      // Ahead of time: only the unit's patterns and the cue words. Other units' takes and the
      // narration (line/…) load when they're first played.
      const unit = new Set([...ALL, ...MALL].map((p) => p.id));
      await Promise.allSettled([kyle.prepare(kyle.patterns.filter((id) => unit.has(id))),
        kyle.prepareCues(kyle.cues.filter((id) => !id.startsWith('line/')))]);
    })(),
    (async () => { loops = await samples.grooveLoops(); })(),
    loadGrooves(),
    ...TOON_FILES.map(loadToon),
  ]).then(() => useInstruments(grooves));
  return loading;
}

/* The groove list alone (no sound), e.g. for a picker. */
let groovesLoading = null;
export function loadGrooves() {
  // What Groove Lab last published, otherwise the repo's copy.
  const get = (url) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  groovesLoading ||= get('/api/live/grooves.json')
    .then(async (live) => (live?.grooves?.length ? live : (await get(new URL('grooves.json', import.meta.url))) || { grooves: [] }))
    .then((data) => {
      grooves = checkGrooves(data.grooves);
      G ||= grooves[0] || null;
      return grooves;
    })
    .catch(() => grooves);
  return groovesLoading;
}

/* Loads every instrument these grooves use, over the notes they play. */
export async function useInstruments(list) {
  const want = {};
  const versions = list.flatMap((g) => (g.versions ? Object.values(g.versions) : [g]));
  const sets = versions.flatMap((g) => [...Object.values(g.layers), ...Object.values(g.variants || {}).flat().map((v) => v.tracks)]);
  for (const tracks of sets) for (const tr of tracks) {
    const w = (want[tr.inst] ||= { lo: 127, hi: 0 });
    for (const n of tr.notes) if (n.m != null) { w.lo = Math.min(w.lo, n.m); w.hi = Math.max(w.hi, n.m); }
  }
  await Promise.allSettled(Object.entries(want).map(async ([name, { lo, hi }]) => {
    if (inst[name]?.hit) return;
    const [plo, phi] = PITCHED[name] || [lo, hi];
    inst[name] = await samples.instrument(name, hi >= lo ? { lo: Math.min(lo, plo), hi: Math.max(hi, phi) } : {});
  }));
}

/* ---------- cartoon effects for the scenes ---------- */
// Recorded ones are Kenney's CC0 packs (fx/CREDITS.txt); the rest are synthesized.
const TOON_FILES = ['swish', 'punch', 'thud', 'step-1', 'step-2', 'pot', 'boing', 'creak', 'tin', 'clink', 'wah', 'pep'];
const toonBuf = {};
const toonBase = new URL('./fx/', import.meta.url);
async function loadToon(name) {
  const r = await fetch(new URL(`${name}.mp3`, toonBase));
  if (!r.ok) return;
  const data = await r.arrayBuffer();
  toonBuf[name] = await new Promise((ok, fail) => ctx.decodeAudioData(data, ok, fail));
}

function playBuf(buf, t, vol = 0.6, rate = 1) {
  const src = ctx.createBufferSource();
  const g = ctx.createGain();
  src.buffer = buf;
  src.playbackRate.value = rate;
  g.gain.value = vol;
  src.connect(g).connect(fxBus);
  src.start(Math.max(t, ctx.currentTime));
}

function noise(t, len, vol, filter, from, to, q = 1) {
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate);
  const x = buf.getChannelData(0);
  for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = filter;
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + len);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.setValueAtTime(vol, t + len * 0.7);
  g.gain.linearRampToValueAtTime(0, t + len);
  src.connect(f).connect(g).connect(fxBus);
  src.start(t);
}

/* toon(name, t): play a scene effect at audio time t (now if t is left out). */
export function toon(name, t, opts = {}) {
  if (!ctx) return;
  t = Math.max(t ?? ctx.currentTime, ctx.currentTime);
  const { vol = 1, rate = 1 } = opts;
  if (toonBuf[name]) { playBuf(toonBuf[name], t, 0.6 * vol, rate); return; }
  const tone = (f, len, v, type, slide) => synth(t, f, len, v * vol, fxBus, type, slide);
  switch (name) {
    case 'whistle-up': tone(500, 0.35, 0.18, 'sine', 3.2); break;
    case 'whistle-down': tone(1500, 0.45, 0.18, 'sine', 0.3); break;
    case 'squeak': tone(1900, 0.07, 0.12, 'sine', 1.5); synth(t + 0.08, 2300, 0.06, 0.1 * vol, fxBus, 'sine', 1.3); break;
    case 'pop': tone(700, 0.06, 0.3, 'sine', 2.2); break;
    case 'zip': noise(t, 0.22, 0.35 * vol, 'bandpass', 900, 6000, 3); break;
    case 'raspberry': {
      // A wobbling buzz: a low sawtooth under a fast tremolo.
      const o = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      const g = ctx.createGain();
      const f = ctx.createBiquadFilter();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(110, t);
      o.frequency.linearRampToValueAtTime(80, t + 0.45);
      lfo.frequency.value = 28;
      lg.gain.value = 0.18 * vol;
      f.type = 'lowpass';
      f.frequency.value = 1400;
      g.gain.setValueAtTime(0.18 * vol, t);
      g.gain.linearRampToValueAtTime(0, t + 0.5);
      lfo.connect(lg).connect(g.gain);
      o.connect(f).connect(g).connect(fxBus);
      o.start(t); lfo.start(t);
      o.stop(t + 0.55); lfo.stop(t + 0.55);
      break;
    }
    case 'twinkle': [88, 91, 96].forEach((m, i) => note('marimba', m, t + i * 0.07, 0.2, 0.25)); break;
    case 'honk': {
      // A bicycle horn: two buzzy reeds a little out of tune, squeezed twice.
      [0, 0.16].forEach((d) => {
        [370, 377].forEach((fq) => {
          const o = ctx.createOscillator();
          const f = ctx.createBiquadFilter();
          const g = ctx.createGain();
          o.type = 'square';
          o.frequency.setValueAtTime(fq * rate, t + d);
          o.frequency.linearRampToValueAtTime(fq * rate * 0.94, t + d + 0.13);
          f.type = 'bandpass';
          f.frequency.value = 1100;
          f.Q.value = 1.4;
          g.gain.setValueAtTime(0, t + d);
          g.gain.linearRampToValueAtTime(0.13 * vol, t + d + 0.012);
          g.gain.setValueAtTime(0.13 * vol, t + d + 0.1);
          g.gain.linearRampToValueAtTime(0, t + d + 0.14);
          o.connect(f).connect(g).connect(fxBus);
          o.start(t + d);
          o.stop(t + d + 0.16);
        });
      });
      break;
    }
    case 'gong': {
      // A big bronze bell: inharmonic partials that ring for a long time, with a slow beat.
      [[110, 0.3, 3.2], [111.4, 0.22, 3.2], [264, 0.16, 2.2], [302, 0.1, 1.8], [453, 0.08, 1.2], [701, 0.05, 0.8]].forEach(([fq, v, len]) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = fq * rate;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(v * vol, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0005, t + len);
        o.connect(g).connect(fxBus);
        o.start(t);
        o.stop(t + len + 0.05);
      });
      noise(t, 0.08, 0.25 * vol, 'bandpass', 2400, 900, 1.5);
      break;
    }
    case 'croak': {
      // A frog: a low buzzy pulse train, twice.
      [0, 0.2].forEach((d) => {
        const o = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lg = ctx.createGain();
        const f = ctx.createBiquadFilter();
        const g = ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(95 * rate, t + d);
        o.frequency.linearRampToValueAtTime(130 * rate, t + d + 0.14);
        lfo.type = 'square';
        lfo.frequency.value = 34;
        lg.gain.value = 0.16 * vol;
        f.type = 'bandpass';
        f.frequency.value = 700;
        f.Q.value = 3;
        g.gain.setValueAtTime(0.16 * vol, t + d);
        g.gain.linearRampToValueAtTime(0, t + d + 0.16);
        lfo.connect(lg).connect(g.gain);
        o.connect(f).connect(g).connect(fxBus);
        o.start(t + d); lfo.start(t + d);
        o.stop(t + d + 0.18); lfo.stop(t + d + 0.18);
      });
      break;
    }
    case 'choir': {
      // "Aaah": a major chord of soft vowel-ish voices that swell in.
      [60, 64, 67, 72].forEach((m) => {
        [-6, 6].forEach((cents) => {
          const o = ctx.createOscillator();
          const f = ctx.createBiquadFilter();
          const g = ctx.createGain();
          o.type = 'sawtooth';
          o.frequency.value = 440 * 2 ** ((m - 69) / 12) * 2 ** (cents / 1200);
          f.type = 'bandpass';
          f.frequency.value = 800;
          f.Q.value = 1.2;
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(0.035 * vol, t + 0.25);
          g.gain.setValueAtTime(0.035 * vol, t + 0.9);
          g.gain.linearRampToValueAtTime(0, t + 1.4);
          o.connect(f).connect(g).connect(fxBus);
          o.start(t);
          o.stop(t + 1.45);
        });
      });
      break;
    }
    case 'slide-up': tone(300, 0.5, 0.16, 'triangle', 4); break;
    case 'slide-down': tone(1300, 0.6, 0.16, 'triangle', 0.22); break;
    /* Supper Time (scene-supper.js) */
    case 'ding': {
      // Mookie's bowl is an old Japanese gong bowl: a bright ring with a slow shimmer.
      [[660, 0.16, 1.4], [664, 0.12, 1.4], [1782, 0.06, 0.8], [3366, 0.03, 0.4]].forEach(([fq, v, len]) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = fq * rate;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(v * vol, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0005, t + len);
        o.connect(g).connect(fxBus);
        o.start(t);
        o.stop(t + len + 0.05);
      });
      break;
    }
    case 'meow': case 'yowl': {
      // A cat: a buzzy voice whose pitch and vowel rise and fall ("mee-OW"). The yowl is
      // longer, lower, louder and wobbles.
      const yowl = name === 'yowl';
      const len = (yowl ? 0.85 : 0.38) / rate;
      const p = (yowl ? 360 : 520) * rate;
      const o = ctx.createOscillator();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(p, t);
      o.frequency.linearRampToValueAtTime(p * 1.55, t + len * 0.35);
      o.frequency.linearRampToValueAtTime(p * 0.8, t + len);
      if (yowl) {
        const lfo = ctx.createOscillator();
        const lg = ctx.createGain();
        lfo.frequency.value = 7;
        lg.gain.value = p * 0.06;
        lfo.connect(lg).connect(o.frequency);
        lfo.start(t);
        lfo.stop(t + len + 0.05);
      }
      f.type = 'bandpass';
      f.Q.value = 2.2;
      f.frequency.setValueAtTime(800, t);
      f.frequency.linearRampToValueAtTime(1800, t + len * 0.4);
      f.frequency.linearRampToValueAtTime(700, t + len);
      const v = (yowl ? 0.3 : 0.22) * vol;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 0.04);
      g.gain.setValueAtTime(v, t + len * 0.7);
      g.gain.linearRampToValueAtTime(0, t + len);
      o.connect(f).connect(g).connect(fxBus);
      o.start(t);
      o.stop(t + len + 0.05);
      break;
    }
    case 'chomp':
      [0, 0.13].forEach((d) => {
        noise(t + d, 0.07, 0.35 * vol, 'lowpass', 1400, 500, 1);
        synth(t + d, 150, 0.08, 0.25 * vol, fxBus, 'sine', 0.5);
      });
      break;
    case 'burp': {
      const o = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(95 * rate, t);
      o.frequency.linearRampToValueAtTime(70 * rate, t + 0.5);
      lfo.frequency.value = 22;
      lg.gain.value = 0.2 * vol;
      f.type = 'lowpass';
      f.frequency.value = 500;
      g.gain.setValueAtTime(0.22 * vol, t);
      g.gain.linearRampToValueAtTime(0, t + 0.55);
      lfo.connect(lg).connect(g.gain);
      o.connect(f).connect(g).connect(fxBus);
      o.start(t); lfo.start(t);
      o.stop(t + 0.6); lfo.stop(t + 0.6);
      break;
    }
    case 'cluck': [0, 0.09, 0.16].forEach((d, i) => synth(t + d, (i === 2 ? 820 : 640) * rate, 0.05, 0.14 * vol, fxBus, 'square', 0.6)); break;
    case 'fanfare': [[67, 0, 0.1], [72, 0.12, 0.1], [76, 0.24, 0.1], [79, 0.36, 0.5]].forEach(([m, d, len]) => {
      synth(t + d, 440 * 2 ** ((m - 69) / 12), len, 0.12 * vol, fxBus, 'sawtooth');
      synth(t + d, 440 * 2 ** ((m - 69) / 12) * 1.003, len, 0.08 * vol, fxBus, 'square');
    }); break;
    case 'hiss': noise(t, 0.45, 0.22 * vol, 'highpass', 3500, 5000, 0.7); break;
    case 'snore': noise(t, 0.6, 0.18 * vol, 'lowpass', 250, 700, 2); synth(t, 70, 0.55, 0.12 * vol, fxBus, 'sawtooth', 1.3); break;
    case 'tiptoe': synth(t, 1100 * rate, 0.05, 0.1 * vol, fxBus, 'triangle', 0.7); break;
    /* Brushing Time (scene-brush.js) */
    case 'brush': noise(t, 0.13, 0.12 * vol, 'bandpass', 1800 * rate, 5200 * rate, 1.2); break;
    case 'sproing': tone(240 * rate, 0.16, 0.14, 'triangle', 2.6); synth(t + 0.05, 420 * rate, 0.14, 0.08 * vol, fxBus, 'sine', 0.7); break;
    case 'ting': [2637, 3951, 5274].forEach((fq, i) => synth(t + i * 0.05, fq * rate, 0.35, 0.07 * vol, fxBus, 'sine')); break;
    case 'spritz': [0, 0.11].forEach((d) => noise(t + d, 0.09, 0.3 * vol, 'highpass', 4000, 7000, 0.8)); break;
    case 'zap':
      // Static: a fistful of crackles.
      for (let k = 0; k < 7; k++) noise(t + k * 0.035 + Math.random() * 0.02, 0.025, 0.35 * vol, 'highpass', 2500 + Math.random() * 3000, 6000, 1);
      synth(t, 1800, 0.12, 0.05 * vol, fxBus, 'square', 0.4);
      break;
    case 'purr': {
      // A low motor that flutters 24 times a second.
      const o = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.value = 52 * rate;
      lfo.frequency.value = 24;
      lg.gain.value = 0.14 * vol;
      f.type = 'lowpass';
      f.frequency.value = 600;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.14 * vol, t + 0.08);
      g.gain.linearRampToValueAtTime(0, t + 0.7);
      lfo.connect(lg).connect(g.gain);
      o.connect(f).connect(g).connect(fxBus);
      o.start(t); lfo.start(t);
      o.stop(t + 0.75); lfo.stop(t + 0.75);
      break;
    }
    case 'roar':
      // An 800-year-old bronze lion clears his throat.
      noise(t, 0.7, 0.3 * vol, 'lowpass', 500, 180, 3);
      synth(t, 110 * rate, 0.7, 0.16 * vol, fxBus, 'sawtooth', 0.6);
      synth(t, 82 * rate, 0.7, 0.12 * vol, fxBus, 'square', 0.7);
      break;
    case 'sneeze':
      // "Ah..." (a rising buzzy vowel) "...CHOO!" (a burst of noise).
      synth(t, 300 * rate, 0.32, 0.08 * vol, fxBus, 'sawtooth', 1.6);
      noise(t + 0.34, 0.16, 0.5 * vol, 'bandpass', 3000, 1200, 1.2);
      synth(t + 0.34, 520 * rate, 0.1, 0.12 * vol, fxBus, 'square', 0.5);
      break;
    /* Petting Time (scene-pet.js) */
    case 'pat': synth(t, 150 * rate, 0.07, 0.2 * vol, fxBus, 'sine', 0.6); noise(t, 0.05, 0.08 * vol, 'lowpass', 900, 300, 1); break;
    case 'arf':
      // A small dog with a lot to say: two short buzzy barks.
      [0, 0.13].forEach((d) => {
        synth(t + d, 430 * rate, 0.08, 0.15 * vol, fxBus, 'sawtooth', 0.62);
        noise(t + d, 0.06, 0.12 * vol, 'bandpass', 1100, 600, 2);
      });
      break;
    case 'howl': {
      // A very old dog joins in: up, a long wobble, and down.
      const o = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(260 * rate, t);
      o.frequency.linearRampToValueAtTime(520 * rate, t + 0.22);
      o.frequency.setValueAtTime(520 * rate, t + 0.6);
      o.frequency.linearRampToValueAtTime(330 * rate, t + 0.95);
      lfo.frequency.value = 6;
      lg.gain.value = 9;
      f.type = 'bandpass';
      f.frequency.value = 900;
      f.Q.value = 1.6;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.16 * vol, t + 0.08);
      g.gain.setValueAtTime(0.16 * vol, t + 0.7);
      g.gain.linearRampToValueAtTime(0, t + 0.95);
      lfo.connect(lg).connect(o.frequency);
      o.connect(f).connect(g).connect(fxBus);
      o.start(t); lfo.start(t);
      o.stop(t + 1); lfo.stop(t + 1);
      break;
    }
    case 'vroom': {
      // A purr with the throttle open: a motor that revs up, putters and revs again.
      const o = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(55 * rate, t);
      o.frequency.linearRampToValueAtTime(150 * rate, t + 0.3);
      o.frequency.linearRampToValueAtTime(95 * rate, t + 0.45);
      o.frequency.linearRampToValueAtTime(230 * rate, t + 0.95);
      lfo.type = 'square';
      lfo.frequency.setValueAtTime(26, t);
      lfo.frequency.linearRampToValueAtTime(60, t + 0.95);
      lg.gain.value = 0.1 * vol;
      f.type = 'lowpass';
      f.frequency.setValueAtTime(500, t);
      f.frequency.linearRampToValueAtTime(1800, t + 0.95);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.17 * vol, t + 0.06);
      g.gain.setValueAtTime(0.17 * vol, t + 0.8);
      g.gain.linearRampToValueAtTime(0, t + 1);
      lfo.connect(lg).connect(g.gain);
      o.connect(f).connect(g).connect(fxBus);
      o.start(t); lfo.start(t);
      o.stop(t + 1.05); lfo.stop(t + 1.05);
      break;
    }
    case 'slurp':
      // A whole arm, like a noodle.
      noise(t, 0.5, 0.26 * vol, 'bandpass', 400, 3400, 5);
      synth(t, 180 * rate, 0.5, 0.1 * vol, fxBus, 'sine', 5);
      synth(t + 0.5, 900 * rate, 0.05, 0.18 * vol, fxBus, 'sine', 2);
      break;
    case 'rotor':
      // A propeller beanie: quick soft chops that speed up.
      for (let k = 0, d = 0; k < 18; k++) {
        noise(t + d, 0.04, 0.2 * vol, 'lowpass', 700, 250, 1);
        d += Math.max(0.045, 0.1 - k * 0.005);
      }
      break;
    case 'bones': [96, 91, 93, 86, 89, 84, 91].forEach((m, i) => note('marimba', m, t + i * 0.055, 0.12, 0.26 * vol)); break;
    /* Litterbox (scene-litter.js) */
    case 'scratch':
      // Claws through litter: two quick gritty rakes.
      noise(t, 0.07, 0.3 * vol, 'bandpass', 2600 * rate, 1200 * rate, 1.4);
      noise(t + 0.06, 0.09, 0.24 * vol, 'bandpass', 3200 * rate, 1500 * rate, 1.4);
      break;
    case 'blorp':
      // A stink bubbles up out of the sand: a wet low gulp that bends down.
      synth(t, 210 * rate, 0.16, 0.2 * vol, fxBus, 'sine', 0.45);
      synth(t, 105 * rate, 0.14, 0.1 * vol, fxBus, 'triangle', 0.6);
      noise(t, 0.08, 0.08 * vol, 'lowpass', 600, 200, 3);
      break;
    case 'buzz': {
      // A fly, a long way from home, in a tuxedo.
      const o = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.value = 190 * rate;
      lfo.frequency.value = 9;
      lg.gain.value = 40;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.05 * vol, t + 0.05);
      g.gain.setValueAtTime(0.05 * vol, t + 0.8);
      g.gain.linearRampToValueAtTime(0, t + 0.9);
      lfo.connect(lg).connect(o.frequency);
      o.connect(g).connect(fxBus);
      o.start(t); lfo.start(t);
      o.stop(t + 0.95); lfo.stop(t + 0.95);
      break;
    }
    case 'fog': noise(t, 1.1, 0.16 * vol, 'lowpass', 180, 900, 1.5); synth(t, 55, 1, 0.1 * vol, fxBus, 'sawtooth', 0.8); break;
    /* Dancing Time (scene-dance.js) */
    case 'tapshoe':
      // A tap shoe on a hard floor: a bright click with a little metal in it.
      noise(t, 0.03, 0.4 * vol, 'highpass', 3200 * rate, 5200 * rate, 0.8);
      synth(t, 2900 * rate, 0.05, 0.05 * vol, fxBus, 'square', 0.9);
      synth(t, 180 * rate, 0.05, 0.12 * vol, fxBus, 'sine', 0.5);
      break;
    case 'applause':
      // A room full of hands: forty quick claps, thick at first and thinning out.
      for (let k = 0; k < 40; k++) {
        const d = Math.random() ** 1.6 * 1.5;
        noise(t + d, 0.018, (0.05 + Math.random() * 0.07) * vol, 'bandpass', 1200 + Math.random() * 1600, 900 + Math.random() * 900, 1.1);
      }
      break;
    case 'cheer': {
      // "Wooo!": a few voices sliding up a long way and wobbling at the top.
      [330, 392, 466, 523].forEach((fq, i) => {
        const o = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lg = ctx.createGain();
        const f = ctx.createBiquadFilter();
        const g = ctx.createGain();
        const d = i * 0.04;
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(fq * 0.7 * rate, t + d);
        o.frequency.exponentialRampToValueAtTime(fq * 1.5 * rate, t + d + 0.35);
        o.frequency.exponentialRampToValueAtTime(fq * 1.2 * rate, t + d + 0.9);
        lfo.frequency.value = 6 + i;
        lg.gain.value = fq * 0.03;
        f.type = 'bandpass';
        f.frequency.value = 1100;
        f.Q.value = 1.6;
        g.gain.setValueAtTime(0, t + d);
        g.gain.linearRampToValueAtTime(0.045 * vol, t + d + 0.08);
        g.gain.setValueAtTime(0.045 * vol, t + d + 0.6);
        g.gain.linearRampToValueAtTime(0, t + d + 0.95);
        lfo.connect(lg).connect(o.frequency);
        o.connect(f).connect(g).connect(fxBus);
        o.start(t + d); lfo.start(t + d);
        o.stop(t + d + 1); lfo.stop(t + d + 1);
      });
      break;
    }
    case 'yawn': {
      // A yawn as big as his head: a low buzzy "aaaAAAH-hm" that rises and sinks.
      const o = ctx.createOscillator();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(260 * rate, t);
      o.frequency.linearRampToValueAtTime(420 * rate, t + 0.45);
      o.frequency.linearRampToValueAtTime(190 * rate, t + 1.1);
      f.type = 'bandpass';
      f.Q.value = 2.4;
      f.frequency.setValueAtTime(600, t);
      f.frequency.linearRampToValueAtTime(1300, t + 0.5);
      f.frequency.linearRampToValueAtTime(500, t + 1.1);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.2 * vol, t + 0.2);
      g.gain.setValueAtTime(0.2 * vol, t + 0.8);
      g.gain.linearRampToValueAtTime(0, t + 1.15);
      o.connect(f).connect(g).connect(fxBus);
      o.start(t);
      o.stop(t + 1.2);
      break;
    }
    case 'hoot':
      // The judge: "hoo-HOO", soft and round.
      [[0, 1], [0.22, 1.12]].forEach(([d, up]) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(380 * up * rate, t + d);
        o.frequency.linearRampToValueAtTime(340 * up * rate, t + d + 0.16);
        g.gain.setValueAtTime(0, t + d);
        g.gain.linearRampToValueAtTime(0.22 * vol, t + d + 0.04);
        g.gain.linearRampToValueAtTime(0, t + d + 0.18);
        o.connect(g).connect(fxBus);
        o.start(t + d);
        o.stop(t + d + 0.2);
      });
      break;
    case 'rundown': {
      // The gramophone runs down: a chord sinking in pitch and wobbling as the record slows.
      [261.6, 329.6, 392].forEach((fq) => {
        const o = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lg = ctx.createGain();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(fq * rate, t);
        o.frequency.exponentialRampToValueAtTime(fq * 0.35 * rate, t + 1.3);
        lfo.frequency.setValueAtTime(5, t);
        lfo.frequency.linearRampToValueAtTime(1.5, t + 1.3);
        lg.gain.value = fq * 0.02;
        g.gain.setValueAtTime(0.07 * vol, t);
        g.gain.setValueAtTime(0.07 * vol, t + 0.9);
        g.gain.linearRampToValueAtTime(0, t + 1.35);
        lfo.connect(lg).connect(o.frequency);
        o.connect(g).connect(fxBus);
        o.start(t); lfo.start(t);
        o.stop(t + 1.4); lfo.stop(t + 1.4);
      });
      break;
    }
    case 'airhorn':
      // A party horn: three blasts of a brassy chord.
      [0, 0.16, 0.32].forEach((d, k) => {
        [440, 554, 660].forEach((fq) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(fq * rate * (k === 2 ? 1 : 0.98), t + d);
          g.gain.setValueAtTime(0, t + d);
          g.gain.linearRampToValueAtTime(0.045 * vol, t + d + 0.01);
          g.gain.setValueAtTime(0.045 * vol, t + d + (k === 2 ? 0.34 : 0.11));
          g.gain.linearRampToValueAtTime(0, t + d + (k === 2 ? 0.4 : 0.13));
          o.connect(g).connect(fxBus);
          o.start(t + d);
          o.stop(t + d + 0.42);
        });
      });
      break;
    /* Talent Show (scene-talent.js) */
    case 'boo':
      // "Booooo": a crowd of low voices on an "oo", sagging and wobbling.
      [123, 147, 165, 196, 220].forEach((fq, i) => {
        const o = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lg = ctx.createGain();
        const f = ctx.createBiquadFilter();
        const g = ctx.createGain();
        const d = i * 0.05;
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(fq * rate, t + d);
        o.frequency.linearRampToValueAtTime(fq * 0.8 * rate, t + d + 1.1);
        lfo.frequency.value = 4.5 + i * 0.7;
        lg.gain.value = fq * 0.025;
        f.type = 'lowpass';
        f.frequency.value = 560;
        f.Q.value = 3;
        g.gain.setValueAtTime(0, t + d);
        g.gain.linearRampToValueAtTime(0.07 * vol, t + d + 0.15);
        g.gain.setValueAtTime(0.07 * vol, t + d + 0.8);
        g.gain.linearRampToValueAtTime(0, t + d + 1.15);
        lfo.connect(lg).connect(o.frequency);
        o.connect(f).connect(g).connect(fxBus);
        o.start(t + d); lfo.start(t + d);
        o.stop(t + d + 1.2); lfo.stop(t + d + 1.2);
      });
      break;
    case 'ooh':
      // "Ooooh!": the crowd, on an "oo", rising together.
      [220, 262, 330, 392].forEach((fq, i) => {
        const o = ctx.createOscillator();
        const f = ctx.createBiquadFilter();
        const g = ctx.createGain();
        const d = i * 0.03;
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(fq * 0.85 * rate, t + d);
        o.frequency.exponentialRampToValueAtTime(fq * 1.3 * rate, t + d + 0.7);
        f.type = 'lowpass';
        f.frequency.value = 900;
        f.Q.value = 2;
        g.gain.setValueAtTime(0, t + d);
        g.gain.linearRampToValueAtTime(0.05 * vol, t + d + 0.25);
        g.gain.setValueAtTime(0.05 * vol, t + d + 0.8);
        g.gain.linearRampToValueAtTime(0, t + d + 1.2);
        o.connect(f).connect(g).connect(fxBus);
        o.start(t + d);
        o.stop(t + d + 1.25);
      });
      break;
    case 'splat':
      // A tomato hits: a wet slap of noise falling in pitch, a thump, and a squelch.
      noise(t, 0.16, 0.5 * vol, 'lowpass', 2600 * rate, 260 * rate, 1.4);
      synth(t, 140 * rate, 0.12, 0.25 * vol, fxBus, 'sine', 0.45);
      noise(t + 0.05, 0.12, 0.18 * vol, 'bandpass', 900 * rate, 2400 * rate, 4);
      break;
    case 'crash': {
      // A cymbal crash: a splash of bright noise ringing away, with some metal in it.
      const len = 1.6;
      const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate);
      const x = buf.getChannelData(0);
      for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      src.buffer = buf;
      src.playbackRate.value = rate;
      f.type = 'highpass';
      f.frequency.value = 3800;
      g.gain.setValueAtTime(0.45 * vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + len);
      src.connect(f).connect(g).connect(fxBus);
      src.start(t);
      [3150, 4470, 5820].forEach((fq) => synth(t, fq * rate, 0.9, 0.02 * vol, fxBus, 'square', 0.98));
      break;
    }
    case 'drumroll':
      // A snare roll that builds: thirty strokes, each a little louder.
      for (let k = 0; k < 30; k++) {
        const d = k * 0.03;
        const v = (0.08 + 0.22 * (k / 29)) * vol;
        noise(t + d, 0.05, v, 'bandpass', 2400 * rate, 1800 * rate, 0.9);
        synth(t + d, 190 * rate, 0.04, v * 0.4, fxBus, 'triangle', 0.8);
      }
      break;
    case 'rimshot':
      // Ba-dum-tss: snare, tom, and a snare with a cymbal on it.
      noise(t, 0.1, 0.4 * vol, 'bandpass', 2200, 1600, 0.9);
      synth(t, 220, 0.08, 0.15 * vol, fxBus, 'triangle', 0.8);
      synth(t + 0.17, 150, 0.2, 0.32 * vol, fxBus, 'sine', 0.6);
      noise(t + 0.38, 0.1, 0.4 * vol, 'bandpass', 2200, 1600, 0.9);
      noise(t + 0.38, 0.9, 0.22 * vol, 'highpass', 6000, 4000, 0.7);
      break;
    case 'firework':
      // A shell bursting: a deep boom, then crackle.
      synth(t, 90 * rate, 0.5, 0.35 * vol, fxBus, 'sine', 0.4);
      noise(t, 0.4, 0.35 * vol, 'lowpass', 1400 * rate, 120, 0.8);
      for (let k = 0; k < 14; k++) noise(t + 0.15 + Math.random() * 0.7, 0.015, (0.05 + Math.random() * 0.08) * vol, 'highpass', 4000, 6000, 0.7);
      break;
    case 'cricket':
      // A cricket in the silence: three chirps, each a little trill.
      for (let c = 0; c < 3; c++) for (let k = 0; k < 4; k++) synth(t + c * 0.32 + k * 0.034, 4400 * rate, 0.022, 0.06 * vol, fxBus, 'sine');
      break;
    case 'cough':
      // Somebody at the back: "khm-khm".
      [0, 0.22].forEach((d, i) => {
        noise(t + d, 0.13, (0.35 - i * 0.1) * vol, 'bandpass', 1500 * rate, 500 * rate, 1.2);
        synth(t + d, (170 - i * 20) * rate, 0.1, 0.07 * vol, fxBus, 'sawtooth', 0.7);
      });
      break;
    case 'slap':
      // A wet fish across the face: a sharp smack, and a squelch after it.
      noise(t, 0.07, 0.6 * vol, 'bandpass', 3200 * rate, 1200 * rate, 0.7);
      synth(t, 220 * rate, 0.06, 0.2 * vol, fxBus, 'triangle', 0.5);
      noise(t + 0.05, 0.1, 0.15 * vol, 'lowpass', 1600, 300, 3);
      break;
    case 'flop':
      // The fish flapping about on the boards: flup-flup-flup.
      [0, 0.16, 0.3].forEach((d, i) => {
        noise(t + d, 0.06, (0.3 - i * 0.07) * vol, 'lowpass', 1500 * rate, 400 * rate, 2);
        synth(t + d, (160 + i * 25) * rate, 0.05, 0.12 * vol, fxBus, 'sine', 0.6);
      });
      break;
    /* Night Calls (scene-night.js) */
    case 'sob':
      // A big tough cat bawling: "WAAH-hu-hu", each one lower and shakier, then a sniff.
      [[0, 0.42, 1], [0.48, 0.16, 0.7], [0.68, 0.16, 0.6]].forEach(([d, len, v], i) => {
        const o = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lg = ctx.createGain();
        const f = ctx.createBiquadFilter();
        const g = ctx.createGain();
        const p = (i ? 300 : 360) * rate;
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(p * 1.15, t + d);
        o.frequency.linearRampToValueAtTime(p * 0.8, t + d + len);
        lfo.frequency.value = 9;
        lg.gain.value = p * 0.05;
        f.type = 'bandpass';
        f.Q.value = 2;
        f.frequency.setValueAtTime(1100, t + d);
        f.frequency.linearRampToValueAtTime(650, t + d + len);
        g.gain.setValueAtTime(0, t + d);
        g.gain.linearRampToValueAtTime(0.22 * v * vol, t + d + 0.03);
        g.gain.setValueAtTime(0.22 * v * vol, t + d + len * 0.6);
        g.gain.linearRampToValueAtTime(0, t + d + len);
        lfo.connect(lg).connect(o.frequency);
        o.connect(f).connect(g).connect(fxBus);
        o.start(t + d); lfo.start(t + d);
        o.stop(t + d + len + 0.05); lfo.stop(t + d + len + 0.05);
      });
      noise(t + 0.92, 0.18, 0.12 * vol, 'highpass', 2500, 4500, 0.8);
      break;
    case 'inflate':
      // A balloon blown up: puffs of air, and a squeak that rises as it stretches.
      [0, 0.22, 0.44].forEach((d) => noise(t + d, 0.16, 0.18 * vol, 'bandpass', 700, 1800, 1.2));
      synth(t, 300 * rate, 0.75, 0.07 * vol, fxBus, 'sine', 3.2);
      synth(t + 0.05, 600 * rate, 0.7, 0.03 * vol, fxBus, 'square', 2.8);
      break;
    case 'wiper':
      // A windscreen wiper: the motor's whirr, the rubber squeaking across the glass.
      noise(t, 0.5, 0.12 * vol, 'bandpass', 300 * rate, 600 * rate, 3);
      synth(t + 0.05, 1300 * rate, 0.35, 0.05 * vol, fxBus, 'sine', 1.35);
      synth(t + 0.1, 1700 * rate, 0.25, 0.03 * vol, fxBus, 'square', 0.85);
      break;
    /* Phone Call (scene-phone.js) */
    case 'ring':
      // An old phone's bell: a clapper between two bells, very fast, in two bursts.
      for (let k = 0; k < 2; k++) {
        for (let i = 0; i < 12; i++) {
          const f = (i % 2 ? 1320 : 1170) * rate;
          const tt = t + k * 0.6 + i * 0.032;
          synth(tt, f, 0.12, 0.06 * vol, fxBus, 'sine');
          synth(tt, f * 2.76, 0.06, 0.03 * vol, fxBus, 'sine');
        }
      }
      break;
    case 'clack':
      // The handset set down on its cradle: a plastic click and a knock.
      noise(t, 0.04, 0.4 * vol, 'bandpass', 2400 * rate, 1600 * rate, 2);
      synth(t, 220 * rate, 0.08, 0.25 * vol, fxBus, 'square', 0.6);
      synth(t + 0.05, 160 * rate, 0.06, 0.12 * vol, fxBus, 'sine', 0.7);
      break;
    case 'slam':
      // Slammed down: a crack, a thump, and the bell inside goes ding.
      noise(t, 0.12, 0.6 * vol, 'lowpass', 3000 * rate, 300 * rate, 1);
      synth(t, 120 * rate, 0.2, 0.4 * vol, fxBus, 'sine', 0.5);
      synth(t + 0.02, 1180 * rate, 0.5, 0.06 * vol, fxBus, 'sine');
      synth(t + 0.02, 3256 * rate, 0.25, 0.025 * vol, fxBus, 'sine');
      break;
    case 'dialtone':
      // Hung up on: 350 and 440 together, flat and endless (a second and a half).
      [350, 440].forEach((fq) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = fq;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.1 * vol, t + 0.02);
        g.gain.setValueAtTime(0.1 * vol, t + 1.4);
        g.gain.linearRampToValueAtTime(0, t + 1.5);
        o.connect(g).connect(fxBus);
        o.start(t);
        o.stop(t + 1.55);
      });
      break;
    case 'crackle':
      // Static on the line: a fizz with pops in it.
      noise(t, 0.5, 0.18 * vol, 'highpass', 3000, 5000, 0.7);
      for (let i = 0; i < 9; i++) noise(t + Math.random() * 0.5, 0.015, 0.4 * vol, 'bandpass', 1500 + Math.random() * 3000, 1200, 1.5);
      break;
    case 'dial':
      // A rotary dial: the whirr as it's wound round, then the clicks as it runs back.
      noise(t, 0.3, 0.12 * vol, 'bandpass', 1800, 2600, 3);
      for (let i = 0; i < 7; i++) noise(t + 0.35 + i * 0.07, 0.012, 0.35 * vol, 'bandpass', 3200, 2400, 4);
      break;
    case 'touchtone': {
      // Punching in a number: touch-tone pairs, beep-beep-beep.
      const rows = [697, 770, 852, 941];
      const cols = [1209, 1336, 1477];
      for (let i = 0; i < 6; i++) {
        const tt = t + i * 0.13;
        [rows[Math.floor(Math.random() * 4)], cols[Math.floor(Math.random() * 3)]].forEach((fq) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'sine';
          o.frequency.value = fq;
          g.gain.setValueAtTime(0, tt);
          g.gain.linearRampToValueAtTime(0.06 * vol, tt + 0.005);
          g.gain.setValueAtTime(0.06 * vol, tt + 0.08);
          g.gain.linearRampToValueAtTime(0, tt + 0.09);
          o.connect(g).connect(fxBus);
          o.start(tt);
          o.stop(tt + 0.1);
        });
      }
      break;
    }
    case 'holdmusic': {
      // Hold music: the start of Für Elise (Beethoven), tinny, down a phone line.
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1400;
      bp.Q.value = 0.7;
      bp.connect(fxBus);
      const tune = [76, 75, 76, 75, 76, 71, 74, 72, 69];
      tune.forEach((m, i) => synth(t + i * 0.17, 440 * 2 ** ((m - 69) / 12), i === tune.length - 1 ? 0.6 : 0.15, 0.1 * vol, bp, 'square'));
      noise(t, 1.9, 0.02 * vol, 'highpass', 4000, 6000, 0.5);
      break;
    }
    case 'chirp':
      // Birds on the wire: three quick cheeps.
      [0, 0.09, 0.2].forEach((d, i) => synth(t + d, (2800 + i * 300) * rate, 0.06, 0.07 * vol, fxBus, 'sine', 1.5));
      break;
    case 'coo': {
      // A pigeon: a low throaty "coo-rr-oo", warbling.
      const o = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(330 * rate, t);
      o.frequency.linearRampToValueAtTime(390 * rate, t + 0.15);
      o.frequency.linearRampToValueAtTime(300 * rate, t + 0.55);
      lfo.frequency.value = 22;
      lg.gain.value = 18 * rate;
      lfo.connect(lg).connect(o.frequency);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.2 * vol, t + 0.06);
      g.gain.setValueAtTime(0.2 * vol, t + 0.4);
      g.gain.linearRampToValueAtTime(0, t + 0.6);
      o.connect(g).connect(fxBus);
      o.start(t);
      lfo.start(t);
      o.stop(t + 0.65);
      lfo.stop(t + 0.65);
      break;
    }
    case 'bleat': {
      // A goat: "MEHHH-eh-eh", a nasal buzz that wobbles in pitch and loudness.
      const o = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      const bp = ctx.createBiquadFilter();
      const trem = ctx.createGain();
      const tl = ctx.createGain();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(420 * rate, t);
      o.frequency.linearRampToValueAtTime(380 * rate, t + 0.7);
      lfo.frequency.value = 13;
      lg.gain.value = 30 * rate;
      lfo.connect(lg).connect(o.frequency);
      trem.gain.value = 0.6;
      tl.gain.value = 0.4;
      lfo.connect(tl).connect(trem.gain);
      bp.type = 'bandpass';
      bp.frequency.value = 1100;
      bp.Q.value = 2;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.3 * vol, t + 0.04);
      g.gain.setValueAtTime(0.3 * vol, t + 0.55);
      g.gain.linearRampToValueAtTime(0, t + 0.75);
      o.connect(bp).connect(trem).connect(g).connect(fxBus);
      o.start(t);
      lfo.start(t);
      o.stop(t + 0.8);
      lfo.stop(t + 0.8);
      break;
    }
    case 'woof':
      // A bulldog: one big "WOOF", low and rough.
      synth(t, 210 * rate, 0.22, 0.3 * vol, fxBus, 'sawtooth', 0.55);
      synth(t, 105 * rate, 0.25, 0.25 * vol, fxBus, 'square', 0.6);
      noise(t, 0.18, 0.35 * vol, 'bandpass', 900 * rate, 300 * rate, 1.5);
      break;
    case 'mwah':
      // A big kiss: "mmm", then a wet smack.
      synth(t, 220 * rate, 0.25, 0.08 * vol, fxBus, 'triangle', 1.25);
      noise(t + 0.24, 0.05, 0.5 * vol, 'bandpass', 2600 * rate, 900 * rate, 2);
      synth(t + 0.24, 900 * rate, 0.05, 0.2 * vol, fxBus, 'sine', 0.4);
      break;
    default: break;
  }
}

/* ---------- basic voices ---------- */

function synth(t, freq, dur, vol, dest, type = 'triangle', slide = 0) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g).connect(dest || master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

const FALLBACK = {
  claves: [2500, 0.05], 'log-drum-low': [160, 0.2], 'log-drum-high': [320, 0.15], 'bass-drum': [70, 0.25],
  snare: [220, 0.12], shaker: [6000, 0.03], tambourine: [5000, 0.06], cymbal: [7000, 0.4], triangle: [3000, 0.4],
  cowbell: [800, 0.15], agogo: [900, 0.15], guiro: [1200, 0.1], 'bongo-high': [400, 0.1], 'bongo-low': [250, 0.12],
  conga: [200, 0.15], 'finger-cymbals': [4000, 0.5], 'sleigh-bells': [6000, 0.3],
};

export function hit(name, t, vol = 0.8, dest = fxBus) {
  if (!ctx) return;
  t = Math.max(t, ctx.currentTime);
  dest = route || dest;
  if (inst[name]?.hit) return inst[name].hit(t, { vol, dest });
  else {
    const [f, d] = FALLBACK[name] || [600, 0.1];
    synth(t, f, d, vol * 0.4, dest, f > 2000 ? 'square' : 'triangle', 0.7);
  }
}

/* A pitched note. Returns a function that stops it early (a sampled instrument's; the Groove
   Lab lets a MIDI keyboard's key go with it), or nothing. */
export function note(name, midi, t, dur, vol = 0.25, dest = fxBus) {
  if (!ctx) return;
  t = Math.max(t, ctx.currentTime);
  dest = route || dest;
  if (name === 'bowl') { bowl(midi, t, vol, dest); return; }
  if (name === 'beep') { beep(midi, t, dur, vol, dest); return; }
  if (inst[name]?.note) return inst[name].note(midi, t, dur, { vol, dest });
  synth(t, 440 * 2 ** ((midi - 69) / 12), Math.max(dur, 0.1), vol * 0.5, dest);
}

/* ---------- the call: a pattern on "bum", in syllables or on an instrument ---------- */

/* kind (tasks.js stimulus `hear`): 'neutral', 'syllables', 'instrument', 'syllables+inst'.
   inst: the instrument's sound (a HITS name), for the last two. */
export function call(p, kind, t, spb, inst = 'conga') {
  if (kind === 'instrument' || kind === 'syllables+inst') {
    for (const o of onsets(p)) hit(inst, t + o.b * spb, kind === 'instrument' ? 0.95 : 0.55, master);
    if (kind === 'instrument') return;
    kind = 'syllables';
  }
  if (kind === 'syllables' && kyle?.has(p.id)) {
    kyle.say(p.id, t, { bpm: 60 / spb, dest: route || undefined });
    return;
  }
  if (kind === 'neutral' && kyle?.has(p.id, 'bum')) {
    kyle.say(p.id, t, { bpm: 60 / spb, as: 'bum', dest: route || undefined });
    return;
  }
  // Stand-ins until the takes exist: a low thump for "bum", a bright one for syllables.
  for (const o of onsets(p)) {
    if (kind === 'neutral') hit('log-drum-low', t + o.b * spb, 1, master);
    else hit('log-drum-high', t + o.b * spb, 0.9, master);
  }
}

/* A phone's key (Phone Call's keypad): a touch-tone beep an octave up, a sine with a quiet
   second partial, short and flat. */
function beep(midi, t, dur, vol, dest) {
  const f = 440 * 2 ** ((midi + 12 - 69) / 12);
  const len = Math.min(0.3, Math.max(0.12, dur * 0.6));
  [[1, 1], [2, 0.18]].forEach(([k, v]) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = f * k;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol * v * 0.9, t + 0.005);
    g.gain.setValueAtTime(vol * v * 0.9, t + len - 0.02);
    g.gain.linearRampToValueAtTime(0, t + len);
    o.connect(g).connect(dest || master);
    o.start(t);
    o.stop(t + len + 0.02);
  });
}

/* A gong bowl, struck: a few inharmonic partials that ring on and beat a little. */
function bowl(midi, t, vol, dest) {
  const f = 440 * 2 ** ((midi - 69) / 12);
  [[1, 1, 2.4], [2.71, 0.35, 1.4], [5.15, 0.14, 0.8], [1.004, 0.5, 2.2]].forEach(([k, v, len]) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = f * k;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol * v * 0.9, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0005, t + len);
    o.connect(g).connect(dest || master);
    o.start(t);
    o.stop(t + len + 0.05);
  });
}

/* A sung note, until Kyle's tonal takes are on the site: a soft voice (buzzy source through
   two vowel formants, a little vibrato) on "bum" (a b at the start, an m to close) or "oo".
   meow: a cat's "ow", scooping up into the note (croon). */
function sing(midi, t, dur, vol = 0.5, { bum = false, meow = false, dest = null } = {}) {
  const f = 440 * 2 ** ((midi - 69) / 12);
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(f * (meow ? 0.8 : bum ? 0.97 : 0.985), t);
  o.frequency.exponentialRampToValueAtTime(f, t + (meow ? 0.11 : 0.06));
  const vib = ctx.createOscillator();
  const vg = ctx.createGain();
  vib.frequency.value = 5.2;
  vg.gain.setValueAtTime(0, t);
  vg.gain.linearRampToValueAtTime(f * 0.012, t + dur * 0.6);
  vib.connect(vg).connect(o.frequency);
  const out = ctx.createGain();
  const vowel = meow ? [[760, 6, 1], [1250, 8, 0.5], [2800, 10, 0.15]] : [[bum ? 600 : 420, 8, 1], [bum ? 1050 : 900, 10, 0.45], [2600, 12, 0.12]];
  vowel.forEach(([fq, q, g0]) => {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = fq;
    bp.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = g0;
    o.connect(bp).connect(g).connect(out);
  });
  // The "m" of "bum": the vowel closes to a hum.
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(bum ? 900 : 3000, t);
  lp.frequency.linearRampToValueAtTime(bum ? 4000 : 3000, t + 0.03);
  if (bum) lp.frequency.setTargetAtTime(500, t + dur * 0.55, 0.05);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(vol * 4, t + (bum ? 0.02 : 0.05));
  env.gain.setValueAtTime(vol * 4, t + dur * 0.7);
  env.gain.linearRampToValueAtTime(0, t + dur);
  out.connect(lp).connect(env).connect(dest || route || master);
  o.start(t);
  vib.start(t);
  o.stop(t + dur + 0.05);
  vib.stop(t + dur + 0.05);
}

/* A cat singing in a scene (Night Calls' alley choir, Big Tom's falsetto): the sung voice on
   "ow", through the effects bus, so it stays quiet under a call. midi can be fractional (a cat
   singing flat). t: audio time, now if left out. */
export function croon(midi, t, dur = 0.5, vol = 0.3) {
  if (!ctx) return;
  sing(midi, Math.max(t ?? ctx.currentTime, ctx.currentTime), dur, vol, { meow: true, dest: route || fxBus });
}

/* Sounding do for do re mi, from a groove's key (0 = C ... 11 = B): somewhere from A3 to
   G#4, where kids and grown-ups can both sing do re mi. */
export const doOf = (key = 0) => 57 + ((((key ?? 0) % 12) + 15) % 12);

/* A tonal call: the pattern sung on "bum" (neutral) or in syllables (Kyle's take moved to the
   key, or the sung stand-in), on the game's tuned instrument, or syllables with it. Each note
   is a beat. doMidi: the key (sounding do). */
export function callTonal(p, kind, t, spb, tuneSound = 'harp', doMidi = 60) {
  const mid = (tone) => doMidi + TONES[tone];
  if (kind === 'instrument' || kind === 'syllables+inst') {
    p.tones.forEach((tone, i) => note(tuneSound, mid(tone), t + i * spb, spb * 0.9, kind === 'instrument' ? 0.6 : 0.3, master));
    if (kind === 'instrument') return;
    kind = 'syllables';
  }
  const as = kind === 'neutral' ? 'bum' : 'syllables';
  if (kyle?.has(p.id, as)) {
    kyle.say(p.id, t, { key: doMidi, as, dest: route || master });
    return;
  }
  p.tones.forEach((tone, i) => sing(mid(tone), t + i * spb, spb * 0.8, 0.5, { bum: kind === 'neutral' }));
}

/* Keep a call clear: from `from` to `to` (audio times), every sound but the call and the groove
   (scene effects, gags, wins and misses, transitions, taps) drops almost to silence. The
   groove thins to its pulse at the same time (main.js duck). */
export function clear(from, to) {
  if (!ctx) return;
  const g = fxBus.gain;
  g.setTargetAtTime(0.04, Math.max(ctx.currentTime, from - 0.04), 0.012);
  g.setTargetAtTime(1, Math.max(ctx.currentTime, to), 0.04);
}

/* A learner's own pattern played back (compose). */
export function playBack(p, t, spb, doMidi = 60, tuneSound = 'harp') {
  if (p.kind === 'tonal') {
    p.tones.forEach((tone, i) => note(tuneSound, doMidi + TONES[tone], t + i * spb, spb * 0.9, 0.5));
    return;
  }
  for (const o of onsets(p)) note('marimba', o.syl === 'du' ? 72 : 76, t + o.b * spb, spb * 0.45, 0.35);
}

/* A cue word in Kyle's voice (cues.js ids). false when it isn't recorded yet. */
export function speak(id, t) {
  if (!ctx || !kyle?.hasCue(id)) return false;
  kyle.cue(id, t, { dest: master });
  return true;
}

/* Read aloud (a 🔊 button): Kyle's narration of that spot (narration.js id) once it's
   recorded and published, otherwise the device's voice reading `text`. hush() stops it. */
let talk = 0;
let stopTalk = null;
export async function narrate(id, text) {
  hush();
  const mine = ++talk;
  const c = ac();
  if (c.state === 'suspended') c.resume().catch(() => {});
  await load();
  if (mine !== talk) return;
  if (kyle?.hasCue(`line/${id}`)) {
    stopTalk = await kyle.cue(`line/${id}`, c.currentTime + 0.05, { dest: master });
    if (mine !== talk) hush();
    return;
  }
  if (typeof speechSynthesis === 'undefined') return;
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 0.92;
  speechSynthesis.speak(u);
}
export function hush() {
  talk++;
  stopTalk?.();
  stopTalk = null;
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
}
export const hasNarration = (id) => !!kyle?.hasCue(`line/${id}`);

/* ---------- effects ---------- */

export const fx = {
  cue(t) { [67, 72, 79].forEach((m, i) => note('marimba', m, t + i * 0.06, 0.15, 0.3)); },
  win(t) { [72, 76, 79, 84].forEach((m, i) => note('marimba', m, t + i * 0.07, 0.25, 0.35)); },
  fail(t) {
    note('trombone', 50, t, 0.3, 0.35);
    note('trombone', 47, t + 0.32, 0.6, 0.35);
  },
  scratch(t) {
    t = Math.max(t, ctx.currentTime);
    const len = 0.35;
    const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
    const x = buf.getChannelData(0);
    for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 6;
    bp.frequency.setValueAtTime(3000, t);
    bp.frequency.exponentialRampToValueAtTime(300, t + len);
    const g = ctx.createGain();
    g.gain.value = 0.7;
    src.connect(bp).connect(g).connect(fxBus);
    src.start(t);
  },
  tier(t) { hit('cymbal', t, 0.5); },
  boss(t) { [45, 44, 43].forEach((m, i) => note('trombone', m, t + i * 0.25, 0.25, 0.4)); },
};

/* ---------- the groove ---------- */

// Combo tiers: each adds a layer. 0 pulse, 1 bass, 2 drums, 3 horns, 4 full band; breathers
// play the breakdown layer alone. A groove (grooves.json, from the studio's Groove Lab) is
// notes on a 16th-note grid, so it plays at any tempo. Kyle's recorded loops, if any, play in
// place of the Basic groove's layers at their tempo.
export const LAYERS = ['pulse', 'bass', 'drums', 'horns', 'band'];
export const ALL_LAYERS = [...LAYERS, 'breakdown'];
export const METERS = { '2/4': 'Simple 2/4', '6/8': 'Compound 6/8' };
// Each groove can rename its layers and give them their own icon for the game's band seats.
export const LAYER_DEFAULTS = {
  pulse: { name: 'Pulse', icon: '🥢' },
  bass: { name: 'Bass', icon: '🎸' },
  drums: { name: 'Drums', icon: '🥁' },
  horns: { name: 'Horns', icon: '🎺' },
  band: { name: 'Band', icon: '🎹' },
  breakdown: { name: 'Breakdown', icon: '🌙' },
};
export const layerInfo = (g, name) => ({ ...LAYER_DEFAULTS[name], ...(g?.layerInfo?.[name] || {}) });
// Grid steps in a beat: 16ths of a quarter in 2/4, of a dotted quarter in 6/8.
export const stepsPerBeat = (g) => (g.meter === '6/8' ? 6 : 4);
const ROOTS = [41, 41, 46, 48]; // F F Bb C, one per bar of 2/4 (stand-in when grooves.json is missing)
const CHORD = { 41: [65, 69, 72], 46: [65, 70, 74], 48: [64, 67, 72] };

/* Grooves as the game trusts them. A groove has a name, a key, its layers' names and icons
   (layerInfo, optional) and up to two versions, one per meter (2/4 and 6/8), meant to share
   instruments and chords so the game can switch between them:
   { id, name, key, layerInfo: { bass: { name, icon }, … }, versions: { '2/4': { meter, beats,
   swing, layers, variants }, … } }. A version's variants are other takes on a layer, each with
   its own chance of playing in place of the main one on each time round the loop:
   variants: { bass: [{ chance: 0.1, tracks }] }.
   (A first-format groove, with meter, beats and layers at the top, becomes one version.) */
export function checkGrooves(list) {
  if (!Array.isArray(list)) return [];
  const version = (v, meter) => {
    if (!v || !Number.isInteger(v.beats) || v.beats <= 0 || !v.layers) return null;
    const steps = v.beats * (meter === '6/8' ? 6 : 4);
    const tracks = (list) => (Array.isArray(list) ? list : [])
      .filter((tr) => tr && typeof tr.inst === 'string' && Array.isArray(tr.notes))
      .map((tr) => ({
        inst: tr.inst,
        vol: Math.max(0, Math.min(1.5, Number(tr.vol ?? 1))),
        notes: tr.notes.filter((n) => Number.isInteger(n.s) && n.s >= 0 && n.s < steps),
      }));
    const out = {
      meter,
      beats: v.beats,
      swing: meter === '6/8' ? 0 : Math.max(0, Math.min(1, Number(v.swing) || 0)),
      layers: Object.fromEntries(ALL_LAYERS.map((name) => [name, tracks(v.layers[name])])),
    };
    const variants = ALL_LAYERS.map((name) => [name, (Array.isArray(v.variants?.[name]) ? v.variants[name] : [])
      .filter((x) => x && Array.isArray(x.tracks))
      .map((x) => ({ chance: Math.max(0, Math.min(1, Number(x.chance) || 0)), tracks: tracks(x.tracks) }))])
      .filter(([, list]) => list.length);
    if (variants.length) out.variants = Object.fromEntries(variants);
    return out;
  };
  const info = (x) => {
    const out = {};
    for (const name of ALL_LAYERS) {
      const name2 = String(x?.[name]?.name ?? '').trim().slice(0, 24);
      const icon = String(x?.[name]?.icon ?? '').trim().slice(0, 8);
      const d = LAYER_DEFAULTS[name];
      if ((name2 && name2 !== d.name) || (icon && icon !== d.icon)) {
        out[name] = { ...(name2 && name2 !== d.name ? { name: name2 } : {}), ...(icon && icon !== d.icon ? { icon } : {}) };
      }
    }
    return Object.keys(out).length ? out : null;
  };
  return list.filter((g) => g && typeof g.id === 'string').map((g) => {
    const given = g.versions || (g.layers ? { [g.meter === '6/8' ? '6/8' : '2/4']: g } : {});
    const versions = {};
    for (const meter of Object.keys(METERS)) {
      const v = version(given[meter], meter);
      if (v) versions[meter] = v;
    }
    const layerInfo2 = info(g.layerInfo);
    return { id: g.id, name: String(g.name || g.id), key: Number.isInteger(g.key) ? g.key : 0, ...(layerInfo2 ? { layerInfo: layerInfo2 } : {}),
      ...(Number.isInteger(g.price) && g.price >= 0 ? { price: g.price } : {}), ...(g.hidden === true ? { hidden: true } : {}),
      versions }; // price: music notes, in the closet; hidden: not sold or played (shop.js ownsGroove)
  }).filter((g) => Object.keys(g.versions).length);
}

export const grooveList = (meter = null) => (meter ? grooves.filter((g) => g.versions[meter]) : grooves);
export const grooveNow = () => G;
export function setGroove(id) {
  G = grooves.find((g) => g.id === id) || G || grooves[0] || null;
  return G;
}

/* The meter the groove plays in: the unit's, or a review item's from another unit. The
   switch takes effect on the next beat, at the same place in the loop, so a groove whose
   versions share bars and chords carries on in the other meter. */
let M = '2/4';
// Beat index where the loop starts: games set it to their call, so every call is on bar 1.
let phase = 0;
export function setGroovePhase(i) { phase = i; }
const loopPos = (i, beats) => (((i - phase) % beats) + beats) % beats;
export const grooveMeter = () => M;
export function setGrooveMeter(meter) { M = meter === '6/8' ? '6/8' : '2/4'; }
const versionNow = () => (G ? G.versions[M] || Object.values(G.versions)[0] : null);

/* The tracks a layer plays this time round the loop: each variant gets its own roll of the dice
   (its chance) once per repetition, and the first that comes up plays in place of the main
   take; if none does, the main one plays. force picks one instead: { bass: 0 } is the first
   variant, -1 the main take (the Groove Lab, when you hear the one you are editing). */
const rolls = new WeakMap(); // version → { layer: { rep, tracks } }
function tracksFor(g, name, i, force) {
  const vars = g.variants?.[name] || [];
  if (force && name in force) return force[name] >= 0 && vars[force[name]] ? vars[force[name]].tracks : g.layers[name] || [];
  if (!vars.length) return g.layers[name] || [];
  const rep = Math.floor((i - phase) / g.beats);
  let r = rolls.get(g);
  if (!r) rolls.set(g, (r = {}));
  if (r[name]?.rep !== rep) {
    const won = vars.find((v) => Math.random() < v.chance);
    r[name] = { rep, tracks: won ? won.tracks : g.layers[name] || [] };
  }
  return r[name].tracks;
}

/* One beat (i) of a groove version's layers, at t. In 2/4, swing moves the off-beat 8th toward a
   triplet (1 = full triplet) and the 16ths with it; 6/8 is already in threes. */
let openHat = null; // stops the open hi-hat ringing now
export function playGrooveBeat(g, i, t, spb, { layers, level = 1, dest = grooveBus, force = null }) {
  const pos = loopPos(i, g.beats);
  const per = stepsPerBeat(g);
  const d = g.meter === '6/8' ? 0 : g.swing / 6;
  const warp = (x) => (x < 0.5 ? x * (0.5 + d) / 0.5 : 0.5 + d + (x - 0.5) * (0.5 - d) / 0.5);
  const step = spb / per;
  for (const name of layers) {
    for (const tr of tracksFor(g, name, i, force)) {
      for (const n of tr.notes) {
        if (Math.floor(n.s / per) !== pos) continue;
        const at = t + warp((n.s % per) / per) * spb;
        const vol = tr.vol * (n.v ?? 0.8) * level;
        if (n.m == null) {
          const stop = hit(tr.inst, at, vol, dest);
          // A closed or pedal hi-hat cuts off an open one, as on a real kit.
          if (tr.inst === 'kit-hihat-open') openHat = stop;
          else if ((tr.inst === 'kit-hihat-closed' || tr.inst === 'kit-hihat-pedal') && openHat) {
            const cut = openHat;
            openHat = null;
            setTimeout(() => cut?.(), Math.max(0, (at - ctx.currentTime) * 1000));
          }
        }
        else note(tr.inst, n.m, at, Math.max(1, n.l || 1) * step * 0.95, vol * 0.5, dest);
      }
    }
  }
}

const live = {}; // layer → the pass playing: { src, gain, bpm, from, until } in beats
let lastBeat = -1;

function stopLayer(name, t) {
  const p = live[name];
  if (!p) return;
  delete live[name];
  t = Math.max(t, ctx.currentTime);
  p.gain.gain.setTargetAtTime(0, t, 0.012);
  try { p.src.stop(t + 0.08); } catch { /* already stopped */ }
}

/* Everything off now: pause, intermission, end of a run. */
export function grooveStop() {
  if (!ctx) return;
  Object.keys(live).forEach((n) => stopLayer(n, ctx.currentTime));
  lastBeat = -1;
}

/* Keeps a layer's loop playing through beat i. A pass runs to the loop's end; joining
   mid-loop (a new combo tier, a new tempo) starts at the matching beat inside it. */
function loopLayer(name, i, t, spb) {
  const bpm = Math.round(60 / spb);
  const L = loops[name]?.[bpm];
  if (!L) { stopLayer(name, t); return false; }
  const p = live[name];
  if (p && p.bpm === bpm && i >= p.from && i < p.until) return true;
  const seamless = p && p.bpm === bpm && i === p.until;
  if (!seamless) stopLayer(name, t);
  const pos = loopPos(i, L.beats);
  const end = t + (L.beats - pos) * spb;
  const src = ctx.createBufferSource();
  src.buffer = L.buffer;
  const gain = ctx.createGain();
  if (pos) {
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(1, t + 0.008);
  }
  src.connect(gain).connect(loopBus);
  src.start(t, L.start + pos * spb);
  src.stop(end);
  live[name] = { src, gain, bpm, from: i, until: i + L.beats - pos };
  return true;
}

export function groove(i, t, spb, { tier, mode, duck }) {
  if (mode === 'off') { grooveStop(); return; }
  if (i <= lastBeat) grooveStop(); // the clock started again
  lastBeat = i;
  loopBus.gain.setTargetAtTime(duck ? 0.12 : 1, t, 0.02);
  const rec = {};
  const useLoops = (!G || G.id === 'basic') && M === '2/4';
  for (const [n, name] of ALL_LAYERS.entries()) {
    const want = useLoops && (mode === 'breakdown' ? name === 'breakdown' : name !== 'breakdown' && n <= tier);
    if (want) rec[name] = loopLayer(name, i, t, spb);
    else stopLayer(name, t);
  }
  const V = versionNow();
  if (!V) { standIn(i, t, spb, { tier, mode, duck }, rec); return; }
  // During a call, and while the mic listens, only the pulse keeps the beat, softly: the call
  // has to come through clearly, and the mic hears everything else.
  if (duck) { playGrooveBeat(V, i, t, spb, { layers: ['pulse'], level: duck === 'mic' ? 0.45 : 0.4 }); return; }
  let layers;
  if (mode === 'breakdown') layers = [V.layers.breakdown, ...(V.variants?.breakdown || []).map((x) => x.tracks)].some((ts) => ts.some((tr) => tr.notes.length)) ? ['breakdown'] : ['pulse'];
  else layers = LAYERS.filter((name, n) => n <= tier && !(duck && (name === 'horns' || name === 'band')));
  playGrooveBeat(V, i, t, spb, { layers: layers.filter((name) => !rec[name]), level: duck ? 0.35 : 1 });
}

/* The sampled groove, for every layer Kyle hasn't recorded at this tempo. */
function standIn(i, t, spb, { tier, mode, duck }, rec) {
  const bar = Math.floor(i / 2);
  const onOne = i % 2 === 0;
  const root = ROOTS[bar % 4];
  const g = grooveBus;
  // During a call, and while the mic listens, only the claves keep the beat.
  if (duck) { hit('claves', t, onOne ? 0.3 : 0.2, g); return; }
  const level = duck ? 0.35 : 1;
  if (mode === 'breakdown') {
    if (rec.breakdown) return;
    hit('claves', t, (onOne ? 0.55 : 0.4) * level, g);
    if (onOne) note('bass', root, t, spb * 1.6, 0.4, g);
    hit('shaker', t + spb / 2, 0.25, g);
    return;
  }
  if (!rec.pulse) hit('claves', t, (onOne ? 0.55 : 0.4) * level, g);
  if (tier >= 1 && !rec.bass) note('bass', onOne ? root : root + 7, t, spb * 0.85, 0.42 * level, g);
  if (tier >= 2 && !rec.drums) {
    hit(onOne ? 'bass-drum' : 'snare', t, (onOne ? 0.8 : 0.45) * level, g);
    hit('shaker', t, 0.18 * level, g);
    hit('shaker', t + spb / 2, 0.22 * level, g);
  }
  if (tier >= 3 && !rec.horns && !onOne && !duck) CHORD[root].forEach((m) => note('horn', m, t + spb / 2, spb * 0.35, 0.16, g));
  if (tier >= 4 && !rec.band && !duck) {
    hit('tambourine', t + spb / 2, 0.3, g);
    if (i % 8 === 0) hit('cymbal', t, 0.35, g);
  }
}
