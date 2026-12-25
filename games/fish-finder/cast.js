/* Mookie in his submarine, the fish, the junk, and the bits that float about. Everything is drawn
   round (0, 0), facing right (the sub) or left (the fish, coming to meet it). */

import { g, sin, cos, abs, max, min, clamp, smooth, mix, TAU, PI, circle, oval, poly, line, box, glow, star, calm, INK, CREAM } from '../cat-on-a-wire/draw.js';

const HEAD = {
  skull: new Path2D('M57 79C57 52 77 39 100 39C123 39 143 52 143 79C143 103 124 115 100 115C76 115 57 103 57 79Z'),
  ears: new Path2D('M61 64L56 16L94 44ZM139 64L144 16L106 44Z'),
  inner: new Path2D('M66 57L63 29L87 46ZM134 57L137 29L113 46Z'),
};
const CAT = '#17171b', EYE = '#cde374', PINK = '#c98a93';

function outline(path, fill, w = 5) {
  g.lineJoin = g.lineCap = 'round';
  g.beginPath();
  path();
  g.strokeStyle = INK;
  g.lineWidth = w;
  g.stroke();
  g.fillStyle = fill;
  g.fill();
}
const curve = (...p) => () => {
  g.moveTo(p[0][0], p[0][1]);
  for (const c of p.slice(1)) (c.length > 4 ? g.bezierCurveTo(...c) : c.length > 2 ? g.quadraticCurveTo(...c) : g.lineTo(...c));
};

/* ---- Mookie, from the shoulders up ---- */

/** mood: '' (listening), happy or oops. */
function head(t, mood, look) {
  g.fillStyle = CAT;
  g.fill(HEAD.ears);
  g.fillStyle = PINK;
  g.fill(HEAD.inner);
  g.fillStyle = CAT;
  g.fill(HEAD.skull);
  const blink = t % 3.7 > 3.58;
  for (const x of [82, 118]) {
    g.strokeStyle = EYE;
    g.lineWidth = 4.5;
    g.lineCap = 'round';
    if (mood === 'happy' || blink) {
      g.beginPath();
      g.moveTo(x - 11, 78);
      g.quadraticCurveTo(x, blink ? 80 : 66, x + 11, 78);
      g.stroke();
      continue;
    }
    oval(x, 75, 11.5, mood === 'oops' ? 14 : 12.5, EYE);
    oval(x + 3, 75 + look * 6, mood === 'oops' ? 5 : 3.4, mood === 'oops' ? 5 : 8.5, '#0b0b0d');
    circle(x + 5, 70 + look * 5, 2.2, '#fff');
  }
  poly('#6b4b50', [95.5, 91], [104.5, 91], [100, 96.5]);
  if (mood === 'happy') {
    g.fillStyle = PINK;
    g.beginPath();
    g.moveTo(91, 99);
    g.quadraticCurveTo(100, 116, 109, 99);
    g.fill();
  } else if (mood === 'oops') oval(100, 104, 4.5, 5.5, PINK);
  g.strokeStyle = '#ffffff88';
  g.lineWidth = 1.6;
  g.beginPath();
  for (const s of [-1, 1]) for (const [a, b] of [[95, 89], [99, 101]]) {
    g.moveTo(100 + s * 16, a);
    g.lineTo(100 + s * 47, b);
  }
  g.stroke();
}

/* ---- The submarine, about 190 across ---- */

/** v: { t, mood, look (-1 up to 1 down), spin (how fast the propeller goes, 0 to 1), sing } */
export function sub(v) {
  const { t, mood, look, spin, sing } = v;
  g.lineJoin = g.lineCap = 'round';
  // The propeller, and the fin it's on.
  const blade = 27 * cos(t * (5 + spin * 30));
  outline(() => g.ellipse(-104, 9 - blade / 2, 7, abs(blade) / 2 + 2, 0, 0, TAU), '#ffd98a');
  outline(() => g.ellipse(-104, 9 + blade / 2, 7, abs(blade) / 2 + 2, 0, 0, TAU), '#e9a93a');
  outline(() => g.roundRect(-108, 1, 24, 16, 6), '#c9463a');
  outline(curve([-64, -18], [-84, -52, -100, -44], [-96, -14, -70, 6]), '#e0503f');
  outline(curve([-64, 36], [-84, 62, -98, 54], [-92, 30, -70, 14]), '#c9463a');
  // The periscope.
  outline(() => g.roundRect(-62, -78, 12, 56, 5), '#e0503f');
  outline(() => g.roundRect(-62, -84, 27, 15, 7), '#e0503f');
  circle(-38, -76.5, 4.6, '#c8f4ff');
  // Glass, with Mookie in it.
  outline(() => g.arc(18, -46, 59, 0, TAU), '#bdeff7');
  const f = g.createLinearGradient(0, -105, 0, 0);
  f.addColorStop(0, '#e9fcff');
  f.addColorStop(1, '#7fcfe0');
  circle(18, -46, 56.5, '#fff');
  g.fillStyle = f;
  g.fill();
  g.save();
  g.beginPath();
  g.arc(18, -46, 56.5, 0, TAU);
  g.clip();
  oval(18, 6, 30, 40, CAT);
  g.translate(18, -57 + (sing ? -2 * sin(sing * PI) : 0) + look * 3);
  g.scale(0.7, 0.7);
  g.rotate(mood === 'oops' ? 0.12 * sin(t * 26) : 0.03 * sin(t * 1.7));
  g.translate(-100, -73);
  head(t, mood, look);
  g.restore();
  // The hull.
  outline(() => {
    g.moveTo(-88, 10);
    g.bezierCurveTo(-84, -20, -46, -28, 0, -28);
    g.bezierCurveTo(56, -28, 96, -14, 96, 14);
    g.bezierCurveTo(96, 44, 52, 56, 0, 56);
    g.bezierCurveTo(-48, 56, -84, 42, -88, 10);
    g.closePath();
  }, '#ffc42e');
  g.save();
  g.clip();
  g.fillStyle = '#ffdc6b';
  g.beginPath();
  g.ellipse(-4, -20, 88, 18, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#ec9a20';
  g.beginPath();
  g.ellipse(0, 62, 108, 24, 0, 0, TAU);
  g.fill();
  box(-92, 30, 200, 9, '#e0503f');
  g.restore();
  for (const x of [-52, -20, 12]) {
    circle(x, 11, 12.5, INK);
    circle(x, 11, 10, '#f3a823');
    circle(x, 11, 7.6, '#8fe3f2');
    circle(x - 2.5, 8.5, 2.3, '#ffffffdd');
  }
  // The lamp on its nose, and its horn, which is what sings.
  outline(() => g.roundRect(76, 2, 24, 25, 8), '#e0503f');
  oval(100, 14.5, 6, 11, '#fffbe0');
  // A shine on the glass.
  g.strokeStyle = '#ffffffcc';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(18, -46, 47, PI * 1.06, PI * 1.3);
  g.stroke();
}

/* ---- Fish. Low ones are big and high ones little, as they are when things ring. ---- */

export const COLORS = {
  round: ['#ff8a3c', '#ffd27a'], stripe: ['#ff5f4f', '#fff3d6'], angel: ['#ffd23c', '#fff3b8'], long: ['#58d6c3', '#d6fff3'],
  puffer: ['#e9b45c', '#fff1cf'], turtle: ['#7cc45a', '#d7efad'], octopus: ['#b678e0', '#ebcdfb'], glow: ['#59e0ff', '#dffbff'],
};
const FACE = { round: [-20, -5], stripe: [-22, -5], angel: [-17, -5], long: [-34, -4], puffer: [-14, -8], glow: [-20, -5] };

function eye(x, y, r, t, i) {
  if ((t + i * 1.3) % 3.1 > 2.97) return line([[x - r, y], [x + r, y]], 2.6, INK);
  circle(x, y, r + 1.6, INK);
  circle(x, y, r, '#fff');
  circle(x - r * 0.3, y, r * 0.58, '#14121a');
  return circle(x - r * 0.55, y - r * 0.35, r * 0.24, '#fff');
}

/** sing: 1 as it starts its note, down to 0. */
export function fish(kind, t, i, sing = 0) {
  const [c, pale] = COLORS[kind], deep = mix(c, '#2a1838', 0.3), w = sin(t * 7 + i), open = smooth(sing * 1.6);
  const q = 1 + sing * 0.16 * sin((1 - sing) * 14);
  g.save();
  g.scale(q, 2 - q);
  g.lineJoin = g.lineCap = 'round';
  if (kind === 'turtle') {
    for (const [x, y, a] of [[-14, 16, 0.6 + w * 0.3], [18, 14, 1 + w * 0.25]]) outline(() => g.ellipse(x, y, 8, 17, a, 0, TAU), pale);
    outline(() => g.ellipse(-36, -2, 14, 12, 0, 0, TAU), pale);
    outline(curve([-26, 10], [-24, -30, 28, -32, 34, 10], [2, 18, -26, 10]), c);
    for (const [x, y] of [[-8, -5], [8, -11], [20, -1], [4, 4]]) circle(x, y, 5.4, deep);
    eye(-39, -5, 4.6, t, i);
    oval(-46, 3, 3, 1 + open * 5, INK);
  } else if (kind === 'octopus') {
    for (let k = 0; k < 5; k++) {
      const x = -22 + k * 11, s = sin(t * 5 + k + i) * 7;
      for (const [lw, col] of [[14, INK], [9, k % 2 ? c : deep]]) {
        g.strokeStyle = col;
        g.lineWidth = lw;
        g.beginPath();
        g.moveTo(x * 0.8, 8);
        g.bezierCurveTo(x, 24, x + s, 26, x + s * 1.6 + 4, 38);
        g.stroke();
      }
    }
    outline(curve([-26, 10], [-42, -44, 42, -44, 26, 10], [0, 20, -26, 10]), c);
    oval(8, -20, 9, 5, pale, 0.5);
    eye(-13, -8, 6.5, t, i);
    eye(7, -8, 6.5, t, i);
    oval(-3, 6, 4 + open * 2, 1.4 + open * 5.5, INK);
  } else {
    const [rx, ry] = { round: [29, 22], stripe: [32, 20], angel: [24, 23], long: [44, 13], puffer: [29, 27], glow: [30, 18] }[kind];
    if (kind === 'glow') glow(0, 0, 80, c, '66');
    // The tail, then fins above and below, then the body over them.
    outline(curve([rx - 6, 0], [rx + 24, -18 + w * 5], [rx + 17, w * 4], [rx + 24, 18 + w * 5], [rx - 6, 0]), deep);
    if (kind === 'angel') {
      outline(curve([-8, -16], [6, -52, 28, -46], [14, -26, 16, -6]), deep);
      outline(curve([-8, 16], [6, 52, 28, 46], [14, 26, 16, 6]), deep);
    } else if (kind === 'puffer') {
      for (let a = 0; a < 12; a++) {
        const x = cos((a / 12) * TAU), y = sin((a / 12) * TAU);
        line([[x * rx, y * ry], [x * (rx + 9), y * (ry + 9)]], 7, INK);
        line([[x * rx, y * ry], [x * (rx + 8), y * (ry + 8)]], 3, pale);
      }
    } else {
      outline(curve([-10, -ry + 4], [4, -ry - 18, 20, -ry - 6], [14, -ry + 8]), deep);
      outline(curve([-2, ry - 4], [8, ry + 12, 18, ry + 5], [12, ry - 7]), deep);
    }
    outline(() => g.ellipse(0, 0, rx, ry, 0, 0, TAU), c);
    g.save();
    g.clip();
    oval(-4, ry * 0.75, rx * 0.9, ry * 0.62, pale);
    if (kind === 'stripe') for (const x of [-6, 16]) box(x, -30, 8, 60, pale);
    if (kind === 'angel') for (const x of [-7, 9]) box(x, -30, 6, 60, deep);
    if (kind === 'long') box(-20, -3, 70, 4, deep);
    if (kind === 'round') for (const [x, y] of [[6, -9], [16, -2], [3, 1]]) circle(x, y, 3.4, deep);
    g.restore();
    outline(() => g.ellipse(7, 5, 9, 5.5, 0.4 + w * 0.35, 0, TAU), deep, 3);
    const [ex, ey] = FACE[kind];
    eye(ex + 5, ey, 6, t, i);
    oval(-rx + 3, 6, 2 + open * 4, 1.2 + open * 5.5, INK);
  }
  g.restore();
}

/* ---- What's down there when it wasn't a fish ---- */

export const JUNK = ['boot', 'can', 'bones'];
export function junk(kind) {
  if (kind === 'boot') {
    outline(curve([-14, -36], [16, -36], [15, 0], [44, 4, 42, 24], [-16, 24], [-14, -36]), '#8a5a3c');
    outline(() => g.roundRect(-19, 20, 64, 11, 5), '#4b3326');
    outline(() => g.roundRect(-19, -42, 39, 12, 6), '#b07a50');
    for (const y of [-18, -8, 2]) line([[4, y], [15, y + 2]], 3.4, CREAM);
  } else if (kind === 'can') {
    outline(() => g.roundRect(-22, -26, 44, 54, 6), '#b9c7cc');
    box(-20, -12, 40, 27, '#e0503f');
    oval(0, 1.500, 11, 6, CREAM);
    poly(CREAM, [8, 1.5], [18, -5], [18, 8]);
    outline(() => g.ellipse(0, -26, 22, 7, 0, 0, TAU), '#7d8c92');
    outline(() => g.ellipse(12, -39, 21, 6, -0.7, 0, TAU), '#dfe8ea');
  } else {
    line([[-14, 0], [38, 0]], 11, INK);
    for (const x of [2, 14, 26]) line([[x, -14], [x + 3, 14]], 10, INK);
    line([[-14, 0], [38, 0]], 5, CREAM);
    for (const x of [2, 14, 26]) line([[x, -14], [x + 3, 14]], 4.500, CREAM);
    outline(curve([36, 0], [54, -15], [50, 0], [54, 15], [36, 0]), CREAM);
    outline(curve([-10, -16], [-44, -18, -44, 4], [-28, 18, -10, 16], [-10, -16]), CREAM);
    circle(-25, -4, 5.5, INK);
  }
}

/* ---- Bits: bubbles, sparkles, words ---- */

let bits = [];
export const clearBits = () => { bits = []; };
/** x and y are in the sea (they go by with it), in pixels. */
export function spray(x, y, n, kind, { color = '#fff', wide = 60, up = 60, size = 7 } = {}) {
  if (calm.matches && kind !== 'ring') n = min(n, 2);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, v = Math.random() * wide;
    bits.push({ x, y, kind, color, vx: cos(a) * v, vy: sin(a) * v - (kind === 'bubble' ? up * Math.random() : 0), r: size * (0.4 + Math.random() * 0.8), t: 0, len: kind === 'ring' ? 0.5 : 0.7 + Math.random() * 1.1, spin: Math.random() * 6 });
  }
}
export function stepBits(dt) {
  for (const b of bits) {
    b.t += dt;
    b.vx *= 1 - dt * 1.8;
    b.vy = b.kind === 'bubble' ? b.vy - dt * 70 : b.vy * (1 - dt * 1.8);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  bits = bits.filter((b) => b.t < b.len);
}
export const bubble = (x, y, r) => {
  g.strokeStyle = '#e8fdffbb';
  g.lineWidth = max(1.2, r * 0.18);
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fillStyle = '#d8faff26';
  g.fill();
  g.stroke();
  circle(x - r * 0.35, y - r * 0.35, r * 0.2, '#ffffffdd');
};
export function drawBits(ox, oy) {
  for (const b of bits) {
    const x = b.x - ox, y = b.y - oy, k = b.t / b.len;
    g.globalAlpha = clamp((1 - k) * 2, 0, 1);
    if (b.kind === 'bubble') bubble(x + sin(b.t * 6 + b.spin) * 3, y, b.r);
    else if (b.kind === 'ring') {
      g.strokeStyle = b.color;
      g.lineWidth = 8 * (1 - k);
      g.beginPath();
      g.arc(x, y, 20 + smooth(k) * 70, 0, TAU);
      g.stroke();
    } else star(x, y, b.r * 1.5 * (1 - k * 0.5), b.color);
  }
  g.globalAlpha = 1;
}
