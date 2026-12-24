/* A tune (tune.js) as MusicXML, and MusicXML as a tune. */
import { Q, VALUES, VALUE_NAMES, KINDS, MODES, CLEFS, full, cap, phase, starts, isRest, lastUsed, compound, beatOf, keyAlter, crooked, chordOf, valueOf, midi, within, tidy, carried } from './tune.js';
import { MARKS, DYNAMICS } from './marks.js';

const STEPS = 'CDEFGAB';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ACC = { '-2': 'flat-flat', '-1': 'flat', 0: 'natural', 1: 'sharp', 2: 'double-sharp' };

/* The beams of a measure's notes: for each event, one of begin/continue/end/hook for each beam. */
function beams(tune, m) {
  const M = tune.measures[m], s = starts(M), ph = phase(tune, m);
  const short = (e) => !isRest(e) && e.d < Q;
  const eighths = (win) => M.ev.every((e, i) => Math.floor((s[i] + ph) / 96) !== win || (e.d === 24 && !e.dots && !e.tup && !isRest(e)));
  const home = M.ev.map((e, i) => {
    const t = s[i] + ph;
    if (compound(tune) || tune.time[1] === 8) return Math.floor(t / 72);
    if (tune.time[0] % 2 === 0 && eighths(Math.floor(t / 96))) return `h${Math.floor(t / 96)}`;
    return Math.floor(t / Q);
  });
  const out = M.ev.map(() => []);
  for (let a = 0; a < M.ev.length;) {
    if (!short(M.ev[a])) { a++; continue; }
    let b = a;
    while (b + 1 < M.ev.length && short(M.ev[b + 1]) && home[b + 1] === home[a] && !!M.ev[b + 1].tup === !!M.ev[a].tup && M.ev[b].tup !== 'e') b++;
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

function harmony(c, offset) {
  const x = chordOf(c.name);
  const say = (tag, r) => `<${tag}-step>${r.step}</${tag}-step>${r.alter ? `<${tag}-alter>${r.alter}</${tag}-alter>` : ''}`;
  const text = KINDS.find(([k]) => k === x.kind)[1][0];
  return `<harmony><root>${say('root', x.root)}</root><kind text="${esc(text)}">${x.kind}</kind>${x.bass ? `<bass>${say('bass', x.bass)}</bass>` : ''}${offset ? `<offset>${offset}</offset>` : ''}</harmony>`;
}

const direction = (inside, more = '') => `<direction placement="below"><direction-type>${inside}</direction-type>${more}</direction>`;
/* A note's marks, inside its <notations>. */
function marksXML(marks = []) {
  const list = (where) => marks.filter((x) => MARKS[x].in === where).map((x) => `<${x}/>`).join('');
  return ['ornaments', 'technical', 'articulations'].map((where) => (list(where) ? `<${where}>${list(where)}</${where}>` : '')).join('') + (marks.includes('fermata') ? '<fermata/>' : '');
}
/* Its words: a syllable is the start, middle or end of a word by what the one before it does. */
function wordsXML(e, joined) {
  return (e.ly || []).map((w, v) => {
    if (!w) return '';
    const on = w.to === '-', from = joined[v];
    joined[v] = on;
    return `<lyric number="${v + 1}"><syllabic>${from ? (on ? 'middle' : 'end') : on ? 'begin' : 'single'}</syllabic><text>${esc(w.t)}</text>${w.to === '_' ? '<extend/>' : ''}</lyric>`;
  }).join('');
}

/** The tune as MusicXML text. lines: also says which measures start a line of music (for the
    editor's own view and for printing, lines.js). keepBlank: with the empty measures at the end,
    which a finished file leaves out. */
export function toXML(tune, { lines = null, keepBlank = false } = {}) {
  const last = keepBlank ? tune.measures.length - 1 : lastUsed(tune);
  const beat = beatOf(tune);
  let number = 0, shown = full(tune), out = '';
  let held = new Set(), before = null, slurs = 1;          // before: the event before this one, in any measure
  const joined = [], clef = CLEFS[tune.clef || 'treble'];
  for (let m = 0; m <= last; m++) {
    const M = tune.measures[m], s = starts(M), size = cap(tune, m);
    const part = (m === 0 && !!tune.pickup) || !!M.cont;
    if (!part) number++;
    let x = `<measure number="${part ? (m ? `X${number}` : 0) : number}"${part ? ' implicit="yes"' : ''}>`;
    if (lines?.has(m)) x += '<print new-system="yes"/>';
    const attrs = [];
    if (!m) {
      attrs.push(`<divisions>${Q}</divisions><key><fifths>${tune.key}</fifths><mode>${tune.mode}</mode></key>`);
    }
    const want = crooked(tune, m) ? size : part || M.len ? shown : full(tune);
    if (!m || want !== shown) {
      const unit = want === full(tune) ? tune.time[1] : [tune.time[1], 8, 16, 32].find((u) => want % (4 * Q / u) === 0);
      attrs.push(`<time><beats>${want / (4 * Q / unit)}</beats><beat-type>${unit}</beat-type></time>`);
      shown = want;
    }
    if (!m) attrs.push(`<clef><sign>${clef.sign}</sign><line>${clef.line}</line>${clef.octave ? `<clef-octave-change>${clef.octave}</clef-octave-change>` : ''}</clef>`);
    const starting = M.end && tune.measures[m - 1]?.end !== M.end;
    if (M.rs || starting) x += `<barline location="left">${M.rs ? '<bar-style>heavy-light</bar-style>' : ''}${starting ? `<ending number="${M.end}" type="start"/>` : ''}${M.rs ? '<repeat direction="forward"/>' : ''}</barline>`;
    if (attrs.length) x += `<attributes>${attrs.join('')}</attributes>`;
    if (!m) {
      const v = valueOf(beat);
      x += `<direction placement="above"><direction-type><metronome><beat-unit>${VALUE_NAMES[v.d]}</beat-unit>${v.dots ? '<beat-unit-dot/>' : ''}<per-minute>${tune.tempo}</per-minute></metronome></direction-type><sound tempo="${tune.tempo * beat / Q}"/></direction>`;
    }
    const bm = beams(tune, m);
    const reads = new Map();
    /* A pitch, with the accidental it needs here. */
    const pitchXML = (q) => `<pitch><step>${STEPS[q.n % 7]}</step>${q.a ? `<alter>${q.a}</alter>` : ''}<octave>${Math.floor(q.n / 7)}</octave></pitch>`;
    const accidental = (q) => {
      const was = reads.has(q.n) ? reads.get(q.n) : keyAlter(tune.key, q.n);
      reads.set(q.n, q.a);
      return was !== q.a ? `<accidental>${ACC[q.a]}</accidental>` : '';
    };
    const graceXML = (list = []) => list.map((q, k) => {
      const beam = list.length < 2 ? '' : [1, 2].map((l) => `<beam number="${l}">${k ? (k < list.length - 1 ? 'continue' : 'end') : 'begin'}</beam>`).join('');
      return `<note><grace${list.length < 2 ? ' slash="yes"' : ''}/>${pitchXML(q)}<voice>1</voice><type>${list.length < 2 ? 'eighth' : '16th'}</type>${accidental(q)}${beam}</note>`;
    }).join('');
    M.ev.forEach((e, i) => {
      const reached = before?.slur, hair = before?.hair;
      const following = M.ev[i + 1] || tune.measures[m + 1]?.ev[0];
      before = e;
      for (const c of M.chords) if (c.t >= s[i] && c.t < s[i] + e.len) x += harmony(c, c.t - s[i]);
      if (e.dyn) x += direction(`<dynamics><${e.dyn}/></dynamics>`);
      if (e.hair && e.hair !== hair) x += direction(`<wedge type="${e.hair === '<' ? 'crescendo' : 'diminuendo'}"/>`);
      const lull = e.hair && (e.hair !== following?.hair || (m === last && i === M.ev.length - 1)) ? direction('<wedge type="stop"/>') : '';
      const type = e.full ? '' : `<type>${VALUE_NAMES[e.d]}</type>${'<dot/>'.repeat(e.dots)}`;
      const tup = e.tup ? '<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>' : '';
      const mark = e.tup === 's' ? '<tuplet type="start" bracket="yes"/>' : e.tup === 'e' ? '<tuplet type="stop"/>' : '';
      if (isRest(e)) {
        x += `<note><rest${e.full ? ' measure="yes"' : ''}/><duration>${e.len}</duration><voice>1</voice>${type}${tup}${mark ? `<notations>${mark}</notations>` : ''}</note>${lull}`;
        held = new Set();
        return;
      }
      // One slur ends before another starts on the same note, so they're numbered 1 and 2 in turn.
      const ends = reached && e.slur !== true ? `<slur type="stop" number="${slurs % 2 + 1}"/>` : '';
      const begins = e.slur && (!reached || e.slur === 's') ? `<slur type="start" number="${++slurs % 2 + 1}"/>` : '';
      x += graceXML(e.grace);
      const now = new Set();
      e.p.forEach((q, k) => {
        const id = midi(q), stop = held.has(id), start = !!e.tie && !!following?.p.some((y) => midi(y) === id);
        if (start) now.add(id);
        const acc = stop ? '' : accidental(q);
        const marks = `${stop ? '<tied type="stop"/>' : ''}${start ? '<tied type="start"/>' : ''}${k ? '' : ends + begins + mark + marksXML(e.marks)}`;
        x += `<note>${k ? '<chord/>' : ''}${pitchXML(q)}<duration>${e.len}</duration>`
          + `${stop ? '<tie type="stop"/>' : ''}${start ? '<tie type="start"/>' : ''}<voice>1</voice>${type}${acc}${tup}`
          + `${k ? '' : bm[i].map((b, l) => `<beam number="${l + 1}">${b}</beam>`).join('')}${marks ? `<notations>${marks}</notations>` : ''}${k ? '' : wordsXML(e, joined)}</note>`;
      });
      x += lull;
      held = now;
    });
    const stopping = M.end && (m === last || tune.measures[m + 1].end !== M.end);
    if (M.re || stopping || m === last) {
      x += `<barline location="right">${M.re || m === last ? '<bar-style>light-heavy</bar-style>' : ''}${stopping ? `<ending number="${M.end}" type="${M.re ? 'stop' : 'discontinue'}"/>` : ''}${M.re ? '<repeat direction="backward"/>' : ''}</barline>`;
    }
    out += `${x}</measure>`;
  }
  return '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">\n'
    + `<score-partwise version="4.0"><work><work-title>${esc(tune.title)}</work-title></work>`
    + `<identification>${tune.composer ? `<creator type="composer">${esc(tune.composer)}</creator>` : ''}<encoding><software>Notation Station</software></encoding></identification>`
    + `<part-list><score-part id="P1"><part-name>Melody</part-name></score-part></part-list><part id="P1">${out}</part></score-partwise>`;
}

/** { tune, lost } from a MusicXML document: its first part's first voice. lost: what the file
    has that a tune can't keep, in words. Throws, in words, when it can't be a tune at all. */
export function fromXML(doc) {
  const lost = new Set();
  const kid = (el, tag) => [...el.children].find((c) => c.nodeName === tag);
  const text = (el, sel) => el?.querySelector(sel)?.textContent.trim() || '';
  const num = (el, sel) => Number(text(el, sel));
  const parts = doc.querySelectorAll('score-partwise > part');
  if (!parts.length || !parts[0].querySelector('measure')) throw new Error('There’s no music in that file');
  if (parts.length > 1) lost.add('the other parts');
  const has = (sel) => parts[0].querySelector(sel);
  if ([...parts[0].querySelectorAll('articulations > *, ornaments > *, technical > *')].some((x) => !MARKS[x.nodeName] && x.nodeName !== 'accidental-mark')) lost.add('some marks on notes');
  if ([...parts[0].querySelectorAll('dynamics > *')].some((x) => !DYNAMICS.includes(x.nodeName))) lost.add('some dynamics');
  if (has('segno, coda, sound[dacapo], sound[dalsegno]')) lost.add('D.C., D.S. and coda marks');
  if (has('direction words, rehearsal')) lost.add('written directions');
  const credit = [...doc.querySelectorAll('credit')].find((c) => text(c, 'credit-type') === 'title');
  const tune = { title: text(doc, 'work > work-title') || text(doc, 'movement-title') || text(credit, 'credit-words'),
    composer: text(doc, 'identification > creator[type="composer"]'), key: 0, mode: 'major', time: [4, 4], tempo: 100, pickup: 0, measures: [] };
  const sound = Number(doc.querySelector('sound[tempo]')?.getAttribute('tempo'));
  const met = doc.querySelector('metronome');
  let div = 1, voice = null, staff = null, keyed = false, timed = false, clefed = false, size = 192, ending = 0;
  let began = 0;                               // when this measure starts, in ticks from the first
  const loud = [], wedges = [], slurs = [];    // dynamics { t, how }, hairpins { t, to, way }, slurs [first note, last]
  const openSlurs = new Map(), graces = [];
  for (const el of parts[0].querySelectorAll(':scope > measure')) {
    const M = { ev: [], chords: [] };
    const notes = [];                          // { t, len, d, dots, p, tie, tup }
    let t = 0, start = 0, furthest = 0;
    const closing = [];
    for (const x of el.children) {
      if (x.nodeName === 'attributes') {
        if (x.querySelector('divisions')) div = num(x, 'divisions') || 1;
        const k = kid(x, 'key');
        if (k && text(k, 'fifths')) {
          const f = num(k, 'fifths');
          if (keyed && f !== tune.key) lost.add('changes of key signature');
          if (!keyed) { tune.key = Math.max(-7, Math.min(7, f)); tune.mode = Object.hasOwn(MODES, text(k, 'mode')) ? text(k, 'mode') : 'major'; keyed = true; }
        }
        const b = kid(x, 'time');
        if (b && num(b, 'beats') && num(b, 'beat-type')) {
          const time = [num(b, 'beats'), num(b, 'beat-type')];
          size = time[0] * 192 / time[1];
          if (!timed) { tune.time = time; timed = true; }
        }
        const c = [...x.querySelectorAll('clef')].find((y) => (y.getAttribute('number') || '1') === '1');
        if (c) {
          const is = Object.keys(CLEFS).find((k) => CLEFS[k].sign === text(c, 'sign') && CLEFS[k].line === (num(c, 'line') || CLEFS[k].line) && (CLEFS[k].octave || 0) === num(c, 'clef-octave-change'));
          if (clefed && is !== (tune.clef || 'treble')) lost.add('changes of clef');
          else if (!is) lost.add('the clef (it’s in treble clef here)');
          else if (!clefed && is !== 'treble') tune.clef = is;
          clefed = true;
        }
        if (x.querySelector('transpose')) lost.add('the instrument’s transposition');
      } else if (x.nodeName === 'backup') t -= num(x, 'duration') / div * Q;
      else if (x.nodeName === 'forward') t += num(x, 'duration') / div * Q;
      else if (x.nodeName === 'barline') {
        const e = kid(x, 'ending'), r = kid(x, 'repeat');
        if (r?.getAttribute('direction') === 'forward') M.rs = true;
        if (r?.getAttribute('direction') === 'backward') { M.re = true; if (Number(r.getAttribute('times')) > 2) lost.add('repeats played more than twice'); }
        if (e) {
          const n = Number(e.getAttribute('number'));
          if (e.getAttribute('type') === 'start') { if (n === 1 || n === 2) ending = n; else lost.add('endings after the second'); }
          else closing.push(1);
        }
      } else if (x.nodeName === 'harmony') {
        const root = kid(x, 'root'), acc = (v) => (v > 0 ? '#' : v < 0 ? 'b' : '');
        const kind = KINDS.find(([k]) => k === text(x, 'kind'));
        const bass = kid(x, 'bass');
        const name = root && kind ? text(root, 'root-step') + acc(num(root, 'root-alter')) + kind[1][0] + (bass ? `/${text(bass, 'bass-step')}${acc(num(bass, 'bass-alter'))}` : '') : '';
        if (!name || !chordOf(name)) { if (text(x, 'kind') !== 'none') lost.add('some chord symbols'); continue; }
        if (x.querySelector('degree')) lost.add('added notes in chord symbols');
        const o = kid(x, 'offset');
        M.chords.push({ t: Math.round(t + (o ? Number(o.textContent) / div * Q : 0)), name });
      } else if (x.nodeName === 'direction') {
        if ((text(x, 'staff') || '1') !== (staff || '1')) continue;
        const o = kid(x, 'offset'), when = began + t + (o ? Number(o.textContent) / div * Q : 0);
        const how = DYNAMICS.find((d) => x.querySelector(`dynamics > ${d}`));
        if (how) loud.push({ t: when, how });
        for (const w of x.querySelectorAll('wedge')) {
          const kind = w.getAttribute('type');
          if (kind === 'stop') { const open = wedges.findLast((y) => y.to === undefined); if (open) open.to = when; } else if (kind !== 'continue') wedges.push({ t: when, way: kind === 'crescendo' ? '<' : '>' });
        }
      } else if (x.nodeName === 'note') {
        if (kid(x, 'cue')) continue;
        const len = num(x, 'duration') / div * Q, chord = !!kid(x, 'chord');
        const v = text(x, 'voice') || '1', st = text(x, 'staff') || '1';
        voice ??= v; staff ??= st;
        if (!chord) { start = t; t += len; furthest = Math.max(furthest, t); }
        if (v !== voice || st !== staff) { if (kid(x, 'pitch')) lost.add(st !== staff ? 'the other staff' : 'the other voices'); continue; }
        const pitch = kid(x, 'pitch');
        if (kid(x, 'unpitched')) throw new Error('That’s a drum part, and tunes here need pitches');
        const q = pitch && { n: num(pitch, 'octave') * 7 + STEPS.indexOf(text(pitch, 'step')), a: Math.round(num(pitch, 'alter')) || 0 };
        if (q && !within(tune, q.n)) throw new Error('That goes lower or higher than a tune can here');
        if (kid(x, 'grace')) { if (q) graces.push(q); continue; }
        const tie = !!x.querySelector('tie[type="start"]');
        if (chord) { const e = notes.at(-1); if (e && q && !e.p.some((y) => y.n === q.n)) { e.p.push(q); e.p.sort((a, b) => a.n - b.n); if (tie) e.tie = true; } continue; }
        const mod = kid(x, 'time-modification');
        const e = { t: start, len, p: q ? [q] : [], ...(tie ? { tie: true } : {}) };
        const marks = Object.keys(MARKS).filter((k) => x.querySelector(`notations ${k}`));
        if (marks.length) e.marks = marks;
        if (graces.length) e.grace = graces.splice(0);
        const ly = [];
        for (const w of x.querySelectorAll('lyric')) {
          const v = Math.max(0, Math.min(7, (parseInt(w.getAttribute('number'), 10) || 1) - 1));
          const t2 = [...w.children].filter((y) => /^(text|elision)$/.test(y.nodeName)).map((y) => y.textContent || ' ').join('').trim();
          while (ly.length < v) ly.push(null);
          ly[v] = t2 ? { t: t2, ...(/begin|middle/.test(text(w, 'syllabic')) ? { to: '-' } : kid(w, 'extend') ? { to: '_' } : {}) } : null;
        }
        if (ly.some(Boolean)) e.ly = ly;
        for (const s of x.querySelectorAll('slur')) {
          const id = s.getAttribute('number') || '1', kind = s.getAttribute('type');
          if (kind === 'stop' && openSlurs.has(id)) { slurs.push([openSlurs.get(id), e]); openSlurs.delete(id); }
          if (kind === 'start') openSlurs.set(id, e);
        }
        if (mod) {
          const a = num(mod, 'actual-notes'), b = num(mod, 'normal-notes');
          if (!((a === 3 && b === 2) || (a === 6 && b === 4))) throw new Error(`It has ${a} notes in the time of ${b}, which can’t be written here yet`);
          const plain = valueOf(Math.round(len * 1.5));
          if (!plain) throw new Error('It has a rhythm that can’t be written here yet');
          Object.assign(e, plain, { tup: 'm' });
        }
        notes.push(e);
      }
    }
    if (ending) M.end = ending;
    if (closing.length) ending = 0;
    const len = Math.round(furthest) || size;
    const first = !tune.measures.length;
    const implicit = el.getAttribute('implicit') === 'yes';
    if (first && len < full(tune)) { tune.pickup = len; M.len = len; }
    else {
      if (implicit && !first && len < size) M.cont = true;
      if (len !== full(tune)) M.len = len;
    }
    tune.measures.push(M);
    const m = tune.measures.length - 1;
    // Fill it: gaps as rests, and any length no single note has as notes tied together.
    let at = 0;
    const bits = (n, e = { p: [] }) => {
      const v = valueOf(n);
      const list = v ? [{ len: n, ...v }] : pieces(n);
      e.at = list.map((b, k) => ({ ...b, p: e.p.map((y) => ({ ...y })), ...(e.p.length && (e.tie || k < list.length - 1) ? { tie: true } : {}), ...(k ? {} : carried(e)) }));
      M.ev.push(...e.at);
    };
    for (const e of notes) {
      const a = Math.round(e.t);
      if (a > at) bits(a - at);
      if (e.tup) { e.at = [{ len: Math.round(e.len), d: e.d, dots: e.dots, p: e.p, tup: 'm', ...(e.tie ? { tie: true } : {}), ...carried(e) }]; M.ev.push(...e.at); at = Math.round(e.t + e.len); continue; }
      bits(Math.round(e.len), e);
      at = a + Math.round(e.len);
    }
    if (at < cap(tune, m)) bits(cap(tune, m) - at);
    // Triplets, in groups that fill a plain note's time.
    let sum = 0;
    M.ev.forEach((e) => {
      if (!e.tup) { if (sum) throw new Error('It has a triplet that isn’t whole'); return; }
      if (!sum) e.tup = 's';
      sum += e.len;
      if (VALUES.includes(sum) && e.tup !== 's') { e.tup = 'e'; sum = 0; }
    });
    if (sum) throw new Error('It has a triplet that isn’t whole');
    if (M.ev.every((e) => isRest(e) && !e.tup)) M.ev = [{ len: cap(tune, m), d: 0, dots: 0, p: [], full: true }];
    M.chords.sort((a, b) => a.t - b.t);
    began += cap(tune, m);
  }
  // A short first measure is a pickup, unless the next one is the rest of it.
  if (tune.pickup && tune.measures[1]?.cont && tune.pickup + cap(tune, 1) === full(tune)) tune.pickup = 0;
  // Dynamics, hairpins and slurs go on the events they're over, wherever those ended up.
  const list = [];
  let when = 0;
  for (const M of tune.measures) for (const e of M.ev) { list.push({ e, t: when }); when += e.len; }
  const from = (t) => list.findIndex((x) => x.t >= t - 1);
  for (const { t, how } of loud) { const k = from(t); if (k >= 0) list[k].e.dyn = how; }
  for (const { t, to = Infinity, way } of wedges) { const k = from(t); for (let j = k; j >= 0 && list[j] && (j === k || list[j].t < to - 1); j++) list[j].e.hair = way; }
  for (const [x, y] of slurs) {
    const a = list.findIndex((q) => q.e === x.at[0]), b = list.findIndex((q) => q.e === y.at.at(-1));
    if (list.slice(a, b).some((q) => q.e.slur)) { lost.add('slurs inside other slurs'); continue; }
    for (let k = a; k < b; k++) list[k].e.slur = k === a && list[k - 1]?.e.slur ? 's' : true;
  }
  tidy(tune);
  const unit = VALUES.find((d) => VALUE_NAMES[d] === text(met, 'beat-unit'));
  const quarters = sound > 0 ? sound : num(met, 'per-minute') && unit ? num(met, 'per-minute') * unit * (met.querySelector('beat-unit-dot') ? 1.5 : 1) / Q : 0;
  if (quarters) tune.tempo = Math.max(20, Math.min(300, Math.round(quarters * Q / beatOf(tune))));
  return { tune, lost: [...lost] };
}
function pieces(n) {
  const out = [];
  while (n >= 6) {
    const d = VALUES.find((x) => x <= n);
    out.push({ len: d, d, dots: 0 });
    n -= d;
  }
  if (n) throw new Error('It has a rhythm that can’t be written here yet');
  return out;
}
