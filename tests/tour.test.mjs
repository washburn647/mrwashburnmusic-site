/* The site tour (tour/): one short video per part, each small enough for the site's own files
   and sent through the Worker for byte ranges; the page plays them in order, jumps to any part
   (also from a #link) and remembers which were watched in this browser. And the news post's
   button to a page on this site, which the tour's post uses. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register, createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

register('./cf-loader.mjs', import.meta.url);
const { cleanNews, postProblem } = await import('../home/clean.js');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ROOT = new URL('../', import.meta.url);
const src = fs.readFileSync(new URL('tour/tour.js', ROOT), 'utf8');
const parts = JSON.parse(/export const PARTS = (\[.*\]);/.exec(src)[1]);

test('every part has its clip and picture, each well under the 25 MiB file limit', () => {
  assert.equal(parts.length, 16);
  for (const p of parts) {
    const clip = new URL(`tour/clips/${p.id}.mp4`, ROOT);
    assert.ok(fs.existsSync(clip), p.id);
    assert.ok(fs.statSync(clip).size < 20 * 1024 * 1024, p.id);
    assert.ok(fs.existsSync(new URL(`tour/pics/${p.id}.jpg`, ROOT)), p.id);
  }
  assert.ok(fs.existsSync(new URL('tour/pics/cover.jpg', ROOT)));
});

test('the clips go through the Worker, for byte ranges', () => {
  assert.match(fs.readFileSync(new URL('wrangler.jsonc', ROOT), 'utf8'), /"\/tour\/clips\/\*"/);
  assert.match(fs.readFileSync(new URL('worker/index.js', ROOT), 'utf8'), /tour\\\/clips\\\/\[\\w-\]\+\\\.mp4/);
});

test('a news post may have a button to a page on this site, and nowhere else', () => {
  const post = { id: 'tour', date: '2026-12-21', who: 'all', title: 'Welcome', text: 'Hi', pic: '/tour/pics/cover.jpg', link: '/tour/', linkText: 'Watch the tour' };
  assert.deepEqual(cleanNews({ heading: 'News', posts: [post] }).posts[0], post);
  assert.equal(cleanNews({ posts: [{ ...post, linkText: '' }] }).posts[0].linkText, 'Have a look');
  assert.ok(postProblem({ ...post, link: 'https://example.com/' }));
  assert.ok(postProblem({ ...post, link: '/studio/' }));
  assert.equal(postProblem({ ...post, link: '' }), '');
});

let browser, mock;
before(async () => { mock = await startMock({ headers: true }); browser = await chromium.launch(); });
after(async () => { await browser?.close(); await mock?.close(); });

test('the tour plays its parts in order, jumps to any part, and marks the watched ones', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(mock.base + '/tour/');
  await page.waitForSelector('.part');
  assert.equal(await page.locator('.part').count(), 16);
  assert.match(await page.getAttribute('#video', 'src'), /clips\/welcome\.mp4$/);
  assert.equal(await page.textContent('#next-title'), 'Kid or grown-up');
  await page.locator('.part', { hasText: 'Games' }).click();
  assert.match(await page.getAttribute('#video', 'src'), /clips\/games\.mp4$/);
  assert.equal(new URL(page.url()).hash, '#games');
  await page.evaluate(() => document.getElementById('video').dispatchEvent(new Event('ended')));
  assert.match(await page.getAttribute('#video', 'src'), /clips\/library\.mp4$/);
  assert.ok(await page.locator('.part.seen', { hasText: 'Games' }).count());
  await page.goto(mock.base + '/tour/#donate');
  await page.waitForSelector('.part.on');
  assert.match(await page.textContent('.part.on'), /Donation Station/);
  assert.ok(await page.locator('.part.seen', { hasText: 'Games' }).count(), 'remembered');
  assert.deepEqual(errors, []);
  await page.close();
});

test('the news post shows its button and the picture opens the same page', async () => {
  const page = await browser.newPage();
  await page.goto(mock.base + '/tour/');
  const html = await page.evaluate(async () => {
    const { postCard } = await import('/home/news.js');
    return postCard({ date: '2026-12-21', title: 'Welcome', text: 'Hi', pic: '/tour/pics/cover.jpg', link: '/tour/', linkText: 'Watch the tour' }).outerHTML;
  });
  assert.match(html, /<a class="post-link" href="\/tour\/">Watch the tour<\/a>/);
  assert.match(html, /<a class="post-pic-link" href="\/tour\/"/);
  await page.close();
});
