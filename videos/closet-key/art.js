/* Closet Key's drawings, as fixed SVG markup: the hiding spots, what's in them (the key, or a
   critter), Mookie, the garden's bits and pieces, and the stand-in Kyle until he's filmed.
   Nothing anyone types goes in here.

   Each drawing stands on the ground at 0, 0 and goes up (negative y), in stage pixels
   (the stage is 1920 x 1080). ClosetArt.spot(kind) -> { svg, how, hole }:
     how   how it opens: 'rustle' (shakes), 'tip' (tips over), 'lift' (lifts off), 'door' (its door
           swings open), 'peek' (something peeks out)
     hole  where what's inside comes out, from its foot */
(function (root) {
  'use strict';

  const INK = '#3B2A20';
  const LEAF = '#2E6B30';

  const c = (x, y, r, fill, stroke = INK, w = 3, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"${more}/>`;
  const e = (x, y, rx, ry, fill, stroke = INK, w = 3, more = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"${more}/>`;
  const p = (d, fill, stroke = INK, w = 3, more = '') => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"${more}/>`;
  const r = (x, y, w, h, rx, fill, stroke = INK, sw = 3, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${more}/>`;
  const shine = (d) => `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="3" stroke-linecap="round"/>`;

  // ---- the hiding spots ------------------------------------------------------------------

  const rose = (x, y) => c(x, y, 7, '#E5395A', '#8C1D33', 2) + p(`M${x - 3} ${y}a3 3 0 1 1 3 3`, 'none', '#8C1D33', 1.6);
  const tulip = (x, y, h, col) => p(`M${x} ${y}V${y - h}`, 'none', '#3E8E3A', 4) +
    p(`M${x - 9} ${y - h - 14}q0 13 9 14q9 -1 9 -14l-4.5 5l-4.5 -6l-4.5 6z`, col, INK, 2.5);
  const sunflower = (x, y, h, s) => {
    let petals = '';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      petals += e((x + Math.cos(a) * 13 * s).toFixed(1), (y - h + Math.sin(a) * 13 * s).toFixed(1), 7 * s, 4 * s, '#FFCC2E', '#B8860B', 1.6,
        ` transform="rotate(${(a * 180) / Math.PI} ${(x + Math.cos(a) * 13 * s).toFixed(1)} ${(y - h + Math.sin(a) * 13 * s).toFixed(1)})"`);
    }
    return p(`M${x} ${y}V${y - h}`, 'none', '#3E8E3A', 5) + e(x - 10, y - h * 0.45, 10, 5, '#4CAF50', LEAF, 2, ` transform="rotate(-25 ${x - 10} ${y - h * 0.45})"`) +
      e(x + 10, y - h * 0.6, 10, 5, '#4CAF50', LEAF, 2, ` transform="rotate(25 ${x + 10} ${y - h * 0.6})"`) + petals + c(x, y - h, 9 * s, '#7A4A1E', '#4A2A10', 2);
  };
  const bush = (col, dark) => c(-22, -26, 22, col, dark) + c(22, -26, 22, col, dark) + c(0, -42, 26, col, dark) +
    p('M-30 -10Q0 -2 30 -10', 'none', dark, 3) + shine('M-14 -56q8 -6 16 -4');

  const SPOTS = {
    rose: { how: 'rustle', svg: () => bush('#3F9B45', LEAF) + rose(-16, -44) + rose(14, -52) + rose(-2, -26) + rose(24, -24) + rose(-28, -22) },
    shrub: { how: 'rustle', svg: () => r(-5, -18, 10, 18, 3, '#8B5A2B') + c(0, -50, 34, '#4FA84A', LEAF) + c(-12, -60, 6, '#3E8E3A', 'none', 0) + c(14, -44, 7, '#3E8E3A', 'none', 0) + c(4, -66, 5, '#3E8E3A', 'none', 0) + shine('M-18 -68q8 -8 18 -8') },
    tulips: { how: 'rustle', hole: [0, -20], svg: () => e(-14, -8, 13, 5, '#4CAF50', LEAF, 2, ' transform="rotate(-20 -14 -8)"') + e(15, -8, 13, 5, '#4CAF50', LEAF, 2, ' transform="rotate(20 15 -8)"') +
      tulip(-20, 0, 34, '#E53935') + tulip(-6, 0, 50, '#FFC107') + tulip(9, 0, 40, '#AB47BC') + tulip(22, 0, 30, '#F06292') },
    sunflowers: { how: 'rustle', hole: [0, -24], svg: () => sunflower(-14, 0, 92, 1) + sunflower(14, 0, 70, 0.85) },
    grass: { how: 'rustle', hole: [0, -18], svg: () => {
      let s = '';
      const blades = [[-26, -40, -34], [-18, -62, -20], [-8, -74, -10], [0, -58, 4], [8, -80, 12], [16, -60, 24], [24, -48, 34], [-12, -46, -26], [12, -44, 28]];
      blades.forEach(([x, h, tip], i) => { s += p(`M${x - 5} 0Q${x} ${h * 0.5} ${tip} ${h}Q${x + 2} ${h * 0.5} ${x + 5} 0Z`, i % 2 ? '#5DB84F' : '#7CC85E', LEAF, 2); });
      return s;
    } },
    pumpkin: { how: 'tip', svg: () => p('M-2 -54q4 -12 12 -12', 'none', '#5D8A2E', 5) + e(-18, -26, 18, 25, '#F08A24', '#9C4A0E') + e(18, -26, 18, 25, '#F08A24', '#9C4A0E') + e(0, -27, 18, 27, '#F59A30', '#9C4A0E') +
      e(14, -60, 9, 5, '#6BAF3A', LEAF, 2, ' transform="rotate(-20 14 -60)"') + shine('M-6 -46q-3 10 0 20') },
    cabbage: { how: 'rustle', svg: () => e(0, -24, 36, 24, '#7BC67B', '#2F7A3A') + p('M-32 -22q14 -34 32 -24q18 -10 32 24', '#A8DC9A', '#2F7A3A') + c(0, -30, 13, '#CDEFC0', '#2F7A3A', 2.5) + p('M0 -44v-6M-14 -14q14 6 28 0', 'none', '#2F7A3A', 2) },
    leaves: { how: 'rustle', hole: [0, -18], svg: () => {
      let s = p('M-44 0Q-30 -40 0 -42Q32 -40 44 0Z', '#C0723A', '#7A3E14');
      const lv = [[-24, -18, '#E8892A', -30], [-4, -30, '#F2B33D', 15], [16, -20, '#D9542B', 40], [-12, -10, '#F2B33D', -60], [26, -8, '#E8892A', 10], [4, -14, '#B5452A', 80]];
      for (const [x, y, col, a] of lv) s += p(`M${x - 9} ${y}q9 -9 18 0q-9 9 -18 0z`, col, '#7A3E14', 1.8, ` transform="rotate(${a} ${x} ${y})"`);
      return s;
    } },
    flowerpot: { how: 'tip', svg: () => e(-10, -58, 12, 6, '#4CAF50', LEAF, 2, ' transform="rotate(-35 -10 -58)"') + e(10, -60, 12, 6, '#4CAF50', LEAF, 2, ' transform="rotate(35 10 -60)"') + p('M0 -44V-70', 'none', '#3E8E3A', 4) + c(0, -74, 8, '#F06292', '#A3305A', 2.5) + c(0, -74, 3, '#FFE082', 'none', 0) +
      p('M-24 -44L-18 0H18L24 -44Z', '#D9774B', '#8A3F1F') + r(-28, -50, 56, 12, 4, '#E58A5C', '#8A3F1F') },
    can: { how: 'tip', svg: () => p('M24 -34L50 -58', 'none', INK, 9) + p('M24 -34L50 -58', 'none', '#43A58F', 5) + p('M44 -62l12 -6l4 10l-12 4z', '#43A58F') +
      p('M-18 -48q-22 4 -16 24', 'none', INK, 9) + p('M-18 -48q-22 4 -16 24', 'none', '#43A58F', 5) + r(-24, -50, 50, 50, 10, '#4DB6A0', '#1F6B5A') + p('M-24 -38h50', 'none', '#1F6B5A', 2) + shine('M-16 -40v28') },
    barrow: { how: 'tip', svg: () => c(30, -12, 12, '#555', INK) + c(30, -12, 4, '#ccc', INK, 2) + p('M-40 -30L-56 -20M-40 -26L-50 0', 'none', '#8B5A2B', 6) +
      p('M-46 -50h80l-14 30h-52z', '#E53935', '#8C1D1D') + p('M-40 -50q30 -16 70 0z', '#7A5230', '#4A2A10', 2.5) + shine('M-36 -42h50') },
    bucket: { how: 'tip', svg: () => p('M-22 -46q22 -30 44 0', 'none', '#666', 3) + p('M-24 -46L-18 0H18L24 -46Z', '#4A90D9', '#1F4E85') + e(0, -46, 24, 6, '#2E6CB0', '#1F4E85') + p('M-21 -24h42', 'none', '#1F4E85', 2) + shine('M-12 -38l2 30') },
    boot: { how: 'tip', svg: () => p('M-16 -70h28v52q0 6 6 8l18 4q8 2 8 10v-2v4h-62z', '#FFD43B', '#A07A00') + p('M-16 -70h28v10h-28z', '#FFE57F', '#A07A00', 2.5) + p('M-16 0h62', 'none', '#5A4A20', 4) + shine('M-8 -52v30') },
    birdhouse: { how: 'peek', hole: [0, -74], svg: () => r(-4, -50, 8, 50, 2, '#8B5A2B') + p('M-24 -50V-82L0 -100L24 -82V-50Z', '#F4C27A', '#8A5A20') + p('M-30 -80L0 -106L30 -80', 'none', '#C0392B', 7) + c(0, -74, 7, '#3B2A20', 'none', 0) + p('M-5 -60h10', 'none', '#8A5A20', 3) },
    gnome: { how: 'lift', svg: () => e(-9, -3, 8, 4, '#6D4C41', INK, 2.5) + e(9, -3, 8, 4, '#6D4C41', INK, 2.5) + p('M-16 -34q0 34 16 32q16 2 16 -32z', '#3F7BD6', '#1F3F80') +
      p('M-14 -44q14 30 28 0q-4 14 -14 22q-10 -8 -14 -22z', '#FFFFFF', '#999', 2) + c(0, -48, 9, '#F7C9A1', '#B07A50', 2.5) + c(0, -45, 3.5, '#F08A8A', 'none', 0) + p('M-14 -52L0 -92L14 -52Z', '#E53935', '#8C1D1D') },
    stone: { how: 'lift', hole: [0, -8], svg: () => e(0, -12, 40, 16, '#A9A9A0', '#5E5E55') + e(-14, -15, 6, 3, '#8E8E85', 'none', 0) + e(12, -10, 8, 3.5, '#8E8E85', 'none', 0) + e(4, -18, 4, 2, '#C9C9C0', 'none', 0) },
    log: { how: 'peek', hole: [28, -24], svg: () => r(-42, -46, 70, 44, 18, '#9C6B3C', '#5A3A1A') + p('M-34 -34h44M-30 -18h36', 'none', '#7A4F28', 2.5) + e(28, -24, 16, 22, '#C99B66', '#5A3A1A') + e(28, -24, 10, 14, '#3B2A20', 'none', 0) },
    stump: { how: 'peek', hole: [0, -30], svg: () => p('M-30 0q6 -8 6 -16V-46h48V-16q0 8 6 16z', '#9C6B3C', '#5A3A1A') + e(0, -46, 24, 9, '#E0B47A', '#5A3A1A') + e(0, -46, 14, 5, 'none', '#B5834A', 2) + e(0, -46, 6, 2, 'none', '#B5834A', 2) +
      p('M-12 -36v26M8 -38v30', 'none', '#7A4F28', 2.5) + e(26, -8, 9, 6, '#E53935', '#8C1D1D', 2) + r(23, -6, 6, 6, 2, '#FFF3E0', '#8C1D1D', 1.5) },
    birdbath: { how: 'peek', hole: [0, -30], svg: () => p('M-16 0h32l-6 -10h-20z', '#BDBDB5', '#6E6E66') + r(-7, -48, 14, 40, 3, '#C9C9C0', '#6E6E66') + p('M-38 -56h76q-4 14 -38 14q-34 0 -38 -14z', '#C9C9C0', '#6E6E66') + e(0, -56, 36, 7, '#7EC8F2', '#6E6E66', 2.5) + shine('M-20 -57h16') },
    mailbox: { how: 'door', hole: [26, -66], svg: () => r(-4, -50, 8, 50, 2, '#8B5A2B') + p('M-28 -50V-74q0 -16 16 -16h24q16 0 16 16V-50Z', '#3F7BD6', '#1F3F80') +
      `<g class="door">${p('M28 -50V-74q0 -16 -8 -16V-50Z', '#5A93E6', '#1F3F80', 2.5)}</g>` + p('M-20 -70v-22h12v8h-12', '#E53935', '#8C1D1D', 2.5) },
    crate: { how: 'lift', svg: () => r(-34, -56, 68, 56, 4, '#C99B66', '#6E4A24') + p('M-34 -38h68M-34 -18h68', 'none', '#6E4A24', 2.5) + p('M-30 -52L30 -4', 'none', '#A87B46', 5) + p('M-34 -38h68M-34 -18h68', 'none', '#6E4A24', 2.5) },
    toadstool: { how: 'lift', hole: [0, -26], svg: () => p('M-12 0q-4 -20 2 -36h20q6 16 2 36z', '#FFF3E0', '#8A6A50') + p('M-40 -34q4 -40 40 -40q36 0 40 40z', '#E53935', '#8C1D1D') + c(-18, -48, 6, '#fff', 'none', 0) + c(10, -60, 7, '#fff', 'none', 0) + c(24, -42, 5, '#fff', 'none', 0) + c(-4, -40, 4, '#fff', 'none', 0) },
    berries: { how: 'rustle', svg: () => bush('#4E9F5A', '#2F6B3A') + [[-18, -42], [16, -48], [0, -28], [26, -26], [-26, -24], [4, -58], [-8, -46]].map(([x, y]) => c(x, y, 4.5, '#3F51B5', '#1A237E', 1.5)).join('') },
  };

  function spot(kind) {
    const s = SPOTS[kind] || SPOTS.shrub;
    return { svg: s.svg(), how: s.how, hole: s.hole || [0, -34] };
  }

  // ---- what comes out: the key, or one of the critters -------------------------------------

  const KEY = `<g class="key">${p('M-2 -6h44v12h-44z', '#F2C14E', '#8A6410')}${p('M30 6v10h6v-6h6v8h6V6', '#F2C14E', '#8A6410', 3)}` +
    `${c(-16, 0, 17, '#F2C14E', '#8A6410', 3.5)}${c(-16, 0, 7, '#FFF8E1', '#8A6410', 3)}${shine('M-26 -6q4 -8 12 -8')}${shine('M6 -2h28')}</g>`;

  const eye = (x, y, s = 1) => c(x, y, 5 * s, '#fff', INK, 2) + c(x + 1 * s, y + 1 * s, 2.4 * s, INK, 'none', 0);
  const CRITTERS = {
    frog: { go: 'hop', svg: () => e(0, 0, 24, 16, '#6CC24A', '#2E6B1E') + e(-14, 12, 10, 5, '#5AAE3A', '#2E6B1E', 2.5) + e(14, 12, 10, 5, '#5AAE3A', '#2E6B1E', 2.5) + c(-10, -14, 8, '#6CC24A', '#2E6B1E', 2.5) + c(10, -14, 8, '#6CC24A', '#2E6B1E', 2.5) + eye(-10, -15) + eye(10, -15) + p('M-9 3q9 7 18 0', 'none', '#2E6B1E', 2.5) },
    snail: { go: 'crawl', svg: () => p('M-30 12q0 -10 14 -10h30q8 0 12 -10l2 -10', '#F7D9A8', '#9C6B3C', 2.5) + c(-6, -6, 17, '#E8A04A', '#8A4F14') + p('M-6 -6m-9 0a9 9 0 1 1 9 9a5 5 0 1 1 -5 -5', 'none', '#8A4F14', 2.5) + p('M16 -16l-2 -12M22 -14l4 -12', 'none', '#9C6B3C', 2) + c(14, -29, 3, INK, 'none', 0) + c(27, -27, 3, INK, 'none', 0) },
    butterfly: { go: 'fly', svg: () => `<g class="wing">${e(-14, -8, 14, 12, '#FF8A65', '#BF360C', 2.5)}${e(-11, 10, 10, 8, '#FFB74D', '#BF360C', 2.5)}${c(-16, -8, 4, '#FFF3E0', 'none', 0)}</g>` +
      `<g class="wing r">${e(14, -8, 14, 12, '#FF8A65', '#BF360C', 2.5)}${e(11, 10, 10, 8, '#FFB74D', '#BF360C', 2.5)}${c(16, -8, 4, '#FFF3E0', 'none', 0)}</g>` + e(0, 2, 3.5, 16, '#4E342E', 'none', 0) + p('M-1 -14l-6 -10M1 -14l6 -10', 'none', '#4E342E', 2) },
    ladybug: { go: 'fly', svg: () => c(0, -12, 8, INK, 'none', 0) + c(0, 2, 16, '#E53935', INK) + p('M0 -14V18', 'none', INK, 2.5) + c(-8, -2, 3.5, INK, 'none', 0) + c(8, -2, 3.5, INK, 'none', 0) + c(-7, 9, 3, INK, 'none', 0) + c(7, 9, 3, INK, 'none', 0) + c(-3, -14, 1.8, '#fff', 'none', 0) + c(3, -14, 1.8, '#fff', 'none', 0) },
    worm: { go: 'dive', svg: () => p('M-4 30C-4 10 8 6 8 -8S-6 -24 2 -30', 'none', '#B5456B', 15) + p('M-4 30C-4 10 8 6 8 -8S-6 -24 2 -30', 'none', '#F48FB1', 10) + c(-1, -29, 2, INK, 'none', 0) + c(6, -27, 2, INK, 'none', 0) + p('M-1 -23q4 3 7 0', 'none', INK, 1.6) },
    mouse: { go: 'run', svg: () => p('M18 10q20 2 24 -10', 'none', '#B0A0A0', 3) + e(0, 2, 20, 14, '#BDB5B5', '#6E6262') + c(-14, -14, 9, '#BDB5B5', '#6E6262', 2.5) + c(-14, -14, 4.5, '#F4B6C2', 'none', 0) + c(6, -14, 9, '#BDB5B5', '#6E6262', 2.5) + c(6, -14, 4.5, '#F4B6C2', 'none', 0) +
      c(-18, 2, 3, '#F48FB1', 'none', 0) + c(-8, -4, 2.6, INK, 'none', 0) + c(2, -4, 2.6, INK, 'none', 0) + p('M-20 4l-10 -2M-20 6l-10 4', 'none', '#6E6262', 1.4) },
    bird: { go: 'fly', svg: () => e(0, 0, 18, 15, '#4FA3E0', '#1F5A8A') + e(4, 6, 11, 8, '#FFE0B2', 'none', 0) + `<g class="wing">${p('M-4 -2q-18 -4 -20 10q12 2 20 -4z', '#2E7BC0', '#1F5A8A', 2.5)}</g>` + p('M16 -2l10 3l-10 3z', '#FFA726', '#B36B00', 2) + c(8, -5, 2.6, INK, 'none', 0) },
    hedgehog: { go: 'crawl', svg: () => p('M-30 8q-4 -30 22 -34q26 0 30 22z', '#8D6E63', '#4E342E') + p('M-28 -6l-8 -6M-22 -18l-8 -10M-12 -26l-4 -12M0 -28l2 -12M10 -24l8 -10', 'none', '#4E342E', 3) +
      p('M8 -4q16 -8 24 4q-4 8 -16 8z', '#F3D9B1', '#8A6A50', 2.5) + c(30, 2, 3, INK, 'none', 0) + c(18, -2, 2.4, INK, 'none', 0) },
    bunny: { go: 'hop', svg: () => e(-6, -30, 5, 14, '#fff', '#9E9E9E', 2.5) + e(6, -30, 5, 14, '#fff', '#9E9E9E', 2.5) + e(-6, -30, 2, 9, '#F8BBD0', 'none', 0) + e(6, -30, 2, 9, '#F8BBD0', 'none', 0) + e(0, 8, 18, 14, '#fff', '#9E9E9E') + c(0, -10, 13, '#fff', '#9E9E9E') + c(-5, -12, 2.4, INK, 'none', 0) + c(5, -12, 2.4, INK, 'none', 0) + c(0, -7, 2.4, '#F48FB1', 'none', 0) },
    caterpillar: { go: 'crawl', svg: () => [-24, -12, 0, 12].map((x, i) => c(x, i % 2 ? 2 : 0, 10, i % 2 ? '#8BC34A' : '#9CCC65', '#33691E', 2.5)).join('') + c(24, -6, 12, '#AED581', '#33691E', 2.5) + c(28, -9, 2.4, INK, 'none', 0) + c(20, -9, 2.4, INK, 'none', 0) + p('M20 -18l-3 -8M28 -18l3 -8', 'none', '#33691E', 2) },
  };

  // ---- Mookie, a little black cat ----------------------------------------------------------

  const CAT = '#1E1E24';
  const CATL = '#3A3A46';
  const EYES = '#D5E85A';
  const PINK = '#E89AAE';
  const COLLAR = '#E0393E';

  /* Side on, walking to the right (flipped for left). Legs, tail and head move. */
  const MOOKIE_SIDE = `<g class="m-tail">${p('M-24 -30q-20 -6 -16 -30q2 -10 10 -8', 'none', CAT, 9)}</g>` +
    `<g class="m-leg b1">${r(-24, -22, 9, 22, 4.5, CAT, CAT, 0)}</g><g class="m-leg f1">${r(10, -22, 9, 22, 4.5, CAT, CAT, 0)}</g>` +
    e(-3, -26, 27, 16, CAT, CAT, 0) + p('M-20 -36q14 -6 30 0', 'none', CATL, 3) +
    `<g class="m-leg b2">${r(-18, -22, 9, 22, 4.5, CAT, '#000', 1)}</g><g class="m-leg f2">${r(16, -22, 9, 22, 4.5, CAT, '#000', 1)}</g>` +
    `<g class="m-head">${p('M14 -54L16 -74L28 -60Z', CAT, CAT, 2)}${p('M17 -58L18 -68L24 -61Z', PINK, 'none', 0)}${p('M30 -60L40 -74L42 -52Z', CAT, CAT, 2)}` +
    `${c(26, -44, 18, CAT, CAT, 0)}${e(32, -46, 5.5, 6.5, EYES, 'none', 0)}${e(33.5, -46, 2, 5, '#111', 'none', 0)}${c(31, -48.5, 1.6, '#fff', 'none', 0)}` +
    `${p('M42 -40l2.5 -1.5l0 3z', PINK, PINK, 1.5)}${p('M38 -37l14 -3M38 -35l14 2', 'none', '#fff', 1.2, ' stroke-opacity=".7"')}</g>` +
    p('M12 -32q8 6 18 -2', 'none', COLLAR, 4.5) + c(22, -28, 3.2, '#F2C14E', '#8A6410', 1.2);

  /* Face on, sitting. Poses swap the eyes and paws: sit, cover (paws over his eyes), happy. */
  function mookieFront(pose = 'sit') {
    const eyes = pose === 'happy'
      ? p('M-14 -58q5 -6 10 0M4 -58q5 -6 10 0', 'none', EYES, 3)
      : `<g class="m-eyes">${e(-9, -57, 6, 7.5, EYES, 'none', 0)}${e(9, -57, 6, 7.5, EYES, 'none', 0)}` +
        `<g class="m-pupils">${e(-8.5, -56.5, 2.3, 6, '#111', 'none', 0)}${e(9.5, -56.5, 2.3, 6, '#111', 'none', 0)}</g>` +
        `${c(-10.5, -60.5, 1.8, '#fff', 'none', 0)}${c(7.5, -60.5, 1.8, '#fff', 'none', 0)}</g>`;
    const mouth = pose === 'happy' ? p('M-5 -46q5 7 10 0z', '#C2185B', 'none', 0) : p('M-5 -46q2.5 3 5 0q2.5 3 5 0', 'none', '#888', 1.5);
    const paw = (x, y) => e(x, y, 9.5, 8.5, '#2C2C36', '#000', 1.5) + p(`M${x - 5} ${y - 7}v4M${x} ${y - 8}v4M${x + 5} ${y - 7}v4`, 'none', '#55556A', 1.6);
    const paws = pose === 'cover'
      ? p('M-15 -33q-10 -6 -10 -20M15 -33q10 -6 10 -20', 'none', '#2C2C36', 10) + paw(-10, -57) + paw(10, -57)
      : pose === 'happy'
        ? p('M-16 -34q-12 -10 -18 -26M16 -34q12 -10 18 -26', 'none', CAT, 9) + c(-34, -62, 5.5, CAT, CAT, 0) + c(34, -62, 5.5, CAT, CAT, 0)
        : e(-9, -4, 7, 5, CAT, '#000', 1) + e(9, -4, 7, 5, CAT, '#000', 1);
    return `<g class="m-tail">${p('M14 -6q26 4 22 -22q-2 -8 -8 -6', 'none', CAT, 8)}</g>` +
      p('M-20 -2q-4 -30 8 -38h24q12 8 8 38z', CAT, CAT, 0) + p('M-10 -30q10 -4 20 0', 'none', CATL, 3) +
      `<g class="m-head">${p('M-22 -62L-19 -86L-5 -74Z', CAT, CAT, 2)}${p('M-18 -68L-17 -80L-9 -73Z', PINK, 'none', 0)}${p('M22 -62L19 -86L5 -74Z', CAT, CAT, 2)}${p('M18 -68L17 -80L9 -73Z', PINK, 'none', 0)}` +
      `${c(0, -56, 22, CAT, CAT, 0)}${eyes}${p('M-2.5 -50h5l-2.5 3z', PINK, PINK, 1.5)}${mouth}` +
      `${p('M-8 -49l-16 -3M-8 -47l-16 3M8 -49l16 -3M8 -47l16 3', 'none', '#fff', 1.2, ' stroke-opacity=".7"')}</g>` +
      p('M-13 -36q13 7 26 0', 'none', COLLAR, 4.5) + c(0, -31, 3.4, '#F2C14E', '#8A6410', 1.2) + paws;
  }

  // ---- the garden's bits and pieces --------------------------------------------------------

  const daisy = (x, y, col = '#fff') => [0, 72, 144, 216, 288].map((a) => e((x + Math.cos(a * Math.PI / 180) * 5).toFixed(1), (y + Math.sin(a * Math.PI / 180) * 5).toFixed(1), 4, 2.6, col, 'none', 0, ` transform="rotate(${a} ${(x + Math.cos(a * Math.PI / 180) * 5).toFixed(1)} ${(y + Math.sin(a * Math.PI / 180) * 5).toFixed(1)})"`)).join('') + c(x, y, 3, '#FFC107', 'none', 0);
  const DECOR = [
    () => daisy(0, -4) + daisy(12, 2) + daisy(-10, 4),
    () => daisy(0, 0, '#F8BBD0') + daisy(-12, -4, '#F8BBD0'),
    () => daisy(0, 0, '#CE93D8') + daisy(11, -3, '#FFF59D'),
    () => p('M-8 4q2 -12 -2 -18M0 4q0 -14 4 -20M8 4q-2 -10 6 -14', 'none', '#5A9E3A', 3),
    () => e(-6, 0, 6, 4, '#BDB5A8', '#8A8278', 1.5) + e(6, 3, 4, 3, '#CFC8BC', '#8A8278', 1.5),
    () => p('M-3 4v-8', 'none', '#FFF3E0', 4) + p('M-9 -3q6 -10 12 0z', '#E57373', '#9C3D3D', 1.5) + p('M7 5v-5', 'none', '#FFF3E0', 3) + p('M3 1q4 -7 8 0z', '#E57373', '#9C3D3D', 1.2),
    () => c(-4, 0, 5, '#7CB342', 'none', 0) + c(4, -2, 5, '#7CB342', 'none', 0) + c(0, -8, 5, '#7CB342', 'none', 0) + p('M0 0v6', 'none', '#558B2F', 2),
  ];

  /* What stands in the middle of a garden room (2 x 2 cells), at their shared corner. */
  const ROOM = {
    fountain: () => e(0, 0, 52, 22, '#CFC8BC', '#7A7468') + e(0, -2, 42, 16, '#7EC8F2', '#5A9CC0', 2) + r(-7, -40, 14, 38, 3, '#E0DAD0', '#7A7468') + e(0, -40, 18, 6, '#CFC8BC', '#7A7468', 2.5) +
      `<g class="drops">${p('M0 -46q-14 -22 -26 14M0 -46q14 -22 26 14', 'none', '#7EC8F2', 4)}${c(-26, -24, 2.5, '#BDE5FB', 'none', 0)}${c(26, -24, 2.5, '#BDE5FB', 'none', 0)}</g>`,
    pond: () => p('M-56 -4q-6 -26 30 -26q20 -10 46 0q34 4 30 24q-4 22 -40 20q-26 6 -46 0q-26 2 -20 -18z', '#6EC0EA', '#3D8DB8') + p('M-28 -10a10 6 0 1 0 14 0l-7 1z', '#66BB6A', '#2E7D32', 2) +
      p('M18 4a12 7 0 1 0 16 -2l-8 2z', '#66BB6A', '#2E7D32', 2) + c(26, 2, 4.5, '#F48FB1', '#AD1457', 1.5) + p('M-10 -22q10 -4 22 0', 'none', '#fff', 2.5, ' stroke-opacity=".6"'),
    tree: () => e(0, 2, 40, 12, 'rgba(0,0,0,.18)', 'none', 0) + p('M-10 0q4 -20 2 -46h16q-2 26 2 46z', '#8B5A2B', '#5A3A1A') + c(-26, -70, 26, '#4CAF50', LEAF) + c(26, -70, 26, '#4CAF50', LEAF) + c(0, -94, 30, '#5CBF5C', LEAF) +
      c(-18, -66, 5, '#E53935', '#8C1D1D', 1.5) + c(16, -86, 5, '#E53935', '#8C1D1D', 1.5) + c(28, -62, 5, '#E53935', '#8C1D1D', 1.5) + c(-4, -104, 5, '#E53935', '#8C1D1D', 1.5),
  };

  /* The garden gate: a rose arch over the gap in the hedge, w wide. */
  function gate(w) {
    const a = w / 2 - 8;
    let roses = '';
    for (let i = 0; i <= 6; i++) {
      const t = Math.PI * (i / 6);
      roses += rose((-Math.cos(t) * a).toFixed(1), (-74 - Math.sin(t) * a * 0.7).toFixed(1));
    }
    return p(`M${-a} 0V-74A${a} ${a * 0.7} 0 0 1 ${a} -74V0`, 'none', '#fff', 9) + p(`M${-a} 0V-74A${a} ${a * 0.7} 0 0 1 ${a} -74V0`, 'none', '#D8CFC0', 3) + roses;
  }

  // ---- the stand-in Kyle, until he's filmed: a drawn music teacher with a banjo -------------

  const SKIN = '#F2C7A5';
  const KYLE_FIG = `<svg viewBox="0 0 400 1000" class="kfig" preserveAspectRatio="xMidYMax meet">` +
    e(200, 990, 120, 14, 'rgba(0,0,0,.18)', 'none', 0) +
    `<g class="k-body">` +
      r(146, 610, 50, 360, 22, '#3D5A80', '#1E2E45', 4) + r(204, 610, 50, 360, 22, '#3D5A80', '#1E2E45', 4) +
      e(166, 972, 40, 18, '#4A3426', '#2A1A10', 4) + e(234, 972, 40, 18, '#4A3426', '#2A1A10', 4) +
      p('M126 400q0 -60 74 -60q74 0 74 60l6 240h-160z', '#4CAF7D', '#24704A', 4) + p('M176 350l24 34l24 -34', 'none', '#24704A', 4) +
      `<g class="k-arm l">${r(-24, -20, 48, 250, 24, '#4CAF7D', '#24704A', 4)}${c(0, 236, 24, SKIN, '#B07A50', 4)}</g>` +
      `<g class="k-arm r">${r(-24, -20, 48, 250, 24, '#4CAF7D', '#24704A', 4)}${c(0, 236, 24, SKIN, '#B07A50', 4)}</g>` +
      `<g class="k-banjo">${p('M60 470L300 360', 'none', '#6D4C41', 22)}${p('M60 470L300 360', 'none', '#A1887F', 10)}${r(286, 340, 40, 30, 6, '#5D4037', '#3E2723', 3, ' transform="rotate(-25 306 355)"')}` +
        `${c(140, 520, 82, '#D7CCC8', '#5D4037', 10)}${c(140, 520, 66, '#FFF8E1', '#BCAAA4', 3)}${p('M84 540L300 362M90 548L302 370', 'none', '#9E9E9E', 1.5)}</g>` +
      `<g class="k-head">` +
        r(184, 300, 32, 50, 10, SKIN, '#B07A50', 4) + c(200, 240, 78, SKIN, '#B07A50', 4) +
        p('M122 236q-6 -96 80 -96q84 0 76 96q-12 -50 -52 -56q-40 14 -104 56z', '#6D4C41', '#3E2723', 4) +
        `<g class="k-eyes">${c(172, 246, 7, '#3E2723', 'none', 0)}${c(228, 246, 7, '#3E2723', 'none', 0)}</g>` +
        p('M156 222q16 -10 30 -2M214 220q16 -8 30 2', 'none', '#3E2723', 5) +
        `<g class="k-mouth">${e(200, 286, 18, 8, '#8C2F39', '#5A1A20', 3)}</g>` +
        c(150, 270, 9, '#F4A6A0', 'none', 0, ' opacity=".6"') + c(250, 270, 9, '#F4A6A0', 'none', 0, ' opacity=".6"') +
      `</g>` +
    `</g></svg>`;

  // ---- the two ways to play, on their buttons ----------------------------------------------

  const FIND_ICON = `<svg viewBox="0 0 100 100" aria-hidden="true"><g transform="translate(40 94) scale(.95)">${mookieFront('sit')}</g>` +
    `<g transform="translate(76 30) rotate(-35)">${c(0, 0, 13, 'rgba(190,230,255,.6)', '#5D4037', 5)}${p('M0 13V34', 'none', '#5D4037', 7)}</g></svg>`;
  const HIDE_ICON = `<svg viewBox="0 0 100 100" aria-hidden="true"><g transform="translate(50 94) scale(.9)">${bush('#3F9B45', LEAF)}</g>` +
    `<g transform="translate(46 26) rotate(60) scale(.6)">${KEY}</g>` +
    `${p('M74 20v22', 'none', INK, 3)}${e(70, 43, 5, 4, INK, 'none', 0)}${p('M74 20l9 4', 'none', INK, 3)}` +
    `${p('M16 34v18', 'none', INK, 3)}${e(12, 53, 5, 4, INK, 'none', 0)}${p('M16 34l9 4', 'none', INK, 3)}</svg>`;

  root.ClosetArt = {
    spot,
    kinds: Object.keys(SPOTS),
    key: () => KEY,
    critter: (k) => CRITTERS[k].svg(),
    critterGo: (k) => CRITTERS[k].go,
    critters: Object.keys(CRITTERS),
    mookieSide: () => MOOKIE_SIDE,
    mookieFront,
    decor: (i) => DECOR[i % DECOR.length](),
    decorCount: DECOR.length,
    room: (k) => (ROOM[k] || ROOM.fountain)(),
    gate,
    kyle: () => KYLE_FIG,
    findIcon: FIND_ICON,
    hideIcon: HIDE_ICON,
    rose,
    INK,
  };
})(typeof window !== 'undefined' ? window : globalThis);
