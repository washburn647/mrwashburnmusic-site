/* The sea: a reef, a kelp forest, a shipwreck and the deep. Each has its water, some light from
   above, and three rows of scenery on the sea floor that slide by at their own speeds, painted once
   each as strips that join up end to end. */

import { g, use, sin, cos, min, rnd, pickBy, mix, TAU, PI, circle, oval, poly, line, box, glow, shade, calm } from '../cat-on-a-wire/draw.js';

export const PLACES = ['reef', 'kelp', 'wreck', 'deep'];
const SEA = {
  reef: { water: ['#5fe0df', '#1fa3c4', '#0b5f94'], rows: ['#1c8fb4', '#126f9b', '#0b4c78'], light: 1, kinds: ['round', 'stripe', 'angel', 'turtle'] },
  kelp: { water: ['#7fdcab', '#23907f', '#0b4a56'], rows: ['#2a8f7c', '#176c66', '#0a464b'], light: 0.7, kinds: ['long', 'round', 'puffer', 'octopus'] },
  wreck: { water: ['#4f8fd8', '#274f9f', '#141f58'], rows: ['#2b4f9b', '#1f3a7e', '#121d50'], light: 0.4, kinds: ['stripe', 'octopus', 'angel', 'puffer'] },
  deep: { water: ['#30358a', '#171a55', '#070822'], rows: ['#20235f', '#161844', '#0a0b28'], light: 0, kinds: ['glow', 'long', 'octopus', 'glow'] },
};
export const kindsOf = (id) => SEA[id].kinds;

const W = 1400, TALL = 420, SPEED = [0.12, 0.28, 0.6]; // a strip, and how fast each row goes by
const cache = new Map();

/* Rolling ground that joins up with itself at the ends. */
const ground = (x, i) => 60 + 16 * sin((x / W) * TAU * (2 + i)) + 9 * sin((x / W) * TAU * (5 + i) + i * 2);
function land(c, i) {
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(0, TALL);
  for (let x = 0; x <= W; x += 20) g.lineTo(x, TALL - ground(x, i));
  g.lineTo(W, TALL);
  g.fill();
}
const at = (n, s, i, fn) => {
  for (let k = 0; k < n; k++) {
    const x = ((k + 0.2 + rnd(k + s) * 0.6) / n) * W;
    for (const o of [-W, 0, W]) if (x + o > -220 && x + o < W + 220) fn(x + o, TALL - ground(x, i) + 8, k + s);
  }
};
function branch(x, y, len, a, w, c, depth) {
  const x2 = x + cos(a) * len, y2 = y + sin(a) * len;
  line([[x, y], [x2, y2]], w, c);
  if (depth) for (const d of [-0.5, 0.42]) branch(x2, y2, len * 0.74, a + d, w * 0.78, c, depth - 1);
  else circle(x2, y2, w * 0.75, c);
}
function rock(x, y, r, c) {
  poly(c, [x - r, y], [x - r * 0.8, y - r * 0.5], [x - r * 0.3, y - r * 0.85], [x + r * 0.35, y - r * 0.7], [x + r * 0.8, y - r * 0.4], [x + r, y]);
}
const fan = (x, y, r, c, vein) => {
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(x, y);
  g.arc(x, y - r * 0.4, r, PI * 0.92, PI * 2.08);
  g.fill();
  for (let a = 1.08; a < 1.95; a += 0.14) line([[x, y], [x + cos(a * PI) * r * 0.86, y - r * 0.4 + sin(a * PI) * r * 0.86]], 2.5, vein);
};
const tube = (x, y, h, w, c, hole) => {
  g.fillStyle = c;
  g.beginPath();
  g.roundRect(x - w / 2, y - h, w, h, w / 2);
  g.fill();
  oval(x, y - h + w * 0.42, w * 0.3, w * 0.2, hole);
};
function ship(x, y, c, dark) {
  g.save();
  g.translate(x, y);
  g.rotate(-0.13);
  g.fillStyle = c;
  for (const [mx, h] of [[-70, 235], [60, 190]]) {
    box(mx - 5, -h, 10, h, c);
    box(mx - 48, -h + 38, 96, 7, c);
    poly(c, [mx - 40, -h + 44], [mx + 34, -h + 44], [mx + 22, -h + 100], [mx + 4, -h + 84], [mx - 16, -h + 112], [mx - 32, -h + 90]);
  }
  g.beginPath();
  g.moveTo(-190, -105);
  g.lineTo(-128, -78);
  g.lineTo(130, -78);
  g.lineTo(215, -112);
  g.bezierCurveTo(196, -20, 150, 14, 90, 24);
  g.lineTo(-120, 24);
  g.bezierCurveTo(-170, 0, -186, -50, -190, -105);
  g.fill();
  line([[215, -112], [275, -142]], 8, c);
  for (const px of [-108, -62, -16, 30, 76]) circle(px, -44, 10, dark);
  g.restore();
}

const PAINT = {
  reef: [
    (c) => { land(c, 0); at(6, 3, 0, (x, y, k) => branch(x, y, 44 + rnd(k) * 20, -PI / 2, 15, c, 3)); at(5, 40, 0, (x, y, k) => rock(x, y, 70 + rnd(k) * 50, c)); },
    (c) => { land(c, 1); at(5, 9, 1, (x, y, k) => fan(x, y, 50 + rnd(k) * 26, mix(c, '#d2468c', 0.35), mix(c, '#d2468c', 0.12))); at(5, 60, 1, (x, y, k) => branch(x, y, 32 + rnd(k) * 12, -PI / 2, 12, mix(c, '#ff5f8a', 0.5), 3)); },
    (c) => {
      land(c, 2);
      at(4, 21, 2, (x, y, k) => branch(x, y, 34 + rnd(k) * 12, -PI / 2, 15, pickBy(['#ff6f61', '#ffa24a', '#f25f9c'], k), 3));
      at(4, 72, 2, (x, y, k) => { for (const [d, h] of [[-26, 60], [0, 94], [25, 70]]) tube(x + d, y, h + rnd(k) * 20, 25, pickBy(['#a06be0', '#ffc93c'], k), '#3b1f5e'); });
      at(5, 90, 2, (x, y, k) => rock(x, y + 6, 34 + rnd(k) * 26, mix(c, '#000000', 0.18)));
    },
  ],
  kelp: [
    (c) => { land(c, 0); at(15, 5, 0, (x, y, k) => blade(x, y, 230 + rnd(k) * 170, c, k)); },
    (c) => { land(c, 1); at(10, 14, 1, (x, y, k) => blade(x, y, 180 + rnd(k) * 190, c, k)); at(4, 50, 1, (x, y, k) => rock(x, y, 50 + rnd(k) * 40, c)); },
    (c) => { land(c, 2); at(7, 33, 2, (x, y, k) => blade(x, y, 120 + rnd(k) * 130, pickBy(['#5fae4a', '#83b843', '#3f9a5c'], k), k)); at(4, 80, 2, (x, y, k) => { rock(x, y + 6, 40 + rnd(k) * 24, mix(c, '#000000', 0.15)); urchin(x + 46, y - 6, 17, '#8e4fc0'); }); },
  ],
  wreck: [
    (c) => { land(c, 0); at(7, 2, 0, (x, y, k) => rock(x, y, 80 + rnd(k) * 70, c)); },
    (c, water) => { land(c, 1); ship(W * 0.45, TALL - 80, c, water[1]); at(3, 31, 1, (x, y, k) => branch(x, y, 26 + rnd(k) * 12, -PI / 2, 10, c, 3)); },
    (c) => {
      land(c, 2);
      at(2, 8, 2, (x, y) => chest(x, y + 4));
      at(3, 44, 2, (x, y, k) => fan(x, y, 38 + rnd(k) * 14, '#c4568e', '#8c3b72'));
      at(4, 77, 2, (x, y, k) => rock(x, y + 6, 36 + rnd(k) * 24, mix(c, '#000000', 0.2)));
    },
  ],
  deep: [
    (c) => { land(c, 0); at(8, 6, 0, (x, y, k) => spire(x, y, 130 + rnd(k) * 210, c)); },
    (c) => { land(c, 1); at(5, 19, 1, (x, y, k) => spire(x, y, 70 + rnd(k) * 120, c)); at(6, 55, 1, (x, y, k) => bulb(x, y, 50 + rnd(k) * 50, '#4fd6c8')); },
    (c) => { land(c, 2); at(6, 28, 2, (x, y, k) => { for (const [d, h] of [[-20, 0.7], [0, 1], [18, 0.62]]) bulb(x + d, y, (56 + rnd(k) * 40) * h, pickBy(['#ff7ad0', '#59e0ff', '#a98bff'], k)); }); at(4, 70, 2, (x, y, k) => rock(x, y + 6, 40 + rnd(k) * 20, mix(c, '#000000', 0.3))); },
  ],
};
function blade(x, y, h, c, k) {
  const lean = (rnd(k + 0.3) - 0.5) * 50, on = (q) => x + lean * q + sin(q * 5 + k) * 12 * q;
  const p = [];
  for (let q = 0; q <= 1.01; q += 0.1) p.push([on(q), y - h * q]);
  line(p, 6, c);
  for (let q = 0.14, s = 1; q < 0.98; q += 26 / h, s = -s) oval(on(q) + s * 15, y - h * q - 7, 17, 5.5, c, -s * 0.5);
}
function urchin(x, y, r, c) {
  for (let a = PI; a <= TAU + 0.01; a += PI / 9) line([[x, y], [x + cos(a) * r * 1.6, y + sin(a) * r * 1.6]], 3, c);
  circle(x, y, r, c);
}
function chest(x, y) {
  glow(x, y - 48, 85, '#ffd45c', '66');
  box(x - 36, y - 38, 72, 38, '#7a4a2c', 5);
  poly('#8f5a36', [x - 38, y - 48], [x - 30, y - 82], [x + 42, y - 74], [x + 36, y - 44]);
  for (let i = 0; i < 7; i++) circle(x - 27 + i * 9, y - 40 - (i % 2) * 6, 7.5, i % 3 ? '#ffc93c' : '#ffe58a');
  box(x - 36, y - 24, 72, 6, '#ffc93c');
  box(x - 6, y - 28, 12, 15, '#ffe58a', 3);
}
const spire = (x, y, h, c) => poly(c, [x - h * 0.24, y], [x - h * 0.12, y - h * 0.5], [x - 7, y - h], [x + 7, y - h], [x + h * 0.1, y - h * 0.62], [x + h * 0.22, y]);
function bulb(x, y, h, c) {
  line([[x, y], [x + 4, y - h * 0.5], [x, y - h]], 4, mix(c, '#0a0b28', 0.55));
  glow(x, y - h, 34, c, '88');
  circle(x, y - h, 7.5, c);
  circle(x - 2, y - h - 2, 2.6, '#ffffffcc');
}

function strips(id) {
  if (!cache.has(id)) {
    const { rows, water } = SEA[id];
    cache.set(id, rows.map((c, i) => {
      const cv = document.createElement('canvas');
      cv.width = W;
      cv.height = TALL;
      const was = use(cv.getContext('2d'));
      g.lineCap = g.lineJoin = 'round';
      PAINT[id][i](c, water);
      use(was);
      return cv;
    }));
  }
  return cache.get(id);
}
export const ready = (id) => { strips(id); };

/** v: { W, H, t, run (how far along), down (0 at the top of the sea to 1 at the bottom), deep (how
    many pixels of sea there are below the screen), above (and above it), z (scale) } */
export function sea(id, v) {
  const { water, light } = SEA[id], { t, run, down, z } = v, w = v.W, h = v.H;
  g.fillStyle = shade(0, h, mix(water[0], water[1], min(1, down * 1.1)), mix(water[1], water[2], down * 0.6), water[2]);
  g.fillRect(0, 0, w, h);
  if (light) {
    // Light from the top, less of it further down.
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const x = ((i + 0.5) / 6) * w * 1.3 - w * 0.1 + sin(t * 0.25 + i * 2) * 40, s = 34 + rnd(i) * 60;
      const f = g.createLinearGradient(0, 0, 0, h * 0.85);
      f.addColorStop(0, `rgba(210,255,240,${0.17 * light * (1 - down * 0.75) * (0.7 + 0.3 * sin(t * 0.7 + i))})`);
      f.addColorStop(1, 'rgba(210,255,240,0)');
      g.fillStyle = f;
      g.beginPath();
      g.moveTo(x, -10);
      g.lineTo(x + s, -10);
      g.lineTo(x + s * 2.1 - h * 0.35, h);
      g.lineTo(x - s * 0.8 - h * 0.35, h);
      g.fill();
    }
    g.restore();
  } else for (let i = 0; i < 5; i++) jelly(((i * 330 + 90 - run * 0.09) % (w + 200) + w + 200) % (w + 200) - 100, h * (0.16 + rnd(i) * 0.5) + sin(t * 0.8 + i) * 16 - v.above * 0.1 + 20, 20 + rnd(i + 3) * 15, t, i);
  strips(id).forEach((cv, i) => {
    const sw = W * z, sh = TALL * z, y = h - sh + (v.deep * [0.1, 0.24, 0.62][i]) + [10, 26, 44][i] * z;
    if (y > h) return;
    for (let x = -((run * SPEED[i]) % sw); x < w; x += sw) g.drawImage(cv, x, y, sw + 1, sh);
  });
  // The waves, when he's up near them.
  const top = 26 - v.above;
  if (top > -24) {
    g.fillStyle = mix(water[0], '#ffffff', 0.55);
    g.beginPath();
    g.moveTo(0, -30);
    for (let x = 0; x <= w + 20; x += 20) g.lineTo(x, top + sin(x * 0.03 + run * 0.02 + t * 1.6) * 6);
    g.lineTo(w + 20, -30);
    g.fill();
  }
}
function jelly(x, y, r, t, i) {
  const c = pickBy(['#ff8fd8', '#7fe8ff', '#b79bff'], i), p = 1 + 0.1 * sin(t * 2.4 + i);
  glow(x, y, r * 3, c, '55');
  g.globalAlpha = 0.8;
  for (let k = -2; k <= 2; k++) line([0, 1, 2, 3, 4].map((q) => [x + k * r * 0.34 + sin(t * 2 + q + k) * 3, y + q * r * 0.45]), 2.4, c);
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, r * p, r / p, 0, PI, TAU);
  g.fill();
  g.globalAlpha = 1;
}
/** Specks that drift by nearer than the sub, and shadows of far-off fish. */
export function specks(v) {
  const { t, run, W: w, H: h } = v;
  if (calm.matches) return;
  for (let i = 0; i < 26; i++) {
    const sp = 0.7 + rnd(i) * 0.7, x = ((rnd(i + 9) * w * 2 - run * sp) % (w + 40) + w + 40) % (w + 40) - 20;
    const y = ((rnd(i + 30) * h - t * (5 + rnd(i) * 9) - v.above * sp) % h + h) % h;
    circle(x, y, 1.2 + rnd(i + 4) * 1.8, '#ffffff55');
  }
}
