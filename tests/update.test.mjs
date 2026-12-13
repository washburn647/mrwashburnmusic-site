/* New version pop-up (/assets/update.js): every page loads it, the Worker answers /api/version
   with the deploy's id (open before launch too), and in Chromium, with the site's headers, the
   pop-up shows only once that id changes, waits through full screen and playing video, and
   Refresh reloads the page. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { register, createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

register('./cf-loader.mjs', import.meta.url);
const W = await import('../worker/index.js');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TAG = '<script src="/assets/update.js" defer></script>';

function pages(dir = ROOT, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || e.name === 'node_modules') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) pages(p, out);
    else if (e.name.endsWith('.html')) out.push(path.relative(ROOT, p).split(path.sep).join('/'));
  }
  return out;
}

test('every page loads the pop-up in its head', () => {
  const all = pages();
  assert.ok(all.length > 50);
  for (const f of all) {
    const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
    const head = html.slice(0, html.indexOf('</head>'));
    assert.ok(head.includes(TAG), f + ' needs ' + TAG + ' in its <head>');
  }
});

test('/api/version answers the deploy id, never cached, and is open before launch', async () => {
  const ask = (env) => W.default.fetch(new Request('https://mrwashburnmusic.com/api/version'), env, {});
  const res = await ask({ PRELAUNCH: '1', CF_VERSION_METADATA: { id: 'abc-123', tag: '', timestamp: '' } });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Cache-Control'), 'no-store');
  assert.deepEqual(await res.json(), { v: 'abc-123' });
  assert.deepEqual(await (await ask({})).json(), { v: '' });
});

let mock, browser;
before(async () => {
  mock = await startMock({ headers: true });
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  await mock?.close();
});

async function open(url) {
  const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const live = { v: 'one', asked: 0 };
  await page.route('**/api/version', (r) => {
    live.asked++;
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ v: live.v }) });
  });
  await page.goto(mock.base + url);
  await page.waitForFunction(() => window.mwmUpdate);
  return { page, live, errors };
}
const popup = (page) => page.locator('#mwm-update');

test('no pop-up until a new deploy; then Refresh reloads the page', async () => {
  const { page, live, errors } = await open('/');
  await page.evaluate(() => window.mwmUpdate.check());
  assert.equal(await popup(page).count(), 0);
  assert.ok(live.asked >= 1);

  live.v = 'two';
  await page.evaluate(() => window.mwmUpdate.check());
  await popup(page).locator('.up-box').waitFor();
  assert.equal(await popup(page).locator('.up-msg').textContent(), 'A new version is ready.');

  await page.evaluate(() => { window.stale = 1; });
  await Promise.all([page.waitForEvent('load'), popup(page).locator('.up-go').click()]);
  assert.equal(await page.evaluate(() => window.stale), undefined);
  await page.waitForFunction(() => window.mwmUpdate);
  await page.evaluate(() => window.mwmUpdate.check());
  assert.equal(await popup(page).count(), 0, 'the new page starts from the new deploy');
  assert.deepEqual(errors, []);
  await page.close();
});

test('Later hides it until the page comes back into view', async () => {
  const { page, live } = await open('/games/');
  live.v = 'two';
  await page.evaluate(() => window.mwmUpdate.check());
  await popup(page).locator('.up-box').waitFor();
  await popup(page).locator('.up-later').click();
  assert.equal(await popup(page).count(), 0);
  await page.evaluate(() => window.mwmUpdate.check());
  assert.equal(await popup(page).count(), 0);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await popup(page).locator('.up-box').waitFor();
  await page.close();
});

test('it waits while a video plays', async () => {
  const { page, live } = await open('/games/');
  await page.evaluate(() => {
    const v = document.createElement('video');
    Object.defineProperty(v, 'paused', { get: () => !!window.stopped, configurable: true });
    document.body.append(v);
  });
  live.v = 'two';
  await page.evaluate(() => window.mwmUpdate.check());
  await page.waitForTimeout(500);
  assert.equal(await popup(page).count(), 0);
  await page.evaluate(() => { window.stopped = true; });
  await popup(page).locator('.up-box').waitFor({ timeout: 6000 });
  await page.close();
});
