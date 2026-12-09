/* Shake and Freeze: Wiggles, the figure the students tap. Each body part is a group that turns
   about its own joint, so a part can shake on its own (and what hangs from it shakes along).

   const f = ShakeFigure.create(svg)   svg: an empty <svg viewBox="0 0 600 1000">
   f.mode('idle' | 'shake' | 'freeze' | 'wave'), f.part(id): the part that shakes
   f.light(id): glows a part (null: none). f.at(id): where a part is, in client pixels
   f.tick(now)   once a frame. Tapping a part calls f.onPick(id). */
(function (root) {
  'use strict';

  const PARTS = ['head', 'hair', 'eyes', 'ears', 'chin', 'arms', 'elbows', 'hands', 'fingers', 'thumbs', 'tummy', 'hips', 'behind', 'legs', 'knees', 'feet', 'toes', 'body'];
  const C = { line: '#2A2340', skin: '#F6C59E', skin2: '#E9A97F', hair: '#F2892B', shirt: '#25B3A1', shirt2: '#62D6C6', shorts: '#6E4BD3', shorts2: '#5638B0', cheek: '#FF8FA3' };
  const W = 7; // outline

  const rad = (d) => d * Math.PI / 180;
  const rot = ([x, y], d) => [x * Math.cos(rad(d)) - y * Math.sin(rad(d)), x * Math.sin(rad(d)) + y * Math.cos(rad(d))];
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
  const unit = ([x, y]) => { const l = Math.hypot(x, y); return [x / l, y / l]; };
  const f1 = (n) => +n.toFixed(1);
  const P = (p) => `${f1(p[0])} ${f1(p[1])}`;
  const limb = (a, b, w, fill) => `<path d="M${P(a)}L${P(b)}" stroke="${C.line}" stroke-width="${w + W * 2}" stroke-linecap="round"/><path d="M${P(a)}L${P(b)}" stroke="${fill}" stroke-width="${w}" stroke-linecap="round"/>`;
  const hit = (part, shape) => shape.replace('/>', ` class="hit" data-part="${part}"/>`);

  // ---- the left arm and leg (the right ones are these, mirrored)
  const S = [232, 340], E = [158, 452], Wr = [106, 556];
  const dir = unit([Wr[0] - E[0], Wr[1] - E[1]]);
  const H = add(Wr, dir, 26);
  function hand() {
    let fingers = '';
    for (const a of [-27, -9, 9, 27]) {
      const d = rot(dir, a);
      const b = add(H, d, 18), t = add(H, d, 48);
      fingers += limb(b, t, 15, C.skin);
    }
    const td = rot(dir, -92);
    const tb = add(H, td, 16), tt = add(H, td, 50);
    const fb = add(H, dir, 22);
    return `<g class="g-hand" data-pivot="${P(Wr)}">
      <g class="g-fingers" data-pivot="${P(fb)}">${fingers}</g>
      <g class="g-thumb" data-pivot="${P(tb)}">${limb(tb, tt, 16, C.skin)}${hit('thumbs', `<circle cx="${f1(tt[0] - td[0] * 8)}" cy="${f1(tt[1] - td[1] * 8)}" r="26"/>`)}</g>
      <circle cx="${f1(H[0])}" cy="${f1(H[1])}" r="31" fill="${C.skin}" stroke="${C.line}" stroke-width="${W}" data-part="hands"/>
      <circle cx="${f1(H[0])}" cy="${f1(H[1])}" r="31" fill="${C.skin}"/>
      ${hit('hands', `<circle cx="${f1(H[0])}" cy="${f1(H[1])}" r="34"/>`)}
      ${hit('fingers', `<circle cx="${f1(add(H, dir, 44)[0])}" cy="${f1(add(H, dir, 44)[1])}" r="30"/>`)}
    </g>`;
  }
  const arm = () => `<g class="g-arm" data-pivot="${P(S)}">
      ${limb(S, E, 40, C.skin)}
      ${limb(S, add(S, unit([E[0] - S[0], E[1] - S[1]]), 46), 50, C.shirt)}
      ${hit('arms', `<path d="M${P(add(S, [E[0] - S[0], E[1] - S[1]], 0.25))}L${P(add(S, [E[0] - S[0], E[1] - S[1]], 0.72))}" stroke-width="62"/>`)}
      <g class="g-elbow" data-pivot="${P(E)}">
        ${limb(E, Wr, 36, C.skin)}
        ${hit('arms', `<path d="M${P(add(E, [Wr[0] - E[0], Wr[1] - E[1]], 0.35))}L${P(add(E, [Wr[0] - E[0], Wr[1] - E[1]], 0.8))}" stroke-width="58"/>`)}
        ${hand()}
      </g>
      <circle cx="${E[0]}" cy="${E[1]}" r="9" fill="${C.skin2}"/>
      <circle class="ring elbows" cx="${E[0]}" cy="${E[1]}" r="30" fill="none" stroke="#FFE45C" stroke-width="10"/>
      ${hit('elbows', `<circle cx="${E[0]}" cy="${E[1]}" r="34"/>`)}
    </g>`;

  const Hp = [264, 640], K = [244, 772], A = [234, 890];
  const leg = () => `<g class="g-leg" data-pivot="${P(Hp)}">
      ${limb(Hp, K, 48, C.skin)}
      ${hit('legs', `<path d="M${P(add(Hp, [K[0] - Hp[0], K[1] - Hp[1]], 0.3))}L${P(add(Hp, [K[0] - Hp[0], K[1] - Hp[1]], 0.75))}" stroke-width="66"/>`)}
      <g class="g-knee" data-pivot="${P(K)}">
        ${limb(K, A, 44, C.skin)}
        ${hit('legs', `<path d="M${P(add(K, [A[0] - K[0], A[1] - K[1]], 0.35))}L${P(add(K, [A[0] - K[0], A[1] - K[1]], 0.75))}" stroke-width="62"/>`)}
        <g class="g-foot" data-pivot="${P(A)}">
          <ellipse cx="196" cy="914" rx="60" ry="29" fill="${C.skin}" stroke="${C.line}" stroke-width="${W}"/>
          ${hit('feet', '<ellipse cx="206" cy="914" rx="52" ry="36"/>')}
          <g class="g-toes" data-pivot="152 906">
            ${[[140, 904, 11], [146, 886, 10], [160, 875, 9], [176, 870, 8]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${C.skin}" stroke="${C.line}" stroke-width="5"/>`).join('')}
            ${hit('toes', '<circle cx="152" cy="890" r="30"/>')}
          </g>
        </g>
        <path d="M${K[0] - 16} ${K[1] - 4}q16 14 32 0" fill="none" stroke="${C.skin2}" stroke-width="6" stroke-linecap="round"/>
        <circle class="ring knees" cx="${K[0]}" cy="${K[1]}" r="32" fill="none" stroke="#FFE45C" stroke-width="10"/>
        ${hit('knees', `<circle cx="${K[0]}" cy="${K[1]}" r="36"/>`)}
      </g>
    </g>`;
  const mirror = (s, side) => `<g class="side-${side}" transform="translate(600 0) scale(-1 1)">${s}</g>`;

  function markup() {
    const face = `
      <g class="g-ear l" data-pivot="214 205"><circle cx="186" cy="205" r="31" fill="${C.skin}" stroke="${C.line}" stroke-width="${W}"/><circle cx="186" cy="205" r="14" fill="${C.skin2}"/>${hit('ears', '<circle cx="182" cy="205" r="38"/>')}</g>
      <g class="g-ear r" data-pivot="386 205"><circle cx="414" cy="205" r="31" fill="${C.skin}" stroke="${C.line}" stroke-width="${W}"/><circle cx="414" cy="205" r="14" fill="${C.skin2}"/>${hit('ears', '<circle cx="418" cy="205" r="38"/>')}</g>
      <circle cx="300" cy="195" r="114" fill="${C.skin}" stroke="${C.line}" stroke-width="${W}"/>
      ${hit('head', '<circle cx="300" cy="195" r="110"/>')}
      <g class="front">
        <circle cx="226" cy="236" r="19" fill="${C.cheek}" opacity=".55"/><circle cx="374" cy="236" r="19" fill="${C.cheek}" opacity=".55"/>
        <g class="g-eyes">
          <path d="M236 136q22-10 42-2M322 134q20-8 42 2" stroke="${C.line}" stroke-width="6" fill="none" stroke-linecap="round"/>
          <g class="g-lids">
            <ellipse cx="258" cy="184" rx="23" ry="26" fill="#fff" stroke="${C.line}" stroke-width="5"/><ellipse cx="342" cy="184" rx="23" ry="26" fill="#fff" stroke="${C.line}" stroke-width="5"/>
            <g class="g-pupils"><circle cx="259" cy="188" r="16" fill="${C.line}"/><circle cx="343" cy="188" r="16" fill="${C.line}"/><circle cx="265" cy="181" r="6" fill="#fff"/><circle cx="349" cy="181" r="6" fill="#fff"/><circle cx="254" cy="194" r="2.6" fill="#fff"/><circle cx="338" cy="194" r="2.6" fill="#fff"/></g>
          </g>
          ${hit('eyes', '<ellipse cx="300" cy="182" rx="80" ry="38"/>')}
        </g>
        <g class="g-chin" data-pivot="300 300">
          <path class="mouth" d="M268 240Q300 268 332 240" fill="none" stroke="${C.line}" stroke-width="6" stroke-linejoin="round"/>
          <path d="M286 292q14 7 28 0" stroke="${C.skin2}" stroke-width="6" fill="none" stroke-linecap="round"/>
          ${hit('chin', '<ellipse cx="300" cy="288" rx="52" ry="24"/>')}
        </g>
      </g>
      <g class="back hide"><path d="M188 200a112 112 0 0 1 224 0q4 70-30 104h-164q-34-34-30-104z" fill="${C.hair}" stroke="${C.line}" stroke-width="${W}"/></g>
      <g class="g-hair" data-pivot="300 96">
        <path d="M206 128q8-62 66-74q-18 24-4 40q12-46 64-48q-26 26-10 46q36-30 74 0q-34 2-42 26q46-10 62 34q-46-24-92-12q-60 10-118-12z" fill="${C.hair}" stroke="${C.line}" stroke-width="${W}" stroke-linejoin="round"/>
        ${hit('hair', '<ellipse cx="300" cy="86" rx="104" ry="50"/>')}
      </g>`;
    return `
    <defs>
      <filter id="glow" x="-40%" y="-40%" width="180%" height="180%"><feMorphology in="SourceAlpha" operator="dilate" radius="9" result="d"/><feGaussianBlur in="d" stdDeviation="8" result="b"/><feFlood flood-color="#FFE45C"/><feComposite in2="b" operator="in" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <linearGradient id="icecube" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E9FAFF" stop-opacity=".75"/><stop offset=".45" stop-color="#9ED9F7" stop-opacity=".42"/><stop offset="1" stop-color="#5BB8EC" stop-opacity=".55"/></linearGradient>
    </defs>
    <ellipse class="shadow" cx="300" cy="944" rx="210" ry="26" fill="#000" opacity=".22"/>
    <g class="g-all" data-pivot="300 940">
      <g class="g-pelvis" data-pivot="300 560">
        <g class="side-l">${leg()}</g>${mirror(leg(), 'r')}
        <path d="M222 548H378L396 670Q352 682 314 672L300 622L286 672Q248 682 204 670Z" fill="${C.shorts}" stroke="${C.line}" stroke-width="${W}" stroke-linejoin="round"/>
        <path class="seat hide" d="M300 572V640M300 640q-34 26-70 8M300 640q34 26 70 8" stroke="${C.line}" stroke-width="6" fill="none" stroke-linecap="round"/>
        <rect x="222" y="548" width="156" height="20" fill="${C.shorts2}"/>
        ${hit('behind', '<path d="M244 580H356L344 664H256Z"/>')}
        ${hit('hips', '<ellipse cx="214" cy="606" rx="40" ry="58"/>')}${hit('hips', '<ellipse cx="386" cy="606" rx="40" ry="58"/>')}
      </g>
      <g class="g-torso" data-pivot="300 560">
        <g class="side-l">${arm()}</g>${mirror(arm(), 'r')}
        <path d="M242 304Q300 290 358 304L394 340Q402 452 374 562H226Q198 452 206 340Z" fill="${C.shirt}" stroke="${C.line}" stroke-width="${W}" stroke-linejoin="round"/>
        <g class="g-tummy" data-pivot="300 474">
          <ellipse cx="300" cy="474" rx="74" ry="62" fill="${C.shirt2}"/>
          <path d="M292 488q8 8 16 0" stroke="${C.line}" stroke-width="5" fill="none" stroke-linecap="round"/>
          ${hit('tummy', '<ellipse cx="300" cy="470" rx="82" ry="72"/>')}
        </g>
        <g class="g-head" data-pivot="300 310">
          <rect x="276" y="282" width="48" height="36" fill="${C.skin}" stroke="${C.line}" stroke-width="${W}"/>
          ${face}
        </g>
      </g>
      <g class="ice hide" data-pivot="300 560"><rect x="-28" y="-6" width="656" height="986" rx="70" fill="url(#icecube)" stroke="#fff" stroke-width="10" stroke-opacity=".9"/><path d="M20 120q20-70 90-90M40 200V80M560 860q-10 60-70 80M590 760v120" stroke="#fff" stroke-width="14" stroke-linecap="round" opacity=".8" fill="none"/><g class="cracks" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" opacity="0"><path d="M300 -6l-40 160 60 90-50 140 40 120M628 420l-150 40-60-50-120 70M-28 650l170-40 70 60 90-20"/></g></g>
    </g>`;
  }

  const shake = (t, hz, amp, ph = 0) => amp * Math.sin((t * hz + ph) * Math.PI * 2);

  function create(svg) {
    svg.innerHTML = markup();
    const q = (s) => [...svg.querySelectorAll(s)];
    const G = (s) => q(s).map((el) => ({ el, p: el.dataset.pivot }));
    const g = {
      all: G('.g-all'), pelvis: G('.g-pelvis'), torso: G('.g-torso'), head: G('.g-head'), hair: G('.g-hair'),
      earL: G('.g-ear.l'), earR: G('.g-ear.r'), chin: G('.g-chin'), tummy: G('.g-tummy'),
      arm: G('.g-arm'), elbow: G('.g-elbow'), hand: G('.g-hand'), fingers: G('.g-fingers'), thumb: G('.g-thumb'),
      leg: G('.g-leg'), knee: G('.g-knee'), foot: G('.g-foot'), toes: G('.g-toes'), ice: G('.ice'),
    };
    const pupils = svg.querySelector('.g-pupils'), lids = svg.querySelector('.g-lids'), mouth = svg.querySelector('.mouth');
    const front = svg.querySelector('.front'), back = svg.querySelector('.back'), seat = svg.querySelector('.seat');
    const cracks = svg.querySelector('.cracks');
    const tummyEl = svg.querySelector('.g-tummy');

    let mode = 'idle', part = null, lit = null, frozenAt = 0, t0 = performance.now() / 1000, last = t0;
    let turn = 1; // 1: facing us, -1: showing the behind
    let iceK = 0, iceWant = 0, crack = 0;
    let blinkAt = t0 + 2;

    function set(list, tf) {
      list.forEach(({ el, p }, i) => {
        const s = typeof tf === 'function' ? tf(i, p) : tf;
        el.setAttribute('transform', s.replace(/@/g, p));
      });
    }
    const R = (deg) => `rotate(${f1(deg)} @)`;

    const me = {
      onPick: null,
      parts: PARTS,
      mode(m) {
        if (m === 'freeze' && mode !== 'freeze') { frozenAt = performance.now() / 1000; iceWant = 1; crack = 0; }
        if (m !== 'freeze' && mode === 'freeze') { iceWant = 0; crack = 1; }
        mode = m;
      },
      part(id) { part = id; },
      light(id) {
        lit = id;
        for (const el of q('.lit')) el.classList.remove('lit');
        if (!id) return;
        const sel = { head: '.g-head', hair: '.g-hair', eyes: '.g-lids', ears: '.g-ear', chin: '.g-chin', arms: '.g-arm', elbows: '.ring.elbows', hands: '.g-hand', fingers: '.g-fingers', thumbs: '.g-thumb', tummy: '.g-tummy', hips: '.g-pelvis', behind: '.g-pelvis', legs: '.g-leg', knees: '.ring.knees', feet: '.g-foot', toes: '.g-toes', body: '.g-all' }[id];
        for (const el of q(sel)) el.classList.add('lit');
      },
      /* where a part is on the page (its hit areas), for the label and the motion lines */
      at(id) {
        const els = q(`.hit[data-part="${id}"]`);
        if (!els.length || id === 'body') return svg.getBoundingClientRect();
        let r = null;
        for (const el of els) {
          const b = el.getBoundingClientRect();
          r = r ? { left: Math.min(r.left, b.left), top: Math.min(r.top, b.top), right: Math.max(r.right, b.right), bottom: Math.max(r.bottom, b.bottom) } : { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
        }
        return r;
      },
      tick(nowMs) {
        const now = nowMs / 1000;
        const dt = Math.min(0.1, now - last);
        last = now;
        const t = mode === 'freeze' ? frozenAt - t0 : now - t0;
        // the ice: in fast, out by cracking
        iceK += (iceWant - iceK) * (1 - Math.exp(-dt / (iceWant ? 0.09 : 0.16)));
        crack = Math.max(0, crack - dt * 2.2);
        const ice = g.ice[0].el;
        ice.classList.toggle('hide', iceK < 0.02);
        const s = 0.9 + iceK * 0.1;
        set(g.ice, `translate(@) scale(${s.toFixed(3)}) translate(-${g.ice[0].p.replace(' ', ' -')})`);
        ice.style.opacity = iceK.toFixed(3);
        cracks.setAttribute('opacity', (crack > 0 ? 1 : 0).toString());
        if (mode === 'freeze') return;

        // the turn round, for the behind
        const wantTurn = mode === 'shake' && part === 'behind' ? -1 : 1;
        turn += Math.sign(wantTurn - turn) * Math.min(Math.abs(wantTurn - turn), dt * 7);
        const away = turn < 0;
        front.classList.toggle('hide', away);
        back.classList.toggle('hide', !away);
        seat.classList.toggle('hide', !away);
        tummyEl.classList.toggle('hide', away);

        const on = mode === 'shake';
        const P0 = on ? part : null;
        const wig = (id) => P0 === id || P0 === 'body';
        const breathe = Math.sin(t * 1.6);
        const k = P0 === 'body' ? 0.6 : 1;

        // whole figure
        let bob = on ? 0 : breathe * 3;
        let allR = 0, allX = 0;
        if (P0 === 'body') { allR = shake(t, 7, 6); allX = shake(t, 5, 10, 0.3); bob += Math.abs(shake(t, 6, 18)); }
        if (P0 === 'knees') bob += 22 + shake(t, 5, 16);
        set(g.all, `translate(${f1(allX)} ${f1(-bob + (P0 === 'knees' ? 26 : 0))}) translate(@) scale(${turn.toFixed(3)} 1) translate(-${g.all[0].p.replace(' ', ' -')}) ${R(allR)}`);

        set(g.pelvis, () => {
          if (P0 === 'hips') return `translate(${f1(shake(t, 3.2, 20))} 0) ${R(shake(t, 3.2, 6))}`;
          if (P0 === 'behind') return `translate(${f1(shake(t, 3.4, 18))} 0) ${R(shake(t, 3.4, 8))}`;
          if (P0 === 'body') return R(shake(t, 6, 4, 0.5));
          return '';
        });
        set(g.torso, () => (wig('body') && P0 === 'body' ? R(shake(t, 6.5, 4)) : P0 === 'hips' || P0 === 'behind' ? R(shake(t, 3.2, -3)) : ''));
        set(g.head, R(wig('head') ? shake(t, 4.5, 16 * k) : on ? 0 : Math.sin(t * 0.7) * 3));
        set(g.hair, () => (wig('hair') ? `translate(${f1(shake(t, 7, 8))} ${f1(Math.abs(shake(t, 7, 10)))}) ${R(shake(t, 7, 9))}` : ''));
        set(g.earL, R(wig('ears') ? shake(t, 7, 22) : 0));
        set(g.earR, R(wig('ears') ? -shake(t, 7, 22) : 0));
        set(g.chin, () => (wig('chin') ? `translate(${f1(shake(t, 6, 9))} ${f1(Math.abs(shake(t, 6, 5)))})` : ''));
        mouth.setAttribute('d', on ? 'M268 238Q300 276 332 238Z' : 'M268 240Q300 268 332 240');
        mouth.setAttribute('fill', on ? '#B5374F' : 'none');
        set(g.tummy, () => (wig('tummy') ? `translate(@) scale(${(1 + shake(t, 7, 0.1)).toFixed(3)} ${(1 - shake(t, 7, 0.08)).toFixed(3)}) translate(-${g.tummy[0].p.replace(' ', ' -')})` : ''));
        // eyes: blinks, and looking round fast when they shake
        if (now > blinkAt + 0.14) blinkAt = now + 2 + Math.random() * 3;
        const blink = !on && now > blinkAt;
        const lidS = wig('eyes') ? (Math.sin(t * 9 * Math.PI) > 0.6 ? 0.15 : 1) : blink ? 0.12 : 1;
        lids.setAttribute('transform', `translate(300 182) scale(1 ${lidS}) translate(-300 -182)`);
        pupils.setAttribute('transform', wig('eyes') ? `translate(${f1(shake(t, 5, 10))} ${f1(shake(t, 3.3, 5))})` : '');

        // arms (both sides: the right is mirrored, so the same turns are its own way round)
        set(g.arm, (i) => {
          const ph = i * 0.5;
          if (wig('arms')) return R(45 + shake(t, 2.4, 45 * k, ph));
          if (wig('elbows')) return R(32 + shake(t, 3.2, 16));
          if (mode === 'wave' && i === 1) return R(58 + shake(t, 1.2, 4)); // upper arm out to the side
          if (P0 === 'hips' || P0 === 'behind') return R(-6);
          return R(on ? 8 : breathe * 2);
        });
        set(g.elbow, (i) => {
          if (wig('elbows')) return R(-100);
          if (wig('arms')) return R(-6 - Math.abs(shake(t, 2.4, 12, i * 0.5 + 0.25))); // a little bend, never backwards
          if (mode === 'wave' && i === 1) return R(88 + shake(t, 2.2, 16)); // forearm up, waving, the way an elbow bends
          if (P0 === 'hips' || P0 === 'behind') return R(-78);
          return R(0);
        });
        set(g.hand, (i) => R(wig('hands') ? shake(t, 4.5, 32, i * 0.5) : 0));
        set(g.fingers, (i) => R(wig('fingers') ? shake(t, 6, 16, i * 0.3) : 0));
        set(g.thumb, (i) => R(wig('thumbs') ? shake(t, 5, 28, i * 0.5) : 0));
        // legs
        set(g.leg, (i) => R(wig('legs') ? shake(t, 2.6, 16 * k, i * 0.5) : P0 === 'knees' ? 14 + shake(t, 5, 4, i * 0.5) : 0)); // knees: out, as in a bounce
        set(g.knee, (i) => R(P0 === 'knees' ? -26 - shake(t, 5, 6, i * 0.5) : wig('legs') ? -4 - Math.abs(shake(t, 2.6, 8, i * 0.5 + 0.2)) : 0)); // the shin comes back under: knees bend the human way
        set(g.foot, (i) => R(wig('feet') ? shake(t, 4.5, 18, i * 0.5) : P0 === 'knees' ? 12 : 0));
        set(g.toes, (i) => R(wig('toes') ? shake(t, 6, 22, i * 0.5) : 0));
      },
    };
    svg.addEventListener('pointerdown', (e) => {
      const el = e.target.closest?.('[data-part]');
      if (el && me.onPick) { e.preventDefault(); me.onPick(el.dataset.part); }
    });
    return me;
  }

  root.ShakeFigure = { create, PARTS };
})(typeof window !== 'undefined' ? window : globalThis);
