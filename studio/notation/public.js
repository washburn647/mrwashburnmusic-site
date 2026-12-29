/* The tunes on the public page (/notation/) in this browser, for Kyle to have a copy of here. That page keeps them
   apart from his (notation/store.js) and in this browser only. Theirs stay as they are. What's been brought over is
   remembered, so one's offered again only if it's changed there since, and then comes as another tune: nothing here is written over. */
import { recall, remember } from '/notation/parts.js';
import { store, put } from '/notation/store.js';

const BROUGHT = 'studio-notation-brought';      // { id there: its version when it was }
const brought = () => { try { return JSON.parse(recall(BROUGHT)) || {}; } catch { return {}; } };
const there = store('mwm-tunes');

/** Those not brought over yet, oldest first. An activity someone has written in isn't a tune of his. */
export async function waiting() {
  const had = brought();
  return (await there.all().catch(() => [])).filter((r) => !r.task && !(had[r.id] >= r.updated)).sort((a, b) => a.updated - b.updated);
}
export async function bring(r) {
  await put({ id: crypto.randomUUID(), tune: r.tune, created: r.created });
  remember(BROUGHT, JSON.stringify({ ...brought(), [r.id]: r.updated }));
}
