/* Song Videos (/videos/) in the studio.
   - One tab per category: its videos in order. Each has a title, a link (a YouTube link, a video
     file on this site, or a page on this site such as an interactive player in /videos/) and,
     if wanted, a picture on this site for its card. Without one the card shows the category's
     icon.
   - Categories: names, icons, colours and order (Music Class goes through them in this order).
   - Planner song: the song's name on the Class app's planner, when the title says it another
     way. Song Videos locks a video for a grade that hasn't had its song yet this year
     (/videos/progress.js); a video whose song isn't on the planner is always open, and says so here.
   - Hide: off Song Videos for now, kept here. Always unlocked: open for every grade, whatever the
     planner says.
   Kept on this device as a draft ("Preview draft" shows it on /videos/, in this browser only);
   "Publish to site" puts it on the site right away (/api/live/videos.json, checked by
   cleanVideos in /videos/links.js, as the Worker does), and "Download" saves videos.json, the
   same file tools/pull_live.py writes to videos/videos.json.
   A video added to the repo's videos.json (a new player) that isn't on the live list yet is put
   into the draft once, in its category, so Publish puts it on the site. One taken out here isn't
   offered again (OFFERED_KEY remembers it). */

import { h, confirmButton } from '../dom.js';
import { readLink, readPic, readSkip, cleanVideos } from '/videos/links.js';
import { plannerKeys } from '/videos/progress.js';

const app = document.getElementById('app');
const DRAFT_KEY = 'studio-videos-draft';   // /videos/?preview reads this too
const TAB_KEY = 'studio-videos-tab';
const OFFERED_KEY = 'studio-videos-offered';   // repo videos already put into a draft
const KIND = { yt: 'YouTube', file: 'Video file', page: 'Page' };

let site = null;
let planner = null;   // /api/videos/progress, when this year's plan has a calendar
let draft = null;
let status = '';
let tab = load(TAB_KEY) || '';

function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function save(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
const clone = (o) => JSON.parse(JSON.stringify(o));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const keep = () => save(DRAFT_KEY, same(draft, site) ? null : JSON.stringify(draft));
const newId = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const slug = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);

function normal(c) {
  return {
    categories: (c.categories || []).map((x) => ({
      id: x.id, name: x.name || '', icon: x.icon || '', color: x.color || '#5E7D4F',
      items: (x.items || []).map((it) => ({ id: it.id, title: it.title || '', song: it.song || '', link: it.link || '', pic: it.pic || '', skip: it.skip || '', hidden: it.hidden === true, open: it.open === true }))
    }))
  };
}

function itemProblem(it) {
  if (!it.title.trim()) return 'Needs a title';
  if (!it.link.trim()) return 'Needs a link';
  if (!readLink(it.link)) return 'A YouTube link, or a page or video on this site (starting with /)';
  if (readPic(it.pic) === null) return 'Pictures are on this site (starting with /), .png .jpg .webp .gif or .svg';
  if (readSkip(it.skip) === null) return 'Song starts: seconds, or minutes:seconds';
  return '';
}
const catProblem = (c) => (!c.name.trim() ? 'Needs a name' : '');
const problems = () => draft.categories.reduce((n, c) => n + (catProblem(c) ? 1 : 0) + c.items.filter(itemProblem).length, 0);

async function start() {
  let c = null, live = false;
  for (const u of ['/api/live/videos.json', '/videos/videos.json']) {
    try {
      const r = await fetch(u, { cache: 'no-store' });
      if (r.ok) { c = await r.json(); live = u.startsWith('/api/'); break; }
    } catch (e) {}
  }
  site = normal(c || { categories: [] });
  let repo = null;
  if (live) {
    try {
      const r = await fetch('/videos/videos.json', { cache: 'no-store' });
      if (r.ok) repo = normal(await r.json());
    } catch (e) {}
  }
  try {
    const r = await fetch('/api/videos/progress', { cache: 'no-store' });
    const p = r.ok ? await r.json() : null;
    if (p && Array.isArray(p.planned)) planner = p;
  } catch (e) {}
  let mine = null;
  try { mine = JSON.parse(load(DRAFT_KEY) || 'null'); } catch (e) {}
  draft = mine && Array.isArray(mine.categories) ? normal(mine) : clone(site);
  const added = repo ? offerNew(repo) : [];
  if (added.length) { keep(); status = `New on the site, not published yet: ${added.join(', ')}. Publish to put ${added.length > 1 ? 'them' : 'it'} on Song Videos.`; }
  if (tab !== 'categories' && !draft.categories.some((x) => x.id === tab)) tab = draft.categories[0]?.id || 'categories';
  render();
}

/* The repo's videos (new players) that the live list and the draft don't have, put into the
   draft in their category, each only once. */
function offerNew(repo) {
  let offered = [];
  try { offered = JSON.parse(load(OFFERED_KEY) || '[]'); } catch (e) {}
  const have = new Set();
  for (const list of [site, draft]) for (const x of list.categories) for (const it of x.items) { have.add(it.id); have.add(it.link); }
  const added = [];
  for (const rc of repo.categories) {
    const cat = draft.categories.find((x) => x.id === rc.id);
    if (!cat) continue;
    for (const it of rc.items) {
      if (have.has(it.id) || have.has(it.link) || offered.includes(it.id)) continue;
      cat.items.push(clone(it));
      offered.push(it.id);
      added.push(it.title);
    }
  }
  if (added.length) save(OFFERED_KEY, JSON.stringify(offered));
  return added;
}

async function publish() {
  const body = cleanVideos(draft);
  if (typeof body === 'string') { status = body; render(); return; }
  status = 'Publishing…';
  render();
  try {
    const r = await fetch('/studio/api/live/videos', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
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
  const body = cleanVideos(draft);
  if (typeof body === 'string') { status = body; render(); return; }
  const blob = new Blob([JSON.stringify(body, null, 1) + '\n'], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: 'videos.json' });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function changed() { keep(); status = ''; render(); }
function move(list, i, by) {
  const j = i + by;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  changed();
}
function input(obj, key, label, props = {}) {
  return h('input', {
    value: obj[key] || '', placeholder: props.placeholder || '', 'aria-label': label, spellcheck: props.plain ? false : undefined,
    onchange: (e) => { obj[key] = e.target.value; changed(); }
  });
}

function flag(obj, key, text, label) {
  return h('label', { class: 'flag' },
    h('input', { type: 'checkbox', checked: obj[key], 'aria-label': label, onchange: (e) => { obj[key] = e.target.checked; changed(); } }), text);
}

/* ---------- One category's videos ---------- */

function itemsTab(cat) {
  const rows = cat.items.map((it, i) => {
    const bad = itemProblem(it);
    const link = readLink(it.link);
    const pic = readPic(it.pic);
    return h('tr', { class: (bad ? 'bad' : '') + (it.hidden ? ' off' : '') },
      h('td', { class: 'move' },
        h('button', { class: 'icon', 'aria-label': `Move ${it.title || 'video'} earlier`, disabled: i === 0, onclick: () => move(cat.items, i, -1) }, '▲'),
        h('button', { class: 'icon', 'aria-label': `Move ${it.title || 'video'} later`, disabled: i === cat.items.length - 1, onclick: () => move(cat.items, i, 1) }, '▼')),
      h('td', { class: 'thumb', style: `--c:${cat.color}` }, pic ? h('img', { src: pic, alt: '' }) : h('span', {}, cat.icon)),
      h('td', { class: 'title', 'data-label': 'Title' }, input(it, 'title', `Title ${i + 1}`, { placeholder: 'Title' }), bad ? h('small', { class: 'why' }, bad) : null),
      h('td', { class: 'song', 'data-label': 'Planner song' }, input(it, 'song', `Planner song, ${it.title || i + 1}`, { placeholder: it.title || 'Planner song' }),
        planner && it.title.trim() && !plannerKeys(planner, cat.name, it).length ? h('small', { class: 'kind off' }, 'Not on the planner') : null),
      h('td', { class: 'link', 'data-label': 'Link' }, input(it, 'link', `Link, ${it.title || i + 1}`, { placeholder: 'https://youtu.be/…  or  /videos/…', plain: true }),
        link ? h('small', { class: 'kind' }, KIND[link.kind]) : null),
      h('td', { class: 'pic', 'data-label': 'Picture' }, input(it, 'pic', `Picture, ${it.title || i + 1}`, { placeholder: '(the icon)', plain: true })),
      h('td', { class: 'skip', 'data-label': 'Song starts' }, link && link.kind !== 'page' ? input(it, 'skip', `Song starts, ${it.title || i + 1}`, { placeholder: '0:00', plain: true }) : null),
      h('td', { class: 'flags' },
        flag(it, 'hidden', 'Hide', `Hide ${it.title || i + 1}`),
        flag(it, 'open', 'Always unlocked', `Always unlocked, ${it.title || i + 1}`)),
      h('td', { class: 'tools' },
        link ? h('a', { class: 'listen', href: link.kind === 'page' ? link.href : link.kind === 'file' ? link.src : link.link, target: '_blank', rel: 'noopener', title: 'Open', 'aria-label': `Open ${it.title}` }, '▶') : null,
        h('select', { 'aria-label': `Move ${it.title || 'video'} to`, onchange: (e) => {
          const to = draft.categories.find((x) => x.id === e.target.value);
          if (!to || to === cat) return;
          cat.items.splice(i, 1);
          to.items.push(it);
          changed();
        } }, draft.categories.map((x) => h('option', { value: x.id, selected: x === cat }, x === cat ? 'Move to…' : x.name || '(no name)'))),
        confirmButton('Delete', 'Delete it?', () => { cat.items.splice(i, 1); changed(); })));
  });
  return [
    cat.items.length ? h('table', { class: 'items stations' },
      h('thead', {}, h('tr', {}, ['', '', 'Title', 'Planner song', 'Link', 'Picture', 'Song starts', '', ''].map((t) => h('th', {}, t)))),
      h('tbody', {}, rows)) : null,
    h('button', { class: 'add', onclick: () => { cat.items.push({ id: newId('v'), title: '', song: '', link: '', pic: '', skip: '', hidden: false, open: false }); changed(); } }, '+ Video')
  ];
}

/* ---------- Categories ---------- */

// Gray for the first category (Vocal Warmup), then the rainbow in class order.
const RAINBOW = ['#7D8783', '#DC3B30', '#EC7F1A', '#E0A800', '#4E9A35', '#3F7FD0', '#4B4FB0', '#8E44AD'];

function categoriesTab() {
  const cats = draft.categories;
  return [
    h('p', { class: 'hint' }, 'Music Class goes through the categories in this order, skipping any with no videos.'),
    h('table', { class: 'catlist stations' },
      h('thead', {}, h('tr', {}, ['', 'Icon', 'Name', 'Colour', 'Videos', ''].map((t) => h('th', {}, t)))),
      h('tbody', {}, cats.map((c, i) => h('tr', { class: catProblem(c) ? 'bad' : '' },
        h('td', { class: 'move' },
          h('button', { class: 'icon', 'aria-label': `Move ${c.name} earlier`, disabled: i === 0, onclick: () => move(cats, i, -1) }, '▲'),
          h('button', { class: 'icon', 'aria-label': `Move ${c.name} later`, disabled: i === cats.length - 1, onclick: () => move(cats, i, 1) }, '▼')),
        h('td', { class: 'icon-in' }, input(c, 'icon', `Icon, ${c.name}`)),
        h('td', {}, input(c, 'name', `Name ${i + 1}`, { placeholder: 'Name' })),
        h('td', {}, h('input', { type: 'color', value: c.color, 'aria-label': `Colour, ${c.name}`, onchange: (e) => { c.color = e.target.value; changed(); } })),
        h('td', { class: 'count' }, String(c.items.length)),
        h('td', { class: 'tools' }, c.items.length ? null : confirmButton('Delete', 'Delete it?', () => { cats.splice(i, 1); changed(); })))))),
    h('button', { onclick: () => { cats.forEach((c, i) => { c.color = RAINBOW[Math.min(i, RAINBOW.length - 1)]; }); changed(); } }, 'Rainbow colours'),
    h('button', { class: 'add', disabled: cats.length >= 16, onclick: () => {
      let id = 'category';
      for (let n = 2; cats.some((x) => x.id === id); n++) id = 'category-' + n;
      cats.push({ id, name: '', icon: '♪', color: '#5E7D4F', items: [] });
      changed();
    } }, '+ Category')
  ];
}

/* ---------- The page ---------- */

function render() {
  const focus = document.activeElement && document.activeElement.getAttribute('aria-label');
  const top = [h('div', { class: 'bar' }, h('h1', {}, 'Song Videos'),
    h('span', { class: 'grow' }), h('a', { class: 'back', href: '/videos/', target: '_blank', rel: 'noopener' }, 'Open Song Videos ↗'))];
  if (!draft) { app.replaceChildren(...top, h('p', { class: 'status' }, 'Loading…')); return; }

  const pending = !same(draft, site);
  const bad = problems();
  const cat = draft.categories.find((x) => x.id === tab);
  app.replaceChildren(...top,
    h('div', { class: 'bar' },
      h('button', { class: 'primary', disabled: !pending || bad > 0, onclick: publish }, 'Publish to site'),
      pending ? h('a', { class: 'back', href: '/videos/?preview' + (cat ? `#/c/${cat.id}` : ''), target: '_blank', rel: 'noopener' }, 'Preview draft ↗') : null,
      pending ? h('button', { onclick: () => { draft = clone(site); changed(); } }, 'Discard changes') : null,
      h('button', { onclick: download }, 'Download')),
    h('p', { class: 'status' + (pending ? ' draft' : '') + (bad ? ' bad' : '') },
      status || (bad ? `${bad} ${bad === 1 ? 'thing needs' : 'things need'} fixing` : pending ? 'Not published yet' : '')),
    h('div', { class: 'seg cats' },
      draft.categories.map((c) => h('button', { class: tab === c.id ? 'on' : '', onclick: () => { tab = c.id; save(TAB_KEY, tab); render(); } },
        h('span', { class: 'chip', style: `background:${c.color}` }), c.icon ? c.icon + ' ' : '', c.name || '(no name)', h('span', { class: 'n' }, String(c.items.length)))),
      h('button', { class: tab === 'categories' ? 'on' : '', onclick: () => { tab = 'categories'; save(TAB_KEY, tab); render(); } }, '⚙ Categories')),
    ...(cat ? itemsTab(cat) : categoriesTab()));

  if (focus) {
    const el = [...app.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === focus);
    if (el) el.focus();
  }
}

render();
start();
