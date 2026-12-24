/* The jam: a player for each instrument, sitting round a rug. Each one's size follows its
   slider (none: it dozes), it plays while its recording has sound in it, and moves on the beat.
   Two kinds, picked with the buttons on the stage and kept on this device, as in the Music
   Library: Musician Maker's animals (musician-maker/avatar.js, their instruments art.js's, moved
   by jam.css), or the library's stick figures (figures.js, posed here a frame at a time). It
   starts as the library's pick, or the side picked on the homepage (grown-ups: stick figures). */

import { avatar, setMood, beat as bounce } from '/musician-maker/avatar.js';
import { HELD, VIEW } from './art.js';
import { INSTRUMENTS, NAMES } from './clean.js';

export const CAST = {
  fiddle: { kind: 'fox', hat: 'cowboy' },
  guitar: { kind: 'dog', neck: 'bandana' },
  banjo: { kind: 'raccoon' },
  bass: { kind: 'bear', neck: 'bowtie' },
  dulcimer: { kind: 'bunny', hat: 'flower' },
};

/* The order they sit in, going round from the front. */
const ROUND = ['fiddle', 'banjo', 'dulcimer', 'bass', 'guitar'];

/* Where each of these instruments sits, round the rug: its feet at x, y (percent of the stage),
   near (1 in front, smaller at the back), and pan (-1 left to 1 right) for the mixer. */
export function seats(list) {
  const who = ROUND.filter((i) => list.includes(i));
  const n = who.length;
  const first = n % 2 ? 90 : 90 + 180 / n;
  return Object.fromEntries(who.map((inst, k) => {
    const a = ((first + (k * 360) / n) * Math.PI) / 180;
    const x = 50 + 37 * Math.cos(a), y = 77.5 + 21 * Math.sin(a);
    return [inst, { x, y, near: 0.76 + 0.24 * ((Math.sin(a) + 1) / 2), pan: ((x - 50) / 50) * 0.5 }];
  }));
}

/* A slider's level (0 to 1) as a size. */
export const sizeOf = (v) => (v > 0 ? 0.62 + 0.55 * v : 0.56);

export const LOOK_KEY = 'oldtime-look';
const recall = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
/* The kind of players this device last picked: 'animals' or 'figures'. */
export function firstLook() {
  const mine = recall(LOOK_KEY);
  if (mine === 'animals' || mine === 'figures') return mine;
  return (recall('mwm-library-view') || recall('mwm-home-who')) === 'grownups' ? 'figures' : 'animals';
}

const RUG = '<svg class="rug" viewBox="0 0 400 140" preserveAspectRatio="none" aria-hidden="true">'
  + [['#8a3b2a', 196, 68], ['#d9a54e', 184, 62], ['#5f7f52', 170, 56], ['#c9573a', 154, 49], ['#e6c98a', 136, 42], ['#6f5a8a', 116, 35], ['#d9a54e', 94, 27], ['#b84a32', 70, 19], ['#e6c98a', 44, 11]]
    .map(([c, rx, ry]) => `<ellipse cx="200" cy="70" rx="${rx}" ry="${ry}" fill="${c}"/>`).join('')
  + '</svg>';
/* The pickers' pictures (the Music Library's). Fixed markup. */
const ICONS = {
  animals: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5.8" cy="6.6" r="3.6"/><circle cx="18.2" cy="6.6" r="3.6"/><circle cx="12" cy="13" r="8.4"/><g class="v-face"><circle cx="8.9" cy="11.6" r="1.3"/><circle cx="15.1" cy="11.6" r="1.3"/><ellipse cx="12" cy="15.4" rx="1.9" ry="1.4"/></g></svg>',
  figures: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="4.6" r="3.1"/><path d="M12 8.5v7M5.5 11.5 12 9.4l6.5 2.1M7.6 22 12 15.2 16.4 22" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* host: where the stage goes. onTap(inst): a player was tapped. clock(): where the tune is, for
   the stick figures: { beat (beats from the first downbeat), secs (a beat's seconds as heard),
   running (it's playing) }. */
export function jam(host, { onTap, clock = () => ({ beat: 0, secs: 0.5, running: false }) } = {}) {
  const el = document.createElement('div');
  el.className = 'jam';
  el.innerHTML = RUG; // fixed markup
  const players = {};
  let look = firstLook();
  let figures = null;   // figures.js, once it's wanted
  let last = { beat: 0, secs: 0.5, running: false };
  for (const inst of INSTRUMENTS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'seat';
    b.dataset.inst = inst;
    b.addEventListener('click', () => onTap?.(inst));
    el.append(b);
    players[inst] = { b, av: null, fig: null, mood: 'idle', level: 0.7, on: 0, playing: false };
  }

  // Animals or stick figures.
  const picker = document.createElement('div');
  picker.className = 'looks';
  picker.setAttribute('role', 'group');
  picker.setAttribute('aria-label', 'Players');
  const picks = Object.entries({ animals: 'Animals', figures: 'Stick figures' }).map(([v, label]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.look = v;
    b.setAttribute('aria-label', label);
    b.title = label;
    b.innerHTML = ICONS[v]; // fixed markup
    b.addEventListener('click', () => {
      try { localStorage.setItem(LOOK_KEY, v); } catch (e) { /* private window */ }
      show(v);
    });
    return b;
  });
  picker.append(...picks);
  host.append(el, picker);

  function dress() {
    const kind = look === 'figures' && figures ? 'figures' : 'animals';
    el.dataset.look = kind;
    for (const b of picks) b.setAttribute('aria-pressed', String(b.dataset.look === look));
    INSTRUMENTS.forEach((inst, i) => {
      const s = players[inst];
      if (kind === 'figures') {
        s.fig ||= figures.player(inst, i);
        s.b.replaceChildren(s.fig.el);
      } else {
        s.av ||= avatar({ ...CAST[inst], color: 'natural' }, { bg: false, view: VIEW, held: { id: `ot-${inst}`, hold: HELD[inst] } });
        s.b.replaceChildren(s.av);
        s.mood = '';
      }
    });
    api.moods(Object.fromEntries(INSTRUMENTS.map((i) => [i, players[i].playing])), last.secs);
    draw(null);
    wake();
  }

  async function show(v) {
    look = v === 'figures' ? 'figures' : 'animals';
    if (look === 'figures' && !figures) {
      dress();   // the animals, until the figures come
      try { figures = await import('./figures.js'); } catch (e) { look = 'animals'; }
    }
    dress();
  }

  /* ---------- the stick figures, a frame at a time ---------- */

  let raf = 0, then = 0, settle = 0;
  function draw(dt) {
    if (look !== 'figures' || !figures) return;
    last = clock();
    for (const inst of INSTRUMENTS) {
      const s = players[inst];
      if (!s.fig || s.b.hidden) continue;
      const want = s.playing && s.level > 0 && last.running ? 1 : 0;
      s.on += (want - s.on) * (dt == null ? 1 : 1 - Math.exp(-dt * 6));
      s.fig.pose(figures.moment(inst, { beat: last.beat, secs: last.secs, on: s.on, loud: 0.35 + 0.6 * s.level }), dt);
    }
  }
  function tick(ms) {
    raf = 0;
    const dt = (ms - then) / 1000;
    if (dt >= 0.03) { then = ms; draw(Math.min(dt, 0.1)); }
    if (last.running) settle = ms + 1500;
    if (ms < settle && look === 'figures') raf = requestAnimationFrame(tick);
  }
  function wake() {
    if (look !== 'figures' || !figures) return;
    if (calm.matches) { draw(null); return; }
    if (raf) return;
    then = performance.now();
    settle = then + 1500;
    raf = requestAnimationFrame(tick);
  }

  const api = {
    el,
    /* 'animals' or 'figures'. */
    get look() { return look; },
    show,
    /* Which instruments this tune has: they sit round the rug. Returns where (seats()). */
    cast(list) {
      const at = seats(list);
      for (const inst of INSTRUMENTS) {
        const b = players[inst].b;
        b.hidden = !at[inst];
        if (!at[inst]) continue;
        b.style.left = `${at[inst].x.toFixed(1)}%`;
        b.style.top = `${at[inst].y.toFixed(1)}%`;
        b.style.zIndex = String(Math.round(at[inst].y));
        b.style.setProperty('--near', at[inst].near.toFixed(3));
      }
      draw(null);
      return at;
    },
    /* An instrument's slider moved. */
    level(inst, v) {
      const s = players[inst];
      s.level = v;
      s.b.style.setProperty('--size', String(sizeOf(v)));
      s.b.setAttribute('aria-label', NAMES[inst]);
      s.b.setAttribute('aria-pressed', String(v > 0));
      wake();
    },
    /* Who is playing now: playing[inst] true while its recording sounds. beatSecs: a beat. */
    moods(playing, beatSecs) {
      for (const inst of INSTRUMENTS) {
        const s = players[inst];
        s.playing = !!playing[inst];
        if (!s.av || s.b.firstChild !== s.av) continue;
        const mood = s.level <= 0 ? 'sleep' : playing[inst] ? 'play' : 'idle';
        if (mood !== s.mood) {
          s.mood = mood;
          setMood(s.av, mood, { beat: beatSecs });
        } else if (beatSecs) s.av.style.setProperty('--av-beat', `${beatSecs}s`);
      }
      wake();
    },
    /* A beat went by: the animals bounce (strong: the first of a measure). */
    beat(strong) {
      for (const inst of INSTRUMENTS) {
        const s = players[inst];
        if (s.mood === 'play' && s.b.firstChild === s.av) bounce(s.av, strong);
      }
    },
    /* Something changed (play, pause, a jump): the figures look again. */
    wake,
  };
  show(look);
  return api;
}
