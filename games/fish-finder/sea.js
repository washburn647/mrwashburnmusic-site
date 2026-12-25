/* The sea: a reef, a kelp forest, a shipwreck and the deep. Each has its water, some light from
   above, four rows of scenery on the sea floor that slide by at their own speeds (painted once each,
   as strips that join up end to end; the last goes by in front of everything), and its own life far
   off: shoals, and now and then something big. */

import { g, use, sin, abs, cos, min, max, clamp, smooth, rnd, pickBy, mix, lerp, TAU, PI, circle, oval, poly, line, box, glow, shade, calm } from '../cat-on-a-wire/draw.js';

export const PLACES = ['reef', 'kelp', 'wreck', 'deep'];
const SEA = {
  reef: { water: ['#7ff0e2', '#22add0', '#0a5b98'], rows: ['#3cb0cb', '#1a7fae', '#0d5486', '#083a66'], light: 1, big: 'turtle', kinds: ['round', 'stripe', 'angel', 'turtle'] },
  kelp: { water: ['#a5ecaa', '#2ba085', '#0a4a58'], rows: ['#45a98b', '#1f7f70', '#0c5455', '#06363c'], light: 0.8, big: 'ray', kinds: ['seahorse', 'long', 'puffer', 'star'] },
  wreck: { water: ['#68a9ea', '#2c59b0', '#131d5a'], rows: ['#3d69b8', '#254791', '#162566', '#0d1545'], light: 0.5, big: 'shark', kinds: ['ray', 'sword', 'octopus', 'shark'] },
  deep: { water: ['#3d3f9e', '#1c1d64', '#060720'], rows: ['#2c2f7c', '#1c1e5a', '#0f1038', '#05061a'], light: 0, big: 'whale', kinds: ['angler', 'jelly', 'glow', 'squid'] },
};
export const kindsOf = (id) => SEA[id].kinds;

const W = 1600, TALL = 760, FINE = 1.4; // a strip, and how finely it's painted
const SPEED = [0.1, 0.24, 0.55, 1.25], SINK = [0.08, 0.2, 0.55, 1.1], LOW = [10, 30, 52, 74]; // for each row: how fast it goes by, how fast it drops out of sight, how low it sits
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
  box(x - r, y - 1, r * 2, 70, c);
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

/* A tall stack of rock, with holes to see through and things growing on it. */
function stack(x, y, w, h, c, k, hole) {
  const side = (s) => Array.from({ length: 7 }, (_, i) => [x + s * w * (0.62 - i * 0.045 + 0.09 * sin(i * 2.1 + k + s)), y - (h * i) / 6]);
  box(x - w * 0.62, y - 6, w * 1.24, 80, c);
  poly(c, ...side(-1), ...side(1).reverse());
  oval(x, y - h, w * 0.4, w * 0.13, c);
  if (hole) {
    g.save();
    g.globalCompositeOperation = 'destination-out';
    oval(x + w * 0.02, y - h * 0.6, w * 0.17, h * 0.1, '#000', 0.15);
    g.restore();
  }
}
/* A great arch. */
function arch(x, y, w, h, c) {
  g.strokeStyle = c;
  g.lineWidth = w * 0.24;
  g.beginPath();
  g.moveTo(x - w / 2, y + 20);
  g.bezierCurveTo(x - w * 0.52, y - h * 1.15, x + w * 0.42, y - h * 1.2, x + w / 2, y + 20);
  g.stroke();
  for (let i = 0; i < 5; i++) circle(x - w * 0.36 + i * w * 0.18, y - h * (0.72 + 0.16 * sin(i * 0.8)), w * 0.1, c);
}
const grass = (x, y, h, c, k) => { for (let i = -3; i <= 3; i++) line([[x + i * 5, y], [x + i * 9, y - h * (0.6 + rnd(k + i) * 0.4)], [x + i * 13 + 5, y - h * (0.9 + rnd(k + i) * 0.4)]], 4.5, c); };
const anemone = (x, y, r, c, tip) => {
  for (let i = -5; i <= 5; i++) {
    const a = -PI / 2 + i * 0.21, q = r * (1 - abs(i) * 0.035);
    line([[x + i * 3, y], [x + cos(a) * q * 0.6 + i, y + sin(a) * q * 0.6], [x + cos(a + 0.12) * q, y + sin(a + 0.12) * q]], 6.5, c);
    circle(x + cos(a + 0.12) * q, y + sin(a + 0.12) * q, 5, tip);
  }
  oval(x, y, r * 0.42, r * 0.22, mix(c, '#000000', 0.25));
};
const vent = (x, y, h) => {
  poly('#33256b', [x - 34, y], [x - 15, y - h], [x + 13, y - h], [x + 36, y]);
  line([[x - 12, y - h * 0.2], [x - 3, y - h * 0.5], [x - 8, y - h * 0.78]], 5, '#ff7a3c');
  glow(x, y - h, 75, '#ff7a3c', '99');
  oval(x - 1, y - h, 15, 6, '#ffd08a');
};

const PAINT = {
  reef: [
    (c) => { land(c, 0); arch(W * 0.28, TALL - 60, 330, 330, c); at(3, 12, 0, (x, y, k) => stack(x + 190, y, 130, 250 + rnd(k) * 230, c, k, k % 2)); at(6, 3, 0, (x, y, k) => branch(x, y, 44 + rnd(k) * 20, -PI / 2, 15, c, 3)); at(5, 40, 0, (x, y, k) => rock(x, y, 70 + rnd(k) * 50, c)); },
    (c) => { land(c, 1); at(3, 15, 1, (x, y, k) => stack(x, y, 96, 130 + rnd(k) * 190, c, k)); at(5, 9, 1, (x, y, k) => fan(x, y, 54 + rnd(k) * 30, mix(c, '#e0459a', 0.5), mix(c, '#e0459a', 0.2))); at(5, 60, 1, (x, y, k) => branch(x, y, 32 + rnd(k) * 12, -PI / 2, 12, mix(c, '#ff5f8a', 0.5), 3)); },
    (c) => {
      land(c, 2);
      at(4, 21, 2, (x, y, k) => branch(x, y, 34 + rnd(k) * 12, -PI / 2, 15, pickBy(['#ff6f61', '#ffa24a', '#f25f9c'], k), 3));
      at(4, 72, 2, (x, y, k) => { for (const [d, h] of [[-26, 60], [0, 94], [25, 70]]) tube(x + d, y, h + rnd(k) * 20, 25, pickBy(['#a06be0', '#ffc93c'], k), '#3b1f5e'); });
      at(5, 90, 2, (x, y, k) => rock(x, y + 6, 34 + rnd(k) * 26, mix(c, '#000000', 0.18)));
      at(4, 57, 2, (x, y, k) => anemone(x, y + 3, 48 + rnd(k) * 16, pickBy(['#ff9ad0', '#7be0c0', '#ffb45c'], k), '#fff6d0'));
    },
    (c) => { at(4, 11, 2, (x, y, k) => { branch(x, y + 40, 52 + rnd(k) * 20, -PI / 2 + 0.1, 24, c, 3); rock(x + 90, y + 50, 90, c); }); },
  ],
  kelp: [
    (c) => { land(c, 0); at(15, 5, 0, (x, y, k) => blade(x, y, 330 + rnd(k) * 320, c, k)); },
    (c) => { land(c, 1); at(10, 14, 1, (x, y, k) => blade(x, y, 240 + rnd(k) * 340, c, k)); at(4, 50, 1, (x, y, k) => rock(x, y, 50 + rnd(k) * 40, c)); },
    (c) => { land(c, 2); at(7, 33, 2, (x, y, k) => blade(x, y, 120 + rnd(k) * 130, pickBy(['#5fae4a', '#83b843', '#3f9a5c'], k), k)); at(4, 80, 2, (x, y, k) => { rock(x, y + 6, 40 + rnd(k) * 24, mix(c, '#000000', 0.15)); urchin(x + 46, y - 6, 17, '#b765e6'); }); at(6, 61, 2, (x, y, k) => grass(x, y + 6, 60 + rnd(k) * 30, pickBy(['#a6cf4a', '#57b56a'], k), k)); },
    (c) => { at(5, 17, 2, (x, y, k) => { blade(x, y + 30, 250 + rnd(k) * 190, c, k); blade(x + 46, y + 30, 170 + rnd(k) * 120, c, k + 7); }); },
  ],
  wreck: [
    (c, water) => { land(c, 0); at(2, 5, 0, (x, y, k) => stack(x + 330, y, 170, 330 + rnd(k) * 170, c, k)); g.save(); g.translate(W * 0.12, TALL - 90); g.scale(-0.8, 0.8); ship(0, 0, c, water[1]); g.restore(); at(7, 2, 0, (x, y, k) => rock(x, y, 80 + rnd(k) * 70, c)); },
    (c, water) => { land(c, 1); g.save(); g.translate(W * 0.5, TALL - 100); g.scale(1.5, 1.5); ship(0, 0, c, mix(water[1], '#ffd45c', 0.55)); g.restore(); at(3, 31, 1, (x, y, k) => branch(x, y, 26 + rnd(k) * 12, -PI / 2, 10, c, 3)); },
    (c) => {
      land(c, 2);
      at(2, 8, 2, (x, y) => chest(x, y + 4));
      at(3, 44, 2, (x, y, k) => fan(x, y, 38 + rnd(k) * 14, '#c4568e', '#8c3b72'));
      at(4, 77, 2, (x, y, k) => rock(x, y + 6, 36 + rnd(k) * 24, mix(c, '#000000', 0.2)));
      at(3, 25, 2, (x, y, k) => anemone(x, y + 3, 42 + rnd(k) * 14, '#8f7bf0', '#e0d6ff'));
      at(2, 66, 2, (x, y) => anchor(x, y - 38, '#5f7fb8'));
    },
    (c) => { at(4, 29, 2, (x, y, k) => { rock(x, y + 44, 100 + rnd(k) * 40, c); grass(x + 110, y + 40, 130, c, k); }); },
  ],
  deep: [
    (c) => { land(c, 0); at(8, 6, 0, (x, y, k) => spire(x, y, 200 + rnd(k) * 330, c)); },
    (c) => { land(c, 1); at(5, 19, 1, (x, y, k) => spire(x, y, 110 + rnd(k) * 190, c)); at(3, 41, 1, (x, y, k) => vent(x, y, 80 + rnd(k) * 50)); at(6, 55, 1, (x, y, k) => bulb(x, y, 50 + rnd(k) * 50, '#4fd6c8')); },
    (c) => { land(c, 2); at(6, 28, 2, (x, y, k) => { for (const [d, h] of [[-20, 0.7], [0, 1], [18, 0.62]]) bulb(x + d, y, (56 + rnd(k) * 40) * h, pickBy(['#ff7ad0', '#59e0ff', '#a98bff'], k)); }); at(4, 70, 2, (x, y, k) => rock(x, y + 6, 40 + rnd(k) * 20, mix(c, '#000000', 0.3))); at(4, 36, 2, (x, y, k) => anemone(x, y + 3, 46 + rnd(k) * 16, '#3a55c8', '#7ffbff')); },
    (c) => { at(5, 13, 2, (x, y, k) => spire(x, y + 40, 150 + rnd(k) * 130, c)); },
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
function anchor(x, y, c) {
  g.save();
  g.translate(x, y);
  g.rotate(0.4);
  line([[0, -40], [0, 38]], 11, c);
  line([[-20, -24], [20, -24]], 9, c);
  g.strokeStyle = c;
  g.lineWidth = 10;
  g.beginPath();
  g.arc(0, 6, 33, 0.25, PI - 0.25);
  g.moveTo(9, -49);
  g.arc(0, -49, 9, 0, TAU);
  g.stroke();
  g.restore();
}
function chest(x, y) {
  glow(x, y - 48, 85, '#ffd45c', '66');
  box(x - 36, y - 38, 72, 38, '#7a4a2c', 5);
  poly('#8f5a36', [x - 38, y - 48], [x - 30, y - 82], [x + 42, y - 74], [x + 36, y - 44]);
  for (let i = 0; i < 7; i++) circle(x - 27 + i * 9, y - 40 - (i % 2) * 6, 7.5, i % 3 ? '#ffc93c' : '#ffe58a');
  box(x - 36, y - 24, 72, 6, '#ffc93c');
  box(x - 6, y - 28, 12, 15, '#ffe58a', 3);
}
const spire = (x, y, h, c) => poly(c, [x - h * 0.27, y + 60], [x - h * 0.24, y], [x - h * 0.12, y - h * 0.5], [x - 7, y - h], [x + 7, y - h], [x + h * 0.1, y - h * 0.62], [x + h * 0.22, y], [x + h * 0.25, y + 60]);
function bulb(x, y, h, c) {
  line([[x, y], [x + 4, y - h * 0.5], [x, y - h]], 4, mix(c, '#0a0b28', 0.55));
  glow(x, y - h, 34, c, '88');
  circle(x, y - h, 7.5, c);
  circle(x - 2, y - h - 2, 2.6, '#ffffffcc');
}

function strips(id) {
  if (!cache.has(id)) {
    const { rows, water } = SEA[id];
    if (cache.size > 1) cache.delete(cache.keys().next().value); // only this one and the next are kept
    cache.set(id, rows.map((c, i) => {
      const cv = document.createElement('canvas');
      cv.width = W * FINE;
      cv.height = TALL * FINE;
      const was = use(cv.getContext('2d'));
      g.scale(FINE, FINE);
      g.lineCap = g.lineJoin = 'round';
      PAINT[id][i](c, water);
      if (i < 3) { // fainter towards the top, where it's further from the floor, and lit from above
        g.globalCompositeOperation = 'source-atop';
        const f = g.createLinearGradient(0, TALL * 0.2, 0, TALL);
        f.addColorStop(0, `${water[1]}${['cc', '99', '44'][i]}`);
        f.addColorStop(0.75, `${water[1]}${['44', '22', '00'][i]}`);
        f.addColorStop(1, `${water[2]}${['99', '88', '55'][i]}`);
        g.fillStyle = f;
        g.fillRect(0, 0, W, TALL);
      }
      use(was);
      return cv;
    }));
  }
  return cache.get(id);
}
/** Paints a place before it's needed. */
export const ready = (id) => { strips(id); };

function row(id, i, v) {
  const sw = W * v.z, sh = TALL * v.z, y = v.H - sh + v.deep * SINK[i] + LOW[i] * v.z;
  if (y > v.H) return;
  for (let x = -((v.run * SPEED[i]) % sw); x < v.W; x += sw) g.drawImage(strips(id)[i], x, y, sw + 1, sh);
}

/** v: { W, H, t, run (how far along), down (0 at the top of the sea to 1 at the bottom), deep (how
    many pixels of sea there are below the screen), above (and above it), z (scale), big (how far
    across something big is, 0 to 1, or null) } */
export function sea(id, v) {
  const { water, light, big } = SEA[id], { t, run, down, z } = v, w = v.W, h = v.H;
  g.fillStyle = shade(0, h, mix(water[0], water[1], min(1, down * 1.1)), mix(water[1], water[2], down * 0.35), mix(water[1], water[2], light ? 0.45 : 0.6)); // lighter behind the far rocks than on the near ones
  g.fillRect(-20, -20, w + 40, h + 40);
  if (light) {
    glow(w * 0.42, -h * 0.1 - v.above * 0.15, h * 0.75, '#f4fff0', light > 0.6 ? '88' : '44');
    rays(v, light);
  } else for (let i = 0; i < 6; i++) jelly(((i * 330 + 90 - run * 0.09) % (w + 200) + w + 200) % (w + 200) - 100, h * (0.12 + rnd(i) * 0.5) + sin(t * 0.8 + i) * 16 - v.above * 0.1 + 20, 18 + rnd(i + 3) * 20, t, i);
  row(id, 0, v);
  if (v.big != null) shadow(big, lerp(w + 420 * z, -420 * z, v.big), h * 0.34 + sin(v.big * 5) * 26, 1.25 * z, t, mix(water[1], water[2], 0.5));
  shoal(v, 0, mix(water[1], water[2], 0.45));
  row(id, 1, v);
  shoal(v, 1, mix(water[1], '#ffffff', 0.42));
  row(id, 2, v);
  if (light) ripples(v, light);
  // The waves, when he's up near them.
  const top = 26 - v.above;
  if (top > -24) {
    for (const [d, c] of [[9, mix(water[0], '#ffffff', 0.3)], [0, mix(water[0], '#ffffff', 0.72)]]) {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(0, -30);
      for (let x = 0; x <= w + 20; x += 20) g.lineTo(x, top + d + sin(x * 0.03 + run * 0.02 + t * 1.6 + d) * 6);
      g.lineTo(w + 20, -30);
      g.fill();
    }
  }
}
/** What goes by in front of the sub: dark plants, out along the bottom. */
export const front = (id, v) => row(id, 3, v);

function rays(v, light) {
  const { W: w, H: h, t, down } = v;
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 7; i++) {
    const x = ((i + 0.5) / 7) * w * 1.3 - w * 0.1 + sin(t * 0.25 + i * 2) * 40, s = 30 + rnd(i) * 70;
    const f = g.createLinearGradient(0, 0, 0, h * 0.9);
    f.addColorStop(0, `rgba(225,255,235,${0.2 * light * (1 - down * 0.7) * (0.65 + 0.35 * sin(t * 0.7 + i * 1.7))})`);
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
}
/* Light dancing on the sea floor. */
function ripples(v, light) {
  const y0 = v.H + v.deep * SINK[2] - 26 * v.z;
  if (y0 > v.H + 30 || calm.matches) return;
  g.globalAlpha = 0.2 * light;
  for (let i = 0; i < 12; i++) {
    const x = ((i * 137 - v.run * SPEED[2]) % (v.W + 160) + v.W + 160) % (v.W + 160) - 80, y = y0 + (i % 3) * 13;
    line([0, 1, 2, 3, 4].map((q) => [x + q * 17, y + sin(v.t * 2 + q * 1.5 + i) * 4]), 3, '#eafff0');
  }
  g.globalAlpha = 1;
}
/* A shoal of little fish that turn together. */
function shoal(v, k, c) {
  const n = 20, span = v.W + 500, s = (k ? 1.05 : 0.62) * v.z, x0 = span - 250 - ((v.t * (k ? 34 : 18) + v.run * (k ? 0.2 : 0.09) + k * 600) % span);
  const y0 = v.H * (k ? 0.24 : 0.42) + sin(v.t * 0.3 + k * 3) * v.H * 0.1 - v.above * 0.05;
  g.globalAlpha = k ? 0.6 : 0.55;
  for (let i = 0; i < n; i++) {
    const a = v.t * 0.7 + i * 0.35, x = x0 + (rnd(i + k) - 0.5) * 230 * s + sin(a) * 9, y = y0 + (rnd(i + 40 + k) - 0.5) * 110 * s + sin(a * 1.3 + i) * 7;
    const q = (7 + rnd(i + 7) * 4) * s, flick = sin(v.t * 9 + i) * q * 0.3;
    oval(x, y, q * 1.35, q * 0.6, c, sin(a) * 0.12);
    poly(c, [x + q, y], [x + q * 2.1, y - q * 0.65 + flick], [x + q * 2.1, y + q * 0.65 + flick]);
  }
  g.globalAlpha = 1;
}
/* Something big, a long way off. */
function shadow(kind, x, y, s, t, c) {
  const w = sin(t * 1.3);
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.globalAlpha = 0.72;
  g.fillStyle = c;
  g.beginPath();
  if (kind === 'whale') {
    g.moveTo(-190, 6);
    g.bezierCurveTo(-186, -66, -60, -78, 40, -46);
    g.bezierCurveTo(110, -26, 150, -12, 196, -14 + w * 14);
    g.bezierCurveTo(210, -44 + w * 20, 240, -52 + w * 20, 262, -44 + w * 22);
    g.bezierCurveTo(244, -26 + w * 20, 236, -14 + w * 18, 232, -4 + w * 18);
    g.bezierCurveTo(244, 6 + w * 18, 252, 18 + w * 20, 262, 32 + w * 22);
    g.bezierCurveTo(232, 34 + w * 20, 212, 20 + w * 18, 196, 6 + w * 14);
    g.bezierCurveTo(120, 34, 40, 62, -60, 62);
    g.bezierCurveTo(-140, 62, -190, 44, -190, 6);
    g.moveTo(-70, 48);
    g.quadraticCurveTo(-50, 100 + w * 14, -2, 108 + w * 18);
    g.quadraticCurveTo(-14, 72, -20, 44);
  } else if (kind === 'shark') {
    g.moveTo(-170, 4);
    g.bezierCurveTo(-120, -44, 0, -48, 130, -8 + w * 6);
    g.lineTo(186, -58 + w * 16);
    g.quadraticCurveTo(168, -8 + w * 14, 180, 34 + w * 16);
    g.lineTo(132, 10 + w * 6);
    g.bezierCurveTo(40, 42, -110, 40, -170, 4);
    g.moveTo(-30, -36);
    g.quadraticCurveTo(0, -92, 30, -96);
    g.quadraticCurveTo(20, -56, 34, -30);
    g.moveTo(-50, 28);
    g.quadraticCurveTo(-30, 76, 10, 86);
    g.quadraticCurveTo(-4, 50, 4, 26);
  } else if (kind === 'ray') {
    g.moveTo(-90, 0);
    g.quadraticCurveTo(-30, -26, 30, -104 + w * 50);
    g.quadraticCurveTo(38, -30, 76, 0);
    g.lineTo(210, 14 + w * 12);
    g.lineTo(76, 10);
    g.quadraticCurveTo(48, 36, 44, 92 - w * 46);
    g.quadraticCurveTo(-30, 26, -90, 0);
  } else {
    g.ellipse(0, 0, 92, 50, 0, 0, TAU);
    g.moveTo(-86, 6);
    g.ellipse(-112, -4, 32, 22, 0, 0, TAU);
    g.moveTo(-40, 20);
    g.quadraticCurveTo(-30, 96 + w * 26, 34, 116 + w * 32);
    g.quadraticCurveTo(12, 60, 2, 30);
    g.moveTo(66, 20);
    g.quadraticCurveTo(100, 54 - w * 10, 122, 52);
    g.quadraticCurveTo(106, 20, 80, 4);
  }
  g.fill();
  g.restore();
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
  for (let i = 0; i < 34; i++) {
    const sp = 0.7 + rnd(i) * 0.7, x = ((rnd(i + 9) * w * 2 - run * sp) % (w + 40) + w + 40) % (w + 40) - 20;
    const y = ((rnd(i + 30) * h - t * (5 + rnd(i) * 9) - v.above * sp) % h + h) % h;
    circle(x, y, 1.2 + rnd(i + 4) * 1.8, '#ffffff55');
  }
}
