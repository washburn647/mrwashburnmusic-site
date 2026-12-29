/* A tune (tune.js) as MusicXML. read.js reads it back. */
import { Q, VALUE_NAMES, strummed, unpitched, clefAt, KINDS, NONE, CLEFS, cap, full, phase, starts, isRest, lastUsed, beatOf, timeAt, keyAt, modeAt, pace, keyAlter, crooked, ownTime, chordOf, valueOf, midi, line, restsFor, heldFrom, into, spell, timesOf, evOf, count, groupStarts, groupsIn, ratio, written } from './tune.js';
import { jumpText, endingText, timesText } from './form.js';
import { MARKS, headIn, lineEnds } from './marks.js';
import { called, colorOf } from './names.js';
import { staves, nothing, turnsOf } from './staves.js';
import { tabOf, setUp, joins } from './tab.js';
import { noteOn } from './holes.js';
import { SOUNDS, HITS, LEVEL, STRUM, soundCalled, inKit, drumsIn, drumsOn } from './sounds.js';
import { playerOf, strummer } from './backing.js';
import { sayShapes } from './chords.js';
import { numbered } from './numbers.js';
import { entries } from './round.js';

const STEPS = 'CDEFGAB';
/* Text in a file, without the control characters one can't have. */
const esc = (s) => String(s).replace(/[^\P{Cc}\t\n\r]|[\uFFFE\uFFFF]/gu, ' ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ACC = { '-2': 'flat-flat', '-1': 'flat', 0: 'natural', 1: 'sharp', 2: 'double-sharp' };

/** The beams of a measure's notes: for each event, one of begin/continue/end/hook for each beam. Four eighths go together, but on a rhythm
    and on sticks they're two and two, as they're said and tapped in. */
export function beams(tune, m) {
  const M = tune.measures[m], s = starts(M), ph = phase(tune, m), [count, unit] = timeAt(tune, m);
  const short = (e) => !isRest(e) && e.d < Q, pairs = beatOf(tune, m) === Q && (tune.rhythm ? tune.hit !== STRUM : tune.sticks && tune.clef !== 'drums');
  const eighths = (win) => M.ev.every((e, i) => Math.floor((s[i] + ph) / 96) !== win || (e.d === 24 && !e.dots && !e.tup && !isRest(e)));
  // A triplet has its own beam, or in one of quarters or longer each of those has.
  const groups = groupsIn(M);
  let first = 0, sum = 0;
  const home = M.ev.map((e, i) => {
    const t = s[i] + ph, g = groups[i];
    if (g) {
      if (groupStarts(e)) { first = i; sum = 0; }
      sum += written(e);
      return `g${first}.${g.unit < Q ? 0 : Math.ceil(sum / g.unit)}`;
    }
    if (unit === 8) return Math.floor(t / 72);
    if (count % 2 === 0 && !pairs && eighths(Math.floor(t / 96))) return `h${Math.floor(t / 96)}`;
    return Math.floor(t / Q);
  });
  const out = M.ev.map(() => []);
  for (let a = 0; a < M.ev.length;) {
    if (!short(M.ev[a])) { a++; continue; }
    let b = a;
    while (b + 1 < M.ev.length && short(M.ev[b + 1]) && home[b + 1] === home[a]) b++;
    if (b > a) {
      const levels = M.ev.slice(a, b + 1).map((e) => (e.d === 24 ? 1 : e.d === 12 ? 2 : 3));
      levels.forEach((n, k) => {
        for (let l = 1; l <= n; l++) {
          const before = k > 0 && levels[k - 1] >= l, behind = k < levels.length - 1 && levels[k + 1] >= l;
          out[a + k].push(before && behind ? 'continue' : before ? 'end' : behind ? 'begin' : k ? 'backward hook' : 'forward hook');
        }
      });
    }
    a = b + 1;
  }
  return out;
}

/* A chord symbol. What's added to its kind (an add9 is major 9), or changed in it (a 7b5 is dominant b5), is a degree. step: what's shown
   in place of its name, only to be looked at (lesson/score.js). */
function harmony(c, offset, step) {
  const at = offset ? `<offset>${offset}</offset>` : '';
  if (c.name === NONE) return `<harmony><root><root-step text="">C</root-step></root><kind text="${NONE}">none</kind>${at}</harmony>`;
  const x = chordOf(c.name), [kind, ...more] = x.kind.split(' ');
  const say = (tag, r) => `<${tag}-step>${r.step}</${tag}-step>${r.alter ? `<${tag}-alter>${r.alter}</${tag}-alter>` : ''}`;
  const text = KINDS.find(([k]) => k === x.kind)[1][0];
  const degrees = more.map((d) => { const n = d.replace(/\D/, ''); return `<degree><degree-value>${n}</degree-value><degree-alter>${d[0] === 'b' ? -1 : d[0] === '#' ? 1 : 0}</degree-alter><degree-type>${n === '5' ? 'alter' : 'add'}</degree-type></degree>`; }).join('');
  return `<harmony><root>${say('root', x.root)}</root>${step ? `<function>${step}</function>` : ''}<kind text="${esc(text)}">${kind}</kind>${x.bass ? `<bass>${say('bass', x.bass)}</bass>` : ''}${degrees}${at}</harmony>`;
}

/* A note's marks, and its finger, inside its <notations>. A portato is a dot and a line, since everybody draws those. */
const markXML = (x) => ({ 'detached-legato': '<staccato/><tenuto/>', 'breath-mark': '<breath-mark>comma</breath-mark>' })[x] || (x.startsWith('tremolo') ? `<tremolo type="single">${x.at(-1)}</tremolo>` : `<${x}/>`);
function marksXML(marks = [], finger = '') {
  const list = (where) => marks.filter((x) => MARKS[x].in === where).map(markXML).join('');
  return ['ornaments', 'technical', 'articulations'].map((where) => { const all = list(where) + (where === 'technical' ? finger : ''); return all && `<${where}>${all}</${where}>`; }).join('') + list();
}
/* The marks that lines.js draws. */
const OURS = /^(scoop|tremolo-\d|breath-mark|caesura)$/;
/* Its words: a syllable is the start, middle or end of a word by what the one before it does. breaks: those a line of them ends with. */
function wordsXML(e, joined, breaks) {
  return (e.ly || []).map((w, v) => {
    if (!w) return '';
    const on = w.to === '-', from = joined[v];
    joined[v] = on;
    return `<lyric number="${v + 1}"><syllabic>${from ? (on ? 'middle' : 'end') : on ? 'begin' : 'single'}</syllabic><text>${esc(w.t)}</text>${w.to === '_' ? '<extend/>' : ''}${breaks.has(w) ? '<end-line/>' : ''}</lyric>`;
  }).join('');
}

/* What it's called, on lines of its own over the words (names.js). They're numbered to come before
   those, and a staff's second voice (j) after its first. */
export const NAME_LINES = 'abcdefghijklmnop', HOLE_LINES = 'qrstuv';
const namedXML = (line, t) => `<lyric number="0${line}"><syllabic>single</syllabic><text>${esc(t)}</text></lyric>`;
const namesXML = (names, j) => names.map((t, k) => namedXML(NAME_LINES[8 * j + k], t)).join('');
/* Which way each strum goes is right under it, over those, as whoever's learning has it. Guitar books, and files, have a bow's marks. */
const STROKES = { 'down-bow': 'D', 'up-bow': 'U' };
const strokesXML = (e, j) => (e.marks || []).filter((y) => STROKES[y]).map((y) => namedXML(j, STROKES[y])).join('');
/* On a worksheet each has a second line, as wide as there's room to write one on: a letter takes less. */
const blanksXML = (kind) => (names, j) => namesXML(names.slice(0, 4).flatMap((t) => [t, kind === 'abc' ? 'mm' : 'mmm']), j);
/* Under those, its fingering on an instrument (is), which takes three lines: the first says which of its
   notes it is, for lines.js to put its picture there (holes.js). q: the highest of what's struck. */
function holesXML(is, q, j) {
  const k = q ? noteOn(is, midi(q)) : -1;
  return k < 0 ? '' : [k, 0, 0].map((t, i) => namedXML(HOLE_LINES[3 * j + i], String(t).padStart(2, '0'))).join('');
}

const pitchXML = (q) => `<pitch><step>${STEPS[q.n % 7]}</step>${q.a ? `<alter>${q.a}</alter>` : ''}<octave>${Math.floor(q.n / 7)}</octave></pitch>`;
/* Where one that's struck is on the staff: a rhythm's line is counted as the bottom one of five. */
const ONE = { n: 30 }, FOOT = { n: 26 };       // FOOT: where a stick stands, as far under the middle as the bottom of a barline
const struckXML = ({ n }) => `<unpitched><display-step>${STEPS[n % 7]}</display-step><display-octave>${Math.floor(n / 7)}</display-octave></unpitched>`;
const slideXML = (type, number) => `<slide type="${type}" line-type="solid" number="${number}"/>`;
/* What a note's in, when that's a triplet or the like: three of its length in the time of two, or of another's, which it says. */
const inGroup = (e, g) => (g ? `<time-modification><actual-notes>${g.of[0]}</actual-notes><normal-notes>${g.of[1]}</normal-notes>${g.unit && g.unit !== e.d ? `<normal-type>${VALUE_NAMES[g.unit]}</normal-type>` : ''}</time-modification>` : '');
/* A fifth of a beat isn't a whole number of ticks. How many times finer a tune's file counts, so that every length in it is
   whole; and how long an event is in one that does (g: what it's in). */
const common = (a, b) => (b ? common(b, a % b) : a);
function finer(tune) {
  let by = 1;
  for (const M of tune.measures) for (let v = 0; v < count(tune); v++) for (const e of evOf(M, v)) if (groupStarts(e)) { const [a, b] = ratio(e), need = a / common(a, 6 * b); by *= need / common(by, need); }
  return by;
}
const lasts = (e, g, by) => Math.round((g ? written(e) * g.of[1] / g.of[0] : e.len) * by);

/* The accidentals a staff shows in a measure, by pitch: what differs from the key, or from the last
   there was on its line, in either voice. */
function accidentals(tune, measures, m) {
  const reads = new Map(), out = new Map(), list = [], key = keyAt(tune, m);
  for (const [k, { [m]: M, [m - 1]: P }] of measures.entries()) {
    const s = starts(M);
    M.ev.forEach((e, i) => list.push({ t: s[i], k, e, held: heldFrom(M.ev[i - 1] || P?.ev.at(-1)) }));
  }
  for (const { e, held } of list.sort((x, y) => x.t - y.t || x.k - y.k)) {
    if (unpitched(e)) continue;
    for (const q of [...(e.grace || []), ...e.p]) {
      if (e.p.includes(q) && held.has(midi(q))) continue;
      const was = reads.get(q.n) ?? keyAlter(key, q.n);
      reads.set(q.n, q.a);
      if (was !== q.a) out.set(q, `<accidental>${ACC[q.a]}</accidental>`);
    }
  }
  return out;
}

/* Words, a sign and the like, over the music or under it. sound: what it does to how it's played. */
const directing = (inside, { where = 'above', offset = 0, voice = '', on = '', sound = '' } = {}) =>
  `<direction placement="${where}"><direction-type>${inside}</direction-type>${offset ? `<offset>${offset}</offset>` : ''}${voice && `<voice>${voice}</voice>`}${on}${sound && `<sound ${sound}/>`}</direction>`;

/* Writes a line's notes, a measure after another. voice: its number; staff: which of its part's (0
   when that has only one); alone: it's all the part has; k: which of the part's lines it is; chords:
   with the chord symbols; over: with the words over its staff, by that staff's first line; numbers: and
   where each voice of a round comes in (round.js); below: its fingers go under it; struck: 'rhythm', or
   'drums' (its part's number then says which is which); strums: all of a rhythm's notes are strummed; sticks: they're drawn as sticks; look: with what's only for reading it, { names,
   colors, numerals, blank }, and holes, whose fingerings; drawn: only to be looked at, so without its slides and the marks
   that lines.js draws; turns: where it changes its clef in the middle of a measure (staves.js); by: how many times finer than ours its
   file's time is. Returns (m, { acc, stem, last }) → XML. */
function writer(tune, { voice, staff, alone, k, chords, over, numbers, below, struck, strums, sticks, part, look, holes, drawn, turns, by }) {
  const joined = [], breaks = lineEnds(drawn ? [] : tune.measures.flatMap((M) => M.ev)), on = staff ? `<staff>${staff}</staff>` : '';
  /* What a note's head is like, and its color. lines.js draws the parentheses. */
  const headXML = (e, q) => {
    const is = struck === 'drums' ? inKit(q)?.head : headIn(e) || (strums ? 'slash' : ''), tint = look.colors && struck !== 'drums' && !strums && !unpitched(e) ? ` color="${colorOf(q)}"` : '';
    const round = !drawn && e.marks?.includes('parens') ? ' parentheses="yes"' : '';
    return is || tint || round ? `<notehead${tint}${round}>${is || 'normal'}</notehead>` : '';
  };
  /* The event at a place, as it's shown: what's strummed is in the middle of the staff, whatever notes it was. */
  const seen = (m, i) => {
    const e = tune.measures[m]?.ev[i];
    if (struck || !e || !strummed(e)) return e;
    const n = CLEFS[clefAt(tune.whole || tune, tune.v || 0, m, starts(tune.measures[m])[i])].top - 4;
    return { ...e, p: [{ n, a: keyAlter(keyAt(tune, m), n) }], fing: null };
  };
  const place = !struck ? pitchXML : struck === 'rhythm' ? () => struckXML(sticks ? FOOT : ONE) : struckXML, which = (q) => (struck === 'drums' ? `<instrument id="P${part}-I${inKit(q)?.key}"/>` : '');
  let before = null, slurs = 0, slides = 0, coming = new Map();                // before: the event before this one, in any measure; coming: what slides into the next, by which of its pitches
  const nextSlide = () => 4 * (k % 4) + slides++ % 4 + 1;
  return (m, { acc, stem = '', last }) => {
    const M = tune.measures[m], s = starts(M), groups = groupsIn(M), bm = beams(tune, m), names = look.names ? called(tune, m, look.names) : [], naming = look.blank === 'names' ? blanksXML(look.names) : namesXML;
    const note = (what, type, more = '', head = '') => `<note>${what}<voice>${voice}</voice>${type}${stem && `<stem>${stem}</stem>`}${head}${on}${more}</note>`;
    const direction = (inside) => directing(inside, { where: 'below', ...(alone ? {} : { voice, on }) });
    const texts = [...numbers.filter((x) => x.m === m).map((x) => ({ t: x.t, text: x.k, as: ' font-weight="bold" enclosure="circle"' })), ...(M.texts || []).filter((x) => (x.v || 0) === over)];
    /* slid: the number of the slide from the last of them, if there's one. */
    const graceXML = (e, slid, list = e.grace || []) => list.map((q, j) => {
      const one = list.length < 2, beam = one ? '' : [1, 2].map((l) => `<beam number="${l}">${j ? (j < list.length - 1 ? 'continue' : 'end') : 'begin'}</beam>`).join('');
      return note(`<grace${one ? ' slash="yes"' : ''}/>${place(q)}${which(q)}`, `<type>${one ? 'eighth' : '16th'}</type>${acc.get(q) || ''}`, beam + (slid && j === list.length - 1 ? `<notations>${slideXML('start', slid)}</notations>` : ''), headXML({}, q));
    }).join('');
    let x = '';
    M.ev.forEach((_, i) => {
      const e = seen(m, i), held = heldFrom(before), reached = before?.slur, hair = before?.hair;
      const following = i + 1 < M.ev.length ? seen(m, i + 1) : last ? null : seen(m + 1, 0);
      before = e;
      for (const { t, clef, j } of turns.get(m) || []) if (t && t === s[i] && j === k % 2) x += `<attributes>${clefXML(CLEFS[clef], staff)}</attributes>`;
      for (const { t, text, as = '' } of texts) if (t >= s[i] && t < s[i] + e.len) x += directing(`<words${as}>${esc(text)}</words>`, { offset: by * (t - s[i]), on });
      if (chords) for (const c of M.chords) if (c.t >= s[i] && c.t < s[i] + e.len) x += harmony(c, by * (c.t - s[i]), look.numerals && numbered(c.name, keyAt(tune, m), modeAt(tune, m), look.numerals));
      if (e.dyn) x += direction(`<dynamics><${e.dyn}/></dynamics>`);
      if (e.hair && e.hair !== hair) x += direction(`<wedge type="${e.hair === '<' ? 'crescendo' : 'diminuendo'}" number="${k + 1}"/>`);
      const lull = e.hair && e.hair !== following?.hair ? direction(`<wedge type="stop" number="${k + 1}"/>`) : '';
      const typed = (v) => `<type>${VALUE_NAMES[v.d]}</type>${'<dot/>'.repeat(v.dots)}`, type = e.full ? '' : typed(e), tup = inGroup(e, groups[i]), long = lasts(e, groups[i], by);
      const mark = groupStarts(e) ? '<tuplet type="start" bracket="yes"/>' : e.tup === 'e' ? '<tuplet type="stop"/>' : '';
      if (isRest(e)) {
        const say = (kind, len, more) => `<note><rest${kind}/><duration>${len}</duration><voice>${voice}</voice>${more}${on}${mark && `<notations>${mark}</notations>`}${naming(names[i] || [], k % 2)}</note>`;
        // In a pickup, or half of a measure, a rest for all of it is as long as it's written.
        if (e.full && M.len && !crooked(tune, m)) for (const r of restsFor(tune, m, phase(tune, m), e.len)) x += say('', by * r.len, typed(r));
        else x += say(e.full ? ' measure="yes"' : '', long, type + tup);
        x += lull;
        return;
      }
      // One slur ends before another starts on the same note, so they're numbered in turn.
      const number = () => (slurs + 1) % 2 + 2 * k + 1;
      const ends = reached && e.slur !== true ? `<slur type="stop" number="${number()}"/>` : '';
      if (e.slur && (!reached || e.slur === 's')) slurs++;
      const begins = e.slur && (!reached || e.slur === 's') ? `<slur type="start" number="${number()}"/>` : '';
      // What slides into it, and out of it. A slide in from its grace note goes from that one to this.
      const sliding = !drawn && !struck, arriving = coming, led = sliding && !!e.grace && !!e.marks?.includes('scoop') && nextSlide();
      if (led) arriving.set(e.p.length - 1, led);
      const leaving = new Map((e.slide && sliding ? into(e, following) : []).map(([j, to]) => [j, { to, number: nextSlide() }]));
      coming = new Map([...leaving.values()].map(({ to, number }) => [to, number]));
      const swept = drawn && (strums || strummed(e)), own = (e.marks || []).filter((y) => (drawn ? !OURS.test(y) && !(swept && STROKES[y]) : y !== 'scoop' || !led));
      x += graceXML(e, led);
      (struck === 'rhythm' ? e.p.slice(-1) : e.p).forEach((q, j) => {
        const id = midi(q), stop = held.has(id), start = !!e.tie && !!following?.p.some((y) => midi(y) === id);
        const finger = !struck && e.fing?.[j] ? `<fingering${below ? ' placement="below"' : ''}>${esc(e.fing[j])}</fingering>` : '';
        const slid = (arriving.has(j) ? slideXML('stop', arriving.get(j)) : '') + (leaving.has(j) ? slideXML('start', leaving.get(j).number) : '');
        const marks = `${stop ? '<tied type="stop"/>' : ''}${start ? '<tied type="start"/>' : ''}${j ? '' : ends + begins + mark}${slid}${marksXML(j ? own.filter((y) => y === 'arpeggiate') : own, finger)}`;
        x += note(`${j ? '<chord/>' : ''}${place(q)}<duration>${long}</duration>${stop ? '<tie type="stop"/>' : ''}${start ? '<tie type="start"/>' : ''}${which(q)}`, type + (acc.get(q) || '') + tup,
          `${j ? '' : bm[i].map((b, l) => `<beam number="${l + 1}">${b}</beam>`).join('')}${marks && `<notations>${marks}</notations>`}${j ? '' : (swept ? strokesXML(e, k % 2) : '') + naming(names[i] || [], k % 2) + (holes ? holesXML(holes, unpitched(e) ? undefined : e.p.findLast((y) => !held.has(midi(y))), k % 2) : '') + wordsXML(e, joined, breaks)}`, headXML(e, q));
      });
      x += lull;
    });
    return x;
  };
}

/* The same notes on a staff of strings (tab.js), under the one they're on: at: where each is played;
   says: what's over the first of them; drawn: only to be looked at, so one that's held on isn't there
   again, and a fret is how many semitones up it is, and a hundred for each line or space (lines.js
   writes what's said for that). */
function tabWriter(tune, { voice, staff, tab, lines, at, drawn, says, by }) {
  let before = null;
  const joined = drawn ? [] : joins(tune, tab, at).map((x, n) => ({ ...x, number: n % 6 + 1 }));
  /* What joins one of an event's pitches to others on its string, in its <notations> or their <technical>. */
  const joinXML = (e, j, slides) => joined.filter((x) => slides === (x.by === 'slide')).map(({ by, number, ...x }) => [x.f === e && x.k === j && 'stop', x.e === e && x.j === j && 'start'].filter(Boolean).map((type) => (slides ? slideXML(type, number)
    : `<${by} type="${type}" number="${number}">${type === 'start' ? by[0].toUpperCase() : ''}</${by}>`)).join('')).join('');
  return (m, { last }) => {
    const M = tune.measures[m], groups = groupsIn(M);
    return (m || !says ? '' : directing(`<words>${esc(says)}</words>`, { on: `<staff>${staff}</staff>` })) + M.ev.map((e, i) => {
      const held = heldFrom(before), following = M.ev[i + 1] || (last ? null : tune.measures[m + 1]?.ev[0]);
      before = e;
      const long = lasts(e, groups[i], by), type = e.full ? '' : `<type>${VALUE_NAMES[e.d]}</type>${'<dot/>'.repeat(e.dots)}${inGroup(e, groups[i])}`, tail = `<staff>${staff}</staff>`;
      // A triplet's number is over the staff.
      const mark = groupStarts(e) ? '<tuplet type="start" bracket="no" show-number="none"/>' : e.tup === 'e' ? '<tuplet type="stop"/>' : '';
      const on = (w, q, more = '') => `<technical><string>${w.s + 1}</string><fret>${drawn ? w.k + 100 * Math.max(0, q.n - lines[w.s].n) : lines[w.s].fret(w.k)}</fret>${more}</technical>`;
      const grace = (e.grace || []).map((q) => { const w = at.get(q); return w ? `<note><grace/>${pitchXML(q)}<voice>${voice}</voice><type>eighth</type><stem>none</stem>${tail}<notations>${on(w, q)}</notations></note>` : ''; }).join('');
      const list = strummed(e) ? [] : e.p.map((q, i) => ({ q, i, w: at.get(e)[i] })).filter(({ w }) => w && !(drawn && w.held));
      if (!list.length) return `${grace}<note><rest${e.full ? ' measure="yes"' : ''}/><duration>${long}</duration><voice>${voice}</voice>${type}${tail}${mark && `<notations>${mark}</notations>`}</note>`;
      return grace + list.map(({ q, i, w }, j) => {
        const id = midi(q), stop = !drawn && held.has(id), start = !drawn && !!e.tie && !!following?.p.some((y) => midi(y) === id), is = (tag) => (stop ? `<${tag} type="stop"/>` : '') + (start ? `<${tag} type="start"/>` : '');
        return `<note>${j ? '<chord/>' : ''}${pitchXML(q)}<duration>${long}</duration>${is('tie')}<voice>${voice}</voice>${type}<stem>none</stem>${headIn(e) === 'x' ? '<notehead>x</notehead>' : ''}${tail}<notations>${is('tied')}${j ? '' : mark}${joinXML(e, i, true)}${on(w, q, joinXML(e, i, false))}</notations></note>`;
      }).join('');
    }).join('');
  };
}
/* Which strings it has, and where a capo is. */
function stringsXML(tab, lines, staff) {
  const capo = tab.capo || 0;
  const tuned = lines.map(({ open }, s) => { const { n, a } = spell(open - capo, 0); return `<staff-tuning line="${lines.length - s}"><tuning-step>${STEPS[n % 7]}</tuning-step>${a ? `<tuning-alter>${a}</tuning-alter>` : ''}<tuning-octave>${Math.floor(n / 7)}</tuning-octave></staff-tuning>`; });
  return `<staff-details number="${staff}"><staff-lines>${lines.length}</staff-lines>${tuned.reverse().join('')}${capo ? `<capo>${capo}</capo>` : ''}</staff-details>`;
}

/* What a part sounds like, for other programs (MIDI's tenth channel is only for drums). used: which
   of a drum set's there are; hand: who strums, if that's all there is on it. */
function played({ sound: is, level, name: called, tab, holes }, p, used, hand) {
  const sound = is === STRUM ? hand : is;
  const drums = HITS[sound] ? [{ id: `P${p + 1}-I1`, ...HITS[sound] }] : used && used.map((x) => ({ id: `P${p + 1}-I${x.key}`, ...x }));
  if (drums) {
    return drums.map(({ id, name, xml }) => `<score-instrument id="${id}"><instrument-name>${name}</instrument-name>${xml ? `<instrument-sound>${xml}</instrument-sound>` : ''}</score-instrument>`).join('')
      + drums.map(({ id, key }) => `<midi-instrument id="${id}"><midi-channel>10</midi-channel><midi-program>1</midi-program><midi-unpitched>${key + 1}</midi-unpitched><volume>${level}</volume></midi-instrument>`).join('');
  }
  if (sound === 'piano' && level === LEVEL && !tab && !holes && (soundCalled(called) || sound) === sound) return '';
  const { name, program, xml } = SOUNDS[sound], id = `P${p + 1}-I1`;
  return `<score-instrument id="${id}"><instrument-name>${name}</instrument-name><instrument-sound>${xml}</instrument-sound></score-instrument>`
    + `<midi-instrument id="${id}"><midi-channel>${p < 9 ? p + 1 : p + 2}</midi-channel><midi-program>${program}</midi-program><volume>${level}</volume></midi-instrument>`;
}

/* A clef: one of CLEFS, or a tab's or a drum's own. staff: which of its part's it's for (0 when that has only one). */
const clefXML = ({ sign, line, octave }, staff) => `<clef${staff ? ` number="${staff}"` : ''}><sign>${sign}</sign>${line ? `<line>${line}</line>` : ''}${octave ? `<clef-octave-change>${octave}</clef-octave-change>` : ''}</clef>`;
const keyXML = (tune, m) => `<key><fifths>${keyAt(tune, m)}</fifths><mode>${modeAt(tune, m)}</mode></key>`;
/* What every part's measures have alike: { open (its tag), key and time (when they're shown), left
   and right (its barlines) }. */
function frame(whole, last, lines) {
  const tune = { ...whole, measures: whole.measures.slice(0, last + 1) };
  let number = 0, shown = null;
  return tune.measures.map((M, m) => {
    const part = (m === 0 && !!tune.pickup) || !!M.cont;
    if (!part) number++;
    const open = `<measure number="${part ? (m ? `X${number}` : 0) : number}"${part ? ' implicit="yes"' : ''}>${(lines ? lines.has(m) : tune.measures[m].nl) ? '<print new-system="yes"/>' : ''}`;
    // One that's crooked has a signature that says so, and one split in two says what both halves come to.
    const size = tune.measures[m + 1]?.cont ? cap(tune, m) + cap(tune, m + 1) : crooked(tune, m) ? cap(tune, m) : full(tune, m);
    const sign = M.cont ? shown : size === full(tune, m) ? timeAt(tune, m) : ownTime(tune, m, size);
    const time = String(sign) === String(shown) ? '' : `<time><beats>${sign[0]}</beats><beat-type>${sign[1]}</beat-type></time>`;
    shown = sign;
    const starting = M.end && tune.measures[m - 1]?.end !== M.end, stopping = M.end && (m === last || tune.measures[m + 1].end !== M.end);
    const numbers = timesOf(M.end), nth = `<ending number="${numbers.join(', ')}"`;
    const left = M.rs || starting ? `<barline location="left">${M.rs ? '<bar-style>heavy-light</bar-style>' : ''}${starting ? `${nth} type="start"${numbers.length > 1 ? `>${endingText(M.end)}</ending>` : '/>'}` : ''}${M.rs ? '<repeat direction="forward"/>' : ''}</barline>` : '';
    const ends = m === last && !tune.more;
    const right = M.re || stopping || M.dbl || ends
      ? `<barline location="right">${M.re || ends ? '<bar-style>light-heavy</bar-style>' : M.dbl ? '<bar-style>light-light</bar-style>' : ''}${stopping ? `${nth} type="${M.re ? 'stop' : 'discontinue'}"/>` : ''}${M.re ? `<repeat direction="backward"${M.x ? ` times="${M.x}"` : ''}/>` : ''}</barline>` : '';
    return { open, key: m && M.key !== undefined ? keyXML(tune, m) : '', time, left, right };
  });
}

/* A tempo mark, by the beat it counts. */
function tempoXML(tune, m) {
  const beat = beatOf(tune, m), { d, dots } = valueOf(beat);
  const swing = !m && tune.swing ? `<swing><first>${tune.swing > 1 ? 2 : 3}</first><second>${tune.swing > 1 ? 1 : 2}</second><swing-type>eighth</swing-type></swing>` : '';
  return `<direction placement="above"><direction-type><metronome><beat-unit>${VALUE_NAMES[d]}</beat-unit>${dots ? '<beat-unit-dot/>' : ''}<per-minute>${m ? tune.measures[m].tempo : tune.tempo}</per-minute></metronome></direction-type><sound tempo="${pace(tune, m) / Q}">${swing}</sound></direction>`;
}
/* What's over the start of a measure, and at its end, for all the staves (form.js). */
const SENDS = { dc: 'dacapo="yes"', ds: 'dalsegno="segno"', fine: 'fine="yes"', to: 'tocoda="coda"' };
const opens = (tune, m, { sec, sign, tempo }) => (sign ? directing(`<${sign}/>`, { sound: `${sign}="${sign}"` }) : '') + (sec ? directing(`<rehearsal>${esc(sec)}</rehearsal>`) : '') + (!m || tempo ? tempoXML(tune, m) : '');
const closes = (tune, m, { jump, x }, drawn) => (x && !drawn ? directing(`<words>${timesText(x)}</words>`) : '') + (jump ? directing(`<words>${jumpText(tune, m)}</words>`, { sound: SENDS[jump] }) : '');

/** The tune as MusicXML text. lines: also says which measures start a line of music, and has the
    names and colors of the notes when the tune shows them, and whose part it is when it's only one's, where
    a page has who wrote the words (for the editor's own view and for printing, lines.js). keepBlank: with the empty measures at the end, which a finished file leaves
    out. */
export function toXML(tune, { lines = null, keepBlank = false, tabs = true } = {}) {
  const last = keepBlank ? tune.measures.length - 1 : lastUsed(tune), bars = frame(tune, last, lines), look = lines ? tune : {}, by = finer(tune);
  // Staves joined with a brace are one part, as a piano's are, and so are one and its tab.
  const parts = [];
  // Sticks are drawn as a rhythm is, but a file has the notes.
  for (const s of staves(tune).map((x) => (lines && x.sticks ? { ...x, rhythm: true, struck: true } : { ...x, sticks: false }))) if (s.brace) parts.at(-1).push(s); else parts.push([s]);
  const music = parts.map((list, p) => {
    const each = [], many = list.length > 1 || (tabs && list.some((s) => s.tab)), { struck, rhythm } = list[0];
    list.forEach((s, k) => {
      const { v, two, clef, tab, holes, sound } = s, views = (two ? [v, v + 1] : [v]).map((w) => line(tune, w)), n = each.length, turns = turnsOf(tune, s);
      each.push({ clef: struck ? { sign: 'percussion' } : CLEFS[clef], turns, views, details: struck && `<staff-details><staff-lines>${rhythm ? 1 : 5}</staff-lines></staff-details>`,
        write: views.map((L, j) => writer(L, { voice: n * 4 + j + 1, staff: many ? n + 1 : 0, alone: !many && !two, k: n * 2 + j, chords: !p && !n && !j, over: j ? undefined : v, numbers: v || j ? [] : entries(tune), below: k > 0, struck: rhythm ? 'rhythm' : struck && 'drums', strums: sound === STRUM, sticks: s.sticks, part: p + 1, look, holes: lines && holes, drawn: !!lines, turns, by })) });
      if (!tab || !tabs) return;
      const { lines: on, at } = tabOf(tune, v);
      each.push({ clef: { sign: 'TAB', line: 5 }, views, details: stringsXML(tab, on, n + 2), write: views.map((L, j) => tabWriter(L, { voice: (n + 1) * 4 + j + 1, staff: n + 2, tab, lines: on, at, drawn: !!lines, says: lines && !j && setUp(tab), by })) });
    });
    let out = '';
    bars.forEach(({ open, key, time, left, right }, m) => {
      const M = tune.measures[m];
      const clefs = each.map(({ clef, turns }, n) => { const is = m ? CLEFS[turns?.get(m)?.find((x) => !x.t)?.clef] : clef; return is ? clefXML(is, many && n + 1) : ''; }).join('');
      // One with no notes to name doesn't show the key, but a file says it.
      const signed = (is) => (!struck || !is ? is : lines ? (m ? '' : '<key><fifths>0</fifths></key>') : is.replace('<key>', '<key print-object="no">'));
      const attrs = m ? signed(key) + time + clefs : `<divisions>${Q * by}</divisions>${signed(keyXML(tune, 0))}${time}${many ? `<staves>${each.length}</staves>` : ''}${clefs}${each.map((x) => x.details || '').join('')}`;
      const back = `<backup><duration>${by * cap(tune, m)}</duration></backup>`;
      const notes = each.flatMap(({ views, write }) => {
        const acc = struck ? new Map() : accidentals(tune, views.map((L) => L.measures), m);
        // A second voice with nothing to say in a measure isn't there; when it is, their stems go apart.
        const two = views.length > 1 && !nothing(views[1].measures[m].ev);
        const said = write.map((w, j) => w(m, { acc, last: m === last, stem: two ? (j ? 'down' : 'up') : struck ? 'up' : '' }));
        return two ? said : said.slice(0, 1);
      });
      out += `${open}${left}${attrs && `<attributes>${attrs}</attributes>`}${p ? '' : opens(tune, m, M)}${notes.join(back)}${p ? '' : closes(tune, m, M, !!lines)}${right}</measure>`;
    });
    return out;
  });
  // Hands and feet are all said, which is how a file says that's what they are (takeDrums).
  const used = ({ v, two, sound, kit }) => sound === 'drums' && kit ? drumsOn(kit) : sound === 'drums' && drumsIn((two ? [v, v + 1] : [v]).flatMap((w) => line(tune, w).measures.slice(0, last + 1).flatMap((M) => M.ev)));
  const names = parts.map(([s], p) => `<score-part id="P${p + 1}"><part-name>${esc(s.name || (parts.flat().length > 1 ? '' : s.sound === STRUM ? 'Strums' : s.rhythm ? 'Rhythm' : s.kit ? 'Body percussion' : s.struck ? 'Drums' : 'Melody'))}</part-name>${played(s, p, used(s), strummer(tune, s.sound))}</score-part>`);
  // What only we have. instruments: what the tab or the fingerings under each staff are for; sticks: and whether its notes are.
  const own = Object.entries({ chords: (tune.chordsBy || tune.chordsLevel !== undefined) && `${playerOf(tune)} ${tune.chordsLevel ?? LEVEL}`, names: tune.names, colors: tune.colors && 'yes', numerals: tune.numerals, shapes: tune.shapes && sayShapes(tune.shapes), instruments: staves(tune).map((s) => s.tab?.is || s.holes || '').join().replace(/,+$/, ''), sticks: staves(tune).map((s) => (s.sticks ? 'yes' : '')).join().replace(/,+$/, ''), lines: tune.per, round: tune.round && [tune.round.n, tune.round.by, tune.round.times].join(' '),
    below: tune.below && esc(tune.below) })
    .filter(([, is]) => is).map(([name, is]) => `<miscellaneous-field name="${name}">${is}</miscellaneous-field>`).join('');
  return '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">\n'
    + `<score-partwise version="4.0"><work><work-title>${esc(tune.title)}</work-title></work>`
    + `<identification>${tune.composer ? `<creator type="composer">${esc(tune.composer)}</creator>` : ''}${lines && tune.part ? `<creator type="lyricist">${esc(tune.name)}</creator>` : ''}<encoding><software>Notation Station</software></encoding>${own && `<miscellaneous>${own}</miscellaneous>`}</identification>`
    + `<part-list>${names.join('')}</part-list>${music.map((x, p) => `<part id="P${p + 1}">${x}</part>`).join('')}</score-partwise>`;
}
