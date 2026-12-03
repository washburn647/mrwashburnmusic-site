/* The homepage (/home/) in the studio.
   - Kids and Grown-ups: each side's headline, line under it, the button to the other side, and
     which places its grid shows, in order.
   - Places: every section of the site the grids can show. A place with a link is open; without
     one it says "Coming soon". Links stay on this site's public pages (clean.js checks).
   - News: the posts in the column beside the grid, newest first, each on both sides or one, with
     a video (YouTube or a video on this site) or a picture if wanted.
   - Tunes: the songs the tune maker offers, written on its own staff.
   - Photos: which of the photos in /home/photos/ show behind the top, in order, and which part
     of each stays in view.
   - Question: the first thing a visitor sees, its two buttons, and the sign above the places.
   Kept on this device as a draft ("Preview draft" shows it on the homepage, in this browser only);
   "Publish to site" puts it on the homepage right away (/api/live/home.json, see worker/index.js),
   and "Download" saves home.json, the same file tools/pull_live.py writes to home/home.json. */

import { h, grow, confirmButton } from '../dom.js';
import { cleanHome, pageLink, postVideo, goodDay } from '/home/clean.js';
import { readPic } from '/videos/links.js';
import { TuneMaker } from '/home/tune.js';

const app = document.getElementById('app');
const DRAFT_KEY = 'studio-home-draft';   // /home/?preview reads this too
const TAB_KEY = 'studio-home-tab';
const TABS = [['kids', 'Kids'], ['grownups', 'Grown-ups'], ['places', 'Places'], ['posts', 'News'], ['tunes', 'Tunes'], ['photos', 'Photos'], ['question', 'Question']];
const PAGES = ['/songburner/', '/radio/', '/musician-maker/', '/museum/', '/videos/', '/lesson/'];
const WHO = [['all', 'Both sides'], ['kids', 'Kids'], ['grownups', 'Grown-ups']];
const SEMITONES = [0, 1, 3, 5, 7, 8, 10];
const mod7 = (n) => ((n % 7) + 7) % 7;

let site = null;      // what is on the site now
let draft = null;     // what is being edited
let files = [];       // photos in /home/photos/
let status = '';
let tab = load(TAB_KEY) || 'kids';
let tuneAt = 0;       // which tune the Tunes tab is writing

function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function save(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
const clone = (o) => JSON.parse(JSON.stringify(o));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const keep = () => save(DRAFT_KEY, same(draft, site) ? null : JSON.stringify(draft));
const newId = (k) => k + Date.now().toString(36);
function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/* ---------- Sound, to hear the tunes ---------- */

let audio = null;
function ring(n, delay = 0, length = 0.8) {
  try { audio ||= new AudioContext(); if (audio.state === 'suspended') audio.resume(); } catch (e) { return; }
  const t = audio.currentTime + delay;
  const g = audio.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.2, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  g.connect(audio.destination);
  const o = audio.createOscillator();
  o.type = 'triangle';
  o.frequency.value = 329.63 * 2 ** ((SEMITONES[mod7(n)] + 12 * Math.floor(n / 7)) / 12);
  o.connect(g);
  o.start(t);
  o.stop(t + length + 0.05);
}

/* ---------- What is wrong, or '' (clean.js checks the whole file the same way) ---------- */

function badLink(v) {
  const s = (v || '').trim();
  if (!s) return '';
  if (pageLink(s) === null) return /^\/(studio|class|sub|api|songburner\/account)(\/|$)/.test(s) ? 'That page is private' : 'Links start with / (a page on this site)';
  return '';
}
function placeProblem(p) {
  if (!p.name.trim()) return 'Needs a name';
  return badLink(p.href) || badLink(p.extraHref) || ((p.extraHref || '').trim() && !(p.extraLabel || '').trim() ? 'The second button needs words' : '');
}
function postProblem(p) {
  if (!p.title.trim() && !p.text.trim()) return 'Needs a title or words';
  if (!goodDay(p.date)) return 'Needs a date';
  if (p.video.trim() && !postVideo(p.video)) return 'The video is not a YouTube link or a video on this site';
  if (readPic(p.pic) === null) return 'The picture is not a picture on this site';
  return '';
}
function tuneProblem(t) {
  if (!t.name.trim()) return 'Needs a name';
  if (!t.notes.length) return 'Needs a note';
  return '';
}

/* ---------- Load, publish, download ---------- */

async function start() {
  let c = null;
  for (const u of ['/api/live/home.json', '/home/home.json']) {
    try {
      const r = await fetch(u, { cache: 'no-store' });
      if (r.ok) { c = await r.json(); break; }
    } catch (e) {}
  }
  try { files = (await (await fetch('/home/photos/photos.json', { cache: 'no-store' })).json()).files || []; } catch (e) {}
  site = normal(c || {});
  let mine = null;
  try { mine = JSON.parse(load(DRAFT_KEY) || 'null'); } catch (e) {}
  draft = mine && Array.isArray(mine.places) ? normal(mine) : clone(site);
  render();
}

/* Any homepage file, as the editor holds it. An older one listed each side's places as notes on a staff. */
function normal(c) {
  const side = (s) => ({
    headline: s?.headline || '', lede: s?.lede || '', switch: s?.switch || '',
    places: [...new Set(Array.isArray(s?.places) ? s.places : (s?.notes || []).map((x) => x && x.place))].filter((x) => typeof x === 'string')
  });
  return {
    question: c.question || '', kidButton: c.kidButton || '', grownButton: c.grownButton || '', sign: c.sign || '', newsTitle: c.newsTitle || '',
    places: (c.places || []).map((p) => ({ id: p.id, name: p.name || '', icon: p.icon || '', about: p.about || '', href: p.href || '', extraLabel: p.extraLabel || '', extraHref: p.extraHref || '' })),
    kids: side(c.kids), grownups: side(c.grownups),
    tunes: (c.tunes || []).map((t) => ({ id: t.id, name: t.name || '', notes: (t.notes || []).map((x) => ({ n: Number(x.n) || 0, beats: Number(x.beats) || 1 })) })),
    posts: (c.posts || []).map((p) => ({ id: p.id, date: p.date || '', who: p.who || 'all', title: p.title || '', text: p.text || '', video: p.video || '', pic: p.pic || '' })),
    photos: (c.photos || []).map((p) => ({ file: p.file, y: Number(p.y) || 0 }))
  };
}

async function publish() {
  const body = cleanHome(draft);
  if (typeof body === 'string') { status = body; render(); return; }
  status = 'Publishing…';
  render();
  try {
    const r = await fetch('/studio/api/live/home', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) {
      let why = '';
      try { why = (await r.json()).error || ''; } catch (e) {}
      throw new Error(r.status === 401 ? 'Sign in again' : `Could not publish (${why || r.status})`);
    }
    site = normal(body);
    draft = clone(site);
    keep();
    status = 'Published';
  } catch (e) {
    status = e.message;
  }
  render();
}

function download() {
  const body = cleanHome(draft);
  if (typeof body === 'string') { status = body; render(); return; }
  const blob = new Blob([JSON.stringify(body, null, 1) + '\n'], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: 'home.json' });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function changed() { keep(); status = ''; render(); }

/* ---------- Pieces ---------- */

function text(obj, key, label, props = {}) {
  return h('label', {}, label, h('input', {
    value: obj[key] || '', placeholder: props.placeholder || '', 'aria-label': label,
    onchange: (e) => { obj[key] = e.target.value; changed(); }
  }));
}

function cellInput(obj, key, label, props = {}) {
  const el = h('input', {
    value: obj[key] || '', placeholder: props.placeholder || '', 'aria-label': label, spellcheck: props.link ? false : undefined,
    onchange: (e) => { obj[key] = e.target.value; changed(); }
  });
  if (props.link) el.setAttribute('list', 'pages');
  return el;
}

function move(list, i, by) {
  const j = i + by;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  changed();
}

function arrows(list, i, what) {
  return [
    h('button', { class: 'icon', 'aria-label': `Move ${what} earlier`, disabled: i === 0, onclick: () => move(list, i, -1) }, '▲'),
    h('button', { class: 'icon', 'aria-label': `Move ${what} later`, disabled: i === list.length - 1, onclick: () => move(list, i, 1) }, '▼')
  ];
}

/* ---------- Kids, Grown-ups ---------- */

function sideTab(key) {
  const s = draft[key];
  const byId = new Map(draft.places.map((p) => [p.id, p]));
  const rows = s.places.map((id, i) => {
    const p = byId.get(id);
    return h('tr', {},
      h('td', { class: 'move' }, arrows(s.places, i, p?.name || 'place')),
      h('td', { 'data-label': 'Place' },
        h('select', { 'aria-label': `Place ${i + 1}`, onchange: (e) => { s.places[i] = e.target.value; changed(); } },
          p ? null : h('option', { value: id, selected: true }, '(deleted)'),
          draft.places.map((q) => h('option', { value: q.id, selected: q.id === id, disabled: q.id !== id && s.places.includes(q.id) }, `${q.icon ? q.icon + ' ' : ''}${q.name || '(no name)'}`)))),
      h('td', { class: 'used' }, p ? (p.href.trim() ? 'Open' : 'Coming soon') : ''),
      h('td', { class: 'tools' }, h('button', { class: 'danger', onclick: () => { s.places.splice(i, 1); changed(); } }, 'Remove')));
  });
  const unused = draft.places.find((p) => !s.places.includes(p.id));
  return [
    h('div', { class: 'form' },
      text(s, 'headline', 'Headline'),
      text(s, 'lede', 'Line under it', { placeholder: '(none)' }),
      text(s, 'switch', key === 'kids' ? 'Button to the grown-ups’ side' : 'Button to the kids’ side')),
    h('h2', {}, 'Places'),
    h('p', { class: 'hint' }, 'The grid under the tune maker, in this order.'),
    h('table', { class: 'notes' }, h('tbody', {}, rows)),
    h('button', { class: 'add', disabled: !unused, onclick: () => { s.places.push(unused.id); changed(); } }, '+ Place')
  ];
}

/* ---------- Places ---------- */

function placesTab() {
  const used = (id) => [['kids', 'Kids'], ['grownups', 'Grown-ups']].filter(([k]) => draft[k].places.includes(id)).map(([, l]) => l).join(', ');
  return [
    h('p', { class: 'hint' }, 'A place with a link is open. Without one it says “Coming soon”.'),
    h('table', { class: 'stations places' },
      h('thead', {}, h('tr', {}, ['Icon', 'Name', 'Words under it', 'Link', 'Second button', 'Its link', 'On', ''].map((t) => h('th', {}, t)))),
      h('tbody', {}, draft.places.map((p) => {
        const bad = placeProblem(p);
        return h('tr', { class: bad ? 'bad' : '' },
          h('td', { class: 'icon-cell', 'data-label': 'Icon' }, cellInput(p, 'icon', `Icon, ${p.name || 'new place'}`)),
          h('td', { 'data-label': 'Name' }, cellInput(p, 'name', `Name, ${p.name || 'new place'}`, { placeholder: 'Name' }), bad ? h('small', { class: 'why' }, bad) : null),
          h('td', { 'data-label': 'Words under it' }, cellInput(p, 'about', `Words under it, ${p.name}`)),
          h('td', { 'data-label': 'Link' }, cellInput(p, 'href', `Link, ${p.name}`, { placeholder: 'Coming soon', link: true })),
          h('td', { 'data-label': 'Second button' }, cellInput(p, 'extraLabel', `Second button, ${p.name}`, { placeholder: '(none)' })),
          h('td', { 'data-label': 'Its link' }, cellInput(p, 'extraHref', `Second button's link, ${p.name}`, { link: true })),
          h('td', { class: 'used', 'data-label': 'On' }, used(p.id) || '—'),
          h('td', { class: 'tools' }, confirmButton('Delete', 'Delete it?', () => {
            draft.places = draft.places.filter((x) => x !== p);
            for (const k of ['kids', 'grownups']) draft[k].places = draft[k].places.filter((id) => id !== p.id);
            changed();
          })));
      }))),
    h('button', { class: 'add', onclick: () => { draft.places.push({ id: newId('p'), name: '', icon: '', about: '', href: '', extraLabel: '', extraHref: '' }); changed(); } }, '+ Place')
  ];
}

/* ---------- News ---------- */

function postsTab() {
  return [
    h('div', { class: 'form' }, text(draft, 'newsTitle', 'Heading', { placeholder: 'News' })),
    h('button', { class: 'add', onclick: () => {
      draft.posts.unshift({ id: newId('n'), date: today(), who: 'all', title: '', text: '', video: '', pic: '' });
      changed();
      app.querySelector('.post-edit input')?.focus();
    } }, '+ Post'),
    h('ol', { class: 'post-list' }, draft.posts.map((p, i) => {
      const bad = postProblem(p);
      const n = i + 1;
      const set = (k) => (e) => { p[k] = e.target.value; changed(); };
      const words = h('textarea', { value: p.text, rows: 3, placeholder: 'Words', 'aria-label': `Words, post ${n}`, onchange: set('text'), oninput: (e) => grow(e.target) });
      requestAnimationFrame(() => grow(words));
      return h('li', { class: 'post-edit' + (bad ? ' bad' : '') },
        h('div', { class: 'post-row' },
          h('input', { class: 'post-title', value: p.title, placeholder: 'Title', 'aria-label': `Title, post ${n}`, onchange: set('title') }),
          h('input', { type: 'date', value: p.date, 'aria-label': `Date, post ${n}`, onchange: set('date') }),
          h('select', { 'aria-label': `Shows on, post ${n}`, onchange: set('who') }, WHO.map(([v, l]) => h('option', { value: v, selected: v === p.who }, l))),
          h('span', { class: 'post-tools' }, arrows(draft.posts, i, `post ${n}`), confirmButton('Delete', 'Delete it?', () => { draft.posts.splice(i, 1); changed(); }))),
        words,
        h('div', { class: 'post-row' },
          h('input', { value: p.video, placeholder: 'Video: a YouTube link, or /videos/….mp4', spellcheck: false, 'aria-label': `Video, post ${n}`, onchange: set('video') }),
          h('input', { value: p.pic, placeholder: 'Picture: /…/picture.jpg', spellcheck: false, 'aria-label': `Picture, post ${n}`, onchange: set('pic') })),
        bad ? h('small', { class: 'why' }, bad) : null);
    }))
  ];
}

/* ---------- Tunes ---------- */

let maker = null;
let makerHost = null;
let makerTune = null;

function tunesTab() {
  const list = draft.tunes;
  tuneAt = Math.max(0, Math.min(list.length - 1, tuneAt));
  const t = list[tuneAt];
  const pick = h('div', { class: 'seg' },
    list.map((x, i) => h('button', { class: i === tuneAt ? 'on' : '', onclick: () => { tuneAt = i; render(); } }, x.name.trim() || '(no name)')),
    h('button', { 'aria-label': 'Add a tune', disabled: list.length >= 12, onclick: () => {
      list.push({ id: newId('t'), name: '', notes: [] });
      tuneAt = list.length - 1;
      changed();
      app.querySelector('.tune-name input')?.focus();
    } }, '+ Tune'));
  if (!t) return [pick];
  if (!maker) {
    const band = h('div', {});
    const bar = h('div', {});
    makerHost = h('div', { class: 'tune-host' }, band, bar);
    maker = new TuneMaker(band, bar, { ring, onChange: (notes) => { if (makerTune) makerTune.notes = notes; changed(); } });
  }
  if (makerTune !== t) { makerTune = t; maker.set(t.notes); }
  const bad = tuneProblem(t);
  const shift = (by) => {
    const j = tuneAt + by;
    [list[tuneAt], list[j]] = [list[j], list[tuneAt]];
    tuneAt = j;
    changed();
  };
  return [
    pick,
    h('div', { class: 'bar tune-name' },
      h('label', {}, 'Name', h('input', { value: t.name, placeholder: 'Name', 'aria-label': 'Tune name', onchange: (e) => { t.name = e.target.value; changed(); } })),
      h('button', { class: 'icon', 'aria-label': 'Move the tune earlier', disabled: tuneAt === 0, onclick: () => shift(-1) }, '▲'),
      h('button', { class: 'icon', 'aria-label': 'Move the tune later', disabled: tuneAt === list.length - 1, onclick: () => shift(1) }, '▼'),
      confirmButton('Delete', 'Delete it?', () => { list.splice(tuneAt, 1); changed(); }),
      bad ? h('small', { class: 'why' }, bad) : null),
    makerHost
  ];
}

/* ---------- Photos ---------- */

function photosTab() {
  const shown = draft.photos;
  const all = [...shown.map((p) => p.file), ...files.filter((f) => !shown.some((p) => p.file === f))];
  return [
    h('p', { class: 'hint' }, 'Photos show behind the top of the homepage, one at a time, in this order. New photos are added to the site’s files first.'),
    h('ul', { class: 'photos' }, all.map((file) => {
      const i = shown.findIndex((p) => p.file === file);
      const p = shown[i];
      const thumb = h('img', { class: 'thumb', src: `/home/photos/${file}`, alt: '' });
      if (p) thumb.style.objectPosition = `50% ${p.y}%`;
      return h('li', { class: p ? '' : 'off' },
        thumb,
        h('div', { class: 'ctl' },
          h('strong', {}, file),
          p ? (() => {
            const where = (y) => (y <= 20 ? 'top' : y >= 80 ? 'bottom' : 'middle');
            const word = h('span', {}, where(p.y));
            return h('label', { class: 'row' }, 'Show the', h('input', {
              type: 'range', min: 0, max: 100, step: 5, value: p.y, 'aria-label': `Which part of ${file} shows`,
              oninput: (e) => { p.y = Number(e.target.value); thumb.style.objectPosition = `50% ${p.y}%`; word.textContent = where(p.y); },
              onchange: changed
            }), word);
          })() : null),
        h('div', { class: 'row' },
          p ? arrows(shown, i, file) : null,
          p ? h('button', { onclick: () => { shown.splice(i, 1); changed(); } }, 'Hide')
            : h('button', { onclick: () => { shown.push({ file, y: 20 }); changed(); } }, 'Show')));
    }))
  ];
}

function questionTab() {
  return [h('div', { class: 'form' },
    text(draft, 'question', 'Question'),
    text(draft, 'kidButton', 'Kid button'),
    text(draft, 'grownButton', 'Grown-up button'),
    text(draft, 'sign', 'Sign above the places', { placeholder: '(none)' }))];
}

/* ---------- The page ---------- */

function render() {
  const active = document.activeElement;
  const focus = active && active.getAttribute('aria-label');
  const top = [h('div', { class: 'bar' }, h('h1', {}, 'Homepage'),
    h('span', { class: 'grow' }), h('a', { class: 'back', href: '/home/', target: '_blank', rel: 'noopener' }, 'Open the homepage ↗'))];
  if (!draft) { app.replaceChildren(...top, h('p', { class: 'status' }, 'Loading…')); return; }

  const pending = !same(draft, site);
  const bad = draft.places.filter(placeProblem).length + draft.posts.filter(postProblem).length + draft.tunes.filter(tuneProblem).length;
  const whole = bad ? '' : cleanHome(draft);
  const body = tab === 'places' ? placesTab() : tab === 'posts' ? postsTab() : tab === 'tunes' ? tunesTab()
    : tab === 'photos' ? photosTab() : tab === 'question' ? questionTab() : sideTab(tab === 'grownups' ? 'grownups' : 'kids');

  app.replaceChildren(...top,
    h('div', { class: 'bar' },
      h('button', { class: 'primary', disabled: !pending || bad > 0 || typeof whole === 'string', onclick: publish }, 'Publish to site'),
      pending ? h('a', { class: 'back', href: `/home/?preview#${tab === 'grownups' ? 'grownups' : 'kids'}`, target: '_blank', rel: 'noopener' }, 'Preview draft ↗') : null,
      pending ? h('button', { onclick: () => { draft = clone(site); changed(); } }, 'Discard changes') : null,
      h('button', { onclick: download }, 'Download')),
    h('p', { class: 'status' + (pending ? ' draft' : '') + (bad || typeof whole === 'string' ? ' bad' : '') },
      status || (bad ? `${bad} ${bad === 1 ? 'thing needs' : 'things need'} fixing` : typeof whole === 'string' ? whole : pending ? 'Not published yet' : '')),
    h('div', { class: 'seg tabs' }, TABS.map(([id, name]) => h('button', { class: tab === id ? 'on' : '', onclick: () => { tab = id; save(TAB_KEY, id); render(); } }, name))),
    h('datalist', { id: 'pages' }, PAGES.map((p) => h('option', { value: p }))),
    ...body);

  if (active && makerHost?.contains(active)) active.focus({ preventScroll: true });
  else if (focus) {
    const el = [...app.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === focus);
    if (el) el.focus();
  }
}

render();
start();
