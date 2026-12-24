/* Notation Station in the studio: Kyle's tunes, kept on this device as he writes them
   (notation/store.js), and the editor (notation/editor.js) on the one that's open (#<id>).
   Open MusicXML makes a new tune from a file and says what it couldn't keep. */
import { h, confirmButton } from '../dom.js';
import { editor, keyName } from '/notation/editor.js';
import { newTune } from '/notation/tune.js';
import { fromXML } from '/notation/xml.js';
import * as tunes from '/notation/store.js';
import { readPieceFile, parseXML } from '/lesson/score.js';

const app = document.getElementById('app');
let open = null;          // { rec, ed, save }
let news = '';            // said on the next page drawn

async function start(tune) {
  const rec = { id: crypto.randomUUID(), tune, created: Date.now() };
  await tunes.put(rec);
  location.hash = rec.id;
}

async function addFile(file) {
  if (!file) return;
  try {
    let doc;
    try { doc = parseXML(await readPieceFile(file)); } catch { throw new Error('It isn’t a MusicXML score'); }
    const { tune, lost } = fromXML(doc);
    tune.title ||= file.name.replace(/\.(musicxml|xml|mxl)$/i, '');
    news = lost.length ? `Opened a copy without ${lost.length > 1 ? `${lost.slice(0, -1).join(', ')} and ` : ''}${lost.at(-1)}` : '';
    await start(tune);
  } catch (e) {
    news = `Couldn’t open ${file.name}. ${e.message}.`;
    list();
  }
}

async function list() {
  document.body.classList.remove('editing');
  document.title = 'Notation Station · Studio';
  const all = (await tunes.all()).sort((a, b) => b.updated - a.updated);
  const file = h('input', { type: 'file', accept: '.musicxml,.xml,.mxl', hidden: true, onchange: (e) => { addFile(e.target.files[0]); e.target.value = ''; } });
  app.replaceChildren(
    h('div', { class: 'bar' }, h('h1', { class: 'grow' }, 'Notation Station'),
      h('button', { onclick: () => file.click() }, 'Open MusicXML'), file,
      h('button', { class: 'primary', onclick: () => start(newTune()) }, 'New tune')),
    h('p', { class: 'status', role: 'status' }, news),
    h('ul', { class: 'nt-list' }, all.map((r) => h('li', { dataset: { id: r.id } },
      h('a', { href: `#${r.id}` }, r.tune.title || 'Untitled', h('small', {}, `${keyName(r.tune.key, r.tune.mode)}, ${r.tune.time.join('/')}`)),
      confirmButton('Delete', 'Sure?', async () => { await tunes.remove(r.id); list(); })))));
  news = '';
}

async function edit(rec) {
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
    last = tunes.put(rec).then(() => { if (status.textContent.startsWith('Couldn')) status.textContent = ''; }, () => { status.textContent = 'Couldn’t save on this device. Download the MusicXML to keep it.'; });
    return last;
  };
  const host = h('div');
  app.replaceChildren(h('div', { class: 'nt-top' }, h('a', { href: '#' }, '‹ Tunes'), status), host);
  const ed = editor(host, rec.tune, { changed: () => { name(); clearTimeout(timer); timer = setTimeout(save, 400); } });
  open = { ed, save };
}

async function route() {
  if (open) { open.ed.destroy(); await open.save(); open = null; }
  const id = location.hash.slice(1);
  const rec = id && await tunes.get(id);
  if (rec) edit(rec); else list();
}
addEventListener('hashchange', route);
addEventListener('pagehide', () => open?.save());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') open?.save(); });
route();
