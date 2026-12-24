/* An inductee's music: a few bars of a tune, from a MusicXML file (.musicxml, .xml or .mxl).
   snippet() makes one in the studio: the file's first part, its first bars (MAX_BARS), without
   titles, credits, layout or anything else the page doesn't draw (slimXML, lesson/score.js).
   draw() puts one on the Hall of Fame, with OpenSheetMusicDisplay (lesson/vendor, BSD licence),
   loaded only then, in the page's ink. */
import { loadOSMD, parseXML, slimXML, pieceInfo } from '../lesson/score.js';
import { MAX_BARS, MAX_XML } from './clean.js';

const DROP = 'credit, identification, work, movement-number, movement-title, defaults, print, score-instrument, midi-instrument, midi-device, part-group';
const measures = (part) => [...part.querySelectorAll(':scope > measure')];

/** How many bars a tune's xml holds. */
export const barsIn = (xml) => (String(xml).match(/<measure[\s>]/g) || []).length;

/** { title, xml, bars } from a MusicXML file's text (name: the file's, for a title if it has
    none). Throws, in words for Kyle, when it isn't a score or is too long. */
export function snippet(text, name = '') {
  let doc;
  try { doc = parseXML(text); } catch { throw new Error(`${name || 'That file'} is not a MusicXML score`); }
  const title = pieceInfo(text).title || name.replace(/\.(musicxml|xml|mxl)$/i, '');
  const [part, ...others] = doc.querySelectorAll('part');
  if (!part || !measures(part).length) throw new Error(`No music in ${name || 'that file'}`);
  for (const p of others) {
    doc.querySelector(`part-list > score-part[id="${CSS.escape(p.id)}"]`)?.remove();
    p.remove();
  }
  measures(part).slice(MAX_BARS).forEach((m) => m.remove());
  doc.querySelectorAll(DROP).forEach((n) => n.remove());
  const xml = slimXML(new XMLSerializer().serializeToString(doc)).replace(/^<\?xml[^>]*>\s*/, '');
  if (xml.length > MAX_XML) throw new Error(`${title || 'That music'} is too long: a few bars, please`);
  return { title, xml, bars: Math.min(4, barsIn(xml)) };
}

const INK = '#26302A';

/** Draws a tune into box. Resolves to a redraw function for when the box's width changes. */
export async function draw(box, tune) {
  const O = await loadOSMD();
  const doc = parseXML(tune.xml);
  const part = doc.querySelector('part');
  if (tune.bars && part) measures(part).slice(tune.bars).forEach((m) => m.remove());
  const osmd = new O.OpenSheetMusicDisplay(box, {
    autoResize: false, backend: 'svg', drawingParameters: 'compact',
    drawTitle: false, drawSubtitle: false, drawComposer: false, drawLyricist: false, drawCredits: false,
    drawPartNames: false, drawPartAbbreviations: false, drawMeasureNumbers: false, drawMetronomeMarks: false,
    stretchLastSystemLine: true, followCursor: false,
    defaultColorMusic: INK, defaultColorLabel: INK, defaultColorTitle: INK,
  });
  const r = osmd.EngravingRules;
  r.PageLeftMargin = r.PageRightMargin = 1;
  r.PageTopMargin = 1;
  r.PageBottomMargin = 1;
  await osmd.load(doc);
  const bars = part ? measures(part).length : 0;
  // Laid out as it comes, then again with the bars shared evenly between the lines (a last line
  // with fewer bars keeps its own width).
  const redraw = () => {
    osmd.zoom = box.clientWidth < 480 ? 0.62 : 1;
    r.RenderXMeasuresPerLineAkaSystem = 0;
    r.StretchLastSystemLine = true;
    osmd.render();
    const lines = osmd.GraphicSheet?.MusicPages?.[0]?.MusicSystems?.length || 1;
    if (lines < 2 || !bars) return;
    const per = Math.ceil(bars / lines);
    r.RenderXMeasuresPerLineAkaSystem = per;
    r.StretchLastSystemLine = bars % per === 0;
    osmd.render();
  };
  redraw();
  return redraw;
}
