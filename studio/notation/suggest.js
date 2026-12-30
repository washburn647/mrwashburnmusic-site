/* A tune to write next, over Kyle's list: a song of the planner's in rotation that has no tune put with it
   (folders.js), or a tune of the Old Time Corner's with no sheet music, which has one here once there's one with
   its title. Skip puts it behind all the others, on this device; Remove takes it out for good, on all of them
   (passed, in sync.js), till it's put back. The plan and the Old Time Corner are only read. */
import { h } from '../dom.js';
import * as tunes from '/notation/store.js';
import { newTune } from '/notation/tune.js';
import { newRhythm } from '/notation/staves.js';
import { recall, remember } from '/notation/parts.js';
import { normName } from '/class/plans.js';
import { passed } from './sync.js';
import { readPlan, oldTimeTunes, ask } from './folders.js';

const SKIPPED = 'studio-notation-skipped';
const keyOf = ({ song, oldtime }) => (song ? `s ${normName(song.category)}/${normName(song.name)}` : `o ${oldtime}`);
const nameOf = ({ song, title }) => (song ? song.name : title);
const placeOf = ({ song }) => (song ? song.category : 'Old Time Corner');
/* Mixes them up, the same way on each device and each time. */
const mixed = (text) => { let x = 2166136261; for (const c of text) x = Math.imul(x ^ c.codePointAt(0), 16777619); x = Math.imul(x ^ (x >>> 15), 2246822519); return (x ^ (x >>> 13)) >>> 0; };

/** What there is to write, the next first. plan: a year's, or null; old: the Old Time Corner's tunes; all: Kyle's here;
    gone: those removed; skipped: { key: when }. Each is { song } or { oldtime: its id, title }. */
export function toWrite(plan, old, all, gone, skipped) {
  const has = new Set([...all.filter((r) => r.song), ...gone].map(keyOf)), titles = new Set(all.map((r) => normName(r.tune.title)));
  return [
    ...(plan ? plan.categories.flatMap((category) => (plan.catalog[category] || []).filter((s) => s.name && !s.shelf).map((s) => ({ song: { category, name: s.name } }))) : []),
    ...old.filter((t) => t.title && !t.score && !t.from && !titles.has(normName(t.title))).map((t) => ({ oldtime: t.id, title: t.title })),
  ].map((x) => ({ x, key: keyOf(x) })).filter(({ key }) => !has.has(key))
    .sort((a, b) => (skipped[a.key] || 0) - (skipped[b.key] || 0) || mixed(a.key) - mixed(b.key)).map(({ x }) => x);
}

const skips = () => { try { return JSON.parse(recall(SKIPPED)) || {}; } catch { return {}; } };
let plan = null;                  // as last read, to show at once

/** The next one, for the top of the list. all: Kyle's tunes; start(tune, song) begins one; changed() once a tune here is put with a song. */
export function suggestion(all, { start, changed }) {
  const el = h('div', { class: 'nt-next', role: 'group', 'aria-label': 'Tune to write next' });
  let old = [];
  async function fill() {
    const gone = await passed.all(), next = toWrite(plan, old, all, gone, skips())[0];
    const back = gone.length > 0 && h('button', { class: 'nt-back', onclick: async () => { await putBack(); fill(); } }, `Removed (${gone.length})`);
    if (!next) { el.replaceChildren(...(back ? [back] : [])); return; }
    const title = nameOf(next), { song } = next;
    // One that's here already and isn't any song's is most likely the one.
    const here = song && all.find((r) => !r.song && normName(r.tune.title) === normName(title));
    const begin = (tune) => start(Object.assign(tune, { title }), song);
    el.replaceChildren(...[
      h('h2', {}, `${song ? '🗓️' : '🎻'} ${title}`), h('small', {}, placeOf(next)),
      h('div', {},
        here && h('button', { class: 'primary', onclick: async () => { await tunes.file(here.id, { song }); changed(); } }, 'Use the one here'),
        h('button', { class: here ? '' : 'primary', onclick: () => begin(newTune()) }, 'Write it'),
        song && h('button', { onclick: () => begin(newRhythm()) }, 'Just the rhythm'),
        h('button', { onclick: () => { remember(SKIPPED, JSON.stringify({ ...skips(), [keyOf(next)]: Date.now() })); fill(); } }, 'Skip'),
        h('button', { onclick: async (e) => { e.currentTarget.disabled = true; await passed.put({ id: crypto.randomUUID(), ...next }); fill(); } }, 'Remove'),
        back)]);
  }
  // Both are read before anything's shown, so it doesn't change as he reaches for it; without one, the other's.
  Promise.all([readPlan().then((p) => { plan = p; }, () => {}), oldTimeTunes().then((l) => { old = l; }, () => {})]).then(fill);
  return el;
}

/* The ones removed, to put back. */
const putBack = async () => {
  const gone = (await passed.all()).sort((a, b) => b.updated - a.updated);
  return ask('Removed', (done, close) => [h('h2', {}, 'Removed'),
    h('ul', { class: 'nt-pick' }, gone.map((r) => {
      const li = h('li', {}, h('div', {}, h('span', {}, nameOf(r)), h('small', {}, placeOf(r)),
        h('button', { 'aria-label': `Put back ${nameOf(r)}`, onclick: async () => { await passed.remove(r.id); li.remove(); } }, 'Put back')));
      return li;
    })),
    h('div', { class: 'bar' }, h('span', { class: 'grow' }), h('button', { class: 'primary', onclick: close }, 'Done'))]);
};
