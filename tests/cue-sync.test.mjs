/* Cue sheets in the cloud (studio/cues/, studio/sync.js, recordsApi in worker/index.js): the
   Worker keeps them only for Kyle's login, and two devices (two Chromium profiles) end up with
   the same sheets, including ones saved before sync existed. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

register('./cf-loader.mjs', import.meta.url);
const W = await import('../worker/index.js');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

/* R2, in memory. */
function memBucket() {
  const m = new Map();
  return {
    m,
    async get(k) { const o = m.get(k); return o && { body: o.body, customMetadata: o.customMetadata }; },
    async head(k) { const o = m.get(k); return o && { customMetadata: o.customMetadata }; },
    async put(k, body, opts = {}) { m.set(k, { body: String(body), customMetadata: opts.customMetadata || {} }); },
    async list({ prefix = '' } = {}) {
      const objects = [...m.keys()].filter((k) => k.startsWith(prefix)).sort().map((key) => ({ key, customMetadata: m.get(key).customMetadata }));
      return { objects, truncated: false };
    },
  };
}

const call = (bucket, method, path, body) => W.recordsApi(
  new Request('https://mrwashburnmusic.com/studio/api/cues/' + path, { method, body }),
  bucket, W.RECORDS.cues, path.split('?')[0].split('/'));

test('the Worker: cue sheets need the studio login, and stay apart from lesson pages', async () => {
  const env = { ACCESS_TEAM: 'example.cloudflareaccess.com', ACCESS_AUD: 'studio-aud', CLASS_FILES: memBucket() };
  const r = await W.default.fetch(new Request('https://mrwashburnmusic.com/studio/api/cues/state'), env, {});
  assert.equal(r.status, 401);
  assert.equal(env.CLASS_FILES.m.size, 0);
  assert.deepEqual(W.RECORDS.cues, { base: 'studio/', kinds: ['cues'] });
});

test('the Worker: versions stop two devices writing over each other, and removals stay removed', async () => {
  const b = memBucket();
  const sheet = (u) => JSON.stringify({ id: 'a1', title: 'Aiken Drum', u });
  assert.equal((await call(b, 'PUT', 'cues/a1?u=5', sheet(5))).status, 200);
  assert.deepEqual([...b.m.keys()], ['studio/cues/a1']);
  assert.deepEqual(await (await call(b, 'GET', 'state')).json(), { cues: { a1: { u: 5, gone: false } } });
  assert.equal((await call(b, 'PUT', 'cues/a1?u=7&base=4', sheet(7))).status, 409);
  assert.equal((await call(b, 'PUT', 'cues/a1?u=7&base=5', sheet(7))).status, 200);
  assert.equal((await call(b, 'PUT', 'cues/b2?u=7', sheet(7))).status, 400);
  assert.equal((await call(b, 'PUT', 'students/a1?u=7', sheet(7))).status, 404);
  assert.equal((await call(b, 'DELETE', 'cues/a1?u=9&base=7')).status, 200);
  assert.equal((await call(b, 'GET', 'cues/a1')).status, 404);
  assert.deepEqual(await (await call(b, 'GET', 'state')).json(), { cues: { a1: { u: 9, gone: true } } });
});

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

/* A device: its own profile, with /studio/api/cues/ answered by the Worker's code. */
async function device(bucket) {
  const ctx = await browser.newContext({ viewport: { width: 900, height: 800 } });
  await ctx.route('**/studio/api/cues/**', async (route) => {
    const q = route.request();
    const path = new URL(q.url()).pathname.slice('/studio/api/cues/'.length);
    const res = await W.recordsApi(new Request(q.url(), { method: q.method(), body: q.postData() || undefined }),
      bucket, W.RECORDS.cues, path.split('/'));
    await route.fulfill({ status: res.status, headers: { 'Content-Type': 'application/json' }, body: await res.text() });
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  return page;
}

const titles = (page) => page.locator('.sheets li span').allInnerTexts();
async function synced(page) {
  await page.waitForFunction(() => document.querySelector('.syncmark')?.textContent === '☁✓');
}

test('two devices: an old sheet goes up, edits come across, and a removal reaches both', async () => {
  const bucket = memBucket();
  const a = await device(bucket);
  // A sheet saved on this device before sync existed (no u), in the old rows format.
  await a.goto(mock.base + '/studio/cues/');
  await synced(a);
  await a.evaluate(() => new Promise((resolve, reject) => {
    const req = indexedDB.open('mwm-studio');
    req.onsuccess = () => {
      const t = req.result.transaction('cues', 'readwrite');
      t.objectStore('cues').put({ id: 'old1', title: 'Aiken Drum', created: 1000, updated: 2000, rows: [{ id: 'r1', say: 'Hello', screen: '', notes: '' }] });
      t.oncomplete = resolve;
      t.onerror = () => reject(t.error);
    };
  }));
  await a.reload();
  await synced(a);
  assert.deepEqual(await titles(a), ['Aiken Drum']);
  assert.ok(bucket.m.has('studio/cues/old1'));

  // The other device gets it.
  const b = await device(bucket);
  await b.goto(mock.base + '/studio/cues/');
  await b.waitForFunction(() => document.querySelectorAll('.sheets li').length === 1);
  assert.deepEqual(await titles(b), ['Aiken Drum']);

  // An edit there comes back here.
  await b.click('.sheets a');
  await b.fill('input.title', 'Aiken Drum (take 2)');
  await b.click('.back');
  await b.waitForFunction(() => document.querySelector('.syncmark')?.textContent === '☁✓' &&
    JSON.parse(localStorage.getItem('cues.sync')).cues.old1 > 2000);
  await a.reload();
  await a.waitForFunction(() => document.querySelector('.sheets span')?.textContent === 'Aiken Drum (take 2)');

  // A removal.
  await a.click('.sheets a');
  await a.click('text=Delete');
  await a.click('text=Delete for good?');
  await a.waitForSelector('.sheets', { state: 'attached' });
  await a.waitForFunction(() => document.querySelector('.syncmark')?.textContent === '☁✓' && !JSON.parse(localStorage.getItem('cues.sync')).cues.old1);
  assert.equal(bucket.m.get('studio/cues/old1').customMetadata.gone, '1');
  await b.reload();
  await synced(b);
  await b.waitForFunction(() => !document.querySelector('.sheets li'));
  assert.deepEqual(errors, []);
});
