/* Game options (/studio/game-options/): each game on the games page (On), there as Coming soon,
   or Off, and how it plays (games/options.js says what each game has). Changes are kept on this
   device as a draft until "Publish to site" puts them in the games (/api/live/game-options.json,
   see worker/index.js): a game that's off leaves the games page, one coming soon has its card
   there but can't be played yet, and either's own page goes back there. Try opens a game with
   the options here (on, even if it isn't), before they're published. */

import { h } from '../dom.js';
import { GAMES, TRY, complete, fetchSite } from '/games/options.js';

const DRAFT = 'game-options-draft';
const app = document.getElementById('app');
let site = complete();
let opts = null;
let status = '';

const same = () => JSON.stringify(opts) === JSON.stringify(site);

function loadDraft() {
  try {
    const kept = JSON.parse(localStorage.getItem(DRAFT));
    return kept ? complete(kept) : null;
  } catch {
    return null;
  }
}

function keep() {
  try {
    if (same()) localStorage.removeItem(DRAFT);
    else localStorage.setItem(DRAFT, JSON.stringify(opts));
  } catch { /* not kept */ }
}

function change(id, key, value) {
  opts[id] = { ...opts[id], [key]: value };
  status = '';
  keep();
  draw();
}

/* ---- Controls; each has a key, so it keeps the focus when the page draws again ---- */

function toggle(on, label, set, k) {
  return h('button', { class: 'switch', role: 'switch', 'aria-checked': String(on), 'aria-label': label, dataset: { k }, onclick: () => set(!on) });
}

function stepper(n, f, set, k, label) {
  return h('span', { class: 'stepper', role: 'group', 'aria-label': label },
    h('button', { 'aria-label': 'Fewer', disabled: n <= f.min, dataset: { k: `${k}.less` }, onclick: () => set(n - 1) }, '−'),
    h('output', {}, String(n)),
    h('button', { 'aria-label': 'More', disabled: n >= f.max, dataset: { k: `${k}.more` }, onclick: () => set(n + 1) }, '+'));
}

function control(g, f) {
  const v = opts[g.id][f.key];
  const k = `${g.id}.${f.key}`;
  const set = (x) => change(g.id, f.key, x);
  const items = Object.entries(f.items || {});
  switch (f.type) {
    case 'switch': return toggle(v, `${g.name}: ${f.name}`, set, k);
    case 'number': return stepper(v, f, set, k, `${g.name}: ${f.name}`);
    case 'numbers': return h('div', { class: 'go-ns' }, items.map(([id, name]) => h('span', { class: 'go-n' },
      h('span', {}, name), stepper(v[id], f, (x) => set({ ...v, [id]: x }), `${k}.${id}`, `${g.name}: ${f.name}, ${name}`))));
    case 'choice': return h('div', { class: 'seg', role: 'radiogroup', 'aria-label': `${g.name}: ${f.name}` }, items.map(([id, name]) => h('button', {
      class: id === v ? 'on' : '', role: 'radio', 'aria-checked': String(id === v), dataset: { k: `${k}.${id}` }, onclick: () => set(id) }, name)));
    default: return h('div', { class: 'chips', role: 'group', 'aria-label': `${g.name}: ${f.name}` }, items.map(([id, name]) => h('button', {
      class: 'chip', 'aria-pressed': String(v[id]), dataset: { k: `${k}.${id}` },
      onclick: () => {
        const next = { ...v, [id]: !v[id] };
        // At least one stays on (unless none is fine).
        if (f.none || Object.values(next).some(Boolean)) set(next);
      } }, name)));
  }
}

/* Try: the game with the options here, on even if it isn't, in a new tab (games/options.js, ?try). */
function tryIt(g) {
  try {
    localStorage.setItem(TRY, JSON.stringify({ ...opts, [g.id]: { ...opts[g.id], on: true, soon: false } }));
  } catch { /* it plays by the site's */ }
}

/* On the games page: On, Coming soon or Off (a game not ready yet: Coming soon or Off). */
const SHOW = { on: 'On', soon: 'Coming soon', off: 'Off' };
const shown = (o) => (!o.on ? 'off' : o.soon ? 'soon' : 'on');

function show(g) {
  const o = opts[g.id];
  const now = shown(o);
  const set = (id) => {
    opts[g.id] = { ...o, on: id !== 'off', soon: id === 'off' ? o.soon : id === 'soon' };
    status = '';
    keep();
    draw();
  };
  return h('div', { class: 'seg go-show', role: 'radiogroup', 'aria-label': g.name },
    Object.entries(SHOW).filter(([id]) => id !== 'on' || g.ready !== false).map(([id, name]) => h('button', {
      class: id === now ? 'on' : '', role: 'radio', 'aria-checked': String(id === now), dataset: { k: `${g.id}.show.${id}`, show: id }, onclick: () => set(id) }, name)));
}

function card(g) {
  const o = opts[g.id];
  return h('section', { class: `card go-game ${shown(o)}`, dataset: { game: g.id } },
    h('div', { class: 'go-head' },
      h('h2', {}, g.name),
      h('span', { class: 'grow' }),
      g.ready === false ? null : h('a', { class: 'button', href: `/games/${g.id}/?try`, target: '_blank', dataset: { k: `${g.id}.try` }, onclick: () => tryIt(g) }, 'Try'),
      show(g)),
    g.fields.length ? h('div', { class: 'go-body' }, g.fields.map((f) => h('div', { class: `opt-row${f.type === 'numbers' || Object.keys(f.items || {}).length > 3 ? ' wide' : ''}`, dataset: { key: f.key } },
      h('span', { class: 'go-name' }, f.name), control(g, f)))) : null);
}

/* ---- The page ---- */

const statusEl = h('p', { class: 'status' });
const list = h('div', { class: 'go-games' });

function drawStatus() {
  const draft = !same();
  statusEl.className = `status${draft ? ' draft' : ''}`;
  statusEl.textContent = status || (draft ? 'Options changed here are only on this device until you Publish to site.' : 'Options match the site.');
}

function draw() {
  const k = document.activeElement?.dataset?.k;
  list.replaceChildren(...GAMES.map(card));
  if (k) list.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus();
  drawStatus();
}

async function publish(e) {
  const btn = e.currentTarget;
  btn.disabled = true;
  btn.textContent = 'Publishing…';
  try {
    const r = await fetch('/studio/api/live/game-options', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(opts, null, 1) });
    if (r.status === 401) throw new Error('your sign-in ran out. Reload the page and try again');
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `the site said ${r.status}`);
    site = structuredClone(opts);
    keep();
    status = 'Published. Players get these options the next time they open a game.';
  } catch (err) {
    status = `Couldn't publish: ${err.message}`;
  }
  btn.disabled = false;
  btn.textContent = 'Publish to site';
  drawStatus();
}

async function start() {
  site = complete(await fetchSite());
  opts = loadDraft() || structuredClone(site);
  app.replaceChildren(
    h('div', { class: 'bar' },
      h('h1', { class: 'grow' }, 'Game options'),
      h('button', { class: 'primary', onclick: publish }, 'Publish to site')),
    statusEl, list);
  draw();
}

start();
