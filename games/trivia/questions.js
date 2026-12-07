/* Trivia's questions, made fresh each round from the word list (words.js), many of them by ear:
   which instrument is playing, which of two is faster (louder, higher, longer), how many beats,
   which rhythm (du, du de, rest), which song has a rooster in it, which instrument has strings,
   which symbol means loud, which word means very fast.
   A question: { type, ask, pic?, sound?, play: 'auto' | 'pair' | null, choices: [{ id, … }], answer, layout }.
   layout says how the choices look: 'pics' (drawings with names), 'pair' (two sounds, 1 and 2),
   'numbers', 'rhythms' (four beats of symbols), 'symbols', 'titles' or 'words'. */

import { WORDS, FAMILIES } from '../words.js';
import { hits, notes } from '../memory/decks.js';

export const LEVELS = {
  easy: { id: 'easy', name: 'Easy', n: 1, count: 6 },
  medium: { id: 'medium', name: 'Medium', n: 2, count: 7 },
  hard: { id: 'hard', name: 'Hard', n: 3, count: 8 },
};

/* The kinds of question in a round, by level (shuffled, never two alike in a row). */
const ROUNDS = {
  easy: ['ear', 'compare', 'count', 'song', 'family', 'compare'],
  medium: ['ear', 'compare', 'count', 'rhythm', 'song', 'family', 'symbol'],
  hard: ['ear', 'compare', 'rhythm', 'song', 'family', 'symbol', 'term', 'count'],
};

const pick = (list, random) => list[Math.floor(random() * list.length)];
function shuffled(list, random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
/** n of a list, at random, none twice. */
const some = (list, n, random) => shuffled(list, random).slice(0, n);

const instruments = (n) => WORDS.filter((x) => x.kind === 'instrument' && x.level <= n);
const NAMES = { 'sleigh-bells': 'Bells' };
const nameOf = (x) => NAMES[x.id] || x.w[0] + x.w.slice(1).toLowerCase();
const asChoice = (x) => ({ id: x.id, art: x.art, label: nameOf(x) });

/* ---- Which instrument is this? ---- */
function ear(n, random) {
  const pool = instruments(n);
  const answer = pick(pool, random);
  // On Easy the others sound nothing like it: another family, another drawing.
  const fam = (x) => x.family || x.id;
  const others = some(pool.filter((x) => x !== answer && (n > 1 || fam(x) !== fam(answer))), n === 1 ? 2 : 3, random);
  return { type: 'ear', ask: 'Which instrument is this?', sound: answer.sound, play: 'auto', layout: 'pics',
    choices: shuffled([answer, ...others], random).map(asChoice), answer: answer.id };
}

/* ---- Which is faster, louder, higher, longer? Two sounds, 1 and 2. ---- */
const GAPS = { 1: [0.55, 0.18], 2: [0.42, 0.26], 3: [0.36, 0.28] };
const VOLS = { 1: [0.05, 0.42], 2: [0.09, 0.32], 3: [0.14, 0.28] };
const STEPS = { 1: 24, 2: 12, 3: 4 };
const LENS = { 1: [0.25, 1.6], 2: [0.35, 1.1], 3: [0.5, 0.9] };
const COMPARE = {
  faster: { ask: 'Which is faster?', pic: '🐇', big: 'fast' },
  slower: { ask: 'Which is slower?', pic: '🐢', big: 'slow' },
  louder: { ask: 'Which is louder?', pic: '📢', big: 'loud' },
  softer: { ask: 'Which is softer?', pic: '🤫', big: 'soft' },
  higher: { ask: 'Which is higher?', pic: '⬆️', big: 'high' },
  lower: { ask: 'Which is lower?', pic: '⬇️', big: 'low' },
  longer: { ask: 'Which is longer?', pic: '🐍', big: 'long' },
  shorter: { ask: 'Which is shorter?', pic: '🐜', big: 'short' },
};
function pairSounds(kind, n, random) {
  // [the sound that is fast (loud, high, long), the other one]
  if (kind === 'fast' || kind === 'slow') {
    const [slow, fast] = GAPS[n];
    const beat = (gap) => [hits('claves', Array.from({ length: 6 }, (_, k) => k * gap), 0.6)];
    return { big: beat(fast), small: beat(slow) };
  }
  if (kind === 'loud' || kind === 'soft') {
    const [soft, loud] = VOLS[n];
    const chord = (vol) => [notes('piano', [[0, 48, 1.1], [0, 55, 1.1], [0, 60, 1.1], [0, 64, 1.1]], vol)];
    return { big: chord(loud), small: chord(soft) };
  }
  if (kind === 'high' || kind === 'low') {
    const low = 48 + Math.floor(random() * 12);
    const tone = (m) => [notes('piano', [[0, m, 1.1]], 0.34)];
    return { big: tone(low + STEPS[n]), small: tone(low) };
  }
  const [short, long] = LENS[n];
  const tone = (len) => [notes('flute', [[0, 72, len]], 0.32)];
  return { big: tone(long), small: tone(short) };
}
function compare(n, random) {
  const which = pick(Object.keys(COMPARE), random);
  const q = COMPARE[which];
  const { big, small } = pairSounds(q.big, n, random);
  const bigWins = ['faster', 'louder', 'higher', 'longer'].includes(which);
  const first = random() < 0.5;
  const a = { id: '1', sound: first ? big : small };
  const b = { id: '2', sound: first ? small : big };
  const answer = (bigWins === first) ? '1' : '2';
  return { type: 'compare', ask: q.ask, pic: q.pic, play: 'pair', layout: 'pair', choices: [a, b], answer };
}

/* ---- How many beats? ---- */
const COUNTS = { 1: [2, 4], 2: [3, 6], 3: [4, 8] };
function count(n, random) {
  const [lo, hi] = COUNTS[n];
  const k = lo + Math.floor(random() * (hi - lo + 1));
  const span = n === 1 ? 3 : 4;
  let from = Math.max(lo, Math.min(k - Math.floor(random() * span), hi - span + 1));
  if (from > k) from = k;
  const choices = Array.from({ length: span }, (_, j) => ({ id: String(from + j), label: String(from + j) }));
  return { type: 'count', ask: 'How many beats?', pic: '🥁', play: 'auto', layout: 'numbers',
    sound: [hits('bass-drum', Array.from({ length: k }, (_, j) => j * 0.6), 0.75)], choices, answer: String(k) };
}

/* ---- Which rhythm did you hear? Four beats of du, du de (and rests, past Easy). ---- */
const SPB = 0.55;
export function rhythmSound(beats) {
  const at = beats.flatMap((b, k) => (b === 'du' ? [k * SPB] : b === 'dude' ? [k * SPB, k * SPB + SPB / 2] : []));
  return [hits('conga', at, 0.7)];
}
function rhythm(n, random) {
  const kinds = n === 1 ? ['du', 'dude'] : ['du', 'dude', 'rest'];
  const make = () => Array.from({ length: 4 }, () => pick(kinds, random));
  const answer = make();
  if (answer.every((b) => b === 'rest')) answer[0] = 'du';
  const key = (r) => r.join(' ');
  const out = [answer];
  // Easy's other one differs in at least two beats, Medium's in two, Hard's in just one.
  const differ = n === 3 ? 1 : 2;
  let guard = 0;
  while (out.length < (n === 1 ? 2 : 3) && guard++ < 400) {
    const r = [...answer];
    for (const k of some([0, 1, 2, 3], differ, random)) r[k] = pick(kinds.filter((b) => b !== r[k]), random);
    if (r.every((b) => b === 'rest') || out.some((o) => key(o) === key(r))) continue;
    out.push(r);
  }
  return { type: 'rhythm', ask: 'Which rhythm did you hear?', play: 'auto', layout: 'rhythms', sound: rhythmSound(answer),
    choices: shuffled(out, random).map((r) => ({ id: key(r), beats: r })), answer: key(answer) };
}

/* ---- Which song has a rooster in it? ---- */
const UNCOUNTED = new Set(['WOOL', 'SPAGHETTI', 'TRAFFIC', 'CANDY']);
export function thing(x) {
  const w = x.w.toLowerCase();
  if (UNCOUNTED.has(x.w) || /S$/.test(x.w)) return w;
  return `${/^[aeiou]/.test(w) ? 'an' : 'a'} ${w}`;
}
function song(n, random) {
  const pool = WORDS.filter((x) => x.kind === 'song' && x.level <= n);
  const answer = pick(pool, random);
  const others = some(pool.filter((x) => x.song !== answer.song && !x.song.toUpperCase().includes(answer.w)), n === 1 ? 2 : 3, random);
  return { type: 'song', ask: `Which song has ${thing(answer)} in it?`, pic: answer.pic, layout: 'titles', play: null,
    choices: shuffled([answer, ...others], random).map((x) => ({ id: x.w, label: x.song })), answer: answer.w };
}

/* ---- Which one has strings (do you blow into, do you hit)? ---- */
const ASKS = {
  strings: 'Which one has strings?',
  blow: 'Which one do you blow?',
  hit: 'Which one do you hit?',
};
function family(n, random) {
  const way = pick(Object.keys(ASKS), random);
  const ids = way === 'blow' ? [...FAMILIES.woodwinds, ...FAMILIES.brass] : FAMILIES[way];
  const allIds = Object.values(FAMILIES).flat();
  const pool = instruments(n);
  const yes = pool.filter((x) => ids.includes(x.id));
  const no = pool.filter((x) => allIds.includes(x.id) && !ids.includes(x.id));
  const answer = pick(yes, random);
  const others = some(no, n === 1 ? 2 : 3, random);
  return { type: 'family', ask: ASKS[way], play: null, layout: 'pics', choices: shuffled([answer, ...others], random).map(asChoice), answer: answer.id };
}

/* ---- Which one means loud? (the music symbols) ---- */
const SYMBOL_ASKS = {
  forte: [2, 'Which one means loud?'],
  piano: [2, 'Which one means soft?'],
  rest: [2, 'Which one is a rest?'],
  fermata: [2, 'Which one means hold it?'],
  repeat: [2, 'Which one means play it again?'],
  treble: [2, 'Which one is a treble clef?'],
  crescendo: [3, 'Which one means getting louder?'],
  decrescendo: [3, 'Which one means getting softer?'],
  sharp: [3, 'Which one is a sharp?'],
  flat: [3, 'Which one is a flat?'],
};
function symbolQ(n, random) {
  const ids = Object.keys(SYMBOL_ASKS).filter((id) => SYMBOL_ASKS[id][0] <= Math.max(2, n));
  const answer = pick(ids, random);
  const others = some(ids.filter((id) => id !== answer), n === 3 ? 3 : 2, random);
  return { type: 'symbol', ask: SYMBOL_ASKS[answer][1], play: null, layout: 'symbols',
    choices: shuffled([answer, ...others], random).map((id) => ({ id, symbol: id })), answer };
}

/* ---- Which word means very fast? ---- */
const TERMS = {
  PRESTO: 'very fast',
  LARGO: 'very slow',
  FORTE: 'loud',
  PIANO: 'soft',
  TEMPO: 'how fast or slow',
  CRESCENDO: 'getting louder',
  DECRESCENDO: 'getting softer',
  DYNAMICS: 'how loud or soft',
};
function term(n, random) {
  const words = Object.keys(TERMS);
  const answer = pick(words, random);
  const others = some(words.filter((w) => w !== answer), 3, random);
  return { type: 'term', ask: `Which word means ${TERMS[answer]}?`, play: null, layout: 'words',
    choices: shuffled([answer, ...others], random).map((w) => ({ id: w, label: w.toLowerCase() })), answer };
}

const MAKE = { ear, compare, count, rhythm, song, family, symbol: symbolQ, term };
export const TYPES = Object.keys(MAKE);

/** A round of questions for a level: its kinds shuffled, never the same kind twice in a row (where
    there's another). Kyle's options can leave some kinds out (types: the ones in) and make it
    longer or shorter (count): a longer round has more of the level's kinds; a level with none of
    its own kinds in has the others that are. */
export function round(level, random = Math.random, { types = null, count = null } = {}) {
  const L = LEVELS[level];
  const n = count || L.count;
  const allowed = (t) => !types?.length || types.includes(t);
  let pool = ROUNDS[level].filter(allowed);
  if (!pool.length) pool = TYPES.filter(allowed);
  const want = shuffled(pool, random).slice(0, n);
  while (want.length < n) want.push(pick(pool, random));
  let kinds;
  for (let k = 0; k < 50; k++) {
    kinds = shuffled(want, random);
    if (kinds.every((t, j) => j === 0 || t !== kinds[j - 1])) break;
  }
  const seen = new Set();
  return kinds.map((t) => {
    // The same question twice in a round is no fun: make another.
    let q;
    for (let k = 0; k < 20; k++) {
      q = MAKE[t](L.n, random);
      if (!seen.has(q.ask + q.answer)) break;
    }
    seen.add(q.ask + q.answer);
    return q;
  });
}

/** Stars for a round: three for every one right the first time, two for all but one or two. */
export const stars = (right, total) => (right === total ? 3 : right >= total - 2 ? 2 : 1);
