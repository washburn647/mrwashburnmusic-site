/* A tune, or some of its measures, as a picture (PNG) for a slide or a message: only the music, and its
   chords' shapes if it shows them, on white, cut close. */
import { loadOSMD } from '/lesson/score.js';
import { drawLines } from './lines.js';
import { excerpt, perLine } from './tune.js';
import { pinned } from './tab.js';
import { laid } from './chords.js';
import { putShapes } from './print.js';
import { h } from './parts.js';

const WIDE = 1020;                         // a line of music as it's printed
const EDGE = 14;                           // the white around it
const SCALE = 3, MOST = 16e6;              // how much sharper than a screen, and the most dots an iPad can make

/** The picture, of measures from..to if it's only those: { blob, width, height }, as wide as it is on
    a page. */
export async function picture(tune, from, to) {
  const O = await loadOSMD(), some = from !== undefined, piece = some ? excerpt(pinned(tune), from, to) : tune;
  const host = h('div', { class: 'ns-print', 'aria-hidden': 'true' });
  host.style.width = `${WIDE}px`;
  document.body.append(host);
  try {
    const osmd = new O.OpenSheetMusicDisplay(host, {
      autoResize: false, backend: 'svg', drawTitle: false, drawSubtitle: false, drawComposer: false, drawLyricist: false, drawCredits: false,
      drawPartNames: false, drawPartAbbreviations: false, followCursor: false, newSystemFromXML: true, drawMeasureNumbers: false, drawMetronomeMarks: !some || !from,
    });
    const r = osmd.EngravingRules;
    r.PageLeftMargin = 2.4;
    r.PageRightMargin = 1;
    r.MinimumDistanceBetweenSystems = 6;
    await drawLines(O, osmd, piece, perLine(piece), { zoom: 1, before: (full) => { r.StretchLastSystemLine = full; } });
    const svg = host.querySelector('svg'), { x: left, y: top } = svg.getBBox(), row = laid(piece, WIDE - 40);
    if (row) putShapes(svg, row, left, top - row.height - 12);
    const box = svg.getBBox(), width = Math.ceil(box.width + 2 * EDGE), height = Math.ceil(box.height + 2 * EDGE);
    const [x, y] = [box.x - EDGE, box.y - EDGE], scale = Math.min(SCALE, Math.sqrt(MOST / (width * height)));
    for (const [k, v] of Object.entries({ xmlns: 'http://www.w3.org/2000/svg', viewBox: `${x} ${y} ${width} ${height}`, width, height })) svg.setAttribute(k, v);
    // A picture has none of the site's letters, so the names in them (lines.js) are written on after.
    const names = [...svg.querySelectorAll('.ns-name')].map((el) => { el.remove(); return [el.textContent, Number(el.getAttribute('x')) - x, Number(el.getAttribute('y')) - y, el.style]; });
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
    await img.decode();
    const canvas = h('canvas', { width: Math.round(width * scale), height: Math.round(height * scale) }), c = canvas.getContext('2d');
    c.fillStyle = '#fff';
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.drawImage(img, 0, 0, canvas.width, canvas.height);
    c.scale(canvas.width / width, canvas.height / height);
    c.textAlign = 'center';
    for (const [text, at, down, { font, fill }] of names) {
      await document.fonts.load(font, text);
      c.font = font;
      c.fillStyle = fill;
      c.fillText(text, at, down);
    }
    const blob = await new Promise((done, no) => { canvas.toBlob((b) => (b ? done(b) : no(new Error('No picture'))), 'image/png'); });
    return { blob, width, height };
  } finally { host.remove(); }
}
