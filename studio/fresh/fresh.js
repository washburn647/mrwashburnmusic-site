/* New and updated (/studio/fresh/): the "New!" and "Updated" marks on the site's tiles
   (assets/fresh/). Publishing a new video, a game turned on or a place opened on the homepage
   marks it New by itself; here Kyle marks a tile Updated (or New), or takes a mark off. A mark
   goes on at once (/studio/api/live/fresh, see worker/index.js), shows for DAYS days at most,
   and on each device only till that tile is opened there. */

import { h } from '../dom.js';
import { cleanStamps, DAYS } from '/assets/fresh/stamps.js';
import { cleanHome } from '/home/clean.js';
import { cleanVideos } from '/videos/links.js';
import { GAMES } from '/games/options.js';

const app = document.getElementById('app');
let stamps = {};
let groups = null;
let problem = '';
let busy = '';

const json = (url) => fetch(url, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
async function first(urls, clean) {
  for (const u of urls) {
    const d = await json(u);
    const c = d && clean(d);
    if (c && typeof c !== 'string') return c;
  }
  return null;
}

async function start() {
  const [marks, home, videos] = await Promise.all([
    json('/api/live/fresh.json'),
    first(['/api/live/home.json', '/home/home.json'], cleanHome),
    first(['/api/live/videos.json', '/videos/videos.json'], cleanVideos),
  ]);
  stamps = cleanStamps(marks).stamps;
  groups = [
    { name: 'Homepage', rows: (home?.places || []).map((p) => ({ key: `place:${p.id}`, icon: p.icon, name: p.name })) },
    { name: 'Games', rows: GAMES.filter((g) => g.ready !== false).map((g) => ({ key: `game:${g.id}`, name: g.name })) },
    ...(videos?.categories || []).filter((c) => c.items.some((it) => !it.hidden)).map((c) => ({
      name: `Song Videos · ${c.name}`, icon: c.icon,
      rows: c.items.filter((it) => !it.hidden).map((it) => ({ key: `video:${it.id}`, name: it.title })) })),
  ];
  draw();
}

async function set(key, kind) {
  busy = key;
  draw();
  try {
    const r = await fetch('/studio/api/live/fresh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key, kind }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(r.status === 401 ? 'Sign in again.' : j.error || `Error ${r.status}`);
    stamps = cleanStamps(j).stamps;
    problem = '';
  } catch (e) {
    problem = e.message;
  }
  busy = '';
  draw();
}

const day = (t) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const until = (t) => day(t + DAYS * 24 * 3600 * 1000);

function row(r) {
  const s = stamps[r.key];
  return h('li', { class: `fr-row${s ? ` marked ${s.kind}` : ''}`, dataset: { key: r.key } },
    r.icon ? h('span', { class: 'fr-icon', 'aria-hidden': 'true' }, r.icon) : null,
    h('span', { class: 'fr-name' }, r.name),
    s ? h('span', { class: `fr-mark ${s.kind}`, title: `${day(s.at)} to ${until(s.at)}` }, s.kind === 'new' ? 'New!' : 'Updated', h('small', {}, `until ${until(s.at)}`)) : null,
    h('span', { class: 'fr-do' },
      h('button', { disabled: busy === r.key, onclick: () => set(r.key, 'updated') }, s?.kind === 'updated' ? 'Updated again' : 'Updated'),
      s?.kind === 'new' ? null : h('button', { disabled: busy === r.key, onclick: () => set(r.key, 'new') }, 'New'),
      s ? h('button', { class: 'fr-off', disabled: busy === r.key, onclick: () => set(r.key, null) }, 'Take off') : null));
}

function draw() {
  app.replaceChildren(
    h('div', { class: 'bar' }, h('h1', {}, 'New and updated')),
    problem ? h('p', { class: 'fr-problem' }, problem) : null,
    !groups ? h('p', {}, 'Loading…')
      : h('div', { class: 'fr-groups' }, groups.filter((g) => g.rows.length).map((g) => h('section', { class: 'fr-group' },
        h('h2', {}, g.icon ? h('span', { 'aria-hidden': 'true' }, g.icon, ' ') : null, g.name),
        h('ul', {}, g.rows.map(row))))));
}

draw();
start();
