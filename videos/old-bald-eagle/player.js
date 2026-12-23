'use strict';
/* Old Bald Eagle: hatching, adding and a freeze game, up in the nest. The intro (the nest shows
   what Kyle explains), then "Old bald eagle sail around" while the old one sails round and off.
   Then round by round: one to four of the twelve eggs crack, and the students tap any of them to
   hatch (▶ when they've done enough; all of them, and it goes on by itself); Kyle asks how many
   are flying now, with the sum and three numbers to pick from (a wrong one counts the eagles for
   them, and they try again); and he sings that many. The sun goes down as they hatch. When all
   twelve are flying his banjo plays, its parts shuffled (band.js), and stops at random: the
   eagles freeze, but one to three wiggle, and a tap sends those back to the nest. All home, or
   Finish, or End (any time): the outro, and they fly away. */
(function () {
  const S = window.OLD_BALD_EAGLE, A = window.OldBaldEagleArt, $ = (s) => document.getElementById(s);
  const stage = $('stage'), LEAD = 0.05, N = 12;
  const B = { play: $('play'), skip: $('skip'), end: $('end'), again: $('again'), go: $('go'), finish: $('finish') };
  const show = (el, on = true) => el.classList.toggle('hide', !on);
  const some = (a) => a[Math.floor(Math.random() * a.length)];
  const between = (a, b) => a + Math.random() * (b - a);

  // sizes: 1em = 1% of the stage's width
  function fit() { stage.style.fontSize = (stage.getBoundingClientRect().width / 100) + 'px'; }
  addEventListener('resize', fit); fit();

  // ---- the scene
  $('far').innerHTML = A.skies() + `<div id="moon">${A.MOON}</div><div id="sun">${A.SUN}</div><div class="cloud c1">${A.CLOUD}</div><div class="cloud c2">${A.CLOUD}</div>` + A.land();
  $('branch').innerHTML = A.branch(); $('nestback').innerHTML = A.nestBack(); $('nestfront').innerHTML = A.nestFront();
  $('hand').innerHTML = A.HAND;
  const daylight = (p) => stage.style.setProperty('--p', p.toFixed(3));

  // ---- the eggs (two rows of six) and the eagle in each
  const SPOT = Array.from({ length: N }, (_, i) => (i < 6 ? [44.8 + i * 8.6, 38.6] : [40.8 + (i - 6) * 8.6, 44]));
  const CX = 63, CY = 17, RX = 27, RY = 10.4; // the circle they sail round
  // places evenly spaced along it (an ellipse, so by length, not by angle)
  const ROUND = (() => {
    const n = 720, at = [0]; let px = RX, py = 0;
    for (let i = 1; i <= n; i++) { const a = (i / n) * 2 * Math.PI, x = RX * Math.cos(a), y = RY * Math.sin(a); at.push(at[i - 1] + Math.hypot(x - px, y - py)); px = x; py = y; }
    return (u) => { // u: 0 to 1 round it -> the angle
      const want = (((u % 1) + 1) % 1) * at[n]; let lo = 0, hi = n;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (at[m] <= want) lo = m; else hi = m; }
      return ((lo + (want - at[lo]) / (at[hi] - at[lo])) / n) * 2 * Math.PI;
    };
  })();
  const birds = Array.from({ length: N }, (_, i) => {
    const egg = document.createElement('button');
    egg.className = 'egg'; egg.innerHTML = A.egg(i);
    egg.style.left = SPOT[i][0] + 'em'; egg.style.top = SPOT[i][1] + 'em';
    $('eggs').append(egg);
    const el = document.createElement('button');
    el.className = 'bird hide'; el.innerHTML = `<div class="in">${A.fly(i)}</div><b></b>`;
    el.querySelectorAll('.wing').forEach((w) => { w.style.animationDelay = `-${(i * 0.37) % 2.1}s`; });
    $('birds').append(el);
    const b = { i, egg, el, state: 'egg', u: 0, t: 0, x: 0, y: 0, face: 1 };
    egg.addEventListener('pointerdown', (e) => { e.preventDefault(); tapEgg(b); });
    egg.onclick = (e) => { if (!e.detail) tapEgg(b); }; // (a keyboard's)
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); tapBird(b); });
    el.onclick = (e) => { if (!e.detail) tapBird(b); };
    return b;
  });
  const old = document.createElement('div');
  old.id = 'oldone'; old.className = 'bird hide'; old.innerHTML = `<div class="in">${A.old()}</div>`;
  $('birds').append(old);

  // a bird is an 'egg', 'crack' (ready), 'open' (hatching), 'up' (flying), 'down' (on its way back), 'home' or 'away'
  let ring = []; // the ones flying, in their order round the circle
  function dress(b) {
    const s = b.state;
    b.egg.className = 'egg' + (s === 'egg' ? '' : s === 'crack' ? ' crack' : s === 'open' ? ' open peep' : s === 'home' ? ' open home' : ' open');
    b.egg.setAttribute('aria-label', s === 'crack' ? 'Hatch this egg' : s === 'home' ? 'Eagle in the nest' : 'Egg');
    b.el.classList.toggle('hide', !(s === 'up' || s === 'down' || s === 'away'));
    b.el.classList.toggle('up', s === 'up');
    b.el.setAttribute('aria-label', 'Eagle');
    b.el.classList.remove('wig', 'hint', 'new', 'lit');
  }
  function set(b, s) { b.state = s; dress(b); }
  function reset() {
    ring = []; still = false; stage.classList.remove('still', 'freeze', 'asking');
    for (const b of birds) { b.job = null; set(b, 'egg'); }
    old.classList.add('hide'); oldFly = null;
    daylight(0);
  }
  const flying = () => ring.length;
  const cracked = () => birds.filter((b) => b.state === 'crack');

  function hatch(b, quick) {
    set(b, 'open');
    sfx.crack(); bits(SPOT[b.i][0], SPOT[b.i][1] - 1, 7, ['#fff7e6', A.COLORS[b.i]]);
    later(() => { sfx.peep(b.i); }, 260);
    later(() => { if (b.state === 'open') takeOff(b); }, quick ? 500 : 950);
  }
  function takeOff(b) {
    b.t = 0; b.x = SPOT[b.i][0]; b.y = SPOT[b.i][1] - 4;
    // it joins in the biggest gap, near the bottom of the circle, where the nest is
    ring.push(b);
    b.u = ring.length > 1 ? ring[ring.length - 2].u - 1 / ring.length : 0.25;
    set(b, 'up'); b.el.classList.add('quick');
    sfx.whoosh(1);
    later(() => b.el.classList.remove('quick'), 1500);
  }
  function sendHome(b) {
    ring = ring.filter((x) => x !== b);
    set(b, 'down'); b.t = 0; b.from = [b.x, b.y]; b.el.classList.add('quick');
    bits(b.x, b.y, 8, ['#ffe45c', '#fff', A.COLORS[b.i]]);
    sfx.whoosh(-1);
    later(() => { if (b.state !== 'down') return; set(b, 'home'); sfx.peep(b.i, true); }, 1150);
  }

  // ---- every frame: where each eagle is
  let still = false, lap = 0, speed = 1 / 17, oldFly = null;
  const ease = (t) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));
  function place(el, x, y, face, tilt, size) { el.style.setProperty('--f', face < 0 ? -1 : 1); el.style.transform = `translate(${x.toFixed(2)}em, ${y.toFixed(2)}em) rotate(${tilt.toFixed(1)}deg) scale(${(face * size).toFixed(3)}, ${size.toFixed(3)})`; }
  function onRing(u, seed, time) {
    const a = ROUND(u), s = Math.sin(a), c = Math.cos(a);
    return { x: CX + RX * c, y: CY + RY * s + Math.sin(time * 1.9 + seed * 1.7) * 0.45, face: Math.max(-1, Math.min(1, -s * 14)) || 0.35, tilt: 0, size: 0.93 + 0.11 * s, z: Math.round(10 + 8 * s) };
  }
  let clock = 0;
  function fly(dt) {
    if (!still) {
      clock += dt; lap = (lap + dt * speed) % 1;
      const n = ring.length;
      ring.forEach((b, k) => {
        // each to its place, evenly round: slide there from wherever it is
        if (k === 0) b.u += dt * speed;
        else {
          const want = ring[0].u - k / n; let d = want - b.u; d -= Math.round(d);
          b.u += dt * speed + d * Math.min(1, dt * 1.6);
        }
        b.t = Math.min(1, b.t + dt / 1.4);
        const p = onRing(b.u, b.i, clock), e = ease(b.t);
        const x0 = SPOT[b.i][0], y0 = SPOT[b.i][1] - 4;
        b.x = x0 + (p.x - x0) * e; b.y = y0 + (p.y - y0) * e - Math.sin(e * Math.PI) * 3;
        b.face = e < 1 ? (p.x < x0 ? -1 : 1) * (1 - e) + p.face * e : p.face;
        if (Math.abs(b.face) < 0.35) b.face = b.face < 0 ? -0.35 : 0.35;
        place(b.el, b.x, b.y, b.face, e < 1 ? -14 * (1 - e) * Math.sign(b.face) : 0, p.size);
        b.el.style.zIndex = p.z;
      });
    }
    for (const b of birds) {
      if (b.state === 'down') { // back to its shell (also while the rest are frozen)
        b.t = Math.min(1, b.t + dt / 1.15); const e = ease(b.t), x1 = SPOT[b.i][0], y1 = SPOT[b.i][1] - 2;
        const x = b.from[0] + (x1 - b.from[0]) * e, y = b.from[1] + (y1 - b.from[1]) * e - Math.sin(e * Math.PI) * 4;
        place(b.el, x, y, x1 < b.from[0] ? -1 : 1, 0, 1 - 0.15 * e); b.el.style.zIndex = 30;
      } else if (b.state === 'away') { // off into the night
        b.t += dt / 2.2; const e = Math.max(0, b.t) ** 2;
        place(b.el, b.from[0] + e * 95, b.from[1] - e * 26 - Math.sin(ease(b.t) * Math.PI) * 3, 1, -12, 1);
      }
    }
    if (oldFly) {
      oldFly.t += dt; const T = oldFly.t / oldFly.dur;
      if (T >= 1) { old.classList.add('hide'); oldFly = null; } else {
        const [x, y, face, size] = oldFly.path(T);
        place(old, x, y, Math.abs(face) < 0.18 ? 0.18 * (Math.sign(face) || 1) : face, 0, size);
      }
    }
  }
  function oldGoes(dur, path) { oldFly = { t: 0, dur, path }; old.classList.remove('hide'); }
  // in from the right, once round, and off into the sunset, smaller and smaller
  const SAIL = (T) => {
    const u = -0.02 - 0.02 + T * 1.34, p = onRing(u, 0, 0), i = ease(T / 0.14), o = ease((T - 0.78) / 0.22);
    const x = 114 + (p.x - 114) * i, y = 8 + (p.y - 8) * i;
    return [x + (74 - x) * o, y + (25 - y) * o, i < 1 && T < 0.1 ? -1 : p.face, (0.95 + 0.12 * Math.sin(ROUND(u))) * (1 - 0.85 * o)];
  };
  const PASS = (T) => [30 + T * 88, 13 - Math.sin(T * Math.PI) * 5, 1, 0.9];
  const LEADS = (T) => [-12 + T * 135, 26 - T * 22, 1, 1.05];

  // ---- bits of shell, sparkles
  function bits(x, y, n, colors) {
    for (let i = 0; i < n; i++) {
      const d = document.createElement('div'), a = Math.random() * 2 * Math.PI, r = between(4, 8);
      d.className = 'bit';
      d.innerHTML = `<svg viewBox="0 0 20 20"><path d="M3 5l8-3 7 7-6 9-8-4z" fill="${colors[i % colors.length]}" stroke="#3a2438" stroke-width="1.600" stroke-linejoin="round"/></svg>`;
      d.style.cssText = `--x:${x}em;--y:${y}em;--dx:${(Math.cos(a) * r).toFixed(1)}em;--dy:${(Math.sin(a) * r - 2).toFixed(1)}em;--r:${Math.round(between(-300, 300))}deg`;
      stage.append(d); setTimeout(() => d.remove(), 950);
    }
  }

  // ---- sound: Kyle's clips go through Web Audio (so iPads' volume slider reaches them), and
  // the little sounds are made there. Made on Play (browsers start sound only then).
  let ac = null;
  const CANVOL = (() => { const a = document.createElement('audio'); a.volume = 0.5; return a.volume === 0.5; })();
  function attach(v) {
    if (!ac || v._g) return;
    try { const g = ac.createGain(); ac.createMediaElementSource(v).connect(g).connect(ac.destination); v._g = g; } catch (e) { v._g = null; }
  }
  function tone(f0, f1, len, vol, type = 'sine', at = 0) {
    if (!ac) return;
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + 0.02);
  }
  let hiss = null;
  function noise(f0, f1, len, vol, q = 1, at = 0) {
    if (!ac) return;
    if (!hiss) { hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = hiss; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.03, len / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(ac.destination); s.start(t); s.stop(t + len + 0.02);
  }
  const SCALE = [392, 440, 493.9, 587.3, 659.3, 784, 880, 987.8, 1174.7, 1318.5, 1568, 1760]; // G, like his banjo
  const sfx = {
    tick() { noise(2600, 1800, 0.05, 0.22, 3); noise(3000, 2000, 0.05, 0.16, 3, 0.11); },
    crack() { noise(2400, 900, 0.12, 0.5, 1.2); noise(3200, 1500, 0.08, 0.35, 2, 0.06); tone(300, 620, 0.12, 0.12, 'triangle', 0.05); },
    peep(i, low) { const f = (low ? 1200 : 1900) + (i % 5) * 90; tone(f, f * 1.35, 0.09, 0.08); tone(f * 1.1, f * 1.5, 0.11, 0.08, 'sine', 0.12); },
    whoosh(up) { noise(up > 0 ? 400 : 1500, up > 0 ? 1500 : 350, 0.45, 0.22, 0.9); if (up < 0) tone(900, 330, 0.5, 0.07); },
    count(k) { tone(SCALE[k], SCALE[k], 0.5, 0.16, 'triangle'); },
    right() { [0, 2, 3, 5, 7].forEach((k, j) => tone(SCALE[k], SCALE[k], 0.55, 0.13, 'triangle', j * 0.08)); },
    wrong() { tone(260, 200, 0.22, 0.14, 'triangle'); },
    stuck() { tone(2100, 1900, 0.12, 0.05); },
  };

  // ---- Kyle. There are 34 clips, and a video for each made his picture jump: they all loaded and
  // held a decoder at once. So a few videos take turns: a clip gets one when it's next (warm) or on,
  // from whichever clip was used longest ago. The waiting loop keeps two of its own. A clip that can't
  // play keeps time on a clock instead, so the game still goes on (Kyle just isn't there).
  const canvas = $('kyle').appendChild(document.createElement('canvas')), kyle = window.ShakeKyle.create(canvas);
  const was = $('kyle').appendChild(document.createElement('canvas'));
  was.className = 'was';
  // from clip to clip the last picture of him fades off the new one, so he doesn't blink across
  function dissolve() {
    if (was.width !== canvas.width || was.height !== canvas.height) { was.width = canvas.width; was.height = canvas.height; }
    const c = was.getContext('2d');
    c.clearRect(0, 0, was.width, was.height); c.drawImage(canvas, 0, 0);
    was.classList.remove('go'); void was.offsetWidth; was.classList.add('go');
  }
  const videos = [];
  let used = 0;
  function video(muted) {
    const v = document.createElement('video');
    v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.muted = muted;
    v.addEventListener('error', () => v._clip?.fail());
    $('vids').append(v); videos.push(v);
    return v;
  }
  const TALK = [0, 1, 2, 3].map(() => video(false)), PLAYING = [0, 1, 2].map(() => video(true));
  function Clip(name, spec, silent) {
    const loops = spec.last != null, vids = loops ? [video(false), video(false)] : [];
    let vi = 0, fakeAt = null, on = false;
    const load = (v) => { v._clip = me; v.src = spec.file; };
    // a video for this clip, if it hasn't one
    function take() {
      if (!loops && !vids.length) {
        const v = (silent ? PLAYING : TALK).filter((x) => !x._clip || x._clip !== cur).sort((a, b) => (a._used || 0) - (b._used || 0))[0];
        v._clip?.drop();
        load(v); vids.push(v);
      }
      for (const v of vids) v._used = ++used;
    }
    const fake = () => { if (on && !fakeAt) fakeAt = { at: vids[vi].currentTime || 0, t0: performance.now() }; };
    const me = {
      name, spec, vids,
      fail() { fake(); },
      drop() { on = false; fakeAt = null; vids.length = 0; },
      video: () => (fakeAt ? null : vids[vi]),
      t() {
        if (!fakeAt) return vids.length ? vids[vi].currentTime : 0;
        const t = fakeAt.at + (performance.now() - fakeAt.t0) / 1000;
        return loops && t > spec.last ? spec.first + ((t - spec.first) % (spec.last - spec.first)) : t;
      },
      over: () => !loops && (me.t() >= spec.dur - LEAD || (!fakeAt && vids[0].ended)),
      start(at = 0) {
        take(); vi = 0; fakeAt = null; on = true;
        const v = vids[0];
        if (!silent) for (const x of vids) attach(x);
        if (Math.abs(v.currentTime - at) > 0.03) v.currentTime = at;
        if (loops && Math.abs(vids[1].currentTime - spec.first) > 0.03) vids[1].currentTime = spec.first;
        if (CANVOL) v.volume = 1;
        if (v.error) fake(); else v.play()?.catch((e) => { if (e?.name !== 'AbortError') fake(); });
      },
      stop() { on = false; fakeAt = null; for (const v of vids) { v.pause(); v.playbackRate = 1; } },
      hold() { for (const v of vids) v.pause(); },
      wake() { const v = vids[vi]; if (v && on && !fakeAt && v.paused && !v.ended) v.play()?.catch(() => {}); },
      // the loop's two videos take turns: at its end the other one, ready at its start, plays on
      tick() {
        if (!loops || fakeAt || vids[vi].paused) return;
        const v = vids[vi];
        if (v.currentTime < spec.last - 0.02 && !v.ended) return;
        vids[1 - vi].play()?.catch(() => {});
        v.pause(); vi = 1 - vi;
        setTimeout(() => { if (vids[vi] !== v) v.currentTime = spec.first; }, 60);
      },
      // keep up with the music: a nudge if it's a little out, a jump if it's far out
      follow(t) {
        const v = vids[0];
        if (fakeAt || v.error || v.readyState < 1) return;
        const d = v.currentTime - t;
        if (Math.abs(d) > 0.3) { if (!v.seeking) v.currentTime = Math.min(spec.dur, t + 0.05); v.playbackRate = 1; }
        else v.playbackRate = Math.abs(d) > 0.05 ? Math.max(0.85, Math.min(1.15, 1 - d)) : 1;
        if (v.paused && !v.ended && t < spec.dur - 0.1) v.play()?.catch(() => {});
      },
      warm: take,
    };
    if (loops) vids.forEach(load);
    return me;
  }
  let cur = null, onOver = null;
  const C = { intro: Clip('intro', S.intro), wait: Clip('wait', S.wait), all: Clip('all', S.all), outro: Clip('outro', S.outro) };
  const V = S.verses.map((s, i) => Clip('v' + i, s));
  const HATCH = S.hatch.map((s, i) => Clip('hatch' + (i + 1), s)), ASK = S.ask.map((s, i) => Clip('ask' + (i + 1), s));
  const M = S.music.clips.map((s, i) => Clip('m' + i, s, true));
  const band = window.OldBaldEagleBand.create(S.music.parts);

  function play(clip, then) {
    dissolve();
    if (cur && cur !== clip) cur.stop();
    cur = clip; onOver = then || null;
    clip.start(0);
  }
  // his different ways of saying it: all of them before any comes again
  // (peek: the one that's next, to have it ready)
  function liner(clips) {
    let bag = [];
    const peek = () => { if (!bag.length) bag = clips.slice().sort(() => Math.random() - 0.5); return bag.at(-1); };
    return { peek, next() { const c = peek(); bag.pop(); return c; } };
  }
  const hatchLines = liner(HATCH), askLines = liner(ASK);

  // ---- things that happen in a while; all called off when the game moves on
  let mode = 'cover', timers = [];
  function later(f, ms) { const t = setTimeout(() => { timers = timers.filter((x) => x !== t); f(); }, ms); timers.push(t); return t; }
  function callOff() { timers.forEach(clearTimeout); timers = []; }

  // ---- 1. a verse: that many eagles (none: the old one)
  function verse(n) {
    mode = 'verse'; stage.dataset.mode = mode;
    show($('sum'), false); show($('picks'), false); show(B.go, false);
    stage.classList.remove('asking');
    birds.forEach((b) => b.el.classList.remove('new', 'lit'));
    speed = 1 / 14;
    if (n) { $('num').innerHTML = `<span>${n}</span>`; $('num').classList.add('on'); } else oldGoes(S.verses[0].dur - 0.3, SAIL);
    play(V[n], () => {
      $('num').classList.remove('on');
      if (n >= N) hatchedAll(); else hatching();
    });
    if (n < N) { hatchLines.peek().warm(); askLines.peek().warm(); } else C.all.warm();
  }

  // ---- 2. hatching: one to four are ready (any left from last time stay ready)
  let before = 0, asked = false, settled = 0;
  function crackSome() {
    const ready = cracked(), whole = birds.filter((b) => b.state === 'egg');
    let n = Math.min(1 + Math.floor(Math.random() * 4), ready.length + whole.length) - ready.length;
    while (n-- > 0) { const b = whole.splice(Math.floor(Math.random() * whole.length), 1)[0]; set(b, 'crack'); }
    sfx.tick();
  }
  function hatching() {
    mode = 'hatch'; stage.dataset.mode = mode; before = flying(); asked = false; settled = 0; speed = 1 / 20;
    crackSome();
    askHatch();
  }
  let sinceTap = 0;
  function askHatch() { sinceTap = 0; play(hatchLines.next(), () => { sinceTap = 0; play(C.wait); }); hatchLines.peek().warm(); askLines.peek().warm(); }
  function tapEgg(b) {
    if (mode !== 'hatch' || asked || b.state !== 'crack') return;
    sinceTap = 0; b.egg.classList.remove('call');
    hatch(b);
    if (cracked().length) show(B.go);
    else { show(B.go, false); asked = true; }
  }
  function doneHatching() {
    if (mode !== 'hatch' || asked || birds.every((b) => b.state === 'egg' || b.state === 'crack')) return;
    asked = true; show(B.go, false);
  }
  function hatchTick(dt) {
    sinceTap += dt;
    const opening = birds.some((b) => b.state === 'open'), none = flying() === before && !opening;
    // enough hatched: on to the sum, once they're all flying and he's finished what he's saying
    if (asked && !opening) settled += dt;
    if (asked && settled > 1.1 && cur === C.wait) { adding(); return; }
    if (cur !== C.wait || asked) return;
    birds.forEach((b) => b.egg.classList.toggle('call', b.state === 'crack' && none && sinceTap > 4));
    if (none && sinceTap > 11) askHatch();
  }

  // ---- 3. how many now?
  let answer = 0, wrongs = 0, cheered = 0;
  function choices(n, add) {
    const near = [n - 1, n + 1, n - 2, n + 2, n - 3, n + 3].filter((k) => k >= 1 && k <= N);
    const other = add > 0 && n - add >= 1 ? n - add : null; // the number from before: the likeliest slip
    const two = other && Math.random() < 0.5 ? [other, ...near.filter((k) => k !== other)].slice(0, 2) : near.slice(0, 2);
    return [n, ...two].sort((a, b) => a - b);
  }
  const heads = (n) => `<i style="--c:${n > 4 ? Math.ceil(n / 2) : Math.max(1, n)};--w:${n > 8 ? 2.1 : 2.5}em">${A.HEAD.repeat(n)}</i>`;
  function adding() {
    mode = 'ask'; stage.dataset.mode = mode; wrongs = 0; sinceTap = 0;
    answer = flying(); const add = answer - before;
    birds.forEach((b) => b.egg.classList.remove('call'));
    show(B.go, false);
    ring.forEach((b, k) => b.el.classList.toggle('new', k >= before));
    const sum = $('sum'); sum.className = '';
    sum.setAttribute('aria-label', `${before} plus ${add}`);
    sum.innerHTML = `<div class="n a"><u>${before}</u>${heads(before)}</div><div class="op">+</div><div class="n b"><u>${add}</u>${heads(add)}</div><div class="op">=</div><div class="n q"><u>?</u></div>`;
    $('picks').innerHTML = '';
    for (const k of choices(answer, add)) {
      const b = document.createElement('button');
      b.innerHTML = `<span>${k}</span>`; b.dataset.n = k; b.setAttribute('aria-label', String(k));
      b.onclick = () => pick(k, b);
      $('picks').append(b);
    }
    show($('picks'));
    stage.classList.add('asking');
    askMany(); V[answer].warm();
  }
  function askMany() { play(askLines.next(), () => { sinceTap = 0; play(C.wait); }); }
  function pick(k, b) {
    if (mode !== 'ask') return;
    sinceTap = 0;
    if (k !== answer) {
      b.classList.add('no'); wrongs++; sfx.wrong();
      countThem();
      if (wrongs > 1) $('picks').querySelector(`[data-n="${answer}"]`).classList.add('hint');
      return;
    }
    mode = 'right'; stage.dataset.mode = mode; cheered = 0;
    stopCount(); sfx.right();
    b.classList.add('yes');
    $('sum').classList.add('right'); $('sum').querySelector('.q u').textContent = k;
    bits(CX + 13, CY - 1, 14, ['#ffe45c', '#66bb6a', '#fff', '#42a5f5']);
    ring.forEach((x, j) => later(() => { x.el.classList.add('lit'); x.el.querySelector('b').textContent = ''; }, j * 60));
    ring.forEach((x) => x.el.classList.remove('lit'));
  }
  // the eagles light up one by one, with their numbers
  let counting = [];
  function stopCount() { counting.forEach(clearTimeout); counting = []; ring.forEach((b) => b.el.classList.remove('lit')); }
  function countThem() {
    stopCount();
    ring.forEach((b, k) => { b.el.querySelector('b').textContent = k + 1; counting.push(later(() => { b.el.classList.add('lit'); sfx.count(k); }, 500 + k * 520)); });
    counting.push(later(stopCount, 500 + ring.length * 520 + 3000));
  }
  function askTick(dt) {
    if (cur !== C.wait || mode !== 'ask') return;
    sinceTap += dt;
    if (sinceTap > 13) { sinceTap = 0; askMany(); countThem(); }
  }

  // ---- 4. all hatched: the banjo plays, and stops
  let music = 0, untilFreeze = 0, frozenFor = 0, clear = 0;
  function hatchedAll() {
    mode = 'all'; stage.dataset.mode = mode; speed = 1 / 13; daylight(1.2);
    play(C.all, dancing);
    M[0].warm();
  }
  function dancing() {
    mode = 'dance'; stage.dataset.mode = mode; speed = 1 / 12;
    show(B.finish);
    untilFreeze = between(6, 9);
    if (cur) cur.stop(); cur = null; onOver = null;
    band.go(); music = -1;
  }
  function danceTick(dt) {
    const at = band.at();
    if (at) {
      if (music !== at.part) {
        dissolve();
        if (cur && cur !== M[at.part]) cur.stop();
        music = at.part; cur = M[music]; cur.start(at.t);
        if (band.next != null) M[band.next].warm();
      } else cur.follow(at.t);
    }
    if ((untilFreeze -= dt) <= 0) freeze();
  }
  function freeze() {
    mode = 'freeze'; stage.dataset.mode = mode; frozenFor = 0; clear = 0; still = true;
    band.freeze(); if (cur) cur.hold();
    stage.classList.add('still', 'freeze');
    const n = Math.min(ring.length, 1 + Math.floor(Math.random() * 3)), pool = ring.slice();
    // the last few don't leave one behind on its own for a whole extra round
    for (let k = ring.length - n === 1 && n < 3 ? n + 1 : n; k > 0; k--) pool.splice(Math.floor(Math.random() * pool.length), 1)[0].el.classList.add('wig');
  }
  const wigglers = () => ring.filter((b) => b.el.classList.contains('wig'));
  function tapBird(b) {
    if (mode !== 'freeze' || b.state !== 'up') return;
    if (!b.el.classList.contains('wig')) { b.el.classList.remove('no'); void b.el.offsetWidth; b.el.classList.add('no'); sfx.stuck(); return; }
    sendHome(b);
  }
  function freezeTick(dt) {
    frozenFor += dt;
    const w = wigglers();
    if (frozenFor > 4) w.forEach((b) => b.el.classList.add('hint'));
    if (!w.length) clear += dt;
    // all sent home (and a moment to be still), or long enough: on it goes
    if ((clear > 1.2 && frozenFor > 2.6) || (frozenFor > 12 && w.length)) thaw();
  }
  function thaw() {
    ring.forEach((b) => b.el.classList.remove('wig', 'hint', 'no'));
    still = false; stage.classList.remove('still', 'freeze');
    if (!ring.length) { later(outro, 900); mode = 'home'; stage.dataset.mode = mode; show(B.finish, false); return; }
    mode = 'dance'; stage.dataset.mode = mode;
    untilFreeze = between(4.5, 9);
    band.go();
    // everyone home soon: have the outro ready
    if (ring.length <= 3) C.outro.warm();
  }

  // ---- 5. the outro: they all fly away
  let flown = false;
  function outro() {
    if (mode === 'cover' || mode === 'outro' || mode === 'done') return;
    callOff(); stopCount(); band.end(0.5);
    mode = 'outro'; stage.dataset.mode = mode; flown = false; still = false; speed = 1 / 14;
    stage.classList.remove('still', 'freeze', 'asking');
    for (const x of [$('sum'), $('picks'), B.go, B.finish, B.end, B.skip]) show(x, false);
    $('num').classList.remove('on'); $('hand').className = '';
    for (const b of birds) { if (b.state === 'open') takeOff(b); else if (b.state === 'crack') set(b, 'egg'); else if (b.state === 'down') set(b, 'home'); else b.el.classList.remove('wig', 'hint', 'no', 'new', 'lit', 'quick'); }
    oldFly = null; old.classList.add('hide');
    daylight(1.5);
    play(C.outro, finish);
  }
  function outroTick(t) {
    if (flown || t < S.outro.fly) return;
    flown = true; sfx.whoosh(1);
    oldGoes(3, LEADS);
    // the ones furthest along go first, so they string out behind the old one
    const from = (b) => (b.state === 'home' ? [SPOT[b.i][0], SPOT[b.i][1] - 3] : [b.x, b.y]);
    birds.filter((b) => b.state === 'home' || b.state === 'up').sort((a, b) => from(b)[0] - from(a)[0]).forEach((b, k) => {
      b.from = from(b);
      b.t = -k * 0.07; ring = ring.filter((x) => x !== b);
      set(b, 'away'); b.el.classList.add('quick');
    });
  }
  function finish() {
    if (cur) cur.hold();
    mode = 'done'; stage.dataset.mode = mode;
    show(B.again);
    document.dispatchEvent(new Event('videos:done'));
  }

  // ---- the intro: the nest shows what he explains
  let ci = 0;
  const DEMO = [7, 3, 9];
  function point(b, on) {
    const h = $('hand'), [x, y] = on === 'bird' ? [b.x, b.y] : SPOT[b.i];
    h.style.transform = `translate(${x - 1}em, ${y - 1}em)`; h.classList.add('on');
    later(() => { h.classList.remove('tap'); void h.offsetWidth; h.classList.add('tap'); }, 700);
  }
  function cue(what) {
    const d = DEMO.map((i) => birds[i]);
    if (what === 'old') oldGoes(4.5, PASS);
    else if (what === 'crack') { d.forEach((b) => set(b, 'crack')); sfx.tick(); }
    else if (what === 'hatch') d.forEach((b, k) => later(() => { point(b); later(() => hatch(b, true), 850); }, k * 1000));
    else if (what === 'count') { $('hand').classList.remove('on'); countThem(); }
    else if (what === 'all') birds.filter((b) => b.state === 'egg').forEach((b, k) => later(() => hatch(b, true), k * 230));
    else if (what === 'freeze') { still = true; stage.classList.add('still'); birds[9].el.classList.add('wig'); }
    else if (what === 'catch') { point(birds[9], 'bird'); later(() => { if (birds[9].state === 'up') sendHome(birds[9]); }, 850); }
    else if (what === 'reset') { $('hand').classList.remove('on'); callOff(); stopCount(); reset(); }
  }
  function begin() { // the first verse, from the intro or Again
    callOff(); stopCount(); $('hand').className = '';
    show(B.skip, false); show(B.again, false); show(B.end);
    reset(); band.end(0.05);
    verse(0);
  }

  // ---- once a frame
  let last = performance.now();
  function tick(now) {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
    if (mode !== 'cover') {
      cur?.tick();
      const t = cur ? cur.t() : 0;
      if (mode === 'intro') { const cs = S.intro.cues; while (ci < cs.length && cs[ci][0] <= t) cue(cs[ci++][1]); }
      else if (mode === 'hatch') hatchTick(dt);
      else if (mode === 'ask') askTick(dt);
      else if (mode === 'right') { if ((cheered += dt) > 1.5 && cur === C.wait) verse(answer); }
      else if (mode === 'dance') danceTick(dt);
      else if (mode === 'freeze') freezeTick(dt);
      else if (mode === 'outro') outroTick(t);
      if (onOver && cur && cur.over()) { const f = onOver; onOver = null; f(); }
      if (mode !== 'intro' && mode !== 'outro' && mode !== 'done' && mode !== 'all' && mode !== 'dance' && mode !== 'freeze' && mode !== 'home') daylight(birds.filter((b) => b.state === 'up').length / N);
      fly(dt);
    }
    const v = cur?.video(); if (v) kyle.draw(v);
    requestAnimationFrame(tick);
  }

  // iPads only let a video make sound after a tap: give every video its tap now
  function unlock() {
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume?.(); } catch (e) { ac = null; }
    band.load(ac);
    for (const v of videos) { if (!v.muted) attach(v); v.play()?.catch(() => {}); v.pause(); }
  }

  // a locked iPad, or another app, stops the sound and the video: carry on when they're back
  const wake = () => {
    if (mode === 'cover' || document.hidden) return;
    if (ac && ac.state !== 'running') ac.resume?.()?.catch(() => {});
    if (mode !== 'freeze' && mode !== 'home' && mode !== 'done') cur?.wake();
  };
  document.addEventListener('visibilitychange', wake);
  document.addEventListener('pointerdown', wake);

  B.play.onclick = () => {
    show(B.play, false); $('cover').classList.add('gone');
    V[0].warm(); hatchLines.peek().warm(); askLines.peek().warm(); unlock();
    show(B.skip); show(B.end);
    mode = 'intro'; stage.dataset.mode = mode; ci = 0; reset();
    play(C.intro, begin);
  };
  B.skip.onclick = () => { if (mode === 'intro') begin(); };
  B.end.onclick = outro;
  B.finish.onclick = outro;
  B.go.onclick = doneHatching;
  B.again.onclick = begin;
  reset();
  C.intro.warm(); // (so it starts at once)
  requestAnimationFrame(tick);
})();
