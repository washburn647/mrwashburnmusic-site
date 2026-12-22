/* Old Bald Eagle: the drawings. The sky and the lake (1600 x 900: four skies, from afternoon to
   night, faded one over the other as the eagles hatch), the branch and the nest, the twelve eggs
   (each with its own colour), an eaglet sitting in its shell and flying, and the old bald eagle
   himself, in his glasses. Each eaglet wears a scarf in its egg's colour, so it can be followed
   from the nest and back. All SVG markup; player.css and player.js move things. */
(function (root) {
  'use strict';

  const INK = '#3a2438';
  const COLORS = ['#ef5350', '#42a5f5', '#66bb6a', '#ffa726', '#ab47bc', '#26c6da', '#ec407a', '#9ccc65', '#ffca28', '#5c6bc0', '#ff7043', '#26a69a'];

  function rnd(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

  // ---- the sky and what's far away
  const SKIES = {
    day: ['#5fb4ea', '#a9dcf3', '#fff0c4', '#ffdc9a'],
    sunset: ['#5a55b0', '#d9709f', '#ff9a5c', '#ffd27a'],
    dusk: ['#1c2160', '#4d3a8c', '#a7558c', '#f08a5d'],
    night: ['#070c2c', '#141c50', '#2b3478', '#4a4a92'],
  };
  function sky(k) {
    const c = SKIES[k];
    return `<svg class="sky ${k}" viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="oe-${k}" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="${c[0]}"/><stop offset=".26" stop-color="${c[1]}"/><stop offset=".46" stop-color="${c[2]}"/><stop offset=".56" stop-color="${c[3]}"/></linearGradient></defs>` +
      `<rect width="1600" height="900" fill="url(#oe-${k})"/>${k === 'night' ? stars() : ''}</svg>`;
  }
  function stars() {
    const r = rnd(11); let out = '';
    for (let i = 0; i < 60; i++) out += `<circle class="tw" cx="${(r() * 1600).toFixed(0)}" cy="${(r() * 430).toFixed(0)}" r="${(1.3 + r() * 2.4).toFixed(1)}" fill="#fff" style="animation-delay:-${(r() * 4).toFixed(2)}s"/>`;
    return out;
  }
  const SUN = '<svg viewBox="0 0 200 200" aria-hidden="true"><defs><radialGradient id="oe-sun"><stop offset=".3" stop-color="#fff3b0" stop-opacity=".9"/><stop offset="1" stop-color="#ffb74d" stop-opacity="0"/></radialGradient></defs><circle cx="100" cy="100" r="100" fill="url(#oe-sun)"/><circle cx="100" cy="100" r="52" fill="#ffd54a" stroke="#ffb300" stroke-width="5"/><circle cx="82" cy="94" r="6" fill="#7a4a00"/><circle cx="118" cy="94" r="6" fill="#7a4a00"/><path d="M80 112q20 18 40 0" stroke="#7a4a00" stroke-width="6" fill="none" stroke-linecap="round"/></svg>';
  const MOON = '<svg viewBox="0 0 160 160" aria-hidden="true"><defs><radialGradient id="oe-moon"><stop offset=".4" stop-color="#fff6c2" stop-opacity=".6"/><stop offset="1" stop-color="#fff6c2" stop-opacity="0"/></radialGradient></defs><circle cx="80" cy="80" r="80" fill="url(#oe-moon)"/><path d="M98 38a44 44 0 1 0 22 62a36 36 0 0 1-22-62z" fill="#fff3b8" stroke="#e9cf6a" stroke-width="4" stroke-linejoin="round"/></svg>';
  const CLOUD = '<svg viewBox="0 0 220 90" aria-hidden="true"><path d="M40 78C12 78 8 48 34 44 30 20 66 12 80 30 92 4 138 6 142 36 168 22 196 38 188 58 206 62 204 78 184 78Z" fill="#fff" opacity=".85"/></svg>';

  /* Mountains, the lake and the pines: by day, and the same shapes by night (laid over, faded in). */
  function land(night) {
    const c = night ? { far: '#2a2f6b', snow: '#8d93cf', near: '#1f2558', lake: '#232b66', glint: '#5a63ad', pine: '#141a40', pine2: '#1a2150' }
      : { far: '#8fa6cf', snow: '#ffffff', near: '#6f8a9e', lake: '#6db7d8', glint: '#d9f3fb', pine: '#2f6b4f', pine2: '#3f8460' };
    const pine = (x, y, s, f) => `<path d="M${x} ${y - 150 * s}l${34 * s} ${58 * s}h${-16 * s}l${30 * s} ${46 * s}h${-18 * s}l${32 * s} ${50 * s}H${x - 62 * s}l${32 * s} ${-50 * s}h${-18 * s}l${30 * s} ${-46 * s}h${-16 * s}z" fill="${f}"/>`;
    let pines = ''; const r = rnd(5);
    for (let x = -20; x < 1640; x += 58) { const s = 0.62 + r() * 0.5; pines += pine(x, 640 + r() * 26, s, r() > .5 ? c.pine : c.pine2); }
    return `<svg class="land ${night ? 'dark' : ''}" viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true">
  <path d="M-10 500L120 380 210 440 340 330 470 450 560 400 690 500Z" fill="${c.far}"/><path d="M340 330l-46 39 24 14 22-12 26 20 26-16z" fill="${c.snow}"/><path d="M120 380l-34 31 30 6 22-8 20 8 0-13z" fill="${c.snow}"/>
  <path d="M960 500L1110 400 1200 446 1330 340 1470 440 1540 400 1620 470V500Z" fill="${c.far}"/><path d="M1330 340l-44 36 22 14 24-13 24 18 26-16z" fill="${c.snow}"/>
  <path d="M-10 505C200 452 420 470 620 505ZM1000 505C1200 466 1420 462 1620 500V505Z" fill="${c.near}"/>
  <rect x="-10" y="500" width="1620" height="410" fill="${c.lake}"/>
  <g stroke="${c.glint}" stroke-width="5" stroke-linecap="round" opacity=".7"><path d="M700 522h90M860 536h130M760 552h60M940 562h80M560 540h50M1120 526h60M1240 548h90M420 528h60"/></g>
  ${pines}<rect x="-10" y="630" width="1620" height="280" fill="${c.pine}"/></svg>`;
  }

  // ---- the branch Kyle stands on, and the nest in it: its back, and its front (the eggs between)
  const twig = (d, c, w) => `<path d="${d}" stroke="${INK}" stroke-width="${w + 4}" fill="none" stroke-linecap="round"/><path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
  function branch() {
    const leaf = (x, y, a, f) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M0 0C10 -20 40 -20 54 0 40 18 10 18 0 0Z" fill="${f}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
    return `<svg viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true">
  <path d="M-20 812C160 800 420 822 640 838 980 858 1320 838 1620 806V920H-20Z" fill="#8a5a3c" stroke="${INK}" stroke-width="6"/>
  <path d="M-20 830C200 818 420 842 640 858 980 878 1320 856 1620 826" stroke="#a87350" stroke-width="10" fill="none" stroke-linecap="round"/>
  <g stroke="#6d4329" stroke-width="5" fill="none" stroke-linecap="round"><path d="M30 868q120 -14 240 4M330 884q80 -8 170 6M90 892h110M1380 876q90 -14 190 -20"/><path d="M196 852q26 -12 52 2 -24 16 -52 -2z"/></g>
  ${leaf(6, 806, -34, '#7cb342')}${leaf(-6, 822, -80, '#9ccc65')}${leaf(446, 832, -58, '#7cb342')}${leaf(462, 836, -14, '#9ccc65')}
  ${leaf(1566, 812, -128, '#7cb342')}</svg>`;
  }
  const CX = 1024, TWIGS = ['#a9764c', '#c08a58', '#8f5f3a', '#d2a06c'];
  function nestBack() {
    return `<svg viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true"><ellipse cx="${CX}" cy="742" rx="484" ry="124" fill="#8f5f3a" stroke="${INK}" stroke-width="7"/><ellipse cx="${CX}" cy="750" rx="452" ry="104" fill="#5d3b25"/><ellipse cx="${CX}" cy="766" rx="440" ry="100" fill="#e3c48a"/><g stroke="#c9a263" stroke-width="6" stroke-linecap="round" fill="none"><path d="M700 700l70 -18M820 690l60 8M1000 676l70 6M1140 694l66 -12M1270 700l60 16M900 730l70 -8M1080 726l80 6M760 742l60 6M1240 742l70 -8"/></g></svg>`;
  }
  function nestFront() {
    const r = rnd(23); let t = '';
    for (let row = 0; row < 5; row++) for (let i = 0; i < 9; i++) {
      const w = 470 - row * 34, x0 = CX - w + (i * 2 * w) / 9 + r() * 24, x1 = x0 + 120 + r() * 90, sag = (x) => 758 + 60 * Math.sqrt(Math.max(0, 1 - ((x - CX) / 500) ** 2)) - 14 + row * 17;
      const a = Math.max(CX - w - 6, x0), b = Math.min(CX + w + 6, x1);
      t += twig(`M${a.toFixed(0)} ${(sag(a) + r() * 14 - 7).toFixed(0)}Q${((a + b) / 2).toFixed(0)} ${(sag((a + b) / 2) + r() * 22 - 6).toFixed(0)} ${b.toFixed(0)} ${(sag(b) + r() * 14 - 7).toFixed(0)}`, TWIGS[Math.floor(r() * 4)], 13);
    }
    return `<svg viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true"><path d="M${CX - 482} 742C${CX - 470} 850 ${CX - 260} 896 ${CX} 896 ${CX + 260} 896 ${CX + 470} 850 ${CX + 482} 742 ${CX + 420} 806 ${CX + 200} 816 ${CX} 816 ${CX - 200} 816 ${CX - 420} 806 ${CX - 482} 742Z" fill="#8f5f3a" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>${t}` +
      twig(`M${CX - 482} 748q-40 -8 -58 -40`, '#c08a58', 11) + twig(`M${CX + 470} 756q44 -4 66 -34`, '#a9764c', 11) + twig(`M${CX - 440} 812q-60 10 -84 -6`, '#a9764c', 11) + `</svg>`;
  }

  // ---- an egg (100 x 120). Its top comes off along the crack; the eaglet sits inside.
  const EGG = 'M50 6C76 6 94 46 94 72 94 100 74 114 50 114 26 114 6 100 6 72 6 46 24 6 50 6Z';
  const ZIG = '4 62 18 54 30 67 43 53 56 67 69 54 82 66 96 57';
  function marks(i) {
    const c = COLORS[i];
    return [
      `<g fill="${c}"><circle cx="34" cy="38" r="8"/><circle cx="62" cy="28" r="6"/><circle cx="68" cy="52" r="8"/><circle cx="24" cy="74" r="7"/><circle cx="48" cy="84" r="9"/><circle cx="76" cy="82" r="7"/></g>`,
      `<g stroke="${c}" stroke-width="9" fill="none"><path d="M0 42q12 -10 25 0t25 0 25 0 25 0M0 84q12 -10 25 0t25 0 25 0 25 0"/></g>`,
      `<g fill="${c}"><path d="M50 18l5 10 11 1-8 8 2 11-10-5-10 5 2-11-8-8 11-1zM26 70l4 8 9 1-6 6 1 9-8-4-8 4 1-9-6-6 9-1zM74 70l4 8 9 1-6 6 1 9-8-4-8 4 1-9-6-6 9-1z"/></g>`,
    ][i % 3];
  }
  function sit(i) {      // the eaglet from the front, in its shell
    const c = COLORS[i];
    return `<g class="chick"><path class="wl" d="M22 70C6 58 2 44 8 36 20 40 30 52 32 66Z" fill="#7a4a30" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path class="wr" d="M78 70C94 58 98 44 92 36 80 40 70 52 68 66Z" fill="#7a4a30" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` +
      `<path d="M24 114C18 80 28 62 50 62S82 80 76 114Z" fill="#8d5a3b" stroke="${INK}" stroke-width="4"/>` +
      `<path d="M50 4C54 -4 62 0 58 6 76 8 84 24 82 42 80 60 66 68 50 68 34 68 20 60 18 42 16 24 26 8 44 6 40 -2 48 -4 50 4Z" fill="#fff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` +
      `<path d="M22 58q28 18 56 0l2 11q-30 18 -60 0z" fill="${c}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M64 70l12 20 10 -8 -10 -16z" fill="${c}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` +
      `<g class="eyes" fill="${INK}"><circle cx="35" cy="34" r="6.5"/><circle cx="65" cy="34" r="6.5"/><circle cx="37" cy="31.500" r="2.300" fill="#fff"/><circle cx="67" cy="31.500" r="2.300" fill="#fff"/></g>` +
      `<circle cx="27" cy="45" r="5" fill="#ffb3a7"/><circle cx="73" cy="45" r="5" fill="#ffb3a7"/><path d="M41 40Q50 34 59 40 58 50 50 57 42 50 41 40Z" fill="#ffb300" stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"/></g>`;
  }
  function egg(i) {
    const k = `oe-e${i}`;
    return `<svg viewBox="-6 -14 112 134" aria-hidden="true"><defs><clipPath id="${k}"><path d="${EGG}"/></clipPath><clipPath id="${k}t"><path d="M-20 -20H120V57L96 57 82 66 69 54 56 67 43 53 30 67 18 54 4 62 -20 62Z"/></clipPath><clipPath id="${k}b"><path d="M-20 130H120V57L96 57 82 66 69 54 56 67 43 53 30 67 18 54 4 62 -20 62Z"/></clipPath></defs>` +
      `<g class="sit">${sit(i)}</g>` +
      `<g class="shell bot"><g clip-path="url(#${k}b)"><path d="${EGG}" fill="#fff7e6"/><g clip-path="url(#${k})">${marks(i)}<path d="M94 72C94 100 74 114 50 114 30 114 14 104 8 88 40 104 74 96 88 46Z" fill="#b98a5a" opacity=".22"/></g><path d="${EGG}" fill="none" stroke="${INK}" stroke-width="5"/></g><polyline class="edge" points="${ZIG}" fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/></g>` +
      `<g class="shell top"><g clip-path="url(#${k}t)"><path d="${EGG}" fill="#fff7e6"/><g clip-path="url(#${k})">${marks(i)}</g><path d="M30 22q-10 12 -12 28" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" opacity=".75"/><path d="${EGG}" fill="none" stroke="${INK}" stroke-width="5"/></g><polyline class="edge" points="${ZIG}" fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/></g>` +
      `<g class="cracks" fill="none" stroke="${INK}" stroke-linejoin="round" stroke-linecap="round"><polyline points="${ZIG}" stroke-width="5"/><path d="M30 67l-4 13M56 67l5 14 -6 9M43 53l-3 -14 7 -8M69 54l6 -13" stroke-width="4"/><path d="M45 56l11 -2 4 9 -10 8z" fill="#ffb300" stroke-width="3"/></g></svg>`;
  }

  // ---- an eaglet flying, to the right (130 x 100), and the old bald eagle (the same, in glasses)
  function fly(c, old) {
    const wing = 'M0 0C-12 -20 -22 -44 -12 -62 -4 -56 0 -52 4 -45 4 -56 10 -64 18 -66 21 -58 22 -52 22 -45 28 -52 34 -55 41 -54 42 -36 34 -12 22 2 14 8 4 6 0 0Z';
    return `<svg viewBox="-4 -14 138 118" aria-hidden="true">` +
      `<g transform="translate(60 48)"><g class="wing far"><path d="${wing}" fill="#5f3823" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/></g></g>` +
      `<path d="M34 58L6 44 10 56 0 58 8 66 2 74 32 72Z" fill="#fff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` +
      `<path d="M24 62C34 44 62 40 88 46 98 60 88 82 62 82 42 82 28 74 24 62Z" fill="#8d5a3b" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` +
      `<path d="M50 81q-4 8 -12 8M62 82q-3 8 -10 9" stroke="#ffb300" stroke-width="5" fill="none" stroke-linecap="round"/>` +
      `<path d="M86 20C104 16 120 28 119 46 118 62 104 72 88 70 74 68 68 58 70 44 71 30 76 22 86 20Z" fill="#fff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` +
      (old ? `<path d="M78 24q-4 -14 6 -16M88 20q0 -14 11 -12" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/>`
        : `<path d="M71 58q14 16 34 12l-2 11q-22 4 -37 -12z" fill="${c}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path class="tail" d="M72 66L46 60 42 74 66 76Z" fill="${c}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`) +
      `<path d="M112 38C126 38 132 46 128 58 122 54 116 54 110 54Z" fill="#ffb300" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` +
      `<circle cx="99" cy="40" r="6.500" fill="${INK}"/><circle cx="101.500" cy="37.500" r="2.300" fill="#fff"/><circle cx="92" cy="54" r="5" fill="#ffb3a7"/>` +
      (old ? `<circle cx="99" cy="41" r="12" fill="#cdefff" fill-opacity=".35" stroke="${INK}" stroke-width="4"/><path d="M87 41L74 38" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path d="M90 24q10 -8 20 0" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M96 66q4 16 14 18 0 -10 4 -18z" fill="#fff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` : '') +
      `<g transform="translate(46 54)"><g class="wing near"><path d="${wing}" fill="#7a4a30" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M4 -10q6 -16 5 -28M16 -8q8 -14 8 -28" stroke="#a87350" stroke-width="4" fill="none" stroke-linecap="round"/></g></g></svg>`;
  }
  // an eaglet's head, for the sum
  const HEAD = `<svg viewBox="64 12 70 64" aria-hidden="true"><path d="M86 20C104 16 120 28 119 46 118 62 104 72 88 70 74 68 68 58 70 44 71 30 76 22 86 20Z" fill="#fff" stroke="${INK}" stroke-width="5"/><path d="M112 38C126 38 132 46 128 58 122 54 116 54 110 54Z" fill="#ffb300" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><circle cx="98" cy="40" r="7" fill="${INK}"/></svg>`;
  const HAND = '<svg viewBox="0 0 60 70" aria-hidden="true"><path d="M22 6c5 0 8 3 8 8v18l14 4c7 2 9 6 8 13l-3 17H22L8 44c-4-6 3-11 8-7V14c0-5 2-8 6-8z" fill="#fff" stroke="#3a2438" stroke-width="4" stroke-linejoin="round"/></svg>';

  root.OldBaldEagleArt = {
    COLORS, SUN, MOON, CLOUD, HEAD, HAND,
    skies: () => Object.keys(SKIES).map(sky).join(''),
    land: () => land(false) + land(true),
    branch, nestBack, nestFront, egg, fly: (i) => fly(COLORS[i]), old: () => fly(null, true),
  };
})(typeof window !== 'undefined' ? window : globalThis);
