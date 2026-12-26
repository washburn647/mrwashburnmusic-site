/* A tune's chords as a chart: a box for each measure (chart.js), four to a row, with what each part's called beside its first. It's set out
   here and drawn: on pages (print.js), or on the screen, where it knows where each box is, as draw.js does of the music. */
import { chartOf } from './chart.js';
import { endingText, timesText } from './form.js';
import { inShort } from './staves.js';
import { PAPER, SCREEN, measure } from './songsheet.js';
import { SIGN, drawn, svg } from './parts.js';

/* How tall a box is, how far down it its chord stands, how much of it is beside that, and what's between two parts; how big a part's name is, the chord of a
   pickup, and what's in a corner: all next to how big a chord is, which is 1. */
const TALL = 2.1, BASE = 1.4, SIDE = 0.24, GAP = 0.7, NAME = 0.74, LEAD = 0.6, SMALL = 0.42;
const WIDEST = 7, MOST = 0.24;             // how wide a box is next to that, if what's in it doesn't need more; and how much of the room the names can take
const LEAST = 0.62;                        // how small a long chord is next to the others, at least, when that can be
const DOTS = 0.5, STROKE = 0.45;           // what a repeat sign takes of its box, and the stroke for a beat

/* ---- In rows ---- */

/** The boxes in rows: [{ list: [which they are], cols (how many there's room for), at (where the first of them is), gap (a part begins with it) }]. A part begins a
    row, and so does a line he started, if it's in the middle of one. One box that's left over goes on the row before; and a later ending is under the first. */
export function rowsOf(boxes, per = 4) {
  const rows = [], parts = [];
  boxes.forEach((b, k) => {
    const was = boxes[k - 1], fresh = !was || b.part || b.rs || b.sign === 'coda' || was.dbl || ((was.re || was.end) && !b.end);
    if (fresh) parts.push([[k]]);
    else if ((was.end && b.end !== was.end) || (b.nl && parts.at(-1).at(-1).length % Math.min(4, per))) parts.at(-1).push([k]);
    else parts.at(-1).at(-1).push(k);
  });
  for (const part of parts) {
    let first = null;                      // where its first ending begins: { row, at }
    part.forEach((some, n) => {
      const last = rows.at(-1), later = first && boxes[some[0]].end, gap = !n;
      if (later && last.at + last.list.length + some.length <= last.cols) { last.list.push(...some); return; }
      const cols = later ? first.row.cols : per;
      let at = later ? Math.max(0, Math.min(first.at, cols - some.length)) : 0;
      for (let k = 0; k < some.length; at = 0) {
        const left = some.length - k, many = !later && per > 2 && left === per + 1 ? left : Math.min(left, cols - at), row = { list: some.slice(k, k + many), cols: Math.max(cols, many), at, gap: gap && !k };
        rows.push(row);
        k += many;
        const x = row.list.findIndex((j) => boxes[j].end);
        if (!first && x >= 0) first = { row, at: at + x };
      }
    });
  }
  return rows;
}

/* ---- How big ---- */

/* What there is to read in a box: each of its chords, and a stroke for every other beat if it has those: [{ c, t, to (its time), need (how wide it is, next to how big a chord is) }]. */
function inside(b, beats, wide) {
  const all = beats ? strokes(b) : b.all.map((c) => ({ c, t: c.t, to: c.t + c.len }));
  return all.map((x) => ({ ...x, need: x.c ? wide(x.c.says, true) + 2 * SIDE : STROKE }));
}
function strokes(b) {
  const out = [], times = new Set(Array.from({ length: Math.ceil(b.size / b.beat) }, (_, k) => k * b.beat));
  for (const c of b.all) times.add(c.t);
  const list = [...times].sort((x, y) => x - y);
  list.forEach((t, k) => { const c = b.all.find((x) => x.t === t); if (c || b.all.some((x) => x.t < t)) out.push({ c, t, to: list[k + 1] ?? b.size }); });
  return out;
}
const dots = (b) => [b.rs ? DOTS : 0, b.re ? DOTS : 0], sum = (list) => list.reduce((x, y) => x + y, 0);
/* Where all of that goes in a box w wide, next to how big a chord is: each where its time is, if they fit there; or else the long ones have what they need and the others share the
   rest of it; or else they're all smaller. { size: how big they are, all: [{ x, x2 (its room), mid (the middle of it) }] } */
function placed(b, all, w) {
  const [left, right] = dots(b), room = w - left - right, need = sum(all.map((x) => x.need)), size = Math.min(1, room / need);
  const by = all.map(({ t, to, need }) => { const x = (w * t) / b.size, x2 = (w * to) / b.size, from = Math.max(x, left), end = Math.min(x2, w - right); return { x, x2, ok: end - from >= need, mid: Math.max(from + need / 2, Math.min(end - need / 2, (x + x2) / 2)) }; });
  if (by.every((x) => x.ok)) return { size, all: by };
  const has = all.map((x) => (size < 1 ? x.need * size : 0));
  for (let more = size === 1; more;) {
    more = false;
    const rest = all.filter((_, k) => !has[k]), each = (room - sum(has)) / sum(rest.map((x) => x.to - x.t));
    all.forEach((x, k) => { if (!has[k] && (x.to - x.t) * each < x.need) { has[k] = x.need; more = true; } });
    if (!more) all.forEach((x, k) => { has[k] ||= (x.to - x.t) * each; });
  }
  let x = left;
  return { size, all: has.map((its, k) => { const from = x; x += its; return { x: k ? from : 0, x2: k < all.length - 1 ? x : w, mid: from + its / 2 }; }) };
}
/* How wide each box on a chart would have to be for what's in it, next to how big a chord is. */
const needed = ({ boxes, rows, per, beats }, wide) => rows.flatMap((r) => r.list.map((k) => ((sum(inside(boxes[k], beats, wide).map((x) => x.need)) + sum(dots(boxes[k]))) * r.cols) / per));
/** Where everything on a chart goes with chords this big (f): { f, x (where the boxes begin, after the parts' names), box (how wide one is), w, tall, name (how big those are) }. */
function setOut(chart, wide, f, room) {
  const { boxes, rows, per } = chart;
  const names = boxes.filter((b) => b.part).map((b) => wide(b.part, true)), leads = boxes.filter((b) => b.lead).map((b) => LEAD * wide(b.lead, true) + 0.3);
  const lead = Math.max(0, ...leads) * f, name = names.length ? Math.min(NAME * f, (MOST * room - lead) / Math.max(...names)) : 0, x = (names.length ? Math.max(...names) * name + 0.55 * f : 0) + lead;
  const box = Math.min((room - x) / per, Math.max(WIDEST, ...needed(chart, wide)) * f);
  return { f, x, box, name, w: x + per * box, tall: rows.reduce((y, r, k) => y + (r.gap && k ? GAP : 0) + TALL, 0) * f };
}
/* How big what's in each box that it doesn't fit in is next to the others, when they're f. */
const tight = (chart, wide, f, room, all = needed(chart, wide)) => { const { box } = setOut(chart, wide, f, room); return all.map((x) => box / (f * x)).filter((x) => x < 1); };
/** How big its chords can be in so much room, up to most: as big as nearly all of them fit in at. The others are smaller, and it gives way to those some. */
function fitting(chart, wide, room, most) {
  const all = needed(chart, wide);
  let f = most;
  while (f > 9 && tight(chart, wide, f, room, all).length > Math.max(1, all.length / 12)) f *= 0.97;
  for (const least = 0.8 * f; f > least && tight(chart, wide, f, room, all).some((x) => x < LEAST);) f *= 0.97;
  return f;
}
/** A tune's chart, in rows of so many; beats: with a stroke for each one there's no chord on. */
export function charted(tune, { per = perRow(tune), beats = false } = {}) {
  const boxes = chartOf(tune);
  return { boxes, rows: rowsOf(boxes, per), per, beats };
}
/** How many boxes are in a row, unless someone says: four, or what the lines of the music have when that's what its phrases are. */
export const perRow = (tune) => ([3, 5, 6].includes(tune.per) ? tune.per : 4);

/* ---- Drawing it ---- */

/** Draws some rows of a chart, from x, y: at is setOut()'s; look: { font, bold, line (the color of its lines), soft (and of what's between two chords), thin, least (how small what's in a corner is, at least) }. Returns
    { el, rows: [{ top, bottom }], boxes: Map(which, { x, x2, top, bottom, all: [{ t, x, x2 }] }) }. */
function written(chart, some, at, { x, y, look, wide }) {
  const { f, box, name } = at, el = drawn('g', {}), places = new Map(), rows = [];
  const put = (tag, has, ...kids) => { const one = drawn(tag, has, ...kids); el.append(one); return one; };
  const text = (tx, ty, size, what, more) => put('text', { x: tx, y: ty, 'font-size': size, 'font-family': look.font, fill: '#000', ...more }, what);
  const line = (x1, y1, x2, y2, wide = look.thin, color = look.line) => put('path', { d: `M${x1} ${y1}L${x2} ${y2}`, stroke: color, 'stroke-width': wide, fill: 'none' });
  const small = Math.max(SMALL * f, Math.min(0.6 * f, look.least));
  let top = y;
  some.forEach((r, n) => {
    if (r.gap && n) top += GAP * f;
    const low = top + TALL * f, w = (box * chart.per) / r.cols, from = x + at.x + r.at * w;
    rows.push({ top, bottom: low });
    for (const yy of [top, low]) line(from - look.thin / 2, yy, from + r.list.length * w + look.thin / 2, yy);
    r.list.forEach((k, j) => {
      const b = chart.boxes[k], x1 = from + j * w, x2 = x1 + w, next = chart.boxes[k + 1], was = chart.boxes[k - 1], all = [];
      if (!j) line(x1, top, x1, low);
      line(x2, top, x2, low);
      if (!j && b.part) text(x, top + (BASE - 0.02) * f, name, b.part, { 'font-weight': look.bold, class: 'name' });
      if (b.lead) text(x1 - 0.3 * f, top + BASE * f, LEAD * f, b.lead, { 'font-weight': look.bold, 'text-anchor': 'end', class: 'chord' });
      /* Repeats, and where it ends. */
      const bar = (bx, by) => {
        put('rect', { x: by > 0 ? bx - look.thin / 2 : bx - 0.12 * f + look.thin / 2, y: top - look.thin / 2, width: 0.12 * f, height: low - top + look.thin, fill: '#000' });
        line(bx + by * 0.22 * f, top, bx + by * 0.22 * f, low, look.thin, '#000');
      };
      const two = (dx) => { for (const dy of [0.82, 1.28]) put('circle', { cx: dx, cy: top + dy * f, r: 0.075 * f, fill: '#000' }); };
      if (b.rs) { bar(x1, 1); two(x1 + 0.38 * f); }
      if (b.re) { bar(x2, -1); two(x2 - 0.38 * f); } else if (!next) bar(x2, -1); else if (b.dbl) line(x2 - 0.14 * f, top, x2 - 0.14 * f, low);
      if (b.end) line(x1, top, x2, top, Math.max(2.5 * look.thin, 0.07 * f), '#000');
      /* What's in its top left corner, one after another. */
      let on = x1 + (b.rs ? 0.5 : 0.18) * f;
      const corner = (what) => { text(on, top + 0.5 * f, small, what, { 'font-weight': look.bold }); on += small * wide(what, true) + 0.2 * f; };
      if (b.end && (!was || b.end !== was.end)) corner(endingText(b.end));
      if (b.sign) { const mark = svg('4 0 24 24', SIGN[b.sign]); for (const [key, v] of Object.entries({ x: on, y: top + 0.08 * f, width: 0.6 * f, height: 0.6 * f, color: '#000', fill: '#000' })) mark.setAttribute(key, v); el.append(mark); on += 0.72 * f; }
      if (b.time) corner(b.time);
      if (b.key) corner(b.key);
      const end = x2 - (b.re || !next ? 0.36 : 0.18) * f;
      if (b.times) text(end, top + 0.5 * f, small, timesText(b.times), { 'font-weight': look.bold, 'text-anchor': 'end' });
      if (b.jump) text(end, low - 0.16 * f, Math.min(small, (w - 0.5 * f) / wide(b.jump, true)), b.jump, { 'font-weight': look.bold, 'font-style': 'italic', 'text-anchor': 'end' });
      /* Its chords, a line between two of them, and the strokes. */
      const its = inside(b, chart.beats, wide), { size, all: where } = placed(b, its, w / f);
      its.forEach(({ c, t }, i) => {
        const from = x1 + where[i].x * f, mid = x1 + where[i].mid * f;
        if (!c) { line(mid - 0.09 * f, top + (BASE + 0.02) * f, mid + 0.13 * f, top + (BASE - 0.56) * f, Math.max(1.6 * look.thin, 0.055 * f), look.soft); return; }
        if (all.length) { all.at(-1).x2 = from; line(from, top + 0.12 * f, from, low - 0.12 * f, look.thin, look.soft); }
        all.push({ t, x: all.length ? from : x1, x2 });
        // Smaller ones stand in the middle of the box, too.
        text(mid, top + (BASE - 0.34 * (1 - size)) * f, size * f, c.says, { 'font-weight': look.bold, 'text-anchor': 'middle', class: 'chord' });
      });
      places.set(k, { x: x1, x2, top, bottom: low, all });
    });
    top = low;
  });
  return { el, rows, boxes: places, bottom: top };
}

/* ---- On pages ---- */

const INK = { font: PAPER, bold: 700, line: '#000', soft: '#777', thin: 0.9, least: 8 };
/* How big its chords are on paper, at most, usually, and at least before it goes on to another page. */
const ON_PAPER = { most: 50, usual: 30, least: 17 };
/** Lays a chart out on pages: room: how wide they are; tall(k): how much there is down the k'th; size: how big, or as big as goes on the fewest. per: how many boxes
    are in a row, or whatever's biggest. Returns { pages: [some rows, …], draw(k, x, y): the k'th of them, drawn }. */
export function onPages(tune, { room, tall, size, per, beats }) {
  const wide = measure(PAPER), usual = perRow(tune), ways = (per ? [per] : usual === 4 ? [4, 8] : [usual]).map((n) => {
    const chart = charted(tune, { per: n, beats }), most = fitting(chart, wide, room, size ? size * ON_PAPER.usual : ON_PAPER.most), all = setOut(chart, wide, 1, room).tall;
    // The names beside it, and so its rows, change a little with how big it is.
    return { chart, f: size ? most : Math.min(most, tall(0) / all) };
  });
  // Twice as many in a row have to be a good deal bigger, or else keep it to a page.
  let best = ways[0];
  if (ways[1] && (size ? false : best.f < ON_PAPER.least && ways[1].f > 1.2 * best.f)) [, best] = ways;
  if (!size && best.f < ON_PAPER.least) best = { ...ways[0], f: Math.min(fitting(ways[0].chart, wide, room, ON_PAPER.most), 1.3 * ON_PAPER.least) };
  const { chart, f } = best, at = setOut(chart, wide, f, room), pages = [[]], high = (some) => some.reduce((y, r, k) => y + (r.gap && k ? GAP : 0) + TALL, 0) * f;
  // A part stays on one page, if there's one it fits on.
  const parts = [];
  for (const r of chart.rows) if (r.gap || !parts.length) parts.push([r]); else parts.at(-1).push(r);
  const next = () => pages.push([]), fits = (some) => high([...pages.at(-1), ...some]) <= tall(pages.length - 1) + 0.5;
  for (const part of parts) {
    if (!fits(part) && pages.at(-1).length && high(part) <= tall(pages.length)) next();
    for (const r of part) { if (!fits([r]) && pages.at(-1).length) next(); pages.at(-1).push(r); }
  }
  return { pages, draw: (k, x, y) => written(chart, pages[k], at, { x: x + Math.max(0, room - at.w) / 2, y, look: INK, wide }).el };
}

/* ---- On the screen ---- */

const USUAL = 30, READ = 10;               // how big the chords are at 1, as the music's size has it; and how small one can be and still be read
const GLASS = { font: SCREEN, bold: 600, line: '#B9AB97', soft: '#D8CDBC', thin: 1.5, least: 11 }, ABOVE = 34;       // and how much is over the boxes, where the key is
/** What a chart's on, on the screen, in host. It answers what draw.js's sheet() does about the music, with a box (k) for a measure. */
export async function gridOn(host) {
  // They're measured in the font they'll be in.
  await Promise.all([400, 600].map((w) => document.fonts?.load(`${w} 20px Fredoka`))).catch(() => { /* it's another one, then */ });
  const wide = measure(SCREEN);
  let chart = null, boxes = [], rows = [], f = USUAL, where = new Map();

  /** size: how big; per and beats: as charted() has them. */
  function draw(tune, size = 1, how = {}) {
    const room = host.clientWidth - 24, tried = (per) => { chart = charted(tune, { ...how, per }); f = fitting(chart, wide, room, USUAL * size); return Math.min(f, ...tight(chart, wide, f, room).map((x) => x * f)); };
    // Two to a row on a phone, if there's one that's too long to read with four, or they're to be bigger than four go.
    const small = tried(how.per);
    if (!how.per && (small < READ || (size > 1.2 && f < 0.8 * USUAL * size))) tried(2);
    const at = setOut(chart, wide, f, room), x = 12 + Math.max(0, room - at.w) / 2, its = written(chart, chart.rows, at, { x, y: ABOVE, look: GLASS, wide }), low = its.bottom + 12;
    const key = drawn('text', { x: x + at.x, y: ABOVE - 12, 'font-size': 17, 'font-family': SCREEN, fill: '#6B5B4B' }, inShort(tune));
    host.replaceChildren(drawn('svg', { width: host.clientWidth, height: low, viewBox: `0 0 ${host.clientWidth} ${low}`, role: 'img', 'aria-label': `${inShort(tune)}: ${chart.boxes.map((b) => `${b.part ? `${b.part}: ` : ''}${b.all.map((c) => c.says).join(' ') || '–'}`).join(', ')}` }, key, its.el));
    boxes = chart.boxes.map((_, k) => its.boxes.get(k));
    rows = chart.rows.map((r, k) => ({ from: r.list[0], to: r.list.at(-1), gap: r.gap, ...its.rows[k] }));
    where = new Map(chart.boxes.flatMap((b, k) => b.on.map(({ m, t }) => [m, { k, t }])));
  }

  /* Where a time in a measure is, for what lights it as it plays: the chord it's on. Nothing in a pickup. */
  function moment(tune, { m, at = 0 }) {
    const it = where.get(m);
    if (!it) return null;
    const { x, x2, top, bottom, all } = boxes[it.k], on = all.findLast((c) => c.t <= it.t + at + 0.01) || { x, x2 };
    return { x: on.x + 0.14 * f, x2: on.x2 - 0.14 * f, top, bottom, sp: f, line: { top, bottom } };
  }
  /* The box nearest to a point, k, and w, which is the same here; and the measure it's for. */
  function hit(x, y) {
    if (!boxes.length) return null;
    const far = (b) => Math.max(b.top - y, y - b.bottom, 0) + Math.max(b.x - x, x - b.x2, 0), k = boxes.reduce((a, b, j) => (far(b) < far(boxes[a]) ? j : a), 0);
    return far(boxes[k]) > 60 ? null : { k, w: k, m: chart.boxes[k].from };
  }
  /* Round the boxes from a to b, one for each row they're in: [{ x, x2, top, bottom }]. */
  const around = (a, b) => rows.filter((r) => r.to >= a && r.from <= b).map(({ from, to, top, bottom }) => ({ x: boxes[Math.max(a, from)].x, x2: boxes[Math.min(b, to)].x2, top, bottom }));
  /* All of them, as sheet() has the music's lines. */
  const systems = () => rows.map(({ from, to, top, bottom }) => ({ from, to, top, bottom }));
  return {
    draw, moment, hit, around, systems,
    /* The measures that some boxes are for, first and last. */
    stretch: (a, b) => [chart.boxes[a].from, chart.boxes[b].to],
    boxAt: (m) => where.get(m)?.k,
    /* Where each of them is, less its lines. */
    get tiles() { return boxes.map(({ x, x2, top, bottom }) => ({ x: x + 0.1 * f, x2: x2 - 0.1 * f, top: top + 0.1 * f, bottom: bottom - 0.1 * f })); },
    get many() { return boxes.length; },
    /* What stays together on a page of a big screen with so much room: a part, or a row of one that's longer. */
    whole(room) {
      const parts = [];
      for (const r of rows) if (r.gap || !parts.length) parts.push([r]); else parts.at(-1).push(r);
      return parts.flatMap((all) => (all.at(-1).bottom - all[0].top <= room ? [{ from: all[0].from, to: all.at(-1).to, top: all[0].top, bottom: all.at(-1).bottom }] : all));
    },
  };
}
/** How big a chart is best on a big screen with so much room, never with its chords smaller than least (in pixels) if that can be: { size, per }, all of it at once, or else
    as many whole rows as there's room for. */
export function biggest(tune, { width, height, least, beats }) {
  const wide = measure(SCREEN), usual = perRow(tune), room = height - ABOVE - 12, ways = (usual === 4 ? [4, 8] : [usual]).map((per) => {
    const chart = charted(tune, { per, beats }), most = fitting(chart, wide, width, 0.14 * height);
    return { per, most, f: Math.min(most, room / setOut(chart, wide, 1, width).tall) };
  });
  const [four, eight] = ways, one = eight && eight.f > 1.25 * four.f ? eight : four;
  if (one.f >= least) return { size: one.f / USUAL, per: one.per };
  // Four rows at a time, or as many as there's room for.
  return { size: Math.min(four.most, Math.max(least, room / (4 * TALL + GAP))) / USUAL, per: four.per };
}
