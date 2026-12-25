/* A tune in lines of music: so many measures to a line, with a section or a coda starting a new one,
   and wherever he has said to; and where that's too many to fit, that line in two (and in four). So most
   lines are as long, and one full of notes or words isn't left with a measure over. */
import { parseXML } from '/lesson/score.js';
import { toXML } from './xml.js';
import { lastUsed, count, evOf } from './tune.js';
import { jumpText } from './form.js';
import { staves, rows } from './staves.js';
import { strings } from './tab.js';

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
/* What's said for each fret of its tabs, which on some instruments isn't how many semitones up it is. */
function setFrets(osmd, tune) {
  const list = staves(tune);
  rows(tune).forEach(({ k, tab }, i) => {
    const on = tab && strings(list[k].tab, list[k].clef);
    if (!on) return;
    for (const row of osmd.GraphicSheet.MeasureList) for (const e of row[i]?.staffEntries || []) for (const { vfStaveNote: note } of e.graphicalVoiceEntries) {
      if (!note?.positions) continue;
      for (const at of note.positions) at.fret = on[at.str - 1].say(at.fret);
      note.updateWidth();
    }
  });
}
/* Once a tab's drawn: the word TAB is made for six strings, so on three or four it's smaller; each
   measure has a barline at its start as well, on top of the one before; and how it's tuned is smaller
   than other words, and starts where the music does. */
function trimTabs(osmd, tune) {
  const list = staves(tune), all = rows(tune);
  osmd.GraphicSheet.MusicPages[0].MusicSystems[0].StaffLines.forEach((line, i) => {
    const says = all[i].tab && line.AbstractExpressions[0]?.label?.SVGNode?.querySelector('text');
    if (says) for (const [k, x] of Object.entries({ x: line.PositionAndShape.AbsolutePosition.x * 10 + 2, 'font-size': '14px' })) says.setAttribute(k, x);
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

/* Is this one of the names under the notes (names.js), and not a word that's sung? */
export const isName = ({ LyricsEntry }) => LyricsEntry.VerseNumber[0] === '0';
/* They're in the site's own letters, so nobody sings them, each under the middle of its note. */
function dressNames(osmd) {
  for (const row of osmd.GraphicSheet.MeasureList) for (const gm of row) for (const e of gm?.staffEntries || []) {
    for (const x of e.LyricsEntries) {
      const el = isName(x) && x.GraphicalLabel.SVGNode?.querySelector('text');
      if (!el) continue;
      el.setAttribute('class', 'ns-name');
      el.setAttribute('x', e.PositionAndShape.AbsolutePosition.x * 10);
      Object.assign(el.style, { font: '600 17px Fredoka, sans-serif', fill: '#2F4A3A', textAnchor: 'middle' });
    }
  }
}

/** Draws a tune with OpenSheetMusicDisplay (O), per measures to a line at most. tight: a Map this keeps
    from one drawing to the next, of the lines it had to cut. before(full): just before it's drawn,
    whether the last line is as long as it can be. */
export async function drawLines(O, osmd, tune, per, { zoom, tight = new Map(), keepBlank = false, before = () => {} }) {
  const measures = keepBlank ? tune.measures : tune.measures.slice(0, lastUsed(tune) + 1);
  const list = groups(tune, measures, per), weights = weigh(tune, measures, list);
  const size = (line) => Math.max(1, Math.ceil(per / 2 ** (tight.get(line)?.cuts || 0)));
  // The staves are named once there's more than one, and so is one that's by itself on paper.
  osmd.EngravingRules.RenderPartNames = !!tune.part || staves(tune).length > 1;
  for (const [line, was] of tight) if (!(weights[line] >= was.weight)) tight.delete(line);
  for (;;) {
    const lines = new Set([...list.keys()].filter((m) => list[m].starts && list[m].nth % size(list[m].line) === 0));
    before((list.at(-1).nth + 1) % size(list.at(-1).line) === 0);
    await osmd.load(parseXML(toXML(tune, { lines, keepBlank })));
    setSigns(O, osmd, tune, lines);
    setFrets(osmd, tune);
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
  if (tune.names) dressNames(osmd);
  trimTabs(osmd, tune);
  untangle(osmd.container);
}
