/* Sounds: the site's recorded instruments, the birds' whistle, and the noises things make.
   Times are on the audio clock, in seconds. Nothing sounds until wake(), which needs a tap. */

import * as samples from '/assets/sounds/samples.js';
import { soundThrough } from '../common.js';

let ac = null,
  master,
  room,
  lead,
  music,
  hiss,
  clapping,
  muted = false,
  held = false;
const LOUD = 0.86;
const got = new Map(),
  asked = new Map(),
  seats = new Map();

/* How much louder or softer to play each recording, so that a volume of 1 is about as loud for
   all of them, and where in the band each one sits, from left (-1) to right (1). */
const TRIM = {
  'kit-kick': [0.62, 0],
  'kit-snare': [0.6, 0.05],
  'kit-snare-ghost': [0.5, 0.05],
  'kit-cross-stick': [0.42, 0.1],
  'kit-hihat-closed': [0.46, 0.3],
  'kit-hihat-pedal': [0.4, 0.3],
  'kit-ride': [0.54, -0.3],
  'kit-crash': [0.3, -0.25],
  'kit-tom-high': [0.6, -0.1],
  'kit-tom-low': [0.8, 0.2],
  tambourine: [0.3, 0.35],
  shaker: [0.5, 0.35],
  'sleigh-bells': [0.3, 0.3],
  triangle: [0.3, -0.35],
  claves: [0.5, 0],
  'bongo-low': [0.75, -0.25],
  'bongo-high': [0.5, -0.3],
  conga: [0.65, -0.3],
  agogo: [0.3, 0.4],
  'log-drum-high': [0.54, -0.2],
  'log-drum-low': [0.55, -0.12],
  'bass-pizz': [0.3, 0],
  'cello-pizz': [0.24, -0.1],
  pizzicato: [0.15, 0.25],
  'electric-piano': [0.075, 0.2],
  guitar: [0.24, -0.25],
  banjo: [0.085, 0.3],
  ukulele: [0.09, 0.25],
  marimba: [0.105, -0.2],
  glockenspiel: [0.13, -0.25],
  swish: [0.75, 0],
  'step-1': [0.55, 0],
  'step-2': [0.55, 0],
  wah: [0.2, 0],
  creak: [0.3, 0],
};
/* The notes each one plays, so that only those are loaded. */
const RANGE = {
  'bass-pizz': [36, 52],
  'cello-pizz': [36, 64],
  pizzicato: [55, 79],
  'electric-piano': [52, 84],
  guitar: [48, 72],
  banjo: [55, 76],
  ukulele: [60, 81],
  marimba: [48, 89],
  glockenspiel: [79, 103],
};
export const ALWAYS = [
  'swish',
  'step-1',
  'step-2',
  'wah',
  'claves',
  'bongo-low',
  'marimba',
  'cello-pizz',
  'bass-pizz',
  'kit-kick',
  'kit-snare',
  'kit-hihat-closed',
  'kit-crash',
  'kit-tom-high',
  'kit-tom-low',
  'glockenspiel',
];

// The recordings can be fetched and unpacked before the first tap, with no sound card involved.
soundThrough(new OfflineAudioContext(1, 1, 44100));

/* Musician Maker's own noises, which aren't among the instruments. */
const NOISES = ['swish', 'step-1', 'step-2', 'wah', 'creak'];
async function noiseOf(name) {
  const s = await samples.load(`/musician-maker/fx/${name}.mp3`);
  return {
    hit(t, { vol, rate, dest }) {
      const src = ac.createBufferSource(),
        v = ac.createGain();
      src.buffer = s.buffer;
      src.playbackRate.value = rate;
      v.gain.value = vol;
      src.connect(v).connect(dest);
      src.start(t, s.start);
    },
  };
}

/** Loads instruments, if they aren't already. One that won't load stays silent. */
export const load = (names) =>
  Promise.all(
    names.map((n) => {
      if (!asked.has(n)) {
        const [lo, hi] = RANGE[n] || [];
        const it = NOISES.includes(n) ? noiseOf(n) : samples.instrument(n, { lo, hi });
        asked.set(n, it.then((i) => got.set(n, i)).catch(() => asked.delete(n)));
      }
      return asked.get(n);
    }),
  );

/** A short room: noise that dies away. */
function echo() {
  const n = ac.sampleRate * 1.3,
    b = ac.createBuffer(2, n, ac.sampleRate);
  for (const k of [0, 1]) {
    const a = b.getChannelData(k);
    let low = 0;
    for (let i = 0; i < n; i++) {
      low += (Math.random() * 2 - 1 - low) * 0.35;
      a[i] = low * Math.exp((-i / n) * 6.5);
    }
  }
  const c = ac.createConvolver();
  c.buffer = b;
  return c;
}
export function wake() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    const limit = ac.createDynamicsCompressor();
    soundThrough(ac, limit);
    Object.entries({ threshold: -14, knee: 12, ratio: 6, attack: 0.004, release: 0.16 }).forEach(([k, v]) => {
      limit[k].value = v;
    });
    master = ac.createGain();
    master.gain.value = muted ? 0 : LOUD;
    limit.connect(master).connect(ac.destination);
    const bus = (vol, wet) => {
      const g = ac.createGain(),
        w = ac.createGain();
      g.gain.value = vol;
      w.gain.value = wet;
      g.connect(limit);
      g.connect(w).connect(room);
      return g;
    };
    room = echo();
    room.connect(limit);
    lead = bus(1, 0.3);
    music = bus(1, 0.22);
    hiss = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const a = hiss.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    clapping = applause();
  }
  if (ac.state !== 'running') ac.resume();
}
/** The desk itself, for a game that plugs in sounds of its own (Fish Finder), once it's awake. */
export const desk = () => ({ ac, hiss, room, out: music });
const volume = () => {
  if (ac) master.gain.setTargetAtTime(muted || held ? 0 : LOUD, ac.currentTime, 0.03);
};
export function mute(on) {
  muted = on;
  volume();
}
/** Quiet while the game is paused. */
export function hold(on) {
  held = on;
  volume();
}

/* The audio clock moves in jumps, and the screen has its own: now() is the audio clock, smoothed
   against the game's, so a beat that's worked out from a frame doesn't wobble. */
let skew = null;
export function now(clock) {
  if (!ac || ac.state !== 'running') {
    skew = null;
    return null;
  }
  const d = ac.currentTime - clock;
  skew = skew == null || Math.abs(d - skew) > 0.05 ? d : skew + (d - skew) * 0.06;
  return clock + skew;
}

function seat(name) {
  if (!seats.has(name)) {
    const pan = TRIM[name]?.[1],
      p = pan && ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain();
    if (p.pan) p.pan.value = pan;
    p.connect(music);
    seats.set(name, p);
  }
  return seats.get(name);
}
/** A recorded note, or a hit when there's no pitch. */
export function play(name, t, { m, dur = 0.5, vol = 1, rate = 1, dest } = {}) {
  const i = got.get(name);
  if (!ac || !i) return;
  t = Math.max(t, ac.currentTime);
  dest ||= seat(name);
  if (m == null) i.hit(t, { vol: vol * TRIM[name][0], rate, dest });
  else i.note(m, t, dur, { vol: vol * TRIM[name][0], dest });
}

/** A plain note, made on the spot. Low ones get more overtones, so a phone can play them. */
export function tone(m, { t = 0, dur = 0.5, vol = 0.22, type = 'triangle', slide = 0, dest } = {}) {
  if (!ac) return;
  t = Math.max(t, ac.currentTime);
  const f = 440 * 2 ** ((m - 69) / 12),
    v = ac.createGain();
  v.gain.setValueAtTime(0, t);
  v.gain.linearRampToValueAtTime(vol, t + Math.min(0.012, dur / 4));
  v.gain.exponentialRampToValueAtTime(0.001, t + dur);
  v.connect(dest || lead);
  for (const [k, a] of type === 'sine'
    ? [[1, 1]]
    : m < 55
      ? [
          [1, 1],
          [2, 0.7],
          [3, 0.4],
          [4, 0.2],
        ]
      : [
          [1, 1],
          [2, 0.25],
          [3, 0.08],
        ]) {
    const o = ac.createOscillator(),
      og = ac.createGain();
    o.type = type;
    og.gain.value = a;
    o.frequency.setValueAtTime(f * k, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(f * k * 2 ** (slide / 12), t + dur);
    o.connect(og).connect(v);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
}
export function noise(t, vol, freq = 6000, dur = 0.05) {
  if (!ac) return;
  t = Math.max(t, ac.currentTime);
  const s = ac.createBufferSource(),
    v = ac.createGain(),
    f = ac.createBiquadFilter();
  s.buffer = hiss;
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = 0.6;
  v.gain.setValueAtTime(vol, t);
  v.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(v).connect(music);
  s.start(t, Math.random(), dur + 0.02);
}
const soon = () => (ac ? ac.currentTime + 0.005 : 0);

/* ---- What makes which noise ---- */

/** A bird's note: its whistle, with something plucked under it. */
export function sing(m, staff, t, dur, vol = 1) {
  tone(m, { t, dur, vol: 0.27 * vol });
  if (staff === 'bass') play('cello-pizz', t, { m, dur: Math.max(dur, 0.5), vol: 1.5 * vol, dest: lead });
  else play('marimba', t, { m, dur: Math.max(dur, 0.6), vol: 1.1 * vol, dest: lead });
}
/** The right letter: the bird chirps, or the owl hoots. */
export function chirp(staff) {
  const t = soon();
  if (staff === 'bass')
    for (const [k, d] of [[0, 0.09], [0.13, 0.17]])
      tone(63, { t: t + k, dur: d + 0.06, vol: 0.09, type: 'sine', slide: -2 });
  else for (const k of [0, 0.07]) tone(98 + k * 30, { t: t + k, dur: 0.06, vol: 0.05, type: 'sine', slide: 7 });
}
export function wrong() {
  const t = soon();
  play('bongo-low', t, { vol: 1.5 });
  play('bongo-low', t + 0.11, { vol: 1.2, rate: 0.84 });
  if (!got.has('bongo-low')) tone(46, { t, dur: 0.16, vol: 0.16, slide: -5 });
}
export function miss(hard) {
  const t = soon();
  if (hard) play('wah', t, { vol: 1.6 });
  else play('swish', t, { vol: 0.5, rate: 0.7 });
  if (hard && !got.has('wah')) tone(64, { t, dur: 0.45, vol: 0.2, slide: -14 });
}
/** He jumps, and lands: a paw on the wire, or on the carpet. */
export const jump = (far) => play('swish', soon(), { vol: 0.3 + far * 0.35, rate: 1.25 - far * 0.35 });
let foot = 0;
export const land = (space) =>
  space ? play('swish', soon(), { vol: 0.4, rate: 0.72 }) : play((foot = 1 - foot) ? 'step-1' : 'step-2', soon(), { vol: 1.2 });
/** The meter's full: a tune is coming. */
export const full = () =>
  [76, 79, 84, 88].forEach((m, i) => {
    tone(m, { t: soon() + 0.2 + i * 0.09, dur: 0.5, vol: 0.1 });
    play('glockenspiel', soon() + 0.2 + i * 0.09, { m: m + 12, dur: 1, vol: 0.9 });
  });
/** The end of a tune, on its do: a big last chord, and the crowd. */
export function tada(doh, cheer) {
  const t = soon();
  [0, 4, 7, 12].forEach((k, i) => {
    tone(doh + 24 + k, { t: t + i * 0.07, dur: 1.6, vol: 0.12 });
    play('glockenspiel', t + i * 0.07, { m: doh + 36 + k, dur: 1.6, vol: 1.1 });
  });
  play('kit-crash', t, { vol: 1.1 });
  play('kit-kick', t, { vol: 1 });
  play('bass-pizz', t, { m: doh, dur: 1.5, vol: 1.2 });
  const s = ac?.createBufferSource();
  if (!s) return;
  const g = ac.createGain();
  g.gain.value = 0.16 + 0.12 * cheer;
  s.buffer = clapping;
  s.connect(g).connect(music);
  s.start(t + 0.25);
}
export const over = () =>
  [67, 64, 60].forEach((m, i) => {
    tone(m, { t: soon() + i * 0.2, dur: 0.5, vol: 0.18 });
    play('cello-pizz', soon() + i * 0.2, { m: m - 12, dur: 0.8, vol: 1.4 });
  });
export const bang = () => noise(soon(), 0.045, 420, 0.3);

/** Three seconds of a small crowd clapping: a few hundred little cracks, thinning out. */
function applause() {
  const r = ac.sampleRate,
    b = ac.createBuffer(1, r * 3.4, r),
    a = b.getChannelData(0);
  for (let i = 0; i < 260; i++) {
    const at = Math.random() ** 1.25 * 3.1,
      v = (0.3 + Math.random() * 0.7) * Math.min(1, at * 6 + 0.2) * (1 - at / 3.3),
      tight = 0.0025 + Math.random() * 0.005,
      tint = 0.25 + Math.random() * 0.4;
    let low = 0,
      last = 0;
    for (let j = 0, k = Math.floor(at * r); j < r * 0.04 && k < a.length; j++, k++) {
      low += (Math.random() * 2 - 1 - low) * tint;
      a[k] += (low - last) * v * Math.exp(-j / r / tight);
      last = low * 0.9;
    }
  }
  return b;
}

/* ---- What a place sounds like behind it all: waves, wind, crickets ---- */

let air = null;
export function ambience(id, night) {
  if (!ac) return;
  if (air?.id !== id) {
    air?.g.gain.setTargetAtTime(0, ac.currentTime, 0.4);
    const old = air;
    if (old) setTimeout(() => old.stop.forEach((n) => n.stop()), 2500);
    const g = ac.createGain(),
      stop = [];
    g.gain.value = 0;
    g.connect(music);
    const lfo = (hz, depth, to) => {
      const o = ac.createOscillator(),
        d = ac.createGain();
      o.frequency.value = hz;
      d.gain.value = depth;
      o.connect(d).connect(to);
      o.start();
      stop.push(o);
    };
    const wash = (type, freq, q, vol, hz, depth) => {
      const s = ac.createBufferSource(),
        f = ac.createBiquadFilter(),
        v = ac.createGain();
      s.buffer = hiss;
      s.loop = true;
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      v.gain.value = vol;
      s.connect(f).connect(v).connect(g);
      s.start();
      stop.push(s);
      lfo(hz, depth, v.gain);
      return f;
    };
    if (id === 'sea') {
      wash('lowpass', 620, 0.3, 0.05, 0.13, 0.04);
      wash('highpass', 2600, 0.3, 0.008, 0.13, 0.0075);
    }
    if (id === 'snow') lfo(0.19, 160, wash('bandpass', 520, 2.2, 0.05, 0.11, 0.035).frequency);
    if (id === 'farm') {
      const o = ac.createOscillator(),
        v = ac.createGain(),
        w = ac.createGain();
      o.frequency.value = 4350;
      v.gain.value = 0.5;
      w.gain.value = 0.5;
      lfo(24, 0.5, v.gain);
      lfo(0.9, 0.5, w.gain);
      o.connect(v).connect(w).connect(g);
      o.start();
      stop.push(o);
    }
    air = { id, g, stop };
  }
  const vol = id === 'farm' ? 0.012 * night : id === 'city' ? 0 : 1;
  air.g.gain.setTargetAtTime(vol, ac.currentTime, 0.5);
}
