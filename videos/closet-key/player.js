/* Closet Key ("I have lost my closet key in my lady's garden"): Mookie looks for the key in a
   garden maze while Kyle sings, or while the class does.

   Play, then Kyle's intro (Skip). Then two ways to play, picked on the garden:
   Find: the key hides itself in one of the spots, and the student walks Mookie through the
     maze (tap or drag, or the arrow keys) and looks in the spots (tap one, or Space). Kyle
     sings louder, and comes closer, the closer Mookie is to the key.
   Hide: Mookie covers his eyes while the student taps where the key goes. Then the class sings
     and Mookie looks, going by the singing (seek.js): louder as he gets closer, softer when he
     goes the wrong way. Kyle comes closer as they sing louder. The first time, Kyle warms the
     class up with a loud verse and a soft one, to learn how loud this room sings. With no mic,
     Mookie looks by himself.
   After a round, Done plays the goodbye.

   Privacy: Hide mode measures the mic in memory only (listen.js, loud.js): how loud, every
   40 ms, and nothing is recorded, kept or sent. The mic opens when Hide is picked and closes
   when the round ends (and when the page is left). ?debug shows where the key is and what the
   mic hears. */
(function () {
  'use strict';
  const S = window.CLOSET;
  const M = window.ClosetMaze;
  const A = window.ClosetArt;
  const $ = (id) => document.getElementById(id);
  const stage = $('stage');
  const q = new URLSearchParams(location.search);
  const debugEl = q.has('debug') ? $('debug') : null;
  const B = { play: $('play'), skip: $('skip'), find: $('find'), hide: $('hide'), done: $('done'), menu: $('menu'), again: $('again'), mic: $('mic') };
  const show = (...bs) => bs.forEach((b) => b.classList.remove('hide'));
  const hide = (...bs) => bs.forEach((b) => b.classList.add('hide'));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const now = () => performance.now() / 1000;
  const DUCK = 0.22; // Kyle's volume while the class sings: the mic should hear them, not him
  const WALK = 0.5; // Mookie's speed while he looks by himself, of his usual
  const GARDEN = { find: {}, hide: { loops: 0.85, gaps: 0.15 } }; // Hide's is more open: the class sings by what they see

  function fit() { stage.style.fontSize = `${stage.getBoundingClientRect().width / 100}px`; }
  addEventListener('resize', fit);
  fit();

  B.find.innerHTML = `${A.findIcon}<span class="lbl">Look and Find</span>`;
  B.hide.innerHTML = `${A.hideIcon}<span class="lbl">Hide It</span>`;

  /* Words for the student: what to do now. For ms, or until the next words (or none). */
  const sayEl = $('say');
  let sayTimer = 0;
  function say(text, ms = 0) {
    clearTimeout(sayTimer);
    if (!text) { sayEl.classList.add('hide'); sayEl.textContent = ''; return; }
    sayEl.textContent = text;
    sayEl.classList.remove('hide', 'pop');
    void sayEl.offsetWidth;
    sayEl.classList.add('pop');
    if (ms) sayTimer = setTimeout(() => say(''), ms);
  }

  let sound = null; // made on the first tap (browsers start sound only then)
  const garden = window.ClosetGarden.create({ scene: $('scene'), fx: $('fx'), sfx: (n) => sound?.sfx(n) });
  garden.debug = !!debugEl;
  const kyle = window.ClosetKyle.create($('kyle'));
  kyle.debug = !!debugEl;
  const listener = window.EchoListen.createListener();

  // ---- Kyle's clips. A loop has two videos, taking turns at its end. One not filmed yet (or
  // that can't play) keeps time on a clock; Kyle's last frame stays up.
  // They load one after another (feed): together, they stopped the intro on ordinary internet.
  // But a video in Safari (so on every iPad) makes sound only once it has had the tap on Play
  // itself, so there they all load with the page, and get it then (unlock).
  const SAFARI = 'webkitSetPresentationMode' in HTMLVideoElement.prototype;
  const STAND = { wait: 'banjo' };
  const all = [];
  function Clip(name, spec) {
    const loops = spec.last != null;
    const vids = [];
    for (let i = 0; spec.file && i < (loops ? 2 : 1); i++) {
      const v = document.createElement('video');
      v.playsInline = true;
      v.setAttribute('playsinline', '');
      v.preload = SAFARI && !/^(found|nudge|wait|loop|banjo)$/.test(name) ? 'metadata' : 'auto';
      if (SAFARI) v.src = spec.file;
      $('vids').append(v);
      vids.push(v);
    }
    let gen = 0;
    let vi = 0;
    let clock = null;
    let src = null;
    const span = loops ? spec.last - spec.first : 0;
    const me = {
      name,
      spec,
      vids,
      video: () => (clock ? null : vids[vi] || null),
      failed: () => !!clock && vids.length > 0, // filmed, but playing on a clock (it can't play)
      t() {
        if (!clock) return vids[vi]?.currentTime || 0;
        const t = clock.at + (performance.now() - clock.t0) / 1000;
        return loops && t > spec.last ? spec.first + ((t - spec.first) % span) : t;
      },
      over: () => !loops && (me.t() >= spec.dur - 0.05 || (!clock && !!vids[vi]?.ended)),
      loaded: () => !vids.length || !!vids[0].src, // or loading
      load() {
        const [v, w] = vids;
        if (me.loaded()) return;
        v.src = spec.file;
        // a loop's other video waits until this one is under way, to share its download
        if (w) v.addEventListener('loadeddata', () => { if (!w.src) w.src = spec.file; }, { once: true });
      },
      start(at = 0) {
        me.stop();
        me.load();
        const my = ++gen;
        const fake = () => {
          if (my !== gen || clock) return;
          clock = { at: vids[vi]?.currentTime || at, t0: performance.now() };
        };
        if (!vids.length) {
          clock = { at, t0: performance.now() };
          const buf = sound?.standIn(STAND[name] || name);
          if (buf) src = sound.play(buf, at, loops);
          return;
        }
        vi = 0;
        const v = vids[0];
        me.fail = fake;
        if (Math.abs(v.currentTime - at) > 0.03) v.currentTime = at;
        if (loops && Math.abs(vids[1].currentTime - spec.first) > 0.03) vids[1].currentTime = spec.first;
        if (v.error) fake();
        else v.play()?.catch(fake);
      },
      stop() {
        gen++;
        clock = null;
        src?.stop();
        src = null;
        for (const v of vids) v.pause();
      },
      /* A loop's videos take turns: at its end the other one, ready at its start, plays on. */
      tick() {
        if (!loops || clock || !vids.length || vids[vi].paused) return;
        const v = vids[vi];
        if (v.currentTime < spec.last - 0.02 && !v.ended) return;
        const w = vids[1 - vi];
        w.play()?.catch(me.fail);
        v.pause();
        vi = 1 - vi;
        setTimeout(() => { if (vids[vi] !== v) v.currentTime = spec.first; }, 60);
      },
      fail() {},
    };
    for (const v of vids) v.addEventListener('error', () => me.fail());
    all.push(me);
    return me;
  }
  const clips = {
    intro: Clip('intro', S.intro),
    wait: Clip('wait', S.wait),
    loop: Clip('loop', S.loop),
    found: S.found.map((s) => Clip('found', s)),
    hideIntro: Clip('hideIntro', S.hideIntro),
    warmup: Clip('warmup', S.warmup),
    banjo: Clip('banjo', S.banjo),
    nudge: S.nudge.map((s) => Clip('nudge', s)),
    bye: Clip('bye', S.bye),
  };
  /* One of several, never the same twice running. The one after it is picked now too, to load. */
  const line = []; // the clips still to load, the soonest needed first
  const nextOf = {};
  function oneOf(list, k) {
    const c = nextOf[k];
    const pool = list.length > 1 ? list.filter((x) => x !== c) : list;
    nextOf[k] = pool[Math.floor(Math.random() * pool.length)];
    line.push(nextOf[k]);
    return c;
  }
  clips.intro.load();
  line.push(clips.wait, clips.loop);
  oneOf(clips.found, 'found');
  line.push(clips.hideIntro, clips.banjo, clips.warmup);
  oneOf(clips.nudge, 'nudge');
  line.push(clips.bye);

  let cur = null;
  /* One clip loads at a time beside the one that's on, and starts to only while that one has a
     few seconds in hand. (One that's needed sooner loads when it starts.) */
  const IN_HAND = 8;
  let loading = clips.intro;
  function inHand(v) {
    for (let i = 0; i < v.buffered.length; i++) {
      if (v.buffered.start(i) > v.currentTime + 0.1 || v.buffered.end(i) < v.currentTime) continue;
      return v.buffered.end(i) > v.duration - 0.2 ? Infinity : v.buffered.end(i) - v.currentTime;
    }
    return 0;
  }
  function feed() {
    const on = cur?.video();
    if (on && !on.paused && inHand(on) < IN_HAND) return;
    const c = loading !== cur && loading;
    if (c) {
      // the browser still wants more of it: of either of a loop's videos
      if (c.vids.some((v) => v.src && !v.error && v.networkState !== v.NETWORK_IDLE)) return;
      // a loop's other video, if the first is done and it hasn't started yet
      const [v, w] = c.vids;
      if (w && !w.src && !v.error) { w.src = c.spec.file; return; }
    }
    while (line.length && line[0].loaded()) line.shift();
    loading = line.shift() || null;
    loading?.load();
  }
  if (!SAFARI) setInterval(feed, 300);

  function play(clip, at = 0, level = 1) {
    if (cur && cur !== clip) cur.stop();
    cur = clip;
    sound?.level(level, 0.02);
    clip.start(at);
    kyle.show(clip);
  }
  /* Plays a clip to its end: true, or false when something else plays first. */
  function through(clip, level = 1) {
    play(clip, 0, level);
    return new Promise((done) => {
      const f = () => {
        if (cur !== clip) done(false);
        else if (clip.over()) done(true);
        else setTimeout(f, 50);
      };
      f();
    });
  }
  /* The same, with Skip. */
  let skipNow = null;
  B.skip.addEventListener('click', () => skipNow?.());
  function skippable(clip, level = 1) {
    show(B.skip);
    return new Promise((done) => {
      const mine = () => end('skip');
      const end = (r) => {
        if (skipNow === mine) {
          skipNow = null;
          hide(B.skip);
        }
        done(r);
      };
      skipNow = mine;
      through(clip, level).then(end);
    });
  }

  // iPads only let a video make sound after a tap: give every video its tap now.
  function unlock() {
    for (const c of all) {
      for (const v of c.vids) {
        v.play()?.catch(() => {});
        v.pause();
      }
    }
  }

  function newGarden(kind) {
    garden.build(M.make(GARDEN[kind]));
    garden.onCell = null;
    garden.onPick = null;
    garden.onFound = null;
  }

  // ---- the mic (Hide mode)
  let micWanted = true;
  let micOn = false;
  let micTimer = 0;
  let ears = null; // listening this round (loud.js)
  let deaf = false; // Kyle's talking: the mic would hear him
  let cal = null; // how loud this room sings (the warm-up)
  let warmed = false;
  function setMic(on) {
    micOn = on;
    B.mic.classList.toggle('off', !on);
    B.mic.setAttribute('aria-pressed', String(on));
    clearInterval(micTimer);
    B.mic.style.setProperty('--lv', '0');
    if (!on) return;
    micTimer = setInterval(() => {
      const lv = listener.isOpen ? listener.level : 0;
      B.mic.style.setProperty('--lv', lv.toFixed(2));
      if (ears && !deaf) ears.push(lv * 55 - 70, now()); // listen.js's level, back in dB
    }, 40);
  }
  async function openMic() {
    if (!micWanted) return false;
    const ok = await listener.open(sound?.ctx || undefined);
    setMic(ok);
    return ok;
  }
  function closeMic() {
    listener.close();
    setMic(false);
  }
  addEventListener('pagehide', closeMic);
  /* The mic button: off, and on again, at any point in Hide (it goes by what it shows). */
  const HIDING = ['hideIntro', 'warmup', 'pick', 'tuck', 'seek'];
  B.mic.addEventListener('click', async () => {
    micWanted = !micOn;
    if (!micWanted) {
      closeMic();
      if (mode === 'warmup') skipNow?.();
      if (mode === 'seek') restartSeek();
      return;
    }
    if (!HIDING.includes(mode)) return;
    setMic(true); // shows on at once; off again if the mic can't open
    const ok = await openMic();
    if (!ok) {
      micWanted = false;
      return;
    }
    if (mode === 'seek') restartSeek();
  });

  // ---- the flow
  let mode = 'cover';
  let rounds = 0;
  let hidSeen = false;
  let hiding = false; // this round is Hide's

  B.play.addEventListener('click', () => {
    hide(B.play);
    setTimeout(() => $('cover').classList.add('hide'), 250);
    sound = window.ClosetSound.create();
    for (const c of all) for (const v of c.vids) sound.attach(v);
    if (SAFARI) unlock();
    newGarden('find');
    mode = 'intro';
    show(B.done);
    kyle.size(0.85);
    skippable(clips.intro).then(() => { if (mode === 'intro') toMenu(); });
  });

  function toMenu() {
    mode = 'menu';
    say('');
    stopSeek();
    if (micOn || listener.isOpen) closeMic();
    garden.mode = 'off';
    garden.pickable(false);
    garden.unpick();
    garden.pose('sit');
    skipNow = null;
    hide(B.skip, B.menu, B.mic, B.again);
    show(B.find, B.hide);
    show(B.done);
    play(clips.wait, S.wait.first, 0.6);
    kyle.size(0.8);
    B.find.focus({ preventScroll: true });
  }
  B.menu.addEventListener('click', () => { if (mode !== 'menu') toMenu(); });

  // Find: the student walks Mookie; Kyle's singing and size follow how close he is.
  B.find.addEventListener('click', async () => {
    if (mode !== 'menu') return;
    sound?.resume();
    mode = 'find';
    hiding = false;
    hide(B.find, B.hide);
    show(B.menu);
    newGarden('find');
    play(clips.loop, S.loop.first, 0.15);
    await garden.shuffle();
    if (mode !== 'find') return;
    const k = M.hideKey(garden.maze);
    garden.setKey(garden.spots.find((s) => s.id === k.id));
    garden.onFound = () => found();
    garden.mode = 'find';
    say('Find the key!', 3500);
  });

  async function found() {
    mode = 'found';
    garden.mode = 'off';
    stopSeek();
    if (listener.isOpen) closeMic();
    hide(B.menu, B.mic, B.skip);
    rounds++;
    say(hiding ? 'Mookie found it!' : 'You found it!');
    kyle.size(1);
    const clip = oneOf(clips.found, 'found');
    play(clip, 0, 1);
    await Promise.all([garden.celebrate(), through(clip)]);
    if (mode === 'found') toMenu();
  }

  // Hide: the student hides the key; the class sings Mookie to it.
  B.hide.addEventListener('click', async () => {
    if (mode !== 'menu') return;
    sound?.resume();
    mode = 'hideIntro';
    hiding = true;
    hide(B.find, B.hide);
    const mic = openMic();
    if (!hidSeen) {
      hidSeen = true;
      await skippable(clips.hideIntro);
      if (mode !== 'hideIntro') return;
    }
    await mic;
    if (mode !== 'hideIntro') return;
    show(B.mic);
    if (micOn && !warmed) {
      warmed = true;
      mode = 'warmup';
      await warmUp();
      if (mode !== 'warmup') return;
    }
    pick();
  });

  /* Kyle: "Sing it loud!", then "Now sing it soft": how loud this room's loud and soft are.
     Kyle is turned down while they sing, and grows with their singing. */
  function warmUp() {
    const clip = clips.warmup;
    const w = S.warmup;
    const loud = [];
    const soft = [];
    kyle.size(0.85);
    show(B.skip);
    play(clip, 0, 1);
    say('Sing with Kyle!');
    return new Promise((done) => {
      let timer = 0;
      const end = () => {
        if (!timer) return;
        clearInterval(timer);
        timer = 0;
        if (skipNow === end) {
          skipNow = null;
          hide(B.skip);
        }
        say('');
        if (loud.length >= 60 && soft.length >= 60) cal = window.ClosetLoud.create().calibrate(loud, soft);
        done();
      };
      skipNow = end;
      timer = setInterval(() => {
        if (cur !== clip || mode !== 'warmup') return end();
        const t = clip.t();
        const inLoud = t >= w.loud[0] && t < w.loud[1];
        const inSoft = t >= w.soft[0] && t < w.soft[1];
        sound?.level(inLoud || inSoft ? DUCK : 1, 0.1);
        const words = inLoud ? 'Sing it LOUD!' : inSoft ? 'Now sing it soft…' : 'Sing with Kyle!';
        if (sayEl.textContent !== words) say(words);
        if ((inLoud || inSoft) && listener.isOpen) {
          const db = listener.level * 55 - 70;
          (inLoud ? loud : soft).push(db);
          kyle.size(0.42 + 0.58 * Math.max(0, Math.min(1, (db + 62) / 32)));
        }
        if (clip.over()) end();
      }, 40);
    });
  }

  function pick() {
    mode = 'pick';
    show(B.menu, B.mic);
    newGarden('hide');
    garden.pose('cover');
    say('Hide the key! Tap a spot in the garden.');
    garden.mode = 'pick';
    garden.pickable(true);
    play(clips.wait, S.wait.first, 0.6);
    kyle.size(0.8);
    garden.onPick = async (spot) => {
      if (mode !== 'pick') return;
      mode = 'tuck';
      say('');
      garden.onPick = null;
      garden.mode = 'off';
      garden.pickable(false);
      garden.unpick();
      await garden.tuckKey(spot);
      if (mode !== 'tuck') return;
      garden.pose('happy');
      await wait(700);
      if (mode !== 'tuck') return;
      garden.pose('sit');
      seekRound(spot);
    };
  }

  // ---- Mookie looking, by the singing
  let seek = null;
  let going = false;
  let pend = null; // the step he takes next: { go, at, slow }
  let looking = false;
  let alone = false; // nobody singing for a while: he looks by himself, slowly
  let fastUntil = 0;
  let nudges = 0;
  let startT = 0;

  function seekRound(spot) {
    mode = 'seek';
    nudges = 0;
    play(clips.banjo, S.banjo.first, micOn ? DUCK : 1);
    newSeek(spot);
    garden.onCell = (cell) => { if (mode === 'seek') act(seek.next(cell, now()), cell); };
    startT = now() + (micOn ? 2.5 : 1.2); // a moment for the class to start singing
    say(micOn ? 'Sing to help Mookie find it! Louder when he gets close.' : 'Mookie is looking for the key…', micOn ? 6000 : 4000);
  }
  function newSeek(spot) {
    ears = micOn ? window.ClosetLoud.create(cal) : null;
    seek = window.ClosetSeek.create(garden.maze, spot, { ears, spots: garden.maze.spots });
    pend = null;
    alone = false;
    going = false;
  }
  /* The mic turned on or off mid-round: he starts over listening (or not), from where he is. */
  function restartSeek() {
    newSeek(garden.key);
    play(clips.banjo, S.banjo.first, micOn ? DUCK : 1);
    startT = now() + 1;
  }
  function stopSeek() {
    going = false;
    seek = null;
    ears = null;
    pend = null;
    deaf = false;
    if (garden.onCell) garden.onCell = null;
    garden.stop();
  }

  const spotIn = (cell) => garden.spots.find((s) => s.c === cell.c && s.r === cell.r);
  async function lookIn(cell) {
    const s = spotIn(cell);
    if (!s || s === garden.key) return;
    looking = true;
    await garden.open(s);
    looking = false;
  }

  function act(d, cell = garden.cat().from) {
    if (!d || mode !== 'seek') return;
    if (d.found) {
      going = false;
      seekFound();
      return;
    }
    if (d.quiet) nudge();
    if (d.back) alone = false;
    if (d.fast) {
      garden.speed(WALK * 1.3);
      fastUntil = now() + 2.5;
    }
    if (d.turn) {
      pend = null;
      if (!garden.turn()) act(seek.next(cell, now()), cell);
      return;
    }
    if (d.stay) {
      garden.pose('look');
      if (d.look) lookIn(cell).then(() => { if (mode === 'seek' && !garden.cat().moving) garden.pose('look'); });
      return;
    }
    if (!d.go) return;
    const speed = WALK * (d.slow ? window.ClosetSeek.SLOW : alone ? 0.6 : 1);
    if (!d.look && !d.wait && !looking) {
      garden.walkTo(d.go, null, speed);
      return;
    }
    pend = { go: d.go, at: now() + (d.wait || 0), speed };
    if (d.look) lookIn(cell);
  }

  async function nudge() {
    alone = true;
    if (micOn) say('Sing! Mookie is listening.', 4000);
    if (nudges >= 2 || deaf) return;
    nudges++;
    deaf = true;
    const clip = oneOf(clips.nudge, 'nudge');
    await through(clip, 1);
    if (mode !== 'seek') return;
    deaf = false;
    play(clips.banjo, S.banjo.first, micOn ? DUCK : 1);
  }

  async function seekFound() {
    mode = 'found!';
    await garden.open(garden.key);
    found();
  }

  function seekFrame() {
    const t = now();
    if (!going && t >= startT && !garden.cat().moving) {
      going = true;
      act(seek.next(garden.cat().from, t));
    }
    if (!going) return;
    if (!deaf) act(seek.tick(t));
    if (mode !== 'seek') return;
    if (pend && t >= pend.at && !looking && !garden.cat().busy && !garden.cat().moving) {
      const p = pend;
      pend = null;
      garden.walkTo(p.go, null, p.speed);
    }
    if (fastUntil && t > fastUntil) {
      fastUntil = 0;
      if (garden.cat().moving) garden.speed(WALK);
    }
  }

  // ---- goodbye
  // End, at any point: the round (or the intro) stops, the mic lets go, and Kyle says goodbye.
  B.done.addEventListener('click', async () => {
    if (mode === 'cover' || mode === 'bye' || mode === 'end') return;
    if (mode !== 'menu') toMenu();
    mode = 'bye';
    hide(B.find, B.hide, B.done, B.skip);
    kyle.size(0.9);
    await through(clips.bye);
    if (mode !== 'bye') return;
    mode = 'end';
    show(B.again);
    document.dispatchEvent(new Event('videos:done'));
  });
  B.again.addEventListener('click', () => { if (mode === 'end') toMenu(); });

  // ---- each frame
  function frame(ms) {
    garden.tick(ms);
    for (const c of all) c.tick();
    if (mode === 'find') {
      const c = garden.closeness();
      sound?.level(0.15 ** (1 - c), 0.15);
      kyle.size(0.42 + 0.58 * c);
    } else if (mode === 'seek' && seek) {
      seekFrame();
      kyle.size(0.42 + 0.58 * (ears ? ears.warmth : garden.closeness()));
    }
    kyle.tick(ms);
    if (debugEl) debugEl.textContent = debugText();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  function debugText() {
    const k = garden.key;
    const lines = [`${mode}${cur ? ` · ${cur.name} ${cur.t().toFixed(1)}s` : ''}${k ? ` · key ${k.c},${k.r} (${garden.stepsToKey()} steps, near ${garden.closeness().toFixed(2)})` : ''}`];
    if (ears) lines.push(`mic ${ears.level.toFixed(1)} dB, now ${ears.now.toFixed(1)}, hush ${ears.hush.toFixed(1)}, warm ${ears.warmth.toFixed(2)}${cal ? ` · loud ${cal.loud.toFixed(1)} soft ${cal.soft.toFixed(1)}` : ' · no warm-up'}`);
    if (seek) lines.push(`${seek.trying ? 'asking' : going ? 'looking' : 'ready'}${alone ? ', alone' : ''}${deaf ? ', Kyle talking' : ''}`);
    return lines.join('\n');
  }
})();
