/* The homepage (home/): what its content may hold (clean.js, which the Worker checks every publish
   with), and in Chromium with the site's headers: the tune maker on the staff under the photos
   (picking a tune, dragging notes, adding, lengths, the bin, keys, kept in the browser), the news
   column for each side (YouTube only through the no-cookie player, only once pressed), the grid of
   places, a phone, and the studio's editor writing a post and a tune and publishing them. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register, createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

register('./cf-loader.mjs', import.meta.url);
const { cleanHome, cleanNotes } = await import('../home/clean.js');
const W = await import('../worker/index.js');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const REPO = JSON.parse(fs.readFileSync(new URL('../home/home.json', import.meta.url), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const YT = 'dQw4w9WgXcQ';

test("the repo's file passes its own check, with its tunes and both sides' places", () => {
  assert.deepEqual(cleanHome(REPO), REPO);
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
  d.posts = [{ id: 'n1', date: '2026-12-03', who: 'kids', title: ' Concert ', text: 'Wear red.', video: `https://youtu.be/${YT}?t=1m`, by: 'x' },
    { id: 'n2', date: '2026-11-30', who: 'nobody', title: '', text: 'Just words', video: '', pic: '' }];
  const c = cleanHome(d);
  assert.equal(c.extra, undefined);
  assert.equal(c.places[0].secret, undefined);
  assert.equal(c.places[1].extraLabel, undefined);
  assert.deepEqual(c.posts, [
    { id: 'n1', date: '2026-12-03', who: 'kids', title: 'Concert', text: 'Wear red.', video: `https://www.youtube.com/watch?v=${YT}&t=60` },
    { id: 'n2', date: '2026-11-30', who: 'all', title: '', text: 'Just words' }]);

  const bad = (change) => { const x = clone(REPO); change(x); return cleanHome(x); };
  assert.match(bad((x) => { x.places[0].href = '/studio/'; }), /public page/);
  assert.match(bad((x) => { x.places[0].href = 'https://example.com/'; }), /public page/);
  assert.match(bad((x) => { x.places[0].extraHref = '/class/'; x.places[0].extraLabel = 'Go'; }), /public page/);
  assert.match(bad((x) => { x.posts = [{ id: 'a', date: '2026-12-03', title: 'A', video: 'javascript:alert(1)' }]; }), /not a YouTube link/);
  assert.match(bad((x) => { x.posts = [{ id: 'a', date: '2026-12-03', title: 'A', video: '/videos/echo/' }]; }), /not a YouTube link/);
  assert.match(bad((x) => { x.posts = [{ id: 'a', date: '2026-12-03', title: 'A', pic: 'https://example.com/a.png' }]; }), /not a picture/);
  assert.match(bad((x) => { x.posts = [{ id: 'a', date: '2026-02-30', title: 'A' }]; }), /no date/);
  assert.match(bad((x) => { x.posts = [{ id: 'a', date: '2026-12-03', title: '', text: '' }]; }), /no title or words/);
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
  assert.equal((await go('/api/live/home.json')).status, 404);
  assert.equal((await go('/studio/api/live/home', { method: 'PUT', body: JSON.stringify(REPO) })).status, 401);
  assert.equal((await go('/api/live/home.json', { method: 'PUT', body: JSON.stringify(REPO) })).status, 405);
  await live.putText('home', JSON.stringify(REPO));
  assert.deepEqual(await (await go('/api/live/home.json')).json(), REPO);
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

async function open(path, { home = FIX, width = 1280, height = 900, touch = false } = {}) {
  // Without motion, so the notes stand still where they land to be measured.
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  const errors = [];
  const asked = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  p.on('request', (r) => { if (!r.url().startsWith(mock.base)) asked.push(r.url()); });
  await p.route('**/api/live/home.json', (r) => (home ? r.fulfill({ contentType: 'application/json', body: JSON.stringify(home) }) : r.fulfill({ status: 404, body: '{}' })));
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
  const { p, ctx, errors } = await open('/home/#grownups');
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

test('drag a note up and along, tap the staff to add one, change a length, take one out, keys', async () => {
  const { p, ctx, errors } = await open('/home/#kids');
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
  const home = clone(FIX);
  home.posts = [
    { id: 'a', date: '2026-12-01', who: 'all', title: 'Winter concert', text: 'December 18.\n\nWear red.', video: `https://www.youtube.com/watch?v=${YT}` },
    { id: 'b', date: '2026-11-20', who: 'kids', title: 'For kids', text: 'Hi!' },
    { id: 'c', date: '2026-11-10', who: 'grownups', title: 'For grown-ups', text: 'Openings.' }
  ];
  const { p, ctx, errors, asked } = await open('/home/#kids', { home });
  await p.waitForSelector('.post');
  assert.deepEqual(await p.locator('.post h3').allInnerTexts(), ['Winter concert', 'For kids']);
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

test('news: four posts, then the older ones on a press; none, and the places take the row', async () => {
  const home = clone(FIX);
  home.posts = [1, 2, 3, 4, 5, 6].map((i) => ({ id: `p${i}`, date: `2026-11-0${i}`, who: 'all', title: `Post ${i}`, text: '' }));
  const { p, ctx } = await open('/home/#grownups', { home });
  await p.waitForSelector('.post');
  assert.equal(await p.locator('.post').count(), 4);
  await p.click('#older');
  assert.equal(await p.locator('.post').count(), 6);
  assert.equal(await p.isVisible('#older'), false);
  await ctx.close();
  const none = await open('/home/#grownups');
  await none.p.waitForSelector('.place');
  assert.equal(await none.p.isVisible('#news'), false);
  assert.equal(await none.p.locator('#places.wide').count(), 1);
  await none.ctx.close();
});

test('the places: open ones are links, the rest say Coming soon, in each side’s order', async () => {
  const { p, ctx, errors } = await open('/home/#grownups');
  await p.waitForSelector('.place');
  const byId = Object.fromEntries(REPO.places.map((x) => [x.id, x]));
  assert.deepEqual(await p.locator('.place-name').allInnerTexts(), REPO.grownups.places.map((id) => byId[id].name));
  const opened = REPO.grownups.places.map((id) => byId[id]).filter((x) => x.href);
  assert.deepEqual(await p.locator('.place-link').evaluateAll((els) => els.map((a) => a.getAttribute('href'))), opened.map((x) => x.href));
  assert.equal(await p.locator('.place.soon .place-soon').count(), REPO.grownups.places.length - opened.length);
  assert.deepEqual(await p.locator('.place-extra').evaluateAll((els) => els.map((a) => a.getAttribute('href'))), ['/lesson/']);
  await p.click('#switch');
  assert.deepEqual(await p.locator('.place-name').allInnerTexts(), REPO.kids.places.map((id) => byId[id].name));
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('on a phone: nothing runs off the side, the staff wraps, and a tap adds a note', async () => {
  const { p, ctx, errors } = await open('/home/#kids', { width: 360, height: 740, touch: true });
  await p.waitForSelector('.tn');
  await p.tap('.chip:text-is("Hot Cross Buns")');
  assert.equal(await p.locator('.tn').count(), 17);
  const t = await ts(p);
  const tops = new Set(await p.locator('.tn').evaluateAll((els) => els.map((e) => e.style.top)));
  assert.ok(tops.size >= 2, 'two lines of music');
  assert.ok((await p.locator('#staff').boundingBox()).height > t * 9.4 * 1.5);
  for (const side of ['#kids', '#grownups']) {
    await p.goto(mock.base + '/home/' + side);
    await p.waitForSelector('.place');
    assert.equal(await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth), true, side);
  }
  const add = await p.locator('.tune-add').boundingBox();
  await p.touchscreen.tap(add.x + 8, add.y + add.height / 2);
  assert.equal(await p.locator('.tn').count(), 18);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('the studio: write a post and a tune, see the draft, publish what clean.js keeps', async () => {
  const { p, ctx, errors } = await open('/studio/home/', { home: null, width: 1100, height: 800 });
  let sent = null;
  await p.route('**/studio/api/live/home', async (r) => { sent = JSON.parse(r.request().postData()); await r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await p.waitForSelector('.tabs');
  await p.click('.tabs button:text-is("News")');
  await p.click('button:text-is("+ Post")');
  await p.fill('[aria-label="Title, post 1"]', 'Concert');
  await p.press('[aria-label="Title, post 1"]', 'Tab');
  await p.fill('[aria-label="Words, post 1"]', 'Wear red.');
  await p.press('[aria-label="Words, post 1"]', 'Tab');
  await p.fill('[aria-label="Video, post 1"]', 'https://vimeo.com/1');
  await p.press('[aria-label="Video, post 1"]', 'Tab');
  await p.waitForSelector('.post-edit.bad .why');
  assert.equal(await p.isDisabled('button.primary'), true);
  await p.fill('[aria-label="Video, post 1"]', `https://youtu.be/${YT}`);
  await p.press('[aria-label="Video, post 1"]', 'Tab');
  await p.selectOption('[aria-label="Shows on, post 1"]', 'kids');
  assert.equal(await p.locator('.post-edit.bad').count(), 0);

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
  await preview.goto(mock.base + '/home/?preview#kids');
  await preview.waitForSelector('.post');
  assert.deepEqual(await preview.locator('.post h3').allInnerTexts(), ['Concert']);
  assert.ok(await preview.locator('.chip:text-is("Mine")').count());
  await preview.close();

  await p.click('button.primary');
  await p.waitForSelector('.status:text-is("Published")');
  assert.deepEqual(sent.posts, [{ id: sent.posts[0].id, date: sent.posts[0].date, who: 'kids', title: 'Concert', text: 'Wear red.', video: `https://www.youtube.com/watch?v=${YT}` }]);
  assert.equal(sent.tunes.at(-1).name, 'Mine');
  assert.equal(sent.tunes.at(-1).notes.length, 2);
  assert.deepEqual(cleanHome(sent), sent);
  assert.deepEqual(errors, []);
  await ctx.close();
});
