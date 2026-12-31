/* The homepage (home/): what its content and its news may hold (clean.js, which the Worker checks
   every publish with), the Worker keeping the news and its pictures, and in Chromium with the
   site's headers: the tune maker on the staff under the photos (picking a tune, dragging notes,
   adding, lengths, the bin, keys, kept in the browser), the news column for each side (YouTube only
   through the no-cookie player, only once pressed), the grid of places, a phone, the studio's
   homepage editor writing a tune, and its News posts tool writing a post with a picture. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register, createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

register('./cf-loader.mjs', import.meta.url);
const { cleanHome, cleanNotes, cleanNews } = await import('../home/clean.js');
const { heard, newlyHeard } = await import('../home/codes.js');
const W = await import('../worker/index.js');
const { bare } = await import('../studio/pics.js');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

/* The homepage's own files as these tests know them: a fixed copy, so what Kyle publishes and
   pulls into home/home.json and home/news.json (tools/pull_live.py) never changes a test. The
   browser gets the same copies in place of those two files (see open). published.test.mjs checks
   the real ones. */
const REPO_TEXT = fs.readFileSync(new URL('./fixtures/home.json', import.meta.url), 'utf8');
const NEWS_TEXT = fs.readFileSync(new URL('./fixtures/news.json', import.meta.url), 'utf8');
const REPO = JSON.parse(REPO_TEXT);
const NEWS = JSON.parse(NEWS_TEXT);
const clone = (o) => JSON.parse(JSON.stringify(o));
const YT = 'dQw4w9WgXcQ';

test('the homepage editor suggests every public page as a link', () => {
  const src = fs.readFileSync(new URL('../studio/home/home.js', import.meta.url), 'utf8');
  const pages = JSON.parse(/const PAGES = (\[[^\]]*\])/.exec(src)[1].replace(/'/g, '"'));
  const root = new URL('../', import.meta.url);
  const own = ['home', 'studio', 'class', 'sub'];   // the homepage itself and the private ones
  for (const d of fs.readdirSync(root, { withFileTypes: true })) {
    if (!d.isDirectory() || own.includes(d.name) || !fs.existsSync(new URL(`${d.name}/index.html`, root))) continue;
    assert.ok(pages.includes(`/${d.name}/`), `/${d.name}/ missing from the editor's link list`);
  }
});

test("the repo's files pass their own checks, with the tunes, icons and both sides' places", () => {
  assert.deepEqual(cleanHome(REPO), REPO);
  assert.deepEqual(cleanNews(NEWS), NEWS);
  assert.ok(REPO.places.every((p) => p.icon), 'icons');
  assert.deepEqual(REPO.tunes.map((t) => t.name), ['Twinkle Twinkle', 'Ode to Joy', 'Hot Cross Buns', 'Mary Had a Little Lamb']);
  for (const t of REPO.tunes) {
    assert.ok(t.notes.length <= 17, t.name);
    assert.equal(t.notes.at(-1).n, 2, `${t.name} ends on G`);
  }
  const ids = new Set(REPO.places.map((p) => p.id));
  for (const side of ['kids', 'grownups']) assert.ok(REPO[side].places.length && REPO[side].places.every((id) => ids.has(id)), side);
});

test('a publish keeps only what the page reads, and says what is wrong', () => {
  const d = clone(REPO);
  d.extra = 'x';
  d.places[0].secret = 'x';
  d.places[1].extraLabel = 'No link';
  // The news has a file of its own now.
  d.newsTitle = 'News';
  d.posts = [{ id: 'n1', date: '2026-12-03', title: 'Concert' }];
  const c = cleanHome(d);
  assert.equal(c.extra, undefined);
  assert.equal(c.places[0].secret, undefined);
  assert.equal(c.places[1].extraLabel, undefined);
  d.places[0].tag = 'gamma';
  d.places[1].tag = 'beta';
  assert.equal(cleanHome(d).places[0].tag, undefined);
  assert.equal(cleanHome(d).places[1].tag, 'beta');
  d.places[1].tag = 'soon';
  assert.equal(cleanHome(d).places[1].tag, 'soon');
  assert.equal(c.posts, undefined);
  assert.equal(c.newsTitle, undefined);

  const bad = (change) => { const x = clone(REPO); change(x); return cleanHome(x); };
  assert.match(bad((x) => { x.places[0].href = '/studio/'; }), /public page/);
  assert.match(bad((x) => { x.places[0].href = 'https://example.com/'; }), /public page/);
  assert.match(bad((x) => { x.places[0].extraHref = '/class/'; x.places[0].extraLabel = 'Go'; }), /public page/);
  assert.match(bad((x) => { x.tunes[0].notes[0].n = 11; }), /too high or low/);
  assert.match(bad((x) => { x.tunes[0].notes = []; }), /no notes/);
  assert.match(bad((x) => { x.tunes[1].id = x.tunes[0].id; }), /bad tune id/);
  assert.equal(cleanNotes([{ n: 3, beats: 3 }])[0].beats, 1);
  assert.equal(typeof cleanNotes(Array(33).fill({ n: 0, beats: 1 })), 'string');

  // An older file listed each side's places as notes on a staff.
  const old = clone(REPO);
  old.kids = { headline: 'Hi', notes: [{ place: 'games', n: 4, beats: 1 }, { place: 'gone', n: 2, beats: 1 }, { place: 'games', n: 1, beats: 1 }] };
  assert.deepEqual(cleanHome(old).kids.places, ['games']);
});

test('news: a publish keeps only what the homepage reads, newest first, and says what is wrong', () => {
  const PIC = '/api/live/pic/0123456789abcdef.jpg';
  assert.deepEqual(cleanNews({ heading: ' News ', extra: 1, posts: [
    { id: 'n2', date: '2026-11-30', who: 'nobody', title: '', text: 'Just words', video: '', pic: '' },
    { id: 'n1', date: '2026-12-03', who: 'kids', title: ' Concert ', text: 'Wear red.', video: `https://youtu.be/${YT}?t=1m`, pic: PIC, by: 'x' },
    { id: 'n3', date: '2026-11-30', who: 'grownups', title: 'Same day', text: '', pic: '/home/photos/guitar.jpg' }
  ] }), { heading: 'News', posts: [
    { id: 'n1', date: '2026-12-03', who: 'kids', title: 'Concert', text: 'Wear red.', video: `https://www.youtube.com/watch?v=${YT}&t=60`, pic: PIC },
    { id: 'n2', date: '2026-11-30', who: 'all', title: '', text: 'Just words' },
    { id: 'n3', date: '2026-11-30', who: 'grownups', title: 'Same day', text: '', pic: '/home/photos/guitar.jpg' }
  ] });
  const bad = (post) => cleanNews({ posts: [{ id: 'a', date: '2026-12-03', title: 'A', ...post }] });
  assert.match(bad({ video: 'javascript:alert(1)' }), /not a YouTube link/);
  assert.match(bad({ video: '/videos/echo/' }), /not a YouTube link/);
  assert.match(bad({ pic: 'https://example.com/a.png' }), /not one on this site/);
  assert.match(bad({ pic: '/api/live/pic/nothex.jpg' }), /not one on this site/);
  assert.match(bad({ pic: '/studio/a.png' }), /not one on this site/);
  assert.match(bad({ date: '2026-02-30' }), /Needs a date/);
  assert.match(bad({ title: '', text: '' }), /Needs a title or words/);
  assert.match(cleanNews({ posts: [{ id: 'a', date: '2026-12-03', title: 'A' }, { id: 'a', date: '2026-12-03', title: 'B' }] }), /bad post id/);
  assert.match(cleanNews({}), /no posts/);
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

test('the Worker: anyone reads what is published; only the studio publishes', async () => {
  const storage = memStorage();
  const live = new W.Live({ storage }, {});
  const env = { LIVE: { idFromName: (n) => n, get: () => live }, ACCESS_TEAM: 'example.cloudflareaccess.com', ACCESS_AUD: 'aud' };
  const go = (path, init) => W.default.fetch(new Request('https://mrwashburnmusic.com' + path, init), env, { waitUntil() {} });
  assert.equal((await go('/api/live/home.json')).status, 404);
  assert.equal((await go('/studio/api/live/home', { method: 'PUT', body: JSON.stringify(REPO) })).status, 401);
  assert.equal((await go('/api/live/home.json', { method: 'PUT', body: JSON.stringify(REPO) })).status, 405);
  await live.putText('home', JSON.stringify(REPO));
  assert.deepEqual(await (await go('/api/live/home.json')).json(), REPO);
});

/* A JPEG's first bytes: SOI, then APP0 (JFIF), or APP1 (Exif: the time, the place, the device), then SOS. */
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xda, 0, 2, 1, 2, 0xff, 0xd9]);
const EXIF = new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0, 8, 0x45, 0x78, 0x69, 0x66, 0, 0, 0xff, 0xda, 0, 2, 0xff, 0xd9]);

test('the Worker: the news and its pictures, only from the studio, and never with camera data', async () => {
  const storage = memStorage();
  const live = new W.Live({ storage }, {});
  const env = { LIVE: { idFromName: (n) => n, get: () => live }, ACCESS_TEAM: 'example.cloudflareaccess.com', ACCESS_AUD: 'aud' };
  const go = (path, init) => W.default.fetch(new Request('https://mrwashburnmusic.com' + path, init), env, { waitUntil() {} });
  assert.equal(W.plainJpeg(JPEG), true);
  assert.equal(W.plainJpeg(EXIF), false);
  assert.equal(W.plainJpeg(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a])), false);
  assert.equal(W.plainJpeg(JPEG.slice(0, 6)), false);
  // What the studio sends: the same JPEG without its Exif (Safari writes one into every canvas JPEG).
  assert.deepEqual(bare(EXIF), new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0, 2, 0xff, 0xd9]));
  assert.equal(W.plainJpeg(bare(EXIF)), true);
  assert.deepEqual(bare(JPEG), JPEG);

  const id = '0123456789abcdef';
  const post = { id: 'a', date: '2026-12-03', who: 'all', title: 'Concert', text: '', pic: `/api/live/pic/${id}.jpg` };
  const news = JSON.stringify({ heading: 'News', posts: [post] });
  assert.equal((await go('/api/live/news.json')).status, 404);
  assert.equal((await go('/studio/api/live/news', { method: 'PUT', body: news })).status, 401);
  assert.equal((await go(`/studio/api/live/pic/${id}.jpg`, { method: 'PUT', body: JPEG })).status, 401);
  assert.equal((await go(`/api/live/pic/${id}.jpg`, { method: 'PUT', body: JPEG })).status, 405);

  // News that shows a picture goes up only once the picture has.
  assert.equal((await live.putWithPics('news', news, [id])).status, 409);
  assert.equal((await go('/api/live/news.json')).status, 404);
  assert.equal((await live.putPic(id, JPEG.buffer)).status, 200);
  const pic = await go(`/api/live/pic/${id}.jpg`);
  assert.equal(pic.headers.get('Content-Type'), 'image/jpeg');
  assert.match(pic.headers.get('Cache-Control'), /immutable/);
  assert.deepEqual(new Uint8Array(await pic.arrayBuffer()), JPEG);
  assert.equal((await live.putWithPics('news', news, [id])).status, 200);
  assert.deepEqual(await (await go('/api/live/news.json')).json(), JSON.parse(news));

  // A picture no post shows goes a week after it was uploaded, not before.
  const fresh = 'fedcba9876543210';
  await live.putPic(fresh, JPEG.buffer);
  await storage.put('pics', { ...(await storage.get('pics')), [id]: Date.now() - 8 * 24 * 3600 * 1000 });
  await live.putWithPics('news', JSON.stringify({ heading: 'News', posts: [] }), []);
  assert.equal((await go(`/api/live/pic/${id}.jpg`)).status, 404);
  assert.equal((await go(`/api/live/pic/${fresh}.jpg`)).status, 200);
  assert.deepEqual(Object.keys(await storage.get('pics')), [fresh]);

  // A photo the homepage shows stays, whatever the news shows; the homepage too waits for its photos.
  const photo = 'aaaaaaaaaaaaaaaa';
  const home = clone(REPO);
  home.photos = [{ file: `/api/live/pic/${photo}.jpg`, y: 30 }];
  assert.equal((await live.putWithPics('home', JSON.stringify(home), [photo])).status, 409);
  await live.putPic(photo, JPEG.buffer);
  assert.equal((await live.putWithPics('home', JSON.stringify(home), [photo])).status, 200);
  await storage.put('pics', { ...(await storage.get('pics')), [photo]: 0, [fresh]: 0 });
  await live.putWithPics('news', JSON.stringify({ heading: 'News', posts: [] }), []);
  assert.equal((await go(`/api/live/pic/${photo}.jpg`)).status, 200);
  assert.equal((await go(`/api/live/pic/${fresh}.jpg`)).status, 404);
});

/* ---------- Secret codes ---------- */

const N = (...ns) => ns.map((n) => (Array.isArray(n) ? { n: n[0], beats: n[1] } : { n, beats: 1 }));
const CODE = { id: 'up', name: 'Up', who: 'all', when: 'written', rhythm: false, anyKey: false, notes: N(2, 3, 4), do: [{ kind: 'message', text: 'You found it!' }] };

test('secret codes: heard by pitch, by steps from any note, with rhythm when it counts, once as written', () => {
  assert.equal(heard(CODE, N(6, 2, 3, 4, 1)), true);
  assert.equal(heard(CODE, N(2, 3, 5, 4)), false);
  assert.equal(heard(CODE, N(4, 5, 6)), false);
  assert.equal(heard({ ...CODE, anyKey: true }, N(4, 5, 6)), true);
  assert.equal(heard({ ...CODE, anyKey: true }, N(4, 5, 7)), false);
  assert.equal(heard(CODE, N([2, 2], 3, [4, 0.5])), true);
  assert.equal(heard({ ...CODE, rhythm: true }, N([2, 2], 3, 4)), false);
  assert.equal(heard({ ...CODE, rhythm: true }, N(1, 2, 3, 4)), true);
  assert.deepEqual(newlyHeard([CODE], N(2, 3, 4), N(2, 3)), [CODE]);
  assert.deepEqual(newlyHeard([CODE], N(2, 3, 4, 5), N(2, 3, 4)), []);
});

test('secret codes: a publish keeps only what the page reads, and says what is wrong', () => {
  const d = clone(REPO);
  d.codes = [{ ...CODE, who: 'nobody', when: 'whenever', rhythm: 'yes', secret: 1,
    do: [{ kind: 'message', text: ' Hi ', extra: 1 }, { kind: 'party', text: 'x' }, { kind: 'tune', tune: REPO.tunes[0].id }, { kind: 'go', href: '/radio/' }] }];
  assert.deepEqual(cleanHome(d).codes, [{ id: 'up', name: 'Up', who: 'all', when: 'written', rhythm: false, anyKey: false, notes: N(2, 3, 4),
    do: [{ kind: 'message', text: 'Hi' }, { kind: 'party' }, { kind: 'tune', tune: REPO.tunes[0].id }, { kind: 'go', href: '/radio/' }] }]);
  const bad = (change) => { const x = clone(REPO); const c = clone(CODE); change(c); x.codes = [c]; return cleanHome(x); };
  assert.match(bad((c) => { c.notes = N(2, 3); }), /at least 3 notes/);
  assert.match(bad((c) => { c.notes = N(...Array(17).fill(2)); }), /At most 16 notes/);
  assert.match(bad((c) => { c.name = ''; }), /Needs a name/);
  assert.match(bad((c) => { c.do = []; }), /something to happen/);
  assert.match(bad((c) => { c.do = [{ kind: 'script' }]; }), /unknown/);
  assert.match(bad((c) => { c.do = [{ kind: 'message', text: ' ' }]; }), /words are empty/);
  assert.match(bad((c) => { c.do = [{ kind: 'tune', tune: 'nope' }]; }), /Pick a tune/);
  assert.match(bad((c) => { c.do = [{ kind: 'go', href: 'https://example.com/' }]; }), /public page/);
  assert.match(bad((c) => { c.do = [{ kind: 'go', href: '/studio/' }]; }), /public page/);
  // A photo is one in /home/photos/ or one uploaded from the studio.
  const ph = clone(REPO);
  ph.photos = [{ file: '/api/live/pic/0123456789abcdef.jpg', y: 30 }];
  assert.deepEqual(cleanHome(ph).photos, ph.photos);
  ph.photos = [{ file: 'https://example.com/a.jpg', y: 30 }];
  assert.match(cleanHome(ph), /bad photo/);
  // Shuffle is kept only when on.
  assert.equal(cleanHome({ ...clone(REPO), shuffle: true }).shuffle, true);
  assert.equal(cleanHome({ ...clone(REPO), shuffle: 'yes' }).shuffle, undefined);
});

/* ---------- In Chromium ---------- */

const G = 2, A = 3, B = 4, D = 6;
const FIX = clone(REPO);
FIX.tunes = [
  { id: 'three', name: 'Three', notes: [{ n: G, beats: 1 }, { n: A, beats: 1 }, { n: B, beats: 1 }] },
  ...REPO.tunes
];

let browser, mock;
before(async () => {
  mock = await startMock({ headers: true });
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  await mock?.close();
});

async function open(path, { home = FIX, news = null, published = '', storage = null, width = 1280, height = 900, touch = false } = {}) {
  // Without motion, so the notes stand still where they land to be measured.
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });
  await ctx.route('**/home/home.json', (r) => r.fulfill({ contentType: 'application/json', body: REPO_TEXT }));
  await ctx.route('**/home/news.json', (r) => r.fulfill({ contentType: 'application/json', body: NEWS_TEXT }));
  // What this browser kept from before, put there once.
  if (storage) await ctx.addInitScript((s) => { if (!localStorage.getItem('seeded')) { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); localStorage.setItem('seeded', '1'); } }, storage);
  const p = await ctx.newPage();
  const errors = [];
  const asked = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  p.on('request', (r) => { if (!r.url().startsWith(mock.base)) asked.push(r.url()); });
  await p.route('**/api/live/home.json', (r) => (home ? r.fulfill({ contentType: 'application/json', headers: published ? { 'Last-Modified': published } : {}, body: JSON.stringify(home) }) : r.fulfill({ status: 404, body: '{}' })));
  await p.route('**/api/live/news.json', (r) => (news ? r.fulfill({ contentType: 'application/json', body: JSON.stringify(news) }) : r.fulfill({ status: 404, body: '{}' })));
  await p.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<p>player</p>' }));
  await p.goto(mock.base + path);
  return { p, ctx, errors, asked };
}

const labels = (p) => p.locator('.tn').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
const head = async (p, i) => {
  const b = await p.locator('.tn .tn-head').nth(i).boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
const ts = (p) => p.evaluate(() => parseFloat(getComputedStyle(document.getElementById('staff')).getPropertyValue('--ts')));

test('the tune maker: a tune on the staff under the photos; another picked plays', async () => {
  const { p, ctx, errors } = await open('/#grownups');
  await p.waitForSelector('.tn');
  assert.deepEqual(await labels(p), ['G, quarter note', 'A, quarter note', 'B, quarter note']);
  assert.equal(await p.getAttribute('.chip:text-is("Three")', 'aria-pressed'), 'true');
  assert.deepEqual(await p.locator('.chip').allInnerTexts(), ['Three', ...REPO.tunes.map((t) => t.name), '']);
  // The notes are not links: the places are in the grid below.
  assert.equal(await p.locator('#staff a').count(), 0);
  await p.click('.chip:text-is("Ode to Joy")');
  assert.equal(await p.locator('.tn').count(), 15);
  assert.equal(await p.getAttribute('.chip:text-is("Ode to Joy")', 'aria-pressed'), 'true');
  assert.equal(await p.getAttribute('.chip:text-is("Three")', 'aria-pressed'), 'false');
  assert.equal(await p.locator('.tune-play.playing').count(), 1);
  assert.match(await p.locator('.tn').nth(12).getAttribute('aria-label'), /^A, dotted quarter note$/);
  await p.click('.tune-play');
  assert.equal(await p.locator('.tune-play.playing').count(), 0);
  await p.click('.tune-play');
  await p.waitForSelector('.tn.ping');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('the instruments: a picture picks who plays the notes, its recorded notes load, and it is kept', async () => {
  const { p, ctx, errors } = await open('/#kids');
  await p.waitForSelector('.tn');
  const pressed = () => p.locator('.voice').evaluateAll((els) => els.map((e) => `${e.getAttribute('aria-label')} ${e.getAttribute('aria-pressed')}`));
  assert.deepEqual(await pressed(), ['Marimba true', 'Piano false', 'Guitar false', 'Trumpet false']);
  assert.deepEqual(await p.locator('.voice img').evaluateAll((els) => els.map((e) => e.naturalWidth > 0)), [true, true, true, true]);
  const loaded = p.waitForResponse((r) => /\/assets\/sounds\/guitar\/\d+\.mp3$/.test(r.url()) && r.ok());
  await p.click('#sound');   // sound off: picking an instrument turns it back on
  assert.equal(await p.textContent('#sound'), 'Sound off');
  await p.click('.voice[aria-label="Guitar"]');
  await loaded;
  assert.equal(await p.textContent('#sound'), 'Sound on');
  assert.deepEqual(await pressed(), ['Marimba false', 'Piano false', 'Guitar true', 'Trumpet false']);
  await p.reload();
  await p.waitForSelector('.tn');
  assert.equal(await p.getAttribute('.voice[aria-label="Guitar"]', 'aria-pressed'), 'true');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('sound on an iPhone: plays when silent, and a note sounds while the sound is still starting', async () => {
  const { p, ctx, errors } = await open('/#kids', { touch: true, width: 390, height: 844 });
  // Like Safari on an iPhone: an audioSession, and sound that starts suspended till a tap's end.
  await p.evaluate(() => {
    navigator.audioSession = { type: 'auto' };
    const Real = window.AudioContext;
    window.AudioContext = class extends Real { constructor(o) { super(o); this.suspend(); } };
    window.notes = 0;
    for (const N of [OscillatorNode, AudioBufferSourceNode]) {
      const start = N.prototype.start;
      N.prototype.start = function (...a) { if (!(this.buffer?.length === 1)) window.notes++; return start.apply(this, a); };
    }
  });
  await p.waitForSelector('.tn');
  await p.tap('#sound');
  assert.equal(await p.textContent('#sound'), 'Sound off');
  await p.tap('#sound');
  assert.equal(await p.textContent('#sound'), 'Sound on');
  await p.waitForFunction(() => window.notes > 0);
  assert.equal(await p.evaluate(() => navigator.audioSession.type), 'playback');
  // A note tapped on the staff sounds too.
  await p.evaluate(() => window.notes = 0);
  await p.tap('.tn .tn-head >> nth=0');
  await p.waitForFunction(() => window.notes > 0);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('drag a note up and along, tap the staff to add one, change a length, take one out, keys', async () => {
  const { p, ctx, errors } = await open('/#kids');
  await p.waitForSelector('.tn');
  const t = await ts(p);
  // Up two spaces: G to D.
  let h0 = await head(p, 0);
  await p.mouse.move(h0.x, h0.y);
  await p.mouse.down();
  await p.mouse.move(h0.x, h0.y - t, { steps: 3 });
  await p.mouse.move(h0.x, h0.y - t * 2, { steps: 3 });
  await p.mouse.up();
  assert.deepEqual(await labels(p), ['D, quarter note', 'A, quarter note', 'B, quarter note']);
  assert.equal(await p.getAttribute('.chip:text-is("Three")', 'aria-pressed'), 'false');
  // Along, past the last note, at the same height.
  h0 = await head(p, 0);
  const h2 = await head(p, 2);
  await p.mouse.move(h0.x, h0.y);
  await p.mouse.down();
  await p.mouse.move((h0.x + h2.x) / 2, h0.y, { steps: 4 });
  await p.mouse.move(h2.x + 4, h0.y, { steps: 4 });
  await p.mouse.up();
  assert.deepEqual(await labels(p), ['A, quarter note', 'B, quarter note', 'D, quarter note']);
  // Tap the empty staff after the last note, on the middle line: a B.
  const last = await head(p, 2);
  const add = await p.locator('.tune-add').boundingBox();
  await p.mouse.click(add.x + 2, last.y + t);
  assert.deepEqual(await labels(p), ['A, quarter note', 'B, quarter note', 'D, quarter note', 'B, quarter note']);
  // The note added is picked: a half note now, then into the bin.
  assert.equal(await p.locator('.tn.sel').count(), 1);
  await p.click('.tune-len[aria-label="half note"]');
  assert.equal(await p.locator('.tn').nth(3).getAttribute('aria-label'), 'B, half note');
  assert.equal(await p.locator('.tn.b2').count(), 1);
  await p.click('.tune-del');
  assert.equal(await p.locator('.tn').count(), 3);
  // Keys: up a step, move it along, take it out.
  await p.locator('.tn').nth(0).focus();
  await p.keyboard.press('ArrowUp');
  await p.keyboard.press('Shift+ArrowRight');
  assert.deepEqual(await labels(p), ['B, quarter note', 'B, quarter note', 'D, quarter note']);
  await p.keyboard.press('Delete');
  assert.deepEqual(await labels(p), ['B, quarter note', 'D, quarter note']);
  // The tune stays in this browser.
  await p.reload();
  await p.waitForSelector('.tn');
  assert.deepEqual(await labels(p), ['B, quarter note', 'D, quarter note']);
  // A new tune starts with an empty staff.
  await p.click('.chip-new');
  assert.equal(await p.locator('.tn').count(), 0);
  const empty = await p.locator('.tune-add').boundingBox();
  await p.mouse.click(empty.x + 10, empty.y + empty.height / 2);
  assert.equal(await p.locator('.tn').count(), 1);
  assert.equal(await p.locator('#staff.faces .face').count(), 1);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('news: each side sees its posts; a YouTube video asks nothing of YouTube until pressed', async () => {
  const news = { heading: 'What’s new', posts: [
    { id: 'a', date: '2026-12-01', who: 'all', title: 'Winter concert', text: 'December 18.\n\nWear red.', video: `https://www.youtube.com/watch?v=${YT}` },
    { id: 'b', date: '2026-11-20', who: 'kids', title: 'For kids', text: 'Hi!', pic: '/home/photos/guitar.jpg' },
    { id: 'c', date: '2026-11-10', who: 'grownups', title: 'For grown-ups', text: 'Openings.' }
  ] };
  const { p, ctx, errors, asked } = await open('/#kids', { news });
  await p.waitForSelector('.post');
  assert.equal(await p.locator('#news-title').innerText(), 'What’s new');
  assert.deepEqual(await p.locator('.post h3').allInnerTexts(), ['Winter concert']);
  await p.click('#older');
  assert.deepEqual(await p.locator('.post h3').allInnerTexts(), ['Winter concert', 'For kids']);
  assert.equal(await p.locator('.post').nth(1).locator('img.post-pic').getAttribute('src'), '/home/photos/guitar.jpg');
  assert.equal(await p.locator('.post').first().locator('p').count(), 2);
  assert.equal(await p.locator('.post time').first().innerText(), 'December 1, 2026');
  assert.equal(await p.locator('.post iframe').count(), 0);
  await p.click('#switch');
  assert.deepEqual(await p.locator('.post h3').allInnerTexts(), ['Winter concert', 'For grown-ups']);
  assert.deepEqual(asked, []);
  await p.click('.yt-play');
  assert.match(await p.locator('.post iframe').getAttribute('src'), new RegExp(`^https://www\\.youtube-nocookie\\.com/embed/${YT}\\?`));
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('news: the newest post, then three more on each press; none, and the places take the row', async () => {
  const news = { heading: 'News', posts: [1, 2, 3, 4, 5, 6].map((i) => ({ id: `p${i}`, date: `2026-11-0${i}`, who: 'all', title: `Post ${i}`, text: '' })) };
  const { p, ctx } = await open('/#grownups', { news });
  await p.waitForSelector('.post');
  assert.equal(await p.locator('.post').count(), 1);
  assert.equal(await p.locator('.post h3').first().innerText(), 'Post 6');
  await p.click('#older');
  assert.equal(await p.locator('.post').count(), 4);
  await p.click('#older');
  assert.equal(await p.locator('.post').count(), 6);
  assert.equal(await p.isVisible('#older'), false);
  await ctx.close();
  const none = await open('/#grownups');
  await none.p.waitForSelector('.place');
  assert.equal(await none.p.isVisible('#news'), false);
  assert.equal(await none.p.locator('#places.wide').count(), 1);
  await none.ctx.close();
});

test('the places: open ones are links, the rest say Coming soon, in each side’s order', async () => {
  const { p, ctx, errors } = await open('/#grownups');
  await p.waitForSelector('.place');
  const byId = Object.fromEntries(REPO.places.map((x) => [x.id, x]));
  assert.deepEqual(await p.locator('.place-name').allInnerTexts(), REPO.grownups.places.map((id) => byId[id].name));
  const opened = REPO.grownups.places.map((id) => byId[id]).filter((x) => x.href && x.tag !== 'soon');
  assert.deepEqual(await p.locator('.place-link').evaluateAll((els) => els.map((a) => a.getAttribute('href'))), opened.map((x) => x.href));
  assert.equal(await p.locator('.place.soon .place-soon').count(), REPO.grownups.places.length - opened.length);
  assert.deepEqual(await p.locator('.place-extra').evaluateAll((els) => els.map((a) => a.getAttribute('href'))), ['/lesson/']);
  // An open place shows its tag; one coming soon doesn't yet.
  const tagged = opened.filter((x) => x.tag);
  assert.ok(tagged.length);
  assert.deepEqual(await p.locator('.place-tag').allTextContents(), tagged.map((x) => (x.tag === 'beta' ? 'Beta' : 'Alpha')));
  assert.equal(await p.locator('.place.soon .place-tag').count(), 0);
  await p.click('#switch');
  assert.deepEqual(await p.locator('.place-name').allInnerTexts(), REPO.kids.places.map((id) => byId[id].name));
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Kyle, signed in to the studio, gets a way there and opens places tagged Coming soon; visitors neither', async () => {
  const visitor = await open('/#grownups');
  await visitor.p.waitForSelector('.place');
  await visitor.p.waitForLoadState('networkidle');
  assert.equal(await visitor.p.locator('.studio-link').count(), 0);
  assert.equal(await visitor.p.locator('.place.soon .place-link').count(), 0);
  await visitor.ctx.close();

  const { p, ctx, errors } = await open('/#grownups');
  await p.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: '{"kyle":true}' }));
  await p.reload();
  await p.waitForSelector('.studio-link');
  assert.equal(await p.getAttribute('.studio-link', 'href'), '/studio/');
  assert.equal(await p.getAttribute('.place[data-place="museum"] .place-link', 'href'), '/museum/');
  assert.equal(await p.locator('.place[data-place="museum"] .place-soon').count(), 1);
  assert.equal(await p.locator('.place[data-place="oldtime"] .place-link').count(), 0);
  await p.click('#switch');
  assert.equal(await p.getAttribute('.place[data-place="videos"] .place-link', 'href'), '/videos/');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('tour stops: a publish keeps only what the page reads, and says what is wrong', () => {
  const bad = (change) => { const x = clone(REPO); change(x); return cleanHome(x); };
  assert.match(bad((x) => { x.tour[0].title = ' '; }), /Needs a title/);
  assert.match(bad((x) => { x.tour[0].at = 'place:gone'; }), /not on the page/);
  assert.match(bad((x) => { x.tour[0].at = '#studio'; }), /not on the page/);
  assert.match(bad((x) => { x.tour[0].pic = 'https://example.com/a.png'; }), /picture/);
  assert.match(bad((x) => { x.tour[1].id = x.tour[0].id; }), /bad tour stop id/);
  const ok = clone(REPO);
  ok.tour[0].pic = '/api/live/pic/0123456789abcdef.jpg';
  ok.tour[0].secret = 'x';
  assert.equal(cleanHome(ok).tour[0].pic, ok.tour[0].pic);
  assert.equal(cleanHome(ok).tour[0].secret, undefined);
  // A homepage from before the tour has none, so the page knows to use the repo's.
  const old = clone(REPO);
  delete old.tour;
  assert.equal(cleanHome(old).tour, undefined);
});

test('the grown-ups\' tour: only on that side, only when asked, each stop with its words and picture, and away', async () => {
  const { p, ctx, errors, asked } = await open('/#grownups');
  await p.waitForSelector('.place');
  await p.waitForSelector('#tour:not([hidden])');
  assert.equal(await p.locator('.tour-card').isVisible(), false, 'it never opens by itself');
  // It asks first: the video tour is a link to /tour/; × and Esc put it away.
  await p.click('#tour');
  assert.equal(await p.locator('a.tour-choice').getAttribute('href'), '/tour/');
  assert.deepEqual(await p.locator('.tour-choice').allInnerTexts(), ['▶\nVideo tour', '➜\nGuided tour']);
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('.tour-pick').isVisible(), false);
  await p.click('#tour');
  await p.click('.tour-pick .tour-close');
  assert.equal(await p.locator('.tour-pick').isVisible(), false);
  await p.click('#tour');
  await p.click('button.tour-choice');
  assert.equal(await p.locator('.tour-pick').isVisible(), false);
  const seen = [];
  for (;;) {
    const pic = p.locator('.tour-pic');
    const has = !(await pic.evaluate((i) => i.hidden));
    seen.push([await p.textContent('.tour-title'), has ? await pic.getAttribute('src') : '', await p.locator('.tour-text p').count()]);
    if (has) await p.waitForFunction(() => { const i = document.querySelector('.tour-pic'); return i.complete && i.naturalWidth > 0; });
    if ((await p.textContent('.tour-next')) === 'Done') break;
    await p.click('.tour-next');
  }
  assert.deepEqual(seen, REPO.tour.map((t) => [t.title, t.pic || '', t.text.split(/\n\s*\n/).length]));
  await p.click('.tour-next');
  assert.equal(await p.locator('.tour-card').isVisible(), false);
  assert.equal(await p.evaluate(() => document.activeElement.id), 'tour');
  // Esc ends it too; arrows walk it.
  await p.click('#tour');
  await p.click('button.tour-choice');
  await p.keyboard.press('ArrowRight');
  assert.equal(await p.textContent('.tour-count'), `2 of ${REPO.tour.length}`);
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('.tour-card').isVisible(), false);
  await p.click('#switch');
  assert.equal(await p.locator('#tour').isVisible(), false, 'not on the kids side');
  assert.deepEqual(asked, []);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('the tour: a stop whose thing is not on the page is passed by; a homepage from before the tour shows the repo\'s', async () => {
  const home = clone(REPO);
  home.grownups.places = home.grownups.places.filter((id) => id !== 'museum');
  home.tour = [{ id: 'a', title: 'One', text: 'Hi' }, { id: 'b', title: 'Museum', text: '', at: 'place:museum' }, { id: 'c', title: 'Two', text: '', at: 'sound' }];
  let { p, ctx, errors } = await open('/#grownups', { home });
  await p.click('#tour');
  await p.click('button.tour-choice');
  assert.equal(await p.textContent('.tour-count'), '1 of 2');
  await p.click('.tour-next');
  assert.equal(await p.textContent('.tour-title'), 'Two');
  assert.deepEqual(errors, []);
  await ctx.close();
  const old = clone(REPO);
  delete old.tour;
  ({ p, ctx, errors } = await open('/#grownups', { home: old }));
  await p.click('#tour');
  await p.click('button.tour-choice');
  assert.equal(await p.textContent('.tour-title'), REPO.tour[0].title);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('the studio’s homepage editor: the tour’s words, what a stop points at, and its picture', async () => {
  const { p, ctx, errors } = await open('/studio/home/', { home: null, width: 1100, height: 800 });
  let sent = null;
  await p.route('**/studio/api/live/home', async (r) => { sent = JSON.parse(r.request().postData()); await r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await p.waitForSelector('.tabs');
  await p.click('.tabs button:text-is("Tour")');
  assert.equal(await p.locator('.tour-stops > li').count(), REPO.tour.length);
  await p.fill('[aria-label="Words 2"]', 'Choose Allow.\n\nNothing is sent.');
  await p.locator('[aria-label="Words 2"]').blur();
  await p.selectOption('[aria-label="Points at 2"]', 'sound');
  await p.selectOption('[aria-label="Picture 1"]', '/home/tour/install-android.svg');
  assert.equal(await p.locator('.tour-stops > li').first().locator('.tour-thumb').getAttribute('src'), '/home/tour/install-android.svg');
  await p.click('button.add:text-is("+ Stop")');
  assert.match(await p.textContent('.status'), /1 thing needs fixing/);
  await p.fill(`[aria-label="Title ${REPO.tour.length + 1}"]`, 'Last');
  await p.locator(`[aria-label="Title ${REPO.tour.length + 1}"]`).blur();
  await p.click('button:text-is("Publish to site")');
  await p.waitForFunction(() => document.querySelector('.status')?.textContent === 'Published');
  assert.equal(sent.tour[1].text, 'Choose Allow.\n\nNothing is sent.');
  assert.equal(sent.tour[1].at, 'sound');
  assert.equal(sent.tour[0].pic, '/home/tour/install-android.svg');
  assert.equal(sent.tour.at(-1).title, 'Last');
  assert.equal(sent.tour.length, REPO.tour.length + 1);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('on a phone: nothing runs off the side, the staff wraps, and a tap adds a note', async () => {
  const { p, ctx, errors } = await open('/#kids', { width: 360, height: 740, touch: true });
  await p.waitForSelector('.tn');
  await p.tap('.chip:text-is("Hot Cross Buns")');
  assert.equal(await p.locator('.tn').count(), 17);
  const t = await ts(p);
  const tops = new Set(await p.locator('.tn').evaluateAll((els) => els.map((e) => e.style.top)));
  assert.ok(tops.size >= 2, 'two lines of music');
  assert.ok((await p.locator('#staff').boundingBox()).height > t * 9.4 * 1.5);
  for (const side of ['#kids', '#grownups']) {
    await p.goto(mock.base + '/' + side);
    await p.waitForSelector('.place');
    assert.equal(await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth), true, side);
  }
  const add = await p.locator('.tune-add').boundingBox();
  await p.touchscreen.tap(add.x + 8, add.y + add.height / 2);
  assert.equal(await p.locator('.tn').count(), 18);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('the studio’s homepage editor: write a tune, see the draft, publish what clean.js keeps', async () => {
  const { p, ctx, errors } = await open('/studio/home/', { home: null, width: 1100, height: 800 });
  let sent = null;
  await p.route('**/studio/api/live/home', async (r) => { sent = JSON.parse(r.request().postData()); await r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await p.waitForSelector('.tabs');
  assert.equal(await p.locator('.tabs button:text-is("News")').count(), 0);
  await p.click('.tabs button:text-is("Tunes")');
  await p.waitForSelector('.tune-host .tn');
  await p.click('button:text-is("+ Tune")');
  await p.fill('[aria-label="Tune name"]', 'Mine');
  await p.press('[aria-label="Tune name"]', 'Tab');
  for (let i = 0; i < 2; i++) {
    const add = await p.locator('.tune-host .tune-add').boundingBox();
    await p.mouse.click(add.x + 10, add.y + add.height / 2);
  }
  assert.equal(await p.locator('.tune-host .tn').count(), 2);

  // The draft shows on the homepage, in this browser only.
  const preview = await ctx.newPage();
  await preview.goto(mock.base + '/?preview#kids');
  await preview.waitForSelector('.chip');
  assert.ok(await preview.locator('.chip:text-is("Mine")').count());
  await preview.close();

  await p.click('button.primary');
  await p.waitForSelector('.status:text-is("Published")');
  assert.equal(sent.tunes.at(-1).name, 'Mine');
  assert.equal(sent.tunes.at(-1).notes.length, 2);
  assert.equal(sent.posts, undefined);
  assert.deepEqual(cleanHome(sent), sent);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('the studio’s homepage editor: a place’s tag, Alpha, Beta, Coming soon or none, goes out with the publish', async () => {
  const { p, ctx, errors } = await open('/studio/home/', { home: null, width: 1300, height: 800 });
  let sent = null;
  await p.route('**/studio/api/live/home', async (r) => { sent = JSON.parse(r.request().postData()); await r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await p.waitForSelector('.tabs');
  await p.click('.tabs button:text-is("Places")');
  await p.selectOption('[aria-label="Tag, Song Burner"]', 'beta');
  await p.selectOption('[aria-label="Tag, Instrument Museum"]', '');
  await p.selectOption('[aria-label="Tag, Games"]', 'soon');
  await p.click('button.primary');
  await p.waitForSelector('.status:text-is("Published")');
  const tag = (id) => sent.places.find((x) => x.id === id).tag;
  assert.equal(tag('burner'), 'beta');
  assert.equal(tag('museum'), undefined);
  assert.equal(tag('radio'), 'alpha');
  assert.equal(tag('games'), 'soon');
  assert.deepEqual(cleanHome(sent), sent);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('a homepage draft from before the tune maker keeps the tunes and icons; its posts go to News posts once', async () => {
  const old = clone(REPO);
  delete old.tunes;
  for (const x of old.places) delete x.icon;
  old.kids = { headline: 'Old headline', notes: [{ place: 'games', n: 4, beats: 1 }] };
  old.grownups = { headline: 'Grown', notes: [{ place: 'radio', n: 2, beats: 1 }] };
  old.newsTitle = 'News';
  old.posts = [{ id: 'old1', date: '2026-12-02', who: 'all', title: 'Written before', text: 'Hi', video: '' }];
  const { p, ctx, errors } = await open('/studio/home/', { home: REPO, width: 1100, height: 800, storage: { 'studio-home-draft': JSON.stringify(old) } });
  let sent = null;
  await p.route('**/studio/api/live/home', async (r) => { sent = JSON.parse(r.request().postData()); await r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await p.waitForSelector('.tabs');
  await p.click('button.primary');
  await p.waitForSelector('.status:text-is("Published")');
  assert.equal(sent.kids.headline, 'Old headline');
  assert.deepEqual(sent.kids.places, ['games']);
  assert.deepEqual(sent.tunes, REPO.tunes);
  assert.deepEqual(sent.places.map((x) => x.icon), REPO.places.map((x) => x.icon));

  await p.goto(mock.base + '/studio/news/');
  await p.waitForSelector('.nw-item');
  assert.deepEqual(await p.locator('.nw-item strong').allInnerTexts(), ['Written before']);
  await p.reload();
  await p.waitForSelector('.nw-item');
  assert.deepEqual(await p.locator('.nw-item strong').allInnerTexts(), ['Written before']);
  assert.equal(await p.evaluate(() => localStorage.getItem('studio-news-from-home')), null);
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('studio-home-draft') || '{}').posts), undefined);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('the homepage published on 3 December without its tunes and icons gets them back as a draft', async () => {
  const lost = clone(REPO);
  lost.tunes = [];
  for (const x of lost.places) x.icon = '';
  const { p, ctx, errors } = await open('/studio/home/', { home: lost, published: 'Thu, 03 Dec 2026 14:40:18 GMT', width: 1100, height: 800 });
  let sent = null;
  await p.route('**/studio/api/live/home', async (r) => { sent = JSON.parse(r.request().postData()); await r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await p.waitForSelector('.status:text-is("Not published yet")');
  await p.click('button.primary');
  await p.waitForSelector('.status:text-is("Published")');
  assert.deepEqual(sent.tunes, REPO.tunes);
  assert.deepEqual(sent.places.map((x) => x.icon), REPO.places.map((x) => x.icon));
  assert.deepEqual(errors, []);
  await ctx.close();
  // Without tunes on purpose, later: left as it is.
  const later = await open('/studio/home/', { home: lost, published: 'Fri, 01 Jan 2027 10:00:00 GMT', width: 1100, height: 800 });
  await later.p.waitForSelector('.tabs');
  assert.equal(await later.p.locator('.status').innerText(), '');
  await later.ctx.close();
});

/* A JPEG the way a camera writes one: the picture, with an Exif block saying where and when. */
async function cameraJpeg(p) {
  const b64 = await p.evaluate(async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 64, height: 48 });
    const g = c.getContext('2d');
    g.fillStyle = '#c33';
    g.fillRect(0, 0, 64, 48);
    g.fillStyle = '#36c';
    g.fillRect(32, 0, 32, 48);
    const blob = await new Promise((done) => c.toBlob(done, 'image/jpeg', 0.9));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = '';
    for (const x of bytes) s += String.fromCharCode(x);
    return btoa(s);
  });
  const jpeg = Buffer.from(b64, 'base64');
  const tiff = Buffer.from('MM\0*\0\0\0\x08\0\0\0\0\0\0', 'latin1');
  const body = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff]);
  const app1 = Buffer.concat([Buffer.from([0xff, 0xe1, (body.length + 2) >> 8, (body.length + 2) & 255]), body]);
  return Buffer.concat([jpeg.subarray(0, 2), app1, jpeg.subarray(2)]);
}

test('News posts in the studio: write one, add a picture, see it as the homepage will, publish', async () => {
  const { p, ctx, errors } = await open('/studio/news/', { width: 1100, height: 850 });
  let sent = null;
  const ups = [];
  await p.route('**/studio/api/live/news', async (r) => { sent = JSON.parse(r.request().postData()); await r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await p.route(/\/api\/live\/pic\//, async (r) => {
    if (r.request().method() === 'PUT') {
      ups.push({ url: r.request().url(), body: r.request().postDataBuffer() });
      return r.fulfill({ contentType: 'application/json', body: '{"ok":true}' });
    }
    return r.fulfill({ contentType: 'image/jpeg', body: ups.at(-1).body });
  });
  await p.waitForSelector('.nw-none');
  await p.click('.nw-new');
  assert.equal(await p.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Title');
  assert.match(await p.inputValue('[aria-label="Date"]'), /^\d{4}-\d{2}-\d{2}$/);

  // The post as the homepage will show it, while it is written.
  await p.keyboard.type('Winter concert');
  assert.equal(await p.locator('.nw-preview .post h3').innerText(), 'Winter concert');
  assert.equal(await p.locator('.nw-item strong').innerText(), 'Winter concert');
  await p.fill('[aria-label="Words"]', 'December 18.\n\nWear red.');
  assert.equal(await p.locator('.nw-preview .post p').count(), 2);
  await p.fill('[aria-label="Date"]', '2026-12-01');
  assert.equal(await p.locator('.nw-preview .post time').innerText(), 'December 1, 2026');
  await p.selectOption('[aria-label="Shows on"]', 'kids');

  // A video that is not YouTube or on this site keeps it from going up.
  await p.fill('[aria-label="Video"]', 'https://vimeo.com/1');
  assert.match(await p.locator('.nw-why').innerText(), /not a YouTube link/);
  assert.equal(await p.locator('.nw-item.bad').count(), 1);
  assert.equal(await p.isDisabled('button:text-is("Publish to site")'), true);
  await p.fill('[aria-label="Video"]', `https://youtu.be/${YT}`);
  assert.equal(await p.isVisible('.nw-why'), false);
  assert.equal(await p.isDisabled('button:text-is("Publish to site")'), false);
  assert.equal(await p.locator('.nw-preview .yt-play').count(), 1);

  // A picture goes up drawn afresh: a JPEG without what the camera kept.
  const photo = await cameraJpeg(p);
  assert.equal(W.plainJpeg(photo), false);
  await p.setInputFiles('[aria-label="Picture file"]', { name: 'IMG_0001.jpg', mimeType: 'image/jpeg', buffer: photo });
  await p.waitForSelector('.nw-preview img.post-pic');
  assert.equal(ups.length, 1);
  const [, id] = /\/studio\/api\/live\/pic\/([0-9a-f]{16})\.jpg$/.exec(ups[0].url);
  assert.equal(W.plainJpeg(new Uint8Array(ups[0].body)), true);
  assert.equal(ups[0].body.includes(Buffer.from('Exif')), false);
  assert.equal(await p.getAttribute('.nw-preview img.post-pic', 'src'), `/api/live/pic/${id}.jpg`);
  assert.ok(await p.locator('button:text-is("Change picture")').count());

  // The draft shows on the homepage, in this browser only.
  const preview = await ctx.newPage();
  await preview.route(/\/api\/live\/pic\//, (r) => r.fulfill({ contentType: 'image/jpeg', body: ups[0].body }));
  await preview.goto(mock.base + '/?preview#kids');
  await preview.waitForSelector('.post');
  assert.deepEqual(await preview.locator('.post h3').allInnerTexts(), ['Winter concert']);
  assert.equal(await preview.locator('.post img.post-pic').getAttribute('src'), `/api/live/pic/${id}.jpg`);
  await preview.close();

  await p.click('button:text-is("Publish to site")');
  await p.waitForSelector('.status:text-is("Published")');
  assert.deepEqual(sent, { heading: 'News', posts: [{ id: sent.posts[0].id, date: '2026-12-01', who: 'kids', title: 'Winter concert', text: 'December 18.\n\nWear red.',
    video: `https://www.youtube.com/watch?v=${YT}`, pic: `/api/live/pic/${id}.jpg` }] });
  assert.deepEqual(cleanNews(sent), sent);
  assert.equal(await p.locator('.nw-item small').innerText(), 'December 1, 2026 · Kids');

  // Delete asks once more.
  await p.click('button:text-is("Delete post")');
  await p.click('button:text-is("Delete it?")');
  await p.waitForSelector('.nw-none');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('secret codes on the homepage: as written, as played, on one side, and off to another page', async () => {
  const home = clone(FIX);
  const B3 = N(4, 4, 4);
  home.codes = [
    { id: 'bbb', name: 'Three Bs', who: 'all', when: 'written', rhythm: false, anyKey: false, notes: B3, do: [{ kind: 'message', text: 'Three Bs!' }] },
    { id: 'played', name: 'Played', who: 'grownups', when: 'played', rhythm: false, anyKey: false, notes: B3, do: [{ kind: 'party' }, { kind: 'tune', tune: 'three' }] },
    { id: 'away', name: 'Away', who: 'kids', when: 'written', rhythm: false, anyKey: false, notes: N(4, 4, 4, 4), do: [{ kind: 'go', href: '/radio/' }] }
  ];
  const { p, ctx, errors } = await open('/#grownups', { home });
  await p.waitForSelector('.tn');
  const addB = async () => { await p.focus('.tune-add'); await p.keyboard.press('Enter'); };
  await p.click('.chip-new');
  await addB();
  await addB();
  assert.equal(await p.locator('.code-msg').count(), 0);
  await addB();
  await p.waitForSelector('.code-msg:text-is("Three Bs!")');
  assert.equal(await p.locator('.code-party').count(), 0);
  // Played to its end: the grown-ups' code. Away is the kids' only.
  await p.click('.tune-play');
  await p.waitForSelector('.code-party', { timeout: 5000 });
  assert.match(p.url(), /#grownups$/);
  // Back with the same tune kept: nothing new is written, so nothing goes off; one more B does.
  await p.goto(mock.base + '/?again#kids');
  await p.waitForSelector('.tn');
  assert.equal(await p.locator('.tn').count(), 3);
  assert.equal(await p.locator('.code-msg').count(), 0);
  await addB();
  await p.waitForURL(/\/radio\/$/, { timeout: 5000 });
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('the studio’s homepage editor: a secret code, and a photo from this device', async () => {
  const { p, ctx, errors } = await open('/studio/home/', { home: null, width: 1100, height: 850 });
  let sent = null;
  const ups = [];
  await p.route('**/studio/api/live/home', async (r) => { sent = JSON.parse(r.request().postData()); await r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await p.route(/\/api\/live\/pic\//, async (r) => {
    if (r.request().method() === 'PUT') {
      ups.push({ url: r.request().url(), body: r.request().postDataBuffer() });
      return r.fulfill({ contentType: 'application/json', body: '{"ok":true}' });
    }
    return r.fulfill({ contentType: 'image/jpeg', body: ups.at(-1).body });
  });
  await p.waitForSelector('.tabs');
  await p.click('.tabs button:text-is("Secret codes")');
  await p.click('button:text-is("+ Code")');
  await p.fill('[aria-label="Code name"]', 'Three Bs');
  await p.press('[aria-label="Code name"]', 'Tab');
  assert.equal(await p.evaluate(() => [...document.getElementById('app').childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())), false);
  for (let i = 0; i < 3; i++) { await p.focus('.tune-host .tune-add'); await p.keyboard.press('Enter'); }
  // Mary Had a Little Lamb holds three Bs too.
  assert.match(await p.locator('.why.soft').innerText(), /Mary Had a Little Lamb/);
  assert.equal(await p.locator('.tune-host .tn').count(), 3);
  await p.fill('[aria-label="Words 1"]', 'Three Bs!');
  await p.press('[aria-label="Words 1"]', 'Tab');
  await p.selectOption('[aria-label="Shows on"]', 'kids');
  await p.check('[aria-label="Starting on any note"]');
  await p.click('button:text-is("+ Something else")');
  await p.selectOption('[aria-label="What happens 2"]', 'go');
  await p.fill('[aria-label="Page 2"]', '/studio/');
  await p.press('[aria-label="Page 2"]', 'Tab');
  assert.match(await p.locator('.tune-name .why').innerText(), /public page/);
  assert.equal(await p.isDisabled('button:text-is("Publish to site")'), true);
  await p.fill('[aria-label="Page 2"]', '/radio/');
  await p.press('[aria-label="Page 2"]', 'Tab');
  assert.equal(await p.locator('.tune-name .why').count(), 0);

  await p.click('.tabs button:text-is("Photos")');
  const photo = await cameraJpeg(p);
  await p.setInputFiles('[aria-label="Photo file"]', { name: 'IMG_0002.jpg', mimeType: 'image/jpeg', buffer: photo });
  await p.waitForSelector(`.photos strong:text-is("Added photo ${REPO.photos.length + 1}")`);
  assert.equal(W.plainJpeg(new Uint8Array(ups[0].body)), true);
  const [, id] = /\/studio\/api\/live\/pic\/([0-9a-f]{16})\.jpg$/.exec(ups[0].url);

  // The draft on the homepage: the photo behind the top, the code on the kids' side.
  const preview = await ctx.newPage();
  await preview.route(/\/api\/live\/pic\//, (r) => r.fulfill({ contentType: 'image/jpeg', body: ups[0].body }));
  await preview.goto(mock.base + '/?preview#kids');
  await preview.waitForSelector('.tn');
  assert.ok(await preview.locator(`.slide img[src="/api/live/pic/${id}.jpg"]`).count());
  await preview.click('.chip-new');
  for (let i = 0; i < 3; i++) { await preview.focus('.tune-add'); await preview.keyboard.press('Enter'); }
  await preview.waitForSelector('.code-msg:text-is("Three Bs!")');
  await preview.close();

  await p.click('button:text-is("Publish to site")');
  await p.waitForSelector('.status:text-is("Published")');
  assert.deepEqual(sent.codes, [{ id: sent.codes[0].id, name: 'Three Bs', who: 'kids', when: 'written', rhythm: false, anyKey: true,
    notes: N(4, 4, 4), do: [{ kind: 'message', text: 'Three Bs!' }, { kind: 'go', href: '/radio/' }] }]);
  assert.deepEqual(sent.photos.at(-1), { file: `/api/live/pic/${id}.jpg`, y: 30 });
  assert.deepEqual(cleanHome(sent), sent);
  assert.deepEqual(errors, []);
  await ctx.close();
});
