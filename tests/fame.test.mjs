/* Hall of Fame (hall-of-fame/, studio/fame/): what its content may hold (clean.js, which the
   Worker checks every publish with), the Worker never sending a class's inductees before its
   reveal (sealed), a sealed copy never wiping them, and in Chromium with the site's headers:
   the countdown in measures over rests, a class's notes landing when its time comes, an inductee's page
   with their music, and the studio's tool writing (MusicXML files too), previewing and publishing. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register, createRequire } from 'node:module';
import { startMock, fixed } from './mock-server.mjs';

register('./cf-loader.mjs', import.meta.url);
const { cleanFame, sealed, keepSealed, famePics, slug, isOpen } = await import('../hall-of-fame/clean.js');
const W = await import('../worker/index.js');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const FIX = fixed('hall-of-fame/fame.json');
const clone = (o) => JSON.parse(JSON.stringify(o));
const PIC = '0123456789abcdef';
const SOON = (ms) => new Date(Date.now() + ms).toISOString();

/* A whole class, as the studio publishes it. */
const SECRET = {
  year: 2099, reveal: '2099-01-01T05:00:00.000Z',
  inductees: [
    { id: 'secret-one', name: 'Secret One', role: 'Composer', pic: `/api/live/pic/${PIC}.jpg`, blurb: 'Hidden words.' },
    { id: 'secret-two', name: 'Secret Two' },
  ],
};
const full = () => ({ classes: [clone(SECRET), clone(FIX.classes[1])] });

/* A MusicXML score of n bars, with what a real file carries besides: a doctype, a title, credits,
   layout, and any more parts. */
function score(title, n, parts = 1) {
  const notes = ['C', 'D', 'E', 'F'].map((s) => `<note default-x="12"><pitch><step>${s}</step><octave>5</octave></pitch><duration>1</duration><voice>1</voice><type>quarter</type></note>`).join('');
  const bar = (i) => `<measure number="${i + 1}" width="200"><print/>${i ? '' : '<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>'}${notes}</measure>`;
  const ids = Array.from({ length: parts }, (_, i) => `P${i + 1}`);
  return '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">\n'
    + `<score-partwise version="3.1"><work><work-title>${title}</work-title></work><identification><encoding><software>Test</software></encoding></identification><credit page="1"><credit-words>${title}</credit-words></credit>`
    + `<part-list>${ids.map((id) => `<score-part id="${id}"><part-name>${id}</part-name></score-part>`).join('')}</part-list>`
    + `${ids.map((id) => `<part id="${id}">${Array.from({ length: n }, (_, i) => bar(i)).join('')}</part>`).join('')}</score-partwise>`;
}

test('a publish keeps only what the page reads, and says what is wrong', () => {
  assert.deepEqual(cleanFame(FIX), FIX);
  const d = full();
  d.extra = 1;
  d.classes[0].title = 'x';
  d.classes[0].inductees[0].secret = 'x';
  d.classes[0].inductees[0].stats = [{ label: 'Born', value: '1685', x: 1 }, { label: '', value: 'gone' }];
  d.classes[0].inductees[0].links = [{ href: 'https://www.example.com/a' }, { label: '', href: '' }];
  const tune = FIX.classes[1].inductees[0].music[1].xml;
  d.classes[0].inductees[0].music = [{ title: ' Reel ', xml: tune, bars: 2, x: 1 }, { title: 'Jig', xml: tune, bars: 9 }];
  const c = cleanFame(d);
  assert.deepEqual(Object.keys(c), ['classes']);
  assert.deepEqual(Object.keys(c.classes[0]), ['year', 'reveal', 'inductees']);
  assert.equal(c.classes[0].inductees[0].secret, undefined);
  assert.deepEqual(c.classes[0].inductees[0].stats, [{ label: 'Born', value: '1685' }]);
  assert.deepEqual(c.classes[0].inductees[0].links, [{ label: 'example.com', href: 'https://www.example.com/a' }]);
  assert.deepEqual(c.classes[0].inductees[0].music, [{ title: 'Reel', xml: tune, bars: 2 }, { title: 'Jig', xml: tune }]);
  assert.deepEqual(famePics(c), [PIC]);
  assert.deepEqual(c.classes.map((x) => x.year), [2099, 2026]);

  const bad = (f) => { const x = full(); f(x); return cleanFame(x); };
  assert.equal(cleanFame(null), 'no classes');
  assert.equal(bad((x) => { x.classes[1].year = 2099; }), 'Two classes of 2099');
  assert.equal(bad((x) => { x.classes[0].year = 'soon'; }), 'A class has no year');
  assert.equal(bad((x) => { x.classes[0].reveal = 'New Year'; }), "The class of 2099's reveal is not a time");
  assert.equal(bad((x) => { x.classes[0].inductees[1].name = ' '; }), 'An inductee has no name');
  assert.equal(bad((x) => { x.classes[0].inductees[1].id = 'secret-one'; }), 'bad inductee id: Secret Two');
  assert.match(bad((x) => { x.classes[0].inductees[0].pic = 'https://example.com/a.jpg'; }), /picture is not one on this site/);
  assert.match(bad((x) => { x.classes[0].inductees[0].links = [{ label: 'x', href: 'javascript:alert(1)' }]; }), /is not an https link/);
  assert.match(bad((x) => { x.classes[0].inductees[0].links = [{ label: 'x', href: 'http://example.com' }]; }), /is not an https link/);
  assert.match(bad((x) => { x.classes[0].inductees[0].creditHref = 'ftp://x'; }), /credit link/);
  assert.equal(bad((x) => { x.classes[0].inductees = Array.from({ length: 11 }, (_, i) => ({ id: `p${i}`, name: 'P' })); }), 'Too many inductees in the class of 2099');
  // Music: a few bars of a MusicXML score, as the studio slims it (no doctype), up to three tunes.
  assert.equal(bad((x) => { x.classes[0].inductees[0].music = [{ title: 'Reel', xml: '<html><script>x</script></html>' }]; }), 'Secret One\'s music "Reel" is not a MusicXML score');
  assert.equal(bad((x) => { x.classes[0].inductees[0].music = [{ xml: score('Reel', 2) }]; }), 'Secret One\'s music is not a MusicXML score');
  assert.equal(bad((x) => { x.classes[0].inductees[0].music = [{ title: 'Long', xml: `<score-partwise>${'<measure/>'.repeat(5000)}</score-partwise>` }]; }), 'Secret One\'s music "Long" is too long: a few bars, please');
  assert.equal(bad((x) => { x.classes[0].inductees[0].music = Array.from({ length: 4 }, () => ({ xml: tune })); }), 'Secret One has more than 3 tunes');
  assert.equal(slug('Antonín Dvořák'), 'antonin-dvorak');
});

test('where a picture sits in its frames: in bounds, the usual left out, and only with a picture', () => {
  const one = (p) => cleanFame({ classes: [{ year: 2030, reveal: '', inductees: [{ id: 'a', name: 'A', pic: '/assets/logo/option-f-notes-badge-icon.svg', ...p }] }] }).classes[0].inductees[0];
  assert.deepEqual(one({ fit: { x: 40, y: 35.4, zoom: 70 } }).fit, { x: 40, y: 35, zoom: 70 });
  assert.deepEqual(one({ fit: { x: -5, y: 140, zoom: 500 } }).fit, { x: 0, y: 100, zoom: 200 });
  assert.deepEqual(one({ fit: { zoom: 20 } }).fit, { x: 50, y: 20, zoom: 50 });
  assert.equal(one({ fit: { x: 50, y: 20, zoom: 100 } }).fit, undefined);
  assert.equal(one({ fit: 'big' }).fit, undefined);
  assert.equal(one({ fit: { x: 'left', y: null } }).fit, undefined);
  assert.equal(one({ pic: '', fit: { zoom: 70 } }).fit, undefined);
});

test('before its reveal a class is sealed: its year, its time and how many, never who', () => {
  const c = cleanFame(full());
  const before = sealed(c, Date.parse('2098-12-31T23:59:59Z'));
  assert.deepEqual(before.classes[0], { year: 2099, reveal: SECRET.reveal, sealed: true, count: 2 });
  assert.doesNotMatch(JSON.stringify(before), /Secret|secret|Hidden|0123456789abcdef/);
  assert.deepEqual(before.classes[1], c.classes[1]);
  assert.deepEqual(sealed(c, Date.parse(SECRET.reveal)).classes[0], c.classes[0]);
  // A class with no reveal time stays sealed.
  const none = cleanFame({ classes: [{ ...clone(SECRET), reveal: '' }] });
  assert.equal(sealed(none, Date.parse('2200-01-01')).classes[0].sealed, true);
  assert.equal(isOpen(none.classes[0]), false);
  // A sealed copy published over it keeps what was there; a new class comes in.
  const pub = cleanFame({ classes: [...sealed(c, 0).classes, { year: 2100, reveal: '', inductees: [] }] });
  assert.deepEqual(keepSealed(pub, c).classes.map((x) => x.inductees?.length), [0, 2, 2]);
  assert.deepEqual(keepSealed(pub, 'no classes'), pub);
});

function memStorage() {
  const store = new Map();
  const copy = (v) => (v === undefined ? undefined : structuredClone(v));
  return {
    async get(k) { return Array.isArray(k) ? new Map(k.filter((x) => store.has(x)).map((x) => [x, copy(store.get(x))])) : copy(store.get(k)); },
    async put(k, v) { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) store.set(a, copy(b)); else store.set(k, copy(v)); },
    async delete(k) { for (const x of [].concat(k)) store.delete(x); }
  };
}
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xda, 0, 2, 1, 2, 0xff, 0xd9]);

test('the Worker: the public gets it sealed; only the studio reads it whole or publishes; its pictures stay', async () => {
  const storage = memStorage();
  const live = new W.Live({ storage }, {});
  const env = { LIVE: { idFromName: (n) => n, get: () => live }, ACCESS_TEAM: 'example.cloudflareaccess.com', ACCESS_AUD: 'aud' };
  const go = (path, init) => W.default.fetch(new Request('https://mrwashburnmusic.com' + path, init), env, { waitUntil() {} });
  assert.equal((await go('/api/live/fame.json')).status, 404);
  assert.equal((await go('/studio/api/live/fame', { method: 'PUT', body: JSON.stringify(full()) })).status, 401);
  assert.equal((await go('/studio/api/live/fame')).status, 401);
  assert.equal((await go('/api/live/fame.json', { method: 'PUT', body: '{}' })).status, 405);

  const text = JSON.stringify(cleanFame(full()));
  assert.equal((await live.putWithPics('fame', text, [PIC])).status, 409);
  await live.putPic(PIC, JPEG.buffer);
  assert.equal((await live.putWithPics('fame', text, [PIC])).status, 200);
  const r = await go('/api/live/fame.json');
  assert.equal(r.headers.get('Cache-Control'), 'no-store');
  const body = await r.text();
  assert.doesNotMatch(body, /Secret|Hidden|0123456789abcdef/);
  assert.deepEqual(JSON.parse(body).classes[0], { year: 2099, reveal: SECRET.reveal, sealed: true, count: 2 });
  // A week on, another part publishing without it leaves the Hall of Fame's picture where it is.
  await storage.put('pics', { [PIC]: 0 });
  await live.putWithPics('news', JSON.stringify({ heading: 'News', posts: [] }), []);
  assert.equal((await go(`/api/live/pic/${PIC}.jpg`)).status, 200);
  assert.equal(W.feedbackPage('/hall-of-fame/').part, 'hall-of-fame');
});

/* ---------- In Chromium ---------- */

let mock, browser;
before(async () => {
  mock = await startMock({ headers: true });
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  await mock?.close();
});

async function open(path, { fame, studio, repo = null, storage = null, width = 1100, height = 850 } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
  if (storage) await ctx.addInitScript((s) => { if (!localStorage.getItem('seeded')) { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); localStorage.setItem('seeded', '1'); } }, storage);
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  const json = (o) => (r) => {
    const v = typeof o === 'function' ? o() : o;
    return v ? r.fulfill({ contentType: 'application/json', body: JSON.stringify(v) }) : r.fulfill({ status: 404, body: '{}' });
  };
  await p.route('**/api/live/fame.json', json(fame));
  if (repo) await p.route('**/hall-of-fame/fame.json', json(repo));
  if (studio !== undefined) await p.route('**/studio/api/live/fame', (r) => (r.request().method() === 'GET' ? json(studio)(r) : r.fallback()));
  await p.goto(mock.base + path);
  return { p, ctx, errors };
}

test('the Hall of Fame: a countdown over rests, last year\'s notes, an inductee and back', async () => {
  const { p, ctx, errors } = await open('/hall-of-fame/');
  await p.waitForSelector('.countdown');
  assert.deepEqual(await p.locator('.class h1, .class h2').allInnerTexts(), ['Class of 2099', 'Class of 2026']);
  assert.equal(await p.locator('.newest .score.sealed .rest').count(), 5);
  assert.equal(await p.locator('.newest a.head').count(), 0);
  assert.deepEqual(await p.locator('.countdown .label').allTextContents(), ['days', 'hours', 'minutes', 'seconds']);
  assert.ok(Number(await p.locator('.unit .num').first().innerText()) > 20000);
  assert.deepEqual(await p.locator('#class-2026 a.head .sr').allTextContents(), ['Fiddler Test', 'Composer Test']);
  assert.deepEqual(await p.locator('#class-2026 .lyric').allTextContents(), ['Fiddler Test', 'Composer Test']);

  // In its note, zoomed out as he set it, over a blurred copy of itself: all of a square picture shows.
  assert.deepEqual(await p.$eval('#class-2026 .head .pic', (b) => ['--fx', '--fy', '--z'].map((k) => b.style.getPropertyValue(k))), ['0.4', '0.3', '0.7']);
  assert.equal(await p.locator('#class-2026 .head .pic.out').count(), 1);
  const [img, frame] = await p.$eval('#class-2026 .head .pic', (b) => [b.querySelector('img'), b].map((x) => ({ w: x.offsetWidth, h: x.offsetHeight })));
  assert.ok(img.w < frame.w && img.h < frame.h, `${JSON.stringify([img, frame])}`);
  await p.click('a.head:has-text("Fiddler Test")');
  await p.waitForSelector('.inductee');
  assert.equal(await p.locator('.inductee h1').innerText(), 'Fiddler Test');
  // Their music under the picture: the first tune's one bar Kyle picked; the other tune, both bars.
  await p.waitForSelector('.music .bars svg');
  assert.equal(await p.locator('.music .vf-measure').count(), 1);
  assert.deepEqual(await p.locator('.music .tunes button').allTextContents(), ['Reel', 'Hornpipe']);
  assert.equal(await p.getAttribute('.tunes button >> nth=0', 'aria-pressed'), 'true');
  await p.click('.tunes button >> nth=1');
  await p.waitForFunction(() => document.querySelectorAll('.music .vf-measure').length === 2);
  assert.equal(await p.getAttribute('.tunes button >> nth=1', 'aria-pressed'), 'true');
  // Play plays the bars that show, and is Play again at their end; Stop stops them.
  await p.click('button.play');
  assert.equal(await p.getAttribute('button.play', 'aria-label'), 'Stop');
  await p.waitForSelector('button.play[aria-label="Play"]:not(.on)', { timeout: 15000 });
  await p.click('button.play');
  await p.waitForSelector('button.play.on');
  await p.click('button.play');
  assert.equal(await p.getAttribute('button.play', 'aria-label'), 'Play');
  // The picture sits as Kyle set it: in the big oval where he put it, filling it.
  assert.deepEqual(await p.$eval('.portrait.big .pic', (b) => ['--fx', '--fy', '--z'].map((k) => b.style.getPropertyValue(k))), ['0.4', '0.3', '1']);
  assert.equal(await p.locator('.portrait.big .pic.out').count(), 0);
  assert.equal(await p.locator('.blurb p').count(), 2);
  assert.deepEqual(await p.locator('.stats dd').allInnerTexts(), ['300', 'Vermont']);
  assert.equal(await p.getAttribute('.links a', 'href'), 'https://en.wikipedia.org/wiki/Fiddle');
  assert.equal(await p.getAttribute('.links a', 'rel'), 'noopener noreferrer');
  assert.match(await p.title(), /^Fiddler Test · Hall of Fame/);
  // No music, no staff.
  await p.goto(mock.base + '/hall-of-fame/#2026/composer');
  await p.waitForSelector('.inductee h1:text-is("Composer Test")');
  assert.equal(await p.locator('.music').count(), 0);
  // A sealed class's inductee can't be opened by its address.
  await p.goto(mock.base + '/hall-of-fame/#2099/secret-one');
  await p.waitForSelector('.countdown');
  await p.goto(mock.base + '/hall-of-fame/#2026/composer');
  await p.waitForSelector('.inductee');
  await p.click('.back');
  await p.waitForSelector('#class-2026');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('at zero the class opens: the page asks again and shows who', async () => {
  const at = SOON(2500);
  let calls = 0;
  const now = () => {
    calls++;
    const c = { year: 2027, reveal: at, inductees: [{ id: 'bach', name: 'J. S. Bach', role: 'Composer' }] };
    return { classes: [Date.now() >= Date.parse(at) ? c : { year: 2027, reveal: at, sealed: true, count: 5 }] };
  };
  const { p, ctx, errors } = await open('/hall-of-fame/', { fame: now });
  await p.waitForSelector('.countdown');
  assert.equal(await p.locator('.score.sealed .rest').count(), 5);
  await p.waitForSelector('a.head:has-text("J. S. Bach")', { timeout: 10000 });
  assert.equal(await p.locator('.countdown').count(), 0);
  assert.equal(await p.locator('#class-2027.landing').count(), 1);
  assert.ok(calls >= 2);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('on a phone: three notes a staff, nothing wider than the screen', async () => {
  const { p, ctx, errors } = await open('/hall-of-fame/', { width: 390, height: 800 });
  await p.waitForSelector('.countdown');
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(await p.locator('.newest .system').evaluateAll((l) => l.map((x) => x.querySelectorAll('.note').length)), [3, 2]);
  await p.goto(mock.base + '/hall-of-fame/#2026/fiddler');
  await p.waitForSelector('.music .bars svg');
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('the studio’s Hall of Fame: fill a class, open a file, add music, preview, publish', async () => {
  // The repo's copy as it is before a reveal (the real one is whatever the nightly backup brought).
  const { p, ctx, errors } = await open('/studio/fame/', { studio: null, repo: { classes: [{ year: 2030, reveal: '2030-01-01T05:00:00.000Z', sealed: true, count: 5 }] } });
  let sent = null;
  await p.route('**/studio/api/live/fame', async (r) => {
    if (r.request().method() !== 'PUT') return r.fallback();
    sent = JSON.parse(r.request().postData());
    await r.fulfill({ contentType: 'application/json', body: '{"ok":true}' });
  });
  const ups = [];
  await p.route('**/studio/api/live/pic/*.jpg', (r) => { ups.push(r.request().postDataBuffer()); return r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await p.waitForSelector('.inductee');
  // Nothing published yet: the repo's sealed class, five places to fill, sealed until New Year's.
  assert.equal(await p.locator('.tabs [aria-selected="true"]').innerText(), '2030');
  assert.equal(await p.locator('.inductee').count(), 5);
  assert.match(await p.locator('.chip').innerText(), /^Sealed until .*2030/);
  assert.equal(await p.locator('button.primary').isDisabled(), true);

  await p.fill('.inductee >> nth=0 >> [aria-label="Name"]', 'Johann Sebastian Bach');
  await p.press('.inductee >> nth=0 >> [aria-label="Name"]', 'Tab');
  await p.fill('.inductee >> nth=0 >> [aria-label="What"]', 'Composer');
  await p.press('.inductee >> nth=0 >> [aria-label="What"]', 'Tab');
  await p.click('.inductee >> nth=0 >> button.add:text-is("+ Link")');
  await p.fill('.inductee >> nth=0 >> [aria-label="Link 1 https://"]', 'http://example.com');
  await p.press('.inductee >> nth=0 >> [aria-label="Link 1 https://"]', 'Tab');
  await p.waitForSelector('.why:has-text("is not an https link")');
  assert.equal(await p.locator('button.primary').isDisabled(), true);
  await p.fill('.inductee >> nth=0 >> [aria-label="Link 1 https://"]', 'https://en.wikipedia.org/wiki/Johann_Sebastian_Bach');
  await p.press('.inductee >> nth=0 >> [aria-label="Link 1 https://"]', 'Tab');
  assert.equal(await p.locator('.why').count(), 0);

  // A file fills the class, its pictures uploaded on the way. Like Safari on an iPhone, this canvas
  // writes an Exif segment into its JPEGs; it goes before the picture does.
  await p.evaluate(() => {
    const toBlob = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (done, ...rest) {
      toBlob.call(this, async (blob) => {
        const b = new Uint8Array(await blob.arrayBuffer());
        const exif = [0xff, 0xe1, 0, 16, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8];
        done(new Blob([b.subarray(0, 2), new Uint8Array(exif), b.subarray(2)], { type: blob.type }));
      }, ...rest);
    };
  });
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const file = { year: 2030, inductees: [
    { name: 'Clara Schumann', role: 'Pianist and composer', years: '1819–1896', picData: png, credit: 'Public domain', blurb: 'One.\n\nTwo.', stats: [{ label: 'Concerts', value: '1,300+' }] },
    { name: 'Woody Guthrie', role: 'Songwriter', music: [{ title: 'A Song', xml: score('Untitled', 3), bars: 2 }] },
  ] };
  await p.setInputFiles('input[type=file][accept^=".json"]', { name: 'class.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
  await p.waitForSelector('.inductee img.thumb', { state: 'attached' });
  assert.equal(await p.locator('.inductee').count(), 2);
  assert.match(await p.getAttribute('.inductee img.thumb', 'src'), /^\/api\/live\/pic\/[0-9a-f]{16}\.jpg$/);
  // The picture in its oval and its note: Zoom shows more of it, a drag moves it.
  assert.equal(await p.locator('.inductee >> nth=0 >> .fit-head .pic img').count(), 1);
  await p.$eval('.inductee >> nth=0 >> [aria-label="Note zoom"]', (z) => { z.value = '60'; z.dispatchEvent(new Event('input', { bubbles: true })); z.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForSelector('.inductee >> nth=0 >> .fit-head .pic.out');
  const box = await p.locator('.inductee >> nth=0 >> .fit-head').boundingBox();
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await p.mouse.down();
  await p.mouse.move(box.x + box.width / 2 + 20, box.y + box.height / 2 + 5, { steps: 4 });
  await p.mouse.up();
  await p.waitForSelector('.inductee >> nth=0 >> button.reset');
  assert.equal(ups.length, 1);
  assert.equal(W.plainJpeg(new Uint8Array(ups[0])), true);
  assert.equal(ups[0].includes(Buffer.from('Exif')), false);
  assert.equal(await p.inputValue('[aria-label="Tune 1 title"]'), 'A Song');

  // A MusicXML file: its first part's first eight bars, four of them showing.
  await p.setInputFiles('.inductee >> nth=0 >> input[type=file][accept^=".musicxml"]', { name: 'romance.musicxml', mimeType: 'application/xml', buffer: Buffer.from(score('Romance', 12, 2)) });
  await p.waitForSelector('.inductee >> nth=0 >> [aria-label="Tune 1 title"]');
  assert.equal(await p.inputValue('.inductee >> nth=0 >> [aria-label="Tune 1 title"]'), 'Romance');
  assert.equal(await p.inputValue('.inductee >> nth=0 >> [aria-label="Tune 1 bars"]'), '4');
  assert.equal(await p.getAttribute('.inductee >> nth=0 >> [aria-label="Tune 1 bars"]', 'max'), '8');
  await p.setInputFiles('.inductee >> nth=0 >> input[type=file][accept^=".musicxml"]', { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not music') });
  await p.waitForSelector('.status:has-text("notes.txt is not a MusicXML score")');

  const view = await ctx.newPage();
  await view.goto(mock.base + '/hall-of-fame/?preview');
  await view.waitForSelector('a.head');
  assert.deepEqual(await view.locator('a.head .sr').allTextContents(), ['Clara Schumann', 'Woody Guthrie']);
  await view.click('a.head:has-text("Clara Schumann")');
  await view.waitForSelector('.music .bars svg');
  assert.equal(await view.locator('.music .vf-measure').count(), 4);
  assert.equal(await view.locator('.music .tunes').innerText(), 'Romance');
  await view.close();

  await p.click('button.primary');
  await p.waitForSelector('.status:text-is("Published.")');
  assert.deepEqual(sent, cleanFame(sent));
  assert.deepEqual(sent.classes[0].inductees.map((x) => x.id), ['clara-schumann', 'woody-guthrie']);
  const { fit } = sent.classes[0].inductees[0];
  assert.equal(fit.zoom, 60);
  assert.ok(fit.x > 50, `dragged right: ${JSON.stringify(fit)}`);
  const [romance] = sent.classes[0].inductees[0].music;
  assert.equal(romance.title, 'Romance');
  assert.equal(romance.bars, 4);
  assert.equal(romance.xml.match(/<measure[\s>]/g).length, 8);
  assert.doesNotMatch(romance.xml, /DOCTYPE|<credit|<work|<print|default-x|width=|P2/);
  assert.deepEqual(sent.classes[0].inductees[1].music.map((t) => [t.title, t.bars]), [['A Song', 2]]);
  assert.equal(sent.classes[0].reveal, '2030-01-01T05:00:00.000Z');
  assert.equal(await p.evaluate(() => localStorage.getItem('studio-fame-draft')), null);
  assert.deepEqual(errors, []);
  await ctx.close();
});
