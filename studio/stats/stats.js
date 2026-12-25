/* Site numbers (/studio/stats/): the site's own counts (/assets/count.js), read through
   /studio/api/stats/all (countPost and Live's st* methods in worker/index.js). Days are New
   York days. Visitors are devices on their first page of the day: no device is ever told
   apart from another, so the same child on Monday and Tuesday is two (and returning on Tuesday).
   Tapping a day (or month) shows only it; the tiles compare it with the same weekday a week
   before (or the month before), and a whole range with the range before it. */

import { h } from '../dom.js';
import { GAMES } from '/games/options.js';

const app = document.getElementById('app');
const RANGES = [['7', '7 days'], ['30', '30 days'], ['365', 'Year']];
const PAGES = {
  '/': 'Homepage', '/help/': 'Help', '/donate/': 'Donation Station', '/hall-of-fame/': 'Hall of Fame', '/games/': 'Games', '/games/high-scores/': 'High Scores', '/library/': 'Music Library',
  '/museum/': 'Instrument Museum', '/musician-maker/': 'Musician Maker', '/radio/': 'Radio', '/radio/kids/': 'Kids radio',
  '/notation/': 'Notation Station', '/tour/': 'Tour', '/videos/': 'Song Videos',
};
const DEVICES = [['phone', 'Phone'], ['tablet', 'Tablet'], ['computer', 'Computer']];
const GRADE_NAMES = { PK: 'Pre-K', K: 'K', 1: '1st', 2: '2nd', 3: '3rd', guest: 'Not a student' };
const GRADE_ORDER = ['PK', 'K', '1', '2', '3', '4', '5', '6', '7', '8', 'guest'];

let data = null;
let problem = '';
let range = RANGES.some(([k]) => k === location.hash.slice(1)) ? location.hash.slice(1) : '30';
let sel = -1;   // the tapped bar, or -1 for the whole range
const videoTitles = new Map();   // a card's id, or a player's path → its title

const blank = () => ({ v: {}, new: 0, back: 0, dev: {}, app: 0, play: {}, done: {}, grade: {}, class: {} });
function add(into, d) {
  for (const k of ['v', 'dev', 'play', 'done', 'grade', 'class']) for (const [x, n] of Object.entries(d[k] || {})) into[k][x] = (into[k][x] || 0) + n;
  for (const k of ['new', 'back', 'app']) into[k] += d[k] || 0;
  return into;
}
const sum = (map) => Object.values(map).reduce((a, b) => a + b, 0);

/* New York's today, as YYYY-MM-DD, and the days before it. */
const nyToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const back = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') - n * 86400e3).toISOString().slice(0, 10);

/* The range's buckets, oldest first: a day each, or for the year a month each. */
function buckets() {
  const end = nyToday();
  if (range !== '365') {
    return [...Array(Number(range)).keys()].reverse().map((i) => {
      const day = back(end, i);
      return { label: day, short: String(Number(day.slice(8))), d: data.days[day] || blank(),
        name: dayName(day), prev: { name: dayName(back(day, 7)), d: data.days[back(day, 7)] || blank() } };
    });
  }
  const first = back(end, 364).slice(0, 7);
  const months = new Map();
  for (let m = first; m <= end.slice(0, 7); m = nextMonth(m)) months.set(m, blank());
  for (const [day, d] of Object.entries(data.days)) if (months.has(day.slice(0, 7)) && day >= back(end, 364)) add(months.get(day.slice(0, 7)), d);
  for (const [m, d] of Object.entries(data.months)) if (months.has(m)) add(months.get(m), d);
  const name = (m) => new Date(m + '-15T12:00:00Z').toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
  const list = [...months].map(([m, d]) => ({ label: `${name(m)} ${m.slice(0, 4)}`, short: name(m), name: `${name(m)} ${m.slice(0, 4)}`, d }));
  list.forEach((b, i) => { if (i) b.prev = { name: list[i - 1].name, d: list[i - 1].d }; });
  return list;
}
const dayName = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });

/* The days before the range, as many as it has (none for the year). */
function before() {
  if (range === '365') return null;
  const n = Number(range), end = back(nyToday(), n);
  const d = blank();
  for (let i = 0; i < n; i++) add(d, data.days[back(end, i)] || {});
  return { name: `the ${n} days before`, d };
}
const nextMonth = (m) => {
  const [y, mo] = m.split('-').map(Number);
  return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`;
};

async function load() {
  try {
    const r = await fetch('/studio/api/stats/all');
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(r.status === 401 ? 'Sign in again.' : j.error || `Error ${r.status}`);
    data = j;
    problem = '';
  } catch (e) {
    problem = e.message;
  }
  render();
}

async function loadTitles() {
  for (const url of ['/api/live/videos.json', '/videos/videos.json']) {
    try {
      const r = await fetch(url);
      if (!r.ok) continue;
      for (const c of (await r.json()).categories || []) {
        for (const it of c.items || []) {
          if (it.id) videoTitles.set(it.id, it.title);
          if (it.link && it.link.startsWith('/videos/')) videoTitles.set(it.link, it.title);
        }
      }
      break;
    } catch (e) { /* try the repo's copy */ }
  }
  render();
}

/* Every day's counts as a file (the same as /studio/api/stats/all). */
function download() {
  const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' })),
    download: `site-numbers-${nyToday()}.json` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function pick(k) {
  range = k;
  sel = -1;
  history.replaceState(null, '', '#' + k);
  render();
}

const fmt = (n) => n.toLocaleString('en-US');

/* A number, and how it changed since what it's compared with (when that has any counts). */
function tile(label, n, was, prev) {
  const diff = prev && sum(prev.d.v) ? n - was : null;
  return h('div', { class: 'st-tile' },
    h('span', { class: 'st-n' }, fmt(n),
      diff == null ? null : h('span', { class: 'st-diff ' + (diff > 0 ? 'up' : diff < 0 ? 'down' : ''), title: `${prev.name}: ${fmt(was)}` },
        diff > 0 ? `+${fmt(diff)}` : diff < 0 ? `−${fmt(-diff)}` : '±0')),
    h('span', { class: 'st-label' }, label));
}
const pct = (n, of) => (of ? `${Math.round((n / of) * 100)}%` : '—');

/* Visitors per day (or month): one bar each, its number on hover. */
function chart(list) {
  const W = 1000, H = 220, top = 24, bottom = 26;
  const max = Math.max(1, ...list.map((b) => b.d.new));
  const step = W / list.length;
  const bw = Math.max(2, Math.min(48, step - 2));
  const y = (n) => H - bottom - (n / max) * (H - top - bottom);
  const NS = 'http://www.w3.org/2000/svg';
  const s = (tag, attrs, ...kids) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    e.append(...kids);
    return e;
  };
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'st-chart', role: 'img', 'aria-label': 'Visitors' });
  svg.append(s('line', { x1: 0, x2: W, y1: H - bottom, y2: H - bottom, class: 'st-axis' }));
  svg.append(s('text', { x: 0, y: 14, class: 'st-max' }, fmt(max)));
  svg.append(s('line', { x1: 0, x2: W, y1: top, y2: top, class: 'st-grid' }));
  const every = Math.ceil(list.length / 15);
  list.forEach((b, i) => {
    const x = i * step + (step - bw) / 2;
    const g = s('g', { class: 'st-col' + (i === sel ? ' on' : ''), tabindex: '0', role: 'button', 'aria-pressed': String(i === sel) },
      s('title', {}, `${b.name}: ${fmt(b.d.new)}`));
    const choose = () => { sel = sel === i ? -1 : i; render(); };
    g.addEventListener('click', choose);
    g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(); } });
    g.append(s('rect', { x: i * step, y: 0, width: step, height: H - bottom, class: 'st-hit' }));
    if (b.d.new) {
      const top_ = y(b.d.new), r = Math.min(4, bw / 2, H - bottom - top_);
      g.append(s('path', { class: 'st-bar', d: `M${x} ${H - bottom}V${top_ + r}Q${x} ${top_} ${x + r} ${top_}H${x + bw - r}Q${x + bw} ${top_} ${x + bw} ${top_ + r}V${H - bottom}Z` }));
    }
    if ((list.length - 1 - i) % every === 0) g.append(s('text', { x: x + bw / 2, y: H - 8, class: 'st-tick' }, b.short));
    svg.append(g);
  });
  return svg;
}

function table(head, rows) {
  if (!rows.length) return h('p', { class: 'st-none' }, 'None yet.');
  return h('table', { class: 'st-table' },
    h('thead', {}, h('tr', {}, head.map((t, i) => h('th', { class: i ? 'n' : '' }, t)))),
    h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c, i) => h('td', { class: i ? 'n' : '' }, typeof c === 'number' ? fmt(c) : c))))));
}

function render() {
  const head = h('div', { class: 'bar' }, h('h1', {}, 'Site numbers'), h('span', { class: 'grow' }),
    h('div', { class: 'st-ranges' }, RANGES.map(([k, label]) => h('button', { type: 'button', 'aria-pressed': String(k === range), onclick: () => pick(k) }, label))),
    data ? h('button', { type: 'button', onclick: download }, 'Download') : null);
  if (problem) return app.replaceChildren(head, h('p', { class: 'st-problem' }, problem));
  if (!data) return app.replaceChildren(head);

  const list = buckets();
  if (sel >= list.length) sel = -1;
  const one = sel >= 0 ? list[sel] : null;
  const all = one ? add(blank(), one.d) : list.reduce((a, b) => add(a, b.d), blank());
  const prev = one ? one.prev : before();
  const old = prev ? add(blank(), prev.d) : blank();

  // Song Videos: the cards' own videos (played on /videos/) and the player pages.
  const videosOf = (all) => {
  const videos = new Map();
  const vid = (key) => {
    if (!videos.has(key)) videos.set(key, { name: videoTitles.get(key) || key, open: 0, done: 0 });
    return videos.get(key);
  };
  for (const [k, n] of Object.entries(all.play)) if (k.startsWith('/videos/#')) vid(k.slice(9)).open += n;
  for (const [k, n] of Object.entries(all.done)) {
    if (k.startsWith('/videos/#')) vid(k.slice(9)).done += n;
    else if (/^\/videos\/[^/]+\/$/.test(k)) vid(k).done += n;
  }
  for (const [k, n] of Object.entries(all.v)) if (/^\/videos\/[^/]+\/$/.test(k)) vid(k).open += n;
  return videos;
  };
  const videos = videosOf(all);
  const ended = (all) => [...videosOf(all).values()].reduce((a, v) => a + v.done, 0);
  const gamesEnded = (all) => GAMES.reduce((a, g) => a + (all.done[`/games/${g.id}/`] || 0), 0);

  // Opened: the game's page. Played: each round started, Again included (counted since Dec 23, 2026).
  const games = GAMES.map((g) => { const p = `/games/${g.id}/`; return { name: g.name, open: all.v[p] || 0, play: all.play[p] || 0, done: all.done[p] || 0 }; })
    .filter((g) => g.open || g.play || g.done);
  const byCount = (a, b) => b.open - a.open || b.done - a.done || a.name.localeCompare(b.name);

  const pages = Object.entries(all.v).sort((a, b) => b[1] - a[1])
    .map(([p, n]) => [PAGES[p] || videoTitles.get(p) || GAMES.find((g) => p === `/games/${g.id}/`)?.name || p, n]);

  const visits = sum(all.v);
  const devices = DEVICES.map(([k, name]) => [name, all.dev[k] || 0]).filter(([, n]) => n);
  if (all.app) devices.push(['Opened as an app', all.app]);

  const grades = GRADE_ORDER.filter((g) => all.grade[g]).map((g) => [GRADE_NAMES[g] || `Grade ${g}`, all.grade[g]]);
  const steps = Object.keys(all.class).filter((k) => /^step\d+$/.test(k)).map((k) => Number(k.slice(4))).sort((a, b) => a - b);
  const klass = all.class.start || steps.length || all.class.end ? [
    ['Started', all.class.start || 0],
    ...steps.map((n) => [`Step ${n} watched`, all.class[`step${n}`]]),
    ['Finished', all.class.end || 0]] : [];

  app.replaceChildren(head,
    one ? h('div', { class: 'st-sel' }, h('strong', {}, one.name), h('button', { type: 'button', class: 'icon', 'aria-label': 'Show the whole range', onclick: () => { sel = -1; render(); } }, '×')) : null,
    h('div', { class: 'st-tiles' },
      tile('Visitors', all.new, old.new, prev),
      tile('Returning visitors', all.back, old.back, prev),
      tile('Page visits', visits, sum(old.v), prev),
      tile('Videos watched to the end', ended(all), ended(old), prev),
      tile('Games played to the end', gamesEnded(all), gamesEnded(old), prev)),
    h('section', { class: 'st-card' }, h('h2', {}, range === '365' ? 'Visitors each month' : 'Visitors each day'), chart(list)),
    h('div', { class: 'st-cols' },
      h('section', { class: 'st-card' }, h('h2', {}, 'Song Videos'),
        table(['Video', 'Opened', 'To the end', 'Finish rate'], [...videos.values()].sort(byCount).map((v) => [v.name, v.open, v.done, pct(v.done, v.open)]))),
      h('section', { class: 'st-card' }, h('h2', {}, 'Games'),
        table(['Game', 'Opened', 'Played', 'To the end', 'Finish rate'], games.sort(byCount).map((g) => [g.name, g.open, g.play, g.done, g.play ? pct(g.done, g.play) : '—']))),
      h('section', { class: 'st-card' }, h('h2', {}, 'Music Class'), table(['', 'Times'], klass)),
      h('section', { class: 'st-card' }, h('h2', {}, 'Song Videos by grade'), table(['Grade', 'Visits'], grades)),
      h('section', { class: 'st-card' }, h('h2', {}, 'Pages'), table(['Page', 'Visits'], pages)),
      h('section', { class: 'st-card' }, h('h2', {}, 'Devices'), table(['', 'Visits'], devices))));
}

render();
load();
loadTitles();
