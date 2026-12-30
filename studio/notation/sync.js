/* Kyle's tunes sync through /studio/api/notation/ (see ../sync.js), which also keeps earlier
   versions of each (recordsApi in worker/index.js). The studio's other tools use it too, to have
   the latest ones to pick from (from.js). */
import { createSync } from '../sync.js';
import * as tunes from '/notation/store.js';

const BOOK = 'notation.sync';
// If the browser cleared the tunes here but not the note of what was synced, they would look
// removed by hand, and go everywhere.
tunes.onMade(() => { try { localStorage.removeItem(BOOK); } catch { /* private window */ } });

/** The songs and old time tunes Kyle doesn't want suggested (suggest.js): { id, song } or { id, oldtime, title }. */
export const passed = tunes.store('mwm-notation-passed');
// The same for these, whose store is made later than the tunes' was: theirs only.
passed.onMade(() => { try { const b = JSON.parse(localStorage.getItem(BOOK)); if (b?.passed) localStorage.setItem(BOOK, JSON.stringify({ ...b, passed: {} })); } catch { /* private window */ } });

/* Two devices changed one, and only one of them changed the tune itself: that tune, kept where the other put it.
   Otherwise the newer wins (../sync.js). */
async function merge(mine, theirs, since) {
  const [here, there] = [mine, theirs].map((r) => r.updated > since);
  if (here === there || (await tunes.get(mine.id))?.u !== mine.u) return null;
  const [music, kept] = here ? [mine, theirs] : [theirs, mine];
  const both = { ...kept, tune: music.tune, updated: music.updated, u: Math.max(Date.now(), mine.u + 1, theirs.u + 1) };
  await tunes.putAsIs(both);
  return both;
}

let save = () => {};
/** fn saves the tune being written, before sync compares it or writes over it. */
export const beforeSync = (fn) => { save = fn; };
export const sync = createSync('/studio/api/notation/', BOOK, ['tunes', 'passed'], { from: { store: (kind) => (kind === 'tunes' ? { ...tunes, merge } : passed), onWrite: (fn) => { tunes.onWrite(fn); passed.onWrite(() => fn('passed')); } }, past: true, flush: () => save() });
