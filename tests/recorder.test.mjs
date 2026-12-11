/* The studio's Recorder (studio/record/): named Recorder; Slide audio's Beats cap stops a take
   on its own and cuts it, and the recording, to exactly that many beats (class/mixer.js), so it
   loops; Miscellaneous keeps named spots for the site, recorded once each, published as
   misc/<id> and played by id (assets/sounds/recordings.js). In Chromium with a fake microphone. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const { capSeconds } = await import('../class/mixer.js');
const { SECTIONS } = await import('../studio/sections.js');

let browser, mock, page;
const errors = [];
const library = new Map();
const media = new Map();
let published = null;

before(async () => {
  mock = await startMock({ headers: true });
  browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.grantPermissions(['microphone'], { origin: mock.base });
  page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  // The class files (Slide audio), as the Worker keeps them. Saves take a moment, as on the real
  // site, so a save landing while the next box is being set is tested (it used to undo that box).
  await page.route('**/studio/api/class/**', async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace('/studio/api/class/', '');
    const json = (x, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(x) });
    if (p === 'state') return json({ library: Object.fromEntries([...library.keys()].map((id) => [id, {}])), plans: {} });
    if (p.startsWith('library/')) {
      const id = decodeURIComponent(p.slice(8));
      if (req.method() === 'PUT') { library.set(id, JSON.parse(req.postData())); await new Promise((r) => setTimeout(r, 120)); return json({ ok: true }); }
      return library.has(id) ? json(library.get(id)) : json({}, 404);
    }
    if (p.startsWith('media/')) {
      if (req.method() === 'PUT') { media.set(p.slice(6), req.postDataBuffer()); return json({ ok: true }); }
      return route.fulfill({ status: 200, contentType: 'audio/mpeg', body: media.get(p.slice(6)) });
    }
    return json({}, 404);
  });
  // Publishing Kyle's voice.
  await page.route('**/studio/api/live/voice/kyle**', async (route) => {
    const req = route.request();
    if (req.method() === 'GET') return route.fulfill({ contentType: 'application/json', body: '{"takes":[]}' });
    if (/\.mp3$/.test(req.url())) return route.fulfill({ contentType: 'application/json', body: '{"ok":true}' });
    published = JSON.parse(req.postData());
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, takes: 1, deleted: 0 }) });
  });
});
after(async () => {
  await browser?.close();
  await mock?.close();
});

test('it is called Recorder', async () => {
  assert.equal(SECTIONS.flatMap((s) => s.tools).find((t) => t.id === 'record').name, 'Recorder');
  await page.goto(mock.base + '/studio/record/');
  await page.waitForSelector('h1');
  assert.equal(await page.locator('main h1').innerText(), 'Recorder');
  assert.match(await page.title(), /^Recorder/);
});

test('a capped recording is exactly its beats long', () => {
  assert.equal(capSeconds({ bpm: 120, beats: 8 }), 4);
  assert.equal(capSeconds({ bpm: 100 }), 0);
  assert.equal(capSeconds({ bpm: 90, beats: 0 }), 0);
});

test('Slide audio: Beats stops the take by itself, cut to the beats', async () => {
  await page.locator('.units button', { hasText: 'Slide audio' }).click();
  await page.locator('button', { hasText: '+ Recording' }).click();
  await page.waitForSelector('.editor.track');
  const set = async (label, v) => {
    const box = page.locator('.editor.track label', { hasText: label }).locator('input');
    await box.fill(String(v));
    await box.dispatchEvent('change');
  };
  // 240 bpm, no count-in, 4 beats: one second.
  await page.locator('.editor.track .row', { hasText: 'Tempo' }).locator('input[type=number]').first().fill('240');
  await page.locator('.editor.track .row', { hasText: 'Tempo' }).locator('input[type=number]').first().dispatchEvent('change');
  await set('Count-in', 0);
  await set('Beats', 4);
  await page.waitForFunction(() => document.querySelector('.editor.track label.cap input')?.value === '4');
  await page.waitForTimeout(300);
  await page.locator('.layer').nth(1).locator('button.rec').click();
  // No Stop pressed: it stops and saves on its own.
  await page.waitForFunction(() => /Saved/.test(document.querySelector('.tstatus')?.textContent || ''), null, { timeout: 15000 });
  const t = [...library.values()][0];
  assert.equal(t.beats, 4);
  const voice = t.layers.find((l) => l.kind === 'voice');
  assert.ok(Math.abs(voice.seconds - 1) < 0.01, `take is ${voice.seconds} s`);
  // Played back, the recording is the cap's length, whatever the mp3's padding.
  const length = await page.evaluate(async (id) => {
    const { Mixer, decodeLayers, capSeconds } = await import('/class/mixer.js');
    const t = await (await fetch('/studio/api/class/library/' + id)).json();
    const c = new AudioContext();
    const m = new Mixer(await decodeLayers(t.layers, async (h) => (await fetch('/studio/api/class/media/' + h)).blob(), c), c, { seconds: capSeconds(t) });
    return m.duration;
  }, t.id);
  assert.ok(Math.abs(length - 1) < 0.001, `plays ${length} s`);
});

test('Miscellaneous: named spots, one take each, published as misc/<id>', async () => {
  await page.locator('.units button', { hasText: 'Miscellaneous' }).click();
  const name = page.locator('.bar.summary input.name');
  await name.fill('Welcome to the site');
  await page.locator('button', { hasText: '+ Spot' }).click();
  await page.waitForSelector('.card .spot-id');
  assert.equal(await page.locator('.card .spot-id').innerText(), 'welcome-to-the-site');
  // Renamed, it keeps its id: that's what a page plays it by.
  const rename = page.locator('.stage .now.spot input.name');
  await rename.fill('Welcome');
  await rename.dispatchEvent('change');
  await page.waitForFunction(() => document.querySelector('.card .line-label')?.textContent === 'Welcome');
  assert.equal(await page.locator('.card .spot-id').innerText(), 'welcome-to-the-site');

  for (let i = 0; i < 2; i++) {
    await page.locator('.stage button.rec').click();
    await page.waitForTimeout(1200);
    await page.locator('.stage button.rec').click();
    await page.waitForFunction(() => /Saved/.test(document.querySelector('.stage .status')?.textContent || ''), null, { timeout: 10000 });
  }
  // Recording again replaced the first take.
  const n = await page.evaluate(() => new Promise((ok) => {
    const r = indexedDB.open('mwm-voice');
    r.onsuccess = () => {
      const q = r.result.transaction('takes').objectStore('takes').getAll();
      q.onsuccess = () => ok(q.result.filter((t) => t.pattern === 'cue/misc/welcome-to-the-site').length);
    };
  }));
  assert.equal(n, 1);
  assert.match(await page.locator('.card .counts').innerText(), /✓/);

  await page.locator('button', { hasText: 'Publish to site' }).click();
  await page.waitForFunction(() => /Published/.test(document.querySelector('.stage .status')?.textContent || ''));
  assert.equal(published.cues['misc/welcome-to-the-site'].length, 1);
  assert.deepEqual(errors, []);
});

test('a page plays a spot by its id', async () => {
  const got = await page.evaluate(async () => {
    const real = window.fetch;
    window.fetch = (u, o) => (String(u).includes('/api/live/voice/kyle.json')
      ? Promise.resolve(new Response(JSON.stringify({ label: 'x', patterns: {}, cues: { 'misc/welcome': [{ file: '/assets/sounds/none.mp3', speed: 'medium', bpm: 0 }] } })))
      : real(u, o));
    const { recording } = await import('/assets/sounds/recordings.js');
    return [!!(await recording('welcome')), await recording('nope')];
  });
  assert.deepEqual(got, [true, null]);
});
