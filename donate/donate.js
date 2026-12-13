/* The Donation Station (/donate/): this month's costs and how much of them is covered, the way
   donations are shared out (ledger.js), the funds (with what the operating fund lets the site do
   as it builds up), and what's been given so far. Nothing here is sent anywhere; the Donate
   button opens Kyle's donation page. ?preview shows the studio's unpublished draft, kept in this
   browser. */
import { load, clean, book, monthOf, monthName, money, aboutOf, charityOf, seasonName, seasonTotals } from './ledger.js';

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
const seasons = seasonTotals(rows, d);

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

  meter($('flow-cover'), now.held, now.both, `${money(now.held)} of ${money(now.both)}`);
  $('flow-cover-fig').textContent = `${money(now.held)} of ${money(now.both)}`;

  // The operating fund, and what it lets the site do as it builds up.
  $('fund-amt').textContent = money(now.fund);
  $('fund-about').textContent = aboutOf(d, 'fund');
  $('goals').replaceChildren(...d.goals.map((g) => {
    const li = el('li', now.fund >= g.amount ? 'reached' : '');
    li.append(el('span', 'goal-amt', money(g.amount)), el('span', 'goal-text', g.text));
    return li;
  }));

  const ch = charityOf(d, now.season);
  $('charity-season').textContent = seasonName(now.season);
  const who = $('charity-who');
  if (ch.name && ch.href) {
    const a = el('a', '', ch.name);
    a.href = ch.href;
    a.rel = 'noopener';
    who.replaceChildren(a);
  } else who.textContent = ch.name || 'To be announced';
  $('charity-amt').textContent = money(seasons.at(-1)?.given || 0);
  $('charity-about').textContent = aboutOf(d, 'charity');
  $('boat-amt').textContent = money(now.toBoat);
} else {
  document.querySelector('.now').hidden = true;
}

if (d.link) {
  $('give-btn').href = d.link;
  $('give').hidden = false;
}

// What's been given: each past season's charity, and the months before this one.
const pastSeasons = seasons.filter((s) => now && s.season !== now.season && s.given > 0).reverse();
const past = rows.filter((r) => now && r.month < now.month).reverse();
if (past.length) {
  $('past').hidden = false;
  $('given').replaceChildren(...pastSeasons.map((s) => el('li', '', `${money(s.given)} to ${s.name || 'charity'} · ${seasonName(s.season)}`)));
  $('past-rows').replaceChildren(...past.map((r) => {
    const tr = el('tr');
    tr.append(el('td', '', monthName(r.month, { month: 'short', year: 'numeric' })), el('td', 'amt', money(r.need)),
      el('td', `amt${r.short > 0 ? ' short' : ''}`, money(r.covered)));
    return tr;
  }));
}
