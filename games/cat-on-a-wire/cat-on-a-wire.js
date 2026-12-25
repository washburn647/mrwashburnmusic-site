/* Cat on a Wire: Mookie runs along telephone wires that are a staff, and the birds are notes. Tap a
   bird's letter and he goes to its line or space, and catches it as it comes by.

   Random notes come faster and faster. Right answers fill a meter; when it's full a tune comes on
   at a steady beat, and catching its birds plays it. Then he runs on into a new place. A bird that
   gets by costs a fish, except in a tune. The score is the birds caught: the best is kept on this
   device, and a good one can go on the leaderboard (board.js) for its clef and level.
   The first game on a device starts with a lesson: three birds that wait for their letters. The ?
   on the menu gives it again.
   Kyle's options (options.js) say which levels, clefs, places and tunes there are, how many fish he
   starts with, how fast he runs, and whether there are leaderboards.

   What there is to read is in notes.js; staff.js, cast.js and places.js draw it (on draw.js's
   canvas); band.js is the music, played on sound.js.

   G.pos counts the steps he's run in this section: from one bird to the next in random notes, and
   beats in a tune. Everything that has to be in time, the band too, goes by it. */

import { el, keep, options, soundButton, isMuted, endPanel, countPlay } from '../common.js';
import { onIds, SPEEDS } from '../options.js';
import * as board from '../board.js';
import { use, g, abs, sin, cos, floor, ceil, round, max, min, clamp, smooth, mix, pick, calm, PI } from './draw.js';
import { LEVELS, CLEFS, SONGS, LESSON, PLACE_NAMES, fits, nameOf, midi, onLine, degree } from './notes.js';
import { S, lay, staff, yOf } from './staff.js';
import * as cast from './cast.js';
import { PLACES, place, paint, scenery, concert, heavens, skyOf, scaleFor } from './places.js';
import * as sound from './sound.js';
import { wake } from './sound.js';
import * as band from './band.js';

const GROW = 0.985;                 // each bird caught shortens the gap by this
const TUNE = 0.55;                  // a tune's beat, as a share of the gap when it starts
const SLIP = { wrong: 1, miss: 3 }; // what a mistake takes off the tune meter
const BOW = 3.6;                    // seconds of applause
const TROT = 1.25;                  // steps a second in the lesson, between birds
const HINT = 3;                     // seconds before the lesson shows which letter

const app = document.getElementById('app');
const bar = document.getElementById('bar');
const opt = await options('cat-on-a-wire');

/* What Kyle has on. */
const slow = SPEEDS[opt.speed];
const RUN = Object.fromEntries(onIds(opt.levels).map((id) => {
  const L = LEVELS[id];
  return [id, { ...L, gap: L.gap * slow, min: L.min * slow, beat: L.beat * slow }];
}));
const LEVELS_ON = Object.keys(RUN);
const PLAIN = LEVELS_ON.filter((id) => !RUN[id].grand); // the levels on one staff
const CLEFS_ON = onIds(opt.clefs);
const PLACES_ON = onIds(opt.places);
const SONGS_ON = SONGS.filter((s) => opt.songs[s.id]);
const after = (id) => PLACES_ON[(PLACES_ON.indexOf(id) + 1) % PLACES_ON.length];

const store = keep('cat-on-a-wire', { clef: 'treble', level: 'easy', place: '', taught: false, best: {} });
const mode = store.get();
if (!LEVELS_ON.includes(mode.level)) mode.level = LEVELS_ON[0];
if (!CLEFS_ON.includes(mode.clef)) mode.clef = CLEFS_ON[0];
mode.place = after(mode.place); // somewhere new each visit
const saveMode = () => store.set((v) => { Object.assign(v, { clef: mode.clef, level: mode.level, place: mode.place }); });
saveMode();
/** Which best score and leaderboard this is: treble-easy, say, or super. */
const boardId = (level = mode.level) => (LEVELS[level].grand ? level : `${mode.clef}-${level}`);

/* ---- The page ---- */

const ICON = {
  fish: '<svg viewBox="0 0 48 32"><path d="M4 6 L16 15 Q26 3 38 10 Q45 14 46 17 Q36 30 24 27 Q19 25 16 20 L4 28 Q8 17 4 6Z" fill="#4ab4e8" stroke="#fff6df" stroke-width="3" stroke-linejoin="round"/><path d="M20 21 Q28 27 40 21" stroke="#bfeaff" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="37" cy="15" r="2.6" fill="#1d2b2c"/></svg>',
  bird: '<svg viewBox="0 0 64 48"><path d="M40 20 L62 12 L58 21 L62 26 L54 31 L40 32Z" fill="#b8352b"/><path d="M12 17 L1 23 L12 28Z" fill="#f58a1f"/><ellipse cx="29" cy="25" rx="20" ry="17" fill="#ee4b3e"/><ellipse cx="24" cy="33" rx="12" ry="7.5" fill="#fff3d6"/><ellipse cx="39" cy="28" rx="11" ry="7" fill="#b8352b" transform="rotate(14 39 28)"/><circle cx="18" cy="19" r="4.8" fill="#fff"/><circle cx="17" cy="19" r="3" fill="#1a1512"/></svg>',
  notes: '<svg viewBox="0 0 26 28"><path d="M10 21V5l11-2v15" fill="none" stroke="#1d2b2c" stroke-width="8" stroke-linejoin="round"/><g fill="#1d2b2c"><ellipse cx="7" cy="21" rx="7" ry="6"/><ellipse cx="18" cy="18" rx="7" ry="6"/></g><path d="M10 21V5l11-2v15" fill="none" stroke="#ffc93c" stroke-width="3" stroke-linejoin="round"/><g fill="#ffc93c"><ellipse cx="7.5" cy="21" rx="4" ry="3.2"/><ellipse cx="18.5" cy="18" rx="4" ry="3.2"/></g></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="4" width="5" height="16" rx="1.5"/><rect x="14" y="4" width="5" height="16" rx="1.5"/></svg>',
  paw: '<svg viewBox="0 0 60 110"><path d="M17 112V52C5 45 5 20 16 15c5-2 8 0 9 3 1-6 9-6 10 0 1-3 4-5 9-3 11 5 11 30-1 37v60Z" fill="#17171b" stroke="#fff6df" stroke-width="5" stroke-linejoin="round"/><path d="M25 19v9M35 19v9" stroke="#fff6df" stroke-width="2.5" stroke-linecap="round"/></svg>',
  city: '<path d="M4 28V13h9v15zM14 28V5h10v23zM25 28V16h4v12z"/><path d="M17 9h4M17 14h4M17 19h4M7 17h3M7 22h3" stroke="var(--hole)" stroke-width="2.4"/>',
  farm: '<path d="M4 28V15l5-7 7-4 7 4 5 7v13z"/><path d="M11 28V18h10v10M11 18l10 10M21 18L11 28" fill="none" stroke="var(--hole)" stroke-width="2.2"/>',
  sea: '<path d="M15 3v17H4zM17 7l10 13H17zM4 22h24l-4 6H8z"/>',
  snow: '<path d="M16 2l7 9h-4l6 8h-5l6 7H18v4h-4v-4H6l6-7H7l6-8H9z"/>',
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
const fish = el('div', { class: 'cw-fish', role: 'img' }, Array.from({ length: opt.fish }, () => pic(ICON.fish)));
const score = el('div', { class: 'cw-score' }, '0');
const fill = el('i');
const meter = el('div', { class: 'cw-meter', role: 'progressbar', 'aria-label': 'Next tune', 'aria-valuemin': '0', 'aria-valuemax': '100' }, fill, pic(ICON.notes));
const pauseB = button('Pause', 'g-round', () => pause(), pic(ICON.pause));
const hud = el('div', { class: 'cw-hud' }, fish, el('div', { class: 'cw-mid' }, score, meter), pauseB);
const bubble = el('p', { class: 'cw-say', role: 'status', hidden: true });
const skip = el('button', { class: 'cw-skip', type: 'button', onclick: () => endLesson() }, 'Skip');
const stage = el('div', { class: 'cw-stage' }, cv, bubble, hud);
const keys = el('div', { class: 'cw-keys' }, [...'ABCDEFG'].map((l) => el('button', {
  type: 'button',
  dataset: { k: l },
  onpointerdown: (e) => { e.preventDefault(); answer(l); },
  onclick: (e) => { if (e.detail === 0) answer(l); }, // from the keyboard or a screen reader
}, l)));
const paw = pic(ICON.paw, 'cw-paw');
const deck = el('div', { class: 'cw-deck' }, keys);
app.append(stage, deck);

bar.append(button('How to play', 'g-round', () => start(true), '?'));
if (opt.board) bar.append(button('Leaderboard', 'g-round', () => leaderboard(), '🏆'));

/* ---- The game ---- */

let state = 'menu'; // menu (he plays by himself behind it), play, paused, end
let G, clock = 0, dpr = 1;

/* G.phase: lesson, notes (random ones), clear (the last of them go by), tune, bow (the end of the
   tune), then notes again. */
function fresh() {
  const L = RUN[mode.level];
  const clefs = L.grand ? ['treble', 'bass'] : [mode.clef];
  const cat = { d: clefs[0] === 'treble' ? 34 : 22, staff: clefs[0], from: null, t: 0, dur: 0.3, oops: 0, joy: 0, land: 0, flip: false, glide: false, sit: false };
  return {
    clefs, cat, place: mode.place, phase: 'notes', stage: 0, tunes: 0, score: 0, fish: opt.fish, meter: 0,
    // How fast: seconds between birds, steps a second, pixels a step, beats of the band to a bird.
    gap: L.gap, rate: 1 / L.gap, px: 0, per: 4, pos: 0, run: 0, speed: 0, stun: 0, lock: 0,
    // The birds: coming, going, still to come (bag), the last two, how often each has been.
    at: 0, birds: [], gone: [], bag: [], recent: [], count: 0, seen: {}, tune: null, heard: [], lesson: null,
    // What's on show: how late in the day it is, the crowd, the wires that twang, the lanes lit up.
    tod: 0, crowd: 0, bow: 0, thump: 0, shake: 0, show: null, move: null, pluck: [], trail: [], lit: [], rug: { k: 0, y: 0, tilt: 0 },
  };
}
const same = (a, b) => a.d === b.d && a.staff === b.staff;
const xOf = (b) => S.hitX + (b.at - G.pos) * G.px;
/** Seconds until it reaches Mookie. */
const left = (b) => (b.at - G.pos) / G.rate;
const next = () => G.birds.find((b) => !b.done);
/** When to start to hurry a player who hasn't answered, in seconds before the bird arrives. */
const warnAt = () => (G.phase === 'tune' ? clamp(G.tune.beat * 0.8, 0.45, 1) : max(G.gap * 0.5, 0.45));
/** The notes of a staff at this stage of the level. */
const setNow = (st) => { const l = RUN[mode.level][st]; return l[min(G.stage, l.length - 1)]; };

/* ---- The places ---- */

const arts = new Map(); // each place's scenery, once it's painted
let painting = null;    // the next one, a piece at a time
function artOf(id) {
  if (!arts.has(id)) {
    const it = paint(place(id), S.H, dpr);
    let r;
    do r = it.next(); while (!r.done);
    arts.set(id, r.value);
  }
  return arts.get(id);
}
function getReady(id) {
  for (const k of arts.keys()) if (k !== id && k !== G.place) arts.delete(k);
  if (!arts.has(id)) painting = paint(place(id), S.H, dpr);
  sound.load(band.players(id));
}
function layout() {
  const r = stage.getBoundingClientRect(), d = min(devicePixelRatio || 1, 2);
  if (!r.width || !r.height) return;
  if (r.height !== S.H || d !== dpr) { arts.clear(); painting = null; }
  dpr = d;
  cv.width = r.width * d;
  cv.height = r.height * d;
  use(cv.getContext('2d'));
  g.setTransform(d, 0, 0, d, 0, 0);
  const was = S.beat;
  lay(r.width, r.height, G.clefs, 46 + parseFloat(getComputedStyle(hud).paddingTop)); // the staff goes below the buttons
  if (G.tune && was) G.tune.px *= S.beat / was;
  G.px = G.phase === 'tune' ? G.tune.px : S.beat;
  artOf(G.place);
  placeBubble();
}

/* ---- Sections ---- */

/** Counts in new steps from here on, at the same speed over the ground. */
function count(px, from) {
  G.rate *= G.px / px;
  G.px = px;
  G.pos = from;
}
function phase(p) {
  G.phase = p;
  document.body.dataset.phase = p;
}
/** Beats of the band to a bird, for how far apart they are. */
const perOf = (gap) => (gap >= 1.5 ? 4 : gap >= 0.75 ? 2 : 1);

/** early: how many steps before the band's first beat this is. */
function startNotes(early = 0) {
  phase('notes');
  Object.assign(G, { tune: null, meter: 0, bag: [], birds: [] });
  // About three seconds of the band before the first bird, from the top of a bar or half way through.
  const lead = round(3 / G.gap * 2) / 2, from = ceil(lead) - lead;
  count(S.beat, from - early);
  G.at = ceil(lead);
  G.recent = [null, G.cat];
  G.per = perOf(G.gap);
  if (state === 'play') band.groove(G.place, G.per, from * G.per);
  hatch();
  meterNow();
}
/** Random notes, for as far as the screen shows. */
function hatch() {
  for (let i = 0; S.hitX + (G.at - G.pos) * G.px < S.W + S.sp * 2; i++) {
    const here = S.hitX + (G.at - G.pos) * G.px < S.W;
    const b = bird({ ...randomNote(), at: G.at, fly: here ? -0.18 * i : 1 });
    if (state === 'play') band.harmonise(G.at, b.d);
    G.at++;
    settle();
    keysNow();
  }
}
/* A bird wears its letter if it's the game's first, and on Easy the first two times its note comes. */
function bird(n) {
  const k = n.staff + n.d;
  G.seen[k] = (G.seen[k] || 0) + 1;
  G.count++;
  const label = !G.tune && (G.count === 1 || (mode.level === 'easy' && G.seen[k] <= 2));
  const b = { beats: 1, fly: 1, label, ...n, i: G.count, color: pick(cast.COLORS), done: false, wrong: new Set(), shake: 0, pop: 0 };
  G.birds.push(b);
  return b;
}
/** The next random note: every note comes round before any comes again, and one that was missed
    comes back soon (again()). Never the same one three times running, and the first is always
    somewhere Mookie isn't. */
function randomNote() {
  if (G.bag.length < 3) {
    const all = G.clefs.flatMap((st) => setNow(st).map((d) => ({ d, staff: st })));
    for (let i = all.length - 1; i > 0; i--) {
      const j = floor(Math.random() * (i + 1));
      [all[i], all[j]] = [all[j], all[i]];
    }
    G.bag.push(...all);
  }
  const [a, b] = G.recent;
  const dull = (n) => same(n, b) && (!a || same(n, a) || G.bag.length > 4);
  const n = G.bag.splice(max(0, G.bag.findIndex((x) => !dull(x))), 1)[0];
  G.recent = [b, n];
  return n;
}
function again(b) {
  if (G.phase === 'notes') G.bag.splice(min(G.bag.length, 2), 0, { d: b.d, staff: b.staff });
}

/** A tune that fits this section's notes, and where: one that hasn't been yet, if there is one.
    Any will do if none of those Kyle has on fits. */
function chooseTune(set) {
  const fit = (list) => list.map((s) => [s, fits(s, set)]).filter(([, p]) => p.length);
  let can = fit(SONGS_ON);
  if (!can.length) can = fit(SONGS);
  if (can.every(([s]) => G.heard.includes(s))) G.heard = can.length > 1 ? G.heard.slice(-1) : [];
  const [s, at] = pick(can.filter(([x]) => !G.heard.includes(x)));
  G.heard.push(s);
  return [s, pick(at)];
}
function startTune() {
  const main = pick(G.clefs);
  const [s, low] = chooseTune(setNow(main));
  const notes = s.notes.map(([n, beats]) => ({ d: low + n, staff: main, beats }));
  // Grand staff: the tune crosses between the two staves, a few notes at a time.
  if (G.clefs.length > 1) {
    const other = main === 'treble' ? 'bass' : 'treble', dir = main === 'treble' ? -1 : 1;
    for (let i = 0, over = false; i < notes.length; over = !over) {
      const part = notes.slice(i, i += 3 + floor(Math.random() * 3));
      const jump = [14, 7].map((k) => k * dir).find((k) => part.every((n) => setNow(other).includes(n.d + k)));
      if (over && jump) for (const n of part) { n.d += jump; n.staff = other; }
    }
  }
  const px = max(S.beat, S.sp * 3.3), beat = max(RUN[mode.level].beat, G.gap * TUNE), bar4 = 4 * s.pulse, lift = beat * s.pulse < 0.8 ? 2 : 1;
  // A beat or two of drums, then whole bars of the band till the first bird, which is out of sight.
  const lead = bar4 * max(1, ceil(((S.W - S.hitX + S.sp) / px + s.pick) / bar4 - lift / 4));
  let doh = midi(low + s.base);
  while (doh > 52) doh -= 12;
  G.tune = { song: s, px, beat, lead, doh, notes: notes.map((n) => n.d), n: notes.length, got: 0, end: 0 };
  phase('tune');
  G.birds = [];
  let at = lead - s.pick;
  for (const n of notes) {
    bird({ ...n, at });
    at += n.beats;
  }
  G.tune.end = at;
  count(px, -lift * s.pulse);
  if (state === 'play') band.backing(G.place, [...s.chords].map((c) => degree(doh, c)), lead / s.pulse, s.pulse > 1, lift);
  G.show = { text: s.name, t: 0, len: (lead - s.pick + lift) * beat * 0.92, ship: true };
  getReady(after(G.place));
  settle();
  keysNow();
  meterNow();
}
function endTune() {
  const { got, n, doh } = G.tune;
  phase('bow');
  G.tunes++;
  G.stage++;
  G.bow = G.cat.joy = BOW;
  G.show = { text: got === n ? 'Every note!' : `${got} of ${n}`, t: 0, len: 3.1 };
  count(S.beat, 0);
  band.rest();
  sound.tada(doh, got / n);
  if (G.fish < opt.fish) { G.fish++; fishNow(); }
  cast.confetti(70);
  keysNow();
}

/* ---- The lesson: three birds, one at a time. He runs up to each and waits for its letter. ---- */

const SAY = {
  line: 'Tap the bird’s letter!',
  space: 'Now one in a space!',
  bass: 'Owls sing in the bass clef!',
  same: 'Same line, same letter!',
};
const lessonBirds = () => LESSON[G.clefs.length > 1 ? 'grand' : G.clefs[0]];

function startLesson() {
  phase('lesson');
  G.per = perOf(G.gap);
  // out: the beat the game itself starts on, once the lesson's over.
  G.lesson = { n: 0, waited: 0, beats: 0, chords: 0, out: 0 };
  band.groove(G.place, G.per, 0);
  lessonBird();
}
function lessonBird() {
  const { n } = G.lesson, note = lessonBirds()[n];
  G.lesson.waited = 0;
  // It lands as far off as there's room for.
  bird({ ...note, at: G.pos + min(2.8, (S.W - S.hitX - S.sp) / G.px), fly: n ? 0 : -0.8, label: n < 2 });
  say(n === 0 ? SAY.line : n === 2 ? SAY.same : note.staff === 'bass' && G.clefs.length > 1 ? SAY.bass : SAY.space);
  keysNow();
}
/** How fast to run in the lesson, in steps a second: to a stop a little way before the next bird. */
function trot() {
  const b = next();
  if (G.lesson.out) return 1 / G.gap;
  return b ? clamp((b.at - G.pos - S.sp * 2.7 / G.px) * 3, 0, TROT) : TROT;
}
function lessonStep(dt) {
  const L = G.lesson, b = next(), pace = G.per / G.gap;
  L.beats += dt * pace;
  while (L.chords <= L.beats / G.per + 1) band.harmonise(L.chords++, lessonBirds()[min(L.n, 2)].d);
  if (L.out) { // into the game without missing a beat: before the band has lined that one up
    const early = L.out - L.beats;
    if (early < 0.15 * pace) {
      Object.assign(G, { lesson: null, count: 0, seen: {}, rate: 1 / G.gap });
      startNotes(early / G.per);
    }
    return;
  }
  if (b && b.fly >= 1) L.waited += dt;
  point(b && (L.waited > (L.n ? HINT : 0.3) || b.wrong.size) ? nameOf(b.d) : '');
}
function endLesson() {
  if (!G.lesson || G.lesson.out) return;
  store.set((v) => { v.taught = true; });
  mode.taught = true;
  G.lesson.out = ceil(G.lesson.beats + 0.7 * G.per / G.gap);
  G.birds = [];
  G.show = { text: 'Go!', t: 0, len: 1.6 };
  say('');
  point('');
  sound.full();
}
let pointed = '';
/** Mookie's paw taps a letter, to show what to do ('' for none). */
function point(letter) {
  if (letter === pointed) return;
  pointed = letter;
  if (letter) keys.querySelector(`[data-k=${letter}]`).append(paw);
  else paw.remove();
}
function say(text) {
  bubble.hidden = !text;
  if (!text) return;
  bubble.textContent = text;
  bubble.style.animation = 'none';
  void bubble.offsetWidth;
  bubble.style.animation = '';
  placeBubble();
}
/** The speech bubble sits over his head, all of it on the screen, and clear of him on the highest
    line he waits on. */
function placeBubble() {
  if (bubble.hidden) return;
  const y = yOf(G.clefs[0] === 'treble' ? 34 : 24, G.clefs[0]) - S.size * 2.45;
  const x = clamp(S.catX - 60, 12, max(12, S.W - bubble.offsetWidth - 12));
  bubble.style.left = `${x}px`;
  bubble.style.bottom = `${S.H - y + 10}px`;
  bubble.style.setProperty('--tail', `${S.catX + S.size * 0.3 - x}px`);
}

/* ---- Answers ---- */

/** A bird on the line or space he'll be on already needs no letter of its own. */
function settle() {
  for (let i; (i = G.birds.findIndex((b) => !b.done)) >= 0;) {
    const b = G.birds[i];
    if (!same(b, i ? G.birds[i - 1] : G.cat)) return;
    b.done = b.auto = true;
    b.pop = 1;
  }
}
/** Off to the next bird, as soon as its letter's known. */
function follow() {
  const b = G.birds[0], c = G.cat;
  if (!b?.done || same(b, c)) return;
  const from = cast.catY(c), far = abs(yOf(b.d, b.staff) - from) / S.sp;
  c.glide = !onLine(c.d, c.staff) && !onLine(b.d, b.staff) && G.rug.k > 0.8;
  Object.assign(c, { from, d: b.d, staff: b.staff, t: 0, dur: clamp(left(b), 0.1, c.glide ? 0.5 : 0.42) });
  c.flip = !c.glide && far > 1.9 && c.dur > 0.3 && !calm.matches;
  if (state === 'play') sound.jump(min(1, far / 4));
}
function answer(letter) {
  if (state !== 'play' || G.lock > 0 || G.stun > 0 || !letters().includes(letter)) return;
  const b = next();
  if (!b || xOf(b) > S.W + S.sp * 0.4) return;
  if (nameOf(b.d) === letter) {
    b.done = true;
    b.pop = 1;
    sound.chirp(b.staff);
    flash(letter, 'right');
    settle();
    follow();
  } else {
    G.lock = G.phase === 'tune' ? 0.22 : 0.45;
    b.shake = 0.45;
    if (!b.wrong.size) { slip(SLIP.wrong); again(b); }
    if (G.lesson) b.label = true;
    b.wrong.add(letter);
    sound.wrong();
    flash(letter, 'wrong');
  }
  keysNow();
}
function slip(n) {
  if (G.phase !== 'notes') return;
  G.meter = max(0, G.meter - n);
  meterNow();
}

function leave(b, hit) {
  G.birds.shift();
  Object.assign(b, { hit, gone: 0.001, x: S.hitX });
  G.gone.push(b);
}
function caught(b) {
  const y = yOf(b.d, b.staff);
  leave(b, true);
  G.cat.joy = 0.4;
  cast.spray(S.hitX, y, 8, 'feather', b.color);
  cast.spray(S.hitX, y, 3, 'note', '#fff3c4');
  cast.spray(S.hitX, y, 1, 'ring', '#fff8df');
  if (G.lesson) { // just for practice
    G.lesson.n++;
    if (G.lesson.n < lessonBirds().length) lessonBird(); else endLesson();
    return;
  }
  G.score++;
  if (G.phase === 'tune') G.tune.got++;
  else if (!b.auto && state === 'play') G.gap = max(RUN[mode.level].min, G.gap * GROW);
  if (state === 'play') scoreNow(true);
  if (G.phase === 'notes' && state === 'play') {
    if (!b.wrong.size && !b.auto) G.meter++;
    if (G.meter >= RUN[mode.level].need) { // comfortable: let the ones in sight by, then the tune
      phase('clear');
      G.birds = G.birds.filter((x) => xOf(x) < S.W);
      sound.full();
    }
    meterNow();
  }
  settle();
  follow();
  keysNow();
}
function missed(b) {
  leave(b, false);
  b.label = true;
  if (G.phase === 'tune') { // a tune goes on
    G.cat.oops = 0.45;
    sound.miss(false);
  } else {
    slip(SLIP.miss);
    again(b);
    G.fish--;
    G.stun = G.cat.oops = 1.15;
    G.shake = 0.35;
    G.gap = min(RUN[mode.level].gap, G.gap * 1.12);
    sound.miss(true);
    G.pluck.push({ y: cast.catY(G.cat), amp: 1.8, t: 0 });
    fishNow();
    hurry(0);
  }
  settle();
  if (!G.stun) follow();
  keysNow();
}

/* ---- Every frame ---- */

function step(dt) {
  const c = G.cat;
  fade(dt);
  sky(dt);
  carpet(dt);
  if (G.stun > 0) { // hanging from the wire
    G.stun = max(0, G.stun - dt);
    if (!G.stun) { if (G.fish <= 0) end(); else follow(); }
    return;
  }

  const target = G.lesson ? trot() : 1 / (G.phase === 'tune' ? G.tune.beat : G.gap);
  G.rate += (target - G.rate) * min(1, dt * (G.lesson ? 12 : 5));
  const was = G.pos, dx = G.rate * dt * G.px;
  G.pos += G.rate * dt;
  G.run += dx;
  G.speed = G.rate * G.px;
  for (const b of G.gone) b.x -= dx;
  if (c.from != null && (c.t += dt) >= c.dur) {
    c.from = null;
    c.land = c.glide ? 0 : 0.22;
    if (onLine(c.d, c.staff)) G.pluck.push({ y: yOf(c.d, c.staff), amp: 1, t: 0 });
    if (state === 'play' && !c.glide) sound.land(!onLine(c.d, c.staff));
  }
  const sit = !!G.lesson && c.from == null && G.speed < S.beat * 0.12;
  if (sit !== c.sit) { c.sit = sit; c.land = 0.22; }
  G.trail.unshift([G.run, cast.catY(c) + (onLine(c.d, c.staff) ? 0 : S.size * 0.22)]);
  if (G.trail.length > 46) G.trail.pop();
  if (state === 'menu') for (const b of G.birds) if (!b.done && xOf(b) < S.W * 0.6) { b.done = true; settle(); follow(); }
  play();
  for (let b; (b = G.birds[0]) && b.at <= G.pos && !G.stun;) { if (b.done) caught(b); else missed(b); }

  if (G.lesson) lessonStep(dt);
  else if (G.phase === 'notes') hatch();
  else if (G.phase === 'clear') { if (!G.birds.length) startTune(); }
  else if (G.phase === 'tune') {
    const u = G.tune.song.pulse;
    if (floor(was / u) !== floor(G.pos / u)) G.thump = 1;
    if (!G.birds.length && G.pos >= G.tune.end - 0.05) endTune();
  } else bow(dt);
}
/** Applause, then on to the next place. */
function bow(dt) {
  const was = G.bow, to = after(G.place);
  G.bow -= dt;
  if (floor(G.bow * 2.4) !== floor(was * 2.4) && was > 1) { cast.firework(); sound.bang(); }
  if (was >= 1.3 && G.bow < 1.3 && to !== G.place) G.move = { t: 0, from: G.place, to };
  if (G.bow <= 0) {
    G.gap = min(RUN[mode.level].gap, G.gap * 1.06);
    startNotes();
  }
}
/** Everything that's wearing off. */
function fade(dt) {
  cast.stepBits(dt);
  for (const p of G.pluck) p.t += dt;
  G.pluck = G.pluck.filter((p) => p.t < 0.9);
  for (const k of ['oops', 'joy', 'land']) G.cat[k] = max(0, G.cat[k] - dt);
  G.thump = max(0, G.thump - dt * 3.5);
  G.shake = max(0, G.shake - dt);
  G.lock = max(0, G.lock - dt);
  if (G.show && (G.show.t += dt) > G.show.len) G.show = null;
  for (const b of [...G.birds, ...G.gone]) {
    if (b.fly < 1) b.fly = min(1, b.fly + dt * 2.2);
    b.shake = max(0, b.shake - dt);
    b.pop = max(0, b.pop - dt * 4);
  }
  for (const b of G.gone) b.gone += dt;
  G.gone = G.gone.filter((b) => b.gone < 1.8);
  // The lane he's in lights up.
  if (!G.lit.some((l) => same(l, G.cat))) G.lit.push({ d: G.cat.d, staff: G.cat.staff, k: 0 });
  for (const l of G.lit) l.k = clamp(l.k + (same(l, G.cat) ? 6 : -4.5) * dt, 0, 1);
  G.lit = G.lit.filter((l) => l.k > 0 || same(l, G.cat));
}
/** The day: the sun goes down as the meter fills, and a tune is at night. And from place to place. */
function sky(dt) {
  const day = { lesson: 0, notes: 0.5 * min(1, G.meter / RUN[mode.level].need), clear: 0.55, tune: 1, bow: G.bow < 1.2 ? 0 : 1 }[G.phase];
  G.tod += clamp(day - G.tod, -dt * 0.55, dt * (G.phase === 'tune' ? 0.5 : 0.12));
  const crowd = G.phase === 'tune' || (G.phase === 'bow' && G.bow > 1) ? 1 : 0;
  G.crowd += clamp(crowd - G.crowd, -dt * 1.6, dt * 0.8);
  if (G.move) { // this place sinks out of sight, and the next one comes up
    const was = G.move.t;
    G.move.t += dt;
    if (was < 1.1 && G.move.t >= 1.1) { artOf(G.move.to); G.place = G.move.to; }
    if (G.move.t > 2.5) G.move = null;
  }
  if (painting) {
    const r = painting.next();
    if (r.done) { arts.set(r.value.place.id, r.value); painting = null; }
  }
}
/** The carpet comes in under him for a space, and drops behind when he jumps off. */
function carpet(dt) {
  const c = G.cat, r = G.rug, space = !onLine(c.d, c.staff), k = c.from == null ? 0 : clamp(c.t / c.dur, 0, 1);
  const on = space && (c.from == null || c.glide || k > 0.45);
  r.k = clamp(r.k + (on ? 6.5 : -3) * dt, 0, 1);
  if (space) r.y = c.glide ? cast.catY(c) : yOf(c.d, c.staff);
  r.tilt = c.glide && c.from != null ? clamp((yOf(c.d, c.staff) - c.from) / S.sp, -2, 2) * 0.14 * sin(k * PI) : 0;
  if (r.k > 0.9 && !G.stun && Math.random() < dt * 22) cast.dust(S.catX - S.size * 1.5, r.y);
}
/** Every sound that has to be in time. */
function play() {
  if (state !== 'play') return;
  const t = sound.now(clock), b = next(), L = G.lesson;
  const hot = b && !L && xOf(b) < S.W ? 1 - clamp(left(b) / warnAt(), 0, 1) : 0;
  hurry(hot);
  if (t == null) return;
  const per = G.phase === 'tune' ? 1 / G.tune.song.pulse : G.per;
  if (L) band.keep(L.beats, G.per / G.gap, t, 0, 0); // it plays on while he waits
  else band.keep(G.pos * per, G.rate * per, t, G.phase === 'clear' ? 1 : G.meter / RUN[mode.level].need, hot);
  for (const x of G.birds) {
    if (left(x) > 0.1) break;
    if (!x.done || x.sung) continue;
    x.sung = true;
    const [dur, vol] = G.phase === 'tune' ? [max(0.35, x.beats * G.tune.beat * 0.95), 1.15] : [0.8, 1];
    sound.sing(midi(x.d), x.staff, t + left(x), dur, vol);
  }
}

function draw(t) {
  const { W, H } = S, p = place(G.place), night = smooth((G.tod - 0.55) / 0.35), m = G.move;
  let hues = skyOf(p, G.tod), sink = [0, 0, 0];
  if (m) { // changing places: one lot of scenery goes down, the nearest first, and the other comes up
    const there = G.place === m.to, to = skyOf(place(m.to), G.tod), k = smooth((m.t - 0.2) / 2);
    sink = sink.map((_, i) => (there ? 1 - smooth((m.t - 1.1 - i * 0.18) / 0.95) : smooth((m.t - (2 - i) * 0.13) / 0.8)));
    hues = skyOf(place(m.from), G.tod).map((c, i) => mix(c, to[i], k));
  }
  const run = calm.matches ? 0 : G.run;
  const v = { W, H, z: scaleFor(H), t, tod: G.tod, run, night, drift: calm.matches ? 0 : run * 0.035 + t * 3, roomy: G.clefs.length === 1 && H > 420 };
  g.save();
  if (G.shake && !calm.matches) g.translate(sin(G.shake * 70) * G.shake * 16, cos(G.shake * 57) * G.shake * 10);
  g.lineCap = 'round';
  heavens(hues, p.cloud, v);
  scenery(artOf(G.place), v, sink, [hues[3], hues[4]]);
  concert(p, v, G.crowd, clamp((H - S.end) * 0.45, 26, 62), G.thump, G.phase === 'bow');
  staff(p, night, G.run, G.lit, G.pluck, sink[1]);
  if (G.show && state !== 'menu') cast.sign(G.show, t);
  const w = { t, G, night, tune: G.phase === 'tune' || G.phase === 'bow', thump: G.thump };
  const up = state === 'play' && !G.stun ? next() : null;
  for (const b of G.birds) cast.drawBird(b, xOf(b), w, b === up ? (G.lesson ? Infinity : left(b)) : null, warnAt());
  cast.mookie(w);
  for (const b of G.gone) cast.drawBird(b, b.x, w);
  cast.drawBits();
  g.restore();
}

/* ---- The letters ---- */

/** The letters of this section's notes (in the lesson, of its birds so far), and no others. */
function letters() {
  const ds = G.lesson ? lessonBirds().slice(0, G.lesson.n + 1).map((n) => n.d) : G.phase === 'tune' ? G.tune.notes : G.clefs.flatMap(setNow);
  return [...new Set(ds.map(nameOf))].sort();
}
function keysNow() {
  const b = next(), now = letters();
  keys.style.setProperty('--n', now.length);
  for (const k of keys.children) {
    k.hidden = !now.includes(k.dataset.k);
    k.classList.toggle('out', !!b && b.wrong.has(k.dataset.k));
  }
  stage.dataset.next = b ? nameOf(b.d) : ''; // for the tests
}
let hurried = -1;
/** The letters glow, more and more, when one's needed soon: hot goes from 0 to 1. */
function hurry(hot) {
  const u = round(hot * 12) / 12;
  if (u === hurried) return;
  hurried = u;
  keys.style.setProperty('--u', u);
  keys.classList.toggle('soon', u > 0);
}
function flash(letter, cls) {
  const k = keys.querySelector(`[data-k=${letter}]`);
  k.classList.add(cls);
  setTimeout(() => k.classList.remove(cls), 260);
}

/* ---- What's along the top ---- */

function scoreNow(pop) {
  score.textContent = String(G.score);
  score.classList.remove('pop');
  if (!pop) return;
  void score.offsetWidth;
  score.classList.add('pop');
}
function meterNow() {
  const p = min(100, 100 * G.meter / RUN[mode.level].need);
  fill.style.width = `${p}%`;
  meter.setAttribute('aria-valuenow', String(round(p)));
}
function fishNow() {
  [...fish.children].forEach((f, i) => f.classList.toggle('gone', i >= G.fish));
  fish.setAttribute('aria-label', `${G.fish} fish`);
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
  hurry(0);
}
function begin(s, lesson = false) {
  cast.clearBits();
  band.rest();
  say('');
  point('');
  G = fresh();
  screen(s);
  layout();
  G.px = S.beat;
  if (lesson) startLesson(); else startNotes();
  fishNow();
  scoreNow();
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

/* A row of choices, if there's more than one. */
function choice(key, label, list, face) {
  if (list.length < 2) return null;
  return el('div', { class: `cw-seg cw-${key}`, role: 'radiogroup', 'aria-label': label }, list.map((id) => el('button', {
    type: 'button', role: 'radio', dataset: { [key]: id }, onclick: () => choose(key, id),
  }, face(id))));
}
function makeMenu() {
  const placeFace = (id) => {
    const s = pic(`<svg viewBox="0 0 32 32" fill="currentColor">${ICON[id]}</svg>`);
    return [s, el('span', { class: 'cw-hid' }, PLACE_NAMES[id])];
  };
  const go = el('button', { class: 'g-btn cw-go', type: 'button', onclick: () => start() }, 'Play');
  const row = [choice('place', 'Place', PLACES_ON, placeFace), PLAIN.length ? choice('clef', 'Clef', CLEFS_ON, (id) => CLEFS[id]) : null];
  return el('div', { class: 'cw-menu' },
    el('h1', {}, 'Cat on ', el('span', {}, 'a Wire')),
    row.some(Boolean) ? el('div', { class: 'cw-row' }, row) : null,
    choice('level', 'Level', LEVELS_ON, (id) => LEVELS[id].name),
    go,
    el('p', { class: 'cw-best' }));
}
function choose(key, id) {
  if (key === 'clef' && LEVELS[mode.level].grand) mode.level = PLAIN.at(-1);
  mode[key] = id;
  saveMode();
  if (key === 'place') sound.load(band.players(id));
  toMenu();
}
function menuNow() {
  const both = !!LEVELS[mode.level].grand, best = store.get().best[boardId()];
  for (const b of menu.querySelectorAll('[role=radio]')) {
    const [[key, id]] = Object.entries(b.dataset);
    b.setAttribute('aria-checked', String(mode[key] === id || (key === 'clef' && both)));
  }
  const p = menu.querySelector('.cw-best');
  p.textContent = best ? `👑 ${best}` : '';
  if (best) p.setAttribute('aria-label', `Best: ${best}`); else p.removeAttribute('aria-label');
}
function leaderboard() {
  const list = LEVELS_ON.map((id) => ({ id: `cat-on-a-wire-${boardId(id)}`, name: LEVELS[id].name }));
  board.overlay(CLEFS_ON.length > 1 && PLAIN.length ? `${CLEFS[mode.clef]} clef` : 'Cat on a Wire', list, LEVELS_ON.indexOf(mode.level));
}

function pause() {
  if (state !== 'play') return;
  screen('paused');
  const on = el('button', { class: 'g-btn', type: 'button', style: '--c: var(--green)', onclick: resume }, el('span', { class: 'g-emoji', 'aria-hidden': 'true' }, '▶'), 'Keep going');
  const quit = el('button', { class: 'g-btn', type: 'button', style: '--c: var(--purple)', onclick: toMenu }, 'Menu');
  app.append(el('div', { class: 'g-overlay' }, el('div', { class: 'g-panel cw-paused', role: 'dialog', 'aria-label': 'Paused' },
    el('h2', {}, 'Paused'), el('div', { class: 'g-end-buttons' }, on, quit))));
  on.focus({ preventScroll: true });
}
function resume() {
  wake();
  screen('play');
}
function end() {
  const id = boardId(), n = G.score;
  const record = n > (store.get().best[id] || 0);
  if (record) store.set((v) => { v.best[id] = n; });
  band.rest();
  sound.over();
  screen('end');
  const panel = endPanel(app, [
    el('div', { class: 'g-final' }, pic(ICON.bird, 'cw-final-bird'), el('span', { class: 'g-final-n' }, String(n)),
      record ? el('span', { class: 'g-final-best', role: 'img', 'aria-label': 'New best' }, '👑') : null),
    G.tunes ? el('p', { class: 'cw-tunes' }, `${G.tunes} ${G.tunes === 1 ? 'tune' : 'tunes'}`) : null,
  ], [['🔁', 'Again', 'var(--green)', () => start()], ['🐱', 'Menu', 'var(--purple)', toMenu]]);
  if (n > 0 && opt.board && !opt.try) {
    const host = el('div', { class: 'g-end-board' });
    panel.querySelector('.g-end-buttons').before(host);
    board.finish(host, `cat-on-a-wire-${id}`, n);
  }
}

addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const l = e.key.toUpperCase();
  if (/^[A-G]$/.test(l)) answer(l);
  else if (e.key === 'Escape') { if (state === 'paused') resume(); else pause(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

toMenu();
new ResizeObserver(layout).observe(stage);
// This place's band first, then the next one's, so it's there when he gets to it.
sound.load(band.players(mode.place)).then(() => sound.load(band.players(after(mode.place))));

let was = 0;
function frame(ms) {
  const dt = min(0.05, (ms - was) / 1000 || 0);
  was = ms;
  if (state === 'play' && document.getElementById('mwm-update')) pause(); // the new version pop-up (update.js) is over the game
  if (state === 'play' || state === 'menu') {
    clock += dt;
    step(dt);
  }
  if (state === 'play') sound.ambience(G.place, smooth((G.tod - 0.55) / 0.35));
  else if (state !== 'paused') sound.ambience('', 0);
  draw(clock);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
