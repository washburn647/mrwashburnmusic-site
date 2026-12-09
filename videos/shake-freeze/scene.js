/* Shake and Freeze: the dance floor, and the freeze. While they shake, the floor lights up and the
   spotlights swing; on Freeze it all stops, frost grows in from the edges and snow falls.

   const s = ShakeScene.create(sceneSvg, fxSvg)   both viewBox="0 0 1920 1080"
   s.mode('calm' | 'shake' | 'freeze' | 'big')    'big': the ending's freeze, all over
   s.lines(rect)   motion lines round a part ({left, top, right, bottom} in stage units), or null
   s.tick(now)     once a frame */
(function (root) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const TILE = ['#FF5DA2', '#FFD23F', '#3DDCF5', '#8BE04E', '#B07CFF', '#FF8A3D'];
  const f1 = (n) => +n.toFixed(1);

  function floor() {
    // a dance floor in perspective: rows of tiles from the wall (y 760) to the front (y 1080)
    const rows = [760, 800, 850, 912, 990, 1080];
    let s = '';
    let n = 0;
    for (let r = 0; r < rows.length - 1; r++) {
      const y0 = rows[r], y1 = rows[r + 1];
      const w0 = 1500 + (y0 - 760) * 4.2, w1 = 1500 + (y1 - 760) * 4.2;
      const cols = 12;
      for (let c = 0; c < cols; c++) {
        const xa0 = 960 - w0 / 2 + (w0 / cols) * c, xb0 = xa0 + w0 / cols;
        const xa1 = 960 - w1 / 2 + (w1 / cols) * c, xb1 = xa1 + w1 / cols;
        const col = TILE[(r * 5 + c * 7) % TILE.length];
        s += `<path class="tile" data-i="${n++}" d="M${f1(xa0)} ${y0}L${f1(xb0)} ${y0}L${f1(xb1)} ${y1}L${f1(xa1)} ${y1}Z" fill="${col}" stroke="#1C1238" stroke-width="5"/>`;
      }
    }
    return s;
  }
  function bunting() {
    let s = '<path d="M-20 40Q480 150 980 40Q1460 150 1940 40" stroke="#F6F0FF" stroke-width="4" fill="none" opacity=".8"/>';
    for (let i = 0; i < 20; i++) {
      const x = i * 100 + 10;
      const u = x < 980 ? (x + 20) / 1000 : (x - 980) / 960;
      const y = 40 + 220 * u * (1 - u);
      s += `<path d="M${x - 30} ${f1(y - 2)}L${x + 30} ${f1(y + 2)}L${x} ${f1(y + 62)}Z" fill="${TILE[i % TILE.length]}" stroke="#1C1238" stroke-width="4" stroke-linejoin="round"/>`;
    }
    return s;
  }
  function crystal(x, y, size, a) {
    let s = `<g transform="translate(${x} ${y}) rotate(${a}) scale(${size})">`;
    for (let k = 0; k < 6; k++) s += `<g transform="rotate(${k * 60})"><path d="M0 0V-60M0-22l-13-13M0-22l13-13M0-42l-10-10M0-42l10-10" stroke="#fff" stroke-width="5" stroke-linecap="round"/></g>`;
    return s + '</g>';
  }
  function frost() {
    let s = '';
    const spots = [[60, 60, 1.6, 10], [210, 40, 0.9, 30], [40, 230, 1.0, 5], [1860, 70, 1.5, 20], [1720, 40, 0.8, 0], [1880, 250, 0.9, 40], [70, 1010, 1.4, 15], [260, 1050, 0.8, 0], [1850, 1000, 1.5, 25], [1660, 1050, 0.9, 10], [960, 30, 0.8, 0], [520, 30, 0.7, 20], [1380, 30, 0.7, 30], [30, 560, 0.8, 0], [1890, 560, 0.8, 10]];
    for (const [x, y, k, a] of spots) s += crystal(x, y, k, a);
    return s;
  }

  function create(scene, fx) {
    scene.innerHTML = `
      <defs>
        <radialGradient id="wall" cx=".5" cy=".35" r=".8"><stop offset="0" stop-color="#6B3FC4"/><stop offset=".6" stop-color="#3A2183"/><stop offset="1" stop-color="#1E1250"/></radialGradient>
        <radialGradient id="spot" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
        <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
        <radialGradient id="ball" cx=".38" cy=".35" r=".7"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#C9D3E8"/><stop offset="1" stop-color="#6E7A99"/></radialGradient>
        <pattern id="mirrors" width="18" height="18" patternUnits="userSpaceOnUse"><rect width="18" height="18" fill="none" stroke="#5B6585" stroke-width="2"/></pattern>
      </defs>
      <rect width="1920" height="1080" fill="url(#wall)"/>
      <g class="beams" opacity=".0">
        <path class="beam b0" d="M1640 140L1100 1080H1480Z" fill="url(#beam)"/>
        <path class="beam b1" d="M1640 140L1900 1080H2300Z" fill="url(#beam)"/>
        <path class="beam b2" d="M1640 140L300 1080H700Z" fill="url(#beam)"/>
      </g>
      <g class="dots">${Array.from({ length: 26 }, (_, i) => `<circle cx="${(i * 397) % 1920}" cy="${120 + ((i * 211) % 600)}" r="${6 + (i % 4) * 3}" fill="${TILE[i % TILE.length]}" opacity=".5"/>`).join('')}</g>
      <g class="bunting">${bunting()}</g>
      <rect x="0" y="752" width="1920" height="12" fill="#140B30"/>
      <g class="floor">${floor()}</g>
      <rect class="floorshade" x="0" y="760" width="1920" height="320" fill="#120A2C" opacity=".35"/>
      <g class="disco" transform="translate(1640 0)">
        <path d="M0 0V60" stroke="#ddd" stroke-width="4"/>
        <g class="ballspin"><circle cx="0" cy="128" r="68" fill="url(#ball)" stroke="#1C1238" stroke-width="5"/><circle cx="0" cy="128" r="66" fill="url(#mirrors)" opacity=".6"/></g>
        <path class="glint" d="M-26 96l6-16 6 16 16 6-16 6-6 16-6-16-16-6z" fill="#fff"/>
      </g>`;
    fx.innerHTML = `
      <defs>
        <radialGradient id="frostg" cx=".5" cy=".5" r=".75"><stop offset=".45" stop-color="#E8F8FF" stop-opacity="0"/><stop offset=".85" stop-color="#CDEFFF" stop-opacity=".55"/><stop offset="1" stop-color="#F4FCFF" stop-opacity=".9"/></radialGradient>
      </defs>
      <g class="lines" fill="none" stroke="#FFF6A8" stroke-width="12" stroke-linecap="round"></g>
      <g class="frost" opacity="0"><rect width="1920" height="1080" fill="url(#frostg)"/><rect class="tint" width="1920" height="1080" fill="#7CC8FF" opacity=".16"/>${frost()}</g>
      <g class="snow"></g>`;
    const tiles = [...scene.querySelectorAll('.tile')];
    const beams = scene.querySelector('.beams');
    const beamEls = [...scene.querySelectorAll('.beam')];
    const dots = scene.querySelector('.dots');
    const shade = scene.querySelector('.floorshade');
    const glint = scene.querySelector('.glint');
    const frostG = fx.querySelector('.frost');
    const snowG = fx.querySelector('.snow');
    const linesG = fx.querySelector('.lines');

    let mode = 'calm', fr = 0, beat = 0, last = performance.now() / 1000, lineRect = null;
    const flakes = [];
    function flake(top) {
      const el = document.createElementNS(NS, 'text');
      el.textContent = '❄';
      el.setAttribute('fill', '#fff');
      snowG.append(el);
      flakes.push({ el, x: Math.random() * 1920, y: top ? -40 - Math.random() * 300 : Math.random() * 1080, v: 70 + Math.random() * 90, s: 24 + Math.random() * 40, w: Math.random() * 6, life: 0 });
    }

    return {
      mode(m) {
        if ((m === 'freeze' || m === 'big') && mode !== m) for (let i = 0; i < (m === 'big' ? 60 : 26); i++) flake(true);
        mode = m;
      },
      lines(r) { lineRect = r; },
      tick(nowMs) {
        const now = nowMs / 1000;
        const dt = Math.min(0.1, now - last);
        last = now;
        const cold = mode === 'freeze' || mode === 'big';
        const want = mode === 'big' ? 1 : mode === 'freeze' ? 0.85 : 0;
        fr += (want - fr) * (1 - Math.exp(-dt / (cold ? 0.18 : 0.35)));
        frostG.setAttribute('opacity', fr.toFixed(3));
        const lively = mode === 'shake';
        beams.setAttribute('opacity', (lively ? 0.9 : cold ? 0 : 0.35).toString());
        if (!cold) {
          beat += dt * (lively ? 6 : 1);
          beamEls.forEach((b, i) => b.setAttribute('transform', `rotate(${f1(Math.sin(beat * 0.5 + i * 2) * (lively ? 16 : 6))} 1640 140)`));
          glint.setAttribute('opacity', (0.5 + 0.5 * Math.sin(beat * 2.1)).toFixed(2));
          dots.setAttribute('transform', `translate(${f1(Math.sin(beat * 0.3) * 40)} ${f1(Math.cos(beat * 0.4) * 14)})`);
          const step = Math.floor(beat * (lively ? 1.4 : 0.5));
          tiles.forEach((t, i) => { t.style.opacity = ((i * 7 + step * 5) % 9 < (lively ? 4 : 2)) ? '1' : '.45'; });
          shade.setAttribute('opacity', lively ? '.1' : '.35');
        }
        // snow
        for (let i = flakes.length - 1; i >= 0; i--) {
          const f = flakes[i];
          f.life += dt;
          f.y += f.v * dt;
          const gone = f.y > 1120 || (!cold && f.life > 0.3);
          if (gone) { f.el.remove(); flakes.splice(i, 1); continue; }
          f.el.setAttribute('x', f1(f.x + Math.sin(f.life * 1.5 + f.w) * 24));
          f.el.setAttribute('y', f1(f.y));
          f.el.setAttribute('font-size', f1(f.s));
          f.el.setAttribute('opacity', cold ? '.95' : '.4');
        }
        if (cold && flakes.length < (mode === 'big' ? 70 : 30) && Math.random() < dt * 14) flake(true);
        // motion lines round the shaking part
        if (lineRect && mode === 'shake') {
          const { left: l, top: t, right: r, bottom: b } = lineRect;
          const cy = (t + b) / 2, h = Math.max(50, (b - t) * 0.7), j = Math.sin(now * 40) * 8, pad = 26;
          const arcs = [];
          for (const k of [0, 1]) {
            const o = pad + k * 30 + j;
            arcs.push(`M${f1(l - o)} ${f1(cy - h / 2 + k * 10)}q${f1(-22 - k * 6)} ${f1(h / 2 - k * 10)} 0 ${f1(h - k * 20)}`);
            arcs.push(`M${f1(r + o)} ${f1(cy - h / 2 + k * 10)}q${f1(22 + k * 6)} ${f1(h / 2 - k * 10)} 0 ${f1(h - k * 20)}`);
          }
          linesG.innerHTML = `<path d="${arcs.join('')}"/>`;
        } else if (linesG.firstChild) linesG.replaceChildren();
      },
    };
  }
  root.ShakeScene = { create };
})(typeof window !== 'undefined' ? window : globalThis);
