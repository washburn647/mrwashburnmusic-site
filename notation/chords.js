/* Chord shapes: where a hand goes for each of a tune's chords, on a guitar, ukulele, banjo or mandolin,
   in any of its tunings and with a capo (as tab.js has them), or on a piano. They're found, the usual
   one first (music-tools/shapes.js). A tune keeps who they're for, and the ones he picked himself:
   shapes: { is, tuning?, capo?, own?: { a chord's name: its shape } }. A shape is as people write it,
   from the lowest string: 'x32010', or 'x-10-12-12-12-10' where there are two digits; on a piano it's
   how many of the chord's notes have gone up an octave. Pure, like tune.js. */
import { TABS, made, usual, tuningOf, sayTab, readTab, setUp } from './tab.js';
import { staves } from './staves.js';
import { KINDS, NONE, chordOf, pcOf } from './tune.js';
import { shown } from './numbers.js';
import { INSTRUMENTS, shapes, barre } from '../music-tools/shapes.js';

/** Who there are shapes for, as View says it. */
export const HANDS = { guitar: 'Guitar', ukulele: 'Ukulele', banjo: 'Banjo', mandolin: 'Mandolin', piano: 'Piano' };
const PIANO = 'piano';

/** A tune's chords, each once, in the order they come. */
export const chordsIn = (tune) => [...new Set(tune.measures.flatMap((M) => M.chords.map((c) => c.name)))].filter((name) => name !== NONE);

/** The shapes for someone else, as a tune keeps them: like the tab for the same instrument, if there's one,
    or as its players have it for the key. */
export const shapesFor = (tune, is) => (is === PIANO ? { is } : made(staves(tune).find((s) => s.tab?.is === is)?.tab || usual(is, tune.key, tune.mode)));

/* A chord's root and what's under it (0 C .. 11 B), its notes as semitones over the root, and its kind as it's typed. */
function about(name) {
  const { root, kind, bass } = chordOf(name), [, [q], notes] = KINDS.find(([k]) => k === kind);
  return { root: pcOf(root), over: bass ? pcOf(bass) : undefined, q, notes };
}
/* An instrument as shapes.js has them, its capo aside: a banjo's fifth string isn't one the hand is on. */
function fretted({ is, tuning }) {
  const { clefs, short } = TABS[is], like = INSTRUMENTS[is], strings = tuningOf({ is, tuning })[1].map((x) => x + (clefs?.treble8 || 0)).reverse();
  const drone = short ? strings.shift() : undefined, guitar = is === 'guitar';
  return { strings, drone, bass: guitar, mute: guitar ? 2 : 0, frets: 15, book: like && strings.every((x, s) => (x - like.strings[s]) % 12 === 0) ? like.book : undefined };
}
const say = (frets) => frets.map((f) => (f < 0 ? 'x' : f)).join(frets.some((f) => f > 9) ? '-' : '');
const fretsOf = (shape) => (shape.includes('-') ? shape.split('-') : [...shape]).map((f) => (f === 'x' ? -1 : Number(f)));

/** A shape someone typed ('x32010', '10 12 12 11 10 10'), as it's kept, or null when it isn't one. */
export function readShape(on, text) {
  const all = text.trim().toLowerCase().split(/[^x\d]+/), list = all.length > 1 ? all : [...all[0]], { strings, drone } = fretted(on);
  if (drone !== undefined && list.length === strings.length + 1) list.shift();
  return list.length === strings.length && list.every((f) => /^(x|\d\d?)$/.test(f) && !(f > TABS[on.is].most - (on.capo || 0))) && list.some((f) => f !== 'x') ? say(list.map((f) => (f === 'x' ? -1 : Number(f)))) : null;
}

const MOST = 8, found = new Map();
/** The shapes for a chord, the usual one first. */
export function ways(on, name) {
  const key = `${sayTab(on)} ${name}`;
  if (!found.has(key)) found.set(key, find(on, name));
  return found.get(key);
}
function find(on, name) {
  const { root, over, q, notes } = about(name);
  if (on.is === PIANO) {
    // What's under the slash is the lowest, if it's one of the chord's.
    const low = Math.max(0, notes.findIndex((x) => (root + x) % 12 === over));
    return [low, ...notes.keys()].filter((x, k, all) => all.indexOf(x) === k).map(String);
  }
  const spec = fretted(on), up = (pc) => (pc - (on.capo || 0) + 12) % 12, some = (more) => shapes(spec, up(root), q, { notes, max: MOST, ...more });
  const list = over === undefined ? [] : some({ over: up(over) });
  return (list.length ? list : some()).map(({ frets }) => say(frets));
}
/** The one it's shown with: his, or the usual one. */
export const shapeOf = (on, name) => on.own?.[name] ?? ways(on, name)[0];
/** Shows a chord with this one from now on. */
export function pickShape(tune, name, shape) {
  const own = { ...tune.shapes.own, [name]: shape };
  if (shape === ways(tune.shapes, name)[0]) delete own[name];
  tune.shapes = { ...tune.shapes, own };
  if (!Object.keys(own).length) delete tune.shapes.own;
}

/** What a shape sounds, as MIDI has it, from the lowest string. */
export function keysOf(on, name, shape = shapeOf(on, name)) {
  const { root, over, notes } = about(name);
  if (on.is === PIANO) {
    const keys = notes.map((x) => 60 + root + x);
    for (let k = Number(shape); k > 0; k--) keys.push(keys.shift() + 12);
    keys.sort((a, b) => a - b);
    return over === undefined || keys.some((x) => x % 12 === over) ? keys : [keys[0] - ((keys[0] - over) % 12 || 12), ...keys];
  }
  const { strings, drone } = fretted(on), capo = on.capo || 0;
  const keys = fretsOf(shape).flatMap((f, s) => (f < 0 ? [] : [strings[s] + capo + f]));
  return drone !== undefined && notes.some((x) => (root + x - drone - capo) % 12 === 0) ? [...keys, drone + capo] : keys;
}

/* ---- As they're drawn ---- */

const FONT = 'font-family="Times New Roman, Times, serif"', TOP = 30;      // where a neck or a keyboard begins, under the chord's name
const HIGH = 84;                                                           // and how tall it all is
const circle = (x, y, r, more = '') => `<circle cx="${x}" cy="${y}" r="${r}"${more}/>`;
const rect = (x, y, w, h, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}"${more}/>`;

/* The strings from the lowest, the nut at the top or the number of the fret it begins at. */
function neck(on, shape) {
  const frets = fretsOf(shape), n = frets.length, pressed = frets.filter((f) => f > 0), hi = Math.max(0, ...pressed);
  const first = hi <= 4 ? 1 : Math.min(...pressed), rows = Math.max(4, hi - first + 1), gap = 10, left = 13, tall = (HIGH - TOP - 4) / rows, y = (f) => TOP + (f - first + 0.5) * tall;
  let body = Array.from({ length: n }, (_, s) => rect(left + s * gap - 0.45, TOP, 0.9, rows * tall)).join('') + Array.from({ length: rows + 1 }, (_, r) => rect(left - 0.45, TOP + r * tall - 0.45, (n - 1) * gap + 0.9, 0.9)).join('');
  body += first === 1 ? rect(left - 0.45, TOP - 2.6, (n - 1) * gap + 0.9, 3) : `<text x="${left - 5.5}" y="${TOP + tall / 2 + 3.6}" font-size="10.5" text-anchor="end" ${FONT}>${first}</text>`;
  const b = barre(frets);
  if (b) body += rect(left + b.from * gap - 4, y(b.fret) - 4, (b.to - b.from) * gap + 8, 8, ' rx="4"');
  frets.forEach((f, s) => {
    const x = left + s * gap;
    body += f > 0 ? circle(x, y(f), 4) : f ? `<path d="M${x - 2.6} ${TOP - 10.8}l5.2 5.2m0-5.2l-5.2 5.2" fill="none" stroke="currentColor" stroke-width="1.1"/>` : circle(x, TOP - 8.2, 2.7, ' fill="none" stroke="currentColor" stroke-width="1"');
  });
  return { width: left + (n - 1) * gap + 7, body };
}
/* The keys from the C or the F under the lowest, ten white ones or as many as it takes. */
const isWhite = (k) => [0, 2, 4, 5, 7, 9, 11].includes(k % 12);
function keyboard(keys) {
  const low = keys[0], from = low - (low % 12 < 5 ? low % 12 : low % 12 - 5), last = keys.at(-1) + (isWhite(keys.at(-1)) ? 0 : 1), on = new Set(keys), wide = 8.6, left = 3, top = TOP - 6, tall = 40;
  let whites = '', blacks = '', n = 0;
  for (let k = from; n < 10 || k <= last; k++) {
    const x = left + n * wide;
    if (isWhite(k)) { whites += rect(x, top, wide, tall, ' fill="#fff" stroke="currentColor" stroke-width=".9"') + (on.has(k) ? circle(x + wide / 2, top + tall - 7, 3) : ''); n++; }
    else blacks += rect(x - 2.7, top, 5.4, 24) + (on.has(k) ? circle(x, top + 17.5, 2.1, ' fill="#fff"') : '');
  }
  return { width: 2 * left + n * wide, body: whites + blacks };
}
/* How wide some of a name is, next to how high its letters are. */
const wideOf = (said) => [...said].reduce((w, x) => w + (/[A-Zm]/.test(x) ? 0.75 : /[()/j]/.test(x) ? 0.33 : 0.5), 0);
/** A chord's shape to draw, its name over it: { width, height, body (as SVG) }. */
export function drawn(on, name, shape = shapeOf(on, name)) {
  const { width, body } = on.is === PIANO ? keyboard(keysOf(on, name, shape)) : neck(on, shape), said = shown(name);
  // A long name over a narrow neck is smaller, and has some room on both sides of it.
  const middle = on.is === PIANO ? width / 2 : (width + 6) / 2, size = Math.min(16, Math.max(13, width / wideOf(said))), left = Math.max(0, size * wideOf(said) / 2 - middle), all = Math.max(width, middle + size * wideOf(said) / 2) + left;
  return { width: all, height: on.is === PIANO ? 68 : HIGH, body: `<g${left ? ` transform="translate(${left})"` : ''}><text x="${middle}" y="13" font-size="${size}" text-anchor="middle" ${FONT}>${said}</text>${body}</g>` };
}
/** The chords of a tune that it shows a shape for. */
export const withShapes = (tune) => (tune.shapes ? chordsIn(tune).filter((name) => shapeOf(tune.shapes, name) !== undefined) : []);
/** All of a tune's, in rows no wider than wide, to put on a page: { width, height, body }, or null when it shows none. */
export function laid(tune, wide) {
  const on = tune.shapes, list = withShapes(tune).map((name) => drawn(on, name)), first = on && setUp(on);
  if (!list.length) return null;
  let x = 0, y = 0, body = '';
  if (first) { body += `<text x="0" y="${TOP + 18}" font-size="14" ${FONT}>${first}</text>`; x = first.length * 6.6 + 16; }
  for (const one of list) {
    if (x && x + one.width > wide) { x = 0; y += one.height + 8; }
    body += `<g transform="translate(${x} ${y})">${one.body}</g>`;
    x += one.width + 9;
  }
  return { width: wide, height: y + list[0].height, body };
}

/* ---- In a link or a file ---- */

/** As a few words: "guitar..2 G:320033 D/F#:x-0-0-2-3-2"; and from them, or undefined when they aren't that. */
export const sayShapes = ({ own = {}, ...on }) => [sayTab(on), ...Object.entries(own).map(([name, shape]) => `${name}:${shape}`)].join(' ');
export function readShapes(text) {
  const [first, ...rest] = String(text).split(' '), on = first === PIANO ? { is: PIANO } : Object.hasOwn(HANDS, first.split('.')[0]) ? readTab(first) : null;
  if (!on) return undefined;
  const own = Object.fromEntries(rest.map((x) => x.split(':')).filter(([name, shape = '']) => chordOf(name)?.name === name && (on.is === PIANO ? ways(on, name).includes(shape) : readShape(on, shape) === shape)));
  return { ...on, ...(Object.keys(own).length ? { own } : {}) };
}
