/* The Donation Station (donate/): how a month's donations are shared out (ledger.js: this month's
   costs, then next month's set aside, then 45% operating fund, 45% charity, 10% Boat Fund), what
   a publish may hold, the Worker keeping it, and in Chromium with the site's headers the page,
   the grown-ups' place on the homepage, and the studio's editor. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register, createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

register('./cf-loader.mjs', import.meta.url);
const L = await import('../donate/ledger.js');
const W = await import('../worker/index.js');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const REPO = JSON.parse(fs.readFileSync(new URL('../donate/donate.json', import.meta.url), 'utf8'));
const NOW = L.monthOf();
const month = (m, costs, received, charity = { name: '', href: '' }) => ({ month: m, costs: costs.map((amount, i) => ({ name: `c${i}`, amount })), charity, received });

test("the repo's book passes its own check", () => {
  assert.deepEqual(L.clean(REPO), REPO);
});

test('donations cover this month, then set next month aside, then split 45/45/10', () => {
  const [dec, jan, feb, mar] = L.book(L.clean({ months: [month('2026-12', [20, 5.87], 100), month('2027-02', [30], 10)] }), '2027-03');
  assert.deepEqual([dec.covered, dec.short, dec.toNext, dec.extra], [25.87, 0, 25.87, 48.26]);
  assert.deepEqual([dec.toFund, dec.toCharity, dec.toBoat], [21.72, 21.71, 4.83]);
  assert.equal(Math.round((dec.toFund + dec.toCharity + dec.toBoat) * 100), 4826, 'every cent goes somewhere');
  assert.equal(dec.fund, 47.59);
  // January wasn't entered: it costs what December did, and the fund pays it.
  assert.deepEqual([jan.need, jan.fromFund, jan.short, jan.fund], [25.87, 25.87, 0, 21.72]);
  // February costs more: what's left in the fund, then its donations, then toward March.
  assert.deepEqual([feb.fromFund, feb.toCosts, feb.short, feb.toNext, feb.fund], [21.72, 8.28, 0, 1.72, 1.72]);
  assert.deepEqual([mar.covered, mar.short], [1.72, 28.28]);
});

test('a small month covers what it can and splits nothing', () => {
  const [m] = L.book(L.clean({ months: [month('2026-12', [26], 10)] }), '2026-12');
  assert.deepEqual([m.covered, m.short, m.toNext, m.toCharity, m.toBoat], [10, 16, 0, 0, 0]);
  const [n] = L.book(L.clean({ months: [month('2026-12', [26], 40)] }), '2026-12');
  assert.deepEqual([n.short, n.toNext, n.extra, L.heldForNext(n)], [0, 14, 0, 14]);
});

test('a publish holds only costs, charities, totals and https links', () => {
  assert.equal(L.clean({ link: 'http://ko-fi.com/x', months: [] }), 'the Donate link must start with https://');
  assert.equal(L.clean({ link: 'javascript:alert(1)', months: [] }), 'the Donate link must start with https://');
  assert.match(L.clean({ months: [month('2026-13', [1], 0)] }), /no date/);
  assert.match(L.clean({ months: [month('2026-12', [1], 0), month('2026-12', [1], 0)] }), /twice/);
  assert.match(L.clean({ months: [month('2026-12', [-1], 0)] }), /amount/);
  assert.match(L.clean({ months: [month('2026-12', [1], 0, { name: 'X', href: 'ftp://x' })] }), /charity/);
  const c = L.clean({ link: 'https://ko-fi.com/x', extra: 'no', months: [{ ...month('2027-01', [1], 3), donors: ['Jo'] }, month('2026-12', [2.005], 0)] });
  assert.deepEqual(c.months.map((m) => m.month), ['2026-12', '2027-01']);
  assert.equal(c.months[0].costs[0].amount, 2.01);
  assert.ok(!('extra' in c) && !('donors' in c.months[1]));
});

function memStorage() {
  const m = new Map();
  return {
    async get(k) { return Array.isArray(k) ? new Map(k.filter((x) => m.has(x)).map((x) => [x, structuredClone(m.get(x))])) : structuredClone(m.get(k)); },
    async put(k, v) { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) m.set(a, b); else m.set(k, v); },
    async delete(k) { for (const x of [].concat(k)) m.delete(x); },
  };
}

test('publishing needs the studio sign-in, and the site gives out what is published', async () => {
  const live = new W.Live({ storage: memStorage() }, {});
  const env = { LIVE: { idFromName: (n) => n, get: () => live } };
  const site = (path, init) => W.default.fetch(new Request('https://mrwashburnmusic.com' + path, init), env, {});
  assert.equal((await site('/api/live/donate.json')).status, 404);
  assert.equal((await site('/studio/api/live/donate', { method: 'PUT', body: JSON.stringify(REPO) })).status, 401);
  await live.putText('donate', JSON.stringify(L.clean(REPO)));
  const r = await site('/api/live/donate.json');
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), REPO);
});

/* ---- In Chromium ---- */

let mock, browser;
const errors = [];
before(async () => { mock = await startMock({ headers: true }); browser = await chromium.launch(); });
after(async () => { await browser?.close(); await mock?.close?.(); });

const BOOK = { link: 'https://ko-fi.com/example', months: [
  { month: '2026-10', costs: [{ name: 'Claude', amount: 20 }, { name: 'Cloudflare', amount: 5 }], charity: { name: 'Food Bank', href: 'https://example.org/' }, received: 100 },
  { month: NOW, costs: [{ name: 'Claude', amount: 20 }, { name: 'Cloudflare', amount: 5 }, { name: 'Domain name', amount: 1 }], charity: { name: 'Library Friends', href: 'https://example.org/lib' }, received: 13 },
] };

async function open(path, { book = BOOK, width = 1100, height = 900, init } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${path}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(`${path}: ${m.text()}`); });
  await ctx.route('**/api/live/**', (r) => (r.request().url().endsWith('/donate.json') && book
    ? r.fulfill({ contentType: 'application/json', body: JSON.stringify(book) }) : r.fulfill({ status: 404, body: '{}' })));
  if (init) await ctx.addInitScript(init);
  await p.goto(mock.base + path);
  return { ctx, p };
}

test('the page shows this month, the share-out, the funds and past months', async () => {
  const { ctx, p } = await open('/donate/');
  await p.locator('#now-covered').filter({ hasText: '$' }).waitFor();
  // October's 100: 25 costs, 25 set aside, 50 split; November's fund pays this month… if this is
  // November. Whatever the month, this month's 13 comes on top of what the fund held.
  const rows = L.book(L.clean(BOOK), NOW);
  const now = rows.at(-1);
  assert.equal(await p.textContent('#now-covered'), L.money(now.covered));
  assert.equal(await p.textContent('#now-need'), '$26');
  assert.deepEqual(await p.locator('#costs li').allInnerTexts(), ['Claude\n$20', 'Cloudflare\n$5', 'Domain name\n$1']);
  assert.equal(await p.getAttribute('#give-btn', 'href'), BOOK.link);
  assert.equal(await p.textContent('#charity-who'), 'Library Friends');
  assert.equal(await p.textContent('#fund-amt'), L.money(now.fund));
  assert.equal(await p.locator('#past-rows tr').count(), rows.length - 1);
  assert.match(await p.textContent('#given'), /^\$22\.50 given/);
  await ctx.close();
});

test('with nothing published, the repo’s book shows and there is no Donate button yet', async () => {
  const { ctx, p } = await open('/donate/', { book: null });
  await p.locator('#now-need').filter({ hasText: '$' }).waitFor();
  assert.equal(await p.isVisible('#give'), false);
  assert.equal(await p.textContent('#charity-who'), 'To be announced');
  await ctx.close();
});

test('the grown-ups’ homepage shows the Donation Station with this month at a glance', async () => {
  const { ctx, p } = await open('/home/#grownups');
  const place = p.locator('.place[data-place="donate"]');
  await place.locator('.place-meter:not([hidden])').waitFor();
  const now = L.book(L.clean(BOOK), NOW).at(-1);
  assert.equal(await place.locator('.pm-fig').textContent(), `${L.money(now.covered)} of $26`);
  assert.equal(await place.locator('a.place-link').getAttribute('href'), '/donate/');
  await ctx.close();
  const kids = await open('/home/#kids');
  await kids.p.locator('.place').first().waitFor();
  assert.equal(await kids.p.locator('.place[data-place="donate"]').count(), 0);
  await kids.ctx.close();
});

test('the studio editor adds a donation, a month, and publishes', async () => {
  const { ctx, p } = await open('/studio/donate/', { init: () => localStorage.clear() });
  let sent = null;
  await ctx.route('**/studio/api/live/donate', (r) => { sent = JSON.parse(r.request().postData()); r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  const card = p.locator(`.month[data-month="${NOW}"]`);
  await card.waitFor();
  await card.getByLabel(/^Add a donation/).fill('7');
  await card.getByLabel(/^Add a donation/).press('Enter');
  assert.equal(await card.getByLabel(/^Donations,/).inputValue(), '20');
  await p.locator('#app > button.add').click();
  assert.equal(await p.locator('.month').count(), 3);
  await p.getByRole('button', { name: 'Publish to site' }).click();
  await p.locator('.status', { hasText: 'Published.' }).waitFor();
  assert.equal(sent.months.length, 3);
  assert.equal(sent.months[1].received, 20);
  assert.deepEqual(sent.months[2].costs, sent.months[1].costs);
  await ctx.close();
});

test('no errors on any page', () => {
  assert.deepEqual(errors, []);
});
