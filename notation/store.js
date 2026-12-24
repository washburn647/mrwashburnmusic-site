/* Tunes kept on this device (IndexedDB): { id, tune (tune.js), created, updated, u }. u is a tune's
   version, the time it changed: here, or on the device it came from by sync (the studio's,
   studio/notation/sync.js; nothing here sends anything). */

/** The tunes kept under a name: Kyle's own, below, are in the studio, and a visitor's (page.js) are
    apart from them, so the public page never shows his on his own devices. */
export function store(name) {
  let opened = null, last = 0;
  const madeFns = [], writeFns = [];
  const db = () => (opened ||= new Promise((ok, no) => {
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('tunes', { keyPath: 'id' }); for (const fn of madeFns) fn(); };
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); opened = null; }; ok(r.result); };
    r.onerror = () => { opened = null; no(r.error); };
  }));
  const run = async (mode, fn) => {
    const d = await db();
    return new Promise((ok, no) => {
      const t = d.transaction('tunes', mode), r = fn(t.objectStore('tunes'));
      t.oncomplete = () => ok(r.result);
      t.onerror = t.onabort = () => no(t.error);
    });
  };
  const wrote = () => { for (const fn of writeFns) fn('tunes'); };
  // One saved before there was sync has only when it was saved.
  const whole = (rec) => { if (rec) rec.u ||= rec.updated; return rec; };
  return {
    /** fn() when this device's store has just been made, with nothing in it. */
    onMade: (fn) => { madeFns.push(fn); },
    /** fn('tunes') after each save or delete made here (not by sync). */
    onWrite: (fn) => { writeFns.push(fn); },
    all: async () => (await run('readonly', (s) => s.getAll())).map(whole),
    get: async (id) => whole(await run('readonly', (s) => s.get(id))),
    /** Saves a tune and gives rec its new version. Resolves with what was here before it. */
    async put(rec) {
      rec.updated = rec.u = last = Math.max(Date.now(), last + 1);
      const was = await run('readwrite', (s) => { const r = s.get(rec.id); s.put(rec); return r; });
      wrote();
      return whole(was);
    },
    remove: (id) => run('readwrite', (s) => s.delete(id)).then(wrote),
    // For sync: without a new version, or telling anyone.
    putAsIs: (rec) => run('readwrite', (s) => s.put(rec)),
    deleteAsIs: (id) => run('readwrite', (s) => s.delete(id)),
  };
}

export const { onMade, onWrite, all, get, put, remove, putAsIs, deleteAsIs } = store('mwm-notation');
