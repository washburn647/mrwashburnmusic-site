/* One audio context for every tool, made on the first tap (browsers start sound only then),
   with a gentle limiter before the speakers. */

import * as samples from '/assets/sounds/samples.js';

let ctx = null;
let out = null;

export function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC({ latencyHint: 'interactive' });
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -6;
    limit.knee.value = 6;
    limit.ratio.value = 8;
    limit.attack.value = 0.003;
    limit.release.value = 0.2;
    limit.connect(ctx.destination);
    out = ctx.createGain();
    out.connect(limit);
    samples.setup(ctx, out);
  }
  // an iPhone on silent plays a page's sound only as "playback"
  try { if (navigator.audioSession && navigator.audioSession.type !== 'play-and-record') navigator.audioSession.type = 'playback'; } catch { /* older browsers */ }
  if (ctx.state !== 'running') ctx.resume?.();
  return ctx;
}

export const output = () => (audio(), out);

const loaded = new Map();
/* A sampled instrument from /assets/sounds/, loaded once. */
export function instrument(name, range) {
  audio();
  const k = name + JSON.stringify(range || {});
  if (!loaded.has(k)) loaded.set(k, samples.instrument(name, range).catch((e) => { loaded.delete(k); throw e; }));
  return loaded.get(k);
}

/* Made-up voices for tones at any tuning (the samples are tuned to A 440):
   harmonics [number, level] added up into one wave. */
export const VOICES = {
  pure: [[1, 1], [2, 0.08]],
  organ: [[1, 1], [2, 0.6], [3, 0.35], [4, 0.25], [6, 0.12], [8, 0.08]],
  reed: [[1, 1], [2, 0.7], [3, 0.6], [4, 0.45], [5, 0.4], [6, 0.3], [7, 0.25], [8, 0.18], [9, 0.12], [10, 0.08]],
  strings: [[1, 1], [2, 0.5], [3, 0.33], [4, 0.25], [5, 0.2], [6, 0.16], [7, 0.13], [8, 0.1]],
};
const waves = new Map();
function wave(c, voice) {
  if (!waves.has(voice)) {
    const h = VOICES[voice] || VOICES.pure;
    const n = Math.max(...h.map(([k]) => k)) + 1;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    for (const [k, a] of h) imag[k] = a;
    waves.set(voice, c.createPeriodicWave(real, imag));
  }
  return waves.get(voice);
}

/* A held tone at hz: { stop(), set(hz), level(v) }. strings has a slow, wide chorus. */
export function hold(hz, { voice = 'pure', vol = 0.3, attack = 0.08, dest } = {}) {
  const c = audio();
  const g = c.createGain();
  const t = c.currentTime;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  const oscs = [];
  const spread = voice === 'strings' ? [-6, 0, 6] : [0];
  const each = c.createGain();
  each.gain.value = 1 / spread.length;
  const into = each;
  if (voice === 'strings' || voice === 'reed') {
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = voice === 'strings' ? 2600 : 3800;
    lp.Q.value = 0.4;
    each.connect(lp);
    lp.connect(g);
  } else each.connect(g);
  for (const cents of spread) {
    const o = c.createOscillator();
    o.setPeriodicWave(wave(c, voice));
    o.frequency.value = hz;
    o.detune.value = cents;
    o.connect(into);
    o.start(t);
    oscs.push(o);
  }
  g.connect(dest || output());
  return {
    set(f, glide = 0.03) { const n = c.currentTime; for (const o of oscs) o.frequency.setTargetAtTime(f, n, glide); },
    level(v) { const n = c.currentTime; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(v, n, 0.05); },
    stop(release = 0.15) {
      const n = c.currentTime;
      g.gain.cancelScheduledValues(n);
      g.gain.setValueAtTime(g.gain.value, n);
      g.gain.setTargetAtTime(0, n, release / 3);
      for (const o of oscs) o.stop(n + release * 3);
    },
  };
}

/* A tone at hz for dur seconds. */
export function tone(hz, dur = 1.2, opts = {}) {
  const h = hold(hz, opts);
  setTimeout(() => h.stop(0.25), dur * 1000);
  return h;
}
