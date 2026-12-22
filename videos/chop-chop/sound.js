/* Chop Chop Chippity Chop: the kitchen's sounds, all made here with Web Audio, each at an exact
   time on the audio clock (so a chop lands on Kyle's beat). They stay under his voice.

     const s = ChopSound.create(audioContext);
     s.chop(kind, at, n, soft)   the knife through a food (its snd in foods.js); n: which chop
     s.play(name, at, n)         anything else in FX */
(function (root) {
  'use strict';
  function create(ac) {
    const out = ac.createGain();
    out.gain.value = 1.1;
    out.connect(ac.destination);
    const hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    for (let d = hiss.getChannelData(0), i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // a note: type, from f to f2 over its length d, as loud as a
    function tone(at, type, f, f2, d, a, attack = 0.004, wobble) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f, at);
      if (f2 && f2 !== f) o.frequency.exponentialRampToValueAtTime(f2, at + d);
      if (wobble) { const w = ac.createOscillator(), k = ac.createGain(); w.frequency.value = wobble[0]; k.gain.value = wobble[1]; w.connect(k).connect(o.frequency); w.start(at); w.stop(at + d); }
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(a, at + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, at + d);
      o.connect(g).connect(out);
      o.start(at); o.stop(at + d + 0.02);
    }
    // a breath of noise through a filter that slides from f to f2
    function noise(at, type, f, f2, q, d, a, attack = 0.003) {
      const n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
      n.buffer = hiss; n.loop = true;
      b.type = type; b.Q.value = q;
      b.frequency.setValueAtTime(f, at);
      if (f2 !== f) b.frequency.exponentialRampToValueAtTime(f2, at + d);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(a, at + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, at + d);
      n.connect(b).connect(g).connect(out);
      n.start(at, Math.random() * 0.5); n.stop(at + d + 0.02);
    }

    // the knife on the board, under every food
    const tok = (t, v = 1) => { tone(t, 'triangle', 300, 170, 0.09, 0.34 * v, 0.002); noise(t, 'bandpass', 1900, 1500, 1, 0.035, 0.34 * v, 0.001); };
    const CHOP = {
      crunch(t, v) { tok(t, v); [0, 0.016, 0.034, 0.055].forEach((d, i) => noise(t + d, 'highpass', 2600, 2600, 0.7, 0.03, (0.26 - i * 0.05) * v, 0.001)); },
      leaf(t, v) { tok(t, v * 0.7); noise(t, 'highpass', 4200, 3000, 0.7, 0.1, 0.18 * v, 0.004); },
      soft(t, v) { tok(t, v * 0.75); noise(t, 'lowpass', 620, 300, 0.8, 0.1, 0.4 * v, 0.003); },
      squish(t, v) { tok(t, v * 0.6); noise(t, 'bandpass', 1100, 340, 2.4, 0.17, 0.5 * v, 0.008); tone(t, 'sine', 330, 110, 0.15, 0.2 * v); },
      crack(t, v) { tok(t, v); [0, 0.03, 0.052].forEach((d) => noise(t + d, 'bandpass', 3300, 2700, 3, 0.022, 0.36 * v, 0.001)); },
      clang(t, v) { tok(t, v * 0.6); [[523, 0.55], [1187, 0.5], [1733, 0.38], [2489, 0.25]].forEach(([q, d]) => tone(t, 'sine', q, q * 0.996, d, 0.085 * v, 0.002)); },
      glass(t, v) { tok(t, v * 0.6); [[1864, 0.4], [3136, 0.32], [4310, 0.2]].forEach(([q, d]) => tone(t, 'sine', q, q, d, 0.075 * v, 0.001)); },
      twang(t, v, n) { tok(t, v * 0.7); const q = [196, 247, 294, 392, 330, 247, 294, 196][n % 8]; tone(t, 'sawtooth', q, q * 0.99, 0.5, 0.07 * v, 0.002); tone(t, 'triangle', q * 2, q * 1.99, 0.35, 0.12 * v, 0.002); },
      boom(t, v) { tone(t, 'sine', 170, 66, 0.3, 0.62 * v, 0.003); noise(t, 'lowpass', 900, 300, 0.7, 0.07, 0.3 * v, 0.001); },
      boing(t, v, n) { tok(t, v * 0.6); tone(t, 'triangle', 190 + (n % 4) * 30, 520 + (n % 4) * 60, 0.3, 0.17 * v, 0.004, [22, 40]); },
      honk(t, v) { tok(t, v * 0.6); tone(t, 'square', 370, 366, 0.13, 0.045 * v, 0.008); tone(t, 'square', 466, 462, 0.13, 0.045 * v, 0.008); },
    };
    const FX = {
      pop(t) { tone(t, 'sine', 420, 900, 0.09, 0.3); },
      ding(t) { tone(t, 'sine', 1319, 1319, 0.5, 0.13); tone(t + 0.07, 'sine', 1976, 1976, 0.6, 0.1); },
      whoosh(t) { noise(t, 'bandpass', 500, 1900, 1.1, 0.3, 0.17, 0.1); },
      swoop(t) { noise(t, 'bandpass', 1900, 480, 1.1, 0.3, 0.17, 0.1); },
      thud(t) { tone(t, 'sine', 190, 80, 0.14, 0.5, 0.002); noise(t, 'lowpass', 700, 300, 0.8, 0.05, 0.25, 0.001); },
      shine(t) { [2093, 2637, 3136].forEach((q, i) => tone(t + i * 0.055, 'sine', q, q, 0.4, 0.06)); },
      plop(t, n = 0) { tone(t, 'sine', 300 + n * 45, 860 + n * 70, 0.1, 0.32, 0.006); noise(t, 'bandpass', 1500, 520, 0.9, 0.2, 0.17, 0.006); },
      hop(t) { tone(t, 'triangle', 240, 430, 0.12, 0.16, 0.006); },
      // the pot likes it: a little climb; and doesn't: a wobbly fall
      yum(t) { [523, 659, 784, 1047].forEach((q, i) => { tone(t + i * 0.085, 'sine', q, q, 0.36, 0.15); tone(t + i * 0.085, 'sine', q * 4, q * 4, 0.09, 0.04); }); },
      yuck(t) { tone(t, 'sawtooth', 208, 104, 0.6, 0.075, 0.03, [9, 14]); tone(t, 'triangle', 212, 106, 0.6, 0.17, 0.03, [9, 14]); [0.12, 0.27, 0.4].forEach((d, i) => tone(t + d, 'sine', 210 + i * 30, 420 + i * 40, 0.08, 0.12)); },
      grumble(t) { tone(t, 'sawtooth', 128, 92, 0.75, 0.11, 0.09, [13, 30]); noise(t, 'lowpass', 420, 240, 3, 0.75, 0.3, 0.12); },
      slosh(t) { noise(t, 'bandpass', 420, 1050, 1.1, 0.38, 0.13, 0.14); },
      thump(t) { tone(t, 'sine', 150, 46, 0.4, 0.85, 0.003); tone(t, 'triangle', 210, 70, 0.22, 0.4, 0.002); noise(t, 'lowpass', 800, 200, 0.7, 0.16, 0.55, 0.002); [0.13, 0.24, 0.33].forEach((d) => noise(t + d, 'bandpass', 2400, 1800, 5, 0.05, 0.12, 0.002)); },
      dizzy(t) { for (let i = 0; i < 10; i++) { const q = [1568, 1976, 1760, 2093][i % 4]; tone(t + i * 0.13, 'sine', q, q, 0.17, 0.05); } },
      tada(t) { [[392, 0, 0.16], [523, 0.13, 0.16], [659, 0.26, 0.16], [784, 0.39, 0.75], [1047, 0.39, 0.75], [523, 0.39, 0.75]].forEach(([q, d, n]) => { tone(t + d, 'triangle', q, q, n, 0.13, 0.012); tone(t + d, 'sine', q * 2, q * 2, n, 0.04, 0.012); }); },
    };
    return {
      chop(kind, at, n = 0, soft = 1) { (CHOP[kind] || CHOP.crunch)(at, soft, n); },
      tok,
      play(name, at, n) { FX[name]?.(at, n); },
    };
  }
  root.ChopSound = { create };
})(typeof window !== 'undefined' ? window : globalThis);
