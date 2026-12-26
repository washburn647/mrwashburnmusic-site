/* Balloon Dance (videos/balloon-dance/): each round is one of Kyle's filmed balloons, whole (its
   pumps, then the pop or the let-go); and the music waits for the intro to
   finish (Kyle: starting it on Play made the intro stutter). */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'videos', 'balloon-dance');
const box = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(DIR, 'clips.js'), 'utf8'), box);
const B = box.window.BALLOON;

test('every round is a whole balloon: pumps, then a pop or a let-go', () => {
  assert.equal(B.rounds.length, 14);
  for (const r of B.rounds) {
    const name = r.file;
    assert.ok(fs.existsSync(path.join(DIR, r.file)), name);
    assert.ok(r.pumps.length >= 3, `${name}: pumps`);
    let t = 0;
    for (const [at, len, big] of r.pumps) {
      assert.ok(at >= t && len > 0 && typeof big === 'boolean', `${name}: pump at ${at}`);
      t = at + 0.1;
    }
    assert.ok(t < r.at && r.at < r.dur, `${name}: the pumps come before the ${r.end}`);
    if (r.end === 'untie') assert.ok(r.at < r.fly[0] && r.fly[0] < r.fly[1] && r.fly[1] <= r.dur, `${name}: fly`);
    else assert.equal(r.end, 'pop', name);
  }
  // both kinds of pump and both endings are there
  const pumps = B.rounds.flatMap((r) => r.pumps);
  assert.ok(pumps.filter((p) => p[2]).length > 20 && pumps.filter((p) => !p[2]).length > 20);
  assert.deepEqual([...new Set(B.rounds.map((r) => r.end))].sort(), ['pop', 'untie']);
  for (const k of ['intro', 'outro', 'idle']) assert.ok(fs.existsSync(path.join(DIR, B[k].file)), k);
});

let browser, mock;
before(async () => {
  mock = await startMock({ headers: true });
  browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
});
after(async () => {
  await browser?.close();
  await mock?.close();
});

test('the music waits for the intro, then starts with the first round', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${mock.base}/videos/balloon-dance/`);
  await page.click('#play');
  await page.waitForSelector('#skip:not(.hide)');
  await page.waitForTimeout(1500);
  assert.equal(await page.evaluate(() => document.getElementById('music').paused), true, 'quiet in the intro');
  // Its words as they come: where the page is slow, the first pump may have had its own by the time they're read.
  await page.evaluate(() => { const word = document.getElementById('word'); window.words = []; new MutationObserver(() => window.words.push(word.textContent)).observe(word, { childList: true }); });
  await page.click('#skip');
  await page.waitForFunction(() => !document.getElementById('music').paused, null, { timeout: 5000 });
  assert.match(await page.evaluate(() => window.words[0]), /Start small!/);
  assert.deepEqual(errors, []);
  await page.close();
});
