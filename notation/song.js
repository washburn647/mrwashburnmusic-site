/* A tune's words as a song sheet has them: verse by verse, a line of words at a time, with the chords where they come.
   The music has them a syllable to a note, and nothing in it says where a line of them ends. That's found the way
   people hear it: on a long note, before a rest, or where the tune does it somewhere else; when it's gone about as long
   as the others; and before a capital, or after a comma, if that's what those are for in this song. Pure, like tune.js. */
import { cap, chordOn, count, cut, every, evOf, full, isRest, keyAt, lastUsed, line, midi, modeAt, pace, phase, resize, settle, tempoAt, timeAt } from './tune.js';
import { order } from './form.js';
import { sayChord } from './numbers.js';

const CHORUS = 8;                            // how many syllables every verse shares, at least, for them to be a chorus

/** The line of music whose words these are: the first with about as many as any, or null when there are none. */
export function singer(tune) {
  const many = Array.from({ length: count(tune) }, (_, v) => tune.measures.reduce((n, M) => n + evOf(M, v).filter((e) => e.ly?.some(Boolean)).length, 0)), most = Math.max(...many);
  return most ? many.findIndex((n) => n >= 0.7 * most) : null;
}

/* ---- As it's sung ---- */

/* The notes with words under them: [{ e, m, i, end, rows: the verses that have their own there }]. One that has none for a
   few notes is sung there as the others are, as in a chorus; for a note or two, or a few more when it says so, it's only held. */
function noted(L) {
  const list = L.measures.flatMap((M, m) => M.ev.flatMap((e, i) => (e.ly?.some(Boolean) ? { e, m, i, end: M.end, rows: [] } : [])));
  /* Whether a new part of the tune begins with one of them. */
  const fresh = (k) => list[k - 1] && L.measures.slice(list[k - 1].m, list[k].m + 1).some((M, j, all) => (j && (M.sec || M.rs)) || (j < all.length - 1 && (M.dbl || M.re)));
  for (let r = 0; r < Math.max(0, ...list.map(({ e }) => e.ly.length)); r++) {
    for (let a = 0, b; a < list.length; a = b) {
      b = a + 1;
      if (list[a].e.ly[r]) { list[a].rows.push(r); continue; }
      const { end } = list[a], held = list[a - 1]?.e.ly[r]?.to;
      while (list[b] && !list[b].e.ly[r] && list[b].end === end) b++;
      if (end && list[a - 1]?.end !== end && list[b]?.end !== end) continue;       // all of an ending
      // The last word of a verse can be held, but not all through the chorus.
      const some = b - a < (held ? CHORUS : b < list.length ? 3 : 2) ? b - a : held ? Math.max(0, [0, 1, 2, 3].findIndex((k) => fresh(a + k))) : 0;
      for (const x of list.slice(a, a + some)) x.rows.push(r);
    }
  }
  return list;
}
/* Where a word begins in each verse, as 'm i row': where the syllable before doesn't go on to one. */
function begun(L) {
  const out = new Set(), last = [];
  L.measures.forEach((M, m) => M.ev.forEach((e, i) => e.ly?.forEach((w, row) => { if (w && last[row]?.to !== '-') out.add(`${m} ${i} ${row}`); if (w) last[row] = w; })));
  return out;
}
/* The verse that's sung at one of them, the q'th time there (0 the first). */
const rowAt = ({ rows }, q) => (rows.includes(q) ? q : rows[q % rows.length]);

/* The measures as they're sung, through the tune as many times as it takes to sing every verse: [{ m, q (which time it is
   there), time (through all of it) }]. */
function through(tune, list) {
  const all = order(tune).filter((m) => m <= lastUsed(tune)), at = new Map(), seen = new Map(), sung = new Set(), out = [];
  for (const x of list) at.set(x.m, [...(at.get(x.m) || []), x]);
  for (let time = 0, more = true; more && time < 8; time++) {
    const some = [];
    let q = 0;
    more = false;
    for (const m of all) {
      const nth = seen.get(m) || 0, here = at.get(m) || [];
      seen.set(m, nth + 1);
      // An ending goes with what comes before it.
      q = tune.measures[m].end ? Math.max(q, nth) : nth;
      if (time && here.some(({ rows }) => rows.length > 1 && q > rows.at(-1))) continue;
      for (const x of here) { const row = rowAt(x, q), is = `${m} ${x.i} ${row}`; if (x.e.ly[row] && !sung.has(is)) { more = true; sung.add(is); } }
      some.push({ m, q, time });
    }
    if (more || !time) out.push(...some);
  }
  return out;
}

/* The tune written out as it's sung, with nothing to go back for, and only the words that are sung each time. Each
   syllable has where it's from: of (its note in the tune, 'm i'), row (its verse there), begins, when a word does; and shared, when it's in all of the verses. */
function writtenOut(tune, v) {
  const L = line(tune, v), notes = noted(L), list = through(tune, notes), at = new Map(notes.map((x) => [`${x.m} ${x.i}`, x])), first = begun(L), many = new Set(notes.flatMap(({ rows }) => rows)).size;
  const out = structuredClone({ ...tune, measures: [] });
  out.measures = list.map(({ m, q }, k) => {
    const M = structuredClone(tune.measures[m]), was = list[k - 1]?.m, on = chordOn(tune, m);
    for (const x of ['rs', 're', 'x', 'end', 'sign', 'jump', 'nl', 'clefs']) delete M[x];
    Object.assign(M, { key: keyAt(tune, m), mode: modeAt(tune, m), time: [...timeAt(tune, m)] });
    if (k && was !== m - 1) {
      if (pace(tune, m) !== pace(tune, was)) M.tempo = tempoAt(tune, m);
      if (on && !M.chords.some((c) => !c.t)) M.chords.unshift({ t: 0, name: on });
    }
    [M.ev, ...(M.lines || [])].forEach((ev, w) => {
      ev.forEach((e, i) => {
        const x = w === v && at.get(`${m} ${i}`), row = x && rowAt(x, q), said = x && e.ly[row];
        delete e.ly;
        if (said) e.ly = [{ ...said, of: `${m} ${i}`, row, begins: first.has(`${m} ${i} ${row}`), shared: many > 1 && x.rows.length === 1 }];
      });
      if (list[k + 1]?.m !== m + 1) for (const x of ['tie', 'slur', 'slide', 'hair']) delete ev.at(-1)[x];
    });
    return M;
  });
  settle(out);
  // The pickup to another verse is in the last measure of the one before, if there's nothing new to sing there.
  if (tune.pickup) list.forEach(({ time }, k) => {
    if (!k || time === list[k - 1].time) return;
    const last = out.measures[k - 1], len = full(out, k - 1) - tune.pickup, ev = evOf(last, v);
    let t = 0;
    if (cap(out, k - 1) > len && ev.every((e) => { const free = t < len || isRest(e); t += e.len; return free; })) {
      for (const L of every(out)) cut(L, k - 1, len);
      resize(out, k - 1, len);
      for (const L of every(out)) delete L.measures[k - 1].ev.at(-1).tie;
    }
    if (cap(out, k - 1) === len) out.measures[k].cont = true;
  });
  return { out, list };
}

/* ---- Lines of words ---- */

/* What's sung, by the word: [{ syl: [{ t, to, of, row, shared, m, i, at, till (when it stops) }], from, last (when its last syllable begins), end (when it stops), rest
   (till the next one), breath (after it), where (in its measure it begins, from 0 to 1), bar (how long that is), tune (the notes from there on) }]. */
function wordsIn(L) {
  const out = [], heard = [];
  let t = 0, on = null;
  L.measures.forEach((M, m) => {
    const size = full(L.whole || L, m), ph = phase(L.whole || L, m);
    let at = 0;
    M.ev.forEach((e, i) => {
      const now = t + at, [w] = e.ly || [];
      if (!isRest(e)) heard.push({ at: now, is: `${midi(e.p.at(-1))} ${e.len}` });
      if (w) {
        // One that's cut short by going back for another verse doesn't go on to what's there.
        if (!on || on.to !== '-' || w.begins) out.push({ syl: [], from: now, where: ((ph + at) % size) / size, bar: size, n: heard.length - 1 });
        out.at(-1).syl.push({ ...w, m, i, at: now });
        out.at(-1).last = now;
        on = w;
      }
      if (!isRest(e) && out.length) out.at(-1).syl.at(-1).till = now + e.len;
      if (!isRest(e) && out.length) Object.assign(out.at(-1), { end: now + e.len, ...(e.marks?.some((x) => /^(breath-mark|caesura|fermata)$/.test(x)) ? { breath: true } : {}) });
      at += e.len;
    });
    t += at;
  });
  out.forEach((w, k) => { w.rest = out[k + 1] ? Math.max(0, out[k + 1].from - w.end) : 0; w.next = out[k + 1]?.from ?? w.end; w.tune = heard.slice(Math.max(0, w.n - 2), w.n + 4).map((x) => x.is).join(); });
  return out;
}

const bare = (text) => text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
const wordOf = (w) => w.syl.map((s) => s.t).join('');
/* What a word is like at its start: 1 with a capital, 0 without, and -1 for one that always has it. And what comes before it: a
   full stop or the like (2), a comma (1), or nothing. */
const capital = (w) => { const t = bare(wordOf(w)); return /^(I|I['’]\p{L}+|O)$/u.test(t) ? -1 : /^\p{Lu}/u.test(t) ? 1 : 0; };
/* Words that a line doesn't end with, since they go with what's next, in English, German, Spanish, French, Italian and Latin; as does an “Oh,”. */
const LEANS = ["the a an and of to with my your our their its from at by for or nor but into than as if because every ev'ry upon when while",
  'der die das den dem des und in im am vom von zum zur für eine einen einem einer eines meine meinen meinem deine deinen deinem seine seinen seinem wenn weil dass daß ob als',
  'el la los las un una de del y e o en con por para que mi tu su al sin si como se', 'le la les un une des de du et ou en dans avec pour par que qui mon ma mes ton ta tes ses au aux je tu il se sur sous',
  'il lo la gli le un uno una di a da in con su per tra fra e o che mi ti si del della nel', 'et in de cum ad per ex ab non qui quae quod'].map((x) => new Set(x.split(' ')));
const JOINS = /^(and|but|when|while|till|und|et|e|y)$/;            // what often begins the second half of something
const stopped = (w) => (/[.!?;:…]["”’')]*$/.test(wordOf(w)) ? 2 : /[,–—-]["”’')]*$/.test(wordOf(w)) ? 1 : 0);

/* How much each thing counts, found by trying it on hymns and songs whose lines are known. */
const W = { long: 1, rest: 2.7, breath: 1.65, bar: 0.6, off: 0.35, each: 1.3, even: 1.1, many: 1.55, comma: 2.6, stop: 3.3, cap: 1.1, punct: 0.8, short: 1.4, most: 6, prior: 2.5, echo: 0.5, verse: 0.55, lean: 1.7, joins: 0.4, must: 4, said: 9, like: 2 };
const FIRST = { cap: [0.35, 0.65], punct: [0.4, 0.3, 0.3] };        // how lines begin, and end, before this song's own have said
const SHORT = [0, 3, 1.8, 1, 0.35], LONGEST = 30;                    // what's wrong with a line of so few syllables; and the most there can be

/* Which of the words begin a line: a Set of where they are in the list. must: [[k, …], …], one of each of which does. In a verse where he's
   said, they're the ones he said (nl), and another one's lines are likely to begin on the same notes. */
function linesIn(words, must) {
  const all = (of) => new Set(words.filter(({ syl: [s] }) => of(s)).map(({ syl: [s] }) => s)), rows = new Set([...all((s) => s.nl)].map((s) => s.row)), told = new Set([...all((s) => rows.has(s.row))].map((s) => s.of)), there = new Set([...all((s) => s.nl)].map((s) => s.of));
  const said = words.map(({ syl: [s] }) => (rows.has(s.row) ? (s.nl ? 1 : -1) : 0));
  const n = words.length, gaps = words.flatMap((w) => w.syl.map((s, k) => (w.syl[k + 1]?.at ?? w.next) - s.at)).sort((a, b) => a - b), usual = gaps[gaps.length >> 1] || 1, { where, bar } = words[0];
  const low = words.map((w) => bare(wordOf(w)).toLowerCase().replace(/’/g, "'")), its = LEANS.map((set) => [low.filter((x) => set.has(x)).length, set]).sort((x, y) => y[0] - x[0])[0][1], leans = (k) => its.has(low[k]) || (its === LEANS[0] && /'(ll|m|ve|re)$/.test(low[k]));
  const caps = words.map(capital), ends = words.map((_, k) => (k ? stopped(words[k - 1]) : 0)), one = new Map(must.flatMap((list, x) => list.map((k) => [k, x])));
  // How good a place each is to begin one, by the music.
  const heard = words.map((w, k) => {
    if (!k) return 0;
    const p = words[k - 1], off = Math.abs(((w.where - where + 1.5) % 1) - 0.5);
    return W.long * Math.max(-1, Math.min(2, Math.log2((w.from - p.last) / usual))) + (p.rest ? W.rest * Math.min(1, 4 * p.rest / w.bar) : 0) + (p.breath ? W.breath : 0) + (off < 0.01 ? W.bar : off > 0.49 ? 0 : -W.off * (off < 0.27 ? 0.4 : 1)) + (one.has(k) ? W.must : 0) - (/^oh?$/.test(low[k - 1]) || (leans(k - 1) && !ends[k]) ? W.lean : 0) + (JOINS.test(low[k]) ? W.joins : 0)
      + (said[k] ? W.said * said[k] : told.has(w.syl[0].of) ? W.like * (there.has(w.syl[0].of) ? 1 : -1) : 0);
  });
  const sum = [0];
  for (const w of words) sum.push(sum.at(-1) + w.syl.length);
  const length = (s) => (s < 5 ? W.short * SHORT[s] : s <= W.most ? 0 : 0.06 * (s - W.most) ** 1.6);
  /* The best way to cut them up, good being how good a place each is: lines that are about so many measures each, whichever goes best. */
  function cut(good) {
    let best = null;
    for (const unit of [1, 2, 4, 8].map((x) => x * bar)) {
      const cost = [0], from = [];
      for (let j = 1; j <= n; j++) {
        cost[j] = Infinity;
        for (let i = j - 1; i >= 0 && (i === j - 1 || sum[j] - sum[i] <= LONGEST); i--) {
          if (one.has(i) && one.get(i) === one.get(j)) continue;
          const long = ((words[j]?.from ?? words[n - 1].end) - words[i].from) / unit, c = cost[i] + W.many * length(sum[j] - sum[i]) + W.even * Math.min(1.5, Math.abs(Math.log2(Math.max(0.05, long)))) + (j < n ? W.each - good[j] : 0);
          if (c < cost[j]) { cost[j] = c; from[j] = i; }
        }
      }
      if (best && best.cost <= cost[n]) continue;
      best = { cost: cost[n], at: new Set([0]) };
      for (let j = from[n]; j > 0; j = from[j]) best.at.add(j);
    }
    return best.at;
  }
  /* How much likelier something is where lines begin than it is elsewhere, for each of the kinds there are of it. */
  function telling(kinds, at, first) {
    const [a, b] = [true, false].map((is) => kinds.filter((_, k) => k && at.has(k) === is)), many = (list, x) => list.filter((y) => y === x).length;
    return first.map((p, x) => { const all = (many(kinds.slice(1), x) + 0.5) / (n + first.length / 2); return Math.max(-2, Math.min(2.5, Math.log(((many(a, x) + W.prior * p) / (a.length + W.prior)) / ((many(b, x) + W.prior * all) / (b.length + W.prior))))); });
  }
  /* The places that are like each other: the same words, the same few notes, or the same note in another verse. */
  const alike = [[W.echo, (w, k) => words.slice(Math.max(0, k - 2), k + 2).map((x) => bare(wordOf(x)).toLowerCase()).join(' ')], [W.echo, (w) => w.tune], [W.verse, (w) => w.syl[0].of]].flatMap(([much, like]) => {
    const all = new Map();
    words.forEach((w, k) => { const is = like(w, k); if (k) all.set(is, [...(all.get(is) || []), k]); });
    return [...all.values()].filter((list) => list.length > 1).map((list) => [much, list]);
  });
  let says = { cap: [0, 0], punct: [0, W.comma, W.stop] }, at = null;
  for (let turn = 0; turn < 4; turn++) {
    const good = heard.map((x, k) => x + (k ? (caps[k] < 0 ? 0 : W.cap * says.cap[caps[k]]) + W.punct * says.punct[ends[k]] : 0));
    if (at) for (const [much, list] of alike) { const part = list.filter((k) => at.has(k)).length / list.length; for (const k of list) good[k] += much * (2 * part - 1); }
    at = cut(good);
    says = { cap: telling(caps, at, FIRST.cap), punct: telling(ends, at, FIRST.punct) };
  }
  said.forEach((is, k) => { if (is > 0) at.add(k); else if (is && k) at.delete(k); });
  for (const list of must) if (!list.some((k) => at.has(k))) at.add(list.at(-1));
  return at;
}

/* ---- Verses and choruses ---- */

/* Whether each word is in a chorus: one of a good many together that every verse has, next to a good many that only one does. */
function choruses(words) {
  const runs = [];
  for (const w of words) {
    const { shared } = w.syl[0], last = runs.at(-1);
    if (last?.shared === shared) { last.n += w.syl.length; last.words++; } else runs.push({ shared, n: w.syl.length, words: 1 });
  }
  // One that's too short goes with those on either side of it.
  for (let k; runs.length > 1 && runs[k = runs.reduce((a, r, j) => (r.n < runs[a].n ? j : a), 0)].n < CHORUS;) {
    const from = Math.max(0, k - 1), some = runs.slice(from, k + 2);
    runs.splice(from, some.length, { shared: !runs[k].shared, n: some.reduce((n, r) => n + r.n, 0), words: some.reduce((n, r) => n + r.words, 0) });
  }
  return runs.flatMap((r) => Array(r.words).fill(r.shared && runs.length > 1));
}

/* A song's chords and its words together, for the words from a to b: [{ t, on (its word goes on), hyphen (it's written with one), chord, says (how that's shown), m, i, at, row, of }]. What
   comes while a word's held has no t. */
function bitsOf(list, chords, begins, next) {
  const from = list[0].from, bar = begins.find((t) => t >= from) ?? from, down = list[0].bar / 2 <= bar - from ? from : bar;
  const bits = list.flatMap((w) => { const joins = hyphens(w.syl.map((s) => s.t)); return w.syl.map((s, k) => ({ t: s.t, on: k < w.syl.length - 1, hyphen: joins[k], m: s.m, i: s.i, at: s.at, till: s.till, row: s.row, of: s.of })); });
  const put = (at, { name, says }) => {
    const k = bits.findLastIndex((b) => b.at <= at), b = bits[Math.max(0, k)];
    if (b.at === at || k < 0) Object.assign(b, { chord: name, says }); else bits.splice(k + 1, 0, { t: '', on: b.on, chord: name, says, m: b.m, i: b.i, at, row: b.row, of: b.of });
  };
  // It begins with the chord there is by its first beat; and what's played after it isn't part of it for long.
  const till = Math.min(next, begins[bits.at(-1).m + 2] ?? Infinity), here = chords.filter((c) => c.at >= from && c.at < till), first = chords.findLast((c) => c.at <= down);
  let now = '';
  if (first && !here.some((c) => c.at <= down)) { put(bits.find((b) => b.at >= down)?.at ?? from, first); now = first.name; }
  for (const c of here) { if (c.name !== now) put(c.at, c); now = c.name; }
  return bits;
}

/** A tune as a song: { tune (written out as it's sung, every verse in turn), v (the line of music that's sung), parts: [{ name, verse (its number, when it begins one of several),
    chorus, lines: [[a syllable, …], …] }] }; or null when it has no words. */
export function song(tune, v = singer(tune)) {
  if (v === null) return null;
  const { out, list } = writtenOut(tune, v), words = wordsIn(line(out, v)), begins = [];
  if (!words.length) return null;
  out.measures.reduce((t, _, m) => { begins[m] = t; return t + cap(out, m); }, 0);
  const chorus = choruses(words), { bar } = words[0], many = new Set(words.flatMap((w) => w.syl.map((s) => s.row))).size;
  /* Where a new part begins: with the first word from a time on, or with one just before that leads into it. */
  const starts = [];
  const mark = (t, name = '', lead = true) => {
    const k = words.findIndex((w) => w.from >= t);
    if (k < 1) { if (!k && name) starts.push({ list: [0], name }); return; }
    const some = lead ? words.flatMap((w, j) => (j && j < k && w.from >= t - bar / 2 ? [j] : [])) : [];
    starts.push({ list: [...some, k], name });
  };
  list.forEach(({ m, time }, k) => {
    const { sec } = out.measures[k], was = list[k - 1];
    if (sec || (was && (m <= was.m || out.measures[k - 1].dbl))) mark(begins[k], /^[A-Z]?$/.test(sec || '') ? '' : sec, !(was && time > was.time && tune.pickup));
  });
  words.forEach((w, k) => { if (k && chorus[k] !== chorus[k - 1]) mark(w.from); else if (k && words[k - 1].rest >= 1.5 * bar) mark(w.from, '', false); });
  const at = linesIn(words, starts.map((x) => x.list)), parts = [], order = [...at].sort((x, y) => x - y);
  order.forEach((k, j) => {
    const some = words.slice(k, order[j + 1]), start = starts.filter((x) => x.list.includes(k)), last = parts.at(-1);
    const its = some.filter((_, x) => chorus[k + x]).length > some.length / 2, verse = some.every((w) => w.syl[0].shared) ? 0 : 1 + Math.max(...some.flatMap((w) => w.syl.map((s) => s.row)));
    const bits = bitsOf(some, chordsOf(out, begins), begins, words[order[j + 1]]?.from ?? Infinity);
    if (last && !start.length && its === last.chorus) { last.lines.push(bits); last.verse = Math.max(last.verse, its ? 0 : verse); return; }
    parts.push({ name: start.find((x) => x.name)?.name || '', chorus: its, verse: its ? 0 : verse, lines: [bits] });
  });
  // It's no chorus if it isn't sung again, and then there are no verses to number, either; and only the first part of one has its number.
  const notes = new Map(parts.map((p) => [p, new Set(p.lines.flat().map((b) => b.of))])), again = (p) => parts.some((x) => x !== p && [...notes.get(p)].filter((of) => notes.get(x).has(of)).length > notes.get(p).size / 2);
  const verses = many > 1 && parts.every((p) => !p.chorus || again(p));
  let was = 0, name = '';
  for (const p of parts) {
    const { verse } = p;
    p.chorus &&= again(p);
    if (!verses || (verse && verse === was)) p.verse = 0;
    was = verse || was;
    // What's sung twice in a row is called what it is once.
    const its = p.name || (p.chorus ? 'Chorus' : '');
    p.name = its === name ? '' : its;
    name = its;
  }
  return { tune: out, v, parts };
}
/** Starts a line at a word, b, the bit it begins with; or if one starts there already, that joins the line before. It's so in every verse that
    has a word beginning on that note, or only in b's own; and all the rest of their lines are now said to be where they were found. */
export function turnLine(tune, b, own = false, v = singer(tune)) {
  const L = line(tune, v), { parts } = song(tune, v), was = new Set(parts.flatMap((p) => p.lines.map(([x]) => `${x.of} ${x.row}`))), on = !was.has(`${b.of} ${b.row}`), words = begun(L);
  L.measures.forEach((M, m) => M.ev.forEach((e, i) => e.ly?.forEach((w, row) => {
    const of = `${m} ${i}`, is = `${of} ${row}`;
    if (words.has(is) && (of === b.of && (!own || row === b.row) ? on : was.has(is))) w.nl = true; else if (w) delete w.nl;
  })));
}
const chordsOf = (tune, begins) => tune.measures.flatMap((M, m) => M.chords.map((c) => ({ at: begins[m] + c.t, name: c.name, says: sayChord(tune, m, c.name) })));

/* ---- Hyphens ----
   In the music a word's syllables have a hyphen between them, with nothing to say which of those it's written with anywhere: a one-horse
   open sleigh, a-hunting, E-I-E-I-O, knick-knack, rock-a-bye, fa-la-la, the hokey-pokey, forty-nine. */

const ALWAYS = /^(one-horse|merry-go-round|jack-in-the-box|jack-o['’]?-lan-tern|hide-and-seek|old-time|old-fash-ioned|cock-a-doo-dle-doo|tee-ter-tot-ter|hee-haw|yoo-hoo|(heigh|hi|hey|yo)-ho|(twen|thir|for|fif|six|seven|sev-en|eigh|nine)-ty-(one|two|three|four|five|six|sev-en|eight|nine|nin-er|first|sec-ond|third|fourth|fifth|sixth|sev-enth|eighth|ninth))$/;
const PLAIN = /^(ma-ma|pa-pa|na-na|lu-lu|co-co|mi-mi|fi-fi|gi-gi|ki-ki|to-to|jo-jo|do-do|tu-tu|bon-bon|can-can|zig-zag|ba-na-na|ho-no-lu-lu|mur-mur.*)$/;                  // though it looks as if it might
const FIXED = /^a-(ban|bas|bash|bat|bet|bid|bol|bound|bridg|bus|chiev|dapt|dor|dorn|dopt|gree|gon|larm|lert|light|lign|mass|maz|mend|mount|mus|noint|pol|ris|rous|stound|ton|vail|veng|vert|void|vow|wait|wak|wak-en|ward)-/;          // amazing, awaking: no a-hunting
const NONSENSE = /^(ra|la|ri|li|lee|loo|lu|too|tu|doo|dee|da|ta|fa|tra|ree|rum|tum|fol|fal|de|di|dol|ral|rol|lay|day|dum|ti)$/;
const sounds = (x) => /^([^aeiouy]*)([aeiouy]*)(.*)$/.exec(x).slice(1);
/* One like the other but for how it starts (it-sy, bit-sy) or, only that, its vowel (tick, tock). */
const vowels = (a, b) => { const [x, y] = [sounds(a), sounds(b)]; return x[0] === y[0] && ((x[2] === y[2] && x[1] === 'i' && /^[ao]$/.test(y[1])) || (x[1] + x[2] === 'ee' && y[1] + y[2] === 'aw')); };
const rhymes = (a, b) => sounds(a).slice(1).join('') === sounds(b).slice(1).join('');
/* Whether there's one after each of a word's syllables. */
export function hyphens(parts) {
  const n = parts.length, low = parts.map((x) => bare(x).toLowerCase()), whole = low.join('-'), after = (...at) => parts.map((_, k) => at.includes(k)), all = parts.map((_, k) => k < n - 1);
  if (n < 2 || PLAIN.test(whole)) return after();
  if (low.every((x) => x.length === 1) && (n > 2 || parts.every((x) => /\p{Lu}/u.test(x)))) return all;
  const always = ALWAYS.exec(whole);
  if (always) return /-(lan-tern|fash-ioned)$/.test(whole) ? after(...low.keys()).map((_, k) => k < n - 2) : /doo-dle/.test(whole) ? after(0, 1, 3) : /-tot-ter$/.test(whole) ? after(1) : always[3] ? after(low.indexOf('ty')) : all;
  // The same thing again (ha-ha, rub-a-dub-dub, down-down-down), if it isn't in the middle of some word (mi-se-re-re).
  const twice = low.findIndex((x, k) => k && x === low[k - 1]), silly = (x) => NONSENSE.test(x);
  if (twice > 0 && (low.every((x) => x === low[0]) || low[1] === 'a' || low.every(silly) || /^(ho|ha|hoo|hee|na|yo|yeah|oh|choo|boo|toot|quack|moo|baa|woof|beep|knock|tick|tock|clip|clop)$/.test(low[twice]))) return all;
  // One that's drawn out over some notes: Glo-o-o-ri-a.
  if (low.filter((x, k) => k && /^[aeiou]$/.test(x) && low[k - 1].endsWith(x)).length > (low[0] === 'glo' ? 0 : 1)) return all;
  if ((n > 2 && low.every(silly)) || (n > 4 && low[0] === low[2] && low[1] === low[3])) return all;
  // Two halves that go together, or a word with an a in the middle.
  const h = n / 2, [a, b] = [low.slice(0, h), low.slice(h)];
  if (n % 2 === 0 && a.slice(1).join() === b.slice(1).join() && (vowels(a[0], b[0]) || (n > 2 && rhymes(a[0], b[0])))) return after(h - 1);
  if (n === 3 && low[1] === 'a' && (/^bye?$/.test(low[2]) || vowels(low[0], low[2]) || rhymes(low[0], low[2]))) return all;
  if (n === 4 && low[2] === 'ty' && /^[^aeiou]*[ei]$/.test(low[1])) return after(2);
  return n > 2 && low[0] === 'a' && /ing?$/.test(low[n - 1]) && !FIXED.test(whole) ? after(0) : after();
}
