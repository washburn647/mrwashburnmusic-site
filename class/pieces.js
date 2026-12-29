/* The tunes in Notation Station that Kyle has put with a planner song (studio/notation/folders.js), as links
   beside the song in the planner and Lists. They're on this device, and come from his others by the
   studio's sync, behind the same sign-in: where that can't be reached there are no links. The store is
   only ever opened with its sync, which has to know when it's a new one (studio/notation/sync.js). */

import { el } from './ui.js';
import { normName } from './plans.js';

const key = (category, name) => normName(category) + '\n' + normName(name);
let by = new Map();                        // key -> [{ id, tune, song }]
let store = null, begun = null;

async function load() {
  by = new Map();
  for (const r of await store.all()) {
    if (!r.song) continue;
    const k = key(r.song.category, r.song.name);
    by.set(k, [...(by.get(k) || []), r]);
  }
  for (const s of document.querySelectorAll('.pieces')) fill(s);
}

const begin = () => (begun ||= (async () => {
  const { sync } = await import('/studio/notation/sync.js');
  store = await import('/notation/store.js');
  await load();
  sync.onPulled(load);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') load(); });
  sync.start();
})().catch(() => { /* not signed in, or offline */ }));

const fill = (s) => s.replaceChildren(...(by.get(s.dataset.song) || []).map((r) => el('a', {
  href: '/studio/notation/#' + r.id, target: '_blank', rel: 'noopener', draggable: 'false',
  title: r.tune.title || 'Untitled', 'aria-label': (r.tune.title || 'Untitled') + ', in Notation Station' }, '🎼')));

/** Links to a song's tunes, put in as they're found. */
export function pieces(category, name) {
  const s = el('span', { class: 'pieces', 'data-song': key(category, name) });
  fill(s);
  begin();
  return s;
}

/** A song has another name now: its tunes stay with it. */
export async function renamed(category, was, now) {
  await begin();
  for (const r of by.get(key(category, was)) || []) await store.file(r.id, { song: { category, name: now } });
  if (store) await load();
}
