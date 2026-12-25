/* Page feedback: the Worker's side (feedbackPost, feedbackStudio and Live's fb* methods, in
   Node), which pages carry the button, and in Chromium with the site's headers the button
   sending, the studio's inbox and the hub's bubbles. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register, createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

register('./cf-loader.mjs', import.meta.url);
const W = await import('../worker/index.js');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = new URL('../', import.meta.url);

function memStorage() {
  const m = new Map();
  const clone = (v) => (v === undefined ? undefined : structuredClone(v));
  return {
    m,
    async get(k) {
      if (Array.isArray(k)) return new Map(k.filter((x) => m.has(x)).map((x) => [x, clone(m.get(x))]));
      return clone(m.get(k));
    },
    async put(k, v) {
      if (typeof k === 'object') { for (const [a, b] of Object.entries(k)) m.set(a, clone(b)); return; }
      m.set(k, clone(v));
    },
    async delete(k) { for (const x of [].concat(k)) m.delete(x); },
    async list({ prefix = '', limit } = {}) {
      const keys = [...m.keys()].filter((k) => k.startsWith(prefix)).sort();
      return new Map(keys.slice(0, limit || keys.length).map((k) => [k, clone(m.get(k))]));
    }
  };
}

function makeEnv() {
  const storage = memStorage();
  const live = new W.Live({ storage }, {});
  const names = [];
  return { storage, live, names, env: { LIVE: { idFromName: (n) => { names.push(n); return n; }, get: () => live },
    ACCESS_TEAM: 'example.cloudflareaccess.com', ACCESS_AUD: 'aud' } };
}

const send = (env, body, { ip = '203.0.113.7', origin = 'https://mrwashburnmusic.com' } = {}) => W.default.fetch(
  new Request('https://mrwashburnmusic.com/api/feedback', { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip, ...(origin ? { Origin: origin } : {}) },
    body: JSON.stringify(body) }), env, {});

test('a message is kept with its page and site part, and never the sender’s IP', async () => {
  const { env, storage, names } = makeEnv();
  let r = await send(env, { page: '/videos/charlie/?code=1#x', message: '  Love the fish!  ', name: 'Ava <3' });
  assert.deepEqual(await r.json(), { ok: true });
  assert.ok(names.every((n) => n === 'feedback'));
  const { items, blocked } = await env.LIVE.get().fbAll();
  assert.equal(blocked, 0);
  assert.equal(items.length, 1);
  const f = items[0];
  assert.deepEqual({ path: f.path, part: f.part, message: f.message, name: f.name, read: f.read },
    { path: '/videos/charlie/', part: 'song-videos', message: 'Love the fish!', name: 'Ava  3', read: false });
  assert.equal(f.who, undefined);
  // Nowhere in storage is the IP itself.
  assert.doesNotMatch(JSON.stringify([...storage.m]), /203\.0\.113\.7/);

  for (const [page, part] of [['/', 'homepage'], ['/home/', 'homepage'], ['/museum/', 'museum'], ['/radio/kids/', 'radio'],
    ['/musician-maker/', 'musician-maker'], ['/songburner/gate/', 'songburner'], ['/elsewhere/', 'other']]) {
    assert.equal(W.feedbackPage(page).part, part, page);
  }
  assert.equal(W.feedbackPage('/a b/'), null);
});

test('empty, oversized, robot and cross-site messages are turned away', async () => {
  const { env, live } = makeEnv();
  assert.equal((await send(env, { page: '/museum/', message: '   ' })).status, 400);
  assert.equal((await send(env, { page: 'javascript:alert(1)', message: 'hi' })).status, 400);
  assert.equal((await send(env, { page: '/museum/', message: 'x'.repeat(9000) })).status, 413);
  assert.equal((await send(env, { page: '/museum/', message: 'hi' }, { origin: 'https://evil.example' })).status, 403);
  assert.deepEqual(await (await send(env, { page: '/museum/', message: 'buy now', website: 'x' })).json(), { ok: true });
  const long = await send(env, { page: '/museum/', message: 'y'.repeat(2500) });
  assert.equal(long.status, 200);
  const { items } = await live.fbAll();
  assert.equal(items.length, 1);
  assert.equal(items[0].message.length, 2000);
});

test('a class on one network gets through; too many from one sender pauses them for an hour; others still get through', async () => {
  const { live } = makeEnv();
  const t0 = Date.UTC(2026, 11, 6);
  const msg = { path: '/museum/', part: 'museum', message: 'hi', name: '' };
  // A class of 30 sharing the school's address, all in the same minute.
  assert.ok(W.FB_MAX >= 30);
  assert.ok(Number(/"FEEDBACK_LIMIT".*?"limit": (\d+)/.exec(fs.readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'))[1]) >= 30);
  for (let i = 0; i < W.FB_MAX; i++) assert.equal(await live.fbAdd('1.1.1.1', msg, t0 + i * 1000), true);
  assert.equal(await live.fbAdd('1.1.1.1', msg, t0 + 50e3), false);
  assert.equal(await live.fbAdd('1.1.1.1', msg, t0 + W.FB_WINDOW + 60e3), false, 'still paused');
  assert.equal(await live.fbAdd('2.2.2.2', msg, t0 + 30e3), true);
  assert.equal((await live.fbAll(t0 + 60e3)).blocked, 1);
  assert.ok(W.FB_BLOCK <= 3600e3);
  assert.equal(await live.fbAdd('1.1.1.1', msg, t0 + 50e3 + W.FB_BLOCK + 1), true, 'an hour later');
  // Spread out, all day, up to the day's limit; past it, paused until the day's sends age out.
  const { live: l2 } = makeEnv();
  const every = W.FB_WINDOW / 3;
  for (let i = 0; i < W.FB_DAY_MAX; i++) assert.equal(await l2.fbAdd('3.3.3.3', msg, t0 + i * every), true, `send ${i + 1}`);
  const end = t0 + W.FB_DAY_MAX * every;
  assert.ok(end - t0 < 24 * 3600e3);
  assert.equal(await l2.fbAdd('3.3.3.3', msg, end), false);
  assert.equal(await l2.fbAdd('3.3.3.3', msg, end + W.FB_BLOCK + 1), false, 'the day’s count stays through a pause');
  assert.equal((await l2.fbAll(end + W.FB_BLOCK + 2)).blocked, 1);
  assert.equal(await l2.fbAdd('3.3.3.3', msg, end + 24 * 3600e3), true, 'the next day');
});

test('the Worker’s own limit answers busy before the inbox is asked', async () => {
  const { env, live } = makeEnv();
  env.FEEDBACK_LIMIT = { limit: async () => ({ success: false }) };
  assert.equal((await send(env, { page: '/museum/', message: 'hi' })).status, 429);
  assert.equal((await live.fbAll()).items.length, 0);
});

test('a full inbox drops its oldest message without reading the whole inbox', async () => {
  const { live, storage } = makeEnv();
  // 3,000 already kept (FB_KEEP), as the inbox had them before it counted.
  const id = (i) => i.toString(36).padStart(9, '0') + '000000';
  for (let i = 1; i <= 3000; i++) storage.m.set(`fb:${id(i)}`, { id: id(i), at: i, path: '/', part: 'other', message: 'm' + i, name: '', who: 'x', read: true });
  const listed = [];
  const list = storage.list;
  storage.list = (o = {}) => list(o).then((got) => { listed.push(got.size); return got; });
  const msg = { path: '/museum/', part: 'museum', message: 'new one', name: '' };
  assert.equal(await live.fbAdd('1.1.1.1', msg), true);
  // Counted once, the first time (the inbox had no count yet), then only the one to drop.
  assert.deepEqual(listed, [3000, 1]);
  assert.equal(storage.m.get('fbn'), 3000);
  assert.ok(!storage.m.has(`fb:${id(1)}`), 'the oldest went');
  listed.length = 0;
  assert.equal(await live.fbAdd('2.2.2.2', msg), true);
  assert.deepEqual(listed, [1], 'from now on, no more than the one it drops');
  assert.ok(!storage.m.has(`fb:${id(2)}`));
  assert.equal([...storage.m.keys()].filter((k) => k.startsWith('fb:')).length, 3000);
});

test('the inbox’s count follows deletes and blocks, and the studio puts it right', async () => {
  const { live, storage } = makeEnv();
  const msg = (message) => ({ path: '/museum/', part: 'museum', message, name: '' });
  await live.fbAdd('1.1.1.1', msg('one'));
  await live.fbAdd('2.2.2.2', msg('two'));
  await live.fbAdd('2.2.2.2', msg('three'));
  assert.equal(storage.m.get('fbn'), 3);
  const items = (await live.fbAll()).items;
  await live.fbDelete(items.find((f) => f.message === 'one').id);
  await live.fbDelete('nosuchid00');
  assert.equal(storage.m.get('fbn'), 2);
  await live.fbBlock(items.find((f) => f.message === 'two').id);
  assert.equal(storage.m.get('fbn'), 0);
  storage.m.set('fbn', 99);
  await live.fbAll();
  assert.equal(storage.m.get('fbn'), 0);
});

test('the studio side needs the studio sign-in', async () => {
  const { env } = makeEnv();
  for (const [path, method] of [['all', 'GET'], ['counts', 'GET'], ['read', 'POST'], ['blocked', 'DELETE']]) {
    const r = await W.default.fetch(new Request('https://mrwashburnmusic.com/studio/api/feedback/' + path, { method }), env, {});
    assert.equal(r.status, 401, path);
  }
});

test('the studio counts new ones per part, marks read, deletes, blocks and unblocks', async () => {
  const { env, live } = makeEnv();
  await send(env, { page: '/museum/', message: 'one' }, { ip: '1.1.1.1' });
  await send(env, { page: '/museum/', message: 'two' }, { ip: '2.2.2.2' });
  await send(env, { page: '/radio/', message: 'spam' }, { ip: '3.3.3.3' });
  await send(env, { page: '/videos/', message: 'spam again' }, { ip: '3.3.3.3' });
  const call = async (path, method = 'GET', body) => (await W.feedbackStudio(new Request('https://x/', { method,
    ...(body ? { body: JSON.stringify(body) } : {}) }), env, path)).json();
  assert.deepEqual((await call('counts')).counts, { museum: 2, radio: 1, 'song-videos': 1 });
  let { items } = await call('all');
  assert.deepEqual(items.map((f) => f.message), ['spam again', 'spam', 'two', 'one']);
  assert.ok(items.every((f) => !('who' in f)));
  await call('read', 'POST', { ids: items.filter((f) => f.part === 'museum').map((f) => f.id) });
  assert.deepEqual((await call('counts')).counts, { radio: 1, 'song-videos': 1 });

  const spam = items.find((f) => f.message === 'spam');
  assert.deepEqual(await call('block/' + spam.id, 'POST'), { ok: true, deleted: 2 });
  assert.equal((await send(env, { page: '/radio/', message: 'more' }, { ip: '3.3.3.3' })).status, 429);
  ({ items } = await call('all'));
  assert.deepEqual(items.map((f) => f.message), ['two', 'one']);
  assert.equal((await call('all')).blocked, 1);

  await call('item/' + items[0].id, 'DELETE');
  assert.deepEqual((await call('all')).items.map((f) => f.message), ['one']);
  await call('blocked', 'DELETE');
  assert.equal((await call('all')).blocked, 0);
  assert.equal((await send(env, { page: '/radio/', message: 'sorry' }, { ip: '3.3.3.3' })).status, 200);
  assert.equal((await W.feedbackStudio(new Request('https://x/', { method: 'DELETE' }), env, 'item/../x')).status, 404);
  assert.ok(live);
});

/* The public pages that carry the button: every page with the installed-app script, except the
   private lesson students' page. Never the studio, Class, the sub view or the lesson page. */
const PAGES = ['', 'help/', 'donate/', 'music-tools/', 'notation/', 'hall-of-fame/', 'games/', 'games/copy-cat/', 'games/memory/', 'games/word-search/', 'games/guess/', 'games/cat-on-a-wire/', 'games/fish-finder/', 'games/trivia/', 'games/name-that-tune/', 'games/high-scores/', 'library/', 'museum/', 'musician-maker/', 'oldtime/', 'courses/', 'radio/', 'radio/kids/', 'tour/', 'videos/', 'videos/aiken-drum/', 'videos/balloon-dance/', 'videos/buggy/',
  'videos/charlie/', 'videos/closet-key/', 'videos/fox/', 'videos/jenny-jenkins/', 'videos/rooster/', 'videos/sailor/', 'videos/shake-freeze/', 'videos/slide-whistle/', 'videos/spectrogram/', 'videos/telephone-poles/', 'videos/mother-goonie-bird/', 'videos/miss-white/', 'videos/grandmas-glasses/', 'videos/chop-chop/', 'videos/no-more-pie/', 'videos/china-doll/', 'videos/old-bald-eagle/', 'videos/green-hills/'];

test('the public pages load the button, and private ones don’t', () => {
  const has = (p) => /<script src="\/assets\/feedback\.js"( data-[\w-]+="[^"]*")* defer><\/script>/.test(fs.readFileSync(new URL(p + 'index.html', ROOT), 'utf8'));
  for (const p of PAGES) assert.ok(has(p), p);
  for (const p of ['lesson/', 'class/', 'sub/', 'studio/', 'songburner/gate/']) assert.ok(!has(p), p);
});

let browser, mock, page;
const errors = [];
before(async () => {
  mock = await startMock({ headers: true });
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 390, height: 800 } });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(m.text()); });
});
after(async () => {
  await browser?.close();
  await mock?.close();
});

test('the button opens, sends the page and message, and says thanks', async () => {
  const sent = [];
  let status = 200;
  await page.route('**/api/feedback', async (route) => {
    sent.push(JSON.parse(route.request().postData()));
    await route.fulfill({ status, contentType: 'application/json', body: status === 200 ? '{"ok":true}' : '{"error":"busy"}' });
  });
  await page.goto(mock.base + '/museum/');
  const open = page.locator('#mwm-feedback .fb-open');
  await open.waitFor();
  const box = await open.boundingBox();
  assert.ok(box.x + box.width > 360 && box.y + box.height > 770, 'bottom right');
  await open.click();
  const msg = page.locator('#mwm-feedback textarea');
  assert.ok(await msg.evaluate((el) => el.getRootNode().activeElement === el));
  await page.locator('#mwm-feedback .fb-send').click();
  assert.equal(sent.length, 0, 'nothing to send');
  await msg.fill('The cello is too quiet');
  await page.locator('#mwm-feedback input:not(.fb-hp)').fill('Sam');
  await page.locator('#mwm-feedback .fb-send').click();
  await page.locator('#mwm-feedback .fb-thanks').waitFor();
  assert.deepEqual(sent, [{ page: '/museum/', message: 'The cello is too quiet', name: 'Sam', website: '' }]);
  await page.locator('#mwm-feedback .fb-box').waitFor({ state: 'hidden' });

  status = 429;
  await open.click();
  await msg.fill('again');
  await page.locator('#mwm-feedback .fb-send').click();
  await page.waitForFunction(() => document.getElementById('mwm-feedback').shadowRoot.querySelector('.fb-note').textContent);
  assert.equal(await msg.inputValue(), 'again', 'kept to try later');
  await page.keyboard.press('Escape');
  assert.ok(await page.locator('#mwm-feedback .fb-box').isHidden());
  await page.unroute('**/api/feedback');
});

test('the corner can move with data-at', async () => {
  await page.goto(mock.base + '/404.html');
  await page.evaluate(() => new Promise((ok) => {
    const s = document.createElement('script');
    s.src = '/assets/feedback.js';
    s.dataset.at = 'top-left';
    s.onload = ok;
    document.body.append(s);
  }));
  const box = await page.locator('#mwm-feedback .fb-open').boundingBox();
  assert.ok(box.x < 30 && box.y < 30);
});

test('Musician Maker shows it on its title screen only, not in the game', async () => {
  await page.goto(mock.base + '/musician-maker/');
  await page.locator('#mwm-feedback .fb-open').waitFor();
  await page.click('.to-closet');
  await page.waitForSelector('.closet');
  await page.waitForFunction(() => document.getElementById('mwm-feedback').hidden);
  await page.goto(mock.base + '/musician-maker/');
  await page.locator('#mwm-feedback .fb-open').waitFor();
});

const ITEMS = [
  { id: 'mb000002aaaaaa', at: Date.UTC(2026, 11, 5, 15), path: '/museum/', part: 'museum', message: 'More drums please', name: '', read: false },
  { id: 'mb000001aaaaaa', at: Date.UTC(2026, 11, 4, 15), path: '/radio/', part: 'radio', message: 'Line one\nLine two', name: 'Jo', read: false },
  { id: 'mb000000aaaaaa', at: Date.UTC(2026, 11, 3, 15), path: '/museum/', part: 'museum', message: 'Old one', name: 'Lee', read: true },
];

test('the studio inbox groups by part and marks what you open as read', async () => {
  let items = structuredClone(ITEMS);
  const calls = [];
  await page.route('**/studio/api/feedback/**', async (route) => {
    const r = route.request();
    const path = new URL(r.url()).pathname.replace('/studio/api/feedback/', '');
    calls.push(`${r.method()} ${path}`);
    if (path === 'read') {
      const { ids } = JSON.parse(r.postData());
      for (const f of items) if (ids.includes(f.id)) f.read = true;
    }
    if (path.startsWith('item/')) items = items.filter((f) => f.id !== path.slice(5));
    const body = path === 'all' ? { items, blocked: 2 } : { ok: true };
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) });
  });
  await page.goto(mock.base + '/studio/feedback/#radio');
  await page.waitForSelector('.fb-list li');
  assert.deepEqual(await page.locator('.fb-msg').allInnerTexts(), ['Line one\nLine two']);
  await page.waitForFunction(() => !document.querySelector('.fb-parts button[aria-pressed="true"] .fb-count'));
  // Opening Radio read its one; the museum's new one still counts.
  assert.deepEqual(await page.locator('.fb-parts button').allTextContents(), ['All1', 'Radio', 'Instrument Museum1']);
  assert.ok(calls.includes('POST read'));
  assert.equal(await page.locator('.fb-list li.new').count(), 1, 'still shown as new this visit');
  assert.match(await page.locator('.fb-blocked').innerText(), /Blocked: 2/);

  await page.locator('.fb-parts button', { hasText: 'Instrument Museum' }).click();
  assert.deepEqual(await page.locator('.fb-msg').allInnerTexts(), ['More drums please', 'Old one']);
  assert.deepEqual(await page.locator('.fb-head strong').allInnerTexts(), ['No name', 'Lee']);
  assert.equal(await page.evaluate(() => location.hash), '#museum');
  await page.waitForFunction(() => !document.querySelector('.fb-count'));
  const del = page.locator('.fb-list li', { hasText: 'Old one' }).locator('.fb-tools button').nth(1);
  await del.click();
  await del.click();
  await page.waitForFunction(() => document.querySelectorAll('.fb-msg').length === 1);
  assert.ok(calls.includes('DELETE item/mb000000aaaaaa'));
  // The sender is never on the page.
  assert.doesNotMatch(await page.content(), /who|\b\d+\.\d+\.\d+\.\d+\b/);
  await page.unroute('**/studio/api/feedback/**');
});

test('the hub shows a bubble of new feedback on each section, and all of it on Feedback', async () => {
  await page.route('**/studio/api/feedback/counts', (route) => route.fulfill({ contentType: 'application/json',
    body: JSON.stringify({ counts: { museum: 2, radio: 1, other: 4 } }) }));
  await page.goto(mock.base + '/studio/');
  await page.waitForSelector('.fb-bubble');
  const bubbles = await page.locator('.fb-bubble').evaluateAll((els) => els.map((a) => [a.closest('.sec').id, a.textContent, a.getAttribute('href')]));
  assert.deepEqual(bubbles, [['radio', '1', '/studio/feedback/#radio'], ['museum', '2', '/studio/feedback/#museum'], ['feedback', '7', '/studio/feedback/']]);
  await page.unroute('**/studio/api/feedback/counts');
  assert.deepEqual(errors, []);
});
