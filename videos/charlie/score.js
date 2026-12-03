/* How well a verse of Charlie Over the Ocean was sung back, for the size of the catch.

   Kyle sings a line, the banjo keeps strumming, and the student echoes it in the gap. The
   player measures the mic (listen.js: loudness and pitch every 40 ms, nothing recorded) while
   Kyle sings each line ("call") and while the student echoes it ("echo"), with the video
   turned down in the gaps.

   The speakers reach the mic too, so a gap counts only what is clearly louder than the turned
   down video would be: the call tells how loud the speakers are at the mic, and the gap's bar
   sits DUCK_DB below that, plus a margin. (A child who sings along during the call raises the
   bar, but their echo is as loud as their singing along.) Where a video can't be turned down
   (iPads), it is muted in the gaps instead, and the bar sits MUTE_DB below. With the banjo at
   full volume in the gaps, singing and silence can't be told apart.

   verse({ mic, lines: [{ call, echo, notes }], duck }) answers
     { tier, score, presence, accuracy, reason }
   duck: how far the video was turned down in the gaps, in dB (DUCK_DB, or MUTE_DB).
     tier 1  nothing heard, or no mic (reason 'nomic' or 'silent'): no fishing
     tier 2  a little something: quiet, or mostly not the tune
     tier 3  a fish: sung, mostly on the notes
     tier 4  a big catch: sung out, on the notes
   score 0-1 (rare catches come from the top of tier 4).

   Works as a plain <script> (window.CharlieScore) and in Node (tests). */
(function (root) {
  'use strict';

  const L = root.EchoListen;
  const STEP = 0.04;
  const DUCK_DB = 13; // the video's level in the gaps, below its level in the calls (0.22 gain)
  const MUTE_DB = 18; // the same with it muted: what's left is the room, and the line's echo
  const MARGIN = 4; // how much louder than the turned down video a voice must be
  const FLOOR = -50; // never count anything quieter than this (dB below the mic's full scale)
  const FULL = 0.7; // seconds of singing that make an echo fully there
  const TIERS = [0.3, 0.6]; // score bars for tiers 3 and 4
  const SHAPE = 0.45; // what the right tune in the wrong key is worth (on pitch is a big catch)

  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

  /* The level the speakers reach at the mic during a call: the loud part of it. */
  function callLevel(frames) {
    const d = (frames || []).map((f) => f.db).filter((x) => x > -100).sort((x, y) => x - y);
    return d.length ? d[Math.floor(d.length * 0.75)] : -Infinity;
  }

  /* Semitones between two pitches, octaves folded (a child an octave up is right). */
  const apart = (a, b) => {
    const x = Math.abs(a - b) % 12;
    return Math.min(x, 12 - x);
  };

  /* One echo: how much was sung (0-1) and how much of it was the tune (0-1). */
  function line({ call, echo, notes }, duck = DUCK_DB) {
    const bar = Math.max(FLOOR, callLevel(call) - duck + MARGIN);
    const voice = (echo || []).filter((f) => f.db > bar);
    const secs = voice.length * STEP;
    const present = clamp((secs - 0.1) / (FULL - 0.1));
    const pitched = voice.filter((f) => f.midi != null);
    const targets = (notes || []).map(L.midiOf);
    // The tune, in order (listen.js's judge, on what got past the bar)...
    // In another key (a child who started a little high or low), the shape of it counts for less.
    let order = 0;
    if (pitched.length >= 3 && targets.length) {
      const gated = (echo || []).map((f) => (f.db > bar ? f : { ...f, db: -120, midi: null }));
      order = Math.max(L.judge(gated, { notes, tolerance: 0.9, minDb: FLOOR }).score,
        SHAPE * L.judge(gated, { notes, key: 'free', tolerance: 0.75, minDb: FLOOR }).score);
    }
    // ...and how much of the singing was on the tune's notes at all.
    const near = pitched.filter((f) => targets.some((t) => apart(f.midi, t) <= 0.6)).length;
    const notesOn = pitched.length ? near / pitched.length : 0;
    const accuracy = Math.max(order, clamp((notesOn - 0.3) / 0.5));
    return { bar: Math.round(bar), secs: +secs.toFixed(2), present, accuracy, pitched: pitched.length };
  }

  function verse({ mic = true, lines = [], duck = DUCK_DB } = {}) {
    if (!mic) return { tier: 1, score: 0, presence: 0, accuracy: 0, reason: 'nomic', lines: [] };
    const each = lines.map((l) => line(l, duck));
    const presence = each.length ? each.reduce((a, x) => a + x.present, 0) / each.length : 0;
    const weight = each.reduce((a, x) => a + x.present, 0);
    const accuracy = weight ? each.reduce((a, x) => a + x.accuracy * x.present, 0) / weight : 0;
    const base = { presence: +presence.toFixed(2), accuracy: +accuracy.toFixed(2), lines: each };
    if (presence < 0.12) return { ...base, tier: 1, score: 0, reason: 'silent' };
    // Line by line, so one line sung well is a little something, not half a catch.
    const score = clamp(each.reduce((a, x) => a + x.present ** 0.7 * (0.2 + 0.8 * x.accuracy), 0) / each.length);
    const tier = score < TIERS[0] ? 2 : score < TIERS[1] ? 3 : 4;
    return { ...base, tier, score: +score.toFixed(2), reason: 'sung' };
  }

  root.CharlieScore = { verse, line, callLevel, DUCK_DB, MUTE_DB };
})(typeof window !== 'undefined' ? window : globalThis);
