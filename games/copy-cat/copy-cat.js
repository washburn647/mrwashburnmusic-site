/* Copy Cat: Mookie plays a pattern on his keyboard, and the player copies it on theirs. Then
   he plays it again with one more note, and again, for as long as they can remember it.
   - Keyboards (keyboards.js): Easy, a toy piano with 5 keys (and, to begin with, the player's key
     glows as Mookie plays each note); Medium, a keyboard with 8; Hard, a grand piano with 13, black keys too.
   - Marathon: random notes on that keyboard. Three fish (to begin with): a wrong note costs one, and Mookie
     plays the same pattern again. The score is the longest pattern copied; the best stays on
     this device, and a good one can go on the keyboard's leaderboard (board.js).
   - Real Songs (songs.js): a song a phrase at a time, each phrase growing a note at a time, in
     the song's own rhythm; a wrong note just tries again. Stars for few misses, kept on this device.
   - Drums (drums.js): Mookie plays a rhythm on his drum (Easy and Medium; two drums on Hard), a
     beat longer each time, and the player plays it back. Fish, a best and leaderboards as in
     Marathon; the rhythm can show, its beats lighting up as they're played.
   Kyle's options (options.js) say which keyboards, ways to play, songs and drums there are, how
   many fish, how fast Mookie plays, which keyboards light up the player's keys, which drums show
   the rhythm, and whether there are leaderboards.
   Nothing about the player is kept or sent, except the initials and icon they give a leaderboard. */

import { rigMookie } from '/musician-maker/rig.js';
import { el, keep, wait, wake, now, instrument, note, fx, confetti, soundButton, stars as starRow, endPanel as panelOver, options, countPlay } from '../common.js';
import { SPEEDS, onIds } from '../options.js';
import * as board from '../board.js';
import { beats } from '../memory/symbols.js';
import { KEYBOARDS, keys, instrument as drawInstrument, keyPoint, layout, WHITE_KEYS, BLACK_KEYS, colorOf } from './keyboards.js';
import { songsFor } from './songs.js';
import { DRUM_LEVELS, DRUM_BEAT, SCALE, grow, hits, judge, drumLook, drumPic, pads } from './drums.js';

const NS = 'http://www.w3.org/2000/svg';
const BEAT = 520;          // ms a beat, in Real Songs, at Mookie's normal speed
const REST = { l: 34, r: -34 };
const app = document.getElementById('app');
const bar = document.getElementById('bar');
const store = keep('copy-cat', { kb: 'easy', best: { easy: 0, medium: 0, hard: 0 }, drums: { easy: 0, medium: 0, hard: 0 }, stars: {} });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let game = null;           // the game being played

const opt = await options('copy-cat');
const SPEED = SPEEDS[opt.speed] || 1;
/* The songs on for a keyboard, and the keyboards on, each with something to play. */
const songsOn = (kb) => (opt.modes.songs ? songsFor(kb).filter((s) => opt.songs[s.id]) : []);
const kbsOn = Object.values(KEYBOARDS).filter((k) => opt.keyboards[k.id]);
const KBS = kbsOn.filter((k) => opt.modes.marathon || songsOn(k).length).length
  ? kbsOn.filter((k) => opt.modes.marathon || songsOn(k).length) : kbsOn;
/* The drums on; with nothing on the keyboards to play, the drums are the start. */
const DRUMS = opt.modes.drums ? onIds(opt.drums).map((id) => DRUM_LEVELS[id]) : [];
const KEYS = opt.modes.marathon || KBS.some((k) => songsOn(k).length);

bar.append(soundButton());

/* ---- Mookie on his stage ---- */

function svgEl(markup) {
  const s = document.createElementNS(NS, 'svg');
  s.innerHTML = markup; // fixed markup
  return s.firstElementChild;
}

/* What Mookie plays, for his stage: what's drawn ({ front, back }), where his paw comes down for
   the nth hit on key or drum i ({ x, y, left }), its colour, how high his other paw waits, and
   whether his paw bounces back up after a hit (drums.js's drumLook() is the drums'). */
const kbLook = (kb) => ({
  draw: () => drawInstrument(kb),
  point: (i) => { const p = keyPoint(kb, i); return { ...p, left: p.x <= 100 }; },
  color: (i) => colorOf(kb.notes[i]),
  lift: 30,
  bounce: false,
});

/** A stage with Mookie behind his instrument (a look): { el, cat, play(i, ms, n), float(i) }. */
function stage(look, cls = '') {
  const box = el('div', { class: `cc-stage ${cls}` }, el('div', { class: 'cc-spot' }));
  const cat = rigMookie();
  cat.el.classList.add('cc-cat');
  box.append(cat.el);
  const floats = el('div', { class: 'cc-floats', 'aria-hidden': 'true' });
  box.append(floats);
  const root = cat.svg.querySelector('.r-root');
  const dress = (k) => {
    for (const n of cat.svg.querySelectorAll('.cc-inst, .cc-inst-back')) n.remove();
    const { front, back } = k.draw();
    root.insertBefore(svgEl(front), root.querySelector('.r-arm-l'));
    if (back) root.prepend(svgEl(back));
  };
  dress(look);
  cat.pose(REST);
  const s = {
    el: box,
    cat,
    look,
    dress(k) { s.look = k; dress(k); },
    /** Mookie's paw comes down on key or drum i, his nth hit (and lifts after ms). */
    play(i, ms = 300, n = 0) {
      // Which key or drum, for anyone watching the page (the tests do).
      box.dataset.played = String(i);
      box.dataset.n = String(Number(box.dataset.n || 0) + 1);
      const p = s.look.point(i, n);
      const { left } = p;
      const a = (Math.asin(clamp(((left ? 77 : 123) - p.x) / 54, -1, 1)) * 180) / Math.PI;
      const up = s.look.lift;
      cat.pose(left ? { l: a, r: -up } : { r: a, l: up });
      if (s.look.bounce) setTimeout(() => cat.pose(left ? { l: up } : { r: -up }), Math.min(120, ms / 2));
      cat.look((p.x - 100) / 60, 1);
      cat.svg.dataset.mouth = 'open';
      const key = cat.svg.querySelector(`.cc-mk[data-i="${i}"]`);
      key?.classList.remove('press');
      void key?.getBBox();
      key?.classList.add('press');
      setTimeout(() => { key?.classList.remove('press'); }, Math.min(ms, 320));
      s.float(i);
    },
    rest() {
      cat.pose(REST);
      cat.svg.dataset.mouth = 'w';
    },
    /** A note floating up from key or drum i. */
    float(i) {
      const m = cat.svg.getScreenCTM();
      if (!m) return;
      const p = s.look.point(i, 0);
      const at = new DOMPoint(p.x, p.y - 12).matrixTransform(m);
      const r = box.getBoundingClientRect();
      const n = el('span', { class: 'cc-note' }, i % 3 === 1 ? '♫' : '♪');
      n.style.left = `${at.x - r.left}px`;
      n.style.top = `${at.y - r.top}px`;
      n.style.color = s.look.color(i);
      n.style.setProperty('--dx', `${(Math.random() - 0.5) * 40}px`);
      floats.append(n);
      setTimeout(() => n.remove(), 1300);
    },
    /** "Your turn": a wave toward the player, and he watches their keys. */
    wave() {
      cat.look(0, 1);
      cat.pose({ r: -140, l: REST.l });
      setTimeout(() => cat.pose({ r: -105 }), 180);
      setTimeout(() => cat.pose({ r: -140 }), 360);
      setTimeout(() => cat.pose(REST), 560);
    },
  };
  return s;
}

/* ---- Screens ---- */

function show(...kids) {
  app.replaceChildren(...kids);
  scrollTo(0, 0);
}

const kbNow = () => KBS.find((k) => k.id === store.get().kb) || KBS[0];

/** The start: Mookie, the three keyboards, and the ways to play. */
function pick() {
  if (!KEYS && DRUMS.length) { drums(); return; }
  game = null;
  bar.hidden = false;
  document.body.dataset.screen = 'pick';
  let kb = kbNow();
  const st = stage(kbLook(kb), 'small');
  if (opt.board) st.el.append(el('button', { class: 'g-round cc-trophy', type: 'button', 'aria-label': 'Leaderboard', onclick: () => leaderboard(kb) }, '🏆'));
  const cards = KBS.map((k) => {
    const svg = svgEl(`<svg viewBox="18 160 164 64" aria-hidden="true">${drawInstrument(k).front}</svg>`);
    const best = store.get().best[k.id] || 0;
    return el('button', { class: `g-card cc-board look-${k.look}`, type: 'button', role: 'radio', dataset: { kb: k.id },
      'aria-checked': String(k === kb), onclick: () => choose(k) },
    svg, el('span', { class: 'cc-board-name' }, k.name),
    el('span', { class: 'cc-board-best', 'aria-label': `Best ${best}` }, best ? `⭐ ${best}` : ''));
  });
  const songsBtn = opt.modes.songs ? el('button', { class: 'g-btn cc-go', type: 'button', style: '--c: var(--teal)', hidden: !songsOn(kb).length, onclick: () => songs(kb) },
    el('span', { class: 'g-emoji', 'aria-hidden': 'true' }, '🎵'), 'Songs') : null;
  function choose(k) {
    wake();
    kb = k;
    store.set((v) => { v.kb = k.id; });
    for (const c of cards) c.setAttribute('aria-checked', String(c.dataset.kb === k.id));
    if (songsBtn) songsBtn.hidden = !songsOn(k).length;
    st.dress(kbLook(k));
    // A hello on the new keyboard.
    instrument(k.sound, { lo: k.notes[0], hi: k.notes.at(-1) }).then((inst) => {
      const pts = [0, Math.floor(k.notes.length / 2), k.notes.length - 1];
      pts.forEach((i, n) => setTimeout(() => { if (!st.el.isConnected) return; st.play(i, 200); note(inst, k.notes[i], { dur: 0.5, vol: 0.22 }); }, n * 190));
      setTimeout(() => st.rest(), 700);
    });
  }
  show(el('div', { class: 'cc-pick' },
    st.el,
    el('div', { class: 'cc-boards', role: 'radiogroup', 'aria-label': 'Keyboard', style: `--n: ${cards.length}` }, cards),
    el('div', { class: 'cc-modes' },
      opt.modes.marathon ? el('button', { class: 'g-btn cc-go', type: 'button', style: '--c: var(--purple)', onclick: () => start(kb, 'marathon') },
        el('span', { class: 'g-emoji', 'aria-hidden': 'true' }, '🏃'), 'Marathon') : null,
      songsBtn,
      DRUMS.length ? el('button', { class: 'g-btn cc-go', type: 'button', style: '--c: var(--orange)', onclick: drums },
        el('span', { class: 'g-emoji', 'aria-hidden': 'true' }, '🥁'), 'Drums') : null)));
}

/** The leaderboard for a keyboard, over the start. */
const leaderboard = (kb) => board.overlay(kb.name, [{ id: `copy-cat-${kb.id}` }]);

/** The drums: a card for each level (and its best), and their leaderboards. */
function drums() {
  wake();
  game = null;
  bar.hidden = false;
  document.body.dataset.screen = 'drums';
  const best = store.get().drums;
  show(el('div', { class: 'cc-songs cc-drum-pick' },
    el('div', { class: 'cc-songs-top' },
      KEYS ? el('button', { class: 'g-round', type: 'button', 'aria-label': 'Back', onclick: pick }, '←') : null,
      el('h2', {}, 'Drums'),
      el('span', { class: 'grow' }),
      opt.board ? el('button', { class: 'g-round cc-trophy-drums', type: 'button', 'aria-label': 'Leaderboard',
        onclick: () => board.overlay('Drums', DRUMS.map((L) => ({ id: `copy-cat-drums-${L.id}`, name: L.name }))) }, '🏆') : null),
    el('ul', { class: 'cc-drum-list', style: `--n: ${DRUMS.length}` }, DRUMS.map((L) => el('li', {},
      el('button', { class: 'g-card cc-drum', type: 'button', dataset: { level: L.id }, onclick: () => startDrums(L) },
        svgEl(drumPic(L)),
        el('span', { class: 'cc-board-name' }, L.name),
        el('span', { class: 'cc-board-best', 'aria-label': `Best ${best[L.id] || 0}` }, best[L.id] ? `⭐ ${best[L.id]}` : '')))))));
}

/** The songs for a keyboard. */
function songs(kb) {
  wake();
  document.body.dataset.screen = 'songs';
  const stars = store.get().stars;
  show(el('div', { class: 'cc-songs' },
    el('div', { class: 'cc-songs-top' },
      el('button', { class: 'g-round', type: 'button', 'aria-label': 'Back', onclick: pick }, '←'),
      el('h2', {}, kb.name)),
    el('ul', { class: 'cc-song-list' }, songsOn(kb).map((s) => el('li', {},
      el('button', { class: 'g-card cc-song', type: 'button', onclick: () => start(kb, 'song', s) },
        el('span', { class: 'cc-song-pic', 'aria-hidden': 'true' }, s.pic),
        el('span', { class: 'cc-song-name' }, s.name),
        starRow(stars[s.id] || 0)))))));
}

/* ---- Playing ---- */

/* The top of the game: Stop, the count (or the song), and the fish (or the song's phrases). */
function hud(g) {
  const { song } = g;
  const count = el('span', { class: 'cc-count', 'aria-live': 'polite' }, '0');
  const lives = el('span', { class: 'cc-lives', 'aria-label': `${opt.fish} fish` }, Array.from({ length: opt.fish }, () => el('i', {}, '🐟')));
  const dots = song ? el('span', { class: 'cc-dots', 'aria-hidden': 'true' }, song.phrases.map(() => el('i'))) : null;
  g.ui = { count, lives, dots };
  return el('div', { class: 'cc-hud' },
    el('button', { class: 'g-round cc-quit', type: 'button', 'aria-label': 'Stop', onclick: () => quit(g) }, '✕'),
    song ? el('span', { class: 'cc-song-title' }, el('span', { 'aria-hidden': 'true' }, song.pic), song.name) : count,
    el('span', { class: 'grow' }),
    song ? dots : lives,
    soundButton());
}

async function start(kb, mode, song = null) {
  wake();
  countPlay();
  bar.hidden = true;
  document.body.dataset.screen = 'play';
  const g = { kb, mode, song, over: false, score: 0, lives: opt.fish, misses: 0, turn: 'wait', pos: 0, expect: [], done: null };
  game = g;
  g.st = stage(kbLook(kb));
  g.pad = keys(kb, (i) => press(g, i));
  g.pad.el.classList.add('wait');
  show(el('div', { class: `cc-play look-${kb.look}` }, hud(g), g.st.el, g.pad.el));
  g.inst = await instrument(kb.sound, { lo: kb.notes[0], hi: kb.notes.at(-1) });
  await wait(500);
  if (g.over) return;
  if (mode === 'marathon') await marathon(g);
  else await songRun(g);
}

function quit(g) {
  g.over = true;
  g.done?.('quit');
  for (const stop of g.sounds || []) stop?.();
  if (g.mode === 'drums') drums();
  else pick();
}

/* Mookie plays seq ([{ i, ms }]). */
async function mookiePlays(g, seq, mood = 'idle') {
  g.turn = 'wait';
  g.pad.el.classList.add('wait');
  g.pad.el.classList.remove('go');
  g.st.cat.mood(mood);
  g.st.rest();
  await wait(450);
  for (const [k, s] of seq.entries()) {
    if (g.over) return;
    g.st.play(s.i, s.ms);
    g.st.cat.beat(k % 2 === 0, s.ms / 1000, 0);
    note(g.inst, g.kb.notes[s.i], { dur: Math.max(0.25, (s.ms / 1000) * 0.9), vol: 0.32 });
    if (opt.glow[g.kb.id]) g.pad.hint(s.i, Math.min(s.ms * 0.85, 420));
    await wait(s.ms);
  }
  g.st.rest();
  await wait(150);
}

/* The player copies seq: 'ok', 'miss' or 'quit'. */
function yourTurn(g, seq) {
  if (g.over) return Promise.resolve('quit');
  return new Promise((done) => {
    g.expect = seq;
    g.pos = 0;
    g.done = (r) => { g.done = null; g.turn = 'wait'; g.pad.el.classList.remove('go'); g.pad.el.classList.add('wait'); done(r); };
    g.turn = 'player';
    g.pad.el.classList.remove('wait');
    g.pad.el.classList.add('go');
    g.st.wave();
  });
}

function press(g, i) {
  if (g !== game || g.turn !== 'player') return;
  note(g.inst, g.kb.notes[i], { dur: 0.7, vol: 0.32 });
  g.pad.press(i);
  const want = g.expect[g.pos]?.i;
  // Mookie watches the key.
  g.st.cat.look((layout(g.kb.notes)[i].mid - 0.5) * 2, 1);
  if (i !== want) {
    g.pad.show(want);
    fx('oops');
    g.done?.('miss');
    return;
  }
  g.pos++;
  g.st.cat.beat(g.pos % 2 === 1, 0.4, 0);
  if (g.pos >= g.expect.length) g.done?.('ok');
}

/* A miss: Mookie is shocked, then dizzy, then ready again. */
async function oops(g) {
  g.st.cat.mood('shock');
  await wait(320);
  g.st.cat.mood('dizzy');
  await wait(900);
  if (!g.over) g.st.cat.mood('idle');
}

/* A pattern copied: a hop and a sparkle, and a big cheer every 5. */
async function yay(g, n) {
  const big = n % 5 === 0;
  g.st.cat.mood(big ? 'star' : 'happy');
  g.st.cat.hop(big ? 1.3 : 0.8);
  fx(big ? 'tada' : 'good');
  if (big) confetti(50);
  g.ui.count.textContent = String(n);
  g.ui.count.classList.remove('pop');
  void g.ui.count.offsetWidth;
  g.ui.count.classList.add('pop');
  await wait(big ? 1100 : 700);
  if (!g.over) g.st.cat.mood('idle');
}

function nextKey(seq, n) {
  for (;;) {
    const i = Math.floor(Math.random() * n);
    const [a, b] = seq.slice(-2);
    if (!(a && b && a.i === i && b.i === i)) return i;
  }
}

async function marathon(g) {
  const seq = [];
  while (!g.over) {
    seq.push({ i: nextKey(seq, g.kb.notes.length) });
    const ms = Math.round(Math.max(300, 640 - 16 * (seq.length - 1)) * SPEED);
    for (const s of seq) s.ms = ms;
    for (;;) {
      await mookiePlays(g, seq);
      const r = await yourTurn(g, seq);
      if (r === 'quit' || g.over) return;
      if (r === 'ok') break;
      if (await fishGone(g)) { if (!g.over) endMarathon(g); return; }
    }
    g.score = seq.length;
    await yay(g, g.score);
  }
}

/* A miss in Marathon or on the drums: a fish gone, and Mookie's oops. True when the game's over. */
async function fishGone(g) {
  g.lives--;
  g.ui.lives.children[g.lives]?.classList.add('gone');
  g.ui.lives.setAttribute('aria-label', `${g.lives} fish`);
  await oops(g);
  return g.over || g.lives <= 0;
}

async function songRun(g) {
  const phrases = g.song.phrases.map((p) => p.map(([m, b]) => ({ i: g.kb.notes.indexOf(m), ms: b * BEAT * SPEED })));
  for (const [k, ph] of phrases.entries()) {
    g.ui.dots.children[k]?.classList.add('now');
    for (let n = 1; n <= ph.length; n++) {
      const seq = ph.slice(0, n);
      for (;;) {
        await mookiePlays(g, seq);
        const r = await yourTurn(g, seq);
        if (r === 'quit' || g.over) return;
        if (r === 'ok') break;
        g.misses++;
        await oops(g);
        if (g.over) return;
      }
      g.score++;
      g.st.cat.mood('happy');
      fx(n === ph.length ? 'good' : 'match');
      await wait(n === ph.length ? 650 : 380);
      if (g.over) return;
      g.st.cat.mood('idle');
    }
    g.ui.dots.children[k]?.classList.replace('now', 'done');
  }
  // The whole song, and Mookie dances.
  confetti(40);
  await mookiePlays(g, phrases.flat(), 'dance');
  if (g.over) return;
  g.st.cat.mood('star');
  fx('tada');
  endSong(g);
}

/* ---- Drums ---- */

async function startDrums(L) {
  wake();
  countPlay();
  bar.hidden = true;
  document.body.dataset.screen = 'play';
  const g = { drums: L, mode: 'drums', over: false, score: 0, lives: opt.fish, turn: 'wait', want: [], taps: [], sounds: [], done: null };
  game = g;
  g.beat = Math.round(DRUM_BEAT * SPEED);
  g.st = stage(drumLook(L));
  g.st.el.dataset.beat = String(g.beat);
  g.pad = pads(L, (i, e) => drumHit(g, i, e));
  g.pad.el.classList.add('wait');
  g.strip = opt.rhythm[L.id] ? el('div', { class: `cc-rhythm${L.sounds.length > 1 ? ' two' : ''}`, 'aria-hidden': 'true' }) : null;
  show(el('div', { class: 'cc-play look-drums' }, hud(g), g.st.el, g.strip, g.pad.el));
  g.inst = await Promise.all(L.sounds.map((s) => instrument(s)));
  await wait(500);
  if (g.over) return;
  let pattern = [];
  while (!g.over) {
    pattern = grow(pattern, L.id);
    const want = hits(pattern);
    if (g.strip) g.strip.innerHTML = beats(pattern.map((x) => x.b), want.map((h) => h.drum)); // fixed markup
    for (;;) {
      await drumsPlay(g, pattern, want);
      const r = await drumTurn(g, want);
      if (r === 'quit' || g.over) return;
      if (r === 'ok') break;
      if (await fishGone(g)) { if (!g.over) endRun(g, 'drums', L.id, `copy-cat-drums-${L.id}`); return; }
    }
    g.score++;
    await yay(g, g.score);
  }
}

/* The rhythm's beats lit up to beat k (or none, for -1). */
function lightBeats(g, k) {
  if (!g.strip) return;
  [...g.strip.querySelectorAll('.beat')].forEach((b, j) => b.classList.toggle('on', j <= k));
}

/* Mookie plays the rhythm: the sound set to the audio clock, his paws and the lights in time with it. */
async function drumsPlay(g, pattern, want) {
  g.turn = 'wait';
  g.pad.el.classList.add('wait');
  g.pad.el.classList.remove('go');
  g.st.cat.mood('idle');
  g.st.rest();
  lightBeats(g, -1);
  await wait(400);
  if (g.over) return;
  g.st.cat.pose({ l: 62, r: -62 });
  await wait(300);
  if (g.over) return;
  const t0 = now() + 0.05;
  const s = g.beat / 1000;
  g.sounds = want.map((h) => note(g.inst[h.drum], 0, { t: t0 + h.at * s, vol: 0.7 }));
  const start = performance.now() + 50;
  const at = (beatsIn) => wait(Math.max(0, start + beatsIn * g.beat - performance.now()));
  let n = 0;
  for (const [k, x] of pattern.entries()) {
    await at(k);
    if (g.over) return;
    lightBeats(g, k);
    g.st.cat.beat(k % 2 === 0, s, 0);
    for (const [j, d] of x.d.entries()) {
      if (j) await at(k + 0.5);
      if (g.over) return;
      g.st.el.dataset.at = String(k + j / 2);
      g.st.play(d, g.beat / 2, n++);
    }
  }
  await at(pattern.length);
  g.sounds = [];
  if (g.over) return;
  g.st.rest();
  await wait(150);
}

/* The player plays it back: 'ok', 'miss' or 'quit'. */
function drumTurn(g, want) {
  if (g.over) return Promise.resolve('quit');
  return new Promise((done) => {
    g.want = want;
    g.taps = [];
    g.done = (r) => {
      clearTimeout(g.late);
      g.done = null;
      g.turn = 'wait';
      g.pad.el.classList.remove('go');
      g.pad.el.classList.add('wait');
      done(r);
    };
    g.turn = 'player';
    lightBeats(g, -1);
    g.pad.el.classList.remove('wait');
    g.pad.el.classList.add('go');
    g.st.wave();
  });
}

/* A hit on drum i: the wrong drum is a miss at once; the last hit has the whole rhythm judged.
   Too long without the next hit is a miss too. */
function drumHit(g, i, e) {
  if (g !== game || g.turn !== 'player') return;
  const t = e?.timeStamp || performance.now();
  note(g.inst[i], 0, { vol: 0.7 });
  g.pad.press(i);
  g.st.cat.look(g.pad.pads.length > 1 ? (i ? 0.7 : -0.7) : 0, 1);
  const k = g.taps.length;
  const want = g.want[k];
  const miss = () => { fx('oops'); g.done?.('miss'); };
  if (want.drum !== i) {
    g.pad.show(want.drum);
    miss();
    return;
  }
  g.taps.push(t);
  if (g.strip) lightBeats(g, Math.floor(want.at));
  g.st.cat.beat(k % 2 === 0, 0.3, 0);
  clearTimeout(g.late);
  if (g.taps.length === g.want.length) {
    if (judge(g.want, g.taps, g.beat)) g.done?.('ok');
    else miss();
    return;
  }
  const gap = g.want[k + 1].at - want.at;
  g.late = setTimeout(() => { if (g.turn === 'player') miss(); }, (gap * SCALE[1] + 1) * g.beat);
}

/* ---- The end ---- */

function endPanel(g, ...kids) {
  g.over = true;
  const again = () => (g.mode === 'marathon' ? start(g.kb, 'marathon') : g.mode === 'drums' ? startDrums(g.drums) : start(g.kb, 'song', g.song));
  return panelOver(app, kids, [
    ['🔁', 'Again', 'var(--green)', again],
    g.mode === 'song' ? ['🎵', 'Songs', 'var(--purple)', () => songs(g.kb)]
      : g.mode === 'drums' ? ['🥁', 'Drums', 'var(--purple)', drums] : ['🎹', 'Menu', 'var(--purple)', pick],
  ]);
}

/* The end of Marathon or the drums: the score, a crown for a new best (kept on this device), and
   the leaderboard. */
function endRun(g, key, id, boardId) {
  const before = store.get()[key][id] || 0;
  const best = g.score > before;
  if (best) store.set((v) => { v[key][id] = g.score; });
  g.st.cat.mood(best ? 'star' : 'sad');
  fx(best ? 'tada' : 'sad');
  if (best && g.score > 0) confetti(70);
  const panel = endPanel(g,
    el('div', { class: 'g-final' },
      el('span', { class: 'g-final-n' }, String(g.score)),
      best && g.score > 0 ? el('span', { class: 'g-final-best', 'aria-label': 'New best' }, '👑') : null));
  if (g.score > 0 && opt.board && !opt.try) {
    const spot = el('div', { class: 'g-end-board' });
    panel.insertBefore(spot, panel.querySelector('.g-end-buttons'));
    board.finish(spot, boardId, g.score);
  }
}
const endMarathon = (g) => endRun(g, 'best', g.kb.id, `copy-cat-${g.kb.id}`);

function endSong(g) {
  const stars = g.misses === 0 ? 3 : g.misses <= 2 ? 2 : 1;
  store.set((v) => { v.stars[g.song.id] = Math.max(v.stars[g.song.id] || 0, stars); });
  confetti(60);
  endPanel(g,
    el('div', { class: 'g-final' }, el('span', { class: 'cc-final-pic', 'aria-hidden': 'true' }, g.song.pic)),
    el('p', { class: 'cc-final-name' }, g.song.name),
    starRow(stars, true));
}

/* ---- The computer's keyboard plays too ---- */

/* The drums: the space bar (or F and J), or on two, F and J (or the arrows) for low and high. */
const LOW_KEYS = ['f', 'd', 's', 'arrowleft'];
const HIGH_KEYS = ['j', 'k', 'l', 'arrowright'];

addEventListener('keydown', (e) => {
  if (!game || game.over || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (game.mode === 'drums') {
    const two = game.pad.pads.length > 1;
    const i = LOW_KEYS.includes(k) || (!two && (k === ' ' || HIGH_KEYS.includes(k))) ? 0 : two && HIGH_KEYS.includes(k) ? 1 : -1;
    if (i < 0) return;
    e.preventDefault();
    drumHit(game, i, e);
    return;
  }
  const notes = game.kb.notes;
  const whites = notes.filter((m) => !Object.hasOwn(BLACK_KEYS, m));
  let midi = null;
  const w = WHITE_KEYS.indexOf(k);
  if (w >= 0 && w < whites.length) midi = whites[w];
  for (const [m, key] of Object.entries(BLACK_KEYS)) if (key === k && notes.includes(Number(m))) midi = Number(m);
  if (midi == null) return;
  e.preventDefault();
  press(game, notes.indexOf(midi));
});

pick();
