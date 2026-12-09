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
const PLAYERS = ['aiken-drum', 'balloon-dance', 'jenny-jenkins', 'rooster', 'shake-freeze', 'telephone-poles', 'mother-goonie-bird', 'sailor'];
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

/* Skip intro and End: the same buttons, the same icons, in the same corner, on every song. */
const SONGS = [...PLAYERS, 'charlie', 'closet-key', 'buggy', 'slide-whistle', 'fox'];
const END_ID = { charlie: 'done', 'closet-key': 'done', buggy: 'done', 'slide-whistle': 'done' };
const button = (html, id) => (new RegExp(`<button id="${id}"[^>]*>.*?</button>`, 's').exec(html) || [''])[0];

test('every song has Skip intro and End, the same buttons from controls.css', () => {
  let skip0 = null, end0 = null;
  for (const d of SONGS) {
    const html = fs.readFileSync(path.join(VIDEOS, d, 'index.html'), 'utf8');
    assert.match(html, /<link rel="stylesheet" href="\/videos\/controls\.css">/, d);
    const skip = button(html, 'skip'), end = button(html, END_ID[d] || 'end');
    assert.match(skip, /class="vc hide" aria-label="Skip intro"/, d);
    assert.match(end, /class="vc hide" aria-label="End"/, d);
    const svgOf = (b) => b.slice(b.indexOf('<svg'));
    skip0 ??= svgOf(skip); end0 ??= svgOf(end);
    assert.equal(svgOf(skip), skip0, `${d}: skip icon`);
    assert.equal(svgOf(end), end0, `${d}: end icon`);
    // Nothing of the player's own moves them.
    const css = [html, ...fs.readdirSync(path.join(VIDEOS, d)).filter((f) => f.endsWith('.css')).map((f) => fs.readFileSync(path.join(VIDEOS, d, f), 'utf8'))].join('\n');
    assert.doesNotMatch(css, new RegExp(`#(skip|${END_ID[d] || 'end'})\\b[^{]*\\{`), `${d}: its own rule for the buttons`);
  }
  const page = fs.readFileSync(path.join(VIDEOS, 'index.html'), 'utf8');
  assert.match(page, /<link rel="stylesheet" href="\/videos\/controls\.css">/);
  assert.ok(page.includes(skip0) && page.includes(end0), 'Song Videos uses the same icons');
});

for (const d of PLAYERS) {
  test(`${d}: Skip intro, then End in the same corner; End ends it`, async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${mock.base}/videos/${d}/`);
    await page.click('#play');
    await page.waitForSelector('#skip:not(.hide)');
    assert.equal(await page.isVisible('#end'), false);
    const at = (sel) => page.evaluate((s) => {
      const b = document.querySelector(s).getBoundingClientRect(), st = document.getElementById('stage').getBoundingClientRect();
      return [Math.round((st.right - b.right) / st.width * 1000), Math.round((st.bottom - b.bottom) / st.height * 1000), Math.round(b.width / st.width * 1000)];
    }, sel);
    const skipAt = await at('#skip');
    assert.deepEqual(skipAt, [25, 40, 75]);
    await page.click('#skip');
    await page.waitForSelector('#end:not(.hide)');
    assert.equal(await page.isVisible('#skip'), false);
    assert.deepEqual(await at('#end'), skipAt);
    await page.click('#end');
    if (d === 'rooster') assert.equal(await page.locator('#end.armed').count(), 1);   // the next animal is the last
    else assert.equal(await page.isVisible('#end'), false);
    if (d === 'telephone-poles') assert.equal(await page.isVisible('#play'), true);
    assert.deepEqual(errors, []);
    await page.close();
  });
}
