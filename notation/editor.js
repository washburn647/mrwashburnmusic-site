/* Notation Station's editor: a tune on the page, written with the computer keyboard, the mouse,
   or on an iPad with taps and the piano along the bottom. The studio's page (studio/notation/)
   mounts it; it knows nothing of the studio, so a public page can too.

   Two places matter, and both show. The band is on the note that what he presses changes: the one
   just written, or the one he picked. The line is where the next note goes. */
import * as T from './tune.js';
import { toXML } from './xml.js';
import { sheet } from './draw.js';
import * as sound from './play.js';

export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...kids.flat().filter((x) => x != null && x !== false));
  return el;
}

/* ---- Pictures for the buttons ---- */
function svg(box, body) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', box);
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = body;         // fixed drawings only, below
  return s;
}
const head = (open) => `<ellipse cx="9" cy="27" rx="5.6" ry="4" transform="rotate(-22 9 27)" ${open ? 'fill="none" stroke="currentColor" stroke-width="2"' : ''}/>`;
const flags = (n) => Array.from({ length: n }, (_, k) => `<path d="M14.2 ${4 + k * 5}c1 5 7 5 5 11 0-3-2-5-5-6z"/>`).join('');
const NOTE = {
  192: '<ellipse cx="11" cy="20" rx="7" ry="4.4" fill="none" stroke="currentColor" stroke-width="2.6"/>',
  96: `${head(true)}<path d="M13.4 4h1.6v21h-1.6z"/>`,
  48: `${head()}<path d="M13.4 4h1.6v21h-1.6z"/>`,
  24: `${head()}<path d="M13.4 4h1.6v21h-1.6z"/>${flags(1)}`,
  12: `${head()}<path d="M13.4 4h1.6v21h-1.6z"/>${flags(2)}`,
  6: `${head()}<path d="M13.4 4h1.6v21h-1.6z"/>${flags(3)}`,
};
const noteIcon = (d) => svg('0 0 22 34', NOTE[d]);
const TIE = '<path d="M4 12q12 11 24 0q-12 7-24 0z"/><ellipse cx="4" cy="7" rx="4" ry="3"/><ellipse cx="28" cy="7" rx="4" ry="3"/>';
const TRIPLET = '<path d="M3 13V8h9M20 8h9v5" fill="none" stroke="currentColor" stroke-width="1.6"/><text x="16" y="13" text-anchor="middle" font-size="13" font-weight="600">3</text><ellipse cx="5" cy="29" rx="4" ry="3"/><ellipse cx="16" cy="29" rx="4" ry="3"/><ellipse cx="27" cy="29" rx="4" ry="3"/><path d="M8 17h1.4v12H8zM19 17h1.4v12H19zM30 17h1.4v12H30z"/>';
const REST = '<path d="M7 4l7 9c-4 4-3 7 1 12-6-3-9 0-5 5-7-4-5-11 1-9l-6-7c4-4 4-6 2-10z"/>';
const repeat = (flip) => `<g ${flip ? 'transform="translate(24 0) scale(-1 1)"' : ''}><path d="M3 4h4v24H3zM9.5 4h1.6v24H9.5z"/><circle cx="16" cy="12" r="2.3"/><circle cx="16" cy="20" r="2.3"/></g>`;

const KEY_NAMES = ['C♭', 'G♭', 'D♭', 'A♭', 'E♭', 'B♭', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'C♯', 'G♯', 'D♯', 'A♯'];
export const keyName = (key, mode) => `${KEY_NAMES[key + 7 + T.MODES[mode]]} ${mode}`;
const typing = (el) => el?.closest?.('input, select, textarea, dialog');
const MAC = /Mac|iPhone|iPad/.test(navigator.platform);
const CTRL = MAC ? '⌘' : 'Ctrl+';

const HELP = [
  ['A to G', 'Write a note'], ['Shift+A to G', 'Add a note to it'], ['Space', 'Rest'],
  ['4 5 6 7', 'Eighth, quarter, half, whole'], ['3 2', '16th, 32nd'], ['[ ]', 'Shorter, longer'], ['.', 'Dot'], ['T', 'Triplet'], [',', 'Tie'],
  ['↑ ↓', 'Up or down a step'], [`${CTRL}↑ ↓`, 'Up or down an octave'], ['# - =', 'Sharp, flat, natural'],
  ['← →', 'Move'], ['Backspace', 'Take out the note'], ['K', 'Chord'], ['P', 'Play or stop'], [`${CTRL}Z`, 'Undo'],
];

/** The editor on host. changed(tune) after every change. Returns { tune, destroy }. */
export function editor(host, tune, { changed = () => {} } = {}) {
  let c = { m: 0, i: 0 };       // where the next note goes, or the note he picked
  let typed = null;             // the note just written
  let len = { d: 24, dots: 0 }; // the next note's length
  let chose = false;            // he picked a length since coming here, so it's used even over a note
  let acc = null;               // a sharp, flat or natural waiting for the next note
  let past = [], future = [];
  let stop = null, page = null, gone = false;

  const ev = (p) => T.at(tune, p);
  const target = () => (typed && ev(typed) && !T.isRest(ev(typed)) ? typed : ev(c) && !T.isRest(ev(c)) ? c : null);
  const measure = () => (typed || c).m;

  /* ---- Changing the tune ---- */

  const snap = () => JSON.stringify({ tune, c, typed });
  function change(fn, { join = false } = {}) {
    const before = snap(), music = JSON.stringify(tune);
    if (fn() === false) { restore(before); return false; }
    if (music !== JSON.stringify(tune)) {
      if (!join) { past.push(before); if (past.length > 300) past.shift(); }
      future = [];
      changed(tune);
      redraw();
    }
    refresh();
    return true;
  }
  function restore(text) {
    const s = JSON.parse(text);
    for (const k of Object.keys(tune)) delete tune[k];
    Object.assign(tune, s.tune);
    c = s.c; typed = s.typed;
  }
  function step(from, to) {
    if (!from.length) return;
    to.push(snap());
    restore(from.pop());
    halt();
    fields();
    changed(tune);
    redraw();
    refresh();
  }
  const undo = () => step(past, future), redo = () => step(future, past);
  function say(text) { status.textContent = text; clearTimeout(say.t); say.t = setTimeout(() => { status.textContent = ''; }, 3500); }

  /* The pitch letters are found from: the last note written, or the one before here. */
  function near() {
    if (typed && ev(typed)?.p.length) return ev(typed).p.at(-1).n;
    if (ev(c).p.length) return ev(c).p.at(-1).n;
    for (let q = T.prev(tune, c), k = 0; q && k < 64; q = T.prev(tune, q), k++) if (ev(q).p.length) return ev(q).p.at(-1).n;
    return 34;
  }
  function enter(p) {
    const here = ev(c);
    // Over a note that's there, its rhythm stays unless he picked another length.
    const v = !T.isRest(here) && !chose && p.length ? { d: here.d, dots: here.dots } : len;
    change(() => {
      const w = T.write(tune, c, { ...v, p });
      typed = p.length ? w.at : null;
      c = w.next;
    });
    acc = null;
    if (len.dots) len = { d: len.d, dots: 0 };
    if (p.length) sound.hear(p);
    refresh();
  }
  const letter = (k) => { const n = T.nearest(k, near()); enter([{ n, a: acc ?? T.readsAs(tune, c, n) }]); };
  function stack(k) {
    const q = target();
    if (!q) return letter(k);
    const at = ev(q).p.at(-1).n;
    const n = at + ((k - at % 7 + 7) % 7 || 7);
    change(() => T.addPitch(tune, q, { n, a: T.readsAs(tune, q, n) }));
    sound.hear(ev(q).p);
  }
  function pickLength(d) {
    len = { d, dots: 0 };
    chose = true;
    if (!typed && target()) lengthen(d, 0);
    refresh();
  }
  function lengthen(d, dots) {
    const q = target();
    let ok = null;
    change(() => {
      ok = T.setLength(tune, q, d, dots);
      if (!ok) return false;
      if (typed) c = ok.next;
    });
    if (!ok) say(ev(q).tup ? 'Triplets keep their length' : 'That note can’t have a dot');
    return ok;
  }
  function shift(by) {
    const q = target(), d = q ? ev(q).d : len.d;
    const to = T.VALUES[T.VALUES.indexOf(d) + by];
    if (!to || (q && !lengthen(to, 0))) return;
    len = { d: to, dots: 0 };
    chose = true;
    refresh();
  }
  function dot() {
    const q = target();
    if (q) lengthen(ev(q).d, ev(q).dots ? 0 : 1);
    else if (len.d >= 12) { len = { d: len.d, dots: len.dots ? 0 : 1 }; chose = true; refresh(); }
  }
  function triplet() {
    const from = ev(c).tup ? null : c;
    const d = !typed && target() ? ev(c).d : len.d;
    if (!change(() => {
      const start = from || { m: c.m, i: T.group(tune.measures[c.m], c.i)[0] };
      if (!T.triplet(tune, start, d)) return false;
      c = from && !typed && !T.isRest(ev(c)) ? { ...c, i: c.i + 1 } : start;
      typed = null;
    })) say('No room for a triplet in this measure');
  }
  function tie() {
    const q = target();
    if (!q) return;
    if (change(() => T.tie(tune, q))) return;
    const f = T.next(tune, q);
    if (f && !T.isRest(ev(f))) { say('A tie joins two notes of the same pitch'); return; }
    // Nothing after it yet: the same note again, held on.
    change(() => {
      const w = T.write(tune, f || T.after(tune, q), { d: len.d, dots: 0, p: ev(q).p });
      T.tie(tune, q);
      typed = w.at; c = w.next;
    });
  }
  function move(by) {
    const q = target();
    if (!q) return;
    if (change(() => T.move(tune, q, by))) sound.hear(ev(q).p);
  }
  function accidental(a) {
    const q = target();
    if (!q) { acc = acc === a ? null : a; refresh(); return; }
    if (change(() => T.accidental(tune, q, a))) sound.hear(ev(q).p);
  }
  function backspace() {
    change(() => {
      let q = typed || c;
      if (!typed && T.isRest(ev(c))) q = T.prev(tune, c) || c;
      c = T.isRest(ev(q)) ? q : T.erase(tune, q);
      typed = null;
    });
    chose = false;
    refresh();
  }
  function go(q) {
    if (!q) return;
    c = q; typed = null; chose = false;
    const e = ev(c);
    if (e.p.length) { len = { d: e.d, dots: 0 }; if (!stop) sound.hear(e.p); }
    refresh();
    follow();
  }
  const left = () => go(typed || T.prev(tune, c)), right = () => go(typed ? c : T.next(tune, c));

  /* ---- Measures ---- */

  const safe = () => { c = { m: Math.min(c.m, tune.measures.length - 1), i: 0 }; typed = null; };
  const inMeasure = (fn, no) => { if (change(() => { const r = fn(measure()); if (r !== false) safe(); return r; }) === false && no) say(no); };
  const splitting = () => { const q = typed || c; if (change(() => { const r = T.split(tune, q); if (r) { c = { m: q.m, i: 0 }; typed = null; } return r; }) === false) say('Pick the note the second half starts on'); };

  /* ---- The page ---- */

  const btn = (label, body, act, more = {}) => h('button', { type: 'button', title: more.key ? `${label} (${more.key})` : label, 'aria-label': label, onclick: act, ...(more.id ? { 'data-id': more.id } : {}) }, body);
  const KEY = { 192: '7', 96: '6', 48: '5', 24: '4', 12: '3', 6: '2' };
  const lengths = T.VALUES.map((d) => btn(T.VALUE_NAMES[d].replace(/^./, (x) => x.toUpperCase()), noteIcon(d), () => pickLength(d), { key: KEY[d], id: `len-${d}` }));
  const dotB = btn('Dot', svg('0 0 22 34', '<circle cx="11" cy="24" r="3.4"/>'), dot, { key: '.', id: 'dot' });
  const tripB = btn('Triplet', svg('0 0 33 34', TRIPLET), triplet, { key: 'T', id: 'triplet' });
  const restB = btn('Rest', svg('0 0 22 34', REST), () => enter([]), { key: 'Space', id: 'rest' });
  const tieB = btn('Tie', svg('0 0 32 24', TIE), tie, { key: ',', id: 'tie' });
  const accB = [[-1, 'Flat', '♭', '-'], [0, 'Natural', '♮', '='], [1, 'Sharp', '♯', '#']].map(([a, name, s, key]) => Object.assign(btn(name, s, () => accidental(a), { key, id: name.toLowerCase() }), { a }));
  const chordB = btn('Chord', 'Chord', () => openChord(), { key: 'K', id: 'chord' });
  const rsB = btn('Repeat from here', svg('0 0 24 32', repeat()), () => change(() => T.toggleRepeat(tune, c.m, 'rs')), { id: 'rs' });
  const reB = btn('Repeat back', svg('0 0 24 32', repeat(true)), () => change(() => T.toggleRepeat(tune, measure(), 're')), { id: 're' });
  const endB = [1, 2].map((n) => btn(n === 1 ? 'First ending' : 'Second ending', `${n}.`, () => change(() => T.setEnding(tune, measure(), n)), { id: `end-${n}` }));
  const splitB = h('button', { type: 'button', onclick: splitting }, 'Split');
  const menu = h('details', { class: 'ns-menu' }, h('summary', {}, 'Measure'), h('div', {},
    h('button', { type: 'button', onclick: () => inMeasure((m) => { T.addMeasure(tune, m); }) }, 'Add after'),
    h('button', { type: 'button', onclick: () => inMeasure((m) => { T.deleteMeasure(tune, m); }) }, 'Delete'),
    splitB,
    h('button', { type: 'button', onclick: () => sizeBy(-1) }, 'A beat shorter'),
    h('button', { type: 'button', onclick: () => sizeBy(1) }, 'A beat longer')));
  const sizeBy = (k) => inMeasure((m) => {
    const to = T.cap(tune, m) + k * (tune.time[1] === 8 ? 24 : T.Q);
    if (to <= 0 || to > 768 || (m === 0 && tune.pickup)) return false;
    T.resize(tune, m, to);
  }, 'This measure can’t be that long');

  const playB = h('button', { type: 'button', class: 'primary ns-play', title: 'Play (P)', onclick: () => toggle() }, 'Play');
  const undoB = btn('Undo', '↶', undo, { key: `${CTRL}Z`, id: 'undo' }), redoB = btn('Redo', '↷', redo, { id: 'redo' });
  const tools = h('div', { class: 'ns-tools', role: 'toolbar', 'aria-label': 'Notes' },
    h('span', {}, lengths, dotB, tripB, restB),
    h('span', {}, accB, tieB,
      btn('Down a step', '↓', () => move(-1), { key: '↓', id: 'down' }), btn('Up a step', '↑', () => move(1), { key: '↑', id: 'up' })),
    h('span', {}, chordB, rsB, reB, endB, menu),
    h('span', {}, btn('Move left', '←', left, { key: '←', id: 'left' }), btn('Move right', '→', right, { key: '→', id: 'right' }),
      btn('Take out the note', '⌫', backspace, { key: 'Backspace', id: 'erase' }), undoB, redoB, playB));

  /* The piano: G3 to C6, each black key spelled as the key signature leans. */
  const piano = h('div', { class: 'ns-piano' });
  for (let n = 25; n <= 42; n++) {
    const hit = (e, a) => { e.preventDefault(); enter([{ n: a ? (tune.key < 0 ? n + 1 : n) : n, a: a ? (tune.key < 0 ? -1 : 1) : 0 }]); };
    const name = 'CDEFGAB'[n % 7] + Math.floor(n / 7);
    piano.append(h('span', {}, h('button', { type: 'button', class: 'w', tabIndex: -1, 'aria-label': name, onclick: (e) => hit(e, 0) }, n % 7 === 0 ? name : ''),
      [0, 1, 3, 4, 5].includes(n % 7) && n < 42 ? h('button', { type: 'button', class: 'b', tabIndex: -1, 'aria-label': `${name} sharp`, onclick: (e) => hit(e, 1) }) : null));
  }
  let keysOn = matchMedia('(pointer: coarse)').matches;
  try { keysOn = JSON.parse(localStorage.getItem('notation-piano') ?? String(keysOn)); } catch { /* private window */ }
  const pianoB = h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => { keysOn = !keysOn; try { localStorage.setItem('notation-piano', keysOn); } catch { /* private window */ } showPiano(); } }, 'Piano');
  function showPiano() { piano.hidden = !keysOn; pianoB.setAttribute('aria-pressed', keysOn); }
  showPiano();

  const title = h('input', { class: 'ns-title', 'aria-label': 'Title', placeholder: 'Title', maxLength: 120, onchange: () => change(() => { tune.title = title.value.trim(); }) });
  const keyS = h('select', { 'aria-label': 'Key', onchange: () => { const [k, mode] = keyS.value.split(' '); change(() => { tune.key = Number(k); tune.mode = mode; }); keyS.blur(); } },
    ['major', 'minor', 'mixolydian', 'dorian'].map((mode) => h('optgroup', { label: mode[0].toUpperCase() + mode.slice(1) },
      [0, 1, 2, 3, 4, 5, 6, -1, -2, -3, -4, -5, -6].map((k) => h('option', { value: `${k} ${mode}` }, keyName(k, mode))))));
  const timeS = h('select', { 'aria-label': 'Time signature', onchange: () => { change(() => { T.setTime(tune, timeS.value.split('/').map(Number)); c = { m: 0, i: 0 }; typed = null; }); fields(); timeS.blur(); } });
  const pickS = h('select', { 'aria-label': 'Pickup', onchange: () => { change(() => { T.setPickup(tune, Number(pickS.value)); c = { m: 0, i: 0 }; typed = null; }); pickS.blur(); } });
  const tempo = h('input', { type: 'number', min: 20, max: 300, 'aria-label': 'Tempo', onchange: () => {
    change(() => { tune.tempo = Math.max(20, Math.min(300, Math.round(Number(tempo.value)) || 100)); }); fields(); } });
  // Enter goes back to the music.
  for (const box of [title, tempo]) box.addEventListener('keydown', (e) => { if (e.key === 'Enter') box.blur(); });
  const beat = h('span', { class: 'ns-beat' });
  function fields() {
    if (title.value !== tune.title) title.value = tune.title;
    if (![...keyS.options].some((o) => o.value === `${tune.key} ${tune.mode}`)) keyS.append(h('option', { value: `${tune.key} ${tune.mode}` }, keyName(tune.key, tune.mode)));
    keyS.value = `${tune.key} ${tune.mode}`;
    const now = tune.time.join('/');
    timeS.replaceChildren(...[...new Set([...T.TIMES, now])].map((t) => h('option', { value: t }, t)));
    timeS.value = now;
    const sizes = [...new Set([12, ...Array.from({ length: T.full(tune) / 24 - 1 }, (_, k) => (k + 1) * 24), ...(tune.pickup ? [tune.pickup] : [])])].filter((x) => x < T.full(tune)).sort((a, b) => a - b);
    const say1 = (x) => (x === 12 ? '16th' : x % 24 ? `${x / 12} 16ths` : tune.time[1] !== 8 && x % 48 === 0 ? `${x / 48} beat${x > 48 ? 's' : ''}` : `${x / 24} eighth${x > 24 ? 's' : ''}`);
    pickS.replaceChildren(h('option', { value: 0 }, 'No pickup'), ...sizes.map((x) => h('option', { value: x }, `Pickup: ${say1(x)}`)));
    pickS.value = tune.pickup;
    tempo.value = tune.tempo;
    const b = T.valueOf(T.beatOf(tune));
    beat.replaceChildren(noteIcon(b.d), b.dots ? '.' : '', ' =');
  }

  const status = h('p', { class: 'ns-status', role: 'status' });
  const help = h('dialog', { class: 'ns-help', 'aria-label': 'Keys', onclick: (e) => { if (e.target === help) help.close(); } },
    h('table', {}, HELP.map(([k, what]) => h('tr', {}, h('th', {}, k), h('td', {}, what)))),
    h('button', { type: 'button', onclick: () => help.close() }, 'Close'));
  const paper = h('div', { class: 'ns-paper' });
  const band = h('div', { class: 'ns-band', hidden: true }), line = h('div', { class: 'ns-line', hidden: true });
  const now = h('div', { class: 'ns-now', hidden: true }), ghost = h('div', { class: 'ns-ghost', hidden: true });
  const area = h('div', { class: 'ns-sheet' }, band, now, line, paper, ghost);
  const root = h('div', { class: 'ns' },
    h('div', { class: 'ns-head' }, title, h('button', { type: 'button', onclick: download }, 'Download MusicXML'), h('button', { type: 'button', onclick: () => help.showModal() }, 'Keys')),
    h('div', { class: 'ns-set' }, keyS, timeS, pickS, h('label', { class: 'ns-tempo' }, beat, tempo), pianoB),
    area, h('div', { class: 'ns-foot' }, status, tools, piano), help);
  host.append(root);

  function download() {
    const a = h('a', { href: URL.createObjectURL(new Blob([toXML(tune)], { type: 'application/vnd.recordare.musicxml+xml' })),
      download: `${(tune.title || 'Tune').replace(/[\\/:*?"<>|\s]+/g, ' ').trim() || 'Tune'}.musicxml` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /* ---- Drawing ---- */

  let busy = false, again = false, wait = 0;
  function redraw() {
    clearTimeout(wait);
    // Where a full drawing is slow, it waits for a breath in his typing; a plain notehead stands in.
    if (page?.took > 140) { standIn(); wait = setTimeout(paint, 160); } else paint();
  }
  async function paint() {
    if (!page || gone) return;
    if (busy) { again = true; return; }
    busy = true;
    try {
      do { again = false; await page.draw(tune); } while (again && !gone);
      area.querySelectorAll('.ns-quick').forEach((x) => x.remove());
      root.dataset.drawn = String(Number(root.dataset.drawn || 0) + 1);
      refresh();
      follow();
    } catch (e) { console.error(e); say('That couldn’t be drawn'); } finally { busy = false; }
  }
  function standIn() {
    const q = typed && page.column(typed);
    if (!q || !ev(typed).p.length) return;
    for (const x of ev(typed).p) {
      const n = h('div', { class: 'ns-quick' });
      Object.assign(n.style, { left: `${q.x}px`, top: `${page.yOf(q.box, x.n)}px`, width: `${q.sp * 1.3}px`, height: `${q.sp}px` });
      area.append(n);
    }
  }
  const place = (el, q, wide) => {
    const k = q && page?.column(q);
    el.hidden = !k;
    if (k) Object.assign(el.style, { left: `${k.x - wide * k.sp / 2}px`, top: `${k.y - 2.5 * k.sp}px`, width: `${wide * k.sp}px`, height: `${9 * k.sp}px` });
  };
  function refresh() {
    const q = target(), e = q && ev(q), M = tune.measures[measure()], picked = !typed && q;
    place(band, q, 2.6);
    place(line, picked ? null : c, 0.3);
    const on = (b, yes) => b.setAttribute('aria-pressed', String(!!yes));
    lengths.forEach((b, k) => on(b, T.VALUES[k] === (picked ? e.d : len.d)));
    on(dotB, e ? e.dots : len.dots);
    on(tripB, ev(c)?.tup);
    on(tieB, e?.tie);
    accB.forEach((b) => on(b, acc === b.a));
    on(rsB, tune.measures[c.m].rs); on(reB, M.re);
    endB.forEach((b, k) => on(b, M.end === k + 1));
    splitB.textContent = M.cont || tune.measures[measure() + 1]?.cont ? 'Join' : 'Split';
    undoB.disabled = !past.length; redoB.disabled = !future.length;
    // For the tests: where he is.
    root.dataset.at = `${c.m},${c.i}`;
    root.dataset.typed = typed ? `${typed.m},${typed.i}` : '';
  }
  /* Keeps a place on the screen, clear of the tools. */
  function follow(el = line.hidden ? band : line) {
    if (el.hidden || document.activeElement?.closest('.ns-set, .ns-head')) return;
    const r = el.getBoundingClientRect(), low = root.querySelector('.ns-foot').getBoundingClientRect().top;
    if (r.bottom > low - 10) scrollBy({ top: r.bottom - low + 40 });
    else if (r.top < 10) scrollBy({ top: r.top - 40 });
  }

  /* ---- Mouse, pencil and finger ---- */

  const point = (e) => { const r = paper.getBoundingClientRect(); return page?.hit(e.clientX - r.left, e.clientY - r.top, tune); };
  const inside = (n) => Math.max(T.LOW, Math.min(T.HIGH, n));
  let drag = null;
  function showGhost(p) {
    const q = p && T.isRest(tune.measures[p.m].ev[p.i]) && p.n >= T.LOW && p.n <= T.HIGH ? page.column(p) : null;
    ghost.hidden = !q;
    if (!q) return;
    const x = tune.measures[p.m].ev[p.i].full ? q.box.begin + q.sp * 1.5 : q.x;
    Object.assign(ghost.style, { left: `${x}px`, top: `${page.yOf(q.box, p.n)}px`, width: `${q.sp * 1.3}px`, height: `${q.sp}px` });
  }
  area.addEventListener('pointermove', (e) => {
    if (drag?.id === e.pointerId) {
      const p = point(e), by = p ? inside(p.n) - drag.n : 0;
      if (p && by && drag.q) {
        if (change(() => T.move(tune, drag.q, by), { join: drag.moved })) { drag.n += by; drag.moved = true; sound.hear(ev(drag.q).p); }
      } else if (p && !drag.q) showGhost({ ...drag.at, n: inside(p.n) });
      return;
    }
    if (e.pointerType === 'mouse' && !e.buttons) showGhost(point(e));
  });
  area.addEventListener('pointerleave', () => { if (!drag) ghost.hidden = true; });
  area.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('.ns-chord')) return;
    document.activeElement?.blur?.();
    // A finger scrolls the page as ever, except from the note that's picked.
    if (e.pointerType === 'touch' && e.target !== band) return;
    const p = point(e);
    if (!p) return;
    e.preventDefault();
    const note = !T.isRest(tune.measures[p.m].ev[p.i]);
    if (e.target === band && target()) { const q = target(); drag = { id: e.pointerId, q, n: p.n }; if (e.pointerType !== 'touch') go(q); }
    else if (note && e.shiftKey) { change(() => T.addPitch(tune, p, { n: p.n, a: T.readsAs(tune, p, p.n) })); go({ m: p.m, i: p.i }); return; }
    else if (note) { go({ m: p.m, i: p.i }); drag = { id: e.pointerId, q: { m: p.m, i: p.i }, n: p.n }; }
    else { drag = { id: e.pointerId, at: { m: p.m, i: p.i } }; showGhost(p); }
    area.setPointerCapture(e.pointerId);
  });
  const written = (p) => { if (p.n < T.LOW || p.n > T.HIGH) return; c = { m: p.m, i: p.i }; typed = null; enter([{ n: p.n, a: acc ?? T.readsAs(tune, c, p.n) }]); };
  area.addEventListener('pointerup', (e) => {
    if (drag?.id !== e.pointerId) return;
    const d = drag, p = point(e);
    drag = null;
    ghost.hidden = true;
    if (!d.q && p) written({ ...d.at, n: p.n });
  });
  area.addEventListener('pointercancel', () => { drag = null; ghost.hidden = true; });
  // A finger's tap: picks a note, or writes one on a rest.
  let finger = false;
  area.addEventListener('pointerdown', (e) => { finger = e.pointerType === 'touch' && e.target !== band; }, true);
  area.addEventListener('click', (e) => {
    if (!finger || e.target.closest('.ns-chord')) return;
    const p = point(e);
    if (!p) return;
    if (T.isRest(tune.measures[p.m].ev[p.i])) written(p); else go({ m: p.m, i: p.i });
  });

  /* ---- Chord symbols ---- */

  let chord = null;
  function openChord(q) {
    const e = target() || c;
    q ||= { m: e.m, t: T.starts(tune.measures[e.m])[e.i] };
    chord?.el.remove();
    const b = page.boxes[q.m], s = T.starts(tune.measures[q.m]);
    if (!b) return;
    const i = s.findLastIndex((t) => t <= q.t), t2 = s[i + 1] ?? T.cap(tune, q.m), full = tune.measures[q.m].ev[i].full;
    const x0 = full ? b.begin + 10 : b.xs[i], x = x0 + ((b.xs[i + 1] ?? b.x2) - x0) * (q.t - s[i]) / (t2 - s[i]);
    const box = h('input', { 'aria-label': 'Chord', value: T.chordAt(tune, q), autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, maxLength: 12 });
    const el = h('div', { class: 'ns-chord' }, box,
      h('button', { type: 'button', title: 'Next beat (Space)', 'aria-label': 'Next beat', onpointerdown: (e2) => e2.preventDefault(), onclick: () => keep(T.nextBeat(tune, q)) }, '›'),
      h('button', { type: 'button', title: 'Next measure (Tab)', 'aria-label': 'Next measure', onpointerdown: (e2) => e2.preventDefault(), onclick: () => keep(bar(1)) }, '»'));
    const bar = (k) => (tune.measures[q.m + k] ? { m: q.m + k, t: 0 } : null);
    const mine = chord = { el };
    /* Keeps what's typed, then goes to another place, or closes. */
    function keep(to = null) {
      if (chord !== mine) return true;
      if (change(() => T.setChord(tune, q, box.value)) === false) {
        el.classList.add('bad');
        say(`${box.value.trim()} isn’t a chord I know`);
        box.select();
        return false;
      }
      chord = null;
      el.remove();
      if (to) openChord(to);
      return true;
    }
    box.addEventListener('keydown', (k) => {
      const does = { Enter: () => keep(), Escape: () => { chord = null; el.remove(); }, ' ': () => keep(T.nextBeat(tune, q)), Tab: () => keep(bar(k.shiftKey ? -1 : 1)) }[k.key];
      if (does) { k.preventDefault(); does(); }
      k.stopPropagation();
    });
    box.addEventListener('input', () => el.classList.remove('bad'));
    box.addEventListener('blur', () => setTimeout(() => { if (chord === mine && !el.contains(document.activeElement) && document.hasFocus()) { if (!T.setChord(structuredClone(tune), q, box.value)) { chord = null; el.remove(); } else keep(); } }));
    Object.assign(el.style, { left: `${Math.min(x - 14, paper.clientWidth - 150)}px`, top: `${b.y - 5.2 * b.sp}px` });
    area.append(el);
    box.focus({ preventScroll: true });
    box.select();
    follow(el);
  }

  /* ---- Playing ---- */

  function halt() { stop?.(); stop = null; now.hidden = true; playB.textContent = 'Play'; }
  let starting = false;
  async function toggle() {
    if (stop) { halt(); return; }
    if (starting) return;
    starting = true;
    // From the measure he picked a note in; from the start while he's writing.
    const from = !typed && !T.isRest(ev(c)) ? c.m : 0;
    try {
      playB.textContent = 'Stop';
      stop = await sound.play(tune, from, { at: (q) => { if (gone) return; place(now, q, 2.6); follow(now); }, done: halt });
      if (gone) halt();
    } finally { starting = false; }
  }

  /* ---- Keys ---- */

  function keys(e) {
    if (help.open || typing(e.target)) return;
    const k = e.key, cmd = e.ctrlKey || e.metaKey;
    let does = null;
    if (cmd) {
      if (k.toLowerCase() === 'z') does = e.shiftKey ? redo : undo;
      else if (k.toLowerCase() === 'y') does = redo;
      else if (k === 'ArrowUp') does = () => move(7);
      else if (k === 'ArrowDown') does = () => move(-7);
    } else if (e.altKey) return;
    else if (/^[a-g]$/i.test(k)) does = () => (e.shiftKey ? stack : letter)('CDEFGAB'.indexOf(k.toUpperCase()));
    else if (/^[2-7]$/.test(k)) does = () => pickLength([6, 12, 24, 48, 96, 192][k - 2]);
    else {
      // A button he tabbed to keeps Space and Enter.
      if ((k === ' ' || k === 'Enter') && e.target.closest?.('button, summary, a')) return;
      does = { ' ': () => enter([]), r: () => enter([]), '[': () => shift(1), ']': () => shift(-1), '.': dot, t: triplet, T: triplet, ',': tie,
        ArrowUp: () => move(1), ArrowDown: () => move(-1), ArrowLeft: left, ArrowRight: right,
        '#': () => accidental(1), '+': () => accidental(1), '-': () => accidental(-1), '=': () => accidental(0), n: () => accidental(0),
        Backspace: backspace, Delete: () => change(() => { if (target()) { c = T.erase(tune, target()); typed = null; } }), k: () => openChord(), K: () => openChord(), p: toggle, P: toggle,
        Home: () => go({ m: 0, i: 0 }), End: () => go({ m: tune.measures.length - 1, i: 0 }), Escape: () => { if (stop) halt(); else { typed = null; refresh(); } } }[k];
    }
    if (!does) return;
    e.preventDefault();
    does();
  }
  document.addEventListener('keydown', keys);
  // After a click on a tool, Space and Enter write music again rather than pressing it twice.
  tools.addEventListener('pointerup', () => setTimeout(() => { if (tools.contains(document.activeElement) && document.activeElement.tagName === 'BUTTON') document.activeElement.blur(); }));
  menu.addEventListener('click', (e) => { if (e.target.tagName === 'BUTTON') menu.open = false; });
  let width = 0;
  const seen = new ResizeObserver(() => { const w = paper.clientWidth; if (w && Math.abs(w - width) > 2) { width = w; paint(); } });

  fields();
  refresh();
  const ready = sheet(paper).then((s) => { if (gone) return; page = s; seen.observe(paper); });
  ready.catch(() => say('The music couldn’t be loaded. Check the connection and open it again.'));
  return { tune, ready, destroy() { gone = true; halt(); seen.disconnect(); document.removeEventListener('keydown', keys); root.remove(); } };
}
