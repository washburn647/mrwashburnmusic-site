/* Donation Station (/studio/donate/): each month's costs and what came in, each season's charity,
   what the operating fund and the charity fund are for, the operating fund's goals, and the link
   the Donate button opens. The data holds no donor's name, only each month's total.
   Changes stay on this device as a draft (/donate/?preview shows it) until "Publish to site"
   puts them on /api/live/donate.json (see worker/index.js). The share-out each month shows is
   donate/ledger.js's, the same as the page's. */

import { h, confirmButton } from '../dom.js';
import { clean, book, monthOf, monthName, nextMonth, money, total, SPLIT, ABOUT, seasonOf, seasonName, nextSeason, seasonTotals, charityOf } from '/donate/ledger.js';

const copy = (o) => JSON.parse(JSON.stringify(o));
const DRAFT = 'studio-donate-draft';   // /donate/?preview reads this too
const app = document.getElementById('app');
const EMPTY = { link: '', about: { fund: '', charity: '' }, goals: [], seasons: [], months: [] };
let site = copy(EMPTY);
let draft = null;
let status = '';

const same = () => JSON.stringify(draft) === JSON.stringify(site);

function keep() {
  try {
    if (same()) localStorage.removeItem(DRAFT);
    else localStorage.setItem(DRAFT, JSON.stringify(draft));
  } catch { /* not kept */ }
}

function changed() {
  status = '';
  keep();
  draw();
}

async function fetchSite() {
  for (const u of ['/api/live/donate.json', '/donate/donate.json']) {
    try {
      const r = await fetch(u, { cache: 'no-store' });
      if (!r.ok) continue;
      const d = clean(await r.json());
      if (typeof d !== 'string') return d;
    } catch { /* next */ }
  }
  return copy(EMPTY);
}

const num = (v) => {
  const n = Number(String(v).replace(/[$,\s]/g, ''));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0;
};

/* ---- One month ---- */

function costRow(m, c, i) {
  return h('div', { class: 'cost' },
    h('input', { class: 'grow', value: c.name, placeholder: 'Cost', 'aria-label': `Cost ${i + 1}, ${monthName(m.month)}`, maxlength: 60,
      dataset: { k: `${m.month}.c${i}.name` }, onchange: (e) => { c.name = e.target.value.trim(); changed(); } }),
    h('label', { class: 'money' }, '$', h('input', { value: String(c.amount), inputmode: 'decimal', 'aria-label': `${c.name || 'Cost'} amount, ${monthName(m.month)}`,
      dataset: { k: `${m.month}.c${i}.amt` }, onchange: (e) => { c.amount = num(e.target.value); changed(); } })),
    h('button', { class: 'icon', 'aria-label': `Remove ${c.name || 'cost'}`, onclick: () => { m.costs.splice(i, 1); changed(); } }, '✕'));
}

function shareOut(r) {
  if (!r) return null;
  const line = (label, v, cls = '') => h('div', { class: `so ${cls}` }, h('span', {}, label), h('b', {}, money(v)));
  return h('div', { class: 'shares' },
    line('Operating fund, to cover this month and next', r.toCover, 'fund'),
    line(`Operating fund (${SPLIT.fund}%)`, r.toFund, 'fund'),
    line(`Charity (${SPLIT.charity}%)`, r.toCharity, 'charity'),
    line(`Boat Fund (${SPLIT.boat}%)`, r.toBoat, 'boat'),
    line(`${monthName(r.month, { month: 'long' })}'s costs paid`, r.covered, r.short > 0 ? 'short' : 'ok'),
    r.short > 0 ? line('Still to cover', r.short, 'short') : null,
    line('Operating fund at month’s end', r.fund));
}

function monthCard(m, row) {
  const add = h('input', { placeholder: 'Add', inputmode: 'decimal', 'aria-label': `Add a donation, ${monthName(m.month)}`, dataset: { k: `${m.month}.add` },
    onkeydown: (e) => { if (e.key === 'Enter') addIn(); } });
  const addIn = () => {
    const n = num(add.value);
    if (!n) return;
    m.received = Math.round((m.received + n) * 100) / 100;
    changed();
    document.querySelector(`[data-k="${CSS.escape(`${m.month}.add`)}"]`)?.focus();
  };
  return h('section', { class: `card month${m.month === monthOf() ? ' now' : ''}`, dataset: { month: m.month } },
    h('div', { class: 'm-head' },
      h('h2', {}, monthName(m.month)),
      h('span', { class: 'm-total' }, money(total(m.costs))),
      h('span', { class: 'grow' }),
      confirmButton('Remove', 'Remove month?', () => { draft.months = draft.months.filter((x) => x !== m); changed(); })),
    h('div', { class: 'm-body' },
      h('div', { class: 'm-col' },
        h('h3', {}, 'Costs'),
        m.costs.map((c, i) => costRow(m, c, i)),
        h('button', { class: 'add', onclick: () => { m.costs.push({ name: '', amount: 0 }); changed(); } }, '+ Cost')),
      h('div', { class: 'm-col' },
        h('h3', {}, 'Donations'),
        h('div', { class: 'cost' },
          h('label', { class: 'money big' }, '$', h('input', { value: String(m.received), inputmode: 'decimal', 'aria-label': `Donations, ${monthName(m.month)}`,
            dataset: { k: `${m.month}.in` }, onchange: (e) => { m.received = num(e.target.value); changed(); } })),
          h('label', { class: 'money' }, '+ $', add),
          h('button', { onclick: addIn }, 'Add')),
        shareOut(row))));
}

/* ---- The page ---- */

function addMonth() {
  const last = draft.months[draft.months.length - 1];
  const month = last ? nextMonth(last.month) : monthOf();
  draft.months.push({ month, costs: copy(last?.costs || []), received: 0 });
  changed();
}

function problem() {
  const c = clean(draft);
  return typeof c === 'string' ? c : '';
}

/* ---- Seasons: each one's charity, from the first month's season to the one after the last ---- */

function seasonList() {
  const first = draft.months[0]?.month || monthOf();
  const last = draft.months[draft.months.length - 1]?.month || monthOf();
  const list = [];
  for (let x = seasonOf(first); list.length < 200; x = nextSeason(x)) {
    list.push(x);
    if (x === nextSeason(seasonOf(last > monthOf() ? last : monthOf()))) break;
  }
  return list.reverse();
}

function seasonsTab(rows) {
  const given = new Map(seasonTotals(rows, draft).map((s) => [s.season, s.given]));
  const set = (season, key, v) => {
    let s = draft.seasons.find((x) => x.season === season);
    if (!s) draft.seasons.push(s = { season, name: '', href: '' });
    s[key] = v;
    changed();
  };
  return h('div', { class: 'months' }, seasonList().map((season) => {
    const c = charityOf(draft, season);
    return h('section', { class: `card season${season === seasonOf(monthOf()) ? ' now' : ''}`, dataset: { season } },
      h('div', { class: 'm-head' }, h('h2', {}, seasonName(season)), h('span', { class: 'grow' }),
        h('span', { class: 'm-total charity' }, money(given.get(season) || 0))),
      h('div', { class: 's-body' },
        h('input', { class: 'grow', value: c.name, placeholder: 'Charity', 'aria-label': `Charity, ${seasonName(season)}`, maxlength: 80,
          dataset: { k: `${season}.name` }, onchange: (e) => set(season, 'name', e.target.value.trim()) }),
        h('input', { class: 'grow', value: c.href, placeholder: 'https://', 'aria-label': `Charity's link, ${seasonName(season)}`, spellcheck: false,
          dataset: { k: `${season}.href` }, onchange: (e) => set(season, 'href', e.target.value.trim()) })));
  }));
}

/* ---- Funds: what each is for, and the operating fund's goals ---- */

function fundsTab(rows) {
  const fund = rows.find((r) => r.month === monthOf())?.fund ?? rows.at(-1)?.fund ?? 0;
  const about = (key, label) => h('label', { class: 'about' }, h('h3', {}, label),
    h('textarea', { value: draft.about[key], placeholder: ABOUT[key], rows: 3, maxlength: 600, dataset: { k: `about.${key}` },
      onchange: (e) => { draft.about[key] = e.target.value.trim(); changed(); } }));
  return h('div', { class: 'months' },
    h('section', { class: 'card' },
      about('fund', 'Operating fund'),
      h('h3', {}, `Goals · the fund holds ${money(fund)}`),
      h('div', { class: 'goal-rows' }, draft.goals.map((g, i) => h('div', { class: `cost${fund >= g.amount ? ' reached' : ''}` },
        h('label', { class: 'money' }, '$', h('input', { value: String(g.amount), inputmode: 'decimal', 'aria-label': `Goal ${i + 1} amount`,
          dataset: { k: `goal${i}.amt` }, onchange: (e) => { g.amount = num(e.target.value); changed(); } })),
        h('input', { class: 'grow', value: g.text, placeholder: 'What the site can do', 'aria-label': `Goal ${i + 1}`, maxlength: 120,
          dataset: { k: `goal${i}.text` }, onchange: (e) => { g.text = e.target.value.trim(); changed(); } }),
        h('button', { class: 'icon', 'aria-label': `Remove goal ${i + 1}`, onclick: () => { draft.goals.splice(i, 1); changed(); } }, '✕')))),
      h('button', { class: 'add', onclick: () => { draft.goals.push({ amount: 0, text: '' }); changed(); } }, '+ Goal')),
    h('section', { class: 'card' }, about('charity', 'Charity fund')));
}

/* ---- The page ---- */

const TABS = [['months', 'Months'], ['seasons', 'Seasons'], ['funds', 'Funds']];
let tab = 'months';

function draw() {
  const k = document.activeElement?.dataset?.k;
  const rows = book(draft, monthOf());
  const byMonth = new Map(rows.map((r) => [r.month, r]));
  const bad = problem();
  const draftNow = !same();
  const last = draft.months[draft.months.length - 1];
  const body = tab === 'seasons' ? seasonsTab(rows) : tab === 'funds' ? fundsTab(rows) : h('div', {},
    h('button', { class: 'add', onclick: addMonth }, last ? `+ ${monthName(nextMonth(last.month))}` : `+ ${monthName(monthOf())}`),
    h('div', { class: 'months' }, [...draft.months].reverse().map((m) => monthCard(m, byMonth.get(m.month)))));
  app.replaceChildren(
    h('div', { class: 'bar' },
      h('h1', { class: 'grow' }, 'Donation Station'),
      h('a', { class: 'button', href: '/donate/?preview', target: '_blank' }, 'Preview'),
      h('button', { class: 'primary', disabled: !!bad || !draftNow, onclick: publish }, 'Publish to site')),
    h('p', { class: `status${bad ? ' bad' : draftNow ? ' draft' : ''}` },
      bad ? `Can't publish yet: ${bad}.` : status || (draftNow ? 'Changes here are only on this device until you Publish to site.' : 'Matches the site.')),
    h('label', { class: 'link-row' }, h('span', {}, 'Donate button opens'),
      h('input', { class: 'grow', value: draft.link, placeholder: 'https://ko-fi.com/…', spellcheck: false, dataset: { k: 'link' },
        onchange: (e) => { draft.link = e.target.value.trim(); changed(); } })),
    h('div', { class: 'tabs', role: 'tablist' }, TABS.map(([id, name]) => h('button', { role: 'tab', 'aria-selected': String(id === tab), dataset: { tab: id },
      onclick: () => { tab = id; draw(); } }, name))),
    body);
  if (k) app.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus();
}

async function publish(e) {
  const btn = e.currentTarget;
  const body = clean(draft);
  if (typeof body === 'string') return;
  btn.disabled = true;
  btn.textContent = 'Publishing…';
  try {
    const r = await fetch('/studio/api/live/donate', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body, null, 1) });
    if (r.status === 401) throw new Error('your sign-in ran out. Reload the page and try again');
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `the site said ${r.status}`);
    draft = copy(body);
    site = copy(body);
    keep();
    status = 'Published.';
  } catch (err) {
    status = `Couldn't publish: ${err.message}`;
  }
  draw();
}

async function start() {
  site = await fetchSite();
  let mine = null;
  try { mine = JSON.parse(localStorage.getItem(DRAFT) || 'null'); } catch { /* none */ }
  draft = { ...copy(EMPTY), ...(mine && Array.isArray(mine.months) ? mine : copy(site)) };
  draft.about = { ...EMPTY.about, ...draft.about };
  for (const k of ['goals', 'seasons']) if (!Array.isArray(draft[k])) draft[k] = [];
  for (const m of draft.months) delete m.charity;
  draft.months.sort((a, b) => a.month.localeCompare(b.month));
  draw();
}

start();
