/* Text box widget: type in it in Present; letters keep to the box. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const SHOTS = process.env.SHOTS;

let browser, mock;
before(async () => {
  mock = await startMock();
  browser = await chromium.launch();
});
after(async () => {
  await browser.close();
  await mock.close();
});

async function setUp(ctx) {
  const page = await ctx.newPage();
  await page.goto(mock.base + '/404.html');
  await page.evaluate(async () => {
    const store = await import('/class/store.js');
    document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/class/class.css' }));
    const slide = () => ({ els: [{ t: 'wg', kind: 'text', x: 240, y: 190, w: 480, h: 160, sz: 36 }],
      bg: { type: 'solid', color: '#F6EBD0' }, notes: '' });
    await store.putDeck({ id: 'A', name: 'A', deck: { w: 960, h: 540, gradesSet: true, slides: [slide(), slide()] } }, true);
  });
  return page;
}

const presentA = (page) => page.evaluate(async () => {
  const store = await import('/class/store.js');
  const { present } = await import('/class/present.js');
  window.pres = present(await store.getDeck('A'), 0, () => '', null, null, { noTimings: true });
});

const fontPx = (page) => page.$eval('.present .wg-type', (n) => Math.round(parseFloat(n.style.fontSize) * 10) / 10);
const fits = (page) => page.$eval('.present .wg-type', (n) => n.scrollHeight <= n.clientHeight + 1 && n.scrollWidth <= n.clientWidth + 1);
const slideNo = (page) => page.$eval('.present', (n) => n.textContent.match(/(\d+) \/ 2/)[1]);

test('typing in Present stays in the box, and keys type instead of changing slides', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: SHOTS ? 2 : 1 });
  const page = await setUp(ctx);
  await presentA(page);
  await page.click('.present .wg-type');
  await page.keyboard.type('Bounce high, bounce low ');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press(' ');
  assert.equal(await slideNo(page), '1');
  assert.equal(await fontPx(page), 48);              // 36 pt
  await page.click('.present .wg-sizes button[title="Bigger letters"]');
  assert.equal(await fontPx(page), 53.3);
  await page.keyboard.type('bounce the ball to Shiloh. '.repeat(6));
  assert.ok(await fontPx(page) < 53.3, 'shrinks to fit');
  assert.ok(await fits(page));
  if (SHOTS) await page.screenshot({ path: SHOTS + '/text-box-present.png' });
  // Wiping it brings the chosen size back.
  await page.fill('.present .wg-type', 'Hi');
  await page.$eval('.present .wg-type', (n) => n.dispatchEvent(new Event('input')));
  assert.equal(await fontPx(page), 53.3);
  // It keeps for the sitting: away and back.
  await page.$eval('.present .wg-type', (n) => n.blur());
  await page.keyboard.press('ArrowRight');
  assert.equal(await slideNo(page), '2');
  assert.equal(await page.inputValue('.present .wg-type'), '');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await page.inputValue('.present .wg-type'), 'Hi');
  await ctx.close();
});

test('the editor adds a text box and steps its letter size', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await setUp(ctx);
  await page.evaluate(async () => {
    const store = await import('/class/store.js');
    const { openEditor } = await import('/class/editor.js');
    openEditor(await store.getDeck('A'), 0, { media: () => '', onExit: () => {} });
  });
  await page.click('.ed-canvas .wg-text');
  await page.keyboard.press('Control+Shift+Period');
  await page.waitForTimeout(800);
  const sz = await page.evaluate(async () => (await (await import('/class/store.js')).getDeck('A')).deck.slides[0].els[0].sz);
  assert.equal(sz, 40);
  await ctx.close();
});
