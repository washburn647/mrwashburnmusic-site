/* The Music Library's musicians for grown-ups: stick figures in ink, in a musician's own posture,
   with instruments to scale. The same lineups, notes and motion as the animals (players.js), so
   stage.js can put out either.

   Drawn on a 200 x 220 frame, their feet on the bar at y 204; a person is about 170 units tall.
   A part says how they sit or stand (sit; face: front, or the side they turn to), what they play
   (held: moves with them, drawn from the bottom of the neck, 0,0; ground: stands on the floor, drawn
   on the frame; behind: the same, behind them), what each hand holds (l, r: ours, as in players.js) and
   move(m) (m is players.js's, and pulse: how much the body
   goes with the beat; way, bend, elbow, arm: see joint()): l, r (hands: x, y and the turn of what's held, from the neck, or on
   the frame when a part has ground), turn and pivot (the held instrument, which the hands go with),
   lean, nod, foot (a tapping foot, 0 to 1) and bits. */

import {
  f, clamp, mix, ease, dice, line, shape, tube, GOLD, GOLD_D, SILVER, SILVER_D, FIDDLE, CELLO, BOW,
  bowed, mixp, sway, finger, valve, slide, lilt, TRUMPET, pipe, drum, STICK, MALLET, strike, bar, BARS, shiver, CYMBAL, NECK, PEGS,
} from './parts.js';
import { PARTS } from './players.js';

const INK = '#22342a';
const PAPER = '#F6F1E4';
const FLOOR = 204;
const SEAT = 152;
const HEAD = 12.5;
const at = (x, y, turn, size, art) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})">${art}</g>`;
const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const CHAIR = (x, way) => line(`M${x - 15} ${SEAT + 7} H${x + 15} M${x - 12} ${SEAT + 7} L${x - 15} ${FLOOR} M${x + 12} ${SEAT + 7} L${x + 15} ${FLOOR}${way ? ` M${x - way * 14} ${SEAT + 7} L${x - way * 18} ${SEAT - 34}` : ''}`, 2.6, '#9a7a4c');
const BENCH = (x) => line(`M${x - 17} ${SEAT + 7} H${x + 17} M${x - 13} ${SEAT + 7} V${FLOOR} M${x + 13} ${SEAT + 7} V${FLOOR}`, 3.4, '#3a2a20');

/* ---------- the parts ---------- */

/* Held at an angle from the mouth: a point u along it. */
const along = ([x, y], turn, u, off = 0) => { const a = (turn * Math.PI) / 180; return [x + u * Math.cos(a) - off * Math.sin(a), y + u * Math.sin(a) + off * Math.cos(a)]; };
const MOUTH = [12, -18];           // turned to our right
const FRONT = [0, -17];            // facing us
const tap = (m) => Math.max(0, Math.sin(2 * Math.PI * m.beat)) * m.on;

function violin(size, wood, dark) {
  const from = [4, -8], turn = -9;
  const bow = bowed({ at: along(from, turn, 28 * size), turn: -60, from: 13, to: 50 });
  return {
    sit: true, ext: [52, 182], top: 40,
    held: at(...from, turn, size, FIDDLE(wood, dark)), l: `<g transform="scale(.84)">${BOW(78)}</g>`,
    move: (m) => ({
      l: mixp(bow(m), [-22, 52, -72], 1 - m.on), r: along(from, turn, (61 - 9 * dice(m.n, 3) * m.on) * size, 3),
      lean: 2 + sway(m, 3), nod: 9 + sway(m, 3), foot: tap(m),
    }),
  };
}
/* A wind instrument held out from the mouth: up as it plays, down at rest. */
const blown = ({ pivot = MOUTH, rest, lift, l, r, bits, most = 3 }) => (m) => ({
  turn: mix(rest, lift * m.loud + sway(m, 2, 0.3), m.on) + Math.sign(lift) * 7 * lilt(m), pivot,
  l: l(m), r: r(m), lean: sway(m, most), nod: mix(5, -2 * m.loud, m.on), foot: tap(m), bits: bits?.(m),
});
const reed = (art, turn) => ({
  sit: true, face: 'right', ext: [72, 172], top: 60,
  held: at(...MOUTH, turn, 1, art),
  move: blown({ rest: 16, lift: -10, l: (m) => along(MOUTH, turn + 90, 24 - finger(m, 1), 0), r: (m) => along(MOUTH, turn + 90, 43 + finger(m, 2), 0) }),
});
const brass = (L, size) => ({
  sit: true, face: 'right', ext: [72, 114 + L * size + 6], top: 58,
  held: at(...MOUTH, 0, size, TRUMPET(L)),
  move: blown({ rest: 38, lift: -12, l: () => [12 + 26 * size, -9], r: (m) => [12 + 41 * size, -21 - finger(m, 1) * 0.6],
    bits: (m) => Object.fromEntries([0, 1, 2].map((i) => [`v${i}`, { t: `translate(0 ${5 * valve(m, i)})` }])) }),
});
/* A grand from the side: the player at the keys on our left, the lid open to us. */
function grand({ body, edge, inside, tail = 268, low = 120 }) {
  return {
    sit: true, face: 'right', x: 74, bench: true, ext: [44, tail + 6], top: 44, reach: true,
    behind: shape(`M150 ${low} L${tail - 6} ${low} L${tail - 30} 46 Q${tail - 74} 50 164 66 Z`, body, 2.8, edge) + shape(`M160 ${low} L${tail - 18} ${low} L${tail - 38} 56 Q${tail - 78} 58 172 72 Z`, inside, 0)
      + line(`M${tail - 40} ${low} L${tail - 58} 60`, 2.4, GOLD),
    ground: shape(`M112 ${low + 6} H146 L150 ${low - 2} H${tail - 10} Q${tail} ${low} ${tail - 1} ${low + 9} Q${tail - 4} ${low + 21} ${tail - 20} ${low + 22} H112 Z`, body, 2.8, edge)
      + `<path d="M113 ${low + 4} H145" stroke="#fffdf6" stroke-width="4"/><path d="M113 ${low + 2} H141" stroke="${INK}" stroke-width="1.6" stroke-dasharray="2.4 2.4"/><path d="M154 ${low + 3} H${tail - 10}" stroke="${GOLD}" stroke-width="2"/>`
      + line(`M126 ${low + 23} V${FLOOR} M${tail - 28} ${low + 23} V${FLOOR}`, 7, edge) + line(`M178 ${low + 23} V${FLOOR - 7} M166 ${FLOOR - 5} H178`, 3.4, edge)
      + line(`M158 ${low - 2} L166 ${low - 32}`, 2.6, edge) + shape(`M154 ${low - 8} L162 ${low - 38} L168 ${low - 38} L160 ${low - 8} Z`, '#fffdf6', 1.4, INK),
    move: (m) => {
      // The right hand comes down on every note, the left on every other one.
      const up = Math.sin(Math.PI * clamp(m.p)) * Math.min(15, 6 + m.len * 16) * m.on;
      const x = (k) => 129 + (dice(Math.floor(m.n / 2), k) - 0.5) * 14 * m.on;
      return { l: [x(1), low - 1 - (m.n % 2 ? 0 : up)], r: [x(2) + 3, low - 1 - up], lean: 5 + sway(m, 3.5, 0.2), nod: 9 + sway(m, 4), foot: 0 };
    },
  };
}
const plucked = (art) => ({
  sit: true, way: { r: [0.1, 1] }, arm: { r: 24 }, ext: [44, 172], top: 60, held: at(-71, -76, 0, 0.74, art),
  move: (m) => ({
    l: [-8 + 3 * dice(m.n), 59 + (m.n % 2 ? 1 : -1) * (ease(Math.min(1, m.since / 0.14)) - 0.5) * 20 * m.on],
    r: mixp([38, 30], [46, 26], dice(Math.floor(m.n / 3), 4)), lean: sway(m, 3), nod: 6 + sway(m, 4, 0.3), foot: tap(m),
  }),
});
const stand = (x, y) => line(`M${x} ${y} V${FLOOR - 16} M${x - 14} ${FLOOR} L${x} ${FLOOR - 16} L${x + 14} ${FLOOR}`, 2.8, SILVER_D);
const small = (art) => `<g transform="scale(.86)">${art}</g>`;

export const FIGURES = {
  violin: violin(0.76, '#c4682c', '#5e2a10'),
  fiddle: violin(0.76, '#b8803e', '#5a3414'),
  viola: violin(0.88, '#8f4420', '#481c0a'),
  cello: (() => {
    const bridge = [107, 160], turn = 10;
    const bow = bowed({ at: along(bridge, turn, 0, -11), turn: 9, from: 15, to: 56 });
    return {
      sit: true, wide: true, elbow: { r: [23, 13] }, ext: [34, 160], top: 56,
      ground: line(`M${bridge[0] - 5} ${bridge[1] + 30} L${bridge[0] - 7.6} ${FLOOR}`, 2.4, SILVER_D) + at(...bridge, turn, 0.98, CELLO('#a9551f', '#54230c')), l: BOW(74),
      move: (m) => ({ l: mixp(bow(m), [62, 158, -104], 1 - m.on), r: along(bridge, turn, 0, -mix(42, 62, dice(m.n, 5) * m.on)), lean: sway(m, 2.5), nod: -4 + sway(m, 5, 0.2) }),
    };
  })(),
  bass: (() => {
    const bridge = [130, 150], turn = 3;
    const bow = bowed({ at: along(bridge, turn, 0, -20), turn: 6, from: 18, to: 52 });
    return {
      x: 92, ext: [44, 170], top: 14,
      ground: line(`M127 194 L126 ${FLOOR}`, 3, SILVER_D) + at(...bridge, turn, 1.36, CELLO('#7c3f1c', '#3c1a08', 1)), l: BOW(70),
      move: (m) => ({ l: mixp(bow(m), [62, 126, -100], 1 - m.on), r: along(bridge, turn, 0, -mix(64, 98, dice(m.n, 5) * m.on)), lean: 6 + sway(m, 2), nod: 4 + sway(m, 4, 0.2) }),
    };
  })(),
  harp: {
    sit: true, face: 'left', x: 122, ext: [20, 158], top: 28, far: 'r', reach: true,
    ground: line('M34 198 V44', 9, GOLD_D) + line('M34 198 V44', 6, GOLD) + many(12, (i) => `<path d="M${40 + i * 4.8} ${f([42, 45, 49, 54, 59, 65, 70, 75, 79, 82, 85, 87][i])} V${f(i < 5 ? 194 : 194 - (i - 5) * 16.4)}" stroke="${i % 7 === 2 ? '#c4303f' : '#8d8577'}" stroke-width="1.1"/>`)
      + shape('M60 198 L94 90 L104 95 L78 200 Z', '#c98a34', 2.2, GOLD_D) + line('M34 44 Q42 32 54 46 Q72 72 99 88', 8.6, GOLD_D) + line('M34 44 Q42 32 54 46 Q72 72 99 88', 5.6, GOLD) + shape(`M24 196 H84 V${FLOOR} H24 Z`, GOLD, 2.2, GOLD_D),
    move: (m) => {
      const pluck = (k) => (m.n % 2 === k ? Math.sin(Math.PI * m.p) * 11 * m.on : 0);
      const spot = (k, a, b) => mix(a, b, dice(Math.floor(m.n / 2), k));
      return { l: [spot(1, 62, 74) + pluck(1), spot(3, 118, 134)], r: [spot(2, 60, 78) + pluck(0), spot(4, 98, 112)], lean: -3 + sway(m, 2), nod: -4 + sway(m, 4) };
    },
  },
  banjo: plucked(NECK(96, 176, 168, 134) + PEGS(168, 134) + `<circle cx="84" cy="184" r="27" fill="${GOLD}" stroke="${INK}" stroke-width="2.6"/><circle cx="84" cy="184" r="22" fill="#fbf6e8" stroke="${GOLD_D}" stroke-width="1.8"/>` + line('M70 196 L150 145 M68 193 L148 142', 1.2, '#8d8577') + line('M71 188 L79 200', 3.4, '#8a4f2a')),
  guitar: plucked(NECK(96, 178, 170, 136) + PEGS(170, 136) + shape('M56 214 C36 202 42 170 62 170 C74 170 76 162 88 157 C108 149 122 172 108 188 C101 197 106 204 97 215 C85 230 68 224 56 214 Z', '#d9964a', 3, '#6b3a1e') + '<circle cx="87" cy="185" r="9" fill="#3a1f12"/>' + line('M66 200 L152 147 M64 197 L150 144', 1.2, '#efe9dc')),

  flute: {
    bend: { r: -1 }, sit: true, ext: [28, 142], top: 58,
    held: `<g transform="translate(8 -17)">${tube('M0 0 H-72', 3.4, SILVER, SILVER_D)}${[28, 34, 40, 48, 54, 60].map((x) => `<circle cx="-${x}" cy="-1.6" r="2.2" fill="#f7fafb" stroke="${SILVER_D}" stroke-width="1"/>`).join('')}<ellipse cx="-8" cy="-.5" rx="5" ry="3" fill="#c5ced4" stroke="${SILVER_D}" stroke-width="1"/></g>`,
    move: blown({ pivot: FRONT, rest: -26, lift: 5, l: (m) => [-46, -13 - finger(m, 1) * 0.6], r: (m) => [-24, -13 - finger(m, 2) * 0.6] }),
  },
  oboe: reed(pipe('#4a2a1c', '#1e0f08', 7, '#e9c68f', 64), -36),
  clarinet: reed(pipe('#2c2b33', '#0e0d12', 11, '#1a1a20', 70), -36),
  bassoon: {
    sit: true, face: 'right', ext: [66, 156], top: 34,
    held: line('M4 70 L38 -58', 11, '#3a1408') + line('M4 70 L38 -58', 8, '#8c3a1e') + line('M36 -50 L38 -58', 8, '#fffdf6') + [[31, -30], [26, -12], [17, 22], [12, 40]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4" fill="${SILVER}" stroke="${SILVER_D}" stroke-width=".9"/>`).join('')
      + tube(`M${MOUTH} Q20 -24 24 -6`, 1.6, SILVER, SILVER_D),
    move: (m) => ({ l: [13.5, 36 - finger(m, 1)], r: [23, 2 + finger(m, 2)], lean: sway(m, 3), nod: 0, foot: tap(m) }),
  },
  sax: {
    face: 'right', ext: [68, 168], top: 22,
    held: `<g transform="translate(${MOUTH}) scale(.86)">${shape('M-4 -3 H6 V3 H-4 Z', INK, 0)}${tube('M6 0 Q14 0 15 8 L17 62 Q18 82 33 80 Q45 78 45 58', 7.5, GOLD, GOLD_D)}${shape('M38 62 Q40 48 30 38 Q46 30 62 36 Q53 48 51 62 Z', GOLD, 2.2, GOLD_D)}<ellipse cx="46" cy="37" rx="16" ry="5" fill="#a87420" stroke="${GOLD_D}" stroke-width="1.6"/>${[18, 27, 36, 46, 55].map((y) => `<circle cx="${f(15.5 + y * 0.025)}" cy="${y}" r="3" fill="#fffdf6" stroke="${GOLD_D}" stroke-width="1"/>`).join('')}</g>`,
    move: blown({ rest: 8, lift: -12, most: 5, l: (m) => [25.5 - finger(m, 1), 5], r: (m) => [27 + finger(m, 2), 30] }),
  },
  horn: {
    sit: true, face: 'right', ext: [66, 152], top: 60, far: 'r',
    held: `<circle cx="30" cy="17" r="15" fill="none" stroke="${GOLD_D}" stroke-width="8"/><circle cx="30" cy="17" r="15" fill="none" stroke="${GOLD}" stroke-width="5"/><circle cx="30" cy="17" r="7" fill="none" stroke="${GOLD_D}" stroke-width="4"/><circle cx="30" cy="17" r="7" fill="none" stroke="#f5d480" stroke-width="2.4"/>`
      + tube(`M${MOUTH} Q22 -14 24 3`, 2, GOLD, GOLD_D) + `<circle cx="13" cy="36" r="17" fill="${GOLD}" stroke="${GOLD_D}" stroke-width="2.2"/><circle cx="13" cy="36" r="12" fill="#b27c22"/><circle cx="13" cy="36" r="6" fill="#5a3a0c"/>`,
    move: (m) => ({ l: [13, 37], r: [38 + finger(m, 1), 8], lean: sway(m, 3), nod: 0, foot: tap(m) }),
  },
  trumpet: brass(80, 0.7),
  cornet: brass(66, 0.7),
  trombone: {
    bend: { l: -1 }, arm: { l: 36 }, sit: true, face: 'left', ext: [-6, 134], top: 52, reach: true,
    held: `<g transform="translate(-12 -18) scale(.92)">${tube('M0 0 H-56 M4 9 H-56', 3, SILVER, SILVER_D)}<g data-bit="slide">${tube('M-22 0 H-74 Q-80 0 -80 4.5 Q-80 9 -74 9 H-22', 4, GOLD, GOLD_D)}${line('M-34 0 V9', 3, GOLD_D)}</g>${tube('M4 9 H20 Q28 9 28 17 Q28 25 20 25 H-24', 4.4, GOLD, GOLD_D)}${shape('M-20 22 Q-34 21 -42 7 Q-46 25 -42 43 Q-34 29 -20 28 Z', GOLD, 2.2, GOLD_D)}<ellipse cx="-42" cy="25" rx="4" ry="17" fill="#a87420"/></g>`,
    move: (m) => {
      const out = 26 * slide(m);
      return { ...blown({ pivot: [-12, -18], rest: -26, lift: 9, l: () => [-43 - out * 0.92, -14], r: () => [-14, -4] })(m), nod: 0, bits: { slide: { t: `translate(${f(-out)} 0)` } } };
    },
  },
  tuba: {
    sit: true, wide: true, ext: [58, 176], top: 28,
    held: at(-79, -73, 0, 0.8, shape('M120 212 Q134 206 138 180 L160 92 Q158 78 142 68 H206 Q192 78 190 92 L170 186 Q160 216 120 216 Z', GOLD, 2.8, GOLD_D) + `<path d="M146 190 L170 92" stroke="#fff" stroke-width="4" opacity=".45" stroke-linecap="round"/><ellipse cx="174" cy="68" rx="33" ry="10" fill="#a87420" stroke="${GOLD_D}" stroke-width="2.8"/>`
      + `<ellipse cx="112" cy="186" rx="33" ry="27" fill="none" stroke="${GOLD_D}" stroke-width="15"/><ellipse cx="112" cy="186" rx="33" ry="27" fill="none" stroke="${GOLD}" stroke-width="11"/>` + many(3, (i) => shape(`M${98 + i * 10} 172 h7 v26 h-7 Z`, '#f5d480', 1.6, GOLD_D))) + tube(`M${FRONT} Q13 -8 17 48`, 2.4, GOLD, GOLD_D),
    move: (m) => ({ l: [-13, 66], r: [10 + finger(m, 1), 62 - finger(m, 2)], lean: sway(m, 2.5), nod: 0, foot: tap(m) }),
  },
  harmonica: {
    arm: { l: 25, r: 25 }, ext: [56, 144], top: 20,
    held: shape('M-15 -20 H15 V-12 H-15 Z', SILVER, 1.8, SILVER_D) + '<path d="M-12 -15.4 H12" stroke="#8a4f2a" stroke-width="3" stroke-dasharray="2.4 1.6"/>',
    move: (m) => { const x = (dice(m.n, 1) - 0.5) * 9 * m.on, y = (1 - m.on) * 12; return { shift: [x, y], l: [-14, -13], r: [14, -13], lean: sway(m, 4), nod: sway(m, 2), foot: tap(m) }; },
  },
  singer: {
    ext: [58, 142], top: 20, sings: true,
    held: shape('M-22 34 L0 40 L22 34 V52 L0 58 L-22 52 Z', '#c98a34', 2, INK) + shape('M-20 31 L0 37 L20 31 V34 L0 40 L-20 34 Z', '#fffdf6', 1.2, INK),
    move: (m) => ({ l: [-22, 45], r: [22, 45], lean: sway(m, 2.5), nod: sway(m, 5, 0.2), sing: m.on * (0.35 + 0.75 * m.loud) }),
  },

  piano: grand({ body: '#26252d', edge: '#0f0e13', inside: '#7a5a34' }),
  harpsichord: grand({ body: '#3f6b57', edge: '#1d3429', inside: '#e9c68f', tail: 246 }),

  timpani: {
    ext: [30, 170], top: 20, l: small(MALLET), r: small(MALLET),
    ground: [64, 136].map((x) => line(`M${x - 22} 158 L${x - 26} ${FLOOR} M${x + 22} 158 L${x + 26} ${FLOOR}`, 2.8, SILVER_D) + shape(`M${x - 32} 140 Q${x - 30} 172 ${x} 176 Q${x + 30} 172 ${x + 32} 140 Z`, '#c4713a', 2.4, '#5a2a10') + `<path d="M${x - 24} 150 Q${x - 20} 164 ${x - 10} 169" stroke="#fff" stroke-width="3" fill="none" opacity=".4" stroke-linecap="round"/><ellipse cx="${x}" cy="139" rx="33" ry="7.6" fill="#fbf6e8" stroke="${SILVER_D}" stroke-width="3.2"/>`).join(''),
    move: (m) => ({ l: strike(m, m.n % 2, [84, 120, 142], [78, 98, 205]), r: strike(m, !(m.n % 2), [116, 120, 38], [122, 98, -25]), lean: sway(m, 1.5), nod: 5 + sway(m, 4) }),
  },
  snare: {
    ext: [60, 140], top: 20, l: small(STICK), r: small(STICK),
    ground: stand(100, 150) + drum(100, 134, 24, 14, '#c4505f', GOLD),
    move: (m) => ({ l: strike(m, m.n % 2, [76, 120, 32], [72, 106, -18]), r: strike(m, !(m.n % 2), [124, 120, 148], [128, 106, 198]), lean: sway(m, 1.5), nod: 5 + sway(m, 4) }),
  },
  bassdrum: {
    face: 'right', x: 72, ext: [40, 176], top: 20, r: small(MALLET), far: 'l',
    ground: line(`M124 176 L116 ${FLOOR} M156 176 L164 ${FLOOR} M116 ${FLOOR} H164`, 3.4, SILVER_D) + shape('M126 94 H154 Q168 112 168 138 Q168 164 154 182 H126 Z', '#c4505f', 2.6, INK) + line('M154 95 Q168 112 168 138 Q168 164 154 181', 3, GOLD)
      + '<g data-bit="skin"><ellipse cx="0" cy="0" rx="13" ry="44" fill="#fbf6e8" stroke="#8a4f2a" stroke-width="3.6"/></g>',
    move: (m) => ({ l: [120, 98], r: strike(m, true, [98, 126, 26], [82, 122, -34]), lean: 3 + sway(m, 1.5), nod: 4 + sway(m, 4), bits: { skin: { t: `translate(${f(126 + shiver(m) * 1.4)} 138)` } } }),
  },
  xylophone: {
    ext: [42, 158], top: 20, l: small(MALLET), r: small(MALLET),
    ground: line(`M58 142 V${FLOOR} M142 142 V${FLOOR} M58 186 H142`, 3, SILVER_D) + shape('M50 133 L150 128 V152 L50 147 Z', '#6b3a1e', 2.2, INK) + BARS(52, 140, 96, 30),
    move: (m) => {
      const x = [mix(62, 94, bar(m, 0)), mix(106, 138, bar(m, 1))];
      return { l: strike(m, m.n % 2, [x[0] - 5, 115, 78], [x[0] - 4, 104, 30]), r: strike(m, !(m.n % 2), [x[1] + 5, 115, 102], [x[1] + 4, 104, 150]), lean: sway(m, 1.5), nod: 6 + sway(m, 4) };
    },
  },
  cymbals: {
    bend: { l: 1, r: -1 }, arm: { l: 28, r: 28 }, ext: [34, 166], top: 20, l: small(CYMBAL), r: small(CYMBAL),
    held: '', move: (m) => { const open = 30 * clamp(Math.min(m.since / 0.35, m.next / 0.14)) * m.on + 12 * (1 - m.on); return { l: [-13 - open * 0.9, 42 - open * 0.2, -6 - open * 0.4], r: [13 + open * 0.9, 42 - open * 0.2, 6 + open * 0.4], lean: sway(m, 2), nod: 0 }; },
  },
  triangle: {
    ext: [58, 150], top: 20,
    held: '', l: line('M-4 0 H22', 2.6, SILVER_D), r: `<g data-bit="tri">${line('M0 0 V7', 1.4, '#8d8577')}${line('M-13 29 L0 7 L14 29 Z', 5.6, SILVER_D)}${line('M-13 29 L0 7 L14 29 Z', 3, SILVER)}</g>`,
    move: (m) => ({ l: strike(m, true, [0, 27, -6], [-12, 30, -20]), r: [32, 4, 0], lean: sway(m, 2), nod: 5 + sway(m, 4), bits: { tri: { t: `rotate(${f(shiver(m) * 7)})` } } }),
  },
  drums: {
    sit: true, wide: true, ext: [26, 184], top: 58, l: small(STICK), r: small(STICK),
    ground: line(`M164 116 V${FLOOR} M150 ${FLOOR} L164 188 L178 ${FLOOR}`, 2.8, SILVER_D) + stand(56, 160) + drum(56, 150, 21, 11, '#8FC1D4', SILVER) + drum(146, 154, 20, 26, '#8FC1D4', SILVER) + line(`M130 176 V${FLOOR} M162 176 V${FLOOR}`, 2.4, SILVER_D)
      + `<circle cx="101" cy="178" r="24" fill="#fbf6e8" stroke="#8FC1D4" stroke-width="5"/><circle cx="101" cy="178" r="26.6" fill="none" stroke="${INK}" stroke-width="2"/>`
      + `<g data-bit="ride"><ellipse cx="0" cy="0" rx="22" ry="5" fill="${GOLD}" stroke="${GOLD_D}" stroke-width="1.8"/><circle cx="0" cy="-3" r="3" fill="#f7dc93" stroke="${GOLD_D}" stroke-width="1"/></g>`,
    move: (m) => {
      const mine = m.n % 2;
      return { l: strike(m, mine, [79, 138, 154], [76, 122, 210]), r: strike(m, !mine, [134, 118, -10], [128, 106, -48]), lean: sway(m, 2), nod: 4 + sway(m, 6), bits: { ride: { t: `translate(162 113) rotate(${f(-6 + shiver(m, !mine) * 9)})` } } };
    },
  },
  conductor: {
    bend: { l: -1, r: 1 }, arm: { l: 25, r: 25 },
    ext: [40, 160], top: 20, held: '', l: line('M-4 0 H34', 2.2, '#c98a34') + '<circle cx="-2" cy="0" r="3.2" fill="#8a4f2a"/>',
    move: (m) => {
      const p = m.beat - Math.floor(m.beat), odd = Math.floor(m.beat) % 2;
      const big = (0.45 + 0.55 * m.loud) * m.on;
      const y = Math.abs(Math.cos(Math.PI * p)), x = Math.sin(Math.PI * p) * (odd ? 1 : -0.5);
      return {
        l: [-34 - 14 * x * big, 26 - 40 * big * (1 - y), -118 + 40 * y * big], r: [35 + 12 * x * big, 30 - 42 * m.loud * m.on * (1 - 0.6 * y)],
        lean: x * 3 * big, nod: x * 4 * big,
      };
    },
  },
  listener: {
    ext: [62, 138], top: 20, held: '',
    move: (m) => { const open = Math.abs(Math.sin(Math.PI * m.beat)) * 13 * m.on + 2; return { l: [-open, 30], r: [open, 30], lean: sway(m, 3), nod: sway(m, 7, 0.2), foot: tap(m) }; },
  },
};

/* ---------- one figure ---------- */

/* Hair, in ink, so no two stand alike: on a head at 0,0. */
const HAIR = [
  `<path d="M-13 1 Q-16 -15 0 -16 Q16 -15 13 1 Q8 -8 0 -8 Q-8 -8 -13 1 Z" fill="${INK}"/>`,
  `<circle cx="0" cy="-17" r="6" fill="${INK}"/>`,
  `<path d="M-13 -2 Q-17 -17 0 -17 Q17 -17 13 -2 L17 14 Q12 17 10 12 L10 0 H-10 L-10 12 Q-12 17 -17 14 Z" fill="${INK}"/>`,
  '',
  [[-11, -8], [-5, -14], [3, -15], [10, -10], [-14, -1], [14, -2]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.4" fill="${INK}"/>`).join(''),
  `<path d="M-11 -7 Q-6 -18 4 -14 Q16 -16 12 -4 Z" fill="${INK}"/>`,
];
const TAIL = `<path d="M-9 -8 Q-22 -8 -20 10 Q-15 6 -11 1 Z" fill="${INK}"/>`;   // a ponytail, from the side
const HAT = {
  band: `<path d="M-13 -7 L-14 -19 Q0 -24 14 -19 L13 -7 Z" fill="#c4303f" stroke="${INK}" stroke-width="1.6"/><path d="M-13 -8 H13" stroke="${GOLD}" stroke-width="2.6"/>`,
  jazz: `<path d="M-11 -8 L-9 -19 Q0 -23 9 -19 L11 -8 Z" fill="#8a7350" stroke="${INK}" stroke-width="1.6"/><path d="M-19 -7 Q0 -12 19 -7" stroke="${INK}" stroke-width="4.4" fill="none" stroke-linecap="round"/><path d="M-10.6 -10.6 Q0 -14 10.6 -10.6" stroke="#c4303f" stroke-width="3" fill="none"/>`,
  // The Old Time Corner's: a felt hat with a wide brim (porch), or none and no tie (plain).
  porch: `<path d="M-11 -7 L-10 -20 Q-5 -24 0 -21 Q5 -24 10 -20 L11 -7 Z" fill="#6b4a2a" stroke="${INK}" stroke-width="1.6"/><path d="M-22 -6 Q0 -13 22 -6" stroke="${INK}" stroke-width="4.6" fill="none" stroke-linecap="round"/><path d="M-10.6 -10 Q0 -13 10.6 -10" stroke="#d9a54e" stroke-width="2.6" fill="none"/>`,
};
const NO_TIE = new Set(['jazz', 'band', 'porch', 'plain']);

const ARM = 34;
const LEG = 43;
/* Where a limb bends: the side of the line from a to b that way points to, or always the same
   side of it (side: 1 or -1), for an arm that swings past way, whose elbow would snap across.
   A hand a little too far straightens the arm; nothing here reaches much farther than an arm does.
   (A part's elbow, from the shoulder, is for a hand so near it that the elbow just hangs there.) */
function joint(a, b, bone, way, side) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
  const bend = Math.sqrt(Math.max(0, bone * bone - (d * d) / 4));
  let nx = -dy / d, ny = dx / d;
  if (side ? dx * ny - dy * nx < 0 !== side < 0 : nx * way[0] + ny * way[1] < 0) { nx = -nx; ny = -ny; }
  return [a[0] + dx / 2 + nx * bend, a[1] + dy / 2 + ny * bend];
}
/* The body going with the beat, down on it and up between, and rocking over to the other side
   for the next: { dip, rock }, 0 to 1 and -1 to 1. Both arrive as the beat does. */
function groove(beat) {
  const n = Math.floor(beat), p = beat - n;
  return {
    dip: p < 0.8 ? (1 - p / 0.8) ** 1.7 : ease((p - 0.8) / 0.2),
    rock: (n % 2 ? -1 : 1) * Math.cos(Math.PI * ease((p - 0.45) / 0.55)),
  };
}
const P2 = (p) => `${f(p[0])} ${f(p[1])}`;

/* A stick figure, the same as musician() in players.js: { el, part, pose(m, dt) }. i: which hair.
   def: a part of its own, shaped as FIGURES' are (the Old Time Corner's, oldtime/figures.js). */
export function figure({ part, solo, i = 0, def }, wear = 'concert') {
  const F = def || FIGURES[part];
  const P = PARTS[part] || { notes: {} };
  if (!F) return null;   // it plays by itself: players.js draws it
  const el = document.createElement('div');
  el.className = 'musician figure';
  el.dataset.part = part;
  const sit = F.sit && !solo;
  // A cellist, a pianist and a drummer sit even to play a solo.
  const seated = F.sit && (sit || F.ground);
  const X = F.x || 100;
  const side = F.face === 'right' ? 1 : F.face === 'left' ? -1 : 0;
  const hip0 = [X, seated ? SEAT : 122];
  const neck0 = [X, hip0[1] - 55];
  const drop = F.ground ? [0, 0] : null;   // hands on the frame, or from the neck

  // Limbs are ink over a paper edge, so a crossed arm stays clear of the one behind it.
  const limb = (cls, w) => `<g class="${cls}">${line('', w + 3.6, PAPER)}${line('', w, INK)}</g>`;
  const hand = (s) => `<g class="f-arm-${s}">${limb('f-limb', 5)}<g class="f-held">${F[s] || ''}</g><circle class="f-hand" r="4.2" fill="${INK}" stroke="${PAPER}" stroke-width="1.4"/></g>`;
  const far = F.far || (side ? 'r' : '');
  // A bow is nearer to us than the arm that holds the neck, so it's drawn last, over it.
  const near = (P.notes.bow ? ['r', 'l'] : ['l', 'r']).filter((s) => s !== far);
  const hair = part === 'conductor' ? HAIR[4] : side && i % 3 === 1 ? HAIR[3] + (side > 0 ? TAIL : `<g transform="scale(-1 1)">${TAIL}</g>`) : HAIR[i % HAIR.length];
  const nose = side ? `<path d="M${side * 11} -3 L${side * 16} 2 L${side * 11} 4 Z" fill="${INK}"/>` : '';
  // Fixed markup only.
  el.innerHTML = `<svg viewBox="0 0 200 220" aria-hidden="true"><rect class="f-tap" x="${F.ext[0] + 8}" y="${F.top + 10}" width="${F.ext[1] - F.ext[0] - 16}" height="${FLOOR - F.top - 10}" fill="none"/>
    ${F.behind || ''}${seated ? (F.bench ? BENCH(X) : CHAIR(X, side)) : ''}
    ${limb('f-leg-r', 6)}${limb('f-leg-l', 6)}
    ${far ? hand(far) : ''}
    <g class="f-torso">${line('', 11, PAPER)}${line('', 7.4, INK)}</g>
    ${side ? '' : limb('f-shoulders', 6)}
    <g class="f-head"><circle r="${HEAD + 1.8}" fill="${PAPER}"/><circle r="${HEAD}" fill="${INK}"/>${nose}${hair}${HAT[wear] || ''}${F.sings ? `<ellipse class="f-mouth" cx="0" cy="5" rx="3.6" ry="4" fill="${PAPER}"/>` : ''}</g>
    ${NO_TIE.has(wear) || side ? '' : `<g class="f-tie"><path d="M0 0 L-6 -3.6 V3.6 Z M0 0 L6 -3.6 V3.6 Z" fill="#c4303f" stroke="${PAPER}" stroke-width="1"/></g>`}
    ${F.ground ? `<g class="f-ground">${F.ground}</g>` : `<g class="f-ins">${F.held}</g>`}
    ${near.map(hand).join('')}</svg>`;

  const q = (s) => el.querySelector(s);
  const pair = (s) => [...el.querySelectorAll(`${s} > path`)];
  const set = (n, k, v) => { if (n && n[`_${k}`] !== v) { n[`_${k}`] = v; n.setAttribute(k, v); } };
  const torso = pair('.f-torso'), shoulders = pair('.f-shoulders'), head = q('.f-head'), tie = q('.f-tie'), ins = q('.f-ins'), mouth = q('.f-mouth');
  const legs = { l: pair('.f-leg-l'), r: pair('.f-leg-r') };
  const arms = Object.fromEntries(['l', 'r'].map((s) => [s, { lines: pair(`.f-arm-${s} .f-limb`), held: q(`.f-arm-${s} .f-held`), hand: q(`.f-arm-${s} .f-hand`) }]));
  const bits = Object.fromEntries([...el.querySelectorAll('[data-bit]')].map((n) => [n.dataset.bit, n]));
  const drawAll = (list, d) => { for (const n of list) set(n, 'd', d); };
  // Standing feet, or a sitter's: out in front from the side, apart from the front.
  const feet = seated
    ? (side ? { l: [X + side * 40, FLOOR - 3], r: [X + side * 32, FLOOR - 3] } : { l: [X - (F.wide ? 27 : 17), FLOOR - 3], r: [X + (F.wide ? 25 : 17), FLOOR - 3] })
    : { l: [X - (side ? 11 : 12), FLOOR - 3], r: [X + (side ? 13 : 12), FLOOR - 3] };
  let now = null;

  function pose(m, dt) {
    const to = F.move(m);
    const want = [to.lean || 0, to.nod || 0, to.turn || 0, ...(to.shift || [0, 0]), to.l[0], to.l[1], to.l[2] || 0, to.r[0], to.r[1], to.r[2] || 0, to.foot || 0, to.sing || 0];
    const k = dt == null || !now ? 1 : 1 - Math.exp(-dt * 26);
    now = now && k < 1 ? now.map((v, j) => v + (want[j] - v) * k) : want;
    const [lean0, nod0, turn, sx, sy, lx, ly, lt, rx, ry, rt, foot0, sing] = now;
    // With the beat: knees (or a sitter's back) give, the head goes down on it, a foot taps it.
    const g = groove(m.beat), much = (m.pulse || 0) * m.on;
    const dip = g.dip * much, rock = g.rock * much;
    const lean = lean0 + rock * (F.ground ? 3.4 : 5);
    const nod = nod0 + (side ? side * dip * 12 : rock * 7);
    const foot = much ? Math.max(foot0 * (1 - much), (1 - g.dip) * much * 1.3) : foot0;
    const hip = [hip0[0], hip0[1] + (seated ? 0 : dip * 7.5)];
    const neck = [neck0[0], neck0[1] + dip * (seated ? 5.5 : 7.5)];
    // The body turns about the hips.
    const tilt = (p) => { const a = (lean * Math.PI) / 180, dx = p[0] - hip[0], dy = p[1] - hip[1]; return [hip[0] + dx * Math.cos(a) - dy * Math.sin(a), hip[1] + dx * Math.sin(a) + dy * Math.cos(a)]; };
    const n = tilt(neck);
    drawAll(torso, `M${P2(hip)} L${P2(n)}`);
    const top = tilt([neck[0], neck[1] - 23 + dip * 2]);
    set(head, 'transform', `translate(${P2(top)}) rotate(${f(lean + nod)})`);
    if (tie) set(tie, 'transform', `translate(${P2(tilt([neck[0], neck[1] - 4]))}) rotate(${f(lean)})`);
    const pivot = to.pivot || [0, 0];
    if (ins) set(ins, 'transform', `translate(${P2(n)}) rotate(${f(lean)}) translate(${f(sx)} ${f(sy)}) rotate(${f(turn)} ${pivot[0]} ${pivot[1]})`);
    const sh = { l: tilt([neck[0] - (side ? 2 : 12), neck[1] + 5]), r: tilt([neck[0] + (side ? 2 : 12), neck[1] + 5]) };
    drawAll(shoulders, `M${P2(sh.l)} L${P2(n)} L${P2(sh.r)}`);
    for (const [s, x, y, spin] of [['l', lx, ly, lt], ['r', rx, ry, rt]]) {
      let p = [x, y], more = 0;
      if (!drop) {
        const r = (turn * Math.PI) / 180, dx = x - pivot[0], dy = y - pivot[1];
        p = tilt([neck[0] + sx + pivot[0] + dx * Math.cos(r) - dy * Math.sin(r), neck[1] + sy + pivot[1] + dx * Math.sin(r) + dy * Math.cos(r)]);
        more = lean;
      }
      const way = F.way?.[s] || (side ? [-side * 0.5, 1] : [s === 'l' ? -1 : 1, 0.8]);
      drawAll(arms[s].lines, `M${P2(sh[s])} L${P2(F.elbow?.[s] ? tilt([neck[0] + F.elbow[s][0], neck[1] + F.elbow[s][1]]) : joint(sh[s], p, F.arm?.[s] || ARM, way, F.bend?.[s]))} L${P2(p)}`);
      set(arms[s].held, 'transform', `translate(${P2(p)}) rotate(${f(spin + more)})`);
      set(arms[s].hand, 'transform', `translate(${P2(p)})`);
    }
    for (const s of ['l', 'r']) {
      const ft = feet[s];
      const knee = seated
        ? (side ? [X + side * (s === 'l' ? 37 : 34), SEAT + 1] : [X + (s === 'l' ? -1 : 1) * (F.wide ? 30 : 17), SEAT + 4])
        : joint(hip, ft, 41, [side || (s === 'l' ? -1 : 1), 0]);
      const toe = [ft[0] + (side || (s === 'l' ? -1 : 1)) * 8, ft[1] - (s === 'r' ? foot * 5 : 0)];
      drawAll(legs[s], `M${P2(hip)} L${P2(knee)} L${P2(ft)} L${P2(toe)}`);
    }
    if (mouth) set(mouth, 'ry', f(0.8 + sing * 4));
    for (const [name, b] of Object.entries(to.bits || {})) { set(bits[name], 'transform', b.t); if (b.o != null) set(bits[name], 'opacity', f(b.o)); }
  }
  el.classList.toggle('solo', !!solo);
  return { el, part, notes: P.notes, ext: F.ext, top: seated || !F.sit ? F.top : F.top - 30, solo, pose, reach: () => null };
}
