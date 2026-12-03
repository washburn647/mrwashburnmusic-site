/* The tune maker: notes on a five-line staff that waves along under the homepage's photos.
   - Drag a note up or down to change it, sideways to move it (onto any line of the staff).
   - Tap the staff after the last note to add one there; the length buttons set the length of the
     note picked (or of the next one added); the bin takes the picked note out.
   - Keys: ↑ ↓ change the picked note, ← → pick the one before or after (with Shift, move it),
     Delete takes it out.
   The studio's homepage editor uses it too, to write the tunes. Nothing here is sent anywhere. */
import { LOW, HIGH, LENGTHS, MAX_NOTES } from './clean.js';

/* A colour for each note name, from E (the bottom line) up: the colours of Boomwhackers. */
export const COLORS = ['#E0A800', '#5E9E2E', '#0E9384', '#6B4FA8', '#D2468C', '#DC3B30', '#EC7F1A'];
const LETTERS = ['E', 'F', 'G', 'A', 'B', 'C', 'D'];
const NAMES = { 0.5: 'eighth note', 1: 'quarter note', 1.5: 'dotted quarter note', 2: 'half note' };
const mod7 = (n) => ((n % 7) + 7) % 7;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const BEAT = 0.5;   // seconds

/* The treble clef is Bravura's (SIL Open Font License), as drawn by VexFlow. Its box is 0 60 40 80. */
const CLEF = 'M20.191 93.208C20.135 92.731,20.191 92.703,20.444 92.45C24.824 88.378,28.138 83.24,28.138 77.034C28.138 73.524,27.155 70.042,25.498 67.627C24.881 66.729,23.842 65.606,23.392 65.606C22.831 65.606,21.567 66.644,20.781 67.543C17.776 70.856,16.794 75.911,16.794 80.123C16.794 82.454,17.102 85.093,17.383 86.75C17.468 87.227,17.496 87.311,17.018 87.733C11.178 92.534,5 98.319,5 106.49C5 113.51,9.802 120.193,19.714 120.193C20.641 120.193,21.708 120.109,22.522 119.94C22.943 119.856,23.027 119.828,23.112 120.305C23.589 123.029,24.207 126.539,24.207 128.449C24.207 134.43,20.163 135.16,17.776 135.16C15.586 135.16,14.547 134.514,14.547 133.98C14.547 133.7,14.912 133.587,15.839 133.278C17.102 132.913,18.535 131.846,18.535 129.488C18.535 127.269,17.131 125.36,14.66 125.36C11.964 125.36,10.335 127.522,10.335 130.021C10.335 132.632,11.908 136.62,18.029 136.62C20.725 136.62,25.976 135.384,25.976 128.533C25.976 126.202,25.246 122.383,24.824 119.856C24.74 119.379,24.768 119.435,25.33 119.182C29.43 117.554,32.125 114.128,32.125 109.551C32.125 104.384,28.334 99.807,22.382 99.807C21.343 99.807,21.343 99.807,21.202 99.077M24.01 71.867C25.33 71.867,26.425 72.962,26.425 75.181C26.425 79.674,22.578 83.324,19.405 86.104C19.124 86.357,18.956 86.3,18.872 85.767C18.703 84.728,18.619 83.352,18.619 82.06C18.619 75.742,21.539 71.867,24.01 71.867M19.602 99.414C19.714 100.172,19.714 100.144,18.984 100.369C15.446 101.576,13.115 104.777,13.115 108.231C13.115 111.853,15.025 114.437,17.776 115.391C18.113 115.504,18.591 115.616,18.872 115.616C19.18 115.616,19.349 115.419,19.349 115.167C19.349 114.886,19.04 114.774,18.759 114.661C17.046 113.931,15.839 112.19,15.839 110.337C15.839 108.006,17.411 106.293,19.882 105.591C20.528 105.423,20.612 105.479,20.697 105.928L22.718 117.975C22.803 118.424,22.747 118.424,22.157 118.536C21.511 118.649,20.697 118.733,19.882 118.733C12.806 118.733,8.229 114.802,8.229 109.186C8.229 106.799,8.65 103.598,11.992 99.807C14.435 97.111,16.288 95.595,18.17 94.079C18.591 93.742,18.675 93.798,18.759 94.219M22.382 105.844C22.297 105.339,22.353 105.226,22.831 105.283C26.116 105.563,28.812 108.315,28.812 111.853C28.812 114.409,27.267 116.458,25.021 117.61C24.544 117.834,24.459 117.834,24.375 117.357';
const FLAG = 'M0 0C1 7 12 9 9 22C10 12 4 10 0 8Z';
const SVG = 'http://www.w3.org/2000/svg';

function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else node.setAttribute(k, v);
  }
  node.append(...kids);
  return node;
}
function svg(tag, attrs = {}, ...kids) {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...kids);
  return node;
}

export const noteName = (x) => `${LETTERS[mod7(x.n)]}, ${NAMES[x.beats] || NAMES[1]}`;

/* How the staff waves: the height of its bottom line at x, in px, for a staff whose lines are ts apart. */
export const wave = (x, ts) => ts * (0.5 * Math.sin(x / (ts * 10.5)) + 0.28 * Math.sin(x / (ts * 3.9) + 1.3));

/* The little pictures on the length buttons, and the bin. */
function lengthIcon(beats) {
  const half = beats === 2;
  return svg('svg', { viewBox: '0 0 24 32', 'aria-hidden': 'true', class: 'tune-icon' },
    svg('ellipse', { cx: 9, cy: 25, rx: 6.2, ry: 4.4, transform: 'rotate(-22 9 25)', fill: half ? 'none' : 'currentColor', stroke: 'currentColor', 'stroke-width': half ? 2.6 : 0 }),
    svg('rect', { x: 13.2, y: 3, width: 2.4, height: 22, rx: 1, fill: 'currentColor' }),
    ...(beats === 0.5 ? [svg('path', { d: 'M15.6 3C16 8 22 9 21 17C20.5 12 18 11 15.6 10Z', fill: 'currentColor' })] : []),
    ...(beats === 1.5 ? [svg('circle', { cx: 20.5, cy: 25, r: 2.2, fill: 'currentColor' })] : []));
}
function binIcon() {
  return svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', class: 'tune-icon' },
    svg('path', { d: 'M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10.5 11v6M13.5 11v6', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
}

export class TuneMaker {
  /* band: where the staff goes (as wide as it should wave). bar: where the buttons go.
     ring(n, delay, length) sounds a note; onChange(notes) after every change; onPlayed(notes)
     when the tune has played to its end.
     inset() says where the notes may go, as { left, right } in px from the band's left edge. */
  constructor(band, bar, { ring = () => {}, onChange = () => {}, onPlayed = () => {}, inset = null } = {}) {
    this.band = band;
    this.ring = ring;
    this.onChange = onChange;
    this.onPlayed = onPlayed;
    this.inset = inset || (() => ({ left: 0, right: band.clientWidth }));
    this.notes = [];
    this.sel = -1;
    this.length = 1;
    this.timers = [];
    this.cols = [];
    this.geo = null;
    this.drag = null;

    band.classList.add('tune-band');
    this.lines = svg('svg', { class: 'tune-lines', 'aria-hidden': 'true' });
    this.add = el('button', { class: 'tune-add', type: 'button', 'aria-label': 'Add a note' });
    this.ghost = el('span', { class: 'tune-ghost', 'aria-hidden': 'true' });
    band.replaceChildren(this.lines, this.add, this.ghost);

    this.playBtn = el('button', { class: 'tune-play', type: 'button', 'aria-label': 'Play' }, el('i'));
    this.slot = el('div', { class: 'tune-slot' });
    this.lenBtns = LENGTHS.map((b) => {
      const btn = el('button', { class: 'tune-len', type: 'button', 'aria-label': NAMES[b], 'aria-pressed': 'false' }, lengthIcon(b));
      btn.addEventListener('click', () => this.setLength(b));
      return btn;
    });
    this.delBtn = el('button', { class: 'tune-del', type: 'button', 'aria-label': 'Take out the note' }, binIcon());
    bar.classList.add('tune-bar');
    bar.replaceChildren(this.playBtn, this.slot, el('div', { class: 'tune-tools' }, el('div', { class: 'tune-lens' }, ...this.lenBtns), this.delBtn));

    this.playBtn.addEventListener('click', () => (this.timers.length ? this.stop() : this.play()));
    this.delBtn.addEventListener('click', () => this.remove(this.sel));
    this.add.addEventListener('pointermove', (e) => this.showGhost(e));
    this.add.addEventListener('pointerleave', () => this.hideGhost());
    this.add.addEventListener('focus', () => this.showGhost(null));
    this.add.addEventListener('blur', () => this.hideGhost());
    this.add.addEventListener('click', (e) => {
      const at = e.detail ? this.point(e) : null;
      const n = at ? this.pitchAt(at.x, at.y, this.line(this.notes.length)) : (this.notes.at(-1)?.n ?? 4);
      this.insert(this.notes.length, n);
      if (!e.detail) this.add.focus();
    });
    this.add.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft' && this.cols.length) { e.preventDefault(); this.focusNote(this.cols.length - 1); }
    });
    document.addEventListener('pointerdown', (e) => {
      if (this.sel >= 0 && !e.target.closest?.('.tune-band, .tune-bar')) this.pick(-1);
    });

    let width = 0;
    new ResizeObserver(() => {
      if (band.clientWidth && band.clientWidth !== width) { width = band.clientWidth; this.layout(); }
    }).observe(band);
  }

  /* ---------- The tune ---------- */

  set(notes) {
    this.stop();
    this.notes = notes.map((x) => ({ n: x.n, beats: x.beats }));
    this.sel = -1;
    this.build();
    this.drop();
  }
  /* The notes drop onto the staff. */
  drop() {
    clearTimeout(this.dropTimer);
    this.band.classList.remove('fresh');
    void this.band.offsetWidth;
    this.band.classList.add('fresh');
    this.dropTimer = setTimeout(() => this.band.classList.remove('fresh'), 1200);
  }
  get() { return this.notes.map((x) => ({ n: x.n, beats: x.beats })); }
  changed() { this.onChange(this.get()); }

  insert(i, n) {
    if (this.notes.length >= MAX_NOTES) return;
    this.stop();
    this.notes.splice(i, 0, { n: clamp(n, LOW, HIGH), beats: this.length });
    this.sel = i;
    this.build();
    this.ring(this.notes[i].n);
    this.ping(i);
    this.changed();
  }

  remove(i) {
    if (i < 0 || i >= this.notes.length) return;
    this.stop();
    const hadFocus = this.band.contains(document.activeElement);
    this.notes.splice(i, 1);
    this.sel = this.notes.length ? Math.min(i, this.notes.length - 1) : -1;
    this.build();
    if (hadFocus) (this.sel >= 0 ? this.cols[this.sel] : this.add).focus({ preventScroll: true });
    this.changed();
  }

  setLength(b) {
    this.length = b;
    const x = this.notes[this.sel];
    if (x && x.beats !== b) {
      this.stop();
      x.beats = b;
      this.draw(this.sel);
      this.ring(x.n, 0, Math.max(0.4, b * BEAT * 1.6));
      this.changed();
    }
    this.showTools();
  }

  pick(i) {
    this.sel = i;
    this.cols.forEach((c, k) => c.classList.toggle('sel', k === i));
    if (this.notes[i]) this.length = this.notes[i].beats;
    this.showTools();
  }

  showTools() {
    const b = this.notes[this.sel]?.beats ?? this.length;
    this.lenBtns.forEach((btn, k) => btn.setAttribute('aria-pressed', String(LENGTHS[k] === b)));
    this.delBtn.disabled = this.sel < 0;
  }

  /* ---------- Playing ---------- */

  play() {
    this.stop();
    if (!this.notes.length) return;
    this.playBtn.classList.add('playing');
    this.playBtn.setAttribute('aria-label', 'Stop');
    let at = 60;
    this.notes.forEach((x, i) => {
      this.timers.push(setTimeout(() => { this.ring(x.n, 0, Math.max(0.35, x.beats * BEAT * 1.6)); this.ping(i); }, at));
      at += x.beats * BEAT * 1000;
    });
    this.timers.push(setTimeout(() => { this.stop(); this.onPlayed(this.get()); }, at + 150));
  }

  stop() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.playBtn.classList.remove('playing');
    this.playBtn.setAttribute('aria-label', 'Play');
  }

  ping(i) {
    const c = this.cols[i];
    if (!c) return;
    c.classList.remove('ping');
    void c.offsetWidth;
    c.classList.add('ping');
  }

  /* ---------- Drawing ---------- */

  build() {
    this.cols.forEach((c) => c.remove());
    this.cols = this.notes.map((_, i) => {
      const c = el('button', { class: 'tn', type: 'button' });
      c.addEventListener('pointerdown', (e) => this.down(e, c));
      c.addEventListener('pointermove', (e) => this.move(e));
      c.addEventListener('pointerup', (e) => this.up(e));
      c.addEventListener('pointercancel', (e) => this.up(e, true));
      c.addEventListener('click', (e) => { if (!e.detail) { const k = this.cols.indexOf(c); this.pick(k); this.ring(this.notes[k].n); this.ping(k); } });
      c.addEventListener('keydown', (e) => this.key(e, c));
      this.band.insertBefore(c, this.add);
      return c;
    });
    this.cols.forEach((_, i) => this.draw(i));
    this.layout();
    this.pick(this.sel);
  }

  /* One note's picture: its head (with a face, for the kids), stem, flag, dot and ledger line. */
  draw(i) {
    const c = this.cols[i];
    const x = this.notes[i];
    const up = x.n < 4;
    const held = this.drag?.moved && this.drag.c === c;
    c.className = `tn ${up ? 'up' : 'down'} b${String(x.beats).replace('.', '')}${i === this.sel ? ' sel' : ''}${held ? ' held' : ''}`;
    c.style.setProperty('--c', COLORS[mod7(x.n)]);
    c.setAttribute('aria-label', noteName(x));
    const fig = el('span', { class: 'tn-fig', 'aria-hidden': 'true' });
    if (x.n <= -2 || x.n >= 10) fig.append(el('i', { class: 'tn-ledger' }));
    fig.append(el('i', { class: 'tn-stem' }));
    if (x.beats === 0.5) fig.append(svg('svg', { class: 'tn-flag', viewBox: '0 0 12 24' }, svg('path', { d: FLAG })));
    fig.append(el('i', { class: 'tn-head' }, el('i', { class: 'face' })));
    if (x.beats === 1.5) fig.append(el('i', { class: `tn-dot${x.n % 2 === 0 ? ' online' : ''}` }));
    c.replaceChildren(fig);
    if (this.geo) this.place(i);
  }

  layout() {
    const W = this.band.clientWidth;
    if (!W) return;
    const ts = parseFloat(getComputedStyle(this.band).getPropertyValue('--ts')) || 16;
    const { left, right } = this.inset();
    const start = left + ts * 5;
    const room = Math.max(ts * 6, right - start);
    const slots = this.notes.length + (this.notes.length < MAX_NOTES ? 1 : 0);
    const fit = Math.max(2, Math.floor(room / (ts * 2.3)));
    const lines = Math.max(1, Math.ceil(slots / fit));
    const per = Math.max(1, Math.ceil(slots / lines));
    const gap = Math.min(ts * 3.2, room / per);
    const sysH = ts * 9.4;
    const mid = ts * 6.5;
    this.geo = { ts, W, left, right, start, gap, per, lines, sysH, mid };
    this.band.style.height = `${lines * sysH}px`;

    // Five lines for each line of music, all the way across, and a clef at the start of each.
    const paths = [];
    const step = 6;
    for (let s = 0; s < lines; s++) {
      for (let k = 0; k < 5; k++) {
        let d = '';
        for (let x = 0; x <= W + step; x += step) d += `${x ? 'L' : 'M'}${x} ${(this.base(x, s) - k * ts).toFixed(1)}`;
        paths.push(svg('path', { d, class: 'tune-line' }));
      }
      const cx = left + ts * 0.3;
      const scale = ts / 10;
      const top = this.base(cx + ts * 2, s) - ts * 6;
      paths.push(svg('path', { d: CLEF, class: 'tune-clef', transform: `translate(${cx.toFixed(1)} ${(top - 60 * scale).toFixed(1)}) scale(${scale})` }));
    }
    this.lines.setAttribute('viewBox', `0 0 ${W} ${lines * sysH}`);
    this.lines.setAttribute('width', W);
    this.lines.setAttribute('height', lines * sysH);
    this.lines.replaceChildren(...paths);

    this.cols.forEach((_, i) => this.place(i));
    this.placeAdd();
  }

  /* The bottom line's height on line s of the music, at x. */
  base(x, s) { return s * this.geo.sysH + this.geo.mid + wave(x + s * this.geo.ts * 17, this.geo.ts); }
  line(i) { return Math.floor(i / this.geo.per); }
  slotX(i) { return this.geo.start + ((i % this.geo.per) + 0.5) * this.geo.gap; }

  place(i, x = this.slotX(i), s = this.line(i)) {
    const c = this.cols[i];
    const { gap, sysH } = this.geo;
    c.style.left = `${x - gap / 2}px`;
    c.style.top = `${s * sysH}px`;
    c.style.width = `${gap}px`;
    c.style.height = `${sysH}px`;
    c.firstChild.style.left = `${gap / 2}px`;
    c.firstChild.style.top = `${this.base(x, s) - s * sysH - this.notes[i].n * this.geo.ts / 2}px`;
  }

  placeAdd() {
    const i = this.notes.length;
    const full = i >= MAX_NOTES;
    this.add.hidden = full;
    if (full) return;
    const { gap, sysH, right } = this.geo;
    const s = this.line(i);
    const x0 = this.slotX(i) - gap / 2;
    Object.assign(this.add.style, { left: `${x0}px`, top: `${s * sysH}px`, width: `${Math.max(gap, right - x0)}px`, height: `${sysH}px` });
  }

  /* ---------- Pointing ---------- */

  point(e) {
    const r = this.band.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  pitchAt(x, y, s) {
    return clamp(Math.round((this.base(x, s) - y) / (this.geo.ts / 2)), LOW, HIGH);
  }

  showGhost(e) {
    if (!this.geo) return;
    const i = this.notes.length;
    const s = this.line(i);
    const x = this.slotX(i);
    const n = e ? this.pitchAt(x, this.point(e).y, s) : (this.notes.at(-1)?.n ?? 4);
    this.ghost.className = `tune-ghost on ${n < 4 ? 'up' : 'down'}`;
    this.ghost.style.setProperty('--c', COLORS[mod7(n)]);
    this.ghost.style.left = `${x}px`;
    this.ghost.style.top = `${this.base(x, s) - n * this.geo.ts / 2}px`;
    this.ghost.classList.toggle('ledger', n <= -2 || n >= 10);
  }
  hideGhost() { this.ghost.className = 'tune-ghost'; }

  down(e, c) {
    if (e.button > 0 || this.drag) return;
    e.preventDefault();
    this.stop();
    const i = this.cols.indexOf(c);
    c.focus({ preventScroll: true });
    try { c.setPointerCapture(e.pointerId); } catch { /* gone */ }
    this.drag = { c, i, id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false, n0: this.notes[i].n, s0: this.line(i), from: i };
    this.pick(i);
  }

  move(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6) return;
    if (!d.moved) { d.moved = true; d.c.classList.add('held'); this.band.classList.add('dragging'); }
    const { x, y } = this.point(e);
    const { start, gap, per, lines, sysH, right } = this.geo;
    const s = clamp(Math.floor(y / sysH), 0, lines - 1);
    const col = clamp(Math.floor((x - start) / gap), 0, per - 1);
    const to = clamp(s * per + col, 0, this.notes.length - 1);
    if (to !== d.i) {
      const [note] = this.notes.splice(d.i, 1);
      this.notes.splice(to, 0, note);
      const [col0] = this.cols.splice(d.i, 1);
      this.cols.splice(to, 0, col0);
      d.i = to;
      this.sel = to;
      this.cols.forEach((_, k) => { if (k !== to) this.place(k); });
    }
    // Up and down from where it was picked up, a step for each half space, so it keeps its pitch
    // while it rides the wave sideways; on another line of music, from the same place on that line.
    const dy = e.clientY - d.y0 - (s - d.s0) * sysH;
    const n = clamp(d.n0 - Math.round(dy / (this.geo.ts / 2)), LOW, HIGH);
    const note = this.notes[d.i];
    if (n !== note.n) {
      note.n = n;
      this.draw(d.i);
      this.ring(n, 0, 0.5);
    }
    this.place(d.i, clamp(x, start, right), s);
  }

  up(e, cancelled = false) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    this.drag = null;
    d.c.classList.remove('held');
    this.band.classList.remove('dragging');
    if (d.moved) {
      if (d.i !== d.from) {
        // The notes in the page in their new order too, for keys and screen readers.
        for (const c of this.cols) this.band.insertBefore(c, this.add);
        d.c.focus({ preventScroll: true });
      }
      this.layout();
      this.pick(d.i);
      if (d.i !== d.from || this.notes[d.i].n !== d.n0) this.changed();
    } else if (!cancelled) {
      this.ring(this.notes[d.i].n);
      this.ping(d.i);
    }
  }

  key(e, c) {
    const i = this.cols.indexOf(c);
    const x = this.notes[i];
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const n = clamp(x.n + (e.key === 'ArrowUp' ? 1 : -1), LOW, HIGH);
      if (n === x.n) return;
      this.stop();
      x.n = n;
      this.pick(i);
      this.draw(i);
      this.ring(n);
      this.changed();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const j = i + (e.key === 'ArrowLeft' ? -1 : 1);
      if (e.shiftKey) {
        if (j < 0 || j >= this.notes.length) return;
        this.stop();
        [this.notes[i], this.notes[j]] = [this.notes[j], this.notes[i]];
        this.sel = j;
        this.build();
        this.cols[j].focus({ preventScroll: true });
        this.changed();
      } else if (j >= this.notes.length) {
        this.add.focus();
      } else if (j >= 0) {
        this.focusNote(j);
      }
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      this.remove(i);
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      this.focusNote(e.key === 'Home' ? 0 : this.notes.length - 1);
    }
  }

  focusNote(i) {
    const c = this.cols[i];
    if (!c) return;
    c.focus({ preventScroll: true });
    this.pick(i);
  }
}
