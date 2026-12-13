/* The homepage (/home/) in the studio.
   - Kids and Grown-ups: each side's headline, line under it, the button to the other side, and
     which places its grid shows, in order.
   - Places: every section of the site the grids can show. A place with a link is open; without
     one, or tagged Coming soon, it says "Coming soon" (a tagged one still opens for Kyle, signed
     in). Links stay on this site's public pages (clean.js checks). An open place may wear an
     Alpha or Beta tag.
   - Tunes: the songs the tune maker offers, written on its own staff.
   - Secret codes: notes that, written or played on the homepage's staff, set off words, notes
     flying, a tune or another page (/home/codes.js), on both sides or one.
   - Photos: which photos show behind the top, in order, and which part of each stays in view:
     those in /home/photos/, and any added from this device (drawn afresh without what the camera
     kept, then uploaded: ../pics.js).
   - Tour: the grown-ups' tour (/home/tour.js), its stops in order: a title, words, what it points
     at on the page, and a picture (one of the drawings in /home/tour/, or one from this device).
   - Question: the first thing a visitor sees, its two buttons, and the sign above the places.
   The news beside the places has its own tool, News posts (/studio/news/).
   Kept on this device as a draft ("Preview draft" shows it on the homepage, in this browser only);
   "Publish to site" puts it on the homepage right away (/api/live/home.json, see worker/index.js),
   and "Download" saves home.json, the same file tools/pull_live.py writes to home/home.json. */

import { h, confirmButton, grow } from '../dom.js';
import { cleanHome, pageLink, codeProblem, tourProblem, addNewPlaces, NEW_PLACES, WHO, TAGS, CODE_STEPS, TOUR_STOPS, TOUR_PICS, LIVE_PIC } from '/home/clean.js';
import { TuneMaker } from '/home/tune.js';
import { heard } from '/home/codes.js';
import { uploadPicture } from '../pics.js';

const app = document.getElementById('app');
const DRAFT_KEY = 'studio-home-draft';   // /home/?preview reads this too
const TAB_KEY = 'studio-home-tab';
const TABS = [['kids', 'Kids'], ['grownups', 'Grown-ups'], ['places', 'Places'], ['tunes', 'Tunes'], ['codes', 'Secret codes'], ['photos', 'Photos'], ['tour', 'Tour'], ['question', 'Question']];
const WHO_NAMES = { all: 'Both sides', kids: 'Kids', grownups: 'Grown-ups' };
const DOES = { message: 'Words pop up', party: 'Notes fly everywhere', tune: 'A tune plays', go: 'Go to a page' };
const PAGES = ['/songburner/', '/radio/', '/musician-maker/', '/museum/', '/library/', '/videos/', '/games/', '/lesson/', '/help/', '/donate/'];
const SEMITONES = [0, 1, 3, 5, 7, 8, 10];
const mod7 = (n) => ((n % 7) + 7) % 7;

let site = null;      // what is on the site now
let draft = null;     // what is being edited
let files = [];       // photos in /home/photos/
let status = '';
let tab = TABS.some(([id]) => id === load(TAB_KEY)) ? load(TAB_KEY) : 'kids';
let tuneAt = 0;       // which tune the Tunes tab is writing
let codeAt = 0;       // which code the Secret codes tab is writing

function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function save(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
const clone = (o) => JSON.parse(JSON.stringify(o));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const keep = () => save(DRAFT_KEY, same(draft, site) ? null : JSON.stringify(draft));
const newId = (k) => k + Date.now().toString(36);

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
function tuneProblem(t) {
  if (!t.name.trim()) return 'Needs a name';
  if (!t.notes.length) return 'Needs a note';
  return '';
}

/* ---------- Load, publish, download ---------- */

async function start() {
  let c = null;
  let at = 0;   // when the live homepage was published
  for (const u of ['/api/live/home.json', '/home/home.json']) {
    try {
      const r = await fetch(u, { cache: 'no-store' });
      if (r.ok) { c = await r.json(); if (u.startsWith('/api/')) at = Date.parse(r.headers.get('Last-Modified')) || 0; break; }
    } catch (e) {}
  }
  try { files = (await (await fetch('/home/photos/photos.json', { cache: 'no-store' })).json()).files || []; } catch (e) {}
  site = normal(c || {});
  // A homepage published before the tour has none: the homepage shows the repo's, and so does this.
  if (!site.tour) {
    try { site.tour = normal(await (await fetch('/home/home.json', { cache: 'no-store' })).json()).tour; } catch (e) {}
    site.tour ||= [];
  }
  // A homepage published before a new place (Help) has none: the homepage shows the repo's, and
  // so does this, until it is published with it.
  let added = null;
  if (NEW_PLACES.some((id) => !site.places.some((p) => p.id === id))) {
    try { added = normal(await (await fetch('/home/home.json', { cache: 'no-store' })).json()); } catch (e) {}
  }
  let mine = null;
  try { mine = JSON.parse(load(DRAFT_KEY) || 'null'); } catch (e) {}
  // Posts written here before the news had a tool of its own wait for News posts, which takes them.
  if (mine && Array.isArray(mine.posts) && mine.posts.length && !load('studio-news-from-home')) save('studio-news-from-home', JSON.stringify({ posts: mine.posts }));
  draft = mine && Array.isArray(mine.places) ? normal(mine) : clone(site);
  // A draft from before the tune maker has no tunes or icons: it keeps the site's.
  if (mine && Array.isArray(mine.places) && !Array.isArray(mine.tunes)) fill(draft, site);
  if (!draft.tour) draft.tour = clone(site.tour);
  if (added) addNewPlaces(draft, added);
  // A draft from before the tags takes the site's.
  if (mine && Array.isArray(mine.places) && !mine.places.some((p) => p && 'tag' in p)) {
    for (const p of draft.places) p.tag = site.places.find((x) => x.id === p.id)?.tag || '';
  }
  // On 3 December 2026 the homepage went out from such a draft, without them. Until it is
  // published again, the repo's come back as a draft.
  if (at && at < Date.UTC(2027, 0, 1) && !site.tunes.length) {
    try { fill(draft, normal(await (await fetch('/home/home.json', { cache: 'no-store' })).json())); } catch (e) {}
  }
  if (at) await newPlaces(draft);
  keep();
  render();
}

/* A place added to the repo's homepage after the live one was published (the Donation Station)
   comes into the draft once, on the sides the repo has it on, to publish. Removed, it stays out. */
const OFFERED_KEY = 'studio-home-offered';
async function newPlaces(d) {
  let repo;
  try { repo = normal(await (await fetch('/home/home.json', { cache: 'no-store' })).json()); } catch (e) { return; }
  let offered = [];
  try { offered = JSON.parse(load(OFFERED_KEY) || '[]'); } catch (e) {}
  const fresh = repo.places.filter((p) => !site.places.some((x) => x.id === p.id) && !offered.includes(p.id));
  for (const p of fresh) {
    if (!d.places.some((x) => x.id === p.id)) d.places.push(clone(p));
    for (const k of ['kids', 'grownups']) if (repo[k].places.includes(p.id) && !d[k].places.includes(p.id)) d[k].places.push(p.id);
  }
  if (fresh.length) save(OFFERED_KEY, JSON.stringify([...offered, ...fresh.map((p) => p.id)]));
}

/* Tunes and place icons from another copy of the homepage, where this one has none. */
function fill(d, from) {
  if (!d.tunes.length) d.tunes = clone(from.tunes);
  for (const p of d.places) p.icon ||= from.places.find((x) => x.id === p.id)?.icon || '';
}

/* Any homepage file, as the editor holds it. An older one listed each side's places as notes on a staff. */
function normal(c) {
  const side = (s) => ({
    headline: s?.headline || '', lede: s?.lede || '', switch: s?.switch || '',
    places: [...new Set(Array.isArray(s?.places) ? s.places : (s?.notes || []).map((x) => x && x.place))].filter((x) => typeof x === 'string')
  });
  return {
    question: c.question || '', kidButton: c.kidButton || '', grownButton: c.grownButton || '', sign: c.sign || '',
    places: (c.places || []).map((p) => ({ id: p.id, name: p.name || '', icon: p.icon || '', about: p.about || '', href: p.href || '', extraLabel: p.extraLabel || '', extraHref: p.extraHref || '', tag: TAGS.includes(p.tag) ? p.tag : '' })),
    kids: side(c.kids), grownups: side(c.grownups),
    tunes: (c.tunes || []).map((t) => ({ id: t.id, name: t.name || '', notes: (t.notes || []).map((x) => ({ n: Number(x.n) || 0, beats: Number(x.beats) || 1 })) })),
    codes: (c.codes || []).map((x) => ({
      id: x.id, name: x.name || '', who: WHO.includes(x.who) ? x.who : 'all', when: x.when === 'played' ? 'played' : 'written',
      rhythm: x.rhythm === true, anyKey: x.anyKey === true,
      notes: (x.notes || []).map((y) => ({ n: Number(y.n) || 0, beats: Number(y.beats) || 1 })),
      do: (x.do || []).map((y) => ({ kind: y.kind, text: y.text || '', tune: y.tune || '', href: y.href || '' }))
    })),
    photos: (c.photos || []).map((p) => ({ file: p.file, y: Number(p.y) || 0 })),
    tour: Array.isArray(c.tour) ? c.tour.map((t) => ({ id: t.id, title: t.title || '', text: t.text || '', at: t.at || '', pic: t.pic || '' })) : null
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
      h('td', { class: 'used' }, p ? (p.href.trim() && p.tag !== 'soon' ? 'Open' : 'Coming soon') : ''),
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
    h('p', { class: 'hint' }, 'A place with a link is open. Without one, or tagged Coming soon, it says “Coming soon”; tagged, its link still opens for you.'),
    h('table', { class: 'stations places' },
      h('thead', {}, h('tr', {}, ['Icon', 'Name', 'Words under it', 'Link', 'Tag', 'Second button', 'Its link', 'On', ''].map((t) => h('th', {}, t)))),
      h('tbody', {}, draft.places.map((p) => {
        const bad = placeProblem(p);
        return h('tr', { class: bad ? 'bad' : '' },
          h('td', { class: 'icon-cell', 'data-label': 'Icon' }, cellInput(p, 'icon', `Icon, ${p.name || 'new place'}`)),
          h('td', { 'data-label': 'Name' }, cellInput(p, 'name', `Name, ${p.name || 'new place'}`, { placeholder: 'Name' }), bad ? h('small', { class: 'why' }, bad) : null),
          h('td', { 'data-label': 'Words under it' }, cellInput(p, 'about', `Words under it, ${p.name}`)),
          h('td', { 'data-label': 'Link' }, cellInput(p, 'href', `Link, ${p.name}`, { placeholder: 'Coming soon', link: true })),
          h('td', { 'data-label': 'Tag' }, h('select', { 'aria-label': `Tag, ${p.name}`, onchange: (e) => { p.tag = e.target.value; changed(); } },
            [['', 'None'], ['alpha', 'Alpha'], ['beta', 'Beta'], ['soon', 'Coming soon']].map(([v, t]) => h('option', { value: v, selected: p.tag === v }, t)))),
          h('td', { 'data-label': 'Second button' }, cellInput(p, 'extraLabel', `Second button, ${p.name}`, { placeholder: '(none)' })),
          h('td', { 'data-label': 'Its link' }, cellInput(p, 'extraHref', `Second button's link, ${p.name}`, { link: true })),
          h('td', { class: 'used', 'data-label': 'On' }, used(p.id) || '—'),
          h('td', { class: 'tools' }, confirmButton('Delete', 'Delete it?', () => {
            draft.places = draft.places.filter((x) => x !== p);
            for (const k of ['kids', 'grownups']) draft[k].places = draft[k].places.filter((id) => id !== p.id);
            changed();
          })));
      }))),
    h('button', { class: 'add', onclick: () => { draft.places.push({ id: newId('p'), name: '', icon: '', about: '', href: '', extraLabel: '', extraHref: '', tag: 'alpha' }); changed(); } }, '+ Place')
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

/* ---------- Secret codes ---------- */

let codeMaker = null;
let codeHost = null;
let codeOn = null;

function codesTab() {
  const list = draft.codes;
  codeAt = Math.max(0, Math.min(list.length - 1, codeAt));
  const c = list[codeAt];
  const pick = h('div', { class: 'seg' },
    list.map((x, i) => h('button', { class: i === codeAt ? 'on' : '', onclick: () => { codeAt = i; render(); } }, x.name.trim() || '(no name)')),
    h('button', { 'aria-label': 'Add a secret code', disabled: list.length >= 24, onclick: () => {
      list.push({ id: newId('c'), name: '', who: 'all', when: 'written', rhythm: false, anyKey: false, notes: [], do: [{ kind: 'message', text: '', tune: '', href: '' }] });
      codeAt = list.length - 1;
      changed();
      app.querySelector('[aria-label="Code name"]')?.focus();
    } }, '+ Code'));
  if (!c) return [pick];
  if (!codeMaker) {
    const band = h('div', {});
    const bar = h('div', {});
    codeHost = h('div', { class: 'tune-host' }, band, bar);
    codeMaker = new TuneMaker(band, bar, { ring, onChange: (notes) => { if (codeOn) codeOn.notes = notes; changed(); } });
  }
  if (codeOn !== c) { codeOn = c; codeMaker.set(c.notes); }
  const bad = codeProblem(c, draft.tunes);
  const inTunes = c.notes.length ? draft.tunes.filter((t) => heard(c, t.notes)).map((t) => t.name || '(no name)') : [];
  const select = (label, value, options, set) => h('select', { 'aria-label': label, onchange: (e) => { set(e.target.value); changed(); } },
    Object.entries(options).map(([v, name]) => h('option', { value: v, selected: v === value }, name)));
  const check = (label, key) => h('label', { class: 'check' },
    h('input', { type: 'checkbox', checked: c[key], 'aria-label': label, onchange: (e) => { c[key] = e.target.checked; changed(); } }), label);
  const steps = c.do.map((x, i) => h('li', {},
    select(`What happens ${i + 1}`, x.kind, DOES, (v) => { x.kind = v; }),
    x.kind === 'message' ? h('input', { class: 'grow', value: x.text, placeholder: 'Words', 'aria-label': `Words ${i + 1}`, maxlength: 120, onchange: (e) => { x.text = e.target.value; changed(); } })
      : x.kind === 'tune' ? select(`Tune ${i + 1}`, x.tune, { '': 'Pick a tune', ...Object.fromEntries(draft.tunes.map((t) => [t.id, t.name || '(no name)'])) }, (v) => { x.tune = v; })
      : x.kind === 'go' ? (() => {
        const el = h('input', { class: 'grow', value: x.href, placeholder: '/radio/', 'aria-label': `Page ${i + 1}`, onchange: (e) => { x.href = e.target.value; changed(); } });
        el.setAttribute('list', 'pages');
        el.spellcheck = false;
        return el;
      })() : h('span', { class: 'grow' }),
    h('button', { class: 'icon', 'aria-label': `Take out ${i + 1}`, onclick: () => { c.do.splice(i, 1); changed(); } }, '✕')));
  return [
    pick,
    h('div', { class: 'bar tune-name' },
      h('label', {}, 'Name', h('input', { value: c.name, placeholder: 'Name', 'aria-label': 'Code name', onchange: (e) => { c.name = e.target.value; changed(); } })),
      confirmButton('Delete', 'Delete it?', () => { list.splice(codeAt, 1); codeOn = null; changed(); }),
      bad ? h('small', { class: 'why' }, bad) : null),
    h('div', { class: 'bar code-opts' },
      select('Shows on', c.who, WHO_NAMES, (v) => { c.who = v; }),
      select('When', c.when, { written: 'As soon as it’s written', played: 'When it’s played' }, (v) => { c.when = v; }),
      check('Rhythm counts', 'rhythm'),
      check('Starting on any note', 'anyKey')),
    codeHost,
    inTunes.length ? h('p', { class: 'why soft' }, `Also in ${inTunes.join(', ')}`) : null,
    h('h2', {}, 'What happens'),
    h('ol', { class: 'code-steps' }, steps),
    h('button', { class: 'add', disabled: c.do.length >= CODE_STEPS, onclick: () => { c.do.push({ kind: 'party', text: '', tune: '', href: '' }); changed(); } }, '+ Something else')
  ].filter(Boolean);
}

/* ---------- Photos ---------- */

const upload = h('input', { type: 'file', accept: 'image/*', hidden: true, 'aria-label': 'Photo file', onchange: async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file || !draft) return;
  status = 'Adding the photo…';
  render();
  try {
    draft.photos.push({ file: await uploadPicture(file, 2400), y: 30 });
    changed();
  } catch (err) {
    status = err.message;
    render();
  }
} });

function photosTab() {
  const shown = draft.photos;
  const all = [...shown.map((p) => p.file), ...files.filter((f) => !shown.some((p) => p.file === f))];
  return [
    h('p', { class: 'hint' }, 'Photos show behind the top of the homepage, one at a time, in this order.'),
    h('ul', { class: 'photos' }, all.map((file) => {
      const i = shown.findIndex((p) => p.file === file);
      const p = shown[i];
      const added = file.startsWith('/');
      const thumb = h('img', { class: 'thumb', src: added ? file : `/home/photos/${file}`, alt: '' });
      if (p) thumb.style.objectPosition = `50% ${p.y}%`;
      return h('li', { class: p ? '' : 'off' },
        thumb,
        h('div', { class: 'ctl' },
          h('strong', {}, added ? `Added photo ${i + 1}` : file),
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
          p ? h('button', { onclick: () => { shown.splice(i, 1); changed(); } }, added ? 'Remove' : 'Hide')
            : h('button', { disabled: shown.length >= 12, onclick: () => { shown.push({ file, y: 20 }); changed(); } }, 'Show')));
    })),
    h('button', { class: 'add', disabled: shown.length >= 12, onclick: () => upload.click() }, '+ Add a photo'),
    upload
  ];
}

/* ---------- Tour ---------- */

const tourUpload = h('input', { type: 'file', accept: 'image/*', hidden: true, 'aria-label': 'Tour picture file', onchange: async (e) => {
  const file = e.target.files[0];
  const stop = tourUpload.stop;
  e.target.value = '';
  if (!file || !stop) return;
  status = 'Adding the picture…';
  render();
  try {
    stop.pic = await uploadPicture(file, 1200);
    changed();
  } catch (err) {
    status = err.message;
    render();
  }
} });

function tourTab() {
  const list = draft.tour;
  const ids = new Set(draft.places.map((p) => p.id));
  const targets = {
    '': 'Nothing (middle of the screen)',
    ...Object.fromEntries(draft.places.map((p) => [`place:${p.id}`, `${p.icon ? p.icon + ' ' : ''}${p.name || '(no name)'}`])),
    switch: 'Kids button', sound: 'Sound button', bulletin: 'Email updates'
  };
  const select = (label, value, options, set) => h('select', { 'aria-label': label, onchange: (e) => { set(e.target.value); } },
    Object.entries(options).map(([v, name]) => h('option', { value: v, selected: v === value }, name)));
  return [
    h('ol', { class: 'tour-stops' }, list.map((t, i) => {
      const n = i + 1;
      const bad = tourProblem(t, ids);
      const pics = { '': 'No picture', ...TOUR_PICS, ...(LIVE_PIC.test(t.pic) ? { [t.pic]: 'Picture from this device' } : {}), upload: 'Add one from this device…' };
      return h('li', { class: bad ? 'bad' : '' },
        h('div', { class: 'bar' },
          h('span', { class: 'n' }, String(n)),
          h('input', { class: 'grow', value: t.title, placeholder: 'Title', maxlength: 40, 'aria-label': `Title ${n}`, onchange: (e) => { t.title = e.target.value; changed(); } }),
          arrows(list, i, `stop ${n}`),
          confirmButton('Delete', 'Delete it?', () => { list.splice(i, 1); changed(); })),
        h('textarea', { rows: 2, maxlength: 600, 'aria-label': `Words ${n}`, oninput: (e) => grow(e.target), onchange: (e) => { t.text = e.target.value; changed(); } }, t.text),
        h('div', { class: 'bar' },
          h('label', {}, 'Points at', select(`Points at ${n}`, t.at in targets ? t.at : '', targets, (v) => { t.at = v; changed(); })),
          h('label', {}, 'Picture', select(`Picture ${n}`, t.pic, pics, (v) => {
            if (v === 'upload') { tourUpload.stop = t; tourUpload.click(); render(); return; }
            t.pic = v;
            changed();
          }))),
        t.pic && (t.pic in TOUR_PICS || LIVE_PIC.test(t.pic)) ? h('img', { class: 'tour-thumb', src: t.pic, alt: '' }) : null,
        bad ? h('small', { class: 'why' }, bad) : null);
    })),
    h('button', { class: 'add', disabled: list.length >= TOUR_STOPS, onclick: () => {
      list.push({ id: newId('s'), title: '', text: '', at: '', pic: '' });
      changed();
      app.querySelector(`[aria-label="Title ${list.length}"]`)?.focus();
    } }, '+ Stop'),
    tourUpload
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
  const bad = draft.places.filter(placeProblem).length + draft.tunes.filter(tuneProblem).length + draft.codes.filter((c) => codeProblem(c, draft.tunes)).length
    + draft.tour.filter((t) => tourProblem(t, new Set(draft.places.map((p) => p.id)))).length;
  const whole = bad ? '' : cleanHome(draft);
  const body = tab === 'places' ? placesTab() : tab === 'tunes' ? tunesTab() : tab === 'codes' ? codesTab()
    : tab === 'photos' ? photosTab() : tab === 'tour' ? tourTab() : tab === 'question' ? questionTab() : sideTab(tab === 'grownups' ? 'grownups' : 'kids');

  app.replaceChildren(...top,
    h('div', { class: 'bar' },
      h('button', { class: 'primary', disabled: !pending || bad > 0 || typeof whole === 'string', onclick: publish }, 'Publish to site'),
      pending ? h('a', { class: 'back', href: `/home/?preview#${tab === 'grownups' || tab === 'tour' ? 'grownups' : 'kids'}`, target: '_blank', rel: 'noopener' }, 'Preview draft ↗') : null,
      pending ? h('button', { onclick: () => { draft = clone(site); changed(); } }, 'Discard changes') : null,
      h('button', { onclick: download }, 'Download')),
    h('p', { class: 'status' + (pending ? ' draft' : '') + (bad || typeof whole === 'string' ? ' bad' : '') },
      status || (bad ? `${bad} ${bad === 1 ? 'thing needs' : 'things need'} fixing` : typeof whole === 'string' ? whole : pending ? 'Not published yet' : '')),
    h('div', { class: 'seg tabs' }, TABS.map(([id, name]) => h('button', { class: tab === id ? 'on' : '', onclick: () => { tab = id; save(TAB_KEY, id); render(); } }, name))),
    h('datalist', { id: 'pages' }, PAGES.map((p) => h('option', { value: p }))),
    ...body);

  for (const el of app.querySelectorAll('.tour-stops textarea')) grow(el);
  if (active && (makerHost?.contains(active) || codeHost?.contains(active))) active.focus({ preventScroll: true });
  else if (focus) {
    const el = [...app.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === focus);
    if (el) el.focus();
  }
}

render();
start();
