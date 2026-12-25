/* High Scores (/games/high-scores/): the top score on every game's boards (../scores.js), for today
   or all time, read all at once from /api/scores/all (scoresApi in worker/index.js). A game's boards
   are its levels, a row for each kind when it has several ("Drums, Easy" is the Easy of the Drums
   row); a tap on one opens its whole list. A game whose boards are off isn't here. */

import { el } from '../common.js';
import { BOARDS, scoreText } from '../scores.js';
import { overlay, player } from '../board.js';

const app = document.getElementById('app');
const COLORS = { 'copy-cat': 'var(--purple)', memory: 'var(--teal)', 'word-search': 'var(--orange)', guess: 'var(--pink)', 'cat-on-a-wire': 'var(--blue)', 'fish-finder': '#1592A8' };
/* What to call a row whose boards are only a level, in a game with other rows. */
const PLAIN = { 'copy-cat': 'Keyboard', 'cat-on-a-wire': 'Grand Staff' };

/* Every game with boards: { id, name, rows: [{ name, boards: [{ id, name }] }] }. */
const games = [];
for (const [id, b] of Object.entries(BOARDS)) {
  let game = games.find((g) => g.id === b.gameId);
  if (!game) games.push(game = { id: b.gameId, name: b.game, rows: [] });
  const cut = b.name.lastIndexOf(', ');
  const name = cut < 0 ? '' : b.name.slice(0, cut);
  let row = game.rows.find((r) => r.name === name);
  if (!row) game.rows.push(row = { name, boards: [] });
  row.boards.push({ id, name: cut < 0 ? b.name : b.name.slice(cut + 2) });
}

let tab = 'all';
let boards = null;

const rowName = (game, row) => row.name || (game.rows.length > 1 ? PLAIN[game.id] || '' : '');

function tile(game, row, k) {
  const b = row.boards[k];
  const top = boards[b.id][tab][0];
  const title = [game.name, rowName(game, row)].filter(Boolean).join(': ');
  return el('button', { type: 'button', class: `hs-top${top ? '' : ' none'}`, dataset: { board: b.id }, onclick: () => overlay(title, row.boards, k, tab) },
    el('span', { class: 'hs-level' }, b.name),
    top ? [...player(top, 0), el('span', { class: 'g-score' }, scoreText(b.id, top.s))]
      : el('span', { class: 'hs-none', 'aria-label': 'No scores yet' }, '–'));
}

function draw() {
  const tabs = el('div', { class: 'g-switch' }, [['today', 'Today'], ['all', 'All time']].map(([id, name]) => el('button', {
    type: 'button', 'aria-pressed': String(id === tab), dataset: { tab: id },
    onclick: () => { tab = id; draw(); app.querySelector(`[data-tab="${id}"]`).focus(); } }, name)));
  app.replaceChildren(tabs, ...games.filter((g) => g.rows.some((r) => boards[r.boards[0].id])).map((g) => el('section',
    { class: 'g-card hs-game', dataset: { game: g.id }, style: `--c: ${COLORS[g.id] || 'var(--gold)'}` },
    el('h2', {}, el('a', { href: `../${g.id}/` }, g.name)),
    g.rows.map((r) => [
      rowName(g, r) ? el('h3', {}, rowName(g, r)) : null,
      el('div', { class: 'hs-row' }, r.boards.map((b, k) => tile(g, r, k))),
    ]).flat())));
}

function say(text, again) {
  app.replaceChildren(el('div', { class: 'hs-say' }, el('p', {}, text),
    again ? el('button', { class: 'g-btn', type: 'button', onclick: load }, 'Try again') : null));
}

async function load() {
  try {
    const r = await fetch('/api/scores/all', { cache: 'no-store' });
    if (!r.ok) throw new Error(String(r.status));
    boards = (await r.json()).boards || {};
  } catch {
    say('The high scores didn’t load.', true);
    return;
  }
  if (Object.keys(boards).length) draw();
  else say('High scores are off right now.');
}
load();
