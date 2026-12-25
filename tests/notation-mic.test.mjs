/* The music waiting for what somebody plays or sings to the microphone (notation/ear.js): what's right, what isn't and what's
   only the last note still sounding; and the button for it under a shared tune (along.js), in Chromium with a pretend one. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from '../notation/tune.js';
import { pack } from '../notation/link.js';
import { follower, judge, notesIn, risen } from '../notation/ear.js';
import { fill, station, settled } from './notation-page.mjs';

/* Some pitches as they're heard, one every 20 ms from a time on: '71 71 - 69.2', with ~ for one that isn't clear. */
const heard = (from, text) => text.split(' ').flatMap((x, k) => (x === '-' ? [] : [{ t: from + k / 50, midi: parseFloat(x), clarity: x.endsWith('~') ? 0.6 : 0.97 }]));
const right = (list, begun, more) => judge(list, begun, { need: [71], since: 1, now: 2, ...more }).right;

test('it’s right once it’s been heard three times running, a bit out of tune or in another octave, but not when it isn’t clear', () => {
  assert.equal(right(heard(1.1, '71 71'), [], { was: 69 }), undefined);
  assert.equal(right(heard(1.1, '71 71 71'), [], { was: 69 }), 71);
  assert.equal(right(heard(1.1, '83.4 83.3 83.2'), [], { was: 69 }), 71);
  assert.equal(right(heard(1.1, '58.6 58.7 58.7'), [], { was: 69 }), 71);
  assert.equal(right(heard(1.1, '71 71~ - - - 71 71'), [], { was: 69 }), undefined);
  assert.equal(right(heard(1.1, '70 72 70.2'), [], { was: 69 }), undefined);
  assert.equal(right(heard(0.9, '71 71 71 71'), [], { was: 69 }), undefined, 'before it was waited for');
  assert.equal(judge(heard(1.1, '67 67 67'), [], { need: [71, 67, 62], was: 69, since: 1, now: 2 }).right, 67, 'any one of a chord');
  assert.equal(judge(heard(1.1, '70.4 70.4 70.4'), [], { need: [71], was: 70, since: 1, now: 2 }).right, undefined, 'it may be only the last one');
});

test('the same note again has to begin again; one an octave away is another note', () => {
  const on = heard(1, '71 71 71 71 71 71 71 71 71 71');
  assert.equal(right(on, [0.9], { was: 71 }), undefined);
  assert.equal(right(on, [0.9, 1.05], { was: 71 }), undefined, 'that’s still the one before beginning');
  assert.equal(right(on, [0.9, 1.1], { was: 71 }), 71);
  assert.equal(right(on, [], {}), undefined, 'nor what was there before it waited');
  assert.equal(right(on, [1.1], {}), 71);
  assert.equal(right(on, [], { was: 59, at: 58.8 }), 71);
  assert.equal(right(on, [], { was: 59, at: 70.8 }), undefined);
});

test('what rings on or is many at once is told by what got louder, when nothing else is sure', () => {
  assert.equal(right([], [], { was: 69, rose: [{ t: 1.2, key: 11 }] }), 71);
  assert.equal(right([], [], { was: 69, rose: [{ t: 1.2, key: 9 }] }), undefined);
  assert.equal(right([], [], { was: 71, rose: [{ t: 1.05, key: 11 }] }), undefined);
  assert.equal(right(heard(1.22, '69 69 69'), [], { was: 67, rose: [{ t: 1.2, key: 11 }] }), undefined);
  // An AnalyserNode's peaks: an A with its overtones over a B that's dying away.
  const peaks = (list) => { const out = new Float32Array(2048).fill(-120); for (const [f, db] of list) { const i = Math.round(f / 12); out[i] = db; out[i - 1] = out[i + 1] = db - 12; } return out; };
  const before = notesIn(peaks([[494, -30], [988, -45]]), 12), after = notesIn(peaks([[494, -38], [988, -52], [440, -28], [880, -34], [1319, -46]]), 12);
  assert.deepEqual([before.indexOf(Math.max(...before)), risen(before, after), risen(before, before)], [11, 9, null]);
});

test('something else is said to be, once it’s held', () => {
  const other = (list, more) => judge(list, [], { need: [71], was: 69, since: 1, now: 1.26, ...more }).other;
  assert.equal(other(heard(1.1, '66 66 66.1 66 66')), undefined);
  assert.equal(other(heard(1.1, '66 66 66.1 66 66 66.2 66')), 66);
  assert.equal(other(heard(1.1, '69 69 69 69 69 69 69')), undefined, 'the last one can go on');
  assert.equal(other(heard(1.1, '62 63 64 65 66 67 68')), undefined, 'a slide is none of them');
  assert.equal(other(heard(1.1, '66 66 66.1 66 66 66.2 66'), { now: 1.6 }), undefined, 'not any more');
});

test('a sound that drops and comes back has begun again', () => {
  const rate = 8000, loud = new Float32Array(256).fill(-120), them = follower(), wave = (level) => Float32Array.from({ length: 512 }, (_, i) => level(i) * Math.sin(i));
  const at = (now, level) => them.look(now, heard(now - 0.1, '71 71 71 71 71'), { loud, wave: wave(level), rate }).right;
  them.waits([71], 71, 1);
  assert.equal(at(1.2, () => 0.3), undefined);
  assert.equal(at(1.25, () => 0.28), undefined);
  assert.equal(at(1.3, (i) => (i > 300 ? 0.05 : 0.28)), undefined, 'it only drops');
  assert.equal(at(1.4, (i) => (i > 100 ? 0.3 : 0.05)), 71);
});

test('what it hears is never recorded, kept or sent', () => {
  const code = fs.readFileSync(new URL('../notation/ear.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
  for (const bad of ['MediaRecorder', 'recordStart', 'fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'EventSource', 'localStorage', 'sessionStorage', 'indexedDB', 'createObjectURL', 'cookie', 'remember', 'destination']) assert.ok(!code.includes(bad), bad);
});

/* ---- On the page ---- */

const BUNS = 'B4:48 A4:48 G4:96 G4:48 G4:48 A4:96', at = station();
/* A shared tune, open, with a microphone that hears what blow() plays into it. */
async function open(more = '', about = {}) {
  const p = await at.page({ viewport: { width: 1100, height: 760 } });
  await p.addInitScript(() => {
    window.tracks = [];
    window.session = { type: 'auto' };
    Object.defineProperty(navigator, 'audioSession', { value: window.session });
    let room, into;
    navigator.mediaDevices.getUserMedia = async (asked) => {
      if (window.refuse) throw new DOMException('no', window.refuse);
      window.asked = asked.audio;
      room ||= new AudioContext();
      into ||= room.createMediaStreamDestination();
      const stream = into.stream.clone();
      window.tracks.push(...stream.getTracks());
      return stream;
    };
    /* A recorder's sound, for so many seconds; done once it's over. */
    window.blow = (midi, secs) => new Promise((done) => {
      const t = room.currentTime + 0.02, g = room.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.3, t + 0.02);
      g.gain.setValueAtTime(0.3, t + secs - 0.03);
      g.gain.linearRampToValueAtTime(0, t + secs);
      g.connect(into);
      for (const [k, level] of [[1, 1], [2, 0.3], [3, 0.15]]) {
        const o = room.createOscillator(), one = room.createGain();
        o.frequency.value = k * 440 * 2 ** ((midi - 69) / 12);
        one.gain.value = level;
        o.connect(one).connect(g);
        o.start(t);
        o.stop(t + secs);
        if (k === 1) o.onended = () => setTimeout(done, 90);
      }
    });
  });
  const t = T.newTune({ title: 'Buns', key: 1, measures: 1 });
  fill(t, BUNS);
  await p.goto(`${at.mock.base}/notation/#t=${await pack(Object.assign(t, about))}${more}`);
  await p.waitForSelector('.ns-view[data-drawn]');
  await settled(p);
  return p;
}
const press = async (p, name) => { await p.click(`.ns button:text-is("${name}")`); await p.waitForTimeout(30); };
const mic = '.ns-along .ns-mic', next = (p) => p.$$eval('.ns-along .next', (l) => l.map((x) => x.ariaLabel || x.textContent).join(' '));
const live = (p) => p.evaluate(() => [window.tracks.filter((x) => x.readyState === 'live').length, window.session.type]);
/* Once it's open and past what the page itself last played. */
const listening = async (p) => { await p.waitForFunction(() => window.tracks.some((x) => x.readyState === 'live')); await p.waitForTimeout(600); };
const blow = (p, midi, secs = 0.3) => p.evaluate(([midi, secs]) => window.blow(midi, secs), [midi, secs]);
/* Plays what it waits for: what it waits for then. */
async function plays(p, midi) {
  const was = await p.$eval('.ns-now', (x) => x.style.left);
  await blow(p, midi);
  await p.waitForFunction((was) => document.querySelector('.ns-now').style.left !== was, was, { timeout: 4000 });
  return next(p);
}

test('it goes on as they play on an instrument of their own, shows what isn’t it, and closes when it’s done', async () => {
  const p = await open('&on=piano');
  assert.equal(await p.isVisible(mic), false, 'only when it waits');
  await press(p, 'Wait for me');
  await p.click(mic);
  await listening(p);
  assert.deepEqual([await live(p), await p.evaluate(() => window.asked), await next(p)], [[1, 'play-and-record'], { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, 'B4']);
  const seen = [];
  for (const midi of [83, 81, 79, 79, 79]) seen.push(await plays(p, midi));
  assert.deepEqual(seen, ['A4', 'G4', 'G4', 'G4', 'A4'], 'an octave up, and three of the same');
  const wrong = blow(p, 78, 0.7);
  await p.waitForSelector('.ns-along .miss');
  assert.deepEqual([await p.getAttribute('.ns-along .miss', 'aria-label'), await p.textContent(`${mic} b`), await next(p)], ['F4 sharp', 'F♯', 'A4'], 'nearest to what’s next');
  await wrong;
  await p.waitForFunction(() => !document.querySelector('.ns-along .miss') && !document.querySelector('.ns-mic b').textContent);
  // What the page plays itself doesn't count: a press, or the tune.
  await p.keyboard.press('g');
  await p.waitForTimeout(450);
  assert.equal(await next(p), 'A4');
  await p.keyboard.press('Space');
  await p.waitForSelector('.ns-along .on');
  await blow(p, 69);
  await p.keyboard.press('Space');
  assert.equal(await next(p), 'A4');
  await p.waitForTimeout(400);
  assert.deepEqual([await plays(p, 69), await p.textContent('.ns-status')], ['B4', 'You played all of it!']);
  await p.click(mic);
  assert.deepEqual(await live(p), [0, 'playback']);
  const leave = () => p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true }); document.dispatchEvent(new Event('visibilitychange')); });
  for (const [way, does] of Object.entries({ 'Wait for me': press, 'Play along': press, Present: press, 'leaving the page': leave })) {
    if (!await p.isVisible('.ns-along')) await press(p, 'Play along');
    if (!await p.isVisible(mic)) await press(p, 'Wait for me');
    await p.click(mic);
    await listening(p);
    await does(p, way);
    assert.deepEqual(await live(p), [0, 'playback'], way);
    if (way === 'Present') await p.click('.ns-stage [aria-label="Close"]');
  }
  await at.done(p);
});

test('for a recorder, or nothing but the music, it’s opened with Wait for me; a clarinet’s notes are called what it reads; a browser can refuse', async () => {
  const p = await open('&for=recorder&on=own'), names = () => p.$$eval('.ns-blown b', (l) => l.map((x) => x.textContent));
  await press(p, 'Wait for me');
  await listening(p);
  assert.deepEqual(await names(), ['B', 'A'], 'what it waits for is the big one');
  await plays(p, 83);
  assert.deepEqual(await names(), ['A', 'G']);
  await p.click('summary:text-is("View")');
  await p.selectOption('.ns-look [aria-label="Your instrument"]', 'clarinet');
  await p.click('summary:text-is("View")');
  await p.selectOption('.ns-along select', 'none');
  await settled(p);
  await p.waitForTimeout(400);
  assert.deepEqual([await live(p), await p.locator('.ns-along button').count()], [[1, 'play-and-record'], 3]);
  const wrong = blow(p, 65, 0.6);
  await p.waitForFunction((mic) => document.querySelector(`${mic} b`).textContent === 'G', mic);
  await wrong;
  await p.click(mic);
  for (const [name, says] of [['NotAllowedError', 'The browser won’t let this page use the microphone. Allow it in its settings for this site.'], ['NotReadableError', 'The microphone didn’t start. Something else may be using it.']]) {
    await p.evaluate((name) => { window.refuse = name; }, name);
    await p.click(mic);
    await p.waitForFunction((says) => document.querySelector('.ns-status').textContent === says, says);
    assert.deepEqual([await p.getAttribute(mic, 'aria-pressed'), await live(p)], ['false', [0, 'playback']]);
  }
  await at.done(p);
});
