/* New and updated marks on the site's tiles: what Kyle's publishes brought in, and what he
   marked updated in the studio (/studio/fresh/). The Worker keeps them (Live's fresh* methods in
   worker/index.js, /api/live/fresh.json) as { stamps: { key: { kind, at } } }; each device decides
   for itself whether a tile shows its mark (fresh.js). Nothing about a visitor is sent anywhere.
   A key names a tile: place:<id> (the homepage's places), game:<id> (the games page) or
   video:<id> (Song Videos). Pure: the Worker and the tests import it too. */

export const KEY = /^(place|game|video):[a-z0-9-]{1,40}$/;
export const KINDS = ['new', 'updated'];
export const DAYS = 30;   // a mark shows this long after it was made, at most
const DAY = 24 * 3600 * 1000;
const MAX = 400;

const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

/** The marks that are right and still showing, newest first. */
export function cleanStamps(raw, now = Date.now()) {
  const src = isObj(raw) && isObj(raw.stamps) ? raw.stamps : {};
  const list = Object.entries(src)
    .filter(([k, s]) => KEY.test(k) && isObj(s) && KINDS.includes(s.kind) && Number.isFinite(s.at) && s.at <= now + DAY && now - s.at < DAYS * DAY)
    .sort((a, b) => b[1].at - a[1].at)
    .slice(0, MAX);
  return { stamps: Object.fromEntries(list.map(([k, s]) => [k, { kind: s.kind, at: Math.round(s.at) }])) };
}

/** data with each change made: { key, kind } marks it (kind 'new' or 'updated'), kind null takes its mark off. */
export function applyStamps(data, changes, now = Date.now()) {
  const out = cleanStamps(data, now);
  for (const c of changes) {
    if (!isObj(c) || !KEY.test(c.key)) continue;
    if (c.kind === null) delete out.stamps[c.key];
    else if (KINDS.includes(c.kind)) out.stamps[c.key] = { kind: c.kind, at: now };
  }
  return cleanStamps(out, now);
}

/* ---- What a publish brought in ---- */

const videoIds = (d) => (isObj(d) && Array.isArray(d.categories) ? d.categories : [])
  .flatMap((c) => (isObj(c) && Array.isArray(c.items) ? c.items : []))
  .filter((it) => isObj(it) && typeof it.id === 'string' && !it.hidden).map((it) => it.id);

const playableGames = (d) => Object.entries(isObj(d) ? d : {}).filter(([, o]) => isObj(o) && o.on !== false && !o.soon).map(([id]) => id);

const openPlaces = (d) => (isObj(d) && Array.isArray(d.places) ? d.places : [])
  .filter((p) => isObj(p) && typeof p.id === 'string' && p.href && p.tag !== 'soon').map((p) => p.id);

/** The tiles a publish (name: 'videos', 'game-options' or 'home') opened that weren't open in
    what was published before (null: nothing was, and there's nothing to compare). Videos and
    games new inside mark their place on the homepage too. */
export function arrivals(name, before, after) {
  if (!before) return [];
  const fresh = (f) => { const was = new Set(f(before)); return f(after).filter((id) => !was.has(id)); };
  if (name === 'videos') { const n = fresh(videoIds); return n.length ? [...n.map((id) => `video:${id}`), 'place:videos'] : []; }
  if (name === 'game-options') { const n = fresh(playableGames); return n.length ? [...n.map((id) => `game:${id}`), 'place:games'] : []; }
  if (name === 'home') return fresh(openPlaces).map((id) => `place:${id}`);
  return [];
}
