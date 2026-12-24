/* Music Library (library/): recordings on shelves, each credited while it plays.
   - Every track in library.json has its file, a known shelf, a license and a source link;
     no non-commercial or no-derivatives license ever gets in.
   - The recordings come by byte range through the Worker (long pieces, iPads).
   - The page: shelves, a shelf chip shows only that shelf, a track plays with its credit,
     and Next goes on through the same shelf. It plays what Kyle published first.
   - Publishing (cleanLibrary, the Worker's /api/live/library): only free licenses, every
     track on a shelf, and every uploaded recording there; uploads come by byte range.
   - The musicians over the player: a lineup for every recording, read from the credit when it
     isn't listed; they pop up, move while it plays, rest when it's paused, let taps through,
     and stand still with reduced motion.
   - The studio (/studio/library/): reorder, shelves, take away and put back, upload, publish. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register, createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

register('./cf-loader.mjs', import.meta.url);
const W = await import('../worker/index.js');
const { cleanLibrary, LICENSE } = await import('../library/clean.js');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = new URL('../library/', import.meta.url);
const lib = JSON.parse(fs.readFileSync(new URL('library.json', ROOT), 'utf8'));
// A shelf to try things on: the first with a few tracks, whatever Kyle has published.
const SHELF = lib.shelves.find((s) => lib.tracks.filter((t) => t.shelves.includes(s.id)).length >= 3);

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
    assert.match(t.source, /^https:\/\//);
    assert.ok(t.shelves.length && t.shelves.every((s) => shelves.has(s)), t.id);
    assert.ok(t.secs > 0);
  }
  for (const s of shelves) assert.ok(lib.tracks.some((t) => t.shelves.includes(s)), `${s} empty`);
  assert.deepEqual(cleanLibrary(lib), lib, 'the repo\'s file passes the Worker\'s check as it is');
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

/* ---------- The musicians over the player ---------- */

test('every recording has its musicians, and a new one is read from its credit', async () => {
  const E = await import('../library/ensembles.js');
  const { PARTS, cast } = await import('../library/players.js');
  const parts = (l) => [...E.row(l.front), ...E.row(l.back)].map((p) => p.part);
  for (const l of [...Object.values(E.TRACKS), ...Object.values(E.LINEUPS), ...lib.tracks.map(E.lineupFor)]) {
    assert.ok(E.row(l.front, false).length, 'someone comes out on a phone');
    for (const p of parts(l)) assert.ok(PARTS[p], p);
  }
  const by = (credit) => parts(E.guess({ by: credit, title: 'X' }));
  assert.deepEqual(by('Someone, piano'), ['piano']);
  assert.deepEqual(by('Someone, cello, and Someone Else, piano'), ['cello', 'piano']);
  assert.deepEqual(by('Someone and Someone Else, fiddles (1922)'), ['fiddle', 'fiddle']);
  assert.deepEqual(by('Borodin String Quartet'), ['violin', 'violin', 'viola', 'cello']);
  assert.deepEqual(by('Someone, clarinet, with the Borodin String Quartet'), ['violin', 'violin', 'viola', 'cello', 'clarinet']);
  assert.ok(by('Berlin Philharmonic').includes('conductor'));
  assert.ok(by('Someone, piano, with the Berlin Philharmonic').includes('piano'));
  assert.ok(by('United States Navy Band').includes('tuba'));
  assert.ok(by('Original Dixieland Jazz Band').includes('banjo'));
  assert.ok(by('Westminster Choir').every((p) => p === 'singer'));
  assert.deepEqual(by('Unknown'), ['gramophone', 'listener']);
  const who = cast(E.row(E.LINEUPS.quartet.front)).map((p) => p.kind);
  assert.equal(new Set(who).size, 4, 'four different animals');
});

test('what the musicians move to fits its recording', () => {
  const dir = new URL('moves/', ROOT);
  for (const file of fs.readdirSync(dir)) {
    const m = JSON.parse(fs.readFileSync(new URL(file, dir), 'utf8'));
    assert.equal(m.how.length, m.hits.length, file);
    assert.match(m.how, /^[a-o]+$/, file);
    assert.match(m.level, /^[0-9a-z]+$/, file);
    const t = lib.tracks.find((x) => `${x.id}.json` === file);
    if (!t) continue;   // taken out of the library since
    assert.ok(Math.abs(m.level.length / 10 - t.secs) < 3, `${file}: as long as its recording`);
    assert.ok(m.hits.reduce((a, b) => a + b, 0) / 100 <= t.secs + 1, file);
  }
});

test('the musicians pop up, play, rest when paused, and change with the recording', async () => {
  const { lineupFor, row } = await import('../library/ensembles.js');
  const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(mock.base + '/library/');
  await page.waitForSelector('.track');
  assert.equal(await page.locator('.stage').count(), 0, 'nobody before something plays');
  await page.click(`.chip[href="#${SHELF.id}"]`);
  const onShelf = lib.tracks.filter((t) => t.shelves.includes(SHELF.id));
  const want = (t) => { const l = lineupFor(t); return [...row(l.front, false), ...row(l.back, false)].map((p) => p.part).sort(); };
  const out = () => page.locator('.cast:not(.off) .musician').evaluateAll((l) => l.map((e) => e.dataset.part).sort());
  const pose = () => page.locator('.cast:not(.off)').evaluate((e) => [...e.querySelectorAll('.m-all, .m-arm path, [data-bit]')].map((n) => (n.getAttribute('transform') || '') + (n.getAttribute('d') || '')).join());

  await page.locator('.track').first().click();
  await page.waitForSelector('.musician');
  assert.deepEqual(await out(), want(onShelf[0]));
  await page.waitForFunction(() => document.getElementById('audio').currentTime > 1.5, null, { timeout: 15000 });
  const one = await pose();
  await page.waitForFunction(() => document.getElementById('audio').currentTime > 2.2);
  assert.notEqual(await pose(), one, 'they move with it');

  // They stand on the bar, inside the page, and a tap goes through to the list.
  const seen = await page.evaluate(() => {
    const bar = document.getElementById('player').getBoundingClientRect();
    const stage = document.querySelector('.stage').getBoundingClientRect();
    const m = document.querySelector('.musician').getBoundingClientRect();
    return { gap: bar.top - stage.bottom, wide: document.documentElement.scrollWidth, hidden: document.querySelector('.stage').getAttribute('aria-hidden'),
      through: !document.elementFromPoint(m.left + m.width / 2, m.top + m.height / 3)?.closest('.stage') };
  });
  assert.ok(Math.abs(seen.gap - 6) < 1);
  assert.equal(seen.wide, 390);
  assert.equal(seen.hidden, 'true');
  assert.ok(seen.through);

  await page.click('#play');
  await page.waitForTimeout(2200);
  const resting = await pose();
  await page.waitForTimeout(400);
  assert.equal(await pose(), resting, 'still when paused');

  await page.click('#next');
  await page.waitForFunction(() => document.querySelectorAll('.cast').length === 1 && document.querySelector('.cast:not(.off)'));
  assert.deepEqual(await out(), want(onShelf[1]));
  assert.deepEqual(errors, []);
  await page.close();
});

test('with reduced motion the musicians stand still', async () => {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, reducedMotion: 'reduce' });
  await page.goto(mock.base + '/library/');
  await page.locator('.track').first().click();
  await page.waitForSelector('.musician');
  await page.waitForFunction(() => document.getElementById('audio').currentTime > 0.5, null, { timeout: 10000 });
  const pose = () => page.locator('.m-all').evaluateAll((l) => l.map((n) => n.getAttribute('transform')).join());
  const one = await pose();
  await page.waitForTimeout(700);
  assert.equal(await pose(), one);
  assert.equal(await page.locator('.musician').first().evaluate((e) => getComputedStyle(e).animationName), 'none');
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
