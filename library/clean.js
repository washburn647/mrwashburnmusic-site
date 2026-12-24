/* The Music Library's list, as the studio publishes it (/studio/library/ → /api/live/library.json)
   and the Worker checks it (cleanLibrary). Shelves in their order, then tracks in their order;
   a shelf shows its tracks in the tracks' order, and an empty one isn't shown.
   A track's file is one of the repo's (library/audio/<name>.mp3) or one Kyle uploaded from the
   studio (/api/live/library/<id>.mp3). Only free licenses: public domain, CC0, CC BY, CC BY-SA.
   passed: the ids of recordings waiting in new.json that Kyle doesn't want; the nightly backup
   (tools/pull_live.py) takes them out of the repo. */

export const SHELF = /^[a-z0-9-]{1,40}$/;
export const TRACK = /^[a-z0-9-]{1,80}$/;
export const UPLOAD = /^[0-9a-f]{16,32}$/;
const MAX_PASSED = 1000;
export const LICENSE = /^(public domain|CC0|CC BY(-SA)? \d(\.\d)?)$/;
const REPO_FILE = /^[\w-]+\.mp3$/;
const LIVE_FILE = /^\/api\/live\/library\/([0-9a-f]{16,32})\.mp3$/;
const COLOR = /^#[0-9A-Fa-f]{6}$/;

/* The upload id a file names, or null when it's one of the repo's. */
export function uploadOf(file) {
  const m = LIVE_FILE.exec(file || '');
  return m ? m[1] : null;
}

/* Where the page plays a track from (the page is /library/). */
export const audioSrc = (file) => (uploadOf(file) ? file : `audio/${file}`);

function https(raw) {
  let u;
  try { u = new URL(String(raw || '').trim()); } catch { return null; }
  return u.protocol === 'https:' && !u.username && !u.password ? u.href : null;
}

/* The cleaned list, or what is wrong with it. */
export function cleanLibrary(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.shelves) || !data.shelves.length) return 'no shelves';
  if (!Array.isArray(data.tracks) || !data.tracks.length) return 'no tracks';
  if (data.shelves.length > 40) return 'too many shelves';
  if (data.tracks.length > 1000) return 'too many tracks';
  const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const shelves = [];
  const shelfIds = new Set();
  for (const s of data.shelves) {
    if (!s || typeof s !== 'object' || !SHELF.test(s.id) || shelfIds.has(s.id)) return 'bad shelf id';
    const name = str(s.name, 40);
    if (!name) return 'a shelf has no name';
    const o = { id: s.id, name };
    if (COLOR.test(s.color || '')) o.color = s.color;
    shelfIds.add(s.id);
    shelves.push(o);
  }
  const tracks = [];
  const ids = new Set();
  for (const t of data.tracks) {
    if (!t || typeof t !== 'object' || !TRACK.test(t.id) || ids.has(t.id)) return 'bad track id';
    ids.add(t.id);
    const title = str(t.title, 120);
    if (!title) return 'a track has no title';
    const file = str(t.file, 80);
    if (!REPO_FILE.test(file) && !uploadOf(file)) return `no recording: ${title}`;
    const composer = str(t.composer, 80);
    const by = str(t.by, 160);
    if (!composer) return `no composer: ${title}`;
    if (!by) return `no performer: ${title}`;
    const license = str(t.license, 20);
    if (!LICENSE.test(license)) return `not a free license: ${title}`;
    const source = https(t.source);
    if (!source) return `no source link: ${title}`;
    const secs = Math.round(Number(t.secs));
    if (!(secs > 0 && secs < 24 * 3600)) return `no length: ${title}`;
    const on = [...new Set(Array.isArray(t.shelves) ? t.shelves : [])].filter((id) => shelfIds.has(id));
    if (!on.length) return `not on a shelf: ${title}`;
    const o = { id: t.id, file, title, composer, by, license, source };
    const era = str(t.era, 30);
    if (era) o.era = era;
    o.shelves = on;
    o.secs = secs;
    tracks.push(o);
  }
  const passed = [...new Set(Array.isArray(data.passed) ? data.passed : [])]
    .filter((id) => typeof id === 'string' && TRACK.test(id) && !ids.has(id)).slice(0, MAX_PASSED);
  return passed.length ? { shelves, tracks, passed } : { shelves, tracks };
}
