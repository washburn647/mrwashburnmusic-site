/* A song sheet: a tune's words, a line at a time (song.js), with each chord over the syllable it comes on. It's set out
   here, all measured in how big the words are (1 is their size), and drawn: on pages (print.js), or on the screen, where it
   knows where each word is, as draw.js does of the music. */
import { cap } from './tune.js';
import { song } from './song.js';
import { shown } from './arrange.js';
import { h, drawn } from './parts.js';

/* How big a chord and what a part's called are; how far the words are under the top of their line, with chords and without, and
   how tall that is; and what's between two parts, two columns, and a word and the line it goes on to. */
const CHORD = 0.84, NAME = 0.82, WITH = { base: 1.86, tall: 2.2 }, WITHOUT = { base: 0.92, tall: 1.26 }, NAMED = 1.22, GAP = 0.72, BETWEEN = 2.6, INDENT = 1.5;
export const PAPER = '"Times New Roman", Times, serif', SCREEN = '"Fredoka", ui-rounded, system-ui, sans-serif';

/* How wide something is in a font, in its own size: each is measured once. */
const known = new Map(), pen = () => (pen.is ||= h('canvas').getContext('2d'));
export function measure(font) {
  if (!known.has(font)) known.set(font, new Map());
  const all = known.get(font);
  return (text, bold = false) => {
    const key = `${bold ? 'b' : ''}${text}`;
    if (!all.has(key)) { pen().font = `${bold ? 'bold ' : ''}100px ${font}`; all.set(key, pen().measureText(text).width / 100); }
    return all.get(key);
  };
}

/* ---- A line ---- */

/* Some syllables from their left side: { w (how wide they are), said: [{ b, x, x2, text }], chords: [{ x, text }], joins: [x, …] (where there's a hyphen in a
   gap) }. A chord never runs into the one before: what's under it is moved over, too. */
function across(bits, wide, chords) {
  const said = [], over = [], joins = [];
  let x = 0, past = -1, run = '', at = 0;          // past: where the last chord ends; run: what there is of the word already, from at
  bits.forEach((b, k) => {
    if (k && !bits[k - 1].on) { x += wide(' '); run = ''; }
    if (!b.t && !chords) return;
    if (chords && b.chord) {
      const text = shown(b.chord), to = Math.max(x + (b.t ? 0 : 0.3), past + 0.3);
      // In the middle of a word there's room for a hyphen, or it would look like two.
      if (over.length && to > x) { x = k && bits[k - 1].on ? Math.max(to, x + 0.55) : to; run = ''; }
      over.push({ x, text });
      past = x + CHORD * wide(text, true);
    }
    if (!b.t) { x = Math.max(x, past + 0.15); run = ''; return; }
    const text = b.t + (b.hyphen ? '-' : '');
    if (!run) at = x;
    said.push({ b, x: at + wide(run), x2: at + wide(run + text), text });
    run += text;
    x = said.at(-1).x2;
  });
  said.forEach((s, k) => { const to = said[k + 1]; if (s.b.on && to && to.x - s.x2 > 0.35 && !s.text.endsWith('-')) joins.push((s.x2 + to.x) / 2); });
  return { w: Math.max(x, past), said, chords: over, joins };
}

/* A line that's too wide for the room there is, in as few as it takes: as even as they can be, and after a comma if there's one near. */
function wrapped(bits, wide, chords, room) {
  const one = across(bits, wide, chords);
  if (one.w <= room + 0.01) return [one];
  const starts = bits.flatMap((b, k) => (!k || !bits[k - 1].on ? [k] : [])), n = starts.length, cost = [0], from = [];
  const cut = (i, j) => across(bits.slice(starts[i], starts[j] ?? bits.length), wide, chords), fits = Math.max(1, one.w / room);
  for (let j = 1; j <= n; j++) {
    cost[j] = Infinity;
    for (let i = j - 1; i >= 0; i--) {
      const part = cut(i, j), most = room - (i ? INDENT : 0);
      if (part.w > most && i < j - 1) break;
      const c = cost[i] + 1 + ((most - part.w) / most) ** 2 * (j < n || fits < 2 ? 1 : 0.3) + (part.w > most ? 4 : 0) - (j < n && /[,.;:!?]$/.test(part.said.at(-1)?.text || '') ? 0.25 : 0);
      if (c < cost[j]) { cost[j] = c; from[j] = i; }
    }
  }
  const out = [];
  for (let j = n; j; j = from[j]) out.unshift(cut(from[j], j));
  return out;
}

/* ---- A song ---- */

/* On paper, what comes again isn't written again: a part in the same words and chords as one with its name is only named, and one that's sung
   again straight away says how many times. */
function shorter(parts, chords) {
  const key = (p) => p.lines.map((l) => l.map((b) => `${chords && b.chord ? `[${b.chord}]` : ''}${b.t}${b.on ? '' : ' '}`).join('')).join('\n').toLowerCase().replace(/[^\p{L}\p{N}[\]#/ \n]/gu, ''), out = [];
  /* The parts that go together under one name: it, and those after it that have none. */
  const groups = [];
  for (const p of parts) if (p.name || !groups.length || !groups.at(-1).name || p.verse || p.chorus !== groups.at(-1).chorus) groups.push({ name: p.name, chorus: p.chorus, list: [p] }); else groups.at(-1).list.push(p);
  const seen = new Set();
  for (const { name, list } of groups) {
    const keys = list.map(key), is = `${name}\n${keys.join('\n\n')}`;
    if (name && seen.has(is)) { out.push({ ...list[0], lines: [], times: 1 }); continue; }
    seen.add(is);
    list.forEach((p, k) => { if (k && keys[k] === keys[k - 1]) out.at(-1).times++; else out.push({ ...p, times: 1 }); });
  }
  return out;
}

/** Sets a song out in one column. as: { chords: 'all' of them, 'first' (only those of the first time anything's sung), or 'none'; room: how wide it
    can be; whole: with all that's sung again (on the screen); below: words that are under the music }. Returns { w, left (where the words begin,
    after the verses' numbers), parts: [{ tall, rows: [{ y (its top), tall, base (where its words stand), x, end (where they stop), number, name, times (how many it's sung), …across() }] }], wrapped: how
    many lines had to go on to another }. */
export function setOut({ parts }, wide, { chords = 'all', room = Infinity, whole = false, below = '' } = {}) {
  const numbered = parts.some((p) => p.verse), left = numbered ? Math.max(1.3, ...parts.map((p) => (p.verse ? wide(`${p.verse}.`) + 0.5 : 0))) : 0, sung = new Set();
  let w = 0, over = 0;
  /* One more row; and once they're all there, the part they are. */
  function row(rows, more, { tall, base }) {
    const r = { y: rows.length ? rows.at(-1).y + rows.at(-1).tall : 0, tall, base, x: left, w: 0, said: [], chords: [], joins: [], ...more };
    r.end = r.x + (r.name ? NAME * wide(r.name, true) : r.w);
    w = Math.max(w, r.end + (r.times ? 0.7 + wide(r.times) : 0));
    rows.push(r);
  }
  const done = (rows) => ({ rows, tall: rows.at(-1).y + rows.at(-1).tall });
  const out = (whole ? parts : shorter(parts, chords !== 'none')).map((p) => {
    const rows = [], times = p.times > 1 ? `${p.times}×` : '';
    if (p.name) row(rows, { name: p.name, times: p.lines.length ? '' : times }, { tall: NAMED, base: 0.9 });
    p.lines.forEach((bits, k) => {
      const has = chords === 'all' || (chords === 'first' && !bits.some((b) => sung.has(b.of))), list = wrapped(bits, wide, has, room - left);
      over += list.length > 1;
      list.forEach((x, j) => row(rows, { ...x, x: left + (j ? INDENT : 0), number: !k && !j && p.verse ? p.verse : 0, times: k === p.lines.length - 1 && j === list.length - 1 ? times : '' }, x.chords.length ? WITH : WITHOUT));
    });
    for (const b of p.lines.flat()) sung.add(b.of);
    return done(rows);
  });
  for (const verse of below.trim() ? below.trim().split(/\n\s*\n/) : []) {
    const rows = [];
    for (const text of verse.split('\n')) {
      const list = wrapped(text.trim().split(/\s+/).map((t) => ({ t })), wide, false, room - left);
      over += list.length > 1;
      list.forEach((x, j) => row(rows, { ...x, x: left + (j ? INDENT : 0) }, WITHOUT));
    }
    out.push(done(rows));
  }
  return { w, left, parts: out, wrapped: over };
}

/** Puts what's set out in columns on pages: tall(k) is the room there is down the k'th page. A part stays in one piece, unless it's longer than a
    whole column. Returns [[[{ part, from, to (its rows), y }, …] for each column] for each page]. */
export function flow(parts, cols, tall) {
  const pages = [];
  let page = null, col = null, y = 0;
  const next = () => { if (!page || page.length === cols) { page = []; pages.push(page); } col = []; page.push(col); y = 0; };
  next();
  parts.forEach((part) => {
    let from = 0;
    while (from < part.rows.length) {
      const top = part.rows[from].y, room = tall(pages.length - 1) - (col.length ? y + GAP : 0), rest = part.tall - top;
      let to = part.rows.length;
      if (rest > room) {
        // On to the next column, if it's whole there; else as much of it as goes here, and never what it's called without its words, or only one line of it.
        const after = page.length < cols ? pages.length - 1 : pages.length;
        if (col.length && rest <= tall(after)) { next(); continue; }
        to = part.rows.findLastIndex((r) => r.y + r.tall - top <= room) + 1;
        if (to > 0 && part.rows.length - to === 1) to--;
        if (to - from < 2 + (part.rows[from].name ? 1 : 0)) { if (col.length) { next(); continue; } to = Math.max(from + 1, to); }
      }
      if (col.length) y += GAP;
      col.push({ part, from, to, y });
      y += part.rows[to - 1].y + part.rows[to - 1].tall - top;
      from = to;
      if (from < part.rows.length) next();
    }
  });
  return pages;
}
/* How tall a column is. */
const deep = (col) => Math.max(0, ...col.map(({ part, from, to, y }) => y + part.rows[to - 1].y + part.rows[to - 1].tall - part.rows[from].y));

/** Two columns about as long as each other, if they fit in so much room: as flow() has a page, or null. */
export function halves(parts, room) {
  let best = null;
  for (let k = 1; k < parts.length; k++) {
    const page = [parts.slice(0, k), parts.slice(k)].map((list) => flow(list, 1, () => Infinity)[0][0]), most = Math.max(...page.map(deep));
    // The first is the longer one, if there's nothing in it.
    if (most <= room && (!best || most < best.most - 0.01)) best = { most, page };
  }
  return best?.page || null;
}

/* ---- Drawing it ---- */

/** Draws a page of it: cols as flow() has them, f: how many pixels 1 is, at x, y, the second column by further on. Returns its rows, and where
    each landed (as pixels): [{ el, row, part, x, y, y2 }]. */
export function written(cols, { f, x, y, by = 0, font, bold = 700 }) {
  const rows = [];
  const text = (at, base, size, what, more) => rows.at(-1).el.append(drawn('text', { x: at, y: base, 'font-size': size, 'font-family': font, fill: '#000', ...more }, what));
  cols.forEach((col, c) => col.forEach(({ part, from, to, y: top }) => part.rows.slice(from, to).forEach((row) => {
    const at = x + c * by + row.x * f, up = y + (top + row.y - part.rows[from].y) * f, base = up + row.base * f;
    rows.push({ el: drawn('g', {}), row, part, x: at, y: up, y2: up + row.tall * f });
    if (row.number) text(x + c * by, base, f, `${row.number}.`, { class: 'number' });
    if (row.name) text(at, base, NAME * f, row.name, { 'font-weight': bold, 'font-style': font === PAPER ? 'italic' : 'normal', class: 'name' });
    for (const { x: over, text: chord } of row.chords) text(at + over * f, base - f, CHORD * f, chord, { 'font-weight': bold, class: 'chord' });
    // A word's drawn whole when it is, so that it's read and copied as one.
    for (let k = 0; k < row.said.length;) {
      const s = row.said[k];
      let j = k + 1;
      while (row.said[j - 1].b.on && row.said[j] && Math.abs(row.said[j].x - row.said[j - 1].x2) < 0.01) j++;
      text(at + s.x * f, base, f, row.said.slice(k, j).map((q) => q.text).join(''), { 'data-of': s.b.of, 'data-row': s.b.row });
      k = j;
    }
    for (const joint of row.joins) text(at + joint * f, base, f, '-', { 'text-anchor': 'middle' });
    if (row.times) text(x + c * by + (row.end + 0.7) * f, base, f, row.times, { class: 'times' });
  })));
  return rows;
}
export { song, BETWEEN };

/* ---- On the screen ---- */

const USUAL = 22;                          // how big the words are at 1, as the music's size has it
const on = (tune, chords) => ({ chords: chords ? 'all' : 'none', whole: true, below: tune.below });
/** What the words are on, on the screen: a song sheet in host, all of it as it's sung, and what's under the music, that knows where each word
    is. It answers what draw.js's sheet() does about the music. */
export async function songOn(host) {
  // They're measured in the font they'll be in.
  await Promise.all([400, 600].map((w) => document.fonts?.load(`${w} 20px Fredoka`))).catch(() => { /* it's another one, then */ });
  const wide = measure(SCREEN);
  let rows = [], sung = [], tiles = [], parts = [], begins = [0];      // each line there is; each syllable that's sung: { b, x, x2, k (its line), w (its word) }; where each word is; each verse or chorus: { top, bottom, from, to (its lines) }; and when each measure begins, and the last one ends

  /** its: what song() found; size: how big; chords: with them; cols: in one column, or two that are about as long. */
  function draw(its, size = 1, { chords = true, cols = 1 } = {}) {
    const room = host.clientWidth - 24, set = (f) => setOut(its, wide, { ...on(its.tune, chords), room: (room / f - (cols - 1) * BETWEEN) / cols });
    let f = USUAL * size, all = set(f);
    // On a phone they're smaller, if that saves a line from going on to another.
    if (all.wrapped && room < 560) { const fits = room / set(1e-3).w; f *= fits > 0.7 * f ? fits / f : 0.85; all = set(f); }
    const page = (cols > 1 && halves(all.parts, Infinity)) || flow(all.parts, 1, () => Infinity)[0], by = (all.w + BETWEEN) * f, x = 12 + Math.max(0, room - (page.length - 1) * by - all.w * f) / 2;
    const at = written(page, { f, x, y: 8, by, font: SCREEN, bold: 600 }), low = Math.max(...at.map((r) => r.y2)) + 8, says = (list) => list.map((l) => l.map((b) => b.t + (b.on ? '' : ' ')).join('').trim()).join('\n');
    host.replaceChildren(drawn('svg', { width: host.clientWidth, height: low, viewBox: `0 0 ${host.clientWidth} ${low}`, role: 'img', 'aria-label': [...its.parts.map((p) => says(p.lines)), its.tune.below].filter(Boolean).join('\n\n') }, ...at.map((r) => r.el)));
    rows = [];
    sung = [];
    tiles = [];
    parts = [];
    let part = null, up = null;
    for (const r of at) {
      if (r.part !== part) { part = r.part; parts.push({ top: r.y, from: rows.length }); up = null; }
      Object.assign(parts.at(-1), { bottom: r.y2, to: rows.length });
      if (r.row.name) { up = r; continue; }
      const k = rows.length, from = tiles.length, base = r.y + r.row.base * f, every = r.row.said.map((s, j) => {
        const [x, x2] = [r.x + s.x * f, r.x + s.x2 * f];
        if (j && r.row.said[j - 1].b.on) tiles.at(-1).x2 = x2 + 0.1 * f; else tiles.push({ x: x - 0.1 * f, x2: x2 + 0.1 * f, top: base - 0.9 * f, bottom: base + 0.32 * f });
        return { b: s.b, x, x2, k, w: tiles.length - 1 };
      });
      // What it's called goes with a part's first line, and so does its number.
      rows.push({ x: r.x - (r.row.number ? all.left * f : 0), x2: r.x + r.row.w * f, top: (up || r).y, bottom: r.y2, base, f, said: every.filter((s) => s.b.of), els: up ? [up.el, r.el] : [r.el], from, to: tiles.length - 1 });
      up = null;
      sung.push(...rows.at(-1).said);
    }
    sung.sort((a, b) => a.b.at - b.b.at);
    begins = [0];
    its.tune.measures.forEach((_, m) => begins.push(begins[m] + cap(its.tune, m)));
  }

  const place = (t) => { const m = begins.findLastIndex((x) => x <= t); return { m, at: t - begins[m] }; };
  /* The word that's being sung at a time in a measure, or the last one that was. */
  const saidAt = ({ m, at = 0 }) => { const t = begins[m] + at, k = sung.findLastIndex((w) => w.b.at <= t); return k < 0 ? null : { ...sung[k], over: t >= sung[k].b.till }; };
  /* Where that is, for what lights it as it plays: nothing when nobody's singing. */
  function moment(tune, at) {
    const w = saidAt(at);
    if (!w || w.over) return null;
    const { base, f, top, bottom } = rows[w.k];
    return { x: w.x, x2: w.x2, top: base - 0.86 * f, bottom: base + 0.32 * f, sp: f, line: { top, bottom } };
  }
  /* The line that's sung nearest to a point, k, the word on it that's nearest, w, and the place in the music where that comes. */
  function hit(x, y) {
    const far = (r) => Math.max(r.top - y, y - r.bottom, 0) * 3 + Math.max(r.x - x, x - r.x2, 0), r = rows.filter(({ said }) => said.length).reduce((a, b) => (far(b) < far(a) ? b : a));
    if (far(r) > 200) return null;
    const { b, k, w } = r.said.reduce((a, s) => (Math.max(s.x - x, x - s.x2) < Math.max(a.x - x, x - a.x2) ? s : a));
    return { k, w, ...place(b.at) };
  }
  /* What's played when lines a to b are looped, as places in the music: from their first word, which can come before a bar line, for as many whole
     measures as end nearest to the next line, or to where they do themselves when that's a good while before it. And where that next line begins, if
     it's sooner than they come round again: [from, to, next]. */
  function stretch(a, b) {
    const from = rows[a].said[0].b.at, { at: last, till } = rows[b].said.at(-1).b, end = begins.at(-1), next = rows[b + 1]?.said[0]?.b.at ?? end, near = next - till > 1.5 * (begins[2] - begins[1] || end) ? till : next;
    const lead = begins.find((t) => t >= from) - from, to = begins.map((t) => t - lead).filter((t) => t > last).reduce((x, y) => (Math.abs(y - near) <= Math.abs(x - near) ? y : x), end);
    return [place(from), place(to), ...(next < to ? [place(next)] : [])];
  }
  /* A box round each of those lines: [{ x, x2, top, bottom }]. */
  const around = (a, b) => rows.slice(a, b + 1).map(({ x, x2, top, bottom, f }) => ({ x: x - 0.3 * f, x2: x2 + 0.3 * f, top, bottom }));

  return {
    draw, moment, hit, stretch, around,
    /* Which word is sung then; where each of them is; and which are on each line. */
    wordAt: (at) => saidAt(at)?.w,
    get tiles() { return tiles; },
    lines: () => rows.map(({ from, to }) => Array.from({ length: to - from + 1 }, (_, k) => from + k)),
    /* How many lines are sung. */
    get many() { return rows.filter((r) => r.said.length).length; },
    /* All of them, as sheet() has the music's; and what stays together on a page of a big screen with so much room: a part, or a line of one that's longer. */
    systems: () => rows.map(({ from, to, top, bottom }) => ({ from, to, top, bottom })),
    /* Only the lines that are whole by so far down are shown. */
    upTo(low) { for (const { bottom, els } of rows) for (const el of els) el.style.opacity = bottom > low ? 0 : ''; },
    whole: (room) => parts.flatMap((p) => (p.bottom - p.top <= room ? [p] : rows.slice(p.from, p.to + 1))),
  };
}
/** How big a song sheet is best on a big screen with so much room, as songOn() draws it, never smaller than least (in pixels) if that can be: { size, cols }, all of
    it at once, or with cols 0 a few parts to a page. A page more has to be worth it. */
export function biggest(its, { width, height, chords = true, least }) {
  const { w, parts } = setOut(its, measure(SCREEN), on(its.tune, chords)), most = Math.min(0.11 * height, width / w), two = halves(parts, Infinity), tall = (list) => list.reduce((t, p) => t + p.tall + GAP, -GAP);
  /* How many pages it takes at a size. */
  const pages = (f) => { let n = 1, y = 0; for (const p of parts) { const by = p.tall * f, gap = y ? GAP * f : 0; if (y && y + gap + by > height + 0.5) { n++; y = by; } else y += gap + by; } return n; };
  const longest = height / Math.max(...parts.map((p) => p.tall)), some = parts.flatMap((_, a) => parts.slice(a).map((__, k) => Math.min(most, longest, height / tall(parts.slice(a, a + k + 1)))));
  const all = [...some.map((f) => ({ f, n: pages(f) })), ...(two ? [{ f: Math.min(most, width / (2 * w + BETWEEN), height / Math.max(...two.map(deep))), n: 1, cols: 2 }] : [])].filter(({ f }) => f >= least);
  if (all.length) { const { f, n, cols = 1 } = all.reduce((a, b) => (b.f / b.n ** 0.65 > a.f / a.n ** 0.65 ? b : a)); return { size: f / USUAL, cols: n > 1 ? 0 : cols }; }
  // Its verses are too long for that: at least four lines at a time, then.
  return { size: Math.min(most, Math.max(least, height / (4 * (chords ? WITH : WITHOUT).tall + NAMED))) / USUAL, cols: 0 };
}
