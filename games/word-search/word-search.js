/* Word Search: find the words in the letters. Three kinds of words (words.js): Instruments,
   Music Words and Songs (a word from each song's title). Easy is 6 by 6 with four words, Medium
   8 by 8 with six, both across and down; Hard is 10 by 10 with eight, the diagonals too. Each
   word found plays its sound (an instrument, what a music word means, a song's first notes).
   The score is the time taken: stars for quick, the best kept on this device, and a good one can
   go on that kind and size's leaderboard (board.js). Kyle's options (options.js) say which kinds
   and sizes there are, which sizes have words on the diagonals, and whether there are leaderboards.
   Nothing about the player is kept or sent, except the initials and icon they give a leaderboard. */

import { rigMookie } from '/musician-maker/rig.js';
import { art } from '/museum/art.js';
import { el, keep, wait, wake, fx, confetti, soundButton, stars as starRow, endPanel, playSound, hush, options, countPlay } from '../common.js';
import * as board from '../board.js';
import { KINDS, wordsOf } from '../words.js';
import { symbol } from '../memory/symbols.js';
import { SIZES, makeGrid, wordsFor, snap, between } from './grid.js';

const app = document.getElementById('app');
const bar = document.getElementById('bar');
const store = keep('word-search', { kind: 'instrument', size: 'easy', best: {}, stars: {} });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const NS = 'http://www.w3.org/2000/svg';
const COLORS = ['#EC7F1A', '#0E9384', '#D2468C', '#6B4FA8', '#5E9E2E', '#2F7FC1', '#DC3B30', '#C99600'];
const CLOCK = '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="17" r="12" fill="none" stroke="currentColor" stroke-width="3.5"/><path d="M16 10v7l5 3" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 3h8" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/></svg>';

let game = null;

const opt = await options('word-search');
const KINDS_ON = Object.values(KINDS).filter((k) => opt.kinds[k.id]);
const SIZES_ON = Object.values(SIZES).filter((s) => opt.sizes[s.id]);
const kindNow = () => KINDS_ON.find((k) => k.id === store.get().kind) || KINDS_ON[0];

if (opt.board) bar.append(el('button', { class: 'g-round', type: 'button', 'aria-label': 'Leaderboard', onclick: () => leaderboard() }, '🏆'));
bar.append(soundButton());

/** Fixed markup (a drawing) in a span. */
function pic(markup, cls) {
  const s = el('span', { class: cls });
  s.innerHTML = markup; // fixed markup
  return s;
}
/** A word's picture: the museum's drawing, a music symbol, or its emoji. */
function picture(x) {
  if (x.art) return pic(art(x.art), 'ws-pic');
  if (x.symbol) return pic(symbol(x.symbol), 'ws-pic ws-sym');
  return el('span', { class: 'ws-pic ws-emoji' }, x.pic);
}
const time = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const starsFor = (size, secs) => {
  const each = secs / SIZES[size].words;
  return each <= 15 ? 3 : each <= 30 ? 2 : 1;
};

function show(...kids) {
  app.replaceChildren(...kids);
  scrollTo(0, 0);
}

/* ---- The start ---- */

/* A little word search on each kind's card. */
const PREVIEW = {
  instrument: { rows: ['TOBE', 'HARP', 'LUSN'], x: { art: 'harp' } },
  term: { rows: ['KEZA', 'LOUD', 'WITF'], x: { pic: '📢' } },
  song: { rows: ['SGMI', 'BOAT', 'YERU'], x: { pic: '🚣' } },
};
function preview(kind) {
  const p = PREVIEW[kind];
  return el('span', { class: 'ws-preview', 'aria-hidden': 'true' },
    el('span', { class: 'ws-mini' }, p.rows.flatMap((row, r) => [...row].map((L) => el('i', { class: r === 1 ? 'on' : '' }, L)))),
    el('span', { class: 'ws-mini-pic' }, picture(p.x)));
}

/* Each size's grid, n by n. */
function gridIcon(n) {
  const lines = Array.from({ length: n - 1 }, (_, k) => `M${k + 1} 0V${n}M0 ${k + 1}H${n}`).join('');
  return pic(`<svg viewBox="0 0 ${n} ${n}" aria-hidden="true"><path d="${lines}" stroke="currentColor" stroke-width="${(n * 0.027).toFixed(3)}" opacity=".5"/></svg>`, 'ws-size-grid');
}

/* A taste of each kind as it's picked. */
const TASTE = { instrument: 'HARP', term: 'LOUD', song: 'BOAT' };

function pick() {
  game = null;
  hush();
  bar.hidden = false;
  document.body.dataset.screen = 'pick';
  let kind = kindNow();
  const kinds = KINDS_ON.map((k) => el('button', { class: 'g-card ws-kind', type: 'button', role: 'radio', dataset: { kind: k.id },
    style: `--d: ${k.color}`, 'aria-checked': String(k === kind), onclick: () => choose(k) },
  preview(k.id), el('span', { class: 'ws-kind-name' }, k.name)));
  const sizes = SIZES_ON.map((s) => el('button', { class: 'g-card ws-size', type: 'button', dataset: { size: s.id }, onclick: () => start(kind.id, s.id) },
    gridIcon(s.n),
    el('span', { class: 'ws-size-name' }, s.name),
    el('span', { class: 'ws-size-stars' })));
  const row = el('div', { class: 'ws-sizes', style: `--n: ${sizes.length}` }, sizes);
  const cat = rigMookie();
  cat.el.classList.add('ws-cat');
  const paint = () => {
    const got = store.get().stars;
    row.style.setProperty('--c', kind.color);
    for (const b of sizes) b.querySelector('.ws-size-stars').replaceChildren(starRow(got[`${kind.id}-${b.dataset.size}`] || 0));
  };
  function choose(k) {
    wake();
    kind = k;
    store.set((v) => { v.kind = k.id; });
    for (const b of kinds) b.setAttribute('aria-checked', String(b.dataset.kind === k.id));
    paint();
    const taste = wordsOf(k.id).find((x) => x.w === TASTE[k.id]);
    if (taste?.sound) playSound(taste.sound);
    const r = kinds.find((b) => b.dataset.kind === k.id).getBoundingClientRect();
    const m = cat.svg.getBoundingClientRect();
    if (m.width) cat.look(clamp((r.left + r.width / 2 - (m.left + m.width / 2)) / m.width, -1.2, 1.2), -0.6);
    cat.mood('happy');
    cat.hop(0.7);
    clearTimeout(cat.calm);
    cat.calm = setTimeout(() => { cat.mood('idle'); cat.look(0, 0); }, 1100);
  }
  paint();
  show(el('div', { class: 'ws-pick' },
    el('div', { class: 'ws-kinds', role: 'radiogroup', 'aria-label': 'Words', style: `--n: ${kinds.length}` }, kinds),
    row,
    el('div', { class: 'ws-host' }, cat.el)));
}

function leaderboard() {
  const k = kindNow();
  const ids = SIZES_ON.map((s) => s.id);
  board.overlay(`${k.name}`, ids.map((id) => ({ id: `word-search-${k.id}-${id}`, name: SIZES[id].name })), Math.max(0, ids.indexOf(store.get().size)));
}

/* ---- Playing ---- */

function start(kindId, size) {
  wake();
  countPlay();
  hush();
  bar.hidden = true;
  document.body.dataset.screen = 'play';
  store.set((v) => { v.size = size; v.kind = kindId; });
  const kind = KINDS[kindId];
  const S = { ...SIZES[size], diagonal: !!opt.diagonal[size] };
  let words;
  let made;
  do {
    words = wordsFor(kindId, size).map((x) => ({ ...x }));
    made = makeGrid(words.map((x) => x.w), size, Math.random, S.diagonal);
  } while (!made);
  const g = { kind, size, S, words, grid: made.grid, found: 0, over: false, secs: 0, from: null, at: null, pending: null };
  game = g;

  // The top: back, the clock, the words found, sound.
  g.clock = el('span', { class: 'ws-clock-n' }, '0:00');
  g.dots = el('span', { class: 'ws-dots', 'aria-hidden': 'true' }, words.map(() => el('i')));
  const hud = el('div', { class: 'ws-hud' },
    el('button', { class: 'g-round', type: 'button', 'aria-label': 'Back', onclick: () => { stop(g); pick(); } }, '✕'),
    el('span', { class: 'ws-clock' }, pic(CLOCK, 'ws-clock-icon'), g.clock),
    el('span', { class: 'grow' }),
    g.dots,
    soundButton());

  // The letters, and the marks under them.
  g.svg = document.createElementNS(NS, 'svg');
  g.svg.setAttribute('viewBox', `0 0 ${S.n} ${S.n}`);
  g.svg.setAttribute('class', 'ws-marks');
  g.svg.setAttribute('aria-hidden', 'true');
  g.sel = document.createElementNS(NS, 'line');
  g.sel.setAttribute('class', 'ws-sel');
  g.svg.append(g.sel);
  g.cells = [];
  const letters = el('div', { class: 'ws-letters', role: 'grid', 'aria-label': 'Letters' },
    made.grid.map((row, r) => el('div', { role: 'row', class: 'ws-row' }, row.map((L, c) => {
      const cell = el('span', { class: 'ws-cell', role: 'gridcell', dataset: { r, c } }, L);
      g.cells[r * S.n + c] = cell;
      return cell;
    }))));
  g.board = el('div', { class: 'ws-board', style: `--n: ${S.n}` }, g.svg, letters);
  g.board.addEventListener('pointerdown', (e) => down(g, e));
  g.board.addEventListener('pointermove', (e) => move(g, e));
  g.board.addEventListener('pointerup', (e) => up(g, e));
  g.board.addEventListener('pointercancel', () => clearSel(g));
  const area = el('div', { class: 'ws-area' }, g.board);

  // The words to find, each with its picture.
  g.list = el('ul', { class: 'ws-list' }, words.map((x, k) => {
    x.li = el('li', { class: 'ws-word', style: `--w: ${COLORS[k % COLORS.length]}` },
      el('button', { type: 'button', 'aria-label': x.w, onclick: () => { if (x.found) say(x); } },
        picture(x),
        el('span', { class: 'ws-text' },
          el('span', { class: 'ws-letters-of' }, x.w),
          x.song ? el('span', { class: 'ws-title' }, x.song) : null)));
    return x.li;
  }));
  g.cat = rigMookie();
  g.cat.el.classList.add('ws-cat');
  const side = el('div', { class: 'ws-side' }, g.list, el('div', { class: 'ws-cat-box' }, g.cat.el));

  show(el('div', { class: 'ws-play', style: `--c: ${kind.color}` }, hud, el('div', { class: 'ws-main' }, area, side)));

  // The grid as big as fits.
  g.fit = new ResizeObserver(() => {
    const side = Math.floor(Math.min(area.clientWidth, area.clientHeight) - 8);
    g.board.style.width = g.board.style.height = `${Math.max(160, side)}px`;
    g.board.style.setProperty('--cs', `${Math.max(160, side) / S.n}px`);
  });
  g.fit.observe(area);

  // The clock (it stops while the page is hidden).
  g.tick = setInterval(() => {
    if (document.hidden || g.over) return;
    g.secs++;
    g.clock.textContent = time(g.secs);
  }, 1000);
}

function stop(g) {
  g.over = true;
  clearInterval(g.tick);
  g.fit?.disconnect();
  hush();
}

/* ---- Picking out a word: drag from its first letter to its last, or tap both ---- */

function cellAt(g, e) {
  const r = g.board.getBoundingClientRect();
  const n = g.S.n;
  return { r: clamp(Math.floor(((e.clientY - r.top) / r.height) * n), 0, n - 1), c: clamp(Math.floor(((e.clientX - r.left) / r.width) * n), 0, n - 1) };
}

const same = (a, b) => a.r === b.r && a.c === b.c;

function down(g, e) {
  if (g.over || !e.isPrimary) return;
  e.preventDefault();
  wake();
  const cell = cellAt(g, e);
  g.board.setPointerCapture?.(e.pointerId);
  g.down = cell;
  // A letter already tapped: this one is the last letter (unless it turns into a drag).
  g.viaTap = !!g.pending && !same(g.pending, cell);
  g.from = g.viaTap ? g.pending : cell;
  g.at = snap(g.from, cell, g.S.n, g.S.diagonal);
  g.pending = null;
  drawSel(g);
}

function move(g, e) {
  if (!g.from || g.over) return;
  const cell = cellAt(g, e);
  if (g.viaTap && !same(cell, g.down)) {
    g.viaTap = false;
    g.from = g.down;
  }
  const at = snap(g.from, cell, g.S.n, g.S.diagonal);
  if (same(at, g.at)) return;
  g.at = at;
  drawSel(g);
}

function up(g, e) {
  if (!g.from || g.over) return;
  move(g, e);
  const { from, at } = g;
  g.from = null;
  if (same(from, at)) {
    // A tap: that's the first letter; the next tap is the last.
    g.pending = from;
    drawSel(g, from, from);
    return;
  }
  check(g, from, at);
}

function drawSel(g, a = g.from, b = g.at) {
  if (!a) { g.sel.removeAttribute('class'); return; }
  g.sel.setAttribute('class', 'ws-sel on');
  g.sel.setAttribute('x1', a.c + 0.5);
  g.sel.setAttribute('y1', a.r + 0.5);
  g.sel.setAttribute('x2', b.c + 0.5);
  g.sel.setAttribute('y2', b.r + 0.5);
}
function clearSel(g) {
  g.from = null;
  g.pending = null;
  g.sel.setAttribute('class', 'ws-sel');
}

function check(g, a, b) {
  const path = between(a, b);
  const s = path ? path.map(({ r, c }) => g.grid[r][c]).join('') : '';
  const x = g.words.find((w) => !w.found && (w.w === s || w.w === [...s].reverse().join('')));
  if (!x) {
    // Not a word: the line shakes and goes.
    g.sel.setAttribute('class', 'ws-sel on no');
    setTimeout(() => { if (!g.from && !g.pending) g.sel.setAttribute('class', 'ws-sel'); }, 380);
    return;
  }
  g.sel.setAttribute('class', 'ws-sel');
  found(g, x, path);
}

function found(g, x, path) {
  x.found = true;
  g.found++;
  const k = g.words.indexOf(x);
  const color = COLORS[k % COLORS.length];
  const a = path[0];
  const b = path[path.length - 1];
  const mark = document.createElementNS(NS, 'line');
  mark.setAttribute('class', 'ws-mark');
  for (const [name, v] of [['x1', a.c + 0.5], ['y1', a.r + 0.5], ['x2', b.c + 0.5], ['y2', b.r + 0.5]]) mark.setAttribute(name, v);
  mark.style.stroke = color;
  g.svg.insertBefore(mark, g.sel);
  path.forEach(({ r, c }, j) => {
    const cell = g.cells[r * g.S.n + c];
    cell.classList.remove('got');
    void cell.offsetWidth;
    cell.classList.add('got');
    cell.style.setProperty('--j', j);
  });
  x.li.classList.add('found');
  g.dots.children[g.found - 1]?.classList.add('on');
  say(x);
  // Confetti from the middle of the word, and Mookie cheers.
  const box = g.board.getBoundingClientRect();
  const mid = { x: box.left + ((a.c + b.c + 1) / 2 / g.S.n) * box.width, y: box.top + ((a.r + b.r + 1) / 2 / g.S.n) * box.height };
  confetti(18, mid);
  const m = g.cat.svg.getBoundingClientRect();
  if (m.width) g.cat.look(clamp((mid.x - (m.left + m.width / 2)) / (m.width * 1.5), -1.2, 1.2), clamp((mid.y - (m.top + m.height / 2)) / (m.height * 1.5), -1, 1));
  const last = g.found === g.words.length;
  g.cat.mood(last ? 'star' : 'happy');
  g.cat.hop(last ? 1.2 : 0.8);
  clearTimeout(g.calm);
  g.calm = setTimeout(() => { if (!g.over) { g.cat.mood('idle'); g.cat.look(0, 0); } }, 1300);
  if (last) finish(g);
}

/* A word's sound: the instrument, what the music word means, the song's first notes. */
function say(x) {
  if (x.sound?.length) playSound(x.sound);
  else fx('match');
}

async function finish(g) {
  g.over = true;
  clearInterval(g.tick);
  await wait(900);
  if (game !== g) return;
  g.cat.mood('dance');
  g.cat.look(0, 0);
  g.board.classList.add('cheer');
  fx('tada');
  confetti(70);
  const n = starsFor(g.size, g.secs);
  for (let k = 0; k < 6; k++) {
    g.cat.beat(k % 2 === 0, 0.36, n === 3 ? 4 : 1);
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
  const key = `${g.kind.id}-${g.size}`;
  const n = starsFor(g.size, g.secs);
  const before = store.get().best[key];
  const best = before == null || g.secs < before;
  store.set((v) => {
    if (best) v.best[key] = g.secs;
    v.stars[key] = Math.max(v.stars[key] || 0, n);
  });
  const panel = endPanel(app, [
    starRow(n, true),
    el('div', { class: 'g-final' },
      pic(CLOCK, 'ws-final-icon'),
      el('span', { class: 'g-final-n', 'aria-label': `${g.secs} seconds` }, time(g.secs)),
      best ? el('span', { class: 'g-final-best', 'aria-label': 'New best' }, '👑') : null),
  ], [
    ['🔁', 'Again', 'var(--green)', () => start(g.kind.id, g.size)],
    ['🔍', 'Menu', g.kind.color, pick],
  ]);
  panel.style.setProperty('--c', g.kind.color);
  if (!opt.board || opt.try) return;
  const spot = el('div', { class: 'g-end-board' });
  panel.insertBefore(spot, panel.querySelector('.g-end-buttons'));
  board.finish(spot, `word-search-${g.kind.id}-${g.size}`, Math.max(3, g.secs));
}

pick();
