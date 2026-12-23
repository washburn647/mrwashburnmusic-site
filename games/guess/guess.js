/* Guess the Word: a word's letters are hidden, and its clue shows what kind of word it is (a
   song, an instrument, a music word). Each right letter brings one more of the band into the
   groove (one of Kyle's Groove Lab grooves, groove.js), each wrong one knocks one out, and six
   wrong letters stop the music. A word solved plays the whole groove, and the next word comes.
   The score is the words solved in a row, until six wrong letters or the player taps Finish (🏁,
   there once a word is solved): the best kept on this device, and a good one can go on that
   level's leaderboard (board.js). Easy's words are the K–2 ones, with a picture; Medium's
   and Hard's are longer, and Hard gives less away (an instrument only by its sound).
   Kyle's options (options.js) say which levels and kinds of word there are, how many wrong
   letters stop the music (six, to begin with), and whether there are leaderboards.
   Nothing about the player is kept or sent, except the initials and icon they give a leaderboard. */

import { rigMookie } from '/musician-maker/rig.js';
import { art } from '/museum/art.js';
import { el, keep, wait, wake, fx, confetti, soundButton, endPanel, playSound, hush, instrument, note, now, options, countPlay } from '../common.js';
import { onIds } from '../options.js';
import * as board from '../board.js';
import { KINDS, blankTitle } from '../words.js';
import { LEVELS, queue } from './levels.js';
import { symbol } from '../memory/symbols.js';
import { JOIN, grooves, instrumentsOf, beatNotes, check } from '../groove.js';

const app = document.getElementById('app');
const bar = document.getElementById('bar');
const store = keep('guess', { level: 'easy', best: {} });
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
/* Where each layer's seat is on the stage, in JOIN's order: drums at the back, then out to the sides. */
const SPOT = { drums: 2, bass: 1, horns: 3, band: 0, pulse: 4 };
const SPEAKER = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M8 25h11l15-12v38L19 39H8z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"><path d="M42 24a11 11 0 0 1 0 16"/><path d="M49 16a22 22 0 0 1 0 32"/></g></svg>';
const WORD_ICON = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="4" y="2" width="24" height="28" rx="6" fill="#FFF4CC"/><path d="M4 24h24v0a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6z" fill="#E0A800"/><path d="M10.5 20.5l5.5-14 5.5 14M12.5 15.5h7" fill="none" stroke="#2F4A3A" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

let game = null;

const opt = await options('guess');
const MISSES = opt.tries;
const LEVELS_ON = Object.values(LEVELS).filter((L) => opt.levels[L.id]);

if (opt.board) bar.append(el('button', { class: 'g-round', type: 'button', 'aria-label': 'Leaderboard', onclick: () => leaderboard() }, '🏆'));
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
  stopGame();
  bar.hidden = false;
  document.body.dataset.screen = 'pick';
  const best = store.get().best;
  const cat = rigMookie();
  cat.el.classList.add('gw-cat');
  show(el('div', { class: 'gw-pick' },
    el('div', { class: 'gw-levels', style: `--n: ${LEVELS_ON.length}` }, LEVELS_ON.map((L) => el('button', { class: 'g-card gw-level', type: 'button', dataset: { level: L.id }, onclick: () => start(L.id) },
      el('span', { class: 'gw-sample', 'aria-hidden': 'true' }, [...L.sample].map((ch) => el('i', { class: ch === '_' ? 'blank' : '' }, ch === '_' ? '' : ch))),
      el('span', { class: 'gw-level-name' }, L.name),
      el('span', { class: 'gw-level-best' }, best[L.id] ? [el('span', { 'aria-hidden': 'true' }, '👑 '), String(best[L.id])] : '')))),
    el('div', { class: 'gw-host' }, cat.el)));
  cat.mood('happy');
  setTimeout(() => cat.mood('idle'), 1200);
}

function leaderboard() {
  const ids = LEVELS_ON.map((L) => L.id);
  board.overlay('Guess the Word', ids.map((id) => ({ id: `guess-${id}`, name: LEVELS[id].name })), Math.max(0, ids.indexOf(store.get().level)));
}

/* ---- The band ---- */

/* A groove playing round and round; its first `on` layers sound (JOIN's order). */
function band(g, groove) {
  const spb = 60 / 104;
  const insts = {};
  const ready = Promise.all(Object.entries(instrumentsOf(groove)).map(async ([inst, { lo, hi }]) => {
    insts[inst] = await instrument(inst, hi >= lo ? { lo, hi } : undefined);
  }));
  let timer = 0;
  let next = 0;
  let k = 0;
  const p = {
    on: 0,
    ready,
    spb,
    start() {
      if (timer) return;
      next = now() + 0.1;
      timer = setInterval(tick, 25);
      tick();
    },
    stop() { clearInterval(timer); timer = 0; },
  };
  function tick() {
    while (next < now() + 0.15) {
      for (const x of beatNotes(groove, k, p.on, spb)) note(insts[x.inst], x.m ?? 0, { t: next + x.at, dur: x.dur, vol: x.vol });
      const beat = k;
      const at = next;
      setTimeout(() => { if (timer && game === g) onBeat(g, beat); }, Math.max(0, (at - now()) * 1000));
      k++;
      next += spb;
    }
  }
  return p;
}

/* Each beat: the players playing bounce, and Mookie dances as hard as the band is big. */
function onBeat(g, k) {
  const on = g.band.on;
  for (const name of JOIN.slice(0, on)) {
    const seat = g.seats[name];
    seat.classList.remove('bop');
    void seat.offsetWidth;
    seat.classList.add('bop');
  }
  if (on > 0 && !g.over) g.cat.beat(k % 2 === 0, g.band.spb, on);
}

/* ---- Playing ---- */

async function start(level) {
  wake();
  countPlay();
  stopGame();
  hush();
  bar.hidden = true;
  document.body.dataset.screen = 'play';
  store.set((v) => { v.level = level; });
  const g = { level, words: queue(level, Math.random, onIds(opt.kinds)), score: 0, over: false };
  game = g;
  g.grooves = await grooves().catch(() => []);
  if (game !== g) return;
  if (!g.grooves.length) g.grooves = check([]);

  g.scoreN = el('span', { class: 'gw-score-n' }, '0');
  g.finish = el('button', { class: 'g-round gw-finish', type: 'button', 'aria-label': 'Finish', hidden: true, onclick: () => finish(g) }, '🏁');
  g.lives = el('span', { class: 'gw-lives', 'aria-label': `${MISSES} tries` }, Array.from({ length: MISSES }, () => el('i', {}, '♪')));
  const hud = el('div', { class: 'gw-hud' },
    el('button', { class: 'g-round', type: 'button', 'aria-label': 'Back', onclick: pick }, '✕'),
    el('span', { class: 'gw-score' }, pic(WORD_ICON, 'gw-score-icon'), g.scoreN),
    g.finish,
    el('span', { class: 'grow' }),
    g.lives,
    soundButton());
  g.cat = rigMookie();
  g.cat.el.classList.add('gw-cat');
  g.stage = el('div', { class: 'gw-stage' }, el('span', { class: 'gw-floor' }), g.cat.el);
  g.clue = el('div', { class: 'gw-clue' });
  g.slots = el('div', { class: 'gw-slots' });
  g.keys = el('div', { class: 'gw-keys' }, LETTERS.map((L) => el('button', { type: 'button', class: 'gw-key', dataset: { key: L }, onclick: () => guess(g, L) }, L)));
  g.next = el('button', { class: 'g-btn gw-next', type: 'button', hidden: true, onclick: () => nextWord(g) }, el('span', { class: 'g-emoji', 'aria-hidden': 'true' }, '▶'));
  show(el('div', { class: 'gw-play' }, hud,
    el('div', { class: 'gw-main' },
      el('div', { class: 'gw-top' }, g.stage, g.clue),
      el('div', { class: 'gw-bottom' }, g.slots, el('div', { class: 'gw-keys-box' }, g.keys, g.next)))));
  nextWord(g);
}

function stopGame() {
  if (!game) return;
  game.over = true;
  game.band?.stop();
  clearTimeout(game.auto);
  game = null;
}

/* A groove for the next word, not the one just played if there's another. */
function pickGroove(g) {
  const others = g.grooves.filter((x) => x !== g.groove);
  return (others.length ? others : g.grooves)[Math.floor(Math.random() * (others.length || g.grooves.length))];
}

function nextWord(g) {
  if (game !== g || g.over) return;
  clearTimeout(g.auto);
  g.band?.stop();
  const x = g.words.shift();
  if (!x) { win(g); return; }
  g.word = x;
  g.got = new Set();
  g.misses = 0;
  g.solved = false;
  g.next.hidden = true;
  g.keys.classList.remove('away');
  for (const b of g.keys.children) { b.disabled = false; b.className = 'gw-key'; }
  for (const i of g.lives.children) i.className = '';
  g.lives.setAttribute('aria-label', `${MISSES} tries`);

  // The band for this word, all asleep.
  g.groove = pickGroove(g);
  for (const s of Object.values(g.seats || {})) s.remove();
  g.seats = {};
  for (const name of JOIN) {
    g.seats[name] = el('span', { class: 'gw-seat', dataset: { at: SPOT[name] } }, pic(art(g.groove?.seats[name] || 'drums'), 'gw-seat-pic'));
    g.stage.insertBefore(g.seats[name], g.cat.el);
  }
  g.band = g.groove ? band(g, g.groove) : { on: 0, spb: 0.58, start() {}, stop() {} };
  g.band.start();
  g.cat.mood('idle');
  g.cat.look(0, 0.4);

  clue(g, x);
  g.slots.replaceChildren(...[...x.w].map((L) => el('span', { class: 'gw-slot', dataset: { letter: L } })));
  g.slots.style.setProperty('--len', x.w.length);
  // An instrument on Medium and Hard: its sound is the clue.
  if (x.kind === 'instrument' && g.level !== 'easy') setTimeout(() => { if (game === g && g.word === x) playSound(x.sound); }, 450);
}

/* The clue: what kind of word, and (by level) its picture, its words, its sound. */
function clue(g, x) {
  const kind = KINDS[x.kind];
  const hard = g.level === 'hard';
  const parts = [el('span', { class: 'gw-kind', style: `--k: ${kind.color}` }, el('span', { 'aria-hidden': 'true' }, kind.icon), kind.one)];
  let picture = null;
  if (x.kind === 'instrument') picture = pic(art(x.art), 'gw-pic');
  else if (x.symbol) picture = pic(symbol(x.symbol), 'gw-pic gw-sym');
  else picture = el('span', { class: 'gw-pic gw-emoji', 'aria-hidden': 'true' }, x.pic);
  if (hard) picture.classList.add('hidden');
  let words = null;
  if (x.kind === 'song') {
    const [a, b] = blankTitle(x);
    words = el('p', { class: 'gw-words' }, a, el('span', { class: 'gw-blank', 'aria-label': 'blank' }), b);
  } else if (x.kind === 'term') {
    words = el('p', { class: 'gw-words' }, x.clue);
  }
  const ear = x.sound?.length ? el('button', { class: 'g-round gw-ear', type: 'button', 'aria-label': 'Listen', onclick: () => playSound(x.sound) }, pic(SPEAKER, 'gw-ear-icon')) : null;
  g.pic = picture;
  g.clue.replaceChildren(el('div', { class: 'gw-clue-card', style: `--k: ${kind.color}` }, picture, el('div', { class: 'gw-clue-text' }, parts, words), ear));
}

function guess(g, L) {
  if (game !== g || g.over || g.solved || g.got.has(L)) return;
  wake();
  g.got.add(L);
  const key = g.keys.querySelector(`[data-key="${L}"]`);
  key.disabled = true;
  const x = g.word;
  if (x.w.includes(L)) {
    key.classList.add('right');
    [...g.slots.children].forEach((s, k) => {
      if (x.w[k] !== L) return;
      s.textContent = L;
      s.style.setProperty('--d', `${k * 40}ms`);
      s.classList.add('on');
    });
    // One more player joins in.
    if (g.band.on < JOIN.length) {
      const seat = g.seats[JOIN[g.band.on]];
      seat.classList.remove('out');
      seat.classList.add('on', 'join');
      setTimeout(() => seat.classList.remove('join'), 600);
      g.band.on++;
    }
    g.cat.mood('happy');
    g.cat.hop(0.6);
    clearTimeout(g.calm);
    g.calm = setTimeout(() => { if (game === g && !g.solved && !g.over) g.cat.mood(g.band.on ? 'dance' : 'idle'); }, 700);
    if ([...x.w].every((ch) => g.got.has(ch))) solved(g);
    return;
  }
  // A wrong letter: one of the band is knocked out, and one try goes.
  key.classList.add('wrong');
  g.misses++;
  const life = g.lives.children[MISSES - g.misses];
  life?.classList.add('gone');
  g.lives.setAttribute('aria-label', `${MISSES - g.misses} tries`);
  if (g.band.on > 0) {
    g.band.on--;
    const seat = g.seats[JOIN[g.band.on]];
    seat.classList.remove('on');
    seat.classList.add('out');
  }
  fx('oops');
  g.cat.mood('shock');
  clearTimeout(g.calm);
  g.calm = setTimeout(() => { if (game === g && !g.over) g.cat.mood(g.band.on ? 'dance' : 'idle'); }, 700);
  if (g.misses >= MISSES) stopped(g);
}

/* Every letter found: the whole band plays, Mookie puts his shades on. */
async function solved(g) {
  g.solved = true;
  g.score++;
  g.scoreN.textContent = String(g.score);
  g.finish.hidden = false;
  g.scoreN.parentElement.classList.remove('pop');
  void g.scoreN.offsetWidth;
  g.scoreN.parentElement.classList.add('pop');
  for (const name of JOIN) { g.seats[name].classList.remove('out'); g.seats[name].classList.add('on'); }
  g.band.on = JOIN.length;
  g.pic.classList.remove('hidden');
  g.clue.querySelector('.gw-blank')?.replaceWith(el('span', { class: 'gw-filled' }, g.word.song.slice(...span(g.word))));
  g.slots.classList.add('cheer');
  g.keys.classList.add('away');
  g.cat.mood('dance');
  confetti(50);
  fx('good');
  await wait(900);
  if (game !== g) return;
  g.next.hidden = false;
  g.next.focus({ preventScroll: true });
  g.auto = setTimeout(() => nextWord(g), Math.max(4000, g.band.spb * 8 * 1000));
}
/* Where the word is in its song's title. */
const span = (x) => {
  const [a] = blankTitle(x);
  return [a.length, a.length + x.w.length];
};

/* Too many wrong letters: the music stops, and the word shows. */
async function stopped(g) {
  g.over = true;
  g.band.stop();
  for (const name of JOIN) { g.seats[name].classList.remove('on'); g.seats[name].classList.add('out'); }
  fx('sad');
  g.cat.mood('sad');
  g.keys.classList.add('away');
  [...g.slots.children].forEach((s, k) => {
    if (s.textContent) return;
    s.textContent = g.word.w[k];
    s.classList.add('missed');
  });
  g.pic.classList.remove('hidden');
  await wait(2400);
  if (game !== g) return;
  end(g);
}

/* The player stops here, with the words solved so far (the word on screen doesn't count). */
function finish(g) {
  if (game !== g || g.over) return;
  g.over = true;
  clearTimeout(g.auto);
  clearTimeout(g.calm);
  g.band.stop();
  g.keys.classList.add('away');
  g.next.hidden = true;
  end(g);
}

/* Every word solved: that's all of them! */
async function win(g) {
  g.over = true;
  g.band.stop();
  fx('tada');
  confetti(80);
  end(g);
}

/* ---- The end ---- */

function end(g) {
  document.body.dataset.screen = 'end';
  g.band.stop();
  const before = store.get().best[g.level] || 0;
  const best = g.score > before;
  if (best) store.set((v) => { v.best[g.level] = g.score; });
  g.cat.mood(best ? 'star' : 'sad');
  if (best && g.score > 0) { fx('tada'); confetti(70); }
  const panel = endPanel(app, [
    el('div', { class: 'g-final' },
      pic(WORD_ICON, 'gw-final-icon'),
      el('span', { class: 'g-final-n', 'aria-label': `${g.score} words` }, String(g.score)),
      best && g.score > 0 ? el('span', { class: 'g-final-best', 'aria-label': 'New best' }, '👑') : null),
  ], [
    ['🔁', 'Again', 'var(--green)', () => start(g.level)],
    ['🔤', 'Menu', 'var(--purple)', pick],
  ]);
  if (g.score > 0 && opt.board && !opt.try) {
    const spot = el('div', { class: 'g-end-board' });
    panel.insertBefore(spot, panel.querySelector('.g-end-buttons'));
    board.finish(spot, `guess-${g.level}`, g.score);
  }
}

/* ---- The computer's keyboard types letters ---- */

addEventListener('keydown', (e) => {
  if (!game || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (document.querySelector('.g-ask')) return;
  if (game.solved && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); nextWord(game); return; }
  const L = e.key.length === 1 ? e.key.toUpperCase() : '';
  if (!/^[A-Z]$/.test(L)) return;
  e.preventDefault();
  guess(game, L);
});

pick();
