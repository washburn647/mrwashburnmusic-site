/* Song Videos (/videos/): Kyle's videos and interactive players, in his eight class categories.
   - #/            every category, and Music Class
   - #/c/<cat>     one category's videos; 🎲 picks one
   - #/class       Music Class: the categories in class order, one video each (picked or 🎲),
                   a star on the staff for each, then the end
   - .../<item>    a video playing over the page (YouTube's no-cookie player, or a file here)
   An item that is a page of its own (an interactive player like /videos/echo/) opens on its own;
   coming back (its back.js button, or the browser's) carries on where the class was.
   What the page lists is in videos.json, or what Kyle published from the studio
   (/studio/videos/, /api/live/videos.json), which comes first. ?preview shows the studio's
   unpublished draft, kept in this browser.
   Locks: opened from the homepage's kid side (or on its own), the page first asks whether this is
   one of Mr. Washburn's students and, if so, the grade. A student's grade locks the videos whose
   songs that grade (or a lower one) hasn't had yet this year on the planner (progress.js); the
   grown-ups side and "no" see everything. The answers stay in this browser (videos.who), and the
   button top right asks again.
   Nothing here is sent anywhere. Where a class is up to stays in this tab (sessionStorage), and
   the sound switch in this browser (the homepage's). */

import { readLink, readPic, readSkip } from './links.js';
import { lockedFor, iconFor } from './progress.js';
import * as fresh from '/assets/fresh/fresh.js';

const $ = (id) => document.getElementById(id);
const main = $('main');
const watch = $('watch');
const screen = $('screen');
const nextBtn = $('next');
const ffBtn = $('ff');
const endBtn = $('endv');
/* Skip intro and End share the video's corner, as on every player page (controls.css): End all
   the way through, Skip beside it while the intro plays. */
function skipShown(on) { ffBtn.hidden = !on; endBtn.hidden = false; }
const watchTitle = $('watch-title');
const CLASS_KEY = 'videos.class';
const FROM_KEY = 'videos.from';      // back.js reads this: the page to come back to
const SEEN_KEY = 'videos.seen';      // videos this device has watched (ids; a player page by its path, from controls.js): later they start at the song
const WHO_KEY = 'videos.who';        // 'guest', or a student's grade: 'PK', 'K', '1'
const GRADES = [['PK', 'Pre-K'], ['K', 'K'], ['1', '1st']];
const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24, 26];

let CATS = [];
let PROGRESS = null;

function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'class') node.className = v;
    else if (k === 'style') node.setAttribute('style', v);
    else if (k in node && k !== 'href') node[k] = v;
    else node.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) node.append(kid);
  return node;
}
const svg = (inner, cls = '') => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  if (cls) s.setAttribute('class', cls);
  s.innerHTML = inner;
  return s;
};
const PLAY = '<path d="M8 5.5v13l11-6.5z" fill="currentColor"/>';
const DICE = '<rect x="3" y="3" width="18" height="18" rx="4.5" fill="currentColor"/><g fill="var(--dots,#fff)"><circle cx="8" cy="8" r="1.7"/><circle cx="16" cy="8" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="8" cy="16" r="1.7"/><circle cx="16" cy="16" r="1.7"/></g>';
const SKIP = '<path d="M5 5.5v13l9-6.5zM15 5.5v13l0 0" fill="currentColor"/><rect x="16" y="5.5" width="3" height="13" rx="1.2" fill="currentColor"/>';
const BACK = '<path d="M19 12H6M12 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>';
const CLOSE = '<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>';
const AGAIN = '<path d="M19 12a7 7 0 1 1-2.05-4.95" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M20 3.5v5.5h-5.5z" fill="currentColor"/>';
const GRID = '<g fill="currentColor"><rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/></g>';
const LOCK = '<rect x="4.5" y="10.5" width="15" height="11" rx="3" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="2.6"/>';
const PERSON = '<circle cx="12" cy="7.5" r="4" fill="currentColor"/><path d="M4 21a8 8 0 0 1 16 0z" fill="currentColor"/>';
const STAR = '<path d="M12 2.5l2.9 6 6.6.8-4.9 4.6 1.3 6.5L12 17.2l-5.9 3.2 1.3-6.5-4.9-4.6 6.6-.8z" fill="currentColor"/>';

/* store: 'localStorage' or 'sessionStorage', looked up inside the try: a browser that blocks site
   data (Safari's Block All Cookies) throws on the lookup itself, and the page must still work. */
function recall(store, key) { try { return window[store].getItem(key); } catch { return null; } }
function remember(store, key, value) { try { if (value == null) window[store].removeItem(key); else window[store].setItem(key, value); } catch { /* private window, blocked storage */ } }

/* ---------- What the page lists ---------- */

async function content() {
  if (new URLSearchParams(location.search).has('preview')) {
    try { const d = JSON.parse(recall('localStorage', 'studio-videos-draft') || 'null'); if (d && d.categories) return d; } catch { /* none */ }
  }
  for (const u of ['/api/live/videos.json', 'videos.json']) {
    try {
      const r = await fetch(u, { cache: 'no-cache' });
      if (r.ok) return await r.json();
    } catch { /* next */ }
  }
  return { categories: [] };
}

function tidy(data) {
  return (data.categories || []).map((c, n) => ({
    id: String(c.id), name: String(c.name || ''), icon: String(c.icon || '♪'), color: /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : '#5E7D4F', n,
    items: (c.items || []).map((it) => ({ ...it, play: readLink(it.link), pic: readPic(it.pic) || '', skip: readSkip(it.skip) || 0 })).filter((it) => it.play && it.title && it.hidden !== true)
  }));
}
const catById = (id) => CATS.find((c) => c.id === id);

async function progress() {
  try {
    const r = await fetch('/api/videos/progress');
    if (r.ok) return await r.json();
  } catch { /* everything open */ }
  return null;
}

/* ---------- Who's watching: a student's grade locks what it hasn't had yet ---------- */

function who() {
  const w = recall('localStorage', WHO_KEY);
  if (w === 'guest' || GRADES.some(([g]) => g === w)) return w;
  return recall('localStorage', 'mwm-home-who') === 'grownups' ? 'guest' : '';
}
const locked = (cat, item) => item.open !== true && lockedFor(PROGRESS, who(), cat.name, item);
const openItems = (cat) => cat.items.filter((it) => !locked(cat, it));

const whoBtn = $('who');
/* The site's counts: Song Videos opened by each grade (or not a student), once a page load. */
let gradeCounted = false;
function countGrade() {
  const w = who();
  if (!w || gradeCounted) return;
  gradeCounted = true;
  document.dispatchEvent(new CustomEvent('mwm:count', { detail: { kind: 'grade', key: w } }));
}

function showWho() {
  const w = who();
  const g = GRADES.find(([k]) => k === w);
  whoBtn.replaceChildren(g ? el('span', { class: 'who-grade' }, g[1]) : svg(PERSON));
}
whoBtn.addEventListener('click', () => ask());

let asking = null;
function ask() {
  asking?.remove();
  const pick = (w) => {
    remember('localStorage', WHO_KEY, w);
    asking.remove();
    asking = null;
    showWho();
    countGrade();
    tune([0, 2, 4, 7], 0.09);
    main.dataset.at = '';
    route();
  };
  const box = el('div', { class: 'ask-box' });
  const first = () => box.replaceChildren(
    el('h2', { id: 'ask-q' }, 'Are you a student of Mr. Washburn?'),
    el('div', { class: 'ask-row' },
      el('button', { class: 'ask-btn yes', type: 'button', onclick: () => { note(4, 0, 0.5); grade(); } }, 'Yes'),
      el('button', { class: 'ask-btn no', type: 'button', onclick: () => pick('guest') }, 'No')));
  const grade = () => {
    box.replaceChildren(
      el('button', { class: 'round ask-back', type: 'button', 'aria-label': 'Back', onclick: first }, svg(BACK)),
      el('h2', { id: 'ask-q' }, 'What grade are you in?'),
      el('div', { class: 'ask-row' }, GRADES.map(([g, label], i) =>
        el('button', { class: 'ask-btn grade', type: 'button', 'data-grade': g, style: `--i:${i}`, onclick: () => pick(g) }, label))));
    box.querySelector('.ask-btn').focus({ preventScroll: true });
  };
  first();
  asking = el('div', { class: 'ask', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ask-q' }, box);
  document.body.append(asking);
  box.querySelector('.ask-btn').focus({ preventScroll: true });
}

/* ---------- Sound: a soft mallet note, each category a step up the scale ---------- */

let audio = null;
let soundOn = recall('localStorage', 'mwm-home-sound') !== 'off';
function ctx() {
  if (!soundOn) return null;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch { audio = null; }
  return audio;
}
function tone(semi, delay = 0, len = 0.7, vol = 0.16) {
  const a = ctx();
  if (!a) return;
  const t = a.currentTime + 0.02 + delay;
  const f = 261.63 * 2 ** (semi / 12);
  for (const [mult, v] of [[1, 1], [4, 0.18], [10, 0.05]]) {
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol * v, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len / mult ** 0.5);
    g.connect(a.destination);
    const o = a.createOscillator();
    o.type = 'sine';
    o.frequency.value = f * mult;
    o.connect(g);
    o.start(t);
    o.stop(t + len + 0.05);
  }
}
const note = (n, delay, len) => tone(SCALE[n % SCALE.length], delay, len);
function tune(list, gap = 0.12) { list.forEach((n, i) => note(n, i * gap, 0.9)); }

const soundBtn = $('sound');
function showSound() { soundBtn.setAttribute('aria-pressed', String(soundOn)); }
soundBtn.addEventListener('click', () => {
  soundOn = !soundOn;
  remember('localStorage', 'mwm-home-sound', soundOn ? 'on' : 'off');
  showSound();
  if (soundOn) tune([0, 2, 4]);
});
showSound();

/* ---------- Pieces ---------- */

const head = (cat, extra = '') => el('i', { class: 'head ' + extra, style: `--c:${cat.color};--i:${cat.n}` }, el('i', { class: 'face' }));
const glyph = (cat) => el('span', { class: 'glyph', 'aria-hidden': 'true' }, cat.icon);

function seenList() { try { const a = JSON.parse(recall('localStorage', SEEN_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } }
const page = (item) => item.play.kind === 'page';
const seenIn = (list, item) => list.includes(item.id) || (page(item) && list.includes(item.play.href.split(/[?#]/)[0]));
const seen = (item) => seenIn(seenList(), item);
function markSeen(item) {
  const a = seenList();
  if (!a.includes(item.id)) remember('localStorage', SEEN_KEY, JSON.stringify([...a, item.id].slice(-300)));
}
const hasIntro = (item) => page(item) || item.skip > (item.play.start || 0);
const itemById = (id) => CATS.flatMap((c) => c.items).find((it) => it.id === id);
/* Watched cards offer Play intro; the rest are marked unwatched. */
function showIntros() {
  const list = seenList();
  for (const b of document.querySelectorAll('.card:not(.locked)')) {
    const it = itemById(b.dataset.id);
    if (!it) continue;
    const was = seenIn(list, it);
    b.classList.toggle('unwatched', !was);
    const intro = b.parentElement.matches('.card-box') && b.parentElement.querySelector('.intro');
    if (intro) intro.hidden = !was;
  }
}

function picture(cat, item, notes) {
  return item.pic
    ? el('img', { class: 'pic', src: item.pic, alt: '', loading: 'lazy', draggable: false })
    : el('span', { class: 'pic art', 'aria-hidden': 'true' }, el('span', { class: 'art-icon' }, cat.icon), notes ? [el('i', { class: 'n1' }, '♪'), el('i', { class: 'n2' }, '♫')] : null);
}

/* Under the picture: the title, and the song's icon from class at the right. */
function foot(cat, item) {
  const icon = iconFor(PROGRESS, cat.name, item);
  const img = icon ? el('img', { class: 'song-icon', src: icon, alt: '', loading: 'lazy', draggable: false }) : null;
  img?.addEventListener('error', () => img.remove());
  return el('span', { class: 'card-foot' }, el('span', { class: 'card-name' }, item.title), img);
}

function card(cat, item, onPick, onIntro) {
  if (locked(cat, item)) return lockedCard(cat, item);
  const pic = picture(cat, item, true);
  const was = seen(item);
  const button = el('button', { class: 'card' + (was ? '' : ' unwatched'), type: 'button', style: `--c:${cat.color}`, 'data-id': item.id, onclick: () => onPick(item) },
    pic,
    el('span', { class: 'badge', 'aria-hidden': 'true' }, svg(page(item) ? STAR : PLAY)),
    foot(cat, item));
  button.querySelector('.card-foot').prepend(el('span', { class: 'dot', 'aria-hidden': 'true' }));
  if (!hasIntro(item)) return button;
  return el('div', { class: 'card-box' }, button,
    el('button', { class: 'intro', type: 'button', style: `--c:${cat.color}`, 'data-id': item.id, hidden: !was, onclick: () => onIntro(item) },
      svg(PLAY), 'Play intro'));
}

function lockedCard(cat, item) {
  const pic = picture(cat, item, false);
  const button = el('button', { class: 'card locked', type: 'button', style: `--c:${cat.color}`, 'data-id': item.id, 'aria-disabled': 'true',
    'aria-label': `${item.title}, locked`, onclick: () => {
      button.classList.remove('nope'); void button.offsetWidth; button.classList.add('nope');
      tone(-5, 0, 0.3, 0.1); tone(-7, 0.12, 0.4, 0.1);
    } },
    pic,
    el('span', { class: 'badge lock', 'aria-hidden': 'true' }, svg(LOCK)),
    foot(cat, item));
  return button;
}

/* 🎲: a light runs round the cards, slows down, and lands on one. */
let rolling = false;
function roll(grid, cat, then) {
  const cards = [...grid.querySelectorAll('.card:not(.locked)')];
  if (!cards.length || rolling) return;
  rolling = true;
  document.body.classList.add('rolling');
  const pick = Math.floor(Math.random() * cards.length);
  const laps = cards.length === 1 ? 0 : cards.length < 4 ? 3 : 2;
  const hops = laps * cards.length + pick;
  let i = 0;
  let wait = 60;
  const step = () => {
    cards.forEach((c) => c.classList.remove('lit'));
    const c = cards[i % cards.length];
    if (i < hops) {
      c.classList.add('lit');
      note(cat.n + (i % 3), 0, 0.25);
      i++;
      wait = Math.min(wait * (i > hops - 5 ? 1.35 : 1.06), 420);
      setTimeout(step, wait);
      return;
    }
    c.classList.add('chosen');
    tune([cat.n, cat.n + 2, cat.n + 4, cat.n + 7], 0.09);
    setTimeout(() => {
      rolling = false;
      document.body.classList.remove('rolling');
      c.classList.remove('chosen');
      then(CATS.flatMap((x) => x.items).find((it) => it.id === c.dataset.id));
    }, 900);
  };
  step();
}

function diceButton(cat, grid, then) {
  return el('button', { class: 'dice', type: 'button', 'aria-label': 'Pick one for me', style: `--c:${cat.color}`, onclick: () => roll(grid, cat, then) }, svg(DICE));
}

/* ---------- Home: Music Class and the categories ---------- */

function hub() {
  document.title = 'Song Videos · Mr. Washburn Music';
  document.body.dataset.view = 'hub';
  const ready = CATS.filter((c) => openItems(c).length);
  const classBtn = ready.length ? el('a', { class: 'class-btn', href: '#/class', onclick: (e) => { e.preventDefault(); startClass(); } },
    el('span', { class: 'mini-staff', 'aria-hidden': 'true' }, el('span', { class: 'lines' }), ...ready.map((c, i) => headAt(c, i, ready.length))),
    el('span', { class: 'class-name' }, 'Music Class'),
    el('span', { class: 'go' }, svg(PLAY))) : null;
  main.replaceChildren(
    classBtn,
    el('nav', { class: 'tiles', 'aria-label': 'Categories' }, CATS.map((c) =>
      el('a', { class: 'tile' + (c.items.length ? '' : ' empty') + (c.items.length && !openItems(c).length ? ' shut' : ''), href: `#/c/${encodeURIComponent(c.id)}`, 'data-cat': c.id, style: `--c:${c.color};--i:${c.n}`, onpointerdown: () => note(c.n, 0, 0.6) },
        glyph(c),
        el('span', { class: 'tile-name' }, c.name),
        c.items.length && !openItems(c).length ? el('span', { class: 'tile-lock', 'aria-hidden': 'true' }, svg(LOCK)) : null,
        head(c, 'peek')))));
}
function headAt(cat, i, count) {
  const h = head(cat, 'hop');
  h.style.setProperty('--x', `${((i + 0.5) / count) * 100}%`);
  h.style.setProperty('--y', String(i % 8));
  h.style.setProperty('--d', `${i * 0.12}s`);
  return h;
}

/* ---------- One category ---------- */

function category(cat) {
  document.title = `${cat.name} · Song Videos`;
  document.body.dataset.view = 'cat';
  const grid = el('div', { class: 'cards' }, cat.items.map((it) => card(cat, it, (x) => open(cat, x, false), (x) => open(cat, x, false, true))));
  main.replaceChildren(
    el('section', { class: 'banner', style: `--c:${cat.color};--i:${cat.n}` },
      el('a', { class: 'round back', href: '#/', 'aria-label': 'Back' }, svg(BACK)),
      glyph(cat),
      el('h1', {}, cat.name),
      openItems(cat).length > 1 ? diceButton(cat, grid, (x) => open(cat, x, false)) : null),
    cat.items.length ? grid : sleeping(cat));
}
function sleeping(cat) {
  return el('div', { class: 'sleep', style: `--c:${cat.color}` }, head(cat, 'snooze'), el('p', {}, 'Coming soon'));
}

/* ---------- Music Class ---------- */

function loadClass() { try { return JSON.parse(recall('sessionStorage', CLASS_KEY) || 'null'); } catch { return null; } }
/* The site's counts: Music Class started, each step watched (by its place), and reaching the end. */
const countClass = (key) => document.dispatchEvent(new CustomEvent('mwm:count', { detail: { kind: 'class', key } }));
function saveClass(s) { remember('sessionStorage', CLASS_KEY, s ? JSON.stringify(s) : null); }

function startClass() {
  const order = CATS.filter((c) => openItems(c).length).map((c) => c.id);
  saveClass({ order, step: 0, stars: [], out: null, pop: -1 });
  countClass('start');
  tune([0, 4, 7, 12], 0.1);
  if (location.hash === '#/class') route(); else location.hash = '#/class';
}

function classCats(s) { return s.order.map(catById).filter((c) => c && openItems(c).length); }

function staff(s, cats, big = false) {
  return el('div', { class: 'staff' + (big ? ' big' : ''), 'aria-hidden': 'true' },
    el('span', { class: 'lines' }),
    cats.map((c, i) => {
      const done = s.stars.includes(c.id);
      const state = done ? 'done' : i === s.step ? 'now' : 'later';
      const h = head(c, state + (i === s.pop ? ' pop' : ''));
      h.style.setProperty('--x', `${((i + 0.5) / cats.length) * 100}%`);
      h.style.setProperty('--y', String(i));
      if (done) h.append(el('i', { class: 'star' }, svg(STAR)));
      return h;
    }));
}

function finishStep(s, cats) {
  const c = cats[s.step];
  if (c && !s.stars.includes(c.id)) { s.stars.push(c.id); countClass(`step${s.step + 1}`); }
  s.pop = s.step;
  s.step++;
  s.out = null;
  saveClass(s);
}

function klass(watching, intro) {
  let s = loadClass();
  if (!s || !Array.isArray(s.order)) { startClass(); return; }
  const cats = classCats(s);
  if (s.out) {
    // Back from an interactive player: that one counts.
    finishStep(s, cats);
  }
  document.body.dataset.view = 'class';
  const exit = el('a', { class: 'round exit', href: '#/', 'aria-label': 'Leave class', onclick: () => saveClass(null) }, svg(CLOSE));
  if (s.step >= cats.length) { theEnd(s, cats, exit); return; }

  const cat = cats[s.step];
  document.title = `${cat.name} · Music Class`;
  const pop = s.pop;
  const pick = (it, intro = false) => {
    if (it.play.kind === 'page') { s.out = it.id; saveClass(s); }
    open(cat, it, true, intro);
  };
  const grid = el('div', { class: 'cards' }, cat.items.map((it) => card(cat, it, pick, (x) => pick(x, true))));
  main.replaceChildren(
    el('section', { class: 'klass', style: `--c:${cat.color};--i:${cat.n}` },
      el('div', { class: 'klass-top' }, exit, staff(s, cats)),
      el('div', { class: 'step' },
        el('div', { class: 'step-head' },
          el('span', { class: 'step-num', 'aria-hidden': 'true' }, String(s.step + 1)),
          glyph(cat),
          el('h1', {}, cat.name),
          el('span', { class: 'step-tools' },
            diceButton(cat, grid, pick),
            el('button', { class: 'round skip', type: 'button', 'aria-label': 'Skip', onclick: () => { s.step++; s.pop = -1; saveClass(s); route(); } }, svg(SKIP)))),
        grid)));
  if (pop >= 0 && !watching) {
    note(cats[pop].n, 0, 0.8);
    setTimeout(() => note(cats[pop].n + 4, 0, 0.9), 140);
  } else if (!watching) note(cat.n, 0.15, 0.8);
  if (pop >= 0) { s.pop = -1; saveClass(s); }
  if (watching) {
    const it = cat.items.find((x) => x.id === watching);
    if (it && it.play.kind !== 'page' && !locked(cat, it)) show(cat, it, true, intro);
  }
}

function theEnd(s, cats, exit) {
  document.title = 'Music Class · Song Videos';
  const confetti = el('div', { class: 'confetti', 'aria-hidden': 'true' },
    [...Array(42).keys()].map((i) => {
      const c = cats[i % cats.length] || CATS[0];
      return el('i', { style: `--c:${c.color};--x:${(i * 37) % 100}%;--d:${(i % 7) * 0.18}s;--r:${(i * 53) % 360}deg;--s:${0.7 + (i % 5) * 0.15}` });
    }));
  main.replaceChildren(
    el('section', { class: 'klass end' },
      confetti,
      el('div', { class: 'klass-top' }, exit),
      el('div', { class: 'trophy', 'aria-hidden': 'true' }, svg(STAR)),
      el('div', { class: 'end-stars' }, el('span', { class: 'big-count' }, String(s.stars.length)), svg(STAR, 'mini')),
      staff({ ...s, step: -1, pop: -1 }, cats, true),
      el('div', { class: 'end-tools' },
        el('button', { class: 'round big', type: 'button', 'aria-label': 'Class again', onclick: startClass }, svg(AGAIN)),
        el('a', { class: 'round big', href: '#/', 'aria-label': 'All videos', onclick: () => saveClass(null) }, svg(GRID)))));
  if (s.pop >= 0) {
    countClass('end');
    tune([0, 2, 4, 5, 7, 9, 11, 12, 7, 12], 0.11);
    s.pop = -1;
    saveClass(s);
  }
}

/* ---------- Watching ---------- */

let pushed = false;     // the video's address was added to this tab's history by a tap here

/* A tap on a video: a page of its own opens; anything else plays over the page. */
/* The site's counts (/assets/count.js): a card's video started, or played to the end. */
const countIt = (kind, key) => document.dispatchEvent(new CustomEvent('mwm:count', { detail: { kind, key } }));

/* "New!" and "Updated" (/assets/fresh/fresh.js): on a video's card till it's opened here, and on
   its category's tile while one inside has one. */
function freshKind(cat) {
  const k = openItems(cat).map((it) => fresh.markOf(`video:${it.id}`));
  return k.includes('new') ? 'new' : k.includes('updated') ? 'updated' : '';
}
function freshen() {
  for (const t of main.querySelectorAll('.tile[data-cat]')) {
    t.querySelector(':scope > .fresh-mark')?.remove();
    const cat = catById(t.dataset.cat);
    const b = cat && fresh.badge(freshKind(cat));
    if (b) t.append(b);
  }
  for (const b of main.querySelectorAll('.card[data-id]:not(.locked)')) fresh.mark(b, `video:${b.dataset.id}`);
}
function opened(item) {
  fresh.opened(`video:${item.id}`);
  for (const b of main.querySelectorAll('.card[data-id]')) if (b.dataset.id === item.id) b.querySelector(':scope > .fresh-mark')?.remove();
}

function open(cat, item, inClass, intro = false) {
  opened(item);
  if (item.play.kind === 'page') {
    remember('sessionStorage', FROM_KEY, location.pathname + location.search + location.hash);
    // Play intro: the player plays its intro this time (controls.js skips it once watched).
    location.assign(intro ? item.play.href.replace(/^([^?#]*)(\?[^#]*)?/, (m, a, q) => a + (q ? q + '&' : '?') + 'intro') : item.play.href);
    return;
  }
  pushed = true;
  location.hash = (inClass ? `#/class/${encodeURIComponent(item.id)}` : `#/c/${encodeURIComponent(cat.id)}/${encodeURIComponent(item.id)}`) + (intro ? '/intro' : '');
}

function show(cat, item, inClass, intro = false) {
  opened(item);
  const p = item.play;
  watch.style.setProperty('--c', cat.color);
  watchTitle.textContent = item.title;
  nextBtn.hidden = !inClass;
  nextBtn.classList.remove('ready');
  const skip = hasIntro(item) ? item.skip : 0;
  if (!skip) markSeen(item);
  // The intro plays the first time on this device; after that the song, unless Play intro was tapped.
  const atSong = skip && !intro && seen(item);
  let media;
  countIt('play', item.id);
  const yt = (start) => {
    const q = new URLSearchParams({ autoplay: '1', rel: '0', modestbranding: '1', playsinline: '1', iv_load_policy: '3' });
    if (start) q.set('start', String(Math.floor(start)));
    return el('iframe', { src: `https://www.youtube-nocookie.com/embed/${p.id}?${q}`, title: item.title,
      allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture', allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin' });
  };
  if (p.kind === 'yt') {
    media = yt(atSong ? skip : p.start);
    if (skip) markSeen(item);
    // No player API here (nothing loads from YouTube but the player), so the jump reloads it there.
    ffBtn.onclick = () => { skipShown(false); media.replaceWith(media = yt(skip)); };
  } else {
    media = el('video', { src: p.src + (atSong ? `#t=${skip}` : ''), controls: true, autoplay: true, playsInline: true, preload: 'auto' });
    media.addEventListener('ended', () => { countIt('done', item.id); if (inClass) { nextBtn.classList.add('ready'); tune([cat.n, cat.n + 4, cat.n + 7], 0.1); } });
    if (skip) {
      const early = () => {
        if (!media.isConnected) return; // a closed video's last events, after the next one opened
        skipShown(media.currentTime < skip - 0.5);
        if (media.currentTime >= skip - 0.5) markSeen(item);
      };
      media.addEventListener('timeupdate', early);
      media.addEventListener('seeked', early);
      ffBtn.onclick = () => { markSeen(item); media.currentTime = skip; media.play().catch(() => {}); skipShown(false); };
    }
  }
  skipShown(skip && !atSong);
  screen.replaceChildren(el('div', { class: 'frame' }, media, ffBtn, endBtn));
  watch.hidden = false;
  document.body.classList.add('watching');
  (inClass ? nextBtn : $('close')).focus({ preventScroll: true });
}

function hideWatch() {
  if (watch.hidden) return;
  watch.append(ffBtn, endBtn);
  screen.replaceChildren();
  ffBtn.hidden = true;
  endBtn.hidden = true;
  ffBtn.onclick = null;
  watch.hidden = true;
  showIntros();
  document.body.classList.remove('watching');
}

function closeWatch() {
  if (pushed && history.length > 1) { pushed = false; history.back(); return; }
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  location.replace(parts[0] === 'class' ? '#/class' : `#/c/${parts[1]}`);
}

$('close').addEventListener('click', closeWatch);
// End: this video is over (in Music Class, it counts, as → does).
endBtn.addEventListener('click', () => {
  const s = /^#\/class\//.test(location.hash) && loadClass();
  if (s) finishStep(s, classCats(s));
  closeWatch();
});
nextBtn.addEventListener('click', () => {
  const s = loadClass();
  if (s) finishStep(s, classCats(s));
  closeWatch();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !watch.hidden) closeWatch(); });

/* ---------- Where we are ---------- */

function route() {
  go();
  freshen();
}
function go() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  hideWatch();
  if (parts[0] === 'class') { klass(parts[1] || null, parts[2] === 'intro'); scrollTo(0, 0); return; }
  const cat = parts[0] === 'c' && catById(parts[1]);
  if (cat) {
    if (main.dataset.at !== cat.id) { category(cat); scrollTo(0, 0); }
    main.dataset.at = cat.id;
    const it = parts[2] && cat.items.find((x) => x.id === parts[2]);
    if (it && it.play.kind !== 'page' && !locked(cat, it)) show(cat, it, false, parts[3] === 'intro');
    return;
  }
  main.dataset.at = '';
  hub();
}

window.addEventListener('hashchange', () => { if (!location.hash.startsWith('#/c/')) main.dataset.at = ''; route(); });
// Back from a player page, kept whole by the browser: carry on.
window.addEventListener('pageshow', (e) => { if (e.persisted) { main.dataset.at = ''; route(); } });

showWho();
[CATS, PROGRESS] = await Promise.all([content().then(tidy), progress()]);
route();
fresh.ready.then(freshen);
countGrade();   // after the wait above: /assets/count.js comes after this page's own script
if (!who()) ask();
