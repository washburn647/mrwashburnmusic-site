/* The Donation Station's book: what the site costs each month, what came in, and where it went.
   Kyle keeps it in the studio (/studio/donate/), and "Publish to site" puts it on
   /api/live/donate.json (liveApi in worker/index.js checks it with clean()); donate/donate.json
   is the repo's copy, which tools/pull_live.py brings up to date.

   The data holds no one's name: only each month's costs and the total given.
   - link: where the Donate button goes (Ko-fi), https only; '' for no button yet.
   - about: { fund, charity }: what the operating fund and the charity fund are for, in Kyle's words.
   - goals: [{ amount, text }]: what the operating fund lets the site do as it builds up.
   - seasons: [{ season: 'YYYY-winter' | 'YYYY-spring' | ..., name, href }]: each season's charity.
     Winter is December to February, named by December's year.
   - months: [{ month: 'YYYY-MM', costs: [{ name, amount }], received }]. Amounts are dollars.
     A month not entered costs what the one before it did.

   How a month's donations are shared out (book()), in two stages:
   1. The operating fund, until it holds this month's and next month's costs.
   2. Everything past that: 45% operating fund, 45% the season's charity (given at the end of the
      season), 10% the Mr. Washburn Boat Fund.
   Each month's costs are paid from the operating fund.
   Pure: the Worker, the pages and the tests import it. */

export const SPLIT = { fund: 45, charity: 45, boat: 10 };
export const SEASONS = { winter: 'Winter', spring: 'Spring', summer: 'Summer', fall: 'Fall' };
export const MAX_MONTHS = 240;
export const MAX_COSTS = 20;
export const MAX_GOALS = 20;
export const ABOUT = {
  fund: 'Pays for the site every month. The more it builds up, the more the site can do.',
  charity: 'Given to a local cause at the end of each season.',
};
const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;
const SEASON = /^(\d{4})-(winter|spring|summer|fall)$/;
const MAX_AMOUNT = 1e6;

const str = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f\u007f<>]/g, ' ').trim().slice(0, max) : '');
const cents = (v) => Math.round(Number(v) * 100);
const dollars = (c) => c / 100;

/* An https link, '' for none, or null when it isn't one. */
export function webLink(v) {
  const s = str(v, 300);
  if (!s) return '';
  try {
    const u = new URL(s);
    return u.protocol === 'https:' && !u.username && !u.password ? u.href : null;
  } catch { return null; }
}

function amount(v) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n <= MAX_AMOUNT ? Math.round(n * 100) / 100 : null;
}

/* ---- Seasons ---- */

/* The season a month is in: December, January and February are winter, named by December's year. */
export function seasonOf(month) {
  const [y, m] = month.split('-').map(Number);
  if (m === 12) return `${y}-winter`;
  if (m <= 2) return `${y - 1}-winter`;
  return `${y}-${m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'fall'}`;
}

export function seasonName(season) {
  const [y, s] = season.split('-');
  return s === 'winter' ? `Winter ${y}–${String(+y + 1).slice(2)}` : `${SEASONS[s]} ${y}`;
}

/* The season's last month. */
export function seasonEnd(season) {
  const [y, s] = season.split('-');
  return { winter: `${+y + 1}-02`, spring: `${y}-05`, summer: `${y}-08`, fall: `${y}-11` }[s];
}

export function nextSeason(season) {
  return seasonOf(nextMonth(seasonEnd(season)));
}

/* ---- The book ---- */

/* The book as published, cleaned, or what is wrong with it (a string). */
export function clean(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.months)) return 'no months';
  const link = webLink(data.link);
  if (link === null) return 'the Donate link must start with https://';
  if (data.months.length > MAX_MONTHS) return 'too many months';
  const about = { fund: str(data.about?.fund, 600), charity: str(data.about?.charity, 600) };
  const goals = [];
  for (const g of Array.isArray(data.goals) ? data.goals.slice(0, MAX_GOALS) : []) {
    const text = str(g?.text, 120);
    const a = amount(g?.amount);
    if (!text) return 'a goal has no words';
    if (a === null || a === 0) return `“${text}” needs an amount`;
    goals.push({ amount: a, text });
  }
  goals.sort((a, b) => a.amount - b.amount);
  const seasons = [];
  for (const s of Array.isArray(data.seasons) ? data.seasons.slice(0, MAX_MONTHS) : []) {
    const season = typeof s?.season === 'string' && SEASON.test(s.season) ? s.season : '';
    if (!season) return 'a season has no name';
    if (seasons.some((x) => x.season === season)) return `${seasonName(season)} is in twice`;
    const href = webLink(s.href);
    if (href === null) return `the charity's link for ${seasonName(season)} must start with https://`;
    seasons.push({ season, name: str(s.name, 80), href });
  }
  seasons.sort((a, b) => seasonEnd(a.season).localeCompare(seasonEnd(b.season)));
  const seen = new Set();
  const months = [];
  for (const m of data.months) {
    const month = typeof m?.month === 'string' && MONTH.test(m.month) ? m.month : '';
    if (!month) return 'a month has no date';
    if (seen.has(month)) return `${month} is in twice`;
    seen.add(month);
    const costs = [];
    for (const c of Array.isArray(m.costs) ? m.costs.slice(0, MAX_COSTS) : []) {
      const name = str(c?.name, 60);
      const a = amount(c?.amount);
      if (!name) return `a cost in ${month} has no name`;
      if (a === null) return `${name} in ${month} needs an amount`;
      costs.push({ name, amount: a });
    }
    const received = amount(m.received ?? 0);
    if (received === null) return `what came in during ${month} isn't an amount`;
    months.push({ month, costs, received });
  }
  months.sort((a, b) => a.month.localeCompare(b.month));
  return { link, about, goals, seasons, months };
}

export const monthOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

export function nextMonth(month) {
  const [y, m] = month.split('-').map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
}

export function monthName(month, opts = { month: 'long', year: 'numeric' }) {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', opts);
}

export const total = (costs) => dollars(costs.reduce((s, c) => s + cents(c.amount), 0));

/* What the fund and the charity say about themselves: Kyle's words, or ABOUT's. */
export const aboutOf = (d, key) => d?.about?.[key] || ABOUT[key];

export const charityOf = (d, season) => d?.seasons?.find((s) => s.season === season) || { season, name: '', href: '' };

/* Every month from the first entered through `until` (this month), each shared out as above.
   A month not entered takes the costs of the one before it, and nothing came in. */
export function book(data, until = monthOf()) {
  const list = data?.months || [];
  if (!list.length) return [];
  const byMonth = new Map(list.map((m) => [m.month, m]));
  const last = list[list.length - 1].month;
  const end = until > last ? until : last;
  const months = [];
  let prev = null;
  for (let m = list[0].month; m <= end; m = nextMonth(m)) {
    const got = byMonth.get(m);
    prev = got ? { ...got } : { month: m, costs: prev.costs, received: 0 };
    months.push(prev);
  }
  // What the month after the last one costs: the same, unless entered.
  const costOf = (i) => cents(total((months[i] || months[months.length - 1]).costs));

  let fund = 0;
  return months.map((m, i) => {
    const need = costOf(i);
    const nextNeed = costOf(i + 1);
    const start = fund;
    let left = cents(m.received);
    // 1. The operating fund, until it holds this month's and next month's costs.
    const toCover = Math.min(left, Math.max(0, need + nextNeed - fund));
    fund += toCover;
    left -= toCover;
    // 2. The split.
    const toFund = Math.round(left * SPLIT.fund / 100);
    const boat = Math.round(left * SPLIT.boat / 100);
    const charity = left - toFund - boat;
    fund += toFund;
    // Before this month is paid: how much of this month and next the fund holds.
    const held = Math.min(fund, need + nextNeed);
    // This month's costs are paid.
    const paid = Math.min(fund, need);
    fund -= paid;
    return {
      month: m.month, season: seasonOf(m.month), costs: m.costs, received: m.received,
      need: dollars(need), nextNeed: dollars(nextNeed), start: dollars(start),
      covered: dollars(paid), short: dollars(need - paid),
      held: dollars(held), both: dollars(need + nextNeed),
      toCover: dollars(toCover), extra: dollars(left),
      toFund: dollars(toFund), toCharity: dollars(charity), toBoat: dollars(boat),
      fund: dollars(fund),
    };
  });
}

/* Each season's charity total so far, from the book's rows, newest last. */
export function seasonTotals(rows, data) {
  const out = [];
  for (const r of rows) {
    let s = out[out.length - 1];
    if (!s || s.season !== r.season) out.push(s = { ...charityOf(data, r.season), season: r.season, given: 0 });
    s.given = Math.round((s.given + r.toCharity) * 100) / 100;
  }
  return out;
}

export const money = (n) => `$${(Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;

/* The book from the live site, or the repo's copy. */
export async function load() {
  for (const u of ['/api/live/donate.json', '/donate/donate.json']) {
    try {
      const r = await fetch(u, { cache: 'no-cache' });
      if (!r.ok) continue;
      const d = clean(await r.json());
      if (typeof d !== 'string') return d;
    } catch { /* next */ }
  }
  return { link: '', about: { fund: '', charity: '' }, goals: [], seasons: [], months: [] };
}
