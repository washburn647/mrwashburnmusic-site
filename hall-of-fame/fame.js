/* The Hall of Fame (/hall-of-fame/): each year's class of inductees, newest first. Until a
   class's reveal its plaques are covered and a countdown runs to it; at zero the page asks
   again, and the Worker sends the inductees once their time has come (sealed in clean.js), so
   who they are isn't in the page or its data before then. A plaque opens its inductee
   (#<year>/<id>); the browser's back comes back. The content is what Kyle published from the
   studio (/studio/fame/, /api/live/fame.json), or fame.json. ?preview shows the studio's
   unpublished draft, every class open, in this browser only. Nothing here is kept or sent. */
import { cleanFame, fromEditor, isOpen } from './clean.js';

const main = document.getElementById('main');
const PREVIEW = new URLSearchParams(location.search).has('preview');
let C = { classes: [] };
let timer = 0;

function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null) continue;
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v);
  }
  n.append(...kids.flat().filter((k) => k != null));
  return n;
}

async function load() {
  if (PREVIEW) {
    try {
      const d = cleanFame(fromEditor(JSON.parse(localStorage.getItem('studio-fame-draft') || 'null')));
      if (typeof d !== 'string') return d;
    } catch { /* none */ }
  }
  for (const u of ['/api/live/fame.json', 'fame.json']) {
    try {
      const r = await fetch(u, { cache: 'no-store' });
      if (!r.ok) continue;
      const d = cleanFame(await r.json());
      if (typeof d !== 'string') return d;
    } catch { /* next */ }
  }
  return null;
}

const open = (c) => (PREVIEW && !c.sealed) || isOpen(c);

/* Words: a blank line starts a paragraph. */
const words = (text) => (text || '').trim().split(/\n\s*\n/).filter((b) => b.trim()).map((b) => el('p', {}, b.trim()));

/* ---------- The countdown ---------- */

const UNITS = [['days', 86400], ['hours', 3600], ['minutes', 60], ['seconds', 1]];

function countdown(c) {
  const at = Date.parse(c.reveal);
  const cells = UNITS.map(([name]) => {
    const n = el('b', {}, '0');
    return { n, box: el('div', { class: 'unit' }, n, el('span', {}, name)) };
  });
  const box = el('div', { class: 'countdown', role: 'timer', 'aria-label': `Revealed ${new Date(at).toLocaleString([], { dateStyle: 'long', timeStyle: 'short' })}` },
    cells.map((x) => x.box));
  const tick = () => {
    let left = Math.max(0, Math.ceil((at - Date.now()) / 1000));
    UNITS.forEach(([, s], i) => {
      const v = Math.floor(left / s);
      left -= v * s;
      cells[i].n.textContent = i ? String(v).padStart(2, '0') : String(v);
    });
    if (at <= Date.now()) { clearInterval(timer); timer = 0; reveal(); }
  };
  clearInterval(timer);
  timer = setInterval(tick, 250);
  tick();
  return box;
}

/* At zero: ask again until the Worker sends the class (a few tries, a clock can be a little off). */
async function reveal(tries = 0) {
  const d = await load();
  if (d) C = d;
  const c = C.classes.find((x) => x.sealed && x.reveal && Date.parse(x.reveal) <= Date.now());
  if (c && tries < 20) { setTimeout(() => reveal(tries + 1), 3000); return; }
  route();
}

/* ---------- Classes and plaques ---------- */

function portrait(p, cls = 'portrait') {
  return el('div', { class: cls }, p.pic ? el('img', { src: p.pic, alt: '', loading: 'lazy' }) : el('span', { class: 'initial', 'aria-hidden': 'true' }, p.name[0]));
}

function plaque(c, p) {
  return el('li', {}, el('a', { class: 'plaque', href: `#${c.year}/${p.id}` },
    portrait(p),
    el('span', { class: 'name' }, p.name),
    p.role ? el('span', { class: 'role' }, p.role) : null,
    p.years ? el('span', { class: 'years' }, p.years) : null));
}

function covered(n) {
  return el('li', { 'aria-hidden': 'true' }, el('div', { class: 'plaque covered' }, el('div', { class: 'portrait' }, el('span', { class: 'initial' }, '?'))));
}

function classBlock(c, first) {
  const shown = open(c);
  const count = c.sealed ? c.count : c.inductees.length;
  const waiting = !shown && c.reveal && Date.parse(c.reveal) > Date.now();
  return el('section', { class: `class${first ? ' newest' : ''}`, id: `class-${c.year}` },
    el(first ? 'h1' : 'h2', {}, `Class of ${c.year}`),
    waiting ? countdown(c) : null,
    el('ul', { class: `plaques${shown ? '' : ' sealed'}` }, shown ? c.inductees.map((p) => plaque(c, p)) : [...Array(count || 5).keys()].map(covered)));
}

function hall() {
  document.title = 'Hall of Fame · Mr. Washburn Music';
  main.replaceChildren(...C.classes.map((c, i) => classBlock(c, i === 0)));
}

function inductee(c, p) {
  clearInterval(timer);
  timer = 0;
  document.title = `${p.name} · Hall of Fame · Mr. Washburn Music`;
  main.replaceChildren(el('article', { class: 'inductee' },
    el('a', { class: 'back', href: `#class-${c.year}` }, `‹ Class of ${c.year}`),
    el('header', {},
      portrait(p, 'portrait big'),
      el('div', {},
        el('h1', {}, p.name),
        p.role ? el('p', { class: 'role' }, p.role) : null,
        p.years ? el('p', { class: 'years' }, p.years) : null)),
    p.stats ? el('dl', { class: 'stats' }, p.stats.map((s) => el('div', {}, el('dt', {}, s.label), el('dd', {}, s.value)))) : null,
    el('div', { class: 'blurb' }, words(p.blurb)),
    p.links ? el('ul', { class: 'links' }, p.links.map((l) => el('li', {}, el('a', { href: l.href, target: '_blank', rel: 'noopener noreferrer' }, l.label)))) : null,
    p.credit ? el('p', { class: 'credit' }, p.creditHref ? el('a', { href: p.creditHref, target: '_blank', rel: 'noopener noreferrer' }, p.credit) : p.credit) : null));
}

function route() {
  const id = decodeURIComponent(location.hash.slice(1));
  const m = /^(\d{4})\/([a-z0-9-]+)$/.exec(id);
  const c = m && C.classes.find((x) => x.year === Number(m[1]) && open(x));
  const p = c && c.inductees.find((x) => x.id === m[2]);
  if (p) { inductee(c, p); scrollTo(0, 0); return; }
  hall();
  const at = id && document.getElementById(id);
  if (at) at.scrollIntoView();
  else scrollTo(0, 0);
}

C = (await load()) || C;
addEventListener('hashchange', route);
route();
