/* Music Library (library/): recordings on shelves, each credited while it plays.
   - Every track in library.json has its file, a known shelf, a license and a source link;
     no non-commercial or no-derivatives license ever gets in.
   - The recordings come by byte range through the Worker (long pieces, iPads).
   - The page: shelves, a shelf chip shows only that shelf, a track plays with its credit,
     and Next goes on through the same shelf. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register, createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

register('./cf-loader.mjs', import.meta.url);
const W = await import('../worker/index.js');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = new URL('../library/', import.meta.url);
const lib = JSON.parse(fs.readFileSync(new URL('library.json', ROOT), 'utf8'));

test('every track is complete, free to use, and on a shelf', () => {
  const shelves = new Set(lib.shelves.map((s) => s.id));
  const ids = new Set();
  const files = new Set(fs.readdirSync(new URL('audio/', ROOT)));
  for (const t of lib.tracks) {
    assert.ok(!ids.has(t.id), `${t.id} twice`);
    ids.add(t.id);
    for (const k of ['title', 'composer', 'by', 'license', 'source']) assert.ok(t[k], `${t.id}: ${k}`);
    assert.match(t.file, /^[\w-]+\.mp3$/);
    assert.ok(files.has(t.file), `${t.file} missing`);
    assert.match(t.license, /^(public domain|CC0|CC BY(-SA)? [\d.]+)$/, `${t.id}: ${t.license}`);
    assert.match(t.source, /^https:\/\/(commons\.wikimedia\.org|archive\.org)\//);
    assert.ok(t.shelves.length && t.shelves.every((s) => shelves.has(s)), t.id);
    assert.ok(t.secs > 0);
  }
  for (const s of shelves) assert.ok(lib.tracks.some((t) => t.shelves.includes(s)), `${s} empty`);
  for (const f of files) assert.ok(lib.tracks.some((t) => t.file === f), `${f} not in library.json`);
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

  await page.click('.chip[href="#roots"]');
  await page.waitForFunction(() => document.querySelectorAll('.shelf').length === 1);
  const roots = lib.tracks.filter((t) => t.shelves.includes('roots'));
  assert.equal(await page.locator('.track').count(), roots.length);

  await page.locator('.track').first().click();
  await page.waitForSelector('#player:not([hidden])');
  assert.equal(await page.textContent('#now-title'), roots[0].title);
  assert.equal(await page.getAttribute('#credit a', 'href'), roots[0].source);
  assert.match(await page.textContent('#credit'), new RegExp(roots[0].by.replace(/[()]/g, '.')));
  await page.waitForFunction(() => document.getElementById('audio').currentTime > 0.2, null, { timeout: 10000 });

  await page.click('#next');
  assert.equal(await page.textContent('#now-title'), roots[1].title);
  await page.click('#play');
  await page.waitForFunction(() => document.getElementById('audio').paused);
  assert.deepEqual(errors, []);
  await page.close();
});
