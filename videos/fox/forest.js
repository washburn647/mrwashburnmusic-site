/* Talk to the Fox: the forest, drawn in SVG on a 1920 x 1080 stage.

   FoxForest.back()   sky, hills, trees, the meadow and its path (behind Kyle and the fox)
   FoxForest.front()  the big oak Kyle walks off behind, and the bush the fox hides in
   The gentle moving bits (leaves, fireflies, sunbeams, swaying tops) are CSS in player.css. */
(function (root) {
  'use strict';

  // a seeded random, so the forest is the same every time
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const f = (n) => n.toFixed(1);

  function pine(x, y, h, c1, c2) {
    const w = h * 0.42;
    let s = `<g class="sway" style="--d:${(5 + rnd() * 3).toFixed(1)}s;--a:${(0.6 + rnd() * 0.6).toFixed(2)}deg;transform-origin:${f(x)}px ${f(y)}px">`;
    s += `<rect x="${f(x - h * 0.03)}" y="${f(y - h * 0.18)}" width="${f(h * 0.06)}" height="${f(h * 0.2)}" fill="#5b3a26"/>`;
    for (let i = 0; i < 4; i++) {
      const top = y - h + i * h * 0.2;
      const bw = w * (0.45 + i * 0.2);
      const by = top + h * 0.34;
      s += `<path d="M${f(x)} ${f(top)} L${f(x + bw / 2)} ${f(by)} Q${f(x)} ${f(by + h * 0.05)} ${f(x - bw / 2)} ${f(by)} Z" fill="${i % 2 ? c2 : c1}"/>`;
    }
    return s + '</g>';
  }

  function roundTree(x, y, h, c1, c2, c3) {
    const r = h * 0.3;
    let s = `<g class="sway" style="--d:${(6 + rnd() * 3).toFixed(1)}s;--a:${(0.5 + rnd() * 0.5).toFixed(2)}deg;transform-origin:${f(x)}px ${f(y)}px">`;
    s += `<path d="M${f(x - h * 0.05)} ${f(y)} Q${f(x - h * 0.02)} ${f(y - h * 0.4)} ${f(x - h * 0.03)} ${f(y - h * 0.62)} L${f(x + h * 0.03)} ${f(y - h * 0.62)} Q${f(x + h * 0.02)} ${f(y - h * 0.4)} ${f(x + h * 0.05)} ${f(y)} Z" fill="#6b4529"/>`;
    const blobs = [[0, -0.72, 1], [-0.55, -0.6, 0.75], [0.55, -0.6, 0.78], [-0.3, -0.9, 0.7], [0.32, -0.92, 0.7], [0, -1.05, 0.6]];
    for (const [dx, dy, k] of blobs) s += `<circle cx="${f(x + dx * r)}" cy="${f(y + dy * h)}" r="${f(r * k)}" fill="${c1}"/>`;
    for (const [dx, dy, k] of blobs.slice(3)) s += `<circle cx="${f(x + dx * r - r * 0.12)}" cy="${f(y + dy * h - r * 0.12)}" r="${f(r * k * 0.62)}" fill="${c2}"/>`;
    s += `<circle cx="${f(x - r * 0.35)}" cy="${f(y - h * 0.98)}" r="${f(r * 0.22)}" fill="${c3}" opacity=".7"/>`;
    return s + '</g>';
  }

  function flower(x, y, c) {
    const st = `<path d="M${f(x)} ${f(y)} q-3 -14 0 -26" stroke="#3f8a3a" stroke-width="3" fill="none"/>`;
    let p = '';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      p += `<circle cx="${f(x + Math.cos(a) * 7)}" cy="${f(y - 28 + Math.sin(a) * 7)}" r="6" fill="${c}"/>`;
    }
    return st + p + `<circle cx="${f(x)}" cy="${f(y - 28)}" r="4.5" fill="#ffd23f"/>`;
  }

  function mushroom(x, y, s) {
    return `<g transform="translate(${f(x)} ${f(y)}) scale(${s})">
      <path d="M-9 0 Q-11 -22 -7 -30 L7 -30 Q11 -22 9 0 Z" fill="#f6ead2"/>
      <path d="M-30 -28 Q-28 -62 0 -64 Q28 -62 30 -28 Q0 -20 -30 -28 Z" fill="#e2453c"/>
      <circle cx="-13" cy="-44" r="5" fill="#fff"/><circle cx="6" cy="-52" r="4" fill="#fff"/><circle cx="17" cy="-37" r="4.5" fill="#fff"/><circle cx="-2" cy="-34" r="3" fill="#fff"/>
    </g>`;
  }

  function grassTuft(x, y, s, c) {
    return `<path d="M${f(x - 14 * s)} ${f(y)} Q${f(x - 10 * s)} ${f(y - 22 * s)} ${f(x - 18 * s)} ${f(y - 34 * s)} Q${f(x - 4 * s)} ${f(y - 20 * s)} ${f(x)} ${f(y - 40 * s)} Q${f(x + 4 * s)} ${f(y - 20 * s)} ${f(x + 18 * s)} ${f(y - 32 * s)} Q${f(x + 10 * s)} ${f(y - 18 * s)} ${f(x + 14 * s)} ${f(y)} Z" fill="${c}"/>`;
  }

  function fern(x, y, s, flip) {
    let d = '';
    for (let i = 0; i < 7; i++) {
      const t = i / 7;
      const px = 120 * t;
      const py = -150 * t + 60 * t * t;
      const l = 46 * (1 - t * 0.7);
      d += `<ellipse cx="${f(px)}" cy="${f(py)}" rx="${f(l)}" ry="${f(l * 0.28)}" transform="rotate(${f(-50 + t * 30)} ${f(px)} ${f(py)})"/>`;
      d += `<ellipse cx="${f(px)}" cy="${f(py)}" rx="${f(l)}" ry="${f(l * 0.28)}" transform="rotate(${f(30 + t * 30)} ${f(px)} ${f(py)})"/>`;
    }
    return `<g class="sway" style="--d:4.5s;--a:1.5deg;transform-origin:${f(x)}px ${f(y)}px"><g transform="translate(${f(x)} ${f(y)}) scale(${flip ? -s : s} ${s})" fill="#2f7d3b">${d}<path d="M0 0 Q60 -100 120 -150" stroke="#2a6a33" stroke-width="5" fill="none"/></g></g>`;
  }

  function back() {
    seed = 7;
    let s = `<svg class="forest back" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs>
  <linearGradient id="fx-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fc8f0"/><stop offset=".55" stop-color="#bfe6f2"/><stop offset="1" stop-color="#fff1c4"/></linearGradient>
  <radialGradient id="fx-sun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fffbe0"/><stop offset=".35" stop-color="#ffe789" stop-opacity=".9"/><stop offset="1" stop-color="#ffe789" stop-opacity="0"/></radialGradient>
  <linearGradient id="fx-meadow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fcf5a"/><stop offset=".5" stop-color="#6db546"/><stop offset="1" stop-color="#4f9a39"/></linearGradient>
  <linearGradient id="fx-path" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8cf98"/><stop offset="1" stop-color="#d4ae6c"/></linearGradient>
  <linearGradient id="fx-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff8d0" stop-opacity=".55"/><stop offset="1" stop-color="#fff8d0" stop-opacity="0"/></linearGradient>
</defs>
<rect width="1920" height="1080" fill="url(#fx-sky)"/>
<g class="sun"><circle cx="1500" cy="190" r="230" fill="url(#fx-sun)"/><circle cx="1500" cy="190" r="78" fill="#fff6c2"/></g>
<g class="clouds">
  <g class="cloud c1"><ellipse cx="300" cy="150" rx="110" ry="38" fill="#fff"/><ellipse cx="250" cy="130" rx="60" ry="42" fill="#fff"/><ellipse cx="340" cy="122" rx="70" ry="50" fill="#fff"/></g>
  <g class="cloud c2"><ellipse cx="1080" cy="110" rx="90" ry="30" fill="#fff" opacity=".9"/><ellipse cx="1050" cy="94" rx="50" ry="34" fill="#fff" opacity=".9"/><ellipse cx="1115" cy="90" rx="52" ry="36" fill="#fff" opacity=".9"/></g>
</g>
<path d="M0 520 Q200 420 420 480 T860 450 T1320 470 T1920 430 V700 H0 Z" fill="#a7cfd0"/>
<path d="M0 560 Q260 480 520 540 T1060 520 T1560 540 T1920 500 V720 H0 Z" fill="#8cbfab"/>`;
    // far pines
    for (let x = -30; x < 1960; x += 52 + rnd() * 40) s += pine(x, 640 + rnd() * 30, 150 + rnd() * 90, '#5d9a7e', '#6aa88a');
    s += '<path d="M0 640 Q480 600 960 625 T1920 610 V760 H0 Z" fill="#7dbb72"/>';
    // middle trees
    for (let x = -60; x < 1980; x += 120 + rnd() * 110) {
      if (rnd() < 0.45) s += pine(x, 720 + rnd() * 30, 260 + rnd() * 120, '#2f7d55', '#3b8f62');
      else s += roundTree(x, 730 + rnd() * 25, 280 + rnd() * 110, '#3f9a4c', '#57b45a', '#7fd06d');
    }
    // sunbeams
    s += `<g class="beams"><path d="M1380 0 L1520 0 L1180 1080 L900 1080 Z" fill="url(#fx-beam)"/><path d="M1600 0 L1680 0 L1500 1080 L1330 1080 Z" fill="url(#fx-beam)"/><path d="M1180 0 L1230 0 L820 1080 L700 1080 Z" fill="url(#fx-beam)" opacity=".7"/></g>`;
    // the meadow and its path
    s += `<path d="M0 760 Q480 720 960 745 T1920 735 V1080 H0 Z" fill="url(#fx-meadow)"/>
<path d="M1010 752 Q1080 760 1060 800 Q1010 880 1150 960 Q1260 1030 1240 1080 L1500 1080 Q1480 1010 1330 950 Q1170 880 1180 810 Q1190 770 1110 750 Z" fill="url(#fx-path)"/>
<g fill="#c9a160" opacity=".6"><ellipse cx="1210" cy="900" rx="16" ry="6"/><ellipse cx="1330" cy="1010" rx="22" ry="8"/><ellipse cx="1120" cy="820" rx="10" ry="4"/></g>`;
    // rocks, stumps, flowers, mushrooms, grass
    s += `<g transform="translate(-120 110)"><ellipse cx="1690" cy="900" rx="70" ry="38" fill="#9aa3a6"/><ellipse cx="1675" cy="888" rx="52" ry="24" fill="#b6bec0"/><ellipse cx="1760" cy="918" rx="38" ry="20" fill="#8c9598"/></g>
<g transform="translate(-130 0)"><path d="M1530 820 L1530 770 Q1580 755 1630 770 L1630 820 Q1580 836 1530 820 Z" fill="#8a5a36"/><ellipse cx="1580" cy="770" rx="50" ry="14" fill="#d9b17a"/><ellipse cx="1580" cy="770" rx="30" ry="8" fill="none" stroke="#b78a55" stroke-width="3"/></g>`;
    s += mushroom(1460, 900, 1) + mushroom(1500, 912, 0.7) + mushroom(250, 860, 0.8) + mushroom(1300, 1050, 1.2);
    const colors = ['#ff7eb6', '#ffffff', '#b58cff', '#ffcf3f', '#ff8a5c'];
    for (let i = 0; i < 26; i++) {
      const x = 40 + rnd() * 1840;
      const y = 790 + rnd() * 250;
      if (x > 1600 && x < 1840) continue; // the oak's roots
      s += flower(x, y, colors[i % colors.length]);
    }
    for (let i = 0; i < 40; i++) s += grassTuft(rnd() * 1920, 770 + rnd() * 310, 0.7 + rnd() * 0.8, rnd() < 0.5 ? '#4f9a39' : '#5fae45');
    // butterflies and fireflies
    s += `<g class="butterfly b1"><g class="flap"><path d="M0 0 C-22 -26 -34 -4 -20 8 C-30 18 -14 28 0 6 Z" fill="#ffa53b"/><path d="M0 0 C22 -26 34 -4 20 8 C30 18 14 28 0 6 Z" fill="#ffa53b"/></g><rect x="-2" y="-8" width="4" height="18" rx="2" fill="#3a2a20"/></g>
<g class="butterfly b2"><g class="flap"><path d="M0 0 C-22 -26 -34 -4 -20 8 C-30 18 -14 28 0 6 Z" fill="#7ec8ff"/><path d="M0 0 C22 -26 34 -4 20 8 C30 18 14 28 0 6 Z" fill="#7ec8ff"/></g><rect x="-2" y="-8" width="4" height="18" rx="2" fill="#3a2a20"/></g>`;
    s += '<g class="flies">';
    for (let i = 0; i < 14; i++) s += `<circle class="fly" cx="${f(rnd() * 1920)}" cy="${f(520 + rnd() * 420)}" r="${f(3 + rnd() * 3)}" style="--d:${(4 + rnd() * 5).toFixed(1)}s;--o:-${(rnd() * 6).toFixed(1)}s"/>`;
    s += '</g>';
    return s + '</svg>';
  }

  function front() {
    seed = 99;
    let s = `<svg class="forest front" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs>
  <linearGradient id="fx-bark" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a3620"/><stop offset=".45" stop-color="#7d4f2e"/><stop offset=".8" stop-color="#6a4126"/><stop offset="1" stop-color="#4b2d1a"/></linearGradient>
</defs>
<g class="oak" transform="translate(1110 0)">
  <path d="M520 1080 Q545 990 548 880 Q552 650 538 420 Q530 300 470 220 L560 250 Q600 300 610 360 Q640 290 720 250 L700 330 Q660 380 660 470 Q656 700 668 900 Q676 1000 720 1080 Z" fill="url(#fx-bark)"/>
  <path d="M560 1080 Q520 1040 470 1060 Q500 1030 540 1020 Z M690 1080 Q720 1030 770 1045 Q730 1050 712 1080 Z" fill="#5a3620"/>
  <path d="M575 520 Q590 600 580 700 M630 640 Q620 740 640 840 M598 860 Q590 930 605 990" stroke="#4b2d1a" stroke-width="7" fill="none" stroke-linecap="round" opacity=".7"/>
  <ellipse cx="606" cy="600" rx="22" ry="30" fill="#3e2414"/><ellipse cx="606" cy="606" rx="13" ry="20" fill="#24140b"/>
</g>
<g class="sway" style="--d:7s;--a:.6deg;transform-origin:1710px 300px"><g transform="translate(1110 -70)">
  <circle cx="900" cy="210" r="150" fill="#2b7f3e"/><circle cx="560" cy="290" r="120" fill="#2b7f3e"/><circle cx="740" cy="300" r="140" fill="#2f8a43"/>
  <circle cx="380" cy="120" r="210" fill="#2f8a43"/><circle cx="640" cy="60" r="220" fill="#358f47"/><circle cx="160" cy="40" r="200" fill="#2b7f3e"/><circle cx="860" cy="-10" r="180" fill="#2f8a43"/>
  <circle cx="470" cy="180" r="120" fill="#3fa052"/><circle cx="720" cy="150" r="110" fill="#45a857"/><circle cx="260" cy="170" r="110" fill="#3a9a4d"/>
  <circle cx="420" cy="120" r="60" fill="#5cbd63" opacity=".8"/><circle cx="700" cy="90" r="55" fill="#5cbd63" opacity=".8"/>
  <circle cx="780" cy="250" r="80" fill="#3fa052"/><circle cx="600" cy="260" r="65" fill="#3a9a4d"/><circle cx="800" cy="230" r="40" fill="#5cbd63" opacity=".8"/>
</g></g>
<g class="leaves">`;
    for (let i = 0; i < 9; i++) s += `<path class="leaf" d="M0 0 q10 -14 22 0 q-10 14 -22 0 Z" fill="${['#e9a23b', '#d9682b', '#9ccc4a'][i % 3]}" style="--x:${f(200 + rnd() * 1600)}px;--d:${(9 + rnd() * 7).toFixed(1)}s;--o:-${(rnd() * 14).toFixed(1)}s"/>`;
    s += '</g>';
    s += fern(30, 1090, 1.1, false) + fern(1890, 1090, 1.2, true) + fern(1780, 1095, 0.8, false);
    return s + '</svg>';
  }

  /* The bush the fox hides in: its back half (behind the fox) and front half (in front). */
  function bush(part) {
    seed = part === 'back' ? 31 : 37;
    const cs = part === 'back' ? ['#2f8a43', '#34924a'] : ['#3a9c4e', '#46ab59', '#57bd63'];
    let s = `<svg class="bush ${part}" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g class="sway" style="--d:5s;--a:.8deg;transform-origin:690px 1080px"><g transform="translate(-310 0)">`;
    const blobs = part === 'back'
      ? [[880, 930, 95], [1000, 900, 110], [1120, 930, 95], [940, 880, 80], [1060, 875, 85]]
      : [[800, 1010, 90], [900, 985, 100], [1010, 995, 105], [1120, 985, 100], [1210, 1015, 85], [860, 1060, 90], [1150, 1060, 90], [1000, 1060, 110]];
    blobs.forEach(([x, y, r], i) => { s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${cs[i % cs.length]}"/>`; });
    if (part === 'front') {
      for (let i = 0; i < 10; i++) {
        const x = 760 + rnd() * 480;
        const y = 940 + rnd() * 110;
        s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(9 + rnd() * 5)}" fill="${rnd() < 0.5 ? '#ff6b8b' : '#fff3a8'}"/>`;
      }
    }
    return s + '</g></g></svg>';
  }

  root.FoxForest = { back, front, bush };
})(typeof window !== 'undefined' ? window : globalThis);
