/* These Green Hills (videos/green-hills/): the player in Chromium (a clip that can't play keeps time on
   a clock): intro, song, Again over the strumming, outro, and back to Play. */
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

globalThis.window ??= globalThis; // clips.js sets window.GREEN_HILLS
await import('../videos/green-hills/clips.js');
const T = globalThis.GREEN_HILLS;
const { chromium } = createRequire(import.meta.url)('playwright');

test('Again is up for a good while, inside the song', () => {
  const { at, to } = T.song.again;
  assert.ok(at > 60 && to - at > 30 && to < T.song.last);
});

describe('the player in Chromium', () => {
  let mock, browser;
  before(async () => { mock = await startMock({ headers: true }); browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); });
  after(async () => { await browser?.close(); await mock?.close(); });

  async function open(viewport = { width: 1280, height: 720 }) {
    const page = await browser.newPage({ viewport });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(`${mock.base}/videos/green-hills/?debug`);
    return { page, errors, seek: (t) => page.evaluate((x) => window.hillsSeek(x), t),
      debug: (s) => page.waitForFunction((x) => document.getElementById('debug').textContent === x, s) };
  }

  test('nobody taps Again: intro, song, strumming, outro, and back to Play', async () => {
    const { page, errors, seek, debug } = await open();
    await page.evaluate(() => document.addEventListener('videos:done', () => { window.wasDone = true; }));
    await page.click('#play');
    await debug('intro');
    await seek(T.intro.last - 0.3);
    await debug('song');
    assert.equal(await page.isVisible('#again'), false);
    await seek(T.song.again.at - 0.2);
    await debug('strum');
    assert.equal(await page.isVisible('#again'), true);
    await seek(T.song.again.to - 0.2);
    await debug('song');
    assert.equal(await page.isVisible('#again'), false);
    await seek(T.song.last - 0.3);
    await debug('outro');
    assert.equal(await page.isVisible('#end'), false);
    await seek(T.outro.last - 0.3);
    await debug('start');
    assert.equal(await page.isVisible('#play'), true);
    assert.equal(await page.evaluate(() => window.wasDone), true);
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('Again sings it from the start, a double tap too, and comes up again', async () => {
    const { page, errors, seek, debug } = await open();
    await page.click('#play');
    await page.click('#skip');
    for (let i = 0; i < 2; i++) {
      await debug('song');
      await seek(T.song.again.at + 1);
      await debug('strum');
      await page.dblclick('#again', { force: true });
      await debug('song');
      assert.equal(await page.isVisible('#again'), false);
      assert.equal(await page.isVisible('#end'), true);
    }
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('End while he strums, or just after Again, goes to the outro and stays there', async () => {
    for (const first of [false, true]) {
      const { page, errors, seek, debug } = await open();
      await page.click('#play');
      await page.click('#skip');
      await seek(T.song.again.at + 1);
      await debug('strum');
      await page.evaluate((f) => { if (f) document.getElementById('again').click(); document.getElementById('end').click(); }, first);
      await debug('outro');
      await page.waitForTimeout(500);
      assert.equal(await page.textContent('#debug'), 'outro');
      assert.equal(await page.isVisible('#again'), false);
      assert.deepEqual(errors, []);
      await page.close();
    }
  });

  test('Again is on the stage, big enough, and clear of the controls, on every device, turned too', async () => {
    const { page, seek, debug } = await open();
    await page.evaluate(() => sessionStorage.setItem('videos.from', '/videos/#/c/songtales'));
    await page.reload();
    await page.click('#play');
    await page.click('#skip');
    await seek(T.song.again.at + 1);
    await debug('strum');
    await page.addStyleTag({ content: '#again { animation: none !important; }' });
    for (const [width, height] of [[1366, 641], [1920, 1080], [1180, 820], [820, 1180], [1024, 768], [768, 1024], [800, 1280], [844, 390], [390, 844], [750, 342], [390, 664], [667, 375], [360, 640]]) {
      await page.setViewportSize({ width, height });
      // Again's size follows the stage's width once the page's resize handler has run (fit in player.js).
      await page.waitForFunction(() => { const st = document.getElementById('stage'); return Math.abs(parseFloat(getComputedStyle(st).fontSize) - st.getBoundingClientRect().width / 100) < 0.01; });
      const bad = await page.evaluate(() => {
        const box = (e) => e.getBoundingClientRect(), a = box(document.getElementById('again')), st = box(document.getElementById('stage'));
        const out = [];
        if (a.width < 48) out.push('small ' + a.width);
        if (a.left < st.left || a.right > st.right || a.top < st.top || a.bottom > st.bottom) out.push('off the stage');
        if (a.left < st.left + st.width * 0.47) out.push('over Kyle');
        for (const s of ['#end', '.videos-back', '.vc-bar']) for (const e of document.querySelectorAll(s)) {
          const r = box(e);
          if (r.width && a.left < r.right && r.left < a.right && a.top < r.bottom && r.top < a.bottom) out.push('over ' + s);
        }
        return out;
      });
      assert.deepEqual(bad, [], `${width}×${height}`);
    }
    await page.close();
  });
});
