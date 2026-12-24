/* The Music Library in the studio (see /library/ and library/README.md).
   - Shelves: rename, recolor, move, add, delete. A shelf's tracks play in the order shown.
   - Tracks: move up and down, edit the credit, put on shelves, listen, take away.
   - Removed: what the repo's library.json or the site has that the draft doesn't; Put back
     returns it.
   - New: recordings waiting in the repo (library/new.json) that the site doesn't have yet;
     listen, then Add (or Add all) puts them in the draft, to publish. Remove passes on one:
     its id goes in the draft's passed, it moves to Removed (Put back undoes it), and once
     published the nightly backup takes it out of the repo.
   - + Recording uploads an MP3 right away (/studio/api/live/library/<id>.mp3); it plays on the
     site once the library is published with it. Make it the README's way first (loudness, VBR).
   - Kept on this device as a draft; "Publish to site" puts it on the library right away
     (/api/live/library.json, checked by cleanLibrary in library/clean.js), and "Download"
     saves library.json, the same file tools/pull_live.py writes to library/library.json. */

import { h, confirmButton } from '../dom.js';
import { cleanLibrary, uploadOf } from '../../library/clean.js';

const app = document.getElementById('app');
const DRAFT_KEY = 'studio-library-draft';
const TAB_KEY = 'studio-library-tab';
const ALL = '', REMOVED = '~removed', NEW = '~new';
export const LICENSES = ['public domain', 'CC0', 'CC BY 4.0', 'CC BY-SA 4.0', 'CC BY 3.0', 'CC BY-SA 3.0', 'CC BY-SA 2.0'];
const PALETTE = ['#E8A87C', '#C3B1E1', '#9DB58C', '#F2C14E', '#8FC1D4', '#B7C9E2', '#E3B5A4', '#D9B26F'];
// The page's own colors for the shelves it started with (library/library.js).
const COLORS = {
  marches: '#E8A87C', stories: '#C3B1E1', animals: '#9DB58C', beat: '#F2C14E',
  instruments: '#8FC1D4', quiet: '#B7C9E2', roots: '#E3B5A4', orchestra: '#D9B26F',
};

let site = null;     // what is on the site now
let repo = null;     // the repo's library.json
let waiting = [];    // the repo's new.json: recordings to listen to and add
let draft = null;    // what is being edited
let status = '';
let tab = load(TAB_KEY) ?? ALL;
let fresh = null;    // aria-label to focus after the next render
let playing = null;  // id of the track being listened to
const player = new Audio();
player.preload = 'none';
player.addEventListener('ended', () => { playing = null; render(); });

function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function save(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
const clone = (o) => JSON.parse(JSON.stringify(o));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function unpacked(c) {
  return {
    shelves: (c.shelves || []).map((s) => ({ id: s.id, name: s.name || '', color: s.color || COLORS[s.id] || '' })),
    tracks: (c.tracks || []).map((t) => ({ ...t, shelves: [...(t.shelves || [])] })),
    passed: [...(c.passed || [])],
  };
}
/* The file as the page reads it. */
function packed(d) {
  const out = {
    shelves: d.shelves.map((s) => {
      const o = { id: s.id, name: s.name.trim() };
      if (s.color && s.color !== COLORS[s.id]) o.color = s.color;
      return o;
    }),
    tracks: d.tracks.map((t) => {
      const o = { id: t.id, file: t.file, title: (t.title || '').trim(), composer: (t.composer || '').trim(), by: (t.by || '').trim(),
        license: (t.license || '').trim(), source: (t.source || '').trim() };
      if (t.era) o.era = t.era;
      o.shelves = t.shelves.filter((id) => d.shelves.some((s) => s.id === id));
      o.secs = t.secs;
      return o;
    }),
  };
  // One the backup has taken out of new.json needn't be named any more.
  const passed = waiting.map((t) => t.id).filter((id) => (d.passed || []).includes(id) && !d.tracks.some((t) => t.id === id));
  if (passed.length) out.passed = passed;
  return out;
}
const keep = () => save(DRAFT_KEY, same(packed(draft), packed(site)) ? null : JSON.stringify(draft));

/* What is wrong with a track, or ''. The Worker checks the same before it publishes. */
function problem(t) {
  const r = cleanLibrary({ shelves: packed(draft).shelves.map((s) => ({ ...s, name: s.name || 'x' })), tracks: [packed({ shelves: draft.shelves, tracks: [t] }).tracks[0]] });
  if (typeof r !== 'string') return '';
  const why = r.split(':')[0];
  return ({
    'a track has no title': 'Needs a title', 'no composer': 'Needs a composer', 'no performer': 'Needs who plays it',
    'not a free license': 'Needs a free license', 'no source link': 'Needs the https link it came from',
    'no length': 'Needs its length', 'not on a shelf': 'Put it on a shelf', 'no recording': 'No recording',
  })[why] || r;
}
const shelfProblem = (s) => (s.name.trim() ? '' : 'Needs a name');

const src = (t) => (uploadOf(t.file) ? t.file : `/library/audio/${t.file}`);
const time = (s) => { s = Math.max(0, Math.round(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

async function getJson(u) {
  try {
    const r = await fetch(u, { cache: 'no-store' });
    if (r.ok) return await r.json();
  } catch (e) {}
  return null;
}

async function start() {
  repo = (await getJson('/library/library.json')) || { shelves: [], tracks: [] };
  waiting = unpacked((await getJson('/library/new.json')) || {}).tracks;
  site = unpacked((await getJson('/api/live/library.json')) || repo);
  let mine = null;
  try { mine = JSON.parse(load(DRAFT_KEY) || 'null'); } catch (e) {}
  draft = mine && Array.isArray(mine.tracks) && Array.isArray(mine.shelves) ? mine : clone(site);
  render();
}

async function publish() {
  const body = packed(draft);
  status = 'Publishing…';
  render();
  try {
    const r = await fetch('/studio/api/live/library', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) {
      let why = '';
      try { why = (await r.json()).error || ''; } catch (e) {}
      throw new Error(r.status === 401 ? 'Sign in again' : `Could not publish (${why || r.status})`);
    }
    site = unpacked(body);
    draft = clone(site);
    keep();
    status = 'Published';
  } catch (e) {
    status = e.message;
  }
  render();
}

function download() {
  const { shelves, tracks } = packed(draft);
  const blob = new Blob([JSON.stringify({ shelves, tracks }, null, 1) + '\n'], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: 'library.json' });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function changed() { keep(); status = ''; render(); }

/* ---------- Shelves ---------- */

function addShelf() {
  const id = 's' + Date.now().toString(36);
  const used = new Set(draft.shelves.map((s) => s.color));
  draft.shelves.push({ id, name: '', color: PALETTE.find((c) => !used.has(c)) || PALETTE[draft.shelves.length % PALETTE.length] });
  tab = id;
  save(TAB_KEY, id);
  fresh = 'Shelf name';
  changed();
}

function moveShelf(s, by) {
  const i = draft.shelves.indexOf(s), j = i + by;
  if (j < 0 || j >= draft.shelves.length) return;
  [draft.shelves[i], draft.shelves[j]] = [draft.shelves[j], draft.shelves[i]];
  fresh = by < 0 ? 'Move shelf left' : 'Move shelf right';
  changed();
}

function deleteShelf(s) {
  draft.shelves = draft.shelves.filter((x) => x !== s);
  for (const t of draft.tracks) t.shelves = t.shelves.filter((id) => id !== s.id);
  tab = ALL;
  save(TAB_KEY, ALL);
  changed();
}

/* ---------- Tracks ---------- */

/* Moves a track past the one before or after it in the list shown. */
function moveTrack(t, list, by) {
  const k = list.indexOf(t), other = list[k + by];
  if (!other) return;
  const i = draft.tracks.indexOf(t), j = draft.tracks.indexOf(other);
  draft.tracks.splice(i, 1);
  draft.tracks.splice(j, 0, t);
  fresh = `${by < 0 ? 'Move up' : 'Move down'}, ${t.title}`;
  changed();
}

function removeTrack(t) {
  if (playing === t.id) { player.pause(); playing = null; }
  draft.tracks = draft.tracks.filter((x) => x !== t);
  changed();
}

/* Tracks the repo or the site has that the draft doesn't, and new ones passed on. */
function removed() {
  const have = new Set(draft.tracks.map((t) => t.id));
  const out = new Map();
  for (const t of [...site.tracks, ...unpacked(repo).tracks, ...waiting.filter(isPassed)]) if (!have.has(t.id) && !out.has(t.id)) out.set(t.id, t);
  return [...out.values()];
}

const isPassed = (t) => (draft.passed || []).includes(t.id);

/* Recordings waiting to be added. Once published, taking one away puts it under Removed. */
function unheard() {
  const have = new Set([...draft.tracks, ...site.tracks, ...repo.tracks].map((t) => t.id));
  return waiting.filter((t) => !have.has(t.id) && !isPassed(t));
}

function pass(t) {
  if (playing === t.id) { player.pause(); playing = null; }
  draft.passed = [...(draft.passed || []), t.id];
  changed();
}

/* Put back from Removed: a new one that was passed on goes back to New. */
function restore(t) {
  if (!isPassed(t)) { putBack(t); return; }
  draft.passed = draft.passed.filter((id) => id !== t.id);
  changed();
}

function putBack(t) {
  draft.tracks.push({ ...clone(t), shelves: t.shelves.filter((id) => draft.shelves.some((s) => s.id === id)) });
  changed();
}

function addAll(list) {
  for (const t of list) putBack(t);
}

function listen(t) {
  if (playing === t.id) { player.pause(); playing = null; render(); return; }
  player.src = src(t);
  player.play().catch(() => {});
  playing = t.id;
  render();
}

function slug(s) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'recording';
}

function secsOf(file) {
  return new Promise((resolve) => {
    const a = new Audio();
    const url = URL.createObjectURL(file);
    const done = (v) => { URL.revokeObjectURL(url); resolve(v); };
    a.preload = 'metadata';
    a.onloadedmetadata = () => done(Number.isFinite(a.duration) ? Math.round(a.duration) : 0);
    a.onerror = () => done(0);
    a.src = url;
  });
}

async function addRecording(file) {
  if (!file) return;
  if (!/\.mp3$/i.test(file.name) && file.type !== 'audio/mpeg') { status = 'Choose an MP3'; render(); return; }
  if (file.size > 30 * 1024 * 1024) { status = 'That file is over 30 MB'; render(); return; }
  status = `Uploading ${file.name}…`;
  render();
  const up = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
  try {
    const secs = await secsOf(file);
    const r = await fetch(`/studio/api/live/library/${up}.mp3`, { method: 'PUT', headers: { 'Content-Type': 'audio/mpeg' }, body: file });
    if (!r.ok) {
      let why = '';
      try { why = (await r.json()).error || ''; } catch (e) {}
      throw new Error(r.status === 401 ? 'Sign in again' : `Could not upload (${why || r.status})`);
    }
    const title = file.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim();
    const ids = new Set([...draft.tracks, ...removed(), ...waiting].map((t) => t.id));
    let id = slug(title), n = 2;
    while (ids.has(id)) id = `${slug(title)}-${n++}`;
    const shelf = draft.shelves.some((s) => s.id === tab) ? [tab] : [];
    draft.tracks.push({ id, file: `/api/live/library/${up}.mp3`, title, composer: '', by: '', license: '', source: '', shelves: shelf, secs });
    if (tab === REMOVED || tab === NEW) { tab = ALL; save(TAB_KEY, ALL); }
    fresh = `Title, ${title}`;
    keep();
    status = '';
  } catch (e) {
    status = e.message;
  }
  render();
}

/* ---------- Drawing ---------- */

function field(t, key, label, props = {}) {
  const el = h('input', {
    value: t[key] ?? '', placeholder: label, 'aria-label': `${label}, ${t.title}`, type: props.type || 'text',
    spellcheck: props.type === 'url' ? false : undefined, class: key,
    onchange: (e) => { t[key] = e.target.value; changed(); },
  });
  return el;
}

function licenseSelect(t) {
  const known = LICENSES.includes(t.license) || !t.license ? LICENSES : [t.license, ...LICENSES];
  return h('select', { 'aria-label': `License, ${t.title}`, class: 'license', onchange: (e) => { t.license = e.target.value; changed(); } },
    h('option', { value: '', selected: !t.license }, 'License'),
    known.map((l) => h('option', { value: l, selected: l === t.license }, l)));
}

function trackRow(t, list) {
  const bad = problem(t);
  const k = list.indexOf(t);
  const on = playing === t.id;
  return h('li', { class: 'track' + (bad ? ' bad' : '') },
    h('div', { class: 'move' },
      h('button', { class: 'icon', 'aria-label': `Move up, ${t.title}`, title: 'Move up', disabled: k === 0, onclick: () => moveTrack(t, list, -1) }, '↑'),
      h('button', { class: 'icon', 'aria-label': `Move down, ${t.title}`, title: 'Move down', disabled: k === list.length - 1, onclick: () => moveTrack(t, list, 1) }, '↓')),
    h('button', { class: 'play' + (on ? ' on' : ''), 'aria-label': `${on ? 'Stop' : 'Listen to'} ${t.title}`, onclick: () => listen(t) }, on ? '■' : '▶'),
    h('div', { class: 'fields' },
      h('div', { class: 'line' }, field(t, 'title', 'Title'), field(t, 'composer', 'Composer')),
      h('div', { class: 'line' }, field(t, 'by', 'Played by'), licenseSelect(t), field(t, 'source', 'Source link', { type: 'url' })),
      h('div', { class: 'on-shelves' }, draft.shelves.map((s) => {
        const in_ = t.shelves.includes(s.id);
        const b = h('button', {
          class: 'pill' + (in_ ? ' on' : ''), 'aria-pressed': String(in_), 'aria-label': `On ${s.name || 'new shelf'}, ${t.title}`,
          onclick: () => { t.shelves = in_ ? t.shelves.filter((x) => x !== s.id) : [...t.shelves, s.id]; fresh = b.getAttribute('aria-label'); changed(); },
        }, s.name || 'New shelf');
        b.style.setProperty('--c', s.color || '#9DB58C');
        return b;
      })),
      bad ? h('small', { class: 'why' }, bad) : null),
    h('div', { class: 'end' },
      h('span', { class: 'len' }, time(t.secs)),
      confirmButton('Remove', 'Remove it?', () => removeTrack(t))));
}

function removedRow(t, add, onadd, onremove) {
  return h('li', { class: 'track gone' },
    h('button', { class: 'play' + (playing === t.id ? ' on' : ''), 'aria-label': `${playing === t.id ? 'Stop' : 'Listen to'} ${t.title}`, onclick: () => listen(t) }, playing === t.id ? '■' : '▶'),
    h('div', { class: 'fields' }, h('p', { class: 'gone-title' }, t.title), h('p', { class: 'gone-by' }, `${t.composer} · ${t.by}`)),
    h('div', { class: 'end' }, h('span', { class: 'len' }, time(t.secs)), h('button', { 'aria-label': `${add}, ${t.title}`, onclick: () => onadd(t) }, add),
      onremove ? confirmButton('Remove', 'Remove it?', () => onremove(t)) : null));
}

function shelfBar(s) {
  const i = draft.shelves.indexOf(s);
  return h('div', { class: 'shelf-bar' },
    h('input', { type: 'color', value: s.color || '#9DB58C', 'aria-label': 'Shelf color', onchange: (e) => { s.color = e.target.value; changed(); } }),
    h('input', { class: 'shelf-name', value: s.name, placeholder: 'Shelf name', 'aria-label': 'Shelf name', onchange: (e) => { s.name = e.target.value; changed(); } }),
    h('button', { class: 'icon', 'aria-label': 'Move shelf left', title: 'Move shelf left', disabled: i === 0, onclick: () => moveShelf(s, -1) }, '←'),
    h('button', { class: 'icon', 'aria-label': 'Move shelf right', title: 'Move shelf right', disabled: i === draft.shelves.length - 1, onclick: () => moveShelf(s, 1) }, '→'),
    confirmButton('Delete shelf', 'Delete it?', () => deleteShelf(s)),
    shelfProblem(s) ? h('small', { class: 'why' }, shelfProblem(s)) : null);
}

function render() {
  const focus = fresh || (document.activeElement && document.activeElement.getAttribute('aria-label'));
  fresh = null;
  const top = [h('div', { class: 'bar' }, h('h1', {}, 'Music Library'),
    h('span', { class: 'grow' }), h('a', { class: 'back', href: '/library/', target: '_blank', rel: 'noopener' }, 'Open the library ↗'))];
  if (!draft) { app.replaceChildren(...top, h('p', { class: 'status' }, 'Loading…')); return; }

  const pending = !same(packed(draft), packed(site));
  const bad = draft.tracks.filter(problem).length + draft.shelves.filter(shelfProblem).length;
  const gone = removed();
  const news = unheard();
  if (tab !== ALL && tab !== REMOVED && tab !== NEW && !draft.shelves.some((s) => s.id === tab)) tab = ALL;
  if (tab === REMOVED && !gone.length) tab = ALL;
  if (tab === NEW && !news.length) tab = ALL;
  const shelf = draft.shelves.find((s) => s.id === tab);
  const list = shelf ? draft.tracks.filter((t) => t.shelves.includes(shelf.id)) : draft.tracks;
  const pick = (id, name, n, color) => {
    const b = h('button', { class: tab === id ? 'on' : '', onclick: () => { tab = id; save(TAB_KEY, id); render(); } },
      color ? h('span', { class: 'swatch', 'aria-hidden': 'true' }) : null, name, h('span', { class: 'n' }, String(n)));
    if (color) b.style.setProperty('--c', color);
    return b;
  };
  const fileIn = h('input', { type: 'file', accept: '.mp3,audio/mpeg', hidden: true, onchange: (e) => { addRecording(e.target.files[0]); e.target.value = ''; } });

  app.replaceChildren(...[...top,
    h('div', { class: 'bar' },
      h('button', { class: 'primary', disabled: !pending || bad > 0, onclick: publish }, 'Publish to site'),
      pending ? h('button', { onclick: () => { draft = clone(site); changed(); } }, 'Discard changes') : null,
      h('button', { onclick: () => fileIn.click() }, '+ Recording'), fileIn,
      h('button', { onclick: download }, 'Download')),
    h('p', { class: 'status' + (pending ? ' draft' : '') + (bad ? ' bad' : '') },
      status || (bad ? `${bad} ${bad === 1 ? 'thing needs' : 'things need'} fixing` : pending ? 'Not published yet' : '')),
    h('div', { class: 'seg tabs' },
      pick(ALL, 'All', draft.tracks.length),
      draft.shelves.map((s) => pick(s.id, s.name || 'New shelf', draft.tracks.filter((t) => t.shelves.includes(s.id)).length, s.color || '#9DB58C')),
      news.length ? pick(NEW, 'New', news.length) : null,
      gone.length ? pick(REMOVED, 'Removed', gone.length) : null,
      h('button', { class: 'add-shelf', 'aria-label': 'New shelf', title: 'New shelf', onclick: addShelf }, '+')),
    shelf ? shelfBar(shelf) : null,
    tab === NEW ? h('div', { class: 'bar' }, h('button', { onclick: () => addAll(news) }, 'Add all')) : null,
    tab === NEW
      ? h('ul', { class: 'tracks' }, news.map((t) => removedRow(t, 'Add', putBack, pass)))
    : tab === REMOVED
      ? h('ul', { class: 'tracks' }, gone.map((t) => removedRow(t, 'Put back', restore)))
      : h('ul', { class: 'tracks' }, list.map((t) => trackRow(t, list)))].filter(Boolean));

  if (focus) {
    const el = [...app.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === focus);
    if (el && !el.disabled) el.focus();
  }
}

render();
start();
