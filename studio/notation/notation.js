/* Notation Station in the studio: Kyle's tunes, kept on this device as he writes them
   (notation/store.js) and in step with his other devices (sync.js), and the editor
   (notation/editor.js) on the one that's open (#<id>). Earlier versions has each tune as he left
   it before (versions.js). Open and Paste make new tunes from files and from what's copied, and
   say what couldn't be kept (notation/open.js). Sight-reading (#read, notation/sight.js) is as it is for everyone, and
   a copy of one goes with his tunes. */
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
import * as tunes from '/notation/store.js';
import { sync, beforeSync } from './sync.js';
import { showVersions } from './versions.js';

const app = document.getElementById('app');
const cloud = syncMark(sync);
let open = null;          // { rec, ed, save, unsaved }; or for sight-reading, { ed }
let news = '';            // said on the next page drawn

async function start(tune) {
  const rec = { id: crypto.randomUUID(), tune, created: Date.now() };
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
    for (const tune of added.reverse()) await tunes.put({ id: crypto.randomUUID(), tune, created: Date.now() });
  } catch (e) { news = e.message; }
  if (location.hash.length > 1) location.hash = ''; else route();
}

function list(all) {
  document.body.classList.remove('editing');
  document.title = 'Notation Station · Studio';
  const file = h('input', { type: 'file', accept: KINDS, multiple: true, hidden: true, onchange: () => { add(openFiles([...file.files])); file.value = ''; } });
  const ul = h('ul', { class: 'nt-list' }), says = abouts(all.map((r) => r.tune));
  const row = ({ r, at }) => h('li', { dataset: { id: r.id } },
    h('a', { href: `#${r.id}` }, h('span', {}, r.tune.title || 'Untitled'), at.from ? mini(r.tune, at) : '', h('small', {}, says(r.tune))),
    h('button', { 'aria-label': `Make a copy of ${r.tune.title || 'Untitled'}`, onclick: () => start(copyOf(r.tune)) }, 'Copy'),
    confirmButton('Delete', 'Sure?', async () => { await tunes.remove(r.id); route(); }));
  app.replaceChildren(
    h('div', { class: 'bar' }, h('h1', { class: 'grow' }, 'Notation Station'), cloud,
      h('button', { onclick: () => file.click() }, 'Open MusicXML, MIDI or ABC'), file,
      h('button', { onclick: () => add(openPasted()) }, 'Paste ABC or links'),
      all.length > 1 && h('button', { onclick: () => paperBook(all) }, 'Print a book'),
      h('button', { onclick: () => { location.hash = 'read'; } }, 'Sight-reading'),
      h('button', { onclick: async () => { const got = await pickStart(all.map((r) => r.tune)); if (got) start(got.tune); } }, 'New score'),
      h('button', { onclick: () => start(newRhythm()) }, 'New rhythm'),
      h('button', { class: 'primary', onclick: () => start(newTune()) }, 'New tune')),
    h('p', { class: 'status', role: 'status' }, news),
    finds(all.sort((a, b) => b.updated - a.updated), (some) => ul.replaceChildren(...some.map(row))), ul);
  news = '';
}

function edit(rec) {
  document.body.classList.add('editing');
  const name = () => { document.title = `${rec.tune.title || 'Untitled'} · Notation Station`; };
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
  const host = h('div');
  app.replaceChildren(h('div', { class: 'nt-top' }, h('a', { href: '#' }, '‹ Tunes'), status, cloud,
    h('button', { onclick: () => showVersions(rec.id, goBack) }, 'Earlier versions')), host);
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
  open = { ed: sight(host, { text, edit: start, called: (tune) => { document.title = `${tune.title} · Notation Station`; } }) };
}

let turn = 0;
async function route() {
  const me = ++turn, was = open;
  open = null;
  if (was) { was.ed.destroy(); await was.save?.(); }
  if (/^#read(&|$)/.test(location.hash)) { reader(location.hash.slice(1)); return; }
  const id = location.hash.slice(1), rec = id && await tunes.get(id), all = rec ? [] : await tunes.all();
  if (me !== turn) return;
  if (rec) edit(rec); else list(all);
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
