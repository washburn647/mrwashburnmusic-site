/* Help (help/, studio/help/): what its content may hold (clean.js, which the Worker checks every
   publish with), the Worker keeping it and its pictures, the Help block on the homepage's
   grown-ups side (also when the homepage was published before Help), and in Chromium with the
   site's headers: the how-tos and questions (follow-ups under them), a guide opening and coming back, YouTube only through
   the no-cookie player and only once pressed, and the studio's Help tool writing and publishing. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register, createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

register('./cf-loader.mjs', import.meta.url);
const { cleanHelp, helpPics } = await import('../help/clean.js');
const { cleanHome, addNewPlaces } = await import('../home/clean.js');
const W = await import('../worker/index.js');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ROOT = new URL('../', import.meta.url);
const REPO = JSON.parse(fs.readFileSync(new URL('help/help.json', ROOT), 'utf8'));
const HOME = JSON.parse(fs.readFileSync(new URL('home/home.json', ROOT), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const YT = 'dQw4w9WgXcQ';
const PIC = '0123456789abcdef';

test("the repo's file passes its own checks; its pictures are there", () => {
  assert.deepEqual(cleanHelp(REPO), REPO);
  assert.deepEqual(REPO.guides.map((g) => g.id), ['mic', 'apps', 'videos']);
  for (const g of REPO.guides) {
    assert.ok(g.icon && g.parts.length, g.id);
    for (const p of g.parts) if (p.pic) assert.ok(fs.existsSync(new URL(p.pic.slice(1), ROOT)), p.pic);
  }
  assert.ok(REPO.faq.length);
});

test('a publish keeps only what the page reads, and says what is wrong', () => {
  const d = clone(REPO);
  d.extra = 'x';
  d.guides[0].secret = 'x';
  d.guides[0].parts[0].x = 1;
  d.guides[0].parts[0].pic = '';
  d.faq[0].extra = 'x';
  const c = cleanHelp(d);
  assert.equal(c.extra, undefined);
  assert.equal(c.guides[0].secret, undefined);
  assert.deepEqual(Object.keys(c.guides[0].parts[0]), ['text']);
  assert.deepEqual(Object.keys(c.faq[0]), ['id', 'q', 'a']);

  const bad = (f) => { const x = clone(REPO); f(x); return cleanHelp(x); };
  assert.equal(cleanHelp(null), 'no guides');
  assert.equal(bad((x) => { x.guides[1].id = x.guides[0].id; }), 'bad guide id');
  assert.equal(bad((x) => { x.guides[0].title = ' '; }), 'a guide has no title');
  assert.match(bad((x) => { x.guides[0].parts[0] = {}; }), /^A part is empty/);
  assert.match(bad((x) => { x.guides[0].parts[0].pic = 'https://example.com/a.jpg'; }), /^The picture is not one on this site/);
  assert.match(bad((x) => { x.guides[0].parts[0].pic = '/studio/a.jpg'; }), /^The picture is not one on this site/);
  assert.match(bad((x) => { x.guides[0].parts[0].video = 'https://vimeo.com/1'; }), /^The video is not/);
  assert.match(bad((x) => { x.guides[0].parts[0].video = '/videos/aiken-drum/'; }), /^The video is not/);
  assert.match(bad((x) => { x.guides[0].parts[0].video = 'javascript:alert(1)'; }), /^The video is not/);
  assert.equal(bad((x) => { x.faq[0].a = ''; }), `no answer: ${REPO.faq[0].q}`);
  assert.equal(bad((x) => { x.faq[0].q = ''; }), 'a question is empty');
  assert.equal(bad((x) => { x.faq.push({ ...x.faq[0] }); }), 'bad question id');

  const ok = bad((x) => {
    x.guides[0].parts[0].video = `https://youtu.be/${YT}?t=30`;
    x.guides[0].parts[1].pic = `/api/live/pic/${PIC}.jpg`;
  });
  assert.equal(ok.guides[0].parts[0].video, `https://www.youtube.com/watch?v=${YT}&t=30`);
  assert.deepEqual(helpPics(ok), [PIC]);
});

function memStorage() {
  const store = new Map();
  const copy = (v) => (v === undefined ? undefined : structuredClone(v));
  return {
    async get(k) { return Array.isArray(k) ? new Map(k.filter((x) => store.has(x)).map((x) => [x, copy(store.get(x))])) : copy(store.get(k)); },
    async put(k, v) { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) store.set(a, copy(b)); else store.set(k, copy(v)); },
    async delete(k) { for (const x of [].concat(k)) store.delete(x); }
  };
}
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xda, 0, 2, 1, 2, 0xff, 0xd9]);

test('follow-up questions: under a question, each with its own answer, ids never shared', () => {
  const d = clone(REPO);
  d.faq[0].more = [{ id: 'more-a', q: 'And on an iPad?', a: 'The same.', extra: 1, more: [{ id: 'deeper', q: 'x', a: 'y' }] }];
  const c = cleanHelp(d);
  assert.deepEqual(c.faq[0].more, [{ id: 'more-a', q: 'And on an iPad?', a: 'The same.' }]);
  assert.equal('more' in c.faq[1], false);
  const bad = (f) => { const x = clone(d); f(x); return cleanHelp(x); };
  assert.equal(bad((x) => { x.faq[0].more[0].id = x.faq[1].id; }), 'bad question id');
  assert.equal(bad((x) => { x.faq[0].more[0].a = ' '; }), 'no answer: And on an iPad?');
  assert.equal(bad((x) => { x.faq[0].more = Array.from({ length: 13 }, (_, i) => ({ id: `m${i}`, q: 'q', a: 'a' })); }), `too many follow-ups: ${REPO.faq[0].q}`);
});

test('the Worker: anyone reads Help; only the studio publishes it; its pictures stay', async () => {
  const storage = memStorage();
  const live = new W.Live({ storage }, {});
  const env = { LIVE: { idFromName: (n) => n, get: () => live }, ACCESS_TEAM: 'example.cloudflareaccess.com', ACCESS_AUD: 'aud' };
  const go = (path, init) => W.default.fetch(new Request('https://mrwashburnmusic.com' + path, init), env, { waitUntil() {} });
  assert.equal((await go('/api/live/help.json')).status, 404);
  assert.equal((await go('/studio/api/live/help', { method: 'PUT', body: JSON.stringify(REPO) })).status, 401);
  assert.equal((await go('/api/live/help.json', { method: 'PUT', body: JSON.stringify(REPO) })).status, 405);

  const withPic = clone(REPO);
  withPic.guides[0].parts[0].pic = `/api/live/pic/${PIC}.jpg`;
  const text = JSON.stringify(cleanHelp(withPic));
  assert.equal((await live.putWithPics('help', text, [PIC])).status, 409);
  await live.putPic(PIC, JPEG.buffer);
  assert.equal((await live.putWithPics('help', text, [PIC])).status, 200);
  assert.deepEqual(await (await go('/api/live/help.json')).json(), JSON.parse(text));
  // A week on, the news publishing without it leaves Help's picture where it is.
  await storage.put('pics', { [PIC]: 0 });
  await live.putWithPics('news', JSON.stringify({ heading: 'News', posts: [] }), []);
  assert.equal((await go(`/api/live/pic/${PIC}.jpg`)).status, 200);
  // Feedback from the Help page goes to the homepage's section.
  assert.equal(W.feedbackPage('/help/').part, 'homepage');
});

test('the Help block: on the grown-ups side; a homepage published before it gets it back', () => {
  assert.equal(HOME.places.find((p) => p.id === 'help').href, '/help/');
  assert.ok(HOME.grownups.places.includes('help'));
  assert.ok(!HOME.kids.places.includes('help'));

  const repo = cleanHome(HOME);
  const old = clone(repo);
  old.places = old.places.filter((p) => p.id !== 'help');
  old.grownups.places = ['radio', 'games'];
  const c = addNewPlaces(clone(old), repo);
  assert.deepEqual(c.places.at(-1), repo.places.find((p) => p.id === 'help'));
  assert.deepEqual(c.grownups.places, ['radio', 'games', 'help']);
  assert.deepEqual(c.kids.places, old.kids.places);
  // Taken off the grown-ups side on purpose: it stays off.
  const off = clone(repo);
  off.grownups.places = off.grownups.places.filter((id) => id !== 'help');
  assert.deepEqual(addNewPlaces(clone(off), repo), off);
});

/* ---------- In Chromium ---------- */

let mock, browser;
before(async () => {
  mock = await startMock({ headers: true });
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  await mock?.close();
});

async function open(path, { help = null, home = null, storage = null, width = 1100, height = 850 } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
  if (storage) await ctx.addInitScript((s) => { if (!localStorage.getItem('seeded')) { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); localStorage.setItem('seeded', '1'); } }, storage);
  const p = await ctx.newPage();
  const errors = [];
  const asked = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  p.on('request', (r) => { if (!r.url().startsWith(mock.base)) asked.push(r.url()); });
  const json = (o) => (r) => (o ? r.fulfill({ contentType: 'application/json', body: JSON.stringify(o) }) : r.fulfill({ status: 404, body: '{}' }));
  await p.route('**/api/live/help.json', json(help));
  await p.route('**/api/live/home.json', json(home));
  await p.route('**/api/live/news.json', json(null));
  await p.route('**/api/me', json({ kyle: false }));
  await p.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<p>player</p>' }));
  await p.goto(mock.base + path);
  return { p, ctx, errors, asked };
}

test('the Help page: how-tos, a guide and back, the questions', async () => {
  const { p, ctx, errors } = await open('/help/');
  await p.waitForSelector('.tile');
  assert.deepEqual(await p.locator('.tile-name').allInnerTexts(), REPO.guides.map((g) => g.title));
  assert.deepEqual(await p.locator('.qa summary').allInnerTexts(), REPO.faq.map((f) => f.q));
  assert.equal(await p.locator('.qa .answer').first().isVisible(), false);
  await p.click('.qa summary >> nth=0');
  assert.equal(await p.locator('.qa .answer').first().isVisible(), true);

  await p.click('.tile:has-text("Add as an app")');
  await p.waitForSelector('.guide');
  assert.match(await p.locator('.guide h1').innerText(), /Add as an app$/);
  assert.equal(await p.locator('.part').count(), 4);
  assert.equal(await p.locator('.part img.pic').count(), 3);
  assert.match(await p.title(), /^Add as an app · Help/);
  await p.click('.back');
  await p.waitForSelector('.tiles');
  await p.goBack();
  await p.waitForSelector('.guide');
  // The song videos' controls are a list.
  await p.goto(mock.base + '/help/#videos');
  await p.waitForSelector('.guide');
  assert.equal(await p.locator('.part ul li').count(), 5);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('the Help page: what is published comes first; YouTube loads only once pressed', async () => {
  const pub = clone(REPO);
  pub.guides[0].title = 'Mic help';
  pub.guides[0].parts.push({ title: 'Watch', video: `https://www.youtube.com/watch?v=${YT}` });
  pub.faq = [{ id: 'one', q: 'Only question?', a: 'Yes.\n\n- one\n- two' }];
  const { p, ctx, errors, asked } = await open('/help/#q-one', { help: pub });
  await p.waitForSelector('.qa[open]');
  assert.deepEqual(await p.locator('.qa summary').allInnerTexts(), ['Only question?']);
  assert.equal(await p.locator('.qa .answer li').count(), 2);
  await p.click('.tile:has-text("Mic help")');
  await p.waitForSelector('.yt-play');
  assert.equal(asked.filter((u) => /youtube/.test(u)).length, 0);
  await p.click('.yt-play');
  await p.waitForSelector('.yt iframe');
  assert.match(await p.getAttribute('.yt iframe', 'src'), new RegExp(`^https://www\\.youtube-nocookie\\.com/embed/${YT}\\?`));
  assert.ok(asked.every((u) => u.startsWith('https://www.youtube-nocookie.com/')), asked.join(' '));
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('the Help page: follow-ups open under their question; a link to one opens both', async () => {
  const pub = clone(REPO);
  pub.faq = [{ id: 'ai', q: 'Did you use AI?', a: 'Yes, some.', more: [{ id: 'ai-how', q: 'How?', a: 'To build the site.' }, { id: 'ai-kids', q: 'Do kids talk to it?', a: 'No.' }] }];
  const { p, ctx, errors } = await open('/help/#q-ai-kids', { help: pub });
  await p.waitForSelector('#q-ai-kids[open]');
  assert.equal(await p.locator('#q-ai').getAttribute('open'), '');
  assert.deepEqual(await p.locator('#q-ai > .answer > .qa.more > summary').allInnerTexts(), ['How?', 'Do kids talk to it?']);
  assert.equal(await p.locator('#q-ai-how .answer').isVisible(), false);
  await p.click('#q-ai-how summary');
  assert.equal(await p.locator('#q-ai-how .answer').innerText(), 'To build the site.');
  await p.click('#q-ai > summary');
  assert.equal(await p.locator('#q-ai-how').isVisible(), false);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('the homepage: the Help block on the grown-ups side, also when published before it', async () => {
  const old = cleanHome(HOME);
  old.places = old.places.filter((p) => p.id !== 'help');
  old.grownups.places = old.grownups.places.filter((id) => id !== 'help');
  const { p, ctx, errors } = await open('/#grownups', { home: old });
  await p.waitForSelector('[data-place="help"] a[href="/help/"]');
  await p.click('#switch');
  await p.waitForSelector('[data-place="maker"]');
  assert.equal(await p.locator('[data-place="help"]').count(), 0);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('the studio’s Help tool: write a question and a part, preview, publish', async () => {
  const { p, ctx, errors } = await open('/studio/help/');
  let sent = null;
  await p.route('**/studio/api/live/help', async (r) => { sent = JSON.parse(r.request().postData()); await r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await p.waitForSelector('.cards');
  assert.equal(await p.locator('.cards > li').count(), REPO.guides.length);
  assert.equal(await p.locator('button.primary').isDisabled(), true);

  await p.fill('[aria-label="Part words 1.1"]', 'Choose Allow.');
  await p.press('[aria-label="Part words 1.1"]', 'Tab');
  await p.fill('[aria-label="Video 1.1"]', 'https://vimeo.com/1');
  await p.press('[aria-label="Video 1.1"]', 'Tab');
  await p.waitForSelector('.why:text-is("The video is not a YouTube link or a video on this site")');
  assert.equal(await p.locator('button.primary').isDisabled(), true);
  await p.fill('[aria-label="Video 1.1"]', `https://youtu.be/${YT}`);
  await p.press('[aria-label="Video 1.1"]', 'Tab');
  assert.equal(await p.locator('.why').count(), 0);

  await p.click('.seg button:text-is("Questions")');
  await p.click('button.add:text-is("+ Question")');
  const n = REPO.faq.length + 1;
  await p.fill(`[aria-label="Question ${n}"]`, 'When are lessons?');
  await p.press(`[aria-label="Question ${n}"]`, 'Tab');
  await p.waitForSelector('.why:text-is("Needs an answer")');
  await p.fill(`[aria-label="Answer ${n}"]`, 'Ask Mr. Washburn.');
  await p.press(`[aria-label="Answer ${n}"]`, 'Tab');
  await p.click(`button.add:text-is("+ Follow-up") >> nth=${n - 1}`);
  await p.fill(`[aria-label="Follow-up ${n}.1"]`, 'And in summer?');
  await p.press(`[aria-label="Follow-up ${n}.1"]`, 'Tab');
  await p.waitForSelector('.why:text-is("Needs an answer")');
  assert.equal(await p.locator('button.primary').isDisabled(), true);
  await p.fill(`[aria-label="Follow-up answer ${n}.1"]`, 'Yes, in summer too.');
  await p.press(`[aria-label="Follow-up answer ${n}.1"]`, 'Tab');
  await p.waitForSelector('.status:text-is("Not published yet")');

  // The draft, as Help will show it, in this browser only.
  const view = await ctx.newPage();
  await view.goto(mock.base + '/help/?preview');
  await view.waitForSelector('.qa');
  assert.equal(await view.locator('.faq > .qa > summary').last().innerText(), 'When are lessons?');
  assert.equal(await view.locator('.faq > .qa').last().locator('.qa.more summary').textContent(), 'And in summer?');
  await view.close();

  await p.click('button.primary');
  await p.waitForSelector('.status:text-is("Published")');
  assert.deepEqual(sent, cleanHelp(sent));
  assert.equal(sent.guides[0].parts[0].text, 'Choose Allow.');
  assert.equal(sent.guides[0].parts[0].video, `https://www.youtube.com/watch?v=${YT}`);
  assert.equal(sent.faq.at(-1).q, 'When are lessons?');
  assert.deepEqual(sent.faq.at(-1).more.map((m) => [m.q, m.a]), [['And in summer?', 'Yes, in summer too.']]);
  assert.equal(await p.evaluate(() => localStorage.getItem('studio-help-draft')), null);
  assert.deepEqual(errors, []);
  await ctx.close();
});
