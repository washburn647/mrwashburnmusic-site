/* Old Time Corner: Kyle's old-time tunes to play along with. Each tune is his recordings of
   fiddle, guitar, banjo, bass and dulcimer, played together (player.js), each with its own
   volume, at any speed (slower to learn it, keeping its pitch); the jam (jam.js) shows an
   animal or a stick figure for each, as big as its volume, playing when it plays. Under it, the
   tune's form and chords follow along (timing.js), and its sheet music if Kyle added it
   (sheet.js). A tune Kyle recorded rep by rep (reps.js) goes round for as long as it's let, each
   instrument's reps in an order of its own, and End finishes it with the outros.
   The tunes are what Kyle publishes from the studio (/api/live/oldtime.json), or else the repo's
   oldtime.json (clean.js has their shape); the studio's Try opens the page with Kyle's draft
   (?try, kept on his device). What is shown (animals, chords, sheet music, and which instrument it has
   tab for) is kept on the device; nothing else is kept or sent, but the site's counts (assets/count.js). */

import { INSTRUMENTS, NAMES, DEFAULT_LEVEL, TRY, cleanOldTime, fileSrc, byKey } from './clean.js';
import { measures, barTimes, beatList, where, beatAt, beatOf, scoreMap } from './timing.js';
import { Mixer, SPEEDS } from './player.js';
import { AHEAD, timed as inReps } from './reps.js';
import { jam } from './jam.js';
import { chart } from './chart.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
export const time = (s) => {
  s = Math.max(0, Math.floor(s || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const VIEWS_KEY = 'oldtime-views';
const views = (() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const base = { jam: !still, chords: true, sheet: false };
  try { return { ...base, ...JSON.parse(localStorage.getItem(VIEWS_KEY) || '{}') }; } catch (e) { return base; }
})();
const keepViews = () => { try { localStorage.setItem(VIEWS_KEY, JSON.stringify(views)); } catch (e) { /* private window */ } };

const mixer = new Mixer();
const stage = jam($('stage'), { onTap: (inst) => tap(inst), clock: () => clock() });
let tunes = [];
let tune = null;       // the tune open
let plan = null;       // its measures, times and sheet music measures
let board = null;      // its form and chords (chart.js)
let levels = {};       // each slider, 0 to 1
let lastOn = {};       // each slider before a tap put it to 0
let ready = false;
let sheetView = null;
let counted = new Set();
let wake = null;

/* ---------- the list ---------- */

function showList() {
  const list = $('list');
  list.replaceChildren(...byKey(tunes).map(({ key, tunes: some }) => {
    const group = el('section', 'key-group'), cards = el('div', 'cards');
    group.append(el('h2', 'key-name', key || 'More'), cards);
    if (key) group.setAttribute('aria-label', `Key of ${key}`);
    cards.append(...some.map((t) => {
      const a = el('a', 'card');
      a.href = `#${t.id}`;
      a.append(el('span', 'c-title', t.title));
      if (t.key && t.key.trim() !== key) a.append(el('span', 'c-key', t.key));
      if (!t.reps) a.append(el('span', 'c-len', time(t.secs)));
      return a;
    }));
    return group;
  }));
}

/* ---------- a tune ---------- */

async function open(t) {
  close();
  tune = t;
  document.title = `${t.title} · Old Time Corner`;
  $('tune-title').textContent = t.title;
  $('tune-key').textContent = t.key || '';
  $('tune-key').hidden = !t.key;
  // A rep tune's measures go round, once through a rep, for as many reps as it has ahead.
  const per = measures(t).length;
  const timed = t.reps ? inReps(t, AHEAD) : t;
  const ms = measures(timed);
  plan = { ms, per, times: barTimes(timed, ms.length), beats: beatList(timed), score: scoreMap(t), at: { m: -2 }, beat: null };
  mixer.setSpeed(1);
  showSpeed();
  const have = INSTRUMENTS.filter((i) => t.stems[i]);
  levels = Object.fromEntries(have.map((i) => [i, t.mix?.[i] ?? DEFAULT_LEVEL]));
  lastOn = {};
  const at = stage.cast(have);
  for (const i of have) mixer.pan(i, at[i].pan);
  drawMixer(have);
  for (const i of have) setLevel(i, levels[i]);
  board = chart($('form'), $('chart'), t, (m) => go(plan.times[inRep(m)] ?? 0));
  $('list').hidden = true;
  $('tune').hidden = false;
  $('player').hidden = false;
  document.body.classList.add('playing-bar');
  $('player').classList.toggle('reps', !!t.reps);
  $('end').hidden = true;
  showEnd();
  $('len').textContent = time(t.secs);
  $('seek').max = String(t.secs);
  $('seek').value = '0';
  $('at').textContent = '0:00';
  showViews();
  ready = false;
  setReady();
  const files = Object.fromEntries(have.map((i) => [i, fileSrc(t.stems[i])]));
  const got = await mixer.load(files, (f) => $('play').style.setProperty('--loaded', String(f)), t);
  if (tune !== t || !got) return;
  $('end').hidden = !mixer.looping;
  ready = got.length > 0;
  $('play').classList.toggle('broken', !ready);
  if (mixer.duration) {
    $('seek').max = String(mixer.duration);
    $('len').textContent = time(mixer.duration);
  }
  setReady();
  showSpeed();
  follow();
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: t.title, artist: 'Mr. Washburn', album: 'Old Time Corner',
      artwork: [{ src: '/assets/app/icon-512.png', sizes: '512x512', type: 'image/png' }],
    });
  }
}

function close() {
  mixer.stop();
  tune = null;
  plan = null;
  board = null;
  ready = false;
  sheetView?.destroy();
  sheetView = null;
  $('sheet').replaceChildren();
  unlock();
}

function setReady() {
  const b = $('play');
  b.disabled = !ready;
  b.classList.toggle('loading', !ready && !b.classList.contains('broken'));
  mark();
}

/* ---------- volume ---------- */

function drawMixer(have) {
  $('mixer').replaceChildren(...have.map((inst) => {
    const row = el('label', 'fader');
    row.dataset.inst = inst;
    const input = el('input');
    Object.assign(input, { type: 'range', min: '0', max: '1', step: '0.01', value: String(levels[inst]) });
    input.addEventListener('input', () => setLevel(inst, Number(input.value)));
    row.append(el('span', 'f-name', NAMES[inst]), input);
    return row;
  }));
}

function setLevel(inst, v) {
  levels[inst] = v;
  mixer.level(inst, v);
  stage.level(inst, v);
  const input = $('mixer').querySelector(`[data-inst="${inst}"] input`);
  if (input && Number(input.value) !== v) input.value = String(v);
  input?.style.setProperty('--v', String(v));
  moods();
}

/* Tapping an animal hushes it, and tapping again brings it back. */
function tap(inst) {
  if (!tune || !(inst in levels)) return;
  if (levels[inst] > 0) {
    lastOn[inst] = levels[inst];
    setLevel(inst, 0);
  } else setLevel(inst, lastOn[inst] || tune.mix?.[inst] || DEFAULT_LEVEL);
}

function go(t) {
  mixer.seek(t);
  follow(true);
}

/* ---------- following along ---------- */

let frame = 0;
let lastMood = 0;

function follow(jump = false) {
  if (!tune || !plan) return;
  const t = mixer.time();
  if (!dragging) {
    $('seek').value = String(t);
    $('at').textContent = time(t);
  }
  const at = where(plan.times, t);
  if (at.m !== plan.at.m) {
    plan.at = at;
    light(jump);
  }
  const b = Math.floor(beatAt(plan.times, plan.beats, t) + 0.02);
  if (mixer.playing && b !== plan.beat) {
    if (plan.beat !== null && views.jam) {
      const bar = beatOf(plan.times, plan.beats, t);
      stage.beat(Math.round(b - bar.first) % bar.n === 0);
    }
    plan.beat = b;
  }
  if (performance.now() - lastMood > 120 || jump) moods();
  cancelAnimationFrame(frame);
  if (mixer.playing) frame = requestAnimationFrame(() => follow());
}

function moods() {
  if (!tune) return;
  lastMood = performance.now();
  const t = mixer.time();
  const playing = {};
  for (const inst of INSTRUMENTS) playing[inst] = mixer.playing && mixer.sounding(inst, t);
  stage.moods(playing, beatOf(plan.times, plan.beats, t).secs / mixer.speed);
}

/* Where the tune is, for the stick figures (jam.js). */
function clock() {
  if (!tune || !plan) return { beat: performance.now() / 600, secs: 0.6, running: false };
  const t = mixer.time();
  return { beat: beatAt(plan.times, plan.beats, t), secs: beatOf(plan.times, plan.beats, t).secs / mixer.speed, running: mixer.playing };
}

/* A rep tune's measure m as it's lit: its place once through (all done after the outro). */
function shown(m) {
  if (!tune.reps || m < 0) return m;
  const e = mixer.ending;
  return e >= 0 && m >= (e + 1) * plan.per ? plan.per : m % plan.per;
}
/* Measure m of once through, in the rep being played (or the outro, once that's begun). */
function inRep(m) {
  if (!tune.reps) return m;
  const e = mixer.ending;
  let k = Math.max(0, Math.floor(plan.at.m / plan.per));
  if (e >= 0) k = Math.min(k, e);
  return k * plan.per + m;
}

/* ---------- End: a rep tune's outros ---------- */

function showEnd() {
  const on = mixer.ending >= 0 && mixer.time() < mixer.duration - 0.05;
  $('end').setAttribute('aria-pressed', String(on));
  $('end').classList.toggle('on', on);
}
$('end').addEventListener('click', () => {
  if (!tune?.reps) return;
  mixer.end();
  showEnd();
  follow(true);
});

/* The pass, part and measure being played, lit. */
function light(jump) {
  const cur = board.light(shown(plan.at.m));
  sheetView?.show(cur ? plan.score[cur.part]?.[cur.i] ?? null : null, mixer.playing && !jump);
}

/* ---------- playing ---------- */

function mark() {
  const on = mixer.playing;
  $('play').classList.toggle('on', on);
  $('play').setAttribute('aria-label', on ? 'Pause' : 'Play');
}

async function lock() {
  try { if (!wake && navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); } catch (e) { /* not allowed */ }
}
function unlock() {
  try { wake?.release(); } catch (e) { /* gone */ }
  wake = null;
}

function play() {
  if (!ready) return;
  mixer.play();
  showEnd();
  stage.wake();
  if (!counted.has(tune.id)) {
    counted.add(tune.id);
    document.dispatchEvent(new CustomEvent('mwm:count', { detail: { kind: 'play', key: tune.id } }));
  }
  lock();
  mark();
  follow(true);
}

function pause() {
  mixer.pause();
  stage.wake();
  unlock();
  mark();
  follow(true);
}

const toggle = () => (mixer.playing ? pause() : play());

mixer.onended = () => {
  showEnd();
  document.dispatchEvent(new CustomEvent('mwm:count', { detail: { kind: 'done', key: tune?.id } }));
  unlock();
  mark();
  follow(true);
};

$('play').addEventListener('click', toggle);

/* ---------- speed: slower to learn it, keeping its pitch ---------- */

function showSpeed() {
  $('speed').hidden = !mixer.canSlow;
  const v = mixer.speed;
  $('speed-at').textContent = `${Math.round(v * 100)}%`;
  $('speed-at').setAttribute('aria-label', v === 1 ? 'Speed: as recorded' : `Speed: ${Math.round(v * 100)}%, back to as recorded`);
  $('speed').classList.toggle('slow', v !== 1);
  $('slower').disabled = v <= SPEEDS[0];
  $('faster').disabled = v >= SPEEDS[SPEEDS.length - 1];
}
function setSpeed(v) {
  mixer.setSpeed(v);
  showSpeed();
  follow(true);
}
const near = () => SPEEDS.reduce((k, v, i) => (Math.abs(v - mixer.speed) < Math.abs(SPEEDS[k] - mixer.speed) ? i : k), 0);
$('slower').addEventListener('click', () => setSpeed(SPEEDS[Math.max(0, near() - 1)]));
$('faster').addEventListener('click', () => setSpeed(SPEEDS[Math.min(SPEEDS.length - 1, near() + 1)]));
$('speed-at').addEventListener('click', () => setSpeed(1));
$('restart').addEventListener('click', () => {
  if (tune?.reps) mixer.deal();
  showEnd();
  go(0);
});

let dragging = false;
const seek = $('seek');
seek.addEventListener('input', () => { dragging = true; $('at').textContent = time(seek.value); });
seek.addEventListener('change', () => { dragging = false; go(Number(seek.value)); });

addEventListener('keydown', (e) => {
  if (e.code !== 'Space' || !tune || !ready || e.target.closest('input, button, a, textarea, select')) return;
  e.preventDefault();
  toggle();
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && mixer.playing) lock(); });

if ('mediaSession' in navigator) {
  navigator.mediaSession.setActionHandler('play', () => play());
  navigator.mediaSession.setActionHandler('pause', () => pause());
}

/* ---------- what is shown ---------- */

function showViews() {
  $('v-jam').setAttribute('aria-pressed', String(views.jam));
  $('v-chords').setAttribute('aria-pressed', String(views.chords));
  $('v-sheet').setAttribute('aria-pressed', String(views.sheet));
  $('v-sheet').hidden = !tune?.score;
  $('stage').hidden = !views.jam;
  $('chords').hidden = !views.chords;
  $('sheet').hidden = !(views.sheet && tune?.score);
  if (views.sheet && tune?.score) loadSheet(); else sheetView?.resize();
}

async function loadSheet() {
  if (sheetView || $('sheet').dataset.loading === tune.id) { sheetView?.resize(); return; }
  const t = tune;
  $('sheet').dataset.loading = t.id;
  try {
    const r = await fetch(fileSrc(t.score));
    if (!r.ok) throw new Error(String(r.status));
    const xml = await r.text();
    if (tune !== t) return;
    const { sheet } = await import('./sheet.js');
    const view = await sheet($('sheet'), xml, { tune: t, as: views.as, picked: (is) => { views.as = is; keepViews(); } });
    if (tune !== t) { view.destroy(); return; }
    sheetView = view;
    plan.at = { m: -2 };
    follow(true);
  } catch (e) {
    if (tune === t) $('sheet').replaceChildren(el('p', 'oops', '⚠'));
  } finally {
    delete $('sheet').dataset.loading;
  }
}

for (const [id, key] of [['v-jam', 'jam'], ['v-chords', 'chords'], ['v-sheet', 'sheet']]) {
  $(id).addEventListener('click', () => {
    views[key] = !views[key];
    keepViews();
    showViews();
    if (key === 'jam') { moods(); stage.wake(); }
  });
}
let resizing = 0;
addEventListener('resize', () => { clearTimeout(resizing); resizing = setTimeout(() => sheetView?.resize(), 200); });

/* ---------- where we are ---------- */

function route() {
  const id = decodeURIComponent(location.hash.slice(1));
  const t = tunes.find((x) => x.id === id);
  if (t && t !== tune) { open(t); scrollTo(0, 0); return; }
  if (t) return;
  close();
  document.title = 'Old Time Corner · Mr. Washburn Music';
  $('tune').hidden = true;
  $('player').hidden = true;
  document.body.classList.remove('playing-bar');
  $('list').hidden = false;
  $('stage').hidden = !views.jam;
  stage.cast(INSTRUMENTS);
  for (const inst of INSTRUMENTS) stage.level(inst, DEFAULT_LEVEL);
  stage.moods({}, 0.5);
  showList();
}

addEventListener('hashchange', route);

/* The draft's tunes the studio left on this device, each that is whole (hidden ones too). */
function tried() {
  try {
    const d = JSON.parse(localStorage.getItem(TRY));
    return (d?.tunes || []).map((t) => cleanOldTime({ tunes: [t] })).filter((c) => typeof c === 'object').map((c) => c.tunes[0]);
  } catch (e) {
    return null;
  }
}

async function load() {
  if (new URLSearchParams(location.search).has('try')) {
    const list = tried();
    if (list) { tunes = list; route(); return; }
  }
  for (const u of ['/api/live/oldtime.json', 'oldtime.json']) {
    try {
      const r = await fetch(u, { cache: 'no-cache' });
      if (r.ok) { tunes = ((await r.json()).tunes || []).filter((t) => !t.hidden); break; }
    } catch (e) { /* the next */ }
  }
  route();
}

load();
