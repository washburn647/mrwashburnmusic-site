/* What the games share: a small DOM builder, what a game keeps on this device (best scores,
   stars; never anything about the player), Kyle's options for a game, the sounds every game
   makes, and confetti.
   Text always goes in as text, never as HTML. */

import * as samples from '/assets/sounds/samples.js';
import { load, playable } from './options.js';

/** A game's options (options.js). One Kyle has turned off, or has as coming soon, goes back to the
    games page, and the game never starts. */
export async function options(id) {
  const o = await load(id);
  if (playable(o)) return o;
  location.replace('/games/');
  return new Promise(() => {});
}

export function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'class') node.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
    else if (k === 'dataset') Object.assign(node.dataset, v);
    else if (k in node) node[k] = v;
    else node.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) node.append(kid);
  return node;
}

/* A game's own keepsakes on this device, as one JSON value in localStorage. */
export function keep(key, defaults) {
  const read = () => {
    try { return { ...structuredClone(defaults), ...(JSON.parse(localStorage.getItem(key)) || {}) }; } catch { return structuredClone(defaults); }
  };
  return {
    get: read,
    set(fn) {
      const v = read();
      fn(v);
      try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private mode: kept for this visit only */ }
      return v;
    },
  };
}

export const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
export const pick = (list) => list[Math.floor(Math.random() * list.length)];
export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ---- Sound ---- */

let muted = false;
try { muted = localStorage.getItem('games-sound') === 'off'; } catch { /* no storage */ }
export const isMuted = () => muted;
export function setMuted(m) {
  muted = !!m;
  try { localStorage.setItem('games-sound', muted ? 'off' : 'on'); } catch { /* no storage */ }
}

/* Everything plays through a limiter, so a loud chord never crackles. */
let ready = false;
function audio() {
  if (ready) return;
  ready = true;
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -4;
  limit.knee.value = 4;
  limit.ratio.value = 12;
  limit.attack.value = 0.003;
  limit.release.value = 0.2;
  limit.connect(ctx.destination);
  samples.setup(ctx, limit);
}

/** A game with a sound desk of its own (Cat on a Wire) plays the sounds here through it, too. */
export function soundThrough(ctx, out) {
  ready = true;
  samples.setup(ctx, out);
}

/** Starts the sound (call it from a tap: browsers only let sound start from one). */
export const wake = () => { audio(); return samples.now(); };
export const now = wake;

const loaded = new Map();
/** An instrument from /assets/sounds/, loaded once. */
export function instrument(name, range) {
  audio();
  const k = `${name}:${range?.lo}:${range?.hi}`;
  if (!loaded.has(k)) loaded.set(k, samples.instrument(name, range).catch(() => null));
  return loaded.get(k);
}

/** One note (midi) on a loaded instrument, now or at t (a hit takes rate, not midi). Returns stop(). */
export function note(inst, midi, { t = now(), dur = 0.6, vol = 0.3, rate } = {}) {
  if (!inst || muted) return null;
  return inst.note ? inst.note(midi, t, dur, { vol }) : inst.hit(t, { vol, rate });
}

/* A sound is a list of parts, { i: instrument, n: [[seconds, midi, length, vol, rate]] } (a hit
   takes no midi): memory/decks.js and words.js. */

/** The instruments a sound needs, loaded. */
export function loadSound(sound) {
  return Promise.all(sound.map((p) => {
    const ms = p.n.map((x) => x[1]).filter((m) => m > 0);
    return instrument(p.i, ms.length ? { lo: Math.min(...ms), hi: Math.max(...ms) } : undefined);
  }));
}

let stopSound = () => {};
/** Stops the sound playSound started. */
export const hush = () => stopSound();
/** Plays a sound, stopping the one before; resolves when it has started. */
export async function playSound(sound) {
  stopSound();
  let off = false;
  const stops = [];
  stopSound = () => { off = true; for (const s of stops) s?.(); };
  const insts = await loadSound(sound);
  if (off) return;
  const t0 = now() + 0.02;
  sound.forEach((p, k) => {
    for (const [t, m, dur, vol, rate] of p.n) stops.push(note(insts[k], m, { t: t0 + t, dur: dur ?? 4, vol, rate }));
  });
}
/** How long a sound lasts, in seconds. */
export const soundLength = (sound) => Math.max(0, ...sound.flatMap((p) => p.n.map(([t, , dur]) => t + (dur ?? 0.5))));

/* The little sounds every game makes. */
const FX = {
  good: async () => { const g = await instrument('glockenspiel', { lo: 84, hi: 96 }); const t = now(); [84, 88, 91, 96].forEach((m, i) => note(g, m, { t: t + i * 0.07, dur: 0.5, vol: 0.18 })); },
  match: async () => { const g = await instrument('glockenspiel', { lo: 84, hi: 96 }); const t = now(); [91, 96].forEach((m, i) => note(g, m, { t: t + i * 0.09, dur: 0.6, vol: 0.2 })); },
  oops: async () => { const b = await instrument('bongo-low'); const t = now(); note(b, 0, { t, vol: 0.5 }); note(b, 0, { t: t + 0.13, vol: 0.35 }); },
  flip: async () => { const c = await instrument('claves'); note(c, 0, { vol: 0.25 }); },
  tada: async () => {
    const [g, c] = await Promise.all([instrument('glockenspiel', { lo: 84, hi: 100 }), instrument('cymbal')]);
    const t = now();
    [84, 88, 91, 96, 100].forEach((m, i) => note(g, m, { t: t + i * 0.08, dur: 0.8, vol: 0.2 }));
    note(c, 0, { t: t + 0.4, vol: 0.12 });
  },
  sad: async () => { const p = await instrument('piano', { lo: 55, hi: 62 }); const t = now(); [62, 60, 57, 55].forEach((m, i) => note(p, m, { t: t + i * 0.22, dur: 0.5, vol: 0.2 })); },
};
export function fx(name) {
  if (!muted) FX[name]?.().catch(() => {});
}

/* ---- Confetti ---- */

const CONFETTI = ['#E0A800', '#5E9E2E', '#0E9384', '#6B4FA8', '#D2468C', '#DC3B30', '#EC7F1A'];
const still = matchMedia('(prefers-reduced-motion: reduce)');
export function confetti(n = 40, from = null) {
  if (still.matches) return;
  const box = el('div', { class: 'g-confetti', 'aria-hidden': 'true' });
  for (let i = 0; i < n; i++) {
    const bit = el('i');
    const x = from ? from.x : innerWidth * (0.2 + Math.random() * 0.6);
    const y = from ? from.y : innerHeight * 0.35;
    bit.style.left = `${x}px`;
    bit.style.top = `${y}px`;
    bit.style.background = pick(CONFETTI);
    bit.style.setProperty('--dx', `${(Math.random() - 0.5) * 520}px`);
    bit.style.setProperty('--dy', `${-120 - Math.random() * 260}px`);
    bit.style.setProperty('--r', `${(Math.random() - 0.5) * 900}deg`);
    bit.style.animationDelay = `${Math.random() * 0.12}s`;
    box.append(bit);
  }
  document.body.append(box);
  setTimeout(() => box.remove(), 1900);
}

/* ---- The end of a game ---- */

/** One to three stars. */
export const stars = (n, big = false) => el('span', { class: `g-stars${big ? ' big' : ''}`, 'aria-label': `${n} stars` },
  [1, 2, 3].map((k) => el('i', { class: k <= n ? 'on' : '' }, '★')));

/** For the site's counts (/assets/count.js): a game started (each round, Again too), and played to the end. */
export const countPlay = () => document.dispatchEvent(new CustomEvent('mwm:count', { detail: { kind: 'play' } }));
export const countDone = () => document.dispatchEvent(new CustomEvent('mwm:count', { detail: { kind: 'done' } }));

/** The end, over the game: what the game shows, then its buttons ([emoji, label, colour, onclick]). */
export function endPanel(host, kids, buttons) {
  countDone();
  const panel = el('div', { class: 'g-panel g-end' }, ...kids,
    el('div', { class: 'g-end-buttons' }, buttons.map(([emoji, label, c, fn]) => el('button', { class: 'g-btn', type: 'button', style: `--c: ${c}`, onclick: fn },
      el('span', { class: 'g-emoji', 'aria-hidden': 'true' }, emoji), label))));
  host.append(el('div', { class: 'g-overlay' }, panel));
  return panel;
}

/* The sound button in a game's top bar. */
export function soundButton() {
  const b = el('button', { class: 'g-round g-sound', type: 'button', 'aria-label': 'Sound', 'aria-pressed': String(!muted),
    onclick: () => { setMuted(!muted); b.setAttribute('aria-pressed', String(!muted)); } });
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path class="on" d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path class="off" d="M16 9l6 6M22 9l-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'; // fixed markup
  return b;
}
