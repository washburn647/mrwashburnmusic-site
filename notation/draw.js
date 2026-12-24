/* Draws a tune with OpenSheetMusicDisplay (lesson/vendor), the way the rest of the site shows
   sheet music, and knows where everything landed: which event is under a finger, how high on the
   staff, and where to show the place he's at. */
import { loadOSMD, parseXML } from '/lesson/score.js';
import { toXML } from './xml.js';
import { starts, cap } from './tune.js';

const TOP = 38;       // the top line of a treble staff, F5
export const perLine = (width) => (width < 560 ? 2 : width < 820 ? 3 : 4);

export async function sheet(host) {
  const O = await loadOSMD();
  const osmd = new O.OpenSheetMusicDisplay(host, {
    autoResize: false, backend: 'svg', drawTitle: false, drawSubtitle: false, drawComposer: false, drawLyricist: false, drawCredits: false,
    drawPartNames: false, drawPartAbbreviations: false, followCursor: false, newSystemFromXML: true,
  });
  const r = osmd.EngravingRules;
  r.PageLeftMargin = r.PageRightMargin = 1;
  r.PageTopMargin = 2;
  r.PageBottomMargin = 2;
  r.StretchLastSystemLine = false;
  r.AutoGenerateMultipleRestMeasuresFromRestMeasures = false;
  let boxes = [];      // for each measure: { x, x2, y (top line), sp (a staff space), sys, xs: [each event's x] }
  let took = 0;

  async function draw(tune) {
    const from = performance.now();
    const width = host.clientWidth;
    await osmd.load(parseXML(toXML(tune, { perLine: perLine(width), keepBlank: true })));
    osmd.zoom = width < 560 ? 0.7 : width < 820 ? 0.85 : 1;
    osmd.render();
    const u = 10 * osmd.zoom;
    const list = osmd.GraphicSheet.MeasureList;
    boxes = tune.measures.map((M, m) => {
      const gm = list[m]?.[0];
      if (!gm) return null;
      const p = gm.PositionAndShape, s = starts(M), size = cap(tune, m);
      const x = p.AbsolutePosition.x * u, y = p.AbsolutePosition.y * u, x2 = x + p.Size.width * u;
      const begin = x + (gm.beginInstructionsWidth || 0) * u;
      const at = new Map();
      for (const e of gm.staffEntries) {
        if (!e.graphicalVoiceEntries?.some((v) => v.notes?.length)) continue;
        at.set(Math.round(e.relInMeasureTimestamp.RealValue * 192), e.PositionAndShape.AbsolutePosition.x * u);
      }
      const xs = s.map((t, i) => (M.ev[i].full ? (begin + x2) / 2 : at.get(Math.round(t)) ?? begin + (x2 - begin) * t / size));
      return { x, x2, begin, y, sp: u, xs, sys: Math.round(y) };
    });
    took = performance.now() - from;
  }

  /* The place under a point (in the host's own pixels): { m, i, n (the line or space), on (over a note's own column) }. */
  function hit(x, y, tune) {
    let best = null, far = Infinity;
    boxes.forEach((b, m) => {
      if (!b) return;
      const dy = y < b.y - 6 * b.sp ? b.y - 6 * b.sp - y : y > b.y + 10 * b.sp ? y - b.y - 10 * b.sp : 0;
      const mid = Math.abs(y - b.y - 2 * b.sp) / 1000;
      const dx = x < b.x ? b.x - x : x > b.x2 ? x - b.x2 : 0;
      const d = dy * 3 + dx + mid;
      if (d < far) { far = d; best = m; }
    });
    if (best === null || far > 80) return null;
    const b = boxes[best];
    let i = 0;
    b.xs.forEach((q, k) => { if (Math.abs(q - x) < Math.abs(b.xs[i] - x)) i = k; });
    const n = Math.round(TOP - (y - b.y) / (b.sp / 2));
    return { m: best, i, n, on: Math.abs(b.xs[i] - x) < b.sp * 1.6 || tune.measures[best].ev[i].full };
  }

  /* A place's column on the page. */
  function column({ m, i }) {
    const b = boxes[m];
    if (!b || b.xs[i] === undefined) return null;
    return { x: b.xs[i], y: b.y, sp: b.sp, box: b };
  }
  const yOf = (b, n) => b.y + (TOP - n) * b.sp / 2;

  return { draw, hit, column, yOf, get took() { return took; }, get boxes() { return boxes; } };
}
