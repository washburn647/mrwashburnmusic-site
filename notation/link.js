/* A whole tune as the text of a link, for after its #. The tune is all in the link: a browser never
   sends that part to a site, so nothing has to be kept anywhere for someone else to open it.
   Anyone can make a link, so what's read from one is checked, every bit of it.

   The text is small, so that a link can be sent in a message or be a QR code: what there is, as
   JSON, deflated and base64url encoded, with a check at the end that tells when a link was cut short.
     { v: 1, t: title, T: subtitle, c: composer, W: who wrote the words, A: who arranged it, C: whose copyright it is, k: key, m: mode, s: '4/4', q: tempo, p: pickup, b: bars, h: chords,
       y: who plays the chords, z: how loud, f: swing, n: what's under the notes (NAMES), d: 1 when
       they're in color, a: sections [[measure, name]],
       o: how many measures go on a line, r: the measures that start a new one,
       u: changes [[measure, { s, k, m, q }]], x: words over a staff [[measure, ticks, words, line]],
       w: what's under the music, j: it's a round, [voices, measures apart, times through] (round.js),
       e: for an activity (task.js), what there is to write in it with: { v: the line of music that's written on, w: the
         rhythms, n: the notes, k: what stays ('b' the measures with something in them, 'r' all but the pitches),
         m: 1 when there can be more measures, a: what to do, h: they write the tune down by ear (HEAR), g: the
         measures they're given then },
       i: how much of a tune they wrote by ear is right (found.js): [the line of music that's theirs, a letter for each measure (HOW)],
       l: [a line of music: { c: clef, n: name, j: joined to the one above, v: 2 (a second voice),
         i: sound, g: how loud, r: rhythm, p: pitches, w: [each verse's words], f: fingers, t: its tab
         ('banjo.doublec.2': the instrument, its tuning, and the fret a capo's on) or whose fingerings
         are under it ('recorder'), s: strings, b: how many syllables are on each line of the words, in each
         verse where that's been said ('7 6 7 6'),
         o: 1 when only its rhythm is shown, h: what that's tapped on, k: 'body' for hands and feet where a drum set would be, d: 1 when its notes are sticks, u: the clefs it changes to [[measure, ticks, clef]] }] }
   b: each measure's own things, between commas: '[' ']' repeats (']x3' one that's played three times), '1' '2'
   endings ('123' one for the first three times), 'c' the second
   half of a split one, '|' a double bar, 'S' 'O' a segno or a coda, 'd' 's' 'f' 't' D.C., D.S., Fine
   or To Coda, '=96' its length. h: each measure's chords ('D', or '96:G' later in it).
   r: a letter for each event (VALUE; a capital when it's dotted, f a rest for the whole measure),
   what it carries after it (CARRY), and ( ) around a triplet, or (5:4 ) around five in the time of
   four. A measure's events always fill it, so nothing says where one ends. p: each event's pitches, one character a line or space (HEADS), with
   its accidental before it (BENT) if that isn't the key's, & between those played together, { }
   around grace notes, _ a rest. f: the fingers of each event with notes, & between one pitch's and
   the next's, and a space between events. s: the strings the same way, of the notes he has put on one
   (1 the tab's top line, 0 for the others in the event).
   After it there can be who it's opened for (forPlayer).
   A link has to open for as long as someone has it: what's here can be added to, never changed. */
import { VALUES, MODES, CLEFS, MOST_BELOW, PER, cap, count, every, evOf, full, headOf, isRest, keyAt, modeAt, keyAlter, lastUsed, chordOf, putTexts, putTimed, settle, tidy, line, onDrums, within, midi, groupStarts, grouped, canGroup, unitOf } from './tune.js';
import { MARKS, DYNAMICS, lineEnds } from './marks.js';
import { NAMES } from './names.js';
import { MOST, staves, staffOf } from './staves.js';
import { MOST_ASK } from './task.js';
import { sayTab, readTab, kind, tuningOf } from './tab.js';
import { HOLES } from './holes.js';
import { SOUNDS, HITS, LEVEL, STRUM, inKit, drumsOn } from './sounds.js';
import { PLAYERS, STYLES } from './backing.js';
import { sayShapes, readShapes } from './chords.js';
import { NUMERALS } from './numbers.js';
import { roundFrom } from './round.js';
import { inflateRaw, deflateRaw } from '../lesson/inflate.js';

const VALUE = 'whqest', HEADS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,:;/|?$', BENT = { '!': -2, '-': -1, '=': 0, '+': 1, '*': 2 };
/* What an event carries, by its character in r: a dynamic or a mark has the one in its place here. */
const LOUD = 'jabcdgiklmnop', MARKED = '0123456789uvxyzABCDFGIJKLM', CARRY = {
  '-': ['tie', true], ';': ['beam', 'join'], ':': ['beam', 'part'], '~': ['slur', true], '^': ['slur', 's'], '/': ['slide', true], '<': ['hair', '<'], '>': ['hair', '>'],
  ...Object.fromEntries(DYNAMICS.map((d, k) => [LOUD[k], ['dyn', d]])), ...Object.fromEntries(Object.keys(MARKS).map((x, k) => [MARKED[k], ['marks', x]])),
};
/* A sign or a jump, by its character in b. */
const SIGN = { S: 'segno', O: 'coda' }, JUMP = { d: 'dc', s: 'ds', f: 'fine', t: 'to' };
const letterOf = (of, value) => Object.keys(of).find((k) => of[k] === value) || '';
/* What stays in an activity; and what's written down in one that's by ear: all of it, its notes, or its rhythm. */
const KEEP = { b: 'bars', r: 'rhythm' }, HEAR = { a: 'all', n: 'notes', r: 'rhythm' };
/* How a measure of what they wrote then is, as task.js's checked() says. */
const HOW = { r: 'right', h: 'rhythm', n: 'notes', x: '', _: 'none', '.': null };
const carries = (e) => Object.keys(CARRY).filter((c) => { const [key, value] = CARRY[c]; return key === 'marks' ? e.marks?.includes(value) : e[key] === value; }).join('');

/* How many syllables are on each line of the words, in each verse where that's been said, or nothing. */
function linesOf(sung) {
  const ends = lineEnds(sung), out = [];
  for (const e of sung) e.ly?.forEach((w, k) => { if (!w) return; const x = out[k] ||= { n: 0, all: [] }; x.n++; if (ends.has(w)) { x.all.push(x.n); x.n = 0; } });
  return ends.size ? Array.from(out, (x) => x?.all.join(' ') || '') : undefined;
}
const trimmed = (list, by) => list.join(by).replace(new RegExp(`${by}+$`), '');
const some = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== false));

/** A tune as the text that's packed: all of it, up to the last measure with anything in it; or as an activity
    with this task, when the empty ones after that are to write in. */
export function toText(tune, task) {
  const end = task ? tune.measures.length : lastUsed(tune) + 1, measures = tune.measures.slice(0, end);
  const strung = (v) => { const { tab, strung: on } = v ? tune.lines[v - 1] : tune; return tab && on === kind(tab); };
  const head = (key) => ({ n, a }) => (a === keyAlter(key, n) ? '' : Object.keys(BENT).find((c) => BENT[c] === a)) + HEADS[n];
  /* What some of the measures have: [[measure, …]], or nothing. */
  const at = (of) => { const list = measures.flatMap((M, m) => of(M, m).map((x) => [m, ...x])); return list.length ? list : undefined; };
  const lines = Array.from({ length: count(tune) }, (_, v) => {
    const about = v ? tune.lines[v - 1] : tune, ev = measures.flatMap((M) => evOf(M, v)), sung = ev.filter((e) => !isRest(e));
    const verses = Math.max(0, ...sung.map((e) => e.ly?.length || 0));
    return some({
      c: about.clef, n: about.name, j: v && about.brace ? 1 : undefined, v: v ? about.voice : undefined, i: about.sound, g: about.level, o: about.rhythm && 1, h: about.hit, k: about.kit, d: about.sticks && 1, u: at((M) => (M.clefs || []).filter((x) => (x.v || 0) === v).map(({ t, clef }) => [t, clef])),
      r: ev.map((e) => `${groupStarts(e) ? `(${e.tup === 's' ? '' : e.tup}` : ''}${e.full ? 'f' : e.dots ? VALUE[VALUES.indexOf(e.d)].toUpperCase() : VALUE[VALUES.indexOf(e.d)]}${carries(e)}${e.tup === 'e' ? ')' : ''}`).join(''),
      p: measures.map((M, m) => { const say = head(keyAt(tune, m)); return evOf(M, v).map((e) => (e.full ? '' : isRest(e) ? '_' : `${e.grace ? `{${e.grace.map(say).join('')}}` : ''}${e.p.map(say).join('&')}`)).join(''); }).join(''),
      w: verses ? Array.from({ length: verses }, (_, k) => sung.map((e) => (e.ly?.[k] ? e.ly[k].t.replace(/[\\ _-]/g, '\\$&') + (e.ly[k].to || ' ') : ' ')).join('').trimEnd()) : undefined,
      b: linesOf(sung),
      f: trimmed(sung.map((e) => (e.fing || []).join('&')), ' '),
      // A second voice's strings are for the tab of the staff it's on.
      t: about.tab ? sayTab(about.tab) : about.holes, s: strung(headOf(tune, v)) ? trimmed(sung.map((e) => (e.str || []).join('&')), ' ') : undefined,
    });
  });
  const lined = measures.flatMap((M, m) => (M.nl ? m : []));
  const change = (M, m) => some({ s: M.time?.join('/'), k: M.key, m: M.key === undefined || M.mode === 'major' ? '' : M.mode, q: M.tempo });
  return JSON.stringify(some({
    v: 1, t: tune.title, T: tune.subtitle, c: tune.composer, W: tune.lyricist, A: tune.arranger, C: tune.rights, k: tune.key, m: tune.mode === 'major' ? '' : tune.mode, s: tune.time.join('/'), q: tune.tempo, p: tune.pickup || undefined, y: tune.chordsBy, z: tune.chordsLevel, S: tune.chordsStyle, D: tune.chordsTwice && 1, f: tune.swing, n: tune.names, d: tune.colors && 1, N: tune.numerals, g: tune.shapes && sayShapes(tune.shapes), o: tune.per, r: lined.length ? lined : undefined, w: tune.below, j: tune.round && [tune.round.n, tune.round.by, tune.round.times],
    b: trimmed(measures.map((M) => `${M.rs ? '[' : ''}${M.re ? ']' : ''}${M.x ? `x${M.x}` : ''}${M.end || ''}${M.cont ? 'c' : ''}${M.dbl ? '|' : ''}${letterOf(SIGN, M.sign)}${letterOf(JUMP, M.jump)}${M.len ? `=${M.len}` : ''}`), ','),
    a: at((M) => (M.sec ? [[M.sec]] : [])), u: at((M, m) => (m && Object.keys(change(M, m)).length ? [[change(M, m)]] : [])), x: at((M) => (M.texts || []).map(({ t, text, v }) => (v ? [t, text, v] : [t, text]))),
    h: trimmed(measures.map((M) => M.chords.map((c) => (c.t ? `${c.t}:` : '') + c.name).join(' ')), ','), l: lines,
    e: task && some({ v: task.v, w: task.with, n: task.notes?.map(head(tune.key)).join(''), k: letterOf(KEEP, task.keep), m: task.size ? undefined : 1, a: task.ask, h: letterOf(HEAR, task.hear), g: task.given }),
    i: task || !tune.found ? undefined : [tune.found.v || 0, tune.found.is.map((x) => letterOf(HOW, x)).join('')],
  }));
}

/* ---- Reading one ---- */

const no = () => { throw new Error('That isn’t a tune'); };
const whole = (x, low, high) => (Number.isInteger(x) && x >= low && x <= high ? x : no());
const string = (x) => (x === undefined ? '' : typeof x === 'string' ? x : no());
const words = (x, most) => string(x).replace(/\p{Cc}/gu, ' ').trim().slice(0, most);
/* The same, in lines. */
const prose = (x, most) => string(x).replace(/[^\P{Cc}\n]/gu, ' ').trimEnd().slice(0, most);
const named = (x, of, other) => (x === undefined ? other : typeof x === 'string' && Object.hasOwn(of, x) ? x : no());
/* What only changes how it sounds, or what's shown with it: when a link has something newer than this
   page, it's as usual. */
const known = (x, of) => (typeof x === 'string' && Object.hasOwn(of, x) ? x : undefined);
const loud = (x) => (x === undefined || whole(x, 0, 100) === LEVEL ? undefined : x);
const pieces = (x, by = ',') => (string(x) ? x.split(by) : []);
const LETTERS = VALUE + VALUE.toUpperCase();
const EVENT = new RegExp(`(\\((?:\\d{1,2}:\\d{1,2})?)?([${LETTERS}f])([^${LETTERS}f()]*)(\\))?`, 'y');
const NOTE = `[!=+*-]?[${HEADS}]`, PITCHES = new RegExp(`_|(?:\\{((?:${NOTE})+)\\})?(${NOTE}(?:&${NOTE})*)`, 'y');
const MOST_BARS = 2000;

/* A measure, from its own things. */
function barFrom(b) {
  const [, rs, re, x, end, cont, dbl, sign, jump, len] = /^(\[)?(\])?(?:x([3-9]))?(1?2?3?4?5?6?7?8?9?)(c)?(\|)?([SO])?([dsft])?(?:=([1-9]\d{0,5}))?$/.exec(b) || no();
  return { ev: [], chords: [], ...some({ rs: !!rs, re: !!re, x: re && !end && x ? Number(x) : undefined, end: end ? Number(end) : undefined, cont: !!cont, dbl: !!dbl, sign: SIGN[sign], jump: JUMP[jump], len: len && Number(len) }) };
}

const signature = (s) => { const [, beats, unit] = /^([1-9]\d?)\/(1|2|4|8|16|32)$/.exec(s) || no(); return [Number(beats), Number(unit)]; };
/* What's in a list of [measure, …], as a Map. */
function listed(list, of) {
  if (list === undefined) return new Map();
  if (!Array.isArray(list) || list.length > MOST_BARS) no();
  return new Map(list.map((x) => (Array.isArray(x) ? [whole(x[0], 0, MOST_BARS), of(x[1])] : no())));
}

/* Some pitches, from their characters. */
const headsIn = (s, key) => [...s.matchAll(/([!=+*-]?)([^&])/g)].map(([, bent, c]) => { const n = HEADS.indexOf(c); return { n, a: bent ? BENT[bent] : keyAlter(key, n) }; });
/* A line of music's events, a measure at a time: bar(size, key) gives the next one's, and sung is
   every event with notes so far. */
function eventsOf(rhythm, pitches) {
  let r = 0, p = 0, key = 0;
  const sung = [];
  const heads = (s) => headsIn(s, key);
  /* The next one, what it opens if it does ([5, 4]), and whether it's the last of what's open (tup). */
  function event(size, left, tup) {
    EVENT.lastIndex = r;
    const [, open, letter, more, shut] = EVENT.exec(rhythm) || no();
    r = EVENT.lastIndex;
    if (letter === 'f' ? open || shut || tup || left < size : open && tup) no();
    const e = letter === 'f' ? { len: size, d: 0, dots: 0, p: [], full: true } : { len: 0, d: VALUES[VALUE.indexOf(letter.toLowerCase())], dots: VALUE.includes(letter) ? 0 : 1, p: [] };
    if (shut && !(open || tup)) no();
    if (!e.full) e.len = e.d * (e.dots ? 1.5 : 1);
    if (![...more].every((c) => CARRY[c])) no();
    for (const [c, [name, value]] of Object.entries(CARRY)) if (more.includes(c)) { if (name === 'marks') (e.marks ||= []).push(value); else e[name] = value; }
    const is = { e, of: open && (open.length > 1 ? open.slice(1).split(':').map(Number) : [3, 2]), shut };
    if (e.full) return is;
    PITCHES.lastIndex = p;
    const [, grace, notes] = PITCHES.exec(pitches) || no();
    p = PITCHES.lastIndex;
    if (grace) e.grace = heads(grace);
    if (notes) { e.p = heads(notes).sort((a, b) => a.n - b.n); sung.push(e); }
    return is;
  }
  return {
    sung, done: () => r === rhythm.length, over: () => r === rhythm.length && p === pitches.length,
    bar(size, k) {
      const ev = [];
      key = k;
      let left = size, group = null;          // group: what's open: { of, list }
      while (left > 0) {
        const { e, of, shut } = event(size, left, group);
        ev.push(e);
        if (of) group = { of, list: [] };
        if (!group) { left -= e.len; continue; }
        group.list.push(e);
        if (!shut) continue;
        if (group.list.length < 2 || !canGroup(group.of) || !unitOf(group.list, group.of)) no();
        for (const [k, x] of grouped(group.list, group.of).entries()) { Object.assign(group.list[k], x); left -= x.len; }
        group = null;
      }
      if (left < 0 || group) no();
      return ev;
    },
  };
}

/* What an activity's to be written with. */
const FIGURES = /^(?:[whqes]\.?|\([whqes]{3}\))+(?: (?:[whqes]\.?|\([whqes]{3}\))+){0,39}$/i, NOTES = new RegExp(`^(?:${NOTE}){1,99}$`);
function taskFrom(e, tune) {
  const v = whole(e?.v ?? 0, 0, count(tune) - 1), on = line(tune, v), all = e.n === undefined ? [] : NOTES.test(e.n) ? headsIn(e.n, tune.key) : no();
  if (headOf(tune, v) !== v || !FIGURES.test(string(e.w)) || !all.every((x) => (onDrums(on) ? inKit(x, drumsOn(on.kit)) : within(on, x.n)))) no();
  const notes = all.filter((x, k) => all.findIndex((y) => y.n === x.n && y.a === x.a) === k).sort((x, y) => midi(x) - midi(y));
  const task = some({ v: v || undefined, with: e.w, notes: notes.length ? notes : undefined, size: e.m === 1 ? undefined : tune.measures.length, ask: prose(e.a, MOST_ASK) });
  if (e.h === undefined) return some({ ...task, keep: e.k === undefined ? undefined : named(e.k, KEEP) && KEEP[e.k] });
  // There's something to hear, and somewhere to write it.
  const hear = named(e.h, HEAR) && HEAR[e.h], given = [...new Set((e.g === undefined ? [] : Array.isArray(e.g) ? e.g : no()).map((m) => whole(m, 0, tune.measures.length - 1)))].sort((x, y) => x - y);
  if (!task.size || (hear !== 'all' && staves(tune)[staffOf(tune, v)].struck) || !on.measures.some((M, m) => !given.includes(m) && !M.ev.every(isRest))) no();
  return some({ ...task, hear, given: given.length ? given : undefined });
}

/* How much of what they wrote is right. There can be more measures than the link has music for: it hasn't the empty ones at the end. */
function foundFrom(x, tune) {
  const [v, is] = Array.isArray(x) ? x : no();
  if (headOf(tune, whole(v, 0, count(tune) - 1)) !== v || !/^[rhnx_.]*[rhnx_][rhnx_.]*$/.test(string(is)) || is.length < tune.measures.length || is.length > MOST_BARS) no();
  return { ...(v ? { v } : {}), is: [...is].map((c) => HOW[c]) };
}

/** The tune a text says, or an error when it isn't one. */
export function fromText(text) {
  const x = JSON.parse(text);
  if (x?.v !== 1 || !Array.isArray(x.l) || !x.l.length || x.l.length > 2 * MOST) no();
  const tune = { title: words(x.t, 200), composer: words(x.c, 200), key: whole(x.k, -7, 7), mode: named(x.m, MODES, 'major'), time: signature(x.s), tempo: whole(x.q, 20, 300), pickup: 0, measures: [] };
  if (x.p !== undefined) tune.pickup = whole(x.p, 1, full(tune) - 1);
  Object.assign(tune, some({ subtitle: words(x.T, 200), lyricist: words(x.W, 200), arranger: words(x.A, 200), rights: words(x.C, 200), chordsBy: known(x.y, { ...PLAYERS, none: true }), chordsLevel: loud(x.z), chordsStyle: known(x.S, STYLES), chordsTwice: x.D === 1, swing: x.f === undefined ? undefined : whole(x.f, 1, 2), names: known(x.n, NAMES), colors: x.d === 1, numerals: known(x.N, NUMERALS), shapes: x.g === undefined ? undefined : readShapes(string(x.g)), per: PER.includes(x.o) ? x.o : undefined, below: prose(x.w, MOST_BELOW), round: Array.isArray(x.j) ? roundFrom(x.j) : undefined }));
  const bars = pieces(x.b), M = tune.measures;
  const changes = listed(x.u, (c) => some({ time: c?.s === undefined ? undefined : signature(c.s), key: c?.k === undefined ? undefined : whole(c.k, -7, 7), mode: c?.k === undefined ? undefined : named(c.m, MODES, 'major'), tempo: c?.q === undefined ? undefined : whole(c.q, 20, 300) }));
  x.l.forEach((l, v) => {
    const second = l?.v === 2;
    if (!l || (second && (!v || x.l[v - 1].v === 2))) no();
    const about = second ? { voice: 2 } : some({ clef: named(l.c, CLEFS), name: words(l.n, 60), brace: !!l.j && v > 0, sound: known(l.i, SOUNDS), level: loud(l.g), tab: (l.t !== undefined && readTab(string(l.t))) || undefined, holes: known(l.t, HOLES), rhythm: l.o === 1, hit: l.h === STRUM ? l.h : known(l.h, HITS), kit: l.k === undefined || l.k === 'body' ? l.k : no(), sticks: l.d === 1 });
    if (v) (tune.lines ||= []).push(about); else Object.assign(tune, about);
    const line = eventsOf(string(l.r), string(l.p)), next = (m) => line.bar(cap(tune, m), keyAt(tune, m));
    if (v) M.forEach((bar, m) => (bar.lines ||= []).push(next(m)));
    else while (!line.done()) { if (M.push({ ...barFrom(bars[M.length] || ''), ...changes.get(M.length) }) > MOST_BARS) no(); M.at(-1).ev = next(M.length - 1); }
    if (!line.over()) no();
    // A drum set has only what's in it.
    const { clef, kit } = (v && tune.lines[headOf(tune, v) - 1]) || tune;
    if (clef === 'drums' ? !line.sung.every((e) => [...e.p, ...(e.grace || [])].every((x) => inKit(x, drumsOn(kit)))) : kit) no();
    if (l.w !== undefined && (!Array.isArray(l.w) || l.w.length > 8)) no();
    l.w?.forEach((verse, k) => {
      const list = [...string(verse).matchAll(/((?:\\.|[^\\ _-])*)([ _-]|$)/g)];
      line.sung.forEach((e, i) => {
        const t = words(list[i]?.[1].replace(/\\(.)/g, '$1'), 60), to = list[i]?.[2].trim();
        if (!t) return;
        e.ly ||= [];
        while (e.ly.length < k) e.ly.push(null);
        e.ly[k] = { t, ...(to ? { to } : {}) };
      });
    });
    if (l.b !== undefined && (!Array.isArray(l.b) || l.b.length > 8)) no();
    l.b?.forEach((said, k) => {
      const list = line.sung.flatMap((e) => e.ly?.[k] || []);
      let at = 0;
      for (const n of pieces(said, ' ')) { (list[at] || no()).nl = true; at += whole(Number(n), 1, MOST_BARS * 10); }
    });
    pieces(l.f, ' ').forEach((list, i) => { if (list) (line.sung[i] || no()).fing = pieces(list, '&').map((x) => words(x, 3)); });
    // On an instrument this page doesn't know, there's nothing to be on.
    const head = headOf(tune, v), on = head ? tune.lines[head - 1] : tune;
    if (on.tab && l.s !== undefined) {
      on.strung = kind(on.tab);
      pieces(l.s, ' ').forEach((list, i) => { if (list) (line.sung[i] || no()).str = pieces(list, '&').map((x) => whole(Number(x), 0, tuningOf(on.tab)[1].length)); });
    }
  });
  if (!M.length || M[0].cont || (tune.pickup && M[0].len !== tune.pickup)) no();
  pieces(x.h).forEach((list, m) => pieces(list, ' ').forEach((c) => {
    const [, t = 0, name] = /^(?:(\d+):)?(.+)$/.exec(c) || no();
    if (chordOf(name)?.name !== name || !M[m] || t >= cap(tune, m)) no();
    M[m].chords.push({ t: Number(t), name });
  }));
  for (const m of x.r === undefined ? [] : Array.isArray(x.r) ? x.r : no()) (M[whole(m, 1, MOST_BARS)] || no()).nl = true;
  for (const [m, name] of listed(x.a, (s) => words(s, 30))) if (name) (M[m] || no()).sec = name;
  for (const [m, t, said, v = 0] of x.x === undefined ? [] : Array.isArray(x.x) ? x.x : no()) {
    if (!M[m] || whole(t, 0, 999999) >= cap(tune, m) || whole(v, 0, count(tune) - 1) !== headOf(tune, v)) no();
    if (words(said, 80)) putTexts(M[m], [...(M[m].texts || []), { t, text: words(said, 80), ...(v ? { v } : {}) }]);
  }
  x.l.forEach(({ u = [] }, v) => {
    if (!Array.isArray(u) || (u.length && (headOf(tune, v) !== v || (v ? tune.lines[v - 1] : tune).clef === 'drums'))) no();
    for (const [m, t, clef] of u) {
      if (!M[m] || whole(t, 0, 999999) >= cap(tune, m) || named(clef, CLEFS, 'drums') === 'drums') no();
      putTimed(M[m], 'clefs', [...(M[m].clefs || []), { t, clef, ...(v ? { v } : {}) }]);
    }
  });
  settle(tune);
  every(tune).forEach(tidy);
  if (x.e !== undefined) tune.task = taskFrom(x.e, tune); else if (x.i !== undefined) tune.found = foundFrom(x.i, tune);
  return tune;
}

/* ---- Packing ---- */

/* The end of a link, from the rest of it: one that lost any of it on the way doesn't fit. */
const check = (s) => { let x = 0x811c9dc5; for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 0x01000193); return (x >>> 0).toString(36).padStart(7, '0').slice(-4); };
const MOST_TEXT = 60000, MOST_SAID = 1e6;      // characters in a link, and bytes in what it unpacks to

/** A tune as what goes after a link's #; or with a task, an activity. */
export async function pack(tune, task) {
  const bytes = new TextEncoder().encode(toText(tune, task)), small = await deflateRaw(bytes);
  let s = '';
  for (const b of small || bytes) s += String.fromCharCode(b);
  const body = (small ? 'z' : 'a') + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return body + check(body);
}
/** The tune in what pack() made. Throws, in words, when it isn't all there. */
export async function unpack(packed) {
  const body = packed.slice(0, -4);
  if (packed.length > MOST_TEXT || !/^[az][\w-]+$/.test(body) || check(body) !== packed.slice(-4)) throw new Error('Part of that link is missing');
  const bytes = Uint8Array.from(atob(body.slice(1).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const text = body[0] === 'z' ? await inflateRaw(bytes) : bytes;
  return text.length > MOST_SAID ? no() : fromText(new TextDecoder().decode(text));
}

/** What goes after a tune's text for a link that opens it as somebody reads it, as readers.js has that: what it's for (is),
    and the first line of whose part it is (v); what's out to play along on (along.js); and whether it's the song sheet (songsheet.js), or the chord chart (grid.js). */
export const forPlayer = ({ v, is, on, song, chart }) => (is ? `&for=${is}` : '') + (v === '' ? '' : `&part=${v}`) + (on ? `&on=${on}` : '') + (song ? '&song=1' : '') + (chart ? '&chart=1' : '');
/** What's after a link's #t= as the tune's text, and who it's for: [packed, { v, is, on, song, chart }]. */
export function split(text) {
  const [packed, ...more] = text.split('&'), has = new URLSearchParams(more.join('&'));
  return [packed, { is: has.get('for') || '', v: has.has('part') ? Number(has.get('part')) : '', ...(has.get('on') ? { on: has.get('on') } : {}), ...(has.get('song') ? { song: true } : {}), ...(has.get('chart') ? { chart: true } : {}) }];
}
