/* The tunes in Notation Station that Kyle has put with a planner song (studio/notation/folders.js): links
   beside the song in the planner and Lists, a mark on its cards in a deck, which also puts one with it,
   and what the Tune widget plays (tunes.js). They're on this device, and come from his others by the
   studio's sync, behind the same sign-in: where that can't be reached there are no links or marks. The store
   is only ever opened with its sync, which has to know when it's a new one (studio/notation/sync.js). */

import { el } from './ui.js';
import { normName } from './plans.js';
import { useTunes } from './widgets.js';

const key = (category, name) => normName(category) + '\n' + normName(name);
const titleOf = (r) => r.tune.title || 'Untitled';
let list = [];                             // [{ id, tune, song, folder }], by title
let by = new Map();                        // key -> those of them with that song
let store = null, begun = null;

async function load() {
  list = (await store.all()).sort((a, b) => titleOf(a).localeCompare(titleOf(b), undefined, { numeric: true }));
  by = new Map();
  for (const r of list) {
    if (!r.song) continue;
    const k = key(r.song.category, r.song.name);
    by.set(k, [...(by.get(k) || []), r]);
  }
  for (const s of document.querySelectorAll('.pieces')) fill(s);
  for (const s of document.querySelectorAll('.tune-mark')) mark(s);
}

const begin = () => (begun ||= (async () => {
  const { sync } = await import('/studio/notation/sync.js');
  store = await import('/notation/store.js');
  await load();
  sync.onPulled(load);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') load(); });
  sync.start();
})().catch(() => { /* not signed in, or offline */ }));

const link = (r) => el('a', { href: '/studio/notation/#' + r.id, target: '_blank', rel: 'noopener', draggable: 'false',
  title: titleOf(r), 'aria-label': titleOf(r) + ', in Notation Station' }, '🎼');
const fill = (s) => s.replaceChildren(...(by.get(s.dataset.song) || []).map(link));

/** Links to a song's tunes, put in as they're found. */
export function pieces(category, name) {
  const s = el('span', { class: 'pieces', 'data-song': key(category, name) });
  fill(s);
  begin();
  return s;
}

function mark(s) {
  const has = by.get(s.dataset.song) || [];
  s.hidden = !store;
  s.classList.toggle('on', has.length > 0);
  s.textContent = has.length ? '🎼' : '♪';
  s.title = has.length ? 'Tune: ' + has.map(titleOf).join(', ') : 'No tune';
  s.setAttribute('aria-label', s.title);
}

/** On a song's card: whether it has a tune. A tap picks which. */
export function tuneMark(song) {
  const s = el('span', { class: 'tune-mark', role: 'button', 'data-song': key(song.category, song.name),
    onclick: (e) => { e.stopPropagation(); choose(song); } });
  mark(s);
  begin();
  return s;
}

/** Every tune, those of a song first: { mine, rest }. */
export async function tunesFor(song) {
  await begin();
  const mine = (song && by.get(key(song.category, song.name))) || [];
  return { mine, rest: list.filter((r) => !mine.includes(r)) };
}

/** Asks which tunes are a song's, and puts them with it. */
async function choose(song) {
  const { mine, rest } = await tunesFor(song);
  const on = new Set(mine);
  const ul = el('ul', { class: 'tune-list' });
  const find = el('input', { type: 'search', class: 'pics-find', placeholder: '🔎', 'aria-label': 'Search' });
  const like = (r) => normName(titleOf(r)) === normName(song.name);
  // A tune with the song's name is most likely the one.
  const all = [...mine, ...rest.filter(like), ...rest.filter((r) => !like(r))];
  const paint = () => {
    const q = normName(find.value);
    ul.replaceChildren(...all.filter((r) => normName(titleOf(r)).includes(q)).map((r) => el('li', {}, el('label', {},
      el('input', { type: 'checkbox', checked: on.has(r), onchange: (e) => { if (e.target.checked) on.add(r); else on.delete(r); } }),
      el('span', {}, titleOf(r)), r.song && !mine.includes(r) ? el('small', {}, r.song.name) : null), link(r))));
    if (!all.length) ul.append(el('li', {}, el('a', { href: '/studio/notation/', target: '_blank', rel: 'noopener' }, 'No tunes yet')));
  };
  find.addEventListener('input', paint);
  const box = el('div', { class: 'wg-names' });
  const done = async (save) => {
    box.remove();
    if (!save) return;
    for (const r of all) {
      if (on.has(r) === mine.includes(r)) continue;
      await store.file(r.id, { song: on.has(r) ? { category: song.category, name: song.name } : undefined });
    }
    await load();
  };
  box.append(el('div', { class: 'wg-names-box wg-dialog', role: 'dialog', 'aria-label': 'Tune for ' + song.name },
    el('h3', { class: 'tune-h' }, song.name), all.length > 8 ? find : null, ul,
    el('div', { class: 'wg-names-row' }, el('span', { class: 'spacer' }),
      el('button', { class: 'btn quiet', onclick: () => done(false) }, 'Cancel'),
      el('button', { class: 'btn', onclick: () => done(true) }, 'Done'))));
  box.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') done(false); });
  document.body.append(box);
  paint();
  (ul.querySelector('input') || find).focus();
}

// The Tune widget plays a tune as it is now, if it's here.
useTunes((id) => list.find((r) => r.id === id)?.tune);

/** A song has another name now: its tunes stay with it. */
export async function renamed(category, was, now) {
  await begin();
  for (const r of by.get(key(category, was)) || []) await store.file(r.id, { song: { category, name: now } });
  if (store) await load();
}
