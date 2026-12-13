/* The Donation Station (/donate/): this month's costs and how much of them is covered, the way
   donations are shared out (ledger.js), the funds, and past months. Nothing here is sent anywhere;
   the Donate button opens Kyle's donation page. ?preview shows the studio's unpublished draft,
   kept in this browser. */
import { load, clean, book, monthOf, monthName, money, heldForNext } from './ledger.js';

const $ = (id) => document.getElementById(id);

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

function meter(node, have, need, label) {
  const part = need > 0 ? Math.min(1, have / need) : 1;
  node.querySelector('i').style.width = `${Math.round(part * 1000) / 10}%`;
  node.classList.toggle('full', part >= 1);
  node.setAttribute('aria-label', label);
}

async function data() {
  if (new URLSearchParams(location.search).has('preview')) {
    try {
      const d = clean(JSON.parse(localStorage.getItem('studio-donate-draft') || 'null'));
      if (typeof d !== 'string') return d;
    } catch { /* none */ }
  }
  return load();
}

const d = await data();
const rows = book(d, monthOf());
const now = rows.find((r) => r.month === monthOf()) || rows[rows.length - 1];

if (now) {
  $('now-month').textContent = monthName(now.month);
  $('now-covered').textContent = money(now.covered);
  $('now-need').textContent = money(now.need);
  meter($('now-meter'), now.covered, now.need, `${money(now.covered)} of ${money(now.need)} covered`);
  $('costs').replaceChildren(...now.costs.map((c) => {
    const li = el('li');
    li.append(el('span', '', c.name), el('span', 'amt', money(c.amount)));
    return li;
  }));

  meter($('flow-now'), now.covered, now.need, `${money(now.covered)} of ${money(now.need)}`);
  $('flow-now-fig').textContent = `${money(now.covered)} of ${money(now.need)}`;
  const held = heldForNext(now);
  meter($('flow-next'), held, now.nextNeed, `${money(held)} of ${money(now.nextNeed)}`);
  $('flow-next-fig').textContent = `${money(held)} of ${money(now.nextNeed)}`;

  $('fund-amt').textContent = money(now.fund);
  const ch = now.charity;
  const who = $('charity-who');
  if (ch.name && ch.href) {
    const a = el('a', '', ch.name);
    a.href = ch.href;
    a.rel = 'noopener';
    who.replaceChildren(a);
  } else who.textContent = ch.name || 'To be announced';
  $('charity-amt').textContent = money(now.toCharity);
  $('boat-amt').textContent = money(now.toBoat);
} else {
  document.querySelector('.now').hidden = true;
}

if (d.link) {
  $('give-btn').href = d.link;
  $('give').hidden = false;
}

const past = rows.filter((r) => now && r.month < now.month).reverse();
if (past.length) {
  $('past').hidden = false;
  const given = past.reduce((s, r) => s + r.toCharity, 0);
  $('given').textContent = given > 0 ? `${money(given)} given to charities so far` : '';
  $('past-rows').replaceChildren(...past.map((r) => {
    const tr = el('tr');
    const to = r.toCharity > 0 ? `${money(r.toCharity)}${r.charity.name ? ` · ${r.charity.name}` : ''}` : '—';
    tr.append(el('td', '', monthName(r.month, { month: 'short', year: 'numeric' })), el('td', 'amt', money(r.need)),
      el('td', `amt${r.short > 0 ? ' short' : ''}`, money(r.covered)), el('td', '', to));
    return tr;
  }));
}
