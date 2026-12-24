/* Prints a tune: clean pages with only the music on them. The print window can save them as a PDF. */
import { loadOSMD, parseXML } from '/lesson/score.js';
import { toXML } from './xml.js';
import { h } from './parts.js';

const WIDE = 816;                          // a Letter page's width, at 96 to the inch
const LINES = [4, 3, 2, 1];                // measures on a line, when that many fit
const SIZES = [0.8, 0.72, 0.65];           // the music's size: a staff 8.5 mm tall, 7.6 or 6.9
const EDGE = 52;                           // the margin, as WIDE

/* Draws the tune's pages in host. False when a line didn't hold its measures. */
async function lay(O, host, tune, size, perLine) {
  host.replaceChildren();
  const osmd = new O.OpenSheetMusicDisplay(host, {
    autoResize: false, backend: 'svg', drawTitle: !!tune.title, drawComposer: !!tune.composer, drawSubtitle: false, drawLyricist: false, drawCredits: false,
    drawPartNames: false, drawPartAbbreviations: false, followCursor: false, newSystemFromXML: true, drawMeasureNumbersOnlyAtSystemStart: true,
  });
  // A little shorter than the paper, so a page never runs over onto another.
  osmd.setCustomPageFormat(215.9, 275);
  const lines = toXML(tune, { perLine }).split('<print new-system="yes"/>');
  const r = osmd.EngravingRules;
  r.PageLeftMargin = r.PageRightMargin = r.PageTopMargin = r.PageBottomMargin = r.TitleTopDistance = EDGE / 10 / size;
  r.TitleBottomDistance = tune.composer ? -2 : 0;
  r.MinimumDistanceBetweenSystems = 6;
  r.MinSkyBottomDistBetweenSystems = 3.5;
  // The last line is as wide as the rest when it's as long.
  r.StretchLastSystemLine = lines.at(-1).split('<measure number="').length > perLine;
  await osmd.load(parseXML(lines.join('<print new-system="yes"/>')));
  osmd.zoom = size;
  osmd.render();
  return osmd.GraphicSheet.MusicPages.flatMap((p) => p.MusicSystems).length <= lines.length;
}
/* As many measures on a line as fit; the number of pages. */
async function fill(O, host, tune, size) {
  for (const perLine of LINES) if (await lay(O, host, tune, size, perLine)) break;
  return host.children.length;
}

/** Makes the pages, as big as keeps them to the fewest, and opens the print window. */
export async function printTune(tune) {
  const O = await loadOSMD();
  document.querySelector('.ns-print')?.remove();
  const host = h('div', { class: 'ns-print', 'aria-hidden': 'true' });
  host.style.width = `${WIDE}px`;
  document.body.append(host);
  const most = await fill(O, host, tune, SIZES[0]);
  if (most > 1) {
    let best = SIZES[0], fewest = most;
    for (const size of SIZES.slice(1)) { const k = await fill(O, host, tune, size); if (k < fewest) { best = size; fewest = k; } if (k === 1) break; }
    if (host.children.length !== fewest || best !== SIZES.at(-1)) await fill(O, host, tune, best);
  }
  // A PDF is named after the page.
  const was = document.title;
  document.title = tune.title || 'Tune';
  addEventListener('afterprint', () => { document.title = was; }, { once: true });
  print();
}
