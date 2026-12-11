/* Sub notes: written per slide in the class editor, shown behind a ? only in the sub view. */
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
    const box = (t) => ({ t: 'sp', x: 180, y: 200, w: 600, h: 120, geom: 'rect',
      text: { anchor: 'ctr', ins: [10, 6, 10, 6], wrap: true, paras: [{ algn: 'ctr', runs: [{ t, sz: 54 }] }] } });
    const slide = (t) => ({ els: [box(t)], bg: { type: 'solid', color: '#F6EBD0' }, notes: '' });
    await store.putDeck({ id: 'A', name: 'A', deck: { w: 960, h: 540, gradesSet: true,
      slides: [slide('Bounce High'), slide('Snail Snail')] } }, true);
  });
  return page;
}

const editSlide = (page, at) => page.evaluate(async (n) => {
  const store = await import('/class/store.js');
  const { openEditor } = await import('/class/editor.js');
  openEditor(await store.getDeck('A'), n, { media: () => '', onExit: () => {} });
}, at);

const presentA = (page, opts) => page.evaluate(async (o) => {
  const store = await import('/class/store.js');
  const { present } = await import('/class/present.js');
  window.pres = present(await store.getDeck('A'), 0, () => '', null, null, { noTimings: true, ...o });
}, opts);

test('the editor saves a sub note on its slide', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: SHOTS ? 2 : 1 });
  const page = await setUp(ctx);
  await editSlide(page, 0);
  await page.fill('.ed-subnote', 'Sing it twice, then pass the ball.');
  await page.waitForTimeout(800);
  if (SHOTS) await page.screenshot({ path: SHOTS + '/editor-sub-note.png' });
  const notes = await page.evaluate(async () => {
    const store = await import('/class/store.js');
    return (await store.getDeck('A')).deck.slides.map((s) => s.subNote || null);
  });
  assert.deepEqual(notes, ['Sing it twice, then pass the ball.', null]);
  await page.locator('.ed-slide').nth(1).click();
  assert.equal(await page.inputValue('.ed-subnote'), '');
  await page.locator('.ed-slide').nth(0).click();
  assert.equal(await page.inputValue('.ed-subnote'), 'Sing it twice, then pass the ball.');
  await ctx.close();
});

test('the sub view shows the ? only on slides with a note, and it opens the note', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: SHOTS ? 2 : 1 });
  const page = await setUp(ctx);
  await page.evaluate(async () => {
    const store = await import('/class/store.js');
    const rec = await store.getDeck('A');
    rec.deck.slides[0].subNote = 'Sing it twice.\nThen pass the ball around the circle.';
    await store.putDeck(rec, true);
  });
  await presentA(page, { subNotes: true });
  const q = page.locator('.present .sub-q');
  const pop = page.locator('.present .sub-pop');
  assert.ok(await q.isVisible());
  assert.ok(!(await pop.isVisible()));
  await q.click();
  assert.ok(await pop.isVisible());
  assert.equal(await pop.textContent(), 'Sing it twice.\nThen pass the ball around the circle.');
  if (SHOTS) await page.screenshot({ path: SHOTS + '/sub-view-note-open.png' });
  await page.keyboard.press('Escape');
  assert.ok(!(await pop.isVisible()));
  assert.equal(await page.locator('.present').count(), 1);   // Escape closed the note, not Present
  await q.click();
  await page.keyboard.press('ArrowRight');
  assert.ok(!(await q.isVisible()));
  assert.ok(!(await pop.isVisible()));
  await page.evaluate(() => window.pres.close());
  await presentA(page, {});
  assert.equal(await page.locator('.present .sub-q').count(), 0);   // Kyle's own Present has none
  await ctx.close();
});
