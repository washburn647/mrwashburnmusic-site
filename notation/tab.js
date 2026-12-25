/* Tablature: the instruments it can be for, the string and fret of every note, and writing music by
   them. He can put a note on a string (its str, tune.js); where the rest go is worked out, low on the
   neck and without the hand moving more than it has to. Pure, like tune.js. */
import { midi, starts, heldFrom, line, at, after, headOf, chain, repitch, write, erase, spell, within, keyAt, modeAt, keyAlter, isRest, evOf } from './tune.js';
import { staves, staffOf, about } from './staves.js';

/* Its strings as the lines of the tab have them, from the top, as MIDI numbers, and as its music is
   written: a guitar, a banjo and a bass sound an octave lower. clefs: how far that is from there on a
   staff in another clef, so a fiddle tune is on a bass's neck too. A mountain dulcimer's top line is
   its bass string, the farthest from the player, and its frets skip notes as its players count them.
   reach: how far up the neck the hand gets from its place at the bottom; span: how many frets it
   covers besides its first finger's. short: the fret a string begins at. dots: the frets marked on
   its neck. frets: what's said for each place on a string, when that isn't how many semitones up it is.
   fingers: a fiddle's tab says which finger, and how many semitones up each usually goes. */
export const TABS = {
  guitar: { name: 'Guitar', clefs: { treble8: -12, bass: -12 }, reach: 4, span: 3, most: 20, dots: [3, 5, 7, 9, 12, 15, 17, 19], tunings: {
    standard: ['Standard', [76, 71, 67, 62, 57, 52]], dropd: ['Drop D', [76, 71, 67, 62, 57, 50]], doubled: ['Double drop D', [74, 71, 67, 62, 57, 50]], dadgad: ['DADGAD', [74, 69, 67, 62, 57, 50]], opend: ['Open D', [74, 69, 66, 62, 57, 50]], openg: ['Open G', [74, 71, 67, 62, 55, 50]] } },
  banjo: { name: 'Banjo', clefs: { treble8: -12, bass: -12 }, reach: 5, span: 4, most: 22, short: { 4: 5 }, dots: [3, 5, 7, 10, 12, 15, 17, 19], tunings: {
    openg: ['Open G (gDGBD)', [74, 71, 67, 62, 79]], doublec: ['Double C (gCGCD)', [74, 72, 67, 60, 79]], sawmill: ['Sawmill (gDGCD)', [74, 72, 67, 62, 79]], openc: ['C (gCGBD)', [74, 71, 67, 60, 79]], opend: ['Open D (f♯DF♯AD)', [74, 69, 66, 62, 78]] } },
  ukulele: { name: 'Ukulele', reach: 5, span: 4, most: 15, dots: [5, 7, 10, 12, 15], tunings: { standard: ['GCEA', [69, 64, 60, 67]], lowg: ['Low G', [69, 64, 60, 55]], baritone: ['Baritone (DGBE)', [64, 59, 55, 50]] } },
  mandolin: { name: 'Mandolin', reach: 7, span: 6, most: 17, dots: [3, 5, 7, 10, 12, 15], tunings: { standard: ['GDAE', [76, 69, 62, 55]], crossa: ['AEAE', [76, 69, 64, 57]], highbass: ['ADAE', [76, 69, 62, 57]] } },
  fiddle: { name: 'Fiddle', reach: 7, span: 6, most: 8, dots: [], fingers: [0, 2, 4, 5, 7], tunings: { standard: ['GDAE', [76, 69, 62, 55]], crossa: ['AEAE', [76, 69, 64, 57]], highbass: ['ADAE', [76, 69, 62, 57]], crossg: ['GDGD', [74, 67, 62, 55]], calico: ['AEAC♯', [73, 69, 64, 57]], ddad: ['DDAD', [74, 69, 62, 50]] } },
  bass: { name: 'Bass', clefs: { treble: 12 }, reach: 4, span: 3, most: 20, dots: [3, 5, 7, 9, 12, 15, 17, 19], tunings: { standard: ['EADG', [55, 50, 45, 40]] } },
  dulcimer: { name: 'Mountain dulcimer', drones: true, most: 24, dots: [], tunings: { dad: ['DAD', [50, 57, 62]], daa: ['DAA', [50, 57, 57]], dgd: ['DGD', [50, 55, 62]] },
    frets: { 0: '0', 2: '1', 3: '1+', 4: '2', 5: '3', 7: '4', 9: '5', 10: '6', 11: '6+', 12: '7', 14: '8', 15: '8+', 16: '9', 17: '10', 19: '11', 21: '12', 22: '13', 23: '13+', 24: '14' } },
};
/** The most frets up a capo goes. */
export const CAPO = 7;

/** An instrument's tuning that its players use for a key, and with the capo where: an old-time
    banjo's goes by the key, and everything else stays as it is. */
export function usual(is, key, mode) {
  if (is !== 'banjo') return { is };
  const tonic = { major: 0, mixolydian: 1, dorian: 2, minor: 3 }[mode] + key, modal = mode === 'dorian' || mode === 'minor';
  // G and A are the same shapes two frets apart, and so are C and D.
  const [tuning, capo] = { 1: [modal ? 'sawmill' : 'openg', 0], 3: [modal ? 'sawmill' : 'openg', 2], 0: ['doublec', 0], 2: ['doublec', 2] }[tonic] || ['openg', 0];
  return made({ is, tuning, capo });
}
/** A staff's tab as it's kept: { is, tuning (when it isn't the first), capo (when there is one) }. */
export function made({ is, tuning, capo }) {
  const [first] = Object.keys(TABS[is].tunings);
  return { is, ...(tuning && tuning !== first && Object.hasOwn(TABS[is].tunings, tuning) ? { tuning } : {}), ...(capo ? { capo } : {}) };
}
/** As a word, for a link or a file ("banjo.doublec.2"), and from one: null when it isn't one. */
export const sayTab = ({ is, tuning = '', capo }) => [is, tuning, capo || ''].join('.').replace(/\.+$/, '');
export function readTab(text) {
  const [is, tuning, capo = 0] = String(text).split('.');
  return Object.hasOwn(TABS, is) && Number(capo) >= 0 && Number(capo) <= CAPO ? made({ is, tuning, capo: Math.round(Number(capo)) }) : null;
}
export const tuningOf = ({ is, tuning }) => TABS[is].tunings[tuning] || Object.values(TABS[is].tunings)[0];
/** What a player does before playing from it, or '': "Double C (gCGCD), capo 2". */
export const setUp = ({ is, tuning, capo }) => [tuning && tuningOf({ is, tuning })[0], capo && `${tuning ? 'c' : 'C'}apo ${capo}`].filter(Boolean).join(', ');
/** The tab for some strings in a file, or null: opens, from the top line, as MIDI has them without the capo,
    in any octave (null for one that isn't known); name: what the part's called; is: the instrument, when
    the file says. */
export function tabLike(opens, capo, name, is = '') {
  const all = Object.entries(TABS).flatMap(([is, { tunings }]) => Object.entries(tunings).map(([tuning, [, list]]) => ({ is, tuning, list }))).filter(({ list }) => {
    const by = new Set(opens.map((x, s) => x !== null && x - list[s]).filter((x) => x !== false));
    return list.length === opens.length && by.size < 2 && [...by].every((x) => x % 12 === 0);
  });
  const to = all.find((x) => x.is === is) || all.find((x) => name.toLowerCase().replace('violin', 'fiddle').includes(x.is)) || all[0];
  return to && capo >= 0 && capo <= CAPO ? made({ ...to, capo }) : null;
}

/* What a fiddle's tab says k semitones up a string: the finger, with L or H when it's lower or higher
   than it usually goes. That goes by the note's letter, line of them above the string's own, so G sharp
   on the D string is a high third finger, and A flat a low fourth. */
function finger(usual, k, line) {
  const by = (f) => k - usual[f], can = (f) => f > 0 && f < usual.length && (!by(f) || by(f) === -1 || (by(f) === 1 && f > 2));
  const f = !k ? 0 : can(line) ? line : usual.findLastIndex((x, g) => can(g) && x - 1 <= k && (x <= k || g < 3));
  return `${['L', '', 'H'][by(f) + 1]}${f}`;
}
/** The lines of a tab from the top, on a staff in some clef: [{ open (the string, as MIDI has it), n (the line
    or space it's written on), say(k, line) (what's written k semitones up it, or null; line: how many lines
    and spaces above its own the note is, which matters to a fiddle), from(text) (how many that is, or
    null), fret(k) (how far up the neck) }]. */
export function strings(tab, clef = 'treble') {
  const { clefs, frets, fingers, short = {}, most } = TABS[tab.is], by = clefs?.[clef] || 0;
  return tuningOf(tab)[1].map((string, s) => {
    const begins = short[s] || 0, up = most - begins - (tab.capo || 0), open = string + by + (tab.capo || 0);
    const say = (k, line) => (k < 0 || k > up ? null : fingers ? finger(fingers, k, line) : frets ? frets[k] ?? null : String(k && k + begins));
    const from = (text) => { for (let k = 0; k <= up; k++) if (say(k, Number(text.at(-1))) === text) return k; return null; };
    return { open, n: spell(open, 0).n, say, from, fret: (k) => k && k + begins };
  });
}
/** What the tab says for a note that's at a place on one of them. */
export const sayOn = (l, k, q) => l.say(k, q.n - l.n);

/** Puts a finger on a fiddle's string (l, one of strings()): { text (what the tab says), q (the note) }, or null when it
    doesn't go there. now: which finger, for where the key has it; or what's there ('L2') and by, to move that
    down (-1) or up (1), or to the next of its places and round again (0). */
export function place(l, now, key, by) {
  const f = Number(now.at(-1)), n = l.n + f, home = midi({ n, a: 0 }) - l.open;
  // Its places, from the lowest.
  const all = Array.from({ length: 13 }, (_, k) => k).filter((k) => l.say(k, f)?.at(-1) === String(f)), at = all.indexOf(l.from(now));
  const own = all.includes(home + keyAlter(key, n)) ? home + keyAlter(key, n) : l.from(String(f)), k = by === undefined ? own : by ? all[at + by] : all[(at + 1) % all.length];
  if (k === undefined || k === null) return null;
  const a = k - home, next = n + a;
  // C and not B sharp, but in a key that has one.
  const plain = a && a !== keyAlter(key, n) && midi({ n: next, a: 0 }) === l.open + k;
  return { text: l.say(k, f), q: plain ? { n: next, a: 0 } : { n, a } };
}

/* How hard a note is k semitones up string s of an instrument, on its own. */
function effort({ reach, drones, short }, lines, s, k) {
  // A dulcimer's tune is on its last string, and goes to the others only below that.
  if (drones) return 4 * (lines.length - 1 - s) + k / 100;
  const f = lines[s].fret(k);
  // A string that's higher than the one over it, as a banjo's fifth and a ukulele's fourth, isn't the first to go to.
  return f / 10 + Math.max(0, f - reach) * 0.6 + (lines[s].open > lines[s - 1]?.open ? 0.4 : 0) + (short?.[s] && k ? 6 : 0);
}
/* The ways to play some notes together, easiest first: [{ at: [[s, k] or null for each], cost, lo, hi (the frets
   the fingers are on) }]. notes: [{ key (MIDI), want (the string it's been put on) }], from the lowest. */
function waysTo(notes, on, lines) {
  const all = notes.map(({ key }) => lines.map((l, s) => [s, key - l.open]).filter(([s, k]) => lines[s].say(k) !== null));
  const his = all.map((list, j) => { const put = list.filter(([s]) => s + 1 === notes[j].want); return put.length ? put : list; });
  const span = on.span ?? 99;
  /* each: where each one can go; some: without those there's no room for. */
  function go(each, some) {
    const out = [];
    const next = (j, at, cost, lo, hi) => {
      if (out.length > 400) return;
      if (j === notes.length) { out.push({ at, cost, lo, hi }); return; }
      for (const [s, k] of each[j]) {
        if (at.some((x) => x?.[0] === s)) continue;
        const f = lines[s].fret(k), a = f ? Math.min(lo, f) : lo, b = f ? Math.max(hi, f) : hi;
        // Where he's put one it stays, however far the hand has to reach.
        if (notes[j].want === s + 1 || b - a <= Math.max(span, hi - lo)) next(j + 1, [...at, [s, k]], cost + effort(on, lines, s, k), a, b);
      }
      if (some) next(j + 1, [...at, null], cost + 100, lo, hi);
    };
    next(0, [], 0, Infinity, 0);
    return out;
  }
  let ways = go(his, false);
  // Two of them on one string can't both be, so then they go where they can.
  if (!ways.length) ways = go(all, false);
  if (!ways.length) ways = go(all, true);
  return ways.sort((a, b) => a.cost - b.cost).slice(0, 24);
}

/** Where some music is played: a Map from each event to a list with, for each of its pitches, { s (the
    line of the tab, from 0 at the top), k (semitones up the string), held (it's only held on) }, or
    null when it can't be played there; and from each grace note to its own. views: a staff's lines of
    music (tune.js's line()); lines: its strings(); his: do the strings he put notes on count? */
export function places(views, tab, lines, his = true) {
  const on = TABS[tab.is], out = new Map(), known = new Map();
  // What's struck together, one after another.
  const strikes = [];
  let begins = 0;
  const last = views.map(() => null);
  views[0].measures.forEach((M, m) => {
    const now = new Map();
    const strike = (t, x) => { if (!now.has(t)) now.set(t, []); now.get(t).push(x); };
    views.forEach((L, w) => {
      const { ev } = L.measures[m], s = starts({ ev });
      ev.forEach((e, i) => {
        const before = last[w], held = heldFrom(before);
        last[w] = e;
        if (!e.p.length) return;
        out.set(e, e.p.map((q) => (held.has(midi(q)) ? { like: before, key: midi(q) } : null)));
        (e.grace || []).forEach((q, j) => strike(s[i] - (e.grace.length - j) / 100, { e: q, j: -1, key: midi(q) }));
        e.p.forEach((q, j) => { if (!held.has(midi(q))) strike(s[i], { e, j, key: midi(q), want: his && e.str?.[j] }); });
      });
    });
    for (const t of [...now.keys()].sort((a, b) => a - b)) strikes.push({ t: begins + t, notes: now.get(t) });
    begins += starts(M).at(-1) + M.ev.at(-1).len;
  });
  // The easiest way through all of them, by where the hand has got to. Two voices on one pitch are one note.
  let hands = new Map([[1, { cost: 0 }]]);
  for (const { notes } of strikes) {
    const keys = [...new Set(notes.map((x) => x.key))].sort((a, b) => a - b).map((key) => ({ key, want: notes.find((x) => x.key === key && x.want)?.want }));
    const id = keys.map(({ key, want }) => `${key}/${want || ''}`).join();
    if (!known.has(id)) known.set(id, waysTo(keys, on, lines));
    const next = new Map();
    for (const [at, from] of hands) {
      for (const way of known.get(id)) {
        const to = !way.hi || on.span === undefined ? at : Math.max(1, way.hi - on.span, Math.min(at, way.lo));
        const cost = from.cost + way.cost + (to === at ? 0 : 0.2 + 0.35 * Math.abs(to - at));
        if (!(next.get(to)?.cost <= cost)) next.set(to, { cost, way, keys, notes, from });
      }
    }
    hands = next;
  }
  let end = [...hands.values()].reduce((a, b) => (b.cost < a.cost ? b : a));
  for (; end.way; end = end.from) {
    for (const { e, j, key } of end.notes) {
      const at = end.way.at[end.keys.findIndex((x) => x.key === key)], is = at && { s: at[0], k: at[1] };
      if (j < 0) out.set(e, is); else out.get(e)[j] = is;
    }
  }
  // One that's held on is where it was struck.
  for (const list of out.values()) {
    if (!Array.isArray(list)) continue;
    list.forEach((x, j) => { if (x?.like) { const was = out.get(x.like)?.[x.like.p.findIndex((q) => midi(q) === x.key)]; list[j] = was ? { s: was.s, k: was.k, held: true } : null; } });
  }
  return out;
}

/* ---- A staff's ---- */

/** The instrument and tuning notes are put on strings of, as strung says it. */
export const kind = ({ is, tuning }) => sayTab({ is, tuning });
/** The tab under the staff line v is on: { lines (its strings()), at (its places()) }, or null. */
export function tabOf(tune, v) {
  const { v: head, two, tab, clef } = staves(tune)[staffOf(tune, v)];
  if (!tab) return null;
  const lines = strings(tab, clef);
  return { lines, at: places((two ? [head, head + 1] : [head]).map((w) => line(tune, w)), tab, lines, about(tune, head).strung === kind(tab)) };
}
/** Another tab for it, or none (null), in place of any fingerings (staves.js). The strings he put notes on
    are kept, for when it's this one again. */
export function setTab(tune, v, tab) {
  const on = about(tune, headOf(tune, v));
  delete on.holes;
  if (tab) { on.tab = made(tab); return; }
  delete on.tab;
  if (on.sound === 'piano') delete on.sound;
}
/** Changes the tune's key by fn, and with it the tuning of a tab that was as its players have it for the
    key there was, unless he has put notes on its strings; and of the chord shapes, unless he has picked one. */
export function retune(tune, fn) {
  const usually = ({ is }) => usual(is, tune.key, tune.mode), hands = tune.shapes, same = hands && hands.is !== 'piano' && !hands.own && sayTab(hands) === sayTab(usually(hands));
  const list = staves(tune).filter(({ v, tab }) => tab && sayTab(tab) === sayTab(usually(tab)) && about(tune, v).strung !== kind(tab));
  if (fn() === false) return false;
  for (const { v, tab } of list) setTab(tune, v, usually(tab));
  if (same) tune.shapes = usually(hands);
  return true;
}
/** He puts notes on strings of the tab there is now, so those he put on another's are let go. */
export function begin(tune, v) {
  const head = headOf(tune, v), on = about(tune, head), now = kind(on.tab);
  if (on.strung === now) return;
  on.strung = now;
  for (const M of tune.measures) for (const w of tune.lines?.[head]?.voice ? [head, head + 1] : [head]) for (const e of evOf(M, w)) delete e.str;
}

/** Some music that's copied (tune.js), with what its strings were for (its staff's strung), for the staff
    line v is on: without them when that's for something else. */
export function carry(tune, v, clip) {
  const { tab, strung } = about(tune, headOf(tune, v));
  if (tab && clip.strung === kind(tab)) begin(tune, v); else if (clip.strung !== strung) {
    const plain = (ev) => ev.map(({ str, ...e }) => e);
    return { ...clip, ev: plain(clip.ev), ...(clip.bars ? { bars: clip.bars.map((b) => ({ ...b, ev: plain(b.ev) })) } : {}) };
  }
  return clip;
}
/** Puts a staff's notes on the strings another program has them on, but for those that would be there
    anyway. want(m, t, key): the string for a pitch that's struck at a time in a measure, or undefined. */
export function putOn(tune, v, want) {
  const { v: head, two } = staves(tune)[staffOf(tune, v)], views = (two ? [head, head + 1] : [head]).map((w) => line(tune, w));
  // One that's put somewhere can move the hand, and others with it.
  for (let more = true; more;) {
    more = false;
    const { lines, at: where } = tabOf(tune, head);
    for (const L of views) L.measures.forEach((M, m) => { const s = starts(M); M.ev.forEach((e, i) => e.p.forEach((q, j) => {
      const is = where.get(e)[j], key = midi(q), to = is?.held ? 0 : want(m, s[i], key);
      if (!lines[to - 1] || is?.s === to - 1 || e.str?.[j] === to || lines[to - 1].say(key - lines[to - 1].open) === null) return;
      begin(tune, head);
      e.str = e.p.map((_, k) => (k === j ? to : e.str?.[k] || 0));
      more = true;
    })); });
  }
}
/** A copy of the tune with every note on the string it's on now, for when only some of it is shown. */
export function pinned(tune) {
  const out = structuredClone(tune);
  for (const { v, two, tab } of staves(out)) {
    if (!tab) continue;
    const { at: where } = tabOf(out, v);
    begin(out, v);
    for (const w of two ? [v, v + 1] : [v]) for (const { ev } of line(out, w).measures) for (const e of ev) if (e.p.length) e.str = where.get(e).map((x) => (x ? x.s + 1 : 0));
  }
  return out;
}
/** What's written on a string (1 the top line) at a place of line v, '' for nothing. */
export function fretAt(tune, v, pos, s) {
  const { lines, at: where } = tabOf(tune, v), e = at(line(tune, v), pos), j = (where.get(e) || []).findIndex((y) => y?.s === s - 1);
  return j < 0 ? '' : sayOn(lines[s - 1], where.get(e)[j].k, e.p[j]);
}
/** Writes a fret there: another note in place of what that string has, one more with the others, or
    where there's a rest, a note as long as as says. '' takes off what's there. What the other strings
    have stays on them. q: the note that is, if it's to be written some way. Returns { at, next } as write() does (next the same place when it's taken off);
    false when there's no such fret, or the staff doesn't go there, or that note is there already. */
export function putFret(tune, v, pos, s, text, as, q) {
  const L = line(tune, v), e = at(L, pos), { lines, at: where } = tabOf(tune, v), k = lines[s - 1].from(text);
  if (text && k === null) return false;
  const x = text && (q || spell(lines[s - 1].open + k, keyAt(tune, pos.m), modeAt(tune, pos.m)));
  if (x && !within(L, x.n)) return false;
  begin(tune, v);
  if (isRest(e)) return x ? write(L, pos, { ...as, p: [x], str: [s] }) : { at: pos, next: pos };
  const now = where.get(e), rest = e.p.map((y, j) => ({ q: y, s: now[j] ? now[j].s + 1 : 0 })).filter((y) => y.s !== s);
  if (!x && !rest.length) { const to = erase(L, pos); return { at: to, next: to }; }
  if (x && rest.some((y) => y.q.n === x.n)) return false;
  return put(L, pos, [...rest, ...(x ? [{ q: x, s }] : [])]) && { at: pos, next: x ? after(L, chain(L, pos).at(-1)) : pos };
}
/** Puts the note that's on a string there on the next one that can play it, down the tab or up it (by -1),
    and says which that is, or null when there's no other. */
export function otherString(tune, v, pos, s, by = 1) {
  const L = line(tune, v), e = at(L, pos), { lines, at: where } = tabOf(tune, v), now = where.get(e) || [], j = now.findIndex((y) => y?.s === s - 1);
  if (j < 0) return null;
  const can = lines.map((l, k) => k + 1).filter((k) => k === s || (lines[k - 1].say(midi(e.p[j]) - lines[k - 1].open) !== null && !now.some((y) => y?.s === k - 1)));
  const to = can[(can.indexOf(s) + by + can.length) % can.length];
  if (to === s) return null;
  begin(tune, v);
  put(L, pos, e.p.map((q, i) => ({ q, s: i === j ? to : now[i] ? now[i].s + 1 : 0 })));
  return to;
}
/* Notes on their strings, there and wherever they're held on. */
function put(L, pos, list) {
  list.sort((a, b) => a.q.n - b.q.n);
  if (!repitch(L, pos, () => list.map((y) => ({ n: y.q.n, a: y.q.a })))) return false;
  for (const q of chain(L, pos)) at(L, q).str = list.map((y) => y.s);
  return true;
}
