/* Music Library: public domain and freely licensed recordings, on shelves.
   The list is what Kyle publishes from the studio (/api/live/library.json), or else the repo's
   library.json (shelves, then tracks: file, title, composer, by, license, source, shelves, secs;
   see clean.js). Each track's credit is shown while it plays, linked to where it came from.
   The rights notes for every file are in README.md. Nothing is kept or sent. */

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
let queue = [];       // the tracks of the shelf the current one was started from
let current = null;   // { track, shelf }

function shelfTracks(id) {
  return data.tracks.filter((t) => t.shelves.includes(id));
}

const shelves = () => data.shelves.filter((s) => shelfTracks(s.id).length);

function render() {
  const pick = decodeURIComponent(location.hash.slice(1));
  const shown = shelves().filter((s) => !pick || s.id === pick);
  for (const c of chips.children) c.setAttribute('aria-current', String(c.dataset.id === (shown.length === 1 ? pick : '')));
  main.replaceChildren(...(shown.length ? shown : shelves()).map((s) => {
    const sec = el('section', 'shelf');
    sec.style.setProperty('--c', s.color || COLORS[s.id] || '#9DB58C');
    sec.append(el('h2', null, s.name));
    const ul = el('ul', 'tracks');
    for (const t of shelfTracks(s.id)) {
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
      b.setAttribute('aria-label', `${t.title}, ${t.composer}`);
      b.addEventListener('click', () => toggle(t, s.id));
      li.append(b);
      ul.append(li);
    }
    sec.append(ul);
    return sec;
  }));
  mark();
}

function mark() {
  const on = !!current && !audio.paused;
  for (const b of main.querySelectorAll('.track')) {
    b.classList.toggle('on', on && b.dataset.id === current.track.id && b.dataset.shelf === current.shelf);
  }
  $('play').classList.toggle('on', on);
  $('play').setAttribute('aria-label', on ? 'Pause' : 'Play');
}

function toggle(t, shelf) {
  if (current && current.track.id === t.id) {
    current.shelf = shelf;
    queue = shelfTracks(shelf);
    if (audio.paused) audio.play().catch(() => {}); else audio.pause();
    return;
  }
  start(t, shelf);
}

function start(t, shelf) {
  current = { track: t, shelf };
  queue = shelfTracks(shelf);
  audio.src = audioSrc(t.file);
  audio.play().catch(() => {});
  $('player').hidden = false;
  document.body.classList.add('playing-bar');
  $('now-title').textContent = t.title;
  $('now-composer').textContent = t.composer;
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
  mark();
  band(t);
}

function step(by) {
  if (!current || !queue.length) return;
  if (by < 0 && audio.currentTime > 3) { audio.currentTime = 0; return; }
  const i = queue.findIndex((t) => t.id === current.track.id);
  const next = queue[(i + by + queue.length) % queue.length];
  start(next, current.shelf);
}

$('play').addEventListener('click', () => {
  if (!current) return;
  if (audio.paused) audio.play().catch(() => {}); else audio.pause();
});
$('prev').addEventListener('click', () => step(-1));
$('next').addEventListener('click', () => step(1));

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
  if (i >= 0 && i < queue.length - 1) start(queue[i + 1], current.shelf); else mark();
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
  for (const s of shelves()) {
    const c = el('a', 'chip', s.name);
    c.href = `#${s.id}`;
    c.dataset.id = s.id;
    chips.append(c);
  }
  render();
}

load();
