/* The Music Library's musicians: Musician Maker's animals (musician-maker/avatar.js), each with an
   instrument they really play. stage.js puts them over the player and tells them what they hear.

   Everything is on the avatar's 200 x 220 frame: head at 100,88 (r 48), mouth at 100,112, shoulders
   at 64,158 and 136,158. The bar covers what's below y 205. They face us, so the paw on our
   left ("l") is their right one: it bows, strums and conducts.

   A part has its drawing in up to three layers: back (behind the animal), front (on the body,
   under the chin) and top (over the face), the animals that play it, what each paw holds (l, r),
   ext (how far left and right it reaches) and move(m), the pose for this moment:
     m.on     0 resting to 1 playing (what it's holding comes down as it rests)
     m.loud   0 to 1, how loud the music is
     m.beat   beats so far, with a fraction
     m.n, p, len, hit, low   the note it's on: its number, how far through (0 to 1), seconds long,
              how hard it starts (fading from its start) and whether it's a low one
     m.next   seconds to its next note, m.since seconds from its start
   and the pose: l, r (paws: x, y, and the turn of what's held), ins (the instrument: dx, dy, turn),
   grip (the paws' points are on the instrument, and go with it), lean, head (degrees), bob, and
   bits (named pieces of the drawing: a transform and an opacity). */

import { avatarSvg, limbOf } from '../musician-maker/avatar.js';

const INK = '#2a2024';
const f = (n) => Math.round(n * 10) / 10;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (p) => (1 - Math.cos(Math.PI * clamp(p))) / 2;
/* The same number from 0 to 1 every time for the same note. */
const dice = (n, k = 0) => { const s = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

const line = (d, w, color, extra = '') => `<path d="${d}" stroke="${color}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const shape = (d, fill, w = 2.4, ink = INK) => `<path d="${d}" fill="${fill}" stroke="${ink}" stroke-width="${w}" stroke-linejoin="round"/>`;
/* A tube: its outline, its metal and a shine along it. */
const tube = (d, w, color, ink, shine = '#fff') => line(d, w + 4, ink) + line(d, w, color) + line(d, w * 0.28, shine, 'opacity=".55"');
const GOLD = '#e8b63c', GOLD_D = '#7a5313', SILVER = '#dfe5e9', SILVER_D = '#59656e';

/* ---------- strings ---------- */

/* On its side, from its button (0,0) to its scroll along x. */
const FIDDLE = (wood, dark) => shape('M0 0 C-1 -15 13 -17 20 -9.5 C25 -14 41 -14 43 -2 L43 2 C41 14 25 14 20 9.5 C13 17 -1 15 0 0 Z', wood, 2.4, dark)
  + `<path d="M4 -7 C8 -12 14 -11 18 -7" stroke="#fff" stroke-width="2" fill="none" opacity=".4" stroke-linecap="round"/>`
  + line('M22 -7 q3 2 0 5 M22 7 q3 -2 0 -5', 1.4, dark) + shape('M2 -2.4 H14 V2.4 H2 Z', INK, 0)
  + shape('M30 -2.6 H70 V2.6 H30 Z', INK, 0) + `<path d="M26 -5 V5" stroke="#f2deb0" stroke-width="2.4"/>`
  + `<path d="M12 -1 H70 M12 1 H70" stroke="#efe9dc" stroke-width=".7"/>`
  + shape('M68 -3 H76 Q83 -4 82 2 Q79 6 75 3 H68 Z', wood, 2, dark) + line('M71 -3 v-4 M75 3 v4', 2, dark);
/* Upright, its bridge at 0,0 and its scroll up. */
const CELLO = (wood, dark, slope = 0) => shape(`M0 34 C-27 36 -28 12 -17 3 C-13 -3 -${23 - slope * 5} -8 -${19 - slope * 4} -${20 - slope * 3} C-${16 - slope * 4} -32 -5 -31 0 -${31 + slope * 5} C5 -31 ${16 - slope * 4} -32 ${19 - slope * 4} -${20 - slope * 3} C${23 - slope * 5} -8 13 -3 17 3 C28 12 27 36 0 34 Z`, wood, 2.6, dark)
  + '<path d="M-19 20 C-20 12 -14 8 -12 4 M-14 -20 C-13 -25 -8 -26 -5 -26" stroke="#fff" stroke-width="2.4" fill="none" opacity=".4" stroke-linecap="round"/>'
  + line('M-9 -6 q-4 5 0 11 M9 -6 q4 5 0 11', 1.7, dark) + shape('M-3 10 H3 L2 26 H-2 Z', INK, 0)
  + shape('M-3 -8 L-2.2 -78 H2.2 L3 -8 Z', INK, 0) + '<path d="M-7 1 H7" stroke="#f2deb0" stroke-width="3"/>'
  + '<path d="M-1.2 12 V-76 M1.2 12 V-76" stroke="#efe9dc" stroke-width=".8"/>'
  + shape('M-3.4 -76 V-88 Q-4 -97 3 -96 Q8 -93 4 -88 L3.4 -76 Z', wood, 2, dark) + line('M-3 -80 h-6 M3 -84 h6', 2.4, dark);
/* A bow from the paw along x. */
const BOW = (len = 80) => `<path d="M2 3.6 H${len - 3}" stroke="#2a2024" stroke-width="4"/><path d="M2 3.6 H${len - 3}" stroke="#fffdf6" stroke-width="2.4"/>` + line(`M-4 -1.5 Q${len / 2} 2 ${len} -1.5 l-3 5`, 3.4, '#6b3218') + shape('M0 0 h9 v5 h-9 Z', INK, 0);

/* Bowing: which way and how far along the bow, a stroke a note, longer for longer notes. */
const stroke = (m) => { const far = Math.min(1, 0.28 + m.len * 0.75) * m.on; const way = m.n % 2 ? 1 : -1; return 0.5 + way * far * (ease(m.p) - 0.5); };
function bowed({ at, turn, from, to }) {
  const a = (turn * Math.PI) / 180;
  return (m) => { const d = mix(from, to, stroke(m)); return [at[0] - d * Math.cos(a), at[1] - d * Math.sin(a), turn]; };
}
function violin(size, wood, dark, kinds) {
  const x = 106, y = 146, turn = -17;
  const on = (u) => [x + u * size * Math.cos(turn * Math.PI / 180), y + u * size * Math.sin(turn * Math.PI / 180)];
  const bow = bowed({ at: on(28), turn: -58, from: 18, to: 62 });
  return {
    ext: [34, 200], kinds, notes: { gap: 0.15 },
    front: `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})">${FIDDLE(wood, dark)}</g>`,
    l: BOW(78),
    move: (m) => {
      const h = on(58 - 9 * dice(m.n, 3) * m.on);
      const rest = 1 - m.on;
      return { l: mixp(bow(m), [92, 184, -68], rest), r: [h[0], h[1] + 2], lean: sway(m, 3), head: 3 + sway(m, 3), bob: m.hit * 1.5 };
    },
  };
}
const mixp = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
/* Swaying with the beat: over and back in two beats, more when it's loud. */
const sway = (m, most, off = 0) => Math.sin(Math.PI * (m.beat + off)) * most * (0.4 + 0.6 * m.loud) * m.on;

/* ---------- keyboards ---------- */

function keys(x0, x1, y, h, white, black) {
  const n = Math.round((x1 - x0) / 9);
  const w = (x1 - x0) / n;
  let s = `<rect x="${x0}" y="${y}" width="${x1 - x0}" height="${h}" fill="${white}"/>`;
  for (let i = 1; i < n; i++) s += `<path d="M${f(x0 + i * w)} ${y} v${h}" stroke="${INK}" stroke-width=".9" opacity=".55"/>`;
  for (let i = 0; i < n - 1; i++) if (![2, 6].includes(i % 7)) s += `<rect x="${f(x0 + (i + 0.68) * w)}" y="${y}" width="${f(w * 0.62)}" height="${f(h * 0.6)}" rx="1" fill="${black}"/>`;
  return s;
}
const lit = (name, h) => `<g data-bit="${name}" opacity="0"><rect x="-4.5" y="0" width="9" height="${h}" rx="1.5" fill="#f2c14e"/></g>`;
function keyboard({ body, edge, trim, inside, white = '#fffdf6', black = INK, kinds }) {
  const spot = (m, side) => (side ? 116 + 56 * dice(Math.floor(m.n / 2), 1) : 34 + 50 * dice(Math.floor(m.n / 2), 2));
  return {
    ext: [-10, 262], kinds, notes: { gap: 0.11 },
    back: shape('M112 178 L150 120 L254 62 Q266 118 258 178 Z', body, 3, edge) + `<path d="M126 174 L156 127 L248 77 Q256 124 250 174 Z" fill="${inside}" opacity=".5"/>`
      + line('M206 178 L226 96', 3, trim),
    front: shape('M4 164 H196 L204 176 H252 Q262 178 260 196 L256 226 H-4 L-6 184 Z', body, 3, edge)
      + `<path d="M204 178 H252" stroke="${trim}" stroke-width="3" stroke-linecap="round"/>`
      + keys(12, 188, 169, 16, white, black) + lit('kl', 16) + lit('kr', 16)
      + `<path d="M-2 190 H202" stroke="${trim}" stroke-width="2" opacity=".8"/><path d="M4 197 Q120 192 246 197" stroke="#fff" stroke-width="3" fill="none" opacity=".13" stroke-linecap="round"/>`,
    move: (m) => {
      const right = m.low ? 0 : m.n % 4 === 3 ? 0 : 1;
      const up = Math.sin(Math.PI * clamp(m.p)) * Math.min(12, 4 + m.len * 14) * m.on;
      const [xl, xr] = [spot(m, 0), spot(m, 1)];
      const down = clamp(1 - m.since / Math.min(0.35, m.len)) * m.on;
      return {
        l: [xl, 169 - (right ? 2 * m.on : up), 0], r: [xr, 169 - (right ? up : 2 * m.on), 0],
        lean: sway(m, 2.5, 0.2), head: ((right ? xr : xl) - 100) * 0.06 + sway(m, 3), bob: m.hit * 2.5,
        bits: { kl: { t: `translate(${f(xl)} 169)`, o: right ? 0 : down }, kr: { t: `translate(${f(xr)} 169)`, o: right ? down : 0 } },
      };
    },
  };
}

/* ---------- winds and brass ---------- */

/* Held to the mouth: up as it plays, down as it rests. */
const blown = ({ at = [100, 112], base = 0, lift = -8, down = 24, l, r, bits, sway: most = 3 }) => (m) => ({
  ins: [0, (1 - m.on) * 8, base + mix(down, lift * m.loud + sway(m, 3, 0.3), m.on), ...at], grip: true,
  l: l(m), r: r(m), lean: sway(m, most), head: 0, bob: m.hit * 2, bits: bits?.(m),
});
const finger = (m, k) => 2.5 * clamp(dice(m.n, k) - 0.2) * m.on;

const TRUMPET = (L) => tube(`M4 0 H${L}`, 4.5, GOLD, GOLD_D) + tube(`M22 0 Q16 0 16 6 Q16 13 23 13 H50 Q57 13 57 6 Q57 0 50 0`, 4, GOLD, GOLD_D)
  + shape(`M${L - 16} -3 Q${L - 5} -4 ${L} -17 Q${L + 4} 0 ${L} 17 Q${L - 5} 4 ${L - 16} 3 Z`, GOLD, 2.2, GOLD_D) + `<ellipse cx="${L}" cy="0" rx="3.6" ry="16" fill="#a87420"/>`
  + [0, 1, 2].map((i) => `<g data-bit="v${i}"><path d="M${31 + i * 7} -4 V-10" stroke="${GOLD_D}" stroke-width="2.4"/><circle cx="${31 + i * 7}" cy="-10.5" r="2.6" fill="#fffdf6" stroke="${GOLD_D}" stroke-width="1"/></g>`
    + shape(`M${28.5 + i * 7} -5 h5 v21 h-5 Z`, '#f5d480', 1.4, GOLD_D)).join('')
  + shape('M-3 -4.5 Q3 -3 6 -1.6 V1.6 Q3 3 -3 4.5 Z', SILVER, 1.6, SILVER_D);
const brass = (L, kinds) => ({
  ext: [44, 104 + L], kinds, notes: { gap: 0.16, need: 0.42 }, top: `<g transform="translate(102 113)">${TRUMPET(L)}</g>`,
  move: blown({ at: [102, 113], base: 0, lift: -16, down: 34, l: () => [118, 119], r: (m) => [142, 117 - finger(m, 1)],
    bits: (m) => Object.fromEntries([0, 1, 2].map((i) => [`v${i}`, { t: `translate(0 ${dice(m.n, i) > 0.5 ? 4 * m.on : 0})` }])) }),
});

const pipe = (body, ink, bell, keysOf, len = 78) => shape(`M-4 0 L-5 ${len - 12} Q-6 ${len - 5} -${bell} ${len} H${bell} Q6 ${len - 5} 5 ${len - 12} L4 0 Z`, body, 2, ink)
  + `<path d="M-1.6 6 V${len - 14}" stroke="#fff" stroke-width="1.8" opacity=".3"/>` + shape('M-2.6 -6 H2.6 L3.4 4 H-3.4 Z', keysOf, 1, ink)
  + [16, 25, 34, 44, 53, 61].filter((y) => y < len - 12).map((y) => `<circle cx="1" cy="${y}" r="2.7" fill="${SILVER}" stroke="${SILVER_D}" stroke-width=".9"/>`).join('')
  + `<path d="M-4.6 ${len - 12} H4.6" stroke="${SILVER}" stroke-width="2.4"/>`;
const reed = (art, kinds, base = -14) => ({
  ext: [48, 152], kinds, notes: { gap: 0.16 }, top: `<g transform="translate(100 115)">${art}</g>`,
  move: blown({ at: [100, 113], base, lift: -13, down: 10, l: (m) => [98 - finger(m, 1), 145], r: (m) => [102 + finger(m, 2), 167] }),
});

/* ---------- drums ---------- */

const drum = (cx, cy, rx, h, side, rim, head = '#fbf6e8') => shape(`M${cx - rx} ${cy} V${cy + h} Q${cx} ${cy + h + rx * 0.5} ${cx + rx} ${cy + h} V${cy} Z`, side, 2.4)
  + line(`M${cx - rx} ${cy + h} Q${cx} ${cy + h + rx * 0.5} ${cx + rx} ${cy + h}`, 4, rim) + `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${rx * 0.28}" fill="${head}" stroke="${rim}" stroke-width="4"/>`;
const STICK = line('M-6 0 H27', 4.6, INK) + line('M-6 0 H27', 2.8, '#e9c68f') + '<circle cx="28" cy="0" r="3" fill="#e9c68f" stroke="#2a2024" stroke-width="1"/>';
const MALLET = line('M-6 0 H27', 4.4, INK) + line('M-6 0 H27', 2.6, '#e9c68f') + `<circle cx="30" cy="0" r="6" fill="#fffdf6" stroke="${INK}" stroke-width="1.8"/>`;
/* A paw that strikes: on its spot as the note starts, up between notes. down, up: [x, y, turn]. */
const strike = (m, mine, down, up) => mixp(down, up, mine ? clamp(Math.min(m.since / 0.16, m.next / 0.1)) * m.on * 0.85 + (1 - m.on) * 0.3 : 0.55);
const shiver = (m, mine = true) => (mine ? Math.sin(m.since * 60) * clamp(1 - m.since / 0.3) * m.on : 0);
const CYMBAL = `<ellipse cx="0" cy="0" rx="14" ry="37" fill="${GOLD}" stroke="${GOLD_D}" stroke-width="2.2"/><ellipse cx="1" cy="0" rx="6" ry="13" fill="#f7dc93" stroke="${GOLD_D}" stroke-width="1"/><path d="M-7 -22 Q-11 0 -7 22" stroke="#fff" stroke-width="1.8" fill="none" opacity=".6"/>`;

/* ---------- plucked ---------- */

const NECK = (x1, y1, x2, y2, wood = '#6b3a1e') => line(`M${x1} ${y1} L${x2} ${y2}`, 11, INK) + line(`M${x1} ${y1} L${x2} ${y2}`, 7.4, wood) + line(`M${x1} ${y1} L${x2} ${y2}`, 2.4, '#efe9dc', 'opacity=".7" stroke-dasharray="1 5"');
const PEGS = (x, y) => shape(`M${x - 8} ${y + 2} L${x + 8} ${y - 13} L${x + 15} ${y - 5} L${x} ${y + 9} Z`, '#8a4f2a', 2) + line(`M${x + 1} ${y - 7} l-4 -4 M${x + 9} ${y + 3} l4 4`, 2.6, SILVER);
const strum = (kinds, front) => ({
  ext: [34, 192], kinds, notes: { gap: 0.13 }, front,
  move: (m) => ({
    l: [82 + 5 * dice(m.n), 180 + (m.n % 2 ? 1 : -1) * (ease(Math.min(1, m.since / 0.14)) - 0.5) * 20 * m.on, 0],
    r: [mix(146, 158, dice(Math.floor(m.n / 3), 4)), 146 - 0], lean: sway(m, 3), head: sway(m, 5, 0.3), bob: Math.abs(Math.sin(Math.PI * m.beat)) * 2.5 * m.on,
  }),
});

/* ---------- everyone ---------- */

const VIOLINS = [['fox'], ['bunny'], ['raccoon'], ['mouse'], ['cat', 'gray']];
const coilTube = (d, w) => tube(d, w, GOLD, GOLD_D);

export const PARTS = {
  violin: violin(1.22, '#c4682c', '#5e2a10', VIOLINS),
  fiddle: { ...violin(1.22, '#b8803e', '#5a3414', [['bear'], ['raccoon']]), hat: ['cowboy', 'cowboy'] },
  viola: violin(1.4, '#8f4420', '#481c0a', [['koala'], ['sheep']]),
  cello: (() => {
    const bow = bowed({ at: [116, 181], turn: 9, from: 14, to: 56 });
    return {
      ext: [32, 172], kinds: [['bear'], ['lion']], notes: { gap: 0.18, low: true },
      front: `<g transform="translate(113 187) rotate(25)">${CELLO('#a9551f', '#54230c')}</g>`, l: BOW(74),
      move: (m) => ({ l: mixp(bow(m), [62, 180, -30], 1 - m.on), r: mixp([146, 118, 0], [136, 140, 0], dice(m.n, 5) * m.on), lean: sway(m, 3), head: -3 + sway(m, 4, 0.2), bob: m.hit * 2 }),
    };
  })(),
  bass: (() => {
    const bow = bowed({ at: [146, 166], turn: 7, from: 22, to: 58 });
    return {
      ext: [40, 190], kinds: [['elephant'], ['cow', 'brown']], notes: { gap: 0.24, low: true },
      front: `<g transform="translate(149 170) rotate(9) scale(1.5)">${CELLO('#7c3f1c', '#3c1a08', 1)}</g>`, l: BOW(70),
      move: (m) => ({ l: mixp(bow(m), [74, 176, -40], 1 - m.on), r: mixp([162, 100, 0], [157, 126, 0], dice(m.n, 5) * m.on), lean: -2 + sway(m, 2.5), head: -4 + sway(m, 3, 0.2), bob: m.hit * 2 }),
    };
  })(),
  harp: {
    ext: [4, 150], kinds: [['unicorn']], notes: { gap: 0.12 },
    front: line('M18 214 V40', 14, GOLD_D) + line('M18 214 V40', 10, GOLD) + line('M15 206 V46', 2, '#fff', 'opacity=".6"')
      + shape('M10 212 L78 78 L90 84 L34 222 Z', '#c98a34', 2.6, GOLD_D) + line('M18 40 Q26 22 42 44 Q58 66 84 78', 13, GOLD_D) + line('M18 40 Q26 22 42 44 Q58 66 84 78', 9, GOLD)
      + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<path d="M${27 + i * 7} ${f(38 + i * 5.4)} V${f(200 - i * 14.6)}" stroke="${i % 7 === 2 ? '#c4505f' : '#fffdf6'}" stroke-width="1.4"/>`).join(''),
    move: (m) => {
      const roll = (k) => [mix(38, 66, dice(m.n + k, k)), mix(112, 140, dice(m.n + k, k + 4))];
      const [a, b] = [roll(1), roll(2)];
      return { l: [a[0] - 6, a[1] + 14], r: [b[0] + 24, b[1] + 6], lean: sway(m, 3), head: -4 + sway(m, 4), bob: 0 };
    },
  },
  banjo: strum([['monkey']], NECK(96, 176, 168, 134) + PEGS(168, 134) + `<circle cx="84" cy="184" r="29" fill="${GOLD}" stroke="${INK}" stroke-width="2.4"/><circle cx="84" cy="184" r="24" fill="#fbf6e8" stroke="${GOLD_D}" stroke-width="1.6"/>`
    + line('M70 196 L150 145 M68 193 L148 142', 1, '#8d8577') + line('M71 188 L79 200', 3, '#8a4f2a')),
  guitar: strum([['fox'], ['dog']], NECK(96, 178, 170, 136) + PEGS(170, 136) + shape('M62 210 C44 200 48 172 66 172 C76 172 78 164 88 160 C104 154 116 172 106 186 C100 194 104 200 96 210 C86 222 72 218 62 210 Z', '#d9964a', 2.6, '#6b3a1e')
    + '<circle cx="88" cy="184" r="9" fill="#3a1f12"/>' + line('M66 200 L152 147 M64 197 L150 144', 1, '#efe9dc')),

  flute: {
    ext: [4, 150], kinds: [['sheep'], ['bunny', 'white'], ['mouse']], notes: { gap: 0.15 },
    top: `<g transform="translate(112 114)">${tube('M0 0 H-100', 5, SILVER, SILVER_D)}${[34, 42, 50, 60, 68, 76].map((x) => `<circle cx="-${x}" cy="-2.5" r="3" fill="#f7fafb" stroke="${SILVER_D}" stroke-width="1.1"/>`).join('')}<ellipse cx="-12" cy="-1.5" rx="7" ry="4" fill="#c5ced4" stroke="${SILVER_D}" stroke-width="1.2"/></g>`,
    move: blown({ at: [100, 114], base: -4, lift: 9, down: -22, l: (m) => [40, 120 - finger(m, 1)], r: (m) => [77, 120 - finger(m, 2)] }),
  },
  oboe: reed(pipe('#4a2a1c', '#1e0f08', 8, '#e9c68f', 74), [['frog'], ['koala']]),
  clarinet: reed(pipe('#2c2b33', '#0e0d12', 13, '#1a1a20'), [['cat'], ['dog'], ['panda']]),
  bassoon: {
    ext: [40, 176], kinds: [['monkey'], ['owl']], notes: { gap: 0.2, low: true },
    front: `<g transform="translate(108 166) rotate(27)">${line('M0 48 V-116', 17, '#3a1408')}${line('M0 48 V-116', 13, '#8c3a1e')}${line('M-3 40 V-110', 2.4, '#fff', 'opacity=".35"')}<path d="M-7 -112 H7" stroke="#fffdf6" stroke-width="6"/>${[-80, -56, -8, 12].map((y) => `<circle cx="2" cy="${y}" r="3.4" fill="${SILVER}" stroke="${SILVER_D}" stroke-width="1"/>`).join('')}</g>`,
    top: tube('M100 113 Q112 118 116 142', 2.4, SILVER, SILVER_D),
    move: (m) => ({ l: [98 - finger(m, 1), 183], r: [124 + finger(m, 2), 148], lean: sway(m, 4), head: 0, bob: m.hit * 2 }),
  },
  sax: {
    ext: [48, 160], kinds: [['raccoon'], ['tiger']], notes: { gap: 0.15 },
    top: `<g transform="translate(100 113)">${shape('M-4 -3 H6 V3 H-4 Z', INK, 0)}${coilTube('M6 0 Q14 0 15 8 L17 62 Q18 82 33 80 Q45 78 45 58', 7.5)}${shape('M38 62 Q40 48 30 38 Q46 30 62 36 Q53 48 51 62 Z', GOLD, 2.2, GOLD_D)}<ellipse cx="46" cy="37" rx="16" ry="5" fill="#a87420" stroke="${GOLD_D}" stroke-width="1.6"/>${[18, 27, 36, 46, 55].map((y) => `<circle cx="${f(15.5 + y * 0.025)}" cy="${y}" r="3" fill="#fffdf6" stroke="${GOLD_D}" stroke-width="1"/>`).join('')}</g>`,
    move: blown({ at: [100, 113], base: 0, lift: -12, down: 10, sway: 5, l: (m) => [111 - finger(m, 1), 139], r: (m) => [122 + finger(m, 2), 163] }),
  },
  horn: {
    ext: [22, 150], kinds: [['cow'], ['cow', 'brown'], ['cow', 'black']], notes: { gap: 0.24, need: 0.2 },
    front: `<circle cx="88" cy="172" r="21" fill="none" stroke="${GOLD_D}" stroke-width="11"/><circle cx="88" cy="172" r="21" fill="none" stroke="${GOLD}" stroke-width="7"/><circle cx="88" cy="172" r="11" fill="none" stroke="${GOLD_D}" stroke-width="7"/><circle cx="88" cy="172" r="11" fill="none" stroke="#f5d480" stroke-width="4"/>`
      + `<circle cx="50" cy="180" r="25" fill="${GOLD}" stroke="${GOLD_D}" stroke-width="2.6"/><circle cx="50" cy="180" r="18" fill="#b27c22"/><circle cx="51" cy="181" r="9" fill="#5a3a0c"/><path d="M32 170 Q38 160 49 159" stroke="#fff" stroke-width="3" fill="none" opacity=".6" stroke-linecap="round"/>`,
    top: tube('M100 113 Q112 130 106 156', 3, GOLD, GOLD_D),
    move: (m) => ({ l: [58, 184], r: [110 + finger(m, 1), 164], lean: sway(m, 3), head: 0, bob: m.hit * 2.5 }),
  },
  trumpet: brass(80, [['lion'], ['tiger']]),
  cornet: brass(66, [['lion'], ['dog'], ['tiger']]),
  trombone: {
    ext: [-22, 146], kinds: [['dog'], ['tiger']], notes: { gap: 0.22, need: 0.42 },
    top: `<g transform="translate(98 113)">${tube('M0 0 H-56 M4 9 H-56', 3, SILVER, SILVER_D)}<g data-bit="slide">${tube('M-22 0 H-74 Q-80 0 -80 4.5 Q-80 9 -74 9 H-22', 4, GOLD, GOLD_D)}${line('M-34 0 V9', 3, GOLD_D)}</g>${tube('M4 9 H20 Q28 9 28 17 Q28 25 20 25 H-24', 4.4, GOLD, GOLD_D)}${shape('M-20 22 Q-34 21 -42 7 Q-46 25 -42 43 Q-34 29 -20 28 Z', GOLD, 2.2, GOLD_D)}<ellipse cx="-42" cy="25" rx="4" ry="17" fill="#a87420"/></g>`,
    move: (m) => {
      const out = 26 * dice(m.n, 6) * m.on;
      return { ...blown({ at: [98, 113], base: 0, lift: 13, down: -26, l: () => [64 - out, 118], r: () => [100, 128] })(m), bits: { slide: { t: `translate(${f(-out)} 0)` } } };
    },
  },
  tuba: {
    ext: [44, 204], kinds: [['pig'], ['elephant']], notes: { gap: 0.24, low: true, need: 0.25 },
    front: shape('M128 196 L160 92 Q158 78 142 68 H206 Q192 78 190 92 L166 196 Z', GOLD, 2.6, GOLD_D) + `<path d="M146 190 L170 92" stroke="#fff" stroke-width="4" opacity=".45" stroke-linecap="round"/><ellipse cx="174" cy="68" rx="33" ry="10" fill="#a87420" stroke="${GOLD_D}" stroke-width="2.6"/>`
      + `<ellipse cx="112" cy="186" rx="35" ry="29" fill="none" stroke="${GOLD_D}" stroke-width="16"/><ellipse cx="112" cy="186" rx="35" ry="29" fill="none" stroke="${GOLD}" stroke-width="12"/><path d="M80 176 Q88 160 106 157" stroke="#fff" stroke-width="3" fill="none" opacity=".6" stroke-linecap="round"/>`
      + [0, 1, 2].map((i) => shape(`M${98 + i * 10} 172 h7 v26 h-7 Z`, '#f5d480', 1.6, GOLD_D)).join(''),
    top: tube('M100 113 Q110 128 116 152', 3.4, GOLD, GOLD_D),
    move: (m) => ({ l: [84, 178], r: [112 + finger(m, 1), 170 - finger(m, 2)], lean: sway(m, 4), head: 0, bob: m.hit * 3.5 }),
  },
  harmonica: {
    ext: [44, 156], kinds: [['dog'], ['frog']], hat: ['cowboy'], notes: { gap: 0.14 },
    top: shape('M76 107 H124 Q128 107 128 113 Q128 120 124 120 H76 Q72 120 72 113 Q72 107 76 107 Z', SILVER, 2.2, SILVER_D) + `<path d="M76 113.5 H124" stroke="#8a4f2a" stroke-width="4.4" stroke-dasharray="3 2"/>`,
    move: (m) => { const x = (dice(m.n, 1) - 0.5) * 18 * m.on; return { ins: [x, (1 - m.on) * 14, 0, 100, 113], grip: true, l: [76, 121], r: [124, 121], lean: sway(m, 5), head: 0, bob: Math.abs(Math.sin(Math.PI * m.beat)) * 3 * m.on }; },
  },
  singer: {
    ext: [44, 156], kinds: [['pig'], ['bunny'], ['cat'], ['frog'], ['bear'], ['dog']], sings: true, notes: { gap: 0.2 },
    front: shape('M66 176 L100 184 L134 176 V206 L100 214 L66 206 Z', '#2F4A3A', 2.4) + shape('M70 172 L100 180 L130 172 V176 L100 184 L70 176 Z', '#fffdf6', 1.4),
    move: (m) => ({ l: [68, 192], r: [132, 192], lean: sway(m, 3), head: sway(m, 5, 0.2), bob: m.hit * 2, sing: m.on * (0.35 + 0.75 * m.loud) }),
  },

  piano: keyboard({ body: '#26252d', edge: '#0f0e13', trim: GOLD, inside: '#6a6a7a', kinds: [['penguin'], ['owl']] }),
  harpsichord: keyboard({ body: '#3f6b57', edge: '#1d3429', trim: GOLD, inside: '#e9c68f', white: '#2c2b33', black: '#fffdf6', kinds: [['owl'], ['sheep']] }),

  timpani: {
    ext: [4, 196], kinds: [['panda']], notes: { gap: 0.13, need: 0.55, low: true }, l: MALLET, r: MALLET,
    front: [52, 148].map((x) => shape(`M${x - 43} 184 Q${x - 40} 222 ${x} 226 Q${x + 40} 222 ${x + 43} 184 Z`, '#c4713a', 2.6, '#5a2a10') + `<path d="M${x - 33} 196 Q${x - 28} 212 ${x - 14} 218" stroke="#fff" stroke-width="4" fill="none" opacity=".4" stroke-linecap="round"/><ellipse cx="${x}" cy="183" rx="44" ry="11" fill="#fbf6e8" stroke="${SILVER_D}" stroke-width="4"/>`).join(''),
    move: (m) => ({ l: strike(m, m.n % 2, [80, 166, 148], [74, 142, 205]), r: strike(m, !(m.n % 2), [120, 166, 32], [126, 142, -25]), lean: sway(m, 2), head: sway(m, 4), bob: m.hit * 3 }),
  },
  snare: {
    ext: [44, 156], kinds: [['frog']], notes: { gap: 0.1 }, l: STICK, r: STICK,
    front: drum(100, 182, 42, 30, '#c4505f', GOLD),
    move: (m) => ({ l: strike(m, m.n % 2, [68, 168, 28], [64, 156, -22]), r: strike(m, !(m.n % 2), [132, 168, 152], [136, 156, 202]), lean: sway(m, 2), head: sway(m, 4), bob: m.hit * 2.5 }),
  },
  bassdrum: {
    ext: [42, 192], kinds: [['bear'], ['panda']], notes: { gap: 0.3, low: true }, r: MALLET,
    front: `<g data-bit="skin"><circle cx="0" cy="0" r="46" fill="#fbf6e8" stroke="#c4505f" stroke-width="9"/><circle cx="0" cy="0" r="51" fill="none" stroke="${INK}" stroke-width="2.4"/><circle cx="0" cy="0" r="41" fill="none" stroke="${INK}" stroke-width="1.2" opacity=".5"/><path d="M0 -18 L4.4 -6 H17 L7 1.6 L10.6 14 L0 6.6 L-10.6 14 L-7 1.6 L-17 -6 H-4.4 Z" fill="${GOLD}"/></g>`,
    move: (m) => ({ l: [58, 162], r: strike(m, true, [150, 172, 168], [168, 146, 214]), lean: sway(m, 2), head: sway(m, 4), bob: m.hit * 2, bits: { skin: { t: `translate(96 200) scale(${f(100 + shiver(m) * 2.5) / 100})` } } }),
  },
  cymbals: {
    ext: [18, 182], kinds: [['monkey']], notes: { gap: 0.45, need: 0.72 }, l: CYMBAL, r: CYMBAL,
    move: (m) => { const open = 40 * clamp(Math.min(m.since / 0.35, m.next / 0.14)) * m.on + 18 * (1 - m.on); return { l: [84 - open, 160 - open * 0.7, -8 - open * 0.4], r: [116 + open, 160 - open * 0.7, 8 + open * 0.4], lean: sway(m, 2), head: 0, bob: m.hit * 4 }; },
  },
  triangle: {
    ext: [44, 164], kinds: [['mouse'], ['bunny', 'white']], notes: { gap: 0.3 },
    l: line('M-4 0 H26', 3.4, SILVER_D), r: `<g data-bit="tri">${line('M0 0 V9', 1.6, '#8d8577')}${line('M-16 36 L0 9 L17 36 Z', 7, SILVER_D)}${line('M-16 36 L0 9 L17 36 Z', 4, SILVER)}</g>`,
    move: (m) => ({ l: strike(m, true, [92, 176, -6], [82, 178, -20]), r: [130, 144, 0], lean: sway(m, 3), head: sway(m, 5), bob: m.hit * 2, bits: { tri: { t: `rotate(${f(shiver(m) * 7)})` } } }),
  },
  drums: {
    ext: [0, 206], kinds: [['panda'], ['tiger']], notes: { gap: 0.12 }, l: STICK, r: STICK,
    front: `<path d="M178 146 V220 M26 160 V220" stroke="${SILVER_D}" stroke-width="3.4"/>` + drum(48, 186, 28, 16, '#8FC1D4', SILVER) + drum(152, 188, 27, 26, '#8FC1D4', SILVER)
      + `<circle cx="100" cy="204" r="33" fill="#fbf6e8" stroke="#8FC1D4" stroke-width="7"/><circle cx="100" cy="204" r="37" fill="none" stroke="${INK}" stroke-width="2.2"/>`
      + `<g data-bit="ride"><ellipse cx="0" cy="0" rx="28" ry="6.5" fill="${GOLD}" stroke="${GOLD_D}" stroke-width="2"/><circle cx="0" cy="-4" r="4" fill="#f7dc93" stroke="${GOLD_D}" stroke-width="1.2"/></g>`,
    move: (m) => {
      const mine = m.n % 2;
      return { l: strike(m, mine, [72, 170, 150], [70, 150, 210]), r: strike(m, !mine, [146, 152, -16], [138, 136, -52]), lean: sway(m, 3), head: sway(m, 6), bob: m.hit * 3, bits: { ride: { t: `translate(178 146) rotate(${f(-8 + shiver(m, !mine) * 9)})` } } };
    },
  },
  conductor: {
    ext: [22, 178], kinds: [['cat', 'black']], tie: '#fffdf6', notes: { gap: 0.2 }, l: line('M-5 0 H46', 5, INK) + line('M-5 0 H46', 2.8, '#fffdf6') + '<circle cx="-3" cy="0" r="4.4" fill="#8a4f2a"/>',
    move: (m) => {
      // Down on the beat, out and up between.
      const p = m.beat - Math.floor(m.beat);
      const odd = Math.floor(m.beat) % 2;
      const big = (0.45 + 0.55 * m.loud) * m.on;
      const y = Math.abs(Math.cos(Math.PI * p));
      const x = Math.sin(Math.PI * p) * (odd ? 1 : -0.5);
      return {
        l: [40 - 16 * x * big, 138 - 34 * big * (1 - y) + 12 * big, -100 + 40 * y * big], r: [160 + 14 * x * big, 142 - 34 * m.loud * m.on * (1 - 0.6 * y) + 8],
        lean: x * 3 * big, head: x * 4 * big, bob: y * 3 * big,
      };
    },
  },
  listener: {
    ext: [44, 156], kinds: [['mouse'], ['cat']], notes: { gap: 0.2 }, plain: true,
    move: (m) => { const open = Math.abs(Math.sin(Math.PI * m.beat)) * 16 * m.on + 4; return { l: [92 - open, 166 - open * 0.2], r: [108 + open, 166 - open * 0.2], lean: sway(m, 5), head: sway(m, 8, 0.2), bob: Math.abs(Math.cos(Math.PI * m.beat)) * 3 * m.on }; },
  },

  /* Things that play by themselves. */
  pianola: {
    ext: [0, 200], thing: true, notes: { gap: 0.1 },
    front: shape('M10 34 H190 V226 H10 Z', '#8a4b26', 3, '#43200d') + shape('M4 26 H196 V38 H4 Z', '#a05a2e', 3, '#43200d') + '<path d="M18 46 V146 M182 46 V146" stroke="#fff" stroke-width="3" opacity=".18" stroke-linecap="round"/>'
      + shape('M54 52 H146 V120 H54 Z', '#2a1509', 3, GOLD_D) + '<svg x="62" y="58" width="76" height="56" viewBox="0 0 76 56"><rect width="76" height="56" fill="#f6ead0"/><g data-bit="roll">'
      + Array.from({ length: 44 }, (_, i) => `<rect x="${f(4 + 66 * dice(i % 22, 7))}" y="${f((i % 22) * 5.1 + (i < 22 ? 0 : 112))}" width="2.6" height="${f(4 + 9 * dice(i % 22, 8))}" rx="1.3" fill="#43200d"/>`).join('')
      + `</g></svg><rect x="58" y="54" width="84" height="6" rx="3" fill="${GOLD}"/><rect x="58" y="112" width="84" height="6" rx="3" fill="${GOLD}"/>`
      + shape('M2 142 H198 V170 H2 Z', '#a05a2e', 3, '#43200d') + keys(12, 188, 146, 18, '#fffdf6', INK) + lit('k0', 18) + lit('k1', 18) + lit('k2', 18) + shape('M30 184 H92 V226 H30 Z M108 184 H170 V226 H108 Z', '#9a552b', 2, '#43200d'),
    move: (m) => ({
      lean: 0, bob: m.hit * 2, bits: {
        roll: { t: `translate(0 ${f(((m.time * 16) % 112) - 112)})` },
        ...Object.fromEntries([0, 1, 2].map((i) => [`k${i}`, { t: `translate(${f(17 + 8.8 * Math.floor(i * 7 + 6 * dice(m.n, i)))} 146)`, o: clamp(1 - m.since / 0.3) * m.on * (i === (m.low ? 0 : 1 + (m.n % 2)) || dice(m.n, i + 5) > 0.6 ? 1 : 0) }])),
      },
    }),
  },
  gramophone: {
    ext: [10, 196], thing: true, notes: { gap: 0.2 },
    front: shape('M40 172 H150 L158 226 H32 Z', '#8a4b26', 3, '#43200d') + `<path d="M44 190 H148" stroke="${GOLD}" stroke-width="3"/><ellipse cx="92" cy="168" rx="50" ry="13" fill="#26252d" stroke="#0f0e13" stroke-width="2.4"/><ellipse cx="92" cy="168" rx="34" ry="8.4" fill="none" stroke="#5a5a68" stroke-width="1.2"/><ellipse cx="92" cy="168" rx="14" ry="4" fill="#c4505f"/><g data-bit="spin"><ellipse cx="0" cy="0" rx="5" ry="1.8" fill="#fff" opacity=".75"/></g>`
      + tube('M150 176 Q170 170 160 146 Q152 130 138 124', 6, GOLD, GOLD_D)
      + `<g data-bit="bell"><path d="M36 30 Q22 -4 -6 -14 Q-10 -36 -34 -38 Q-60 -58 -80 -36 Q-104 -26 -94 0 Q-104 26 -78 36 Q-60 56 -36 40 Q-10 40 -4 20 Q14 20 36 34 Z" fill="${GOLD}" stroke="${GOLD_D}" stroke-width="2.8" stroke-linejoin="round"/><ellipse cx="-50" cy="0" rx="34" ry="31" fill="#b27c22"/><ellipse cx="-46" cy="2" rx="17" ry="15" fill="#5a3a0c"/><path d="M-84 -16 Q-76 -34 -56 -37" stroke="#fff" stroke-width="4" fill="none" opacity=".6" stroke-linecap="round"/></g>`,
    move: (m) => ({ bob: m.hit * 1.5, bits: { spin: { t: `translate(${f(92 + 40 * Math.cos(m.time * 5))} ${f(168 + 10 * Math.sin(m.time * 5))})` }, bell: { t: `translate(110 88) scale(${f(100 + (m.loud * 5 + m.hit * 4) * m.on) / 100})` } } }),
  },
};

/* ---------- what they wear ---------- */

const BOWTIE = shape('M100 140 L84 132 V149 Z M100 140 L116 132 V149 Z', '#23232b', 1.6) + '<circle cx="100" cy="140.5" r="4" fill="#23232b" stroke="#55555f" stroke-width="1"/>';
const WEAR = {
  concert: { neck: BOWTIE },
  band: { neck: '', hat: shape('M66 50 Q64 20 72 16 Q100 6 128 16 Q136 20 134 50 Q100 38 66 50 Z', '#c4303f', 2.6) + line('M67 41 Q100 29 133 41', 4, GOLD) + shape('M64 51 Q100 36 136 51 Q100 48 64 51 Z', INK, 2) + `<circle cx="100" cy="24" r="5" fill="${GOLD}" stroke="${GOLD_D}" stroke-width="1.4"/>` },
  jazz: { neck: BOWTIE.replaceAll('#23232b', '#c4303f'), hat: '<ellipse cx="100" cy="47" rx="48" ry="9" fill="#ecd9a0" stroke="#8a6a2a" stroke-width="2.4"/>' + shape('M70 46 V22 Q100 14 130 22 V46 Q100 54 70 46 Z', '#f3e4b6', 2.4, '#8a6a2a') + '<path d="M70 41 Q100 49 130 41" stroke="#c4303f" stroke-width="8" fill="none"/>' },
};

/* ---------- one musician ---------- */

const SHOULDER = { l: [64, 158], r: [136, 158] };
const BONE = 33;
/* The elbow: out to the side and down, wherever the paw is; a far paw stretches the arm. */
function elbow([sx, sy], [px, py], side) {
  const dx = px - sx, dy = py - sy;
  const d = Math.hypot(dx, dy) || 1;
  const bend = Math.sqrt(Math.max(0, BONE * BONE - (d * d) / 4));
  const out = side === 'l' ? -1 : 1;
  let [nx, ny] = [-dy / d, dx / d];
  if (nx * out + ny * 0.9 < 0) { nx = -nx; ny = -ny; }
  return [sx + dx / 2 + nx * bend, sy + dy / 2 + ny * bend];
}

/* Who plays what in a lineup: no animal twice while there's another who can play it. */
export function cast(parts) {
  const used = new Set();
  return parts.map(({ part, solo }) => {
    const kinds = PARTS[part].kinds || [];
    const who = kinds.find(([k, c]) => !used.has(`${k} ${c || ''}`) && !used.has(k)) || kinds.find(([k, c]) => !used.has(`${k} ${c || ''}`)) || kinds[0];
    if (who) { used.add(who[0]); used.add(`${who[0]} ${who[1] || ''}`); }
    return { part, solo, kind: who?.[0], color: who?.[1] || 'natural' };
  });
}

/* A musician: { el, part, pose(m, dt) }. dt null goes straight to the pose. */
export function musician({ part, kind, color, solo }, wear = 'concert') {
  const P = PARTS[part];
  const el = document.createElement('div');
  el.className = 'musician';
  el.dataset.part = part;
  // Fixed markup only.
  if (P.thing) {
    el.innerHTML = `<svg viewBox="0 0 200 220"><g class="m-all">${P.front}</g></svg>`;
  } else {
    const look = P.plain ? {} : WEAR[wear] || WEAR.concert;
    const own = !P.hat ? 'none' : P.hat[0];
    el.innerHTML = avatarSvg({ kind, color, face: 'smile', hat: own, hold: 'none', pattern: 'none', glasses: 'none', neck: 'none', shoes: 'none' }, { bg: false });
    const svg = el.firstElementChild;
    for (const gone of svg.querySelectorAll('.av-shadow, .av-leg, .av-arm, .av-fx, .av-neck, .av-m:not(.m-happy):not(.m-sing)')) gone.remove();
    const g = (cls, html) => { const n = document.createElementNS('http://www.w3.org/2000/svg', 'g'); n.setAttribute('class', cls); n.innerHTML = html; return n; };
    const all = svg.querySelector('.av-all');
    all.classList.add('m-all');
    const head = svg.querySelector('.av-head');
    const c = limbOf(kind, color);
    const width = c.arm === 'paw' ? 15 : 18;
    const armOf = (side) => g(`m-arm ${side}`, `${line('', width + 5, c.dark)}${line('', width, c.limb)}<g class="m-held">${P[side] || ''}</g><g class="m-paw">${c.arm === 'paw' ? `<circle r="9.5" fill="${c.limb}" stroke="${c.dark}" stroke-width="3"/>` : `<circle r="${width / 2}" fill="${c.limb}"/>`}</g>`);
    if (P.back) all.prepend(g('m-back', P.back));
    if (P.front) head.before(g('m-ins', P.front));
    head.before(g('m-tie', P.hat ? '' : P.tie ? (look.neck || '').replaceAll('#23232b', P.tie) : look.neck || ''));
    if (look.hat && !P.hat) head.append(g('m-hat', look.hat));
    if (P.top) all.append(g('m-ins', P.top));
    all.append(armOf('l'), armOf('r'));
    if (P.sings) el.classList.add('sings');
  }
  el.classList.toggle('solo', !!solo);

  const q = (s) => [...el.querySelectorAll(s)];
  const all = q('.m-all')[0], head = q('.av-head')[0], ins = q('.m-ins'), mouth = q('.m-sing .av-sing')[0];
  const bits = Object.fromEntries(q('[data-bit]').map((n) => [n.dataset.bit, n]));
  const arms = Object.fromEntries(['l', 'r'].map((s) => { const a = q(`.m-arm.${s}`)[0]; return [s, a && { lines: [...a.querySelectorAll(':scope > path')], held: a.querySelector('.m-held'), paw: a.querySelector('.m-paw') }]; }));
  const set = (n, k, v) => { if (n && n[`_${k}`] !== v) { n[`_${k}`] = v; n.setAttribute(k, v); } };
  let now = null;

  function pose(m, dt) {
    const to = P.move(m);
    const want = [to.lean || 0, to.head || 0, to.bob || 0, ...(to.ins || [0, 0, 0]).slice(0, 3), ...[to.l, to.r].flatMap((p) => (p ? [p[0], p[1], p[2] || 0] : [0, 0, 0])), to.sing || 0];
    const k = dt == null || !now ? 1 : 1 - Math.exp(-dt * 26);
    now = now && k < 1 ? now.map((v, i) => v + (want[i] - v) * k) : want;
    const [lean, tilt, bob, ix, iy, turn, lx, ly, lt, rx, ry, rt, sing] = now;
    set(all, 'transform', `translate(0 ${f(bob)}) rotate(${f(lean)} 100 214)`);
    set(head, 'transform', `rotate(${f(tilt)} 100 132)`);
    const [cx, cy] = to.ins ? to.ins.slice(3) : [100, 100];
    if (to.ins) for (const n of ins) set(n, 'transform', `translate(${f(ix)} ${f(iy)}) rotate(${f(turn)} ${cx} ${cy})`);
    for (const [side, x, y, spin] of [['l', lx, ly, lt], ['r', rx, ry, rt]]) {
      const a = arms[side];
      if (!a) continue;
      let p = [x, y];
      if (to.grip) {
        const r = (turn * Math.PI) / 180, dx = x - cx, dy = y - cy;
        p = [cx + ix + dx * Math.cos(r) - dy * Math.sin(r), cy + iy + dx * Math.sin(r) + dy * Math.cos(r)];
      }
      const s = SHOULDER[side], e = elbow(s, p, side);
      const d = `M${s[0]} ${s[1]} L${f(e[0])} ${f(e[1])} L${f(p[0])} ${f(p[1])}`;
      for (const n of a.lines) set(n, 'd', d);
      set(a.held, 'transform', `translate(${f(p[0])} ${f(p[1])}) rotate(${f(spin)})`);
      set(a.paw, 'transform', `translate(${f(p[0])} ${f(p[1])})`);
    }
    if (mouth && P.sings) set(mouth, 'transform', `translate(100 113) scale(${f(0.7 + sing * 0.4)} ${f(0.25 + sing)}) translate(-100 -113)`);
    for (const [name, b] of Object.entries(to.bits || {})) {
      set(bits[name], 'transform', b.t);
      if (b.o != null) set(bits[name], 'opacity', f(b.o));
    }
  }
  return { el, part, notes: P.notes, ext: P.ext, solo, pose };
}
