/* Game options: what Kyle sets for each game in the studio (/studio/game-options/). Whether it's
   on the games page to play, there as coming soon or not there at all, what it offers
   (keyboards, drums, decks, sizes, levels, clefs, places, kinds of words and questions), how hard
   it is (fish, tries, Mookie's speed, questions in a round) and whether it has its leaderboards.
   "Publish to site" puts them on /api/live/game-options.json (liveApi in worker/index.js checks
   them with clean()); games/options.json is the repo's copy, which tools/pull_live.py brings up
   to date. A game reads its own with load(id) and plays by them; an option that is missing or not
   right is its default. The studio's Try opens a game with ?try, and then it plays by the options
   the studio left on this device (TRY) instead, and sends no scores.
   Pure: the Worker and the tests import it too. */

import { SONGS } from './copy-cat/songs.js';
import * as WIRE from './cat-on-a-wire/notes.js';
import * as FINDER from './fish-finder/levels.js';

const LEVELS = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const PACE = { slower: 'Slower', normal: 'Normal', faster: 'Faster' };
const names = (list) => Object.fromEntries(list.map((s) => [s.id, s.name]));

/* Each game's options, in the order the studio shows them (and the games page). A game is on (to
   play), coming soon (on, and soon: its card, not yet to play) or off. `soon` starts one as
   coming soon; one that isn't ready yet (`ready: false`) is only ever coming soon or off.
   - set: which of items are on, { id: true | false }; at least one, unless `none`. `value` lists
     the ones on at first (all of them, without it).
   - number: a whole number from min to max. numbers: one for each of items.
   - choice: one of items. switch: on or off. */
export const GAMES = [
  { id: 'copy-cat', name: 'Copy Cat', fields: [
    { key: 'keyboards', type: 'set', name: 'Keyboards', items: LEVELS },
    { key: 'modes', type: 'set', name: 'Ways to play', items: { marathon: 'Marathon', songs: 'Songs', drums: 'Drums' } },
    { key: 'songs', type: 'set', name: 'Songs', items: names(SONGS) },
    { key: 'drums', type: 'set', name: 'Drums', items: LEVELS },
    { key: 'fish', type: 'number', name: 'Fish', min: 1, max: 5, value: 3 },
    { key: 'speed', type: 'choice', name: 'Mookie plays', items: PACE, value: 'normal' },
    { key: 'glow', type: 'set', name: 'Keys light up', items: LEVELS, value: ['easy'], none: true },
    { key: 'rhythm', type: 'set', name: 'Rhythm shows', items: LEVELS, value: ['easy'], none: true },
    { key: 'board', type: 'switch', name: 'Leaderboards', value: true },
  ] },
  { id: 'memory', name: 'Music Memory', fields: [
    { key: 'decks', type: 'set', name: 'Decks', items: { instruments: 'Instruments', listen: 'Listen', words: 'Music Words' } },
    { key: 'sizes', type: 'set', name: 'Sizes', items: LEVELS },
    { key: 'board', type: 'switch', name: 'Leaderboards', value: true },
  ] },
  { id: 'word-search', name: 'Word Search', fields: [
    { key: 'kinds', type: 'set', name: 'Words', items: { instrument: 'Instruments', term: 'Music Words', song: 'Songs' } },
    { key: 'sizes', type: 'set', name: 'Sizes', items: LEVELS },
    { key: 'diagonal', type: 'set', name: 'Diagonal words', items: LEVELS, value: ['hard'], none: true },
    { key: 'board', type: 'switch', name: 'Leaderboards', value: true },
  ] },
  { id: 'guess', name: 'Guess the Word', fields: [
    { key: 'levels', type: 'set', name: 'Levels', items: LEVELS },
    { key: 'kinds', type: 'set', name: 'Words', items: { instrument: 'Instruments', term: 'Music Words', song: 'Songs' } },
    { key: 'tries', type: 'number', name: 'Tries', min: 3, max: 10, value: 6 },
    { key: 'board', type: 'switch', name: 'Leaderboards', value: true },
  ] },
  { id: 'cat-on-a-wire', name: 'Cat on a Wire', fields: [
    { key: 'levels', type: 'set', name: 'Levels', items: Object.fromEntries(Object.entries(WIRE.LEVELS).map(([id, L]) => [id, L.name])) },
    { key: 'clefs', type: 'set', name: 'Clefs', items: WIRE.CLEFS },
    { key: 'places', type: 'set', name: 'Places', items: WIRE.PLACE_NAMES },
    { key: 'songs', type: 'set', name: 'Tunes', items: names(WIRE.SONGS) },
    { key: 'fish', type: 'number', name: 'Fish', min: 1, max: 5, value: 3 },
    { key: 'speed', type: 'choice', name: 'Mookie runs', items: PACE, value: 'normal' },
    { key: 'board', type: 'switch', name: 'Leaderboards', value: true },
  ] },
  { id: 'fish-finder', name: 'Fish Finder', fields: [
    { key: 'levels', type: 'set', name: 'Levels', items: Object.fromEntries(Object.entries(FINDER.LEVELS).map(([id, L]) => [id, L.name])) },
    { key: 'air', type: 'number', name: 'Bubbles of air', min: 1, max: 5, value: 3 },
    { key: 'speed', type: 'choice', name: 'The fish swim off', items: PACE, value: 'normal' },
    { key: 'board', type: 'switch', name: 'Leaderboards', value: true },
  ] },
  { id: 'trivia', name: 'Trivia', fields: [
    { key: 'levels', type: 'set', name: 'Levels', items: LEVELS },
    { key: 'types', type: 'set', name: 'Questions', items: {
      ear: 'Which instrument is this?', compare: 'Which is faster, louder, higher?', count: 'How many beats?',
      rhythm: 'Which rhythm?', song: 'Which song has…?', family: 'Which one has strings?',
      symbol: 'Which symbol means…?', term: 'Which word means…?' } },
    { key: 'count', type: 'numbers', name: 'Questions in a round', items: LEVELS, min: 3, max: 12, value: { easy: 6, medium: 7, hard: 8 } },
  ] },
  { id: 'name-that-tune', name: 'Name That Tune', soon: true, fields: [
    { key: 'levels', type: 'set', name: 'Levels', items: LEVELS },
    { key: 'count', type: 'numbers', name: 'Songs in a round', items: LEVELS, min: 3, max: 12, value: { easy: 5, medium: 6, hard: 6 } },
  ] },
  { id: 'conductor', name: 'Conductor', ready: false, fields: [] },
];

/* How long Mookie takes over each note (or beat, on his drums) for each of Copy Cat's speeds, and
   from bird to bird for each of Cat on a Wire's. */
export const SPEEDS = { slower: 1.3, normal: 1, faster: 0.8 };

export const TRY = 'game-options-try';

const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const whole = (v, f) => (typeof v === 'number' && Number.isFinite(v) ? clamp(Math.round(v), f.min, f.max) : null);

function first(f) {
  if (f.type === 'set') return Object.fromEntries(Object.keys(f.items).map((id) => [id, f.value ? f.value.includes(id) : true]));
  if (f.type === 'numbers') return { ...f.value };
  return f.value;
}

function valueOf(f, v) {
  switch (f.type) {
    case 'switch': return typeof v === 'boolean' ? v : f.value;
    case 'number': return whole(v, f) ?? f.value;
    case 'choice': return typeof v === 'string' && Object.hasOwn(f.items, v) ? v : f.value;
    case 'numbers': return Object.fromEntries(Object.keys(f.items).map((id) => [id, whole(isObj(v) ? v[id] : null, f) ?? f.value[id]]));
    case 'set': {
      const at = first(f);
      const out = Object.fromEntries(Object.keys(f.items).map((id) => [id, isObj(v) && typeof v[id] === 'boolean' ? v[id] : at[id]]));
      return f.none || Object.values(out).some(Boolean) ? out : at;
    }
    default: return undefined;
  }
}

/** Every game's options, each filled in from raw where it's right and from the defaults where not. */
export function complete(raw) {
  const src = isObj(raw) ? raw : {};
  const out = {};
  for (const g of GAMES) {
    const o = isObj(src[g.id]) ? src[g.id] : {};
    out[g.id] = { on: typeof o.on === 'boolean' ? o.on : true, soon: g.ready === false || (typeof o.soon === 'boolean' ? o.soon : !!g.soon) };
    for (const f of g.fields) out[g.id][f.key] = valueOf(f, o[f.key]);
  }
  return out;
}

/** What the studio publishes, made right (complete), or why not. */
export function clean(raw) {
  if (!isObj(raw) || !GAMES.some((g) => isObj(raw[g.id]))) return 'no games';
  return complete(raw);
}

/** Whether a game is there to play: on, and not coming soon. */
export const playable = (o) => !!o?.on && !o.soon;

/** The games whose leaderboards are off: turned off, or the game itself isn't there to play. */
export const boardsOff = (opts) => GAMES.filter((g) => g.fields.some((f) => f.key === 'board') && (!playable(opts[g.id]) || !opts[g.id].board)).map((g) => g.id);

/** The ids of a set that are on, in its order. */
export const onIds = (set) => Object.keys(set).filter((id) => set[id]);

/** What is published (or, if nothing is, the repo's copy), as it comes: null for neither. */
export async function fetchSite() {
  const get = (url) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const live = get('/api/live/game-options.json');
  const repo = get('/games/options.json');
  return (await live) || (await repo);
}

let loading = null;
/** Every game's options, as the games play them (complete). Too slow to come: the defaults. */
export function loadAll() {
  if (loading) return loading;
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('try')) {
    let kept = null;
    try { kept = JSON.parse(localStorage.getItem(TRY)); } catch { /* none */ }
    if (isObj(kept)) {
      const all = complete(kept);
      for (const o of Object.values(all)) o.try = true;
      return (loading = Promise.resolve(all));
    }
  }
  const late = new Promise((done) => { setTimeout(done, 4000, null); });
  loading = Promise.race([fetchSite(), late]).then(complete, () => complete());
  return loading;
}

/** One game's options. */
export const load = (id) => loadAll().then((all) => all[id]);
