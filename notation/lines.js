/* A tune in lines of music: so many measures to a line, with a section or a coda starting a new one,
   and wherever he has said to; and where that's too many to fit, that line in two (and in four). So most
   lines are as long, and one full of notes or words isn't left with a measure over. */
import { parseXML } from '/lesson/score.js';
import { toXML, NAME_LINES, HOLE_LINES } from './xml.js';
import { Q, lastUsed, count, evOf, every, headOf, line, starts, into, midi } from './tune.js';
import { headIn } from './marks.js';
import { jumpText, timesText } from './form.js';
import { staves, staffOf, rows } from './staves.js';
import { strings, tabOf, joins } from './tab.js';
import { picture } from './holes.js';
import { entries } from './round.js';
import { drawn } from './parts.js';

/* The line each measure would be on, if they all fit; which it is on that line; and whether a line
   can start with it. A pickup, or the second half of a measure split in two, goes with the measure
   it's next to, unless a section starts on it, or a new line does. */
function groups(tune, measures, per) {
  let line = 0, nth = -1, led = false;                     // led: this line starts with part of a measure
  return measures.map((M, m) => {
    const part = (m === 0 && !!tune.pickup) || !!M.cont, section = m > 0 && (M.nl || ((M.sec || M.sign === 'coda') && nth + 1 >= per / 2));
    if (section || (!part && nth === per - 1)) { line++; nth = -1; led = false; }
    if (part) { if (nth < 0) led = true; } else nth++;
    return { line, nth: Math.max(0, nth), starts: m > 0 && !!(part ? section : nth || !led) };
  });
}
/* How much there is on each line, to know when one may fit again. */
function weigh(tune, measures, list) {
  const out = [];
  measures.forEach((M, m) => {
    let n = M.chords.length;
    for (let v = 0; v < count(tune); v++) for (const e of evOf(M, v)) n += 1 + (e.grace?.length || 0) + (e.ly || []).reduce((t, w) => t + (w?.t.length || 0), 0) / 4;
    out[list[m].line] = (out[list[m].line] || 0) + n;
  });
  return out;
}

/* What it calls each sign, and what a measure's end says. */
const SAYS = { segno: 'Segno', coda: 'Coda', 'D.C.': 'DaCapo', 'D.S.': 'DalSegno', Fine: 'Fine', 'To Coda': 'ToCoda' };
const nameOf = (says) => { const [is, al = ''] = says.split(' al '); return SAYS[is] + (al && `Al${al}`); };
/* It draws the signs it finds as it works out how they'd be played, and one that goes nowhere yet
   comes out as something else (a coda as "To Coda"). So it's told which there are. And before a coda
   it starts a line of its own accord, a measure too soon. */
function setSigns({ RepetitionInstruction, RepetitionInstructionEnum: is, AlignmentType: { Begin, End } }, osmd, tune, lines) {
  osmd.Sheet.SourceMeasures.forEach((S, m) => {
    const { sign, jump } = tune.measures[m];
    for (const [list, says, at] of [[S.FirstRepetitionInstructions, sign, Begin], [S.LastRepetitionInstructions, jump && jumpText(tune, m), End]]) {
      list.splice(0, list.length, ...list.filter((x) => x.type < is.DaCapo || x.type > is.Segno), ...(says ? [new RepetitionInstruction(m, is[nameOf(says)], at)] : []));
    }
    S.printNewSystemXml = lines.has(m);
  });
}
/* What's said for each fret of its tabs, which xml.js gives by where it is on the neck and on the staff. */
function setFrets(osmd, tune) {
  const list = staves(tune);
  rows(tune).forEach(({ k, tab }, i) => {
    const on = tab && strings(list[k].tab, list[k].clef);
    if (!on) return;
    for (const row of osmd.GraphicSheet.MeasureList) for (const e of row[i]?.staffEntries || []) for (const { vfStaveNote: note } of e.graphicalVoiceEntries) {
      if (!note?.positions) continue;
      for (const at of note.positions) if (!/x/i.test(at.fret)) at.fret = on[at.str - 1].say(at.fret % 100, Math.floor(at.fret / 100));
      note.updateWidth();
    }
  });
}
/* Once a tab's drawn: the word TAB is made for six strings, so on three or four it's smaller; each
   measure has a barline at its start as well, on top of the one before; and how it's tuned is smaller
   than other words, and starts where the music does, or after a repeat sign there. */
function trimTabs(osmd, tune) {
  const list = staves(tune), all = rows(tune);
  osmd.GraphicSheet.MusicPages[0].MusicSystems[0].StaffLines.forEach((line, i) => {
    const says = all[i].tab && line.AbstractExpressions[0]?.label?.SVGNode?.querySelector('text');
    const from = tune.measures[0].rs ? osmd.GraphicSheet.MeasureList[0][i].stave.getNoteStartX() : line.PositionAndShape.AbsolutePosition.x * 10 + 2;
    if (says) for (const [k, x] of Object.entries({ x: from, 'font-size': '14px' })) says.setAttribute(k, x);
  });
  [...osmd.container.querySelectorAll('.staffline')].forEach((el, j) => {
    const { k, tab } = all[j % all.length], by = tab && Math.min(1, (strings(list[k].tab).length * 13 - 6) / 57);
    if (!tab) return;
    for (const clef of el.querySelectorAll('.vf-clef')) {
      const { x, y, width, height } = clef.getBBox();
      clef.setAttribute('transform', `translate(${(x + width / 2) * (1 - by)} ${(y + height / 2) * (1 - by)}) scale(${by})`);
    }
    for (const { children } of el.querySelectorAll('.vf-measure')) {
      const [line, bar] = ['path', 'rect'].map((is) => [...children].find((x) => x.nodeName === is));
      if (bar?.getAttribute('width') === '1' && line.getAttribute('d').startsWith(`M${bar.getAttribute('x')} `)) bar.remove();
    }
  });
}
/* On a staff of sticks a quarter note, or a shorter one, is only its stem, in the middle of where its head was; a longer one keeps its
   head, which says how long it is, and so does one with a head of another kind. And there's no line for them to be on, or
   clef. Says how far along each stem went: a Map, by its note. */
function onlySticks(osmd, tune) {
  const list = staves(tune), all = rows(tune), by = new Map(), plain = new Set();
  if (!list.some((s) => s.sticks)) return by;
  [...osmd.container.querySelectorAll('.staffline')].forEach((el, j) => {
    const { k, tab } = all[j % all.length];
    if (tab || !list[k].sticks) return;
    el.querySelector('.vf-clef')?.remove();
    for (const { children } of el.querySelectorAll('.vf-measure')) [...children].find((x) => x.nodeName === 'path')?.remove();
  });
  eachNote(osmd, tune, (e, note, on, v) => { if (e.p.length && e.d <= Q && !headIn(e) && !note.positions && list[staffOf(tune, v)].sticks) plain.add(note); });
  const along = (el, x) => el.setAttribute('transform', `translate(${x} 0)`);
  for (const one of plain) for (const note of one.beam?.notes || [one]) {
    if (by.has(note)) continue;
    // Those that are beamed together go together.
    const el = note.getAttribute('el'), heads = [...el.querySelectorAll('.vf-note > .vf-notehead')], x = -note.getStemDirection() * (note.getNoteHeadEndX() - note.getNoteHeadBeginX()) / 2;
    by.set(note, x);
    for (const part of [...el.querySelectorAll('.vf-note > .vf-stem, .vf-note > .vf-flag'), ...[...el.parentNode.children].filter(({ id }) => id.startsWith(`${el.id}-`))]) {
      along(part, x);
      // It's all there is of the note, so it's thicker than a stem, and as thick again when its color is what matters.
      const of = plain.has(note) && part.matches('.vf-stem') ? part.querySelectorAll('path') : [];
      for (const line of of) for (const [is, to] of Object.entries(tune.colors ? { 'stroke-width': 4, stroke: heads[0].firstChild.getAttribute('fill') } : { 'stroke-width': 2 })) line.setAttribute(is, to);
    }
    if (!plain.has(note)) { for (const head of heads) along(head, x); continue; }
    for (const head of heads) head.remove();
    // Its dot is as near to it as it was to the head.
    for (const dot of el.querySelectorAll('.vf-modifiers > path')) if (/A2 2 0/.test(dot.getAttribute('d'))) along(dot, x);
  }
  // With no clef under it, the tempo goes past the edge.
  const tempo = osmd.container.querySelector('.vf-stavetempo'), off = tempo && !osmd.EngravingRules.RenderClefsAtBeginningOfStaffline ? osmd.EngravingRules.PageLeftMargin * 10 - tempo.getBBox().x : 0;
  if (off > 0) along(tempo, off);
  return by;
}
/* What's over the start of a measure can come out one thing on another when its tempo changes. A
   section's name goes above a sign then, and the tempo after both of them. */
function untangle(host) {
  const found = (el) => { const { x, y, width: w, height: h } = el.getBBox(); return { el, x, y, w, h }; };
  const meet = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  /* How far one thing goes, up or along, to be clear of the others. */
  function clear(a, others, up) {
    const { x, y } = a;
    for (let b; (b = others.find((o) => meet(a, o)));) if (up) a.y = b.y - a.h - 2; else a.x = b.x + b.w + 8;
    return [a.x - x, a.y - y];
  }
  const move = (el, [x, y]) => (x || y) && el.setAttribute('transform', `translate(${x} ${y})`);
  for (const mark of host.querySelectorAll('.vf-stavetempo')) {
    // A triplet's bracket is with the notes, and comes after them.
    const [top, ...rest] = [...mark.parentNode.children].filter((el) => !el.matches('g, .vf-stavenote ~ *')).map(found);
    const above = rest.filter((r) => r.w && r.y + r.h < top.y), named = (box) => above.slice(above.indexOf(box)).find((r) => r.el.matches('text') && meet(box, r)), box = above.find((r) => r.el.matches('rect') && named(r));
    if (box) {
      const name = named(box), by = clear(box, above.filter((r) => r !== box && r !== name), true);
      name.y += by[1];
      for (const { el } of [box, name]) move(el, by);
    }
    const tempo = found(mark), [x] = clear(tempo, above);
    if (x) move(mark, [x, clear(tempo, [...mark.parentNode.querySelectorAll('.vf-stavenote, .vf-stavenote ~ :not(g)'), ...host.querySelectorAll('text')].filter((el) => !mark.contains(el)).map(found), true)[1]]);
  }
}

/* Is this one of the names under the notes (names.js) or which way it's strummed, and not a word that's sung? */
export const isName = ({ LyricsEntry }) => LyricsEntry.VerseNumber[0] === '0';
const INK = '#2F4A3A';
/* They're in the site's own letters, so nobody sings them, each under the middle of its note; and a
   fingering's three lines are its picture. On a worksheet there's a line to write each on, or a picture to fill in, and
   on the one with the answers they're there. */
function dressNames(osmd, tune) {
  const list = staves(tune), all = rows(tune), { blank, answers } = tune, r = osmd.EngravingRules, under = (r.LyricsHeight + r.VerticalBetweenLyricsDistance) * 10;
  for (const row of osmd.GraphicSheet.MeasureList) row.forEach((gm, j) => {
    for (const e of gm?.staffEntries || []) for (const x of e.LyricsEntries) {
      const el = isName(x) && x.GraphicalLabel.SVGNode?.querySelector('text');
      if (!el) continue;
      const at = e.PositionAndShape.AbsolutePosition.x * 10, line = HOLE_LINES.indexOf(x.LyricsEntry.VerseNumber[1]);
      if (line >= 0) {
        const g = drawn('g', { class: 'ns-holes', transform: `translate(${at} ${el.getAttribute('y') - 13})`, color: INK });
        if (line % 3 === 0) { g.innerHTML = picture(list[all[j].k].holes, Number(el.textContent), blank === 'holes' && !answers); el.replaceWith(g); } else el.remove();
        continue;
      }
      const name = NAME_LINES.indexOf(x.LyricsEntry.VerseNumber[1]);
      if (blank === 'names' && name >= 0) {
        if (name % 2) { const wide = el.textContent.length * 13; el.replaceWith(drawn('path', { class: 'ns-blank', d: `M${at - wide / 2} ${el.getAttribute('y')}h${wide}`, stroke: '#000' })); continue; }
        if (!answers) { el.remove(); continue; }
        el.setAttribute('y', Number(el.getAttribute('y')) + under - 5);
      }
      el.setAttribute('class', 'ns-name');
      el.setAttribute('x', at);
      Object.assign(el.style, { font: '600 17px Fredoka, sans-serif', fill: INK, textAnchor: 'middle' });
    }
  });
}

/* Each note and rest of the tune's lines with what's drawn for it, a staff or a tab at a time (which hasn't the notes that
   are only held on): fn(e, note, its line of the page, which line of music it's in, how far along the page's line it is, and
   how far along that its measure ends). Its grace notes are part of it. */
function eachNote(osmd, tune, fn) {
  const list = staves(tune), all = rows(tune);
  osmd.GraphicSheet.MeasureList.forEach((row, m) => row.forEach((gm, j) => {
    for (const { graphicalVoiceEntries, relInMeasureTimestamp, PositionAndShape: { RelativePosition: { x } } } of gm?.staffEntries || []) for (const { vfStaveNote: note, parentVoiceEntry: entry } of graphicalVoiceEntries) {
      if (!note || entry.IsGrace || (all[j].tab && !note.positions)) continue;
      // xml.js gives each staff of a part four voices' numbers.
      const v = list[all[j].k].v + (entry.ParentVoice.VoiceId - 1) % 4, ev = evOf(tune.measures[m], v), e = ev[starts({ ev }).indexOf(Math.round(relInMeasureTimestamp.RealValue * 192))];
      const from = gm.PositionAndShape.RelativePosition.x;
      if (e) fn(e, note, gm.ParentStaffLine, v, from + x, from + gm.PositionAndShape.Size.width);
    }
  }));
}
const scooped = (e) => !!e.marks?.includes('scoop'), SCOOP = 11;          // how much room a slide up into a note takes
/* What comes after a note, and how much room that takes: a breath, or two strokes to stop at. */
const AFTER = { 'breath-mark': 12, caesura: 16 }, afterOf = (e) => Object.keys(AFTER).find((k) => e.marks?.includes(k));
/* Is it in parentheses? And how much room each of them takes. */
const aside = (e) => !!e.marks?.includes('parens'), PAREN = 7;
/* How many strokes its tremolo has. */
const strokesOf = (e) => Number(e.marks?.find((k) => k.startsWith('tremolo'))?.at(-1)) || 0;
const LETTERS = { slide: 'sl.', 'hammer-on': 'H', 'pull-off': 'P' }, OVER = 1.4;           // over a tab, and how far over it (in staff spaces)
/* What joins the notes on its tabs, from one to the next: [{ e, f, by: [[one of LETTERS, which pitch of e's, of f's]] }]. */
function onTabs(tune) {
  const out = new Map();
  for (const { v, two, tab } of staves(tune)) for (const w of !tab ? [] : two ? [v, v + 1] : [v]) {
    for (const { by, e, j, f, k } of joins(line(tune, w), tab, tabOf(tune, v).at, true)) {
      if (!out.has(f)) out.set(f, { e, f, by: [] });
      out.get(f).by.push([by, j, k]);
    }
  }
  return [...out.values()];
}
/* Before it's drawn: room for a slide up into a note, for a breath after one, and for parentheses; for a tremolo's strokes, over or under a note
   with no stem; over a tab for its letters; and over a repeat for how many times it's played. Says where those go: how far
   under the top line, by measure (and that's less than nothing). */
function makeRoom(osmd, tune) {
  let signs = false;
  eachNote(osmd, tune, (e, note) => {
    const by = aside(e) ? PAREN : 0, left = (scooped(e) && !e.grace ? SCOOP : 0) + by, right = (AFTER[afterOf(e)] || 0) + by;
    signs ||= !!afterOf(e) || strokesOf(e) > 0;
    if (by && note.positions) { for (const at of note.positions) at.fret = `(${at.fret})`; note.updateWidth(); }
    if (!(left || right) || note.positions) return;
    const usual = note.calcExtraPx;
    note.calcExtraPx = function () { usual.call(this); this.extraLeftPx += left; this.extraRightPx += right; };
    note.calcExtraPx();
  });
  const list = onTabs(tune), times = new Map(tune.measures.flatMap((M, m) => (M.x ? [[m, 0]] : [])));
  if (!list.length && !times.size && !signs) return times;
  // It does this once it knows how far along everything is, and before what's over and under a staff.
  osmd.GraphicSheet.GetCalculator.calculateGlissandi = () => {
    for (const m of times.keys()) {
      const gm = osmd.GraphicSheet.MeasureList[m]?.[0], sky = gm?.ParentStaffLine?.SkyBottomLineCalculator;
      if (!sky) continue;
      const to = gm.PositionAndShape.RelativePosition.x + gm.PositionAndShape.Size.width, from = to - 2.6, high = Math.min(-0.9, sky.getSkyLineMinInRange(from, to) - 0.5);
      times.set(m, high);
      sky.updateSkyLineInRange(from, to, high - 1.7);
    }
    const at = new Map(), onStaff = new Map();
    eachNote(osmd, tune, (e, note, on, v, x, end) => (note.positions ? at : onStaff).set(e, { note, on, x, end }));
    for (const { measures } of signs ? every(tune) : []) for (const { ev } of measures) ev.forEach((e, i) => {
      const { note, on, x, end } = onStaff.get(e) || {}, sky = on?.SkyBottomLineCalculator, after = afterOf(e);
      if (!sky) return;
      const over = (from, to, y) => sky.updateSkyLineInRange(from, to, Math.min(sky.getSkyLineMinInRange(from, to), y));
      if (after) { const f = onStaff.get(ev[i + 1]), to = f ? f.x - 0.6 : end; over(to - AFTER[after] / 10, to, -1.7); }
      if (!strokesOf(e) || note.hasStem()) return;
      const ys = note.getKeyProps().map((k) => 5 - k.line), from = x - 1, to = x + 1;
      if (note.getStemDirection() > 0) over(from, to, Math.min(...ys) - 3.2); else sky.updateBottomLineInRange(from, to, Math.max(sky.getBottomLineMaxInRange(from, to), Math.max(...ys) + 3.2));
    });
    for (const { e, f } of list) {
      const a = at.get(e), b = at.get(f);
      if (!a || !b) continue;
      for (const [{ SkyBottomLineCalculator: sky }, from, to] of a.on === b.on ? [[a.on, a.x, b.x]] : [[a.on, a.x, a.on.PositionAndShape.Size.width], [b.on, b.x - 3, b.x]]) sky.updateSkyLineInRange(from, to, Math.min(sky.getSkyLineMinInRange(from, to), -OVER - 1));
    }
  };
  return times;
}
/* How many times a repeat's played, over the end of it. */
function drawTimes(osmd, tune, times) {
  for (const [m, high] of times) {
    const gm = osmd.GraphicSheet.MeasureList[m]?.[0];
    if (!gm?.ParentStaffLine) continue;
    const { AbsolutePosition: { x, y }, Size: { width } } = gm.PositionAndShape;
    osmd.container.querySelector('svg').append(drawn('text', { class: 'ns-times', x: (x + width) * 10 - 1, y: (y + high) * 10, 'text-anchor': 'end', 'font-family': 'Times New Roman, Times, serif', 'font-weight': 700, 'font-size': 18 }, timesText(tune.measures[m].x)));
  }
}
/* Slides, from one note to another or up into one, and on a tab hammer-ons and pull-offs; breaths; parentheses; and a tremolo's strokes.
   by: how far along a stem went (onlySticks). */
function drawJoins(osmd, tune, by) {
  const tabs = new Map(staves(tune).filter((s) => s.tab).map(({ v }) => [v, tabOf(tune, v).at]));
  const onStaff = new Map(), onTab = new Map(), rests = new Map();       // by event: { note, on (its line of the page), x and x2 (where it begins, with its accidentals but not its grace notes, and ends), ys (how high each pitch is), graces }; and where each rest is
  eachNote(osmd, tune, (e, note, on, v) => {
    if (!e.p.length) { rests.set(e, note.getAbsoluteX()); return; }
    const graces = note.modifiers.find((x) => x.grace_notes)?.grace_notes, tab = !!note.positions && tabs.get(headOf(tune, v)), string = (x) => x && note.getStave().getYForLine(x.s);
    if (tab) { onTab.set(e, { note, on, x: note.getTieLeftX(), x2: note.getTieRightX(), ys: tab.get(e).map(string), graces, led: string(tab.get(e.grace?.at(-1))) }); return; }
    const { modLeftPx, modRightPx } = note.getMetrics(), from = note.getAbsoluteX() - modLeftPx;
    const by = aside(e) ? PAREN : 0;
    onStaff.set(e, { note, on, from, x: from + (note.modifiers.find((x) => x.grace_notes)?.getWidth() || 0) - by, x2: note.getNoteHeadEndX() + modRightPx + by, ys: [...note.getYs()].sort((a, b) => b - a), graces, led: graces?.at(-1).getYs()[0] });
  });
  const put = (note, name, has, ...kids) => note.getAttribute('el').parentNode.append(drawn(name, { class: 'ns-join', ...has }, ...kids));
  const stroke = (note, x, y, x2, y2) => put(note, 'path', { d: `M${x} ${y}L${x2} ${y2}`, stroke: '#000', 'stroke-width': 1.5, 'stroke-linecap': 'round' });
  /* Up or down (1 or -1) from one place to another, clear of what's at each of them and never flat. */
  const slide = (note, up, steep, x, y, x2, y2) => stroke(note, x + 3, y + up * steep, Math.max(x + 6, x2 - 3), y2 - up * steep);
  const rises = (p, q) => (midi(p) < midi(q) ? 1 : -1);
  /* Around the note, with its accidentals and its dot. */
  function parens({ note, x, x2, ys }) {
    const top = ys.at(-1) - 8.5, low = ys[0] + 8.5, deep = Math.min(5, 3.4 + (low - top) / 40);
    for (const [at, way] of [[x + PAREN - 0.5, -1], [x2 - PAREN + 0.5, 1]]) put(note, 'path', { d: `M${at} ${top}Q${at + way * deep * 2} ${(top + low) / 2} ${at} ${low}Q${at + way * (deep * 2 - 3)} ${(top + low) / 2} ${at} ${top}z` });
  }
  /* As many as it says, on the stem between the note and its flag or beam; or when it hasn't one, where that would be. */
  function strokes({ note, ys }, e, many) {
    const way = -note.getStemDirection(), head = way < 0 ? ys.at(-1) : ys[0], stem = note.hasStem(), beams = e.d < 48 ? Math.log2(48 / e.d) : 0;
    const x = stem ? note.getStemX() + (by.get(note) || 0) : (note.getNoteHeadBeginX() + note.getNoteHeadEndX()) / 2, from = head + 8 * way, to = stem ? note.getStemExtents().topY - way * (beams ? 7 * beams + 2 : 3) : from + 26 * way;
    const tall = 6.5 * (many - 1), y = Math.abs(to - from) > tall ? (from + to) / 2 : from + way * tall / 2;
    for (let k = 0; k < many; k++) { const at = y - tall / 2 + 6.5 * k; put(note, 'path', { d: `M${x - 6} ${at + 0.2}L${x + 6} ${at - 3.8}v3.6L${x - 6} ${at + 3.8}z` }); }
  }
  /* A breath, or a caesura, between a note and what's next to it: another in its measure, or the barline. */
  function after({ note, x2 }, f, is) {
    const stave = note.getStave(), g = onStaff.get(f), to = g ? g.from : rests.get(f) ?? stave.getX() + stave.getWidth(), one = stave.getYForLine(0), x = Math.max((x2 + to) / 2, to - AFTER[is] + 4);
    if (is === 'caesura') for (const k of [0, 6]) put(note, 'path', { d: `M${x - 6 + k} ${one + 9}L${x + k} ${one - 9}`, stroke: '#000', 'stroke-width': 1.8, 'stroke-linecap': 'round' });
    else put(note, 'path', { d: `M${x} ${one - 8}c-1.9 0-3.1-1.3-3.1-2.9 0-1.7 1.3-2.9 3-2.9 2.1 0 3.4 1.6 3.4 4 0 3.3-2.2 6.1-5.4 7.4l-.4-.8c2-1.1 3.2-2.8 3.3-4.8z` });
  }
  /* From one note to another; over the end of a line of music, half of it goes there, and the rest comes before the note
     on the next one. go(note, x, y, x2, y2) draws a part of it. */
  function across(a, j, b, k, go) {
    if (a.on === b.on) { go(a.note, a.x2, a.ys[j], b.x, b.ys[k]); return; }
    const { AbsolutePosition, Size } = a.on.PositionAndShape, high = ({ note, ys }, at) => ys[at] - note.getStave().getYForLine(0), half = (high(b, k) - high(a, j)) / 2;
    go(a.note, a.x2, a.ys[j], (AbsolutePosition.x + Size.width) * 10, a.ys[j] + half);
    go(b.note, b.x - 20, b.ys[k] - half, b.x, b.ys[k]);
  }
  for (let v = 0; v < count(tune); v++) {
    const list = line(tune, v).measures.flatMap((M) => M.ev.map((e, i) => [e, M.ev[i + 1]]));
    list.forEach(([e, beside], i) => {
      const f = list[i + 1]?.[0], here = onStaff.get(e);
      if (here && strokesOf(e)) strokes(here, e, strokesOf(e));
      if (here && afterOf(e)) after(here, beside, afterOf(e));
      if (here && aside(e)) parens(here);
      if (scooped(e)) {
        for (const at of [here, onTab.get(e)]) {
          if (!at) continue;
          if (at.led) slide(at.note, rises(e.grace.at(-1), e.p.at(-1)), at === here ? 1.5 : 4, at === here ? at.graces.at(-1).getNoteHeadEndX() : at.graces.at(-1).getTieRightX(), at.led, at.x, at.ys.at(-1));
          else stroke(at.note, at.x - SCOOP - 1, at.ys.at(-1) + 8, at.x - 2.5, at.ys.at(-1) + 1);
        }
      }
      if (e.slide && here && onStaff.has(f)) for (const [j, k] of into(e, f)) across(here, j, onStaff.get(f), k, (note, ...to) => slide(note, rises(e.p[j], f.p[k]), 1.5, ...to));
    });
  }
  for (const { e, f, by } of onTabs(tune)) {
    const a = onTab.get(e), b = onTab.get(f);
    if (a && b) by.forEach(([is, j, k], nth) => across(a, j, b, k, (note, x, y, x2, y2) => {
      if (is === 'slide') slide(note, rises(e.p[j], f.p[k]), 4, x, y, x2, y2); else put(note, 'path', { d: `M${x} ${y - 3}Q${(x + x2) / 2} ${y - 12} ${x2} ${y - 3}Q${(x + x2) / 2} ${y - 14} ${x} ${y - 3}Z` });
      if (by.findIndex(([same]) => same === is) < nth) return;
      // Its letter goes over it, to one side of a barline.
      const bar = b.note.getStave().getX(), split = a.on === b.on && bar > x && bar < x2, [from, to] = !split ? [x, x2] : bar - x > x2 - bar ? [Math.min(x, bar - 18), bar] : [bar, Math.max(x2, bar + 18)];
      put(note, 'text', { x: (from + to) / 2, y: note.getStave().getYForLine(0) - OVER * 10, 'text-anchor': 'middle', 'font-family': 'Times New Roman, Times, serif', 'font-weight': 700, 'font-size': 13, ...(is === 'slide' ? { 'font-style': 'italic' } : {}) }, LETTERS[is]);
    }));
  }
}

/* Where each voice of a round comes in: its number, in a ring with its band's color. */
const RINGS = ['#F6DFA6', '#C6E3C4', '#F6CDD6', '#D7D1F2'];
function ringNumbers(osmd, tune) {
  for (const { m, k } of entries(tune)) {
    const row = osmd.GraphicSheet.MeasureList[m], x = row?.[0]?.ParentStaffLine.AbstractExpressions.find(({ label, parentMeasure }) => parentMeasure === row[0].parentSourceMeasure && label?.label.text === String(k));
    const el = x?.label.SVGNode?.querySelector('text');
    if (!el) continue;
    const { x: left, y, width, height } = el.getBBox(), g = drawn('g', { class: 'ns-enters', transform: `translate(${left + width / 2} ${y + height / 2 - 4})` });
    g.innerHTML = `<circle r="11" fill="${RINGS[k - 1]}" stroke="${INK}" stroke-width="1.6"/><text y="5.5" text-anchor="middle" fill="${INK}" font-family="Fredoka, sans-serif" font-weight="600" font-size="16">${k}</text>`;
    el.replaceWith(g);
  }
}

/** Draws a tune with OpenSheetMusicDisplay (O), per measures to a line at most. tight: a Map this keeps
    from one drawing to the next, of the lines it had to cut. before(full): just before it's drawn,
    whether the last line is as long as it can be. clefs: whether they're shown. */
export async function drawLines(O, osmd, tune, per, { zoom, tight = new Map(), keepBlank = false, clefs = true, before = () => {} }) {
  const measures = keepBlank ? tune.measures : tune.measures.slice(0, lastUsed(tune) + 1);
  const list = groups(tune, measures, per), weights = weigh(tune, measures, list);
  const size = (line) => Math.max(1, Math.ceil(per / 2 ** (tight.get(line)?.cuts || 0)));
  // The staves are named once there's more than one. One player's part says whose it is at the top (print.js, view.js).
  osmd.EngravingRules.RenderPartNames = !tune.part && staves(tune).length > 1;
  // Where all of them are sticks there's no clef to leave room for.
  osmd.EngravingRules.RenderClefsAtBeginningOfStaffline = clefs && !staves(tune).every((s) => s.sticks);
  for (const [line, was] of tight) if (!(weights[line] >= was.weight)) tight.delete(line);
  let times;
  for (;;) {
    const lines = new Set([...list.keys()].filter((m) => list[m].starts && list[m].nth % size(list[m].line) === 0));
    before((list.at(-1).nth + 1) % size(list.at(-1).line) === 0);
    await osmd.load(parseXML(toXML(tune, { lines, keepBlank })));
    setSigns(O, osmd, tune, lines);
    setFrets(osmd, tune);
    times = makeRoom(osmd, tune);
    osmd.zoom = zoom;
    osmd.render();
    // A line the music went on to by itself is one that didn't fit.
    let over = false, was = null;
    osmd.GraphicSheet.MeasureList.forEach((row, m) => {
      const on = row?.[0]?.ParentStaffLine;
      if (!on) return;
      if (was && on !== was && !lines.has(m)) {
        const { line } = list[m], known = tight.get(line);
        if (size(line) > 1 && known?.now !== lines) { tight.set(line, { cuts: (known?.cuts || 0) + 1, weight: weights[line], now: lines }); over = true; }
      }
      was = on;
    });
    if (!over) break;
  }
  // The measure after a pickup needs no 1 over it, which looks like a finger.
  for (const x of osmd.GraphicSheet.MusicPages[0].MusicSystems[0].MeasureNumberLabels) if (x.Label.text === '1') x.SVGNode?.remove();
  dressNames(osmd, tune);
  const moved = onlySticks(osmd, tune);
  if (tune.blank === 'notes' && !tune.answers) for (const el of osmd.container.querySelectorAll('.vf-stavenote, .vf-stavenote ~ *, .vf-ledgers, .vf-curve')) el.remove();
  else drawJoins(osmd, tune, moved);
  drawTimes(osmd, tune, times);
  trimTabs(osmd, tune);
  ringNumbers(osmd, tune);
  untangle(osmd.container);
}
