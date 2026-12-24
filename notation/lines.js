/* A tune in lines of music: so many measures to a line, and where that's too many to fit, that line
   in two (and in four). So most lines are as long, and one full of notes or words isn't left with
   a measure over. */
import { parseXML } from '/lesson/score.js';
import { toXML } from './xml.js';
import { lastUsed, count, evOf } from './tune.js';
import { staves } from './staves.js';

/* The line each measure would be on, all of them as long, and which it is on that line; a pickup,
   or the second half of a measure split in two, goes with the measure it's next to. */
function groups(tune, measures, per) {
  let n = 0;
  return measures.map((M, m) => {
    if (!(m === 0 && tune.pickup) && !M.cont) n++;
    const k = Math.max(0, n - 1);
    return { line: Math.floor(k / per), nth: k % per, part: !n || !!M.cont };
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

/** Draws a tune with OpenSheetMusicDisplay, per measures to a line at most. tight: a Map this keeps
    from one drawing to the next, of the lines it had to cut. before(full): just before it's drawn,
    whether the last line is as long as it can be. */
export async function drawLines(osmd, tune, per, { zoom, tight = new Map(), keepBlank = false, before = () => {} }) {
  const measures = keepBlank ? tune.measures : tune.measures.slice(0, lastUsed(tune) + 1);
  const list = groups(tune, measures, per), weights = weigh(tune, measures, list);
  const size = (line) => Math.max(1, Math.ceil(per / 2 ** (tight.get(line)?.cuts || 0)));
  // The staves are named once there's more than one.
  osmd.EngravingRules.RenderPartNames = staves(tune).length > 1;
  for (const [line, was] of tight) if (!(weights[line] >= was.weight)) tight.delete(line);
  for (;;) {
    const lines = new Set([...list.keys()].filter((m) => m && !list[m].part && list[m].nth % size(list[m].line) === 0 && !(m === 1 && list[0].part)));
    before((list.at(-1).nth + 1) % size(list.at(-1).line) === 0);
    await osmd.load(parseXML(toXML(tune, { lines, keepBlank })));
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
    if (!over) return;
  }
}
