'use strict';
// These Green Hills: Vermont's state song, a songtale to watch and sing. The intro, then the song
// with Kyle in front of pictures of Vermont, then he keeps strumming with a big Again button up. Again sings
// it from the start; if nobody taps it he plays his last chord and goes to the outro. End goes to
// the outro from anywhere.
(() => {
  const T = window.GREEN_HILLS, LEAD = 0.05, $ = (s) => document.getElementById(s);
  const stage = $('stage'), skipB = $('skip'), endB = $('end'), playB = $('play'), againB = $('again');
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
  function Clip(spec) {
    const v = document.createElement('video');
    let gen = 0, clock = null;
    v.src = spec.file; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto';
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
      // his sound down, then on to what's next
      fade(then) {
        const t0 = performance.now(), my = gen;
        (function f() {
          if (my !== gen) return;
          const k = (performance.now() - t0) / 280;
          if (CANVOL) v.volume = Math.max(0, 1 - k);
          if (k < 1) requestAnimationFrame(f); else then();
        })();
      },
      seek(t) { if (clock) clock = performance.now() - (t - me.first) * 1000; else v.currentTime = t; },
      prep() { if (v.paused && Math.abs(v.currentTime - me.first) > 0.02) v.currentTime = me.first; },
    };
    all.push(me);
    return me;
  }
  const intro = Clip(T.intro), song = Clip(T.song), outro = Clip(T.outro);

  // ---- playing
  let cur = null, mode = 'start', Z = 1, hideT = 0, done = false;
  // the new clip fades in on top; the one underneath goes once it's covered
  function start(clip) {
    if (cur && cur !== clip) cur.stop();
    clip.start(); cur = clip;
    clip.v.style.zIndex = ++Z; clip.v.classList.add('on');
    clearTimeout(hideT);
    hideT = setTimeout(() => { for (const c of all) if (c !== cur) c.v.classList.remove('on'); }, 250);
  }
  function toSong() {
    skipB.classList.add('hide'); endB.classList.remove('hide');
    mode = 'song'; note('song'); outro.prep(); start(song);
  }
  // Again shows while he strums after the last line
  function strumTick(t) {
    const up = t >= T.song.again.at && t < T.song.again.to;
    if (up && mode === 'song') { mode = 'strum'; note('strum'); againB.classList.remove('hide', 'pick'); }
    else if (!up && mode === 'strum') { mode = 'song'; note('song'); againB.classList.add('hide'); }
  }
  function again() {
    if (mode !== 'strum') return;
    mode = 'again'; note('again');
    againB.classList.add('pick');
    song.fade(() => {
      againB.classList.add('hide');
      if (mode === 'again') toSong();
    });
  }
  function toOutro() {
    againB.classList.add('hide');
    mode = 'outro'; note('outro');
    endB.classList.add('hide'); skipB.classList.add('hide');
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
      const t = cur.t(), over = t >= cur.last - LEAD;
      if (cur === intro) { if (over) toSong(); }
      else if (cur === song) { if (over) toOutro(); else strumTick(t); }
      else if (over) finish();
    }
    requestAnimationFrame(tick);
  }

  // iPads only let a video make sound after a tap: give every video its tap now
  function unlock() { for (const c of all) { c.v.play()?.catch(() => {}); c.v.pause(); c.v.currentTime = c.first; } }

  playB.onclick = () => {
    playB.classList.add('hide'); setTimeout(() => $('cover').classList.add('hide'), 300);
    unlock();
    mode = 'intro'; note('intro');
    skipB.classList.remove('hide'); endB.classList.remove('hide');
    song.prep();
    start(intro);
  };
  skipB.onclick = () => { if (cur === intro) toSong(); };
  againB.onclick = again;
  endB.onclick = () => { if (mode !== 'start' && mode !== 'outro') toOutro(); };
  addEventListener('keydown', (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && mode === 'start') { e.preventDefault(); playB.click(); }
  });
  requestAnimationFrame(tick);
  // ?debug: jump the playing clip to t seconds (the tests use it)
  if (debugEl) window.hillsSeek = (t) => cur?.seek(t);
})();
