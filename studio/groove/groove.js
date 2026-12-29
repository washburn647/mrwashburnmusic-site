/* Groove Lab: Musician Maker's backing grooves, made here on the site's sampled instruments.
   A groove is a loop of 8 or 16 beats on a 16th-note grid, in 2/4 (4 steps a beat) or 6/8
   (6 steps a dotted-quarter beat; the game plays these in compound units), in six layers:
   pulse, bass, drums, horns and band join as the combo grows (0, 3, 6, 10, 15 in a row), and
   breakdown plays alone in the breathers. Each layer holds tracks: a percussion sound (one row
   of steps) or a pitched instrument (a piano roll). Each groove names its layers and picks
   their icons (the game's band seats show them), and a layer can have variations: other takes,
   each with its own chance of playing in place of the main one each time round the loop.

   Editing: draw notes, or pick them (Select) to move, copy and paste at the cursor, transpose,
   or change their velocity; Key lock keeps new notes in the key; each piano roll shows the other
   layers' notes faintly; tracks mute and solo while you listen; a MIDI keyboard (midi.js) plays
   the piano roll last touched and step records into it. Picks, the cursor, mutes and solos stay
   on this page, never in the grooves. "Publish to site" puts the grooves in the game right away
   (/api/live/grooves.json, see worker/index.js), first asking if that would take any out of it.
   "Download" saves grooves.json, a backup that Restore reads and tools/add_grooves.py puts in
   musician-maker/grooves.json. "In the game" lists the grooves against what the game plays now:
   what's live, changed here or new, their order, record-shop price and whether the shop sells
   them, and anything live that this list doesn't have (to bring back).

   The other files: lanes.js, the grids and the fingers on them; notes.js, what happens to notes;
   player.js, the sound; book.js, the grooves, their undo steps and their sync between devices. */

import * as samples from '/assets/sounds/samples.js';
import * as snd from '/musician-maker/sound.js';
import { siteShop } from '/musician-maker/shop.js';
import { h, confirmButton } from '../dom.js';
import { syncMark } from '../sync.js';
import * as book from './book.js';
import { grooves, settings } from './book.js';
import * as player from './player.js';
import * as lanes from './lanes.js';
import * as nt from './notes.js';
import * as midi from './midi.js';
import { icon } from './icons.js';

const app = document.getElementById('app');
const { GUTTER } = lanes;
// When each layer plays. Its name and icon are the groove's own (snd.layerInfo).
const WHEN = { pulse: 'Always', bass: 'Combo 3', drums: 'Combo 6', horns: 'Combo 10', band: 'Combo 15', breakdown: 'Breather' };
// Icons to pick from for a layer's seat in the game (any emoji can be typed in too).
const ICONS = ['🎸', '🪕', '🎻', '🥁', '🪘', '🪇', '🎺', '🎷', '🪈', '🎹', '🪗', '🎤', '🔔', '🥢', '👏', '🎵',
  '🎶', '🌙', '⭐', '🔥', '🐭', '🐱', '🧀', '🦁', '🐸', '🐦', '🚀', '🌊', '🌵', '🍕', '👑', '💎'];
const TEMPOS = { 92: '92', 108: '108', 126: '126' };
const HEAR = { pulse: 'Combo 0', bass: '3', drums: '6', horns: '10', band: '15', breakdown: 'Breather', solo: 'This layer' };
const HEAR_TITLES = { pulse: 'Pulse only, like the start of a run', bass: 'Pulse and bass', drums: 'Up to drums', horns: 'Up to horns',
  band: 'Every layer: the full band', breakdown: 'The breakdown, as in a breather', solo: 'Only the layer you are editing' };
const LENGTHS = { '2/4': { 1: '16th', 2: '8th', 4: 'Quarter', 8: 'Half' }, '6/8': { 1: '16th', 2: '8th', 4: 'Quarter', 6: 'Dotted quarter' } };
const VELS = { soft: 'p', normal: 'mf', loud: 'f' };
const VEL = { soft: 0.45, normal: 0.8, loud: 1 };
const KEYS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const BLACK = [1, 3, 6, 8, 10];
const DEFAULT_TRACKS = { pulse: ['claves'], bass: ['bass'], drums: ['bass-drum', 'snare'], horns: ['horn'], band: ['tambourine'], breakdown: [] };
const PICKED = '#D9822B'; // picked notes, the cursor and the box being dragged
const GHOST = 'rgba(176, 122, 58, .2)'; // the other layers' notes in a piano roll

// Rows are taller for a finger, and in a narrow window a sound's controls take two lines.
const touch = matchMedia('(pointer: coarse)');
const narrow = matchMedia('(max-width: 1000px)');
const hitRow = () => (narrow.matches ? 58 : touch.matches ? 46 : 38);
const rollRow = () => (touch.matches ? 22 : 15);

/* ---------- the groove being edited ---------- */

let index = null; // samples index.json: instruments and their ranges
const vel = () => VEL[settings.vel] || 0.8;

const whole = () => grooves.find((G) => G.id === settings.groove) || grooves[0];
// The version being edited: the groove in the meter picked (2/4 or 6/8), if it has one.
const now = () => whole()?.versions[settings.meter];
const isHit = (name) => index?.instruments[name]?.kind === 'hit';
const per = (g) => snd.stepsPerBeat(g);
const steps = (g) => g.beats * per(g);
// The variations of a layer in a version, and the tracks being edited: the main take, or the
// variation picked.
const variantsOf = (g, layer) => g.variants?.[layer] || [];
const editing = (g) => variantsOf(g, settings.layer)[settings.variant] || null;
const editTracks = (g) => editing(g)?.tracks || g.layers[settings.layer];
// Every track list in a version: main takes and variations (for length and meter changes).
const allTracks = (g) => [...Object.values(g.layers), ...Object.values(g.variants || {}).flat().map((v) => v.tracks)];
const kindsOf = (tracks) => ({ hit: tracks.filter((t) => isHit(t.inst)), pitched: tracks.filter((t) => !isHit(t.inst)) });
const count = (tracks) => tracks.reduce((n, tr) => n + tr.notes.length, 0);
const sortNotes = (tr) => tr.notes.sort((a, b) => a.s - b.s || (a.m ?? 0) - (b.m ?? 0));
const lockKey = () => (settings.keyLock ? whole().key : null);
const range = (tr) => nt.rollRange(index.instruments[tr.inst]?.zones, tr.notes);
const noteAt = (tr, col, m) => tr.notes.find((n) => n.m === m && col >= n.s && col < n.s + (n.l || 1));

function emptyVersion(meter, beats = 8) {
  return {
    meter,
    beats,
    swing: 0,
    layers: Object.fromEntries(snd.ALL_LAYERS.map((l) => [l, DEFAULT_TRACKS[l].map((inst) => ({ inst, vol: 1, notes: [] }))])),
  };
}

const newId = () => `g-${Date.now().toString(36)}`;
function blank() {
  const taken = new Set(grooves.map((G) => G.name));
  let name = 'New groove';
  for (let n = 2; taken.has(name); n++) name = `New groove ${n}`;
  return { id: newId(), name, key: 5, versions: { [settings.meter]: emptyVersion(settings.meter) } };
}

/* A change to the notes: saved, one undo step, and shown. */
function edited() {
  book.commit();
  refresh();
}

/* Any other change to a groove: the page is built again too. */
function changed() {
  book.commit();
  render();
}

function undo(redo) {
  lanes.cancel();
  book.undo(redo);
  render();
}

/* ---------- editing: kept on this page, never in the grooves (they'd be published) ---------- */

// The notes picked (note objects of the tracks being edited), and the bars a double-click
// picked (Copy takes them as its block).
const sel = new Set();
let selBars = null;
// Copied notes (notes.copyBlock), and the cursor: the step Paste and step recording put notes at.
let clip = null;
let cursor = 0;
// A track's place: groove, meter, layer, take (-1 the main one, else the variation) and its
// place in the take. It outlasts Undo and Restore, which replace the track objects.
const placeKey = (G, g, layer, take, i) => `${G.id}|${g.meter}|${layer}|${take}|${i}`;
const keyOf = (tr) => placeKey(whole(), now(), settings.layer, settings.variant, editTracks(now()).indexOf(tr));
// Muted and soloed tracks (place → 'mute' | 'solo'), and where each piano roll is scrolled to
// (place → the pitch at its top edge, so building the page again keeps the same notes on screen).
const mix = new Map();
const rollTops = new Map();

/* A track list's places shift when a track or variation goes: forget what was kept for them. */
function forget(prefix) {
  for (const m of [mix, rollTops]) for (const k of [...m.keys()]) if (k.startsWith(prefix)) m.delete(k);
  if (target?.startsWith(prefix)) target = null;
}

function unpick() {
  sel.clear();
  selBars = null;
}

function pruneSel(tracks) {
  const alive = new Set(tracks.flatMap((t) => t.notes));
  for (const n of sel) if (!alive.has(n)) sel.delete(n);
  if (!sel.size) selBars = null;
}

const cursorShown = () => settings.tool === 'select' || rec || !!clip;

/* The tracks of a version that are muted or soloed: [place, state]. */
const mixOf = (G, g, layer = null) => [...mix].filter(([k]) => k.startsWith(`${G.id}|${g.meter}|${layer ? `${layer}|` : ''}`));

/* Does this track sound now? Not if it's muted, or if another track of the version is soloed. */
function audible(tr) {
  const s = mix.get(keyOf(tr));
  return mixOf(whole(), now()).some(([, x]) => x === 'solo') ? s === 'solo' : s !== 'mute';
}

/* The version as it sounds with the tracks muted and soloed here, kept while nothing about them
   changes (the game's variation dice are rolled per version, once round the loop). */
let mixed = { g: null, sig: '', out: null };
function sounding(G, g) {
  const shape = snd.ALL_LAYERS.map((l) => `${(g.layers[l] || []).length}.${variantsOf(g, l).map((v) => v.tracks.length).join('.')}`).join(',');
  const sig = `${mixOf(G, g).join(';')}#${shape}#${g.beats}#${g.swing}`;
  if (mixed.g !== g || mixed.sig !== sig) {
    mixed = { g, sig, out: nt.mixVersion(g, (l, take, i) => mix.get(placeKey(G, g, l, take, i)), snd.ALL_LAYERS) };
  }
  return mixed.out;
}

/* The takes with a soloed track: their layers play whatever Hear says, each in that take. */
function soloTakes(G, g) {
  return mixOf(G, g).filter(([, s]) => s === 'solo').map(([k]) => {
    const [l, take] = k.slice(`${G.id}|${g.meter}|`.length).split('|');
    return { l, take: Number(take) };
  });
}

/* ---------- playback ---------- */

let hearing = null; // the groove playing from the list of the game's

function hearLayers(g) {
  if (settings.hear === 'solo') return [settings.layer];
  if (settings.hear === 'breakdown') {
    // With nothing in the breakdown, the game's breathers play the pulse.
    const some = [g.layers.breakdown, ...variantsOf(g, 'breakdown').map((v) => v.tracks)].some((tracks) => count(tracks));
    return [some ? 'breakdown' : 'pulse'];
  }
  return snd.LAYERS.slice(0, snd.LAYERS.indexOf(settings.hear) + 1);
}

/* What plays, asked on every beat. From the game's list: the full band, as the game plays it.
   In the editor: the layers Hear says. The layer being edited plays the take being edited (with
   Variations on, every layer rolls its own as in the game), and a soloed track's layer plays, in
   its take. */
function source() {
  if (settings.view === 'game') {
    const G = grooves.find((x) => x.id === hearing);
    return G ? { g: G.versions['2/4'] || Object.values(G.versions)[0], layers: snd.LAYERS, force: null } : null;
  }
  const G = whole();
  const g = now();
  if (!g) return null;
  const force = settings.roll ? {} : Object.fromEntries(snd.ALL_LAYERS.map((l) => [l, l === settings.layer ? settings.variant : -1]));
  const solos = soloTakes(G, g);
  for (const s of solos) force[s.l] = s.take;
  return { g: sounding(G, g), layers: [...new Set([...hearLayers(g), ...solos.map((s) => s.l)])], force };
}

let frame = 0;
function play() {
  player.play(source, settings.bpm);
  update();
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(tick);
}

function stop() {
  player.stop();
  hearing = null;
  update();
}

// The playhead: the step sounding now.
let head = -1;
function tick() {
  const g = settings.view === 'edit' ? now() : null;
  const at = g ? player.position() : -1;
  const step = at < 0 ? -1 : Math.floor((at % g.beats) * per(g));
  if (step !== head) {
    head = step;
    lanes.playhead(step);
  }
  if (player.playing()) frame = requestAnimationFrame(tick);
}

// An iPad stops a page's sound when it goes to another app; Play starts it again.
document.addEventListener('visibilitychange', () => { if (document.hidden && touch.matches && player.playing()) stop(); });

/* ---------- MIDI keyboard ---------- */

let midiOn = false;
let midiNames = [];
let rec = false; // step recording into the MIDI keyboard's piano roll, at the cursor
let target = null; // place of the piano roll the keyboard plays: the last one touched
const held = new Map(); // key → stops its sound
const keysDown = nt.chords();
let entry = null; // the chord being recorded: { at, l }
const entered = []; // chords recorded, for Backspace

/* The piano roll a MIDI keyboard plays: the last one touched, else the layer's first. */
function midiTrack(g) {
  const pitched = kindsOf(editTracks(g)).pitched;
  return pitched.find((t) => keyOf(t) === target) || pitched[0] || null;
}

async function midiStart(auto = false) {
  try {
    await midi.connect(onMidi, (names) => { midiNames = names; update(); });
    midiOn = true;
  } catch {
    midiOn = false;
    if (!auto) say('This browser didn\'t allow MIDI.', true);
  }
  settings.midi = midiOn;
  book.save();
  render();
}

function midiStop() {
  midi.disconnect();
  for (const stopIt of held.values()) stopIt?.();
  held.clear();
  midiOn = false;
  settings.midi = false;
  setRec(false);
  book.save();
  render();
}

function setRec(on) {
  rec = on;
  entry = null;
  keysDown.reset();
  entered.length = 0;
}

function onMidi({ on, note: m }) {
  const g = settings.view === 'edit' ? now() : null;
  if (!on) {
    held.get(m)?.();
    held.delete(m);
    if (keysDown.release(m) && g) endEntry(g);
    return;
  }
  const tr = g && midiTrack(g);
  if (!tr) return;
  held.get(m)?.();
  held.set(m, player.strike(tr, m, vel(), 6) || null);
  if (rec) record(g, tr, m);
}

/* A key down while recording: its note goes in at the chord's step, for the note length picked
   (Key lock leaves out keys outside the key). */
function record(g, tr, m) {
  const { lo, hi } = range(tr);
  if (m < lo || m > hi || (settings.keyLock && !nt.inKey(m, whole().key))) return;
  const how = keysDown.press(m, performance.now());
  if (how === 'next') endEntry(g);
  if (how !== 'join' || !entry) {
    if (cursor >= steps(g)) cursor = 0;
    entry = { at: cursor, l: Math.min(settings.len, steps(g) - cursor) };
  }
  const i = tr.notes.findIndex((x) => x.s === entry.at && x.m === m);
  if (i >= 0) tr.notes.splice(i, 1);
  tr.notes.push({ s: entry.at, m, l: entry.l, v: vel() });
  sortNotes(tr);
  lanes.draw();
}

/* The chord is done: the cursor moves on past it. */
function endEntry(g) {
  if (!entry) return;
  entered.push(entry);
  if (entered.length > 64) entered.shift();
  cursor = entry.at + entry.l >= steps(g) ? 0 : entry.at + entry.l;
  entry = null;
  edited();
}

/* Backspace while recording: back to the chord before the cursor, taking it out. */
function stepBack(g) {
  const tr = midiTrack(g);
  if (!tr) return;
  const n = steps(g);
  const last = entered[entered.length - 1];
  const back = last && (last.at + last.l) % n === cursor % n ? entered.pop().at : (((cursor - settings.len) % n) + n) % n;
  tr.notes = tr.notes.filter((x) => x.s !== back);
  cursor = back;
  edited();
}

/* ---------- picking, copying, moving ---------- */

/* Movers for the picked notes (notes.moving), each with its track. */
function pickedMovers(g) {
  const out = [];
  for (const tr of editTracks(g)) {
    const hit = isHit(tr.inst);
    const r = hit ? null : range(tr);
    for (const n of tr.notes) if (sel.has(n)) out.push({ ...nt.moving(n, hit, r?.lo, r?.hi), tr });
  }
  return out;
}

function pickAll(g) {
  unpick();
  for (const tr of editTracks(g)) for (const n of tr.notes) sel.add(n);
  refresh();
}

/* Double-click in Select: every note of the bar there, in every track of the take. */
function pickBar(g, col, add) {
  const bar = per(g) * 2;
  const from = Math.floor(col / bar) * bar;
  const to = Math.min(steps(g), from + bar);
  if (!add) sel.clear();
  for (const tr of editTracks(g)) for (const n of tr.notes) if (n.s >= from && n.s < to) sel.add(n);
  selBars = add && selBars ? { from: Math.min(selBars.from, from), to: Math.max(selBars.to, to) } : { from, to };
  refresh();
}

function copySel(g, cut = false) {
  const tracks = editTracks(g);
  const kinds = kindsOf(tracks);
  const entries = [];
  for (const tr of tracks) {
    const hit = isHit(tr.inst);
    for (const n of tr.notes) if (sel.has(n)) entries.push({ hit, inst: tr.inst, k: kinds[hit ? 'hit' : 'pitched'].indexOf(tr), n });
  }
  const block = nt.copyBlock(entries, per(g), selBars);
  if (!block) return;
  clip = block;
  // Paste goes right after what was copied: Ctrl+V again and again fills the bars that follow.
  cursor = block.from + block.span >= steps(g) ? 0 : block.from + block.span;
  if (cut) deleteSel(g);
  else refresh();
}

function paste(g) {
  if (!clip) return;
  const n = steps(g);
  const at = cursor < n ? cursor : 0;
  const put = nt.pasteBlock(clip, kindsOf(editTracks(g)), at, n, range);
  unpick();
  for (const x of put) sel.add(x);
  if (put.size) selBars = { from: at, to: Math.min(n, at + clip.span) };
  cursor = at + clip.span >= n ? 0 : at + clip.span;
  edited();
}

function deleteSel(g) {
  for (const tr of editTracks(g)) tr.notes = tr.notes.filter((n) => !sel.has(n));
  unpick();
  edited();
}

/* Arrow keys with notes picked: a step sideways (a beat with Shift), a half step or scale
   step up and down (an octave with Shift). */
function nudge(g, key, big) {
  const items = pickedMovers(g);
  const across = { ArrowLeft: -1, ArrowRight: 1 }[key] || 0;
  const up = { ArrowUp: 1, ArrowDown: -1 }[key] || 0;
  const done = nt.shiftNotes(items, { dc: across * (big ? per(g) : 1), dp: up, steps: steps(g), key: lockKey(), octave: big && !!up });
  const moved = new Set(items.map((it) => it.n));
  for (const tr of editTracks(g)) { nt.dropCovered(tr.notes, moved); sortNotes(tr); }
  const first = done.dp && items.find((it) => !it.hit);
  if (first) player.strike(first.tr, first.n.m, vel());
  edited();
}

/* ---------- the page ---------- */

// The parts of the page that follow the notes and settings: brought up to date without building
// the page again, so a note goes in without a hitch on an iPad.
let followers = [];
function follow(el, show) {
  followers.push(() => show(el));
  show(el);
  return el;
}
function update() {
  if (now()) pruneSel(editTracks(now()));
  for (const show of followers) show();
}
function refresh() {
  update();
  if (now()) lanes.draw();
}

/* Builds the page. It stays scrolled where it was, with the same panel open and the same button
   under the keyboard. */
function render() {
  const open = [...app.querySelectorAll('details[open]')].map((d) => d.dataset.pop);
  const at = document.activeElement?.dataset?.k;
  const y = window.scrollY;
  const G = whole();
  const g = now();
  lanes.clear();
  followers = [];
  book.showing();
  if (g) {
    if (!editing(g)) settings.variant = -1;
    if (!LENGTHS[g.meter][settings.len]) settings.len = 1;
    if (cursor >= steps(g)) cursor = 0;
    pruneSel(editTracks(g));
    player.load(g);
  }
  app.replaceChildren(header(G, g), ...(settings.view === 'game' ? gamePage() : g ? editor(G, g) : [startVersion(G)]));
  for (const d of app.querySelectorAll('details')) if (open.includes(d.dataset.pop)) d.open = true;
  // Size and draw the grids now, before the browser lays out the page.
  lanes.draw();
  placeRolls();
  if (at) app.querySelector(`[data-k="${at}"]`)?.focus({ preventScroll: true });
  if (window.scrollY !== y) window.scrollTo(0, y);
}
window.addEventListener('resize', () => lanes.draw());

/* A word at the foot of the page, for a while. Trouble stays until it's tapped. */
const status = h('p', { class: 'status', role: 'status', hidden: true, onclick: () => say('') });
document.body.append(status);
let fades = 0;
function say(text, trouble = false) {
  clearTimeout(fades);
  status.textContent = text;
  status.hidden = !text;
  status.classList.toggle('trouble', trouble);
  if (text && !trouble) fades = setTimeout(() => say(''), 6000);
}

/* ---------- controls ---------- */

/* A row of choices ({ value: what it shows }, or pairs), one of them on: value() says which. id
   names it, for the keyboard. */
function seg(id, options, value, pick, { titles = {}, cls = '' } = {}) {
  return h('span', { class: `seg ${cls}` }, (Array.isArray(options) ? options : Object.entries(options)).map(([v, what]) => follow(
    h('button', { title: titles[v] || null, 'aria-label': cls ? titles[v] : null, dataset: { k: `${id}-${v}` }, onclick: () => pick(v) }, what),
    (b) => {
      const on = String(v) === String(value());
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    },
  )));
}

/* A setting that's on or off. */
function toggle(text, key, title, cls = '') {
  return h('label', { class: `toggle ${cls}`, title },
    h('input', { type: 'checkbox', checked: settings[key], onchange: (e) => { settings[key] = e.target.checked; book.save(); refresh(); } }), text);
}

/* A slider, 0 to 1 unless told: it takes effect as it moves, and is one undo step once let go. */
function slider(get, set, { max = 1, min = 0, step = 0.01, title }) {
  return follow(h('input', { type: 'range', min, max, step, title, 'aria-label': title,
    oninput: (e) => { set(Number(e.target.value)); refresh(); }, onchange: edited }), (el) => { el.value = get(); });
}
const percent = (get) => follow(h('span', { class: 'total' }), (el) => { el.textContent = `${Math.round(get() * 100)}%`; });

/* A panel that opens under its button (the page scrolls to show all of it), until a press
   outside it or Escape. */
function pop(id, label, kids, { title = null, cls = '' } = {}) {
  const panel = h('div', { class: 'panel' }, kids);
  return h('details', { class: `pop ${cls}`, dataset: { pop: id } },
    h('summary', { class: label instanceof Element ? 'only' : '', title, 'aria-label': title, onclick: () => requestAnimationFrame(() => panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' })) }, label), panel);
}
function shutPops(but = null) {
  let any = false;
  for (const d of document.querySelectorAll('details.pop[open]')) if (!d.contains(but)) { d.open = false; any = true; }
  return any;
}
// On a grid, the press that shuts one writes nothing.
document.addEventListener('pointerdown', (e) => {
  if (shutPops(e.target) && e.target.matches('canvas')) { e.stopPropagation(); e.preventDefault(); }
}, true);

const undoButtons = () => h('span', { class: 'undo' },
  follow(h('button', { class: 'icon', title: 'Undo (Ctrl+Z)', 'aria-label': 'Undo', onclick: () => undo() }, icon('undo')), (b) => { b.disabled = !book.canUndo(); }),
  follow(h('button', { class: 'icon', title: 'Redo (Ctrl+Shift+Z)', 'aria-label': 'Redo', onclick: () => undo(true) }, icon('redo')), (b) => { b.disabled = !book.canRedo(); }));

const tempos = () => h('span', { class: 'tempo', title: 'Tempo' }, h('span', { class: 'beat' }, icon('Quarter'), '='),
  seg('bpm', TEMPOS, () => settings.bpm, (v) => { settings.bpm = Number(v); player.tempo(settings.bpm); book.save(); update(); }));

/* ---------- the top of the page ---------- */

const mark = syncMark(book.sync);
const restore = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: () => { restoreFile(restore.files[0]); restore.value = ''; } });

function header(G, g) {
  return h('header', { class: 'top' },
    h('h1', {}, 'Groove Lab'),
    seg('view', { edit: 'Editor', game: 'In the game' }, () => settings.view, (v) => { stop(); settings.view = v; book.save(); render(); }),
    settings.view === 'edit' ? h('span', { class: 'open' },
      h('select', { class: 'pick', 'aria-label': 'Groove', dataset: { k: 'groove' }, onchange: (e) => openGroove(e.target.value) },
        grooves.map((x) => h('option', { value: x.id, selected: x === G }, x.name))),
      g ? pop('groove', `${KEYS[G.key]} major · ${g.beats} beats`, groovePanel(G, g)) : null,
      seg('meter', Object.fromEntries(Object.keys(snd.METERS).map((m) => [m, G.versions[m] ? m : `${m} +`])), () => settings.meter, setMeter),
      h('button', { onclick: () => add(blank()) }, 'New')) : null,
    h('span', { class: 'end' }, mark,
      pop('more', icon('more'), [
        h('button', { onclick: () => { shutPops(); showControls(); } }, 'Controls'),
        h('button', { onclick: () => { shutPops(); download(); } }, 'Download'),
        h('button', { onclick: () => { shutPops(); restore.click(); } }, 'Restore'),
      ], { title: 'More', cls: 'menu right' }),
      restore,
      follow(h('button', { class: 'primary', onclick: publish }), (b) => { b.disabled = publishing; b.textContent = publishing ? 'Publishing…' : 'Publish to site'; })));
}

/* Opens a groove, in the meter picked if it has that version. */
function openGroove(id) {
  settings.groove = id;
  if (!now()) settings.meter = Object.keys(whole().versions)[0];
  book.save();
  render();
}

function setMeter(m) {
  if (!whole().versions[m]) stop();
  settings.meter = m;
  book.save();
  render();
}

function add(G) {
  grooves.push(G);
  settings.groove = G.id;
  settings.variant = -1;
  shutPops();
  changed();
}

function remove(G) {
  forget(`${G.id}|`);
  grooves.splice(grooves.indexOf(G), 1);
  if (settings.groove === G.id) settings.groove = grooves[0].id;
  if (!now()) settings.meter = Object.keys(whole().versions)[0];
  shutPops();
  changed();
}

/* The groove something typed is for, as it is now: another device's changes to it can come in
   meanwhile (or it's gone, and so is what was typed). */
const current = (id) => grooves.find((x) => x.id === id) || {};
function rename(id, name) {
  if (name.trim()) current(id).name = name.trim();
  changed();
}

/* The groove's name, key, length and swing, and what to do with the whole of it. */
function groovePanel(G, g) {
  return [
    h('label', {}, 'Name', h('input', { class: 'name', value: G.name, onchange: (e) => rename(G.id, e.target.value) })),
    h('label', {}, 'Key', h('select', { dataset: { k: 'key' }, onchange: (e) => { G.key = Number(e.target.value); changed(); } },
      KEYS.map((k, i) => h('option', { value: i, selected: i === G.key }, `${k} major`)))),
    h('div', { class: 'row' }, 'Length', seg('beats', { 8: '8 beats', 16: '16 beats' }, () => g.beats, (v) => setLength(g, Number(v)))),
    g.meter === '6/8' ? null : h('label', {}, 'Swing', slider(() => g.swing, (v) => { g.swing = v; }, { title: 'Swing' }), percent(() => g.swing)),
    h('div', { class: 'row' },
      h('button', { onclick: () => add({ ...structuredClone(G), id: newId(), name: `${G.name} copy` }) }, 'Copy'),
      Object.keys(G.versions).length > 1 ? confirmButton(`Remove ${g.meter}`, 'Remove?', () => {
        forget(`${G.id}|${g.meter}|`);
        delete G.versions[g.meter];
        settings.meter = Object.keys(G.versions)[0];
        changed();
      }) : null,
      grooves.length > 1 ? confirmButton('Delete', 'Delete?', () => remove(G)) : null),
  ];
}

/* A panel in front of the page. Resolves to the answer it's closed with ('' for Escape). */
function dialog(...kids) {
  return new Promise((done) => {
    const d = h('dialog', { class: 'ask' }, kids);
    d.addEventListener('close', () => { d.remove(); done(d.returnValue); }, { once: true });
    document.body.append(d);
    d.showModal();
  });
}
const answers = (...list) => h('div', { class: 'bar' }, h('span', { class: 'grow' }),
  list.map(([answer, text, cls]) => h('button', { class: cls || '', onclick: (e) => e.target.closest('dialog').close(answer) }, text)));

const FINGER = [['Tap', 'Add a note, or take one out'], ['Drag sideways', 'Write a longer one'], ['Drag a note', 'Move it'],
  ['Drag its end', 'Make it longer or shorter'], ['Swipe up or down', 'Scroll'], ['Two fingers', 'Scroll and zoom'],
  ['Select, then drag', 'Pick notes'], ['Select, then double-tap', 'Pick the bar']];
const MOUSE = [['Click', 'Add a note, or take one out'], ['Drag', 'Write a longer one'], ['Drag a note', 'Move it'],
  ['Drag its end', 'Make it longer or shorter'], ['Shift+drag', 'Pick notes'], ['Arrows', 'Move the picked notes (Shift: a beat, an octave)'],
  ['Ctrl+C, X, V', 'Copy, cut, paste at the cursor'], ['Ctrl+A', 'Pick everything'], ['Delete', 'Take out the picked notes'],
  ['Ctrl+Z', 'Undo'], ['Space', 'Play or stop'], ['Ctrl+wheel', 'Zoom (Shift: taller rows)']];
const showControls = () => dialog(
  h('table', {}, (touch.matches ? FINGER : MOUSE).map(([what, does]) => h('tr', {}, h('th', {}, what), h('td', {}, does)))),
  answers(['', 'Close']));

/* ---------- the editor ---------- */

function editor(G, g) {
  const tracks = editTracks(g);
  const { hit, pitched } = kindsOf(tracks);
  return [
    h('div', { class: 'dock' }, transport(), brush(g), layerTabs(G, g)),
    takes(G, g),
    h('section', { class: 'card tracks' },
      split('ruler', null, ruler(g)),
      split('ruler', null, lanes.hbar),
      hit.length ? hitCard(g, hit) : null,
      ...pitched.map((tr) => rollCard(g, tr)),
      tracks.length ? null : h('p', { class: 'empty' }, 'No sounds yet')),
  ];
}

function transport() {
  return h('div', { class: 'bar transport' },
    follow(h('button', { class: 'primary play', title: 'Play or stop (Space)', onclick: () => (player.playing() ? stop() : play()) }), (b) => {
      const on = player.playing();
      b.classList.toggle('on', on);
      b.replaceChildren(icon(on ? 'stop' : 'play'), on ? 'Stop' : 'Play');
    }),
    tempos(),
    seg('hear', HEAR, () => settings.hear, (v) => { settings.hear = v; book.save(); update(); }, { titles: HEAR_TITLES }),
    toggle('Variations', 'roll', 'Off: the layer you are editing plays the take you picked. On: every layer rolls its variations each time round, as in the game.'),
    h('span', { class: 'grow' }),
    zoomButtons());
}

const ZOOMS = [
  [['narrower', 'Narrower steps', 1 / 1.5, 1, () => settings.zoomX <= lanes.ZOOM_X[0]], ['wider', 'Wider steps', 1.5, 1, () => settings.zoomX >= lanes.ZOOM_X[1]]],
  [['shorter', 'Shorter rows', 1, 1 / 1.3, () => settings.zoomY <= lanes.ZOOM_Y[0]], ['taller', 'Taller rows', 1, 1.3, () => settings.zoomY >= lanes.ZOOM_Y[1]]],
];
const zoomButtons = () => h('span', { class: 'zoom' }, ZOOMS.map((pair) => h('span', { class: 'seg icons' }, pair.map(([name, title, fx, fy, done]) => follow(
  h('button', { title, 'aria-label': title, onclick: () => lanes.zoomBy(fx, fy) }, icon(name)), (b) => { b.disabled = done(); })))));

function brush(g) {
  const select = settings.tool === 'select';
  const pickedVel = () => ([...sel].reduce((a, n) => a + (n.v ?? 0.8), 0) / sel.size) || vel();
  const lengths = LENGTHS[g.meter];
  return h('div', { class: 'bar brush' },
    seg('tool', { draw: 'Draw', select: 'Select' }, () => settings.tool, (v) => { settings.tool = v; book.save(); render(); }),
    select ? h('span', { class: 'picks' },
      follow(h('button', { title: 'Copy (Ctrl+C)', onclick: () => copySel(g) }, 'Copy'), (b) => { b.disabled = !sel.size; }),
      follow(h('button', { title: 'Paste at the cursor (Ctrl+V)', onclick: () => paste(g) }, 'Paste'), (b) => { b.disabled = !clip; }),
      follow(h('button', { class: 'danger', title: 'Delete the picked notes', onclick: () => deleteSel(g) }, 'Delete'), (b) => { b.disabled = !sel.size; })) : null,
    !select || rec ? seg('len', Object.fromEntries(Object.entries(lengths).map(([l, name]) => [l, icon(name)])), () => settings.len,
      (v) => { settings.len = Number(v); book.save(); refresh(); }, { titles: lengths, cls: 'icons' }) : null,
    seg('vel', VELS, () => settings.vel, (v) => {
      settings.vel = v;
      for (const n of sel) n.v = VEL[v];
      book.save();
      edited();
    }, { titles: { soft: 'Soft', normal: 'Normal', loud: 'Loud' }, cls: 'dynamics' }),
    select ? follow(slider(pickedVel, (v) => { for (const n of sel) n.v = v; }, { min: 0.05, step: 0.05, title: 'Velocity' }), (el) => { el.disabled = !sel.size; }) : null,
    toggle('Key lock', 'keyLock', 'Only notes in the key can be placed, and notes move by scale steps'),
    toggle('Other layers', 'ghosts', 'Show the other layers\' notes faintly in each piano roll', 'ghosts'),
    midiControls(),
    h('span', { class: 'grow' }),
    undoButtons());
}

function midiControls() {
  if (!midi.supported()) return null;
  if (!midiOn) return h('button', { title: 'Play and step record with a MIDI keyboard', onclick: () => midiStart() }, 'MIDI');
  return h('span', { class: 'seg midi' },
    follow(h('button', { class: 'on midi-name', title: 'Turn the MIDI keyboard off', onclick: midiStop }), (b) => { b.textContent = midiNames[0] || 'No keyboard'; }),
    h('button', { class: rec ? 'on rec' : '', 'aria-pressed': String(rec), title: 'Step record: each note or chord goes in at the cursor for the note length, and the cursor moves on (→ for a rest, Backspace to go back)',
      onclick: () => { setRec(!rec); render(); } }, 'Rec'));
}

/* The six layers, each with when it plays, its notes, and how many variations it has. */
function layerTabs(G, g) {
  return h('div', { class: 'layers' }, snd.ALL_LAYERS.map((l) => {
    const info = snd.layerInfo(G, l);
    const vars = variantsOf(g, l).length;
    return follow(h('button', { class: `layer-tab${l === settings.layer ? ' on' : ''}`, 'aria-pressed': String(l === settings.layer), dataset: { k: `layer-${l}` },
      onclick: () => { settings.layer = l; settings.variant = -1; book.save(); render(); } },
      h('span', { class: 'ic' }, info.icon), h('b', {}, info.name), h('small', {}),
      vars ? h('span', { class: 'vars', title: `${vars} variation${vars === 1 ? '' : 's'}` }, `+${vars}`) : null),
    (b) => {
      const states = mixOf(G, g, l).map(([, s]) => s);
      const n = count(g.layers[l]);
      b.querySelector('small').replaceChildren(WHEN[l], h('span', { class: 'n' }, ` · ${n} note${n === 1 ? '' : 's'}`),
        `${states.includes('solo') ? ' 🎧' : ''}${states.includes('mute') ? ' 🔇' : ''}`);
    });
  }));
}

/* The layer's takes: the main one and its variations, and a variation's chance. Then the sounds
   to add, and the layer's own name and icon. */
function takes(G, g) {
  const l = settings.layer;
  const vars = variantsOf(g, l);
  const v = editing(g);
  const name = `Variation ${settings.variant + 1}`;
  return h('div', { class: 'bar takes' },
    vars.length ? seg('take', [[-1, 'Main'], ...vars.map((x, k) => [k, [h('span', { class: 'long' }, 'Variation '), k + 1]])], () => settings.variant,
      (k) => { settings.variant = Number(k); book.save(); render(); }) : null,
    h('button', { class: 'quiet', title: 'Another take on the layer, starting as a copy of the main one', onclick: () => {
      g.variants ||= {};
      (g.variants[l] ||= []).push({ chance: 0.25, tracks: structuredClone(g.layers[l]) });
      settings.variant = g.variants[l].length - 1;
      changed();
    } }, icon('plus'), 'Variation'),
    v ? h('label', { title: 'How often it plays in place of the main take, each time round the loop' }, 'Chance',
      slider(() => v.chance, (x) => { v.chance = x; }, { step: 0.05, title: `${name}'s chance` }), percent(() => v.chance)) : null,
    v ? confirmButton('Delete', 'Delete?', () => {
      forget(`${G.id}|${g.meter}|${l}|`);
      g.variants[l].splice(settings.variant, 1);
      if (!g.variants[l].length) delete g.variants[l];
      if (!Object.keys(g.variants).length) delete g.variants;
      settings.variant = -1;
      changed();
    }) : null,
    h('span', { class: 'grow' }),
    addSound(g),
    pop('layer', icon('more'), layerPanel(G, g), { title: 'Layer', cls: 'right' }));
}

/* The layer's name and its icon in the game (the groove's own), and clearing it. */
function layerPanel(G, g) {
  const l = settings.layer;
  const info = snd.layerInfo(G, l);
  const set = (key, value) => {
    const to = current(G.id);
    (to.layerInfo ||= {})[l] = { ...(to.layerInfo[l] || {}), [key]: value };
    changed();
  };
  return [
    h('label', {}, 'Name', h('input', { class: 'name', maxlength: 24, value: info.name, 'aria-label': 'Layer name', onchange: (e) => set('name', e.target.value.trim() || snd.LAYER_DEFAULTS[l].name) })),
    h('label', {}, 'Icon', h('input', { class: 'emoji', maxlength: 8, value: info.icon, onchange: (e) => { if (e.target.value.trim()) set('icon', e.target.value.trim()); } })),
    h('div', { class: 'pick-grid icon-grid' }, ICONS.map((ic) => h('button', { class: ic === info.icon ? 'on' : '', onclick: () => set('icon', ic) }, ic))),
    h('div', { class: 'row' }, confirmButton('Clear layer', 'Clear?', () => { for (const tr of editTracks(g)) tr.notes = []; shutPops(); changed(); })),
  ];
}

/* ---------- sounds ---------- */

/* The sound picker's sections, in order. A sound not listed goes under Other. */
const SECTIONS = [
  ['Keys and mallets', ['piano', 'electric-piano', 'organ', 'marimba', 'xylophone', 'glockenspiel', 'kalimba', 'harp']],
  ['Guitars and bass', ['guitar', 'electric-guitar', 'ukulele', 'banjo', 'electric-bass', 'bass', 'bass-pizz']],
  ['Synths', ['synth-lead', 'synth-pad', 'synth-bass']],
  ['Strings', ['violin', 'violin-pizz', 'violins', 'violas', 'viola-pizz', 'cello', 'cello-pizz-solo', 'cellos', 'cello-pizz', 'pizzicato']],
  ['Woodwinds', ['flute', 'oboe', 'clarinet', 'bassoon', 'tenor-sax']],
  ['Brass', ['trumpet', 'horn', 'trombone', 'tuba']],
  ['Drum kit', ['kit-kick', 'kit-snare', 'kit-snare-ghost', 'kit-cross-stick', 'kit-hihat-closed', 'kit-hihat-pedal',
    'kit-hihat-open', 'kit-tom-high', 'kit-tom-low', 'kit-ride', 'kit-ride-bell', 'kit-crash', 'kit-splash']],
  ['Hand drums', ['conga', 'bongo-high', 'bongo-low', 'log-drum-high', 'log-drum-low']],
  ['Shakers and scrapers', ['shaker', 'cabasa', 'guiro', 'tambourine', 'tambourine-shake', 'tambourine-roll', 'sleigh-bells']],
  ['Hands and feet', ['snap', 'clap', 'pat', 'stamp']],
  ['Bells and wood', ['claves', 'cowbell', 'agogo', 'triangle', 'triangle-roll', 'finger-cymbals']],
  ['Concert percussion', ['snare', 'snare-roll', 'bass-drum', 'cymbal', 'sus-cymbal', 'sus-cymbal-roll', 'gong', 'timpani', 'timpani-roll']],
];

/* Sections with the sounds index.json has, for a picker or a track's select. */
function sections(filter = () => true) {
  const all = index.instruments;
  const listed = new Set(SECTIONS.flatMap(([, ids]) => ids));
  const out = SECTIONS.map(([title, ids]) => [title, ids.filter((id) => all[id] && filter(all[id]))]);
  out.push(['Other', Object.keys(all).filter((id) => !listed.has(id) && filter(all[id]))]);
  return out.filter(([, ids]) => ids.length);
}

/* A sound just picked is heard once: a pitched one on the groove's do, about its middle. */
async function tryOut(g, tr) {
  await player.load(g);
  if (player.playing()) return;
  if (isHit(tr.inst)) { player.strike(tr, null, vel()); return; }
  const { lo, hi } = range(tr);
  const mid = Math.round((lo + hi) / 2);
  player.strike(tr, mid - ((((mid - whole().key) % 12) + 12) % 12), vel());
}

function addSound(g) {
  return pop('add', [icon('plus'), 'Add a sound'], h('div', { class: 'cols' }, sections().map(([title, ids]) => h('div', { class: 'pick-group' },
    h('h3', {}, title),
    h('div', { class: 'pick-grid' }, ids.map((id) => h('button', { onclick: () => {
      const tr = { inst: id, vol: 1, notes: [] };
      editTracks(g).push(tr);
      shutPops();
      changed();
      tryOut(g, tr);
    } }, index.instruments[id].label)))))), { cls: 'sounds right' });
}

function instrumentSelect(g, tr) {
  const hit = isHit(tr.inst);
  return h('select', { 'aria-label': 'Sound', onchange: (e) => { tr.inst = e.target.value; changed(); tryOut(g, tr); } },
    sections((s) => (s.kind === 'hit') === hit).map(([title, ids]) => h('optgroup', { label: title },
      ids.map((n) => h('option', { value: n, selected: n === tr.inst }, index.instruments[n].label)))));
}

const volume = (tr) => slider(() => tr.vol, (v) => { tr.vol = v; }, { max: 1.5, title: 'Volume' });

function removeSound(g, tr, text = null) {
  return h('button', { class: text ? 'danger' : 'icon', title: 'Remove this sound', 'aria-label': text ? null : 'Remove this sound', onclick: () => {
    forget(`${whole().id}|${g.meter}|${settings.layer}|${settings.variant}|`);
    const list = editTracks(g);
    list.splice(list.indexOf(tr), 1);
    changed();
  } }, text || icon('remove'));
}

/* Mute and solo, while you listen here (never published). */
function mixTools(tr) {
  const k = keyOf(tr);
  const button = (text, state, title) => follow(h('button', { title, 'aria-label': title, onclick: () => {
    if (mix.get(k) === state) mix.delete(k);
    else mix.set(k, state);
    refresh();
  } }, text), (b) => {
    const on = mix.get(k) === state;
    b.className = on ? `on ${state}` : '';
    b.setAttribute('aria-pressed', String(on));
  });
  return h('span', { class: 'ms' }, button('M', 'mute', 'Mute'), button('S', 'solo', 'Solo'));
}

/* A piano roll's transpose buttons: its picked notes, or all of them. Key lock moves by
   scale steps. */
function transposeTools(g, tr) {
  const movers = () => {
    const { lo, hi } = range(tr);
    const mine = tr.notes.filter((n) => sel.has(n));
    return (mine.length ? mine : tr.notes).map((n) => nt.moving(n, false, lo, hi));
  };
  const button = (text, way, dp, octave) => follow(h('button', { class: 'icon', onclick: () => {
    const items = movers();
    nt.shiftNotes(items, { dp, steps: steps(g), key: lockKey(), octave });
    nt.dropCovered(tr.notes, new Set(items.map((it) => it.n)));
    sortNotes(tr);
    if (items.length) player.strike(tr, items[0].n.m, vel());
    edited();
  } }, text), (b) => {
    b.title = `${way} ${octave ? 'an octave' : lockKey() != null ? 'a scale step' : 'a half step'}`;
    b.setAttribute('aria-label', b.title);
    b.disabled = !nt.canShift(movers(), dp, { key: lockKey(), octave });
  });
  return h('span', { class: 'shift' }, button('8vb', 'Down', -1, true), button(icon('down'), 'Down', -1, false), button(icon('up'), 'Up', 1, false), button('8va', 'Up', 1, true));
}

/* ---------- the tracks and their grids (lanes.js) ---------- */

/* What a press changes can be taken back (a second finger lands): the notes as they were, the
   same note objects, since the picks hold them. */
let saved = [];
let picked = [];
let cursorWas = 0;
let zoomSave = 0;
lanes.setup({
  zoom: settings,
  steps: () => steps(now()),
  before() {
    saved = editTracks(now()).map((tr) => [tr, [...tr.notes], tr.notes.map((n) => ({ ...n }))]);
    picked = [...sel];
    cursorWas = cursor;
  },
  takeBack() {
    for (const [tr, list, was] of saved) {
      list.forEach((n, i) => { for (const k of Object.keys(n)) delete n[k]; Object.assign(n, was[i]); });
      tr.notes.splice(0, tr.notes.length, ...list);
    }
    unpick();
    for (const n of picked) sel.add(n);
    cursor = cursorWas;
    refresh();
  },
  lifted: edited,
  scrolled(it) { if (it.kind === 'roll') rollTops.set(it.id, it.hi + 1 - it.el.scrollTop / it.rowH); },
  zoomed() {
    update();
    clearTimeout(zoomSave);
    zoomSave = setTimeout(book.save, 400);
  },
});

/* Piano rolls open scrolled to their notes (or the middle of the instrument), then keep the
   same pitch at the top while the page is built again (Undo, Restore, another layer and back). */
function placeRolls() {
  for (const it of lanes.all()) {
    if (it.kind !== 'roll') continue;
    const { notes } = it.tr;
    const middle = notes.length ? notes.reduce((a, n) => a + n.m, 0) / notes.length : (it.lo + it.hi) / 2;
    const top = rollTops.get(it.id) ?? middle + it.h / it.rowH / 2;
    it.el.scrollTop = (it.hi + 1 - top) * it.rowH;
  }
  lanes.draw();
}

/* A row of the tracks: what's at its left, and its lane. */
const split = (cls, side, lane) => h('div', { class: `split ${cls}` }, h('div', { class: 'heads' }, side), lane);

/* The beats' numbers. Drags the grids along the loop when they're wider than the page. */
function ruler(g) {
  return lanes.lane({ id: 'ruler', kind: 'ruler', rows: 1, rowH: 22, g,
    down: (e, it) => lanes.slide(e, it, (at) => { if (at && cursorShown()) { cursor = at.col; lanes.draw(); } }),
    draw(c, it) {
      c.font = '500 13px Fredoka, sans-serif';
      c.textBaseline = 'middle';
      const [s0, s1] = lanes.stepsShown(it);
      for (let s = s0 - (s0 % per(g)); s < s1; s += per(g)) {
        const x = lanes.stepX(it, s);
        if (x < GUTTER - 6) continue;
        c.fillStyle = s % (per(g) * 2) ? '#8A968C' : '#2F4A3A';
        c.fillText(String(s / per(g) + 1), x + 1, 11);
      }
    } }).el;
}

function hitCard(g, tracks) {
  const rowH = hitRow();
  const it = lanes.lane({ id: 'hits', kind: 'hits', rows: tracks.length, rowH, g, tracks, draw: drawHits, down: hitDown, keys: keyDown });
  it.rects = () => tracks.flatMap((tr, r) => tr.notes.map((n) => ({ n, s: n.s, l: 1, r })));
  return split('hits', tracks.map((tr) => quieter(h('div', { class: 'head', style: `height:${rowH}px` },
    mixTools(tr), instrumentSelect(g, tr),
    h('span', { class: 'level' }, volume(tr), removeSound(g, tr)),
    pop(`track-${keyOf(tr)}`, icon('more'), [h('label', {}, 'Volume', volume(tr)), removeSound(g, tr, 'Remove')], { title: 'Volume', cls: 'track' })), tr)), it.el);
}

/* A track's controls are faint while it's muted, or another is soloed. */
const quieter = (el, tr) => follow(el, (x) => x.classList.toggle('quiet', !audible(tr)));

function rollCard(g, tr) {
  const { lo, hi } = range(tr);
  const it = lanes.lane({ id: keyOf(tr), kind: 'roll', rows: hi - lo + 1, rowH: rollRow(), g, tr, lo, hi, draw: drawRoll, down: rollDown, keys: keyDown,
    // A resize cursor over a note's right end, a hand over the rest of it, a crosshair where
    // Select drags a box.
    hover(e, me) {
      const at = lanes.cellAt(e, me);
      const n = at && noteAt(tr, at.col, hi - at.row);
      me.canvas.style.cursor = !n ? (at && settings.tool === 'select' ? 'crosshair' : '') : atEnd(e, me, n) ? 'ew-resize' : 'grab';
    } });
  it.rects = () => tr.notes.map((n) => ({ n, s: n.s, l: n.l || 1, r: hi - n.m }));
  const side = quieter(h('div', { class: 'head' },
    instrumentSelect(g, tr), h('span', { class: 'line' }, mixTools(tr), volume(tr), removeSound(g, tr)), transposeTools(g, tr)), tr);
  return follow(split('roll', side, it.el), (el) => el.classList.toggle('midi', midiOn && midiTrack(g) === tr));
}

/* ---------- drawing ---------- */

/* Columns: shaded by bar of 2/4, lines on 16ths, beats and bars. */
function columns(c, it) {
  const { g } = it;
  const bar = per(g) * 2;
  const [s0, s1] = lanes.stepsShown(it);
  for (let s = s0 - (s0 % bar); s < s1; s += bar) {
    c.fillStyle = (s / bar) % 2 ? '#F3EEE1' : '#FFFFFF';
    c.fillRect(lanes.stepX(it, s), 0, lanes.stepX(it, s + bar) - lanes.stepX(it, s), it.h);
  }
  for (let s = s0; s <= s1; s++) {
    // Bar, beat, then the 8ths of a 6/8 beat, then 16ths.
    c.fillStyle = s % bar === 0 ? '#9AA79C' : s % per(g) === 0 ? '#C9CFC4' : g.meter === '6/8' && s % 2 === 0 ? '#DCD8CB' : '#EFEBE0';
    c.fillRect(Math.min(lanes.stepX(it, s), it.w - 1), 0, 1, it.h);
  }
}

function rect(c, x, y, w, hgt, r) {
  c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, hgt, r);
  else c.rect(x, y, w, hgt); // Safari before 16
}

const noteFill = (v, quiet) => `rgba(47, 74, 58, ${(0.35 + 0.65 * Math.min(1, v ?? 0.8)) * (quiet ? 0.3 : 1)})`;

/* The notes in view; a picked one has an outline. */
function drawNotes(c, it, quiet, pad, r) {
  const [r0, r1] = lanes.rowsShown(it);
  for (const { n, s, l, r: row } of it.rects()) {
    const x = lanes.stepX(it, s);
    const w = lanes.stepX(it, s + l) - x;
    if (row < r0 || row >= r1 || x + w < GUTTER || x > it.w) continue;
    c.fillStyle = noteFill(n.v, quiet(row));
    rect(c, x + 1 + pad, lanes.rowY(it, row) + pad + 1, w - 1 - pad * 2, it.rowH - 2 - pad * 2, r);
    c.fill();
    if (!sel.has(n)) continue;
    c.lineWidth = 2;
    c.strokeStyle = PICKED;
    c.stroke();
  }
}

/* Over a grid: the cursor (with step recording, the step and length the next chord takes in the
   keyboard's piano roll) and the box being dragged. */
function overlay(c, it) {
  const { g } = it;
  if (cursorShown()) {
    const x = lanes.stepX(it, cursor);
    if (rec && it.tr && it.tr === midiTrack(g)) {
      c.fillStyle = 'rgba(217, 130, 43, .14)';
      c.fillRect(x, 0, lanes.stepX(it, Math.min(steps(g), cursor + settings.len)) - x, it.h);
    }
    c.fillStyle = PICKED;
    c.fillRect(x - 1, 0, 2, it.h);
  }
  if (!it.box) return;
  const { x0, y0, x1, y1 } = it.box;
  const at = [x0 - lanes.x() + 0.5, y0 - it.oy + 0.5, x1 - x0, y1 - y0];
  c.fillStyle = 'rgba(217, 130, 43, .1)';
  c.fillRect(...at);
  c.strokeStyle = PICKED;
  c.lineWidth = 1;
  c.setLineDash([4, 3]);
  c.strokeRect(...at);
  c.setLineDash([]);
}

function drawHits(c, it) {
  const { tracks } = it;
  columns(c, it);
  c.fillStyle = '#E4DCC8';
  for (let r = 1; r < it.rows; r++) c.fillRect(GUTTER, r * it.rowH, it.w - GUTTER, 1);
  drawNotes(c, it, (r) => !audible(tracks[r]), Math.max(1, Math.min(4, it.cw * 0.1)), 4);
  overlay(c, it);
  // Each row's pad.
  c.clearRect(0, 0, GUTTER, it.h);
  tracks.forEach((tr, r) => {
    const y = r * it.rowH + it.rowH / 2;
    c.fillStyle = it.lit === r ? '#E9B44C' : '#EFE8D6';
    rect(c, 2, y - 14, GUTTER - 10, 28, 8);
    c.fill();
    c.fillStyle = it.lit === r ? '#2F4A3A' : '#8A968C';
    c.beginPath();
    c.moveTo(16, y - 5);
    c.lineTo(24, y);
    c.lineTo(16, y + 5);
    c.fill();
  });
}

/* The notes of the other pitched parts that sound with a track: the rest of its take, and the
   main takes of the other layers that play with its layer (the breakdown plays alone). */
function ghostNotes(g, tr) {
  const out = [];
  const from = (list) => { for (const t of list) if (t !== tr && !isHit(t.inst)) out.push(...t.notes); };
  from(editTracks(g));
  const alone = settings.layer === 'breakdown';
  for (const l of snd.ALL_LAYERS) if (l !== settings.layer && (l === 'breakdown') === alone) from(g.layers[l] || []);
  return out;
}

function drawRoll(c, it) {
  const { g, tr, hi, rowH: R } = it;
  const key = whole().key;
  const [r0, r1] = lanes.rowsShown(it);
  const pitch = (m) => ((m % 12) + 12) % 12;
  columns(c, it);
  for (let r = r0; r < r1; r++) {
    const y = lanes.rowY(it, r);
    const deg = pitch(hi - r - key);
    const tint = deg === 0 ? 'rgba(233, 180, 76, .16)' : nt.MAJOR.includes(deg) ? null : settings.keyLock ? 'rgba(47, 74, 58, .17)' : 'rgba(47, 74, 58, .07)';
    if (tint) { c.fillStyle = tint; c.fillRect(GUTTER, y, it.w - GUTTER, R); }
    c.fillStyle = pitch(hi - r) === 0 ? '#C9CFC4' : '#EFEBE0';
    c.fillRect(GUTTER, y + R - 1, it.w - GUTTER, 1);
  }
  if (settings.ghosts) {
    c.fillStyle = GHOST;
    for (const n of ghostNotes(g, tr)) {
      const x = lanes.stepX(it, n.s);
      const w = lanes.stepX(it, n.s + (n.l || 1)) - x;
      if (hi - n.m < r0 || hi - n.m >= r1 || x > it.w || x + w < GUTTER) continue;
      rect(c, x + 1, lanes.rowY(it, hi - n.m) + 1, w - 2, R - 2, 3);
      c.fill();
    }
  }
  const quiet = !audible(tr);
  drawNotes(c, it, () => quiet, 0, 3);
  overlay(c, it);
  // The keys, over what has scrolled under them.
  c.fillStyle = '#FFFFFF';
  c.fillRect(0, 0, GUTTER, it.h);
  c.textBaseline = 'middle';
  for (let r = r0; r < r1; r++) {
    const y = lanes.rowY(it, r);
    const pc = pitch(hi - r);
    const black = BLACK.includes(pc);
    c.fillStyle = it.lit === r ? '#E9B44C' : black ? '#3E5446' : '#FBF8F0';
    c.fillRect(0, y, GUTTER - 2, R - 1);
    c.fillStyle = black && it.lit !== r ? '#F6F1E4' : '#5B6B5F';
    c.font = `${pc === 0 ? 600 : 400} ${Math.min(13, Math.max(10, R - 4))}px Fredoka, sans-serif`;
    c.fillText(`${NAMES[pc]}${Math.floor((hi - r) / 12) - 1}`, 5, y + R / 2);
  }
}

/* ---------- presses on the grids ---------- */

/* The keys at a roll's left, and a percussion row's pad: heard, not written. */
function keyDown(e, it) {
  lanes.orScroll(e, it, () => {
    const sound = (r) => {
      it.lit = r;
      player.strike(it.tr || it.tracks[r], it.tr ? it.hi - r : null, vel());
      lanes.draw();
      setTimeout(() => { if (it.lit === r) { it.lit = null; lanes.draw(); } }, 180);
    };
    let r = lanes.rowAt(e, it);
    sound(r);
    return lanes.drag(e, it, (a) => { if (a.row !== r) { r = a.row; sound(r); } }, { anyCell: true });
  });
}

/* A press on the percussion grid. Draw: paint hits along the row (on from an empty step, off
   from a hit), or move the picked ones. Select (or Shift): pick. */
function hitDown(e, it) {
  const at = lanes.cellAt(e, it);
  if (!at) return;
  const tr = it.tracks[at.row];
  const n = tr.notes.find((x) => x.s === at.col);
  const picking = settings.tool === 'select' || e.shiftKey;
  if (n && (picking || sel.has(n))) noteDown(e, it, tr, n);
  else lanes.orScroll(e, it, () => (picking ? box(e, it, at) : paint(e, it, tr, at.col, !n)));
}

function paint(e, it, tr, from, on) {
  unpick();
  const set = (s) => {
    const i = tr.notes.findIndex((x) => x.s === s);
    if (!on && i >= 0) tr.notes.splice(i, 1);
    if (!on || i >= 0) return;
    tr.notes.push({ s, v: vel() });
    sortNotes(tr);
    player.strike(tr, null, vel());
  };
  let last = from;
  set(from);
  lanes.draw();
  return lanes.drag(e, it, ({ col }) => {
    // Every step on the way: a quick drag skips some.
    while (last !== col) { last += Math.sign(col - last); set(last); }
    lanes.draw();
  }, { anyCell: true });
}

/* A press on a piano roll. Draw: a new note (dragged longer), or a note pressed. Select (or
   Shift): a box, or a note pressed. The roll becomes the MIDI keyboard's. */
function rollDown(e, it) {
  const { tr, lo, hi } = it;
  target = it.id;
  const at = lanes.cellAt(e, it);
  if (!at) return;
  const under = noteAt(tr, at.col, hi - at.row);
  if (under) { noteDown(e, it, tr, under); return; }
  if (settings.tool === 'select' || e.shiftKey) { lanes.orScroll(e, it, () => box(e, it, at)); return; }
  // Key lock: the nearest row in the key, the way the pointer leans in its row.
  const up = (lanes.sheetAt(e, it).y / it.rowH) % 1 < 0.5;
  const m = settings.keyLock ? nt.snapToKey(hi - at.row, whole().key, up) : hi - at.row;
  if (m < lo || m > hi) return;
  const there = noteAt(tr, at.col, m);
  if (there) noteDown(e, it, tr, there);
  else lanes.orScroll(e, it, () => write(e, it, tr, at.col, m));
}

function write(e, it, tr, s, m) {
  const n = { s, m, l: Math.min(settings.len, steps(it.g) - s), v: vel() };
  const first = n.l;
  const after = () => { cursor = n.s + n.l >= steps(it.g) ? 0 : n.s + n.l; };
  unpick();
  tr.notes.push(n);
  sortNotes(tr);
  after();
  player.strike(tr, m, vel());
  lanes.draw();
  // Dragged to another step, it's as long as that; until then, the length picked.
  return lanes.drag(e, it, ({ col }) => {
    const l = col > s ? col - s + 1 : first;
    if (l === n.l) return;
    n.l = l;
    after();
    lanes.draw();
  }, { anyCell: true });
}

/* A press on a note. Dragging its body moves it, and every picked note with it if it's
   picked, by the cells the pointer has gone from where it pressed (half a cell or row
   counts), so a shaky click doesn't move it; dragging its right end stretches it. A click
   without a drag: Draw takes the note out, Select picks just it, Shift adds or drops it. */
function noteDown(e, it, tr, n) {
  const { g } = it;
  const roll = it.kind === 'roll';
  const select = settings.tool === 'select';
  const wasPicked = sel.has(n);
  if (!wasPicked && (e.shiftKey || select)) {
    if (!e.shiftKey) sel.clear();
    sel.add(n);
    selBars = null;
  }
  const tracks = editTracks(g);
  const items = pickedMovers(g);
  if (!sel.has(n)) {
    const r = roll ? range(tr) : null;
    items.splice(0, items.length, nt.moving(n, !roll, r?.lo, r?.hi));
  }
  const me = items.find((x) => x.n === n);
  const end = roll && atEnd(e, it, n);
  const key = lockKey();
  let asked = { dc: 0, dp: 0, dl: 0 };
  let strayed = false;
  it.canvas.style.cursor = end ? 'ew-resize' : 'grabbing';
  lanes.draw();
  const move = (a) => {
    if (end) {
      const dl = Math.max(1, a.col - n.s + 1) - me.l;
      if (dl === asked.dl) return;
      asked.dl = dl;
      strayed = true;
      for (const x of items) if (!x.hit) x.n.l = Math.max(1, Math.min(steps(g) - x.s, x.l + dl));
      lanes.draw();
      return;
    }
    const dc = Math.round(a.dx / it.cw);
    let dp = roll ? -Math.round(a.dy / it.rowH) : 0;
    if (dp && key != null) {
      let to = me.m + dp;
      if (!nt.inKey(to, key)) to = me.m - a.dy / it.rowH > to ? to + 1 : to - 1;
      dp = nt.scaleSteps(me.m, to, key);
    }
    if (dc === asked.dc && dp === asked.dp) return;
    asked = { ...asked, dc, dp };
    strayed = true;
    const pitch = n.m;
    nt.shiftNotes(items, { dc, dp, steps: steps(g), key });
    if (roll && n.m !== pitch) player.strike(tr, n.m, vel());
    lanes.draw();
  };
  const lift = () => {
    it.canvas.style.cursor = '';
    if (strayed) {
      const moved = new Set(items.map((x) => x.n));
      for (const t of tracks) { nt.dropCovered(t.notes, moved); sortNotes(t); }
    } else if (e.shiftKey) { if (wasPicked) sel.delete(n); }
    else if (select) { unpick(); sel.add(n); }
    else { tr.notes.splice(tr.notes.indexOf(n), 1); sel.delete(n); }
  };
  lanes.drag(e, it, move, { anyCell: true, end: lift });
}

/* Is the pointer on a note's right end (its last third, at least 8 px, or the right half of a
   one-step note)? There a drag changes its length. Too narrow for a finger to tell, it moves. */
function atEnd(e, it, n) {
  const l = n.l || 1;
  const finger = e.pointerType === 'touch';
  if (finger && l * it.cw < 32) return false;
  const zone = l === 1 ? it.cw / 2 : Math.max(finger ? 16 : 8, Math.min(it.cw, (l * it.cw) / 3));
  return lanes.sheetAt(e, it).x - GUTTER >= (n.s + l) * it.cw - zone;
}

/* Select's box: drag it over notes to pick them (Shift adds). A click puts the cursor there
   (and drops the picks); a double-click picks the bar. */
let lastTap = null;
function box(e, it, at) {
  const { x, y } = lanes.sheetAt(e, it);
  const before = lastTap;
  lastTap = null;
  if (before?.id === it.id && e.timeStamp - before.t < 450 && Math.hypot(x - before.x, y - before.y) < 24) {
    pickBar(it.g, at.col, e.shiftKey);
    return null;
  }
  const keep = e.shiftKey ? [...sel] : [];
  return lanes.drag(e, it, ({ dx, dy }) => {
    const [x0, x1] = [Math.min(x, x + dx), Math.max(x, x + dx)];
    const [y0, y1] = [Math.min(y, y + dy), Math.max(y, y + dy)];
    it.box = { x0, x1, y0, y1 };
    unpick();
    for (const n of keep) sel.add(n);
    for (const { n, s, l, r } of it.rects()) {
      if (GUTTER + s * it.cw < x1 && GUTTER + (s + l) * it.cw > x0 && r * it.rowH < y1 && (r + 1) * it.rowH > y0) sel.add(n);
    }
    lanes.draw();
  }, { anyCell: true, abort: () => { it.box = null; }, end: (dragged) => {
    it.box = null;
    if (dragged) return;
    if (!e.shiftKey) unpick();
    cursor = at.col;
    lastTap = { id: it.id, t: e.timeStamp, x, y };
  } });
}

/* ---------- versions and length ---------- */

/* A groove's other-meter version, started from this one: each note keeps its beat, and its
   place in the beat moves to where a player would put it. Two 8ths in 2/4 become a quarter and
   an 8th in 6/8 (the second 8th moves to the last 8th of the beat, and the first stretches to
   meet it); four 16ths become 8th, 8th, 16th, 16th. 6/8 to 2/4 does the reverse. Lengths
   follow the same map, so a quarter becomes a dotted quarter and a half a dotted half. Bars,
   chords and instruments carry over, ready to reshape. */
const BEAT_MAP = { '2/4>6/8': [0, 2, 4, 5], '6/8>2/4': [0, 1, 1, 2, 2, 3] };
function convert(v, meter) {
  const from = per(v);
  const to = meter === '6/8' ? 6 : 4;
  const map = BEAT_MAP[`${v.meter}>${meter}`] || [...Array(from).keys()].map((i) => Math.round(i * to / from));
  const at = (p) => Math.floor(p / from) * to + map[p % from];
  const out = structuredClone(v);
  out.meter = meter;
  out.swing = 0;
  const last = v.beats * to - 1;
  for (const tracks of allTracks(out)) {
    for (const tr of tracks) {
      const seen = new Set();
      tr.notes = tr.notes.map((n) => {
        const s = Math.min(at(n.s), last);
        return { ...n, s, ...(n.l ? { l: Math.max(1, Math.min(at(n.s + n.l), last + 1) - s) } : {}) };
      }).filter((n) => { const k = `${n.s}:${n.m}`; if (seen.has(k)) return false; seen.add(k); return true; });
    }
  }
  return out;
}

/* The groove has no version in this meter yet: start one, like the other, so it sounds like the
   same band when the game switches between them. */
function startVersion(G) {
  const { meter } = settings;
  const other = Object.values(G.versions)[0];
  const start = (v) => { G.versions[meter] = v; changed(); };
  return h('section', { class: 'card missing' },
    h('h2', {}, `${G.name} has no ${meter} version yet`),
    h('div', { class: 'bar' },
      h('button', { class: 'primary', onclick: () => start(convert(other, meter)) }, `Start from the ${other.meter} version`),
      h('button', { onclick: () => start(emptyVersion(meter, other.beats)) }, 'Start empty'),
      h('span', { class: 'grow' }), undoButtons()));
}

/* 8 → 16 beats repeats the loop into the new half; 16 → 8 keeps the first half. */
function setLength(g, beats) {
  if (beats === g.beats) return;
  const n = beats * per(g);
  for (const tracks of allTracks(g)) {
    for (const tr of tracks) {
      if (beats > g.beats) {
        const old = g.beats * per(g);
        const copies = [];
        for (let k = 1; k * old < n; k++) copies.push(...tr.notes.map((x) => ({ ...x, s: x.s + k * old })));
        tr.notes.push(...copies.filter((x) => x.s < n));
      } else {
        tr.notes = tr.notes.filter((x) => x.s < n);
        for (const x of tr.notes) if (x.l) x.l = Math.min(x.l, n - x.s);
      }
    }
  }
  g.beats = beats;
  changed();
}

/* ---------- the grooves in the game ---------- */

let live = null; // what the game plays now: { list, at, from: 'live' | 'repo', ok: false if the site didn't answer }
let shopPrice = 60; // a groove's price in the record shop when it has none (the avatar shop editor's)
async function loadLive() {
  const shop = siteShop();
  try {
    const r = await fetch('/api/live/grooves.json', { cache: 'no-store' });
    if (!r.ok && r.status !== 404) throw new Error(`the site said ${r.status}`);
    const data = r.ok ? await r.json() : null;
    if (data?.grooves?.length) live = { list: snd.checkGrooves(data.grooves), at: r.headers.get('Last-Modified'), from: 'live', ok: true };
    else {
      // Nothing published: the game plays the repo's grooves.
      const repo = await fetch('/musician-maker/grooves.json', { cache: 'no-store' });
      if (!repo.ok) throw new Error(`the site said ${repo.status}`);
      live = { list: snd.checkGrooves((await repo.json())?.grooves || []), at: null, from: 'repo', ok: true };
    }
  } catch {
    live = { list: live?.list || [], at: live?.at || null, from: live?.from || 'repo', ok: false };
  }
  shopPrice = (await shop).groovePrice;
}
const sameGroove = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// The free one: the first with a 2/4 version (the game's Unit 1 meter), or Basic.
const freeGroove = (list) => list.find((g) => g.versions['2/4']) || list[0];

/* Each groove of this list in the game's order: hear it, rename it, move it, price it, take it
   out of the record shop, edit it, remove it. Below them, any the game has that this list
   doesn't. */
function gamePage() {
  const liveById = new Map((live?.list || []).map((G) => [G.id, G]));
  const checked = snd.checkGrooves(grooves);
  const free = freeGroove(checked);
  const move = (i, d) => { const [G] = grooves.splice(i, 1); grooves.splice(i + d, 0, G); changed(); };
  const line = (G, i) => {
    const g = checked.find((x) => x.id === G.id);
    const was = liveById.get(G.id);
    const [state, words] = !was ? ['new', 'Not in the game yet'] : g && sameGroove(was, g) ? ['live', 'In the game'] : ['changed', 'Changed here'];
    return h('li', { class: `gg-row ${state} ${G.hidden ? 'hidden' : ''}` },
      h('span', { class: 'gg-move' },
        h('button', { class: 'icon', title: 'Earlier', 'aria-label': `Move ${G.name} up`, disabled: i === 0, dataset: { k: `up-${G.id}` }, onclick: () => move(i, -1) }, icon('earlier')),
        h('button', { class: 'icon', title: 'Later', 'aria-label': `Move ${G.name} down`, disabled: i === grooves.length - 1, dataset: { k: `down-${G.id}` }, onclick: () => move(i, 1) }, icon('later'))),
      follow(h('button', { class: 'gg-play', onclick: () => hear(G) }), (b) => {
        const on = hearing === G.id && player.playing();
        b.classList.toggle('on', on);
        b.setAttribute('aria-label', on ? 'Stop' : `Hear ${G.name}`);
        b.replaceChildren(icon(on ? 'stop' : 'play'));
      }),
      h('span', { class: 'gg-name' },
        h('input', { class: 'name', value: G.name, 'aria-label': 'Name', onchange: (e) => rename(G.id, e.target.value) }),
        h('small', {}, `${Object.keys(G.versions).join(' · ')}  ${['bass', 'drums', 'horns', 'band'].map((l) => snd.layerInfo(G, l).icon).join('')}`)),
      h('span', { class: `gg-state ${state}` }, words),
      g === free || G.id === 'basic' ? h('span', { class: 'gg-price free' }, 'Free')
        : h('label', { class: 'gg-price', title: `Music notes in the record shop (empty: ${shopPrice})` }, '♪',
          h('input', { type: 'number', min: 0, max: 999, step: 1, value: G.price ?? '', placeholder: String(shopPrice), 'aria-label': `${G.name} price`,
            onchange: (e) => {
              const n = Math.round(Number(e.target.value));
              const to = current(G.id);
              if (e.target.value === '' || !Number.isFinite(n)) delete to.price; else to.price = Math.max(0, Math.min(999, n));
              changed();
            } })),
      h('label', { class: 'gg-shop', title: 'Off: out of the record shop and the music. Anyone who bought it keeps it.' },
        h('input', { type: 'checkbox', checked: !G.hidden, onchange: (e) => { if (e.target.checked) delete G.hidden; else G.hidden = true; changed(); } }), 'In the shop'),
      h('button', { onclick: () => { stop(); settings.view = 'edit'; openGroove(G.id); } }, 'Edit'),
      grooves.length > 1 ? confirmButton('Remove', 'Remove?', () => remove(G)) : null);
  };
  const gone = (live?.list || []).filter((G) => !grooves.some((x) => x.id === G.id));
  const when = live?.at ? new Date(live.at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : null;
  const differs = live && siteText(checked) !== siteText(live.list);
  return [
    h('div', { class: 'bar gg-summary' },
      h('span', { class: 'total' }, !live ? 'Checking the game…'
        : !live.ok ? 'Couldn\'t reach the game'
          : live.from === 'live' ? `Live: ${plural(live.list.length)}${when ? `, published ${when}` : ''}`
            : `Nothing published: the game plays the repo's ${live.list.length}`),
      differs ? h('span', { class: 'gg-state changed' }, 'Publish to put this list in the game') : live ? h('span', { class: 'gg-state live' }, 'Same as the game') : null,
      h('span', { class: 'grow' }),
      undoButtons(),
      tempos(),
      live?.list.length && differs ? confirmButton('Load what\'s in the game', 'Replace this list?', () => {
        grooves.splice(0, grooves.length, ...structuredClone(live.list));
        settings.groove = grooves[0].id;
        changed();
        say('Loaded the game\'s grooves.');
      }) : null),
    h('ol', { class: 'gg-list' }, grooves.map(line)),
    gone.length ? h('h2', { class: 'gg-gone-head' }, 'In the game, not in this list') : null,
    gone.length ? h('ul', { class: 'gg-list' }, gone.map((G) => h('li', { class: 'gg-row gone' },
      h('span', { class: 'gg-name' }, h('b', {}, G.name), h('small', {}, Object.keys(G.versions).join(' · '))),
      h('span', { class: 'gg-state gone' }, 'Leaves the game when you publish'),
      h('button', { onclick: () => { grooves.push(structuredClone(G)); changed(); } }, 'Bring it back')))) : null,
  ].filter(Boolean);
}

/* Hear a groove from the list: the whole band, at the tempo picked. */
function hear(G) {
  const again = hearing === G.id && player.playing();
  stop();
  if (again) return;
  hearing = G.id;
  play();
}

/* ---------- publish, download, restore ---------- */

const siteText = (list) => `{"grooves":[\n${list.map((G) => JSON.stringify(G)).join(',\n')}\n]}\n`;
const plural = (n) => `${n} groove${n === 1 ? '' : 's'}`;

/* A question about the grooves named. */
const ask = (title, names, ...choices) => dialog(h('h2', {}, title), names.length ? h('ul', {}, names.map((n) => h('li', {}, n))) : null, answers(...choices));
const sure = (title, names = []) => ask(title, names, ['', 'Cancel'], ['yes', 'Publish', 'go']);

/* Straight to the game: the next time a kid opens Musician Maker, these are the grooves. First,
   anything changed on another device, and a look at what the game has now: if this list would
   take any groove out of it, say which and ask. */
let publishing = false;
async function publish() {
  publishing = true;
  update();
  try {
    if (book.sync.getStatus() !== 'off') await book.sync.syncNow();
    await loadLive();
    const gone = live.list.filter((G) => !grooves.some((x) => x.id === G.id)).map((G) => G.name);
    if (!live.ok && !await sure('Couldn\'t check what\'s in the game. Publish anyway?')) return;
    if (live.ok && gone.length && !await sure(`Take ${gone.length === 1 ? 'this groove' : `these ${gone.length} grooves`} out of the game?`, gone)) return;
    const r = await fetch('/studio/api/live/grooves', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: siteText(snd.checkGrooves(grooves)) });
    if (r.status === 401) throw new Error('your sign-in ran out. Reload the page and try again');
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `the site said ${r.status}`);
    say(`Published ${plural(grooves.length)}.`);
    await loadLive();
  } catch (e) {
    say(`Couldn't publish: ${e.message}`, true);
  } finally {
    publishing = false;
    render();
  }
}

function download() {
  const a = h('a', { href: URL.createObjectURL(new Blob([siteText(snd.checkGrooves(grooves))], { type: 'application/json' })), download: 'grooves.json' });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  say(`Downloaded ${plural(grooves.length)}.`);
}

async function restoreFile(file) {
  if (!file) return;
  try {
    const list = snd.checkGrooves(JSON.parse(await file.text()).grooves);
    if (!list.length) throw new Error('no grooves in that file');
    for (const G of list) {
      const i = grooves.findIndex((x) => x.id === G.id);
      if (i >= 0) grooves[i] = G;
      else grooves.push(G);
    }
    settings.groove = list[0].id;
    if (!now()) settings.meter = Object.keys(whole().versions)[0];
    changed();
    say(`Restored ${plural(list.length)}.`);
  } catch (e) {
    say(`Couldn't restore: ${e.message}`, true);
  }
}

/* ---------- keys ---------- */

// A button, switch or slider used with the mouse or a finger lets the keyboard go, so Space
// plays and doesn't press it again.
let byPointer = false;
document.addEventListener('pointerdown', () => { byPointer = true; }, true);
document.addEventListener('keydown', () => { byPointer = false; }, true);
const letGo = (what) => () => { if (byPointer && document.activeElement?.matches(what)) document.activeElement.blur(); };
document.addEventListener('click', letGo('button, summary, input[type=checkbox], input[type=range]'));
document.addEventListener('change', letGo('select, input[type=checkbox], input[type=range]'));

document.addEventListener('keydown', (e) => {
  const on = e.target;
  if (on.closest('dialog')) return;
  if (on.matches('textarea, input:not([type=range], [type=checkbox])')) {
    if (e.key === 'Enter') on.blur();
    return;
  }
  if (e.key === 'Escape' && shutPops()) return;
  const mod = e.ctrlKey || e.metaKey;
  const k = e.key.toLowerCase();
  if (mod && (k === 'z' || k === 'y')) { e.preventDefault(); undo(k === 'y' || e.shiftKey); return; }
  // Its own keys, for a control the keyboard is on.
  if (on.matches('select') || (on.matches('input[type=range]') && /^(Arrow|Page|Home|End)/.test(e.key))) return;
  if (e.code === 'Space') {
    if (on.matches('button, summary, input[type=checkbox]')) return;
    e.preventDefault();
    if (player.playing()) stop();
    else if (settings.view === 'edit' && now()) play();
    return;
  }
  const g = settings.view === 'edit' ? now() : null;
  if (!g) return;
  if (mod && k === 'a') { e.preventDefault(); pickAll(g); return; }
  if (mod && (k === 'c' || k === 'x')) { if (sel.size) { e.preventDefault(); copySel(g, k === 'x'); } return; }
  if (mod && k === 'v') { if (clip) { e.preventDefault(); paste(g); } return; }
  if (e.key === 'Delete' || e.key === 'Backspace') {
    if (sel.size) { e.preventDefault(); deleteSel(g); } else if (rec) { e.preventDefault(); stepBack(g); }
    return;
  }
  if (e.key === 'Escape') { unpick(); refresh(); return; }
  if (!e.key.startsWith('Arrow') || mod || e.altKey) return;
  if (sel.size) { e.preventDefault(); nudge(g, e.key, e.shiftKey); return; }
  const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (!d || !cursorShown()) return;
  // The cursor: by the note length (a rest when step recording).
  e.preventDefault();
  if (rec) endEntry(g);
  const n = steps(g);
  cursor = (((cursor + d * settings.len) % n) + n) % n;
  lanes.draw();
});

/* ---------- start ---------- */

/* Another device, or this page in another tab, changed the grooves: here they are. */
function arrived() {
  if (!grooves.length) { grooves.push(blank()); book.commit(); }
  if (settings.view === 'edit' && !now()) settings.meter = Object.keys(whole().versions)[0];
  document.activeElement?.blur(); // a name being typed is kept
  render();
}

async function start() {
  try {
    index = await samples.list();
    await book.open(arrived, async () => {
      await loadLive();
      if (!live.ok) throw new Error('no answer');
      return live.list;
    });
  } catch {
    // Not a blank groove instead: it would be kept, and go to his other devices.
    app.replaceChildren(h('div', { class: 'empty' }, h('p', {}, 'Couldn\'t load the grooves.'), h('button', { class: 'primary', onclick: () => location.reload() }, 'Try again')));
    return;
  }
  arrived();
  for (const q of [touch, narrow]) q.addEventListener('change', render);
  document.fonts?.ready.then(() => lanes.draw()); // the names on the keys
  if (settings.midi && midi.supported()) midiStart(true);
  if (!live) await loadLive();
  if (settings.view === 'game') render();
  await book.startSync(live.ok ? live.list : null, (names) => ask(`${names.length === 1 ? 'This groove is' : 'These grooves are'} different on this device`, names,
    ['site', 'Use the site\'s'], ['keep', 'Keep this device\'s', 'primary']));
}

start();
