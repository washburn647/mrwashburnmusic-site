/* Riding in a Buggy: the intro (Skip), then the banjo loop with Start. Start plays the song
   (Kyle sings), then "Your turn" (Kyle keeps the beat, the banjo plays quietly) while the mic
   listens to each phrase. Sung: Kyle says so and they pick a place from the menu. Not heard,
   or no mic: Kyle says so and the buggy picks one (never one it went to lately). The globe
   flies there, then they look around the 360° view; Home goes back to the loop. Done plays
   the outro.

   Privacy: the mic is measured in memory while the song and the turn play (listen.js), and
   nothing is recorded, kept or sent. It closes for the outro and when the page is left.
   ?debug shows what each phrase heard; ?class judges loudness alone (a class singing). */
(function () {
  'use strict';
  const S = window.BUGGY;
  const L = window.EchoListen;
  const SC = window.BuggyScore;
  const AREAS = window.BUGGY_AREAS;
  const PLACES = window.BUGGY_PLACES.filter((p) => p.credit);
  const $ = (id) => document.getElementById(id);
  const stage = $('stage');
  const ring = $('ring');
  const micB = $('mic');
  const playB = $('play');
  const skipB = $('skip');
  const startB = $('start');
  const doneB = $('done');
  const againB = $('again');
  const homeB = $('home');
  const menu = $('menu');
  const stand = $('stand');
  const q = new URLSearchParams(location.search);
  const debug = q.has('debug') ? $('debug') : null;
  const loudOnly = q.has('class');
  const LEAD = 0.05;
  const DUCK = 0.22; // the video's volume in the turn (score.js's DUCK_DB)

  function fit() { stage.style.fontSize = `${stage.getBoundingClientRect().width / 100}px`; }
  addEventListener('resize', fit);
  fit();

  const listener = L.createListener();
  const globe = window.BuggyGlobe.create($('trip'));
  let ctx = null;
  let micWanted = true;
  const CANVOL = (() => { const a = document.createElement('audio'); a.volume = 0.5; return a.volume === 0.5; })();

  // ---- clips: one video each. One that can't play, or isn't filmed yet, keeps time on a
  // clock (a stand-in card shows its name).
  const all = [];
  function Clip(name, spec, rest = null) {
    const v = document.createElement('video');
    if (spec.file) v.src = spec.file;
    v.playsInline = true;
    v.preload = 'metadata';
    $('vids').append(v);
    const dur = spec.dur;
    let gen = 0;
    let fades = 0;
    let fake = null;
    function fade(to, ms, then) {
      const my = ++fades;
      const from = v.volume;
      const t0 = performance.now();
      (function f() {
        if (my !== fades) return;
        const k = Math.min(1, (performance.now() - t0) / ms);
        v.volume = from + (to - from) * k;
        if (k < 1) requestAnimationFrame(f);
        else then?.();
      })();
    }
    const me = {
      v,
      name,
      dur,
      t: () => (fake ? fake.at + (performance.now() - fake.t0) / 1000 : v.currentTime),
      over: () => me.t() >= dur - LEAD || (!fake && v.ended),
      start(at) {
        const my = ++gen;
        fades++;
        fake = null;
        me.fail = () => { if (my === gen && !fake) fake = { at: v.currentTime || at, t0: performance.now() }; };
        if (!spec.file) { fake = { at, t0: performance.now() }; return; }
        if (CANVOL) v.volume = 1;
        v.muted = false;
        if (Math.abs(v.currentTime - at) > 0.03) v.currentTime = at;
        if (v.error) me.fail();
        else v.play()?.catch(me.fail);
      },
      stop() {
        gen++;
        fake = null;
        const end = () => {
          v.pause();
          if (rest != null) v.currentTime = rest;
        };
        if (CANVOL && !v.paused) fade(0, 90, end);
        else end();
      },
      prep(at) {
        if (!spec.file) return;
        v.preload = 'auto';
        if (v.paused && Math.abs(v.currentTime - at) > 0.02) v.currentTime = at;
      },
      warm() { if (spec.file) v.preload = 'auto'; },
      duck(down) {
        if (!CANVOL) v.muted = down;
        else if (!v.paused) fade(down ? DUCK : 1, 70);
      },
      fail() {},
      stand: !spec.file,
    };
    v.addEventListener('error', () => me.fail());
    all.push(me);
    return me;
  }
  const intro = Clip('intro', S.intro);
  const idle = [0, 1].map(() => Clip('idle', S.idle, S.idle.first));
  const song = Clip('song', S.song, S.song.from);
  const turn = Clip('turn', S.turn, S.turn.from);
  const reactions = {};
  for (const [k, spec] of Object.entries(S.reactions)) reactions[k] = Clip(k, spec, 0);
  const outro = Clip('outro', S.outro);
  intro.warm();
  idle.forEach((c) => c.warm());

  let cur = null;
  let Z = 1;
  let hideT = 0;
  function play(clip, at) {
    if (cur && cur !== clip) cur.stop();
    clip.start(at);
    cur = clip;
    clip.v.style.zIndex = ++Z;
    clip.v.classList.add('on');
    stand.textContent = clip.stand ? clip.name : '';
    clearTimeout(hideT);
    hideT = setTimeout(() => { for (const c of all) if (c !== cur) c.v.classList.remove('on'); }, 250);
  }

  // cover, intro, idle, song, turn, judging, react, menu, trip, view, outro, end
  let mode = 'cover';
  let mi = 0;
  let pending = null; // the song, waiting for the loop's next beat
  let rounds = 0;
  let heard = null;
  let next = null; // what follows Kyle's reaction: 'menu' or a place
  const lastReact = {};
  const recent = [];

  function toIdle() {
    if (endSoon) { toOutro(); return; }
    mode = 'idle';
    skipB.classList.add('hide');
    homeB.classList.add('hide');
    mi ^= 1;
    play(idle[mi], S.idle.first);
    startB.classList.remove('hide');
    doneB.classList.remove('hide');
  }

  function nextBeat() {
    const { first, last } = S.idle;
    const beat = (last - first) / 32;
    const t = idle[mi].t() + 0.15;
    return Math.min(last, first + Math.max(0, Math.ceil((t - first) / beat)) * beat);
  }

  // ---- the song and the turn: each phrase measured, Kyle's to set the bar for theirs
  function startPass(clip, spec, kind) {
    mode = kind;
    heard.parts = spec.phrases.map((p, k) => ({ at: p[0], end: p[1], k }));
    heard.next = 0;
    play(clip, spec.from);
    if (kind === 'turn') setTimeout(() => { if (mode === 'turn') cur.duck(true); }, 30);
    listening(kind === 'turn');
  }

  function passTick() {
    const t = cur.t();
    const p = heard.parts[heard.next];
    if (p && t >= p.at) {
      heard.next++;
      if (t < p.end - 0.1 && listener.isOpen) {
        const slot = heard[mode];
        heard.waits.push(listener.listen({ for: p.end - t, frames: true }).then((r) => { slot[p.k] = r ? r.frames : []; }));
      }
    }
    if (cur.over()) {
      if (mode === 'song') startPass(turn, S.turn, 'turn');
      else endTurn();
    }
  }

  function endTurn() {
    const h = heard;
    mode = 'judging';
    listening(false);
    cur.duck(false);
    listener.cancel();
    mi ^= 1;
    play(idle[mi], S.idle.first);
    Promise.all(h.waits).then(() => {
      const res = SC.sung({
        mic: h.waits.length > 0 && listener.isOpen,
        phrases: S.turn.phrases.map((_, k) => ({ call: h.song[k] || [], echo: h.turn[k] || [], notes: S.notes[k] })),
        duck: CANVOL ? SC.DUCK_DB : SC.MUTE_DB,
        loudOnly,
      });
      if (debug) {
        debug.textContent = [`${res.reason}, sung ${res.presence}, phrases ok ${res.ok ?? 0}`,
          ...(res.phrases || []).map((p, k) => `${k + 1}: ${p.secs} s over ${p.bar} dB${p.tune == null ? '' : `, tune ${p.tune}`}`)].join(' · ');
      }
      next = res.sung ? 'menu' : pickPlace();
      react(pickReact(res.sung ? 'sung' : res.reason === 'nomic' ? 'nomic' : 'silent'));
    });
  }

  function pickReact(key) {
    const list = S.react[key];
    const fresh = list.filter((r) => r !== lastReact[key]);
    const r = fresh[Math.floor(Math.random() * fresh.length)] || list[0];
    lastReact[key] = r;
    return r;
  }
  function react(name) {
    mode = 'react';
    play(reactions[name], 0);
  }

  function pickPlace() {
    const fresh = PLACES.filter((p) => !recent.includes(p.id));
    const list = fresh.length ? fresh : PLACES;
    return list[Math.floor(Math.random() * list.length)];
  }

  // ---- the menu: a card per place, by area. A tap says its name; a second tap goes.
  let picked = null;
  let nameA = null;
  function buildMenu() {
    menu.replaceChildren();
    const rnd = document.createElement('button');
    rnd.className = 'spin';
    rnd.setAttribute('aria-label', 'Surprise me');
    rnd.innerHTML = '<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4.2" fill="#2f86d6"/><path d="M2.4 3.2c1 .2 1.6.9 1.4 1.8-.3.9.6 1.4 1.1 2.2M5.6 1.2c-.2 1 .5 1.6 1.4 1.5.8 0 1.5.6 1.9 1.4" stroke="#7cc46a" stroke-width="1.1" fill="none" stroke-linecap="round"/></svg>';
    rnd.addEventListener('click', () => go(pickPlace()));
    menu.append(rnd);
    for (const a of AREAS) {
      const ps = PLACES.filter((p) => p.area === a.id);
      if (!ps.length) continue;
      const sec = document.createElement('section');
      sec.style.setProperty('--c', a.color);
      const h = document.createElement('h2');
      h.textContent = a.name;
      const grid = document.createElement('div');
      grid.className = 'cards';
      for (const p of ps) {
        const b = document.createElement('button');
        b.className = 'place';
        b.dataset.id = p.id;
        const img = document.createElement('img');
        img.src = `views/${p.id}-card.jpg`;
        img.alt = '';
        img.loading = 'lazy';
        const s = document.createElement('span');
        s.textContent = p.name;
        b.append(img, s);
        b.addEventListener('click', () => {
          if (picked === p) return go(p);
          picked = p;
          for (const x of menu.querySelectorAll('.place')) x.classList.toggle('up', x === b);
          sayName(p);
        });
        grid.append(b);
      }
      sec.append(h, grid);
      menu.append(sec);
    }
  }
  function sayName(p) {
    if (!S.names) return;
    nameA?.pause();
    nameA = new Audio(`names/${p.id}.m4a`);
    nameA.play()?.catch(() => {});
  }
  function openMenu() {
    mode = 'menu';
    picked = null;
    for (const x of menu.querySelectorAll('.place')) x.classList.remove('up');
    menu.scrollTop = 0;
    menu.classList.remove('hide');
  }

  // ---- the trip, and looking around
  let viewer = null;
  async function go(p) {
    if (mode === 'trip') return;
    mode = 'trip';
    nameA?.pause();
    menu.classList.add('hide');
    recent.push(p.id);
    if (recent.length > 8) recent.shift();
    const shown = new Promise((resolve) => loadView(p, resolve));
    const there = await globe.fly(p);
    if (!there) return;
    await Promise.race([shown, new Promise((r) => setTimeout(r, 6000))]);
    if (mode !== 'trip') return;
    arrive();
    $('view').classList.add('on');
    setTimeout(() => globe.hide(), 600);
    mode = 'view';
    homeB.classList.remove('hide');
  }
  function loadView(p, done) {
    viewer?.destroy();
    $('credit').textContent = p.credit;
    $('view').classList.remove('on');
    viewer = window.pannellum.viewer('pano', {
      type: 'equirectangular',
      panorama: `views/${p.id}.jpg`,
      autoLoad: true,
      showControls: false,
      showZoomCtrl: false,
      showFullscreenCtrl: false,
      compass: false,
      keyboardZoom: true,
      mouseZoom: true,
      friction: 0.12,
      hfov: 100,
      minHfov: 50,
      maxHfov: 120,
      yaw: p.yaw || 0,
      pitch: p.pitch || 0,
      autoRotate: -2,
      autoRotateInactivityDelay: 8000,
      strings: { loadingLabel: '', loadButtonLabel: '' },
    });
    viewer.on('load', done);
    viewer.on('error', done);
  }
  let arriveN = -1;
  function arrive() {
    const files = S.arrive.filter(Boolean);
    if (!files.length) return;
    arriveN = (arriveN + 1 + Math.floor(Math.random() * (files.length - 1 || 1))) % files.length;
    const a = new Audio(files[arriveN]);
    a.play()?.catch(() => {});
  }
  function leaveView() {
    $('view').classList.remove('on');
    setTimeout(() => { viewer?.destroy(); viewer = null; }, 400);
    toIdle();
  }

  function ended() {
    mode = 'end';
    againB.classList.remove('hide');
    document.dispatchEvent(new Event('videos:done'));
  }

  function tick() {
    if (cur) {
      if (mode === 'intro') {
        if (cur.over()) toIdle();
      } else if (cur === idle[mi]) {
        const t = cur.t();
        if (pending && t >= pending.at - LEAD) {
          pending = null;
          startPass(song, S.song, 'song');
        } else if (t >= S.idle.last - LEAD) {
          mi ^= 1;
          play(idle[mi], S.idle.first);
        }
      } else if (mode === 'song' || mode === 'turn') passTick();
      else if (mode === 'react' && cur.over()) {
        mi ^= 1;
        play(idle[mi], S.idle.first);
        if (next === 'menu') openMenu();
        else go(next);
      } else if (mode === 'outro' && cur.over()) ended();
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  // ---- the mic
  let meter = 0;
  function listening(on) {
    const show = on && listener.isOpen;
    stage.classList.toggle('listening', show);
    clearInterval(meter);
    ring.style.setProperty('--lv', 0);
    if (show) meter = setInterval(() => ring.style.setProperty('--lv', listener.level.toFixed(2)), 50);
  }
  function setMic(on) {
    micWanted = on;
    micB.classList.toggle('off', !on);
    micB.setAttribute('aria-pressed', String(on));
  }
  async function openMic() {
    if (micWanted) setMic(await listener.open(ctx || undefined));
  }
  function unlock() {
    for (const c of all) {
      if (c.stand) continue;
      c.v.play()?.catch(() => {});
      c.v.pause();
    }
  }

  $('cover').addEventListener('error', () => $('cover').classList.add('hide'));
  buildMenu();
  playB.addEventListener('click', () => {
    playB.classList.add('hide');
    setTimeout(() => $('cover').classList.add('hide'), 300);
    try { ctx = new AudioContext(); } catch { ctx = null; }
    unlock();
    for (const c of idle) c.prep(S.idle.first);
    song.warm();
    turn.warm();
    mode = 'intro';
    skipB.classList.remove('hide');
    doneB.classList.remove('hide');
    play(intro, 0);
    openMic();
  });
  skipB.addEventListener('click', () => { if (mode === 'intro') toIdle(); });
  startB.addEventListener('click', () => {
    if (mode !== 'idle' || pending) return;
    ctx?.resume();
    startB.classList.add('hide');
    song.prep(S.song.from);
    turn.prep(S.turn.from);
    heard = { song: [], turn: [], waits: [], parts: [], next: 0 };
    pending = { at: nextBeat() };
    rounds++;
    Object.values(reactions).forEach((c) => c.warm());
  });
  homeB.addEventListener('click', () => { if (mode === 'view') leaveView(); });
  /* End: the outro now (in the intro, between rounds, at the menu or a view), or after this round. */
  let endSoon = false;
  function toOutro() {
    endSoon = false;
    doneB.classList.remove('armed');
    startB.classList.add('hide');
    doneB.classList.add('hide');
    skipB.classList.add('hide');
    homeB.classList.add('hide');
    menu.classList.add('hide');
    listener.close();
    mode = 'outro';
    play(outro, 0);
  }
  doneB.addEventListener('click', () => {
    if (mode === 'cover' || mode === 'outro' || mode === 'end') return;
    if (mode === 'intro' || mode === 'menu' || (mode === 'idle' && !pending)) toOutro();
    else if (mode === 'view') { endSoon = true; leaveView(); }
    else { endSoon = true; doneB.classList.add('armed'); }
  });
  againB.addEventListener('click', () => {
    againB.classList.add('hide');
    ctx?.resume();
    rounds = 0;
    endSoon = false;
    toIdle();
    openMic();
  });
  micB.addEventListener('click', () => {
    if (micWanted) {
      listener.close();
      setMic(false);
      listening(false);
    } else {
      setMic(true);
      if (mode !== 'cover' && mode !== 'outro' && mode !== 'end') openMic();
    }
  });
  addEventListener('pagehide', () => listener.close());
})();
