/* Chop Chop Chippity Chop: everything in the kitchen that moves. The player (player.js) says what
   happens and when; this does it. Sizes are the stage's em (100 across, 56.25 down).

     const k = ChopKitchen.create(stage);
     k.sfx = (name, n, wait) => {}        plays a sound (sound.js), now or after wait seconds
     k.pot      show, hop, mood, land, fill, empty, toKyle, home, stir, count
     k.food     set, clear, cut, lift, toss
     k.knife    show, hide, chop, tap     (each lands HIT seconds after it's called)
     k.pantry   open, close, take
     k.words    say(beat), name(text), hush
     k.board, k.menu, k.taster, k.tummy, k.thump, k.dizzy, k.confetti   for the intro and the endings */
(function (root) {
  'use strict';
  const HIT = 0.11;                          // seconds from the knife starting down to it landing
  const FOOD = { x: 43.5, y: 17.6, s: 22 };  // the food's box on the stage
  const EDGES = [-2, 16, 32, 44, 56, 68, 84, 102]; // the cuts, in foods.js's units: the top end, five pieces, the bottom end
  const CUTS = [1, 2, 3, 4, 5, 5, 0, 0];     // which gap each of the first eight beats opens
  const POT = { x: 70, y: 23 };              // the pot's box on the stage, on the hot plate
  const NEAR = { x: -59.3, y: 9.6 };         // and how far to in front of Kyle
  const KYLE = 9.17;                         // the top of Kyle's box
  const BROTH = [242, 198, 94];
  const LINES = [
    [[0, 'Chop,'], [1, 'chop,'], [2, 'chippity'], [3, 'chop!']],
    [[4, 'Cut off the'], [5, 'bottom,']],
    [[6, 'and cut off the'], [7, 'top,']],
    [[8, 'what there is'], [9, 'left,']],
    [[10, 'we’ll put in the'], [11, 'pot!']],
    [[12, 'Chop,'], [13, 'chop,'], [14, 'chippity'], [15, 'chop!']],
  ];

  function create(stage) {
    const F = root.ChopFoods, A = root.ChopArt;
    const $ = (id) => document.getElementById(id);
    const rand = (a, b) => a + Math.random() * (b - a);
    const em = () => parseFloat(stage.style.fontSize) || 10;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const later = (s, fn) => setTimeout(fn, s * 1000);
    const k = { HIT, sfx() {} };

    const scene = $('scene'), board = $('board'), knife = $('knife'), pot = $('pot'), pantry = $('pantry'), words = $('words'), fx = $('fx'), taster = $('taster'), food = $('food'), menu = $('menu'), line = $('line');
    scene.innerHTML = A.scene();
    $('counter').innerHTML = A.counter();
    board.insertAdjacentHTML('afterbegin', A.board());
    knife.innerHTML = A.knife();
    taster.innerHTML = A.taster();
    const part = (s) => pot.querySelector(s);
    part('.back').innerHTML = A.pot.back();
    part('.front').innerHTML = A.pot.front();
    part('.face').innerHTML = A.pot.face();
    part('.low').innerHTML = A.spoon();
    const face = part('.face'), hop = part('.hop'), bits = part('.bits'), stick = part('.stick');

    const uri = {}, img = {};
    for (const id of Object.keys(F.LIST)) { uri[id] = F.uri(id); img[id] = new Image(); img[id].src = uri[id]; }

    // ---- moving things: el goes on from wherever it is now, through each transform, and stays at the last
    function move(el, steps, ms, o = {}) {
      const list = [].concat(steps), from = o.from ?? getComputedStyle(el).transform;
      for (const a of el.getAnimations()) if (a.id === 'move') a.cancel();
      const last = list[list.length - 1];
      el.style.transform = last.transform ?? last;
      const a = el.animate([{ transform: from, ...(o.first || {}) }, ...list.map((s) => (typeof s === 'string' ? { transform: s } : s))], { duration: ms, easing: o.ease || 'ease-out', delay: o.delay || 0, fill: 'backwards' });
      a.id = 'move';
      return a;
    }
    // a curve from a to b, up over the higher of them by lift: transforms for move()
    function arc(a, b, lift, turn, scale, steps = 9) {
      const top = Math.min(a.y, b.y) - lift, out = [];
      for (let i = 1; i <= steps; i++) {
        const u = i / steps, x = a.x + (b.x - a.x) * u, y = (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * (2 * top - (a.y + b.y) / 2) + u * u * b.y;
        out.push(`translate(${x.toFixed(2)}em, ${y.toFixed(2)}em) rotate(${(turn * u).toFixed(1)}deg) scale(${(1 + (scale - 1) * u).toFixed(3)})`);
      }
      return out;
    }
    function flying(cls, x, y, frames, ms, html = '', delay = 0) {
      const d = document.createElement('div');
      d.className = cls; d.style.left = `${x}em`; d.style.top = `${y}em`; d.innerHTML = html;
      fx.append(d);
      const a = d.animate(frames, { duration: ms, delay, easing: 'linear', fill: 'both' });
      a.onfinish = () => d.remove();
      return d;
    }
    // a little ring of dashes where something lands
    function sparks(x, y, n = 6, r = 4.4) {
      if (calm) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 360 + rand(-12, 12);
        flying('spark', x, y, [{ transform: `rotate(${a}deg) translateX(${r * 0.7}em) scaleX(.6)`, opacity: 1 }, { transform: `rotate(${a}deg) translateX(${r}em) scaleX(1.2)`, opacity: 1, offset: 0.45 }, { transform: `rotate(${a}deg) translateX(${r * 1.15}em) scaleX(.1)`, opacity: 0 }], 220);
      }
    }

    // ---- the words: each beat's lights up as he says it
    let shown = null;
    k.words = {
      say(beat) {
        const at = LINES.findIndex((l) => l.some(([b]) => b === beat));
        if (at < 0) return;
        if (shown !== at) {
          shown = at;
          words.replaceChildren(...LINES[at].map(([b, t]) => { const s = document.createElement('span'); s.dataset.b = b; s.textContent = t; return s; }));
          words.classList.remove('gone', 'pop'); void words.offsetWidth; words.classList.add('pop');
        }
        for (const s of words.children) { s.className = +s.dataset.b < beat ? 'said' : +s.dataset.b === beat ? (beat === 5 ? 'now down' : 'now') : ''; }
      },
      name(text) {
        shown = 'name';
        const s = document.createElement('span'); s.className = 'said'; s.textContent = text[0].toUpperCase() + text.slice(1);
        words.replaceChildren(s);
        words.classList.remove('gone', 'pop'); void words.offsetWidth; words.classList.add('pop');
      },
      hush() { shown = null; words.classList.add('gone'); },
    };

    // ---- the food on the board. It's whole until the first chop; then it's seven slabs, each a
    // picture of its own with the cut's edge drawn on, so they can part, fall and fly.
    const yOf = (u) => ((u + 2) / 104) * FOOD.s;
    let slabs = [], gaps = [], whole = null;
    function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; }
    function painted(id) {
      const px = Math.round(FOOD.s * em() * Math.min(2, root.devicePixelRatio || 1)), c = canvas(px, px);
      try { c.getContext('2d').drawImage(img[id], 0, 0, px, px); } catch { /* not ready: an empty board */ }
      return c;
    }
    function shade(of, color) { // the same shape in one colour
      const c = canvas(of.width, of.height), x = c.getContext('2d');
      x.drawImage(of, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
      return c;
    }
    function slice() {
      const px = whole.width, dark = shade(whole, A.O), pale = shade(whole, '#fff6df'), edge = Math.max(1, Math.round(px * 0.017)), lip = Math.round(px * 0.042);
      slabs = []; gaps = [0, 0, 0, 0, 0, 0];
      for (let i = 0; i < 7; i++) {
        const y0 = yOf(EDGES[i]), y1 = yOf(EDGES[i + 1]), p0 = Math.round((y0 / FOOD.s) * px), h = Math.round((y1 / FOOD.s) * px) - p0;
        const c = canvas(px, h), x = c.getContext('2d');
        x.drawImage(whole, 0, p0, px, h, 0, 0, px, h);
        if (i > 0) { x.globalAlpha = 0.6; x.drawImage(pale, 0, p0, px, lip, 0, 0, px, lip); x.globalAlpha = 1; x.drawImage(dark, 0, p0, px, edge, 0, 0, px, edge); }
        if (i < 6) x.drawImage(dark, 0, p0 + h - edge, px, edge, 0, h - edge, px, edge);
        const el = document.createElement('div');
        el.className = 'slab'; el.style.top = `${y0}em`; el.style.height = `${y1 - y0}em`; el.append(c);
        slabs.push({ el, c, y: y0, h: y1 - y0, p: { x: 0, y: 0 }, on: true });
      }
      food.replaceChildren(...slabs.map((s) => s.el));
      whole = null;
    }
    const lineY = (g) => FOOD.y + yOf(EDGES[g + 1]) - gaps.reduce((a, b) => a + b, 0) / 2 + gaps.slice(0, g + 1).reduce((a, b) => a + b, 0);
    function spread(ms = 150) {
      let y = -gaps.reduce((a, b) => a + b, 0) / 2;
      slabs.forEach((s, i) => { if (s.on) { s.p = { x: 0, y }; move(s.el, `translate(0em, ${y.toFixed(2)}em)`, ms, { ease: 'cubic-bezier(.2, 1.8, .4, 1)' }); } y += gaps[i] || 0; });
    }
    function off(i) { // the bottom or the top comes right off, and tumbles away in front
      const s = slabs[i]; if (!s?.on) return;
      s.on = false; s.el.style.zIndex = 3;
      const { x, y } = s.p, T = (dx, dy, r) => `translate(${x + dx}em, ${y + dy}em) rotate(${r}deg)`;
      const path = i ? [T(0.5, 0.6, 8), T(-1.4, 5, -30), T(-3, 11, -80), T(-4.6, 7.6, -130), T(-6.4, 13, -190), T(-8, 34, -260)] : [T(0.5, -3.4, 20), T(1.6, -6.4, 70), T(3, -6.8, 120), T(4.6, -1, 190), T(6, 16, 280), T(7, 46, 380)];
      move(s.el, path, i ? 780 : 860, { ease: 'linear' }).onfinish = () => s.el.remove();
      if (i) k.sfx('thud', 0, 0.36);
    }
    k.food = {
      get id() { return food.dataset.id || null; },
      set(id, land = true) {
        k.food.clear();
        food.dataset.id = id;
        whole = painted(id);
        whole.className = 'whole';
        food.replaceChildren(whole);
        if (land && !calm) whole.animate([{ transform: 'scale(1.12, .84) translateY(5%)' }, { transform: 'scale(.96, 1.06)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
      },
      clear() { slabs = []; gaps = []; whole = null; delete food.dataset.id; food.replaceChildren(); line.classList.remove('on'); },
      // beats 0 to 7: four chops, then the bottom (a whack, and off), then the top
      cut(beat) {
        if (!food.dataset.id) return;
        if (!slabs.length) slice();
        line.classList.remove('on');
        const g = CUTS[beat];
        sparks(FOOD.x + 11, lineY(g), 8, 10.5);
        if (beat === 5) { gaps[5] = 0; off(6); } else if (beat === 7) { gaps[0] = 0; off(0); } else gaps[g] = beat < 4 ? 0.85 : 0.55;
        spread();
      },
      yFor: (beat) => (food.dataset.id && beat < 8 ? (slabs.length ? lineY(CUTS[beat]) : FOOD.y + yOf(EDGES[CUTS[beat] + 1])) : FOOD.y + 11 + [0, 3, -2, 1][beat % 4]),
      // the intro points at where the bottom, then the top, comes off
      point(where) { const g = where === 'top' ? 0 : 5; line.style.top = `${(lineY(g) - 7).toFixed(2)}em`; line.classList.add('on'); },
      // what there is left: up it comes, a hop and then right up in the air
      lift(n) {
        slabs.forEach((s, i) => {
          if (!s.on) return;
          const c = i - 3;
          s.p = n === 1 ? { x: 0, y: -1.6 + c * 0.5, r: 0 } : { x: c * (c % 2 ? 1.5 : -1.1), y: -7.6 + c * 1.5, r: [9, -8, 5, -9, 8][i - 1] };
          move(s.el, `translate(${s.p.x}em, ${s.p.y}em) rotate(${s.p.r}deg)`, n === 1 ? 200 : 300, { ease: 'cubic-bezier(.3, 1.6, .5, 1)', delay: (5 - i) * 18 });
          s.el.classList.add('float');
        });
      },
      // into the pot: the middle piece lands after secs
      toss(secs) {
        const id = food.dataset.id;
        slabs.slice(1, 6).forEach((s, j) => {
          if (!s.on) return;
          s.on = false;
          s.el.classList.remove('float');
          s.el.style.zIndex = 5;
          const go = j * 0.02, land = secs + (j - 2) * 0.05;
          const x0 = FOOD.x + 11, y0 = FOOD.y + s.y + s.h / 2, to = { x: POT.x + 14 + (j - 2) * 2.6 - x0, y: POT.y + 5.6 - y0 };
          move(s.el, arc({ x: s.p.x, y: s.p.y }, to, 5, (j % 2 ? 1 : -1) * rand(150, 260), 0.45), (land - go) * 1000, { ease: 'cubic-bezier(.35, .1, .75, .8)', delay: go * 1000 }).onfinish = () => {
            s.el.remove();
            splash(3);
            if (j % 2 === 0) k.pot.piece(s.c, j);
          };
        });
        delete food.dataset.id;
        return id;
      },
    };

    // ---- the knife: it lands HIT seconds after chop() is called, and goes back up over the next cut
    const EDGE = 6.48; // its edge, down from its top
    const up = (y, l = 3.6) => `translate(0em, ${(y - EDGE - l).toFixed(2)}em) rotate(-13deg)`;
    const down = (y) => `translate(0em, ${(y - EDGE).toFixed(2)}em) rotate(0deg)`;
    const AWAY = 'translate(34em, 2em) rotate(-55deg)';
    k.knife = {
      show(y) { knife.classList.remove('out'); move(knife, up(y), 380, { from: 'translate(34em, 2em) rotate(-55deg)', ease: 'cubic-bezier(.2, 1.3, .4, 1)' }); },
      hide() { if (!knife.classList.contains('out')) move(knife, AWAY, 260, { ease: 'ease-in' }).onfinish = () => knife.classList.add('out'); },
      over(y) { move(knife, up(y, 2.4), 260, { ease: 'ease-in-out' }); },
      chop(y, next = y, ms = 340) {
        const h = (HIT * 1000) / ms;
        move(knife, [{ transform: down(y), offset: h, easing: 'linear' }, { transform: down(y + 0.12), offset: Math.min(0.9, h + 0.12), easing: 'ease-out' }, up(next)], ms, { first: { easing: 'cubic-bezier(.6, 0, 1, .8)' } });
      },
      // chippity: three quick ones in a beat of len seconds
      tap(y, next, len) {
        const ms = (HIT + len * 0.92) * 1000, o = (s) => (s * 1000) / ms, third = len / 3;
        move(knife, [
          { transform: down(y), offset: o(HIT), easing: 'ease-out' }, { transform: up(y, 0.9), offset: o(HIT + third * 0.5), easing: 'ease-in' },
          { transform: down(y), offset: o(HIT + third), easing: 'ease-out' }, { transform: up(y, 0.9), offset: o(HIT + third * 1.5), easing: 'ease-in' },
          { transform: down(y), offset: o(HIT + third * 2), easing: 'ease-out' }, up(next),
        ], ms, { first: { easing: 'cubic-bezier(.6, 0, 1, .8)' } });
      },
    };

    // ---- the pot
    let count = 0, color = BROTH.slice(), odd = false, near = false, moodT = 0;
    const hex = (c) => `rgb(${c.map((v) => Math.round(v)).join(',')})`;
    const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    function paint() { stage.style.setProperty('--soup', hex(color)); stage.style.setProperty('--soup2', hex(mix(color, [255, 250, 225], 0.38))); }
    // however many colours go in, it never turns a plain grey or a muddy brown
    function bright(c, spread, light) {
      const hi = Math.max(...c), lo = Math.min(...c), m = (hi + lo) / 2, by = Math.min(8, Math.max(1, spread / Math.max(1, hi - lo))), up = Math.max(m, light);
      return c.map((v) => Math.max(36, Math.min(250, up + (v - m) * by)));
    }
    const level = (n) => stage.style.setProperty('--lv', n ? (0.183 + (n - 1) * 0.161).toFixed(3) : 0.07); // the marks on the glass
    const mouth = () => ({ x: POT.x + 14 + (near ? NEAR.x : 0), y: POT.y + 4.4 + (near ? NEAR.y : 0) });
    function splash(n) {
      if (calm) return;
      const m = mouth();
      for (let i = 0; i < n; i++) {
        const dx = rand(-9, 9), h = rand(3, 8), s = rand(0.6, 1.25);
        flying('drop', m.x + rand(-6, 6), m.y, [0, 0.2, 0.4, 0.6, 0.8, 1].map((u) => ({ transform: `translate(${(dx * u).toFixed(2)}em, ${(-4 * h * u * (1 - u) + 5 * u * u).toFixed(2)}em) scale(${s})`, opacity: u > 0.9 ? 0 : 1 })), rand(420, 620));
      }
    }
    k.pot = {
      get count() { return count; },
      get odd() { return odd; },
      show() { if (!pot.classList.contains('out')) return; pot.classList.remove('out'); pot.style.transform = ''; hop.animate([{ transform: 'translateY(-12em) scale(.7, 1.2)', opacity: 0 }, { transform: 'translateY(0) scale(1.14, .82)', opacity: 1, offset: 0.55 }, { transform: 'scale(.95, 1.07)', offset: 0.78 }, { transform: 'none' }], { duration: 460, easing: 'ease-out' }); },
      hop(big = 1) { if (!calm) hop.animate([{ transform: 'none' }, { transform: `scale(${1 + 0.05 * big}, ${1 - 0.07 * big})`, offset: 0.25 }, { transform: `translateY(${-0.9 * big}em) scale(${1 - 0.03 * big}, ${1 + 0.05 * big})`, offset: 0.6 }, { transform: 'none' }], { duration: 260, easing: 'ease-out' }); },
      // a face for a while (then back to its own: pleased, or not so sure)
      mood(m, secs) { clearTimeout(moodT); face.dataset.mood = m; if (secs) moodT = later(secs, () => k.pot.mood(odd ? 'yuck' : 'smile')); },
      look(where) { face.classList.toggle('left', where === 'left'); face.classList.toggle('up', where === 'up'); },
      // a food is in: the soup comes up a mark and takes some of its colour
      land(id) {
        const f = F.LIST[id];
        count++;
        odd = odd || f.silly;
        color = mix(color, rgb(f.tint), f.silly ? 0.62 : odd ? 0.15 : 0.42);
        color = odd ? bright(color, 120, 0) : bright(color, 135, 168);
        pot.classList.toggle('odd', odd);
        level(count); paint(); splash(8);
        k.pot.hop(2);
        k.pot.mood(f.silly ? 'yuck' : 'yum', 1.5);
      },
      // a piece of it, floating
      piece(c, j) {
        let x0 = 0, x1 = c.width;
        try { // trim the empty sides
          const d = c.getContext('2d').getImageData(0, Math.floor(c.height / 2), c.width, 1).data;
          while (x0 < x1 - 1 && d[x0 * 4 + 3] < 20) x0++;
          while (x1 > x0 + 1 && d[(x1 - 1) * 4 + 3] < 20) x1--;
        } catch { /* use it all */ }
        const scale = Math.min(0.5, 7.4 / (((x1 - x0) / c.width) * FOOD.s)), w = ((x1 - x0) / c.width) * FOOD.s * scale, h = (c.height / c.width) * FOOD.s * scale;
        const s = canvas(x1 - x0, c.height), b = document.createElement('div');
        s.getContext('2d').drawImage(c, x0, 0, x1 - x0, c.height, 0, 0, x1 - x0, c.height);
        s.style.width = `${w.toFixed(2)}em`; s.style.height = `${h.toFixed(2)}em`;
        b.className = 'bit';
        // three to a food, spread over the soup, away from the face
        const side = [[16, 84], [83, 14], [50, 50]][j / 2][count % 2], down1 = [[4, 40, 74, 22, 58], [30, 66, 8, 50, 86], [2, 88, 3, 92, 5]][j / 2][count % 5];
        b.style.setProperty('--x', (side + rand(-6, 6)).toFixed(1)); b.style.setProperty('--y', (down1 + rand(-4, 4)).toFixed(1));
        b.style.setProperty('--r', `${rand(-28, 28).toFixed(0)}deg`); b.style.setProperty('--t', `${rand(0.9, 1.6).toFixed(2)}s`);
        b.append(s); bits.append(b);
      },
      fill(n) { level(n); splash(6); }, // the intro's "once you have a full soup"
      empty() { count = 0; odd = false; color = BROTH.slice(); pot.classList.remove('odd', 'smelly', 'stirred'); bits.replaceChildren(); level(0); paint(); k.pot.mood('smile'); k.pot.look(); },
      smell(on) { pot.classList.toggle('smelly', on); },
      // three hops along the worktop to Kyle; and back to the hot plate
      toKyle() {
        if (near) return; near = true;
        const T = (u, y, s = '') => `translate(${NEAR.x * u}em, ${(NEAR.y * u + y).toFixed(2)}em)${s}`;
        move(pot, [T(0.17, -5), T(0.34, 0, ' scale(1.06, .93)'), T(0.5, -5), T(0.67, 0, ' scale(1.06, .93)'), T(0.84, -4), T(1, 0.2, ' scale(1.05, .95)'), T(1, 0)], 860, { ease: 'linear' });
        [0.27, 0.55, 0.82].forEach((s, i) => k.sfx('hop', i, s));
      },
      home() { near = false; stick.classList.add('out'); move(pot, 'translate(0em, 0em)', 420, { ease: 'cubic-bezier(.3, 1.2, .5, 1)' }); },
      // the big spoon at time t of his fists' track: from just under the lower fist down into the
      // soup, and a bit of handle over the upper one, so it looks held
      stir(track, t) {
        const r = sample(track, t);
        stick.classList.toggle('out', !r); pot.classList.toggle('stirred', !!r);
        if (!r) return;
        const ox = POT.x + NEAR.x, oy = POT.y + NEAR.y - KYLE, ux = r[0] - ox, uy = r[1] - oy, lx = r[2] - ox, ly = r[3] - oy;
        // down along the line of his fists, over the rim inside the pot's sides
        const by = 16.5, rim = Math.max(0.5, 4.6 - ly), slope = Math.min((23.6 - lx) / rim, Math.max((4.4 - lx) / rim, -1, Math.min(1, (lx - ux) / Math.max(1, ly - uy)))), bx = lx + slope * (by - ly);
        stick.style.transform = `translate(${lx.toFixed(2)}em, ${ly.toFixed(2)}em) rotate(${Math.atan2(-(bx - lx), by - ly).toFixed(3)}rad)`;
        const low = part('.low'), top = part('.up');
        low.style.top = '1.7em'; low.style.height = `${(Math.hypot(bx - lx, by - ly) + 2.3).toFixed(2)}em`;
        top.style.height = '3.6em'; top.style.top = `${(-Math.hypot(lx - ux, ly - uy) - 5).toFixed(2)}em`;
      },
    };
    function sample(track, t) {
      if (t < track[0][0] || t > track[track.length - 1][0]) return null;
      let i = 1;
      while (i < track.length - 1 && track[i][0] < t) i++;
      const a = track[i - 1], b = track[i], u = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0] || 1)));
      return a.slice(1).map((v, j) => v + (b[j + 1] - v) * u);
    }

    // ---- the pantry
    let offered = [];
    k.pantry = {
      get open_() { return !pantry.classList.contains('out'); },
      open(ids, onPick) {
        offered = ids;
        pantry.replaceChildren(...ids.map((id, i) => {
          const b = document.createElement('button');
          b.className = 'card'; b.dataset.id = id; b.style.setProperty('--i', i);
          b.setAttribute('aria-label', F.LIST[id].name);
          const im = document.createElement('img'); im.src = uri[id]; im.alt = ''; im.draggable = false;
          b.append(im);
          b.addEventListener('click', () => onPick(i));
          return b;
        }));
        pantry.classList.remove('out', 'nudge');
        move(pantry, 'translateY(0em)', 520, { from: 'translateY(-48em)', ease: 'cubic-bezier(.3, 1.28, .5, 1)' });
        k.sfx('swoop'); k.sfx('thud', 0, 0.3);
      },
      nudge(on) { pantry.classList.toggle('nudge', on); },
      close(delay = 0) {
        if (pantry.classList.contains('out')) return;
        const a = move(pantry, 'translateY(-48em)', 340, { ease: 'cubic-bezier(.6, 0, .9, .6)', delay });
        a.onfinish = () => { pantry.classList.add('out'); pantry.replaceChildren(); };
      },
      // the one they picked jumps out and onto the board; then() when it's landed
      take(i, then) {
        const card = pantry.children[i], id = offered[i], e = em(), s = stage.getBoundingClientRect(), c = card.getBoundingClientRect();
        const x = (c.left + c.width / 2 - s.left) / e, y = (c.top + c.height / 2 - s.top) / e, x1 = FOOD.x + 11, y1 = FOOD.y + 11;
        for (const b of pantry.children) { b.classList.add(b === card ? 'took' : 'gone'); b.disabled = true; }
        k.sfx('pop'); k.sfx('whoosh', 0, 0.12);
        const T = (px, py, sc, r) => ({ transform: `translate(${(px - x).toFixed(2)}em, ${(py - y).toFixed(2)}em) scale(${sc}) rotate(${r}deg)` });
        flying('fly', x, y, [{ ...T(x, y, 0.51, 0), easing: 'ease-out' }, { ...T(x, y - 1, 0.66, -8), offset: 0.2, easing: 'ease-in-out' }, { ...T((x + x1) / 2, Math.min(y, y1) - 3, 1.08, 6), offset: 0.62, easing: 'ease-in' }, T(x1, y1, 1, 0)], 560, `<img src="${uri[id]}" alt="">`);
        k.pantry.close(120);
        later(0.55, () => then(id));
      },
    };

    // ---- the outros: what went in, on the board; the little spoon; and the endings
    const SPOTS = { 1: [[50, 50]], 2: [[50, 26], [50, 74]], 3: [[25, 28], [75, 28], [50, 72]], 4: [[25, 26], [75, 26], [25, 74], [75, 74]], 5: [[25, 20], [75, 20], [50, 50], [25, 80], [75, 80]] };
    k.menu = {
      show(ids) {
        menu.className = '';
        menu.replaceChildren(...ids.map((id, i) => {
          const d = document.createElement('div'), p = SPOTS[ids.length][i];
          d.className = 'dish' + (F.LIST[id].silly ? ' odd' : ''); d.style.left = `${p[0]}%`; d.style.top = `${p[1]}%`;
          const im = document.createElement('img'); im.src = uri[id]; im.alt = F.LIST[id].name; im.style.animationDelay = `${i * 0.13}s`;
          d.append(im);
          k.sfx('pop', 0, 0.05 + i * 0.13);
          return d;
        }));
      },
      mood(m) { menu.className = m; },
      clear() { menu.className = ''; menu.replaceChildren(); },
    };
    k.taster = {
      at(track, t, angle, full) {
        const r = sample(track, Math.max(track[0][0], t));
        taster.classList.toggle('out', !r);
        if (!r) return;
        taster.classList.toggle('full', full);
        taster.style.transform = `translate(${r[0].toFixed(2)}em, ${(r[1] + KYLE - 0.9).toFixed(2)}em) rotate(${angle.toFixed(1)}deg) translate(.8em, 0)`;
      },
      drop() { if (!taster.classList.contains('out')) move(taster, [`${taster.style.transform} translate(1em, 2em) rotate(80deg)`, `${taster.style.transform} translate(3em, 30em) rotate(200deg)`], 520, { ease: 'ease-in' }).onfinish = () => { taster.classList.add('out'); taster.style.transform = ''; }; },
      hide() { taster.classList.add('out'); },
    };
    const STAR = (c) => `<svg viewBox="0 0 24 24"><path d="M12 1.8l3 6.9 7.4.7-5.6 4.9 1.7 7.3-6.5-3.9-6.5 3.9 1.7-7.3L1.6 9.4 9 8.7z" fill="${c}" stroke="${A.O}" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
    const HEART = '<svg viewBox="0 0 24 24"><path d="M12 21C2 14 1 9 3 5.600C5.600 2 10 2.600 12 6.400C14 2.600 18.400 2 21 5.600C23 9 22 14 12 21Z" fill="#f2705c" stroke="#43261b" stroke-width="1.8" stroke-linejoin="round"/></svg>';
    const LEAF = '<svg viewBox="0 0 24 24"><path d="M3 21C1 9 9 2 21 3C22 15 15 23 3 21Z" fill="#8ccf6b" stroke="#43261b" stroke-width="1.8" stroke-linejoin="round"/><path d="M4 20L15 9" stroke="#43261b" stroke-width="1.6" stroke-linecap="round"/></svg>';
    // his tummy: a rumble, twice
    k.tummy = () => { k.sfx('grumble'); for (const [i, x] of [15, 27].entries()) flying('grr', x, 34, [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: 0.25 }, { transform: 'scale(1.1) translateX(' + (i ? 0.5 : -0.5) + 'em)', opacity: 1, offset: 0.75 }, { transform: 'scale(1.2)', opacity: 0 }], 900, `<svg viewBox="0 0 50 50"><path d="${i ? 'M8 10L20 16L12 25L26 31L18 42M30 14L38 25L32 38' : 'M42 10L30 16L38 25L24 31L32 42M20 14L12 25L18 38'}" fill="none" stroke="#43261b" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><path d="${i ? 'M8 10L20 16L12 25L26 31L18 42M30 14L38 25L32 38' : 'M42 10L30 16L38 25L24 31L32 42M20 14L12 25L18 38'}" fill="none" stroke="#ffd24a" stroke-width="4.600" stroke-linecap="round" stroke-linejoin="round"/></svg>`); };
    k.confetti = (n = 30) => { for (let i = 0; i < n; i++) { const x = rand(2, 98), s = rand(0.8, 1.5), r = rand(-200, 200), sway = rand(-6, 6); flying('conf', x, -3, [{ transform: `translate(0, 0) rotate(0deg) scale(${s})` }, { transform: `translate(${sway}em, 30em) rotate(${r}deg) scale(${s})` }, { transform: `translate(${-sway / 2}em, 64em) rotate(${r * 2}deg) scale(${s})` }], rand(2100, 3600), [STAR('#ffd24a'), HEART, LEAF, STAR('#8cc9e6')][i % 4], rand(0, 1100)); } };
    k.thump = () => {
      if (!calm) stage.animate([{ translate: '0 0' }, { translate: '.3em 1em' }, { translate: '-.4em -.6em' }, { translate: '.25em .4em' }, { translate: '0 0' }], { duration: 380, easing: 'ease-out' });
      for (let i = 0; i < 7; i++) flying('puff', 30 + i * 2.8, 42, [{ transform: 'scale(.2)', opacity: 0.95 }, { transform: `translate(${(i - 3) * 1.7}em, ${rand(-5, -2)}em) scale(${rand(0.8, 1.2)})`, opacity: 0.9, offset: 0.45 }, { transform: `translate(${(i - 3) * 2.6}em, ${rand(-9, -5)}em) scale(1.35)`, opacity: 0 }], rand(700, 950));
      k.pot.hop(3);
    };
    // round and round go the stars, over where he went down
    let ring = null;
    k.dizzy = (on) => {
      ring?.remove(); ring = null;
      if (!on) return;
      ring = document.createElement('div'); ring.className = 'stars'; ring.style.left = '39em'; ring.style.top = '37em';
      for (let i = 0; i < 5; i++) {
        const s = document.createElement('i'); s.innerHTML = STAR(i % 2 ? '#fff3b0' : '#ffd24a');
        s.animate(Array.from({ length: 13 }, (_, j) => { const a = (j / 12) * Math.PI * 2; return { transform: `translate(${(Math.cos(a) * 9).toFixed(2)}em, ${(Math.sin(a) * 2.4).toFixed(2)}em) scale(${(0.86 + Math.sin(a) * 0.24).toFixed(2)})` }; }), { duration: 1500, iterations: Infinity, delay: -i * 300 });
        ring.append(s);
      }
      fx.append(ring);
    };

    // ---- everything in its place, for a new soup
    k.board = {
      show() {
        if (!board.classList.contains('out')) return;
        board.classList.remove('out');
        move(board, ['translateY(1.2em) scale(1.03, .96)', 'none'], 460, { from: 'translateY(-52em)', ease: 'cubic-bezier(.4, 0, .6, 1)' });
        k.sfx('thud', 0, 0.24);
        later(0.6, () => { scene.querySelector('.clock').style.display = 'none'; }); // it's behind the board now, and in Again's way later
      },
      // over to the right, at the end, so Again has the middle as it does in every video; and back
      aside() { move(board, 'translateX(21.5em)', 480, { ease: 'cubic-bezier(.3, 1.2, .5, 1)' }); },
      back() { if (board.style.transform.includes('translateX')) move(board, 'none', 360); },
    };
    k.ready = () => {
      k.words.hush(); k.menu.clear(); k.taster.hide(); k.dizzy(false); k.food.clear(); k.knife.hide(); k.pantry.close();
      for (const el of [pot, board]) if (el.classList.contains('out')) el.classList.remove('out');
      k.board.back(); k.pot.home(); k.pot.empty();
    };
    paint(); level(0); k.pot.mood('smile');
    return k;
  }
  root.ChopKitchen = { create, HIT };
})(typeof window !== 'undefined' ? window : globalThis);
