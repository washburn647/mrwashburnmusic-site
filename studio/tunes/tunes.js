/* Name That Tune's songs (/studio/tunes/): Copy Cat's, each on or off, and Kyle's own, added from
   MusicXML files (melody.js finds the tune in one) or from Notation Station (../notation/from.js;
   one that's here already is brought up to date), each with its name, a picture, how much of
   it Mookie plays first (its opening, in notes) and how fast. Kept on this device as a draft
   until "Publish to site" puts them in the game (/api/live/tunes.json, see worker/index.js;
   games/name-that-tune/tunes.js says what a song is). ▶ plays a song's opening here; Try opens
   the game with these songs, on though it's coming soon. */

import { h, confirmButton } from '../dom.js';
import { readPieceFile, parseXML } from '/lesson/score.js';
import * as samples from '/assets/sounds/samples.js';
import { LIMITS, TRY, all, clean, cleanPic, cleanTune, fetchTunes, slug } from '/games/name-that-tune/tunes.js';
import { TRY as TRY_OPTIONS, complete, fetchSite } from '/games/options.js';
import { sameTune } from '/notation/from.js';
import { pickTune, origin } from '../notation/from.js';
import { melody } from './melody.js';

const DRAFT = 'tunes-draft';
const PICS = ['🎵', '🎶', '⭐', '🌙', '☀️', '🌈', '❄️', '🌧️', '🌻', '🌳', '🍎', '🍞', '🎂', '🎈', '🎁', '🎄', '🎃', '🏠',
  '🚂', '🚌', '🚣', '⛵', '🚀', '🐑', '🐄', '🐷', '🐓', '🦆', '🐸', '🐟', '🐝', '🦋', '🐛', '🕷️', '🐭', '🐱', '🐶', '🐻',
  '🐵', '🐘', '🦁', '🐴', '👑', '🥁', '🎻', '🎺', '🔔', '❤️'];
const EMPTY = { off: [], tunes: [] };
const app = document.getElementById('app');
let site = EMPTY;
let data = null;
let status = '';
let options = complete();
let picking = null;     // the song whose pictures are showing
let player = null;      // the opening playing: { id, stop }

const same = () => JSON.stringify(data) === JSON.stringify(site);

function loadDraft() {
  try {
    const c = clean(JSON.parse(localStorage.getItem(DRAFT)));
    return typeof c === 'object' ? c : null;
  } catch {
    return null;
  }
}

function keep() {
  try {
    if (same()) localStorage.removeItem(DRAFT);
    else localStorage.setItem(DRAFT, JSON.stringify(data));
  } catch { /* not kept */ }
}

function change(fn, redraw = true) {
  fn();
  status = '';
  keep();
  if (redraw) draw();
  else drawStatus();
}

const mine = (id) => data.tunes.find((t) => t.id === id);

/* ---- Adding songs ---- */

function freeId(name) {
  const base = slug(name);
  const taken = new Set(all(data).map((t) => t.id));
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base.slice(0, 36)}-${n}`;
  return id;
}

async function add(files) {
  const added = [];
  const updated = [];
  const bad = [];
  for (const f of files) {
    try {
      const was = data.tunes.find((t) => sameTune(t.from, f.from));
      if (!was && data.tunes.length >= LIMITS.tunes) throw new Error(`there are already ${LIMITS.tunes}`);
      const m = melody(parseXML(await readPieceFile(f)));
      const name = (m.name || f.name.replace(/\.(musicxml|xml|mxl)$/i, '')).slice(0, LIMITS.name);
      // One that's here already gets the notes, and keeps the rest as Kyle has set it.
      const t = cleanTune({ ...(was || { id: freeId(name), name, pic: '🎵', on: true, bpm: m.bpm, open: m.open }), notes: m.notes, from: f.from });
      if (!t) throw new Error('no tune in it');
      if (was) Object.assign(was, t); else data.tunes.push(t);
      (was ? updated : added).push(t.name);
    } catch (err) {
      bad.push(`${f.name} (${err.message})`);
    }
  }
  status = [added.length ? `Added ${added.join(', ')}.` : '', updated.length ? `Updated ${updated.join(', ')}.` : '', bad.length ? `Couldn't read ${bad.join(', ')}.` : ''].join(' ').trim();
  keep();
  draw();
}

/* ---- Hearing a song's opening ---- */

let ctx = null;
async function play(t) {
  const was = player?.id;
  player?.stop();
  player = null;
  if (was === t.id) { draw(); return; }
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    samples.setup(ctx, ctx.destination);
  }
  ctx.resume();
  const notes = t.notes.slice(0, t.open);
  const ms = notes.map(([m]) => m).filter(Boolean);
  const me = { id: t.id, stop: () => {} };
  player = me;
  draw();
  const inst = await samples.instrument('piano', { lo: Math.min(...ms), hi: Math.max(...ms) });
  if (player !== me) return;
  const spb = 60 / t.bpm;
  const t0 = ctx.currentTime + 0.05;
  const stops = [];
  let at = 0;
  for (const [m, b] of notes) {
    if (m) stops.push(inst.note(m, t0 + at * spb, Math.max(0.2, b * spb * 0.92), { vol: 0.3 }));
    at += b;
  }
  const timer = setTimeout(() => { if (player === me) { player = null; draw(); } }, at * spb * 1000 + 300);
  me.stop = () => { clearTimeout(timer); for (const s of stops) s?.(); };
}

/* ---- Controls; each has a key, so it keeps the focus when the page draws again ---- */

function toggle(on, label, set, k) {
  return h('button', { class: 'switch', role: 'switch', 'aria-checked': String(on), 'aria-label': label, dataset: { k }, onclick: () => set(!on) });
}

function stepper(n, min, max, step, set, k, label) {
  return h('span', { class: 'stepper', role: 'group', 'aria-label': label },
    h('button', { 'aria-label': 'Less', disabled: n <= min, dataset: { k: `${k}.less` }, onclick: () => set(Math.max(min, n - step)) }, '−'),
    h('output', {}, String(n)),
    h('button', { 'aria-label': 'More', disabled: n >= max, dataset: { k: `${k}.more` }, onclick: () => set(Math.min(max, n + step)) }, '+'));
}

function row(t) {
  const own = !!mine(t.id);
  const k = `tune.${t.id}`;
  const playingNow = player?.id === t.id;
  const setOn = (on) => change(() => {
    if (own) mine(t.id).on = on;
    else data.off = on ? data.off.filter((id) => id !== t.id) : [...data.off, t.id];
  });
  const set = (patch, redraw = true) => change(() => Object.assign(mine(t.id), patch), redraw);
  return h('section', { class: `card tn-tune${t.on ? '' : ' off'}`, dataset: { tune: t.id } },
    h('div', { class: 'tn-head' },
      own ? h('button', { class: 'tn-pic', 'aria-label': 'Picture', 'aria-expanded': String(picking === t.id), dataset: { k: `${k}.pic` },
        onclick: () => { picking = picking === t.id ? null : t.id; draw(); } }, t.pic)
        : h('span', { class: 'tn-pic' }, t.pic),
      own ? h('input', { class: 'tn-name', value: t.name, maxLength: LIMITS.name, 'aria-label': 'Name', dataset: { k: `${k}.name` },
        oninput: (e) => { if (e.target.value.trim()) set({ name: e.target.value.replace(/\s+/g, ' ').trim() }, false); } })
        : h('span', { class: 'tn-name' }, t.name),
      h('button', { class: 'icon tn-play', 'aria-label': playingNow ? 'Stop' : 'Play', dataset: { k: `${k}.play` }, onclick: () => play(t) }, playingNow ? '■' : '▶'),
      toggle(t.on, t.name, setOn, `${k}.on`),
      own ? confirmButton('Delete', 'Sure?', () => change(() => { data.tunes = data.tunes.filter((x) => x.id !== t.id); })) : null),
    own ? h('div', { class: 'tn-more' },
      h('span', { class: 'tn-set' }, h('span', {}, 'Opening'), stepper(t.open, 2, t.notes.length, 1, (v) => set({ open: v }), `${k}.open`, `${t.name}: opening`)),
      h('span', { class: 'tn-set' }, h('span', {}, 'Speed'), stepper(t.bpm, LIMITS.bpm[0], LIMITS.bpm[1], 5, (v) => set({ bpm: v }), `${k}.bpm`, `${t.name}: speed`)),
      t.from ? origin(t.from, (f) => add([f])) : null) : null,
    own && picking === t.id ? h('div', { class: 'tn-pics' },
      PICS.map((p) => h('button', { class: `tn-pick${p === t.pic ? ' on' : ''}`, 'aria-pressed': String(p === t.pic), dataset: { k: `${k}.pic.${p}` },
        onclick: () => { picking = null; set({ pic: p }); } }, p)),
      h('input', { class: 'tn-emoji', 'aria-label': 'Another picture', placeholder: 'Emoji', maxLength: LIMITS.pic,
        onchange: (e) => { const p = cleanPic(e.target.value); if (p !== '🎵' || e.target.value.trim() === '🎵') { picking = null; set({ pic: p }); } } })) : null);
}

/* ---- The page ---- */

const statusEl = h('p', { class: 'status' });
const list = h('div', { class: 'tn-list' });

function drawStatus() {
  const draft = !same();
  statusEl.className = `status${draft ? ' draft' : ''}`;
  statusEl.textContent = status || (draft ? 'Songs changed here are only on this device until you Publish to site.' : 'Songs match the site.');
}

function draw() {
  const k = document.activeElement?.dataset?.k;
  list.replaceChildren(...all(data).map(row));
  if (k) list.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus();
  drawStatus();
}

/* Try: the game with these songs, on even if it isn't yet, in a new tab (?try). */
function tryIt() {
  try {
    localStorage.setItem(TRY, JSON.stringify(data));
    localStorage.setItem(TRY_OPTIONS, JSON.stringify({ ...options, 'name-that-tune': { ...options['name-that-tune'], on: true, soon: false } }));
  } catch { /* it plays the site's */ }
}

async function publish(e) {
  const btn = e.currentTarget;
  btn.disabled = true;
  btn.textContent = 'Publishing…';
  try {
    const r = await fetch('/studio/api/live/tunes', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    if (r.status === 401) throw new Error('your sign-in ran out. Reload the page and try again');
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `the site said ${r.status}`);
    site = structuredClone(data);
    keep();
    status = 'Published. Players get these songs the next time they open the game.';
  } catch (err) {
    status = `Couldn't publish: ${err.message}`;
  }
  btn.disabled = false;
  btn.textContent = 'Publish to site';
  drawStatus();
}

async function start() {
  const [tunes, opts] = await Promise.all([fetchTunes(), fetchSite()]);
  site = tunes || EMPTY;
  options = complete(opts);
  data = loadDraft() || structuredClone(site);
  const files = h('input', { type: 'file', accept: '.musicxml,.xml,.mxl', multiple: true, hidden: true,
    onchange: (e) => { add([...e.target.files]); e.target.value = ''; } });
  app.replaceChildren(
    h('div', { class: 'bar' },
      h('h1', { class: 'grow' }, 'Name That Tune'),
      h('a', { class: 'button', href: '/games/name-that-tune/?try', target: '_blank', onclick: tryIt }, 'Try'),
      h('button', { class: 'primary', onclick: publish }, 'Publish to site')),
    statusEl,
    h('div', { class: 'tn-add' }, h('button', { onclick: () => files.click() }, 'Add from MusicXML'), files,
      h('button', { onclick: async () => { const f = await pickTune(); if (f) add([f]); } }, 'Add from Notation Station')),
    list);
  draw();
}

start();
