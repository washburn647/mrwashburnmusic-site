/* Spectrogram: a vocal warm-up, after the one Kyle does in class on Chrome Music Lab's
   spectrogram. The intro (Skip), then the mic: the student turns it on (or goes on without it).
   The board plays two patterns first: each one glows across the board as it sounds, then it's
   the student's turn to sing it back, and their voice glows over it, live, for 1 to 3 stars
   (the Slide Whistle's stars, /videos/slide-whistle/match.js). Then "Now you draw!": they draw a
   pattern of their own with a finger (a few seconds at most: the board is SPAN seconds wide),
   it plays, they sing it, stars, and again, as many as they like. End (there from Play) plays
   the outro. Through the intro, Kyle's own voice draws itself on the board beside him.

   Privacy: the mic is measured in memory while the student sings (listen.js); nothing is
   recorded, kept or sent. It closes for the outro and when the page is left.
   ?debug shows each pattern's name and score. */
(function () {
  'use strict';
  const S = globalThis.SPECTROGRAM;
  const L = window.EchoListen;
  const M = window.SlideMatch;
  const V = window.SlideVoice;
  const P = window.SpectroPattern;
  const $ = (id) => document.getElementById(id);
  const stage = $('stage');
  const board = $('board');
  const canvas = $('spec');
  const sayEl = $('say');
  const starsEl = $('stars');
  const askEl = $('ask');
  const cardEl = $('card');
  const micB = $('mic');
  const playB = $('play');
  const skipB = $('skip');
  const endB = $('end');
  const againB = $('again');
  const debug = new URLSearchParams(location.search).has('debug') ? $('debug') : null;
  const { SPAN, LO, HI, MIN } = S;
  const DEMOS = 2; // patterns the board plays before the students draw
  const WAIT = 4; // seconds to wait for the student to start singing
  const QUIET = 0.9; // seconds of quiet that end a turn, once they've sung most of it
  const CARD = 4.5; // seconds of title card, in place of an intro or outro not filmed yet
  // a little easier than the Slide Whistle's stars (0.78 and 0.55): 3 stars at 0.68, 2 at 0.48
  const GRADE = { stretch: 1, three: 0.68, two: 0.48 };
  const UP = ['intro', 'ask', 'begin', 'demo', 'turn', 'stars', 'draw', 'play']; // End is up for these

  function fit() { stage.style.fontSize = `${stage.getBoundingClientRect().width / 100}px`; sizeCanvas(); }
  addEventListener('resize', fit);

  const listener = L.createListener();
  let ctx = null;
  let micWanted = false;
  const now = () => performance.now() / 1000;

  // ---- the intro and outro: Kyle's clip, or (until it's cut) the title card for CARD seconds.
  // A clip that can't play keeps time on a clock, so the warm-up goes on.
  function Clip(spec, out) {
    if (!spec) {
      let t0 = 0;
      return {
        start() { t0 = now(); cardEl.classList.remove('hide'); stage.classList.toggle('out', out); },
        stop() { cardEl.classList.add('hide'); stage.classList.remove('out'); },
        over: () => now() - t0 >= CARD,
        warm() {},
        v: null,
      };
    }
    const v = document.createElement('video');
    v.src = spec.file;
    v.playsInline = true;
    v.preload = 'metadata';
    $('vids').append(v);
    let fake = null;
    const me = {
      v,
      t: () => (fake ? now() - fake : v.currentTime),
      over: () => me.t() >= spec.dur - 0.05 || (!fake && v.ended),
      start() {
        fake = null;
        v.currentTime = 0;
        v.classList.add('on');
        const fail = () => { if (!fake) fake = now(); };
        if (v.error) fail(); else v.play()?.catch(fail);
        me.fail = fail;
      },
      stop() { v.pause(); v.classList.remove('on'); },
      warm() { v.preload = 'auto'; },
      fail() {},
    };
    v.addEventListener('error', () => me.fail());
    return me;
  }
  const intro = Clip(S.intro, false);
  const outro = Clip(S.outro, true);
  intro.warm();
  let cur = null;
  function play(clip) {
    if (cur && cur !== clip) cur.stop();
    cur = clip;
    clip?.start();
  }

  // ---- the demos: an easy one first, then any other, never the same twice running
  let lastDemo = null;
  function pickDemos() {
    const shuffle = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
    const easy = shuffle(S.patterns.filter((p) => p.easy && p !== lastDemo));
    const first = easy[0];
    const rest = shuffle(S.patterns.filter((p) => p !== first));
    const out = [first, ...rest].slice(0, DEMOS);
    lastDemo = out[out.length - 1];
    return out;
  }

  // ---- the board
  let W = 0;
  let H = 0;
  let dpr = 1;
  const g = canvas.getContext('2d');
  let bg = null;
  function sizeCanvas() {
    const r = canvas.getBoundingClientRect();
    if (!r.width) return;
    dpr = Math.min(2, devicePixelRatio || 1);
    W = canvas.width = Math.round(r.width * dpr);
    H = canvas.height = Math.round(r.height * dpr);
    bg = null;
  }
  const PX = 0.05;
  const PY = 0.1;
  const xOf = (k) => W * (PX + (1 - 2 * PX) * k); // k: 0-1 across the board (SPAN seconds)
  let lo = LO; // the board's range: the children's, or (beside Kyle in the intro) his speaking voice's
  let hi = HI;
  const yOf = (m) => H * (1 - PY - (1 - 2 * PY) * ((m - lo) / (hi - lo)));
  const kOfX = (x) => (x / W - PX) / (1 - 2 * PX);
  const mOfY = (y) => Math.max(LO, Math.min(HI, LO + ((1 - PY - y / H) / (1 - 2 * PY)) * (HI - LO)));

  // The dark of a spectrogram: a soft speckle of quiet, and faint lines an octave apart.
  function background() {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const b = c.getContext('2d');
    const gr = b.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#120726');
    gr.addColorStop(1, '#07030f');
    b.fillStyle = gr;
    b.fillRect(0, 0, W, H);
    const n = document.createElement('canvas');
    n.width = 120;
    n.height = 64;
    const nb = n.getContext('2d');
    const img = nb.createImageData(n.width, n.height);
    for (let i = 0; i < n.width * n.height; i++) {
      const y = Math.floor(i / n.width) / n.height;
      const v = Math.random() ** 3 * (0.35 + 0.65 * y); // a little more hiss low down
      img.data.set([70 * v + 20, 20 * v, 140 * v + 30, 255 * v], i * 4);
    }
    nb.putImageData(img, 0, 0);
    b.imageSmoothingEnabled = true;
    b.globalAlpha = 0.8;
    b.drawImage(n, 0, 0, W, H);
    b.globalAlpha = 1;
    b.lineWidth = Math.max(1, H * 0.003);
    b.strokeStyle = 'rgba(180,140,255,.12)';
    for (let m = Math.ceil(lo / 12) * 12; m < hi; m += 12) { // the Cs
      b.beginPath(); b.moveTo(W * 0.03, yOf(m)); b.lineTo(W * 0.97, yOf(m)); b.stroke();
    }
    bg = c;
  }

  // A sound as a spectrogram shows it: a glowing band, hot in the middle, and its overtones
  // fainter above. Warm for the board's sound, cool for the student's voice.
  const WARM = [['#4a0e7a', 3.4, 0.35], ['#b0167a', 2.3, 0.55], ['#ff3d3d', 1.5, 0.75], ['#ffa62e', 0.9, 0.95], ['#fff4c4', 0.38, 1]];
  const COOL = [['#1b2a8f', 3.4, 0.35], ['#1f6fe0', 2.3, 0.55], ['#25c4ff', 1.5, 0.75], ['#9ff5ff', 0.9, 0.95], ['#ffffff', 0.38, 1]];
  const OVER = [[0, 1, 1], [12, 0.45, 0.7], [19.02, 0.2, 0.55]]; // [semitones up, alpha, width]
  function glow(pts, pal, alpha = 1, over = true) {
    if (!pts.length) return;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const [up, a, w] of over ? OVER : OVER.slice(0, 1)) {
      for (const [col, wm, la] of pal) {
        g.strokeStyle = col;
        g.globalAlpha = alpha * a * la;
        g.lineWidth = H * 0.028 * wm * w;
        g.beginPath();
        let open = false;
        for (const p of pts) {
          if (!p) { open = false; continue; }
          const y = yOf(p[1] + up);
          if (open) g.lineTo(p[0], y); else { g.moveTo(p[0], y); g.lineTo(p[0] + 0.1, y); open = true; }
        }
        g.stroke();
      }
    }
    g.globalAlpha = 1;
  }

  let round = null; // { pat, label, trace, t0 (when its sound started) }
  let stroke = null; // [[k, midi]] while a finger draws
  let drawIdle = 0; // when the board started waiting for a drawing

  // The intro: Kyle's own voice on the board beside him as he talks, scrolling by
  const KYLE = (S.voice || '').split(',').map((x) => (x ? +x : null));
  // short gaps between syllables bridged, so a phrase reads as one line
  for (let i = 1, j; i < KYLE.length; i = j + 1) {
    for (j = i; j < KYLE.length && KYLE[j] == null; j++);
    if (KYLE[i - 1] != null && j < KYLE.length && j > i && j - i <= 4 && Math.abs(KYLE[j] - KYLE[i - 1]) < 5) {
      for (let k = i; k < j; k++) KYLE[k] = KYLE[i - 1] + ((KYLE[j] - KYLE[i - 1]) * (k - i + 1)) / (j - i + 1);
    }
  }
  const WIN = 6; // seconds across the board
  function drawIntro() {
    const t = cur?.t?.() ?? 0;
    const now0 = Math.floor(t / 0.04);
    const pts = [];
    for (let i = Math.max(0, now0 - WIN / 0.04); i <= now0 && i < KYLE.length; i++) {
      const m = KYLE[i];
      pts.push(m == null ? null : [xOf(0.9 - (t - i * 0.04) / WIN), m]);
    }
    glow(pts, WARM, 1);
    const x = xOf(0.9);
    const lg = g.createLinearGradient(0, 0, 0, H);
    lg.addColorStop(0, 'rgba(255,255,255,0)');
    lg.addColorStop(0.5, 'rgba(255,255,255,.4)');
    lg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = lg;
    g.fillRect(x - H * 0.004, 0, H * 0.008, H);
  }

  function draw() {
    if (!W || Math.abs(canvas.getBoundingClientRect().width * dpr - W) > 2) sizeCanvas();
    if (!W) return;
    const side = mode === 'intro';
    if ((side ? 37 : LO) !== lo) { lo = side ? 37 : LO; hi = side ? 67 : HI; bg = null; }
    if (!bg) background();
    g.clearRect(0, 0, W, H);
    g.drawImage(bg, 0, 0);
    if (side) { drawIntro(); return; }
    const sounding = mode === 'demo' || mode === 'play';
    if (round) {
      const { pat } = round;
      const upto = sounding ? Math.max(0, now() - round.t0) : Infinity;
      const pts = [];
      for (const [t, m] of pat.line) { if (t > upto) break; pts.push([xOf(pat.k0 + t / SPAN), m]); }
      glow(pts, WARM, sounding ? 1 : 0.38);
      if (sounding && upto <= pat.dur + 0.2) {
        const x = xOf(pat.k0 + Math.min(upto, pat.dur) / SPAN);
        const lg = g.createLinearGradient(0, 0, 0, H);
        lg.addColorStop(0, 'rgba(255,255,255,0)');
        lg.addColorStop(0.5, 'rgba(255,255,255,.55)');
        lg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = lg;
        g.fillRect(x - H * 0.004, 0, H * 0.008, H);
      }
      // the voice: only once they've started singing, from where the pattern starts
      const v = round.trace.points;
      if (v.length) {
        const y = V.place(v, pat.line[0][1], LO + 1, HI - 1);
        const vp = [];
        for (const q of v) {
          if (q.t > pat.dur * 1.1) break;
          if (q.gap) vp.push(null);
          vp.push([xOf(pat.k0 + q.t / SPAN), y(q.m)]);
        }
        glow(vp, COOL, 1);
      }
    }
    if (stroke && stroke.length) {
      glow(stroke.map(([k, m]) => [xOf(k), m]), WARM, 0.9, false);
    } else if (mode === 'draw' && now() - drawIdle > 2.2) {
      // a little light drawing a wave, to show where the finger goes
      const T = (now() - drawIdle - 2.2) % 3.2;
      const pts = [];
      for (let t = Math.max(0, T - 0.9); t <= Math.min(T, 2.6); t += 0.03) pts.push([xOf(0.08 + t * 0.32), 64 + 6 * Math.sin(t * 3.2)]);
      glow(pts, WARM, 0.35 * Math.min(1, (2.6 - Math.min(T, 2.6)) * 3 + 0.2), false);
    }
  }

  // ---- the board's sound: a soft "ooh", gliding along the pattern (Web Audio, made here)
  let voices = [];
  function tone(pat, at) {
    if (!ctx) return;
    ctx.resume?.();
    const hz = Float32Array.from(pat.line, ([, m]) => 440 * 2 ** ((m - 69) / 12));
    const dur = Math.max(0.1, pat.dur);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, at);
    out.gain.linearRampToValueAtTime(0.3, at + 0.06);
    out.gain.setValueAtTime(0.3, at + dur - 0.02);
    out.gain.linearRampToValueAtTime(0, at + dur + 0.14);
    out.connect(ctx.destination);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.3;
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(0, at);
    depth.gain.linearRampToValueAtTime(14, at + Math.min(0.6, dur)); // cents
    lfo.connect(depth);
    lfo.start(at);
    lfo.stop(at + dur + 0.2);
    for (const [mul, lv] of [[1, 1], [2, 0.18], [3, 0.06]]) {
      const o = ctx.createOscillator();
      const gn = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(hz[0] * mul, at);
      o.frequency.setValueCurveAtTime(hz.map((f) => f * mul), at, dur);
      depth.connect(o.detune);
      gn.gain.value = lv;
      o.connect(gn).connect(out);
      o.start(at);
      o.stop(at + dur + 0.2);
      voices.push(o);
    }
    voices.push(lfo);
  }
  function hush() {
    for (const o of voices) try { o.stop(); } catch { /* already stopped */ }
    voices = [];
  }

  // ---- a round: the pattern sounds, then the student's turn, then stars
  let mode = 'cover'; // cover, intro, ask, begin, demo, turn, stars, draw, play, outro, end
  let demos = [];
  let drawn = 0;
  let rounds = 0;
  let turnT = 0;

  function say(kind, text) {
    if (!kind) { sayEl.classList.add('hide'); return; }
    sayEl.className = kind;
    sayEl.querySelector('span').textContent = text;
  }

  function sound(pat, label, as) {
    round = { pat, label, trace: V.createTrace(), t0: now() + 0.12 };
    stroke = null;
    starsEl.classList.add('hide');
    stage.classList.remove('drawing');
    say(null);
    board.classList.remove('hide');
    mode = as;
    tone(pat, (ctx?.currentTime ?? 0) + 0.12);
    showEnd();
  }
  function nextDemo() {
    const p = demos.shift();
    sound(P.fromPreset(p, SPAN), p.name, 'demo');
  }

  function toDraw() {
    mode = 'draw';
    round = null;
    stroke = null;
    starsEl.classList.add('hide');
    stage.classList.add('drawing');
    say('pen', drawn ? 'Draw another!' : 'Now you draw!');
    drawIdle = now();
    showEnd();
  }

  function startTurn() {
    mode = 'turn';
    say('sing', 'Your turn!');
    const r = round;
    const span = r.pat.dur;
    if (!listener.isOpen) {
      turnT = setTimeout(() => endTurn(r), (span + 2) * 1000);
      return;
    }
    const tr = r.trace;
    listener.listen({
      for: WAIT + span + 1.2,
      each(f) {
        if (r !== round || mode !== 'turn') return;
        tr.push(f);
        stage.classList.toggle('hearing', tr.started && tr.quiet === 0);
        if (!tr.started) { if (f.t > WAIT) endTurn(r); return; }
        const t = tr.since(f.t);
        const sung = tr.points.length ? tr.points[tr.points.length - 1].t : 0;
        if ((tr.quiet >= QUIET && sung >= span * 0.5) || t > span * 1.08 || tr.quiet > 1.6) endTurn(r);
      },
    }).then(() => endTurn(r));
  }

  function endTurn(r) {
    if (r !== round || mode !== 'turn') return;
    clearTimeout(turnT);
    listener.cancel();
    stage.classList.remove('hearing');
    say(null);
    rounds++;
    const res = listener.isOpen ? M.score(P.asLine(r.pat), r.trace.heard, GRADE) : null;
    if (res) sfx(res.stars);
    if (debug) {
      debug.textContent = `${r.label}` + (res ? ` · ${res.stars} stars, shape ${res.shape}, sung ${res.sung} s` : ' · no mic');
      debug.dataset.n = rounds;
    }
    mode = 'stars';
    showEnd();
    if (res && res.stars) showStars(res.stars);
    turnT = setTimeout(() => {
      if (mode !== 'stars') return;
      if (demos.length) nextDemo(); else toDraw();
    }, res && res.stars ? 2600 : 1200);
  }

  // ---- drawing: x is time (the board is SPAN seconds), y is pitch
  function pointAt(e) {
    const r = canvas.getBoundingClientRect();
    return [kOfX((e.clientX - r.left) * dpr), mOfY((e.clientY - r.top) * dpr)];
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'draw') return;
    e.preventDefault();
    canvas.setPointerCapture?.(e.pointerId);
    stroke = [pointAt(e)];
    say(null);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (mode !== 'draw' || !stroke) return;
    for (const c of e.getCoalescedEvents?.() || [e]) {
      const p = pointAt(c);
      if (p[0] > stroke[stroke.length - 1][0]) stroke.push([Math.min(1, p[0]), p[1]]);
    }
    if (stroke[stroke.length - 1][0] >= 1) finish(); // the board's edge: that's as long as it goes
  });
  const finish = () => {
    if (mode !== 'draw' || !stroke) return;
    const pat = P.fromStroke(stroke, SPAN, MIN);
    if (!pat) {
      // too short to sing: shake, and try again
      stroke = null;
      drawIdle = now() - 1.6;
      board.classList.remove('short');
      void board.offsetWidth;
      board.classList.add('short');
      return;
    }
    drawn++;
    sound(pat, 'drawn', 'play');
  };
  canvas.addEventListener('pointerup', finish);
  canvas.addEventListener('pointercancel', finish);
  board.addEventListener('animationend', () => board.classList.remove('short'));

  // ---- the stars' sounds: a bell for each star, and a sparkle for three (Web Audio, made here)
  function sfx(n) {
    if (!n || !ctx) return;
    ctx.resume?.();
    const notes = [72, 76, 79, 84];
    const t0 = ctx.currentTime + 0.05;
    for (let k = 0; k < n; k++) bell(notes[k], t0 + 0.18 * k + 0.18, 0.22);
    if (n === 3) for (let k = 0; k < 8; k++) bell(88 + (k % 4) * 2 + (k > 3 ? 5 : 0), t0 + 0.78 + k * 0.05, 0.05);
    else if (n === 1) bell(67, t0, 0.12);
  }
  function bell(midi, at, vol) {
    const f = 440 * 2 ** ((midi - 69) / 12);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, at);
    out.gain.linearRampToValueAtTime(vol, at + 0.01);
    out.gain.exponentialRampToValueAtTime(0.0005, at + 0.9);
    out.connect(ctx.destination);
    for (const [mul, g0] of [[1, 1], [2.76, 0.25], [5.4, 0.08]]) {
      const o = ctx.createOscillator();
      const gn = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f * mul;
      gn.gain.value = g0;
      o.connect(gn).connect(out);
      o.start(at);
      o.stop(at + 1);
    }
  }

  const STAR = '<svg viewBox="0 0 24 24"><path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 18l-6.4 3.4 1.4-7.1-5.3-5 7.2-.9z" fill="#ffc83d" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';
  function showStars(n) {
    starsEl.innerHTML = [0, 1, 2].map((k) => STAR.replace('<svg', k < n ? '<svg' : '<svg class="dim"')).join('');
    starsEl.classList.remove('hide');
    if (n === 3) confetti();
  }
  function confetti() {
    const cols = ['#ff4fa3', '#ffb02e', '#a54dff', '#25c4ff', '#fff4c4'];
    const b = board.getBoundingClientRect();
    const st = stage.getBoundingClientRect();
    for (let k = 0; k < 36; k++) {
      const d = document.createElement('div');
      d.className = 'bit';
      d.style.background = cols[k % cols.length];
      d.style.left = `${b.left - st.left + b.width / 2}px`;
      d.style.top = `${b.top - st.top + b.height / 2}px`;
      stage.append(d);
      const a = Math.random() * Math.PI * 2;
      const r = (0.15 + Math.random() * 0.25) * st.width;
      d.animate([
        { transform: 'translate(0,0) rotate(0)', opacity: 1 },
        { transform: `translate(${Math.cos(a) * r}px, ${Math.sin(a) * r * 0.7 + st.height * 0.2}px) rotate(${Math.random() * 720}deg)`, opacity: 0 },
      ], { duration: 1300 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => d.remove();
    }
  }

  function showEnd() { endB.classList.toggle('hide', !UP.includes(mode)); }

  // ---- the beginning and the end
  function toAsk() {
    skipB.classList.add('hide');
    stage.classList.remove('side');
    play(null);
    board.classList.remove('hide');
    if (listener.isOpen) { begin(); return; }
    mode = 'ask';
    round = null;
    askEl.classList.remove('hide');
  }
  function begin() {
    demos = pickDemos();
    setTimeout(() => { if (mode === 'begin') nextDemo(); }, 700);
    mode = 'begin';
    showEnd();
  }
  async function answer(withMic) {
    if (mode !== 'ask') return;
    askEl.classList.add('hide');
    micB.classList.remove('hide');
    if (withMic) {
      ctx?.resume();
      setMic(true);
      setMic(await listener.open(ctx || undefined));
    } else setMic(false);
    if (mode === 'ask') begin();
  }

  function toOutro() {
    clearTimeout(turnT);
    hush();
    listener.close(); // the mic's light goes off
    stage.classList.remove('hearing', 'drawing', 'side');
    board.classList.add('hide');
    askEl.classList.add('hide');
    endB.classList.add('hide');
    skipB.classList.add('hide');
    round = null;
    stroke = null;
    mode = 'outro';
    play(outro);
  }

  function tick() {
    if (mode === 'intro' && cur?.over()) toAsk();
    else if ((mode === 'demo' || mode === 'play') && round && now() - round.t0 >= round.pat.dur + 0.35) startTurn();
    else if (mode === 'outro' && cur?.over()) {
      mode = 'end';
      againB.classList.remove('hide');
      document.dispatchEvent(new Event('videos:done')); // Song Videos' way back (/videos/back.js)
    }
    if (!board.classList.contains('hide')) draw();
    requestAnimationFrame(tick);
  }

  function setMic(on) {
    micWanted = on;
    micB.classList.toggle('off', !on);
    micB.setAttribute('aria-pressed', String(on));
  }

  playB.addEventListener('click', () => {
    playB.classList.add('hide');
    setTimeout(() => $('cover').classList.add('hide'), 300);
    try { ctx = new AudioContext(); } catch { ctx = null; }
    // iPads only let a video make sound after a tap: give each its tap now
    for (const c of [intro, outro]) if (c.v) { c.v.play()?.catch(() => {}); c.v.pause(); }
    outro.warm();
    mode = 'intro';
    skipB.classList.remove('hide');
    endB.classList.remove('hide');
    play(intro);
    if (S.voice && S.intro) { stage.classList.add('side'); board.classList.remove('hide'); }
  });
  skipB.addEventListener('click', () => { if (mode === 'intro') toAsk(); });
  $('micOn').addEventListener('click', () => answer(true));
  $('noMic').addEventListener('click', () => answer(false));
  endB.addEventListener('click', () => { if (UP.includes(mode)) toOutro(); });
  againB.addEventListener('click', () => {
    againB.classList.add('hide');
    play(null);
    rounds = 0;
    drawn = 0;
    board.classList.remove('hide');
    if (micWanted) {
      mode = 'ask';
      answer(true);
    } else begin();
  });
  micB.addEventListener('click', async () => {
    if (micWanted) {
      if (mode === 'turn') endTurn(round);
      listener.close();
      setMic(false);
    } else {
      // this tap lets the browser ask for the mic
      setMic(true);
      setMic(await listener.open(ctx || undefined));
    }
  });
  // Leaving the page always lets go of the mic.
  addEventListener('pagehide', () => listener.close());

  fit();
  requestAnimationFrame(tick);
})();
