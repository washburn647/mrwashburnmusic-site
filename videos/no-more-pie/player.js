'use strict';
// No More Pie: an echo song at a picnic. The intro, then the song: Kyle sings each line and the
// class echoes it in the gap after; each line's food or thing does what he sings (drawn into the
// clips). With the mic on, the ring by Kyle fills with the class's echo, and stars pop when it
// hears them. Then Kyle asks for another go: Again sings it again; All done (or End, any time)
// plays the outro. The words of each line go up top while Kyle sings it and the class echoes it,
// and in each echo the ring by Kyle says it's their turn (mic or not).
//
// Privacy: the mic is measured in memory while each echo is sung (/videos/echo/listen.js): how
// loud, every 40 ms. Nothing is recorded, kept or sent; it closes at the outro and when the page goes.
(() => {
  const T = window.NO_MORE_PIE, LEAD = 0.05, $ = (s) => document.getElementById(s);
  const stage = $('stage'), choice = $('choice'), skipB = $('skip'), endB = $('end'), playB = $('play');
  const micB = $('mic'), ring = $('ring'), yay = $('yay'), wordsEl = $('words');
  const LINES = T.song.lines;
  const debugEl = /[?&]debug\b/.test(location.search) ? $('debug') : null;
  if (debugEl) debugEl.classList.remove('hide');
  const note = (s) => { if (debugEl) debugEl.textContent = s; };

  // sizes: 1em = 1% of the stage width
  function fit() { stage.style.fontSize = (stage.getBoundingClientRect().width / 100) + 'px'; }
  addEventListener('resize', fit); fit();

  // iPads ignore a video's volume: there clips stop at once
  const CANVOL = (() => { const a = document.createElement('audio'); a.volume = 0.5; return a.volume === 0.5; })();

  // ---- clips: one video each, started and stopped on cue. One that can't play keeps time on a clock.
  const all = [];
  function Clip(spec, warm) {
    const v = document.createElement('video');
    let gen = 0, clock = null;
    v.src = spec.file; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = warm ? 'auto' : 'metadata';
    $('vids').append(v);
    const me = {
      v, first: spec.first, last: spec.last,
      t: () => (clock ? me.first + (performance.now() - clock) / 1000 : v.currentTime),
      start() {
        const my = ++gen;
        clock = null;
        if (Math.abs(v.currentTime - me.first) > 0.03) v.currentTime = me.first;
        if (CANVOL) v.volume = 1;
        const fake = () => { if (my === gen && !clock) clock = performance.now(); };
        if (v.error) fake();
        else v.play()?.catch(fake);
      },
      stop() {
        const my = ++gen;
        clock = null;
        const rest = () => { v.pause(); v.currentTime = me.first; };
        if (!CANVOL) { rest(); return; }
        const t0 = performance.now();
        (function f() {
          if (my !== gen) return;
          const k = (performance.now() - t0) / 90; v.volume = Math.max(0, 1 - k);
          if (k < 1) requestAnimationFrame(f); else rest();
        })();
      },
      seek(t) { if (clock) clock = performance.now() - (t - me.first) * 1000; else v.currentTime = t; },
      prep() { if (!v.paused) return; v.preload = 'auto'; if (Math.abs(v.currentTime - me.first) > 0.02) v.currentTime = me.first; },
    };
    all.push(me);
    return me;
  }
  const intro = Clip(T.intro, true), song = Clip(T.song, true), ask = Clip(T.ask, true);
  const idle = [Clip(T.idle, true), Clip(T.idle, true)];     // two, so the loop needs no seek
  const outro = Clip(T.outro, true);

  // ---- the mic: open from Play (the tap lets the browser ask), listened to only in the echoes
  const listener = window.EchoListen.createListener();
  let micWanted = true, meter = 0, heard = 0;
  function setMic(on) {
    micWanted = on;
    micB.classList.toggle('off', !on);
    micB.setAttribute('aria-pressed', String(on));
  }
  async function openMic() {
    if (micWanted) setMic(await listener.open());
  }
  function closeMic() { listener.close(); listening(false); }
  function listening(on) {
    const show = on && listener.isOpen;
    stage.classList.toggle('turn', on);
    stage.classList.toggle('listening', show);
    ring.classList.remove('heard');
    clearInterval(meter);
    ring.style.setProperty('--lv', 0);
    if (show) meter = setInterval(() => ring.style.setProperty('--lv', listener.level.toFixed(2)), 50);
  }
  function stars() {
    ring.classList.add('heard');
    for (let i = 0; i < 5; i++) {
      const s = document.createElement('i');
      const a = -Math.PI / 2 + (i - 2) * 0.55;
      s.style.setProperty('--dx', (Math.cos(a) * 7).toFixed(2) + 'em');
      s.style.setProperty('--dy', (Math.sin(a) * 7).toFixed(2) + 'em');
      yay.append(s);
      setTimeout(() => s.remove(), 1000);
    }
  }
  micB.addEventListener('click', () => {
    if (micWanted) { closeMic(); setMic(false); }
    else {
      setMic(true);
      if (mode !== 'start' && mode !== 'outro') openMic();
    }
  });
  addEventListener('pagehide', () => listener.close());

  // ---- the words: each line from when Kyle starts it until its echo is over
  let lineAt = -1;
  function wordsTick(t) {
    const i = LINES.findIndex((l) => t >= l.at - 0.15 && t < l.echo[1]);
    if (i >= 0) wordsEl.classList.toggle('echo', t >= LINES[i].echo[0]);
    if (i === lineAt) return;
    lineAt = i;
    if (i < 0) { wordsEl.classList.add('gone'); return; }
    wordsEl.textContent = LINES[i].words;
    wordsEl.classList.remove('gone', 'echo', 'pop');
    void wordsEl.offsetWidth;
    wordsEl.classList.add('pop');
  }
  function wordsOff() { lineAt = -1; wordsEl.classList.add('gone'); wordsEl.classList.remove('echo'); }

  // ---- each echo: their turn (the ring shows), and with the mic, listen while the class sings
  // it back (loudness only: a whole class at once)
  let echoAt = -1;
  function echoTick(t) {
    const i = LINES.findIndex((l) => t >= l.echo[0] && t < l.echo[1]);
    if (i === echoAt) return;
    if (echoAt >= 0) { listener.cancel(); listening(false); }
    echoAt = i;
    if (i < 0) return;
    const b = LINES[i].echo[1];
    listening(true);
    if (!listener.isOpen) { note(`echo ${i + 1} · nomic`); return; }
    note(`echo ${i + 1} · listening`);
    listener.listen({ pitch: false, for: Math.max(0.3, b - t - 0.15), minDb: T.minDb }).then((r) => {
      if (!r || echoAt !== i) return;
      note(`echo ${i + 1} · ${r.outcome} · heard ${heard + (r.outcome === 'great' ? 1 : 0)}`);
      if (r.outcome === 'great') { heard++; stars(); }
    });
  }
  function echoStop() { if (echoAt >= 0) { listener.cancel(); listening(false); } echoAt = -1; wordsOff(); }

  // ---- playing
  let cur = null, mode = 'start', ii = 0, Z = 1, hideT = 0, done = false, pending = null;
  // the new clip fades in on top; the one underneath goes once it's covered
  function start(clip) {
    if (cur && cur !== clip) cur.stop();
    clip.start(); cur = clip;
    clip.v.style.zIndex = ++Z; clip.v.classList.add('on');
    clearTimeout(hideT);
    hideT = setTimeout(() => { for (const c of all) if (c !== cur) c.v.classList.remove('on'); }, 250);
  }
  function toSong() {
    echoStop();
    skipB.classList.add('hide'); endB.classList.remove('hide');
    mode = 'song'; note('song'); ask.prep(); outro.prep(); start(song);
  }
  function toAsk() { echoStop(); mode = 'ask'; note('ask'); for (const c of idle) c.prep(); start(ask); }
  function toIdle() { mode = 'idle'; ii ^= 1; start(idle[ii]); if (choice.classList.contains('hide')) showChoice(); }
  function showChoice() { for (const b of choice.children) b.classList.remove('pick'); choice.classList.remove('go', 'hide'); }
  function pick(what) {
    if (pending || (mode !== 'ask' && mode !== 'idle') || choice.classList.contains('hide')) return;
    pending = what;
    const b = what === 'again' ? $('again') : $('stop');
    b.classList.add('pick'); choice.classList.add('go');
    setTimeout(() => choice.classList.add('hide'), 300);
    if (mode === 'idle') go();            // in the ask, it waits for Kyle to finish
  }
  function go() {
    const what = pending; pending = null;
    if (what === 'again') toSong();
    else toOutro();
  }
  function toOutro() {
    echoStop();
    closeMic();                           // the mic's light goes off
    mode = 'outro'; note('outro'); pending = null;
    endB.classList.add('hide'); skipB.classList.add('hide'); choice.classList.add('hide');
    start(outro);
  }
  function finish() {
    if (cur) cur.stop();
    cur = null; mode = 'start'; note('start');
    clearTimeout(hideT); for (const c of all) c.v.classList.remove('on');
    $('cover').classList.remove('hide'); playB.classList.remove('hide');
    if (!done) { done = true; document.dispatchEvent(new Event('videos:done')); }
  }

  function tick() {
    if (cur) {
      const t = cur.t();
      if (cur === intro) { if (t >= intro.last - LEAD) toSong(); }
      else if (cur === song) { if (t >= song.last - LEAD) toAsk(); else { wordsTick(t); echoTick(t); } }
      else if (cur === ask) {
        if (t >= T.ask.at && choice.classList.contains('hide') && !pending) showChoice();
        if (t >= ask.last - LEAD) { if (pending) go(); else toIdle(); }
      } else if (cur === idle[ii]) { if (t >= idle[ii].last - LEAD) toIdle(); }
      else if (cur === outro) { if (t >= outro.last - LEAD) finish(); }
    }
    requestAnimationFrame(tick);
  }

  // iPads only let a video make sound after a tap: give every video its tap now
  function unlock() { for (const c of all) { c.v.play()?.catch(() => {}); c.v.pause(); c.v.currentTime = c.first; } }

  playB.onclick = () => {
    playB.classList.add('hide'); setTimeout(() => $('cover').classList.add('hide'), 300);
    unlock();
    mode = 'intro'; note('intro'); heard = 0;
    skipB.classList.remove('hide'); endB.classList.remove('hide');
    song.prep();
    start(intro);
    openMic();
  };
  skipB.onclick = () => { if (cur === intro) toSong(); };
  endB.onclick = () => { if (mode !== 'start' && mode !== 'outro') toOutro(); };
  $('again').onclick = () => pick('again');
  $('stop').onclick = () => pick('stop');
  addEventListener('keydown', (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && mode === 'start') { e.preventDefault(); playB.click(); }
    else if (e.key === 'Enter' || e.key === 'a') pick('again');
    else if (e.key === 'Escape' || e.key === 'd') pick('stop');
  });
  requestAnimationFrame(tick);
  // ?debug: jump the playing clip to t seconds (the tests use it)
  if (debugEl) window.pieSeek = (t) => cur?.seek(t);
})();
