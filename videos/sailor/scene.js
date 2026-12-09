/* A Sailor Went to Sea: the drawings. The sky and the sea behind the ship, the ship's deck Kyle
   stands on, the five motions' pictures, and the pictures on the choice buttons. All SVG markup,
   1600 x 900 for the scene; player.css moves the clouds, gulls, waves and boat. */
(function (root) {
  'use strict';

  /* A wave band: a long wavy strip, twice as wide as the stage, that slides along and repeats. */
  function band(y, amp, len, fill, cls) {
    let d = `M0 ${y}`;
    for (let x = 0; x < 3200; x += len) d += ` q${len / 4} ${-amp} ${len / 2} 0 t${len / 2} 0`;
    d += ' V900 H0 Z';
    return `<path class="${cls}" d="${d}" fill="${fill}"/>`;
  }
  const cloud = (x, y, s, cls) => `<g class="cloud ${cls}" transform="translate(${x} ${y}) scale(${s})"><g fill="#fff">
    <ellipse cx="0" cy="0" rx="70" ry="34"/><ellipse cx="-58" cy="12" rx="48" ry="26"/><ellipse cx="62" cy="10" rx="52" ry="28"/><ellipse cx="10" cy="-26" rx="44" ry="34"/></g>
    <ellipse cx="0" cy="22" rx="110" ry="12" fill="#e4f3fb"/></g>`;
  const gull = (cls) => `<g class="gull ${cls}"><path class="wings" d="M-28 0 q14 -16 28 0 q14 -16 28 0" fill="none" stroke="#38424a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>`;

  function sky() {
    const rays = Array.from({ length: 12 }, (_, i) => `<rect x="-6" y="-128" width="12" height="38" rx="6" fill="#ffd54a" transform="rotate(${i * 30})"/>`).join('');
    return `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs>
    <linearGradient id="sw-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5cc4f5"/><stop offset=".55" stop-color="#a8e2fb"/><stop offset="1" stop-color="#dff6ff"/></linearGradient>
    <linearGradient id="sw-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a8fd4"/><stop offset="1" stop-color="#0f4f8c"/></linearGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#sw-sky)"/>
  <g transform="translate(1390 140)"><g class="rays">${rays}</g><circle r="74" fill="#ffd54a"/><circle r="74" fill="none" stroke="#ffb300" stroke-width="6"/>
    <circle cx="-24" cy="-10" r="7" fill="#7a4a00"/><circle cx="24" cy="-10" r="7" fill="#7a4a00"/><path d="M-28 18 q28 26 56 0" fill="none" stroke="#7a4a00" stroke-width="7" stroke-linecap="round"/></g>
  ${cloud(260, 120, 1, 'c1')}${cloud(900, 80, 0.8, 'c2')}${cloud(1250, 250, 0.6, 'c3')}
  <g class="gulls">${gull('g1')}${gull('g2')}${gull('g3')}</g>
  <g transform="translate(0 0)">
    <path d="M980 452 q70 -70 150 -40 q50 -40 110 10 q40 10 60 30 Z" fill="#4f9a4a"/>
    <path d="M1100 420 q10 -60 -6 -110" fill="none" stroke="#7a5230" stroke-width="10" stroke-linecap="round"/>
    <g transform="translate(1094 312)" fill="#3f8f3a"><path d="M0 0 q-50 -10 -80 26 q40 -10 80 -26z"/><path d="M0 0 q50 -14 82 20 q-44 -8 -82 -20z"/><path d="M0 0 q-20 -40 -64 -46 q30 20 64 46z"/><path d="M0 0 q24 -44 70 -40 q-36 14 -70 40z"/></g>
  </g>
  <g transform="translate(1500 300)">
    <path d="M-26 160 L-16 0 H16 L26 160 Z" fill="#fff"/><path d="M-23 120 H23 L24.5 140 H-24.5 Z M-20 70 H20 L21.5 92 H-21.5 Z M-17 20 H17 L18.5 44 H-18.5 Z" fill="#e53935"/>
    <rect x="-22" y="-22" width="44" height="24" fill="#ffe082" stroke="#37474f" stroke-width="5"/><path d="M-28 -22 L0 -46 L28 -22 Z" fill="#e53935" stroke="#37474f" stroke-width="5" stroke-linejoin="round"/>
    <path class="beam" d="M0 -10 L-150 -40 L-150 20 Z" fill="#fff59d" opacity=".55"/>
  </g>
  <rect y="440" width="1600" height="460" fill="url(#sw-sea)"/>
  <g class="wv w1">${band(452, 10, 160, '#3aa0e0', 'b')}</g>
  <g class="boat"><g transform="translate(700 470)">
    <path d="M-60 0 H60 L44 22 H-44 Z" fill="#8d5a32"/><rect x="-3" y="-96" width="6" height="96" fill="#5d3b1f"/>
    <path d="M3 -92 L56 -8 H3 Z" fill="#fff"/><path d="M-3 -80 L-44 -8 H-3 Z" fill="#ffcc80"/><path d="M3 -96 L26 -88 L3 -80 Z" fill="#e53935"/></g></g>
  <g class="wv w2">${band(500, 14, 220, '#2b88cc', 'b')}</g>
  <g class="wv w3">${band(560, 18, 300, '#2077bb', 'b')}</g>
</svg>`;
  }

  /* The ship: its rail behind Kyle, the deck he stands on, a life ring and a flag. */
  function deck() {
    const posts = Array.from({ length: 15 }, (_, i) => `<rect x="${i * 116 - 6}" y="560" width="22" height="200" rx="5" fill="#8a4f24"/>`).join('');
    const balus = Array.from({ length: 56 }, (_, i) => `<rect x="${i * 29 + 6}" y="600" width="8" height="160" fill="#b06a33"/>`).join('');
    const planks = Array.from({ length: 6 }, (_, i) => `<path d="M0 ${770 + i * 24 + i * i * 2} H1600" stroke="#7a4420" stroke-width="3"/>`).join('');
    return `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  ${balus}${posts}
  <rect x="-20" y="548" width="1640" height="30" rx="12" fill="#a35f2c"/><rect x="-20" y="548" width="1640" height="10" rx="5" fill="#c98448"/>
  <rect y="752" width="1600" height="148" fill="#c78a4f"/><rect y="752" width="1600" height="14" fill="#e0a868"/>
  ${planks}
  <g transform="translate(70 640)"><circle r="62" fill="none" stroke="#fff" stroke-width="30"/>
    <circle r="62" fill="none" stroke="#e53935" stroke-width="30" stroke-dasharray="48.7 48.7"/><circle r="77" fill="none" stroke="#b0bec5" stroke-width="3"/><circle r="47" fill="none" stroke="#b0bec5" stroke-width="3"/></g>
  <g transform="translate(1540 160)"><rect x="-8" y="0" width="16" height="420" fill="#6d4423"/><circle cy="-6" r="14" fill="#ffca28"/>
    <path class="flag" d="M8 8 q60 -14 110 8 q-50 22 -110 46 Z" fill="#e53935"/></g>
</svg>`;
  }

  /* The five motions, 100 x 100 each: sea (a hand at the brow, looking out), chop (one hand on
     the other), knee (hands on the knees), tap (a foot tapping) and uchiwa (a round fan). */
  const SKIN = '#f2c09a', INK = '#2b2b2b', SHIRT = '#5b4a6e';
  const MOTION = {
    sea: `<circle cx="50" cy="56" r="30" fill="${SKIN}" stroke="${INK}" stroke-width="4"/><circle cx="40" cy="58" r="4.5" fill="${INK}"/><circle cx="62" cy="58" r="4.5" fill="${INK}"/>
      <path d="M40 72 q10 7 20 0" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
      <path d="M14 40 q34 -14 70 -6 q6 2 4 8 q-36 -6 -70 8 q-8 -2 -4 -10z" fill="${SKIN}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M84 30 l10 -8 M88 40 l12 -2" stroke="#1e88e5" stroke-width="4" stroke-linecap="round"/>`,
    chop: `<path d="M10 66 q40 -10 80 0 q2 8 -6 10 q-34 -6 -68 0 q-8 -2 -6 -10z" fill="${SKIN}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M44 16 q10 -4 16 2 l6 44 q-8 6 -16 0z" fill="${SKIN}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M30 20 l-10 -8 M28 36 l-14 -2 M74 20 l10 -8 M76 36 l14 -2" stroke="#e53935" stroke-width="4" stroke-linecap="round"/>`,
    knee: `<path d="M28 8 v34 l-10 50 M72 8 v34 l10 50" fill="none" stroke="#8d6e4f" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
      <ellipse cx="28" cy="44" rx="14" ry="10" fill="${SKIN}" stroke="${INK}" stroke-width="4"/><ellipse cx="72" cy="44" rx="14" ry="10" fill="${SKIN}" stroke="${INK}" stroke-width="4"/>
      <path d="M8 30 l-4 -8 M92 30 l4 -8" stroke="#e53935" stroke-width="4" stroke-linecap="round"/>`,
    tap: `<path d="M36 6 v52" stroke="#8d6e4f" stroke-width="18" stroke-linecap="round"/>
      <path d="M24 56 h22 q30 0 36 18 q2 8 -8 8 h-50 q-6 0 -6 -8z" fill="#4e342e" stroke="${INK}" stroke-width="4" stroke-linejoin="round" transform="rotate(-12 30 70)"/>
      <path d="M12 92 h76" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path d="M76 44 l10 -10 M84 58 l14 -4" stroke="#e53935" stroke-width="4" stroke-linecap="round"/>`,
    uchiwa: `<path d="M50 54 v40" stroke="#8d5a32" stroke-width="9" stroke-linecap="round"/>
      <circle cx="50" cy="38" r="32" fill="#fff" stroke="${INK}" stroke-width="4"/>
      <path d="M50 38 L22 22 M50 38 L36 9 M50 38 V6 M50 38 L64 9 M50 38 L78 22 M50 38 L82 40 M50 38 L18 40" stroke="#ef9a9a" stroke-width="3"/>
      <circle cx="50" cy="38" r="14" fill="#e53935"/><path d="M12 64 q-8 -10 -2 -22 M88 64 q8 -10 2 -22" fill="none" stroke="#1e88e5" stroke-width="4" stroke-linecap="round"/>`,
  };
  const ORDER = ['sea', 'chop', 'knee', 'tap', 'uchiwa'];
  const motion = (id) => `<svg viewBox="0 0 100 100" aria-hidden="true">${MOTION[id]}</svg>`;

  /* The choice buttons' pictures. */
  const CHOICE = {
    // a speedboat zooming
    fast: `<svg viewBox="0 0 200 120" aria-hidden="true"><path d="M6 52 h34 M0 70 h40 M10 88 h30" stroke="#fff" stroke-width="7" stroke-linecap="round"/>
      <path d="M50 66 H182 q-6 26 -34 30 H70 q-14 0 -20 -30z" fill="#ffca28" stroke="#5d4300" stroke-width="5" stroke-linejoin="round"/>
      <path d="M92 66 l18 -26 h36 l14 26z" fill="#fff" stroke="#5d4300" stroke-width="5" stroke-linejoin="round"/><path d="M118 44 h22 l8 16 h-30z" fill="#81d4fa"/>
      <path d="M56 98 q20 10 40 0 q20 10 40 0 q20 10 40 0" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/></svg>`,
    // the motions all piled up at once
    jumble: `<svg viewBox="0 0 200 120" aria-hidden="true">
      ${[[18, 4, -14, 0], [98, 2, 12, 1], [58, 30, -4, 4], [8, 52, 10, 2], [108, 52, -10, 3]].map(([x, y, r, k]) => `<g transform="translate(${x} ${y}) rotate(${r} 37 37) scale(.74)"><circle cx="50" cy="50" r="50" fill="#fff" stroke="#4a148c" stroke-width="4"/>${MOTION[ORDER[k]]}</g>`).join('')}</svg>`,
    // the anchor: we're done sailing
    bye: `<svg viewBox="0 0 200 120" aria-hidden="true"><g transform="translate(100 12)" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">
      <circle cy="8" r="10"/><path d="M0 18 v82 M-26 36 h52 M-48 66 q8 34 48 34 q40 0 48 -34"/><path d="M-56 70 l8 -8 l8 10 M56 70 l-8 -8 l-8 10"/></g></svg>`,
  };

  root.SailorArt = { sky, deck, motion, ORDER, CHOICE };
})(typeof window !== 'undefined' ? window : globalThis);
