/* Hide mode's ears: how loud the class is singing, moment to moment, and whether it just got
   louder or softer, for Mookie to follow. Fed the mic's level every 40 ms (listen.js measures
   it in memory); only the last couple of seconds of numbers are kept, and nothing is recorded.

   const ears = ClosetLoud.create(cal)   cal: an earlier warm-up's calibrate(), or nothing
   ears.push(db, t)          a measurement: dB below the mic's full scale, at t seconds
   ears.level                how loud the singing is: the loud part of the last 1.2 s (dB)
   ears.now                  the singing right now: the middle of the last 0.8 s (dB)
   ears.calibrate(loud, soft)  the warm-up's loud and soft verses (lists of dB): returns cal
   ears.mark(t)              Mookie moved or leaned: louder or softer is judged from here
   ears.heard(t)             'louder', 'softer', 'quiet' (nobody singing for a while),
                             'back' (singing again), or null
   ears.verdict(t)           since the mark, all told: 'louder', 'softer' or 'none'
   ears.warmth               0 (soft) to 1 (loud), for Kyle's size

   Works as a plain <script> (window.ClosetLoud) and in Node (tests). */
(function (root) {
  'use strict';

  const WIN = 30; // measurements in a level (1.2 s)
  const NOW = 20; // and in now (0.8 s): a breath between phrases doesn't move its middle
  const GRACE = 0.7; // seconds after a mark before the class can have answered
  const HOLD = 0.4; // how long louder or softer must last
  const QUIET_FOR = 3.5; // seconds of nobody singing before Mookie stops to listen
  const FLOOR = -75;

  const pct = (list, p) => {
    if (!list.length) return -Infinity;
    const s = list.slice().sort((a, b) => a - b);
    return s[Math.min(s.length - 1, Math.floor(s.length * p))];
  };
  /* A list of dB measurements as levels: each the loud part of the 1.2 s up to it. */
  function levels(dbs) {
    const out = [];
    for (let i = WIN; i <= dbs.length; i++) out.push(pct(dbs.slice(i - WIN, i), 0.8));
    return out;
  }

  function create(cal = null) {
    const recent = [];
    let floor = Infinity;
    let peak = -Infinity; // the loudest lately (falling slowly)
    let lastT = null;
    let ref = null; // what louder and softer are judged against (moves on after each)
    let base = -Infinity; // the singing at the mark
    let since = []; // [t, now] after the mark, while anyone sings
    let marked = -Infinity;
    let upSince = null;
    let downSince = null;
    let quietSince = null;
    let backSince = null;
    let quiet = false;
    const ears = {
      level: -Infinity,
      now: -Infinity,
      get floor() { return floor; },
      get cal() { return cal; },
      get threshold() { return cal ? Math.max(2.5, Math.min(6, cal.span * 0.3)) : 3.5; },
      /* Below this nobody is singing: a little over the quietest it's been (the room, the
         banjo), but well under their singing, should they never stop. */
      get hush() {
        const room = (floor === Infinity ? FLOOR : floor) + 6;
        if (cal) return Math.max(cal.soft - 8, Math.min(room, cal.soft - 3));
        return peak > -Infinity ? Math.min(room, peak - 16) : room;
      },
      get warmth() {
        if (ears.level === -Infinity) return 0;
        if (cal) return Math.max(0, Math.min(1, (ears.level - cal.soft) / cal.span));
        return Math.max(0, Math.min(1, (ears.level - peak + 16) / 16));
      },
      get quiet() { return quiet; },
      push(db, t) {
        recent.push(Math.max(FLOOR, db));
        if (recent.length > WIN) recent.shift();
        if (recent.length < 8) return;
        ears.level = pct(recent, 0.8);
        ears.now = pct(recent.slice(-NOW), 0.5);
        if (ears.level < floor) floor = ears.level;
        peak = Math.max(ears.level, peak - 0.3 * Math.max(0, t - (lastT ?? t)));
        lastT = t;
        if (t - marked >= GRACE && ears.now >= ears.hush) {
          since.push([t, ears.now]);
          if (since.length > 200) since.shift();
        }
      },
      mark(t) {
        ref = ears.now;
        base = ears.now >= ears.hush ? ears.now : -Infinity;
        since = [];
        marked = t;
        upSince = downSince = null;
      },
      heard(t) {
        if (ears.level === -Infinity) return null;
        // nobody singing
        if (ears.level < ears.hush) {
          backSince = null;
          if (quietSince == null) quietSince = t;
          if (!quiet && t - quietSince >= QUIET_FOR) {
            quiet = true;
            return 'quiet';
          }
          return null;
        }
        quietSince = null;
        if (quiet) {
          if (backSince == null) backSince = t;
          if (t - backSince < 0.5) return null;
          quiet = false;
          backSince = null;
          ears.mark(t);
          return 'back';
        }
        const lv = ears.now;
        // a breath, or the gap between verses
        if (lv < ears.hush) {
          upSince = downSince = null;
          return null;
        }
        if (ref == null || ref < ears.hush) {
          ref = lv;
          if (base === -Infinity) base = lv;
          return null;
        }
        if (t - marked < GRACE) return null;
        const T = ears.threshold;
        if (lv >= ref + T) {
          downSince = null;
          if (upSince == null) upSince = t;
          if (t - upSince >= HOLD) {
            ref = lv;
            upSince = null;
            return 'louder';
          }
        } else if (lv <= ref - T) {
          upSince = null;
          if (downSince == null) downSince = t;
          if (t - downSince >= HOLD) {
            ref = lv;
            downSince = null;
            return 'softer';
          }
        } else {
          upSince = downSince = null;
        }
        return null;
      },
      /* How the singing went since the mark, on the whole: the later half against the start. */
      verdict(t) {
        if (base === -Infinity) return 'none';
        const late = since.filter(([s]) => s >= (marked + t) / 2);
        if (late.length < 5) return 'none';
        const d = late.reduce((a, [, v]) => a + v, 0) / late.length - base;
        const T = ears.threshold * 0.5;
        return d >= T ? 'louder' : d <= -T ? 'softer' : 'none';
      },
      /* The warm-up: how loud this room's loud and soft are. Null when nobody sang. */
      calibrate(loudDbs, softDbs) {
        const L = pct(levels(loudDbs), 0.5);
        let S = pct(levels(softDbs), 0.5);
        const room = floor === Infinity ? Math.min(pct(loudDbs, 0.05), pct(softDbs, 0.05)) : floor;
        if (!(L > room + 6) || !(L > -66)) return (cal = null);
        // Sung the same both times, or soft louder than loud: assume a usual spread.
        if (!(S < L - 3)) S = L - 10;
        cal = { loud: L, soft: Math.max(S, room + 3), span: 0 };
        cal.span = Math.max(4, cal.loud - cal.soft);
        return cal;
      },
    };
    return ears;
  }

  root.ClosetLoud = { create, levels, pct, WIN };
})(typeof window !== 'undefined' ? window : globalThis);
