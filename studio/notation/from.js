/* "From Notation Station" in the studio's other tools (Old Time Corner, Name That Tune, Hall of
   Fame, Lesson pages). pickTune() asks which tune and gives it as a MusicXML file, as if Kyle had
   chosen one, so a tool takes it the way it takes any. The file has two things more: tune (the tune
   itself, notation/tune.js) and from (which tune, and which version of it: notation/from.js),
   for the tool to keep with the music. origin() then links back to the tune, and shows Update once
   he has changed it; live() is anything else that depends on the tune as it is now. */
import { h } from '../dom.js';
import * as tunes from '/notation/store.js';
import { toXML } from '/notation/xml.js';
import { inShort } from '/notation/staves.js';
import { sameTune } from '/notation/from.js';
import { finder } from '/notation/search.js';
import { sync } from './sync.js';

let list = null;                  // Kyle's tunes, the last one changed first
let refill = () => {};            // the picker's list, while it's open
const fills = new WeakMap();      // each live() on the page: puts in what it shows

async function load() {
  list = (await tunes.all().catch(() => [])).sort((a, b) => b.updated - a.updated);
  refill();
  for (const el of document.querySelectorAll('.from-ns')) fills.get(el)?.();
}
/* Once a tool needs them: the tunes on this device, then the latest from the others. */
let begun = null;
const begin = () => (begun ||= load().then(() => {
  sync.onPulled(load);
  sync.onStatus(() => { if (!list.length) refill(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') load(); });
  sync.start();
}));

const fromOf = (r) => `${r.id}.${r.updated}`;
/** Has the tune changed since this came from it? */
export const isNewer = (r, from) => r.updated > Number(from.split('.')[1]);
const find = (from) => list?.find((r) => sameTune(fromOf(r), from));
const fileOf = (r) => Object.assign(new File([toXML(r.tune, { tabs: false })], `${r.tune.title || 'Untitled'}.musicxml`, { type: 'application/vnd.recordare.musicxml+xml' }), { from: fromOf(r), tune: r.tune });

/** The tune with this id as its file, or undefined. */
export async function tuneFile(id) {
  await begin();
  const r = list.find((x) => x.id === id);
  return r && fileOf(r);
}

/** Asks which tune. Resolves with its file, or null. */
export async function pickTune() {
  await begin();
  return new Promise((resolve) => {
    const name = h('h2', { class: 'grow' }, 'Notation Station');
    const search = h('input', { type: 'search', class: 'search', placeholder: 'Search', 'aria-label': 'Search', oninput: () => refill() });
    const ul = h('ul', { class: 'sheets' });
    let got = null;
    const dlg = h('dialog', { class: 'pickdlg', 'aria-label': 'Notation Station', onclose: () => { dlg.remove(); refill = () => {}; resolve(got); }, onclick: (e) => { if (e.target === dlg) dlg.close(); } },
      h('div', { class: 'bar' }, name, search, h('button', { onclick: () => dlg.close() }, 'Cancel')), ul);
    refill = () => {
      const found = finder(search.value);
      name.hidden = !(search.hidden = list.length < 9);
      ul.replaceChildren(...(list.length ? list.filter((r) => found(r.tune)).map((r) => h('li', {},
        h('a', { href: '#', onclick: (e) => { e.preventDefault(); got = fileOf(r); dlg.close(); } },
          h('span', {}, r.tune.title || 'Untitled'), h('small', {}, inShort(r.tune).replaceAll(' ', '\u00a0')))))
        : [h('li', {}, sync.getStatus() === 'syncing' ? 'Loading…' : h('a', { href: '/studio/notation/' }, 'No tunes yet'))]));
    };
    refill();
    document.body.append(dlg);
    dlg.showModal();
    sync.syncNow();
  });
}

/** What show(r) gives for the tune some music came from (from), put in again whenever Kyle's tunes
    change; nothing while it isn't here. r is its record (notation/store.js). */
export function live(from, show) {
  const el = h('span', { class: 'from-ns' });
  const fill = () => { const r = find(from); el.replaceChildren(...(r ? [show(r)].flat().filter(Boolean) : [])); };
  fills.set(el, fill);
  fill();
  begin();
  return el;
}

/** For music that came from a tune: a link to it, and Update once it has changed since, which
    calls again(file) with it as it is now. */
export const origin = (from, again) => live(from, (r) => [
  h('a', { href: `/studio/notation/#${r.id}`, target: '_blank', rel: 'noopener', title: 'In Notation Station' }, 'Edit the tune ↗'),
  isNewer(r, from) && h('button', { onclick: () => again(fileOf(r)) }, 'Update')]);
