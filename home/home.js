/* The homepage: a kid or grown-up question, then that side: photos behind the top, the tune maker
   on the staff under them, and below, the news and a grid of the site's places.
   Nothing here is sent anywhere. The answer, the sound switch and the tune being made stay in
   this browser. */

/* What the page says and links to is in home.json, or what Kyle published from the studio
   (/studio/home/, /api/live/home.json), which comes first; clean.js says what it may hold.
   ?preview shows the studio's unpublished draft, kept in this browser. */
import { cleanHome, cleanNotes, postVideo } from './clean.js';
import { TuneMaker, COLORS } from './tune.js';

let C = null;
let PLACES = {};

async function content() {
  if (new URLSearchParams(location.search).has('preview')) {
    try {
      const d = cleanHome(JSON.parse(localStorage.getItem('studio-home-draft') || 'null'));
      if (typeof d !== 'string') return d;
    } catch { /* none */ }
  }
  for (const u of ['/api/live/home.json', 'home.json']) {
    try {
      const r = await fetch(u, { cache: 'no-cache' });
      if (!r.ok) continue;
      const d = cleanHome(await r.json());
      if (typeof d !== 'string') return d;
    } catch { /* next */ }
  }
  return null;
}

const SEMITONES = [0, 1, 3, 5, 7, 8, 10];

const $ = (id) => document.getElementById(id);
const gate = $('gate');
const site = $('site');

function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  node.append(...kids);
  return node;
}

function recall(key) { try { return localStorage.getItem(key); } catch { return null; } }
function remember(key, value) { try { localStorage.setItem(key, value); } catch { /* private window */ } }

/* ---------- Sound ---------- */

let audio = null;
let soundOn = recall('mwm-home-sound') !== 'off';

function wake() {
  if (!soundOn) return null;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch { audio = null; }
  return audio;
}

const hz = (n) => 329.63 * 2 ** ((SEMITONES[((n % 7) + 7) % 7] + 12 * Math.floor(n / 7)) / 12);

/* One soft mallet note. */
function ring(n, delay = 0, length = 0.9) {
  const ctx = wake();
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + delay;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.22, t + 0.012);
  out.gain.exponentialRampToValueAtTime(0.0001, t + length);
  out.connect(ctx.destination);
  for (const [mult, level, type] of [[1, 1, 'triangle'], [2, 0.3, 'sine'], [4, 0.08, 'sine']]) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = hz(n) * mult;
    g.gain.value = level;
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + length + 0.05);
  }
}

const soundBtn = $('sound');
function showSound() {
  soundBtn.textContent = soundOn ? 'Sound on' : 'Sound off';
  soundBtn.setAttribute('aria-pressed', String(soundOn));
}
soundBtn.addEventListener('click', () => {
  soundOn = !soundOn;
  remember('mwm-home-sound', soundOn ? 'on' : 'off');
  showSound();
  if (soundOn) { wake(); ring(4, 0.05); }
});
showSound();
// A browser only lets sound start after a tap or a key.
addEventListener('pointerdown', wake, { passive: true });
addEventListener('keydown', wake);

/* ---------- The tune maker ---------- */

const TUNE_KEY = 'mwm-home-tune';
const tunebar = $('tunebar');
const maker = new TuneMaker($('staff'), tunebar, {
  ring,
  onChange: (notes) => { remember(TUNE_KEY, JSON.stringify(notes)); showTune(); },
  // The notes line up with the words above; the staff waves on past them to the page's edges.
  inset: () => {
    const band = $('staff').getBoundingClientRect();
    const box = tunebar.parentElement;
    const r = box.getBoundingClientRect();
    const cs = getComputedStyle(box);
    return { left: r.left - band.left + parseFloat(cs.paddingLeft), right: r.right - band.left - parseFloat(cs.paddingRight) };
  }
});
let tuneBtns = [];

// The photos give way to the panel just above the buttons, however tall the staff has grown.
const stage = document.querySelector('.stage');
new ResizeObserver(() => {
  const bottom = stage.getBoundingClientRect().bottom;
  stage.style.setProperty('--fade', `${Math.round(bottom - tunebar.getBoundingClientRect().top + 110)}px`);
}).observe(document.querySelector('.tune'));

function tunes(list) {
  tuneBtns = list.map((t) => {
    const b = el('button', { class: 'chip', type: 'button', 'aria-pressed': 'false', onclick: () => {
      wake();
      maker.set(t.notes);
      remember(TUNE_KEY, JSON.stringify(t.notes));
      showTune();
      maker.play();
    } }, t.name);
    b.notes = JSON.stringify(t.notes);
    return b;
  });
  const blank = el('button', { class: 'chip chip-new', type: 'button', 'aria-label': 'New tune', onclick: () => {
    maker.set([]);
    remember(TUNE_KEY, '[]');
    showTune();
  } }, el('i'), el('i'), el('i'), el('i'), el('i'));
  maker.slot.replaceChildren(...tuneBtns, blank);
  let mine = null;
  try { mine = cleanNotes(JSON.parse(recall(TUNE_KEY) || 'null')); } catch { /* none */ }
  maker.set(Array.isArray(mine) ? mine : list[0]?.notes || []);
  showTune();
}

function showTune() {
  const now = JSON.stringify(maker.get());
  for (const b of tuneBtns) b.setAttribute('aria-pressed', String(b.notes === now));
}

/* ---------- Which side ---------- */

const SIDES = ['kids', 'grownups'];
let who = '';

function show(side, { fresh = false } = {}) {
  who = SIDES.includes(side) && C ? side : '';
  document.body.dataset.who = who;
  gate.hidden = !!who;
  site.hidden = !who;
  if (!who) return;
  remember('mwm-home-who', who);
  if (location.hash !== `#${who}`) history.replaceState(null, '', `#${who}`);
  const s = C[who];
  $('headline').textContent = s.headline;
  $('lede').textContent = s.lede;
  $('lede').hidden = !s.lede;
  $('switch').textContent = s.switch || (who === 'kids' ? 'Grown-ups' : 'Kids');
  $('staff').classList.toggle('faces', who === 'kids');
  news();
  grid(s.places.map((id) => PLACES[id]).filter(Boolean));
  if (fresh) { site.classList.remove('arrive'); void site.offsetWidth; site.classList.add('arrive'); maker.drop(); scrollTo(0, 0); }
}

for (const door of gate.querySelectorAll('.door')) {
  door.addEventListener('click', () => {
    wake();
    [0, 2, 4, 7].forEach((n, i) => ring(n + (door.dataset.who === 'kids' ? 2 : 0), 0.05 + i * 0.09, 0.7));
    show(door.dataset.who, { fresh: true });
  });
}
$('switch').addEventListener('click', () => show(who === 'kids' ? 'grownups' : 'kids', { fresh: true }));
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h !== who) show(h); });

/* ---------- News ---------- */

const FIRST = 4;   // posts shown before "Older posts"
let showAll = false;

function day(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

/* A YouTube video waits behind a play button, so nothing is asked of YouTube until it is pressed. */
function video(link, title) {
  const v = postVideo(link);
  if (!v) return null;
  if (v.kind === 'file') return el('video', { class: 'post-video', src: v.src, controls: '', preload: 'metadata', playsinline: '' });
  const box = el('div', { class: 'post-video yt' });
  const play = el('button', { class: 'yt-play', type: 'button', 'aria-label': title ? `Play: ${title}` : 'Play the video', onclick: () => {
    const q = new URLSearchParams({ autoplay: '1', rel: '0', modestbranding: '1', playsinline: '1' });
    if (v.start) q.set('start', String(v.start));
    box.replaceChildren(el('iframe', {
      src: `https://www.youtube-nocookie.com/embed/${v.id}?${q}`, title: title || 'Video',
      allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: '', referrerpolicy: 'strict-origin-when-cross-origin'
    }));
  } }, el('i'));
  box.append(play);
  return box;
}

function post(p) {
  const words = p.text ? p.text.split(/\n\s*\n/).map((t) => el('p', {}, t.trim())) : [];
  const media = [];
  if (p.pic) media.push(el('img', { class: 'post-pic', src: p.pic, alt: '', loading: 'lazy' }));
  if (p.video) { const v = video(p.video, p.title); if (v) media.push(v); }
  return el('article', { class: 'post' },
    el('time', { datetime: p.date }, day(p.date)),
    ...(p.title ? [el('h3', {}, p.title)] : []),
    ...media,
    ...words);
}

function news() {
  const list = C.posts.filter((p) => p.who === 'all' || p.who === who);
  $('news').hidden = !list.length;
  $('places').classList.toggle('wide', !list.length);
  $('news-title').textContent = C.newsTitle || 'News';
  const shown = showAll ? list : list.slice(0, FIRST);
  $('posts').replaceChildren(...shown.map(post));
  $('older').hidden = shown.length === list.length;
}
$('older').addEventListener('click', () => { showAll = true; news(); });

/* ---------- The places ---------- */

function grid(list) {
  $('grid').replaceChildren(...list.map((p, i) => {
    const open = !!p.href;
    const c = COLORS[(i * 3 + 5) % COLORS.length];
    const name = el('span', { class: 'place-name' }, p.name);
    const main = open ? el('a', { class: 'place-link', href: p.href }, name) : name;
    return el('li', { class: `place ${open ? 'open' : 'soon'}`, style: `--c:${c}` },
      ...(p.icon ? [el('span', { class: 'place-icon', 'aria-hidden': 'true' }, p.icon)] : []),
      main,
      ...(p.about ? [el('span', { class: 'place-about' }, p.about)] : []),
      ...(!open ? [el('span', { class: 'place-soon' }, 'Coming soon')] : []),
      ...(p.extraHref && p.extraLabel ? [el('a', { class: 'place-extra', href: p.extraHref }, p.extraLabel)] : []));
  }));
}

/* ---------- Photos, behind the top of the page ---------- */

let slides = [];
let dots = [];
let slide = 0;
let slideTimer = 0;
const still = matchMedia('(prefers-reduced-motion: reduce)');

function showSlide(i) {
  if (!slides.length) return;
  slide = (i + slides.length) % slides.length;
  slides.forEach((s, k) => s.classList.toggle('on', k === slide));
  dots.forEach((d, k) => d.classList.toggle('on', k === slide));
}
function runSlides() {
  clearInterval(slideTimer);
  if (!still.matches) slideTimer = setInterval(() => { if (!document.hidden && !site.hidden) showSlide(slide + 1); }, 5000);
}
function photos(list) {
  slides = list.map((p) => {
    const img = el('img', { src: `photos/${p.file}`, alt: '' });
    img.style.objectPosition = `50% ${p.y}%`;
    return el('div', { class: 'slide' }, img);
  });
  $('slides').replaceChildren(...slides);
  dots = slides.length > 1 ? slides.map((_, i) => el('button', { type: 'button', 'aria-label': `Photo ${i + 1}`, onclick: () => { showSlide(i); runSlides(); } })) : [];
  $('dots').replaceChildren(...dots);
  showSlide(0);
  runSlides();
}

/* The big note plays too. */
const bigNote = $('bignote');
let bigTurn = 0;
bigNote.addEventListener('click', () => {
  ring([-3, -1, 1, 4, 1, -1][bigTurn++ % 6], 0, 1.4);
  bigNote.classList.remove('boing');
  void bigNote.offsetWidth;
  bigNote.classList.add('boing');
});

/* ---------- Start ---------- */

C = await content();
if (C) {
  PLACES = Object.fromEntries(C.places.map((p) => [p.id, p]));
  if (C.question) $('gate-q').textContent = C.question;
  if (C.kidButton) gate.querySelector('.door-kid .door-name').textContent = C.kidButton;
  if (C.grownButton) gate.querySelector('.door-grown .door-name').textContent = C.grownButton;
  $('sign').textContent = C.sign;
  $('sign').hidden = !C.sign;
  photos(C.photos);
  tunes(C.tunes);
}
const asked = location.hash.slice(1);
show(SIDES.includes(asked) ? asked : asked === 'choose' ? '' : recall('mwm-home-who') || '');
