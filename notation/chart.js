/* A chord chart: chords with no words, a measure at a time, as they're typed in the studio's Old Time Corner and as others write them;
   and a tune's own (grid.js draws it).
     D | D | G | D A          four measures; the last is D and then A
     D D G D                  a chord a measure can go with spaces alone
     D / / A | G / D /        a beat to each mark
     D | % | G | D x2         % is the measure before again, and x2 plays the line twice
     A: |: D | G :|           what a part's called, and repeats
     |: D | 1. A :| 2. D |    endings, as [1. or 1), too
     I | IV | V7 | I          chords by the steps of the key, or 1 | 4 | 5 | 1, between barlines
   Pure, like tune.js. */
import { addMeasure, beatOf, cap, chordOn, crooked, every, full, isRest, keyAt, keyName, lastUsed, modeAt, NONE, ownTime, phase, setChord, silent, starts, timesOf, timesThrough } from './tune.js';
import { alphabet, called, hurts, isNone, moved, moving } from './chordsheet.js';
import { endingFrom, jumpText, order } from './form.js';
import { chordFrom, sayChord } from './numbers.js';

/* ---- Reading one ---- */

/* What a part of it is called: [A], B:, A part, Part 2, Verse 1. A letter alone is a chord. */
const PART = /^\s*[[(]?\s*(?:(?:part|section)\s+(\w{1,2})\b|(\w{1,2})\s+(?:part|section)\b|([a-z]\d?)(?=\s*[\]):])|((?:verse|chorus|refrain|bridge|intro|outro|ending|tag|coda|turnaround|solo|break|instrumental|interlude|pre-?chorus)(?:\s*\d+)?)(?=\W|$))\s*[\])]?\s*[:.–-]?\s*/i;
const TIMES = /^[([]?(?:[x×](\d)|(\d)[x×])[)\]]?$/i, BAR = /^:?\|:?$/;
const MARK = /^[/.\-–—]$/, STROKES = /^\/{2,}$/, SAME = /^%+$/;
/* An ending; how long a measure is; and where to go from the end of one. */
const ENDING = /^\[?\d(?:[.,–-]+\d)*[.)]\]?$|^\[\d(?:[,–-]\d)*$/, TIME = /^\d{1,2}\/(?:1|2|4|8|16)$/, GOES = /(^|[\s|:])[([]?(?:(?:d\.\s?[cs]\.?|d[cs](?=\sal\s)|da capo|dal segno)(?:\s+al\s+(?:fine|coda))?|to coda|fine|segno|coda)[.)\]]*(?=$|[\s|:])/gi;
const sum = (all) => all.reduce((a, [, beats]) => a + beats, 0);

/* The chords in a word of one, '' being none: two that are joined are in one measure (D-A). Null when it isn't any. step(word): the one that's
   on a step of the key, for a chart that can have those. */
function chords(word, step = () => null) {
  const name = (w) => called(w) || step(w), one = name(word), all = word.split(/[-–,]/).map(name);
  return one || isNone(word) ? [one || ''] : all.length > 1 && all.every(Boolean) ? all : null;
}
/* Some of a row, as it's played: [[a chord, or '' for none, how many beats], …]. n: how many a measure has. */
function played(words, n, step) {
  const out = [];
  for (const w of words) {
    const on = out.at(-1), all = chords(w, step);
    if (all) out.push(...all.map((name) => [name, 1]));
    else if (on && MARK.test(w)) on[1]++;
    // The name's over the first of its strokes (G ////), or comes before them (G ///).
    else if (on && STROKES.test(w)) on[1] = w.length % n ? w.length + 1 : w.length;
  }
  return out;
}
/* A row's measures: [{ all: what's played in it, or null for the same as the one before, rs, re: how many times, end: the ending it's in }], or
   null when it isn't a row of a chart. by: how many words of one that has no barlines make a measure, when that's not one chord each. */
function rowOf(row, n, by, key) {
  const step = (w) => key && (key.alone || /\|/.test(row)) && chordFrom(w, key.key, key.mode);
  let text = row.replace(GOES, '$1 ').trim().replace(/([x×])\s+(\d)\b/gi, '$1$2').replace(/(\d)\s+[x×](?=\W|$)/gi, '$1x').replace(/(\d)\s*times\b/gi, '$1x')
    .replace(/:?\|+:?/g, (x) => ` ${x[0] === ':' ? ':' : ''}|${x.length > 1 && x.at(-1) === ':' ? ':' : ''} `);
  if (!text.includes('|')) {
    // In the cells of a table; or far from each other, with some that are close.
    const gaps = (text.match(/ +/g) || []).map((x) => x.length);
    if (text.includes('\t')) text = text.replace(/\t/g, ' | ');
    else if (gaps.includes(1) && gaps.some((x) => x > 2) && !gaps.includes(2)) text = text.replace(/ {3,}/g, ' | ');
  }
  let words = text.split(/\s+/).filter(Boolean);
  words = words.filter((w) => !TIME.test(w));
  if (words.length === 1 && chords(words[0], step)?.length > 2) words = words[0].split(/[-–,]/);
  const lined = words.some((w) => BAR.test(w)), some = words.filter((w) => chords(w, step) || SAME.test(w)).length;
  // Between barlines there can be a word or two (riff); but not notes, which is ABC.
  const odd = words.filter((w) => ![TIMES, BAR, MARK, STROKES, SAME, ENDING].some((x) => x.test(w)) && !chords(w, step));
  if (!some || odd.length > (lined ? some / 2 : 0) || odd.some((w) => /^[A-Ga-gxz\d^_=,'/<>()[\]{}~.-]+$/.test(w)) || (!lined && alphabet(text))) return null;
  const out = [];
  let cell = [], from = 0, rs = false, end = 0;
  const add = (all) => { out.push({ all, ...(rs && { rs }), ...(end && { end }) }); rs = false; };
  // A later ending is played after what the first one is.
  const again = (times) => { if (from < out.length && !out[from].end) out[from].rs = true; if (out.length) out.at(-1).re = times; from = out.length; end = 0; };
  /* What's between two barlines is a measure. In a row with none, it's a chord a measure, or as many beats as are marked. */
  const close = () => {
    const words = cell, all = played(words, n, step), long = sum(all);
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
    } else for (const w of words) if (SAME.test(w)) add(null); else if (chords(w, step)) add(chords(w, step).map((name) => [name, 1]));
  };
  words.forEach((w, k) => {
    const times = TIMES.exec(w);
    if (ENDING.test(w)) { close(); end = endingFrom(w); return; }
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
    how many times), end (the ending it's in) }]. Null when there isn't one, or there are words to it. n: how many beats a measure has; key: { key, mode },
    of the tune it's for, whose steps the chords can be on, and alone, when they can be with no barlines. */
export function chartIn(text, n = 4, key = null) {
  // Rows with no barlines: a chord a measure, a beat, or half of one.
  const all = [0, n, 2].map((by) => read(text, n, by, key));
  return all[0] && all.filter((x, k) => all.findIndex((y) => JSON.stringify(y) === JSON.stringify(x)) === k);
}
function read(text, n, by, key) {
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
    const times = TIMES.exec(rest.trim()), bars = !rest.trim() || times ? [] : rowOf(rest, n, by, key);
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
  for (let k = 0; k < bars.length; k++) {
    const { rs, re, end } = bars[k];
    if (rs) from = k;
    if (end) {
      // With all of its endings, each for its own times.
      let to = k;
      while (bars[to + 1]?.end) to++;
      const some = bars.slice(k, to + 1), many = Math.max(...some.flatMap((x) => timesOf(x.end)));
      for (let t = 1; t <= many; t++) out.push(...(t > 1 ? bars.slice(from, k) : []), ...some.filter((x) => timesOf(x.end).includes(t)));
      k = to;
    } else {
      out.push(bars[k]);
      if (!re) continue;
      for (let t = 1; t < re; t++) out.push(...bars.slice(from, k + 1));
    }
    from = k + 1;
  }
  return out;
}
/* Those that aren't in a later ending. */
const early = (bars) => bars.filter((x) => !x.end || timesOf(x.end).includes(1));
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
  const ways = charts.flatMap((bars, k) => [[written, through(bars)], [written, bars], [once, early(bars)], [once, through(bars)], [again, through(bars)]]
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
  // Where there's none it says so, if there was one before.
  let now = '', many = 0, some = m > 0 && !['', NONE].includes(measures[m - 1].chords.at(-1)?.name ?? chordOn(tune, m - 1));
  for (const k of on.keys()) for (let j = k; j === k || measures[j]?.cont; j++) measures[j].chords = [];
  for (const { m: k, t, name, first } of put) {
    const M = measures[k], was = measures[k - 1];
    if (name && (name !== now || first || (!t && (M.rs || M.sec || M.end || was?.re || was?.dbl)))) {
      setChord(tune, { m: k, t }, moved(name, by, keyAt(tune, k), modeAt(tune, k)));
      many++;
    } else if (!name && some) setChord(tune, { m: k, t }, NONE);
    now = name; some = !!name;
  }
  const last = Math.max(...on.keys());
  return { many, left, next: written.find((k) => k > last) ?? null, ...keys };
}

/* ---- A tune's own ---- */

/** A tune's chords, as a chart has them: a box for each measure, down to the last with anything in it: [{ on: [{ m, t (where in
    the box it begins) }] (the measures it's for), from, to (the first and last of those it's written for: a measure that's split in two at a repeat is one box), size (how long it is), beat (and a beat), all: [{ t (where in it), len, name, says (as it's
    shown) }], part (what's called that starts with it), time and key (when they change with it, or the box is of an odd length), rs, re, times (how
    often that's played, when it's more than twice), end (the ending it's in), nl, sign, jump (in words), dbl }]. Every box says its chord, whether or not it's new.
    A pickup has no box, and what's over it is before the first (lead). Later endings with the same chords as the first have none either. */
export function chartOf(tune) {
  const { measures: M } = tune, last = lastUsed(tune), out = [], say = (m, name) => sayChord(tune, m, name);
  // What the second half of a split measure starts is for the next box.
  let next = {};
  const starts = (m) => {
    const { sec, rs, sign, nl, time, key } = M[m];
    return { ...(sec && { part: sec }), ...(rs && { rs }), ...(sign && { sign }), ...(nl && { nl }), ...(time && m && { time: time.join('/') }), ...(key !== undefined && m && { key: keyName(key, modeAt(tune, m)) }) };
  };
  if (tune.pickup) {
    next = starts(0);
    const lead = M[0].chords.at(-1)?.name;
    if (lead && lead !== chordOn(tune, 1)) next.lead = say(0, lead);
  }
  for (let m = tune.pickup ? 1 : 0, to; m <= last; m = to + 1) {
    const box = { on: [], from: m, size: 0, beat: beatOf(tune, m), all: [], ...next, ...starts(m) };
    next = {};
    for (to = m; to <= last && (to === m || M[to].cont); to++) {
      const { chords, re, x, end, jump, dbl } = M[to];
      if (to > m) next = { ...next, ...starts(to) };
      for (const { t, name } of [...(to === m && !chords.some((c) => !c.t) && chordOn(tune, m) ? [{ t: 0, name: chordOn(tune, m) }] : []), ...chords]) if (name !== box.all.at(-1)?.name) box.all.push({ t: box.size + t, name, says: say(to, name) });
      Object.assign(box, { ...(re && { re, ...(x > 2 && { times: x }) }), ...(end && { end }), ...(jump && { jump: jumpText(tune, to) }), ...(dbl && { dbl }) });
      box.on.push({ m: to, t: box.size });
      box.size += cap(tune, to);
    }
    box.to = --to;
    if (crooked(tune, m)) box.time = ownTime(tune, m, box.size).join('/');
    else box.size = Math.max(box.size, full(tune, m));
    box.all.forEach((c, k) => { c.len = (box.all[k + 1]?.t ?? box.size) - c.t; });
    out.push(box);
  }
  return alike(tune, out);
}
/* Without the later endings, where every one has the first one's chords: then it's only a repeat. */
function alike(tune, boxes) {
  const out = [], chords = (b) => JSON.stringify([b.size, b.time, b.all.map(({ t, name }) => [t, name])]);
  for (let k = 0; k < boxes.length;) {
    const some = [];
    while (boxes[k]?.end) some.push(boxes[k++]);
    if (!some.length) { out.push(boxes[k++]); continue; }
    const runs = [];
    for (const b of some) if (runs.at(-1)?.[0].end === b.end) runs.at(-1).push(b); else runs.push([b]);
    const [first, ...rest] = runs, same = rest.length > 0 && rest.every((run) => run.length === first.length && run.every((b, n) => chords(b) === chords(first[n]))) && !some.some((b) => b.jump || b.sign || b.part || b.key);
    if (!same) { out.push(...some); continue; }
    const times = timesThrough(tune, first[0].from);
    first.forEach((b, n) => { delete b.end; for (const run of rest) b.on.push(...run[n].on); });
    Object.assign(first.at(-1), { re: true, ...(times > 2 && { times }), ...(rest.at(-1).at(-1).dbl && { dbl: true }) });
    out.push(...first);
  }
  return out;
}
