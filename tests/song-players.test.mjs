/* The song videos on the site (videos/<song>/): each one Song Videos lists is here, its clips go
   through the Worker for byte ranges (iPads) and fit Cloudflare's 25 MiB a file, nothing on its
   pages sends anything anywhere, and each player opens under the site's headers with the way back. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startMock } from './mock-server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VIDEOS = path.join(ROOT, 'videos');
const REPO = JSON.parse(fs.readFileSync(path.join(VIDEOS, 'videos.json'), 'utf8'));
const PLAYERS = ['aiken-drum', 'jenny-jenkins', 'rooster', 'telephone-poles'];
const withClips = fs.readdirSync(VIDEOS).filter((d) => fs.existsSync(path.join(VIDEOS, d, 'clips')));

test('every video Song Videos lists is on the site, with its picture', () => {
  const items = REPO.categories.flatMap((c) => c.items);
  assert.ok(items.length >= 7);
  for (const it of items) {
    const file = it.link.endsWith('/') ? it.link + 'index.html' : it.link;
    assert.ok(fs.existsSync(path.join(ROOT, file)), it.link);
    assert.ok(fs.existsSync(path.join(ROOT, it.pic)), it.pic);
  }
});

test('clips: through the Worker for byte ranges, and none over 25 MiB', () => {
  const wrangler = fs.readFileSync(path.join(ROOT, 'wrangler.jsonc'), 'utf8');
  // the live setting, not the launch list kept in a comment
  const first = JSON.parse(/^\s*"run_worker_first":\s*(\[[^\]]*\])/m.exec(wrangler)[1]);
  const all = first.includes('/*') && !first.some((r) => r.startsWith('!/videos'));
  for (const d of withClips) {
    assert.ok(all || first.includes(`/videos/${d}/clips/*`), `${d}/clips in run_worker_first`);
    for (const f of fs.readdirSync(path.join(VIDEOS, d, 'clips'))) {
      assert.match(f, /^[\w-]+\.mp4$/, `${d}/clips/${f}`);
      assert.ok(fs.statSync(path.join(VIDEOS, d, 'clips', f)).size <= 25 * 1024 * 1024, `${d}/clips/${f}`);
    }
  }
});

test('the players send nothing, load no script inline, and have the way back', () => {
  for (const d of PLAYERS) {
    const html = fs.readFileSync(path.join(VIDEOS, d, 'index.html'), 'utf8');
    assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)/, `${d}: inline script`);
    assert.match(html, /<script src="\/videos\/back\.js"><\/script>/, d);
    for (const f of fs.readdirSync(path.join(VIDEOS, d)).filter((f) => f.endsWith('.js'))) {
      const js = fs.readFileSync(path.join(VIDEOS, d, f), 'utf8');
      assert.doesNotMatch(js, /\b(fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource|getUserMedia|indexedDB)\b/, `${d}/${f}`);
      assert.doesNotMatch(js, /https?:\/\/(?!www\.w3\.org\/2000\/svg)/, `${d}/${f}`);
    }
  }
});

let browser, mock;
before(async () => {
  mock = await startMock({ headers: true });
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  await mock?.close();
});

for (const d of PLAYERS) {
  test(`${d}: opens and starts under the site's headers, with the way back`, async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    // Playwright's Chromium has no H.264, so the clips themselves can't play here.
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|play\(\)|media|NotSupported/i.test(m.text())) errors.push(m.text()); });
    await page.goto(mock.base + '/videos/');
    await page.evaluate(() => sessionStorage.setItem('videos.from', '/videos/#/c/songtales'));
    await page.goto(`${mock.base}/videos/${d}/`);
    await page.waitForSelector('.videos-back');
    await page.click('#play');
    await page.waitForTimeout(800);
    assert.ok(await page.locator('video').count() > 0);
    assert.deepEqual(errors, []);
    await page.close();
  });
}
