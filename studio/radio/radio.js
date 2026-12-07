/* The radio's station library in the studio (see /radio/).
   - Every station a listener can add from the radio's Stations sheet, by genre.
   - ★ makes a station one of Kyle's picks: picks are on every listener's dial the first time
     they open the radio after it's published (one they take off stays off), and listed first.
   - Kids puts a station on the kids' radio too (/radio/kids/): it plays only those, and
     every one of them is on its dial. The grown-ups' radio can add any station.
   - Dial is where the station sits on the dial (MHz); left empty, the radio picks a free spot.
   - Kept on this device as a draft; "Publish to site" puts it on the radio right away
     (/api/live/radio.json, see worker/index.js), and "Download" saves stations.json, the same
     file tools/pull_live.py writes to radio/stations.json.
   - "Use my radio's spots" copies where this browser's radio (/radio/, then /radio/kids/) has
     each library station into its Dial, so spots moved on the radio itself can be published.
   The studio's own page can't play outside streams (its Content-Security-Policy), so Listen
   opens the stream in a new tab. */

import { h, confirmButton } from '../dom.js';

const app = document.getElementById('app');
const DRAFT_KEY = 'studio-radio-draft';
const TAB_KEY = 'studio-radio-tab';
const PICKS = '★', ALL = '', KIDS = 'kids';
const LO = 87.5, HI = 108;

let site = null;     // what is on the site now
let draft = null;    // what is being edited
let status = '';
let tab = load(TAB_KEY) ?? PICKS;
let fresh = null;    // id of a station just added, to focus its name

function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function save(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
const clone = (o) => JSON.parse(JSON.stringify(o));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* The file as the radio reads it: genres in their order, then any new ones, and only those in use. */
function packed(d) {
  const used = [...new Set(d.stations.map((s) => s.genre.trim()).filter(Boolean))];
  const genres = [...d.genres.filter((g) => used.includes(g)), ...used.filter((g) => !d.genres.includes(g))];
  const ids = new Set(d.stations.map((s) => s.id));
  const stations = d.stations.map((s) => {
    const o = { id: s.id, name: s.name.trim() };
    if (s.freq !== '' && s.freq != null) o.freq = Math.round(Number(s.freq) * 10) / 10;
    o.where = s.where.trim();
    o.genre = s.genre.trim();
    o.url = s.url.trim();
    if (s.kids) o.kids = true;
    return o;
  });
  return { genres, picks: d.picks.filter((id) => ids.has(id)), stations };
}
function unpacked(c) {
  return {
    genres: [...(c.genres || [])],
    picks: [...(c.picks || [])],
    stations: (c.stations || []).map((s) => ({ id: s.id, name: s.name || '', freq: s.freq ?? '', where: s.where || '', genre: s.genre || '', url: s.url || '', kids: s.kids === true }))
  };
}
const keep = () => save(DRAFT_KEY, same(packed(draft), packed(site)) ? null : JSON.stringify(draft));

/* What is wrong with a station, or ''. The Worker checks the same before it publishes. */
function problem(s) {
  if (!s.name.trim()) return 'Needs a name';
  let u;
  try { u = new URL(s.url.trim()); } catch (e) { return 'Needs a link'; }
  if (u.protocol !== 'https:') return 'The link must start with https://';
  if (s.freq !== '' && s.freq != null && !(Number(s.freq) >= LO && Number(s.freq) <= HI)) return `Dial goes from ${LO} to ${HI}`;
  return '';
}
function clash(s) {
  if (s.freq === '' || s.freq == null) return null;
  return draft.stations.find((o) => o !== s && o.freq !== '' && o.freq != null &&
    draft.picks.includes(o.id) && draft.picks.includes(s.id) && Math.abs(Number(o.freq) - Number(s.freq)) < 0.15) || null;
}

/* Where this browser's own radios have each library station: { id: MHz }. The grown-ups'
   dial first; the kids' dial for stations not on it. Same site, so the same localStorage. */
function dialSpots() {
  const spots = {};
  for (const k of ['mwm-radio', 'mwm-radio-kids']) {
    let st = null;
    try { st = JSON.parse(load(k) || 'null'); } catch (e) {}
    for (const d of (st && Array.isArray(st.stations) ? st.stations : [])) {
      const f = Math.round(Number(d.freq) * 10) / 10;
      if (d.cat && !(d.cat in spots) && f >= LO && f <= HI) spots[d.cat] = f;
    }
  }
  return spots;
}
function moved() {
  const spots = dialSpots();
  return draft.stations.filter((s) => s.id in spots && Number(s.freq) !== spots[s.id]);
}
function useSpots() {
  const spots = dialSpots();
  for (const s of moved()) s.freq = spots[s.id];
  changed();
}

async function start() {
  let c = null;
  for (const u of ['/api/live/radio.json', '/radio/stations.json']) {
    try {
      const r = await fetch(u, { cache: 'no-store' });
      if (r.ok) { c = await r.json(); break; }
    } catch (e) {}
  }
  site = unpacked(c || {});
  let mine = null;
  try { mine = JSON.parse(load(DRAFT_KEY) || 'null'); } catch (e) {}
  draft = mine && Array.isArray(mine.stations) ? mine : clone(site);
  render();
}

async function publish() {
  const body = packed(draft);
  status = 'Publishing…';
  render();
  try {
    const r = await fetch('/studio/api/live/radio', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) {
      let why = '';
      try { why = (await r.json()).error || ''; } catch (e) {}
      throw new Error(r.status === 401 ? 'Sign in again' : `Could not publish (${why || r.status})`);
    }
    site = unpacked(body);
    draft = clone(site);
    keep();
    status = 'Published';
  } catch (e) {
    status = e.message;
  }
  render();
}

function download() {
  const blob = new Blob([JSON.stringify(packed(draft), null, 1) + '\n'], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: 'stations.json' });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function changed() { keep(); status = ''; render(); }

function addStation() {
  const id = 'k' + Date.now().toString(36);
  const genre = tab && tab !== PICKS && tab !== KIDS ? tab : '';
  draft.stations.push({ id, name: '', freq: '', where: '', genre, url: '', kids: tab === KIDS });
  if (tab === PICKS) draft.picks.push(id);
  fresh = id;
  changed();
}

function togglePick(s) {
  const i = draft.picks.indexOf(s.id);
  if (i < 0) draft.picks.push(s.id); else draft.picks.splice(i, 1);
  changed();
}

function field(s, key, props) {
  const el = h('input', {
    value: s[key] ?? '', 'aria-label': `${props.label}, ${s.name || 'new station'}`, placeholder: props.placeholder || '',
    type: props.type || 'text', inputmode: props.inputmode, step: props.step, min: props.min, max: props.max,
    spellcheck: props.type === 'url' ? false : undefined,
    onchange: (e) => { s[key] = e.target.value; changed(); }
  });
  if (props.list) el.setAttribute('list', props.list);   // a read-only property, so h() can't set it
  return el;
}

function rowFor(s) {
  const picked = draft.picks.includes(s.id);
  const bad = problem(s);
  const near = clash(s);
  const ok = !bad && s.url.trim();
  return h('tr', { class: bad ? 'bad' : '' },
    h('td', { class: 'star' }, h('button', {
      class: 'icon pick' + (picked ? ' on' : ''), 'aria-pressed': String(picked),
      'aria-label': `Kyle’s pick, ${s.name || 'new station'}`, title: 'Kyle’s pick', onclick: () => togglePick(s)
    }, picked ? '★' : '☆')),
    h('td', { class: 'name', 'data-label': 'Name' }, field(s, 'name', { label: 'Name', placeholder: 'Name' }),
      bad ? h('small', { class: 'why' }, bad) : near ? h('small', { class: 'why soft' }, `Same spot as ${near.name}`) : null),
    h('td', { class: 'freq', 'data-label': 'Dial' }, field(s, 'freq', { label: 'Dial', type: 'number', inputmode: 'decimal', step: 0.1, min: LO, max: HI, placeholder: 'auto' })),
    h('td', { class: 'where', 'data-label': 'Where' }, field(s, 'where', { label: 'Where', placeholder: 'City or network' })),
    h('td', { class: 'genre', 'data-label': 'Genre' }, field(s, 'genre', { label: 'Genre', list: 'genre-list' })),
    h('td', { class: 'url', 'data-label': 'Link' }, field(s, 'url', { label: 'Link', type: 'url', placeholder: 'https://' })),
    h('td', { class: 'tools' },
      h('button', {
        class: 'kid' + (s.kids ? ' on' : ''), 'aria-pressed': String(!!s.kids),
        'aria-label': `On the kids’ radio, ${s.name || 'new station'}`, onclick: () => { s.kids = !s.kids; changed(); }
      }, 'Kids'),
      ok ? h('a', { class: 'listen', href: s.url.trim(), target: '_blank', rel: 'noopener noreferrer', 'aria-label': `Listen to ${s.name}`, title: 'Listen' }, '▶') : null,
      confirmButton('Delete', 'Delete it?', () => {
        draft.stations = draft.stations.filter((x) => x !== s);
        draft.picks = draft.picks.filter((id) => id !== s.id);
        changed();
      })));
}

function render() {
  const focus = document.activeElement && document.activeElement.getAttribute('aria-label');
  const top = [h('div', { class: 'bar' }, h('h1', {}, 'Radio stations'),
    h('span', { class: 'grow' }), h('a', { class: 'back', href: '/radio/', target: '_blank', rel: 'noopener' }, 'Open the radio ↗'),
    h('a', { class: 'back', href: '/radio/kids/', target: '_blank', rel: 'noopener' }, 'Kids’ radio ↗'))];
  if (!draft) { app.replaceChildren(...top, h('p', { class: 'status' }, 'Loading…')); return; }

  const pending = !same(packed(draft), packed(site));
  const bad = draft.stations.filter(problem).length;
  const genres = packed(draft).genres;
  if (tab !== PICKS && tab !== ALL && tab !== KIDS && !genres.includes(tab)) tab = PICKS;
  const count = (g) => draft.stations.filter((s) => s.genre.trim() === g).length;
  const pick = (id, name, n) => h('button', { class: tab === id ? 'on' : '', onclick: () => { tab = id; save(TAB_KEY, id); render(); } },
    name, h('span', { class: 'n' }, String(n)));

  let list;
  if (tab === PICKS) {
    const byId = new Map(draft.stations.map((s) => [s.id, s]));
    list = draft.picks.map((id) => byId.get(id)).filter(Boolean);
  } else if (tab === KIDS) {
    list = draft.stations.filter((s) => s.kids);
  } else if (tab === ALL) {
    list = draft.stations;
  } else {
    list = draft.stations.filter((s) => s.genre.trim() === tab);
  }

  app.replaceChildren(...top,
    h('div', { class: 'bar' },
      h('button', { class: 'primary', disabled: !pending || bad > 0, onclick: publish }, 'Publish to site'),
      pending ? h('button', { onclick: () => { draft = clone(site); changed(); } }, 'Discard changes') : null,
      moved().length ? h('button', { onclick: useSpots }, 'Use my radio’s spots') : null,
      h('button', { onclick: download }, 'Download')),
    h('p', { class: 'status' + (pending ? ' draft' : '') + (bad ? ' bad' : '') },
      status || (bad ? `${bad} ${bad === 1 ? 'station needs' : 'stations need'} fixing` : pending ? 'Not published yet' : '')),
    h('div', { class: 'seg tabs' },
      pick(PICKS, '★ Kyle’s picks', draft.picks.filter((id) => draft.stations.some((s) => s.id === id)).length),
      pick(KIDS, 'Kids', draft.stations.filter((s) => s.kids).length),
      pick(ALL, 'All', draft.stations.length),
      genres.map((g) => pick(g, g, count(g)))),
    h('datalist', { id: 'genre-list' }, genres.map((g) => h('option', { value: g }))),
    h('table', { class: 'stations' },
      h('thead', {}, h('tr', {}, ['', 'Name', 'Dial', 'Where', 'Genre', 'Link', ''].map((t) => h('th', {}, t)))),
      h('tbody', {}, list.map(rowFor))),
    list.length ? null : h('p', { class: 'status' }, tab === PICKS ? 'No picks yet. Star a station to make it one.' : tab === KIDS ? 'None yet. Press Kids on a station to put it on the kids’ radio.' : 'No stations here yet.'),
    h('button', { class: 'add', onclick: addStation }, '+ Station'));

  const want = fresh ? `Name, new station` : focus;
  fresh = null;
  if (want) {
    const el = [...app.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === want);
    if (el) el.focus();
  }
}

render();
start();
