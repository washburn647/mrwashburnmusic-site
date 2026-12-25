/* Mookie, the birds, the blimp and the bits that fly about.

   On a line Mookie gallops along the wire. In a space there's nothing to stand on, so he rides a
   flying carpet down the middle of it. Birds do the same: on a line they hold on to the wire,
   which runs right through them, and in a space they hover. */

import {
  g,
  abs,
  sin,
  cos,
  max,
  min,
  sqrt,
  clamp,
  smooth,
  mix,
  pickBy,
  rnd,
  TAU,
  PI,
  circle,
  oval,
  poly,
  line,
  box,
  glow,
  shade,
  star,
  calm,
  INK,
} from './draw.js';
import { nameOf, onLine } from './notes.js';
import { S, yOf, inks, ledgers } from './staff.js';

const HEAD = {
  skull: new Path2D('M57 79C57 52 77 39 100 39C123 39 143 52 143 79C143 103 124 115 100 115C76 115 57 103 57 79Z'),
  ears: new Path2D('M61 64L56 16L94 44ZM139 64L144 16L106 44Z'),
  inner: new Path2D('M66 57L63 29L87 46ZM134 57L137 29L113 46Z'),
};
const CAT = '#17171b',
  FAR = '#2b2b35';

/* ---- Birds ---- */

/** How near a bird is: far is 1 until it's time to choose, then runs down to 0 as it arrives;
    hot goes from 0 to 1 over the second half of that. */
const nearness = (left, warn) => ({ far: clamp(left / (warn * 2), 0, 1), hot: 1 - clamp(left / warn, 0, 1) });

/* Round the next bird that needs a letter: a ring that runs out, and a "!" when it's nearly here. */
function ring(x, y, r, t, left, warn) {
  const { far, hot } = nearness(left, warn),
    w = max(3.5, r * 0.24) * (1 + hot * 0.45);
  const R = r * 1.72 * (1 + (hot ? 0.07 * hot * sin(t * 20) : 0.03 * sin(t * 5)));
  const c = !hot ? '#fffbe9' : hot < 0.5 ? mix('#ffd23c', '#ff8a1f', hot * 2) : mix('#ff8a1f', '#ff2d23', hot * 2 - 1);
  glow(x, y, r * 2.5, hot ? c : '#fffbe0', hot ? 'cc' : 'ee');
  g.lineCap = 'round';
  g.strokeStyle = '#1d2b2c';
  g.globalAlpha = hot ? 0.6 : 0.22;
  g.lineWidth = w + 4;
  g.beginPath();
  g.arc(x, y, R, 0, TAU);
  g.stroke();
  g.globalAlpha = 1;
  g.strokeStyle = c;
  g.lineWidth = w;
  g.beginPath();
  g.arc(x, y, R, -PI / 2, -PI / 2 - TAU * max(far, 0.002), true);
  g.stroke();
  if (!hot) return;
  const pop = smooth(hot * 6) * (1 + 0.12 * sin(t * 20)),
    q = max(13, r * 0.78) * pop,
    bx = x + R * 0.86,
    by = y - R * 0.86;
  circle(bx, by, q * 1.16, INK);
  circle(bx, by, q, '#ff2d23');
  g.fillStyle = '#fff';
  g.beginPath();
  g.roundRect(bx - q * 0.15, by - q * 0.62, q * 0.3, q * 0.74, q * 0.15);
  g.fill();
  circle(bx, by + q * 0.44, q * 0.18, '#fff');
}

function songbird(b, t, o) {
  const { perch, flap, blink, deep, pale, rim } = o,
    up = perch ? -2.4 : 0;
  const tail = [
      [13, -6],
      [40, -13],
      [37, -5],
      [41, 0],
      [34, 5],
      [13, 8],
    ],
    beak = [[-19, -9 + up], [-34, -3 + up], [-19, 3 + up]];
  g.strokeStyle = rim;
  g.lineWidth = 7;
  g.beginPath();
  g.ellipse(0, 0, 23.5, 20, 0, 0, TAU);
  g.moveTo(...tail[0]);
  tail.slice(1).forEach((p) => g.lineTo(...p));
  g.moveTo(...beak[0]);
  beak.slice(1).forEach((p) => g.lineTo(...p));
  g.stroke();
  poly(deep, ...tail);
  line([[16, 0], [36, -4]], 1.6, pale);
  poly(deep, [-9, -17], [-4, -30], [0, -19], [7, -27], [7, -16]);
  if (!perch && !b.gone)
    for (const s of [-6, 3]) {
      oval(s, 20, 3.4, 2.2, '#f58a1f');
    }
  if (b.gone && b.hit) {
    poly('#f58a1f', [-18, -9], [-33, -9], [-19, -1]);
    poly('#d96a12', [-18, 0], [-29, 5], [-17, 5]);
  } else {
    poly('#f58a1f', ...beak);
    poly('#d96a12', [-19, -3 + up], [-34, -3 + up], [-19, 3 + up]);
  }
  const f = g.createRadialGradient(-7, -9, 2, 0, 0, 25);
  f.addColorStop(0, pale);
  f.addColorStop(0.55, b.color);
  f.addColorStop(1, deep);
  oval(0, 0, 23.5, 20, b.color);
  g.fillStyle = f;
  g.fill();
  oval(-5, 10, 14, 8.6, '#fff3d6');
  if (!perch) oval(-11, 0, 4, 2.6, '#ff8f8f99');
  if (perch) {
    oval(11, 6, 12.5, 8, deep, 0.25);
    oval(10.4, 5, 10.6, 5.6, b.color, 0.25);
  } else {
    // a wing, beating
    oval(9, -5 - flap * 11, 17, 8.5, deep, -0.25 - flap * 0.55);
    oval(8, -6.5 - flap * 10, 12.5, 5, pale, -0.25 - flap * 0.55);
  }
  if (blink)
    line([[-16, -6 + up], [-8, -6 + up]], 2.4, '#1a1512');
  else {
    circle(-12, -7 + up, 5.4, '#fff');
    circle(-13, -7 + up, 3.4, '#1a1512');
    circle(-14.3, -8.5 + up, 1.2, '#fff');
  }
}
function owl(b, t, o) {
  const { perch, flap, blink, deep, pale, rim } = o,
    c = '#8d5b3b',
    up = perch ? -5 : -0.5;
  const ears = [[-17, -5], [-17, -27 + up], [-5, -17], [5, -17], [17, -27 + up], [17, -5]];
  if (!perch)
    for (const s of [-1, 1]) {
      g.strokeStyle = rim;
      g.lineWidth = 6;
      g.beginPath();
      g.ellipse(s * 27, -2 - flap * 9, 16, 8, s * -flap * 0.7, 0, TAU);
      g.stroke();
    }
  g.strokeStyle = rim;
  g.lineWidth = 7;
  g.beginPath();
  g.ellipse(0, 0, 23, 20, 0, 0, TAU);
  g.moveTo(...ears[0]);
  ears.slice(1).forEach((p) => g.lineTo(...p));
  g.stroke();
  if (!perch)
    for (const s of [-1, 1]) {
      oval(s * 27, -2 - flap * 9, 16, 8, deep, s * -flap * 0.7);
      oval(s * 26, -3 - flap * 8.4, 11, 4.6, pale, s * -flap * 0.7);
    }
  poly('#74472d', ...ears);
  oval(0, 0, 23, 20, c);
  oval(0, 9, 15, 10.5, '#f0d3a2');
  g.strokeStyle = '#c08e5c';
  g.lineWidth = 1.7;
  for (const [a, q] of perch
    ? [
        [-7, 7],
        [0, 7],
        [7, 7],
        [-3.5, 12],
        [3.5, 12],
      ]
    : [
        [-7, 6],
        [0, 6],
        [7, 6],
        [-3.5, 11],
        [3.5, 11],
      ]) {
    g.beginPath();
    g.arc(a, q, 2.6, 0.2, 2.9);
    g.stroke();
  }
  if (perch)
    for (const s of [-1, 1]) {
      oval(s * 20, 3, 6, 13, b.color, -s * 0.22);
      oval(s * 20.5, 7, 3.6, 7, deep, -s * 0.22);
    }
  for (const s of [-1, 1]) {
    const y = -6 + up;
    circle(s * 8.5, y, 8.8, '#ffe7b8');
    circle(s * 8.5, y, 6.6, '#ffb52e');
    if (blink) oval(s * 8.5, y, 6.8, 6.8, c);
    else {
      circle(s * 8.5 - 1.3, y, 4, '#1a1512');
      circle(s * 8.5 - 2.8, y - 1.6, 1.4, '#fff');
    }
  }
  poly('#f58a1f', [-3.2, -3 + up], [3.2, -3 + up], [0, 4 + up]);
}

/** A bird is a note: its round body sits exactly on its line or in its space. v: { t, tune, night };
    left, warn: how long till it's here, and when to start to hurry (only for the next one). */
export function drawBird(b, x, v, left = null, warn = 1) {
  const r = S.sp * 0.5,
    { t } = v,
    line2 = onLine(b.d, b.staff),
    gone = b.gone || 0;
  let y = yOf(b.d, b.staff),
    tilt = 0;
  if (gone) {
    const k = b.hit ? gone : max(0, gone - (v.tune ? 0.25 : 0.9));
    x += k * 300;
    y -= k * 400 + k * k * 260;
    tilt = -min(0.6, k * 2);
    if (y < -80) return;
  }
  if (x > S.W + 90 || x < -120) return;
  if (b.fly < 1) {
    if (b.fly < 0) return;
    const k = 1 - smooth(b.fly);
    x += k * S.sp * 5;
    y -= k * S.sp * 6;
    tilt = k * 0.5;
  } // coming in to land
  const landed = !gone && !(b.fly < 1),
    perch = landed && line2,
    hot = left != null ? nearness(left, warn).hot : 0;
  if (landed) ledgers(b.d, b.staff, x, S.sp * 1.05);
  if (b.shake) x += sin(b.shake * 50) * 4;
  if (left != null && landed) ring(x, y, r, t, left, warn);
  if (hot && !b.shake && !calm.matches) x += sin(t * 46) * hot * r * 0.07;
  g.save();
  g.translate(x, y + (perch || !landed ? 0 : sin(t * 5 + b.i) * r * 0.05));
  g.rotate(tilt);
  const k = ((1 + (b.pop || 0) * 0.25) * r) / 20;
  g.scale(k, k);
  g.lineJoin = g.lineCap = 'round';
  const o = {
    perch,
    flap: sin(t * (gone || !landed ? 38 : 15 + hot * 16) + b.i * 2),
    blink: !hot && (t + b.i * 1.7) % 3.4 > 3.25,
    deep: mix(b.color, '#2a1838', 0.28),
    pale: mix(b.color, '#ffffff', 0.38),
    rim: '#fff8e6',
  };
  (b.staff === 'bass' ? owl : songbird)(b, t, o);
  if (perch) {
    // the wire goes right through, and it holds on
    const [wire] = inks(),
      w = S.wire / k;
    line([[-24, 0], [24, 0]], w + 2.6, v.night > 0.5 ? '#1d2b2cdd' : '#fff8e6aa');
    line([[-24, 0], [24, 0]], w, wire);
    for (const s of b.staff === 'bass' ? [-7, 7] : [-6, 5]) for (const q of [-2.6, 0.6]) box(s + q, -w / 2 - 1.6, 2.5, w + 3.6, '#f58a1f', 1.2);
  }
  g.restore();
  if (!b.hit && !(b.fly < 1) && (b.label || b.done)) {
    const s = max(17, S.sp * 0.52),
      ty = y - r * (left != null ? 1.55 : 1.25) - s * 1.05;
    circle(x, ty, s * 0.84, INK);
    circle(x, ty, s * 0.72, b.done ? '#b9f08a' : '#fffbe9');
    g.fillStyle = INK;
    g.font = `600 ${s}px Fredoka, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(nameOf(b.d), x, ty + s * 0.06);
  }
}

/* ---- Mookie. (0, 0) is his feet; 40 units is a space. ---- */

/** Where his feet are: straight from space to space on the carpet, with a hop for anything else. */
export function catY(c) {
  const to = yOf(c.d, c.staff);
  if (c.from == null) return to;
  const k = clamp(c.t / c.dur, 0, 1);
  return c.from + (to - c.from) * smooth(k) - (c.glide ? 0 : sin(k * PI) * S.sp * 0.95);
}
/** A leg with a joint: from hip to paw, bending to one side. */
function leg(hx, hy, px, py, bend, w, c) {
  const dx = px - hx,
    dy = py - hy,
    d = max(1, Math.hypot(dx, dy)),
    k = sqrt(max(0, 15.5 ** 2 - (d * d) / 4)) * bend;
  const jx = hx + dx / 2 - (dy / d) * k,
    jy = hy + dy / 2 + (dx / d) * k;
  g.strokeStyle = c;
  g.lineWidth = w;
  g.beginPath();
  g.moveTo(hx, hy);
  g.quadraticCurveTo(jx, jy, px, py - 3);
  g.lineTo(px + 4, py - 3);
  g.stroke();
}
function carpet(t, rim) {
  const at = (x) => sin(x * 0.07 - t * 12) * (1.3 + max(0, -x) * 0.05),
    xs = [];
  for (let x = -58; x <= 46; x += 4) xs.push(x);
  const edge = (o) => xs.map((x) => [x, at(x) + o]),
    front = at(46);
  const curl = (w, c) => {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(44, front);
    g.quadraticCurveTo(58, front + 2, 57, front - 8);
    g.quadraticCurveTo(55, front - 14, 49, front - 11);
    g.stroke();
  };
  g.lineCap = g.lineJoin = 'round';
  line(edge(0), 15, rim);
  curl(13, rim);
  g.lineCap = 'butt';
  for (let q = -3.2; q <= 3.3; q += 1.6)
    line([[-58, at(-58) + q], [-67, at(-66) + q * 1.7]], 1.3, '#ffd45c'); // fringe
  line(edge(0), 9.5, '#ffbf2e');
  line(edge(0), 6, '#d7342b');
  g.lineCap = 'round';
  curl(8, '#ffbf2e');
  curl(4.4, '#d7342b');
  for (let x = -48; x < 46; x += 16) {
    const y = at(x);
    poly('#ffe9a8', [x - 5, y], [x, y - 2.6], [x + 5, y], [x, y + 2.6]);
    poly('#1f8f8a', [x - 2.4, y], [x, y - 1.3], [x + 2.4, y], [x, y + 1.3]);
  }
}

/** v: { t, G, night, tune, thump } */
export function mookie(v) {
  const { t, G, tune, thump } = v,
    c = G.cat,
    k = S.size / 40,
    air = c.from != null,
    hang = G.stun > 0,
    x = S.catX,
    y = catY(c);
  const rim = v.night > 0.5 ? '#ffe9a8' : '#fff6df',
    p = G.run / (S.size * 0.62),
    space = !onLine(c.d, c.staff);
  const ride = space && (!air || c.glide || c.t / c.dur > 0.72);
  if (!hang && G.speed > S.beat * 0.62 && !calm.matches) trail(G, tune);
  if (!hang && !air) ledgers(c.d, c.staff, x, S.size * 1.3);
  if (G.rug.k > 0) {
    // it swoops in under him, and drops back when he jumps off
    const q = 1 - smooth(G.rug.k);
    g.save();
    g.globalAlpha = min(1, G.rug.k * 2.5);
    g.translate(x - q * S.size * 5.5, G.rug.y + q * S.size * 1.5);
    g.scale(k, k);
    g.rotate(q * 0.35 + G.rug.tilt);
    carpet(t, rim);
    g.restore();
  }
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (hang) {
    g.translate(0, 58);
    g.rotate(sin(t * 9) * 0.16);
  } else if (ride) g.rotate(G.rug.tilt);
  else if (air) {
    const a = clamp(c.t / c.dur, 0, 1),
      up = yOf(c.d, c.staff) < c.from;
    if (c.flip) {
      g.translate(4, -30);
      g.rotate((up ? -1 : 1) * smooth(a) * TAU);
      g.translate(-4, 30);
    } else g.rotate((up ? -0.3 : 0.18) * cos(a * PI * 0.8));
    g.scale(1.07, 0.95);
  }
  if (c.land && !hang) {
    const q = c.land / 0.22;
    g.scale(1 + q * 0.14, 1 - q * 0.18);
  } else if (c.oops && !hang) g.rotate(sin(c.oops * 30) * 0.12);
  const gait = sin(p),
    bob = hang || air || ride ? 0 : -abs(gait) * 3.5,
    reach = hang || ride ? 0 : air ? 5 : cos(p) * 3.5;
  const foot = (ph) => {
    const q = p + ph;
    return [cos(q) * 17, -max(0, -sin(q)) * 13];
  };
  for (const [col, extra] of [[rim, 5], [CAT, 0]]) {
    // a pale edge first, so he stands out, then the cat
    const far = extra ? col : FAR;
    g.strokeStyle = g.fillStyle = col;
    let head = [34 + reach, -47 + bob * 1.4, gait * 0.05];
    if (hang) {
      head = [0, -14, 0];
      line([[-7, -14], [-10, -56]], 10 + extra, col);
      line([[9, -14], [11, -56]], 10 + extra, col);
      g.beginPath();
      g.moveTo(-15, -10);
      g.bezierCurveTo(-21, 14, -19, 34, 0, 36);
      g.bezierCurveTo(19, 34, 21, 14, 15, -10);
      g.lineWidth = extra * 1.4 || 1;
      g.fill();
      g.stroke();
      line([[-9, 28], [-14 + sin(t * 14) * 7, 50]], 11 + extra, col);
      line([[9, 28], [14 - sin(t * 14) * 7, 50]], 11 + extra, col);
      g.lineWidth = 8 + extra;
      g.beginPath();
      g.moveTo(12, 32);
      g.bezierCurveTo(34, 46, 24 + sin(t * 7) * 8, 12, 42, 14);
      g.stroke();
    } else if (c.sit) {
      // waiting for an answer, his tail swishing under the wire
      const swish = sin(t * 2.4);
      head = [15, -64 + sin(t * 2.4 + 1) * 0.8, 0.05];
      g.lineWidth = 8 + extra;
      g.beginPath();
      g.moveTo(-18, -9);
      g.bezierCurveTo(-40, -8, -36, 14, -31 + swish * 5, 27);
      g.quadraticCurveTo(-28 + swish * 9, 38, -17 + swish * 12, 33);
      g.stroke();
      line([[8, -28], [10, -3], [14, -3]], 9 + extra, far);
      g.beginPath();
      g.moveTo(-22, -4);
      g.bezierCurveTo(-36, -8, -31, -30, -18, -39);
      g.bezierCurveTo(-9, -46, 0, -58, 14, -56);
      g.bezierCurveTo(28, -52, 27, -34, 22, -20);
      g.lineTo(15, -4);
      g.closePath();
      g.fill();
      if (extra) {
        g.lineWidth = extra * 1.05;
        g.stroke();
      } else {
        g.strokeStyle = '#3f3f4c';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(-14, -27);
        g.quadraticCurveTo(3, -28, 2, -9);
        g.stroke();
      }
      line([[17, -30], [18, -3], [23, -3]], 9.5 + extra, col);
      line([[-12, -4.5], [4, -4.5]], 9 + extra, col);
    } else if (ride) {
      // tucked up on the carpet, holding on to the front of it
      head = [27, -35 + sin(t * 6) * 0.8, -0.05];
      g.lineWidth = 8 + extra;
      g.beginPath();
      g.moveTo(-26, -12);
      for (let i = 1; i <= 9; i++) g.lineTo(-26 - i * 4.8, -12 - sin((i / 9) * 1.5) * 12 - sin(t * 10 - i * 0.6) * i * 0.85);
      g.stroke();
      line([[20, -12], [43, -6]], 8.5 + extra, far); // paws
      g.beginPath();
      g.moveTo(-31, -7);
      g.bezierCurveTo(-39, -26, -20, -35, -4, -33);
      g.bezierCurveTo(12, -33, 30, -34, 32, -18);
      g.bezierCurveTo(33, -8, 26, -5, 18, -5);
      g.lineTo(-22, -5);
      g.quadraticCurveTo(-29, -4, -31, -7);
      g.closePath();
      g.fill();
      if (extra) {
        g.lineWidth = extra * 1.05;
        g.stroke();
      } else {
        g.strokeStyle = '#3f3f4c';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(-27, -12);
        g.quadraticCurveTo(-24, -25, -11, -21);
        g.quadraticCurveTo(-4, -17, -8, -8);
        g.stroke();
      }
      line([[16, -10], [38, -5]], 9 + extra, col);
      line([[-20, -6], [-6, -6]], 7 + extra, col);
    } else {
      const f = air
        ? [
            [-27, -8],
            [-20, -5],
            [24, -22],
            [31, -17],
          ]
        : [foot(0.5), foot(0), foot(3.5), foot(3)].map(([a, b], i) => [a + (i < 2 ? -20 : 19), b]);
      leg(-20 - reach, -24 + bob, ...f[0], -1, 9 + extra, far);
      leg(17 + reach, -24 + bob, ...f[2], 1, 8.5 + extra, far);
      // tail: a wave that follows him
      g.strokeStyle = col;
      g.lineWidth = 8 + extra;
      g.beginPath();
      g.moveTo(-28 - reach, -31 + bob);
      for (let i = 1; i <= 8; i++) g.lineTo(-28 - reach - i * 4.6, -31 + bob - sin((i / 8) * 1.7) * 27 - sin(p * 0.6 - i * 0.55) * i * 1.1);
      g.stroke();
      g.beginPath();
      g.moveTo(-34 - reach, -28 + bob);
      g.bezierCurveTo(-35, -44 - gait * 2, -12, -42 - gait * 5, 4, -42 + bob);
      g.bezierCurveTo(24, -45, 35 + reach, -40, 31 + reach, -25 + bob);
      g.bezierCurveTo(26, -14, 6, -19 + gait * 2, -8, -18);
      g.bezierCurveTo(-22, -13, -34 - reach, -15, -34 - reach, -28 + bob);
      g.closePath();
      g.fill();
      if (extra) {
        g.lineWidth = extra * 1.05;
        g.stroke();
      } else {
        g.strokeStyle = '#3a3a46';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(-26, -39 + bob - gait * 2);
        g.quadraticCurveTo(-10, -42 + bob - gait * 3, 8, -40 + bob);
        g.stroke();
      }
      leg(-21 - reach, -24 + bob, ...f[1], -1, 10 + extra, col);
      leg(19 + reach, -24 + bob, ...f[3], 1, 9 + extra, col);
    }
    g.save();
    g.translate(head[0], head[1] + (tune && !air ? -thump * 3 : 0));
    g.rotate(head[2]);
    g.scale(0.56, 0.56);
    g.translate(-100, -79);
    if (extra) {
      g.strokeStyle = col;
      g.lineWidth = extra * 1.8;
      g.stroke(HEAD.skull);
      g.stroke(HEAD.ears);
    }
    g.fillStyle = col;
    g.fill(HEAD.ears);
    g.fill(HEAD.skull);
    if (!extra) face(t, hang || c.oops > 0, c.joy > 0, tune);
    g.restore();
  }
  if (hang)
    for (let i = 0; i < 3; i++) {
      const a = t * 5 + (i * TAU) / 3;
      star(cos(a) * 32, -44 + sin(a) * 9, 6, '#ffd45c');
    }
  g.restore();
}
function trail(G, tune) {
  const cols = tune ? ['#ff6b5e', '#ffc93c', '#5fd9b4', '#4aa8f0'] : ['#fffbe9'],
    w = S.size * (tune ? 0.17 : 0.1);
  cols.forEach((col, i) => {
    let last = null;
    G.trail.forEach(([r, y], j) => {
      const x = S.catX - S.size * 0.6 - (G.run - r),
        yy = y - S.size * (tune ? 0.95 : 0.7) + i * w;
      if (last && x > 0) {
        g.globalAlpha = (1 - j / G.trail.length) * (tune ? 0.85 : 0.3);
        line([last, [x, yy]], w + 1, col);
      }
      last = [x, yy];
    });
  });
  g.globalAlpha = 1;
}
function face(t, sad, joy, shades) {
  const EYE = '#cde374',
    PINK = '#d98f9b';
  g.fillStyle = PINK;
  g.fill(HEAD.inner);
  if (shades && !sad) {
    g.fillStyle = '#05070a';
    g.strokeStyle = '#ffc93c';
    g.lineWidth = 3;
    g.beginPath();
    for (const x of [64, 103]) g.roundRect(x, 63, 34, 25, [5, 5, 14, 14]);
    g.fill();
    g.stroke();
    line([[59, 66], [141, 66]], 4, '#ffc93c');
    for (const x of [72, 111])
      line([[x, 81], [x + 11, 69]], 4, '#ffffffaa');
  } else
    for (const x of [82, 118]) {
      if (joy && !sad) {
        g.strokeStyle = EYE;
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(x - 11, 78);
        g.quadraticCurveTo(x, 64, x + 11, 78);
        g.stroke();
        continue;
      }
      const shut = !sad && t % 4 > 3.88;
      oval(x, 75, sad ? 13 : 11.5, sad ? 15 : shut ? 1 : 12.5, EYE);
      if (!shut) {
        oval(x + (sad ? 0 : 3), 76, sad ? 6 : 3, sad ? 8 : 9, '#0b0b0d');
        circle(x + 4, 71, 2.4, '#ffffffdd');
      }
    }
  poly(PINK, [95, 91], [105, 91], [100, 97]);
  if (sad) oval(100, 105, 5, 6, PINK);
  else if (joy) {
    g.fillStyle = PINK;
    g.beginPath();
    g.moveTo(90, 99);
    g.quadraticCurveTo(100, 115, 110, 99);
    g.fill();
  } else {
    g.strokeStyle = '#77777f';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(91, 100);
    g.quadraticCurveTo(96, 103, 100, 97);
    g.quadraticCurveTo(104, 103, 109, 100);
    g.stroke();
  }
  g.strokeStyle = '#ffffff99';
  g.lineWidth = 1.6;
  g.beginPath();
  for (const s of [-1, 1]) {
    g.moveTo(100 + s * 16, 95);
    g.lineTo(100 + s * 47, 90);
    g.moveTo(100 + s * 16, 99);
    g.lineTo(100 + s * 47, 102);
  }
  g.stroke();
  g.strokeStyle = '#a8d98f';
  g.lineWidth = 8;
  g.beginPath();
  g.moveTo(74, 113);
  g.quadraticCurveTo(100, 127, 126, 113);
  g.stroke();
  circle(100, 124, 8, '#f2c94c');
  circle(97.5, 121.5, 2.4, '#fff4c4');
}

/* ---- The tune's name comes by on a blimp; how it went is written in the sky. ---- */

export function sign(w, t) {
  const { W, H } = S;
  let size = clamp(min(W * 0.075, H * 0.1), 22, 46);
  const font = () => {
    g.font = `600 ${size}px Fredoka, sans-serif`;
  };
  font();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const room = W - 110,
    wide = g.measureText(w.text).width;
  if (wide > room) {
    size *= room / wide;
    font();
  }
  const tw = g.measureText(w.text).width;
  if (!w.ship) {
    const k = min(1, w.t * 6, (w.len - w.t) * 6),
      q = size * 1.35;
    g.save();
    g.translate(W / 2, max(S.top[S.clefs[0]] * 0.62, 96));
    g.scale(max(0.01, k), max(0.01, k));
    g.font = `600 ${q}px Fredoka, sans-serif`;
    g.lineJoin = 'round';
    g.strokeStyle = INK;
    g.lineWidth = q * 0.28;
    g.strokeText(w.text, 0, 0);
    g.fillStyle = '#ffd45c';
    g.fillText(w.text, 0, 0);
    g.restore();
    return;
  }
  const a = smooth(w.t / 0.9),
    z = smooth((w.t - w.len + 0.9) / 0.9),
    rx = tw / 2 + 38,
    ry = size * 1.05;
  const mid = max(W / 2, min(S.hitX + rx + 24, W - rx - 34)); // clear of Mookie, where there's room
  const x = mid + (1 - a) * (W + rx) - z * (W + rx),
    y = max(S.top[S.clefs[0]] * 0.58, 66 + ry) + sin(t * 1.8) * 4;
  poly('#b3301f', [x + rx * 0.8, y - 6], [x + rx + 24, y - ry * 1.05], [x + rx + 20, y], [x + rx + 24, y + ry * 1.05], [x + rx * 0.8, y + 6]);
  box(x - 30, y + ry * 0.8, 60, ry * 0.5, '#7c2a20', 9);
  for (const s of [-16, 0, 16]) circle(x + s, y + ry * 1.05, 4.5, '#ffe08a');
  oval(x, y, rx + 5, ry + 5, INK);
  oval(x, y, rx, ry, '#ffe9b8');
  g.fillStyle = shade(y - ry, y + ry, '#fffdf2', '#ffe9b8', '#f3b76e');
  g.fill();
  g.fillStyle = INK;
  g.fillText(w.text, x, y + size * 0.06);
}

/* ---- Feathers, notes, sparks and confetti ---- */

const bits = [];
export const COLORS = ['#ee4b3e', '#ffc02e', '#2c86dd', '#8159c9', '#f0609f', '#17a68f'];
const r = (n) => Math.random() * n;
export const clearBits = () => {
  bits.length = 0;
};
export function spray(x, y, n, kind, color) {
  if (calm.matches && kind !== 'ring') return;
  for (let i = 0; i < n; i++) {
    const a = r(TAU),
      q = 60 + r(150),
      still = kind === 'ring';
    bits.push({
      x,
      y,
      vx: still ? 0 : cos(a) * q - 40,
      vy: still ? 0 : kind === 'note' ? -90 - r(90) : sin(a) * q - 70,
      fall: kind === 'feather' ? 210 : kind === 'spark' ? 130 : 0,
      r: a,
      spin: r(9) - 4.5,
      t: 0,
      life: still ? 0.4 : kind === 'note' ? 1.1 : 0.9,
      kind,
      color,
    });
  }
}
export function confetti(n) {
  if (calm.matches) return;
  for (let i = 0; i < n; i++)
    bits.push({
      x: r(S.W),
      y: -10 - r(S.H * 0.4),
      vx: r(60) - 30,
      vy: 120 + r(130),
      fall: 30,
      r: r(TAU),
      spin: 6,
      t: 0,
      life: 3.4,
      kind: 'paper',
      color: pickBy(COLORS, r(99)),
    });
}
export function firework() {
  if (calm.matches) return;
  const x = S.W * (0.12 + r(0.8)),
    y = S.H * (0.08 + r(0.3)),
    c = pickBy(['#ffd45c', '#ff7f66', '#8fe3d0', '#ffb3d1'], r(99));
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU,
      q = 110 + (i % 2) * 60;
    bits.push({ x, y, vx: cos(a) * q, vy: sin(a) * q, fall: 70, r: 0, spin: 0, t: 0, life: 1.1, kind: 'spark', color: c });
  }
}
/** Fairy dust off the back of the carpet. */
export function dust(x, y) {
  if (!calm.matches)
    bits.push({
      x,
      y: y + r(12) - 6,
      vx: -60 - r(70),
      vy: r(30) - 8,
      fall: 26,
      r: r(TAU),
      spin: 3,
      t: 0,
      life: 0.7 + r(0.4),
      kind: 'star',
      color: pickBy(['#fff3b0', '#ffd45c', '#ffffff'], r(99)),
    });
}
export function stepBits(dt) {
  for (const b of bits) {
    b.t += dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vy += b.fall * dt;
    b.r += b.spin * dt;
  }
  for (let i = bits.length; i--;) if (bits[i].t > bits[i].life) bits.splice(i, 1);
}
export function drawBits() {
  for (const b of bits) {
    const k = b.t / b.life;
    g.globalAlpha = 1 - k * k;
    if (b.kind === 'feather') {
      oval(b.x, b.y, 9, 3.4, b.color, b.r);
      line([[b.x - cos(b.r) * 8, b.y - sin(b.r) * 8], [b.x + cos(b.r) * 8, b.y + sin(b.r) * 8]], 1, '#ffffff99');
    } else if (b.kind === 'ring') {
      g.strokeStyle = b.color;
      g.lineWidth = 7 * (1 - k);
      g.beginPath();
      g.arc(b.x, b.y, S.sp * (0.5 + k * 1.3), 0, TAU);
      g.stroke();
    } else if (b.kind === 'note') {
      oval(b.x, b.y, 6.5, 5, INK, -0.3);
      oval(b.x, b.y, 5, 3.6, b.color, -0.3);
      line([[b.x + 4.5, b.y - 1], [b.x + 4.5, b.y - 17], [b.x + 11, b.y - 12]], 2.6, b.color);
    } else if (b.kind === 'spark') circle(b.x, b.y, 3.2 * (1 - k) + 0.6, b.color);
    else if (b.kind === 'star') star(b.x, b.y, 5 * (1 - k) + 1, b.color, 4);
    else {
      g.save();
      g.translate(b.x, b.y);
      g.rotate(b.r);
      g.scale(1, cos(b.t * 7));
      box(-5, -4, 10, 8, b.color);
      g.restore();
    }
  }
  g.globalAlpha = 1;
}
