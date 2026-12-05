/* Charlie Over the Ocean (videos/charlie/): how a verse sung back sizes the catch, in Node on
   made-up singing (with the speakers' sound reaching the mic), the catches, and the player in
   Chromium: a child singing into a fake mic fishes something up, a silent mic and a refused
   one get Kyle's mic reactions and no fishing, and Done plays the outro. */
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

await import('../videos/echo/listen.js');
await import('../videos/charlie/score.js');
await import('../videos/charlie/catches.js');
const L = globalThis.EchoListen;
const SC = globalThis.CharlieScore;
const CC = globalThis.CharlieCatches;
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const RATE = 48000;
const NOTES = [['G3', 'A3', 'C4'], ['G3', 'D3'], ['G3', 'A3', 'C4'], ['G3', 'D3']];
const hz = (n) => 440 * 2 ** ((L.midiOf(n) - 69) / 12);
const up = (n, by) => L.midiOf(n) + by;

/* Singing: [note or null, seconds] pieces, with a little vibrato and breath noise. */
function sing(parts, amp = 0.3) {
  const out = [];
  let ph = 0;
  let t = 0;
  for (const [note, len] of parts) {
    for (let i = 0; i < len * RATE; i++, t++) {
      let x = (Math.random() - 0.5) * 0.002;
      if (note != null) {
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
const mix = (a, b) => a.map((x, i) => x + (b[i] || 0));

/* What the listener measures, every 40 ms over the last 2048 samples. */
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

/* Kyle's line through the speakers, as the mic hears it; then the gap: the banjo (turned
   down by duck dB, Infinity: muted) and whatever the student sings (echo(k) -> samples or null). */
const heardBefore = new Map(); // the same speakers measured once (measuring is the slow part)
const once = (key, f) => (heardBefore.has(key) ? heardBefore.get(key) : heardBefore.set(key, f()).get(key));
function verse(echo, { speaker = 0.3, duck = SC.DUCK_DB } = {}) {
  return NOTES.map((notes, k) => {
    const call = once(`call ${k} ${speaker}`, () => measure(sing(notes.map((n) => [n, 1.4 / notes.length]), speaker)));
    const banjo = sing([[NOTES[k][0], 0.5], ['D4', 0.5], [NOTES[k][0], 0.5], ['B3', 0.5]], speaker * 0.5 * 10 ** (-duck / 20));
    const voice = echo(k);
    return { call, echo: voice ? measure(mix(banjo, voice)) : once(`banjo ${k} ${speaker} ${duck}`, () => measure(banjo)), notes };
  });
}
const child = (shift = 12, amp = 0.25) => (k) => sing([[null, 0.15], ...NOTES[k].map((n) => [up(n, shift), 1.3 / NOTES[k].length]), [null, 0.3]], amp);

describe('the size of the catch', () => {
  test('sung back in tune, a child an octave up or a grown-up as sung: a big catch', () => {
    for (const shift of [12, 0]) {
      const r = SC.verse({ lines: verse(child(shift)) });
      assert.equal(r.tier, 4, `shift ${shift}: ${JSON.stringify(r)}`);
    }
  });

  test('silence, with the banjo still playing through the speakers: nothing, and no fishing', () => {
    for (const speaker of [0.05, 0.3, 0.9]) {
      const r = SC.verse({ lines: verse(() => null, { speaker }) });
      assert.equal(r.tier, 1, `speakers at ${speaker}: ${JSON.stringify(r)}`);
      assert.equal(r.reason, 'silent');
    }
  });

  test('where the video can\'t be turned down (iPads) it is muted in the gaps: silence is still nothing', () => {
    const muted = { duck: Infinity };
    const r = SC.verse({ lines: verse(() => null, muted), duck: SC.MUTE_DB });
    assert.equal(r.tier, 1, JSON.stringify(r));
    assert.equal(SC.verse({ lines: verse(child(), muted), duck: SC.MUTE_DB }).tier, 4);
  });

  test('singing far too quietly to hear over the speakers: nothing', () => {
    const r = SC.verse({ lines: verse(child(12, 0.004)) });
    assert.equal(r.tier, 1, JSON.stringify(r));
  });

  test('no mic: nothing, and Kyle asks about the mic', () => {
    assert.deepEqual(SC.verse({ mic: false, lines: verse(child()) }).reason, 'nomic');
    assert.equal(SC.verse({ mic: false }).tier, 1);
  });

  test('one line sung: a little something', () => {
    const r = SC.verse({ lines: verse((k) => (k === 2 ? child()(k) : null)) });
    assert.equal(r.tier, 2, JSON.stringify(r));
  });

  test('a semitone off, or one wrong note held: smaller than in tune', () => {
    const tuned = SC.verse({ lines: verse(child()) }).score;
    const off = SC.verse({ lines: verse(child(13)) });
    const drone = SC.verse({ lines: verse(() => sing([[null, 0.15], ['F#4', 1.3], [null, 0.3]], 0.25)) });
    for (const r of [off, drone]) {
      assert.ok(r.tier >= 2 && r.tier <= 3, JSON.stringify(r));
      assert.ok(r.score < tuned - 0.2, `${r.score} vs ${tuned}`);
    }
  });
});

describe('the catches', () => {
  test('each one is drawn, and a tier has at least one fish for Kyle\'s "nice fish"', () => {
    const ids = new Set();
    for (const c of CC.LIST) {
      assert.ok(!ids.has(c.id), c.id);
      ids.add(c.id);
      const svg = c.draw();
      assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 200 150">/, c.id);
      assert.ok(!/undefined|NaN/.test(svg), c.id);
      assert.ok(c.size[0] > 0 && c.size[1] >= c.size[0], c.id);
    }
    for (const t of [2, 3, 4, 5]) assert.ok(CC.LIST.some((c) => c.tier === t && c.fish), `tier ${t}`);
  });

  test('two drawings of one fish never share a clip-path id', () => {
    const ids = [CC.LIST.find((c) => c.id === 'clownfish').draw(), CC.LIST.find((c) => c.id === 'clownfish').draw()]
      .map((s) => /clipPath id="([^"]+)"/.exec(s)[1]);
    assert.notEqual(ids[0], ids[1]);
  });

  test('rare catches only come from the top of the big catches', () => {
    const low = () => 0; // always the luckiest roll: rare whenever it may be
    for (const [tier, score] of [[2, 0.2], [3, 0.5], [4, 0.6], [4, 0.74]]) {
      assert.notEqual(CC.pick(tier, score, low).tier, 5, `${tier} ${score}`);
    }
    assert.equal(CC.pick(4, 0.9, low).tier, 5);
    assert.equal(CC.pick(4, 0.9, () => 0.99).tier, 4, 'and only now and then');
    for (const t of [2, 3, 4]) for (let i = 0; i < 20; i++) assert.equal(CC.pick(t, 0).tier, t);
  });

  test('a reaction that says "fish" gets a fish, and lately caught ones wait', () => {
    for (const t of [2, 3, 4]) for (let i = 0; i < 20; i++) assert.ok(CC.pick(t, 0, Math.random, [], true).fish);
    const all3 = CC.LIST.filter((c) => c.tier === 3).map((c) => c.id);
    const recent = all3.slice(0, -1);
    for (let i = 0; i < 10; i++) assert.equal(CC.pick(3, 0, Math.random, recent).id, all3[all3.length - 1]);
  });

  test('sizes read in inches, then feet', () => {
    const c = (a, b) => ({ size: [a, b] });
    assert.equal(CC.sizeText(c(8, 8), () => 0), '8 in');
    assert.equal(CC.sizeText(c(1, 3), () => 0), '1 in');
    assert.equal(CC.sizeText(c(30, 30), () => 0), '2½ ft');
    assert.equal(CC.sizeText(c(36, 36), () => 0), '3 ft');
    assert.equal(CC.sizeText(c(300, 600), () => 1), '50 ft');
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
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'charlie-'));
  before(async () => { mock = await startMock({ headers: true }); });
  after(async () => { await mock.close(); fs.rmSync(dir, { recursive: true, force: true }); });

  async function open(voice) {
    const args = ['--autoplay-policy=no-user-gesture-required'];
    if (voice) args.push('--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${voice}`);
    const browser = await chromium.launch({ args });
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, ...(voice ? { permissions: ['microphone'] } : {}) })).newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(`${mock.base}/videos/charlie/?debug`);
    return { browser, page, errors };
  }
  /* The clip on top: its file's name. */
  const showing = (page) => page.evaluate(() => {
    const v = [...document.querySelectorAll('video.on')].sort((a, b) => b.style.zIndex - a.style.zIndex)[0];
    return v ? v.src.split('/').pop().replace('.mp4', '') : null;
  });
  const heard = (page) => page.waitForFunction(() => /tier \d/.test(document.getElementById('debug').textContent), null, { timeout: 40000 })
    .then(() => page.textContent('#debug')).then((t) => ({ tier: +/tier (\d)/.exec(t)[1], reason: /\((\w+)\)/.exec(t)[1], text: t }));
  /* Play, skip the intro, and Start a verse. */
  async function startVerse(page) {
    await page.click('#play');
    await page.click('#skip');
    await page.click('#start', { force: true }); // it breathes, so it is never still
    await page.waitForFunction(() => [...document.querySelectorAll('video.on')].some((v) => /verse\d/.test(v.src)), null, { timeout: 5000 });
  }

  test('sung back: the student fishes up a catch sized by the singing, and Kyle reacts to it', async () => {
    const voice = wav(path.join(dir, 'child.wav'), sing([['G4', 0.4], ['A4', 0.4], ['C5', 0.6], ['G4', 0.5], ['D4', 0.7], [null, 0.2]]));
    const { browser, page, errors } = await open(voice);
    try {
      await startVerse(page);
      assert.equal(await page.getAttribute('#mic', 'aria-pressed'), 'true');
      const r = await heard(page);
      assert.ok(r.tier >= 3, r.text);
      await page.waitForSelector('.game:not(.hide)');
      assert.equal(await showing(page), 'idle', 'the banjo plays while they fish');
      await page.click('.sea');
      await page.waitForFunction(() => document.querySelector('.sea').getAttribute('aria-label') === 'Reel', null, { timeout: 10000 });
      await page.click('.sea');
      await page.waitForSelector('.card:not(.hide):not(.rising)', { timeout: 5000 });
      const name = await page.textContent('.card .name');
      const caught = CC.LIST.find((c) => c.name === name);
      assert.ok(caught, name);
      assert.match(await page.textContent('.card .size'), /^\d+(½)? (in|ft)$/);
      assert.ok(caught.tier === r.tier || (caught.tier === 5 && r.tier === 4), `${name} for tier ${r.tier}`);
      await page.waitForFunction(() => [...document.querySelectorAll('video.on')].some((v) => /\/r\d\w\.mp4$/.test(v.src)), null, { timeout: 5000 });
      const reaction = await showing(page);
      assert.equal(reaction[1], String(Math.min(4, caught.tier)), reaction);
      if (['r2b', 'r3a', 'r4a'].includes(reaction)) assert.ok(caught.fish, `${reaction} says "fish": ${name}`);
      await page.waitForSelector('#start:not(.hide)', { timeout: 15000 });
      assert.equal(await page.locator('.bucket .ico').count(), 1);
      assert.ok(await page.isVisible('#done'));
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });

  test('a silent mic: Kyle didn\'t hear that one, and there is no fishing', async () => {
    const quiet = wav(path.join(dir, 'quiet.wav'), sing([[null, 2]]));
    const { browser, page, errors } = await open(quiet);
    try {
      await startVerse(page);
      const r = await heard(page);
      assert.equal(r.reason, 'silent', r.text);
      await page.waitForFunction(() => [...document.querySelectorAll('video.on')].some((v) => /\/r1\w\.mp4$/.test(v.src)), null, { timeout: 5000 });
      assert.ok(['r1a', 'r1c'].includes(await showing(page)));
      assert.ok(await page.locator('.game').evaluate((g) => g.classList.contains('hide')));
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });

  test('mic refused: Kyle asks about the mic, then Done plays the outro, and Again goes back to the banjo', async () => {
    const { browser, page, errors } = await open(null);
    try {
      await startVerse(page);
      assert.equal(await page.getAttribute('#mic', 'aria-pressed'), 'false');
      // on to the end of the verse
      await page.evaluate(() => { const v = [...document.querySelectorAll('video.on')].find((x) => /verse/.test(x.src)); v.currentTime = v.duration - 0.4; });
      const r = await heard(page);
      assert.equal(r.reason, 'nomic', r.text);
      await page.waitForFunction(() => [...document.querySelectorAll('video.on')].some((v) => /\/r1\w\.mp4$/.test(v.src)), null, { timeout: 5000 });
      assert.ok(['r1b', 'r1c'].includes(await showing(page)));
      await page.evaluate(() => { const v = [...document.querySelectorAll('video.on')].find((x) => /\/r1/.test(x.src)); v.currentTime = v.duration - 0.3; });
      await page.waitForSelector('#done:not(.hide)', { timeout: 5000 });
      await page.click('#done');
      await page.waitForFunction(() => [...document.querySelectorAll('video.on')].some((v) => /outro/.test(v.src)), null, { timeout: 5000 });
      await page.evaluate(() => { const v = [...document.querySelectorAll('video')].find((x) => /outro/.test(x.src)); v.currentTime = v.duration - 0.3; });
      await page.waitForSelector('#again:not(.hide)', { timeout: 5000 });
      await page.click('#again');
      await page.waitForSelector('#start:not(.hide)');
      assert.equal(await showing(page), 'idle');
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });

  test('never records, keeps or sends what it hears', () => {
    const files = ['echo/listen.js', 'charlie/score.js', 'charlie/player.js', 'charlie/game.js', 'charlie/catches.js', 'charlie/song.js'];
    const src = files.map((f) => fs.readFileSync(new URL(`../videos/${f}`, import.meta.url), 'utf8')).join('\n')
      .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''); // code only, not comments
    for (const bad of ['MediaRecorder', 'fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'localStorage', 'sessionStorage', 'indexedDB', 'createObjectURL', 'cookie']) {
      assert.ok(!src.includes(bad), bad);
    }
  });
});
