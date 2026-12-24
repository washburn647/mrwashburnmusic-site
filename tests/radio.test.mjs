/* Radio (radio/): the grown-ups' radio and the kids' radio (radio/kids/), and the Worker's side
   of them (radioFind, radioSearch, radioLibrary in worker/index.js).
   - Reset to Kyle's picks puts his picks back on the dial, and only them, after a second tap.
   - A station's website or playlist finds its stream; search reaches the big directory.
   - The kids' radio plays only stations marked for kids: no search, no links of your own. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register, createRequire } from 'node:module';
import { startMock, fixed } from './mock-server.mjs';

register('./cf-loader.mjs', import.meta.url);
const W = await import('../worker/index.js');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const lib = fixed('radio/stations.json');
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
  // off the radio first: it saves its dial a moment after a change, over what's written here
  await page.goto(mock.base + '/404.html');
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

/* What's on: the song, its artist and album, when the station says (radioNow in worker/index.js,
   radio/now.js), and nothing a student shouldn't read. */
const Now = await import('../radio/now.js');

// an Icecast stream that puts its title after every `every` bytes of sound
function icy(title, every = 32) {
  const meta = new TextEncoder().encode(`StreamTitle='${title}';`);
  const blocks = Math.ceil(meta.length / 16);
  const body = new Uint8Array(every + 1 + blocks * 16 + 50);
  body[every] = blocks;
  body.set(meta, every + 1);
  return { headers: { 'Content-Type': 'audio/mpeg', 'icy-metaint': String(every) }, body };
}

test('radioNow reads a stream’s title, and a station’s own list for the album', async () => {
  const f = net({
    'https://ice.test/live': icy('Becky Buller - A Hazy Shade of Winter'),
    'https://ice.test/plain': icy('Ludwig van Beethoven - Für Elise'),
    'https://ice.test/ad': icy('Radio Swiss Jazz - www.radioswissjazz.ch'),
    'https://ice.test/quiet': { headers: { 'Content-Type': 'audio/mpeg' } },
    'https://somafm.com/songs/groovesalad.json': { body: JSON.stringify({ songs: [{ title: 'Almseemorgen', artist: 'Thomas Lemmer', album: 'Tiefschneegipfel' }] }) },
    'https://api.radioparadise.com/api/now_playing?chan=1': { body: JSON.stringify({ artist: 'Pink Floyd', title: 'If', album: 'Atom Heart Mother', cover: 'x' }) },
    'https://api.kexp.org/v2/plays/?limit=1': { body: JSON.stringify({ results: [{ play_type: 'airbreak' }] }) },
  });
  assert.deepEqual(await W.radioNow('https://ice.test/live', f), { title: 'A Hazy Shade of Winter', artist: 'Becky Buller' });
  assert.deepEqual(await W.radioNow('http://ice.test/plain', f), { title: 'Für Elise', artist: 'Ludwig van Beethoven' });
  assert.deepEqual(await W.radioNow('https://ice.test/ad', f), {}, 'the station’s web address is no song');
  assert.deepEqual(await W.radioNow('https://ice.test/quiet', f), {});
  assert.deepEqual(await W.radioNow('https://ice2.somafm.com/groovesalad-128-mp3', f), { title: 'Almseemorgen', artist: 'Thomas Lemmer', album: 'Tiefschneegipfel' });
  assert.deepEqual(await W.radioNow('https://stream.radioparadise.com/mellow-128', f), { title: 'If', artist: 'Pink Floyd', album: 'Atom Heart Mother' });
  assert.deepEqual(await W.radioNow('https://kexp.streamguys1.com/kexp160.aac', f), {}, 'the DJ between songs');
  assert.deepEqual(await W.radioNow('javascript:alert(1)', f), {});
});

test('a song with a rude word, an explicit mark or a starred-out word shows nothing', () => {
  const rot = (s) => s.replace(/[A-Z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 66 + 26) % 26) + 65));
  for (const t of ['GVDL', 'TIJUUZ', 'NPUIFSGVDLFS', 'CJUDIFT']) {
    const word = rot(t).toLowerCase();
    assert.deepEqual(Now.cleanNow({ title: 'Song ' + word, artist: 'Band' }), {}, t);
    assert.deepEqual(Now.cleanNow({ title: 'Song', artist: 'The ' + word + ' band' }), {}, t);
    assert.deepEqual(Now.cleanNow({ title: 'Song', artist: 'Band', album: word.toUpperCase() }), {}, t);
  }
  assert.deepEqual(Now.cleanNow({ title: 'Song (Explicit)', artist: 'Band' }), {});
  assert.deepEqual(Now.cleanNow({ title: 'F**k It', artist: 'Band' }), {});
  // and the words that only look like one stay
  for (const t of ['Passacaglia in C minor', 'Push It', 'Class of ’59', 'Hoedown', 'Classical Gas']) {
    assert.equal(Now.cleanNow({ title: t, artist: 'Band' }).title, t);
  }
});

test('the radios show what’s on under the station, and nothing for a station that says nothing', async () => {
  const mp3 = fs.readFileSync(new URL('../library/audio/bach-goldberg-var-5.mp3', import.meta.url));
  for (const path of ['/radio/', '/radio/kids/']) {
    const live = { genres: ['Classical'], picks: ['a', 'b'], stations: [
      { id: 'a', name: 'Kid Classical', genre: 'Classical', url: 'https://a.test/s', freq: 90.1, kids: true },
      { id: 'b', name: 'Quiet Classical', genre: 'Classical', url: 'https://b.test/s', freq: 95.1, kids: true },
    ] };
    const { ctx, page, errors } = await open(path, { live });
    await page.route(/^https:\/\/[ab]\.test\//, (r) => r.fulfill({ contentType: 'audio/mpeg', body: mp3, headers: { 'Access-Control-Allow-Origin': '*' } }));
    const asked = [];
    await page.route('**/api/radio/now?*', (r) => {
      const u = new URL(r.request().url()).searchParams.get('u');
      asked.push(u);
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(u === 'https://a.test/s'
        ? { title: 'Spring', artist: 'Antonio Vivaldi', album: 'The Four Seasons' } : { title: 'Quiet Classical' }) });
    });
    await page.click('#power');
    await page.click('#open');
    await page.click('#stations li:nth-child(1) .go');
    await page.waitForFunction(() => document.getElementById('now').title);
    assert.equal(await page.getAttribute('#now', 'title'), 'Spring · Antonio Vivaldi · The Four Seasons');
    assert.equal(await page.textContent('#now b'), 'Spring');
    assert.deepEqual(asked, ['https://a.test/s']);
    // the next station gives only its own name: that's no song
    await page.click('#up');
    await page.waitForFunction(() => document.getElementById('name').textContent === 'Quiet Classical');
    await page.waitForFunction(() => document.getElementById('now').title === '');
    await page.waitForFunction(() => document.getElementById('now').textContent === '');
    await page.click('#power');
    assert.equal(await page.textContent('#now'), '');
    assert.deepEqual(errors, []);
    await ctx.close();
  }
});

/* Profiles: a dial kept under a name, loaded again later, and shared as a link that puts it in
   another device's list. The kids' radio takes only its own library's stations from a link. */
test('a profile is saved, loaded back, and shared as a link to another device', async () => {
  const { ctx, page, errors } = await open('/radio/');
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: mock.base });
  await page.click('#open');
  await page.waitForSelector('#reset:not([hidden])');
  // a link of my own on the dial, then the dial saved as "Morning"
  await page.click('details.own summary');
  await page.fill('#add input[name=url]', 'https://station.test/');
  await page.fill('#add input[name=freq]', '101.1');
  await page.click('#add .pill');
  await page.click('[data-skin="eighties"]');
  await page.click('#open');
  const morning = (await names(page));
  await page.fill('#saveProf input', 'Morning');
  await page.click('#saveProf .pill');
  assert.deepEqual(await page.$$eval('#profiles b', (l) => l.map((b) => b.textContent)), ['Morning']);
  // change the dial, then Load puts it back, look and all
  await page.click('#reset'); await page.click('#reset');
  assert.notDeepEqual(await names(page), morning);
  await page.click('#profiles .load');
  assert.deepEqual(await names(page), morning);
  assert.equal(await page.getAttribute('body', 'data-skin'), 'eighties');
  // Share copies a link
  await page.click('#profiles .share');
  await page.waitForFunction(() => document.querySelector('#profiles .share').textContent === 'Copied');
  const link = await page.evaluate(() => navigator.clipboard.readText());
  assert.match(link, /\/radio\/#p=[\w-]+$/);
  assert.deepEqual(errors, []);
  await ctx.close();

  // another device: the link puts Morning in its list, and Load gives the same dial
  const other = await open('/radio/');
  await other.page.goto(link.replace(/^https?:\/\/[^/]+/, mock.base));
  await other.page.waitForSelector('#profiles li.new');
  assert.equal(await other.page.evaluate(() => location.hash), '');
  await other.page.click('#profiles .load');
  assert.deepEqual(await names(other.page), morning);
  const own = await other.page.waitForFunction(() => (JSON.parse(localStorage.getItem('mwm-radio') || '{}').stations || [])
    .find((s) => s.name === 'Station Test')).then((h) => h.jsonValue());
  assert.equal(own.url, 'https://stream.station.test/live.mp3');
  assert.equal(own.freq, 101.1);
  assert.deepEqual(other.errors, []);
  await other.ctx.close();
});

test('a link on the kids’ radio loads only stations from the kids’ library', async () => {
  const live = { genres: ['Classical'], picks: ['a'], stations: [
    { id: 'a', name: 'Kid Classical', genre: 'Classical', url: 'https://a.test/s', kids: true },
    { id: 'b', name: 'Grown Jazz', genre: 'Classical', url: 'https://b.test/s' },
  ] };
  const p = { n: 'Ours', k: 'atomic', s: [{ f: 92.1, c: 'a', n: 'Renamed', u: 'https://evil.test/s' }, { f: 94.1, c: 'b' }, { f: 96.1, u: 'https://own.test/s', n: 'Own' }] };
  const t = 'j' + Buffer.from(JSON.stringify(p)).toString('base64url');
  const { ctx, page, errors } = await open('/radio/kids/', { live });
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('mwm-radio-kids') || '{}').seen);
  await page.goto(mock.base + '/radio/kids/#p=' + t);
  await page.waitForSelector('#profiles li.new');
  await page.click('#profiles .load');
  const st = await page.waitForFunction(() => {
    const l = JSON.parse(localStorage.getItem('mwm-radio-kids')).stations;
    return l.some((s) => s.freq === 92.1) && l;
  }).then((h) => h.jsonValue());
  assert.deepEqual(st.map((s) => [s.name, s.url, s.freq]), [['Kid Classical', 'https://a.test/s', 92.1]]);
  assert.equal(await page.getAttribute('body', 'data-skin'), 'atomic');
  assert.deepEqual(errors, []);
  await ctx.close();
});

/* Phones. Safari (and every browser on an iPhone) plays a live stream sent through Web Audio at
   full volume, whatever the mix says, and lets a player made outside a tap play only muted: so
   there each station gets a plain player made in a tap, muted unless it's the one being heard. */
const STATIONS = [
  { id: 'a', name: 'Alpha', genre: 'Classical', url: 'https://a.test/s', freq: 90.1 },
  { id: 'b', name: 'Bravo', genre: 'Classical', url: 'https://b.test/s', freq: 90.5 },
  { id: 'c', name: 'Charlie', genre: 'Classical', url: 'https://c.test/s', freq: 91.3 },
  { id: 'd', name: 'Delta', genre: 'Classical', url: 'https://d.test/s', freq: 95.1 },
];
const MP3 = fs.readFileSync(new URL('../library/audio/bach-goldberg-var-5.mp3', import.meta.url));

// Safari on an iPhone, as far as the radio can tell, and a count of the players being heard
function iPhone() {
  Object.defineProperty(Navigator.prototype, 'vendor', { get: () => 'Apple Computer, Inc.' });
  Object.defineProperty(HTMLMediaElement.prototype, 'volume', { get: () => 1, set: () => {} });
  AudioContext.prototype.createMediaElementSource = function () { window.routed = (window.routed || 0) + 1; return this.createGain(); };
  const TAPS = new Set(['click', 'touchend', 'keydown']);
  const inTap = () => { const e = window.event; return !!(e && e.isTrusted && TAPS.has(e.type)); };
  window.players = [];
  const Real = window.Audio;
  window.Audio = function (src) { const a = new Real(src); a.free = inTap(); window.players.push(a); return a; };
  window.Audio.prototype = Real.prototype;
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (inTap()) this.free = true;
    if (!this.free && !this.muted) return Promise.reject(new DOMException('Tap first', 'NotAllowedError'));
    return play.call(this);
  };
  const muted = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'muted');
  Object.defineProperty(HTMLMediaElement.prototype, 'muted', { get() { return muted.get.call(this); }, set(v) {
    if (inTap()) this.free = true;
    muted.set.call(this, v);
    if (!v && !this.free && !this.paused) this.pause();
  } });
  window.most = 0;
  setInterval(() => {
    window.heard = window.players.filter((a) => !a.paused && !a.muted && a.readyState >= 2 && a.getAttribute('src')).map((a) => a.src);
    window.most = Math.max(window.most, window.heard.length);
  }, 20);
}

async function phone({ apple = true, stream = () => ({ body: MP3 }) } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  if (apple) await ctx.addInitScript(iPhone);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/^https:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await page.route('**/api/live/radio.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ genres: ['Classical'], picks: STATIONS.map((s) => s.id), stations: STATIONS }) }));
  await page.route('**/api/radio/now?*', (r) => r.fulfill({ contentType: 'application/json', body: '{}' }));
  const asked = [];
  await page.route(/^https:\/\/[a-d]\.test\//, (r) => {
    asked.push(r.request().url());
    const s = stream(r.request().url());
    return s ? r.fulfill({ contentType: 'audio/mpeg', headers: { 'Access-Control-Allow-Origin': '*' }, ...s }) : r.abort();
  });
  await page.goto(mock.base + '/404.html');
  await page.evaluate((list) => localStorage.setItem('mwm-radio', JSON.stringify({ seed: 3, seen: list.map((s) => s.id), freq: 90.1,
    stations: list.map((s) => ({ id: 'c:' + s.id, cat: s.id, name: s.name, url: s.url, freq: s.freq })) })), STATIONS);
  await page.goto(mock.base + '/radio/');
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  // a finger along the dial, from one frequency to another, then let go
  const slide = async (from, to) => {
    const r = await page.locator('#scale').boundingBox();
    const x = (f) => r.x + (f - 87.5) / 20.5 * r.width, y = r.y + r.height / 2;
    await touch('touchStart', x(from), y);
    const n = Math.ceil(Math.abs(to - from) / 0.2);
    for (let i = 1; i <= n; i++) { await touch('touchMove', x(from + (to - from) * i / n), y); await page.waitForTimeout(20); }
    await touch('touchEnd');
  };
  return { ctx, page, errors, asked, slide };
}
const heard = (page, url) => page.waitForFunction((u) => window.heard && window.heard.length === 1 && window.heard[0] === u, url);

test('on an iPhone one station plays at a time, by the buttons or by a finger on the dial', async () => {
  const { ctx, page, errors, slide } = await phone();
  await page.tap('#power');
  // the stations either side load too, ready to tune: give them time to start
  await page.waitForFunction(() => window.players.filter((a) => a.readyState >= 2).length >= 3);
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.most), 1, 'one station at a time');
  await heard(page, 'https://a.test/s');
  await page.tap('#up');
  await page.waitForFunction(() => document.getElementById('name').textContent === 'Bravo');
  await heard(page, 'https://b.test/s');
  // Delta wasn't loaded yet: its player comes in during the slide, with no tap to start it
  await slide(90.5, 95.4);
  await page.waitForFunction(() => document.getElementById('freq').textContent === '95.1');   // let go near a station, it lands on it
  await heard(page, 'https://d.test/s');
  assert.equal(await page.evaluate(() => window.most), 1, 'never two at once');
  assert.equal(await page.evaluate(() => window.routed || 0), 0);
  assert.ok(await page.isHidden('#vol'), 'the phone’s own buttons are its volume');
  // the phone pauses it (headphones out, a call): the radio goes off, static and all
  await page.evaluate(() => window.players.find((a) => a.src === 'https://d.test/s' && !a.paused).pause());
  await page.waitForFunction(() => document.getElementById('power').getAttribute('aria-pressed') === 'false');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('a finger letting go near a station lands on it; a mouse stays where it lets go', async () => {
  const { ctx, page, errors, slide } = await phone({ apple: false });
  assert.ok(await page.isVisible('#vol'));
  await page.tap('#power');
  await slide(90.1, 91.6);
  await page.waitForFunction(() => document.getElementById('freq').textContent === '91.3');
  await page.waitForFunction(() => document.getElementById('name').textContent === 'Charlie');
  // out where nothing comes in, it rests on the nearest tenth
  await slide(91.3, 93.2);
  await page.waitForFunction(() => document.getElementById('freq').textContent === '93.2');
  const r = await page.locator('#scale').boundingBox();
  const x = (f) => r.x + (f - 87.5) / 20.5 * r.width, y = r.y + r.height / 2;
  await page.mouse.move(x(93.2), y);
  await page.mouse.down();
  await page.mouse.move(x(94.8), y, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(500);
  assert.equal(await page.textContent('#freq'), '94.8');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('a stream that stops comes back by itself; one that never plays shows No signal', async () => {
  // a second of sound, then the station's server lets go
  const wav = Buffer.alloc(44 + 8000);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + 8000, 4); wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(8000, 28); wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write('data', 36); wav.writeUInt32LE(8000, 40);
  wav.fill(128, 44);
  for (const apple of [false, true]) {
    const { ctx, page, errors, asked } = await phone({ apple, stream: (u) => (u.startsWith('https://a.') ? { body: wav, contentType: 'audio/wav' } : u.startsWith('https://b.') ? null : { body: MP3 }) });
    await page.tap('#power');
    await page.waitForFunction(() => document.getElementById('name').textContent === 'Alpha');
    const opened = () => asked.filter((u) => u.startsWith('https://a.')).length;
    for (let i = 0; i < 100 && opened() < 2; i++) await page.waitForTimeout(100);
    assert.ok(opened() >= 2, 'opened again after it stopped');
    assert.equal(await page.textContent('#name'), 'Alpha');
    assert.equal(await page.getAttribute('#power', 'aria-pressed'), 'true', 'the end of a stream is no pause');
    await page.tap('#up');
    await page.waitForFunction(() => document.getElementById('name').textContent === 'No signal', null, { timeout: 15000 });
    assert.deepEqual(errors, []);
    await ctx.close();
  }
});
