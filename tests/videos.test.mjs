/* Song Videos (videos/): what a link is and what a publish may hold (links.js, which the Worker
   uses too), the Worker's live file, and in Chromium with the site's headers: the categories,
   🎲, Music Class from start to stars (a video here, an interactive player page and back), and
   the studio's editor publishing. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register } from 'node:module';
import { createRequire } from 'node:module';
import { startMock, fixed } from './mock-server.mjs';

register('./cf-loader.mjs', import.meta.url);
const { readLink, readPic, readSkip, cleanVideos } = await import('../videos/links.js');
const W = await import('../worker/index.js');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const REPO = fixed('videos/videos.json');

test('links: YouTube in any shape, pages and videos on this site; nothing private or elsewhere', () => {
  for (const s of ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://youtu.be/dQw4w9WgXcQ', 'https://m.youtube.com/shorts/dQw4w9WgXcQ',
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ', 'youtube.com/watch?v=dQw4w9WgXcQ'.replace(/^/, 'https://')]) {
    const l = readLink(s);
    assert.equal(l.kind, 'yt', s);
    assert.equal(l.id, 'dQw4w9WgXcQ');
  }
  assert.deepEqual(readLink('https://youtu.be/dQw4w9WgXcQ?t=1m30s'), { kind: 'yt', id: 'dQw4w9WgXcQ', start: 90, link: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=90' });
  assert.equal(readLink('/videos/echo/').kind, 'page');
  assert.equal(readLink('/videos/aiken/clip.mp4').kind, 'file');
  for (const bad of ['', 'https://vimeo.com/123', 'https://evil.example/watch?v=dQw4w9WgXcQ', '//youtube.com/x', '/studio/videos/',
    '/class/', '/api/live/home.json', '/sub/', 'javascript:alert(1)', '/videos/"onload', 'https://youtu.be/short']) {
    assert.equal(readLink(bad), null, bad);
  }
  assert.equal(readPic(''), '');
  assert.equal(readPic('/videos/pics/a.png'), '/videos/pics/a.png');
  assert.equal(readPic('https://i.ytimg.com/vi/x/0.jpg'), null);
  assert.equal(readPic('/class/a.png'), null);
});

test("the repo's file has the eight class categories in order, and passes its own check", () => {
  assert.deepEqual(REPO.categories.map((c) => c.name), ['Vocal Warmup', 'Song Fragments', 'Simple Songs', 'Arioso',
    'Movement Exploration', 'Form and Expression', 'Beat Motions', 'Songtales']);
  assert.deepEqual(cleanVideos(REPO), REPO);
});

test('a publish keeps only what the page reads, and says what is wrong', () => {
  const ok = cleanVideos({ categories: [{ id: 'a', name: ' A ', icon: '🎤', color: 'red', extra: 1,
    items: [{ id: 'v1', title: 'One', link: 'https://youtu.be/dQw4w9WgXcQ', who: 'x' }] }] });
  assert.deepEqual(ok, { categories: [{ id: 'a', name: 'A', icon: '🎤', color: '#5E7D4F',
    items: [{ id: 'v1', title: 'One', link: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' }] }] });
  const cat = (items, more = {}) => ({ categories: [{ id: 'a', name: 'A', items, ...more }] });
  assert.equal(cleanVideos({}), 'no categories');
  assert.match(cleanVideos(cat([{ id: 'v1', title: 'X', link: '/studio/' }])), /not a YouTube link/);
  assert.match(cleanVideos(cat([{ id: 'v1', title: '', link: '/videos/echo/' }])), /no title/);
  assert.match(cleanVideos(cat([{ id: 'v1', title: 'X', link: '/videos/echo/', pic: 'https://x.example/a.png' }])), /not a picture/);
  assert.match(cleanVideos(cat([{ id: 'v1', title: 'X', link: '/videos/echo/' }, { id: 'v1', title: 'Y', link: '/videos/echo/' }])), /bad item id/);
  assert.equal(cleanVideos({ categories: [{ id: 'a', name: 'A' }, { id: 'a', name: 'B' }] }), 'bad category id');
});

test('where the song starts: seconds or minutes:seconds, kept for videos, not for pages', () => {
  for (const [raw, t] of [[21, 21], ['21', 21], ['0:28', 28], ['1:05.25', 65.3], [' 20.5 ', 20.5], ['', 0], [undefined, 0], [0, 0]]) assert.equal(readSkip(raw), t, String(raw));
  for (const bad of ['abc', '1:75', -3, 4000, '1:2:3', {}, NaN]) assert.equal(readSkip(bad), null, String(bad));
  const one = (it) => cleanVideos({ categories: [{ id: 'a', name: 'A', items: [{ id: 'v1', title: 'X', ...it }] }] });
  assert.equal(one({ link: '/videos/x/clip.mp4', skip: '0:21' }).categories[0].items[0].skip, 21);
  assert.equal(one({ link: 'https://youtu.be/dQw4w9WgXcQ', skip: 9 }).categories[0].items[0].skip, 9);
  assert.equal('skip' in one({ link: '/videos/echo/', skip: 9 }).categories[0].items[0], false);
  assert.equal('skip' in one({ link: '/videos/x/clip.mp4', skip: '' }).categories[0].items[0], false);
  assert.match(one({ link: '/videos/x/clip.mp4', skip: 'soon' }), /not a time/);
});

test('the Worker: anyone reads what is published; only the studio publishes', async () => {
  const store = new Map();
  const storage = {
    async get(k) { return Array.isArray(k) ? new Map(k.filter((x) => store.has(x)).map((x) => [x, store.get(x)])) : store.get(k); },
    async put(k, v) { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) store.set(a, b); else store.set(k, v); },
    async delete(k) { for (const x of [].concat(k)) store.delete(x); }
  };
  const live = new W.Live({ storage }, {});
  const env = { LIVE: { idFromName: (n) => n, get: () => live }, ACCESS_TEAM: 'example.cloudflareaccess.com', ACCESS_AUD: 'aud' };
  const go = (path, init) => W.default.fetch(new Request('https://mrwashburnmusic.com' + path, init), env, { waitUntil() {} });
  assert.equal((await go('/api/live/videos.json')).status, 404);
  assert.equal((await go('/studio/api/live/videos', { method: 'PUT', body: JSON.stringify(REPO) })).status, 401);
  assert.equal((await go('/api/live/videos.json', { method: 'PUT', body: JSON.stringify(REPO) })).status, 405);
  await live.putText('videos', JSON.stringify(REPO));
  assert.deepEqual(await (await go('/api/live/videos.json')).json(), REPO);
});

/* ---------- In Chromium ---------- */

const FIX = {
  categories: [
    { id: 'vocal-warmup', name: 'Vocal Warmup', icon: '🎤', color: '#E0A800', items: [
      { id: 'a1', title: 'Sirens', link: '/videos/clips/sirens.mp4' },
      { id: 'a2', title: 'Roller Coaster', link: 'https://youtu.be/dQw4w9WgXcQ?t=30' },
      { id: 'a3', title: 'Ghosts', link: '/videos/clips/ghosts.mp4' }] },
    { id: 'song-fragments', name: 'Song Fragments', icon: '🧩', color: '#EC7F1A', items: [
      { id: 'b1', title: 'Echo', link: '/videos/echo/' }] },
    { id: 'arioso', name: 'Arioso', icon: '💬', color: '#D2468C', items: [] },
    { id: 'songtales', name: 'Songtales', icon: '📖', color: '#5E9E2E', items: [
      { id: 'c1', title: 'A Story', link: 'https://www.youtube.com/watch?v=aaaaaaaaaaa' }] }
  ]
};

let browser, mock, page;
// These tests are about the videos, not the locks: someone who answered "no" before.
const guest = (p) => p.addInitScript(() => { if (!localStorage.getItem('videos.who')) localStorage.setItem('videos.who', 'guest'); });
const errors = [];
before(async () => {
  mock = await startMock({ headers: true });
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  await guest(page);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource|youtube/i.test(m.text())) errors.push(m.text()); });
  await page.route('**/api/live/videos.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(FIX) }));
  await page.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<p>player</p>' }));
});
after(async () => {
  await browser?.close();
  await mock?.close();
});

test('home: Music Class and a tile per category, empty ones faded', async () => {
  await page.goto(mock.base + '/videos/');
  await page.waitForSelector('.tile');
  assert.deepEqual(await page.locator('.tile-name').allInnerTexts(), ['Vocal Warmup', 'Song Fragments', 'Arioso', 'Songtales']);
  assert.equal(await page.locator('.tile.empty').count(), 1);
  assert.equal(await page.locator('.class-btn .head').count(), 3);
  await page.click('.tile.empty');
  await page.waitForSelector('.sleep');
  assert.equal(await page.locator('.dice').count(), 0);
  assert.deepEqual(errors.splice(0), []);
});

test('a category: cards, YouTube through the no-cookie player, and 🎲 lands on one', async () => {
  await page.goto(mock.base + '/videos/#/c/vocal-warmup');
  await page.waitForSelector('.card');
  assert.deepEqual(await page.locator('.card-name').allInnerTexts(), ['Sirens', 'Roller Coaster', 'Ghosts']);
  await page.click('.card[data-id="a2"]');
  const src = await page.locator('#screen iframe').getAttribute('src');
  assert.match(src, /^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?.*start=30/);
  assert.equal(await page.isVisible('#next'), false);
  await page.click('#close');
  await page.waitForFunction(() => location.hash === '#/c/vocal-warmup' && document.getElementById('watch').hidden);
  assert.equal(await page.locator('#screen *').count(), 0);
  await page.click('.banner .dice');
  await page.waitForSelector('#watch:not([hidden])', { timeout: 8000 });
  assert.match(await page.evaluate(() => location.hash), /^#\/c\/vocal-warmup\/a[123]$/);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.getElementById('watch').hidden);
  assert.deepEqual(errors.splice(0), []);
});

test('Music Class: a step per filled category, stars, a player page and back, the end', async () => {
  await page.goto(mock.base + '/videos/');
  await page.click('.class-btn');
  await page.waitForSelector('.step');
  assert.equal(await page.locator('.step h1').innerText(), 'Vocal Warmup');
  assert.equal(await page.locator('.staff .head').count(), 3);
  // A video here: when it ends, → calls; → gives the star and the next step.
  await page.click('.card[data-id="a1"]');
  await page.waitForSelector('#screen video');
  assert.equal(await page.isVisible('#next'), true);
  await page.evaluate(() => document.querySelector('#screen video').dispatchEvent(new Event('ended')));
  assert.equal(await page.locator('#next.ready').count(), 1);
  await page.click('#next', { force: true });   // it pulses, so never holds still
  await page.waitForFunction(() => document.querySelector('.step h1')?.textContent === 'Song Fragments' && document.getElementById('watch').hidden);
  assert.equal(await page.locator('.staff .head.done .star').count(), 1);
  // An interactive player opens on its own, with back.js's button pointing on.
  await page.click('.card[data-id="b1"]');
  await page.waitForURL(/\/videos\/echo\/$/);
  await page.waitForSelector('.videos-back[aria-label="Next"]');
  await page.evaluate(() => document.dispatchEvent(new Event('videos:done')));
  assert.equal(await page.locator('.videos-back.done').count(), 1);
  await page.click('.videos-back', { force: true });
  await page.waitForFunction(() => document.querySelector('.step h1')?.textContent === 'Songtales');
  assert.equal(await page.locator('.staff .head.done').count(), 2);
  // A video ended with End counts too.
  await page.click('.card[data-id="c1"]');
  await page.waitForSelector('#screen iframe');
  await page.click('#endv');
  await page.waitForSelector('.end');
  assert.equal(await page.locator('.big-count').innerText(), '3');
  await page.click('.end-tools a');
  await page.waitForSelector('.class-btn');
  assert.deepEqual(errors.splice(0), []);
});

test('Music Class: skipping leaves no star', async () => {
  await page.goto(mock.base + '/videos/');
  await page.click('.class-btn');
  await page.waitForSelector('.step');
  await page.click('.skip'); await page.click('.skip');
  // Skip leaves no star; the end shows the stars earned.
  await page.click('.skip');
  await page.waitForSelector('.end');
  assert.equal(await page.locator('.big-count').innerText(), '0');
  await page.click('.end-tools a');
  await page.waitForSelector('.class-btn');
  assert.equal(await page.evaluate(() => sessionStorage.getItem('videos.class')), null);
  assert.deepEqual(errors.splice(0), []);
});

test('the echo player opened on its own has no Song Videos button', async () => {
  const p = await browser.newPage();
  await p.goto(mock.base + '/videos/echo/');
  await p.waitForSelector('#play');
  assert.equal(await p.locator('.videos-back').count(), 0);
  await p.close();
});

test('on a phone, nothing runs off the side', async () => {
  const p = await browser.newPage({ viewport: { width: 360, height: 740 } });
  await guest(p);
  await p.route('**/api/live/videos.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(FIX) }));
  for (const h of ['#/', '#/c/vocal-warmup', '#/class']) {
    await p.goto(mock.base + '/videos/' + h);
    await p.waitForSelector('.tile, .card');
    assert.equal(await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth), true, h);
  }
  await p.close();
});

test('with site data blocked (Safari’s Block All Cookies), the page still asks, and shows the categories', async () => {
  const p = await browser.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  // Such a browser throws on the lookup itself, not on getItem.
  await p.addInitScript(() => {
    const no = () => { throw new DOMException('The operation is insecure.', 'SecurityError'); };
    Object.defineProperty(window, 'localStorage', { get: no, configurable: true });
    Object.defineProperty(window, 'sessionStorage', { get: no, configurable: true });
  });
  await p.route('**/api/live/videos.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(FIX) }));
  await p.goto(mock.base + '/videos/');
  await p.click('.ask-btn.no');
  await p.waitForSelector('.tile');
  assert.deepEqual(await p.locator('.tile-name').allInnerTexts(), ['Vocal Warmup', 'Song Fragments', 'Arioso', 'Songtales']);
  await p.click('.tile:not(.empty)');
  await p.waitForSelector('.card');
  assert.deepEqual(errs, []);
  await p.close();
});

test('the intro: ⏩ jumps over it; after the first time it is skipped, and Play intro brings it back', async () => {
  const p = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  await guest(p);
  p.on('pageerror', (e) => errors.push(e.message));
  const data = { categories: [{ id: 'songtales', name: 'Songtales', icon: '📖', color: '#5E9E2E', items: [
    { id: 'ow', title: 'Old Woman', link: '/videos/old-woman/clips/old-woman.mp4', skip: 21 },
    { id: 'yt', title: 'Tube', link: 'https://youtu.be/dQw4w9WgXcQ', skip: 12 },
    { id: 'no', title: 'No Intro', link: '/videos/spaghetti/clips/spaghetti.mp4' }] }] };
  await p.route('**/api/live/videos.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(data) }));
  await p.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<p>player</p>' }));
  await p.goto(mock.base + '/videos/#/c/songtales/ow');
  await p.waitForSelector('#screen video');
  assert.equal(await p.isVisible('#ff'), true);
  await p.click('#ff');
  await p.waitForFunction(() => document.querySelector('#screen video').currentTime >= 21);
  assert.equal(await p.isVisible('#ff'), false);
  await p.evaluate(() => { const v = document.querySelector('#screen video'); v.pause(); v.currentTime = 3; window.closedVideo = v; });
  await p.waitForSelector('#ff:not([hidden])');
  await p.click('#close');
  await p.waitForFunction(() => document.getElementById('watch').hidden);
  assert.equal(await p.isVisible('#ff'), false);
  // Seen once on this device: the card offers the intro, and a tap plays from the song.
  await p.waitForSelector('.intro[data-id="ow"]:not([hidden])');
  assert.equal(await p.isVisible('.intro[data-id="no"]'), false);
  await p.click('.card[data-id="ow"]');
  await p.waitForFunction(() => document.querySelector('#screen video')?.currentTime >= 21);
  assert.equal(await p.isVisible('#ff'), false);
  // The closed video's last events, arriving late, leave this one's ⏩ alone.
  await p.evaluate(() => { for (const e of ['timeupdate', 'seeked']) window.closedVideo.dispatchEvent(new Event(e)); });
  assert.equal(await p.isVisible('#ff'), false);
  await p.click('#close');
  await p.waitForFunction(() => document.getElementById('watch').hidden);
  await p.click('.intro[data-id="ow"]');
  await p.waitForSelector('#screen video');
  assert.match(await p.evaluate(() => location.hash), /\/ow\/intro$/);
  await p.waitForFunction(() => document.querySelector('#screen video').currentTime > 0);
  assert.ok(await p.evaluate(() => document.querySelector('#screen video').currentTime < 5));
  assert.equal(await p.isVisible('#ff'), true);
  await p.click('#close');
  await p.waitForFunction(() => document.getElementById('watch').hidden);
  assert.equal(await p.locator('.intro[data-id="yt"]').isVisible(), false);
  await p.goto(mock.base + '/videos/#/c/songtales/yt');
  await p.waitForSelector('#screen iframe');
  assert.doesNotMatch(await p.locator('#screen iframe').getAttribute('src'), /start=/);
  await p.click('#ff');
  assert.match(await p.locator('#screen iframe').getAttribute('src'), /^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?.*start=12/);
  assert.equal(await p.isVisible('#ff'), false);
  await p.click('#close');
  await p.waitForSelector('.intro[data-id="yt"]:not([hidden])');
  await p.click('.card[data-id="yt"]');
  assert.match(await p.locator('#screen iframe').getAttribute('src'), /start=12/);
  assert.equal(await p.isVisible('#ff'), false);
  await p.goto(mock.base + '/videos/#/c/songtales/no');
  await p.waitForSelector('#screen video');
  assert.equal(await p.isVisible('#ff'), false);
  // End is in the corner all the way through, and it closes the video; ⏭ sits beside it in the intro.
  assert.equal(await p.isVisible('#endv'), true);
  await p.click('#endv');
  await p.waitForFunction(() => !document.querySelector('#screen video[src*="spaghetti"]'));
  await p.goto(mock.base + '/videos/#/c/songtales/ow/intro');
  await p.waitForSelector('#ff:not([hidden])');
  assert.equal(await p.isVisible('#endv'), true);
  const [ff, end] = await Promise.all(['#ff', '#endv'].map((s) => p.locator(s).boundingBox()));
  assert.ok(ff.x + ff.width < end.x && Math.abs(ff.y - end.y) < 2, 'side by side');
  await p.click('#ff');
  await p.waitForSelector('#ff[hidden]', { state: 'attached' });
  assert.equal(await p.isVisible('#endv'), true);
  await p.close();
  assert.deepEqual(errors.splice(0), []);
});

test('a player not watched yet is marked; once watched, its card plays from the song, or the intro with Play intro', async () => {
  const p = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  await guest(p);
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  const data = { categories: [{ id: 'songtales', name: 'Songtales', icon: '📖', color: '#5E9E2E', items: [
    { id: 'charlie', title: 'Charlie', link: '/videos/charlie/' },
    { id: 'fox', title: 'Fox', link: '/videos/fox/' }] }] };
  await p.route('**/api/live/videos.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(data) }));
  await p.goto(mock.base + '/videos/#/c/songtales');
  await p.waitForSelector('.card[data-id="charlie"].unwatched .dot');
  assert.equal(await p.isVisible('.card[data-id="charlie"] .dot'), true);
  assert.equal(await p.isVisible('.intro[data-id="charlie"]'), false);
  // Watched on the player (controls.js keeps its path): the dot goes, Play intro comes.
  await p.evaluate(() => localStorage.setItem('videos.seen', JSON.stringify(['/videos/charlie/'])));
  await p.reload();
  await p.waitForSelector('.intro[data-id="charlie"]:not([hidden])');
  assert.equal(await p.isVisible('.card[data-id="charlie"] .dot'), false);
  assert.equal(await p.isVisible('.card[data-id="fox"] .dot'), true);
  assert.equal(await p.isVisible('.intro[data-id="fox"]'), false);
  await p.click('.intro[data-id="charlie"]');
  await p.waitForURL(/\/videos\/charlie\/\?intro$/);
  await p.goBack();
  await p.waitForSelector('.card[data-id="charlie"]');
  await p.click('.card[data-id="charlie"]');
  await p.waitForURL(/\/videos\/charlie\/$/);
  assert.deepEqual(errs, []);
  await p.close();
});

test('the studio: add a video, see what is wrong, publish the cleaned file', async () => {
  const p = await browser.newPage({ viewport: { width: 1100, height: 800 } });
  let sent = null;
  await p.route('**/api/live/videos.json', (r) => r.fulfill({ status: 404, body: '{}' }));
  // the repo's categories with no videos yet, whatever players have been added since
  const empty = fixed('videos/videos.json');
  for (const c of empty.categories) c.items = [];
  await p.route('**/videos/videos.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(empty) }));
  await p.route('**/studio/api/live/videos', async (r) => { sent = JSON.parse(r.request().postData()); await r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await p.goto(mock.base + '/studio/videos/');
  await p.waitForSelector('.cats button');
  assert.equal(await p.locator('.cats button').count(), 9);
  await p.click('.add');
  await p.fill('[aria-label="Title 1"]', 'Sirens');
  await p.locator('[aria-label="Title 1"]').dispatchEvent('change');
  await p.fill('[aria-label="Link, Sirens"]', '/class/');
  await p.locator('[aria-label="Link, Sirens"]').dispatchEvent('change');
  await p.waitForSelector('tr.bad .why');
  assert.equal(await p.locator('button.primary').isDisabled(), true);
  await p.fill('[aria-label="Link, Sirens"]', 'https://youtu.be/dQw4w9WgXcQ');
  await p.locator('[aria-label="Link, Sirens"]').dispatchEvent('change');
  await p.waitForSelector('.kind');
  assert.equal(await p.locator('.kind').innerText(), 'YOUTUBE');
  await p.fill('[aria-label="Song starts, Sirens"]', 'soon');
  await p.locator('[aria-label="Song starts, Sirens"]').dispatchEvent('change');
  await p.waitForSelector('tr.bad .why');
  await p.fill('[aria-label="Song starts, Sirens"]', '0:21');
  await p.locator('[aria-label="Song starts, Sirens"]').dispatchEvent('change');
  await p.waitForFunction(() => !document.querySelector('tr.bad'));
  await p.click('button.primary');
  await p.waitForFunction(() => document.querySelector('.status')?.textContent === 'Published');
  assert.equal(sent.categories.length, 8);
  assert.deepEqual(sent.categories[0].items.map((x) => [x.title, x.link, x.skip]), [['Sirens', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 21]]);
  assert.equal(await p.evaluate(() => localStorage.getItem('studio-videos-draft')), null);
  await p.close();
  assert.deepEqual(errors.splice(0), []);
});

test('the studio: a new player in the repo, not live yet, goes into the draft once, to publish', async () => {
  const p = await browser.newPage({ viewport: { width: 1100, height: 800 } });
  const repo = fixed('videos/videos.json');
  const live = JSON.parse(JSON.stringify(repo));
  for (const c of live.categories) c.items = c.items.filter((it) => it.id !== 'shake-freeze');
  let sent = null;
  await p.route('**/api/live/videos.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(live) }));
  await p.route('**/studio/api/live/videos', async (r) => { sent = JSON.parse(r.request().postData()); await r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await p.goto(mock.base + '/studio/videos/');
  await p.waitForSelector('.cats button');
  assert.match(await p.locator('.status').innerText(), /Shake and Freeze/);
  await p.click('button.primary');
  await p.waitForFunction(() => document.querySelector('.status')?.textContent === 'Published');
  const move = sent.categories.find((c) => c.id === 'movement-exploration');
  const inRepo = repo.categories.find((c) => c.id === 'movement-exploration').items.map((x) => x.link);
  assert.ok(inRepo.includes('/videos/shake-freeze/'));
  assert.deepEqual(move.items.map((x) => x.link), inRepo);
  // taken out here, or published: not offered again
  await p.reload();
  await p.waitForSelector('.cats button');
  assert.doesNotMatch(await p.locator('.status').innerText().catch(() => ''), /Shake and Freeze/);
  assert.equal(await p.evaluate(() => localStorage.getItem('studio-videos-draft')), null);
  await p.close();
  assert.deepEqual(errors.splice(0), []);
});
