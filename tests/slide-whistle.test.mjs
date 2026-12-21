/* Slide Whistle (videos/slide-whistle/): the slides' lines, the stars for made-up voices in Node,
   and the player in Chromium: a voice into a fake mic draws its line and gets stars, a silent mic
   gets none, a refused one plays on without, End shows after four slides and plays the outro.
   And it never records, keeps or sends what it hears. */
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

await import('../videos/echo/listen.js');
await import('../videos/slide-whistle/match.js');
await import('../videos/slide-whistle/slides.js');
await import('../videos/slide-whistle/voice.js');
const L = globalThis.EchoListen;
const M = globalThis.SlideMatch;
const S = globalThis.SLIDE_WHISTLE;
const VO = globalThis.SlideVoice;
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const DIR = new URL('../videos/slide-whistle/', import.meta.url);

/* A child's voice following a line: [[t, midi]] pieces -> frames, an octave and more lower,
   with a smaller range, and a little wobble. */
function follow(line, how = (m) => (m - 80) / M.STRETCH + 60) {
  const pts = line.flat();
  const t0 = pts[0][0];
  return pts.map(([t, m]) => ({ t: t - t0, db: -30, midi: how(m) + (Math.random() - 0.5) * 0.6 }));
}

describe('the slides', () => {
  test('every clip is there, under 25 MiB, and each line is inside its clip', () => {
    assert.ok(S.slides.length >= 8);
    for (const c of [S.intro, S.idle, S.outro, ...S.slides]) {
      const f = new URL(c.file, DIR);
      assert.ok(fs.existsSync(f), c.file);
      assert.ok(fs.statSync(f).size <= 25 * 1024 * 1024, c.file);
    }
    for (const s of S.slides) {
      const pts = s.line.flat();
      assert.ok(pts.length > 10, s.file);
      assert.ok(s.on >= 0 && s.off > s.on && s.off < s.dur, s.file);
      for (const [t, m] of pts) assert.ok(t >= s.on - 0.01 && t <= s.off + 0.01 && m > 55 && m < 100, `${s.file} ${t} ${m}`);
    }
  });
});

describe('the stars', () => {
  test('following the slide gets 2 or 3 stars on every slide, 3 on most', () => {
    const stars = S.slides.map((s) => M.score(s.line, follow(s.line)).stars);
    assert.ok(stars.every((n) => n >= 2), stars.join());
    assert.ok(stars.filter((n) => n === 3).length >= S.slides.length * 0.75, stars.join());
  });
  test('the wrong way up, or one note held, gets 1 star on a slide that moves', () => {
    for (const s of S.slides) {
      const pts = s.line.flat().map((p) => p[1]);
      if (Math.max(...pts) - Math.min(...pts) < 8) continue;
      assert.equal(M.score(s.line, follow(s.line, (m) => 120 - m / M.STRETCH)).stars, 1, s.file);
      assert.equal(M.score(s.line, follow(s.line, () => 60)).stars, 1, s.file);
    }
  });
  test('near the shape but loose gets 2 stars, not 3; sloppy gets 1 or 2', () => {
    // smoothed (the turns rounded off), wobbly, and only a little range
    const loose = (line, smooth, noise, range) => {
      const pts = line.flat();
      let sm = null;
      let seed = 7;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
      return pts.map(([t, m]) => {
        const v = 57 + ((m - 80) / M.STRETCH) * range;
        sm = sm == null ? v : sm + (v - sm) / smooth;
        return { t: t - pts[0][0], db: -30, midi: sm + rnd() * noise * 2 };
      });
    };
    const moving = S.slides.filter((s) => { const m = s.line.flat().map((p) => p[1]); return Math.max(...m) - Math.min(...m) >= 8; });
    const near = moving.map((s) => M.score(s.line, loose(s.line, 6, 0.8, 0.65)).stars);
    const sloppy = moving.map((s) => M.score(s.line, loose(s.line, 12, 1.2, 0.5)).stars);
    assert.ok(near.filter((n) => n === 2).length >= moving.length / 3, `near: ${near.join('')}`);
    assert.ok(near.filter((n) => n === 3).length <= moving.length / 2, `near: ${near.join('')}`);
    assert.ok(sloppy.filter((n) => n === 3).length <= moving.length / 6, `sloppy: ${sloppy.join('')}`);
  });
  test('nothing heard: no stars', () => {
    const s = S.slides[0];
    assert.equal(M.score(s.line, []).stars, 0);
    assert.equal(M.score(s.line, follow(s.line).slice(0, 5)).stars, 0);
    assert.equal(M.score(s.line, follow(s.line).map((f) => ({ ...f, midi: null }))).stars, 0);
  });
});

describe('the voice\'s line', () => {
  const frames = (ms) => ms.map((midi, i) => ({ t: i * 0.04, db: midi == null ? -70 : -30, midi }));
  test('starts only once they sing a steady pitch, and its time starts there', () => {
    const tr = VO.createTrace();
    // a clap, a cough, quiet, then singing from 0.4 s
    frames([70, null, 52, 58, null, null, null, null, null, null, 60, 60.2, 60.4, 60.6, 60.8, 61]).forEach((f) => tr.push(f));
    assert.ok(tr.started);
    assert.equal(tr.points[0].t, 0);
    assert.ok(Math.abs(tr.points[0].m - 60) < 0.01);
    assert.equal(tr.points.length, 6);
  });
  test('nothing steady: no line', () => {
    const tr = VO.createTrace();
    frames([70, 52, 64, null, 48, 75, null, 58, 66]).forEach((f) => tr.push(f));
    assert.equal(tr.started, false);
    assert.equal(tr.points.length, 0);
  });
  test('an octave slip or a blip is left out; a held leap is kept; a long dropout breaks the line', () => {
    const tr = VO.createTrace();
    const ms = [];
    for (let i = 0; i < 20; i++) ms.push(60 + i * 0.2);
    ms[8] += 12; // octave slip
    ms[12] = 49; // blip
    ms.push(null, null, null, null, null); // a breath
    for (let i = 0; i < 6; i++) ms.push(70); // a real leap, held
    frames(ms).forEach((f) => tr.push(f));
    assert.ok(tr.points.every((p) => p.m < 71), 'no octave slip');
    assert.ok(tr.heard.every((f) => f.midi > 55), 'no blip');
    assert.ok(tr.heard.some((f) => f.midi === 70), 'the leap');
    assert.equal(tr.points.filter((p) => p.gap).length, 1);
  });
  test('the line stays on the board', () => {
    const pts = Array.from({ length: 30 }, (_, i) => ({ t: i * 0.04, m: 55 + i * 0.6 }));
    for (const start of [64, 78, 92]) {
      const y = VO.place(pts, start, 64, 92);
      for (const p of pts) assert.ok(y(p.m) >= 64 - 1e-9 && y(p.m) <= 92 + 1e-9, `${start}: ${y(p.m)}`);
    }
    assert.equal(VO.place(pts.slice(0, 3), 80, 64, 92)(pts[0].m), 80);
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
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'slide-'));
  before(async () => { mock = await startMock({ headers: true }); });
  after(async () => { await mock.close(); fs.rmSync(dir, { recursive: true, force: true }); });

  async function open(voice) {
    const args = ['--autoplay-policy=no-user-gesture-required'];
    if (voice) args.push('--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${voice}`);
    const browser = await chromium.launch({ args });
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, ...(voice ? { permissions: ['microphone'] } : {}) })).newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    // Playwright's Chromium has no H.264, so the clips themselves can't play here.
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|play\(\)|media|NotSupported/i.test(m.text())) errors.push(m.text()); });
    await page.goto(`${mock.base}/videos/slide-whistle/?debug`);
    return { browser, page, errors };
  }
  const scored = (page, n = 1, timeout = 30000) => page.waitForFunction((k) => (document.getElementById('debug').dataset.n | 0) >= k, n, { timeout })
    .then(() => page.textContent('#debug'));
  async function begin(page, mic) {
    await page.click('#play');
    await page.click('#skip');
    await page.click(mic ? '#micOn' : '#noMic');
  }

  test('sung back: the voice draws its line and gets stars', async () => {
    const { browser, page, errors } = await open(wav(path.join(dir, 'siren.wav'), siren(12)));
    try {
      await begin(page, true);
      assert.equal(await page.getAttribute('#mic', 'aria-pressed'), 'true');
      await page.waitForSelector('#turn:not(.hide)', { timeout: 15000 });
      const t = await scored(page);
      assert.match(t, /[123] stars/, t);
      assert.ok(await page.isVisible('#stars'), t);
      assert.equal(await page.isVisible('#done'), true, 'End is there all along (videos/CONTROLS.md)');
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });

  test('a silent mic: no stars, and on to the next slide', async () => {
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

  test('no mic: the slides go on, End plays the outro, and Again starts over', async () => {
    const { browser, page, errors } = await open(null);
    try {
      await begin(page, false);
      assert.equal(await page.getAttribute('#mic', 'aria-pressed'), 'false');
      const t = await scored(page, 1, 30000);
      assert.match(t, /no mic/);
      assert.equal(await page.isVisible('#done'), true);
      await page.click('#done');
      await page.waitForSelector('#board.hide', { state: 'attached' });
      await page.waitForSelector('#again:not(.hide)', { timeout: 20000 });
      await page.click('#again');
      await page.waitForSelector('#board:not(.hide)');
      await page.waitForSelector('#done:not(.hide)');
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });

  test('a phone turned sideways: the board fits the new screen', async () => {
    const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
    try {
      const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
      await page.goto(`${mock.base}/videos/slide-whistle/?debug`);
      await begin(page, false);
      await page.waitForSelector('#board:not(.hide)');
      await page.setViewportSize({ width: 750, height: 342 });
      await page.waitForFunction(() => Math.abs(parseFloat(document.getElementById('stage').style.fontSize) - document.getElementById('stage').clientWidth / 100) < 0.01);
      await page.waitForTimeout(500);
      const r = await page.evaluate(() => {
        const box = (id) => document.getElementById(id).getBoundingClientRect();
        const c = document.getElementById('lines');
        return { st: box('stage'), b: box('board'), cw: c.clientWidth, w: c.width, dpr: Math.min(2, devicePixelRatio) };
      });
      assert.ok(r.st.height <= 342 + 0.5 && r.st.width <= 750 + 0.5, JSON.stringify(r.st));
      assert.ok(r.b.top >= r.st.top && r.b.bottom <= r.st.bottom && r.b.right <= r.st.right, JSON.stringify(r));
      assert.ok(Math.abs(r.w - r.cw * r.dpr) <= 2, `canvas ${r.w} for ${r.cw}px`);
    } finally { await browser.close(); }
  });

  test('never records, keeps or sends what it hears', () => {
    const files = ['echo/listen.js', 'slide-whistle/match.js', 'slide-whistle/voice.js', 'slide-whistle/player.js', 'slide-whistle/slides.js'];
    const src = files.map((f) => fs.readFileSync(new URL(`../videos/${f}`, import.meta.url), 'utf8')).join('\n')
      .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    for (const bad of ['MediaRecorder', 'fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'localStorage', 'sessionStorage', 'indexedDB', 'createObjectURL', 'cookie']) {
      assert.ok(!src.includes(bad), bad);
    }
  });
});
