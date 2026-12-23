/* Trivia: a round of music questions (questions.js), many of them by ear, with Mookie asking.
   Easy has six questions, Medium seven, Hard eight. A question missed comes back at the end of
   the round until it's answered right; stars for the ones right the first time, the best kept on
   this device. Kyle's options (options.js) say which levels and kinds of question there are, and
   how many questions each level's round has. Nothing about the player is kept or sent. */

import { rigMookie } from '/musician-maker/rig.js';
import { art } from '/museum/art.js';
import { el, keep, wait, wake, fx, confetti, soundButton, stars as starRow, endPanel, playSound, hush, soundLength, options, countPlay } from '../common.js';
import { onIds } from '../options.js';
import { symbol, beats } from '../memory/symbols.js';
import { LEVELS, round, stars as starsFor } from './questions.js';

const app = document.getElementById('app');
const bar = document.getElementById('bar');
const store = keep('trivia', { level: 'easy', stars: {} });
const SPEAKER = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M8 25h11l15-12v38L19 39H8z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"><path class="w1" d="M42 24a11 11 0 0 1 0 16"/><path class="w2" d="M49 16a22 22 0 0 1 0 32"/></g></svg>';
const COLOR = { easy: 'var(--green)', medium: 'var(--orange)', hard: 'var(--pink)' };

let game = null;

const opt = await options('trivia');
const LEVELS_ON = Object.values(LEVELS).filter((L) => opt.levels[L.id]);

bar.append(soundButton());

function pic(markup, cls) {
  const s = el('span', { class: cls });
  s.innerHTML = markup; // fixed markup
  return s;
}
function show(...kids) {
  app.replaceChildren(...kids);
  scrollTo(0, 0);
}

/* ---- The start ---- */

function pick() {
  stop();
  bar.hidden = false;
  document.body.dataset.screen = 'pick';
  const got = store.get().stars;
  const cat = rigMookie();
  cat.el.classList.add('tv-cat');
  show(el('div', { class: 'tv-pick' },
    el('div', { class: 'tv-levels', style: `--n: ${LEVELS_ON.length}` }, LEVELS_ON.map((L) => el('button', { class: 'g-card tv-level', type: 'button', dataset: { level: L.id }, style: `--c: ${COLOR[L.id]}`, onclick: () => start(L.id) },
      el('span', { class: 'tv-qs', 'aria-hidden': 'true' }, Array.from({ length: opt.count[L.id] }, () => el('i', {}, '?'))),
      el('span', { class: 'tv-level-name' }, L.name),
      starRow(got[L.id] || 0)))),
    el('div', { class: 'tv-host' }, cat.el)));
  cat.mood('happy');
  setTimeout(() => cat.mood('idle'), 1200);
}

/* ---- Playing ---- */

function start(level) {
  wake();
  countPlay();
  stop();
  bar.hidden = true;
  document.body.dataset.screen = 'play';
  store.set((v) => { v.level = level; });
  const qs = round(level, Math.random, { types: onIds(opt.types), count: opt.count[level] });
  const g = { level, qs, queue: [...qs], right: 0, done: 0, over: false };
  game = g;
  g.dots = el('span', { class: 'tv-dots', 'aria-hidden': 'true' }, qs.map(() => el('i')));
  const hud = el('div', { class: 'tv-hud' },
    el('button', { class: 'g-round', type: 'button', 'aria-label': 'Back', onclick: pick }, '✕'),
    el('span', { class: 'grow' }),
    g.dots,
    el('span', { class: 'grow' }),
    soundButton());
  g.cat = rigMookie();
  g.cat.el.classList.add('tv-cat');
  g.ask = el('div', { class: 'tv-ask' });
  g.choices = el('div', { class: 'tv-choices' });
  show(el('div', { class: 'tv-play', style: `--c: ${COLOR[level]}` }, hud,
    el('div', { class: 'tv-main' },
      el('div', { class: 'tv-top' }, el('div', { class: 'tv-cat-box' }, g.cat.el), g.ask),
      g.choices)));
  next(g);
}

function stop() {
  if (!game) return;
  game.over = true;
  hush();
  game = null;
}

/* What a choice looks like. */
function face(q, c) {
  switch (q.layout) {
    case 'pics': return [pic(art(c.art), 'tv-pic'), el('span', { class: 'tv-name' }, c.label)];
    case 'symbols': return [pic(symbol(c.symbol), 'tv-pic tv-sym')];
    case 'rhythms': return [pic(beats(c.beats), 'tv-beats')];
    case 'pair': return [el('span', { class: 'tv-n' }, c.id), pic(SPEAKER, 'tv-ear')];
    case 'numbers': return [el('span', { class: 'tv-n' }, c.label)];
    default: return [el('span', { class: 'tv-label' }, c.label)];
  }
}
function label(q, c) {
  if (q.layout === 'pics' || q.layout === 'titles' || q.layout === 'words' || q.layout === 'numbers') return c.label;
  if (q.layout === 'symbols') return c.symbol;
  if (q.layout === 'rhythms') return c.beats.join(' ');
  return String(c.id);
}

async function next(g) {
  if (game !== g) return;
  const q = g.queue.shift();
  if (!q) { end(g); return; }
  g.q = q;
  g.locked = q.play === 'pair' || q.play === 'auto';
  g.cat.mood('idle');
  g.cat.look(0, 0.3);
  const ear = q.sound || q.play === 'pair' ? el('button', { class: 'g-round tv-again', type: 'button', 'aria-label': 'Listen again', onclick: () => listen(g, q) }, pic(SPEAKER, 'tv-ear')) : null;
  g.ask.replaceChildren(el('div', { class: 'tv-bubble' },
    q.pic ? el('span', { class: 'tv-ask-pic', 'aria-hidden': 'true' }, q.pic) : null,
    el('p', { class: 'tv-q' }, q.ask),
    ear));
  g.ask.classList.remove('in');
  void g.ask.offsetWidth;
  g.ask.classList.add('in');
  g.choices.className = `tv-choices ${q.layout} n${q.choices.length}`;
  g.choices.replaceChildren(...q.choices.map((c, k) => {
    c.el = el('button', { class: 'tv-choice', type: 'button', style: `--k: ${k}`, 'aria-label': label(q, c), onclick: () => answer(g, q, c) }, face(q, c));
    return c.el;
  }));
  g.choices.classList.toggle('wait', g.locked);
  await wait(350);
  if (game !== g || g.q !== q) return;
  if (q.play) await listen(g, q);
}

/* Plays the question's sound, or both sounds of a pair, one then the other, each lit as it plays. */
async function listen(g, q) {
  if (game !== g || g.q !== q || g.playing) return;
  g.playing = true;
  g.cat.mood('hunt');
  try {
    if (q.play === 'pair') {
      for (const c of q.choices) {
        if (game !== g || g.q !== q || q.answered) return;
        c.el.classList.add('playing');
        await playSound(c.sound);
        await wait(soundLength(c.sound) * 1000 + 350);
        c.el.classList.remove('playing');
      }
    } else if (q.sound) {
      await playSound(q.sound);
      await wait(Math.min(5000, soundLength(q.sound) * 1000 + 250));
    }
  } finally {
    g.playing = false;
    if (game === g && g.q === q && !q.answered) {
      g.cat.mood('idle');
      g.locked = false;
      g.choices.classList.remove('wait');
    }
  }
}

async function answer(g, q, c) {
  if (game !== g || g.q !== q || q.answered || g.locked) return;
  wake();
  q.answered = true;
  hush();
  for (const x of q.choices) x.el.classList.remove('playing');
  const first = !q.missed;
  const ok = c.id === q.answer;
  const right = q.choices.find((x) => x.id === q.answer);
  if (ok) {
    c.el.classList.add('right');
    if (first) g.right++;
    g.done++;
    const dot = g.dots.children[g.qs.indexOf(q)];
    dot?.classList.add(first ? 'on' : 'late');
    fx('good');
    g.cat.mood('happy');
    g.cat.hop(0.8);
    const r = c.el.getBoundingClientRect();
    confetti(16, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
    await wait(1200);
  } else {
    c.el.classList.add('wrong');
    right.el.classList.add('show');
    q.missed = true;
    g.dots.children[g.qs.indexOf(q)]?.classList.add('miss');
    fx('oops');
    g.cat.mood('shock');
    // By ear: hear the right one again.
    await wait(500);
    if (game !== g) return;
    g.cat.mood('idle');
    if (q.play === 'pair') {
      right.el.classList.add('playing');
      await playSound(right.sound);
      await wait(soundLength(right.sound) * 1000 + 300);
      right.el.classList.remove('playing');
    } else {
      await wait(1100);
    }
    // It comes back at the end.
    q.answered = false;
    g.queue.push(q);
  }
  if (game !== g) return;
  next(g);
}

/* ---- The end ---- */

function end(g) {
  document.body.dataset.screen = 'end';
  g.over = true;
  const n = starsFor(g.right, g.qs.length);
  const before = store.get().stars[g.level] || 0;
  if (n > before) store.set((v) => { v.stars[g.level] = n; });
  g.cat.mood(n === 3 ? 'star' : 'happy');
  fx('tada');
  confetti(n === 3 ? 80 : 40);
  endPanel(app, [
    starRow(n, true),
    el('div', { class: 'g-final' },
      el('span', { class: 'g-final-n tv-final', 'aria-label': `${g.right} of ${g.qs.length} right the first time` }, `${g.right}`, el('small', {}, `/${g.qs.length}`)),
      n > before && n === 3 ? el('span', { class: 'g-final-best', 'aria-label': 'New best' }, '👑') : null),
  ], [
    ['🔁', 'Again', 'var(--green)', () => start(g.level)],
    ['❓', 'Menu', 'var(--purple)', pick],
  ]);
}

pick();
