/* Leaderboards, for the games and the Worker alike (scoresApi in worker/index.js; the games show
   them with board.js). A score carries three initials and an icon, nothing else: no names, no
   device or address. Initials are letters only, and never one of the rude words below.

   BOARDS: every board, its game, which way is better (high: Copy Cat's longest pattern; low:
   Music Memory's fewest turns) and the scores it takes (anything else is turned away).
   Each board keeps TOP scores for today (Kyle's time zone, DAY_ZONE) and TOP of all time. */

export const TOP = 10;
export const DAY_ZONE = 'America/New_York';

const MEMORY_DECKS = ['instruments', 'listen', 'words'];
const MEMORY_SIZES = { easy: 3, medium: 6, hard: 10 };   // pairs

export const BOARDS = {
  'copy-cat-easy': { game: 'Copy Cat', name: 'Easy', order: 'high', min: 1, max: 500 },
  'copy-cat-medium': { game: 'Copy Cat', name: 'Medium', order: 'high', min: 1, max: 500 },
  'copy-cat-hard': { game: 'Copy Cat', name: 'Hard', order: 'high', min: 1, max: 500 },
};
const DECK_NAMES = { instruments: 'Instruments', listen: 'Listen', words: 'Music Words' };
for (const deck of MEMORY_DECKS) {
  for (const [size, pairs] of Object.entries(MEMORY_SIZES)) {
    BOARDS[`memory-${deck}-${size}`] = { game: 'Music Memory', name: `${DECK_NAMES[deck]}, ${size[0].toUpperCase()}${size.slice(1)}`,
      order: 'low', min: pairs, max: 999 };
  }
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
