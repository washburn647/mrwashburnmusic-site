'use strict';
const A = window.AIKEN, W = 1920, H = 1080, NS = 'http://www.w3.org/2000/svg';
const PAD = { x: 768, y: 32, w: 1104, h: 1016 };     // the drawing area, in stage pixels
const INK = ['#ffffff', '#000000', '#D04B4B', '#E8A33D', '#FFD84D', '#4A9C5C', '#3B83C0', '#9257BD', '#F48FB1', '#8D5A3B'];
const LEAD = 0.05, $ = (s) => document.getElementById(s);
const stage = $('stage');
stage.addEventListener('scroll', () => { stage.scrollTop = 0; stage.scrollLeft = 0; });
const tray = $('tray'), play = $('play'), again = $('again'), replay = $('replay'), skip = $('skip'), endB = $('end');

// ---- volume
const VOL = 1; // the page's volume is the slider's (/videos/controls.js)

// ---- clips: a video, or a stand-in that keeps time
const fake = $('fake');
const label = document.createElement('div');
Object.assign(label.style, { position: 'absolute', left: '8%', width: '22%', bottom: '1%', textAlign: 'center', color: '#fff', font: '600 1.2vw system-ui', opacity: '.7' });
stage.append(label);
const all = [];
function Clip(name, c) {
  c = { first: 0.1, ...(c || { dur: 8 }) };
  if (c.last == null) c.last = c.dur - 0.1;
  if (c.pop == null) c.pop = (c.first + c.last) / 2;
  const me = { name, c };
  const rest = Math.max(0, c.first - LEAD);           // where it waits, ready to start
  if (c.file) {
    const v = document.createElement('video'); let gen = 0;
    v.addEventListener('loadedmetadata', () => { if (v.paused) v.currentTime = rest; });
    v.src = c.file; v.preload = 'auto'; v.playsInline = true;
    $('vids').append(v);
    Object.assign(me, {
      v,
      t: () => v.currentTime,
      start(at) { gen++; if (Math.abs(v.currentTime - at) > 0.03) v.currentTime = at; v.volume = VOL; const p = v.play(); if (p) p.catch(() => {}); v.classList.add('on'); },
      stop() { const t0 = performance.now(), my = ++gen; v.classList.remove('on');
        (function f() { if (my !== gen) return; const p = (performance.now() - t0) / 80; v.volume = Math.max(0, 1 - p) * VOL;
          if (p < 1) requestAnimationFrame(f); else { v.pause(); v.currentTime = rest; } })(); },
      prep(at) { v.pause(); v.currentTime = at; },
      vol() { if (!v.paused) v.volume = VOL; },
      warm() { if (v.preload !== 'auto') v.preload = 'auto'; },
    });
    v.preload = c.warm ? 'auto' : 'metadata';
  } else {
    let t0 = 0, on = false;
    Object.assign(me, {
      t: () => on ? (performance.now() - t0) / 1000 : 0,
      start(at) { t0 = performance.now() - at * 1000; on = true; fake.classList.add('on'); label.textContent = name; },
      stop() { on = false; }, prep() {}, vol() {}, warm() {},
    });
  }
  all.push(me);
  return me;
}
const clips = {};
if (A.clips.talk) clips.talk = Clip('talk', { ...A.clips.talk, warm: 1 });
clips.chorus = Clip('chorus', { ...A.clips.chorus, warm: 1 });
clips.end = Clip('end', A.clips.end);
for (const p of A.parts) {
  p.ideas.forEach((d, i) => { clips[p.id + '_' + i] = Clip(p.id + '_' + i, A.clips[p.id + '_' + i]); });
  clips[p.id + '_own'] = Clip(p.id + '_own', A.clips[p.id + '_own']);
}
const music = [Clip('music', { ...A.clips.music, warm: 1 }), Clip('music', { ...A.clips.music, warm: 1 })];   // two, so looping needs no seek
let mi = 0;
if (Object.values(A.clips).some((c) => c.file)) { fake.remove(); label.remove(); }

// ---- the figure: a skeleton of joints, each part hung on its joint, so it all connects and can dance
const fig = $('fig');
const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.append(e); return e; };
const deg = (r) => r * 180 / Math.PI;
const WAIST = [1400, 680];
const SH = [112, -205], NECK = [0, -245], HIP = [55, 670 - 680];
// the body's top: the shoulders and neck sit on it, so a short body (a racecar) still connects
function bodyTop(y) { SH[1] = y + 45; NECK[1] = y + 5; }
const ARM = [170, 150], LEG = [12, 285];               // shoulder -> hand, hip -> ankle (left side; right is mirrored)
const ARM_A = deg(Math.atan2(ARM[0], ARM[1])), ARM_L = Math.hypot(...ARM);
const LEG_A = deg(Math.atan2(LEG[0], LEG[1])), LEG_L = Math.hypot(...LEG);
// the box each part's picture fits in, in its joint's own coordinates
const BOX = {
  head:  [-100, -195, 200, 200],
  hair:  [-170, -265, 340, 300],                  // the hair pictures are drawn to fit around a 210-wide head
  body:  [-145, -250, 290, 255],
  arms:  [-55, -18, 110, ARM_L + 30],             // along the limb, from just inside the shoulder to the hand
  legs:  [-48, -20, 96, LEG_L + 30],
  hands: [-62, -62, 124, 124],
  feet:  [-150, -30, 185, 98],                    // heel at the ankle, toe pointing out
};
const S = {};      // joints: S.whole, S.body, S.head, S.arm[0|1], S.hand[..], S.leg[..], S.foot[..]
const SLOT = {};   // part -> [slot group per side]
let finalInk = null, finals = [];
function buildFigure() {
  fig.replaceChildren();
  bodyTop(-250);
  S.whole = el('g', {}, fig);
  S.leg = [], S.foot = [], S.arm = [], S.hand = [];
  const slot = (part, parent, side) => { const g = el('g', {}, parent); const b = BOX[part];
    el('rect', { class: 'hint', x: b[0], y: b[1], width: b[2], height: b[3] }, g); (SLOT[part] = SLOT[part] || [])[side] = g; return g; };
  for (const p in SLOT) delete SLOT[p];
  for (const s of [0, 1]) {            // 0 = his right (stage left), 1 = mirrored
    const m = s ? 1 : -1;
    S.leg[s] = el('g', {}, S.whole);
    slot('legs', S.leg[s], s);
    S.foot[s] = el('g', {}, S.leg[s]);
    slot('feet', el('g', { transform: s ? 'scale(-1 1)' : '' }, S.foot[s]), s);
  }
  S.body = el('g', {}, S.whole);
  slot('body', S.body, 0);
  for (const s of [0, 1]) {
    S.arm[s] = el('g', {}, S.body);
    slot('arms', S.arm[s], s);
    S.hand[s] = el('g', {}, S.arm[s]);
    slot('hands', el('g', { transform: s ? 'scale(-1 1)' : '' }, S.hand[s]), s);
  }
  S.head = el('g', {}, S.body);
  slot('hair', S.head, 0);
  slot('head', S.head, 0);
  finalInk = el('g', {}, fig); finals = [];
  pose(0, 0);
}
// a pose: d = how much dancing (0..1), t = seconds
function pose(d, t) {
  const b = A.beat, w = Math.sin(Math.PI * t / b), w2 = Math.sin(Math.PI * t / b / 2);
  S.whole.setAttribute('transform', `translate(0 ${(-14 * Math.abs(w) * d).toFixed(2)})`);
  S.body.setAttribute('transform', `translate(${WAIST[0]} ${WAIST[1]}) rotate(${(6 * w2 * d).toFixed(2)})`);
  S.head.setAttribute('transform', `translate(${NECK[0]} ${NECK[1]}) rotate(${(-10 * w * d).toFixed(2)})`);
  for (const s of [0, 1]) {
    const m = s ? -1 : 1, sw = s ? w2 : -w2;
    const a = m * ARM_A + (m * 45 * (0.6 + 0.4 * sw) * d);       // arms swing up and down
    S.arm[s].setAttribute('transform', `translate(${-m * SH[0]} ${SH[1]}) rotate(${a.toFixed(2)})`);
    S.hand[s].setAttribute('transform', `translate(0 ${ARM_L}) rotate(${(-a + 15 * w * d).toFixed(2)})`);
    const l = m * LEG_A + m * 9 * Math.max(0, s ? w2 : -w2) * d;
    S.leg[s].setAttribute('transform', `translate(${WAIST[0] - m * HIP[0]} ${WAIST[1] + HIP[1]}) rotate(${l.toFixed(2)})`);
    S.foot[s].setAttribute('transform', `translate(0 ${LEG_L}) rotate(${(-l).toFixed(2)})`);
  }
}
const LONG = { arms: 1, legs: 1 };
function picture(part, d, side) {
  const b = BOX[part], g = el('g', { class: 'pop' }, SLOT[part][side]);
  let x, y, w, h;
  if (part === 'hair') { [x, y, w, h] = b; }
  else if (part === 'body') {                  // stands on the hips; the shoulders come down to meet it
    const k = Math.min(330 / d.w, 255 / d.h); w = d.w * k; h = d.h * k; x = -w / 2; y = 5 - h; bodyTop(y);
  } else if (LONG[part]) {                       // as long as the limb; as thick as it comes out, up to the box
    h = b[3]; w = Math.min(b[2], d.w * h / d.h); x = -w / 2; y = b[1];
  } else {
    const k = Math.min(b[2] / d.w, b[3] / d.h); w = d.w * k; h = d.h * k;
    x = b[0] + (b[2] - w) / 2; y = b[1] + (b[3] - h) / 2;
    if (part === 'feet') { x = b[0] + b[2] - w; y = b[1] + b[3] - h; }   // heel at the ankle, on the ground
  }
  const flip = side && LONG[part];
  el('image', { href: 'pics/' + d.img, x, y, width: w, height: h, preserveAspectRatio: 'none', transform: flip ? 'scale(-1 1)' : '' }, g);
  return g;
}
// a drawing (stage pixels) hung on a slot, so it moves with that joint
function hang(group, url, x, y, w, h) {
  const g = el('g', { class: 'pop' }, group);
  const m = fig.getScreenCTM().inverse().multiply(group.getScreenCTM()).inverse();
  const im = el('image', { href: url, x, y, width: w, height: h }, g);
  im.setAttribute('transform', `matrix(${m.a} ${m.b} ${m.c} ${m.d} ${m.e} ${m.f})`);
  return g;
}
const show = (g) => requestAnimationFrame(() => requestAnimationFrame(() => g.classList.add('in')));

// ---- the drawing box: see-through, over the figure
const draw = $('draw'), pad = $('pad'), ink = $('ink'), ig = ink.getContext('2d'), hint = $('hint');
Object.assign(pad.style, { left: pct(PAD.x, W), top: pct(PAD.y, H), width: pct(PAD.w, W), height: pct(PAD.h, H) });
function pct(v, of) { return (v / of * 100) + '%'; }
let pen = INK[0], erasing = false;
const toolsEl = $('tools');
INK.forEach((c, i) => {
  const b = document.createElement('button'); b.style.background = c; b.setAttribute('aria-label', 'pen');
  if (!i) b.classList.add('on');
  b.onclick = () => { pen = c; erasing = false; mark(b); };
  toolsEl.append(b);
});
const er = document.createElement('button'); er.textContent = '⌫'; er.setAttribute('aria-label', 'eraser');
er.onclick = () => { erasing = true; mark(er); }; toolsEl.append(er);
const wipe = document.createElement('button'); wipe.textContent = '🗑'; wipe.setAttribute('aria-label', 'clear');
wipe.onclick = () => ig.clearRect(0, 0, PAD.w, PAD.h); toolsEl.append(wipe);
function mark(b) { toolsEl.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); }

function openDraw(part) {
  hint.replaceChildren();
  if (part) {
    draw.classList.remove('hide');                 // so the pad has a size
    const r = pad.getBoundingClientRect();
    for (const g of SLOT[part]) {
      const b = g.querySelector('.hint').getBoundingClientRect(), d = document.createElement('div');
      Object.assign(d.style, { left: pct(b.left - r.left, r.width), top: pct(b.top - r.top, r.height), width: pct(b.width, r.width), height: pct(b.height, r.height) });
      hint.append(d);
    }
  }
  ig.clearRect(0, 0, PAD.w, PAD.h);
  erasing = false; pen = INK[0]; mark(toolsEl.firstChild);
  draw.classList.remove('hide');
}
ink.addEventListener('pointerdown', (e) => {
  const r = ink.getBoundingClientRect();
  const at = (ev) => [(ev.clientX - r.left) * PAD.w / r.width, (ev.clientY - r.top) * PAD.h / r.height];
  ig.strokeStyle = pen; ig.lineWidth = erasing ? 40 : 9; ig.lineCap = ig.lineJoin = 'round';
  ig.globalCompositeOperation = erasing ? 'destination-out' : 'source-over';
  let [x, y] = at(e); ig.beginPath(); ig.moveTo(x, y); ig.lineTo(x + 0.1, y); ig.stroke();
  ink.setPointerCapture(e.pointerId);
  const move = (ev) => { [x, y] = at(ev); ig.lineTo(x, y); ig.stroke(); };
  const up = () => { ink.removeEventListener('pointermove', move); ink.removeEventListener('pointerup', up); ink.removeEventListener('pointercancel', up); };
  ink.addEventListener('pointermove', move); ink.addEventListener('pointerup', up); ink.addEventListener('pointercancel', up);
});
// what was drawn between stage x0 and x1, cropped: { url, x, y, w, h } in stage pixels, or null
function crop(x0, x1) {
  const sx = Math.max(0, Math.round(x0 - PAD.x)), ex = Math.min(PAD.w, Math.round(x1 - PAD.x));
  if (ex <= sx) return null;
  const px = ig.getImageData(sx, 0, ex - sx, PAD.h).data, w = ex - sx;
  let a = w, b = -1, c = PAD.h, d = -1;
  for (let y = 0; y < PAD.h; y += 2) for (let x = 0; x < w; x += 2) if (px[(y * w + x) * 4 + 3]) {
    if (x < a) a = x; if (x > b) b = x; if (y < c) c = y; if (y > d) d = y;
  }
  if (b < 0) return null;
  a = Math.max(0, a - 8); c = Math.max(0, c - 8); b = Math.min(w - 1, b + 8); d = Math.min(PAD.h - 1, d + 8);
  const o = document.createElement('canvas'); o.width = b - a + 1; o.height = d - c + 1;
  o.getContext('2d').drawImage(ink, sx + a, c, o.width, o.height, 0, 0, o.width, o.height);
  return { url: o.toDataURL(), x: PAD.x + sx + a, y: PAD.y + c, w: o.width, h: o.height };
}
let onGo = null;

// ---- which part: its name, and where it goes on a person
const partEl = $('part');
function showPart(id) {
  if (id) { $('pname').textContent = id.toUpperCase(); partEl.querySelectorAll('[data-p]').forEach((e) => e.classList.toggle('on', e.dataset.p === id)); }
  partEl.classList.toggle('hide', !id);
}

// ---- the finishing touches, piece by piece: each piece moves with the part it is drawn on
const NEAR = 50, ORDER = ['hands', 'feet', 'head', 'arms', 'legs', 'body', 'hair'];
function finalPieces() {
  finalInk.replaceChildren(); finals = [];
  const C = 4, gw = Math.ceil(PAD.w / C), gh = Math.ceil(PAD.h / C);
  const px = ig.getImageData(0, 0, PAD.w, PAD.h).data, on = new Uint8Array(gw * gh);
  for (let y = 0; y < PAD.h; y++) for (let x = 0; x < PAD.w; x++) if (px[(y * PAD.w + x) * 4 + 3] > 8) on[(y / C | 0) * gw + (x / C | 0)] = 1;
  // where the parts are now, each in its own coordinates
  const figM = fig.getScreenCTM(), slots = [];
  for (const part of ORDER) SLOT[part].forEach((g, s) => {
    const joint = { head: S.head, hair: S.head, body: S.body, arms: S.arm[s], hands: S.hand[s], legs: S.leg[s], feet: S.foot[s] }[part];
    slots.push({ joint, m: g.getScreenCTM().inverse().multiply(figM), b: g.getBBox() });
  });
  const jointAt = (x, y) => {
    let best = null, bd = NEAR;
    for (const s of slots) {
      const p = new DOMPoint(x, y).matrixTransform(s.m), b = s.b;
      const d = Math.hypot(Math.max(b.x - p.x, 0, p.x - b.x - b.width), Math.max(b.y - p.y, 0, p.y - b.y - b.height));
      if (d < bd || (d === 0 && !best)) { best = s.joint; bd = d; if (!d) break; }
    }
    return best;
  };
  const lab = new Int32Array(gw * gh).fill(-1);
  for (let i = 0; i < on.length; i++) if (on[i] && lab[i] < 0) {
    const cells = [i]; lab[i] = i;
    for (let q = 0; q < cells.length; q++) {          // strokes within two cells of each other are one piece
      const cx = cells[q] % gw, cy = cells[q] / gw | 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const nx = cx + dx, ny = cy + dy, n = ny * gw + nx;
        if (nx >= 0 && ny >= 0 && nx < gw && ny < gh && on[n] && lab[n] < 0) { lab[n] = i; cells.push(n); }
      }
    }
    const votes = new Map(); let x0 = gw, y0 = gh, x1 = 0, y1 = 0;
    for (const c of cells) {
      const cx = c % gw, cy = c / gw | 0;
      x0 = Math.min(x0, cx); y0 = Math.min(y0, cy); x1 = Math.max(x1, cx); y1 = Math.max(y1, cy);
      const j = jointAt(PAD.x + cx * C + C / 2, PAD.y + cy * C + C / 2);
      votes.set(j, (votes.get(j) || 0) + 1);
    }
    let joint = null, most = 0;
    for (const [j, n] of votes) if (n > most) { joint = j; most = n; }
    if (most < cells.length / 2) joint = S.whole;      // spread over several parts: it bobs with the whole figure
    const w = (x1 - x0 + 1) * C, h = (y1 - y0 + 1) * C;
    const o = document.createElement('canvas'); o.width = w; o.height = h; const ox = o.getContext('2d');
    for (const c of cells) ox.fillRect((c % gw - x0) * C, ((c / gw | 0) - y0) * C, C, C);
    ox.globalCompositeOperation = 'source-in'; ox.drawImage(ink, x0 * C, y0 * C, w, h, 0, 0, w, h);
    const g = el('g', {}, finalInk);
    el('image', { href: o.toDataURL(), x: PAD.x + x0 * C, y: PAD.y + y0 * C, width: w, height: h }, g);
    if (joint) finals.push({ g, joint, m0: place(joint).inverse() });
  }
}
// a joint's place on the stage
const place = (j) => fig.getScreenCTM().inverse().multiply(j.getScreenCTM());
function follow() {
  if (!finals.length) return;
  const at = new Map();
  for (const f of finals) {
    if (!at.has(f.joint)) at.set(f.joint, place(f.joint));
    const m = at.get(f.joint).multiply(f.m0);
    f.g.setAttribute('transform', `matrix(${m.a} ${m.b} ${m.c} ${m.d} ${m.e} ${m.f})`);
  }
}
$('go').onclick = () => { draw.classList.add('hide'); const f = onGo; onGo = null; if (f) f(); };

// ---- the song
let cur = null, pending = null, mode = 'idle', step = 0, popAt = null, picks = [], dancing = 0, queueList = null, ending = false;
function start(clip, at) { if (cur && cur !== clip) cur.stop(); clip.start(at); cur = clip; }
function toMusic() { mi ^= 1; start(music[mi], Math.max(0, music[mi].c.first - LEAD)); mode = 'music'; }
function nextBar() {
  const m = music[mi], t = m.t(), s = m.c.bar || A.beat * A.barBeats;
  return Math.min(m.c.last, m.c.first + Math.ceil((t + 0.15 - m.c.first) / s) * s);
}
function queue(k) { const c = clips[k]; c.prep(Math.max(0, c.c.first - LEAD)); pending = { clip: c, at: nextBar() }; }

function ask() {
  const p = A.parts[step];
  showPart(p.id);
  warmPart(step + 1);
  tray.replaceChildren();
  p.ideas.forEach((d, i) => {
    const b = document.createElement('button'); b.className = 'op'; b.setAttribute('aria-label', d.name);
    const img = new Image(); img.src = 'pics/' + d.img; img.alt = ''; b.append(img);
    if (p.id === 'hair') img.style.objectPosition = 'center top';
    b.onclick = () => pick(b, () => {
      const gs = SLOT[p.id].map((_, s) => picture(p.id, d, s));
      const k = p.id + '_' + i; picks.push({ clip: k, gs });
      popAt = { clip: clips[k], gs }; queue(k);
    });
    tray.append(b);
  });
  const own = document.createElement('button'); own.className = 'op own'; own.textContent = '?'; own.setAttribute('aria-label', 'make your own');
  own.onclick = () => pick(own, () => {
    mode = 'drawing'; openDraw(p.id);
    onGo = () => {
      const gs = [];
      const halves = SLOT[p.id].length === 2 ? [[0, 1400], [1400, W]] : [[0, W]];
      halves.forEach(([x0, x1], s) => { const c = crop(x0, x1); if (c) gs.push(hang(SLOT[p.id][s], c.url, c.x, c.y, c.w, c.h)); });
      const k = p.id + '_own'; picks.push({ clip: k, gs });
      mode = 'music'; popAt = { clip: clips[k], gs }; queue(k);
    };
  });
  tray.append(own);
  tray.classList.remove('hide');
}
// the next part's clips start loading while this one is chosen
function warmPart(i) {
  const p = A.parts[i];
  if (!p) { clips.end.warm(); return; }
  p.ideas.forEach((d, k) => clips[p.id + '_' + k].warm()); clips[p.id + '_own'].warm();
}
function pick(b, f) {
  if (mode !== 'music' || pending) return;
  b.classList.add('pick'); setTimeout(() => b.classList.remove('pick'), 300);
  tray.classList.add('hide'); f();
}
function afterVerse() {
  step++;
  toMusic();
  if (ending) { toEnd(); return; }
  if (step < A.parts.length) ask();
  else {
    showPart(null); mode = 'drawing'; openDraw(null);
    onGo = () => {
      finalPieces();
      mode = 'music'; queue('end');
    };
  }
}
/* End: the parts not picked yet stay as they are, and the ending plays from the next bar. */
function toEnd() {
  tray.classList.add('hide'); draw.classList.add('hide'); onGo = null; showPart(null);
  if (step < A.parts.length) ig.clearRect(0, 0, PAD.w, PAD.h);   // half a part drawn: not part of the dance
  finalPieces(); mode = 'music'; pending = null; queue('end');
}
endB.onclick = () => {
  if (mode === 'replay') { finish(); return; }
  if (ending) return;
  ending = true; endB.classList.add('hide');
  if (mode === 'talk') { skip.classList.add('hide'); toMusic(); toEnd(); }   // in the intro: straight to the ending
  else if (mode === 'music' || mode === 'drawing') toEnd();   // otherwise after this verse, or the chorus
};
function finish() {
  endB.classList.add('hide');
  showPart(null); cur.stop(); cur = null; mode = 'idle'; again.classList.remove('hide'); replay.classList.remove('hide');
  document.dispatchEvent(new Event('videos:done'));
}
// iPads only let a video make sound after a tap: give every video its tap now
function unlock() { for (const c of all) if (c.v && c !== cur) { const p = c.v.play(); if (p) p.catch(() => {}); c.v.pause(); } }

let t0 = performance.now();
function tick(now) {
  if (cur) {
    const t = cur.t(), c = cur.c;
    if (popAt && cur === popAt.clip && t >= c.pop) { popAt.gs.forEach(show); popAt = null; }
    if (mode === 'replay') {
      if (t >= c.last - LEAD) {
        const k = queueList.shift();
        if (k) { const n = clips[k.clip]; if (k.gs) popAt = { clip: n, gs: k.gs }; showPart(k.gs ? k.clip.split('_')[0] : null);
          if (k.clip === 'end') { finalInk.style.display = ''; dancing = 1; } start(n, Math.max(0, n.c.first - LEAD)); }
        else finish();
      }
    } else if (cur.name === 'music') {
      if (pending && mode === 'music' && t >= pending.at - LEAD) {
        const k = pending.clip; pending = null; mode = k.name === 'end' ? 'end' : 'verse';
        if (k.name === 'end') dancing = 1;
        start(k, Math.max(0, k.c.first - LEAD));
      } else if (t >= c.last - LEAD) {
        const old = music[mi]; mi ^= 1; old.stop(); music[mi].start(Math.max(0, music[mi].c.first - LEAD)); cur = music[mi];
        if (pending) pending.at = music[mi].c.first;
      }
    } else if (cur.name === 'talk') {
      if (t >= c.dur - 0.05) toChorus();
    } else if (cur.name === 'chorus') {
      if (t >= c.last - LEAD) { step = 0; toMusic(); if (ending) toEnd(); else ask(); }
    } else if (cur.name === 'end') {
      if (t >= c.dur - 0.05) finish();
    } else if (t >= c.last - LEAD) afterVerse();
  }
  pose(dancing, (now - t0) / 1000); follow();
  requestAnimationFrame(tick);
}
play.onclick = () => { play.classList.add('hide'); unlock(); begin(true); };
again.onclick = () => { again.classList.add('hide'); replay.classList.add('hide'); unlock(); begin(); };
// the whole song again, in the order picked, one verse right after another
replay.onclick = () => {
  again.classList.add('hide'); replay.classList.add('hide'); unlock();
  dancing = 0; pose(0, 0);
  for (const p of picks) p.gs.forEach((g) => g.classList.remove('in'));
  finalInk.style.display = 'none';
  queueList = [...picks, { clip: 'end' }];
  ending = true;   // the replay runs to its own end
  showPart(null); mode = 'replay'; popAt = null; endB.classList.remove('hide'); start(clips.chorus, Math.max(0, clips.chorus.c.first - 0.4));
};
function toChorus() { skip.classList.add('hide'); endB.classList.remove('hide'); mode = 'chorus'; start(clips.chorus, Math.max(0, clips.chorus.c.first - 0.4)); }
skip.onclick = () => { if (cur && cur.name === 'talk') toChorus(); };
function begin(talk) {
  buildFigure(); showPart(null); dancing = 0; picks = []; step = 0; pending = null; popAt = null; ending = false; warmPart(0);
  if (talk && clips.talk) { mode = 'talk'; start(clips.talk, 0); skip.classList.remove('hide'); endB.classList.remove('hide'); }
  else toChorus();
}
buildFigure();
requestAnimationFrame(tick);
