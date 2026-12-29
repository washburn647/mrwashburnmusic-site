/* The homepage: a kid or grown-up question, then that side: photos behind the top, the tune maker
   on the staff under them, and below, the news (news.js) and a grid of the site's places.
   Nothing here is sent anywhere. The answer, the sound switch, the instrument and the tune being made stay in
   this browser. */

/* What the page says and links to is in home.json, and its news in news.json, or what Kyle
   published from the studio (/studio/home/ and /studio/news/, /api/live/home.json and
   news.json), which comes first; clean.js says what they may hold. ?preview shows the studio's
   unpublished drafts, kept in this browser. */
import { cleanHome, cleanNotes, cleanNews, addNewPlaces, NEW_PLACES } from './clean.js';
import { TuneMaker, COLORS } from './tune.js';
import { postCard } from './news.js';
import { heard, newlyHeard, act } from './codes.js';
import { setTour } from './tour.js';
import * as samples from '/assets/sounds/samples.js';
import { load as loadDonate, book, monthOf, money } from '/donate/ledger.js';
import * as fresh from '/assets/fresh/fresh.js';

let C = null;
let N = { heading: '', posts: [] };
let PLACES = {};

async function load(name, clean) {
  if (new URLSearchParams(location.search).has('preview')) {
    try {
      const d = clean(JSON.parse(localStorage.getItem(`studio-${name}-draft`) || 'null'));
      if (typeof d !== 'string') return d;
    } catch { /* none */ }
  }
  for (const u of [`/api/live/${name}.json`, `/home/${name}.json`]) {
    try {
      const r = await fetch(u, { cache: 'no-cache' });
      if (!r.ok) continue;
      const d = clean(await r.json());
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
    if (!audio) {
      // Play even when an iPhone or iPad is set to silent, like a music app.
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older browsers */ }
      audio = new (window.AudioContext || window.webkitAudioContext)();
      samples.setup(audio, audio.destination);
    }
    // 'suspended' till a tap lets it start; 'interrupted' on an iPhone after a call or another app's sound.
    if (audio.state !== 'running' && audio.state !== 'closed') audio.resume().catch(() => {});
  } catch { audio = null; }
  if (audio) loadVoice(voice);
  return audio;
}

/* An iPhone starts sound only from a tap's end (touchend, click) or a key, not from a finger
   going down, and older ones only once something has played in that moment: a silent blip. */
let blipped = false;
function unlock() {
  const ctx = wake();
  if (!ctx || blipped) return;
  try {
    const src = ctx.createBufferSource();
    src.buffer = ctx.createBuffer(1, 1, 22050);
    src.connect(ctx.destination);
    src.start(0);
    blipped = true;
  } catch { /* next tap */ }
}

/* Who plays the notes: one of the site's recorded instruments (assets/sounds), loaded when
   first needed. Till it has loaded, or if it can't, the soft mallet note below plays. */
const VOICES = [
  { id: 'marimba', name: 'Marimba', vol: 0.16, hold: 1 },
  { id: 'piano', name: 'Piano', vol: 0.13, hold: 1.3 },
  { id: 'guitar', name: 'Guitar', vol: 0.15, hold: 1.3 },
  { id: 'trumpet', name: 'Trumpet', vol: 0.12, hold: 0.6 }
];
const VOICE_KEY = 'mwm-home-voice';
let voice = VOICES.find((v) => v.id === recall(VOICE_KEY)) || VOICES[0];
const loaded = {};   // id: the instrument, or the promise of it, or null if it couldn't load

function loadVoice(v) {
  if (!audio || v.id in loaded) return loaded[v.id];
  return (loaded[v.id] = samples.instrument(v.id, { lo: 57, hi: 84 })
    .then((inst) => (loaded[v.id] = inst), () => (loaded[v.id] = null)));
}

const midi = (n) => 64 + SEMITONES[((n % 7) + 7) % 7] + 12 * Math.floor(n / 7);
const hz = (n) => 440 * 2 ** ((midi(n) - 69) / 12);

/* One note: on the instrument picked, or a soft mallet note. */
function ring(n, delay = 0, length = 0.9) {
  const ctx = wake();
  if (!ctx) return;
  if (ctx.state === 'running') { sound(ctx, n, delay, length); return; }
  // Still starting (resume takes a moment): the note plays once it has, unless that is too late.
  const asked = performance.now();
  ctx.resume().then(() => { if (performance.now() - asked < 400) sound(ctx, n, delay, length); }, () => {});
}

function sound(ctx, n, delay, length) {
  const t = ctx.currentTime + delay;
  const inst = loaded[voice.id];
  if (inst?.note) { inst.note(midi(n), t, length * voice.hold, { vol: voice.vol }); return; }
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
  if (soundOn) { unlock(); ring(4, 0.05); }
});
showSound();

const voiceBtns = VOICES.map((v) => el('button', { class: 'voice', type: 'button', 'aria-label': v.name, onclick: () => pickVoice(v) },
  el('img', { src: `/home/instruments/${v.id}.svg`, alt: '', draggable: 'false' })));
function showVoice() { VOICES.forEach((v, i) => voiceBtns[i].setAttribute('aria-pressed', String(v === voice))); }
async function pickVoice(v) {
  voice = v;
  remember(VOICE_KEY, v.id);
  showVoice();
  if (!soundOn) { soundOn = true; remember('mwm-home-sound', 'on'); showSound(); }
  unlock();
  await loadVoice(v);
  if (voice === v) [0, 2, 4].forEach((n, i) => ring(n, 0.02 + i * 0.12, 0.6));
}
showVoice();

// A browser only lets sound start after a tap or a key.
for (const e of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(e, unlock, { capture: true, passive: true });

/* ---------- The tune maker ---------- */

const TUNE_KEY = 'mwm-home-tune';
const tunebar = $('tunebar');
const maker = new TuneMaker($('staff'), tunebar, {
  ring,
  onChange: (notes) => { remember(TUNE_KEY, JSON.stringify(notes)); listen(notes, 'written'); showTune(); },
  onPlayed: (notes) => listen(notes, 'played'),
  // The notes line up with the words above; the staff waves on past them to the page's edges.
  inset: () => {
    const band = $('staff').getBoundingClientRect();
    const box = tunebar.parentElement;
    const r = box.getBoundingClientRect();
    const cs = getComputedStyle(box);
    return { left: r.left - band.left + parseFloat(cs.paddingLeft), right: r.right - band.left - parseFloat(cs.paddingRight) };
  }
});
tunebar.querySelector('.tune-tools').prepend(el('div', { class: 'voices', role: 'group', 'aria-label': 'Instrument' }, ...voiceBtns));
let tuneBtns = [];
let lastNotes = [];   // the tune as it was, so a code goes off only as it is written

/* Secret codes (codes.js): this side's codes the tune now holds. */
function listen(notes, when) {
  const mine = (C?.codes || []).filter((c) => c.when === when && (c.who === 'all' || c.who === who));
  const found = when === 'written' ? newlyHeard(mine, notes, lastNotes) : mine.filter((c) => heard(c, notes));
  for (const c of found) { wake(); act(c, { maker, ring, tunes: C.tunes }); }
}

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
  lastNotes = maker.get();
  const now = JSON.stringify(lastNotes);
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
  $('bulletin').hidden = who !== 'grownups';   // only grown-ups sign up for email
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

const FIRST = 1;   // posts shown at first
const MORE = 3;    // and on each press of "More posts"
let count = FIRST;

function news() {
  const list = N.posts.filter((p) => p.who === 'all' || p.who === who);
  $('news').hidden = !list.length;
  $('places').classList.toggle('wide', !list.length);
  $('news-title').textContent = N.heading || 'News';
  const shown = list.slice(0, count);
  $('posts').replaceChildren(...shown.map(postCard));
  $('older').hidden = shown.length === list.length;
}
$('older').addEventListener('click', () => { count += MORE; news(); });

/* ---------- Kyle ---------- */

/* Signed in to the studio (/api/me asks the Worker), Kyle gets a way there, and the places
   tagged Coming soon open for him. Visitors see neither. */
let kyle = false;

async function askKyle() {
  try {
    const r = await fetch('/api/me', { cache: 'no-store' });
    kyle = r.ok && (await r.json()).kyle === true;
  } catch { kyle = false; }
  if (!kyle) return;
  document.querySelector('footer').append(el('a', { class: 'studio-link', href: '/studio/' }, 'Studio'));
  if (who) show(who);
}

/* ---------- The places ---------- */

function grid(list) {
  $('grid').replaceChildren(...list.map((p, i) => {
    const open = !!p.href && p.tag !== 'soon';
    const c = COLORS[(i * 3 + 5) % COLORS.length];
    const name = el('span', { class: 'place-name' }, p.name);
    const href = open || kyle ? p.href || '' : '';
    const main = href ? el('a', { class: 'place-link', href }, name) : name;
    const li = el('li', { class: `place ${open ? 'open' : 'soon'}`, 'data-place': p.id, style: `--c:${c}` },
      ...(open && p.tag ? [el('span', { class: `place-tag ${p.tag}` }, p.tag === 'beta' ? 'Beta' : 'Alpha')] : []),
      ...(p.icon ? [el('span', { class: 'place-icon', 'aria-hidden': 'true' }, p.icon)] : []),
      main,
      ...(p.about ? [el('span', { class: 'place-about' }, p.about)] : []),
      ...(!open ? [el('span', { class: 'place-soon' }, 'Coming soon')] : []),
      ...(p.extraHref && p.extraLabel ? [el('a', { class: 'place-extra', href: p.extraHref }, p.extraLabel)] : []),
      ...(open && p.href === DONATE ? [donateMeter()] : []));
    return open ? fresh.tag(li, `place:${p.id}`) : li;
  }));
}

/* The Donation Station's place shows this month at a glance: how much of its costs is covered. */
const DONATE = '/donate/';
let donateNow;   // this month's row of the book, null for none, undefined till asked
function donateMeter() {
  const box = el('span', { class: 'place-meter', hidden: '' }, el('span', { class: 'pm-bar' }, el('i')), el('span', { class: 'pm-fig' }));
  const fill = (row) => {
    if (!row) return;
    const part = row.need > 0 ? Math.min(1, row.covered / row.need) : 1;
    box.querySelector('i').style.width = `${Math.round(part * 100)}%`;
    box.querySelector('.pm-fig').textContent = `${money(row.covered)} of ${money(row.need)}`;
    box.hidden = false;
  };
  if (donateNow !== undefined) fill(donateNow);
  else loadDonate().then((d) => { const rows = book(d); donateNow = rows.find((r) => r.month === monthOf()) || null; fill(donateNow); });
  return box;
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
function shuffled(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function photos(list) {
  slides = list.map((p) => {
    const img = el('img', { src: p.file.startsWith('/') ? p.file : `/home/photos/${p.file}`, alt: '' });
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

[C, N] = await Promise.all([load('home', cleanHome), load('news', cleanNews).then((n) => n || N)]);
// A homepage published before a new place (Help) has none: the repo's stands in.
if (C && NEW_PLACES.some((id) => !C.places.some((p) => p.id === id))) {
  try { addNewPlaces(C, cleanHome(await (await fetch('/home/home.json', { cache: 'no-cache' })).json())); } catch { /* none */ }
}
if (C) {
  PLACES = Object.fromEntries(C.places.map((p) => [p.id, p]));
  if (C.question) $('gate-q').textContent = C.question;
  if (C.kidButton) gate.querySelector('.door-kid .door-name').textContent = C.kidButton;
  if (C.grownButton) gate.querySelector('.door-grown .door-name').textContent = C.grownButton;
  $('sign').textContent = C.sign;
  $('sign').hidden = !C.sign;
  photos(C.shuffle ? shuffled(C.photos) : C.photos);
  tunes(C.tunes);
  // A homepage published before the tour has none: the repo's stops stand in.
  let tour = C.tour;
  if (!tour) try { tour = cleanHome(await (await fetch('/home/home.json', { cache: 'no-cache' })).json()).tour; } catch { /* none */ }
  setTour(tour);
}
const asked = location.hash.slice(1);
show(SIDES.includes(asked) ? asked : asked === 'choose' ? '' : recall('mwm-home-who') || '');
askKyle();
fresh.ready.then(() => { for (const li of $('grid').querySelectorAll('.place.open')) fresh.mark(li, `place:${li.dataset.place}`); });
