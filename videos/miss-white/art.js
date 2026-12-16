/* Miss White: the drawings. The night street behind Kyle (1600 x 900, the moon, stars, houses
   and the lamppost), the four pictures (one for each line: Miss White, the moon, the ghost, the
   lamppost), the say and think signs, and the ghost who eats his toast halfway up the lamppost.
   All SVG markup; player.css moves things. */
(function (root) {
  'use strict';

  const INK = '#2b2340';
  const ORDER = ['white', 'moon', 'ghost', 'post'];
  const NAMES = { white: 'Miss White', moon: 'Moon', ghost: 'Ghost', post: 'Lamppost' };

  // a steady scatter of stars (the same every time)
  function stars() {
    let s = 7, out = '';
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 70; i++) {
      const x = rnd() * 1600, y = rnd() * 560, r = 1.2 + rnd() * 2.6, d = (rnd() * 4).toFixed(2);
      out += `<circle class="tw" cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" fill="#fff" style="animation-delay:-${d}s"/>`;
    }
    for (const [x, y] of [[860, 70], [1290, 190], [520, 120], [1500, 60]]) {
      out += `<path class="tw big" d="M${x} ${y - 14} L${x + 4} ${y - 4} L${x + 14} ${y} L${x + 4} ${y + 4} L${x} ${y + 14} L${x - 4} ${y + 4} L${x - 14} ${y} L${x - 4} ${y - 4} Z" fill="#fff6c2"/>`;
    }
    return out;
  }

  function house(x, w, h, roof, body, lit) {
    const y = 790 - h;
    let win = '';
    for (const [wx, wy, on] of lit) {
      win += `<rect x="${x + wx}" y="${y + wy}" width="34" height="40" rx="4" fill="${on ? '#ffd66b' : '#2a3270'}"/>` +
        `<path d="M${x + wx + 17} ${y + wy} v40 M${x + wx} ${y + wy + 20} h34" stroke="${on ? '#d9a93a' : '#1d2457'}" stroke-width="3"/>`;
    }
    return `<path d="M${x - 12} ${y} L${x + w / 2} ${y - roof} L${x + w + 12} ${y} Z" fill="#1a1f4d"/>` +
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${body}"/>${win}`;
  }

  function scene() {
    return `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs>
    <linearGradient id="mw-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1238"/><stop offset=".6" stop-color="#1f2a68"/><stop offset="1" stop-color="#3a3f88"/></linearGradient>
    <radialGradient id="mw-halo"><stop offset="0" stop-color="#fff6c2" stop-opacity=".55"/><stop offset="1" stop-color="#fff6c2" stop-opacity="0"/></radialGradient>
    <radialGradient id="mw-lamp"><stop offset="0" stop-color="#ffe38a" stop-opacity=".7"/><stop offset=".5" stop-color="#ffcf5a" stop-opacity=".18"/><stop offset="1" stop-color="#ffcf5a" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#mw-sky)"/>
  <g class="stars">${stars()}</g>
  <g class="moon" transform="translate(800 74)">
    <circle class="halo" r="120" fill="url(#mw-halo)"/>
    <circle r="54" fill="#fff3b8" stroke="#e9cf6a" stroke-width="5"/>
    <circle cx="-18" cy="-14" r="10" fill="#efdc8f"/><circle cx="20" cy="10" r="14" fill="#efdc8f"/><circle cx="-8" cy="26" r="6" fill="#efdc8f"/>
  </g>
  <g class="cloud c1" fill="#2e3878" opacity=".85" transform="translate(300 170)"><ellipse cx="0" cy="0" rx="90" ry="22"/><ellipse cx="-30" cy="-14" rx="44" ry="22"/><ellipse cx="34" cy="-10" rx="40" ry="20"/></g>
  <g class="houses">
    ${house(660, 220, 170, 90, '#252c66', [[30, 40, 1], [150, 40, 0], [90, 110, 0]])}
    ${house(900, 170, 230, 80, '#20275c', [[24, 50, 0], [110, 50, 1], [24, 140, 1], [110, 140, 0]])}
    <g class="fright">${house(1100, 250, 200, 110, '#2b3372', [[40, 50, 0], [170, 50, 0], [105, 120, 0]])}
      <g class="her" transform="translate(1140 640)"><rect width="34" height="40" rx="4" fill="#ffd66b"/><circle cx="17" cy="16" r="8" fill="#3a2e55"/><path d="M8 40 v-12 l-5 -9 M26 40 v-12 l5 -9" stroke="#3a2e55" stroke-width="4" stroke-linecap="round" fill="none"/></g>
    </g>
    ${house(1390, 200, 160, 80, '#232a62', [[30, 40, 1], [130, 40, 0]])}
    ${house(380, 200, 140, 70, '#20275c', [[30, 34, 0], [130, 34, 1]])}
  </g>
  <rect y="790" width="1600" height="110" fill="#262c57"/>
  <rect y="790" width="1600" height="14" fill="#353c70"/>
  <path d="M0 850 H1600" stroke="#323a6c" stroke-width="4" stroke-dasharray="60 40"/>
  <g class="lamp" transform="translate(72 0)">
    <circle class="glow" cx="0" cy="214" r="170" fill="url(#mw-lamp)"/>
    <rect x="-9" y="250" width="18" height="560" rx="6" fill="#1b1f3e"/>
    <rect x="-20" y="790" width="40" height="22" rx="6" fill="#1b1f3e"/>
    <path d="M-30 250 H30 L18 236 H-18 Z" fill="#1b1f3e"/>
    <path d="M-26 236 L-20 186 H20 L26 236 Z" fill="#ffe38a" stroke="#1b1f3e" stroke-width="7" stroke-linejoin="round"/>
    <path d="M-30 188 L0 160 L30 188 Z" fill="#1b1f3e"/><circle cx="0" cy="156" r="7" fill="#1b1f3e"/>
  </g>
</svg>`;
  }

  // ---- the four pictures, 100 x 100
  const PICS = {
    white: `<svg viewBox="0 0 100 100" aria-hidden="true">
  <path d="M24 100 C24 74 36 66 50 66 C64 66 76 74 76 100 Z" fill="#8fc6ff" stroke="${INK}" stroke-width="4"/>
  <path d="M40 68 L50 80 L60 68" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
  <circle cx="50" cy="20" r="11" fill="#fff" stroke="${INK}" stroke-width="4"/>
  <path d="M30 46 C26 26 38 22 50 22 C62 22 74 26 70 46 C72 54 66 60 62 58 L38 58 C34 60 28 54 30 46Z" fill="#fff" stroke="${INK}" stroke-width="4"/>
  <ellipse cx="50" cy="46" rx="16" ry="18" fill="#ffd9c2" stroke="${INK}" stroke-width="4"/>
  <circle cx="43" cy="42" r="4.2" fill="#fff" stroke="${INK}" stroke-width="2.5"/><circle cx="57" cy="42" r="4.2" fill="#fff" stroke="${INK}" stroke-width="2.5"/>
  <circle cx="43" cy="42.5" r="1.8" fill="${INK}"/><circle cx="57" cy="42.5" r="1.8" fill="${INK}"/>
  <ellipse cx="50" cy="55" rx="4" ry="5" fill="#7a2335" stroke="${INK}" stroke-width="2.5"/>
  <path d="M38 34 l4 -2 M62 34 l-4 -2" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M14 34 l-6 -4 M13 44 h-8 M16 54 l-6 4 M86 34 l6 -4 M87 44 h8 M84 54 l6 4" stroke="#ff7a59" stroke-width="3.5" stroke-linecap="round"/>
</svg>`,
    moon: `<svg viewBox="0 0 100 100" aria-hidden="true">
  <path d="M62 12 A40 40 0 1 0 84 74 A32 32 0 1 1 62 12 Z" fill="#ffe27a" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M33 50 q4 4 8 0" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
  <path d="M38 64 q6 5 12 0" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
  <circle cx="30" cy="60" r="3.5" fill="#ffb3a0"/>
  <path d="M78 22 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5Z" fill="#ffe27a" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M88 48 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6Z" fill="#ffe27a" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
</svg>`,
    ghost: `<svg viewBox="0 0 100 100" aria-hidden="true">${ghost()}</svg>`,
    post: `<svg viewBox="0 0 100 100" aria-hidden="true">
  <circle cx="50" cy="24" r="22" fill="#ffe38a" opacity=".45"/>
  <rect x="45.5" y="38" width="9" height="56" rx="3" fill="#3d4a7a" stroke="${INK}" stroke-width="3.5"/>
  <rect x="36" y="90" width="28" height="8" rx="3" fill="#3d4a7a" stroke="${INK}" stroke-width="3.5"/>
  <path d="M38 38 H62 L57 32 H43 Z" fill="#3d4a7a" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
  <path d="M41 32 L38 14 H62 L59 32 Z" fill="#fff2a8" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
  <path d="M34 15 L50 4 L66 15 Z" fill="#3d4a7a" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
  <path d="M24 22 h-8 M27 10 l-6 -5 M76 22 h8 M73 10 l6 -5" stroke="#ffc93c" stroke-width="3.5" stroke-linecap="round"/>
</svg>`,
  };

  // the ghost with his toast (a bite out of it)
  function ghost() {
    return `<path d="M24 92 V48 C24 26 36 14 52 14 C68 14 80 26 80 48 V92 L71 84 L62 92 L53 84 L44 92 L35 84 Z" fill="#fff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <ellipse cx="43" cy="44" rx="4.5" ry="6.5" fill="${INK}"/><ellipse cx="61" cy="44" rx="4.5" ry="6.5" fill="${INK}"/>
  <ellipse cx="52" cy="58" rx="5" ry="4" fill="${INK}"/>
  <g transform="translate(14 54) rotate(-14)"><path d="M2 8 C0 0 8 -4 12 0 C16 -4 24 0 22 8 V30 H2 Z" fill="#e8a65a" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M6 10 C6 6 10 4 12 6 C14 4 18 6 18 10 V26 H6 Z" fill="#ffd894"/><circle cx="22" cy="6" r="5" fill="#fff"/></g>
  <path d="M82 64 c6 -2 8 -8 6 -12" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`;
  }

  // ---- the say and think signs
  const SAY = `<svg viewBox="0 0 100 100" aria-hidden="true">
  <path d="M14 18 H86 a8 8 0 0 1 8 8 V64 a8 8 0 0 1 -8 8 H44 L26 88 L30 72 H14 a8 8 0 0 1 -8 -8 V26 a8 8 0 0 1 8 -8Z" fill="#fff" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
  <path d="M30 38 Q50 34 70 38 Q66 62 50 62 Q34 62 30 38Z" fill="#7a2335" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
  <path d="M33 39 Q50 36 67 39 L66 44 Q50 41 34 44Z" fill="#fff"/>
  <path d="M40 56 Q50 50 60 56 Q56 61 50 61 Q44 61 40 56Z" fill="#ff7a8a"/>
</svg>`;
  const THINK = `<svg viewBox="0 0 100 100" aria-hidden="true">
  <path d="M26 66 C10 66 8 48 20 44 C14 30 30 20 40 26 C44 14 62 14 66 26 C78 20 94 30 86 44 C98 50 92 68 78 66 C74 76 58 76 54 70 C46 78 30 76 26 66Z" fill="#fff" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
  <circle cx="22" cy="80" r="6" fill="#fff" stroke="${INK}" stroke-width="3.5"/><circle cx="12" cy="92" r="3.5" fill="#fff" stroke="${INK}" stroke-width="3"/>
  <path d="M34 48 C32 36 46 32 50 38 C56 30 70 36 68 46 C72 54 62 62 54 58 C50 64 38 62 38 56 C30 56 30 50 34 48Z" fill="#ffa9c6" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M42 44 q4 -4 8 0 M52 48 q4 4 8 -1 M44 52 q3 3 6 0" fill="none" stroke="#c45a86" stroke-width="2.5" stroke-linecap="round"/>
</svg>`;

  root.MissWhiteArt = { ORDER, NAMES, scene, pic: (k) => PICS[k], ghost: () => `<svg viewBox="0 0 100 100" aria-hidden="true">${ghost()}</svg>`, SAY, THINK };
})(typeof window !== 'undefined' ? window : globalThis);
