/* Harmonica: a ten-hole diatonic in C, seen from the side you play. Each hole has two brass
   reeds, one that sounds when you blow and one when you draw (breathe in), so it plays two
   notes. Touch the top half of a hole to blow it and the bottom half to draw; slide along to
   move. A player can only do one at a time: drawing stops every hole that was being blown, and
   the other way round. With Chords on, a breath fills three holes at once, as a beginner's
   does. On a computer, 1 to 0 blow holes 1 to 10, and the letters under them, Q to P, draw. */

import { surface, label, fine } from '../surface.js';
import { pitched } from '../audio.js';
import { wood, metal, metalColor, brushed, layer, put, pool, TAU } from '../paint.js';
import { spot } from '../drums.js';

const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'];
const BLOW_KEYS = '1234567890';
const DRAW_KEYS = 'qwertyuiop';

export async function mount(stage, ex, kit) {
  const o = ex.opts;
  const notes = { blow: o.blow, draw: o.draw };
  const N = o.blow.length;
  const inst = await pitched(o.sound, o.blow[0], o.blow[N - 1]);
  let chords = false;
  const breaths = new Map();       // a finger or key -> { way, i }: the hole it is on
  const voices = new Map();        // 'blow3' -> its voice, for each reed sounding
  let since = 0;

  const box = document.createElement('div');
  box.className = 'zone harmonica';
  stage.append(box);

  let G = null;
  function geom(s) {
    const key = `${s.W}x${s.H}`;
    if (G?.key === key) return G;
    const w = Math.min(s.W - 16, 1000);
    const x0 = (s.W - w) / 2;
    const end = w * 0.045;                                   // the comb past the last hole, each side
    const pitch = (w - end * 2) / N;
    const comb = Math.min(Math.max(130, pitch * 1.75), s.H * 0.34);
    const plate = Math.min(Math.max(64, pitch * 1.15), s.H * 0.18);
    const mid = s.H / 2;
    G = {
      key, w, x0, end, pitch, comb, plate, mid,
      x: (i) => x0 + end + (i + 0.5) * pitch,
      top: mid - comb / 2, bottom: mid + comb / 2,
      hole: Math.min(pitch * 0.68, 60),
    };
    return G;
  }
  const holeAt = (u) => Math.max(0, Math.min(N - 1, Math.floor((u - G.x0 - G.end) / G.pitch)));
  const inside = (u, v) => u > G.x0 && u < G.x0 + G.w && v > G.top - G.plate && v < G.bottom + G.plate;

  /* The holes a breath fills: one, or with chords on, the ones either side too. */
  const filled = ({ i }) => (chords ? [i - 1, i, i + 1].map((k) => k + (i === 0 ? 1 : i === N - 1 ? -1 : 0)) : [i]);

  /* Sound the reeds the breaths call for, and stop the rest. */
  function update(newest = null) {
    const want = new Map();
    for (const b of breaths.values()) for (const i of filled(b)) want.set(`${b.way}${i}`, notes[b.way][i]);
    for (const [k, v] of voices) if (!want.has(k)) { v.stop(); voices.delete(k); }
    for (const [k, m] of want) {
      if (voices.has(k)) continue;
      const v = inst.sustain({ attack: 0.035, release: 0.07, vibrato: o.vibrato });
      v.start(m, chords ? 0.42 : 0.62);
      voices.set(k, v);
    }
    if (newest) kit.note(notes[newest.way][newest.i], 'fresh');
    else if (!breaths.size) kit.note(null);
    if (breaths.size) s.animate(200);
    s.redraw();
  }
  function breathe(id, way, i) {
    for (const [k, b] of breaths) if (b.way !== way) breaths.delete(k);     // in or out, never both
    const b = { way, i };
    if (!breaths.size) since = performance.now();
    breaths.set(id, b);
    update(b);
  }
  function stop(id) { if (breaths.delete(id)) update(); }

  const s = surface(box, {
    turn: false,
    label: ex.name,
    draw,
    down(p) {
      geom(s);
      if (!inside(p.u, p.v)) return;
      p.data.on = true;
      breathe(p.id, p.v < G.mid ? 'blow' : 'draw', holeAt(p.u));
    },
    move(p) {
      if (!p.data.on) return;
      const way = p.v < G.mid ? 'blow' : 'draw';
      const i = holeAt(p.u);
      const b = breaths.get(p.id);
      if (!b || b.way !== way || b.i !== i) breathe(p.id, way, i);
    },
    up(p) { stop(p.id); },
  });
  s.onresize = () => { G = null; };

  /* ---------- drawing ---------- */

  function draw(g, s) {
    geom(s);
    const now = performance.now();
    put(g, s, layer(s, 'harmonica', G.key, (c) => still(c, s)));
    const { pitch, comb, plate, mid, hole } = G;
    for (let i = 0; i < N; i++) {
      for (const way of ['blow', 'draw']) {
        const on = voices.has(`${way}${i}`);
        const up = way === 'blow' ? -1 : 1;
        const x = G.x(i);
        const ry = mid + up * comb * 0.21;
        reed(g, x, ry, hole, up, on, now);
        if (on) {
          pool(g, x, ry, pitch * 0.9, '#FFD98A', 0.5);
          air(g, x, way, now);
        }
        const y = mid + up * (comb / 2 + plate * 0.5);
        const size = Math.max(12, Math.min(22, pitch * 0.4));
        label(g, s, NAMES[notes[way][i] % 12], x, y, { size, color: on ? '#8A4A08' : 'rgba(34,40,46,.85)', weight: 600 });
        if (fine()) label(g, s, (way === 'blow' ? BLOW_KEYS : DRAW_KEYS)[i].toUpperCase(), x, y + up * plate * 0.92, { size: 12, color: 'rgba(246,241,228,.55)' });
      }
    }
    const size = Math.max(13, Math.min(18, pitch * 0.34));
    const gap = plate + size * 1.1 + (fine() ? plate * 0.42 + 14 : 4);
    label(g, s, 'Blow', s.W / 2, G.top - gap, { size, color: 'rgba(246,241,228,.9)' });
    label(g, s, 'Draw', s.W / 2, G.bottom + gap, { size, color: 'rgba(246,241,228,.9)' });
  }

  /* A reed: a thin strip of brass fixed at one end over its slot, a blur while it sounds. */
  function reed(g, x, y, hole, up, on, now) {
    const w = hole * 0.3;
    const h = G.comb * 0.3;
    const swing = on ? Math.sin(now * 0.09 + x) * w * 0.34 : 0;
    const strip = (dx, alpha) => {
      g.globalAlpha = alpha;
      g.fillStyle = metal(g, 'brass', x - w / 2 + dx, 0, x + w / 2 + dx, 0);
      g.beginPath();
      g.moveTo(x - w / 2, y + up * h * 0.5);
      g.lineTo(x + w / 2, y + up * h * 0.5);
      g.lineTo(x + w / 2 + dx, y - up * h * 0.5);
      g.lineTo(x - w / 2 + dx, y - up * h * 0.5);
      g.closePath();
      g.fill();
    };
    if (on) { strip(-w * 0.34, 0.35); strip(w * 0.34, 0.35); }
    strip(swing, on ? 0.95 : 0.7);
    g.globalAlpha = 1;
    const r = Math.max(1.2, w * 0.17);
    g.fillStyle = '#6A460E';
    g.beginPath();
    g.arc(x, y + up * h * 0.36, r, 0, TAU);
    g.fill();
  }

  /* The breath: streaks going into the hole when it is blown, and coming out when drawn. */
  function air(g, x, way, now) {
    const reach = G.comb / 2;
    const up = way === 'blow' ? -1 : 1;
    g.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      let f = ((now - since) / 620 + k / 3) % 1;
      if (way === 'draw') f = 1 - f;
      const d = reach + (1 - f) * G.plate * 1.5;
      g.strokeStyle = `rgba(150,214,246,${0.75 * Math.sin(f * Math.PI)})`;
      g.lineWidth = Math.max(2, G.pitch * 0.06);
      const dx = (k - 1) * G.pitch * 0.24;
      g.beginPath();
      g.moveTo(x + dx, G.mid + up * d);
      g.lineTo(x + dx * 0.8, G.mid + up * (d - G.plate * 0.32));
      g.stroke();
    }
  }

  function still(g, s) {
    const { w, x0, pitch, comb, plate, top, bottom, hole, mid } = G;
    g.fillStyle = '#1D1815';
    g.fillRect(0, 0, s.W, s.H);
    spot(g, s.W, s.H, s.W / 2, mid, Math.max(s.W, s.H) * 0.7, { light: 0.2, dark: 0.45 });
    // everything's shadow
    g.save();
    g.shadowColor = 'rgba(0,0,0,.65)';
    g.shadowBlur = 24 * s.dpr;
    g.shadowOffsetY = 12 * s.dpr;
    g.fillStyle = '#3A1C0E';
    g.beginPath();
    g.roundRect(x0, top - plate * 0.9, w, comb + plate * 1.8, 16);
    g.fill();
    g.restore();
    // the cover plates, above and below: polished steel, curving away
    for (const up of [-1, 1]) {
      const y0 = up < 0 ? top - plate : bottom;
      g.save();
      g.beginPath();
      g.roundRect(x0 + w * 0.012, y0, w * 0.976, plate, up < 0 ? [plate * 0.36, plate * 0.36, 0, 0] : [0, 0, plate * 0.36, plate * 0.36]);
      g.clip();
      g.fillStyle = metalColor('steel');
      g.fillRect(x0, y0, w, plate);
      g.fillStyle = brushed(g);
      g.fillRect(x0, y0, w, plate);
      const c = g.createLinearGradient(0, up < 0 ? y0 : y0 + plate, 0, up < 0 ? y0 + plate : y0);
      c.addColorStop(0, 'rgba(20,26,32,.55)');
      c.addColorStop(0.2, 'rgba(255,255,255,.15)');
      c.addColorStop(0.42, 'rgba(255,255,255,.6)');
      c.addColorStop(0.75, 'rgba(255,255,255,.12)');
      c.addColorStop(1, 'rgba(20,26,32,.35)');
      g.fillStyle = c;
      g.fillRect(x0, y0, w, plate);
      g.restore();
      // the edge of the brass reed plate under it
      g.fillStyle = metal(g, 'brass', 0, up < 0 ? top - 3 : bottom - 3, 0, up < 0 ? top + 3 : bottom + 3);
      g.fillRect(x0 + 3, up < 0 ? top - 3 : bottom - 3, w - 6, 6);
    }
    // the comb: pear wood, with its ten holes
    g.fillStyle = wood(g, 'cherry', { x: x0, y: top, scale: 0.8, seed: 7 });
    g.fillRect(x0, top + 3, w, comb - 6);
    const sh = g.createLinearGradient(0, top, 0, bottom);
    sh.addColorStop(0, 'rgba(0,0,0,.35)');
    sh.addColorStop(0.14, 'rgba(255,230,190,.16)');
    sh.addColorStop(0.8, 'rgba(0,0,0,0)');
    sh.addColorStop(1, 'rgba(0,0,0,.4)');
    g.fillStyle = sh;
    g.fillRect(x0, top + 3, w, comb - 6);
    for (let i = 0; i < N; i++) {
      const x = G.x(i);
      const h = comb * 0.8;
      g.fillStyle = 'rgba(255,226,180,.35)';
      g.beginPath();
      g.roundRect(x - hole / 2 + 1.5, mid - h / 2 + 2, hole, h, 5);
      g.fill();
      const dark = g.createLinearGradient(0, mid - h / 2, 0, mid + h / 2);
      dark.addColorStop(0, '#0A0604');
      dark.addColorStop(1, '#24140A');
      g.fillStyle = dark;
      g.beginPath();
      g.roundRect(x - hole / 2, mid - h / 2, hole, h, 5);
      g.fill();
      // where blowing gives way to drawing
      g.fillStyle = 'rgba(226,184,120,.35)';
      g.fillRect(x - hole / 2, mid - 0.75, hole, 1.5);
    }
    // the screws that hold it together
    for (const x of [x0 + G.end * 0.5, x0 + w - G.end * 0.5]) {
      for (const y of [top - plate * 0.5, bottom + plate * 0.5]) {
        const r = Math.max(2.5, G.end * 0.17);
        g.fillStyle = metal(g, 'nickel', x - r, y - r, x + r, y + r);
        g.beginPath();
        g.arc(x, y, r, 0, TAU);
        g.fill();
        g.strokeStyle = 'rgba(20,24,28,.7)';
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(x - r * 0.7, y - r * 0.4);
        g.lineTo(x + r * 0.7, y + r * 0.4);
        g.stroke();
      }
    }
  }

  kit.toggle({
    label: 'Chords',
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h4v8H3zM10 8h4v8h-4zM17 8h4v8h-4z" fill="currentColor"/></svg>',
    key: 'chords',
    onChange: (on) => { chords = on; for (const v of voices.values()) v.stop(); voices.clear(); update(); },
  });

  // Listen: blown if the note can be, drawn if not.
  const placeFor = (m) => {
    for (const way of ['blow', 'draw']) { const i = notes[way].lastIndexOf(m); if (i >= 0) return { way, i }; }
    return null;
  };
  let auto = 0;
  kit.performer({
    can: (e) => e.midi != null && !!placeFor(e.midi),
    down(e) {
      const p = placeFor(e.midi);
      const id = `auto${++auto}`;
      breathe(id, p.way, p.i);
      return id;
    },
    up(id) { stop(id); },
    finish() { for (const id of [...breaths.keys()]) if (String(id).startsWith('auto')) breaths.delete(id); update(); },
  });

  function keydown(e) {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    const way = BLOW_KEYS.includes(k) ? 'blow' : DRAW_KEYS.includes(k) ? 'draw' : null;
    if (!way) return;
    breathe(`key${k}`, way, (way === 'blow' ? BLOW_KEYS : DRAW_KEYS).indexOf(k));
  }
  function keyup(e) { stop(`key${e.key.toLowerCase()}`); }
  function away() { breaths.clear(); update(); }
  addEventListener('keydown', keydown);
  addEventListener('keyup', keyup);
  addEventListener('blur', away);

  // For tests: the reeds sounding, as 'blow3' or 'draw0'.
  s.canvas.museumReeds = () => [...voices.keys()].sort();
  // For tests: where to touch hole i (from 0) to 'blow' or 'draw' it.
  s.canvas.museumAt = (way, i) => { geom(s); return { u: G.x(i), v: G.mid + (way === 'blow' ? -1 : 1) * G.comb * 0.25 }; };

  return () => {
    removeEventListener('keydown', keydown);
    removeEventListener('keyup', keyup);
    removeEventListener('blur', away);
    for (const v of voices.values()) v.stop();
    s.destroy();
  };
}
