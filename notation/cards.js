/* A tune's measures as cards to cut out, one on each, or two or four together: only their notes, and all as
   big as each other. The other side of the paper can have the same notes with what they're called under
   them, or a recorder's fingerings, each where it's on the back of its own card. */
import { loadOSMD } from '/lesson/score.js';
import { drawLines } from './lines.js';
import { excerpt, every, headOf, lastUsed, isRest, strummed } from './tune.js';
import { kind } from './marks.js';
import { STRUM } from './sounds.js';
import { staves, about, keyless, setHoles, toName } from './staves.js';
import { NAMES } from './names.js';
import { WIDE, TALL } from './print.js';
import { h, drawn } from './parts.js';

/** How many cards there can be on a page: how many across and down, and whether they're on their sides. */
export const ON_A_PAGE = { 1: [1, 1, true], 2: [1, 2, false], 4: [2, 2, true], 8: [2, 4, false], 16: [4, 4, true] };
const EDGE = 0.07;                         // the white around the notes, out of how wide a card is

/* Only the notes of a piece of a tune. */
const OF_MEASURE = ['rs', 're', 'x', 'end', 'sec', 'sign', 'jump', 'dbl', 'texts', 'tempo', 'nl'], OF_NOTE = ['slur', 'slide', 'dyn', 'hair', 'ly', 'grace', 'fing', 'marks'];
function bare(piece) {
  for (const k of ['shapes', 'below', 'part']) delete piece[k];
  for (const line of every(piece)) delete about(piece, line.v).name;
  for (const M of piece.measures) { for (const k of OF_MEASURE) delete M[k]; M.chords = []; }
  // What kind of note each is stays: clapped, or strummed up or down.
  const strums = staves(piece).filter((s) => s.sound === STRUM).map((s) => s.v);
  every(piece).forEach(({ measures }, v) => { for (const { ev } of measures) for (const e of ev) { const its = kind(e, strums.includes(headOf(piece, v)) || strummed(e)); for (const k of OF_NOTE) delete e[k]; Object.assign(e, its); } });
  return piece;
}
/* What's on one side of its card: only the notes, or what they're called too, or whose fingerings (is: one of
   NAMES or HOLES). back: what's on the other side of it. */
function side(piece, is, back) {
  const out = toName(structuredClone(piece), back), all = staves(out);
  for (const { v } of all) delete about(out, v).holes;
  delete out.names;
  if (Object.hasOwn(NAMES, is)) out.names = is; else if (is) setHoles(out, all.find((s) => !s.struck).v, is);
  return out;
}
/* What can be seen of it, to tell two that are the same. */
const seen = (piece) => JSON.stringify([piece.key, every(piece).map((L, v) => [L.rhythm, L.clef, v, L.measures.map(({ ev, key, clefs }) => [key, clefs, ev.map(({ len, d, dots, tie, tup, marks, p }) => [len, d, dots, !!tie, tup, marks, L.rhythm ? !!p.length : p])])])]);

/** What goes on each card: so many measures (per) of a tune, all of it or from..to, as tunes by
    themselves. A pickup, or the second half of a measure that's split, is on the card with what it goes
    with. One with only rests has no card, and none is there twice. */
export function pieces(tune, per, [from, to] = [0, lastUsed(tune)]) {
  const out = new Map(), M = tune.measures, part = (m) => (!m && !!tune.pickup) || !!M[m].cont;
  for (let a = from, b; a <= to; a = b + 1) {
    let many = part(a) ? 0 : 1;
    for (b = a; b < to && (M[b + 1].cont || many < per);) if (!part(++b)) many++;
    const piece = bare(excerpt(tune, a, b));
    if (every(piece).some((L) => L.measures.some(({ ev }) => !ev.every(isRest))) && !out.has(seen(piece))) out.set(seen(piece), piece);
  }
  return [...out.values()];
}

/* Draws one, and gives back what's drawn and the box that's round it. */
async function draw(O, osmd, piece) {
  await drawLines(O, osmd, piece, 99, { zoom: 1, clefs: !keyless(piece) });
  const svg = osmd.container.querySelector('svg'), list = staves(piece);
  for (const line of svg.querySelectorAll('.staffline')) for (const bar of [...line.querySelectorAll('.vf-measure')].at(-1).querySelectorAll(':scope > rect')) bar.remove();
  // A rhythm by itself needs no line, only its notes.
  if (list.length === 1 && list[0].rhythm) for (const line of svg.querySelectorAll('.vf-measure > path:first-child')) line.remove();
  const { x, y, width, height } = svg.getBBox();
  return { body: svg.cloneNode(true), x, y, width, height };
}

/** Puts pages of them in host, so many cards (many) to a page. back: what's on the other side, one of
    NAMES or HOLES, every other page being that; or nothing, and they show what the tune does. */
export async function cards(host, list, many, back) {
  const O = await loadOSMD(), away = h('div');
  away.style.width = '4000px';
  host.replaceChildren(away);
  if (!list.length) { away.remove(); return; }
  const osmd = new O.OpenSheetMusicDisplay(away, {
    autoResize: false, backend: 'svg', drawTitle: false, drawSubtitle: false, drawComposer: false, drawLyricist: false, drawCredits: false, drawPartNames: false, drawPartAbbreviations: false,
    followCursor: false, newSystemFromXML: true, drawMeasureNumbers: false, drawMetronomeMarks: false, drawTimeSignatures: false,
  });
  const sides = back ? ['', back] : [null], made = [];
  for (const is of sides) for (const piece of list) made.push(await draw(O, osmd, is === null ? piece : side(piece, is, back)));
  const [across, down, turned] = ON_A_PAGE[many], w = WIDE / across, t = TALL / down, [wide, tall] = turned ? [t, w] : [w, t], edge = EDGE * wide;
  const by = Math.min(...made.map((x) => Math.min((wide - 2 * edge) / x.width, (tall - 2 * edge) / x.height)));
  const pages = [];
  for (let k = 0; k < list.length; k += many) sides.forEach((_, s) => {
    const page = drawn('svg', { viewBox: `0 0 ${WIDE} ${TALL}`, width: WIDE, height: TALL });
    made.slice(s * list.length + k, Math.min((s + 1) * list.length, s * list.length + k + many)).forEach((x, i) => {
      // Turned over like the page of a book, what's on the left is on the right.
      const col = s ? across - 1 - i % across : i % across, row = Math.floor(i / across);
      page.append(drawn('g', { transform: `translate(${(col + 0.5) * w} ${(row + 0.5) * t}) rotate(${turned ? (s ? -90 : 90) : 0})` },
        drawn('svg', { x: -x.width * by / 2, y: -x.height * by / 2, width: x.width * by, height: x.height * by, viewBox: `${x.x} ${x.y} ${x.width} ${x.height}`, overflow: 'visible' }, ...x.body.childNodes)));
    });
    // Where to cut.
    const cuts = [...Array.from({ length: across - 1 }, (_, c) => `M${(c + 1) * w} 0V${TALL}`), ...Array.from({ length: down - 1 }, (_, r) => `M0 ${(r + 1) * t}H${WIDE}`)].join('');
    if (!s && cuts) page.append(drawn('path', { d: cuts, fill: 'none', stroke: '#999', 'stroke-width': 0.8, 'stroke-dasharray': '5 5' }));
    pages.push(h('div', {}, page));
  });
  host.replaceChildren(...pages);
}
