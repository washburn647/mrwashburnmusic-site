/* Closet Key's garden mazes: a grid of hedges with loops and dead ends, now and then a 2 x 2
   garden room with something in the middle, and hiding spots in the dead ends and corners.

   const m = ClosetMaze.make({ cols: 9, rows: 8, rng, loops, gaps })
                  loops: the share of dead ends given a way out; gaps: of other hedges opened
   m.open[r][c]   which ways a cell is open: N 1, E 2, S 4, W 8 (a gap in the hedge that way)
   m.gate         { c, r }: where Mookie comes in, through the west side of the bottom row
   m.room         { c, r, kind } (its top left cell) or null
   m.spots        [{ id, c, r, side, kind }]: side is the hedge it stands against: 'n', 'e', 's', 'w'
   ClosetMaze.dist(m, c, r)       steps along the paths from c, r to every cell: d[r][c]
   ClosetMaze.path(m, a, b)       a shortest way from cell a to cell b, as [{ c, r }], both ends in
   ClosetMaze.ways(m, c, r)       the cells next door with no hedge between
   ClosetMaze.hideKey(m, rng, last)  a spot for the key: 3 or more steps from the gate, not last

   Works as a plain <script> (window.ClosetMaze) and in Node (tests). */
(function (root) {
  'use strict';

  const N = 1, E = 2, S = 4, W = 8;
  const DIRS = [
    { bit: N, back: S, dc: 0, dr: -1, side: 'n' },
    { bit: E, back: W, dc: 1, dr: 0, side: 'e' },
    { bit: S, back: N, dc: 0, dr: 1, side: 's' },
    { bit: W, back: E, dc: -1, dr: 0, side: 'w' },
  ];
  const KINDS = ['rose', 'shrub', 'tulips', 'sunflowers', 'grass', 'pumpkin', 'cabbage', 'leaves', 'flowerpot',
    'can', 'barrow', 'bucket', 'boot', 'birdhouse', 'gnome', 'stone', 'log', 'stump', 'birdbath', 'mailbox',
    'crate', 'toadstool', 'berries'];
  const ROOMS = ['fountain', 'pond', 'tree'];
  /* Where a spot stands in its cell, from the cell's middle, in cells (garden.js draws it there),
     and room for the biggest drawing round its foot, and for each room's middle round the
     room's centre: nothing may stand on anything else. */
  const SPOT_AT = { n: [0, -8 / 124], s: [0, 56 / 124], e: [40 / 124, 4 / 124], w: [-40 / 124, 4 / 124] };
  const SPOT_BOX = [-0.41, -0.82, 0.44, 0.05];
  // End's corner of the stage, in cells from the maze's bottom right (garden.js puts the maze's
  // right edge 40 px and its bottom 44 px from the stage's, at 124 px a cell, on 1920 × 1080; End
  // is 7.5% of the width, 2.5% and 4% in), with a little room
  const END_BOX = (cols, rows) => [cols - 1.3, rows - 1.25, cols + 1, rows + 1];
  const ROOM_BOX = { fountain: [-0.43, -0.35, 0.43, 0.28], pond: [-0.47, -0.2, 0.47, 0.24], tree: [-0.43, -0.91, 0.43, 0.22] };

  const bits = (x) => (x & 1) + ((x >> 1) & 1) + ((x >> 2) & 1) + ((x >> 3) & 1);
  const pick = (list, rng) => list[Math.floor(rng() * list.length)];
  function shuffle(list, rng) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /* A small seeded random number generator, for tests and for repeatable mazes. */
  function seeded(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function ways(m, c, r) {
    const out = [];
    for (const d of DIRS) if (m.open[r][c] & d.bit) out.push({ c: c + d.dc, r: r + d.dr });
    return out;
  }

  function dist(m, c, r) {
    const d = m.open.map((row) => row.map(() => Infinity));
    d[r][c] = 0;
    const q = [[c, r]];
    for (let i = 0; i < q.length; i++) {
      const [x, y] = q[i];
      for (const n of ways(m, x, y)) {
        if (d[n.r][n.c] !== Infinity) continue;
        d[n.r][n.c] = d[y][x] + 1;
        q.push([n.c, n.r]);
      }
    }
    return d;
  }

  function path(m, a, b) {
    const d = dist(m, b.c, b.r);
    if (d[a.r][a.c] === Infinity) return null;
    const out = [{ c: a.c, r: a.r }];
    let cur = a;
    while (cur.c !== b.c || cur.r !== b.r) {
      cur = ways(m, cur.c, cur.r).find((n) => d[n.r][n.c] === d[cur.r][cur.c] - 1);
      out.push(cur);
    }
    return out;
  }

  function make({ cols = 9, rows = 8, rng = Math.random, room = rng() < 0.6, spots = 12 + Math.floor(rng() * 5), loops = 0.35, gaps = 0 } = {}) {
    const open = Array.from({ length: rows }, () => Array(cols).fill(0));
    const seen = Array.from({ length: rows }, () => Array(cols).fill(false));
    const gate = { c: 0, r: rows - 1 };
    const inside = (c, r) => c >= 0 && r >= 0 && c < cols && r < rows;

    // A garden room: 2 x 2 cells with no hedges inside, away from the edges and the gate.
    let rm = null;
    if (room && cols >= 5 && rows >= 5) {
      rm = { c: 1 + Math.floor(rng() * (cols - 3)), r: 1 + Math.floor(rng() * (rows - 4)), kind: pick(ROOMS, rng) };
      open[rm.r][rm.c] |= E | S;
      open[rm.r][rm.c + 1] |= W | S;
      open[rm.r + 1][rm.c] |= N | E;
      open[rm.r + 1][rm.c + 1] |= N | W;
    }
    const inRoom = (c, r) => !!rm && c >= rm.c && c <= rm.c + 1 && r >= rm.r && r <= rm.r + 1;

    // The paths: a growing tree from the gate, half the time from its newest cell (long winding
    // paths), half from any (more branches, so more dead ends to hide things in).
    const active = [];
    const visit = (c, r) => {
      const cells = inRoom(c, r) ? [[rm.c, rm.r], [rm.c + 1, rm.r], [rm.c, rm.r + 1], [rm.c + 1, rm.r + 1]] : [[c, r]];
      for (const [x, y] of cells) {
        seen[y][x] = true;
        active.push([x, y]);
      }
    };
    visit(gate.c, gate.r);
    while (active.length) {
      const i = rng() < 0.5 ? active.length - 1 : Math.floor(rng() * active.length);
      const [c, r] = active[i];
      const next = DIRS.filter((d) => inside(c + d.dc, r + d.dr) && !seen[r + d.dr][c + d.dc]);
      if (!next.length) {
        active.splice(i, 1);
        continue;
      }
      const d = pick(next, rng);
      open[r][c] |= d.bit;
      open[r + d.dr][c + d.dc] |= d.back;
      visit(c + d.dc, r + d.dr);
    }

    // Loops: about a third of the dead ends (loops) get a second way out, so there's more than one
    // way round, while plenty stay for hiding things in.
    const m = { cols, rows, open, gate, room: rm, spots: [] };
    const fromGate = () => dist(m, gate.c, gate.r);
    for (const [c, r] of shuffle(open.flatMap((row, r) => row.map((_, c) => [c, r])), rng)) {
      if (bits(open[r][c]) !== 1 || (c === gate.c && r === gate.r) || rng() > loops) continue;
      const shut = DIRS.filter((d) => !(open[r][c] & d.bit) && inside(c + d.dc, r + d.dr));
      if (!shut.length) continue;
      // Rather into another dead end (two fewer), and never right beside the gate.
      const best = shut.filter((d) => bits(open[r + d.dr][c + d.dc]) === 1);
      const d = pick(best.length ? best : shut, rng);
      if (Math.abs(c + d.dc - gate.c) + Math.abs(r + d.dr - gate.r) === 0) continue;
      open[r][c] |= d.bit;
      open[r + d.dr][c + d.dc] |= d.back;
    }
    // Gaps: more ways through the hedges here and there (gaps: the share of hedges opened).
    if (gaps > 0) {
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          for (const d of [DIRS[1], DIRS[2]]) {
            const c2 = c + d.dc;
            const r2 = r + d.dr;
            if (!inside(c2, r2) || open[r][c] & d.bit || rng() >= gaps) continue;
            if ((c === gate.c && r === gate.r) || (c2 === gate.c && r2 === gate.r)) continue;
            open[r][c] |= d.bit;
            open[r2][c2] |= d.back;
          }
        }
      }
    }

    // Hiding spots: dead ends most of all, then corners, then along the paths; never at the gate
    // or beside it, never in a crossing open on all sides, nor in the top right corner (under the
    // page's back button) or under End, bottom right; spread out, and none standing on another or on the room's middle.
    const g = fromGate();
    const cand = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const o = open[r][c];
        const n = bits(o);
        if (n === 4 || g[r][c] <= 1 || Math.abs(c - gate.c) + Math.abs(r - gate.r) <= 1 || (c === cols - 1 && r === 0)) continue;
        const shut = shuffle(DIRS.filter((d) => !(o & d.bit)), rng).map((d) => d.side);
        let weight;
        let sides;
        if (n === 1) {
          weight = 6;
          const back = DIRS.find((d) => d.bit === DIRS.find((x) => o & x.bit).back).side;
          sides = [back, ...shut.filter((x) => x !== back)]; // the hedge facing the way in first
        } else {
          const straight = n === 2 && ((o & (N | S)) === (N | S) || (o & (E | W)) === (E | W));
          weight = n === 2 ? (straight ? 1.4 : 2.6) : 0.8;
          // Against the back hedge (north) when there is one: it reads best from above.
          sides = shut.includes('n') ? ['n', ...shut.filter((x) => x !== 'n')] : shut;
        }
        if (inRoom(c, r)) weight *= 0.6;
        cand.push({ c, r, weight, sides });
      }
    }
    const chosen = [];
    const near = (a, b) => Math.abs(a.c - b.c) + Math.abs(a.r - b.r);
    const boxOf = (s) => {
      const x = s.c + 0.5 + SPOT_AT[s.side][0];
      const y = s.r + 0.5 + SPOT_AT[s.side][1];
      return [x + SPOT_BOX[0], y + SPOT_BOX[1], x + SPOT_BOX[2], y + SPOT_BOX[3]];
    };
    const taken = rm ? [ROOM_BOX[rm.kind].map((v, i) => v + (i % 2 ? rm.r : rm.c) + 1)] : [];
    // the bottom right corner is under End (/videos/controls.css, there all through the song):
    // no spot there, or a tap on it would end the song
    taken.push(END_BOX(cols, rows));
    const meets = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
    while (chosen.length < spots && cand.length) {
      const w = cand.map((x) => x.weight * 0.45 ** chosen.filter((y) => near(x, y) <= 2).length);
      let k = rng() * w.reduce((a, x) => a + x, 0);
      let i = 0;
      while (i < w.length - 1 && k > w[i]) k -= w[i++];
      const s = cand.splice(i, 1)[0];
      if (chosen.some((y) => near(s, y) === 1 && (ways(m, s.c, s.r).some((n) => n.c === y.c && n.r === y.r)))) continue;
      s.side = s.sides.find((side) => { const b = boxOf({ ...s, side }); return !taken.some((t) => meets(b, t)); });
      if (!s.side) continue;
      taken.push(boxOf(s));
      chosen.push(s);
    }
    const kinds = shuffle(KINDS, rng);
    m.spots = chosen
      .sort((a, b) => a.r - b.r || a.c - b.c)
      .map((s, i) => ({ id: i, c: s.c, r: s.r, side: s.side, kind: kinds[i % kinds.length] }));
    return m;
  }

  /* A spot for the key: 3 or more steps from the gate, and not where it was last time. */
  function hideKey(m, rng = Math.random, last = null) {
    const g = dist(m, m.gate.c, m.gate.r);
    const far = m.spots.filter((s) => g[s.r][s.c] >= 3 && s.id !== last);
    const any = m.spots.filter((s) => s.id !== last);
    return pick(far.length ? far : any.length ? any : m.spots, rng);
  }

  root.ClosetMaze = { make, dist, path, ways, hideKey, seeded, shuffle, bits, DIRS, KINDS, SPOT_AT, SPOT_BOX, ROOM_BOX, END_BOX, N, E, S, W };
})(typeof window !== 'undefined' ? window : globalThis);
