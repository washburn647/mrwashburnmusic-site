/* The jam's stick figures: the Music Library's (library/figures.js), in ink, playing the Old
   Time Corner's five instruments. The fiddle, guitar and banjo are the library's own; the bass
   here is plucked, not bowed, and the dulcimer lies across a lap, strummed with a quill at one
   end while the noter slides along the other.

   They move to the tune's own beats (timing.js), not the sound: notes() makes each player's
   notes from where the beat is, so a bow stroke or a strum lands on the beat at any speed. */

import { figure, FIGURES } from '../library/figures.js';
import { clamp, mix, ease, dice, line, shape, mixp, sway, INK } from '../library/parts.js';

const LAP = 150;
const tap = (m) => Math.max(0, Math.sin(2 * Math.PI * m.beat)) * m.on;
const along = ([x, y], turn, u, off = 0) => { const a = (turn * Math.PI) / 180; return [x + u * Math.cos(a) - off * Math.sin(a), y + u * Math.sin(a) + off * Math.cos(a)]; };

/* A pluck: across the string from where it starts, quickly, as the note comes. */
const pluck = (m) => (1 - 2 * ease(Math.min(1, m.since / 0.12))) * m.on;

const BASS = (() => {
  const bridge = [130, 150], turn = 3;
  return {
    ...FIGURES.bass, l: '',
    move: (m) => {
      const at = along(bridge, turn, 0, -26);
      return {
        l: mixp([at[0] + 6 * pluck(m), at[1] + 2 * Math.abs(pluck(m))], [80, 150], 1 - m.on),
        r: along(bridge, turn, 0, -mix(64, 92, dice(Math.floor(m.n / 2), 5) * m.on)),
        lean: 6 + sway(m, 2), nod: 4 + sway(m, 4, 0.2), foot: tap(m),
      };
    },
  };
})();

/* The dulcimer from above, its pegs at our right, across the player's lap. */
const DULCIMER_ART = (() => {
  const body = 'M44 151 C44 143 49 140 58 140 C69 140 75 145 84 145 C93 145 97 142 105 142 C116 142 124 146 124 151 C124 156 116 160 105 160 C97 160 93 157 84 157 C75 157 69 162 58 162 C49 162 44 159 44 151 Z';
  return shape('M124 148 H150 Q160 147 160 151 Q160 155 150 154 H124 Z', '#a8682e', 2, '#5e3416')
    + [134, 142, 150].map((x) => `<circle cx="${x}" cy="144.6" r="2" fill="${INK}"/><circle cx="${x}" cy="157.4" r="2" fill="${INK}"/>`).join('')
    + shape(body, '#dca35e', 2.6, '#6e3e16')
    + [[58, 146], [58, 156], [104, 147], [104, 155]].map(([x, y]) => `<path transform="translate(${x} ${y}) scale(.3)" d="M0 6 C-12 -3 -7 -12 0 -6 C7 -12 12 -3 0 6 Z" fill="#3a2214"/>`).join('')
    + shape('M48 148.4 H150 V153.6 H48 Z', '#8a5426', 1, '#5e3416')
    + line([74, 82, 89, 95, 101, 106, 111, 115, 119].map((x) => `M${x} 148.4 V153.6`).join(' '), 1, '#e8dcc0')
    + line('M48 150 H158 M48 151 H158 M48 152 H158', 0.5, '#fffaf0');
})();
const DULCIMER = {
  sit: true, ext: [36, 168], top: 40, way: { l: [-0.4, 1], r: [0.4, 1] },
  ground: DULCIMER_ART,
  l: line('M0 0 L-3 -12', 2.4, '#f7f1e1') + line('M0 0 L-3 -12', 0.8, '#b7ab90'),
  r: shape('M-2 -7 H2 V3 H-2 Z', '#7a4a1e', 1, INK),
  move: (m) => {
    // The quill strums down and up, a stroke a note; the noter goes where the tune goes.
    const stroke = (m.n % 2 ? 1 : -1) * (ease(Math.min(1, m.since / 0.13)) - 0.5) * 12;
    const quill = [62 + 2 * dice(m.n, 1), LAP - 6 + stroke * m.on];
    const noter = [mix(108, 146, dice(Math.floor(m.n / 4), 9)), LAP - 3];
    return {
      l: mixp(quill, [70, LAP - 2], 1 - m.on), r: mixp(noter, [128, LAP - 2], 1 - m.on),
      lean: 3 + sway(m, 2.5), nod: 9 + sway(m, 4, 0.3), foot: tap(m),
    };
  },
};

const DEFS = { fiddle: FIGURES.fiddle, guitar: FIGURES.guitar, banjo: FIGURES.banjo, bass: BASS, dulcimer: DULCIMER };
const WEAR = { fiddle: 'porch', guitar: 'plain', banjo: 'porch', bass: 'plain', dulcimer: 'plain' };
/* Notes a beat: the fiddle's bow, the guitar's boom-chuck and strum, the banjo's frailing and the
   dulcimer's quill go twice a beat; the bass once. */
const SUB = { fiddle: 2, guitar: 2, banjo: 2, bass: 1, dulcimer: 2 };

/* A stick figure playing inst: { el, pose(m, dt) } (library/figures.js figure()). */
export const player = (inst, i) => figure({ part: inst, def: DEFS[inst], i }, WEAR[inst]);

/* The moment a player is in, as figure() takes it. beat: beats from the first downbeat, with a
   fraction; secs: a beat's seconds as heard; on: 0 resting to 1 playing; loud: 0 to 1. */
export function moment(inst, { beat, secs, on, loud }) {
  const sub = SUB[inst];
  const b = Math.max(0, beat);
  const at = b * sub;
  const n = Math.floor(at);
  const p = at - n;
  const len = Math.max(0.05, secs / sub);
  return {
    on, loud, beat: b, n, p, len, since: p * len, next: (1 - p) * len, low: n % (sub * 2) === 0,
    hit: clamp(1 - (p * len) / 0.22) * on,
  };
}

export { DEFS };
