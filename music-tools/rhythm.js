/* What one beat of the metronome plays, and a small drawing of it in notes.
   at: when each note starts, in beats. No DOM in the patterns: tried in Node. */

export const PATTERNS = [
  { id: 'q', name: 'Quarter notes', at: [0], d: [1] },
  { id: 'ee', name: 'Eighth notes', at: [0, 0.5], d: [0.5, 0.5] },
  { id: 'trip', name: 'Triplets', at: [0, 1 / 3, 2 / 3], d: [1 / 3, 1 / 3, 1 / 3], three: true },
  { id: 'ssss', name: 'Sixteenth notes', at: [0, 0.25, 0.5, 0.75], d: [0.25, 0.25, 0.25, 0.25] },
  { id: 'ess', name: 'Eighth and two sixteenths', at: [0, 0.5, 0.75], d: [0.5, 0.25, 0.25] },
  { id: 'sse', name: 'Two sixteenths and an eighth', at: [0, 0.25, 0.5], d: [0.25, 0.25, 0.5] },
  { id: 'dot', name: 'Dotted eighth and sixteenth', at: [0, 0.75], d: [0.75, 0.25] },
  { id: 'swing', name: 'Swing', at: [0, 2 / 3], d: [2 / 3, 1 / 3], three: true },
];

/* The pattern drawn as SVG markup (ink is currentColor). */
export function drawPattern(p) {
  const W = 64, H = 46, top = 12, head = 36;
  const n = p.d.length;
  const xs = p.d.map((_, i) => (n === 1 ? W / 2 - 3 : 12 + (i * (W - 28)) / (n - 1)));
  const parts = [];
  const stemX = (x) => x + 4.6;
  xs.forEach((x, i) => {
    parts.push(`<ellipse cx="${x}" cy="${head}" rx="5.6" ry="4.1" transform="rotate(-22 ${x} ${head})"/>`);
    parts.push(`<rect x="${stemX(x) - 0.7}" y="${top}" width="1.4" height="${head - top - 1}"/>`);
    if (Math.abs(p.d[i] - 0.75) < 1e-6) parts.push(`<circle cx="${x + 10}" cy="${head - 2}" r="1.8"/>`);
  });
  const beam = (a, b, y) => parts.push(`<rect x="${stemX(xs[a]) - 0.7}" y="${y}" width="${stemX(xs[b]) - stemX(xs[a]) + 1.4}" height="4"/>`);
  if (p.id === 'swing') {
    // a quarter and an eighth with a flag
    const x = stemX(xs[1]);
    parts.push(`<path d="M${x + 0.7} ${top} c 2 6 9 8 6 17 c 1 -7 -3 -9 -6 -11 z"/>`);
  } else if (n > 1) {
    beam(0, n - 1, top);
    // a second beam joins sixteenths, or stubs toward the neighbour
    const six = p.d.map((d) => d <= 0.25 + 1e-6);
    for (let i = 0; i < n; i++) {
      if (!six[i]) continue;
      let j = i;
      while (j + 1 < n && six[j + 1]) j++;
      if (j > i) beam(i, j, top + 7);
      else {
        const x = stemX(xs[i]);
        const w = 8;
        parts.push(`<rect x="${i ? x - w : x}" y="${top + 7}" width="${w + 0.7}" height="4"/>`);
      }
      i = j;
    }
  }
  if (p.three) parts.push(`<text x="${(stemX(xs[0]) + stemX(xs[n - 1])) / 2}" y="${top - 3}" text-anchor="middle" font-size="10" font-family="Fredoka, sans-serif" font-weight="600">3</text>`);
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" fill="currentColor" aria-hidden="true">${parts.join('')}</svg>`;
}

/* The usual Italian word for a tempo. */
export function tempoWord(bpm) {
  return [[60, 'Largo'], [66, 'Larghetto'], [76, 'Adagio'], [108, 'Andante'], [120, 'Moderato'], [156, 'Allegro'], [176, 'Vivace'], [200, 'Presto'], [Infinity, 'Prestissimo']]
    .find(([max]) => bpm < max)[1];
}

/* Taps (ms times) -> beats per minute, from the last few that came steadily; null for too few. */
export function tapTempo(taps) {
  const t = taps.slice(-8);
  if (t.length < 2) return null;
  const gaps = [];
  for (let i = 1; i < t.length; i++) gaps.push(t[i] - t[i - 1]);
  // only the run of gaps like the latest one
  const last = gaps[gaps.length - 1];
  const run = [];
  for (let i = gaps.length - 1; i >= 0 && Math.abs(gaps[i] - last) < last * 0.35; i--) run.push(gaps[i]);
  const mean = run.reduce((a, b) => a + b, 0) / run.length;
  return Math.round(60000 / mean);
}
