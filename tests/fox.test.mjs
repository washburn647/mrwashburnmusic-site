/* Talk to the Fox (videos/fox/): telling a copy of the fox's tune from an answer of the
   student's own, on Kyle's fox phrases in Node, and the player in Chromium with a fake mic: an
   answer of their own earns a star, singing the fox's tune back gets "your own tune", End shows
   after four rounds and plays the outro. */
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

await import('../videos/echo/listen.js');
await import('../videos/fox/song.js');
await import('../videos/fox/copy.js');
const L = globalThis.EchoListen;
const S = globalThis.FOX_SONG;
const C = globalThis.FoxCopy;
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const RATE = 48000;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

/* Singing: [MIDI or null, seconds, (MIDI at the end, for a slide)] pieces, with a little vibrato
   and breath noise. */
function sing(parts, amp = 0.3) {
  const out = [];
  let ph = 0;
  let t = 0;
  for (const [m, len, m2 = m] of parts) {
    for (let i = 0; i < len * RATE; i++, t++) {
      let x = (Math.random() - 0.5) * 0.002;
      if (m != null) {
        const f = hz(m + (m2 - m) * (i / (len * RATE))) * (1 + 0.006 * Math.sin(2 * Math.PI * 5.5 * t / RATE));
        ph += 2 * Math.PI * f / RATE;
        const env = Math.min(1, i / 1200, (len * RATE - i) / 1200);
        x += amp * env * (Math.sin(ph) + 0.4 * Math.sin(2 * ph) + 0.15 * Math.sin(3 * ph));
      }
      out.push(x);
    }
  }
  return Float32Array.from(out);
}

/* What the listener measures, every 40 ms over the last 2048 samples. */
function measure(s) {
  const frames = [];
  for (let i = 2048, n = 0; i <= s.length; i += Math.round(L.STEP * RATE), n++) {
    const buf = s.subarray(i - 2048, i);
    const db = L.dbOf(buf);
    const p = db > -62 ? L.pitchOf(buf, RATE) : null;
    frames.push({ t: n * L.STEP, db, midi: p && p.clarity > 0.8 ? 69 + 12 * Math.log2(p.hz / 440) : null });
  }
  return frames;
}

/* A fox phrase sung back: its notes moved by shift semitones, a bit faster or slower. */
const copyOf = (p, shift, speed = 1) => {
  const notes = p.notes.filter((n) => n[2] >= 0.1);
  const parts = [[null, 0.3]];
  notes.forEach(([m, t, d], i) => {
    const next = notes[i + 1];
    const len = (next ? next[1] - t : d) * speed;
    parts.push([m + shift, len]);
  });
  return [...parts, [null, 0.4]];
};

describe('a copy or their own', () => {
  test('every fox phrase has notes to tell a copy by, and a mouth', () => {
    assert.ok(S.phrases.length >= 40);
    for (const p of S.phrases) {
      assert.ok(p.notes.filter((n) => n[2] >= 0.1).length >= 4, JSON.stringify(p.notes));
      assert.match(p.mouth, /^\d+$/);
      assert.ok(Math.abs(p.mouth.length * S.fox.step - p.dur) < 0.2);
    }
  });

  test('the fox\'s tune sung back, in another key or an octave up, a bit faster or slower: a copy', () => {
    let caught = 0;
    S.phrases.forEach((p, i) => {
      const r = C.check(p, measure(sing(copyOf(p, [12, 5, 7, -3][i % 4], [0.85, 1, 1.15][i % 3]))));
      if (r.outcome === 'copy') caught++;
    });
    assert.ok(caught >= S.phrases.length * 0.9, `${caught} of ${S.phrases.length}`);
  });

  test('the fox\'s tune turned upside down (up where he went down): never a copy', () => {
    for (const p of S.phrases) {
      const fox = p.notes.filter((x) => x[2] >= 0.1);
      const parts = [[null, 0.3]];
      fox.forEach(([m, t, d], i) => { const nx = fox[i + 1]; parts.push([2 * fox[0][0] - m + 12, (nx ? nx[1] - t : d)]); });
      const r = C.check(p, measure(sing([...parts, [null, 0.4]])));
      assert.notEqual(r.outcome, 'copy', JSON.stringify({ p: p.notes, r }));
    }
  });

  // a seeded random, so these come out the same every run
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  test('a child\'s rough echo (notes a little off, one left out, faster or slower): mostly a copy', () => {
    seed = 11;
    let caught = 0;
    let n = 0;
    for (const p of S.phrases) {
      const fox = p.notes.filter((x) => x[2] >= 0.1);
      const sh = [12, 0, 5, -3, 7][n % 5];
      const k = 0.75 + rnd() * 0.6;
      const parts = [[null, 0.3]];
      fox.forEach(([m, t, d], i) => {
        if (i > 0 && i < fox.length - 1 && rnd() < 0.1) return;
        const nx = fox[i + 1];
        parts.push([m + sh + (rnd() - 0.5) * 1.2, Math.max(0.18, (nx ? nx[1] - t : d) * k) - 0.04], [null, 0.04]);
      });
      parts.push([null, 0.4]);
      n++;
      if (C.check(p, measure(sing(parts))).outcome === 'copy') caught++;
    }
    assert.ok(caught / n >= 0.85, `${caught} of ${n}`);
  });

  test('the fox\'s tune sung back the way people really sing, sliding from note to note: a copy', () => {
    // Kyle's playtest: real echoes scoop into each note and run them together, so the notes
    // don't split neatly; these were mostly taken for an answer of the student's own.
    seed = 3;
    let caught = 0;
    let n = 0;
    for (const p of S.phrases) {
      const fox = p.notes.filter((x) => x[2] >= 0.1);
      const sh = [12, 0, 5, -3, 7][n % 5];
      const k = 0.8 + rnd() * 0.5;
      const parts = [[null, 0.3]];
      let prev = fox[0][0] + sh - 2;
      fox.forEach(([m, t, d], i) => {
        const nx = fox[i + 1];
        const len = Math.max(0.2, (nx ? nx[1] - t : d) * k);
        const to = m + sh + (rnd() - 0.5) * 0.8;
        parts.push([prev, 0.09, to], [to, len - 0.09, to + (rnd() - 0.5) * 0.6]);
        prev = to;
      });
      parts.push([null, 0.4]);
      n++;
      if (C.check(p, measure(sing(parts))).outcome === 'copy') caught++;
    }
    assert.ok(caught / n >= 0.9, `${caught} of ${n}`);
  });

  test('made-up tunes (a child wandering round a five-note scale): a copy about 1 time in 50 at most', () => {
    const PENT = [0, 2, 4, 7, 9, 12, 14, 16];
    let wrong = 0;
    const N = 400;
    for (let k = 0; k < N; k++) {
      let i = k % 5;
      const base = 60 + (k % 8);
      const tune = [[null, 0.3]];
      for (let j = 0; j < 3 + (k % 6); j++) {
        i = Math.max(0, Math.min(7, i + [-2, -1, -1, 0, 1, 1, 2][(k * 7 + j * 3) % 7]));
        tune.push([base + PENT[i], [0.25, 0.3, 0.5, 0.6, 0.9][(k + j) % 5]]);
      }
      tune.push([null, 0.4]);
      if (C.check(S.phrases[k % S.phrases.length], measure(sing(tune))).outcome === 'copy') wrong++;
    }
    assert.ok(wrong / N <= 0.02, `${wrong} of ${N}`);
  });

  test('talking, or a word on one pitch: spoken, not a tune of their own', () => {
    seed = 5;
    const lu = C.check(S.phrases[0], measure(sing([[null, 0.3], [62, 0.35], [null, 0.1], [62, 0.35], [null, 0.1], [62, 0.5], [null, 0.4]])));
    assert.equal(lu.outcome, 'spoken', JSON.stringify(lu));
    const once = C.check(S.phrases[0], measure(sing([[null, 0.3], [60, 1.2], [null, 0.4]])));
    assert.equal(once.outcome, 'spoken', JSON.stringify(once));
    for (let k = 0; k < 20; k++) {
      // a sentence: syllables that slide in pitch, with breaks for the consonants
      const parts = [[null, 0.3]];
      let base = 55 + rnd() * 6;
      for (let i = 0; i < 6 + (k % 5); i++) {
        const len = 0.12 + rnd() * 0.14;
        const from = base + (rnd() - 0.5) * 3;
        parts.push([from, len, from - 2 - rnd() * 4], [null, 0.05 + rnd() * 0.07]);
        base -= 0.3;
      }
      parts.push([null, 0.4]);
      const r = C.check(S.phrases[k % S.phrases.length], measure(sing(parts)));
      assert.equal(r.outcome, 'spoken', JSON.stringify(r));
    }
  });

  test('sung, even short and simple: a tune', () => {
    for (const o of [[[67, 0.3], [64, 0.3], [67, 0.5]], [[60, 0.25], [62, 0.25], [64, 0.25], [62, 0.6]], [[72, 0.5], [67, 0.8]]]) {
      const r = C.check(S.phrases[3], measure(sing([[null, 0.3], ...o, [null, 0.4]])));
      assert.ok(['own', 'copy'].includes(r.outcome), JSON.stringify(r));
    }
  });

  test('nothing sung: silent', () => {
    assert.equal(C.check(S.phrases[0], measure(sing([[null, 3]]))).outcome, 'silent');
  });
});

/* A 16-bit mono WAV, for Chromium's fake mic (it plays the file on a loop). */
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
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fox-'));
  before(async () => { mock = await startMock({ headers: true }); });
  after(async () => { await mock.close(); fs.rmSync(dir, { recursive: true, force: true }); });

  const PHRASE = 5;
  async function open(voice) {
    const args = ['--autoplay-policy=no-user-gesture-required'];
    if (voice) args.push('--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${voice}`);
    const browser = await chromium.launch({ args });
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, ...(voice ? { permissions: ['microphone'] } : {}) })).newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && !/Failed to load resource|media|NotSupported/i.test(m.text()) && errors.push(m.text()));
    // the fox always sings the same phrase here
    await page.addInitScript((k) => {
      let song;
      Object.defineProperty(window, 'FOX_SONG', { configurable: true, get: () => song, set(v) { v.phrases = [v.phrases[k]]; song = v; } });
    }, PHRASE);
    await page.goto(`${mock.base}/videos/fox/?debug`);
    return { browser, page, errors };
  }
  /* What the fox made of the answer, from ?debug. */
  const judged = (page) => page.waitForFunction(() => /^(own|copy|silent|nomic) ·/.test(document.getElementById('debug').textContent), null, { timeout: 40000 })
    .then(() => page.textContent('#debug'));
  /* The answer, once the fox has sung: the fake mic starts its file when the mic opens (Play),
     and the fox listens from about 0.9 s (his hop) plus his phrase after Skip, for up to 12 s.
     Sung well after that, so a slow machine still has him listening by then. */
  const answer = (notes) => sing([[null, 8], ...notes, [null, 9]]);

  test('an answer of their own: the fox is happy and a star goes up', async () => {
    const voice = wav(path.join(dir, 'own.wav'), answer([[67, 0.5], [67, 0.5], [72, 0.5], [67, 0.9]]));
    const { browser, page, errors } = await open(voice);
    try {
      await page.click('#play');
      await page.click('#skip');
      const r = await judged(page);
      assert.match(r, /^own/, r);
      await page.waitForSelector('#stars svg');
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });

  test('the fox\'s tune sung back: "your own tune", and no star', async () => {
    const voice = wav(path.join(dir, 'copy.wav'), answer(copyOf(S.phrases[PHRASE], 12).slice(1, -1)));
    const { browser, page, errors } = await open(voice);
    try {
      await page.click('#play');
      await page.click('#skip');
      const r = await judged(page);
      assert.match(r, /^copy/, r);
      await page.waitForSelector('.bubble');
      assert.equal(await page.locator('#stars svg').count(), 0);
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });

  test('no mic: the rounds go on by time, End shows after four, and plays the outro', async () => {
    const { browser, page, errors } = await open(null);
    try {
      await page.click('#play');
      await page.waitForSelector('#skip:not(.hide)');
      assert.equal(await page.isVisible('#end'), false);
      await page.click('#skip');
      assert.match(await judged(page), /^nomic/);
      assert.equal(await page.getAttribute('#mic', 'aria-pressed'), 'false');
      assert.equal(await page.isVisible('#end'), false);
      await page.waitForSelector('#end:not(.hide)', { timeout: 60000 });
      assert.equal(await page.locator('#stars svg').count(), 4);
      await page.click('#end');
      await page.waitForFunction(() => /^outro/.test(document.getElementById('debug').textContent));
      await page.evaluate(() => { const v = [...document.querySelectorAll('#vids video')].find((x) => /outro/.test(x.src)); v.currentTime = v.duration || 18.4; });
      await page.waitForSelector('#again:not(.hide)', { timeout: 25000 });
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });

  test('Play starts Kyle\'s intro and nothing pauses it (the tap that readies the other clips mustn\'t)', async () => {
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    // Chromium here has no H.264: stand in for playing, and note every pause
    await page.addInitScript(() => {
      window.paused = [];
      HTMLMediaElement.prototype.play = function () { Object.defineProperty(this, 'paused', { configurable: true, value: false }); return Promise.resolve(); };
      HTMLMediaElement.prototype.pause = function () { window.paused.push(this.src.split('/').pop()); Object.defineProperty(this, 'paused', { configurable: true, value: true }); };
    });
    try {
      await page.goto(`${mock.base}/videos/fox/`);
      await page.click('#play');
      await page.waitForTimeout(500);
      assert.ok(!(await page.evaluate(() => window.paused)).includes('intro.mp4'));
      assert.equal(await page.evaluate(() => document.getElementById('kyle').classList.contains('on')), true);
    } finally { await browser.close(); }
  });

  test('never records, keeps or sends what it hears', () => {
    const files = ['echo/listen.js', 'fox/copy.js', 'fox/player.js', 'fox/fox.js', 'fox/forest.js', 'fox/song.js'];
    const src = files.map((f) => fs.readFileSync(new URL(`../videos/${f}`, import.meta.url), 'utf8')).join('\n')
      .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    for (const bad of ['MediaRecorder', 'fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'localStorage', 'sessionStorage', 'indexedDB', 'createObjectURL', 'cookie']) {
      assert.ok(!src.includes(bad), bad);
    }
  });
});

test('listen.js: quiet ends the listening once they have sung and stopped', async () => {
  // the live listener's rule, on its own: voice then quiet
  const src = fs.readFileSync(new URL('../videos/echo/listen.js', import.meta.url), 'utf8');
  assert.match(src, /quiet && voiced >= MIN_SING && t - lastVoice >= quiet/);
});
