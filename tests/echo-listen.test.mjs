/* Sing-back listening for echo videos (videos/echo/): the judging in Node on made-up singing,
   then the player in Chromium with a fake mic singing into it (a child an octave up, too quiet,
   wrong notes), and with the mic refused. */
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

await import('../videos/echo/listen.js');
const L = globalThis.EchoListen;
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const RATE = 48000;
const hz = (n) => 440 * 2 ** ((L.midiOf(n) - 69) / 12); // n: 'G4' or a MIDI number

/* Singing: [note or null, seconds] pieces, with a little vibrato and breath noise. */
function sing(parts, amp = 0.3) {
  const out = [];
  let ph = 0;
  let t = 0;
  for (const [note, len] of parts) {
    for (let i = 0; i < len * RATE; i++, t++) {
      let x = (Math.random() - 0.5) * 0.002;
      if (note) {
        const f = hz(note) * (1 + 0.006 * Math.sin(2 * Math.PI * 5.5 * t / RATE));
        ph += 2 * Math.PI * f / RATE;
        const env = Math.min(1, i / 1200, (len * RATE - i) / 1200);
        x += amp * env * (Math.sin(ph) + 0.4 * Math.sin(2 * ph) + 0.15 * Math.sin(3 * ph));
      }
      out.push(x);
    }
  }
  return Float32Array.from(out);
}

/* What the listener measures from it, every 40 ms over the last 2048 samples. */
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

const SOL_MI = { notes: ['G4', 'E4'] };

describe('judging an echo', () => {
  test('reads notes and pitches', () => {
    assert.equal(L.midiOf('G4'), 67);
    assert.equal(L.midiOf('Eb4'), 63);
    assert.equal(L.midiOf('F#3'), 54);
    for (const n of ['E3', 'G4', 'C6']) {
      const p = L.pitchOf(sing([[n, 0.1]]).subarray(0, 2048), RATE);
      assert.ok(Math.abs(69 + 12 * Math.log2(p.hz / 440) - L.midiOf(n)) < 0.2, n);
    }
  });

  test('sung right, in the video\'s octave or a child\'s an octave up: great', () => {
    for (const [a, b] of [['G4', 'E4'], ['G5', 'E5'], ['G3', 'E3']]) {
      const r = L.judge(measure(sing([[null, 0.3], [a, 0.45], [b, 0.6], [null, 0.6]])), SOL_MI);
      assert.equal(r.outcome, 'great', `${a} ${b}: ${JSON.stringify(r)}`);
    }
  });

  test('a quarter tone flat is still right; a semitone is not', () => {
    const r = L.judge(measure(sing([[66.5, 0.45], [63.5, 0.6]])), SOL_MI);
    assert.equal(r.outcome, 'great', JSON.stringify(r));
    assert.equal(L.judge(measure(sing([['F#4', 0.45], ['Eb4', 0.6]])), SOL_MI).outcome, 'again');
    assert.equal(L.judge(measure(sing([['F#4', 0.45], ['Eb4', 0.6]])), { ...SOL_MI, tolerance: 1.2 }).outcome, 'great', 'unless the video allows it');
  });

  test('silence, or singing too quietly: louder', () => {
    assert.equal(L.judge(measure(sing([[null, 2]])), SOL_MI).outcome, 'louder');
    const quiet = L.judge(measure(sing([['G4', 0.45], ['E4', 0.6]], 0.004)), SOL_MI);
    assert.equal(quiet.outcome, 'louder', JSON.stringify(quiet));
    assert.equal(L.judge(measure(sing([['G4', 0.1], [null, 1]])), SOL_MI).outcome, 'louder', 'a blip is not an echo');
  });

  test('sung twice over: great', () => {
    const r = L.judge(measure(sing([['G4', 0.4], ['E4', 0.4], [null, 0.2], ['G4', 0.4], ['E4', 0.4]])), SOL_MI);
    assert.equal(r.outcome, 'great', JSON.stringify(r));
  });

  test('sol-mi with extra notes, or only half of it: again', () => {
    for (const parts of [[['G4', 0.4], ['C5', 0.4], ['A4', 0.4], ['E4', 0.4]], [['G4', 0.9]]]) {
      const r = L.judge(measure(sing(parts)), SOL_MI);
      assert.equal(r.outcome, 'again', JSON.stringify(r));
    }
  });

  test('loud but the wrong notes: again', () => {
    for (const parts of [[['B4', 0.45], ['C5', 0.6]], [['C4', 1.0]], [['D4', 0.5], ['B4', 0.5]]]) {
      const r = L.judge(measure(sing(parts)), SOL_MI);
      assert.equal(r.outcome, 'again', JSON.stringify(r));
    }
  });

  test('in another key: wrong when the key matters, right when it is free', () => {
    const f = measure(sing([['A4', 0.45], ['F#4', 0.6]]));
    assert.equal(L.judge(f, SOL_MI).outcome, 'again');
    assert.equal(L.judge(f, { ...SOL_MI, key: 'free' }).outcome, 'great');
    const wrongShape = measure(sing([['A4', 0.45], ['B4', 0.6]]));
    assert.equal(L.judge(wrongShape, { ...SOL_MI, key: 'free' }).outcome, 'again');
  });

  test('a whole class: loudness only', () => {
    const loud = measure(sing([['C4', 0.4], ['B4', 0.4]]));
    assert.equal(L.judge(loud, { pitch: false }).outcome, 'great');
    assert.equal(L.judge(measure(sing([[null, 1]])), { pitch: false }).outcome, 'louder');
  });

  test('the loudness bar can be set per video', () => {
    const f = measure(sing([['G4', 0.45], ['E4', 0.6]], 0.03));
    assert.equal(L.judge(f, SOL_MI).outcome, 'great');
    assert.equal(L.judge(f, { ...SOL_MI, minDb: -20 }).outcome, 'louder');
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

describe('the echo player in Chromium', { concurrency: true }, () => {
  let mock;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'echo-'));
  before(async () => { mock = await startMock({ headers: true }); });
  after(async () => { await mock.close(); fs.rmSync(dir, { recursive: true, force: true }); });

  /* Opens the demo with a fake mic singing `voice` (or the mic refused), and plays it. */
  async function open(voice) {
    const args = ['--autoplay-policy=no-user-gesture-required'];
    if (voice) args.push('--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${voice}`);
    const browser = await chromium.launch({ args });
    const page = await (await browser.newContext(voice ? { permissions: ['microphone'] } : {})).newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(`${mock.base}/videos/echo/?debug`);
    return { browser, page, errors };
  }
  const nextCard = (page, after) => page.waitForFunction((a) => {
    const c = document.getElementById('card');
    return c.classList.contains('on') && c.textContent !== a && c.textContent;
  }, after, { timeout: 15000 }).then((h) => h.jsonValue());

  // A child singing sol-mi back an octave up, over and over.
  const child = () => wav(path.join(dir, 'child.wav'), sing([['G5', 0.4], ['E5', 0.5], [null, 0.3]]));

  test('sung back right: the great clip, then the next call', async () => {
    const { browser, page, errors } = await open(child());
    try {
      await page.click('#play');
      await page.waitForFunction(() => document.getElementById('card').textContent === 'call_1');
      assert.equal(await nextCard(page, 'call_1'), 'great');
      assert.match(await page.textContent('#debug'), /"outcome":"great"/);
      assert.equal(await nextCard(page, 'great'), 'call_2');
      assert.equal(await page.getAttribute('#mic', 'aria-pressed'), 'true');
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });

  test('too quiet: louder, a second go, then onward', async () => {
    const quiet = wav(path.join(dir, 'quiet.wav'), sing([['G5', 0.4], ['E5', 0.5], [null, 0.3]], 0.003));
    const { browser, page } = await open(quiet);
    try {
      await page.click('#play');
      await page.waitForFunction(() => document.getElementById('card').textContent === 'call_1');
      assert.equal(await nextCard(page, 'call_1'), 'louder');
      assert.equal(await nextCard(page, 'louder'), 'call_1');
      assert.equal(await nextCard(page, 'call_1'), 'onward');
      assert.equal(await nextCard(page, 'onward'), 'call_2');
    } finally { await browser.close(); }
  });

  test('wrong notes: again', async () => {
    const wrong = wav(path.join(dir, 'wrong.wav'), sing([['B4', 0.4], ['C5', 0.5], [null, 0.3]]));
    const { browser, page } = await open(wrong);
    try {
      await page.click('#play');
      await page.waitForFunction(() => document.getElementById('card').textContent === 'call_1');
      assert.equal(await nextCard(page, 'call_1'), 'again');
    } finally { await browser.close(); }
  });

  test('mic refused: the song plays straight through, with time to sing', async () => {
    const { browser, page, errors } = await open(null);
    try {
      await page.click('#play');
      await page.waitForFunction(() => document.getElementById('card').textContent === 'call_1');
      assert.equal(await page.getAttribute('#mic', 'aria-pressed'), 'false');
      const t0 = Date.now();
      assert.equal(await nextCard(page, 'call_1'), 'call_2');
      assert.ok(Date.now() - t0 > 2500, 'the echo still gets its time');
      await page.waitForSelector('#again:not(.hide)', { timeout: 30000 });
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });

  test('never records, keeps or sends what it hears', () => {
    const src = ['listen.js', 'player.js'].map((f) => fs.readFileSync(new URL(`../videos/echo/${f}`, import.meta.url), 'utf8')).join('\n')
      .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''); // code only, not comments
    for (const bad of ['MediaRecorder', 'fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'localStorage', 'indexedDB', 'createObjectURL']) {
      assert.ok(!src.includes(bad), bad);
    }
  });
});
