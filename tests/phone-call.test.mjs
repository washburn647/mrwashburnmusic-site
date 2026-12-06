/* Phone Call (musician-maker/scene-phone.js) in Chromium: the split screen builds in each of its
   five eras, Mookie sings or plays his phone's keys as the task asks, the call lands as birds on
   the wires (a wire per note) and every answer marks a bird again, the wires and keys follow any
   unit's notes, every win and every fail ends with both cats hanging up (happy, or mad), and The
   Prank Caller's disguise comes off a piece per hit. Plus what other files read from it: its id
   and gags (tools/add_games.py), its kit and keypad (the Play It pad too), the boss's prize, the
   sounds it plays, its photos' credits, and its styles in the app and the workshop. */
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
<link rel="stylesheet" href="/musician-maker/scene-supper.css">
<link rel="stylesheet" href="/musician-maker/scene-brush.css">
<link rel="stylesheet" href="/musician-maker/scene-phone.css">
<style>.stage-wrap { position: relative; width: 760px; height: 400px; flex: none; }</style>
</head><body><script type="module" src="/__phone.js"></script></body></html>`;
const DRIVER = `
import { phoneCall, actFor, THEMES, FRIENDS } from '/musician-maker/scene-phone.js';
import { GAMES, KITS } from '/musician-maker/games.js';
import { HITS, TUNED } from '/musician-maker/sound.js';
import { toneColor, tunePad } from '/musician-maker/tune.js';
window.P = { phoneCall, actFor, THEMES, FRIENDS, GAMES, KITS, HITS, TUNED, toneColor, tunePad };
window.scene = (opts = {}, w = 760, ht = 400) => {
  const wrap = document.createElement('div');
  wrap.className = 'stage-wrap';
  wrap.style.width = w + 'px';
  wrap.style.height = ht + 'px';
  const stage = document.createElement('div');
  stage.className = 'stage';
  wrap.append(stage);
  document.body.append(wrap);
  return { stage, api: phoneCall.make(stage, opts) };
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
/* Asks f every 40 ms until it answers, up to ms; resolves with its last answer. */
window.until = (f, ms) => new Promise((done) => {
  let left = Math.ceil(ms / 40);
  const look = () => { const v = f(); if (v || left-- <= 0) done(v); else setTimeout(look, 40); };
  look();
});
/* One round as the game plays it, at the fastest tempo: beats, a call of three notes a beat
   apart, then the learner's notes from beat 4 (jit: how far off each is, in beats). Each call at
   its time in the round, with the clock reading exactly that. Resolves at the payoff. */
window.SPB = 0.42;
window.UP = { do: 0, re: 0.5, mi: 1 };
window.round = (api, taps = [['on', 0.02, 'do'], ['on', 0.04, 'mi'], ['close', 0.12, 're']], tier = 1, call = ['do', 'mi', 're']) => new Promise((done) => {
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
  await page.route('**/__phone.html', (r) => r.fulfill({ contentType: 'text/html', body: PAGE }));
  await page.route('**/__phone.js', (r) => r.fulfill({ contentType: 'text/javascript', body: DRIVER }));
  await page.goto(mock.base + '/__phone.html');
  await page.waitForFunction(() => window.P && window.scene);
});
after(async () => {
  await browser.close();
  await mock.close();
});
const noErrors = () => assert.deepEqual(errors.splice(0), []);

test('Phone Call builds in each of its five eras: two rooms side by side, the line above them, a cat and a phone in each', async () => {
  const eras = await page.evaluate(async () => {
    const out = [];
    for (let k = 0; k < 5; k++) {
      const { stage, api } = window.scene({ kind: 'tonal', task: 'sing' });
      api.onBeat(true, window.SPB, 0);
      await window.wait(50);
      const box = (el) => (typeof el === 'string' ? stage.querySelector(el) : el).getBoundingClientRect();
      const s = box(stage);
      const l = box('.pc-room.pc-l');
      const r = box('.pc-room.pc-r');
      const wires = [...stage.querySelectorAll('.pc-wire .pc-w1')].map((p) => p.getBoundingClientRect());
      const m = box('.pc-mookie');
      const f = box('.pc-pal');
      const mid = s.left + s.width / 2;
      out.push({
        theme: stage.dataset.theme,
        friend: stage.dataset.friend,
        scene: stage.classList.contains('scene-pc'),
        // Split down the middle: his room on the left, theirs on the right, edge to edge.
        split: Math.abs(l.left - s.left) < 2 && Math.abs(r.right - s.right) < 2 && l.right <= r.left && r.left - l.right < s.width * 0.06,
        wires: wires.length,
        above: wires.every((w) => w.bottom <= Math.min(l.top, r.top) + 2),
        pole: stage.querySelectorAll('.pc-pole .pc-arm').length,
        sides: m.right <= mid && f.left >= mid,
        // Each handset in a paw, drawn with the cat; his phone on his lap, theirs on the table.
        inPaw: !!stage.querySelector('.pc-mookie svg .r-paw .pc-hs-m') && !!stage.querySelector('.pc-pal svg .k-paw .pc-hs-f'),
        base: !!stage.querySelector('.pc-mookie svg .pc-base.pc-sing .pc-cradle'),
        table: !!stage.querySelector('.pc-table .pc-table-top') && !!stage.querySelector('.pc-fbase svg .pc-cradle'),
        act: stage.dataset.act,
        // The 1980s: a banana phone for him, a hamburger phone for them.
        novelty: [...stage.querySelectorAll('.pc-hs image, .pc-fbase svg > image')].map((i) => i.getAttribute('href').split('/').pop()).sort().join(' '),
      });
    }
    return out;
  });
  assert.deepEqual(eras.map((e) => e.theme).sort(), ['groovy', 'neon', 'pastel', 'snowy', 'space']);
  assert.deepEqual([...new Set(eras.map((e) => e.friend))].sort(), ['bindi', 'rusty']);
  for (const e of eras) {
    assert.deepEqual(e, {
      ...e, scene: true, split: true, wires: 3, above: true, pole: 3, sides: true, inPaw: true, base: true, table: true, act: 'sing',
      novelty: e.theme === 'neon' ? 'banana.webp burger-base.webp burger-bun.webp' : '',
    }, e.theme);
  }
  noErrors();
});

test('the act is what the task asks for: singing, or the keys on his phone, which come and go', async () => {
  const seen = await page.evaluate(async () => {
    const { actFor, toneColor } = window.P;
    const out = { acts: [{ task: 'sing' }, { kind: 'tonal', task: 'tune' }, { kind: 'tonal' }, {}].map(actFor) };
    const sing = window.scene({ kind: 'tonal', task: 'sing' });
    const keys = window.scene({ kind: 'tonal', task: 'tune' });
    out.made = [sing.stage.dataset.act, keys.stage.dataset.act];
    out.noKeys = sing.stage.querySelectorAll('.pc-key').length;
    // In Mookie's own drawing, so his paw comes down on them: a key per note, in its colour, numbered.
    out.keys = [...keys.stage.querySelectorAll('.pc-mookie svg .pc-keys .pc-key rect:first-child')].map((r) => r.getAttribute('fill'));
    out.want = ['do', 're', 'mi'].map(toneColor);
    out.digits = [...keys.stage.querySelectorAll('.pc-key text')].map((t) => t.textContent).join('');
    keys.api.onTap({ cls: 'tap', tone: 're', up: 0.5 });
    out.pressed = keys.stage.querySelector('.pc-key.pc-press')?.dataset.k;
    // The boss's rounds can each be a different task.
    keys.api.act({ kind: 'tonal', task: 'sing' });
    out.act1 = keys.stage.dataset.act;
    await window.wait(400);
    out.gone = keys.stage.querySelectorAll('.pc-keys').length;
    keys.api.act({ kind: 'tonal', task: 'tune' });
    keys.api.act({ kind: 'tonal', task: 'tune' });
    out.act2 = keys.stage.dataset.act;
    out.one = keys.stage.querySelectorAll('.pc-keys').length;
    // Singing opens his mouth.
    sing.api.onTap({ cls: 'tap', tone: 'mi', up: 1 });
    out.mouth = sing.stage.querySelector('.pc-mookie svg').dataset.mouth;
    return out;
  });
  assert.deepEqual(seen.acts, ['sing', 'keys', 'sing', 'sing']);
  assert.deepEqual(seen.made, ['sing', 'keys']);
  assert.equal(seen.noKeys, 0);
  assert.deepEqual(seen.keys, seen.want);
  assert.equal(seen.digits, '123');
  assert.equal(seen.pressed, '1');
  assert.deepEqual([seen.act1, seen.gone, seen.act2, seen.one], ['sing', 0, 'keys', 1]);
  assert.equal(seen.mouth, 'open');
  noErrors();
});

test('the call lands as a bird on the wire of each note; each answer marks its bird gold, silver or red, with static on a wrong wire', async () => {
  const seen = await page.evaluate(async () => {
    const ms = window.SPB * 1000;
    const { stage, api } = window.scene({ kind: 'tonal', task: 'sing' });
    const out = {};
    const going = window.round(api, [['on', 0.02, 'do'], ['close', 0.12, 'mi'], ['off', 0.05, 'do']], 1);
    await window.wait(3.4 * ms);
    const v = (b, p) => b.style.getPropertyValue(p);
    const { toneColor } = window.P;
    out.calls = [...stage.querySelectorAll('.pc-bird.s-call')].map((b) => [v(b, '--col'), v(b, '--f'), v(b, '--c')]);
    out.want = [['0', '0', toneColor('do')], ['1', '2', toneColor('mi')], ['2', '1', toneColor('re')]];
    out.bubble = stage.querySelector('.call-bubble')?.textContent;
    // The call picks the phone up at the other end.
    out.answered = !stage.querySelector('.pc-hs-f').classList.contains('pc-off') && stage.querySelector('.pc-fbase').classList.contains('pc-lifted');
    await going;
    await window.wait(250); // each mark lands as the note gets there, down the wire
    const cls = (b) => [...b.classList].filter((c) => c.startsWith('s-')).sort().join(' ');
    // do on time, mi close, and do where re was wanted: the wrong wire, red.
    out.answers = [...stage.querySelectorAll('.pc-bird.s-call')].map(cls);
    const zap = stage.querySelector('.pc-zap.s-wrong');
    out.zap = zap && [v(zap, '--col'), v(zap, '--f')];
    out.tier = stage.dataset.tier;
    // What else can come: a note outside the turn, Note It's (no timing).
    for (const fb of [{ cls: 'idle' }, {}, { cls: 'on' }]) api.onTap(fb);
    // The party: sparrows at tier 1, string lights at 2, a pigeon on his roof at 3, a party line at 4.
    out.crowd = stage.querySelectorAll('.pc-bird.pc-crowd').length;
    api.onBeat(true, window.SPB, 2);
    out.lights = await window.until(() => Number(getComputedStyle(stage.querySelector('.pc-lights')).opacity) > 0.9, 1500);
    api.onBeat(true, window.SPB, 3);
    out.pigeon = !!stage.querySelector('.pc-pigeon img');
    api.onBeat(true, window.SPB, 4);
    out.guests = [...stage.querySelectorAll('.pc-window .pc-guest')].map((g) => [...g.classList].find((c) => c.startsWith('pc-g-')) + (g.querySelector('img') && g.querySelector('.pc-mini svg') ? '+phone' : '')).sort().join();
    api.onCall(0, 'do', { tone: 'do', up: 0 });
    out.chimed = stage.querySelectorAll('.pc-guest.pc-chime').length;
    // The game makes each scene off the stage first, and may talk to it for a moment.
    const off = window.P.phoneCall.make(document.createElement('div'), {});
    for (let k = 0; k <= 4; k++) off.onBeat(k % 2 === 0, window.SPB, k);
    ['do', 're', 'mi'].forEach((t, i) => off.onCall(i, t, { tone: t, up: window.UP[t] }));
    for (const fb of [{ cls: 'on', tone: 'do' }, { cls: 'off', word: 'du!' }, { cls: 'idle' }, {}]) off.onTap(fb);
    off.win();
    await window.wait(4 * ms); // to its end, so nothing of it lands in the next test
    return out;
  });
  assert.deepEqual(seen.calls, seen.want);
  assert.equal(seen.bubble, 'do mi re');
  assert.equal(seen.answered, true);
  assert.deepEqual(seen.answers, ['s-call s-on', 's-call s-close', 's-call s-off']);
  assert.deepEqual(seen.zap, ['2', '0']);
  assert.equal(seen.tier, '1');
  assert.equal(seen.crowd, 4);
  assert.equal(seen.lights, true);
  assert.equal(seen.pigeon, true);
  assert.equal(seen.guests, 'pc-g-goat+phone,pc-g-hen+phone');
  assert.equal(seen.chimed, 1);
  noErrors();
});

test('the wires and the keys follow the unit: more notes, more wires, low to high', async () => {
  const seen = await page.evaluate(async () => {
    const { toneColor } = window.P;
    const v = (b, p) => b.style.getPropertyValue(p);
    const out = {};
    // Out of order on purpose: low to high is the scene's job.
    const five = window.scene({ kind: 'tonal', task: 'tune', tones: ['so', 'do', 'mi', 're', 'fa'] });
    const lines = [...five.stage.querySelectorAll('.pc-wire .pc-w1')];
    out.wires = lines.map((p) => p.getAttribute('stroke'));
    out.want = ['do', 're', 'mi', 'fa', 'so'].map(toneColor);
    const tops = lines.map((p) => p.getBoundingClientRect().top);
    out.rising = tops.every((y, k) => k === 0 || y < tops[k - 1]);
    out.arms = five.stage.querySelectorAll('.pc-pole .pc-arm').length;
    out.keys = [...five.stage.querySelectorAll('.pc-key rect:first-child')].map((r) => r.getAttribute('fill'));
    five.api.onCall(0, 'so', { tone: 'so', up: 1 });
    out.so = v(five.stage.querySelector('.pc-bird.s-call'), '--f');
    // A note the unit doesn't have lands on the nearest wire.
    five.api.onCall(1, 'la', { tone: 'la', up: 1 });
    out.la = v([...five.stage.querySelectorAll('.pc-bird.s-call')].find((b) => v(b, '--col') === '1'), '--f');
    // A longer call than the unit's tunes spreads the birds out along the line.
    const x0 = Number(v(five.stage.querySelector('.pc-bird.s-call'), '--x'));
    for (let i = 2; i < 6; i++) five.api.onCall(i, 'do', { tone: 'do', up: 0 });
    out.wide = five.stage.querySelectorAll('.pc-bird.s-call').length;
    out.spread = Number(v(five.stage.querySelector('.pc-bird.s-call'), '--x')) < x0;
    // Do re mi (the unit's notes by default): three wires, three keys.
    const three = window.scene({ kind: 'tonal', task: 'tune' });
    out.three = [three.stage.querySelectorAll('.pc-wire').length, three.stage.querySelectorAll('.pc-key').length];
    return out;
  });
  assert.deepEqual(seen.wires, seen.want);
  assert.equal(seen.rising, true);
  assert.equal(seen.arms, 5);
  assert.deepEqual(seen.keys, seen.want);
  assert.equal(seen.so, '4');
  assert.equal(seen.la, '4');
  assert.equal(seen.wide, 6);
  assert.equal(seen.spread, true);
  assert.deepEqual(seen.three, [3, 3]);
  noErrors();
});

test('it plays every win and every fail, and each ends with both cats hanging up: happy, or mad', async () => {
  const { win, fail } = await page.evaluate(() => {
    const { gags } = window.P.phoneCall;
    return { win: Object.keys(gags.win), fail: Object.keys(gags.fail) };
  });
  assert.deepEqual(win, ['duet', 'bye', 'fish', 'burst', 'purr', 'kiss']);
  assert.deepEqual(fail, ['zap', 'goat', 'tangle', 'dialtone', 'wrong', 'hold']);
  const marks = await page.evaluate(async ([win, fail]) => {
    const runs = await Promise.all([
      ...win.map((g) => ['win', g, {}]), ...fail.map((g) => ['fail', g, {}]),
      ['win', 'duet', { task: 'tune' }, 'duet-keys'], ['fail', 'zap', { task: 'tune' }, 'zap-keys'],
    ].map(async ([kind, gag, opts, name]) => {
      const { stage, api } = window.scene({ kind: 'tonal', task: 'sing', ...opts });
      await window.round(api, kind === 'win' ? undefined : [['off', 0.4, 'mi'], ['close', 0.15, 'do']], 2);
      // Watched as it happens: who hangs up when, what's said, the cords and the x-ray.
      const seen = { offs: [], said: [], most: 0, wrapped: false, xray: 0 };
      new MutationObserver((recs) => {
        for (const r of recs) {
          const t = r.target;
          if (r.type === 'attributes' && t.classList?.contains('pc-off')) {
            for (const w of ['m', 'f']) if (t.classList.contains(`pc-hs-${w}`) && !seen.offs.includes(w)) seen.offs.push(w);
          }
          for (const n of r.addedNodes || []) if (n.classList?.contains('ms-bubble') && !n.classList.contains('call-bubble')) seen.said.push(n.textContent);
        }
        seen.most = Math.max(seen.most, stage.querySelectorAll('.pc-fx .ms-bubble:not(.call-bubble)').length);
        if (stage.querySelector('.pc-cord .pc-wrap')) seen.wrapped = true;
        seen.xray = Math.max(seen.xray, stage.querySelectorAll('.pc-xraying > svg.pc-xray').length);
      }).observe(stage, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
      api[kind](gag);
      return { gag: name || gag, kind, stage, seen };
    }));
    const has = (stage, sel) => !!stage.querySelector(sel);
    const n = (stage, sel) => stage.querySelectorAll(sel).length;
    const face = (stage, who) => stage.querySelector(`.pc-${who} svg`).dataset;
    // Both handsets back on their hooks, both phones whole again.
    const hungUp = (stage, seen) => seen.offs.length === 2 && has(stage, '.pc-hs-m.pc-off') && has(stage, '.pc-hs-f.pc-off')
      && !has(stage, '.pc-fbase.pc-lifted') && !has(stage, '.pc-mookie .pc-act.pc-off');
    const happy = (stage) => face(stage, 'mookie').eyes === 'happy' && face(stage, 'pal').eyes === 'happy';
    const mad = (stage) => face(stage, 'mookie').eyes === 'mad' && face(stage, 'mookie').mouth === 'grr' && face(stage, 'pal').mouth === 'grr';
    // What each gag leaves on the stage, or did on the way.
    const signs = {
      duet: (stage) => n(stage, '.pc-bird.s-call.s-on') === 3,
      'duet-keys': (stage) => n(stage, '.pc-bird.s-call.s-on') === 3 && has(stage, '.pc-mookie svg .pc-keys'),
      // "No, YOU hang up first!": one bubble each at a time.
      bye: (stage, seen) => seen.said.includes('No, YOU hang up first!') && seen.said.includes('Together! On three!') && seen.most <= 2,
      fish: (stage) => has(stage, '.pc-fx .pc-fish.pc-got.pc-eaten'),
      burst: (stage) => has(stage, '.pc-room.pc-l .pc-hole svg') && has(stage, '.pc-room.pc-r .pc-hole svg'),
      purr: (stage) => n(stage, '.pc-bird.pc-melt') === 7 && !has(stage, '.pc-wires.pc-hum'),
      kiss: (stage) => has(stage, '.pc-mookie .r-head .pc-kissmark') && n(stage, '.pc-bird.s-call.pc-swoon') === 3,
      // Both cats x-rayed, then back to themselves.
      zap: (stage, seen) => seen.xray === 2 && !has(stage, '.pc-xray, .pc-xraying') && n(stage, '.pc-bird.pc-fall') === 7,
      'zap-keys': (stage, seen) => seen.xray === 2 && !has(stage, '.pc-xray') && has(stage, '.pc-mookie svg .pc-keys'),
      goat: (stage) => has(stage, '.pc-climber img') && has(stage, '.pc-wires.pc-snapped .pc-half-l') && has(stage, '.pc-wires.pc-snapped .pc-half-r'),
      tangle: (stage, seen) => seen.wrapped && !has(stage, '.pc-wrap'),
      // The friend hangs up first, and Mookie talks on to the dial tone.
      dialtone: (stage, seen) => seen.offs[0] === 'f' && seen.said.includes('Hello? HELLO?!'),
      wrong: (stage) => has(stage, '.pc-panel.pc-out img') && n(stage, '.pc-panel') === 1,
      hold: (stage) => has(stage, '.pc-birds .pc-holdsign') && has(stage, '.pc-fx .pc-clock') && has(stage, '.pc-mookie svg.pc-bearded .r-head .pc-beard'),
    };
    const mark = ({ gag, kind, stage, seen }) => signs[gag](stage, seen) && hungUp(stage, seen) && (kind === 'win' ? happy(stage) : mad(stage));
    // Each is there by now; one at the end of a chain of timers is looked for a while longer.
    await window.wait(3.6 * window.SPB * 1000);
    const out = Object.fromEntries(await Promise.all(runs.map(async (r) => [r.gag, await window.until(() => mark(r), 4 * window.SPB * 1000)])));
    await window.wait(0.8 * window.SPB * 1000); // to the end of them all
    return out;
  }, [win, fail]);
  assert.deepEqual(marks, Object.fromEntries([...win, ...fail, 'duet-keys', 'zap-keys'].map((g) => [g, true])));
  noErrors();
});

test("none of the scene's elements picks up a style the app means for something else", async () => {
  const clash = await page.evaluate(() => {
    // The app's own rules (style.css, scenes.css), one selector at a time, filed under each
    // class they name. Rules for what every scene shares are left out: the stage, rigged cats
    // (rig, r-, m-), speech bubbles and the ms- effects (comic words, dust, photos).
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
    for (const el of document.querySelectorAll('.scene-pc [class]')) {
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

test('The Prank Caller: Rusty in disguise in a phone booth; a hit pulls a piece off, a miss gets a raspberry; beat him and his glasses are yours, or a pie comes down the line', async () => {
  const seen = await page.evaluate(async () => {
    const one = window.scene({ boss: true, kind: 'tonal', task: 'sing' });
    const two = window.scene({ boss: true, kind: 'tonal', task: 'tune' });
    const ms = window.SPB * 1000;
    const pal = one.stage.querySelector('.pc-pal');
    const head = pal.querySelector('.k-head');
    const shown = (el) => !!el && getComputedStyle(el).display !== 'none';
    const disguise = () => ['.pc-fedora', '.pc-specs', '.pc-stache'].map((s) => shown(head.querySelector(s)));
    const out = {
      friend: one.stage.dataset.friend,
      disguise: disguise(),
      cheeks: shown(head.querySelector('.pc-cheeks')),
      booth: !!one.stage.querySelector('.pc-room.pc-r.pc-street .pc-booth') && !!one.stage.querySelector('.pc-fbase svg') && !one.stage.querySelector('.pc-table-top'),
      // He rings Mookie: Rusty has his handset, Mookie's is on its hook until he picks up.
      ringing: one.stage.querySelector('.pc-hs-m').classList.contains('pc-off') && !one.stage.querySelector('.pc-hs-f').classList.contains('pc-off'),
    };
    for (const { api } of [one, two]) api.onBeat(true, window.SPB, 1);
    one.api.onCall(0, 'do', { tone: 'do', up: 0 });
    out.picked = !one.stage.querySelector('.pc-hs-m').classList.contains('pc-off');
    out.warble = pal.classList.contains('pc-warble');
    const by = (t, beats) => window.wait(t + beats * ms - performance.now());
    // Mookie's fur puffs up at the raspberry and settles again: watched as it happens.
    const fur = two.stage.querySelector('.pc-mookie svg');
    const puffs = [fur.classList.contains('furry')];
    new MutationObserver(() => { if (puffs.at(-1) !== fur.classList.contains('furry')) puffs.push(fur.classList.contains('furry')); })
      .observe(fur, { attributes: true, attributeFilter: ['class'] });
    const t0 = performance.now();
    one.api.hit();
    two.api.miss();
    await by(t0, 0.5);
    out.flew = !!one.stage.querySelector('.pc-fx .pc-flypiece') && head.querySelector('.pc-stache').classList.contains('pc-gone');
    out.razz = two.stage.querySelectorAll('.pc-birds .pc-zip.pc-razz').length > 0;
    out.puffed = (await window.until(() => puffs.length >= 3, 3 * ms)) && puffs.join() === 'false,true,false';
    one.api.hit();
    one.api.hit();
    await window.wait(0.6 * ms);
    out.bare = disguise();
    one.api.hit(); // nothing left to pull off: caught, red-cheeked
    await window.wait(0.4 * ms);
    out.caught = pal.classList.contains('pc-caught') && shown(head.querySelector('.pc-cheeks'));
    one.api.win();
    two.api.fail();
    const hung = (s) => s.querySelector('.pc-hs-m').classList.contains('pc-off') && s.querySelector('.pc-hs-f').classList.contains('pc-off');
    const face = (s, who) => s.querySelector(`.pc-${who} svg`).dataset;
    // His glasses come down the line and land on Mookie's face; both hang up happy.
    out.prize = await window.until(() => !!one.stage.querySelector('.pc-mookie .r-head .pc-worn .pc-specs-only'), 6 * ms);
    // The pie: in Mookie's face, then back down the line into Rusty's, and two cross eyes peek
    // out of each; both slam the phone down.
    out.pied = await window.until(() => !!two.stage.querySelector('.pc-mookie .r-head .pc-splat') && !!two.stage.querySelector('.pc-pal .k-head .pc-splat'), 6 * ms);
    out.peek = await window.until(() => two.stage.querySelectorAll('.pc-peek').length === 2, 3 * ms);
    out.endWin = await window.until(() => hung(one.stage) && face(one.stage, 'mookie').eyes === 'happy' && face(one.stage, 'pal').eyes === 'happy', 6 * ms);
    out.endLose = await window.until(() => hung(two.stage) && face(two.stage, 'mookie').eyes === 'mad' && face(two.stage, 'pal').mouth === 'grr', 6 * ms);
    await window.wait(0.6 * ms);
    return out;
  });
  assert.deepEqual(seen, {
    friend: 'rusty', disguise: [true, true, true], cheeks: false, booth: true, ringing: true, picked: true, warble: true,
    flew: true, razz: true, puffed: true, bare: [false, false, false], caught: true,
    prize: true, pied: true, peek: true, endWin: true, endLose: true,
  });
  noErrors();
});

test('the phone keys Play It pad: numbered push buttons in a phone, a key per note in its colour', async () => {
  const seen = await page.evaluate(() => {
    const { tunePad, toneColor } = window.P;
    const p = tunePad(window.h, { look: 'keypad', tones: ['do', 're', 'mi'], onPress: () => {} });
    document.body.append(p.el);
    const out = {
      look: p.el.classList.contains('look-keypad'),
      case: !!p.el.querySelector('.keypad-case'),
      digits: [...p.el.querySelectorAll('.tune-key .tk-digit')].map((d) => d.textContent).join(''),
      colour: getComputedStyle(p.keys.do.querySelector('.tk-body')).backgroundColor,
      want: toneColor('do'),
    };
    p.strike('re');
    out.hit = p.keys.re.classList.contains('hit');
    p.el.remove();
    return out;
  });
  const hex = (rgb) => '#' + rgb.match(/\d+/g).slice(0, 3).map((x) => Number(x).toString(16).padStart(2, '0')).join('');
  assert.equal(seen.look, true);
  assert.equal(seen.case, true);
  assert.equal(seen.digits, '123');
  assert.equal(hex(seen.colour), seen.want);
  assert.equal(seen.hit, true);
  noErrors();
});

test('the game, the workshop, the shop and the tools can find it', async () => {
  const t = await page.evaluate(() => {
    const { GAMES, KITS, HITS, TUNED, phoneCall, FRIENDS } = window.P;
    return {
      inGames: GAMES.includes(phoneCall),
      tap: HITS.includes(phoneCall.tap),
      kit: KITS['phone-call'].instrument.sound,
      tune: [phoneCall.kit.tune.sound, phoneCall.kit.tune.look],
      beep: TUNED.includes('beep'),
      modes: phoneCall.modes,
      boss: phoneCall.bossName,
      friends: FRIENDS,
    };
  });
  assert.deepEqual(t, { inGames: true, tap: true, kit: 'triangle', tune: ['beep', 'keypad'], beep: true, modes: ['tonal'], boss: 'The Prank Caller', friends: ['bindi', 'rusty'] });
  // tools/add_games.py reads each scene file's first id line and its one-line win and fail maps.
  const src = read('musician-maker/scene-phone.js');
  assert.equal(src.match(/^\s*id: '([a-z0-9-]+)',/m)[1], 'phone-call');
  const gags = (kind) => [...src.match(new RegExp(`^\\s*${kind}: \\{(.*)\\},?$`, 'm'))[1].matchAll(/(\w+): /g)].map((m) => m[1]);
  assert.deepEqual(gags('win'), ['duet', 'bye', 'fish', 'burst', 'purr', 'kiss']);
  assert.deepEqual(gags('fail'), ['zap', 'goat', 'tangle', 'dialtone', 'wrong', 'hold']);
  // Every sound it plays is one sound.js has: a recording or a synthesized one. The keys beep.
  const snd = read('musician-maker/sound.js');
  const files = snd.match(/const TOON_FILES = \[(.*)\];/)[1].match(/[a-z0-9-]+/g);
  const made = new Set([...snd.matchAll(/case '([a-z0-9-]+)':/g)].map((m) => m[1]));
  const played = [...new Set([...src.matchAll(/toon\('([a-z0-9-]+)'/g)].map((m) => m[1]))];
  assert.deepEqual(played.filter((n) => !files.includes(n) && !made.has(n)), []);
  for (const n of ['ring', 'dial', 'touchtone', 'dialtone', 'holdmusic', 'slam']) assert.ok(made.has(n), n);
  assert.match(snd, /if \(name === 'beep'\) \{ beep\(/);
  assert.match(snd, /function beep\(midi, t, dur, vol, dest\)/);
  // Its photos are credited public domain (or CC0) pictures.
  const credits = read('musician-maker/props/CREDITS.txt');
  for (const [file, what] of [['banana', /Banana \(1\)\.jpg/], ['burger-bun', /Cheeseburger\.jpg/], ['burger-base', /Cheeseburger\.jpg/], ['goat', /Oreo Goat/],
    ['bulldog', /Olde English Bulldog/], ['pigeon', /pigeon/], ['hen', /rawpixel image 3295934/], ['tarpon', /rawpixel image 6017454/]]) {
    assert.ok(fs.existsSync(new URL(`musician-maker/props/${file}.webp`, ROOT)), file);
    assert.match(credits, new RegExp(`${file}\\.webp[\\s\\S]{0,160}(?:${what.source})`), file);
  }
  // Its styles load in the app and in the workshop.
  assert.match(read('musician-maker/index.html'), /href="scene-phone\.css"/);
  assert.match(read('studio/games/index.html'), /href="\/musician-maker\/scene-phone\.css"/);
  // Beating The Prank Caller wins his disguise glasses.
  const S = await import('../musician-maker/shop.js');
  assert.deepEqual(S.BOSSES['phone-call'], { name: 'The Prank Caller', icon: '📞', game: 'Phone Call' });
  assert.deepEqual(S.howToGet(S.itemOfSlot('glasses', 'disguise')), { boss: 'phone-call', name: 'The Prank Caller', icon: '📞', game: 'Phone Call' });
  const A = await import('../musician-maker/avatar.js');
  const specs = A.itemSvg('glasses', 'disguise');
  assert.equal((specs.match(/<circle/g) || []).length >= 4 && /<ellipse/.test(specs), true);
});
