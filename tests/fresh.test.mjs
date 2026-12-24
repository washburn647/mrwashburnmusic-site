/* "New!" and "Updated" on the site's tiles (assets/fresh/, studio/fresh/): what a mark may hold,
   what a publish marks New by itself, the Worker keeping the marks (only Kyle changes them), and
   in Chromium: the homepage's places, the games and Song Videos showing a mark only to a device
   that was here before it was made, and only till that tile is opened there; and the studio's
   tool marking a tile. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { register, createRequire } from 'node:module';
import { startMock, fixed } from './mock-server.mjs';

register('./cf-loader.mjs', import.meta.url);
const F = await import('../assets/fresh/stamps.js');
const W = await import('../worker/index.js');
const O = await import('../games/options.js');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const DAY = 24 * 3600e3;
const clone = (o) => JSON.parse(JSON.stringify(o));
const HOME = fixed('home/home.json');
const VIDEOS = fixed('videos/videos.json');

/* ---- The rules ---- */

test('a mark names a tile, says new or updated, and goes after DAYS days', () => {
  const now = Date.now();
  const raw = { stamps: {
    'video:fox': { kind: 'new', at: now - DAY, extra: 1 },
    'place:games': { kind: 'updated', at: now - 2 * DAY },
    'game:copy-cat': { kind: 'updated', at: now - (F.DAYS + 1) * DAY },   // too old
    'place:x': { kind: 'gone', at: now },
    'nope:x': { kind: 'new', at: now },
    'video:Fox': { kind: 'new', at: now },
    'video:later': { kind: 'new', at: now + 5 * DAY },
  } };
  assert.deepEqual(F.cleanStamps(raw, now), { stamps: { 'video:fox': { kind: 'new', at: now - DAY }, 'place:games': { kind: 'updated', at: now - 2 * DAY } } });
  for (const bad of [null, [], 'x', { stamps: [] }]) assert.deepEqual(F.cleanStamps(bad), { stamps: {} });

  let d = F.applyStamps(raw, [{ key: 'game:trivia', kind: 'updated' }, { key: 'video:fox', kind: null }, { key: 'bad', kind: 'new' }], now);
  assert.deepEqual(d.stamps, { 'game:trivia': { kind: 'updated', at: now }, 'place:games': { kind: 'updated', at: now - 2 * DAY } });
  d = F.applyStamps(d, [{ key: 'place:games', kind: 'new' }], now + 1);
  assert.deepEqual(d.stamps['place:games'], { kind: 'new', at: now + 1 });
});

test('a publish marks New what it opened: videos, games, places (and nothing on a first publish)', () => {
  const v = clone(VIDEOS);
  const after = clone(v);
  after.categories[0].items.push({ id: 'brand-new', title: 'Brand New', link: '/videos/fox/' });
  after.categories[1].items.push({ id: 'not-yet', title: 'Not Yet', link: '/videos/fox/', hidden: true });
  assert.deepEqual(F.arrivals('videos', v, after), ['video:brand-new', 'place:videos']);
  assert.deepEqual(F.arrivals('videos', v, v), []);
  assert.deepEqual(F.arrivals('videos', null, after), []);
  // Shown at last: new to the site.
  const shown = clone(after);
  delete shown.categories[1].items.at(-1).hidden;
  assert.deepEqual(F.arrivals('videos', after, shown), ['video:not-yet', 'place:videos']);

  const g = O.complete({ 'name-that-tune': { soon: true }, trivia: { on: false } });
  const g2 = O.complete({ 'name-that-tune': { soon: false }, trivia: { on: true }, memory: { on: false } });
  assert.deepEqual(F.arrivals('game-options', g, g2), ['game:trivia', 'game:name-that-tune', 'place:games']);
  assert.deepEqual(F.arrivals('game-options', g2, g), ['game:memory', 'place:games']);
  assert.deepEqual(F.arrivals('game-options', g2, g2), []);

  const h = clone(HOME);
  const h2 = clone(h);
  const soon = h2.places.find((p) => p.href && p.tag === 'soon');
  soon.tag = 'alpha';
  assert.deepEqual(F.arrivals('home', h, h2), [`place:${soon.id}`]);
  assert.deepEqual(F.arrivals('home', h2, h), []);
});

/* ---- The Worker ---- */

function memStorage() {
  const store = new Map();
  const copy = (v) => (v === undefined ? undefined : structuredClone(v));
  return {
    async get(k) { return Array.isArray(k) ? new Map(k.filter((x) => store.has(x)).map((x) => [x, copy(store.get(x))])) : copy(store.get(k)); },
    async put(k, v) { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) store.set(a, copy(b)); else store.set(k, copy(v)); },
    async delete(k) { for (const x of [].concat(k)) store.delete(x); }
  };
}
function makeEnv() {
  const live = new W.Live({ storage: memStorage() }, {});
  return { live, env: { LIVE: { idFromName: (n) => n, get: () => live }, ACCESS_TEAM: 'example.cloudflareaccess.com', ACCESS_AUD: 'aud' } };
}

/* Kyle's sign-in to the studio, as Cloudflare Access gives it (its keys answered here). */
let signIns = 0;
async function signIn() {
  const pair = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const kid = `fresh-test-${++signIns}`;
  const jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid };
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init) => (String(url) === 'https://example.cloudflareaccess.com/cdn-cgi/access/certs'
    ? new Response(JSON.stringify({ keys: [jwk] })) : real(url, init));
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const hd = enc({ alg: 'RS256', kid });
  const p = enc({ aud: ['aud'], iss: 'https://example.cloudflareaccess.com', exp: Math.floor(Date.now() / 1000) + 600 });
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, new TextEncoder().encode(hd + '.' + p));
  return { headers: { 'Cf-Access-Jwt-Assertion': `${hd}.${p}.${Buffer.from(sig).toString('base64url')}` }, done: () => { globalThis.fetch = real; } };
}

test('the Worker: anyone reads the marks, only Kyle marks a tile, and his publishes mark what they open', async () => {
  const { env } = makeEnv();
  const site = (path, init) => W.default.fetch(new Request('https://mrwashburnmusic.com' + path, init), env, { waitUntil() {} });
  const marks = async () => (await (await site('/api/live/fresh.json')).json()).stamps;
  const mark = (body, headers = {}) => site('/studio/api/live/fresh', { method: 'POST', headers, body: JSON.stringify(body) });
  assert.deepEqual(await marks(), {});
  assert.equal((await mark({ key: 'game:trivia', kind: 'updated' })).status, 401);
  assert.equal((await site('/api/live/fresh.json', { method: 'POST', body: '{}' })).status, 405);
  const kyle = await signIn();
  try {
    for (const bad of [{ key: 'trivia', kind: 'new' }, { key: 'game:trivia', kind: 'big' }, { key: 'game:trivia' }]) assert.equal((await mark(bad, kyle.headers)).status, 400);
    const r = await mark({ key: 'game:trivia', kind: 'updated' }, kyle.headers);
    assert.equal(r.status, 200);
    assert.equal((await r.json()).stamps['game:trivia'].kind, 'updated');
    assert.equal((await marks())['game:trivia'].kind, 'updated');
    assert.equal((await mark({ key: 'game:trivia', kind: null }, kyle.headers)).status, 200);
    assert.deepEqual(await marks(), {});

    // Song Videos: the first publish has nothing to compare with; a new video after it is New.
    const put = (name, body) => site(`/studio/api/live/${name}`, { method: 'PUT', headers: kyle.headers, body: JSON.stringify(body) });
    assert.equal((await put('videos', VIDEOS)).status, 200);
    assert.deepEqual(await marks(), {});
    const more = clone(VIDEOS);
    more.categories[0].items.push({ id: 'brand-new', title: 'Brand New', link: '/videos/fox/' });
    assert.equal((await put('videos', more)).status, 200);
    assert.deepEqual(Object.keys(await marks()).sort(), ['place:videos', 'video:brand-new']);
    assert.equal((await marks())['video:brand-new'].kind, 'new');

    // Game options: a game coming soon turned on.
    assert.equal((await put('game-options', O.complete())).status, 200);
    assert.equal((await put('game-options', O.complete({ 'name-that-tune': { soon: false } }))).status, 200);
    assert.equal((await marks())['game:name-that-tune'].kind, 'new');
  } finally {
    kyle.done();
  }
});

/* ---- In Chromium ---- */

let browser, mock;
before(async () => {
  mock = await startMock({ headers: true });
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  await mock?.close();
});

/* A page, on a device that first came here `since` ago (none: its first visit now). */
async function open(path, { since, viewport = { width: 1100, height: 800 }, init } = {}) {
  const ctx = await browser.newContext({ viewport });
  const at = since == null ? null : Date.now() - since;
  await ctx.addInitScript((t) => {
    localStorage.setItem('videos.who', 'guest');
    localStorage.setItem('mwm-home-who', 'kids');
    if (t && !sessionStorage.getItem('fresh-set')) {
      localStorage.setItem('mwm-fresh', JSON.stringify({ since: t, opened: {} }));
      sessionStorage.setItem('fresh-set', '1');
    }
  }, at);
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource|youtube/i.test(m.text())) errors.push(m.text()); });
  await page.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<p>player</p>' }));
  await page.goto(mock.base + path);
  return { ctx, page, errors };
}

const kidPlace = () => HOME.places.find((p) => HOME.kids.places.includes(p.id) && p.href && p.tag !== 'soon');
const firstVideo = () => VIDEOS.categories.find((c) => c.items.length).items[0];

test('the homepage: a place shows New! or Updated to a device that was here before, till it’s opened', async () => {
  const place = kidPlace();
  const now = Date.now();
  mock.state.fresh = { stamps: { [`place:${place.id}`]: { kind: 'updated', at: now - DAY } } };
  try {
    // Here before the mark: it shows.
    const { ctx, page, errors } = await open('/', { since: 10 * DAY });
    const li = page.locator(`.place[data-place="${place.id}"]`);
    await li.locator('.fresh-mark').waitFor();
    assert.equal(await li.locator('.fresh-mark').innerText(), 'Updated');
    assert.equal(await page.locator('.fresh-mark').count(), 1);
    // Opened: gone, here and on the next visit.
    await page.route('**' + place.href + '**', (r) => r.fulfill({ contentType: 'text/html', body: '<p>there</p>' }));
    await li.locator('.place-link').click();
    await page.waitForURL('**' + place.href + '**');
    await page.goto(mock.base + '/');
    await page.locator('.place').first().waitFor();
    await page.waitForTimeout(300);
    assert.equal(await page.locator('.fresh-mark').count(), 0);
    assert.deepEqual(errors, []);
    await ctx.close();

    // A device's first visit: nothing is new to it.
    const first = await open('/');
    await first.page.locator('.place').first().waitFor();
    await first.page.waitForTimeout(400);
    assert.equal(await first.page.locator('.fresh-mark').count(), 0);
    await first.ctx.close();
  } finally {
    mock.state.fresh = null;
  }
});

test('the games page and Song Videos: a game, a video and its category show New!', async () => {
  const v = firstVideo();
  const cat = VIDEOS.categories.find((c) => c.items.includes(v));
  const now = Date.now();
  mock.state.fresh = { stamps: {
    'game:memory': { kind: 'new', at: now - DAY },
    [`video:${v.id}`]: { kind: 'new', at: now - DAY },
    'game:trivia': { kind: 'updated', at: now - 20 * DAY },   // before this device came
  } };
  try {
    const { ctx, page, errors } = await open('/games/', { since: 10 * DAY });
    await page.locator('[data-game="memory"] .fresh-mark').waitFor();
    assert.equal(await page.locator('[data-game="memory"] .fresh-mark').innerText(), 'New!');
    assert.equal(await page.locator('.fresh-mark').count(), 1);

    await page.goto(mock.base + '/videos/');
    const tile = page.locator(`.tile[data-cat="${cat.id}"]`);
    await tile.locator('.fresh-mark').waitFor();
    assert.equal(await tile.locator('.fresh-mark').innerText(), 'New!');
    assert.equal(await page.locator('.tile .fresh-mark').count(), 1);
    await tile.click();
    const card = page.locator(`.card[data-id="${v.id}"]`);
    await card.locator('.fresh-mark').waitFor();
    assert.equal(await page.locator('.card .fresh-mark').count(), 1);
    // Opened: its mark goes, and its category's with it.
    await page.route('**' + v.link + '**', (r) => r.fulfill({ contentType: 'text/html', body: '<p>there</p>' }));
    await card.click();
    await page.goto(mock.base + '/videos/');
    await page.locator('.tile').first().waitFor();
    await page.waitForTimeout(300);
    assert.equal(await page.locator('.fresh-mark').count(), 0);
    assert.deepEqual(errors, []);
    await ctx.close();
  } finally {
    mock.state.fresh = null;
  }
});

test('the studio’s tool: each tile, marked or not; Updated marks it, Take off takes it off', async () => {
  const { env } = makeEnv();
  // The Worker, in memory, answering the tool (signed in: the route stands in for Access).
  const c2 = await browser.newContext({ viewport: { width: 1100, height: 900 } });
  const p = await c2.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  const kyle = await signIn();
  try {
    await p.route(/\/(studio\/)?api\/live\/fresh(\.json)?$/, async (route) => {
      const r = route.request();
      const res = await W.default.fetch(new Request('https://mrwashburnmusic.com' + new URL(r.url()).pathname,
        { method: r.method(), headers: kyle.headers, body: r.method() === 'POST' ? r.postData() : undefined }), env, {});
      await route.fulfill({ status: res.status, contentType: 'application/json', body: await res.text() });
    });
    await p.goto(mock.base + '/studio/fresh/');
    const row = p.locator('.fr-row[data-key="game:trivia"]');
    await row.waitFor();
    assert.ok(await p.locator(`.fr-row[data-key="place:${kidPlace().id}"]`).count());
    assert.ok(await p.locator(`.fr-row[data-key="video:${firstVideo().id}"]`).count());
    assert.equal(await p.locator('.fr-mark').count(), 0);
    await row.getByRole('button', { name: 'Updated', exact: true }).click();
    await row.locator('.fr-mark.updated').waitFor();
    assert.equal((await (await W.default.fetch(new Request('https://mrwashburnmusic.com/api/live/fresh.json'), env, {})).json()).stamps['game:trivia'].kind, 'updated');
    await row.getByRole('button', { name: 'Take off' }).click();
    await p.waitForFunction(() => !document.querySelector('.fr-mark'));
    assert.deepEqual(errs, []);
  } finally {
    kyle.done();
    await c2.close();
  }
});
