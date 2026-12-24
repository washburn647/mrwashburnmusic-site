/* Music Library (library/): recordings on shelves, each credited while it plays.
   - Every track in library.json has its file, a known shelf, a license and a source link;
     no non-commercial or no-derivatives license ever gets in.
   - The recordings come by byte range through the Worker (long pieces, iPads).
   - The page: shelves, a shelf chip shows only that shelf, a track plays with its credit,
     and Next goes on through the same shelf. It plays what Kyle published first.
   - What this device has heard and starred: a dot until enough has really played, stars on the
     cards and in the player, a shelf of each, all kept on the device.
   - Publishing (cleanLibrary, the Worker's /api/live/library): only free licenses, every
     track on a shelf, and every uploaded recording there; uploads come by byte range.
   - The studio (/studio/library/): reorder, shelves, take away and put back, upload, publish;
     recordings waiting in new.json are added from New.
   - The nightly backup keeps those until they're published. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { register, createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

register('./cf-loader.mjs', import.meta.url);
const W = await import('../worker/index.js');
const { cleanLibrary, LICENSE } = await import('../library/clean.js');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = new URL('../library/', import.meta.url);
const waiting = JSON.parse(fs.readFileSync(new URL('new.json', ROOT), 'utf8')).tracks;
const lib = JSON.parse(fs.readFileSync(new URL('library.json', ROOT), 'utf8'));
// A shelf to try things on: the first with a few tracks, whatever Kyle has published.
const SHELF = lib.shelves.find((s) => lib.tracks.filter((t) => t.shelves.includes(s.id)).length >= 3);

test('every track is complete, free to use, and on a shelf', () => {
  const shelves = new Set(lib.shelves.map((s) => s.id));
  const ids = new Set();
  const files = new Set(fs.readdirSync(new URL('audio/', ROOT)));
  for (const t of [...lib.tracks, ...waiting]) {
    assert.ok(!ids.has(t.id), `${t.id} twice`);
    ids.add(t.id);
    for (const k of ['title', 'composer', 'by', 'license', 'source']) assert.ok(t[k], `${t.id}: ${k}`);
    assert.match(t.file, /^[\w-]+\.mp3$/);
    assert.ok(files.has(t.file), `${t.file} missing`);
    assert.match(t.license, /^(public domain|CC0|CC BY(-SA)? [\d.]+)$/, `${t.id}: ${t.license}`);
    assert.match(t.source, /^https:\/\//);
    assert.ok(t.shelves.length && t.shelves.every((s) => shelves.has(s)), t.id);
    assert.ok(t.secs > 0);
  }
  for (const s of shelves) assert.ok(lib.tracks.some((t) => t.shelves.includes(s)), `${s} empty`);
  assert.deepEqual(cleanLibrary(lib), lib, 'the repo\'s file passes the Worker\'s check as it is');
  if (waiting.length) assert.deepEqual(cleanLibrary({ shelves: lib.shelves, tracks: waiting }).tracks, waiting);
  for (const f of files) assert.ok([...lib.tracks, ...waiting].some((t) => t.file === f), `${f} not in library.json or new.json`);
});

test('the recordings come by byte range', async () => {
  const env = { ASSETS: { async fetch() {
    return new Response(new Uint8Array(500), { headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': '500' } });
  } } };
  const r = await W.default.fetch(new Request('https://x.test/library/audio/vltava.mp3', { headers: { Range: 'bytes=100-199' } }), env, {});
  assert.equal(r.status, 206);
  assert.equal(r.headers.get('Content-Range'), 'bytes 100-199/500');
  const page = await W.default.fetch(new Request('https://x.test/library/library.js', { headers: { Range: 'bytes=0-1' } }), env, {});
  assert.equal(page.status, 200);
});

let mock, browser;
before(async () => { mock = await startMock({ headers: true }); browser = await chromium.launch(); });
after(async () => { await browser?.close(); await mock?.close(); });

test('shelves, a credited track, and on through the shelf', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(mock.base + '/library/');
  await page.waitForSelector('.track');
  assert.equal(await page.locator('.shelf').count(), lib.shelves.length);

  await page.click(`.chip[href="#${SHELF.id}"]`);
  await page.waitForFunction(() => document.querySelectorAll('.shelf').length === 1);
  const onShelf = lib.tracks.filter((t) => t.shelves.includes(SHELF.id));
  assert.equal(await page.locator('.track').count(), onShelf.length);

  await page.locator('.track').first().click();
  await page.waitForSelector('#player:not([hidden])');
  assert.equal(await page.textContent('#now-title'), onShelf[0].title);
  assert.equal(await page.getAttribute('#credit a', 'href'), onShelf[0].source);
  assert.match(await page.textContent('#credit'), new RegExp(onShelf[0].by.replace(/[^\w ]/g, '.')));
  await page.waitForFunction(() => document.getElementById('audio').currentTime > 0.2, null, { timeout: 10000 });

  await page.click('#next');
  assert.equal(await page.textContent('#now-title'), onShelf[1].title);
  await page.click('#play');
  await page.waitForFunction(() => document.getElementById('audio').paused);
  assert.deepEqual(errors, []);
  await page.close();
});

/* ---------- Publishing ---------- */

const T = (o = {}) => ({ id: 'a', file: 'a.mp3', title: 'A', composer: 'C', by: 'B', license: 'CC0', source: 'https://archive.org/x', shelves: ['s'], secs: 60, ...o });
const one = (o) => cleanLibrary({ shelves: [{ id: 's', name: 'S' }], tracks: [T(o)] });

test('only free licenses, a shelf, a source and a recording', () => {
  for (const l of ['public domain', 'CC0', 'CC BY 4.0', 'CC BY-SA 2.0']) assert.equal(typeof one({ license: l }), 'object', l);
  for (const l of ['CC BY-NC 4.0', 'CC BY-ND 4.0', 'all rights reserved', '']) assert.match(one({ license: l }), /license/, l);
  assert.match(one({ shelves: ['nope'] }), /shelf/);
  assert.match(one({ source: 'http://archive.org/x' }), /source/);
  assert.match(one({ file: '../x.mp3' }), /recording/);
  assert.match(one({ file: '/api/live/library/zz.mp3' }), /recording/);
  assert.equal(one({ file: '/api/live/library/0123456789abcdef.mp3' }).tracks[0].file, '/api/live/library/0123456789abcdef.mp3');
  assert.match(one({ composer: ' ' }), /composer/);
  assert.match(one({ secs: 0 }), /length/);
  assert.deepEqual(Object.keys(one({ extra: 1 }).tracks[0]), ['id', 'file', 'title', 'composer', 'by', 'license', 'source', 'shelves', 'secs']);
});

test('the Worker: uploads by range, publishing needs every upload, only the studio changes it', async () => {
  const store = new Map();
  const storage = {
    async get(k) { return Array.isArray(k) ? new Map(k.filter((x) => store.has(x)).map((x) => [x, store.get(x)])) : store.get(k); },
    async put(k, v) { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) store.set(a, b); else store.set(k, v); },
    async delete(k) { for (const x of [].concat(k)) store.delete(x); }
  };
  const live = new W.Live({ storage }, {});
  const env = { LIVE: { idFromName: (n) => n, get: () => live }, ACCESS_TEAM: 'example.cloudflareaccess.com', ACCESS_AUD: 'aud' };
  const go = (path, init) => W.default.fetch(new Request('https://mrwashburnmusic.com' + path, init), env, { waitUntil() {} });
  const up = '0123456789abcdef';
  assert.equal((await go('/studio/api/live/library', { method: 'PUT', body: JSON.stringify(lib) })).status, 401);
  assert.equal((await go(`/studio/api/live/library/${up}.mp3`, { method: 'PUT', body: new Uint8Array([0x49, 0x44, 0x33]) })).status, 401);
  assert.equal((await go('/api/live/library.json')).status, 404);

  // Straight to the object, past the sign-in: 2.5 MB, so it spans three pieces.
  const bytes = new Uint8Array(2.5 * 1024 * 1024).map((_, i) => i % 251);
  bytes.set([0x49, 0x44, 0x33]);
  await live.putLibAudio(up, bytes.buffer);
  const whole = await go(`/api/live/library/${up}.mp3`);
  assert.equal(whole.status, 200);
  assert.deepEqual(new Uint8Array(await whole.arrayBuffer()), bytes);
  const part = await go(`/api/live/library/${up}.mp3`, { headers: { Range: `bytes=${1024 * 1024 - 2}-${1024 * 1024 + 1}` } });
  assert.equal(part.status, 206);
  assert.equal(part.headers.get('Content-Range'), `bytes ${1024 * 1024 - 2}-${1024 * 1024 + 1}/${bytes.length}`);
  assert.deepEqual(new Uint8Array(await part.arrayBuffer()), bytes.subarray(1024 * 1024 - 2, 1024 * 1024 + 2));
  const tail = await go(`/api/live/library/${up}.mp3`, { headers: { Range: 'bytes=-3' } });
  assert.deepEqual(new Uint8Array(await tail.arrayBuffer()), bytes.subarray(-3));
  assert.equal((await go(`/api/live/library/${up}.mp3`, { headers: { Range: `bytes=${bytes.length}-` } })).status, 416);

  const withUp = { ...lib, tracks: [...lib.tracks, T({ id: 'new-one', file: `/api/live/library/${up}.mp3`, shelves: [lib.shelves[0].id] })] };
  const missing = { ...lib, tracks: [...lib.tracks, T({ id: 'other', file: '/api/live/library/fedcba9876543210.mp3', shelves: [lib.shelves[0].id] })] };
  assert.equal((await live.putLibrary(JSON.stringify(missing), ['fedcba9876543210'])).status, 409);
  assert.equal((await live.putLibrary(JSON.stringify(withUp), [up])).status, 200);
  assert.equal((await (await go('/api/live/library.json')).json()).tracks.at(-1).id, 'new-one');

  // An upload nothing plays goes a week after it came.
  store.get('libaudio')[up].at = Date.now() - 8 * 24 * 3600 * 1000;
  await live.putLibrary(JSON.stringify(withUp), [up]);
  assert.ok(store.has(`libaudio:${up}:0`), 'still played: kept');
  await live.putLibrary(JSON.stringify(lib), []);
  assert.ok(!store.has(`libaudio:${up}:0`) && !store.has(`libaudio:${up}:2`));
  assert.equal((await go(`/api/live/library/${up}.mp3`)).status, 404);
});

/* ---------- The studio ---------- */

test('the studio: reorder, a new shelf, take away and put back, upload, publish', async () => {
  const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  let sent = null, uploaded = null;
  await page.route('**/studio/api/live/library', (r) => { sent = JSON.parse(r.request().postData()); r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await page.route(/\/studio\/api\/live\/library\/[0-9a-f]+\.mp3$/, (r) => { uploaded = r.request().url(); r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await page.goto(mock.base + '/studio/library/');
  await page.waitForSelector('.track');
  const publish = page.getByRole('button', { name: 'Publish to site' });
  assert.ok(await publish.isDisabled(), 'nothing to publish yet');

  // Move the shelf's second track up.
  const onShelf = lib.tracks.filter((t) => t.shelves.includes(SHELF.id));
  await page.locator('.seg button', { hasText: SHELF.name }).click();
  await page.getByRole('button', { name: `Move up, ${onShelf[1].title}` }).click();
  assert.deepEqual(await page.locator('.track .title').evaluateAll((l) => l.slice(0, 2).map((i) => i.value)), [onShelf[1].title, onShelf[0].title]);

  // Take one away; it waits under Removed.
  const gone = onShelf[2];
  await page.locator('.track', { has: page.getByLabel(`Title, ${gone.title}`) }).getByRole('button', { name: 'Remove' }).click();
  await page.getByRole('button', { name: 'Remove it?' }).click();
  await page.locator('.seg button', { hasText: 'Removed' }).click();
  assert.deepEqual(await page.locator('.gone-title').allInnerTexts(), [gone.title]);

  // A new shelf, with a new recording on it.
  await page.getByRole('button', { name: 'New shelf' }).click();
  await page.getByLabel('Shelf name').fill('Lullabies');
  await page.getByLabel('Shelf name').press('Enter');
  await page.getByLabel('Shelf name').blur();
  const mp3 = fs.readFileSync(new URL('audio/' + lib.tracks[0].file, ROOT));
  await page.locator('input[type=file]').setInputFiles({ name: 'Brahms_Lullaby.mp3', mimeType: 'audio/mpeg', buffer: mp3 });
  await page.getByLabel('Title, Brahms Lullaby').waitFor();
  assert.match(uploaded, /\/studio\/api\/live\/library\/[0-9a-f]{16}\.mp3$/);
  assert.ok(await publish.isDisabled(), 'it needs its credit first');
  const row = page.locator('.track', { has: page.getByLabel('Title, Brahms Lullaby') });
  const offered = await row.locator('select option').evaluateAll((l) => l.map((o) => o.value).filter(Boolean));
  assert.ok(offered.length && offered.every((l) => LICENSE.test(l)), 'the license menu offers only what the Worker takes');
  // Each change redraws the list, as leaving a field does.
  const type = async (label, text) => { const f = page.getByLabel(`${label}, Brahms Lullaby`); await f.fill(text); await f.blur(); };
  await type('Composer', 'Johannes Brahms');
  await type('Played by', 'Someone, piano');
  await page.getByLabel('License, Brahms Lullaby').selectOption('CC0');
  await type('Source link', 'https://archive.org/details/lullaby');
  await page.waitForFunction(() => !document.querySelector('.track.bad'));

  // Move the new shelf to the front, and publish.
  for (let i = 0; i < lib.shelves.length; i++) await page.getByRole('button', { name: 'Move shelf left' }).click();
  await publish.click();
  await page.waitForFunction(() => document.querySelector('.status').textContent === 'Published');
  assert.equal(sent.shelves[0].name, 'Lullabies');
  assert.deepEqual(cleanLibrary(sent), sent, 'what the studio sends passes the Worker\'s check');
  const added = sent.tracks.find((t) => t.title === 'Brahms Lullaby');
  assert.deepEqual(added.shelves, [sent.shelves[0].id]);
  assert.match(added.file, /^\/api\/live\/library\/[0-9a-f]{16}\.mp3$/);
  assert.equal(added.secs, lib.tracks[0].secs);
  assert.ok(!sent.tracks.some((t) => t.id === gone.id));
  const sentShelf = sent.tracks.filter((t) => t.shelves.includes(SHELF.id)).map((t) => t.id);
  assert.deepEqual(sentShelf.slice(0, 2), [onShelf[1].id, onShelf[0].id]);

  // Put it back.
  await page.locator('.seg button', { hasText: 'Removed' }).click();
  await page.getByRole('button', { name: 'Put back' }).click();
  assert.equal(await page.locator('.seg button', { hasText: 'Removed' }).count(), 0);
  assert.ok(await publish.isEnabled());
  assert.deepEqual(errors, []);
  await page.close();
});

test('the studio: recordings waiting in the repo are heard, added and published', async () => {
  const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const one = (id) => ({ ...T({ id, title: `Piece ${id}`, shelves: [SHELF.id] }), file: lib.tracks[0].file });
  // One of them is published already, so it isn't new.
  await page.route('**/library/new.json', (r) => r.fulfill({ json: { tracks: [one('n1'), one('n2'), one('n3'), lib.tracks[0]] } }));
  let sent = null;
  await page.route('**/studio/api/live/library', (r) => { sent = JSON.parse(r.request().postData()); r.fulfill({ json: { ok: true } }); });
  await page.goto(mock.base + '/studio/library/');
  await page.locator('.seg button', { hasText: 'New' }).click();
  assert.deepEqual(await page.locator('.gone-title').allInnerTexts(), ['Piece n1', 'Piece n2', 'Piece n3']);
  assert.doesNotMatch(await page.locator('#app').innerText(), /\bnull\b/);
  await page.getByRole('button', { name: 'Listen to Piece n1' }).click();
  await page.getByRole('button', { name: 'Stop Piece n1' }).waitFor();
  await page.getByRole('button', { name: 'Add, Piece n2' }).click();
  assert.deepEqual(await page.locator('.gone-title').allInnerTexts(), ['Piece n1', 'Piece n3']);
  await page.getByRole('button', { name: 'Add all' }).click();
  assert.equal(await page.locator('.seg button', { hasText: 'New' }).count(), 0);
  await page.getByRole('button', { name: 'Publish to site' }).click();
  await page.waitForFunction(() => document.querySelector('.status').textContent === 'Published');
  assert.deepEqual(sent.tracks.slice(-3).map((t) => t.id), ['n2', 'n1', 'n3']);
  assert.deepEqual(cleanLibrary(sent), sent);
  assert.deepEqual(errors, []);
  await page.close();
});

test('the nightly backup keeps recordings waiting in new.json, and drops the published ones', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pull-'));
  fs.mkdirSync(path.join(dir, 'library/audio'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'tools'));
  fs.mkdirSync(path.join(dir, 'assets/sounds'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'assets/sounds/index.json'), '{}');
  fs.copyFileSync(new URL('../tools/pull_live.py', ROOT), path.join(dir, 'tools/pull_live.py'));
  for (const f of ['old', 'gone', 'in', 'wait']) fs.writeFileSync(path.join(dir, `library/audio/${f}.mp3`), f);
  const t = (id) => T({ id, file: `${id}.mp3` });
  fs.writeFileSync(path.join(dir, 'library/new.json'), JSON.stringify({ tracks: [t('in'), t('wait')] }));
  const live = http.createServer((q, r) => {
    if (q.url !== '/api/live/library.json') { r.writeHead(404); r.end(); return; }
    r.end(JSON.stringify({ shelves: [{ id: 's', name: 'S' }], tracks: [t('old'), t('in')] }));
  });
  await new Promise((ok) => live.listen(0, '127.0.0.1', ok));
  try {
    await promisify(execFile)('python3', [path.join(dir, 'tools/pull_live.py'), `http://127.0.0.1:${live.address().port}`]);
    const ids = (f) => JSON.parse(fs.readFileSync(path.join(dir, 'library', f), 'utf8')).tracks.map((x) => x.id);
    assert.deepEqual(ids('new.json'), ['wait']);
    assert.deepEqual(ids('library.json'), ['old', 'in']);
    assert.deepEqual(fs.readdirSync(path.join(dir, 'library/audio')).sort(), ['in.mp3', 'old.mp3', 'wait.mp3']);
  } finally {
    live.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

/* ---------- Heard and starred, on this device ---------- */

test('heard means enough of it really played', async () => {
  const { listener, enough } = await import('../library/mine.js');
  assert.equal(enough(200), 30);
  assert.equal(enough(20), 10);
  let now = 0;
  const l = listener(() => now);
  l.restart();
  now = 5; assert.equal(l.to(5), 5);
  now = 6; assert.equal(l.to(180), 6, 'a skip ahead counts only the second that passed');
  now = 7; assert.equal(l.to(10), 6, 'going back takes nothing off');
  now = 100; l.from(10); now = 101;
  assert.equal(l.to(11), 7, 'a pause counts for nothing');
  now = 131; assert.equal(l.to(41), 37, 'a locked screen that reports late still counts');
  l.restart(); assert.equal(l.to(0), 0);
});

test('unheard dots and stars, kept on the device', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const page = await ctx.newPage();
  const errors = [], sent = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => { if (r.method() !== 'GET') sent.push(r.postData() || ''); });
  // Two short ones, so half of one goes by quickly, and nothing else to hear.
  const [a, b] = lib.tracks.filter((t) => t.shelves.includes(SHELF.id));
  const small = { shelves: [SHELF], tracks: [{ ...a, shelves: [SHELF.id], secs: 2 }, { ...b, shelves: [SHELF.id], secs: 600 }] };
  await page.route('**/api/live/library.json', (r) => r.fulfill({ json: small }));
  await page.goto(mock.base + '/library/');
  const card = (t) => page.locator(`.track[data-id="${t.id}"]`);
  const starOn = (t) => page.locator(`.tracks .star[data-id="${t.id}"]`);
  const chip = (name) => page.locator('.chip', { hasText: name });
  await card(a).waitFor();
  assert.equal(await page.locator('.track.unheard').count(), 2);
  assert.match(await card(a).getAttribute('aria-label'), /not heard yet/);
  assert.ok(await chip('Not heard yet').isVisible());
  assert.ok(await chip('Starred').isHidden(), 'nothing starred yet');

  await chip('Not heard yet').click();
  await card(a).click();
  await page.waitForFunction(() => document.querySelectorAll('.track.unheard').length === 1);
  assert.equal(await page.locator('.track').count(), 2, 'the card stays put once heard');
  assert.doesNotMatch(await card(a).getAttribute('aria-label'), /not heard/);
  await page.click('#next');
  assert.equal(await page.textContent('#now-title'), b.title, 'Next goes on through what was listed');

  // Skipping through isn't hearing it.
  await page.evaluate(() => { const s = document.getElementById('seek'); s.value = String(s.max * .9); s.dispatchEvent(new Event('input')); s.dispatchEvent(new Event('change')); });
  await page.waitForTimeout(700);
  assert.equal(await page.locator('.track.unheard').count(), 1);

  // A star in the player shows on the card, and the other way round.
  await page.click('#star');
  assert.equal(await starOn(b).getAttribute('aria-pressed'), 'true');
  await starOn(b).click();
  assert.equal(await page.getAttribute('#star', 'aria-pressed'), 'false');
  await starOn(b).click();
  await page.reload();
  await card(b).waitFor();
  assert.equal(await page.locator('.track.unheard').count(), 1, 'remembered');
  await page.locator('.chip[data-id=""]').click();
  await chip('Starred').click();
  assert.deepEqual(await page.locator('.t-title').allInnerTexts(), [b.title]);
  await starOn(b).click();
  assert.equal(await page.locator('.track').count(), 1, 'it can be starred again');
  await starOn(b).click();

  // Another tab follows along.
  const other = await ctx.newPage();
  await other.route('**/api/live/library.json', (r) => r.fulfill({ json: small }));
  await other.goto(mock.base + '/library/');
  await other.locator(`.tracks .star[data-id="${a.id}"]`).click();
  await page.locator('.chip[data-id=""]').click();
  await page.waitForFunction((id) => document.querySelector(`.tracks .star[data-id="${id}"]`)?.getAttribute('aria-pressed') === 'true', a.id);

  assert.ok(sent.every((s) => !s.includes(a.id) && !s.includes(b.id)), 'never sent');
  assert.deepEqual(errors, []);
  await ctx.close();
});
