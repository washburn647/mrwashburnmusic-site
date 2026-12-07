/* Copy Cat: Mookie plays a pattern on his keyboard, and the player copies it on theirs. Then
   he plays it again with one more note, and again, for as long as they can remember it.
   - Keyboards (keyboards.js): Easy, a toy piano with 5 keys (and, to begin with, the player's key
     glows as Mookie plays each note); Medium, a keyboard with 8; Hard, a grand piano with 13, black keys too.
   - Marathon: random notes on that keyboard. Three fish (to begin with): a wrong note costs one, and Mookie
     plays the same pattern again. The score is the longest pattern copied; the best stays on
     this device, and a good one can go on the keyboard's leaderboard (board.js).
   - Real Songs (songs.js): a song a phrase at a time, each phrase growing a note at a time, in
     the song's own rhythm; a wrong note just tries again. Stars for few misses, kept on this device.
   Kyle's options (options.js) say which keyboards, ways to play and songs there are, how many
   fish, how fast Mookie plays, which keyboards light up the player's keys, and whether there
   are leaderboards.
   Nothing about the player is kept or sent, except the initials and icon they give a leaderboard. */

import { rigMookie } from '/musician-maker/rig.js';
import { el, keep, wait, wake, instrument, note, fx, confetti, soundButton, stars as starRow, endPanel as panelOver, options } from '../common.js';
import { SPEEDS } from '../options.js';
import * as board from '../board.js';
import { KEYBOARDS, keys, instrument as drawInstrument, keyPoint, layout, WHITE_KEYS, BLACK_KEYS, colorOf } from './keyboards.js';
import { songsFor } from './songs.js';

const NS = 'http://www.w3.org/2000/svg';
const BEAT = 520;          // ms a beat, in Real Songs, at Mookie's normal speed
const REST = { l: 34, r: -34 };
const app = document.getElementById('app');
const bar = document.getElementById('bar');
const store = keep('copy-cat', { kb: 'easy', best: { easy: 0, medium: 0, hard: 0 }, stars: {} });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let game = null;           // the game being played

const opt = await options('copy-cat');
const SPEED = SPEEDS[opt.speed] || 1;
/* The songs on for a keyboard, and the keyboards on, each with something to play. */
const songsOn = (kb) => (opt.modes.songs ? songsFor(kb).filter((s) => opt.songs[s.id]) : []);
const kbsOn = Object.values(KEYBOARDS).filter((k) => opt.keyboards[k.id]);
const KBS = kbsOn.filter((k) => opt.modes.marathon || songsOn(k).length).length
  ? kbsOn.filter((k) => opt.modes.marathon || songsOn(k).length) : kbsOn;

bar.append(soundButton());

/* ---- Mookie on his stage ---- */

function svgEl(markup) {
  const s = document.createElementNS(NS, 'svg');
  s.innerHTML = markup; // fixed markup
  return s.firstElementChild;
}

/** A stage with Mookie behind his instrument for kb: { el, cat, play(i, ms), float(i) }. */
function stage(kb, cls = '') {
  const box = el('div', { class: `cc-stage ${cls}` }, el('div', { class: 'cc-spot' }));
  const cat = rigMookie();
  cat.el.classList.add('cc-cat');
  box.append(cat.el);
  const floats = el('div', { class: 'cc-floats', 'aria-hidden': 'true' });
  box.append(floats);
  const root = cat.svg.querySelector('.r-root');
  const dress = (k) => {
    for (const n of cat.svg.querySelectorAll('.cc-inst, .cc-inst-back')) n.remove();
    const { front, back } = drawInstrument(k);
    root.insertBefore(svgEl(front), root.querySelector('.r-arm-l'));
    if (back) root.prepend(svgEl(back));
  };
  dress(kb);
  cat.pose(REST);
  const s = {
    el: box,
    cat,
    kb,
    dress(k) { s.kb = k; dress(k); },
    /** Mookie's paw comes down on key i (and lifts after ms). */
    play(i, ms = 300) {
      // Which key, for anyone watching the page (the tests do).
      box.dataset.played = String(i);
      box.dataset.n = String(Number(box.dataset.n || 0) + 1);
      const p = keyPoint(s.kb, i);
      const left = p.x <= 100;
      const a = (Math.asin(clamp(((left ? 77 : 123) - p.x) / 54, -1, 1)) * 180) / Math.PI;
      cat.pose(left ? { l: a, r: -30 } : { r: a, l: 30 });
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
    /** A note floating up from key i of his keyboard. */
    float(i) {
      const m = cat.svg.getScreenCTM();
      if (!m) return;
      const p = keyPoint(s.kb, i);
      const at = new DOMPoint(p.x, p.y - 12).matrixTransform(m);
      const r = box.getBoundingClientRect();
      const n = el('span', { class: 'cc-note' }, i % 3 === 1 ? '♫' : '♪');
      n.style.left = `${at.x - r.left}px`;
      n.style.top = `${at.y - r.top}px`;
      n.style.color = colorOf(s.kb.notes[i]);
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

/** The start: Mookie, the three keyboards, and the two ways to play. */
function pick() {
  game = null;
  bar.hidden = false;
  document.body.dataset.screen = 'pick';
  let kb = kbNow();
  const st = stage(kb, 'small');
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
    st.dress(k);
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
      songsBtn)));
}

/** The leaderboard for a keyboard, over the start. */
const leaderboard = (kb) => board.overlay(kb.name, [{ id: `copy-cat-${kb.id}` }]);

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

async function start(kb, mode, song = null) {
  wake();
  bar.hidden = true;
  document.body.dataset.screen = 'play';
  const g = { kb, mode, song, over: false, score: 0, lives: opt.fish, misses: 0, turn: 'wait', pos: 0, expect: [], done: null };
  game = g;
  g.st = stage(kb);
  g.pad = keys(kb, (i) => press(g, i));
  g.pad.el.classList.add('wait');
  const count = el('span', { class: 'cc-count', 'aria-live': 'polite' }, '0');
  const lives = el('span', { class: 'cc-lives', 'aria-label': `${opt.fish} fish` }, Array.from({ length: opt.fish }, () => el('i', {}, '🐟')));
  const dots = song ? el('span', { class: 'cc-dots', 'aria-hidden': 'true' }, song.phrases.map(() => el('i'))) : null;
  g.ui = { count, lives, dots };
  show(el('div', { class: `cc-play look-${kb.look}` },
    el('div', { class: 'cc-hud' },
      el('button', { class: 'g-round cc-quit', type: 'button', 'aria-label': 'Stop', onclick: () => quit(g) }, '✕'),
      song ? el('span', { class: 'cc-song-title' }, el('span', { 'aria-hidden': 'true' }, song.pic), song.name) : count,
      el('span', { class: 'grow' }),
      song ? dots : lives,
      soundButton()),
    g.st.el,
    g.pad.el));
  g.inst = await instrument(kb.sound, { lo: kb.notes[0], hi: kb.notes.at(-1) });
  await wait(500);
  if (g.over) return;
  if (mode === 'marathon') await marathon(g);
  else await songRun(g);
}

function quit(g) {
  g.over = true;
  g.done?.('quit');
  pick();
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
      g.lives--;
      const fish = g.ui.lives.children[g.lives];
      fish?.classList.add('gone');
      g.ui.lives.setAttribute('aria-label', `${g.lives} fish`);
      await oops(g);
      if (g.over) return;
      if (g.lives <= 0) { endMarathon(g); return; }
    }
    g.score = seq.length;
    await yay(g, g.score);
  }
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

/* ---- The end ---- */

function endPanel(g, ...kids) {
  g.over = true;
  const again = () => (g.mode === 'marathon' ? start(g.kb, 'marathon') : start(g.kb, 'song', g.song));
  return panelOver(app, kids, [
    ['🔁', 'Again', 'var(--green)', again],
    g.mode === 'song' ? ['🎵', 'Songs', 'var(--purple)', () => songs(g.kb)] : ['🎹', 'Menu', 'var(--purple)', pick],
  ]);
}

function endMarathon(g) {
  const before = store.get().best[g.kb.id] || 0;
  const best = g.score > before;
  if (best) store.set((v) => { v.best[g.kb.id] = g.score; });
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
    board.finish(spot, `copy-cat-${g.kb.id}`, g.score);
  }
}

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

addEventListener('keydown', (e) => {
  if (!game || game.over || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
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
