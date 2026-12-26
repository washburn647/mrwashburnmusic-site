/* Notation Station for everyone (/notation/): a visitor's own tunes, kept on this device and
   nowhere else; the editor on one of them (#<id>) or on a new one (#new, #rhythm, or #new-piano and the rest of starts.js), with only its
   first tools out until they ask for more; a tune someone shared, which is all in its link
   (#t=…, link.js), or an activity (task.js), which opens on a copy to write in; and sight-reading (#read, sight.js). The first time
   there's no list to see, so it opens on an empty tune, which is kept once there's something in it. */
import { h, svg, TWO } from './parts.js';
import { editor } from './editor.js';
import { view } from './view.js';
import { present } from './big.js';
import { sight } from './sight.js';
import { mini } from './mini.js';
import { newTune } from './tune.js';
import { newRhythm } from './staves.js';
import { abouts } from './found.js';
import { STARTS, startFor, pickStart, copyOf } from './starts.js';
import { begun, sized } from './task.js';
import { store } from './store.js';
import { unpack, split, forPlayer } from './link.js';
import { openFiles, openPasted, welcome, KINDS } from './open.js';
import { finds } from './find.js';
import { paperBook } from './paper.js';

const main = document.getElementById('main');
const tunes = store('mwm-tunes');
let open = null;          // what's on the page, when it isn't the list: { save?, destroy }

const brand = () => h('a', { class: 'brand', href: '/', 'aria-label': 'Mr. Washburn Music' }, h('img', { src: '/assets/logo/option-f-notes-badge-icon.svg', alt: '' }));
const mine = () => h('a', { class: 'mine', href: '#tunes' }, 'My tunes');
const called = (tune) => { document.title = `${tune ? `${tune.title || 'Untitled'} · ` : ''}Notation Station · Mr. Washburn Music`; };

/* A tile for each of these tunes: tile(record, where to show it from, its name, what's under that). news is where
   it says one's been deleted. */
const tiler = (all, news, says = abouts(all.map((r) => r.tune))) => (r, at, name = r.tune.title || 'Untitled', about = says(r.tune)) => {
  /* Gone at once, and back again if that wasn't meant. */
  const remove = async () => {
    await tunes.remove(r.id);
    all.splice(all.indexOf(r), 1);
    li.remove();
    news.replaceChildren(`Deleted ${name} `, h('button', { type: 'button', onclick: async () => { await tunes.putAsIs(r); route(); } }, 'Undo'));
  };
  const again = async () => { const { id, u, updated, ...rec } = r, copy = { ...rec, id: crypto.randomUUID(), tune: copyOf(r.tune), created: Date.now() }; await tunes.put(copy); location.hash = copy.id; };
  const li = h('li', {}, h('a', { class: 'tile', href: `#${r.id}` }, mini(r.tune, at), h('strong', {}, name), h('small', {}, about)),
    h('button', { type: 'button', class: 'again', title: 'Make a copy', 'aria-label': `Make a copy of ${name}`, onclick: again }, svg('0 0 20 20', TWO)),
    h('button', { type: 'button', class: 'x', title: 'Delete', 'aria-label': `Delete ${name}`, onclick: remove }, '×'));
  return li;
};
const plus = (to, name, sign = '+') => h(typeof to === 'string' ? 'a' : 'button', { class: 'tile new', ...(typeof to === 'string' ? { href: to } : { type: 'button', onclick: to }) }, h('span', { 'aria-hidden': 'true' }, sign), h('strong', {}, name));
const eye = () => svg('0 0 28 28', '<path d="M2.5 14q11.5-14 23 0q-11.5 14-23 0z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><circle cx="14" cy="14" r="3.7" fill="currentColor"/>');

function list(all, said = '') {
  document.body.classList.remove('open');
  called();
  const file = h('input', { type: 'file', accept: KINDS, multiple: true, hidden: true, onchange: () => { add(openFiles([...file.files])); file.value = ''; } });
  const news = h('p', { class: 'news', role: 'status' }, said), tile = tiler(all, news);
  const score = async () => { const got = await pickStart(all.map((r) => r.tune)); if (got?.k) location.hash = `new-${got.k}`; else if (got) keep(got.tune); };
  const begin = h('li', { class: 'begin tall' }, plus('#new', 'New tune'), plus('#rhythm', 'New rhythm'), plus(score, 'New score'), plus('#read', 'Sight-reading', eye()));
  const tiles = h('ul', { class: 'tiles' }), find = finds(all.sort((a, b) => b.updated - a.updated), (some, all) => tiles.replaceChildren(...(all ? [begin] : []), ...some.map(({ r, at }) => tile(r, at))));
  main.replaceChildren(news, find, tiles,
    h('div', { class: 'under' }, h('button', { type: 'button', onclick: () => file.click() }, 'Open MusicXML, MIDI or ABC'), file, h('button', { type: 'button', onclick: () => add(openPasted()) }, 'Paste ABC or links'),
      all.length > 1 && h('button', { type: 'button', onclick: () => paperBook(all) }, 'Print a book'),
      all.length > 0 && h('p', {}, 'Your tunes are only on this device. Share one to have a link that keeps a copy.')));
}

/* Tunes from files or the clipboard (open.js): one is opened, and more go on the list. */
async function add(got) {
  let said = '';
  try {
    const { tunes: added, news } = await got;
    if (added.length === 1) { await keep(added[0], news); return; }
    if (!added.length) return;
    for (const tune of added.reverse()) await tunes.put({ id: crypto.randomUUID(), tune, created: Date.now() });
    said = news;
  } catch (e) { said = e.message; }
  if (open) { told = said; location.hash = 'tunes'; } else list(await tunes.all().catch(() => []), said);
}

/* A tune that came from somewhere else, now one of theirs, and open. */
let told = '';            // to say once it is
async function keep(tune, news = '') {
  const rec = { id: crypto.randomUUID(), tune, created: Date.now() };
  told = news;
  await tunes.put(rec);
  location.hash = rec.id;
}

/* The editor on one of their tunes, or on a new one that isn't kept yet. */
function edit(rec, fresh = false) {
  document.body.classList.add('open');
  called(rec.tune);
  const status = h('p', { class: 'news', role: 'status' }, told), host = h('div');
  told = '';
  let timer = 0, last = Promise.resolve();
  const save = () => {
    clearTimeout(timer);
    if (!timer) return last;
    timer = 0;
    last = tunes.put(rec).then(() => {
      status.textContent = '';
      if (!fresh) return;
      fresh = false;
      if (open === me) history.replaceState(null, '', `#${rec.id}`);
      // Asks the browser not to clear them to make room. Firefox would ask the visitor.
      if (!/Firefox/.test(navigator.userAgent)) navigator.storage?.persist?.().catch(() => {});
    }, () => { status.textContent = 'This browser won’t keep the tune. Share it, and keep the link.'; });
    return last;
  };
  main.replaceChildren(status, host);
  const ed = editor(host, rec.tune, { simple: true, lead: [brand(), mine()], task: rec.task, changed: () => { called(rec.tune); clearTimeout(timer); timer = setTimeout(save, 400); } });
  const me = { save, destroy: ed.destroy };
  open = me;
}

/* from: who it's for, which the address goes on saying (link.js). */
function shared(tune, packed, from) {
  document.body.classList.add('open');
  called(tune);
  const host = h('div');
  main.replaceChildren(host);
  open = view(host, tune, { lead: [brand()], edit: () => keep(tune), from, present, chose: (as) => history.replaceState(null, '', `#t=${packed}${forPlayer(as)}`) });
}

/* Sight-reading, as the address says: a tune that's made up for them, and more like it. */
function reader(text) {
  document.body.classList.add('open');
  const host = h('div');
  main.replaceChildren(host);
  open = sight(host, { text, lead: [brand(), mine()], edit: keep, called });
}

/* An activity, from its link's text: a copy to write in, or if some have been written on this device already,
   those and a new one. */
function activity({ task, ...tune }, from, all) {
  const start = () => edit({ id: crypto.randomUUID(), ...begun(sized(tune, task), task), from, created: Date.now() }, true);
  if (!all.length) { start(); return; }
  document.body.classList.remove('open');
  called(tune);
  const news = h('p', { class: 'news', role: 'status' }), tile = tiler(all, news);
  main.replaceChildren(news, h('h2', {}, tune.title || 'Untitled'), task.ask && h('p', { class: 'ns-ask' }, task.ask),
    h('ul', { class: 'tiles' }, h('li', { class: 'begin' }, plus(start, 'Start a new one')), all.sort((a, b) => b.updated - a.updated).map((r) => tile(r, undefined, r.tune.composer || r.tune.title || 'Untitled', r.tune.composer ? r.tune.title : ''))));
}

let turn = 0;
async function route() {
  const me = ++turn, was = open, at = location.hash.slice(1);
  open = null;
  if (was) { was.destroy(); await was.save?.(); }
  if (at.startsWith('t=')) {
    const [packed, who] = split(at.slice(2)), from = `t=${packed}`, tune = await unpack(packed).catch(() => null);
    const some = tune?.task ? (await tunes.all().catch(() => [])).filter((r) => r.from === from) : [];
    if (me !== turn) return;
    if (tune) { if (tune.task) activity(tune, from, some); else shared(tune, packed, who); return; }
  }
  if (/^read(&|$)/.test(at)) { reader(at); return; }
  const all = await tunes.all().catch(() => []), rec = all.find((r) => r.id === at), [, start] = at.match(/^new-(\w+)$/) || [];
  if (me !== turn) return;
  if (rec) edit(rec);
  else if (at === 'new' || at === 'rhythm' || Object.hasOwn(STARTS, start) || (!at && !all.length)) edit({ id: crypto.randomUUID(), tune: start ? startFor(start) : at === 'rhythm' ? newRhythm() : newTune({ key: 0 }), created: Date.now() }, true);
  else { list(all, at.startsWith('t=') ? 'That link can’t be opened. Part of it may be missing, so ask for it again.' : told); told = ''; }
}

welcome(add, () => !open);
addEventListener('hashchange', route);
addEventListener('pagehide', () => open?.save?.());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') open?.save?.(); });
route();
