/* Old Bald Eagle (videos/old-bald-eagle/): Kyle's clips, the shuffled freeze music (band.js, on a
   pretend audio clock), and the player in Chromium on a fast-forwarded clock: the intro's show, the
   first verse, hatching (all of them, or ▶ after some), the sum (a wrong number, then the right
   one), the verse for that number, on up to twelve, the freeze game (only the wigglers go home),
   and the outro by catching them all, Finish and End. How it sounds (no gap or jump where the
   parts join, silence in a freeze) was measured in Chrome with the real music. */
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startMock } from './mock-server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'videos', 'old-bald-eagle');
globalThis.window ??= globalThis;
await import(path.join(DIR, 'song.js'));
await import(path.join(DIR, 'band.js'));
const S = globalThis.OLD_BALD_EAGLE;
const Band = globalThis.OldBaldEagleBand;
const PARTS = S.music.parts;

describe('the clips', () => {
  test('every clip is there: a verse for the old one and for 1 to 12, his lines, the music', () => {
    assert.equal(S.verses.length, 13);
    assert.equal(S.hatch.length, 4);
    assert.equal(S.ask.length, 5);
    assert.equal(S.music.clips.length, PARTS.length);
    const clips = [S.intro, S.wait, S.all, S.outro, ...S.verses, ...S.hatch, ...S.ask, ...S.music.clips];
    for (const c of clips) {
      assert.ok(fs.existsSync(path.join(DIR, c.file)), c.file);
      assert.ok(c.dur > 0.8, c.file);
    }
    assert.deepEqual(fs.readdirSync(path.join(DIR, 'clips')).sort(), clips.map((c) => path.basename(c.file)).sort(), 'none left over');
    assert.ok(S.wait.first < S.wait.last && S.wait.last <= S.wait.dur);
    assert.ok(S.outro.fly > 0 && S.outro.fly < S.outro.dur);
  });

  test('the intro\'s cues, in order, inside the intro', () => {
    assert.deepEqual(S.intro.cues.map((c) => c[1]), ['old', 'crack', 'hatch', 'count', 'all', 'freeze', 'catch', 'reset']);
    let t0 = 0;
    for (const [t, what] of S.intro.cues) { assert.ok(t > t0 && t < S.intro.dur, `${what} at ${t}`); t0 = t; }
  });

  test('the music\'s parts run end to end, each with its picture', () => {
    PARTS.forEach(([a, b], i) => {
      assert.ok(b - a > 3, `part ${i}`);
      if (i) assert.equal(a, PARTS[i - 1][1], `part ${i} starts where ${i - 1} ends`);
      assert.ok(S.music.clips[i].dur >= b - a - 0.05, `part ${i}'s picture lasts`);
    });
  });
});

describe('the freeze music', () => {
  test('the vamp first, then every part before any comes again, never the same one twice running', () => {
    for (let n = 0; n < 50; n++) {
      const pick = Band.shuffler(8);
      assert.equal(pick(), 0);
      let last = 0;
      for (let round = 0; round < 4; round++) {
        const got = Array.from({ length: 7 }, pick);
        assert.deepEqual([...got].sort(), [1, 2, 3, 4, 5, 6, 7]);
        for (const p of got) { assert.notEqual(p, last); last = p; }
      }
    }
  });

  // an audio clock the test moves, that writes down what's played when
  function pretend() {
    const played = [];
    const param = () => ({ setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime() {} });
    const ac = {
      currentTime: 10, destination: {},
      createGain: () => ({ gain: param(), connect: (x) => x }),
      createBufferSource: () => {
        const e = { stopped: null };
        return { connect: (g) => g, disconnect() {}, start(when, at, len) { Object.assign(e, { when, at, len }); played.push(e); }, stop(t) { e.stopped = t; } };
      },
      decodeAudioData(b, ok) { const x = new Float32Array(1000); x[100] = 0.5; ok({ sampleRate: 1000, getChannelData: () => x }); },
    };
    return { ac, played };
  }
  const near = (a, b, why) => assert.ok(Math.abs(a - b) < 1e-6, `${why}: ${a}, not ${b}`);

  test('each part starts just as the one before ends; a freeze stops it, and it carries on from there', () => {
    globalThis.OLD_BALD_EAGLE_MUSIC = btoa('music'); globalThis.OLD_BALD_EAGLE_STRUM = 0.02;
    const { ac, played } = pretend(), base = 0.1 - 0.02; // the first strum, less how far in it is
    const band = Band.create(PARTS);
    band.load(ac);
    assert.ok(band.sounding);
    band.go();
    const parts = [];
    for (let i = 0; i < 60 * 45; i++) { ac.currentTime += 1 / 60; const { part } = band.at(); if (parts.at(-1) !== part) parts.push(part); }
    assert.ok(parts.length >= 3 && parts[0] === 0, String(parts));
    const len = (p) => PARTS[p][1] - PARTS[p][0];
    parts.forEach((p, i) => {
      near(played[i].at, base + PARTS[p][0], `part ${p} from its start`);
      if (i) near(played[i].when, played[i - 1].when + len(parts[i - 1]), `part ${p} on time`);
    });
    // freeze: stopped at once; and it stays where it was
    // (just before a join, with the next part already on the clock: that one mustn't start either)
    while (played.length === parts.length) { ac.currentTime += 1 / 60; band.at(); }
    const was = band.at();
    assert.equal(was.part, parts.at(-1));
    band.freeze();
    for (const e of played) if (e.when + e.len > ac.currentTime) assert.ok(e.stopped != null && e.stopped < ac.currentTime + 0.1, 'stopped');
    ac.currentTime += 7;
    near(band.at().t, was.t, 'held');
    const n = played.length;
    band.go();
    assert.equal(played.length, n + 1);
    near(played[n].at, base + PARTS[was.part][0] + was.t, 'carries on from the same spot');
    band.end(0.5);
    assert.ok(!band.playing);
    delete globalThis.OLD_BALD_EAGLE_MUSIC;
  });
});

describe('the player', () => {
  let mock, browser;
  before(async () => { mock = await startMock({ headers: true }); browser = await chromium.launch(); });
  after(async () => { await browser?.close(); await mock?.close(); });

  async function open(viewport = { width: 1280, height: 720 }) {
    const page = await browser.newPage({ viewport });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|play\(\)|media|NotSupported/i.test(m.text())) errors.push(m.text()); });
    // No clips or music here, so each part keeps time on its own clock, and the clock is fast-forwarded.
    await page.route('**/videos/old-bald-eagle/clips/*.mp4', (r) => r.abort());
    await page.route('**/videos/old-bald-eagle/music.js', (r) => r.abort());
    await page.clock.install();
    await page.goto(`${mock.base}/videos/old-bald-eagle/`);
    // Left alone, the pretend clock also runs in real time between steps, so a slow machine gets ahead.
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    await page.evaluate(() => { window.done = 0; document.addEventListener('videos:done', () => window.done++); });
    return { page, errors };
  }
  const run = (page, s) => page.clock.runFor(Math.round(s * 1000));
  const mode = (page) => page.getAttribute('#stage', 'data-mode');
  const count = (page, sel) => page.locator(sel).count();
  async function until(page, want, most) {
    for (let t = 0; t < most; t += 0.25) { if (await mode(page) === want) return; await run(page, 0.25); }
    assert.fail(`still ${await mode(page)}, not ${want}, after ${most} s`);
  }
  const tapAll = (page, sel) => page.$$eval(sel, (els) => els.forEach((e) => e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }))));
  // Math.random() always this: 0.6 cracks three eggs a round, 0.9 four (and three wiggle)
  const chance = (page, x) => page.evaluate((v) => { Math.random = () => v; }, x);
  // or seeded: the same every run
  const seeded = (page, seed) => page.evaluate((v) => { let s = v; Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647); }, seed);
  // straight to the first round of hatching
  async function first(page) {
    await page.click('#play');
    await run(page, 0.3);
    await page.click('#skip');
    await until(page, 'hatch', S.verses[0].dur + 1);
  }
  // hatches every egg that's ready, and picks the right number, round by round, to twelve
  async function toTwelve(page) {
    let n = await count(page, '.bird.up');
    for (let round = 0; n < 12; round++) {
      assert.ok(round < 12);
      const ready = await count(page, '.egg.crack');
      assert.ok(ready >= 1 && ready <= 4, `${ready} ready`);
      await tapAll(page, '.egg.crack');
      await until(page, 'ask', 12);
      assert.equal(await count(page, '.bird.up'), n + ready);
      n += ready;
      await page.click(`#picks button[data-n="${n}"]`);
      await until(page, 'verse', 12);
      assert.equal(await page.textContent('#num'), String(n));
      await until(page, n < 12 ? 'hatch' : 'all', S.verses[n].dur + 1);
    }
    await until(page, 'dance', S.all.dur + 1);
  }

  test('the intro shows it all, then the old one sails alone and the nest has twelve whole eggs', async () => {
    const { page, errors } = await open();
    await page.click('#play');
    const cue = (w) => S.intro.cues.find((c) => c[1] === w)[0];
    let t = 0;
    const to = async (s) => { await run(page, s - t); t = s; };
    await to(cue('old') + 1);
    assert.ok(await page.isVisible('#oldone'));
    await to(cue('crack') + 0.3);
    assert.equal(await count(page, '.egg.crack'), 3);
    await to(cue('count') + 0.3);
    assert.equal(await count(page, '.bird.up'), 3);
    await to(cue('freeze') + 0.3);
    assert.equal(await count(page, '.bird.up'), 12);
    assert.equal(await count(page, '.bird.wig'), 1);
    await to(cue('reset') - 0.2);
    assert.equal(await count(page, '.egg.home'), 1);
    await to(S.intro.dur + 1);
    assert.equal(await mode(page), 'verse');
    assert.equal(await page.isVisible('#skip'), false);
    assert.equal(await count(page, '.egg:not(.crack):not(.open)'), 12);
    assert.equal(await count(page, '.bird.up'), 0);
    assert.ok(await page.isVisible('#oldone'));
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('hatch some and ▶: the sum, a wrong number, the right one, and the ones left are ready next time', async () => {
    const { page, errors } = await open();
    await chance(page, 0.6);
    await first(page);
    const ready = await count(page, '.egg.crack');
    assert.equal(ready, 3);
    const n0 = await count(page, '.bird.up');
    // a whole egg does nothing; no ▶ until one has hatched
    await tapAll(page, '.egg:not(.crack):not(.open)');
    assert.equal(await count(page, '.egg.crack'), ready);
    assert.equal(await page.isVisible('#go'), false);
    await run(page, S.hatch.reduce((m, h) => Math.max(m, h.dur), 0) + 5);
    assert.ok(await count(page, '.egg.call') > 0, 'they hop when nobody taps');
    await page.click('.egg.crack >> nth=0', { force: true });
    await page.click('#go');
    await until(page, 'ask', 12);
    assert.equal(await count(page, '.bird.up'), n0 + 1);
    assert.equal(await count(page, '.bird.new'), 1);
    assert.equal(await page.getAttribute('#sum', 'aria-label'), `${n0} plus 1`);
    const picks = await page.$$eval('#picks button', (bs) => bs.map((b) => +b.dataset.n));
    assert.equal(new Set(picks).size, 3);
    assert.deepEqual(picks, [...picks].sort((a, b) => a - b));
    assert.ok(picks.includes(n0 + 1) && picks.every((k) => k >= 1 && k <= 12), String(picks));
    // wrong: that one goes dim, and the eagles are counted
    const wrong = picks.filter((k) => k !== n0 + 1);
    await page.click(`#picks button[data-n="${wrong[0]}"]`);
    await run(page, 0.5 + 0.52 * (n0 + 1) + 0.2);
    assert.equal(await mode(page), 'ask');
    assert.equal(await count(page, '#picks button.no'), 1);
    assert.equal(await count(page, '.bird.lit'), n0 + 1);
    assert.equal(await count(page, '#picks button.hint'), 0);
    await page.click(`#picks button[data-n="${wrong[1]}"]`);
    assert.equal(await page.getAttribute('#picks button.hint', 'data-n'), String(n0 + 1), 'the second time, the right one nudges');
    await page.click(`#picks button[data-n="${n0 + 1}"]`);
    await until(page, 'verse', 12);
    assert.equal(await page.isVisible('#picks'), false);
    assert.equal(await page.textContent('#num'), String(n0 + 1));
    await until(page, 'hatch', S.verses[n0 + 1].dur + 1);
    assert.ok(await count(page, '.egg.crack') >= ready - 1, 'the ones they left are still ready');
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('all twelve, then the freeze game: only the wigglers go home, and all home is the outro', async () => {
    const { page, errors } = await open();
    await chance(page, 0.9);
    await first(page);
    await toTwelve(page);
    await seeded(page, 7);
    assert.ok(await page.isVisible('#finish'));
    let up = 12;
    for (let round = 0; up; round++) {
      assert.ok(round < 12);
      await until(page, 'freeze', 10);
      assert.ok(await page.$eval('#stage', (s) => s.classList.contains('still')));
      const where = () => page.$$eval('.bird.up:not(.wig)', (bs) => bs.map((b) => b.style.transform));
      const before = await where(), wig = await count(page, '.bird.wig');
      assert.ok(wig >= 1 && wig <= 3, `${wig} wiggle`);
      assert.notEqual(up - wig, 1, 'never one left all alone');
      await tapAll(page, '.bird.up:not(.wig)');
      await run(page, 0.5);
      assert.equal(await count(page, '.bird.up'), up, 'the frozen ones stay');
      assert.deepEqual(await where(), before, 'and don’t move');
      if (!round) {
        // left alone it goes on by itself, and nobody went home
        await run(page, 4);
        assert.equal(await count(page, '.bird.wig.hint'), wig);
        await until(page, 'dance', 10);
        assert.equal(await count(page, '.bird.up'), up);
        continue;
      }
      await tapAll(page, '.bird.wig');
      up -= wig;
      await until(page, up ? 'dance' : 'home', 5);
      assert.equal(await count(page, '.bird.up'), up);
      assert.equal(await count(page, '.egg.home'), 12 - up);
    }
    await until(page, 'outro', 3);
    assert.equal(await page.isVisible('#finish'), false);
    assert.equal(await page.isVisible('#end'), false);
    await run(page, S.outro.fly + 0.5);
    assert.equal(await count(page, '.egg.home'), 0);
    assert.ok(await page.isVisible('#oldone'));
    await until(page, 'done', S.outro.dur);
    assert.ok(await page.isVisible('#again'));
    assert.equal(await page.evaluate(() => window.done), 1);
    await page.click('#again');
    await run(page, 0.3);
    assert.equal(await mode(page), 'verse');
    assert.ok(await page.isVisible('#end'));
    assert.equal(await count(page, '.egg:not(.crack):not(.open)'), 12);
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('Finish in the freeze game, and End while hatching, both play the outro', async () => {
    const { page, errors } = await open();
    await chance(page, 0.9);
    await first(page);
    assert.equal(await page.isVisible('#finish'), false);
    await tapAll(page, '.egg.crack');
    await run(page, 0.3);
    await page.click('#end');
    assert.equal(await mode(page), 'outro');
    await until(page, 'done', S.outro.dur + 1);
    assert.equal(await page.evaluate(() => window.done), 1);
    await page.click('#again');
    await until(page, 'hatch', S.verses[0].dur + 1);
    await toTwelve(page);
    await until(page, 'freeze', 10);
    await page.click('#finish');
    assert.equal(await mode(page), 'outro');
    assert.equal(await page.$eval('#stage', (s) => s.classList.contains('still')), false);
    await until(page, 'done', S.outro.dur + 1);
    assert.equal(await page.evaluate(() => window.done), 2);
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('a few videos take turns: only the clips coming up next are loaded, not all of them', async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const asked = new Set();
    await page.route('**/videos/old-bald-eagle/clips/*.mp4', (r) => { asked.add(path.basename(new URL(r.request().url()).pathname)); r.abort(); });
    await page.route('**/videos/old-bald-eagle/music.js', (r) => r.abort());
    await page.clock.install();
    await page.goto(`${mock.base}/videos/old-bald-eagle/`);
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    await chance(page, 0.9);
    const videos = await count(page, '#vids video');
    assert.ok(videos <= 10, `${videos} videos`);
    await page.click('#play');
    await run(page, 0.5);
    assert.ok(asked.has('intro.mp4') && asked.has('v0.mp4'));
    assert.ok(asked.size <= 6, `at Play: ${[...asked]}`);
    await page.click('#skip');
    await until(page, 'hatch', S.verses[0].dur + 1);
    await toTwelve(page);
    assert.equal(await count(page, '#vids video'), videos, 'no more made on the way');
    for (const c of ['v4.mp4', 'v8.mp4', 'v12.mp4', 'all.mp4']) assert.ok(asked.has(c), c);
    assert.ok(!asked.has('v5.mp4'), 'a verse nobody got to is never loaded');
    await page.close();
  });

  test('phones and iPads: the numbers, eggs and buttons are big enough, and clear of each other', async () => {
    for (const [width, height] of [[844, 390], [667, 375], [1024, 768], [1180, 820]]) {
      const { page } = await open({ width, height });
      await first(page);
      const boxes = (sel) => page.$$eval(sel, (els) => els.map((e) => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width }; }));
      const apart = (a, b) => a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t;
      for (const e of await boxes('.egg')) assert.ok(e.w >= 44, `${width}×${height}: egg ${e.w}px`);
      await tapAll(page, '.egg.crack');
      await until(page, 'ask', 12);
      // their pop-up runs on the browser's clock, not the pretend one: at full size now
      await page.$$eval('#sum, #picks button', (els) => els.forEach((e) => e.getAnimations().forEach((a) => a.finish())));
      const picks = await boxes('#picks button'), [end] = await boxes('#end');
      for (const [i, p] of picks.entries()) {
        assert.ok(p.w >= 60, `${width}×${height}: number ${p.w}px`);
        for (const q of [...picks.slice(i + 1), end]) assert.ok(apart(p, q), `${width}×${height}: number ${i}`);
      }
      const [sum] = await boxes('#sum');
      for (const p of picks) assert.ok(apart(p, sum), `${width}×${height}: the sum`);
      // what's waiting outside the picture (the moon) can't be scrolled to
      assert.equal(await page.$eval('#stage', (s) => { s.scrollTop = 99; s.scrollLeft = 99; return s.scrollTop + s.scrollLeft; }), 0);
      await page.close();
    }
  });
});
