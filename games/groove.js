/* Kyle's grooves from Groove Lab (what he last published, otherwise musician-maker/grooves.json),
   played a layer at a time: Guess the Word adds a layer for each right letter. A groove's five
   layers (pulse, bass, drums, horns, band) each get a seat in the band, drawn as the layer's
   main instrument (the museum's drawings). Only a groove's 2/4 version plays (its 6/8 one if
   that's all it has), without its variants; a hidden groove never plays. Guess the Word plays
   them (guess.js); this file has no sound of its own, so the tests can read it. */

export const LAYERS = ['pulse', 'bass', 'drums', 'horns', 'band'];
/* The order layers join in: the beat first. */
export const JOIN = ['drums', 'bass', 'horns', 'band', 'pulse'];

/* Each groove instrument's drawing (art.js); the kit's pieces are the drum set. */
const ART = {
  claves: 'claves', bass: 'bass', 'bass-pizz': 'bass', 'bass-drum': 'bassdrum', snare: 'snare', 'snare-roll': 'snare', shaker: 'shaker',
  horn: 'horn', tambourine: 'tambourine', 'tambourine-shake': 'tambourine', cymbal: 'cymbals', 'sus-cymbal': 'cymbals',
  'finger-cymbals': 'cymbals', 'electric-bass': 'electric-bass', 'synth-bass': 'electric-bass', clarinet: 'clarinet',
  pizzicato: 'violin', 'violin-pizz': 'violin', violin: 'violin', violins: 'violin', violas: 'viola', 'viola-pizz': 'viola',
  cello: 'cello', cellos: 'cello', 'cello-pizz': 'cello', 'cello-pizz-solo': 'cello', banjo: 'banjo', agogo: 'agogo',
  trumpet: 'trumpet', trombone: 'trombone', tuba: 'tuba', 'tenor-sax': 'saxophone', flute: 'flute', oboe: 'oboe',
  bassoon: 'bassoon', marimba: 'marimba', xylophone: 'xylophone', glockenspiel: 'glockenspiel', harp: 'harp',
  'bongo-low': 'bongos', 'bongo-high': 'bongos', conga: 'congas', cabasa: 'cabasa', guiro: 'guiro', cowbell: 'cowbell',
  triangle: 'triangle', 'triangle-roll': 'triangle', 'sleigh-bells': 'sleigh-bells', 'log-drum-low': 'log-drum',
  'log-drum-high': 'log-drum', guitar: 'guitar', 'electric-guitar': 'electric-guitar', piano: 'piano',
  'electric-piano': 'piano', organ: 'organ', kalimba: 'kalimba', ukulele: 'ukulele', timpani: 'timpani', gong: 'gong',
};
const artOf = (inst) => (inst === 'kit-kick' ? 'bassdrum' : inst.startsWith('kit-') ? 'drums' : ART[inst] || null);
const SEAT = { pulse: 'claves', bass: 'bass', drums: 'drums', horns: 'trumpet', band: 'tambourine' };

/** Grooves as they play here: { id, name, beats, per, swing, layers: { name: tracks }, seats: { name: art } }. */
export function check(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const g of list) {
    if (!g || typeof g.id !== 'string' || g.hidden === true) continue;
    const meter = g.versions?.['2/4'] ? '2/4' : g.versions?.['6/8'] ? '6/8' : null;
    const v = meter ? g.versions[meter] : g.layers ? g : null;
    if (!v || !Number.isInteger(v.beats) || v.beats <= 0 || !v.layers) continue;
    const per = (v.meter || meter) === '6/8' ? 6 : 4;
    const steps = v.beats * per;
    const layers = {};
    for (const name of LAYERS) {
      layers[name] = (Array.isArray(v.layers[name]) ? v.layers[name] : [])
        .filter((tr) => tr && typeof tr.inst === 'string' && Array.isArray(tr.notes))
        .map((tr) => ({
          inst: tr.inst,
          vol: Math.max(0, Math.min(1.5, Number(tr.vol ?? 1))),
          notes: tr.notes.filter((n) => n && Number.isInteger(n.s) && n.s >= 0 && n.s < steps),
        }))
        .filter((tr) => tr.notes.length);
    }
    // Every layer has to play something, so each right letter is heard.
    if (LAYERS.some((name) => !layers[name].length)) continue;
    // Each seat its own drawing: a tuned instrument first, then any other not already seated.
    const seats = {};
    const used = new Set();
    for (const name of JOIN) {
      const tuned = (tr) => tr.notes.some((n) => n.m != null);
      const arts = name === 'drums' ? ['drums']
        : [...layers[name].filter(tuned), ...layers[name].filter((tr) => !tuned(tr))].map((tr) => artOf(tr.inst)).filter(Boolean);
      seats[name] = arts.find((a) => !used.has(a)) || arts[0] || SEAT[name];
      used.add(seats[name]);
    }
    out.push({ id: g.id, name: String(g.name || g.id), beats: v.beats, per, swing: per === 6 ? 0 : Math.max(0, Math.min(1, Number(v.swing) || 0)), layers, seats });
  }
  return out;
}

let loading = null;
/** Kyle's grooves: what Groove Lab last published, otherwise the repo's. */
export function grooves() {
  const get = (url) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  loading ||= get('/api/live/grooves.json')
    .then(async (live) => (live?.grooves?.length ? live : await get('/musician-maker/grooves.json')))
    .then((data) => check(data?.grooves))
    .catch(() => []);
  return loading;
}

/** The instruments a groove plays, each with the range of notes it plays: { inst: { lo, hi } }. */
export function instrumentsOf(g) {
  const want = {};
  for (const name of LAYERS) for (const tr of g.layers[name]) {
    const w = (want[tr.inst] ||= { lo: 127, hi: 0 });
    for (const n of tr.notes) if (n.m != null) { w.lo = Math.min(w.lo, n.m); w.hi = Math.max(w.hi, n.m); }
  }
  return want;
}

/** What beat k plays with its first `on` layers (JOIN's order): [{ inst, at (seconds into the beat), m (or null for a hit), dur, vol }]. */
export function beatNotes(g, k, on, spb, level = 0.7) {
  const pos = ((k % g.beats) + g.beats) % g.beats;
  const d = g.swing / 6;
  const warp = (x) => (x < 0.5 ? (x * (0.5 + d)) / 0.5 : 0.5 + d + ((x - 0.5) * (0.5 - d)) / 0.5);
  const out = [];
  for (const name of JOIN.slice(0, on)) {
    for (const tr of g.layers[name]) {
      for (const n of tr.notes) {
        if (Math.floor(n.s / g.per) !== pos) continue;
        const vol = tr.vol * (n.v ?? 0.8) * level;
        out.push({ inst: tr.inst, at: warp((n.s % g.per) / g.per) * spb, m: n.m ?? null,
          dur: Math.max(1, n.l || 1) * (spb / g.per) * 0.95, vol: n.m == null ? vol : vol * 0.5 });
      }
    }
  }
  return out;
}
