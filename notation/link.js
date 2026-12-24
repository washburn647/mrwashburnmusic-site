/* A whole tune as the text of a link, for after its #. The tune is all in the link: a browser never
   sends that part to a site, so nothing has to be kept anywhere for someone else to open it.
   Anyone can make a link, so what's read from one is checked, every bit of it.

   The text is small, so that a link can be sent in a message or be a QR code: what there is, as
   JSON, deflated and base64url encoded, with a check at the end that tells when a link was cut short.
     { v: 1, t: title, c: composer, k: key, m: mode, s: '4/4', q: tempo, p: pickup, b: bars, h: chords,
       y: who plays the chords, z: how loud, f: swing,
       l: [a line of music: { c: clef, n: name, j: joined to the one above, v: 2 (a second voice),
         i: sound, g: how loud, r: rhythm, p: pitches, w: [each verse's words] }] }
   b: each measure's own things, between commas: '[' ']' repeats, '1' '2' endings, 'c' the second
   half of a split one, '=96' its length. h: each measure's chords ('D', or '96:G' later in it).
   r: a letter for each event (VALUE; a capital when it's dotted, f a rest for the whole measure),
   what it carries after it (CARRY), and ( ) around a triplet. A measure's events always fill it, so
   nothing says where one ends. p: each event's pitches, one character a line or space (HEADS), with
   its accidental before it (BENT) if that isn't the key's, & between those played together, { }
   around grace notes, _ a rest.
   A link has to open for as long as someone has it: what's here can be added to, never changed. */
import { VALUES, MODES, CLEFS, cap, count, every, evOf, full, isRest, keyAlter, lastUsed, chordOf, tidy } from './tune.js';
import { MARKS, DYNAMICS } from './marks.js';
import { MOST } from './staves.js';
import { SOUNDS, LEVEL } from './sounds.js';
import { PLAYERS } from './backing.js';
import { inflateRaw, deflateRaw } from '../lesson/inflate.js';

const VALUE = 'whqest', HEADS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,:;/|?$', BENT = { '!': -2, '-': -1, '=': 0, '+': 1, '*': 2 };
/* What an event carries, by its character in r. */
const LOUD = 'abcdgi', CARRY = {
  '-': ['tie', true], '~': ['slur', true], '^': ['slur', 's'], '<': ['hair', '<'], '>': ['hair', '>'],
  ...Object.fromEntries(DYNAMICS.map((d, k) => [LOUD[k], ['dyn', d]])), ...Object.fromEntries(Object.keys(MARKS).map((x, k) => [k, ['marks', x]])),
};
const carries = (e) => Object.keys(CARRY).filter((c) => { const [key, value] = CARRY[c]; return key === 'marks' ? e.marks?.includes(value) : e[key] === value; }).join('');

const trimmed = (list, by) => list.join(by).replace(new RegExp(`${by}+$`), '');
const some = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== false));

/** A tune as the text that's packed: all of it, up to the last measure with anything in it. */
export function toText(tune) {
  const end = lastUsed(tune) + 1, measures = tune.measures.slice(0, end);
  const head = ({ n, a }) => (a === keyAlter(tune.key, n) ? '' : Object.keys(BENT).find((c) => BENT[c] === a)) + HEADS[n];
  const lines = Array.from({ length: count(tune) }, (_, v) => {
    const about = v ? tune.lines[v - 1] : tune, ev = measures.flatMap((M) => evOf(M, v)), sung = ev.filter((e) => !isRest(e));
    const verses = Math.max(0, ...sung.map((e) => e.ly?.length || 0));
    return some({
      c: about.clef, n: about.name, j: v && about.brace ? 1 : undefined, v: v ? about.voice : undefined, i: about.sound, g: about.level,
      r: ev.map((e) => `${e.tup === 's' ? '(' : ''}${e.full ? 'f' : e.dots ? VALUE[VALUES.indexOf(e.d)].toUpperCase() : VALUE[VALUES.indexOf(e.d)]}${carries(e)}${e.tup === 'e' ? ')' : ''}`).join(''),
      p: ev.map((e) => (e.full ? '' : isRest(e) ? '_' : `${e.grace ? `{${e.grace.map(head).join('')}}` : ''}${e.p.map(head).join('&')}`)).join(''),
      w: verses ? Array.from({ length: verses }, (_, k) => sung.map((e) => (e.ly?.[k] ? e.ly[k].t.replace(/[\\ _-]/g, '\\$&') + (e.ly[k].to || ' ') : ' ')).join('').trimEnd()) : undefined,
    });
  });
  return JSON.stringify(some({
    v: 1, t: tune.title, c: tune.composer, k: tune.key, m: tune.mode === 'major' ? '' : tune.mode, s: tune.time.join('/'), q: tune.tempo, p: tune.pickup || undefined, y: tune.chordsBy, z: tune.chordsLevel, f: tune.swing,
    b: trimmed(measures.map((M) => `${M.rs ? '[' : ''}${M.re ? ']' : ''}${M.end || ''}${M.cont ? 'c' : ''}${M.len ? `=${M.len}` : ''}`), ','),
    h: trimmed(measures.map((M) => M.chords.map((c) => (c.t ? `${c.t}:` : '') + c.name).join(' ')), ','), l: lines,
  }));
}

/* ---- Reading one ---- */

const no = () => { throw new Error('That isn’t a tune'); };
const whole = (x, low, high) => (Number.isInteger(x) && x >= low && x <= high ? x : no());
const string = (x) => (x === undefined ? '' : typeof x === 'string' ? x : no());
const words = (x, most) => string(x).replace(/\p{Cc}/gu, ' ').trim().slice(0, most);
const named = (x, of, other) => (x === undefined ? other : typeof x === 'string' && Object.hasOwn(of, x) ? x : no());
/* What only changes how it sounds: when a link has something newer than this page, it's as usual. */
const known = (x, of) => (typeof x === 'string' && Object.hasOwn(of, x) ? x : undefined);
const loud = (x) => (x === undefined || whole(x, 0, 100) === LEVEL ? undefined : x);
const pieces = (x, by = ',') => (string(x) ? x.split(by) : []);
const LETTERS = VALUE + VALUE.toUpperCase();
const EVENT = new RegExp(`(\\()?([${LETTERS}f])([^${LETTERS}f()]*)(\\))?`, 'y');
const NOTE = `[!=+*-]?[${HEADS}]`, PITCHES = new RegExp(`_|(?:\\{((?:${NOTE})+)\\})?(${NOTE}(?:&${NOTE})*)`, 'y');
const MOST_BARS = 2000;

/* A measure, from its own things. */
function barFrom(b) {
  const [, rs, re, end, cont, len] = /^(\[)?(\])?([12])?(c)?(?:=([1-9]\d{0,3}))?$/.exec(b) || no();
  return { ev: [], chords: [], ...(rs ? { rs: true } : {}), ...(re ? { re: true } : {}), ...(end ? { end: Number(end) } : {}), ...(cont ? { cont: true } : {}), ...(len ? { len: Number(len) } : {}) };
}

/* A line of music's events, a measure at a time: bar(size) gives the next one's, and sung is every
   event with notes so far. */
function eventsOf(rhythm, pitches, key) {
  let r = 0, p = 0;
  const sung = [];
  const heads = (s) => [...s.matchAll(/([!=+*-]?)([^&])/g)].map(([, bent, c]) => { const n = HEADS.indexOf(c); return { n, a: bent ? BENT[bent] : keyAlter(key, n) }; });
  function event(size, left, tup) {
    EVENT.lastIndex = r;
    const [, open, letter, more, shut] = EVENT.exec(rhythm) || no();
    r = EVENT.lastIndex;
    if (letter === 'f' ? open || shut || tup || left < size : open && tup) no();
    const e = letter === 'f' ? { len: size, d: 0, dots: 0, p: [], full: true } : { len: 0, d: VALUES[VALUE.indexOf(letter.toLowerCase())], dots: VALUE.includes(letter) ? 0 : 1, p: [] };
    if (open || tup) e.tup = open ? 's' : shut ? 'e' : 'm'; else if (shut) no();
    if (!e.full) e.len = e.d * (e.dots ? 1.5 : 1) * (e.tup ? 2 / 3 : 1);
    if (![...more].every((c) => CARRY[c])) no();
    for (const [c, [name, value]] of Object.entries(CARRY)) if (more.includes(c)) { if (name === 'marks') (e.marks ||= []).push(value); else e[name] = value; }
    if (e.full) return e;
    PITCHES.lastIndex = p;
    const [, grace, notes] = PITCHES.exec(pitches) || no();
    p = PITCHES.lastIndex;
    if (grace) e.grace = heads(grace);
    if (notes) { e.p = heads(notes).sort((a, b) => a.n - b.n); sung.push(e); }
    return e;
  }
  return {
    sung, done: () => r === rhythm.length, over: () => r === rhythm.length && p === pitches.length,
    bar(size) {
      const ev = [];
      let left = size, tup = null;
      while (left > 0) {
        const e = event(size, left, tup);
        ev.push(e);
        left -= e.len;
        tup = e.tup === 'e' ? null : e.tup;
      }
      if (left < 0 || tup) no();
      return ev;
    },
  };
}

/** The tune a text says, or an error when it isn't one. */
export function fromText(text) {
  const x = JSON.parse(text), [, beats, unit] = /^([1-9]\d?)\/(1|2|4|8|16|32)$/.exec(x?.s) || no();
  if (x.v !== 1 || !Array.isArray(x.l) || !x.l.length || x.l.length > 2 * MOST) no();
  const tune = { title: words(x.t, 200), composer: words(x.c, 200), key: whole(x.k, -7, 7), mode: named(x.m, MODES, 'major'), time: [Number(beats), Number(unit)], tempo: whole(x.q, 20, 300), pickup: 0, measures: [] };
  if (x.p !== undefined) tune.pickup = whole(x.p, 1, full(tune) - 1);
  Object.assign(tune, some({ chordsBy: known(x.y, { ...PLAYERS, none: true }), chordsLevel: loud(x.z), swing: x.f === undefined ? undefined : whole(x.f, 1, 2) }));
  const bars = pieces(x.b), M = tune.measures;
  x.l.forEach((l, v) => {
    const second = l?.v === 2;
    if (!l || (second && (!v || x.l[v - 1].v === 2))) no();
    const about = second ? { voice: 2 } : some({ clef: named(l.c, CLEFS), name: words(l.n, 60), brace: !!l.j && v > 0, sound: known(l.i, SOUNDS), level: loud(l.g) });
    if (v) (tune.lines ||= []).push(about); else Object.assign(tune, about);
    const line = eventsOf(string(l.r), string(l.p), tune.key);
    if (v) M.forEach((bar, m) => (bar.lines ||= []).push(line.bar(cap(tune, m))));
    else while (!line.done()) { if (M.push(barFrom(bars[M.length] || '')) > MOST_BARS) no(); M.at(-1).ev = line.bar(cap(tune, M.length - 1)); }
    if (!line.over()) no();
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
  });
  if (!M.length || M[0].cont || (tune.pickup && M[0].len !== tune.pickup)) no();
  pieces(x.h).forEach((list, m) => pieces(list, ' ').forEach((c) => {
    const [, t = 0, name] = /^(?:(\d+):)?(.+)$/.exec(c) || no();
    if (chordOf(name)?.name !== name || !M[m] || t >= cap(tune, m)) no();
    M[m].chords.push({ t: Number(t), name });
  }));
  every(tune).forEach(tidy);
  return tune;
}

/* ---- Packing ---- */

/* The end of a link, from the rest of it: one that lost any of it on the way doesn't fit. */
const check = (s) => { let x = 0x811c9dc5; for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 0x01000193); return (x >>> 0).toString(36).padStart(7, '0').slice(-4); };
const MOST_TEXT = 60000, MOST_SAID = 1e6;      // characters in a link, and bytes in what it unpacks to

/** A tune as what goes after a link's #. */
export async function pack(tune) {
  const bytes = new TextEncoder().encode(toText(tune)), small = await deflateRaw(bytes);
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
