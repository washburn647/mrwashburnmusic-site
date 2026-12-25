/* Leaderboards (/studio/scores/): every game's boards (games/scores.js), today's scores and the
   best of all time, read through /studio/api/scores/ (scoresApi in worker/index.js).
   - Remove takes a score off both lists (initials you don't want on the site, say).
   - Clear empties a board.
   - Turn off hides every board in the games and takes no new scores; Turn on brings them back.
   A game whose boards are off in Game options (/studio/game-options/) says so by its name. */

import { h, confirmButton } from '../dom.js';
import { BOARDS, ICONS, scoreText } from '/games/scores.js';

const app = document.getElementById('app');
let data = null;
let problem = '';

async function api(path, init) {
  const r = await fetch('/studio/api/scores/' + path, init);
  let j = {};
  try { j = await r.json(); } catch (e) {}
  if (!r.ok) throw new Error(r.status === 401 ? 'Sign in again.' : j.error || `Error ${r.status}`);
  return j;
}

async function refresh() {
  try {
    data = await api('all');
    problem = '';
  } catch (e) {
    problem = e.message;
  }
  render();
}

async function act(path, init) {
  try {
    await api(path, init);
    data = await api('all');
    problem = '';
  } catch (e) {
    problem = e.message;
  }
  render();
}

/* When a score came in: the time today, the day all time. */
const when = (t, today) => new Date(t).toLocaleString(undefined, today ? { hour: 'numeric', minute: '2-digit' } : { month: 'short', day: 'numeric' });

function list(board, name, entries, today = false) {
  return h('div', { class: 'lb-list' }, h('h4', {}, name),
    entries.length ? h('ol', {}, entries.map((e) => h('li', {},
      h('span', { class: 'lb-icon', 'aria-hidden': 'true' }, ICONS[e.icon] || ''),
      h('strong', {}, e.kyle ? 'Mr. Washburn' : e.i),
      h('span', { class: 'lb-s' }, scoreText(board, e.s)),
      h('small', {}, when(e.at, today)),
      confirmButton('Remove', 'Sure?', () => act(`${board}/${e.id}`, { method: 'DELETE' })))))
      : h('p', { class: 'lb-none' }, 'None yet'));
}

function render() {
  const games = [...new Set(Object.values(BOARDS).map((b) => b.game))];
  const off = !!data?.off;
  app.replaceChildren(
    h('div', { class: 'bar' }, h('h1', {}, 'Leaderboards'), h('span', { class: 'grow' }),
      data ? h('span', { class: `lb-state ${off ? 'off' : 'on'}` }, off ? 'Off' : 'On') : null,
      data ? h('button', { onclick: () => act('off', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ off: !off }) }) },
        off ? 'Turn on' : 'Turn off') : null),
    problem ? h('p', { class: 'lb-problem' }, problem) : '',
    ...(!data ? [h('p', { class: 'lb-none' }, problem ? '' : 'Loading…')]
      : games.map((game) => h('section', { class: 'lb-game' }, h('h2', {}, game,
        (data.games || []).includes(Object.values(BOARDS).find((b) => b.game === game).gameId)
          ? h('a', { class: 'lb-state off', href: '/studio/game-options/' }, 'Off') : null),
        h('div', { class: 'lb-boards' }, Object.entries(BOARDS).filter(([, b]) => b.game === game).map(([id, b]) => {
          const d = data.boards[id] || { today: [], all: [] };
          const any = d.today.length || d.all.length;
          return h('article', { class: `lb-board${any ? '' : ' empty'}` },
            h('div', { class: 'lb-head' }, h('h3', {}, b.name), h('span', { class: 'grow' }),
              any ? confirmButton('Clear', 'Sure? Clears both', () => act(id, { method: 'DELETE' })) : null),
            any ? h('div', { class: 'lb-lists' }, list(id, 'Today', d.today, true), list(id, 'All time', d.all)) : h('p', { class: 'lb-none' }, 'No scores yet'));
        }))))));
}

render();
refresh();
