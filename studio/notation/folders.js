/* Where Kyle keeps a tune and what it's for, kept with it (notation/store.js) so it syncs as the tune does:
   - folder: a name. A folder is there while something's in it.
   - song: { category, name }, a song of the Class app's planner, which links back to the tune
     (class/pieces.js). The plan is only read here, never written: a device's newer copy of a plan wins
     over another's (class/sync.js), so a change from here could undo his planning there.
   The Old Time Corner has which tune its sheet music came from (from.js), so that isn't kept twice:
   Send opens its page with the tune (#piece=), for him to check and publish. */
import { h } from '../dom.js';
import * as tunes from '/notation/store.js';
import { finder } from '/notation/search.js';
import { sameTune } from '/notation/from.js';
import { normName, schoolYear } from '/class/plans.js';
import { isNewer } from './from.js';

export const FOLDER = '#in=';
export const folderHref = (name) => FOLDER + encodeURIComponent(name);
/** The folders some tunes are in, in order. */
export const foldersIn = (all) => [...new Set(all.map((r) => r.folder).filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));

/* ---- The planner's songs, and the Old Time Corner's tunes ---- */

const json = (r) => { if (!r.ok || r.redirected) throw new Error(r.status >= 404 ? 'Couldn’t get the planner' : 'Sign in again'); return r.json(); };
const planOf = (path) => fetch(`/studio/api/class/${path}`, { cache: 'no-store', redirect: 'manual' });
/* This school year's plan as the Class app last synced it, or else the latest. */
export async function readPlan() {
  const now = await planOf(`plans/${schoolYear()}`);
  if (now.ok) return now.json();
  const { plans } = await json(await planOf('state')), last = Object.keys(plans).filter((y) => !plans[y].gone).sort().at(-1);
  if (!last) throw new Error('No plan yet');
  return json(await planOf(`plans/${last}`));
}
/* [[category, [a song's name]]] */
const songs = () => readPlan().then((plan) => plan.categories.map((c) => [c, (plan.catalog[c] || []).map((s) => s.name)]));

/* Its tunes as they are in the studio: the draft on this device (oldtime.js), or else the site's. */
async function readOldTime() {
  try { const draft = JSON.parse(localStorage.getItem('studio-oldtime-draft')); if (Array.isArray(draft?.tunes)) return draft.tunes; } catch { /* none */ }
  for (const at of ['/api/live/oldtime.json', '/oldtime/oldtime.json']) {
    const got = await fetch(at, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (got?.tunes) return got.tunes;
  }
  return [];
}

let oldTime = [];
const fills = new WeakMap();      // each marks() on the page: puts in what it shows
let loading = null;
export const loadPlaces = () => (loading = load());
async function load() {
  oldTime = await readOldTime();
  for (const el of document.querySelectorAll('.nt-marks')) fills.get(el)?.();
}
/** The Old Time Corner's tunes, once they're read. */
export const oldTimeTunes = async () => { await loading; return oldTime; };
const sentTo = (r) => oldTime.find((t) => t.from && sameTune(t.from, `${r.id}.0`));

const toPlanner = ({ category, name }) => h('a', { href: '/class/#/plan/lists', title: `${category}, in the planner`, onclick: () => { try { localStorage.setItem('class.list', category); } catch { /* private window */ } } }, `🗓️ ${name}`);
const toOldTime = (t) => h('a', { href: `/studio/oldtime/#${t.id}`, title: 'In the Old Time Corner' }, `🎻 ${t.title || 'New tune'}`);
/** Links to what a tune is for. */
export function marks(r) {
  const el = h('span', { class: 'nt-marks' });
  const fill = () => { const t = sentTo(r); el.replaceChildren(...[r.song && toPlanner(r.song), t && toOldTime(t)].filter(Boolean)); };
  fills.set(el, fill);
  fill();
  return el;
}

/* ---- The boxes ---- */

/* A box over the page: build(done) gives what's in it. Resolves with what it's done with, or null. */
export const ask = (name, build) => new Promise((resolve) => {
  let got = null;
  const dlg = h('dialog', { class: 'pickdlg nt-ask', 'aria-label': name, onclose: () => { dlg.remove(); resolve(got); }, onclick: (e) => { if (e.target === dlg) dlg.close(); } });
  dlg.append(...build((what) => { got = what; dlg.close(); }, () => dlg.close()));
  document.body.append(dlg);
  dlg.showModal();
});
const line = (name, ...kids) => h('div', { class: 'nt-line' }, h('span', {}, name), h('div', {}, kids.flat()));
const option = (value, says, on) => h('option', { value, selected: value === on }, says);

/** Asks for a tune's folder and song, or sends it to the Old Time Corner. folders: those there are; before(): saves
    it, if it's open. Resolves with its record once it's changed, or null. */
export const organize = async (r, folders, before = () => {}) => (await loading, ask('Organize', (done, close) => {
  const NEW = '\n';
  const name = h('input', { type: 'text', class: 'search', hidden: true, maxLength: 60, placeholder: 'Folder name', 'aria-label': 'Folder name' });
  const folder = h('select', { 'aria-label': 'Folder', onchange: () => { name.hidden = folder.value !== NEW; if (!name.hidden) name.focus(); } },
    option('', 'None', r.folder || ''), folders.map((f) => option(f, f, r.folder)), option(NEW, 'New folder…'));

  // A song's value is where it is in the list; the one it has stays, even if the plan can't be read or hasn't it now.
  let known = r.song ? [r.song] : [];
  const song = h('select', { 'aria-label': 'Planner song' }), said = h('small', { role: 'status' });
  const fillSongs = (list) => {
    const is = (a, b) => !!b && normName(a.category) === normName(b.category) && normName(a.name) === normName(b.name);
    const on = song.value ? known[Number(song.value)] : song.options.length ? null : r.song;
    const all = list.flatMap(([category, names]) => names.map((n) => ({ category, name: n })));
    known = [...(on && !all.some((s) => is(s, on)) ? [on] : []), ...all];
    const item = (s) => option(String(known.indexOf(s)), s.name, String(known.findIndex((x) => is(x, on))));
    const title = normName(r.tune.title), like = all.filter((s) => title && normName(s.name) === title && !is(s, on));
    song.replaceChildren(option('', 'None'), ...known.filter((s) => !all.includes(s)).map(item),
      ...(like.length ? [h('optgroup', { label: 'Same title' }, like.map((s) => option(String(known.indexOf(s)), `${s.name} (${s.category})`)))] : []),
      ...list.map(([category]) => h('optgroup', { label: category }, all.filter((s) => s.category === category).map(item))));
    if (!on) song.value = '';
  };
  fillSongs([]);
  songs().then(fillSongs, (e) => { said.textContent = e instanceof TypeError ? 'No connection' : e.message; });

  const send = async (to) => { await before(); await save(); location.href = `/studio/oldtime/#piece=${encodeURIComponent(r.id)}${to ? `&to=${encodeURIComponent(to)}` : ''}`; };
  const there = sentTo(r);
  const which = h('select', { 'aria-label': 'Old Time Corner' }, option('', 'New tune'), oldTime.map((t) => option(t.id, t.title || 'New tune')));
  // One with its title is most likely the one.
  which.value = oldTime.find((t) => r.tune.title && normName(t.title) === normName(r.tune.title))?.id || '';

  /* Saves what's changed. Resolves with its record, or null if nothing was. */
  async function save() {
    const f = (folder.value === NEW ? name.value.trim() || r.folder : folder.value) || undefined, s = song.value ? known[Number(song.value)] : undefined;
    if (f === (r.folder || undefined) && s?.name === r.song?.name && s?.category === r.song?.category) return null;
    await before();
    return tunes.file(r.id, { folder: f, song: s });
  }
  return [h('form', { onsubmit: async (e) => { e.preventDefault(); done(await save()); } },
    h('h2', {}, r.tune.title || 'Untitled'),
    line('Folder', folder, name),
    line('Planner song', song, said),
    line('Old Time Corner', there ? [toOldTime(there), isNewer(r, there.from) && h('button', { type: 'button', onclick: () => send(there.id) }, 'Send again')]
      : [which, h('button', { type: 'button', onclick: () => send(which.value) }, 'Send')]),
    h('div', { class: 'bar' }, h('span', { class: 'grow' }), h('button', { type: 'button', onclick: close }, 'Cancel'), h('button', { class: 'primary' }, 'Done')))];
}));

/** Asks which tunes go in a folder, and what it's called if that isn't given: { folder, list }, or null. */
export const gather = (all, folder) => ask(folder ?? 'New folder', (done, close) => {
  const on = new Set();
  const name = h('input', { type: 'text', class: 'search', maxLength: 60, placeholder: 'Folder name', 'aria-label': 'Folder name', oninput: () => ready() });
  const go = h('button', { class: 'primary', disabled: true }, 'Done');
  const ready = () => { go.disabled = !on.size || !(folder ?? name.value.trim()); };
  const ul = h('ul', { class: 'nt-pick' });
  const fill = () => {
    const found = finder(search.value);
    ul.replaceChildren(...all.filter((r) => found(r.tune)).map((r) => h('li', {}, h('label', {},
      h('input', { type: 'checkbox', checked: on.has(r), onchange: (e) => { if (e.target.checked) on.add(r); else on.delete(r); ready(); } }),
      h('span', {}, r.tune.title || 'Untitled'), h('small', {}, r.folder || '')))));
  };
  const search = h('input', { type: 'search', class: 'search', hidden: all.length < 9, placeholder: 'Search', 'aria-label': 'Search', oninput: fill, onkeydown: (e) => { if (e.key === 'Enter') e.preventDefault(); } });
  fill();
  return [h('form', { onsubmit: (e) => { e.preventDefault(); done({ folder: folder ?? name.value.trim(), list: [...on] }); } },
    h('h2', {}, folder ?? 'New folder'), folder === undefined && name, search, ul,
    h('div', { class: 'bar' }, h('span', { class: 'grow' }), h('button', { type: 'button', onclick: close }, 'Cancel'), go))].filter(Boolean);
});
