/* The site's installable parts: each part's manifest (its name, where it opens, what it covers,
   its icons), the page linking it so Kyle's sign-in goes along before launch, Chrome finding each
   installable, Chrome kept from offering to install by itself, and in an installed app the home
   button on a page with no way home of its own (/assets/app/app.js). */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = new URL('../', import.meta.url);

// page: its manifest, and whether an installed app gives it a home button (and where to)
const PARTS = [
  ['/', '/home/manifest.webmanifest', null],
  ['/videos/', '/videos/manifest.webmanifest', null],
  ['/videos/charlie/', '/videos/manifest.webmanifest', '/videos/'],
  ['/videos/shake-freeze/', '/videos/manifest.webmanifest', '/videos/'],
  ['/videos/fox/', '/videos/manifest.webmanifest', '/videos/'],
  ['/games/', '/games/manifest.webmanifest', null],
  ['/games/copy-cat/', '/games/manifest.webmanifest', null],
  ['/games/memory/', '/games/manifest.webmanifest', null],
  ['/games/word-search/', '/games/manifest.webmanifest', null],
  ['/games/guess/', '/games/manifest.webmanifest', null],
  ['/games/cat-on-a-wire/', '/games/manifest.webmanifest', null],
  ['/games/fish-finder/', '/games/manifest.webmanifest', null],
  ['/games/trivia/', '/games/manifest.webmanifest', null],
  ['/games/name-that-tune/', '/games/manifest.webmanifest', null],
  ['/games/high-scores/', '/games/manifest.webmanifest', null],
  ['/radio/', '/radio/manifest.webmanifest', null],
  ['/radio/kids/', '/radio/kids/manifest.webmanifest', null],
  ['/museum/', '/museum/manifest.webmanifest', null],
  ['/oldtime/', '/oldtime/manifest.webmanifest', null],
  ['/courses/', '/courses/manifest.webmanifest', null],
  ['/notation/', '/notation/manifest.webmanifest', null],
  ['/musician-maker/', '/musician-maker/manifest.webmanifest', '/'],
  ['/lesson/', '/lesson/manifest.webmanifest', '/']
];

/* Nothing published, except Name That Tune switched on: coming soon, its page goes back to the games page. */
const live = (p) => p.route('**/api/live/**', (r) => (r.request().url().endsWith('/game-options.json')
  ? r.fulfill({ contentType: 'application/json', body: JSON.stringify({ 'name-that-tune': { on: true, soon: false } }) })
  : r.fulfill({ status: 404, body: '{}' })));

let mock;
let browser;
before(async () => { mock = await startMock({ headers: true }); browser = await chromium.launch(); });
after(async () => { await browser?.close(); await mock?.close?.(); });

test('each manifest: a name, opening inside what it covers, and icons that are there', () => {
  for (const file of new Set(PARTS.map(([, m]) => m))) {
    const m = JSON.parse(fs.readFileSync(new URL(file.slice(1), ROOT), 'utf8'));
    assert.ok(m.name && m.short_name && m.short_name.length <= 15, file);
    assert.equal(m.display, 'standalone', file);
    assert.ok(m.start_url.startsWith(m.scope), `${file} opens inside its scope`);
    assert.equal(m.id, m.start_url, file);
    assert.ok(m.icons.some((i) => i.sizes === '512x512' && !i.purpose), file);
    assert.ok(m.icons.some((i) => i.purpose === 'maskable'), file);
    for (const i of m.icons) assert.ok(fs.existsSync(new URL(i.src.slice(1), ROOT)), i.src);
  }
  for (const [page, file] of PARTS) {
    const html = fs.readFileSync(new URL(`${page.slice(1)}index.html`, ROOT), 'utf8');
    assert.match(html, new RegExp(`<link rel="manifest" href="${file}" crossorigin="use-credentials">`), page);
    assert.match(html, /<link rel="apple-touch-icon" href="\/assets\/app\/apple-touch-icon.png">/, page);
    assert.match(html, /<script src="\/assets\/app\/app.js"/, page);
  }
});

test('Chrome reads each part\'s manifest without a problem, and never offers to install by itself', async () => {
  for (const [page] of PARTS) {
    const ctx = await browser.newContext();
    const p = await ctx.newPage();
    await live(p);
    await p.goto(mock.base + page);
    const cdp = await ctx.newCDPSession(p);
    const got = await cdp.send('Page.getAppManifest');
    assert.equal(new URL(got.url).pathname, PARTS.find(([x]) => x === page)[1], page);
    assert.deepEqual(got.errors, [], page);
    assert.equal(JSON.parse(got.data).id, JSON.parse(fs.readFileSync(new URL(new URL(got.url).pathname.slice(1), ROOT), 'utf8')).id, page);
    assert.equal(await p.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); dispatchEvent(e); return e.defaultPrevented; }), true, page);
    await ctx.close();
  }
});

test('in an installed app, a page with no way home gets one; in a browser tab, none', async () => {
  for (const app of [true, false]) {
    const ctx = await browser.newContext({ viewport: { width: 900, height: 700 } });
    if (app) await ctx.addInitScript(() => {
      const real = window.matchMedia.bind(window);
      window.matchMedia = (q) => (/display-mode:\s*standalone/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : real(q));
    });
    for (const [page, , home] of PARTS) {
      const p = await ctx.newPage();
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('console', (m) => { if (m.type() === 'error' && /Content Security Policy/.test(m.text())) errors.push(m.text()); });
      await live(p);
      await p.goto(mock.base + page);
      await p.waitForLoadState('load');
      await p.waitForTimeout(100);
      const btn = p.locator('a.app-home');
      if (app && home) {
        assert.equal(await btn.getAttribute('href'), home, page);
        assert.ok(await btn.isVisible(), page);
      } else assert.equal(await btn.count(), 0, `${page} ${app ? 'has a way home' : 'in a tab'}`);
      assert.deepEqual(errors, [], page);
      await p.close();
    }
    await ctx.close();
  }
});

test('a Song Videos player opened from Song Videos shows its own way back, not a second button', async () => {
  const ctx = await browser.newContext();
  await ctx.addInitScript(() => {
    sessionStorage.setItem('videos.from', '/videos/');
    const real = window.matchMedia.bind(window);
    window.matchMedia = (q) => (/display-mode:\s*standalone/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : real(q));
  });
  const p = await ctx.newPage();
  await p.goto(mock.base + '/videos/charlie/');
  await p.waitForSelector('.videos-back');
  await p.waitForTimeout(100);
  assert.equal(await p.locator('a.app-home').count(), 0);
  await ctx.close();
});
