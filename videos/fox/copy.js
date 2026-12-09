/* Talk to the Fox: did the student make up their own tune, copy the fox's, or not sing at all?

   FoxCopy.check(phrase, frames) -> { outcome, heard, score, shape, rhythm, sung }
     phrase   one of FOX_SONG.phrases (its notes: [MIDI, start, length])
     frames   what listen.js measured while the student sang ({ t, db, midi } every 40 ms)
   outcome:
     'own'      sung, and not the fox's tune
     'copy'     the fox's tune again, in any key or octave, roughly: about as long, about as many
                notes, its ups and downs, and its long and short notes
     'spoken'   heard, but not sung: talking, or one pitch only (EchoListen.sungOf)
     'silent'   nothing heard (or too little to tell)

   An echo by a child is rough (notes off by a semitone, one left out, faster or slower), so a
   copy is either close in pitch (score, listen.js's) or close in shape (each step up or down
   within a semitone and a half), and it must keep the fox's rhythm too. On made-up rough echoes
   of Kyle's fox phrases about 4 in 5 are caught; a child wandering round a five-note scale of
   their own is taken for a copy about 1 time in 35. */
(function (root) {
  'use strict';

  const PASS = 0.7; // pitch: share of the fox's tune in the singing (listen.js's score, any key)
  const SHAPE = 0.5; // shape: share of its steps followed, always needed
  const SHAPE_ALONE = 0.7; // ... and enough on its own, when the pitch is off
  const RHYTHM = 0.75; // how alike the long and short notes are (0-1)
  const STEP_TOL = 1.5; // semitones a step may be off
  const MIN_NOTE = 0.1; // seconds: shorter blips in the fox's notes are slides, not notes
  const MIN_SING = 0.4; // seconds of voice before there is anything to judge

  /* How much of the fox's tune's ups and downs the singing follows, in order: 0-1. */
  function shape(fox, sung) {
    const steps = (a) => a.slice(1).map((m, i) => m - a[i]);
    const f = steps(fox);
    const s = steps(sung);
    if (!f.length) return 1;
    const best = Array.from({ length: f.length + 1 }, () => Array(s.length + 1).fill(0));
    for (let i = 1; i <= f.length; i++) {
      for (let j = 1; j <= s.length; j++) {
        const x = Math.abs(f[i - 1] - s[j - 1]);
        const near = Math.min(x, Math.abs(x - 12)) <= STEP_TOL && (Math.abs(f[i - 1]) < 1.5 || Math.sign(f[i - 1]) === Math.sign(s[j - 1]));
        best[i][j] = Math.max(best[i - 1][j], best[i][j - 1], best[i - 1][j - 1] + (near ? 1 : 0));
      }
    }
    return best[f.length][s.length] / Math.max(f.length, s.length);
  }

  /* How alike two tunes' long and short notes are: each note's share of the whole, 0-1. */
  function rhythm(fox, sung) {
    const a = fox.map((n) => n[2]);
    const b = sung.map((n) => n.dur);
    if (b.length < 2) return 0;
    const sa = a.reduce((x, y) => x + y, 0);
    const sb = b.reduce((x, y) => x + y, 0);
    let d = 0;
    a.forEach((x, i) => { d += Math.abs(x / sa - b[Math.min(b.length - 1, Math.round((i * (b.length - 1)) / Math.max(1, a.length - 1)))] / sb); });
    return 1 - d / 2;
  }

  function check(phrase, frames, L = root.EchoListen) {
    const voice = frames.filter((f) => f.midi != null && f.db > -62);
    const heard = +(voice.length * L.STEP).toFixed(2);
    const sung = L.notesOf(voice);
    const res = { outcome: 'silent', heard, score: 0, shape: 0, rhythm: 0, sung: sung.map((n) => Math.round(n.midi * 10) / 10) };
    if (heard < MIN_SING) return res;
    if (!L.sungOf(frames).sung) return { ...res, outcome: 'spoken' };
    const fox = phrase.notes.filter((n) => n[2] >= MIN_NOTE);
    res.score = L.judge(frames, { notes: fox.map((n) => n[0]), key: 'free', tolerance: 1, pass: PASS, minDb: -60 }).score;
    res.shape = +shape(fox.map((n) => n[0]), sung.map((n) => n.midi)).toFixed(2);
    res.rhythm = +rhythm(fox, sung).toFixed(2);
    const span = (a) => (a.length ? a[a.length - 1].t + a[a.length - 1].dur - a[0].t : 0);
    const ratio = span(sung) / span(fox.map(([, t, dur]) => ({ t, dur })));
    const alike = Math.abs(sung.length - fox.length) <= Math.max(1, Math.round(fox.length * 0.35)) && ratio > 0.45 && ratio < 2.2;
    const copy = alike && res.shape >= SHAPE && (res.score >= PASS || res.shape >= SHAPE_ALONE) && res.rhythm >= RHYTHM;
    res.outcome = copy ? 'copy' : 'own';
    return res;
  }

  root.FoxCopy = { check, shape, rhythm, PASS, SHAPE };
})(typeof window !== 'undefined' ? window : globalThis);
