/* The Old Time Corner in the studio (see /oldtime/ and oldtime/README.md).
   - Tunes: add, rename, move, hide (published but not shown), delete.
     The row of tunes sorts by Kyle's order, by key (then A to Z) or A to Z, marks what each still
     needs (recordings, sheet music, chords), and can show only those (VIEW_KEY, this device).
   - Recordings: one MP3 for each instrument, all from the same session (they start together
     and run the same length). Upload sends it right away (/studio/api/live/oldtime/<id>.mp3);
     it plays on the site once the tunes are published with it. Each one's slider is where its
     slider starts on the site.
   - Parts: a name (A, B, C, A2...) and its chords, a measure each, with | between measures
     ("D | D | G | D A"; one chord a measure can go with just spaces), a line for each phrase,
     and the rest that text.js reads (% for the measure before, D / / A for beats, 3/4 D for a
     measure of its own length, ×2). Form: the parts in the order they're played ("AABB ×3",
     "(AABB)×2 C").
   - Timing: the tempo, the beats in a measure and the first downbeat (Now: the time playing),
     or Tap the measures: it plays from the start, and Kyle taps each downbeat. Tap from here
     keeps the measures tapped before where the player is, and taps on from there. Click plays the
     beats over the recordings, and the chords light up as they go, to check them by.
   - Sheet music: a MusicXML file (or .mxl), uploaded right away like the recordings. A part's
     Measures say which measures of it are that part's, when they aren't simply the next ones
     (first and second endings: a part for each, A and A2). From Notation Station
     (../notation/from.js) brings one of Kyle's tunes, with whatever isn't here yet: the title, the
     key, and the parts, chords and form (tune.js), for him to check. Update, once he has changed
     the tune, does the same for what's still as the tune had it. When the parts aren't the
     tune's, Fill in from the tune makes them so. Notation Station sends one here itself
     (#piece=<id>, and &to=<a tune here> for one that's here already), and links to a tune (#<id>).
   - Kept on this device as a draft; "Publish to site" puts it on the site right away
     (/api/live/oldtime.json, checked by cleanOldTime in oldtime/clean.js); Try opens the page
     with the draft (?try); "Download" saves oldtime.json, the file tools/pull_live.py writes.
   - Record (record.js): Kyle records the tune rep by rep along with its chords, and picks each
     instrument's intro, keepers and outro; Use these takes uploads them and gives the tune its reps:
     its timing is the recording's, and the preview plays every rep once, in order. */

import { h, confirmButton } from '../dom.js';
import { INSTRUMENTS, NAMES, DEFAULT_LEVEL, BEATS, PART, TRY, cleanOldTime, fileSrc, byKey } from '../../oldtime/clean.js';
import { measures, barTimes, beatList, beatsOf, tappedBpm, where, scoreMap, beatTimes, rangeText } from '../../oldtime/timing.js';
import { Mixer } from '../../oldtime/player.js';
import { chart } from '../../oldtime/chart.js';
import { readPieceFile, slimXML, parseXML } from '/lesson/score.js';
import { fromXML } from '/notation/read.js';
import { partOf, chordsText, badMeasures, formIn, formText } from './text.js';
import { partsOf, formFor } from './tune.js';
import { pickTune, tuneFile, origin, live } from '../notation/from.js';
import { timed, slotAt } from '../../oldtime/reps.js';
import { recorder } from './record.js';
import { chordTune, onceOf } from './cut.js';
import { moveTakes } from './takes.js';

const app = document.getElementById('app');
const DRAFT_KEY = 'studio-oldtime-draft';
const PICK_KEY = 'studio-oldtime-tune';
const VIEW_KEY = 'studio-oldtime-view';     // how the row of tunes is sorted and which it shows (this device)
const KEYS = ['id', 'title', 'key', 'bpm', 'beats', 'start', 'reps', 'bars', 'secs', 'stems', 'mix', 'parts', 'form', 'score', 'from', 'hidden'];

let site = null;      // what is on the site now
let draft = null;     // what is being edited
let pick = load(PICK_KEY) || '';
let status = '';
let fresh = null;     // aria-label to focus after the next render
const mixer = new Mixer();
let loaded = null;    // the recordings the player has (their files, as JSON)
let ready = false;
let lens = {};        // each recording's length, once loaded
let board = null;     // the preview's form and chords (chart.js)
let plan = null;      // the preview's measure and beat times
let tapping = null;   // while tapping: { kept (the measures kept from before), taps (the downbeats tapped) }
let clickOn = false;
let dragging = false;
let typing = null;    // a field being typed in (or a slider held), not changed yet
let later = false;    // a redraw put off till then

/* A redraw while Kyle types would lose what he typed: it waits for the field's change. */
app.addEventListener('input', (e) => { if (e.target.matches('input:not([type=file]), textarea')) typing = e.target; });
app.addEventListener('change', () => { typing = null; }, true);
app.addEventListener('focusout', (e) => {
  if (e.target !== typing) return;
  typing = null;
  if (later) setTimeout(render);
});

function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function save(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
const clone = (o) => JSON.parse(JSON.stringify(o));
const round = (n, k = 100) => Math.round(n * k) / k;
const time = (s) => { s = Math.max(0, Math.floor(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/* A tune as the site has it: its keys in order, nothing empty. */
function packTune(t) {
  const o = {};
  for (const k of KEYS) {
    let v = t[k];
    if (v === undefined || v === null || v === '' || v === false) continue;
    if (k === 'stems') v = Object.fromEntries(INSTRUMENTS.filter((i) => t.stems[i]).map((i) => [i, t.stems[i]]));
    if (k === 'mix') {
      v = Object.fromEntries(INSTRUMENTS.filter((i) => t.stems[i] && v[i] != null && v[i] !== DEFAULT_LEVEL).map((i) => [i, v[i]]));
      if (!Object.keys(v).length) continue;
    }
    if (k === 'bars' && !(Array.isArray(v) && v.length >= 2)) continue;
    if (k === 'parts') {
      v = v.map((p) => {
        const o = { name: p.name, chords: p.chords };
        if (p.rows?.length > 1 && p.rows.reduce((a, b) => a + b, 0) === p.chords.length) o.rows = p.rows;
        if (p.score) o.score = p.score;
        return o;
      });
    }
    if (k === 'title' || k === 'key') v = v.trim();
    if (v === '') continue;
    o[k] = v;
  }
  return o;
}
const packed = (d) => ({ tunes: d.tunes.map(packTune) });
const same = (a, b) => JSON.stringify(packed(a)) === JSON.stringify(packed(b));
const keep = () => save(DRAFT_KEY, same(draft, site) ? null : JSON.stringify(draft));
const current = () => draft?.tunes.find((t) => t.id === pick) || null;

/* ---------- What a tune still needs ---------- */

function problems(t) {
  const out = [];
  if (!t.title.trim()) out.push('Needs a title');
  if (!INSTRUMENTS.some((i) => t.stems[i])) out.push('Needs a recording');
  const names = new Set();
  let badName = false;
  for (const p of t.parts) {
    if (!PART.test(p.name) || names.has(p.name)) badName = true;
    names.add(p.name);
  }
  if (!t.parts.length) out.push('Needs a part');
  if (badName) out.push('Each part needs its own name (A, B, C, A2…)');
  if (t.parts.some((p) => !p.chords.length)) out.push('Each part needs its chords');
  for (const p of t.parts) {
    const bad = badMeasures(p.chords);
    if (bad.length) out.push(`Part ${p.name}: measure ${bad.join(', ')} can't be read (a length is 1/4 to 16/4, and up to 16 beats)`);
  }
  if (!t.form.length) out.push('Needs its form');
  else {
    const missing = [...new Set(t.form.filter((n) => !names.has(n)))];
    if (missing.length) out.push(`The form has ${missing.join(', ')}, and there's no part ${missing.length > 1 ? 'by those names' : 'by that name'}`);
  }
  if (!(t.bpm >= 30 && t.bpm <= 320)) out.push('Needs a tempo (30 to 320)');
  if (t.secs && t.start > t.secs) out.push('The first downbeat is after the end');
  if (!out.length) {
    const r = cleanOldTime({ tunes: [packTune(t)] });
    if (typeof r === 'string') out.push(r);
  }
  return out;
}

/* What a tune is still missing, for the row of tunes: its recordings, its sheet music, its chords. */
const NEEDS = { rec: 'Recording', score: 'Sheet music', chords: 'Chords' };
const needs = (t) => ({
  rec: !INSTRUMENTS.some((i) => t.stems[i]),
  score: !t.score,
  chords: !t.parts.length || t.parts.some((p) => !p.chords.length),
});

/* ---------- The row of tunes: sorted Kyle's way (own), by key and then A to Z, or A to Z; all of
   them, or those that need one thing ---------- */

const SORTS = { own: 'Your order', key: 'Key', az: 'A–Z' };
let view = { sort: 'own', show: 'all' };
try { view = { ...view, ...JSON.parse(load(VIEW_KEY) || '{}') }; } catch (e) {}
const setView = (k, v) => { view[k] = v; save(VIEW_KEY, JSON.stringify(view)); render(); };
const byTitle = (a, b) => (a.title.trim() || '~').localeCompare(b.title.trim() || '~', undefined, { sensitivity: 'base', numeric: true });

/* [{ key (a heading, or none), tunes }] */
function rows() {
  const all = draft.tunes.filter((t) => view.show === 'all' || needs(t)[view.show]);
  if (view.sort === 'key') return byKey(all).map(({ key, tunes }) => ({ key: key || '?', tunes: tunes.sort(byTitle) }));
  return [{ tunes: view.sort === 'az' ? [...all].sort(byTitle) : all }];
}

function tabsBox(t) {
  const marks = (x) => {
    const n = needs(x), on = Object.keys(NEEDS).filter((k) => n[k]);
    return on.length ? h('span', { class: 'needs', 'aria-label': `Needs ${on.map((k) => NEEDS[k].toLowerCase()).join(', ')}` }, on.map((k) => h('i', { class: `need-${k}`, title: `Needs ${NEEDS[k].toLowerCase()}` }))) : null;
  };
  const count = (k) => draft.tunes.filter((x) => needs(x)[k]).length;
  return [
    h('div', { class: 'tab-view' },
      h('span', { class: 'muted' }, 'Sort'),
      h('div', { class: 'seg small' }, Object.entries(SORTS).map(([k, name]) => h('button', { class: view.sort === k ? 'on' : '', 'aria-pressed': String(view.sort === k), onclick: () => setView('sort', k) }, name))),
      h('span', { class: 'muted' }, 'Show'),
      h('div', { class: 'seg small' },
        h('button', { class: view.show === 'all' ? 'on' : '', 'aria-pressed': String(view.show === 'all'), onclick: () => setView('show', 'all') }, 'All'),
        Object.entries(NEEDS).map(([k, name]) => h('button', { class: view.show === k ? 'on' : '', 'aria-pressed': String(view.show === k), onclick: () => setView('show', k) },
          h('i', { class: `need-${k}` }), `No ${name.toLowerCase()} (${count(k)})`)))),
    h('div', { class: 'seg tabs' },
      rows().flatMap(({ key, tunes }) => {
        const tabs = tunes.map((x) => h('button', { class: (x === t ? 'on' : '') + (x.hidden ? ' hid' : ''), dataset: { tune: x.id }, onclick: () => choose(x.id) }, x.title.trim() || 'New tune', marks(x)));
        return key ? [h('div', { class: 'tab-group' }, h('span', { class: 'tab-key' }, key), tabs)] : tabs;
      }),
      h('button', { class: 'add', 'aria-label': 'New tune', title: 'New tune', onclick: () => { if (view.show !== 'all') view.show = 'all'; addTune(); } }, '+')),
  ];
}

/* ---------- Loading and publishing ---------- */

async function getJson(u) {
  try {
    const r = await fetch(u, { cache: 'no-store' });
    if (r.ok) return await r.json();
  } catch (e) {}
  return null;
}

function unpacked(d) {
  return {
    tunes: (d?.tunes || []).map((t) => ({
      ...clone(t), key: t.key || '', stems: { ...t.stems }, mix: { ...(t.mix || {}) },
      parts: t.parts.map((p) => ({ name: p.name, chords: [...p.chords], rows: [...(p.rows || [])], score: p.score || '' })),
    })),
  };
}

async function start() {
  const live = await getJson('/api/live/oldtime.json');
  site = unpacked(live || (await getJson('/oldtime/oldtime.json')) || { tunes: [] });
  let mine = null;
  try { mine = JSON.parse(load(DRAFT_KEY) || 'null'); } catch (e) {}
  draft = mine && Array.isArray(mine.tunes) ? mine : clone(site);
  const hash = location.hash.slice(1), sent = new URLSearchParams(hash);
  if (draft.tunes.some((t) => t.id === hash)) choose(hash);
  if (!current()) pick = draft.tunes[0]?.id || '';
  render();
  if (sent.has('piece')) {
    history.replaceState(null, '', location.pathname);     // once, however often the page is loaded
    await take(sent.get('piece'), sent.get('to'));
  }
}

/* A tune sent from Notation Station, for one that's here (to) or as a new one. */
async function take(id, to) {
  const file = await tuneFile(id);
  if (!file) { status = 'That tune isn’t on this device yet'; render(); return; }
  if (draft.tunes.some((t) => t.id === to)) choose(to); else addTune();
  const t = current();
  await addScore(t, file);
  if (t.score || to) return;
  const why = status;           // it couldn't be uploaded: no empty tune is left behind
  deleteTune(t);
  status = why;
  render();
}

async function publish() {
  const body = packed(draft);
  status = 'Publishing…';
  render();
  try {
    const r = await fetch('/studio/api/live/oldtime', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) {
      let why = '';
      try { why = (await r.json()).error || ''; } catch (e) {}
      throw new Error(r.status === 401 ? 'Sign in again' : r.status === 409 ? 'A recording or sheet music isn’t uploaded. Upload it again.' : `Could not publish (${why || r.status})`);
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
  const a = h('a', { href: URL.createObjectURL(blob), download: 'oldtime.json' });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* Try: the page with this draft, in a new tab. */
function tryIt() {
  try { localStorage.setItem(TRY, JSON.stringify(packed(draft))); } catch (e) { /* it shows the site's */ }
}

function changed() { keep(); status = ''; render(); }

/* An upload: the file it will be on the site, or an error. */
async function upload(body, ext, type) {
  const id = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const r = await fetch(`/studio/api/live/oldtime/${id}.${ext}`, { method: 'PUT', headers: { 'Content-Type': type }, body });
  if (!r.ok) {
    let why = '';
    try { why = (await r.json()).error || ''; } catch (e) {}
    throw new Error(r.status === 401 ? 'Sign in again' : `Could not upload (${why || r.status})`);
  }
  return `/api/live/oldtime/${id}.${ext}`;
}

/* ---------- Tunes ---------- */

function slug(s) {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 56) || 'tune';
}

function freeId(title, t) {
  const taken = new Set([...draft.tunes, ...site.tunes].filter((x) => x !== t).map((x) => x.id));
  let id = slug(title), n = 2;
  while (taken.has(id)) id = `${slug(title)}-${n++}`;
  return id;
}

function addTune() {
  const t = {
    id: '', title: '', key: '', bpm: 100, beats: 2, start: 0, secs: 0, stems: {}, mix: {},
    parts: [{ name: 'A', chords: [], rows: [], score: '' }, { name: 'B', chords: [], rows: [], score: '' }],
    form: ['A', 'A', 'B', 'B', 'A', 'A', 'B', 'B', 'A', 'A', 'B', 'B'],
  };
  t.id = freeId('new-tune', t);
  draft.tunes.push(t);
  pick = t.id;
  save(PICK_KEY, pick);
  fresh = 'Title';
  changed();
}

/* A tune that isn't on the site yet takes its link from its title. */
function retitle(t, title) {
  t.title = title;
  if (!site.tunes.some((x) => x.id === t.id) && title.trim()) {
    const was = t.id;
    t.id = freeId(title, t);
    if (t.id !== was) moveTakes(was, t.id).catch(() => {});
    pick = t.id;
    save(PICK_KEY, pick);
  }
  changed();
}

function moveTune(t, by) {
  const i = draft.tunes.indexOf(t), j = i + by;
  if (j < 0 || j >= draft.tunes.length) return;
  [draft.tunes[i], draft.tunes[j]] = [draft.tunes[j], draft.tunes[i]];
  fresh = by < 0 ? 'Move tune left' : 'Move tune right';
  changed();
}

function deleteTune(t) {
  draft.tunes = draft.tunes.filter((x) => x !== t);
  pick = draft.tunes[0]?.id || '';
  save(PICK_KEY, pick);
  changed();
}

function choose(id) {
  pick = id;
  save(PICK_KEY, id);
  tapping = null;
  render();
}

/* ---------- Recordings ---------- */

function secsOf(file) {
  return new Promise((resolve) => {
    const a = new Audio();
    const url = URL.createObjectURL(file);
    const done = (v) => { URL.revokeObjectURL(url); resolve(v); };
    a.preload = 'metadata';
    a.onloadedmetadata = () => done(Number.isFinite(a.duration) ? round(a.duration) : 0);
    a.onerror = () => done(0);
    a.src = url;
  });
}

async function addStem(t, inst, file) {
  if (!file) return;
  if (!/\.mp3$/i.test(file.name) && file.type !== 'audio/mpeg') { status = 'Choose an MP3'; render(); return; }
  if (file.size > 30 * 1024 * 1024) { status = 'That file is over 30 MB'; render(); return; }
  status = `Uploading the ${NAMES[inst].toLowerCase()}…`;
  render();
  try {
    const secs = await secsOf(file);
    t.stems[inst] = await upload(file, 'mp3', 'audio/mpeg');
    if (secs) t.secs = Math.max(secs, ...INSTRUMENTS.filter((i) => i !== inst && t.stems[i] && lens[i]).map((i) => round(lens[i])));
    keep();
    status = '';
  } catch (e) {
    status = e.message;
  }
  render();
}

function removeStem(t, inst) {
  delete t.stems[inst];
  if (t.mix) delete t.mix[inst];
  if (t.reps) delete t.reps.keep[inst];
  if (t.reps && !Object.keys(t.stems).length) delete t.reps;
  changed();
}

/* Record it rep by rep (record.js), along with its chords once through the form, and the tune too
   when its sheet music is that once through. */
const playable = (t) => t.form.length && t.bpm >= 30 && t.parts.some((p) => p.chords.length);
async function recordTune(t) {
  let tune = chordTune(t), melody = false;
  if (t.score) {
    status = 'Getting the tune ready…';
    render();
    const got = await tuneIn(t.score);
    if (got && String(partsOf(got).form) === String(onceOf(t.form))) { tune = got; melody = true; }
    status = '';
    render();
  }
  tune.tempo = Math.round(t.bpm);
  recorder({ id: t.id, title: t.title, tune, melody, prev: t.reps && Object.keys(t.stems).length ? { len: t.reps.len, start: t.start } : null, done: (got) => {
    if (got.merge && t.reps) {
      // The instruments sent take their places; the others stay as they were.
      const off = { ...t.reps.off };
      for (const inst of Object.keys(got.stems)) delete off[inst];
      got.reps = { ...got.reps, keep: { ...t.reps.keep, ...got.reps.keep }, tail: Math.max(t.reps.tail || 0, got.reps.tail), ...(Object.keys(off).length ? { off } : {}) };
      got.stems = { ...t.stems, ...got.stems };
      got.secs = Math.max(t.secs || 0, got.secs);
    }
    Object.assign(t, { stems: got.stems, reps: got.reps, start: got.start, bpm: got.bpm, secs: got.secs, form: onceOf(t.form) });
    delete t.bars;
    keep();
    status = 'Recorded: check it, then Publish';
    render();
  } });
}

function setMix(t, inst, v) {
  t.mix = { ...(t.mix || {}), [inst]: round(v) };
  changed();
}

/* ---------- Parts ---------- */

function addPart(t) {
  const used = new Set(t.parts.map((p) => p.name));
  const name = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].find((n) => !used.has(n)) || 'Z';
  t.parts.push({ name, chords: [], rows: [], score: '' });
  fresh = `Chords, part ${name}`;
  changed();
}

function renamePart(t, p, raw) {
  const name = raw.trim().toUpperCase();
  if (PART.test(name) && !t.parts.some((x) => x !== p && x.name === name)) t.form = t.form.map((n) => (n === p.name ? name : n));
  p.name = name;
  changed();
}

function removePart(t, p) {
  t.parts = t.parts.filter((x) => x !== p);
  t.form = t.form.filter((n) => n !== p.name);
  changed();
}

/* The sheet music measures a part has when its own box is empty. */
function scoreDefault(t, p) {
  const map = scoreMap({ ...t, parts: t.parts.map((x) => (x === p ? { ...x, score: '' } : x)) });
  return rangeText(map[p.name] || []);
}

/* ---------- Sheet music ---------- */

async function addScore(t, file) {
  if (!file) return;
  status = 'Uploading the sheet music…';
  render();
  try {
    const was = file.tune && t.from ? await tuneIn(t.score) : null;
    let text;
    try { text = slimXML(await readPieceFile(file)); } catch (e) { throw new Error('That isn’t a MusicXML file'); }
    if (text.length > 4 * 1024 * 1024) throw new Error('That file is over 4 MB');
    t.score = await upload(new Blob([text], { type: 'application/vnd.recordare.musicxml+xml' }), 'musicxml', 'application/vnd.recordare.musicxml+xml');
    t.from = file.from || '';
    if (file.tune) takeFrom(t, file.tune, was);
    keep();
    status = '';
  } catch (e) {
    status = e.message;
  }
  render();
}

/* Notation Station's tune in some sheet music, or null. */
const tuneIn = (score) => fetch(fileSrc(score)).then((r) => r.text()).then((x) => fromXML(parseXML(x)).tune).catch(() => null);

/* The title, key, parts and form from Kyle's tune in Notation Station, where there's nothing here
   yet or it's still what the tune had when it last came (was). What he has changed here stays. */
function takeFrom(t, tune, was) {
  const now = partsOf(tune), then = was && partsOf(was);
  if (!t.key || t.key === then?.key) t.key = now.key;
  if (!t.parts.some((p) => p.chords.length) || (then && plays(t, then))) fillIn(t, now);
  if (!t.title.trim() || (tune.title && t.title === was?.title)) retitle(t, tune.title);
}
const partsText = ({ beats, parts }) => JSON.stringify(packTune({ beats, parts }));
/* Does it have these parts, chords and form (partsOf)? */
const plays = (t, got) => partsText(t) === partsText(got) && formFor(t.form, got.form) === t.form;
function fillIn(t, { parts, beats, form }) {
  Object.assign(t, { parts, beats, form: formFor(t.form, form) });
}

const fromStation = async (t) => { const f = await pickTune(); if (f) addScore(t, f); };

function removeScore(t) {
  t.score = t.from = '';
  for (const p of t.parts) p.score = '';
  changed();
}

/* ---------- The preview: playing, the click, tapping ---------- */

async function prepare(t) {
  const files = t ? Object.fromEntries(INSTRUMENTS.filter((i) => t.stems[i]).map((i) => [i, fileSrc(t.stems[i])])) : {};
  const key = JSON.stringify(files);
  if (key === loaded) return;
  loaded = key;
  stopClicks();
  mixer.stop();
  mixer.pos = 0;
  ready = false;
  lens = {};
  if (!Object.keys(files).length) return;
  const got = await mixer.load(files);
  if (key !== loaded || !got) return;
  ready = got.length > 0;
  lens = Object.fromEntries(got.map((i) => [i, mixer.lens[i]]));
  const tune = current();
  if (tune && ready && Math.abs(mixer.duration - tune.secs) > 0.05) {
    tune.secs = round(mixer.duration);
    keep();
  }
  render();
}

function levelsOf(t) {
  for (const i of INSTRUMENTS) mixer.level(i, t.mix?.[i] ?? DEFAULT_LEVEL);
}

function play() {
  const t = current();
  if (!ready || !t) return;
  levelsOf(t);
  mixer.play();
  clickFrom();
  render();
  follow();
}

function pause() {
  mixer.pause();
  stopClicks();
  render();
}

function go(s) {
  mixer.seek(s);
  stopClicks();
  clickFrom();
  follow(true);
}

mixer.onended = () => {
  stopClicks();
  if (tapping) doneTapping();
  else render();
};

let frame = 0;
let litAt = -2;
const n = (p) => p.times.length - 1;
function follow(jump = false) {
  cancelAnimationFrame(frame);
  const now = mixer.time();
  const seek = document.getElementById('p-seek');
  if (seek && !dragging) seek.value = String(now);
  const at = document.getElementById('p-at');
  if (at) at.textContent = time(now);
  if (board && plan) {
    const m = where(plan.times, now).m;
    if (m !== litAt || jump) { litAt = m; board.light(plan.per && m >= 0 && m < n(plan) ? m % plan.per : m); }
  }
  clicks();
  if (mixer.playing) frame = requestAnimationFrame(() => follow());
}

/* The click: a blip on each beat, the downbeats higher, a moment ahead on the audio clock. */
let nextBeat = 0;
let blips = [];
function clickFrom() {
  if (!plan || !mixer.ctx) return;
  const t = mixer.time();
  nextBeat = plan.beats.findIndex((b) => b.t >= t);
  if (nextBeat < 0) nextBeat = plan.beats.length;
}
function clicks() {
  if (!clickOn || !mixer.playing || !plan) return;
  const ctx = mixer.ctx;
  const now = mixer.time();
  blips = blips.filter((b) => b.end > ctx.currentTime);
  while (nextBeat < plan.beats.length && plan.beats[nextBeat].t < now + 0.25) {
    const b = plan.beats[nextBeat++];
    if (b.t < now) continue;
    const at = mixer.when(b.t);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = b.down ? 1760 : 1175;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(b.down ? 0.5 : 0.3, at + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.06);
    o.connect(g).connect(ctx.destination);
    o.start(at);
    o.stop(at + 0.07);
    blips.push({ o, end: at + 0.07 });
  }
}
function stopClicks() {
  for (const b of blips) { try { b.o.stop(); } catch (e) {} }
  blips = [];
}

/* Tap the measures: from the start, a tap on each downbeat. From here: the measures tapped
   before where the player is are kept (back to the one before, to tap into it), and the taps
   go on from them. */
function startTapping(here = false) {
  const t = current();
  let kept = [];
  if (here && t) {
    // The measures as they are now (tapped, or from the tempo), up to the one before the
    // player's: the taps go on from there, after two measures to get going.
    const now = mixer.time();
    kept = barTimes(t).filter((b) => b < now - 0.05).map((b) => round(b, 1000));
    kept.pop();
  }
  mixer.seek(kept.length >= 2 ? Math.max(0, kept[kept.length - 2] - 0.05) : 0);
  tapping = { kept, taps: [] };
  play();
  fresh = 'Tap';
  render();
  lightTap();
}

/* The measure the last tap started, lit, so Kyle can see where his taps are. */
function lightTap() {
  const n = document.getElementById('tap-n');
  const k = tapping.kept.length + tapping.taps.length;
  if (n) n.textContent = String(k);
  if (board && k) { litAt = k - 1; board.light(k - 1); }
}

function tap(e) {
  if (!tapping || !mixer.playing) return;
  e?.preventDefault();
  const now = mixer.time();
  const all = [...tapping.kept, ...tapping.taps];
  if (all.length && now - all[all.length - 1] < 0.15) return;
  tapping.taps.push(now);
  lightTap();
}

function doneTapping() {
  const t = current();
  const list = tapping ? [...tapping.kept, ...tapping.taps] : [];
  tapping = null;
  mixer.pause();
  stopClicks();
  if (t && list.length >= 2) {
    t.bars = list.map((x) => round(x, 1000));
    t.start = round(t.bars[0], 1000);
    t.bpm = Math.min(320, Math.max(30, round(tappedBpm(t.bars, beatList(t), t.beats), 10)));
    fresh = 'Tap the measures';
    changed();
  } else render();
}

/* ---------- Drawing ---------- */

const field = (label, input, ...more) => h('label', { class: 'field' }, h('span', {}, label), input, ...more);

function head(t) {
  const i = draft.tunes.indexOf(t);
  return h('div', { class: 'tune-head' },
    h('input', { class: 'title', value: t.title, placeholder: 'Title', 'aria-label': 'Title', onchange: (e) => retitle(t, e.target.value) }),
    h('input', { class: 'key-in', value: t.key || '', placeholder: 'Key', 'aria-label': 'Key', maxLength: 12, onchange: (e) => { t.key = e.target.value; changed(); } }),
    t.title.trim() || t.score ? null : h('button', { onclick: () => fromStation(t) }, 'From Notation Station'),
    h('button', { class: 'pill' + (t.hidden ? ' on' : ''), 'aria-pressed': String(!!t.hidden), 'aria-label': 'Hidden', onclick: () => { t.hidden = !t.hidden; fresh = 'Hidden'; changed(); } }, 'Hidden'),
    view.sort === 'own' ? [
      h('button', { class: 'icon', 'aria-label': 'Move tune left', title: 'Move tune left', disabled: i === 0, onclick: () => moveTune(t, -1) }, '←'),
      h('button', { class: 'icon', 'aria-label': 'Move tune right', title: 'Move tune right', disabled: i === draft.tunes.length - 1, onclick: () => moveTune(t, 1) }, '→')] : null,
    confirmButton('Delete tune', 'Delete it?', () => deleteTune(t)));
}

function recordings(t) {
  const longest = Math.max(0, ...Object.values(lens));
  return h('section', { class: 'box stems', 'aria-label': 'Recordings' }, INSTRUMENTS.flatMap((inst) => {
    const f = t.stems[inst];
    const v = t.mix?.[inst] ?? DEFAULT_LEVEL;
    const fileIn = h('input', { type: 'file', accept: '.mp3,audio/mpeg', hidden: true, onchange: (e) => { addStem(t, inst, e.target.files[0]); e.target.value = ''; } });
    const slider = f ? h('input', {
      type: 'range', min: '0', max: '1', step: '0.01', value: String(v), 'aria-label': `${NAMES[inst]} starts at`,
      oninput: (e) => { mixer.level(inst, Number(e.target.value)); e.target.style.setProperty('--v', e.target.value); },
      onchange: (e) => setMix(t, inst, Number(e.target.value)),
    }) : h('span', { class: 'none' });
    if (f) slider.style.setProperty('--v', String(v));
    const off = lens[inst] && longest - lens[inst] > 0.5;
    return [h('div', { class: 'stem', dataset: { inst } },
      h('span', { class: 'name' }, NAMES[inst]),
      slider,
      h('span', { class: 'len' + (off ? ' off' : ''), title: off ? 'Shorter than the others' : null }, f && lens[inst] ? time(lens[inst]) : ''),
      h('span', { class: 'acts' },
        t.reps ? null
          : [h('button', { 'aria-label': `${f ? 'Replace' : 'Upload'} the ${NAMES[inst].toLowerCase()}`, onclick: () => fileIn.click() }, f ? 'Replace' : 'Upload'), fileIn],
        f ? confirmButton('Remove', 'Remove it?', () => removeStem(t, inst)) : null)),
    t.reps && f ? repsRow(t, inst) : null];
  }), h('div', { class: 'line' }, h('button', { class: 'rec-open', disabled: !playable(t), onclick: () => recordTune(t) }, 'Record')));
}

/* A rep tune's reps of one instrument: the intro, each keeper (to hear, and to take out or put back:
   reps.off) and the outro. */
function repsRow(t, inst) {
  const r = t.reps, n = r.keep[inst], off = r.off?.[inst] || [], p = { pre: t.start, len: r.len, gap: r.gap };
  const hear = (name, from, secs) => h('button', { class: 'rep-hear' + (hearing === `${inst} ${name}` ? ' on' : ''), 'aria-label': `Play ${NAMES[inst].toLowerCase()} ${/\d/.test(name) ? `keeper ${name}` : name.toLowerCase()}`, onclick: () => hearRep(t, inst, name, from, secs) }, name);
  const flip = (i) => {
    const now = new Set(off);
    if (now.has(i)) now.delete(i); else now.add(i);
    r.off = { ...r.off, [inst]: [...now].sort((a, b) => a - b) };
    if (!r.off[inst].length) delete r.off[inst];
    if (!Object.keys(r.off).length) delete r.off;
    changed();
  };
  return h('div', { class: 'reps-row', dataset: { inst } },
    hear('Intro', 0, t.start + r.len),
    Array.from({ length: n }, (_, i) => {
      const out = off.includes(i), last = !out && off.length === n - 1;
      return h('span', { class: 'keeper' + (out ? ' out' : '') },
        hear(String(i + 1), slotAt(p, i), r.len),
        h('button', { class: 'keeper-x', disabled: last, 'aria-label': `${out ? 'Put back' : 'Take out'} ${NAMES[inst].toLowerCase()} keeper ${i + 1}`, title: out ? 'Put back' : last ? 'The last keeper stays' : 'Take out', onclick: () => flip(i) }, out ? '↺' : '×'));
    }),
    hear('Outro', slotAt(p, n), r.len + (r.tail || 0)));
}

/* One rep of a recording, on its own (again: stop). */
let hearing = '', heard = null;
function hearRep(t, inst, name, from, secs) {
  const was = hearing;
  heard?.pause();
  heard = null;
  hearing = '';
  if (was !== `${inst} ${name}`) {
    pause();
    const a = new Audio(fileSrc(t.stems[inst]));
    heard = a;
    hearing = `${inst} ${name}`;
    a.currentTime = from;
    a.play().catch(() => {});
    const end = () => { if (heard === a) { a.pause(); heard = null; hearing = ''; render(); } };
    a.ontimeupdate = () => { if (a.currentTime >= from + secs) end(); };
    a.onended = end;
  }
  render();
}

/* A part's chords: a line for each phrase (Enter starts the next). It grows with its lines. */
function chordsBox(p) {
  const text = chordsText(p.chords, p.rows);
  const box = h('textarea', { class: 'chords-in', rows: String(Math.max(1, text.split('\n').length)), placeholder: 'D | D | G | D\nD | D | A | D', spellcheck: false, autocapitalize: 'characters', 'aria-label': `Chords, part ${p.name}`,
    oninput: (e) => { e.target.rows = Math.max(1, e.target.value.split('\n').length); },
    onchange: (e) => { Object.assign(p, partOf(e.target.value)); changed(); } });
  box.value = text;
  return box;
}

/* The measures that aren't the tune's length, said plainly, so a slip ("D / A /" in a tune of
   two beats is four) shows before it's published. */
function oddNote(t) {
  const odd = t.parts.flatMap((p) => beatsOf(p, t.beats).map((n, i) => (n !== t.beats ? `${p.name} ${i + 1}: ${n}` : null)).filter(Boolean));
  if (!odd.length) return null;
  return h('p', { class: 'hint odd' }, `Measures of their own length (beats): ${odd.join(', ')}. The others have ${t.beats}.`);
}

function partsBox(t) {
  return h('section', { class: 'box parts-box', 'aria-label': 'Parts and form' },
    h('ul', { class: 'part-rows' }, t.parts.map((p, k) => h('li', { class: 'p-row' },
      h('input', { class: 'p-in', value: p.name, maxLength: 2, 'aria-label': `Name, part ${k + 1}`, onchange: (e) => renamePart(t, p, e.target.value) }),
      chordsBox(p),
      h('span', { class: 'n', title: 'Measures on each line' }, (p.rows?.length > 1 ? p.rows : [p.chords.length]).join('+')),
      t.score ? h('input', { class: 'range-in', value: p.score || '', placeholder: scoreDefault(t, p), spellcheck: false, 'aria-label': `Sheet music measures, part ${p.name}`, title: 'Its measures in the sheet music',
        onchange: (e) => { p.score = e.target.value.replace(/[^\d,\s-]/g, '').trim(); changed(); } }) : null,
      h('button', { class: 'icon', 'aria-label': `Remove part ${p.name}`, title: 'Remove part', onclick: () => removePart(t, p) }, '×')))),
    h('p', { class: 'hint' }, 'A line for each phrase. | between measures, % the measure before, D / / A a beat a mark, 3/4 D a measure of its own length, ×2 the line again.'),
    oddNote(t),
    h('div', { class: 'line' },
      h('button', { onclick: () => addPart(t) }, '+ Part'),
      field('Form', h('input', { class: 'form-in', value: formText(t.form), spellcheck: false, autocapitalize: 'characters', 'aria-label': 'Form', placeholder: 'AABB ×3',
        onchange: (e) => { t.form = formIn(e.target.value); changed(); } })),
      t.from ? live(t.from, ({ tune }) => {
        const got = partsOf(tune);
        return !plays(t, got) && confirmButton('Fill in from the tune', 'Replace them?', () => { fillIn(t, got); changed(); });
      }) : null));
}

function timingBox(t) {
  if (t.reps) {
    return h('section', { class: 'box timing', 'aria-label': 'Timing' },
      h('div', { class: 'line' }, h('span', {}, `Recorded rep by rep, ${round(t.bpm, 10)} beats a minute`)));
  }
  const tapped = Array.isArray(t.bars) && t.bars.length >= 2;
  return h('section', { class: 'box timing', 'aria-label': 'Timing' },
    h('div', { class: 'line' },
      field('Beats per minute', h('input', { type: 'number', min: '30', max: '320', step: '0.1', value: String(t.bpm), disabled: tapped, 'aria-label': 'Beats per minute',
        onchange: (e) => { t.bpm = round(Number(e.target.value) || 0, 100); changed(); } })),
      field('Beats per measure', h('select', { 'aria-label': 'Beats per measure', onchange: (e) => { t.beats = Number(e.target.value); changed(); } },
        BEATS.map((b) => h('option', { value: String(b), selected: b === t.beats }, String(b))))),
      field('First downbeat', h('input', { type: 'number', min: '0', step: '0.01', value: String(t.start), disabled: tapped, 'aria-label': 'First downbeat',
        onchange: (e) => { t.start = Math.max(0, round(Number(e.target.value) || 0, 1000)); changed(); } }),
      h('button', { disabled: tapped || !ready, onclick: () => { t.start = round(mixer.time(), 1000); fresh = 'Now'; changed(); }, 'aria-label': 'Now' }, 'Now'))),
    tapping
      ? h('div', { class: 'line tapping' },
        h('button', { class: 'tap', 'aria-label': 'Tap', onpointerdown: tap, onkeydown: (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) tap(e); } }, 'Tap'),
        h('span', { class: 'tap-n', id: 'tap-n' }, String(tapping.kept.length + tapping.taps.length)),
        h('button', { class: 'primary', onclick: doneTapping }, 'Done'),
        h('button', { onclick: () => { tapping = null; pause(); } }, 'Cancel'))
      : h('div', { class: 'line' },
        h('button', { disabled: !ready, onclick: () => startTapping(), 'aria-label': 'Tap the measures' }, 'Tap the measures'),
        h('button', { disabled: !ready, onclick: () => startTapping(true), 'aria-label': 'Tap from here', title: 'Keep the measures before where the player is, and tap on from there' }, 'Tap from here'),
        tapped ? h('span', { class: 'muted' }, `${t.bars.length} of ${measures(t).length} tapped`) : null,
        tapped ? h('button', { onclick: () => { delete t.bars; changed(); } }, 'Clear') : null));
}

function previewBox(t) {
  const formEl = h('div', { class: 'form' });
  const chartEl = h('div', { class: 'chart' });
  board = null;
  plan = null;
  if (t.parts.length && t.form.length && t.bpm >= 30 && t.parts.every((p) => p.chords.length)) {
    // A rep tune's preview: every rep once, intro to outro, round and round the chart.
    const tt = t.reps ? timed(t, 2 + Math.max(0, ...Object.values(t.reps.keep))) : t;
    const n = measures(tt).length;
    const times = barTimes(tt, n);
    plan = { times, beats: beatTimes(times, beatList(tt)), per: t.reps ? measures(t).length : 0 };
    board = chart(formEl, chartEl, t, (m) => go(times[m] ?? 0));
    litAt = -2;
    if (mixer.ctx) clickFrom();
  }
  return h('section', { class: 'box preview', 'aria-label': 'Chords' }, formEl, chartEl);
}

function sheetBox(t) {
  const fileIn = h('input', { type: 'file', accept: '.musicxml,.xml,.mxl', hidden: true, onchange: (e) => { addScore(t, e.target.files[0]); e.target.value = ''; } });
  return h('section', { class: 'box line sheet-box', 'aria-label': 'Sheet music' },
    h('span', { class: 'name' }, 'Sheet music'),
    t.score ? h('a', { href: fileSrc(t.score), target: '_blank', rel: 'noopener', class: 'muted' }, 'MusicXML') : null,
    t.from ? origin(t.from, (f) => addScore(t, f)) : null,
    h('span', { class: 'grow' }),
    h('button', { 'aria-label': t.score ? 'Replace the sheet music' : 'Upload sheet music', onclick: () => fileIn.click() }, t.score ? 'Replace' : 'Upload'),
    fileIn,
    h('button', { onclick: () => fromStation(t) }, 'From Notation Station'),
    t.score ? confirmButton('Remove', 'Remove it?', () => removeScore(t)) : null);
}

function deck(t) {
  const dur = mixer.duration || t.secs || 0;
  return h('div', { class: 'deck' },
    h('button', { class: 'go' + (mixer.playing ? ' on' : ''), id: 'p-play', disabled: !ready, 'aria-label': mixer.playing ? 'Pause' : 'Play', onclick: () => (mixer.playing ? pause() : play()) }, mixer.playing ? '❚❚' : '▶'),
    h('span', { class: 'at', id: 'p-at' }, time(mixer.time())),
    h('input', { id: 'p-seek', type: 'range', min: '0', max: String(dur), step: '0.01', value: String(mixer.time()), disabled: !ready, 'aria-label': 'Seek',
      oninput: (e) => { dragging = true; document.getElementById('p-at').textContent = time(e.target.value); },
      onchange: (e) => { dragging = false; go(Number(e.target.value)); } }),
    h('span', { class: 'at' }, time(dur)),
    h('button', { class: 'pill' + (clickOn ? ' on' : ''), 'aria-pressed': String(clickOn), 'aria-label': 'Click', onclick: () => { clickOn = !clickOn; if (clickOn) clickFrom(); else stopClicks(); fresh = 'Click'; render(); } }, 'Click'));
}

function render() {
  if (typing?.isConnected && document.activeElement === typing) { later = true; return; }
  later = false;
  const focus = fresh || (document.activeElement && document.activeElement.getAttribute('aria-label'));
  fresh = null;
  const top = [h('div', { class: 'bar' }, h('h1', {}, 'Old Time Corner'),
    h('span', { class: 'grow' }), h('a', { class: 'back', href: '/oldtime/', target: '_blank', rel: 'noopener' }, 'Open the Old Time Corner ↗'))];
  if (!draft) { app.replaceChildren(...top, h('p', { class: 'status' }, 'Loading…')); return; }

  const t = current();
  const pending = !same(draft, site);
  const bad = draft.tunes.filter((x) => problems(x).length).length;

  app.replaceChildren(...top,
    h('div', { class: 'bar' },
      h('button', { class: 'primary', disabled: !pending || bad > 0, onclick: publish }, 'Publish to site'),
      pending ? h('button', { onclick: () => { draft = clone(site); if (!current()) pick = draft.tunes[0]?.id || ''; changed(); } }, 'Discard changes') : null,
      h('a', { class: 'button', href: `/oldtime/?try${t ? `#${t.id}` : ''}`, target: '_blank', rel: 'noopener', onclick: tryIt }, 'Try'),
      h('button', { onclick: download }, 'Download')),
    h('p', { class: 'status' + (pending ? ' draft' : '') + (bad ? ' bad' : '') },
      status || (bad ? `${bad} ${bad === 1 ? 'tune needs' : 'tunes need'} fixing` : pending ? 'Not published yet' : '')),
    ...tabsBox(t),
    t ? h('div', { class: 'tune' },
      head(t),
      problems(t).length ? h('ul', { class: 'why' }, problems(t).map((p) => h('li', {}, p))) : null,
      recordings(t),
      partsBox(t),
      timingBox(t),
      previewBox(t),
      sheetBox(t),
      deck(t)) : null);

  if (board && plan) board.light(where(plan.times, mixer.time()).m);
  if (focus) {
    const el = [...app.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === focus);
    if (el && !el.disabled) el.focus();
  }
  prepare(t);
}

render();
start();
