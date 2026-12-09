/* A Sailor Went to Sea (videos/sailor/): Kyle's clips and where things happen in them, and the
   player in Chromium, on a fast-forwarded clock: the intro, the verse step by step, the first
   choice, a jumble with its splashes, the second choice (the jumble marked "again"), Goodbye
   and the outro; and End from the middle going to the outro. */
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startMock } from './mock-server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'videos', 'sailor');
globalThis.window ??= globalThis;
await import(path.join(DIR, 'scene.js'));
await import(path.join(DIR, 'song.js'));
const S = globalThis.SAILOR;
const A = globalThis.SailorArt;

describe('the clips', () => {
  test('every part is there, each clip under 25 MiB', () => {
    for (const n of ['intro', 'step', 'choice1', 'wait1', 'fast', 'jumble', 'choice2', 'wait2', 'outro']) {
      assert.ok(S[n], n);
      const f = path.join(DIR, S[n].file);
      assert.ok(fs.existsSync(f), f);
      assert.ok(fs.statSync(f).size <= 25 * 1024 * 1024, f);
      assert.ok(S[n].dur > 1, n);
    }
    for (const n of ['wait1', 'wait2']) assert.ok(S[n].first < S[n].last && S[n].last <= S[n].dur, n);
  });

  test('the verses are in order inside their clips, with the five motions', () => {
    assert.deepEqual(S.step.verses.map((v) => v.motion), A.ORDER);
    assert.deepEqual(S.fast.verses.map((v) => v.motion), A.ORDER);
    assert.deepEqual(S.jumble.verses.map((v) => v.motion), ['all']);
    for (const n of ['step', 'fast', 'jumble']) {
      let end = 0;
      for (const v of S[n].verses) {
        assert.ok(v.at >= end && v.end > v.at && v.end <= S[n].dur, `${n} ${v.motion}`);
        end = v.end;
      }
    }
  });

  test('each splash is in a verse, in time order, on Kyle', () => {
    for (const n of ['step', 'fast', 'jumble']) {
      const { hits, verses } = S[n];
      // each verse's twelve sung motions ("sea, sea, sea" four times), one or both hands
      for (const v of verses) assert.equal(new Set(hits.filter(([t]) => t >= v.at && t <= v.end + 0.3).map(([t]) => t)).size, 12, `${n} ${v.motion}`);
      let t0 = 0;
      for (const [t, m, x, y] of hits) {
        assert.ok(t >= t0, `${n} at ${t}`); t0 = t;
        const v = verses.find((v) => t >= v.at - 0.3 && t <= v.end + 0.3);
        assert.ok(v && (v.motion === m || (v.motion === 'all' && window.SailorArt.ORDER.includes(m))), `${n} at ${t}: ${m}`);
        assert.ok(x > 0.15 && x < 0.85 && y > 0.1 && y < 0.95, `${n} at ${t}: ${x}, ${y}`);
      }
    }
  });
});

describe('the player', () => {
  let mock, browser;
  before(async () => { mock = await startMock({ headers: true }); browser = await chromium.launch(); });
  after(async () => { await browser?.close(); await mock?.close(); });

  async function open() {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|play\(\)|media|NotSupported/i.test(m.text())) errors.push(m.text()); });
    // No clips here, so each part keeps time on its own clock, and the clock is fast-forwarded.
    await page.route('**/videos/sailor/clips/*.mp4', (r) => r.abort());
    await page.clock.install();
    await page.goto(`${mock.base}/videos/sailor/`);
    await page.evaluate(() => { window.done = 0; document.addEventListener('videos:done', () => window.done++); });
    return { page, errors };
  }
  const run = (page, s) => page.clock.runFor(Math.round(s * 1000));
  const lit = (page) => page.$$eval('.port.on', (ps) => ps.map((p) => p.dataset.m));

  test('intro, step by step, a jumble, then Goodbye and the outro', async () => {
    const { page, errors } = await open();
    await page.click('#play');
    await run(page, 0.5);
    assert.ok(await page.isVisible('#skip'));
    await page.click('#skip');
    await run(page, S.step.verses[0].at + 1);
    assert.deepEqual(await lit(page), ['sea']);
    await run(page, S.step.verses[2].at - S.step.verses[0].at);
    assert.deepEqual(await lit(page), ['knee']);
    await run(page, S.step.dur - S.step.verses[2].at + S.choice1.dur + 0.5);
    assert.deepEqual(await page.$$eval('#picks button', (b) => b.map((x) => x.dataset.pick)), ['fast', 'jumble']);
    await page.click('[data-pick=jumble]', { force: true });
    await run(page, 0.5);
    assert.equal(await page.isVisible('#picks'), false);
    await run(page, S.jumble.hits[0][0] + 0.1);
    assert.deepEqual(await lit(page), A.ORDER);
    assert.ok(await page.locator('.splash').count() > 0, 'a splash');
    await run(page, S.jumble.dur - S.jumble.hits[0][0] + S.choice2.dur + 0.5);
    assert.deepEqual(await page.$$eval('#picks button', (b) => b.map((x) => x.dataset.pick)), ['fast', 'jumble', 'bye']);
    assert.equal(await page.getAttribute('[data-pick=jumble]', 'aria-label'), 'Jumble again');
    await run(page, S.wait2.last * 2);                        // they can take their time
    assert.ok(await page.isVisible('#picks'));
    await page.click('[data-pick=bye]', { force: true });
    await run(page, 0.5);
    assert.equal(await page.isVisible('#end'), false);
    await run(page, S.outro.dur + 0.5);
    assert.ok(await page.isVisible('#again'));
    assert.equal(await page.evaluate(() => window.done), 1);
    await page.click('#again');
    await run(page, 0.5);
    assert.ok(await page.isVisible('#end'));
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('End, in the middle of the fast verses, goes to the outro', async () => {
    const { page, errors } = await open();
    await page.click('#play');
    await run(page, 0.5);
    await page.click('#skip');
    await run(page, S.step.dur + S.choice1.dur + 0.5);
    await page.click('[data-pick=fast]', { force: true });
    await run(page, S.fast.verses[1].at + 0.5);
    assert.deepEqual(await lit(page), ['chop']);
    await page.click('#end');
    await run(page, 0.6);
    assert.deepEqual(await lit(page), []);
    assert.equal(await page.isVisible('#end'), false);
    await run(page, S.outro.dur + 0.5);
    assert.ok(await page.isVisible('#again'));
    assert.equal(await page.evaluate(() => window.done), 1);
    assert.deepEqual(errors, []);
    await page.close();
  });
});
