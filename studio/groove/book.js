/* Groove Lab's grooves and settings, kept on this device (localStorage): each change is an undo
   step, and the grooves stay in step with Kyle's other devices through his private copy on the
   website (../sync.js, recordsApi in worker/index.js). A groove syncs as one record and their
   order as another. When two devices have changed the same groove, both devices' changes stay
   (join), and the Worker keeps it as each one had it. The settings (the groove open, tempo,
   zoom...) stay on the device. */

import { checkGrooves } from '/musician-maker/sound.js';
import { createSync } from '../sync.js';

const KEY = 'mwm-groove-lab-1';
const SYNCED = 'grooves.sync'; // what this device last synced (../sync.js)
const API = '/studio/api/grooves/';
const ORDER = '.order'; // the record that holds the grooves' order
const OLD = 1; // the stamp of a groove as published: any device's change is newer
const STEPS = 200; // undo steps kept

export let grooves = [];
export const settings = { view: 'edit', groove: 'basic', meter: '2/4', layer: 'pulse', variant: -1, roll: false, bpm: 108, hear: 'band',
  len: 1, vel: 'normal', tool: 'draw', keyLock: false, ghosts: true, zoomX: 1, zoomY: 1, midi: false };

let kept = new Map(); // the grooves as last saved, in order: id → JSON
let stamps = null; // when each groove (and ORDER) last changed: id → u. None: this device never synced
let bases = {}; // the grooves changed since they last synced, as they were then: id → { u, json }
let past = [];
let future = [];
let changedElsewhere = () => {};
let wrote = () => {}; // tells sync there's something new, once it's running

const pack = (list = grooves) => new Map(list.map((G) => [G.id, JSON.stringify(G)]));

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify({ grooves, settings, stamps, bases })); } catch { /* not kept */ }
}

/* Opens what this device has or, the first time here, what game() gives: the game's grooves. If it
   can't get them it throws, and nothing is kept. elsewhere(): called after another device, or
   Groove Lab in another tab, changed them. */
export async function open(elsewhere, game) {
  let was = null;
  try { was = JSON.parse(localStorage.getItem(KEY)); } catch { /* none */ }
  grooves = checkGrooves(was?.grooves);
  if (grooves.length) {
    Object.assign(settings, was.settings);
    stamps = was.stamps || null;
    bases = was.bases || {};
  } else {
    const list = await game();
    // Groove Lab in another tab can have kept some by now (storage, below).
    if (!grooves.length) grooves = structuredClone(list);
  }
  kept = pack();
  changedElsewhere = elsewhere;
}

window.addEventListener('storage', (e) => {
  if (e.key !== KEY || !e.newValue) return;
  const was = JSON.parse(e.newValue);
  const list = checkGrooves(was.grooves);
  if (!list.length) return; // that tab is still taking in another device's
  stamps = was.stamps || null;
  bases = was.bases || {};
  const now = pack(list);
  const { ids, moved } = changes(now);
  // Only its settings: the grooves here stay the ones the page holds.
  if (!ids.length && !moved) return;
  grooves = list;
  kept = now;
  past = [];
  future = [];
  changedElsewhere();
});

/* ---------- changes and undo ---------- */

const place = () => { const { view, groove, meter, layer, variant } = settings; return { view, groove, meter, layer, variant }; };
let shown = null; // the place the page shows: where a change was made
export function showing() { shown = place(); }

/* What's different from the last save: the grooves' ids, and whether their order is. */
function changes(now) {
  const ids = [...new Set([...kept.keys(), ...now.keys()])].filter((id) => kept.get(id) !== now.get(id));
  return { ids, moved: [...kept.keys()].join() !== [...now.keys()].join() };
}
const part = (all, ids) => ({ order: [...all.keys()], list: ids.map((id) => [id, all.get(id) ?? null]) });

/* Saves the grooves after a change, as one undo step. */
export function commit() {
  const now = pack();
  const { ids, moved } = changes(now);
  if (!ids.length && !moved) return;
  past.push({ was: part(kept, ids), is: part(now, ids), from: shown, to: place() });
  if (past.length > STEPS) past.shift();
  future = [];
  keep(now, ids, moved);
}

function keep(now, ids, moved) {
  if (stamps) {
    const u = Math.max(Date.now(), ...Object.values(stamps).map((x) => x + 1));
    const synced = lastSynced();
    for (const id of ids) {
      if (kept.has(id) && stamps[id] === synced[id]) bases[id] = { u: stamps[id], json: kept.get(id) };
      if (now.has(id)) stamps[id] = u; else delete stamps[id];
    }
    if (moved) stamps[ORDER] = u;
  }
  kept = now;
  save();
  wrote();
}

export const canUndo = () => past.length > 0;
export const canRedo = () => future.length > 0;

/* Back one step (or on again), and to the place on the page where that change was made. */
export function undo(redo = false) {
  const step = (redo ? future : past).pop();
  if (!step) return;
  (redo ? past : future).push(step);
  const then = redo ? step.is : step.was;
  for (const [id, json] of then.list) put(id, json);
  arrange(then.order);
  Object.assign(settings, redo ? step.to : step.from);
  const now = pack();
  const { ids, moved } = changes(now);
  keep(now, ids, moved);
}

/* Puts a groove (JSON) in the list in place of the one with its id; null takes that one out. */
function put(id, json) {
  const i = grooves.findIndex((G) => G.id === id);
  if (json == null) { if (i >= 0) grooves.splice(i, 1); }
  else if (i >= 0) grooves[i] = JSON.parse(json);
  else grooves.push(JSON.parse(json));
}

/* Puts the grooves in an order of ids; any it doesn't have go last. */
function arrange(order) {
  const at = (G) => { const i = order.indexOf(G.id); return i < 0 ? order.length : i; };
  grooves.sort((a, b) => at(a) - at(b));
}

/* ---------- Kyle's other devices ---------- */

let order = null; // the order that came down in this sync
const lastSynced = () => { try { return JSON.parse(localStorage.getItem(SYNCED))?.grooves || {}; } catch { return {}; } };

const sameOrder = () => { kept = new Map(grooves.map((G) => [G.id, kept.get(G.id)])); };

/* A groove another device changed (json, u) or removed (null) takes this device's place. Its undo
   steps go: they would undo the other device's change. If the page shows it, the page is built
   again now: what he does next is to this one. base: what of it is on the site, if there's more here. */
function take(id, json, u, base) {
  put(id, json);
  if (json) { kept.set(id, json); stamps[id] = u; } else { kept.delete(id); delete stamps[id]; }
  if (base) bases[id] = base; else delete bases[id];
  sameOrder();
  const other = (step) => !step.was.list.some(([x]) => x === id);
  past = past.filter(other);
  future = future.filter(other);
  save();
  if (grooves.length && (settings.view === 'game' || settings.groove === id)) changedElsewhere();
}

/* What two devices made of the same thing since it was `was`: everything either one changed, and
   the newer's where both changed the same part. Notes go by their place, so one device's new
   notes join the other's; sounds go by their place in the list, while both lists are as long. */
function join(was, older, newer) {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  if (same(older, was)) return newer;
  if (same(newer, was)) return older;
  const all = [was, older, newer];
  if (all.every(Array.isArray)) return all.every((x) => x.length === was.length) ? was.map((x, i) => join(x, older[i], newer[i])) : newer;
  if (!all.every((x) => x && typeof x === 'object' && !Array.isArray(x))) return newer;
  const out = {};
  for (const k of new Set([...Object.keys(newer), ...Object.keys(older)])) {
    const v = k === 'notes' ? Object.values(join(...all.map((x) => byPlace(x.notes)))).sort((a, b) => a.s - b.s || (a.m ?? 0) - (b.m ?? 0)) : join(was[k], older[k], newer[k]);
    if (v !== undefined) out[k] = v;
  }
  return out;
}
const byPlace = (notes) => Object.fromEntries(notes.map((n) => [`${n.s}:${n.m ?? ''}`, n]));

/* The grooves as sync.js reads and writes them. */
const shelf = {
  all: async () => [...[...kept].map(([id, json]) => ({ id, u: stamps[id], groove: JSON.parse(json) })), { id: ORDER, u: stamps[ORDER], order: [...kept.keys()] }],
  get: async (id) => (stamps[id] ? { u: stamps[id] } : undefined),
  async putAsIs({ id, u, groove, order: list }) {
    if (id === ORDER) { order = list; stamps[ORDER] = u; save(); return; }
    const [G] = checkGrooves([groove]);
    if (G) take(id, JSON.stringify(G), u);
  },
  deleteAsIs: async (id) => take(id, null),
  async merge({ id }, rec, since) {
    const base = bases[id];
    const here = kept.get(id);
    const [theirs] = checkGrooves([rec.groove]);
    if (!here || !theirs || !base || base.u !== since) return null;
    const mine = JSON.parse(here);
    const [groove] = checkGrooves([join(JSON.parse(base.json), ...(stamps[id] > rec.u ? [theirs, mine] : [mine, theirs]))]);
    const u = Math.max(Date.now(), stamps[id] + 1, rec.u + 1);
    take(id, JSON.stringify(groove), u, { u: rec.u, json: JSON.stringify(theirs) });
    return { id, u, groove };
  },
};

export const sync = createSync(API, SYNCED, ['grooves'], { from: { store: () => shelf, onWrite: (fn) => { wrote = () => fn('grooves'); } }, past: true });
sync.onPulled(() => {
  // Now, with every new groove here.
  if (order) arrange(order);
  order = null;
  sameOrder();
  save();
  changedElsewhere();
});

/* Starts syncing. game: the grooves in the game now, if the site answered. The first time on a
   device nothing says how new its grooves are. One that's as published gives way to any other
   device's, and one that's nowhere else is new. For those that differ, ask(names) answers 'keep'
   (this device's), 'site' (the site's), or nothing: then it asks again next time. */
export async function startSync(game, ask) {
  if (!stamps && !(game && await adopt(game, ask))) return;
  sync.start();
  // Another device may have changed them while this page sat open: look when he comes back to it.
  let looked = Date.now();
  const look = () => {
    if (Date.now() - looked < 30000) return;
    looked = Date.now();
    sync.syncNow();
  };
  window.addEventListener('focus', look);
  window.addEventListener('pointerdown', look, true);
}

async function adopt(game, ask) {
  const get = (path) => fetch(API + path, { cache: 'no-store', redirect: 'manual' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const site = (await get('state'))?.grooves;
  if (!site) return false;
  const text = (G) => { const [ok] = checkGrooves([G]); return ok && JSON.stringify(ok); };
  const published = new Map(game.map((G) => [G.id, text(G)]));
  const now = Date.now();
  const began = kept;
  const mine = { [ORDER]: site[ORDER] ? OLD : now };
  const differ = [];
  for (const G of grooves) {
    const there = site[G.id];
    const rec = there && !there.gone ? await get(`grooves/${encodeURIComponent(G.id)}`) : {};
    if (!rec) return false; // no answer, which doesn't say what's there
    const theirs = text(rec.groove);
    const [here, live] = [text(G), published.get(G.id)];
    if (here === theirs) mine[G.id] = there.u;
    else if (here === live) mine[G.id] = OLD;
    else if (theirs || (live && !there)) differ.push({ G, u: theirs ? there.u : OLD, json: theirs || live });
    else mine[G.id] = now;
  }
  const answer = differ.length ? await ask(differ.map(({ G }) => G.name)) : 'keep';
  if (!answer) return false;
  for (const { G, u, json } of differ) {
    mine[G.id] = answer === 'site' ? u : now;
    if (answer === 'site') put(G.id, json);
  }
  // One changed in the meantime is new.
  for (const [id, json] of kept) if (began.get(id) !== json) mine[id] = now;
  localStorage.removeItem(SYNCED);
  stamps = mine;
  bases = {};
  kept = pack();
  save();
  if (answer === 'site') changedElsewhere();
  return true;
}
