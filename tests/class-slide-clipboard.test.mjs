/* Copying slides in the class editor (class/editor.js): within a deck and into another. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

let browser, mock;
before(async () => {
  mock = await startMock();
  browser = await chromium.launch();
});
after(async () => {
  await browser.close();
  await mock.close();
});

/* Two decks: A (slides a0 a1 a2, a0 links to a1, a1 to a2) and B (b0 b1). */
async function setUp(ctx) {
  const page = await ctx.newPage();
  await page.goto(mock.base + '/404.html');
  await page.evaluate(async () => {
    const store = await import('/class/store.js');
    const { openEditor } = await import('/class/editor.js');
    document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/class/class.css' }));
    const box = (t, link) => ({ t: 'sp', x: 100, y: 100, w: 300, h: 80, geom: 'rect', ...(link ? { link } : {}),
      text: { anchor: 't', ins: [10, 6, 10, 6], wrap: true, paras: [{ algn: 'l', runs: [{ t, sz: 28 }] }] } });
    const slide = (t, link) => ({ els: [box(t, link)], bg: { type: 'solid', color: '#ffffff' }, notes: '', gid: 'g' + t });
    const deck = (slides) => ({ w: 960, h: 540, gradesSet: true, slides });
    await store.putDeck({ id: 'A', name: 'A', deck: deck([slide('a0', { slide: 1 }), slide('a1', { slide: 2 }), slide('a2')]) }, true);
    await store.putDeck({ id: 'B', name: 'B', deck: deck([slide('b0'), slide('b1')]) }, true);
    window.edit = async (id, at) => {
      if (window.closeEd) await window.closeEd();
      const rec = await store.getDeck(id);
      await new Promise((resolve) => {
        openEditor(rec, at, { media: () => '', onExit: () => {} });
        resolve();
      });
      window.closeEd = () => document.querySelector('.editor') && new Promise((r) => {
        location.hash = '#/x' + Math.random();
        setTimeout(r, 300);
      });
    };
    window.texts = async (id) => {
      const rec = await store.getDeck(id);
      return rec.deck.slides.map((s) => ({ t: s.els[0].text.paras[0].runs[0].t, link: s.els[0].link || null, gid: s.gid || null }));
    };
  });
  return page;
}

const strip = (page, n, mods) => page.locator('.ed-slide').nth(n).click({ modifiers: mods });
const saved = async (page, id) => { await page.waitForTimeout(800); return page.evaluate((d) => window.texts(d), id); };

test('Ctrl+C and Ctrl+V copy a slide within a deck', async () => {
  const ctx = await browser.newContext();
  const page = await setUp(ctx);
  await page.evaluate(() => window.edit('A', 0));
  await strip(page, 1);
  await page.keyboard.press('Control+c');
  await strip(page, 2);
  await page.keyboard.press('Control+v');
  const s = await saved(page, 'A');
  assert.deepEqual(s.map((x) => x.t), ['a0', 'a1', 'a2', 'a1']);
  assert.deepEqual(s[0].link, { slide: 1 });
  assert.deepEqual(s[3].link, { slide: 2 });           // the copy still goes to a2
  assert.equal(s[3].gid, null);
  await ctx.close();
});

test('slides picked in one deck paste into another, links kept', async () => {
  const ctx = await browser.newContext();
  const page = await setUp(ctx);
  await page.evaluate(() => window.edit('A', 0));
  await strip(page, 0);
  await strip(page, 1, ['Shift']);
  await page.keyboard.press('Control+c');
  await page.evaluate(() => window.edit('B', 0));
  await strip(page, 0);
  await page.keyboard.press('Control+v');
  const s = await saved(page, 'B');
  assert.deepEqual(s.map((x) => x.t), ['b0', 'a0', 'a1', 'b1']);
  assert.deepEqual(s[1].link, { slide: 2 });            // a0 -> the pasted a1
  assert.deepEqual(s[2].link, { deck: 'A', slide: 2 }); // a1 -> a2, back in deck A
  await ctx.close();
});

test('the strip buttons copy and paste into a deck open in another tab', async () => {
  const ctx = await browser.newContext();
  const one = await setUp(ctx);
  await one.evaluate(() => window.edit('A', 2));
  await one.locator('button[title^="Copy slide"]').click();
  const two = await ctx.newPage();
  await two.goto(mock.base + '/404.html');
  await two.evaluate(async () => {
    const store = await import('/class/store.js');
    const { openEditor } = await import('/class/editor.js');
    document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/class/class.css' }));
    await new Promise((r) => setTimeout(r, 300));
    openEditor(await store.getDeck('B'), 1, { media: () => '', onExit: () => {} });
    window.texts = async (id) => (await store.getDeck(id)).deck.slides.map((s) => ({ t: s.els[0].text.paras[0].runs[0].t }));
  });
  await two.locator('button[title^="Paste slide"]').click();
  const s = await saved(two, 'B');
  assert.deepEqual(s.map((x) => x.t), ['b0', 'b1', 'a2']);
  await ctx.close();
});

test('Ctrl+X moves a slide, and its links follow', async () => {
  const ctx = await browser.newContext();
  const page = await setUp(ctx);
  await page.evaluate(() => window.edit('A', 0));
  await strip(page, 0);
  await page.keyboard.press('Control+x');
  await strip(page, 1);
  await page.keyboard.press('Control+v');
  const s = await saved(page, 'A');
  assert.deepEqual(s.map((x) => x.t), ['a1', 'a2', 'a0']);
  assert.deepEqual(s[2].link, { slide: 0 });            // a0 -> a1
  assert.deepEqual(s[0].link, { slide: 1 });            // a1 -> a2
  await ctx.close();
});

test('with a picture selected, Ctrl+C still copies the picture', async () => {
  const ctx = await browser.newContext();
  const page = await setUp(ctx);
  await page.evaluate(() => window.edit('B', 0));
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Control+c');
  const kind = await page.evaluate(() => JSON.parse(localStorage.getItem('class.clip')).kind);
  assert.equal(kind, 'els');
  await ctx.close();
});
