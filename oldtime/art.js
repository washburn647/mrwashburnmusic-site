/* The jam's five instruments, held the way the avatar shop's things are (musician-maker/
   wardrobe.js HOLDS): front is the instrument on the body, l and r the arms posed on it
   (s shoulder, e elbow, p paw; held: what the paw holds). avatar.js draws them with opts.held;
   jam.css plays them. Drawn on the avatar's 200 × 220 frame; the bass and the fiddle's bow
   reach past it, so the jam's avatars get a bigger viewBox (VIEW). l and r are as you look at
   it: the animal's own right paw is l. Fixed markup only. */

export const VIEW = '-34 -46 268 270';

const at = (x, y, a, inner, s = 1) => `<g transform="translate(${x} ${y})${a ? ` rotate(${a})` : ''}${s !== 1 ? ` scale(${s})` : ''}">${inner}</g>`;
const mirror = (d) => `${d}<g transform="scale(-1 1)">${d}</g>`;
const lines = (list, stroke, w) => `<path d="${list.join(' ')}" stroke="${stroke}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;

/* ---------- fiddle: long way up, scroll at the top, the tail at 0,46 ---------- */
const FIDDLE_BODY = 'M0 -18 C9 -18 15 -14 15 -6 C15 0 12 3 11 4 C9 7 9 13 11 16 C13 18 18 22 18 30 C18 40 10 46 0 46 C-10 46 -18 40 -18 30 C-18 22 -13 18 -11 16 C-9 13 -9 7 -11 4 C-12 3 -15 0 -15 -6 C-15 -14 -9 -18 0 -18 Z';
const FIDDLE = `<path d="${FIDDLE_BODY}" fill="#b8572a" stroke="#6e2e12" stroke-width="2.6" stroke-linejoin="round"/>`
  + '<path d="M-14 26 Q-16 38 -6 43" stroke="#fff" stroke-width="2.4" fill="none" opacity=".3" stroke-linecap="round"/>'
  + mirror('<path d="M8 12 Q5 16 8 21 Q11 26 8 30" stroke="#3a1a0a" stroke-width="1.6" fill="none" stroke-linecap="round"/>')
  + '<path d="M-3.6 -54 H3.6 L4.2 12 H-4.2 Z" fill="#2a1d16"/>'
  + '<path d="M-4 -60 Q-6 -70 0 -72 Q6 -70 4 -60 Z" fill="#8a3a1c" stroke="#6e2e12" stroke-width="1.4"/><circle cy="-69" r="3.4" fill="#b8572a" stroke="#6e2e12" stroke-width="1.4"/>'
  + '<path d="M-4 -60 V-53 M4 -60 V-53" stroke="#6e2e12" stroke-width="1.4"/>'
  + lines(['M-4 -58 H-8.5', 'M-4 -55 H-8.5', 'M4 -57 H8.5', 'M4 -54 H8.5'], '#2a1d16', 2.4)
  + '<path d="M-4 26 H4 L3 41 H-3 Z" fill="#2a1d16"/>'
  + '<rect x="-7" y="21" width="14" height="2.6" rx="1" fill="#f3e6c4" stroke="#a8803a" stroke-width=".6"/>'
  + lines(['M-2.1 -53 V26', 'M-.7 -53 V26', 'M.7 -53 V26', 'M2.1 -53 V26'], '#f6efe0', 0.6)
  + '<path d="M-17 34 Q-14 44 -4 45 L-6 38 Z" fill="#2a1d16" opacity=".85"/>';

/* The bow, its frog in the paw at 0,0, the stick up from it. */
const BOW = '<path d="M-1 4 L1 4 L2.2 -116 L.4 -118 Z" fill="#5a3418"/>'
  + '<path d="M3.6 2 L4.6 -114" stroke="#f3efe6" stroke-width="1.5"/>'
  + '<rect x="-2.4" y="-6" width="8" height="12" rx="2" fill="#2a1d16"/><circle cx="1.6" cy="0" r="1.6" fill="#e8d9a8"/>'
  + '<path d="M.6 -119 L5.2 -116 L4.6 -112 Z" fill="#2a1d16"/>';

/* ---------- banjo: the neck up, the pot's middle at 0,18 ---------- */
const BANJO = '<rect x="-5" y="-96" width="10" height="96" fill="#4a2c1a"/><rect x="-4" y="-96" width="8" height="96" fill="#2e1c10"/>'
  + lines(['M-4 -86 H4', 'M-4 -77 H4', 'M-4 -69 H4', 'M-4 -61.5 H4', 'M-4 -54.5 H4', 'M-4 -48 H4', 'M-4 -42 H4', 'M-4 -36.5 H4', 'M-4 -31.5 H4'], '#cfc6b4', 0.9)
  + '<circle cx="5" cy="-58" r="2.6" fill="#f3efe6" stroke="#8d929c" stroke-width="1"/>'
  + '<path d="M-6 -96 L-9 -112 Q0 -118 9 -112 L6 -96 Z" fill="#2e1c10" stroke="#170d07" stroke-width="1.2"/>'
  + lines(['M-7 -101 H-11', 'M-8 -108 H-12', 'M7 -101 H11', 'M8 -108 H12'], '#8d929c', 1.6)
  + [[-12, -101], [-13, -108], [12, -101], [13, -108]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.4" ry="2.8" fill="#f3efe6" stroke="#8d929c" stroke-width=".9"/>`).join('')
  + '<circle cy="18" r="27" fill="#7a4626" stroke="#3e200e" stroke-width="2.6"/>'
  + '<circle cy="18" r="23.5" fill="#c9cdd4" stroke="#8d929c" stroke-width="1.4"/>'
  + '<circle cy="18" r="20.5" fill="#f4ecd8" stroke="#b7ab90" stroke-width="1.2"/>'
  + Array.from({ length: 16 }, (_, i) => { const a = (i * Math.PI) / 8; return `<circle cx="${(22 * Math.cos(a)).toFixed(1)}" cy="${(18 + 22 * Math.sin(a)).toFixed(1)}" r="1" fill="#7d8494"/>`; }).join('')
  + '<rect x="-6" y="26" width="12" height="2.6" rx="1" fill="#c9a26a" stroke="#7a5a2a" stroke-width=".6"/>'
  + '<path d="M-3 31 H3 L2 40 H-2 Z" fill="#9aa0aa" stroke="#6b717c" stroke-width=".8"/>'
  + lines(['M-2.4 -96 V32', 'M-.8 -96 V32', 'M.8 -96 V32', 'M2.4 -96 V32', 'M3.6 -58 V32'], '#fffaf0', 0.6)
  + '<path d="M-14 6 Q-17 18 -11 28" stroke="#fff" stroke-width="2.4" fill="none" opacity=".45" stroke-linecap="round"/>';

/* ---------- guitar: the neck up, the sound hole at 0,4 ---------- */
const GUITAR_BODY = 'M0 -30 C14 -30 22 -22 22 -10 C22 -2 17 2 17 6 C17 9 30 14 30 28 C30 46 16 56 0 56 C-16 56 -30 46 -30 28 C-30 14 -17 9 -17 6 C-17 2 -22 -2 -22 -10 C-22 -22 -14 -30 0 -30 Z';
const GUITAR = '<rect x="-5" y="-100" width="10" height="80" fill="#4a2c1a"/><rect x="-4" y="-100" width="8" height="80" fill="#2e1c10"/>'
  + lines(['M-4 -90 H4', 'M-4 -81 H4', 'M-4 -73 H4', 'M-4 -65.5 H4', 'M-4 -58.5 H4', 'M-4 -52 H4', 'M-4 -46 H4', 'M-4 -40.5 H4', 'M-4 -35.5 H4'], '#cfc6b4', 0.9)
  + '<path d="M-6 -100 L-9 -118 Q0 -123 9 -118 L6 -100 Z" fill="#2e1c10" stroke="#170d07" stroke-width="1.2"/>'
  + lines(['M-7 -104 H-11', 'M-7.6 -109 H-11.6', 'M-8.2 -114 H-12.2', 'M7 -104 H11', 'M7.6 -109 H11.6', 'M8.2 -114 H12.2'], '#c9a24a', 1.6)
  + `<path d="${GUITAR_BODY}" fill="#e3b268" stroke="#7a4a1e" stroke-width="2.6" stroke-linejoin="round"/>`
  + `<path d="${GUITAR_BODY}" fill="none" stroke="#a8622a" stroke-width="5" opacity=".45" transform="scale(.9) translate(0 2.4)"/>`
  + '<path d="M9 8 Q18 14 16 26 Q8 24 5 14 Z" fill="#5a2e18" opacity=".85"/>'
  + '<circle cy="4" r="11" fill="none" stroke="#5a3418" stroke-width="1.6"/><circle cy="4" r="8.6" fill="#2a1a10"/>'
  + '<rect x="-4" y="-30" width="8" height="26" fill="#2e1c10"/>'
  + '<rect x="-11" y="36" width="22" height="5" rx="2.4" fill="#3a2214"/><path d="M-8 38.5 H8" stroke="#f3e6c4" stroke-width="1.1"/>'
  + lines(['M-3.2 -100 V38', 'M-1.9 -100 V38', 'M-.6 -100 V38', 'M.6 -100 V38', 'M1.9 -100 V38', 'M3.2 -100 V38'], '#fff7e0', 0.55)
  + '<path d="M-26 24 Q-27 40 -14 50" stroke="#fff" stroke-width="3" fill="none" opacity=".3" stroke-linecap="round"/>';

/* ---------- upright bass: the neck up, the bridge at 0,48 ---------- */
const BASS_BODY = 'M0 -52 C22 -52 34 -40 34 -22 C34 -10 26 -4 26 4 C26 12 42 20 42 44 C42 70 24 84 0 84 C-24 84 -42 70 -42 44 C-42 20 -26 12 -26 4 C-26 -4 -34 -10 -34 -22 C-34 -40 -22 -52 0 -52 Z';
const BASS = '<path d="M0 82 V104" stroke="#8d929c" stroke-width="3.4" stroke-linecap="round"/>'
  + `<path d="${BASS_BODY}" fill="#8c4a22" stroke="#4e230c" stroke-width="2.8" stroke-linejoin="round"/>`
  + '<path d="M-36 30 Q-40 58 -18 76" stroke="#fff" stroke-width="3.4" fill="none" opacity=".25" stroke-linecap="round"/>'
  + mirror('<path d="M14 10 Q9 18 14 28 Q19 38 14 46" stroke="#2a1206" stroke-width="2.2" fill="none" stroke-linecap="round"/>')
  + '<path d="M-5 -150 H5 L7.6 30 H-7.6 Z" fill="#241811"/>'
  + '<path d="M-6 -150 Q-9 -164 0 -170 Q9 -164 6 -150 Z" fill="#6e3818" stroke="#4e230c" stroke-width="1.6"/><circle cy="-168" r="4.6" fill="#8c4a22" stroke="#4e230c" stroke-width="1.6"/>'
  + lines(['M-6 -158 H-12', 'M-6 -152 H-12', 'M6 -158 H12', 'M6 -152 H12'], '#c9a24a', 2)
  + [[-13, -158], [-13, -152], [13, -158], [13, -152]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4" fill="#e5b93a" stroke="#a8800f" stroke-width=".8"/>`).join('')
  + '<path d="M-12 46 Q0 41 12 46 L11 50 H-11 Z" fill="#f3e6c4" stroke="#a8803a" stroke-width=".8"/>'
  + '<path d="M-5.5 54 H5.5 L4 80 H-4 Z" fill="#241811"/>'
  + lines(['M-3.6 -150 V56', 'M-1.2 -150 V56', 'M1.2 -150 V56', 'M3.6 -150 V56'], '#e9dcc0', 0.9);

/* ---------- hammered dulcimer: a trapezoid in front, its long side nearest, strings across ---------- */
const HAMMERED = (() => {
  const edge = (y) => { const t = (y - 168) / 37; return [56 - 26 * t, 144 + 26 * t]; };   // the soundboard's sides at height y
  const strings = [];
  for (let y = 172; y <= 203; y += 3.1) { const [a, b] = edge(y); strings.push(`M${(a + 3).toFixed(1)} ${y.toFixed(1)} H${(b - 3).toFixed(1)}`); }
  return '<path d="M50 164 H150 L180 209 H20 Z" fill="#8a4f24" stroke="#4e2a10" stroke-width="2.6" stroke-linejoin="round"/>'
    + '<path d="M56 168 H144 L170 205 H30 Z" fill="#e2b574"/>'
    + '<circle cx="78" cy="185" r="6" fill="none" stroke="#7a4a1e" stroke-width="1.6"/><circle cx="78" cy="185" r="3" fill="#5e3416"/>'
    + '<circle cx="124" cy="193" r="5" fill="none" stroke="#7a4a1e" stroke-width="1.6"/><circle cx="124" cy="193" r="2.4" fill="#5e3416"/>'
    + lines(strings, '#fffaf0', 0.7)
    + lines(['M70 168 L60 205', 'M118 168 L126 205'], '#5e3416', 2.2)
    + lines(['M70 168 L60 205', 'M118 168 L126 205'], '#f3e6c4', 1)
    + '<path d="M48 166 H152" stroke="#fff" stroke-width="2" opacity=".35" stroke-linecap="round"/>';
})();
/* A hammer, held at 0,0, its head down at 0,22. */
const HAMMER = '<path d="M0 -3 L0 20" stroke="#4a2c1a" stroke-width="3.4" stroke-linecap="round"/><path d="M0 -3 L0 20" stroke="#c9945a" stroke-width="1.8" stroke-linecap="round"/>'
  + '<rect x="-4" y="19" width="8" height="5" rx="2" fill="#f3e6c4" stroke="#4a2c1a" stroke-width="1"/>';
const PICK = '<path d="M-1 -3 Q5 -6 8 -2 Q6 3 0 6 Q-3 1 -1 -3 Z" fill="#e05a5a" stroke="#9e2f2b" stroke-width=".8"/>';

/* Where each instrument sits on the body, and each arm on it. */
export const HELD = {
  fiddle: {
    play: 'bow', front: at(145.3, 147.7, 70.9, FIDDLE, 0.95),
    l: { s: [64, 158], e: [62, 192], p: [103, 194], held: at(103, 194, 30, BOW), k: -30 },
    r: { s: [136, 158], e: [166, 172], p: [181, 135], k: -120, still: true },
  },
  banjo: {
    play: 'frail', front: at(94, 180, 58, BANJO),
    l: { s: [66, 160], e: [52, 182], p: [91, 182], k: 40, moves: { up: -6, upf: -75 } },
    r: { s: [134, 158], e: [166, 170], p: [153, 143], k: -150, still: true },
  },
  guitar: {
    play: 'strum', front: at(92, 190, 60, GUITAR, 0.95),
    l: { s: [66, 160], e: [52, 184], p: [89, 191], held: at(89, 191, 20, PICK), moves: { up: -6, upf: -75 } },
    r: { s: [134, 158], e: [166, 174], p: [168, 146], k: -150, still: true },
  },
  bass: {
    play: 'pluck', front: at(133.4, 141.2, 18, BASS, 0.8),
    l: { s: [66, 158], e: [94, 186], p: [128, 157], k: -20 },
    r: { s: [136, 158], e: [158, 130], p: [148, 96], k: -100, layer: 'top', still: true },
  },
  dulcimer: {
    play: 'hammer', front: HAMMERED,
    l: { s: [64, 158], e: [50, 178], p: [80, 174], held: at(80, 174, -18, HAMMER), k: 0 },
    r: { s: [136, 158], e: [150, 178], p: [120, 174], held: at(120, 174, 18, HAMMER), k: 180 },
  },
};
