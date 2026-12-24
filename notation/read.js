/* A MusicXML file as a tune (tune.js): ours, or another program's. xml.js writes them. */
import { Q, VALUES, VALUE_NAMES, KINDS, MODES, CLEFS, full, cap, isRest, silent, beatOf, chordOf, valueOf, tidy, carried, evOf, every, shift } from './tune.js';
import { MARKS, DYNAMICS } from './marks.js';
import { MOST } from './staves.js';
import { LEVEL, soundFrom } from './sounds.js';
import { PLAYERS } from './backing.js';

const STEPS = 'CDEFGAB';
const kid = (el, tag) => [...el.children].find((c) => c.nodeName === tag);
const text = (el, sel) => el?.querySelector(sel)?.textContent.trim().replace(/\s+/g, ' ') || '';
const num = (el, sel) => Number(text(el, sel));
const acc = (v) => (v > 0 ? '#' : v < 0 ? 'b' : '');
const cant = (number, what) => new Error(`Measure ${number} has ${what}`);
const RHYTHM = 'a rhythm that can’t be written here yet';

/* The note a <note> has, but for its time and pitch: its marks, words and how it's written. */
function written(x) {
  const e = {}, marks = Object.keys(MARKS).filter((k) => x.querySelector(`notations ${k}`)), ly = [];
  if (marks.length) e.marks = marks;
  for (const w of x.querySelectorAll('lyric')) {
    const v = Math.max(0, Math.min(7, (parseInt(w.getAttribute('number'), 10) || 1) - 1));
    const t = [...w.children].filter((y) => /^(text|elision)$/.test(y.nodeName)).map((y) => y.textContent || ' ').join('').trim();
    while (ly.length < v) ly.push(null);
    ly[v] = t ? { t, ...(/begin|middle/.test(text(w, 'syllabic')) ? { to: '-' } : kid(w, 'extend') ? { to: '_' } : {}) } : null;
  }
  while (ly.length && !ly.at(-1)) ly.pop();
  if (ly.length) e.ly = ly;
  return e;
}
const pitchOf = (el) => ({ n: num(el, 'octave') * 7 + STEPS.indexOf(text(el, 'step')), a: Math.round(num(el, 'alter')) || 0 });
function chordFrom(x, lost) {
  const root = kid(x, 'root'), bass = kid(x, 'bass'), kind = KINDS.find(([k]) => k === text(x, 'kind'));
  const name = root && kind ? text(root, 'root-step') + acc(num(root, 'root-alter')) + kind[1][0] + (bass ? `/${text(bass, 'bass-step')}${acc(num(bass, 'bass-alter'))}` : '') : '';
  if (!name || !chordOf(name)) { if (text(x, 'kind') !== 'none') lost.add('some chord symbols'); return null; }
  if (x.querySelector('degree')) lost.add('added notes in chord symbols');
  return name;
}

/* A part as it's in the file: { bars: [{ len, size, implicit, chords, rs, re, end }], key, mode, time,
   lines: Map(staff, voice → { staff, voice, bars: [notes] }), clefs (by staff), moved (what's added to
   its pitches to sound), loud, wedges, slurs }. A note: { t, len, p, tie, d, dots, tup, … }. */
function readPart(part, lost) {
  const out = { bars: [], lines: new Map(), clefs: new Map(), staves: 1, key: 0, mode: 'major', time: null, moved: null, loud: [], wedges: [], slurs: [] };
  const lineOf = (staff, voice) => {
    const id = `${staff} ${voice}`;
    if (!out.lines.has(id)) out.lines.set(id, { staff, voice: parseInt(voice, 10) || 0, bars: [], open: new Map(), graces: [] });
    return out.lines.get(id);
  };
  let div = 1, keyed = false, size = 192, ending = 0, began = 0, on = null;     // on: the line the last note went to
  [...part.querySelectorAll(':scope > measure')].forEach((el, m) => {
    const bar = { chords: [], number: el.getAttribute('number') || m + 1, implicit: el.getAttribute('implicit') === 'yes' };
    let t = 0, start = 0, furthest = 0, closing = false;
    const offset = (x) => { const o = kid(x, 'offset'); return t + (o ? Number(o.textContent) / div * Q : 0); };
    for (const x of el.children) {
      if (x.nodeName === 'attributes') {
        if (x.querySelector('divisions')) div = num(x, 'divisions') || 1;
        if (x.querySelector('staves')) out.staves = num(x, 'staves') || 1;
        const k = kid(x, 'key'), b = kid(x, 'time'), move = kid(x, 'transpose');
        if (k && text(k, 'fifths')) {
          const f = num(k, 'fifths');
          if (keyed && f !== out.key) lost.add('changes of key signature');
          if (!keyed) { out.key = Math.max(-7, Math.min(7, f)); out.mode = Object.hasOwn(MODES, text(k, 'mode')) ? text(k, 'mode') : 'major'; keyed = true; }
        }
        if (b && num(b, 'beats') && num(b, 'beat-type')) {
          const time = [num(b, 'beats'), num(b, 'beat-type')];
          size = time[0] * 192 / time[1];
          out.time ||= time;
        }
        for (const c of x.querySelectorAll('clef')) {
          const staff = c.getAttribute('number') || '1', known = out.clefs.get(staff);
          const is = Object.keys(CLEFS).find((y) => CLEFS[y].sign === text(c, 'sign') && CLEFS[y].line === (num(c, 'line') || CLEFS[y].line) && (CLEFS[y].octave || 0) === num(c, 'clef-octave-change'));
          if (known && is !== known) lost.add('changes of clef');
          else if (!is) lost.add('the clef (it’s in treble clef here)');
          if (!known) out.clefs.set(staff, is || 'treble');
        }
        if (move) { const by = num(move, 'octave-change'); out.moved = { steps: num(move, 'diatonic') + 7 * by, semis: num(move, 'chromatic') + 12 * by }; }
      } else if (x.nodeName === 'backup') t -= num(x, 'duration') / div * Q;
      else if (x.nodeName === 'forward') t += num(x, 'duration') / div * Q;
      else if (x.nodeName === 'barline') {
        const e = kid(x, 'ending'), r = kid(x, 'repeat');
        if (r?.getAttribute('direction') === 'forward') bar.rs = true;
        if (r?.getAttribute('direction') === 'backward') { bar.re = true; if (Number(r.getAttribute('times')) > 2) lost.add('repeats played more than twice'); }
        if (e?.getAttribute('type') === 'start') {
          const n = Number(e.getAttribute('number'));
          if (n === 1 || n === 2) ending = n; else lost.add('endings after the second');
        } else if (e) closing = true;
      } else if (x.nodeName === 'harmony') {
        const name = chordFrom(x, lost);
        if (name) bar.chords.push({ t: Math.round(offset(x)), name });
      } else if (x.nodeName === 'direction') {
        const when = began + offset(x), on = { staff: text(x, 'staff') || '1', voice: text(x, 'voice') };
        const how = DYNAMICS.find((d) => x.querySelector(`dynamics > ${d}`));
        if (how) out.loud.push({ t: when, how, ...on });
        for (const w of x.querySelectorAll('wedge')) {
          const kind = w.getAttribute('type'), id = w.getAttribute('number') || '1';
          const open = out.wedges.findLast((y) => y.to === undefined && y.id === id);
          if (kind === 'stop') { if (open) open.to = when; } else if (kind !== 'continue') out.wedges.push({ t: when, way: kind === 'crescendo' ? '<' : '>', id, ...on });
        }
      } else if (x.nodeName === 'note') {
        const len = num(x, 'duration') / div * Q, chord = !!kid(x, 'chord'), pitch = kid(x, 'pitch'), q = pitch && pitchOf(pitch);
        // Notes for another player, drums, and what the file hides from the page aren't written.
        const cue = kid(x, 'cue'), drum = kid(x, 'unpitched');
        const staff = text(x, 'staff') || '1';
        const L = cue || drum || x.getAttribute('print-object') === 'no' ? null : chord && on?.staff === staff ? on : lineOf(staff, text(x, 'voice') || '1');
        const notes = L && (L.bars[m] ||= []);
        on = L;
        if (kid(x, 'grace')) { if (L && q) L.graces.push(q); continue; }
        if (!chord) { start = t; t += len; furthest = Math.max(furthest, t); }
        if (cue) lost.add('cue notes');
        if (drum) out.drums = true;
        if (!L) continue;
        const tie = !!x.querySelector('tie[type="start"]'), with1 = chord && notes.at(-1);
        if (with1?.t === start) { if (q && !with1.p.some((y) => y.n === q.n)) { with1.p.push(q); with1.p.sort((a, b) => a.n - b.n); if (tie) with1.tie = true; } continue; }
        const e = { t: start, len, p: q ? [q] : [], ...(tie ? { tie: true } : {}), ...written(x) };
        if (L.graces.length) e.grace = L.graces.splice(0);
        for (const s of x.querySelectorAll('slur')) {
          const id = s.getAttribute('number') || '1', kind = s.getAttribute('type');
          if (kind === 'stop' && L.open.has(id)) { out.slurs.push([L.open.get(id), e]); L.open.delete(id); }
          if (kind === 'start') L.open.set(id, e);
        }
        const mod = kid(x, 'time-modification');
        if (mod) {
          const a = num(mod, 'actual-notes'), b = num(mod, 'normal-notes');
          if (!((a === 3 && b === 2) || (a === 6 && b === 4))) throw cant(bar.number, `${a} notes in the time of ${b}, which can’t be written here yet`);
          const plain = valueOf(Math.round(len * 1.5));
          if (!plain) throw cant(bar.number, RHYTHM);
          Object.assign(e, plain, { tup: 'm' });
        }
        notes.push(e);
      }
    }
    if (ending) bar.end = ending;
    if (closing) ending = 0;
    out.bars.push(Object.assign(bar, { size, len: Math.round(furthest) }));
    began += Math.round(furthest) || size;
  });
  return out;
}

/* The notes of a measure of a line as events that fill it: gaps as rests, any length no single note
   has as notes tied together, and triplets in groups that fill a plain note's time. number: the
   measure's, for saying what's wrong. */
function fill(notes, size, number) {
  const ev = [];
  const bits = (n, e = { p: [] }) => {
    const v = valueOf(n), list = v ? [{ len: n, ...v }] : pieces(n, number);
    e.at = list.map((b, k) => ({ ...b, p: e.p.map((y) => ({ ...y })), ...(e.p.length && (e.tie || k < list.length - 1) ? { tie: true } : {}), ...(k ? {} : carried(e)) }));
    ev.push(...e.at);
  };
  let at = 0;
  for (const e of notes) {
    // One that starts before the last has ended goes on from there.
    const a = Math.max(at, Math.round(e.t)), b = Math.round(e.t + e.len);
    if (a > at) bits(a - at);
    if (b <= a) continue;
    if (e.tup) { e.at = [{ len: b - a, d: e.d, dots: e.dots, p: e.p, tup: 'm', ...(e.tie ? { tie: true } : {}), ...carried(e) }]; ev.push(...e.at); } else bits(b - a, e);
    at = b;
  }
  if (at < size) bits(size - at);
  let sum = 0;
  for (const e of ev) {
    if (!e.tup) { if (sum) throw cant(number, 'a triplet that isn’t whole'); continue; }
    if (!sum) e.tup = 's';
    sum += e.len;
    if (VALUES.includes(sum) && e.tup !== 's') { e.tup = 'e'; sum = 0; }
  }
  if (sum) throw cant(number, 'a triplet that isn’t whole');
  return silent(ev) ? [{ len: size, d: 0, dots: 0, p: [], full: true }] : ev;
}
function pieces(n, number) {
  const out = [];
  while (n >= 6) {
    const d = VALUES.find((x) => x <= n);
    out.push({ len: d, d, dots: 0 });
    n -= d;
  }
  if (n) throw cant(number, RHYTHM);
  return out;
}

/* Dynamics, hairpins and slurs go on the events they're over, wherever those ended up. L: the line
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
  tidy(L);
}

/* What a file says of a part: its name, and what plays it, how loud. Other programs' usual is as good as ours. */
function about(el) {
  const name = text(el, 'part-name'), sound = soundFrom(text(el, 'instrument-sound'), num(el, 'midi-program'), `${name} ${text(el, 'instrument-name')}`), loud = text(el, 'midi-instrument > volume');
  return { name, plays: { sound, level: !loud || Math.abs(loud - LEVEL) < 2 ? LEVEL : Math.max(0, Math.min(100, Math.round(loud))) } };
}

/** { tune, lost } from a MusicXML document. lost: what the file has that a tune can't keep, in
    words. Throws, in words, when it can't be a tune at all. */
export function fromXML(doc) {
  const lost = new Set(), has = (sel) => doc.querySelector(`score-partwise > part ${sel}`);
  const parts = [...doc.querySelectorAll('score-partwise > part')];
  if (!parts.length || !parts[0].querySelector('measure')) throw new Error('There’s no music in that file');
  if ([...doc.querySelectorAll('articulations > *, ornaments > *, technical > *')].some((x) => !MARKS[x.nodeName] && x.nodeName !== 'accidental-mark')) lost.add('some marks on notes');
  if ([...doc.querySelectorAll('dynamics > *')].some((x) => !DYNAMICS.includes(x.nodeName))) lost.add('some dynamics');
  if (has(':is(segno, coda, sound[dacapo], sound[dalsegno])')) lost.add('D.C., D.S. and coda marks');
  if (has(':is(direction words, rehearsal)')) lost.add('written directions');
  let read = parts.map((part) => Object.assign(readPart(part, lost), about([...doc.querySelectorAll('score-part')].find((x) => x.id === part.id))));
  if (read.some((x) => x.drums)) {
    read = read.filter((x) => !x.drums);
    if (!read.length) throw new Error('That’s a drum part, and tunes here need pitches');
    lost.add('the drums');
  }

  // Instruments that sound other than they're written all go at the pitch they sound, in one key,
  // unless they're all alike. One an octave down has the clef for that.
  const same = read.every((x) => JSON.stringify(x.moved) === JSON.stringify(read[0].moved));
  for (const part of read) {
    const { moved, clefs, lines } = part;
    if (!moved || !(moved.steps || moved.semis)) continue;
    let { steps, semis } = moved;
    const octave = Math.trunc(semis / 12), all = (clef) => octave === -1 && [...clefs.values()].every((c) => c === clef);
    if (semis % 12 || !(all('treble') || all('treble8'))) lost.add('the instrument’s transposition');
    if (semis % 12 && same) continue;
    if (all('treble')) clefs.forEach((c, k) => clefs.set(k, 'treble8')); else { steps -= 7 * octave; semis -= 12 * octave; }
    part.key += ((semis * 7) % 12 + 18) % 12 - 6;
    if (Math.abs(part.key) > 7) part.key -= 12 * Math.sign(part.key);
    const to = (q) => shift(q, steps, semis);
    for (const L of lines.values()) for (const e of L.bars.flat()) { e.p = e.p.map(to); if (e.grace) e.grace = e.grace.map(to); }
  }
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
    return { part, staff, clef: part.clefs.get(staff) || 'treble', name: k || (read.length < 2 && part.name === 'Melody') ? '' : part.name, brace: k > 0, ...(k ? {} : part.plays), voices: [main, second].filter(Boolean), second: new Set(others.map((L) => L.voice)) };
  }));
  if (staves.length > MOST) { lost.add('the staves after the eighth'); staves.length = MOST; }

  const [first] = read, credit = [...doc.querySelectorAll('credit')].find((c) => text(c, 'credit-type') === 'title');
  const tune = { title: text(doc, 'work > work-title') || text(doc, 'movement-title') || text(credit, 'credit-words'),
    composer: text(doc, 'identification > creator[type="composer"]'), key: first.key, mode: first.mode, time: first.time || [4, 4], tempo: 100, pickup: 0, measures: [] };
  const what = staves.flatMap(({ clef, name, brace, sound = 'piano', level = LEVEL, voices }) => [{ ...(clef === 'treble' ? {} : { clef }), ...(name ? { name } : {}), ...(brace ? { brace } : {}),
    ...(sound === 'piano' ? {} : { sound }), ...(level === LEVEL ? {} : { level }) }, ...(voices.length > 1 ? [{ voice: 2 }] : [])]);
  const [on, ...lines] = what, sources = staves.flatMap(({ voices }) => (voices.length ? voices : [null]));
  Object.assign(tune, on, lines.length ? { lines } : {});

  first.bars.forEach((bar, m) => {
    const M = { ev: [], chords: [], ...(bar.rs ? { rs: true } : {}), ...(bar.re ? { re: true } : {}), ...(bar.end ? { end: bar.end } : {}) };
    const len = Math.max(...read.map((x) => x.bars[m]?.len || 0)) || bar.size;
    if (!m && len < full(tune)) { tune.pickup = len; M.len = len; } else {
      if (bar.implicit && m && len < bar.size) M.cont = true;
      if (len !== full(tune)) M.len = len;
    }
    for (const { bars } of read) for (const c of bars[m]?.chords || []) if (!M.chords.some((x) => x.t === c.t)) M.chords.push(c);
    M.chords.sort((a, b) => a.t - b.t);
    tune.measures.push(M);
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

  const sound = Number(doc.querySelector('sound[tempo]')?.getAttribute('tempo')), met = doc.querySelector('metronome');
  const unit = VALUES.find((d) => VALUE_NAMES[d] === text(met, 'beat-unit'));
  const quarters = sound > 0 ? sound : num(met, 'per-minute') && unit ? num(met, 'per-minute') * unit * (met.querySelector('beat-unit-dot') ? 1.5 : 1) / Q : 0;
  if (quarters) tune.tempo = Math.max(20, Math.min(300, Math.round(quarters * Q / beatOf(tune))));
  const swing = doc.querySelector('sound > swing'), long = num(swing, 'first') / (num(swing, 'first') + num(swing, 'second'));
  if (long > 0.52 && text(swing, 'swing-type') !== '16th') tune.swing = long > 0.63 ? 2 : 1;
  // Who plays the chords, which only our own files say.
  const [, by, loud] = /^(\w+) (\d+)$/.exec(text(doc, 'miscellaneous-field[name="chords"]')) || [];
  if (by !== 'guitar' && (by === 'none' || Object.hasOwn(PLAYERS, by || ''))) tune.chordsBy = by;
  if (loud && Number(loud) !== LEVEL) tune.chordsLevel = Math.min(100, Number(loud));
  return { tune, lost: [...lost] };
}
