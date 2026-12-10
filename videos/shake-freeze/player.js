/* Shake and Freeze: a movement game. Kyle's intro (Skip), then the students pick a body part on
   Wiggles, the figure (tap it), or the whole body, or ? to let the game pick. Kyle says the part,
   then plays 1 to 4 of his shakes, picked at random: shake while his tambourine shakes, freeze
   when he hits it. Wiggles shakes that part with them, and freezes in a block of ice. Then they
   pick again. After four picks the finish flag pops up; it (or End) plays Kyle's goodbye, and
   the whole floor freezes over. */
(function () {
  'use strict';
  const S = window.SHAKE;
  const $ = (id) => document.getElementById(id);
  const stage = $('stage');
  const B = { play: $('play'), skip: $('skip'), end: $('end'), again: $('again'), rand: $('rand'), whole: $('whole'), finish: $('finish') };
  const show = (...bs) => bs.forEach((b) => b.classList.remove('hide'));
  const hide = (...bs) => bs.forEach((b) => b.classList.add('hide'));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const ROUNDS = 4; // picks before the finish flag
  const HOLD = 2.4; // seconds frozen, at least, after each hit
  const NAMES = { head: 'Head', hair: 'Hair', eyes: 'Eyes', ears: 'Ears', chin: 'Chin', arms: 'Arms', elbows: 'Elbows', hands: 'Hands', fingers: 'Fingers', thumbs: 'Thumbs', tummy: 'Tummy', hips: 'Hips', behind: 'Behind', legs: 'Legs', knees: 'Knees', feet: 'Feet', toes: 'Toes', body: 'Whole Body' };

  function fit() { stage.style.fontSize = `${stage.getBoundingClientRect().width / 100}px`; }
  addEventListener('resize', fit);
  fit();

  const scene = window.ShakeScene.create($('scene'), $('fx'));
  const fig = window.ShakeFigure.create($('fig'));
  const kyle = window.ShakeKyle.create($('kyle'));

  // ---- clips. One that can't play (no H.264 here, or it failed) keeps time on a clock instead.
  const all = [];
  function Clip(file, dur, warm) {
    const v = document.createElement('video');
    v.src = file;
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.preload = warm ? 'auto' : 'metadata';
    $('vids').append(v);
    let clock = null, gen = 0, stopAt = null;
    const me = {
      v,
      dur,
      video: () => (clock ? null : v),
      t: () => (clock ? clock.at + (performance.now() - clock.t0) / 1000 : v.currentTime),
      over: () => me.t() >= (stopAt ?? dur) - 0.03 || (!clock && v.ended),
      start(at = 0, until = null) {
        const my = ++gen;
        clock = null;
        stopAt = until;
        const fake = () => { if (my === gen && !clock) clock = { at: v.currentTime || at, t0: performance.now() }; };
        if (Math.abs(v.currentTime - at) > 0.03) v.currentTime = at;
        if (v.error) fake();
        else v.play()?.catch(fake);
      },
      stop() { gen++; clock = null; stopAt = null; v.pause(); },
      warm() { v.preload = 'auto'; },
    };
    v.addEventListener('error', () => { if (!clock) clock = { at: 0, t0: performance.now() }; });
    all.push(me);
    return me;
  }
  const intro = Clip(S.intro.file, S.intro.dur, true);
  const outro = Clip(S.outro.file, S.outro.dur);
  const shakes = S.shakes.map((s) => ({ ...s, clip: Clip(s.file, s.dur) }));
  const voice = Clip(S.names.file, 999, true);

  let cur = null; // Kyle's clip on the stage now
  function play(clip, at = 0) {
    if (cur && cur !== clip) cur.stop();
    cur = clip;
    clip.start(at);
  }
  function through(clip, each) {
    play(clip);
    return new Promise((done) => {
      const f = () => {
        if (cur !== clip) return done(false);
        each?.(clip.t());
        if (clip.over()) return done(true);
        setTimeout(f, 30);
      };
      f();
    });
  }

  // ---- shakes: a bag, so they all come round before any comes again
  let bag = [];
  function nextShake() {
    if (!bag.length) bag = shakes.slice().sort(() => Math.random() - 0.5);
    return bag.pop();
  }
  let ahead = []; // the next round's shakes, picked early so they load while the students choose
  function planRound() {
    const n = 1 + Math.floor(Math.random() * 4);
    ahead = Array.from({ length: n }, nextShake);
    for (const s of ahead) s.clip.warm();
  }

  // ---- the word, the count (a tambourine for each shake), the big FREEZE
  const TAMB = '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#E0B266" stroke="#2A2340" stroke-width="2.4"/><circle class="skin" cx="20" cy="20" r="12" fill="#FFF7E3"/>'
    + [0, 60, 120, 180, 240, 300].map((a) => `<circle cx="${(20 + 14.6 * Math.cos(a * Math.PI / 180)).toFixed(1)}" cy="${(20 + 14.6 * Math.sin(a * Math.PI / 180)).toFixed(1)}" r="3" fill="#FFD23F" stroke="#2A2340" stroke-width="1.4"/>`).join('') + '</svg>';
  const word = $('word'), count = $('count'), freezeT = $('freezeword'), prompt = $('prompt');
  function say(id) {
    word.textContent = id ? NAMES[id] : '';
    word.classList.toggle('hide', !id);
    word.classList.remove('pop');
    void word.offsetWidth;
    if (id) word.classList.add('pop');
  }
  function counter(n, done) {
    count.replaceChildren(...Array.from({ length: n }, (_, i) => {
      const d = document.createElement('span');
      d.className = i < done ? 'did' : i === done ? 'now' : '';
      d.innerHTML = TAMB;
      return d;
    }));
    count.classList.toggle('hide', !n);
  }
  function freezeWord(on, big = false) {
    freezeT.classList.toggle('hide', !on);
    freezeT.classList.toggle('big', big);
    freezeT.classList.remove('pop');
    void freezeT.offsetWidth;
    if (on) freezeT.classList.add('pop');
  }

  // ---- the game
  let state = 'cover', rounds = 0, lastPart = null, run = 0;
  function toStage(r) { // a part's place on the page, in the stage's 1920 × 1080
    const st = stage.getBoundingClientRect(), k = 1920 / st.width;
    return { left: (r.left - st.left) * k, top: (r.top - st.top) * k, right: (r.right - st.left) * k, bottom: (r.bottom - st.top) * k };
  }

  function choose() {
    state = 'choose';
    fig.mode('idle');
    fig.light(null);
    scene.mode('calm');
    freezeWord(false);
    say(null);
    counter(0, 0);
    show(B.rand, B.whole, B.end, prompt);
    stage.classList.add('picking');
    if (rounds >= ROUNDS) show(B.finish);
    if (!ahead.length) planRound();
  }

  async function pick(id) {
    if (state !== 'choose') return;
    state = 'round';
    const my = ++run;
    lastPart = id;
    stage.classList.remove('picking');
    hide(B.rand, B.whole, B.finish, prompt);
    fig.light(id);
    fig.part(id);
    say(id);
    // Kyle says the part
    const n = S.names.parts[id];
    if (n) {
      voice.start(n.at, n.at + n.dur);
      await wait(n.dur * 1000 + 250);
      voice.stop();
    } else await wait(900);
    if (my !== run) return;
    const round = ahead.length ? ahead : (planRound(), ahead);
    ahead = [];
    for (let i = 0; i < round.length; i++) {
      counter(round.length, i);
      if (!(await shakeOnce(round[i], my))) return;
    }
    counter(round.length, round.length);
    rounds++;
    planRound();
    await wait(300);
    if (my === run) choose();
  }

  /* One of Kyle's shakes: still until his tambourine starts, shake, Freeze! at the hit. */
  async function shakeOnce(s, my) {
    fig.mode('idle');
    scene.mode('calm');
    freezeWord(false);
    let hitAt = null;
    const ok = await through(s.clip, (t) => {
      if (my !== run) return;
      if (hitAt == null && t >= s.go - 0.08 && t < s.hit) {
        if (state !== 'shaking') { state = 'shaking'; fig.mode('shake'); scene.mode('shake'); }
      }
      if (hitAt == null && t >= s.hit) {
        hitAt = performance.now();
        state = 'frozen';
        fig.mode('freeze');
        scene.mode('freeze');
        scene.lines(null);
        freezeWord(true);
      }
    });
    if (my !== run || !ok) return false;
    if (hitAt == null) { hitAt = performance.now(); fig.mode('freeze'); scene.mode('freeze'); freezeWord(true); }
    const left = HOLD * 1000 - (performance.now() - hitAt);
    if (left > 0) await wait(left);
    if (my !== run) return false;
    // thaw
    fig.mode('idle');
    scene.mode('calm');
    freezeWord(false);
    state = 'round';
    await wait(450);
    return my === run;
  }

  async function finish() {
    if (state === 'cover' || state === 'outro' || state === 'end') return;
    const my = ++run;
    state = 'outro';
    stage.classList.remove('picking');
    hide(B.rand, B.whole, B.finish, B.end, B.skip, prompt);
    B.rand.classList.remove('call');
    voice.stop();
    say(null);
    counter(0, 0);
    freezeWord(false);
    fig.light(null);
    fig.part(null);
    fig.mode('wave');
    scene.mode('calm');
    const ok = await through(outro);
    if (!ok || my !== run) return;
    // and the last freeze: everything
    state = 'end';
    fig.mode('freeze');
    scene.mode('big');
    freezeWord(true, true);
    await wait(1600);
    if (my !== run) return;
    show(B.again);
    document.dispatchEvent(new Event('videos:done'));
  }

  // ---- ? : the light runs round the parts and lands on one
  async function roulette() {
    if (state !== 'choose') return;
    state = 'spin';
    const my = run;
    hide(B.rand, B.whole, B.finish, prompt);
    const parts = fig.parts.filter((p) => p !== lastPart);
    const order = parts.slice().sort(() => Math.random() - 0.5);
    const land = order[order.length - 1];
    let delay = 60;
    for (let i = 0; i < order.length; i++) {
      fig.light(order[i]);
      await wait(delay);
      delay *= 1.13;
      if (my !== run) return;
    }
    state = 'choose';
    pick(land);
  }

  // ---- the intro: Kyle shows them Wiggles, and the ? button
  async function startIntro() {
    state = 'intro';
    show(B.skip, B.end);
    fig.mode('idle');
    await through(intro, (t) => {
      if (state !== 'intro') return;
      fig.mode(t >= S.intro.figure[0] && t < S.intro.figure[1] ? 'wave' : 'idle');
      const tapping = t >= S.intro.tap[0] && t < S.intro.tap[1];
      if (tapping) fig.light(fig.parts[Math.floor(t * 5) % (fig.parts.length - 1)]);
      else fig.light(null);
      B.rand.classList.toggle('hide', !(t >= S.intro.ask[0]));
      B.rand.classList.toggle('call', t >= S.intro.ask[0] && t < S.intro.ask[1]);
      B.whole.classList.toggle('hide', !(t >= S.intro.ask[0]));
    });
    if (state !== 'intro') return;
    afterIntro();
  }
  function afterIntro() {
    hide(B.skip);
    B.rand.classList.remove('call');
    intro.stop();
    if (cur === intro) cur = null;
    choose();
  }

  // iPads only let a video make sound after a tap: give every video its tap now.
  function unlock() {
    for (const c of all) {
      c.v.play()?.catch(() => {});
      c.v.pause();
    }
  }

  B.play.addEventListener('click', () => {
    hide(B.play);
    setTimeout(() => $('cover').classList.add('hide'), 250);
    unlock();
    planRound();
    startIntro();
  });
  B.skip.addEventListener('click', () => { if (state === 'intro') { state = 'skipped'; afterIntro(); } });
  B.end.addEventListener('click', finish);
  B.finish.addEventListener('click', finish);
  B.rand.addEventListener('click', roulette);
  B.whole.addEventListener('click', () => pick('body'));
  B.again.addEventListener('click', () => {
    hide(B.again);
    rounds = 0;
    run++;
    choose();
  });
  fig.onPick = (id) => pick(id);

  // ---- once a frame
  function tick(now) {
    kyle.draw(cur?.video());
    fig.tick(now);
    if (state === 'shaking' && lastPart) scene.lines(toStage(fig.at(lastPart)));
    else scene.lines(null);
    scene.tick(now);
    $('kyle').classList.toggle('cold', state === 'frozen' || state === 'end');
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
