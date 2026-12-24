/* Groove Lab's sound: the game's clock and the game's own code (musician-maker/clock.js and
   sound.js) playing the groove being edited, so what you hear is what the kids hear. */

import * as snd from '/musician-maker/sound.js';
import { makeClock } from '/musician-maker/clock.js';
import { mixVersion } from './notes.js';

// Scheduled further ahead than the game: building the page again can hold it up long enough on
// a tablet to make notes late.
const AHEAD = 0.3;

let ctx = null;
let clock = null;
let bus = null; // what plays goes through it, so Stop silences the notes already scheduled
let source = null; // () => { g, layers, force }, asked on every beat: what to play
let heard = null; // the last of those with its instruments loaded
let next = 0; // the next beat to schedule
let beats = []; // beats scheduled, from the one sounding now on: { i, t, spb }
let turn = 0; // counts plays and stops, for a play that's still loading when Stop comes

/* ---------- letting sound start ---------- */

function context() {
  if (!ctx) {
    // In silent mode an iPad mutes a page's notes, unless the page says it plays music.
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older browsers */ }
    ctx = snd.ac();
  }
  return ctx;
}
// An iPad starts sound only from a finger lifting or a key, not from a finger going down.
function unlock() {
  const c = context();
  if (c.state !== 'running' && c.state !== 'closed') c.resume().catch(() => {});
}
for (const type of ['pointerdown', 'touchend', 'click', 'keydown']) window.addEventListener(type, unlock, { capture: true, passive: true });

/* The audio clock, running. After an iPad has been in another app it can say so while its time
   stands still, until it's suspended and resumed. */
async function awake() {
  unlock();
  if (ctx.state !== 'running') await ctx.resume();
  const t = ctx.currentTime;
  await new Promise((done) => setTimeout(done, 60));
  if (ctx.currentTime === t) { await ctx.suspend(); await ctx.resume(); }
}

/* ---------- instruments ---------- */

// The instruments loaded. sound.js stands in for any other with a beep, so until then they're silent.
const ready = new Set();
const instruments = (g) => new Set([...Object.values(g.layers), ...Object.values(g.variants || {}).flat().map((v) => v.tracks)].flat().map((tr) => tr.inst));
const isReady = (g) => [...instruments(g)].every((name) => ready.has(name));
/* A version without the tracks whose instrument is still loading. */
const loaded = (g) => mixVersion(g, (l, take, i) => (ready.has((take < 0 ? g.layers[l] : g.variants[l][take].tracks)[i].inst) ? null : 'mute'), snd.ALL_LAYERS);

/* Loads a version's instruments (once). */
export async function load(g) {
  if (isReady(g)) return;
  context(); // or samples.js makes one of its own
  const names = instruments(g);
  await snd.useInstruments([g]);
  for (const name of names) ready.add(name);
}

/* A hit, or a note m of a track, now. Returns what stops it early (a MIDI key let go). */
export function strike(tr, m, v, dur = 0.3) {
  const t = context().currentTime + 0.005;
  if (!ready.has(tr.inst)) return null;
  if (m == null) return snd.hit(tr.inst, t, tr.vol * v);
  return snd.note(tr.inst, m, t, dur, tr.vol * v * 0.5);
}

/* ---------- playing ---------- */

export const playing = () => !!source;

export async function play(what, bpm) {
  stop();
  source = what;
  const mine = ++turn;
  const now = what();
  await Promise.all([awake(), now && load(now.g)]);
  if (turn !== mine) return;
  if (!clock) {
    clock = makeClock(ctx, { ahead: AHEAD });
    clock.onBeat(beat);
  }
  bus = snd.bus();
  heard = null;
  clock.start(ctx.currentTime + 0.1, bpm);
}

function beat(i, t, spb) {
  next = i + 1;
  const now = source();
  // Another groove picked while this one plays comes in once its instruments are loaded.
  if (now && isReady(now.g)) heard = now;
  else if (now) load(now.g);
  // A beat whose time has passed (the page was busy, or asleep) is skipped, not played late in
  // a heap: the groove carries on in time from the next beat.
  if (!now || !heard || t < ctx.currentTime - 0.02) return;
  beats.push({ i, t, spb });
  // In the groove playing, a sound just picked comes in once it's loaded.
  const g = isReady(heard.g) ? heard.g : loaded(heard.g);
  snd.into(bus, () => snd.playGrooveBeat(g, i, t, spb, { layers: heard.layers, force: heard.force }));
}

/* A new tempo while it plays, from the next beat still to be scheduled. */
export function tempo(bpm) {
  if (bus) clock.setBpm(bpm, next);
}

export function stop() {
  turn++;
  source = null;
  beats = [];
  if (!bus) return;
  clock.stop();
  snd.fadeBus(bus);
  bus = null;
}

/* Where the music is: beats since Play, with the fraction of the one sounding now, or -1. */
export function position() {
  if (!bus) return -1;
  const t = ctx.currentTime - snd.latency();
  while (beats.length > 1 && beats[1].t <= t) beats.shift();
  const b = beats[0];
  return b && b.t <= t ? b.i + (t - b.t) / b.spb : -1;
}
