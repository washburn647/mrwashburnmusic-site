/* Parts to go with a tune, each on a staff of its own: a bass line or a piano's left hand from its chords, a
   harmony over or under it, or a bordun. One that's asked for again goes over the one there was, so he can try
   the other kind, or change the chords. Pure, like tune.js. */
import { CLEFS, every, line, isRest, midi, keyAlter, keyAt, modeAt, tonic, chordOf, pcOf, KINDS, shift, valueOf, restsFor, cap, phase, full, beatOf, starts, lastUsed, fitting, setClef, putTimed, evOf, tidy } from './tune.js';
import { staves, staffOf, addStaff, nameStaff, setSound, about, MOST } from './staves.js';
import { grid } from './backing.js';
import { harmonize, chordAt, PART, his } from './harmony.js';

/** What there are, as the menu says them. */
export const PARTS = { bass: 'Bass line', left: 'Left hand', above: 'Harmony above', below: 'Harmony below', bordun: 'Bordun', broken: 'Broken bordun' };
/* What each one's staff is called; a left hand is only joined to the staff over it. */
const STAFF = { bass: PART.bass, above: PART.harmony, below: PART.harmony, bordun: PART.bordun, broken: PART.bordun };
const LETTERS = 'CDEFGAB';

/* A chord's notes: [{ n (its letter, 0 to 6), a, pc }], the root first. */
const OVER = { 0: 0, 2: 1, 3: 2, 4: 2, 5: 3, 6: 4, 7: 4, 8: 4, 9: 5, 10: 6, 11: 6, 13: 8, 14: 8, 15: 8, 17: 10, 18: 10, 21: 12 };       // how many letters over it, by semitones
function notesOf(name) {
  const { root, kind } = chordOf(name), from = { n: 28 + LETTERS.indexOf(root.step), a: root.alter };
  return KINDS.find(([k]) => k === kind)[2].map((up) => { const x = shift(from, kind === 'diminished-seventh' && up === 9 ? 6 : OVER[up], up); return { n: x.n % 7, a: x.a, pc: midi(x) % 12 }; });
}
/* A note as a pitch, the first there is from key low up. */
function up({ n, a }, low) {
  const at = midi({ n, a });
  return { n: n + 7 * Math.ceil((low - at) / 12), a };
}
/* Home and the fifth over it, in a measure's key. */
function homeAnd5th(tune, m) {
  const [home, , fifth] = notesOf(tonic(keyAt(tune, m), modeAt(tune, m)));
  return [home, fifth];
}

/* Some of a measure as notes (or a rest): as few as can be written, tied. */
function held(tune, m, t, len, p) {
  const v = valueOf(len), bits = v ? [{ len, ...v }] : restsFor(tune, m, phase(tune, m) + t, len);
  return bits.map((b, k) => ({ len: b.len, d: b.d, dots: b.dots, p: p.map((x) => ({ n: x.n, a: x.a })), ...(p.length && k < bits.length - 1 ? { tie: true } : {}) }));
}
const rest = (tune, m) => [{ len: cap(tune, m), d: 0, dots: 0, p: [], full: true }];
/* A measure in pieces, cut at these times: [{ t, len, name (the chord that's on, by the end of its first beat) }]. */
const cutAt = (tune, m, times) => [...new Set([0, ...times])].filter((t) => t < cap(tune, m)).sort((a, b) => a - b)
  .map((t, k, all) => { const len = (all[k + 1] ?? cap(tune, m)) - t; return { t, len, name: chordAt(tune, m, t + Math.min(len, beatOf(tune, m)) - 1) }; });
/* Where the strong beats of a measure are, and the chords that come in (one in a triplet, with its beat). */
const strong = (tune, m) => { const ph = phase(tune, m), out = []; for (let base = 0; base < ph + cap(tune, m); base += full(tune, m)) for (const [t, boom] of grid(tune, m)) if (boom && base + t >= ph) out.push(base + t - ph); return out; };
const changes = (tune, m) => { const ph = phase(tune, m), beat = beatOf(tune, m); return tune.measures[m].chords.map(({ t }) => (t % 12 ? Math.max(0, Math.floor((ph + t) / beat) * beat - ph) : t)); };

/* The root on each strong beat, taking turns with the fifth while a chord lasts, from a bass's lowest string (low). At the end it's one long root. */
function bass(tune, list, low) {
  let on = '', turn = 0;
  const end = lastUsed(tune), last = starts(tune.measures[end]).findLast((t, i) => !isRest(tune.measures[end].ev[i])) ?? 0;
  return list.map((m) => {
    const booms = strong(tune, m).filter((t) => m < end || t <= last);
    if (booms.length > 1) turn = 0;
    return cutAt(tune, m, [...booms, ...changes(tune, m)]).flatMap(({ t, len, name }) => {
      if (!name) return held(tune, m, t, len, []);
      if (name !== on) turn = 0;
      on = name;
      const [root, , fifth = root] = notesOf(name), under = chordOf(name).bass, first = under ? { n: LETTERS.indexOf(under.step), a: under.alter } : root;
      return held(tune, m, t, len, [up(m === end && t >= last ? root : turn++ % 2 ? (under ? root : fifth) : first, low)]);
    });
  });
}

/* Each chord held, whichever way up moves the hand least from the one before, under the tune (line L). */
function leftHand(tune, L, list) {
  let was = null;
  return list.map((m) => cutAt(tune, m, changes(tune, m)).flatMap(({ t, len, name }) => {
    if (!name) return held(tune, m, t, len, []);
    const all = notesOf(name), some = all.length > 3 ? [all[0], all[1], all[3]] : all, high = Math.min(64, ...L.measures[m].ev.flatMap((e) => e.p.map(midi)));
    const ways = [43, 45, 47, 48, 50, 52, 53].flatMap((low) => some.map((x, k) => { const p = [up(x, low)]; for (let j = 1; j < some.length; j++) p.push(up(some[(k + j) % some.length], midi(p.at(-1)) + 1)); return p; }));
    // The first is the right way up if it can be, near the middle of the staff.
    const moved = (p) => (was ? p.reduce((s, x, k) => s + Math.abs(midi(x) - midi(was[k] || was.at(-1))), 0) : Math.abs(midi(p[0]) - 50) + (midi(p[0]) % 12 === some[0].pc ? 0 : 6));
    const cost = (p) => moved(p) + 2 * Math.max(0, midi(p.at(-1)) - high + 1) + Math.max(0, 45 - midi(p[0]));
    was = ways.reduce((a, b) => (cost(b) < cost(a) ? b : a));
    return held(tune, m, t, len, was);
  }));
}

/* Home and the fifth: together on the strong beats, or one after the other on every beat. */
function bordun(tune, list, broken) {
  return list.map((m) => {
    if (!m && tune.pickup) return rest(tune, m);
    const [home, fifth] = homeAnd5th(tune, m), low = up(home, 48), high = up(fifth, midi(low)), beat = beatOf(tune, m), ph = phase(tune, m), of = full(tune, m) / beat;
    if (!broken) return cutAt(tune, m, strong(tune, m)).flatMap(({ t, len }) => held(tune, m, t, len, [low, high]));
    const beats = Array.from({ length: Math.ceil((ph + cap(tune, m)) / beat) }, (_, k) => k * beat - ph).filter((t) => t >= 0);
    return cutAt(tune, m, beats).flatMap(({ t, len }) => { const k = Math.floor((ph + t) / beat); return held(tune, m, t, len, [(of === 3 ? k % 3 : k % 2) ? high : low]); });
  });
}

/* The tune's own rhythm, a third from it, or a fourth, a fifth or a sixth where that's in the chord. Which one is
   weighed all the way through, so it goes along with the tune as smoothly as it can. way: 1 over it, -1 under. */
const FAR = { 2: 0, 5: 0.4, 3: 0.7, 4: 1 };
function harmony(tune, L, list, way) {
  // Notes that are tied are one.
  const notes = [], fits = fitting(L);
  let on = null;
  for (const m of list) {
    const at = starts(L.measures[m]), ph = phase(tune, m), beat = beatOf(tune, m);
    L.measures[m].ev.forEach((e, i) => {
      if (isRest(e)) { on = null; return; }
      const x = way > 0 ? e.p.at(-1) : e.p[0];
      if (on && midi(on.x) === midi(x)) on.all.push(e); else {
        const name = chordAt(tune, m, at[i]), key = keyAt(tune, m), chord = name ? notesOf(name) : [];
        const ways = Object.keys(FAR).map(Number).map((k) => ({ k, n: x.n + way * k })).filter(({ n }) => fits(n)).map((y) => {
          const of = chord.find((c) => c.n === y.n % 7), z = { ...y, a: of ? of.a : keyAlter(key, y.n) }, apart = Math.abs(midi(z) - midi(x));
          return { ...z, cost: FAR[y.k] + (!chord.length || of ? 0 : (at[i] + ph) % beat ? 0.35 : 1.6) + (apart === 6 ? 0.5 : 0) };
        });
        notes.push({ x, all: [e], ways: ways.length ? ways : [{ k: 0, n: x.n, a: x.a, cost: 0 }] });
      }
      on = e.tie ? notes.at(-1) : null;
    });
  }
  let best = null;
  for (const [i, { x, ways }] of notes.entries()) {
    const by = i ? x.n - notes[i - 1].x.n : 0;        // where the tune stays on a note, so does this if it can
    best = ways.map((y) => {
      const from = best ? best.map((b) => ({ b, sum: b.sum + (by ? 0.15 : 0.5) * Math.abs(y.n - b.y.n - by) + (y.k === 4 && b.y.k === 4 && y.n !== b.y.n ? 1.5 : 0) })).reduce((p, q) => (q.sum < p.sum ? q : p)) : { b: null, sum: 0 };
      return { y, sum: from.sum + y.cost, was: from.b };
    });
  }
  const to = new Map();
  for (let b = best?.reduce((p, q) => (q.sum < p.sum ? q : p)), i = notes.length - 1; b; b = b.was, i--) for (const e of notes[i].all) to.set(e, { n: b.y.n, a: b.y.a });
  return list.map((m) => L.measures[m].ev.map((e) => ({ len: e.len, d: e.d, dots: e.dots, p: to.has(e) ? [{ ...to.get(e) }] : [], ...Object.fromEntries(['tie', 'tup', 'slur', 'full'].filter((k) => e[k]).map((k) => [k, e[k]])) })));
}

/** Writes one of PARTS for the staff line v is on (or from a part, the tune it's for), in measures from to to. Where
    there are no chords for it yet, it has those that fit (a bass line's and a left hand's are written over the music).
    Returns { at (the line it's on), added (that's a new one), over (it went over some notes) }; null when there's
    nothing there to go with; or 0 when there are as many staves as there can be. */
export function accompany(tune, v, what, { from = 0, to = lastUsed(tune) } = {}) {
  const all = staves(tune), here = staffOf(tune, v), of = all.slice(0, here + 1).findLast(his) || all.find(his), k = all.indexOf(of);
  const list = Array.from({ length: to - from + 1 }, (_, i) => from + i), L = of && line(tune, of.v);
  if (!of || !list.some((m) => L.measures[m].ev.some((e) => !isRest(e)))) return null;
  const old = what === 'left' ? (all[k + 1]?.brace ? all[k + 1] : null) : all.find((s) => s.name === STAFF[what]);
  if (!old && all.length >= MOST) return 0;
  const from0 = chordAt(tune, from, 0) || list.some((m) => tune.measures[m].chords.length), chorded = from0 || /bass|left/.test(what) ? tune : structuredClone(tune);
  if (!from0 && !/bordun|broken/.test(what)) harmonize(chorded, { from, to });
  const made = what === 'bass' ? bass(tune, list, old && !CLEFS[old.clef].octave ? 40 : 28) : what === 'left' ? leftHand(tune, L, list) : /above|below/.test(what) ? harmony(chorded, line(chorded, of.v), list, what === 'above' ? 1 : -1) : bordun(tune, list, what === 'broken');
  let at = old?.v;
  if (!old) {
    // A harmony goes under the tune, and a left hand if it has one; a bass line and a bordun under them all.
    const next = all.findIndex((s, i) => i > k && !s.brace), under = what === 'left' ? of.v : /above|below/.test(what) && next > 0 ? all[next - 1].v : every(tune).length - 1;
    at = addStaff(tune, under, { clef: { bass: 'bass8', left: 'bass', bordun: 'treble8', broken: 'treble8' }[what] || of.clef, brace: what === 'left' });
    if (STAFF[what]) nameStaff(tune, at, STAFF[what]);
    if (/above|below/.test(what)) {
      setSound(tune, at, { sound: of.sound, level: about(tune, of.v).level });
      // It goes with the tune, so it's in its clefs.
      for (const M of tune.measures) if (M.clefs) putTimed(M, 'clefs', [...M.clefs, ...M.clefs.filter((x) => (x.v || 0) === of.v).map((x) => ({ ...x, v: at }))]);
    }
    if (/bordun|broken/.test(what)) setSound(tune, at, { sound: 'marimba' });
  }
  if (old && !/above|below/.test(what)) setClef(tune, old.clef, at, { m: from, t: 0 }, { m: to < lastUsed(tune) ? to + 1 : tune.measures.length, t: 0 });
  const over = !!old && list.some((m) => evOf(tune.measures[m], at).some((e) => !isRest(e)));
  list.forEach((m, i) => { tune.measures[m].lines[at - 1] = made[i].every(isRest) ? rest(tune, m) : made[i]; });
  tidy(line(tune, at));
  return { at, added: !old, over };
}
