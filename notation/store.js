/* The tunes on this device (IndexedDB 'mwm-notation'): { id, tune (tune.js), created, updated }. */
let opened = null;
const db = () => (opened ||= new Promise((ok, no) => {
  const r = indexedDB.open('mwm-notation', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('tunes', { keyPath: 'id' });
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
export const all = () => run('readonly', (s) => s.getAll());
export const get = (id) => run('readonly', (s) => s.get(id));
export const put = (rec) => run('readwrite', (s) => s.put({ ...rec, updated: Date.now() }));
export const remove = (id) => run('readwrite', (s) => s.delete(id));
