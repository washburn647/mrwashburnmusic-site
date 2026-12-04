/* Radio (radio/): Reset to Kyle's picks puts his picks back on the dial, and only them, after a
   second tap. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const lib = JSON.parse(fs.readFileSync(new URL('../radio/stations.json', import.meta.url), 'utf8'));
const pickNames = lib.picks.map((id) => lib.stations.find((s) => s.id === id).name).sort();

let mock, browser;
before(async () => { mock = await startMock({ headers: true }); browser = await chromium.launch(); });
after(async () => { await browser?.close(); await mock?.close(); });

test('Reset to Kyle’s picks', async () => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/^https:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await page.goto(mock.base + '/radio/');
  await page.click('#open');
  await page.waitForSelector('#reset:not([hidden])');
  const names = () => page.$$eval('#stations .n', (l) => l.map((n) => n.value).sort());
  assert.deepEqual(await names(), pickNames);

  await page.click('#stations li .rm');
  await page.click('details.own summary');
  await page.fill('#add input[name=url]', 'https://example.com/stream');
  await page.click('#add .pill');
  await page.click('#open');
  assert.notDeepEqual(await names(), pickNames);

  await page.click('#reset');
  assert.notDeepEqual(await names(), pickNames, 'one tap changes nothing');
  await page.click('#reset');
  assert.deepEqual(await names(), pickNames);

  await page.reload();
  await page.click('#open');
  await page.waitForSelector('#reset:not([hidden])');
  assert.deepEqual(await names(), pickNames, 'and it stays that way');
  assert.deepEqual(errors, []);
  await ctx.close();
});
