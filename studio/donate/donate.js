/* Donation Station (/studio/donate/): each month's costs, its charity, and what came in, and the
   link the Donate button opens. The data holds no donor's name, only each month's total.
   Changes stay on this device as a draft (/donate/?preview shows it) until "Publish to site"
   puts them on /api/live/donate.json (see worker/index.js). The share-out each month shows is
   donate/ledger.js's, the same as the page's. */

import { h, confirmButton } from '../dom.js';
import { clean, book, monthOf, monthName, nextMonth, money, total, heldForNext, SPLIT } from '/donate/ledger.js';

const DRAFT = 'studio-donate-draft';   // /donate/?preview reads this too
const app = document.getElementById('app');
let site = { link: '', months: [] };
let draft = null;
let status = '';

const same = () => JSON.stringify(draft) === JSON.stringify(site);
const copy = (o) => JSON.parse(JSON.stringify(o));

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
  return { link: '', months: [] };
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
    line('Covered', r.covered, r.short > 0 ? 'short' : 'ok'),
    r.short > 0 ? line('Still to cover', r.short, 'short') : null,
    line(`Set aside for ${monthName(nextMonth(r.month), { month: 'long' })}`, heldForNext(r)),
    line(`Operating fund (${SPLIT.fund}%)`, r.toFund, 'fund'),
    line(`Charity (${SPLIT.charity}%)`, r.toCharity, 'charity'),
    line(`Boat Fund (${SPLIT.boat}%)`, r.toBoat, 'boat'),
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
        h('button', { class: 'add', onclick: () => { m.costs.push({ name: '', amount: 0 }); changed(); } }, '+ Cost'),
        h('h3', {}, 'Charity'),
        h('input', { class: 'wide', value: m.charity.name, placeholder: 'Name', 'aria-label': `Charity, ${monthName(m.month)}`, maxlength: 80,
          dataset: { k: `${m.month}.ch.name` }, onchange: (e) => { m.charity.name = e.target.value.trim(); changed(); } }),
        h('input', { class: 'wide', value: m.charity.href, placeholder: 'https://', 'aria-label': `Charity's link, ${monthName(m.month)}`, spellcheck: false,
          dataset: { k: `${m.month}.ch.href` }, onchange: (e) => { m.charity.href = e.target.value.trim(); changed(); } })),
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
  draft.months.push({ month, costs: copy(last?.costs || []), charity: last ? copy(last.charity) : { name: '', href: '' }, received: 0 });
  changed();
}

function problem() {
  const c = clean(draft);
  return typeof c === 'string' ? c : '';
}

function draw() {
  const k = document.activeElement?.dataset?.k;
  const rows = new Map(book(draft, monthOf()).map((r) => [r.month, r]));
  const bad = problem();
  const draftNow = !same();
  const last = draft.months[draft.months.length - 1];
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
    h('button', { class: 'add', onclick: addMonth }, last ? `+ ${monthName(nextMonth(last.month))}` : `+ ${monthName(monthOf())}`),
    h('div', { class: 'months' }, [...draft.months].reverse().map((m) => monthCard(m, rows.get(m.month)))));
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
  draft = mine && Array.isArray(mine.months) ? mine : copy(site);
  draft.months.sort((a, b) => a.month.localeCompare(b.month));
  draw();
}

start();
