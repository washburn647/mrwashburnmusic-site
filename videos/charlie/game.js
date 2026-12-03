/* The fishing game in Charlie Over the Ocean, drawn over the video's sea: tap to cast, the
   bobber floats, then bobs under, tap to reel in, and the catch leaps up onto a card. Without
   a tap it casts and reels by itself, so a class can watch.

   const game = CharlieGame.create(stage)
   await game.fish({ c, size, big, rare })   resolves when the card is up (c: from catches.js)
   game.stow()                               the card goes into the row of catches, top
   game.clear()                              empties the row
   game.state                                'off', 'ready', 'cast', 'float', 'bite', 'reel', 'card'

   Places are in the video's pixels (1280 x 720); on the page 1em is 1% of the stage's width. */
(function (root) {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const INK = '#3B2A20';
  const PX = 12.8; // video pixels in 1em
  const PIVOT = [1236, 760]; // where the rod is held, just off the bottom right
  const LEN = 638; // the rod, from there to its tip
  const REST = -33.9; // its angle at rest (degrees from straight up): the tip at 880, 230
  const WAIT_CAST = 6; // seconds before it casts by itself
  const WAIT_REEL = 4; // seconds of bites before it reels in by itself
  const REL = 0.36; // when the cast lets go of the bobber
  const FLY = 0.75; // how long the bobber flies

  const ease = (x) => 1 - (1 - Math.max(0, Math.min(1, x))) ** 3;
  const lerp = (a, b, k) => a + (b - a) * k;
  const still = () => !!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    parent?.appendChild(e);
    return e;
  }

  function create(stage) {
    // ---- the picture: ripples and splashes, the line, the bobber, the rod, and the bite's "!"
    const wrap = document.createElement('div');
    wrap.className = 'game hide';
    const svg = el('svg', { viewBox: '0 0 1280 720', 'aria-hidden': 'true' }, wrap);
    const fx = el('g', {}, svg);
    const line = el('path', { fill: 'none', stroke: '#26303a', 'stroke-width': 2.4, 'stroke-opacity': 0.85, 'stroke-linecap': 'round' }, svg);
    const bob = el('g', { stroke: INK, 'stroke-width': 3 }, svg);
    const water = el('ellipse', { cx: 0, cy: 5, rx: 21, ry: 5, fill: '#E8F7FF', 'fill-opacity': 0.7, stroke: 'none' }, bob);
    el('path', { d: 'M0 -13V-25', 'stroke-linecap': 'round' }, bob);
    el('path', { d: 'M-13 0A13 13 0 0 1 13 0Z', fill: '#E53935', stroke: 'none' }, bob);
    el('path', { d: 'M-13 0A13 13 0 0 0 13 0Z', fill: '#FFFFFF', stroke: 'none' }, bob);
    el('circle', { r: 13, fill: 'none' }, bob);
    const halo = el('circle', { r: 24, fill: 'none', stroke: '#FFD43B', 'stroke-width': 5 }, bob);
    const rod = el('g', { stroke: INK, 'stroke-width': 4, 'stroke-linejoin': 'round' }, svg);
    const GUIDES = [0.42, 0.6, 0.76, 0.9].map((k) => -LEN * k);
    el('path', { d: `M-8.5 -118L-3.5 ${-LEN}L3.5 ${-LEN}L8.5 -118Z`, fill: '#2E2A33' }, rod);
    el('path', { d: 'M-9.5 -126h19v16h-19z', fill: '#E53935' }, rod);
    for (const y of GUIDES) el('circle', { cx: -10, cy: y, r: 5, fill: 'none', 'stroke-width': 3 }, rod);
    el('path', { d: 'M-13 0L-10 -118L10 -118L13 0Z', fill: '#C99A62' }, rod);
    el('path', { d: 'M-11 -40h22M-11 -80h22', stroke: '#9C6F40', 'stroke-width': 3 }, rod);
    const reel = el('g', { transform: 'translate(24 -92)' }, rod);
    el('circle', { r: 21, fill: '#B9C3CB' }, reel);
    const crank = el('g', {}, reel);
    el('path', { d: 'M0 0L0 -26', 'stroke-width': 5, 'stroke-linecap': 'round' }, crank);
    el('circle', { cy: -28, r: 6, fill: '#E53935', 'stroke-width': 3 }, crank);
    el('circle', { r: 5, fill: INK, stroke: 'none' }, reel);
    const reelLine = el('path', { fill: 'none', stroke: '#26303a', 'stroke-width': 1.8, 'stroke-opacity': 0.8 }, rod);
    reelLine.setAttribute('d', `M12 -100${GUIDES.map((y) => `L-10 ${y}`).join('')}L0 ${-LEN}`);
    const bang = el('g', { stroke: INK, 'stroke-width': 3 }, svg);
    el('circle', { r: 21, fill: '#FFD43B' }, bang);
    el('path', { d: 'M0 -11V3', 'stroke-width': 6, 'stroke-linecap': 'round' }, bang);
    el('circle', { cy: 11, r: 3.6, fill: INK, stroke: 'none' }, bang);

    // ---- the tap, the card, and the row of catches
    const sea = document.createElement('button');
    sea.className = 'sea hide';
    sea.setAttribute('aria-label', 'Cast');
    const card = document.createElement('div');
    card.className = 'card hide';
    card.innerHTML = '<div class="pic"></div><b class="name"></b><span class="size"></span>';
    const pic = card.querySelector('.pic');
    const bucket = document.createElement('div');
    bucket.className = 'bucket';
    stage.append(wrap, card, bucket, sea);

    let state = 'off';
    let t0 = 0;
    let info = null;
    let done = null;
    let land = [0, 0];
    let rel = null; // where the bobber was let go
    let floatFor = 0;
    let nextRipple = 0;
    let leapt = false;
    let effects = [];

    function go(s) {
      state = s;
      t0 = performance.now();
      sea.setAttribute('aria-label', s === 'bite' ? 'Reel' : 'Cast');
    }

    /* The rod's tip, with the rod turned th degrees from rest. */
    function tipAt(th) {
      const a = ((REST + th) * Math.PI) / 180;
      return [PIVOT[0] + Math.sin(a) * LEN, PIVOT[1] - Math.cos(a) * LEN];
    }

    function ripple(x, y, big = 1) {
      const e = el('ellipse', { cx: x, cy: y + 4, fill: 'none', stroke: '#FFFFFF', 'stroke-width': 3 }, fx);
      effects.push({ e, t: performance.now(), dur: 1100 * big, draw: (k) => {
        e.setAttribute('rx', 14 + 40 * big * ease(k));
        e.setAttribute('ry', 4 + 11 * big * ease(k));
        e.setAttribute('stroke-opacity', 0.9 * (1 - k));
      } });
    }
    function splash(x, y, n = 8, power = 1) {
      ripple(x, y, power * 1.3);
      for (let i = 0; i < n; i++) {
        const e = el('circle', { r: 3.5 + Math.random() * 3.5, fill: '#E8F7FF', stroke: 'none' }, fx);
        const vx = (Math.random() - 0.5) * 260 * power;
        const vy = -(180 + Math.random() * 220) * power;
        effects.push({ e, t: performance.now(), dur: 650, draw: (k) => {
          const s = k * 0.65;
          e.setAttribute('cx', x + vx * s);
          e.setAttribute('cy', y + vy * s + 900 * s * s);
          e.setAttribute('fill-opacity', 1 - k * 0.6);
        } });
      }
    }

    function frame(now) {
      if (state === 'off' || state === 'card') return;
      const s = (now - t0) / 1000;
      let th = 0;
      let slide = 0;
      let sag = 40;
      let fade = 1;
      let bx;
      let by;
      let inWater = true;
      let showBang = false;
      if (state === 'ready') {
        slide = 1 - ease(s / 0.45);
        th = Math.sin(now / 620) * 1.2;
      } else if (state === 'cast') {
        // back over the shoulder, forward, and still
        th = s < 0.22 ? 16 * ease(s / 0.22) : s < 0.42 ? lerp(16, -10, (s - 0.22) / 0.2) : lerp(-10, 0, ease((s - 0.42) / 0.38));
      } else if (state === 'reel') {
        th = 9 * ease(s / 0.25) + Math.sin(s * 105) * 0.8;
        fade = 1 - Math.max(0, Math.min(1, (s - 0.35) / 0.35));
      }
      const tip = tipAt(th);
      if (state === 'ready' || (state === 'cast' && s < REL)) {
        // hanging from the tip, swinging
        bx = tip[0] + Math.sin(now / 380) * 8;
        by = tip[1] + 74;
        sag = 0;
        inWater = false;
        if (state === 'cast') rel = [bx, by];
      } else if (state === 'cast') {
        const k = Math.min(1, (s - REL) / FLY);
        bx = lerp(rel[0], land[0], ease(k * 0.9 + 0.1 * k * k));
        by = lerp(rel[1], land[1], k) - 4 * 170 * k * (1 - k);
        sag = 12;
        inWater = false;
        if (k >= 1) {
          splash(land[0], land[1], 7, 0.7);
          go('float');
          nextRipple = 1.3;
        }
      } else if (state === 'float') {
        bx = land[0];
        by = land[1] + Math.sin(s * Math.PI * 2) * 2.5;
        sag = 46;
        if (s > nextRipple) { ripple(bx, land[1]); nextRipple = s + 1.4; }
        if (s > floatFor) { go('bite'); nextRipple = 0; }
      } else if (state === 'bite') {
        const dip = Math.max(0, Math.sin(s * Math.PI * 2 * 1.7)) ** 3;
        bx = land[0] + Math.sin(s * 80) * 3;
        by = land[1] + 11 * dip;
        sag = 12;
        showBang = true;
        if (s > nextRipple) { ripple(land[0], land[1], 0.8); nextRipple = s + 0.4; }
        if (s > WAIT_REEL) reelIn();
      } else if (state === 'reel') {
        const k = Math.min(1, s / 0.3);
        bx = lerp(land[0], land[0] + 30, k);
        by = land[1] + 16 * k;
        sag = 0;
        if (!leapt && s >= 0.3) { leapt = true; splash(land[0], land[1], 14, 1.15); leap(); }
      }
      if (state === 'ready' && s > WAIT_CAST) cast();

      const off = slide * 220;
      rod.setAttribute('transform', `translate(${PIVOT[0] + off} ${PIVOT[1] + off}) rotate(${REST + th})`);
      rod.setAttribute('opacity', fade);
      crank.setAttribute('transform', `rotate(${state === 'reel' ? s * 1400 : 0})`);
      const tx = tip[0] + off;
      const ty = tip[1] + off;
      const x = bx + (inWater ? 0 : off);
      const y = by + (inWater ? 0 : off);
      line.setAttribute('d', `M${tx} ${ty}Q${(tx + x) / 2} ${(ty + y) / 2 + sag} ${x} ${y - 31}`);
      line.setAttribute('opacity', fade);
      bob.setAttribute('transform', `translate(${x} ${y}) scale(1.25)`);
      bob.setAttribute('opacity', state === 'reel' ? Math.max(0, 1 - s / 0.3) : 1);
      water.setAttribute('display', inWater ? 'inline' : 'none');
      halo.setAttribute('display', state === 'ready' ? 'inline' : 'none');
      if (state === 'ready') {
        const k = (now / 1200) % 1;
        halo.setAttribute('r', 18 + 20 * k);
        halo.setAttribute('stroke-opacity', 0.9 * (1 - k));
      }
      bang.setAttribute('display', showBang ? 'inline' : 'none');
      if (showBang) {
        const pop = Math.min(1, s / 0.18);
        bang.setAttribute('transform', `translate(${land[0] + 30} ${land[1] - 56 - Math.abs(Math.sin(s * 7)) * 6}) scale(${pop})`);
      }
      effects = effects.filter((f) => {
        const k = (now - f.t) / f.dur;
        if (k >= 1) { f.e.remove(); return false; }
        f.draw(k);
        return true;
      });
      requestAnimationFrame(frame);
    }

    function cast() {
      if (state !== 'ready') return;
      land = [750 + Math.random() * 150, 470 + Math.random() * 70];
      floatFor = 1.5 + Math.random() * 2;
      go('cast');
    }
    function reelIn() {
      if (state !== 'bite') return;
      leapt = false;
      go('reel');
    }

    /* The catch leaps out of the water onto the card. */
    function leap() {
      card.classList.remove('hide');
      card.classList.add('rising');
      const box = stage.getBoundingClientRect();
      const r = pic.getBoundingClientRect();
      const unit = box.width / 1280;
      const dx = box.left + land[0] * unit - (r.left + r.width / 2);
      const dy = box.top + land[1] * unit - (r.top + r.height / 2);
      const up = box.height * 0.22;
      const a = pic.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(.3) rotate(-35deg)` },
        { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - up}px) scale(.75) rotate(12deg)`, offset: 0.5 },
        { transform: 'none' },
      ], { duration: still() ? 1 : 750, easing: 'ease-out' });
      a.onfinish = () => {
        card.classList.remove('rising');
        if (info.rare) confetti(60);
        else if (info.big) confetti(34);
        setTimeout(() => {
          wrap.classList.add('hide');
          sea.classList.add('hide');
          state = 'card';
          effects.forEach((f) => f.e.remove());
          effects = [];
          done?.();
          done = null;
        }, 350);
      };
    }

    function confetti(n) {
      if (still()) return;
      const colors = ['#F2C14E', '#E4573F', '#4FB7E3', '#6CC46A', '#B48BE0', '#FFFFFF'];
      const r = card.getBoundingClientRect();
      const box = stage.getBoundingClientRect();
      const em = box.width / 100;
      const x0 = (r.left - box.left + r.width / 2) / em;
      const y0 = (r.top - box.top + r.height * 0.3) / em;
      for (let i = 0; i < n; i++) {
        const b = document.createElement('i');
        b.className = 'bit';
        b.style.left = `${x0}em`;
        b.style.top = `${y0}em`;
        b.style.background = colors[i % colors.length];
        stage.append(b);
        const dx = (Math.random() - 0.5) * 46;
        const up = 6 + Math.random() * 12;
        const turn = (Math.random() - 0.5) * 900;
        b.animate([
          { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
          { transform: `translate(${dx * 0.6}em, ${-up}em) rotate(${turn * 0.4}deg)`, opacity: 1, offset: 0.3 },
          { transform: `translate(${dx}em, ${18 + Math.random() * 14}em) rotate(${turn}deg)`, opacity: 0 },
        ], { duration: 1700 + Math.random() * 900, delay: Math.random() * 150, easing: 'cubic-bezier(.2,.6,.4,1)' })
          .onfinish = () => b.remove();
      }
    }

    const game = {
      get state() { return state; },
      /* A cast, a bite and the catch c; resolves when its card is up. */
      fish(o) {
        info = o;
        card.classList.add('hide');
        card.classList.toggle('big', !!o.big);
        card.classList.toggle('rare', !!o.rare);
        pic.innerHTML = o.c.draw();
        card.querySelector('.name').textContent = o.c.name;
        card.querySelector('.size').textContent = o.size;
        wrap.classList.remove('hide');
        sea.classList.remove('hide');
        go('ready');
        requestAnimationFrame(frame);
        sea.focus({ preventScroll: true });
        return new Promise((r) => { done = r; });
      },
      /* A tap on the sea: cast, or reel in on a bite. */
      tap() {
        if (state === 'ready') cast();
        else if (state === 'bite') reelIn();
      },
      /* The card shrinks into the row of catches. */
      stow() {
        if (state !== 'card') return;
        state = 'off';
        const ico = document.createElement('div');
        ico.className = `ico${info.rare ? ' rare' : ''}`;
        ico.innerHTML = info.c.draw();
        ico.style.visibility = 'hidden';
        bucket.append(ico);
        while (bucket.children.length > 16) bucket.firstChild.remove();
        bucket.style.setProperty('--n', bucket.children.length);
        const a = card.getBoundingClientRect();
        const b = ico.getBoundingClientRect();
        const end = () => {
          card.classList.add('hide');
          ico.style.visibility = '';
          ico.classList.add('new');
        };
        if (still()) { end(); return; }
        card.animate([
          { transform: 'none', opacity: 1 },
          { transform: `translate(${b.left + b.width / 2 - (a.left + a.width / 2)}px, ${b.top + b.height / 2 - (a.top + a.height / 2)}px) scale(${b.width / a.width})`, opacity: 0.6 },
        ], { duration: 550, easing: 'cubic-bezier(.5,0,.3,1)' }).onfinish = end;
      },
      clear() {
        bucket.replaceChildren();
        bucket.style.setProperty('--n', 0);
      },
    };
    sea.addEventListener('click', () => game.tap());
    return game;
  }

  root.CharlieGame = { create };
})(window);
