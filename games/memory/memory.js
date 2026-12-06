/* Music Memory: cards face down, find the pairs. Three decks (decks.js): Instruments (a picture
   and its name), Listen (every card looks the same: match them by ear) and Music Words (a symbol
   and its word). Every card plays its sound as it turns over. Easy, Medium and Hard have 3, 6
   and 10 pairs. The score is the turns taken (two cards a turn): stars for few, the best kept
   on this device, and a good one can go on that deck and size's leaderboard (board.js).
   Mookie watches each card and cheers each pair.
   Nothing about the player is kept or sent, except the initials and icon they give a leaderboard. */

import { rigMookie } from '/musician-maker/rig.js';
import { art } from '/museum/art.js';
import { el, keep, wait, wake, instrument, note, now, fx, confetti, soundButton, shuffle, stars as starRow, endPanel } from '../common.js';
import * as board from '../board.js';
import { DECKS, SIZES, INSTRUMENTS, WORDS, draw, length, stars as starsFor } from './decks.js';
import { symbol } from './symbols.js';

const FLIP = 380;          // ms a card takes to turn over (memory.css)
const app = document.getElementById('app');
const bar = document.getElementById('bar');
const store = keep('memory', { deck: 'instruments', size: 'easy', best: {}, stars: {} });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let game = null;           // the game being played

const SPEAKER = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M8 25h11l15-12v38L19 39H8z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"><path class="w1" d="M42 24a11 11 0 0 1 0 16"/><path class="w2" d="M49 16a22 22 0 0 1 0 32"/></g></svg>';
const TURNS = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="3" y="7" width="15" height="20" rx="3" transform="rotate(-12 10 17)" fill="currentColor" opacity=".45"/><rect x="13" y="5" width="15" height="20" rx="3" transform="rotate(10 20 15)" fill="currentColor"/></svg>';

const trophy = el('button', { class: 'g-round', type: 'button', 'aria-label': 'Leaderboard', onclick: () => leaderboard() }, '🏆');
bar.append(trophy, soundButton());

/* ---- Sound ---- */

/** The instruments a sound needs, loaded. */
function load(sound) {
  return Promise.all(sound.map((p) => {
    const ms = p.n.map((x) => x[1]).filter((m) => m > 0);
    return instrument(p.i, ms.length ? { lo: Math.min(...ms), hi: Math.max(...ms) } : undefined);
  }));
}

let hush = () => {};
/** Plays a card's sound, stopping the one before. */
async function play(sound) {
  hush();
  let off = false;
  const stops = [];
  hush = () => { off = true; for (const s of stops) s?.(); };
  const insts = await load(sound);
  if (off) return;
  const t0 = now() + 0.02;
  sound.forEach((p, k) => {
    for (const [t, m, dur, vol, rate] of p.n) stops.push(note(insts[k], m, { t: t0 + t, dur: dur ?? 4, vol, rate }));
  });
}

/* ---- Cards ---- */

/** Fixed markup (a drawing) in a span. */
function pic(markup, cls = 'mm-pic') {
  const s = el('span', { class: cls });
  s.innerHTML = markup; // fixed markup
  return s;
}
const drawing = (deck, pair) => (deck.id === 'words' ? symbol(pair.id) : art(pair.id));

/* A word sized to fit its card: the longer its longest word, the smaller. */
function word(text) {
  const longest = Math.max(...text.split(' ').map((w) => w.length));
  return el('span', { class: 'mm-word', style: `--fs: ${Math.min(0.25, 1.35 / longest).toFixed(3)}` }, text);
}

/* What a card shows face up. Listen: a speaker, then the picture once found. A word card shows
   its pair's picture above the word once found. */
function face(deck, pair, side) {
  if (deck.id === 'listen') return el('span', { class: 'mm-face' }, pic(SPEAKER, 'mm-ear'), pic(art(pair.id), 'mm-pic mm-reveal'));
  if (side === 0) return el('span', { class: 'mm-face' }, pic(drawing(deck, pair)));
  return el('span', { class: 'mm-face word' }, pic(drawing(deck, pair), 'mm-pic mm-reveal'), word(pair.name));
}

function card(g, c, k) {
  c.el = el('button', { class: 'mm-card', type: 'button', style: `--k: ${k}`, 'aria-label': String(k + 1), onclick: () => tap(g, c) },
    el('span', { class: 'mm-flip' }, el('span', { class: 'mm-back', 'aria-hidden': 'true' }), face(g.deck, c.pair, c.side)));
  c.k = k;
  return c.el;
}

/* ---- Screens ---- */

function show(...kids) {
  app.replaceChildren(...kids);
  scrollTo(0, 0);
}

/* Two little cards, how each deck looks. */
function preview(deck) {
  const [a, b] = deck.id === 'instruments' ? [pic(art('violin')), word('Violin')]
    : deck.id === 'listen' ? [pic(SPEAKER, 'mm-ear'), pic(SPEAKER, 'mm-ear')]
      : [pic(symbol('forte')), word('forte')];
  return el('span', { class: 'mm-preview', 'aria-hidden': 'true' }, el('span', { class: 'mm-mini-card' }, a), el('span', { class: 'mm-mini-card word' }, b));
}

/* A taste of each deck, as it's picked. */
const TASTE = { instruments: INSTRUMENTS[4], listen: INSTRUMENTS[6], words: WORDS[5] };

/** The start: the three decks, and a button for each size. */
function pick() {
  game = null;
  hush();
  bar.hidden = false;
  document.body.dataset.screen = 'pick';
  let deck = DECKS[store.get().deck] || DECKS.instruments;
  const decks = Object.values(DECKS).map((d) => el('button', { class: 'g-card mm-deck', type: 'button', role: 'radio', dataset: { deck: d.id },
    style: `--d: ${d.color}`, 'aria-checked': String(d === deck), onclick: () => choose(d) },
  preview(d), el('span', { class: 'mm-deck-name' }, d.name)));
  const sizes = Object.entries(SIZES).map(([id, s]) => el('button', { class: 'g-card mm-size', type: 'button', dataset: { size: id }, onclick: () => start(deck.id, id) },
    el('span', { class: `mm-dots n${s.pairs}`, 'aria-hidden': 'true' }, Array.from({ length: s.pairs * 2 }, () => el('i'))),
    el('span', { class: 'mm-size-name' }, s.name),
    el('span', { class: 'mm-size-stars' })));
  const row = el('div', { class: 'mm-sizes' }, sizes);
  const cat = rigMookie();
  cat.el.classList.add('mm-cat');
  const paint = () => {
    const got = store.get().stars;
    row.style.setProperty('--c', deck.color);
    for (const b of sizes) b.querySelector('.mm-size-stars').replaceChildren(starRow(got[`${deck.id}-${b.dataset.size}`] || 0));
  };
  function choose(d) {
    wake();
    deck = d;
    store.set((v) => { v.deck = d.id; });
    for (const b of decks) b.setAttribute('aria-checked', String(b.dataset.deck === d.id));
    paint();
    play(TASTE[d.id].sound);
    // Mookie looks, and likes it.
    const r = decks.find((b) => b.dataset.deck === d.id).getBoundingClientRect();
    const m = cat.svg.getBoundingClientRect();
    if (m.width) cat.look(clamp((r.left + r.width / 2 - (m.left + m.width / 2)) / m.width, -1.2, 1.2), -0.6);
    cat.mood('happy');
    cat.hop(0.7);
    clearTimeout(cat.calm);
    cat.calm = setTimeout(() => { cat.mood('idle'); cat.look(0, 0); }, 1100);
  }
  paint();
  show(el('div', { class: 'mm-pick' },
    el('div', { class: 'mm-decks', role: 'radiogroup', 'aria-label': 'Deck' }, decks),
    row,
    el('div', { class: 'mm-host' }, cat.el)));
}

/** The leaderboards for the deck picked, one for each size. */
function leaderboard() {
  const { deck, size } = store.get();
  const d = DECKS[deck] || DECKS.instruments;
  const ids = Object.keys(SIZES);
  board.overlay(d.name, ids.map((id) => ({ id: `memory-${d.id}-${id}`, name: SIZES[id].name })), Math.max(0, ids.indexOf(size)));
}

/* ---- Playing ---- */

function start(deckId, size) {
  wake();
  hush();
  bar.hidden = true;
  document.body.dataset.screen = 'play';
  store.set((v) => { v.size = size; });
  const deck = DECKS[deckId];
  const pairs = draw(deckId, size);
  const g = { deck, size, pairs, turns: 0, found: 0, streak: 0, up: [], over: false, timer: 0 };
  g.cards = shuffle(pairs.flatMap((pair) => [{ pair, side: 0 }, { pair, side: 1 }]));
  game = g;
  for (const p of pairs) load(p.sound);
  g.cat = rigMookie();
  g.cat.el.classList.add('mm-cat');
  g.ui = {
    turns: el('span', { class: 'mm-turns-n' }, '0'),
    pairs: el('span', { class: `mm-pairs n${pairs.length}`, 'aria-label': `0 / ${pairs.length}` }, pairs.map(() => el('i'))),
  };
  g.grid = el('div', { class: 'mm-grid' }, g.cards.map((c, k) => card(g, c, k)));
  g.table = el('div', { class: 'mm-table' }, g.grid);
  show(el('div', { class: `mm-play deck-${deck.id}`, style: `--c: ${deck.color}` },
    el('div', { class: 'mm-hud' },
      el('button', { class: 'g-round', type: 'button', 'aria-label': 'Stop', onclick: () => quit(g) }, '✕'),
      el('span', { class: 'mm-turns', 'aria-label': 'Turns' }, pic(TURNS, 'mm-turns-icon'), g.ui.turns),
      el('span', { class: 'grow' }),
      g.ui.pairs,
      soundButton()),
    el('div', { class: 'mm-main' },
      el('div', { class: 'mm-cat-box' }, g.cat.el),
      g.table)));
  g.fit = new ResizeObserver(() => fit(g));
  g.fit.observe(g.table);
  fit(g);
}

/* The biggest cards that fit the table, in full rows. */
function fit(g) {
  const n = g.cards.length;
  const W = g.table.clientWidth - 24;
  const H = g.table.clientHeight - 24;
  if (W <= 0 || H <= 0) return;
  const gap = Math.round(clamp(Math.min(W, H) / 50, 6, 14));
  let best = null;
  for (let cols = 1; cols <= n; cols++) {
    if (n % cols) continue;
    const rows = n / cols;
    const cw = (W - gap * (cols - 1)) / cols;
    const ch = (H - gap * (rows - 1)) / rows;
    // Square, or up to a quarter taller where there's room.
    const w = Math.min(cw, ch, 220);
    if (!best || w > best.w) best = { cols, w, h: Math.min(ch, w * 1.25) };
  }
  g.grid.style.setProperty('--cols', best.cols);
  g.grid.style.setProperty('--w', `${Math.floor(best.w)}px`);
  g.grid.style.setProperty('--h', `${Math.floor(best.h)}px`);
  g.grid.style.setProperty('--gap', `${gap}px`);
}

function quit(g) {
  g.over = true;
  clearTimeout(g.timer);
  g.fit?.disconnect();
  pick();
}

function tap(g, c) {
  if (g !== game || g.over) return;
  wake();
  // A card already up plays again.
  if (c.found || g.up.includes(c)) { sing(c); return; }
  // Two that didn't match go back down at once.
  if (g.up.length === 2) back(g);
  turn(g, c, true);
  g.up.push(c);
  sing(c);
  lookAt(g, c);
  if (g.up.length === 1) {
    g.cat.mood('hunt');
    return;
  }
  g.turns++;
  g.ui.turns.textContent = String(g.turns);
  pop(g.ui.turns.parentElement);
  const [a, b] = g.up;
  if (a.pair === b.pair) {
    g.up = [];
    matched(g, a, b);
    return;
  }
  g.streak = 0;
  // Long enough to hear the second card.
  g.timer = setTimeout(() => { if (game === g && !g.over) back(g); }, clamp(length(b.pair.sound) * 1000 + 400, 1300, 2400));
}

/* Turns a card over, up or down. */
function turn(g, c, up) {
  c.el.classList.toggle('up', up);
  c.el.setAttribute('aria-label', up ? c.pair.name : String(c.k + 1));
  // Which pair, for anyone watching the page (the tests do), only while it can be seen.
  if (up) c.el.dataset.pair = c.pair.id;
  else delete c.el.dataset.pair;
}

function back(g) {
  clearTimeout(g.timer);
  for (const c of g.up) turn(g, c, false);
  g.up = [];
  g.cat.mood('idle');
  g.cat.look(0, 0);
}

/* A card's sound, and it wiggles while it plays. */
function sing(c) {
  play(c.pair.sound);
  c.el.classList.remove('sing');
  void c.el.offsetWidth;
  c.el.classList.add('sing');
  clearTimeout(c.singing);
  c.singing = setTimeout(() => c.el.classList.remove('sing'), Math.max(500, length(c.pair.sound) * 1000));
}

function pop(node) {
  node.classList.remove('pop');
  void node.offsetWidth;
  node.classList.add('pop');
}

/* Mookie looks at a card. */
function lookAt(g, c) {
  const a = c.el.getBoundingClientRect();
  const m = g.cat.svg.getBoundingClientRect();
  if (!m.width) return;
  g.cat.look(clamp((a.left + a.width / 2 - (m.left + m.width / 2)) / (m.width * 1.5), -1.2, 1.2),
    clamp((a.top + a.height / 2 - (m.top + m.height * 0.3)) / (m.height * 1.5), -1, 1));
}

async function matched(g, a, b) {
  g.found++;
  g.streak++;
  const last = g.found === g.pairs.length;
  if (last) g.over = true;
  await wait(FLIP);
  if (game !== g) return;
  for (const c of [a, b]) {
    c.found = true;
    c.el.classList.add('found');
    c.el.setAttribute('aria-label', c.pair.name);
    const r = c.el.getBoundingClientRect();
    confetti(12, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
  }
  g.ui.pairs.children[g.found - 1]?.classList.add('on');
  g.ui.pairs.setAttribute('aria-label', `${g.found} / ${g.pairs.length}`);
  const big = g.streak >= 3;
  fx(big ? 'good' : 'match');
  g.cat.mood(big ? 'star' : 'happy');
  g.cat.hop(big ? 1.2 : 0.8);
  if (last) { finish(g); return; }
  await wait(900);
  if (game === g && !g.up.length) g.cat.mood('idle');
}

/* Every pair found: Mookie dances, the cards cheer, then the end. */
async function finish(g) {
  await wait(700);
  if (game !== g) return;
  g.cat.mood('dance');
  g.cat.look(0, 0);
  g.grid.classList.add('cheer');
  fx('tada');
  confetti(70);
  // Three stars: shades on.
  const cool = starsFor(g.size, g.turns) === 3;
  for (let k = 0; k < 6; k++) {
    g.cat.beat(k % 2 === 0, 0.36, cool ? 4 : 1);
    await wait(360);
    if (game !== g) return;
  }
  g.cat.mood('star');
  end(g);
}

/* ---- The end ---- */

function end(g) {
  document.body.dataset.screen = 'end';
  g.fit?.disconnect();
  const key = `${g.deck.id}-${g.size}`;
  const n = starsFor(g.size, g.turns);
  const before = store.get().best[key];
  const best = before == null || g.turns < before;
  store.set((v) => {
    if (best) v.best[key] = g.turns;
    v.stars[key] = Math.max(v.stars[key] || 0, n);
  });
  const panel = endPanel(app, [
    starRow(n, true),
    el('div', { class: 'g-final' },
      pic(TURNS, 'mm-final-icon'),
      el('span', { class: 'g-final-n', 'aria-label': `${g.turns} turns` }, String(g.turns)),
      best ? el('span', { class: 'g-final-best', 'aria-label': 'New best' }, '👑') : null),
  ], [
    ['🔁', 'Again', 'var(--green)', () => start(g.deck.id, g.size)],
    ['🃏', 'Menu', g.deck.color, pick],
  ]);
  panel.style.setProperty('--c', g.deck.color);
  const spot = el('div', { class: 'g-end-board' });
  panel.insertBefore(spot, panel.querySelector('.g-end-buttons'));
  board.finish(spot, `memory-${g.deck.id}-${g.size}`, g.turns);
}

pick();
