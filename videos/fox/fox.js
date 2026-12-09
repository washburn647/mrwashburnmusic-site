/* Talk to the Fox: the fox, drawn in SVG and moved every frame.

   const fox = FoxFox.create(layer)   layer: an <svg> on the 1920 x 1080 stage
   fox.place(x, y, scale)   where his feet are; he hops there
   fox.set(mood)            'hidden' (down in the bush), 'peek', 'idle', 'watch' (looks at Kyle and
                            nods along), 'sing', 'listen', 'nudge' (can't hear you: ear cupped,
                            a "?"), 'happy' (jumps, stars), 'copy' (shakes his head, "your own
                            tune!"), 'wave' (bye)
   fox.tick(now, { mouth, level })   mouth: 0-1 while he sings; level: 0-1, the mic, while he listens
   fox.head()               where his head is on the stage, for effects */
(function (root) {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const ORANGE = '#f07a26';
  const DEEP = '#d65d16';
  const CREAM = '#fff6e6';
  const DARK = '#3b2417';

  const ART = `
<g class="fx-tail"><path d="M70 -40 C190 -40 250 -150 205 -250 C185 -300 140 -300 150 -250 C165 -180 120 -110 50 -100 Z" fill="${ORANGE}"/>
  <path d="M205 -250 C185 -300 140 -300 150 -250 C152 -238 160 -226 172 -222 C190 -240 200 -246 205 -250 Z" fill="${CREAM}"/></g>
<g class="fx-body">
  <ellipse cx="60" cy="-55" rx="70" ry="58" fill="${DEEP}"/>
  <path d="M-95 -20 C-110 -150 -70 -240 0 -250 C70 -240 110 -150 95 -20 C60 0 -60 0 -95 -20 Z" fill="${ORANGE}"/>
  <path d="M-48 -40 C-62 -130 -40 -210 0 -222 C40 -210 62 -130 48 -40 C25 -28 -25 -28 -48 -40 Z" fill="${CREAM}"/>
  <path d="M-52 -10 L-50 -120 L-20 -120 L-18 -10 Z" fill="${ORANGE}"/>
  <ellipse cx="-36" cy="-8" rx="26" ry="14" fill="${DARK}"/>
  <g class="fx-arm"><path d="M0 0 C-6 60 -4 120 2 160 L30 160 C34 120 32 60 28 0 Z" fill="${ORANGE}"/><path d="M2 120 L30 120 L30 160 L2 160 Z" fill="${DARK}"/><ellipse cx="16" cy="164" rx="24" ry="14" fill="${DARK}"/></g>
</g>
<g class="fx-head">
  <g class="fx-ear l"><path d="M-30 -60 L-92 -190 L-118 -40 Z" fill="${ORANGE}"/><path d="M-50 -70 L-90 -160 L-104 -56 Z" fill="#ffc9b0"/><path d="M-92 -190 L-81 -150 L-112 -150 Z" fill="${DARK}"/></g>
  <g class="fx-ear r"><path d="M30 -60 L92 -190 L118 -40 Z" fill="${ORANGE}"/><path d="M50 -70 L90 -160 L104 -56 Z" fill="#ffc9b0"/><path d="M92 -190 L81 -150 L112 -150 Z" fill="${DARK}"/></g>
  <path d="M-130 -10 C-140 -90 -80 -120 0 -120 C80 -120 140 -90 130 -10 C150 10 120 30 100 26 C70 70 30 84 0 84 C-30 84 -70 70 -100 26 C-120 30 -150 10 -130 -10 Z" fill="${ORANGE}"/>
  <path d="M-110 6 C-80 0 -40 10 0 34 C40 10 80 0 110 6 C90 50 50 80 0 82 C-50 80 -90 50 -110 6 Z" fill="${CREAM}"/>
  <ellipse class="fx-blush" cx="-76" cy="26" rx="20" ry="11" fill="#ff8f9a" opacity=".55"/><ellipse class="fx-blush" cx="76" cy="26" rx="20" ry="11" fill="#ff8f9a" opacity=".55"/>
  <g class="fx-eyes">
    <g class="fx-eye l"><g class="fx-lid"><ellipse cx="-48" cy="-20" rx="20" ry="25" fill="${DARK}"/><g class="fx-pupil"><circle cx="-41" cy="-29" r="7.5" fill="#fff"/><circle cx="-54" cy="-10" r="3.5" fill="#fff"/></g></g></g>
    <g class="fx-eye r"><g class="fx-lid"><ellipse cx="48" cy="-20" rx="20" ry="25" fill="${DARK}"/><g class="fx-pupil"><circle cx="55" cy="-29" r="7.5" fill="#fff"/><circle cx="42" cy="-10" r="3.5" fill="#fff"/></g></g></g>
  </g>
  <g class="fx-joy" opacity="0"><path d="M-70 -18 Q-48 -46 -26 -18" stroke="${DARK}" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M26 -18 Q48 -46 70 -18" stroke="${DARK}" stroke-width="9" fill="none" stroke-linecap="round"/></g>
  <g class="fx-brows" opacity="0"><path d="M-72 -62 L-28 -50" stroke="${DARK}" stroke-width="8" stroke-linecap="round"/><path d="M72 -62 L28 -50" stroke="${DARK}" stroke-width="8" stroke-linecap="round"/></g>
  <path d="M-14 24 Q0 16 14 24 Q14 36 0 40 Q-14 36 -14 24 Z" fill="${DARK}"/>
  <ellipse cx="-4" cy="25" rx="5" ry="3" fill="#fff" opacity=".6"/>
  <path class="fx-smile" d="M-22 46 Q-11 58 0 48 Q11 58 22 46" stroke="${DARK}" stroke-width="5" fill="none" stroke-linecap="round"/>
  <g class="fx-mouth"><ellipse cx="0" cy="56" rx="17" ry="14" fill="#7a1f24"/><ellipse class="fx-tongue" cx="0" cy="64" rx="10" ry="6" fill="#ff7b8a"/></g>
</g>
<g class="fx-paw"><path d="M0 0 C-6 60 -4 120 2 160 L30 160 C34 120 32 60 28 0 Z" fill="${ORANGE}"/><path d="M2 120 L30 120 L30 160 L2 160 Z" fill="${DARK}"/><ellipse cx="16" cy="164" rx="24" ry="14" fill="${DARK}"/></g>`;

  function create(layer) {
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'fox');
    const inner = document.createElementNS(NS, 'g');
    inner.innerHTML = ART;
    g.append(inner);
    layer.append(g);
    const q = (s) => inner.querySelector(s);
    const P = {
      tail: q('.fx-tail'), body: q('.fx-body'), head: q('.fx-head'), arm: q('.fx-arm'), paw: q('.fx-paw'),
      earL: q('.fx-ear.l'), earR: q('.fx-ear.r'), lids: [...inner.querySelectorAll('.fx-lid')], pupils: [...inner.querySelectorAll('.fx-pupil')],
      eyes: q('.fx-eyes'), joy: q('.fx-joy'), brows: q('.fx-brows'), smile: q('.fx-smile'), mouth: q('.fx-mouth'),
    };
    // where he is: x, y of his feet, size; hops between places
    const at = { x: 1000, y: 1000, s: 1 };
    let from = { ...at };
    let to = { ...at };
    let hopT0 = 0;
    let hopDur = 0;
    let mood = 'hidden';
    let moodT0 = 0;
    let rise = 0; // 0: down in the bush, 1: up
    let blinkAt = 0;
    let last = performance.now();
    const headAt = { x: 1000, y: 700, s: 1 };
    const sm = { headR: 0, headY: 0, paw: 0, earL: 0, earR: 0, look: 0, mouth: 0, joy: 0, brows: 0 };

    const fox = {
      place(x, y, s = to.s, hop = true) {
        from = { ...at };
        to = { x, y, s };
        hopT0 = performance.now();
        hopDur = hop ? 650 : 0;
        if (!hop) Object.assign(at, to);
      },
      set(m) {
        if (m === mood) return;
        mood = m;
        moodT0 = performance.now();
      },
      get mood() { return mood; },
      /* the middle of his head on the stage, and his size */
      head: () => ({ ...headAt }),
      tick(now, { mouth = 0, level = 0 } = {}) {
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        const t = now / 1000;
        const mt = (now - moodT0) / 1000;
        // where: a hop is an arc
        let hy = 0;
        if (hopDur && now - hopT0 < hopDur) {
          const k = (now - hopT0) / hopDur;
          const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
          at.x = from.x + (to.x - from.x) * e;
          at.y = from.y + (to.y - from.y) * e;
          at.s = from.s + (to.s - from.s) * e;
          hy = -Math.sin(k * Math.PI) * 140 * at.s;
        } else Object.assign(at, to);

        // up out of the bush, or down into it
        const wantRise = mood === 'hidden' ? 0 : mood === 'peek' ? 0.55 : 1;
        rise += (wantRise - rise) * (1 - Math.exp(-dt / (wantRise > rise ? 0.12 : 0.2)));

        // the mood's pose
        let headR = Math.sin(t * 1.3) * 3;
        let headY = 0;
        let paw = 0; // 0 down, 1 up at his ear
        let earL = 0;
        let earR = 0;
        let look = 0; // -1 to Kyle (left), 0 at you
        let tail = Math.sin(t * 2.2) * 6;
        let jump = 0;
        let joy = 0;
        let brows = 0;
        let mo = 0;
        let bob = Math.sin(t * 2.4) * 3; // breathing
        if (mood === 'watch') {
          look = -1;
          headR = -6 + Math.sin(t * 3.1) * 4;
          headY = Math.max(0, Math.sin(t * 3.1)) * 6;
          tail = Math.sin(t * 3) * 9;
        } else if (mood === 'peek') {
          look = -1;
          headR = -10;
        } else if (mood === 'sing') {
          mo = mouth;
          headR = Math.sin(t * 2.6) * 8;
          headY = -mouth * 10;
          earL = earR = mouth * 6;
          tail = Math.sin(t * 4) * 12;
        } else if (mood === 'listen' || mood === 'nudge') {
          paw = 1;
          headR = mood === 'nudge' ? 16 + Math.sin(t * 2) * 3 : 10 + level * 6;
          earL = -4;
          earR = 12 + level * 14;
          tail = Math.sin(t * (2 + level * 6)) * (6 + level * 14);
          joy = 0;
        } else if (mood === 'happy') {
          joy = 1;
          mo = 0.6 + 0.3 * Math.sin(t * 12);
          jump = Math.abs(Math.sin(mt * 6.5)) * 70 * Math.max(0, 1 - mt / 2.4);
          headR = Math.sin(t * 9) * 8;
          tail = Math.sin(t * 16) * 22;
          earL = earR = Math.sin(t * 10) * 8;
        } else if (mood === 'copy') {
          brows = 1;
          headR = Math.sin(mt * 11) * 14 * Math.max(0.2, 1 - mt / 2);
          tail = Math.sin(t * 3) * 5;
          paw = 0.55 + Math.sin(mt * 9) * 0.12;
        } else if (mood === 'wave') {
          joy = 0.6;
          mo = 0.35;
          paw = 1.25 + Math.sin(t * 9) * 0.18;
          tail = Math.sin(t * 6) * 16;
        }

        const glide = (k) => 1 - Math.exp(-dt / k);
        sm.headR += (headR - sm.headR) * glide(0.08);
        sm.headY += (headY - sm.headY) * glide(0.08);
        sm.paw += (paw - sm.paw) * glide(0.1);
        sm.earL += (earL - sm.earL) * glide(0.08);
        sm.earR += (earR - sm.earR) * glide(0.08);
        sm.look += (look - sm.look) * glide(0.15);
        sm.mouth += (mo - sm.mouth) * glide(0.04);
        sm.joy += (joy - sm.joy) * glide(0.1);
        sm.brows += (brows - sm.brows) * glide(0.1);

        // blink now and then
        if (now > blinkAt + 4000 + Math.random() * 3000) blinkAt = now;
        const bk = now - blinkAt < 140 ? 0.1 : 1;

        const sink = (1 - rise) * 330;
        headAt.x = at.x;
        headAt.y = at.y + hy - jump * at.s + sink * at.s - 262 * at.s;
        headAt.s = at.s;
        g.setAttribute('transform', `translate(${at.x.toFixed(1)} ${(at.y + hy - jump * at.s + sink * at.s).toFixed(1)}) scale(${at.s.toFixed(3)})`);
        P.body.setAttribute('transform', `translate(0 ${bob.toFixed(1)})`);
        P.tail.setAttribute('transform', `rotate(${tail.toFixed(1)} 60 -60)`);
        P.head.setAttribute('transform', `translate(${(sm.look * 10).toFixed(1)} ${(-262 + bob + sm.headY).toFixed(1)}) rotate(${sm.headR.toFixed(1)})`);
        P.earL.setAttribute('transform', `rotate(${sm.earL.toFixed(1)} -70 -60)`);
        P.earR.setAttribute('transform', `rotate(${sm.earR.toFixed(1)} 70 -60)`);
        // the near front leg: down, or up with the paw cupped at his ear (listening), or waving
        const pr = -sm.paw * 168;
        P.paw.setAttribute('transform', `translate(${(18 + 52 * Math.min(1, sm.paw)).toFixed(1)} ${(-170 + bob).toFixed(1)}) rotate(${pr.toFixed(1)} 14 0)`);
        P.arm.setAttribute('transform', 'translate(-50 -170)');
        for (const l of P.lids) l.setAttribute('transform', `translate(0 ${(-20 * (1 - bk)).toFixed(1)}) scale(1 ${bk})`);
        for (const p of P.pupils) p.setAttribute('transform', `translate(${(sm.look * 6).toFixed(1)} 0)`);
        P.eyes.setAttribute('opacity', (1 - sm.joy).toFixed(2));
        P.joy.setAttribute('opacity', sm.joy.toFixed(2));
        P.brows.setAttribute('opacity', sm.brows.toFixed(2));
        const open = Math.max(0, Math.min(1, sm.mouth));
        P.mouth.setAttribute('transform', `translate(0 46) scale(${(0.7 + open * 0.5).toFixed(2)} ${Math.max(0.01, open * 1.25).toFixed(2)}) translate(0 -46)`);
        P.mouth.setAttribute('opacity', open > 0.04 ? '1' : '0');
        P.smile.setAttribute('opacity', open > 0.04 ? '0' : '1');
      },
    };
    return fox;
  }

  root.FoxFox = { create };
})(typeof window !== 'undefined' ? window : globalThis);
