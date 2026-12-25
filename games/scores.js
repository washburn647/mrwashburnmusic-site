/* Leaderboards, for the games and the Worker alike (scoresApi in worker/index.js; the games show
   them with board.js). A score carries three initials and an icon, nothing else: no names, no
   device or address. Initials are letters only, and never one of the rude words below.

   BOARDS: every board, its game (and the game's id, as in options.js), which way is better
   (high: Copy Cat's longest pattern, on a keyboard or the drums, Guess the Word's words in a
   row, Cat on a Wire's birds and Fish Finder's fish caught; low: Music Memory's fewest turns, Word Search's fewest seconds)
   and the scores it takes (anything else is turned away).
   Each board keeps TOP scores for today (Kyle's time zone, DAY_ZONE) and TOP of all time. */

import { CLEFS } from './cat-on-a-wire/notes.js';

export const TOP = 10;
export const DAY_ZONE = 'America/New_York';

const MEMORY_DECKS = ['instruments', 'listen', 'words'];
const MEMORY_SIZES = { easy: 3, medium: 6, hard: 10 };   // pairs

export const BOARDS = {
  'copy-cat-easy': { game: 'Copy Cat', gameId: 'copy-cat', name: 'Easy', order: 'high', min: 1, max: 500 },
  'copy-cat-medium': { game: 'Copy Cat', gameId: 'copy-cat', name: 'Medium', order: 'high', min: 1, max: 500 },
  'copy-cat-hard': { game: 'Copy Cat', gameId: 'copy-cat', name: 'Hard', order: 'high', min: 1, max: 500 },
  'copy-cat-drums-easy': { game: 'Copy Cat', gameId: 'copy-cat', name: 'Drums, Easy', order: 'high', min: 1, max: 500 },
  'copy-cat-drums-medium': { game: 'Copy Cat', gameId: 'copy-cat', name: 'Drums, Medium', order: 'high', min: 1, max: 500 },
  'copy-cat-drums-hard': { game: 'Copy Cat', gameId: 'copy-cat', name: 'Drums, Hard', order: 'high', min: 1, max: 500 },
};
const DECK_NAMES = { instruments: 'Instruments', listen: 'Listen', words: 'Music Words' };
for (const deck of MEMORY_DECKS) {
  for (const [size, pairs] of Object.entries(MEMORY_SIZES)) {
    BOARDS[`memory-${deck}-${size}`] = { game: 'Music Memory', gameId: 'memory', name: `${DECK_NAMES[deck]}, ${size[0].toUpperCase()}${size.slice(1)}`,
      order: 'low', min: pairs, max: 999 };
  }
}

const KIND_NAMES = { instrument: 'Instruments', term: 'Music Words', song: 'Songs' };
const SIZE_NAMES = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
for (const [kind, kindName] of Object.entries(KIND_NAMES)) {
  for (const [size, sizeName] of Object.entries(SIZE_NAMES)) {
    BOARDS[`word-search-${kind}-${size}`] = { game: 'Word Search', gameId: 'word-search', name: `${kindName}, ${sizeName}`, order: 'low', min: 3, max: 3600, time: true };
  }
}
for (const [level, name] of Object.entries(SIZE_NAMES)) {
  BOARDS[`guess-${level}`] = { game: 'Guess the Word', gameId: 'guess', name, order: 'high', min: 1, max: 500 };
}

for (const [clef, clefName] of Object.entries(CLEFS)) {
  for (const [level, name] of Object.entries(SIZE_NAMES)) {
    BOARDS[`cat-on-a-wire-${clef}-${level}`] = { game: 'Cat on a Wire', gameId: 'cat-on-a-wire', name: `${clefName}, ${name}`, order: 'high', min: 1, max: 9999 };
  }
}
BOARDS['cat-on-a-wire-super'] = { game: 'Cat on a Wire', gameId: 'cat-on-a-wire', name: 'Super Hard', order: 'high', min: 1, max: 9999 };
for (const [level, name] of Object.entries(SIZE_NAMES)) {
  BOARDS[`fish-finder-${level}`] = { game: 'Fish Finder', gameId: 'fish-finder', name, order: 'high', min: 1, max: 9999 };
}

/* The icons a player can pick for their score. */
export const ICONS = {
  cat: '🐱', dog: '🐶', fox: '🦊', frog: '🐸', panda: '🐼', lion: '🦁', unicorn: '🦄', dino: '🦖',
  octopus: '🐙', owl: '🦉', bee: '🐝', turtle: '🐢', penguin: '🐧', monkey: '🐵', guitar: '🎸', drum: '🥁',
  trumpet: '🎺', violin: '🎻', piano: '🎹', star: '⭐', rocket: '🚀', rainbow: '🌈', pizza: '🍕', soccer: '⚽',
};

/* Three-letter words that can't be initials: rude words, insults and slurs, each letter moved
   one on (A is written B, Z is written A), so the list doesn't read as the words themselves.
   To add one, move each letter one on and put it in. */
const NOPE = new Set(('BST BTT BAA CDI CVN DOU DPD DPL DSQ DVN DVO EBN EJD EJF EJL EJY ENO EZL GBH GBQ GBU GDL GDV GHU '
  + 'GLO GLV GSU GVD GVL GVR GVY HBZ IFM IPF KFX KJA LJM LLL LNT LOU LPL LVN LZL LZT OBA OHB OHH OHS OJH QFF QJT QPP '
  + 'QQQ QSO QTT QTZ QVT TFY TIU TMU TPC TQD TQL TVL TVY TYZ UJU USE UXU WBH XIS XOL XUG YYY').split(' '));
const shift = (s) => s.replace(/[A-Z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 65 + 1) % 26) + 65));
/* Longer ones, written the same way, that a word search's letters must never spell by chance. */
const NOPE_LONG = new Set(('BOVT BSTF CJUDI CPPC CPPAF CVUU DIJOL DPDL DSBQ DVOU EBNO EJDL EJMEP EPQF EPVDIF ESVH EVNC '
  + 'EZLF GBHH GBHHPU GBSU GVDL HPPL IFMM IPNP IPPLFS IPSOZ JEJPU KFSL LJLF LJMM NFUI NPSPO OBLFE OBAJ OJHH OJHHB '
  + 'OJHHFS OVEF QBLJ QFOJT QJTT QPPQ QPSO QSJDL SBQF SFUBSE TFYZ TIJU TLBOL TMVU TQJD TUVQJE UJUT UJUUZ USBNQ UVSE '
  + 'UXBU WBHJO XBOL XFFE XIPS XIPSF').split(' '));

/** Where a run of capitals spells a word from either list: [[start, length], …]. */
export function blocked(s) {
  const out = [];
  const t = shift(s);
  for (let i = 0; i < t.length; i++) {
    for (let n = 3; n <= 6 && i + n <= t.length; n++) {
      const w = t.slice(i, i + n);
      if (n === 3 ? NOPE.has(w) : NOPE_LONG.has(w)) out.push([i, n]);
    }
  }
  return out;
}

/** Whether one whole word (capitals) is on either list. */
export const rude = (w) => NOPE.has(shift(w)) || NOPE_LONG.has(shift(w));

/** Three initials, as they'll show (capitals), or null when they can't be used. */
export function initials(v) {
  const s = typeof v === 'string' ? v.trim().toUpperCase() : '';
  if (!/^[A-Z]{3}$/.test(s) || NOPE.has(shift(s))) return null;
  return s;
}

/** A score for a board, checked: { i, icon, s }, or what is wrong with it (a string). */
export function cleanScore(board, body) {
  const b = BOARDS[board];
  if (!b) return 'no such board';
  const i = initials(body?.initials);
  if (!i) return 'initials';
  const icon = typeof body?.icon === 'string' && Object.hasOwn(ICONS, body.icon) ? body.icon : null;
  if (!icon) return 'icon';
  const s = Number(body?.score);
  if (!Number.isInteger(s) || s < b.min || s > b.max) return 'score';
  return { i, icon, s };
}

/** A score as a board shows it: Word Search's seconds as minutes and seconds (1:05). */
export const scoreText = (board, s) => (BOARDS[board]?.time ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s));

/* Kyle's own scores go in as MRW with the piano, and show as Mr. Washburn with his face
   (lesson/faces/): the higher he is on the list, the happier. Only the Worker says a score is his
   (kyle on the entry): it came with his studio sign-in, or it was there before that was checked
   (KYLE_SINCE). Anyone else's MRW and piano are just that. */
export const KYLE_SINCE = Date.parse('2026-12-25T03:00:00Z');
export const kyleMark = (e) => e.i === 'MRW' && e.icon === 'piano';
export const isKyles = (e) => kyleMark(e) && (e.kyle === true || e.at < KYLE_SINCE);
const KYLE_FACES = ['excited', 'happy', 'calm'];
/** Who an entry shows as, k places down its list (0 first): { name, icon } or, Kyle's, { name, face }. */
export function shownAs(e, k) {
  if (e.kyle) return { name: 'Mr. Washburn', face: `/lesson/faces/${KYLE_FACES[k] || 'worried'}.webp` };
  return { name: e.i, icon: ICONS[e.icon] || '' };
}

/** Whether a is a better score than b on this board (a tie goes to the one there first). */
export const better = (board, a, b) => (BOARDS[board].order === 'low' ? a < b : a > b);

/** Where a score would land on a list (0 first), or -1 when the list is full of better or equal ones. */
export function placeOf(board, list, s) {
  const at = list.findIndex((e) => better(board, s, e.s));
  if (at >= 0) return at;
  return list.length < TOP ? list.length : -1;
}

/** Today in DAY_ZONE, as YYYY-MM-DD. */
export function today(now = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: DAY_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
