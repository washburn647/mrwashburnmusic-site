'use strict';
// Balloon Dance: the class are balloons. After the intro, each round starts small; Kyle pumps
// them up with big and little pumps, picked at random, and the balloon on the right grows with
// every one. Once it's full he pops it (they fall down) or lets it go (they fly around to the
// music for a while), and the next balloon starts small. It goes on until End: the outro plays.
const B = window.BALLOON, $ = (s) => document.getElementById(s);
const stage = $('stage'), balloonEl = $('balloon'), word = $('word'), music = $('music');
const skipB = $('skip'), endB = $('end'), playB = $('play'), cover = $('cover');

const FLY = 30;          // seconds of flying around, from when Kyle lets go
const LIE = 4;           // seconds lying on the ground after a pop
const BIG = 0.3, LITTLE = 0.12;   // how much air a pump puts in (full is 1)
const COLORS = ['#ff4d6d', '#ffb703', '#3a86ff', '#8338ec', '#06d6a0', '#fb5607', '#ff70a6'];
const LEVEL = { talk: 0.14, pump: 0.32, rest: 0.5, fly: 0.95 };   // the music under each part

// sizes: 1em = 1% of the stage width
function fit() { stage.style.fontSize = (stage.getBoundingClientRect().width / 100) + 'px'; }
addEventListener('resize', fit); fit();

// ---- the flags along the top
(function bunting() {
  const svg = $('bunting'), cols = ['#ff4d6d', '#ffd23f', '#3a86ff', '#06d6a0', '#8338ec'];
  let s = '<path d="M0 0.6 Q50 3.2 100 0.6" stroke="#fff" stroke-width=".25" fill="none"/>';
  for (let i = 0; i < 20; i++) {
    const x = 1.5 + i * 5, y = 0.6 + 2.6 * (1 - ((x - 50) / 50) ** 2);
    s += `<path d="M${x - 1.6} ${y - 0.2} L${x + 1.6} ${y - 0.2} L${x} ${y + 4.6} Z" fill="${cols[i % cols.length]}"/>`;
  }
  svg.innerHTML = s;
})();

// ---- Kyle: each frame of his clips is Kyle on top and his cut-out underneath; WebGL puts them together
function packer(canvas) {
  let gl = null;
  try { gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false }); } catch { gl = null; }
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 uv;void main(){uv=vec2((p.x+1.)*.5,(1.-p.y)*.5);gl_Position=vec4(p,0.,1.);}'));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, 'precision mediump float;uniform sampler2D t;varying vec2 uv;void main(){vec3 c=texture2D(t,vec2(uv.x,uv.y*.5)).rgb;float a=texture2D(t,vec2(uv.x,.5+uv.y*.5)).g;a=smoothstep(.06,.94,a);gl_FragColor=vec4(c*a,a);}'));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return {
    draw(v) {
      if (!v || v.readyState < 2 || !v.videoWidth) return false;
      const w = v.videoWidth, h = Math.round(v.videoHeight / 2);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v); } catch { return false; }
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return true;
    },
    clear() { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); },
  };
}
const pack = packer($('kcan'));

// ---- clips: one hidden video each; the one playing is drawn on Kyle's canvas
const all = [];
function Clip(spec, warm) {
  const v = document.createElement('video');
  v.src = spec.file; v.playsInline = true; v.muted = false; v.preload = warm ? 'auto' : 'metadata';
  $('vids').append(v);
  const c = {
    v, spec, dur: spec.dur,
    t: () => v.currentTime,
    start() { if (v.currentTime > 0.03) v.currentTime = 0; const p = v.play(); if (p) p.catch(() => {}); },
    stop() { v.pause(); v.currentTime = 0; },
    prep() { v.preload = 'auto'; if (v.paused && v.currentTime > 0.02) v.currentTime = 0; },
  };
  all.push(c);
  return c;
}
const intro = Clip(B.intro, true), outro = Clip(B.outro);
const idle = [Clip(B.idle, true), Clip(B.idle, true)];       // two, so the loop needs no seek
const kinds = {};
for (const k of ['big', 'little', 'pop', 'untie']) kinds[k] = B[k].map((s) => Clip(s));

// a clip of a kind not used lately
const recent = [];
function pick(kind) {
  const list = kinds[kind], fresh = list.filter((c) => !recent.includes(c));
  const c = (fresh.length ? fresh : list)[Math.floor(Math.random() * (fresh.length || list.length))];
  recent.push(c); if (recent.length > 6) recent.shift();
  c.prep();
  return c;
}

// ---- the music (Web Audio, so it can be turned down under Kyle on iPads too)
let ac = null, gain = null;
function musicOn() {
  if (!ac) {
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      gain = ac.createGain(); gain.gain.value = 0;
      ac.createMediaElementSource(music).connect(gain).connect(ac.destination);
    } catch { ac = null; gain = null; }
  }
  if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
  const p = music.play(); if (p) p.catch(() => {});
}
function level(to, secs = 0.8) {
  if (gain) {
    const t = ac.currentTime, g = gain.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(to, t + secs);
  } else music.volume = to;
}
function musicOff() { level(0, 1.2); setTimeout(() => { if (mode === 'start') music.pause(); }, 1300); }

// ---- playing a clip: resolves when it ends (or when until() says so); onT(t) every frame
let run = 0, cur = null, mode = 'start';
const frameFns = new Set();
function play(clip, { onT, until } = {}) {
  const my = run;
  return new Promise((done, fail) => {
    if (cur && cur !== clip) cur.stop();
    cur = clip; clip.start();
    const t0 = performance.now();
    const f = () => {
      if (my !== run) { frameFns.delete(f); fail(new Error('stopped')); return; }
      const t = clip.t();
      onT?.(t);
      // a clip that won't play (no video) still moves on, by the clock
      const late = (performance.now() - t0) / 1000 > clip.dur + 3;
      if (t >= clip.dur - 0.05 || clip.v.ended || late || until?.()) { frameFns.delete(f); done(); }
    };
    frameFns.add(f);
  });
}
let ii = 0;
async function rest(secs, onT) {
  const end = performance.now() + secs * 1000;
  while (performance.now() < end) {
    ii ^= 1;
    await play(idle[ii], { onT, until: () => performance.now() >= end });
  }
}

// ---- the balloon
const bal = { s: 0, show: 0, x: 66, y: 84, rot: 0, sx: 1, sy: 1, wob: 0, color: COLORS[0], grow: null, fly: null, drop: null };
let colorI = 0;
function balloonSVG(c) {
  return `<svg viewBox="0 0 220 300" aria-hidden="true">
  <path d="M110 246 q -8 20 4 38 t -2 40" stroke="#56657a" stroke-width="3" fill="none"/>
  <path d="M110 12 C40 12 14 70 14 120 C14 180 70 225 104 236 L116 236 C150 225 206 180 206 120 C206 70 180 12 110 12 Z" fill="${c}"/>
  <path d="M110 12 C40 12 14 70 14 120 C14 180 70 225 104 236 L116 236 C150 225 206 180 206 120 C206 70 180 12 110 12 Z" fill="#000" opacity=".12" transform="translate(16 10) scale(.86)"/>
  <ellipse cx="72" cy="70" rx="22" ry="38" fill="#fff" opacity=".45" transform="rotate(28 72 70)"/>
  <ellipse cx="92" cy="40" rx="7" ry="9" fill="#fff" opacity=".6"/>
  <path d="M100 248 L110 232 L120 248 Z" fill="${c}"/></svg>`;
}
function newBalloon() {
  bal.color = COLORS[colorI++ % COLORS.length];
  balloonEl.innerHTML = balloonSVG(bal.color);
  Object.assign(bal, { s: 0, x: 66, y: 84, rot: 0, wob: 0, grow: null, fly: null, drop: null, show: 1 });
  balloonEl.classList.remove('hide');
}
function grow(by, secs) {
  const from = bal.grow ? bal.grow.to : bal.s;
  bal.grow = { from, to: Math.min(1, from + by), t0: performance.now(), dur: Math.max(0.35, secs) * 1000 };
  puffs(secs, by > 0.2 ? 90 : 160);
}
function puffs(secs, every) {
  const air = $('air'), r = stage.getBoundingClientRect();
  const hand = [r.width * 0.19, r.height * 0.5];
  const n = Math.max(2, Math.round(secs * 1000 / every));
  for (let i = 0; i < n; i++) {
    setTimeout(() => {
      const p = document.createElement('div');
      p.className = 'puff';
      const kx = r.width * bal.x / 100, ky = r.height * bal.y / 100;
      p.style.left = kx + 'px'; p.style.top = ky + 'px';
      p.style.setProperty('--x', (hand[0] - kx + (Math.random() - 0.5) * r.width * 0.04) + 'px');
      p.style.setProperty('--y', (hand[1] - ky + (Math.random() - 0.5) * r.height * 0.08) + 'px');
      air.append(p);
      setTimeout(() => p.remove(), 800);
    }, i * every);
  }
}
function boom() {
  const bits = $('bits'), r = stage.getBoundingClientRect();
  const cx = r.width * bal.x / 100, cy = r.height * (bal.y - 20 * bal.s) / 100;
  const b = document.createElement('div');
  b.className = 'boom'; b.style.left = cx + 'px'; b.style.top = cy + 'px';
  b.innerHTML = `<svg viewBox="-100 -100 200 200"><path d="${star(14, 96, 58)}" fill="#ffd23f" stroke="#fff" stroke-width="5"/>
    <text x="0" y="16" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="600" font-size="52" fill="${bal.color}" stroke="#2c3e66" stroke-width="3" paint-order="stroke">POP!</text></svg>`;
  bits.append(b);
  setTimeout(() => b.remove(), 1000);
  const pieces = [];
  for (let i = 0; i < 16; i++) {
    const d = document.createElement('div');
    d.className = 'bit'; d.style.background = bal.color;
    bits.append(d);
    const a = Math.random() * Math.PI * 2, sp = 300 + Math.random() * 500;
    pieces.push({ d, x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 250, r: Math.random() * 360, vr: (Math.random() - 0.5) * 900 });
  }
  let last = performance.now();
  const g = r.height * 2.2, floor = r.height * 0.9;
  (function fall(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    let live = false;
    for (const p of pieces) {
      if (p.y < floor) { p.vy += g * dt; p.vx *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; live = true; } else p.y = floor;
      p.d.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${p.r}deg)`;
    }
    if (live) requestAnimationFrame(fall);
    else setTimeout(() => pieces.forEach((p) => p.d.remove()), 2500);
  })(last);
  for (const p of pieces) p.d.style.left = p.d.style.top = '0';
  balloonEl.classList.add('hide'); bal.show = 0;
  sfx('pop');
}
function star(n, R, r) {
  let d = '';
  for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, rr = i % 2 ? r : R; d += (i ? 'L' : 'M') + (Math.cos(a) * rr).toFixed(1) + ' ' + (Math.sin(a) * rr).toFixed(1); }
  return d + 'Z';
}
function letGo() {
  bal.grow = null; bal.s = 1;
  bal.y = bal.y - 7 - 12 * 1.15 / 0.5625;      // from the knot to the middle
  bal.fly = { t0: performance.now(), vx: -20, vy: -40, tx: 50, ty: 30, next: 0 };
  bal.rot = 0;
  sfx('whoosh');
}
function drop() {
  if (bal.fly) [bal.x, bal.y] = knotOf(bal.x, bal.y, bal.rot, 0.13 + 1.02 * bal.s);
  bal.fly = null; bal.drop = { vy: 0 };
}

let lastB = performance.now();
function drawBalloon(now) {
  const dt = Math.min(0.05, (now - lastB) / 1000); lastB = now;
  if (!bal.show) return;
  if (bal.grow) {
    const k = Math.min(1, (now - bal.grow.t0) / bal.grow.dur);
    bal.s = bal.grow.from + (bal.grow.to - bal.grow.from) * (1 - (1 - k) ** 2);
    if (k >= 1) { bal.grow = null; bal.wob = 1; }
  }
  bal.wob *= Math.exp(-dt * 3);
  const w = 1 + bal.wob * Math.sin(now / 55) * 0.06;
  const size = () => [(0.2 + 0.95 * bal.s) * w, (0.13 + 1.02 * bal.s) / w];
  let rot = Math.sin(now / 900) * 4, x = bal.x, y = bal.y - bal.s * 7;
  if (bal.fly) {
    // flying: bal.x, bal.y are the balloon's middle; the knot trails behind
    const f = bal.fly, el = (now - f.t0) / 1000;
    if (now > f.next) { f.tx = 32 + Math.random() * 52; f.ty = 22 + Math.random() * 46; f.next = now + 500 + Math.random() * 900; }
    const ax = (f.tx - bal.x) * 6 + (Math.random() - 0.5) * 300, ay = (f.ty - bal.y) * 6 + (Math.random() - 0.5) * 300;
    f.vx = (f.vx + ax * dt) * Math.exp(-dt * 1.2); f.vy = (f.vy + ay * dt) * Math.exp(-dt * 1.2);
    bal.x = Math.max(30, Math.min(86, bal.x + f.vx * dt)); bal.y = Math.max(22, Math.min(72, bal.y + f.vy * dt));
    bal.s = Math.max(0.45, 1 - el / FLY * 0.55);
    const aim = Math.atan2(f.vy, f.vx) * 180 / Math.PI + 90;
    bal.rot += ((aim - bal.rot + 540) % 360 - 180) * Math.min(1, dt * 5);
    rot = bal.rot;
    [x, y] = knotOf(bal.x, bal.y, rot, size()[1]);
    if (Math.random() < dt * 8) trail(x, y);
  } else if (bal.drop) {
    bal.drop.vy += 40 * dt;
    bal.y = Math.min(84, bal.y + bal.drop.vy * dt); bal.x += (66 - bal.x) * dt * 1.5;
    bal.s += (0.08 - bal.s) * dt * 2;
    x = bal.x; y = bal.y; rot = Math.sin(now / 160) * 25 * (bal.y < 84 ? 1 : 0.2);
  }
  bal.rot = rot;
  const [sx, sy] = size();
  balloonEl.style.transform = `translate(${x}em, ${y * 0.5625}em) rotate(${rot.toFixed(1)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
}
// the knot (in % of the stage's width and height) of a balloon whose middle is at cx, cy
function knotOf(cx, cy, rot, sy) {
  const d = 12 * sy, a = rot * Math.PI / 180;
  return [cx - d * Math.sin(a), cy + d * Math.cos(a) / 0.5625];
}
function trail(x, y) {
  const p = document.createElement('div');
  p.className = 'puff';
  const r = stage.getBoundingClientRect();
  p.style.left = (r.width * x / 100) + 'px'; p.style.top = (r.height * y / 100) + 'px';
  p.style.setProperty('--x', '0px'); p.style.setProperty('--y', '0px');
  p.style.animationName = 'none'; p.style.transition = 'opacity .6s, transform .6s'; p.style.opacity = '.8';
  $('air').append(p);
  requestAnimationFrame(() => { p.style.opacity = '0'; p.style.transform = 'scale(.3)'; });
  setTimeout(() => p.remove(), 700);
}

// ---- words over the stage
let wordT = 0;
function say(text, cls = 'say', ms = 1600) {
  clearTimeout(wordT);
  word.textContent = text; word.className = cls;
  void word.offsetWidth; word.classList.add('in');
  if (ms) wordT = setTimeout(() => word.classList.add('hide'), ms);
}
function hush() { clearTimeout(wordT); word.className = 'hide'; }

// ---- little sounds (Web Audio, made here)
function sfx(kind) {
  if (!ac) return;
  const t = ac.currentTime, out = ac.createGain();
  out.connect(ac.destination);
  if (kind === 'pop') {
    const n = ac.createBufferSource(), buf = ac.createBuffer(1, ac.sampleRate * 0.25, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ac.sampleRate * 0.03));
    n.buffer = buf; n.connect(out); out.gain.value = 0.7; n.start(t);
  } else if (kind === 'whoosh') {
    const o = ac.createOscillator();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(160, t + 1.4);
    const lfo = ac.createOscillator(), lg = ac.createGain();
    lfo.frequency.value = 24; lg.gain.value = 60; lfo.connect(lg).connect(o.frequency);
    out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.12, t + 0.05); out.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
    o.connect(out); o.start(t); lfo.start(t); o.stop(t + 1.6); lfo.stop(t + 1.6);
  }
}

// ---- the game
let lastEnd = [];
async function round() {
  newBalloon();
  level(LEVEL.rest);
  say('Start small!', 'say', 1800);
  await rest(2.2);
  // pumps, big and little at random, until the balloon is full
  let full = 0;
  while (full < 0.99) {
    const left = 1 - full;
    const big = left > LITTLE + 0.02 && Math.random() < 0.5;
    let add = Math.min(left, big ? BIG : LITTLE);
    if (left - add < 0.06) add = left;
    const c = pick(big ? 'big' : 'little');
    full += add;
    level(LEVEL.pump, 0.3);
    let fired = false;
    await play(c, {
      onT: (t) => {
        if (!fired && t >= c.spec.at - 0.05) {
          fired = true;
          grow(add, c.spec.len);
          say(big ? 'BIG pump!' : 'little pump', big ? 'big' : 'little', big ? 1300 : 1000);
        }
      },
    });
  }
  // pop it, or let it go (not the same three times in a row)
  let end = Math.random() < 0.5 ? 'pop' : 'untie';
  if (lastEnd.length >= 2 && lastEnd.every((e) => e === end)) end = end === 'pop' ? 'untie' : 'pop';
  lastEnd = [...lastEnd, end].slice(-2);
  const c = pick(end);
  let fired = false;
  if (end === 'pop') {
    await play(c, { onT: (t) => { if (!fired && t >= c.spec.at - 0.04) { fired = true; boom(); say('Fall down!', 'say', 2600); } } });
    level(LEVEL.rest);
    await rest(LIE);
  } else {
    const at = performance.now() + (c.spec.at + 0.1) * 1000;
    await play(c, { onT: (t) => { if (!fired && t >= c.spec.at - 0.04) { fired = true; letGo(); level(LEVEL.fly, 0.6); say('Fly around!', 'say', 2600); } } });
    const left = FLY - (performance.now() - at) / 1000;
    if (left > 0) await rest(left);
    drop();
    level(LEVEL.rest, 1.5);
    say('Back down small!', 'say', 2400);
    await rest(2.6);
  }
  balloonEl.classList.add('hide'); bal.show = 0;
}
async function game() {
  try { for (;;) await round(); } catch { /* stopped */ }
}

function tick(now) {
  for (const f of [...frameFns]) f();
  if (cur && pack) pack.draw(cur.v);
  drawBalloon(now);
  requestAnimationFrame(tick);
}

// iPads only let a video make sound after a tap: give every video its tap now
function unlock() { for (const c of all) { const p = c.v.play(); if (p) p.catch(() => {}); c.v.pause(); c.v.currentTime = 0; } }

let done = false;
function finished() { if (!done) { done = true; document.dispatchEvent(new Event('videos:done')); } }
function reset() {
  run++; frameFns.clear();
  if (cur) cur.stop();
  cur = null; hush();
  balloonEl.classList.add('hide'); bal.show = 0;
  $('bits').innerHTML = ''; $('air').innerHTML = '';
}
function toStart() {
  reset(); mode = 'start';
  pack?.clear();
  skipB.classList.add('hide'); endB.classList.add('hide');
  cover.classList.remove('gone'); playB.classList.remove('hide');
  musicOff();
}
function toGame() {
  reset(); mode = 'game';
  skipB.classList.add('hide'); endB.classList.remove('hide');
  game();
}

playB.onclick = async () => {
  playB.classList.add('hide'); cover.classList.add('gone');
  unlock(); musicOn(); level(LEVEL.talk, 1);
  mode = 'intro'; skipB.classList.remove('hide');
  newBalloon();
  for (const k of ['big', 'little']) kinds[k][0].prep();
  try { await play(intro); } catch { return; }
  toGame();
};
skipB.onclick = () => { if (mode === 'intro') toGame(); };
endB.onclick = async () => {
  if (mode !== 'game') return;
  reset(); mode = 'outro';
  endB.classList.add('hide');
  level(LEVEL.talk, 0.6);
  try { await play(outro); } catch { return; }
  finished();
  toStart();
};
addEventListener('keydown', (e) => {
  if ((e.key === ' ' || e.key === 'Enter') && mode === 'start') { e.preventDefault(); playB.click(); }
});
requestAnimationFrame(tick);
