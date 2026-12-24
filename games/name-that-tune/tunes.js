/* Name That Tune's tunes: Copy Cat's songs (copy-cat/songs.js), and the ones Kyle adds in the
   studio from MusicXML files (/studio/tunes/). A tune is its name, a picture (an emoji), its
   speed (bpm, quarter notes), its notes ([midi, beats]; midi 0 is a rest) and how many of them
   Mookie plays first (open, its opening); and from, when it's from one of his tunes in Notation
   Station, for the studio (notation/from.js).
   What Kyle publishes is { off: [Copy Cat songs turned off], tunes: [his own, each on or off] },
   at /api/live/tunes.json (the Worker checks it with clean()); tunes.json is the repo's copy,
   which tools/pull_live.py brings up to date.
   A round asks a few tunes, each with the others it can be mixed up with (round()); Mookie
   plays its opening, and after a wrong pick more of it (heard()).
   Pure: the Worker and the tests import it too. */

import { SONGS } from '../copy-cat/songs.js';
import { cleanFrom } from '../../notation/from.js';

/** Copy Cat's songs, as tunes, each opening with its first phrase. */
export const BUILT_IN = SONGS.map((s) => ({ id: s.id, name: s.name, pic: s.pic, bpm: 115, open: s.phrases[0].length, notes: s.phrases.flat() }));

export const LIMITS = { tunes: 60, notes: 400, name: 60, pic: 16, bpm: [40, 220] };

/* Where the studio's Try leaves the tunes it's trying, for the game opened with ?try. */
export const TRY = 'tunes-try';

/* Each level: how many tunes to choose from, and how many notes of the opening Mookie plays first
   (all of it, without first). */
export const LEVELS = {
  easy: { id: 'easy', name: 'Easy', choices: 3 },
  medium: { id: 'medium', name: 'Medium', choices: 4 },
  hard: { id: 'hard', name: 'Hard', choices: 4, first: 4 },
};

const ID = /^[a-z0-9][a-z0-9-]{0,39}$/;
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** An id from a name: lower case, letters and numbers, hyphens between. */
export const slug = (name) => String(name).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '') || 'tune';

/** A picture: an emoji (no letters, numbers or marks of the keyboard), or the music note. */
export const cleanPic = (p) => (typeof p === 'string' && p.trim() && p.length <= LIMITS.pic && /^[^\x00-\x7f]+$/.test(p.trim()) ? p.trim() : '🎵');

/** One of Kyle's tunes made right, or null when it can't be (no id, name or notes). */
export function cleanTune(t) {
  if (!isObj(t)) return null;
  const id = typeof t.id === 'string' && ID.test(t.id) && !BUILT_IN.some((b) => b.id === t.id) ? t.id : null;
  const name = typeof t.name === 'string' ? t.name.replace(/\s+/g, ' ').trim().slice(0, LIMITS.name) : '';
  if (!id || !name || !Array.isArray(t.notes)) return null;
  const notes = [];
  for (const n of t.notes.slice(0, LIMITS.notes)) {
    if (!Array.isArray(n) || n.length !== 2) return null;
    const [m, b] = n;
    if (!Number.isInteger(m) || !(m === 0 || (m >= 21 && m <= 108))) return null;
    if (typeof b !== 'number' || !(b >= 1 / 16 && b <= 16)) return null;
    notes.push([m, Math.round(b * 1000) / 1000]);
  }
  if (notes.filter(([m]) => m).length < 3) return null;
  const bpm = typeof t.bpm === 'number' && Number.isFinite(t.bpm) ? clamp(Math.round(t.bpm), ...LIMITS.bpm) : 100;
  const open = Number.isInteger(t.open) ? clamp(t.open, 2, notes.length) : Math.min(8, notes.length);
  const from = cleanFrom(t.from);
  return { id, name, pic: cleanPic(t.pic), on: typeof t.on === 'boolean' ? t.on : true, bpm, open, notes, ...(from ? { from } : {}) };
}

/** What the studio publishes, made right, or why it can't be (a string). */
export function clean(raw) {
  if (!isObj(raw) || (raw.tunes != null && !Array.isArray(raw.tunes))) return 'not tunes';
  const off = Array.isArray(raw.off) ? [...new Set(raw.off.filter((id) => BUILT_IN.some((b) => b.id === id)))] : [];
  const list = raw.tunes || [];
  if (list.length > LIMITS.tunes) return 'too many tunes';
  const tunes = [];
  for (const [k, t] of list.entries()) {
    const c = cleanTune(t);
    if (!c) return `tune ${k + 1} isn't right`;
    if (tunes.some((x) => x.id === c.id)) return 'two tunes with one id';
    tunes.push(c);
  }
  return { off, tunes };
}

/** Every tune, Copy Cat's first, each with on (published: what clean() gives, or null). */
export function all(published) {
  const p = isObj(published) ? published : { off: [], tunes: [] };
  return [...BUILT_IN.map((t) => ({ ...t, on: !p.off.includes(t.id) })), ...p.tunes];
}

/** The tunes that are on. */
export const playing = (published) => all(published).filter((t) => t.on);

/* ---- A round ---- */

function shuffled(list, random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** count tunes (or all there are), each with its choices: it and others, as many as the level
    has (or all there are). */
export function round(level, tunes, count, random = Math.random) {
  const k = Math.min(LEVELS[level].choices, tunes.length);
  return shuffled(tunes, random).slice(0, Math.min(count, tunes.length)).map((tune) => ({
    tune,
    choices: shuffled([tune, ...shuffled(tunes.filter((x) => x !== tune), random).slice(0, k - 1)], random),
  }));
}

/** How many notes Mookie plays, after so many wrong picks: the opening (Hard: its first few),
    and another opening's worth after each one. */
export function heard(tune, level, misses = 0) {
  const first = Math.min(tune.open, LEVELS[level].first || tune.open);
  return Math.min(tune.notes.length, first + misses * tune.open);
}

/** Stars for a round: all right the first time, 3; all but one or two, 2; else 1. */
export const stars = (right, total) => (right === total ? 3 : right >= total - 2 ? 2 : 1);

/** The published tunes (or the repo's copy), made right: null for neither. */
export async function fetchTunes() {
  const get = (url) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const live = get('/api/live/tunes.json');
  const repo = get('/games/name-that-tune/tunes.json');
  const got = (await live) || (await repo);
  const c = got && clean(got);
  return c && typeof c === 'object' ? c : null;
}
