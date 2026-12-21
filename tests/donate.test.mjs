/* The Donation Station (donate/): how a month's donations are shared out (ledger.js: the operating
   fund until this month and next are covered, then 45% operating fund, 45% the season's charity,
   10% Boat Fund), seasons, what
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
const HOME = JSON.parse(fs.readFileSync(new URL('../home/home.json', import.meta.url), 'utf8'));
for (const pl of HOME.places) if (pl.id === 'donate') { pl.href = '/donate/'; delete pl.tag; }
const month = (m, costs, received) => ({ month: m, costs: costs.map((amount, i) => ({ name: `c${i}`, amount })), received });

test("the repo's book passes its own check", () => {
  assert.deepEqual(L.clean(REPO), REPO);
});

test('donations fill the operating fund until this month and next are covered, then split 45/45/10', () => {
  const [dec, jan, feb, mar] = L.book(L.clean({ months: [month('2026-12', [20, 5.87], 100), month('2027-02', [30], 10)] }), '2027-03');
  assert.deepEqual([dec.toCover, dec.extra, dec.held, dec.both], [51.74, 48.26, 51.74, 51.74]);
  assert.deepEqual([dec.toFund, dec.toCharity, dec.toBoat], [21.72, 21.71, 4.83]);
  assert.equal(Math.round((dec.toFund + dec.toCharity + dec.toBoat) * 100), 4826, 'every cent goes somewhere');
  assert.deepEqual([dec.covered, dec.short, dec.fund], [25.87, 0, 47.59]);
  // January wasn't entered: it costs what December did, and the fund pays it.
  assert.deepEqual([jan.need, jan.covered, jan.short, jan.fund], [25.87, 25.87, 0, 21.72]);
  // February costs more: its 10 go to the fund, which pays February.
  assert.deepEqual([feb.toCover, feb.extra, feb.covered, feb.short, feb.fund], [10, 0, 30, 0, 1.72]);
  assert.deepEqual([mar.covered, mar.short], [1.72, 28.28]);
});

test('a small month goes all to the operating fund', () => {
  const [m] = L.book(L.clean({ months: [month('2026-12', [26], 10)] }), '2026-12');
  assert.deepEqual([m.covered, m.short, m.toCharity, m.toBoat], [10, 16, 0, 0]);
  const [n] = L.book(L.clean({ months: [month('2026-12', [26], 40)] }), '2026-12');
  assert.deepEqual([n.covered, n.short, n.extra, n.held, n.fund], [26, 0, 0, 40, 14]);
});

test('seasons: winter is December to February, and each season’s charity adds up its months', () => {
  assert.deepEqual(['2026-12', '2027-01', '2027-02', '2027-03', '2027-06', '2027-09', '2027-11'].map(L.seasonOf),
    ['2026-winter', '2026-winter', '2026-winter', '2027-spring', '2027-summer', '2027-fall', '2027-fall']);
  assert.equal(L.seasonName('2026-winter'), 'Winter 2026–27');
  assert.equal(L.seasonName('2027-fall'), 'Fall 2027');
  assert.equal(L.nextSeason('2027-fall'), '2027-winter');
  const d = L.clean({ seasons: [{ season: '2026-winter', name: 'Pantry', href: 'https://example.org/' }],
    months: [month('2026-12', [10], 40), month('2027-01', [10], 120), month('2027-03', [10], 120)] });
  const s = L.seasonTotals(L.book(d, '2027-03'), d);
  assert.deepEqual(s.map((x) => [x.season, x.name]), [['2026-winter', 'Pantry'], ['2027-spring', '']]);
  assert.equal(s[0].given, 9 + 53.55);   // December: 20 to the fund, 20 split; January: 1 to the fund, 119 split
});

test('a publish holds only costs, totals, seasons, goals, words and https links', () => {
  assert.equal(L.clean({ link: 'http://ko-fi.com/x', months: [] }), 'the Donate link must start with https://');
  assert.equal(L.clean({ link: 'javascript:alert(1)', months: [] }), 'the Donate link must start with https://');
  assert.match(L.clean({ months: [month('2026-13', [1], 0)] }), /no date/);
  assert.match(L.clean({ months: [month('2026-12', [1], 0), month('2026-12', [1], 0)] }), /twice/);
  assert.match(L.clean({ months: [month('2026-12', [-1], 0)] }), /amount/);
  assert.match(L.clean({ seasons: [{ season: '2026-autumn' }], months: [] }), /season/);
  assert.match(L.clean({ seasons: [{ season: '2026-fall', href: 'ftp://x' }], months: [] }), /charity/);
  assert.match(L.clean({ goals: [{ amount: 0, text: 'X' }], months: [] }), /amount/);
  const c = L.clean({ link: 'https://ko-fi.com/x', extra: 'no', about: { fund: ' <b>Pays</b>\nthe site ' },
    goals: [{ amount: 300, text: 'B' }, { amount: 100, text: 'A' }],
    months: [{ ...month('2027-01', [1], 3), donors: ['Jo'] }, month('2026-12', [2.005], 0)] });
  assert.deepEqual(c.months.map((m) => m.month), ['2026-12', '2027-01']);
  assert.equal(c.months[0].costs[0].amount, 2.01);
  assert.deepEqual(c.goals.map((g) => g.text), ['A', 'B']);
  assert.ok(!c.about.fund.includes('<') && c.about.fund.includes('\n'));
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

const BOOK = { link: 'https://ko-fi.com/example', about: { fund: 'Keeps the lights on.', charity: '' },
  goals: [{ amount: 1, text: 'Small' }, { amount: 100000, text: 'Huge' }],
  seasons: [{ season: '2026-fall', name: 'Food Bank', href: 'https://example.org/' }, { season: L.seasonOf(NOW), name: 'Library Friends', href: 'https://example.org/lib' }],
  months: [
    { month: '2026-10', costs: [{ name: 'Claude', amount: 20 }, { name: 'Cloudflare', amount: 5 }], received: 100 },
    { month: NOW, costs: [{ name: 'Claude', amount: 20 }, { name: 'Cloudflare', amount: 5 }, { name: 'Domain name', amount: 1 }], received: 13 },
  ] };

async function open(path, { book = BOOK, width = 1100, height = 900, init } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${path}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(`${path}: ${m.text()}`); });
  await ctx.route('**/api/live/**', (r) => {
    const u = r.request().url();
    if (u.endsWith('/donate.json') && book) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(book) });
    // the homepage as the repo has it, with the Donation Station open, whatever Kyle has published
    if (u.endsWith('/home.json')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(HOME) });
    return r.fulfill({ status: 404, body: '{}' });
  });
  if (init) await ctx.addInitScript(init);
  await p.goto(mock.base + path);
  return { ctx, p };
}

test('the page shows this month, the share-out, the funds and past months', async () => {
  const { ctx, p } = await open('/donate/');
  await p.locator('#now-covered').filter({ hasText: '$' }).waitFor();
  const rows = L.book(L.clean(BOOK), NOW);
  const seasons = L.seasonTotals(rows, L.clean(BOOK));
  const now = rows.at(-1);
  assert.equal(await p.textContent('#now-covered'), L.money(now.covered));
  assert.equal(await p.textContent('#now-need'), '$26');
  assert.deepEqual(await p.locator('#costs li').allInnerTexts(), ['Claude\n$20', 'Cloudflare\n$5', 'Domain name\n$1']);
  assert.equal(await p.getAttribute('#give-btn', 'href'), BOOK.link);
  assert.equal(await p.textContent('#charity-who'), 'Library Friends');
  assert.equal(await p.textContent('#fund-amt'), L.money(now.fund));
  assert.equal(await p.locator('#past-rows tr').count(), rows.length - 1);
  assert.equal(await p.textContent('#fund-about'), 'Keeps the lights on.');
  assert.equal(await p.textContent('#charity-about'), L.ABOUT.charity);
  assert.deepEqual(await p.locator('#goals li').evaluateAll((l) => l.map((x) => x.className)), ['reached', '']);
  if (seasons.length > 1) assert.equal(await p.textContent('#given li'), `${L.money(seasons[0].given)} to Food Bank · Fall 2026`);
  await ctx.close();
});

test('on a phone, a long word or a pasted link in any of Kyle’s words wraps instead of running off', async () => {
  const long = (n) => 'https://example.org/' + 'averyveryverylongword'.repeat(10).slice(0, n - 20);
  const book = { ...BOOK, about: { fund: long(600), charity: long(600) }, goals: [{ amount: 50, text: long(120) }],
    seasons: [{ season: L.seasonOf(NOW), name: long(80), href: 'https://example.org/' }],
    months: [{ month: NOW, costs: [{ name: long(60), amount: 20 }], received: 13 }] };
  assert.deepEqual(L.clean(book).months[0].costs[0].name, long(60), 'Kyle could publish these');
  const { ctx, p } = await open('/donate/', { book, width: 360, height: 740 });
  await p.locator('#now-covered').filter({ hasText: '$' }).waitFor();
  assert.equal(await p.textContent('#costs li .amt'), '$20');
  const out = await p.evaluate(() => [...document.querySelectorAll('main *')].filter((x) => x.getBoundingClientRect().right > innerWidth + 1)
    .map((x) => x.id || x.className || x.tagName));
  assert.deepEqual(out, []);
  assert.ok(await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth));
  await ctx.close();
});

test('with nothing published, the repo’s book shows, with a Donate button only once it has a link', async () => {
  const { ctx, p } = await open('/donate/', { book: null });
  await p.locator('#now-need').filter({ hasText: '$' }).waitFor();
  assert.equal(await p.isVisible('#give'), !!REPO.link);
  // the repo's copy is what Kyle last published (tools/pull_live.py): this season's charity, if he has named it
  const season = REPO.seasons.find((x) => x.season === L.seasonOf(NOW));
  assert.equal(await p.textContent('#charity-who'), season?.name || 'To be announced');
  await ctx.close();
});

test('the grown-ups’ homepage shows the Donation Station with this month at a glance', async () => {
  const { ctx, p } = await open('/#grownups');
  const place = p.locator('.place[data-place="donate"]');
  await place.locator('.place-meter:not([hidden])').waitFor();
  const now = L.book(L.clean(BOOK), NOW).at(-1);
  assert.equal(await place.locator('.pm-fig').textContent(), `${L.money(now.covered)} of $26`);
  assert.equal(await place.locator('a.place-link').getAttribute('href'), '/donate/');
  await ctx.close();
  const kids = await open('/#kids');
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
  await p.locator('.tabs + div > button.add').click();
  assert.equal(await p.locator('.month').count(), 3);
  await p.getByRole('tab', { name: 'Seasons' }).click();
  await p.getByLabel(`Charity, ${L.seasonName(L.nextSeason(L.seasonOf(NOW)))}`).fill('Parks');
  await p.getByLabel(`Charity, ${L.seasonName(L.nextSeason(L.seasonOf(NOW)))}`).press('Tab');
  await p.getByRole('tab', { name: 'Funds' }).click();
  await p.getByRole('button', { name: '+ Goal' }).click();
  await p.getByLabel('Goal 3 amount').fill('250');
  await p.getByLabel('Goal 3 amount').press('Tab');
  await p.getByLabel('Goal 3', { exact: true }).fill('A new song video');
  await p.getByLabel('Goal 3', { exact: true }).press('Tab');
  await p.getByRole('button', { name: 'Publish to site' }).click();
  await p.locator('.status', { hasText: 'Published.' }).waitFor();
  assert.equal(sent.months.length, 3);
  assert.equal(sent.months[1].received, 20);
  assert.deepEqual(sent.months[2].costs, sent.months[1].costs);
  assert.ok(sent.seasons.some((x) => x.name === 'Parks' && x.season === L.nextSeason(L.seasonOf(NOW))));
  assert.deepEqual(sent.goals.map((g) => g.amount), [1, 250, 100000]);
  await ctx.close();
});

test('no errors on any page', () => {
  assert.deepEqual(errors, []);
});
