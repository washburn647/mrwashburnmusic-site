/* The trip: a drawn globe (land from Natural Earth, public domain, land.json) that turns from
   home to the chosen place and zooms in to it. For a place in space it zooms out instead,
   until the Earth is a dot.
   BuggyGlobe.create(el) -> { fly(place, ms) -> Promise (resolves when it's there), hide() }
   Uses d3-geo (vendor/) for the globe's projection. */
(function () {
  'use strict';
  const HOME = [-72.48, 43.3]; // Springfield, Vermont
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const lerp = (a, b, t) => a + (b - a) * t;

  let land = null;
  const landP = fetch('land.json').then((r) => r.json()).then((j) => { land = j; }).catch(() => {});

  function create(host) {
    const cv = document.createElement('canvas');
    cv.className = 'globe hide';
    host.append(cv);
    const g = cv.getContext('2d');
    const proj = d3.geoOrthographic().clipAngle(90).precision(0.3);
    const path = d3.geoPath(proj, g);
    const grat = d3.geoGraticule10();
    const stars = Array.from({ length: 140 }, () => [Math.random(), Math.random(), Math.random() * 1.4 + 0.3]);
    let run = 0;

    function size() {
      const r = cv.getBoundingClientRect();
      const k = Math.min(2, devicePixelRatio || 1);
      cv.width = Math.round(r.width * k);
      cv.height = Math.round(r.height * k);
      return { w: cv.width, h: cv.height };
    }

    function draw(w, h, rot, scale, pin) {
      const R = Math.min(w, h) * 0.42;
      g.fillStyle = '#0b1b33';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff';
      for (const [x, y, s] of stars) g.fillRect(x * w, y * h, s * w / 900, s * w / 900);
      proj.translate([w / 2, h / 2]).scale(R * scale).rotate(rot);
      // the glow round the Earth, then the sea, the lines, the land
      const r = R * scale;
      if (r < w * 3) {
        const glow = g.createRadialGradient(w / 2, h / 2, r * 0.95, w / 2, h / 2, r * 1.12);
        glow.addColorStop(0, 'rgba(140,200,255,.55)');
        glow.addColorStop(1, 'rgba(140,200,255,0)');
        g.fillStyle = glow;
        g.beginPath(); g.arc(w / 2, h / 2, r * 1.12, 0, 2 * Math.PI); g.fill();
      }
      g.beginPath(); path({ type: 'Sphere' });
      g.fillStyle = '#2f86d6'; g.fill();
      g.beginPath(); path(grat);
      g.strokeStyle = 'rgba(255,255,255,.13)'; g.lineWidth = Math.max(1, w / 1200); g.stroke();
      if (land) {
        g.beginPath(); path(land);
        g.fillStyle = '#7cc46a'; g.fill();
        g.strokeStyle = '#4f9a45'; g.lineWidth = Math.max(1, w / 900); g.stroke();
      }
      if (pin) {
        const p = proj(pin.at);
        if (p) {
          const s = w / 60 * pin.k;
          g.save();
          g.translate(p[0], p[1]);
          g.fillStyle = 'rgba(0,0,0,.25)';
          g.beginPath(); g.ellipse(0, 0, s * 0.45, s * 0.18, 0, 0, 2 * Math.PI); g.fill();
          g.fillStyle = '#e53935'; g.strokeStyle = '#fff'; g.lineWidth = s * 0.12;
          g.beginPath();
          g.moveTo(0, 0);
          g.bezierCurveTo(-s * 0.15, -s * 0.5, -s * 0.6, -s * 0.75, -s * 0.6, -s * 1.2);
          g.arc(0, -s * 1.2, s * 0.6, Math.PI, 0);
          g.bezierCurveTo(s * 0.6, -s * 0.75, s * 0.15, -s * 0.5, 0, 0);
          g.fill(); g.stroke();
          g.fillStyle = '#fff';
          g.beginPath(); g.arc(0, -s * 1.2, s * 0.22, 0, 2 * Math.PI); g.fill();
          g.restore();
        }
      }
    }

    async function fly(place, ms = 4200) {
      await Promise.race([landP, new Promise((r) => setTimeout(r, 1500))]);
      const my = ++run;
      cv.classList.remove('hide');
      const { w, h } = size();
      const from = [-HOME[0], -HOME[1], 0];
      const out = !!place.space;
      const to = out ? [-HOME[0] - 160, -10, 0] : [-place.lon, -place.lat, 0];
      // the shorter way round
      if (to[0] - from[0] > 180) to[0] -= 360;
      if (from[0] - to[0] > 180) to[0] += 360;
      const turn = out ? 0.15 : 0.55; // share of the time spent turning, before zooming
      const far = Math.abs(to[0] - from[0]) + Math.abs(to[1] - from[1]) > 40;
      return new Promise((resolve) => {
        const t0 = performance.now();
        (function f() {
          if (my !== run) return resolve(false);
          const t = Math.min(1, (performance.now() - t0) / ms);
          const a = ease(Math.min(1, t / (turn + 0.15)));
          const z = ease(clamp01((t - turn) / (1 - turn)));
          const rot = [lerp(from[0], to[0], a), lerp(from[1], to[1], a), 0];
          // turning, it backs off a little to show more of the world; then zooms right in
          const back = far ? 1 - 0.25 * Math.sin(Math.PI * Math.min(1, t / (turn + 0.15))) : 1;
          const scale = out ? back * lerp(1, 0.02, z) : back * lerp(1, 60, z * z);
          draw(w, h, rot, scale, out ? null : { at: [place.lon, place.lat], k: Math.min(1, t * 3) });
          if (t < 1) requestAnimationFrame(f);
          else resolve(true);
        })();
      });
    }
    const clamp01 = (x) => Math.max(0, Math.min(1, x));

    return {
      fly,
      hide() { run++; cv.classList.add('hide'); },
    };
  }

  window.BuggyGlobe = { create, HOME };
})();
