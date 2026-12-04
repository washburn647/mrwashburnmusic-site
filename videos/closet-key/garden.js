/* The garden on the stage: the backdrop, the maze with its hiding spots, and Mookie, who walks
   where he's sent and looks in the spots. player.js runs the rounds.

   const g = ClosetGarden.create({ scene, fx, sfx })
     scene, fx   two <svg viewBox="0 0 1920 1080">: the garden, and on top (over Kyle) what flies
     sfx(name)   plays a sound effect: 'rustle', 'tip', 'pop', 'puff', 'key', 'whoosh', 'hide'
   g.build(maze)        draws a maze; Mookie at the gate
   g.reset()            every spot shut again, no key, Mookie back at the gate
   g.setKey(spot)       the key is in this spot (g.tuckKey shows it going in)
   g.mode               'off', 'find' (taps, drags and keys move Mookie and open spots),
                        'pick' (a tap on a spot picks where the key goes: g.onPick(spot))
   g.closeness()        0 (as far from the key as this maze goes) to 1 (at it), along the paths
   g.onFound()          Mookie found the key (in find mode)
   g.walkTo(cell, then, speedK)  Mookie walks there by the shortest way; g.onCell(cell) as he
                        reaches each (it can send him on); speedK: of his usual speed
   g.speed(k), g.turn() a new speed; round mid-step, back to the cell he came from
   g.pose(name)         'sit', 'look' (listening), 'cover' (eyes), 'happy', 'walk', 'paw'
   g.open(spot)         he looks inside: resolves 'key', or the critter that was there
   g.tick(now)          moves things on, once a frame

   Places are in stage pixels: the maze's cells are 124 across, from x 764, y 44. */
(function (root) {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const M = root.ClosetMaze;
  const A = root.ClosetArt;
  const CELL = 124;
  const X0 = 764;
  const Y0 = 44;
  const FOOT = 16; // Mookie stands this far below the middle of his cell
  const SPOT_AT = { n: [0, -8], s: [0, 56], e: [40, 4], w: [-40, 4] }; // a spot's foot, from its cell's middle
  const SPOT_SIZE = 0.9;
  const HAND = [380, 640]; // where the key goes to (and comes from): Kyle's side
  const WALK = 360; // Mookie's speed, stage pixels a second
  const HEDGE = 30;

  const still = () => !!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const ease = (k) => 1 - (1 - k) ** 3;
  const easeIn = (k) => k * k;
  const back = (k) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;
  const lerp = (a, b, k) => a + (b - a) * k;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  function el(tag, attrs, parent) {
    const x = document.createElementNS(NS, tag);
    for (const k in attrs) x.setAttribute(k, attrs[k]);
    parent?.appendChild(x);
    return x;
  }
  function tween(ms, fn, curve = ease) {
    return new Promise((done) => {
      const t0 = performance.now();
      (function f(now) {
        const k = Math.min(1, Math.max(0, (now - t0) / ms));
        fn(curve(k), k);
        if (k < 1) requestAnimationFrame(f);
        else done();
      })(t0);
    });
  }
  const cx = (c) => X0 + c * CELL + CELL / 2;
  const cy = (r) => Y0 + r * CELL + CELL / 2 + FOOT;

  function create({ scene, fx, sfx = () => {}, rng = Math.random }) {
    const g = { mode: 'off', maze: null, spots: [], key: null, onPick: null, onFound: null, onCell: null, onArrive: null };
    const defs = el('defs', {}, scene);
    defs.innerHTML = `<linearGradient id="ck-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9FD6F5"/><stop offset="1" stop-color="#E4F5FC"/></linearGradient>` +
      `<filter id="ck-dim"><feColorMatrix type="saturate" values=".3"/></filter>`;
    const backdrop = el('g', {}, scene);
    const ground = el('g', {}, scene);
    const hedges = el('g', {}, scene);
    const things = el('g', {}, scene);
    const marks = el('g', {}, scene);
    drawBackdrop(backdrop);

    // ---- Mookie
    const cat = { g: el('g', { class: 'mookie' }), x: cx(0), y: cy(7), from: { c: 0, r: 7 }, to: null, k: 0, route: [], face: 1, pose: '', ph: 0, busy: false };
    el('ellipse', { cx: 0, cy: 0, rx: 30, ry: 8, fill: 'rgba(0,0,0,.2)' }, cat.g);
    cat.flip = el('g', {}, cat.g);
    cat.side = el('g', {}, cat.flip);
    cat.side.innerHTML = A.mookieSide();
    cat.front = el('g', {}, cat.g);
    cat.legs = ['b1', 'f1', 'b2', 'f2'].map((k) => ({ g: cat.side.querySelector(`.m-leg.${k}`), x: { b1: -19.5, f1: 14.5, b2: -13.5, f2: 20.5 }[k], sign: k === 'f1' || k === 'b2' ? 1 : -1, front: k[0] === 'f' }));
    cat.sideTail = cat.side.querySelector('.m-tail');
    cat.sideHead = cat.side.querySelector('.m-head');
    cat.g._y = cat.y;
    things.append(cat.g);

    function pose(name) {
      if (cat.pose === name) return;
      const front = name === 'sit' || name === 'cover' || name === 'happy' || name === 'look';
      if (front) {
        cat.front.innerHTML = A.mookieFront(name === 'look' ? 'sit' : name);
        cat.frontTail = cat.front.querySelector('.m-tail');
        cat.pupils = cat.front.querySelector('.m-pupils');
        cat.eyes = cat.front.querySelector('.m-eyes');
      }
      cat.front.style.display = front ? '' : 'none';
      cat.flip.style.display = front ? 'none' : '';
      cat.pose = name;
    }
    pose('sit');
    g.pose = pose;

    function placeCat() {
      cat.g.setAttribute('transform', `translate(${cat.x.toFixed(1)} ${(cat.y - cat.hop).toFixed(1)})`);
      cat.flip.setAttribute('transform', `scale(${cat.face} 1)`);
      // in front of what stands behind him, behind what stands in front
      cat.g._y = cat.y;
      let prev = cat.g.previousSibling;
      while (prev && prev._y > cat.y) {
        things.insertBefore(cat.g, prev);
        prev = cat.g.previousSibling;
      }
      let next = cat.g.nextSibling;
      while (next && next._y < cat.y) {
        things.insertBefore(next, cat.g);
        next = cat.g.nextSibling;
      }
    }
    cat.hop = 0;

    let blinkAt = 0;
    function animateCat(now, dt) {
      const t = now / 1000;
      if (cat.pose === 'walk') {
        cat.ph += (dt * WALK * cat.speedK) / 30;
        const s = Math.sin(cat.ph);
        for (const l of cat.legs) l.g.setAttribute('transform', `rotate(${(s * 26 * l.sign).toFixed(1)} ${l.x} -20)`);
        cat.side.setAttribute('transform', `translate(0 ${(-Math.abs(Math.cos(cat.ph)) * 2.5).toFixed(1)})`);
        cat.sideHead.setAttribute('transform', '');
      } else if (cat.pose === 'sniff' || cat.pose === 'paw') {
        for (const l of cat.legs) l.g.setAttribute('transform', cat.pose === 'paw' && l.x === 20.5 ? `rotate(${-70 + Math.sin(t * 14) * 12} ${l.x} -20)` : '');
        cat.sideHead.setAttribute('transform', `rotate(${cat.pose === 'sniff' ? 16 + Math.sin(t * 18) * 3 : 8} 24 -36)`);
        cat.side.setAttribute('transform', '');
      }
      cat.sideTail.setAttribute('transform', `rotate(${(Math.sin(t * 3) * 10).toFixed(1)} -24 -30)`);
      if (cat.frontTail) cat.frontTail.setAttribute('transform', `rotate(${(Math.sin(t * 2.2) * 12).toFixed(1)} 14 -6)`);
      if (cat.pupils) {
        const look = cat.pose === 'look' ? Math.sin(t * 2.4) * 3 : 0;
        cat.pupils.setAttribute('transform', `translate(${look.toFixed(1)} 0)`);
      }
      if (cat.eyes) {
        if (now > blinkAt + 4200 + (blinkAt % 1700)) blinkAt = now;
        const b = now - blinkAt < 130 ? 0.12 : 1;
        cat.eyes.setAttribute('transform', `translate(0 -57) scale(1 ${b}) translate(0 57)`);
      }
      cat.hop = cat.pose === 'happy' && !still() ? Math.abs(Math.sin(t * 7)) * 22 : 0;
    }

    // ---- walking
    let dist = null;
    let far = 1;
    function step(dt) {
      if (!cat.to) return;
      cat.k += (dt * WALK * cat.speedK) / CELL;
      if (cat.k >= 1) {
        cat.from = cat.to;
        cat.to = null;
        cat.k = 0;
        cat.x = cx(cat.from.c);
        cat.y = cy(cat.from.r);
        g.onCell?.(cat.from);
        if (cat.to) return; // onCell sent him on
        if (cat.route.length) cat.to = cat.route.shift();
        else arrived();
        return;
      }
      const x = lerp(cx(cat.from.c), cx(cat.to.c), cat.k);
      const y = lerp(cy(cat.from.r), cy(cat.to.r), cat.k);
      if (Math.abs(x - cat.x) > 0.01) cat.face = x > cat.x ? 1 : -1;
      cat.x = x;
      cat.y = y;
    }
    function arrived() {
      if (cat.pose === 'walk') pose('sit');
      const then = cat.then;
      cat.then = null;
      then?.(cat.from);
      g.onArrive?.(cat.from);
    }
    const same = (a, b) => !!a && !!b && a.c === b.c && a.r === b.r;
    /* Sends Mookie to a cell, by the shortest way; then(cell) when he's there. */
    function walkTo(target, then = null, speedK = 1) {
      cat.then = then;
      cat.speedK = speedK;
      if (cat.to) {
        const ahead = M.path(g.maze, cat.to, target);
        const behind = M.path(g.maze, cat.from, target);
        if (behind.length - 1 + cat.k < ahead.length - 1 + (1 - cat.k)) {
          [cat.from, cat.to] = [cat.to, cat.from];
          cat.k = 1 - cat.k;
          cat.route = behind.slice(1);
          if (cat.route.length && same(cat.route[0], cat.to)) cat.route.shift();
        } else cat.route = ahead.slice(1);
        return;
      }
      cat.route = M.path(g.maze, cat.from, target).slice(1);
      if (!cat.route.length) {
        cat.then = null;
        then?.(cat.from);
        return;
      }
      cat.to = cat.route.shift();
      pose('walk');
    }
    g.walkTo = walkTo;
    g.stop = () => {
      cat.route = [];
      cat.then = null;
    };
    g.speed = (k) => { cat.speedK = k; };
    /* Turns him round mid-step, back to the cell he came from. */
    g.turn = () => {
      if (!cat.to) return false;
      [cat.from, cat.to] = [cat.to, cat.from];
      cat.k = 1 - cat.k;
      cat.route = [];
      return true;
    };
    g.cat = () => ({ cell: cat.to && cat.k > 0.5 ? cat.to : cat.from, from: cat.from, to: cat.to, k: cat.k, moving: !!cat.to, busy: cat.busy });

    g.closeness = () => {
      if (!dist || !g.key) return 0;
      const d0 = dist[cat.from.r][cat.from.c];
      const d = cat.to ? lerp(d0, dist[cat.to.r][cat.to.c], cat.k) : d0;
      return Math.max(0, Math.min(1, 1 - d / far));
    };
    g.stepsToKey = () => (dist && g.key ? dist[cat.from.r][cat.from.c] : Infinity);

    // ---- the maze
    function build(maze) {
      g.maze = maze;
      g.key = null;
      dist = null;
      ground.replaceChildren();
      hedges.replaceChildren();
      for (const x of [...things.children]) if (x !== cat.g) x.remove();
      marks.replaceChildren();
      drawGround(maze);
      drawHedges(maze);
      g.spots = maze.spots.map((s) => {
        const [ox, oy] = SPOT_AT[s.side] || [0, 0];
        const art = A.spot(s.kind);
        const sp = { ...s, x: cx(s.c) + ox, y: cy(s.r) - FOOT + oy, how: art.how, hole: art.hole, checked: false };
        sp.g = el('g', { class: 'spot', transform: `translate(${sp.x} ${sp.y}) scale(${SPOT_SIZE})`, 'data-id': s.id, 'data-c': s.c, 'data-r': s.r });
        el('ellipse', { cx: 0, cy: -2, rx: 38, ry: 9, fill: 'rgba(0,0,0,.16)' }, sp.g);
        sp.body = el('g', {}, sp.g);
        sp.body.innerHTML = art.svg;
        sp.g._y = sp.y;
        sp.door = sp.body.querySelector('.door');
        return sp;
      });
      const stand = [...g.spots.map((s) => s.g)];
      if (maze.room) {
        const rg = el('g', { transform: `translate(${X0 + (maze.room.c + 1) * CELL} ${Y0 + (maze.room.r + 1) * CELL + 12})` });
        rg.innerHTML = A.room(maze.room.kind);
        rg._y = Y0 + (maze.room.r + 1) * CELL + 12;
        stand.push(rg);
      }
      const gt = el('g', { transform: `translate(${cx(maze.gate.c)} ${Y0 + maze.rows * CELL + 4})` });
      gt.innerHTML = A.gate(CELL);
      gt._y = Y0 + maze.rows * CELL + 4;
      stand.push(gt);
      stand.sort((a, b) => a._y - b._y);
      for (const x of stand) things.insertBefore(x, cat.g);
      toGate();
      placeCat();
    }
    g.build = build;

    function toGate() {
      cat.route = [];
      cat.to = null;
      cat.k = 0;
      cat.then = null;
      cat.from = { ...g.maze.gate };
      cat.x = cx(cat.from.c);
      cat.y = cy(cat.from.r);
      cat.face = 1;
      pose('sit');
    }
    g.toGate = () => {
      toGate();
      placeCat();
    };

    g.reset = () => {
      g.key = null;
      dist = null;
      marks.replaceChildren();
      for (const s of g.spots) {
        s.checked = false;
        s.g.removeAttribute('filter');
        s.g.classList.remove('pick');
      }
      g.toGate();
    };

    g.setKey = (spot) => {
      g.key = spot;
      dist = M.dist(g.maze, spot.c, spot.r);
      far = Math.max(1, ...dist.flat().filter((d) => d !== Infinity));
      marks.replaceChildren();
      if (g.debug) el('circle', { cx: spot.x, cy: spot.y - 30, r: 48, fill: 'none', stroke: '#E53935', 'stroke-width': 4, 'stroke-dasharray': '8 8' }, marks);
    };

    function drawGround(m) {
      const W = m.cols * CELL;
      const H = m.rows * CELL;
      el('rect', { x: X0 - 34, y: Y0 - 30, width: W + 68, height: H + 64, rx: 34, fill: '#E6D6AC', stroke: '#C4AE7E', 'stroke-width': 5 }, ground);
      const pebbles = el('g', { fill: '#CDBA8C' }, ground);
      for (let i = 0; i < 160; i++) {
        const x = X0 - 28 + rng() * (W + 56);
        const y = Y0 - 24 + rng() * (H + 52);
        if (x > X0 - 6 && x < X0 + W + 6 && y > Y0 - 6 && y < Y0 + H + 6) continue;
        el('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: (1.5 + rng() * 2.5).toFixed(1) }, pebbles);
      }
      for (let r = 0; r < m.rows; r++) {
        for (let c = 0; c < m.cols; c++) {
          el('rect', { x: X0 + c * CELL, y: Y0 + r * CELL, width: CELL, height: CELL, fill: (r + c) % 2 ? '#A3D768' : '#ACDC72' }, ground);
        }
      }
      const room = m.room;
      for (let r = 0; r < m.rows; r++) {
        for (let c = 0; c < m.cols; c++) {
          if (m.spots.some((s) => s.c === c && s.r === r) || (c === m.gate.c && r === m.gate.r) || rng() < 0.4) continue;
          if (room && c >= room.c && c <= room.c + 1 && r >= room.r && r <= room.r + 1) continue;
          const dx = rng() < 0.5 ? -34 : 34;
          const dy = rng() < 0.5 ? -30 : 34;
          const d = el('g', { transform: `translate(${cx(c) + dx} ${cy(r) - FOOT + dy})` }, ground);
          d.innerHTML = A.decor(Math.floor(rng() * A.decorCount));
        }
      }
    }

    function drawHedges(m) {
      const hasH = (x, y) => (y === 0 ? true : y === m.rows ? !(m.gate.r === m.rows - 1 && m.gate.c === x) : !(m.open[y - 1][x] & M.S));
      const hasV = (x, y) => (x === 0 || x === m.cols ? true : !(m.open[y][x - 1] & M.E));
      const runs = [];
      for (let y = 0; y <= m.rows; y++) {
        let s = null;
        for (let x = 0; x <= m.cols; x++) {
          const w = x < m.cols && hasH(x, y);
          if (w && s === null) s = x;
          if (!w && s !== null) {
            runs.push([s, y, x, y]);
            s = null;
          }
        }
      }
      for (let x = 0; x <= m.cols; x++) {
        let s = null;
        for (let y = 0; y <= m.rows; y++) {
          const w = y < m.rows && hasV(x, y);
          if (w && s === null) s = y;
          if (!w && s !== null) {
            runs.push([x, s, x, y]);
            s = null;
          }
        }
      }
      const outer = (r) => (r[1] === r[3] && (r[1] === 0 || r[1] === m.rows)) || (r[0] === r[2] && (r[0] === 0 || r[0] === m.cols));
      const d = (list) => list.map(([a, b, c2, d2]) => `M${X0 + a * CELL} ${Y0 + b * CELL}L${X0 + c2 * CELL} ${Y0 + d2 * CELL}`).join('');
      const inner = d(runs.filter((r) => !outer(r)));
      const edge = d(runs.filter(outer));
      const layer = (path, w, col, dy = 0, op = 1) => el('path', { d: path, fill: 'none', stroke: col, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', transform: dy ? `translate(0 ${dy})` : '', opacity: op }, hedges);
      for (const [path, w] of [[edge, HEDGE + 12], [inner, HEDGE]]) {
        layer(path, w + 8, '#1B4A20', 8, 0.25);
        layer(path, w + 6, '#2B6A2E');
        layer(path, w, '#3E923F');
        layer(path, w * 0.42, '#5CB356', -5);
      }
      // leaves and a few flowers along the tops
      const dots = el('g', {}, hedges);
      for (const [a, b, c2, d2] of runs) {
        const len = (Math.abs(c2 - a) + Math.abs(d2 - b)) * CELL;
        const horiz = b === d2;
        for (let s = 0; s <= len; s += 15) {
          const along = s + (rng() - 0.5) * 6;
          const across = (rng() - 0.5) * (HEDGE - 10);
          const x = X0 + a * CELL + (horiz ? along : across);
          const y = Y0 + b * CELL + (horiz ? across : along) - 3;
          const f = rng();
          const col = f < 0.05 ? (rng() < 0.5 ? '#F8BBD0' : '#FFFFFF') : f < 0.5 ? '#4FA64B' : '#337D35';
          el('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: (f < 0.05 ? 4.5 : 3 + rng() * 3).toFixed(1), fill: col }, dots);
        }
      }
    }

    function drawBackdrop(b) {
      el('rect', { x: 0, y: 0, width: 1920, height: 1080, fill: 'url(#ck-sky)' }, b);
      el('circle', { cx: 96, cy: 92, r: 58, fill: '#FFE07A' }, b);
      el('circle', { cx: 96, cy: 92, r: 76, fill: '#FFE07A', opacity: 0.25 }, b);
      const cloud = (x, y, s) => {
        const k = el('g', { transform: `translate(${x} ${y}) scale(${s})`, fill: '#fff', opacity: 0.92 }, b);
        for (const [a, bb, r] of [[0, 0, 34], [36, -14, 40], [76, 0, 32], [38, 12, 30]]) el('circle', { cx: a, cy: bb, r }, k);
      };
      cloud(250, 170, 1.1);
      cloud(520, 110, 0.8);
      el('path', { d: 'M-40 720Q160 560 380 650T800 640V1080H-40Z', fill: '#B5DE8C' }, b);
      el('path', { d: 'M-40 760Q220 660 460 720T820 700V1080H-40Z', fill: '#9ACF6E' }, b);
      el('rect', { x: 0, y: 790, width: 800, height: 290, fill: '#8CC660' }, b);
      const fence = el('g', {}, b);
      el('rect', { x: 0, y: 700, width: 760, height: 16, fill: '#fff', stroke: '#C9C2B4', 'stroke-width': 3 }, fence);
      el('rect', { x: 0, y: 756, width: 760, height: 16, fill: '#fff', stroke: '#C9C2B4', 'stroke-width': 3 }, fence);
      for (let x = 10; x < 760; x += 44) el('path', { d: `M${x} 810V672l13 -16l13 16V810Z`, fill: '#fff', stroke: '#C9C2B4', 'stroke-width': 3 }, fence);
      const bed = el('g', {}, b);
      for (let i = 0; i < 26; i++) {
        const x = 8 + i * 29 + rng() * 10;
        const y = 820 + rng() * 22;
        const f = el('g', { transform: `translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(1.5)` }, bed);
        f.innerHTML = A.decor(i % 3);
      }
    }

    // ---- taps, drags and keys
    let held = null;
    let down = null;
    let openWhenThere = null;
    function stageXY(ev) {
      const rc = scene.getBoundingClientRect();
      return [((ev.clientX - rc.left) * 1920) / rc.width, ((ev.clientY - rc.top) * 1080) / rc.height];
    }
    function boxOf(s) {
      if (!s.box) {
        const bb = s.body.getBBox();
        s.box = { x1: s.x + bb.x * SPOT_SIZE - 6, y1: s.y + bb.y * SPOT_SIZE - 6, x2: s.x + (bb.x + bb.width) * SPOT_SIZE + 6, y2: s.y + (bb.y + bb.height) * SPOT_SIZE + 10 };
      }
      return s.box;
    }
    function spotAt(x, y) {
      let best = null;
      for (const s of g.spots) {
        const b = boxOf(s);
        if (x >= b.x1 && x <= b.x2 && y >= b.y1 && y <= b.y2 && (!best || s.y > best.y)) best = s;
      }
      return best;
    }
    function cellAt(x, y) {
      if (!g.maze) return null;
      const c = Math.floor((x - X0) / CELL);
      const r = Math.floor((y - Y0) / CELL);
      return c >= 0 && r >= 0 && c < g.maze.cols && r < g.maze.rows ? { c, r } : null;
    }
    const spotIn = (cell) => g.spots.find((s) => s.c === cell.c && s.r === cell.r) || null;

    function goFind(x, y) {
      const s = spotAt(x, y);
      const cell = s ? { c: s.c, r: s.r } : cellAt(x, y);
      if (!cell) return;
      openWhenThere = s;
      walkTo(cell, (at) => {
        const sp = openWhenThere && same(openWhenThere, at) ? openWhenThere : null;
        openWhenThere = null;
        if (sp) look(sp);
      });
    }
    scene.addEventListener('pointerdown', (ev) => {
      const [x, y] = stageXY(ev);
      if (g.mode === 'pick') {
        const s = spotAt(x, y) || (cellAt(x, y) && spotIn(cellAt(x, y)));
        if (s) g.onPick?.(s);
        return;
      }
      if (g.mode !== 'find' || cat.busy) return;
      down = { id: ev.pointerId, x, y };
      try { scene.setPointerCapture(ev.pointerId); } catch { /* fine */ }
      goFind(x, y);
    });
    scene.addEventListener('pointermove', (ev) => {
      if (!down || ev.pointerId !== down.id || g.mode !== 'find' || cat.busy) return;
      const [x, y] = stageXY(ev);
      if (Math.hypot(x - down.x, y - down.y) < 30) return;
      const cell = cellAt(x, y);
      if (!cell) return;
      const goal = cat.route.length ? cat.route[cat.route.length - 1] : cat.to;
      if (!same(goal, cell)) goFind(x, y);
    });
    const up = (ev) => { if (down && ev.pointerId === down.id) down = null; };
    scene.addEventListener('pointerup', up);
    scene.addEventListener('pointercancel', up);

    const KEYS = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };
    function keyStep() {
      if (held == null || g.mode !== 'find' || cat.busy || cat.to) return;
      const d = M.DIRS[held];
      if (!(g.maze.open[cat.from.r][cat.from.c] & d.bit)) {
        cat.face = d.dc ? d.dc : cat.face;
        return;
      }
      const next = { c: cat.from.c + d.dc, r: cat.from.r + d.dr };
      walkTo(next, (at) => {
        const s = spotIn(at);
        if (s && !s.checked) look(s);
        else keyStep();
      });
    }
    addEventListener('keydown', (ev) => {
      if (g.mode === 'pick' && (ev.code === 'Enter' || ev.code === 'Space')) {
        const s = g.spots.find((x) => x.g.classList.contains('focus'));
        if (s) { ev.preventDefault(); g.onPick?.(s); }
        return;
      }
      if (g.mode === 'pick' && ev.code in KEYS) {
        ev.preventDefault();
        const i = g.spots.findIndex((x) => x.g.classList.contains('focus'));
        const n = (i + (KEYS[ev.code] === 1 || KEYS[ev.code] === 2 ? 1 : g.spots.length - 1)) % g.spots.length;
        g.spots.forEach((x, k) => x.g.classList.toggle('focus', k === (i < 0 ? 0 : n)));
        return;
      }
      if (g.mode !== 'find') return;
      if (ev.code in KEYS) {
        ev.preventDefault();
        held = KEYS[ev.code];
        keyStep();
      } else if ((ev.code === 'Space' || ev.code === 'Enter') && !cat.to && !cat.busy) {
        ev.preventDefault();
        const s = spotIn(cat.from);
        if (s) look(s);
      }
    });
    addEventListener('keyup', (ev) => { if (KEYS[ev.code] === held) held = null; });
    g.onCell = null;

    async function look(s) {
      if (g.mode !== 'find') return;
      const r = await open(s);
      if (r === 'key') g.onFound?.(s);
      else keyStep();
    }

    // ---- looking in a spot
    let lastCritter = null;
    function pickCritter() {
      if (rng() < 0.14) return 'puff';
      const list = A.critters.filter((k) => k !== lastCritter);
      lastCritter = list[Math.floor(rng() * list.length)];
      return lastCritter;
    }
    const holeOf = (s) => [s.x + s.hole[0] * SPOT_SIZE, s.y + s.hole[1] * SPOT_SIZE];
    function shake(s, ms = 420, amt = 7) {
      return tween(ms, (k) => {
        const a = Math.sin(k * Math.PI * 5) * amt * (1 - k);
        s.body.setAttribute('transform', `rotate(${a.toFixed(2)})`);
      }, (k) => k);
    }
    function leaves(s, n = 8) {
      if (still()) return;
      const [hx, hy] = holeOf(s);
      for (let i = 0; i < n; i++) {
        const lf = el('ellipse', { rx: 6, ry: 3, fill: i % 2 ? '#5DB84F' : '#3E923F' }, fx);
        const vx = (rng() - 0.5) * 260;
        const vy = -160 - rng() * 160;
        const spin = (rng() - 0.5) * 720;
        tween(800, (k, raw) => {
          const t = raw * 0.8;
          lf.setAttribute('transform', `translate(${(hx + vx * t).toFixed(1)} ${(hy - 20 + vy * t + 520 * t * t).toFixed(1)}) rotate(${(spin * t).toFixed(0)})`);
          lf.setAttribute('opacity', (1 - raw).toFixed(2));
        }, (k) => k).then(() => lf.remove());
      }
    }
    /* Opens a spot (shakes, tips, lifts or swings its door); close() puts it back. */
    async function openUp(s, quick = false) {
      const side = s.x >= cat.x ? 1 : -1;
      if (s.how === 'rustle') {
        sfx('rustle');
        leaves(s);
        await shake(s, quick ? 300 : 420);
        return async () => {};
      }
      if (s.how === 'tip') {
        sfx('tip');
        await tween(220, (k) => s.body.setAttribute('transform', `rotate(${(38 * side * k).toFixed(1)} ${side * 30} 0)`), back);
        return () => tween(260, (k) => s.body.setAttribute('transform', `rotate(${(38 * side * (1 - k)).toFixed(1)} ${side * 30} 0)`));
      }
      if (s.how === 'lift') {
        sfx('tip');
        await tween(240, (k) => s.body.setAttribute('transform', `translate(${(18 * side * k).toFixed(1)} ${(-46 * k).toFixed(1)}) rotate(${(10 * side * k).toFixed(1)})`), back);
        return () => tween(260, (k) => s.body.setAttribute('transform', `translate(${(18 * side * (1 - k)).toFixed(1)} ${(-46 * (1 - k)).toFixed(1)}) rotate(${(10 * side * (1 - k)).toFixed(1)})`), easeIn);
      }
      if (s.how === 'door' && s.door) {
        sfx('tip');
        await tween(200, (k) => s.door.setAttribute('transform', `rotate(${(80 * k).toFixed(1)} 28 -50)`), back);
        return () => tween(220, (k) => s.door.setAttribute('transform', `rotate(${(80 * (1 - k)).toFixed(1)} 28 -50)`));
      }
      sfx('rustle');
      await shake(s, 300, 3);
      return async () => {};
    }

    function sparkle(x, y, n = 10, col = '#FFE082') {
      if (still()) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const st = el('path', { d: 'M0 -9L2.5 -2.5L9 0L2.5 2.5L0 9L-2.5 2.5L-9 0L-2.5 -2.5Z', fill: col, stroke: '#B8860B', 'stroke-width': 1 }, fx);
        tween(700, (k) => {
          st.setAttribute('transform', `translate(${(x + Math.cos(a) * 90 * k).toFixed(1)} ${(y + Math.sin(a) * 90 * k).toFixed(1)}) scale(${(1.2 - k).toFixed(2)})`);
          st.setAttribute('opacity', (1 - k * k).toFixed(2));
        }).then(() => st.remove());
      }
    }

    async function reveal(kind, s) {
      const [hx, hy] = holeOf(s);
      if (kind === 'puff') {
        sfx('puff');
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2;
          const pc = el('circle', { r: 10, fill: '#F5F1E8', stroke: '#D8D0C0', 'stroke-width': 2 }, fx);
          tween(600, (k) => {
            pc.setAttribute('transform', `translate(${(hx + Math.cos(a) * 46 * k).toFixed(1)} ${(hy - 20 + Math.sin(a) * 30 * k - 30 * k).toFixed(1)}) scale(${(0.6 + k).toFixed(2)})`);
            pc.setAttribute('opacity', (1 - k).toFixed(2));
          }).then(() => pc.remove());
        }
        await wait(500);
        return;
      }
      const it = el('g', {}, fx);
      const inner = el('g', {}, it);
      inner.innerHTML = kind === 'key' ? A.key() : A.critter(kind);
      sfx(kind === 'key' ? 'key' : 'pop');
      const top = hy - (kind === 'key' ? 86 : 62);
      await tween(380, (k) => it.setAttribute('transform', `translate(${hx} ${lerp(hy, top, k).toFixed(1)}) scale(${(0.25 + 0.75 * k).toFixed(3)})`), back);
      if (kind === 'key') {
        sparkle(hx, top);
        g.keyEl = it;
        g.keyAt = [hx, top];
        const t0 = performance.now();
        (function spin(now) {
          if (g.keyEl !== it || g.keyFlying) return;
          inner.setAttribute('transform', `rotate(${(Math.sin((now - t0) / 180) * 10).toFixed(1)}) scale(1.25)`);
          requestAnimationFrame(spin);
        })(t0);
        return;
      }
      await wait(still() ? 300 : 650);
      await goAway(it, inner, kind, hx, top, s.x >= cat.x ? 1 : -1);
      it.remove();
    }

    function goAway(it, inner, kind, x, y, side) {
      const go = A.critterGo(kind);
      const wings = [...inner.querySelectorAll('.wing')];
      const flap = (t) => wings.forEach((w) => w.setAttribute('transform', `scale(${(0.35 + 0.65 * Math.abs(Math.cos(t * 26))).toFixed(2)} 1)`));
      if (go === 'hop') {
        sfx('hop');
        return tween(900, (k) => {
          const n = k * 3;
          const h = Math.sin((n % 1) * Math.PI) * 50;
          it.setAttribute('transform', `translate(${(x + side * 150 * k).toFixed(1)} ${(y - h + 30 * k).toFixed(1)})`);
          it.setAttribute('opacity', k > 0.75 ? ((1 - k) * 4).toFixed(2) : '1');
        }, (k) => k);
      }
      if (go === 'fly') {
        return tween(1100, (k, raw) => {
          flap(raw);
          it.setAttribute('transform', `translate(${(x + side * 160 * k + Math.sin(raw * 12) * 14).toFixed(1)} ${(y - 260 * k).toFixed(1)})`);
          it.setAttribute('opacity', k > 0.7 ? ((1 - k) / 0.3).toFixed(2) : '1');
        }, (k) => k);
      }
      if (go === 'dive') {
        return tween(600, (k) => {
          it.setAttribute('transform', `translate(${x} ${(y + 70 * k).toFixed(1)}) scale(${(1 - 0.8 * k).toFixed(2)})`);
          it.setAttribute('opacity', (1 - k).toFixed(2));
        }, easeIn);
      }
      if (go === 'run') {
        return tween(650, (k) => {
          it.setAttribute('transform', `translate(${(x + side * 260 * k).toFixed(1)} ${(y + 40 * k).toFixed(1)}) scale(${-side} 1)`);
          it.setAttribute('opacity', k > 0.7 ? ((1 - k) / 0.3).toFixed(2) : '1');
        }, easeIn);
      }
      return tween(1300, (k) => {
        it.setAttribute('transform', `translate(${(x + side * 90 * k).toFixed(1)} ${(y + 40 * k).toFixed(1)}) scale(${-side} 1)`);
        it.setAttribute('opacity', k > 0.6 ? ((1 - k) / 0.4).toFixed(2) : '1');
      }, (k) => k);
    }

    /* Mookie looks in a spot: resolves 'key', or the critter that was in it ('puff' for nothing). */
    async function open(s) {
      if (cat.busy) return null;
      cat.busy = true;
      cat.face = s.x >= cat.x ? 1 : -1;
      pose('paw');
      placeCat();
      await wait(still() ? 60 : 260);
      const kind = s === g.key ? 'key' : s.checked ? 'puff' : pickCritter();
      const close = await openUp(s);
      await reveal(kind, s);
      if (kind !== 'key') {
        await close();
        s.body.setAttribute('transform', '');
        if (s.door) s.door.setAttribute('transform', '');
        s.checked = true;
        s.g.setAttribute('filter', 'url(#ck-dim)');
        pose('sit');
      }
      cat.busy = false;
      return kind;
    }
    g.open = open;

    /* The key found: it flies to Kyle, sparkling, and Mookie jumps for joy. */
    g.celebrate = async () => {
      pose('happy');
      const it = g.keyEl;
      if (!it) return;
      const [x0, y0] = g.keyAt;
      confetti(x0, y0);
      await wait(still() ? 200 : 900);
      g.keyFlying = true;
      sfx('whoosh');
      await tween(900, (k) => {
        const x = lerp(x0, HAND[0], k);
        const y = lerp(y0, HAND[1], k) - Math.sin(k * Math.PI) * 220;
        it.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(1 - 0.35 * k).toFixed(2)}) rotate(${(720 * k).toFixed(0)})`);
      }, (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2));
      sparkle(HAND[0], HAND[1], 12);
      await tween(300, (k) => it.setAttribute('opacity', (1 - k).toFixed(2)));
      it.remove();
      g.keyEl = null;
      g.keyFlying = false;
    };

    function confetti(x, y) {
      if (still()) return;
      const cols = ['#E53935', '#FFC107', '#43A047', '#1E88E5', '#AB47BC', '#FF7043'];
      for (let i = 0; i < 34; i++) {
        const bit = el('rect', { x: -5, y: -3, width: 10, height: 6, rx: 1.5, fill: cols[i % cols.length] }, fx);
        const vx = (rng() - 0.5) * 520;
        const vy = -320 - rng() * 320;
        const spin = (rng() - 0.5) * 1080;
        tween(1500, (k, raw) => {
          const t = raw * 1.5;
          bit.setAttribute('transform', `translate(${(x + vx * t).toFixed(1)} ${(y + vy * t + 520 * t * t).toFixed(1)}) rotate(${(spin * t).toFixed(0)})`);
          bit.setAttribute('opacity', raw > 0.7 ? ((1 - raw) / 0.3).toFixed(2) : '1');
        }, (k) => k).then(() => bit.remove());
      }
    }

    /* The key goes into a spot (hide mode): from Kyle's side, over the hedges, in. */
    g.tuckKey = async (s) => {
      const it = el('g', {}, fx);
      it.innerHTML = A.key();
      const [hx, hy] = holeOf(s);
      sfx('whoosh');
      await tween(still() ? 300 : 800, (k) => {
        const x = lerp(HAND[0], hx, k);
        const y = lerp(HAND[1], hy - 20, k) - Math.sin(k * Math.PI) * 260;
        it.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(540 * k).toFixed(0)}) scale(${(1 - 0.5 * k).toFixed(2)})`);
      }, (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2));
      it.remove();
      sfx('hide');
      leaves(s, 5);
      await shake(s, 380, 6);
      g.setKey(s);
    };

    /* The key hides itself (find mode): every spot rustles in turn, so it could be anywhere. */
    g.shuffle = async () => {
      sfx('whoosh');
      const order = g.spots.slice().sort((a, b) => a.x + a.y * 0.3 - (b.x + b.y * 0.3));
      await Promise.all(order.map((s, i) => wait(i * (still() ? 0 : 45)).then(() => shake(s, 360, 5))));
    };

    g.pickable = (on) => {
      for (const s of g.spots) s.g.classList.toggle('pick', on);
      if (!on) for (const s of g.spots) s.g.classList.remove('focus');
    };

    // ---- each frame
    let last = performance.now();
    g.tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      step(dt);
      animateCat(now, dt);
      placeCat();
      const p = (now / 1000) % 1.6;
      if (g.mode === 'pick') {
        const k = 1 + 0.06 * Math.max(0, Math.sin((p / 1.6) * Math.PI * 2));
        for (const s of g.spots) {
          if (s.g.classList.contains('pick')) s.g.setAttribute('transform', `translate(${s.x} ${s.y}) scale(${(SPOT_SIZE * (s.g.classList.contains('focus') ? 1.12 : k)).toFixed(3)})`);
        }
      }
    };
    g.unpick = () => { for (const s of g.spots) s.g.setAttribute('transform', `translate(${s.x} ${s.y}) scale(${SPOT_SIZE})`); };

    g.CELL = CELL;
    g.X0 = X0;
    g.Y0 = Y0;
    g.HAND = HAND;
    return g;
  }

  root.ClosetGarden = { create, CELL, X0, Y0 };
})(typeof window !== 'undefined' ? window : globalThis);
