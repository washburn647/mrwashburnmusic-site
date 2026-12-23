/* Grandma's Glasses (videos/grandmas-glasses/): Kyle's clips and where each motion is, and the
   player in Chromium on a fast-forwarded clock: the intro's room, the biggest take, the choice
   (never bigger than the biggest or smaller than teeny tiny), each size's own take, the finish
   flag once it's been teeny tiny, Kyle asking again, and End and Again. */
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startMock } from './mock-server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'videos', 'grandmas-glasses');
globalThis.window ??= globalThis;
await import(path.join(DIR, 'song.js'));
const S = globalThis.GRANDMAS_GLASSES;

describe('the clips', () => {
  test('every clip is there, each under 25 MiB', () => {
    assert.equal(S.verses.length, 4);
    assert.equal(S.asks.length, 3);
    for (const c of [S.intro, S.wait, S.outro, ...S.verses, ...S.asks]) {
      const f = path.join(DIR, c.file);
      assert.ok(fs.existsSync(f), f);
      assert.ok(fs.statSync(f).size <= 25 * 1024 * 1024, f);
      assert.ok(c.dur > 1, c.file);
    }
    assert.ok(S.wait.first < S.wait.last && S.wait.last <= S.wait.dur);
  });

  test('each take: eight motions in order, a second or more apart, inside the clip', () => {
    for (const v of S.verses) {
      assert.equal(v.moves.length, 8);
      v.moves.forEach((t, i) => assert.ok(t - (v.moves[i - 1] ?? 0) >= 1 && t < v.dur - 1, `${v.file} motion ${i} at ${t}`));
    }
    for (const q of S.asks) assert.ok(q.words[0] < q.words[1] && q.words[1] < q.dur, q.file);
  });

  test('the cues, in order, inside their clips', () => {
    const kinds = { intro: ['arrive', 'g', 'p', 'tiny', 'size', 'big', 'small', 'smaller', 'off'], outro: ['cheer', 'wave', 'love', 'bye'] };
    for (const k in kinds) {
      let t0 = 0;
      for (const [t, what] of S[k].cues) { assert.ok(t >= t0 && t < S[k].dur, `${k}: ${what} at ${t}`); t0 = t; assert.ok(kinds[k].includes(what), what); }
    }
    assert.equal(S.intro.cues.at(-1)[1], 'off', 'the glasses and hats come off for the first verse');
  });
});

describe('the player', () => {
  let mock, browser;
  before(async () => { mock = await startMock({ headers: true }); browser = await chromium.launch(); });
  after(async () => { await browser?.close(); await mock?.close(); });

  async function open() {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|play\(\)|media|NotSupported/i.test(m.text())) errors.push(m.text()); });
    // No clips here, so each part keeps time on its own clock, and the clock is fast-forwarded.
    await page.route('**/videos/grandmas-glasses/clips/*.mp4', (r) => r.abort());
    await page.clock.install();
    await page.goto(`${mock.base}/videos/grandmas-glasses/`);
    // Left alone, the pretend clock also runs in real time between steps, so a slow machine gets ahead.
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    await page.evaluate(() => { window.done = 0; document.addEventListener('videos:done', () => window.done++); });
    return { page, errors };
  }
  const run = (page, s) => page.clock.runFor(Math.round(s * 1000));
  const size = async (page) => +(await page.getAttribute('#stage', 'data-size'));
  const picks = (page) => page.$$eval('.pick', (bs) => bs.filter((b) => !b.classList.contains('out')).map((b) => b.id));
  const wears = (page, who) => page.$eval(`.seat.${who} .specs`, (e) => e.style.visibility !== 'hidden');
  // to the choice: the rest of the take, and Kyle's question
  const toChoice = async (page) => { await run(page, S.verses[await size(page)].dur + 0.3); await run(page, 3.4); };
  async function skipIntro(page) { await page.click('#play'); await run(page, 0.5); await page.click('#skip'); await run(page, 0.1); }

  test('the intro: Grandma and Grandpa arrive and dress up, the choices show, then all off for the first verse', async () => {
    const { page, errors } = await open();
    await page.click('#play');
    await run(page, 0.5);
    assert.ok(await page.isVisible('#skip') && await page.isVisible('#end'));
    const at = (w, a) => S.intro.cues.find((c) => c[1] === w && (a === undefined || c[2] === a))[0];
    await run(page, at('g', 'glasses') + 0.5 - 0.5);
    assert.deepEqual([await wears(page, 'g'), await wears(page, 'p')], [true, false]);
    await run(page, at('small') + 0.2 - at('g', 'glasses'));
    assert.deepEqual(await picks(page), ['bigger', 'smaller']);
    await page.click('#smaller');                      // only showing: a tap does nothing
    assert.equal(await size(page), 0);
    await run(page, S.intro.dur - at('small'));
    assert.equal(await page.isVisible('#skip'), false);
    assert.equal(await size(page), 0);
    assert.deepEqual(await picks(page), []);
    assert.deepEqual([await wears(page, 'g'), await wears(page, 'p')], [false, false]);
    await run(page, S.verses[0].moves[0] + 0.3);
    assert.deepEqual([await wears(page, 'g'), await wears(page, 'p')], [true, false], 'hers on her line');
    await run(page, S.verses[0].moves[4] - S.verses[0].moves[0]);
    assert.equal(await wears(page, 'p'), true, 'his on his');
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('all the way down and back: only the sizes there are, and the finish flag once it has been teeny tiny', async () => {
    const { page, errors } = await open();
    await skipIntro(page);
    await toChoice(page);
    assert.deepEqual(await picks(page), ['smaller'], 'never bigger than the biggest');
    await page.click('#smaller');
    assert.equal(await size(page), 1);
    assert.deepEqual(await picks(page), [], 'the choices go while the rhyme plays');
    await toChoice(page);
    assert.deepEqual(await picks(page), ['bigger', 'smaller']);
    await page.click('#smaller'); await toChoice(page);
    assert.deepEqual(await picks(page), ['bigger', 'smaller'], 'no finish yet');
    await page.click('#smaller');
    assert.equal(await size(page), 3);
    await toChoice(page);
    assert.deepEqual(await picks(page), ['bigger', 'finish'], 'never smaller than teeny tiny; the flag is up');
    await page.click('#bigger'); await toChoice(page);
    assert.equal(await size(page), 2);
    assert.deepEqual(await picks(page), ['bigger', 'finish', 'smaller'], 'the flag stays');
    await page.click('#finish');
    await run(page, 0.3);
    assert.deepEqual(await picks(page), []);
    assert.equal(await page.isVisible('#end'), false);
    await run(page, S.outro.dur);
    assert.equal(await page.evaluate(() => window.done), 1);
    // Again: from the biggest, no flag
    await page.click('#again');
    assert.equal(await size(page), 0);
    assert.ok(await page.isVisible('#end'));
    await toChoice(page);
    assert.deepEqual(await picks(page), ['smaller']);
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('nobody taps: Kyle asks again, twice, and goes on waiting; End goes to the outro from there', async () => {
    const { page, errors } = await open();
    await skipIntro(page);
    await toChoice(page);
    await run(page, 60);
    assert.deepEqual(await picks(page), ['smaller'], 'the choice stays up');
    await page.click('#end');
    await run(page, S.outro.dur + 0.3);
    assert.equal(await page.evaluate(() => window.done), 1);
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('a tap as soon as he says "smaller" counts, and End works in the intro and mid-rhyme', async () => {
    const { page } = await open();
    await skipIntro(page);
    await run(page, S.verses[0].dur + 0.2 + S.asks[0].words[1]);
    await page.click('#smaller');
    assert.equal(await size(page), 1);
    await run(page, 3);
    await page.click('#end');
    await run(page, S.outro.dur + 0.3);
    assert.equal(await page.evaluate(() => window.done), 1);
    await page.close();
    const two = await open();
    await two.page.click('#play'); await run(two.page, 2); await two.page.click('#end');
    await run(two.page, S.outro.dur + 0.3);
    assert.equal(await two.page.evaluate(() => window.done), 1);
    await two.page.close();
  });
});
