/* The jam's stick figures: the Music Library's (library/figures.js), in ink, playing the Old
   Time Corner's five instruments. The fiddle, guitar and banjo are the library's own; the bass
   here is plucked, not bowed, and the hammered dulcimer stands on its stand, struck with a
   hammer in each hand in turn.

   They move to the tune's own beats (timing.js), not the sound: notes() makes each player's
   notes from where the beat is, so a bow stroke or a strum lands on the beat at any speed. */

import { figure, FIGURES } from '../library/figures.js';
import { clamp, mix, ease, dice, line, shape, mixp, sway, strike, bar, INK, SILVER_D } from '../library/parts.js';

const FLOOR = 204;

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

/* The hammered dulcimer on its stand, from the front: its long side nearest the player, the
   strings across, two bridges. The player stands behind it, a hammer in each hand. */
const DULCIMER_ART = (() => {
  const strings = [];
  for (let y = 128; y <= 147; y += 2.4) { const t = (y - 125) / 24; strings.push(`M${(66 - 16 * t + 2).toFixed(1)} ${y.toFixed(1)} H${(134 + 16 * t - 2).toFixed(1)}`); }
  return line(`M58 150 L52 ${FLOOR} M142 150 L148 ${FLOOR} M55 182 H145`, 2.8, SILVER_D)
    + shape('M60 122 H140 L158 152 H42 Z', '#8a4f24', 2.4, '#4e2a10')
    + shape('M65 125 H135 L151 149 H49 Z', '#e2b574', 0, '#e2b574')
    + '<circle cx="82" cy="136" r="4" fill="#5e3416"/><circle cx="118" cy="141" r="3.4" fill="#5e3416"/>'
    + line(strings.join(' '), 0.6, '#fffaf0')
    + line('M78 125 L72 149 M116 125 L121 149', 1.8, '#5e3416');
})();
const HAMMER = line('M-4 0 H24', 2.6, INK) + line('M-4 0 H24', 1.2, '#e9c68f') + `<rect x="22" y="-2.6" width="6" height="5.2" rx="2" fill="#fffdf6" stroke="${INK}" stroke-width="1.2"/>`;
/* A note a hammer: the left on one, the right on the next, each over the strings it strikes. */
const DULCIMER = {
  ext: [40, 160], top: 20, l: HAMMER, r: HAMMER,
  ground: DULCIMER_ART,
  move: (m) => {
    const x = [mix(64, 98, bar(m, 0)), mix(102, 136, bar(m, 1))];
    return {
      l: strike(m, m.n % 2, [x[0] - 6, 112, 70], [x[0] - 4, 100, 25]),
      r: strike(m, !(m.n % 2), [x[1] + 6, 112, 110], [x[1] + 4, 100, 155]),
      lean: sway(m, 1.5), nod: 7 + sway(m, 4), foot: tap(m),
    };
  },
};

const DEFS = { fiddle: FIGURES.fiddle, guitar: FIGURES.guitar, banjo: FIGURES.banjo, bass: BASS, dulcimer: DULCIMER };
const WEAR = { fiddle: 'porch', guitar: 'plain', banjo: 'porch', bass: 'plain', dulcimer: 'plain' };
/* Notes a beat: the fiddle's bow, the guitar's boom-chuck and strum, the banjo's frailing and the
   dulcimer's hammers go twice a beat; the bass once. */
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
