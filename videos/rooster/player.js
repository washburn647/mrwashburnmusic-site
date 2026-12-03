'use strict';
// I Had a Little Rooster: the rooster first, then the kids pick each next animal.
// Each pick plays that animal's verse, then the tags of every animal before it, newest first.
// The X makes the next pick the last one: its tags end with the outro instead of the rooster's tag.
const R = window.ROOSTER, LEAD = 0.05, $ = (s) => document.getElementById(s);
const stage = $('stage'), list = $('list'), grid = $('grid'), endB = $('end'), skipB = $('skip'), playB = $('play'), againB = $('again');

// sizes: 1em = 1% of the stage width
function fit() { stage.style.fontSize = (stage.getBoundingClientRect().width / 100) + 'px'; }
addEventListener('resize', fit); fit();

// ---- volume (iPads ignore a video's volume: there the slider is hidden and clips stop at once)
const CANVOL = (() => { const a = document.createElement('audio'); a.volume = 0.5; return a.volume === 0.5; })();
let VOL = 1;
try { VOL = +(localStorage.getItem('roostervol') ?? 1); } catch (e) {}
$('vol').value = VOL;
$('vol').oninput = () => { VOL = +$('vol').value; try { localStorage.setItem('roostervol', VOL); } catch (e) {} for (const c of all) c.vol(); };
if (!CANVOL) $('vbox').classList.add('hide');

// ---- clips: one video each, started and stopped on cue
const all = [];
function Clip(file, warm, rest) {   // rest: where it waits after stopping
  const v = document.createElement('video');
  let gen = 0;
  v.src = file; v.playsInline = true; v.preload = warm ? 'auto' : 'metadata';
  $('vids').append(v);
  const me = {
    v,
    t: () => v.currentTime,
    start(at) { gen++; if (Math.abs(v.currentTime - at) > 0.03) v.currentTime = at; if (CANVOL) v.volume = VOL; const p = v.play(); if (p) p.catch(() => {}); },
    stop() {
      const my = ++gen;
      if (!CANVOL) { v.pause(); if (rest != null) v.currentTime = rest; return; }
      const t0 = performance.now();
      (function f() { if (my !== gen) return; const k = (performance.now() - t0) / 90; v.volume = Math.max(0, 1 - k) * VOL;
        if (k < 1) requestAnimationFrame(f); else { v.pause(); if (rest != null) v.currentTime = rest; } })();
    },
    prep(at) { if (!v.paused) return; v.preload = 'auto'; if (Math.abs(v.currentTime - at) > 0.02) v.currentTime = at; },
    vol() { if (!v.paused) v.volume = VOL; },
    warm() { v.preload = 'auto'; },
  };
  all.push(me);
  return me;
}
const intro = Clip(R.intro.file, true);
const music = [Clip(R.music.file, true, R.music.first), Clip(R.music.file, true, R.music.first)];   // two, so the loop needs no seek
const outro = Clip(R.outro.file);
const A = {};
for (const a of R.animals) A[a.id] = { ...a, clip: Clip(a.file, a.id === 'rooster'), tagClip: Clip(a.tagFile) };
const others = R.animals.filter((a) => a.id !== 'rooster').map((a) => a.id);

// ---- the list of picked animals, and the choices
const pic = (id) => `pics/${id}.png`;
function addIcon(id) {
  const d = document.createElement('div'); d.className = 'ico'; d.dataset.id = id;
  const im = new Image(); im.src = pic(id); im.alt = ''; d.append(im); list.append(d);
  list.style.setProperty('--n', list.children.length);
}
function mark(id) { for (const d of list.children) d.classList.toggle('now', d.dataset.id === id); }
for (const id of others) {
  const b = document.createElement('button'); b.dataset.id = id; b.setAttribute('aria-label', id);
  const im = new Image(); im.src = pic(id); im.alt = ''; b.append(im);
  b.onclick = () => pick(id, b);
  grid.append(b);
}

// ---- playing
let cur = null, mode = 'idle', mi = 0, pending = null, queue = [], picks = [], last = false, item = null, Z = 1, hideT = 0;
// the new clip fades in on top; the one underneath goes once it's covered
function start(clip, at) {
  if (cur && cur !== clip) cur.stop();
  clip.start(at); cur = clip;
  clip.v.style.zIndex = ++Z; clip.v.classList.add('on');
  clearTimeout(hideT);
  hideT = setTimeout(() => { for (const c of all) if (c !== cur) c.v.classList.remove('on'); }, 250);
}

// a chain item: { id, role: 'verse' | 'tag' | 'outro' }
function span(it) {
  if (it.role === 'outro') return { clip: outro, first: R.outro.first, last: R.outro.last };
  const a = A[it.id];
  return { clip: it.role === 'tag' ? a.tagClip : a.clip, first: a[it.role][0], last: a[it.role][1] };
}
function chainFor(id) {
  const q = [{ id, role: 'verse' }];
  for (let i = picks.length - 2; i >= 0; i--) q.push({ id: picks[i], role: 'tag' });
  if (last && id !== 'rooster') q[q.length - 1] = { id: 'rooster', role: 'outro' };
  return q;
}
function playNext() {
  item = queue.shift();
  if (!item) { afterChain(); return; }
  item.s = span(item);
  start(item.s.clip, item.s.first);
  mark(item.id);
  if (item.role === 'outro') list.classList.add('party');
  // the next one waits, ready
  if (queue[0]) { const n = span(queue[0]); n.clip.prep(n.first); }
}
function afterChain() {
  item = null; mark(null);
  if (mode === 'last') { finish(); return; }
  toMusic();
}
function toMusic() {
  mode = 'music'; mi ^= 1;
  start(music[mi], R.music.first);
  for (const b of grid.children) b.classList.toggle('used', picks.includes(b.dataset.id));
  grid.classList.remove('hide');
  for (const id of others) if (!picks.includes(id)) A[id].clip.warm();
}
// the next strum in the instrumental, at least a moment away
function nextBar() {
  const t = music[mi].t() + 0.25;
  for (const b of R.music.bars) if (b >= t && b < R.music.last - 0.1) return b;
  return R.music.last;
}
function pick(id, b) {
  if (mode !== 'music' || pending) return;
  b.classList.add('pick');
  picks.push(id); addIcon(id);
  if (picks.length === others.length + 1) last = true;
  if (last) { mode = 'last'; endB.classList.add('hide'); }
  setTimeout(() => { grid.classList.add('hide'); b.classList.remove('pick'); }, 260);
  queue = chainFor(id);
  for (const it of queue) { const n = span(it); n.clip.prep(n.first); }
  pending = { at: nextBar() };
}
function finish() {
  if (cur) cur.stop(); cur = null; mode = 'idle';           // the last picture stays up
  endB.classList.add('hide'); againB.classList.remove('hide');
  document.dispatchEvent(new Event('videos:done'));
}

function tick() {
  if (cur) {
    const t = cur.t();
    if (cur === intro) {
      if (t >= R.intro.last - LEAD) toRooster();
    } else if (cur === music[mi]) {
      if (pending && t >= pending.at - LEAD) { pending = null; if (mode === 'music') mode = 'chain'; playNext(); }
      else if (t >= R.music.last - LEAD) {
        mi ^= 1; start(music[mi], R.music.first);
      }
    } else if (item && t >= item.s.last - LEAD) playNext();
  }
  requestAnimationFrame(tick);
}

function toRooster() {
  skipB.classList.add('hide'); endB.classList.remove('hide');
  mode = 'chain'; queue = [{ id: 'rooster', role: 'verse' }]; playNext();
}
function reset() {
  picks = ['rooster']; last = false; pending = null; queue = []; item = null;
  list.replaceChildren(); list.classList.remove('party'); addIcon('rooster');
  endB.classList.remove('armed');
}
// iPads only let a video make sound after a tap: give every video its tap now
function unlock() { for (const c of all) { const p = c.v.play(); if (p) p.catch(() => {}); c.v.pause(); } }

playB.onclick = () => {
  playB.classList.add('hide'); setTimeout(() => $('cover').classList.add('hide'), 300); unlock(); reset();
  mode = 'intro'; skipB.classList.remove('hide');
  A.rooster.clip.prep(A.rooster.verse[0]);
  for (const m of music) m.prep(R.music.first);
  start(intro, R.intro.first);
};
skipB.onclick = () => { if (cur === intro) toRooster(); };
againB.onclick = () => { againB.classList.add('hide'); reset(); toRooster(); };
endB.onclick = () => {
  if (mode === 'last' || mode === 'idle' || mode === 'intro') return;
  last = !last; endB.classList.toggle('armed', last);
};
requestAnimationFrame(tick);
