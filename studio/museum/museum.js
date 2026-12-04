/* Museum (/studio/museum/): Kyle's own words and pictures in the Instrument Museum.
   - On the left: the entrance, each room (picking one opens its instruments under it), the
     families, the audio tour and the quiz. A dot marks what has changed.
   - On the right, the words for the one picked. Each field starts as the museum's own words;
     ↺ puts them back. Emptying a field puts them back too.
   - An instrument can have a picture of Kyle's own for its placard, in place of the museum's
     photograph or drawing: drawn afresh at most 1200 px across, as a JPEG, which leaves behind
     what a camera or phone keeps in the file (the time, the place, the device), and uploaded
     straight away (/studio/api/live/pic/).
   Only what differs from the museum's own words is kept (museum/clean.js says what it may hold).
   Kept on this device as a draft ("Preview draft" shows it in the museum, in this browser only);
   "Publish to site" puts it in the museum right away (/api/live/museum.json, see
   worker/index.js), and "Download" saves museum.json, the same file tools/pull_live.py writes to
   museum/museum.json. */

import { h, grow } from '../dom.js';
import { ROOMS, EXHIBITS, GROUPS } from '/museum/data.js';
import { STOPS } from '/museum/tour.js';
import { QUESTIONS } from '/museum/quiz.js';
import { art } from '/museum/art.js';
import { PHOTOS, url } from '/museum/media.js';
import { cleanMuseum, LIMITS, MAX_FACTS } from '/museum/clean.js';

const app = document.getElementById('app');
const DRAFT_KEY = 'studio-museum-draft';   // /museum/?preview reads this too
const PICK_KEY = 'studio-museum-pick';
const TITLE = 'Instrument Museum';
const TAGLINE = 'Walk the rooms. Play everything.';

let site = null;      // what is on the site now
let draft = null;     // what is being written
let status = '';
let pick = load(PICK_KEY) || 'entrance';

function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function save(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
const clone = (o) => JSON.parse(JSON.stringify(o));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const keep = () => save(DRAFT_KEY, same(draft, site) ? null : JSON.stringify(draft));
const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');
const roomOf = (id) => ROOMS.find((r) => r.id === id);
const exOf = (id) => EXHIBITS.find((e) => e.id === id);

/* ---------- Load, publish, download ---------- */

async function start() {
  let c = null;
  for (const u of ['/api/live/museum.json', '/museum/museum.json']) {
    try {
      const r = await fetch(u, { cache: 'no-store' });
      if (r.ok) { c = await r.json(); break; }
    } catch (e) {}
  }
  site = normal(c);
  let mine = null;
  try { mine = JSON.parse(load(DRAFT_KEY) || 'null'); } catch (e) {}
  draft = mine ? normal(mine) : clone(site);
  keep();
  if (!place(pick)) pick = 'entrance';
  render();
}

function normal(c) {
  const d = cleanMuseum(c || {});
  return typeof d === 'string' ? {} : d;
}

async function publish() {
  const body = cleanMuseum(draft);
  if (typeof body === 'string') { status = body; render(); return; }
  status = 'Publishing…';
  render();
  try {
    const r = await fetch('/studio/api/live/museum', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) {
      let why = '';
      try { why = (await r.json()).error || ''; } catch (e) {}
      throw new Error(r.status === 401 ? 'Sign in again' : `Could not publish (${why || r.status})`);
    }
    site = clone(body);
    draft = clone(site);
    keep();
    status = 'Published';
  } catch (e) {
    status = e.message;
  }
  render();
}

function download() {
  const body = cleanMuseum(draft);
  if (typeof body === 'string') { status = body; render(); return; }
  const blob = new Blob([JSON.stringify(body, null, 1) + '\n'], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: 'museum.json' });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ---------- The changes ---------- */

/* draft[group][id][field], or draft[field] when there is no group. */
function get(group, id, field) {
  return group ? draft[group]?.[id]?.[field] : draft[field];
}

/* Set a change; the museum's own words (or nothing) take it away. */
function put(group, id, field, value, original) {
  const empty = value == null || (Array.isArray(value) ? !value.some((t) => t.trim()) : !String(value).trim());
  const off = empty || same(value, original);
  if (!group) {
    if (off) delete draft[field]; else draft[field] = value;
    return;
  }
  const g = draft[group] || (draft[group] = {});
  const o = g[id] || (g[id] = {});
  if (off) delete o[field]; else o[field] = value;
  if (field === 'pic' && off) delete o.alt;
  if (!Object.keys(o).length) delete g[id];
  if (!Object.keys(g).length) delete draft[group];
}

const changedIn = (group, id) => !!draft[group]?.[id];

/* ---------- Picture ---------- */

async function decode(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) {}
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } catch (e) {
    throw new Error('Could not read that picture');
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function shrink(file) {
  const bmp = await decode(file);
  const bw = bmp.naturalWidth || bmp.width;
  const bh = bmp.naturalHeight || bmp.height;
  const scale = Math.min(1, 1200 / Math.max(bw, bh));
  const w = Math.max(1, Math.round(bw * scale));
  const ht = Math.max(1, Math.round(bh * scale));
  const canvas = h('canvas', { width: w, height: ht });
  const g = canvas.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, w, ht);
  g.drawImage(bmp, 0, 0, w, ht);
  for (const q of [0.85, 0.75, 0.6, 0.45]) {
    const blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', q));
    if (blob && blob.size <= 1.4 * 1024 * 1024) return blob;
  }
  throw new Error('That picture is too big');
}

async function addPicture(ex, file) {
  if (!file) return;
  status = 'Adding the picture…';
  render();
  try {
    const id = hex(8);
    const r = await fetch(`/studio/api/live/pic/${id}.jpg`, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: await shrink(file) });
    if (!r.ok) {
      let why = '';
      try { why = (await r.json()).error || ''; } catch (e) {}
      throw new Error(r.status === 401 ? 'Sign in again' : `Could not add the picture (${why || r.status})`);
    }
    put('exhibits', ex.id, 'pic', `/api/live/pic/${id}.jpg`, '');
    status = '';
    keep();
  } catch (e) {
    status = e.message;
  }
  render();
}

/* ---------- Fields ---------- */

function changed() { keep(); status = ''; render(); }

/* While typing: the draft, the bar and the list, without redrawing the box being typed in. */
function soft() {
  keep();
  status = '';
  app.querySelector('.mu-actions')?.replaceWith(actions());
  app.querySelector('.status')?.replaceWith(statusLine());
  app.querySelector('.mu-list')?.replaceWith(list());
}

/* A field: the museum's own words until changed; ↺ puts them back. */
function field(label, group, id, name, original, { long = false, max } = {}) {
  const now = get(group, id, name);
  const value = now ?? original;
  const box = h(long ? 'textarea' : 'input', {
    class: 'mu-input', value, placeholder: original, 'aria-label': label, rows: long ? 3 : null,
    oninput: (e) => {
      put(group, id, name, e.target.value, original);
      if (long) grow(e.target);
      const over = e.target.value.trim().length > max;
      e.target.classList.toggle('over', over);
      wrap.querySelector('.mu-undo').hidden = get(group, id, name) == null;
      soft();
    },
    onblur: (e) => { if (!e.target.value.trim()) { e.target.value = original; } },
  });
  box.spellcheck = true;
  if (long) requestAnimationFrame(() => grow(box));
  const wrap = h('label', { class: 'mu-field' },
    h('span', { class: 'mu-label' }, label,
      h('button', { class: 'icon mu-undo', type: 'button', title: 'Put back the museum’s words', 'aria-label': `${label}: put back the museum’s words`, hidden: now == null || !original,
        onclick: (e) => { e.preventDefault(); put(group, id, name, null, original); changed(); } }, '↺')),
    box);
  return wrap;
}

function factsField(ex) {
  const original = ex.facts;
  const now = get('exhibits', ex.id, 'facts');
  const facts = [...(now ?? original)];
  const commit = () => put('exhibits', ex.id, 'facts', facts.map((t) => t.trim()).filter(Boolean), original);
  const rows = facts.map((t, i) => {
    const box = h('textarea', {
      class: 'mu-input', value: t, rows: 1, 'aria-label': `Fact ${i + 1}`,
      oninput: (e) => { facts[i] = e.target.value; grow(e.target); e.target.classList.toggle('over', e.target.value.trim().length > LIMITS.exhibit.fact); commit(); soft(); },
    });
    requestAnimationFrame(() => grow(box));
    return h('li', {}, box,
      h('button', { class: 'icon', type: 'button', title: 'Move up', 'aria-label': `Fact ${i + 1}: move up`, disabled: i === 0,
        onclick: () => { [facts[i - 1], facts[i]] = [facts[i], facts[i - 1]]; commit(); changed(); } }, '↑'),
      h('button', { class: 'icon', type: 'button', title: 'Take it off', 'aria-label': `Fact ${i + 1}: take it off`,
        onclick: () => { facts.splice(i, 1); if (!facts.some((x) => x.trim())) facts.push(' '); commit(); changed(); } }, '✕'));
  });
  return h('div', { class: 'mu-field' },
    h('span', { class: 'mu-label' }, 'Placard',
      h('button', { class: 'icon mu-undo', type: 'button', title: 'Put back the museum’s words', 'aria-label': 'Placard: put back the museum’s words', hidden: now == null,
        onclick: () => { put('exhibits', ex.id, 'facts', null, original); changed(); } }, '↺')),
    h('ol', { class: 'mu-facts' }, rows),
    facts.length < MAX_FACTS ? h('button', { class: 'mu-add', type: 'button', onclick: () => {
      draft.exhibits = draft.exhibits || {};
      const o = draft.exhibits[ex.id] || (draft.exhibits[ex.id] = {});
      o.facts = [...facts, ''];
      render();
      const all = app.querySelectorAll('.mu-facts textarea');
      all[all.length - 1]?.focus();
    } }, '+ Add a fact') : null);
}

function pictureField(ex) {
  const pic = get('exhibits', ex.id, 'pic');
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true, 'aria-label': 'Picture file', onchange: (e) => addPicture(ex, e.target.files[0]) });
  return h('div', { class: 'mu-field' },
    h('span', { class: 'mu-label' }, 'Picture'),
    h('div', { class: 'mu-pic' },
      pic ? h('img', { src: pic, alt: '' }) : PHOTOS[ex.id] ? h('img', { src: url(PHOTOS[ex.id].file), alt: '' }) : h('span', { class: 'mu-art', innerHTML: art(ex.id, ex.name) }),
      h('button', { type: 'button', onclick: () => file.click() }, pic ? 'Change picture' : 'Use my own picture'),
      pic ? h('button', { class: 'danger', type: 'button', onclick: () => { put('exhibits', ex.id, 'pic', null, ''); changed(); } }, 'Take it off') : null,
      file),
    pic ? field('What the picture shows', 'exhibits', ex.id, 'alt', '', { max: LIMITS.exhibit.alt }) : null);
}

/* ---------- The places to edit ---------- */

/* What `pick` names: entrance, room:<id>, ex:<id>, families, tour, quiz. */
function place(p) {
  if (['entrance', 'families', 'tour', 'quiz'].includes(p)) return p;
  const [k, id] = String(p).split(':');
  if (k === 'room' && roomOf(id)) return p;
  if (k === 'ex' && exOf(id)) return p;
  return null;
}
const pickRoom = () => (pick.startsWith('room:') ? pick.slice(5) : pick.startsWith('ex:') ? exOf(pick.slice(3)).room : null);

function choose(p) {
  pick = p;
  save(PICK_KEY, p);
  render();
  if (matchMedia('(max-width: 760px)').matches) app.querySelector('.mu-edit')?.scrollIntoView({ block: 'start' });
}

function item(p, label, isChanged, { cls = '', hue = null } = {}) {
  return h('li', {}, h('button', {
    class: `mu-item ${cls}` + (p === pick ? ' on' : ''), 'aria-current': p === pick ? 'true' : null, onclick: () => choose(p),
    style: hue ? `--hue:${hue}` : null,
  }, h('span', {}, label), isChanged ? h('span', { class: 'mu-dot', title: 'Changed', 'aria-label': 'changed' }) : null));
}

function list() {
  const open = pickRoom();
  const ch = changedIn;
  const items = [item('entrance', 'Entrance', draft.title != null || draft.tagline != null)];
  for (const r of ROOMS) {
    const name = get('rooms', r.id, 'name') || r.name;
    const exs = EXHIBITS.filter((e) => e.room === r.id);
    items.push(item(`room:${r.id}`, name, ch('rooms', r.id) || exs.some((e) => ch('exhibits', e.id)), { cls: 'room', hue: get('rooms', r.id, 'hue') || r.hue }));
    if (open === r.id) for (const e of exs) items.push(item(`ex:${e.id}`, get('exhibits', e.id, 'name') || e.name, ch('exhibits', e.id), { cls: 'ex' }));
  }
  items.push(item('families', 'Families', !!draft.families));
  items.push(item('tour', 'Audio tour', !!draft.tour));
  items.push(item('quiz', 'Quiz', !!draft.quiz));
  return h('ol', { class: 'mu-list' }, items);
}

function entrance() {
  return h('section', { class: 'mu-edit' },
    h('h2', {}, 'Entrance'),
    field('Title', null, null, 'title', TITLE, { max: LIMITS.title }),
    field('Under the title', null, null, 'tagline', TAGLINE, { max: LIMITS.tagline }));
}

function room(r) {
  const hue = get('rooms', r.id, 'hue') || r.hue;
  return h('section', { class: 'mu-edit' },
    h('h2', {}, get('rooms', r.id, 'name') || r.name),
    field('Name', 'rooms', r.id, 'name', r.name, { max: LIMITS.room.name }),
    field('On the wall', 'rooms', r.id, 'intro', r.intro, { long: true, max: LIMITS.room.intro }),
    h('label', { class: 'mu-field' },
      h('span', { class: 'mu-label' }, 'Colour',
        h('button', { class: 'icon mu-undo', type: 'button', title: 'Put back the museum’s colour', 'aria-label': 'Colour: put back the museum’s colour', hidden: !get('rooms', r.id, 'hue'),
          onclick: (e) => { e.preventDefault(); put('rooms', r.id, 'hue', null, r.hue); changed(); } }, '↺')),
      h('input', { type: 'color', class: 'mu-colour', value: hue.toLowerCase(), 'aria-label': 'Colour',
        onchange: (e) => { put('rooms', r.id, 'hue', e.target.value.toUpperCase(), r.hue); changed(); } })),
    h('div', { class: 'mu-field' }, h('span', { class: 'mu-label' }, 'Instruments'),
      h('div', { class: 'mu-exs' }, EXHIBITS.filter((e) => e.room === r.id).map((e) => h('button', { type: 'button', class: 'mu-ex', onclick: () => choose(`ex:${e.id}`) },
        h('span', { class: 'mu-art', innerHTML: art(e.id, e.name) }), get('exhibits', e.id, 'name') || e.name)))));
}

function exhibit(ex) {
  return h('section', { class: 'mu-edit' },
    h('div', { class: 'mu-head' },
      h('button', { class: 'back', type: 'button', onclick: () => choose(`room:${ex.room}`) }, `‹ ${get('rooms', ex.room, 'name') || roomOf(ex.room).name}`),
      h('a', { class: 'back', href: `/museum/?preview#${ex.id}`, target: '_blank', rel: 'noopener' }, 'Open it ↗')),
    h('h2', {}, get('exhibits', ex.id, 'name') || ex.name),
    field('Name', 'exhibits', ex.id, 'name', ex.name, { max: LIMITS.exhibit.name }),
    factsField(ex),
    field('My note', 'exhibits', ex.id, 'note', '', { long: true, max: LIMITS.exhibit.note }),
    pictureField(ex));
}

function families() {
  return h('section', { class: 'mu-edit' },
    h('h2', {}, 'Families'),
    GROUPS.map((g) => h('fieldset', { class: 'mu-group' },
      h('legend', {}, get('families', g.id, 'name') || g.name),
      field('Name', 'families', g.id, 'name', g.name, { max: LIMITS.family.name }),
      field('On the button', 'families', g.id, 'short', g.short, { max: LIMITS.family.short }),
      field('About', 'families', g.id, 'about', g.about, { long: true, max: LIMITS.family.about }))));
}

function tour() {
  return h('section', { class: 'mu-edit' },
    h('h2', {}, 'Audio tour'),
    STOPS.map((st, i) => h('fieldset', { class: 'mu-group' },
      h('legend', {}, `${i + 1}. ${get('exhibits', st.id, 'name') || exOf(st.id).name}`),
      field('What the guide says', 'tour', st.id, 'say', st.say, { long: true, max: LIMITS.tour.say }),
      field('Listen for', 'tour', st.id, 'listen', st.listen, { long: true, max: LIMITS.tour.listen }))));
}

function quiz() {
  return h('section', { class: 'mu-edit' },
    h('h2', {}, 'Quiz'),
    QUESTIONS.map((q, i) => h('fieldset', { class: 'mu-group' },
      h('legend', {}, `${i + 1}. ${get('rooms', q.room, 'name') || roomOf(q.room).name}`),
      field('Question', 'quiz', q.room, 'ask', q.ask, { max: LIMITS.quiz.ask }),
      field('After it’s answered', 'quiz', q.room, 'why', q.why, { long: true, max: LIMITS.quiz.why }))));
}

function editor() {
  if (pick === 'entrance') return entrance();
  if (pick === 'families') return families();
  if (pick === 'tour') return tour();
  if (pick === 'quiz') return quiz();
  if (pick.startsWith('room:')) return room(roomOf(pick.slice(5)));
  return exhibit(exOf(pick.slice(3)));
}

/* ---------- The page ---------- */

function previewHref() {
  if (pick.startsWith('ex:')) return `/museum/?preview#${pick.slice(3)}`;
  if (pick.startsWith('room:')) return `/museum/?preview#room/${pick.slice(5)}`;
  if (pick === 'tour') return '/museum/?preview#tour/1';
  if (pick === 'quiz') return '/museum/?preview#quiz';
  if (pick === 'families') return `/museum/?preview#compare/${GROUPS[0].id}`;
  return '/museum/?preview';
}

function actions() {
  const pending = !same(draft, site);
  const bad = typeof cleanMuseum(draft) === 'string';
  return h('div', { class: 'bar mu-actions' },
    h('button', { class: 'primary', disabled: !pending || bad, onclick: publish }, 'Publish to site'),
    pending ? h('a', { class: 'back', href: previewHref(), target: '_blank', rel: 'noopener' }, 'Preview draft ↗') : null,
    pending ? h('button', { onclick: () => { draft = clone(site); changed(); } }, 'Discard changes') : null,
    h('button', { onclick: download }, 'Download'));
}

function statusLine() {
  const pending = !same(draft, site);
  const bad = cleanMuseum(draft);
  const problem = typeof bad === 'string' ? bad : '';
  return h('p', { class: 'status' + (pending ? ' draft' : '') + (problem ? ' bad' : '') },
    status || problem || (pending ? 'Not published yet' : ''));
}

function render() {
  const active = document.activeElement;
  const focus = active && active.getAttribute('aria-label');
  const caret = active && 'selectionStart' in active ? [active.selectionStart, active.selectionEnd] : null;
  const top = h('div', { class: 'bar' }, h('h1', {}, 'Museum'),
    h('span', { class: 'grow' }), h('a', { class: 'back', href: '/museum/', target: '_blank', rel: 'noopener' }, 'Open the museum ↗'));
  if (!draft) { app.replaceChildren(top, h('p', { class: 'status' }, 'Loading…')); return; }

  app.replaceChildren(top, actions(), statusLine(),
    h('div', { class: 'mu' },
      h('aside', { class: 'mu-side' }, list()),
      editor()));

  if (focus) {
    const el = [...app.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === focus);
    if (el) {
      el.focus();
      if (caret && 'setSelectionRange' in el) { try { el.setSelectionRange(...caret); } catch (e) {} }
    }
  }
}

render();
start();
