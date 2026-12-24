/* The pitch of one note in a stretch of samples (YIN), for the tuner, from a low B on a bass
   guitar up past the top of a violin. Measured from numbers in memory only: nothing is kept.
   No DOM: tried in Node (tests/music-tools.test.mjs). */

export const LOW = 38;
export const HIGH = 2000;

/* { hz, clarity } (clarity 0..1, how sure), or null when there's no clear note. */
export function pitchOf(buf, rate, { low = LOW, high = HIGH, d } = {}) {
  const minTau = Math.max(2, Math.floor(rate / high));
  const maxTau = Math.min(Math.ceil(rate / low), Math.floor(buf.length / 2));
  const W = buf.length - maxTau;
  if (W < 64) return null;
  d ||= new Float32Array(maxTau + 2);
  d[0] = 1;
  let sum = 0;
  let tau = -1;
  let best = minTau;
  // the difference at each lag, worked out only as far as the first clear dip
  for (let t = 1; t <= maxTau + 1; t++) {
    let s = 0;
    for (let i = 0; i < W; i++) {
      const x = buf[i] - buf[i + t];
      s += x * x;
    }
    sum += s;
    d[t] = sum ? (s * t) / sum : 1; // cumulative mean normalized difference
    const p = t - 1;
    if (p < minTau) continue;
    if (d[p] < d[best]) best = p;
    if (d[p] < 0.15 && d[t] >= d[p]) { tau = p; break; }
  }
  if (tau < 0) {
    // nothing under the threshold: the deepest dip, if it's deep enough
    if (d[best] > 0.3) return null;
    tau = best;
  }
  // between samples: a parabola through the dip and its neighbours
  const a = d[tau - 1] ?? d[tau], b = d[tau], c = d[tau + 1] ?? d[tau];
  const div = a + c - 2 * b;
  const shift = div ? (a - c) / (2 * div) : 0;
  return { hz: rate / (tau + Math.max(-1, Math.min(1, shift))), clarity: 1 - b };
}

export function rms(buf) {
  let s = 0;
  for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
  return Math.sqrt(s / buf.length);
}
