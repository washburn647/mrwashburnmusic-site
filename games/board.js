/* A game's leaderboard (/api/scores/, scoresApi in worker/index.js; the boards and rules are in
   scores.js). At the end of a game, finish(host, board, score) looks at the board; a score good
   enough for today's or the all-time list asks for three initials and an icon (nothing else),
   sends them and shows the board with the new score lit up. Otherwise it just shows the board.
   With the boards turned off in the studio, or no connection, nothing shows. */

import { el, fx, confetti } from './common.js';
import { ICONS, TOP, initials as okInitials, placeOf, scoreText, shownAs } from './scores.js';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export async function load(board) {
  try {
    const r = await fetch(`/api/scores/${board}`, { cache: 'no-store' });
    if (!r.ok) return null;
    const j = await r.json();
    return j.off ? null : j;
  } catch {
    return null;
  }
}

export const qualifies = (board, data, score) => !!data && (placeOf(board, data.today, score) >= 0 || placeOf(board, data.all, score) >= 0);

async function send(board, entry, score) {
  try {
    const r = await fetch(`/api/scores/${board}`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initials: entry.initials, icon: entry.icon, score }) });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  }
}

/** An entry's icon and name, k places down its list. */
export function player(e, k) {
  const { name, icon, face } = shownAs(e, k);
  return [
    el('span', { class: 'g-icon', 'aria-hidden': 'true' }, face ? el('img', { src: face, alt: '' }) : icon),
    el('span', { class: `g-initials${face ? ' g-kyle' : ''}` }, name),
  ];
}

/** A board's two lists, Today and All time, the score `lit` lit up. */
export function view(board, data, { lit = null, tab = 'today' } = {}) {
  const box = el('div', { class: 'g-board' });
  const tabs = el('div', { class: 'g-board-tabs', role: 'tablist' });
  const body = el('div', { class: 'g-board-body' });
  const show = (which) => {
    for (const b of tabs.children) b.setAttribute('aria-selected', String(b.dataset.tab === which));
    const list = data[which] || [];
    body.replaceChildren(list.length
      ? el('ol', { class: 'g-board-list' }, list.map((e, k) => el('li', { class: e.id === lit ? 'lit' : '' },
        el('span', { class: 'g-rank' }, String(k + 1)),
        player(e, k),
        el('span', { class: 'g-score' }, scoreText(board, e.s)))))
      : el('p', { class: 'g-board-empty', 'aria-label': 'No scores yet' }, '🏆'));
  };
  for (const [id, name] of [['today', 'Today'], ['all', 'All time']]) {
    tabs.append(el('button', { type: 'button', role: 'tab', dataset: { tab: id }, onclick: () => show(id) }, name));
  }
  box.append(tabs, body);
  show(tab);
  return box;
}

/** Asks for three initials and an icon: { initials, icon }, or null for no thanks. */
export function ask(host) {
  return new Promise((done) => {
    let typed = '';
    let icon = null;
    const slots = [0, 1, 2].map(() => el('span', { class: 'g-slot' }));
    const iconSlot = el('span', { class: 'g-slot g-slot-icon' });
    const ok = el('button', { class: 'g-btn g-go', type: 'button', disabled: true, 'aria-label': 'Done', onclick: () => finish({ initials: typed, icon }) }, '✓');
    const letters = el('div', { class: 'g-letters' },
      LETTERS.map((L) => el('button', { type: 'button', onclick: () => type(L) }, L)),
      el('button', { type: 'button', class: 'g-del', 'aria-label': 'Back', onclick: () => back() }, '⌫'));
    const icons = el('div', { class: 'g-icons', hidden: true },
      Object.entries(ICONS).map(([id, e]) => el('button', { type: 'button', 'aria-label': id, dataset: { icon: id }, onclick: () => choose(id) }, e)),
      el('button', { type: 'button', class: 'g-del', 'aria-label': 'Back', onclick: () => back() }, '⌫'));
    const shown = el('div', { class: 'g-slots' }, slots, iconSlot);
    const panel = el('div', { class: 'g-ask', role: 'dialog', 'aria-label': 'Your initials' },
      el('button', { class: 'g-round g-x', type: 'button', 'aria-label': 'No thanks', onclick: () => finish(null) }, '✕'),
      el('div', { class: 'g-ask-score', 'aria-hidden': 'true' }, '🏆'),
      shown, letters, icons, ok);
    host.append(panel);

    function draw() {
      slots.forEach((s, k) => { s.textContent = typed[k] || ''; s.classList.toggle('next', k === typed.length); });
      iconSlot.textContent = icon ? ICONS[icon] : '';
      iconSlot.classList.toggle('next', typed.length === 3 && !icon);
      letters.hidden = typed.length === 3;
      icons.hidden = typed.length < 3;
      for (const b of icons.querySelectorAll('[data-icon]')) b.setAttribute('aria-pressed', String(b.dataset.icon === icon));
      ok.disabled = !(typed.length === 3 && icon);
    }
    function type(L) {
      if (typed.length >= 3) return;
      typed += L;
      if (typed.length === 3 && !okInitials(typed)) {
        shown.classList.remove('shake');
        void shown.offsetWidth;
        shown.classList.add('shake');
        fx('oops');
        typed = '';
      }
      draw();
    }
    function back() {
      if (icon) icon = null;
      else typed = typed.slice(0, -1);
      draw();
    }
    function choose(id) {
      icon = id;
      draw();
      ok.focus();
    }
    function finish(v) {
      panel.remove();
      done(v);
    }
    draw();
  });
}

/** The end of a game: the board, and a place on it if the score is good enough. */
export async function finish(host, board, score) {
  const data = await load(board);
  if (!data) return;
  if (!qualifies(board, data, score)) {
    host.append(view(board, data));
    return;
  }
  const entry = await ask(host);
  if (!entry) {
    host.append(view(board, data));
    return;
  }
  const out = await send(board, entry, score);
  if (!out || !out.today) {
    host.append(view(board, data));
    return;
  }
  if (out.placed?.today === 1 || out.placed?.all === 1) { fx('tada'); confetti(60); }
  host.append(view(board, out, { lit: out.id, tab: out.placed?.today ? 'today' : 'all' }));
}

/** Leaderboards over the page: a title, and a switch when there are several boards ([{ id, name }]).
    tab: the list it opens on, today or all. */
export function overlay(title, boards, at = 0, tab = 'today') {
  const spot = el('div', { class: 'g-overlay-board' });
  const tabs = boards.length > 1 ? el('div', { class: 'g-switch', role: 'tablist' },
    boards.map((b, k) => el('button', { type: 'button', role: 'tab', onclick: () => show(k) }, b.name))) : null;
  const close = () => { box.remove(); removeEventListener('keydown', esc); };
  const esc = (e) => { if (e.key === 'Escape') close(); };
  const box = el('div', { class: 'g-overlay', onclick: (e) => { if (e.target === box) close(); } },
    el('div', { class: 'g-panel' },
      el('button', { class: 'g-round g-close', type: 'button', 'aria-label': 'Close', onclick: close }, '✕'),
      el('h2', {}, el('span', { 'aria-hidden': 'true' }, '🏆 '), title),
      tabs, spot));
  async function show(k) {
    at = k;
    if (tabs) [...tabs.children].forEach((b, j) => b.setAttribute('aria-selected', String(j === k)));
    const data = await load(boards[k].id);
    if (at === k) spot.replaceChildren(data ? view(boards[k].id, data, { tab }) : el('p', { class: 'g-board-empty' }, '🏆'));
  }
  document.body.append(box);
  addEventListener('keydown', esc);
  show(at);
  return box;
}

export { TOP };
