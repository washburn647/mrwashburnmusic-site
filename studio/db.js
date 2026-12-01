/* On-device storage for the studio tools (IndexedDB 'mwm-studio').
   Lesson pages and cue sheets also sync through Kyle's private copy on the website (sync.js);
   every save stamps the record with u, the time it changed. */

const DB_NAME = 'mwm-studio';
const VERSION = 3;
let dbPromise = null;

function db() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, VERSION);
      req.onupgradeneeded = () => {
        const d = req.result;
        // cues: { id, title, notes, created, updated, scenes: [{ id, name, branches: [{ id, slate, what, notes }] }] }
        //   (older sheets have rows: [{ id, dur, say, screen, notes }]; studio/cues/cues.js upgrades them)
        if (!d.objectStoreNames.contains('cues')) d.createObjectStore('cues', { keyPath: 'id' });
        // students: { id, name, instrument, day, time, created, updated, goals: [{ id, text, status }],
        //   lessons: [{ id, date, note, private, stars, sticker, minutes,
        //     items: [{ id, title, detail, link, tempo, piece, setup, deck }] }] }
        if (!d.objectStoreNames.contains('students')) d.createObjectStore('students', { keyPath: 'id' });
        // pieces: { id, name, title, xml (slimmed MusicXML), parts, measures, created }
        if (!d.objectStoreNames.contains('pieces')) d.createObjectStore('pieces', { keyPath: 'id' });
        // library: { id, created, item: { title, detail, link, tempo, piece, setup, deck } }
        if (!d.objectStoreNames.contains('library')) d.createObjectStore('library', { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function tx(name, mode, fn) {
  return db().then((d) => new Promise((resolve, reject) => {
    const t = d.transaction(name, mode);
    const req = fn(t.objectStore(name));
    t.oncomplete = () => resolve(req && req.result);
    t.onerror = () => reject(t.error);
  }));
}

const writeFns = [];
/** fn(store name) after each save or delete made here (not by sync). */
export function onWrite(fn) { writeFns.push(fn); }
const wrote = (name) => (r) => { for (const fn of writeFns) fn(name); return r; };
let lastU = 0;
const stamp = () => (lastU = Math.max(Date.now(), lastU + 1));

export function store(name) {
  return {
    all: () => tx(name, 'readonly', (s) => s.getAll()),
    get: (id) => tx(name, 'readonly', (s) => s.get(id)),
    put: (rec) => { rec.u = stamp(); return tx(name, 'readwrite', (s) => s.put(rec)).then(wrote(name)); },
    delete: (id) => tx(name, 'readwrite', (s) => s.delete(id)).then(wrote(name)),
    // For sync: save or remove without stamping or telling anyone.
    putAsIs: (rec) => tx(name, 'readwrite', (s) => s.put(rec)),
    deleteAsIs: (id) => tx(name, 'readwrite', (s) => s.delete(id)),
  };
}

export const newId = () => crypto.randomUUID();

export function downloadJSON(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
