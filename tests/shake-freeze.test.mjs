/* Shake and Freeze (videos/shake-freeze/): every part Kyle names is on Wiggles, tappable where it
   is drawn, and the player in Chromium: a pick says the part, shakes, freezes and comes back to
   pick again; ? picks one; End plays the goodbye and the big freeze, and says videos:done. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

let browser, mock;
before(async () => {
  mock = await startMock({ headers: true });
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  await mock?.close();
});

async function open() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|play\(\)|media|NotSupported/i.test(m.text())) errors.push(m.text()); });
  // only the short shakes, so a round is quick
  await page.route('**/videos/shake-freeze/song.js', async (route) => {
    const r = await route.fetch();
    route.fulfill({ response: r, body: (await r.text()) + '\nSHAKE.shakes = SHAKE.shakes.filter((s) => s.hit < 1.5);\n' });
  });
  await page.addInitScript(() => document.addEventListener('videos:done', () => { window.doneSaid = true; }));
  await page.goto(`${mock.base}/videos/shake-freeze/`);
  await page.click('#play');
  await page.waitForSelector('#skip:not(.hide)');
  await page.click('#skip');
  await page.waitForSelector('#rand:not(.hide)');
  return { page, errors };
}

test('every part is on Wiggles, and a tap where it is drawn picks it', async () => {
  const { page, errors } = await open();
  const parts = await page.evaluate(() => window.ShakeFigure.PARTS);
  const named = await page.evaluate(() => Object.keys(window.SHAKE.names.parts));
  assert.deepEqual([...parts].sort(), [...named].sort(), 'a name for every part, and a part for every name');
  for (const p of parts.filter((x) => x !== 'body')) {
    const got = await page.evaluate((p) => {
      return [...document.querySelectorAll(`#fig .hit[data-part="${p}"]`)].map((el) => {
        // somewhere on it (a grid of points) taps it, not a part drawn over it
        const r = el.getBoundingClientRect();
        let n = 0;
        for (let i = 1; i < 6; i++) for (let j = 1; j < 6; j++) {
          if (document.elementFromPoint(r.left + r.width * i / 6, r.top + r.height * j / 6)?.closest('[data-part]')?.dataset.part === p) n++;
        }
        return n >= 3 ? p : `only ${n} of 25 points`;
      });
    }, p);
    assert.ok(got.length && got.some((g) => g === p), `${p}: ${got}`);
  }
  assert.deepEqual(errors, []);
  await page.close();
});

test('a pick: Kyle says it, they shake, FREEZE, then pick again', async () => {
  const { page, errors } = await open();
  assert.equal(await page.isVisible('#prompt'), true, 'their turn says so');
  const at = await page.evaluate(() => { const r = document.querySelector('#fig .hit[data-part="elbows"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await page.mouse.click(at[0], at[1]);
  assert.equal(await page.textContent('#word'), 'Elbows');
  assert.equal(await page.isVisible('#prompt'), false);
  assert.equal(await page.isVisible('#rand'), false);
  await page.waitForSelector('#freezeword:not(.hide)', { timeout: 15000 });
  assert.equal(await page.locator('#fig .ice:not(.hide)').count(), 1);
  const n = await page.locator('#count span').count();
  assert.ok(n >= 1 && n <= 4, `${n} shakes`);
  await page.waitForSelector('#rand:not(.hide)', { timeout: 40000 });
  assert.equal(await page.isVisible('#word'), false);
  // ? lands on a part, not the one just shaken
  await page.click('#rand');
  await page.waitForFunction(() => !document.getElementById('word').classList.contains('hide'), null, { timeout: 8000 });
  assert.notEqual(await page.textContent('#word'), 'Elbows');
  assert.deepEqual(errors, []);
  await page.close();
});

test('End: the goodbye, the big freeze, and videos:done', async () => {
  const { page, errors } = await open();
  await page.click('#end');
  assert.equal(await page.isVisible('#end'), false);
  assert.equal(await page.isVisible('#rand'), false);
  await page.waitForSelector('#again:not(.hide)', { timeout: 30000 });
  assert.equal(await page.isVisible('#freezeword.big'), true);
  assert.equal(await page.evaluate(() => window.doneSaid), true);
  await page.click('#again');
  await page.waitForSelector('#rand:not(.hide)');
  assert.equal(await page.isVisible('#finish'), false);
  assert.deepEqual(errors, []);
  await page.close();
});
