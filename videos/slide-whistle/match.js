/* Slide Whistle: how close a child's voice came to the whistle's slide.

   The whistle's line is [[t, midi], ...] pieces (seconds into its clip, the whistle's pitch).
   The voice is listen.js's frames ({ t, db, midi } every 40 ms; midi null when no pitch).
   Only the shape counts: children sing far lower than a slide whistle, and with a smaller range,
   so each line is measured against its own middle, and the voice's slides are stretched by
   STRETCH before they're compared.

   Works as a plain <script> (window.SlideMatch) and in Node (tests). */
(function (root) {
  'use strict';

  const STRETCH = 1.8; // one sung semitone is drawn (and compared) as this many of the whistle's
  const N = 32; // points each line is resampled to
  const MIN_SUNG = 0.5; // seconds of voice before a slide counts as sung
  const FLAT = 2; // a whistle line that moves less than this (semitones, spread) is a held note

  /* The whistle's points, in order, as one list. */
  const pointsOf = (line) => line.flat();

  /* The voiced frames of the singing, with a lone stray (an octave jump) taken out. */
  function voiceOf(frames) {
    const v = frames.filter((f) => f.midi != null);
    return v.filter((f, i) => {
      const near = v.slice(Math.max(0, i - 3), i + 4).map((x) => x.midi).sort((a, b) => a - b);
      return Math.abs(f.midi - near[near.length >> 1]) < 5;
    });
  }

  /* [[t, y]] resampled to N points evenly across its own time. */
  function resample(pts) {
    const t0 = pts[0][0];
    const t1 = pts[pts.length - 1][0];
    const out = [];
    let j = 0;
    for (let i = 0; i < N; i++) {
      const t = t0 + ((t1 - t0) * i) / (N - 1);
      while (j < pts.length - 2 && pts[j + 1][0] < t) j++;
      const [ta, ya] = pts[j];
      const [tb, yb] = pts[Math.min(j + 1, pts.length - 1)];
      out.push(tb > ta ? ya + ((yb - ya) * (t - ta)) / (tb - ta) : ya);
    }
    return out;
  }

  const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  const spread = (a) => {
    const m = mean(a);
    return Math.sqrt(mean(a.map((x) => (x - m) ** 2)));
  };

  /* { stars 0-3, sung (s), shape (0-1) }. 0 stars: not heard. */
  function score(line, frames) {
    const voice = voiceOf(frames);
    const sung = voice.length * 0.04;
    if (sung < MIN_SUNG) return { stars: 0, sung: +sung.toFixed(2), shape: 0 };
    const w = resample(pointsOf(line));
    const v = resample(voice.map((f) => [f.t, f.midi * STRETCH]));
    const ws = spread(w);
    const vs = spread(v);
    let shape;
    if (ws < FLAT) {
      // a held note: hold it steady
      shape = Math.max(0, 1 - Math.max(0, vs - 1.5) / 6);
    } else {
      // a slide: the two lines rise and fall together (correlation), and the voice moved too
      const wm = mean(w);
      const vm = mean(v);
      let c = 0;
      for (let i = 0; i < N; i++) c += (w[i] - wm) * (v[i] - vm);
      const r = vs > 0.3 ? c / (N * ws * vs) : 0;
      shape = Math.max(0, r) * Math.min(1, vs / (ws * 0.35));
    }
    const stars = shape >= 0.55 ? 3 : shape >= 0.25 ? 2 : 1;
    return { stars, sung: +sung.toFixed(2), shape: +shape.toFixed(2) };
  }

  root.SlideMatch = { score, voiceOf, resample, STRETCH };
})(typeof window !== 'undefined' ? window : globalThis);
