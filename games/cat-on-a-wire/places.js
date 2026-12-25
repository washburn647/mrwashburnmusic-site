/* The places Mookie runs through: a city, a farm, the seaside and a snowy village. Each has its
   own sky (day, sunset, night), three rows that slide by at their own speeds, what moves in
   them, telephone poles, weather, and a crowd that comes out at night for a tune.

   Everything in a row is drawn in units of a 600-high screen, up from the bottom of the screen
   (y is negative), once by day and once by night. A row's picture is TILE wide and joins up
   with itself. "live" is what a row leaves for the game to draw as it moves. */

import {
  g,
  use,
  INK,
  TAU,
  PI,
  sin,
  cos,
  abs,
  floor,
  ceil,
  min,
  max,
  clamp,
  mix,
  rnd,
  pickBy,
  circle,
  oval,
  poly,
  line,
  box,
  glow,
  shade,
  smooth,
  star,
  calm,
} from './draw.js';

export const TILE = 1500;
const NAVY = '#0a2136';

/* ---- What the rows are made of ---- */

let L = TILE; // how wide the picture is, in units
let dark = false; // drawing the night one
let deep = 0.6; // how dark night makes this row
let live = [];
/** A colour, as it looks at this time of day. */
const at = (c, k = deep) => (dark ? mix(c, NAVY, k) : c);
const lamp = (c = '#ffd678', day = '#ffeab5') => (dark ? c : day);
/** Draws something at x, and again where it crosses the picture's ends. */
function put(x, w, fn) {
  for (const o of [0, -L, L])
    if (x + o + w > 0 && x + o - w < L) {
      g.save();
      g.translate(x + o, 0);
      fn();
      g.restore();
    }
}
/** Ground that rises and falls and joins up at the ends: [times across, height, start]. */
const ground =
  (base, ...waves) =>
  (x) =>
    -base - waves.reduce((a, [n, h, p]) => a + h * sin((x / L) * TAU * n + p), 0);
function land(y, fill) {
  g.fillStyle = fill;
  g.beginPath();
  g.moveTo(-5, 5);
  for (let x = -5; x <= L + 5; x += 6) g.lineTo(x, y(x));
  g.lineTo(L + 5, 5);
  g.closePath();
  g.fill();
}
const inside = (y, fn) => {
  g.save();
  g.beginPath();
  g.moveTo(-5, 5);
  for (let x = -5; x <= L + 5; x += 6) g.lineTo(x, y(x));
  g.lineTo(L + 5, 5);
  g.closePath();
  g.clip();
  fn();
  g.restore();
};

/* ---- The city ---- */

function house(x, w, h, win, u, c, i) {
  const y = -h,
    lit = mix(c, dark ? '#6fb0b0' : '#fff0c9', dark ? 0.14 : 0.35),
    low = mix(c, dark ? '#081c28' : '#8a3f48', 0.25),
    roof = mix(c, dark ? '#081c28' : '#7a3742', 0.42);
  const kind = floor(rnd(i + 0.6) * 6);
  if (kind === 0) {
    poly(roof, [x - 4 * u, y + 1], [x + w / 2, y - 34 * u], [x + w + 4 * u, y + 1]);
    poly(lit, [x + w / 2, y - 34 * u], [x + w + 4 * u, y + 1], [x + w - 6 * u, y + 1], [x + w / 2, y - 27 * u]);
    box(x + w * 0.2, y - 32 * u, 11 * u, 26 * u, roof);
  }
  if (kind === 1) {
    // a water tower
    const m = x + w * 0.5;
    for (const s of [-1, 1])
      line([[m + s * 13 * u, y], [m + s * 10 * u, y - 20 * u]], 3 * u, roof);
    box(m - 16 * u, y - 46 * u, 32 * u, 27 * u, c);
    box(m + 8 * u, y - 46 * u, 8 * u, 27 * u, lit);
    poly(roof, [m - 19 * u, y - 45 * u], [m, y - 62 * u], [m + 19 * u, y - 45 * u]);
  }
  if (kind === 2) {
    oval(x + w / 2, y + 2, w * 0.3, 30 * u, roof);
    oval(x + w / 2 + w * 0.08, y + 2, w * 0.17, 24 * u, lit);
    box(x + w / 2 - 1.5 * u, y - 48 * u, 3 * u, 22 * u, roof);
  }
  if (kind === 3) {
    box(x + w * 0.6, y - 30 * u, w * 0.26, 31 * u, c);
    box(x + w * 0.57, y - 34 * u, w * 0.32, 6 * u, roof);
    line([[x + w * 0.25, y], [x + w * 0.25, y - 36 * u], [x + w * 0.25, y - 28 * u], [x + w * 0.38, y - 32 * u]], 2 * u, roof);
  }
  if (kind === 4) {
    poly(roof, [x + w * 0.32, y + 1], [x + w * 0.5, y - 66 * u], [x + w * 0.68, y + 1]);
    poly(lit, [x + w * 0.5, y - 66 * u], [x + w * 0.68, y + 1], [x + w * 0.58, y + 1]);
  }
  if (kind === 5) for (let k = 0; k < 3; k++) box(x + w * (0.12 + k * 0.3), y - (12 + (k % 2) * 8) * u, 12 * u, 24 * u, roof);
  g.fillStyle = shade(y, 0, c, low);
  g.fillRect(x, y, w + 0.6, h + 2);
  box(x + w - 5 * u, y, 5 * u, h, lit);
  box(x - 2 * u, y - 3 * u, w + 4 * u, 7 * u, roof);
  const ww = 15 * u,
    wh = 21 * u,
    cols = max(1, floor((w - 16 * u) / (28 * u))),
    gap = (w - cols * ww) / (cols + 1);
  for (let r = 0; r * 38 * u < h - 40 * u; r++)
    for (let k = 0; k < cols; k++) {
      const q = rnd(i * 31 + r * 7 + k),
        wx = x + gap + k * (ww + gap),
        wy = y + (18 + r * 38) * u,
        on = q < win * (dark ? 1 : 0.35);
      box(wx, wy, ww, wh, on ? lamp('#ffd678', '#ffe9ae') : mix(c, dark ? '#081c28' : '#6d3b4a', dark ? 0.4 : 0.32), 2 * u);
      if (u < 1) continue;
      line([[wx + ww / 2, wy], [wx + ww / 2, wy + wh]], 1.4 * u, c);
      line([[wx, wy + wh / 2], [wx + ww, wy + wh / 2]], 1.4 * u, c);
      box(wx - 2 * u, wy + wh, ww + 4 * u, 3.5 * u, lit);
      if (q > 0.9) {
        oval(wx + ww / 2, wy + wh - 2 * u, 9 * u, 5 * u, dark ? '#1c5a4c' : '#5f9a5b');
        for (const s of [-5, 1, 6]) circle(wx + ww / 2 + s * u, wy + wh - 5 * u, 2 * u, dark ? '#c0566a' : '#ff8d86');
      }
      if (on && q < 0.09) {
        oval(wx + ww / 2, wy + wh - 4 * u, 5 * u, 6 * u, INK);
        poly(
          INK,
          [wx + 3 * u, wy + 13 * u],
          [wx + 3.5 * u, wy + 6 * u],
          [wx + ww / 2, wy + 11 * u],
          [wx + ww - 3.5 * u, wy + 6 * u],
          [wx + ww - 3 * u, wy + 13 * u],
        );
      }
    }
}
const street = (day, night, unit, tall, win, seed) => () => {
  let x = 0;
  for (let i = seed; x < L; i++) {
    let w = unit * (0.7 + rnd(i) * 0.7);
    if (L - x - w < unit * 0.7) w = L - x;
    house(x, w, tall * (0.5 + rnd(i + 0.3) * 0.62), win, unit / 100, pickBy(dark ? night : day, i), i);
    x += w;
  }
};

/* ---- The farm ---- */

function tree(x, y, s, c, fruit) {
  put(x, 40 * s, () => {
    box(-4 * s, y - 26 * s, 8 * s, 30 * s, at('#7a5236'));
    const lo = at(mix(c, '#173c2c', 0.22)),
      mid = at(c),
      hi = at(mix(c, '#fff3b0', 0.3));
    for (const [a, b, r] of [[-15, -34, 17], [15, -34, 17], [0, -26, 18]])
      circle(a * s, y + b * s, r * s, lo);
    for (const [a, b, r] of [[-11, -44, 16], [12, -46, 16], [0, -56, 17]])
      circle(a * s, y + b * s, r * s, mid);
    circle(6 * s, y - 60 * s, 9 * s, hi);
    circle(17 * s, y - 51 * s, 6 * s, hi);
    if (fruit)
      for (const [a, b] of [[-14, -38], [2, -47], [14, -33], [-3, -29], [-8, -56]])
        circle(a * s, y + b * s, 3.1 * s, at(fruit, deep * 0.7));
  });
}
function haystack(x, y, s) {
  put(x, 30 * s, () => {
    const c = at('#f0c25a');
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(0, y, 24 * s, 27 * s, 0, PI, TAU);
    g.fill();
    oval(7 * s, y - 13 * s, 9 * s, 12 * s, at('#ffdd86'));
    g.lineCap = 'round';
    for (const [a, b] of [[-14, -6], [-5, -14], [4, -5], [13, -9], [-9, -20]])
      line([[a * s, (b + 3) * s + y], [(a + 5) * s, (b - 2) * s + y]], 1.6 * s, at('#c8923a'));
  });
}
function cowSmall(x, y, s, flip) {
  put(x, 24 * s, () => {
    g.translate(0, y);
    g.scale(flip ? -s : s, s);
    const w = at('#fff8ec', deep * 0.75),
      b = at('#3a2f33');
    for (const a of [-9, -5, 6, 10]) box(a, -8, 2.6, 9, w);
    box(-13, -18, 26, 12, w, 5);
    oval(-5, -14, 5, 3.6, b);
    oval(6, -10, 4, 3, b);
    box(11, -23, 9, 9, w, 3);
    box(16, -18, 5.5, 5, at('#f3a7a0'), 2);
    circle(15, -20, 1, b);
    line([[-13, -15], [-16, -7]], 1.4, w);
  });
}
function barn(x, y) {
  put(x, 140, () => {
    const red = at('#c9483a'),
      hi = at('#e0634c'),
      trim = at('#fff3dc', deep * 0.8),
      roof = at('#6d4a4a');
    // the silo beside it
    box(66, y - 122, 34, 124, at('#d6dcd8'));
    box(88, y - 122, 12, 124, at('#eef2ea'));
    for (let k = 0; k < 4; k++) box(66, y - 100 + k * 28, 34, 3, at('#a9b5b2'));
    g.fillStyle = at('#8f5a50');
    g.beginPath();
    g.ellipse(83, y - 121, 18, 17, 0, PI, TAU);
    g.fill();
    poly(red, [-60, y + 2], [-60, y - 52], [-46, y - 80], [0, y - 104], [46, y - 80], [60, y - 52], [60, y + 2]);
    for (let k = -50; k < 60; k += 12)
      line([[k, y], [k, y - 54]], 1.3, at('#a93a30'));
    poly(hi, [40, y + 2], [40, y - 60], [60, y - 52], [60, y + 2]);
    g.lineJoin = 'round';
    line([[-65, y - 48], [-49, y - 82], [0, y - 108], [49, y - 82], [65, y - 48]], 7, roof);
    box(-21, y - 46, 42, 48, at('#8d3029'));
    g.lineCap = 'butt';
    for (const p of [[[-21, y], [-21, y - 46], [21, y - 46], [21, y]], [[-21, y], [21, y - 46]], [[21, y], [-21, y - 46]], [[0, y], [0, y - 46]]])
      line(p, 3.4, trim);
    box(-10, y - 80, 20, 18, trim, 2);
    box(-7, y - 77, 14, 12, lamp('#ffd678', '#5b3a3a'));
  });
}
function farmhouse(x, y) {
  put(x, 70, () => {
    const wall = at('#fff4dd'),
      roof = at('#5d7f96');
    box(22, y - 96, 13, 30, at('#b0604a'));
    live.push({ kind: 'smoke', x: x + 28, y: y - 98 });
    box(-42, y - 50, 84, 52, wall);
    box(30, y - 50, 12, 52, at('#ffffff'));
    poly(roof, [-52, y - 46], [-26, y - 84], [26, y - 84], [52, y - 46]);
    poly(at('#7597ab'), [18, y - 84], [26, y - 84], [52, y - 46], [44, y - 46]);
    for (const a of [-32, 14]) {
      box(a, y - 38, 17, 18, lamp('#ffd678', '#9cc7d6'), 2);
      line([[a + 8.5, y - 38], [a + 8.5, y - 20]], 2, wall);
      line([[a, y - 29], [a + 17, y - 29]], 2, wall);
    }
    box(-9, y - 30, 16, 32, at('#c9483a'), 3);
    circle(3, y - 14, 1.6, lamp());
  });
}
function millTower(x, y, s) {
  put(x, 60 * s, () => {
    poly(at('#f7ead0'), [-20 * s, y + 3], [-13 * s, y - 92 * s], [13 * s, y - 92 * s], [20 * s, y + 3]);
    poly(at('#ffffff'), [9 * s, y + 3], [6 * s, y - 92 * s], [13 * s, y - 92 * s], [20 * s, y + 3]);
    g.fillStyle = at('#b5523f');
    g.beginPath();
    g.ellipse(0, y - 91 * s, 17 * s, 20 * s, 0, PI, TAU);
    g.fill();
    box(-6 * s, y - 24 * s, 12 * s, 26 * s, at('#7a5236'), 5 * s);
    for (const b of [-48, -72]) box(-4 * s, y + b * s, 8 * s, 10 * s, lamp('#ffd678', '#8db7c4'), 2);
  });
  live.push({ kind: 'mill', x, y: y - 94 * s, s });
}
function sunflower(x, y, h, i) {
  put(x, 24, () => {
    const lean = (rnd(i) - 0.5) * 10,
      stem = at('#3f7d3c');
    g.lineCap = 'round';
    g.strokeStyle = stem;
    g.lineWidth = 3.4;
    g.beginPath();
    g.moveTo(0, y + 4);
    g.quadraticCurveTo(lean * 0.2, y - h / 2, lean, y - h);
    g.stroke();
    oval(lean * 0.4 - 8, y - h * 0.42, 9, 4, stem, 0.5);
    oval(lean * 0.5 + 8, y - h * 0.58, 9, 4, stem, -0.5);
    for (let a = 0; a < 12; a++)
      oval(
        lean + cos((a / 12) * TAU) * 10,
        y - h + sin((a / 12) * TAU) * 10,
        6.5,
        3.3,
        at(a % 2 ? '#ffc933' : '#ffb21f', deep * 0.72),
        (a / 12) * TAU,
      );
    circle(lean, y - h, 7.4, at('#6b4226'));
    circle(lean - 1.5, y - h - 1.5, 4, at('#8b5a33'));
  });
}
function pumpkin(x, y, s) {
  put(x, 20 * s, () => {
    for (const [a, r] of [[-7, 7], [7, 7], [0, 7.6]])
      oval(a * s, y - 7 * s, r * s, 8.4 * s, at(a ? '#e2741f' : '#f68d32', deep * 0.75));
    line([[0, y - 15 * s], [2 * s, y - 20 * s]], 3 * s, at('#5f7d38'));
  });
}
function tractor(x, y) {
  put(x, 60, () => {
    const c = at('#3f9d57'),
      tire = at('#2c2c33', 0.4),
      hub = at('#ffd04a', deep * 0.7);
    box(-34, y - 38, 48, 20, c, 6);
    box(-14, y - 66, 34, 32, at('#2f7f45'), 4);
    box(-9, y - 61, 24, 17, lamp('#ffe39a', '#cdeaf0'), 3);
    box(-18, y - 71, 42, 7, at('#ffd04a', deep * 0.7), 3);
    box(-27, y - 56, 4, 20, at('#55565e'));
    live.push({ kind: 'smoke', x: x - 25, y: y - 58, s: 0.6 });
    circle(16, y - 20, 22, tire);
    circle(16, y - 20, 11, hub);
    circle(16, y - 20, 4, tire);
    circle(-26, y - 12, 13, tire);
    circle(-26, y - 12, 6.5, hub);
    box(-41, y - 30, 7, 8, lamp('#fff2b8', '#fff6d8'), 2);
  });
}
function scarecrow(x, y) {
  put(x, 50, () => {
    g.lineCap = 'round';
    line([[0, y + 4], [0, y - 70]], 5, at('#8a5a3a'));
    line([[-34, y - 52], [34, y - 52]], 5, at('#8a5a3a'));
    poly(at('#4a78b0'), [-30, y - 60], [30, y - 60], [30, y - 46], [15, y - 44], [17, y - 18], [-17, y - 18], [-15, y - 44], [-30, y - 46]);
    box(-5, y - 40, 9, 9, at('#e0a23a'));
    for (const s of [-1, 1])
      for (const a of [-5, 0, 5])
        line([[s * 30, y - 53], [s * 39, y - 53 + a]], 2, at('#f0c25a'));
    circle(0, y - 74, 12, at('#f4d9a0'));
    circle(-4, y - 75, 1.7, INK);
    circle(4, y - 75, 1.7, INK);
    line([[-4, y - 68], [0, y - 66.5], [4, y - 68]], 1.5, INK);
    oval(0, y - 83, 18, 4, at('#b5713a'));
    poly(at('#b5713a'), [-10, y - 83], [-5, y - 98], [6, y - 98], [10, y - 83]);
    box(-9.5, y - 88, 19, 4, at('#c9483a'));
  });
}
const FARM = [
  () => {
    // far hills, fields and a village
    const back = ground(196, [2, 20, 0.4], [5, 8, 1.7]),
      front = ground(142, [3, 17, 2.2], [7, 5, 0.3]);
    land(back, shade(-230, -60, at('#b4dcc0'), at('#8cc6a0')));
    inside(back, () => {
      for (let i = 0; i < 9; i++)
        put(((i + rnd(i)) * L) / 9, 90, () => {
          g.rotate(-0.12);
          poly(at(['#d9e29a', '#9fd09a', '#c5dc98', '#f0dc93'][i % 4]), [-60, -205], [36, -222], [62, -150], [-38, -140]);
          for (let k = 0; k < 5; k++)
            line([[-50 + k * 18, -206 - k * 2], [-30 + k * 18, -142]], 1.6, at('#86bf8c'));
        });
    });
    for (let i = 0; i < 34; i++) {
      const x = rnd(i * 3.3) * L;
      put(x, 10, () => {
        const y = back(x);
        circle(0, y - 5, 6 + rnd(i) * 4, at('#7db795'));
        circle(6, y - 3, 5, at('#74ae8c'));
      });
    }
    const vx = L * 0.3;
    [[-60, '#f7e6c8', 24], [-30, '#f3cfae', 30], [32, '#fbeed6', 26], [62, '#efd0b0', 32], [94, '#f7e6c8', 24]].forEach(([a, c, w], i) =>
      put(vx + a, 30, () => {
        const y = back(vx + a) + 8,
          h = 20 + (i % 2) * 6;
        box(-w / 2, y - h, w, h, at(c));
        poly(at('#cf7a5c'), [-w / 2 - 3, y - h], [0, y - h - 13], [w / 2 + 3, y - h]);
        box(-3, y - h + 7, 6, 7, lamp('#ffd678', '#8faeb5'), 1);
      }),
    );
    put(vx, 40, () => {
      const y = back(vx) + 8;
      box(-9, y - 52, 18, 52, at('#fff2da'));
      poly(at('#b8604a'), [-12, y - 51], [0, y - 84], [12, y - 51]);
      circle(0, y - 38, 4.6, lamp());
    });
    land(front, shade(-175, 0, at('#9ed08a'), at('#74b378')));
    inside(front, () => {
      for (let i = 0; i < 6; i++)
        put(((i + 0.3 + rnd(i + 5) * 0.5) * L) / 6, 130, () => {
          for (let k = 0; k < 8; k++)
            line([[-90 + k * 22, 0], [-40 + k * 11, -190]], 3.4, at(i % 2 ? '#8cc47c' : '#b9d98a'));
        });
    });
    for (let i = 0; i < 12; i++) {
      const x = rnd(i * 5.1 + 2) * L;
      tree(x, front(x) + 4, 0.42 + rnd(i) * 0.2, '#69a86d');
    }
  },
  () => {
    // the farmyard
    const y = ground(92, [2, 17, 1.1], [5, 6, 2.5]);
    for (let i = 0; i < 11; i++) {
      const x = rnd(i * 7.7 + 1) * L;
      tree(x, y(x) + 6, 0.75 + rnd(i) * 0.35, pickBy(['#5fa155', '#6fae57', '#4f9560'], i));
    }
    barn(L * 0.17, y(L * 0.17) + 6);
    farmhouse(L * 0.34, y(L * 0.34) + 5);
    millTower(L * 0.6, y(L * 0.6) + 5, 1.12);
    land(y, shade(-125, 0, at('#84c069'), at('#5a9f57')));
    inside(y, () => {
      for (let i = 0; i < 5; i++)
        put(((i + 0.6) * L) / 5, 150, () => {
          for (let k = 0; k < 9; k++)
            line([[-130 + k * 32, 4], [-52 + k * 13, -120]], 5, at(i % 2 ? '#74b45f' : '#96c96f'));
        });
    });
    for (const [a, s] of [[0.445, 1], [0.48, 0.8], [0.79, 1.05], [0.835, 0.8], [0.05, 0.85]])
      haystack(L * a, y(L * a) + 9, s);
    for (const [a, s, f] of [[0.7, 1.05, 0], [0.735, 0.85, 1], [0.53, 0.9, 1], [0.93, 1, 0]])
      cowSmall(L * a, y(L * a) + 12, s * 1.15, f);
    for (const a of [0.255, 0.275, 0.9, 0.97]) tree(L * a, y(L * a) + 12, 0.95, '#5c9f52', '#e2503f');
  },
  () => {
    // the near meadow: a fence, sunflowers, a tractor
    const y = ground(52, [2, 8, 0.2], [3, 6, 2]),
      wood = at('#b98a5c'),
      pale = at('#dcb283');
    const posts = floor(L / 64),
      gap = L / posts;
    for (let k = 0; k <= posts; k++)
      for (const [h, w] of [[34, 7], [17, 7]]) {
        const a = k * gap,
          b = a + gap;
        line([[a, y(a) - h], [b, y(b) - h]], w, wood);
        line([[a, y(a) - h - 2.4], [b, y(b) - h - 2.4]], 2, pale);
      }
    for (let k = 0; k <= posts; k++) {
      const a = k * gap;
      box(a - 5, y(a) - 46, 10, 50, wood, 3);
      box(a + 1, y(a) - 45, 3, 48, pale, 1);
    }
    for (const [c, n] of [[0.1, 7], [0.33, 5], [0.72, 8]])
      for (let i = 0; i < n; i++) {
        const x = L * c + i * 21 - n * 10;
        sunflower(x, y(x) + 8, 62 + rnd(i + c * 50) * 34, i + c * 90);
      }
    tractor(L * 0.53, y(L * 0.53) + 6);
    scarecrow(L * 0.9, y(L * 0.9) + 8);
    land((x) => y(x) + 4, shade(-66, 0, at('#5cab52'), at('#387f45')));
    g.lineCap = 'round';
    for (let i = 0; i < 90; i++) {
      const x = rnd(i * 1.9) * L,
        b = y(x) + 8 + rnd(i) * 26,
        h = 9 + rnd(i + 0.4) * 9;
      put(x, 10, () => {
        for (const a of [-5, 0, 5])
          line([[0, b], [a, b - h + abs(a) * 0.5]], 2, at(i % 2 ? '#7cc765' : '#4b9a4c'));
        if (i % 5 === 0) circle(0, b - h - 1, 3, at(['#fff3d6', '#ff9d7c', '#ffd34d'][i % 3], deep * 0.7));
      });
    }
    for (const [a, s] of [[0.205, 1], [0.225, 0.8], [0.24, 1.1], [0.62, 0.9], [0.64, 1.15], [0.985, 0.95]])
      pumpkin(L * a, y(L * a) + 16, s);
  },
];

/* ---- The seaside ---- */

const SEA = 224; // how high up the screen the horizon is
function lighthouse(x, y, s) {
  put(x, 50 * s, () => {
    const p = (a, b) => [a * s, y + b * s];
    poly(at('#fff8ea', deep * 0.85), p(-19, 3), p(-12, -118), p(12, -118), p(19, 3));
    for (const [b, h] of [[-30, 24], [-78, 22]]) {
      const w = (v) => 19 + (v + 0) * (7 / 118);
      poly(at('#d9473a'), p(-w(b), b), p(w(b), b), p(w(b - h), b - h), p(-w(b - h), b - h));
    }
    poly('#0a213622', p(6, 3), p(4, -118), p(12, -118), p(19, 3));
    box(-17 * s, y - 124 * s, 34 * s, 7 * s, at('#3c4a55'), 2);
    box(-10 * s, y - 144 * s, 20 * s, 21 * s, lamp('#fff0a8', '#fff1b5'));
    line([p(0, -144), p(0, -123)], 2 * s, at('#3c4a55'));
    poly(at('#d9473a'), p(-14, -143), p(0, -160), p(14, -143));
    circle(0, y - 162 * s, 2.6 * s, at('#3c4a55'));
    box(-5 * s, y - 18 * s, 10 * s, 20 * s, at('#7a5236'), 4 * s);
    for (const b of [-60, -100]) box(-3.5 * s, y + b * s, 7 * s, 10 * s, lamp('#ffd678', '#7fb0c4'), 2);
  });
  live.push({ kind: 'beam', x, y: y - 134 * s, s });
}
function rock(x, y, w, h, i) {
  put(x, w, () => {
    const c = at('#8b8a86'),
      p = [];
    for (let k = 0; k <= 7; k++) p.push([-w / 2 + (w * k) / 7, y - h * sin((k / 7) * PI) * (0.75 + rnd(i + k) * 0.35)]);
    poly(c, [-w / 2, y + 4], ...p, [w / 2, y + 4]);
    poly(at('#a9a69e'), [w * 0.05, y + 4], ...p.slice(4), [w / 2, y + 4]);
  });
}
const PAINT = ['#f3b562', '#ef7f6c', '#8ec7c4', '#f6e2b8', '#7fa9d0', '#f29ba6', '#a6cf9a', '#fbd16b'];
function quay(x0, y) {
  // harbour houses, shoulder to shoulder on a stone wall
  let x = x0;
  for (let i = 0; i < 10; i++) {
    const w = 36 + rnd(i + 3) * 14,
      h = 58 + rnd(i + 8) * 42,
      m = x + w / 2,
      c = PAINT[i % PAINT.length],
      roof = at(i % 3 === 1 ? '#5f7f94' : '#cf6a4c');
    put(m, w, () => {
      box(-w / 2, y - h, w + 0.5, h, at(c));
      box(w / 2 - 5, y - h, 5, h, at(mix(c, '#ffffff', 0.35)));
      if (i % 2) poly(roof, [-w / 2 - 2, y - h + 1], [0, y - h - 22], [w / 2 + 2, y - h + 1]);
      else {
        poly(roof, [-w / 2 - 2, y - h + 1], [-w / 2 + 6, y - h - 15], [w / 2 - 6, y - h - 15], [w / 2 + 2, y - h + 1]);
        box(w / 2 - 14, y - h - 24, 7, 14, at('#9c5b48'));
      }
      for (let r = 0; r < floor((h - 26) / 23); r++)
        for (const a of [-0.24, 0.24]) {
          const on = rnd(i * 9 + r * 3 + a) < (dark ? 0.66 : 0.3);
          box(w * a - 5, y - h + 10 + r * 23, 10, 13, on ? lamp() : at(mix(c, '#33485a', 0.55)), 1.5);
          box(w * a - 6.5, y - h + 23 + r * 23, 13, 2.4, at('#fff4dd'));
        }
      box(-6, y - 18, 12, 18, at(i % 2 ? '#3f6f86' : '#a8483c'), 2);
      if (i % 3 === 0) {
        poly(at('#fff4dd'), [-15, y - 20], [15, y - 20], [18, y - 13], [-18, y - 13]);
        for (const a of [-12, -2, 8]) poly(at('#e0604c'), [a, y - 20], [a + 5, y - 20], [a + 6, y - 13], [a, y - 13]);
      }
    });
    x += w;
  }
  put((x0 + x) / 2, (x - x0) / 2 + 20, () => {
    const w = (x - x0) / 2 + 14;
    box(-w, y - 1, w * 2, 60, at('#b9a88f'));
    box(-w, y - 3, w * 2, 6, at('#dccbb0'));
    for (let k = 0; k < 40; k++) box(-w + rnd(k) * w * 1.94, y + 10 + floor(rnd(k + 0.5) * 4) * 10, 13, 5, at('#a3927b'), 2);
  });
}
function hut(x, y, c, i) {
  put(x, 40, () => {
    const w = 26,
      h = 58,
      pale = at('#fffaf0', deep * 0.85),
      col = at(c);
    for (let k = 0; k < 6; k++) box(-w + (k * w) / 3, y - h, w / 3 + 0.4, h, k % 2 ? pale : col);
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(-w, y - h);
    g.lineTo(0, y - h - 26);
    g.lineTo(w, y - h);
    g.fill();
    g.lineJoin = 'round';
    line([[-w - 6, y - h + 5], [0, y - h - 29], [w + 6, y - h + 5]], 6, pale);
    box(-10, y - 42, 20, 42, at('#fff4dd'), 3);
    box(-10, y - 42, 9.4, 42, at('#ead9bd'), 3);
    circle(-3, y - 21, 1.8, at('#8a5a3a'));
    star(0, y - h - 9, 6, pale);
    if (i === 1) {
      circle(17, y - 33, 8, at('#e8503f'));
      circle(17, y - 33, 4, at('#fffaf0'));
    }
  });
}
function lampPost(x, y, h, snow) {
  put(x, 20, () => {
    const c = at('#33474f', 0.4);
    box(-2.6, y - h, 5.2, h, c, 2);
    box(-7, y - 7, 14, 8, c, 2);
    box(-8, y - h - 3, 16, 4, c, 1);
    poly(lamp('#ffe08a', '#fff0c0'), [-6, y - h - 3], [-8, y - h - 20], [8, y - h - 20], [6, y - h - 3]);
    poly(c, [-11, y - h - 19], [0, y - h - 29], [11, y - h - 19]);
    if (snow) {
      g.fillStyle = at('#ffffff', 0.35);
      g.beginPath();
      g.ellipse(0, y - h - 23, 10, 6, 0, PI, TAU);
      g.fill();
    }
  });
  live.push({ kind: 'lamp', x, y: y - h - 12 });
}
const SEASIDE = [
  () => {
    // the open sea, with islands
    const y = -SEA;
    for (const [x, w, h, c] of [
      [0.14, 150, 34, '#9ccbc6'],
      [0.23, 90, 22, '#8abfbf'],
      [0.55, 210, 46, '#a3cfc6'],
      [0.65, 120, 28, '#8fc2bf'],
      [0.9, 110, 26, '#9ccbc6'],
    ])
      put(L * x, w, () => {
        g.fillStyle = at(c);
        g.beginPath();
        g.moveTo(-w / 2, y + 2);
        g.quadraticCurveTo(-w * 0.22, y - h * 1.5, 0, y - h * 0.9);
        g.quadraticCurveTo(w * 0.24, y - h * 1.7, w / 2, y + 2);
        g.fill();
      });
    for (const [x, s] of [[0.33, 0.8], [0.42, 0.6], [0.78, 0.9]])
      put(L * x, 20, () => {
        poly(at('#fffaf0', deep * 0.8), [0, y - 30 * s], [0, y - 3], [15 * s, y - 3]);
        poly(at('#ffd9b8', deep * 0.8), [-2, y - 25 * s], [-2, y - 3], [-11 * s, y - 3]);
        box(-12 * s, y - 3, 26 * s, 4, at('#8a5a4a'), 2);
      });
    g.fillStyle = shade(-SEA, 0, at('#7fd0d2'), at('#4db4c6'), at('#2f93b2'), at('#267f9f'));
    g.fillRect(-5, y, L + 10, SEA + 5);
    for (let i = 0; i < 70; i++) {
      const d = rnd(i * 2.7) ** 1.6;
      put(rnd(i) * L, 40, () => box(-14 - d * 16, y + 5 + d * 120, 28 + d * 34, 1.6 + d * 1.6, at('#c9f1ea', deep * 0.75), 2));
    }
  },
  () => {
    // the harbour and the lighthouse
    const y = -96;
    rock(L * 0.66, y + 34, 190, 46, 4);
    rock(L * 0.72, y + 40, 110, 34, 9);
    lighthouse(L * 0.655, y - 2, 1.02);
    rock(L * 0.615, y + 40, 90, 32, 15);
    for (let i = 0; i < 3; i++) {
      const x = L * (0.7 + i * 0.022);
      put(x, 20, () => {
        box(-9, y - 8 - 16, 18, 20, at('#fff4dd'));
        poly(at('#cf6a4c'), [-12, y - 23], [0, y - 36], [12, y - 23]);
        box(-3, y - 18, 6, 7, lamp('#ffd678', '#7fb0c4'), 1);
      });
    }
    quay(L * 0.22, y + 8);
    rock(L * 0.93, y + 46, 150, 40, 22);
    for (const [a, s] of [[0.915, 1], [0.942, 0.8]])
      put(L * a, 60, () => {
        // two palms
        const b = y + 24,
          t = at('#a8794f');
        g.lineCap = 'round';
        g.strokeStyle = t;
        g.lineWidth = 8 * s;
        g.beginPath();
        g.moveTo(0, b);
        g.quadraticCurveTo(4 * s, b - 50 * s, 18 * s, b - 88 * s);
        g.stroke();
        for (const [q, len] of [[-2.9, 44], [-2.3, 40], [-1.2, 38], [-0.5, 44], [0.15, 40], [3.0, 38]]) {
          g.strokeStyle = at('#4f9e6a');
          g.lineWidth = 8 * s;
          g.beginPath();
          g.moveTo(18 * s, b - 90 * s);
          g.quadraticCurveTo(
            (18 + cos(q) * len * 0.6) * s,
            b - (100 - sin(q) * len * 0.5) * s,
            (18 + cos(q) * len) * s,
            b - (82 - sin(q) * len * 0.45) * s,
          );
          g.stroke();
        }
        circle(16 * s, b - 86 * s, 4.4 * s, at('#7a4f33'));
        circle(22 * s, b - 84 * s, 4.4 * s, at('#8d5d3c'));
      });
  },
  () => {
    // a wooden pier, with beach huts
    const y = -58,
      wood = at('#c99767'),
      low = at('#a4734b'),
      pale = at('#e6bd8f'),
      posts = floor(L / 118),
      gap = L / posts;
    hut(L * 0.1, y, '#e8604f', 0);
    hut(L * 0.1 + 66, y, '#3f8fc0', 1);
    hut(L * 0.1 + 132, y, '#f5b83d', 2);
    hut(L * 0.7, y, '#3fa58f', 0);
    hut(L * 0.7 + 66, y, '#e8604f', 1);
    lampPost(L * 0.04, y, 92);
    lampPost(L * 0.3, y, 92);
    lampPost(L * 0.54, y, 92);
    lampPost(L * 0.79, y, 92);
    put(L * 0.36, 70, () => {
      // a parasol and a deck chair
      g.lineCap = 'round';
      line([[0, y], [6, y - 84]], 4, at('#fff4dd'));
      g.save();
      g.translate(6, y - 82);
      g.rotate(0.08);
      for (let k = 0; k < 6; k++) {
        g.fillStyle = k % 2 ? at('#fffaf0', deep * 0.85) : at('#e8604f');
        g.beginPath();
        g.moveTo(0, -26);
        g.quadraticCurveTo(-46 + k * 15.3, -20, -48 + k * 16, 4);
        g.lineTo(-32 + k * 16, 4);
        g.quadraticCurveTo(-30 + k * 15.3, -20, 0, -26);
        g.fill();
      }
      g.restore();
      line([[30, y - 2], [62, y - 34]], 4, low);
      line([[34, y - 24], [58, y - 2]], 4, low);
      line([[33, y - 8], [46, y - 14], [62, y - 36]], 7, at('#3f8fc0'));
    });
    put(L * 0.47, 60, () => {
      for (const [a, b] of [[-24, 0], [2, 0], [-11, -23]]) {
        box(a, y + b - 23, 24, 23, at('#d9a566'), 2);
        line([[a + 2, y + b - 21], [a + 22, y + b - 2]], 3, low);
        box(a, y + b - 23, 24, 4, pale);
      }
      oval(-10, y - 48, 12, 4.5, at('#8fb7c9'));
      poly(at('#8fb7c9'), [1, y - 48], [10, y - 54], [9, y - 42]);
      circle(-17, y - 49, 1.4, INK);
    });
    put(L * 0.87, 60, () => {
      for (const a of [-20, 12]) {
        box(a - 13, y - 36, 26, 36, at('#a8683f'), 6);
        for (const b of [-30, -9]) box(a - 13.5, y + b, 27, 4, at('#5a5f66'));
      }
      g.strokeStyle = at('#33474f', 0.4);
      g.lineWidth = 5;
      g.lineCap = 'round';
      line([[48, y - 6], [48, y - 50]], 5, at('#33474f', 0.4));
      g.beginPath();
      g.arc(48, y - 22, 17, 0.25, PI - 0.25);
      g.stroke();
      line([[38, y - 40], [58, y - 40]], 5, at('#33474f', 0.4));
      g.beginPath();
      g.arc(48, y - 55, 5, 0, TAU);
      g.stroke();
    });
    for (let k = 0; k <= posts; k++) {
      const x = k * gap;
      box(x - 7, y - 26, 14, 90, low, 4);
      box(x + 1, y - 25, 4, 88, wood, 2);
      box(x - 8.5, y - 29, 17, 6, pale, 3);
    }
    g.lineCap = 'round';
    for (let k = 0; k <= posts; k++) {
      const x = k * gap;
      g.strokeStyle = at('#f3e2c0');
      g.lineWidth = 3.4;
      g.beginPath();
      g.moveTo(x + 7, y - 20);
      g.quadraticCurveTo(x + gap / 2, y + 2, x + gap - 7, y - 20);
      g.stroke();
    }
    box(-5, y, L + 10, 13, wood);
    box(-5, y, L + 10, 3.4, pale);
    box(-5, y + 13, L + 10, 5, low);
    for (let k = 0; k < L / 27; k++)
      line([[k * 27, y + 1], [k * 27, y + 13]], 1.6, low);
    g.fillStyle = shade(y + 18, 4, at('#2b88a5'), at('#1f6f8f'));
    g.fillRect(-5, y + 32, L + 10, 40);
    for (let k = 0; k <= posts; k++) oval(k * gap, y + 34, 16, 3, at('#bfeee8', deep * 0.8));
  },
];

/* ---- The snowy village ---- */

const SNOW = '#ffffff';
function pine(x, y, s, c = '#3f8576') {
  put(x, 46 * s, () => {
    box(-5 * s, y - 14 * s, 10 * s, 18 * s, at('#7d553c'));
    for (const [b, w, h] of [[-10, 38, 42], [-38, 31, 38], [-64, 23, 36]]) {
      poly(at(c), [-w * s, y + b * s], [0, y + (b - h) * s], [w * s, y + b * s]);
      poly(at(mix(c, '#9fd8c0', 0.28)), [w * 0.2 * s, y + b * s], [0, y + (b - h) * s], [w * s, y + b * s]);
      const q = 0.52;
      poly(
        at(SNOW, deep * 0.72),
        [-w * q * s, y + (b - h * (1 - q)) * s],
        [0, y + (b - h - 1) * s],
        [w * q * s, y + (b - h * (1 - q)) * s],
        [w * 0.27 * s, y + (b - h * 0.4) * s],
        [w * 0.05 * s, y + (b - h * 0.52) * s],
        [-w * 0.2 * s, y + (b - h * 0.38) * s],
      );
    }
  });
}
function cabin(x, y, s, c, i) {
  put(x, 80 * s, () => {
    const p = (a, b) => [a * s, y + b * s],
      log = at(c),
      low = at(mix(c, '#3a2430', 0.35));
    box(20 * s, y - 92 * s, 14 * s, 34 * s, at('#9a7a74'));
    box(18 * s, y - 95 * s, 18 * s, 6 * s, at(SNOW, deep * 0.72), 3);
    live.push({ kind: 'smoke', x: x + 27 * s, y: y - 96 * s, s: 0.9 * s });
    box(-44 * s, y - 46 * s, 88 * s, 49 * s, log);
    for (let k = 0; k < 5; k++) line([p(-44, -39 + k * 10), p(44, -39 + k * 10)], 2 * s, low);
    poly(log, p(-44, -45), p(0, -82), p(44, -45));
    poly(at(SNOW, deep * 0.72), p(-58, -36), p(-55, -44), p(0, -95), p(55, -44), p(58, -36), p(48, -34), p(0, -78), p(-48, -34));
    poly(at('#d3e5ef', deep * 0.8), p(0, -78), p(48, -34), p(58, -36), p(0, -86));
    for (const a of [-32, 14]) {
      box(a * s, y - 34 * s, 18 * s, 18 * s, lamp('#ffd06a', '#ffe8b0'), 2);
      line([p(a + 9, -34), p(a + 9, -16)], 2 * s, low);
      line([p(a, -25), p(a + 18, -25)], 2 * s, low);
      box((a - 2) * s, y - 16 * s, 22 * s, 4 * s, at(SNOW, deep * 0.72), 2);
    }
    box(-8 * s, y - 30 * s, 16 * s, 33 * s, at(i % 2 ? '#3f7f8c' : '#b8493c'), 3);
    circle(4 * s, y - 13 * s, 1.6 * s, lamp());
    circle(0, y - 58 * s, 5.5 * s, lamp('#ffd06a', '#ffe8b0'));
  });
}
function snowman(x, y, s) {
  put(x, 50 * s, () => {
    const w = at(SNOW, deep * 0.62),
      sh = at('#cfe3ee', deep * 0.7),
      c = (a, b, r) => {
        circle(a * s, y + b * s, r * s, sh);
        circle((a + 2) * s, y + (b - 2) * s, (r - 2.5) * s, w);
      };
    g.lineCap = 'round';
    for (const q of [-1, 1])
      line([[q * 15 * s, y - 45 * s], [q * 36 * s, y - (62 - q * 6) * s], [q * 42 * s, y - (60 - q * 8) * s]], 3 * s, at('#7a5236'));
    c(0, -17, 24);
    c(0, -47, 17);
    c(0, -71, 12.5);
    box(-13 * s, y - 62 * s, 26 * s, 7 * s, at('#d9473a'), 3);
    box(5 * s, y - 60 * s, 7 * s, 21 * s, at('#c03a30'), 3);
    for (const b of [-47, -38, -24]) circle(1 * s, y + b * s, 2 * s, INK);
    circle(-4 * s, y - 74 * s, 1.8 * s, INK);
    circle(5 * s, y - 74 * s, 1.8 * s, INK);
    poly(at('#f28a2c', deep * 0.6), [0, y - 72 * s], [-15 * s, y - 68 * s], [0, y - 67 * s]);
    box(-15 * s, y - 83 * s, 30 * s, 4.5 * s, at('#33404a', 0.3), 2);
    box(-9.5 * s, y - 101 * s, 19 * s, 19 * s, at('#33404a', 0.3), 2);
    box(-9.5 * s, y - 87 * s, 19 * s, 4 * s, at('#d9473a'));
  });
}
const VILLAGE = [
  () => {
    // mountains
    const peak = (x, w, h, i) =>
      put(x, w, () => {
        const b = -118,
          l = [-w * 0.2, -h * 0.6],
          r = [w * 0.24, -h * 0.55],
          face = at(['#93b8d4', '#86aecd', '#9dc0d8'][i % 3]),
          side = at(['#7299bd', '#6891b5', '#7ba2c2'][i % 3]);
        poly(face, [-w / 2, b + 10], [-w * 0.32, b - h * 0.3], l, [0, -h], r, [w * 0.36, b - h * 0.22], [w / 2, b + 10]);
        poly(side, [0, -h], r, [w * 0.36, b - h * 0.22], [w / 2, b + 10], [w * 0.05, b + 10], [w * 0.09, -h * 0.62], [-w * 0.02, -h * 0.76]);
        poly(
          at(SNOW, deep * 0.7),
          [0, -h],
          l,
          [-w * 0.13, -h * 0.68],
          [-w * 0.085, -h * 0.6],
          [-w * 0.03, -h * 0.72],
          [w * 0.03, -h * 0.63],
          [w * 0.09, -h * 0.72],
          [w * 0.15, -h * 0.6],
          r,
        );
        poly(at('#d4e5f1', deep * 0.75), [0, -h], [w * 0.03, -h * 0.63], [w * 0.09, -h * 0.72], [w * 0.15, -h * 0.6], r);
      });
    [
      [0.05, 330, 270],
      [0.4, 360, 262],
      [0.78, 340, 276],
      [0.22, 420, 322],
      [0.6, 440, 334],
      [0.93, 380, 300],
    ].forEach(([x, w, h], i) => peak(L * x, w, h, i));
    const y = ground(124, [3, 12, 0.6], [7, 4, 2]);
    for (let i = 0; i < 110; i++) {
      const x = (i / 110) * L,
        h = 22 + rnd(i) * 20;
      put(x, 14, () => {
        poly(at(i % 2 ? '#7fb0b4' : '#73a6ad'), [-9, y(x) + 6], [0, y(x) - h], [9, y(x) + 6]);
        poly(at('#e8f3f6', deep * 0.75), [-4, y(x) - h * 0.55], [0, y(x) - h - 1], [4, y(x) - h * 0.55]);
      });
    }
    land(y, shade(-150, 0, at('#d5e8f0'), at('#b5d3e2')));
  },
  () => {
    // the village
    const y = ground(88, [2, 16, 2.6], [5, 6, 0.8]);
    for (let i = 0; i < 26; i++) {
      const x = ((i + rnd(i) * 0.8) / 26) * L;
      pine(x, y(x) + 8, 0.52 + rnd(i + 3) * 0.3, i % 2 ? '#5a9a90' : '#4c8d86');
    }
    [
      [0.1, 0.92, '#b5764f'],
      [0.21, 0.78, '#a8674a'],
      [0.31, 0.95, '#c08457'],
      [0.56, 0.86, '#a8674a'],
      [0.67, 1, '#b5764f'],
      [0.9, 0.84, '#c08457'],
    ].forEach(([a, s, c], i) => cabin(L * a, y(L * a) + 8, s, c, i));
    land(y, shade(-112, 0, at('#f7fbfd'), at('#c9dfeb')));
    inside(y, () => {
      for (let i = 0; i < 12; i++) put(rnd(i * 3.1) * L, 120, () => oval(0, -60 + rnd(i) * 40, 60 + rnd(i + 2) * 50, 7, at('#dcebf3')));
    });
    for (const [a, s] of [[0.045, 0.95], [0.26, 0.85], [0.44, 1.05], [0.475, 0.8], [0.8, 1.05], [0.835, 0.85]])
      pine(L * a, y(L * a) + 14, s);
  },
  () => {
    // the near bank: big pines, lamps, a snowman, a sledge
    const y = ground(52, [2, 9, 1.4], [5, 4, 0.2]);
    for (const [a, s] of [[0.03, 1.35], [0.085, 1.05], [0.4, 1.25], [0.62, 1.1], [0.665, 1.4], [0.92, 1.15]])
      pine(L * a, y(L * a) + 8, s, '#2f7268');
    for (const a of [0.15, 0.32, 0.5, 0.76]) lampPost(L * a, y(L * a) + 6, 84, true);
    snowman(L * 0.235, y(L * 0.235) + 8, 1);
    snowman(L * 0.83, y(L * 0.83) + 8, 0.8);
    put(L * 0.56, 60, () => {
      const b = y(L * 0.56) + 6;
      g.lineCap = 'round';
      line([[-32, b], [26, b], [36, b - 9], [34, b - 17]], 4, at('#8a5a3a'));
      for (const a of [-22, 14])
        line([[a, b], [a, b - 13]], 4, at('#8a5a3a'));
      box(-32, b - 18, 60, 6, at('#d9473a'), 3);
      box(-20, b - 34, 20, 16, at('#3f8fa0'), 3);
      box(-12, b - 34, 4, 16, at('#ffd04a', deep * 0.7));
      box(2, b - 29, 16, 11, at('#ffb23f', deep * 0.7), 2);
    });
    land((x) => y(x) + 3, shade(-66, 0, at('#ffffff'), at('#bfd9e8')));
    inside(
      (x) => y(x) + 3,
      () => {
        for (let i = 0; i < 16; i++) put(rnd(i * 2.3 + 0.7) * L, 110, () => oval(0, -36 + rnd(i) * 30, 50 + rnd(i + 2) * 50, 6, at('#dbeaf3')));
      },
    );
    const posts = floor(L / 58),
      gap = L / posts;
    for (let k = 0; k < posts; k++) {
      if (k % 9 > 5) continue;
      const x = k * gap;
      put(x, gap, () => {
        box(-4, y(x) - 26, 8, 34, at('#a87c5a'), 2);
        box(-6, y(x) - 30, 12, 6, at(SNOW, deep * 0.72), 3);
        if (k % 9 < 5)
          for (const h of [18, 7]) {
            line([[0, y(x) - h], [gap, y(x + gap) - h]], 5, at('#b98c68'));
            line([[0, y(x) - h - 3], [gap, y(x + gap) - h - 3]], 2.6, at(SNOW, deep * 0.72));
          }
      });
    }
  },
];

/* ---- The crowd: who comes out for a tune. (0, 0) is their chin; b is how big they are. ---- */

const NIGHT = 0.34;
const dim = (c, k = NIGHT) => mix(c, NAVY, k);
const eyes = (b, x, y, r, shut) => {
  for (const s of [-1, 1])
    if (shut) {
      g.strokeStyle = INK;
      g.lineWidth = b * 0.05;
      g.lineCap = 'round';
      g.beginPath();
      g.arc(s * x * b, y * b, r * b * 1.2, PI, TAU);
      g.stroke();
    } else {
      circle(s * x * b, y * b, r * b, '#10151c');
      circle(s * x * b + r * b * 0.3, (y - r * 0.35) * b, r * b * 0.36, '#fff');
    }
};
const FANS = {
  cat(b, k, shut) {
    const c = pickBy(['#0b1d29', '#132a36', '#241f2c'], k);
    oval(0, b * 0.12, b * 0.44, b * 0.5, c);
    oval(0, -b * 0.38, b * 0.42, b * 0.35, c);
    for (const s of [-1, 1]) {
      poly(c, [s * b * 0.4, -b * 0.43], [s * b * 0.37, -b * 0.93], [s * b * 0.06, -b * 0.68]);
      oval(s * b * 0.17, -b * 0.4, b * 0.085, b * (shut ? 0.03 : 0.1), pickBy(['#ffd86b', '#a9e27a', '#8fd9e8'], k + 0.4));
    }
  },
  cow(b, k, shut) {
    const w = dim('#fff6e8', 0.2),
      d = dim('#3a3036');
    oval(0, b * 0.2, b * 0.46, b * 0.46, w);
    oval(b * 0.22, b * 0.1, b * 0.18, b * 0.2, d);
    for (const s of [-1, 1]) {
      oval(s * b * 0.46, -b * 0.5, b * 0.19, b * 0.1, s > 0 ? d : w, s * 0.35);
      poly(dim('#f3dba8', 0.2), [s * b * 0.16, -b * 0.78], [s * b * 0.3, -b * 0.98], [s * b * 0.32, -b * 0.7]);
    }
    box(-b * 0.32, -b * 0.8, b * 0.64, b * 0.72, w, b * 0.24);
    oval(b * 0.17, -b * 0.58, b * 0.15, b * 0.18, d);
    oval(0, -b * 0.14, b * 0.34, b * 0.21, dim('#f4a9a4', 0.18));
    for (const s of [-1, 1]) oval(s * b * 0.12, -b * 0.15, b * 0.045, b * 0.06, dim('#a85f66'));
    if (k % 2) {
      g.fillStyle = dim('#a85f66');
      g.beginPath();
      g.arc(0, -b * 0.06, b * 0.09, 0, PI);
      g.fill();
    }
    eyes(b, 0.17, -0.52, 0.065, shut);
  },
  pig(b, k, shut) {
    const p = dim('#f7a8b4', 0.14),
      q = dim('#e98a9c', 0.16);
    oval(0, b * 0.2, b * 0.46, b * 0.44, p);
    for (const s of [-1, 1]) poly(q, [s * b * 0.14, -b * 0.66], [s * b * 0.4, -b * 0.92], [s * b * 0.42, -b * 0.46]);
    oval(0, -b * 0.36, b * 0.42, b * 0.38, p);
    oval(0, -b * 0.24, b * 0.18, b * 0.13, q);
    for (const s of [-1, 1]) oval(s * b * 0.065, -b * 0.24, b * 0.035, b * 0.055, '#8f4458');
    eyes(b, 0.2, -0.47, 0.06, shut);
  },
  sheep(b, k, shut) {
    const w = dim('#fffaf0', 0.14),
      f = dim('#4a4048', 0.2);
    for (const [a, c, r] of [[-0.3, 0.05, 0.28], [0.3, 0.05, 0.28], [0, 0.12, 0.34], [-0.3, -0.36, 0.2], [0.3, -0.36, 0.2]])
      circle(a * b, c * b, r * b, w);
    for (const s of [-1, 1]) oval(s * b * 0.36, -b * 0.46, b * 0.16, b * 0.08, f, s * 0.4);
    oval(0, -b * 0.3, b * 0.26, b * 0.34, f);
    for (const [a, c, r] of [[-0.15, -0.62, 0.15], [0.15, -0.62, 0.15], [0, -0.7, 0.17]])
      circle(a * b, c * b, r * b, w);
    for (const s of [-1, 1]) {
      circle(s * b * 0.1, -b * 0.36, b * 0.07, '#fff');
      if (!shut) circle(s * b * 0.1, -b * 0.35, b * 0.038, '#10151c');
      else
        line([[s * b * 0.1 - b * 0.07, -b * 0.35], [s * b * 0.1 + b * 0.07, -b * 0.35]], b * 0.05, f);
    }
  },
  hen(b, k, shut) {
    const w = dim(k % 2 ? '#fffaf0' : '#e8a45c', 0.14);
    oval(0, b * 0.1, b * 0.36, b * 0.46, w);
    for (const a of [-0.1, 0.02, 0.13]) circle(a * b, -b * 0.74, b * 0.1, dim('#e8453a', 0.1));
    circle(0, -b * 0.48, b * 0.26, w);
    poly(dim('#ffb02e', 0.08), [-b * 0.09, -b * 0.46], [b * 0.09, -b * 0.46], [0, -b * 0.3]);
    oval(0, -b * 0.24, b * 0.05, b * 0.09, dim('#e8453a', 0.1));
    eyes(b, 0.13, -0.54, 0.05, shut);
  },
  seal(b, k, shut, t, beat) {
    const c = dim(pickBy(['#8fa7b8', '#7d8fa6', '#a99c94'], k), 0.18),
      l = mix(c, '#ffffff', 0.3);
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(-b * 0.42, b * 0.6);
    g.bezierCurveTo(-b * 0.5, -b * 0.4, -b * 0.36, -b * 0.8, 0, -b * 0.8);
    g.bezierCurveTo(b * 0.36, -b * 0.8, b * 0.5, -b * 0.4, b * 0.42, b * 0.6);
    g.fill();
    for (const s of [-1, 1]) oval(s * b * 0.1, -b * 0.28, b * 0.14, b * 0.11, l);
    oval(0, -b * 0.37, b * 0.075, b * 0.05, INK);
    g.lineCap = 'round';
    for (const s of [-1, 1])
      for (const q of [-0.05, 0.03])
        line([[s * b * 0.18, (-0.28 + q) * b], [s * b * 0.42, (-0.32 + q * 2.4) * b]], b * 0.022, '#ffffffaa');
    eyes(b, 0.19, -0.5, 0.085, shut);
    if (k % 4 === 1) {
      const y = -b * (1.06 + beat * 0.5);
      for (let q = 0; q < 6; q++) {
        g.fillStyle = ['#ff6b5e', '#fff6df', '#ffc93c', '#fff6df', '#4ab4e8', '#fff6df'][q];
        g.beginPath();
        g.moveTo(0, y);
        g.arc(0, y, b * 0.24, (q * TAU) / 6 + t, ((q + 1) * TAU) / 6 + t);
        g.fill();
      }
    }
  },
  crab(b, k, shut, t, beat) {
    const c = dim('#f0593f', 0.1),
      d = dim('#c93f2e', 0.12);
    g.lineCap = 'round';
    for (const s of [-1, 1]) {
      const up = b * (0.62 + beat * 0.16);
      line([[s * b * 0.34, 0], [s * b * 0.56, -b * 0.2], [s * b * 0.52, -up]], b * 0.1, d);
      circle(s * b * 0.52, -up - b * 0.08, b * 0.17, c);
      poly(dim('#173a52', 0), [s * b * 0.52, -up - b * 0.06], [s * b * 0.44, -up - b * 0.3], [s * b * 0.6, -up - b * 0.3]);
      line([[s * b * 0.12, -b * 0.2], [s * b * 0.13, -b * 0.42]], b * 0.05, d);
    }
    oval(0, b * 0.04, b * 0.42, b * 0.3, c);
    for (const s of [-1, 1]) {
      circle(s * b * 0.13, -b * 0.46, b * 0.1, '#fff');
      if (shut) circle(s * b * 0.13, -b * 0.46, b * 0.1, c);
      else circle(s * b * 0.13, -b * 0.46, b * 0.05, '#10151c');
    }
    g.strokeStyle = '#7f2417';
    g.lineWidth = b * 0.045;
    g.beginPath();
    g.arc(0, 0, b * 0.13, 0.3, PI - 0.3);
    g.stroke();
  },
  penguin(b, k, shut) {
    const c = '#111d2b',
      scarf = dim(pickBy(['#e8503f', '#ffc23c', '#3fb39a', '#f07fa8'], k), 0.05);
    oval(0, b * 0.1, b * 0.42, b * 0.6, c);
    oval(0, b * 0.2, b * 0.28, b * 0.46, dim('#fffaf0', 0.1));
    circle(0, -b * 0.48, b * 0.33, c);
    for (const s of [-1, 1]) oval(s * b * 0.12, -b * 0.46, b * 0.15, b * 0.18, dim('#fffaf0', 0.1));
    eyes(b, 0.12, -0.5, 0.05, shut);
    poly(dim('#ff9a2e', 0.05), [-b * 0.1, -b * 0.4], [b * 0.1, -b * 0.4], [0, -b * 0.25]);
    box(-b * 0.32, -b * 0.23, b * 0.64, b * 0.14, scarf, b * 0.06);
    box(b * 0.1, -b * 0.16, b * 0.14, b * 0.32, scarf, b * 0.05);
    if (k % 3 === 0) {
      g.fillStyle = scarf;
      g.beginPath();
      g.ellipse(0, -b * 0.62, b * 0.3, b * 0.3, 0, PI, TAU);
      g.fill();
      box(-b * 0.33, -b * 0.68, b * 0.66, b * 0.1, dim('#fffaf0', 0.1), b * 0.05);
      circle(0, -b * 0.95, b * 0.09, dim('#fffaf0', 0.1));
    }
  },
  bear(b, k, shut) {
    const c = dim(k % 2 ? '#f3f7f8' : '#a9744e', 0.14),
      m = mix(c, '#ffffff', 0.45);
    oval(0, b * 0.2, b * 0.48, b * 0.46, c);
    for (const s of [-1, 1]) {
      circle(s * b * 0.3, -b * 0.72, b * 0.14, c);
      circle(s * b * 0.3, -b * 0.71, b * 0.075, dim('#f0a9a0', 0.15));
    }
    oval(0, -b * 0.42, b * 0.42, b * 0.37, c);
    oval(0, -b * 0.28, b * 0.19, b * 0.15, m);
    oval(0, -b * 0.35, b * 0.075, b * 0.05, INK);
    line([[0, -b * 0.32], [0, -b * 0.24]], b * 0.03, INK);
    eyes(b, 0.17, -0.5, 0.055, shut);
  },
};
/** A glow stick to wave. */
function stick(b, k, t) {
  const a = sin(t * 5 + k) * 0.4,
    x = b * 0.45,
    y = -b * 0.03;
  g.lineCap = 'round';
  line([[x, y], [x + sin(a) * b * 0.8, y - cos(a) * b * 0.8]], b * 0.1, pickBy(['#ff7f9e', '#7df0d2', '#ffd45c'], k));
}

/* ---- What moves in the rows. x and y are on the screen, z is the scale. ---- */

const LIVE = {
  mill(x, y, z, o, t, night) {
    const s = o.s * z,
      a = t * 0.55;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      g.rotate(PI / 2);
      line([[0, 0], [0, -58 * s]], 3.4 * s, mix('#7a5236', NAVY, night * 0.6));
      g.fillStyle = mix('#fff6e2', NAVY, night * 0.45);
      g.fillRect(2 * s, -57 * s, 13 * s, 43 * s);
      g.strokeStyle = mix('#c9a57d', NAVY, night * 0.5);
      g.lineWidth = 1.3 * s;
      for (let q = 0; q < 5; q++) {
        g.beginPath();
        g.moveTo(2 * s, (-55 + q * 10) * s);
        g.lineTo(15 * s, (-55 + q * 10) * s);
        g.stroke();
      }
    }
    g.restore();
    circle(x, y, 5 * s, mix('#b5523f', NAVY, night * 0.5));
  },
  smoke(x, y, z, o, t, night) {
    const s = (o.s || 1) * z,
      c = mix('#ffffff', '#5b7f93', night * 0.8);
    for (let k = 0; k < 5; k++) {
      const p = (t * 0.22 + k / 5 + rnd(o.x)) % 1;
      g.globalAlpha = 0.5 * sin(p * PI);
      circle(x + sin(p * 5 + k) * 5 * s + p * 20 * s, y - p * 58 * s, (4 + p * 11) * s, c);
    }
    g.globalAlpha = 1;
  },
  beam(x, y, z, o, t, night) {
    if (night <= 0) return;
    const a = sin(t * 0.7),
      reach = 520 * z;
    g.globalAlpha = night * 0.34;
    for (const s of [1, -1]) {
      const d = a * s,
        w = abs(d) * reach;
      if (w < 6) continue;
      const f = g.createLinearGradient(x, 0, x + Math.sign(d) * w, 0);
      f.addColorStop(0, '#fff3b0');
      f.addColorStop(1, '#fff3b000');
      g.fillStyle = f;
      g.beginPath();
      g.moveTo(x, y - 4 * z);
      g.lineTo(x + Math.sign(d) * w, y - 46 * z);
      g.lineTo(x + Math.sign(d) * w, y + 34 * z);
      g.lineTo(x, y + 4 * z);
      g.fill();
    }
    g.globalAlpha = night;
    glow(x, y, 46 * z, '#fff0a8', 'dd');
    g.globalAlpha = 1;
  },
  lamp(x, y, z, o, t, night) {
    if (night > 0) {
      g.globalAlpha = night;
      glow(x, y, 44 * z, '#ffd98a', 'bb');
      g.globalAlpha = 1;
    }
  },
};

/* ---- Weather, and what flies by ---- */

/** One upright streak of the northern lights, brightest near its foot. */
const streak = (c, low) => {
  let made;
  return () => {
    if (!made) {
      made = document.createElement('canvas');
      made.width = 2;
      made.height = 128;
      const q = made.getContext('2d'),
        f = q.createLinearGradient(0, 0, 0, 128);
      f.addColorStop(0, `${c}00`);
      f.addColorStop(0.55, `${c}55`);
      f.addColorStop(0.88, low);
      f.addColorStop(1, `${low}00`);
      q.fillStyle = f;
      q.fillRect(0, 0, 2, 128);
    }
    return made;
  };
};
const RAYS = [[streak('#58c8ff', '#57f0b0'), 0.27, 0.3], [streak('#9d8bff', '#6fe9dc'), 0.17, 0.24]];

function drops(W, H, n, fn) {
  for (let i = 0; i < n; i++) fn(i, rnd(i + 0.13), rnd(i + 0.57));
}
const wrapAt = (v, m) => ((v % m) + m) % m;
function balloon(x, y, r, night) {
  g.globalAlpha = (1 - night) * 0.95;
  for (const s of [-1, 1])
    line([[x + s * r * 0.55, y + r * 0.8], [x + s * r * 0.24, y + r * 1.6]], 1.5, '#7a4a3a');
  poly('#e0523f', [x - r * 0.93, y + r * 0.36], [x + r * 0.93, y + r * 0.36], [x + r * 0.3, y + r * 1.25], [x - r * 0.3, y + r * 1.25]);
  circle(x, y, r, '#e0523f');
  oval(x, y, r * 0.62, r, '#fff0c8');
  oval(x, y, r * 0.24, r, '#e0523f');
  poly('#fff0c8', [x - r * 0.57, y + r * 0.38], [x + r * 0.57, y + r * 0.38], [x + r * 0.18, y + r * 1.25], [x - r * 0.18, y + r * 1.25]);
  box(x - r * 0.28, y + r * 1.55, r * 0.56, r * 0.42, '#9a6242', 3);
  g.globalAlpha = 1;
}
const AIR = {
  city: {
    back(v) {
      if (v.night < 1 && v.roomy)
        balloon(wrapAt(v.W * 0.62 - v.drift * 1.4, v.W + 160) - 80, v.H * 0.17 + sin(v.t * 0.7) * 7, min(30, v.H * 0.05), v.night);
    },
  },
  farm: {
    back(v) {
      // a kite by day
      if (v.night >= 1 || !v.roomy) return;
      const x = v.W * 0.56 + sin(v.t * 0.5) * 26,
        y = v.H * 0.15 + cos(v.t * 0.8) * 12,
        r = min(24, v.H * 0.04),
        a = sin(v.t * 0.9) * 0.2 + 0.25;
      g.globalAlpha = 1 - v.night;
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.strokeStyle = '#e8604f';
      g.lineWidth = 2.4;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(0, r * 1.3);
      for (let k = 1; k <= 8; k++) g.lineTo(sin(k * 0.9 + v.t * 4) * r * 0.3, r * (1.3 + k * 0.28));
      g.stroke();
      poly('#ffc93c', [0, -r], [r * 0.78, 0], [0, r * 1.3], [-r * 0.78, 0]);
      poly('#ee6a50', [0, -r], [r * 0.78, 0], [0, 0]);
      poly('#ee6a50', [0, r * 1.3], [-r * 0.78, 0], [0, 0]);
      g.restore();
      g.globalAlpha = 1;
    },
    front(v) {
      // fireflies by night
      if (v.night <= 0) return;
      drops(v.W, v.H, 26, (i, a, b) => {
        const x = wrapAt(a * v.W * 1.3 + sin(v.t * 0.6 + i) * 34 - v.run * 0.4, v.W + 40) - 20,
          y = v.H * (0.62 + b * 0.32) + cos(v.t * 0.9 + i * 2) * 14,
          k = max(0, sin(v.t * 1.7 + i * 1.3));
        if (k > 0.05) {
          g.globalAlpha = v.night * k;
          glow(x, y, 13, '#dcff7a', 'bb');
          circle(x, y, 1.9, '#fbffd0');
        }
      });
      g.globalAlpha = 1;
    },
  },
  sea: {
    back(v) {
      // gulls by day
      if (v.night >= 1) return;
      g.globalAlpha = 1 - v.night;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      drops(v.W, v.H, 5, (i, a, b) => {
        const x = wrapAt(a * v.W - v.drift * (1.2 + b) + v.t * 9, v.W + 120) - 60,
          y = v.H * (0.1 + b * 0.2) + sin(v.t * 0.8 + i * 2) * 9,
          s = 9 + a * 6,
          f = sin(v.t * 3.2 + i * 1.7) * 0.5;
        line(
          [
            [x - s * 1.5, y - s * (0.35 + f)],
            [x - s * 0.6, y - s * (0.5 + f * 0.3)],
            [x, y],
            [x + s * 0.6, y - s * (0.5 + f * 0.3)],
            [x + s * 1.5, y - s * (0.35 + f)],
          ],
          3,
          '#ffffff',
        );
      });
      g.globalAlpha = 1;
    },
    /* Between the sea and the harbour: light on the water, sailing boats and three rows of waves. */
    after0(v) {
      const y0 = v.H - SEA * v.z,
        x = v.night > 0.5 ? v.W * 0.8 : v.W * 0.76;
      for (let k = 0; k < 13; k++) {
        const p = k / 13,
          w = (10 + p * 54) * v.z * (0.7 + 0.3 * sin(v.t * 2.4 + k * 1.9));
        g.globalAlpha = 0.5 * (1 - p * 0.6);
        box(x - w + sin(v.t * 1.3 + k) * 5, y0 + (4 + p * 118) * v.z, w * 2, (1.6 + p * 2) * v.z, v.night > 0.5 ? '#fdf3d0' : '#fff6d0', 2);
      }
      g.globalAlpha = 1;
      [[0.2, 1, '#f2604d', 0.1], [0.62, 0.8, '#ffc93c', 0.08], [0.95, 1.15, '#3f8fc0', 0.13]].forEach(([a, s, c, sp], i) => {
        const bx = wrapAt(a * (v.W + 260) - v.run * sp - v.t * 4, v.W + 260) - 130,
          by = y0 + (44 + i * 13) * v.z + sin(v.t * 1.4 + i * 2) * 2.4,
          u = s * v.z,
          n = (q) => mix(q, NAVY, v.night * 0.55);
        g.save();
        g.translate(bx, by);
        g.rotate(sin(v.t * 1.1 + i) * 0.045);
        line([[0, 0], [0, -72 * u]], 3 * u, n('#7a5236'));
        poly(n('#fffaf0'), [4 * u, -70 * u], [4 * u, -8 * u], [42 * u, -8 * u]);
        poly(n(c), [-4 * u, -62 * u], [-4 * u, -8 * u], [-28 * u, -8 * u]);
        poly(n(c), [4 * u, -34 * u], [4 * u, -24 * u], [32.5 * u, -24 * u], [26 * u, -34 * u]);
        poly(n('#9c5a3c'), [-34 * u, -5 * u], [40 * u, -5 * u], [30 * u, 11 * u], [-25 * u, 11 * u]);
        line([[-33 * u, -3 * u], [38 * u, -3 * u]], 3 * u, n('#fff4dd'));
        g.restore();
      });
      for (const [h, c, sp, w, a] of [[132, '#3fa7bf', 0.1, 58, 4], [100, '#3598b5', 0.17, 74, 5]])
        surf(v, h, c, sp, w, a);
    },
    after1(v) {
      surf(v, 62, '#2b88a5', 0.24, 88, 6);
    },
  },
  snow: {
    back(v) {
      // northern lights
      if (v.night <= 0) return;
      const step = ceil(max(9, v.W / 110));
      RAYS.forEach(([ray, y, tall], k) => {
        for (let x = -step; x < v.W + step; x += step) {
          const q = x / v.W,
            base = v.H * (y + sin(q * 5 + v.t * 0.3 + k * 2.1) * 0.05 + sin(q * 12 - v.t * 0.42 + k) * 0.016);
          const h = v.H * tall * (0.62 + 0.38 * sin(q * 23 + v.t * 0.5 + k * 4) * sin(q * 7 - v.t * 0.21));
          g.globalAlpha = v.night * (0.3 + 0.2 * sin(q * 17 - v.t * 0.8 + k * 3)) * smooth(q * 4 + 0.3) * smooth((1 - q) * 4 + 0.3);
          g.drawImage(ray(), x, base - h, step, h);
        }
      });
      g.globalAlpha = 1;
    },
    front(v) {
      // snow, behind the wires so the notes stay clear
      const n = calm.matches ? 0 : min(90, (v.W * v.H) / 6500);
      for (let i = 0; i < n; i++) {
        const a = rnd(i + 0.13),
          b = rnd(i + 0.57),
          s = 0.5 + rnd(i + 0.8);
        g.globalAlpha = 0.55 + 0.35 * b;
        circle(
          wrapAt(a * v.W * 1.4 + sin(v.t * 0.8 + i) * 16 - v.run * 0.5 * s, v.W + 20) - 10,
          wrapAt(b * v.H + v.t * 34 * s, v.H + 12) - 6,
          1.2 + s * 1.5,
          '#ffffff',
        );
      }
      g.globalAlpha = 1;
    },
  },
};
function surf(v, h, c, sp, w, a) {
  const y = v.H - h * v.z,
    off = wrapAt(v.run * sp + v.t * 9, w),
    n = (q) => mix(q, NAVY, v.night * 0.62),
    up = sin(v.t * 1.2 + h) * 2;
  g.beginPath();
  g.moveTo(-w - off, v.H + 4);
  for (let x = -w - off; x < v.W + w; x += w) {
    g.lineTo(x, y + up);
    g.quadraticCurveTo(x + w / 2, y + up + a * 2.4 * v.z, x + w, y + up);
  }
  g.lineTo(v.W + w, v.H + 4);
  g.closePath();
  g.fillStyle = n(c);
  g.fill();
  g.strokeStyle = n('#d8f7f0');
  g.lineWidth = 2.2 * v.z;
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(-w - off, y + up);
  for (let x = -w - off; x < v.W + w; x += w) g.quadraticCurveTo(x + w / 2, y + up + a * 2.4 * v.z, x + w, y + up);
  g.stroke();
}

/* ---- The places ---- */

export const PLACES = [
  {
    id: 'city',
    sky: [
      ['#3fa3b8', '#7cc9c0', '#cfe8c2', '#fdeab4', '#fccb8e'],
      ['#3c7f97', '#86aaa6', '#f3c795', '#fba276', '#f57e62'],
      ['#0d2036', '#12314a', '#1a485d', '#28636e', '#3f8380'],
    ],
    cloud: ['#ffffff', '#ffd9b0'],
    rows: [
      { top: 400, v: 0.07, deep: 0.6, draw: street(['#eebf98', '#e8b28e', '#f1c9a0'], ['#29566a', '#2e5f70', '#26506a'], 74, 252, 0.25, 3) },
      { top: 320, v: 0.16, deep: 0.6, draw: street(['#e09a78', '#d98b72', '#e8ab80'], ['#1d4358', '#214b5e', '#1a3d52'], 104, 186, 0.5, 50) },
      { top: 260, v: 0.34, deep: 0.6, draw: street(['#c97462', '#b9655c', '#d58466'], ['#12303f', '#163848', '#102a3a'], 150, 114, 0.65, 90) },
    ],
    haze: ['', '99'],
    wood: ['#8a5a44', '#c98f68'],
    fans: ['cat'],
    front: ['#0a1a25', '#1d4152'],
  },
  {
    id: 'farm',
    sky: [
      ['#4fb0dc', '#8fd2ea', '#c9edea', '#f6f3cb', '#fde6a4'],
      ['#4f86a6', '#a3b0a4', '#f7ce90', '#fdae6c', '#f3895a'],
      ['#0b1d33', '#10314a', '#18505f', '#2a6d66', '#4a8a66'],
    ],
    cloud: ['#ffffff', '#ffe3b0'],
    rows: [
      { top: 300, v: 0.07, deep: 0.62, draw: FARM[0] },
      { top: 280, v: 0.16, deep: 0.68, draw: FARM[1] },
      { top: 200, v: 0.34, deep: 0.74, draw: FARM[2] },
    ],
    haze: ['', '55'],
    wood: ['#94694a', '#cfa071'],
    fans: ['cow', 'sheep', 'pig', 'hen'],
    front: ['#14202a', '#6a5140'],
    rail: true,
  },
  {
    id: 'sea',
    sky: [
      ['#3aa9dc', '#83cfe8', '#c5ecea', '#fff1cf', '#ffdcae'],
      ['#3d6d94', '#8b9fa8', '#f5b48e', '#ff936c', '#fb7560'],
      ['#0a1a35', '#0f2d4d', '#154a66', '#20697b', '#368a8d'],
    ],
    cloud: ['#ffffff', '#ffdcc0'],
    rows: [
      { top: 280, v: 0.05, deep: 0.6, draw: SEASIDE[0] },
      { top: 290, v: 0.16, deep: 0.62, draw: SEASIDE[1] },
      { top: 200, v: 0.34, deep: 0.68, draw: SEASIDE[2] },
    ],
    haze: ['#c4f0ee', '55'],
    wood: ['#e9e2d2', '#ffffff'],
    stripe: '#d9473a',
    fans: ['seal', 'seal', 'crab', 'seal'],
    front: ['#0c2c44', '#7fd6d2'],
    water: true,
  },
  {
    id: 'snow',
    sky: [
      ['#5fb0dc', '#9dd2e8', '#d2ecf0', '#f6f3e8', '#ffe6cf'],
      ['#507aa8', '#9aa9b6', '#f1bda4', '#ffb88c', '#ffce98'],
      ['#07152e', '#0c2648', '#123c5e', '#1c5873', '#3e7f8f'],
    ],
    cloud: ['#ffffff', '#dbe9f2'],
    rows: [
      { top: 370, v: 0.06, deep: 0.55, draw: VILLAGE[0] },
      { top: 260, v: 0.16, deep: 0.6, draw: VILLAGE[1] },
      { top: 260, v: 0.34, deep: 0.62, draw: VILLAGE[2] },
    ],
    haze: ['#eef7fb', '66'],
    wood: ['#7d5a48', '#b98c6c'],
    caps: true,
    fans: ['penguin', 'bear', 'penguin', 'penguin'],
    front: ['#1a3a55', '#cfe6f0'],
    bank: true,
  },
];
export const place = (id) => PLACES.find((p) => p.id === id) || PLACES[0];

/** How big a unit is on a screen H high. */
export const scaleFor = (H) => clamp(H / 600, 0.5, 1.3);

/** Draws a place's rows, one picture each time next() is called, so it never holds the game up.
    Its last value is { place, z, rows: [{ day, dark, top, v, live }] }. */
export function* paint(p, H, dpr) {
  const z = scaleFor(H),
    q = min(dpr, 1.5) * z,
    rows = [];
  for (const row of p.rows) {
    const art = { top: row.top * z, v: row.v, live: [] };
    for (const time of ['day', 'dark']) {
      const c = document.createElement('canvas');
      c.width = ceil(TILE * min(dpr, 1.5));
      c.height = ceil(row.top * q);
      const was = use(c.getContext('2d'));
      g.scale(q, q);
      g.translate(0, row.top);
      g.lineJoin = 'round';
      L = TILE / z;
      dark = time === 'dark';
      deep = row.deep;
      live = [];
      row.draw();
      use(was);
      art[time] = c;
      art.live = live;
      yield null;
    }
    rows.push(art);
  }
  return { place: p, z, rows };
}

/** The rows of a place, in front of its sky. v: { W, H, z, t, run, drift, night, roomy }; sink: how
    far each row has gone down out of sight (0 is up, 1 is gone); haze: the sky's two lowest colours. */
export function scenery(art, v, sink, haze) {
  const air = AIR[art.place.id];
  if (sink[0] < 1) air.back?.(v);
  art.rows.forEach((row, i) => {
    if (sink[i] >= 1) return;
    const down = sink[i] * (row.top + 10),
      y = v.H - row.top + down,
      off = calm.matches ? 0 : (v.run * row.v) % TILE;
    for (let x = -off; x < v.W; x += TILE) {
      if (v.night < 1) g.drawImage(row.day, x, y, TILE, row.top);
      if (v.night > 0) {
        g.globalAlpha = v.night;
        g.drawImage(row.dark, x, y, TILE, row.top);
        g.globalAlpha = 1;
      }
    }
    for (const o of row.live)
      for (let x = o.x * v.z - off; x < v.W + 560; x += TILE) if (x > -560) LIVE[o.kind](x, v.H + o.y * v.z + down, v.z, o, v.t, v.night);
    if (sink[i] === 0) air[`after${i}`]?.(v);
    if (i === 2) return; // haze between the rows
    const f = g.createLinearGradient(0, v.H * 0.55, 0, v.H);
    const [c, a] = art.place.haze;
    f.addColorStop(0, `${c || haze[0]}00`);
    f.addColorStop(1, (c ? mix(c, NAVY, v.night * 0.8) : haze[1]) + (v.night > 0.5 ? '30' : a));
    g.fillStyle = f;
    g.fillRect(0, v.H * 0.55, v.W, v.H * 0.45);
  });
  if (sink[0] < 1) {
    g.save();
    g.globalAlpha = 1;
    air.front?.({ ...v, night: v.night * (1 - sink[0]) });
    g.restore();
  }
}

/** The tune's concert: two beams, and the crowd, who bob to the beat. up: how far they've come out
    (0 to 1); size: how big they are; beat: 1 on each beat, fading; cheer: the tune's over. */
export function concert(p, v, up, size, beat, cheer) {
  if (up <= 0) return;
  g.globalAlpha = up * (0.1 + beat * 0.07);
  for (const s of [0, 1]) {
    const x = v.W * (0.2 + s * 0.6),
      a = sin(v.t * 0.8 + s * 2.4) * 0.45;
    poly(s ? '#ffd98a' : '#9fe8d8', [x - 10, v.H], [x + sin(a - 0.14) * v.H * 1.3, -20], [x + sin(a + 0.14) * v.H * 1.3, -20], [x + 10, v.H]);
  }
  g.globalAlpha = 1;
  const z = size,
    floorAt = v.H + (1 - up) * z * 2,
    gap = z * 1.5,
    off = calm.matches ? 0 : (v.run * 0.34) % (gap * 40),
    edge = z * 0.42;
  for (let i = floor(off / gap) - 1; i * gap - off < v.W + gap; i++) {
    const k = ((i % 40) + 40) % 40,
      b = z * (0.85 + rnd(k + 0.2) * 0.3),
      hop = calm.matches ? 0 : (k % 2 ? beat : 1 - beat) * z * 0.13 + (cheer ? abs(sin(v.t * 7 + k)) * z * 0.22 : 0);
    g.save();
    g.translate(i * gap - off + rnd(k) * z * 0.3, floorAt - edge - hop);
    FANS[p.fans[k % p.fans.length]](b, k, cheer, v.t, beat);
    if (k % 3 === 0 && p.fans[k % p.fans.length] !== 'crab') stick(b, k, v.t);
    g.restore();
  }
  const [low, top] = p.front,
    y = floorAt - edge;
  if (p.rail) {
    // a fence
    for (let x = -((v.run * 0.34) % (z * 2)); x < v.W + z; x += z * 2) box(x, y - z * 0.22, z * 0.2, z, top, 3);
    box(0, y - z * 0.06, v.W, z * 0.17, top);
    box(0, y - z * 0.06, v.W, z * 0.05, mix(top, '#ffffff', 0.25));
    box(0, y + z * 0.24, v.W, z * 0.4, low);
  } else if (p.water) {
    // the crowd is in the water
    g.beginPath();
    g.moveTo(-40, v.H + 4);
    const w = z * 1.1,
      o = wrapAt(v.run * 0.34 + v.t * 12, w);
    for (let x = -w - o; x < v.W + w; x += w) {
      g.lineTo(x, y + z * 0.06);
      g.quadraticCurveTo(x + w / 2, y + z * 0.3, x + w, y + z * 0.06);
    }
    g.lineTo(v.W + w, v.H + 4);
    g.closePath();
    g.fillStyle = low;
    g.fill();
    g.strokeStyle = top;
    g.lineWidth = 2.6;
    g.stroke();
  } else if (p.bank) {
    // a bank of snow
    g.fillStyle = mix(top, low, 0.35);
    g.beginPath();
    g.moveTo(0, v.H + 4);
    for (let x = 0; x <= v.W + 12; x += 12) g.lineTo(x, y + sin((x + v.run * 0.34) / (z * 1.3)) * z * 0.06);
    g.lineTo(v.W + 12, v.H + 4);
    g.fill();
    box(0, y + z * 0.26, v.W, z, mix(top, low, 0.6));
  } else {
    box(0, y, v.W, edge + 2, low);
    box(0, y - 4, v.W, 6, top);
  }
}

/* ---- The sky ---- */

/** The sky's five colours, from the top down. tod: 0 day, 0.5 sunset, 1 night. */
export function skyOf(p, tod) {
  const k = clamp(tod, 0, 1) * 2,
    i = min(1, floor(k));
  return p.sky[i].map((c, j) => mix(c, p.sky[i + 1][j], k - i));
}
/** Sky, stars, sun, moon and clouds. v as for scenery(), with tod; cloud: [light, underside]. */
export function heavens(sky, cloud, v) {
  const { W, H, t, tod, night } = v,
    R = min(W, H) * 0.15;
  g.fillStyle = shade(0, H * 0.95, ...sky);
  g.fillRect(-20, -20, W + 40, H + 40);
  if (night > 0)
    for (let s = 0; s < 70; s++) {
      g.globalAlpha = night * (0.35 + 0.6 * abs(sin(t * (0.5 + rnd(s)) + s)));
      circle(rnd(s + 0.1) * W, rnd(s + 0.2) * H * 0.62, 0.8 + rnd(s + 0.4) * 1.5, '#fff6d8');
    }
  g.globalAlpha = 1;
  if (night < 1) {
    const x = W * 0.76,
      y = H * (0.3 + tod * 0.8);
    glow(x, y, R * 4.5, '#fff1b8', 'cc');
    circle(x, y, R, mix('#fff8dc', '#ffe0a0', min(1, tod * 2)));
  }
  if (night > 0) {
    const x = W * 0.8,
      y = H * (0.62 - 0.36 * night),
      r = R * 0.82;
    g.globalAlpha = night;
    glow(x, y, r * 4, '#bfe9df', '66');
    circle(x, y, r, '#fdf3d0');
    for (const [a, b, q] of [[-0.35, -0.2, 0.2], [0.3, 0.25, 0.26], [0.1, -0.5, 0.12], [-0.3, 0.45, 0.13]])
      circle(x + a * r, y + b * r, q * r, '#ecdcae');
    g.globalAlpha = 1;
  }
  for (let q = 0; q < 6; q++) {
    const s = 0.55 + rnd(q + 0.5) * 0.75,
      x = wrapAt((q * (W + 260)) / 6 + rnd(q) * 90 - v.drift * s, W + 260) - 130,
      y = H * (0.07 + rnd(q + 0.7) * 0.4);
    for (const [c, dy] of [[mix(mix(cloud[1], '#ff9d7c', tod), '#1b4358', night), 5], [mix(mix(cloud[0], '#ffe3bd', tod), '#2d6172', night), 0]]) {
      g.fillStyle = c;
      g.beginPath();
      for (const [a, b, r] of [[-46, 4, 14], [-24, -8, 21], [4, -15, 26], [32, -5, 19], [52, 5, 12]]) {
        g.moveTo(x + a * s + r * s, y + b * s + dy * s);
        g.arc(x + a * s, y + (b + dy) * s, r * s, 0, TAU);
      }
      g.roundRect(x - 58 * s, y + (2 + dy) * s, 122 * s, 15 * s, 8 * s);
      g.fill();
    }
  }
}
