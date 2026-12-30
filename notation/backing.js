/* What the chord symbols sound like: a guitar, a piano or a ukulele playing along, boom-chuck or another way (STYLES), once or twice as fast; and what slashes
   strum. Pure, like tune.js; perform.js puts it in time with the rest. */
import { Q, KINDS, NONE, chordOf, pcOf, cap, full, phase, compound, timeAt, keyAt, modeAt, tonic, chordOn, evOf, starts, group, strummed, isRest } from './tune.js';
import { staves } from './staves.js';
import { STRUM } from './sounds.js';
import { shapesFor, keysOf, shapeOf } from './chords.js';

/** Who can play the chords (a guitar, unless the tune says): what they're called, their sound
    (sounds.js), their lowest bass note (0: only strums), the lowest note of their strums, how long
    after each string the next one is, in seconds, and what keeps them under the tune. */
export const PLAYERS = {
  guitar: { name: 'Guitar', sound: 'guitar', bass: 40, from: 55, apart: 0.012, vol: 0.7 },
  piano: { name: 'Piano', sound: 'piano', bass: 36, from: 55, apart: 0, vol: 0.42 },
  ukulele: { name: 'Ukulele', sound: 'ukulele', bass: 0, from: 60, apart: 0.014, vol: 0.65 },
};
/** Who plays them in a tune: one of PLAYERS, or 'none'. */
export const playerOf = (tune) => tune.chordsBy || 'guitar';

/* The first note of a letter (0 C .. 11 B) from here up. */
const up = (pc, from) => from + (((pc - from) % 12) + 12) % 12;

/* A chord on an instrument: the two notes its bass takes in turn (the root and the fifth, or what's
   under the slash and the root), and its strum, four strings or more, from the bottom. */
function shape(name, { bass, from }) {
  const { root, kind, bass: under } = chordOf(name), pc = pcOf(root);
  const notes = KINDS.find(([k]) => k === kind)[2], fifth = notes.find((x) => x > 5 && x < 9);
  const strum = [...new Set(notes.map((x) => up(pc + x, from)))].sort((a, b) => a - b);
  for (let k = 0; strum.length < 4; k++) strum.push(strum[k] + 12);
  return { bass: bass ? (under ? [pcOf(under), pc] : [pc, pc + fifth]).map((x) => up(x, bass)) : [], strum };
}

/** Where the booms (true) and chucks (false) are in a whole measure like measure m: [[ticks, boom]]. */
export function grid(tune, m) {
  const [beats, unit] = timeAt(tune, m), out = [];
  if (compound(tune, m)) { for (let t = 0; t < full(tune, m); t += 72) out.push([t, true], [t + 48, false]); return out; }
  // Two to a beat in 2/4 and 2/2, one in the rest. They go in twos, with a three to end an odd number; 6/4 is two threes.
  const step = unit === 2 ? Q : beats === 2 && unit === 4 ? Q / 2 : 192 / unit, n = full(tune, m) / step;
  for (let k = 0; k < n;) {
    const group = n - k === 3 || (unit === 4 && beats === 6) ? 3 : Math.min(2, n - k);
    for (let j = 0; j < group; j++) out.push([step * k++, j === 0]);
  }
  return out;
}

/** The ways they can play the chords: boom-chuck, unless the tune says (chordsStyle). */
export const STYLES = { boom: 'Boom-chuck', chucka: 'Boom-chucka', strum: 'Down-up strum', pick: 'Fingerpicking', chop: 'Chop', long: 'Held chords' };
/** Which one a tune has. */
export const styleOf = (tune) => tune.chordsStyle || 'boom';

const PICKED = [1, 2, 3, 2];               // the strings that take turns over a picked bass
/* What's played when in a whole measure like measure m: [[ticks, how]], how being 'boom' (the bass), 'chuck' (a short strum), 'down' and
   'up' (longer ones), 'pluck' (a string), or 'long' (all of it, held). In double time (chordsTwice) there's a boom and a chuck where there was one of them. */
function pattern(tune, m) {
  const three = compound(tune, m), once = grid(tune, m), all = full(tune, m), style = styleOf(tune), twice = !!tune.chordsTwice, out = [];
  if (style === 'long') return once.filter(([t, boom]) => (twice ? boom : !t)).map(([t]) => [t, 'long']);
  const step = once.length > 1 && !three ? once[1][0] : all;
  const beats = !twice ? once : three ? once.flatMap(([t, boom]) => (boom ? [[t, true], [t + 24, false], [t + 48, false]] : [])) : once.flatMap(([t]) => [[t, true], [t + step / 2, false]]);
  if (style === 'pick') {
    const booms = new Set(beats.flatMap(([t, boom]) => (boom ? [t] : []))), each = three ? (twice ? 12 : 24) : step / (twice ? 4 : 2);
    for (let t = 0; t < all; t += each) out.push([t, booms.has(t) ? 'boom' : 'pluck']);
    return out;
  }
  beats.forEach(([t, boom], k) => {
    const half = t + ((beats[k + 1]?.[0] ?? all) - t) / 2;
    if (style === 'chop') { if (!boom) out.push([t, 'chuck']); return; }
    if (style === 'strum') { out.push([t, three && !boom && (!twice || t % 72 === 24) ? 'up' : 'down']); if (!three && !boom) out.push([half, 'up']); return; }
    out.push([t, boom ? 'boom' : 'chuck']);
    // In 6/8 there's an eighth before the chuck for it, and none after.
    if (style === 'chucka' && (three && !twice ? boom : !boom)) out.push([three && !twice ? t + 24 : half, 'up']);
  });
  return out;
}

/** What they play in measure m: [{ t (ticks into it), len, midi, vol (1: as loud as the tune), late
    (seconds after t) }]. end: where the tune's last note starts, in its last measure: they play it
    with that, and let it ring. */
export function strums(tune, m, end = null) {
  const by = PLAYERS[playerOf(tune)], { chords } = tune.measures[m], size = cap(tune, m), ph = phase(tune, m), style = styleOf(tune), out = [];
  // The chord it starts with is the last one before it.
  let from = m;
  while (from > 0 && !tune.measures[from].chords.some((c) => from < m || !c.t)) from--;
  let on = tune.measures[from].chords.findLast((c) => from < m || !c.t)?.name;
  // Nobody plays before the first one, or in a pickup that hasn't one of its own.
  if (!by || (!on && !chords.length) || (m === 0 && tune.pickup && !chords.length)) return out;
  const hits = new Map();
  for (let base = 0; base < ph + size; base += full(tune, m)) for (const [t, how] of pattern(tune, m)) if (base + t >= ph && base + t < ph + size) hits.set(base + t - ph, how);
  // A chord that comes in between, or on a chuck, has both the bass and the strum, or whatever this way of playing has; a chop waits for the next one.
  const comes = { boom: 'both', chucka: 'both', strum: 'down', pick: 'boom', long: 'long' }[style];
  for (const { t } of chords) if (comes && hits.get(t) !== 'boom') hits.set(t, comes);
  if (end !== null) { for (const t of [...hits.keys()]) if (t >= end) hits.delete(t); hits.set(end, 'ring'); }
  const list = [...hits].sort((a, b) => a[0] - b[0]), low = (how) => ['boom', 'both', 'ring', 'long'].includes(how);
  // In 3/4 the bass takes turns from measure to measure.
  const shaped = (name) => (name && name !== NONE ? shape(name, by) : null);
  let turn = list.filter(([, how]) => how === 'boom').length < 2 ? (m - from) % 2 : 0, played = shaped(on), picked = 0;
  list.forEach(([t, how], k) => {
    const now = chords.findLast((c) => c.t <= t)?.name;
    if (now && now !== on) { on = now; played = shaped(on); turn = 0; }
    if (!played) return;
    const next = list[k + 1]?.[0] ?? size, boom = list.slice(k + 1).find(([, x]) => low(x))?.[0] ?? size, held = how === 'ring' || how === 'long';
    if (low(how) && by.bass) out.push({ t, len: boom - t, midi: played.bass[held ? 0 : turn++ % 2], vol: 0.75 * by.vol, late: 0 });
    if (how === 'boom' && by.bass) { picked = 0; return; }
    const { strum } = played;
    if (how === 'pluck' || (how === 'boom' && style === 'pick')) {
      const is = how === 'boom' ? 0 : PICKED[picked++ % 4];
      if (how === 'boom') picked = 0;
      // Each string rings on under the next one.
      out.push({ t, len: Math.min(size, t + 2 * (next - t)) - t, midi: strum[is], vol: 0.6 * by.vol, late: 0 });
      return;
    }
    const up = how === 'up', keys = up ? strum.slice(-3).reverse() : strum;
    const len = how === 'ring' ? size - t : (next - t) * (held ? 1 : up || how === 'down' ? 0.9 : by.bass ? 0.55 : 0.85), vol = up ? 0.26 : how === 'down' ? 0.4 : how === 'chuck' || by.bass ? 0.34 : 0.46;
    keys.forEach((midi, s) => out.push({ t, len, midi, vol: vol * by.vol, late: s * by.apart }));
  });
  return out;
}

/* ---- Strums that are written: the slashes on a staff, or a whole staff of them ---- */

/* Who has a hand to strum with, and whose chord shapes it takes. */
const HAND = { guitar: 'guitar', 'electric-guitar': 'guitar', ukulele: 'ukulele', banjo: 'banjo' };
/** Who strums on a staff with this sound: that, if it's one of those; or else whoever plays the tune's chords, or a guitar. */
export const strummer = (tune, sound) => (HAND[sound] ? sound : PLAYERS[playerOf(tune)]?.sound || PLAYERS.guitar.sound);
/* The strings a chord is strummed on, as MIDI has them, from the lowest: in the shape the tune shows, if that's for the same instrument. */
function strings(tune, by, name) {
  const is = HAND[by] || 'piano', on = tune.shapes?.is === is ? tune.shapes : shapesFor(tune, is);
  if (shapeOf(on, name) === undefined) return shape(name, PLAYERS.guitar).strum;
  const keys = keysOf(on, name);
  return is === 'piano' && keys[0] > 64 ? keys.map((x) => x - 12) : keys;
}
/* What's strummed where there are no chords yet: the key's own. */
const home = (tune, m) => tonic(keyAt(tune, m), modeAt(tune, m)).replace('♯', '#').replace('♭', 'b') + (/minor|dorian/.test(modeAt(tune, m)) ? 'm' : '');

/** One strum, at a time in measure m: { keys (MIDI's, in the order they're struck), vol, apart (seconds from each to the
    next), dead (they only thud, as they do where there's no chord) }. A hand on its way up catches only the highest strings. */
export function strumAt(tune, by, m, t, { up = false, dead = false } = {}) {
  const on = tune.measures[m].chords.findLast((c) => c.t <= t)?.name || chordOn(tune, m), none = on === NONE, all = strings(tune, by, (!none && on) || home(tune, m));
  const keys = up ? all.slice(-Math.max(3, Math.min(4, all.length - 2))).reverse() : all;
  return { keys, vol: (up ? 0.76 : 0.95) / Math.sqrt(keys.length), apart: HAND[by] ? (up ? 0.008 : 0.012) : 0, dead: dead || none };
}
/** The strums of a line in measure m: for each of its events, null or what strumAt says. by: who strums; all: that's all
    there is on its staff. A hand goes down on the beats and up between them, or by sixteenths in a beat that has some,
    unless a bow's mark says. */
export function hands(tune, m, v, by, all) {
  const ev = evOf(tune.measures[m], v);
  if (!all && !ev.some(strummed)) return [];
  const ph = phase(tune, m), s = starts({ ev }).map((t) => t + ph), [, unit] = timeAt(tune, m);
  const fine = new Set(ev.flatMap((e, i) => (!isRest(e) && !e.tup && s[i] % (Q / 2) ? [Math.floor(s[i] / Q)] : [])));
  return ev.map((e, i) => {
    const has = (x) => !!e.marks?.includes(x), t = s[i];
    if (isRest(e) || !(all || strummed(e) || has('x'))) return null;
    const between = e.tup ? (i - group({ ev }, i)[0]) % 2 : t % (unit > 4 ? 192 / unit : fine.has(Math.floor(t / Q)) ? Q / 2 : Q);
    return strumAt(tune, by, m, t - ph, { up: has('up-bow') || (!has('down-bow') && !!between), dead: has('x') });
  });
}
/** The measures where strums are written, so nobody else plays the chords there. */
export function strummedIn(tune) {
  const out = new Set(), all = tune.measures.map((M, m) => m);
  for (const { v, two, sound } of staves(tune)) {
    for (const w of two ? [v, v + 1] : [v]) {
      const some = all.filter((m) => evOf(tune.measures[m], w).some((e) => !isRest(e) && (sound === STRUM || strummed(e))));
      // On a staff of them its rests are silences.
      (sound === STRUM && some.length ? all : some).forEach((m) => out.add(m));
    }
  }
  return out;
}
