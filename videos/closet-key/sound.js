/* Closet Key's sound: Kyle's clips go through Web Audio, so his singing can be turned up and
   down as Mookie gets closer (on iPads too, where a video's own volume can't be changed). Until
   he's filmed, a stand-in sings and plays the banjo, made here note by note. And the little
   sound effects. Nothing is fetched or recorded.

   const s = ClosetSound.create()   from a tap (browsers start sound only then); s.ctx is null
                                    where there's no Web Audio
   s.attach(video)                  the video's sound goes through Kyle's volume
   s.level(v)                       Kyle's volume, 0-1 (it glides there)
   s.standIn(name)                  the stand-in's sound for a clip, or null: 'loop' (the song
                                    with banjo), 'banjo', 'warmup', 'found', 'nudge', 'intro', 'bye'
   s.play(buffer, at, loop)         plays one: { stop(), t() }
   s.sfx(name)                      'rustle', 'tip', 'pop', 'puff', 'key', 'whoosh', 'hide', 'hop' */
(function (root) {
  'use strict';

  const BPM = 100;
  const BEAT = 60 / BPM;
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  const G3 = 55, A3 = 57, B3 = 59, D3 = 50, A2 = 45, D4 = 62, Fs4 = 66, G4 = 67, A4 = 69, B4 = 71, D5 = 74, G5 = 79;

  // The stand-in's tune (do = G): [note, beats]. Kyle's recording replaces all of this.
  const LINE = [[B4, 0.5], [B4, 0.5], [A4, 0.5], [A4, 0.5], [B4, 0.5], [B4, 0.5], [G4, 1]];
  const TUNE = [...LINE, [A4, 0.5], [A4, 0.5], [A4, 0.5], [A4, 0.5], [B4, 1], [B4, 1], ...LINE, [A4, 0.5], [A4, 0.5], [A4, 0.5], [A4, 0.5], [B4, 1], [G4, 1]];
  const CHORDS = ['G', 'G', 'G', 'G', 'D', 'D', 'G', 'G', 'G', 'G', 'G', 'G', 'D', 'D', 'G', 'G'];
  const VOICING = { G: { bass: [G3 - 12, D3], strum: [G3, B3, D4, G4] }, D: { bass: [D3, A2], strum: [D4 - 12, Fs4 - 12, A3, D4] } };
  const VERSE = 16 * BEAT;

  function create() {
    let ctx = null;
    try { ctx = new (root.AudioContext || root.webkitAudioContext)(); } catch { ctx = null; }
    const s = { ctx, kyle: null, made: {} };
    if (!ctx) {
      const vids = [];
      return Object.assign(s, {
        attach: (v) => vids.push(v),
        level: (v) => vids.forEach((x) => { try { x.volume = v; } catch { /* fixed volume */ } }),
        standIn: () => null,
        play: () => ({ stop() {}, t: () => 0 }),
        sfx() {},
        resume() {},
      });
    }
    const out = ctx.createGain();
    out.connect(ctx.destination);
    const kyle = ctx.createGain();
    kyle.connect(out);
    const fx = ctx.createGain();
    fx.gain.value = 0.5;
    fx.connect(out);
    s.kyle = kyle;
    const SR = ctx.sampleRate;

    s.resume = () => { if (ctx.state !== 'running') ctx.resume().catch(() => {}); };
    s.attach = (v) => {
      if (v._ck) return;
      v._ck = true;
      try { ctx.createMediaElementSource(v).connect(kyle); } catch { /* plays as it is */ }
    };
    s.level = (v, glide = 0.08) => {
      kyle.gain.cancelScheduledValues(ctx.currentTime);
      kyle.gain.setTargetAtTime(Math.max(0, Math.min(1, v)), ctx.currentTime, glide);
    };

    // ---- the stand-in: a plucked banjo and a hummed voice
    function pluck(buf, at, m, amp, len = 0.9) {
      const n = Math.max(2, Math.round(SR / hz(m)));
      const ring = new Float32Array(n);
      let prev = 0;
      for (let i = 0; i < n; i++) {
        const x = Math.random() * 2 - 1;
        prev = prev * 0.35 + x * 0.65;
        ring[i] = prev;
      }
      const start = Math.round(at * SR);
      const end = Math.min(buf.length, start + Math.round(len * SR));
      for (let i = start, k = 0; i < end; i++, k++) {
        const j = k % n;
        const v = ring[j];
        ring[j] = 0.5 * (v + ring[(j + 1) % n]) * 0.9965;
        buf[i] += v * amp * Math.min(1, (end - i) / 400);
      }
    }
    function hum(buf, at, m, beats, amp) {
      const dur = beats * BEAT * 0.94;
      const start = Math.round(at * SR);
      const n = Math.round(dur * SR);
      const f0 = hz(m);
      const H = [1, 0.55, 0.32, 0.18, 0.1, 0.06];
      let ph = 0;
      for (let i = 0; i < n && start + i < buf.length; i++) {
        const t = i / SR;
        const vib = 1 + (t > 0.12 ? 0.006 * Math.sin(2 * Math.PI * 5.4 * t) : 0);
        ph += (2 * Math.PI * f0 * vib) / SR;
        let v = 0;
        for (let h = 0; h < H.length; h++) v += H[h] * Math.sin(ph * (h + 1));
        const env = Math.min(1, t / 0.04, (dur - t) / 0.07);
        buf[start + i] += v * amp * 0.35 * env;
      }
    }
    function banjoVerse(buf, at, amp) {
      for (let b = 0; b < 16; b++) {
        const v = VOICING[CHORDS[b]];
        pluck(buf, at + b * BEAT, v.bass[b % 2], amp * 0.9, 1.1);
        v.strum.forEach((m, i) => pluck(buf, at + (b + 0.5) * BEAT + i * 0.012, m, amp * 0.42, 0.7));
      }
    }
    function sungVerse(buf, at, amp) {
      let t = at;
      for (const [m, beats] of TUNE) {
        hum(buf, t, m, beats, amp);
        t += beats * BEAT;
      }
    }
    /* A loop: what spills past its end is folded back onto its start. */
    function looped(fill, len) {
      const tmp = new Float32Array(Math.round((len + 1.2) * SR));
      fill(tmp);
      const n = Math.round(len * SR);
      for (let i = n; i < tmp.length; i++) tmp[i - n] += tmp[i];
      return tmp.subarray(0, n);
    }
    function buffer(data) {
      let peak = 0;
      for (const x of data) peak = Math.max(peak, Math.abs(x));
      const b = ctx.createBuffer(1, data.length, SR);
      const k = peak > 0.9 ? 0.9 / peak : 1;
      const ch = b.getChannelData(0);
      for (let i = 0; i < data.length; i++) ch[i] = data[i] * k;
      return b;
    }
    const MAKE = {
      loop: () => buffer(looped((b) => { banjoVerse(b, 0, 0.55); sungVerse(b, 0, 0.7); }, VERSE)),
      banjo: () => buffer(looped((b) => banjoVerse(b, 0, 0.6), VERSE)),
      warmup: () => {
        const b = new Float32Array(Math.round(23 * SR));
        [G4, B4, D5].forEach((m, i) => hum(b, 0.2 + i * 0.3, m, 0.5, 0.9));
        banjoVerse(b, 1.6, 0.6);
        [D5, B4, G4].forEach((m, i) => hum(b, 11.4 + i * 0.3, m, 0.5, 0.25));
        banjoVerse(b, 12.8, 0.6);
        return buffer(b);
      },
      found: () => {
        const b = new Float32Array(Math.round(3 * SR));
        [G4, B4, D5, G5].forEach((m, i) => pluck(b, 0.1 + i * 0.12, m, 0.7, 1.6));
        VOICING.G.strum.forEach((m, i) => pluck(b, 0.7 + i * 0.02, m + 12, 0.5, 1.8));
        return buffer(b);
      },
      nudge: () => {
        const b = new Float32Array(Math.round(2 * SR));
        hum(b, 0.2, D4, 0.6, 0.6);
        hum(b, 0.6, G4, 0.9, 0.6);
        return buffer(b);
      },
      intro: () => {
        const b = new Float32Array(Math.round(3 * SR));
        VOICING.G.strum.forEach((m, i) => pluck(b, 0.2 + i * 0.09, m, 0.6, 2));
        pluck(b, 1.4, G4, 0.5, 1.2);
        return buffer(b);
      },
      bye: () => {
        const b = new Float32Array(Math.round(3 * SR));
        [D4, B3, G3].forEach((m, i) => pluck(b, 0.2 + i * 0.2, m, 0.6, 1.6));
        VOICING.G.strum.forEach((m, i) => pluck(b, 0.9 + i * 0.05, m, 0.5, 2));
        return buffer(b);
      },
    };
    MAKE.hideIntro = MAKE.intro;
    s.standIn = (name) => {
      if (!MAKE[name]) return null;
      if (!s.made[name]) s.made[name] = MAKE[name]();
      return s.made[name];
    };
    s.play = (buf, at = 0, loop = false) => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = loop;
      src.connect(kyle);
      const t0 = ctx.currentTime - at;
      try { src.start(0, at % buf.duration); } catch { /* not started */ }
      let stopped = false;
      return {
        stop() {
          if (stopped) return;
          stopped = true;
          try { src.stop(); } catch { /* already */ }
          src.disconnect();
        },
        t: () => (loop ? (ctx.currentTime - t0) % buf.duration : ctx.currentTime - t0),
      };
    };

    // ---- sound effects
    let noise = null;
    function noiseBuf() {
      if (!noise) {
        noise = ctx.createBuffer(1, SR, SR);
        const d = noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      return noise;
    }
    function burst(dur, type, f0, f1, amp, q = 1) {
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf();
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.Q.value = q;
      f.frequency.setValueAtTime(f0, t);
      f.frequency.exponentialRampToValueAtTime(f1, t + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(amp, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f).connect(g).connect(fx);
      src.start(t, Math.random() * 0.5);
      src.stop(t + dur + 0.05);
    }
    function tone(type, f0, f1, dur, amp, at = 0) {
      const t = ctx.currentTime + at;
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(amp, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(fx);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
    const SFX = {
      rustle: () => burst(0.35, 'bandpass', 3200, 1800, 0.5, 0.8),
      tip: () => { tone('sine', 190, 90, 0.14, 0.5); burst(0.12, 'lowpass', 1500, 600, 0.2); },
      pop: () => tone('sine', 380, 880, 0.12, 0.45),
      puff: () => burst(0.4, 'lowpass', 900, 300, 0.45),
      key: () => [hz(G5), hz(G5 + 4), hz(G5 + 7), hz(G5 + 12)].forEach((f, i) => tone('triangle', f, f, 0.6, 0.32, i * 0.08)),
      whoosh: () => burst(0.5, 'bandpass', 400, 2400, 0.35, 1.4),
      hide: () => { tone('sine', 320, 140, 0.16, 0.5); burst(0.25, 'bandpass', 2600, 1600, 0.3); },
      hop: () => [0, 0.3, 0.6].forEach((at) => tone('sine', 300, 520, 0.12, 0.25, at)),
    };
    s.sfx = (name) => { try { SFX[name]?.(); } catch { /* no sound then */ } };
    return s;
  }

  root.ClosetSound = { create, VERSE, BEAT };
})(typeof window !== 'undefined' ? window : globalThis);
