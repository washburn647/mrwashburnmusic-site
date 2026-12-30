/* Notation Station in the studio: Kyle's tunes, kept on this device as he writes them
   (notation/store.js) and in step with his other devices (sync.js), and the editor
   (notation/editor.js) on the one that's open (#<id>). Earlier versions has each tune as he left
   it before (versions.js). Open and Paste make new tunes from files and from what's copied, and
   say what couldn't be kept (notation/open.js). Folders (#in=<name>), and what a tune is for, are folders.js's, and what to write next is suggest.js's. Sight-reading (#read, notation/sight.js) is as it is for everyone, and
   a copy of one goes with his tunes. Record (record.js) records him playing the tune, rep by rep, for the Old Time Corner. */
import { h, confirmButton } from '../dom.js';
import { syncMark } from '../sync.js';
import { editor } from '/notation/editor.js';
import { newTune } from '/notation/tune.js';
import { newRhythm } from '/notation/staves.js';
import { abouts } from '/notation/found.js';
import { pickStart, copyOf } from '/notation/starts.js';
import { openFiles, openPasted, welcome, KINDS } from '/notation/open.js';
import { finds } from '/notation/find.js';
import { mini } from '/notation/mini.js';
import { sight } from '/notation/sight.js';
import { paperBook } from '/notation/paper.js';
import { recall, remember } from '/notation/parts.js';
import * as tunes from '/notation/store.js';
import { waiting, bring } from './public.js';
import { sync, beforeSync } from './sync.js';
import { showVersions } from './versions.js';
import { recorder } from './record.js';
import { suggestion } from './suggest.js';
import { FOLDER, folderHref, foldersIn, organize, gather, marks, loadPlaces } from './folders.js';

const app = document.getElementById('app');
const NAME = 'Mr. Washburn Notation Station';
const cloud = syncMark(sync);
let open = null;          // { rec, ed, save, unsaved }; or for sight-reading, { ed }
let news = '';            // said on the next page drawn

/* A new tune goes in the folder that's open, or that a copy's tune is in. */
const inFolder = () => (location.hash.startsWith(FOLDER) ? decodeURIComponent(location.hash.slice(FOLDER.length)) : open?.rec?.folder) || undefined;
async function start(tune, folder = inFolder(), song) {
  const rec = { id: crypto.randomUUID(), tune, created: Date.now(), folder, song };
  await tunes.put(rec);
  location.hash = rec.id;
}

/* Tunes from files or the clipboard: one is opened, and more go on the list. */
async function add(got) {
  try {
    const { tunes: added, news: said } = await got;
    if (!added.length) return;
    news = said;
    if (added.length === 1) { await start(added[0]); return; }
    for (const tune of added.reverse()) await tunes.put({ id: crypto.randomUUID(), tune, created: Date.now(), folder: inFolder() });
  } catch (e) { news = e.message; }
  if (location.hash.length > 1 && !location.hash.startsWith(FOLDER)) location.hash = ''; else route();
}

const SORT = 'studio-notation-sort';
const SORTS = {
  new: ['Newest first', (a, b) => b.updated - a.updated],
  title: ['A to Z', (a, b) => (a.tune.title || 'Untitled').localeCompare(b.tune.title || 'Untitled', undefined, { numeric: true, sensitivity: 'base' })],
};

/* Copies the public page's tunes in this browser that aren't here yet (public.js). */
async function bringOver(some) {
  let n = 0;
  try {
    for (const r of some) { await bring(r); n++; }
    news = `Brought over ${n === 1 ? 'one tune' : `${n} tunes`}`;
  } catch { news = `Couldn’t bring over ${n ? 'all of them' : 'the tunes'}. Try again.`; }
  route();
}

/* All of them: his folders, then what's in none; or what's in one (folder). there: what there is to bring over. */
function list(every, folder, there = []) {
  loadPlaces();
  const all = folder === undefined ? every : every.filter((r) => r.folder === folder);
  const by = SORTS[recall(SORT)] ? recall(SORT) : 'new';
  document.body.classList.remove('editing');
  document.title = `${folder ?? NAME} · Studio`;
  const file = h('input', { type: 'file', accept: KINDS, multiple: true, hidden: true, onchange: () => { add(openFiles([...file.files])); file.value = ''; } });
  const ul = h('ul', { class: 'nt-list' }), says = abouts(all.map((r) => r.tune));
  const dirs = h('ul', { class: 'nt-dirs' }, foldersIn(every).map((name) => h('li', {}, h('a', { href: folderHref(name) }, h('span', {}, name), h('small', {}, every.filter((r) => r.folder === name).length)))),
    every.length > 0 && h('li', {}, h('button', { onclick: async () => { const got = await gather(every); if (got) move(got.list, got.folder); } }, 'New folder')));
  const next = folder === undefined && suggestion(every, { start: (tune, song) => start(tune, undefined, song), changed: route });
  const row = ({ r, at }) => h('li', { dataset: { id: r.id } },
    h('a', { href: `#${r.id}` }, h('span', {}, r.tune.title || 'Untitled', folder === undefined && r.folder && h('small', { class: 'nt-in' }, r.folder)), at.from ? mini(r.tune, at) : '', h('small', {}, says(r.tune))),
    marks(r),
    h('button', { 'aria-label': `Organize ${r.tune.title || 'Untitled'}`, onclick: async () => { if (await organize(r, foldersIn(every))) route(); } }, 'Organize'),
    h('button', { 'aria-label': `Make a copy of ${r.tune.title || 'Untitled'}`, onclick: () => start(copyOf(r.tune), r.folder) }, 'Copy'),
    confirmButton('Delete', 'Sure?', async () => { await tunes.remove(r.id); route(); }));
  app.replaceChildren(...[
    folder !== undefined && h('div', { class: 'nt-top' }, h('a', { href: '#' }, '‹ Tunes')),
    h('div', { class: 'bar' }, folder === undefined ? h('h1', { class: 'grow' }, NAME) : h('input', { class: 'title', value: folder, maxLength: 60, 'aria-label': 'Folder', onchange: (e) => move(all, e.target.value.trim() || folder) }), cloud,
      folder !== undefined && [h('button', { onclick: async () => { const got = await gather(every.filter((r) => r.folder !== folder), folder); if (got) move(got.list, folder); } }, 'Add tunes'),
        confirmButton('Remove folder', 'Keep its tunes, remove it?', () => move(all, undefined))],
      h('button', { onclick: () => file.click() }, 'Open MusicXML, MIDI or ABC'), file,
      h('button', { onclick: () => add(openPasted()) }, 'Paste ABC or links'),
      folder === undefined && there.length > 0 && h('button', { title: 'From the public Notation Station in this browser', onclick: (e) => { e.currentTarget.disabled = true; bringOver(there); } }, `Bring over ${there.length === 1 ? '1 public tune' : `${there.length} public tunes`}`),
      all.length > 1 && h('button', { onclick: () => paperBook(all) }, 'Print a book'),
      h('button', { onclick: () => { location.hash = 'read'; } }, 'Sight-reading'),
      h('button', { onclick: async () => { const got = await pickStart(all.map((r) => r.tune)); if (got) start(got.tune); } }, 'New score'),
      h('button', { onclick: () => start(newRhythm()) }, 'New rhythm'),
      h('button', { class: 'primary', onclick: () => start(newTune()) }, 'New tune')),
    h('p', { class: 'status', role: 'status' }, news),
    next,
    folder === undefined && dirs,
    h('div', { class: 'nt-over' }, finds(all.sort(SORTS[by][1]), (some, whole) => {
      dirs.hidden = !whole;
      if (next) next.hidden = !whole;
      ul.replaceChildren(...(whole && folder === undefined ? some.filter(({ r }) => !r.folder) : some).map(row));
    }), all.length > 1 && h('select', { 'aria-label': 'Order', onchange: (e) => { remember(SORT, e.target.value); route(); } }, Object.entries(SORTS).map(([k, [name]]) => h('option', { value: k, selected: k === by }, name)))), ul].filter(Boolean));
  news = '';
}

/* Puts tunes in a folder, or in none, and shows it. */
async function move(some, folder) {
  for (const r of some) await tunes.file(r.id, { folder });
  const to = folder === undefined ? '' : folderHref(folder);
  if (location.hash === to) route(); else location.hash = to;
}

function edit(rec) {
  document.body.classList.add('editing');
  const name = () => { document.title = `${rec.tune.title || 'Untitled'} · ${NAME}`; };
  name();
  const status = h('p', { class: 'status', role: 'status' }, news);
  news = '';
  let timer = 0, last = Promise.resolve();
  const save = () => {
    clearTimeout(timer);
    if (!timer) return last;
    timer = 0;
    const before = rec.u;
    last = tunes.put(rec).then((was) => {
      if (status.textContent.startsWith('Couldn')) status.textContent = '';
      // Changed somewhere else since it was opened here: that's kept as an earlier version.
      if (was && was.u !== before) sync.keep('tunes', was).catch(() => {});
    }, () => { status.textContent = 'Couldn’t save on this device. Download the MusicXML to keep it.'; });
    return last;
  };
  const changed = () => { name(); clearTimeout(timer); timer = setTimeout(save, 400); };
  const host = h('div'), where = h('span', { class: 'nt-where' });
  const place = () => {
    where.replaceChildren(marks(rec));
    const back = app.querySelector('.nt-top a');
    if (back) { back.href = rec.folder ? folderHref(rec.folder) : '#'; back.textContent = `‹ ${rec.folder || 'Tunes'}`; }
  };
  loadPlaces();
  place();
  app.replaceChildren(h('div', { class: 'nt-top' }, h('a', { href: rec.folder ? folderHref(rec.folder) : '#' }, `‹ ${rec.folder || 'Tunes'}`), status, cloud, where,
    h('button', { onclick: async () => {
      const all = await tunes.all();
      const now = await organize(rec, foldersIn(all), save);
      if (now && open?.rec === rec) { Object.assign(rec, { folder: now.folder, song: now.song, u: now.u }); place(); }
    } }, 'Organize'),
    h('button', { onclick: () => showVersions(rec.id, goBack) }, 'Earlier versions'),
    h('button', { class: 'nt-rec', onclick: () => recorder(rec, { save }) }, 'Record')), host);
  const ed = editor(host, rec.tune, { changed });
  open = { rec, ed, save, unsaved: () => !!timer };
  /* Another version of it in its place, once the way it is now is safe with the earlier ones. */
  async function goBack(tune) {
    try {
      await save();
      await sync.keep('tunes', rec);
      ed.replace(tune);
      status.textContent = '';
    } catch (e) { status.textContent = `Couldn’t go back. ${e.message}.`; }
  }
}

function reader(text) {
  document.body.classList.add('editing');
  const host = h('div');
  app.replaceChildren(h('div', { class: 'nt-top' }, h('a', { href: '#' }, '‹ Tunes')), host);
  open = { ed: sight(host, { text, edit: start, called: (tune) => { document.title = `${tune.title} · ${NAME}`; } }) };
}

let turn = 0;
async function route() {
  const me = ++turn, was = open;
  open = null;
  if (was) { was.ed.destroy(); await was.save?.(); }
  if (/^#read(&|$)/.test(location.hash)) { reader(location.hash.slice(1)); return; }
  const folder = location.hash.startsWith(FOLDER) ? inFolder() : undefined;
  const id = location.hash.slice(1), rec = id && await tunes.get(id), all = rec ? [] : await tunes.all(), there = rec || folder !== undefined ? [] : await waiting();
  if (me !== turn) return;
  if (rec) edit(rec);
  else if (folder !== undefined && !all.some((r) => r.folder === folder)) location.replace('#');     // it's gone, or renamed
  else list(all, folder, there);
}

/* What's here may have changed: by sync, or in another tab. */
async function freshen() {
  if (!open) { route(); return; }
  if (!open.rec) return;
  const was = open, rec = await tunes.get(was.rec.id);
  if (open !== was || was.unsaved() || rec?.u === was.rec.u) return;
  news = rec ? 'Changed on another device' : `${was.rec.tune.title || 'That tune'} was deleted on another device`;
  route();
}

welcome(add, () => !open);
beforeSync(() => open?.save?.());
sync.onPulled(freshen);
addEventListener('hashchange', route);
addEventListener('pagehide', () => open?.save?.());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { freshen(); return; }
  open?.save?.();
  sync.syncNow();
});
route();
sync.start();
