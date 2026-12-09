/* Song Videos' locks: the planner cut down to what each grade has reached (videos/reached.js,
   in the Worker at /api/videos/progress), which videos a grade sees locked (videos/progress.js),
   and in Chromium the questions, the locked cards, Music Class and 🎲 skipping them, and the
   button that asks again. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

register('./cf-loader.mjs', import.meta.url);
const { reached, yearOf, songIcons } = await import('../videos/reached.js');
const { lockedFor, plannerKeys, normName, iconFor } = await import('../videos/progress.js');
const plans = await import('../class/plans.js');
const W = await import('../worker/index.js');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

/* A year plan the way the Class app keeps it: two slots, PK by week, K and 1 by rotation. */
const SLOTS = ['Song Fragments', 'Songtales'];
const PLAN = {
  year: '2026-27', grades: ['PK', 'K', '1'], slots: SLOTS, categories: SLOTS,
  catalog: {
    'Song Fragments': [{ name: 'Charlie Over the Ocean', max: { PK: 0, K: 2, 1: 0 } }, { name: 'Bee Bee', max: { PK: 3, K: 0, 1: 0 } },
      { name: 'Shelved Song', max: { PK: 0, K: 0, 1: 4 }, shelf: true }],
    Songtales: [{ name: 'Jenny Jenkins', max: { PK: 0, K: 0, 1: 3 } }, { name: 'I Had a Little Rooster', max: { PK: 0, K: 2, 1: 2 } },
      { name: 'Spring Story', max: { PK: 0, K: 0, 1: 1 } }]
  },
  plan: {
    PK: [{ no: 1, slots: ['Bee Bee', '???'] }, { no: 2, slots: ['Bee Bee', 'NULL'] }],
    K: [{ no: 1, slots: ['', 'I Had a Little Rooster'] }, { no: 2, slots: ['Charlie Over the Ocean', 'CONCERT'] }],
    1: [{ no: 1, slots: ['', 'Jenny Jenkins'] }, { no: 2, slots: ['', 'I Had a Little Rooster'] }, { no: 9, slots: ['', 'Spring Story'] }]
  },
  calendar: [{ date: '2026-12-01', code: 'A1' }, { date: '2026-12-02', code: 'B1' }, { date: '2026-12-03', code: '-' },
    { date: '2026-12-07', code: 'A2' }, { date: '2026-12-08', code: 'B2' }],
  pkWeeks: { '2026-11-30': 1, '2026-12-07': 2 }
};

test('the year a date is in starts in August', () => {
  assert.equal(yearOf('2026-12-07'), '2026-27');
  assert.equal(yearOf('2027-07-31'), '2026-27');
  assert.equal(yearOf('2027-08-01'), '2027-28');
});

test("the page's normName is the Class app's", () => {
  for (const s of ['I Had a Little Rooster!', '  Jenny  Jenkins ', 'Charlie’s “Ocean”', 'Do-Re-Mi (part 2)', '', null]) {
    assert.equal(normName(s), plans.normName(s), String(s));
  }
});

test('reached: only song names, class by class up to today, special slots left out', () => {
  const r = reached(PLAN, '2026-12-04');
  assert.deepEqual(Object.keys(r).sort(), ['done', 'grades', 'max', 'planned', 'year']);
  assert.deepEqual(r.done, { PK: ['song fragments|bee bee'], K: ['songtales|i had a little rooster'], 1: ['songtales|jenny jenkins'] });
  assert.deepEqual(r.planned.sort(), ['song fragments|bee bee', 'song fragments|charlie over the ocean', 'songtales|i had a little rooster',
    'songtales|jenny jenkins', 'songtales|spring story']);
  assert.deepEqual(r.max, { PK: ['song fragments|bee bee'], K: ['song fragments|charlie over the ocean', 'songtales|i had a little rooster'],
    1: ['song fragments|shelved song', 'songtales|jenny jenkins', 'songtales|i had a little rooster', 'songtales|spring story'] });
  assert.ok(!JSON.stringify(r).includes('???') && !JSON.stringify(r).includes('NULL') && !JSON.stringify(r).includes('Shelved'));
  // A week on, class 2 has started.
  assert.deepEqual(reached(PLAN, '2026-12-07').done.K.sort(), ['song fragments|charlie over the ocean', 'songtales|i had a little rooster']);
  // No calendar yet, or no plan: nothing to lock by.
  assert.deepEqual(reached({ ...PLAN, calendar: [] }, '2026-12-07'), { year: '2026-27' });
  assert.deepEqual(reached(null, '2026-12-07'), { year: '2026-27' });
});

test('a grade sees open what it, or a lower grade, has had this year, what a lower grade has on the plan, and songs not on it', () => {
  const r = reached(PLAN, '2026-12-04');
  const it = (title, song) => ({ title, song });
  const lock = (g, cat, item) => lockedFor(r, g, cat, item);
  // Rooster: K has had it; 1 has it later, but K's done counts for 1, not for PK.
  assert.equal(lock('K', 'Songtales', it('I Had a Little Rooster')), false);
  assert.equal(lock('1', 'Songtales', it('I Had a Little Rooster')), false);
  assert.equal(lock('PK', 'Songtales', it('I Had a Little Rooster')), true);
  // Jenny Jenkins: only 1 has had it.
  assert.equal(lock('1', 'Songtales', it('Jenny Jenkins')), false);
  assert.equal(lock('K', 'Songtales', it('Jenny Jenkins')), true);
  // Charlie: K's class 2 hasn't come yet, but a 1st grader had it in K last year (a Max in K).
  assert.equal(lock('K', 'Song Fragments', it('Charlie Over the Ocean')), true);
  assert.equal(lock('PK', 'Song Fragments', it('Charlie Over the Ocean')), true);
  assert.equal(lock('1', 'Song Fragments', it('Charlie Over the Ocean')), false);
  // Bee Bee: Pre-K's, so open for K and 1.
  assert.equal(lock('K', 'Song Fragments', it('Bee Bee')), false);
  // Planned only later in the year (Spring Story): locked for 1.
  assert.equal(lock('1', 'Songtales', it('Spring Story')), true);
  // Not on this year's plan (or only shelved): open for everyone.
  assert.equal(lock('PK', 'Songtales', it('Aiken Drum')), false);
  assert.equal(lock('PK', 'Song Fragments', it('Shelved Song')), false);
  // The planner's name, when the title says it another way; a song in another category by name.
  assert.equal(lock('1', 'Songtales', it('Jenny', 'Jenny Jenkins')), false);
  assert.equal(lock('K', 'Songtales', it('Jenny', 'Jenny Jenkins')), true);
  assert.deepEqual(plannerKeys(r, 'Beat Motions', it('Bee Bee!')), ['song fragments|bee bee']);
  // Not a student, no grade, or nothing from the planner: everything open.
  assert.equal(lockedFor(r, 'guest', 'Songtales', it('Jenny Jenkins')), false);
  assert.equal(lockedFor(r, '', 'Songtales', it('Jenny Jenkins')), false);
  assert.equal(lockedFor(null, 'K', 'Songtales', it('Jenny Jenkins')), false);
  assert.equal(lockedFor({ year: '2026-27' }, 'K', 'Songtales', it('Jenny Jenkins')), false);
});

/* Category decks as sync keeps them: a song slide names its song in a line of its own and
   carries its icon (song.icon, a picture hash). */
const H = (c) => c.repeat(32);
const slide = (line, icon) => ({ els: [{ t: 'sp', text: { paras: [{ runs: [{ t: line }] }] } }], song: icon ? { kind: 'song', name: line, icon } : undefined });
const DECKS = [
  { name: 'Songtales', deck: { slides: [slide('Songtales'), slide('Jenny Jenkins', H('a')), slide('Jenny Jenkins', H('b')),
    slide('I Had a Little Rooster', H('c')), slide('Unplanned Song', H('d'))] } },
  { name: 'Song Fragments', deck: { slides: [slide('Bee Bee', H('e')), slide('Charlie Over the Ocean')] } },
  { name: 'Old Deck', deck: { slides: [slide('Spring Story', H('f'))] } }
];

/* A song slide as Kyle's decks have it, before marks.js has run: the x/y counter top left and
   the 1-inch icon; the song's name on a line of its own. */
const rawSong = (line, icon) => ({ els: [
  { t: 'sp', x: 10, y: 10, w: 60, h: 30, text: { paras: [{ runs: [{ t: 'x/y' }] }] } },
  { t: 'pic', x: 20, y: 60, w: 96, h: 96, media: icon },
  { t: 'sp', x: 300, y: 40, w: 400, h: 60, text: { paras: [{ runs: [{ t: line }] }] } }] });

test("song icons: every catalog song's first icon in its category deck, planned or not", () => {
  assert.deepEqual(songIcons(PLAN, DECKS), { 'songtales|jenny jenkins': H('a'), 'songtales|i had a little rooster': H('c'), 'song fragments|bee bee': H('e') });
  // A synced record ({ name, deck: { slides } }), its slides never marked: found all the same,
  // and a song on no class this year (Shelved Song) gets its icon too.
  const record = { id: 'd1', name: 'Song Fragments', deck: { slides: [rawSong('Charlie Over the Ocean', H('1')), rawSong('Shelved Song', H('2'))] } };
  assert.deepEqual(songIcons(PLAN, [{ name: 'Song Fragments', deck: record }]),
    { 'song fragments|charlie over the ocean': H('1'), 'song fragments|shelved song': H('2') });
  assert.equal(record.deck.slides[0].song, undefined);   // the stored copy is left alone
  const r = { ...reached(PLAN, '2026-12-04'), icons: songIcons(PLAN, DECKS) };
  assert.equal(iconFor(r, 'Songtales', { title: 'Jenny', song: 'Jenny Jenkins' }), '/api/videos/icon/' + H('a'));
  assert.equal(iconFor(r, 'Songtales', { title: 'Spring Story' }), '');
  assert.equal(iconFor(r, 'Beat Motions', { title: 'Bee Bee' }), '/api/videos/icon/' + H('e'));
  assert.equal(iconFor({ icons: { 'song fragments|shelved song': H('2') } }, 'Song Fragments', { title: 'Shelved Song' }), '/api/videos/icon/' + H('2'));
  assert.equal(iconFor(reached(PLAN, '2026-12-04'), 'Songtales', { title: 'Jenny Jenkins' }), '');
});

function fakeBucket(entries) {
  const objects = new Map(entries);
  const wrap = (k, o) => ({ key: k, ...o, body: o.body, text: async () => o.body });
  return {
    objects, reads: 0,
    async get(k) { this.reads++; const o = objects.get(k); return o ? wrap(k, o) : null; },
    async put(k, body, opts = {}) { objects.set(k, { body: String(body), ...opts }); },
    async list({ prefix }) { return { objects: [...objects].filter(([k]) => k.startsWith(prefix)).map(([k, o]) => wrap(k, o)), truncated: false }; }
  };
}

test('the Worker: icons from the category decks, kept until a deck changes; only those icons are served', async () => {
  const deckEntries = DECKS.map((d, i) => ['decks/d' + i, { body: JSON.stringify({ id: 'd' + i, name: d.name, deck: d.deck }), customMetadata: { u: '1', n: d.name } }]);
  const bucket = fakeBucket([['plans/2026-27', { body: JSON.stringify(PLAN), customMetadata: { u: '1' } }], ...deckEntries,
    ['media/' + H('a'), { body: 'PNG-a', httpMetadata: { contentType: 'image/png' } }],
    ['media/' + H('d'), { body: 'PNG-d', httpMetadata: { contentType: 'image/png' } }],
    ['media/' + H('9'), { body: 'secret', httpMetadata: { contentType: 'image/png' } }]]);
  const env = { CLASS_FILES: bucket };
  const at = Date.parse('2026-12-04T15:00:00Z');
  const first = await W.videosProgress(env, at);
  assert.deepEqual(first.icons, songIcons(PLAN, DECKS));
  // Kept: the next answer reads no deck.
  bucket.reads = 0;
  assert.deepEqual((await W.videosProgress(env, at)).icons, first.icons);
  assert.equal(bucket.reads, 2);   // the plan and the kept icons
  // A deck changes: made again.
  const sf = JSON.parse(bucket.objects.get('decks/d1').body);
  sf.deck.slides[1] = slide('Charlie Over the Ocean', H('7'));
  bucket.objects.set('decks/d1', { body: JSON.stringify(sf), customMetadata: { u: '2', n: 'Song Fragments' } });
  assert.equal((await W.videosProgress(env, at)).icons['song fragments|charlie over the ocean'], H('7'));
  const go = (path) => W.default.fetch(new Request('https://mrwashburnmusic.com' + path), env, { waitUntil() {} });
  const ok = await go('/api/videos/icon/' + H('a'));
  assert.equal(ok.status, 200);
  assert.equal(await ok.text(), 'PNG-a');
  assert.equal(ok.headers.get('Content-Type'), 'image/png');
  for (const h of [H('d'), H('9')]) assert.equal((await go('/api/videos/icon/' + h)).status, 404, h);
});

test("the Worker reads this year's plan from the bucket and sends only what reached gives", async () => {
  const objects = new Map([['plans/2026-27', { body: JSON.stringify(PLAN), customMetadata: { u: '1' } }]]);
  const bucket = { async get(k) { const o = objects.get(k); return o ? { ...o, text: async () => o.body } : null; },
    async list() { return { objects: [], truncated: false }; }, async put() {} };
  const env = { CLASS_FILES: bucket };
  const at = Date.parse('2026-12-04T15:00:00Z');
  assert.deepEqual(await W.videosProgress(env, at), reached(PLAN, '2026-12-04'));
  // New York's day, not UTC's: 9pm on Dec 6 there is still before class 2.
  assert.deepEqual((await W.videosProgress(env, Date.parse('2026-12-07T02:00:00Z'))).done.K, ['songtales|i had a little rooster']);
  assert.deepEqual(await W.videosProgress(env, Date.parse('2027-09-01T15:00:00Z')), { year: '2027-28' });
  objects.set('plans/2026-27', { body: '', customMetadata: { gone: '1' } });
  assert.deepEqual(await W.videosProgress(env, at), { year: '2026-27' });
  assert.deepEqual(await W.videosProgress({}, at), { year: '2026-27' });
  objects.set('plans/2026-27', { body: JSON.stringify(PLAN), customMetadata: { u: '1' } });
  const res = await W.default.fetch(new Request('https://mrwashburnmusic.com/api/videos/progress'), env, { waitUntil() {} });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('Cache-Control'), /max-age/);
  assert.ok(Array.isArray((await res.json()).planned));
});

/* ---------- In Chromium ---------- */

const FIX = {
  categories: [
    { id: 'song-fragments', name: 'Song Fragments', icon: '🧩', color: '#EC7F1A', items: [
      { id: 'charlie', title: 'Charlie Over the Ocean', link: '/videos/clips/charlie.mp4' }] },
    { id: 'beat-motions', name: 'Beat Motions', icon: '👏', color: '#0E9384', items: [
      { id: 'aiken', title: 'Aiken Drum', link: '/videos/clips/aiken.mp4' }] },
    { id: 'songtales', name: 'Songtales', icon: '📖', color: '#5E9E2E', items: [
      { id: 'rooster', title: 'I Had a Little Rooster', link: '/videos/clips/rooster.mp4' },
      { id: 'jenny', title: 'Jenny', song: 'Jenny Jenkins', link: '/videos/clips/jenny.mp4' },
      { id: 'spring', title: 'Spring Story', link: '/videos/clips/spring.mp4' }] }
  ]
};
const PROGRESS = { ...reached(PLAN, '2026-12-04'), icons: songIcons(PLAN, DECKS) };

const ICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill="#d33"/></svg>';
let browser, mock;
const errors = [];
before(async () => {
  mock = await startMock({ headers: true });
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  await mock?.close();
});

async function fresh(init) {
  const p = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  p.on('pageerror', (e) => errors.push(e.message));
  if (init) await p.addInitScript(init);
  await p.route('**/api/live/videos.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(FIX) }));
  await p.route('**/api/videos/progress', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(PROGRESS) }));
  await p.route('**/api/videos/icon/*', (r) => r.fulfill({ contentType: 'image/svg+xml', body: ICON_SVG }));
  return p;
}
const openCards = (p) => p.locator('.card:not(.locked)').evaluateAll((l) => l.map((c) => c.dataset.id));
const lockedCards = (p) => p.locator('.card.locked').evaluateAll((l) => l.map((c) => c.dataset.id));

test('a kindergartner: asked once, then K and Pre-K songs had this year are open, the rest locked', async () => {
  const p = await fresh(() => localStorage.setItem('mwm-home-who', 'kids'));
  await p.goto(mock.base + '/videos/');
  await p.waitForSelector('.ask');
  assert.equal(await p.locator('.ask h2').innerText(), 'Are you a student of Mr. Washburn?');
  await p.click('.ask-btn.yes');
  assert.equal(await p.locator('.ask h2').innerText(), 'What grade are you in?');
  assert.deepEqual(await p.locator('.ask-btn').allInnerTexts(), ['Pre-K', 'K', '1st']);
  await p.click('.ask-btn[data-grade="K"]');
  await p.waitForFunction(() => !document.querySelector('.ask'));
  assert.equal(await p.locator('#who').innerText(), 'K');
  assert.equal(await p.evaluate(() => localStorage.getItem('videos.who')), 'K');
  // Song Fragments has only Charlie, not reached yet: its tile is shut, and Music Class skips it.
  assert.equal(await p.locator('.tile.shut .tile-name').innerText(), 'Song Fragments');
  assert.equal(await p.locator('.class-btn .head').count(), 2);
  await p.click('.tile >> text=Songtales');
  await p.waitForSelector('.card');
  assert.deepEqual(await openCards(p), ['rooster']);
  assert.deepEqual(await lockedCards(p), ['jenny', 'spring']);
  // Each song's icon from class, right of the title under the picture, locked or not; none for a song without one.
  const box = (sel) => p.locator(sel).boundingBox();
  const [name, icon, pic] = [await box('.card[data-id="rooster"] .card-name'), await box('.card[data-id="rooster"] .song-icon'), await box('.card[data-id="rooster"] .pic')];
  assert.ok(icon.x > name.x + name.width - 1 && icon.y >= pic.y + pic.height, 'right of the title, under the picture');
  assert.equal(await p.locator('.card[data-id="rooster"] .song-icon').evaluate((e) => getComputedStyle(e).backgroundColor), 'rgba(0, 0, 0, 0)');
  assert.equal(await p.locator('.card[data-id="rooster"] .song-icon').getAttribute('src'), '/api/videos/icon/' + H('c'));
  assert.equal(await p.locator('.card[data-id="jenny"] .song-icon').getAttribute('src'), '/api/videos/icon/' + H('a'));
  assert.equal(await p.locator('.card[data-id="spring"] .song-icon').count(), 0);
  // A locked card wiggles and plays nothing; a link straight to it doesn't play it either.
  await p.click('.card[data-id="jenny"]', { force: true });
  await p.waitForSelector('.card.nope[data-id="jenny"]');
  assert.equal(await p.isVisible('#watch'), false);
  await p.goto(mock.base + '/videos/#/c/songtales/jenny');
  await p.waitForSelector('.card');
  assert.equal(await p.isVisible('#watch'), false);
  // One open card: no 🎲.
  assert.equal(await p.locator('.banner .dice').count(), 0);
  // Remembered on the device: no questions next time.
  await p.reload();
  await p.waitForSelector('.card');
  assert.equal(await p.locator('.ask').count(), 0);
  await p.close();
  assert.deepEqual(errors.splice(0), []);
});

test('a 1st grader gets what K has had too; the button asks again, and "no" opens everything', async () => {
  const p = await fresh(() => localStorage.setItem('mwm-home-who', 'kids'));
  await p.goto(mock.base + '/videos/#/c/songtales');
  await p.click('.ask-btn.yes');
  await p.click('.ask-btn[data-grade="1"]');
  await p.waitForFunction(() => !document.querySelector('.ask'));
  assert.deepEqual(await openCards(p), ['rooster', 'jenny']);
  assert.deepEqual(await lockedCards(p), ['spring']);
  // 🎲 only lands on open ones.
  for (let i = 0; i < 3; i++) {
    await p.click('.banner .dice');
    await p.waitForSelector('#watch:not([hidden])', { timeout: 8000 });
    assert.match(await p.evaluate(() => location.hash), /\/(rooster|jenny)$/);
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => document.getElementById('watch').hidden);
  }
  // Music Class: Songtales' step locks Spring Story too.
  await p.goto(mock.base + '/videos/');
  await p.click('.class-btn');
  await p.waitForSelector('.step');
  assert.deepEqual(await p.locator('.staff .head').count(), 3);   // Charlie: 1st graders had it in K
  // Asked again from the top: back from the grade question, then "no".
  await p.click('#who');
  await p.click('.ask-btn.yes');
  await p.click('.ask-back');
  await p.click('.ask-btn.no');
  await p.waitForFunction(() => !document.querySelector('.ask'));
  assert.equal(await p.evaluate(() => localStorage.getItem('videos.who')), 'guest');
  await p.goto(mock.base + '/videos/#/c/songtales');
  await p.waitForSelector('.card');
  assert.deepEqual(await lockedCards(p), []);
  assert.equal(await p.locator('#who .who-grade').count(), 0);
  await p.close();
  assert.deepEqual(errors.splice(0), []);
});

test('from the grown-ups side, nothing is asked and nothing locked; without the planner, nothing locked', async () => {
  const p = await fresh(() => localStorage.setItem('mwm-home-who', 'grownups'));
  await p.goto(mock.base + '/videos/#/c/songtales');
  await p.waitForSelector('.card');
  assert.equal(await p.locator('.ask').count(), 0);
  assert.deepEqual(await lockedCards(p), []);
  await p.close();
  const q = await fresh(() => localStorage.setItem('videos.who', 'PK'));
  await q.route('**/api/videos/progress', (r) => r.fulfill({ status: 502, contentType: 'application/json', body: '{}' }));
  await q.goto(mock.base + '/videos/#/c/songtales');
  await q.waitForSelector('.card');
  assert.deepEqual(await lockedCards(q), []);
  assert.equal(await q.locator('#who').innerText(), 'Pre-K');
  await q.close();
  assert.deepEqual(errors.filter((e) => !/502/.test(e)), []);
  errors.splice(0);
});

test('on a phone, the questions fit', async () => {
  const p = await browser.newPage({ viewport: { width: 360, height: 740 } });
  await p.route('**/api/live/videos.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(FIX) }));
  await p.goto(mock.base + '/videos/');
  await p.waitForSelector('.ask');
  await p.click('.ask-btn.yes');
  assert.equal(await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth), true);
  const box = await p.locator('.ask-box').boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= 360);
  await p.screenshot({ path: '/tmp/ask-phone.png' });
  await p.close();
});

test('the studio: Hide takes a video off the page, Always unlocked keeps it open for every grade', async () => {
  const { cleanVideos } = await import('../videos/links.js');
  const one = (it) => cleanVideos({ categories: [{ id: 'a', name: 'A', items: [{ id: 'v1', title: 'X', link: '/videos/echo/', ...it }] }] }).categories[0].items[0];
  assert.equal(one({ hidden: true, open: true }).hidden, true);
  assert.equal(one({ hidden: true, open: true }).open, true);
  assert.equal('hidden' in one({ hidden: 'yes', open: 1 }), false);
  assert.equal('open' in one({ hidden: 'yes', open: 1 }), false);

  const data = structuredClone(FIX);
  data.categories[2].items[1].open = true;      // Jenny: open whatever the planner says
  data.categories[2].items[2].hidden = true;    // Spring Story: off the page
  const p = await fresh(() => localStorage.setItem('videos.who', 'K'));
  await p.route('**/api/live/videos.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(data) }));
  await p.goto(mock.base + '/videos/#/c/songtales');
  await p.waitForSelector('.card');
  assert.deepEqual(await openCards(p), ['rooster', 'jenny']);
  assert.deepEqual(await lockedCards(p), []);
  await p.close();

  // In the editor: the two switches, and Rainbow colours, go out with Publish.
  const s = await browser.newPage({ viewport: { width: 1300, height: 800 } });
  s.on('pageerror', (e) => errors.push(e.message));
  let sent = null;
  await s.route('**/api/live/videos.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(FIX) }));
  await s.route('**/videos/videos.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(FIX) }));   // nothing new in the repo
  await s.route('**/api/videos/progress', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(PROGRESS) }));
  await s.route('**/studio/api/live/videos', async (r) => { sent = JSON.parse(r.request().postData()); await r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await s.goto(mock.base + '/studio/videos/');
  await s.click('.cats button >> text=Songtales');
  await s.check('[aria-label="Hide Spring Story"]');
  await s.check('[aria-label="Always unlocked, Jenny"]');
  assert.equal(await s.locator('tr.off').count(), 1);
  await s.click('.cats button >> text=Categories');
  await s.click('button >> text=Rainbow colours');
  await s.click('button.primary');
  await s.waitForFunction(() => document.querySelector('.status')?.textContent === 'Published');
  const items = sent.categories[2].items;
  assert.deepEqual(items.map((x) => [x.id, !!x.hidden, !!x.open]), [['rooster', false, false], ['jenny', false, true], ['spring', true, false]]);
  assert.deepEqual(sent.categories.map((c) => c.color), ['#7D8783', '#DC3B30', '#EC7F1A']);
  await s.close();
  assert.deepEqual(errors.splice(0), []);
});
