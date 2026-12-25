/* Fish Finder: Mookie's submarine sings a note, and a fish he can't see yet sings one back. Is it
   higher or lower? The sub goes that way, and there's the fish, or an old boot.

   Up is always higher: how far the sub goes is how far apart the notes are, and it hums its way from
   one to the other. The note of a fish that's caught is where the sub is, so it sings that one next.
   Eight fish are a school, and they sing the tune he caught them in. Then it's a bubble of air back,
   a new place, and notes closer together. A wrong answer costs a bubble of air. The score is the fish
   caught: the best is kept on this device, and a good one can go on the leaderboard (board.js).
   The first game on a device starts with a lesson: two fish that wait, and cost nothing. The ? on
   the menu gives it again.
   Kyle's options (options.js) say which levels there are, how much air, and whether there are
   leaderboards.

   Which notes is levels.js; sea.js and cast.js draw it, on Cat on a Wire's canvas (draw.js), and it
   sounds through that game's sound desk (sound.js). */

import { el, keep, options, soundButton, isMuted, endPanel, countPlay } from '../common.js';
import { onIds } from '../options.js';
import * as board from '../board.js';
import { use, g, sin, cos, abs, min, max, clamp, smooth, lerp, pick, calm, PI, line, circle, glow, INK } from '../cat-on-a-wire/draw.js';
import * as sound from '../cat-on-a-wire/sound.js';
import { wake } from '../cat-on-a-wire/sound.js';
import { LEVELS, HIGH, LOW, MIDDLE, SCHOOL, nextNote } from './levels.js';
import * as cast from './cast.js';
import * as places from './sea.js';

const GO = 1.05;     // seconds from the answer to the fish
const BEAT = 0.42;   // the school's song
const LEAD = 4;      // beats of the band before it
const HINT = 4;      // seconds before the lesson shows which way

const app = document.getElementById('app');
const bar = document.getElementById('bar');
const opt = await options('fish-finder');
const LEVELS_ON = onIds(opt.levels);
const store = keep('fish-finder', { level: 'easy', taught: false, best: {} });
const mode = store.get();
if (!LEVELS_ON.includes(mode.level)) mode.level = LEVELS_ON[0];

/* ---- The page ---- */

const ICON = {
  air: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="#8fe3f2" stroke="#fff" stroke-width="3"/><path d="M8.500 14.500a8 8 0 0 1 5-6" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/></svg>',
  fish: '<svg viewBox="0 0 72 48"><path d="M44 24L68 8q-4 16 0 32Z" fill="#c25a2c" stroke="#1d2b2c" stroke-width="4" stroke-linejoin="round"/><ellipse cx="29" cy="24" rx="25" ry="19" fill="#ff8a3c" stroke="#1d2b2c" stroke-width="4"/><path d="M9 32q20 14 39 0-9 9-20 9T9 32Z" fill="#ffd27a"/><circle cx="17" cy="19" r="6" fill="#fff" stroke="#1d2b2c" stroke-width="2.500"/><circle cx="15.500" cy="19" r="3" fill="#1d2b2c"/></svg>',
  up: '<svg viewBox="0 0 40 40"><path d="M20 4L37 22H27V36H13V22H3Z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>',
  ear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12a7 7 0 1 1-2.300-5.200"/><path d="M19.500 3v4.500H15"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="4" width="5" height="16" rx="1.500"/><rect x="14" y="4" width="5" height="16" rx="1.500"/></svg>',
  paw: '<svg viewBox="0 0 60 110"><path d="M17 112V52C5 45 5 20 16 15c5-2 8 0 9 3 1-6 9-6 10 0 1-3 4-5 9-3 11 5 11 30-1 37v60Z" fill="#17171b" stroke="#fff6df" stroke-width="5" stroke-linejoin="round"/><path d="M25 19v9M35 19v9" stroke="#fff6df" stroke-width="2.500" stroke-linecap="round"/></svg>',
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

bar.append(button('How to play', 'g-round', () => start(true), '?'));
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
    const kind = places.kindsOf(G.place)[G.fishN++ % 4];
    G.q = { m, way: m > G.note ? 'up' : 'down', kind, i: G.fishN, sing: 0, x: 0, tries: 0 };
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
  // It hums its way up or down.
  sound.tone(G.note, { dur: GO * 0.95, vol: 0.1, type: 'sine', slide: (w === 'up' ? 1 : -1) * abs(q.m - G.note) });
  G.marks.push({ x: G.x, y: G.y, m: G.note });
}
/** He's there: the fish, or not. */
function arrive() {
  const q = G.q;
  G.y = q.to;
  if (q.right) {
    G.note = q.m;
    G.ways.push(q.way === 'up' ? 1 : -1);
    q.sing = 1;
    sound.sing(q.m, 'treble', 0, 0.8);
    G.gulp = { ...q, t: 0 };
    G.q = null;
    G.mood = 'happy';
    cast.spray(q.x, q.y, 9, 'star', { color: '#ffe58a', wide: 170 * S.z, size: 8 * S.z });
    cast.spray(q.x, q.y, 1, 'ring', { color: '#fff8df' });
    cast.spray(q.x, q.y, 8, 'bubble', { wide: 60, size: 7 * S.z });
    if (G.lesson) {
      if (++G.lesson.n === LESSON.length) endLesson(); else phase('swim', 1.1);
      return;
    }
    G.score++;
    G.school.push({ m: q.m, kind: q.kind, i: q.i, sing: 0 });
    scoreNow(true);
    schoolNow();
    phase('swim', G.school.length === SCHOOL ? 1 : max(0.75, 1.1 - G.score * 0.01));
    return;
  }
  // A boot. The fish goes by where it was all along, and sings.
  q.tries++;
  q.passed = false;
  G.mood = 'oops';
  G.shake = calm.matches ? 0 : 0.35;
  sound.wrong();
  cast.spray(G.x + nose(), G.y, 10, 'bubble', { wide: 120 * S.z, size: 7 * S.z });
  if (!G.lesson) {
    G.air--;
    airNow();
    sound.miss(true);
    cast.spray(G.x, G.y - 90 * S.z, 7, 'bubble', { up: 160, size: 13 * S.z });
  }
  phase('back', 2.5);
}
/** After a boot: both notes once more, each where it belongs, and back to where he was. */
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
  if (!G.lesson) G.q = null; // in the lesson, the same one again
  phase('swim', 0.9);
}

/* ---- The school's song ---- */

function startSong() {
  phase('song');
  G.marks = [];
  G.mood = 'happy';
  sound.full();
  G.stage++;
}
const songLen = () => (LEAD + SCHOOL + 3.500) * BEAT;
/** Where each one swims: across the screen, as high as its note. */
function spot(k) {
  const ms = G.school.map((f) => f.m), hi = max(...ms), lo = min(...ms);
  const top = S.H * 0.27 + 20, tallest = S.H * 0.62;
  return [lerp(S.W * 0.09, S.W * 0.91, k / (SCHOOL - 1)), lerp(top, tallest, hi === lo ? 0.5 : (hi - G.school[k].m) / (hi - lo))];
}
function singing() {
  const t = sound.now(clock), at = Math.floor(G.p / BEAT + 0.25), first = G.played + 1;
  for (let b = first; b <= at && b <= LEAD + SCHOOL; b++) {
    G.played = b;
    const when = t == null ? 0 : t + b * BEAT - G.p, on = b - LEAD;
    if (b === LEAD + SCHOOL) {
      sound.tada(48, 0.8);
      cast.spray(G.x - S.subX + S.W / 2, G.cam - midY() + S.H * 0.42, 26, 'star', { color: '#ffe58a', wide: S.W * 0.6, size: 11 * S.z });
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
    if (G.air < opt.air) { G.air++; airNow(); }
    G.move = { t: 0, to: places.PLACES[(places.PLACES.indexOf(G.place) + 1) % places.PLACES.length] };
    G.mood = '';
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
  if (G.move) {
    const was = G.move.t;
    G.move.t += dt;
    if (was < 0.8 && G.move.t >= 0.8) G.place = G.move.to;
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
  G.cam += (follow - G.cam) * min(1, dt * (G.phase === 'go' ? 3 : 4.500));
  const vy = (G.y - wasY) / max(dt, 0.001), vx = (G.x - wasX) / max(dt, 0.001);
  G.tilt += (clamp(vy / 900, -0.3, 0.3) - G.tilt) * min(1, dt * 8);
  G.spin += (clamp(vx / 500, 0.12, 1) - G.spin) * min(1, dt * 5);
  if (Math.random() < dt * (2 + G.spin * 26)) cast.spray(G.x - 108 * S.z, G.y + 9 * S.z, 1, 'bubble', { wide: 20, up: 30, size: 6 * S.z });

  if (G.phase === 'swim' && G.p >= G.len && state === 'play') { if (G.school.length === SCHOOL) startSong(); else ask(); }
  else if (G.phase === 'ask') asking();
  else if (G.phase === 'choose' && G.lesson) { if (!G.lesson.n || G.q.tries || G.p > HINT) point(G.q.way); }
  else if (G.phase === 'back') backing();
  else if (G.phase === 'song') singing();
  G.marks = G.marks.slice(-3);
}

/** A fish, as big as its note is low. */
function drawFish(f, x, y, k = 1) {
  const big = lerp(1.32, 0.78, (f.m - LOW) / (HIGH - LOW)) * S.z * k;
  g.save();
  g.translate(x, y);
  g.scale(big, big);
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
  const v = { W, H, z: max(0.8, min(1.300, H / 640)), t: calm.matches ? 0 : clock, run: G.x, down: clamp(top / max(1, all - H), 0, 1), deep: max(0, all - top - H), above: max(0, top) };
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
    const small = min(1, W / 760);
    G.school.forEach((f, k) => {
      const [x, y] = pts[k], late = smooth((G.p - k * 0.07) / 0.9);
      if (f.sing) glow(x, y, 75 * z * small + 20, '#fff0a0', 'aa');
      drawFish(f, x + (1 - late) * W * 1.1 - go * W * 1.2, y + sin(clock * 3 + k) * 4 - f.sing * 14 * z, small * (1 + f.sing * 0.2));
    });
    const down = come * (1 - go);
    drawSub(S.subX + (W / 2 - S.subX) * down, lerp(onY(G.y), H - 82 * z, down) - abs(sin(G.p / BEAT * PI)) * 10 * z * down, 1 - 0.15 * down);
  } else {
    if (state !== 'menu') trail();
    const q = G.q, y = onY(G.y);
    lamp(S.subX + 100 * z, y + 14 * z);
    rings();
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
    if (G.gone) drawFish(G.gone, G.gone.x - ox + G.gone.t * W * 0.9 * -1.3, onY(G.gone.y));
    drawSub(S.subX, y);
    if (G.gulp) { // into the sub, and Mookie has it
      const k = smooth(G.gulp.t / 0.4);
      drawFish({ ...G.gulp, sing: 1 - k }, lerp(G.gulp.x - ox, S.subX + 30 * z, k), lerp(onY(G.gulp.y), y - 10 * z, k) - sin(k * PI) * 60 * z, 1 - k * 0.85);
    }
  }
  cast.drawBits(ox, oy);
  places.specks(v);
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
  Object.assign(S, { W: r.width, H: r.height, z, subX: max(118 * z, r.width * (state === 'menu' && r.width > r.height ? 0.19 : 0.3)) });
  if (was !== S.H) {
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
  begin('play', lesson);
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
  const best = store.get().best[mode.level], p = menu.querySelector('.ff-best');
  for (const b of menu.querySelectorAll('[role=radio]')) b.setAttribute('aria-checked', String(b.dataset.level === mode.level));
  p.textContent = best ? `👑 ${best}` : '';
  if (best) p.setAttribute('aria-label', `Best: ${best}`); else p.removeAttribute('aria-label');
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
sound.load(['marimba', 'bongo-low', 'wah', 'bass-pizz', 'cello-pizz', 'kit-kick', 'kit-snare', 'kit-hihat-closed', 'kit-crash', 'glockenspiel']);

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
