/* Hammered dulcimer: a wide, flat box of strings on a stand, struck with two light wooden
   hammers. Its strings run across in pairs, over two long bridges. The treble bridge splits its
   strings so each plays a note on both sides, the left a fifth higher than the right; the bass
   bridge's strings play on its left. Low notes are nearest the player. Tuned as most American
   ones are (twelve treble courses and eleven bass), so a major scale is a box: four notes up
   beside one bridge, then four up the side next to it, starting from a marked course.
   Tap a string by a bridge; hold it and the hammers roll. Slide across the strings to run
   through them. On a computer, A to ' play the scale of D. */

import { surface, label, fine } from '../surface.js';
import { pitched } from '../audio.js';
import { wood, metal, string, pin, layer, put, TAU } from '../paint.js';
import { spot } from '../drums.js';

const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'];
const KEYS = 'asdfghjkl;\'';
const KEY_NOTES = [62, 64, 66, 67, 69, 71, 73, 74, 76, 78, 79];
const LAND = 70;           // how long a hammer takes to bounce away, ms
const ROLL = 95;           // between strokes of a roll, ms

export async function mount(stage, ex, kit) {
  const o = ex.opts;
  /* Every place to strike: which side of which bridge, its course (0 nearest the player), and
     its note. */
  const spots = [
    ...o.treble.map((m, k) => ({ side: 'right', k, midi: m })),
    ...o.treble.map((m, k) => ({ side: 'left', k, midi: m + 7 })),
    ...o.bass.map((m, k) => ({ side: 'bass', k, midi: m })),
  ].map((p) => ({ ...p, at: 0, vol: 0 }));
  const get = (side, k) => spots.find((p) => p.side === side && p.k === k);
  const inst = await pitched(o.sound, Math.min(...spots.map((p) => p.midi)), Math.max(...spots.map((p) => p.midi)));

  const box = document.createElement('div');
  box.className = 'zone hammered-dulcimer';
  stage.append(box);

  let G = null;
  function geom(s) {
    const key = `${s.W}x${s.H}`;
    if (G?.key === key) return G;
    const padX = Math.max(6, s.W * 0.02);
    const h = Math.min(s.H - 28, (s.W - padX * 2) * 1.25, 640);
    const w = Math.min(s.W - padX * 2, h * 2.5);             // along the near side
    const top = (s.H - h) / 2;
    const cx = s.W / 2;
    const rim = Math.max(10, Math.min(24, h * 0.05));
    const lean = w * 0.13;                                      // how far each end leans in
    const L = (v) => cx - w / 2 + (lean * (top + h - v)) / h;
    const R = (v) => cx + w / 2 - (lean * (top + h - v)) / h;
    const rail = Math.max(18, Math.min(38, w * 0.05));          // where the pins stand, at each end
    const row = (h - rim * 2.6) / o.treble.length;
    const v = (side, k) => top + h - rim * 1.3 - (k + (side === 'bass' ? 1 : 0.5)) * row;
    // the bridges lean the way the ends do
    const span = (f) => (y) => L(y) + (R(y) - L(y)) * f;
    const treble = span(0.4);
    const bass = span(0.84);
    const pair = Math.max(1.6, row * 0.06);
    const strike = (p) => {
      const y = v(p.side, p.k);
      const width = R(y) - L(y);
      const u = p.side === 'left' ? treble(y) - width * 0.12 : p.side === 'right' ? treble(y) + width * 0.11 : bass(y) - width * 0.12;
      return { u, v: y };
    };
    G = { key, w, h, top, bottom: top + h, rim, L, R, rail, row, v, treble, bass, pair, strike };
    return G;
  }

  function spotAt(u, v) {
    if (v < G.top || v > G.bottom || u < G.L(v) || u > G.R(v)) return null;
    const side = u < G.treble(v) ? 'left' : u < (G.treble(v) + G.bass(v)) / 2 ? 'right' : 'bass';
    const n = side === 'bass' ? o.bass.length : o.treble.length;
    const k = Math.round((G.bottom - G.rim * 1.3 - v) / G.row - (side === 'bass' ? 1 : 0.5));
    return get(side, Math.max(0, Math.min(n - 1, k)));
  }

  let hand = 1;                              // which hammer strikes next: right, then left
  const hammers = { 1: null, '-1': null };   // each hammer's last stroke
  function strike(p, vol = 0.72, at = G.strike(p)) {
    inst.play(p.midi, { vol: vol * (0.95 + Math.random() * 0.1) });
    p.at = performance.now();
    p.vol = vol;
    hand = -hand;
    hammers[hand] = { ...at, at: p.at };
    kit.note(p.midi, 'fresh');
    s.animate(2000);
  }

  function hold(p) {
    clearTimeout(p.data.roll);
    p.data.roll = setTimeout(function again() {
      if (!p.data.on) return;
      strike(p.data.on, 0.42, { u: p.u, v: G.v(p.data.on.side, p.data.on.k) });
      p.data.roll = setTimeout(again, ROLL);
    }, 380);
  }
  const touching = new Set();
  const s = surface(box, {
    turn: false,
    label: ex.name,
    draw,
    down(p) {
      geom(s);
      const at = spotAt(p.u, p.v);
      if (!at) return;
      touching.add(p);
      p.data.on = at;
      strike(at, 0.75, { u: p.u, v: G.v(at.side, at.k) });
      hold(p);
    },
    move(p) {
      const at = spotAt(p.u, p.v);
      if (!at || at === p.data.on || !touching.has(p)) return;
      p.data.on = at;
      strike(at, 0.6, { u: p.u, v: G.v(at.side, at.k) });
      hold(p);
    },
    up(p) { p.data.on = null; clearTimeout(p.data.roll); touching.delete(p); },
  });
  s.onresize = () => { G = null; };

  /* ---------- drawing ---------- */

  function draw(g, s) {
    geom(s);
    const now = performance.now();
    put(g, s, layer(s, 'hammered', G.key, (c) => still(c, s)));
    const ringing = (p) => (p.at ? p.vol * Math.exp(-(now - p.at) / 620) : 0);
    // the strings: bass courses first, passing under the treble bridge
    o.bass.forEach((_, k) => {
      const y = G.v('bass', k);
      const e = ringing(get('bass', k));
      course(g, G.L(y) + G.rail * 0.6, G.bass(y), y, e, now, '#D8A85C');
      course(g, G.bass(y), G.R(y) - G.rail * 0.6, y, 0, now, '#D8A85C');
    });
    bridge(g, G.treble, 'treble');
    bridge(g, G.bass, 'bass');
    o.treble.forEach((_, k) => {
      const y = G.v('right', k);
      course(g, G.L(y) + G.rail * 0.6, G.treble(y), y, ringing(get('left', k)), now, '#DEE3E7');
      course(g, G.treble(y), G.R(y) - G.rail * 0.6, y, ringing(get('right', k)), now, '#DEE3E7');
    });
    // each course's note, by the side of the bridge it is struck on
    const size = Math.max(9, Math.min(14, G.row * 0.42));
    for (const p of spots) {
      const y = G.v(p.side, p.k);
      const b = p.side === 'bass' ? G.bass(y) : G.treble(y);
      const x = b + (p.side === 'right' ? 1 : -1) * (G.row * 0.22 + size * 0.95);
      const e = ringing(p);
      g.fillStyle = e > 0.12 ? `rgba(240,196,110,${Math.min(1, 0.55 + e)})` : 'rgba(43,24,12,.78)';
      g.beginPath();
      g.arc(x, y, size * 0.8, 0, TAU);
      g.fill();
      label(g, s, NAMES[p.midi % 12], x, y + 0.5, { size: size * 0.86, color: e > 0.12 ? '#2A1608' : '#F6E9CF' });
    }
    if (fine()) {
      KEY_NOTES.forEach((m, i) => {
        const p = placeFor(m);
        const at = G.strike(p);
        label(g, s, KEYS[i].toUpperCase(), at.u, at.v - Math.min(9, G.row * 0.3), { size: 11, color: 'rgba(60,32,12,.75)' });
      });
    }
    for (const side of [-1, 1]) if (hammers[side]) hammer(g, hammers[side], side, now);
  }

  /* A course: a pair of strings tuned alike. */
  function course(g, x0, x1, y, e, now, color) {
    for (const d of [-1, 1]) {
      string(g, x0, y + d * G.pair, x1, y + d * G.pair, { width: 1, color, amp: e > 0.02 ? e * Math.min(5, G.row * 0.16) : 0, glow: e, t: now + d * 30 });
    }
  }

  /* A long bridge, its strings held up on little caps: white ones mark where a scale starts. */
  function bridge(g, at, which) {
    const w = Math.max(5, G.row * 0.2);
    const y0 = G.top + G.rim * 1.2;
    const y1 = G.bottom - G.rim * 1.2;
    const path = (dx) => {
      g.beginPath();
      g.moveTo(at(y0) - w / 2 + dx, y0);
      g.lineTo(at(y0) + w / 2 + dx, y0);
      g.lineTo(at(y1) + w / 2 + dx, y1);
      g.lineTo(at(y1) - w / 2 + dx, y1);
      g.closePath();
    };
    path(4);
    g.fillStyle = 'rgba(0,0,0,.28)';
    g.fill();
    path(0);
    g.fillStyle = '#5A2E16';
    g.fill();
    const list = which === 'treble' ? o.treble : o.bass;
    list.forEach((m, k) => {
      const y = G.v(which === 'treble' ? 'right' : 'bass', k);
      g.fillStyle = o.marked.includes(m) ? '#FBF6EA' : '#1C130D';
      g.beginPath();
      g.roundRect(at(y) - w * 0.62, y - G.row * 0.16, w * 1.24, G.row * 0.32, 2);
      g.fill();
    });
  }

  /* A hammer: a thin springy handle with a small spoon-shaped head, bouncing off the string. */
  function hammer(g, h, side, now) {
    const age = now - h.at;
    if (age > 420) return;
    const up = Math.min(1, age / LAND);
    const len = Math.min(230, G.h * 0.5);
    const a = side * (0.5 + 0.12 * up);
    g.save();
    g.globalAlpha = age < 260 ? 1 : 1 - (age - 260) / 160;
    // its shadow stays on the strings as it lifts
    for (const pass of ['shadow', 'wood']) {
      g.save();
      const lift = up * 14;
      g.translate(h.u + (pass === 'shadow' ? lift * 0.6 : 0), h.v + (pass === 'shadow' ? 5 : -lift));
      g.rotate(-a);
      const z = 7;
      g.beginPath();
      g.ellipse(0, -1, z * 0.75, z * 1.5, 0, 0, TAU);
      g.roundRect(-z * 0.27, z * 0.6, z * 0.54, len, z * 0.2);
      if (pass === 'shadow') g.fillStyle = 'rgba(0,0,0,.28)';
      else {
        const gr = g.createLinearGradient(-z, 0, z, 0);
        gr.addColorStop(0, '#F6D9A6');
        gr.addColorStop(0.5, '#D9A766');
        gr.addColorStop(1, '#8A5528');
        g.fillStyle = gr;
      }
      g.fill();
      g.restore();
    }
    g.restore();
  }

  function shape(g, grow = 0) {
    const { top, bottom, L, R } = G;
    g.beginPath();
    g.moveTo(L(top) - grow, top - grow);
    g.lineTo(R(top) + grow, top - grow);
    g.lineTo(R(bottom) + grow, bottom + grow);
    g.lineTo(L(bottom) - grow, bottom + grow);
    g.closePath();
  }

  function still(g, s) {
    const { top, bottom, h, rim, L, R, rail } = G;
    g.fillStyle = '#1B1410';
    g.fillRect(0, 0, s.W, s.H);
    spot(g, s.W, s.H, s.W / 2, s.H / 2, Math.max(s.W, s.H) * 0.7, { light: 0.2, dark: 0.45 });
    g.save();
    g.shadowColor = 'rgba(0,0,0,.6)';
    g.shadowBlur = 20 * s.dpr;
    g.shadowOffsetY = 10 * s.dpr;
    shape(g);
    g.fillStyle = '#4A2412';
    g.fill();
    g.restore();
    g.save();
    shape(g);
    g.clip();
    // the frame, then the soundboard inside it
    g.fillStyle = wood(g, 'cherry', { scale: 1.1, seed: 3 });
    g.fillRect(0, 0, s.W, s.H);
    g.beginPath();
    g.moveTo(L(top) + rail, top + rim);
    g.lineTo(R(top) - rail, top + rim);
    g.lineTo(R(bottom) - rail, bottom - rim);
    g.lineTo(L(bottom) + rail, bottom - rim);
    g.closePath();
    g.save();
    g.clip();
    g.fillStyle = wood(g, 'spruce', { scale: 1.3, seed: 5 });
    g.fillRect(0, 0, s.W, s.H);
    const sh = g.createLinearGradient(0, top + rim, 0, bottom);
    sh.addColorStop(0, 'rgba(50,24,4,.4)');
    sh.addColorStop(0.08, 'rgba(50,24,4,.06)');
    sh.addColorStop(1, 'rgba(50,24,4,.12)');
    g.fillStyle = sh;
    g.fillRect(0, 0, s.W, s.H);
    // two sound holes, each with a wooden rose
    const r = Math.min(h * 0.085, G.w * 0.05);
    for (const [f, t] of [[0.2, 0.32], [0.64, 0.32]]) {
      const y = top + h * t;
      const x = L(y) + (R(y) - L(y)) * f;
      g.fillStyle = '#23130A';
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
      g.strokeStyle = '#B9803F';
      g.lineWidth = r * 0.12;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        g.beginPath();
        g.arc(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, r * 0.5, 0, TAU);
        g.stroke();
      }
      g.strokeStyle = '#6B3618';
      g.lineWidth = r * 0.18;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.stroke();
    }
    g.restore();
    g.strokeStyle = 'rgba(30,12,2,.6)';
    g.lineWidth = 1.5;
    g.stroke();
    shape(g, -1);
    g.strokeStyle = 'rgba(255,224,176,.35)';
    g.lineWidth = 2;
    g.stroke();
    g.restore();
    // the rods the strings start to ring at, and the pins at both ends
    for (const [edge, side] of [[L, 1], [R, -1]]) {
      const x = (v) => edge(v) + side * rail;
      g.strokeStyle = metal(g, 'steel', x(top) - 2, 0, x(top) + 3, 0);
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x(top + rim), top + rim);
      g.lineTo(x(bottom - rim), bottom - rim);
      g.stroke();
    }
    const pr = Math.max(1.4, Math.min(3, G.row * 0.09));
    const rows = [...o.treble.map((_, k) => G.v('right', k)), ...o.bass.map((_, k) => G.v('bass', k))];
    for (const y of rows) {
      for (const d of [-1, 1]) {
        const v = y + d * Math.max(G.pair, pr * 1.2);
        pin(g, L(y) + rail * (d < 0 ? 0.32 : 0.6), v, pr * 0.8, 'steel');
        pin(g, R(y) - rail * (d < 0 ? 0.32 : 0.6), v, pr, 'steel');
      }
    }
  }

  // Where a note is easiest to reach: the box a scale makes, low notes on the bass bridge.
  function placeFor(m) {
    const order = m >= 69 ? ['left', 'right', 'bass'] : m >= 61 ? ['right', 'bass', 'left'] : ['bass', 'right', 'left'];
    for (const side of order) {
      const p = spots.find((q) => q.side === side && q.midi === m);
      if (p) return p;
    }
    return null;
  }
  // Listen: the hammers take turns.
  kit.performer({
    can: (e) => e.midi != null && !!placeFor(e.midi),
    down(e) { geom(s); strike(placeFor(e.midi), 0.4 + (e.vel ?? 0.7) * 0.45); return null; },
    up() {},
    finish() {},
  });

  function keydown(e) {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = KEYS.indexOf(e.key.toLowerCase());
    if (k < 0) return;
    geom(s);
    strike(placeFor(KEY_NOTES[k]));
  }
  addEventListener('keydown', keydown);

  // For tests: where to strike course k on a side of a bridge ('left', 'right' or 'bass').
  s.canvas.museumAt = (side, k) => { geom(s); return G.strike(get(side, k)); };

  return () => {
    removeEventListener('keydown', keydown);
    for (const p of touching) { p.data.on = null; clearTimeout(p.data.roll); }
    s.destroy();
  };
}
