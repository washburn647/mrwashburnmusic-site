/* The Hall of Fame (/hall-of-fame/), as a page of music: each year's class on a staff, newest
   first. Until a class's reveal its inductees are rests and the countdown runs in four measures;
   at zero the page asks again, and the Worker sends the inductees once their time has come
   (sealed in clean.js), so who they are isn't in the page or its data before then. Then each
   inductee is a note, the portrait its notehead and the name the words under it. A note opens
   its inductee (#<year>/<id>), with a few bars of their music under the picture if Kyle added
   any (music.js); the browser's back comes back. The content is what Kyle published from the studio (/studio/fame/,
   /api/live/fame.json), or fame.json. ?preview shows the studio's unpublished draft, every class
   open, in this browser only. Nothing here is kept or sent. The clef, rest, fermata and
   noteheads are Bravura's (games/memory/symbols.js). */
import { cleanFame, fromEditor, isOpen } from './clean.js';
import { G } from '../games/memory/symbols.js';
import { draw, prepare, play, stop } from './music.js';
import { framed } from './frame.js';

const main = document.getElementById('main');
const PREVIEW = new URLSearchParams(location.search).has('preview');
const NARROW = matchMedia('(max-width: 640px)');
let C = { classes: [] };
let timer = 0;
let landing = 0;      // a class that opened while the page was up: its notes drop in

const SVG = 'http://www.w3.org/2000/svg';
function el(tag, props = {}, ...kids) {
  const n = tag.startsWith('svg:') ? document.createElementNS(SVG, tag.slice(4)) : document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null) continue;
    if (k === 'class') n.setAttribute('class', v);
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v);
  }
  n.append(...kids.flat().filter((k) => k != null));
  return n;
}
const glyph = (name, box, cls) => el('svg:svg', { class: cls, viewBox: box, 'aria-hidden': 'true' }, el('svg:path', { d: G[name] }));
const CLEF = () => glyph('gClef', '0 -1625 980 2615', 'clef-glyph');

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

/* ---------- The countdown: four measures ---------- */

const UNITS = [['days', 86400], ['hours', 3600], ['minutes', 60], ['seconds', 1]];

function countdown(c) {
  const at = Date.parse(c.reveal);
  const cells = UNITS.map(([name]) => {
    const n = el('b', { class: 'num' });
    return { n, box: el('div', { class: 'unit' }, n, el('span', { class: 'label' }, name)) };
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
    if (at <= Date.now()) { clearInterval(timer); timer = 0; reveal(c.year); }
  };
  clearInterval(timer);
  timer = setInterval(tick, 250);
  tick();
  return box;
}

/* At zero: ask again until the Worker sends the class (a few tries, a clock can be a little off). */
async function reveal(year, tries = 0) {
  const d = await load();
  if (d) C = d;
  const c = C.classes.find((x) => x.year === year);
  if (c && !open(c) && tries < 20) { setTimeout(() => reveal(year, tries + 1), 3000); return; }
  landing = c && open(c) ? year : 0;
  if (!/\//.test(location.hash)) route();
}

/* ---------- The staff ---------- */

/* Where each note sits: steps up (+) or down (-) from the middle line. */
const MELODY = [-2, 1, 3, -1, 2, 0, 4, -3, 1, -1];

function portrait(p, note = false) {
  return p.pic ? framed(p.pic, p.fit, note) : el('span', { class: 'initial', 'aria-hidden': 'true' }, p.name[0]);
}

function note(c, p, pos) {
  return el('li', { class: `note ${pos >= 0 ? 'down' : 'up'}`, style: `--pos:${pos}` },
    el('a', { class: 'head', href: `#${c.year}/${p.id}` },
      el('span', { class: 'portrait' }, portrait(p, true)),
      el('span', { class: 'stem', 'aria-hidden': 'true' }),
      el('span', { class: 'sr' }, p.name)),
    el('span', { class: 'words', 'aria-hidden': 'true' }, el('span', { class: 'lyric' }, p.name), p.role ? el('span', { class: 'role' }, p.role) : null));
}

const rest = () => el('li', { class: 'note rest', 'aria-hidden': 'true' },
  glyph('restQuarter', '-40 -580 470 1160', 'rest-glyph'), el('span', { class: 'words' }, el('span', { class: 'lyric' }, '?')));

/* The class on its staff: a system of up to five notes, three on a phone. */
function staff(c, shown, count) {
  const items = shown ? c.inductees : [...Array(count || 5)].map(() => null);
  const per = NARROW.matches ? 3 : 5;
  const systems = [];
  for (let i = 0; i < items.length; i += per) systems.push(items.slice(i, i + per));
  return el('div', { class: `score${shown ? '' : ' sealed'}` }, systems.map((sys, k) => el('ul', { class: 'system', style: `--n:${sys.length}` },
    el('li', { class: 'clef', 'aria-hidden': 'true' }, CLEF()),
    sys.map((p, j) => (p ? note(c, p, MELODY[(k * per + j) % MELODY.length]) : rest())),
    el('li', { class: `bar${k === systems.length - 1 ? ' final' : ''}`, 'aria-hidden': 'true' }))));
}

function classBlock(c, first) {
  const shown = open(c);
  const count = c.sealed ? c.count : c.inductees.length;
  const waiting = !shown && c.reveal && Date.parse(c.reveal) > Date.now();
  return el('section', { class: `class${first ? ' newest' : ''}${shown && landing === c.year ? ' landing' : ''}`, id: `class-${c.year}` },
    first ? glyph('fermataAbove', '0 -480 880 490', 'fermata') : null,
    el(first ? 'h1' : 'h2', {}, `Class of ${c.year}`),
    waiting ? countdown(c) : null,
    staff(c, shown, count));
}

function hall() {
  stop();
  document.title = 'Hall of Fame · Mr. Washburn Music';
  main.replaceChildren(...C.classes.map((c, i) => classBlock(c, i === 0)));
  landing = 0;
}

/* ---------- One inductee: the first page of the score ---------- */

/* Their music: a few bars of one tune, the tunes' titles to pick another, and Play. */
let redraw = null;
const PLAY = 'M7 4.5v15l12-7.5z', STOP = 'M6.5 6.5h11v11h-11z';
function music(p) {
  const box = el('div', { class: 'bars' });
  const sec = el('section', { class: 'music', 'aria-label': 'Music' }, box);
  let now = 0, playing = null;
  const icon = el('svg:path', { d: PLAY });
  const button = el('button', { type: 'button', class: 'play', 'aria-label': 'Play', onclick: () => (playing ? halt() : start()) },
    el('svg:svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, icon));
  const shows = (on) => {
    button.classList.toggle('on', on);
    button.setAttribute('aria-label', on ? 'Stop' : 'Play');
    icon.setAttribute('d', on ? STOP : PLAY);
  };
  const halt = () => { playing = null; shows(false); stop(); };
  async function start() {
    const me = playing = {};
    shows(true);
    try {
      const it = await play(p.music[now], () => { if (playing === me) { playing = null; shows(false); } });
      if (playing !== me) it.stop();
    } catch { if (playing === me) { playing = null; shows(false); } }
  }
  const show = async (i) => {
    redraw = null;
    now = i;
    if (playing) halt();
    sec.querySelectorAll('.tunes button').forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
    const into = el('div');
    box.replaceChildren(into);
    try {
      const r = await draw(into, p.music[i]);
      if (into.isConnected) redraw = r;
    } catch { if (into.isConnected) sec.remove(); }
  };
  const titles = p.music.map((t) => t.title);
  sec.append(el('div', { class: 'under' }, button,
    titles.length > 1 ? el('div', { class: 'tunes' }, titles.map((t, i) => el('button', { type: 'button', onclick: () => show(i) }, t || `${i + 1}`)))
      : titles[0] ? el('p', { class: 'tunes' }, titles[0]) : null));
  prepare();
  show(0);
  return sec;
}
// A new width lays the bars out again.
let wide = 0;
let later = 0;
addEventListener('resize', () => {
  const w = document.querySelector('.music .bars')?.clientWidth;
  if (!redraw || !w || w === wide) return;
  wide = w;
  clearTimeout(later);
  later = setTimeout(() => redraw?.(), 150);
});

function inductee(c, p) {
  stop();
  clearInterval(timer);
  timer = 0;
  redraw = null;
  document.title = `${p.name} · Hall of Fame · Mr. Washburn Music`;
  main.replaceChildren(el('article', { class: 'inductee' },
    el('a', { class: 'back', href: `#class-${c.year}` }, `‹ Class of ${c.year}`),
    el('div', { class: 'sheet' },
      el('header', {},
        el('div', { class: 'portrait big' }, portrait(p)),
        el('h1', {}, p.name),
        p.role ? el('p', { class: 'role' }, p.role) : null,
        p.years ? el('p', { class: 'years' }, p.years) : null),
      p.music ? music(p) : null,
      p.stats ? el('dl', { class: 'stats' }, p.stats.map((s) => el('div', {}, el('dt', {}, s.label), el('dd', {}, s.value)))) : null,
      el('div', { class: 'blurb' }, words(p.blurb)),
      p.links ? el('ul', { class: 'links' }, p.links.map((l) => el('li', {}, el('a', { href: l.href, target: '_blank', rel: 'noopener noreferrer' }, l.label)))) : null,
      p.credit ? el('p', { class: 'credit' }, p.creditHref ? el('a', { href: p.creditHref, target: '_blank', rel: 'noopener noreferrer' }, p.credit) : p.credit) : null)));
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
// A phone's systems hold fewer notes.
NARROW.addEventListener('change', () => { if (!/\//.test(location.hash)) hall(); });
route();
