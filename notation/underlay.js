/* A song's words laid under its notes, from text that's written as it's read: verse by verse, a line at a time. It finds which notes
   are held, by what's slurred and by the beat, where each line begins, and what comes round again for the next verse. Chords that
   are written with them go over the notes (chordsheet.js). Pure, like tune.js. */
import { beatOf, compound, full, isRest, lastUsed, line, phase, timeAt } from './tune.js';
import { across, astray, chordRow, inBrackets, putChords } from './chordsheet.js';
import { order } from './form.js';
import { slurred, sung as nextSung, verses, word, wordAt } from './marks.js';
import { plain, shorter, syllables, tongue } from './syllables.js';

/* ---- What's said ---- */

const AGAIN = 'chorus|refrain|refr|coro|estribillo|ritornello|kehrreim|kehrvers|ch', PART = `${AGAIN}|verse|verso|vers|v(?=\\s*\\d)|strophe|estrofa|strofa|couplet|bridge|pre-?chorus|intro|outro|ending|tag|coda|hook|interlude|instrumental`;
/* What a part of it is called: in brackets, before a colon, or alone on a line. */
const NAMED = new RegExp(`^(?:[[(]\\s*(?:repeat |to )?(?:the )?(${PART})(?![a-z])[^\\])]*[\\])]:?|(?:repeat |to )?(?:the )?(${PART})(?:\\s*#?\\d+|\\s+(?:[ivx]+|one|two|three|four|five|six))?\\s*(?::|[.…]*$))\\s*(.*)$`, 'i'), CHORUS = new RegExp(`^(${AGAIN})$`, 'i');
/* And who sings a line. */
const WHO = /^[([]?(leader|caller|call|solo|soloist|response|group|all|everyone|class|teacher|students|children|kids|boys|girls|men|women|audience)[)\]]?:\s*/i;
/* How many times a line's sung, at the end of it: (x2), 2x, (3 times), (bis). */
const TIMES = /(?:^|\s)[([]?\s*(?:[x×]\s?([2-9])|([2-9])\s?[x×])\s*[)\]]?$|\s*[([]\s*(?:([2-9])\s*times|bis|repeat)\s*[)\]]$/i;
/* Lines that aren't sung: a guitar's tab, and where it's from; and, at the top or the bottom, who wrote it and how it's played. */
const NOT = /^[a-g]?\s*[|:][-–\d|~xhpbrs/\\^().\s]+$|https?:|www\.|^[([]?repeat (the )?(first|1st|last|verse|whole)\b/i;
const ABOUT = /^(words|lyrics|music|written|composed|arranged|adapted|collected|recorded)\b.{0,24}(\bby\b|:)|^(capo|tuning|tempo|key|artist|album|source)\b\s*(:|of\b|\d)|^\W*(trad(itional)?\b|©|\(c\)|copyright\b)/i;
const LONG = 22;                             // more words than this in a line, and it's several

const bare = (x) => x.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const sayable = (x) => x.split(/[\s—–-]+/).filter((w) => /\p{L}/u.test(w));
const letters = (x) => x.match(/[\p{L}\p{N}]/gu)?.length || 0, total = (all) => all.reduce((a, b) => a + b, 0);

/* A line is { text, cols (where each of its letters is across the row it was in), over (the chords over it, [{ col, name }]) }.
   Some of one, from one letter of its text to another; and one that's cut into several, each with the chords that are over it. */
const some = (line, from, to = line.text.length) => ({ ...line, text: line.text.slice(from, to), cols: line.cols.slice(letters(line.text.slice(0, from)), letters(line.text.slice(0, to))) });
const apart = (lines) => lines.map((x, k) => ({ ...x, over: x.over.filter((c) => (!k || c.col > x.cols[0] - 1) && !(c.col > lines[k + 1]?.cols[0] - 1)) }));
/* The lines in some text, without what isn't sung; one that's empty has no text. wide: its chords were lined up in letters of different widths. */
function linesOf(text, wide = false) {
  const rows = text.normalize('NFC').replace(/\r\n?/g, '\n').replace(/[\u00ad\u200b-\u200d\ufeff]|\[\/?(?:ch|tab)\]/g, '').replace(/\u00a0/g, ' ')
    .split('\n').filter((x) => !NOT.test(x.trim())).map((x) => x.replace(/[^\t]*\t/g, (y) => y.slice(0, -1).padEnd(8 * Math.ceil(y.length / 8))));
  const round = (text.match(/\([A-G][#b]?(?:m|7|m7)?\)/g) || []).length > 2, all = [];
  // The chords that are for the next line, and whether the last row was empty.
  let above = null, blank = true;
  for (const row of rows) {
    const chords = chordRow(row);
    if (chords) {
      const at = across(row, wide);
      above = { over: chords.map(({ i, name }) => ({ col: at[i], name })), blank, tight: chords.length > 1 && !/\S\s\s+\S/.test(row) };
      blank = false;
      continue;
    }
    if (!row.trim()) {
      // With a row left empty under them they're for nobody, unless there's one after every row.
      if (!above?.blank) above = null;
      blank = true;
      all.push({ text: '', cols: [], over: [] });
      continue;
    }
    const { text, over } = inBrackets(row, round), at = across(text, wide), line = { text, cols: [...text.matchAll(/[\p{L}\p{N}]/gu)].map((x) => at[x.index]) };
    if (over.length) line.over = over.map(({ i, name }) => ({ col: at[i], name }));
    else { line.over = above?.over || []; if (line.over.length > 1) line.tight = above.tight; }
    above = null;
    blank = false;
    // It can be two of them, with a stroke between.
    const cuts = [...text.matchAll(/ +[/|]+ +/g)], ends = [...cuts.map((x) => x.index), text.length];
    for (const x of apart(ends.map((to, k) => some(line, k ? cuts[k - 1].index + cuts[k - 1][0].length : 0, to)))) {
      const its = some(x, x.text.length - x.text.trimStart().replace(WHO, '').length, x.text.trimEnd().length);
      if (!chordRow(its.text)) all.push(its);
    }
  }
  // Rows of chords with only a space between any two, over words that go on far beyond them: what was between them is gone. They're
  // spread out over the line.
  const rowed = all.filter((x) => x.tight !== undefined);
  if (rowed.length && rowed.every((x) => x.tight) && total(rowed.map((x) => x.cols.at(-1))) > 1.6 * total(rowed.map((x) => x.over.at(-1)?.col || 0))) {
    for (const x of rowed) x.over.forEach((c, k) => { c.col = (k * x.cols.at(-1)) / x.over.length; c.loose = true; });
  }
  const full = all.filter((x) => x.text).length;
  let n = 0;
  return all.filter((x, k) => { if (x.text) n++; return !(x.text && ((ABOUT.test(x.text) && (n < 5 || n > full - 4)) || (n === 2 && !all[k + 1]?.text && /^by\s/i.test(x.text)))); });
}

/** A song from how it's written: { verses: [{ chorus, lined (it's in lines), lines: [[a syllable, …], …], over (each line's
    chords, [{ col, name }]) }], in the order they're sung, one that's sung again being the same one; title: what was at the top by
    itself, and is left out }. A syllable is { t, to ('-' when its word goes on), hold (how many more notes he says it's held for),
    stress (from 0 to 1), before (what's before it: 0 the rest of its word, 1 a word, 2 a comma or the like, 3 a line), lang, less
    (it can be sung with the one before), col, wide (where it was across its row, and how many letters it has), chord (one's over it) }.
    called: the tune's title; wide: the chords were lined up in letters of different widths, as in Word. */
export function said(text, called = '', wide = false) {
  const rows = linesOf(text, wide);
  // When every line has an empty one after it, those aren't what's between the verses, unless there are two.
  const blocks = rows.map((x) => x.text).join('\n').split(/\n{2,}/).filter(Boolean), spaced = blocks.length > 3 && blocks.filter((b) => !b.includes('\n')).length > 0.8 * blocks.length;
  // Numbers that go up from verse to verse are only that.
  const numbers = rows.flatMap((x) => /^\(?(\d+)[.):\s]\s*\p{L}/u.exec(x.text)?.[1] || []).map(Number), numbered = numbers.length > 1 && numbers.every((n, k) => n === numbers[0] + k);
  const parts = [];
  let on = null, empty = 0;
  const begin = (chorus = false, named = false) => { parts.push(on = { chorus, named, lines: [], times: 1 }); };
  for (const its of rows) {
    const { text: row } = its;
    if (!row) { empty++; if (!spaced || empty > 1) on = null; continue; }
    empty = 0;
    if (/^\{.*\}$/.test(row)) { if (/^\{(soc|start_of_chorus)/.test(row)) begin(true, true); else if (/^\{(eo|end_of)/.test(row)) on = null; continue; }
    if (/^\(?\d{1,2}[.):]?$/.test(row)) { begin(false, true); continue; }
    const x = TIMES.exec(row), often = x && !/^[^([]*[)\]]$/.test(x[0]) && x, all = often ? row.slice(0, often.index) : row, name = NAMED.exec(all), number = /^\(?\d{1,2}[.):]\s*(?=[^\s\d])/.exec(all) || (numbered && /^\d+\s+/.exec(all));
    const n = often ? Number(often[1] || often[2] || often[3] || 2) : Number(/[x×]\s?([2-9])\W*$/i.exec(name && !name[3] ? name[0] : '')?.[1] || 1);
    if (name) begin(CHORUS.test(name[1] || name[2]), true); else if (!on || (number && on.lines.length)) begin(false, !!number);
    const line = some(its, name ? all.length - name[3].length : number ? number[0].length : 0, all.length);
    if (line.cols.length && !(name && chordRow(line.text))) for (let k = 0; k < n; k++) on.lines.push(line); else on.times = n;
  }
  // A name with nothing under it is for what comes next, or says it's sung again.
  const out = [], words = (p) => bare(p.lines.map((x) => x.text).join());
  parts.forEach((p, k) => {
    const chorus = out.findLast((x) => x.chorus), next = parts[k + 1];
    if (p.lines.length) out.push(...Array(p.times).fill(p));
    else if (p.chorus && chorus && !(next && words(next) === words(chorus))) out.push(...Array(p.times).fill(chorus));
    else if (p.chorus && next && !next.named) next.chorus = true;
  });
  const [top, ...rest] = out, alone = rest.length && top.lines.length === 1 && !top.named, its = alone && words(top) === bare(called);
  const title = alone && (its || (rest.every((p) => p !== top && p.lines.length > 1))) ? out.shift().lines[0].text : '';
  out.forEach((p, k) => { const is = out.find((x) => words(x) === words(p)); if (is !== p) { out[k] = is; is.chorus = true; } });
  const each = [...new Set(out)], lines = each.flatMap((p) => p.lines).map((x) => x.text), lang = tongue(lines.flatMap(sayable)), many = (x) => syllables(x.replace(/-/g, ''), lang).length > 1;
  // It can have hyphens in its words already, as they're sung; or those and spaces.
  const spread = lines.join(' ').match(/\p{L} - \p{L}/gu)?.length > 2, whole = (x) => (spread ? x.replace(/(\p{L}) - (?=\p{L})/gu, '$1-') : x);
  const long = whole(lines.join(' ')).split(/[\s—–]+/).filter(many), cut = long.filter((x) => /\p{L}-\p{L}/u.test(x) && x.split('-').every((y) => !many(y))).length;
  const typed = cut > 2 && cut > 0.6 * long.length;
  const read = new Map(each.map((p) => {
    const all = p.lines.flatMap((x) => phrases({ ...x, text: whole(x.text) }));
    return [p, { chorus: p.chorus, lined: p.lines.length > 1, lines: all.map((x) => leaned(sung(x, lang, typed), x.over)), over: all.map((x) => x.over) }];
  }));
  return { verses: out.map((p) => read.get(p)), title: its ? '' : title };
}
/* A syllable that has a chord over it is most likely on a strong beat (chord). */
function leaned(line, over) {
  for (const { col, loose } of over) {
    const y = line.findLast((x) => x.col <= col + 1);
    if (y && !loose && col < y.col + Math.max(2, y.wide)) y.chord = true;
  }
  return line;
}
/* A line that's too long to be one, cut where it's stopped at. */
function phrases(line) {
  if (sayable(line.text).length <= LONG) return [line];
  const cuts = [0];
  let many = 0;
  for (const { 0: x, index } of line.text.matchAll(/\S+ */g)) {
    many++;
    if (many > 3 && /[.!?;,:]["”’')]* *$/.test(x) && index + x.length < line.text.length) { cuts.push(index + x.length); many = 0; }
  }
  return apart(cuts.map((from, k) => some(line, from, cuts[k + 1])));
}

/* A line's syllables. typed: its words have hyphens where they're sung already. */
function sung({ text, cols }, song, typed) {
  const out = [], own = tongue(sayable(text), song);
  let before = 3, n = 0;
  for (const x of text.trim().replace(/([—–]|--+)(?=\p{L})/gu, '$1 ').split(/\s+/)) {
    const last = out.at(-1);
    if (/^_+$/.test(x)) { if (last) last.hold += x.length; continue; }
    if (!/[\p{L}\p{N}&+]/u.test(x)) { if (last && !/^-+$/.test(x)) last.t += x; if (last) before = 2; continue; }
    const parts = (x.match(/^-*[^-]+|[^-]+/g) || []).flatMap((p) => { const t = p.replace(/_+$/, ''), all = typed ? [t] : syllables(t, own); return all.map((s, k) => ({ t: s, hold: k === all.length - 1 ? p.length - t.length : 0 })); });
    const low = parts.map((p) => plain(p.t).toLowerCase()), beats = stress(low, own), less = own === 'en' && parts.length > 1 ? shorter(parts.map((p) => p.t)) : [], on = /\p{L}-+$/u.test(x);
    parts.forEach((p, k) => {
      const wide = letters(p.t), joins = k > 0 && less.some((y) => y[k - 1] === parts[k - 1].t + p.t);
      out.push({ ...p, col: cols[n], wide, ...(on || k < parts.length - 1 ? { to: '-' } : {}), stress: beats[k], before: k ? 0 : before, lang: own, less: joins });
      n += wide;
    });
    before = on ? 0 : /[.,;:!?…—–]["”’')]*$/.test(x) ? 2 : 1;
  }
  return out;
}

/* ---- Which syllables are leaned on ----
   From 0 to 1, near enough to put the strong ones on the beat. */

const SMALL = Object.fromEntries(Object.entries({
  en: "the a an and of to in on at by for from with as or but nor if than that's it's i'm i'll i've you're we're my your his her its our their it he she we you they me him us them who i be been am is are was were will would shall should can could may might must do does did have has had 'tis 'twas o'er through till so then when while where there this that",
  de: 'der die das den dem des ein eine einen einem einer eines und oder in im an am zu zum zur von vom mit auf für aus bei ich du er sie es wir ihr mich dich sich uns euch mir dir ihm ihn mein dein sein ist sind war hat daß dass wenn so wie als nicht',
  es: 'el la los las un una unos y e o de del a al en con por para que se me te le lo les nos mi tu su mis tus sus si no es son', fr: 'le la les l un une des de du et ou en dans à au aux avec par pour sur que qui je tu il elle on nous vous ils me te se mon ma mes ton ta tes son sa ses ne est',
  it: 'il lo la i gli le un uno una di a da in con su per e o che mi ti si ci vi del della nel non è', la: 'et in de ad ex a ab cum per qui quae quod non est te me tu nos',
}).map(([k, x]) => [k, new Set(x.split(' '))]));
const LIGHT = /^(a|ab|ac|ad|af|ag|al|an|ap|ar|as|at|be|com|con|de|di|dis|em|en|es|ex|for|im|in|mis|ob|oc|of|per|po|pre|pro|re|se|sub|suc|sup|sur|to|trans|un|up|with|good|my|him|her|your|them|our|hel|ho|gui)$/;
const HEAVY = /^(ac-tion|af-ter.*|al-ley|al-most|al-so|al-ways|an-chor|an-gel.*|an-ger|an-gry|an-i-mal|an-swer|an-y.*|ap-ple.*|ar-my|be-ing|com-ing|com-ment|com-pa-ny|dis-tance|en-gine|en-ter|ev-er|ev-ery|for-est|for-tune|for-ty|for-ward|her-o|hol-y|ho-ly|in-dian|in-di-an|in-stant|in-to|mis-ter|mis-tress|of-fer|of-fice|of-ten|per-fect|per-son|po-em|pre-cious|pres-ent|re-al|sub-way|sup-per|to-ken|to-ward|un-cle|un-der|up-per|up-ward|with-er)$/;
function loud(low, lang) {
  const n = low.length, end = low[n - 1];
  if (lang === 'en') {
    if (/^([stcgx][ie]+(on|ons|an|ans|al|ous|ent|ence|ate)|ics?)$/.test(end)) return n - 2;
    if (/^(neer|ee|ette|self|selves)$/.test(end)) return n - 1;
    if (n > 2 && /^[^aeiouy]*as?$/.test(end)) return n - 2;                                 // Su-san-na
    return LIGHT.test(low[0]) && !HEAVY.test(low.join('-')) && !(n === 2 && /^(y|ey|en|er|ing|ish|le|ow|age|ture|ment)$/.test(end)) ? 1 : 0;
  }
  if (lang === 'de') return /^(ge|be|ver|er|ent|emp|zer|ein|zu|hin|her)$/.test(low[0]) && !/^(ge-ben|er-de|be-ten|e-?ben)/.test(low.join('-')) ? 1 : 0;
  const marked = low.findIndex((x) => /[áéíóúàèìòù]/.test(x));
  if (marked >= 0 && lang !== 'fr') return marked;
  if (lang === 'fr') return /es?$|ent$/.test(end) ? n - 2 : n - 1;
  return lang === 'es' && /[^aeiouns]$/.test(end) ? n - 1 : n - 2;
}
function stress(low, lang) {
  if (low.length === 1) return [SMALL[lang]?.has(low[0]) ? 0.1 : 0.8];
  const at = loud(low, lang);
  return low.map((_, k) => (k === at ? 1 : (k - at) % 2 ? 0.1 : 0.35));
}

/* ---- The notes, as they come round ---- */

const MOST = 8;                              // how many verses there can be

/* Every note that's sung, in the order it is, as often as it comes round: { S: [{ m, i, e, row (which time that is, so which verse), time (through all of it),
   at (when, from the start), ioi (since the one before), rest (how much of that nothing's played), slur (it's reached by one), breath, fresh (a part of the tune starts), strong
   (its beat, from 0 to 1), where (in its measure, from 0 to 1), bar }], and the measures they're in: bars: [{ m, at, len }] }. only: straight through, once, for that verse. */
function comingRound(L, times, only = null) {
  const tune = L.whole || L, all = only === null ? order(tune).filter((m) => m <= lastUsed(tune)) : [...tune.measures.keys()], seen = new Map(), out = [], bars = [];
  const held = holds(L);
  let t = 0, was = null;
  for (let time = 0; time < times; time++) {
    let q = 0, last = null, end = 0, slur = false, tied = false, breath = false;
    let fresh = true;
    for (const m of all) {
      const M = tune.measures[m], nth = seen.get(m) || 0, size = full(tune, m), ph = phase(tune, m);
      seen.set(m, nth + 1);
      q = only ?? (M.end ? Math.max(q, nth) : nth);
      if (was !== null && (m !== was + 1 || M.sec || M.rs || tune.measures[was].dbl || tune.measures[was].re)) fresh = true;
      was = m;
      let at = 0;
      L.measures[m].ev.forEach((e, i) => {
        if (!isRest(e)) {
          if (!tied) {
            out.push({ m, i, e, row: q, time, at: t + at, ioi: last ? t + at - last.at : 0, rest: last ? t + at - end : 0, slur: held && slur && e.slur !== 's', breath, fresh, strong: strength(tune, m, ph + at), where: ((ph + at) % size) / size, bar: size });
            last = out.at(-1);
            fresh = breath = false;
          }
          end = t + at + e.len;
          if (e.marks?.some((x) => /^(breath-mark|caesura|fermata)$/.test(x))) breath = true;
        }
        slur = !isRest(e) && !!e.slur; tied = !isRest(e) && !!e.tie;
        at += e.len;
      });
      bars.push({ m, at: t, len: at });
      t += at;
    }
  }
  return { S: out.filter((x) => x.row < MOST), bars };
}
function strength(tune, m, at) {
  const [beats] = timeAt(tune, m), beat = beatOf(tune, m), n = at / beat, all = full(tune, m) / beat;
  if (at % full(tune, m) === 0) return 1;
  if (Number.isInteger(n)) return all % 2 === 0 && n === all / 2 ? 0.75 : beats === 3 ? 0.5 : 0.5;
  return compound(tune, m) ? (at % (beat / 3) === 0 ? 0.25 : 0.1) : at % (beat / 2) === 0 ? 0.25 : 0.1;
}

/* ---- Where they go ---- */

/* What each thing costs, found by taking the words off songs and hymns and putting them back. */
export const W = { hold: 1.5, strong: 0.8, weak: 0.25, against: 1, long: 0.25, across: 2.5, unsung: 0.9, skipped: 2.9, slurred: 2.2, held: 0.9, others: 1, lean: 1.2, rest: [3, 0.9, 0.2, 0], comma: 0.1,
  wrap: 5, end: 6, part: 1, gap: 1, breath: 1.65, pause: 2.7, fresh: 1.5, near: 0.4, off: 0.3, even: 1.1, begun: 2, begins: 0.3, ended: 3, half: 0.4,
  less: 0.9, joined: 4.5, vowels: 0.5, words: 3, jump: 1.5, again: 0.3, left: 11, chord: 4.5 };

/* The cheapest way to sing some lines from a note on: { cost, at: each line's syllables' notes, next (the note after them) }, for as many of the lines as there's room for, or null when that's none.
   S: the notes; guide: what the other verses do (others), first (nothing's been laid yet) and like, where one that it goes like has its lines (alike). Being like another only
   costs less than not being: it earns nothing, so that going on can be weighed against going back. */
function fit(S, lines, from, { sung: other, starts, among, lined, first, like }, usual) {
  const long = (k) => Math.max(-1, Math.min(2, Math.log2((S[k].ioi || usual) / usual))), length = (k) => Math.max(-1, Math.min(1, Math.log2(((S[k + 1]?.ioi || usual) - (S[k + 1]?.rest || 0)) / usual)));
  // To the beginning again, in the middle of a line; and not at all when another verse has fitted.
  const over = (k) => (k && S[k].time !== S[k - 1].time ? (like ? 8 : 2) * W.wrap : 0);
  const hold = S.map((x, k) => over(k) + (x.slur ? 0 : Math.max(0.15, (x.strong < 0.5 ? W.weak : W.hold + W.strong * (x.strong - 0.5)) + W.long * length(k) + (k && x.strong > S[k - 1].strong ? W.against : 0) + (other[k] > 0 ? W.others : other[k] < 0 ? -W.others : 0)) + (x.rest ? W.across : 0)));
  const gap = S.map((x, k) => (k ? W.gap * long(k) + (x.rest ? W.pause * Math.min(1, 4 * x.rest / x.bar) : 0) + (x.breath ? W.breath : 0) + (x.fresh ? W.fresh : 0) : 0));
  // After notes that lead into the beat, and aren't sung in this verse, it's still the start of something.
  const near = gap.map((g, k) => { let best = g; for (let j = k - 1; j >= 0 && S[k].at - S[j].at <= S[k].bar / 2 && S[j].strong < S[k].strong; j--) best = Math.max(best, gap[j] - W.near); return best; });
  const put = (y, k) => (y.before < 3 ? over(k) : 0) + (S[k].slur ? W.slurred : 0) + (other[k] < 0 ? W.held : 0) + (lined && y.before < 3 && starts[k] ? W.begins : 0) - W.lean * 2 * (y.stress - 0.5) * (S[k].strong - 0.5) + (S[k].rest ? W.rest[y.before] : 0) + (y.chord ? W.chord * (1 - S[k].strong) : 0) - (y.before === 2 ? W.comma * gap[k] : 0);
  const join = (a, b) => (b.before ? (/es|it|la|fr/.test(b.lang) && /[aeiouyáéíóúàèìòùh]$/i.test(plain(a.t)) && /^[aeiouáéíóúàèìòùh]/i.test(plain(b.t)) ? W.vowels : W.words + (Math.min(a.stress, b.stress) > 0.5 ? 1 : 0)) : b.less ? W.less : W.joined);
  const start = (k, a, l = 0) => {
    let c = -near[k];
    if (like?.starts[l] >= 0) { const off = Math.abs(S[k].at - S[like.starts[l]].at) / S[k].bar; c += !off ? 0 : off <= 0.5 ? W.half * W.begun : Math.min(12, 2 * W.begun * (1 + off)); }
    else if (lined && among[k] && !starts[k]) c += 1.5 * W.begun;
    if (a === undefined) return c;
    if (S[k].time !== S[a].time) c += like ? 8 * W.wrap : W.wrap;
    const bars = (S[k].at - S[a].at) / S[a].bar, off = Math.abs(((S[k].where - S[a].where + 1.5) % 1) - 0.5);
    return c + W.even * Math.min(1.5, ...[1, 2, 4, 8].map((u) => Math.abs(Math.log2(Math.max(0.05, bars / u))))) + (off < 0.01 ? -W.off : off < 0.27 ? 0.2 : 0.35);
  };
  /* Where the last one stops: at the end of the tune, or else of some part of it; or where another verse did. */
  const stop = (k, a) => (like ? (k === like.next ? 0 : W.end / 2) : k === S.length || S[k].time !== S[a].time ? -W.end : -W.part * gap[k]);
  /* A line from note a on: what it costs to have its last syllable on each note, and how it got there. */
  function along(line, a) {
    const n = Math.min(S.length - a, 4 * line.length + 24), back = [];
    let cost = new Float64Array(n).fill(Infinity);
    cost[0] = put(line[0], a);
    for (let s = 1; s < line.length; s++) {
      const now = new Float64Array(n).fill(Infinity), by = new Int32Array(n), y = line[s], wait = line[s - 1].hold, both = join(line[s - 1], y);
      let run = Infinity, best = 0;
      for (let x = 0; x < n; x++) {
        if (x) { run += hold[a + x - 1]; if (cost[x - 1] <= run) { run = cost[x - 1]; best = x - 1; } }
        const k = a + x, c = wait ? cost[x - wait - 1] ?? Infinity : run, j = wait ? x - wait - 1 : best;
        now[x] = c + put(y, k);
        by[x] = j;
        if (!wait && cost[x] + both < now[x]) { now[x] = cost[x] + both; by[x] = x; }
      }
      cost = now;
      back.push(by);
    }
    return { cost, back };
  }
  const trail = ({ back }, a, x) => { const out = [a + x]; for (let s = back.length - 1; s >= 0; s--) out.unshift(a + (x = back[s][x])); return out; };
  let open = new Map(), sum = 0;
  for (let k = from; k < Math.min(S.length, from + 40); k++) { open.set(k, { cost: sum + start(k), was: null }); sum += S[k].slur ? 0 : first ? W.skipped : W.unsung + 0.5 * S[k].strong; }
  const steps = [];
  for (const [l, line] of lines.entries()) {
    const next = new Map(), from = [...open].filter(([k]) => k < S.length), least = Math.min(...from.map(([, x]) => x.cost));
    for (const [a, { cost: so }] of from) {
      if (so > least + 14) continue;
      const got = along(line, a);
      let run = Infinity, best = 0;
      for (let x = 1; x <= got.cost.length; x++) {
        const k = a + x;
        run += x > 1 ? hold[k - 1] : 0;
        const j = x - 1 - line.at(-1).hold;
        const last = got.cost[j] + (a + j < like?.ends[l] ? W.ended : 0);
        if (last <= run) { run = last; best = j; }
        if (run === Infinity) continue;
        const c = so + run + (l === lines.length - 1 || k === S.length ? stop(k, a) : start(k, a, l + 1));
        if (!(next.get(k)?.cost <= c)) next.set(k, { cost: c, was: a, last: best });
      }
    }
    if (!next.size) break;
    steps.push(next);
    open = next;
  }
  // As many of them as there's room for, if the rest would only go in squeezed together.
  const ends = steps.flatMap((x, l) => [...x].flatMap(([k, { cost }]) => (l === steps.length - 1 || k === S.length ? [{ l, k, cost: cost + W.left * (lines.length - 1 - l) }] : [])));
  if (!ends.length) return null;
  const { l: far, k: end, cost } = ends.reduce((a, b) => (b.cost < a.cost ? b : a)), at = [];
  if (cost > W.left * lines.length) return null;
  for (let l = far, k = end; l >= 0; l--) { const { was, last } = steps[l].get(k); at.unshift(trail(along(lines[l], was), was, last)); k = was; }
  return { cost, at, next: end };
}

/** Puts a word on a note as it's typed, and its syllables on the notes after it (one: all on the one note); to: '_' when its end is held, as a new one is over notes that are
    slurred. Returns the notes it's on, and what each had: [{ at, was }]. */
export function typeWord(L, pos, verse, text, to, one = false) {
  const all = one ? [{ at: pos, t: text }] : spread(L, pos, verse, text), was = all.map((x) => wordAt(L, x.at, verse)), after = nextSung(L, all.at(-1).at);
  if (!to && !was.at(-1) && after && holds(L) && slurred(L, after) && !wordAt(L, after, verse)) to = '_';
  let rest = all.length > 1 && wordAt(L, pos, verse)?.to === '-';                // of the word that was here
  for (let q = nextSung(L, pos); rest && q; q = nextSung(L, q)) { const w = wordAt(L, q, verse); if (w) { rest = w.to === '-'; word(L, q, verse, ''); } }
  all.forEach((x, k) => word(L, x.at, verse, x.t, x.to || to, k ? false : undefined));
  // What was held up to here isn't any more.
  const before = nextSung(L, pos, -1), held = before && wordAt(L, before, verse);
  if (held?.to === '_') word(L, before, verse, held.t);
  return all.map((x, k) => ({ at: x.at, was: was[k] }));
}
/* Where its syllables go: [{ at, t, to }], a note to each, over the ones that are slurred. It's all on the one note when there aren't as many, or one of
   those has a word of its own, or it's the end of a word that's typed in parts. */
function spread(L, pos, verse, text) {
  const was = wordAt(L, pos, verse), whole = [{ at: pos, t: text }], parts = /\s/.test(text) ? [] : syllables(text, spokenIn(L, text)), at = [pos], skip = holds(L);
  let before = nextSung(L, pos, -1), own = was?.to === '-';                     // own: what comes next is the rest of the word that was here
  while (before && !wordAt(L, before, verse)) before = nextSung(L, before, -1);
  if (parts.length < 2 || (before && wordAt(L, before, verse).to === '-')) return whole;
  for (let q = nextSung(L, pos); at.length < parts.length; q = nextSung(L, q)) {
    const w = q && wordAt(L, q, verse);
    if (!q || (w && !own)) return whole;
    if (w) own = w.to === '-';
    if (w || !skip || !slurred(L, q)) at.push(q);
  }
  return parts.map((t, k) => ({ at: at[k], t, ...(k < parts.length - 1 ? { to: '-' } : {}) }));
}
/** Whether slurred notes are ones to hold a syllable over: not when any of them has a word already. */
export const holds = (L) => !L.measures.some((M, m) => M.ev.some((e, i) => e.ly?.some(Boolean) && slurred(L, { m, i })));
/* The language of the words there are, and one more. */
function spokenIn(L, more) {
  const all = [more], on = [];
  for (const M of L.measures) for (const e of M.ev) e.ly?.forEach((w, r) => { if (!w) return; on[r] = (on[r] || '') + w.t; if (w.to !== '-') { all.push(on[r]); on[r] = ''; } });
  return tongue(all);
}

/* What the other verses do, by note: sung (1 a syllable, -1 it's held, 0 nothing), starts (a line does), among (there are words round about); and lined, whether any of their lines
   are marked. */
function others(L, S) {
  const does = new Map(), rows = new Set(S.map((x) => x.row)), starts = new Set(), seen = new Set(), list = S.filter((x) => { const is = `${x.m} ${x.i}`; return !seen.has(is) && seen.add(is); });
  for (const r of rows) {
    let on = null;
    list.forEach((x, k) => {
      const is = `${x.m} ${x.i} ${r}`, w = x.e.ly?.[r];
      if (!w) return;
      does.set(is, 1);
      if (w.nl) starts.add(is);
      if (on !== null && k - on < 12 && !list.slice(on + 1, k + 1).some((y) => y.fresh)) for (let j = on + 1; j < k; j++) does.set(`${list[j].m} ${list[j].i} ${r}`, -1);
      on = k;
    });
  }
  const all = [...rows], look = (x, of) => all.flatMap((r) => (r === x.row ? [] : of(`${x.m} ${x.i} ${r}`) || []));
  const sung = S.map((x) => { const some = look(x, (is) => does.get(is)); return some.includes(1) ? 1 : some.length ? -1 : 0; }), begun = S.map((x) => look(x, (is) => starts.has(is)).length > 0);
  const near = (k, by) => { for (let j = k; S[j] && Math.abs(S[j].at - S[k].at) <= S[k].bar; j += by) if (sung[j]) return true; return false; };
  return { sung, starts: begun, among: S.map((_, k) => near(k, 1) || near(k, -1)), lined: begun.some(Boolean) };
}

/* Where a verse's lines ought to begin and end, and what comes after it, if it goes like one that's been laid (its lines, and where they were), the next time those notes come round
   from there on. If it hasn't as many lines, it's by how much is sung before each. { starts, ends, next }: notes, or -1. */
function alike(S, from, lines, its, { starts, ends, next }) {
  const sums = (list) => { let n = 0; return list.map((x) => (n += x.length) - x.length); }, before = sums(its), all = lines.length === its.length;
  let on = from;
  const again = (o) => { const k = o === undefined ? -1 : S.findIndex((x, n) => n >= on && x.m === S[o].m && x.i === S[o].i); if (k >= 0) on = k; return k; }, out = { starts: [], ends: [] };
  sums(lines).forEach((n, l) => { const is = all ? l : before.findIndex((x) => Math.abs(x - n) < 3); out.starts.push(again(starts[is])); out.ends.push(all ? again(ends[is]) : -1); });
  const last = again(ends.at(-1));
  return { ...out, next: last < 0 ? -1 : last + next - ends.at(-1) };
}

/** Lays the words in some text under the notes of a line, from pos on and from a verse (0 the first): each line of them where one of the tune's begins, and each verse
    under the one before. What's sung again with the same words is only written once. Chords written with them go over the notes. Returns { to: the note after the last ({ m, i, verse }),
    or null when that's the end, verses: how many it laid, left: how many there was no room for, over: and lines of the last it did, title: what it left out as that, and when there are any, chords:
    what putChords says }, or null when nothing's sung in it. over: its chords take the place of those there. */
export function underlay(L, pos, verse, text, over = false) {
  const tune = L.whole || L, way = (on, wide) => laid(on, pos, verse, said(text, tune.title, wide), over);
  // When the chords in it are nearer to words if it was lined up in letters of different widths, the way that goes better with
  // the music says whether it was.
  const cost = (wide) => way(line(structuredClone(tune), L.v || 0), wide).cost, near = (wide) => astray(linesOf(text, wide));
  const did = way(L, near(true) < 0.8 * near(false) && cost(true) < cost(false));
  delete did.cost;
  return did.verses === undefined ? null : did;
}
function laid(L, pos, verse, { verses: parts, title }, over) {
  const tune = L.whole || L;
  const from = (list) => list.findIndex((x) => x.m === pos.m && x.i === pos.i && x.row === verse);
  let { S, bars } = comingRound(L, MOST);
  if (from(S) < 0) ({ S, bars } = comingRound(L, 1, verse));
  if (!parts.length) return {};
  const gaps = S.map((x) => x.ioi - x.rest).filter(Boolean).sort((a, b) => a - b), usual = gaps[gaps.length >> 1] || 48, laid = new Map(), sheet = [];
  let at = from(S), done = 0, cut = 0, was = null, end = at, cost = 0;
  for (const p of parts) {
    if (!S[at]) break;
    const guide = { ...others(L, S), first: !done }, chorus = parts.some((x) => x.chorus), least = (a, b) => (a && a.cost <= b.cost ? a : b);
    // Where the notes of one of its kind come round next: from there, or from what leads into it.
    const kin = [...laid].filter(([x]) => x.chorus === p.chorus).reverse().map(([x, was]) => {
      const like = alike(S, at, p.lines, x.lines, was), k = like.starts[0];
      let a = k;
      while (a > at && S[a].time === S[a - 1].time && S[k].at - S[a - 1].at <= S[k].bar / 2) a--;
      return { a, like, cost: a === at ? 0 : chorus || S[a]?.at - S[at].at < 2 * S[at].bar ? W.again : W.jump };
    }).filter((x) => x.a >= 0), next = kin.reduce((a, b) => (a && a.a <= b.a ? a : b), null);
    // Straight on, or like the next one there is, or like the last one there was.
    const tries = new Set([next?.a === at ? next : { a: at, cost: 0 }, next, kin[0]].filter(Boolean));
    const best = [...tries].map(({ a, like, cost }) => { const f = fit(S, p.lines, a, { ...guide, like }, usual); return f && { ...f, cost: f.cost + cost }; }).filter(Boolean).reduce(least, null);
    if (!best) break;
    cost += best.cost;
    cut = p.lines.length - best.at.length;
    write(L, S, p, best, parts.length > 1 || p.lined);
    const all = best.at.flat();
    laid.set(p, { starts: best.at.map((x) => x[0]), ends: best.at.map((x) => x.at(-1)), next: best.next });
    sheet.push(best.at.map((on, l) => ({ over: p.over[l], sung: on.map((k, s) => ({ at: S[k].at, col: p.lines[l][s].col, wide: p.lines[l][s].wide })) })));
    at = best.next;
    end = all.at(-1) + 1;
    done++;
    was = S[all.at(-1)];
    if (cut) break;
  }
  const to = S[end], chords = putChords(tune, S, bars, sheet, over), did = { verses: done, left: parts.length - done, over: cut, title, ...(chords && { chords: chords.did }) };
  return { to: to && (!was || to.time === was.time) ? { m: to.m, i: to.i, verse: to.row } : null, ...did, cost: cost + (chords?.cost || 0) };
}
/** The same for a sheet that's put there for its chords, from a note of a line on: they take the place of those there. Words that
    are there already stay, and the sheet's own only say which notes its chords are over. */
export function sheetOver(L, pos, text) {
  const tune = L.whole || L, many = verses(L);
  if (!many) return underlay(L, pos, 0, text, true);
  const copy = structuredClone(tune), did = underlay(line(copy, L.v || 0), pos, Math.min(many, MOST - 1), text, true);
  if (did?.verses) tune.measures.forEach((M, m) => { M.chords = copy.measures[m].chords; });
  return did;
}
/* Writes them there, unless all that's under those notes is the same words already. */
function write(L, S, part, { at, next }, lined) {
  const all = at.flat(), on = new Map();
  part.lines.slice(0, at.length).forEach((line, l) => line.forEach((y, s) => {
    const k = at[l][s], x = on.get(k);
    if (x) Object.assign(x, { t: x.t + (y.before ? ' ' : '') + y.t, to: y.to }); else on.set(k, { t: y.t, to: y.to, nl: lined && !s });
  }));
  const rows = new Set(all.flatMap((k) => (S[k].e.ly || []).flatMap((w, r) => (w && r !== S[k].row ? [r] : [])))), again = rows.size && [...rows].every((r) => all.every((k) => S[k].e.ly?.[r]?.t === on.get(k).t));
  for (let k = all[0]; k < next; k++) {
    const x = on.get(k), held = !on.has(k + 1) && k + 1 < next && !S[k + 1].rest;
    if (x && !again) word(L, S[k], S[k].row, x.t, x.to || (held ? '_' : undefined), x.nl); else if (S[k].e.ly?.[S[k].row]) word(L, S[k], S[k].row, '');
  }
}
