/* Feedback inbox (/studio/feedback/): what visitors send with the button in a corner of the
   site's pages (/assets/feedback.js), grouped by site part (sections.js). Read through
   /studio/api/feedback/ (feedbackStudio in worker/index.js).
   - Opening a part (or All) marks what it shows as read; this visit still shows it as new.
   - Block deletes the sender's messages and blocks them for good. Senders are known only by a
     hash the Worker keeps, never shown here. Sending too many at once (more than a class would)
     pauses a sender for an hour by itself. Unblock all lets everyone send again. */

import { h, confirmButton } from '../dom.js';
import { FEEDBACK_PARTS, partName } from '../sections.js';

const app = document.getElementById('app');
let items = null;
let blocked = 0;
let problem = '';
let part = decodeURIComponent(location.hash.slice(1)) || 'all';
const fresh = new Set();

async function api(path, init) {
  const r = await fetch('/studio/api/feedback/' + path, init);
  let j = {};
  try { j = await r.json(); } catch (e) {}
  if (!r.ok) throw new Error(r.status === 401 ? 'Sign in again.' : j.error || `Error ${r.status}`);
  return j;
}

async function refresh() {
  try {
    const j = await api('all');
    items = j.items;
    blocked = j.blocked;
    for (const f of items) if (!f.read) fresh.add(f.id);
    problem = '';
  } catch (e) {
    problem = e.message;
  }
  render();
  markShown();
}

const shown = () => (items || []).filter((f) => part === 'all' || f.part === part);

async function markShown() {
  const ids = shown().filter((f) => !f.read).map((f) => f.id);
  if (!ids.length) return;
  try {
    await api('read', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids }) });
    for (const f of items) if (ids.includes(f.id)) f.read = true;
    render();
  } catch (e) {}
}

function pick(p) {
  part = p;
  history.replaceState(null, '', p === 'all' ? location.pathname : '#' + p);
  render();
  markShown();
}

async function act(path, init, after) {
  try {
    const j = await api(path, init);
    after(j);
  } catch (e) {
    problem = e.message;
  }
  render();
}

const when = (t) => new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const unread = (p) => (items || []).filter((f) => !f.read && (p === 'all' || f.part === p)).length;
const count = (n) => (n ? h('span', { class: 'fb-count' }, String(n)) : null);

function render() {
  const parts = FEEDBACK_PARTS.filter((p) => p === part || (items || []).some((f) => f.part === p));
  const list = shown();
  app.replaceChildren(
    h('div', { class: 'bar' }, h('h1', {}, 'Feedback inbox'), h('span', { class: 'grow' }),
      blocked ? h('span', { class: 'fb-blocked' }, `Blocked: ${blocked}`,
        confirmButton('Unblock all', 'Sure?', () => act('blocked', { method: 'DELETE' }, () => { blocked = 0; }))) : null),
    problem ? h('p', { class: 'fb-problem' }, problem) : '',
    h('div', { class: 'fb-parts' },
      ['all', ...parts].map((p) => h('button', { 'aria-pressed': String(p === part), onclick: () => pick(p) },
        p === 'all' ? 'All' : partName(p), count(unread(p))))),
    list.length ? h('ul', { class: 'fb-list' }, list.map((f) => h('li', { class: fresh.has(f.id) ? 'new' : '' },
      h('div', { class: 'fb-head' },
        h('strong', {}, f.name || 'No name'),
        fresh.has(f.id) ? h('span', { class: 'fb-new' }, 'New') : null,
        h('span', { class: 'grow' }),
        h('a', { href: f.path, target: '_blank', rel: 'noopener' }, f.path),
        h('small', {}, when(f.at))),
      h('p', { class: 'fb-msg' }, f.message),
      h('div', { class: 'fb-tools' },
        confirmButton('Block sender', 'Sure? Deletes all of theirs', () => act('block/' + f.id, { method: 'POST' }, () => refresh())),
        confirmButton('Delete', 'Sure?', () => act('item/' + f.id, { method: 'DELETE' }, () => { items = items.filter((x) => x !== f); }))))))
      : h('p', { class: 'fb-none' }, items ? 'Nothing yet.' : 'Loading…'));
}

render();
refresh();
