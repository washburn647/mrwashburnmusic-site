/* Tunes from somewhere else, for the lists of tunes: files someone chose, which are MusicXML or ABC (one of
   those can have a whole book of tunes), or what they copied: ABC from a page, or links to tunes people have
   shared (link.js), as many as there are, such as a class's. */
import { readPieceFile, parseXML } from '/lesson/score.js';
import { fromXML } from './read.js';
import { fromABC, tunesIn } from './abc.js';
import { unpack } from './link.js';
import { inShort } from './staves.js';
import { paperBook } from './paper.js';
import { h } from './parts.js';

/** What a file box takes. */
export const KINDS = '.musicxml,.xml,.mxl,.abc,.txt';
/* How many tunes can all be opened at once, and how many are listed to choose from. */
const MOST_AT_ONCE = 100, MOST_LISTED = 200;

const and = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ` : '') + list.at(-1);

/* ABC is often older than UTF-8. */
function decoded(bytes) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1252').decode(bytes); }
}
/* What's in a file: [{ title, about, read() → { tune, lost } }]. */
async function inside(file) {
  const cant = (why) => new Error(`Couldn’t open ${file.name}. ${why}.`), name = file.name.replace(/\.[^.]+$/, '');
  /* Reads it, or says in words why not. */
  const reading = (read) => () => { try { const got = read(); got.tune.title ||= name; return got; } catch (e) { throw cant(e.message); } };
  if (/\.(abc|txt)$/i.test(file.name)) {
    const list = tunesIn(decoded(await file.arrayBuffer()));
    if (!list.length) throw cant('There’s no ABC in it');
    return list.map(({ title, about, text }) => ({ title: title || name, about, read: reading(() => fromABC(text)) }));
  }
  let doc;
  try { doc = parseXML(await readPieceFile(file)); } catch { throw cant('It isn’t a MusicXML score'); }
  return [{ title: name, about: '', read: reading(() => fromXML(doc)) }];
}

/* A box with something in it, over the page: resolves with what's chosen (choose(what)), or null. */
function box(name, build, long) {
  return new Promise((done) => {
    let got = null;
    const el = h('dialog', { class: `ns-pick${long ? ' long' : ''}`, 'aria-label': name, onclick: (e) => { if (e.target === el) el.close(); }, onclose: () => { el.remove(); done(got); } });
    el.append(...build((what) => { got = what; el.close(); }), h('button', { type: 'button', class: 'ns-x', 'aria-label': 'Close', onclick: () => el.close() }, '×'));
    document.body.append(el);
    el.showModal();
    // A keyboard would come up over the list on a phone or tablet, before anyone has looked at it.
    if (long && matchMedia('(pointer: coarse)').matches) document.activeElement?.blur();
  });
}
/* Which of a book's tunes: a list of them, with a search for more than fit in it. Those from links can be
   printed there and then, without keeping any. */
const long = (list) => list.length > 10;
const choose = (list) => box('Choose a tune', (chosen) => {
  const rows = h('ul');
  const find = h('input', { type: 'search', placeholder: 'Find a tune', 'aria-label': 'Find a tune', autocomplete: 'off', oninput: () => show() });
  const show = () => {
    const words = find.value.toLowerCase().split(/\s+/).filter(Boolean);
    rows.replaceChildren(...list.filter((x) => words.every((w) => x.title.toLowerCase().includes(w))).slice(0, MOST_LISTED)
      .map((x) => h('li', {}, h('button', { type: 'button', onclick: () => chosen([x]) }, x.title || 'Untitled', x.about && h('small', {}, x.about)))));
    rows.scrollTop = 0;
  };
  show();
  const shared = list.every((x) => x.tune);
  return [long(list) ? find : '', rows, h('div', { class: 'ns-pair' }, list.length <= MOST_AT_ONCE && h('button', { type: 'button', class: 'primary', onclick: () => chosen(list) }, `Open all ${list.length}`),
    shared && h('button', { type: 'button', onclick: () => { chosen(null); paperBook(list.map(({ tune }, id) => ({ id, tune }))); } }, 'Print a book'))];
}, long(list));

/* Reads the ones chosen: { tunes, news }, news being what to say about them. Throws, in words, when
   there's just the one and it can't be read. */
function read(list) {
  if (!list?.length) return { tunes: [], news: '' };
  if (list.length === 1) {
    const { tune, lost } = list[0].read();
    return { tunes: [tune], news: lost.length ? `Opened a copy without ${and(lost)}` : '' };
  }
  const tunes = [], not = [];
  for (const x of list) { try { tunes.push(x.read().tune); } catch { not.push(x.title || 'Untitled'); } }
  return { tunes, news: `Opened ${tunes.length} tunes${not.length ? `, but not ${and(not)}` : ''}` };
}

/** The tunes in some files, all of them, or those someone chooses when one file has many: { tunes,
    news }. Throws, in words, when there are none. */
export async function openFiles(files) {
  const lists = [];
  for (const file of files) lists.push(await inside(file));
  return read(lists.length === 1 && lists[0].length > 1 ? await choose(lists[0]) : lists.flat());
}

/* What's after the # in each link to a tune there is in some text. */
const linksIn = (text) => [...new Set([...text.matchAll(/#t=([\w-]+)/g)].map(([, packed]) => packed))];
const isMusic = (text) => linksIn(text).length > 0 || tunesIn(text).length > 0;
/* The tunes those are to. One that's been cut short is counted, not opened. */
async function linked(links) {
  const got = await Promise.all(links.map((x) => unpack(x).catch(() => null))), list = got.filter(Boolean), cut = got.length - list.length;
  if (!list.length) throw new Error(cut > 1 ? 'Those links can’t be opened. Part of each may be missing.' : 'That link can’t be opened. Part of it may be missing.');
  const out = await pickFrom(list.map((tune) => ({ tune, title: tune.title, about: tune.composer || inShort(tune), read: () => ({ tune, lost: [] }) })));
  return cut && out.tunes.length ? { ...out, news: `${out.news || 'Opened one'}. ${cut === 1 ? 'One link' : `${cut} links`} couldn’t be opened: part of ${cut === 1 ? 'it' : 'each'} may be missing.` } : out;
}
const pickFrom = async (list) => read(list.length > 1 ? await choose(list) : list);
/** The tunes in some text, the same way, or null when there's neither a link nor ABC in it. */
export async function openText(text) {
  const links = linksIn(text);
  if (links.length) return linked(links);
  const list = tunesIn(text).map((x) => ({ ...x, read: () => { try { return fromABC(x.text); } catch (e) { throw new Error(`Couldn’t open ${x.title || 'that'}. ${e.message}.`); } } }));
  return list.length ? pickFrom(list) : null;
}
/** The tunes in what's been copied, or in what someone puts in a box for it when that has none or
    their browser won't say. */
export async function openPasted() {
  const text = await navigator.clipboard?.readText?.().catch(() => '') || '', got = await openText(text);
  return got || openText(await box('Paste ABC or links', (done) => {
    const area = h('textarea', { placeholder: 'Paste a tune’s ABC here, or links to tunes', 'aria-label': 'ABC or links', spellcheck: false, autocapitalize: 'off', oninput: () => { said.textContent = ''; } });
    const said = h('p', { role: 'status' }), go = () => { if (isMusic(area.value)) done(area.value); else { said.textContent = 'There’s no ABC in that, and no link to a tune'; area.focus(); } };
    // Pasted whole into an empty box, it needs nothing more.
    area.addEventListener('paste', () => { if (!area.value) setTimeout(() => { if (isMusic(area.value)) done(area.value); }); });
    return [area, said, h('button', { type: 'button', class: 'primary', onclick: go }, 'Open')];
  }) || '') || { tunes: [], news: '' };
}

/** Takes files dropped on the page, and with the list on it (listed()), what's pasted there too:
    add(a promise of { tunes, news }). */
export function welcome(add, listed) {
  let t = 0;
  const has = (e) => e.dataTransfer?.types.includes('Files');
  addEventListener('dragover', (e) => {
    if (!has(e)) return;
    e.preventDefault();
    document.body.classList.add('ns-dropping');
    clearTimeout(t);
    t = setTimeout(() => document.body.classList.remove('ns-dropping'), 250);
  });
  addEventListener('drop', (e) => { if (has(e)) { e.preventDefault(); add(openFiles(e.dataTransfer.files)); } });
  addEventListener('paste', (e) => {
    if (!listed() || document.querySelector('dialog[open], .ns-stage') || e.target.closest?.('input, textarea')) return;
    const { files } = e.clipboardData, text = e.clipboardData.getData('text/plain');
    if (files.length) add(openFiles(files)); else if (isMusic(text)) add(openText(text));
  });
}
