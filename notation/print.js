/* Prints a tune: clean pages with only the music on them, and a QR code that opens it if that's asked
   for. The print window can save them as a PDF. */
import { loadOSMD } from '/lesson/score.js';
import { drawLines } from './lines.js';
import { h } from './parts.js';

const WIDE = 816;                          // a Letter page's width, at 96 to the inch
const PER_LINE = 4;                        // measures on a line, when that many fit
const SIZES = [0.8, 0.72, 0.65];           // the music's size: a staff 8.5 mm tall, 7.6 or 6.9
const EDGE = 52;                           // the margin, as WIDE
const TITLE = 4, GAP = 2;                  // how tall a title is, and how far under the code the music starts, in staff spaces
const MM = WIDE / 215.9;

/* Draws the tune's pages in host; the number of them. code: a QR code for the first one, at its top
   left: 22 mm of paper, or as many more as keep its squares big enough for a phone. */
async function fill(O, host, tune, size, code) {
  host.replaceChildren();
  const squares = code?.viewBox.baseVal.width, wide = code ? Math.max(22, squares * 0.35) * MM : 0, unit = 10 * size;
  const osmd = new O.OpenSheetMusicDisplay(host, {
    autoResize: false, backend: 'svg', drawTitle: !!(tune.title || code), drawComposer: !!tune.composer, drawSubtitle: false, drawLyricist: false, drawCredits: false,
    drawPartNames: false, drawPartAbbreviations: false, followCursor: false, newSystemFromXML: true, drawMeasureNumbersOnlyAtSystemStart: true,
  });
  // A little shorter than the paper, so a page never runs over onto another.
  osmd.setCustomPageFormat(215.9, 275);
  const r = osmd.EngravingRules;
  r.PageLeftMargin = r.PageRightMargin = r.PageTopMargin = r.PageBottomMargin = r.TitleTopDistance = EDGE / unit;
  r.TitleBottomDistance = tune.composer ? -2 : 0;
  // The music starts under the code.
  if (code) r.TitleBottomDistance = Math.max(r.TitleBottomDistance, (wide - EDGE) / unit - TITLE + GAP);
  r.MinimumDistanceBetweenSystems = 6;
  r.MinSkyBottomDistBetweenSystems = 3.5;
  // One without a title keeps the code's place at the top: the drawer would write a title of its own.
  const shown = tune.title || !code ? tune : { ...tune, title: '\u00a0' };
  // The last line is as wide as the rest when it's as long.
  const draw = () => drawLines(O, osmd, shown, PER_LINE, { zoom: size, before: (full) => { r.StretchLastSystemLine = full; } });
  await draw();
  // A long title is as big as fits, beside the code if there is one.
  const room = (WIDE - 2 * (EDGE + wide)) / unit, long = osmd.GraphicSheet.Title?.PositionAndShape.Size.width || 0;
  if (long > room) {
    r.SheetTitleHeight = TITLE * room / long;
    r.TitleBottomDistance += TITLE - r.SheetTitleHeight;
    await draw();
  }
  if (code) {
    for (const [k, v] of Object.entries({ x: EDGE / size, y: EDGE / size, width: wide / size, height: wide / size })) code.setAttribute(k, v);
    host.querySelector('svg').append(code);
  }
  return host.children.length;
}

/** Makes the pages, as big as keeps them to the fewest, and opens the print window. code: a QR code
    to put on the first (share.js). */
export async function printTune(tune, code = null) {
  const O = await loadOSMD();
  document.querySelector('.ns-print')?.remove();
  const host = h('div', { class: 'ns-print', 'aria-hidden': 'true' });
  host.style.width = `${WIDE}px`;
  document.body.append(host);
  const most = await fill(O, host, tune, SIZES[0], code);
  if (most > 1) {
    let best = SIZES[0], fewest = most;
    for (const size of SIZES.slice(1)) { const k = await fill(O, host, tune, size, code); if (k < fewest) { best = size; fewest = k; } if (k === 1) break; }
    if (host.children.length !== fewest || best !== SIZES.at(-1)) await fill(O, host, tune, best, code);
  }
  // A PDF is named after the page.
  const was = document.title;
  document.title = tune.title || 'Tune';
  addEventListener('afterprint', () => { document.title = was; }, { once: true });
  print();
}
