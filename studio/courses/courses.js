/* The courses (/courses/) in the studio: each course's map, and what's in its lessons.
   - The map: tap a tile to open it, drag it to move it (on a touch screen, tap it first), drag its
     side to make it wider, drag the dot under it to another tile to join them, or to one it
     already leads to to part them. Arrow keys move it too. edit.js has what moving does.
   - A tile: its name, icon, kind, branch, whether it's coming soon, what it leads to, its steps.
   - With no tile open: the course's name, icon and branches.
   Kept on this device as a draft (/courses/?preview shows it, in this browser only) with Undo;
   "Publish to site" puts it on the site right away (/api/live/courses.json, checked by
   cleanCourses in /courses/clean.js, as the Worker does), and "Download" saves courses.json, the
   same file tools/pull_live.py writes to courses/courses.json. */

import { h, confirmButton, grow } from '../dom.js';
import { cleanCourses, stepProblem, KINDS, MIC, ALONG, COLS, ROWS, MAX } from '/courses/clean.js';
import { drawMap, across, down, ROW, TALL } from '/courses/map.js';
import { makeNeck } from '/courses/neck.js';
import { uploadPicture } from '../pics.js';
import { pickTune, origin } from '../notation/from.js';
import { pack, unpack } from '/notation/link.js';
import { mini } from '/notation/mini.js';
import { singer } from '/notation/song.js';
import { chordsIn } from '/notation/chords.js';
import { place, add, remove, toggle, addBranch } from './edit.js';

const app = document.getElementById('app');
const DRAFT_KEY = 'studio-courses-draft';   // /courses/?preview reads this too
const TAB_KEY = 'studio-courses-tab';
const KIND_NAMES = { lesson: 'Lesson', song: 'Song', label: 'Branch name' };
const MIC_NAMES = { tune: 'Tune up', notes: 'Notes', strum: 'Strum on the beat', chord: 'Chord' };
const STEP_NAMES = { video: '🎬 Video', words: '📝 Words', question: '❓ Question', neck: '🎸 Find it on the neck', music: '🎼 Music', mic: '🎤 Mic check', page: '🔗 Site page' };
const ALONG_NAMES = { own: 'Play along: its instrument', piano: 'Play along: piano', bars: 'Play along: bars' };
const PAGES = ['/museum/', '/oldtime/', '/library/', '/videos/', '/games/', '/radio/', '/help/'];
const COLORS = ['#5E7D4F', '#C4552D', '#3F78B0', '#8A4F9E', '#B98512', '#2F8A82', '#C2487A', '#7A6552'];

let site = null;      // what is on the site now
let draft = null;     // what is being edited
let status = '';
let tab = load(TAB_KEY) || '';
let open = '';        // the open tile's id
let joining = false;  // the next tap on a tile joins it to the open one
let past = [];        // for Undo: the draft before each change
let lastKey = '';     // typing in one box is one change

function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function save(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
const clone = (o) => JSON.parse(JSON.stringify(o));
const newId = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const tidy = (d) => { const c = cleanCourses(d); return typeof c === 'string' ? '' : JSON.stringify(c); };
const pending = () => tidy(draft) !== JSON.stringify(site);
const keep = () => save(DRAFT_KEY, pending() ? JSON.stringify(draft) : null);

const course = () => draft.courses.find((c) => c.id === tab);
const tile = () => course()?.tiles.find((t) => t.id === open);
const tileProblem = (t) => (!t.title.trim() ? 'Needs a name' : t.kind !== 'label' && t.steps.some(stepProblem) ? 'A step needs fixing' : '');
const problems = () => draft.courses.reduce((n, c) => n + (c.name.trim() ? 0 : 1) + c.branches.filter((b) => !b.name.trim()).length
  + c.tiles.reduce((m, t) => m + (t.title.trim() ? 0 : 1) + (t.kind === 'label' ? 0 : t.steps.filter(stepProblem).length), 0), 0);

/* The fields the editor relies on, filled in. */
function normal(d) {
  const courses = (d.courses || []).map((c) => ({ ...c, icon: c.icon || '', branches: c.branches || [],
    tiles: (c.tiles || []).map((t) => ({ ...t, next: t.next || [], steps: t.steps || [] })) }));
  return { courses };
}

/* Every change goes through here. key: typing in one box, which leaves the panel alone (its boxes
   are being typed in) and is undone in one go. */
function edit(fn, key = '') {
  if (!key || key !== lastKey) { past.push(JSON.stringify(draft)); if (past.length > 100) past.shift(); }
  lastKey = key;
  fn();
  keep();
  status = '';
  drawBar();
  drawTiles();
  if (!key) drawPanel();
}
function undo() {
  if (!past.length) return;
  draft = JSON.parse(past.pop());
  lastKey = '';
  if (!course()) tab = draft.courses[0]?.id || '';
  if (!tile()) open = '';
  keep();
  status = '';
  draw();
}

async function start() {
  let c = null;
  for (const u of ['/api/live/courses.json', '/courses/courses.json']) {
    try {
      const r = await fetch(u, { cache: 'no-store' });
      if (r.ok) { c = cleanCourses(await r.json()); if (typeof c !== 'string') break; c = null; }
    } catch (e) {}
  }
  site = c || { courses: [] };
  let mine = null;
  try { mine = JSON.parse(load(DRAFT_KEY) || 'null'); } catch (e) {}
  draft = normal(mine && Array.isArray(mine.courses) ? mine : clone(site));
  if (!course()) tab = draft.courses[0]?.id || '';
  draw();
}

async function publish() {
  const body = cleanCourses(draft);
  if (typeof body === 'string') { status = body; drawBar(); return; }
  status = 'Publishing…';
  drawBar();
  try {
    const r = await fetch('/studio/api/live/courses', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) {
      let why = '';
      try { why = (await r.json()).error || ''; } catch (e) {}
      throw new Error(r.status === 401 ? 'Sign in again' : `Could not publish (${why || r.status})`);
    }
    site = body;   // what was sent: anything changed since is still a draft
    keep();
    status = 'Published';
  } catch (e) {
    status = e.message;
  }
  drawBar();
}

function download() {
  const body = cleanCourses(draft);
  if (typeof body === 'string') { status = body; drawBar(); return; }
  const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(body, null, 1) + '\n'], { type: 'application/json' })), download: 'courses.json' });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ---------- The page ---------- */

const bar = h('div', {}), tabs = h('div', { class: 'seg' }), mapBox = h('div', { class: 'map editing' }), panel = h('aside', { class: 'panel' });
const tools = h('div', { class: 'map-tools' });

function draw() {
  app.replaceChildren(bar, tabs, h('div', { class: 'work' }, h('div', { class: 'side' }, tools, mapBox), panel));
  drawBar();
  drawTiles();
  drawPanel();
}

function drawBar() {
  const wait = pending(), bad = problems(), c = course(), t = tile();
  const see = '/courses/?preview#/' + (c ? c.id + (t && t.kind !== 'label' ? '/' + t.id : '') : '');
  bar.replaceChildren(
    h('div', { class: 'bar' }, h('h1', {}, 'Courses'), h('span', { class: 'grow' }), h('a', { class: 'back', href: '/courses/', target: '_blank', rel: 'noopener' }, 'Open Courses ↗')),
    h('div', { class: 'bar' },
      h('button', { class: 'primary', disabled: !wait || bad > 0, onclick: publish }, 'Publish to site'),
      h('button', { disabled: !past.length, onclick: undo }, '↶ Undo'),
      wait && !bad ? h('a', { class: 'back', href: see, target: '_blank', rel: 'noopener' }, 'Preview draft ↗') : null,
      wait ? confirmButton('Discard changes', 'Discard them?', () => edit(() => { draft = normal(clone(site)); if (!course()) tab = draft.courses[0]?.id || ''; if (!tile()) open = ''; })) : null,
      h('button', { onclick: download }, 'Download')),
    h('p', { class: 'status' + (wait ? ' draft' : '') + (bad ? ' bad' : '') }, status || (bad ? `${bad} ${bad === 1 ? 'thing needs' : 'things need'} fixing` : wait ? 'Not published yet' : '')));
  tabs.replaceChildren(...draft.courses.map((x) => h('button', { class: x.id === tab ? 'on' : '', onclick: () => { tab = x.id; save(TAB_KEY, tab); open = ''; joining = false; draw(); } }, `${x.icon} ${x.name || '(no name)'}`)),
    h('button', { disabled: draft.courses.length >= MAX.courses, onclick: () => {
      const id = newId('c-');
      open = '';
      tab = id;
      edit(() => draft.courses.push({ id, name: 'New course', icon: '🎵', soon: true, branches: [{ id: 'start', name: 'Everyone', color: COLORS[0] }],
        tiles: [{ id: newId('l-'), title: 'Welcome', kind: 'lesson', x: 1, y: 0, w: 4, branch: 'start', next: [], steps: [{ type: 'video' }] }] }));
      save(TAB_KEY, tab);
    } }, '+ Course'));
}

function show(id) {
  open = id;
  joining = false;
  lastKey = '';
  drawBar(); drawTiles(); drawPanel();
  // On a phone the panel covers the foot of the screen: the tile moves clear of it.
  if (id) mapBox.querySelector('.tile.open')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

let map = null;
function drawTiles() {
  const c = course();
  if (!c) { tools.replaceChildren(); mapBox.replaceChildren(); return; }
  const from = tile();
  tools.replaceChildren(
    h('button', { disabled: c.tiles.length >= MAX.tiles, onclick: () => {
      const t = { id: newId('l-'), title: 'New lesson', kind: 'lesson', x: 0, y: 0, w: 2, next: [], steps: [{ type: 'video' }] };
      if (from?.branch) t.branch = from.branch;
      open = t.id;
      joining = false;
      edit(() => add(c.tiles, t, from));
      panel.querySelector('.name')?.select();
    } }, '+ Lesson'),
    h('button', { disabled: c.branches.length >= MAX.branches || c.tiles.length >= MAX.tiles, onclick: () => {
      const label = { id: newId('b-'), title: 'New branch', steps: [] };
      const b = { id: newId('b-'), name: 'New branch', color: COLORS.find((x) => !c.branches.some((y) => y.color === x)) || COLORS[0] };
      open = label.id;
      joining = false;
      edit(() => addBranch(c, b, label));
      panel.querySelector('.name')?.select();
    } }, '+ Branch'),
    joining ? h('span', { class: 'joining' }, 'Tap a tile') : '');
  const cols = Math.min(COLS, across(c.tiles) + 2);
  const focus = mapBox.contains(document.activeElement) ? document.activeElement.dataset.id : '';
  const scroll = mapBox.scrollLeft;
  map = drawMap(mapBox, c, { cols, rows: Math.min(ROWS, down(c.tiles) + 1), tile: { dress: (el, t) => {
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', t.title || 'No name');
    el.setAttribute('aria-pressed', t.id === open);
    if (tileProblem(t)) el.classList.add('bad');
    if (t.id === open) {
      el.classList.add('open');
      el.append(h('i', { class: 'grip', 'aria-hidden': 'true' }), h('i', { class: 'plug', 'aria-hidden': 'true' }));
    } else if (joining) el.classList.add(from.next.includes(t.id) ? 'joined' : 'joinable');
  } } });
  mapBox.scrollLeft = scroll;
  if (focus) mapBox.querySelector(`[data-id="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
}

/* ---------- Dragging on the map ---------- */

let drag = null;
const tileAt = (x, y) => { const el = document.elementFromPoint(x, y)?.closest('.tile'); return el && mapBox.contains(el) ? el.dataset.id : ''; };

mapBox.addEventListener('pointerdown', (e) => {
  if (e.button || drag) return;
  const el = e.target.closest('.tile');
  if (!el) { if (e.target.closest('.map-in') && e.pointerType === 'mouse') show(''); return; }
  const mode = e.target.closest('.grip') ? 'size' : e.target.closest('.plug') ? 'link' : 'move';
  const id = el.dataset.id;
  // A finger on a tile that isn't open may be scrolling the page: only a tap counts there.
  drag = { id, mode, x: e.clientX, y: e.clientY, pointer: e.pointerId, still: e.pointerType === 'touch' && id !== open, on: false };
});
addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.pointer || drag.still) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.on && Math.hypot(dx, dy) < 6) return;
  const c = course(), t = c.tiles.find((o) => o.id === drag.id), u = map.unit();
  const el = mapBox.querySelector(`[data-id="${CSS.escape(drag.id)}"]`);
  if (!t || !el) { drag = null; return; }
  if (!drag.on) {
    drag.on = true;
    drag.ghost = drag.mode === 'link' ? document.createElementNS('http://www.w3.org/2000/svg', 'path') : h('div', { class: 'ghost' });
    if (drag.mode === 'link') { drag.ghost.setAttribute('class', 'pull'); map.inner.querySelector('.map-lines').append(drag.ghost); } else map.inner.append(drag.ghost);
    el.classList.add('dragging');
  }
  if (drag.mode === 'link') {
    const r = map.inner.getBoundingClientRect();
    drag.ghost.setAttribute('d', `M${(t.x + t.w / 2) * u} ${t.y * ROW + 8 + TALL}L${e.clientX - r.left} ${e.clientY - r.top}`);
    const over = tileAt(e.clientX, e.clientY);
    for (const x of mapBox.querySelectorAll('.tile')) x.classList.toggle('over', x.dataset.id === over && over !== drag.id);
    return;
  }
  let { x, y, w } = t;
  if (drag.mode === 'size') {
    w = Math.max(2, Math.min(COLS - x, t.w + Math.round(dx / u)));
  } else {
    el.style.transform = `translate(${dx}px, ${dy}px)`;
    x = Math.max(0, Math.min(COLS - w, x + Math.round(dx / u)));
    y = Math.max(0, Math.min(down(c.tiles), y + Math.round(dy / ROW)));
  }
  drag.to = { x, y, w };
  drag.ghost.style.cssText = `left:${x * u + 4}px;width:${w * u - 8}px;top:${y * ROW + 8}px`;
});
function drop(e) {
  if (!drag || e.pointerId !== drag.pointer) return;
  const d = drag;
  drag = null;
  if (e.type === 'pointercancel') { if (d.on) drawTiles(); return; }
  const c = course(), t = c.tiles.find((o) => o.id === d.id);
  if (!t) return;
  if (!d.on) {
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10) return;
    if (joining && tile() && t !== tile()) { edit(() => toggle(tile(), t)); return; }
    show(d.id);
    return;
  }
  if (d.mode === 'link') {
    const to = c.tiles.find((o) => o.id === tileAt(e.clientX, e.clientY));
    if (to && to !== t) edit(() => toggle(t, to)); else drawTiles();
    return;
  }
  open = d.id;
  if (d.to.x === t.x && d.to.y === t.y && d.to.w === t.w) { show(d.id); return; }
  edit(() => place(c.tiles, t, d.to.x, d.to.y, d.to.w));
}
addEventListener('pointerup', drop);
addEventListener('pointercancel', drop);
mapBox.addEventListener('keydown', (e) => {
  const c = course(), t = c?.tiles.find((o) => o.id === e.target.dataset?.id);
  if (!t) return;
  const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (by) { e.preventDefault(); open = t.id; edit(() => place(c.tiles, t, t.x + by[0], t.y + by[1])); }
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (joining && tile() && t !== tile()) edit(() => toggle(tile(), t)); else show(t.id); }
  if (e.key === 'Escape') show('');
});
addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !e.target.closest?.('input, textarea')) { e.preventDefault(); undo(); }
});

/* ---------- The panel ---------- */

let boxes = 0;
/* A box to type in. Each letter is kept at once; the panel isn't redrawn under the typing. */
function field(obj, key, label, { placeholder = label, long = false, list = null, after = null, cls = '' } = {}) {
  const k = `${++boxes}`;
  const set = (e) => { edit(() => { obj[key] = e.target.value; }, k); if (long) grow(e.target); after?.(); };
  const el = long ? h('textarea', { rows: 2, value: obj[key] || '', placeholder, 'aria-label': label, oninput: set, class: cls })
    : h('input', { value: obj[key] || '', placeholder, 'aria-label': label, oninput: set, class: cls });
  if (list) el.setAttribute('list', list);
  if (long) requestAnimationFrame(() => grow(el));
  return el;
}
const choose = (value, options, label, onpick) => h('select', { 'aria-label': label, onchange: (e) => edit(() => onpick(e.target.value)) },
  options.map(([v, name]) => h('option', { value: v, selected: v === value }, name)));
const check = (on, words, onpick) => h('label', { class: 'flag' }, h('input', { type: 'checkbox', checked: on, onchange: (e) => edit(() => onpick(e.target.checked)) }), words);
const swap = (list, i, j) => { [list[i], list[j]] = [list[j], list[i]]; };

function drawPanel() {
  const c = course(), t = tile();
  document.body.classList.toggle('sheet', !!t);
  if (!c) { panel.replaceChildren(); return; }
  panel.replaceChildren(...(t ? tilePanel(c, t) : coursePanel(c)).filter(Boolean));
}

function coursePanel(c) {
  return [
    h('div', { class: 'row' }, field(c, 'icon', 'Course icon', { placeholder: '🎵', cls: 'emoji' }), field(c, 'name', 'Course name', { cls: 'name' })),
    check(c.soon === true, 'Coming soon', (on) => { c.soon = on; }),
    h('h2', {}, 'Branches'),
    ...c.branches.map((b, i) => h('div', { class: 'row' },
      h('input', { type: 'color', value: b.color, 'aria-label': `Colour, ${b.name}`, onchange: (e) => edit(() => { b.color = e.target.value; }) }),
      field(b, 'name', `Branch ${i + 1}`),
      confirmButton('✕', 'Delete?', () => edit(() => { c.branches.splice(i, 1); for (const t of c.tiles) if (t.branch === b.id) delete t.branch; })))),
    h('div', { class: 'row end' }, confirmButton('Delete course', 'Delete all of it?', () => edit(() => { draft.courses.splice(draft.courses.indexOf(c), 1); tab = draft.courses[0]?.id || ''; }))),
  ];
}

function tilePanel(c, t) {
  const named = new Map(c.tiles.map((x) => [x.id, x]));
  return [
    h('div', { class: 'row' }, field(t, 'icon', 'Icon', { placeholder: '🙂', cls: 'emoji' }), field(t, 'title', 'Name', { cls: 'name' }),
      h('button', { class: 'icon', 'aria-label': 'Close', onclick: () => show('') }, '✕')),
    h('div', { class: 'row' },
      choose(t.kind, KINDS.map((k) => [k, KIND_NAMES[k]]), 'Kind', (v) => { t.kind = v; }),
      choose(t.branch || '', [['', 'No branch'], ...c.branches.map((b) => [b.id, b.name])], 'Branch', (v) => { if (v) t.branch = v; else delete t.branch; }),
      t.kind === 'label' ? null : check(t.soon === true, 'Coming soon', (on) => { t.soon = on; })),
    h('h2', {}, 'Leads to'),
    h('div', { class: 'chips' }, t.next.map((id) => h('span', { class: 'chip' }, named.get(id)?.title || '',
      h('button', { class: 'icon', 'aria-label': `Part from ${named.get(id)?.title}`, onclick: () => edit(() => toggle(t, named.get(id))) }, '✕'))),
      h('button', { class: joining ? 'primary' : '', onclick: () => { joining = !joining; drawTiles(); drawPanel(); } }, joining ? 'Done' : 'Connect')),
    ...(t.kind === 'label' ? [] : [
      h('h2', {}, 'Steps'),
      ...t.steps.map((s, i) => stepCard(t, s, i)),
      h('div', { class: 'chips adds' }, Object.entries(STEP_NAMES).map(([type, name]) => h('button', { disabled: t.steps.length >= MAX.steps, onclick: () => edit(() => t.steps.push(newStep(type))) }, name))),
    ]),
    h('div', { class: 'row end' },
      h('button', { disabled: c.tiles.length >= MAX.tiles, onclick: () => {
        const copy = { ...clone(t), id: newId('l-'), title: `${t.title} copy`.slice(0, 60), next: [], y: ROWS };
        open = copy.id;
        edit(() => { c.tiles.push(copy); place(c.tiles, copy, t.x, t.y + 1); });
      } }, 'Duplicate'),
      confirmButton('Delete', 'Delete it?', () => { open = ''; joining = false; edit(() => remove(c.tiles, t)); })),
  ];
}

const newStep = (type) => ({ type, ...{ question: { text: '', answers: [{ text: '', right: true }, { text: '' }] }, neck: { text: '', shape: 'xxxxxx' }, music: { tune: '' }, mic: { check: 'notes', notes: '' } }[type] });

function stepCard(t, s, i) {
  const why = h('small', { class: 'why' });
  const look = () => { const bad = stepProblem(s); why.textContent = bad; card.classList.toggle('bad', !!bad); };
  const f = (key, label, more = {}) => field(s, key, label, { ...more, after: look });
  const neck = () => makeNeck(s.shape || 'xxxxxx', (v) => { edit(() => { s.shape = v; }, 'neck' + i + t.id); look(); }).el;
  const NOTES = 'E2 A2, or C3+E3+G3 together';
  const parts = {
    video: () => [f('title', 'Title'), f('link', 'Video link', { placeholder: 'https://youtu.be/…  or  /videos/…' })],
    words: () => [f('title', 'Title'), f('text', 'Words', { long: true }), h('div', { class: 'row' }, f('pic', 'Picture'), pickPicture(s))],
    question: () => [f('title', 'Title'), f('text', 'Question'), f('play', 'Notes to play', { placeholder: `Notes to play: ${NOTES}` }),
      ...s.answers.map((a, n) => h('div', { class: 'row answer' },
        h('input', { type: 'radio', name: `right-${i}`, checked: a.right === true, 'aria-label': `Answer ${n + 1} is right`, onchange: () => { edit(() => { for (const x of s.answers) delete x.right; a.right = true; }); } }),
        field(a, 'text', `Answer ${n + 1}`, { after: look }), field(a, 'play', `Answer ${n + 1} notes`, { placeholder: 'Notes', after: look }),
        s.answers.length > 2 ? h('button', { class: 'icon', 'aria-label': `Delete answer ${n + 1}`, onclick: () => edit(() => { s.answers.splice(n, 1); }) }, '✕') : null)),
      s.answers.length < MAX.answers ? h('button', { onclick: () => edit(() => { s.answers.push({ text: '' }); }) }, '+ Answer') : null],
    neck: () => [f('title', 'Title'), f('text', 'What to find'), neck()],
    music: () => [f('title', 'Title'), f('text', 'What to do'), s.tune ? glance(s.tune) : null,
      h('div', { class: 'row' }, h('button', { onclick: async () => takeTune(s, await pickTune()) }, s.tune ? 'Another tune' : 'From Notation Station'), s.from ? origin(s.from, (file) => takeTune(s, file)) : null),
      s.tune ? choose(s.on || '', [['', 'Just the music'], ...ALONG.map((k) => [k, ALONG_NAMES[k]])], 'Play along', (v) => { if (v) s.on = v; else { delete s.on; delete s.wait; } }) : null,
      s.on ? check(s.wait === true, 'Waits for each note they play', (on) => { if (on) s.wait = true; else delete s.wait; }) : null,
      s.tune ? opens(s) : null],
    mic: () => [f('title', 'Title'), choose(s.check, MIC.map((m) => [m, MIC_NAMES[m]]), 'Listen for', (v) => { s.check = v; if (v === 'chord') s.shape ||= 'xxxxxx'; if (v === 'strum') s.bpm ||= 80; }),
      f('text', 'What to say'),
      s.check === 'notes' ? f('notes', 'Notes', { placeholder: 'E2 A2 D3' }) : null,
      s.check === 'chord' ? neck() : null,
      s.check === 'strum' ? h('label', { class: 'flag' }, h('input', { type: 'number', min: 40, max: 200, value: s.bpm || 80, 'aria-label': 'Beats a minute', onchange: (e) => edit(() => { s.bpm = Number(e.target.value); }) }), 'beats a minute') : null],
    page: () => [f('title', 'Button'), f('text', 'Words'), f('link', 'Page', { placeholder: '/museum/', list: 'pages' }), h('datalist', { id: 'pages' }, PAGES.map((p) => h('option', { value: p })))],
  }[s.type];
  const card = h('section', { class: 'step-card' },
    h('div', { class: 'row head' }, h('strong', {}, STEP_NAMES[s.type]),
      h('button', { class: 'icon', 'aria-label': `Move step ${i + 1} earlier`, disabled: i === 0, onclick: () => edit(() => swap(t.steps, i, i - 1)) }, '▲'),
      h('button', { class: 'icon', 'aria-label': `Move step ${i + 1} later`, disabled: i === t.steps.length - 1, onclick: () => edit(() => swap(t.steps, i, i + 1)) }, '▼'),
      h('button', { class: 'icon', 'aria-label': `Delete step ${i + 1}`, onclick: () => edit(() => { t.steps.splice(i, 1); }) }, '✕')),
    parts(), why);
  look();
  return card;
}

/* One of Kyle's tunes for a step: with its own instrument to play along on, when it has tab or fingerings. */
async function takeTune(s, file) {
  if (!file) return;
  const { tune, from } = file, text = await pack(tune);
  edit(() => { if (!s.tune && (tune.tab || tune.holes)) s.on = 'own'; for (const is of ['song', 'chart']) if (s[is] && !shows[is](tune)) delete s[is]; Object.assign(s, { tune: text, from, title: s.title || tune.title }); });
}
/* What it opens on, when the tune has words or chords as well as its music. */
const shows = { song: (tune) => singer(tune) !== null, chart: (tune) => chordsIn(tune).length > 0 };
function opens(s) {
  const el = h('div');
  unpack(s.tune).then((tune) => {
    const others = [['song', 'Opens on the words'], ['chart', 'Opens on the chord chart']].filter(([is]) => shows[is](tune));
    if (others.length) el.append(choose(others.find(([is]) => s[is])?.[0] || '', [['', 'Opens on the music'], ...others], 'Opens on', (v) => { delete s.song; delete s.chart; if (v) s[v] = true; }));
  }, () => {});
  return el;
}
/* What a tune's text holds. */
function glance(text) {
  const el = h('div', { class: 'glance' });
  unpack(text).then((tune) => el.append(mini(tune), tune.title || 'Untitled'), () => {});
  return el;
}

function pickPicture(s) {
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => {
    if (!file.files[0]) return;
    status = 'Adding the picture…';
    drawBar();
    try { const pic = await uploadPicture(file.files[0]); edit(() => { s.pic = pic; }); } catch (e) { status = e.message; drawBar(); }
  } });
  return h('span', {}, file, h('button', { onclick: () => file.click() }, 'Upload'));
}

app.replaceChildren(h('h1', {}, 'Courses'));
start();
