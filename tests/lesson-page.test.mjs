/* A lesson page (lesson/lesson.js) on a phone, with the site's headers: a long word or a pasted
   link in what Kyle writes (the name, an item's title and details, the note) wraps instead of
   running off the side. */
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

test('on a phone, long words and pasted links in a lesson wrap instead of running off', async () => {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(mock.base + '/lesson/');
  const long = 'https://example.org/' + 'averyveryverylongword'.repeat(6);
  const hash = await page.evaluate(async (long) => (await import('/lesson/codec.js')).encodeLesson({
    v: 1, n: 'Supercalifragilisticexpialidocious', d: '2026-12-18', m: long,
    t: [[long, long, 'https://example.org/'], ['Five finger scale', 'Slowly, then faster', '']],
  }), long);
  await page.goto(mock.base + '/lesson/#' + hash);
  await page.waitForSelector('.items li');
  assert.equal(await page.locator('.items li').count(), 2);
  assert.equal(await page.textContent('p.note'), long);
  const out = await page.evaluate(() => [...document.querySelectorAll('main *')].filter((x) => x.getBoundingClientRect().right > innerWidth + 1)
    .map((x) => x.className || x.tagName));
  assert.deepEqual(out, []);
  assert.ok(await page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  await ctx.close();
});
