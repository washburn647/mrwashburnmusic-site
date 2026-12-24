/* The jam: an animal for each instrument, sitting round a rug. Each one's size follows its
   slider (none: it dozes), it plays while its recording has sound in it, and bounces on the beat.
   The animals are Musician Maker's (musician-maker/avatar.js); their instruments are art.js's. */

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

const RUG = '<svg class="rug" viewBox="0 0 400 140" preserveAspectRatio="none" aria-hidden="true">'
  + [['#8a3b2a', 196, 68], ['#d9a54e', 184, 62], ['#5f7f52', 170, 56], ['#c9573a', 154, 49], ['#e6c98a', 136, 42], ['#6f5a8a', 116, 35], ['#d9a54e', 94, 27], ['#b84a32', 70, 19], ['#e6c98a', 44, 11]]
    .map(([c, rx, ry]) => `<ellipse cx="200" cy="70" rx="${rx}" ry="${ry}" fill="${c}"/>`).join('')
  + '</svg>';

/* host: where the stage goes. onTap(inst): an animal was tapped. */
export function jam(host, { onTap } = {}) {
  const el = document.createElement('div');
  el.className = 'jam';
  el.innerHTML = RUG; // fixed markup
  const players = {};
  for (const inst of INSTRUMENTS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'seat';
    b.dataset.inst = inst;
    const av = avatar({ ...CAST[inst], color: 'natural' }, { bg: false, view: VIEW, held: { id: `ot-${inst}`, hold: HELD[inst] } });
    b.append(av);
    b.addEventListener('click', () => onTap?.(inst));
    el.append(b);
    players[inst] = { b, av, mood: 'idle', level: 0.7 };
  }
  host.append(el);

  return {
    el,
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
      return at;
    },
    /* An instrument's slider moved. */
    level(inst, v) {
      const s = players[inst];
      s.level = v;
      s.b.style.setProperty('--size', String(sizeOf(v)));
      s.b.setAttribute('aria-label', NAMES[inst]);
      s.b.setAttribute('aria-pressed', String(v > 0));
    },
    /* Who is playing now: playing[inst] true while its recording sounds. beatSecs: a beat. */
    moods(playing, beatSecs) {
      for (const inst of INSTRUMENTS) {
        const s = players[inst];
        const mood = s.level <= 0 ? 'sleep' : playing[inst] ? 'play' : 'idle';
        if (mood !== s.mood) {
          s.mood = mood;
          setMood(s.av, mood, { beat: beatSecs });
        } else if (beatSecs) s.av.style.setProperty('--av-beat', `${beatSecs}s`);
      }
    },
    /* A beat went by: the players bounce (strong: the first of a measure). */
    beat(strong) {
      for (const inst of INSTRUMENTS) if (players[inst].mood === 'play') bounce(players[inst].av, strong);
    },
  };
}
