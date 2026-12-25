/* The site's own counts: the Worker's side (countPost and Live's st* methods, in Node), which
   pages count, what /assets/count.js sends in Chromium, and the studio's Site numbers page. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { register, createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

register('./cf-loader.mjs', import.meta.url);
const W = await import('../worker/index.js');
const { today } = await import('../games/scores.js');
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
    async list({ prefix = '', end } = {}) {
      const keys = [...m.keys()].filter((k) => k.startsWith(prefix) && (end === undefined || k < end)).sort();
      return new Map(keys.map((k) => [k, clone(m.get(k))]));
    }
  };
}

function makeEnv() {
  const storage = memStorage();
  const live = new W.Live({ storage }, {});
  const names = [];
  return { storage, live, names, env: { LIVE: { idFromName: (n) => { names.push(n); return n; }, get: () => live } } };
}

const send = (env, body, { ip = '203.0.113.7', origin = 'https://mrwashburnmusic.com' } = {}) => W.default.fetch(
  new Request('https://mrwashburnmusic.com/api/count', { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip, ...(origin ? { Origin: origin } : {}) },
    body: typeof body === 'string' ? body : JSON.stringify(body) }), env, {});

test('a day keeps only tallies: pages, first visits, devices, apps, plays and endings', async () => {
  const { env, storage, names } = makeEnv();
  const ok = async (b) => assert.equal((await send(env, b)).status, 200, JSON.stringify(b));
  await ok({ kind: 'v', page: '/museum/index.html?x=1#y', fresh: true, device: 'tablet', app: true });
  await ok({ kind: 'v', page: '/museum/', fresh: false, device: 'phone', app: false });
  await ok({ kind: 'v', page: '/home/', fresh: true, device: 'fridge' });
  await ok({ kind: 'play', page: '/videos/', key: 'vmabc123' });
  await ok({ kind: 'done', page: '/videos/', key: 'vmabc123' });
  await ok({ kind: 'done', page: '/videos/charlie/' });
  await ok({ kind: 'done', page: '/games/memory/' });
  await ok({ kind: 'v', page: '/videos/', fresh: true, back: true, device: 'phone' });
  await ok({ kind: 'v', page: '/videos/', fresh: false, back: true, device: 'phone' });
  await ok({ kind: 'grade', page: '/videos/', key: 'K' });
  await ok({ kind: 'grade', page: '/videos/', key: 'guest' });
  await ok({ kind: 'class', page: '/videos/', key: 'start' });
  await ok({ kind: 'class', page: '/videos/', key: 'step1' });
  await ok({ kind: 'class', page: '/videos/', key: 'end' });
  assert.ok(names.every((n) => n === 'stats'));
  assert.deepEqual([...storage.m.keys()], [`st:${today()}`]);
  assert.deepEqual(storage.m.get(`st:${today()}`), {
    v: { '/museum/': 2, '/': 1, '/videos/': 2 }, new: 3, back: 1, dev: { tablet: 1, phone: 3, computer: 1 }, app: 1,
    play: { '/videos/#vmabc123': 1 }, done: { '/videos/#vmabc123': 1, '/videos/charlie/': 1, '/games/memory/': 1 },
    grade: { K: 1, guest: 1 }, class: { start: 1, step1: 1, end: 1 } });
  // Nothing about the sender is kept.
  assert.doesNotMatch(JSON.stringify([...storage.m]), /203\.0\.113|fridge/);
});

test('private pages, other sites and odd notes are not counted', async () => {
  const { env, storage } = makeEnv();
  for (const page of ['/studio/', '/class/', '/sub/', '/lesson/x/', '/songburner/', '/api/count', '/a/b/c/d/e/', 'https://x.test/../studio/', '/Museum/', '/<b>/'])
    assert.equal((await send(env, { kind: 'v', page })).status, 400, page);
  assert.equal((await send(env, { kind: 'like', page: '/' })).status, 400);
  assert.equal((await send(env, { kind: 'play', page: '/videos/', key: 'no spaces' })).status, 400);
  for (const b of [{ kind: 'grade', page: '/videos/', key: 'Ava' }, { kind: 'grade', page: '/videos/' }, { kind: 'grade', page: '/', key: 'K' },
    { kind: 'class', page: '/videos/', key: 'step12' }, { kind: 'class', page: '/museum/', key: 'start' }])
    assert.equal((await send(env, b)).status, 400, JSON.stringify(b));
  assert.equal((await send(env, 'nope')).status, 400);
  assert.equal((await send(env, { kind: 'v', page: '/', pad: 'x'.repeat(2000) })).status, 413);
  assert.equal((await send(env, { kind: 'v', page: '/' }, { origin: 'https://elsewhere.test' })).status, 403);
  assert.equal((await send(env, { kind: 'v', page: '/' }, { origin: null })).status, 403);
  assert.equal(storage.m.size, 0);
});

test('a flood from one address is turned away', async () => {
  const { env, storage } = makeEnv();
  let left = 2;
  env.COUNT_LIMIT = { limit: async () => ({ success: left-- > 0 }) };
  const codes = [];
  for (let i = 0; i < 3; i++) codes.push((await send(env, { kind: 'v', page: '/' })).status);
  assert.deepEqual(codes, [200, 200, 429]);
  assert.equal(storage.m.get(`st:${today()}`).v['/'], 2);
});

test('notes go to the counts in batches, so a busy address can’t use up the day’s Durable Object calls', async () => {
  const { env, live, storage } = makeEnv();
  const calls = [];
  const addAll = live.stAddAll.bind(live);
  live.stAddAll = (notes) => { calls.push(notes.length); return addAll(notes); };
  let gets = 0, puts = 0;
  const [get, put] = [storage.get, storage.put];
  storage.get = (...a) => { gets++; return get(...a); };
  storage.put = (...a) => { puts++; return put(...a); };
  const waits = [];
  const ctx = { waitUntil: (p) => waits.push(p) };
  const post = (body) => W.countPost(new Request('https://mrwashburnmusic.com/api/count', { method: 'POST',
    headers: { Origin: 'https://mrwashburnmusic.com', 'CF-Connecting-IP': '203.0.113.7' }, body: JSON.stringify(body) }), env, undefined, ctx, 30);
  for (let i = 0; i < 50; i++) assert.equal((await post({ kind: 'v', page: '/', device: 'phone', fresh: i < 10 })).status, 200);
  assert.deepEqual(calls, [], 'nothing sent until the batch is due');
  assert.equal(waits.length, 1);
  await Promise.all(waits);
  assert.deepEqual(calls, [50], 'fifty notes, one call');
  assert.equal(puts, 1, 'one write for the day');
  assert.ok(gets <= 2, `${gets} reads`);
  const d = storage.m.get(`st:${today()}`);
  assert.equal(d.v['/'], 50);
  assert.equal(d.new, 10);
  assert.doesNotMatch(JSON.stringify([...storage.m]), /203\.0\.113|"at"/);
  // The next note starts a new batch.
  await post({ kind: 'done', page: '/games/memory/' });
  await Promise.all(waits);
  assert.deepEqual(calls, [50, 1]);
});

test('a batch sent just after midnight puts each note in its own day', async () => {
  const { live, storage } = makeEnv();
  const before = Date.parse('2026-03-02T04:59:50Z'), after = Date.parse('2026-03-02T05:00:10Z');   // midnight in New York
  await live.stAddAll([{ kind: 'v', path: '/', device: 'phone', at: before }, { kind: 'v', path: '/', device: 'phone', at: after }]);
  assert.equal(storage.m.get(`st:${today(before)}`).v['/'], 1);
  assert.equal(storage.m.get(`st:${today(after)}`).v['/'], 1);
  assert.notEqual(today(before), today(after));
});

test('the counts’ limit per address is lower, now that a class fits under it', () => {
  const limit = Number(/"COUNT_LIMIT".*?"limit": (\d+)/.exec(fs.readFileSync(new URL('wrangler.jsonc', ROOT), 'utf8'))[1]);
  assert.ok(limit >= 100 && limit <= 150, String(limit));
});

test('a day can hold only so many pages, so made-up ones can’t fill it', async () => {
  const { live, storage } = makeEnv();
  for (let i = 0; i < 405; i++) await live.stAdd({ kind: 'v', path: `/p${i}/`, device: 'computer' });
  await live.stAdd({ kind: 'v', path: '/p1/', device: 'computer' });
  const d = storage.m.get(`st:${today()}`);
  assert.equal(Object.keys(d.v).length, 400);
  assert.equal(d.v['/p1/'], 2);
});

test('days older than ST_KEEP become their month’s totals', async () => {
  const { live, storage } = makeEnv();
  const day = (iso) => ({ ...W.stDay(), v: { '/': 2 }, new: 1, dev: { phone: 2 } });
  // A day kept before returning visitors, grades and Music Class were counted has none of them.
  const older = { v: { '/': 2 }, new: 1, dev: { phone: 2 }, app: 0, play: {}, done: {} };
  await storage.put({ 'st:2024-01-05': older, 'st:2024-01-20': day(), 'st:2024-02-01': day(), 'mo:2024-01': { v: { '/': 10 }, new: 5, dev: {}, app: 0, play: {}, done: {} } });
  const now = Date.parse('2025-12-01T17:00:00Z');
  await live.stAdd({ kind: 'v', path: '/', device: 'phone' }, now);
  const all = await live.stAll();
  assert.deepEqual(Object.keys(all.days), ['2025-12-01']);
  assert.deepEqual(all.months['2024-01'], { ...W.stDay(), v: { '/': 14 }, new: 7, dev: { phone: 4 } });
  assert.deepEqual(all.months['2024-02'], { ...W.stDay(), v: { '/': 2 }, new: 1, dev: { phone: 2 } });
});

test('Kyle, signed in to the studio, isn’t counted', async () => {
  const pair = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: 'k1' };
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const h = enc({ alg: 'RS256', kid: 'k1' });
  const p = enc({ aud: ['aud'], iss: 'https://example.cloudflareaccess.com', exp: Math.floor(Date.now() / 1000) + 600 });
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, new TextEncoder().encode(h + '.' + p));
  const tok = h + '.' + p + '.' + Buffer.from(sig).toString('base64url');
  const { env, storage } = makeEnv();
  Object.assign(env, { ACCESS_TEAM: 'example.cloudflareaccess.com', ACCESS_AUD: 'aud' });
  const post = (cookie) => W.countPost(new Request('https://mrwashburnmusic.com/api/count', { method: 'POST',
    headers: { Origin: 'https://mrwashburnmusic.com', ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify({ kind: 'v', page: '/' }) }), env, async () => [jwk]);
  assert.equal((await post('CF_Authorization=' + tok)).status, 200);
  assert.equal(storage.m.size, 0);
  assert.equal((await post('CF_Authorization=junk')).status, 200);
  assert.equal((await post()).status, 200);
  assert.equal(storage.m.get(`st:${today()}`).v['/'], 2);
});

test('the studio’s numbers need Kyle’s sign-in', async () => {
  const { env } = makeEnv();
  env.ACCESS_TEAM = 'example.cloudflareaccess.com';
  env.ACCESS_AUD = 'aud';
  const r = await W.default.fetch(new Request('https://mrwashburnmusic.com/studio/api/stats/all'), env, {});
  assert.equal(r.status, 401);
});

test('every public page counts (the pages with the feedback button), and private ones don’t', () => {
  const html = execSync('git ls-files "*.html"', { cwd: ROOT }).toString().trim().split('\n');
  const tag = /<script src="\/assets\/count\.js" defer><\/script>/;
  let n = 0;
  for (const f of html) {
    const s = fs.readFileSync(new URL(f, ROOT), 'utf8');
    const pub = s.includes('src="/assets/feedback.js"');
    assert.equal(tag.test(s), pub, f);
    if (pub) n++;
    if (/^(studio|class|sub|lesson|songburner)\//.test(f)) assert.ok(!tag.test(s), f);
  }
  assert.ok(n >= 30);
});

test('each game counts every round it starts (Again too), not just its page opening', () => {
  const starts = { 'cat-on-a-wire/cat-on-a-wire.js': ['start'], 'fish-finder/fish-finder.js': ['start'], 'copy-cat/copy-cat.js': ['start', 'startDrums'], 'guess/guess.js': ['start'], 'memory/memory.js': ['start'],
    'name-that-tune/name-that-tune.js': ['start'], 'trivia/trivia.js': ['start'], 'word-search/word-search.js': ['start'] };
  for (const [f, names] of Object.entries(starts)) {
    const src = fs.readFileSync(new URL('games/' + f, ROOT), 'utf8');
    for (const n of names) assert.match(src, new RegExp(`function ${n}\\([^)]*\\) \\{\\n  wake\\(\\);\\n  countPlay\\(\\);`), `${f} ${n}`);
  }
});

let browser, mock, page;
const errors = [];
before(async () => {
  mock = await startMock({ headers: true });
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  await mock?.close();
});

async function fresh(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 }, ...opts });
  page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  return ctx;
}

async function sent(fn) {
  const notes = [];
  await page.route('**/api/count', async (route) => {
    const r = route.request();
    notes.push({ origin: r.headers().origin, cookie: r.headers().cookie, body: JSON.parse(r.postData()) });
    await route.fulfill({ contentType: 'application/json', body: '{"ok":true}' });
  });
  await fn();
  await page.waitForTimeout(150);
  await page.unroute('**/api/count');
  return notes;
}

test('a visit says the page, first page today, the kind of device and app, and nothing else', async () => {
  const ctx = await fresh();
  let notes = await sent(() => page.goto(mock.base + '/museum/'));
  assert.deepEqual(notes.map((n) => n.body), [{ page: '/museum/', kind: 'v', fresh: true, back: false, device: 'computer', app: false }]);
  assert.ok(notes[0].origin, 'sent with its origin');
  assert.equal(notes[0].cookie, undefined);
  notes = await sent(() => page.goto(mock.base + '/radio/'));
  assert.deepEqual(notes.map((n) => n.body), [{ page: '/radio/', kind: 'v', fresh: false, back: false, device: 'computer', app: false }]);
  await page.evaluate(() => localStorage.setItem('mwm.counted', '2020-1-1'));
  notes = await sent(() => page.goto(mock.base + '/museum/'));
  assert.deepEqual(notes.map((n) => n.body), [{ page: '/museum/', kind: 'v', fresh: true, back: true, device: 'computer', app: false }]);
  // The device keeps only the day.
  assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('mwm.counted'))), ['mwm.counted']);
  assert.match(await page.evaluate(() => localStorage.getItem('mwm.counted')), /^\d{4}-\d{1,2}-\d{1,2}$/);
  await ctx.close();
});

test('a phone is a phone, and an ending counts once', async () => {
  const ctx = await fresh({ ...require('playwright').devices['iPhone 13'] });
  const notes = await sent(async () => {
    await page.goto(mock.base + '/videos/charlie/');
    await page.evaluate(() => {
      document.dispatchEvent(new Event('videos:done'));
      document.dispatchEvent(new Event('videos:done'));
    });
  });
  assert.deepEqual(notes.map((n) => n.body), [
    { page: '/videos/charlie/', kind: 'v', fresh: true, back: false, device: 'phone', app: false },
    { page: '/videos/charlie/', kind: 'done' }]);
  await ctx.close();
});

test('Song Videos counts the grade once a visit, and Music Class from start to end', async () => {
  const ctx = await fresh();
  await page.addInitScript(() => localStorage.setItem('videos.who', 'K'));
  const notes = await sent(async () => {
    await page.goto(mock.base + '/videos/');
    await page.waitForSelector('.tile');
  });
  assert.deepEqual(notes.map((n) => n.body).filter((b) => b.kind !== 'v'), [{ page: '/videos/', kind: 'grade', key: 'K' }]);
  const src = fs.readFileSync(new URL('videos/videos.js', ROOT), 'utf8');
  assert.match(src, /saveClass\(\{ order, step: 0[^\n]*\n  countClass\('start'\);/);
  assert.match(src, /s\.stars\.push\(c\.id\); countClass\(`step\$\{s\.step \+ 1\}`\);/);
  assert.match(src, /countClass\('end'\);/);
  await ctx.close();
});

test('the studio shows visitors, videos, games, pages and devices', async () => {
  const ctx = await fresh();
  const t = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const day = { v: { '/': 5, '/videos/': 3, '/videos/charlie/': 4, '/games/memory/': 2 }, new: 6, dev: { phone: 4, computer: 10 }, app: 2,
    play: { '/videos/#vmx': 2, '/games/memory/': 3 }, done: { '/videos/#vmx': 1, '/videos/charlie/': 3, '/games/memory/': 1 },
    back: 2, grade: { guest: 3, K: 5 }, class: { start: 4, step1: 3, step2: 2, end: 1 } };
  const lastWeek = new Date(Date.parse(t + 'T12:00:00Z') - 7 * 86400e3).toISOString().slice(0, 10);
  const yesterday = new Date(Date.parse(t + 'T12:00:00Z') - 86400e3).toISOString().slice(0, 10);
  await page.route('**/studio/api/stats/all', (route) => route.fulfill({ contentType: 'application/json',
    body: JSON.stringify({ days: { [t]: day, [yesterday]: { v: { '/': 1 }, new: 1, dev: {}, app: 0, play: {}, done: {} },
      [lastWeek]: { v: { '/': 3 }, new: 2, dev: {}, app: 0, play: {}, done: { '/games/memory/': 2 } } }, months: {} }) }));
  await page.goto(mock.base + '/studio/stats/');
  await page.waitForSelector('.st-tile');
  // The 30 days: compared with the 30 before, which have no counts, so no change is shown.
  assert.deepEqual(await page.locator('.st-n').allInnerTexts(), ['9', '2', '18', '4', '3']);
  const rows = (n) => page.locator('.st-card').nth(n).locator('tbody tr').evaluateAll((trs) => trs.map((tr) => tr.innerText.split('\t')));
  assert.deepEqual(await rows(1), [['Charlie Over the Ocean', '4', '3', '75%'], ['vmx', '2', '1', '50%']]);
  assert.deepEqual(await rows(2), [['Music Memory', '2', '3', '3', '100%']]);
  assert.deepEqual(await rows(3), [['Started', '4'], ['Step 1 watched', '3'], ['Step 2 watched', '2'], ['Finished', '1']]);
  assert.deepEqual(await rows(4), [['K', '5'], ['Not a student', '3']]);
  // Today alone, against the same weekday last week.
  await page.locator('.st-col').last().click();
  await page.waitForSelector('.st-sel');
  assert.deepEqual(await page.locator('.st-n').allInnerTexts(), ['6+4', '2+2', '14+11', '4+4', '1−1']);
  await page.locator('.st-sel button').click();
  assert.equal(await page.locator('.st-sel').count(), 0);
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator('.bar button', { hasText: 'Download' }).click()]);
  assert.deepEqual(JSON.parse(fs.readFileSync(await file.path(), 'utf8')).days[t], day);
  assert.deepEqual((await rows(5))[0], ['Homepage', '9']);
  assert.deepEqual(await rows(6), [['Phone', '4'], ['Computer', '10'], ['Opened as an app', '2']]);
  assert.equal(await page.locator('.st-bar').count(), 3);
  await page.locator('.st-ranges button', { hasText: 'Year' }).click();
  assert.equal(await page.locator('.st-card h2').first().innerText(), 'Visitors each month');
  assert.equal(await page.evaluate(() => location.hash), '#365');
  await page.screenshot({ path: '/tmp/stats.png', fullPage: true });
  await ctx.close();
  assert.deepEqual(errors, []);
});
