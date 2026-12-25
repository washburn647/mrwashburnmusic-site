/* The canvas: whose turn it is to be drawn on (use), and the small shapes everything is made of. */

export const { sin, cos, abs, floor, ceil, min, max, sqrt, round, PI } = Math;
export const TAU = PI * 2;
export const clamp = (v, a, b) => max(a, min(b, v));
export const smooth = (v) => {
  const k = clamp(v, 0, 1);
  return k * k * (3 - 2 * k);
};
export const lerp = (a, b, k) => a + (b - a) * k;
export const pick = (a) => a[floor(Math.random() * a.length)];
/* Always the same "random" number for the same i, so a drawing comes out the same every time. */
export const rnd = (i) => {
  const v = sin(i * 127.1 + 11.7) * 43758.5;
  return v - floor(v);
};
export const pickBy = (a, i) => a[floor(rnd(i + 0.9) * a.length)];

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mixed = new Map();
/** Two #rrggbb colours mixed: k 0 is a, 1 is b. */
export function mix(a, b, k) {
  const q = round(clamp(k, 0, 1) * 64),
    key = a + b + q;
  let c = mixed.get(key);
  if (!c) {
    const p = rgb(a),
      r = rgb(b);
    c = `#${p
      .map((v, i) =>
        round(v + ((r[i] - v) * q) / 64)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')}`;
    if (mixed.size > 6000) mixed.clear();
    mixed.set(key, c);
  }
  return c;
}

export let g = null;
/** Draws on ctx from now on; gives back the one before. */
export function use(ctx) {
  const was = g;
  g = ctx;
  return was;
}

/* Rounded boxes, for an iPad too old to know them (before iPadOS 16). */
CanvasRenderingContext2D.prototype.roundRect ||= function roundRect(x, y, w, h, r) {
  const [a, b = a, c = a, d = b] = [r].flat();
  this.moveTo(x + a, y);
  this.arcTo(x + w, y, x + w, y + h, b);
  this.arcTo(x + w, y + h, x, y + h, c);
  this.arcTo(x, y + h, x, y, d);
  this.arcTo(x, y, x + w, y, a);
  this.closePath();
};

export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const INK = '#1d2b2c';
export const CREAM = '#fff6df';

const path = (p) => p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
export const circle = (x, y, r, c) => {
  g.fillStyle = c;
  g.beginPath();
  g.arc(x, y, max(0, r), 0, TAU);
  g.fill();
};
export const oval = (x, y, rx, ry, c, a = 0) => {
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, max(0, rx), max(0, ry), a, 0, TAU);
  g.fill();
};
export const poly = (c, ...p) => {
  g.fillStyle = c;
  g.beginPath();
  path(p);
  g.closePath();
  g.fill();
};
export const line = (p, w, c) => {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.beginPath();
  path(p);
  g.stroke();
};
export const box = (x, y, w, h, c, r = 0) => {
  g.fillStyle = c;
  if (r) {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  } else g.fillRect(x, y, w, h);
};
/** A soft round light. */
export function glow(x, y, r, c, a = 'cc') {
  const f = g.createRadialGradient(x, y, r * 0.12, x, y, r);
  f.addColorStop(0, c + a);
  f.addColorStop(1, `${c}00`);
  g.fillStyle = f;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}
/** Up-and-down colour for the next fill, from y0 to y1. */
export function shade(y0, y1, ...cs) {
  const f = g.createLinearGradient(0, y0, 0, y1);
  cs.forEach((c, i) => f.addColorStop(i / (cs.length - 1), c));
  return f;
}
export const star = (x, y, r, c, n = 5) =>
  poly(
    c,
    ...Array.from({ length: n * 2 }, (_, i) => {
      const a = (i * PI) / n - PI / 2,
        q = i % 2 ? r * 0.45 : r;
      return [x + cos(a) * q, y + sin(a) * q];
    }),
  );
