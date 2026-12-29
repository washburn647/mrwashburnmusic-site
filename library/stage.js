/* The band over the player: the musicians on the recording pop up from behind the bar, play in
   time with it, rest when it's paused or quiet, and duck down when another recording starts.
   Who comes out is ensembles.js; what they look like and how they play is players.js (the kids'
   animals) or figures.js (the grown-ups' stick figures).
   What they hear is moves/<track id>.json: beats, louds and notes measured from the recording
   ahead of time (tools/library_moves.py), so the sound itself is never touched and still plays
   with the screen locked. A recording without one gets a steady beat.
   Tapping one tells about their instrument (about.js); taps between them go through to the
   list. With reduced motion they stand still. */

import { lineupFor, row, gentle } from './ensembles.js';
import { cast, musician } from './players.js';
import { figure } from './figures.js';
import { nameOf } from './about.js';

const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz';
const BACK = 104;     // how much higher the back row stands, in the drawing's units
const TOP = 26;      // the drawing's empty space over the ears
const SHOWN = 205;   // what's below this is behind the bar
const LOW = new Set(['piano', 'harpsichord', 'drums', 'cello', 'bass', 'banjo', 'tuba', 'triangle', 'xylophone']);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/* The last of a rising list at or before t, or -1. */
function lastAt(list, t) {
  let lo = 0, hi = list.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (list[mid] <= t) lo = mid + 1; else hi = mid; }
  return lo - 1;
}
const sums = (deltas) => { let t = 0; return deltas.map((d) => (t += d) / 100); };

/* What a recording gives the musicians to go by, from its moves file (or a steady beat). */
export function hear(raw, secs) {
  if (!raw) {
    const beats = Array.from({ length: Math.ceil((secs || 60) / 0.6) }, (_, i) => i * 0.6);
    return { beats, level: null, hits: beats.map((t, i) => ({ t, hard: i % 4 ? 0.5 : 1, low: i % 4 === 0 })) };
  }
  const how = [...raw.how].map((c) => c.charCodeAt(0) - 97);
  return {
    beats: sums(raw.beats),
    level: [...raw.level].map((c) => DIGITS.indexOf(c) / 35),
    hits: sums(raw.hits).map((t, i) => ({ t, hard: (Math.floor(how[i] / 3) + 1) / 5, low: how[i] % 3 === 0 })),
  };
}

/* The beat as a body feels it: { beats, pulse, slow }. The strong one of each two comes first (the notes
   on it are harder), and pulse is how plainly each is played, 0 to 1, over the beats around it:
   a march's all are, a smooth tune's hardly. slow takes every other beat, at half the size. */
export function feel({ beats, hits }, slow = false) {
  let i = 0;
  let felt = beats.map((t) => {
    while (i < hits.length && hits[i].t < t - 0.07) i++;
    let hard = 0;
    for (let j = i; j < hits.length && hits[j].t < t + 0.07; j++) hard = Math.max(hard, hits[j].hard);
    return { t, hard };
  });
  const sum = (odd) => felt.reduce((a, b, k) => a + (k % 2 === odd ? b.hard : 0), 0);
  if (sum(1) > sum(0) * 1.04) felt = felt.slice(1);
  if (slow) felt = felt.filter((b, k) => k % 2 === 0);
  const pulse = felt.map((b, k) => {
    const near = felt.slice(Math.max(0, k - 3), k + 4);
    return clamp((near.reduce((a, x) => a + x.hard, 0) / near.length - 0.18) / 0.4) * (slow ? 0.5 : 1);
  });
  return { beats: felt.map((b) => b.t), pulse, slow };
}

/* The notes one kind of player plays, on the beats they feel (body: feel()), so a bow turns, a
   slide goes and a stick lands with them, and not a little before or after: one a beat, or two or
   four when the recording has that many around there. None is closer than gap, and what's slower than
   the beats plays on every other one. low: the bass end, one a beat; steady: always two, down and up;
   bow: long strokes when it's slow. */
export function notesFor({ hits }, { beats, slow }, { gap = 0.15, low = false, steady = false, bow = false } = {}) {
  let i = 0;
  const heard = beats.map((t, k) => {
    const end = beats[k + 1] ?? t + (t - beats[k - 1] || 0.6), mine = [];
    while (i < hits.length && hits[i].t < t - 0.07) i++;
    for (let j = i; j < hits.length && hits[j].t < end - 0.07; j++) mine.push(hits[j]);
    return { t, long: end - t, mine };
  });
  const out = [];
  heard.forEach(({ t, long, mine }, k) => {
    if (out.length && t - out.at(-1).t < gap) return;
    const near = heard.slice(Math.max(0, k - 1), k + 2), many = near.reduce((a, b) => a + b.mine.length, 0) / near.length;
    const fits = (n) => long / n >= gap;
    let n = 1;
    if (steady) n = fits(2) ? 2 : 1;
    else if (!low && !(bow && slow)) n = many >= 3.2 && fits(4) && gap < (slow ? 0.17 : 0.12) ? 4 : many >= 1.6 && fits(2) ? 2 : 1;
    n = Math.max(n, Math.ceil(long / 1.8));
    for (let j = 0; j < n; j++) {
      const at = t + (long * j) / n;
      const by = mine.filter((h) => Math.abs(h.t - at) < Math.max(0.07, long / n / 2));
      out.push({ t: at, hard: Math.max(j ? 0.2 : 0.4, ...by.map((h) => h.hard)), low: by.some((h) => h.low) });
    }
  });
  return out;
}

/* view: 'kids' or 'grownups'. tell(part): someone tapped that player. */
export function makeStage(audio, bar, { view = 'kids', tell } = {}) {
  const root = document.createElement('div');
  root.className = 'stage';
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'The musicians');
  const picked = (e) => { const m = e.target.closest?.('.musician[role=button]'); if (m) { e.preventDefault(); tell?.(m.dataset.part); } };
  root.addEventListener('click', picked);
  root.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') picked(e); });
  bar.append(root);

  let show = null;     // { track, box, players, heard, roomy }
  let heard = hear(null, 60);
  let body = feel(heard);
  let raf = 0, last = 0, settle = 0, on = 0, loud = 0;
  let pulse = 0;
  let clock = { at: 0, seen: 0 };

  /* The recording's time, smoothly: some browsers only move currentTime a few times a second. */
  function time(ms) {
    const t = audio.currentTime;
    if (t !== clock.at || audio.paused) clock = { at: t, seen: ms };
    return t + Math.min(0.3, (ms - clock.seen) / 1000);
  }

  function moment(p, t, still) {
    const list = p.list;
    const i = lastAt(p.times, t);
    const note = list[i];
    const start = note ? note.t : 0, end = list[i + 1] ? list[i + 1].t : start + 1;
    const len = Math.max(0.05, end - start);
    const b = lastAt(body.beats, t);
    const b0 = body.beats[b] ?? 0, b1 = body.beats[b + 1] ?? b0 + 0.6;
    // The brass and drums wait for the loud parts.
    const joins = p.notes.need ? clamp((loud - p.notes.need + 0.12) / 0.12) : 1;
    p.on += (on * joins - p.on) * (still ? 1 : 0.12);
    return {
      time: t, on: p.on, loud, beat: Math.max(0, b) + clamp((t - b0) / (b1 - b0)), n: i + 1, p: clamp((t - start) / len), len,
      since: note ? t - start : 9, next: Math.max(0, end - t), low: !!note?.low, pulse,
      hit: note ? note.hard * clamp(1 - (t - start) / 0.22) * p.on : 0,
    };
  }

  function draw(ms, dt) {
    if (!show) return;
    const t = time(ms);
    const lv = heard.level ? heard.level[Math.min(heard.level.length - 1, Math.floor(t * 10))] ?? 0 : 0.6;
    loud += (lv - loud) * (dt == null ? 1 : 1 - Math.exp(-dt * 7));
    const playing = !audio.paused && !audio.ended && loud > 0.04 ? 1 : 0;
    on += (playing - on) * (dt == null ? 1 : 1 - Math.exp(-dt * 6));
    const big = (body.pulse[Math.max(0, lastAt(body.beats, t))] ?? 0) * (0.5 + 0.5 * loud);
    pulse += (big - pulse) * (dt == null ? 1 : 1 - Math.exp(-dt * 3));
    // Laughing with joy at the loud parts, until it's properly quieter.
    const glad = show.box.classList;
    glad.toggle('glad', playing === 1 && loud > (glad.contains('glad') ? 0.62 : 0.88));
    for (const p of show.players) p.pose(moment(p, t, dt == null && calm.matches), dt);
  }

  function tick(ms) {
    raf = 0;
    const dt = (ms - last) / 1000;
    // Thirty pictures a second is smooth enough, and easy on an old iPad.
    if (dt >= 0.03) { last = ms; draw(ms, Math.min(dt, 0.1)); }
    if (!audio.paused) settle = ms + 1500;
    if (ms < settle) raf = requestAnimationFrame(tick);
  }
  function wake() {
    if (calm.matches || raf || !show) return;
    last = performance.now();
    settle = last + 1500;
    raf = requestAnimationFrame(tick);
  }

  /* Room for a row: each stands where the one before it ends. */
  const widthOf = (list) => list.reduce((w, p) => w + (p.ext[1] - p.ext[0]) * (p.solo ? 1.14 : 1), 0);
  function place() {
    if (!show) return;
    const W = root.clientWidth, short = innerHeight < 480;
    const front = show.players.filter((p) => !p.back), back = show.players.filter((p) => p.back);
    const H = Math.min(short ? 84 : back.length ? 190 : 148, innerHeight * (back.length ? 0.27 : 0.23));
    // The figures leave more room over their heads, so the row starts at the tallest one there.
    const topOf = (list) => Math.min(...list.map((p) => SHOWN - (SHOWN - (p.top ?? TOP)) * (p.solo ? 1.14 : 1)));
    const tall = view === 'kids' ? SHOWN - TOP + (back.length ? BACK : 0)
      : SHOWN - (back.length ? Math.min(topOf(front), topOf(back) - BACK) : topOf(front));
    // Neighbors overlap a little (more on a phone, as an orchestra sits) and spread out where there's room.
    const snug = back.length ? 0.8 : 0.94;
    const scale = Math.min(H / tall, (W - 12) / (Math.max(widthOf(front), widthOf(back)) * snug));
    for (const list of [front, back]) {
      const wide = widthOf(list) * snug * scale;
      const airy = Math.min(back.length ? 1.42 : 1.16, (W - 12) / wide);
      let x = (W - wide * airy) / 2;
      for (const p of list) {
        const big = p.solo ? 1.14 : 1, s = scale * big, w = (p.ext[1] - p.ext[0]) * s;
        const mid = x + (w * snug * airy) / 2;
        Object.assign(p.el.style, {
          width: `${200 * s}px`, height: `${220 * s}px`,
          left: `${mid - ((p.ext[0] + p.ext[1]) / 2) * s}px`, bottom: `${-(220 - SHOWN) * s + (p.back ? BACK * scale : 0)}px`,
        });
        x += w * snug * airy;
      }
      if (list === back && back.length) {
        // What the back row stands on.
        const half = Math.min(W / 2 - 4, (wide * airy) / 2 + 14);
        Object.assign(show.riser.style, { left: `${W / 2 - half}px`, width: `${half * 2}px`, height: `${BACK * scale}px` });
      }
    }
    root.style.height = `${tall * scale}px`;
    document.body.style.setProperty('--stage', `${Math.ceil(tall * scale)}px`);
  }

  const roomy = () => innerWidth >= 900;
  function build(track, still = false) {
    const old = show;
    if (old) {
      old.box.classList.add('off');
      old.box.inert = true;
      if (still || calm.matches) old.box.remove(); else setTimeout(() => old.box.remove(), 320);
    }
    const lineup = lineupFor(track);
    const box = document.createElement('div');
    box.className = `cast ${view}${still ? ' still' : ''}`;
    let front = row(lineup.front, roomy()), back = row(lineup.back, roomy());
    // Six or more in one row would be tiny on a phone: the ones who stand go behind.
    if (!back.length && front.length > 5 && innerWidth < 700) {
      back = front.filter((p) => !LOW.has(p.part));
      front = front.filter((p) => LOW.has(p.part));
    }
    const who = cast([...front, ...back]);
    const players = who.map((w, i) => Object.assign((view === 'grownups' && figure({ ...w, i }, lineup.wear)) || musician(w, lineup.wear), { back: i >= front.length, on: 0 }));
    // The back row first, so the front row is drawn over it; they pop up from the middle out.
    const riser = document.createElement('div');
    riser.className = 'riser';
    for (const p of [...players.filter((x) => x.back), ...players.filter((x) => !x.back)]) {
      const mates = players.filter((x) => x.back === p.back);
      const far = Math.abs(mates.indexOf(p) - (mates.length - 1) / 2);
      p.el.style.setProperty('--wait', `${Math.round((old ? 200 : 0) + far * 55 + (p.back ? 140 : 0))}ms`);
      p.el.style.setProperty('--blink', `${(-Math.random() * 5).toFixed(2)}s`);
      p.el.classList.toggle('back', p.back);
      if (p.part !== 'listener') {
        p.el.setAttribute('role', 'button');
        p.el.tabIndex = 0;
        p.el.setAttribute('aria-label', nameOf(p.part));
      }
      p.el.querySelector('svg').setAttribute('aria-hidden', 'true');
      if (!p.back && !riser.parentNode && back.length) box.append(riser);
      box.append(p.el);
    }
    root.append(box);
    show = { track, box, riser, players, roomy: roomy() };
    listen();
    place();
    draw(performance.now(), null);
    wake();
  }
  function listen() { body = feel(heard, gentle(show.track)); for (const p of show.players) { p.list = notesFor(heard, body, p.notes); p.times = p.list.map((n) => n.t); } }

  addEventListener('resize', () => {
    if (!show) return;
    if (roomy() !== show.roomy) build(show.track, true); else place();
  });
  for (const e of ['play', 'pause', 'seeked', 'ended']) audio.addEventListener(e, wake);
  calm.addEventListener?.('change', wake);

  return {
    look(v) { if (v !== view) { view = v; if (show) build(show.track); } },
    async play(track) {
      if (show?.track.id === track.id) return;
      heard = hear(null, track.secs);
      build(track);
      let raw = null;
      try {
        const r = await fetch(`moves/${encodeURIComponent(track.id)}.json`);
        if (r.ok) raw = await r.json();
      } catch (e) {}
      if (show.track !== track || !raw) return;
      heard = hear(raw, track.secs);
      listen();
      wake();
    },
  };
}
