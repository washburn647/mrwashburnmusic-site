/* Plays a tune's recordings together at any speed without changing their pitch, for playing
   along slower (player.js). It runs on the audio thread (an AudioWorklet), so it keeps going
   with the screen locked.

   At full speed it plays the recordings as they are. Slower (or faster), it plays them in short
   overlapping pieces (WSOLA): each piece is taken from where the recording should be by now,
   nudged a few milliseconds to where it best lines up with the piece before, so the notes join
   up smoothly and keep their pitch. Every instrument takes its pieces from the same places
   (found on all of them together), so they stay together as they were recorded.

   Stretch is the part that does that, and is tried in Node (tests/oldtime.test.mjs). */

const FRAME = 0.045;   // seconds in a piece
const SEARCH = 0.012;  // how far a piece may be nudged, either way
const STEP = 4;        // the nudges tried first (then each sample near the best)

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
    // All of them together, for lining the pieces up.
    this.mix = new Float32Array(this.stems.some(Boolean) ? this.len : 0);
    for (const s of this.stems) if (s) for (let i = 0; i < s.length; i++) this.mix[i] += s[i];
    this.ready = this.stems.map(() => new Float32Array(this.H));
    this.carry = this.stems.map(() => new Float32Array(this.H));
    this.start(0, 1);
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
        const x = this.stems[s], o = outs[s];
        if (!x || !o) continue;
        const end = Math.min(n, x.length - this.read);
        for (let i = 0; i < end; i++) o[off + i] = x[this.read + i];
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
    for (let s = 0; s < this.stems.length; s++) {
      const x = this.stems[s];
      if (!x) continue;
      const ready = this.ready[s], carry = this.carry[s];
      for (let i = 0; i < H; i++) {
        const j = a + i, k = j + H;
        ready[i] = carry[i] + (j >= 0 && j < x.length ? win[i] * x[j] : 0);
        carry[i] = k >= 0 && k < x.length ? win[i + H] * x[k] : 0;
      }
    }
    this.prev = a;
    this.src += H * this.speed;
    this.at = 0;
  }

  /* Near p, where the recordings sound most like they do at q (how the last piece went on). */
  best(p, q) {
    const { H, T, mix } = this;
    const L = H;
    const score = (c, every) => {
      let dot = 0, e = 1e-9;
      for (let j = 0; j < L; j += every) {
        const v = c + j >= 0 && c + j < mix.length ? mix[c + j] : 0;
        const w = q + j >= 0 && q + j < mix.length ? mix[q + j] : 0;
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
    const near = at;
    for (let d = 1 - STEP; d < STEP; d++) {
      if (!d) continue;
      const v = score(near + d, 2);
      if (v > top) { top = v; at = near + d; }
    }
    return at;
  }
}

/* On the audio thread: one output for each instrument. Messages:
     { load: [Float32Array | null, ...] }   the recordings (sent over, not copied)
     { play: { at, pos, speed } }           start at the context's time at, from pos seconds
     { stop: true }                         silence */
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
