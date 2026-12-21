/* Sing-back listening for echo videos: the teacher sings, the student sings it back, and this
   decides whether the echo was loud enough and close enough to pick the next clip.

   Privacy: the mic is analysed live, in memory, on this device. Nothing is recorded, kept or
   sent. Each ~40 ms the mic's latest samples are measured (loudness, pitch) into a few numbers
   and the samples are overwritten by the next read. No MediaRecorder, no storage, no network.
   The mic is closed (the browser's mic light goes off) when close() is called.

   An echo is { notes, for, key, tolerance, pitch, minDb, pass }:
     notes      what the student should sing back: ['G4', 'E4'] or MIDI numbers [67, 64].
     for        how long to listen, in seconds (default: 0.5 s per note + 1 s).
     key        'same' (default): sung in the video's key, any octave (children sing an octave up).
                'free': any key, only the tune's shape counts.
     tolerance  how far off a note may be and still count, in semitones (default 0.75).
     pitch      false: judge loudness only (a whole class singing together).
     minDb      how loud the singing must be, in dB below the mic's full scale (default -40).
     pass       the share of the tune that must be right for "great" (default 0.7).
     frames     true: listen() also answers with what it measured ({ t, db, midi } every 40 ms),
                for a player that judges the singing its own way. Kept in memory only.
     quiet      seconds: stop listening early once there has been singing and then this long
                without any (the student has finished). `for` is then the longest it listens.
     each       a function given each of those measurements as it is made, for a player that
                draws the singing live (the slide whistle's line). Kept in memory only.
   judge() answers 'great', 'louder' (not heard, or too quiet) or 'again' (heard, not right).

   Works as a plain <script> (window.EchoListen) and in Node (tests). */
(function (root) {
  'use strict';

  const DEFAULTS = { key: 'same', tolerance: 0.75, pitch: true, minDb: -40, pass: 0.7 };
  const STEP = 0.04; // seconds between measurements
  const NOISE_DB = -62; // quieter than this is the room, not a voice
  const MIN_SING = 0.25; // seconds of voice needed before an echo counts as heard

  const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

  /* 'G4' -> 67, 'Eb4' -> 63, 'F#3' -> 54, 64 -> 64 */
  function midiOf(n) {
    if (typeof n === 'number') return n;
    const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(String(n).trim());
    if (!m) throw new Error(`Not a note: ${n}`);
    return 12 * (Number(m[3]) + 1) + LETTER[m[1].toUpperCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  }

  const midiOfHz = (hz) => 69 + 12 * Math.log2(hz / 440);

  function dbOf(buf, n = buf.length) {
    let s = 0;
    for (let i = 0; i < n; i++) s += buf[i] * buf[i];
    return 10 * Math.log10(s / n + 1e-12);
  }

  /* The pitch of one voice in buf (YIN), between 80 and 1100 Hz: { hz, clarity } or null. */
  function pitchOf(buf, rate, d = new Float32Array(Math.ceil(rate / 80) + 2)) {
    const minTau = Math.floor(rate / 1100);
    const maxTau = Math.min(Math.ceil(rate / 80), Math.floor(buf.length / 2));
    const W = buf.length - maxTau;
    if (W < 64) return null;
    d[0] = 1;
    let sum = 0;
    for (let tau = 1; tau <= maxTau; tau++) {
      let s = 0;
      for (let i = 0; i < W; i++) {
        const x = buf[i] - buf[i + tau];
        s += x * x;
      }
      sum += s;
      d[tau] = sum ? (s * tau) / sum : 1;
    }
    let tau = -1;
    for (let t = minTau; t <= maxTau; t++) {
      if (d[t] < 0.15) {
        while (t + 1 <= maxTau && d[t + 1] < d[t]) t++;
        tau = t;
        break;
      }
    }
    if (tau < 0) return null;
    const a = d[tau - 1] ?? d[tau];
    const c = d[tau + 1] ?? d[tau];
    const den = a + c - 2 * d[tau];
    const exact = den > 0 ? tau + (a - c) / (2 * den) : tau;
    return { hz: rate / exact, clarity: 1 - d[tau] };
  }

  /* Voiced frames -> the notes sung: runs that hold one pitch for at least 80 ms. */
  function notesOf(frames) {
    const notes = [];
    let run = [];
    const flush = () => {
      if (run.length >= 2) {
        const m = run.map((f) => f.midi).sort((x, y) => x - y)[run.length >> 1];
        notes.push({ midi: m, t: run[0].t, dur: run.length * STEP });
      }
      run = [];
    };
    for (const f of frames) {
      if (f.midi == null) { flush(); continue; }
      const last = run[run.length - 1];
      if (last && (f.t - last.t > STEP * 2.5 || Math.abs(f.midi - last.midi) > 0.8)) flush();
      run.push(f);
    }
    flush();
    // A held note the detector split in two is one note.
    return notes.reduce((out, n) => {
      const p = out[out.length - 1];
      if (p && Math.abs(p.midi - n.midi) < 0.5 && n.t - (p.t + p.dur) < STEP * 3) p.dur = n.t + n.dur - p.t;
      else out.push({ ...n });
      return out;
    }, []);
  }

  /* Semitones between two notes; with octaves folded, a child singing an octave up is right. */
  const apart = (a, b) => {
    const x = Math.abs(a - b) % 12;
    return Math.min(x, 12 - x);
  };

  /* How much of the tune was sung right (0-1), with the sung notes moved by shift semitones:
     the sung notes are lined up with the tune's in order (the most that can match); the score is
     the share of the tune's notes that were sung, times the share of the singing that was them
     (so extra notes count against it as much as missing ones). */
  function scoreAt(targets, sung, tol, shift) {
    const n = targets.length;
    const m = sung.length;
    // best[i][j]: [notes matched, seconds of them] lining up targets[i..] with sung[j..]
    const best = Array.from({ length: n + 1 }, () => Array(m + 1).fill(null).map(() => [0, 0]));
    const more = (a, b) => (a[0] !== b[0] ? a[0] > b[0] : a[1] > b[1]) ? a : b;
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        let b = more(best[i + 1][j], best[i][j + 1]);
        if (apart(sung[j].midi + shift, targets[i]) <= tol) {
          const r = best[i + 1][j + 1];
          b = more([r[0] + 1, r[1] + sung[j].dur], b);
        }
        best[i][j] = b;
      }
    }
    const [hit, secs] = m ? best[0][0] : [0, 0];
    const total = sung.reduce((a, x) => a + x.dur, 0);
    return (hit / n) * (total ? secs / total : 0);
  }

  /* Was it sung, or spoken? For arioso (making up a tune), an answer has to be a tune: notes
     held on a pitch for a moment, and more than one pitch. Speech slides about between pitches
     and holds few of them; a word said (or sung) on one pitch, like "lu", has no tune.
     frames as listen() measures them. Answers { sung, notes (held, in order), held (share of the
     voice spent on held notes, 0-1), range (semitones between the lowest and highest) }. */
  const SUNG = { minNote: 0.16, steady: 0.9, notes: 2, range: 1.5, held: 0.3 };
  function sungOf(frames, o = SUNG) {
    const voiced = frames.filter((f) => f.midi != null && f.db > NOISE_DB);
    // runs of voice without a break or a jump, and of those the notes: long enough, and steady
    // (a sung note keeps its pitch; a spoken syllable slides)
    const notes = [];
    let run = [];
    const flush = () => {
      const dur = run.length * STEP;
      if (dur >= o.minNote) {
        const ms = run.map((f) => f.midi).sort((x, y) => x - y);
        const lo = ms[Math.floor(ms.length * 0.1)];
        const hi = ms[Math.ceil(ms.length * 0.9) - 1];
        if (hi - lo <= o.steady) notes.push({ midi: ms[ms.length >> 1], t: run[0].t, dur });
      }
      run = [];
    };
    for (const f of voiced) {
      const last = run[run.length - 1];
      if (last && (f.t - last.t > STEP * 2.5 || Math.abs(f.midi - last.midi) > 0.8)) flush();
      run.push(f);
    }
    flush();
    const voice = voiced.length * STEP;
    const held = voice ? notes.reduce((a, n) => a + n.dur, 0) / voice : 0;
    const ms = notes.map((n) => n.midi);
    const range = ms.length ? Math.max(...ms) - Math.min(...ms) : 0;
    return { sung: notes.length >= o.notes && range >= o.range && held >= o.held, notes, held: +held.toFixed(2), range: +range.toFixed(1) };
  }

  /* frames: [{ t, db, midi }] as listen() measures them (midi null when no pitch was found).
     Answers { outcome, heard (s of voice), level (dB), score (0-1), sung: [midi] }. */
  function judge(frames, echo = {}) {
    const o = { ...DEFAULTS, ...echo };
    const loudEnough = (f) => f.db > NOISE_DB;
    const voice = frames.filter((f) => loudEnough(f) && (f.midi != null || !o.pitch));
    const heard = voice.length * STEP;
    const dbs = voice.map((f) => f.db).sort((x, y) => x - y);
    const level = dbs.length ? dbs[Math.floor(dbs.length * 0.6)] : -Infinity;
    const res = { outcome: 'louder', heard: +heard.toFixed(2), level: +level.toFixed(1), score: 0, sung: [] };
    if (heard < MIN_SING || level < o.minDb) return res;
    if (!o.pitch) return { ...res, outcome: 'great', score: 1 };

    const targets = (o.notes || []).map(midiOf);
    const voiced = voice.filter((f) => f.midi != null);
    const sung = notesOf(voiced);
    res.sung = sung.map((n) => Math.round(n.midi * 10) / 10);
    if (!targets.length) return { ...res, outcome: 'great', score: 1 };

    // Singing it right twice over is still right.
    const tunes = [1, 2, 3].map((r) => Array(r).fill(targets).flat());
    const shifts = o.key === 'free' ? Array.from({ length: 49 }, (_, i) => -6 + i * 0.25) : [0];
    let best = 0;
    for (const tune of tunes) for (const s of shifts) best = Math.max(best, scoreAt(tune, sung, o.tolerance, s));
    res.score = +best.toFixed(2);
    res.outcome = best >= o.pass ? 'great' : 'again';
    return res;
  }

  /* How long to listen for an echo. */
  const lengthOf = (echo = {}) => echo.for || 1 + 0.5 * ((echo.notes || []).length || 2);

  /* The live listener. One mic, opened by open() (from a tap: browsers ask for the mic then).
     Hiding the page (another app, the phone locked, a home-screen app sent to the background)
     lets go of the mic, and the mic comes back when the page does, if it was on: phones end or
     mute the mic of a page in the background, and a home-screen app on an iPhone comes back
     with it dead and its sound paused. What the browser won't do without a tap is done on the
     next tap anywhere. Only close() (the student turning it off, or the song ending) keeps it off. */
  function createListener() {
    let ctx = null;
    let ownCtx = false;
    let stream = null;
    let src = null;
    let an = null;
    let buf = null;
    let scratch = null;
    let level = 0;
    let timer = 0;
    let frames = null;
    let done = null;
    let until = 0;
    let quiet = 0;
    let lastVoice = -1;
    let voiced = 0;
    let each = null;
    let wanted = false; // the mic is meant to be on
    let givenCtx; // the player's AudioContext, from open()
    let away = false; // the page is hidden
    let leaving = false; // the page is being left (it may come back from the browser's cache)
    let opening = null;
    let onTap = null;

    function tick() {
      if (!an) return;
      an.getFloatTimeDomainData(buf);
      const db = dbOf(buf);
      level = Math.max(0, Math.min(1, (db + 70) / 55));
      if (!frames) return;
      const p = db > NOISE_DB ? pitchOf(buf, ctx.sampleRate, scratch) : null;
      const t = frames.length * STEP;
      const f = { t, db, midi: p && p.clarity > 0.8 ? midiOfHz(p.hz) : null };
      frames.push(f);
      if (f.midi != null) { voiced += STEP; lastVoice = t; }
      each?.(f);
      if (frames && (ctx.currentTime >= until || (quiet && voiced >= MIN_SING && t - lastVoice >= quiet))) finish();
    }

    function finish() {
      const f = frames;
      const d = done;
      frames = null;
      done = null;
      each = null;
      d?.(f || []);
    }

    function cancel() {
      if (!done) return;
      const d = done;
      frames = null;
      done = null;
      each = null;
      d(null);
    }

    /* Lets go of the mic (its light goes off), keeping whether it is wanted. */
    function release() {
      cancel();
      clearInterval(timer);
      timer = 0;
      stream?.getTracks().forEach((t) => t.stop());
      src?.disconnect();
      if (ownCtx) ctx?.close().catch(() => {});
      stream = src = an = buf = scratch = ctx = null;
      level = 0;
      if (root.EchoListen?.live === me) root.EchoListen.live = null;
    }

    async function start(audioCtx) {
      if (!root.navigator?.mediaDevices?.getUserMedia) return false;
      let s;
      try {
        s = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false },
        });
      } catch {
        return false;
      }
      if (stream) { s.getTracks().forEach((t) => t.stop()); return true; } // opened meanwhile
      stream = s;
      ownCtx = !audioCtx || audioCtx.state === 'closed';
      ctx = ownCtx ? new AudioContext() : audioCtx;
      if (ctx.state !== 'running') await ctx.resume().catch(() => {});
      src = ctx.createMediaStreamSource(stream);
      an = ctx.createAnalyser();
      an.fftSize = 2048;
      src.connect(an);
      buf = new Float32Array(an.fftSize);
      scratch = new Float32Array(Math.ceil(ctx.sampleRate / 80) + 2);
      timer = setInterval(tick, STEP * 1000);
      // A mic that is turned off, unplugged or taken by the phone: let go, and try again on the
      // way back (carrying on meanwhile as with no mic).
      const track = stream.getAudioTracks()[0];
      track?.addEventListener('ended', () => { if (stream === s) { release(); revive(); } });
      // the mic button's level meter (/videos/controls.js) reads the open one
      if (root.EchoListen) root.EchoListen.live = me;
      return true;
    }

    /* Brings a wanted mic back: open again if it was let go or went dead, and wake the sound. */
    async function revive() {
      if (!wanted || away || opening) return;
      const track = stream?.getAudioTracks()[0];
      if (stream && (!track || track.readyState === 'ended' || track.muted)) release();
      if (!stream) {
        opening = start(givenCtx);
        const ok = await opening;
        opening = null;
        if (!ok) { armTap(); return; }
      }
      if (ctx && ctx.state !== 'running') {
        await ctx.resume().catch(() => {});
        if (ctx && ctx.state !== 'running') armTap();
      }
    }

    /* Phones may open the mic or wake the sound only from a tap: the next one tries again. */
    function armTap() {
      if (onTap || !root.addEventListener) return;
      onTap = () => {
        root.removeEventListener('pointerdown', onTap, true);
        root.removeEventListener('keydown', onTap, true);
        onTap = null;
        revive();
      };
      root.addEventListener('pointerdown', onTap, true);
      root.addEventListener('keydown', onTap, true);
    }

    if (root.addEventListener && root.document) {
      // Registered before the player's own pagehide (which closes the listener), so leaving the
      // page lets go of the mic without turning it off for the way back.
      const hide = () => { away = true; release(); };
      const back = () => { away = leaving = false; revive(); };
      root.addEventListener('pagehide', () => { leaving = true; hide(); }, true);
      root.addEventListener('pageshow', back, true);
      root.document.addEventListener('visibilitychange', () => (root.document.hidden ? hide() : back()));
    }

    const me = {
      /* true when the mic is open; false when it can't be (no mic, or the answer was no). */
      async open(audioCtx) {
        if (stream) return true;
        givenCtx = audioCtx;
        if (opening) return opening;
        opening = start(audioCtx);
        const ok = await opening;
        opening = null;
        if (ok) wanted = true;
        return ok;
      },
      get isOpen() { return !!stream; },
      /* 0-1, for a level meter. */
      get level() { return stream ? level : 0; },
      /* Listens for one echo: resolves with judge()'s answer, or null with no mic. */
      listen(echo = {}) {
        if (!stream) return Promise.resolve(null);
        if (done) finish();
        frames = [];
        each = typeof echo.each === 'function' ? echo.each : null;
        until = ctx.currentTime + lengthOf(echo);
        quiet = echo.quiet || 0;
        lastVoice = -1;
        voiced = 0;
        return new Promise((r) => { done = (f) => r(f ? { ...judge(f, echo), ...(echo.frames ? { frames: f } : {}) } : null); });
      },
      /* Stops listening early (the student skipped ahead): resolves the listen() with null. */
      cancel,
      /* Turns the mic off: it stays off until open() again. (Leaving the page only lets go of it.) */
      close() {
        if (!leaving) wanted = false;
        release();
      },
    };
    return me;
  }

  root.EchoListen = { createListener, judge, sungOf, SUNG, lengthOf, pitchOf, notesOf, midiOf, dbOf, STEP };
})(typeof window !== 'undefined' ? window : globalThis);
