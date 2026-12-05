/* Night Calls (musician-maker/scene-night.js) in Chromium: the alley builds on each of its five
   nights, Mookie sings or plays the toy piano as the task asks, the call lights the windows
   across the alley and every answer lights one again (and opens eyes in the dark), the floors
   and keys follow any unit's notes, every win, every fail and Big Tom play without an error,
   and none of its class names catches the app's own styles. Plus what other files read from it:
   its id and gags (tools/add_games.py), its kit and toy piano (the Play It pad too), the boss's
   prize, the sounds it plays, its photos' credits, and its styles in the app and the workshop. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = new URL('../', import.meta.url);
const read = (path) => fs.readFileSync(new URL(path, ROOT), 'utf8');

const PAGE = `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="/musician-maker/style.css">
<link rel="stylesheet" href="/musician-maker/scenes.css">
<link rel="stylesheet" href="/musician-maker/scene-brush.css">
<link rel="stylesheet" href="/musician-maker/scene-night.css">
<style>.stage-wrap { position: relative; width: 760px; height: 400px; flex: none; }</style>
</head><body><script type="module" src="/__night.js"></script></body></html>`;
const DRIVER = `
import { nightCalls, actFor, diatonic, FRIENDS, MEANIES } from '/musician-maker/scene-night.js';
import { GAMES, KITS } from '/musician-maker/games.js';
import { HITS, TUNED } from '/musician-maker/sound.js';
import { toneColor, tunePad } from '/musician-maker/tune.js';
window.N = { nightCalls, actFor, diatonic, FRIENDS, MEANIES, GAMES, KITS, HITS, TUNED, toneColor, tunePad };
window.scene = (opts = {}, w = 760, ht = 400) => {
  const wrap = document.createElement('div');
  wrap.className = 'stage-wrap';
  wrap.style.width = w + 'px';
  wrap.style.height = ht + 'px';
  const stage = document.createElement('div');
  stage.className = 'stage';
  wrap.append(stage);
  document.body.append(wrap);
  return { stage, api: nightCalls.make(stage, opts) };
};
window.h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v);
  }
  el.append(...kids);
  return el;
};
window.wait = (ms) => new Promise((r) => setTimeout(r, ms));
/* Asks f every 40 ms until it answers, up to ms; resolves with its last answer. For what a scene
   does at the end of a chain of timers, which a busy machine runs late: these looks are timers
   too, so each waits its turn behind the scene's. */
window.until = (f, ms) => new Promise((done) => {
  let left = Math.ceil(ms / 40);
  const look = () => { const v = f(); if (v || left-- <= 0) done(v); else setTimeout(look, 40); };
  look();
});
/* One round as the game plays it, at the fastest tempo: beats, a call of three notes a beat
   apart, then the learner's notes from beat 4 (jit: how far off each is, in beats). Resolves at
   the payoff. */
window.SPB = 0.42;
window.UP = { do: 0, re: 0.5, mi: 1 };
window.round = (api, taps = [['on', 0.02, 'do'], ['on', 0.04, 'mi'], ['close', 0.12, 're']], tier = 1, call = ['do', 'mi', 're']) => new Promise((done) => {
  /* Each call at its time in the round, with the clock reading exactly that: a busy machine runs
     timers late, and the scene places each note and tap by the clock. */
  const t0 = performance.now();
  const at = (fn, t) => setTimeout(() => { performance.now = () => t0 + t; try { fn(); } finally { delete performance.now; } }, t);
  const ms = window.SPB * 1000;
  for (let k = 0; k < 9; k++) at(() => api.onBeat(k % 2 === 0, window.SPB, tier), k * ms);
  call.forEach((t, i) => at(() => api.onCall(i, t, { tone: t, up: window.UP[t] ?? 0.5 }), i * ms));
  taps.forEach(([cls, jit, tone], i) => at(() => api.onTap(tone ? { cls, tone, up: window.UP[tone] ?? 0.5 } : { cls }), (4 + i + jit) * ms));
  setTimeout(done, 8 * ms + 20);
});
`;

let browser, mock, page;
const errors = [];
before(async () => {
  mock = await startMock();
  browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.route('**/__night.html', (r) => r.fulfill({ contentType: 'text/html', body: PAGE }));
  await page.route('**/__night.js', (r) => r.fulfill({ contentType: 'text/javascript', body: DRIVER }));
  await page.goto(mock.base + '/__night.html');
  await page.waitForFunction(() => window.N && window.scene);
});
after(async () => {
  await browser.close();
  await mock.close();
});
const noErrors = () => assert.deepEqual(errors.splice(0), []);

test('Night Calls builds on each of its five nights: Auntie Patina on the chimney, the moon, the windows, Mookie on the fence', async () => {
  const nights = await page.evaluate(async () => {
    const out = [];
    for (let k = 0; k < 5; k++) {
      const { stage, api } = window.scene({ kind: 'tonal', task: 'sing' });
      api.onBeat(true, window.SPB, 0);
      await window.wait(50);
      const box = (sel) => stage.querySelector(sel).getBoundingClientRect();
      const fence = box('.nc-fence');
      const cat = box('.nc-mookie');
      const bldg = box('.nc-bldg');
      const chim = box('.nc-chim');
      const patina = box('.nc-patina');
      const wins = [...stage.querySelectorAll('.nc-win')].map((w) => w.getBoundingClientRect());
      out.push({
        theme: stage.dataset.theme,
        scene: stage.classList.contains('scene-nc'),
        googly: stage.querySelectorAll('.nc-patina .nc-pt-head .googly').length,
        photos: [...stage.querySelectorAll('.ms-photo')].map((i) => i.getAttribute('src').split('/').pop()).sort().join(' '),
        windows: wins.length,
        inBuilding: wins.every((w) => w.left >= bldg.left && w.right <= bldg.right && w.top >= bldg.top && w.bottom <= bldg.bottom + 2),
        bins: stage.querySelectorAll('.nc-can').length,
        skyline: !!stage.querySelector('.nc-far svg'),
        backups: [...stage.querySelectorAll('.nc-cat.nc-backup')].map((b) => getComputedStyle(b).opacity).join(),
        flies: getComputedStyle(stage.querySelector('.nc-flies i')).opacity,
        act: stage.dataset.act,
        // His feet (14 of his drawing's 222 up from the bottom) on the top of the fence.
        onFence: Math.abs(cat.bottom - cat.height * (14 / 222) - fence.top) < 3,
        // Patina stands on the chimney, the chimney on the roof.
        onChimney: Math.abs(patina.bottom - chim.top) < 0.04 * patina.height,
        onRoof: Math.abs(chim.bottom - bldg.top) < 0.1 * chim.height + 16,
        faceHidden: getComputedStyle(stage.querySelector('.mf-smile')).display === 'none',
      });
    }
    return out;
  });
  assert.deepEqual(nights.map((n) => n.theme).sort(), ['grave', 'junk', 'paris', 'roofs', 'yard']);
  for (const n of nights) {
    assert.deepEqual(n, {
      ...n, scene: true, googly: 2, photos: 'bronze-cat.webp bronze-cat.webp full-moon.webp', windows: 9, inBuilding: true, bins: 2, skyline: true,
      backups: '0,0', flies: '0', act: 'sing', onFence: true, onChimney: true, onRoof: true, faceHidden: true,
    }, n.theme);
  }
  noErrors();
});

test('the act is what the task asks for: singing, or the toy piano, which comes and goes on the fence', async () => {
  const seen = await page.evaluate(async () => {
    const { actFor, toneColor } = window.N;
    const out = { acts: [{ task: 'sing' }, { kind: 'tonal', task: 'tune' }, { kind: 'tonal' }, {}].map(actFor) };
    const sing = window.scene({ kind: 'tonal', task: 'sing' });
    const piano = window.scene({ kind: 'tonal', task: 'tune' });
    out.made = [sing.stage.dataset.act, piano.stage.dataset.act];
    out.noPiano = sing.stage.querySelectorAll('.nc-piano').length;
    // In Mookie's own drawing, so his paws come down on the keys: a key per note, in its colour,
    // and a black key between whole steps.
    out.keys = [...piano.stage.querySelectorAll('.nc-mookie svg .nc-piano .nc-pk rect:first-child')].map((r) => r.getAttribute('fill'));
    out.want = ['do', 're', 'mi'].map(toneColor);
    out.blacks = piano.stage.querySelectorAll('.nc-piano > rect[fill="#141416"]').length;
    piano.api.onTap({ cls: 'tap', tone: 're', up: 0.5 });
    out.pressed = piano.stage.querySelector('.nc-pk.nc-press')?.dataset.k;
    // The boss's rounds can each be a different task.
    piano.api.act({ kind: 'tonal', task: 'sing' });
    out.act1 = piano.stage.dataset.act;
    await window.wait(400);
    out.gone = piano.stage.querySelectorAll('.nc-piano').length;
    piano.api.act({ kind: 'tonal', task: 'tune' });
    piano.api.act({ kind: 'tonal', task: 'tune' });
    out.act2 = piano.stage.dataset.act;
    out.one = piano.stage.querySelectorAll('.nc-piano').length;
    // Singing opens his mouth.
    sing.api.onTap({ cls: 'tap', tone: 'mi', up: 1 });
    out.mouth = sing.stage.querySelector('.nc-mookie svg').dataset.mouth;
    return out;
  });
  assert.deepEqual(seen.acts, ['sing', 'piano', 'sing', 'sing']);
  assert.deepEqual(seen.made, ['sing', 'piano']);
  assert.equal(seen.noPiano, 0);
  assert.deepEqual(seen.keys, seen.want);
  assert.equal(seen.blacks, 2);
  assert.equal(seen.pressed, '1');
  assert.deepEqual([seen.act1, seen.gone, seen.act2, seen.one], ['sing', 0, 'piano', 1]);
  assert.equal(seen.mouth, 'open');
  noErrors();
});

test('the call lights a window as high as each note, and each answer lights one again, gold, silver or red, and opens eyes in the dark', async () => {
  const seen = await page.evaluate(async () => {
    const ms = window.SPB * 1000;
    const { stage, api } = window.scene({ kind: 'tonal', task: 'sing' });
    const out = {};
    const going = window.round(api, [['on', 0.02, 'do'], ['close', 0.12, 'mi'], ['off', 0.05, 'do']], 1);
    await window.wait(3.4 * ms);
    const v = (w, p) => w.style.getPropertyValue(p);
    out.calls = [...stage.querySelectorAll('.nc-win.s-call')].map((w) => [v(w, '--col'), v(w, '--f'), v(w, '--c')]);
    out.want = [['0', '0', window.N.toneColor('do')], ['1', '2', window.N.toneColor('mi')], ['2', '1', window.N.toneColor('re')]];
    out.bubble = stage.querySelector('.call-bubble')?.textContent;
    await going;
    const at = (c, f) => [...stage.querySelectorAll('.nc-win')].find((w) => v(w, '--col') === String(c) && v(w, '--f') === String(f));
    const cls = (w) => [...w.classList].filter((c) => c.startsWith('s-')).sort().join(' ');
    // do on time, mi close, and do where re was wanted: the wrong floor, red.
    out.answers = [cls(at(0, 0)), cls(at(1, 2)), cls(at(2, 0)), cls(at(2, 1))];
    const eyes = [...stage.querySelectorAll('.nc-lurk .nc-eye')];
    out.eyes = eyes.map((e) => [...e.classList].find((c) => c.startsWith('s-')));
    // The first pair crept in towards Mookie (from under the stoop, x 20).
    out.crept = parseFloat(eyes[0].style.getPropertyValue('--x')) < 12;
    out.tier = stage.dataset.tier;
    out.flies = [...stage.querySelectorAll('.nc-flies i')].map((f) => getComputedStyle(f).opacity).join('');
    // What else can come: a note outside the turn, Note It's (no timing).
    for (const fb of [{ cls: 'idle' }, {}, { cls: 'on' }]) api.onTap(fb);
    // The party: backup singers at tier 2, the lid cat at 3, the northern lights and a smiling moon at 4.
    api.onBeat(true, window.SPB, 2);
    const backups = () => [...stage.querySelectorAll('.nc-backup')].map((b) => getComputedStyle(b).opacity).join();
    await window.until(() => backups() === '1,1', 1500);
    out.backups = backups();
    api.onTap({ cls: 'on', tone: 'do', up: 0 });
    out.harmony = [...stage.querySelectorAll('.nc-backup.nc-sing')].length;
    api.onBeat(true, window.SPB, 3);
    out.lidUp = await window.until(() => stage.querySelector('.nc-lidcat').getBoundingClientRect().top < stage.querySelectorAll('.nc-can')[1].getBoundingClientRect().top, 1500);
    api.onBeat(true, window.SPB, 4);
    out.aurora = await window.until(() => Number(getComputedStyle(stage.querySelector('.nc-aurora')).opacity) > 0.5, 3000);
    out.smile = getComputedStyle(stage.querySelector('.mf-smile')).display;
    // The game makes each scene off the stage first, and may talk to it for a moment.
    const off = window.N.nightCalls.make(document.createElement('div'), {});
    for (let k = 0; k <= 4; k++) off.onBeat(k % 2 === 0, window.SPB, k);
    ['do', 're', 'mi'].forEach((t, i) => off.onCall(i, t, { tone: t, up: window.UP[t] }));
    for (const fb of [{ cls: 'on', tone: 'do' }, { cls: 'off', word: 'du!' }, { cls: 'idle' }, {}]) off.onTap(fb);
    off.win();
    await window.wait(4 * ms); // to its end, so nothing of it lands in the next test
    return out;
  });
  assert.deepEqual(seen.calls, seen.want);
  assert.equal(seen.bubble, 'do mi re');
  assert.deepEqual(seen.answers, ['s-call s-on', 's-call s-close', 's-off s-wrong', 's-call']);
  assert.deepEqual(seen.eyes, ['s-on', 's-close', 's-off']);
  assert.equal(seen.crept, true);
  assert.equal(seen.tier, '1');
  assert.equal(seen.flies, '1111000000');
  assert.equal(seen.backups, '1,1');
  assert.equal(seen.harmony, 2);
  assert.equal(seen.lidUp, true);
  assert.equal(seen.aurora, true);
  assert.equal(seen.smile, 'inline');
  noErrors();
});

test('the floors, the piano keys and the harmony follow the unit: more notes, more floors', async () => {
  const seen = await page.evaluate(async () => {
    const { toneColor, diatonic } = window.N;
    const v = (w, p) => w.style.getPropertyValue(p);
    const out = {};
    // Out of order on purpose: low to high is the scene's job.
    const five = window.scene({ kind: 'tonal', task: 'tune', tones: ['so', 'do', 'mi', 're', 'fa'] });
    out.floors = new Set([...five.stage.querySelectorAll('.nc-win')].map((w) => v(w, '--f'))).size;
    out.keys = [...five.stage.querySelectorAll('.nc-pk rect:first-child')].map((r) => r.getAttribute('fill'));
    out.want = ['do', 're', 'mi', 'fa', 'so'].map(toneColor);
    // Black keys between whole steps: not between mi and fa.
    out.blacks = five.stage.querySelectorAll('.nc-piano > rect[fill="#141416"]').length;
    five.api.onCall(0, 'so', { tone: 'so', up: 1 });
    out.so = v(five.stage.querySelector('.nc-win.s-call'), '--f');
    // A note the unit doesn't have lights the nearest floor.
    five.api.onCall(1, 'la', { tone: 'la', up: 1 });
    out.la = v([...five.stage.querySelectorAll('.nc-win.s-call')].find((w) => v(w, '--col') === '1'), '--f');
    // A longer call than the unit's tunes gets more windows across.
    for (let i = 2; i < 6; i++) five.api.onCall(i, 'do', { tone: 'do', up: 0 });
    out.wide = five.stage.querySelectorAll('.nc-win').length;
    out.across = five.stage.querySelector('.nc-wins').style.getPropertyValue('--n');
    // Do re mi (the unit's notes by default): three floors of three.
    const three = window.scene({ kind: 'tonal', task: 'tune' });
    out.three = [three.stage.querySelectorAll('.nc-win').length, three.stage.querySelectorAll('.nc-pk').length];
    out.thirds = [0, 2, 4, 5, 7, 9, 11, 12].map((s) => diatonic(s, 2));
    out.down = [0, 2, 4].map((s) => diatonic(s, -3));
    return out;
  });
  assert.equal(seen.floors, 5);
  assert.deepEqual(seen.keys, seen.want);
  assert.equal(seen.blacks, 3);
  assert.equal(seen.so, '4');
  assert.equal(seen.la, '4');
  assert.equal(seen.wide, 30);
  assert.equal(seen.across, '6');
  assert.deepEqual(seen.three, [9, 3]);
  assert.deepEqual(seen.thirds, [4, 5, 7, 9, 11, 12, 14, 16]);
  assert.deepEqual(seen.down, [-5, -3, -1]);
  noErrors();
});

test('it plays every win and every fail', async () => {
  const { win, fail } = await page.evaluate(() => {
    const { gags } = window.N.nightCalls;
    return { win: Object.keys(gags.win), fail: Object.keys(gags.fail) };
  });
  assert.deepEqual(win, ['choir', 'conga', 'fish', 'rose', 'pyramid', 'drums']);
  assert.deepEqual(fail, ['gang', 'trashcan', 'biker', 'balloon', 'boot', 'diss']);
  const marks = await page.evaluate(async ([win, fail]) => {
    const runs = await Promise.all([
      ...win.map((g) => ['win', g, {}]), ...fail.map((g) => ['fail', g, {}]),
      ['win', 'choir', { task: 'tune' }, 'choir-piano'], ['fail', 'biker', { task: 'tune' }, 'biker-piano'],
    ].map(async ([kind, gag, opts, name]) => {
      const { stage, api } = window.scene({ kind: 'tonal', task: 'sing', ...opts });
      await window.round(api, kind === 'win' ? undefined : [['off', 0.4, 'mi'], ['close', 0.15, 'do']], 2);
      api[kind](gag);
      return { gag: name || gag, stage };
    }));
    await window.wait(3.6 * window.SPB * 1000);
    const has = (stage, sel) => !!stage.querySelector(sel);
    const n = (stage, sel) => stage.querySelectorAll(sel).length;
    const red = (stage) => n(stage, '.nc-lurk .nc-eye.s-off.nc-glare') >= 2;
    // What each gag leaves on the stage.
    const signs = {
      choir: (stage) => n(stage, '.nc-crew .nc-cat.nc-joy') === 5 && n(stage, '.nc-win.s-home') === 9,
      'choir-piano': (stage) => n(stage, '.nc-cat.nc-joy') === 5 && has(stage, '.nc-mookie .nc-piano'),
      conga: (stage) => n(stage, '.nc-cat.nc-up:not(.nc-backup)') === 3 && Number(stage.querySelector('.nc-cam').style.getPropertyValue('--mx')) > 0,
      fish: (stage) => has(stage, '.nc-fx .nc-fishbone.nc-given.nc-held.nc-flop') && !has(stage, '.nc-cat .nc-fishbone'),
      rose: (stage) => has(stage, '.nc-win .nc-balcony .nc-lady.nc-sigh') && has(stage, '.nc-fx .nc-rose.nc-caught'),
      pyramid: (stage) => n(stage, '.nc-cat.nc-howl') === 6 && stage.querySelector('.nc-moon').dataset.face === 'wink',
      drums: (stage) => n(stage, '.nc-can') === 5 && n(stage, '.nc-can.nc-fly') === 5 && n(stage, '.nc-cat.nc-incan') === 5,
      gang: (stage) => red(stage) && has(stage, '.nc-branch.nc-down') && has(stage, '.nc-mookie.nc-treed') && n(stage, '.nc-cat.nc-rise.nc-mean') === 2,
      trashcan: (stage) => red(stage) && has(stage, '.nc-can.nc-clang.nc-shiver') && n(stage, '.nc-cat.nc-mean') === 3,
      biker: (stage) => red(stage) && has(stage, '.nc-bike.nc-rideoff .nc-rider.nc-flip-patch') && has(stage, '.nc-mookie.nc-faint'),
      'biker-piano': (stage) => has(stage, '.nc-mookie.nc-faint .nc-piano'),
      balloon: (stage) => n(stage, '.nc-eye.nc-swarm') === 24 && has(stage, '.nc-mookie.nc-puff.nc-float') && stage.querySelector('.nc-moon').dataset.face === 'gasp',
      boot: (stage) => red(stage) && has(stage, '.nc-win .nc-neighbour') && has(stage, '.nc-fx .nc-boot.nc-bonked') && has(stage, '.nc-mookie.nc-topple'),
      diss: (stage) => red(stage) && n(stage, '.nc-win.s-slam') === 3 && n(stage, '.nc-cat.nc-mean') === 3,
    };
    // A fail sends the backup singers and the lid cat off.
    const mark = (gag, stage) => signs[gag](stage) && (!fail.includes(gag) || (n(stage, '.nc-backup.nc-flee') === 2 && has(stage, '.nc-lidcat.nc-gone')));
    // Each is there by now; one at the end of a chain of timers is looked for a while longer.
    const out = Object.fromEntries(await Promise.all(runs.map(async ({ gag, stage }) => [gag, await window.until(() => mark(gag, stage), 4 * window.SPB * 1000)])));
    await window.wait(0.8 * window.SPB * 1000); // to the end of them all
    return out;
  }, [win, fail]);
  assert.deepEqual(marks, Object.fromEntries([...win, ...fail, 'choir-piano', 'biker-piano'].map((g) => [g, true])));
  noErrors();
});

test("none of the scene's elements picks up a style the app means for something else", async () => {
  const clash = await page.evaluate(() => {
    // The app's own rules (style.css, scenes.css), one selector at a time, filed under each
    // class they name. Rules for what every scene shares are left out: the stage, rigged cats
    // (rig, r-, m-), googly eyes, speech bubbles and the ms- effects (comic words, dust).
    const shared = /\.(stage|rig|googly|call-bubble|furry|ms-[\w-]+|r-[\w-]+|m-[\w-]+|cb-[\w-]+)(?![\w-])/;
    const byClass = new Map();
    for (const sheet of document.styleSheets) {
      if (!/\/(style|scenes)\.css$/.test(sheet.href || '')) continue;
      const walk = (rules) => {
        for (const r of rules) {
          if (!r.selectorText) { if (r.cssRules) walk(r.cssRules); continue; }
          for (const sel of r.selectorText.split(',').map((x) => x.trim())) {
            if (shared.test(sel)) continue;
            for (const [, c] of sel.matchAll(/\.([\w-]+)/g)) {
              if (!byClass.has(c)) byClass.set(c, new Set());
              byClass.get(c).add(sel);
            }
          }
        }
      };
      walk(sheet.cssRules);
    }
    // Every element of every scene made so far, wins and fails included.
    const out = new Set();
    for (const el of document.querySelectorAll('.scene-nc [class]')) {
      for (const c of el.classList) {
        for (const sel of byClass.get(c) || []) {
          let hit = false;
          try { hit = el.matches(sel); } catch { /* a pseudo-element: not about this element */ }
          if (hit) out.add(`${sel} (${el.getAttribute('class')})`);
        }
      }
    }
    return [...out].sort();
  });
  assert.deepEqual(clash, []);
});

test('Big Tom: hits win his henchcats over, a miss and his hiss blows Mookie back; beat him and he cracks and gives up his collar, or the gang chases Mookie off', async () => {
  const seen = await page.evaluate(async () => {
    const one = window.scene({ boss: true, kind: 'tonal', task: 'sing' });
    const two = window.scene({ boss: true, kind: 'tonal', task: 'tune' });
    const ms = window.SPB * 1000;
    const tom = one.stage.querySelector('.nc-tom');
    const out = {
      tom: !!tom.querySelector('svg .bt-collar') && tom.dataset.mood,
      patina: one.stage.querySelectorAll('.nc-patina, .nc-chim').length,
      hench: [...one.stage.querySelectorAll('.nc-crew .nc-cat')].map((c) => c.classList.contains('nc-mean')).join(),
      backups: one.stage.querySelectorAll('.nc-backup').length,
    };
    // He sits on the roof.
    const t = tom.getBoundingClientRect();
    const roof = one.stage.querySelector('.nc-bldg').getBoundingClientRect();
    out.onRoof = Math.abs(t.bottom - roof.top) < 0.1 * t.height; // on the roof (or the mansard, in Paris)
    for (const { api } of [one, two]) api.onBeat(true, window.SPB, 1);
    // He sings the call himself.
    one.api.onCall(0, 'do', { tone: 'do', up: 0 });
    out.talks = tom.classList.contains('nc-talk') && one.stage.querySelectorAll('.nc-win.s-call').length === 1;
    // Each look is timed from the moment it follows, not from the look before, so that it comes
    // after what is done by then and before what comes later, however late a busy machine runs
    // the timers.
    const by = (t, beats) => window.wait(t + beats * ms - performance.now());
    // Mookie's fur puffs up at the hiss and settles again: watched as it happens.
    const fur = two.stage.querySelector('.nc-mookie svg');
    const puffs = [fur.classList.contains('furry')];
    new MutationObserver(() => { if (puffs.at(-1) !== fur.classList.contains('furry')) puffs.push(fur.classList.contains('furry')); })
      .observe(fur, { attributes: true, attributeFilter: ['class'] });
    const missed = performance.now();
    one.api.hit();
    two.api.miss();
    await by(missed, 0.3);
    out.hiss = two.stage.querySelector('.nc-tom').dataset.mood;
    await by(missed, 1.2);
    out.won = one.stage.querySelectorAll('.nc-cat.nc-love').length;
    out.pushed = two.stage.querySelector('.nc-cam').style.getPropertyValue('--mx');
    out.puffed = (await window.until(() => puffs.length >= 3, 2 * ms)) && puffs.join() === 'false,true,false';
    out.toFence = await window.until(() => one.stage.querySelector('.nc-cat.nc-love')?.classList.contains('nc-up'), ms);
    one.api.hit();
    one.api.hit();
    one.api.hit(); // three is all the henchcats there are
    await window.wait(0.4 * ms);
    out.allWon = one.stage.querySelectorAll('.nc-cat.nc-love').length;
    const ended = performance.now();
    one.api.win();
    two.api.fail();
    await by(ended, 1.3);
    out.sob = tom.dataset.mood === 'sob' && tom.classList.contains('nc-cracked') && getComputedStyle(tom.querySelector('.bt-crack')).display !== 'none';
    await by(ended, 3.7);
    out.falsetto = tom.dataset.mood;
    out.bare = getComputedStyle(tom.querySelector('.bt-collar')).display === 'none';
    out.chased = two.stage.querySelector('.nc-tom').classList.contains('nc-leap') && !!two.stage.querySelector('.nc-mookie.nc-run');
    // The collar lands on Mookie's neck.
    out.collar = await window.until(() => {
      const c = one.stage.querySelector('.nc-fx .nc-collar.nc-worn')?.getBoundingClientRect();
      const neck = one.stage.querySelector('.nc-mookie').getBoundingClientRect();
      return !!c && Math.abs((c.left + c.right) / 2 - (neck.left + neck.right) / 2) < neck.width * 0.12;
    }, 2 * ms);
    await window.wait(0.6 * ms);
    return out;
  });
  assert.deepEqual(seen, {
    tom: 'smug', patina: 0, hench: 'true,true,true', backups: 0, onRoof: true, talks: true, hiss: 'hiss', won: 1, toFence: true,
    pushed: '-4', puffed: true, allWon: 3, sob: true, falsetto: 'falsetto', bare: true, collar: true, chased: true,
  });
  noErrors();
});

test('the toy piano Play It pad: a key per note in its colour, a black key between whole steps', async () => {
  const seen = await page.evaluate(() => {
    const { tunePad, toneColor } = window.N;
    const pad = (tones) => {
      const p = tunePad(window.h, { look: 'piano', tones, onPress: () => {} });
      document.body.append(p.el);
      return p;
    };
    const dre = pad(['do', 're', 'mi']);
    const mfs = pad(['mi', 'fa', 'so']);
    const key = dre.keys.do;
    const out = {
      look: dre.el.classList.contains('look-piano'),
      case: !!dre.el.querySelector('.piano-case .pc-legs'),
      sharps: [dre, mfs].map((p) => [...p.el.querySelectorAll('.tune-key.sharp')].map((k) => k.dataset.tone).join()),
      colour: getComputedStyle(key.querySelector('.tk-body')).backgroundColor,
      want: toneColor('do'),
      black: getComputedStyle(key, '::after').content !== 'none' && getComputedStyle(dre.keys.mi, '::after').content === 'none',
    };
    dre.strike('re');
    out.hit = dre.keys.re.classList.contains('hit');
    dre.el.remove();
    mfs.el.remove();
    return out;
  });
  const hex = (rgb) => '#' + rgb.match(/\d+/g).slice(0, 3).map((x) => Number(x).toString(16).padStart(2, '0')).join('');
  assert.equal(seen.look, true);
  assert.equal(seen.case, true);
  assert.deepEqual(seen.sharps, ['do,re', 'fa']);
  assert.equal(hex(seen.colour), seen.want);
  assert.equal(seen.black, true);
  assert.equal(seen.hit, true);
  noErrors();
});

test('the game, the workshop, the shop and the tools can find it', async () => {
  const t = await page.evaluate(() => {
    const { GAMES, KITS, HITS, TUNED, nightCalls } = window.N;
    return {
      inGames: GAMES.includes(nightCalls),
      tap: HITS.includes(nightCalls.tap),
      kit: KITS['night-calls'].instrument.sound,
      tune: [nightCalls.kit.tune.sound, nightCalls.kit.tune.look],
      piano: TUNED.includes('piano'),
      modes: nightCalls.modes,
      boss: nightCalls.bossName,
      cats: [window.N.FRIENDS.length, window.N.MEANIES.length],
    };
  });
  assert.deepEqual(t, { inGames: true, tap: true, kit: 'cowbell', tune: ['piano', 'piano'], piano: true, modes: ['tonal'], boss: 'Big Tom', cats: [6, 4] });
  // tools/add_games.py reads each scene file's first id line and its one-line win and fail maps.
  const src = read('musician-maker/scene-night.js');
  assert.equal(src.match(/^\s*id: '([a-z0-9-]+)',/m)[1], 'night-calls');
  const gags = (kind) => [...src.match(new RegExp(`^\\s*${kind}: \\{(.*)\\},?$`, 'm'))[1].matchAll(/(\w+): /g)].map((m) => m[1]);
  assert.deepEqual(gags('win'), ['choir', 'conga', 'fish', 'rose', 'pyramid', 'drums']);
  assert.deepEqual(gags('fail'), ['gang', 'trashcan', 'biker', 'balloon', 'boot', 'diss']);
  // Every sound it plays is one sound.js has: a recording or a synthesized one; the drum circle's hits too.
  const snd = read('musician-maker/sound.js');
  const files = snd.match(/const TOON_FILES = \[(.*)\];/)[1].match(/[a-z0-9-]+/g);
  const made = new Set([...snd.matchAll(/case '([a-z0-9-]+)':/g)].map((m) => m[1]));
  const played = [...new Set([...src.matchAll(/toon\('([a-z0-9-]+)'/g)].map((m) => m[1]))];
  assert.deepEqual(played.filter((n) => !files.includes(n) && !made.has(n)), []);
  const hits = await page.evaluate(() => window.N.HITS);
  const struck = [...new Set([...src.matchAll(/hitSound\(([^,]+),/g)].map((m) => m[1]))];
  for (const s of src.matchAll(/'(bongo-high|bongo-low|conga|cowbell)'/g)) assert.ok(hits.includes(s[1]), s[1]);
  assert.ok(struck.length >= 2);
  assert.match(snd, /export function croon\(/);
  // The run tells each scene its task (the act) and its key (the cats sing in it).
  const main = read('musician-maker/main.js');
  assert.match(main, /kind: item\.kind, task: item\.task, doMidi: R\.doMidi/);
  assert.match(main, /boss: true, me: lookOf\(st\), kind: items\[0\]\.kind, task: items\[0\]\.task, doMidi: R\.doMidi/);
  // Its photos are credited public domain pictures.
  const credits = read('musician-maker/props/CREDITS.txt');
  for (const [file, what] of [['bronze-cat', /Cat Statuette/], ['full-moon', /NASA|LRO/], ['boot', /Boots/], ['grump', /Messerschmidt/], ['rose', /Redout/]]) {
    assert.ok(fs.existsSync(new URL(`musician-maker/props/${file}.webp`, ROOT)), file);
    assert.match(credits, new RegExp(`${file}\\.webp[\\s\\S]{0,160}(?:${what.source})`), file);
  }
  // Its styles load in the app and in the workshop.
  assert.match(read('musician-maker/index.html'), /href="scene-night\.css"/);
  assert.match(read('studio/games/index.html'), /href="\/musician-maker\/scene-night\.css"/);
  // Beating Big Tom wins his spiked collar.
  const S = await import('../musician-maker/shop.js');
  assert.deepEqual(S.BOSSES['night-calls'], { name: 'Big Tom', icon: '😼', game: 'Night Calls' });
  assert.deepEqual(S.howToGet(S.itemOfSlot('neck', 'spiked')), { boss: 'night-calls', name: 'Big Tom', icon: '😼', game: 'Night Calls' });
  const A = await import('../musician-maker/avatar.js');
  assert.equal((A.itemSvg('neck', 'spiked').match(/<path/g) || []).length >= 9, true);
});
