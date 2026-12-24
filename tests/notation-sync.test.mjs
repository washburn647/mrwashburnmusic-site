/* Notation Station's tunes in the cloud (studio/notation/sync.js, studio/sync.js, recordsApi in
   worker/index.js): the Worker keeps them only for Kyle's login, with earlier versions of each;
   two devices (two Chromium profiles) end up with the same tunes, and when both have changed one,
   nothing is lost. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { register, createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

register('./cf-loader.mjs', import.meta.url);
const W = await import('../worker/index.js');
const { chromium } = createRequire(import.meta.url)('playwright');

/* R2, in memory. */
function memBucket() {
  const m = new Map();
  return {
    m,
    async get(k) { const o = m.get(k); return o ? { body: o.body, customMetadata: o.customMetadata } : null; },
    async head(k) { const o = m.get(k); return o ? { customMetadata: o.customMetadata } : null; },
    async put(k, body, opts = {}) { m.set(k, { body: String(body), customMetadata: opts.customMetadata || {} }); },
    async delete(keys) { for (const k of [].concat(keys)) m.delete(k); },
    async list({ prefix = '' } = {}) {
      return { objects: [...m.keys()].filter((k) => k.startsWith(prefix)).sort().map((key) => ({ key, customMetadata: m.get(key).customMetadata })), truncated: false };
    },
  };
}
const call = (bucket, method, path, body) => W.recordsApi(new Request(`https://mrwashburnmusic.com/studio/api/notation/${path}`, { method, body }), bucket, W.RECORDS.notation, path.split('?')[0].split('/'));
const MIN = 60000;

test('the Worker: tunes need the studio login', async () => {
  const env = { ACCESS_TEAM: 'example.cloudflareaccess.com', ACCESS_AUD: 'studio-aud', CLASS_FILES: memBucket() };
  for (const [path, method] of [['state', 'GET'], ['tunes/a1', 'GET'], ['tunes/a1/past', 'GET'], ['tunes/a1/5', 'PUT']]) {
    const r = await W.default.fetch(new Request(`https://mrwashburnmusic.com/studio/api/notation/${path}`, { method, ...(method === 'PUT' ? { body: '{"id":"a1","u":5}' } : {}) }), env, {});
    assert.equal(r.status, 401, path);
  }
  assert.equal(env.CLASS_FILES.m.size, 0);
});

test('the Worker: a tune keeps how it was left before a rest, one each half hour, and what another device had', async () => {
  const b = memBucket();
  const t0 = 1000 * MIN;
  let base = '';
  const put = async (min, more = '') => {
    const u = t0 + min * MIN;
    const r = await call(b, 'PUT', `tunes/a1?u=${u}${base && `&base=${base}`}${more}`, JSON.stringify({ id: 'a1', u, tune: { title: `at ${min}` } }));
    assert.equal(r.status, 200);
    base = String(u);
  };
  const past = async () => (await (await call(b, 'GET', 'tunes/a1/past')).json()).past.map((u) => (u - t0) / MIN);
  for (const min of [0, 1, 4, 9]) await put(min);
  assert.deepEqual(await past(), [], 'one sitting is one version');
  await put(25);                                             // back after a rest: how he'd left it
  assert.deepEqual(await past(), [9]);
  for (const min of [30, 38, 46, 54, 56, 60]) await put(min);  // half an hour on, without a rest
  assert.deepEqual(await past(), [54, 9]);
  await put(61, '&keep=1');                                  // over another device's changes
  assert.deepEqual(await past(), [60, 54, 9]);
  assert.equal((await (await call(b, 'GET', `tunes/a1/${t0 + 54 * MIN}`)).json()).tune.title, 'at 54');
  // One a device had is kept by its own version, and only as itself.
  const mine = { id: 'a1', u: t0 + 58 * MIN, tune: { title: 'mine' } };
  assert.equal((await call(b, 'PUT', `tunes/a1/${mine.u}`, JSON.stringify(mine))).status, 200);
  assert.equal((await call(b, 'PUT', `tunes/a1/${mine.u + 1}`, JSON.stringify(mine))).status, 400);
  assert.equal((await call(b, 'PUT', `tunes/b2/${mine.u}`, JSON.stringify(mine))).status, 400);
  assert.deepEqual(await past(), [60, 58, 54, 9]);
  // Earlier versions aren't tunes of their own, and none are here for lesson pages or cue sheets.
  assert.deepEqual(Object.keys((await (await call(b, 'GET', 'state')).json()).tunes), ['a1']);
  for (const path of [`tunes/a1/x`, 'tunes/a1/1/2', 'tunes/a1/7']) assert.equal((await call(b, 'GET', path)).status, 404, path);
  assert.equal((await W.recordsApi(new Request('https://x.test/studio/api/cues/cues/a1/past'), b, W.RECORDS.cues, ['cues', 'a1', 'past'])).status, 404);
  // The last forty, and none once the tune is removed.
  for (let k = 0; k < 45; k++) await put(100 + k * 20);
  const kept = await past();
  assert.deepEqual([kept.length, kept[0]], [40, 960]);
  assert.equal((await call(b, 'DELETE', `tunes/a1?u=${t0 + 5000 * MIN}&base=${base}`)).status, 200);
  assert.deepEqual([...b.m.keys()], ['notation/tunes/a1']);
});

/* ---- Two devices ---- */

let browser, mock;
const errors = [];
before(async () => { mock = await startMock({ headers: true }); browser = await chromium.launch(); });
after(async () => { await browser?.close(); await mock?.close(); });

/* A device: its own profile, with /studio/api/notation/ answered by the Worker's code. */
async function device(bucket) {
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 800 } });
  await ctx.route('**/studio/api/notation/**', async (route) => {
    const q = route.request();
    const res = await W.recordsApi(new Request(q.url(), { method: q.method(), body: q.postData() || undefined }),
      bucket, W.RECORDS.notation, new URL(q.url()).pathname.slice('/studio/api/notation/'.length).split('/'));
    await route.fulfill({ status: res.status, headers: { 'Content-Type': 'application/json' }, body: await res.text() });
  });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  return p;
}
const home = (p) => p.goto(`${mock.base}/studio/notation/`);
const press = async (p, keys) => { for (const k of keys.split(' ')) await p.keyboard.press(k); };
/* Coming back to the page, as from another app: what's new is fetched and what's here sent. */
const back = (p) => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
/* The tune's notes as the website has them. */
const cloud = (bucket) => {
  const [o] = [...bucket.m].filter(([k, v]) => k.startsWith('notation/tunes/') && v.customMetadata.gone !== '1').map(([, v]) => v);
  return o ? notes(JSON.parse(o.body).tune) : null;
};
const notes = (tune) => tune.measures.flatMap((M) => M.ev.filter((e) => e.p.length).map((e) => 'CDEFGAB'[e.p[0].n % 7])).join('');
const until = async (fn, want) => { let got; for (let k = 0; k < 100; k++) { got = await fn(); if (got === want) return; await new Promise((ok) => setTimeout(ok, 100)); } assert.equal(got, want); };
const here = (p) => p.evaluate(async () => { const s = await import('/notation/store.js'); return (await s.all()).map((r) => r.tune); }).then((l) => l.map(notes).join(' '));

test('a tune written on one device is on the other, and one that’s open there changes as it’s changed here', async () => {
  const bucket = memBucket();
  const a = await device(bucket), b = await device(bucket);
  // One from before there was sync (no u) goes up too.
  await home(a);
  await a.evaluate(async () => {
    const T = await import('/notation/tune.js'), s = await import('/notation/store.js'), tune = T.newTune({ title: 'Old' });
    T.write(tune, T.write(tune, { m: 0, i: 0 }, { d: 48, p: [{ n: 36, a: 0 }] }).next, { d: 48, p: [{ n: 38, a: 1 }] });
    await s.putAsIs({ id: 'old1', tune, created: 1000, updated: 2000 });
  });
  await a.reload();
  await until(() => cloud(bucket), 'DF');
  assert.equal(bucket.m.get('notation/tunes/old1').customMetadata.u, '2000');
  await a.click('.nt-list a');
  await a.waitForSelector('.ns[data-drawn]');
  await home(b);
  await b.click('.nt-list a');
  await b.waitForSelector('.ns[data-drawn]');
  assert.equal(await here(b), 'DF');
  await press(a, 'Home ArrowRight ArrowRight a');
  await until(() => cloud(bucket), 'DFA');
  await back(b);
  await b.waitForFunction(() => document.querySelector('.nt-top .status').textContent === 'Changed on another device');
  await b.waitForSelector('.ns[data-drawn]');
  await press(b, 'Home ArrowRight ArrowRight ArrowRight g');   // on the new one
  await until(() => cloud(bucket), 'DFAG');
  // Deleted there while it's open here.
  await b.click('a:text-is("‹ Tunes")');
  await b.click('button:text-is("Delete")');
  await b.click('button:text-is("Sure?")');
  await until(() => cloud(bucket), null);
  await back(a);
  await a.waitForFunction(() => /was deleted on another device/.test(document.querySelector('.status')?.textContent));
  assert.equal(await here(a), '');
  await a.context().close();
  await b.context().close();
  assert.deepEqual(errors.splice(0), []);
});

test('changed on two devices: the newer one wins, the other is an earlier version, and going back can be undone', async () => {
  const bucket = memBucket();
  const a = await device(bucket), b = await device(bucket);
  await home(a);
  await a.click('button:text-is("New tune")');
  await a.waitForSelector('.ns[data-drawn]');
  await press(a, '5 d f');
  await until(() => cloud(bucket), 'DF');
  await home(b);
  await b.click('.nt-list a');
  await b.waitForSelector('.ns[data-drawn]');
  // Both away from the internet: a is changed first, then b; b comes back first.
  await a.context().setOffline(true);
  await b.context().setOffline(true);
  await press(a, 'c c');
  await until(() => here(a), 'DFCC');
  await press(b, 'Home g');
  await until(() => here(b), 'GF');
  await b.context().setOffline(false);
  await until(() => cloud(bucket), 'GF');
  await a.context().setOffline(false);
  await until(() => here(a), 'GF');
  assert.equal(cloud(bucket), 'GF');
  // The one that lost is there, drawn, and going back to it keeps the one it takes the place of.
  await a.waitForSelector('.ns[data-drawn]');
  await a.click('button:text-is("Earlier versions")');
  await a.waitForSelector('.nt-whens button');
  assert.equal(await a.locator('.nt-whens button').count(), 1);
  assert.match(await a.textContent('.nt-whens button'), /^(Today|Yesterday), \d/);
  await a.waitForSelector('.nt-paper .vf-stavenote');
  await press(a, 'e');                                         // typing here writes nothing
  await a.click('button:text-is("Go back to this one")');
  await until(() => cloud(bucket), 'DFCC');
  await a.click('button:text-is("Earlier versions")');
  await a.waitForFunction(() => document.querySelectorAll('.nt-whens button').length === 2);
  await a.click('.nt-past button:text-is("Close")');
  await press(a, 'Control+z');
  await until(() => cloud(bucket), 'GF');
  await a.context().close();
  await b.context().close();
  assert.deepEqual(errors.splice(0), []);
});

test('a browser that clears the tunes gets them back, and offline says so', async () => {
  const bucket = memBucket();
  const a = await device(bucket);
  await home(a);
  await a.click('button:text-is("New tune")');
  await a.waitForSelector('.ns[data-drawn]');
  await press(a, '5 d f');
  await until(() => cloud(bucket), 'DF');
  await a.waitForFunction(() => Object.keys(JSON.parse(localStorage.getItem('notation.sync'))?.tunes || {}).length === 1);
  // The database goes, and the note of what was synced stays.
  await a.goto(`${mock.base}/404.html`);
  await a.evaluate(() => new Promise((ok, no) => { const r = indexedDB.deleteDatabase('mwm-notation'); r.onsuccess = ok; r.onerror = r.onblocked = no; }));
  // A slow device: the website answers before the new database is made.
  await a.addInitScript(() => {
    const open = indexedDB.open.bind(indexedDB);
    indexedDB.open = (...args) => {
      const late = {};
      setTimeout(() => {
        const r = open(...args);
        Object.defineProperty(late, 'result', { get: () => r.result });
        for (const on of ['onupgradeneeded', 'onsuccess', 'onerror']) r[on] = (e) => late[on]?.(e);
      }, 1000);
      return late;
    };
  });
  await home(a);
  await a.waitForSelector('.nt-list li');
  assert.equal(cloud(bucket), 'DF');
  await a.click('.nt-list a');
  await a.waitForSelector('.ns[data-drawn]');
  await a.context().route('**/studio/api/notation/**', (r) => r.abort());
  await a.click('button:text-is("Earlier versions")');
  await a.waitForFunction(() => document.querySelector('.nt-past .status').textContent === 'No connection');
  await a.context().close();
  assert.deepEqual(errors.splice(0), []);
});
