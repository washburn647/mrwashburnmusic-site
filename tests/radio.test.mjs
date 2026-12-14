/* Radio (radio/): the grown-ups' radio and the kids' radio (radio/kids/), and the Worker's side
   of them (radioFind, radioSearch, radioLibrary in worker/index.js).
   - Reset to Kyle's picks puts his picks back on the dial, and only them, after a second tap.
   - A station's website or playlist finds its stream; search reaches the big directory.
   - The kids' radio plays only stations marked for kids: no search, no links of your own. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register, createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

register('./cf-loader.mjs', import.meta.url);
const W = await import('../worker/index.js');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const lib = JSON.parse(fs.readFileSync(new URL('../radio/stations.json', import.meta.url), 'utf8'));
const pickNames = lib.picks.map((id) => lib.stations.find((s) => s.id === id).name).sort();

let mock, browser;
before(async () => { mock = await startMock({ headers: true }); browser = await chromium.launch(); });
after(async () => { await browser?.close(); await mock?.close(); });

async function open(path, { live } = {}) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/^https:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  if (live) await page.route('**/api/live/radio.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(live) }));
  await page.goto(mock.base + path);
  return { ctx, page, errors };
}
const names = (page) => page.$$eval('#stations .n', (l) => l.map((n) => n.value).sort());

test('Reset to Kyle’s picks', async () => {
  const { ctx, page, errors } = await open('/radio/');
  await page.click('#open');
  await page.waitForSelector('#reset:not([hidden])');
  assert.deepEqual(await names(page), pickNames);

  await page.click('#stations li .rm');
  await page.click('details.own summary');
  await page.fill('#add input[name=url]', 'https://station.test/');
  await page.click('#add .pill');
  await page.click('#open');
  assert.notDeepEqual(await names(page), pickNames);

  await page.click('#reset');
  assert.notDeepEqual(await names(page), pickNames, 'one tap changes nothing');
  await page.click('#reset');
  assert.deepEqual(await names(page), pickNames);

  await page.reload();
  await page.click('#open');
  await page.waitForSelector('#reset:not([hidden])');
  assert.deepEqual(await names(page), pickNames, 'and it stays that way');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Reset to Kyle’s picks takes the spots published since the dial was opened', async () => {
  let live = lib;
  const { ctx, page, errors } = await open('/radio/');
  await page.route('**/api/live/radio.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(live) }));
  await page.reload();
  await page.click('#open');
  await page.waitForSelector('#reset:not([hidden])');
  const id = lib.picks[0];
  live = { ...lib, stations: lib.stations.map((s) => s.id === id ? { ...s, freq: 107.1 } : s) };
  await page.click('#reset');
  await page.click('#reset');
  await page.waitForFunction((id) => (JSON.parse(localStorage.getItem('mwm-radio') || '{}').stations || []).find((d) => d.cat === id)?.freq === 107.1, id);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('before launch, Kyle’s signed-in radio gets his published picks, and Reset puts them all back', async () => {
  // the Worker's prelaunch gate: the library is only for a request carrying Kyle's login
  const live = { ...lib, picks: [...lib.picks.filter((id) => id !== 'kexp'), 'kexp'] };
  const { ctx, page, errors } = await open('/404.html');
  await ctx.addCookies([{ name: 'CF_Authorization', value: 'kyle', url: mock.base }]);
  const gated = (body) => async (r) => {
    if (!/CF_Authorization=kyle/.test((await r.request().allHeaders()).cookie || '')) return r.fulfill({ status: 404, body: 'Not found' });
    if (body) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(body) });
    return r.continue();
  };
  await page.route('**/api/live/radio.json', gated(live));
  await page.route('**/radio/stations.json', gated(null));
  // a dial from before KEXP was a pick: an old pick on it, nothing else
  await page.evaluate(() => localStorage.setItem('mwm-radio', JSON.stringify({ seed: 3, seen: ['groovesalad'], stations: [
    { id: 'c:groovesalad', cat: 'groovesalad', name: 'Groove Salad', url: 'https://ice2.somafm.com/groovesalad-128-mp3', freq: 88.5 },
  ] })));
  await page.goto(mock.base + '/radio/');
  await page.click('#open');
  await page.waitForSelector('#reset:not([hidden])');
  await page.click('#stations li .rm');
  await page.click('#reset'); await page.click('#reset');
  const want = live.picks.map((id) => lib.stations.find((s) => s.id === id).name).sort();
  assert.deepEqual(await names(page), want);
  assert.ok(want.includes('KEXP'));
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('the studio publishes the spots Kyle moved on his radio', async () => {
  const { ctx, page, errors } = await open('/radio/');
  await page.click('#open');
  await page.waitForSelector('#reset:not([hidden])');
  const [a, b] = lib.picks;
  await page.waitForFunction(() => localStorage.getItem('mwm-radio'));
  await page.evaluate(([a, b]) => {
    const st = JSON.parse(localStorage.getItem('mwm-radio'));
    for (const d of st.stations) { if (d.cat === a) d.freq = 100.1; if (d.cat === b) d.freq = 101.3; }
    localStorage.setItem('mwm-radio', JSON.stringify(st));
  }, [a, b]);
  let sent = null;
  await page.route('**/studio/api/live/radio', (r) => { sent = JSON.parse(r.request().postData()); r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); });
  await page.goto(mock.base + '/studio/radio/');
  const use = page.getByRole('button', { name: 'Use my radio’s spots' });
  await use.click();
  await use.waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'Publish to site' }).click();
  await page.waitForFunction(() => document.querySelector('.status').textContent === 'Published');
  const freq = (id) => sent.stations.find((s) => s.id === id).freq;
  assert.equal(freq(a), 100.1);
  assert.equal(freq(b), 101.3);
  const other = lib.stations.find((s) => s.id === lib.picks[2]);
  assert.equal(freq(other.id), other.freq, 'the rest stay where they were');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Add your own link: a station’s website finds its stream', async () => {
  const { ctx, page } = await open('/radio/');
  await page.click('#open');
  await page.click('details.own summary');
  await page.fill('#add input[name=url]', 'nowhere.test/page');
  await page.click('#add .pill');
  await page.waitForFunction(() => document.getElementById('err').textContent);
  assert.equal(await page.textContent('#err'), 'No station found at that link.');
  await page.fill('#add input[name=url]', 'station.test/');
  await page.click('#add .pill');
  await page.waitForFunction(() => !document.getElementById('list').open);
  // saving waits 300 ms after the last change: wait for the station, not for a while
  const st = await page.waitForFunction(() => (JSON.parse(localStorage.getItem('mwm-radio') || '{}').stations || [])
    .find((s) => s.name === 'Station Test')).then((h) => h.jsonValue());
  assert.equal(st.url, 'https://stream.station.test/live.mp3');
  await ctx.close();
});

test('Search all stations adds one to the dial', async () => {
  const { ctx, page } = await open('/radio/');
  let asked = '';
  await page.route('**/api/radio/search?*', (r) => {
    asked = new URL(r.request().url()).searchParams.get('q');
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ stations: [{ name: 'Bluegrass Test', url: 'https://bg.test/live', where: 'Vermont', genre: 'bluegrass' }] }) });
  });
  await page.click('#open');
  await page.fill('#q', 'bluegrass');
  await page.waitForSelector('#library li .plus');
  assert.equal(asked, 'bluegrass');
  assert.ok(await page.isHidden('#genres'));
  await page.click('#library li .plus');
  await page.waitForSelector('#library li .have');
  assert.ok((await names(page)).includes('Bluegrass Test'));
  await page.fill('#q', '');
  await page.waitForSelector('#genres:not([hidden])');
  await ctx.close();
});

test('The kids’ radio plays only stations marked for kids', async () => {
  const live = {
    genres: ['Classical', 'Jazz'],
    picks: ['a', 'b'],
    stations: [
      { id: 'a', name: 'Kid Classical', genre: 'Classical', url: 'https://a.test/s', kids: true },
      { id: 'b', name: 'Grown Jazz', genre: 'Jazz', url: 'https://b.test/s' },
      { id: 'c', name: 'Kid Jazz', genre: 'Jazz', url: 'https://c.test/s', kids: true },
    ],
  };
  // set up on another page of the site: the radio saves its own dial as it leaves
  const { ctx, page, errors } = await open('/404.html', { live });
  // a station left on this dial from before it was taken off the kids' list goes
  await page.evaluate(() => localStorage.setItem('mwm-radio-kids', JSON.stringify({ seed: 3, seen: ['a', 'b', 'c'], stations: [
    { id: 'c:b', cat: 'b', name: 'Grown Jazz', url: 'https://b.test/s', freq: 95 },
    { id: 'u1', name: 'Own', url: 'https://own.test/s', freq: 97 },
  ] })));
  await page.goto(mock.base + '/radio/kids/');
  await page.click('#open');
  await page.waitForSelector('#reset:not([hidden])');
  assert.deepEqual(await names(page), []);
  assert.equal(await page.$('#add'), null);
  assert.equal(await page.$('#q'), null);
  const tabs = await page.$$eval('#genres button', (l) => l.map((b) => b.textContent));
  assert.deepEqual(tabs, ['Mr. Washburn’s picks', 'Classical', 'Jazz']);
  const lib = await page.$$eval('#library b', (l) => l.map((b) => b.textContent));
  assert.deepEqual(lib, ['Kid Classical', 'Kid Jazz']);
  await page.click('#reset'); await page.click('#reset');
  assert.deepEqual(await names(page), ['Kid Classical', 'Kid Jazz']);
  assert.equal(await page.textContent('#reset'), 'Reset to Mr. Washburn’s picks');
  // the grown-ups' dial is its own
  await page.goto(mock.base + '/radio/');
  await page.click('#open');
  await page.waitForSelector('#reset:not([hidden])');
  assert.deepEqual(await names(page), ['Grown Jazz', 'Kid Classical']);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('a fresh kids’ dial gets every kids station', async () => {
  const live = { genres: [], picks: [], stations: [
    { id: 'a', name: 'One', url: 'https://a.test/s', kids: true },
    { id: 'b', name: 'Two', url: 'https://b.test/s' },
  ] };
  const { ctx, page } = await open('/radio/kids/', { live });
  await page.click('#open');
  await page.waitForSelector('#reset:not([hidden])');
  assert.deepEqual(await names(page), ['One']);
  await ctx.close();
});

test('the studio’s Kids mark is kept when published', () => {
  const out = W.radioLibrary({ picks: [], stations: [
    { id: 'a', name: 'A', url: 'https://a.test/s', kids: true },
    { id: 'b', name: 'B', url: 'https://b.test/s', kids: 'yes' },
  ] });
  assert.equal(out.stations[0].kids, true);
  assert.equal('kids' in out.stations[1], false);
});

/* A pretend internet for the finder. */
function net(routes) {
  return async (url) => {
    const r = routes[url];
    if (!r) throw new Error('offline ' + url);
    const res = new Response(r.body ?? '', { status: r.status || 200, headers: r.headers || {} });
    Object.defineProperty(res, 'url', { value: r.final || url });
    return res;
  };
}

test('radioFind: a page, a playlist, a stream, and a podcast file that isn’t one', async () => {
  const f = net({
    'https://station.test/': { headers: { 'Content-Type': 'text/html' }, body: '<title>WTST | Home</title><a href="https://cdn.test/2026/11/26/episode.mp3">ep</a><audio src="https://live.test/stream?listenerid=9"></audio>' },
    'https://cdn.test/2026/11/26/episode.mp3': { headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': '1000' } },
    'https://live.test/stream?listenerid=9': { headers: { 'Content-Type': 'audio/mpeg' } },
    'https://x.test/a.pls': { headers: { 'Content-Type': 'audio/x-scpls' }, body: '[playlist]\nFile1=http://ice.test/s\n' },
    'https://ice.test/s': { headers: { 'icy-name': 'Ice' } },
    'https://file.test/song.mp3': { headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': '500' } },
  });
  assert.deepEqual(await W.radioFind('https://station.test/', f), { url: 'https://live.test/stream?listenerid=9', name: 'WTST' });
  assert.deepEqual(await W.radioFind('http://x.test/a.pls', f), { url: 'https://ice.test/s', name: '' });
  assert.equal(await W.radioFind('https://file.test/song.mp3', f), null);
  assert.equal(await W.radioFind('javascript:alert(1)', f), null);
});

test('radioSearch leaves out adult stations and other listeners’ ids', async () => {
  const st = (o) => ({ stationuuid: o.name, countrycode: 'US', clickcount: 1, tags: '', ...o });
  const f = async (url) => {
    const by = new URL(url).searchParams.has('name') ? 'name' : 'tag';
    const list = by === 'name' ? [
      st({ name: 'Jazz Lounge', url: 'https://j.test/s?listenerid=42' }),
      st({ name: 'Erotica Lounge', url: 'https://e.test/s', tags: 'jazz' }),
      st({ name: 'Jazz Playlist', url: 'https://p.test/s.pls' }),
    ] : [st({ name: 'Late Jazz', url: 'https://l.test/s', tags: 'jazz,adult contemporary' })];
    return new Response(JSON.stringify(list), { headers: { 'Content-Type': 'application/json' } });
  };
  const out = await W.radioSearch('jazz', f);
  assert.deepEqual(out.map((s) => s.url), ['https://j.test/s', 'https://l.test/s'], 'adult contemporary is just soft pop');
});
