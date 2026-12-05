/* Riding in a Buggy (videos/buggy/): whether the song was sung, in Node on made-up singing
   (with the banjo still coming through the speakers), the places and their views, and the
   player in Chromium with stand-in clips: a child singing picks from the menu and looks
   around, a silent mic and a refused one go somewhere random, Home and Done work, and the
   page asks nothing of any other site. */
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

await import('../videos/echo/listen.js');
await import('../videos/buggy/score.js');
const L = globalThis.EchoListen;
const SC = globalThis.BuggyScore;
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const DIR = new URL('../videos/buggy/', import.meta.url);

const RATE = 48000;
const TUNE = [['G4', 'G4', 'E4', 'G4'], ['A4', 'G4', 'E4'], ['G4', 'G4', 'E4', 'G4'], ['D4', 'E4', 'C4']];
const hz = (n) => 440 * 2 ** ((L.midiOf(n) - 69) / 12);

function sing(parts, amp = 0.3) {
  const out = [];
  let ph = 0;
  let t = 0;
  for (const [note, len] of parts) {
    for (let i = 0; i < len * RATE; i++, t++) {
      let x = (Math.random() - 0.5) * 0.002;
      if (note != null) {
        const f = (typeof note === 'number' ? 440 * 2 ** ((note - 69) / 12) : hz(note)) * (1 + 0.006 * Math.sin(2 * Math.PI * 5.5 * t / RATE));
        ph += 2 * Math.PI * f / RATE;
        const env = Math.min(1, i / 1200, (len * RATE - i) / 1200);
        x += amp * env * (Math.sin(ph) + 0.4 * Math.sin(2 * ph) + 0.15 * Math.sin(3 * ph));
      }
      out.push(x);
    }
  }
  return Float32Array.from(out);
}
const mix = (a, b) => a.map((x, i) => x + (b[i] || 0));
function measure(s) {
  const frames = [];
  for (let end = 2048, k = 0; end <= s.length; end += L.STEP * RATE, k++) {
    const buf = s.subarray(end - 2048, end);
    const db = L.dbOf(buf);
    const p = db > -62 ? L.pitchOf(buf, RATE) : null;
    frames.push({ t: k * L.STEP, db, midi: p && p.clarity > 0.8 ? 69 + 12 * Math.log2(p.hz / 440) : null });
  }
  return frames;
}

/* Kyle singing each phrase with the banjo, through the speakers; then the turn: the banjo
   quieter still (and turned down by duck dB) and whatever the child sings (voice(k)). */
const heardBefore = new Map(); // the same speakers measured once (measuring is the slow part)
const once = (key, f) => (heardBefore.has(key) ? heardBefore.get(key) : heardBefore.set(key, f()).get(key));
function song(voice, { speaker = 0.3, duck = SC.DUCK_DB, notes = true } = {}) {
  return TUNE.map((tune, k) => {
    const banjo = (amp) => sing([['C4', 0.6], ['G3', 0.6], ['E4', 0.6], ['G3', 0.6], ['C4', 0.6]], amp);
    const call = once(`call ${k} ${speaker}`, () => measure(mix(sing(tune.map((n) => [n, 3 / tune.length]), speaker), banjo(speaker * 0.5))));
    const quiet = banjo(speaker * 0.25 * 10 ** (-duck / 20));
    const v = voice(k);
    return { call, echo: v ? measure(mix(quiet, v)) : once(`quiet ${k} ${speaker} ${duck}`, () => measure(quiet)), notes: notes ? tune : null };
  });
}
const child = (shift = 12, amp = 0.25) => (k) => sing([[null, 0.1], ...TUNE[k].map((n) => [L.midiOf(n) + shift, 2.8 / TUNE[k].length])], amp);

describe('did they sing it?', () => {
  test('sung, by a child an octave up or a grown-up, in the key or not: they choose', () => {
    for (const shift of [12, 0, 3]) {
      const r = SC.sung({ phrases: song(child(shift)) });
      assert.equal(r.sung, true, `shift ${shift}: ${JSON.stringify(r)}`);
    }
  });

  test('silence, with the banjo still playing through the speakers: not sung', () => {
    for (const speaker of [0.05, 0.3, 0.9]) {
      const r = SC.sung({ phrases: song(() => null, { speaker }) });
      assert.equal(r.sung, false);
      assert.equal(r.reason, 'silent', `speakers at ${speaker}: ${JSON.stringify(r)}`);
    }
  });

  test('muted where a video can\'t be turned down (iPads): silence is still silence, singing still counts', () => {
    const muted = { duck: Infinity };
    assert.equal(SC.sung({ phrases: song(() => null, muted), duck: SC.MUTE_DB }).reason, 'silent');
    assert.equal(SC.sung({ phrases: song(child(), muted), duck: SC.MUTE_DB }).sung, true);
  });

  test('one phrase sung, or far too quietly to hear: not enough', () => {
    const one = SC.sung({ phrases: song((k) => (k === 1 ? child()(k) : null)) });
    assert.equal(one.sung, false, JSON.stringify(one));
    assert.equal(one.reason, 'little');
    assert.equal(SC.sung({ phrases: song(child(12, 0.003)) }).sung, false);
  });

  test('one note droned all the way: not the song, unless a class is judged on loudness alone', () => {
    const drone = (k) => sing([[null, 0.1], ['F#4', 2.8]], 0.25);
    assert.equal(SC.sung({ phrases: song(drone) }).sung, false);
    assert.equal(SC.sung({ phrases: song(drone), loudOnly: true }).sung, true);
  });

  test('before the tune is known (no notes), loud enough is enough', () => {
    assert.equal(SC.sung({ phrases: song(child(), { notes: false }) }).sung, true);
    assert.equal(SC.sung({ phrases: song(() => null, { notes: false }) }).sung, false);
  });

  test('no mic: not sung, and Kyle asks about the mic', () => {
    assert.equal(SC.sung({ mic: false, phrases: song(child()) }).reason, 'nomic');
  });
});

/* places.js, run as the page would. */
function loadPlaces() {
  const box = { window: {} };
  vm.runInNewContext(fs.readFileSync(new URL('places.js', DIR), 'utf8'), box);
  return box.window;
}

describe('the places', () => {
  test('each has an area and a spot on the globe; each with a credit has its view, its card and a CREDITS.txt entry', () => {
    const { BUGGY_AREAS: areas, BUGGY_PLACES: places } = loadPlaces();
    const credits = fs.readFileSync(new URL('CREDITS.txt', DIR), 'utf8');
    const ids = new Set();
    for (const p of places) {
      assert.ok(!ids.has(p.id), p.id);
      ids.add(p.id);
      assert.ok(areas.some((a) => a.id === p.area), p.id);
      if (!p.space) assert.ok(Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180, p.id);
      if (!p.credit) continue;
      for (const f of [`views/${p.id}.jpg`, `views/${p.id}-card.jpg`]) assert.ok(fs.existsSync(new URL(f, DIR)), f);
      assert.match(credits, new RegExp(`^${p.id}:`, 'm'), `${p.id} in CREDITS.txt`);
    }
  });

  test('every view is a 2:1 picture small enough to load quickly', () => {
    for (const f of fs.readdirSync(new URL('views/', DIR)).filter((x) => /^[a-z]+\.jpg$/.test(x))) {
      const b = fs.readFileSync(new URL(`views/${f}`, DIR));
      assert.ok(b.length < 3.5e6, `${f}: ${b.length} bytes`);
      // the JPEG's size, from its start-of-frame marker
      let i = 2;
      while (i < b.length && !(b[i] === 0xff && b[i + 1] >= 0xc0 && b[i + 1] <= 0xc2)) i += 2 + b.readUInt16BE(i + 2);
      const h = b.readUInt16BE(i + 5);
      const w = b.readUInt16BE(i + 7);
      assert.equal(w, 2 * h, f);
    }
  });
});

function wav(file, s) {
  const b = Buffer.alloc(44 + s.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + s.length * 2, 4); b.write('WAVE', 8);
  b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(s.length * 2, 40);
  s.forEach((x, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x)) * 32767), 44 + i * 2));
  fs.writeFileSync(file, b);
  return file;
}

describe('the player in Chromium', { concurrency: true }, () => {
  let mock;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'buggy-'));
  const pano = path.join(dir, 'pano.jpg');
  before(async () => {
    mock = await startMock({ headers: true });
    // a stand-in view: a plain blue 2:1 JPEG (64 x 32)
    fs.writeFileSync(pano, Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2P/wAARCAAgAEADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDRooor0DhCiiigAooooAKKKKACiiigAooooAKKKKACiiigD//Z', 'base64'));
  });
  after(async () => { await mock.close(); fs.rmSync(dir, { recursive: true, force: true }); });

  async function open(voice, query = '?debug') {
    const args = ['--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader'];
    if (voice) args.push('--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${voice}`);
    const browser = await chromium.launch({ args });
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce', ...(voice ? { permissions: ['microphone'] } : {}) })).newPage();
    const errors = [];
    const away = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && errors.push(m.text()));
    page.on('request', (r) => { if (!r.url().startsWith(mock.base) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) away.push(r.url()); });
    // short stand-in clips, every place with a view, and the stand-in view for each
    await page.route('**/videos/buggy/song.js', async (route) => {
      const body = fs.readFileSync(new URL('song.js', DIR), 'utf8')
        .replace(/dur: 14, from: 0, phrases: .*?\]\]/g, 'dur: 4, from: 0, phrases: [[0.1, 1], [1, 2], [2, 3], [3, 3.9]]')
        .replace(/dur: [36]\b/g, 'dur: 1');
      route.fulfill({ body, contentType: 'text/javascript' });
    });
    await page.route('**/videos/buggy/places.js', async (route) => {
      const body = fs.readFileSync(new URL('places.js', DIR), 'utf8').replace(/(\{ id: '\w+'(?:(?!credit)[^}])*?) \}/g, "$1, credit: 'Test' }");
      route.fulfill({ body, contentType: 'text/javascript' });
    });
    await page.route('**/videos/buggy/views/**', (r) => r.fulfill({ path: pano, contentType: 'image/jpeg' }));
    await page.goto(`${mock.base}/videos/buggy/${query}`);
    return { browser, page, errors, away };
  }
  const heard = (page) => page.waitForFunction(() => /^(sung|silent|little|nomic)/.test(document.getElementById('debug').textContent), null, { timeout: 20000 })
    .then(() => page.textContent('#debug'));
  async function start(page) {
    await page.click('#play');
    await page.click('#skip');
    await page.click('#start');
  }
  const inView = (page) => page.waitForSelector('#view.on', { timeout: 20000 });

  test('sung: the menu opens, a first tap picks a place and a second goes there, and Home goes back', async () => {
    const voice = wav(path.join(dir, 'child.wav'), sing([['G4', 0.5], ['E4', 0.5], ['A4', 0.5], ['G4', 0.5], ['C5', 0.5]]));
    const { browser, page, errors, away } = await open(voice);
    try {
      await start(page);
      assert.match(await heard(page), /^sung/);
      await page.waitForSelector('#menu:not(.hide)', { timeout: 10000 });
      assert.ok(await page.locator('#menu .place').count() >= 30);
      await page.click('.place[data-id=eiffel]');
      assert.ok(await page.locator('.place[data-id=eiffel]').evaluate((b) => b.classList.contains('up')));
      assert.ok(await page.isVisible('#menu'), 'the first tap only picks');
      await page.click('.place[data-id=eiffel]');
      await inView(page);
      assert.match(await page.textContent('#credit'), /\S/);
      await page.click('#home');
      await page.waitForSelector('#start:not(.hide)', { timeout: 5000 });
      assert.ok(await page.isVisible('#done'));
      assert.deepEqual(errors, []);
      assert.deepEqual(away, [], 'nothing asked of another site');
    } finally { await browser.close(); }
  });

  test('a silent mic: no menu, the buggy picks the place', async () => {
    const quiet = wav(path.join(dir, 'quiet.wav'), sing([[null, 2]]));
    const { browser, page, errors } = await open(quiet);
    try {
      await start(page);
      assert.match(await heard(page), /^silent/);
      await inView(page);
      assert.ok(await page.locator('#menu').evaluate((m) => m.classList.contains('hide')));
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });

  test('mic refused: a random place, then Done plays the outro and Again goes back', async () => {
    const { browser, page, errors, away } = await open(null);
    try {
      await start(page);
      assert.equal(await page.getAttribute('#mic', 'aria-pressed'), 'false');
      assert.match(await heard(page), /^nomic/);
      await inView(page);
      await page.click('#home');
      await page.waitForSelector('#done:not(.hide)', { timeout: 5000 });
      await page.click('#done');
      await page.waitForSelector('#again:not(.hide)', { timeout: 8000 });
      await page.click('#again');
      await page.waitForSelector('#start:not(.hide)');
      assert.deepEqual(errors, []);
      assert.deepEqual(away, []);
    } finally { await browser.close(); }
  });

  test('never records, keeps or sends what it hears', () => {
    const files = ['echo/listen.js', 'buggy/score.js', 'buggy/player.js', 'buggy/song.js', 'buggy/places.js'];
    const src = files.map((f) => fs.readFileSync(new URL(`../videos/${f}`, import.meta.url), 'utf8')).join('\n')
      .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    for (const bad of ['MediaRecorder', 'fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'localStorage', 'sessionStorage', 'indexedDB', 'createObjectURL', 'cookie']) {
      assert.ok(!src.includes(bad), bad);
    }
  });

  test('the viewer has no way out: Pannellum\'s link to its own site is gone', () => {
    const js = fs.readFileSync(new URL('vendor/pannellum.js', DIR), 'utf8');
    assert.ok(!js.includes('href="https://pannellum.org'), 'the About box links out');
  });
});
