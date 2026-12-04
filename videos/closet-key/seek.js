/* Hide mode's Mookie: where he goes next. He can't see the key; he goes by the singing.

   At a fork he stops a moment, then tries a way: slowly, then standing with his ears up until
   the class answers. Louder: that's the way, off he goes. Softer: back to the fork, and another
   way. No answer: on he goes, still listening; if it turns softer later, back to the fork too.
   He follows his nose a little, more so as time goes on (and more with no mic), so a round
   always ends.

   const s = ClosetSeek.create(maze, key, { rng, ears, spots })   ears: a ClosetLoud, or null
   s.next(cell, t)    at each cell (t in seconds). One of:
     { found: true }          the key is here
     { go, look, wait, slow } walk on to cell go. look: look in the spot here first; wait: stand
                              this long first (at a fork); slow: trying a way, listening
     { stay: true, look }     stand here, listening, until s.tick says where to go
   s.tick(t)          every frame: null, or one of
     { go, look, slow }       (after a stay) walk on
     { fast: true }           the class said yes: on at his usual speed, or hurrying
     { turn: true }           the class said no: turn round now, back to the cell he left
                              (then s.next as usual takes him on back to the fork)
     { quiet: true }          nobody's singing: he stops at the next cell and waits a while,
                              then looks by himself
     { back: true }           singing again (with a go, when he was standing)

   Works as a plain <script> (window.ClosetSeek) and in Node (tests). */
(function (root) {
  'use strict';

  const M = root.ClosetMaze;
  const COLD_FOR = 40; // seconds a way the singing said no to stays out of favour
  const PAUSE = 0.35; // seconds he stops at a fork
  const SLOW = 0.6; // how fast he tries a way, of his usual speed
  const ASK = 2.2; // seconds he gives the class to answer, from when he sets off on a way
  const LATER = 1.2; // seconds on a way before softer means that way
  const HUSH = 8; // seconds he waits when nobody's singing, before he looks by himself

  function create(maze, key, { rng = Math.random, ears = null, spots = [], nose0 = ears ? 0 : 0.15, grow = ears ? 1 / 60 : 1 / 40, patience = 75, ask = ASK } = {}) {
    const dist = M.dist(maze, key.c, key.r);
    const visits = maze.open.map((row) => row.map(() => 0));
    const cold = new Map();
    const looked = new Set();
    const id = (a) => `${a.c},${a.r}`;
    const same = (a, b) => !!a && !!b && a.c === b.c && a.r === b.r;
    const edge = (a, b) => `${id(a)}>${id(b)}`;
    let prev = null; // the cell he came from
    let last = null; // the step he's taking: { from, to }
    let branch = null; // the way he's on, from a fork: { fork, from, first, t }
    let trying = null; // the question he's asking the class: { start, until, marked }
    let home = null; // the fork he's going back to: { fork, from }
    let staying = null; // standing, listening: { cell, from }
    let quiet = false; // nobody singing: since when
    let t0 = null;
    const elapsed = (t) => t - (t0 ?? t);
    const tired = (t) => Math.min(1, elapsed(t) / patience);
    const isCold = (a, n, t) => cold.has(edge(a, n)) && t - cold.get(edge(a, n)) < COLD_FOR;
    const listening = (t) => !!ears && !quiet && tired(t) < 1;
    const waiting = (t) => quiet !== false && t - quiet < HUSH;

    /* The ways on from a cell, best first; a fork when there's a choice. */
    function rank(cell, from, t) {
      const ways = M.ways(maze, cell.c, cell.r);
      const ahead = ways.filter((n) => !from || !same(n, from));
      const opts = ahead.length ? ahead : ways;
      const nose = nose0 + elapsed(t) * grow;
      const score = (n) => rng() * 0.6 - 0.9 * visits[n.r][n.c] * (1 - 0.7 * tired(t)) -
        (isCold(cell, n, t) ? 5 * (1 - tired(t)) : 0) +
        (dist[n.r][n.c] < dist[cell.r][cell.c] ? nose : 0);
      return { list: opts.map((n) => [score(n), n]).sort((a, b) => b[0] - a[0]).map((x) => x[1]), fork: opts.length >= 2 };
    }

    function lookHere(cell) {
      const spot = spots.find((s) => same(s, cell));
      const warm = ears ? ears.warmth : 0;
      const look = !!spot && !looked.has(id(cell)) && rng() < 0.2 + 0.5 * warm;
      if (look) looked.add(id(cell));
      return look;
    }

    /* Where to from here (not the key's cell). */
    function onward(cell, from, t, look) {
      const step = (d) => {
        last = { from: cell, to: d.go };
        return d;
      };
      if (home && !same(cell, home.fork)) return step({ go: M.path(maze, cell, home.fork)[1], look });
      if (home) {
        from = home.from; // he chooses again, as when he first came to the fork
        home = null;
      }
      const { list, fork } = rank(cell, from, t);
      const go = list[0];
      if (!fork) return step({ go, look });
      branch = { fork: cell, from, first: go, t };
      const slow = listening(t);
      const wait = PAUSE + (look ? 1.4 : 0);
      trying = slow ? { start: t + wait, until: t + wait + ask, marked: false } : null;
      return step({ go, look, wait: PAUSE, slow });
    }

    function next(cell, t) {
      if (t0 == null) t0 = t;
      visits[cell.r][cell.c]++;
      const from = prev;
      prev = cell;
      staying = null;
      if (same(cell, key)) return { found: true };
      const look = lookHere(cell);
      // Nobody singing, or still waiting for the class to answer about this way: he listens.
      if (waiting(t) || (trying && !home && branch && !same(cell, branch.fork))) {
        staying = { cell, from };
        return { stay: true, look };
      }
      return onward(cell, from, t, look);
    }

    /* On after standing and listening. */
    function goOn(t) {
      const { cell, from } = staying;
      staying = null;
      return onward(cell, from, t, false);
    }

    /* The class said no: turn round. Back to the fork, when the way was chosen there. */
    function no(t, toFork = true) {
      if (last) cold.set(edge(last.from, last.to), t);
      if (branch && toFork) {
        cold.set(edge(branch.fork, branch.first), t);
        home = { fork: branch.fork, from: branch.from };
      }
      branch = null;
      trying = null;
      if (staying) {
        // he's at the far end of the step: back along it
        const at = staying.cell;
        staying = null;
        prev = null;
        return onward(at, null, t, false);
      }
      prev = last ? last.to : null;
      return { turn: true };
    }

    function answer(what, t) {
      trying = null;
      if (what === 'softer' && branch) return no(t);
      if (staying) return goOn(t);
      return what === 'louder' ? { fast: true } : null;
    }

    function tick(t) {
      if (!ears) return null;
      if (trying && !trying.marked && t >= trying.start) {
        ears.mark(t);
        trying.marked = true;
      }
      const h = ears.heard(t);
      if (h === 'quiet') {
        quiet = t;
        trying = null;
        return { quiet: true };
      }
      if (h === 'back') {
        quiet = false;
        return staying ? { back: true, ...goOn(t) } : { back: true };
      }
      if (quiet !== false) return staying && !waiting(t) ? goOn(t) : null;
      if (tired(t) >= 1) {
        trying = null;
        return staying ? goOn(t) : null;
      }
      if (trying && trying.marked) {
        if (h === 'louder' || h === 'softer') return answer(h, t);
        if (t >= trying.until) return answer(ears.verdict(t), t);
        return null;
      }
      if (h === 'louder') return { fast: true };
      // Softer on a way he chose a while ago: that way's wrong. Long after the fork, he just
      // turns round.
      if (h === 'softer' && !home && (!branch || t - branch.t >= LATER)) return no(t, !!branch && t - branch.t < 8);
      return null;
    }

    return { next, tick, dist, get trying() { return !!trying; } };
  }

  root.ClosetSeek = { create, PAUSE, SLOW, ASK };
})(typeof window !== 'undefined' ? window : globalThis);
