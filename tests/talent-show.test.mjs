/* Talent Show (musician-maker/scene-talent.js) in Chromium: the scene builds in each of its five
   places, puts the act the task asks for on stage, takes every call, tap and beat the game sends
   (rhythm and do re mi), and plays every win, every fail and The Heckler without an error, and
   without its class names catching the app's own styles. Plus what other files read from it: its
   id and gags (tools/add_games.py), its kit and xylophone, the boss's prize, the sounds it plays,
   and its styles in the app and the workshop. */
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
<link rel="stylesheet" href="/musician-maker/scene-talent.css">
<style>.stage-wrap { position: relative; width: 760px; height: 400px; flex: none; }</style>
</head><body><script type="module" src="/__talent.js"></script></body></html>`;
const DRIVER = `
import { talentShow, actFor } from '/musician-maker/scene-talent.js';
import { GAMES, KITS } from '/musician-maker/games.js';
import { HITS } from '/musician-maker/sound.js';
import { toneColor } from '/musician-maker/tune.js';
window.T = { talentShow, actFor, GAMES, KITS, HITS, toneColor };
window.scene = (opts = {}, w = 760, ht = 400) => {
  const wrap = document.createElement('div');
  wrap.className = 'stage-wrap';
  wrap.style.width = w + 'px';
  wrap.style.height = ht + 'px';
  const stage = document.createElement('div');
  stage.className = 'stage';
  wrap.append(stage);
  document.body.append(wrap);
  return { stage, api: talentShow.make(stage, opts) };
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
/* One round as the game plays it, at the fastest tempo: beats, a call of four notes, then the
   learner's four, a beat apart (jit: how far off each is, in beats; tone: a do re mi note).
   Resolves at the payoff. */
window.SPB = 0.42;
window.round = (api, taps = [['on', 0.02], ['on', 0.04], ['close', 0.12], ['on', 0]], tier = 1, tonal = false) => new Promise((done) => {
  /* Each call at its time in the round, with the clock reading exactly that: a busy machine runs
     timers late, and the scene places each note and tap by the clock. */
  const t0 = performance.now();
  const at = (fn, t) => setTimeout(() => { performance.now = () => t0 + t; try { fn(); } finally { delete performance.now; } }, t);
  const ms = window.SPB * 1000;
  const tones = ['do', 're', 'mi', 'do'];
  const up = { do: 0, re: 0.5, mi: 1 };
  for (let k = 0; k < 9; k++) at(() => api.onBeat(k % 2 === 0, window.SPB, tier), k * ms);
  ['du', 'du', 'de', 'du'].forEach((syl, i) => at(() => api.onCall(i, tonal ? tones[i] : syl, tonal ? { tone: tones[i], up: up[tones[i]] } : null), i * ms));
  taps.forEach(([cls, jit, tone], i) => at(() => api.onTap(tone ? { cls, tone, up: up[tone] } : { cls }), (4 + i + jit) * ms));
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
  await page.route('**/__talent.html', (r) => r.fulfill({ contentType: 'text/html', body: PAGE }));
  await page.route('**/__talent.js', (r) => r.fulfill({ contentType: 'text/javascript', body: DRIVER }));
  await page.goto(mock.base + '/__talent.html');
  await page.waitForFunction(() => window.T && window.scene);
});
after(async () => {
  await browser.close();
  await mock.close();
});
const noErrors = () => assert.deepEqual(errors.splice(0), []);

test('Talent Show builds in each of its five places, with Mr. Toby, the light board and the crowd', async () => {
  const places = await page.evaluate(async () => {
    const out = [];
    for (let k = 0; k < 5; k++) {
      const { stage, api } = window.scene();
      api.onBeat(true, window.SPB, 1);
      await window.wait(50);
      const apron = stage.querySelector('.ts-apron');
      const far = stage.querySelector('.ts-fan.far');
      out.push({
        theme: stage.dataset.theme,
        scene: stage.classList.contains('scene-ts'),
        toby: stage.querySelectorAll('.ts-toby .tt-in .googly').length,
        hat: !!stage.querySelector('.ts-toby .tt-hat'),
        board: stage.querySelector('.ts-board .tb-head').textContent,
        counts: [...stage.querySelectorAll('.tb-count')].map((c) => c.textContent).join(''),
        frame: stage.querySelectorAll('.tb-frame .fb').length,
        mookie: !!stage.querySelector('.ts-mookie svg.act-drum .dr-top'),
        far: stage.querySelectorAll('.ts-crowd .ts-fan.far').length,
        near: stage.querySelectorAll('.ts-crowd .ts-fan.near').length,
        sign: stage.querySelector('.ts-sign')?.textContent.trim() || null,
        // Two of the app's own classes once caught bits of the scene: .back (a round back
        // button) on the far row, and .flash (opacity 0) on the stage's edge lights.
        farLooksLikeAFan: getComputedStyle(far).borderRadius !== '50%' && getComputedStyle(far).width !== '44px',
        apronShows: getComputedStyle(apron).opacity === '1',
      });
    }
    return out;
  });
  assert.deepEqual(places.map((p) => p.theme).sort(), ['barn', 'club', 'gym', 'moon', 'opera']);
  const signs = { club: 'OPEN MIC', opera: null, gym: 'GO MOOKIE!', barn: 'COUNTY FAIR', moon: 'LIVE FROM THE MOON' };
  for (const p of places) {
    assert.deepEqual(p, { ...p, scene: true, toby: 2, hat: true, board: 'TALENT SHOW', counts: '1234', frame: 34, mookie: true, far: 9, near: 7, farLooksLikeAFan: true, apronShows: true });
    assert.equal(p.sign, signs[p.theme], p.theme);
  }
  noErrors();
});

test('the act is what the task asks for: the mic, the xylophone or the drum, and it changes on stage', async () => {
  const seen = await page.evaluate(async () => {
    const { actFor } = window.T;
    const out = {
      acts: [{ task: 'say' }, { kind: 'tonal', task: 'sing' }, { kind: 'tonal', task: 'tune' }, { kind: 'tonal' }, { kind: 'rhythm', task: 'tap' }, { task: 'play' }, { task: 'du' }, {}].map(actFor),
    };
    const mic = window.scene({ kind: 'rhythm', task: 'say' });
    const xylo = window.scene({ kind: 'tonal', task: 'tune' });
    const drum = window.scene({ kind: 'rhythm', task: 'tap' });
    out.made = [mic, xylo, drum].map(({ stage }) => stage.dataset.act);
    out.micHead = !!mic.stage.querySelector('svg.act-mic .mc-head');
    const bars = [...xylo.stage.querySelectorAll('svg.act-xylo .xb')];
    out.bars = bars.length;
    out.colours = bars.slice(0, 3).map((b) => b.querySelector('rect, path')?.getAttribute('fill'));
    out.want = ['do', 're', 'mi'].map(window.T.toneColor);
    // A do re mi call in a rhythm scene brings the xylophone on; a rhythm call takes it off.
    // The mic stays the mic for both.
    drum.api.onCall(0, 'do', { tone: 'do', up: 0 });
    mic.api.onCall(0, 'do', { tone: 'do', up: 0 });
    out.onTune = [drum.stage.dataset.act, mic.stage.dataset.act];
    await window.wait(500);
    drum.api.onCall(0, 'du', null);
    out.onRhythm = drum.stage.dataset.act;
    // The boss's rounds can each be a different task.
    drum.api.act({ kind: 'tonal', task: 'tune' });
    out.act1 = drum.stage.dataset.act;
    drum.api.act({ kind: 'rhythm', task: 'say' });
    out.act2 = drum.stage.dataset.act;
    await window.wait(600);
    out.oneAct = drum.stage.querySelectorAll('.ts-mookie svg .mc-head').length + drum.stage.querySelectorAll('.ts-mookie svg .xb').length;
    return out;
  });
  assert.deepEqual(seen.acts, ['mic', 'mic', 'xylo', 'xylo', 'drum', 'drum', 'drum', 'drum']);
  assert.deepEqual(seen.made, ['mic', 'xylo', 'drum']);
  assert.equal(seen.micHead, true);
  assert.equal(seen.bars, 8);
  assert.deepEqual(seen.colours, seen.want);
  assert.deepEqual(seen.onTune, ['xylo', 'mic']);
  assert.equal(seen.onRhythm, 'drum');
  assert.deepEqual([seen.act1, seen.act2], ['xylo', 'mic']);
  assert.equal(seen.oneAct, 1);
  noErrors();
});

test('each note of the call puts a bulb up, and each answer lights one: gold, silver, or red where it fell', async () => {
  const seen = await page.evaluate(async () => {
    const count = (stage) => Object.fromEntries(['call', 'on', 'close', 'off', 'tap'].map((k) => [k, stage.querySelectorAll(`.tb-bulb.${k}`).length]));
    const out = {};
    const r = window.scene();
    const going = window.round(r.api, [['on', 0.02], ['close', 0.12], ['off', 0.45], ['tap', 0]], 4);
    await window.wait(3.5 * window.SPB * 1000);
    out.calls = r.stage.querySelectorAll('.tb-bulb.call').length;
    await going;
    out.rhythm = count(r.stage);
    out.tier = r.stage.dataset.tier;
    out.lights = r.stage.querySelector('.ts-lights').classList.contains('on');
    // What else can come: a tap outside the turn, a word with a tap, and Note It's (no timing).
    for (const fb of [{ cls: 'idle' }, { cls: 'off', word: 'du!' }, {}, { word: 'de' }]) r.api.onTap(fb);
    // Do re mi: bulbs as high as their notes, in their colours; a note on the wrong bar is red
    // and sits where it was played.
    const t = window.scene({ kind: 'tonal', task: 'tune' });
    await window.round(t.api, [['on', 0.02, 'do'], ['close', 0.1, 're'], ['on', 0.02, 'do'], ['on', 0, 'do']], 2, true);
    out.tonal = count(t.stage);
    out.board = t.stage.querySelector('.ts-board').classList.contains('tonal');
    const left = t.stage.querySelector('.tb-bulb.call');
    out.left = [left.style.getPropertyValue('--up'), left.style.getPropertyValue('--c')];
    out.red = t.stage.querySelector('.tb-bulb.off').style.getPropertyValue('--up');
    out.mi = window.T.toneColor('mi');
    // The game makes each scene off the stage first, and may talk to that one for a moment.
    const off = window.T.talentShow.make(document.createElement('div'), {});
    for (let k = 0; k <= 4; k++) off.onBeat(k % 2 === 0, window.SPB, k);
    ['du', 'du', 'de', null].forEach((syl, i) => off.onCall(i, syl));
    for (const fb of [{ cls: 'on' }, { cls: 'off', word: 'du!' }, { cls: 'idle' }, {}]) off.onTap(fb);
    off.win();
    await window.wait(4 * window.SPB * 1000); // to its end, so nothing of it lands in the next test
    return out;
  });
  assert.equal(seen.calls, 4);
  assert.deepEqual(seen.rhythm, { call: 1, on: 1, close: 1, off: 1, tap: 1 });
  assert.equal(seen.tier, '4');
  assert.equal(seen.lights, true);
  assert.deepEqual(seen.tonal, { call: 1, on: 2, close: 1, off: 1, tap: 0 });
  assert.equal(seen.board, true);
  assert.deepEqual(seen.left, ['1.000', seen.mi]);
  assert.equal(seen.red, '0.000');
  noErrors();
});

test('it plays every win and every fail, and the encore in each act', async () => {
  const { win, fail } = await page.evaluate(() => {
    const { gags } = window.T.talentShow;
    return { win: Object.keys(gags.win), fail: Object.keys(gags.fail) };
  });
  assert.deepEqual(win, ['ovation', 'encore', 'trophy', 'fans', 'fireworks', 'cape']);
  assert.deepEqual(fail, ['tomatoes', 'hook', 'splat', 'fish', 'trapdoor', 'crickets']);
  const marks = await page.evaluate(async ([win, fail]) => {
    const runs = await Promise.all([
      ...win.map((g) => ['win', g, {}]), ...fail.map((g) => ['fail', g, {}]),
      ['win', 'encore', { kind: 'tonal', task: 'tune' }, 'encore-xylo'], ['win', 'encore', { task: 'say' }, 'encore-mic'],
    ].map(async ([kind, gag, opts, name]) => {
      const { stage, api } = window.scene(opts);
      if (opts.kind === 'tonal') await window.round(api, [['on', 0.02, 'do'], ['on', 0.02, 're'], ['on', 0.02, 'mi'], ['on', 0, 'do']], 1, true);
      else await window.round(api, kind === 'win' ? undefined : [['off', 0.4], ['close', 0.15]]);
      api[kind](gag);
      return { gag: name || gag, stage };
    }));
    await window.wait(4.4 * window.SPB * 1000);
    const has = (stage, sel) => !!stage.querySelector(sel);
    const n = (stage, sel) => stage.querySelectorAll(sel).length;
    // What each gag leaves on the stage.
    const signs = {
      ovation: (stage) => has(stage, '.ts-crowd.stand') && has(stage, '.ts-rose.landed'),
      encore: (stage) => has(stage, '.dr-cymbal.crash') && has(stage, '.ts-pyro.go'),
      'encore-xylo': (stage) => n(stage, '.xb.hit') === 8 && has(stage, '.ts-pyro.go'),
      'encore-mic': (stage) => n(stage, '.tb-frame .fb.popped') === 34,
      trophy: (stage) => has(stage, '.ts-trophy.held.topple') && has(stage, '.ts-mookie.ts-topple'),
      fans: (stage) => n(stage, '.ts-superfan.up.faint') === 2 && has(stage, '.ts-fansign.big.drop'),
      fireworks: (stage) => n(stage, '.ts-fw') > 40,
      cape: (stage) => has(stage, '.ts-drop.up') && stage.classList.contains('glam') && has(stage, '.ts-mookie .ts-crown') && has(stage, '.ts-mookie .ts-cape'),
      tomatoes: (stage) => n(stage, '.ts-mookie .ts-goo') >= 6 && has(stage, '.ts-mookie .ts-tomhat'),
      hook: (stage) => has(stage, '.ts-hook.yank') && has(stage, '.ts-mookie.ts-yanked') && has(stage, '.ts-tumble'),
      splat: (stage) => has(stage, '.ts-glass .ts-glass-splat.smear') && has(stage, '.ts-glass .ts-wiper.go'),
      fish: (stage) => has(stage, '.ts-herring.flop'),
      // Down the trapdoor, not into the curtain (a class they once shared).
      trapdoor: (stage) => has(stage, '.ts-toby.lever') && has(stage, '.ts-mookie.ts-falling') && n(stage, '.ts-drop') === 1,
      crickets: (stage) => has(stage, '.ts-dark.on.hole') && has(stage, '.ts-spot.thin'),
    };
    // Each is there by now; one at the end of a chain of timers is looked for a while longer.
    const out = Object.fromEntries(await Promise.all(runs.map(async ({ gag, stage }) => [gag, await window.until(() => signs[gag](stage), 4 * window.SPB * 1000)])));
    await window.wait(1.5 * window.SPB * 1000); // to the end of them all
    return out;
  }, [win, fail]);
  assert.deepEqual(marks, Object.fromEntries([...win, ...fail, 'encore-xylo', 'encore-mic'].map((g) => [g, true])));
  noErrors();
});

test("none of the scene's elements picks up a style the app means for something else", async () => {
  const clash = await page.evaluate(() => {
    // The app's own rules (style.css, scenes.css), one selector at a time, filed under each
    // class they name. Rules for what every scene shares are left out: the stage, rigged cats
    // (rig, r-, m-), googly eyes, speech bubbles and the ms- effects (comic words, light beams,
    // speed lines).
    const shared = /\.(stage|rig|googly|call-bubble|ms-[\w-]+|r-[\w-]+|m-[\w-]+|cb-[\w-]+)(?![\w-])/;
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
    // Every element of every scene made so far, wins and fails included (once, a .back made
    // the far row of the crowd into round back buttons).
    const out = new Set();
    for (const el of document.querySelectorAll('.scene-ts [class]')) {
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

test('The Heckler: hits win him over, a miss and he throws one; beat him and his crate tips onto him, or he buries Mookie', async () => {
  const seen = await page.evaluate(async () => {
    const one = window.scene({ boss: true });
    const two = window.scene({ boss: true });
    const ms = window.SPB * 1000;
    const out = {
      rusty: !!one.stage.querySelector('.ts-box .ts-rusty svg'),
      crate: !!one.stage.querySelector('.ts-box .bx-crate'),
      board: one.stage.querySelector('.tb-head').textContent,
    };
    const sign = one.stage.querySelector('.ts-sign');
    out.sign = !sign || getComputedStyle(sign).display === 'none';
    for (const { api } of [one, two]) api.onBeat(true, window.SPB, 1);
    // He heckles the call.
    one.api.onCall(0, 'du', null);
    out.callBulbs = one.stage.querySelectorAll('.tb-bulb.call').length;
    one.api.hit();
    two.api.miss();
    await window.wait(0.5 * ms);
    out.thrown = !!two.stage.querySelector('.ts-tomato');
    await window.wait(0.9 * ms);
    // The tomato lands on him at the end of a chain of timers.
    out.hitMookie = await window.until(() => two.stage.querySelectorAll('.ts-mookie .ts-goo').length, 2 * ms);
    one.api.hit();
    one.api.hit();
    one.api.hit(); // three is all the hearts there are
    out.warm = one.stage.querySelector('.ts-box').dataset.warm;
    await window.wait(0.4 * ms);
    one.api.win();
    two.api.fail();
    await window.wait(2.6 * ms);
    const rusty = one.stage.querySelector('.ts-rusty');
    out.buried = one.stage.querySelector('.ts-box').classList.contains('buried') && one.stage.querySelector('.bx-crate').classList.contains('tip');
    // His feet don't poke out under the box when he sinks into the tomatoes.
    out.clipped = getComputedStyle(rusty).clipPath !== 'none';
    out.dumped = await window.until(() => !!two.stage.querySelector('.bx-crate.dump') && !!two.stage.querySelector('.ts-mookie.buried'), 2 * ms);
    // The heap lands on Mookie, who stands left of centre to leave room for the box.
    const heap = two.stage.querySelector('.ts-heap').getBoundingClientRect();
    const cat = two.stage.querySelector('.ts-mookie').getBoundingClientRect();
    out.onHim = Math.abs((heap.left + heap.right) / 2 - (cat.left + cat.right) / 2) < 760 * 0.03;
    await window.wait(1.4 * ms);
    return out;
  });
  assert.deepEqual(seen, {
    rusty: true, crate: true, board: 'THE HECKLER', sign: true, callBulbs: 1, thrown: true, hitMookie: 1, warm: '3',
    buried: true, clipped: true, dumped: true, onHim: true,
  });
  noErrors();
});

test('the game, the workshop, the shop and the tools can find it', async () => {
  const t = await page.evaluate(() => {
    const { GAMES, KITS, HITS, talentShow } = window.T;
    return {
      inGames: GAMES.includes(talentShow),
      tap: HITS.includes(talentShow.tap),
      kit: KITS['talent-show'].instrument.sound,
      tune: [talentShow.kit.tune.sound, talentShow.kit.tune.look],
      modes: talentShow.modes,
      boss: talentShow.bossName,
    };
  });
  assert.deepEqual(t, { inGames: true, tap: true, kit: 'conga', tune: ['xylophone', 'xylophone'], modes: ['rhythm', 'tonal'], boss: 'The Heckler' });
  // tools/add_games.py reads each scene file's first id line and its one-line win and fail maps.
  const src = read('musician-maker/scene-talent.js');
  assert.equal(src.match(/^\s*id: '([a-z0-9-]+)',/m)[1], 'talent-show');
  const gags = (kind) => [...src.match(new RegExp(`^\\s*${kind}: \\{(.*)\\},?$`, 'm'))[1].matchAll(/(\w+): /g)].map((m) => m[1]);
  assert.deepEqual(gags('win'), ['ovation', 'encore', 'trophy', 'fans', 'fireworks', 'cape']);
  assert.deepEqual(gags('fail'), ['tomatoes', 'hook', 'splat', 'fish', 'trapdoor', 'crickets']);
  // Every sound it plays is one sound.js has: a recording or a synthesized one.
  const snd = read('musician-maker/sound.js');
  const files = snd.match(/const TOON_FILES = \[(.*)\];/)[1].match(/[a-z0-9-]+/g);
  const made = new Set([...snd.matchAll(/case '([a-z0-9-]+)':/g)].map((m) => m[1]));
  const played = [...new Set([...src.matchAll(/toon\('([a-z0-9-]+)'/g)].map((m) => m[1]))];
  assert.deepEqual(played.filter((n) => !files.includes(n) && !made.has(n)), []);
  // The run tells each scene its task, so the act fits (and between the boss's rounds).
  const main = read('musician-maker/main.js');
  assert.match(main, /kind: item\.kind, task: item\.task/);
  assert.match(main, /api\.act\?\.\(\{ kind: item\.kind, task: item\.task \}\)/);
  // Mr. Toby is a credited public domain photo.
  assert.ok(fs.existsSync(new URL('musician-maker/props/toby.webp', ROOT)));
  assert.match(read('musician-maker/props/CREDITS.txt'), /toby\.webp .*Toby jug/);
  // Its styles load in the app and in the workshop.
  assert.match(read('musician-maker/index.html'), /href="scene-talent\.css"/);
  assert.match(read('studio/games/index.html'), /href="\/musician-maker\/scene-talent\.css"/);
  // Beating The Heckler wins the blue ribbon.
  const S = await import('../musician-maker/shop.js');
  assert.deepEqual(S.BOSSES['talent-show'], { name: 'The Heckler', icon: '🍅', game: 'Talent Show' });
  assert.deepEqual(S.howToGet(S.itemOfSlot('neck', 'ribbon')), { boss: 'talent-show', name: 'The Heckler', icon: '🍅', game: 'Talent Show' });
  const A = await import('../musician-maker/avatar.js');
  assert.match(A.itemSvg('neck', 'ribbon'), /<circle/);
});
