/* Tunes kept on this device (IndexedDB): { id, tune (tune.js), created, updated, u, folder, song }. u is
   its version, the time any of it changed: here, or on the device it came from by sync (the studio's,
   studio/notation/sync.js; nothing here sends anything). updated is when the tune itself last did.
   folder and song ({ category, name }, one of the planner's) are where Kyle keeps it (studio/notation/folders.js). */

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
  const version = () => (last = Math.max(Date.now(), last + 1));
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
      rec.updated = rec.u = version();
      const was = await run('readwrite', (s) => { const r = s.get(rec.id); s.put(rec); return r; });
      wrote();
      return whole(was);
    },
    /** Changes where a tune's kept (has: { folder, song }) and not the tune, whatever's been saved of it since.
        Resolves with its record, or nothing if it's gone. */
    async file(id, has) {
      let rec;
      await run('readwrite', (s) => {
        const r = s.get(id);
        r.onsuccess = () => { rec = whole(r.result); if (rec) s.put(Object.assign(rec, has, { u: Math.max(version(), rec.u + 1) })); };
        return r;
      });
      if (rec) wrote();
      return rec;
    },
    remove: (id) => run('readwrite', (s) => s.delete(id)).then(wrote),
    // For sync: without a new version, or telling anyone.
    putAsIs: (rec) => run('readwrite', (s) => s.put(rec)),
    deleteAsIs: (id) => run('readwrite', (s) => s.delete(id)),
  };
}

export const { onMade, onWrite, all, get, put, file, remove, putAsIs, deleteAsIs } = store('mwm-notation');
