/* Plays a tune on the lesson pages' piano (lesson/sound.js), and the note just written. */
import * as snd from '/lesson/sound.js';
import { midi, beatOf, Q } from './tune.js';
import { performance as perform } from './perform.js';

let inst = null;       // the recorded piano once it's in; until then, and without it, sound.js's own tone
let low = 53, high = 88;
/* With the notes these keys need. */
async function ready(keys) {
  const lo = Math.min(low, ...keys), hi = Math.max(high, ...keys);
  if (inst && lo === low && hi === high) return;
  // In silent mode an iPad or iPhone mutes a page's notes, unless the page says it plays music.
  if (navigator.audioSession) navigator.audioSession.type = 'playback';
  low = lo; high = hi;
  inst = await snd.instrument('piano', { lo, hi }) || inst;
}
const strike = (...a) => (inst || snd).note(...a);

/** Lets sound out again, from a tap, if the browser is holding it back. */
export const wake = () => { snd.ac(); };

let last = [];
export function hear(pitches) {
  ready(pitches.map(midi));
  last.forEach((stop) => stop());
  const t = snd.now() + 0.005;
  last = pitches.map((p) => strike(midi(p), t, 0.45, { vol: 0.22 }));
}

/** Plays from a measure, or only the stretch [a, b] of one line. at({ m, at }) as each note sounds,
    at being its ticks into the measure; done() at the end. speed: 1 as the tempo says; again: from
    the beginning once more at the end, until it's stopped. Returns { stop(), set({ speed, again }) }. */
export async function play(tune, from, { only, at, done, speed = 1, again = false }) {
  let { notes, steps, length } = perform(tune, from, only);
  await ready(notes.map((x) => x.midi));
  const beat = 60 / (tune.tempo * beatOf(tune) / Q);     // seconds in a quarter note, at full speed
  const bus = snd.bus(1);
  let t0 = snd.now() + 0.12, p0 = 0;                     // when, by the audio clock, it was at p0 (in quarter notes)
  const when = (p) => t0 + (p - p0) * beat / speed, place = (t) => p0 + (t - t0) * speed / beat;
  let n = 0, s = 0, over = false;
  const stops = new Set();
  const tick = () => {
    const now = snd.now();
    while (n < notes.length && when(notes[n].t) < now + 0.3) {
      const x = notes[n++];
      stops.add(strike(x.midi, when(x.t), x.dur * beat / speed * x.gate, { vol: 0.25 * x.vol, dest: bus }));
    }
    let shown = null;
    while (s < steps.length && when(steps[s].t) <= now) shown = steps[s++];
    if (shown) at(shown);
    if (again && n === notes.length && when(length) < now + 0.3) {
      // The next time through begins as this one ends; what's left of this one is already on its way.
      const end = when(length), left = steps.slice(s).map((x) => ({ ...x, t: x.t - length }));
      ({ notes, steps, length } = perform(tune, only ? from : 0, only));
      steps = [...left, ...steps];
      t0 = end; p0 = 0; n = 0; s = 0;
    } else if (now > when(length) + 0.2) { stop(); done(); }
  };
  const timer = setInterval(tick, 40);
  tick();
  function stop() {
    if (over) return;
    over = true;
    clearInterval(timer);
    stops.forEach((f) => f());
  }
  return {
    stop,
    set(x) {
      const now = snd.now();
      if (x.speed && now > t0) { p0 = place(now); t0 = now; }
      speed = x.speed || speed;
      again = x.again ?? again;
    },
  };
}
