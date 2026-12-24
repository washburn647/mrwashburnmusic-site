/* "New!" and "Updated" on a page's tiles, for this device. Kyle's marks come from
   /api/live/fresh.json (stamps.js says what they hold); a tile shows its mark when the mark was
   made after this device's first visit, it isn't over DAYS old, and the tile hasn't been opened
   here since. What this device has opened stays in this browser; nothing is sent. */
import { cleanStamps } from './stamps.js';

const STORE = 'mwm-fresh';
const DAY = 24 * 3600 * 1000;
const now = Date.now();

function read() {
  try {
    const d = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (d && Number.isFinite(d.since)) return { since: d.since, opened: d.opened && typeof d.opened === 'object' ? d.opened : {} };
  } catch { /* none */ }
  return null;
}
function write() { try { localStorage.setItem(STORE, JSON.stringify(me)); } catch { /* private window */ } }

// A device's first visit: everything already here is nothing new to it.
const me = read() || { since: now, opened: {} };
for (const [k, t] of Object.entries(me.opened)) if (!(now - t < 60 * DAY)) delete me.opened[k];
write();

let stamps = {};

/** Loads Kyle's marks; resolves once they're in (or couldn't be had: then there are none). */
export const ready = fetch('/api/live/fresh.json', { cache: 'no-cache' })
  .then((r) => (r.ok ? r.json() : null))
  .then((d) => { stamps = cleanStamps(d, now).stamps; }, () => {});

/** 'new', 'updated' or '' for a tile's key. */
export function markOf(key) {
  const s = stamps[key];
  if (!s || s.at <= me.since || (me.opened[key] || 0) >= s.at) return '';
  return s.kind;
}

/** This device opened the tile: its mark goes. */
export function opened(key) {
  if (!stamps[key]) return;
  me.opened[key] = Math.max(Date.now(), stamps[key].at);
  write();
}

/** The mark itself (null for none). */
export function badge(kind) {
  if (!kind) return null;
  const b = document.createElement('span');
  b.className = `fresh-mark ${kind}`;
  b.textContent = kind === 'new' ? 'New!' : 'Updated';
  return b;
}

/** Puts key's mark on node, if it has one (or takes off one it no longer has). */
export function mark(node, key) {
  node.querySelector(':scope > .fresh-mark')?.remove();
  const b = badge(markOf(key));
  if (b) node.append(b);
  return node;
}

/** mark, and the mark goes once node is clicked. */
export function tag(node, key) {
  node.addEventListener('click', () => { opened(key); node.querySelector(':scope > .fresh-mark')?.remove(); });
  return mark(node, key);
}
