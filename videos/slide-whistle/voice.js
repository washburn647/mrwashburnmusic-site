/* Slide Whistle: the student's line, from listen.js's measurements as they come in.

   - It starts only once they're singing: a steady pitch for STEADY frames in a row (a cough,
     a clap or the room doesn't start it), and its time starts there.
   - A stray (the pitch finder jumping an octave, or a blip) is left out; a real leap, held,
     is kept. Short dropouts are bridged; a longer one breaks the line.
   - The pitch is smoothed a little, so the line reads as one voice sliding.

   Kept in memory only, and only while the student sings. Works as a plain <script>
   (window.SlideVoice) and in Node (tests). */
(function (root) {
  'use strict';

  const STEP = 0.04; // seconds between measurements (listen.js's)
  const STEADY = 3; // frames in a row, within HOLD semitones, that start the line
  const HOLD = 1.5;
  const JUMP = 4; // semitones from the line's recent pitch that look like a stray
  const LEAP = 3; // frames in a row that make a jump a real leap
  const BRIDGE = 3; // unvoiced frames bridged without breaking the line
  const SMOOTH = 0.45; // how much of each new frame the line takes

  const median = (a) => {
    const s = [...a].sort((x, y) => x - y);
    return s[s.length >> 1];
  };

  function createTrace() {
    let t0 = null; // when the singing started (seconds into the listening)
    let pend = []; // voiced frames not yet steady enough to start
    let odd = []; // frames that jumped away, in case they're a real leap
    let missing = 0; // unvoiced frames in a row
    let quiet = 0; // seconds since the last voice
    let shown = null; // the smoothed pitch
    const recent = [];
    const pts = []; // { t (s since t0), m (smoothed midi), gap (starts a new piece) }
    const heard = []; // the accepted frames, unsmoothed, for the stars: { t, midi }
    let gap = false;

    function take(f, midi) {
      recent.push(midi);
      if (recent.length > 5) recent.shift();
      shown = shown == null || gap ? midi : shown + SMOOTH * (midi - shown);
      pts.push({ t: f.t - t0, m: shown, gap });
      heard.push({ t: f.t - t0, midi });
      gap = false;
    }

    return {
      /* One measurement ({ t, db, midi }). */
      push(f) {
        if (f.midi == null) {
          pend = [];
          odd = [];
          if (t0 != null) {
            quiet += STEP;
            if (++missing > BRIDGE) gap = true;
          }
          return;
        }
        if (t0 == null) {
          pend.push(f);
          while (pend.length && Math.abs(pend[0].midi - median(pend.map((x) => x.midi))) > HOLD) pend.shift();
          if (pend.length >= STEADY) {
            const ms = pend.map((x) => x.midi);
            if (Math.max(...ms) - Math.min(...ms) <= HOLD * 2) {
              t0 = pend[0].t;
              for (const p of pend) take(p, p.midi);
              pend = [];
            } else pend.shift();
          }
          return;
        }
        missing = 0;
        quiet = 0;
        const now = median(recent);
        let m = f.midi;
        // an octave slip: fold it back
        for (const o of [-12, 12]) if (Math.abs(m + o - now) < Math.abs(m - now) && Math.abs(m + o - now) < 2) m += o;
        if (Math.abs(m - now) > JUMP) {
          odd.push({ f, m });
          if (odd.length >= LEAP && Math.max(...odd.map((x) => x.m)) - Math.min(...odd.map((x) => x.m)) <= HOLD * 2) {
            recent.length = 0;
            for (const x of odd) take(x.f, x.m);
            odd = [];
          }
          return;
        }
        odd = [];
        take(f, m);
      },
      get started() { return t0 != null; },
      /* seconds since the singing started, at measurement t */
      since(t) { return t0 == null ? 0 : t - t0; },
      get quiet() { return quiet; },
      get points() { return pts; },
      get heard() { return heard; },
    };
  }

  /* Where to draw the voice: it starts where the whistle's line started, goes up and down
     STRETCH times as far as the voice does, and the whole line moves to stay on the board. */
  const STRETCH = 1.4;
  function place(points, start, lo, hi) {
    if (!points.length) return () => start;
    const a = points[0].m;
    let lowest = Infinity;
    let highest = -Infinity;
    for (const p of points) {
      lowest = Math.min(lowest, p.m);
      highest = Math.max(highest, p.m);
    }
    const top = start + (highest - a) * STRETCH;
    const bottom = start + (lowest - a) * STRETCH;
    let shift = 0;
    if (top - bottom > hi - lo) shift = (hi + lo) / 2 - (top + bottom) / 2;
    else if (top > hi) shift = hi - top;
    else if (bottom < lo) shift = lo - bottom;
    return (m) => start + (m - a) * STRETCH + shift;
  }

  root.SlideVoice = { createTrace, place, STRETCH };
})(typeof window !== 'undefined' ? window : globalThis);
