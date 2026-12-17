'use strict';
/* Miss White: inner hearing. Kyle says the verse on a night street; four pictures stand for its
   four lines (Miss White, the moon, the ghost, the lamppost). The intro (the board shows what he
   explains), then the whole verse said out loud, the pictures popping up on the say line as each
   line comes. Then the board's think line appears: the class taps pictures down to it (or back
   up), Go plays one of Kyle's seven takes at random, and every line whose picture is down is
   left silent, for the class to think. All of them down: the whole verse is silent. After each
   verse, they move pictures again and Go, or All done (or End, any time) for the outro.
   A soft count-in (four ticks, four lights) starts every verse. The line now glows on the
   board: yellow and hopping on the beat when it's said, purple when it's thought, with the
   picture in a thought cloud over Kyle. */
(function () {
  const S = window.MISS_WHITE, A = window.MissWhiteArt, LEAD = 0.05, $ = (s) => document.getElementById(s);
  const stage = $('stage'), board = $('board'), goBox = $('go'), endB = $('end'), skipB = $('skip'), playB = $('play'), againB = $('again');

  // sizes: 1em = 1% of the stage width
  function fit() { stage.style.fontSize = (stage.getBoundingClientRect().width / 100) + 'px'; }
  addEventListener('resize', fit); fit();

  $('night').innerHTML = A.scene();
  $('ghost').innerHTML = A.ghost();
  const cloud = $('cloud');
  cloud.querySelector('.puff').innerHTML = '<svg viewBox="0 0 100 80" preserveAspectRatio="none" aria-hidden="true"><path d="M22 66 C6 66 4 46 16 41 C10 24 28 12 40 19 C45 5 64 5 69 18 C82 10 98 24 90 40 C100 48 94 68 80 66 C74 78 58 78 53 71 C45 80 28 78 22 66Z" fill="#fff" stroke="#2b2340" stroke-width="3.6" stroke-linejoin="round"/></svg>';
  const cloudIn = document.createElement('div'); cloudIn.className = 'in'; cloud.append(cloudIn);

  // ---- the board: a band and a sign for each line, the empty spots, the four pictures
  const down = [false, false, false, false];
  const slots = $('slots');
  for (const k of ['say', 'think']) {
    const b = document.createElement('div'); b.className = 'band ' + k; board.prepend(b);
  }
  board.querySelector('.sign.say').innerHTML = A.SAY;
  board.querySelector('.sign.think').innerHTML = A.THINK;
  const pics = A.ORDER.map((k, i) => {
    for (const d of [0, 1]) {
      const s = document.createElement('div'); s.className = 'slot' + (d ? ' d' : ''); s.style.setProperty('--c', i); slots.append(s);
    }
    const p = document.createElement('button');
    p.className = 'pic'; p.dataset.k = k; p.style.setProperty('--c', i); p.innerHTML = A.pic(k);
    p.onclick = () => { if (mode !== 'wait') return; down[i] = !down[i]; place(); };
    slots.append(p);
    return p;
  });
  function place() {
    pics.forEach((p, i) => {
      p.classList.toggle('down', down[i]);
      p.setAttribute('aria-pressed', String(down[i]));
      p.setAttribute('aria-label', `${A.NAMES[A.ORDER[i]]}: ${down[i] ? 'think it' : 'say it'}`);
    });
  }
  place();
  const signs = { say: board.querySelector('.sign.say'), think: board.querySelector('.sign.think') };
  const bands = { say: board.querySelector('.band.say'), think: board.querySelector('.band.think') };
  const dots = [...$('count').children];

  // ---- volume (iPads ignore a video's volume; there the sound goes through Web Audio's gain)
  const CANVOL = (() => { const a = document.createElement('audio'); a.volume = 0.5; return a.volume === 0.5; })();

  // ---- Kyle: packed clips (Kyle above, his cut-out below), drawn with WebGL so the night shows round him
  function packer(canvas) {
    let gl = null;
    try { gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false }); } catch (e) { gl = null; }
    if (!gl) return null;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 uv;void main(){uv=vec2((p.x+1.)*.5,(1.-p.y)*.5);gl_Position=vec4(p,0.,1.);}'));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, 'precision mediump float;uniform sampler2D t;varying vec2 uv;void main(){vec3 c=texture2D(t,vec2(uv.x,uv.y*.5)).rgb;float a=texture2D(t,vec2(uv.x,.5+uv.y*.5)).g;a=smoothstep(.06,.94,a);gl_FragColor=vec4(c*a,a);}'));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return {
      draw(v) {
        if (!v || v.readyState < 2 || !v.videoWidth) return false;
        const w = v.videoWidth, h = Math.round(v.videoHeight / 2);
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
        try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v); } catch (e) { return false; }
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        return true;
      },
    };
  }
  const canvas = document.createElement('canvas');
  $('kyle').append(canvas);
  const pack = packer(canvas);

  // ---- sound: every clip goes through Web Audio, so a verse's thought lines can be turned
  // down exactly when they come (on iPads too). Made on Play (browsers start sound only then).
  let ac = null;
  function attach(v) {
    if (!ac || v._g) return;
    try {
      const g = ac.createGain();
      ac.createMediaElementSource(v).connect(g).connect(ac.destination);
      v._g = g;
    } catch (e) { v._g = null; }
  }

  // ---- clips: one video each (the waiting loop has two, taking turns at its end). One that
  // can't play keeps time on a clock instead, so the song still goes on (Kyle just isn't there).
  const all = [];
  function Clip(name, spec) {
    const loops = spec.last != null, vids = [];
    for (let i = 0; i < (loops ? 2 : 1); i++) {
      const v = document.createElement('video');
      v.src = spec.file; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'metadata';
      $('vids').append(v); vids.push(v);
    }
    let vi = 0, clock = null, on = false;
    const fake = () => { if (on && !clock) clock = { at: vids[vi].currentTime || 0, t0: performance.now() }; };
    const me = {
      name, spec, vids,
      video: () => (clock ? null : vids[vi]),
      real: () => !clock && !vids[vi].error,
      t() {
        if (!clock) return vids[vi].currentTime;
        const t = clock.at + (performance.now() - clock.t0) / 1000;
        return loops && t > spec.last ? spec.first + ((t - spec.first) % (spec.last - spec.first)) : t;
      },
      over: () => !loops && (me.t() >= spec.dur - LEAD || (!clock && vids[0].ended)),
      start(at = 0) {
        vi = 0; clock = null; on = true;
        const v = vids[0];
        for (const x of vids) attach(x);
        if (Math.abs(v.currentTime - at) > 0.03) v.currentTime = at;
        if (loops && Math.abs(vids[1].currentTime - spec.first) > 0.03) vids[1].currentTime = spec.first;
        if (CANVOL) v.volume = 1;
        if (v.error) fake(); else v.play()?.catch((e) => { if (e?.name !== 'AbortError') fake(); });
      },
      stop() { on = false; clock = null; for (const v of vids) v.pause(); },
      // the loop's two videos take turns: at its end the other one, ready at its start, plays on
      tick() {
        if (!loops || clock || vids[vi].paused) return;
        const v = vids[vi];
        if (v.currentTime < spec.last - 0.02 && !v.ended) return;
        const w = vids[1 - vi];
        if (CANVOL) w.volume = 1;
        w.play()?.catch(() => {});
        v.pause();
        vi = 1 - vi;
        setTimeout(() => { if (vids[vi] !== v) v.currentTime = spec.first; }, 60);
      },
      gain: () => (clock ? null : vids[vi]._g || null),
      warm() { for (const v of vids) v.preload = 'auto'; },
    };
    for (const v of vids) v.addEventListener('error', fake);
    all.push(me);
    return me;
  }
  const C = { intro: Clip('intro', S.intro), wait: Clip('wait', S.wait), outro: Clip('outro', S.outro) };
  const V = S.verses.map((spec, i) => Clip('v' + (i + 1), spec));

  // ---- the takes: each one once before any comes again, never the same twice running
  let bag = [], lastTake = -1, upcoming = null;
  function nextTake() {
    if (!bag.length) {
      bag = V.map((_, i) => i);
      for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
      if (bag[0] === lastTake && bag.length > 1) [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
    }
    return (lastTake = bag.shift());
  }

  // ---- what's silent: a line whose picture is down
  function quietAt(spec, t) {
    for (let i = 0; i < 4; i++) if (down[i] && t >= spec.lines[i][0] && t < spec.lines[i][1]) return true;
    return false;
  }
  function lineAt(spec, t) {
    for (let i = 0; i < 4; i++) if (t >= spec.lines[i][0] && t < spec.lines[i][1]) return i;
    return -1;
  }

  // Web Audio, a moment ahead: each turn down or up (at a hand-over between lines, where he's
  // nearly silent) and the count-in's ticks, put on the audio clock from where the clip is now.
  let planned = new Set();
  function plan(clip, t) {
    if (!ac || !clip.real() || ac.state !== 'running') return;
    const spec = clip.spec, g = clip.gain(), now = ac.currentTime, AHEAD = 0.25;
    if (g) {
      const edges = new Set(spec.lines.flat());
      for (const e of edges) {
        if (e <= t || e > t + AHEAD || planned.has('g' + e)) continue;
        planned.add('g' + e);
        const to = quietAt(spec, e + 0.001) ? 0 : 1, from = quietAt(spec, e - 0.001) ? 0 : 1;
        if (to === from) continue;
        const at = now + (e - t);
        g.gain.setValueAtTime(from, Math.max(now, at - 0.015));
        g.gain.linearRampToValueAtTime(to, at + 0.015);
      }
    }
    for (let k = 4; k >= 1; k--) {
      const e = spec.first - k * spec.beat;
      if (e <= t - 0.02 || e > t + AHEAD || planned.has('c' + k)) continue;
      planned.add('c' + k);
      tickSound(now + Math.max(0, e - t), k === 4);
    }
  }
  function tickSound(at, first) {
    const o = ac.createOscillator(), f = ac.createBiquadFilter(), a = ac.createGain();
    o.type = 'triangle'; o.frequency.value = first ? 1320 : 990;
    f.type = 'bandpass'; f.frequency.value = first ? 1320 : 990; f.Q.value = 2;
    a.gain.setValueAtTime(0.0001, at); a.gain.exponentialRampToValueAtTime(0.32, at + 0.004); a.gain.exponentialRampToValueAtTime(0.0001, at + 0.09);
    o.connect(f).connect(a).connect(ac.destination); o.start(at); o.stop(at + 0.12);
  }
  function chime() {
    if (!ac) return;
    const t = ac.currentTime;
    [[1046.5, 0], [1318.5, 0.09], [1568, 0.18]].forEach(([fq, d]) => {
      const o = ac.createOscillator(), a = ac.createGain();
      o.type = 'sine'; o.frequency.value = fq;
      a.gain.setValueAtTime(0.0001, t + d); a.gain.exponentialRampToValueAtTime(0.09, t + d + 0.01); a.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.9);
      o.connect(a).connect(ac.destination); o.start(t + d); o.stop(t + d + 1);
    });
  }

  // ---- playing
  let cur = null, mode = 'idle', first = false, ci = 0, lastBeat = -1;
  function play(clip) {
    if (cur && cur !== clip) cur.stop();
    cur = clip; ci = 0; lastBeat = -1; planned = new Set();
    const g = clip.gain?.() || clip.vids[0]._g;
    if (g && ac) { g.gain.cancelScheduledValues(ac.currentTime); g.gain.setValueAtTime(1, ac.currentTime); }
    clip.start(0);
    const k = $('kyle'); k.classList.remove('swap'); void k.offsetWidth; k.classList.add('swap');
  }
  function show(el, on) { el.classList.toggle('hide', !on); }
  function setRows(n) { board.dataset.rows = String(n); }

  function verse(isFirst) {
    first = isFirst;
    mode = 'verse';
    show(goBox, false);
    board.classList.remove('move');
    show(board, true);
    if (isFirst) { setRows(1); pics.forEach((p) => p.classList.add('out')); }
    const n = upcoming ?? nextTake(); upcoming = null;
    play(V[n]);
    stage.dataset.take = String(n + 1);
  }
  function waitHere() {
    mode = 'wait';
    lit(-1); dotsOff();
    $('ghost').className = '';
    if (first) { setRows(2); chime(); }
    first = false;
    pics.forEach((p) => p.classList.remove('out'));
    board.classList.add('move');
    show(goBox, true);
    play(C.wait);
    upcoming = nextTake(); V[upcoming].warm();
  }
  function toOutro() {
    mode = 'outro';
    show(goBox, false); show(board, false); board.classList.remove('move');
    lit(-1); dotsOff(); $('ghost').className = '';
    endB.classList.add('hide'); skipB.classList.add('hide');
    play(C.outro);
  }
  function finish() {
    if (cur) cur.stop();
    mode = 'done';
    show(againB, true);
    document.dispatchEvent(new Event('videos:done'));
  }
  function after() {
    if (mode === 'intro') { skipB.classList.add('hide'); resetBoard(); verse(true); }
    else if (mode === 'verse') waitHere();
    else if (mode === 'outro') finish();
  }
  function resetBoard() {
    down.fill(false); place();
    for (const k of ['say', 'think']) { signs[k].classList.remove('on'); bands[k].classList.remove('on'); }
    pics.forEach((p) => p.classList.remove('saying', 'thinking'));
  }

  // ---- what the board shows: the line now, said or thought
  function lit(li, quiet) {
    pics.forEach((p, i) => { p.classList.toggle('saying', i === li && !quiet); p.classList.toggle('thinking', i === li && !!quiet); });
    signs.say.classList.toggle('on', li >= 0 && !quiet); bands.say.classList.toggle('on', li >= 0 && !quiet);
    signs.think.classList.toggle('on', li >= 0 && !!quiet); bands.think.classList.toggle('on', li >= 0 && !!quiet);
    if (li >= 0 && quiet) { if (cloud.dataset.k !== A.ORDER[li]) { cloud.dataset.k = A.ORDER[li]; cloudIn.innerHTML = A.pic(A.ORDER[li]); } cloud.classList.add('on'); }
    else cloud.classList.remove('on');
    for (let i = 0; i < 4; i++) stage.classList.toggle('l' + i, i === li);
    stage.dataset.quiet = quiet ? '1' : '';
  }
  function dotsOff() { dots.forEach((d) => d.classList.remove('on')); board.classList.remove('counting'); }

  function verseTick(clip, t) {
    const spec = clip.spec;
    plan(clip, t);
    // the count-in
    for (let k = 4; k >= 1; k--) dots[4 - k].classList.toggle('on', t >= spec.first - k * spec.beat - 0.03 && t < spec.first + 0.2);
    board.classList.toggle('counting', t >= spec.first - 4.6 * spec.beat && t < spec.first + 0.5);
    // the first time through, each picture pops up as its line comes
    if (first) spec.lines.forEach(([a], i) => { if (t >= a - 0.1) pics[i].classList.remove('out'); });
    const li = lineAt(spec, t);
    lit(li, li >= 0 && down[li]);
    // on each beat, the line's picture hops (said) or breathes (thought)
    const b = Math.floor((t - spec.first) / spec.beat + 0.08);
    if (b !== lastBeat) {
      pics.forEach((p) => p.classList.remove('beat'));
      if (li >= 0 && b >= 0 && b < 16) { const p = pics[li]; void p.offsetWidth; p.classList.add('beat'); }
    }
    lastBeat = b;
    // the ghost: by the lamppost on "saw a ghost eating toast", halfway up it on "halfway up"
    const gh = $('ghost');
    const want = t >= spec.lines[3][1] + 0.3 ? '' : li === 2 ? 'pop' : li === 3 ? 'up' : gh.className;
    if (gh.className !== want) gh.className = want;
  }

  // the intro: the board shows what Kyle explains
  function cue(c) {
    const [, what, i] = c;
    if (what === 'rows') { show(board, true); setRows(2); pics.forEach((p) => p.classList.add('out')); }
    else if (what === 'pics') pics.forEach((p, j) => setTimeout(() => { if (mode === 'intro') p.classList.remove('out'); }, j * 180));
    else if (what === 'say') { pulse('say'); }
    else if (what === 'down' || what === 'up') { down[i] = what === 'down'; place(); pulse(what === 'down' ? 'think' : 'say'); }
    else if (what === 'all-down') { down.fill(true); place(); pulse('think'); }
    else if (what === 'all-up') { down.fill(false); place(); pulse('say'); }
    else if (what === 'hide') show(board, false);
  }
  function pulse(k) {
    signs[k].classList.add('on'); bands[k].classList.add('on');
    setTimeout(() => { signs[k].classList.remove('on'); bands[k].classList.remove('on'); }, 1600);
  }

  function tick() {
    if (cur && mode !== 'done' && mode !== 'idle') {
      cur.tick();
      const t = cur.t();
      if (mode === 'intro') { const cs = S.intro.cues || []; while (ci < cs.length && cs[ci][0] <= t) cue(cs[ci++]); }
      if (mode === 'verse') verseTick(cur, t);
      if (cur.over()) after();
    }
    if (pack) { const v = cur?.video?.(); if (v) pack.draw(v); }
    requestAnimationFrame(tick);
  }

  // iPads only let a video make sound after a tap: give every video its tap now
  function unlock() {
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume?.(); } catch (e) { ac = null; }
    for (const c of all) for (const v of c.vids) { attach(v); const p = v.play(); if (p) p.catch(() => {}); v.pause(); }
  }

  playB.onclick = () => {
    playB.classList.add('hide'); $('cover').classList.add('gone'); unlock();
    skipB.classList.remove('hide'); endB.classList.remove('hide');
    V.forEach((c) => c.warm());
    mode = 'intro'; resetBoard();
    play(C.intro);
  };
  skipB.onclick = () => { if (mode === 'intro') { show(board, false); after(); } };
  endB.onclick = () => { if (mode === 'intro' || mode === 'verse' || mode === 'wait') toOutro(); };
  $('next').onclick = () => { if (mode === 'wait') verse(false); };
  $('stop').onclick = () => { if (mode === 'wait') toOutro(); };
  againB.onclick = () => {
    show(againB, false);
    endB.classList.remove('hide');
    resetBoard();
    verse(true);
  };
  requestAnimationFrame(tick);
})();
