/* A MusicXML file as a tune (tune.js): ours, or another program's. xml.js writes them. */
import { Q, MOST_BELOW, PER, VALUES, VALUE_NAMES, KINDS, NONE, MODES, CLEFS, DOWN, midi, full, cap, count, crooked, ownTime, timeAt, keyAt, modeAt, pace, isRest, silent, beatOf, chordOf, valueOf, tidy, carried, evOf, every, shift, apart, putTexts, putTimed, settle, starts, drumNear, MOST_TIMES, canGroup, grouped, unitOf, written as long } from './tune.js';
import { jumpFrom, endingFrom, timesFrom } from './form.js';
import { MARKS, DYNAMICS, headIn, marksFrom, lineStarts } from './marks.js';
import { NAMES } from './names.js';
import { beamsFrom } from './beams.js';
import { MOST, usualSound } from './staves.js';
import { TABS, tabLike, strings, putOn } from './tab.js';
import { HOLES } from './holes.js';
import { LEVEL, STICKS, STRUM, KIT, BODY, soundFrom, soundCalled, hitFrom, kitFrom } from './sounds.js';
import { PLAYERS, STYLES } from './backing.js';
import { readShapes } from './chords.js';
import { NUMERALS } from './numbers.js';
import { roundFrom } from './round.js';

const STEPS = 'CDEFGAB';
const kid = (el, tag) => [...el.children].find((c) => c.nodeName === tag);
const text = (el, sel) => el?.querySelector(sel)?.textContent.trim().replace(/\s+/g, ' ') || '';
const num = (el, sel) => Number(text(el, sel));
const acc = (v) => (v > 0 ? '#' : v < 0 ? 'b' : '');
const cant = (number, what) => new Error(`Measure ${number} has ${what}`);
const RHYTHM = 'a rhythm that can’t be written here yet';

/* The marks a <note> has. A tremolo from one note to another isn't one. */
const single = (x) => !/^(start|stop)$/.test(x.getAttribute('type'));
function marksOf(x) {
  return marksFrom([...x.querySelectorAll('notations *')].map((y) => {
    if (y.nodeName === 'tremolo') return single(y) && `tremolo-${Math.min(3, Number(y.textContent) || 3)}`;
    return y.nodeName === 'spiccato' ? 'staccatissimo' : y.nodeName;
  }));
}
/* The note a <note> has, but for its time and pitch: its marks, words and how it's written. */
function written(x) {
  const e = {}, marks = marksOf(x), ly = [];
  if (marks.length) e.marks = marks;
  for (const w of x.querySelectorAll('lyric')) {
    const v = Math.max(0, Math.min(7, (parseInt(w.getAttribute('number'), 10) || 1) - 1));
    const t = [...w.children].filter((y) => /^(text|elision)$/.test(y.nodeName)).map((y) => y.textContent || ' ').join('').trim();
    while (ly.length < v) ly.push(null);
    ly[v] = t ? { t, ...(/begin|middle/.test(text(w, 'syllabic')) ? { to: '-' } : kid(w, 'extend') ? { to: '_' } : {}), ...(kid(w, 'end-line') || kid(w, 'end-paragraph') ? { ends: true } : {}) } : null;
  }
  while (ly.length && !ly.at(-1)) ly.pop();
  if (ly.length) e.ly = ly;
  return e;
}
/* What a <note>'s head is like, as the names of marks. */
const HEADS = { x: 'x', cross: 'x', slash: 'slash', diamond: 'diamond' };
const headsOf = (x) => { const el = kid(x, 'notehead'), is = HEADS[el?.textContent.trim()]; return [...(is ? [is] : []), ...(el?.getAttribute('parentheses') === 'yes' ? ['parens'] : [])].join(' '); };
/* A finger, on its pitch till the note has all of them; something longer isn't one. */
const fingerOf = (x) => { const f = text(x, 'notations fingering').replace(/[\s&]/g, ''); return f.length > 3 ? '' : f; };
/* A mark on a note there's no place for, in a part with a tab or without. A wavy line only says how long a trill is. */
const strange = (x, tab) => (x.nodeName === 'fingering' ? x.textContent.trim().length > 3 : x.nodeName === 'tremolo' ? !single(x) : !MARKS[x.nodeName] && !/^(spiccato|wavy-line|accidental-mark|hammer-on|pull-off)$/.test(x.nodeName) && !(tab && /^(string|fret)$/.test(x.nodeName)));
const TAB = 'tab';           // as a clef
const pitchOf = (el) => ({ n: num(el, 'octave') * 7 + STEPS.indexOf(text(el, 'step')), a: Math.round(num(el, 'alter')) || 0 });
/* One that's struck: where it is on the staff, whether it has an ordinary head, and which of its part's
   instruments it's on (drumsOf). */
const struckOf = (x, el) => ({ n: (num(el, 'display-octave') || 4) * 7 + Math.max(0, STEPS.indexOf(text(el, 'display-step') || 'B')), a: 0, plain: /^(normal)?$/.test(text(x, 'notehead')), id: kid(x, 'instrument')?.id });
/* A chord symbol, by its kind and what's added to that or changed in it, or else by what the file says is written there. One we have no name for goes by its kind. */
const OTHER = { 'dominant #5': 'aug7', 'dominant no3 4': '7sus4', 'suspended-fourth 9': '9sus4', 'major 2': 'add9', 'major 4': 'add11' };
function chordFrom(x, lost) {
  if (text(x, 'kind') === 'none') return NONE;
  const root = kid(x, 'root'), bass = kid(x, 'bass'), kind = text(x, 'kind'), more = [...x.querySelectorAll('degree')].map((d) => [num(d, 'degree-value'), text(d, 'degree-type') === 'subtract' ? 'no' : acc(num(d, 'degree-alter'))]).sort(([a], [b]) => a - b).map(([n, a]) => a + n);
  const named = (q) => (root && q !== undefined && chordOf(`${text(root, 'root-step')}${acc(num(root, 'root-alter'))}${q}${bass ? `/${text(bass, 'bass-step')}${acc(num(bass, 'bass-alter'))}` : ''}`)?.name) || null, of = (id) => KINDS.find(([k]) => k === id)?.[1][0] ?? OTHER[id];
  const name = named(of([kind, ...more].join(' '))) || named(kid(x, 'kind')?.getAttribute('text') || undefined);
  if (name) return name;
  lost.add(named(of(kind)) ? 'added notes in chord symbols' : 'some chord symbols');
  return named(of(kind));
}

/* How fast a direction, or the whole file, says it goes, in quarter notes a minute, or 0. */
function quarters(x) {
  const sound = Number(x.querySelector('sound[tempo]')?.getAttribute('tempo')), met = x.querySelector('metronome'), unit = VALUES.find((d) => VALUE_NAMES[d] === text(met, 'beat-unit'));
  return sound > 0 ? sound : num(met, 'per-minute') > 0 && unit ? num(met, 'per-minute') * unit * (met.querySelector('beat-unit-dot') ? 1.5 : 1) / Q : 0;
}
/* D.C., D.S., Fine or To Coda, if that's what a direction is: by how it's played, or what it says. */
const jumpIn = (sound, said) => [['dacapo', 'dc'], ['dalsegno', 'ds'], ['fine', 'fine'], ['tocoda', 'to']].find(([k]) => sound?.hasAttribute(k))?.[1] || jumpFrom(said);

/* A part as it's in the file: { bars: [{ len, size, time, key ({ key, mode }, where it's given),
   tempo, implicit, chords, texts, sec, sign, nl, jump, dbl, rs, re, x, end }], lines: Map(staff, voice →
   { staff, voice, bars: [notes] }), clefs (by staff), turns (where a staff changes to another: { staff, m, t, clef }), strung (by staff: { opens (its strings from the
   top line, or null), capo }), moved (what's added to its pitches to sound), loud, wedges, slurs, slides and
   hammers (hammer-ons and pull-offs), each from one note to another }. A note: { t, len, p, tie, … }, and on a tab on: the string and
   fret of each pitch; and in a triplet or the like d, dots, tup, of (so many in the time of so many), and whether the file says it's the
   first in it (opens) or the last (shuts). */
function readPart(part, lost) {
  const out = { bars: [], lines: new Map(), clefs: new Map(), turns: [], strung: new Map(), staves: 1, moved: null, loud: [], wedges: [], slurs: [], slides: [], hammers: [] };
  const sung = new Set(), struck = new Map();              // the staves with pitches on them; and by staff, what's there that has none
  // Where our own rounds come in is found from what the round is (round.js).
  const numbered = part.ownerDocument.querySelector('miscellaneous-field[name="round"]') ? 'words[enclosure="circle"]' : null;
  const beamed = !!part.querySelector('beam');
  const lineOf = (staff, voice) => {
    const id = `${staff} ${voice}`;
    if (!out.lines.has(id)) out.lines.set(id, { staff, voice: parseInt(voice, 10) || 0, bars: [], open: new Map(), graces: [] });
    return out.lines.get(id);
  };
  /* What joins a note to one before it, or to one that's to come: its line keeps which are open. */
  function join(x, e, L) {
    for (const s of x.querySelectorAll('slur, slide, glissando, hammer-on, pull-off')) {
      const is = s.nodeName, id = `${is} ${s.getAttribute('number') || '1'}`, kind = s.getAttribute('type'), from = L.open.get(id);
      if (kind === 'stop' && from) {
        // From a grace note, it slides in.
        if (from.p) (is === 'slur' ? out.slurs : /^[sg]/.test(is) ? out.slides : out.hammers).push([from, e]); else if (from === e.grace?.at(-1) && !e.marks?.includes('scoop')) (e.marks ||= []).push('scoop');
        L.open.delete(id);
      }
      if (kind === 'start') L.open.set(id, e);
    }
  }
  let div = 1, time = [4, 4], ending = 0, began = 0, on = null, next = {};     // on: the line the last note went to; next: what's said for the measure to come
  [...part.querySelectorAll(':scope > measure')].forEach((el, m) => {
    const bar = { chords: [], texts: [], number: el.getAttribute('number') || m + 1, implicit: el.getAttribute('implicit') === 'yes', ...next };
    if (bar.time) time = bar.time;
    next = {};
    let t = 0, start = 0, furthest = 0, closing = false;
    const offset = (x) => { const o = kid(x, 'offset'); return t + (o ? Number(o.textContent) / div * Q : 0); };
    for (const x of el.children) {
      if (x.nodeName === 'attributes') {
        if (x.querySelector('divisions')) div = num(x, 'divisions') || 1;
        if (x.querySelector('staves')) out.staves = num(x, 'staves') || 1;
        const k = kid(x, 'key'), b = kid(x, 'time'), move = kid(x, 'transpose');
        if (k && text(k, 'fifths')) (t ? next : bar).key = { key: Math.max(-7, Math.min(7, num(k, 'fifths'))), mode: Object.hasOwn(MODES, text(k, 'mode')) ? text(k, 'mode') : '' };
        if (b && num(b, 'beats') && num(b, 'beat-type')) { const is = [num(b, 'beats'), num(b, 'beat-type')]; if (t) next.time = is; else time = is; }
        for (const c of x.querySelectorAll('clef')) {
          const staff = c.getAttribute('number') || '1', known = out.clefs.get(staff);
          const is = text(c, 'sign') === 'TAB' ? TAB : text(c, 'sign') === 'percussion' ? 'drums' : Object.keys(CLEFS).find((y) => CLEFS[y].sign === text(c, 'sign') && CLEFS[y].line === (num(c, 'line') || CLEFS[y].line) && (CLEFS[y].octave || 0) === num(c, 'clef-octave-change'));
          if (!known) { out.clefs.set(staff, is || 'treble'); if (!is) lost.add('the clef (it’s in treble clef here)'); }
          else if (is !== known && [is, known].some((y) => y === TAB || y === 'drums')) lost.add('changes of clef');
          else out.turns.push({ staff, m, t, clef: is || { G: 'treble', F: 'bass' }[text(c, 'sign')] || 'alto' });
          if (known && !is) lost.add('some clefs (with others in their place)');
        }
        for (const s of x.querySelectorAll('staff-details')) {
          const staff = s.getAttribute('number') || '1', tuned = [...s.querySelectorAll('staff-tuning')], n = Math.min(12, num(s, 'staff-lines') || tuned.length || 6);
          const opens = Array(n).fill(null);
          for (const y of tuned) opens[n - Number(y.getAttribute('line'))] = midi({ n: num(y, 'tuning-octave') * 7 + STEPS.indexOf(text(y, 'tuning-step')), a: num(y, 'tuning-alter') });
          if (!out.strung.has(staff)) out.strung.set(staff, { opens: opens.slice(0, n), capo: num(s, 'capo'), lines: num(s, 'staff-lines') });
        }
        if (move) { const by = num(move, 'octave-change'); out.moved = { steps: num(move, 'diatonic') + 7 * by, semis: num(move, 'chromatic') + 12 * by }; }
      } else if (x.nodeName === 'print') { if (x.getAttribute('new-system') === 'yes') bar.nl = true; } else if (x.nodeName === 'backup') t -= num(x, 'duration') / div * Q;
      else if (x.nodeName === 'forward') t += num(x, 'duration') / div * Q;
      else if (x.nodeName === 'barline') {
        const e = kid(x, 'ending'), r = kid(x, 'repeat');
        if (text(x, 'bar-style') === 'light-light' && x.getAttribute('location') !== 'left') bar.dbl = true;
        if (r?.getAttribute('direction') === 'forward') bar.rs = true;
        if (r?.getAttribute('direction') === 'backward') {
          const times = Number(r.getAttribute('times'));
          bar.re = true;
          if (times > 2) bar.x = Math.min(times, MOST_TIMES);
          if (times > MOST_TIMES) lost.add('repeats played more than nine times');
        }
        if (e?.getAttribute('type') === 'start') {
          const nth = e.getAttribute('number') || '';
          ending = endingFrom(nth);
          if (/\d/.test(nth) && !ending) lost.add('endings after the ninth');
        } else if (e) closing = true;
      } else if (x.nodeName === 'harmony') {
        const name = chordFrom(x, lost);
        if (name) bar.chords.push({ t: Math.round(offset(x)), name });
      } else if (x.nodeName === 'direction') {
        const when = began + offset(x), on = { staff: text(x, 'staff') || '1', voice: text(x, 'voice') };
        // Words come in pieces when some are in another font.
        const said = [...x.children].map((d) => [...d.querySelectorAll('words')].map((w) => w.textContent).join('')).join(' ').replace(/\s+/g, ' ').trim(), jump = jumpIn(kid(x, 'sound'), said), sign = x.querySelector('segno, coda')?.nodeName;
        if (jump) bar.jump = jump; else if (sign) Object.assign(bar, { sign, meant: !!kid(x, 'sound')?.hasAttribute(sign) });
        if (text(x, 'rehearsal')) bar.sec = text(x, 'rehearsal').slice(0, 30);
        if (said && !jump && !(numbered && x.querySelector(numbered)) && !(sign && /^(segno|coda)$/i.test(said))) bar.texts.push({ t: Math.round(offset(x)), text: said.slice(0, 80).trim(), staff: on.staff });
        if (quarters(x) && x.querySelector('metronome')?.getAttribute('print-object') !== 'no') (t ? next : bar).tempo = quarters(x);
        const how = DYNAMICS.find((d) => x.querySelector(`dynamics > ${d}`));
        if (how) out.loud.push({ t: when, how, ...on });
        for (const w of x.querySelectorAll('wedge')) {
          const kind = w.getAttribute('type'), id = w.getAttribute('number') || '1';
          const open = out.wedges.findLast((y) => y.to === undefined && y.id === id);
          if (kind === 'stop') { if (open) open.to = when; } else if (kind !== 'continue') out.wedges.push({ t: when, way: kind === 'crescendo' ? '<' : '>', id, ...on });
        }
      } else if (x.nodeName === 'sound') bar.jump ||= jumpIn(x, '');
      else if (x.nodeName === 'note') {
        const len = num(x, 'duration') / div * Q, chord = !!kid(x, 'chord'), pitch = kid(x, 'pitch'), drum = kid(x, 'unpitched'), q = pitch ? pitchOf(pitch) : drum && struckOf(x, drum);
        // Notes for another player and what the file hides from the page aren't written.
        const cue = kid(x, 'cue');
        const staff = text(x, 'staff') || '1';
        const L = cue || x.getAttribute('print-object') === 'no' ? null : chord && on?.staff === staff ? on : lineOf(staff, text(x, 'voice') || '1');
        const notes = L && (L.bars[m] ||= []);
        on = L;
        if (kid(x, 'grace')) { if (L && q) { L.graces.push(q); join(x, q, L); } continue; }
        if (!chord) { start = t; t += len; furthest = Math.max(furthest, t); }
        if (cue) lost.add('cue notes');
        if (pitch) sung.add(staff);
        if (drum) struck.set(staff, [...(struck.get(staff) || []), q]);
        if (!L) continue;
        if (q && fingerOf(x)) q.f = fingerOf(x);
        if (q && headsOf(x)) q.h = headsOf(x);
        if (q && out.clefs.get(staff) === TAB) q.on = [num(x, 'technical > string'), num(x, 'technical > fret')];
        const tie = !!x.querySelector('tie[type="start"]'), with1 = chord && notes.at(-1);
        if (with1?.t === start) { if (q && !with1.p.some((y) => y.n === q.n && y.a === q.a && y.id === q.id)) { with1.p.push(q); with1.p.sort((a, b) => a.n - b.n); if (tie) with1.tie = true; } join(x, with1, L); continue; }
        const e = { t: start, len, p: q ? [q] : [], ...(tie ? { tie: true } : {}), ...written(x), ...(beamed ? { beam: text(x, 'beam[number="1"], beam:not([number])') || 'none' } : {}) };
        if (L.graces.length) e.grace = L.graces.splice(0);
        join(x, e, L);
        const mod = kid(x, 'time-modification');
        if (mod) {
          const of = [num(mod, 'actual-notes'), num(mod, 'normal-notes')], says = (type) => !!x.querySelector(`tuplet[type="${type}"]`);
          if (!canGroup(of)) throw cant(bar.number, `${of[0]} notes in the time of ${of[1]}, which can’t be written here yet`);
          const plain = asWritten(x, len * of[0] / of[1]);
          if (!plain) throw cant(bar.number, RHYTHM);
          Object.assign(e, plain, { tup: 'm', of, opens: says('start'), shuts: says('stop') });
        }
        notes.push(e);
      }
    }
    if (ending) bar.end = ending;
    if (closing) ending = 0;
    const size = time[0] * 192 / time[1];
    out.bars.push(Object.assign(bar, { time, size, len: Math.round(furthest) }));
    began += Math.round(furthest) || size;
  });
  out.bars[0].key ||= { key: 0, mode: '' };
  // On a staff that has pitches too, one without is clapped or said.
  for (const [staff, list] of struck) if (sung.has(staff) && out.clefs.get(staff) !== 'drums') for (const q of list) { q.h ||= 'x'; delete q.plain; delete q.id; } else out.clefs.set(staff, 'drums');
  for (const L of out.lines.values()) for (const e of L.bars.flat()) {
    if (e.p.some((q) => q.f)) e.fing = e.p.map((q) => q.f || '');
    if (e.p.some((q) => q.on)) e.on = e.p.map((q) => q.on);
    // A head is all of the note's, or of none of it.
    const [head] = e.p.map((q) => q.h);
    if (head && e.p.every((q) => q.h === head)) e.marks = marksFrom([...(e.marks || []), ...head.split(' ')]);
    for (const q of [...e.p, ...(e.grace || [])]) { delete q.f; delete q.on; delete q.h; }
  }
  return out;
}

/* How a <note> that lasts about so long is written: as it says, or if that isn't so, as something so long is. */
function asWritten(x, len) {
  const d = VALUES.find((v) => VALUE_NAMES[v] === text(x, 'type')), dots = [...x.children].filter((y) => y.nodeName === 'dot').length;
  return d && dots < 2 && Math.abs(long({ d, dots }) - len) <= Math.max(3, len / 4) ? { d, dots } : valueOf(6 * Math.round(len / 6));
}
/* What's in the triplet, or another group, that begins with a note: { list (its notes, and a rest for each gap), last (its last note's
   place among them all) }. It ends where the file says; or else, as soon as it has as many of one note as it's for, none of them
   shorter than that. Null when it never does. */
function groupFrom(notes, i) {
  const { of, t, opens } = notes[i], list = [], ends = [];
  let sum = 0;
  for (let k = i; k < notes.length && String(notes[k].of) === String(of); k++) {
    const gap = ((notes[k].t - t) * of[0] / of[1] - sum) / 6;
    for (let left = gap < 0.75 ? 0 : 6 * Math.round(gap); left > 0;) { const d = VALUES.find((v) => v <= left && sum % v === 0); list.push({ d, dots: 0, p: [] }); left -= d; sum += d; }
    list.push(notes[k]);
    sum += long(notes[k]);
    const unit = list.length > 1 && unitOf(list, of);
    if (unit) ends.push({ list: [...list], last: k, said: opens && notes[k].shuts, fits: unit >= Math.min(...list.map((e) => e.d)) });
  }
  return ends.find((x) => x.said) || ends.find((x) => x.fits) || ends[0] || null;
}
/* The notes of a measure of a line as events that fill it: gaps as rests, any length no single note
   has as notes tied together, and triplets and the like whole. number: the measure's, for saying what's
   wrong. */
function fill(notes, size, number) {
  const ev = [];
  const bits = (n, e = { p: [] }) => {
    const v = valueOf(n), list = v ? [{ len: n, ...v }] : pieces(n, number);
    e.at = list.map((b, k) => ({ ...b, p: e.p.map((y) => ({ ...y })), ...(e.p.length && (e.tie || k < list.length - 1) ? { tie: true } : {}), ...(k ? {} : carried(e)) }));
    ev.push(...e.at);
  };
  let at = 0;
  for (let i = 0; i < notes.length; i++) {
    // One that starts before the last has ended goes on from there.
    const e = notes[i], a = Math.max(at, Math.round(e.t)), b = Math.round(e.t + e.len);
    if (a > at) bits(a - at);
    if (b <= a) continue;
    if (!e.tup) { bits(b - a, e); at = b; continue; }
    const group = a - e.t < 1.5 && groupFrom(notes, i);
    if (!group) throw cant(number, String(e.of) === '3,2' ? 'a triplet that isn’t whole' : `a group of ${e.of[0]} that isn’t whole`);
    const all = grouped(group.list.map((x) => ({ d: x.d, dots: x.dots, p: x.p, ...(x.tie ? { tie: true } : {}), ...carried(x) })), e.of);
    group.list.forEach((x, k) => { x.at = [all[k]]; });
    ev.push(...all);
    at = a + all.reduce((t, x) => t + x.len, 0);
    i = group.last;
  }
  if (at < size) bits(size - at);
  return silent(ev) ? [{ len: size, d: 0, dots: 0, p: [], full: true }] : ev;
}
function pieces(n, number) {
  const out = [];
  while (n >= 6) {
    const d = VALUES.find((x) => x <= n), dots = d > 6 && d * 1.5 <= n ? 1 : 0, len = dots ? d * 1.5 : d;
    out.push({ len, d, dots });
    n -= len;
  }
  if (n) throw cant(number, RHYTHM);
  return out;
}

/* Dynamics, hairpins, slurs and slides go on the events they're over, wherever those ended up. L: the line
   as a tune by itself; on: is a direction in the file for this one? */
function markUp(L, part, on, lost) {
  const list = [];
  let when = 0;
  for (const M of L.measures) for (const e of M.ev) { list.push({ e, t: when }); when += e.len; }
  const from = (t) => list.findIndex((x) => x.t >= t - 1);
  for (const { t, how } of part.loud.filter(on)) { const k = from(t); if (k >= 0) list[k].e.dyn = how; }
  for (const { t, to = Infinity, way } of part.wedges.filter(on)) { const k = from(t); for (let j = k; j >= 0 && list[j] && (j === k || list[j].t < to - 1); j++) list[j].e.hair = way; }
  for (const [x, y] of part.slurs) {
    const a = list.findIndex((q) => q.e === x.at?.[0]), b = list.findIndex((q) => q.e === y.at?.at(-1));
    if (a < 0 || b < 0) continue;
    if (list.slice(a, b).some((q) => q.e.slur)) { lost.add('slurs inside other slurs'); continue; }
    for (let k = a; k < b; k++) list[k].e.slur = k === a && list[k - 1]?.e.slur ? 's' : true;
  }
  // One of these is a slur too, unless the file has that as well.
  for (const [x, y] of part.hammers) {
    const a = list.findIndex((q) => q.e === x.at?.[0]), b = list.findIndex((q) => q.e === y.at?.at(-1));
    for (let k = a; a >= 0 && k < b; k++) list[k].e.slur ||= true;
  }
  for (const [x, y] of part.slides) {
    const a = list.findIndex((q) => q.e === x.at?.at(-1));
    if (a >= 0 && list[a + 1]?.e === y.at?.[0]) list[a].e.slide = true; else if (a >= 0) lost.add('slides over other notes');
  }
  tidy(L);
}

/* What a file says of a part: its name, and what plays it (nothing, when that isn't said), how loud.
   Other programs' usual is as good as ours. */
function about(el) {
  const name = text(el, 'part-name'), what = [text(el, 'instrument-sound'), num(el, 'midi-program'), `${name} ${text(el, 'instrument-name')}`], loud = text(el, 'midi-instrument > volume');
  return { name, plays: { sound: what[0] || what[1] || soundCalled(what[2]) ? soundFrom(...what) : undefined, level: !loud || Math.abs(loud - LEVEL) < 2 ? LEVEL : Math.max(0, Math.min(100, Math.round(loud))) } };
}

/* ---- Drums ---- */

/* What a part can strike, from its <score-part>. */
const drumsOf = (el) => new Map([...(el?.querySelectorAll('score-instrument') || [])].map((x) => {
  const m = [...el.querySelectorAll('midi-instrument')].find((y) => y.id === x.id);
  return [x.id, { key: Math.max(0, num(m, 'midi-unpitched') - 1), xml: text(x, 'instrument-sound'), name: text(x, 'instrument-name') }];
}));
/* Takes the heads like this off some notes. */
const plainer = (events, which) => { for (const e of events) if (e.marks?.some(which)) { e.marks = e.marks.filter((x) => !which(x)); if (!e.marks.length) delete e.marks; } };
/** Makes the staves of a part with no notes to name (their clef is 'drums') what a tune can have. One of
    a single line, or with one thing on it, is a rhythm, and what it's tapped on goes in the part's
    beat (STRUM, when they're slashes); any other is a drum set, where what a head's like only says which drum it is, or when
    there's nothing to strike but hands and feet, those (its kit is 'body' then). all: what it can strike, a Map from the id a note says to
    { key (among MIDI's drums, or 0), xml, name }. A part that's only these is struck. */
export function takeDrums(part, all, lost) {
  const only = all.size === 1 ? [...all.values()][0] : null, staves = [...part.clefs].filter(([, clef]) => clef === 'drums').map(([staff]) => staff);
  part.beat = new Map();
  const does = new Map([...all].map(([id, x]) => [id, BODY.find(({ xml, says }) => x.xml === xml || says.test(x.name))])), body = new Set(does.values()).size > 1 && [...does.values()].every(Boolean);
  if (body) part.kit = 'body';
  for (const staff of staves) {
    const events = [...part.lines.values()].filter((L) => L.staff === staff).flatMap((L) => L.bars.flat().filter(Boolean)), notes = events.flatMap((e) => [...e.p, ...(e.grace || [])]);
    // Some write each by its number among MIDI's drums, which is far under the staff.
    const low = !all.size && notes.filter((q) => q.n < KIT.at(-1).n).length > notes.length / 2, is = (q) => all.get(q.id) || (q.id === undefined && only) || (low ? { key: midi(q) } : null);
    const places = new Set(notes.map((q) => q.n)), on = new Set(notes.map((q) => is(q)?.key)), first = notes.map(is).find(Boolean) || only;
    const one = !body && on.size === 1 && (places.size === 1 || first?.key) && !KIT.some((x) => places.has(x.n) && x.key === first?.key);
    if (one || (part.strung.get(staff)?.lines === 1 && !(body && on.size > 1))) {
      if (on.size > 1 || (places.size > 1 && !first?.key)) lost.add('which drum each note is on');
      // A strum that's muted has an x among the slashes.
      const heads = events.filter((e) => e.p.length).map(headIn), strums = heads.includes('slash') && heads.every((x) => x === 'slash' || x === 'x');
      part.beat.set(staff, strums ? STRUM : hitFrom(first?.xml, first?.key, `${part.name} ${first?.name || ''}`));
      if (strums || heads.every((x) => x === 'x')) plainer(events, (x) => x === (strums ? 'slash' : 'x'));
      part.clefs.set(staff, 'treble');
      for (const q of notes) { q.n = 34; q.a = 0; }
    } else {
      for (const q of notes) {
        const key = is(q)?.key, near = drumNear(q.n, body ? BODY : KIT), { n, a } = (body ? does.get(q.id) : key ? kitFrom(key) : q.plain === false && KIT.find((x) => x.n === near.n && x.head === 'x')) || near;
        Object.assign(q, { n, a });
      }
      plainer(events, (x) => x !== 'parens' && MARKS[x].in === 'notehead');
    }
    for (const e of events) e.p = e.p.filter((q, k) => e.p.findIndex((y) => y.n === q.n) === k).sort((a, b) => a.n - b.n);
    for (const q of notes) { delete q.plain; delete q.id; }
  }
  part.struck = staves.length > 0 && staves.length === part.clefs.size;
  return part;
}

/* ---- Tabs ----
   A tab is under the staff with the same notes, as other programs have it too; one with other notes, or
   by itself, gets a staff of its own. */

/* Every note of a staff: 'measure:time:pitch' → the string and fret it's on, if it says. */
const notesOf = ({ voices }) => new Map(voices.flatMap((L) => L.bars.flatMap((list, m) => (list || []).flatMap((e) => e.p.map((q, j) => [`${m}:${Math.round(e.t)}:${midi(q)}`, e.on?.[j]])))));
/* Is a tab (its notes) of the same music as a staff? In the staff's own part it can have fewer. */
function sameMusic(staff, tab, on) {
  const notes = notesOf(staff), common = [...on.keys()].filter((x) => notes.has(x)).length;
  return common >= 0.9 * on.size && (staff.part === tab.part || (on.size > 0 && common >= 0.6 * notes.size));
}
/* Which instrument it's for (is, if the file says), and the strings (from the top) as its notes have them: { tab, opens }. */
function readTab({ part, staff }, on, is) {
  const { opens, capo } = part.strung.get(staff) || { opens: Array(6).fill(null), capo: 0 }, struck = [...on].filter(([, x]) => x?.[0] > 0 && x[0] <= opens.length);
  const open = opens.map((x, s) => { const [id, at] = struck.find(([, y]) => y[0] === s + 1) || []; return at ? Number(id.split(':')[2]) - at[1] - capo : null; });
  // A banjo's fifth string is numbered from the fifth fret, so only its tuning says what it is.
  const tab = tabLike(opens.every((x) => x === null) ? open.map((x, s) => (s === 4 && open.length === 5 ? null : x)) : opens, capo, part.name, is);
  return { tab, opens: open.map((x) => x !== null && x + capo) };
}
/* Do the strings of a tab on a staff in some clef have its notes where the file does? */
const fits = (tab, clef, opens) => strings(tab, clef).every(({ open }, s) => opens[s] === false || (TABS[tab.is].short?.[s] ? true : open === opens[s]));

/* Takes the tabs from among the staves: each goes with its staff, as its tab and on (its notes'
   strings), or is one. instruments: what each staff's is for, in our own files. */
function takeTabs(staves, instruments, lost) {
  for (const T of staves.filter((x) => x.clef === TAB)) {
    const k = staves.indexOf(T), on = notesOf(T), { tab, opens } = readTab(T, on, instruments[k - 1]);
    const its = [staves[k - 1], staves[k + 1]].find((x) => x && x.clef !== TAB && !x.tab && sameMusic(x, T, on)), S = its || T;
    if (its) staves.splice(k, 1); else {
      const low = [...on.keys()].map((id) => Number(id.split(':')[2])).sort((a, b) => a - b)[on.size >> 1] < 60;
      S.clef = tab?.is === 'bass' ? 'bass' : low ? 'treble8' : 'treble';
    }
    // The same notes can be on a staff that says it's an octave down, or not.
    const clef = tab && [S.clef, ...Object.entries(DOWN).filter((x) => x.includes(S.clef)).flat()].find((x) => fits(tab, x, opens));
    if (clef) Object.assign(S, { clef, tab, on }); else lost.add('a tab');
  }
}

/** { tune, lost } from a MusicXML document. lost: what the file has that a tune can't keep, in
    words. Throws, in words, when it can't be a tune at all. */
export function fromXML(doc) {
  const lost = new Set();
  const parts = [...doc.querySelectorAll('score-partwise > part')];
  if (!parts.length || !parts[0].querySelector('measure')) throw new Error('There’s no music in that file');
  if (parts.some((part) => { const tab = [...part.querySelectorAll('clef > sign')].some((x) => x.textContent.trim() === 'TAB'); return [...part.querySelectorAll('articulations > *, ornaments > *, technical > *')].some((x) => strange(x, tab)); })) lost.add('some marks on notes');
  if ([...doc.querySelectorAll('dynamics > *')].some((x) => !DYNAMICS.includes(x.nodeName))) lost.add('some dynamics');
  const read = parts.map((part) => { const el = [...doc.querySelectorAll('score-part')].find((x) => x.id === part.id); return takeDrums(Object.assign(readPart(part, lost), about(el)), drumsOf(el), lost); });
  const credit = [...doc.querySelectorAll('credit')].find((c) => text(c, 'credit-type') === 'title'), swing = doc.querySelector('sound > swing'), long = num(swing, 'first') / (num(swing, 'first') + num(swing, 'second'));
  const said = { title: text(doc, 'work > work-title') || text(doc, 'movement-title') || text(credit, 'credit-words'), composer: text(doc, 'identification > creator[type="composer"]'), tempo: quarters(doc) };
  const under = [...doc.querySelectorAll('credit')].find((c) => text(c, 'credit-type') === 'subtitle');
  const more = { subtitle: text(under, 'credit-words'), lyricist: text(doc, 'identification > creator[type="lyricist"], identification > creator[type="poet"]'), arranger: text(doc, 'identification > creator[type="arranger"]'), rights: text(doc, 'identification > rights') };
  for (const [k, is] of Object.entries(more)) if (is) said[k] = is.slice(0, 200);
  if (long > 0.52 && text(swing, 'swing-type') !== '16th') said.swing = long > 0.63 ? 2 : 1;
  // A first measure longer than the rest isn't what the time is.
  const [start, next, after] = read[0].bars;
  if (start.size > next?.size && start.len === start.size && String(next.time) === String(after?.time)) said.time = next.time;
  // Who plays the chords, and what's shown with the notes, which only our own files say.
  const own = (name) => text(doc, `miscellaneous-field[name="${name}"]`), [, by, loud, style, twice] = /^(\w+) (\d+)(?: (\w+))?( twice)?$/.exec(own('chords')) || [];
  if (Object.hasOwn(NAMES, own('names'))) said.names = own('names');
  if (own('colors') === 'yes') said.colors = true;
  if (Object.hasOwn(NUMERALS, own('numerals'))) said.numerals = own('numerals');
  const hands = readShapes(own('shapes'));
  if (hands) said.shapes = hands;
  if (PER.includes(Number(own('lines')))) said.per = Number(own('lines'));
  const round = roundFrom(own('round').split(' ').map(Number));
  if (round) said.round = round;
  // Other programs say where every line of theirs starts, whether or not anyone chose it.
  if (text(doc, 'encoding > software') !== 'Notation Station') for (const { bars } of read) for (const bar of bars) delete bar.nl;
  if (own('below')) said.below = doc.querySelector('miscellaneous-field[name="below"]').textContent.trimEnd().slice(0, MOST_BELOW);
  for (const what of ['instruments', 'sticks']) if (own(what)) said[what] = own(what).split(',');
  if (by !== 'guitar' && (by === 'none' || Object.hasOwn(PLAYERS, by || ''))) said.chordsBy = by;
  if (loud && Number(loud) !== LEVEL) said.chordsLevel = Math.min(100, Number(loud));
  if (style !== 'boom' && Object.hasOwn(STYLES, style || '')) said.chordsStyle = style;
  if (twice) said.chordsTwice = true;
  return tuneFrom(read, said, lost);
}

/** { tune, lost } from the parts some music has (as readPart gives them, with a name and what plays
    it) and what's said of all of it: its title, composer and tempo (quarter notes a minute, or 0), what
    each staff's tab or fingerings are for and which staves' notes are sticks, if that's known, and whatever else a tune has. */
export function tuneFrom(read, { tempo: quick, instruments = [], sticks = [], ...said }, lost) {
  // Instruments that sound other than they're written all go at the pitch they sound, in one key,
  // unless they're all alike. One an octave down has the clef for that.
  const pitched = read.filter((x) => !x.struck), same = pitched.every((x) => JSON.stringify(x.moved) === JSON.stringify(pitched[0].moved));
  for (const part of pitched) {
    const { moved, clefs, turns = [], lines } = part;
    if (!moved || !(moved.steps || moved.semis)) continue;
    let { steps, semis } = moved;
    const octave = Math.trunc(semis / 12), all = (list) => octave === -1 && [...clefs.values()].every((c) => list.includes(c) || c === TAB), plain = all(Object.keys(DOWN));
    if (semis % 12 || !(plain || all(Object.values(DOWN)))) lost.add('the instrument’s transposition');
    if (semis % 12 && same) continue;
    if (plain) { clefs.forEach((c, k) => c !== TAB && clefs.set(k, DOWN[c])); for (const x of turns) x.clef = DOWN[x.clef] || x.clef; } else { steps -= 7 * octave; semis -= 12 * octave; }
    for (const { key } of part.bars) {
      if (!key) continue;
      key.key += ((semis * 7) % 12 + 18) % 12 - 6;
      if (Math.abs(key.key) > 7) key.key -= 12 * Math.sign(key.key);
    }
    const to = (q) => shift(q, steps, semis);
    for (const L of lines.values()) for (const e of L.bars.flat()) { e.p = e.p.map(to); if (e.grace) e.grace = e.grace.map(to); }
  }
  for (const { lines } of pitched) for (const L of lines.values()) L.bars.flat().forEach(apart);
  // The staves, from the top, and up to two voices on each, the second only if it has notes.
  const staves = read.flatMap((part) => Array.from({ length: part.staves }, (_, k) => {
    const staff = String(k + 1), sung = (notes) => notes?.some((e) => e.p.length);
    const [main, ...rest] = [...part.lines.values()].filter((L) => L.staff === staff).sort((a, b) => a.voice - b.voice), others = rest.filter((L) => L.bars.some(sung));
    // Of all the others, the first with notes in a measure.
    const second = others.length > 0 && { bars: part.bars.map((_, m) => {
      const here = others.map((L) => L.bars[m]).filter(Boolean), notes = here.filter(sung);
      if (notes.length > 1) lost.add('a third voice on a staff');
      return notes[0] || here[0];
    }) };
    return { part, staff, clef: part.clefs.get(staff) || 'treble', hit: part.beat.get(staff), voices: [main, second].filter(Boolean), second: new Set(others.map((L) => L.voice)) };
  }));
  takeTabs(staves, instruments, lost);
  staves.forEach((x, k) => {
    const { part } = x;
    Object.assign(x, staves[k - 1]?.part === part ? { name: '', brace: true } : { name: read.length < 2 && /^(Melody|Rhythm|Strums|Drums|Body percussion)$/.test(part.name) ? '' : part.name, brace: false, ...part.plays });
  });
  if (staves.length > MOST) { lost.add('the staves after the eighth'); staves.length = MOST; }

  // Drums say nothing of the key, unless there's nothing else.
  const [first] = read, [start] = first.bars, keys = (pitched.find(({ bars }) => bars[0].key) || first).bars;
  const tune = { title: '', composer: '', key: keys[0].key.key, mode: keys[0].key.mode || 'major', time: start.time, tempo: 100, pickup: 0, measures: [], ...said };
  const whose = (k, plain) => (plain && Object.hasOwn(HOLES, instruments[k] || '') ? { holes: instruments[k] } : {});
  const what = staves.flatMap(({ part, clef, name, brace, tab, sound, level = LEVEL, hit, voices }, k) => [{ ...(clef === 'treble' ? {} : { clef }), ...(clef === 'drums' && part.kit ? { kit: part.kit } : {}), ...(name ? { name } : {}), ...(brace ? { brace } : {}), ...(tab ? { tab } : {}), ...whose(k, !tab && !hit && clef !== 'drums'),
    ...(!sound || hit || clef === 'drums' || sound === usualSound({ tab, ...whose(k, !tab) }) ? {} : { sound }), ...(level === LEVEL ? {} : { level }), ...(hit ? { rhythm: true } : {}), ...(!hit || hit === STICKS ? {} : { hit }), ...(sticks[k] === 'yes' && !brace ? { sticks: true } : {}) }, ...(voices.length > 1 ? [{ voice: 2 }] : [])]);
  const [on, ...lines] = what, sources = staves.flatMap(({ voices }) => (voices.length ? voices : [null]));
  Object.assign(tune, on, lines.length ? { lines } : {});

  /* A tempo as it's counted in a measure. */
  const counted = (q, m) => Math.max(20, Math.min(300, Math.round(q * Q / beatOf(tune, m))));
  /* What the first part that has something to say of a measure says. */
  const says = (what, m) => read.map(({ bars }) => bars[m]?.[what]).find(Boolean);
  /* Is a measure's time signature only its own? It is until the one there was before (was) comes back,
     or two measures have the same, or the music ends, when that's soon. */
  const passing = (m, was) => {
    const time = (k) => String(first.bars[k]?.time);
    let k = m;
    while (first.bars[k] && time(k) !== String(was) && time(k) !== time(k + 1)) k++;
    return k > m && k - m < 4;
  };
  const fast = says('tempo', 0) || quick, heads = [];
  let late = [];           // chords after a measure's last note, which are for the next one
  if (fast) tune.tempo = counted(fast, 0);
  staves.reduce((v, { voices }, k) => { heads[k] = v; return v + Math.max(1, voices.length); }, 0);
  first.bars.forEach((bar, m) => {
    const M = { ev: [], chords: [], ...(bar.rs ? { rs: true } : {}), ...(bar.re ? { re: true } : {}), ...(bar.end ? { end: bar.end } : {}) };
    tune.measures.push(M);
    const len = Math.max(...read.map((x) => x.bars[m]?.len || 0)) || bar.size, was = timeAt(tune, m), key = keys[m]?.key, tempo = says('tempo', m);
    const own = m > 0 && String(bar.time) !== String(was) && passing(m, was) && len === bar.size && len !== full(tune, m) && String(bar.time) === String(ownTime(tune, m, bar.size));
    if (m && String(bar.time) !== String(was) && !own) M.time = bar.time;
    if (m && key && (key.key !== keyAt(tune, m) || (key.mode && key.mode !== modeAt(tune, m)))) Object.assign(M, { key: key.key, mode: key.mode || 'major' });
    if (m && tempo && counted(tempo, m) * beatOf(tune, m) !== pace(tune, m)) M.tempo = counted(tempo, m);
    if (!m && len < full(tune)) { tune.pickup = len; M.len = len; } else {
      if (bar.implicit && m && len < bar.size) M.cont = true;
      if (len !== full(tune, m)) M.len = len;
    }
    for (const k of ['sec', 'sign', 'nl', 'jump', 'dbl']) if (says(k, m)) M[k] = says(k, m);
    // One as long as the pickup would leave it has a signature only by changing, and changing back.
    if (own && !crooked({ ...tune, measures: [...tune.measures, first.bars[m + 1]] }, m)) { M.time = bar.time; if (len === full(tune, m)) delete M.len; }
    if (M.re || m === first.bars.length - 1) delete M.dbl;
    const chords = [...read.flatMap(({ bars }) => bars[m]?.chords || []), ...late];
    late = [];
    for (const { t, name } of chords) { if (t >= cap(tune, m)) late.push({ t: 0, name }); else if (!M.chords.some((x) => x.t === Math.max(0, t))) M.chords.push({ t: Math.max(0, t), name }); }
    M.chords.sort((a, b) => a.t - b.t);
    // How many times a repeat goes, when there are no endings to say: in the file, or only in the words over it.
    const texts = [], more3 = ({ text }) => M.re && !M.end && timesFrom(text) > 2, times = bar.x || timesFrom(read.flatMap(({ bars }) => bars[m]?.texts || []).find(more3)?.text || '');
    if (M.re && !M.end && times) M.x = times;
    staves.forEach(({ part, staff }, k) => {
      for (const x of part.bars[m]?.texts || []) {
        if (x.staff !== staff || more3(x)) continue;
        const t = x.t < cap(tune, m) ? Math.max(0, x.t) : Math.max(0, cap(tune, m) - beatOf(tune, m)), v = heads[k], there = texts.find((y) => y.t === t && (y.v || 0) === v);
        if (there) there.text = `${there.text} ${x.text}`.slice(0, 80).trim(); else texts.push({ t, text: x.text, ...(v ? { v } : {}) });
      }
    });
    putTexts(M, texts);
    const [ev, ...more] = sources.map((L) => fill(L?.bars[m] || [], cap(tune, m), bar.number));
    M.ev = ev;
    if (more.length) M.lines = more;
  });
  // A short first measure is a pickup, unless the next one is the rest of it.
  if (tune.pickup && tune.measures[1]?.cont && tune.pickup + cap(tune, 1) === full(tune)) tune.pickup = 0;
  const each = every(tune);
  let v = 0;
  for (const { part, staff, voices, second } of staves) {
    // A direction is for the voice it names, or else the staff's first.
    for (let k = 0; k < Math.max(1, voices.length); k++) markUp(each[v++], part, (x) => x.staff === staff && second.has(parseInt(x.voice, 10)) === (k === 1), lost);
  }
  each.forEach(beamsFrom);

  // Where a staff changes its clef: in front of the note that's next, which can be the next measure's.
  staves.forEach(({ part, staff, clef, hit, voices }, k) => {
    for (const x of hit || clef === 'drums' ? [] : (part.turns || []).filter((y) => y.staff === staff && CLEFS[y.clef] && y.clef !== 'drums').sort((a, b) => a.m - b.m || a.t - b.t)) {
      const M = tune.measures[x.m], v = heads[k], from = M && [v, voices.length > 1 ? v + 1 : v].flatMap((w) => starts({ ev: evOf(M, w) })).filter((t) => t > x.t - 3);
      const m = from?.length ? x.m : x.m + 1, t = from?.length ? Math.min(...from) : 0, on = tune.measures[m];
      if (on) putTimed(on, 'clefs', [...(on.clefs || []).filter((y) => y.t !== t || (y.v || 0) !== v), { t, clef: x.clef, ...(v ? { v } : {}) }]);
    }
  });
  if (tune.measures.some((M) => M.clefs)) settle(tune);

  staves.forEach(({ tab, on, up }, k) => { if (tab) putOn(tune, heads[k], (m, t, key) => on.get(`${m}:${t}:${key - (up ? 12 : 0)}`)?.[0]); });

  for (let k = 0; k < count(tune); k++) lineStarts(tune.measures.flatMap((M) => evOf(M, k)));

  // Of two codas with nothing that says to go to one, the first is where to go from.
  const codas = [...tune.measures.keys()].filter((m) => tune.measures[m].sign === 'coda'), M = tune.measures[codas[0]];
  if (codas.length > 1 && !says('meant', codas[0]) && !tune.measures.some((x) => x.jump === 'to')) { delete M.sign; M.jump ||= 'to'; }
  return { tune, lost: [...lost] };
}
