/* A tune's printed pages, with only the music on them, its chords' shapes over it if it shows those and what's
   under it, and a QR code that opens it if that's asked for; or as a worksheet, with something left to fill
   in; or as a song sheet, only its words and the chords over them; or as a chart of its chords. paper.js is the box they're printed from. */
import { loadOSMD } from '/lesson/score.js';
import { drawLines } from './lines.js';
import { perLine } from './tune.js';
import { laid } from './chords.js';
import { HOLES } from './holes.js';
import { NAMES } from './names.js';
import { staves, setHoles, keyless, inShort, toName } from './staves.js';
import { song, setOut, flow, halves, written, measure, PAPER, BETWEEN } from './songsheet.js';
import { onPages } from './grid.js';
import { h, drawn, svg as drawing } from './parts.js';

export const WIDE = 816;                   // a Letter page's width, at 96 to the inch
const SIZES = [0.8, 0.72, 0.65];           // the music's size: a staff 8.5 mm tall, 7.6 or 6.9
const EDGE = 52;                           // the margin, as WIDE
const TITLE = 4, GAP = 2;                  // how tall a title is, and how far under the code the music starts, in staff spaces
const MM = WIDE / 215.9;
export const TALL = 275 * MM;              // a little shorter than the paper, so a page never runs over onto another
const HEAD = 34;                           // what's over a worksheet's title, as WIDE
const WORDS = { size: 15.5, line: 21, gap: 11, above: 34, between: 44, font: PAPER };   // what's under the music, as WIDE

/* What's under the music, as lines that fit across the page, '' being the gap between verses; and how
   many columns they go in, two when they're short. */
function linesOf(text) {
  const pen = h('canvas').getContext('2d'), room = WIDE - 2 * EDGE, lines = text.trim().split('\n').map((x) => x.trimEnd());
  pen.font = `${WORDS.size}px ${WORDS.font}`;
  const wide = (s) => pen.measureText(s).width;
  if (lines.length > 6 && lines.includes('') && lines.every((x) => wide(x) <= (room - WORDS.between) / 2)) return { lines, side: 2 };
  return { side: 1, lines: lines.flatMap((x) => {
    const out = [''];
    for (const word of x.split(' ')) { const more = out.at(-1) ? `${out.at(-1)} ${word}` : word; if (out.at(-1) && wide(more) > room) out.push(word); else out[out.length - 1] = more; }
    return out;
  }) };
}
/* Puts them on the last page, under the music, or on pages of their own when there isn't room. size: the
   music's, which the pages' own measurements go by. */
function under(host, text, size) {
  const { lines, side } = linesOf(text), low = TALL - EDGE, tall = (x) => (x ? WORDS.line : WORDS.gap);
  let left = lines, svg = host.lastElementChild.querySelector('svg');
  const { y, height } = svg.getBBox();
  let top = (y + height) * size + WORDS.above;
  const page = () => { svg = svg.cloneNode(false); host.append(h('div', {}, svg)); top = EDGE; };
  /* What goes in columns so tall, and what's left. A verse is only cut in two when it must be. */
  const into = (room, must) => {
    let rest = left;
    const cols = Array.from({ length: side }, () => {
      let k = 0;
      for (let t = 0; k < rest.length && (t += tall(rest[k])) <= room;) k++;
      const gap = rest.lastIndexOf('', k), col = rest.slice(0, k === rest.length || (must && gap < 1) ? k : Math.max(0, gap));
      rest = rest.slice(col.length);
      while (rest.length && !rest[0]) rest = rest.slice(1);
      return col;
    });
    return { cols, rest };
  };
  /* All of it, in columns as short as they can be, if there's room. */
  const all = (room) => { for (let t = WORDS.line; t <= room; t += 5) { const put = into(t); if (!put.rest.length) return put; } return null; };
  while (left.length) {
    const room = low - top;
    let put = all(room);
    if (!put && top !== EDGE && (all(low - EDGE) || !into(room).cols[0].length)) { page(); continue; }
    put ||= into(room, true);
    put.cols.forEach((col, k) => {
      let at = top;
      for (const x of col) {
        at += tall(x);
        if (!x) continue;
        const el = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        for (const [name, v] of Object.entries({ x: (EDGE + k * (WIDE - 2 * EDGE + WORDS.between) / 2) / size, y: at / size, 'font-size': WORDS.size / size, 'font-family': WORDS.font, fill: '#000' })) el.setAttribute(name, v);
        el.textContent = x;
        svg.append(el);
      }
    });
    left = put.rest;
    if (left.length) page();
  }
}

/** Puts the chords' shapes on some music that's drawn: row, as chords.js lays them, with its top left at x, y. */
export function putShapes(svg, { body, height, width }, x, y, size = 1) {
  const el = drawing(`0 0 ${width} ${height}`, body);
  for (const [k, v] of Object.entries({ x, y, width: width * size, height: height * size, fill: '#000', color: '#000' })) el.setAttribute(k, v);
  svg.append(el);
}

/* Who else is to be thanked at the top: { left, right: a line each }; who wrote the music is there too, and nothing of it when that's all. */
const thanks = (tune) => ({ left: tune.lyricist ? `Words by ${tune.lyricist}` : '', right: [tune.composer, tune.arranger && `Arr. ${tune.arranger}`].filter(Boolean) });
const FINE = { subtitle: 18, by: 15, line: 20, rights: 11.5 };       // as WIDE
/* Whose copyright it is, at the bottom of the first page. big: how big 1 is there. */
const rightsOf = (tune, big = 1) => (tune.rights ? [drawn('text', { x: WIDE / 2 / big, y: (TALL - EDGE / 2) / big, 'font-size': FINE.rights / big, 'font-family': PAPER, 'text-anchor': 'middle', fill: '#000' }, tune.rights)] : []);

/* How wide a QR code is on paper: 22 mm, or as many more as keep its squares big enough for a phone. */
const wideOf = (code) => (code ? Math.max(22, code.viewBox.baseVal.width * 0.35) * MM : 0);

/* Draws the tune's pages in host; the number of them. code: a QR code for the first one, at its top
   left. head: what's over the title: Name, with a line for it, or Answers. tempo: whether that's on it. */
async function fill(O, host, tune, size, code, head, tempo) {
  host.replaceChildren();
  const more = tune.subtitle || tune.lyricist || tune.arranger, wide = wideOf(code), unit = 10 * size, row = laid(tune, (WIDE - 2 * EDGE) / size);
  const osmd = new O.OpenSheetMusicDisplay(host, {
    autoResize: false, backend: 'svg', drawTitle: !!(tune.title || code || row || head || more), drawComposer: !!tune.composer && !more, drawSubtitle: false, drawLyricist: !!tune.part, drawCredits: false,
    drawPartNames: false, drawPartAbbreviations: false, followCursor: false, newSystemFromXML: true, drawMeasureNumbersOnlyAtSystemStart: true, drawMetronomeMarks: tempo,
  });
  osmd.setCustomPageFormat(215.9, TALL / MM);
  const r = osmd.EngravingRules;
  r.PageLeftMargin = r.PageRightMargin = r.PageTopMargin = r.PageBottomMargin = EDGE / unit;
  r.TitleTopDistance = (EDGE + (head ? HEAD : 0)) / unit;
  r.SheetAuthorHeight = 2.6;               // whose part it is
  r.TitleBottomDistance = tune.composer && !more ? -2 : 0;
  // The music starts under the code, and so does whose part it is.
  if (code) r.TitleBottomDistance = Math.max(r.TitleBottomDistance, (wide - EDGE) / unit - TITLE + GAP * (tune.part ? 2 : 1));
  r.MinimumDistanceBetweenSystems = 6;
  r.MinSkyBottomDistBetweenSystems = 3.5;
  // One without a title keeps their place at the top: the drawer would write a title of its own.
  const shown = tune.title || !(code || row || head || more) ? tune : { ...tune, title: '\u00a0' };
  // The last line is as wide as the rest when it's as long.
  const draw = () => drawLines(O, osmd, shown, perLine(tune), { zoom: size, before: (full) => { r.StretchLastSystemLine = full; } });
  await draw();
  // A long title is as big as fits, beside the code if there is one.
  const room = (WIDE - 2 * (EDGE + wide)) / unit, long = osmd.GraphicSheet.Title?.PositionAndShape.Size.width || 0;
  if (long > room) {
    r.SheetTitleHeight = TITLE * room / long;
    r.TitleBottomDistance += TITLE - r.SheetTitleHeight;
    await draw();
  }
  // What's under the title, when there's more than who it's by.
  const extra = [];
  let low = r.TitleTopDistance + r.SheetTitleHeight;
  if (more) {
    const { left, right } = thanks(tune), put = (x, y, text, big, anchor) => extra.push(drawn('text', { x: x / size, y: y / size, 'font-size': big / size, 'font-family': PAPER, 'text-anchor': anchor, fill: '#000' }, text));
    let y = low * unit;
    if (tune.subtitle) { y += 26; put(WIDE / 2, y, tune.subtitle, FINE.subtitle, 'middle'); }
    if (left) put(EDGE + (code ? wide + 12 : 0), y + FINE.line, left, FINE.by, 'start');
    right.forEach((text, k) => put(WIDE - EDGE, y + (k + 1) * FINE.line, text, FINE.by, 'end'));
    low = (y + Math.max(left ? 1 : 0, right.length) * FINE.line) / unit;
  }
  // The chords' shapes are under the title and the code, and push down the music, or who it's by or for when that's higher.
  if (row || more) {
    const { MusicPages: [{ MusicSystems: [music] }], Composer, Lyricist } = osmd.GraphicSheet, top = Math.min(...[music, Composer, Lyricist].filter(Boolean).map(({ PositionAndShape: p }) => p.AbsolutePosition.y + p.BorderTop));
    const y = Math.max(low + 1.5, code ? (EDGE + wide) / unit + 1 : 0);
    r.TitleBottomDistance += Math.max(0, y + (row ? row.height / 10 : 0) + 1 - top);
    await draw();
    if (row) putShapes(host.querySelector('svg'), row, EDGE / size, y * 10);
  }
  host.querySelector('svg').append(...extra, ...rightsOf(tune, size));
  if (code) {
    for (const [k, v] of Object.entries({ x: EDGE / size, y: EDGE / size, width: wide / size, height: wide / size })) code.setAttribute(k, v);
    host.querySelector('svg').append(code);
  }
  if (head) {
    const text = drawn('text', { x: EDGE / size, y: (EDGE + 12) / size, 'font-size': 17 / size, 'font-family': WORDS.font, fill: '#000' }, head);
    host.querySelector('svg').append(text, ...(head === 'Name' ? [drawn('path', { d: `M${(EDGE + 48) / size} ${(EDGE + 14) / size}h${260 / size}`, stroke: '#000', 'stroke-width': 1 / size })] : []));
  }
  if (tune.below) under(host, tune.below, size);
  return host.children.length;
}

/** Where pages are drawn: off to the side, and all there is on paper (editor.css). */
export function stage() {
  document.querySelector('.ns-print')?.remove();
  const host = h('div', { class: 'ns-print', 'aria-hidden': 'true' });
  host.style.width = `${WIDE}px`;
  document.body.append(host);
  return host;
}
/** Puts a tune's pages in host, the music so big (size), or as big as keeps them to the fewest. code: a
    QR code to put on the first (share.js); head: what's over the title; tempo: false when it doesn't say how fast it goes. */
export async function pages(host, tune, { size, code = null, head = '', tempo = true } = {}) {
  const O = await loadOSMD(), draw = (is) => fill(O, host, tune, is, code, head, tempo), most = await draw(size || SIZES[0]);
  if (size || most < 2) return;
  let best = SIZES[0], fewest = most;
  for (const is of SIZES.slice(1)) { const k = await draw(is); if (k < fewest) { best = is; fewest = k; } if (k === 1) break; }
  if (host.children.length !== fewest || best !== SIZES.at(-1)) await draw(best);
}

/* A song sheet's words, as WIDE, when it's as few pages as it can be; how big 1 is; and its title, who it's by, and the chords' shapes. */
const WORDY = { sizes: [26, 24, 22, 20.5, 19, 17.5, 16, 15], usual: 22, title: 32, by: 16, shapes: 0.85 };
const blankPage = () => drawing(`0 0 ${WIDE} ${TALL}`, '');
/* What's at the top of a tune's first page when there's no music on it: its title, who it's by, some words across from that (left), a QR code, and the chords'
   shapes. Returns { first: the page, top: how far down it the rest can start }. */
function headed(tune, { code, shapes = true, left = '' }) {
  const wide = measure(PAPER), room = WIDE - 2 * EDGE, first = blankPage();
  const text = (x, y, big, what, more) => first.append(drawn('text', { x, y, 'font-size': big, 'font-family': PAPER, fill: '#000', ...more }, what));
  let top = EDGE;
  if (tune.title) { text(WIDE / 2, top + 26, Math.min(WORDY.title, (room - 2 * wideOf(code)) / wide(tune.title)), tune.title, { 'text-anchor': 'middle' }); top += 42; }
  if (tune.subtitle) { text(WIDE / 2, top + 12, FINE.subtitle, tune.subtitle, { 'text-anchor': 'middle' }); top += 24; }
  const { left: by, right } = thanks(tune), lefts = [left, by].filter(Boolean), rows = Math.max(lefts.length, right.length);
  lefts.forEach((x, k) => text(EDGE + (code ? wideOf(code) + 12 : 0), top + 14 + k * FINE.line, WORDY.by, x));
  right.forEach((x, k) => text(WIDE - EDGE, top + 14 + k * FINE.line, WORDY.by, x, { 'text-anchor': 'end' }));
  if (rows) top += 6 + rows * FINE.line;
  first.append(...rightsOf(tune));
  if (code) {
    for (const [k, v] of Object.entries({ x: EDGE, y: EDGE, width: wideOf(code), height: wideOf(code) })) code.setAttribute(k, v);
    first.append(code);
    top = Math.max(top, EDGE + wideOf(code) + 8);
  }
  const row = shapes && laid(tune, room / WORDY.shapes);
  if (row) { putShapes(first, row, EDGE, top + 4, WORDY.shapes); top += row.height * WORDY.shapes + 12; }
  return { first, top };
}
/** Puts a tune's song sheet in host: size and code as pages() has them; chords: 'all' of them, the 'first' verse's, or 'none'. Each word
    has its place in the tune with it (data-of and data-row, song.js). */
export async function songPages(host, tune, { size, code = null, chords = 'all' } = {}) {
  const its = song(tune), wide = measure(PAPER), room = WIDE - 2 * EDGE;
  let { first, top } = headed(tune, { code, shapes: chords !== 'none' });
  host.replaceChildren();
  if (top > EDGE) top += 16;
  /* As few pages as it can be, and then as big as it can be without lines that go on to another; in one column, or two when that's shorter. */
  let best = null;
  for (const f of size ? [size * WORDY.usual] : WORDY.sizes) for (const cols of [1, 2]) {
    const set = setOut(its, wide, { chords, room: cols === 1 ? room / f : (room / f - BETWEEN) / 2, below: tune.below }), tall = (k) => (TALL - EDGE - (k ? EDGE : top)) / f;
    const even = cols === 2 && halves(set.parts, tall(0)), all = even ? [even] : flow(set.parts, cols, tall), cost = all.length + 1.5 * set.wrapped / set.parts.flatMap((p) => p.rows).length - 0.02 * f + 0.01 * cols;
    if (!best || cost < best.cost) best = { cost, set, f, cols, all };
  }
  const { set, f, cols, all } = best, by = (set.w + BETWEEN) * f, x = EDGE + Math.max(0, room - (cols - 1) * by - set.w * f) / 2;
  all.forEach((some, k) => {
    const svg = k ? blankPage() : first;
    svg.append(...written(some, { f, x, y: k ? EDGE : top, by, font: PAPER }).map((r) => r.el));
    host.append(h('div', {}, svg));
  });
}

/** Puts a chart of a tune's chords in host, a box for each measure: size and code as pages() has them; per: how many go in a row, if that isn't whatever's best; beats:
    with a stroke for every beat. */
export async function chartPages(host, tune, { size, code = null, per, beats } = {}) {
  const { first, top } = headed(tune, { code, left: `${tune.part ? `${tune.name}: ` : ''}${inShort(tune)}` });
  const { pages: all, draw } = onPages(tune, { room: WIDE - 2 * EDGE, tall: (k) => TALL - EDGE - (k ? EDGE : top + 8), size, per, beats });
  host.replaceChildren(...all.map((_, k) => {
    const svg = k ? blankPage() : first;
    svg.append(draw(k, EDGE, k ? EDGE : top + 8));
    return h('div', {}, svg);
  }));
}

/** What there is to fill in on a worksheet of a tune: { is: what it's called }. What hands and feet do has names too. */
export const blanks = (tune) => Object.fromEntries([...(keyless(tune) && staves(tune).some((s) => s.kit) ? [['abc', 'Names']] : []), ...Object.entries(NAMES).filter(([k]) => !keyless(tune) || !['abc', 'solfa'].includes(k)), ...(keyless(tune) ? [] : Object.entries(HOLES).map(([k, { name }]) => [k, name])), ['notes', 'Notes']]);
/** Puts a worksheet of a tune in host: with lines to write what its notes are called on, a recorder's holes to
    fill in, or its notes left out to be written from their names (is, one of blanks()). answers: with a
    page of those too, just like the first. */
export async function worksheet(host, tune, { is, answers, size }) {
  const sheet = toName(structuredClone(tune), is), top = staves(sheet).find((s) => !s.struck);
  delete sheet.colors;
  if (Object.hasOwn(HOLES, is)) { sheet.blank = 'holes'; setHoles(sheet, top.v, is); } else if (is === 'notes') { sheet.blank = 'notes'; sheet.names ||= keyless(tune) ? 'du' : 'abc'; } else { sheet.blank = 'names'; sheet.names = is; }
  await pages(host, sheet, { size, head: 'Name' });
  if (!answers) return;
  const made = [...host.children];
  await pages(host, { ...sheet, answers }, { size, head: 'Answers' });
  host.prepend(...made);
}
/** Opens the print window on what's there. A PDF is called what it's named. */
export function print(name) {
  const was = document.title;
  document.title = name;
  addEventListener('afterprint', () => { document.title = was; }, { once: true });
  window.print();
}
