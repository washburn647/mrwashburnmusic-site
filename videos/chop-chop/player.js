'use strict';
/* Chop Chop Chippity Chop: soup, one food at a time. Kyle's intro (he teaches the motions, and the
   kitchen does what he says), then: he asks what goes in, six foods come down in the pantry, some
   for soup and some silly, and the students tap one. Kyle says its name, and one of his takes of
   the rhyme plays while the knife chops it on his beats: four chops, off with the bottom, off with
   the top, and what's left goes in the pot. Five foods fill it (the pot's glass shows how far), and
   then he stirs it and tastes it: all good food and it's a great soup; anything silly in there and
   he falls over. End does the same at any time with the soup as it is. Again starts a new one. */
(function () {
  const S = window.CHOP, F = window.ChopFoods, NAMES = window.CHOP_NAMES, HIT = window.ChopKitchen.HIT;
  const FULL = 5, GOOD = 4, SILLY = 2, LEAD = 0.05, AHEAD = 0.25;
  const $ = (s) => document.getElementById(s);
  const stage = $('stage'), endB = $('end'), skipB = $('skip'), playB = $('play'), againB = $('again');

  // sizes: 1em = 1% of the stage width
  function fit() { stage.style.fontSize = (stage.getBoundingClientRect().width / 100) + 'px'; }
  addEventListener('resize', fit); fit();

  const kit = window.ChopKitchen.create(stage), kyle = window.ChopKyle.create($('kyle'));

  // ---- sound. Made on Play (browsers start sound only then); every clip goes through it too, so
  // the volume slider reaches Kyle on iPads. The foods' names are decoded once, then played on cue.
  const CANVOL = (() => { const a = document.createElement('audio'); a.volume = 0.5; return a.volume === 0.5; })();
  let ac = null, snd = null, saying = null;
  const voices = {};
  function attach(v) {
    if (!ac || v._s) return;
    try { v._s = ac.createMediaElementSource(v); v._s.connect(ac.destination); } catch { v._s = null; }
  }
  function openSound() {
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume?.(); } catch { ac = null; }
    if (!ac || snd) return;
    snd = window.ChopSound.create(ac);
    for (const id of Object.keys(NAMES)) {
      const b = atob(NAMES[id][1]), a = new Uint8Array(b.length);
      for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
      try { ac.decodeAudioData(a.buffer, (d) => { voices[id] = d; }, () => {}); } catch { /* the word still shows */ }
    }
  }
  const sfx = (name, n, wait = 0) => { if (snd) snd.play(name, ac.currentTime + wait, n); };
  kit.sfx = sfx;
  // Kyle says a food; how long it takes him
  function speak(id) {
    if (ac && voices[id]) { saying = ac.createBufferSource(); saying.buffer = voices[id]; saying.connect(ac.destination); saying.start(); }
    return NAMES[id][0];
  }
  function hushed() { try { saying?.stop(); } catch { /* it's over */ } saying = null; }

  // ---- clips: one video each (the waiting loop has two, taking turns at its end). One that can't
  // play keeps time on a clock instead, so the game still goes on (Kyle just isn't there).
  // A clip loads when it's coming up (warm), because all of them at once hold up the one that's on
  // when the internet is slow. Safari (so every iPad) is the exception: there each video needs the
  // tap on Play itself before it may make sound, so they all get it, and load, then.
  const SAFARI = 'webkitSetPresentationMode' in HTMLVideoElement.prototype;
  const all = [];
  function Clip(name, spec, loops = false) {
    const vids = [];
    for (let i = 0; i < (loops ? 2 : 1); i++) {
      const v = document.createElement('video');
      v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto';
      $('vids').append(v); vids.push(v);
    }
    let vi = 0, clock = null, on = false;
    const load = () => { for (const v of vids) if (!v.src) v.src = spec.file; };
    const fake = () => { if (on && !clock) clock = { at: vids[vi].currentTime || 0, t0: performance.now() }; };
    const me = {
      name, spec,
      video: () => (clock ? null : vids[vi]),
      t: () => (clock ? clock.at + (performance.now() - clock.t0) / 1000 : vids[vi].currentTime),
      over: () => !loops && (me.t() >= spec.dur - LEAD || (!clock && vids[0].ended)),
      start() {
        load(); vi = 0; clock = null; on = true;
        for (const x of vids) { attach(x); if (Math.abs(x.currentTime) > 0.03) x.currentTime = 0; if (CANVOL) x.volume = 1; }
        if (vids[0].error) fake(); else vids[0].play()?.catch((e) => { if (e?.name !== 'AbortError') fake(); });
      },
      stop() { on = false; clock = null; for (const v of vids) v.pause(); },
      // the loop's two videos take turns: at its end the other one, ready at its start, plays on
      tick() {
        if (!loops || clock || vids[vi].paused) return;
        const v = vids[vi];
        if (v.currentTime < spec.dur - 0.06 && !v.ended) return;
        vi = 1 - vi;
        vids[vi].play()?.catch(() => {});
        v.pause();
        setTimeout(() => { if (vids[vi] !== v) v.currentTime = 0; }, 260);
      },
      seek(t) { if (clock) clock = { at: t, t0: performance.now() }; else vids[vi].currentTime = t; },
      warm() { load(); return me; },
      tap() { load(); for (const v of vids) { attach(v); v.play()?.catch(() => {}); v.pause(); } },
    };
    for (const v of vids) v.addEventListener('error', fake);
    all.push(me);
    return me;
  }
  const C = { intro: Clip('intro', S.intro).warm(), wait: Clip('wait', S.wait, true).warm(), good: Clip('good', S.good), bad: Clip('bad', S.bad) };
  const RHYMES = S.rhymes.map((spec, i) => Clip(`r${i + 1}`, spec)), ASKS = S.asks.map((spec, i) => Clip(`ask${i + 1}`, spec));

  // ---- what's playing, and what goes with it: things to do and sounds to make, at times into the clip
  let cur = null, mode = 'cover', run = 0, todo = [], di = 0, noises = [], ni = 0, each = null;
  function play(clip, plan = {}) {
    if (cur && cur !== clip) cur.stop();
    cur = clip;
    todo = (plan.todo || []).sort((a, b) => a[0] - b[0]); di = 0;
    noises = (plan.noises || []).sort((a, b) => a[0] - b[0]); ni = 0;
    each = plan.each || null;
    clip.start();
  }
  function setMode(m) { mode = m; stage.dataset.mode = m; }
  const later = (s, fn) => { const my = run; setTimeout(() => { if (my === run) fn(); }, s * 1000); };
  const shuffled = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

  // ---- a chop on a beat: the knife starts down HIT before it, so it lands with Kyle's hand
  const TRIPLE = (i) => i === 2 || i === 14; // "chippity"
  function chopAt(plan, t, i, len, kind) {
    plan.todo.push([t - HIT, () => { const y = kit.food.yFor(i), next = kit.food.yFor(Math.min(15, i + 1)); if (TRIPLE(i)) kit.knife.tap(y, next, len); else kit.knife.chop(y, next); }]);
    plan.todo.push([t, () => { if (i < 8) kit.food.cut(i); else kit.pot.hop(); }]);
    for (let j = 0; j < (TRIPLE(i) ? 3 : 1); j++) plan.noises.push([t + (j * len) / 3, (at) => (i < 8 ? snd.chop(kind, at, i + j, j ? 0.6 : 1) : snd.tok(at, j ? 0.6 : 1))]);
  }
  // the pieces going in, the middle one at t
  function landAt(plan, t, id) {
    [-0.1, -0.05, 0, 0.05, 0.1].forEach((d, j) => plan.noises.push([t + d, (at) => snd.play('plop', at, j)]));
    plan.noises.push([t + 0.2, (at) => snd.play(F.LIST[id].silly ? 'yuck' : 'yum', at)]);
    plan.todo.push([t - 0.4, () => { kit.pot.mood('wide'); kit.pot.look('up'); }]);
    plan.todo.push([t, () => { kit.pot.land(id); kit.pot.look(); }]);
  }

  // ---- the intro: the kitchen does what he's teaching (a carrot goes in)
  function introPlan() {
    const plan = { todo: [], noises: [] };
    const DO = {
      tummy: () => kit.tummy(),
      pot: () => { kit.pot.show(); sfx('pop'); sfx('thud', 0, 0.22); },
      help: () => { kit.pot.hop(2); later(0.3, () => kit.pot.hop(2)); },
      knife: () => { kit.knife.show(28); sfx('whoosh'); sfx('shine', 0, 0.25); },
      board: () => kit.board.show(),
      food: () => { kit.food.set('carrot'); sfx('pop'); sfx('thud', 0, 0.05); kit.knife.over(kit.food.yFor(0)); },
      say: (i) => kit.words.say(i),
      hush: () => kit.words.hush(),
      point: (where) => { kit.food.point(where); kit.knife.over(kit.food.yFor(where === 'top' ? 6 : 4)); },
      lift: (n) => { if (n === 1) kit.knife.hide(); kit.food.lift(n); },
      pantry: () => kit.pantry.open(['cucumber', 'cheese', 'sneakers', 'pizza', 'strawberries', 'drum'], () => {}),
      shut: () => { kit.pantry.close(); kit.knife.show(28); },
      tap: () => kit.knife.chop(28),
      full: () => { kit.knife.hide(); kit.pot.fill(5); kit.pot.hop(2); sfx('plop', 2); sfx('plop', 4, 0.12); },
      yum: () => { kit.pot.mood('yum', 1.6); sfx('yum'); },
    };
    const cues = S.intro.cues, land = cues.find((c) => c[1] === 'say' && c[2] === 11)[0];
    cues.forEach(([t, what, a], k) => {
      if (what === 'chop') {
        plan.todo.push([t - 0.03, () => kit.words.say(a)]);
        chopAt(plan, t, a, Math.min(0.6, (cues[k + 1]?.[0] ?? t + 0.5) - t), 'crunch');
      } else if (what === 'toss') plan.todo.push([t - 0.08, () => kit.food.toss(land - t + 0.08)]);
      else if (what === 'tap') { plan.todo.push([t - HIT, DO.tap]); plan.noises.push([t, (at) => snd.tok(at)]); } else plan.todo.push([t, () => DO[what](a)]);
    });
    landAt(plan, land, 'carrot');
    const beat = (n) => cues.find((c) => c[1] === 'chop' && c[2] === n)[0];
    plan.todo.push([beat(12) - 0.55, () => kit.knife.show(kit.food.yFor(12))], [beat(15) + 0.3, () => kit.knife.hide()]);
    return plan;
  }

  // ---- what's in the pantry: four for soup and two silly, never one that's in the soup already;
  // every food comes round before any comes again
  let soup = [], offered = [], picked = null, asked = 0;
  const decks = { good: [], silly: [] };
  function deal(kind, n) {
    const out = [], ids = Object.keys(F.LIST).filter((id) => F.LIST[id].silly === (kind === 'silly'));
    while (out.length < n) {
      if (!decks[kind].some((id) => !soup.includes(id) && !out.includes(id))) decks[kind] = shuffled(ids.filter((id) => !out.includes(id))).concat(decks[kind].filter((id) => out.includes(id)));
      const i = decks[kind].findIndex((id) => !soup.includes(id) && !out.includes(id));
      out.push(...decks[kind].splice(i, 1));
    }
    return out;
  }

  // ---- the takes of the rhyme: a plain one first; the quick one and the slow one once each
  // somewhere in the other four; none twice in a soup
  let takes = [], plain = [], askBag = [];
  function planTakes() {
    const next = () => { if (!plain.length) plain = shuffled(RHYMES.filter((c) => !c.spec.pace)); return plain.pop(); };
    const rest = shuffled([...RHYMES.filter((c) => c.spec.pace), next(), next()]);
    takes = [next(), ...rest];
    if (new Set(takes).size < takes.length) { plain = []; planTakes(); }
  }
  const askTop = () => { if (!askBag.length) askBag = shuffled(ASKS.slice(0, 6)); return askBag[askBag.length - 1]; };
  function nextAsk() {
    if (!soup.length) return ASKS[6];
    const c = askTop(); askBag.pop();
    return c;
  }

  // ---- a round: he asks, they pick, he says it, and the rhyme
  function ask(again = false) {
    setMode('ask');
    if (!again) { picked = null; asked = 0; }
    takes[soup.length]?.warm();
    play(nextAsk(), { todo: again ? [] : [[0.1, () => { offered = shuffled([...deal('good', GOOD), ...deal('silly', SILLY)]); kit.pantry.open(offered, pick); kit.pot.look('left'); }]] });
    askTop().warm();
  }
  function waitHere() {
    setMode('wait');
    play(C.wait);
    const my = asked;
    later(5, () => { if (mode === 'wait' && my === asked) kit.pantry.nudge(true); });
    later(13, () => { if (mode === 'wait' && my === asked && asked < 2) { asked++; ask(true); } });
  }
  function pick(i) {
    if (picked || (mode !== 'ask' && mode !== 'wait')) return;
    picked = offered[i];
    kit.pantry.nudge(false);
    const my = run;
    kit.pantry.take(i, (id) => { if (my === run) { kit.food.set(id); sfx('thud'); } }); // unless End came while it was in the air
    if (mode === 'wait') named();
  }
  function named() {
    const id = picked;
    setMode('name');
    if (cur !== C.wait) play(C.wait);
    const clip = takes[soup.length], long = speak(id);
    kit.words.name(F.LIST[id].name);
    takes[soup.length + 1]?.warm(); outroFor([...soup, id]).warm();
    // his first chop comes just after the name, once the food's on the board
    const start = clip.spec.say ? long + 0.1 : Math.max(long + 0.32, 0.95) - clip.spec.beats[0];
    later(Math.max(0, start), () => rhyme(clip, id));
  }
  function rhyme(clip, id) {
    setMode('rhyme');
    stage.dataset.take = clip.name;
    const b = clip.spec.beats, plan = { todo: [], noises: [] }, kind = F.LIST[id].snd;
    b.forEach((t, i) => {
      plan.todo.push([t - 0.03, () => kit.words.say(i)]);
      if (i < 8 || i > 11) chopAt(plan, t, i, (b[i + 1] ?? t + b[i] - b[i - 1]) - t, kind);
    });
    plan.todo.push([Math.max(0, b[0] - 0.5), () => { kit.knife.show(kit.food.yFor(0)); kit.pot.look('left'); }]);
    if (clip.spec.say) plan.todo.push([0, () => kit.words.hush()]);
    plan.todo.push([b[7] + 0.22, () => kit.knife.hide()], [b[8] - 0.04, () => kit.food.lift(1)], [b[9] - 0.06, () => kit.food.lift(2)]);
    plan.todo.push([clip.spec.toss - 0.1, () => { kit.food.toss(b[11] - clip.spec.toss + 0.1); soup.push(id); }]);
    plan.todo.push([Math.max(b[11] + 0.06, b[12] - 0.46), () => kit.knife.show(kit.food.yFor(12))], [b[15] + 0.24, () => { kit.knife.hide(); kit.words.hush(); }]);
    landAt(plan, b[11], id);
    play(clip, plan);
  }

  // ---- the ending: he stirs it and tastes it
  const curve = (keys, t) => { let i = 1; while (i < keys.length - 1 && keys[i][0] < t) i++; const [a, b] = [keys[i - 1], keys[i]], u = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * u * u * (3 - 2 * u); };
  const outroFor = (went) => (went.some((id) => F.LIST[id].silly) ? C.bad : C.good);
  function outro() {
    run++;
    hushed();
    setMode('outro');
    endB.classList.add('hide'); skipB.classList.add('hide');
    const went = soup.slice(), clip = outroFor(went), bad = clip === C.bad, s = clip.spec;
    kit.board.show(); kit.pot.show();
    for (const id of went.slice(kit.pot.count)) kit.pot.land(id); // End while the last one was in the air
    kit.words.hush(); kit.pantry.close(); kit.food.clear(); kit.knife.hide(); kit.pot.look();
    const plan = { todo: [], noises: [] }, on = (t, fn) => plan.todo.push([t, fn]), stirred = [s.stir[0][0], s.stir[s.stir.length - 1][0]], held = [s.taste[0][0], s.taste[s.taste.length - 1][0]];
    on(0.05, () => { kit.pot.toKyle(); kit.pot.look('up'); });
    on(0.8, () => { if (went.length) kit.menu.show(went); });
    for (let t = stirred[0] + 0.1; t < stirred[1] - 0.2; t += 0.62) plan.noises.push([t, (at) => snd.play('slosh', at)]);
    on(held[0] - 0.3, () => sfx('pop'));
    on(s.dip, () => { sfx('slosh'); });
    const turn = bad ? [[held[0], -66], [s.dip - 0.32, -70], [s.dip, 62], [s.sip[0] - 0.12, 4], [s.sip[0], -5], [s.sip[1], -7], [s.sip[1] + 0.5, -42], [held[1], -42]]
      : [[held[0], -62], [s.dip - 0.2, -62], [s.dip, 70], [s.sip[0] - 0.25, 6], [s.sip[0], -6], [s.sip[1], -8], [s.sip[1] + 0.5, -36], [held[1], -40]];
    plan.each = (t) => {
      kit.pot.stir(s.stir, t);
      if (t > held[0] - 0.3 && t < held[1]) kit.taster.at(s.taste, t, curve(turn, t), t > s.dip && t < s.sip[1]);
    };
    on(held[1], () => kit.taster.drop());
    if (bad) {
      on(s.smell, () => { kit.pot.smell(true); kit.pot.mood('yuck'); });
      on(s.funny, () => { kit.menu.mood('smelly'); sfx('yuck'); });
      on(s.sip[1] + 0.9, () => { kit.menu.mood(''); sfx('grumble'); });
      on(s.turn, () => kit.tummy()); // he feels it, and gulps
      on(s.uhoh + 0.1, () => { kit.tummy(); kit.pot.mood('ill'); });
      on(s.fall, () => sfx('swoop'));
      on(s.thump, () => { kit.thump(); sfx('thump'); kit.menu.mood('smelly'); kit.dizzy(true); sfx('dizzy', 0, 0.45); });
    } else {
      on(s.sip[0], () => kit.pot.mood('wide'));
      on(s.yum, () => { kit.pot.mood('yum'); kit.pot.hop(2); kit.menu.mood('glad'); kit.confetti(14); sfx('tada'); });
      on(s.cheer, () => { kit.confetti(30); kit.pot.hop(2); });
    }
    play(clip, plan);
  }
  function finish() {
    setMode('done');
    if (cur === C.good) play(C.wait); else cur.stop();
    kit.board.aside();
    againB.classList.remove('hide');
    document.dispatchEvent(new Event('videos:done'));
  }

  // ---- a new soup
  function begin() {
    run++;
    skipB.classList.add('hide'); endB.classList.remove('hide');
    soup = []; picked = null;
    kit.ready();
    planTakes();
    ask();
  }
  function after() { // the clip's over
    if (mode === 'intro') begin();
    else if (mode === 'ask') { if (picked) named(); else waitHere(); } else if (mode === 'rhyme') { if (soup.length >= FULL) outro(); else ask(); } else if (mode === 'outro') finish();
  }

  function tick() {
    if (cur) {
      cur.tick();
      const t = cur.t();
      while (ni < noises.length && noises[ni][0] <= t + AHEAD) { const [at, fn] = noises[ni++]; if (snd && at > t - 0.2) fn(ac.currentTime + Math.max(0, at - t)); }
      while (di < todo.length && todo[di][0] <= t) { const clip = cur; todo[di++][1](); if (cur !== clip) break; }
      each?.(t);
      if (mode !== 'done' && cur.over()) after();
      const v = cur?.video();
      if (v) kyle.draw(v);
    }
    requestAnimationFrame(tick);
  }

  playB.onclick = () => {
    playB.classList.add('hide'); $('cover').classList.add('gone');
    openSound();
    if (SAFARI) for (const c of all) c.tap();
    skipB.classList.remove('hide'); endB.classList.remove('hide');
    ASKS[6].warm();
    setMode('intro');
    play(C.intro, introPlan());
  };
  skipB.onclick = () => { if (mode === 'intro') begin(); };
  endB.onclick = () => { if (mode !== 'cover' && mode !== 'outro' && mode !== 'done') outro(); };
  againB.onclick = () => {
    if (mode !== 'done') return;
    againB.classList.add('hide');
    const down = soup.some((id) => F.LIST[id].silly);
    begin();
    // after a bad one he comes back up from behind the counter
    if (down) { $('kyle').animate([{ transform: 'translateY(37em)' }, { transform: 'translateY(37em)', offset: 0.2 }, { transform: 'translateY(-1.4em)', offset: 0.75 }, { transform: 'none' }], { duration: 620, easing: 'ease-out' }); sfx('hop', 0, 0.12); }
  };
  addEventListener('keydown', (e) => { if (/^[1-6]$/.test(e.key) && kit.pantry.open_) pick(+e.key - 1); });
  // ?debug: what's playing and where it is, and a way to jump it to t seconds
  if (/[?&]debug\b/.test(location.search)) window.chop = { kit, now: () => [cur?.name, cur?.t(), mode], seek: (t) => cur?.seek(t), soup: (ids) => { soup = ids.slice(); }, takes: (list) => { takes = list.map((n) => RHYMES[n - 1]); } };
  requestAnimationFrame(tick);
})();
