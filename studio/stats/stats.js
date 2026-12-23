/* Site numbers (/studio/stats/): the site's own counts (/assets/count.js), read through
   /studio/api/stats/all (countPost and Live's st* methods in worker/index.js). Days are New
   York days. Visitors are devices on their first page of the day: no device is ever told
   apart from another, so the same child on Monday and Tuesday is two. */

import { h } from '../dom.js';
import { GAMES } from '/games/options.js';

const app = document.getElementById('app');
const RANGES = [['7', '7 days'], ['30', '30 days'], ['365', 'Year']];
const PAGES = {
  '/': 'Homepage', '/help/': 'Help', '/donate/': 'Donation Station', '/games/': 'Games', '/library/': 'Music Library',
  '/museum/': 'Instrument Museum', '/musician-maker/': 'Musician Maker', '/radio/': 'Radio', '/radio/kids/': 'Kids radio',
  '/tour/': 'Tour', '/videos/': 'Song Videos',
};
const DEVICES = [['phone', 'Phone'], ['tablet', 'Tablet'], ['computer', 'Computer']];

let data = null;
let problem = '';
let range = RANGES.some(([k]) => k === location.hash.slice(1)) ? location.hash.slice(1) : '30';
const videoTitles = new Map();   // a card's id, or a player's path → its title

const blank = () => ({ v: {}, new: 0, dev: {}, app: 0, play: {}, done: {} });
function add(into, d) {
  for (const k of ['v', 'dev', 'play', 'done']) for (const [x, n] of Object.entries(d[k] || {})) into[k][x] = (into[k][x] || 0) + n;
  into.new += d.new || 0;
  into.app += d.app || 0;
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
      return { label: day, short: String(Number(day.slice(8))), d: data.days[day] || blank() };
    });
  }
  const first = back(end, 364).slice(0, 7);
  const months = new Map();
  for (let m = first; m <= end.slice(0, 7); m = nextMonth(m)) months.set(m, blank());
  for (const [day, d] of Object.entries(data.days)) if (months.has(day.slice(0, 7)) && day >= back(end, 364)) add(months.get(day.slice(0, 7)), d);
  for (const [m, d] of Object.entries(data.months)) if (months.has(m)) add(months.get(m), d);
  const name = (m) => new Date(m + '-15T12:00:00Z').toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
  return [...months].map(([m, d]) => ({ label: `${name(m)} ${m.slice(0, 4)}`, short: name(m), d }));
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
  history.replaceState(null, '', '#' + k);
  render();
}

const fmt = (n) => n.toLocaleString('en-US');

function tile(label, n) {
  return h('div', { class: 'st-tile' }, h('span', { class: 'st-n' }, fmt(n)), h('span', { class: 'st-label' }, label));
}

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
    const g = s('g', { class: 'st-col' }, s('title', {}, `${b.label}: ${fmt(b.d.new)}`));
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
    h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c, i) => h('td', { class: i ? 'n' : '' }, i ? fmt(c) : c))))));
}

function render() {
  const head = h('div', { class: 'bar' }, h('h1', {}, 'Site numbers'), h('span', { class: 'grow' }),
    h('div', { class: 'st-ranges' }, RANGES.map(([k, label]) => h('button', { type: 'button', 'aria-pressed': String(k === range), onclick: () => pick(k) }, label))),
    data ? h('button', { type: 'button', onclick: download }, 'Download') : null);
  if (problem) return app.replaceChildren(head, h('p', { class: 'st-problem' }, problem));
  if (!data) return app.replaceChildren(head);

  const list = buckets();
  const all = list.reduce((a, b) => add(a, b.d), blank());

  // Song Videos: the cards' own videos (played on /videos/) and the player pages.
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

  // Opened: the game's page. Played: each round started, Again included (counted since Dec 23, 2026).
  const games = GAMES.map((g) => { const p = `/games/${g.id}/`; return { name: g.name, open: all.v[p] || 0, play: all.play[p] || 0, done: all.done[p] || 0 }; })
    .filter((g) => g.open || g.play || g.done);
  const byCount = (a, b) => b.open - a.open || b.done - a.done || a.name.localeCompare(b.name);

  const pages = Object.entries(all.v).sort((a, b) => b[1] - a[1])
    .map(([p, n]) => [PAGES[p] || videoTitles.get(p) || GAMES.find((g) => p === `/games/${g.id}/`)?.name || p, n]);

  const visits = sum(all.v);
  const devices = DEVICES.map(([k, name]) => [name, all.dev[k] || 0]).filter(([, n]) => n);
  if (all.app) devices.push(['Opened as an app', all.app]);

  app.replaceChildren(head,
    h('div', { class: 'st-tiles' },
      tile('Visitors', all.new),
      tile('Page visits', visits),
      tile('Videos watched to the end', [...videos.values()].reduce((a, v) => a + v.done, 0)),
      tile('Games played to the end', games.reduce((a, g) => a + g.done, 0))),
    h('section', { class: 'st-card' }, h('h2', {}, range === '365' ? 'Visitors each month' : 'Visitors each day'), chart(list)),
    h('div', { class: 'st-cols' },
      h('section', { class: 'st-card' }, h('h2', {}, 'Song Videos'),
        table(['Video', 'Opened', 'To the end'], [...videos.values()].sort(byCount).map((v) => [v.name, v.open, v.done]))),
      h('section', { class: 'st-card' }, h('h2', {}, 'Games'),
        table(['Game', 'Opened', 'Played', 'To the end'], games.sort(byCount).map((g) => [g.name, g.open, g.play, g.done]))),
      h('section', { class: 'st-card' }, h('h2', {}, 'Pages'), table(['Page', 'Visits'], pages)),
      h('section', { class: 'st-card' }, h('h2', {}, 'Devices'), table(['', 'Visits'], devices))));
}

render();
load();
loadTitles();
