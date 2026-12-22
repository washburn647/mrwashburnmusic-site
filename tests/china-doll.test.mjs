/* Mama Buy Me a China Doll (videos/china-doll/): the words line up with the song, and the player in
   Chromium (a clip that can't play keeps time on a clock): intro, song with its words, outro, and
   back to Play; End goes to the outro from anywhere. */
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

globalThis.window ??= globalThis; // clips.js sets window.CHINA_DOLL
await import('../videos/china-doll/clips.js');
const T = globalThis.CHINA_DOLL;
const L = T.song.lines;
const { chromium } = createRequire(import.meta.url)('playwright');

test('eleven verses in order, none over another, and ten questions', () => {
  assert.equal(L.filter((l) => /^Do, mama, do/.test(l.words)).length, 11);
  assert.equal(L.filter((l) => l.ask).length, 10);
  L.forEach((l, i) => {
    assert.ok(l.to - l.at >= 1.5, `${l.words}: long enough to read`);
    if (i) assert.ok(l.at >= L[i - 1].to, `${l.words}: after the line before`);
  });
  assert.ok(L.at(-1).to <= T.song.last);
  for (const k of ['intro', 'song', 'outro']) {
    const f = new URL(`../videos/china-doll/${T[k].file}`, import.meta.url);
    assert.ok(fs.statSync(f).size < 25 * 1024 * 1024, T[k].file);
  }
});

describe('the player in Chromium', () => {
  let mock, browser;
  before(async () => { mock = await startMock({ headers: true }); browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); });
  after(async () => { await browser?.close(); await mock?.close(); });

  async function open(viewport = { width: 1280, height: 720 }) {
    const page = await browser.newPage({ viewport });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(`${mock.base}/videos/china-doll/?debug`);
    return { page, errors, seek: (t) => page.evaluate((x) => window.dollSeek(x), t),
      debug: (s) => page.waitForFunction((x) => document.getElementById('debug').textContent === x, s) };
  }

  test('the intro, the song with its words, the outro, and back to Play', async () => {
    const { page, errors, seek, debug } = await open();
    await page.evaluate(() => document.addEventListener('videos:done', () => { window.wasDone = true; }));
    await page.click('#play');
    await debug('intro');
    await seek(T.intro.last - 0.3);
    await debug('song');
    const shows = (w) => page.waitForFunction((x) => { const e = document.getElementById('words'); return e.textContent === x && !e.classList.contains('gone'); }, w);
    await seek(L[0].at + 0.2);
    await shows(L[0].words);
    assert.doesNotMatch(await page.getAttribute('#words', 'class'), /ask/);
    const q = L.find((l) => l.ask);
    await seek(q.at + 0.2);
    await shows(q.words);
    assert.match(await page.getAttribute('#words', 'class'), /ask/);
    await seek(T.song.last - 0.3);
    await debug('outro');
    assert.match(await page.getAttribute('#words', 'class'), /gone/);
    assert.equal(await page.isVisible('#end'), false);
    await seek(T.outro.last - 0.3);
    await debug('start');
    assert.equal(await page.isVisible('#play'), true);
    assert.equal(await page.evaluate(() => window.wasDone), true);
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('End in the song goes straight to the outro', async () => {
    const { page, errors, seek, debug } = await open();
    await page.click('#play');
    await page.click('#skip');
    await debug('song');
    await seek(L[3].at + 0.2);
    await page.click('#end');
    await debug('outro');
    assert.equal(await page.isVisible('#skip'), false);
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('every line fits under the picture, clear of End and the feedback button', async () => {
    for (const viewport of [{ width: 1280, height: 720 }, { width: 1024, height: 768 }, { width: 844, height: 390 }]) {
      const { page } = await open(viewport);
      await page.click('#play');
      await page.waitForSelector('#end:not(.hide)');
      const bad = await page.evaluate((words) => {
        const w = document.getElementById('words'), st = document.getElementById('stage').getBoundingClientRect(), end = document.getElementById('end').getBoundingClientRect();
        w.classList.remove('gone', 'pop');
        return words.filter((x) => { w.textContent = x; const r = w.getBoundingClientRect(); return r.right > end.left || r.bottom > st.bottom || r.top < st.top + st.height * 0.815 || r.left < st.left + st.width * 0.33; });
      }, [...new Set(L.map((l) => l.words))]);
      assert.deepEqual(bad, [], `${viewport.width}×${viewport.height}`);
      await page.close();
    }
  });
});
