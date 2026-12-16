/* Spectrogram: a pattern, from a preset's points or from a child's finger on the board.

   A pattern is { k0, dur, line }: k0 is where it starts across the board (0-1), dur its seconds,
   line its pitch every STEP seconds as [[t, midi]] (t from 0), in one piece, the way
   SlideMatch.score reads a line.

   Works as a plain <script> (window.SpectroPattern) and in Node (tests). */
(function (root) {
  'use strict';

  const STEP = 0.04;

  /* [[t, midi]] (t rising) -> one point every STEP, glided between. */
  function even(pts) {
    const out = [];
    const t0 = pts[0][0];
    const t1 = pts[pts.length - 1][0];
    let j = 0;
    for (let t = t0; t <= t1 + 1e-9; t += STEP) {
      while (j < pts.length - 2 && pts[j + 1][0] < t) j++;
      const [ta, ma] = pts[j];
      const [tb, mb] = pts[Math.min(j + 1, pts.length - 1)];
      const m = tb > ta ? ma + ((mb - ma) * Math.min(1, (t - ta) / (tb - ta))) : ma;
      out.push([+(t - t0).toFixed(3), m]);
    }
    return out;
  }

  /* A moving average over n points each side, so a wobbly finger sings as one smooth slide. */
  function smooth(line, n) {
    return line.map(([t], i) => {
      let s = 0;
      let c = 0;
      for (let k = Math.max(0, i - n); k <= Math.min(line.length - 1, i + n); k++) { s += line[k][1]; c++; }
      return [t, s / c];
    });
  }

  /* A preset ({ pts: [[seconds, midi]] }) on a board SPAN seconds wide. */
  function fromPreset(p, span) {
    const line = smooth(even(p.pts), 2);
    return { k0: p.pts[0][0] / span, dur: line[line.length - 1][0], line };
  }

  /* A drawing: [[k, midi]] as the finger went (k across the board, 0-1). Only what goes on to
     the right counts (going back is ignored), and it's cut at the board's edge. null when it's
     shorter than min seconds. */
  function fromStroke(raw, span, min) {
    const pts = [];
    for (const [k, m] of raw) {
      if (k < 0 || k > 1) continue;
      if (!pts.length || k > pts[pts.length - 1][0]) pts.push([k, m]);
    }
    if (pts.length < 2) return null;
    const k0 = pts[0][0];
    const dur = (pts[pts.length - 1][0] - k0) * span;
    if (dur < min) return null;
    const line = smooth(smooth(even(pts.map(([k, m]) => [(k - k0) * span, m])), 3), 2);
    return { k0, dur: line[line.length - 1][0], line };
  }

  /* The line as SlideMatch.score reads it: pieces of [t, midi]. */
  const asLine = (p) => [p.line];

  /* The pitch at t seconds into the pattern. */
  function at(p, t) {
    const i = Math.max(0, Math.min(p.line.length - 1, Math.round(t / STEP)));
    return p.line[i][1];
  }

  root.SpectroPattern = { fromPreset, fromStroke, asLine, at, even, smooth, STEP };
})(typeof window !== 'undefined' ? window : globalThis);
