/* The rigged cats (musician-maker/rig.js, cats.js) on a slow device: at 30 and at 20 frames a
   second their springs hold steady. Once, one big step a frame sent the stiffest of them (the
   reach) flying: the reaching arm swung wider every frame until it was off the page, then gone
   (NaN), on an iPad at 30 frames a second or a busy machine. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const PAGE = `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="/musician-maker/scenes.css">
<link rel="stylesheet" href="/musician-maker/scene-supper.css">
</head><body><script type="module" src="/__rigs.js"></script></body></html>`;
const DRIVER = `
import { rigMookie } from '/musician-maker/rig.js';
import { rigCat } from '/musician-maker/cats.js';
window.R = { rigMookie, rigCat };
`;

let browser, mock, page;
const errors = [];
before(async () => {
  mock = await startMock();
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 900, height: 500 } });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.route('**/__rigs.html', (r) => r.fulfill({ contentType: 'text/html', body: PAGE }));
  await page.route('**/__rigs.js', (r) => r.fulfill({ contentType: 'text/javascript', body: DRIVER }));
  await page.goto(mock.base + '/__rigs.html');
  await page.waitForFunction(() => window.R);
});
after(async () => {
  await browser.close();
  await mock.close();
});

for (const fps of [30, 20]) {
  test(`at ${fps} frames a second, Mookie, Bindi and Rusty reach and come back without their arms flying off`, async () => {
    const seen = await page.evaluate(async (fps) => {
      // Frames at the device's pace, whatever this machine's own.
      const real = window.requestAnimationFrame;
      window.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 1000 / fps);
      const cats = [window.R.rigMookie(), window.R.rigCat('bindi'), window.R.rigCat('rusty')];
      cats.forEach((c, k) => {
        Object.assign(c.el.style, { left: `${20 + k * 290}px`, top: '60px', width: '240px' });
        document.body.append(c.el);
        c.start?.();
      });
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      await wait(300);
      // A reach a beat for a while, to the far corners, as the games do.
      for (let k = 0; k < 8; k++) {
        cats.forEach((c) => c.reach(k % 2 ? 880 : 0, k % 3 ? 480 : 0, 0.12));
        await wait(180);
      }
      await wait(1500);
      // Every number in every arm and paw is a number, and the arms are back by their sides.
      const out = cats.map((c) => {
        const svg = c.el.querySelector('svg');
        const attrs = [...svg.querySelectorAll('.r-arm, .k-arm, .r-paw, .k-paw')].map((e) => e.getAttribute('d') || e.getAttribute('transform') || '');
        const nums = attrs.join(' ').match(/-?[\d.]+(?:e[+-]?\d+)?|NaN|Infinity/g) || [];
        return { drawn: attrs.length >= 4, sane: nums.length > 0 && nums.every((x) => Number.isFinite(Number(x)) && Math.abs(Number(x)) < 400) };
      });
      cats.forEach((c) => c.el.remove());
      window.requestAnimationFrame = real;
      return out;
    }, fps);
    assert.deepEqual(seen, [{ drawn: true, sane: true }, { drawn: true, sane: true }, { drawn: true, sane: true }]);
    assert.deepEqual(errors.splice(0), []);
  });
}
