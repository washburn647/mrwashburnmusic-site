/* Guess the Word's levels and the words each one asks, in order (guess.js plays them). Easy's
   words are the K–2 ones, six letters at most; Medium's and Hard's come first at their own level,
   then the level below's. */

import { WORDS } from '../words.js';

export const LEVELS = {
  easy: { id: 'easy', name: 'Easy', n: 1, sample: 'D_U_' },
  medium: { id: 'medium', name: 'Medium', n: 2, sample: 'P_A_O' },
  hard: { id: 'hard', name: 'Hard', n: 3, sample: 'X_L_P_O_E' },
};

function shuffled(list, random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** The words for a level, in the order they'll come: that level's first, then the one below, none
    twice; just the kinds given (Kyle's options), if any are. */
export function queue(level, random = Math.random, kinds = null) {
  const n = LEVELS[level].n;
  const words = kinds?.length ? WORDS.filter((x) => kinds.includes(x.kind)) : WORDS;
  const mine = words.filter((x) => x.level === n && (n > 1 || x.w.length <= 6));
  const below = n > 1 ? words.filter((x) => x.level === n - 1) : [];
  const seen = new Set();
  return [...shuffled(mine, random), ...shuffled(below, random)].filter((x) => !seen.has(x.w) && seen.add(x.w));
}
