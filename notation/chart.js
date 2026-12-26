/* A chord chart: chords with no words, a measure at a time, as they're typed in the studio's Old Time Corner and as others write them.
     D | D | G | D A          four measures; the last is D and then A
     D D G D                  a chord a measure can go with spaces alone
     D / / A | G / D /        a beat to each mark
     D | % | G | D x2         % is the measure before again, and x2 plays the line twice
     A: |: D | G :|           what a part's called, and repeats
   Pure, like tune.js. */
import { addMeasure, beatOf, cap, every, full, isRest, keyAt, modeAt, phase, setChord, silent, starts, timesOf } from './tune.js';
import { alphabet, called, hurts, moved, moving } from './chordsheet.js';
import { order } from './form.js';

/* ---- Reading one ---- */

/* What a part of it is called: [A], B:, A part, Part 2, Verse 1. A letter alone is a chord. */
const PART = /^\s*[[(]?\s*(?:(?:part|section)\s+(\w{1,2})\b|(\w{1,2})\s+(?:part|section)\b|([a-z]\d?)(?=\s*[\]):])|((?:verse|chorus|refrain|bridge|intro|outro|ending|tag|coda|turnaround|solo|break|instrumental|interlude|pre-?chorus)(?:\s*\d+)?)(?=\W|$))\s*[\])]?\s*[:.–-]?\s*/i;
const TIMES = /^[([]?(?:[x×](\d)|(\d)[x×])[)\]]?$/i, BAR = /^:?\|:?$/;
const MARK = /^[/.\-–—]$/, STROKES = /^\/{2,}$/, SAME = /^%+$/, NONE = /^\(?N\.?C\.?\)?$/i;
const sum = (all) => all.reduce((a, [, beats]) => a + beats, 0);

/* The chords in a word of one, '' being none: two that are joined are in one measure (D-A). Null when it isn't any. */
function chords(word) {
  const one = called(word), all = word.split(/[-–,]/).map(called);
  return one || NONE.test(word) ? [one] : all.length > 1 && all.every(Boolean) ? all : null;
}
/* Some of a row, as it's played: [[a chord, or '' for none, how many beats], …]. n: how many a measure has. */
function played(words, n) {
  const out = [];
  for (const w of words) {
    const on = out.at(-1), all = chords(w);
    if (all) out.push(...all.map((name) => [name, 1]));
    else if (on && MARK.test(w)) on[1]++;
    // The name's over the first of its strokes (G ////), or comes before them (G ///).
    else if (on && STROKES.test(w)) on[1] = w.length % n ? w.length + 1 : w.length;
  }
  return out;
}
/* A row's measures: [{ all: what's played in it, or null for the same as the one before, rs, re: how many times }], or
   null when it isn't a row of a chart. by: how many words of one that has no barlines make a measure, when that's not one chord each. */
function rowOf(row, n, by) {
  let text = row.trim().replace(/([x×])\s+(\d)\b/gi, '$1$2').replace(/(\d)\s+[x×](?=\W|$)/gi, '$1x').replace(/(\d)\s*times\b/gi, '$1x')
    .replace(/:?\|+:?/g, (x) => ` ${x[0] === ':' ? ':' : ''}|${x.length > 1 && x.at(-1) === ':' ? ':' : ''} `);
  if (!text.includes('|')) {
    // In the cells of a table; or far from each other, with some that are close.
    const gaps = (text.match(/ +/g) || []).map((x) => x.length);
    if (text.includes('\t')) text = text.replace(/\t/g, ' | ');
    else if (gaps.includes(1) && gaps.some((x) => x > 2) && !gaps.includes(2)) text = text.replace(/ {3,}/g, ' | ');
  }
  let words = text.split(/\s+/).filter(Boolean);
  if (words.length === 1 && chords(words[0])?.length > 2) words = words[0].split(/[-–,]/);
  const lined = words.some((w) => BAR.test(w)), some = words.filter((w) => chords(w) || SAME.test(w)).length;
  // Between barlines there can be a word or two (riff); but not notes, which is ABC.
  const odd = words.filter((w) => ![TIMES, BAR, MARK, STROKES, SAME].some((x) => x.test(w)) && !chords(w));
  if (!some || odd.length > (lined ? some / 2 : 0) || odd.some((w) => /^[A-Ga-gxz\d^_=,'/<>()[\]{}~.-]+$/.test(w)) || (!lined && alphabet(text))) return null;
  const out = [];
  let cell = [], from = 0, rs = false;
  const add = (all) => { out.push({ all, ...(rs && { rs }) }); rs = false; };
  const again = (times) => { if (from < out.length) out[from].rs = true; if (out.length) out.at(-1).re = times; from = out.length; };
  /* What's between two barlines is a measure. In a row with none, it's a chord a measure, or as many beats as are marked. */
  const close = () => {
    const words = cell, all = played(words, n), long = sum(all);
    cell = [];
    if (words.length && words.every((w) => SAME.test(w))) for (const _ of words) add(null);
    else if (lined) { if (all.length) add(all); }
    else if (by && long === all.length && !(long % by) && all.length === words.length) for (let k = 0; k < long; k += by) add(all.slice(k, k + by));
    else if (long > all.length && long % n === 0) {
      // null: the one before is still on.
      const beats = all.flatMap(([name, many]) => Array.from({ length: many }, (_, k) => (k ? null : name)));
      for (let k = 0; k < beats.length; k += n) {
        const its = [];
        for (const name of beats.slice(k, k + n)) if (name === null && its.length) its.at(-1)[1]++; else its.push([name, 1]);
        add(its);
      }
    } else for (const w of words) if (SAME.test(w)) add(null); else if (chords(w)) add(chords(w).map((name) => [name, 1]));
  };
  words.forEach((w, k) => {
    const times = TIMES.exec(w);
    if (!times && !BAR.test(w)) { cell.push(w); return; }
    if (w === '|' && words[k - 1] === '|') add([]);
    close();
    if (times) {
      const many = Number(times[1] || times[2]);
      if (from === out.length && out.at(-1)?.re) out.at(-1).re = many; else again(many);
    }
    if (w[0] === ':') again(2);
    if (/\|:$/.test(w)) { from = out.length; rs = true; }
  });
  close();
  return out;
}

/** The chart that's in some text, the ways it can be read, the likeliest first: each a list of measures, [{ all: [[a chord
    ('' for none, null for the one before still), beats], …], part (what it's called, where one starts), rs, re (repeats, and
    how many times) }]. Null when there isn't one, or there are words to it. n: how many beats a measure has. */
export function chartIn(text, n = 4) {
  // Rows with no barlines: a chord a measure, a beat, or half of one.
  const all = [0, n, 2].map((by) => read(text, n, by));
  return all[0] && all.filter((x, k) => all.findIndex((y) => JSON.stringify(y) === JSON.stringify(x)) === k);
}
function read(text, n, by) {
  const parts = [];
  // How many rows of words there are over the first one of chords and after it, and whether any come right under one.
  let above = 0, after = 0, rows = 0, close = false;
  const list = text.normalize('NFC').replace(/\r\n?/g, '\n').replace(/[\u200b-\u200d\ufeff]|\[\/?(?:ch|tab)\]/g, '').replace(/\u00a0/g, ' ')
    .split('\n').map((x) => x.trimEnd());
  // A, then B and so on, each alone on a row, are what the parts are called.
  const alone = list.filter((x) => /^\s*[A-H]$/.test(x)).map((x) => x.trim()).join('');
  const named = alone.length > 1 && 'ABCDEFGH'.startsWith(alone) && alone.length < list.filter(Boolean).length;
  for (const [k, line] of list.entries()) {
    const row = named && line.trim().length === 1 ? `[${line.trim()}]` : line;
    if (!row) continue;
    // A row of chords that are all in brackets doesn't start with a name.
    const name = /^\s*\[[^\]]*\]\s*\[/.test(row) ? null : PART.exec(row), rest = name ? row.slice(name[0].length) : row;
    const times = TIMES.exec(rest.trim()), bars = !rest.trim() || times ? [] : rowOf(rest, n, by);
    if (!bars) { if (rows) after++; else above++; close ||= rows > 0 && !!list[k - 1]; continue; }
    if (name || !parts.length) parts.push({ part: (name?.slice(1).find(Boolean) || '').toUpperCase(), bars: [], times: times ? Number(times[1] || times[2]) : 1 });
    parts.at(-1).bars.push(...bars);
    if (bars.length) rows++;
  }
  if (!rows || above > 4 || after > (close || rows < 2 ? rows / 3 : Math.max(1, rows / 3))) return null;
  // One that's named again with nothing under it is played again.
  for (const x of parts) if (!x.bars.length) x.bars = structuredClone(parts.find((y) => y.part === x.part && y.bars.length)?.bars || []);
  for (const { part, bars, times } of parts) {
    if (!bars.length) continue;
    bars[0].part = part;
    if (times > 1 && !bars.some((x) => x.re)) { bars[0].rs = true; bars.at(-1).re = times; }
  }
  const out = parts.flatMap((x) => x.bars);
  out.forEach((x, k) => { x.all ??= out[k - 1]?.all || []; });
  return out;
}

/* ---- Putting it in a tune ---- */

/* What it costs not to fit: at all (some), and for each measure of the tune it leaves out (missed). */
export const W = { some: 0.15, missed: 0.5 };

/* The measures as they're played. */
function through(bars) {
  const out = [];
  let from = 0;
  bars.forEach((x, k) => {
    if (x.rs) from = k;
    out.push(x);
    if (!x.re) return;
    for (let t = 1; t < x.re; t++) out.push(...bars.slice(from, k + 1));
    from = k + 1;
  });
  return out;
}
/* Where a measure's chords go in one of the tune's, [{ m, t, name }]: on the beats that are marked, or shared out as evenly as whole beats can be, the first having more. */
function spots(tune, m, all) {
  const size = full(tune, m), n = Number.isInteger(size / beatOf(tune, m)) ? size / beatOf(tune, m) : size / 24;
  const long = sum(all), marked = !(long % n) || !(n % long);
  let shares = n, at = 0;
  while (shares < all.length) shares *= 2;
  return all.map(([name, beats], k) => {
    const t = Math.round(at), here = cap(tune, m);
    at += marked ? (size * beats) / long : (size / shares) * (Math.floor(shares / all.length) + (k < shares % all.length ? 1 : 0));
    return t >= here && tune.measures[m + 1]?.cont ? { m: m + 1, t: t - here, name } : { m, t, name };
  });
}

/* The measure of a first ending that one in a later ending is in place of, or -1. */
function standsFor({ measures: M }, m) {
  let a = m;
  if (!M[m].end || timesOf(M[m].end).includes(1)) return -1;
  while (M[a - 1]?.end === M[m].end) a--;
  let b = a;
  while (M[b - 1]?.end) b--;
  return timesOf(M[b].end).includes(1) && M[b + m - a].end === M[b].end ? b + m - a : -1;
}
const nameOf = (sec = '') => sec.replace(/^(?:part|section)\s+|\s+(?:part|section)$/i, '').toUpperCase();

/** Puts a chart's chords (chartIn) in a tune from a measure on (the first whole one there), in place of what's there. It can
    have the tune's repeats in it, or have them written out, or neither: it goes the way that fits best. When it's in another
    key it's moved into the tune's; and a tune that's still empty at the end gets the measures it needs. Returns { many: how
    many chords, left: how many of its measures there was no room for, next: the measure after it, or null, from, to: the two
    keys, when it was moved }. */
export function putChart(tune, m, charts) {
  const { measures } = tune, whole = (k) => k >= m && !phase(tune, k), long = through(charts[0]).length;
  while (measures[m] && phase(tune, m)) m++;
  const more = !measures.slice(m).some((M) => M.re) && every(tune).every((L) => silent(L.measures.at(-1).ev));
  while (more && measures.filter((_, k) => whole(k)).length < long) addMeasure(tune, measures.length);
  // The tune's measures as they're written, without the later endings, and as they're played.
  const written = [...measures.keys()].filter(whole), once = written.filter((k) => standsFor(tune, k) < 0);
  const turns = order(tune), again = turns.slice(turns.indexOf(m)).filter(whole);
  const notes = measures.flatMap(({ ev }, k) => (k < m ? [] : ev.flatMap((e, i) => {
    const t = starts({ ev })[i];
    return isRest(e) ? [] : [{ m: k, t, e, strong: (t + phase(tune, k)) % beatOf(tune, k) ? 0 : 1 }];
  })));
  const ways = charts.flatMap((bars, k) => [[written, through(bars)], [written, bars], [once, bars], [once, through(bars)], [again, through(bars)]]
    .map(([list, all]) => ({ ...lay(list, all), late: k ? 0.05 : 0 })));
  /* Each measure's chords, the first time it comes, and those in a later ending as in the first; a part goes to the tune's own of that name. */
  function lay(list, all) {
    const on = new Map();
    let k = 0, left = 0;
    for (const x of all) {
      const to = x.part ? list.findIndex((y, n) => n >= k && nameOf(measures[y].sec) === x.part) : -1;
      if (to > 0) k = to;
      if (k >= list.length) left++; else if (!on.has(list[k])) on.set(list[k], x);
      k++;
    }
    if (list === once) for (const y of written) { const x = on.get(standsFor(tune, y)); if (x) on.set(y, x); }
    const put = written.flatMap((y) => (on.has(y) ? spots(tune, y, on.get(y).all).map((x, n) => ({ ...x, first: !n && on.get(y).part !== undefined })) : [])).filter((x) => x.name !== null);
    const missed = written.filter((y) => !on.has(y)).length;
    return { on, put, left, off: (left || missed ? W.some : 0) + left / all.length + (W.missed * missed) / written.length };
  }
  /* How badly they go with the notes they're over, moved so many semitones up. */
  function bad({ on, put }, by) {
    let sum = 0, many = 0, k = -1;
    for (const x of notes) {
      while (put[k + 1] && (put[k + 1].m < x.m || (put[k + 1].m === x.m && put[k + 1].t <= x.t))) k++;
      if (put[k]?.name && (on.has(x.m) || (measures[x.m].cont && on.has(x.m - 1)))) { sum += hurts(x, put[k].name, by); many++; }
    }
    return { sum, many };
  }
  const each = ({ sum, many }) => sum / Math.max(1, many);
  for (const x of ways) x.cost = x.off + x.late + Math.min(...Array.from({ length: 12 }, (_, by) => each(bad(x, by)) + (by ? 0.1 : 0)));
  const best = ways.reduce((a, b) => (b.cost < a.cost - 0.02 ? b : a)), { on, put, left } = best;
  const names = put.map((x) => x.name).filter(Boolean), { by, ...keys } = names.length ? moving(tune, names, (up) => bad(best, up)) : { by: 0 };
  let now = '', many = 0;
  for (const k of on.keys()) for (let j = k; j === k || measures[j]?.cont; j++) measures[j].chords = [];
  for (const { m: k, t, name, first } of put) {
    const M = measures[k], was = measures[k - 1];
    if (name && (name !== now || first || (!t && (M.rs || M.sec || M.end || was?.re || was?.dbl)))) {
      setChord(tune, { m: k, t }, moved(name, by, keyAt(tune, k), modeAt(tune, k)));
      many++;
    }
    now = name;
  }
  const last = Math.max(...on.keys());
  return { many, left, next: written.find((k) => k > last) ?? null, ...keys };
}
