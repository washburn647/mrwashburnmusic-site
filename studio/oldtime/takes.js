/* What Kyle records along with a tune (record.js), kept on this device (IndexedDB 'mwm-takes'):
   takes (cut.js has what one is), and for each tune its desk: { tune (its id), inst, tempo,
   count (beats of count-in), hear ({ chords, tune, click, <instrument>: level 0 to 1 }), picks
   ({ inst: cut.js's picks }) }. Nothing here is sent anywhere; Use these takes sends what the
   picks make (record.js). */

let opened = null;
const db = () => (opened ||= new Promise((ok, no) => {
  const r = indexedDB.open('mwm-takes', 1);
  r.onupgradeneeded = () => {
    const takes = r.result.createObjectStore('takes', { keyPath: 'id' });
    takes.createIndex('tune', 'tune');
    r.result.createObjectStore('desks', { keyPath: 'tune' });
  };
  r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); opened = null; }; ok(r.result); };
  r.onerror = () => { opened = null; no(r.error); };
}));
async function run(name, mode, fn) {
  const d = await db();
  return new Promise((ok, no) => {
    const t = d.transaction(name, mode), r = fn(t.objectStore(name));
    t.oncomplete = () => ok(r?.result);
    t.onerror = t.onabort = () => no(t.error);
  });
}

/** A tune's takes, first recorded first, each with its pcm as an Int16Array. */
export async function takesOf(tune) {
  const all = await run('takes', 'readonly', (s) => s.index('tune').getAll(tune));
  return all.map((t) => ({ ...t, pcm: new Int16Array(t.pcm) })).sort((a, b) => a.created - b.created);
}
export const keepTake = (take) => run('takes', 'readwrite', (s) => s.put({ ...take, pcm: take.pcm.buffer.slice(take.pcm.byteOffset, take.pcm.byteOffset + take.pcm.byteLength) }));
export const dropTake = (id) => run('takes', 'readwrite', (s) => s.delete(id));

export const deskOf = async (tune) => (await run('desks', 'readonly', (s) => s.get(tune))) || null;
export const keepDesk = (desk) => run('desks', 'readwrite', (s) => s.put(JSON.parse(JSON.stringify(desk))));

/** A tune's takes and desk, under its new id (a tune not on the site yet takes its id from its title). */
export async function moveTakes(from, to) {
  for (const t of await takesOf(from)) await keepTake({ ...t, tune: to });
  const desk = await deskOf(from);
  if (desk) { await keepDesk({ ...desk, tune: to }); await run('desks', 'readwrite', (s) => s.delete(from)); }
}
