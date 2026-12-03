/* Kyle's own words and pictures in the Instrument Museum: what clean.js keeps (only plain text
   that differs, for things the museum has), the Worker publishing it from the studio only and
   keeping its pictures, and in Chromium with the site's headers: the museum showing them, and
   the studio's Museum tool writing them. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { register, createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

register('./cf-loader.mjs', import.meta.url);
const { cleanMuseum, museumPics } = await import('../museum/clean.js');
const W = await import('../worker/index.js');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const PIC = '/api/live/pic/0123456789abcdef.jpg';

test('clean.js: only plain text, in range, for rooms, instruments, families, stops and questions the museum has', () => {
  assert.deepEqual(cleanMuseum({}), {});
  assert.deepEqual(cleanMuseum({
    title: '  Mr. W’s <b>Museum</b> ', tagline: '',
    rooms: { strings: { name: 'String Hall', intro: 'Bow it.\n\n\n\nPluck it.', hue: '#aa3300', extra: 1 }, attic: { name: 'No such room' } },
    exhibits: { piano: { name: 'Piano', facts: ['  One ', '', 'Two'], note: 'I play this one.', pic: PIC, alt: 'My piano' }, viola: { alt: 'no picture' }, nope: { name: 'x' } },
    families: { brass: { short: 'Brassy' } },
    tour: { piano: { say: 'Hello' }, attic: { say: 'x' } },
    quiz: { world: { why: 'Thumbs!' } },
    other: 'dropped',
  }), {
    title: 'Mr. W’s bMuseum/b',
    rooms: { strings: { name: 'String Hall', intro: 'Bow it.\n\nPluck it.', hue: '#AA3300' } },
    exhibits: { piano: { name: 'Piano', note: 'I play this one.', alt: 'My piano', facts: ['One', 'Two'], pic: PIC } },
    families: { brass: { short: 'Brassy' } },
    tour: { piano: { say: 'Hello' } },
    quiz: { world: { why: 'Thumbs!' } },
  });
  assert.deepEqual(cleanMuseum({ exhibits: { piano: { pic: '/museum/pics/0123456789abcdef.jpg' } } }), { exhibits: { piano: { pic: '/museum/pics/0123456789abcdef.jpg' } } });
  assert.match(cleanMuseum({ exhibits: { piano: { pic: 'https://example.com/a.jpg' } } }), /picture/);
  assert.match(cleanMuseum({ exhibits: { piano: { pic: '/museum/media/piano.webp' } } }), /picture/);
  assert.match(cleanMuseum({ rooms: { brass: { hue: 'red' } } }), /colour/);
  assert.match(cleanMuseum({ title: 'x'.repeat(61) }), /too long/);
  assert.match(cleanMuseum({ exhibits: { piano: { facts: Array(9).fill('x') } } }), /at most 8/);
  assert.match(cleanMuseum({ exhibits: { piano: { facts: 'one' } } }), /not a list/);
  assert.match(cleanMuseum([]), /not museum/);
  assert.deepEqual(museumPics({ exhibits: { piano: { pic: PIC }, viola: { pic: '/museum/pics/0123456789abcdef.jpg' } } }), ['0123456789abcdef']);
});

function memStorage() {
  const store = new Map();
  const copy = (v) => (v === undefined ? undefined : structuredClone(v));
  return {
    async get(k) { return Array.isArray(k) ? new Map(k.filter((x) => store.has(x)).map((x) => [x, copy(store.get(x))])) : copy(store.get(k)); },
    async put(k, v) { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) store.set(a, copy(b)); else store.set(k, copy(v)); },
    async delete(k) { for (const x of [].concat(k)) store.delete(x); },
  };
}
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xda, 0, 2, 1, 2, 0xff, 0xd9]);

test('the Worker: the museum’s changes, only from the studio; a placard’s picture stays while the news changes', async () => {
  const storage = memStorage();
  const live = new W.Live({ storage }, {});
  const env = { LIVE: { idFromName: (n) => n, get: () => live }, ACCESS_TEAM: 'example.cloudflareaccess.com', ACCESS_AUD: 'aud' };
  const go = (path, init) => W.default.fetch(new Request('https://mrwashburnmusic.com' + path, init), env, { waitUntil() {} });
  const mine = { exhibits: { piano: { note: 'Mine', pic: PIC } } };
  assert.equal((await go('/api/live/museum.json')).status, 404);
  assert.equal((await go('/studio/api/live/museum', { method: 'PUT', body: JSON.stringify(mine) })).status, 401);
  assert.equal((await go('/api/live/museum.json', { method: 'PUT', body: JSON.stringify(mine) })).status, 405);

  const id = '0123456789abcdef';
  assert.equal((await live.putMuseum(JSON.stringify(mine), [id])).status, 409);
  await live.putPic(id, JPEG.buffer);
  assert.equal((await live.putMuseum(JSON.stringify(mine), [id])).status, 200);
  assert.deepEqual(await (await go('/api/live/museum.json')).json(), mine);

  // A week on, the news changing leaves the placard's picture; the museum letting it go does not.
  const old = Date.now() - 8 * 24 * 3600 * 1000;
  const newsPic = 'fedcba9876543210';
  await live.putPic(newsPic, JPEG.buffer);
  await live.putWithPics('news', JSON.stringify({ heading: 'News', posts: [{ id: 'a', date: '2026-12-03', who: 'all', title: 'x', text: '', pic: `/api/live/pic/${newsPic}.jpg` }] }), [newsPic]);
  await storage.put('pics', { [id]: old, [newsPic]: old });
  await live.putWithPics('news', JSON.stringify({ heading: 'News', posts: [] }), []);
  assert.equal((await go(`/api/live/pic/${id}.jpg`)).status, 200);
  assert.equal((await go(`/api/live/pic/${newsPic}.jpg`)).status, 404);
  await live.putMuseum('{}', []);
  assert.equal((await go(`/api/live/pic/${id}.jpg`)).status, 404);
});

/* ---------- In Chromium ---------- */

let browser, mock;
before(async () => {
  mock = await startMock({ headers: true });
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  await mock?.close();
});

const IMG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

async function open(path, { museum = null, storage = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 850 }, reducedMotion: 'reduce' });
  if (storage) await ctx.addInitScript((s) => { if (!localStorage.getItem('seeded')) { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); localStorage.setItem('seeded', '1'); } }, storage);
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await p.route('**/api/live/museum.json', (r) => (museum ? r.fulfill({ contentType: 'application/json', body: JSON.stringify(museum) }) : r.fulfill({ status: 404, body: '{}' })));
  await p.route(/\/api\/live\/pic\//, (r) => (r.request().method() === 'GET' ? r.fulfill({ contentType: 'image/png', body: IMG }) : r.fallback()));
  await p.goto(mock.base + path);
  return { p, ctx, errors };
}

test('the museum shows what Kyle published: title, rooms, placards, families, the tour and the quiz', async () => {
  const { p, ctx, errors } = await open('/museum/', { museum: {
    title: 'Mr. W’s Museum', tagline: 'Play it all.',
    rooms: { strings: { name: 'String Hall', intro: 'Bow it & pluck it.', hue: '#AA3300' } },
    exhibits: { violin: { name: 'Fiddle', facts: ['Four strings & a bow.', 'Tuned in fifths.'], note: 'My first instrument.', pic: PIC, alt: 'My old fiddle' } },
    families: { brass: { short: 'Brassy' } },
    tour: { piano: { say: 'Welcome, friends!' } },
    quiz: { keyboard: { ask: 'What is inside a piano?' } },
  } });
  await p.waitForSelector('#plan svg');
  assert.equal(await p.locator('.hall-top h1').innerText(), 'Mr. W’s Museum');
  assert.equal(await p.locator('.hall-top .tagline').innerText(), 'Play it all.');
  assert.equal(await p.title(), 'Mr. W’s Museum · Mr. Washburn Music');
  assert.ok((await p.locator('#families').innerText()).includes('Brassy'));

  await p.goto(mock.base + '/museum/#room/strings');
  await p.waitForSelector('.wall-text');
  assert.equal(await p.locator('.wall-text h3').innerText(), 'String Hall');
  assert.equal(await p.locator('.wall-text p').first().innerText(), 'Bow it & pluck it.');

  await p.goto(mock.base + '/museum/#violin');
  await p.waitForSelector('#ex-name:text-is("Fiddle")');
  await p.click('#info');
  await p.waitForSelector('#placard[open]');
  assert.deepEqual(await p.locator('#pl-facts li').allInnerTexts(), ['Four strings & a bow.', 'Tuned in fifths.']);
  assert.equal(await p.locator('#pl-note').innerText(), 'My first instrument.');
  assert.equal(await p.locator('#pl-art img').getAttribute('src'), PIC);
  assert.equal(await p.locator('#pl-art img').getAttribute('alt'), 'My old fiddle');
  assert.equal(await p.locator('#pl-art figcaption').count(), 0);
  assert.equal(await p.locator('#pl-fam').innerText(), 'STRING HALL');
  await p.click('#placard-close');

  // An instrument he left alone keeps the museum's own placard, without a note.
  await p.goto(mock.base + '/museum/#cello');
  await p.waitForSelector('#ex-name:text-is("Cello")');
  await p.click('#info');
  await p.waitForSelector('#placard[open]');
  assert.equal(await p.isVisible('#pl-note'), false);
  assert.ok((await p.locator('#pl-facts li').count()) >= 3);
  await p.click('#placard-close');

  await p.goto(mock.base + '/museum/#tour/1');
  await p.waitForSelector('#docent .say');
  assert.equal(await p.locator('#docent .say').innerText(), 'Welcome, friends!');
  await p.goto(mock.base + '/museum/#quiz');
  await p.waitForSelector('#quiz-main');
  assert.ok((await p.locator('#quiz-main').innerText()).length > 0);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('the studio’s Museum tool: change words, a placard and a picture; preview the draft; publish what clean.js keeps', async () => {
  const { p, ctx, errors } = await open('/studio/museum/');
  let sent = null;
  const ups = [];
  await p.route('**/studio/api/live/museum', async (r) => { sent = JSON.parse(r.request().postData()); await r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await p.route(/\/studio\/api\/live\/pic\//, async (r) => { ups.push({ url: r.request().url(), body: r.request().postDataBuffer() }); await r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await p.waitForSelector('.mu-edit h2:text-is("Entrance")');
  assert.equal(await p.inputValue('[aria-label="Title"]'), 'Instrument Museum');
  assert.equal(await p.isDisabled('button:text-is("Publish to site")'), true);
  await p.fill('[aria-label="Title"]', 'Mr. W’s Museum');
  assert.equal(await p.locator('.mu-item.on .mu-dot').count(), 1);
  assert.equal(await p.isDisabled('button:text-is("Publish to site")'), false);

  // A room: its name and colour; its instruments open under it.
  await p.click('.mu-item.room:has-text("Strings")');
  await p.fill('[aria-label="Name"]', 'String Hall');
  assert.equal(await p.locator('.mu-item.room.on span').first().innerText(), 'String Hall');
  await p.click('.mu-ex:has-text("Violin")');
  await p.waitForSelector('.mu-edit h2:text-is("Violin")');
  await p.fill('[aria-label="Fact 1"]', 'The smallest one, and the highest.');
  await p.click('button[aria-label="Fact 4: take it off"]');
  assert.equal(await p.locator('.mu-facts li').count(), 3);
  await p.click('button:text-is("+ Add a fact")');
  assert.equal(await p.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Fact 4');
  await p.keyboard.type('Mine is from 1922.');
  await p.fill('[aria-label="My note"]', 'Ask me to play it!');

  // A picture goes up drawn afresh, without what a camera keeps in the file.
  const photo = await p.evaluate(async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 40, height: 30 });
    c.getContext('2d').fillRect(0, 0, 40, 30);
    const b = new Uint8Array(await (await new Promise((d) => c.toBlob(d, 'image/jpeg'))).arrayBuffer());
    return [...b];
  });
  const exif = Buffer.from([0xff, 0xe1, 0, 8, 0x45, 0x78, 0x69, 0x66, 0, 0]);
  const camera = Buffer.concat([Buffer.from(photo.slice(0, 2)), exif, Buffer.from(photo.slice(2))]);
  await p.setInputFiles('[aria-label="Picture file"]', { name: 'IMG_1.jpg', mimeType: 'image/jpeg', buffer: camera });
  await p.waitForSelector('[aria-label="What the picture shows"]');
  assert.equal(ups.length, 1);
  assert.equal(W.plainJpeg(new Uint8Array(ups[0].body)), true);
  const [, id] = /\/pic\/([0-9a-f]{16})\.jpg$/.exec(ups[0].url);
  await p.fill('[aria-label="What the picture shows"]', 'My violin');

  // ↺ puts the museum's words back.
  await p.fill('[aria-label="Name"]', 'Fiddle');
  await p.click('button[aria-label="Name: put back the museum’s words"]');
  assert.equal(await p.inputValue('[aria-label="Name"]'), 'Violin');

  // The draft shows in the museum, in this browser only.
  const preview = await ctx.newPage();
  await preview.route(/\/api\/live\/pic\//, (r) => r.fulfill({ contentType: 'image/png', body: IMG }));
  await preview.goto(mock.base + '/museum/?preview#violin');
  await preview.waitForSelector('#ex-name:text-is("Violin")');
  await preview.click('#info');
  await preview.waitForSelector('#placard[open]');
  assert.equal(await preview.locator('#pl-note').innerText(), 'Ask me to play it!');
  assert.equal(await preview.locator('#pl-fam').innerText(), 'STRING HALL');
  await preview.close();

  await p.click('.mu-item:has-text("Audio tour")');
  await p.fill('.mu-group >> nth=0 >> [aria-label="What the guide says"]', 'Welcome, friends!');

  await p.click('button:text-is("Publish to site")');
  await p.waitForSelector('.status:text-is("Published")');
  const violin = (await import('../museum/data.js')).byId.violin;
  assert.deepEqual(sent, {
    title: 'Mr. W’s Museum',
    rooms: { strings: { name: 'String Hall' } },
    exhibits: { violin: { note: 'Ask me to play it!', alt: 'My violin', facts: ['The smallest one, and the highest.', ...violin.facts.slice(1, 3), 'Mine is from 1922.'], pic: `/api/live/pic/${id}.jpg` } },
    tour: { piano: { say: 'Welcome, friends!' } },
  });
  assert.deepEqual(cleanMuseum(sent), sent);
  assert.equal(await p.isDisabled('button:text-is("Publish to site")'), true);
  assert.equal(await p.evaluate(() => localStorage.getItem('studio-museum-draft')), null);
  assert.deepEqual(errors, []);
  await ctx.close();
});
