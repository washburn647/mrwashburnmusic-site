/* Slide Whistle: a vocal warm-up. The intro (Skip), then the mic: the student turns it on (or
   goes on without it). Then over and over: Kyle plays a slide on the slide whistle, picked at
   random (each one once before any comes again), and its line draws itself on the board as it
   sounds. Then it's the student's turn: they sing the slide back, and their voice draws its own
   line over the whistle's, live. Stars for how close the shape came (match.js), and on to the
   next. After four slides End shows; End plays the outro.

   Privacy: the mic is measured in memory while the student sings (listen.js); nothing is
   recorded, kept or sent. It closes for the outro and when the page is left.
   ?debug shows each slide's number and score. */
(function () {
  'use strict';
  const S = globalThis.SLIDE_WHISTLE;
  const L = window.EchoListen;
  const M = window.SlideMatch;
  const $ = (id) => document.getElementById(id);
  const stage = $('stage');
  const board = $('board');
  const canvas = $('lines');
  const turnEl = $('turn');
  const starsEl = $('stars');
  const askEl = $('ask');
  const micB = $('mic');
  const playB = $('play');
  const skipB = $('skip');
  const doneB = $('done');
  const againB = $('again');
  const debug = new URLSearchParams(location.search).has('debug') ? $('debug') : null;
  const LEAD = 0.05; // seconds early to start the next clip
  const END_AFTER = 4; // slides before End shows
  const WAIT = 4; // seconds to wait for the student to start singing
  const QUIET = 0.9; // seconds of quiet that end a turn, once they've sung most of it
  const IN = 0.35; // a slide starts this long before the whistle sounds (it's at his mouth)
  const OUT = 0.15; // and holds still this long after it stops

  function fit() { stage.style.fontSize = `${stage.getBoundingClientRect().width / 100}px`; sizeCanvas(); }
  addEventListener('resize', fit);

  const listener = L.createListener();
  let ctx = null;
  let micWanted = false;

  // ---- clips: one video each, started and stopped on cue. One that can't play keeps time on
  // a clock, so the warm-up goes on.
  const all = [];
  function Clip(file, dur) {
    const v = document.createElement('video');
    v.src = file;
    v.playsInline = true;
    v.preload = 'metadata';
    $('vids').append(v);
    let gen = 0;
    let fake = null;
    const me = {
      v,
      dur,
      t: () => (fake ? fake.at + Math.max(0, performance.now() - fake.t0) / 1000 : v.currentTime),
      over: () => me.t() >= dur - LEAD || (!fake && v.ended),
      start(at = 0) {
        const my = ++gen;
        fake = null;
        v.muted = false;
        if (Math.abs(v.currentTime - at) > 0.03) v.currentTime = at;
        me.fail = () => { if (my === gen && !fake) fake = { at: v.currentTime || at, t0: performance.now() }; };
        if (v.error) me.fail();
        else v.play()?.catch(me.fail);
      },
      // Stops where it is: the last frame stays (the next start seeks), so nothing flashes.
      stop() {
        gen++;
        fake = null;
        v.pause();
      },
      // Holds this frame: Kyle stays still while the student sings.
      freeze() {
        if (fake) fake = { at: me.t(), t0: Infinity };
        v.pause();
      },
      warm() { v.preload = 'auto'; },
      fail() {},
    };
    v.addEventListener('error', () => me.fail());
    all.push(me);
    return me;
  }
  const intro = Clip(S.intro.file, S.intro.dur);
  const idle = [0, 1].map(() => Clip(S.idle.file, S.idle.dur)); // two, so the loop needs no seek
  const slides = S.slides.map((s) => Clip(s.file, s.dur));
  const outro = Clip(S.outro.file, S.outro.dur);
  intro.warm();
  idle.forEach((c) => c.warm());

  let cur = null;
  let Z = 1;
  let hideT = 0;
  function play(clip, at = 0) {
    if (cur && cur !== clip) cur.stop();
    clip.start(at);
    cur = clip;
    clip.v.style.zIndex = ++Z;
    clip.v.classList.add('on');
    clearTimeout(hideT);
    hideT = setTimeout(() => { for (const c of all) if (c !== cur) c.v.classList.remove('on'); }, 250);
  }
  let mi = 0;
  function toIdle() { mi ^= 1; play(idle[mi]); }

  // ---- the order: every slide once, shuffled, before any comes again (never twice running)
  let bag = [];
  let last = -1;
  function nextSlide() {
    if (!bag.length) {
      bag = S.slides.map((_, i) => i);
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (bag[0] === last) bag.push(bag.shift());
    }
    last = bag.shift();
    return last;
  }

  // ---- the board
  let W = 0;
  let H = 0;
  let dpr = 1;
  const g = canvas.getContext('2d');
  function sizeCanvas() {
    const r = canvas.getBoundingClientRect();
    if (!r.width) return;
    dpr = Math.min(2, devicePixelRatio || 1);
    W = canvas.width = Math.round(r.width * dpr);
    H = canvas.height = Math.round(r.height * dpr);
  }
  const LO = 63;
  const HI = 93;
  const PX = 0.07;
  const PY = 0.13;
  const xOf = (k) => W * (PX + (1 - 2 * PX) * k); // k: 0-1 across the slide's time
  const yOf = (m, out = 0) => H * (1 - PY - (1 - 2 * PY) * Math.max(-out, Math.min(1 + out, (m - LO) / (HI - LO))));

  let round = null; // { i, s, voice: [[t, midi]], v0, a, shown }
  function draw() {
    if (!W || Math.abs(canvas.getBoundingClientRect().width * dpr - W) > 2) sizeCanvas();
    g.clearRect(0, 0, W, H);
    // soft guide lines
    g.lineWidth = Math.max(1, H * 0.004);
    g.strokeStyle = 'rgba(124,77,255,.13)';
    for (let k = 0; k < 5; k++) {
      const y = H * (PY + ((1 - 2 * PY) * k) / 4);
      g.beginPath(); g.moveTo(W * 0.04, y); g.lineTo(W * 0.96, y); g.stroke();
    }
    if (!round) return;
    const { s } = round;
    const span = s.off - s.on;
    const upto = mode === 'slide' ? cur.t() : Infinity;
    const faded = mode !== 'slide';
    // the whistle's line
    const grad = g.createLinearGradient(xOf(0), 0, xOf(1), 0);
    grad.addColorStop(0, '#ffb300');
    grad.addColorStop(1, '#ff4081');
    let head = null;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.globalAlpha = faded ? 0.5 : 1;
    g.strokeStyle = grad;
    g.lineWidth = H * 0.035;
    for (const piece of s.line) {
      g.beginPath();
      let n = 0;
      for (const [t, m] of piece) {
        if (t > upto) break;
        const x = xOf((t - s.on) / span);
        const y = yOf(m);
        if (n++) g.lineTo(x, y); else g.moveTo(x, y);
        head = [x, y];
      }
      if (n === 1) g.lineTo(head[0] + 0.1, head[1]);
      g.stroke();
    }
    g.globalAlpha = 1;
    if (head && mode === 'slide' && upto < s.off + 0.1) bead(head, '#ff7043');
    // the voice's line
    const v = round.voice;
    if (v.length) {
      g.strokeStyle = '#7c4dff';
      g.lineWidth = H * 0.03;
      g.beginPath();
      let p = null;
      for (const [k, m, gap] of v) {
        const x = xOf(k);
        const y = yOf(m, 0.15); // the voice may go a little past the whistle's range
        if (!p || gap) g.moveTo(x, y); else g.lineTo(x, y);
        p = [x, y];
      }
      g.stroke();
      if (mode === 'turn') bead(p, '#7c4dff');
    }
  }
  function bead([x, y], c) {
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(x, y, H * 0.038, 0, 7); g.fill();
    g.fillStyle = c;
    g.beginPath(); g.arc(x, y, H * 0.026, 0, 7); g.fill();
  }

  // ---- a round: the whistle, then the student's turn, then stars
  let mode = 'cover'; // cover, intro, ask, slide, turn, stars, outro, end
  let rounds = 0;
  let turnT = 0;

  function startSlide() {
    const i = nextSlide();
    const s = S.slides[i];
    round = { i, s, voice: [], frames: [], v0: null, a: null, prev: null };
    starsEl.classList.add('hide');
    turnEl.classList.add('hide');
    board.classList.remove('hide');
    mode = 'slide';
    // From the whistle already at his mouth, to just after it stops: then he holds still while
    // the student sings, and the next slide starts the same way, so he never puts it down.
    play(slides[i], Math.max(0, s.on - IN));
    slides[bag[0] ?? 0]?.warm();
    showDone();
  }

  function startTurn() {
    mode = 'turn';
    cur.freeze();
    turnEl.classList.remove('hide');
    const r = round;
    const span = r.s.off - r.s.on;
    const w0 = r.s.line[0][0][1];
    if (!listener.isOpen) {
      turnT = setTimeout(() => endTurn(r), (span + 2) * 1000);
      return;
    }
    let quiet = 0;
    listener.listen({
      for: WAIT + span + 1.2,
      each(f) {
        if (r !== round || mode !== 'turn') return;
        const voiced = f.midi != null && (r.prev == null || Math.abs(f.midi - r.prev) < 5);
        if (f.midi != null) r.prev = f.midi;
        stage.classList.toggle('hearing', voiced);
        if (!voiced) {
          if (r.v0 != null) {
            quiet += L.STEP;
            if (r.voice.length) r.gap = true;
            const sung = r.voice.length ? r.voice[r.voice.length - 1][0] : 0;
            if ((quiet >= QUIET && sung >= 0.5) || f.t - r.v0 > span + 1.2) endTurn(r);
          } else if (f.t > WAIT) endTurn(r);
          return;
        }
        quiet = 0;
        if (r.v0 == null) {
          r.v0 = f.t;
          r.a = f.midi;
        }
        r.frames.push(f);
        if (r.frames.length === 3) r.a = r.frames.map((x) => x.midi).sort((a, b) => a - b)[1];
        const k = (f.t - r.v0) / span;
        if (k > 1.15) { endTurn(r); return; }
        r.voice.push([k, w0 + (f.midi - r.a) * M.STRETCH, r.gap]);
        r.gap = false;
      },
    }).then(() => endTurn(r));
  }

  function endTurn(r) {
    if (r !== round || mode !== 'turn') return;
    clearTimeout(turnT);
    listener.cancel();
    stage.classList.remove('hearing');
    turnEl.classList.add('hide');
    rounds++;
    const res = listener.isOpen ? M.score(r.s.line, r.frames) : null;
    if (debug) {
      debug.textContent = `slide ${r.i + 1}` + (res ? ` · ${res.stars} stars, shape ${res.shape}, sung ${res.sung} s` : ' · no mic');
      debug.dataset.n = rounds;
    }
    mode = 'stars';
    showDone();
    if (res && res.stars) showStars(res.stars);
    turnT = setTimeout(() => { if (mode === 'stars') startSlide(); }, res && res.stars ? 2600 : 1200);
  }

  const STAR = '<svg viewBox="0 0 24 24"><path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 18l-6.4 3.4 1.4-7.1-5.3-5 7.2-.9z" fill="#ffc83d" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';
  function showStars(n) {
    starsEl.innerHTML = [0, 1, 2].map((k) => STAR.replace('<svg', k < n ? '<svg' : '<svg class="dim"')).join('');
    starsEl.classList.remove('hide');
    if (n === 3) confetti();
  }
  function confetti() {
    const cols = ['#ff4081', '#ffb300', '#7c4dff', '#00c2a8', '#42a5f5'];
    const b = board.getBoundingClientRect();
    const st = stage.getBoundingClientRect();
    for (let k = 0; k < 36; k++) {
      const d = document.createElement('div');
      d.className = 'bit';
      d.style.background = cols[k % cols.length];
      const x0 = b.left - st.left + b.width / 2;
      const y0 = b.top - st.top + b.height / 2;
      d.style.left = `${x0}px`;
      d.style.top = `${y0}px`;
      stage.append(d);
      const a = Math.random() * Math.PI * 2;
      const r = (0.15 + Math.random() * 0.25) * st.width;
      d.animate([
        { transform: 'translate(0,0) rotate(0)', opacity: 1 },
        { transform: `translate(${Math.cos(a) * r}px, ${Math.sin(a) * r * 0.7 + st.height * 0.2}px) rotate(${Math.random() * 720}deg)`, opacity: 0 },
      ], { duration: 1300 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => d.remove();
    }
  }

  function showDone() {
    doneB.classList.toggle('hide', !(rounds >= END_AFTER && ['slide', 'turn', 'stars'].includes(mode)));
  }

  // ---- the beginning and the end
  function toAsk() {
    skipB.classList.add('hide');
    toIdle();
    if (listener.isOpen) { startSlide(); return; }
    mode = 'ask';
    board.classList.remove('hide');
    round = null;
    askEl.classList.remove('hide');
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
    if (mode === 'ask') startSlide();
  }

  function toOutro() {
    clearTimeout(turnT);
    listener.close(); // the mic's light goes off
    stage.classList.remove('hearing');
    board.classList.add('hide');
    askEl.classList.add('hide');
    doneB.classList.add('hide');
    round = null;
    mode = 'outro';
    play(outro);
  }

  function tick() {
    if (cur) {
      if (mode === 'intro' && cur.over()) toAsk();
      else if (mode === 'slide' && (cur.t() >= round.s.off + OUT || cur.over())) startTurn();
      else if (mode === 'outro' && cur.over()) {
        mode = 'end';
        againB.classList.remove('hide');
        document.dispatchEvent(new Event('videos:done')); // Song Videos' way back (/videos/back.js)
      } else if (mode === 'ask' && cur === idle[mi] && cur.over()) toIdle();
    }
    if (!board.classList.contains('hide')) draw();
    requestAnimationFrame(tick);
  }

  function setMic(on) {
    micWanted = on;
    micB.classList.toggle('off', !on);
    micB.setAttribute('aria-pressed', String(on));
  }

  // iPads only let a video make sound after a tap: give every video its tap now
  function unlock() {
    for (const c of all) {
      c.v.play()?.catch(() => {});
      c.v.pause();
    }
  }

  playB.addEventListener('click', () => {
    playB.classList.add('hide');
    setTimeout(() => $('cover').classList.add('hide'), 300);
    try { ctx = new AudioContext(); } catch { ctx = null; }
    unlock();
    slides.forEach((c) => c.warm());
    mode = 'intro';
    skipB.classList.remove('hide');
    play(intro);
  });
  skipB.addEventListener('click', () => { if (mode === 'intro') toAsk(); });
  $('micOn').addEventListener('click', () => answer(true));
  $('noMic').addEventListener('click', () => answer(false));
  doneB.addEventListener('click', () => { if (['slide', 'turn', 'stars'].includes(mode)) toOutro(); });
  againB.addEventListener('click', () => {
    againB.classList.add('hide');
    rounds = 0;
    if (micWanted) {
      mode = 'ask';
      answer(true);
    } else {
      toIdle();
      board.classList.remove('hide');
      startSlide();
    }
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
