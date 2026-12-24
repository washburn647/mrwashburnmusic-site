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
const PLAYERS = ['aiken-drum', 'balloon-dance', 'jenny-jenkins', 'rooster', 'shake-freeze', 'telephone-poles', 'mother-goonie-bird', 'sailor', 'miss-white', 'grandmas-glasses', 'china-doll', 'old-bald-eagle', 'chop-chop', 'green-hills'];
const withClips = fs.readdirSync(VIDEOS).filter((d) => fs.existsSync(path.join(VIDEOS, d, 'clips')));

test('every video Song Videos lists is on the site, with its picture', () => {
  const items = REPO.categories.flatMap((c) => c.items);
  assert.ok(items.length);
  for (const it of items) {
    // Kyle's own additions from the studio can be on YouTube, or have no picture
    const file = it.link.endsWith('/') ? it.link + 'index.html' : it.link;
    if (it.link.startsWith('/')) assert.ok(fs.existsSync(path.join(ROOT, file)), it.link);
    if (it.pic?.startsWith('/') && !it.pic.startsWith('/api/')) assert.ok(fs.existsSync(path.join(ROOT, it.pic)), it.pic);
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
const SONGS = [...PLAYERS, 'charlie', 'closet-key', 'buggy', 'slide-whistle', 'fox', 'spectrogram', 'no-more-pie'];
const MIC = ['charlie', 'closet-key', 'buggy', 'slide-whistle', 'fox', 'spectrogram', 'no-more-pie'];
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
    // End is there from Play, red, in the corner; Skip intro just left of it
    assert.equal(await page.isVisible('#end'), true);
    const at = (sel) => page.evaluate((s) => {
      const b = document.querySelector(s).getBoundingClientRect(), st = document.getElementById('stage').getBoundingClientRect();
      return [Math.round((st.right - b.right) / st.width * 1000), Math.round((st.bottom - b.bottom) / st.height * 1000), Math.round(b.width / st.width * 1000)];
    }, sel);
    const endAt = await at('#end');
    assert.deepEqual(endAt, [25, 40, 75]);
    assert.deepEqual(await at('#skip'), [115, 40, 75]);
    assert.equal(await page.$eval('#end', (b) => getComputedStyle(b).backgroundColor), 'rgb(229, 57, 53)');
    await page.click('#skip');
    await page.waitForSelector('#skip.hide', { state: 'attached' });
    assert.equal(await page.isVisible('#end'), true);
    assert.deepEqual(await at('#end'), endAt);
    await page.click('#end');
    if (d === 'rooster') assert.equal(await page.locator('#end.armed').count(), 1);   // the next animal is the last
    else assert.equal(await page.isVisible('#end'), false);
    if (d === 'telephone-poles') assert.equal(await page.isVisible('#play'), true);
    assert.deepEqual(errors, []);
    await page.close();
  });
}

/* Watched (videos/controls.js): past the intro once, a song starts at the song next time; ?intro
   (the card's Play intro) plays it again. */
for (const d of SONGS) {
  test(`${d}: once watched, Play skips the intro, unless Play intro`, async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const seen = () => page.evaluate(() => JSON.parse(localStorage.getItem('videos.seen') || '[]'));
    await page.goto(`${mock.base}/videos/${d}/`);
    await page.click('#play');
    await page.waitForSelector('#skip:not(.hide)');
    assert.deepEqual(await seen(), []);
    await page.click('#skip');
    await page.waitForSelector('#skip.hide', { state: 'attached' });
    assert.deepEqual(await seen(), [`/videos/${d}/`]);
    for (const intro of [false, true]) {
      await page.goto(`${mock.base}/videos/${d}/${intro ? '?intro' : ''}`);
      await page.evaluate(() => {
        window.shown = false;
        const s = document.getElementById('skip');
        new MutationObserver(() => { window.shown ||= !s.classList.contains('hide'); }).observe(s, { attributes: true });
      });
      await page.click('#play');
      await page.waitForSelector(`#${END_ID[d] || 'end'}:not(.hide)`);
      await page.waitForTimeout(300);
      assert.equal(await page.isVisible('#skip'), intro, `${d}: skip ${intro ? 'up' : 'gone'}`);
      if (!intro) assert.equal(await page.evaluate(() => window.shown), false, `${d}: never flashed`);
    }
    assert.deepEqual(errors, []);
    await page.close();
  });
}

test('jenny-jenkins: the colors are big enough to tap on a phone, and clear of End', async () => {
  for (const [width, height] of [[390, 844], [360, 800], [844, 390], [820, 1180], [1280, 720]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.goto(`${mock.base}/videos/jenny-jenkins/`);
    await page.click('#play');
    await page.waitForSelector('#end:not(.hide)');
    const r = await page.evaluate(() => {
      const box = (x) => x.getBoundingClientRect();
      const end = box(document.getElementById('end'));
      const cs = [...document.querySelectorAll('#bar .c')].map(box);
      return { least: Math.min(...cs.map((c) => Math.min(c.width, c.height))),
        clear: cs.every((c) => c.right <= end.left || c.bottom <= end.top), inside: cs.every((c) => c.left >= 0 && c.right <= innerWidth) };
    });
    assert.ok(r.least >= 29, `${width}×${height}: ${r.least}px`);
    assert.ok(r.clear && r.inside, `${width}×${height}`);
    await page.close();
  }
});

/* The rest of the standard (videos/CONTROLS.md): controls.js on every song, before the player's
   own scripts; one volume slider (theirs gone); the mic button and its help on every song that listens. */
test('every song loads controls.js first, with no volume slider or mic styles of its own', () => {
  for (const d of SONGS) {
    const html = fs.readFileSync(path.join(VIDEOS, d, 'index.html'), 'utf8');
    const ctl = html.indexOf('<script src="/videos/controls.js"></script>');
    assert.ok(ctl > 0, `${d}: controls.js`);
    const own = [...html.matchAll(/<script src="(?!\/)[^"]+"/g)].map((m) => m.index);
    assert.ok(own.length && own.every((i) => i > ctl), `${d}: controls.js before the player's scripts`);
    assert.doesNotMatch(html, /id="(vol|vbox)"/, `${d}: its own volume slider`);
    const css = [html, ...fs.readdirSync(path.join(VIDEOS, d)).filter((f) => f.endsWith('.css')).map((f) => fs.readFileSync(path.join(VIDEOS, d, f), 'utf8'))].join('\n');
    assert.doesNotMatch(css, /#mic\b[^{O]*\{/, `${d}: its own rule for the mic button`);
    if (MIC.includes(d)) {
      assert.match(html, /<button id="mic"[^>]*aria-label="Microphone"/, `${d}: the mic button`);
      assert.match(html, /\/videos\/echo\/listen\.js/, `${d}: listens with listen.js`);
    }
  }
});

for (const d of SONGS) {
  test(`${d}: the volume slider${MIC.includes(d) ? ', the mic with its level, and its help' : ''}`, async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${mock.base}/videos/${d}/`);
    await page.waitForSelector('#stage .vc-bar .vc-vol input[type=range]');
    const box = await page.$eval('.vc-bar', (b) => {
      const r = b.getBoundingClientRect(), st = document.getElementById('stage').getBoundingClientRect();
      return { left: (r.left - st.left) / st.width, top: (r.top - st.top) / st.height };
    });
    assert.ok(box.left < 0.03 && box.top < 0.04, `${d}: top left`);
    // the slider sets every video's real volume (the player's own volume times the slider)
    const real = await page.evaluate(() => {
      const v = document.createElement('video');
      v.volume = 0.8;
      const s = document.querySelector('.vc-vol input');
      s.value = '0.5'; s.dispatchEvent(new Event('input'));
      return { mine: v.volume, stored: localStorage.getItem('videos.volume') };
    });
    assert.equal(real.mine, 0.8);
    assert.equal(real.stored, '0.5');
    if (MIC.includes(d)) {
      assert.equal(await page.locator('.vc-bar #mic.vc-mic').count(), 1, `${d}: the mic in the bar`);
      await page.evaluate(() => {
        const m = document.getElementById('mic');
        m.classList.remove('hide', 'off');
        window.EchoListen.live = { isOpen: true, level: 0.6 };
      });
      await page.waitForFunction(() => document.getElementById('mic').style.getPropertyValue('--vc-lv') === '0.6');
      assert.equal(await page.isVisible('.vc-help'), true);
      await page.click('.vc-help');
      assert.equal(await page.isVisible('.vc-tips'), true);
      assert.match(await page.innerText('.vc-tips'), /Allow/);
      await page.click('.vc-tips .vc-x');
      assert.equal(await page.isVisible('.vc-tips'), false);
      await page.evaluate(() => document.getElementById('mic').classList.add('off'));
      await page.waitForFunction(() => document.getElementById('mic').style.getPropertyValue('--vc-lv') === '0');
    } else assert.equal(await page.locator('.vc-help').count(), 0);
    assert.deepEqual(errors, []);
    await page.close();
  });
}

test('the volume reaches Web Audio sounds and stays on the device', async () => {
  const page = await browser.newPage();
  await page.goto(`${mock.base}/videos/rooster/`);
  await page.waitForSelector('.vc-vol input');
  const g = await page.evaluate(async () => {
    const ctx = new OfflineAudioContext(1, 44100, 44100);
    const o = ctx.createConstantSource();
    o.connect(ctx.destination);
    window.VideoControls.setVolume(0.25);
    o.start();
    const buf = await ctx.startRendering();
    return buf.getChannelData(0)[40000];
  });
  assert.ok(Math.abs(g - 0.25) < 0.01, String(g));
  await page.reload();
  await page.waitForSelector('.vc-vol input');
  assert.equal(await page.$eval('.vc-vol input', (i) => i.value), '0.25');
  await page.close();
});

for (const d of MIC) {
  test(`${d}: End is there from Play, red, in the corner`, async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${mock.base}/videos/${d}/`);
    await page.waitForSelector('.vc-bar');
    await page.click('#play');
    const end = `#${END_ID[d] || 'end'}`;
    await page.waitForSelector(`${end}:not(.hide)`, { timeout: 3000 });
    assert.equal(await page.$eval(end, (b) => getComputedStyle(b).backgroundColor), 'rgb(229, 57, 53)');
    await page.click(end);
    await page.waitForSelector(`${end}.hide`, { state: 'attached', timeout: 3000 });
    assert.deepEqual(errors, []);
    await page.close();
  });
}
