/* Fish Finder: Mookie's submarine sings a note, and a fish he can't see yet sings one back. Is it
   higher or lower? The sub goes that way, and there's the fish, or an old boot.

   Up is always higher: how far the sub goes is how far apart the notes are, and it hums its way from
   one to the other. The note of a fish that's caught is where the sub is, so it sings that one next.
   The fish he's caught swim along behind him; eight are a school, and they sing the tune he caught
   them in. Then it's a bubble of air back (the first four times), a new place, notes closer together
   and less time to answer, for as long as he lasts. A wrong answer
   costs a bubble of air, and so does taking too long: the ring round the ? runs down while he
   chooses (not while the notes play), and then the fish swims off. Now and then a golden seahorse turns up, which darts off twice before he has
   it: it's worth three, and if it gets away that costs nothing. The score is the fish caught: the best is kept on this device, and a good one can go on the leaderboard (board.js).
   What he's ever caught fills My Fish, on the menu (cast.js's KINDS), and stays on this device.
   The first game on a device starts with a lesson: two fish that wait, and cost nothing. The ? on
   the menu gives it again.
   Kyle's options (options.js) say which levels there are, how much air, how long the fish wait, and whether there are
   leaderboards.

   Which notes is levels.js; sea.js and cast.js draw it, on Cat on a Wire's canvas (draw.js), and it
   sounds through that game's sound desk (sound.js), with music.js for the sea and the bands. */

import { el, keep, options, soundButton, isMuted, endPanel, countPlay } from '../common.js';
import { onIds } from '../options.js';
import * as board from '../board.js';
import { use, g, sin, cos, abs, min, max, clamp, smooth, lerp, pick, calm, TAU, PI, line, circle, glow, star, INK } from '../cat-on-a-wire/draw.js';
import * as sound from '../cat-on-a-wire/sound.js';
import { wake } from '../cat-on-a-wire/sound.js';
import { LEVELS, HIGH, LOW, MIDDLE, SCHOOL, nextNote, waitOf, AIR_BACK } from './levels.js';
import * as cast from './cast.js';
import * as places from './sea.js';
import * as music from './music.js';

const GO = 1.05;     // seconds from the answer to the fish
const BEAT = 0.42;   // the school's song
const LEAD = 4;      // beats of the band before it
const HINT = 4;      // seconds before the lesson shows which way

const app = document.getElementById('app');
const bar = document.getElementById('bar');
const opt = await options('fish-finder');
const LEVELS_ON = onIds(opt.levels);
const store = keep('fish-finder', { level: 'easy', taught: false, best: {}, found: {} });
const mode = store.get();
if (!LEVELS_ON.includes(mode.level)) mode.level = LEVELS_ON[0];

/* ---- The page ---- */

const ICON = {
  air: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="#8fe3f2" stroke="#fff" stroke-width="3"/><path d="M8.5 14.500a8 8 0 0 1 5-6" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/></svg>',
  fish: '<svg viewBox="0 0 72 48"><path d="M44 24L68 8q-4 16 0 32Z" fill="#c25a2c" stroke="#1d2b2c" stroke-width="4" stroke-linejoin="round"/><ellipse cx="29" cy="24" rx="25" ry="19" fill="#ff8a3c" stroke="#1d2b2c" stroke-width="4"/><path d="M9 32q20 14 39 0-9 9-20 9T9 32Z" fill="#ffd27a"/><circle cx="17" cy="19" r="6" fill="#fff" stroke="#1d2b2c" stroke-width="2.5"/><circle cx="15.5" cy="19" r="3" fill="#1d2b2c"/></svg>',
  up: '<svg viewBox="0 0 40 40"><path d="M20 4L37 22H27V36H13V22H3Z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>',
  ear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12a7 7 0 1 1-2.3-5.2"/><path d="M19.5 3v4.500H15"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="4" width="5" height="16" rx="1.5"/><rect x="14" y="4" width="5" height="16" rx="1.5"/></svg>',
  paw: '<svg viewBox="0 0 60 110"><path d="M17 112V52C5 45 5 20 16 15c5-2 8 0 9 3 1-6 9-6 10 0 1-3 4-5 9-3 11 5 11 30-1 37v60Z" fill="#17171b" stroke="#fff6df" stroke-width="5" stroke-linejoin="round"/><path d="M25 19v9M35 19v9" stroke="#fff6df" stroke-width="2.5" stroke-linecap="round"/></svg>',
};
function pic(markup, cls) {
  const s = el('span', { class: cls, 'aria-hidden': 'true' });
  s.innerHTML = markup; // fixed markup
  return s;
}
const button = (label, cls, fn, ...kids) => el('button', { class: cls, type: 'button', 'aria-label': label, onclick: fn }, ...kids);

const sounds = soundButton();
sound.mute(isMuted());
sounds.addEventListener('click', () => sound.mute(isMuted()));

const cv = el('canvas', { 'aria-hidden': 'true' });
const air = el('div', { class: 'ff-air', role: 'img' }, Array.from({ length: opt.air }, () => pic(ICON.air)));
const score = el('div', { class: 'ff-score' }, '0');
const school = el('div', { class: 'ff-school', role: 'progressbar', 'aria-label': 'Fish in the school', 'aria-valuemin': '0', 'aria-valuemax': String(SCHOOL) }, Array.from({ length: SCHOOL }, () => el('i')));
const pauseB = button('Pause', 'g-round', () => pause(), pic(ICON.pause));
const hud = el('div', { class: 'ff-hud' }, air, el('div', { class: 'ff-mid' }, score, school), pauseB);
const bubble = el('p', { class: 'ff-say', role: 'status', hidden: true });
const skip = el('button', { class: 'ff-skip', type: 'button', onclick: () => endLesson() }, 'Skip');
const stage = el('div', { class: 'ff-stage' }, cv, bubble, hud);
const way = (w, name) => el('button', {
  class: `ff-way ff-${w}`, type: 'button', dataset: { way: w },
  onpointerdown: (e) => { e.preventDefault(); answer(w); },
  onclick: (e) => { if (e.detail === 0) answer(w); }, // from the keyboard or a screen reader
}, pic(ICON.up), el('span', {}, name));
const ways = { up: way('up', 'Higher'), down: way('down', 'Lower') };
const again = button('Hear them again', 'g-round ff-again', () => replay(), pic(ICON.ear));
const deck = el('div', { class: 'ff-deck' }, again, el('div', { class: 'ff-ways' }, ways.up, ways.down));
const paw = pic(ICON.paw, 'ff-paw');
app.append(stage, deck);

const mine = button('My Fish', 'g-round ff-mine', () => album(), pic(ICON.fish));
bar.append(mine, button('How to play', 'g-round', () => start(true), '?'));
if (opt.board) bar.append(button('Leaderboard', 'g-round', () => leaderboard(), '🏆'));

/* ---- The game ---- */

const S = { W: 0, H: 0, z: 1, subX: 0 }; // the screen, how big things are drawn, where the sub is across it
let state = 'menu'; // menu (he potters about behind it), play, paused, end
let G, clock = 0, dpr = 1;

/* G.phase: swim (on to the next one), ask (the two notes), choose, go (off he goes), back (from a
   boot), song (the school's), then swim again. G.p is how long it's been going, in seconds.
   x is how far along the sea, y how far down it, in pixels; a note has a depth (deepOf). */
function fresh() {
  return {
    place: places.PLACES[0], stage: 0, songs: 0, score: 0, air: opt.air, phase: 'swim', p: 0, len: 1.1, lesson: null,
    note: MIDDLE, ways: [], q: null, x: 0, y: 0, cam: 0, tilt: 0, mood: '', look: 0, spin: 0.3, singing: 0,
    rings: [], school: [], marks: [], gulp: null, shake: 0, move: null, played: -1, fishN: 0,
    chase: null, calm: 0, streak: 0, news: [], sign: null, big: null, bigWait: 3, hist: [],
  };
}
const tall = () => LEVELS[mode.level].tall * S.H;
const deepOf = (m) => (HIGH - m) * tall() + S.H * 0.5;
const seaDeep = () => (HIGH - LOW) * tall() + S.H;
const midY = () => S.H * 0.52;
const onY = (y) => y - G.cam + midY();
const nose = () => 96 * S.z; // from the middle of the sub to where a fish goes in

function phase(p, len = 0) {
  G.phase = p;
  G.p = 0;
  G.len = len;
  G.played = -1;
  document.body.dataset.phase = p;
  const open = p === 'choose';
  for (const b of [ways.up, ways.down, again]) b.disabled = !open;
  stage.dataset.next = open ? G.q.way : ''; // for the tests
  if (!open) point('');
}

/* ---- A question ---- */

const LESSON = [12, -12];
function ask() {
  if (!G.q) {
    const m = G.lesson ? G.note + LESSON[G.lesson.n] : nextNote(mode.level, G.stage, G.note, G.ways);
    if (!G.lesson && !G.chase && G.score > 3 && G.calm > 5 && G.school.length < SCHOOL - 1 && Math.random() < 0.4) {
      G.chase = { left: 3 };
      G.calm = 0;
    }
    const kind = G.chase ? 'gold' : places.kindsOf(G.place)[G.fishN++ % 4];
    G.q = { m, way: m > G.note ? 'up' : 'down', kind, i: G.fishN, sing: 0, x: 0, tries: 0 };
    G.q.wait = G.q.left = waitOf(mode.level, G.stage, opt.speed);
  }
  phase('ask');
  G.mood = '';
}
function replay() {
  if (G.phase === 'choose' && state === 'play') phase('ask');
}
/** The two notes: the sub's, then the fish's, from somewhere out of sight. */
function asking() {
  const apart = LEVELS[mode.level].apart;
  if (G.played < 0) {
    G.played = 0;
    G.singing = 1;
    sound.sing(G.note, 'treble', 0, 0.7);
    G.rings.push({ t: 0, from: 'sub' });
  }
  if (G.played < 1 && G.p >= apart) {
    G.played = 1;
    sound.sing(G.q.m, 'treble', 0, 0.8);
    G.rings.push({ t: 0, from: 'fish' });
  }
  if (G.p >= apart + 0.25) {
    phase('choose');
    if (G.lesson) say(G.lesson.n || G.q.tries ? 'Higher or lower?' : 'The fish sounds higher!');
  }
}
function answer(w) {
  if (state !== 'play' || G.phase !== 'choose') return;
  const q = G.q, right = q.way === w, far = abs(q.m - G.note) * tall(), out = S.W - S.subX + 120 * S.z;
  Object.assign(q, { right, from: G.y, to: G.y + (w === 'up' ? -far : far), x0: G.x, dist: out, x: G.x + out + nose(), y: deepOf(q.m), junk: right ? '' : pick(cast.JUNK) });
  phase('go', GO);
  say('');
  ways[w].classList.add(right ? 'right' : 'wrong');
  setTimeout(() => ways[w].classList.remove('right', 'wrong'), 500);
  music.motor(GO);
  // It hums its way up or down.
  sound.tone(G.note, { dur: GO * 0.95, vol: 0.1, type: 'sine', slide: (w === 'up' ? 1 : -1) * abs(q.m - G.note) });
  G.marks.push({ x: G.x, y: G.y, m: G.note });
}
/** The fish waits only so long: the ring round it runs down, ticking at the end. */
function waiting(dt) {
  const q = G.q, was = q.left, soon = min(3, q.wait * 0.45);
  q.left = max(0, q.left - dt);
  if (q.left && q.left < soon && Math.ceil(q.left * 2) < Math.ceil(was * 2)) sound.noise(0, 0.09, 1900, 0.05); // no note of its own
  if (!q.left) tooLate();
}
function tooLate() {
  const q = G.q;
  Object.assign(q, { right: false, from: G.y, to: G.y, x0: G.x, dist: 0, x: G.x + min(S.W - S.subX - 60 * S.z, 230 * S.z), y: deepOf(q.m), junk: '' });
  G.marks.push({ x: G.x, y: G.y, m: G.note });
  G.sign = { text: 'Too slow!', t: 0.4 };
  music.bubbles(5);
  missed();
}
/** He's there: the fish, or not. */
function arrive() {
  const q = G.q;
  G.y = q.to;
  if (q.right) {
    music.bubbles(5);
    G.note = q.m;
    G.ways.push(q.way === 'up' ? 1 : -1);
    q.sing = 1;
    sound.sing(q.m, 'treble', 0, 0.8);
    G.q = null;
    G.mood = 'happy';
    if (G.chase && --G.chase.left) { // off it goes again
      G.gone = { ...q, t: 0, on: true };
      cast.spray(q.x, q.y, 14, 'star', { color: '#ffe58a', wide: 200 * S.z, size: 8 * S.z });
      phase('swim', 0.7);
      return;
    }
    const gold = !!G.chase;
    G.chase = null;
    G.gulp = { ...q, t: 0 };
    cast.spray(q.x, q.y, 9, 'star', { color: '#ffe58a', wide: 170 * S.z, size: 8 * S.z });
    cast.spray(q.x, q.y, 1, 'ring', { color: '#fff8df' });
    cast.spray(q.x, q.y, 8, 'bubble', { wide: 60, size: 7 * S.z });
    if (G.lesson) {
      if (++G.lesson.n === LESSON.length) endLesson(); else phase('swim', 1.1);
      return;
    }
    G.score += gold ? 3 : 1;
    G.streak++;
    G.calm++;
    G.bigWait--;
    G.school.push({ m: q.m, kind: q.kind, i: q.i, sing: 0, x: G.x, y: G.y, late: 0.4 });
    const first = catchIt(q.kind);
    if (gold) {
      sound.full();
      cast.spray(q.x, q.y, 34, 'star', { colors: ['#ffe58a', '#ffcf33', '#ffffff'], wide: 420 * S.z, size: 11 * S.z });
    }
    scoreNow(true);
    schoolNow();
    let rest = G.school.length === SCHOOL ? 1 : max(0.75, 1.1 - G.score * 0.01);
    if (gold || first) rest = 1.9;
    else if (G.bigWait <= 0 && G.school.length < SCHOOL) { // something big goes by, and he has a look
      G.big = 0;
      G.bigWait = 5 + Math.floor(Math.random() * 4);
      rest = 3;
      music.call();
    }
    phase('swim', rest);
    return;
  }
  // A boot.
  G.shake = calm.matches ? 0 : 0.35;
  sound.wrong();
  cast.spray(G.x + nose(), G.y, 10, 'bubble', { wide: 120 * S.z, size: 7 * S.z });
  missed();
}
/** It got away. It goes by where it was all along, and sings. */
function missed() {
  G.q.tries++;
  G.mood = 'oops';
  G.streak = 0;
  if (!G.lesson && !G.chase) {
    G.air--;
    airNow();
    sound.miss(true);
    cast.spray(G.x, G.y - 90 * S.z, 7, 'bubble', { up: 160, size: 13 * S.z });
  }
  phase('back', 2.5);
}
/** After a miss: both notes once more, each where it belongs, and back to where he was. */
function backing() {
  const q = G.q;
  if (G.played < 0 && G.p > 0.75) {
    G.played = 0;
    sound.sing(G.note, 'treble', 0, 0.6);
    const m = G.marks.at(-1);
    m.pop = 1;
  }
  if (G.played === 0 && G.p > 1.45) {
    G.played = 1;
    q.sing = 1;
    sound.sing(q.m, 'treble', 0, 0.8);
    cast.spray(q.x, q.y, 1, 'ring', { color: '#fff8df' });
  }
  if (G.p < G.len) return;
  if (G.air <= 0) { end(); return; }
  G.mood = '';
  G.gone = { ...q, t: 0 };
  G.chase = null;
  if (!G.lesson) G.q = null; // in the lesson, the same one again
  phase('swim', 0.9);
}

/** It goes in My Fish. Whether it's the first of its kind. */
function catchIt(kind) {
  const first = !store.get().found[kind];
  store.set((v) => { v.found[kind] = (v.found[kind] || 0) + 1; });
  if (first) {
    G.news.push(kind);
    G.sign = { text: `${cast.NAMES[kind]}!`, t: 0 };
  }
  return first;
}

/* ---- The school's song ---- */

function startSong() {
  phase('song');
  G.marks = [];
  G.mood = 'happy';
  sound.full();
  G.stage++;
  const ox = G.x - S.subX, oy = G.cam - midY();
  for (const f of G.school) Object.assign(f, { sx: f.x - ox, sy: f.y - oy });
  setTimeout(() => places.ready(places.PLACES[(places.PLACES.indexOf(G.place) + 1) % places.PLACES.length]), 30);
}
const songLen = () => (LEAD + SCHOOL + 3.5) * BEAT;
/** How big they are as they sing: smaller where there's less room across. */
const songSize = () => clamp(S.W / (700 * S.z), 0.72, 1);
/** Where each one swims: across the screen, as high as its note. */
function spot(k) {
  const ms = G.school.map((f) => f.m), hi = max(...ms), lo = min(...ms);
  const top = S.H * 0.27 + 20, tallest = S.H * 0.62, edge = max(S.W * 0.09, 66 * S.z * songSize());
  return [lerp(edge, S.W - edge, k / (SCHOOL - 1)), lerp(top, tallest, hi === lo ? 0.5 : (hi - G.school[k].m) / (hi - lo))];
}
function singing() {
  const t = sound.now(clock), at = Math.floor(G.p / BEAT + 0.25), first = G.played + 1;
  for (let b = first; b <= at && b <= LEAD + SCHOOL; b++) {
    G.played = b;
    const when = t == null ? 0 : t + b * BEAT - G.p, on = b - LEAD;
    if (b === LEAD + SCHOOL) {
      sound.tada(48, 0.8);
      cast.spray(G.x - S.subX + S.W / 2, G.cam - midY() + S.H * 0.42, 60, 'star', { colors: ['#ffe58a', '#ff9ad0', '#8ff0e0', '#ffffff'], wide: S.W * 0.6, size: 11 * S.z });
      break;
    }
    sound.play(b % 2 ? 'kit-snare' : 'kit-kick', when, { vol: b % 2 ? 0.55 : 0.9 });
    for (const h of [0, 0.5]) sound.play('kit-hihat-closed', when + h * BEAT, { vol: h ? 0.35 : 0.6 });
    sound.play('bass-pizz', when, { m: [36, 43, 45, 43][b % 4], dur: BEAT * 0.9, vol: 1 });
    if (on >= 0) sound.sing(G.school[on].m, 'treble', when, BEAT * 1.1, 1.25);
  }
  const on = Math.floor(G.p / BEAT) - LEAD;
  if (on >= 0 && on < SCHOOL && !G.school[on].sung) Object.assign(G.school[on], { sung: true, sing: 1 });
  if (G.p >= songLen()) {
    G.songs++;
    G.school = [];
    schoolNow();
    if (G.air < opt.air && G.songs <= AIR_BACK) { G.air++; airNow(); }
    G.move = { t: 0, to: places.PLACES[(places.PLACES.indexOf(G.place) + 1) % places.PLACES.length] };
    G.mood = '';
    sound.load(music.playersOf(G.move.to));
    phase('swim', 1.8);
  }
}

/* ---- The lesson ---- */

function endLesson() {
  if (!G.lesson) return;
  store.set((v) => { v.taught = true; });
  mode.taught = true;
  G.lesson = null;
  G.q = null;
  G.fishN = 0;
  G.gone = null;
  document.body.classList.remove('ff-lesson');
  say('Now you listen!', 2.2);
  phase('swim', 2.4);
}
let pointed = '';
/** Mookie's paw taps a button, to show what to do ('' for none). */
function point(w) {
  if (w === pointed) return;
  pointed = w;
  if (w) ways[w].append(paw); else paw.remove();
}
let sayFor = 0;
function say(text, secs = Infinity) {
  sayFor = secs;
  bubble.hidden = !text;
  if (!text) return;
  bubble.textContent = text;
  bubble.style.animation = 'none';
  void bubble.offsetWidth;
  bubble.style.animation = '';
  placeBubble();
}
function placeBubble() {
  if (bubble.hidden) return;
  const x = clamp(S.subX - 50, 12, max(12, S.W - bubble.offsetWidth - 12));
  bubble.style.left = `${x}px`;
  bubble.style.bottom = `${S.H - midY() + 114 * S.z}px`;
  bubble.style.setProperty('--tail', `${S.subX + 18 * S.z - x}px`);
}

/* ---- Every frame ---- */

function step(dt) {
  G.p += dt;
  if ((sayFor -= dt) <= 0 && !bubble.hidden) say('');
  cast.stepBits(dt);
  G.shake = max(0, G.shake - dt);
  G.singing = max(0, G.singing - dt * 1.8);
  for (const f of [G.q, ...G.school]) if (f) f.sing = max(0, f.sing - dt * 1.7);
  for (const m of G.marks) if (m.pop) m.pop = max(0, m.pop - dt * 2);
  for (const r of G.rings) r.t += dt;
  G.rings = G.rings.filter((r) => r.t < 1.5);
  if (G.gulp && (G.gulp.t += dt) > 0.4) G.gulp = null;
  if (G.gone && (G.gone.t += dt) > 1.2) G.gone = null;
  if (G.sign && (G.sign.t += dt) > 1.8) G.sign = null;
  if (G.big != null && (G.big += dt / 9) > 1) G.big = null;
  if (state === 'play') {
    const at = sound.now(clock), how = { ask: 'hush', choose: 'hush', back: 'hush', song: 'out' }[G.phase] || 'open';
    music.keep(at, dt, how, G.school.length);
    // Room behind the sub for the school.
    S.subX += (S.base + min(4, Math.ceil(G.school.length / 2)) * S.room - S.subX) * min(1, dt * 2);
  }
  if (G.move) {
    const was = G.move.t;
    G.move.t += dt;
    if (was < 0.8 && G.move.t >= 0.8) { G.place = G.move.to; music.start(G.place); }
    if (G.move.t > 1.6) G.move = null;
  }

  const cruise = 70 * S.z, wasX = G.x, wasY = G.y;
  if (G.phase === 'go') {
    const k = clamp(G.p / G.len, 0, 1);
    G.x = G.q.x0 + G.q.dist * smooth(k);
    G.y = lerp(G.q.from, G.q.to, smooth((k - 0.1) / 0.75));
    G.look = clamp((G.q.to - G.q.from) / 60, -1, 1);
    if (k >= 1) arrive();
  } else {
    const pace = cruise * ({ choose: 0.45, ask: 0.6, back: G.p < 1.9 ? 0 : 1 }[G.phase] ?? (G.phase === 'song' ? 2 : 1));
    G.x += pace * dt;
    const home = G.phase === 'back' && G.p < 1.9 ? G.y : deepOf(G.note);
    G.y += (home - G.y) * min(1, dt * 4);
    G.look += ((G.phase === 'back' && G.p > 0.75 ? (G.q.way === 'up' ? -1 : 1) : 0) - G.look) * min(1, dt * 6);
  }
  // The sea follows once he's there, so what he found and what he missed are both in sight.
  const follow = G.phase === 'go' && !G.q?.right || G.phase === 'back' ? deepOf(G.note) : G.y;
  G.cam += (follow - G.cam) * min(1, dt * (G.phase === 'go' ? 3 : 4.5));
  const vy = (G.y - wasY) / max(dt, 0.001), vx = (G.x - wasX) / max(dt, 0.001);
  G.tilt += (clamp(vy / 900, -0.3, 0.3) - G.tilt) * min(1, dt * 8);
  G.spin += (clamp(vx / 500, 0.12, 1) - G.spin) * min(1, dt * 5);
  if (Math.random() < dt * (2 + G.spin * 26)) cast.spray(G.x - 108 * S.z, G.y + 9 * S.z, 1, 'bubble', { wide: 20, up: 30, size: 6 * S.z });

  if (G.phase === 'swim' && G.p >= G.len && state === 'play') { if (G.school.length === SCHOOL) startSong(); else ask(); }
  else if (G.phase === 'ask') asking();
  else if (G.phase === 'choose' && G.lesson) { if (!G.lesson.n || G.q.tries || G.p > HINT) point(G.q.way); }
  else if (G.phase === 'choose') waiting(dt);
  else if (G.phase === 'back') backing();
  else if (G.phase === 'song') singing();
  G.marks = G.marks.slice(-1);
  G.hist.unshift([G.x, G.y]);
  G.hist.length = min(G.hist.length, 26);
  // The school keeps up, two by two, the ones at the back a little behind.
  if (G.phase !== 'song') G.school.forEach((f, k) => {
    const row = Math.floor(k / 2);
    if ((f.late -= dt) > 0) { f.x = G.x; f.y = G.y; return; }
    f.x += (G.x - (132 + row * 44 + (k % 2) * 16) * S.z - f.x) * min(1, dt * (9 - row));
    f.y += (G.y + ((k % 2 ? 27 : -25) + sin(clock * 2 + k * 1.7) * 6) * S.z - f.y) * min(1, dt * (4.5 - row * 0.6));
  });
}

/** A fish, as big as its note is low. */
function drawFish(f, x, y, k = 1, right = false) {
  const big = lerp(1.32, 0.78, (f.m - LOW) / (HIGH - LOW)) * S.z * k;
  g.save();
  g.translate(x, y);
  g.scale(right ? -big : big, big);
  cast.fish(f.kind, clock, f.i, f.sing);
  g.restore();
}
function rings() {
  const y = onY(G.y), sx = S.subX + nose();
  for (const r of G.rings) {
    for (let i = 0; i < 3; i++) {
      const k = (r.t - i * 0.16) / 1.05;
      if (k <= 0 || k >= 1) continue;
      g.globalAlpha = (1 - k) * 0.95;
      g.strokeStyle = r.from === 'sub' ? '#fff6c9' : '#ffb0dc';
      g.lineWidth = (7 - k * 3) * S.z;
      g.beginPath();
      if (r.from === 'sub') g.arc(sx - 14 * S.z, y + 14 * S.z, (24 + k * 230) * S.z, -0.75, 0.75);
      else g.arc(S.W + 30 * S.z, y, (24 + k * 230) * S.z, PI - 0.75, PI + 0.75); // from straight ahead: only the sound says which way
      g.stroke();
    }
  }
  g.globalAlpha = 1;
}
/** What's singing out there, till he's on his way: a big bubble with a ? in it, straight ahead. For
    the golden seahorse it's gold, with a star for each time it still has to be found. */
function mystery() {
  const on = (G.phase === 'ask' && G.played > 0 || G.phase === 'choose') && state === 'play', dt = 1 / 60;
  G.myst = clamp((G.myst || 0) + (on ? 5 : -7) * dt, 0, 1);
  if (!G.myst) return;
  const gold = !!G.chase, k = smooth(G.myst) * (1 + 0.05 * sin(clock * 4) + (G.q?.sing || 0) * 0.3), r = 40 * S.z * k;
  const x = S.W - 72 * S.z, y = onY(G.y) + 6 * S.z;
  glow(x, y, r * 2.2, gold ? '#ffdf6b' : '#ffc4e6', gold ? 'dd' : '88');
  if (G.q?.wait && !G.lesson) {
    const k = G.q.left / G.q.wait, c = k > 0.5 ? '#8ff0a0' : k > 0.25 ? '#ffd84d' : '#ff6b5a', R = r * 1.3 * (k < 0.25 ? 1 + 0.05 * sin(clock * 14) : 1);
    const arc = (wide, color, end) => { g.beginPath(); g.arc(x, y, R, -PI / 2, -PI / 2 + TAU * end); g.lineWidth = wide * S.z; g.strokeStyle = color; g.stroke(); };
    g.lineCap = 'round';
    arc(17, INK, 1);
    if (k) arc(10, c, k);
  }
  circle(x, y, r, INK);
  const f = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  f.addColorStop(0, '#ffffff');
  f.addColorStop(0.5, gold ? '#ffe58a' : '#ffc4e6');
  f.addColorStop(1, gold ? '#f0a81e' : '#dd64ad');
  circle(x, y, r * 0.9, f);
  g.fillStyle = INK;
  g.font = `600 ${r * 1.35}px Fredoka, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('?', x, y + r * 0.08);
  if (gold) for (let i = 0; i < G.chase.left; i++) {
    const sx = x + (i - (G.chase.left - 1) / 2) * 26 * S.z, sy = y - r - 32 * S.z;
    star(sx, sy, 14 * S.z, INK);
    star(sx, sy, 10 * S.z, '#ffe58a');
  }
}
/** Five right in a row, and he leaves a rainbow. */
function rainbow(ox, oy) {
  if (G.streak < 5 || G.hist.length < 3 || calm.matches) return;
  g.lineCap = 'butt';
  ['#ff6b6b', '#ffc93c', '#6fe3a1', '#59b8ff', '#c08bff'].forEach((c, i) => {
    for (let k = 1; k < G.hist.length; k++) {
      const [a, b] = [G.hist[k - 1], G.hist[k]];
      g.globalAlpha = 0.75 * (1 - k / G.hist.length);
      line([[a[0] - ox - 88 * S.z, a[1] - oy + (i * 10 - 12) * S.z], [b[0] - ox - 89 * S.z, b[1] - oy + (i * 10 - 12) * S.z]], 10.5 * S.z, c);
    }
  });
  g.lineCap = 'round';
  g.globalAlpha = 1;
}
/** The first of its kind: what it's called. */
function sign() {
  const { text, t } = G.sign, k = smooth(t * 5) * smooth((1.8 - t) * 4), size = min(44 * S.z + 10, (S.W * 1.7) / text.length);
  g.save();
  g.translate(S.W / 2, S.H * 0.22 + 26);
  g.scale(k, k);
  g.rotate(-0.04);
  g.font = `600 ${size}px Fredoka, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = size * 0.32;
  g.strokeStyle = INK;
  g.strokeText(text, 0, 0);
  g.fillStyle = '#ffe58a';
  g.fillText(text, 0, 0);
  g.restore();
}
/** Where the sub was, and a dotted way from there to where it is, or the fish it missed. */
function trail() {
  const ox = G.x - S.subX, q = G.q, last = G.marks.length - 1;
  const pts = G.marks.map((m, i) => [i === last ? max(30 * S.z, m.x - ox) : m.x - ox, onY(m.y), m.pop || 0]); // the last one stays in sight
  const to = G.phase === 'back' && G.p > 1.1 ? [q.x - ox, onY(q.y)] : G.phase === 'back' ? null : [S.subX, onY(G.y)];
  if (to && pts.length) pts.push([...to, 0]);
  g.setLineDash([2, 15 * S.z]);
  g.lineCap = 'round';
  g.globalAlpha = 0.75;
  for (let i = 1; i < pts.length; i++) line([pts[i - 1], pts[i]], 6 * S.z, '#fff6c9');
  g.setLineDash([]);
  g.globalAlpha = 1;
  for (const [x, y, pop] of pts.slice(0, to ? -1 : undefined)) {
    if (pop) glow(x, y, 60 * S.z, '#fff0a0');
    circle(x, y, (10 + pop * 9) * S.z, INK);
    circle(x, y, (7 + pop * 8) * S.z, '#ffe58a');
  }
}
function drawSub(x, y, k = 1) {
  const bob = calm.matches ? 0 : sin(clock * 1.8) * 3 * S.z;
  g.save();
  g.translate(x, y + bob);
  g.rotate(G.tilt);
  g.scale(S.z * k, S.z * k);
  cast.sub({ t: clock, mood: G.mood, look: G.look, spin: G.spin, sing: G.singing });
  g.restore();
}
function lamp(x, y) {
  const r = 330 * S.z, on = { reef: 0.16, kelp: 0.24, wreck: 0.34, deep: 0.42 }[G.place], f = g.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, `rgba(255,246,190,${on + 0.2})`);
  f.addColorStop(1, 'rgba(255,246,190,0)');
  g.fillStyle = f;
  g.beginPath();
  g.moveTo(x, y);
  g.arc(x, y, r, G.tilt - 0.33, G.tilt + 0.33);
  g.fill();
}
function draw() {
  const { W, H, z } = S, all = seaDeep(), top = G.cam - midY();
  const v = { W, H, z: max(0.8, min(1.3, H / 640)), t: calm.matches ? 0 : clock, run: G.x, down: clamp(top / max(1, all - H), 0, 1), deep: max(0, all - top - H), above: max(0, top), big: G.big };
  g.save();
  if (G.shake) g.translate(sin(G.shake * 70) * G.shake * 18, cos(G.shake * 57) * G.shake * 10);
  places.sea(G.place, v);
  const song = G.phase === 'song', ox = G.x - S.subX, oy = G.cam - midY();
  if (song) {
    const come = smooth(G.p / 0.8), go = smooth((G.p - songLen() + 0.7) / 0.7);
    g.fillStyle = `rgba(6,10,40,${0.35 * come * (1 - go)})`;
    g.fillRect(-20, -20, W + 40, H + 40);
    const on = G.p / BEAT - LEAD, pts = G.school.map((_, k) => spot(k));
    // The tune's shape is drawn as they sing it.
    for (let k = 1; k < SCHOOL; k++) {
      const q = clamp(on - k + 1, 0, 1), [a, b] = [pts[k - 1], pts[k]];
      if (q > 0 && !go) line([a, [lerp(a[0], b[0], q), lerp(a[1], b[1], q)]], 7 * z, '#ffe58a');
    }
    // Lights that swing with the beat.
    g.save();
    g.globalCompositeOperation = 'lighter';
    ['#ff8ad0', '#7fe8ff', '#ffe58a'].forEach((c, i) => {
      const x = W * (0.2 + i * 0.3), a = sin((G.p / BEAT) * (PI / 2) + i * 2) * 0.3, r = H * 0.95, f = g.createRadialGradient(x, 0, 0, x, 0, r);
      f.addColorStop(0, `${c}66`);
      f.addColorStop(1, `${c}00`);
      g.globalAlpha = come * (1 - go);
      g.fillStyle = f;
      g.beginPath();
      g.moveTo(x, -20);
      g.arc(x, -20, r, PI / 2 + a - 0.16, PI / 2 + a + 0.16);
      g.fill();
    });
    g.restore();
    const small = songSize();
    G.school.forEach((f, k) => {
      const late = smooth((G.p - k * 0.05) / 1), x = lerp(f.sx, pts[k][0], late), y = lerp(f.sy, pts[k][1], late);
      if (f.sing) glow(x, y, 75 * z * small + 20, '#fff0a0', 'aa');
      drawFish(f, x + go * W * 1.2, y + sin(clock * 3 + k) * 4 - f.sing * 14 * z, lerp(0.42, small * (1 + f.sing * 0.2), late), true);
    });
    const down = come * (1 - go);
    drawSub(S.subX + (W / 2 - S.subX) * down, lerp(onY(G.y), H - 82 * z, down) - abs(sin(G.p / BEAT * PI)) * 10 * z * down, 1 - 0.15 * down);
  } else {
    const q = G.q, y = onY(G.y);
    if (G.phase === 'go' || G.phase === 'back') trail();
    rainbow(ox, oy);
    G.school.forEach((f) => { if (f.late <= 0) drawFish(f, f.x - ox, f.y - oy, 0.42, true); });
    lamp(S.subX + 100 * z, y + 14 * z);
    rings();
    mystery();
    if (G.phase === 'go' || G.phase === 'back') {
      const x = q.x - ox;
      if (q.junk) {
        g.save();
        g.translate(x + (G.phase === 'back' ? 22 * z : 10 * z), onY(q.to) + (G.phase === 'back' ? G.p * G.p * 60 * z : 0));
        g.rotate(G.phase === 'back' ? G.p * 0.9 : sin(clock * 3) * 0.2);
        g.scale(z, z);
        cast.junk(q.junk);
        g.restore();
      }
      if (q.sing) glow(x, onY(q.y), 85 * z, '#fff0a0', '99');
      drawFish(q, x, onY(q.y) + sin(clock * 3) * 3);
    }
    if (G.gone) drawFish(G.gone, G.gone.x - ox + G.gone.t * W * (G.gone.on ? 1.6 : -1.17), onY(G.gone.y) + (G.gone.on ? sin(G.gone.t * 14) * 12 * z : 0), 1, !!G.gone.on);
    drawSub(S.subX, y);
    if (G.gulp) { // into the sub, and Mookie has it
      const k = smooth(G.gulp.t / 0.4);
      drawFish({ ...G.gulp, sing: 1 - k }, lerp(G.gulp.x - ox, S.subX + 30 * z, k), lerp(onY(G.gulp.y), y - 10 * z, k) - sin(k * PI) * 60 * z, 1 - k * 0.85);
    }
  }
  places.front(G.place, v);
  cast.drawBits(ox, oy);
  places.specks(v);
  if (G.sign) sign();
  if (G.move) { // a wall of bubbles goes up, and it's a new place
    const k = G.move.t / 1.6;
    for (let i = 0; i < 70; i++) {
      const bx = ((i * 0.618) % 1) * W, by = H * (1.5 - k * 2.7) + ((i * 0.377) % 1) * H * 0.75;
      circle(bx, by, (50 + (i % 7) * 13) * max(1, W / 900), i % 3 ? '#c9f6fd' : '#effdff');
    }
  }
  g.restore();
}
function layout() {
  const r = stage.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const was = S.H;
  dpr = min(devicePixelRatio || 1, 2);
  cv.width = r.width * dpr;
  cv.height = r.height * dpr;
  use(cv.getContext('2d'));
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const z = clamp(min(r.height / 560, r.width / 560), 0.55, 1.35);
  const base = max(118 * z, r.width * (state === 'menu' && r.width > r.height ? 0.19 : 0.28));
  Object.assign(S, { W: r.width, H: r.height, z, base, room: r.width * 0.035, subX: base }); // room: how far right he moves for each two fish
  if (was !== S.H) {
    G.hist = [];
    G.y = G.cam = deepOf(G.note);
    G.marks = [];
    if (G.phase === 'go') phase('choose'); // turned round half way: he can answer again
    if (G.phase === 'back') G.q.y = deepOf(G.q.m);
  }
  placeBubble();
}

/* ---- What's along the top ---- */

function scoreNow(pop) {
  score.textContent = String(G.score);
  score.classList.remove('pop');
  if (!pop) return;
  void score.offsetWidth;
  score.classList.add('pop');
}
function schoolNow() {
  [...school.children].forEach((d, i) => d.classList.toggle('on', i < G.school.length));
  school.setAttribute('aria-valuenow', String(G.school.length));
}
function airNow() {
  [...air.children].forEach((b, i) => b.classList.toggle('gone', i >= G.air));
  air.setAttribute('aria-label', `${G.air} ${G.air === 1 ? 'bubble' : 'bubbles'} of air`);
}

/* ---- Screens ---- */

let menu = null;
function screen(s) {
  state = s;
  document.body.dataset.screen = s;
  bar.hidden = s !== 'menu';
  hud.hidden = deck.hidden = s === 'menu';
  if (s === 'menu') bar.append(sounds); else pauseB.before(skip, sounds);
  for (const o of app.querySelectorAll('.g-overlay')) o.remove();
  if (s !== 'menu') { menu?.remove(); menu = null; }
  sound.hold(s === 'paused');
  if (s === 'menu' || s === 'end') music.stop();
}
function begin(s, lesson = false) {
  cast.clearBits();
  say('');
  G = fresh();
  if (lesson) G.lesson = { n: 0 };
  document.body.classList.toggle('ff-lesson', lesson);
  screen(s);
  S.H = 0;
  layout();
  phase('swim', 1.1);
  airNow();
  scoreNow();
  schoolNow();
}
function start(lesson = !mode.taught) {
  wake();
  countPlay();
  music.plug();
  begin('play', lesson);
  music.start(G.place);
}
function toMenu() {
  begin('menu');
  if (!menu) stage.append(menu = makeMenu());
  menuNow();
}
function makeMenu() {
  return el('div', { class: 'ff-menu' },
    el('h1', {}, 'Fish ', el('span', {}, 'Finder')),
    LEVELS_ON.length > 1 ? el('div', { class: 'ff-seg', role: 'radiogroup', 'aria-label': 'Level' }, LEVELS_ON.map((id) => el('button', {
      type: 'button', role: 'radio', dataset: { level: id }, onclick: () => { mode.level = id; store.set((v) => { v.level = id; }); toMenu(); },
    }, LEVELS[id].name))) : null,
    el('button', { class: 'g-btn ff-go', type: 'button', onclick: () => start() }, 'Play'),
    el('p', { class: 'ff-best' }));
}
function menuNow() {
  const { best: bests, found } = store.get(), best = bests[mode.level], p = menu.querySelector('.ff-best');
  for (const b of menu.querySelectorAll('[role=radio]')) b.setAttribute('aria-checked', String(b.dataset.level === mode.level));
  mine.hidden = !Object.keys(found).length;
  p.textContent = best ? `👑 ${best}` : '';
  if (best) p.setAttribute('aria-label', `Best: ${best}`); else p.removeAttribute('aria-label');
}
/** A creature on a little canvas of its own: just its shape, if it hasn't been found. */
function portrait(kind, known = true, size = 84) {
  const c = el('canvas', { width: size * 2, height: size * 2, 'aria-hidden': 'true' }), was = use(c.getContext('2d'));
  g.scale(size / 62, size / 62);
  g.translate(kind === 'sword' ? 66 : 60, kind === 'jelly' || kind === 'squid' ? 58 : 62);
  g.scale(0.82, 0.82);
  cast.fish(kind, 0.4, 0, 0);
  if (!known) {
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#0d4668';
    g.fillRect(-200, -200, 400, 400);
  }
  use(was);
  return c;
}
/** My Fish: everything there is to find, and which he has. */
function album() {
  const { found } = store.get(), close = () => { box.remove(); removeEventListener('keydown', esc); }, esc = (e) => { if (e.key === 'Escape') close(); };
  const box = el('div', { class: 'g-overlay', onclick: (e) => { if (e.target === box) close(); } }, el('div', { class: 'g-panel ff-album', role: 'dialog', 'aria-label': 'My Fish' },
    el('button', { class: 'g-round g-close', type: 'button', 'aria-label': 'Close', onclick: close }, '✕'),
    el('h2', {}, 'My Fish'),
    el('ul', {}, cast.KINDS.map((k) => el('li', { class: found[k] ? 'on' : '' }, portrait(k, !!found[k]), el('span', {}, found[k] ? cast.NAMES[k] : '?'))))));
  document.body.append(box);
  addEventListener('keydown', esc);
}
function leaderboard() {
  board.overlay('Fish Finder', LEVELS_ON.map((id) => ({ id: `fish-finder-${id}`, name: LEVELS[id].name })), LEVELS_ON.indexOf(mode.level));
}
function pause() {
  if (state !== 'play') return;
  screen('paused');
  const on = el('button', { class: 'g-btn', type: 'button', style: '--c: var(--green)', onclick: resume }, el('span', { class: 'g-emoji', 'aria-hidden': 'true' }, '▶'), 'Keep going');
  const quit = el('button', { class: 'g-btn', type: 'button', style: '--c: var(--purple)', onclick: toMenu }, 'Menu');
  app.append(el('div', { class: 'g-overlay' }, el('div', { class: 'g-panel ff-paused', role: 'dialog', 'aria-label': 'Paused' },
    el('h2', {}, 'Paused'), el('div', { class: 'g-end-buttons' }, on, quit))));
  on.focus({ preventScroll: true });
}
function resume() {
  wake();
  screen('play');
  if (G.phase === 'choose') replay(); // the notes again: they were a while ago
}
function end() {
  const n = G.score, record = n > (store.get().best[mode.level] || 0);
  if (record) store.set((v) => { v.best[mode.level] = n; });
  sound.over();
  screen('end');
  const panel = endPanel(app, [
    el('div', { class: 'g-final' }, pic(ICON.fish, 'ff-final-fish'), el('span', { class: 'g-final-n' }, String(n)),
      record ? el('span', { class: 'g-final-best', role: 'img', 'aria-label': 'New best' }, '👑') : null),
    G.news.length ? el('div', { class: 'ff-news', role: 'img', 'aria-label': `New: ${G.news.map((k) => cast.NAMES[k]).join(', ')}` }, G.news.map((k) => portrait(k))) : null,
  ], [['🔁', 'Again', 'var(--green)', () => start()], ['🐱', 'Menu', 'var(--purple)', toMenu]]);
  if (n > 0 && opt.board && !opt.try) {
    const host = el('div', { class: 'g-end-board' });
    panel.querySelector('.g-end-buttons').before(host);
    board.finish(host, `fish-finder-${mode.level}`, n);
  }
}

addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') { if (state === 'paused') resume(); else pause(); }
  if (state !== 'play') return;
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); answer(e.key === 'ArrowUp' ? 'up' : 'down'); }
  if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); replay(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

toMenu();
new ResizeObserver(layout).observe(stage);
sound.load(['marimba', 'bongo-low', 'wah', 'bass-pizz', 'cello-pizz', 'kit-kick', 'kit-snare', 'kit-hihat-closed', 'kit-crash', 'glockenspiel', ...music.playersOf(places.PLACES[0])]);

let was = 0;
function frame(ms) {
  const dt = min(0.05, (ms - was) / 1000 || 0);
  was = ms;
  if (state === 'play' && document.getElementById('mwm-update')) pause(); // the new version pop-up (update.js) is over the game
  if (state === 'play' || state === 'menu') {
    clock += dt;
    step(dt);
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
