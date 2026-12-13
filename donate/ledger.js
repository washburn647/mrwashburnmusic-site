/* The Donation Station's book: what the site costs each month, what came in, and where it went.
   Kyle keeps it in the studio (/studio/donate/), and "Publish to site" puts it on
   /api/live/donate.json (liveApi in worker/index.js checks it with clean()); donate/donate.json
   is the repo's copy, which tools/pull_live.py brings up to date.

   The data holds no one's name: only each month's costs, its charity, and the total given.
   - link: where the Donate button goes (Ko-fi or the like), https only; '' for no button yet.
   - months: { month: 'YYYY-MM', costs: [{ name, amount }], charity: { name, href }, received }.
     Amounts are dollars. A month not entered costs what the one before it did.

   How a month's donations are shared out (book()), in order:
   1. This month's costs, after what the operating fund already held for them.
   2. Next month's costs, set aside in the operating fund (as far as it doesn't hold them yet).
   3. Everything past that: 45% to the operating fund, 45% to the month's charity (given at the
      end of the month), 10% to the Mr. Washburn Boat Fund.
   Pure: the Worker, the pages and the tests import it. */

export const SPLIT = { fund: 45, charity: 45, boat: 10 };
export const MAX_MONTHS = 240;
export const MAX_COSTS = 20;
const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;
const MAX_AMOUNT = 1e6;

const str = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, ' ').trim().slice(0, max) : '');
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

/* The book as published, cleaned, or what is wrong with it (a string). */
export function clean(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.months)) return 'no months';
  const link = webLink(data.link);
  if (link === null) return 'the Donate link must start with https://';
  if (data.months.length > MAX_MONTHS) return 'too many months';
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
    const href = webLink(m.charity?.href);
    if (href === null) return `the charity's link in ${month} must start with https://`;
    const received = amount(m.received ?? 0);
    if (received === null) return `what came in during ${month} isn't an amount`;
    months.push({ month, costs, charity: { name: str(m.charity?.name, 80), href }, received });
  }
  months.sort((a, b) => a.month.localeCompare(b.month));
  return { link, months };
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

/* Every month from the first entered through `until` (this month), each shared out as above.
   A month not entered takes the costs and charity of the one before it, and nothing came in. */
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
    prev = got ? { ...got } : { month: m, costs: prev.costs, charity: prev.charity, received: 0 };
    months.push(prev);
  }
  // What the month after the last one costs: the same, unless entered.
  const costOf = (i) => cents(total((months[i] || months[months.length - 1]).costs));

  let fund = 0;
  return months.map((m, i) => {
    const need = costOf(i);
    const fromFund = Math.min(fund, need);
    fund -= fromFund;
    let left = cents(m.received);
    const toCosts = Math.min(left, need - fromFund);
    left -= toCosts;
    const toNext = Math.min(left, Math.max(0, costOf(i + 1) - fund));
    fund += toNext;
    left -= toNext;
    const toFund = Math.round(left * SPLIT.fund / 100);
    const boat = Math.round(left * SPLIT.boat / 100);
    const charity = left - toFund - boat;
    fund += toFund;
    return {
      month: m.month, costs: m.costs, charity: m.charity, received: m.received,
      need: dollars(need), fromFund: dollars(fromFund), toCosts: dollars(toCosts),
      covered: dollars(fromFund + toCosts), short: dollars(need - fromFund - toCosts),
      nextNeed: dollars(costOf(i + 1)), toNext: dollars(toNext),
      extra: dollars(left), toFund: dollars(toFund), toCharity: dollars(charity), toBoat: dollars(boat),
      fund: dollars(fund),
    };
  });
}

/* Next month's costs held in the operating fund at the end of a month (its first call on the fund). */
export const heldForNext = (row) => Math.min(row.fund, row.nextNeed);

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
  return { link: '', months: [] };
}
