/* The homepage's instrument pictures (home/instruments/*.svg): the Instrument Museum's drawings
   (museum/art.js), cropped to the instrument. Run again after changing those drawings:
     node tools/make_home_instruments.mjs */
import fs from 'node:fs';
import { art, BOX } from '../museum/art.js';

const IDS = ['marimba', 'piano', 'guitar', 'trumpet'];
// A long thin one tips up, to fill more of its round button.
const TILT = { trumpet: [-32, 96] };
const dir = new URL('../home/instruments/', import.meta.url);
fs.mkdirSync(dir, { recursive: true });
for (const id of IDS) {
  const [l, t, r, b] = BOX[id];
  const [deg, size] = TILT[id] || [0, 0];
  const cx = (l + r) / 2;
  const cy = (t + b) / 2;
  const s = size || Math.max(r - l, b - t) + 4;
  let svg = art(id)
    .replace(/ role="img" aria-label="[^"]*"/, '')
    .replace('viewBox="0 0 120 120"', `xmlns="http://www.w3.org/2000/svg" viewBox="${cx - s / 2} ${cy - s / 2} ${s} ${s}"`);
  if (deg) svg = svg.replace('</defs>', `</defs><g transform="rotate(${deg} ${cx} ${cy})">`).replace(/<\/svg>$/, '</g></svg>');
  fs.writeFileSync(new URL(`${id}.svg`, dir), `${svg}\n`);
}
