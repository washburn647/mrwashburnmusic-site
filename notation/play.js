/* Plays a tune on the site's recorded instruments (assets/sounds), and the note just written. */
import * as snd from '/lesson/sound.js';
import { midi, pace, full, phase, drumAt, Q } from './tune.js';
import { staves, staffOf } from './staves.js';
import { SOUNDS, HITS, LEVEL } from './sounds.js';
import { PLAYERS, playerOf } from './backing.js';
import { performance as perform, pulse } from './perform.js';

const loaded = new Map();        // each sound that's been asked for: { inst (once it's in), low, high }
/* What's struck for a note, on a staff that sounds like one of HITS or a drum set: { file, level, rate? }. */
const struck = (name, key) => (name === 'drums' ? drumAt(key) : HITS[name] && { file: name, level: HITS[name].level });
/* Gets a sound with the notes these keys need. Until it's in, or without it, sound.js's own tone stands in. */
async function ready(name, keys) {
  // In silent mode an iPad or iPhone mutes a page's notes, unless the page says it plays music.
  if (navigator.audioSession) navigator.audioSession.type = 'playback';
  if (!SOUNDS[name]) {
    await Promise.all([...new Set([...keys].map((key) => struck(name, key)?.file))].filter((file) => file && !loaded.has(file)).map(async (file) => { loaded.set(file, {}); loaded.set(file, { inst: await snd.instrument(file) }); }));
    return;
  }
  // All of what's near the staff to begin with, so writing the next note doesn't wait.
  const has = loaded.get(name) || { inst: null, low: 53, high: 88 }, low = Math.min(has.low, ...keys), high = Math.max(has.high, ...keys);
  loaded.set(name, has);
  if (has.inst && low === has.low && high === has.high) return;
  Object.assign(has, { low, high });
  has.inst = await snd.instrument(name, { lo: low, hi: high }) || has.inst;
}
function strike(name, key, t, dur, vol, dest, ring) {
  const hit = struck(name, key), inst = loaded.get(hit ? hit.file : name)?.inst;
  if (hit) return inst ? inst.hit(t, { vol: vol * 4 * hit.level, dest, rate: hit.rate, dur: ring, release: 0.03 }) : snd.block(t, vol * 2, dest);
  return inst ? inst.note(key, t, dur, { vol: vol * SOUNDS[name].level, dest }) : snd.note(key, t, dur, { vol, dest });
}

/** Lets sound out again, from a tap, if the browser is holding it back. */
export const wake = () => { snd.ac(); };

let last = [];
/** Some pitches at once; or a run of events, one after another at so many seconds a tick. */
export const hear = (pitches, sound) => run([{ p: pitches, len: 0.45 }], sound, 1);
export function run(events, sound, pace) {
  ready(sound, events.flatMap((e) => e.p.map(midi)));
  last.forEach((stop) => stop());
  let t = snd.now() + 0.005;
  last = events.flatMap(({ p, len }) => { const at = t; t += len * pace; return (HITS[sound] ? p.slice(-1) : p).map((x) => strike(sound, midi(x), at, len * pace, 0.22)); });
}

/** A chord strummed from its lowest string, or on a piano played at once: keys, as MIDI has them. */
export async function strum(keys, sound) {
  wake();
  await ready(sound, keys);
  last.forEach((stop) => stop());
  const t = snd.now() + 0.005;
  last = keys.map((key, k) => strike(sound, key, t + (sound === 'piano' ? 0 : k * 0.035), 2.2, 0.22));
}

/* Who plays in a tune, and how loud: each staff in turn, then whoever has the chords. */
function players(tune) {
  const by = PLAYERS[playerOf(tune)];
  return [...staves(tune), by ? { sound: by.sound, level: tune.chordsLevel ?? LEVEL } : { sound: 'guitar', level: 0 }];
}

/** Plays from a measure, or only the stretch [a, b] of one line. at({ m, at }) as each note sounds,
    at being its ticks into the measure; chord(name) as the chord changes; done() at the end. speed: 1
    as the tempo says; again: from the beginning once more at the end, until it's stopped; click: a
    metronome along with it; count: a measure of clicks first. Returns { stop(), set({ speed, again,
    click }), mix() }: mix for when the tune's sounds, or how loud they are, have changed. */
export async function play(tune, from, { only, at, chord = () => {}, done, speed = 1, again = false, click = false, count = false }) {
  const whole = tune.whole || tune;
  let notes, steps, beats, length, who = players(whole), chords;
  /* What there is to play, from a measure on; each note's k is who plays it. */
  function set(start) {
    ({ notes, steps, chords, beats, length } = perform(tune, start, only));
    steps = [...steps, ...chords].sort((x, y) => x.t - y.t);
    for (const x of notes) x.k = x.v === undefined ? who.length - 1 : staffOf(whole, x.v);
  }
  const load = (list) => Promise.all(list.map(({ sound }, k) => { const keys = notes.filter((x) => x.k === k).map((x) => x.midi); return keys.length && ready(sound, new Set(keys)); }));
  set(from);
  await load(who);
  const buses = who.map(({ level }) => snd.bus(level / LEVEL));
  const beat = 60 * Q / pace(whole);     // seconds in a quarter note, at full speed
  if (count) {
    // Into a pickup, what's before it in its measure too.
    const m = only ? only[0].m : from, each = pulse(whole, m), n = (full(whole, m) + phase(whole, m)) / each, long = each / Q * pace(whole) / pace(whole, m);
    beats.unshift(...Array.from({ length: Math.floor(n) }, (_, k) => ({ t: (k - n) * long, strong: k % (full(whole, m) / each) === 0, count })));
  }
  let t0 = snd.now() + 0.12 - Math.min(0, count ? beats[0].t : 0) * beat / speed, p0 = 0;     // when, by the audio clock, it was at p0 (in quarter notes)
  const when = (p) => t0 + (p - p0) * beat / speed, place = (t) => p0 + (t - t0) * speed / beat;
  let n = 0, s = 0, b = 0, over = false;
  const stops = new Set();
  const tick = () => {
    const now = snd.now(), soon = (x) => x && when(x.t) < now + 0.3;
    while (soon(notes[n])) {
      const x = notes[n++];
      stops.add(strike(who[x.k].sound, x.midi, when(x.t) + (x.late || 0), x.dur * beat / speed * x.gate, 0.25 * x.vol, buses[x.k], x.ring && x.ring * beat / speed));
    }
    while (soon(beats[b])) { const x = beats[b++]; if (click || x.count) snd.click(when(x.t), x.strong); }
    let shown = null, on = null;
    while (s < steps.length && when(steps[s].t) <= now) { const x = steps[s++]; if (x.name) on = x; else shown = x; }
    if (shown) at(shown);
    if (on) chord(on.name);
    if (again && n === notes.length && when(length) < now + 0.3) {
      // The next time through begins as this one ends; what's left of this one is already on its way.
      const end = when(length), left = steps.slice(s).map((x) => ({ ...x, t: x.t - length }));
      set(only ? from : 0);
      steps = [...left, ...steps];
      t0 = end; p0 = 0; n = 0; s = 0; b = 0;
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
      if (x.speed) { const now = snd.now(); p0 = place(now); t0 = now; speed = x.speed; }
      again = x.again ?? again;
      click = x.click ?? click;
    },
    async mix() {
      const now = players(whole);
      if (now.length !== who.length) return;
      now.forEach(({ level }, k) => buses[k].gain.setTargetAtTime(level / LEVEL, snd.now(), 0.02));
      await load(now);
      who = now;
    },
  };
}
