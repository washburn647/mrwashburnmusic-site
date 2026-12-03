/* Did they sing Riding in a Buggy? Sung: they choose where to go. Not: the buggy picks.

   Kyle sings the song once ("call"), then it's their turn ("echo"): Kyle keeps the beat and
   the banjo plays quietly. The player measures the mic (listen.js: loudness and pitch every
   40 ms, nothing recorded) for each of the four phrases of both passes, with the video turned
   down in the turn.

   The speakers reach the mic too, so a phrase counts only what is clearly louder than the
   turned-down video would be: the call tells how loud the speakers are at the mic, and the
   turn's bar sits DUCK_DB below that, plus a margin (MUTE_DB where a video can't be turned
   down, on iPads, and is muted instead). Same as Charlie Over the Ocean's score.js.

   sung({ mic, phrases: [{ call, echo, notes }], duck, loudOnly }) answers
     { sung, reason, presence, phrases }
     reason  'nomic' (no mic), 'silent' (nothing heard), 'little' (some, not enough), 'sung'
     sung    three of the four phrases sung out, and on the tune when its notes are known
             (loudOnly: a class singing together, judged on loudness alone)

   Works as a plain <script> (window.BuggyScore) and in Node (tests). */
(function (root) {
  'use strict';

  const DUCK_DB = 13; // the video in the turn, below its level in the call (0.22 gain)
  const MUTE_DB = 18; // the same with it muted
  const MARGIN = 4; // how much louder than the turned-down video a voice must be
  const FLOOR = -50; // never count anything quieter (dB below the mic's full scale)
  const STEP = 0.04;
  const FULL = 1.2; // seconds of singing that make a phrase fully there
  const PHRASE_OK = 0.5; // presence for a phrase to count
  const TUNE_OK = 0.4; // share of its pitched singing on the phrase's notes
  const NEED = 3; // phrases of four

  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const midiOf = (n) => {
    const m = /^([A-G])([#b]?)(-?\d)$/.exec(n);
    if (!m) return null;
    const k = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    return 12 * (+m[3] + 1) + k;
  };
  const apart = (a, b) => {
    const x = Math.abs(a - b) % 12;
    return Math.min(x, 12 - x);
  };

  function callLevel(frames) {
    const d = (frames || []).map((f) => f.db).filter((x) => x > -100).sort((x, y) => x - y);
    return d.length ? d[Math.floor(d.length * 0.75)] : -Infinity;
  }

  /* How a phrase was sung: present (0-1), and how much of it was on the tune (0-1, or null
     with no notes to go by). Any octave counts, and any key: the shift that fits best. */
  function phrase({ call, echo, notes }, duck = DUCK_DB) {
    const bar = Math.max(FLOOR, callLevel(call) - duck + MARGIN);
    const voice = (echo || []).filter((f) => f.db > bar);
    const secs = voice.length * STEP;
    const present = clamp((secs - 0.2) / (FULL - 0.2));
    const targets = (notes || []).map(midiOf).filter((x) => x != null);
    let tune = null;
    if (targets.length) {
      const pitched = voice.filter((f) => f.midi != null);
      tune = 0;
      if (pitched.length >= 3) {
        // On the notes, and through them: one note held all the way is near one of them in
        // some key, but covers only that one.
        const kinds = [...new Set(targets)];
        for (let shift = 0; shift < 12; shift += 0.5) {
          const hits = kinds.map((t) => pitched.filter((f) => apart(f.midi, t + shift) <= 0.6).length);
          const near = hits.reduce((a, x) => a + x, 0);
          const covered = hits.filter((x) => x >= 2).length / kinds.length;
          tune = Math.max(tune, (near / pitched.length) * covered);
        }
      }
    }
    return { bar: Math.round(bar), secs: +secs.toFixed(2), present, tune: tune == null ? null : +tune.toFixed(2) };
  }

  function sung({ mic = true, phrases = [], duck = DUCK_DB, loudOnly = false } = {}) {
    if (!mic) return { sung: false, reason: 'nomic', presence: 0, phrases: [] };
    const each = phrases.map((p) => phrase(p, duck));
    const presence = each.length ? each.reduce((a, x) => a + x.present, 0) / each.length : 0;
    const ok = each.filter((x) => x.present >= PHRASE_OK && (loudOnly || x.tune == null || x.tune >= TUNE_OK)).length;
    const base = { presence: +presence.toFixed(2), ok, phrases: each };
    if (presence < 0.12) return { ...base, sung: false, reason: 'silent' };
    if (ok >= Math.min(NEED, each.length)) return { ...base, sung: true, reason: 'sung' };
    return { ...base, sung: false, reason: 'little' };
  }

  root.BuggyScore = { sung, phrase, callLevel, DUCK_DB, MUTE_DB };
})(typeof window !== 'undefined' ? window : globalThis);
