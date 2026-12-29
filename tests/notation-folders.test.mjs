/* Kyle's folders in Notation Station, a tune's song in the planner, and sending one to the Old Time Corner
   (studio/notation/folders.js, class/pieces.js). The songs and tunes here are made up. */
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
const PLAN = { year: '2026-27', grades: ['K'], slots: ['Simple Songs'], categories: ['Simple Songs', 'Song Tales'], fields: {}, calendar: [], pkWeeks: {}, updated: 1, plan: { K: [{ no: 1, intro: '', special: '', slots: [''] }] },
  catalog: { 'Simple Songs': [{ name: 'Blue Kite', min: 2, turns: '', pos: '', loc: '', eng: 0, cmf: 0, max: { K: 1 }, more: {} }], 'Song Tales': [{ name: 'The Tin Fox', min: 3, turns: '', pos: '', loc: '', eng: 0, cmf: 0, max: { K: 1 }, more: {} }] } };
/* A device, signed in; its tunes sync through the Worker's own code. */
async function device(bucket = memBucket(), size = { width: 1000, height: 800 }) {
  const ctx = await browser.newContext({ viewport: size }), sent = [];
  const json = (route, body, status = 200) => route.fulfill({ status, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  await ctx.route('**/studio/api/notation/**', async (route) => {
    const q = route.request(), res = await W.recordsApi(new Request(q.url(), { method: q.method(), body: q.postData() || undefined }), bucket, W.RECORDS.notation, new URL(q.url()).pathname.slice('/studio/api/notation/'.length).split('/'));
    await route.fulfill({ status: res.status, headers: { 'Content-Type': 'application/json' }, body: await res.text() });
  });
  // Whatever year it is when this runs, the plan's the latest there is.
  await ctx.route('**/studio/api/class/**', (route) => { const p = new URL(route.request().url()).pathname; return p.endsWith('/state') ? json(route, { plans: { '2026-27': { u: 1 } } }) : p.endsWith('2026-27') ? json(route, PLAN) : json(route, {}, 404); });
  await ctx.route('**/studio/api/live/oldtime/**', (route) => { sent.push(route.request().postData()); return json(route, { ok: true }); });
  await ctx.route(/\/\/[^/]+\/api\/class\//, (route) => json(route, { decks: {}, plans: {}, library: {}, media: [], timings: [] }));
  ctx.setDefaultTimeout(8000);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  return Object.assign(p, { sent, bucket });
}
const home = (p, hash = '') => p.goto(`${mock.base}/studio/notation/${hash}`);
const write = (p, titles) => p.evaluate(async (titles) => {
  const T = await import('/notation/tune.js'), s = await import('/notation/store.js');
  for (const title of titles) { const tune = T.newTune({ title }); T.write(tune, { m: 0, i: 0 }, { d: 48, p: [{ n: 36, a: 0 }] }); await s.put({ id: title.toLowerCase().replaceAll(' ', '-'), tune, created: 1 }); }
}, titles);
const get = (p, id) => p.evaluate(async (id) => (await import('/notation/store.js')).get(id), id);
const titles = (p) => p.locator('.nt-list li > a > span:first-child').evaluateAll((l) => l.map((e) => e.firstChild.textContent));
const until = async (fn, want) => { let got; for (let k = 0; k < 80; k++) { got = await fn(); if (JSON.stringify(got) === JSON.stringify(want)) return; await new Promise((ok) => setTimeout(ok, 100)); } assert.deepEqual(got, want); };
const done = async (p) => { await p.context().close(); assert.deepEqual(errors.splice(0), []); };
const back = (p) => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

test('folders: made, opened, written in, renamed and removed, and the tunes stay', async () => {
  const p = await device();
  await home(p);
  await write(p, ['Oak', 'Ash', 'Elm']);
  await p.reload();
  await until(() => titles(p), ['Elm', 'Ash', 'Oak']);
  assert.deepEqual(await p.evaluate(() => [...document.getElementById('app').childNodes].filter((x) => x.nodeType === 3).length), 0);
  await p.getByLabel('Order').selectOption('title');
  await until(() => titles(p), ['Ash', 'Elm', 'Oak']);
  await p.click('button:text-is("New folder")');
  assert.equal(await p.locator('.nt-ask button.primary').isDisabled(), true);
  await p.getByLabel('Folder name').fill('100% Trees / big');
  await p.getByRole('checkbox', { name: 'Ash' }).check();
  await p.getByRole('checkbox', { name: 'Oak' }).check();
  await p.click('.nt-ask button.primary');
  await until(() => titles(p), ['Ash', 'Oak']);
  // A tune begun in it is in it, and the way back from the tune is to it.
  await p.click('button:text-is("New tune")');
  await p.waitForSelector('.ns[data-drawn]');
  await p.click('.nt-top a:text-is("‹ 100% Trees / big")');
  await until(async () => (await titles(p)).length, 3);
  await p.click('.nt-top a');
  await until(() => titles(p), ['Elm']);
  assert.equal(await p.locator('.nt-dirs a').innerText(), '100% Trees / big\n3');
  await p.click('.nt-dirs a');
  const title = p.getByRole('textbox', { name: 'Folder' });
  await title.fill('Trees');
  await title.press('Enter');
  await until(() => p.evaluate(() => location.hash), '#in=Trees');
  await until(() => titles(p), ['Ash', 'Oak', 'Untitled']);
  // One goes back out by itself, then the folder goes and its tunes stay.
  await p.getByLabel('Organize Oak').click();
  await p.getByRole('combobox', { name: 'Folder' }).selectOption('');
  await p.click('.nt-ask button.primary');
  await until(() => titles(p), ['Ash', 'Untitled']);
  await p.click('button:text-is("Remove folder")');
  await p.click('button:text-is("Keep its tunes, remove it?")');
  await until(() => titles(p), ['Ash', 'Elm', 'Oak', 'Untitled']);
  assert.equal(await p.locator('.nt-dirs a').count(), 0);
  await done(p);
});

test('a tune’s song in the planner: picked from the plan, and there it opens the tune, by whatever name it has', async () => {
  const p = await device();
  await home(p);
  await write(p, ['Blue Kite']);
  await p.reload();
  const was = await get(p, 'blue-kite');
  await p.getByLabel('Organize Blue Kite').click();
  const song = p.getByLabel('Planner song');
  await p.waitForSelector('.nt-ask optgroup[label="Song Tales"]', { state: 'attached' });
  assert.equal(await song.locator('optgroup').first().getAttribute('label'), 'Same title');
  await song.selectOption({ label: 'Blue Kite (Simple Songs)' });
  await p.click('.nt-ask button.primary');
  await p.waitForSelector('.nt-list .nt-marks a:has-text("Blue Kite")');
  const now = await get(p, 'blue-kite');
  assert.deepEqual([now.song, now.updated === was.updated, now.u > was.u], [{ category: 'Simple Songs', name: 'Blue Kite' }, true, true]);
  // The Class app, on this device.
  await p.evaluate(async (plan) => { await (await import('/class/store.js')).putPlan(plan, true); }, PLAN);
  await p.click('.nt-list .nt-marks a');
  const link = p.locator('.ls-name .pieces a');
  await link.waitFor();
  assert.deepEqual([await link.count(), await link.getAttribute('href')], [1, '/studio/notation/#blue-kite']);
  const name = p.locator('.ls-name input').first();
  await name.fill('Red Kite');
  await name.press('Enter');
  await until(async () => (await get(p, 'blue-kite')).song.name, 'Red Kite');
  await until(() => link.count(), 1);
  await p.goto(`${mock.base}/class/#/plan`);
  await p.click('.pl-cat-head:has-text("Simple Songs")');
  await p.waitForSelector('.pl-chip .pieces a');
  // The song's gone from the plan the studio reads: the tune still has it, till he changes it.
  await home(p);
  await p.getByLabel('Organize Blue Kite').click();
  await p.waitForSelector('.nt-ask optgroup[label="Song Tales"]', { state: 'attached' });
  assert.equal(await song.evaluate((s) => s.selectedOptions[0].textContent), 'Red Kite');
  await done(p);
});

test('sent to the Old Time Corner: a new tune there, linked, and again once it has changed', async () => {
  const p = await device();
  await home(p);
  await write(p, ['Tin Fox Reel']);
  await p.reload();
  await p.getByLabel('Organize Tin Fox Reel').click();
  await p.click('.nt-ask button:text-is("Send")');
  await p.waitForFunction(() => document.querySelector('.tabs .on')?.textContent === 'Tin Fox Reel');
  assert.deepEqual([p.sent.length, new URL(p.url()).hash], [1, '']);
  await home(p);
  await p.waitForSelector('.nt-list .nt-marks a:has-text("Tin Fox Reel")');
  await p.getByLabel('Organize Tin Fox Reel').click();
  assert.equal(await p.locator('.nt-ask button:text-is("Send again")').count(), 0);
  // Put in a folder, it's still the same music; changed, it can go again, to the same tune there.
  await p.evaluate(async () => { const s = await import('/notation/store.js'); await s.file('tin-fox-reel', { folder: 'Reels' }); });
  await home(p, '#in=Reels');
  await p.reload();
  await p.getByLabel('Organize Tin Fox Reel').click();
  assert.equal(await p.locator('.nt-ask button:text-is("Send again")').count(), 0);
  await p.evaluate(async () => { const s = await import('/notation/store.js'); await s.put(await s.get('tin-fox-reel')); });
  await p.reload();
  await p.getByLabel('Organize Tin Fox Reel').click();
  await p.click('.nt-ask button:text-is("Send again")');
  await until(() => p.sent.length, 2);
  await until(() => p.locator('.tabs .on').textContent(), 'Tin Fox Reel');
  await p.waitForTimeout(300);
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('studio-oldtime-draft')).tunes.filter((t) => t.title === 'Tin Fox Reel').length), 1);
  assert.equal(await p.locator('.sheet-box button:text-is("Update")').count(), 0);
  await done(p);
});

test('put in a folder on one device while its music changes on another: both stay', async () => {
  const bucket = memBucket(), a = await device(bucket), b = await device(bucket);
  await home(a);
  await write(a, ['Oak']);
  await until(() => bucket.m.has('notation/tunes/oak'), true);
  await home(b);
  await until(() => titles(b), ['Oak']);
  await b.context().setOffline(true);
  await b.evaluate(async () => { await (await import('/notation/store.js')).file('oak', { folder: 'Trees' }); });
  await a.evaluate(async () => { const s = await import('/notation/store.js'), r = await s.get('oak'); r.tune.title = 'Old Oak'; await s.put(r); });
  await until(() => JSON.parse(bucket.m.get('notation/tunes/oak').body).tune.title, 'Old Oak');
  await b.context().setOffline(false);
  await back(b);
  const both = (r) => [r.tune.title, r.folder];
  await until(async () => both(await get(b, 'oak')), ['Old Oak', 'Trees']);
  await until(() => both(JSON.parse(bucket.m.get('notation/tunes/oak').body)), ['Old Oak', 'Trees']);
  await back(a);
  await until(async () => both(await get(a, 'oak')), ['Old Oak', 'Trees']);
  await a.context().close();
  await done(b);
});
