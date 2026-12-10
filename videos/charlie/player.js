/* Charlie Over the Ocean: the intro (Skip), then the banjo loop with Start. Start plays one of
   the four verses (not the same one twice running) and listens to each echo. How it was sung
   sizes the catch (score.js), the student fishes it up (game.js), and Kyle reacts to it. Nothing
   heard, or no mic: one of Kyle's mic reactions, and no fishing. Done plays the outro.

   Privacy: the mic is measured in memory while each line is sung and echoed (listen.js), and
   nothing is recorded, kept or sent. It closes for the outro and when the page is left.
   ?debug shows what each verse heard. */
(function () {
  'use strict';
  const S = window.CHARLIE;
  const L = window.EchoListen;
  const SC = window.CharlieScore;
  const CC = window.CharlieCatches;
  const $ = (id) => document.getElementById(id);
  const stage = $('stage');
  const ring = $('ring');
  const micB = $('mic');
  const playB = $('play');
  const skipB = $('skip');
  const startB = $('start');
  const doneB = $('done');
  const againB = $('again');
  const debug = new URLSearchParams(location.search).has('debug') ? $('debug') : null;
  const LEAD = 0.05; // seconds early to start the next clip
  const DUCK = 0.22; // the video's volume while the student sings (score.js's DUCK_DB)

  // sizes: 1em = 1% of the stage's width
  function fit() { stage.style.fontSize = `${stage.getBoundingClientRect().width / 100}px`; }
  addEventListener('resize', fit);
  fit();

  const game = window.CharlieGame.create(stage);
  const listener = L.createListener();
  let ctx = null;
  let micWanted = true;

  // iPads ignore a video's volume: there it is muted while the student sings instead (the
  // score is told so).
  const CANVOL = (() => { const a = document.createElement('audio'); a.volume = 0.5; return a.volume === 0.5; })();

  // ---- clips: one video each, started and stopped on cue. One that can't play keeps time on
  // a clock, so the game goes on.
  const all = [];
  function Clip(file, dur, rest = null) { // rest: where it waits once stopped, ready to go again
    const v = document.createElement('video');
    v.src = file;
    v.playsInline = true;
    v.preload = 'metadata';
    $('vids').append(v);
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
      dur,
      t: () => (fake ? fake.at + (performance.now() - fake.t0) / 1000 : v.currentTime),
      over: () => me.t() >= dur - LEAD || (!fake && v.ended),
      start(at) {
        const my = ++gen;
        fades++;
        fake = null;
        if (CANVOL) v.volume = 1;
        v.muted = false;
        if (Math.abs(v.currentTime - at) > 0.03) v.currentTime = at;
        me.fail = () => { if (my === gen && !fake) fake = { at: v.currentTime || at, t0: performance.now() }; };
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
        v.preload = 'auto';
        if (v.paused && Math.abs(v.currentTime - at) > 0.02) v.currentTime = at;
      },
      warm() { v.preload = 'auto'; },
      duck(down) {
        if (!CANVOL) v.muted = down;
        else if (!v.paused) fade(down ? DUCK : 1, 70);
      },
      fail() {},
    };
    v.addEventListener('error', () => me.fail());
    all.push(me);
    return me;
  }
  const intro = Clip(S.intro.file, S.intro.dur);
  const idle = [0, 1].map(() => Clip(S.idle.file, S.idle.dur, S.idle.first)); // two, so the loop needs no seek
  const verses = S.verses.map((x) => Clip(x.file, x.dur, x.from));
  const reactions = {};
  for (const [k, d] of Object.entries(S.reactions)) reactions[k] = Clip(`clips/${k}.mp4`, d, 0);
  const outro = Clip(S.outro.file, S.outro.dur);
  intro.warm();
  idle.forEach((c) => c.warm());

  // ---- playing: the new clip fades in on top; the one underneath goes once it's covered
  let cur = null;
  let Z = 1;
  let hideT = 0;
  function play(clip, at) {
    if (cur && cur !== clip) cur.stop();
    clip.start(at);
    cur = clip;
    clip.v.style.zIndex = ++Z;
    clip.v.classList.add('on');
    clearTimeout(hideT);
    hideT = setTimeout(() => { for (const c of all) if (c !== cur) c.v.classList.remove('on'); }, 250);
  }

  let mode = 'cover'; // cover, intro, idle, verse, judging, game, react, outro, end
  let mi = 0; // which of the two loops is playing
  let pending = null; // a verse waiting for the loop's next strum
  let verse = null;
  let lastVerse = -1;
  let rounds = 0;
  const lastReact = {};
  const recent = []; // catches lately, not to come up again soon

  function toIdle() {
    if (endSoon) { toOutro(); return; }
    mode = 'idle';
    skipB.classList.add('hide');
    mi ^= 1;
    play(idle[mi], S.idle.first);
    startB.classList.remove('hide');
    doneB.classList.remove('hide');
  }

  /* The loop's next strum, at least a moment away. */
  function nextBeat() {
    const { first, last } = S.idle;
    const beat = (last - first) / 32;
    const t = idle[mi].t() + 0.15;
    return Math.min(last, first + Math.max(0, Math.ceil((t - first) / beat)) * beat);
  }

  // ---- a verse: listen while Kyle sings each line, and while the student echoes it
  function startVerse() {
    const V = S.verses[pending.i];
    const clip = verses[pending.i];
    pending = null;
    mode = 'verse';
    verse = {
      heard: V.lines.map(() => ({ call: null, echo: null })),
      parts: V.lines.flatMap((l, k) => [
        { at: l[0], end: l[1], k, kind: 'call' },
        { at: V.gaps[k][0], end: V.gaps[k][1], k, kind: 'echo' },
      ]),
      next: 0,
      waits: [],
      duckEnd: 0,
    };
    play(clip, V.from);
  }

  function verseTick() {
    const t = cur.t();
    const p = verse.parts[verse.next];
    if (p && t >= p.at) {
      verse.next++;
      if (t < p.end - 0.1) hear(p, p.end - t);
    }
    if (verse.duckEnd && t >= verse.duckEnd) {
      verse.duckEnd = 0;
      cur.duck(false);
      listening(false);
    }
    if (cur.over()) endVerse();
  }

  function hear(p, secs) {
    if (p.kind === 'echo') {
      cur.duck(true);
      verse.duckEnd = p.end;
      listening(true);
    }
    if (!listener.isOpen) return;
    const h = verse.heard[p.k];
    verse.waits.push(listener.listen({ for: secs, frames: true }).then((r) => { h[p.kind] = r ? r.frames : []; }));
  }

  function endVerse() {
    const v = verse;
    verse = null;
    mode = 'judging';
    listening(false);
    cur.duck(false);
    listener.cancel();
    Promise.all(v.waits).then(() => {
      const res = SC.verse({
        mic: v.waits.length > 0 && listener.isOpen,
        lines: v.heard.map((h, k) => ({ call: h.call || [], echo: h.echo || [], notes: S.notes[k] })),
        duck: CANVOL ? SC.DUCK_DB : SC.MUTE_DB,
      });
      if (debug) {
        debug.textContent = [`tier ${res.tier} (${res.reason}), score ${res.score}, sung ${res.presence}, tune ${res.accuracy}`,
          ...res.lines.map((l, k) => `line ${k + 1}: ${l.secs} s over ${l.bar} dB, tune ${l.accuracy.toFixed(2)}`)].join(' · ');
      }
      if (res.tier === 1) react(pickReact(res.reason));
      else fishFor(res);
    });
  }

  // ---- what they catch, and what Kyle says about it
  function pickReact(key) {
    const list = S.react[key];
    const fresh = list.filter((r) => r !== lastReact[key]);
    const r = fresh[Math.floor(Math.random() * fresh.length)] || list[0];
    lastReact[key] = r;
    return r;
  }
  function choose(res) {
    let c = null;
    let r = null;
    if (res.tier >= 4) {
      const rare = CC.pick(4, res.score, Math.random, recent);
      if (rare.tier === 5) { c = rare; r = pickReact('rare'); }
    }
    if (!c) {
      r = pickReact(res.tier);
      c = CC.pick(res.tier, 0, Math.random, recent, S.fishy.includes(r));
    }
    recent.push(c.id);
    if (recent.length > 10) recent.shift();
    return { c, r };
  }

  async function fishFor(res) {
    mode = 'game';
    mi ^= 1;
    play(idle[mi], S.idle.first);
    const { c, r } = choose(res);
    reactions[r].prep(0);
    await game.fish({ c, size: CC.sizeText(c), big: res.tier >= 4, rare: c.tier === 5 });
    react(r);
  }

  function react(name) {
    mode = 'react';
    play(reactions[name], 0);
  }

  function ended() {
    mode = 'end';
    againB.classList.remove('hide');
    document.dispatchEvent(new Event('videos:done')); // Song Videos' way back (/videos/back.js)
  }

  function tick() {
    if (cur) {
      if (mode === 'intro') {
        if (cur.over()) toIdle();
      } else if (cur === idle[mi]) {
        const t = cur.t();
        if (pending && t >= pending.at - LEAD) startVerse();
        else if (t >= S.idle.last - LEAD) {
          mi ^= 1;
          play(idle[mi], S.idle.first);
        }
      } else if (mode === 'verse') verseTick();
      else if (mode === 'react' && cur.over()) {
        game.stow();
        toIdle();
      } else if (mode === 'outro' && cur.over()) ended();
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  // ---- the mic, and the ring that shows it hearing the echo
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
    for (const c of idle) c.prep(S.idle.first);
    verses.forEach((c) => c.warm());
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
    const choices = [0, 1, 2, 3].filter((i) => i !== lastVerse);
    const i = choices[Math.floor(Math.random() * choices.length)];
    lastVerse = i;
    verses[i].prep(S.verses[i].from);
    pending = { i, at: nextBeat() };
    rounds++;
    Object.values(reactions).forEach((c) => c.warm());
  });
  /* End: the outro now (in the intro, or between verses), or after this verse. */
  let endSoon = false;
  function toOutro() {
    endSoon = false;
    doneB.classList.remove('armed');
    startB.classList.add('hide');
    doneB.classList.add('hide');
    skipB.classList.add('hide');
    listener.close(); // the mic's light goes off
    mode = 'outro';
    play(outro, 0);
  }
  doneB.addEventListener('click', () => {
    if (mode === 'cover' || mode === 'outro' || mode === 'end') return;
    if (mode === 'intro' || (mode === 'idle' && !pending)) toOutro();
    else { endSoon = true; doneB.classList.add('armed'); }
  });
  againB.addEventListener('click', () => {
    againB.classList.add('hide');
    ctx?.resume();
    game.clear();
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
      // this tap lets the browser ask for the mic; before Play and after Done it waits
      if (mode !== 'cover' && mode !== 'outro' && mode !== 'end') openMic();
    }
  });
  // Leaving the page always lets go of the mic.
  addEventListener('pagehide', () => listener.close());
})();
