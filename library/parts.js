/* What both kinds of musicians share (players.js, the animals; figures.js, the stick figures):
   ways to draw, the instruments that look the same in either's hands, and how a bow, a stick or
   a finger moves with a note. */

export const INK = '#2a2024';
export const f = (n) => Math.round(n * 10) / 10;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = (p) => (1 - Math.cos(Math.PI * clamp(p))) / 2;
/* The same number from 0 to 1 every time for the same note. */
export const dice = (n, k = 0) => { const s = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

export const line = (d, w, color, extra = '') => `<path d="${d}" stroke="${color}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
export const shape = (d, fill, w = 2.4, ink = INK) => `<path d="${d}" fill="${fill}" stroke="${ink}" stroke-width="${w}" stroke-linejoin="round"/>`;
/* A tube: its outline, its metal and a shine along it. */
export const tube = (d, w, color, ink, shine = '#fff') => line(d, w + 4, ink) + line(d, w, color) + line(d, w * 0.28, shine, 'opacity=".55"');
export const GOLD = '#e8b63c', GOLD_D = '#7a5313', SILVER = '#dfe5e9', SILVER_D = '#59656e';

/* ---------- strings ---------- */

/* On its side, from its button (0,0) to its scroll along x. */
export const FIDDLE = (wood, dark) => shape('M0 0 C-1 -15 13 -17 20 -9.5 C25 -14 41 -14 43 -2 L43 2 C41 14 25 14 20 9.5 C13 17 -1 15 0 0 Z', wood, 2.4, dark)
  + `<path d="M4 -7 C8 -12 14 -11 18 -7" stroke="#fff" stroke-width="2" fill="none" opacity=".4" stroke-linecap="round"/>`
  + line('M22 -7 q3 2 0 5 M22 7 q3 -2 0 -5', 1.4, dark) + shape('M2 -2.4 H14 V2.4 H2 Z', INK, 0)
  + shape('M30 -2.6 H70 V2.6 H30 Z', INK, 0) + `<path d="M26 -5 V5" stroke="#f2deb0" stroke-width="2.4"/>`
  + `<path d="M12 -1 H70 M12 1 H70" stroke="#efe9dc" stroke-width=".7"/>`
  + shape('M68 -3 H76 Q83 -4 82 2 Q79 6 75 3 H68 Z', wood, 2, dark) + line('M71 -3 v-4 M75 3 v4', 2, dark);
/* Upright, its bridge at 0,0 and its scroll up. */
export const CELLO = (wood, dark, slope = 0) => shape(`M0 34 C-27 36 -28 12 -17 3 C-13 -3 -${23 - slope * 5} -8 -${19 - slope * 4} -${20 - slope * 3} C-${16 - slope * 4} -32 -5 -31 0 -${31 + slope * 5} C5 -31 ${16 - slope * 4} -32 ${19 - slope * 4} -${20 - slope * 3} C${23 - slope * 5} -8 13 -3 17 3 C28 12 27 36 0 34 Z`, wood, 2.6, dark)
  + '<path d="M-19 20 C-20 12 -14 8 -12 4 M-14 -20 C-13 -25 -8 -26 -5 -26" stroke="#fff" stroke-width="2.4" fill="none" opacity=".4" stroke-linecap="round"/>'
  + line('M-9 -6 q-4 5 0 11 M9 -6 q4 5 0 11', 1.7, dark) + shape('M-3 10 H3 L2 26 H-2 Z', INK, 0)
  + shape('M-3 -8 L-2.2 -78 H2.2 L3 -8 Z', INK, 0) + '<path d="M-7 1 H7" stroke="#f2deb0" stroke-width="3"/>'
  + '<path d="M-1.2 12 V-76 M1.2 12 V-76" stroke="#efe9dc" stroke-width=".8"/>'
  + shape('M-3.4 -76 V-88 Q-4 -97 3 -96 Q8 -93 4 -88 L3.4 -76 Z', wood, 2, dark) + line('M-3 -80 h-6 M3 -84 h6', 2.4, dark);
/* A bow from the paw along x. */
export const BOW = (len = 80) => `<path d="M2 3.6 H${len - 3}" stroke="#2a2024" stroke-width="4"/><path d="M2 3.6 H${len - 3}" stroke="#fffdf6" stroke-width="2.4"/>` + line(`M-4 -1.5 Q${len / 2} 2 ${len} -1.5 l-3 5`, 3.4, '#6b3218') + shape('M0 0 h9 v5 h-9 Z', INK, 0);

/* Bowing: which way and how far along the bow, a stroke a note, longer for longer notes. */
export const stroke = (m) => { const far = Math.min(1, 0.45 + m.len * 0.9) * m.on; const way = m.n % 2 ? 1 : -1; return 0.5 + way * far * (ease(m.p) - 0.5); };
export function bowed({ at, turn, from, to }) {
  const a = (turn * Math.PI) / 180;
  return (m) => { const d = mix(from, to, stroke(m)); return [at[0] - d * Math.cos(a), at[1] - d * Math.sin(a), turn]; };
}
export const mixp = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
/* Swaying with the beat: over and back in two beats, more when it's loud. */
export const sway = (m, most, off = 0) => Math.sin(Math.PI * (m.beat + off)) * most * (0.4 + 0.6 * m.loud) * m.on;

/* A finger: up off its key before some notes, and down on it as each one starts. */
export const finger = (m, k) => 5 * clamp(0.35 + dice(m.n, k)) * ease(m.p * 1.6) * m.on;
/* A valve: down for some notes and up for others, and never the same two notes running. */
export const valve = (m, i) => ((Math.floor(dice(Math.floor(m.n / 2), 9) * 3) + (m.n % 2) + i) % 3 === 0 || dice(m.n, i) > 0.75 ? m.on : 0);
/* A trombone's slide: out for one note and in for the next, how far by the note. 0 to 1. */
export const slide = (m) => (m.n % 2 ? 0.6 + 0.4 * dice(m.n, 6) : 0.35 * dice(m.n, 6)) * m.on;
/* What's held to the mouth going with the beat: up on it, and down again before the next. 0 to 1. */
export const lilt = (m) => (1 - ease((m.beat % 1) * 1.3)) * (m.pulse || 0) * m.on;
export const TRUMPET = (L) => tube(`M4 0 H${L}`, 4.5, GOLD, GOLD_D) + tube(`M22 0 Q16 0 16 6 Q16 13 23 13 H50 Q57 13 57 6 Q57 0 50 0`, 4, GOLD, GOLD_D)
  + shape(`M${L - 16} -3 Q${L - 5} -4 ${L} -17 Q${L + 4} 0 ${L} 17 Q${L - 5} 4 ${L - 16} 3 Z`, GOLD, 2.2, GOLD_D) + `<ellipse cx="${L}" cy="0" rx="3.6" ry="16" fill="#a87420"/>`
  + [0, 1, 2].map((i) => `<g data-bit="v${i}"><path d="M${31 + i * 7} -4 V-10" stroke="${GOLD_D}" stroke-width="2.4"/><circle cx="${31 + i * 7}" cy="-10.5" r="2.6" fill="#fffdf6" stroke="${GOLD_D}" stroke-width="1"/></g>`
    + shape(`M${28.5 + i * 7} -5 h5 v21 h-5 Z`, '#f5d480', 1.4, GOLD_D)).join('')
  + shape('M-3 -4.5 Q3 -3 6 -1.6 V1.6 Q3 3 -3 4.5 Z', SILVER, 1.6, SILVER_D);
export const pipe = (body, ink, bell, keysOf, len = 78) => shape(`M-4 0 L-5 ${len - 12} Q-6 ${len - 5} -${bell} ${len} H${bell} Q6 ${len - 5} 5 ${len - 12} L4 0 Z`, body, 2, ink)
  + `<path d="M-1.6 6 V${len - 14}" stroke="#fff" stroke-width="1.8" opacity=".3"/>` + shape('M-2.6 -6 H2.6 L3.4 4 H-3.4 Z', keysOf, 1, ink)
  + [16, 25, 34, 44, 53, 61].filter((y) => y < len - 12).map((y) => `<circle cx="1" cy="${y}" r="2.7" fill="${SILVER}" stroke="${SILVER_D}" stroke-width=".9"/>`).join('')
  + `<path d="M-4.6 ${len - 12} H4.6" stroke="${SILVER}" stroke-width="2.4"/>`;
export const drum = (cx, cy, rx, h, side, rim, head = '#fbf6e8') => shape(`M${cx - rx} ${cy} V${cy + h} Q${cx} ${cy + h + rx * 0.5} ${cx + rx} ${cy + h} V${cy} Z`, side, 2.4)
  + line(`M${cx - rx} ${cy + h} Q${cx} ${cy + h + rx * 0.5} ${cx + rx} ${cy + h}`, 4, rim) + `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${rx * 0.28}" fill="${head}" stroke="${rim}" stroke-width="4"/>`;
export const STICK = line('M-6 0 H27', 4.6, INK) + line('M-6 0 H27', 2.8, '#e9c68f') + '<circle cx="28" cy="0" r="3" fill="#e9c68f" stroke="#2a2024" stroke-width="1"/>';
export const MALLET = line('M-6 0 H27', 4.4, INK) + line('M-6 0 H27', 2.6, '#e9c68f') + `<circle cx="30" cy="0" r="6" fill="#fffdf6" stroke="${INK}" stroke-width="1.8"/>`;
/* A paw that strikes: on its spot as the note starts, up between notes. down, up: [x, y, turn]. */
export const strike = (m, mine, down, up) => mixp(down, up, mine ? clamp(Math.min(m.since / 0.16, m.next / 0.1)) * m.on * 0.85 + (1 - m.on) * 0.3 : 0.55);
/* Which bar of a xylophone a hand is over, a new one each time it strikes: 0 to 1. */
export const bar = (m, k) => dice(Math.floor((m.n + k) / 2), 7 + k);
/* A xylophone from the audience's side: the long low bars at the player's left, our right. */
export const BARS = (x, y, wide, tall, n = 11) => Array.from({ length: n }, (_, i) => {
  const w = wide / n, h = tall * (0.62 + (0.38 * i) / (n - 1));
  return `<rect x="${f(x + i * w + w * 0.08)}" y="${f(y - h / 2)}" width="${f(w * 0.84)}" height="${f(h)}" rx="${f(w * 0.2)}" fill="${i % 2 ? '#a3522c' : '#b5643a'}" stroke="#4a1f0e" stroke-width="1.4"/>`;
}).join('') + line(`M${x + 2} ${f(y - tall * 0.17)} L${x + wide - 2} ${f(y - tall * 0.27)} M${x + 2} ${f(y + tall * 0.17)} L${x + wide - 2} ${f(y + tall * 0.27)}`, 1.4, '#f1dfc0', 'opacity=".7"');
export const shiver = (m, mine = true) => (mine ? Math.sin(m.since * 60) * clamp(1 - m.since / 0.3) * m.on : 0);
export const CYMBAL = `<ellipse cx="0" cy="0" rx="14" ry="37" fill="${GOLD}" stroke="${GOLD_D}" stroke-width="2.2"/><ellipse cx="1" cy="0" rx="6" ry="13" fill="#f7dc93" stroke="${GOLD_D}" stroke-width="1"/><path d="M-7 -22 Q-11 0 -7 22" stroke="#fff" stroke-width="1.8" fill="none" opacity=".6"/>`;

export const NECK = (x1, y1, x2, y2, wood = '#6b3a1e') => line(`M${x1} ${y1} L${x2} ${y2}`, 11, INK) + line(`M${x1} ${y1} L${x2} ${y2}`, 7.4, wood) + line(`M${x1} ${y1} L${x2} ${y2}`, 2.4, '#efe9dc', 'opacity=".7" stroke-dasharray="1 5"');
export const PEGS = (x, y) => shape(`M${x - 8} ${y + 2} L${x + 8} ${y - 13} L${x + 15} ${y - 5} L${x} ${y + 9} Z`, '#8a4f2a', 2) + line(`M${x + 1} ${y - 7} l-4 -4 M${x + 9} ${y + 3} l4 4`, 2.6, SILVER);
