/* The public Notation Station and Kyle's own (studio/notation): told apart by name, and the public one's tunes in this browser
   brought over to his (studio/notation/public.js). The tunes here are made up. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
let browser, mock;
before(async () => { mock = await startMock({ headers: true }); browser = await chromium.launch(); });
after(async () => { await browser?.close(); await mock?.close(); });

async function page(size = { width: 1100, height: 760 }) {
  const p = await (await browser.newContext({ viewport: size })).newPage(), errors = [];
  p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => errors.push(e.message));
  return Object.assign(p, { errors });
}
/* Tunes on the public page: [id, title, anything else on its record]. */
const write = (p, some) => p.evaluate(async (some) => {
  const T = await import('/notation/tune.js'), s = (await import('/notation/store.js')).store('mwm-tunes');
  for (const [id, title, more] of some) { const tune = T.newTune({ title }); T.write(tune, { m: 0, i: 0 }, { d: 48, p: [{ n: 36, a: 0 }] }); await s.put({ id, tune, created: 1, ...more }); }
}, some);
const theirs = (p) => p.evaluate(async () => (await (await import('/notation/store.js')).store('mwm-tunes').all()).map((r) => r.tune.title).sort());
const titles = (p) => p.locator('.nt-list li > a > span:first-child').allTextContents();
const bring = (p) => p.getByRole('button', { name: /^Bring over/ });

test('the studio’s is called Mr. Washburn Notation Station, and brings over the public page’s tunes once', async () => {
  const p = await page();
  await p.goto(`${mock.base}/studio/notation/`);
  assert.equal(await p.textContent('h1'), 'Mr. Washburn Notation Station');
  assert.equal(await p.textContent('.studio-nav [aria-current="page"]'), '🎼Mr. Washburn Notation Station');
  assert.equal(await p.getAttribute('.studio-nav .sn-apps a', 'title'), 'Notation Station');
  assert.equal(await bring(p).count(), 0);

  await write(p, [['a', 'Oak'], ['b', 'Ash'], ['c', 'Homework', { task: { ask: 'Write' } }]]);
  await p.reload();
  assert.equal(await bring(p).textContent(), 'Bring over 2 public tunes');
  await bring(p).click();
  await p.waitForSelector('.nt-list li');
  assert.deepEqual(await titles(p), ['Ash', 'Oak']);
  assert.equal(await p.textContent('.status'), 'Brought over 2 tunes');
  assert.equal(await bring(p).count(), 0);
  assert.deepEqual(await theirs(p), ['Ash', 'Homework', 'Oak']);

  // Deleted here, one isn't offered again; changed there, one is, as another tune.
  await p.evaluate(async () => { const s = await import('/notation/store.js'); await s.remove((await s.all()).find((r) => r.tune.title === 'Oak').id); });
  await write(p, [['b', 'Ash again']]);
  await p.reload();
  await bring(p).click();
  await p.waitForFunction(() => document.querySelectorAll('.nt-list li').length === 2);
  assert.deepEqual(await titles(p), ['Ash again', 'Ash']);
  assert.deepEqual(p.errors, []);
  await p.context().close();
});

test('a long title on a public tile isn’t cut off by the buttons in its corner', async () => {
  const p = await page();
  await p.goto(`${mock.base}/notation/`);
  await write(p, [['a', 'Seven Yellow Buttons on My Grandmother'], ['b', 'The Long Way Home']]);
  await p.goto(`${mock.base}/notation/#tunes`);
  await p.reload();
  await p.waitForSelector('.tiles .again');
  assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.tiles li:not(.begin)')].flatMap((li) => {
    const name = li.querySelector('strong').getBoundingClientRect();
    return [...li.querySelectorAll('button')].map((b) => [getComputedStyle(b).backgroundColor, (b.querySelector('svg') || { getBoundingClientRect: () => ({ top: name.bottom }) }).getBoundingClientRect().top >= name.bottom - 1]);
  })), Array(4).fill(['rgba(0, 0, 0, 0)', true]));
  await p.context().close();
});
