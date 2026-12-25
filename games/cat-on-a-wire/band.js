/* The band. Under the random notes each place has a groove of its own, which fills out and gets
   louder as the tune meter fills, and thins again after mistakes. A tune gets a steady beat.

   Time is counted in ticks, 12 to a beat, from where a section starts. Patterns are a bar of four
   beats, cut into as many steps as they have letters: x a hit, X a louder one, o a softer one. */

import { CHORDS, chordFor } from './notes.js';
import { play, tone, noise, ALWAYS } from './sound.js';

const BEAT = 12,
  BAR = 48,
  AHEAD = 0.1; // sounds are lined up this many seconds before they're due
const LOUD = { x: 1, X: 1.35, o: 0.5 };

/* parts: [how full the meter has to be, instrument, a pattern (or several, a bar each), volume].
   bass: a pattern for one note's worth of beats: R root, 3 5 6 8 steps above it, A a step into the
   next chord. chords: c short, s a strum down, u up. answer: who plays a few notes after the bird. */
const GROOVES = {
  city: {
    // sneaky jazz
    swing: true,
    parts: [
      [0, 'kit-ride', 'x.Xox.Xo', 0.5],
      [0, 'kit-hihat-pedal', '..x...x.', 0.6],
      [0.25, 'kit-cross-stick', ['......x.', '......x.', '......x.', '...x..x.'], 0.8],
      [0.25, 'kit-kick', 'x...x...', 0.4],
      [0.7, 'kit-snare-ghost', ['...o....', '.....o.x'], 0.5],
    ],
    bass: ['bass-pizz', { 4: ['R.3.5.A.', 'R.5.3.A.', 'R.3.5.6.', 'R.8.5.A.'], 2: ['R.A.', 'R.5.'], 1: ['R.'] }, 1.05],
    chords: [0, 'electric-piano', ['c..c....', '...c..c.', '..c..c..', '.c....c.'], 0.5, 57, 0.18],
    answer: [0.45, 'electric-piano', 0.75, 72],
  },
  farm: {
    // a hoedown
    parts: [
      [0, 'kit-kick', 'X...X...', 0.6],
      [0, 'kit-snare-ghost', 'oxoxoxox', 0.42],
      [0.25, 'tambourine', '..x...x.', 0.8],
      [0.7, 'kit-cross-stick', ['.x.x.x.x', '.x.x.xxx'], 0.45],
    ],
    bass: ['bass-pizz', { 4: ['R...5...', 'R...5.A.', 'R...8.5.', 'R.R.5.A.'], 2: ['R.5.', 'R.A.'], 1: ['R.'] }, 1.1],
    chords: [0, 'guitar', ['..s...s.', '..s..us.', '..s...su'], 0.62, 55, 0.22],
    roll: [0.2, 'banjo', ['13243142', '14231324', '12341243'], 0.62, 60],
    answer: [0.6, 'pizzicato', 0.8, 67],
  },
  sea: {
    // calypso
    parts: [
      [0, 'shaker', 'XoxoXoxo', 0.62],
      [0, 'bongo-low', 'x..x..x.', 0.5],
      [0.25, 'conga', ['......xx', '....x.xx'], 0.7],
      [0.25, 'kit-kick', 'x.....x.', 0.35],
      [0.7, 'agogo', ['..x...x.', '..xx..x.'], 0.4],
      [0.7, 'bongo-high', '.x..x..x', 0.5],
    ],
    bass: ['bass-pizz', { 4: ['R..5..8.', 'R..5..A.', 'R..3..5.'], 2: ['R..5', 'R..A'], 1: ['R.'] }, 1.1],
    chords: [0, 'ukulele', ['s.su.usu', '..su.us.'], 0.42, 60, 0.26],
    answer: [0.45, 'marimba', 0.85, 72],
  },
  snow: {
    // a sleigh ride
    parts: [
      [0, 'sleigh-bells', 'x.x.x.x.', 0.62],
      [0, 'log-drum-high', 'x...x...', 0.42],
      [0, 'log-drum-low', '..x...x.', 0.42],
      [0.25, 'sleigh-bells', '.o.o.o.o', 0.5],
      [0.25, 'triangle', ['......x.', '..x...x.'], 0.3],
      [0.7, 'kit-kick', 'x...x...', 0.45],
      [0.7, 'kit-snare-ghost', '..x...xo', 0.45],
    ],
    bass: ['cello-pizz', { 4: ['R...5...', 'R...5.A.', 'R...3.5.'], 2: ['R.5.', 'R.A.'], 1: ['R.'] }, 1.25],
    chords: [0, 'pizzicato', ['..c...c.', '..c...cc'], 0.62, 60, 0.3],
    answer: [0.45, 'glockenspiel', 0.8, 84],
  },
};
/* A tune's band: the same beat everywhere, with the place's own instruments on top. three: in 6/8. */
const TUNES = {
  two: [['kit-kick', 'X...X...', 0.95], ['kit-snare', '..X...X.', 0.6], ['kit-hihat-closed', 'oxoxoxox', 0.5]],
  three: [['kit-kick', 'X.....X.....', 0.95], ['kit-snare', '...X.....X..', 0.6], ['kit-hihat-closed', 'oxxoxxoxxoxx', 0.45]],
  city: [['electric-piano', '.c.c.c.c', '.cc.cc.cc.cc', 0.62, 60, 0.13]],
  farm: [['guitar', '..s...s.', '...s.....s..', 0.75, 55, 0.25], ['banjo', '13241324', '132432132432', 0.7, 60]],
  sea: [['ukulele', '.s.u.s.u', '..u..u..u..u', 0.55, 60, 0.2], ['shaker', 'xoxoxoxo', 'xooxooxooxoo', 0.5]],
  snow: [['pizzicato', '..c...c.', '...c.....c..', 0.8, 60, 0.3], ['sleigh-bells', 'x.x.x.x.', 'x..x..x..x..', 0.6]],
};
const EARLY = { 'sleigh-bells': 0.045, pizzicato: 0.02, 'cello-pizz': 0.015, 'bass-pizz': 0.015, 'kit-hihat-pedal': 0.012 }; // slow starters

/** Every instrument a place needs, its tunes included. */
export const players = (id) => [
  ...new Set([
    ...ALWAYS,
    ...GROOVES[id].parts.map((p) => p[1]),
    ...['bass', 'chords', 'roll', 'answer'].flatMap((k) => (GROOVES[id][k] || []).filter((x) => typeof x === 'string')),
    ...TUNES[id].map((p) => p[0]),
  ]),
];

const cache = new Map();
/** A pattern as tick -> letter. With swing, the steps between beats come late. */
function steps(p, swing, each = BAR / p.length) {
  const key = p + swing + each;
  if (!cache.has(key)) cache.set(key, new Map([...p].flatMap((c, i) => (c === '.' ? [] : [[i * each + (swing && each === 6 && i % 2 ? 2 : 0), c]]))));
  return cache.get(key);
}
const near = () => 0.92 + Math.random() * 0.16;
const rolled = (a) => (Array.isArray(a) ? a : [a]);
/** The chord's notes from this pitch up, lowest first. */
const voice = (chord, from) => chord.map((s) => from + ((((s - from) % 12) + 12) % 12)).sort((a, b) => a - b);

let S = null; // the section being played

/** Starts a groove for random notes. per: beats from one bird to the next; from: the beat to come in on. */
export function groove(place, per, from) {
  S = { place, per, tick: from * BEAT, chords: [], low: 43, g: GROOVES[place], last: 'G' };
}
/** The chord for bird n, worked out from its note. */
export function harmonise(n, d) {
  S.chords[n] = S.last = chordFor(d, S.last);
}
/** Starts a tune: chords has one for each beat; lead: how many beats go by before the first; lift:
    how many of drums before that. */
export function backing(place, chords, lead, three, lift) {
  S = { place, tune: true, tick: -lift * BEAT, chords, lead, low: 43, three };
}
export const rest = () => {
  S = null;
};

/** Lines up every sound that's nearly due. pos: beats since the section started; rate: beats a
    second; t: the audio clock now; full: how full the meter is; hot: how soon a letter is needed. */
export function keep(pos, rate, t, full, hot) {
  if (!S || t == null) return;
  for (const until = (pos + rate * AHEAD) * BEAT; S.tick <= until; S.tick++) {
    const due = t + (S.tick / BEAT - pos) / rate;
    if (due < t - 0.06) continue; // the screen froze for a moment: leave these out
    if (S.tune) tuneTick(S.tick, due, rate);
    else grooveTick(S.tick, due, rate, full);
    if (hot > 0 && S.tick % 6 === 0) play('claves', due, { vol: 0.35 + hot * 0.75, rate: 1 + hot * 0.5 });
  }
}
const hit = (name, due, letter, vol) => play(name, due - (EARLY[name] || 0), { vol: vol * LOUD[letter] * near() });
function strum(name, notes, due, vol, dur, up) {
  (up ? [...notes].reverse() : notes).forEach((m, i) => play(name, due - 0.012 + i * 0.013, { m, dur, vol: vol * near() * (up ? 0.75 : 1) }));
}
/** A bass note on this step of the chord, near the last one. */
function low(chord, letter, next) {
  let pc;
  if (letter === 'A') {
    const r = next[0] % 12;
    pc = S.g?.swing ? r + (Math.random() < 0.6 ? 11 : 1) : r + (r === 0 || r === 5 ? 11 : 10);
  } else pc = { R: chord[0], 3: chord[1], 5: chord[2], 6: chord[0] + 9, 8: chord[0] }[letter];
  let m = 36 + (pc % 12);
  if (m < 40) m += 12;
  if (letter === '8') m += m < 45 ? 12 : 0;
  else if (letter !== 'R' && m < S.low - 6) m += 12;
  S.low = m;
  return m;
}
const LICKS = ['0123', '3210', '0213', '2320', '0.12', '01.0', '3.10'];

function grooveTick(T, due, rate, full) {
  const { g, per } = S,
    loud = 0.54 + 0.22 * full,
    bar = Math.floor(T / BAR),
    at = T % BAR,
    slot = Math.floor(T / (per * BEAT)),
    inSlot = T % (per * BEAT);
  const name = S.chords[slot] || (slot % 2 ? 'G' : 'C'),
    chord = CHORDS[name],
    next = CHORDS[S.chords[slot + 1] || 'C'],
    three = chord.slice(0, 3);
  for (const [need, who, p, vol] of g.parts) {
    if (full < need) continue;
    const c = steps(rolled(p)[bar % rolled(p).length], g.swing).get(at);
    if (c) hit(who, due, c, vol * loud);
  }
  const [who, lines, vol] = g.bass,
    line = lines[per][slot % lines[per].length],
    b = steps(line, g.swing, 6).get(inSlot);
  if (b) play(who, due - (EARLY[who] || 0), { m: low(chord, b, next), dur: 0.8 / rate, vol: vol * loud * near() });
  if (g.chords && full >= g.chords[0]) {
    const [, w, p, v, from, dur] = g.chords,
      c = steps(p[bar % p.length], g.swing).get(at);
    if (c) strum(w, voice(g.swing ? chord.slice(1) : three, from), due, v * loud, dur, c === 'u');
  }
  if (g.roll && full >= g.roll[0]) {
    const [, w, p, v, from] = g.roll,
      c = steps(p[bar % p.length], false).get(at);
    if (c) {
      const n = voice(three, from);
      play(w, due, { m: c === '4' ? n[0] + 12 : n[c - 1], dur: 0.4, vol: v * loud * near() * (at % 12 ? 0.8 : 1) });
    }
  }
  // An answer to the bird, once it's been caught: it starts from the bird's own note.
  if (inSlot === 0)
    S.lick = per > 1 && S.chords[slot] && full >= g.answer[0] && Math.random() < 0.7 ? LICKS[Math.floor(Math.random() * LICKS.length)] : null;
  if (S.lick) {
    const from = (per / 2) * BEAT,
      k = inSlot - from,
      i = k >= 0 ? steps('0123'.slice(0, per), g.swing, 6).get(k) : null;
    if (i && S.lick[i] !== '.') {
      const [, w, v, up] = g.answer,
        n = voice(three, up);
      n.push(n[0] + 12);
      play(w, due - (EARLY[w] || 0), { m: n[S.lick[i]], dur: 0.5, vol: v * loud * near() });
    }
  }
}
function tuneTick(T, due, rate) {
  if (T < 0) {
    // drums, to bring it in
    const c = steps('s.ssshhl', false, 3).get(T + 2 * BEAT);
    if (c) play({ s: 'kit-snare', h: 'kit-tom-high', l: 'kit-tom-low' }[c], due, { vol: 0.75 + (T + 24) / 40 });
    return;
  }
  const beat = Math.floor(T / BEAT),
    in4 = T % BAR,
    k = beat - S.lead,
    deg = (n) => S.chords[Math.max(0, n)];
  const chord = deg(k);
  if (!chord) return;
  if (T === 0 || (k === 0 && T % BEAT === 0)) play('kit-crash', due, { vol: T ? 0.4 : 0.9 });
  for (const [who, p, vol] of S.three ? TUNES.three : TUNES.two) {
    const c = steps(p, false).get(in4);
    if (c) hit(who, due, c, vol * 1.3);
  }
  if (T % BEAT === 0) {
    if (beat % 2) noise(due, 0.15, 1900, 0.11);
    else tone(41, { t: due, dur: 0.16, vol: 0.34, type: 'triangle', slide: -14 });
    play('bass-pizz', due - EARLY['bass-pizz'], { m: low(chord, beat % 2 ? '5' : 'R'), dur: 0.8 / rate, vol: 1.35 * near() });
  } else if (T % (S.three ? 4 : 6) === 0) noise(due, 0.03, 8000, 0.04);
  for (const [who, two, three, vol, from, dur] of TUNES[S.place]) {
    const c = steps(S.three ? three : two, false).get(in4);
    if (!c) continue;
    if (dur) strum(who, voice(chord, from), due - (EARLY[who] || 0), vol * 1.2, dur, c === 'u');
    else if (from) {
      const n = voice(chord, from);
      play(who, due, { m: c === '4' ? n[0] + 12 : n[c - 1], dur: 0.4, vol: vol * 1.2 * near() });
    } else hit(who, due, c, vol * 1.2);
  }
}
