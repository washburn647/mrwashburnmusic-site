/* What there is to hear under the notes: water, bubbles, whales and creaks, and a soft band for each
   place, on Cat on a Wire's sound desk (sound.js).

   The two notes to compare always come first. While they play, and till there's an answer, the band
   goes quiet and muffled, as if it were far off through the water, with no tune or chords to mix
   them up: only its drums. Once he's off, it opens up again. It grows with the school: a new player
   comes in with every two fish. */

import * as sound from '../cat-on-a-wire/sound.js';

/* Each place's band. A step is a quarter of a beat, sixteen to a bar; x is a hit and o a soft one.
   from: how many fish are in the school before it joins in. notes: midi, a chord to a bar (they take
   turns), kept to notes that sit under any question. */
const BANDS = {
  reef: { bpm: 104, parts: [
    { i: 'shaker', at: 'x.o.x.o.x.o.x.o.', vol: 0.5, from: 0 },
    { i: 'conga', at: 'x..x..x...x.o...', vol: 0.55, from: 0 },
    { i: 'bass-pizz', at: 'x.....x.x.....x.', notes: [[36, 43, 45, 43], [41, 48, 45, 43]], vol: 0.9, from: 0 },
    { i: 'bongo-high', at: '..o...x...o..x..', vol: 0.4, from: 2 },
    { i: 'ukulele', at: '....x.....x.....', notes: [[60, 64, 67], [60, 65, 69]], chord: true, vol: 0.55, from: 4 },
    { i: 'kit-kick', at: 'x.......x.......', vol: 0.6, from: 6 }] },
  kelp: { bpm: 92, parts: [
    { i: 'log-drum-low', at: 'x.....x...x.....', vol: 0.6, from: 0 },
    { i: 'shaker', at: 'o.x.o.x.o.x.o.x.', vol: 0.4, from: 0 },
    { i: 'bass-pizz', at: 'x.......x...x...', notes: [[45, 40, 43], [41, 48, 43]], vol: 0.9, from: 0 },
    { i: 'log-drum-high', at: '...x....x..x....', vol: 0.5, from: 2 },
    { i: 'guitar', at: 'x.x.x.x.x.x.x.x.', notes: [[57, 60, 64, 67, 64, 60, 64, 60], [53, 57, 60, 64, 60, 57, 60, 57]], vol: 0.4, from: 4 },
    { i: 'claves', at: '..x...x....x....', vol: 0.3, from: 6 }] },
  wreck: { bpm: 84, parts: [
    { i: 'conga', at: 'x.......x..x....', vol: 0.55, from: 0 },
    { i: 'kit-cross-stick', at: '....x.......x...', vol: 0.45, from: 0 },
    { i: 'cello-pizz', at: 'x..x..x.x..x..x.', notes: [[45, 52, 48, 45, 52, 48], [41, 48, 45, 43, 50, 47]], vol: 0.9, from: 0 },
    { i: 'kit-ride', at: 'x...x.x.x...x.x.', vol: 0.3, from: 2 },
    { i: 'electric-piano', at: 'x.......x.......', notes: [[57, 60, 64], [55, 59, 62]], chord: true, vol: 0.5, from: 4 },
    { i: 'bongo-low', at: '......x......x.x', vol: 0.45, from: 6 }] },
  deep: { bpm: 76, parts: [
    { i: 'kit-kick', at: 'x.........x.....', vol: 0.6, from: 0 },
    { i: 'triangle', at: '....o.......x...', vol: 0.3, from: 0 },
    { i: 'electric-piano', at: 'x.......o.......', notes: [[48, 55, 64], [45, 52, 60]], chord: true, vol: 0.6, from: 0 },
    { i: 'shaker', at: 'o...o...o...o...', vol: 0.35, from: 2 },
    { i: 'bass-pizz', at: 'x.....x.....x...', notes: [[36, 43, 36], [45, 40, 45]], vol: 0.9, from: 4 },
    { i: 'log-drum-high', at: '..x....x..x.....', vol: 0.4, from: 6 }] },
};
export const playersOf = (id) => [...new Set(BANDS[id].parts.map((p) => p.i)), ...(id === 'wreck' ? ['creak'] : [])];

let D = null; // the desk: { ac, hiss, room, out }, and what's plugged into it here
let place = '', step = 0, next = 0, later = 0, open = -1;

/** After sound.wake(). */
export function plug() {
  if (D) return;
  const { ac, hiss, room, out } = sound.desk();
  const gain = (v, ...to) => {
    const n = ac.createGain();
    n.gain.value = v;
    for (const x of to) n.connect(x);
    return n;
  };
  const sea = gain(1, out), far = gain(0.9, room, out), filter = ac.createBiquadFilter(), level = gain(0, out);
  filter.type = 'lowpass';
  filter.frequency.value = 400;
  filter.connect(level);
  // Water: a low rumble that swells, and a little wash above it.
  for (const [type, freq, vol, hz, depth] of [['lowpass', 190, 0.24, 0.09, 0.09], ['bandpass', 520, 0.022, 0.16, 0.014]]) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = gain(vol, sea), o = ac.createOscillator(), d = gain(depth, v.gain);
    s.buffer = hiss;
    s.loop = true;
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = 0.5;
    o.frequency.value = hz;
    s.connect(f).connect(v);
    o.connect(d);
    s.start();
    o.start();
  }
  D = { ac, sea, far, distant: far.gain, filter, level };
}
const ramp = (param, v, secs) => param.setTargetAtTime(v, D.ac.currentTime, secs);

/** From the top, in this place. */
export function start(id) {
  place = id;
  step = 0;
  next = 0;
  open = -1;
  later = 2.5;
}
export function stop() {
  place = '';
  if (D) ramp(D.level.gain, 0, 0.15);
}

/** Every frame: t is the audio clock, how is open (he's on his way), hush (listening) or out (the
    school has a band of its own), fish how many are in the school. */
export function keep(t, dt, how, fish) {
  if (!D || t == null || !place) return;
  const now = { open: 1, hush: 0.3, out: 0 }[how];
  if (now !== open) {
    open = now;
    ramp(D.level.gain, now * 0.62, how === 'hush' ? 0.06 : 0.14);
    ramp(D.filter.frequency, how === 'hush' ? 480 : 7000, how === 'hush' ? 0.05 : 0.2);
    ramp(D.distant, how === 'hush' ? 0.1 : 0.9, 0.06);
    ramp(D.sea.gain, how === 'hush' ? 0.6 : 1, 0.1);
  }
  const { bpm, parts } = BANDS[place], len = 15 / bpm;
  if (next < t - 0.2) next = t + 0.1; // the start, or it was paused
  while (next < t + 0.14) {
    const s = step % 16, bar = Math.floor(step / 16);
    for (const p of parts) {
      const hit = p.at[s];
      if (hit === '.' || fish < p.from || (p.notes && how !== 'open')) continue;
      const vol = p.vol * (hit === 'x' ? 1 : 0.55);
      if (!p.notes) { sound.play(p.i, next, { vol, dest: D.filter }); continue; }
      const notes = p.notes[bar % p.notes.length], k = [...p.at.slice(0, s)].filter((c) => c !== '.').length;
      for (const m of p.chord ? notes : [notes[k % notes.length]]) sound.play(p.i, next, { m, dur: len * (p.chord ? 5 : 2.6), vol, dest: D.filter });
    }
    step++;
    next += len;
  }
  if (how === 'open' && (later -= dt) < 0) { // now and then, bubbles going up somewhere
    later = 2 + Math.random() * 4;
    const n = 3 + Math.floor(Math.random() * 5);
    for (let i = 0; i < n; i++) blip(D.ac.currentTime + 0.05 + i * (0.06 + Math.random() * 0.08), 0.035);
  }
}
/** One bubble: a quick rise. */
function blip(t, vol) {
  sound.tone(66 + Math.random() * 14, { t, dur: 0.07, vol, type: 'sine', slide: 9, dest: D.far });
}
/** Bubbles, for something in the game: n of them. */
export function bubbles(n, vol = 0.06) {
  if (D) for (let i = 0; i < n; i++) blip(D.ac.currentTime + i * 0.045 + Math.random() * 0.03, vol);
}
/** Whatever's big in this place, far off, as it goes by. */
export function call() {
  if (!D) return;
  const t = D.ac.currentTime + 0.05, o = { type: 'sine', dest: D.far };
  if (place === 'reef') [0, 0.16, 0.3, 0.52].forEach((k, i) => sound.tone(94 + i * 2, { ...o, t: t + k, dur: 0.12, vol: 0.022, slide: i % 2 ? -7 : 8 })); // dolphins
  else if (place === 'kelp') [0, 0.35].forEach((k) => sound.tone(47, { ...o, t: t + k, dur: 0.4, vol: 0.06, slide: -5 }));
  else if (place === 'wreck') for (const [k, rate] of [[0, 0.5], [0.9, 0.42]]) sound.play('creak', t + k, { vol: 0.8, rate, dest: D.far });
  else for (const [k, m, slide, dur] of [[0, 50, 9, 1.3], [1.1, 59, -12, 1.8]]) sound.tone(m, { ...o, t: t + k, dur, vol: 0.075, slide }); // a whale
}
/** The motor, as he sets off. */
export function motor(secs) {
  if (!D) return;
  const t = D.ac.currentTime;
  for (let k = 0; k < secs; k += 0.07) sound.noise(t + k, 0.05 * Math.sin((k / secs) * Math.PI) + 0.004, 240 + 160 * Math.sin((k / secs) * Math.PI), 0.09);
}
