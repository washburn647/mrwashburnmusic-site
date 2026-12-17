/* No More Pie (videos/no-more-pie/): the echoes line up with the song, and the player in Chromium
   (a clip that can't play keeps time on a clock): a class singing into a fake mic in an echo
   gets stars, no mic lets the song play straight through, Again sings it again and End plays the
   outro; and it never records, keeps or sends what it hears. */
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

globalThis.window ??= globalThis; // clips.js sets window.NO_MORE_PIE
await import('../videos/no-more-pie/clips.js');
const T = globalThis.NO_MORE_PIE;
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

test('the 18 lines: words, then the echo, in order, each echo long enough to sing back', () => {
  const L = T.song.lines;
  assert.equal(L.length, 18);
  const e = L.map((l) => l.echo);
  L.forEach((l, i) => {
    assert.ok(l.words.length > 3, `line ${i + 1}`);
    assert.ok(l.echo[0] - l.at >= 1.5, `line ${i + 1}: sung before its echo`);
    assert.ok(l.echo[1] - l.echo[0] >= 1, `echo ${i + 1}: ${l.echo}`);
    if (i) assert.ok(l.at >= e[i - 1][1], `line ${i + 1} after the last echo`);
  });
  assert.ok(e[17][1] < T.song.last);
  assert.ok(T.ask.at < T.ask.last);
  for (const k of ['intro', 'song', 'ask', 'idle', 'outro']) {
    assert.ok(fs.existsSync(new URL(`../videos/no-more-pie/${T[k].file}`, import.meta.url)), T[k].file);
  }
});

const RATE = 48000;
function sing(parts, amp = 0.3) {
  const out = [];
  let ph = 0;
  for (const [hz, len] of parts) {
    for (let i = 0; i < len * RATE; i++) {
      let x = (Math.random() - 0.5) * 0.002;
      if (hz) {
        ph += 2 * Math.PI * hz * (1 + 0.006 * Math.sin(2 * Math.PI * 5.5 * i / RATE)) / RATE;
        x += amp * Math.min(1, i / 1200, (len * RATE - i) / 1200) * (Math.sin(ph) + 0.4 * Math.sin(2 * ph));
      }
      out.push(x);
    }
  }
  return out;
}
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
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pie-'));
  before(async () => { mock = await startMock({ headers: true }); });
  after(async () => { await mock.close(); fs.rmSync(dir, { recursive: true, force: true }); });

  async function open(voice) {
    const args = ['--autoplay-policy=no-user-gesture-required'];
    if (voice) args.push('--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${voice}`);
    const browser = await chromium.launch({ args });
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, ...(voice ? { permissions: ['microphone'] } : {}) })).newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && !/Failed to load resource|media|NotSupported|play\(\)/i.test(m.text()) && errors.push(m.text()));
    await page.goto(`${mock.base}/videos/no-more-pie/?debug`);
    return { browser, page, errors };
  }
  const debug = (page, re, timeout = 20000) => page.waitForFunction((s) => new RegExp(s).test(document.getElementById('debug').textContent), re.source, { timeout });

  test('the class sings the first echo back: the ring listens, and stars pop', async () => {
    // the fake mic starts its file when the mic opens (Play); the first echo is about 5.6 s
    // into the song, which Skip starts at once
    const voice = wav(path.join(dir, 'sing.wav'), sing([[0, 4.9], [392, 1.2], [330, 1.2], [0, 6]]));
    const { browser, page, errors } = await open(voice);
    try {
      await page.click('#play');
      await page.click('#skip');
      await debug(page, /^echo 1 · listening/);
      assert.equal(await page.evaluate(() => document.getElementById('stage').classList.contains('listening')), true);
      await debug(page, /^echo 1 · great/);
      await page.waitForSelector('#yay i', { state: 'attached', timeout: 2000 });
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });

  test('a silent room: the echo goes by with no stars', async () => {
    const voice = wav(path.join(dir, 'quiet.wav'), sing([[0, 16]]));
    const { browser, page, errors } = await open(voice);
    try {
      await page.click('#play');
      await page.click('#skip');
      await debug(page, /^echo 1 · louder/);
      assert.equal(await page.locator('#yay i').count(), 0);
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });

  test('no mic: the song plays straight through, Again sings it again, All done plays the outro', async () => {
    const { browser, page, errors } = await open(null);
    // ?debug's pieSeek jumps the playing clip ahead (real video here, or its clock)
    const seek = (t) => page.evaluate((x) => window.pieSeek(x), t);
    try {
      await page.click('#play');
      await page.click('#skip');
      await debug(page, /^song/);
      const L = T.song.lines;
      await seek(L[0].at + 0.3);
      await page.waitForFunction((w) => document.getElementById('words').textContent === w, L[0].words);
      assert.equal(await page.evaluate(() => document.getElementById('words').className), 'pop');
      await seek(L[0].echo[0] - 0.3);
      await debug(page, /^echo 1 · nomic/);
      // their turn, mic or not: the ring shows and the words go gold
      assert.equal(await page.evaluate(() => document.getElementById('stage').classList.contains('turn')), true);
      assert.equal(await page.isVisible('#ring'), true);
      assert.match(await page.getAttribute('#words', 'class'), /echo/);
      assert.equal(await page.getAttribute('#mic', 'aria-pressed'), 'false');
      assert.equal(await page.isVisible('#end'), true);
      await seek(T.song.last - 0.5);
      await debug(page, /^ask/);
      assert.match(await page.getAttribute('#words', 'class'), /gone/);
      await seek(T.ask.at - 0.2);
      await page.waitForSelector('#choice:not(.hide)');
      await page.click('#again');
      await debug(page, /^song/);
      assert.equal(await page.isVisible('#end'), true);
      await seek(T.song.last - 0.5);
      await debug(page, /^ask/);
      await seek(T.ask.at - 0.2);
      await page.waitForSelector('#choice:not(.hide)');
      await page.click('#stop');
      await debug(page, /^outro/);
      assert.equal(await page.isVisible('#end'), false);
      await seek(T.outro.last - 0.5);
      await page.waitForSelector('#play:not(.hide)');
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });

  test('End in the intro goes straight to the outro', async () => {
    const { browser, page, errors } = await open(null);
    try {
      await page.click('#play');
      await page.click('#end');
      await debug(page, /^outro/);
      assert.equal(await page.isVisible('#end'), false);
      assert.equal(await page.isVisible('#skip'), false);
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
});

test('never records, keeps or sends what it hears', () => {
  const files = ['echo/listen.js', 'no-more-pie/player.js', 'no-more-pie/clips.js'];
  const src = files.map((f) => fs.readFileSync(new URL(`../videos/${f}`, import.meta.url), 'utf8')).join('\n')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  for (const bad of ['MediaRecorder', 'fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'localStorage', 'sessionStorage', 'indexedDB', 'createObjectURL', 'cookie']) {
    assert.ok(!src.includes(bad), bad);
  }
});
