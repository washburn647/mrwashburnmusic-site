'use strict';
// Two Tall Telephone Poles: the intro, the song (3 swings), then Kyle asks how many times the birds
// should swing. The kids pick 0 to 10; that take plays, and the numbers come back for another go.
// Skip intro jumps to the song; End (after the intro) stops it and goes back to the start.
const T = window.POLES, LEAD = 0.05, $ = (s) => document.getElementById(s);
const stage = $('stage'), nums = $('nums'), skipB = $('skip'), endB = $('end'), playB = $('play');

// sizes: 1em = 1% of the stage width
function fit() { stage.style.fontSize = (stage.getBoundingClientRect().width / 100) + 'px'; }
addEventListener('resize', fit); fit();

// ---- volume (iPads ignore a video's volume: there the slider is hidden and clips stop at once)
const CANVOL = (() => { const a = document.createElement('audio'); a.volume = 0.5; return a.volume === 0.5; })();
let VOL = 1;
try { VOL = +(localStorage.getItem('polesvol') ?? 1); } catch (e) {}
$('vol').value = VOL;
$('vol').oninput = () => { VOL = +$('vol').value; try { localStorage.setItem('polesvol', VOL); } catch (e) {} for (const c of all) c.vol(); };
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
const intro = Clip(T.intro, true), main = Clip(T.main, true), ask = Clip(T.ask, true);
const idle = [Clip(T.idle, true), Clip(T.idle, true)];     // two, so the loop needs no seek
const takes = T.takes.map((s) => Clip(s));

// ---- the numbers
const COLORS = ['#e53935', '#f4511e', '#fb8c00', '#f9a825', '#7cb342', '#2e9e5b', '#00897b', '#1e88e5', '#3949ab', '#8e24aa', '#d81b60'];
T.takes.forEach((_, n) => {
  const b = document.createElement('button');
  b.style.setProperty('--c', COLORS[n]); b.setAttribute('aria-label', String(n));
  if (n === 10) b.className = 'ten';
  const s = document.createElement('span'); s.textContent = n; b.append(s);
  b.onclick = () => pick(n);
  nums.append(b);
});
function showNums() { for (const b of nums.children) b.classList.remove('pick'); nums.classList.remove('go', 'hide'); }

// ---- playing
let cur = null, mode = 'start', ii = 0, pending = null, Z = 1, hideT = 0, done = false;
// the new clip fades in on top; the one underneath goes once it's covered
function start(clip) {
  if (cur && cur !== clip) cur.stop();
  clip.start(); cur = clip;
  clip.v.style.zIndex = ++Z; clip.v.classList.add('on');
  clearTimeout(hideT);
  hideT = setTimeout(() => { for (const c of all) if (c !== cur) c.v.classList.remove('on'); }, 250);
}
function toMain() { skipB.classList.add('hide'); endB.classList.remove('hide'); mode = 'main'; ask.prep(); start(main); }
function toAsk() { mode = 'ask'; for (const c of idle) c.prep(); for (const c of takes) c.prep(); start(ask); }
function toIdle() {
  mode = 'idle'; ii ^= 1; start(idle[ii]);
  if (nums.classList.contains('hide') || nums.classList.contains('go')) showNums();
}
function pick(n) {
  if (pending !== null || (mode !== 'ask' && mode !== 'idle')) return;
  if (mode === 'ask' && nums.classList.contains('hide')) return;
  pending = n;
  nums.children[n].classList.add('pick'); nums.classList.add('go');
  setTimeout(() => nums.classList.add('hide'), 300);
  takes[n].prep();
  if (mode === 'idle') playTake();       // in the ask, it waits for Kyle to finish
}
function playTake() { const n = pending; pending = null; mode = 'take'; start(takes[n]); }

function tick() {
  if (cur) {
    const t = cur.t();
    if (cur === intro) { if (t >= intro.last - LEAD) toMain(); }
    else if (cur === main) { if (t >= main.last - LEAD) toAsk(); }
    else if (cur === ask) {
      if (t >= T.ask.at && nums.classList.contains('hide') && pending === null) showNums();
      if (t >= ask.last - LEAD) { if (pending !== null) playTake(); else toIdle(); }
    } else if (cur === idle[ii]) { if (t >= idle[ii].last - LEAD) toIdle(); }
    else if (mode === 'take' && t >= cur.last - LEAD) {
      toIdle();
      if (!done) { done = true; document.dispatchEvent(new Event('videos:done')); }
    }
  }
  requestAnimationFrame(tick);
}

// iPads only let a video make sound after a tap: give every video its tap now
function unlock() { for (const c of all) { const p = c.v.play(); if (p) p.catch(() => {}); c.v.pause(); c.v.currentTime = c.first; } }

playB.onclick = () => {
  playB.classList.add('hide'); setTimeout(() => $('cover').classList.add('hide'), 300); unlock();
  mode = 'intro'; skipB.classList.remove('hide');
  main.prep();
  start(intro);
};
skipB.onclick = () => { if (cur === intro) toMain(); };
endB.onclick = () => {
  if (cur) cur.stop();
  cur = null; pending = null; mode = 'start';
  endB.classList.add('hide'); nums.classList.add('hide');
  clearTimeout(hideT); for (const c of all) c.v.classList.remove('on');
  $('cover').classList.remove('hide'); playB.classList.remove('hide');
  if (!done) { done = true; document.dispatchEvent(new Event('videos:done')); }
};
addEventListener('keydown', (e) => {
  if (/^[0-9]$/.test(e.key)) pick(+e.key);
  else if ((e.key === ' ' || e.key === 'Enter') && mode === 'start') { e.preventDefault(); playB.click(); }
});
requestAnimationFrame(tick);
