/* Miss White (videos/miss-white/): Kyle's clips and where each line of each verse is, and the
   player in Chromium on a fast-forwarded clock: the intro's board, the first verse said all
   through (the pictures popping up as their lines come), the think line, pictures moved down,
   a verse with those lines left quiet (the thought cloud up), the pictures locked while a verse
   plays, every line thought, and All done and End going to the outro. The sound itself (each
   thought line turned all the way down, on time) was measured in Chrome with the real clips;
   Playwright's Chromium can't play them. */
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startMock } from './mock-server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'videos', 'miss-white');
globalThis.window ??= globalThis;
await import(path.join(DIR, 'art.js'));
await import(path.join(DIR, 'song.js'));
const S = globalThis.MISS_WHITE;
const A = globalThis.MissWhiteArt;

describe('the clips', () => {
  test('every clip is there, each under 25 MiB', () => {
    const clips = [S.intro, S.wait, S.outro, ...S.verses];
    assert.equal(S.verses.length, 7);
    for (const c of clips) {
      const f = path.join(DIR, c.file);
      assert.ok(fs.existsSync(f), f);
      assert.ok(fs.statSync(f).size <= 25 * 1024 * 1024, f);
      assert.ok(c.dur > 1, c.file);
    }
    assert.ok(S.wait.first < S.wait.last && S.wait.last <= S.wait.dur);
  });

  test('each verse: four lines, end to end, in time with his beat, the count-in before them', () => {
    for (const v of S.verses) {
      assert.ok(v.beat > 0.48 && v.beat < 0.51, `${v.file}: beat ${v.beat}`);
      assert.ok(v.first - 4 * v.beat > 0.1, `${v.file}: room for the count-in`);
      assert.equal(v.lines.length, 4);
      assert.ok(v.lines[0][0] < v.first && v.first - v.lines[0][0] < 0.25, `${v.file}: the first line starts with his first word`);
      for (let i = 0; i < 4; i++) {
        const [a, b] = v.lines[i];
        assert.ok(b > a, `${v.file} line ${i}`);
        if (i) assert.equal(a, v.lines[i - 1][1], `${v.file}: line ${i} starts where ${i - 1} ends`);
        // each line is four beats, give or take where his voice hands over
        assert.ok(Math.abs(a - (v.first + 4 * i * v.beat)) < 0.4, `${v.file} line ${i} at ${a}`);
      }
      assert.ok(v.lines[3][1] <= v.dur, `${v.file}: the last line ends inside the clip`);
    }
  });

  test('the intro\'s cues, in order, inside the intro', () => {
    const kinds = ['rows', 'pics', 'say', 'down', 'up', 'all-down', 'all-up', 'hide'];
    let t0 = 0;
    for (const [t, what, i] of S.intro.cues) {
      assert.ok(t >= t0 && t < S.intro.dur, `${what} at ${t}`); t0 = t;
      assert.ok(kinds.includes(what), what);
      if (what === 'down' || what === 'up') assert.ok(i >= 0 && i < 4);
    }
  });

  test('a picture for each line', () => {
    assert.deepEqual(A.ORDER, ['white', 'moon', 'ghost', 'post']);
    for (const k of A.ORDER) assert.match(A.pic(k), /^<svg/);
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
    await page.route('**/videos/miss-white/clips/*.mp4', (r) => r.abort());
    await page.clock.install();
    await page.goto(`${mock.base}/videos/miss-white/`);
    await page.evaluate(() => { window.done = 0; document.addEventListener('videos:done', () => window.done++); });
    return { page, errors };
  }
  const run = (page, s) => page.clock.runFor(Math.round(s * 1000));
  const take = async (page) => S.verses[+(await page.getAttribute('#stage', 'data-take')) - 1];
  const pics = (page) => page.$$eval('.pic', (ps) => ps.map((p) => ({ down: p.classList.contains('down'), out: p.classList.contains('out'), saying: p.classList.contains('saying'), thinking: p.classList.contains('thinking') })));
  const quiet = (page) => page.getAttribute('#stage', 'data-quiet');

  test('the intro shows the board; then the whole verse said, the pictures popping up', async () => {
    const { page, errors } = await open();
    await page.click('#play');
    await run(page, 0.5);
    assert.ok(await page.isVisible('#skip'));
    assert.equal(await page.isVisible('#board'), false);
    const cue = (w) => S.intro.cues.find((c) => c[1] === w)[0];
    await run(page, cue('pics') + 1);
    assert.ok(await page.isVisible('#board'));
    assert.deepEqual((await pics(page)).map((p) => p.out), [false, false, false, false]);
    await run(page, cue('all-down') + 0.3 - cue('pics') - 1);
    assert.deepEqual((await pics(page)).map((p) => p.down), [true, true, true, true]);
    await run(page, S.intro.dur - cue('all-down') - 0.3 - 0.5 + 0.1);   // the verse is 0.1 s in
    // the first verse: nothing down, the pictures come as their lines do
    const v = await take(page);
    assert.equal(await page.isVisible('#skip'), false);
    assert.equal(await page.getAttribute('#board', 'data-rows'), '1');
    assert.deepEqual((await pics(page)).map((p) => p.down), [false, false, false, false]);
    await run(page, v.first - 2 * v.beat + 0.1 - 0.1);
    assert.equal(await page.locator('#count i.on').count(), 3, 'the count-in');
    await run(page, v.lines[1][0] + 0.3 - (v.first - 2 * v.beat + 0.1));
    let p = await pics(page);
    assert.deepEqual(p.map((x) => x.out), [false, false, true, true]);
    assert.deepEqual(p.map((x) => x.saying), [false, true, false, false]);
    assert.equal(await quiet(page), '');
    assert.equal(await page.isVisible('#go'), false);
    await run(page, v.dur - v.lines[1][0] - 0.3 + 0.4);
    // then the think line, and Go or All done
    assert.equal(await page.getAttribute('#board', 'data-rows'), '2');
    assert.ok(await page.isVisible('#go'));
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('moved down, a line is thought: quiet, purple, in the cloud; All done plays the outro', async () => {
    const { page, errors } = await open();
    await page.click('#play');
    await run(page, 0.5);
    await page.click('#skip');
    await run(page, (await take(page)).dur + 0.3);
    await page.click('.pic[data-k=moon]');
    await page.click('.pic[data-k=ghost]');
    await page.click('.pic[data-k=ghost]');           // back up
    await page.click('.pic[data-k=post]');
    assert.deepEqual((await pics(page)).map((p) => p.down), [false, true, false, true]);
    assert.equal(await page.getAttribute('.pic[data-k=moon]', 'aria-label'), 'Moon: think it');
    await page.click('#next');
    await run(page, 0.2);
    const v = await take(page);
    assert.equal(await page.isVisible('#go'), false);
    await run(page, v.lines[0][0] + 0.3 - 0.2);
    assert.equal(await quiet(page), '');
    assert.equal((await pics(page))[0].saying, true);
    assert.equal(await page.isVisible('#cloud.on'), false);
    // the pictures stay put while a verse plays
    await page.click('.pic[data-k=white]', { force: true });
    assert.equal((await pics(page))[0].down, false);
    await run(page, v.lines[1][0] - v.lines[0][0]);
    assert.equal(await quiet(page), '1');
    assert.equal((await pics(page))[1].thinking, true);
    assert.equal(await page.getAttribute('#cloud', 'data-k'), 'moon');
    await run(page, v.lines[2][0] - v.lines[1][0]);
    assert.equal(await quiet(page), '');
    assert.equal((await pics(page))[2].saying, true);
    assert.equal(await page.getAttribute('#ghost', 'class'), 'pop');
    await run(page, v.lines[3][0] - v.lines[2][0]);
    assert.equal(await quiet(page), '1');
    assert.equal(await page.getAttribute('#ghost', 'class'), 'up');
    await run(page, v.dur - v.lines[3][0] + 0.3);
    assert.ok(await page.isVisible('#go'));
    assert.deepEqual((await pics(page)).map((p) => p.down), [false, true, false, true], 'they stay where the class put them');
    await page.click('#stop');
    await run(page, 0.3);
    assert.equal(await page.isVisible('#go'), false);
    assert.equal(await page.isVisible('#board'), false);
    assert.equal(await page.isVisible('#end'), false);
    await run(page, S.outro.dur + 0.5);
    assert.ok(await page.isVisible('#again'));
    assert.equal(await page.evaluate(() => window.done), 1);
    await page.click('#again');
    await run(page, 0.3);
    assert.ok(await page.isVisible('#end'));
    assert.deepEqual((await pics(page)).map((p) => p.down), [false, false, false, false]);
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('all four down: the whole verse is thought; End in the middle plays the outro', async () => {
    const { page, errors } = await open();
    await page.click('#play');
    await run(page, 0.5);
    await page.click('#skip');
    await run(page, (await take(page)).dur + 0.3);
    for (const k of A.ORDER) await page.click(`.pic[data-k=${k}]`);
    const first = await page.getAttribute('#stage', 'data-take');
    await page.click('#next');
    await run(page, 0.1);
    assert.notEqual(await page.getAttribute('#stage', 'data-take'), first, 'never the same take twice running');
    const v = await take(page);
    for (let i = 0; i < 4; i++) {
      await run(page, (i ? v.lines[i][0] - v.lines[i - 1][0] : v.lines[0][0] + 0.2 - 0.1));
      assert.equal(await quiet(page), '1', `line ${i}`);
      assert.equal((await pics(page))[i].thinking, true, `line ${i}`);
    }
    await page.click('#end');
    await run(page, 0.3);
    assert.equal(await page.isVisible('#end'), false);
    assert.equal(await quiet(page), '');
    await run(page, S.outro.dur + 0.5);
    assert.ok(await page.isVisible('#again'));
    assert.equal(await page.evaluate(() => window.done), 1);
    assert.deepEqual(errors, []);
    await page.close();
  });
});
