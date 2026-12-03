/* News posts (/studio/news/): the posts in the news column beside the places on the homepage.
   - The list on the left, newest first; "+ New post" starts one dated today.
   - A post: a title, words (a blank line starts a new paragraph), the day it is dated, which side
     of the homepage shows it (both, the kids', the grown-ups'), and if wanted a video (a YouTube
     link, or a video on this site) and a picture from this device. Under it, the post as the
     homepage will show it.
   - A picture is drawn afresh at most 1600 px across, as a JPEG, which leaves behind what a camera
     or phone keeps in the file (the time, the place, the device), and is uploaded straight away
     (/studio/api/live/pic/); the post shows it once it is published.
   Kept on this device as a draft ("Preview draft" shows it on the homepage, in this browser only);
   "Publish to site" puts it on the homepage right away (/api/live/news.json, see worker/index.js),
   and "Download" saves news.json, the same file tools/pull_live.py writes to home/news.json. */

import { h, grow, confirmButton } from '../dom.js';
import { cleanNews, postProblem, WHO } from '/home/clean.js';
import { postCard, day } from '/home/news.js';

const app = document.getElementById('app');
const DRAFT_KEY = 'studio-news-draft';   // /home/?preview reads this too
const PICK_KEY = 'studio-news-pick';
const WHO_NAMES = { all: 'Both sides', kids: 'Kids', grownups: 'Grown-ups' };

let site = null;      // what is on the site now
let draft = null;     // what is being written
let status = '';
let pick = load(PICK_KEY);

function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function save(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
const clone = (o) => JSON.parse(JSON.stringify(o));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const keep = () => save(DRAFT_KEY, same(draft, site) ? null : JSON.stringify(draft));
const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');
function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/* Newest first, as the homepage shows them; posts from the same day keep their order. */
const newestFirst = (list) => [...list].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

/* ---------- Load, publish, download ---------- */

async function start() {
  let c = null;
  for (const u of ['/api/live/news.json', '/home/news.json']) {
    try {
      const r = await fetch(u, { cache: 'no-store' });
      if (r.ok) { c = await r.json(); break; }
    } catch (e) {}
  }
  site = normal(c || {});
  let mine = null;
  try { mine = JSON.parse(load(DRAFT_KEY) || 'null'); } catch (e) {}
  draft = mine && Array.isArray(mine.posts) ? normal(mine) : clone(site);
  for (const p of oldPosts()) if (!draft.posts.some((x) => x.id === p.id)) draft.posts.push(p);
  keep();
  if (!draft.posts.some((p) => p.id === pick)) pick = newestFirst(draft.posts)[0]?.id || null;
  render();
}

/* Posts begun in the Homepage tool, before the news had a tool of its own: they come along once
   (studio/home/home.js keeps them aside for this). */
function oldPosts() {
  const found = [];
  for (const k of ['studio-news-from-home', 'studio-home-draft']) {
    let o = null;
    try { o = JSON.parse(load(k) || 'null'); } catch (e) {}
    if (!o || !Array.isArray(o.posts)) continue;
    found.push(...normal(o).posts);
    if (k === 'studio-home-draft') { delete o.posts; delete o.newsTitle; save(k, JSON.stringify(o)); }
    else save(k, null);
  }
  return found;
}

function normal(c) {
  return {
    heading: typeof c.heading === 'string' ? c.heading : 'News',
    posts: (c.posts || []).filter((p) => p && p.id).map((p) => ({
      id: p.id, date: p.date || '', who: WHO.includes(p.who) ? p.who : 'all',
      title: p.title || '', text: p.text || '', video: p.video || '', pic: p.pic || ''
    }))
  };
}

async function publish() {
  const body = cleanNews(draft);
  if (typeof body === 'string') { status = body; render(); return; }
  status = 'Publishing…';
  render();
  try {
    const r = await fetch('/studio/api/live/news', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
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
  const body = cleanNews(draft);
  if (typeof body === 'string') { status = body; render(); return; }
  const blob = new Blob([JSON.stringify(body, null, 1) + '\n'], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: 'news.json' });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ---------- Writing ---------- */

function choose(id) {
  pick = id;
  save(PICK_KEY, id);
}

function newPost() {
  const p = { id: 'n' + Date.now().toString(36), date: today(), who: 'all', title: '', text: '', video: '', pic: '' };
  draft.posts.unshift(p);
  choose(p.id);
  changed();
  app.querySelector('.nw-title')?.focus();
}

/* A picture from this device, drawn afresh as a JPEG at most 1600 px across, then uploaded. */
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
  const scale = Math.min(1, 1600 / Math.max(bw, bh));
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

async function addPicture(p, file) {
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
    p.pic = `/api/live/pic/${id}.jpg`;
    status = '';
    keep();
  } catch (e) {
    status = e.message;
  }
  render();
}

/* ---------- The page ---------- */

function changed() { keep(); status = ''; render(); }

/* While typing: the draft, the list, the bar and the post as it will look, without redrawing the box being typed in. */
function soft() {
  keep();
  status = '';
  app.querySelector('.nw-actions')?.replaceWith(actions());
  app.querySelector('.status')?.replaceWith(statusLine());
  app.querySelector('.nw-list')?.replaceWith(list());
  const p = draft.posts.find((x) => x.id === pick);
  if (p) {
    app.querySelector('.nw-preview')?.replaceWith(preview(p));
    app.querySelector('.nw-why')?.replaceWith(why(p));
  }
}

function problems() { return draft.posts.filter((p) => postProblem(p)).length; }

function actions() {
  const pending = !same(draft, site);
  const bad = problems();
  const p = draft.posts.find((x) => x.id === pick);
  return h('div', { class: 'bar nw-actions' },
    h('button', { class: 'primary', disabled: !pending || bad > 0, onclick: publish }, 'Publish to site'),
    pending ? h('a', { class: 'back', href: `/home/?preview#${p?.who === 'kids' ? 'kids' : 'grownups'}`, target: '_blank', rel: 'noopener' }, 'Preview draft ↗') : null,
    pending ? h('button', { onclick: () => { draft = clone(site); if (!draft.posts.some((x) => x.id === pick)) choose(newestFirst(draft.posts)[0]?.id || null); changed(); } }, 'Discard changes') : null,
    h('button', { onclick: download }, 'Download'));
}

function statusLine() {
  const pending = !same(draft, site);
  const bad = problems();
  return h('p', { class: 'status' + (pending ? ' draft' : '') + (bad ? ' bad' : '') },
    status || (bad ? `${bad} ${bad === 1 ? 'post needs' : 'posts need'} fixing` : pending ? 'Not published yet' : ''));
}

function list() {
  const changedIds = new Set(draft.posts.filter((p) => !site.posts.some((s) => same(s, p))).map((p) => p.id));
  return h('ol', { class: 'nw-list' }, newestFirst(draft.posts).map((p) => h('li', {},
    h('button', { class: 'nw-item' + (p.id === pick ? ' on' : '') + (postProblem(p) ? ' bad' : ''), 'aria-current': p.id === pick ? 'true' : null, onclick: () => pickPost(p.id) },
      h('strong', {}, p.title.trim() || p.text.trim().slice(0, 40) || 'New post'),
      h('small', {}, [day(p.date), p.who === 'all' ? '' : WHO_NAMES[p.who], changedIds.has(p.id) ? 'not published' : ''].filter(Boolean).join(' · '))))));
}

/* On a phone the post is below the list: it comes into view. */
function pickPost(id) {
  choose(id);
  render();
  if (matchMedia('(max-width: 760px)').matches) app.querySelector('.nw-edit')?.scrollIntoView({ block: 'start' });
}

function why(p) {
  const bad = postProblem(p);
  return h('p', { class: 'why nw-why', hidden: !bad }, bad);
}

function preview(p) {
  return h('div', { class: 'nw-preview' }, postCard(p));
}

function editor(p) {
  const words = h('textarea', {
    class: 'nw-words', value: p.text, placeholder: 'Words', 'aria-label': 'Words', rows: 6,
    oninput: (e) => { p.text = e.target.value; grow(e.target); soft(); }
  });
  requestAnimationFrame(() => grow(words));
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true, 'aria-label': 'Picture file', onchange: (e) => addPicture(p, e.target.files[0]) });
  const video = h('input', { value: p.video, placeholder: 'A YouTube link, or a video on this site', 'aria-label': 'Video', oninput: (e) => { p.video = e.target.value; soft(); } });
  video.spellcheck = false;
  return h('section', { class: 'nw-edit' },
    h('input', { class: 'title nw-title', value: p.title, placeholder: 'Title', 'aria-label': 'Title', oninput: (e) => { p.title = e.target.value; soft(); } }),
    h('div', { class: 'nw-row' },
      h('label', {}, 'Date', h('input', { type: 'date', value: p.date, 'aria-label': 'Date', onchange: (e) => { p.date = e.target.value; changed(); } })),
      h('label', {}, 'Shows on', h('select', { 'aria-label': 'Shows on', onchange: (e) => { p.who = e.target.value; changed(); } },
        WHO.map((w) => h('option', { value: w, selected: w === p.who }, WHO_NAMES[w])))),
      h('span', { class: 'grow' }),
      confirmButton('Delete post', 'Delete it?', () => {
        draft.posts = draft.posts.filter((x) => x !== p);
        choose(newestFirst(draft.posts)[0]?.id || null);
        changed();
      })),
    words,
    h('label', { class: 'nw-field' }, 'Video', video),
    h('div', { class: 'nw-field nw-pic' }, 'Picture',
      h('div', { class: 'nw-pic-row' },
        p.pic ? h('img', { src: p.pic, alt: '' }) : null,
        h('button', { onclick: () => file.click() }, p.pic ? 'Change picture' : 'Add a picture'),
        p.pic ? h('button', { class: 'danger', onclick: () => { p.pic = ''; changed(); } }, 'Take it off') : null,
        file)),
    why(p),
    h('h2', { class: 'nw-look' }, 'On the homepage'),
    preview(p));
}

function render() {
  const active = document.activeElement;
  const focus = active && active.getAttribute('aria-label');
  const caret = active && 'selectionStart' in active ? [active.selectionStart, active.selectionEnd] : null;
  const top = h('div', { class: 'bar' }, h('h1', {}, 'News posts'),
    h('span', { class: 'grow' }), h('a', { class: 'back', href: '/home/', target: '_blank', rel: 'noopener' }, 'Open the homepage ↗'));
  if (!draft) { app.replaceChildren(top, h('p', { class: 'status' }, 'Loading…')); return; }

  const p = draft.posts.find((x) => x.id === pick);
  app.replaceChildren(top, actions(), statusLine(),
    h('div', { class: 'nw' },
      h('aside', { class: 'nw-side' },
        h('button', { class: 'primary nw-new', onclick: newPost }, '+ New post'),
        list(),
        h('label', { class: 'nw-field nw-heading' }, 'Heading over the posts',
          h('input', { value: draft.heading, placeholder: 'News', 'aria-label': 'Heading over the posts', onchange: (e) => { draft.heading = e.target.value; changed(); } }))),
      p ? editor(p) : h('section', { class: 'nw-edit nw-none' }, h('button', { class: 'primary', onclick: newPost }, '+ Write the first post'))));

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
