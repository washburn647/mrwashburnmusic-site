'use strict';
// Mother Goonie Bird: the intro (Kyle shows the motions, the chicks hatch and try each one), then
// the song with the guitar: the seven chicks add a motion each verse, on the beat, and the hearts
// keep the steady beat. Then Kyle asks "Do you want to do it again?": Again stands everyone up and
// sings it again; All done (or End, any time after the intro) plays the outro: they fly away.
const T = window.GOONIE, LEAD = 0.05, $ = (s) => document.getElementById(s);
const stage = $('stage'), choice = $('choice'), skipB = $('skip'), endB = $('end'), playB = $('play');

// sizes: 1em = 1% of the stage width
function fit() { stage.style.fontSize = (stage.getBoundingClientRect().width / 100) + 'px'; }
addEventListener('resize', fit); fit();

// ---- volume (iPads ignore a video's volume: there the slider is hidden and clips stop at once)
const CANVOL = (() => { const a = document.createElement('audio'); a.volume = 0.5; return a.volume === 0.5; })();
let VOL = 1;
try { VOL = +(localStorage.getItem('goonievol') ?? 1); } catch (e) {}
$('vol').value = VOL;
$('vol').oninput = () => { VOL = +$('vol').value; try { localStorage.setItem('goonievol', VOL); } catch (e) {} for (const c of all) c.vol(); };
if (!CANVOL) $('vbox').classList.add('hide');

// ---- clips: one video each, started and stopped on cue
const all = [];
function Clip(spec, warm) {
  const v = document.createElement('video');
  let gen = 0;
  v.src = spec.file; v.playsInline = true; v.preload = warm ? 'auto' : 'metadata';
  $('vids').append(v);
  const me = {
    v, first: spec.first, last: spec.last,
    t: () => v.currentTime,
    start() { gen++; if (Math.abs(v.currentTime - me.first) > 0.03) v.currentTime = me.first; if (CANVOL) v.volume = VOL; const p = v.play(); if (p) p.catch(() => {}); },
    stop() {
      const my = ++gen;
      const rest = () => { v.pause(); v.currentTime = me.first; };
      if (!CANVOL) { rest(); return; }
      const t0 = performance.now();
      (function f() { if (my !== gen) return; const k = (performance.now() - t0) / 90; v.volume = Math.max(0, 1 - k) * VOL;
        if (k < 1) requestAnimationFrame(f); else rest(); })();
    },
    prep() { if (!v.paused) return; v.preload = 'auto'; if (Math.abs(v.currentTime - me.first) > 0.02) v.currentTime = me.first; },
    vol() { if (!v.paused) v.volume = VOL; },
  };
  all.push(me);
  return me;
}
const intro = Clip(T.intro, true), song = Clip(T.song, true), ask = Clip(T.ask, true);
const idle = [Clip(T.idle, true), Clip(T.idle, true)];     // two, so the loop needs no seek
const again = Clip(T.again, true), outro = Clip(T.outro, true);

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
function toSong() { skipB.classList.add('hide'); endB.classList.remove('hide'); mode = 'song'; ask.prep(); outro.prep(); start(song); }
function toAsk() { mode = 'ask'; for (const c of idle) c.prep(); again.prep(); start(ask); }
function toIdle() { mode = 'idle'; ii ^= 1; start(idle[ii]); if (choice.classList.contains('hide')) showChoice(); }
function showChoice() { endB.classList.add('hide'); for (const b of choice.children) b.classList.remove('pick'); choice.classList.remove('go', 'hide'); }
function hideChoice(b) {
  b.classList.add('pick'); choice.classList.add('go');
  setTimeout(() => choice.classList.add('hide'), 300);
}
function pick(what) {
  if (pending || (mode !== 'ask' && mode !== 'idle') || choice.classList.contains('hide')) return;
  pending = what; hideChoice(what === 'again' ? $('again') : $('stop'));
  if (mode === 'idle') go();            // in the ask, it waits for Kyle to finish
}
function go() {
  const what = pending; pending = null;
  if (what === 'again') { mode = 'again'; endB.classList.remove('hide'); song.prep(); start(again); }
  else toOutro();
}
function toOutro() {
  mode = 'outro'; pending = null;
  endB.classList.add('hide'); skipB.classList.add('hide'); choice.classList.add('hide');
  start(outro);
}
function finish() {
  if (cur) cur.stop();
  cur = null; mode = 'start';
  clearTimeout(hideT); for (const c of all) c.v.classList.remove('on');
  $('cover').classList.remove('hide'); playB.classList.remove('hide');
  if (!done) { done = true; document.dispatchEvent(new Event('videos:done')); }
}

function tick() {
  if (cur) {
    const t = cur.t();
    if (cur === intro) { if (t >= intro.last - LEAD) toSong(); }
    else if (cur === song) { if (t >= song.last - LEAD) toAsk(); }
    else if (cur === ask) {
      if (t >= T.ask.at && choice.classList.contains('hide') && !pending) showChoice();
      if (t >= ask.last - LEAD) { if (pending) go(); else toIdle(); }
    } else if (cur === idle[ii]) { if (t >= idle[ii].last - LEAD) toIdle(); }
    else if (cur === again) { if (t >= again.last - LEAD) { mode = 'song'; start(song); } }
    else if (cur === outro) { if (t >= outro.last - LEAD) finish(); }
  }
  requestAnimationFrame(tick);
}

// iPads only let a video make sound after a tap: give every video its tap now
function unlock() { for (const c of all) { const p = c.v.play(); if (p) p.catch(() => {}); c.v.pause(); c.v.currentTime = c.first; } }

playB.onclick = () => {
  playB.classList.add('hide'); setTimeout(() => $('cover').classList.add('hide'), 300); unlock();
  mode = 'intro'; skipB.classList.remove('hide');
  song.prep();
  start(intro);
};
skipB.onclick = () => { if (cur === intro) toSong(); };
endB.onclick = () => { if (mode !== 'start' && mode !== 'intro' && mode !== 'outro') toOutro(); };
$('again').onclick = () => pick('again');
$('stop').onclick = () => pick('stop');
addEventListener('keydown', (e) => {
  if ((e.key === ' ' || e.key === 'Enter') && mode === 'start') { e.preventDefault(); playB.click(); }
  else if (e.key === 'Enter' || e.key === 'a') pick('again');
  else if (e.key === 'Escape' || e.key === 'd') pick('stop');
});
requestAnimationFrame(tick);
