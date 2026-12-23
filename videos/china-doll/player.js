'use strict';
// Mama Buy Me a China Doll: a songtale to watch and sing. The intro, then the song: everyone on
// the farm moves into somebody else's bed (drawn into the clips), then the outro. The words show
// under the quilt; mama's questions are gold, for the class to guess who moves next.
// End goes to the outro from anywhere.
(() => {
  const T = window.CHINA_DOLL, LEAD = 0.05, $ = (s) => document.getElementById(s);
  const stage = $('stage'), skipB = $('skip'), endB = $('end'), playB = $('play'), wordsEl = $('words');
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
      seek(t) { if (clock) clock = performance.now() - (t - me.first) * 1000; else v.currentTime = t; },
      prep() { if (v.paused && Math.abs(v.currentTime - me.first) > 0.02) v.currentTime = me.first; },
    };
    all.push(me);
    return me;
  }
  const intro = Clip(T.intro), song = Clip(T.song), outro = Clip(T.outro);

  // ---- the words
  let lineAt = -1;
  function wordsTick(t) {
    const i = LINES.findIndex((l) => t >= l.at && t < l.to);
    if (i === lineAt) return;
    lineAt = i;
    if (i < 0) { wordsEl.classList.add('gone'); return; }
    wordsEl.textContent = LINES[i].words;
    wordsEl.classList.toggle('ask', !!LINES[i].ask);
    wordsEl.classList.remove('gone', 'pop');
    void wordsEl.offsetWidth;
    wordsEl.classList.add('pop');
  }
  function wordsOff() { lineAt = -1; wordsEl.classList.add('gone'); }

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
  function toOutro() {
    wordsOff();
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
      else if (cur === song) { if (over) toOutro(); else wordsTick(t); }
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
  endB.onclick = () => { if (mode !== 'start' && mode !== 'outro') toOutro(); };
  addEventListener('keydown', (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && mode === 'start') { e.preventDefault(); playB.click(); }
  });
  requestAnimationFrame(tick);
  // ?debug: jump the playing clip to t seconds (the tests use it)
  if (debugEl) window.dollSeek = (t) => cur?.seek(t);
})();
