/* Old Bald Eagle: the freeze music. Kyle's banjo is one recording (music.js), decoded whole; this
   plays it part by part in a shuffled order (song.js: each part ends in the G vamp that led into
   every part when he played it, so any can follow any), each cut put on the audio clock ahead of
   time so the beat goes straight through. freeze() stops it dead; go() carries on from the same
   spot. With no Web Audio it keeps time on a clock, silent, and the game still works.

   const band = OldBaldEagleBand.create(parts)
   band.load(ac)              decode the music (once, on Play)
   band.go() / band.freeze()  start or carry on / stop dead
   band.end(seconds)          fade away
   band.at()                  { part, t }: what's playing now, and how far into it (s) */
(function (root) {
  'use strict';
  const LOUD = 0.05, FADE = 0.008, AHEAD = 0.6;

  /* Part 0 (the vamp) first, then 1, 2 ... n shuffled: all of them before any comes again, never
     the same one twice running. */
  function shuffler(n, random = Math.random) {
    let bag = [], last = 0, first = true;
    return () => {
      if (first) { first = false; return 0; }
      if (!bag.length) {
        bag = Array.from({ length: n - 1 }, (_, i) => i + 1);
        for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
        if (bag[0] === last && bag.length > 1) bag.push(bag.shift());
      }
      return (last = bag.shift());
    };
  }

  function create(parts, random) {
    let ac = null, buf = null, base = 0, pick = shuffler(parts.length, random);
    let now = null, next = null, held = null; // now, next: { part, t0 (when its start is, or was), src, g }
    const len = (p) => parts[p][1] - parts[p][0];
    const clock = () => (buf ? ac.currentTime : performance.now() / 1000);

    function load(ctx) {
      ac = ctx;
      const text = root.OLD_BALD_EAGLE_MUSIC;
      if (!ac || !text) return;
      try {
        const bin = atob(text), bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        ac.decodeAudioData(bytes.buffer, (b) => {
          const x = b.getChannelData(0);
          let i = 0;
          while (i < x.length && Math.abs(x[i]) < LOUD) i++;
          base = i / b.sampleRate - (root.OLD_BALD_EAGLE_STRUM || 0);
          if (!now) buf = b; // (never changes clocks in the middle)
        }, () => {});
      } catch { /* no music, then: the clock */ }
    }

    // part p, from `from` seconds into it, at the clock's `when`
    function put(p, from, when) {
      const e = { part: p, t0: when - from, src: null, g: null };
      if (buf) {
        const late = Math.max(0, ac.currentTime - when); // (the page was asleep)
        if (late >= len(p) - from) return e;
        when += late; from += late;
        e.src = ac.createBufferSource();
        e.src.buffer = buf;
        e.g = ac.createGain();
        e.src.connect(e.g).connect(ac.destination);
        const end = when + len(p) - from;
        e.g.gain.setValueAtTime(0, when);
        e.g.gain.linearRampToValueAtTime(1, when + FADE);
        e.g.gain.setValueAtTime(1, Math.max(when + FADE, end));
        e.g.gain.linearRampToValueAtTime(0, end + FADE);
        e.src.start(when, base + parts[p][0] + from, len(p) - from + FADE * 2);
      }
      return e;
    }
    function drop(e, fade) {
      if (!e?.src) return;
      const t = ac.currentTime;
      try {
        if (e.t0 > t) { e.src.stop(t); e.src.disconnect(); return; } // not begun: now it never will
        e.g.gain.cancelScheduledValues(t);
        e.g.gain.setTargetAtTime(0, t, fade / 4);
        e.src.stop(t + fade * 2);
      } catch { /* already over */ }
    }

    const me = {
      load,
      go() {
        if (now) return;
        const h = held || { part: pick(), t: 0 };
        held = null;
        now = put(h.part, h.t, clock() + (buf ? 0.03 : 0));
        me.next ??= pick();
      },
      freeze() {
        if (!now) return;
        me.at();
        held = { part: now.part, t: Math.max(0, clock() - now.t0) };
        drop(now, 0.03); drop(next, 0.01);
        if (next) next = null;
        now = null;
      },
      end(fade = 1) {
        drop(now, fade); drop(next, 0.01);
        now = next = held = null;
        me.next = null;
        pick = shuffler(parts.length, random);
      },
      // called every frame: the next part goes on the clock a moment ahead, and takes over in time
      at() {
        if (!now) return held && { part: held.part, t: held.t };
        const c = clock(), end = now.t0 + len(now.part);
        if (!next && c > end - AHEAD) next = put(me.next, 0, end);
        if (c >= end) { now = next; next = null; me.next = pick(); }
        return { part: now.part, t: Math.max(0, c - now.t0) };
      },
      next: null,
      get playing() { return !!now; },
      get sounding() { return !!buf; },
    };
    return me;
  }
  root.OldBaldEagleBand = { create, shuffler };
})(typeof window !== 'undefined' ? window : globalThis);
