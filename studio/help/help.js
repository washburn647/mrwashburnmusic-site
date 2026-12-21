/* Help (/studio/help/): the Help page's how-tos and questions (/help/).
   - How-tos: each has an icon, a title and parts. A part has a title, words, a picture (one of
     the homepage tour's drawings, or one from this device: drawn afresh, without what a camera
     keeps, and uploaded straight away, ../pics.js) and a video link (YouTube or a video on this
     site). In the words a blank line starts a paragraph, and lines starting "- " make a list.
   - Questions: a question and its answer, and follow-up questions under it, each with its own.
   Kept on this device as a draft ("Preview draft" shows it on the Help page, in this browser
   only); "Publish to site" puts it on the site right away (/api/live/help.json, see
   worker/index.js), and "Download" saves help.json, the same file tools/pull_live.py writes to
   help/help.json. help/clean.js says what it may hold. */

import { h, confirmButton, grow } from '../dom.js';
import { cleanHelp, partProblem, MAX_GUIDES, MAX_PARTS, MAX_FAQ, MAX_MORE, MAX_TEXT } from '/help/clean.js';
import { TOUR_PICS, LIVE_PIC } from '/home/clean.js';
import { uploadPicture } from '../pics.js';

const app = document.getElementById('app');
const DRAFT_KEY = 'studio-help-draft';   // /help/?preview reads this too
const TAB_KEY = 'studio-help-tab';
const TABS = [['guides', 'How-tos'], ['faq', 'Questions']];

let site = null;
let draft = null;
let status = '';
let tab = load(TAB_KEY) === 'faq' ? 'faq' : 'guides';

function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function save(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
const clone = (o) => JSON.parse(JSON.stringify(o));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const keep = () => save(DRAFT_KEY, same(draft, site) ? null : JSON.stringify(draft));
const newId = (p) => p + Math.random().toString(36).slice(2, 9);

/* Any help file, as the editor holds it: every field there, '' for none. */
function normal(c) {
  return {
    guides: (c?.guides || []).map((g) => ({
      id: g.id, icon: g.icon || '', title: g.title || '',
      parts: (g.parts || []).map((p) => ({ title: p.title || '', text: p.text || '', pic: p.pic || '', video: p.video || '' }))
    })),
    faq: (c?.faq || []).map((f) => ({ id: f.id, q: f.q || '', a: f.a || '', more: (f.more || []).map((m) => ({ id: m.id, q: m.q || '', a: m.a || '' })) }))
  };
}

async function start() {
  let c = null;
  for (const u of ['/api/live/help.json', '/help/help.json']) {
    try {
      const r = await fetch(u, { cache: 'no-store' });
      if (r.ok) { c = await r.json(); break; }
    } catch (e) {}
  }
  site = normal(c);
  let mine = null;
  try { mine = JSON.parse(load(DRAFT_KEY) || 'null'); } catch (e) {}
  draft = mine && Array.isArray(mine.guides) ? normal(mine) : clone(site);
  keep();
  render();
}

async function publish() {
  const body = cleanHelp(draft);
  if (typeof body === 'string') { status = body; render(); return; }
  status = 'Publishing…';
  render();
  try {
    const r = await fetch('/studio/api/live/help', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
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
  const body = cleanHelp(draft);
  if (typeof body === 'string') { status = body; render(); return; }
  const blob = new Blob([JSON.stringify(body, null, 1) + '\n'], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: 'help.json' });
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

function arrows(list, i, what) {
  return [
    h('button', { class: 'icon', 'aria-label': `Move ${what} earlier`, disabled: i === 0, onclick: () => move(list, i, -1) }, '▲'),
    h('button', { class: 'icon', 'aria-label': `Move ${what} later`, disabled: i === list.length - 1, onclick: () => move(list, i, 1) }, '▼')
  ];
}

const input = (obj, key, label, props = {}) => h('input', {
  value: obj[key], 'aria-label': label, placeholder: props.placeholder || '', maxlength: props.max || 200, class: props.class || '',
  spellcheck: props.link ? false : undefined, onchange: (e) => { obj[key] = e.target.value; changed(); }
});
const words = (obj, key, label, rows = 3) => h('textarea', {
  rows, maxlength: MAX_TEXT, 'aria-label': label, placeholder: 'Words',
  oninput: (e) => grow(e.target), onchange: (e) => { obj[key] = e.target.value; changed(); }
}, obj[key]);

/* ---------- How-tos ---------- */

const upload = h('input', { type: 'file', accept: 'image/*', hidden: true, 'aria-label': 'Picture file', onchange: async (e) => {
  const file = e.target.files[0];
  const part = upload.part;
  upload.value = '';
  if (!file || !part) return;
  status = 'Adding the picture…';
  render();
  try {
    part.pic = await uploadPicture(file, 1200);
    status = '';
    keep();
  } catch (err) {
    status = err.message;
  }
  render();
} });

function partRow(g, gi, list, i) {
  const p = list[i];
  const n = `${gi + 1}.${i + 1}`;
  const bad = partProblem(p);
  const pics = { '': 'No picture', ...TOUR_PICS, ...(p.pic && !(p.pic in TOUR_PICS) ? { [p.pic]: LIVE_PIC.test(p.pic) ? 'Picture from this device' : p.pic } : {}), upload: 'Add one from this device…' };
  return h('li', { class: bad ? 'bad' : '' },
    h('div', { class: 'bar' },
      input(p, 'title', `Part title ${n}`, { placeholder: 'Title (optional)', max: 80, class: 'grow' }),
      arrows(list, i, `part ${n}`),
      confirmButton('Delete', 'Delete it?', () => { list.splice(i, 1); changed(); })),
    words(p, 'text', `Part words ${n}`),
    h('div', { class: 'bar' },
      h('label', {}, 'Picture', h('select', { 'aria-label': `Picture ${n}`, onchange: (e) => {
        if (e.target.value === 'upload') { upload.part = p; upload.click(); render(); return; }
        p.pic = e.target.value;
        changed();
      } }, Object.entries(pics).map(([v, name]) => h('option', { value: v, selected: v === p.pic }, name)))),
      h('label', { class: 'wide' }, 'Video', input(p, 'video', `Video ${n}`, { placeholder: 'YouTube link (optional)', max: 300, link: true }))),
    p.pic && !partProblem({ ...p, video: '' }) ? h('img', { class: 'thumb', src: p.pic, alt: '' }) : null,
    bad ? h('small', { class: 'why' }, bad) : null);
}

function guidesTab() {
  const list = draft.guides;
  return [
    h('ol', { class: 'cards' }, list.map((g, i) => {
      const n = i + 1;
      return h('li', { class: g.title.trim() ? '' : 'bad' },
        h('div', { class: 'bar' },
          input(g, 'icon', `Icon ${n}`, { max: 16, class: 'icon-in' }),
          input(g, 'title', `Title ${n}`, { placeholder: 'Title', max: 60, class: 'grow big' }),
          h('a', { class: 'back', href: `/help/${same(draft, site) ? '' : '?preview'}#${g.id}`, target: '_blank', rel: 'noopener' }, 'Open ↗'),
          arrows(list, i, `how-to ${n}`),
          confirmButton('Delete', 'Delete it?', () => { list.splice(i, 1); changed(); })),
        g.title.trim() ? null : h('small', { class: 'why' }, 'Needs a title'),
        h('ol', { class: 'parts' },
          g.parts.map((_, k) => partRow(g, i, g.parts, k)),
          h('li', {}, h('button', { class: 'add', disabled: g.parts.length >= MAX_PARTS, onclick: () => {
            g.parts.push({ title: '', text: '', pic: '', video: '' });
            changed();
            app.querySelector(`[aria-label="Part words ${n}.${g.parts.length}"]`)?.focus();
          } }, '+ Part'))));
    })),
    h('button', { class: 'add', disabled: list.length >= MAX_GUIDES, onclick: () => {
      list.push({ id: newId('g'), icon: '', title: '', parts: [{ title: '', text: '', pic: '', video: '' }] });
      changed();
      app.querySelector(`[aria-label="Title ${list.length}"]`)?.focus();
    } }, '+ How-to'),
    upload
  ];
}

/* ---------- Questions ---------- */

const problem = (f) => (!f.q.trim() ? 'Needs a question' : !f.a.trim() ? 'Needs an answer' : '');

function faqTab() {
  const list = draft.faq;
  return [
    h('ol', { class: 'cards' }, list.map((f, i) => {
      const n = i + 1;
      const bad = problem(f);
      return h('li', { class: bad ? 'bad' : '' },
        h('div', { class: 'bar' },
          input(f, 'q', `Question ${n}`, { placeholder: 'Question', max: 200, class: 'grow big' }),
          arrows(list, i, `question ${n}`),
          confirmButton('Delete', 'Delete it?', () => { list.splice(i, 1); changed(); })),
        words(f, 'a', `Answer ${n}`, 2),
        bad ? h('small', { class: 'why' }, bad) : null,
        h('ol', { class: 'parts' },
          f.more.map((m, k) => {
            const nm = `${n}.${k + 1}`;
            const why = problem(m);
            return h('li', { class: why ? 'bad' : '' },
              h('div', { class: 'bar' },
                input(m, 'q', `Follow-up ${nm}`, { placeholder: 'Follow-up question', max: 200, class: 'grow' }),
                arrows(f.more, k, `follow-up ${nm}`),
                confirmButton('Delete', 'Delete it?', () => { f.more.splice(k, 1); changed(); })),
              words(m, 'a', `Follow-up answer ${nm}`, 2),
              why ? h('small', { class: 'why' }, why) : null);
          }),
          h('li', {}, h('button', { class: 'add', disabled: f.more.length >= MAX_MORE, onclick: () => {
            f.more.push({ id: newId('q'), q: '', a: '' });
            changed();
            app.querySelector(`[aria-label="Follow-up ${n}.${f.more.length}"]`)?.focus();
          } }, '+ Follow-up'))));
    })),
    h('button', { class: 'add', disabled: list.length >= MAX_FAQ, onclick: () => {
      list.push({ id: newId('q'), q: '', a: '', more: [] });
      changed();
      app.querySelector(`[aria-label="Question ${list.length}"]`)?.focus();
    } }, '+ Question')
  ];
}

/* ---------- The page ---------- */

function render() {
  const active = document.activeElement;
  const focus = active && active.getAttribute('aria-label');
  const top = [h('div', { class: 'bar' }, h('h1', {}, 'Help'),
    h('span', { class: 'grow' }), h('a', { class: 'back', href: '/help/', target: '_blank', rel: 'noopener' }, 'Open Help ↗'))];
  if (!draft) { app.replaceChildren(...top, h('p', { class: 'status' }, 'Loading…')); return; }

  const pending = !same(draft, site);
  const whole = cleanHelp(draft);
  app.replaceChildren(...top,
    h('div', { class: 'bar' },
      h('button', { class: 'primary', disabled: !pending || typeof whole === 'string', onclick: publish }, 'Publish to site'),
      pending ? h('a', { class: 'back', href: `/help/?preview${tab === 'faq' ? '#faq-title' : ''}`, target: '_blank', rel: 'noopener' }, 'Preview draft ↗') : null,
      pending ? h('button', { onclick: () => { draft = clone(site); changed(); } }, 'Discard changes') : null,
      h('button', { onclick: download }, 'Download')),
    h('p', { class: 'status' + (pending ? ' draft' : '') + (typeof whole === 'string' ? ' bad' : '') },
      status || (typeof whole === 'string' ? whole : pending ? 'Not published yet' : '')),
    h('div', { class: 'seg tabs' }, TABS.map(([id, name]) => h('button', { class: tab === id ? 'on' : '', onclick: () => { tab = id; save(TAB_KEY, id); render(); } }, name))),
    ...(tab === 'faq' ? faqTab() : guidesTab()));

  for (const el of app.querySelectorAll('.cards textarea')) grow(el);
  if (focus) {
    const el = [...app.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === focus);
    if (el) el.focus();
  }
}

render();
start();
