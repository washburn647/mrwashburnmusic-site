/* Groove Lab's grids. Each is a lane: a window on a sheet of steps (across) and rows (down),
   drawn on a canvas the size of the window and drawn again as the sheet moves under it. (A
   canvas the size of the whole sheet goes blank on an iPad once it's zoomed in: Safari draws
   nothing on one of more than 16.7 million pixels, and holds on to old ones for a while.) Every
   lane has the same step width and the same place along the loop, so their beats line up; a
   piano roll also scrolls up and down.

   The mouse and an Apple Pencil write and move at once. A finger on an empty spot waits
   (orScroll): lifted, it was a tap; gone sideways, it writes; gone up or down, it scrolls the
   lane, then the page. Two fingers scroll both ways and pinch to zoom: apart sideways for wider
   steps, apart up and down for taller rows. What a press does to the notes is groove.js's. */

import { h } from '../dom.js';

export const GUTTER = 44; // the keys, or a percussion row's pad, at a lane's left
export const ZOOM_X = [1, 4]; // steps wider than fit the screen
export const ZOOM_Y = [0.8, 3]; // taller piano-roll rows
const MIN_STEP = 12;
// How far the pointer goes before a press is a drag, not a shaky click.
const SLOP = { mouse: 5, pen: 8, touch: 12 };
const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));

let page = null; // { steps(), zoom: { zoomX, zoomY }, zoomed(), before(lane), takeBack(lane), scrolled(lane) }
const items = [];
let width = 0; // every lane's
let across = 0; // how far along the loop the lanes are, in pixels
let head = -1; // the step sounding now

export const setup = (p) => { page = p; };
export const all = () => items;
export const x = () => across;

/* A lane, kind 'hits', 'roll' or 'ruler'. draw(c, lane) draws what's in view; down(e, lane) is a
   press on the grid, keys(e, lane) one at its left; hover(e, lane) follows the mouse. el goes on
   the page. */
export function lane({ id, kind, rows, rowH, draw: paintIt, down, keys = null, hover = null, ...more }) {
  const canvas = h('canvas', { class: 'grid' });
  const bar = h('div', { class: 'playhead', hidden: true });
  const sheet = h('div', { class: 'sheet' }, canvas, bar);
  const el = h('div', { class: `gridwrap ${kind}` }, sheet);
  const it = { ...more, id, kind, rows, base: rowH, rowH, cw: 16, w: 0, h: 0, oy: 0, el, sheet, canvas, bar, paintIt, abort: null, box: null, lit: null };
  it.rowH = rowHeight(it);
  sheet.style.height = `${rows * it.rowH}px`; // now, so the page keeps its height
  canvas.addEventListener('pointerdown', (e) => press(e, it, down, keys));
  if (hover) canvas.addEventListener('pointermove', (e) => { if (!e.buttons && e.pointerType !== 'touch') hover(e, it); });
  canvas.addEventListener('contextmenu', (e) => { if (e.pointerType !== 'mouse') e.preventDefault(); }); // a finger held down
  // Or an iPad's Scribble can take a Pencil's quick strokes for handwriting, and they go missing.
  canvas.addEventListener('touchmove', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  el.addEventListener('scroll', () => { page.scrolled(it); later(); });
  el.addEventListener('wheel', (e) => wheel(e, it), { passive: false });
  items.push(it);
  return it;
}

/* The lanes are going, and with them the presses on them: if only the old canvas hears a finger
   lift, the next one still writes. The canvases give their memory back at once (Safari would
   keep it). */
export function clear() {
  cancel();
  halt();
  touches.clear();
  pinch = null;
  if (pen === Infinity) pen = performance.now();
  for (const it of items) { it.canvas.width = 0; it.canvas.height = 0; }
  items.length = 0;
}

/* ---------- sizes and drawing ---------- */

const rowHeight = (it) => (it.kind === 'roll' ? Math.round(it.base * page.zoom.zoomY) : it.base);
const maxX = () => (items.length ? Math.max(0, Math.round(GUTTER + page.steps() * items[0].cw - width)) : 0);

function fit() {
  if (!items.length) return;
  width = Math.min(...items.map((it) => it.el.clientWidth));
  const n = page.steps();
  const cw = Math.max(MIN_STEP, (width - GUTTER) / n) * page.zoom.zoomX;
  for (const it of items) {
    it.cw = cw;
    it.rowH = rowHeight(it);
    const tall = `${it.rows * it.rowH}px`;
    if (it.sheet.style.height !== tall) it.sheet.style.height = tall;
  }
  across = clamp(across, [0, maxX()]);
  const dpr = window.devicePixelRatio || 1;
  for (const it of items) {
    it.w = Math.min(width, Math.round(GUTTER + n * cw));
    it.h = Math.min(it.el.clientHeight, it.rows * it.rowH);
    const [cwide, chigh] = [Math.round(it.w * dpr), Math.round(it.h * dpr)];
    if (it.canvas.width !== cwide || it.canvas.height !== chigh) {
      it.canvas.width = cwide;
      it.canvas.height = chigh;
      it.canvas.style.width = `${it.w}px`;
      it.canvas.style.height = `${it.h}px`;
    }
  }
  hbar.hidden = !maxX();
  hbar.style.width = `${width - GUTTER}px`;
  placeThumb();
}

function paint(it) {
  const c = it.canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  it.oy = it.el.scrollTop;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, it.w, it.h);
  it.paintIt(c, it);
}

export function draw() {
  cancelAnimationFrame(soon);
  soon = 0;
  fit();
  items.forEach(paint);
  placeHead();
}

/* Draw again with the next frame (scrolling). */
let soon = 0;
function later() {
  soon ||= requestAnimationFrame(() => { soon = 0; items.forEach(paint); placeHead(); });
}

/* Where a step or a row is on its canvas, and the ones in view: [first, one past the last]. */
export const stepX = (it, s) => Math.round(GUTTER + s * it.cw - across);
export const rowY = (it, r) => r * it.rowH - it.oy;
export const stepsShown = (it) => [Math.max(0, Math.floor(across / it.cw)), Math.min(page.steps(), Math.ceil((across + it.w - GUTTER) / it.cw))];
export const rowsShown = (it) => [Math.max(0, Math.floor(it.oy / it.rowH)), Math.min(it.rows, Math.ceil((it.oy + it.h) / it.rowH))];

/* The playhead: a strip over each grid, moved without drawing the grid again. */
export function playhead(step) {
  head = step;
  placeHead();
}
function placeHead() {
  for (const it of items) {
    const left = Math.max(GUTTER, stepX(it, head));
    const right = Math.min(it.w, stepX(it, head + 1));
    it.bar.hidden = head < 0 || right <= left;
    if (it.bar.hidden) continue;
    it.bar.style.transform = `translateX(${left}px)`;
    it.bar.style.width = `${right - left}px`;
  }
}

/* ---------- scrolling and zooming ---------- */

/* A scrollbar for all the lanes, there while the loop is wider than they are. (An iPad shows its
   own only while something scrolls.) */
const thumb = h('div');
export const hbar = h('div', { class: 'hbar', hidden: true, 'aria-hidden': 'true', onpointerdown: grab }, thumb);
// The part of the loop in view: the thumb is as much of the bar.
const inView = () => (width - GUTTER) / (width - GUTTER + maxX());

function placeThumb() {
  thumb.style.width = `${(width - GUTTER) * inView()}px`;
  thumb.style.transform = `translateX(${across * inView()}px)`;
}

function grab(e) {
  e.preventDefault();
  halt();
  hbar.setPointerCapture(e.pointerId);
  const bar = hbar.getBoundingClientRect();
  const at = thumb.getBoundingClientRect();
  // A press beside the thumb brings it there.
  if (e.clientX < at.left || e.clientX > at.right) slideTo((e.clientX - bar.left - at.width / 2) / inView());
  const from = across - e.clientX / inView();
  hbar.onpointermove = (ev) => slideTo(from + ev.clientX / inView());
  hbar.onpointerup = hbar.onpointercancel = () => { hbar.onpointermove = null; };
}

function slideTo(to) {
  const at = clamp(to, [0, maxX()]);
  if (at === across) return;
  across = at;
  placeThumb();
  later();
}

/* Moves the view by (dx, dy): along the loop, and up or down the lane, then the page once the
   lane is at its end. */
function pan(it, dx, dy) {
  if (dx) slideTo(across + dx);
  if (!dy) return;
  const was = it.el.scrollTop;
  it.el.scrollTop = was + dy;
  const rest = dy - (it.el.scrollTop - was);
  if (Math.abs(rest) >= 1) window.scrollBy(0, rest);
}

/* A finger let go while moving: the view glides on and slows down. */
let glide = 0;
export function halt() { cancelAnimationFrame(glide); glide = 0; }
function fling(it, vx, vy) {
  let last = performance.now();
  const go = (t) => {
    const ms = Math.min(40, Math.max(1, t - last));
    last = t;
    pan(it, vx * ms, vy * ms);
    const slower = 0.996 ** ms;
    vx *= slower;
    vy *= slower;
    glide = Math.hypot(vx, vy) > 0.03 ? requestAnimationFrame(go) : 0;
  };
  halt();
  if (Math.hypot(vx, vy) > 0.15) glide = requestAnimationFrame(go);
}
/* How fast a finger was going when it let go, in pixels a millisecond. */
function trail(px, py, t) {
  let pts = [{ px, py, t }];
  return {
    add(ax, ay, at) { pts.push({ px: ax, py: ay, t: at }); pts = pts.filter((p) => at - p.t < 90); },
    speed(at) {
      const a = pts[0];
      const b = pts[pts.length - 1];
      if (b.t - a.t < 10 || at - b.t > 60) return [0, 0]; // it had stopped
      return [(a.px - b.px) / (b.t - a.t), (a.py - b.py) / (b.t - a.t)];
    },
  };
}

function wheel(e, it) {
  const k = e.deltaMode === 1 ? 16 : 1;
  if (e.ctrlKey) {
    // Ctrl + wheel (a trackpad pinch): zoom the steps, or the rows with Shift.
    e.preventDefault();
    const f = Math.exp((-(e.deltaY || e.deltaX) * k) / 200);
    zoomAt(it, e.clientX, e.clientY, e.shiftKey ? 1 : f, e.shiftKey ? f : 1);
    return;
  }
  const dx = (e.shiftKey ? e.deltaX || e.deltaY : e.deltaX) * k;
  if (!dx || !maxX()) return;
  e.preventDefault();
  pan(it, dx, e.shiftKey ? 0 : e.deltaY * k);
}

/* Zooms by fx and fy, keeping the spot of the lane under (px, py) where it is; the other piano
   rolls keep the note at their top edge. */
function zoomAt(it, px, py, fx, fy) {
  const r = it.canvas.getBoundingClientRect();
  const mx = Math.max(0, px - r.left - GUTTER);
  const my = py - r.top;
  const col = (across + mx) / it.cw;
  const rows = new Map(items.map((o) => [o, (o.el.scrollTop + (o === it ? my : 0)) / o.rowH]));
  page.zoom.zoomX = clamp(page.zoom.zoomX * fx, ZOOM_X);
  page.zoom.zoomY = clamp(page.zoom.zoomY * fy, ZOOM_Y);
  fit();
  across = clamp(col * it.cw - mx, [0, maxX()]);
  for (const [o, row] of rows) if (o.kind === 'roll') o.el.scrollTop = row * o.rowH - (o === it ? my : 0);
  draw();
  page.zoomed();
}
/* The zoom buttons: about the middle of each lane. */
export function zoomBy(fx, fy) {
  const it = items.find((o) => o.kind === 'roll') || items[0];
  if (!it) return;
  const r = it.canvas.getBoundingClientRect();
  zoomAt(it, fx < 1 || across ? r.left + GUTTER + (it.w - GUTTER) / 2 : r.left + GUTTER, r.top + it.h / 2, fx, fy);
}

/* ---------- presses ---------- */

const touches = new Map(); // fingers on the grids: pointer → { x, y }
let first = null; // the lane the first finger is on
let pinch = null;
let pen = -Infinity; // when the Pencil last touched: a palm beside it isn't a finger

function press(e, it, down, keys) {
  halt();
  if (e.pointerType === 'touch') {
    if (e.timeStamp - pen < 500) return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 1) first = it;
    if (touches.size === 2) {
      // A second finger takes back what the first one started.
      cancel();
      pinch = gesture(first, [...touches.values()], e.timeStamp);
      return;
    }
    if (touches.size > 2 || pinch) return;
  } else if (e.pointerType === 'pen') pen = Infinity;
  if (e.button > 0) return;
  page.before(it);
  const left = e.clientX - it.canvas.getBoundingClientRect().left < GUTTER;
  if (left && keys) keys(e, it);
  else if (!left) down(e, it);
}
window.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'pen' && pen === Infinity && !e.buttons) pen = e.timeStamp;
  if (!touches.has(e.pointerId)) return;
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && touches.size === 2) pinch.move([...touches.values()], e.timeStamp);
}, true);
for (const type of ['pointerup', 'pointercancel']) {
  window.addEventListener(type, (e) => {
    if (e.pointerType === 'pen') pen = e.timeStamp;
    if (!touches.delete(e.pointerId) || !pinch) return;
    if (touches.size === 1) pinch.end(e.timeStamp);
    if (!touches.size) pinch = null; // the last finger up: the next one may write
  }, true);
}

/* Lets go of the press under way, as if it never was: a second finger landed, or the system took
   the pointer (a swipe home on an iPad). */
export function cancel() {
  for (const it of items) if (it.abort) { it.abort(); page.takeBack(it); }
}

function gesture(it, [a, b], t) {
  const start = { dx: Math.abs(a.x - b.x), dy: Math.abs(a.y - b.y), zx: page.zoom.zoomX, zy: page.zoom.zoomY };
  let cx = (a.x + b.x) / 2;
  let cy = (a.y + b.y) / 2;
  const path = trail(cx, cy, t);
  let zoomed = false;
  return {
    move([p, q], at) {
      const nx = (p.x + q.x) / 2;
      const ny = (p.y + q.y) / 2;
      pan(it, cx - nx, cy - ny);
      cx = nx;
      cy = ny;
      path.add(nx, ny, at);
      // Only a spread that started wide enough counts, so a two-finger scroll doesn't zoom.
      const zx = start.dx > 60 ? clamp((start.zx * Math.abs(p.x - q.x)) / start.dx, ZOOM_X) : page.zoom.zoomX;
      const zy = it.kind === 'roll' && start.dy > 60 ? clamp((start.zy * Math.abs(p.y - q.y)) / start.dy, ZOOM_Y) : page.zoom.zoomY;
      if (Math.abs(zx - page.zoom.zoomX) > 0.02 || Math.abs(zy - page.zoom.zoomY) > 0.02) {
        zoomed = true;
        zoomAt(it, cx, cy, zx / page.zoom.zoomX, zy / page.zoom.zoomY);
      }
    },
    end(at) { if (!zoomed) fling(it, ...path.speed(at)); },
  };
}

/* The cell under the pointer, or none (off the grid, or on the keys). */
export function cellAt(e, it) {
  const r = it.canvas.getBoundingClientRect();
  const px = e.clientX - r.left;
  if (px < GUTTER) return null;
  const col = Math.floor((px - GUTTER + across) / it.cw);
  const row = Math.floor((e.clientY - r.top + it.el.scrollTop) / it.rowH);
  if (col < 0 || col >= page.steps() || row < 0 || row >= it.rows) return null;
  return { col, row };
}
/* The same, kept inside the grid. */
function nearestCell(e, it) {
  const p = sheetAt(e, it);
  return {
    col: Math.max(0, Math.min(page.steps() - 1, Math.floor((p.x - GUTTER) / it.cw))),
    row: Math.max(0, Math.min(it.rows - 1, Math.floor(p.y / it.rowH))),
  };
}
/* Where the pointer is on the sheet, in pixels. */
export function sheetAt(e, it) {
  const r = it.canvas.getBoundingClientRect();
  return { x: e.clientX - r.left + across, y: e.clientY - r.top + it.el.scrollTop };
}
/* The row under the pointer at the keys. */
export const rowAt = (e, it) => Math.max(0, Math.min(it.rows - 1, Math.floor(sheetAt(e, it).y / it.rowH)));

function capture(e, it) {
  e.preventDefault();
  try { it.canvas.setPointerCapture(e.pointerId); } catch { /* the pointer is gone */ }
}
function follow(it, id, handlers) {
  const on = Object.entries(handlers).map(([type, fn]) => [type, (ev) => { if (ev.pointerId === id) fn(ev); }]);
  for (const [type, fn] of on) it.canvas.addEventListener(type, fn);
  return () => { for (const [type, fn] of on) it.canvas.removeEventListener(type, fn); };
}

/* Follows the pointer until it lifts. Once it has gone far enough to be a drag (SLOP), move gets
   the cell under it (kept inside the grid with anyCell), whether that cell is new, and how far
   the pointer has come over the sheet (dx, dy); then end(dragged). Held at a lane's edge, the
   lane scrolls under it. Returns { move, up }, to pass on what orScroll has already seen. */
export function drag(e, it, move, { anyCell = false, end = null, abort = null } = {}) {
  capture(e, it);
  const from = sheetAt(e, it);
  const slop = SLOP[e.pointerType] ?? SLOP.mouse;
  let dragging = false;
  let last = cellAt(e, it);
  let at = e;
  let edge = 0;
  const step = () => {
    const p = sheetAt(at, it);
    const dx = p.x - from.x;
    const dy = p.y - from.y;
    if (!dragging && Math.hypot(dx, dy) < slop) return;
    dragging = true;
    const cell = anyCell ? nearestCell(at, it) : cellAt(at, it);
    if (!cell) return;
    const fresh = !last || cell.col !== last.col || cell.row !== last.row;
    last = cell;
    move({ ...cell, fresh, dx, dy, ev: at });
  };
  const scrollAtEdge = () => {
    edge = 0;
    const r = it.canvas.getBoundingClientRect();
    const side = (v, lo, hi) => (v < lo ? -1 : v > hi ? 1 : 0);
    const vx = side(at.clientX, r.left + GUTTER, r.right - 6);
    const vy = it.kind === 'roll' ? side(at.clientY, r.top + 6, r.bottom - 6) : 0;
    if (!dragging || !(vx || vy)) return;
    const was = [across, it.el.scrollTop];
    slideTo(across + vx * 6);
    it.el.scrollTop += vy * 5;
    if (was[0] === across && was[1] === it.el.scrollTop) return;
    step();
    edge = requestAnimationFrame(scrollAtEdge);
  };
  const onMove = (ev) => {
    at = ev;
    step();
    edge ||= requestAnimationFrame(scrollAtEdge);
  };
  const done = () => {
    off();
    cancelAnimationFrame(edge);
    it.abort = null;
  };
  const onUp = () => {
    done();
    end?.(dragging);
    page.lifted();
  };
  const off = follow(it, e.pointerId, { pointermove: onMove, pointerup: onUp, pointercancel: cancel });
  it.abort = () => { done(); abort?.(); };
  return { move: onMove, up: onUp };
}

/* A press that writes on an empty spot: write() does it (and returns its drag). The mouse and a
   Pencil write at once; a finger's press waits to see whether it scrolls. */
export function orScroll(e, it, write) {
  if (e.pointerType !== 'touch') { write(); return; }
  capture(e, it);
  let scrolling = false;
  let y = e.clientY;
  const path = trail(0, y, e.timeStamp);
  const done = () => { off(); it.abort = null; };
  const off = follow(it, e.pointerId, {
    pointermove(ev) {
      if (scrolling) {
        pan(it, 0, y - ev.clientY);
        y = ev.clientY;
        path.add(0, y, ev.timeStamp);
        return;
      }
      const dx = Math.abs(ev.clientX - e.clientX);
      const dy = Math.abs(ev.clientY - e.clientY);
      if (Math.hypot(dx, dy) < SLOP.touch) return;
      if (dy > dx) { scrolling = true; y = ev.clientY; return; }
      done();
      write()?.move(ev);
    },
    pointerup(ev) {
      done();
      if (scrolling) fling(it, ...path.speed(ev.timeStamp));
      else write()?.up(ev);
    },
    pointercancel: () => done(),
  });
  it.abort = done;
}

/* A press that drags the lanes along the loop (the ruler): tap(cell) if it never moved. */
export function slide(e, it, tap) {
  capture(e, it);
  let px = e.clientX;
  let moved = false;
  const path = trail(px, 0, e.timeStamp);
  const off = follow(it, e.pointerId, {
    pointermove(ev) {
      if (!moved && Math.abs(ev.clientX - e.clientX) < (SLOP[e.pointerType] ?? SLOP.mouse)) return;
      moved = true;
      pan(it, px - ev.clientX, 0);
      px = ev.clientX;
      path.add(px, 0, ev.timeStamp);
    },
    pointerup(ev) {
      off();
      if (!moved) tap(cellAt(e, it));
      else if (e.pointerType === 'touch') fling(it, ...path.speed(ev.timeStamp));
    },
    pointercancel: () => off(),
  });
}
