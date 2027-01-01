/* Hall of Fame (/studio/fame/): each year's class, when it is revealed, and its inductees: name,
   what they are, their years, a picture (from this device: drawn afresh without what a camera
   keeps, and uploaded straight away, ../pics.js) and who it's by, the blurb, stats, links and
   their music: up to three tunes from MusicXML files or Notation Station (../notation/from.js), a
   few bars each (hall-of-fame/music.js).
   "Open file" fills a class from a .json file ({ year, reveal?, inductees }, or a whole fame.json),
   whose pictures may come inside it as data: URLs (picData), uploaded the same way, and whose
   tunes are { title, xml (MusicXML), bars? }, kept the same way.
   Kept on this device as a draft ("Preview" shows it on the Hall of Fame, every class open, in
   this browser only); "Publish to site" puts it on the site (/studio/api/live/fame, see
   worker/index.js). The site shows a class's inductees only once its reveal time has come;
   until then it counts down to it. hall-of-fame/clean.js says what it may hold. */

import { h, confirmButton, grow } from '../dom.js';
import { cleanFame, fromEditor, inducteeProblem, isOpen, slug, fameFit, FIT, MAX_INDUCTEES, MAX_BLURB, MAX_STATS, MAX_LINKS, MAX_TUNES, MAX_BARS } from '/hall-of-fame/clean.js';
import { framed, refit } from '/hall-of-fame/frame.js';
import { snippet, barsIn } from '/hall-of-fame/music.js';
import { readPieceFile } from '/lesson/score.js';
import { uploadPicture } from '../pics.js';
import { pickTune, origin } from '../notation/from.js';

const app = document.getElementById('app');
const DRAFT = 'studio-fame-draft';   // /hall-of-fame/?preview reads this too
const clone = (o) => JSON.parse(JSON.stringify(o));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
let site = { classes: [] };
let draft = { classes: [] };
let year = 0;
let status = '';
let busy = '';

function keep() {
  try {
    if (same(draft, site)) localStorage.removeItem(DRAFT);
    else localStorage.setItem(DRAFT, JSON.stringify(draft));
  } catch { /* not kept */ }
}

function changed() { status = ''; keep(); draw(); }

const blank = () => ({ id: '', name: '', role: '', years: '', pic: '', fit: null, credit: '', creditHref: '', blurb: '', stats: [], links: [], music: [] });

/* Any fame file, as the editor holds it: every field there, '' for none. */
function normal(c) {
  return {
    classes: (c?.classes || []).map((k) => ({
      year: Number(k.year) || new Date().getFullYear() + 1,
      reveal: k.reveal || '',
      inductees: (k.inductees || []).map((p) => ({
        ...blank(), ...Object.fromEntries(Object.entries(p).filter(([key]) => key in blank())),
        stats: (p.stats || []).map((s) => ({ label: s.label || '', value: s.value || '' })),
        links: (p.links || []).map((l) => ({ label: l.label || '', href: l.href || '' })),
        music: (p.music || []).map((t) => ({ title: t.title || '', xml: t.xml || '', bars: t.bars || 0, from: t.from || '' })),
      })),
    })).sort((a, b) => b.year - a.year),
  };
}

/* What goes to the site (fromEditor: empty inductees left out, each with an id from its name). */
const body = () => cleanFame(fromEditor(draft));

async function fetchSite() {
  const r = await fetch('/studio/api/live/fame', { cache: 'no-store' });
  if (r.status === 401) throw new Error('Sign in again');
  if (r.ok) return normal(await r.json());
  if (r.status !== 404) throw new Error(`Could not read the site (${r.status})`);
  // Nothing published yet: the repo's copy (its classes, with nobody in them yet).
  try {
    const f = await fetch('/hall-of-fame/fame.json', { cache: 'no-store' });
    if (f.ok) return normal(await f.json());
  } catch { /* none */ }
  return { classes: [] };
}

/* ---------- Times ---------- */

const pad = (n) => String(n).padStart(2, '0');
function localInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
const when = (iso) => new Date(iso).toLocaleString([], { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });

/* ---------- One inductee ---------- */

const field = (obj, key, label, props = {}) => h('input', {
  value: obj[key], 'aria-label': label, placeholder: props.placeholder || label, maxlength: props.max || 120, class: props.class || '',
  spellcheck: props.link ? false : undefined, dataset: { k: props.k },
  onchange: (e) => { obj[key] = e.target.value.trim(); if (props.then) props.then(); changed(); }
});

function move(list, i, by) {
  const j = i + by;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  changed();
}

/* The picture in its two frames, the big oval on their page and their note on the staff, as the page
   shows them (frame.js): drag either to move the picture, and Note zoom to show more or less of it in the note. */
function fitPart(p) {
  const now = () => ({ ...FIT, ...p.fit });
  const frames = [];
  const put = (f) => { p.fit = fameFit(f); for (const b of frames) refit(b, p.fit); zoom.value = String(now().zoom); };
  const frame = (cls, inner) => {
    const box = framed(p.pic, p.fit, inner);
    frames.push(box);
    const el = h('div', { class: cls, onpointerdown: (e) => {
      e.preventDefault();
      const img = box.querySelector('img'), scale = box.getBoundingClientRect().width / box.offsetWidth || 1;
      const slack = [box.offsetWidth - img.offsetWidth, box.offsetHeight - img.offsetHeight];
      const from = now(), x0 = e.clientX, y0 = e.clientY;
      el.setPointerCapture?.(e.pointerId);
      const move = (ev) => put({ ...from,
        x: slack[0] ? from.x + (100 * (ev.clientX - x0)) / scale / slack[0] : from.x,
        y: slack[1] ? from.y + (100 * (ev.clientY - y0)) / scale / slack[1] : from.y });
      const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); changed(); };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    } }, inner ? h('span', {}, box) : box);
    return el;
  };
  const big = frame('fit-big');
  big.querySelector('img').classList.add('thumb');
  const zoom = h('input', { type: 'range', min: 50, max: 200, step: 5, value: String(now().zoom), 'aria-label': 'Note zoom',
    oninput: (e) => put({ ...now(), zoom: Number(e.target.value) }), onchange: () => changed() });
  return h('div', { class: 'fit' },
    h('div', { class: 'frames' }, big, frame('fit-head', true)),
    h('label', { class: 'zoom' }, 'Note zoom', zoom),
    p.fit ? h('button', { class: 'reset', onclick: () => { p.fit = null; changed(); } }, 'Reset') : null);
}

function picPart(p, k) {
  const fileIn = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    busy = `${k}.pic`;
    draw();
    try { p.pic = await uploadPicture(f, 1200); status = ''; } catch (err) { status = err.message; }
    busy = '';
    keep();
    draw();
  } });
  return h('div', { class: 'pic-col' },
    p.pic ? fitPart(p) : h('div', { class: 'thumb none' }, busy === `${k}.pic` ? 'Uploading…' : ''),
    fileIn,
    h('div', { class: 'row' },
      h('button', { disabled: busy === `${k}.pic`, onclick: () => fileIn.click() }, p.pic ? 'Change picture' : 'Add picture'),
      p.pic ? h('button', { class: 'icon', 'aria-label': `Remove ${p.name || 'the'} picture`, onclick: () => { p.pic = ''; changed(); } }, '✕') : null),
    field(p, 'credit', 'Picture credit', { max: 200, k: `${k}.credit` }),
    field(p, 'creditHref', 'Credit link', { placeholder: 'https://', max: 500, link: true, k: `${k}.creditHref` }));
}

function pairs(list, keys, what, max, k) {
  return h('div', { class: 'pairs' },
    list.map((x, i) => h('div', { class: 'row' },
      field(x, keys[0][0], `${what} ${i + 1} ${keys[0][1]}`, { placeholder: keys[0][1], max: keys[0][2], k: `${k}.${i}.a` }),
      field(x, keys[1][0], `${what} ${i + 1} ${keys[1][1]}`, { placeholder: keys[1][1], max: keys[1][2], class: 'grow', link: keys[1][0] === 'href', k: `${k}.${i}.b` }),
      h('button', { class: 'icon', 'aria-label': `Remove ${what.toLowerCase()} ${i + 1}`, onclick: () => { list.splice(i, 1); changed(); } }, '✕'))),
    list.length < max ? h('button', { class: 'add', onclick: () => { list.push({ [keys[0][0]]: '', [keys[1][0]]: '' }); changed(); } }, `+ ${what}`) : null);
}

/* Their music: each tune's title and how many of its bars show; + Music adds MusicXML files. */
function musicPart(p, k) {
  async function add(files) {
    status = '';
    for (const f of files) {
      if (p.music.length >= MAX_TUNES) break;
      try { p.music.push({ ...snippet(await readPieceFile(f), f.name), from: f.from || '' }); } catch (err) { status = err.message; }
    }
    keep();
    draw();
  }
  // A tune from Notation Station as it is there now, with its title and bars as they are here.
  async function again(t, f) {
    status = '';
    try {
      const got = snippet(await readPieceFile(f), f.name);
      Object.assign(t, { xml: got.xml, bars: Math.min(t.bars || got.bars, barsIn(got.xml)), from: f.from });
    } catch (err) { status = err.message; }
    keep();
    draw();
  }
  const fileIn = h('input', { type: 'file', accept: '.musicxml,.xml,.mxl', multiple: true, hidden: true, onchange: (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    add(files);
  } });
  return h('div', { class: 'pairs' },
    p.music.map((t, i) => {
      const most = Math.min(MAX_BARS, barsIn(t.xml)) || 1;
      return h('div', { class: 'row' },
        field(t, 'title', `Tune ${i + 1} title`, { placeholder: 'Title', max: 80, class: 'grow', k: `${k}.music.${i}.title` }),
        h('label', { class: 'bars' }, 'Bars',
          h('input', { type: 'number', min: 1, max: most, value: String(t.bars || most), 'aria-label': `Tune ${i + 1} bars`, dataset: { k: `${k}.music.${i}.bars` },
            onchange: (e) => { const n = Math.round(Number(e.target.value)); t.bars = n >= 1 && n <= most ? n : t.bars; changed(); } })),
        t.from ? origin(t.from, (f) => again(t, f)) : null,
        h('button', { class: 'icon', 'aria-label': `Remove tune ${i + 1}`, onclick: () => { p.music.splice(i, 1); changed(); } }, '✕'));
    }),
    fileIn,
    p.music.length < MAX_TUNES ? h('div', { class: 'row' }, h('button', { class: 'add', onclick: () => fileIn.click() }, '+ Music'),
      h('button', { class: 'add', onclick: async () => { const f = await pickTune(); if (f) add([f]); } }, '+ From Notation Station')) : null);
}

function card(c, p, i) {
  const k = `${c.year}.${i}`;
  const why = (p.name || p.blurb || p.pic) ? inducteeProblem(p) : '';
  return h('li', { class: `card inductee${why ? ' bad' : ''}` },
    h('div', { class: 'row head' },
      h('span', { class: 'num' }, String(i + 1)),
      field(p, 'name', 'Name', { class: 'big grow', max: 80, k: `${k}.name`, then: () => { p.id = slug(p.name); } }),
      h('button', { class: 'icon', 'aria-label': 'Move earlier', disabled: i === 0, onclick: () => move(c.inductees, i, -1) }, '▲'),
      h('button', { class: 'icon', 'aria-label': 'Move later', disabled: i === c.inductees.length - 1, onclick: () => move(c.inductees, i, 1) }, '▼'),
      confirmButton('Remove', 'Remove?', () => { c.inductees.splice(i, 1); changed(); })),
    h('div', { class: 'cols' },
      picPart(p, k),
      h('div', { class: 'main-col' },
        h('div', { class: 'row' },
          field(p, 'role', 'What', { placeholder: 'Composer', max: 60, class: 'grow', k: `${k}.role` }),
          field(p, 'years', 'Years', { placeholder: '1685–1750', max: 40, k: `${k}.years` })),
        h('textarea', { rows: 6, maxlength: MAX_BLURB, 'aria-label': 'Blurb', placeholder: 'Blurb', dataset: { k: `${k}.blurb` },
          oninput: (e) => grow(e.target), onchange: (e) => { p.blurb = e.target.value.trim(); changed(); } }, p.blurb),
        h('h3', {}, 'Stats'),
        pairs(p.stats, [['label', 'Label', 40], ['value', 'Value', 60]], 'Stat', MAX_STATS, `${k}.stats`),
        h('h3', {}, 'Links'),
        pairs(p.links, [['label', 'Label', 60], ['href', 'https://', 500]], 'Link', MAX_LINKS, `${k}.links`),
        h('h3', {}, 'Music'),
        musicPart(p, k))),
    why ? h('p', { class: 'why' }, why) : null);
}

/* ---------- Open a file ---------- */

/* A data: URL's picture (decoded here: the site's rules don't let a page fetch data: URLs). */
function dataBlob(url) {
  const m = /^data:(image\/[\w+.-]+);base64,(.*)$/s.exec(url);
  if (!m) throw new Error('A picture in that file is not readable');
  const bin = atob(m[2].replace(/\s+/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: m[1] });
}

async function openFile(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch { status = 'That file is not JSON'; draw(); return; }
  const list = Array.isArray(data?.classes) ? data.classes : [data];
  busy = 'file';
  status = 'Opening…';
  draw();
  try {
    for (const k of list) {
      const y = Number(k?.year) || year;
      if (!Array.isArray(k?.inductees)) throw new Error('No inductees in that file');
      for (const p of k.inductees) {
        if (typeof p.picData === 'string' && p.picData.startsWith('data:image/')) {
          status = `Uploading ${p.name || 'a'} picture…`;
          draw();
          p.pic = await uploadPicture(dataBlob(p.picData), 1200);
        }
        delete p.picData;
        if (Array.isArray(p.music)) {
          p.music = p.music.filter((t) => typeof t?.xml === 'string').slice(0, MAX_TUNES).map((t) => {
            const got = snippet(t.xml, t.title || p.name || '');
            const bars = Math.round(Number(t.bars));
            return { ...got, title: t.title || got.title, bars: bars >= 1 && bars <= barsIn(got.xml) ? bars : got.bars };
          });
        }
      }
      const got = normal({ classes: [{ year: y, reveal: k.reveal || '', inductees: k.inductees }] }).classes[0];
      const old = draft.classes.find((x) => x.year === y);
      if (old) { old.inductees = got.inductees; if (k.reveal) old.reveal = got.reveal; } else draft.classes.push(got);
      year = y;
    }
    draft.classes.sort((a, b) => b.year - a.year);
    status = '';
  } catch (err) {
    status = err.message;
  }
  busy = '';
  keep();
  draw();
}

/* ---------- The page ---------- */

function addClass() {
  const y = (draft.classes[0]?.year || new Date().getFullYear()) + 1;
  draft.classes.unshift({ year: y, reveal: '', inductees: [...Array(5)].map(blank) });
  year = y;
  changed();
}

function classPart(c) {
  const shown = c.reveal && isOpen(c);
  return h('section', { class: 'class' },
    h('div', { class: 'card class-head' },
      h('label', {}, 'Class of',
        h('input', { class: 'year', type: 'number', min: 2000, max: 2200, value: String(c.year), dataset: { k: 'year' },
          onchange: (e) => {
            const y = Number(e.target.value);
            if (Number.isInteger(y) && y >= 2000 && y <= 2200 && !draft.classes.some((x) => x !== c && x.year === y)) { c.year = y; year = y; draft.classes.sort((a, b) => b.year - a.year); }
            changed();
          } })),
      h('label', {}, 'Revealed',
        h('input', { type: 'datetime-local', value: localInput(c.reveal), dataset: { k: 'reveal' },
          onchange: (e) => { c.reveal = e.target.value ? new Date(e.target.value).toISOString() : ''; changed(); } })),
      h('button', { onclick: () => { c.reveal = new Date().toISOString(); changed(); } }, 'Now'),
      h('span', { class: `chip${shown ? ' open' : ''}` }, !c.reveal ? 'Sealed' : shown ? 'Revealed' : `Sealed until ${when(c.reveal)}`),
      h('span', { class: 'grow' }),
      confirmButton('Remove class', 'Remove?', () => { draft.classes = draft.classes.filter((x) => x !== c); year = draft.classes[0]?.year || 0; changed(); })),
    h('ol', { class: 'inductees' }, c.inductees.map((p, i) => card(c, p, i))),
    c.inductees.length < MAX_INDUCTEES ? h('button', { class: 'add', onclick: () => { c.inductees.push(blank()); changed(); } }, '+ Inductee') : null);
}

function draw() {
  const k = document.activeElement?.dataset?.k;
  const out = body();
  const bad = typeof out === 'string' ? out : '';
  const draftNow = !same(draft, site);
  if (!draft.classes.some((c) => c.year === year)) year = draft.classes[0]?.year || 0;
  const c = draft.classes.find((x) => x.year === year);
  const fileIn = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: (e) => { if (e.target.files[0]) openFile(e.target.files[0]); e.target.value = ''; } });
  app.replaceChildren(
    h('div', { class: 'bar' },
      h('h1', { class: 'grow' }, 'Hall of Fame'),
      fileIn,
      h('button', { disabled: !!busy || !c, onclick: () => fileIn.click() }, 'Open file'),
      h('a', { class: 'button', href: '/hall-of-fame/?preview', target: '_blank' }, 'Preview'),
      h('button', { class: 'primary', disabled: !!bad || !draftNow || !!busy, onclick: publish }, 'Publish to site')),
    h('p', { class: `status${bad ? ' bad' : draftNow ? ' draft' : ''}` },
      status || (bad ? `Can't publish yet: ${bad}.` : draftNow ? 'Changes here are only on this device until you Publish to site.' : 'Matches the site.')),
    h('div', { class: 'tabs', role: 'tablist' },
      draft.classes.map((x) => h('button', { role: 'tab', 'aria-selected': String(x.year === year), onclick: () => { year = x.year; draw(); } }, String(x.year))),
      h('button', { class: 'add', onclick: addClass }, '+ Class')),
    c ? classPart(c) : null);
  for (const t of app.querySelectorAll('textarea')) grow(t);
  if (k) app.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus();
}

async function publish(e) {
  const out = body();
  if (typeof out === 'string') return;
  e.currentTarget.disabled = true;
  status = 'Publishing…';
  draw();
  try {
    const r = await fetch('/studio/api/live/fame', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(out) });
    if (r.status === 401) throw new Error('your sign-in ran out. Reload the page and try again');
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `the site said ${r.status}`);
    site = normal(out);
    draft = clone(site);
    keep();
    status = 'Published.';
  } catch (err) {
    status = `Couldn't publish: ${err.message}`;
  }
  draw();
}

async function start() {
  try {
    site = await fetchSite();
  } catch (err) {
    app.replaceChildren(h('p', { class: 'status bad' }, err.message));
    return;
  }
  // A class the repo's copy has sealed starts with five places to fill.
  for (const c of site.classes) if (!c.inductees.length) c.inductees = [...Array(5)].map(blank);
  let mine = null;
  try { mine = JSON.parse(localStorage.getItem(DRAFT) || 'null'); } catch { /* none */ }
  draft = mine && Array.isArray(mine.classes) ? normal(mine) : clone(site);
  year = draft.classes[0]?.year || 0;
  keep();
  draw();
}

start();
