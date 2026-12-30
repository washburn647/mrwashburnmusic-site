/* The tune Notation Station suggests writing next (studio/notation/suggest.js). The songs and tunes are made up. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { register, createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

register('./cf-loader.mjs', import.meta.url);
const W = await import('../worker/index.js');
const { chromium } = createRequire(import.meta.url)('playwright');

let browser, mock;
const errors = [];
before(async () => { mock = await startMock({ headers: true }); browser = await chromium.launch(); });
after(async () => { await browser?.close(); await mock?.close(); });

function memBucket() {
  const m = new Map(), of = (o) => (o ? { body: o.body, customMetadata: o.customMetadata } : null);
  return { m, get: async (k) => of(m.get(k)), head: async (k) => of(m.get(k)), delete: async (l) => { for (const k of [].concat(l)) m.delete(k); },
    put: async (k, body, o = {}) => { m.set(k, { body: String(body), customMetadata: o.customMetadata || {} }); },
    list: async ({ prefix = '' }) => ({ objects: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key, customMetadata: m.get(key).customMetadata })), truncated: false }) };
}
const PLAN = { year: '2026-27', categories: ['Simple Songs', 'Rhymes'], catalog: { 'Simple Songs': [{ name: 'Blue Kite' }, { name: 'Old Shelf Song', shelf: true }], Rhymes: [{ name: 'Tap the Tin' }] } };
const OLD = { tunes: [{ id: 'reel', title: 'Tin Fox Reel' }, { id: 'jig', title: 'Has Music Jig', score: 'jig.musicxml' }] };
async function device(bucket = memBucket(), { plan = PLAN, size = { width: 1000, height: 800 } } = {}) {
  const ctx = await browser.newContext({ viewport: size });
  const json = (route, body, status = 200) => route.fulfill({ status, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  await ctx.route('**/studio/api/notation/**', async (route) => {
    const q = route.request(), res = await W.recordsApi(new Request(q.url(), { method: q.method(), body: q.postData() || undefined }), bucket, W.RECORDS.notation, new URL(q.url()).pathname.slice('/studio/api/notation/'.length).split('/'));
    await route.fulfill({ status: res.status, headers: { 'Content-Type': 'application/json' }, body: await res.text() });
  });
  await ctx.route('**/studio/api/class/**', (route) => (plan ? json(route, plan) : json(route, {}, 404)));
  await ctx.route('**/api/live/oldtime.json', (route) => json(route, OLD));
  ctx.setDefaultTimeout(8000);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await p.goto(`${mock.base}/studio/notation/`);
  await p.waitForSelector('.nt-next h2');
  return Object.assign(p, { bucket });
}
const name = async (p) => (await p.locator('.nt-next h2').innerText()).replace(/^\S+ /, '');
const press = (p, says) => p.click(`.nt-next button:text-is("${says}")`);
const until = async (fn, want) => { let got; for (let k = 0; k < 80; k++) { got = await fn(); if (JSON.stringify(got) === JSON.stringify(want)) return; await new Promise((ok) => setTimeout(ok, 100)); } assert.deepEqual(got, want); };
const done = async (p) => { await p.context().close(); assert.deepEqual(errors.splice(0), []); };
/* Skips till this one's up. */
const to = async (p, want) => { for (let k = 0; k < 4; k++) { const now = await name(p); if (now === want) return; await press(p, 'Skip'); await p.waitForFunction((was) => !document.querySelector('.nt-next h2').textContent.endsWith(was), now); } assert.fail(`never ${want}`); };
const tunes = (p) => p.evaluate(async () => (await (await import('/notation/store.js')).all()).map((r) => ({ title: r.tune.title, rhythm: !!r.tune.rhythm, song: r.song })));

test('Skip goes round those without a tune, and stays skipped; the shelf and what has music never come up', async () => {
  const p = await device(), seen = [];
  for (let k = 0; k < 4; k++) {
    const now = await name(p);
    seen.push(now);
    await press(p, 'Skip');
    await p.waitForFunction((was) => !document.querySelector('.nt-next h2').textContent.endsWith(was), now);
  }
  assert.deepEqual([...seen.slice(0, 3)].sort(), ['Blue Kite', 'Tap the Tin', 'Tin Fox Reel']);
  assert.equal(seen[3], seen[0]);
  await p.reload();
  await until(() => name(p), seen[1]);
  await done(p);
});

test('Write it and Just the rhythm start it with its title and song, and it isn’t suggested again', async () => {
  const p = await device();
  await to(p, 'Tap the Tin');
  await press(p, 'Just the rhythm');
  await p.waitForSelector('.ns[data-drawn]');
  assert.deepEqual(await tunes(p), [{ title: 'Tap the Tin', rhythm: true, song: { category: 'Rhymes', name: 'Tap the Tin' } }]);
  await p.click('.nt-top a');
  await to(p, 'Tin Fox Reel');
  assert.equal(await p.locator('.nt-next button:text-is("Just the rhythm")').count(), 0);
  await press(p, 'Write it');
  await p.waitForSelector('.ns[data-drawn]');
  await p.click('.nt-top a');
  await until(() => name(p), 'Blue Kite');
  await press(p, 'Write it');
  await p.waitForSelector('.ns[data-drawn]');
  await p.click('.nt-top a');
  await p.waitForSelector('.nt-list li:nth-child(3)');
  await p.waitForTimeout(300);
  assert.equal(await p.locator('.nt-next').isVisible(), false);
  await done(p);
});

test('a tune here with a song’s title can be put with it', async () => {
  const p = await device();
  await p.evaluate(async () => { const s = await import('/notation/store.js'), T = await import('/notation/tune.js'); await s.put({ id: 'kite', tune: T.newTune({ title: 'Blue kite' }), created: 1 }); });
  await p.reload();
  await p.waitForSelector('.nt-next h2');
  await to(p, 'Blue Kite');
  await press(p, 'Use the one here');
  await p.waitForSelector('.nt-list .nt-marks a:has-text("Blue Kite")');
  assert.deepEqual((await tunes(p)).map((r) => r.song), [{ category: 'Simple Songs', name: 'Blue Kite' }]);
  await until(async () => (await name(p)) !== 'Blue Kite', true);
  await done(p);
});

test('Remove takes one out on every device, and it can be put back', async () => {
  const a = await device(), kept = () => [...a.bucket.m].filter(([k, o]) => k.startsWith('notation/passed/') && o.customMetadata.gone !== '1').length;
  for (const left of [2, 1, 0]) { await press(a, 'Remove'); await a.waitForSelector(`.nt-next button:text-is("Removed (${3 - left})")`); }
  assert.equal(await a.locator('.nt-next h2').count(), 0);
  await until(kept, 3);
  await a.click('.nt-next button');
  await a.getByLabel('Put back Blue Kite').click();
  await until(() => a.locator('.nt-pick li').count(), 2);
  await a.click('.nt-ask button.primary');
  await until(() => name(a), 'Blue Kite');
  await until(kept, 2);
  const b = await device(a.bucket);
  await b.waitForSelector('.nt-next button:text-is("Removed (2)")');
  assert.equal(await name(b), 'Blue Kite');
  await a.context().close();
  await done(b);
});

test('without the planner, the old time tunes still come up; on a phone nothing runs off', async () => {
  const p = await device(memBucket(), { plan: null, size: { width: 360, height: 700 } });
  assert.equal(await name(p), 'Tin Fox Reel');
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await done(p);
});
