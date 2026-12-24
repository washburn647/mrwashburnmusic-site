/* The courses (/courses/): a course's map, and its lessons one step at a time.
     #/guitar           the map
     #/guitar/tune-up   a lesson
   What's in them is Kyle's, from the studio (/api/live/courses.json, or courses.json here until he
   publishes); ?preview shows the studio's draft in this browser. A finished lesson gets a star,
   kept on this device only. Nothing is locked: the map only points out what comes next. */
import { cleanCourses, before, upNext } from './clean.js';
import { drawMap } from './map.js';
import { drawStep } from './steps.js';
import { hush } from './sound.js';
import { confetti } from '/lesson/fun.js';

const $ = (id) => document.getElementById(id);
const main = $('main'), back = $('back'), title = $('title');
const preview = new URLSearchParams(location.search).has('preview');
const DONE_KEY = 'courses.done';
let courses = [];
let at = '';      // the lesson on show, as course/lesson
let step = 0;

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid) el.append(kid);
  return el;
}

function stars() {
  try { const l = JSON.parse(localStorage.getItem(DONE_KEY) || '[]'); return new Set(Array.isArray(l) ? l : []); } catch (e) { return new Set(); }
}
function star(key) {
  try { localStorage.setItem(DONE_KEY, JSON.stringify([...stars().add(key)])); } catch (e) { /* a private window keeps none */ }
}
const doneIn = (c) => new Set([...stars()].filter((k) => k.startsWith(c.id + '/')).map((k) => k.slice(c.id.length + 1)));

async function load() {
  if (preview) {
    try {
      const c = cleanCourses(JSON.parse(localStorage.getItem('studio-courses-draft') || 'null'));
      if (typeof c !== 'string') return c.courses;
    } catch (e) { /* no draft */ }
  }
  for (const u of ['/api/live/courses.json', '/courses/courses.json']) {
    try {
      const r = await fetch(u, { cache: 'no-cache' });
      if (!r.ok) continue;
      const c = cleanCourses(await r.json());
      if (typeof c !== 'string') return c.courses;
    } catch (e) { /* the next one */ }
  }
  return [];
}

function head(words, href) {
  title.textContent = words;
  document.title = `${words} · Mr. Washburn Music`;
  back.hidden = !href;
  if (href) back.href = href;
}

function showList() {
  head('Courses', '');
  main.className = 'list';
  main.replaceChildren(...courses.map((c) => h(c.soon ? 'div' : 'a', { class: 'course' + (c.soon ? ' soon' : ''), href: c.soon ? null : `#/${c.id}` },
    h('span', { class: 'course-icon', 'aria-hidden': 'true' }, c.icon), h('span', {}, c.name), c.soon ? h('small', {}, 'Coming soon') : null)));
}

function showMap(c) {
  head(c.name, courses.length > 1 ? '#/' : '');
  main.className = 'mapped';
  const done = doneIn(c);
  const next = new Set(upNext(c.tiles, done).map((t) => t.id));
  const box = h('div', { class: 'map' });
  main.replaceChildren(box);
  drawMap(box, c, { tile: { tag: 'a', dress: (el, t) => {
    if (t.kind === 'label' || t.soon) return;
    el.href = `#/${c.id}/${t.id}`;
    if (done.has(t.id)) { el.classList.add('done'); el.append(h('span', { class: 'star', role: 'img', 'aria-label': 'Done' }, '⭐')); }
    else if (next.has(t.id)) el.classList.add('next');
  } } });
}

function showLesson(c, t) {
  head(t.title, `#/${c.id}`);
  main.className = 'lesson';
  const steps = t.steps || [];
  const s = steps[step];
  const done = doneIn(c);
  const first = step === 0 ? before(c.tiles, t.id).filter((b) => !b.soon && !done.has(b.id)) : [];
  const go = (n) => { step = n; showLesson(c, t); scrollTo(0, 0); main.focus({ preventScroll: true }); };
  const last = step === steps.length - 1;
  main.replaceChildren(...[
    steps.length > 1 ? h('ol', { class: 'dots', 'aria-label': `Step ${step + 1} of ${steps.length}` }, steps.map((x, i) => h('li', { class: i === step ? 'on' : i < step ? 'past' : '' }))) : null,
    first.length ? h('p', { class: 'first' }, 'Comes after ', first.flatMap((b, i) => [i ? ', ' : '', h('a', { href: `#/${c.id}/${b.id}` }, b.title)])) : null,
    s ? drawStep(s) : h('p', { class: 'empty' }, 'Coming soon'),
    s ? h('nav', { class: 'foot' },
      step ? h('button', { type: 'button', onclick: () => go(step - 1) }, 'Back') : null,
      h('button', { type: 'button', class: 'go', onclick: () => {
        if (!last) { go(step + 1); return; }
        star(`${c.id}/${t.id}`);
        location.hash = `#/${c.id}`;
        confetti(90);
      } }, last ? 'Finish' : 'Next')) : null,
  ].filter(Boolean));
}

function route() {
  hush();
  const [cid, tid] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  const c = courses.find((x) => x.id === cid && !x.soon) || (courses.length === 1 ? courses[0] : null);
  if (!c) { at = ''; showList(); return; }
  const t = c.tiles.find((x) => x.id === tid && x.kind !== 'label' && (!x.soon || preview));
  const key = t ? `${c.id}/${t.id}` : '';
  if (key !== at) step = 0;
  at = key;
  if (t) showLesson(c, t); else showMap(c);
  scrollTo(0, 0);
}

courses = await load();
route();
addEventListener('hashchange', route);
// Another tab's stars, and the studio's draft as Kyle changes it.
addEventListener('storage', async (e) => {
  if (e.key === DONE_KEY && !at) route();
  if (preview && e.key === 'studio-courses-draft') { courses = await load(); route(); }
});
