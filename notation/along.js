/* Playing along with a shared tune (view.js): an instrument under the music that shows it as it goes. That's piano keys, or a
   bar for each note there is, as on a xylophone with the others taken off; what the reader has said they play, if it has a
   neck or a recorder's holes; a drum set's pads; or nothing, for more room. What sounds is lit, what comes next has a ring on
   it, and a press plays it. When it waits for them, the music goes on once they've played what's next, however long that takes:
   there, by its letter, on a MIDI keyboard, or on an instrument of their own or by singing it, which the microphone hears (ear.js). */
import { evOf, indexAt, isRest, keyAlter, keyAt, midi, modeAt, spell, starts, unpitched } from './tune.js';
import { staves } from './staves.js';
import { performance as perform } from './perform.js';
import { neck as makeNeck } from './neck.js';
import { bars as makeBars, pads as makePads } from './blocks.js';
import { pianoKeys } from './piano.js';
import { HOLES, noteOn, picture } from './holes.js';
import { TABS, tabOf } from './tab.js';
import { READERS, dressed, keyFor, readAt } from './readers.js';
import { drumsIn, drumsOn, kitFrom } from './sounds.js';
import { colorOf } from './names.js';
import { context, hold, prepare, wake } from './play.js';
import * as keyboards from './midi.js';
import * as ears from './ear.js';
import { letterName, solfege } from '../lesson/names.js';
import { choices, h, recall, remember, svg } from './parts.js';

const KINDS = { piano: 'Piano', bars: 'Bars', none: 'Just the music' };
const REFUSED = { NotAllowedError: 'The browser won’t let this page use the microphone. Allow it in its settings for this site.', NotFoundError: 'There’s no microphone on this device' };
/* The white key a number's on, or the one under it: which line or space. */
const white = (key) => 7 * (Math.floor(key / 12) - 1) + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][key % 12];

/** What they play along on. from: what the address says it is (KINDS, or 'own' for what they've said they play), to have it out
    from the start; wait: it waits for them from the start too; sized(): it has come out, changed or gone, so there's more or less room; say(text) tells them something; at(place): waiting,
    the music's at { m, at }, or null when it doesn't. Returns { button (that brings it out), el, is ('' when it's away),
    fit(tune, as): makes it for a tune, all of it, as somebody reads it (readers.js), show(step): as play.js has it, rest(bars): nothing's
    playing, and it begins with those measures (or places, as perform.js has them), waits: { m, at } if it does, to({ m, at }): it waits there,
    key(letter): one from the computer's keyboard, 0 for C to 6 for B, shut(): closes the microphone, destroy() }. */
export function playAlong({ from = '', wait: waited, sized, say, at: went }) {
  let tune, staff, lines = [], reads = '';      // the tune, as it's dressed for them; whose staff it is; the lines of music on it: [{ v, hand: 1 for a piano's left }]; and which of READERS they are, if any
  let own = null, pick = '';             // what they've said they play: { is, name }; and what's out: one of KINDS, or 'own'
  let kind = Object.hasOwn(KINDS, recall('notation-along-on')) ? recall('notation-along-on') : 'piano', out = recall('notation-along') === 'true';
  let steps = [], k = 0, loop = null;    // each time something new begins, as play.js has it; which is next, when it waits; and the measures it's in
  let waits = false, playing = false, got = new Set(), last = null, keyboard = null, gone = false;      // got: what they've played of what's next; last: the last pitch they played
  if (Object.hasOwn(KINDS, from)) { kind = pick = from; out = true; } else if (from === 'own') { pick = from; out = true; }
  if (waited) waits = out;

  const button = (label, act) => h('button', { type: 'button', 'aria-pressed': 'false', onclick: act }, label), press = (b, on) => b.setAttribute('aria-pressed', on);
  const outB = button('Play along', () => { out = !out; remember('notation-along', out); turn(); sized(); });
  const pickS = h('select', { 'aria-label': 'Play along on', onchange: () => { pick = pickS.value; if (KINDS[pick]) remember('notation-along-on', kind = pick); pickS.blur(); make(); listen(); sized(); } });
  const waitB = button('Wait for me', () => { waits = !waits; press(waitB, waits); begin(); listen(); });
  press(waitB, waits);
  const heardB = h('b'), micB = h('button', { type: 'button', class: 'ns-mic', 'aria-pressed': 'false', hidden: true, onclick: () => { if (hears) { shut(); remember('notation-mic', false); } else open(); } }, 'Mic', heardB);
  const midiB = keyboards.here() && button('MIDI', () => (keyboard ? unplug() : plug()));
  const board = h('div'), el = h('div', { class: 'ns-along', hidden: true }, h('div', { class: 'ns-along-by' }, pickS, waitB, micB, midiB), board);

  /* ---- What's played ---- */

  const L = (v) => tune.measures.map((M) => evOf(M, v)), all = () => lines.flatMap(({ v }) => L(v).flat()).filter((e) => !unpitched(e));
  /* What sounds at a place on their staff: [{ e, hand, fresh: it begins there, and isn't held on from before }]. A clap or a strum isn't theirs to play. */
  function sounding({ m, at }) {
    return lines.flatMap(({ v, hand }) => {
      const ev = evOf(tune.measures[m], v), i = indexAt({ ev }, at), e = ev[i], before = i ? ev[i - 1] : m && evOf(tune.measures[m - 1], v).at(-1);
      const held = before && before.tie && before.p.some((x) => e.p.some((y) => midi(x) === midi(y)));
      return isRest(e) || unpitched(e) ? [] : { e, hand, fresh: !held && starts({ ev })[i] === at };
    });
  }
  const fresh = (step) => (step ? sounding(step).filter((x) => x.fresh) : []);
  /* What's left to play before the music goes on: [{ p, e, j: which of the event's it is }]. */
  const left = () => fresh(steps[k]).flatMap(({ e }) => e.p.map((p, j) => ({ p, e, j }))).filter(({ p }) => !got.has(midi(p)));
  const key = () => keyAt(tune, 0), spelled = (number) => spell(number, key(), modeAt(tune, 0));
  const named = ({ n, a }, its = key()) => (tune.names === 'solfa' ? solfege(n % 7, a, its) : letterName(n % 7, a));

  /* ---- What it's on ---- */

  let light, buttonOf;                    // light(on, next, then: what's after that): lists as sounding() has them; buttonOf(p, e, j): the one to press for a pitch, if there is
  const again = (x) => x.animate?.([{ opacity: 0.35 }, { opacity: 1 }], 170);
  /* Lights an instrument's buttons: worth(p, e, j) is the value of the one for a pitch of an event. Of a chord that waits for them, only what's left has a ring. */
  const buttons = (el, worth) => (on, next) => {
    const [a, b] = [on, next].map((list) => new Map(list.flatMap((x) => x.e.p.map((p, j) => [String(worth(p, x.e, j)), { ...x, p }]))));
    for (const [value, { p }] of b) if (got.has(midi(p))) b.delete(value);
    for (const x of el.querySelectorAll('button')) {
      const lit = a.get(x.value), soon = b.get(x.value);
      x.classList.toggle('on', !!lit);
      x.classList.toggle('next', !!soon);
      x.classList.toggle('left', !!(lit || soon)?.hand);
      if (lit && tune.colors) x.style.setProperty('--lit', colorOf(lit.p)); else x.style.removeProperty('--lit');
      if (lit?.fresh) again(x);
    }
    // One that's too wide for the screen slides along with the music.
    const some = [...el.querySelectorAll('.on, .next')].map((x) => x.getBoundingClientRect());
    if (!some.length || el.scrollWidth <= el.clientWidth + 1) return;
    const { left, right, width } = el.getBoundingClientRect(), l = Math.min(...some.map((r) => r.left)), r = Math.max(...some.map((x) => x.right));
    if (l < left + 20 || r > right - 20) el.scrollTo({ left: el.scrollLeft + (l + r) / 2 - left - width / 2, behavior: 'smooth' });
  };
  const lights = (el, worth) => { light = buttons(el, worth); buttonOf = (...one) => el.querySelector(`[value="${worth(...one)}"]`); };
  const pitchIn = (value) => { const [n, a] = value.split('.').map(Number); return { n, a }; };

  const makes = {
    piano() {
      // From a C or an F to an E or a B, and two octaves of it at least.
      const numbers = all().flatMap((e) => e.p.map(midi)), top = Math.max(...numbers);
      let low = white(Math.min(...numbers)), high = midi({ n: white(top), a: 0 }) === top ? white(top) : white(top) + 1;
      while (low % 7 !== 0 && low % 7 !== 3) low--;
      while ((high % 7 !== 2 && high % 7 !== 6) || high - low < 13) high++;
      const made = h('div', { class: 'ns-piano', role: 'group', 'aria-label': 'Piano' }, pianoKeys(low, high, (number, name, is) => {
        const x = spelled(number), says = tune.names !== 'solfa' ? is === 'w' && name[0] : keyAlter(key(), x.n) === x.a && solfege(x.n % 7, x.a, key());
        return h('button', { type: 'button', class: is, tabIndex: -1, 'aria-label': name, value: number }, says && h('i', {}, says));
      }));
      pressed(made, (value) => spelled(Number(value)));
      lights(made, midi);
      return made;
    },
    bars() {
      const notes = new Map();
      for (const e of all()) for (const p of e.p) if (!notes.has(midi(p))) notes.set(midi(p), { n: p.n, a: p.a });
      const list = [...notes.values()].sort((a, b) => midi(a) - midi(b)), made = makeBars(list);
      made.fit(tune, key());
      made.el.style.setProperty('--many', list.length);
      pressed(made.el, pitchIn);
      lights(made.el, (p) => { const { n, a } = notes.get(midi(p)) || p; return `${n}.${a}`; });
      return made.el;
    },
    pads() {
      const { el: made } = makePads(drumsIn(all()));
      pressed(made, pitchIn);
      lights(made, ({ n, a }) => `${n}.${a}`);
      return made;
    },
    neck() {
      const { lines: strings, at } = tabOf(tune, staff.v), made = makeNeck();
      made.fit(staff.tab, staff.clef);
      pressed(made.el, (value) => { const [s, f] = value.split('.').map(Number); return spelled(strings[s].open + f); });
      // One that isn't in the music goes on the lowest fret that has it.
      const lowest = (p) => strings.map((x, s) => [s, midi(p) - x.open]).filter((x) => made.el.querySelector(`[value="${x.join('.')}"]`)).sort((a, b) => a[1] - b[1])[0]?.join('.') || '';
      lights(made.el, (p, e, j) => { const x = e && at.get(e)?.[j]; return x ? `${x.s}.${x.k}` : e ? '' : lowest(p); });
      return made.el;
    },
    /* The fingering that's on now, or that the music's waiting for, and the next one beside it. */
    holes() {
      const made = h('div', { class: 'ns-blown' }), one = ([x], kind) => {
        const p = x?.e.p.at(-1), n = p ? noteOn(staff.holes, midi(p)) : -1;
        return h('div', { class: kind }, n >= 0 && svg('-17 -2 34 76', picture(staff.holes, n)), h('b', {}, p && named(p)));
      };
      light = (on, next, then) => { const now = one(then ? next : on, 'on'); made.replaceChildren(now, one(then || next, 'next')); if (then || on[0]?.fresh) again(now); };
      buttonOf = () => null;
      return made;
    },
    none() { light = () => {}; buttonOf = () => null; return ''; },
  };

  /** Makes it, whatever it is. */
  function make() {
    const is = staff.struck ? 'pads' : pick === 'own' ? own.is : pick;
    board.replaceChildren(makes[is]());
    prepare(staff.sound, new Set(all().flatMap((e) => e.p.map(midi))));
    begin(loop, steps[k]);
    row();
  }
  function fit(whole, as) {
    const begins = !tune;
    tune = dressed(whole, as);
    staff = readAt(tune, as);
    const list = staves(tune), first = list.findIndex((s) => s.v === staff.v), end = list.findIndex((s, j) => j > first && !s.brace), was = own?.name;
    lines = list.slice(first, end < 0 ? undefined : end).flatMap((s, j) => [s.v, ...(s.two ? [s.v + 1] : [])].map((v) => ({ v, hand: j })));
    reads = Object.hasOwn(READERS, as.is) ? as.is : '';
    own = staff.tab ? { is: 'neck', name: TABS[staff.tab.is].name } : staff.holes ? { is: 'holes', name: HOLES[staff.holes].name } : null;
    // Saying what they play has that out.
    if (begins ? !(KINDS[pick] || (own && pick)) : own?.name !== was) pick = own ? 'own' : kind;
    pickS.replaceChildren(...choices([...(own ? [['own', own.name]] : []), ...Object.entries(KINDS)], pick));
    pickS.hidden = staff.struck;
    // A rhythm by itself has nothing to show.
    outB.hidden = staff.rhythm || all().every(isRest);
    turn();
  }
  function turn() {
    el.hidden = !out || outB.hidden;
    press(outB, !el.hidden);
    if (!el.hidden) { make(); return; }
    waits = false;
    press(waitB, false);
    row();
    went(null);
  }

  /* ---- Playing it ---- */

  function pressed(el, pitchOf) {
    const held = new Map(), up = (e) => { held.get(e.pointerId)?.(); held.delete(e.pointerId); };
    el.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('button');
      if (b && !e.button) { up(e); held.set(e.pointerId, down(pitchOf(b.value), b)); }
    });
    for (const is of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(is, up);
    // An iPad lets a page make its first sound only once the finger lifts.
    el.addEventListener('click', wake);
    // The keys never take the keyboard's focus, so Space is still Play.
    el.addEventListener('mousedown', (e) => e.preventDefault());
  }
  const waiting = () => waits && !playing && !el.hidden && steps.length > 0;
  /* Marks the button of a pitch they play: only held, a hit or a miss. Returns what takes that off, once it's been seen. */
  function marked(p, b, is) {
    const from = performance.now();
    if (tune.colors) b?.style.setProperty('--lit', colorOf(p));
    b?.classList.add(is);
    return () => setTimeout(() => b?.classList.remove(is), 180 - performance.now() + from);
  }
  /* They play a pitch, which the music may be waiting for; b is its button. Returns what lets it go. */
  function down(p, b = buttonOf(p)) {
    const up = hold(p, staff.sound), need = waiting() && fresh(steps[k]).some(({ e }) => e.p.some((x) => midi(x) === midi(p)));
    last = p;
    if (need) { got.add(midi(p)); if (left().length) wait(); else goTo(k + 1); } else follow();
    const off = marked(p, b, !waiting() ? 'held' : need ? 'hit' : 'miss');
    return () => { up(); off(); };
  }
  /* It waits for what's left; was: the one they've just played or sung, when it's the microphone that heard it. */
  function wait(was) {
    const need = fresh(steps[k]);
    if (waiting()) light([], need, fresh(steps[(k + 1) % steps.length])); else light([], need);
    went(waiting() ? steps[k] : null);
    follow(was);
  }
  function goTo(to, was) {
    if (to >= steps.length) say('You played all of it!');
    k = to % steps.length;
    got = new Set();
    wait(was);
  }
  /* From the beginning, or from that of the measures that are looped; or from a step there was, if there still is. */
  function begin(bars = loop, from) {
    loop = bars;
    playing = false;
    if (el.hidden) return;
    steps = perform(tune, bars ? bars[0] : 0, null, bars).steps.filter((x) => !x.voice && !x.over && fresh(x).length);
    if (steps.length) goTo(Math.max(0, steps.findIndex((x) => x.m === from?.m && x.at === from.at))); else { light([], []); went(null); follow(); }
  }

  /* ---- The microphone ---- */

  let ear = null, hears = 0, wrong = null;      // what follows them (ear.js); which time it's been opened, or 0 when it's closed; and what takes the mark off the one they're playing that's wrong
  /* What it listens for is what the music waits for. */
  const follow = (was) => ear?.waits(waiting() ? left().map(({ p }) => midi(p)) : null, was);
  /* Any one of a chord's will do: it can't tell them all. */
  function right(number) {
    const { p, e, j } = left().find((x) => midi(x.p) === number);
    marked(p, buttonOf(p, e, j), 'hit')();
    goTo(k + 1, number);
  }
  /* What they're playing that isn't it, or null once they don't: by its name on the button, as they'd read it, and in the octave that's nearest, on what they play along on. */
  function other(number) {
    wrong?.();
    wrong = null;
    heardB.textContent = '';
    if (number === null) return;
    const p = spelled(number - 12 * Math.round((number - midi(left()[0].p)) / 12)), its = reads && keyFor(reads, key());
    wrong = marked(p, buttonOf(p), 'miss');
    heardB.textContent = reads ? named(spell(midi(p) + READERS[reads].up, its, modeAt(tune, 0)), its) : named(p);
  }
  async function open(quiet) {
    const me = hears = performance.now();
    press(micB, true);
    try {
      const it = await ears.listen(context(), { right, other, level: (x) => micB.style.setProperty('--level', x) });
      if (hears !== me) { it.stop(); return; }
      ear = it;
      say('');
      remember('notation-mic', true);
      follow();
    } catch (e) { if (hears === me) { shut(); if (!quiet) say(REFUSED[e.name] || 'The microphone didn’t start. Something else may be using it.'); } }
  }
  function shut() { ear?.stop(); ear = null; hears = 0; press(micB, false); }
  /* There's a button for it while the music waits for them. */
  function row() { micB.hidden = !waits || !ears.here() || staff.struck; if (micB.hidden) shut(); }
  /* It's opened for them when there's nothing there to press, or if it was the last time and the browser won't have to ask. */
  async function listen() {
    row();
    if (micB.hidden || hears) return;
    if (!board.querySelector('button') && !keyboard) open(); else if (recall('notation-mic') === 'true' && await ears.allowed() && !micB.hidden && !hears) open(true);
  }
  // It isn't left open behind something else.
  const hidden = () => { if (document.hidden) shut(); };
  document.addEventListener('visibilitychange', hidden);

  /* ---- A MIDI keyboard ---- */

  async function plug(quiet) {
    const held = new Map(), here = () => !el.hidden && !document.querySelector('dialog[open]') && !!el.closest('.ns-stage') === !!document.querySelector('.ns-stage');
    try {
      keyboard = await keyboards.listen((number) => { if (here()) held.set(number, down(staff.struck ? kitFrom(number, drumsOn(staff.kit)) : spelled(number))); }, (number) => { held.get(number)?.(); held.delete(number); });
      if (gone) { keyboard.stop(); return; }
      press(midiB, true);
      remember('notation-midi', true);
      if (!quiet) say(keyboard.names().length ? `Listening to ${keyboard.names().join(' and ')}` : 'Plug in a MIDI keyboard to play along on it');
    } catch { if (!quiet) say('The browser won’t let this page hear a MIDI keyboard. Allow MIDI in its settings for this site.'); }
  }
  function unplug() { keyboard.stop(); keyboard = null; press(midiB, false); remember('notation-midi', false); }
  if (midiB && recall('notation-midi') === 'true') keyboards.allowed().then((yes) => { if (yes && !gone) plug(true); });

  return {
    button: outB, el, fit,
    get is() { return el.hidden ? '' : pick; },
    get waits() { return waiting() ? steps[k] : null; },
    show(step) {
      if (el.hidden || step.voice || step.over) return;
      playing = true;
      got.clear();
      follow();
      light(sounding(step), fresh(step.after((x) => fresh(x).length)));
    },
    rest: (bars) => begin(bars, steps[k]),
    to({ m, at = 0 }) { goTo(Math.max(0, steps.findIndex((x) => x.m > m || (x.m === m && x.at >= at)))); },
    key(letter) {
      if (el.hidden) return false;
      // The nearest there is to what's next, or to the last one.
      const some = all().flatMap((e) => e.p), near = waiting() ? left().map(({ p }) => p) : [last || some[0]];
      const far = (p) => Math.min(...near.map((x) => Math.abs(midi(x) - midi(p)))), its = some.filter((p) => p.n % 7 === letter);
      if (its.length) setTimeout(down(its.reduce((a, b) => (far(b) < far(a) ? b : a))), 400);
      return its.length > 0;
    },
    shut,
    destroy() { gone = true; keyboard?.stop(); shut(); document.removeEventListener('visibilitychange', hidden); },
  };
}
