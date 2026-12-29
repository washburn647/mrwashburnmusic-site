/* Song Burner in a real browser (Chromium, through Playwright), against mock-server.mjs. Covers
   what has broken before: saves lost during a sync, number-like titles, shared computers,
   failed saves, lyrics search, the dashboard feed, links, and text from a library showing as
   text. Every test starts in a fresh browser profile, signed in as t@example.com. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

let browser, mock;
before(async () => {
  mock = await startMock();
  browser = await chromium.launch();
});
after(async () => {
  await browser.close();
  await mock.close();
});

const SEC = [{ type: 'verse', lines: [{ c: null, t: 'one two three four' }, { c: null, t: 'five six seven eight' }] },
  { type: 'chorus', lines: [{ c: null, t: 'la la la la' }] }];

/** A fresh profile on the app. signedIn: as the gate lets testers in. */
async function open({ signedIn = true } = {}) {
  mock.reset();
  const ctx = await browser.newContext();
  if (signedIn) {
    await ctx.addInitScript(() => {
      if (!sessionStorage.getItem('t-init')) {
        sessionStorage.setItem('t-init', '1');
        localStorage.setItem('sb-account', JSON.stringify({ email: 't@example.com', lastSync: 0 }));
      }
    });
  }
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(mock.base + '/songburner/');
  await page.waitForFunction(() => window.google && google.script && google.script.run);
  await page.waitForTimeout(800);
  return { ctx, page, errors };
}

const call = (page, action, params) => page.evaluate(([action, params]) => new Promise((res) =>
  google.script.run
    .withSuccessHandler((o) => res(JSON.parse(o)))
    .withFailureHandler((e) => res({ ok: false, error: String((e && e.message) || e) }))
    .apiCall(JSON.stringify({ action, params }))), [action, params]);
const titles = async (page) => (await call(page, 'init', {})).data.songs.map((s) => s.title).sort();
const addSong = (page, title, extra = {}) => call(page, 'saveSong', { song: { title, artist: 'x', sections: SEC, listIds: [], ...extra } });
const sync = (page) => page.evaluate(() => SongBurnerHost.cloud.syncNow());

test('titles and artists that look like numbers stay text, and the filter works', async () => {
  const { ctx, page, errors } = await open({ signedIn: false });
  for (const [t, a] of [['1979', 'Smashing Pumpkins'], ['22', 'Taylor Swift'], ['Down', '311'], ['True', 'Band'], ['007', 'Bond']]) {
    await addSong(page, t, { artist: a });
  }
  const songs = (await call(page, 'init', {})).data.songs;
  for (const s of songs) {
    assert.equal(typeof s.title, 'string');
    assert.equal(typeof s.artist, 'string');
  }
  assert.deepEqual(songs.map((s) => s.title).sort(), ['007', '1979', '22', 'Down', 'True']);
  await page.reload();
  await page.waitForTimeout(800);
  await page.getByText('Pantry', { exact: true }).last().click();
  await page.locator('input').first().fill('s');
  await page.waitForTimeout(300);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('no save is lost while syncs run alongside', async () => {
  const { ctx, page } = await open();
  mock.state.delay = 15;
  const N = 40;
  await page.evaluate(async ([SEC, N]) => {
    const call = (a, params) => new Promise((res) => google.script.run.withSuccessHandler(res).apiCall(JSON.stringify({ action: a, params })));
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < N; i++) {
      const s = SongBurnerHost.cloud.syncNow().catch(() => {});
      await wait(10 + Math.random() * 45);
      await call('saveSong', { song: { title: 'S' + i, artist: 'x', sections: SEC, listIds: [] } });
      await s;
    }
    await SongBurnerHost.cloud.syncNow();
  }, [SEC, N]);
  // a backup taken while a save lands keeps it too
  await page.evaluate(async (SEC) => {
    const b = SongBurnerHost.exportBackup();
    await new Promise((res) => google.script.run.withSuccessHandler(res).apiCall(JSON.stringify({ action: 'saveSong', params: { song: { title: 'During backup', artist: 'x', sections: SEC, listIds: [] } } })));
    await b;
  }, SEC);
  mock.state.delay = 0;
  await sync(page);
  await page.reload();
  await page.waitForTimeout(800);
  const have = await titles(page);
  const want = [...Array(N).keys()].map((i) => 'S' + i).concat('During backup');
  assert.deepEqual(want.filter((t) => !have.includes(t)), [], 'missing on the device');
  assert.deepEqual(want.filter((t) => !mock.cloudSongs().includes(t)), [], 'missing in the cloud');
  await ctx.close();
});

test('a shared computer: the next student gets their own songs, never the last one\'s', async () => {
  const { ctx, page } = await open({ signedIn: false });
  const signIn = async (email) => {
    mock.state.who = email;
    await page.evaluate(() => localStorage.setItem('sb-account-signin', '1'));
    await page.goto(mock.base + '/songburner/');
    await page.waitForTimeout(2000);
  };
  await signIn('a@x.org');
  await addSong(page, 'A song');
  await sync(page);
  await addSong(page, 'A last-minute song');
  await page.evaluate(() => SongBurnerHost.cloud.signOut(false));
  await page.waitForTimeout(1200);
  assert.deepEqual(mock.cloudSongs('a@x.org'), ['A last-minute song', 'A song'], 'sign out syncs first');
  await signIn('b@x.org');
  assert.deepEqual(await titles(page), []);
  assert.deepEqual(mock.cloudSongs('b@x.org'), []);
  await addSong(page, 'B song');
  await sync(page);
  await page.evaluate(() => SongBurnerHost.cloud.signOut(false));
  await page.waitForTimeout(1200);
  await signIn('a@x.org');
  assert.deepEqual(await titles(page), ['A last-minute song', 'A song']);
  assert.deepEqual(mock.cloudSongs('b@x.org'), ['B song']);
  const roles = (await call(page, 'init', {})).data.lists.map((l) => l.role).filter(Boolean).sort();
  assert.deepEqual(roles, ['back', 'front'], 'one Front and one Back Burner');
  await ctx.close();
});

test('a save the device refuses can be sent again, and is kept once', async () => {
  const { ctx, page } = await open({ signedIn: false });
  const id = (await addSong(page, 'Song')).data.id;
  const out = await page.evaluate(async (songId) => {
    const call = (a, params) => new Promise((res) => google.script.run
      .withSuccessHandler((o) => res(JSON.parse(o))).withFailureHandler((e) => res({ ok: false, error: String(e) }))
      .apiCall(JSON.stringify({ action: a, params })));
    const put = IDBObjectStore.prototype.put;
    let once = true;
    IDBObjectStore.prototype.put = function (v, k) {
      if (once && k === 'Attempts') { once = false; throw new DOMException('full', 'QuotaExceededError'); }
      return put.apply(this, arguments);
    };
    const a = { id: 'fixed-run-id1', songId, date: Date.now(), accuracy: 90, totalWords: 9, correctWords: 8,
      mode: 'medium', seconds: 10, device: 'desktop', detail: {}, heat: [] };
    const first = await call('saveAttempt', { attempt: a });
    const second = await call('saveAttempt', { attempt: a });
    IDBObjectStore.prototype.put = put;
    return { first: first.ok !== false, second: second.ok };
  }, id);
  assert.deepEqual(out, { first: false, second: true });
  await page.reload();
  await page.waitForTimeout(800);
  const backup = await page.evaluate(() => SongBurnerHost.exportBackup());
  assert.equal(backup.tabs.Attempts.slice(1).filter((r) => String(r[0]) === 'fixed-run-id1').length, 1);
  await ctx.close();
});

test('lyrics search waits without freezing the page, and only for signed-in testers', async () => {
  const { ctx, page } = await open();
  const asked = [];
  await ctx.route('https://lrclib.net/**', async (route) => {
    asked.push(new URL(route.request().url()).pathname);
    await new Promise((r) => setTimeout(r, 700));
    if (route.request().url().includes('/api/get')) return route.fulfill({ status: 404, body: '{}' });
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify([{ trackName: 'Song', artistName: 'Band', plainLyrics: 'line one\nline two\n\nline three\nline four' }]) });
  });
  await ctx.route('https://api.lyrics.ovh/**', (route) => { asked.push('ovh'); return route.fulfill({ status: 404, body: '{}' }); });
  const r = await page.evaluate(async (SEC) => {
    const call = (a, params) => new Promise((res) => google.script.run.withSuccessHandler((o) => res(JSON.parse(o))).apiCall(JSON.stringify({ action: a, params })));
    let ticks = 0;
    const iv = setInterval(() => ticks++, 50);
    const search = call('fetchLyrics', { title: 'Song', artist: 'Band' });
    await new Promise((r) => setTimeout(r, 100));
    const t = performance.now();
    await call('saveSong', { song: { title: 'Saved during search', artist: 'x', sections: SEC, listIds: [] } });
    const saveMs = performance.now() - t;
    const found = await search;
    clearInterval(iv);
    return { ok: found.ok, sections: found.ok && found.data.sections.length, ticks, saveMs };
  }, SEC);
  assert.equal(r.ok, true);
  assert.equal(r.sections, 2);
  assert.ok(r.ticks > 15, 'the page kept running: ' + r.ticks);
  assert.ok(r.saveMs < 500, 'a save did not wait for the search: ' + r.saveMs);
  assert.deepEqual(asked, ['/api/get', '/api/search'], 'one lookup at a time, none after a hit');
  await page.getByText('Add', { exact: true }).last().click();
  await page.waitForTimeout(400);
  assert.equal(await page.locator('#findLyrics').isVisible(), true);
  await ctx.close();

  const out = await open({ signedIn: false });
  await out.page.getByText('Add', { exact: true }).last().click();
  await out.page.waitForTimeout(400);
  for (const id of ['#findLyrics', '#ytFind', '#spFind']) assert.equal(await out.page.locator(id).isVisible(), false, id);
  const blocked = await call(out.page, 'fetchLyrics', { title: 'Song', artist: 'Band' });
  assert.equal(blocked.ok, false);
  await out.ctx.close();
});

test('song titles go to the dashboard feed only when it is on', async () => {
  const { ctx, page } = await open();
  await page.evaluate(() => { localStorage.removeItem('sb-dash-off'); localStorage.removeItem('sb-dash-on'); });
  await addSong(page, 'Dash');
  let from = mock.state.log.length;
  await sync(page);
  await page.waitForTimeout(500);
  let dash = mock.state.log.slice(from).filter((l) => l.p.endsWith('/dashboard'));
  assert.deepEqual(dash.map((l) => [l.probe, l.n]), [['1', 2]]);
  mock.state.dashOn = true;
  await page.evaluate(() => localStorage.removeItem('sb-dash-off'));
  await addSong(page, 'Dash 2');
  from = mock.state.log.length;
  await sync(page);
  await page.waitForTimeout(500);
  dash = mock.state.log.slice(from).filter((l) => l.p.endsWith('/dashboard'));
  assert.equal(dash.length, 2);
  assert.ok(dash[1].n > 20 && dash[1].probe === '');
  await ctx.close();
});

test('two open tabs settle down after a change (no sync loop)', async () => {
  const { ctx, page } = await open();
  const p2 = await ctx.newPage();
  await p2.goto(mock.base + '/songburner/');
  await p2.waitForFunction(() => window.google && google.script && google.script.run);
  // Whether a tab is syncing, from its own sync events.
  for (const p of [page, p2]) {
    await p.evaluate(() => {
      window.__syncing = false;
      addEventListener('songburner:sync', (e) => { window.__syncing = e.detail.state === 'syncing'; });
    });
  }
  // Both tabs on a clock the test moves on, so the quiet-time sync (15 s) and a minute after it
  // take no real time.
  await ctx.clock.install();
  await addSong(page, 'One change');
  const sb = () => mock.state.log.filter((l) => l.p.startsWith('/api/songburner/')).length;
  // Settled: no tab syncing, no answer still to come, and no new request for a moment. Not just
  // the moment: on a slow machine a sync's next request can come well after the last one.
  const settle = async () => {
    let n = -1;
    for (const end = Date.now() + 20000; Date.now() < end;) {   // a sync loop never settles: the check below says so
      const syncing = (await Promise.all([page, p2].map((p) => p.evaluate(() => window.__syncing)))).some(Boolean);
      if (!syncing && !mock.state.busy && n === sb()) return;
      n = sb();
      await page.waitForTimeout(300);
    }
  };
  await settle();                  // each tab's own sync as it opened
  const before = sb();
  await page.clock.runFor(17000); // the quiet-time sync fires at 15 s
  await settle();
  assert.ok(sb() > before, 'the change synced');
  const from = mock.state.log.length;
  for (let i = 0; i < 4; i++) { await page.clock.runFor(16000); await settle(); }
  const late = mock.state.log.slice(from).filter((l) => l.p.startsWith('/api/songburner/'));
  assert.deepEqual(late, []);
  await ctx.close();
});

test('text from a library shows as text, and only web addresses become links', async () => {
  const { ctx, page, errors } = await open({ signedIn: false });
  const X = (n) => '<b class="inj">' + n + '</b>"\'';
  const lists = (await call(page, 'init', {})).data.lists;
  const front = lists.find((l) => l.role === 'front');
  const list = (await call(page, 'createList', { name: 'List ' + X('list') })).data;
  const sec = [{ type: 'verse', lines: [{ c: 'G' + X('chord'), t: 'one ' + X('lyric') + ' two' }] }, ...SEC];
  await addSong(page, 'Title ' + X('t'), { artist: 'Artist ' + X('a'), meta: ['Key ' + X('m')], sections: sec,
    listIds: [front.id, list.id], youtube: 'javascript:alert(1)', spotify: 'https://open.spotify.com/track/1' });
  await page.reload();
  await page.waitForTimeout(800);
  for (const tab of ['Front', 'Back', 'Pantry', 'Insights']) {
    await page.getByText(tab, { exact: true }).last().click();
    await page.waitForTimeout(400);
    assert.equal(await page.locator('.inj').count(), 0, tab);
  }
  await page.getByText('Pantry', { exact: true }).last().click();
  await page.getByText('Title ', { exact: false }).first().click();
  await page.waitForTimeout(700);
  assert.equal(await page.locator('.inj').count(), 0, 'song page');
  const links = await page.locator('.link-chip').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  assert.deepEqual(links, ['https://open.spotify.com/track/1']);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('both Scramble games set words or lines missing as a percentage range', async () => {
  const { ctx, page, errors } = await open();
  const games = async () => (await call(page, 'init', {})).data.settings.games;
  let g = await games();
  for (const id of ['wordScramble', 'lineScramble']) {
    for (const lv of ['easy', 'medium', 'hard']) {
      assert.ok(Array.isArray(g[id][lv].missPct), `${id} ${lv} has a missPct range`);
      assert.equal(g[id][lv].missN, undefined, `${id} ${lv} has no count left`);
    }
  }
  assert.deepEqual(g.wordScramble.hard.missPct, [40, 50]);
  // A range sets, comes back ordered, and nothing past 99% is taken
  let r = await call(page, 'setSettings', { settings: { games: { wordScramble: { hard: { missPct: [50, 40] } },
    lineScramble: { easy: { missPct: [30, 120] } } } } });
  assert.equal(r.ok, true);
  g = await games();
  assert.deepEqual(g.wordScramble.hard.missPct, [40, 50]);
  assert.deepEqual(g.lineScramble.easy.missPct, [10, 20], 'an out-of-range value falls back');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('a first open with a slow engine file still starts (iPhone home screen)', async () => {
  mock.reset();
  const ctx = await browser.newContext();
  await ctx.route('**/songburner/engine.js*', async (route) => {
    const res = await route.fetch();
    await new Promise((r) => setTimeout(r, 1500));
    await route.fulfill({ response: res });
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(mock.base + '/songburner/');
  await page.waitForFunction(() => window.google && google.script && google.script.run, null, { timeout: 10000 });
  assert.equal(await page.evaluate(() => document.body.innerText.indexOf('could not') >= 0), false);
  assert.equal((await addSong(page, 'After a slow start')).ok, true);
  assert.deepEqual(await titles(page), ['After a slow start']);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('a first open on a phone on its side or a zoomed-in page shows Add a song and Restore a backup above the tab bar', async () => {
  for (const [width, height] of [[844, 390], [667, 375], [640, 400], [740, 360], [390, 844]]) {
    mock.reset();
    const ctx = await browser.newContext({ viewport: { width, height } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(mock.base + '/songburner/');
    await page.waitForSelector('.empty-actions .btn');
    const r = await page.evaluate(() => {
      const tab = document.querySelector('.tabbar').getBoundingClientRect();
      return [...document.querySelectorAll('.empty-actions .btn')].map((b) => [b.textContent, b.getBoundingClientRect().bottom <= tab.top]);
    });
    assert.deepEqual(r, [['Add a song', true], ['Restore a backup', true]], `${width}×${height}`);
    assert.deepEqual(errors, []);
    await ctx.close();
  }
});

test('a way back to the main site: the home button on the tab screens, the back arrow in its spot elsewhere', async () => {
  const { ctx, page, errors } = await open({ signedIn: false });
  assert.equal(await page.locator('#homeBtn').getAttribute('href'), '/');
  assert.ok(await page.locator('#homeBtn').isVisible());
  assert.ok(!(await page.locator('#backBtn').isVisible()));
  await page.click('#settingsBtn');
  await page.waitForTimeout(300);
  assert.ok(!(await page.locator('#homeBtn').isVisible()));
  assert.ok(await page.locator('#backBtn').isVisible());
  await page.click('#backBtn');
  await page.waitForTimeout(300);
  assert.ok(await page.locator('#homeBtn').isVisible());
  // The gate links home too.
  await page.goto(mock.base + '/songburner/gate/');
  assert.equal(await page.locator('.links a').first().getAttribute('href'), '/');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('a long line in a typing quiz wraps on a phone, with the letters still under the typing', async () => {
  mock.reset();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await ctx.addInitScript(() => {
    if (!sessionStorage.getItem('t-init')) {
      sessionStorage.setItem('t-init', '1');
      localStorage.setItem('sb-account', JSON.stringify({ email: 't@example.com', lastSync: 0 }));
    }
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(mock.base + '/songburner/');
  await page.waitForFunction(() => window.google && google.script && google.script.run);
  const long = 'It rained all night the day I left the weather it was dry';
  const id = (await addSong(page, 'Long Lines', { sections: [{ type: 'verse', lines: [{ c: null, t: long }, { c: null, t: 'short one here' }] }] })).data.id;
  // Every game passed on Easy and the Beginner quiz scored, so the Easy quiz is open.
  const done = ['verseSort', 'lineSort', 'verseOrder', 'lineOrder', 'wordScramble', 'lineScramble', 'wordImpostor', 'lineImpostor']
    .map((mode) => ({ mode, level: 'easy' })).concat([{ mode: 'easy' }]);
  for (const [k, a] of done.entries()) {
    await call(page, 'saveAttempt', { attempt: { songId: id, date: Date.now() - (5 - k / 10) * 864e5, accuracy: 95,
      totalWords: 20, correctWords: 19, detail: { mode: a.mode }, ...a } });
  }
  await page.reload();
  await page.waitForTimeout(800);
  await page.getByText('Pantry', { exact: true }).last().click();
  await page.getByText('Long Lines').first().click();
  await page.getByRole('button', { name: 'Start Quiz', exact: true }).click();
  await page.getByText('Easy', { exact: true }).first().click();
  await page.getByText('Take it for credit').click();
  const box = page.locator('.fillin-input').first();
  await box.click();
  await page.keyboard.type(long);
  const r = await page.evaluate(() => {
    const row = document.querySelector('.fillin-line');
    const mask = row.querySelector('.fillin-mask');
    const input = row.querySelector('.fillin-input');
    return { rowW: row.clientWidth, maskW: mask.scrollWidth, inputW: input.scrollWidth, inputCW: input.clientWidth,
      scrollLeft: input.scrollLeft, rowH: row.clientHeight, maskH: mask.clientHeight, inputSH: input.scrollHeight,
      pageW: document.documentElement.scrollWidth, vw: window.innerWidth };
  });
  assert.ok(r.rowH >= 60, 'the long line takes two rows');
  assert.equal(r.inputSH, r.maskH, 'the typing wraps where the letters do');
  assert.ok(r.inputW <= r.inputCW && r.maskW <= r.rowW && r.scrollLeft === 0, 'nothing scrolls sideways');
  assert.ok(r.pageW <= r.vw, 'the page does not either');
  // Return goes on to the next line rather than breaking this one.
  await page.keyboard.press('Enter');
  assert.equal(await box.inputValue(), long);
  assert.equal(await page.evaluate(() => document.activeElement === document.querySelectorAll('.fillin-input')[1]), true);
  assert.deepEqual(errors, []);
  await ctx.close();
});
