'use strict';
/* A Sailor Went to Sea: Kyle on a ship's deck. The intro, then the verse step by step (he
   stops to show each motion), then the first choice: Fast (all five verses, no stops) or Jumble
   (every motion at once). After either, the second choice: that one again, the other one, or
   Goodbye (the outro). End goes to the outro from anywhere after the intro.
   The five motions light up in the portholes along the top, and each one Kyle makes splashes. */
(function () {
  const S = window.SAILOR, A = window.SailorArt, LEAD = 0.05, $ = (s) => document.getElementById(s);
  const stage = $('stage'), picks = $('picks'), endB = $('end'), skipB = $('skip'), playB = $('play'), againB = $('again');

  // sizes: 1em = 1% of the stage width
  function fit() { stage.style.fontSize = (stage.getBoundingClientRect().width / 100) + 'px'; }
  addEventListener('resize', fit); fit();

  $('sky').innerHTML = A.sky();
  $('deck').innerHTML = A.deck();
  $('wash').innerHTML = '<svg viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true"><path d="M120 0 q40 30 0 60 q-40 30 0 60 q40 30 0 60 q-40 30 0 60 q40 30 0 60 H0 V0z" fill="#2b88cc"/><path d="M140 0 q40 30 0 60 q-40 30 0 60 q40 30 0 60 q-40 30 0 60 q40 30 0 60" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round"/></svg>';

  // ---- the portholes: the five motions
  const ports = {};
  for (const m of A.ORDER) {
    const d = document.createElement('div');
    d.className = 'port'; d.dataset.m = m; d.innerHTML = A.motion(m);
    $('bar').append(d); ports[m] = d;
  }
  $('bar').style.transform = 'translateX(-28%)';

  // ---- volume (iPads ignore a video's volume: there the slider is hidden)
  const CANVOL = (() => { const a = document.createElement('audio'); a.volume = 0.5; return a.volume === 0.5; })();
  let VOL = 1;
  try { VOL = +(localStorage.getItem('sailorvol') ?? 1); } catch (e) {}
  $('vol').value = VOL;
  $('vol').oninput = () => { VOL = +$('vol').value; try { localStorage.setItem('sailorvol', VOL); } catch (e) {} for (const c of all) c.vol(); };
  if (!CANVOL) $('vbox').classList.add('hide');

  // ---- Kyle: packed clips (Kyle above, his cut-out below), drawn with WebGL so the ship shows round him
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

  // ---- clips: one video each (a waiting loop has two, taking turns at its end). One that can't
  // play keeps time on a clock instead, so the song still goes on (Kyle just isn't there).
  const all = [];
  function Clip(name) {
    const spec = S[name], loops = spec.last != null, vids = [];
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
      t() {
        if (!clock) return vids[vi].currentTime;
        const t = clock.at + (performance.now() - clock.t0) / 1000;
        return loops && t > spec.last ? spec.first + ((t - spec.first) % (spec.last - spec.first)) : t;
      },
      over: () => !loops && (me.t() >= spec.dur - LEAD || (!clock && vids[0].ended)),
      start(at = 0) {
        vi = 0; clock = null; on = true;
        const v = vids[0];
        if (Math.abs(v.currentTime - at) > 0.03) v.currentTime = at;
        if (loops && Math.abs(vids[1].currentTime - spec.first) > 0.03) vids[1].currentTime = spec.first;
        if (CANVOL) v.volume = VOL;
        if (v.error) fake(); else v.play()?.catch((e) => { if (e?.name !== 'AbortError') fake(); });
      },
      stop() { on = false; clock = null; for (const v of vids) v.pause(); },
      // a loop's two videos take turns: at its end the other one, ready at its start, plays on
      tick() {
        if (!loops || clock || vids[vi].paused) return;
        const v = vids[vi];
        if (v.currentTime < spec.last - 0.02 && !v.ended) return;
        const w = vids[1 - vi];
        if (CANVOL) w.volume = VOL;
        w.play()?.catch(() => {});
        v.pause();
        vi = 1 - vi;
        setTimeout(() => { if (vids[vi] !== v) v.currentTime = spec.first; }, 60);
      },
      warm() { for (const v of vids) v.preload = 'auto'; },
      vol() { for (const v of vids) if (!v.paused) v.volume = VOL; },
    };
    for (const v of vids) v.addEventListener('error', fake);
    all.push(me);
    return me;
  }
  const C = {};
  for (const n of ['intro', 'step', 'choice1', 'wait1', 'fast', 'jumble', 'choice2', 'wait2', 'outro']) C[n] = Clip(n);

  // ---- a ship's bell when the choices come up (Web Audio, made here)
  let ac = null;
  function bell() {
    if (!ac) return;
    const t = ac.currentTime;
    for (const [f, g, d] of [[880, 0.12, 1.6], [2210, 0.05, 0.8], [1320, 0.04, 1.1]]) {
      const o = ac.createOscillator(), a = ac.createGain();
      o.frequency.value = f; a.gain.setValueAtTime(g * VOL, t); a.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(a).connect(ac.destination); o.start(t); o.stop(t + d);
    }
  }

  // ---- playing
  let cur = null, mode = 'idle', hi = 0, last = null, nextUp = null;
  function wash() { const w = $('wash'); w.classList.remove('go'); void w.offsetWidth; w.classList.add('go'); }
  function play(name, opts = {}) {
    if (cur && cur !== C[name]) cur.stop();
    cur = C[name]; mode = name; hi = 0;
    cur.start(0);
    if (opts.wash) wash();
    $('kyle').classList.remove('swap'); void $('kyle').offsetWidth; if (opts.wash) $('kyle').classList.add('swap');
    // the next ones, ready
    const next = { intro: ['step'], step: ['choice1', 'wait1'], choice1: ['wait1', 'fast', 'jumble'], wait1: ['fast', 'jumble'],
      fast: ['choice2', 'wait2'], jumble: ['choice2', 'wait2'], choice2: ['wait2', 'outro'], wait2: ['fast', 'jumble', 'outro'] }[name] || [];
    for (const n of next) C[n].warm();
  }

  function showPicks(which) {
    picks.replaceChildren();
    picks.classList.remove('go', 'show');
    const words = { fast: 'Fast', jumble: 'Jumble', bye: 'Goodbye' };
    for (const k of which) {
      const b = document.createElement('button');
      b.dataset.pick = k; b.setAttribute('aria-label', words[k] + (k === last ? ' again' : ''));
      b.innerHTML = `<span class="ring">${A.CHOICE[k]}</span><span class="word">${words[k]}</span>` +
        (k === last ? '<span class="again"><svg viewBox="0 0 10 10" aria-hidden="true"><path d="M5 1.5a3.5 3.5 0 1 1-3.3 2.4" stroke="#5d4300" stroke-width="1.2" fill="none" stroke-linecap="round"/><path d="M.8 1.6l1.4 2.9 2.7-1.4z" fill="#5d4300"/></svg></span>' : '');
      b.onclick = () => pick(k, b);
      picks.append(b);
    }
    void picks.offsetWidth;
    picks.classList.add('show');
    picks.classList.remove('hide');
    bell();
  }
  function hidePicks() { picks.classList.add('hide'); picks.replaceChildren(); }
  function pick(k, b) {
    if (mode !== 'wait1' && mode !== 'wait2') return;
    b.classList.add('pick'); picks.classList.add('go');
    mode = 'picked';
    setTimeout(() => {
      hidePicks();
      if (k === 'bye') toOutro();
      else { last = k; play(k, { wash: true }); }
    }, 380);
  }
  function toOutro() {
    hidePicks(); endB.classList.add('hide'); skipB.classList.add('hide');
    play('outro', { wash: true });
  }
  function finish() {
    if (cur) cur.stop();
    mode = 'done';
    lights([]);
    endB.classList.add('hide'); againB.classList.remove('hide');
    document.dispatchEvent(new Event('videos:done'));
  }
  // what comes after each part
  function after(name) {
    if (name === 'intro') { skipB.classList.add('hide'); endB.classList.remove('hide'); play('step', { wash: true }); }
    else if (name === 'step') play('choice1', { wash: true });
    else if (name === 'choice1') { play('wait1'); showPicks(['fast', 'jumble']); }
    else if (name === 'fast' || name === 'jumble') play('choice2', { wash: true });
    else if (name === 'choice2') { play('wait2'); showPicks(['fast', 'jumble', 'bye']); }
    else if (name === 'outro') finish();
  }

  // ---- the motions: which are lit, and a splash where each one lands
  function lights(on) { for (const m of A.ORDER) ports[m].classList.toggle('on', on.includes(m)); }
  function litNow(spec, t) {
    const vs = spec.verses || [];
    if (!vs.length) return [];
    if (mode === 'jumble') return t >= vs[0].at - 1.5 && t < vs[0].end + 0.6 ? A.ORDER : [];
    for (let i = 0; i < vs.length; i++) {
      // step by step: each motion lights while Kyle shows it, before its verse, and through it
      const from = mode === 'step' ? (i ? vs[i - 1].end + 0.4 : 0) : vs[i].at - 0.6;
      if (t >= from && t < vs[i].end + 0.4) return [vs[i].motion];
    }
    return [];
  }
  let ji = 0;
  function splash(h) {
    const [, motion, x, y] = h;
    const m = motion === 'all' ? A.ORDER[ji++ % 5] : motion;
    const s = document.createElement('div');
    s.className = 'splash';
    s.style.left = (13 + x * 30.375) + '%';
    s.style.top = (2.5 + y * 96) + '%';
    let html = '<b></b>';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.random() * 0.6;
      html += `<i style="--dx:${(Math.cos(a) * 5).toFixed(2)}em;--dy:${(Math.sin(a) * 5 - 2).toFixed(2)}em;animation-delay:${(Math.random() * 0.06).toFixed(2)}s"></i>`;
    }
    html += `<div class="pic" style="--px:${(x < 0.5 ? -4 : 4)}em">${A.motion(m)}</div>`;
    s.innerHTML = html;
    $('fx').append(s);
    setTimeout(() => s.remove(), 1200);
    const p = ports[m]; p.classList.remove('hit'); void p.offsetWidth; p.classList.add('hit');
  }

  function tick() {
    if (cur && mode !== 'done' && mode !== 'idle') {
      cur.tick();
      const t = cur.t(), spec = cur.spec;
      if (spec.hits) while (hi < spec.hits.length && spec.hits[hi][0] <= t + LEAD) { if (spec.hits[hi][0] > t - 0.4) splash(spec.hits[hi]); hi++; }
      lights(litNow(spec, t));
      if (mode !== 'picked' && cur.over()) after(cur.name);
    }
    if (pack) {
      const v = cur?.video?.();
      canvas.style.visibility = v && pack.draw(v) ? 'visible' : 'hidden';
    }
    requestAnimationFrame(tick);
  }

  // iPads only let a video make sound after a tap: give every video its tap now
  function unlock() {
    for (const c of all) for (const v of c.vids) { const p = v.play(); if (p) p.catch(() => {}); v.pause(); }
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume?.(); } catch (e) { ac = null; }
  }

  playB.onclick = () => {
    playB.classList.add('hide'); $('cover').classList.add('gone'); unlock();
    last = null; skipB.classList.remove('hide');
    C.step.warm();
    play('intro');
  };
  skipB.onclick = () => { if (mode === 'intro') after('intro'); };
  endB.onclick = () => { if (mode !== 'outro' && mode !== 'done' && mode !== 'intro') toOutro(); };
  againB.onclick = () => {
    againB.classList.add('hide'); last = null;
    endB.classList.remove('hide');
    play('step', { wash: true });
  };
  requestAnimationFrame(tick);
})();
