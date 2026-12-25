/* Playing it in: he plays or taps along with a click, and it's written as he goes (dictation.js). While
   he does, a row in place of the tools has the beats, to see where he is, and Stop, and there's a pad to
   tap where nothing else is out to play. Afterwards the row says whether there are sixteenths or
   triplets in it, to put that right, and has another go. */
import { h, svg, figure, TRIPLET } from './parts.js';
import { eventsOf } from './blocks.js';
import { written } from './dictation.js';
import * as sound from './play.js';
import * as T from './tune.js';

const picture = { fine: () => figure(eventsOf('ssss', { n: 34, a: 0 }), [['begin', 'begin'], ['continue', 'continue'], ['continue', 'continue'], ['end', 'end']]), threes: () => svg('0 0 33 34', TRIPLET) };
/* How long he can play nothing before it stops by itself, in measures: before his first note, and after his last. */
const WAIT = 4, QUIET = 2;

/** { el (the row), pad, on (is he playing it in?), ready (have the clicks begun?), start(), stop(), down(pitch, when, finger, str):
    he plays a note, up(finger, when): he lets go of it, last (the pitch he played last) }. when is an event's timeStamp, and
    finger whatever tells one from another.
    does: { begin(): he starts, → { tune, v (his line), m, from (ticks into measure m), to (the last measure, or none), speed };
    write(what dictation.js makes of it, the measure he's in, whether it's the first of this take); hear(pitches); at(m, how much
    of it has gone): a beat sounds, m being null before he begins and once it's over; done(whether anything was written);
    again(): back to before it } */
export function playIn(does) {
  const beats = h('span', { class: 'ns-beats' });
  const stopB = h('button', { type: 'button', class: 'primary', onclick: () => stop() }, 'Stop');
  const can = {}, kinds = { fine: 'Sixteenths', threes: 'Triplets' };
  const kindB = Object.entries(kinds).map(([k, name], j, [, [other]]) => [k, h('button', { type: 'button', title: name, 'aria-label': name, onclick: (e) => choose(k, j ? 'fine' : other, e.currentTarget.getAttribute('aria-pressed') !== 'true') }, picture[k]())]);
  /* One he asks for takes the place of the other, unless he has asked for that as well. */
  function choose(k, other, yes) { can[k] = yes; if (yes) can[other] ??= false; write(); }
  const againB = h('button', { type: 'button', onclick: () => { does.again(); start(); } }, 'Try again');
  const el = h('div', { class: 'ns-take', role: 'group', 'aria-label': 'Playing it in', hidden: true });
  const pad = h('button', { type: 'button', class: 'ns-pad', tabIndex: -1, hidden: true });
  let now = null;         // the take that's going on, or was last: { …begin()'s, played: [{ on, off, p, str }], held: a Map of who's holding which, sound }
  let on = false, starting = false, first = true, soon = 0;

  async function start() {
    if (on || starting) return;
    starting = true;
    for (const k in kinds) delete can[k];
    const at = does.begin();
    now = { ...at, played: [], held: new Map(), last: null, heard: at.m };
    first = true;
    el.replaceChildren(beats, stopB);
    beats.replaceChildren();
    try {
      const going = await sound.along(at.tune, at.v, at.m, { speed: at.speed, beat });
      if (!starting) { going.stop(); return; }
      now.sound = going;
      on = true;
      for (const [x, fn] of Object.entries(hears)) document.addEventListener(x, fn);
    } finally { starting = false; }
  }
  /* Wherever a finger or the mouse lets go; and once he goes somewhere else it's over. */
  const lift = (e) => up(e.pointerId, e.timeStamp), hears = { pointerup: lift, pointercancel: lift, visibilitychange: () => { if (document.hidden) stop(); } };
  /* Each click: which beat it is, on the row and on the music. */
  function beat({ m, nth, of, part, count, long, at }) {
    beats.dataset.at = at;                // for the tests, which play in time with it
    if (beats.childElementCount !== of) beats.replaceChildren(...Array.from({ length: of }, (_, k) => h('i', {}, String(k + 1))));
    beats.classList.toggle('count', !!count);
    [...beats.children].forEach((x, k) => x.classList.toggle('on', k === nth));
    does.at(count ? null : m, part);
    if (nth || count) return;
    // A new measure. What he's played is written once the beat has gone by, when a moment's drawing can't be heard.
    const quiet = m - now.heard;
    if (m > now.to || quiet > (now.played.length ? QUIET : WAIT)) { stop(); return; }
    if (now.played.length) { clearTimeout(soon); soon = setTimeout(() => write(m), long * 300); }
  }
  function down(p, when, finger, str) {
    const t = now.sound.at(when), chord = [...now.held.values()].filter((x) => t - x.on < 6);
    const x = { on: t, p: [p], str: [str || 0] };
    // One that never let go.
    up(finger, when);
    now.played.push(x);
    now.held.set(finger, x);
    now.last = p;
    does.hear([...chord.flatMap((y) => y.p), p]);
    let m = now.m;
    for (let left = t; left >= size(m); m++) left -= size(m);
    now.heard = m;
  }
  const size = (m) => (now.tune.measures[m] ? T.cap(now.tune, m) : T.full(now.tune, now.tune.measures.length - 1));
  function up(finger, when) {
    const x = now?.held.get(finger);
    if (!x) return;
    x.off = Math.max(x.on + 1, now.sound.at(when));
    now.held.delete(finger);
  }
  /* What he's played so far, in place of what was there. */
  function write(m) {
    clearTimeout(soon);
    const { tune, from, to, speed } = now, end = to === undefined ? undefined : Array.from({ length: to - now.m + 1 }, (_, k) => size(now.m + k)).reduce((a, b) => a + b, 0);
    const got = written(now.played, tune, now.m, { from, to: end, can, speed, now: on ? now.sound.at(performance.now()) : undefined });
    if (!got) return false;
    for (const [k, b] of kindB) b.setAttribute('aria-pressed', String(can[k] ?? got.used[k]));
    does.write(got, m, first);
    first = false;
    return true;
  }
  function stop() {
    clearTimeout(soon);
    starting = false;
    if (!on) { now = null; does.at(null); does.done(false); return; }
    for (const finger of [...now.held.keys()]) up(finger, performance.now());
    now.sound.stop();
    for (const [x, fn] of Object.entries(hears)) document.removeEventListener(x, fn);
    on = false;
    does.at(null);
    const any = write();
    // Triplets are for time signatures of quarters and halves.
    kindB[1][1].hidden = T.timeAt(now.tune, now.m)[1] > 4;
    el.replaceChildren(h('span', {}, kindB.map(([, b]) => b)), againB);
    does.done(any);
  }
  return { el, pad, start, stop, down, up, get on() { return on || starting; }, get ready() { return on; }, get last() { return now?.last; } };
}
