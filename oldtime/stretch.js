/* Plays a tune's recordings together at any speed without changing their pitch, for playing
   along slower (player.js). It runs on the audio thread (an AudioWorklet), so it keeps going
   with the screen locked.

   At full speed it plays the recordings as they are. Slower (or faster), it plays them in short
   overlapping pieces (WSOLA): each piece is taken from where the recording should be by now,
   nudged a few milliseconds to where it best lines up with the piece before, so the notes join
   up smoothly and keep their pitch. Every instrument takes its pieces from the same places
   (found on all of them together), so they stay together as they were recorded.

   A tune recorded rep by rep (reps.js) plays its reps in an order: plan() gives it, and each
   instrument's samples come from its own rep, a few milliseconds faded across at each rep's start.
   Everything here (where it is, what's lined up) is then counted the way it plays.

   Stretch is the part that does that, and is tried in Node (tests/oldtime.test.mjs). */

const FRAME = 0.045;   // seconds in a piece
const SEARCH = 0.012;  // how far a piece may be nudged, either way
const STEP = 4;        // the nudges tried first (then each sample near the best)
const FADE = 0.012;    // seconds faded across where one rep goes into another

export class Stretch {
  constructor(rate) {
    this.rate = rate;
    this.N = 2 ** Math.round(Math.log2(FRAME * rate));
    this.H = this.N / 2;
    this.T = Math.round((SEARCH * rate) / STEP) * STEP;
    // A Hann window: two overlapping by half add up to one.
    this.win = Float32Array.from({ length: this.N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / this.N));
    this.load([]);
  }

  /* The recordings, one Float32Array (or null) for each output. */
  load(stems) {
    this.stems = stems.map((s) => s || null);
    this.len = Math.max(0, ...this.stems.map((s) => (s ? s.length : 0)));
    this.ready = this.stems.map(() => new Float32Array(this.H));
    this.carry = this.stems.map(() => new Float32Array(this.H));
    // For a piece, and for lining pieces up: what's heard, and all of them together near it.
    this.got = new Float32Array(this.N);
    this.near = new Float32Array(2 * this.T + 2 * STEP + this.H);
    this.there = new Float32Array(this.H);
    this.was = new Float32Array(this.near.length);
    this.fade = Math.max(1, Math.round(FADE * this.rate));
    this.start(0, 1);
  }

  /* The order a rep tune's reps play in (reps.js's planOf, in seconds), or null for as recorded. */
  plan(p) {
    if (!p) { this.p = null; return; }
    const r = this.rate;
    this.p = { pre: Math.round(p.pre * r), len: p.len * r, stride: (p.len + (p.gap || 0)) * r, tail: Math.round((p.tail || 0) * r), segs: p.segs, outro: p.outro, end: p.end ?? -1 };
  }

  /* End: rep k is the outro (-1: not yet). */
  end(k) { if (this.p) this.p.end = k; }

  /* Where rep k starts (begin), as it plays, in samples; and where one slot of a recording is. */
  begin(k) { return k ? this.p.pre + Math.round(this.p.len * k) : 0; }
  slot(n) { return this.p.pre + Math.round(this.p.stride * (1 + n)); }

  /* The rep sample j is in (-1 past the end), and where instrument s's comes from for it (-1: silent). */
  seg(j) {
    const p = this.p;
    let k = j < this.begin(1) ? 0 : 1 + Math.floor((j - p.pre - p.len) / p.len);
    if (k > 0 && j < this.begin(k)) k--;
    if (k > 0 && j >= this.begin(k + 1)) k++;
    if (p.end >= 0 && k > p.end) return j < this.begin(p.end) + Math.round(p.len) + p.tail ? p.end : -1;
    return k < p.segs.length ? k : -1;
  }
  from(k, s) {
    if (!k) return 0;
    const n = k === this.p.end ? this.p.outro[s] : this.p.segs[k]?.[s];
    return n === undefined || n < 0 ? -1 : this.slot(n);
  }

  /* n samples of recording s as they're heard from j, into out from o (silence where there's none). */
  take(s, j, n, out, o = 0) {
    const x = this.stems[s];
    if (!x) { out.fill(0, o, o + n); return; }
    if (!this.p) {
      for (let i = 0; i < n; i++) { const q = j + i; out[o + i] = q >= 0 && q < x.length ? x[q] : 0; }
      return;
    }
    let i = 0;
    while (i < n) {
      const q = j + i;
      const k = q < 0 ? -1 : this.seg(q);
      if (k < 0) {
        // Silence till the next rep (before the start, or past the end).
        const to = q < 0 ? Math.min(n, i - q) : n;
        out.fill(0, o + i, o + to);
        i = to;
        continue;
      }
      const s0 = this.begin(k), next = k === this.p.end ? s0 + Math.round(this.p.len) + this.p.tail : this.begin(k + 1);
      const m = Math.min(n - i, next - q), here = this.from(k, s), base = here - s0;
      const was = k > 0 && q - s0 < this.fade ? this.from(k - 1, s) : -1, prev = was - this.begin(k - 1);
      for (let t = 0; t < m; t++) {
        const at = q + t, a = base + at;
        let v = here >= 0 && a >= 0 && a < x.length ? x[a] : 0;
        const into = at - s0;
        if (k > 0 && into < this.fade) {
          // The rep before, on a little: faded out as this one fades in.
          const b = prev + at, w = (into + 0.5) / this.fade;
          const u = was >= 0 && b >= 0 && b < x.length ? x[b] : 0;
          v = v * Math.sin(w * Math.PI / 2) + u * Math.cos(w * Math.PI / 2);
        }
        out[o + i + t] = v;
      }
      i += m;
    }
  }

  /* How long it plays, in samples: the plan's, or the longest recording. */
  get length() {
    if (!this.p) return this.len;
    return this.p.end >= 0 ? this.begin(this.p.end) + Math.round(this.p.len) + this.p.tail : this.begin(this.p.segs.length);
  }

  /* All of them together, n from j, into out. */
  mixed(j, n, out) {
    out.fill(0, 0, n);
    for (let s = 0; s < this.stems.length; s++) {
      if (!this.stems[s]) continue;
      if (this.was.length < n) this.was = new Float32Array(n);
      this.take(s, j, n, this.was, 0);
      for (let i = 0; i < n; i++) out[i] += this.was[i];
    }
  }

  /* From pos seconds, at speed (1 as recorded, 0.5 half as fast). */
  start(pos, speed) {
    this.speed = speed;
    this.src = Math.max(0, pos * this.rate);   // where the next piece should come from
    this.read = Math.round(this.src);           // at full speed: the next sample
    this.prev = null;                           // where the last piece came from
    this.at = this.H;                           // the next of ready to give out (none yet)
    for (const c of this.carry) c.fill(0);
  }

  /* n samples for each output, into outs (Float32Arrays, or null), from offset off. */
  fill(outs, off, n) {
    if (this.speed === 1) {
      for (let s = 0; s < this.stems.length; s++) {
        const o = outs[s];
        if (!this.stems[s] || !o) continue;
        if (!this.p) {
          const x = this.stems[s], end = Math.min(n, x.length - this.read);
          for (let i = 0; i < end; i++) o[off + i] = x[this.read + i];
        } else this.take(s, this.read, n, o, off);
      }
      this.read += n;
      return;
    }
    let done = 0;
    while (done < n) {
      if (this.at >= this.H) this.piece();
      const k = Math.min(n - done, this.H - this.at);
      for (let s = 0; s < this.stems.length; s++) {
        const o = outs[s];
        if (!o || !this.stems[s]) continue;
        o.set(this.ready[s].subarray(this.at, this.at + k), off + done);
      }
      this.at += k;
      done += k;
    }
  }

  /* The next piece: H samples ready for each, and the rest kept to overlap the one after. */
  piece() {
    const { N, H, win } = this;
    const p = Math.round(this.src);
    const a = this.prev === null ? p : this.best(p, this.prev + H);
    const got = this.got;
    for (let s = 0; s < this.stems.length; s++) {
      if (!this.stems[s]) continue;
      const ready = this.ready[s], carry = this.carry[s];
      this.take(s, a, N, got, 0);
      for (let i = 0; i < H; i++) {
        ready[i] = carry[i] + win[i] * got[i];
        carry[i] = win[i + H] * got[i + H];
      }
    }
    this.prev = a;
    this.src += H * this.speed;
    this.at = 0;
  }

  /* Near p, where the recordings sound most like they do at q (how the last piece went on). */
  best(p, q) {
    const { H, T, near, there } = this;
    const L = H, lo = p - T - STEP;
    this.mixed(lo, near.length, near);
    this.mixed(q, L, there);
    const score = (c, every) => {
      let dot = 0, e = 1e-9;
      for (let j = 0; j < L; j += every) {
        const v = near[c - lo + j], w = there[j];
        dot += v * w;
        e += v * v;
      }
      return dot / Math.sqrt(e);
    };
    let at = p, top = -Infinity;
    for (let d = -T; d <= T; d += STEP) {
      const v = score(p + d, STEP);
      if (v > top) { top = v; at = p + d; }
    }
    const close = at;
    for (let d = 1 - STEP; d < STEP; d++) {
      if (!d) continue;
      const v = score(close + d, 2);
      if (v > top) { top = v; at = close + d; }
    }
    return at;
  }
}

/* On the audio thread: one output for each instrument. Messages:
     { load: [Float32Array | null, ...] }   the recordings (sent over, not copied)
     { play: { at, pos, speed } }           start at the context's time at, from pos seconds
     { stop: true }                         silence
     { plan: reps.js's planOf() | null }    a rep tune's order, or as recorded
     { end: k }                             rep k is the outro (-1: not yet) */
if (typeof registerProcessor === 'function') {
  registerProcessor('oldtime-stretch', class extends AudioWorkletProcessor {
    constructor() {
      super();
      this.engine = new Stretch(sampleRate);
      this.playing = false;
      this.from = 0;
      this.port.onmessage = ({ data }) => {
        if (data.load) { this.engine.load(data.load); this.playing = false; }
        if (data.play) {
          this.engine.start(data.play.pos, data.play.speed);
          this.from = Math.round(data.play.at * sampleRate);
          this.playing = true;
        }
        if (data.stop) this.playing = false;
        if ('plan' in data) this.engine.plan(data.plan);
        if ('end' in data) this.engine.end(data.end);
      };
    }

    process(inputs, outputs) {
      if (!this.playing) return true;
      const n = outputs[0][0].length;
      const off = Math.max(0, this.from - currentFrame);
      if (off >= n) return true;
      this.engine.fill(outputs.map((o) => o[0] || null), off, n - off);
      return true;
    }
  });
}
