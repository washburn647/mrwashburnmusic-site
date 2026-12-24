/* Draws a tune with OpenSheetMusicDisplay (lesson/vendor), the way the rest of the site shows
   sheet music, and knows where everything landed: which event is under a finger, how high on the
   staff, and where to show the place he's at. */
import { loadOSMD } from '/lesson/score.js';
import { drawLines } from './lines.js';
import { starts, cap, topOf } from './tune.js';

const FIRST = 1.8;    // a measure's first note: how far past its clef, key and time the notehead's middle is, in staff spaces
const perLine = (width) => (width < 560 ? 2 : width < 820 ? 3 : 4);

export async function sheet(host) {
  const O = await loadOSMD();
  const osmd = new O.OpenSheetMusicDisplay(host, {
    autoResize: false, backend: 'svg', drawTitle: false, drawSubtitle: false, drawComposer: false, drawLyricist: false, drawCredits: false,
    drawPartNames: false, drawPartAbbreviations: false, followCursor: false, newSystemFromXML: true, drawMeasureNumbersOnlyAtSystemStart: true,
  });
  const r = osmd.EngravingRules;
  r.PageLeftMargin = r.PageRightMargin = 1;
  r.PageTopMargin = 2;
  r.PageBottomMargin = 2;
  r.StretchLastSystemLine = false;
  r.AutoGenerateMultipleRestMeasuresFromRestMeasures = false;
  // For each measure: { x, x2, y (the top line), top (which line that is), sp (a staff space), begin (its first note's x), size (in ticks),
  // cols: [[when an event starts, the x of a note there]], rest (an empty measure's rest), line (its line of
  // music's words: { words: [the bottom of each verse], low (where the first goes when there are none) }) }, as it was last drawn.
  let boxes = [];
  let texts = [];      // the chords and words, and where: { x, x2, y, y2, m, t (its beat), verse (a word's) }
  let took = 0, tight = new Map(), wide = 0;

  async function draw(tune) {
    let from = 0;
    const width = host.clientWidth;
    if (width !== wide) { tight = new Map(); wide = width; }
    await drawLines(osmd, tune, perLine(width), { zoom: width < 560 ? 0.7 : width < 820 ? 0.85 : 1, tight, keepBlank: true, before: () => { from = performance.now(); } });
    const u = 10 * osmd.zoom;
    const list = osmd.GraphicSheet.MeasureList, lines = new Map();
    texts = [];
    for (const [m, [gm]] of list.entries()) {
      const line = gm?.ParentStaffLine;
      if (!line) continue;
      if (!lines.has(line)) lines.set(line, { words: [], low: (line.PositionAndShape.AbsolutePosition.y + Math.max(4, ...line.BottomLine) + 2.2) * u });
      const text = (label, more) => {
        const { AbsolutePosition: { x, y }, BorderLeft, BorderRight, BorderTop, BorderBottom } = label.PositionAndShape;
        texts.push({ x: (x + BorderLeft) * u, x2: (x + BorderRight) * u, y: (y + BorderTop) * u, y2: (y + BorderBottom) * u, m, ...more });
        return y * u;
      };
      let chord = 0;
      for (const e of gm.staffEntries) {
        for (const { GraphicalLabel } of e.graphicalChordContainers || []) text(GraphicalLabel, { t: tune.measures[m].chords[chord++]?.t });
        for (const { GraphicalLabel, LyricsEntry } of e.LyricsEntries) {
          const verse = LyricsEntry.VerseNumber - 1;
          lines.get(line).words[verse] = text(GraphicalLabel, { t: Math.round(e.relInMeasureTimestamp.RealValue * 192), verse });
        }
      }
    }
    boxes = tune.measures.map((M, m) => {
      const gm = list[m]?.[0];
      if (!gm) return null;
      const p = gm.PositionAndShape, s = starts(M), size = cap(tune, m);
      const x = p.AbsolutePosition.x * u, y = p.AbsolutePosition.y * u, x2 = x + p.Size.width * u;
      const start = gm.stave.getNoteStartX() * osmd.zoom, begin = start + FIRST * u;
      const at = new Map();
      for (const e of gm.staffEntries) {
        const v = e.graphicalVoiceEntries?.find((q) => q.notes?.length);
        if (v) at.set(Math.round(e.relInMeasureTimestamp.RealValue * 192), v.vfStaveNote?.isCenterAligned() ? (start + x2) / 2 : e.PositionAndShape.AbsolutePosition.x * u);
      }
      const cols = s.map((t, i) => [t, M.ev[i].full ? begin : at.get(Math.round(t)) ?? begin + (x2 - begin) * t / size]);
      return { x, x2, begin, y, top: topOf(tune), sp: u, size, cols, rest: at.get(0) ?? begin, line: lines.get(gm.ParentStaffLine) };
    });
    took = performance.now() - from;
  }

  /* The x of a time in a measure. The drawing can be a few notes behind the typing, so places are
     found by their time: between two columns there's room for what isn't drawn yet. */
  function xAt(m, t) {
    const { cols, size, x2 } = boxes[m];
    const k = Math.max(0, cols.findLastIndex(([s]) => s < t + 0.01));
    const [t0, x0] = cols[k], [t1, x1] = cols[k + 1] || [size, x2];
    return Math.abs(t - t0) < 0.01 ? x0 : x0 + (x1 - x0) * (t - t0) / (t1 - t0);
  }

  /* The place under a point (in the host's own pixels): { m, i, n (the line or space) }. */
  function hit(x, y, tune) {
    let best = null, far = Infinity;
    boxes.forEach((b, m) => {
      if (!b || !tune.measures[m]) return;
      const dy = y < b.y - 6 * b.sp ? b.y - 6 * b.sp - y : y > b.y + 10 * b.sp ? y - b.y - 10 * b.sp : 0;
      const mid = Math.abs(y - b.y - 2 * b.sp) / 1000;
      const dx = x < b.x ? b.x - x : x > b.x2 ? x - b.x2 : 0;
      const d = dy * 3 + dx + mid;
      if (d < far) { far = d; best = m; }
    });
    if (best === null || far > 80) return null;
    const b = boxes[best], xs = starts(tune.measures[best]).map((t) => Math.abs(xAt(best, t) - x));
    return { m: best, i: xs.indexOf(Math.min(...xs)), n: Math.round(b.top - (y - b.y) / (b.sp / 2)) };
  }

  /* The chord or word under a point. */
  const textAt = (x, y) => texts.find((w) => x > w.x - 5 && x < w.x2 + 5 && y > w.y - 3 && y < w.y2 + 3);

  const yOf = (b, n) => b.y + (b.top - n) * b.sp / 2;
  /* From above the staff to below it, and as far as these pitches go. */
  const tall = (b, p) => [Math.min(b.y - 2.5 * b.sp, ...p.map((x) => yOf(b, x.n) - 1.4 * b.sp)), Math.max(b.y + 6.5 * b.sp, ...p.map((x) => yOf(b, x.n) + 1.4 * b.sp))];

  /* A place on the page: x, the middle of what's there, and into, where a note written there goes
     (an empty measure's rest is in the middle of it, but its first note is at the beginning). */
  function column(tune, { m, i }) {
    const b = boxes[m], M = tune.measures[m];
    if (!b || !M?.ev[i]) return null;
    const into = xAt(m, starts(M)[i]), [top, bottom] = tall(b, M.ev[i].p);
    return { x: M.ev[i].full ? b.rest : into, into, top, bottom, sp: b.sp, box: b };
  }

  /* A stretch of the tune on the page: a box round it on each line of music, { x, x2, top, bottom }. */
  function around(tune, a, b) {
    const out = [];
    const left = (m, i) => {
      const box = boxes[m], s = starts(tune.measures[m]);
      if (!i) return m && boxes[m - 1]?.y === box.y ? box.x : Math.max(box.x, box.begin - 1.8 * box.sp);
      const x = xAt(m, s[i]);
      return Math.max(x - 1.8 * box.sp, (x + xAt(m, s[i - 1])) / 2);
    };
    for (let m = a.m; m <= b.m; m++) {
      const box = boxes[m], M = tune.measures[m];
      if (!box || !M) continue;
      const from = m === a.m ? a.i : 0, to = m === b.m ? b.i : M.ev.length - 1;
      const [top, bottom] = tall(box, M.ev.slice(from, to + 1).flatMap((e) => e.p));
      const x = left(m, from), x2 = to + 1 < M.ev.length ? left(m, to + 1) : box.x2, last = out.at(-1);
      if (last?.y === box.y) Object.assign(last, { x2, top: Math.min(last.top, top), bottom: Math.max(last.bottom, bottom) });
      else out.push({ x, x2, top, bottom, y: box.y, sp: box.sp });
    }
    return out;
  }

  /* The bottom of a verse's words on a measure's line of music, there or to come. */
  function wordsY(m, verse) {
    const { line: { words, low }, sp } = boxes[m];
    return words[verse] ?? (words.length ? words.at(-1) + 2.5 * sp * (verse + 1 - words.length) : low + 2.5 * sp * verse);
  }

  return { draw, hit, textAt, column, around, xAt, yOf, wordsY, get took() { return took; }, get boxes() { return boxes; } };
}
