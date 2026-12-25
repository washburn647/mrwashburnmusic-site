/* Fish Finder's notes: which ones the sub and the fish sing. Pure, for the options, the leaderboards
   and the tests.

   A fish is a step up or down from where the sub is (never the same note), and once it's caught its
   note is where the sub is. gaps: how far apart the two notes are, in half steps [least, most], for
   each place in turn (the last one goes on for good). scale: the notes a level uses. tall: how far a
   half step is on the screen, as a share of its height, so the closest notes still look apart.
   wait: how many seconds the fish waits for an answer, for each place in turn; after those
   it gets shorter and shorter, so no game goes on for good. */

export const LOW = 53, HIGH = 88, MIDDLE = 69;
export const SCHOOL = 8; // fish caught before they sing their song

const PENTATONIC = [0, 2, 4, 7, 9], MAJOR = [0, 2, 4, 5, 7, 9, 11], ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
export const LEVELS = {
  easy: { name: 'Easy', scale: PENTATONIC, gaps: [[9, 14], [7, 12], [5, 9], [4, 7], [3, 5], [2, 4]], tall: 0.022, wait: [15, 13, 12, 10], apart: 0.9 },
  medium: { name: 'Medium', scale: MAJOR, gaps: [[5, 9], [4, 7], [3, 5], [2, 4], [1, 3], [1, 2]], tall: 0.034, wait: [8, 7, 6, 5.5, 5], apart: 0.8 },
  hard: { name: 'Hard', scale: ALL, gaps: [[3, 5], [2, 3], [1, 2], [1, 1]], tall: 0.058, wait: [5, 4.5, 4, 3.5], apart: 0.65 },
};

const at = (list, stage) => list[Math.min(stage, list.length - 1)];
export const gapOf = (level, stage) => at(LEVELS[level].gaps, stage);
const PACE = { slower: 1.6, normal: 1, faster: 0.75 }; // Kyle's option
export const waitOf = (level, stage, pace = 'normal') => {
  const { wait } = LEVELS[level], more = Math.max(0, stage - wait.length + 1);
  return Math.max(1.2, at(wait, stage) * 0.85 ** more) * PACE[pace];
};
export const AIR_BACK = 4; // songs that give a bubble of air back: once through the sea, and then no more

/** The next fish's note, from the sub's: up or down is a fair toss wherever both fit, and never
    the same way more than three times running (ways: the last ones, 1 up, -1 down). */
export function nextNote(level, stage, from, ways = [], random = Math.random) {
  const { scale } = LEVELS[level], [least, most] = gapOf(level, stage);
  const reach = (way) => {
    const list = [];
    for (let gap = least; gap <= most; gap++) {
      const m = from + way * gap;
      if (m >= LOW && m <= HIGH && scale.includes(m % 12)) list.push(m);
    }
    return list;
  };
  const up = reach(1), down = reach(-1), last = ways.slice(-3);
  let way = random() < 0.5 ? 1 : -1;
  if (last.length === 3 && last.every((w) => w === last[0])) way = -last[0];
  if (!(way > 0 ? up : down).length) way = -way;
  const list = way > 0 ? up : down;
  return list[Math.floor(random() * list.length)];
}
