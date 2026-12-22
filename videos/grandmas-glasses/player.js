'use strict';
/* Grandma's Glasses: a rhyme with motions, in four sizes. Kyle stands in Grandma and Grandpa's
   living room; they sit in their armchairs and do each motion as he does. The intro, then the
   rhyme with the biggest glasses (his lowest voice). Then he asks "bigger or smaller?" and the
   class taps a button: the glasses and hats change one size, and that size's take plays (the
   smaller, the higher his voice). Smaller is there until they're teeny tiny, Bigger until they're
   the biggest. Once they've been teeny tiny, the finish flag is there too, whatever the size: it
   (or End, any time) plays the outro. */
(function () {
  const S = window.GRANDMAS_GLASSES, A = window.GrandmasGlassesArt, LEAD = 0.05, $ = (s) => document.getElementById(s);
  const stage = $('stage'), endB = $('end'), skipB = $('skip'), playB = $('play'), againB = $('again');
  const LAST = S.verses.length - 1;
  const ASK_AGAIN = 14; // seconds of nobody tapping before Kyle asks again (twice at most)

  // sizes: 1em = 1% of the stage width
  function fit() { stage.style.fontSize = (stage.getBoundingClientRect().width / 100) + 'px'; }
  addEventListener('resize', fit); fit();

  $('room').innerHTML = A.scene();
  const folks = window.grandmasFolks($('room').firstElementChild);
  const pick = { bigger: $('bigger'), smaller: $('smaller'), finish: $('finish') };
  pick.bigger.innerHTML = A.icon.bigger;
  pick.smaller.innerHTML = A.icon.smaller;

  // ---- volume (iPads ignore a video's volume; there the sound goes through Web Audio's gain)
  const CANVOL = (() => { const a = document.createElement('audio'); a.volume = 0.5; return a.volume === 0.5; })();

  // ---- Kyle: packed clips (Kyle above, his cut-out below), drawn with WebGL so the room shows round him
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

  // ---- sound: every clip goes through Web Audio (so the volume slider reaches it on iPads too),
  // and the little sounds are made there. Made on Play (browsers start sound only then).
  let ac = null;
  function attach(v) {
    if (!ac || v._g) return;
    try {
      const g = ac.createGain();
      ac.createMediaElementSource(v).connect(g).connect(ac.destination);
      v._g = g;
    } catch (e) { v._g = null; }
  }
  function tone(type, f0, f1, at, len, vol) {
    if (!ac) return;
    const t = ac.currentTime + at, o = ac.createOscillator(), a = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(vol, t + 0.02); a.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(a).connect(ac.destination); o.start(t); o.stop(t + len + 0.05);
  }
  // smaller slides up and bigger slides down, as Kyle's voice does
  const slide = (from, to) => { const f = (i) => 190 * Math.pow(2, i * 0.75); tone('triangle', f(from), f(to), 0, 0.42, 0.2); tone('sine', f(from) * 2, f(to) * 2, 0, 0.42, 0.07); };
  const pop = (i = 1) => tone('sine', 300 + 130 * i, 620 + 200 * i, 0, 0.1, 0.1);
  const ting = () => [1046.5, 1318.5, 1568].forEach((f, i) => tone('sine', f, f, i * 0.09, 0.7, 0.07));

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
  const Q = S.asks.map((spec, i) => Clip('q' + (i + 1), spec));

  // ---- playing
  let cur = null, mode = 'idle', size = 0, ci = 0, asked = 0, askI = 0, waited = 0, done = false;
  function play(clip) {
    if (cur && cur !== clip) cur.stop();
    cur = clip; ci = 0;
    clip.start(0);
    const k = $('kyle'); k.classList.remove('swap'); void k.offsetWidth; k.classList.add('swap');
  }
  function setSize(i, cat = i === LAST) { size = i; folks.size(i); folks.cat(cat); stage.dataset.size = String(i); }

  // the buttons: there (on), and ready to tap (live)
  function put(name, on) {
    const b = pick[name];
    if (on && b.classList.contains('out')) pop(name === 'smaller' ? 3 : name === 'bigger' ? 0 : 2);
    b.classList.toggle('out', !on);
    b.tabIndex = on ? 0 : -1;
  }
  const can = { bigger: () => size > 0, smaller: () => size < LAST, finish: () => done };
  function clear() { for (const n in pick) put(n, false); }

  function start() { mode = 'verse'; done = false; clear(); folks.here(true); folks.off(); setSize(0); verse(); }
  function verse() {
    mode = 'verse'; clear();
    folks.look(-1);
    for (const w of ['g', 'p']) folks.act(w, 'rest');
    play(V[size]);
    for (const i of [size - 1, size + 1]) V[i]?.warm();
  }
  function ask(again) {
    if (!again) asked = 0;
    mode = 'ask'; waited = 0;
    folks.sing(null); folks.look(0);
    play(Q[askI]);
    askI = (askI + 1) % Q.length;
  }
  function wait() {
    mode = 'wait'; waited = performance.now();
    for (const n in pick) put(n, can[n]());
    play(C.wait);
  }
  function choose(step) {
    if ((mode !== 'ask' && mode !== 'wait') || !V[size + step]) return;
    slide(size, size + step);
    setSize(size + step);
    verse();
  }
  function toOutro() {
    mode = 'outro'; clear();
    folks.here(true); folks.sing(null); folks.look(0);
    endB.classList.add('hide'); skipB.classList.add('hide');
    ting();
    play(C.outro);
  }
  function finish() {
    if (cur) cur.stop();
    mode = 'done';
    for (const w of ['g', 'p']) folks.act(w, 'rest');
    againB.classList.remove('hide');
    document.dispatchEvent(new Event('videos:done'));
  }
  function after() {
    if (mode === 'intro') { skipB.classList.add('hide'); start(); }
    else if (mode === 'verse') { if (size === LAST) done = true; ask(); }
    else if (mode === 'ask') wait();
    else if (mode === 'outro') finish();
  }

  // ---- the motions, when Kyle does them
  const MOVES = ['glasses', 'hat', 'fold', 'lap', 'glasses', 'hat', 'fold', 'that'];
  function verseTick(t) {
    const m = cur.spec.moves;
    while (ci < m.length && m[ci] <= t) {
      const who = ci < 4 ? 'g' : 'p', what = MOVES[ci];
      if (ci === 0 || ci === 4) folks.sing(who);
      if (ci === 4) folks.act('g', 'lap');
      folks.act(who, what);
      if (what === 'glasses' || what === 'hat') pop(size);
      ci++;
    }
  }
  // the buttons pop up as he says their words; the finish flag with the last
  function askTick(t) {
    const [b, s] = cur.spec.words;
    if (t >= b) put('bigger', can.bigger());
    if (t >= s) { put('smaller', can.smaller()); put('finish', can.finish()); }
  }
  // the intro and the outro: the room shows what Kyle says
  function cue([, what, arg]) {
    const both = (w) => { folks.act('g', w); folks.act('p', w); };
    if (what === 'g' || what === 'p') {
      folks.sing(what);
      if (arg === 'look') return;
      folks.act(what, arg);
      if (arg === 'glasses' || arg === 'hat') pop(size);
    } else if (what === 'arrive') { folks.here(true); pop(2); }
    else if (what === 'tiny') { if (size !== LAST) { slide(size, LAST); setSize(LAST, folks.state().p.hat); } }   // (the cat joins in once Grandpa's dressed up too)
    else if (what === 'size') setSize(arg);
    else if (what === 'smaller') { folks.sing(null); clear(); if (size < LAST) { slide(size, size + 1); setSize(size + 1); } }
    else if (what === 'big') { folks.sing(null); put('bigger', true); if (size !== 0) { slide(size, 0); setSize(0); } }
    else if (what === 'small') put('smaller', true);
    else if (what === 'off') { clear(); folks.off(); setSize(0); }
    else if (what === 'cheer') both('cheer');
    else if (what === 'wave') both('wave');
    else if (what === 'love') { both('kiss'); }
    else if (what === 'bye') both('wave');
  }

  function tick(ms) {
    if (cur && mode !== 'done' && mode !== 'idle') {
      cur.tick();
      const t = cur.t();
      if (mode === 'intro' || mode === 'outro') { const cs = cur.spec.cues; while (ci < cs.length && cs[ci][0] <= t) cue(cs[ci++]); }
      else if (mode === 'verse') verseTick(t);
      else if (mode === 'ask') askTick(t);
      if (mode === 'wait' && asked < 2 && performance.now() - waited > ASK_AGAIN * 1000) { asked++; ask(true); }
      else if (cur.over()) after();
    }
    folks.step(ms);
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
    V[0].warm(); C.wait.warm(); Q.forEach((c) => c.warm());
    mode = 'intro'; clear(); folks.here(false); setSize(1); folks.look(-1);
    play(C.intro);
  };
  skipB.onclick = () => { if (mode === 'intro') after(); };
  endB.onclick = () => { if (mode !== 'outro' && mode !== 'done' && mode !== 'idle') toOutro(); };
  pick.bigger.onclick = () => choose(-1);
  pick.smaller.onclick = () => choose(1);
  pick.finish.onclick = () => { if (done && (mode === 'ask' || mode === 'wait')) toOutro(); };
  againB.onclick = () => { againB.classList.add('hide'); endB.classList.remove('hide'); start(); };
  setSize(0); clear();
  requestAnimationFrame(tick);
})();
