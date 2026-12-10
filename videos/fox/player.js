/* Talk to the Fox (Arioso): Kyle's intro in the forest, then the fox and the student take turns.

   Play, then the intro (Skip): Kyle fades in in the forest and talks about the fox; when he
   motions to his left the fox pops up out of the bush and watches him. Kyle fades out, and the
   fox hops out front. Then, round and round:
     the fox sings one of his tunes (Kyle's fox voice, never the same one twice running),
     cups his ear and listens while the student sings back an answer of their own,
     and once they've finished (a moment of quiet), reacts:
       their own tune: he jumps for joy and a star goes up top;
       the fox's own tune again: he shakes his head, and a bubble says "your own tune, not mine";
       talking, or one note only (not a tune): he cups his ear and bouncing notes ask for singing;
       nothing heard: he tilts his head with a "?", and sings another.
   After four rounds End shows (the rounds keep going); End plays Kyle's outro (he fades in), the
   fox waves goodbye with him, and Kyle stays still at the end.

   Privacy: the mic is measured in memory while the student sings (/videos/echo/listen.js), and
   nothing is recorded, kept or sent. It closes for the outro and when the page is left.
   ?debug shows what each answer was judged as. */
(function () {
  'use strict';
  const S = window.FOX_SONG;
  const L = window.EchoListen;
  const C = window.FoxCopy;
  const $ = (id) => document.getElementById(id);
  const stage = $('stage');
  const world = $('world');
  const fx = $('fx');
  const micB = $('mic');
  const playB = $('play');
  const skipB = $('skip');
  const endB = $('end');
  const againB = $('again');
  const starsEl = $('stars');
  const debug = new URLSearchParams(location.search).has('debug') ? $('debug') : null;

  const ROUNDS = 4; // rounds before End shows
  const LISTEN = { max: 12, quiet: 1.3, nudge: 6, nomic: 6 }; // seconds
  const HOME = { x: 690, y: 975, s: 0.78 }; // in the bush, next to Kyle
  const OUT = { x: 1000, y: 1050, s: 1.12 }; // out front, for the rounds

  // ---- the stage
  $('back').innerHTML = window.FoxForest.back();
  $('front').innerHTML = window.FoxForest.front();
  $('bushBack').innerHTML = window.FoxForest.bush('back');
  $('bushFront').innerHTML = window.FoxForest.bush('front');
  function fit() {
    const w = stage.getBoundingClientRect().width;
    stage.style.fontSize = `${w / 100}px`;
    world.style.transform = `scale(${w / 1920})`;
  }
  addEventListener('resize', fit);
  fit();

  const fox = window.FoxFox.create($('foxLayer'));
  fox.place(HOME.x, HOME.y, HOME.s, false);
  const listener = L.createListener();
  let ctx = null;
  let micWanted = true;

  // ---- Kyle: a packed clip (Kyle above, his cut-out below), drawn with WebGL so the forest shows
  const kyleC = $('kyle');
  const pack = (() => {
    let gl = null;
    try { gl = kyleC.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false }); } catch { gl = null; }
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
        const w = v.videoWidth;
        const h = Math.round(v.videoHeight / 2);
        if (kyleC.width !== w || kyleC.height !== h) { kyleC.width = w; kyleC.height = h; gl.viewport(0, 0, w, h); }
        try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v); } catch { return false; }
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        return true;
      },
      clear() { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); },
    };
  })();

  // ---- Kyle's clips. One that can't play keeps time on a clock, so the fox goes on.
  function Clip(spec) {
    const v = document.createElement('video');
    v.src = spec.file;
    v.playsInline = true;
    v.preload = 'auto';
    $('vids').append(v);
    let fake = null;
    const me = {
      v,
      dur: spec.dur,
      t: () => (fake ? fake.at + (performance.now() - fake.t0) / 1000 : v.currentTime),
      over: () => me.t() >= spec.dur - 0.05 || (!fake && v.ended),
      start() {
        fake = null;
        v.currentTime = 0;
        // in gently (iPads can't turn a video down, and play it as is)
        v.volume = 0;
        const t0 = performance.now();
        (function up() { const k = Math.min(1, (performance.now() - t0) / 500); v.volume = k; if (k < 1) requestAnimationFrame(up); })();
        const fail = () => { if (!fake) fake = { at: v.currentTime || 0, t0: performance.now() }; };
        if (v.error) fail();
        else v.play()?.catch(fail);
      },
      stop() { fake = null; v.pause(); },
      playing: () => !!fake || !v.paused,
    };
    return me;
  }
  const intro = Clip(S.intro);
  const outro = Clip(S.outro);

  // ---- the fox's voice: one file, one phrase at a time
  const voice = new Audio(S.fox.file);
  voice.preload = 'auto';
  let sing = null; // { p, t0, fake, done }
  function singPhrase(p) {
    return new Promise((done) => {
      sing = { p, t0: performance.now(), fake: false, done };
      const fail = () => { if (sing) sing.fake = true; };
      try {
        voice.currentTime = p.at;
        voice.play()?.catch(fail);
      } catch { fail(); }
    });
  }
  function singT() {
    if (!sing) return 0;
    const wall = (performance.now() - sing.t0) / 1000;
    if (sing.fake) return wall;
    const t = voice.currentTime - sing.p.at;
    // a sound that hasn't started, or went somewhere else: keep time on the clock
    if (wall > 1.2 && (t < 0.05 || t > sing.p.dur + 1)) { sing.fake = true; voice.pause(); return wall; }
    return Math.max(0, t);
  }
  function stopSinging() {
    voice.pause();
    const s = sing;
    sing = null;
    s?.done();
  }

  // ---- little sounds: a happy chime, an "uh-uh", a pop
  function tone(f, at, len, type = 'sine', vol = 0.18) {
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = f;
    const t = ctx.currentTime + at;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + len + 0.05);
  }
  const SFX = {
    happy() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.09, 0.5, 'triangle', 0.16)); },
    copy() { tone(392, 0, 0.28, 'square', 0.06); tone(311, 0.26, 0.4, 'square', 0.06); },
    pop() { tone(520, 0, 0.12, 'sine', 0.2); tone(880, 0.06, 0.18, 'sine', 0.16); },
    hmm() { tone(440, 0, 0.18, 'triangle', 0.1); tone(587, 0.2, 0.3, 'triangle', 0.1); },
  };

  // ---- effects in the forest
  const COLORS = ['#ff7eb6', '#ffd23f', '#6fd3ff', '#9b7bff', '#7be07b', '#ff9a4d'];
  function spawn(cls, html, x, y, vars = {}, life = 2000) {
    const e = document.createElement('div');
    e.className = cls;
    e.innerHTML = html;
    e.style.left = `${x}px`;
    e.style.top = `${y}px`;
    for (const [k, v] of Object.entries(vars)) e.style.setProperty(k, v);
    fx.append(e);
    setTimeout(() => e.remove(), life);
    return e;
  }
  const mouthAt = () => { const h = fox.head(); return [h.x, h.y + 55 * h.s]; };
  function noteOut() {
    const [x, y] = mouthAt();
    spawn('note', Math.random() < 0.5 ? '♪' : '♫', x - 20 + Math.random() * 40, y - 60, { '--dx': `${(Math.random() * 2 - 1) * 160}px`, '--r': `${(Math.random() * 2 - 1) * 30}deg`, color: COLORS[(Math.random() * COLORS.length) | 0] }, 1900);
  }
  function noteIn() { // what the student sings, flying to the fox's ear
    const h = fox.head();
    const x0 = 1350 + Math.random() * 400;
    const y0 = 1080;
    const ex = h.x + 95 * h.s;
    const ey = h.y - 110 * h.s;
    spawn('heard', Math.random() < 0.5 ? '♪' : '♫', x0, y0, { '--dx': `${ex - x0}px`, '--dy': `${ey - y0}px`, color: COLORS[(Math.random() * COLORS.length) | 0] }, 1200);
  }
  const STAR = (c) => `<svg viewBox="-10 -10 20 20"><path d="M0 -9 L2.6 -3 L9 -2.8 L4 1.4 L5.6 8 L0 4.4 L-5.6 8 L-4 1.4 L-9 -2.8 L-2.6 -3 Z" fill="${c}" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
  function burst() {
    const h = fox.head();
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const d = 220 + Math.random() * 160;
      spawn('burst', STAR(COLORS[i % COLORS.length]), h.x, h.y, { '--dx': `${Math.cos(a) * d}px`, '--dy': `${Math.sin(a) * d}px`, '--r': `${Math.random() * 360}deg` }, 1400);
    }
  }
  let bubble = null;
  function say(html, ms) {
    bubble?.remove();
    const h = fox.head();
    bubble = spawn('bubble', html, h.x + 70 * h.s, h.y - 200 * h.s, {}, ms);
  }
  const ring = spawn('ring', '', 0, 0, {}, 1e12);
  function earRing(level) {
    const h = fox.head();
    ring.style.left = `${h.x + 95 * h.s}px`;
    ring.style.top = `${h.y - 110 * h.s}px`;
    ring.style.transform = `scale(${(1 + level * 1.6).toFixed(2)})`;
  }
  function addStar() {
    const s = document.createElement('span');
    s.innerHTML = STAR('#ffd23f');
    starsEl.append(s.firstChild);
    while (starsEl.children.length > 10) starsEl.firstChild.remove();
  }

  // ---- what's happening
  let mode = 'cover'; // cover, intro, rounds, outro, end
  let gen = 0; // bumped to stop a round in progress
  let rounds = 0;
  let lastPhrase = -1;
  let listening = false;
  let popped = false;
  let waved = false;
  const pick = () => {
    let i;
    do i = Math.floor(Math.random() * S.phrases.length); while (i === lastPhrase && S.phrases.length > 1);
    lastPhrase = i;
    return S.phrases[i];
  };
  const wait = (ms, my) => new Promise((r) => setTimeout(() => r(my === gen), ms));

  function show(el, on) { el.classList.toggle('hide', !on); }

  async function openMic() {
    if (!micWanted) return false;
    if (listener.isOpen) return true;
    const ok = await listener.open(ctx);
    if (!ok) { micWanted = false; micB.classList.add('off'); micB.setAttribute('aria-pressed', 'false'); }
    return ok;
  }

  function startIntro() {
    mode = 'intro';
    popped = false;
    fox.place(HOME.x, HOME.y, HOME.s, false);
    fox.set('hidden');
    world.classList.remove('fox-out');
    show(skipB, true);
    show(endB, false);
    kyleC.classList.add('on');
    intro.start();
  }

  function toRounds() {
    if (mode === 'rounds') return;
    intro.stop();
    kyleOut();
    mode = 'rounds';
    show(skipB, false);
    if (!popped) { popped = true; SFX.pop(); }
    fox.set('idle');
    // out of the bush, to the front
    world.classList.add('fox-out');
    fox.place(OUT.x, OUT.y, OUT.s);
    const my = ++gen;
    setTimeout(() => { if (my === gen) round(my); }, 900);
  }

  async function round(my) {
    // the fox sings
    const p = pick();
    fox.set('sing');
    await singPhrase(p);
    if (my !== gen) return;
    fox.set('listen');
    if (!(await wait(250, my))) return;
    // the student answers
    let res;
    if (await openMic()) {
      listening = true;
      let nudged = false;
      const t0 = performance.now();
      const nudge = setInterval(() => {
        if (my !== gen || !listening) return clearInterval(nudge);
        if (!nudged && (performance.now() - t0) / 1000 > LISTEN.nudge && listener.level < 0.3) { nudged = true; fox.set('nudge'); say('?', 1600); SFX.hmm(); }
      }, 200);
      const heard = await listener.listen({ for: LISTEN.max, quiet: LISTEN.quiet, frames: true, minDb: -60 });
      listening = false;
      clearInterval(nudge);
      if (my !== gen) return;
      res = heard ? C.check(p, heard.frames || []) : { outcome: 'silent', heard: 0, score: 0, sung: [] };
    } else {
      listening = true;
      if (!(await wait(LISTEN.nomic * 1000, my))) return;
      listening = false;
      res = { outcome: 'nomic', heard: 0, score: 0, sung: [] };
    }
    if (debug) debug.textContent = `${res.outcome} · score ${res.score} · shape ${res.shape ?? '-'} · rhythm ${res.rhythm ?? '-'} · bend ${res.bend ?? '-'} · heard ${res.heard}s · fox ${p.notes.map((n) => Math.round(n[0])).join(' ')} · sung ${res.sung.map(Math.round).join(' ')}`;
    // the fox reacts
    if (res.outcome === 'own' || res.outcome === 'nomic') {
      fox.set('happy');
      SFX.happy();
      burst();
      addStar();
    } else if (res.outcome === 'copy') {
      fox.set('copy');
      SFX.copy();
      say('<span class="b">♪♫</span><span class="x">=</span><span class="c">♪♫</span>', 2600);
    } else if (res.outcome === 'spoken') {
      // talking, or one note: sing it to me!
      fox.set('nudge');
      SFX.hmm();
      say('<span class="hop b">♪</span><span class="hop c">♫</span><span class="hop b">♪</span>', 2400);
    } else {
      fox.set('nudge');
      say('?', 1800);
      SFX.hmm();
    }
    if (!(await wait(res.outcome === 'copy' ? 2800 : 2300, my))) return;
    rounds++;
    if (rounds >= ROUNDS) show(endB, true);
    fox.set('idle');
    if (!(await wait(500, my))) return;
    round(my);
  }

  /* Kyle fades out where he stands (the last frame stays drawn while he fades) */
  let outT = 0;
  function kyleOut() {
    kyleC.classList.remove('on');
    clearTimeout(outT);
    outT = setTimeout(() => { if (!kyleC.classList.contains('on')) pack?.clear(); }, 700);
  }

  function startOutro() {
    gen++;
    listening = false;
    listener.cancel();
    listener.close();
    stopSinging();
    show(endB, false);
    show(skipB, false);
    bubble?.remove();
    mode = 'outro';
    waved = false;
    fox.set('watch');
    fox.place(HOME.x + 40, HOME.y, HOME.s);
    clearTimeout(outT);
    kyleC.classList.add('on');
    outro.start();
  }

  function finish() {
    mode = 'end';
    outro.stop(); // Kyle stays, still, on his last frame
    fox.set('wave');
    setTimeout(() => { if (mode === 'end') fox.set('idle'); }, 2600);
    show(againB, true);
    document.dispatchEvent(new Event('videos:done'));
  }

  // ---- buttons
  playB.addEventListener('click', () => {
    show(playB, false);
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    // iPads let a video or sound play only after a tap: give each its tap now
    // (not the intro, which starts now: pausing it after would stop it)
    for (const m of [outro.v, voice]) {
      const pr = m.play();
      pr?.then(() => { if (mode !== 'outro' && !(m === voice && sing)) m.pause(); }).catch(() => {});
    }
    openMic();
    startIntro();
  });
  skipB.addEventListener('click', () => { if (mode === 'intro') toRounds(); });
  endB.addEventListener('click', () => { if (mode === 'rounds') startOutro(); });
  againB.addEventListener('click', () => {
    show(againB, false);
    kyleOut();
    rounds = 0;
    starsEl.innerHTML = '';
    fox.place(HOME.x, HOME.y, HOME.s, false);
    fox.set('peek');
    mode = 'intro';
    popped = true;
    toRounds();
  });
  micB.addEventListener('click', () => {
    micWanted = !micWanted;
    micB.classList.toggle('off', !micWanted);
    micB.setAttribute('aria-pressed', String(micWanted));
    if (!micWanted) { listener.cancel(); listener.close(); } else if (mode === 'rounds') openMic();
  });
  addEventListener('pagehide', () => listener.close());

  // ---- every frame
  let lastNote = 0;
  let lastHeard = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    // Kyle
    let clip = null;
    if (mode === 'intro') clip = intro;
    else if (mode === 'outro') clip = outro;
    // drawn while his clip plays; after the outro his last frame stays
    if (clip && pack) pack.draw(clip.v);
    if (mode === 'intro') {
      const t = intro.t();
      if (!popped && t >= S.intro.pop) { popped = true; fox.set('peek'); SFX.pop(); setTimeout(() => { if (mode === 'intro') fox.set('watch'); }, 450); }
      if (intro.over()) toRounds();
    } else if (mode === 'outro') {
      const t = outro.t();
      if (!waved && t >= S.outro.wave) { waved = true; fox.set('wave'); setTimeout(() => { if (mode === 'outro') fox.set('watch'); }, 2600); }
      if (outro.over()) finish();
    }
    // the fox singing: his mouth follows Kyle's fox voice
    let mouth = 0;
    if (sing) {
      const st = singT();
      const i = Math.floor(st / S.fox.step);
      const m = sing.p.mouth;
      mouth = i >= 0 && i < m.length ? Number(m[i]) / 9 : 0;
      if (mouth > 0.4 && now - lastNote > 330) { lastNote = now; noteOut(); }
      if (st >= sing.p.dur || (!sing.fake && voice.ended)) stopSinging();
    }
    const level = listening ? listener.level : 0;
    if (listening && level > 0.35 && now - lastHeard > 220) { lastHeard = now; noteIn(); }
    ring.classList.toggle('on', listening && listener.isOpen);
    if (listening) earRing(level);
    fox.tick(now, { mouth, level });
    if (debug && !listening && mode !== 'rounds') debug.textContent = `${mode} · fox ${fox.mood} · t ${(mode === 'outro' ? outro : intro).t().toFixed(1)}`;
  }
  requestAnimationFrame(frame);
})();
