/* Name That Tune: Mookie plays the start of a song, and the player picks which song it is, from
   its picture. A wrong pick, and he plays more of it. A round of songs (tunes.js); stars for the
   ones named the first time, the best kept on this device.
   - Easy: three songs to choose from. Medium: four. Hard: four, and he starts with just a few notes.
   Kyle's options (options.js) say which levels there are and how many songs a round has; the
   songs are Copy Cat's and the ones Kyle adds in the studio (/studio/tunes/). The studio's Try
   plays the songs it left on this device (tunes.js's TRY) instead.
   Nothing about the player is kept or sent. */

import { rigMookie } from '/musician-maker/rig.js';
import { el, keep, wait, wake, now, instrument, note, fx, confetti, soundButton, stars as starRow, endPanel, options, countPlay } from '../common.js';
import { colorOf } from '../copy-cat/keyboards.js';
import { LEVELS, TRY, clean, playing, round, heard, stars as starsFor, fetchTunes } from './tunes.js';
import { SPEAKER } from './speaker.js';

const app = document.getElementById('app');
const bar = document.getElementById('bar');
const store = keep('name-that-tune', { level: 'easy', stars: {} });
const COLOR = { easy: 'var(--green)', medium: 'var(--orange)', hard: 'var(--pink)' };
const EAR = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M8 25h11l15-12v38L19 39H8z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"><path d="M42 24a11 11 0 0 1 0 16"/><path d="M49 16a22 22 0 0 1 0 32"/></g></svg>';

let game = null;

const opt = await options('name-that-tune');

async function published() {
  if (opt.try) {
    try {
      const c = clean(JSON.parse(localStorage.getItem(TRY)));
      if (typeof c === 'object') return c;
    } catch { /* the site's */ }
  }
  return Promise.race([fetchTunes(), new Promise((done) => { setTimeout(done, 4000, null); })]);
}
const TUNES = playing(await published());
if (TUNES.length < 2) {
  location.replace('/games/');
  await new Promise(() => {});
}
const LEVELS_ON = Object.values(LEVELS).filter((L) => opt.levels[L.id]);
const notesOf = TUNES.flatMap((t) => t.notes.map(([m]) => m).filter(Boolean));
const RANGE = { lo: Math.min(...notesOf), hi: Math.max(...notesOf) };

bar.append(soundButton());

function show(...kids) {
  app.replaceChildren(...kids);
  scrollTo(0, 0);
}

/** Mookie by his speaker (a button, when again() is given: tap it to hear the song again):
    { el, cat, speaker, float(midi), thump() }. */
function stage(cls = '', again = null) {
  const cat = rigMookie();
  cat.el.classList.add('nt-cat');
  const speaker = again ? el('button', { class: 'nt-box', type: 'button', 'aria-label': 'Listen again', onclick: again }) : el('span', { class: 'nt-box' });
  speaker.innerHTML = SPEAKER + (again ? `<span class="nt-ear">${EAR}</span>` : ''); // fixed markup
  const floats = el('div', { class: 'nt-floats', 'aria-hidden': 'true' });
  const box = el('div', { class: `nt-stage ${cls}` }, el('div', { class: 'nt-floor' }), el('div', { class: 'nt-cat-box' }, cat.el), speaker, floats);
  return {
    el: box,
    cat,
    speaker,
    /** A note floating up out of the speaker, in its colour. */
    float(midi) {
      const s = speaker.getBoundingClientRect();
      const r = box.getBoundingClientRect();
      if (!s.width) return;
      const n = el('span', { class: 'nt-note' }, midi % 2 ? '♫' : '♪');
      n.style.left = `${s.left - r.left + s.width * (0.3 + Math.random() * 0.4)}px`;
      n.style.top = `${s.top - r.top + s.height * 0.25}px`;
      n.style.color = colorOf(midi);
      n.style.setProperty('--dx', `${(Math.random() - 0.5) * 60}px`);
      floats.append(n);
      setTimeout(() => n.remove(), 1300);
    },
    thump() {
      speaker.classList.remove('thump');
      void speaker.offsetWidth;
      speaker.classList.add('thump');
    },
  };
}

/* ---- The start ---- */

function pick() {
  stop();
  bar.hidden = false;
  document.body.dataset.screen = 'pick';
  const got = store.get().stars;
  const st = stage('small');
  show(el('div', { class: 'nt-pick' },
    el('div', { class: 'nt-levels', style: `--n: ${LEVELS_ON.length}` }, LEVELS_ON.map((L) => el('button', { class: 'g-card nt-level', type: 'button', dataset: { level: L.id }, style: `--c: ${COLOR[L.id]}`, onclick: () => start(L.id) },
      el('span', { class: 'nt-qs', 'aria-hidden': 'true' }, Array.from({ length: Math.min(opt.count[L.id], TUNES.length) }, () => el('i', {}, '♪'))),
      el('span', { class: 'nt-level-name' }, L.name),
      starRow(got[L.id] || 0)))),
    st.el));
  st.cat.mood('happy');
  setTimeout(() => st.cat.mood('idle'), 1200);
}

/* ---- Playing ---- */

function stop() {
  if (!game) return;
  game.over = true;
  hushTune(game);
  game = null;
}

async function start(level) {
  wake();
  countPlay();
  stop();
  bar.hidden = true;
  document.body.dataset.screen = 'play';
  store.set((v) => { v.level = level; });
  const g = { level, qs: round(level, TUNES, opt.count[level]), at: -1, right: 0, over: false, stops: [] };
  game = g;
  g.dots = el('span', { class: 'nt-dots', 'aria-hidden': 'true' }, g.qs.map(() => el('i')));
  g.st = stage('', () => listen(g, g.q));
  g.choices = el('div', { class: 'nt-choices' });
  show(el('div', { class: 'nt-play', style: `--c: ${COLOR[level]}` },
    el('div', { class: 'nt-hud' },
      el('button', { class: 'g-round', type: 'button', 'aria-label': 'Back', onclick: pick }, '✕'),
      el('span', { class: 'grow' }),
      g.dots,
      el('span', { class: 'grow' }),
      soundButton()),
    el('div', { class: 'nt-main' }, g.st.el, g.choices)));
  g.inst = await instrument('piano', RANGE);
  if (game === g) next(g);
}

async function next(g) {
  if (game !== g) return;
  const q = g.qs[++g.at];
  if (!q) { end(g); return; }
  g.q = q;
  q.misses = 0;
  g.dots.children[g.at]?.classList.add('now');
  g.choices.className = `nt-choices n${q.choices.length}`;
  g.choices.replaceChildren(...q.choices.map((t, k) => {
    const b = el('button', { class: 'nt-choice', type: 'button', style: `--k: ${k}`, dataset: { tune: t.id }, 'aria-label': t.name, onclick: () => answer(g, q, t, b) },
      el('span', { class: 'nt-pic', 'aria-hidden': 'true' }, t.pic),
      el('span', { class: 'nt-name' }, t.name));
    return b;
  }));
  await wait(450);
  if (game === g && g.q === q) listen(g, q);
}

function hushTune(g) {
  for (const s of g.stops) s?.();
  g.stops = [];
  g.playing = null;
  g.st?.el.classList.remove('playing');
}

/* Mookie plays as much of the song as the player has earned: the sound set to the audio clock,
   the notes out of the speaker in time with it. */
async function listen(g, q) {
  if (game !== g || g.q !== q || q.done) return;
  hushTune(g);
  const t = q.tune;
  const notes = t.notes.slice(0, heard(t, g.level, q.misses));
  const spb = 60 / t.bpm;
  const token = {};
  g.playing = token;
  g.st.el.classList.add('playing');
  g.st.cat.mood('idle');
  g.st.cat.look(1, 0.2);
  const t0 = now() + 0.08;
  const from = performance.now() + 80;
  let at = 0;
  let k = 0;
  for (const [m, b] of notes) {
    if (m) {
      g.stops.push(note(g.inst, m, { t: t0 + at * spb, dur: Math.max(0.2, b * spb * 0.92), vol: 0.32 }));
      const n = k++;
      setTimeout(() => {
        if (g.playing !== token) return;
        // Which note, for anyone watching the page (the tests do).
        g.st.el.dataset.played = String(m);
        g.st.el.dataset.n = String(n + 1);
        g.st.float(m);
        g.st.thump();
        g.st.cat.beat(n % 2 === 0, spb, 0);
      }, Math.max(0, from + at * spb * 1000 - performance.now()));
    }
    at += b;
  }
  await wait(at * spb * 1000 + 250);
  if (g.playing !== token) return;
  g.playing = null;
  g.st.el.classList.remove('playing');
  g.st.cat.look(0, 0.3);
}

async function answer(g, q, t, b) {
  if (game !== g || g.q !== q || q.done || b.disabled) return;
  wake();
  if (t === q.tune) {
    q.done = true;
    hushTune(g);
    b.classList.add('right');
    for (const c of g.choices.children) if (c !== b) c.disabled = true;
    if (!q.misses) g.right++;
    g.dots.children[g.at]?.classList.replace('now', q.misses ? 'late' : 'on');
    fx('good');
    g.st.cat.mood('happy');
    g.st.cat.hop(0.8);
    const r = b.getBoundingClientRect();
    confetti(16, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
    await wait(1300);
    next(g);
    return;
  }
  q.misses++;
  b.classList.add('wrong');
  b.disabled = true;
  g.dots.children[g.at]?.classList.add('miss');
  hushTune(g);
  fx('oops');
  g.st.cat.mood('shock');
  await wait(700);
  if (game !== g || g.q !== q) return;
  g.st.cat.mood('idle');
  // More of it.
  listen(g, q);
}

/* ---- The end ---- */

function end(g) {
  document.body.dataset.screen = 'end';
  g.over = true;
  const total = g.qs.length;
  const n = starsFor(g.right, total);
  const before = store.get().stars[g.level] || 0;
  if (n > before) store.set((v) => { v.stars[g.level] = n; });
  g.st.cat.mood(n === 3 ? 'star' : 'happy');
  fx('tada');
  confetti(n === 3 ? 80 : 40);
  endPanel(app, [
    starRow(n, true),
    el('div', { class: 'g-final' },
      el('span', { class: 'g-final-n nt-final', 'aria-label': `${g.right} of ${total} named the first time` }, `${g.right}`, el('small', {}, `/${total}`)),
      n > before && n === 3 ? el('span', { class: 'g-final-best', 'aria-label': 'New best' }, '👑') : null),
  ], [
    ['🔁', 'Again', 'var(--green)', () => start(g.level)],
    ['🎵', 'Menu', 'var(--purple)', pick],
  ]);
}

pick();
