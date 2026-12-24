/* Music Library: public domain and freely licensed recordings, on shelves.
   The list is what Kyle publishes from the studio (/api/live/library.json), or else the repo's
   library.json (shelves, then tracks: file, title, composer, by, license, source, shelves, secs;
   see clean.js). Each track's credit is shown while it plays, linked to where it came from.
   The rights notes for every file are in README.md. What this device has heard and starred stays
   on it (mine.js); nothing is sent. */

import { isHeard, isStarred, setHeard, setStar, onOtherTab, enough, listener } from './mine.js';
import { audioSrc } from './clean.js';

/* Who plays over the bar: the kids' animals or the grown-ups' stick figures. It starts as the side
   picked on the homepage, and is kept on this device. */
const recall = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
let view = (recall('mwm-library-view') || recall('mwm-home-who')) === 'grownups' ? 'grownups' : 'kids';
const views = [...document.querySelectorAll('[data-view]')];
const pressed = () => { for (const b of views) b.setAttribute('aria-pressed', String(b.dataset.view === view)); };
for (const b of views) {
  b.addEventListener('click', () => {
    view = b.dataset.view;
    try { localStorage.setItem('mwm-library-view', view); } catch (e) {}
    pressed();
    stage?.then((s) => s.look(view)).catch(() => {});
  });
}
pressed();
/* A tapped musician: about their instrument (about.js). */
const tell = (part) => import('./about.js').then((m) => m.openAbout(part)).catch(() => {});

/* The musicians over the player (stage.js), fetched when something first plays. */
let stage = null;
const band = (t) => {
  stage ||= import('./stage.js').then((m) => m.makeStage(audio, $('player'), { view, tell }));
  stage.then((s) => { if (current?.track === t) s.play(t); }).catch(() => {});
};

const COLORS = {
  marches: '#E8A87C', stories: '#C3B1E1', animals: '#9DB58C', beat: '#F2C14E',
  instruments: '#8FC1D4', quiet: '#B7C9E2', roots: '#E3B5A4', orchestra: '#D9B26F',
};

const $ = (id) => document.getElementById(id);
const audio = $('audio');
const main = $('main');
const chips = $('chips');

const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-play" d="M7 4.5v15L19.5 12z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path class="i-pause" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor"/></svg>';
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.9l-5.4 3 1.1-6.1-4.5-4.2 6.1-.8z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';

export const time = (s) => {
  s = Math.max(0, Math.floor(s || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

let data = { shelves: [], tracks: [] };
let queue = [];       // the tracks of the shelf the current one was started from, as it was then
let current = null;   // { track, shelf }

function shelfTracks(id) {
  return data.tracks.filter((t) => t.shelves.includes(id));
}

const shelves = () => data.shelves.filter((s) => shelfTracks(s.id).length);

/* This device's own shelves. No shelf of Kyle's can have a colon in its id. */
const MINE = [
  { id: ':starred', name: 'Starred', color: '#F2C14E', has: (t) => isStarred(t.id) },
  { id: ':unheard', name: 'Not heard yet', color: '#D9573F', has: (t) => !isHeard(t.id) },
];
const mine = () => MINE.map((s) => ({ ...s, tracks: data.tracks.filter(s.has) })).filter((s) => s.tracks.length);

function render() {
  const pick = decodeURIComponent(location.hash.slice(1));
  const own = mine().find((s) => s.id === pick);
  const shown = own ? [own] : shelves().filter((s) => !pick || s.id === pick);
  for (const c of chips.children) c.setAttribute('aria-current', String(c.dataset.id === (shown.length === 1 ? pick : '')));
  main.replaceChildren(...(shown.length ? shown : shelves()).map((s) => {
    const sec = el('section', 'shelf');
    sec.style.setProperty('--c', s.color || COLORS[s.id] || '#9DB58C');
    sec.append(el('h2', null, s.name));
    const ul = el('ul', 'tracks');
    const list = s.tracks || shelfTracks(s.id);
    for (const t of list) {
      const li = el('li');
      const b = el('button', 'track');
      b.type = 'button';
      b.dataset.id = t.id;
      b.dataset.shelf = s.id;
      const dot = el('span', 'dot');
      dot.innerHTML = PLAY;
      const words = el('span');
      words.append(el('span', 't-title', t.title), el('span', 't-composer', t.composer));
      b.append(dot, words, el('span', 't-len', time(t.secs)));
      b.addEventListener('click', () => toggle(t, s.id, list));
      li.append(b, starButton(t));
      ul.append(li);
    }
    sec.append(ul);
    return sec;
  }));
  mark();
  mineMarks();
}

function starButton(t) {
  const b = el('button', 'star');
  b.type = 'button';
  b.dataset.id = t.id;
  b.innerHTML = STAR;
  b.setAttribute('aria-label', `Star ${t.title}`);
  b.addEventListener('click', () => star(t.id));
  return b;
}

function star(id) {
  setStar(id, !isStarred(id));
  mineMarks();
}

/* The unheard dots, the stars, and the chips for each. A card stays where it is until the next
   look at the page, so one that was just starred or heard doesn't jump away. */
function mineMarks() {
  for (const b of main.querySelectorAll('.track')) {
    const t = data.tracks.find((x) => x.id === b.dataset.id);
    b.classList.toggle('unheard', !isHeard(t.id));
    b.setAttribute('aria-label', `${t.title}, ${t.composer}${isHeard(t.id) ? '' : ', not heard yet'}`);
  }
  for (const b of document.querySelectorAll('.star')) b.setAttribute('aria-pressed', String(isStarred(b.dataset.id)));
  const have = mine().map((s) => s.id);
  for (const c of chips.querySelectorAll('.mine')) {
    c.hidden = !have.includes(c.dataset.id) && c.getAttribute('aria-current') !== 'true';
  }
}

function mark() {
  const on = !!current && !audio.paused;
  for (const b of main.querySelectorAll('.track')) {
    b.classList.toggle('on', on && b.dataset.id === current.track.id && b.dataset.shelf === current.shelf);
  }
  $('play').classList.toggle('on', on);
  $('play').setAttribute('aria-label', on ? 'Pause' : 'Play');
}

function toggle(t, shelf, list) {
  if (current && current.track.id === t.id) {
    current.shelf = shelf;
    queue = list;
    if (audio.paused) audio.play().catch(() => {}); else audio.pause();
    return;
  }
  start(t, shelf, list);
}

function start(t, shelf, list) {
  current = { track: t, shelf };
  queue = list;
  played.restart();
  audio.src = audioSrc(t.file);
  audio.play().catch(() => {});
  $('player').hidden = false;
  document.body.classList.add('playing-bar');
  $('now-title').textContent = t.title;
  $('now-composer').textContent = t.composer;
  $('star').dataset.id = t.id;
  $('star').setAttribute('aria-label', `Star ${t.title}`);
  $('len').textContent = time(t.secs);
  $('at').textContent = '0:00';
  const seek = $('seek');
  seek.max = String(t.secs || 1);
  seek.value = '0';
  const credit = $('credit');
  const a = el('a', null, t.license);
  a.href = t.source;
  a.target = '_blank';
  a.rel = 'noopener';
  credit.replaceChildren(`Recording: ${t.by} · `, a);
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: t.title, artist: t.composer, album: 'Mr. Washburn Music',
      artwork: [{ src: '/assets/app/icon-512.png', sizes: '512x512', type: 'image/png' }],
    });
  }
  mineMarks();
  mark();
  band(t);
}

function step(by) {
  if (!current || !queue.length) return;
  if (by < 0 && audio.currentTime > 3) { audio.currentTime = 0; return; }
  const i = queue.findIndex((t) => t.id === current.track.id);
  const next = queue[(i + by + queue.length) % queue.length];
  start(next, current.shelf, queue);
}

$('play').addEventListener('click', () => {
  if (!current) return;
  if (audio.paused) audio.play().catch(() => {}); else audio.pause();
});
$('prev').addEventListener('click', () => step(-1));
$('next').addEventListener('click', () => step(1));
$('star').innerHTML = STAR;
$('star').addEventListener('click', () => star(current.track.id));
onOtherTab(mineMarks);

const played = listener();
function listen() {
  if (!current || isHeard(current.track.id)) return;
  if (played.to(audio.currentTime) < enough(current.track.secs)) return;
  setHeard(current.track.id);
  mineMarks();
}
for (const e of ['timeupdate', 'pause', 'ended']) audio.addEventListener(e, () => { if (!audio.seeking) listen(); });
for (const e of ['playing', 'seeking', 'seeked']) audio.addEventListener(e, () => played.from(audio.currentTime));

let dragging = false;
const seek = $('seek');
seek.addEventListener('input', () => { dragging = true; $('at').textContent = time(seek.value); });
seek.addEventListener('change', () => { audio.currentTime = Number(seek.value); dragging = false; });

audio.addEventListener('timeupdate', () => {
  if (dragging) return;
  seek.value = String(audio.currentTime);
  $('at').textContent = time(audio.currentTime);
});
audio.addEventListener('loadedmetadata', () => {
  if (Number.isFinite(audio.duration)) {
    seek.max = String(audio.duration);
    $('len').textContent = time(audio.duration);
  }
});
audio.addEventListener('play', mark);
audio.addEventListener('pause', mark);
audio.addEventListener('ended', () => {
  const i = queue.findIndex((t) => t.id === current.track.id);
  if (i >= 0 && i < queue.length - 1) start(queue[i + 1], current.shelf, queue); else mark();
});

if ('mediaSession' in navigator) {
  navigator.mediaSession.setActionHandler('play', () => audio.play().catch(() => {}));
  navigator.mediaSession.setActionHandler('pause', () => audio.pause());
  navigator.mediaSession.setActionHandler('previoustrack', () => step(-1));
  navigator.mediaSession.setActionHandler('nexttrack', () => step(1));
}

addEventListener('hashchange', () => { render(); scrollTo(0, 0); });

async function load() {
  for (const u of ['/api/live/library.json', 'library.json']) {
    try {
      const r = await fetch(u, { cache: 'no-cache' });
      if (r.ok) { data = await r.json(); break; }
    } catch (e) {}
  }
  const all = el('a', 'chip', 'All');
  all.href = '#';
  all.dataset.id = '';
  chips.append(all);
  for (const s of MINE) {
    const c = el('a', 'chip mine');
    c.href = `#${s.id}`;
    c.dataset.id = s.id;
    if (s.id === ':starred') c.innerHTML = STAR; else c.append(el('span', 'new-dot'));
    c.append(s.name);
    chips.append(c);
  }
  for (const s of shelves()) {
    const c = el('a', 'chip', s.name);
    c.href = `#${s.id}`;
    c.dataset.id = s.id;
    chips.append(c);
  }
  render();
}

load();
