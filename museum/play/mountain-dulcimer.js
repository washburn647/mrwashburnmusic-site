/* Mountain dulcimer: a long, narrow body that lies on the player's lap, its fretboard running
   down the middle. Three courses of strings, tuned D A D: the bass farthest from the player,
   then the middle, then the melody, a pair of thin strings tuned alike. The frets are not a
   half step apart like a guitar's: they give the notes of a scale (with one extra, the 6½, for
   C♯), so a tune falls on them with no wrong notes in between.
   Press the melody strings behind a fret and the note plays, with the other strings humming
   under it (the drones, which a switch turns off). Slide along the strings, and the note slides.
   Pluck or strum at the end by the bridge. On a computer, A to ; play the frets and Space strums.

   It is seen from above as its player sees it: the pegs to the left and the melody strings
   nearest, at the bottom. (So its lowest string is at the top, not the bottom as on a guitar,
   which is held the other way.) On a tall screen it stands up, pegs at the top. It is drawn
   wider for its length than it is, to leave room for fingers. */

import { surface, label, fine, lowSide } from '../surface.js';
import { pitched } from '../audio.js';
import { wood, metal, string, pin, layer, put, rand, TAU } from '../paint.js';
import { spot } from '../drums.js';

const STEPS = [0, 2, 4, 5, 7, 9, 10, 11, 12, 14, 16, 17, 19, 21, 22, 23, 24];   // half steps up at each fret
const NAMES = ['', '1', '2', '3', '4', '5', '6', '6½', '7', '8', '9', '10', '11', '12', '13', '13½', '14'];
const DOTS = [3, 5, 8, 11];                         // the frets marked with a pearl dot, by place in STEPS
const KEYS = 'asdfghjkl;';
const KEY_FRETS = [0, 1, 2, 3, 4, 5, 7, 8, 9, 10];  // A to ; : the scale of D
const LAST = STEPS.length - 1;

/* Half the body's width along its length (0 at the pegs' end, 1 at the tail): two gentle swells
   with a waist between them. */
const OUTLINE = [[0, 0.3], [0.05, 0.42], [0.2, 0.8], [0.32, 0.78], [0.47, 0.6], [0.6, 0.76], [0.74, 1], [0.88, 0.84], [0.97, 0.44], [1, 0.3]];
function half(t) {
  let k = 0;
  while (k < OUTLINE.length - 2 && t > OUTLINE[k + 1][0]) k++;
  const [a, b] = [OUTLINE[k], OUTLINE[k + 1]];
  const slope = (i) => {
    const [p, q] = [OUTLINE[Math.max(0, i - 1)], OUTLINE[Math.min(OUTLINE.length - 1, i + 1)]];
    return (q[1] - p[1]) / (q[0] - p[0]);
  };
  const h = b[0] - a[0];
  const x = (t - a[0]) / h;
  const x2 = x * x;
  const x3 = x2 * x;
  return (2 * x3 - 3 * x2 + 1) * a[1] + (x3 - 2 * x2 + x) * h * slope(k) + (3 * x2 - 2 * x3) * b[1] + (x3 - x2) * h * slope(k + 1);
}

export async function mount(stage, ex, kit) {
  const o = ex.opts;
  const open = o.strings;                    // bass, middle, melody
  const N = open.length;
  const MELODY = N - 1;
  const inst = await pitched(o.sound, open[0], open[MELODY] + STEPS[LAST]);
  const ring = open.map(() => ({ voice: null, at: 0, fret: 0 }));
  const press = new Map();                   // a finger or key -> { i, f }: where it holds a string down
  let drones = true;

  const box = document.createElement('div');
  box.className = 'zone mountain-dulcimer';
  stage.append(box);

  let G = null;
  function geom(s) {
    const key = `${s.W}x${s.H}${s.tall}`;
    if (G?.key === key) return G;
    const nut = Math.max(46, s.W * 0.085);
    const bridge = s.W - Math.max(40, s.W * 0.075);
    const L = bridge - nut;
    const mid = s.H / 2;
    const board = Math.max(84, Math.min(170, s.H * 0.34));     // the fretboard's width
    const body = Math.min(s.H / 2 - 12, board * 1.55);
    const fretU = STEPS.map((n) => nut + L * (1 - Math.pow(2, -n / 12)));
    // the bass on the far side, the melody on the near one
    const near = lowSide(s);
    G = {
      key, nut, bridge, L, mid, board, body, fretU, near,
      x0: nut - 14, x1: bridge + Math.min(30, (s.W - bridge) * 0.7),
      v: (i) => mid + near * (i - 1) * board * 0.31,
      strum: fretU[LAST] + (bridge - fretU[LAST]) * 0.55,
    };
    return G;
  }
  // where a finger goes to press fret f: just behind it
  const spot0 = (f) => (f === 0 ? G.nut - 10 : G.fretU[f] - Math.min(16, (G.fretU[f] - G.fretU[f - 1]) * 0.42));
  const noteOf = (i, f) => open[i] + STEPS[f];

  const fretOf = (i) => {
    let f = 0;
    for (const p of press.values()) if (p.i === i) f = Math.max(f, p.f);
    return f;
  };

  function sound(i, vol) {
    const r = ring[i];
    r.voice?.stop(0.05);
    r.fret = fretOf(i);
    r.voice = inst.play(noteOf(i, r.fret), { vol });
    r.at = performance.now();
    s.animate(2200);
  }
  /* Pluck one string: its note is the one shown. */
  function pluck(i, vol = 0.72) {
    sound(i, vol);
    kit.note(noteOf(i, ring[i].fret), 'fresh');
  }
  /* A note of the tune, with the other strings humming under it. */
  function play(i, vol = 0.72) {
    if (drones && i === MELODY) for (let d = 0; d < MELODY; d++) sound(d, vol * 0.5);
    pluck(i, vol);
  }
  function strum(vol = 0.62) {
    for (let i = 0; i < N; i++) sound(i, vol);
    kit.note(noteOf(MELODY, ring[MELODY].fret), 'fresh');
  }

  const stringAt = (v) => {
    const i = Math.round(((v - G.mid) * G.near) / (G.board * 0.31)) + 1;
    return i >= 0 && i < N ? i : null;
  };
  /* Which fret a finger at u presses: 0 off the end of the neck, null past the last fret, where
     the strings are plucked. */
  const fretAt = (u) => {
    if (u < G.nut) return 0;
    const f = G.fretU.findIndex((x) => x > u);
    return f < 0 ? null : f;
  };

  const s = surface(box, {
    label: ex.name,
    draw,
    down(p) {
      geom(s);
      const i = stringAt(p.v);
      if (i == null) return;
      const f = fretAt(p.u);
      p.data.i = i;
      if (f == null) { p.data.plucking = true; pluck(i); return; }
      press.set(p.id, { i, f });
      play(i);
    },
    move(p) {
      if (p.data.i == null) return;
      if (p.data.plucking) {
        // across the strings: a strum, each string as it is crossed
        const i = stringAt(p.v);
        if (i != null && i !== p.data.i) { p.data.i = i; pluck(i, 0.62); }
        return;
      }
      const at = press.get(p.id);
      const f = fretAt(p.u) ?? LAST;
      if (!at || f === at.f) return;
      at.f = f;
      slide(at.i);
    },
    up(p) { lift(p.id); },
  });
  s.onresize = () => { G = null; };

  /* A finger moved along a ringing string: the note slides with it. One that has died away is
     plucked again. */
  function slide(i) {
    const r = ring[i];
    const f = fretOf(i);
    if (!r.voice || performance.now() - r.at > 1400) { play(i); return; }
    r.fret = f;
    r.voice.bend(noteOf(i, f), 0.02);
    kit.note(noteOf(i, f), 'fresh');
    s.redraw();
  }
  /* A finger lifted: the string stops. An open one rings on. */
  function lift(id) {
    const at = press.get(id);
    press.delete(id);
    if (!at) return;
    const r = ring[at.i];
    if (r.fret > 0 && r.fret === at.f && fretOf(at.i) !== at.f && r.voice) { r.voice.stop(0.25); r.voice = null; }
    s.redraw();
  }

  /* ---------- drawing ---------- */

  function draw(g, s) {
    geom(s);
    const now = performance.now();
    put(g, s, layer(s, 'dulcimer', G.key, (c) => still(c, s)));
    // the fingers' places, lit
    for (const { i, f } of press.values()) {
      if (!f) continue;
      const r = Math.min(13, G.board * 0.11);
      g.fillStyle = 'rgba(240,190,96,.85)';
      g.beginPath();
      g.arc(spot0(f), G.v(i), r, 0, TAU);
      g.fill();
    }
    for (let i = 0; i < N; i++) {
      const r = ring[i];
      const age = (now - r.at) / 1000;
      const e = r.voice && r.at ? Math.exp(-age * 1.8) : 0;
      const from = (G.fretU[r.fret] - G.nut) / (G.bridge - G.nut);
      const pair = i === MELODY ? [-1, 1] : [0];
      for (const d of pair) {
        const v = G.v(i) + d * Math.max(2, G.board * 0.022);
        string(g, G.nut, v, G.bridge, v, {
          width: i === 0 ? 2.6 : i === 1 ? 1.7 : 1.2,
          color: i === 0 ? '#C9A36A' : '#DDE2E6', wound: i === 0,
          amp: e * (i === MELODY ? 3 : 4.5), glow: e, t: now, freq: 1 + i * 0.3, from,
        });
      }
    }
    // the frets' numbers, as in dulcimer tab, along the near edge of the fretboard
    const size = Math.max(9, Math.min(13, G.board * 0.1));
    const edge = G.mid + G.near * (G.board / 2 + size * 0.95);
    for (let f = 1; f <= LAST; f++) {
      if (f === 15 || (f === LAST && G.L < 700)) continue;       // too close together to read
      label(g, s, NAMES[f], (G.fretU[f] + G.fretU[f - 1]) / 2, edge, { size, color: 'rgba(255,238,205,.85)' });
    }
    if (fine()) {
      const far = G.mid - G.near * (G.board / 2 + size * 0.95);
      KEY_FRETS.forEach((f, k) => {
        label(g, s, KEYS[k].toUpperCase(), f ? (G.fretU[f] + G.fretU[f - 1]) / 2 : G.nut - 12, far, { size, color: 'rgba(255,238,205,.5)' });
      });
    }
  }

  function outline(g, grow = 0) {
    const { x0, x1, mid, body } = G;
    const n = 80;
    g.beginPath();
    for (let k = 0; k <= n; k++) g.lineTo(x0 + ((x1 - x0) * k) / n, mid - half(k / n) * body - grow);
    for (let k = n; k >= 0; k--) g.lineTo(x0 + ((x1 - x0) * k) / n, mid + half(k / n) * body + grow);
    g.closePath();
  }

  function heart(g, x, y, z) {
    // upright for the player, whichever way the screen is
    g.save();
    g.translate(x, y);
    if (s.tall) g.transform(0, 1, 1, 0, 0, 0);
    g.beginPath();
    g.moveTo(0, z);
    g.bezierCurveTo(-z * 1.5, -z * 0.1, -z * 0.75, -z * 1.15, 0, -z * 0.4);
    g.bezierCurveTo(z * 0.75, -z * 1.15, z * 1.5, -z * 0.1, 0, z);
    g.closePath();
    g.fillStyle = '#1A0D05';
    g.fill();
    g.lineWidth = Math.max(1, z * 0.12);
    g.strokeStyle = 'rgba(255,214,150,.5)';
    g.stroke();
    g.restore();
  }

  function still(g, s) {
    const { nut, bridge, mid, board, body, fretU, x0, x1, near } = G;
    // a table, in a pool of light
    g.fillStyle = wood(g, 'oak', { scale: 1.6, seed: 8 });
    g.fillRect(0, 0, s.W, s.H);
    g.fillStyle = 'rgba(18,10,4,.62)';
    g.fillRect(0, 0, s.W, s.H);
    spot(g, s.W, s.H, s.W / 2, mid, Math.max(s.W, s.H) * 0.7, { light: 0.14, dark: 0.5 });

    // the head beyond the nut, with its pegs
    const hw = board * 0.36;
    const peg = Math.min(10, board * 0.07);
    for (const [k, side] of [[0.25, -1], [0.62, -1], [0.25, 1], [0.62, 1]]) {
      const x = x0 * (1 - k);
      g.fillStyle = '#1D130C';
      g.beginPath();
      g.roundRect(x - peg * 0.35, side > 0 ? mid + hw * 0.6 : mid - hw * 0.6 - hw * 0.75, peg * 0.7, hw * 0.75, 2);
      g.fill();
      g.beginPath();
      g.ellipse(x, mid + side * hw * 1.45, peg * 0.75, peg * 1.25, 0, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(255,230,190,.25)';
      g.beginPath();
      g.ellipse(x - peg * 0.2, mid + side * hw * 1.45 - peg * 0.3, peg * 0.2, peg * 0.6, 0, 0, TAU);
      g.fill();
    }
    g.fillStyle = wood(g, 'walnut', { scale: 0.7, seed: 4 });
    g.beginPath();
    g.roundRect(-20, mid - hw * 0.75, x0 + 24, hw * 1.5, 6);
    g.fill();
    g.fillStyle = '#1A0F08';
    g.beginPath();
    g.roundRect(-20, mid - hw * 0.4, x0 + 8, hw * 0.8, 4);
    g.fill();
    for (let i = 0; i < N; i++) string(g, x0 * (0.35 + i * 0.2), mid + near * (i - 1) * hw * 0.25, nut, G.v(i), { width: 1.2 });

    // the body
    g.save();
    g.shadowColor = 'rgba(0,0,0,.6)';
    g.shadowBlur = 18 * s.dpr;
    g.shadowOffsetX = 4 * s.dpr;
    g.shadowOffsetY = 8 * s.dpr;
    outline(g);
    g.fillStyle = '#4A2412';
    g.fill();
    g.restore();
    g.save();
    outline(g);
    g.clip();
    g.fillStyle = wood(g, 'cherry', { x: x0, y: mid, scale: 1.3, seed: 6 });
    g.fillRect(0, 0, s.W, s.H);
    const across = g.createLinearGradient(0, mid - body, 0, mid + body);
    across.addColorStop(0, 'rgba(255,226,180,.2)');
    across.addColorStop(0.5, 'rgba(255,226,180,.04)');
    across.addColorStop(1, 'rgba(0,0,0,.28)');
    g.fillStyle = across;
    g.fillRect(0, 0, s.W, s.H);
    outline(g);
    g.lineWidth = 9;
    g.strokeStyle = '#3A1C0C';
    g.stroke();
    g.lineWidth = 5;
    g.strokeStyle = '#E2BE84';
    g.stroke();
    g.restore();
    // its heart-shaped sound holes
    for (const t of [0.24, 0.76]) {
      const room = half(t) * body - board / 2;
      const z = Math.min(20, room * 0.26);
      for (const side of [-1, 1]) heart(g, x0 + (x1 - x0) * t, mid + side * (board / 2 + room * 0.56), z);
    }

    // the fretboard: a raised strip, its shadow on the top
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fillRect(x0, mid - board / 2 + 5, x1 - x0, board);
    g.fillStyle = wood(g, 'walnut', { x: x0, y: mid, scale: 0.9, seed: 2 });
    g.fillRect(x0, mid - board / 2, x1 - x0, board);
    g.fillStyle = 'rgba(255,232,196,.28)';
    g.fillRect(x0, mid - board / 2, x1 - x0, 1.5);
    g.fillStyle = 'rgba(0,0,0,.4)';
    g.fillRect(x0, mid + board / 2 - 2, x1 - x0, 2);
    // the hollow at the end, scooped out so the pick can swing
    const h0 = fretU[LAST] + (bridge - fretU[LAST]) * 0.18;
    const h1 = bridge - (bridge - fretU[LAST]) * 0.16;
    const sc = g.createLinearGradient(h0, 0, h1, 0);
    sc.addColorStop(0, 'rgba(0,0,0,.55)');
    sc.addColorStop(0.35, 'rgba(0,0,0,.22)');
    sc.addColorStop(0.8, 'rgba(255,226,180,.12)');
    sc.addColorStop(1, 'rgba(255,226,180,.3)');
    g.fillStyle = sc;
    g.fillRect(h0, mid - board / 2, h1 - h0, board);
    // frets
    for (let f = 1; f <= LAST; f++) {
      g.fillStyle = 'rgba(0,0,0,.4)';
      g.fillRect(fretU[f] - 0.5, mid - board / 2, 3.5, board);
      g.fillStyle = metal(g, 'nickel', fretU[f] - 1.5, 0, fretU[f] + 1.5, 0);
      g.fillRect(fretU[f] - 1.5, mid - board / 2, 3, board);
    }
    for (const f of DOTS) {
      g.fillStyle = '#EDE6D4';
      g.beginPath();
      g.arc((fretU[f] + fretU[f - 1]) / 2, mid - near * board * 0.155, Math.min(5, board * 0.035), 0, TAU);
      g.fill();
    }
    // the nut and the bridge, and the pins the strings end on
    for (const x of [nut, bridge]) {
      g.fillStyle = 'rgba(0,0,0,.35)';
      g.fillRect(x - 2, mid - board * 0.46 + 3, 7, board * 0.92);
      g.fillStyle = '#F2EAD6';
      g.fillRect(x - 3, mid - board * 0.46, 6, board * 0.92);
    }
    for (let i = 0; i < N; i++) {
      for (const d of i === MELODY ? [-1, 1] : [0]) {
        const v = G.v(i) + d * Math.max(2, board * 0.022);
        string(g, bridge, v, x1 - 6, v, { width: 1.2 });
        pin(g, x1 - 5, v, 2.2, 'steel');
      }
    }
    // years of strumming, worn into the hollow
    const r = rand(12);
    g.strokeStyle = 'rgba(255,230,190,.12)';
    g.lineWidth = 0.6;
    for (let k = 0; k < 30; k++) {
      const x = h0 + r() * (h1 - h0);
      const y = mid + (r() - 0.5) * board * 0.9;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 5, y + (r() - 0.5) * 18);
      g.stroke();
    }
  }

  kit.toggle({
    label: 'Drones',
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7c3-3.5 6-3.5 9 0s6 3.5 9 0M3 13h18M3 19h18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    on: drones,
    key: 'drones',
    onChange: (on) => { drones = on; },
  });

  // Listen: tunes go on the melody strings; lower notes on the middle and the bass.
  const placeFor = (m) => {
    for (let i = MELODY; i >= 0; i--) {
      const f = STEPS.indexOf(m - open[i]);
      if (f >= 0) return { i, f };
    }
    return null;
  };
  let auto = 0;
  kit.performer({
    can: (e) => e.midi != null && !!placeFor(e.midi),
    down(e) {
      const p = placeFor(e.midi);
      for (const [id, q] of press) if (String(id).startsWith('auto') && q.i === p.i) press.delete(id);
      const id = `auto${++auto}`;
      press.set(id, p);
      play(p.i, 0.4 + (e.vel ?? 0.7) * 0.45);
      return id;
    },
    up(id) { if (id) lift(id); },
    finish() { for (const id of [...press.keys()]) if (String(id).startsWith('auto')) lift(id); },
  });

  function keydown(e) {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === ' ') { e.preventDefault(); strum(); return; }
    const k = KEYS.indexOf(e.key.toLowerCase());
    if (k < 0) return;
    // one finger: the newest fret takes over from the last
    for (const id of [...press.keys()]) if (String(id).startsWith('key')) press.delete(id);
    press.set(`key${KEYS[k]}`, { i: MELODY, f: KEY_FRETS[k] });
    play(MELODY);
  }
  function keyup(e) { lift(`key${e.key.toLowerCase()}`); }
  addEventListener('keydown', keydown);
  addEventListener('keyup', keyup);

  // For tests: where string i is pressed at a fret (its place in STEPS), or plucked.
  s.canvas.museumAt = (what, i, f = 0) => {
    geom(s);
    const u = what === 'fret' ? spot0(f) : G.strum;
    return s.tall ? { u: G.v(i), v: u } : { u, v: G.v(i) };
  };

  return () => {
    removeEventListener('keydown', keydown);
    removeEventListener('keyup', keyup);
    for (const r of ring) r.voice?.stop(0.2);
    s.destroy();
  };
}
