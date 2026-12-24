/* Kyle's tunes sync through /studio/api/notation/ (see ../sync.js), which also keeps earlier
   versions of each (recordsApi in worker/index.js). The studio's other tools use it too, to have
   the latest ones to pick from (from.js). */
import { createSync } from '../sync.js';
import * as tunes from '/notation/store.js';

const BOOK = 'notation.sync';
// If the browser cleared the tunes here but not the note of what was synced, they would look
// removed by hand, and go everywhere.
tunes.onMade(() => { try { localStorage.removeItem(BOOK); } catch { /* private window */ } });

let save = () => {};
/** fn saves the tune being written, before sync compares it or writes over it. */
export const beforeSync = (fn) => { save = fn; };
export const sync = createSync('/studio/api/notation/', BOOK, ['tunes'], { from: { store: () => tunes, onWrite: tunes.onWrite }, past: true, flush: () => save() });
