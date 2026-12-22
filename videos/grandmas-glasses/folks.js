/* Grandma's Glasses: Grandma, Grandpa and the cat, moving. Each hand is on a spring to where the
   motion wants it, and the arm bends to reach it; the glasses and hats spring to their size.
     folks.size(i)          0 the biggest .. 3 teeny tiny, on both of them
     folks.act(who, what)   'glasses' 'hat' 'fold' 'lap' (or 'that': just like that, a nod and a wink)
                            'rest' 'wave' 'kiss' 'cheer'; who is 'g' or 'p'
     folks.off()            glasses and hats off, hands on their knees
     folks.here(on)         sitting in their chairs, or not there yet
     folks.sing(who)        whose verse it is (null: nobody's)
     folks.look(x)          where their eyes go, -1 (Kyle) to 1
     folks.cat(on)          the cat's own little glasses and hat
     folks.step(ms)         one frame */
(function () {
  const A = window.GrandmasGlassesArt, INK = A.INK;
  const SPEC = [1.9, 1.2, 0.75, 0.42], HAT = [1.45, 1, 0.62, 0.34];
  const EYE = [1.6, 1.2, 1, 1], EYEX = [30, 21, 17, 17];       // big lenses make big eyes
  const SPECY = [238, 238, 243, 250];                            // tiny ones sit on the nose
  const HATY = { g: [200, 196, 154, 151], p: [197, 194, 190, 187] };
  const X = { g: 505, p: 795 };
  const UP = 75, LOW = 72;

  function spring(x, k = 150, c = 19) {
    return { x, v: 0, to: x, k, c, step(dt) { this.v += (this.k * (this.to - this.x) - this.c * this.v) * dt; this.x += this.v * dt; return this.x; }, set(x) { this.x = this.to = x; this.v = 0; } };
  }
  const n1 = (v) => v.toFixed(1);

  window.grandmasFolks = function (svg) {
    let size = 0, singing = null, lookTo = 0, now = 0, last = 0, here = true;
    const bits = svg.querySelector('.bits'), parts = [];

    function sparkle(x, y, kind = 'star', n = 8, spread = 1) {
      for (let i = 0; i < n && parts.length < 60; i++) {
        const el = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        el.setAttribute('d', kind === 'heart' ? 'M0 9C-14 -1 -9 -12 0 -5C9 -12 14 -1 0 9Z' : 'M0 -10L2.6 -2.6L10 0L2.6 2.6L0 10L-2.6 2.6L-10 0L-2.6 -2.6Z');
        el.setAttribute('fill', kind === 'heart' ? ['#ff5d7d', '#ff8fab', '#e2574c'][i % 3] : ['#ffd54a', '#fff', '#ffb703'][i % 3]);
        el.setAttribute('stroke', INK); el.setAttribute('stroke-width', '2');
        bits.append(el);
        const a = (i / n) * 6.283 + Math.random() * 0.5, v = (70 + Math.random() * 70) * spread;
        parts.push({ el, x, y, vx: Math.cos(a) * v, vy: kind === 'heart' ? -60 - Math.random() * 60 : Math.sin(a) * v, t: 0, life: kind === 'heart' ? 1.6 : 0.8, s: 0.7 + Math.random() * 0.7, heart: kind === 'heart' });
      }
    }

    function folk(who) {
      const root = svg.querySelector('.seat.' + who), $ = (s) => root.querySelector(s);
      const el = { head: $('.head'), arms: $('.arms'), specs: $('.specs'), lens: $('.lens'), hat: $('.hat'), eyes: [...root.querySelectorAll('.eye')], pupils: [...root.querySelectorAll('.pupil')], lids: [...root.querySelectorAll('.lid')], mouth: $('.mouth'), brows: [...root.querySelectorAll('.brow')], who: [...root.querySelectorAll('.who')], body: $('.body') };
      const skin = who === 'g' ? '#f6cda8' : '#eebb93', sleeve = who === 'g' ? '#4fa3a5' : '#e0a83e', cuff = who === 'g' ? '#d3f0ec' : '#fff';
      el.arms.innerHTML = [0, 1].map(() => `<g class="arm"><path class="o" fill="none" stroke="${INK}" stroke-width="35" stroke-linecap="round" stroke-linejoin="round"/><path class="c" fill="none" stroke="${sleeve}" stroke-width="27" stroke-linecap="round" stroke-linejoin="round"/><g class="hand"><path d="M-12 -4V-13H12V-4Z" transform="translate(0 0)" fill="${cuff}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><ellipse class="thumb" cx="-11" cy="8" rx="6" ry="9" transform="rotate(40 -11 8)" fill="${skin}" stroke="${INK}" stroke-width="3.5"/><path d="M-11 0C-13 22 -7 28 0 28S13 22 11 0Q0 -5 -11 0Z" fill="${skin}" stroke="${INK}" stroke-width="3.5"/><path d="M-3.6 27V17M3.6 27V17" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/></g></g>`).join('');
      const arms = [...el.arms.children].map((g) => ({ g, o: g.querySelector('.o'), c: g.querySelector('.c'), hand: g.querySelector('.hand') }));
      const hands = [[-36, 404], [36, 404]].map(([x, y]) => ({ x: spring(x), y: spring(y) }));
      const S = { specs: spring(0, 210, 13), specY: spring(SPECY[0], 170, 17), hat: spring(0, 210, 13), hatY: spring(HATY[who][0], 170, 17), hop: spring(0, 260, 14), tilt: spring(0, 120, 13), pop: spring(1, 180, 14), look: spring(0, 90, 18), lean: spring(1, 120, 16) };
      let specsOn = false, hatOn = false, pose = 'rest', since = 0, blinkAt = 1500 + Math.random() * 3000, wink = 0;

      const POSES = {
        rest: () => [[-36, 404], [36, 404]],
        glasses: () => { const s = SPEC[size], w = Math.max(44, who === 'g' ? 41 * s + 9 : 47 * s + 13), y = SPECY[size] + 4; return [[-w, y], [w, y]]; },
        hat: () => (who === 'g' ? [[-Math.max(24, 42 * HAT[size]), HATY.g[size] - 6], [Math.max(24, 42 * HAT[size]), HATY.g[size] - 6]] : [[-Math.max(50, 38 * HAT[size] + 14), 168], [Math.max(50, 38 * HAT[size] + 14), 168]]),
        fold: () => [[30, 350], [-30, 362]],
        lap: () => [[12, 410], [-12, 416]],
        that: () => [[30, 350], [-30, 362]],
        wave: () => [[-36, 404], [88 + 16 * Math.sin(now / 105), 214]],
        cheer: () => [[-84, 196 + 12 * Math.sin(now / 90)], [84, 196 - 12 * Math.sin(now / 90)]],
        kiss: () => (now - since < 420 ? [[-36, 404], [8, 276]] : [[-36, 404], [92, 270]]),
      };

      function arm(i, sx) {
        const a = arms[i], S0 = [sx * (who === 'g' ? 42 : 48), 308], hx = hands[i].x.x, hy = hands[i].y.x;
        let dx = hx - S0[0], dy = hy - S0[1], d = Math.hypot(dx, dy) || 1;
        const D = Math.min(d, UP + LOW - 2), m = (UP * UP - LOW * LOW + D * D) / (2 * D), h = Math.sqrt(Math.max(0, UP * UP - m * m));
        dx /= d; dy /= d;
        const e = [[-dy, dx], [dy, -dx]].map(([nx, ny]) => [S0[0] + dx * m + nx * h, S0[1] + dy * m + ny * h]).sort((p, q) => (q[0] * sx + q[1] * 0.8) - (p[0] * sx + p[1] * 0.8))[0];
        const H = [S0[0] + dx * D, S0[1] + dy * D];
        const ang = Math.atan2(H[1] - e[1], H[0] - e[0]);
        const W = [H[0] - Math.cos(ang) * 10, H[1] - Math.sin(ang) * 10];
        const p = `M${n1(S0[0])} ${n1(S0[1])}L${n1(e[0])} ${n1(e[1])}L${n1(W[0])} ${n1(W[1])}`;
        a.o.setAttribute('d', p); a.c.setAttribute('d', p);
        a.hand.setAttribute('transform', `translate(${n1(H[0])} ${n1(H[1])}) rotate(${n1(ang * 57.3 - 90)}) scale(${i ? 1 : -1} 1)`);
      }

      return {
        act(what) {
          pose = what; since = now;
          if (what === 'glasses') {
            if (!specsOn) { specsOn = true; S.specs.x = SPEC[size] * 0.5; S.specY.x = SPECY[size] - 120; }
            else S.specs.v += 5 * SPEC[size];
            sparkle(X[who], SPECY[size], 'star', 8, 1 + SPEC[size] * 0.4);
          }
          if (what === 'hat') {
            if (!hatOn) { hatOn = true; S.hat.x = HAT[size] * 0.5; S.hatY.x = HATY[who][size] - 110; }
            else S.hatY.v -= 260;
            sparkle(X[who], HATY[who][size] - 20, 'star', 8, 1 + HAT[size] * 0.4);
          }
          if (what === 'that') { S.hop.v += 170; wink = now + 900; sparkle(X[who] + 60, 220, 'star', 5, 0.6); }
          if (what === 'fold' || what === 'lap') S.hop.v += 60;
          if (what === 'kiss') sparkle(X[who], 262, 'heart', 7);
        },
        size() { S.specs.to = specsOn ? SPEC[size] : 0; S.specY.to = SPECY[size]; S.hat.to = hatOn ? HAT[size] : 0; S.hatY.to = HATY[who][size]; },
        off() { specsOn = hatOn = false; pose = 'rest'; },
        here(on) { S.pop.to = on ? 1 : 0; if (on && S.pop.x < 0.2) S.pop.v = 6; if (!on) S.pop.set(0); },
        spots: () => [[X[who], SPECY[size]], [X[who], HATY[who][size] - 20]],
        state: () => ({ specs: specsOn, hat: hatOn, pose }),
        step(dt) {
          this.size();
          const want = POSES[pose]();
          hands.forEach((h, i) => { h.x.to = want[i][0]; h.y.to = want[i][1]; h.x.step(dt); h.y.step(dt); });
          for (const s of Object.values(S)) s.step(dt);
          const mine = singing === who;
          S.lean.to = mine ? 1.035 : 1;
          S.tilt.to = mine ? 3.2 * Math.sin(now / 330) : pose === 'cheer' || pose === 'wave' ? 5 * Math.sin(now / 200) : 1.2 * Math.sin(now / 1400 + (who === 'g' ? 0 : 2));
          S.look.to = mine ? 0 : singing ? (who === 'g' ? 1 : -1) : lookTo;
          const pop = Math.max(0, S.pop.x), br = 1 + 0.008 * Math.sin(now / 700 + (who === 'g' ? 0 : 1.3));
          for (const w of el.who) { w.setAttribute('transform', `translate(0 440) scale(${(pop * S.lean.x).toFixed(3)} ${(pop * S.lean.x * br).toFixed(3)}) translate(0 -440)`); w.style.visibility = pop < 0.03 ? 'hidden' : ''; }
          el.head.setAttribute('transform', `translate(0 ${n1(S.hop.x)}) rotate(${n1(S.tilt.x)} 0 285)`);
          const sp = Math.max(0, S.specs.x), ht = Math.max(0, S.hat.x);
          for (const e of [el.lens, el.specs]) { e.setAttribute('transform', `translate(0 ${n1(S.specY.x)}) scale(${sp.toFixed(3)})`); e.style.visibility = sp < 0.03 ? 'hidden' : ''; }
          el.hat.setAttribute('transform', `translate(0 ${n1(S.hatY.x)}) scale(${ht.toFixed(3)})`); el.hat.style.visibility = ht < 0.03 ? 'hidden' : '';
          // the eyes: bigger behind bigger lenses
          const k = specsOn ? Math.min(1, Math.max(0, sp / SPEC[size])) : 0;
          const es = 1 + (EYE[size] - 1) * k, ex = 17 + (EYEX[size] - 17) * k;
          el.eyes.forEach((e, i) => e.setAttribute('transform', `translate(${n1((i ? 1 : -1) * ex)} 237) scale(${es.toFixed(3)})`));
          const down = pose === 'lap' || pose === 'fold' ? 2 : 0;
          el.pupils.forEach((p) => p.setAttribute('transform', `translate(${n1(S.look.x * 3)} ${down})`));
          if (now > blinkAt + 150) blinkAt = now + 1800 + Math.random() * 3600;
          const shut = now > blinkAt;
          el.lids.forEach((l, i) => { l.style.display = shut || (now < wink && i === 1) ? '' : 'none'; });
          // the mouth: a smile, or singing along
          const o = mine ? 0.25 + 0.75 * Math.abs(Math.sin(now / 115) * Math.cos(now / 310)) : pose === 'cheer' || pose === 'wave' ? 0.7 : 0;
          const m = o > 0.12 ? `<path d="M-12 -3Q0 -6 12 -3Q11 ${n1(5 + 8 * o)} 0 ${n1(5 + 9 * o)}Q-11 ${n1(5 + 8 * o)} -12 -3Z" fill="#8c2f43" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>` : pose === 'kiss' && now - since < 420 ? `<circle r="5" fill="#d6455f" stroke="${INK}" stroke-width="3"/>` : `<path d="M-13 -3Q0 9 13 -3" fill="none" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"/>`;
          if (el.mouth._m !== m) { el.mouth._m = m; el.mouth.innerHTML = m; }
          for (const b of el.brows) b.setAttribute('transform', `translate(0 ${pose === 'glasses' || pose === 'cheer' ? -6 : 0})`);
          arm(0, -1); arm(1, 1);
        },
      };
    }
    const F = { g: folk('g'), p: folk('p') };

    // the cat
    const cat = { on: spring(0, 200, 13), specs: svg.querySelector('.catspecs'), hat: svg.querySelector('.cathat'), head: svg.querySelector('.cathead'), eyes: svg.querySelector('.cateyes'), tails: [...svg.querySelectorAll('.tail')], tilt: spring(0, 60, 12), blink: 2500 };
    const turns = { g: svg.querySelector('.turn.g'), p: svg.querySelector('.turn.p') };
    const shelf = [...svg.querySelectorAll('.size')];

    const me = {
      size(i) {
        const moved = i !== size; size = i;
        shelf.forEach((s, n) => s.classList.toggle('on', n === i));
        if (moved) for (const w of ['g', 'p']) for (const [x, y] of F[w].state().specs ? F[w].spots() : []) sparkle(x, y, 'star', 9, 1.3);
      },
      act(who, what) { F[who]?.act(what); },
      off() { for (const w of ['g', 'p']) { const st = F[w].state(); if (st.specs || st.hat) sparkle(X[w], 220, 'star', 10, 1.4); F[w].off(); } },
      here(on) { const came = on && !here; here = on; F.g.here(on); F.p.here(on); if (came) { sparkle(X.g, 300, 'star', 10, 1.6); sparkle(X.p, 300, 'star', 10, 1.6); } },
      sing(who) { singing = who; for (const w of ['g', 'p']) turns[w].classList.toggle('on', w === who); },
      look(x) { lookTo = x; },
      cat(on) { if (on && !cat.on.to) sparkle(650, 320, 'star', 10); cat.on.to = on ? 1 : 0; },
      sparkle,
      state: () => ({ size, singing, g: F.g.state(), p: F.p.state(), cat: !!cat.on.to }),
      step(ms) {
        let dt = Math.min(0.1, Math.max(0, (ms - (last || ms)) / 1000)); last = ms; now = ms;
        while (dt > 0) {
          const d = Math.min(dt, 1 / 90); dt -= d;
          if (dt > 0) { now = ms - dt * 1000; }
          F.g.step(d); F.p.step(d); cat.on.step(d); cat.tilt.step(d);
        }
        now = ms;
        cat.tilt.to = singing === 'g' ? -9 : singing === 'p' ? 9 : 3 * Math.sin(now / 900);
        cat.head.setAttribute('transform', `rotate(${n1(cat.tilt.x)} 0 -48)`);
        const c = Math.max(0, cat.on.x);
        cat.specs.setAttribute('transform', `translate(0 -68) scale(${(0.56 * c).toFixed(3)})`); cat.hat.setAttribute('transform', `translate(0 -91) scale(${(0.36 * c).toFixed(3)})`);
        cat.specs.style.visibility = cat.hat.style.visibility = c < 0.03 ? 'hidden' : '';
        if (now > cat.blink + 170) cat.blink = now + 2500 + Math.random() * 3000;
        cat.eyes.setAttribute('transform', now > cat.blink ? 'translate(0 -61) scale(1 .12)' : '');
        const w = 8 * Math.sin(now / 420), tail = `M30 -8C62 -10 ${n1(60 + w)} -52 ${n1(44 + w * 1.6)} ${n1(-52 + w * 0.3)}`;
        for (const t of cat.tails) t.setAttribute('d', tail);
        // the sparkles and hearts
        const pd = Math.min(0.1, (ms - (me._p || ms)) / 1000); me._p = ms;
        for (let i = parts.length - 1; i >= 0; i--) {
          const p = parts[i]; p.t += pd;
          if (p.t >= p.life) { p.el.remove(); parts.splice(i, 1); continue; }
          p.x += p.vx * pd; p.y += p.vy * pd; p.vx *= 1 - 1.6 * pd; if (!p.heart) p.vy *= 1 - 1.6 * pd;
          const f = p.t / p.life;
          p.el.setAttribute('transform', `translate(${n1(p.x + (p.heart ? 8 * Math.sin(p.t * 5 + p.s * 9) : 0))} ${n1(p.y)}) rotate(${p.heart ? 0 : n1(p.t * 160)}) scale(${(p.s * (p.heart ? 1.5 : 1) * Math.min(1, f * 6) * (1 - Math.max(0, f - 0.6) * 2.4)).toFixed(3)})`);
        }
      },
    };
    me.size(0);
    return me;
  };
})();
