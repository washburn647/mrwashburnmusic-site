/* Word Search's grids: the words placed at random (across and down; Hard on the diagonals too),
   every other square filled with a letter. Each word is in the grid just once, and the letters
   never spell one of scores.js's blocked words by chance. */

import { blocked } from '../scores.js';
import { wordsOf, pickWords } from '../words.js';

export const SIZES = {
  easy: { id: 'easy', name: 'Easy', n: 6, words: 4, level: 1, diagonal: false },
  medium: { id: 'medium', name: 'Medium', n: 8, words: 6, level: 2, diagonal: false },
  hard: { id: 'hard', name: 'Hard', n: 10, words: 8, level: 3, diagonal: true },
};

const STRAIGHT = [[0, 1], [1, 0]];
const DIAGONAL = [[1, 1], [-1, 1]];
const FILL = 'AABCDEEFGHIIJKLMNOOPRSSTTUVWYZ';
const rev = (s) => [...s].reverse().join('');

/** The lines of a grid (rows, columns and both diagonals), each a list of [r, c]. */
export function lines(n) {
  const out = [];
  for (let k = 0; k < n; k++) {
    out.push(Array.from({ length: n }, (_, j) => [k, j]));
    out.push(Array.from({ length: n }, (_, j) => [j, k]));
  }
  for (let d = -(n - 1); d < n; d++) {
    const down = [];
    const up = [];
    for (let r = 0; r < n; r++) {
      const c = r - d;
      if (c >= 0 && c < n) down.push([r, c]);
      const c2 = d + (n - 1) - r;
      if (c2 >= 0 && c2 < n) up.push([r, c2]);
    }
    if (down.length >= 3) out.push(down);
    if (up.length >= 3) out.push(up);
  }
  return out;
}

/* Every place a word fits, given what's already in the grid. */
function spots(cells, w, dirs) {
  const n = cells.length;
  const out = [];
  for (const [dr, dc] of dirs) {
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const r1 = r + dr * (w.length - 1);
        const c1 = c + dc * (w.length - 1);
        if (r1 < 0 || r1 >= n || c1 < 0 || c1 >= n) continue;
        let fits = true;
        let cross = 0;
        for (let k = 0; k < w.length && fits; k++) {
          const v = cells[r + dr * k][c + dc * k];
          if (v && v !== w[k]) fits = false;
          if (v) cross++;
        }
        if (fits && cross < w.length) out.push({ w, r, c, dr, dc });
      }
    }
  }
  return out;
}

/* Whatever the letters spell from the blocked lists must be inside one of the words. */
function clean(grid, placed) {
  const n = grid.length;
  const owner = new Map();
  placed.forEach((p, k) => {
    for (let j = 0; j < p.w.length; j++) {
      const key = `${p.r + p.dr * j},${p.c + p.dc * j}`;
      owner.set(key, [...(owner.get(key) || []), k]);
    }
  });
  for (const line of lines(n)) {
    for (const cellsOf of [line, [...line].reverse()]) {
      const s = cellsOf.map(([r, c]) => grid[r][c]).join('');
      for (const [at, len] of blocked(s)) {
        const span = cellsOf.slice(at, at + len).map(([r, c]) => owner.get(`${r},${c}`) || []);
        const inOne = span[0].some((k) => span.every((o) => o.includes(k)));
        if (!inOne) return false;
      }
    }
  }
  return true;
}

/* Each word can be found in just one place. */
function once(grid, words) {
  const text = lines(grid.length).map((line) => line.map(([r, c]) => grid[r][c]).join(''));
  return words.every((w) => {
    let found = 0;
    for (const s of text) {
      for (const t of [s, rev(s)]) for (let i = t.indexOf(w); i >= 0; i = t.indexOf(w, i + 1)) found++;
    }
    return found === (w === rev(w) ? 2 : 1);
  });
}

/** A grid for these words (capitals): { grid: rows of letters, placed: [{ w, r, c, dr, dc }] }, or null.
    diagonal: some on the diagonals too (Kyle's options; just Hard's, to begin with). */
export function makeGrid(words, size, random = Math.random, diagonal = SIZES[size].diagonal) {
  const { n } = SIZES[size];
  const dirs = diagonal ? [...STRAIGHT, ...DIAGONAL] : STRAIGHT;
  const order = [...words].sort((a, b) => b.length - a.length);
  for (let tries = 0; tries < 80; tries++) {
    const cells = Array.from({ length: n }, () => Array(n).fill(null));
    const placed = [];
    for (const w of order) {
      const options = spots(cells, w, dirs);
      if (!options.length) break;
      const p = options[Math.floor(random() * options.length)];
      for (let k = 0; k < w.length; k++) cells[p.r + p.dr * k][p.c + p.dc * k] = w[k];
      placed.push(p);
    }
    if (placed.length < order.length) continue;
    for (let fills = 0; fills < 25; fills++) {
      const grid = cells.map((row) => row.map((v) => v || FILL[Math.floor(random() * FILL.length)]));
      if (once(grid, words) && clean(grid, placed)) return { grid, placed };
    }
  }
  return null;
}

/** No word inside another (forwards or backwards), so each can be found just once. */
export const apart = (a, b) => !a.includes(b) && !b.includes(a) && !a.includes(rev(b)) && !b.includes(rev(a));

/** Where a drag from a to b lands: snapped to a straight line (or a diagonal, when allowed), inside the grid. */
export function snap(a, b, n, diagonal) {
  const dr = b.r - a.r;
  const dc = b.c - a.c;
  if (!dr && !dc) return { r: a.r, c: a.c };
  let ur;
  let uc;
  let len;
  if (diagonal) {
    const k = Math.round(Math.atan2(dr, dc) / (Math.PI / 4));
    ur = Math.round(Math.sin((k * Math.PI) / 4));
    uc = Math.round(Math.cos((k * Math.PI) / 4));
    len = ur && uc ? Math.round((Math.abs(dr) + Math.abs(dc)) / 2) : Math.max(Math.abs(dr), Math.abs(dc));
  } else if (Math.abs(dc) >= Math.abs(dr)) {
    ur = 0; uc = Math.sign(dc); len = Math.abs(dc);
  } else {
    ur = Math.sign(dr); uc = 0; len = Math.abs(dr);
  }
  while (len > 0) {
    const r = a.r + ur * len;
    const c = a.c + uc * len;
    if (r >= 0 && r < n && c >= 0 && c < n) return { r, c };
    len--;
  }
  return { r: a.r, c: a.c };
}

/** The squares from a to b (a straight line or a diagonal), or null. */
export function between(a, b) {
  const dr = b.r - a.r;
  const dc = b.c - a.c;
  if (dr && dc && Math.abs(dr) !== Math.abs(dc)) return null;
  const len = Math.max(Math.abs(dr), Math.abs(dc));
  return Array.from({ length: len + 1 }, (_, k) => ({ r: a.r + Math.sign(dr) * k, c: a.c + Math.sign(dc) * k }));
}

/** The words for a game: Easy's from the K–2 list, Medium's up to Medium, Hard's from Medium and
    Hard; none longer than the grid, none inside another. */
export function wordsFor(kind, size, random = Math.random) {
  const S = SIZES[size];
  const pool = wordsOf(kind, { level: S.level, only: size === 'easy', max: S.n }).filter((x) => size !== 'hard' || x.level >= 2);
  const out = [];
  for (const x of pickWords(pool, pool.length, random)) {
    if (out.length === S.words) break;
    if (out.every((y) => apart(y.w, x.w))) out.push(x);
  }
  return out;
}
