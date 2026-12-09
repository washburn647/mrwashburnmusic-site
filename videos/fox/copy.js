/* Talk to the Fox: did the student make up their own answer, or sing the fox's tune back?

   FoxCopy.check(phrase, frames) -> { outcome, heard, score, sung }
     phrase   one of FOX_SONG.phrases (its notes: [MIDI, start, length])
     frames   what listen.js measured while the student sang ({ t, db, midi } every 40 ms)
   outcome:
     'own'     sung, and not the fox's tune
     'copy'    the fox's tune again, in any key or octave, about as long and with about as many notes
     'silent'  nothing sung (or too little to tell)

   A copy has to match closely (PASS), so that a child's own tune that happens to share a few of
   the fox's notes is never told off. Tuned on Kyle's 60 fox phrases: each one sung back in
   another key, a bit faster or slower, counts as a copy; one phrase sung to another fox phrase
   does about 1 time in 70. */
(function (root) {
  'use strict';

  const PASS = 0.8; // share of the fox's tune that must be in the singing (listen.js's score)
  const SHAPE = 0.6; // share of its steps up and down that must be followed too
  const MIN_NOTE = 0.1; // seconds: shorter blips in the fox's notes are slides, not notes
  const MIN_SING = 0.4; // seconds of singing before there is anything to judge

  /* How much of the fox's tune's ups and downs (each step, to within a semitone) the singing
     follows, in order: 0-1. */
  function shape(fox, sung) {
    const steps = (a) => a.slice(1).map((m, i) => m - a[i]);
    const f = steps(fox);
    const s = steps(sung);
    if (!f.length) return 1;
    const best = Array.from({ length: f.length + 1 }, () => Array(s.length + 1).fill(0));
    for (let i = 1; i <= f.length; i++) {
      for (let j = 1; j <= s.length; j++) {
        const x = Math.abs(f[i - 1] - s[j - 1]);
        const near = Math.min(x, Math.abs(x - 12)) <= 1 && Math.sign(Math.round(f[i - 1])) === Math.sign(Math.round(s[j - 1]));
        best[i][j] = Math.max(best[i - 1][j], best[i][j - 1], best[i - 1][j - 1] + (near ? 1 : 0));
      }
    }
    return best[f.length][s.length] / Math.max(f.length, s.length);
  }

  function check(phrase, frames, L = root.EchoListen) {
    const voice = frames.filter((f) => f.midi != null && f.db > -62);
    const heard = +(voice.length * L.STEP).toFixed(2);
    const sung = L.notesOf(voice);
    const res = { outcome: 'silent', heard, score: 0, sung: sung.map((n) => Math.round(n.midi * 10) / 10) };
    if (heard < MIN_SING) return res;
    const fox = phrase.notes.filter((n) => n[2] >= MIN_NOTE);
    const r = L.judge(frames, { notes: fox.map((n) => n[0]), key: 'free', tolerance: 0.75, pass: PASS, minDb: -60 });
    res.score = r.score;
    const span = (a) => (a.length ? a[a.length - 1].t + a[a.length - 1].dur - a[0].t : 0);
    const ratio = span(sung) / span(fox.map(([, t, dur]) => ({ t, dur })));
    const alike = Math.abs(sung.length - fox.length) <= Math.max(1, Math.round(fox.length * 0.35)) && ratio > 0.55 && ratio < 1.8;
    res.shape = +shape(fox.map((n) => n[0]), sung.map((n) => n.midi)).toFixed(2);
    res.outcome = r.score >= PASS && alike && res.shape >= SHAPE ? 'copy' : 'own';
    return res;
  }

  root.FoxCopy = { check, shape, PASS, SHAPE };
})(typeof window !== 'undefined' ? window : globalThis);
