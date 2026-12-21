/* Spectrogram (videos/spectrogram/): the patterns, a drawing turned into a pattern, the stars for
   made-up voices in Node, and the player in Chromium: two patterns, then "Now you draw!", a
   drawing plays and a voice into a fake mic gets stars, a silent mic none, no mic plays on, End
   plays the outro and Again starts over. And it never records, keeps or sends what it hears. */
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

await import('../videos/echo/listen.js');
await import('../videos/slide-whistle/match.js');
await import('../videos/spectrogram/song.js');
await import('../videos/spectrogram/pattern.js');
const M = globalThis.SlideMatch;
const S = globalThis.SPECTROGRAM;
const P = globalThis.SpectroPattern;
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

/* A child singing a pattern: a few semitones off key, a little less range, a little wobble. */
const sing = (pat, how = (m) => 64 + (m - 70) * 0.8) => pat.line.map(([t, m]) => ({ t, db: -30, midi: how(m) + (Math.random() - 0.5) * 0.6 }));
const GRADE = { stretch: 1, three: 0.68, two: 0.48 }; // as player.js grades
const score = (pat, frames) => M.score(P.asLine(pat), frames, GRADE);

describe('the clips', () => {
  test('the intro and outro are there, under 25 MiB, and Kyle\'s voice spans the intro', () => {
    for (const c of [S.intro, S.outro]) {
      const f = new URL(c.file, new URL('../videos/spectrogram/', import.meta.url));
      assert.ok(fs.existsSync(f), c.file);
      assert.ok(fs.statSync(f).size <= 25 * 1024 * 1024, c.file);
    }
    const v = S.voice.split(',');
    assert.ok(Math.abs(v.length * 0.04 - S.intro.dur) < 0.5, String(v.length));
    const ms = v.filter(Boolean).map(Number);
    assert.ok(ms.length > 200 && ms.every((m) => m > 36 && m < 80));
  });
});

describe('the patterns', () => {
  test('each fits on the board, in the children\'s range, a few seconds long', () => {
    assert.ok(S.patterns.filter((p) => p.easy).length >= 2);
    for (const p of S.patterns) {
      const pat = P.fromPreset(p, S.SPAN);
      assert.ok(pat.dur >= S.MIN && pat.k0 >= 0 && pat.k0 + pat.dur / S.SPAN <= 1, p.name);
      for (const [, m] of pat.line) assert.ok(m >= S.LO && m <= S.HI, `${p.name} ${m}`);
    }
  });
  test('sung back gets 2 or 3 stars, 3 on most; the wrong way up or one held note gets 1', () => {
    const pats = S.patterns.map((p) => P.fromPreset(p, S.SPAN));
    const stars = pats.map((p) => score(p, sing(p)).stars);
    assert.ok(stars.every((n) => n >= 2), stars.join());
    assert.ok(stars.filter((n) => n === 3).length >= pats.length * 0.75, stars.join());
    for (const p of pats) {
      assert.equal(score(p, sing(p, (m) => 138 - m)).stars, 1, p.name);
      assert.equal(score(p, sing(p, () => 64)).stars, 1, p.name);
    }
  });
  test('the player grades as these tests do', () => {
    const src = fs.readFileSync(new URL('../videos/spectrogram/player.js', import.meta.url), 'utf8');
    assert.match(src, /GRADE = \{ stretch: 1, three: 0\.68, two: 0\.48 \}/);
  });
  test('a little easier than the Slide Whistle: a loose copy gets 3 here more often', () => {
    const pats = S.patterns.map((p) => P.fromPreset(p, S.SPAN));
    let seed = 3;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
    const loose = (p) => { let sm = null; return p.line.map(([t, m]) => { const v = 62 + (m - 70) * 0.5; sm = sm == null ? v : sm + (v - sm) / 7; return { t, db: -30, midi: sm + rnd() * 2 }; }); };
    const fr = pats.map(loose);
    const here = fr.map((f, i) => score(pats[i], f).stars);
    const strict = fr.map((f, i) => M.score(P.asLine(pats[i]), f, { stretch: 1 }).stars);
    assert.ok(here.every((n, i) => n >= strict[i]), `${here} ${strict}`);
    assert.ok(here.filter((n) => n === 3).length > strict.filter((n) => n === 3).length, `${here} ${strict}`);
  });
  test('nothing heard: no stars', () => {
    const p = P.fromPreset(S.patterns[0], S.SPAN);
    assert.equal(score(p, []).stars, 0);
    assert.equal(score(p, sing(p).map((f) => ({ ...f, midi: null }))).stars, 0);
  });
});

describe('a drawing', () => {
  test('only what goes on to the right counts, smoothed, and its time is across the board', () => {
    const raw = [];
    for (let i = 0; i <= 50; i++) raw.push([0.1 + i * 0.012, 60 + i * 0.2 + (i % 2 ? 1.5 : -1.5)]);
    raw.splice(20, 0, [0.2, 75], [0.25, 50]); // the finger going back: ignored
    const pat = P.fromStroke(raw, S.SPAN, S.MIN);
    assert.ok(pat);
    assert.ok(Math.abs(pat.k0 - 0.1) < 1e-9);
    assert.ok(Math.abs(pat.dur - 0.6 * S.SPAN) < 0.05, String(pat.dur));
    // the zigzag of a wobbly finger is smoothed into one slide up
    const ms = pat.line.map((p) => p[1]);
    for (let i = 4; i < ms.length - 4; i++) assert.ok(ms[i + 1] >= ms[i] - 0.4, `${i}: ${ms[i]} ${ms[i + 1]}`);
  });
  test('too short to sing, or off the board: none', () => {
    assert.equal(P.fromStroke([[0.2, 60], [0.3, 62]], S.SPAN, S.MIN), null);
    assert.equal(P.fromStroke([[0.2, 60]], S.SPAN, S.MIN), null);
    assert.equal(P.fromStroke([[1.2, 60], [1.6, 62]], S.SPAN, S.MIN), null);
  });
});

const RATE = 48000;
/* A voice sliding up and down, again and again (the fake mic loops it). */
function siren(secs, amp = 0.3) {
  const out = new Float32Array(secs * RATE);
  let ph = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    const f = 300 * 2 ** ((Math.sin(2 * Math.PI * t / 2.4) * 5) / 12);
    ph += 2 * Math.PI * f / RATE;
    out[i] = amp * (Math.sin(ph) + 0.4 * Math.sin(2 * ph)) + (Math.random() - 0.5) * 0.002;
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
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spectro-'));
  before(async () => { mock = await startMock({ headers: true }); });
  after(async () => { await mock.close(); fs.rmSync(dir, { recursive: true, force: true }); });

  async function open(voice) {
    const args = ['--autoplay-policy=no-user-gesture-required'];
    if (voice) args.push('--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${voice}`);
    const browser = await chromium.launch({ args });
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, ...(voice ? { permissions: ['microphone'] } : {}) })).newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|play\(\)|media|NotSupported/i.test(m.text())) errors.push(m.text()); });
    await page.goto(`${mock.base}/videos/spectrogram/?debug`);
    return { browser, page, errors };
  }
  const scored = (page, n = 1, timeout = 30000) => page.waitForFunction((k) => (document.getElementById('debug').dataset.n | 0) >= k, n, { timeout })
    .then(() => page.textContent('#debug'));
  async function begin(page, mic) {
    await page.click('#play');
    await page.click('#skip');
    await page.click(mic ? '#micOn' : '#noMic');
  }
  /* A finger across the board: from k0 to k1 of its width, in a wave. */
  async function drawOn(page, k0, k1) {
    const [x, y, w, h] = await page.$eval('#spec', (c) => { const r = c.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
    await page.mouse.move(x + w * k0, y + h * 0.6);
    await page.mouse.down();
    for (let i = 0; i <= 30; i++) await page.mouse.move(x + w * (k0 + (k1 - k0) * i / 30), y + h * (0.6 - 0.2 * Math.sin(i / 5)));
    await page.mouse.up();
  }

  test('sung back: the demos get stars, then a drawing plays and gets stars too', async () => {
    const { browser, page, errors } = await open(wav(path.join(dir, 'siren.wav'), siren(12)));
    try {
      await page.click('#play');
      // through the intro the board is beside Kyle, drawing his voice; then it glides into place
      assert.equal(await page.isVisible('#board'), true);
      assert.equal(await page.locator('#stage.side').count(), 1);
      await page.click('#skip');
      assert.equal(await page.locator('#stage.side').count(), 0);
      await page.click('#micOn');
      assert.equal(await page.getAttribute('#mic', 'aria-pressed'), 'true');
      const t = await scored(page);
      assert.match(t, /[123] stars/, t);
      await scored(page, 2);
      await page.waitForSelector('#say.pen', { timeout: 10000 });
      assert.match(await page.textContent('#say'), /Now you draw!/);
      await drawOn(page, 0.1, 0.15); // too short: try again
      await page.waitForTimeout(300);
      assert.equal(await page.isVisible('#say.sing'), false);
      await drawOn(page, 0.1, 0.75);
      await page.waitForSelector('#say.sing', { timeout: 6000 });
      const d = await scored(page, 3);
      assert.match(d, /^drawn · [123] stars/, d);
      await page.waitForSelector('#say.pen', { timeout: 10000 });
      assert.match(await page.textContent('#say'), /Draw another!/);
      assert.equal(await page.isVisible('#end'), true, 'End is there all along (videos/CONTROLS.md)');
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });

  test('back from the background (a home-screen app on a phone): the mic comes back on', async () => {
    const { browser, page, errors } = await open(wav(path.join(dir, 'siren2.wav'), siren(12)));
    try {
      // watch the mic streams and the sound, and play at being a phone: hidden, its sound paused
      await page.evaluate(() => {
        window.__streams = [];
        window.__ctxs = [];
        const md = navigator.mediaDevices;
        const real = md.getUserMedia.bind(md);
        window.__refuse = 0;
        md.getUserMedia = async (c) => {
          if (window.__refuse > 0) { window.__refuse--; throw new DOMException('not now', 'NotAllowedError'); }
          const s = await real(c);
          window.__streams.push(s);
          return s;
        };
        const RealCtx = window.AudioContext;
        window.AudioContext = class extends RealCtx { constructor(...a) { super(...a); window.__ctxs.push(this); } };
        let hidden = false;
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
        window.__away = async (h) => {
          hidden = h;
          if (h) for (const c of window.__ctxs) if (c.state === 'running') await c.suspend();
          document.dispatchEvent(new Event('visibilitychange'));
        };
      });
      await begin(page, true);
      const hearing = () => page.waitForFunction(() => window.EchoListen.live?.level > 0.2, null, { timeout: 5000 });
      await hearing();
      const live = () => page.evaluate(() => window.__streams.filter((s) => s.getAudioTracks()[0].readyState === 'live').length);

      await page.evaluate(() => window.__away(true));
      assert.equal(await live(), 0, 'hidden: the mic is let go (its light off)');
      await page.evaluate(() => window.__away(false));
      await hearing();
      assert.equal(await live(), 1);
      assert.equal(await page.getAttribute('#mic', 'aria-pressed'), 'true');
      assert.ok(await page.evaluate(() => window.__ctxs.every((c) => c.state !== 'suspended')), 'the sound is woken');

      // the phone takes the mic: it comes back
      await page.evaluate(() => { const t = window.__streams.at(-1).getAudioTracks()[0]; t.stop(); t.dispatchEvent(new Event('ended')); });
      await hearing();

      // a phone that will open the mic again only from a tap: the next tap does it
      await page.evaluate(() => window.__away(true));
      await page.evaluate(() => { window.__refuse = 1; return window.__away(false); });
      await page.waitForTimeout(300);
      assert.equal(await live(), 0);
      await page.mouse.click(5, 360);
      await hearing();

      // turned off by the student: it stays off
      await page.click('#mic');
      assert.equal(await page.getAttribute('#mic', 'aria-pressed'), 'false');
      await page.evaluate(() => window.__away(true));
      await page.evaluate(() => window.__away(false));
      await page.waitForTimeout(300);
      assert.equal(await live(), 0);
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });

  test('a silent mic: no stars, and on to the next pattern', async () => {
    const { browser, page, errors } = await open(wav(path.join(dir, 'quiet.wav'), new Float32Array(RATE * 2)));
    try {
      await begin(page, true);
      const t = await scored(page);
      assert.match(t, /0 stars/, t);
      assert.equal(await page.isVisible('#stars'), false);
      await scored(page, 2);
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });

  test('no mic: the patterns go on, End plays the outro, and Again starts over', async () => {
    const { browser, page, errors } = await open(null);
    try {
      await begin(page, false);
      assert.equal(await page.getAttribute('#mic', 'aria-pressed'), 'false');
      const t = await scored(page, 1, 30000);
      assert.match(t, /no mic/);
      assert.equal(await page.isVisible('#end'), true);
      await page.click('#end');
      await page.waitForSelector('#board.hide', { state: 'attached' });
      await page.waitForSelector('#again:not(.hide)', { timeout: 20000 });
      await page.click('#again');
      await page.waitForSelector('#board:not(.hide)');
      await page.waitForSelector('#end:not(.hide)');
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });

  test('never records, keeps or sends what it hears', () => {
    const files = ['echo/listen.js', 'slide-whistle/match.js', 'slide-whistle/voice.js', 'spectrogram/player.js', 'spectrogram/pattern.js', 'spectrogram/song.js'];
    const src = files.map((f) => fs.readFileSync(new URL(`../videos/${f}`, import.meta.url), 'utf8')).join('\n')
      .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    for (const bad of ['MediaRecorder', 'fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'localStorage', 'sessionStorage', 'indexedDB', 'createObjectURL', 'cookie']) {
      assert.ok(!src.includes(bad), bad);
    }
  });
});
