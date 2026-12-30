/* Plays a tune on the site's recorded instruments (assets/sounds), and the note just written; and
   makes a tune's sound without playing it, for a file (mp3.js). */
import * as snd from '/lesson/sound.js';
import { midi, pace, full, phase, cap, drumAt, evOf, lastUsed, Q } from './tune.js';
import { staves, staffOf } from './staves.js';
import { SOUNDS, HITS, LEVEL, flows } from './sounds.js';
import { PLAYERS, playerOf } from './backing.js';
import { performance as perform, pulse, steady } from './perform.js';

const loaded = new Map();        // each sound that's been asked for: { inst (once it's in), low, high }
/* What's struck for a note, on a staff that sounds like one of HITS or a drum set: { file, level, rate? }. */
const struck = (name, key) => (name === 'drums' ? drumAt(key) : HITS[name] && { file: name, level: HITS[name].level });
/* Gets a sound with the notes these keys need. Until it's in, or without it, sound.js's own tone stands in. */
async function ready(name, keys) {
  // In silent mode an iPad or iPhone mutes a page's notes, unless the page says it plays music.
  if (navigator.audioSession && navigator.audioSession.type !== 'play-and-record') navigator.audioSession.type = 'playback';       // that's when it listens too (ear.js)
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
/* A note that isn't struck again comes in under the end of the one before, without the sound of a bow, a breath or a
   pick beginning: how long it takes (attack), and how much of its beginning is left out (skip), in seconds. */
const SOFT = { held: { attack: 0.04, skip: 0.06, level: 1 }, plucked: { attack: 0.012, skip: 0.06, level: 0.85 } };
/* ring: a drum's, how long till it's stopped; dead, soft, bend and swell are perform.js's, the last two in seconds here. */
function strike(name, key, t, dur, vol, dest, { ring, dead, soft, bend, swell } = {}) {
  const hit = struck(name, key), inst = loaded.get(hit ? hit.file : name)?.inst, { level = 1, ...how } = (soft && SOFT[flows(name)]) || {};
  if (hit) return inst ? inst.hit(t, { vol: vol * 4 * hit.level, dest, rate: hit.rate, dur: ring, release: 0.03 }) : snd.block(t, vol * 2, dest);
  return inst ? inst.note(key, t, dur, { vol: vol * SOUNDS[name].level * level, dest, bend, swell, ...(dead && { release: 0.03 }), ...how }) : snd.note(key, t, dur, { vol, dest });
}

/** Lets sound out again, from a tap, if the browser is holding it back. */
export const wake = () => { snd.ac(); };
/** What it all plays on, the browser's AudioContext. */
export const context = () => snd.ac();

let ending = null;
/** Stops the tune, if it's playing. */
export const hush = () => ending?.();

let last = [];
/** Some pitches at once; or a run of events, one after another at so many seconds a tick. One that something else plays
    than the staff has what playedBy() says (perform.js). */
export const hear = (pitches, sound) => run([{ p: pitches, len: 0.45 }], sound, 1);
export function run(events, sound, pace) {
  for (const { p, keys = p.map(midi), by = sound } of events) ready(by, keys);
  last.forEach((stop) => stop());
  let t = snd.now() + 0.005;
  last = events.flatMap(({ p, len, by = sound, keys = (HITS[by] ? p.slice(-1) : p).map(midi), vol = 1, apart = 0, dead }) => {
    const at = t;
    t += len * pace;
    return keys.map((key, k) => strike(by, key, at + k * apart, dead ? 0.05 : len * pace, 0.22 * vol, undefined, { dead }));
  });
}

/** Gets what a sound needs to play these keys, before it's asked to. */
export const prepare = (sound, keys) => ready(sound, keys);
const TAP = 400;                 // how long the quickest press lasts, in ms
/** A pitch for as long as it's held down: what lets it go. Bars, strings that are plucked, and drums ring on. */
export function hold(pitch, sound) {
  wake();
  ready(sound, [midi(pitch)]);
  const { group } = SOUNDS[sound] || {}, stop = strike(sound, midi(pitch), snd.now() + 0.005, 5, 0.22), from = performance.now();
  return () => { if (group && group !== 'Bars' && group !== 'Plucked') setTimeout(stop, TAP - performance.now() + from); };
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
/* What there is to play, from a measure on (perform.js); each note's k is who plays it. */
function score(tune, from, only, bars) {
  const whole = tune.whole || tune, all = perform(tune, from, only, bars), last = staves(whole).length;
  for (const x of all.notes) x.k = x.v === undefined ? last : staffOf(whole, x.v);
  return all;
}
/* What plays a note, and getting what they need to play some. */
const plays = (who, x) => x.by || who[x.k].sound;
function load(who, notes) {
  const all = new Map();
  for (const x of notes) { const name = plays(who, x); if (!all.has(name)) all.set(name, new Set()); all.get(name).add(x.midi); }
  return Promise.all([...all].map(([name, keys]) => ready(name, keys)));
}
/* A measure of clicks to go before measure m, or a place in one, { m, at }; into a pickup, what's before it in its measure too. */
function countIn(tune, from) {
  const { m, at } = typeof from === 'object' ? from : { m: from, at: 0 }, each = pulse(tune, m), n = (full(tune, m) + phase(tune, m) + at) / each, long = each / Q * pace(tune) / pace(tune, m);
  return Array.from({ length: Math.floor(n) }, (_, k) => ({ t: (k - n) * long, strong: k % (full(tune, m) / each) === 0, count: true }));
}
/* One of the notes: at t, with a quarter note lasting beat seconds. */
const sing = (who, buses, x, t, beat) => strike(plays(who, x), x.midi, t + (x.late || 0), x.dur * beat * x.gate, 0.25 * x.vol, buses[x.k], { ring: x.ring && x.ring * beat, dead: x.dead, soft: x.soft, bend: x.bend?.map(([at, by]) => [at * beat, by]), swell: x.swell?.map(([at, by]) => [at * beat, by]) });

/** Plays from a measure, or only the stretch [a, b] of one line, or no further than the measures bars,
    [first, last]; from and bars can be places, too (perform.js). at({ m, at, voice, over, after }) as each note sounds, at being its ticks into the measure,
    and in a round voice which one it is, from 0, and over that that one is done; after(is) is that voice's next one
    that is() says yes to; chord(name) as the chord changes; done() at the end. speed: 1 as the tempo says; again:
    from the beginning (of those measures) once more at the end, until it's stopped, and lap() is asked how fast each
    time; click: a metronome along with it; count: a measure of clicks first; volume: over all of it, 1 as usual. Returns { stop(),
    set({ speed, again, click, volume }), mix() }: mix for when the tune's sounds, or how loud they are, have changed. */
export async function play(tune, from, { only, bars, at, chord = () => {}, done, speed = 1, again = false, lap = () => speed, click = false, count = false, volume = 1 }) {
  const whole = tune.whole || tune;
  let notes, steps, beats, length, who = players(whole);
  function set(start) {
    let chords;
    ({ notes, steps, chords, beats, length } = score(tune, start, only, bars));
    steps = [...steps, ...chords].sort((x, y) => x.t - y.t);
  }
  set(from);
  await load(who, notes);
  const all = snd.bus(volume), buses = who.map(({ level }) => snd.bus(level / LEVEL, all));
  const beat = 60 * Q / pace(whole);     // seconds in a quarter note, at full speed
  if (count) beats.unshift(...countIn(whole, only ? only[0].m : from));
  let t0 = snd.now() + 0.12 - Math.min(0, count ? beats[0].t : 0) * beat / speed, p0 = 0;     // when, by the audio clock, it was at p0 (in quarter notes)
  const when = (p) => t0 + (p - p0) * beat / speed, place = (t) => p0 + (t - t0) * speed / beat;
  let n = 0, s = 0, b = 0, over = false;
  const stops = new Set();
  const tick = () => {
    const now = snd.now(), soon = (x) => x && when(x.t) < now + 0.3;
    while (soon(notes[n])) {
      const x = notes[n++];
      stops.add(sing(who, buses, x, when(x.t), beat / speed));
    }
    while (soon(beats[b])) { const x = beats[b++]; if (click || x.count) snd.click(when(x.t), x.strong, undefined, all); }
    let on = null;
    const shown = [];                    // the last of each voice's
    while (s < steps.length && when(steps[s].t) <= now) { const x = steps[s++]; if (x.name) on = x; else shown[x.voice || 0] = x; }
    shown.forEach((x) => at({ ...x, after: (is) => steps.slice(s).find((y) => !y.name && !y.over && y.voice === x.voice && is(y)) }));
    if (on) chord(on.name);
    if (again && n === notes.length && when(length) < now + 0.3) {
      // The next time through begins as this one ends; what's left of this one is already on its way.
      const end = when(length), left = steps.slice(s).map((x) => ({ ...x, t: x.t - length }));
      set(only ? from : bars ? bars[0] : 0);
      steps = [...left, ...steps];
      t0 = end; p0 = 0; n = 0; s = 0; b = 0;
      speed = lap();
    } else if (now > when(length) + 0.2) { stop(); done(); }
  };
  const timer = setInterval(tick, 40);
  tick();
  function stop() {
    if (over) return;
    over = true;
    if (ending === end) ending = null;
    clearInterval(timer);
    stops.forEach((f) => f());
  }
  function end() { stop(); done(); }
  ending = end;
  return {
    stop,
    set(x) {
      if (x.speed) { const now = snd.now(); p0 = place(now); t0 = now; speed = x.speed; }
      again = x.again ?? again;
      click = x.click ?? click;
      if (x.volume !== undefined) all.gain.setTargetAtTime(x.volume, snd.now(), 0.02);
    },
    async mix() {
      const now = players(whole);
      if (now.length !== who.length) return;
      now.forEach(({ level }, k) => buses[k].gain.setTargetAtTime(level / LEVEL, snd.now(), 0.02));
      await load(now, notes);
      who = now;
    },
  };
}

/* When something he heard and played to happened (an event's timeStamp), by the audio clock: the sound takes a while to get out. */
function heardAt(when) {
  const c = snd.ac(), { contextTime, performanceTime } = c.getOutputTimestamp?.() || {};
  return performanceTime ? contextTime + (when - performanceTime) / 1000 : c.currentTime - (c.outputLatency || c.baseLatency || 0) + (when - performance.now()) / 1000;
}
/** What he plays line v along with himself, from measure m on: a measure of clicks, then clicks for as long as it
    takes, with the other staves and the chords, straight through (no repeats, and nothing held). beat({ m, nth, of, part, count, long, at })
    as each click sounds: which one in its measure, of how many, how much of the measure has gone, whether it's before he
    begins, how many seconds it lasts, and when it was, as an event's timeStamp has it.
    Returns { stop(), at(when): where in the music something happened, in ticks from the start of measure m }. */
export async function along(tune, v, m, { speed = 1, beat = () => {} } = {}) {
  const others = steady(tune);
  for (const M of others.measures) {
    const mute = [{ len: evOf(M, v).reduce((t, e) => t + e.len, 0), d: 0, dots: 0, p: [], full: true }];
    if (v) M.lines[v - 1] = mute; else M.ev = mute;
    for (const k of ['rs', 're', 'end', 'sign', 'jump']) delete M[k];
  }
  const { notes } = score(others, m, null, [m, lastUsed(others)]), who = players(others), quarter = 60 * Q / pace(tune) / speed;
  await load(who, notes);
  const buses = who.map(({ level }) => snd.bus(level / LEVEL));
  // Each measure from m on, and as many like the last one as he needs: when it starts, in quarter notes and in ticks.
  const bars = [];
  function bar(k) {
    while (bars.length <= k) {
      const was = bars.at(-1), j = m + bars.length, q = Math.min(j, tune.measures.length - 1), there = j === q;
      bars.push({ t: was ? was.t + was.size / Q * was.rate : 0, ticks: was ? was.ticks + was.size : 0, size: there ? cap(tune, q) : full(tune, q), ph: there ? phase(tune, q) : 0, each: pulse(tune, q), full: full(tune, q), rate: pace(tune) / pace(tune, q) });
    }
    return bars[k];
  }
  const first = bar(0), clicks = countIn(tune, m).map((x, k) => ({ ...x, m, nth: k % (first.full / first.each), of: first.full / first.each, long: first.each / Q * first.rate * quarter }));
  let made = 0, n = 0, b = 0, shown = 0;
  const more = () => {
    const { t, size, ph, each, full: all, rate } = bar(made);
    for (let x = Math.ceil(ph / each) * each; x < ph + size; x += each) clicks.push({ t: t + (x - ph) / Q * rate, strong: x % all === 0, m: m + made, nth: x % all / each, of: Math.ceil(all / each), part: (x - ph) / size, long: each / Q * rate * quarter });
    made++;
  };
  more();
  const t0 = snd.now() + 0.15 - Math.min(0, clicks[0].t) * quarter, when = (t) => t0 + t * quarter, stops = new Set();
  const tick = () => {
    const now = snd.now();
    for (; notes[n] && when(notes[n].t) < now + 0.3; n++) stops.add(sing(who, buses, notes[n], when(notes[n].t), quarter));
    for (; when(clicks[b].t) < now + 0.3; b++) { snd.click(when(clicks[b].t), clicks[b].strong); if (b === clicks.length - 1) more(); }
    while (shown < b && when(clicks[shown].t) <= now && !over) { const x = clicks[shown++]; beat({ ...x, at: performance.now() - (now - when(x.t)) * 1000 }); }
  };
  let over = false;
  const timer = setInterval(tick, 25);
  tick();
  return {
    stop() { over = true; clearInterval(timer); stops.forEach((f) => f()); },
    at(when) {
      const t = (heardAt(when) - t0) / quarter;
      let k = 0;
      while (t >= bar(k + 1).t) k++;
      return bar(k).ticks + (t - bar(k).t) * Q / bar(k).rate;
    },
  };
}

const RATE = 44100, PIECE = 10, TAIL = 5;       // samples a second; seconds made at a time, and how long the last note has to die away
/** How long a tune is, in seconds, once through at full speed, or from one place in it to another (bars, as play has them); 0 when there's nothing in it. */
export function lasts(tune, bars) { const { notes, length } = perform(tune, bars?.[0], null, bars); return notes.length && length * 60 * Q / pace(tune); }
/** A tune as it plays from the beginning, or that much of it, times over, made without playing it, a good deal faster:
    { samples (one channel), rate }. on: { progress(part) as it goes, 0 to 1, signal: to stop it }. */
export async function render(tune, { speed = 1, click = false, count = false, times = 1, bars } = {}, { progress = () => {}, signal } = {}) {
  const who = players(tune), start = bars?.[0] ?? 0, { notes, beats, length } = score(tune, start, null, bars), beat = 60 * Q / pace(tune) / speed, long = length * beat;
  await load(who, notes);
  /* Some seconds of sound, from what fill(context) puts in it. */
  function made(secs, fill) {
    if (signal?.aborted) throw new DOMException('Stopped', 'AbortError');
    const c = new OfflineAudioContext(1, Math.ceil(secs * RATE), RATE);
    fill(c);
    return c.startRendering();
  }
  const silence = (secs) => new AudioBuffer({ length: Math.ceil(secs * RATE), sampleRate: RATE, numberOfChannels: 1 });
  /* Adds some sound to more of it, from at seconds in. */
  function add(sum, sound, at) {
    const x = sum.getChannelData(0), y = sound.getChannelData(0), to = Math.round(at * RATE), last = Math.min(y.length, x.length - to);
    for (let i = 0; i < last; i++) x[to + i] += y[i];
  }
  const tick = (c, x, t) => snd.click(t, x.strong, undefined, c.destination);
  // Once through, in pieces (thousands of notes at once are slow), each with all of the notes that start in it.
  const once = silence(long + TAIL), all = (click ? [...notes, ...beats] : notes).map((x) => ({ ...x, at: x.t * beat })), jobs = [];
  for (let a = 0; a < long; a += PIECE) { const some = all.filter((x) => x.at >= a && x.at < a + PIECE); if (some.length) jobs.push([a, some]); }
  const many = jobs.length;
  await Promise.all([1, 2, 3].map(async () => {
    for (let job; (job = jobs.shift());) {
      const [a, some] = job;
      add(once, await made(Math.max(...some.map((x) => x.at - a + (x.dur || 0) * beat)) + TAIL, (c) => {
        const buses = who.map(({ level }) => snd.bus(level / LEVEL, c.destination));
        for (const x of some) if (x.midi === undefined) tick(c, x, x.at - a); else sing(who, buses, x, x.at - a, beat);
      }), a);
      progress((1 - jobs.length / many) * 0.8);
    }
  }));
  // Then as many times as that, after the clicks, through what it's all played through.
  const first = count ? countIn(tune, start) : [], from = 0.05 - (first[0]?.t || 0) * beat, dry = silence(from + times * long + TAIL);
  if (count) add(dry, await made(from, (c) => { for (const x of first) tick(c, x, from + x.t * beat); }), 0);
  for (let k = 0; k < times; k++) add(dry, once, from + k * long);
  const whole = await made(dry.duration, (c) => { const src = c.createBufferSource(); src.buffer = dry; src.connect(snd.way(c)); src.start(); });
  progress(1);
  return { samples: whole.getChannelData(0), rate: RATE };
}
