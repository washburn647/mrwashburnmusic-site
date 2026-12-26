/* The courses (courses/, studio/courses/): what a course may hold (clean.js), what comes next,
   what moving tiles does (edit.js), the Worker's publishing, and in Chromium the page (the map,
   a lesson's steps, stars) and the studio (dragging, joining, adding, steps, Undo, Publish). */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { register, createRequire } from 'node:module';
import { startMock, fixed } from './mock-server.mjs';
import { newTune } from '../notation/tune.js';
import { pack } from '../notation/link.js';
import { fill, sing } from './notation-page.mjs';

register('./cf-loader.mjs', import.meta.url);
const W = await import('../worker/index.js');
const C = await import('../courses/clean.js');
const E = await import('../studio/courses/edit.js');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const FIXTURE = fixed('courses/courses.json');
const copy = (o) => JSON.parse(JSON.stringify(o));
const tiles = (...list) => list.map(([id, x, y, w, ...next]) => ({ id, title: id, kind: 'lesson', x, y, w, next, steps: [] }));
const at = (list) => Object.fromEntries(list.map((t) => [t.id, [t.x, t.y, t.w].join()]));
const leads = (list) => Object.fromEntries(list.map((t) => [t.id, t.next.join()]));

/* ---------- The rules ---------- */

test('a course is checked, and only what the page reads is kept', () => {
  assert.deepEqual(C.cleanCourses(FIXTURE), FIXTURE);
  for (const bad of [null, {}, { courses: 1 }]) assert.equal(typeof C.cleanCourses(bad), 'string');
  const one = (patch) => C.cleanCourses({ courses: [{ id: 'g', name: 'G', branches: [], tiles: [{ id: 'a', title: 'A', x: 0, y: 0, w: 2, ...patch }] }] });
  assert.match(one({ title: ' ' }), /no name/);
  for (const p of [{ x: -1 }, { x: 15 }, { w: 1 }, { y: 0.5 }]) assert.match(one(p), /off the map/);
  const got = one({ kind: 'odd', next: ['a', 'zz'], branch: 'zz', extra: 1, steps: [{ type: 'video', extra: 1 }] }).courses[0].tiles[0];
  assert.deepEqual(got, { id: 'a', title: 'A', kind: 'lesson', x: 0, y: 0, w: 2, next: [], steps: [{ type: 'video' }] });
});

test('a step says what it still needs', () => {
  const ok = [{ type: 'video' }, { type: 'video', link: 'https://youtu.be/abcdefghijk' }, { type: 'words', text: 'Hi' }, { type: 'neck', shape: 'x32010' },
    { type: 'mic', check: 'tune' }, { type: 'mic', check: 'notes', notes: 'E2 A2' }, { type: 'page', link: '/museum/' },
    { type: 'question', text: 'Q', answers: [{ text: 'a', right: true }, { play: 'C3+E3+G3' }] }];
  for (const s of ok) assert.equal(C.stepProblem(s), '', JSON.stringify(s));
  const bad = [{ type: 'odd' }, { type: 'video', link: 'https://example.com/x' }, { type: 'video', link: '/museum/' }, { type: 'words' }, { type: 'neck', shape: 'xxxxxx' }, { type: 'neck', shape: 'x3201' },
    { type: 'mic', check: 'notes', notes: '' }, { type: 'mic', check: 'notes', notes: 'H2' }, { type: 'mic', check: 'chord' }, { type: 'page', link: '/studio/' }, { type: 'page', link: 'https://example.com/' },
    { type: 'question', text: 'Q', answers: [{ text: 'a' }, { text: 'b' }] }, { type: 'question', text: 'Q', answers: [{ text: 'a', right: true }] }];
  for (const s of bad) assert.notEqual(C.stepProblem(s), '', JSON.stringify(s));
});

test('a music step keeps a tune, which one it was, and what to play along on', async () => {
  const text = await pack(newTune({ title: 'T' })), step = (s) => C.cleanCourses({ courses: [{ id: 'g', name: 'G', branches: [], tiles: [{ id: 'a', title: 'A', x: 0, y: 0, w: 2, steps: [{ type: 'music', ...s }] }] }] });
  const kept = (s) => step(s).courses[0].tiles[0].steps[0];
  assert.deepEqual(kept({ title: 'T', text: 'Slowly', tune: text, from: 'r1.12', on: 'own', wait: true, extra: 1 }), { type: 'music', title: 'T', text: 'Slowly', tune: text, from: 'r1.12', on: 'own', wait: true });
  assert.deepEqual([kept({ tune: text, song: true }), kept({ tune: text, song: 'yes' })], [{ type: 'music', tune: text, song: true }, { type: 'music', tune: text }]);
  assert.deepEqual([kept({ tune: text, chart: true }), kept({ tune: text, song: true, chart: true })], [{ type: 'music', tune: text, chart: true }, { type: 'music', tune: text, song: true }], 'one or the other');
  assert.deepEqual(kept({ tune: text, from: '../x', on: 'kazoo', wait: true }), { type: 'music', tune: text }, 'nothing to wait on');
  for (const tune of [undefined, '', 'https://example.com', `${text}<b>`]) assert.match(step({ tune }), /Pick a tune/);
});

test('notes and what comes next', () => {
  assert.deepEqual(C.readNotes('E2 C3+E3+G3 F#4 Bb3'), [[40], [48, 52, 55], [66], [58]]);
  assert.deepEqual(C.readNotes(''), []);
  assert.equal(C.readNotes('E'), null);
  const list = FIXTURE.courses[0].tiles;
  const next = (...done) => C.upNext(list, new Set(done)).map((t) => t.id);
  assert.deepEqual(next(), ['welcome']);
  const trunk = ['welcome', 'meet-your-guitar', 'tune-up', 'pluck-the-strings', 'first-strum', 'first-song'];
  assert.deepEqual(next(...trunk), ['one-finger-chords', 'down-on-the-beat', 'reading-tab'], 'through the branch names');
  assert.deepEqual(C.before(list, 'skip-to-my-lou').map((t) => t.id), ['changing-chords', 'down-and-up']);
});

/* ---------- Moving tiles ---------- */

test('moving: neighbours trade places, lines and all; onto another tile makes room; no gaps are left', () => {
  let l = tiles(['a', 0, 0, 2, 'b'], ['b', 0, 1, 2, 'c'], ['c', 0, 2, 2]);
  E.place(l, l[0], 0, 1);
  assert.deepEqual(at(l), { a: '0,1,2', b: '0,0,2', c: '0,2,2' });
  assert.deepEqual(leads(l), { a: 'c', b: 'a', c: '' });

  l = tiles(['a', 0, 0, 2, 'b'], ['b', 0, 1, 2], ['c', 2, 1, 2]);
  E.place(l, l[2], 0, 0);
  assert.deepEqual(at(l), { a: '0,1,2', b: '0,2,2', c: '0,0,2' });
  E.place(l, l[1], 5, 2, 40);
  assert.deepEqual(at(l).b, '0,2,16', 'kept on the map');
});

test('adding goes in between, removing joins up what is left, a branch goes beside the others', () => {
  const l = tiles(['a', 0, 0, 2, 'b'], ['b', 0, 1, 2]);
  const n = { id: 'n', title: 'n', x: 0, y: 0, w: 2, next: [] };
  E.add(l, n, l[0]);
  assert.deepEqual([at(l), leads(l)], [{ a: '0,0,2', b: '0,2,2', n: '0,1,2' }, { a: 'n', b: '', n: 'b' }]);
  E.remove(l, n);
  assert.deepEqual([at(l), leads(l)], [{ a: '0,0,2', b: '0,1,2' }, { a: 'b', b: '' }]);

  const c = copy(FIXTURE.courses[0]);
  E.addBranch(c, { id: 'theory', name: 'Theory', color: '#123456' }, { id: 't', title: 'Theory' });
  const t = c.tiles.find((x) => x.id === 't');
  assert.deepEqual([t.x, t.y, t.w], [6, 6, 2]);
  assert.ok(c.tiles.find((x) => x.id === 'first-song').next.includes('t'));
  assert.equal(typeof C.cleanCourses({ courses: [c] }), 'object');
});

/* ---------- The Worker ---------- */

test('only Kyle publishes, what he publishes is checked, and everyone reads it', async () => {
  const kept = new Map();
  const live = { text: async (n) => new Response(kept.get(n) || '{}', { status: kept.has(n) ? 200 : 404 }) };
  const env = { LIVE: { idFromName: () => 'x', get: () => live }, ACCESS_TEAM: 't', ACCESS_AUD: 'a' };
  const ask = (path, init) => W.default.fetch(new Request('https://mrwashburnmusic.com' + path, init), env, { waitUntil() {} });
  assert.equal((await ask('/api/live/courses.json')).status, 404);
  assert.equal((await ask('/studio/api/live/courses', { method: 'PUT', body: JSON.stringify(FIXTURE) })).status, 401);
  kept.set('courses', JSON.stringify(FIXTURE));
  assert.deepEqual(await (await ask('/api/live/courses.json')).json(), FIXTURE);
  assert.deepEqual(C.coursePics({ courses: [{ tiles: [{ steps: [{ pic: '/api/live/pic/0123456789abcdef.jpg' }, { pic: '/a.jpg' }] }] }] }), ['0123456789abcdef']);
  assert.deepEqual(W.feedbackPage('/courses/'), { path: '/courses/', part: 'courses' });
});

/* ---------- In the browser ---------- */

let mock, browser;
before(async () => { mock = await startMock({ headers: true }); browser = await chromium.launch(); });
after(async () => { await browser?.close(); await mock?.close(); });

async function openPage(path, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, ...opts });
  const p = await ctx.newPage();
  p.setDefaultTimeout(6000);
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && /Content Security Policy/.test(m.text())) p.errors.push(m.text()); });
  await p.goto(mock.base + path);
  return p;
}
const draftOf = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('studio-courses-draft') || 'null'));
const inDraft = async (p, id) => (await draftOf(p)).courses[0].tiles.find((t) => t.id === id);

test('the page: the map, a lesson step by step, its star, and what comes next', async () => {
  const p = await openPage('/courses/');
  await p.waitForSelector('.tile');
  assert.equal(await p.locator('.tile').count(), 27);
  assert.equal(await p.locator('.map-lines > path').count(), FIXTURE.courses[0].tiles.reduce((n, t) => n + t.next.length, 0));
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'fits a phone');
  assert.deepEqual(await p.locator('.tile.next').evaluateAll((l) => l.map((e) => e.dataset.id)), ['welcome']);
  assert.equal(await p.locator('.tile.soon[href], .tile.label[href]').count(), 0);

  await p.click('[data-id="welcome"]');
  await p.click('.foot .go');
  await p.waitForSelector('.tile.done');
  assert.deepEqual(await p.locator('.tile.next').evaluateAll((l) => l.map((e) => e.dataset.id)), ['meet-your-guitar']);

  // Not locked: any lesson opens, and says what it comes after.
  await p.click('[data-id="first-strum"]');
  assert.match(await p.locator('.first').innerText(), /Pluck the strings/);
  await p.click('.foot .go');
  await p.click('[aria-label="B string, fret 2"]');
  await p.click('.check');
  assert.match(await p.locator('.result').innerText(), /Not yet/);
  await p.click('[aria-label="B string, fret 1"]');
  await p.click('.check');
  assert.match(await p.locator('.result').innerText(), /That’s it/);
  await p.goBack();
  await p.waitForSelector('.tile.done');

  await p.click('[data-id="tune-up"]');
  await p.click('.foot .go');
  await p.click('.answer >> text=G');
  assert.equal(await p.locator('.answer.wrong').count(), 1);
  await p.click('.answer >> text=Low E');
  assert.match(await p.locator('.result').innerText(), /That’s it/);
  assert.deepEqual(p.errors, []);
  await p.context().close();
});

async function dragTo(p, sel, dx, dy) {
  const b = await p.locator(sel).boundingBox();
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await p.mouse.down();
  await p.mouse.move(b.x + b.width / 2 + dx / 2, b.y + b.height / 2 + dy / 2);
  await p.mouse.move(b.x + b.width / 2 + dx, b.y + b.height / 2 + dy);
  await p.mouse.up();
}

test('the studio: rename, drag, widen, join, add, delete, Undo', async () => {
  const p = await openPage('/studio/courses/', { viewport: { width: 1280, height: 1400 } });
  await p.waitForSelector('.tile');
  assert.equal(await p.locator('button:text("Publish to site")').isDisabled(), true);
  const half = () => p.evaluate(() => { const m = document.querySelector('.map-in'); return m.clientWidth / getComputedStyle(m).getPropertyValue('--cols'); });

  await p.click('[data-id="g-scale"]');
  await p.fill('.panel [aria-label="Name"]', 'My scale');
  assert.equal(await p.locator('[data-id="g-scale"] .words').innerText(), 'My scale');
  await p.click('button:text("Undo")');
  assert.equal(await p.locator('[data-id="g-scale"] .words').innerText(), 'G scale', 'typing is undone in one go');

  await dragTo(p, '[data-id="reading-tab"]', (await half()) * 2, 0);
  assert.equal((await inDraft(p, 'reading-tab')).x, 6);
  await dragTo(p, '[data-id="tune-up"]', 0, 84);
  assert.equal((await inDraft(p, 'tune-up')).y, 3);
  assert.deepEqual((await inDraft(p, 'meet-your-guitar')).next, ['pluck-the-strings']);
  await dragTo(p, '[data-id="hot-cross-buns"]', 0, 0);
  await dragTo(p, '.grip', (await half()) * 2, 0);
  assert.equal((await inDraft(p, 'hot-cross-buns')).w, 4);

  await p.click('[data-id="g-scale"]');
  await p.click('button:text("Connect")');
  await p.click('[data-id="em-and-am"]');
  assert.deepEqual((await inDraft(p, 'g-scale')).next, ['playing-by-ear', 'em-and-am']);
  await p.click('button:text("Done")');
  const from = await p.locator('.plug').boundingBox(), to = await p.locator('[data-id="em-and-am"]').boundingBox();
  await p.mouse.move(from.x + 20, from.y + 10);
  await p.mouse.down();
  await p.mouse.move(from.x - 30, from.y + 20);
  await p.mouse.move(to.x + 20, to.y + 20);
  await p.mouse.up();
  assert.deepEqual((await inDraft(p, 'g-scale')).next, ['playing-by-ear'], 'dragged onto one it leads to: parted');

  await p.click('button:text("+ Lesson")');
  await p.keyboard.type('Bends');
  const made = (await draftOf(p)).courses[0].tiles.find((t) => t.title === 'Bends');
  assert.deepEqual(made.next, ['playing-by-ear']);
  assert.equal(made.branch, 'melody');
  await p.click('.panel button:text-is("Delete")');
  await p.click('button:text("Delete it?")');
  assert.deepEqual((await inDraft(p, 'g-scale')).next, ['playing-by-ear']);

  await p.click('button:text("+ Branch")');
  await p.keyboard.type('Theory');
  assert.equal((await draftOf(p)).courses[0].branches.length, 5);
  assert.deepEqual(p.errors, []);
  await p.context().close();
});

test('a tune in a lesson: it’s there to play along with, waits, and is gone once they go on', async () => {
  const tune = Object.assign(newTune({ title: 'Buns', key: 0, measures: 2 }), { tab: { is: 'guitar', tuning: 'standard', capo: 0 } });
  fill(tune, 'E4:48 D4:48 C4:96');
  const music = { type: 'music', title: 'Hot Cross Buns', text: 'On the thin strings', tune: await pack(tune), on: 'own', wait: true };
  const draft = { courses: [{ id: 'guitar', name: 'Guitar', icon: '', branches: [], tiles: [{ id: 'buns', title: 'Buns', kind: 'song', x: 0, y: 0, w: 2, next: [], steps: [music, { ...music, tune: `${music.tune.slice(0, -1)}_` }, { type: 'words', text: 'Well done' }] }] }] };
  const p = await openPage('/courses/');
  await p.evaluate((d) => localStorage.setItem('studio-courses-draft', JSON.stringify(d)), draft);
  await p.goto(mock.base + '/courses/?preview#/guitar/buns');
  await p.waitForSelector('.ns[data-drawn] .ns-now:not([hidden])');
  assert.deepEqual([await p.locator('.step h2').innerText(), await p.locator('.ask').innerText()], ['Hot Cross Buns', 'On the thin strings']);
  assert.equal(await p.locator('.ns h1, .ns button:text-is("Edit a copy")').count(), 0);
  assert.equal(await p.getAttribute('button:text-is("Wait for me")', 'aria-pressed'), 'true');
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'fits a phone');
  const next = () => p.getAttribute('.ns-neck .next', 'aria-label'), play = (at) => p.dispatchEvent(`.ns-neck [aria-label="${at}"]`, 'pointerdown', { pointerId: 1, button: 0 });
  assert.equal(await next(), 'String 4, fret 2');
  await play('String 4, fret 3');
  assert.equal(await next(), 'String 4, fret 2', 'not that one');
  await play('String 4, fret 2');
  assert.equal(await next(), 'String 4, open');
  // The next one's tune lost some of its text on the way.
  await p.click('.foot .go');
  assert.equal(await p.locator('.ns').count(), 0);
  await p.waitForSelector('.tune .result:has-text("couldn’t be loaded")');
  await p.click('.foot button:text-is("Back")');
  await p.waitForSelector('.ns[data-drawn]');
  await p.click('.ns-play');
  await p.waitForSelector('.ns-play:text-is("Stop")');
  await p.goBack();
  await p.waitForSelector('.step', { state: 'detached' });
  // One to sing opens on its words, and the music's a press away.
  sing(tune, { m: 0, i: 0 }, 0, 'Roll-ing on');
  await p.evaluate(([d, text]) => { Object.assign(d.courses[0].tiles[0], { steps: [{ type: 'music', title: 'Sing it', tune: text, song: true }] }); localStorage.setItem('studio-courses-draft', JSON.stringify(d)); }, [draft, await pack(tune)]);
  await p.goto(mock.base + '/courses/?preview#/guitar/buns');
  await p.reload();
  await p.waitForSelector('.ns[data-drawn] .ns-words:not([hidden])');
  assert.deepEqual([(await p.locator('.ns-words').innerText()).replace(/\s+/g, ' '), await p.getAttribute('.ns-tools button:text-is("Words")', 'aria-pressed')], ['Rolling on', 'true']);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'fits a phone');
  await p.click('.ns-tools button:text-is("Words")');
  await p.waitForSelector('.ns-paper:not([hidden]) .vf-stavenote');
  // And one to strum, on its chart.
  tune.measures.forEach((M, m) => { M.chords = [{ t: 0, name: ['G', 'C'][m % 2] }]; });
  await p.evaluate(([d, text]) => { Object.assign(d.courses[0].tiles[0], { steps: [{ type: 'music', title: 'Strum it', tune: text, chart: true }] }); localStorage.setItem('studio-courses-draft', JSON.stringify(d)); }, [draft, await pack(tune)]);
  await p.reload();
  await p.waitForSelector('.ns[data-drawn] .ns-chart:not([hidden])');
  assert.deepEqual([await p.locator('.ns-chart').innerText(), await p.getAttribute('.ns-tools button:text-is("Chart")', 'aria-pressed')], ['C major, 4/4\nG\nC', 'true']);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'fits a phone');
  assert.deepEqual(p.errors, []);
  await p.context().close();
});

test('the studio: steps, a problem stops Publish, and Publish sends what was made', async () => {
  const p = await openPage('/studio/courses/', { viewport: { width: 1280, height: 1000 } });
  let sent = null;
  await p.route('**/studio/api/live/courses', (r) => { sent = JSON.parse(r.request().postData()); return r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await p.waitForSelector('.tile');
  await p.click('[data-id="welcome"]');
  await p.fill('[aria-label="Video link"]', 'https://example.com/a');
  assert.equal(await p.locator('button:text("Publish to site")').isDisabled(), true);
  assert.equal(await p.locator('[data-id="welcome"].bad').count(), 1);
  await p.fill('[aria-label="Video link"]', 'https://youtu.be/abcdefghijk');
  await p.click('button:text("Find it on the neck")');
  await p.fill('[aria-label="What to find"]', 'Find it');
  await p.click('.panel [aria-label="A string, fret 3"]');
  await p.click('.panel [aria-label="Move step 2 earlier"]');
  await p.click('button:text("Publish to site")');
  await p.waitForSelector('.status:text("Published")');
  assert.deepEqual(sent.courses[0].tiles[0].steps, [{ type: 'neck', text: 'Find it', shape: 'x3xxxx' }, { type: 'video', link: 'https://www.youtube.com/watch?v=abcdefghijk' }]);
  assert.equal(await draftOf(p), null);

  // A draft shows on the page with ?preview, and only there.
  await p.fill('.panel [aria-label="Name"]', 'Hello');
  const q = await p.context().newPage();
  await q.goto(mock.base + '/courses/?preview');
  assert.equal(await q.locator('[data-id="welcome"] .words').innerText(), 'Hello');
  await q.goto(mock.base + '/courses/');
  assert.equal(await q.locator('[data-id="welcome"] .words').innerText(), 'Welcome');
  assert.deepEqual(p.errors, []);
  await p.context().close();
});

test('the studio on a phone: a tap opens a tile, then a finger drags it', async () => {
  const p = await openPage('/studio/courses/', { hasTouch: true, isMobile: true });
  await p.waitForSelector('.tile');
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'fits');
  await p.tap('[data-id="welcome"]');
  await p.waitForSelector('[data-id="welcome"].open');
  const cdp = await p.context().newCDPSession(p);
  const b = await p.locator('[data-id="welcome"]').boundingBox();
  const x = b.x + 30, y = b.y + 20;
  const touch = (type, dy) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: y + dy }] });
  await touch('touchStart', 0);
  await touch('touchMove', 40);
  await touch('touchMove', 84);
  await touch('touchEnd', 84);
  assert.equal((await inDraft(p, 'welcome')).y, 1);
  assert.deepEqual(p.errors, []);
  await p.context().close();
});
