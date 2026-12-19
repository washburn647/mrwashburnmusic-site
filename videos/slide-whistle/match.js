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

  const z = (a) => {
    const m = mean(a);
    const sd = spread(a) || 1;
    return a.map((x) => (x - m) / sd);
  };
  const clamp = (x) => Math.max(0, Math.min(1, x));

  /* How much of the whistle's ups and downs the voice made, in the same places: the line in
     SEGS pieces; where the whistle moves clearly, the voice must move the same way. */
  function turns(w, v, ws) {
    const SEGS = 16;
    const at = (a, k) => a[Math.round((k * (N - 1)) / SEGS)];
    let n = 0;
    let ok = 0;
    for (let k = 0; k < SEGS; k++) {
      const dw = at(w, k + 1) - at(w, k);
      if (Math.abs(dw) < ws * 0.15) continue;
      n++;
      const dv = at(v, k + 1) - at(v, k);
      if (Math.sign(dv) === Math.sign(dw) && Math.abs(dv) > Math.abs(dw) * 0.2) ok++;
    }
    return n ? ok / n : 1;
  }

  /* { stars 0-3, sung (s), shape (0-1) }. 0 stars: not heard.
     A slide's shape is four things: the voice's line laid over the whistle's (each against its
     own middle and spread), its ups and downs in the same places, moving far enough
     (RANGE of the whistle's spread, sung semitones counted STRETCH times), and taking about
     as long. 3 stars at THREE or more, 2 at TWO. */
  const THREE = 0.78;
  const TWO = 0.55;
  const RANGE = 0.5;
  const WARPS = [1, 0.8, 0.9, 1.12, 1.25];
  /* pts resampled with their time bent: u -> u^g across their own span */
  function warp(pts, g) {
    const t0 = pts[0][0];
    const len = pts[pts.length - 1][0] - t0 || 1;
    return resample(pts.map(([t, y]) => [t0 + len * ((t - t0) / len) ** (1 / g), y]));
  }
  /* o.three, o.two: the shape needed for 3 and 2 stars (THREE, TWO by default).
     o.stretch: how many of the line's semitones one sung semitone counts as (STRETCH, for the
     whistle; 1 for a line in the children's own range, as Spectrogram's are). */
  function score(line, frames, o = {}) {
    const k = o.stretch ?? STRETCH;
    const voice = voiceOf(frames);
    const sung = voice.length * 0.04;
    if (sung < MIN_SUNG) return { stars: 0, sung: +sung.toFixed(2), shape: 0 };
    const wp = pointsOf(line);
    const w = resample(wp);
    const vp = voice.map((f) => [f.t, f.midi * k]);
    const v = resample(vp);
    const ws = spread(w);
    const vs = spread(v);
    const long = (voice[voice.length - 1].t - voice[0].t) / (wp[wp.length - 1][0] - wp[0][0]);
    const time = long < 0.5 ? long / 0.5 : long > 1.8 ? clamp(1.8 / long) : 1;
    let shape;
    if (ws < FLAT) {
      // a held note: hold it steady
      shape = clamp(1 - Math.max(0, vs - 1) / 4) * time;
    } else {
      // children run a little ahead or behind along the way: the best of a few even stretches
      const zw = z(w);
      const moved = clamp(vs / (ws * RANGE));
      let best = 0;
      for (const g of WARPS) {
        const vg = g === 1 ? v : warp(vp, g);
        const zv = z(vg);
        let c = 0;
        let d = 0;
        for (let i = 0; i < N; i++) { c += zw[i] * zv[i]; d += (zw[i] - zv[i]) ** 2; }
        const r = clamp(c / N);
        const fit = clamp(1 - Math.sqrt(d / N) / 1.1);
        best = Math.max(best, 0.45 * fit + 0.35 * turns(w, vg, ws) + 0.2 * r);
      }
      shape = best * moved * time;
    }
    const stars = shape >= (o.three ?? THREE) ? 3 : shape >= (o.two ?? TWO) ? 2 : 1;
    return { stars, sung: +sung.toFixed(2), shape: +shape.toFixed(2) };
  }

  root.SlideMatch = { score, voiceOf, resample, STRETCH };
})(typeof window !== 'undefined' ? window : globalThis);
