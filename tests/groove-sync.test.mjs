/* Groove Lab's grooves in the cloud (studio/groove/book.js, studio/sync.js, recordsApi in
   worker/index.js): the Worker keeps them only for Kyle's login, and his PC and iPad (two
   Chromium profiles) end up with the same ones, also when both changed the same groove, and when
   a device has grooves from before sync existed. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire, register } from 'node:module';
import { startMock, fixed } from './mock-server.mjs';

register('./cf-loader.mjs', import.meta.url);
const W = await import('../worker/index.js');
const { chromium } = createRequire(import.meta.url)('playwright');

/* R2, in memory. */
function memBucket() {
  const m = new Map();
  return {
    m,
    async get(k) { const o = m.get(k); return o && { body: o.body, customMetadata: o.customMetadata }; },
    async head(k) { const o = m.get(k); return o && { customMetadata: o.customMetadata }; },
    async put(k, body, opts = {}) { m.set(k, { body: String(body), customMetadata: opts.customMetadata || {} }); },
    async delete(keys) { for (const k of [].concat(keys)) m.delete(k); },
    async list({ prefix = '' } = {}) {
      const objects = [...m.keys()].filter((k) => k.startsWith(prefix)).sort().map((key) => ({ key, customMetadata: m.get(key).customMetadata }));
      return { objects, truncated: false };
    },
  };
}

test('the Worker: grooves need the studio login, and have a place of their own', async () => {
  const env = { ACCESS_TEAM: 'example.cloudflareaccess.com', ACCESS_AUD: 'studio-aud', CLASS_FILES: memBucket() };
  const ask = (path, init) => W.default.fetch(new Request(`https://mrwashburnmusic.com/studio/api/grooves/${path}`, init), env, {});
  assert.equal((await ask('state')).status, 401);
  assert.equal((await ask('grooves/basic?u=5', { method: 'PUT', body: '{"id":"basic"}' })).status, 401);
  assert.equal(env.CLASS_FILES.m.size, 0);
  const put = (id) => W.recordsApi(new Request(`https://mrwashburnmusic.com/studio/api/grooves/grooves/${id}?u=5`, { method: 'PUT', body: JSON.stringify({ id }) }),
    env.CLASS_FILES, W.RECORDS.grooves, ['grooves', id]);
  assert.equal((await put('basic')).status, 200);
  assert.equal((await put('.order')).status, 200);
  assert.deepEqual([...env.CLASS_FILES.m.keys()], ['studio/grooves/basic', 'studio/grooves/.order']);
});

const game = () => fixed('musician-maker/grooves.json').grooves;
let browser, mock;
const errors = [];
before(async () => {
  mock = await startMock({ headers: true });
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  await mock?.close();
});

/* A device: its own profile, with /studio/api/grooves/ answered by the Worker's code. had: the
   grooves it has from before sync existed. lost: a path whose first answer doesn't come (missed:
   once it hasn't). offline(on): the site can't be reached. beforePut(fn): fn() before its Basic
   next gets there. */
async function device(bucket, { had = null, lost = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 800 } });
  let down = false, first = null, miss;
  const missed = new Promise((ok) => { miss = ok; });
  await ctx.route('**/studio/api/grooves/**', async (route) => {
    if (down) { await route.abort(); return; }
    const q = route.request();
    const path = new URL(q.url()).pathname.slice('/studio/api/grooves/'.length);
    if (path === lost) { lost = null; await route.abort(); miss(); return; }
    if (first && q.method() === 'PUT' && path === 'grooves/basic') { const fn = first; first = null; await fn(); }
    const res = await W.recordsApi(new Request(q.url(), { method: q.method(), body: q.postData() || undefined }),
      bucket, W.RECORDS.grooves, path.split('/').map(decodeURIComponent));
    await route.fulfill({ status: res.status, headers: { 'Content-Type': 'application/json' }, body: await res.text() });
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.offline = (on) => { down = on; };
  page.beforePut = (fn) => { first = fn; };
  page.missed = missed;
  const open = async () => { await page.goto(mock.base + '/studio/groove/'); await page.waitForSelector('canvas.grid'); };
  if (had) {
    await page.goto(mock.base + '/studio/groove/groove.css');
    await page.evaluate((grooves) => localStorage.setItem('mwm-groove-lab-1', JSON.stringify({ grooves, settings: {} })), had);
  }
  await open();
  page.open = open;
  return page;
}
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('mwm-groove-lab-1')));
const grooves = async (page) => (await saved(page)).grooves;
const names = async (page) => (await grooves(page)).map((G) => G.name);
const bass = async (page, k = 0) => (await grooves(page))[k].versions['2/4'].layers.bass[0].notes;
/* In step: nothing here still has to go up. */
const synced = (page) => page.waitForFunction(() => {
  const { stamps } = JSON.parse(localStorage.getItem('mwm-groove-lab-1')) || {};
  const { grooves = {} } = JSON.parse(localStorage.getItem('grooves.sync')) || {};
  return document.querySelector('.syncmark')?.textContent === '☁✓' && stamps && Object.keys(stamps).join() !== '' && Object.keys(stamps).every((id) => stamps[id] === grooves[id]);
});
/* A click on the piano roll: step s, r rows down. */
async function note(page, s, r) {
  const b = await page.locator('.gridwrap.roll canvas').boundingBox();
  await page.mouse.click(b.x + 44 + ((s + 0.5) * (b.width - 44)) / 32, b.y + r * 15 + 8);
}
const layer = (page, name) => page.click(`.layer-tab:has-text("${name}")`);

test('the grooves go to the other device, with every change: a note, a new one, the order, a removal', async () => {
  const bucket = memBucket();
  const pc = await device(bucket);
  await synced(pc);
  assert.equal(bucket.m.size, game().length + 1);
  const ipad = await device(bucket);
  await synced(ipad);
  assert.deepEqual(await grooves(ipad), game());

  await layer(pc, 'Bass');
  const before = (await bass(pc)).length;
  await note(pc, 31, 1);
  await pc.click('button:has-text("New")');
  await synced(pc);
  await ipad.open();
  await ipad.waitForFunction((n) => document.querySelectorAll('select.pick option').length === n, game().length + 1);
  await synced(ipad);
  assert.equal((await bass(ipad)).length, before + 1);
  assert.deepEqual(await grooves(ipad), await grooves(pc));

  // The new one goes first, and Basic goes.
  await ipad.click('button:has-text("In the game")');
  for (let i = game().length; i; i--) await ipad.click('button[aria-label="Move New groove 2 up"]');
  await ipad.click('.gg-row:nth-child(2) button:has-text("Remove")');
  await ipad.click('.gg-row:nth-child(2) button:has-text("Remove?")');
  await synced(ipad);
  assert.deepEqual(await names(ipad), ['New groove 2', ...game().slice(1).map((G) => G.name)]);
  await pc.open();
  await pc.waitForFunction((n) => document.querySelectorAll('select.pick option').length === n, game().length);
  await synced(pc);
  assert.deepEqual(await names(pc), await names(ipad));
  assert.deepEqual(errors, []);
});

test('the same groove changed on both: the notes of both stay, on both', async () => {
  const bucket = memBucket();
  const pc = await device(bucket);
  await synced(pc);
  const ipad = await device(bucket);
  await synced(ipad);
  for (const page of [pc, ipad]) await layer(page, 'Bass');
  const was = await bass(pc);
  // The PC's connection drops, and it goes on; the iPad's change goes up.
  pc.offline(true);
  await note(pc, 30, 1);
  await pc.click('details[data-pop=groove] summary');
  await pc.selectOption('.panel select', { label: 'G major' });
  await note(ipad, 31, 3);
  await layer(ipad, 'Drums');
  await ipad.click('.hits .ms ~ select', { trial: true });
  await ipad.click('details[data-pop=groove] summary');
  await ipad.fill('.panel input.name', 'Basic two');
  await ipad.keyboard.press('Enter');
  await synced(ipad);
  await pc.waitForFunction(() => document.querySelector('.syncmark')?.title === 'Offline');
  // Back, it gets the iPad's change, and another that goes up while the two are put together.
  pc.offline(false);
  pc.beforePut(async () => {
    await layer(ipad, 'Bass');
    await note(ipad, 31, 6);
    await ipad.evaluate(() => window.dispatchEvent(new Event('online')));
    await synced(ipad);
  });
  await pc.evaluate(() => window.dispatchEvent(new Event('online')));
  await pc.waitForFunction(() => document.querySelector('select.pick option').textContent === 'Basic two');
  await pc.waitForFunction((n) => JSON.parse(localStorage.getItem('mwm-groove-lab-1')).grooves[0].versions['2/4'].layers.bass[0].notes.length === n, was.length + 3);
  await synced(pc);
  const now = await bass(pc);
  assert.deepEqual(now.slice(-3).map((n) => n.s), [30, 31, 31]);
  assert.equal((await grooves(pc))[0].key, 7);
  // The Worker keeps it as each device had it, too.
  const past = [...bucket.m].filter(([k]) => k.startsWith('studio/past/grooves/basic/'))
    .map(([, o]) => JSON.parse(o.body).groove.versions['2/4'].layers.bass[0].notes.slice(was.length).map((n) => n.s).join());
  assert.ok(past.includes('30') && past.includes('31,31'), JSON.stringify(past));
  await ipad.open();
  await ipad.waitForFunction(() => document.querySelector('details[data-pop=groove] summary').textContent.startsWith('G major'));
  await synced(ipad);
  assert.deepEqual(await grooves(ipad), await grooves(pc));
  assert.deepEqual(errors, []);
});

test('a name being typed as another device’s change to the groove comes in is kept, with the change', async () => {
  const bucket = memBucket();
  const pc = await device(bucket);
  await synced(pc);
  const ipad = await device(bucket);
  await synced(ipad);
  await layer(ipad, 'Bass');
  await note(ipad, 31, 1);
  await synced(ipad);
  const was = (await bass(pc)).length;
  await pc.click('details[data-pop=groove] summary');
  await pc.fill('.panel input.name', 'Typed');
  await pc.evaluate(() => window.dispatchEvent(new Event('online')));
  await pc.waitForFunction((n) => JSON.parse(localStorage.getItem('mwm-groove-lab-1')).grooves[0].versions['2/4'].layers.bass[0].notes.length === n, was + 1);
  await synced(pc);
  assert.equal((await names(pc))[0], 'Typed');
  assert.equal(JSON.parse(bucket.m.get('studio/grooves/basic').body).groove.name, 'Typed');
  assert.deepEqual(errors, []);
});

test('a device whose grooves are older than sync: as published they give way, its own new one goes up, and it asks about ones that differ', async () => {
  const bucket = memBucket();
  const pc = await device(bucket);
  await synced(pc);
  await layer(pc, 'Bass');
  await note(pc, 31, 1);
  await synced(pc);
  const changed = (await grooves(pc))[0];
  assert.notDeepEqual(changed, game()[0]);

  // Another device: Basic as published, one of its own, and Kyle changed.
  const had = game();
  const kyle = had.findIndex((G) => G.name === 'Kyle');
  had[kyle].key = 9;
  had.push({ ...game()[0], id: 'mine', name: 'Only here' });
  const old = await device(bucket, { had });
  await old.waitForSelector('dialog.ask');
  assert.deepEqual(await old.locator('dialog.ask li').allInnerTexts(), ['Kyle']);
  await old.click('dialog.ask button:has-text("Use the site\'s")');
  await synced(old);
  assert.deepEqual((await grooves(old))[0], changed);
  assert.equal((await grooves(old))[kyle].key, game()[kyle].key);
  assert.deepEqual(await names(old), [...game().map((G) => G.name), 'Only here']);
  // It doesn't ask again.
  await old.open();
  await synced(old);
  assert.equal(await old.locator('dialog.ask').count(), 0);

  // A third one keeps its Kyle, which goes to the others.
  const third = await device(bucket, { had: had.slice(0, -1) });
  await third.click('dialog.ask button:has-text("Keep this device\'s")');
  await synced(third);
  await pc.open();
  await synced(pc);
  await pc.waitForFunction(() => [...document.querySelectorAll('select.pick option')].some((o) => o.textContent === 'Only here'));
  assert.equal((await grooves(pc)).find((G) => G.name === 'Kyle').key, 9);
  assert.deepEqual(errors, []);
});

test('a device whose grooves are older than sync, and one from the site that doesn\'t come: it isn\'t written over', async () => {
  const bucket = memBucket();
  const pc = await device(bucket);
  await synced(pc);
  await layer(pc, 'Bass');
  await note(pc, 31, 1);
  await synced(pc);
  const basic = bucket.m.get('studio/grooves/basic').body;

  const had = game();
  had[0].key = 9;
  const old = await device(bucket, { had, lost: 'grooves/basic' });
  await old.missed;
  await old.waitForTimeout(600);
  assert.equal(bucket.m.get('studio/grooves/basic').body, basic);
  // Next time it comes, and it's asked about.
  await old.open();
  await old.waitForSelector('dialog.ask');
  assert.deepEqual(await old.locator('dialog.ask li').allInnerTexts(), ['Basic']);
  assert.deepEqual(errors, []);
});

test('Publish first gets what another device changed', async () => {
  const bucket = memBucket();
  const pc = await device(bucket);
  await synced(pc);
  const ipad = await device(bucket);
  await synced(ipad);
  await layer(ipad, 'Bass');
  await note(ipad, 31, 1);
  await synced(ipad);
  const sent = pc.waitForRequest((q) => q.method() === 'PUT' && q.url().endsWith('/studio/api/live/grooves'));
  await pc.click('button:has-text("Publish to site")');
  assert.deepEqual(JSON.parse((await sent).postData()).grooves, await grooves(ipad));
  assert.deepEqual(errors, []);
});
