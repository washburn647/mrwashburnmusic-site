/* Keeps this device's studio records in step with Kyle's private copy on the website
   (see recordsApi in worker/index.js), so every device he signs in on has them. Used by
   lesson pages (lessons/sync.js), cue sheets, Notation Station (notation/sync.js) and Groove Lab
   (groove/book.js). Runs when the page opens, comes back online or into view, and a moment after
   each change.

   - Changed only here: goes up. Changed only there: comes down.
   - Changed in both places: the newer one wins, unless the store can put both devices' changes
     together (merge, below). Where the Worker keeps earlier versions (Notation Station's tunes,
     Groove Lab's grooves), the other is kept as one.
   - Removed here: removed everywhere (unless another device changed it since).
   A record saved before sync existed gets its first version from updated/created,
   so it goes up the first time.
   This device remembers which version of each record it last synced (localStorage). */

import { store, onWrite } from './db.js';
import { h } from './dom.js';

class SignIn extends Error { message = 'Sign in again'; }
class Off extends Error { message = 'Sync isn’t set up here'; }

/** api: the records' address under /studio/api/; book: where this device keeps what it last
    synced; kinds: the IndexedDB stores (db.js, or from's) that sync. A store's merge(mine, theirs,
    since), if it has one, saves and returns the two put together, or nothing if it can't (since:
    the version both started from).
    past: the Worker keeps earlier versions of them (versions, version and keep, below).
    flush(): saves what's still being typed, before anything here is compared or written over.
    onPulled(fn): fn() after records came down from the website. */
export function createSync(API, BOOK, KINDS, { from = { store, onWrite }, past = false, flush = () => {} } = {}) {
  const stores = Object.fromEntries(KINDS.map((k) => [k, from.store(k)]));

  let status = 'off';   // off | syncing | ok | offline | signin | error
  let running = null, again = false, timer = 0, pulled = false;
  const statusFns = [], pulledFns = [];
  const getStatus = () => status;
  function onStatus(fn) { statusFns.push(fn); }
  function onPulled(fn) { pulledFns.push(fn); }
  function set(s) { status = s; for (const fn of statusFns) fn(s); }

  function book() {
    let b = null;
    try { b = JSON.parse(localStorage.getItem(BOOK)); } catch { /* private window */ }
    b = b && typeof b === 'object' ? b : {};
    for (const k of KINDS) b[k] = b[k] || {};
    return b;
  }
  function write(b) { try { localStorage.setItem(BOOK, JSON.stringify(b)); } catch { /* private window */ } }

  async function api(path, opts = {}) {
    let res;
    try {
      res = await fetch(API + path, { cache: 'no-store', redirect: 'manual', ...opts });
    } catch {
      throw Object.assign(new Error('No connection'), { offline: true });
    }
    if (res.type === 'opaqueredirect' || res.status === 401 || res.status === 403) throw new SignIn();
    if (res.status === 503 || (res.status === 404 && path === 'state')) throw new Off();
    return res;
  }

  function soon(ms = 2000) {
    clearTimeout(timer);
    timer = setTimeout(syncNow, ms);
  }

  function syncNow() {
    clearTimeout(timer);
    timer = 0;
    if (running) { again = true; return running; }
    running = run().finally(() => {
      running = null;
      if (again) { again = false; soon(500); }
    });
    return running;
  }

  async function run() {
    if (!navigator.onLine) { set('offline'); return; }
    set('syncing');
    pulled = false;
    try {
      const res = await api('state');
      if (!res.ok) throw new Error(`state ${res.status}`);
      const server = await res.json();
      // Opened before the book is read: a store the browser had cleared clears the book as it's made
      // (notation/sync.js), and with the old book its records would look removed by hand.
      for (const kind of KINDS) await stores[kind].get('');
      const b = book();
      for (const kind of KINDS) {
        try { await syncKind(kind, server[kind] || {}, b); } finally { write(b); }
      }
      set('ok');
    } catch (err) {
      if (err instanceof SignIn) set('signin');
      else if (err instanceof Off) set('off');
      else if (err.offline) set('offline');
      else { console.error(err); set('error'); }
    }
    if (pulled) for (const fn of pulledFns) fn();
  }

  async function syncKind(kind, server, b) {
    const st = stores[kind];
    const seen = b[kind];
    await flush();
    const local = new Map((await st.all()).map((r) => [r.id, r]));
    for (const id of new Set([...local.keys(), ...Object.keys(server), ...Object.keys(seen)])) {
      let L = local.get(id);
      const S = server[id];
      const was = seen[id];
      if (L && !L.u) {
        // Saved before sync existed: give it a version once.
        L.u = L.updated || L.created || Date.now();
        await st.putAsIs(L);
      }
      if (L) {
        if (!S) { await push(kind, L, null, seen); continue; }
        if (S.gone) {
          if (L.u !== was && L.u > S.u) await push(kind, L, S.u, seen);
          else { await st.deleteAsIs(id); delete seen[id]; pulled = true; }
          continue;
        }
        if (S.u === L.u) { seen[id] = S.u; continue; }
        const mine = L.u !== was, theirs = S.u !== was;
        if (mine && theirs && st.merge && await merge(kind, L, seen)) continue;
        if (mine && (!theirs || L.u > S.u)) await push(kind, L, S.u, seen, theirs);
        else {
          if (mine && past) await keep(kind, L);
          await pull(kind, id, seen, L.u);
        }
      } else if (S && !S.gone) {
        if (was != null && S.u === was) await remove(kind, id, S.u, seen);   // removed here
        else await pull(kind, id, seen);
      } else {
        delete seen[id];
      }
    }
  }

  /* over: another device's changes are written over, so they're kept as an earlier version. */
  async function push(kind, rec, base, seen, over = false) {
    const q = `?u=${rec.u}${base ? `&base=${base}` : ''}${over && past ? '&keep=1' : ''}`;
    const res = await api(`${kind}/${encodeURIComponent(rec.id)}${q}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(rec) });
    if (res.ok) seen[rec.id] = rec.u;
    else if (res.status !== 409) throw new Error(`${kind} ${res.status}`);
    // 409: someone saved since; the next sync sorts it out.
    else again = true;
  }

  async function read(kind, id) {
    const res = await api(`${kind}/${encodeURIComponent(id)}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`${kind} ${res.status}`);
    const rec = await res.json();
    return rec?.id === id ? rec : null;
  }

  /* u: the version here that it takes the place of. */
  async function pull(kind, id, seen, u) {
    const rec = await read(kind, id);
    if (!rec) return;
    await flush();
    // Changed here while it came: the next sync sorts it out.
    if ((await stores[kind].get(id))?.u !== u) { again = true; return; }
    pulled = true;
    await stores[kind].putAsIs(rec);
    seen[id] = rec.u;
  }

  /* Both changed: L here and another device's there, put together. Says whether they could be. */
  async function merge(kind, L, seen) {
    const rec = await read(kind, L.id);
    if (rec && past) await keep(kind, L);
    const both = rec && await stores[kind].merge(L, rec, seen[L.id]);
    if (!both) return false;
    pulled = true;
    seen[L.id] = rec.u; // it's in there
    await push(kind, both, rec.u, seen, true);
    return true;
  }

  async function remove(kind, id, base, seen) {
    const res = await api(`${kind}/${encodeURIComponent(id)}?u=${Date.now()}&base=${base}`, { method: 'DELETE' });
    if (res.ok) delete seen[id];
    else if (res.status !== 409) throw new Error(`${kind} ${res.status}`);
    else again = true;
  }

  /* Earlier versions (past): when each was saved, newest first; one of them; and keeping one. */
  async function said(path, opts) {
    const res = await api(path, opts);
    if (!res.ok) throw new Error(`${path} ${res.status}`);
    return res.json();
  }
  const versions = async (kind, id) => (await said(`${kind}/${encodeURIComponent(id)}/past`)).past;
  const version = (kind, id, u) => said(`${kind}/${encodeURIComponent(id)}/${u}`);
  const keep = (kind, rec) => said(`${kind}/${encodeURIComponent(rec.id)}/${rec.u}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(rec) });

  function start() {
    from.onWrite((name) => { if (KINDS.includes(name)) soon(); });
    window.addEventListener('online', () => soon(100));
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') soon(100);
      else if (timer) syncNow(); // a change still waiting goes up before the page is put away
    });
    return syncNow();
  }

  return { getStatus, onStatus, onPulled, soon, syncNow, start, versions, version, keep };
}

const MARKS = { syncing: ['☁', 'Syncing'], ok: ['☁✓', 'Synced'], offline: ['☁✗', 'Offline'], signin: ['☁?', 'Sign in again'], error: ['☁✗', 'Sync failed'] };

/** A small cloud that shows how sync is going. */
export function syncMark(sync) {
  const m = h('span', { class: 'syncmark' });
  const show = (s) => { const [t, title] = MARKS[s] || ['', '']; m.textContent = t; m.title = title; m.hidden = !t; };
  show(sync.getStatus());
  sync.onStatus((s) => { if (m.isConnected) show(s); });
  return m;
}
