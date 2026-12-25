/* Playing along with a shared tune (view.js): an instrument under the music that shows it as it goes. That's piano keys, or a
   bar for each note there is, as on a xylophone with the others taken off; what the reader has said they play, if it has a
   neck or a recorder's holes; or a drum set's pads. What sounds is lit, what comes next has a ring on it, and a press
   plays it. When it waits for them, the music goes on once they've played what's next, however long that takes. */
import { evOf, indexAt, isRest, keyAlter, keyAt, midi, modeAt, spell, starts } from './tune.js';
import { staves } from './staves.js';
import { performance as perform } from './perform.js';
import { neck as makeNeck } from './neck.js';
import { bars as makeBars, pads as makePads } from './blocks.js';
import { pianoKeys } from './piano.js';
import { HOLES, noteOn, picture } from './holes.js';
import { TABS, tabOf } from './tab.js';
import { dressed, readAt } from './readers.js';
import { drumsIn, kitFrom } from './sounds.js';
import { colorOf } from './names.js';
import { hold, prepare, wake } from './play.js';
import * as keyboards from './midi.js';
import { letterName, solfege } from '../lesson/names.js';
import { choices, h, recall, remember, svg } from './parts.js';

const KINDS = { piano: 'Piano', bars: 'Bars' };
/* The white key a number's on, or the one under it: which line or space. */
const white = (key) => 7 * (Math.floor(key / 12) - 1) + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][key % 12];

/** What they play along on. from: what the address says it is (KINDS, or 'own' for what they've said they play), to have it out
    from the start; sized(): it has come out, changed or gone, so there's more or less room; say(text) tells them something; at(place): waiting,
    the music's at { m, at }, or null when it doesn't. Returns { button (that brings it out), el, is ('' when it's away),
    fit(tune, as): makes it for a tune, all of it, as somebody reads it (readers.js), show(step): as play.js has it, rest(bars): nothing's
    playing, and it begins with those measures, waits: { m, at } if it does, to(m): it waits at that measure,
    key(letter): one from the computer's keyboard, 0 for C to 6 for B, destroy() }. */
export function playAlong({ from = '', sized, say, at: went }) {
  let tune, staff, lines = [];           // the tune, as it's dressed for them; whose staff it is; and the lines of music on it: [{ v, hand: 1 for a piano's left }]
  let own = null, pick = '';             // what they've said they play: { is, name }; and what's out: one of KINDS, or 'own'
  let kind = Object.hasOwn(KINDS, recall('notation-along-on')) ? recall('notation-along-on') : 'piano', out = recall('notation-along') === 'true';
  let steps = [], k = 0, loop = null;    // each time something new begins, as play.js has it; which is next, when it waits; and the measures it's in
  let waits = false, playing = false, got = new Set(), last = null, keyboard = null, gone = false;      // got: what they've played of what's next; last: the last pitch they played
  if (Object.hasOwn(KINDS, from)) { kind = pick = from; out = true; } else if (from === 'own') { pick = from; out = true; }

  const button = (label, act) => h('button', { type: 'button', 'aria-pressed': 'false', onclick: act }, label), press = (b, on) => b.setAttribute('aria-pressed', on);
  const outB = button('Play along', () => { out = !out; remember('notation-along', out); turn(); sized(); });
  const pickS = h('select', { 'aria-label': 'Play along on', onchange: () => { pick = pickS.value; if (KINDS[pick]) remember('notation-along-on', kind = pick); pickS.blur(); make(); sized(); } });
  const waitB = button('Wait for me', () => { waits = !waits; press(waitB, waits); begin(); });
  const midiB = keyboards.here() && button('MIDI', () => (keyboard ? unplug() : plug()));
  const board = h('div'), el = h('div', { class: 'ns-along', hidden: true }, h('div', { class: 'ns-along-by' }, pickS, waitB, midiB), board);

  /* ---- What's played ---- */

  const L = (v) => tune.measures.map((M) => evOf(M, v)), all = () => lines.flatMap(({ v }) => L(v).flat());
  /* What sounds at a place on their staff: [{ e, hand, fresh: it begins there, and isn't held on from before }]. */
  function sounding({ m, at }) {
    return lines.flatMap(({ v, hand }) => {
      const ev = evOf(tune.measures[m], v), i = indexAt({ ev }, at), e = ev[i], before = i ? ev[i - 1] : m && evOf(tune.measures[m - 1], v).at(-1);
      const held = before && before.tie && before.p.some((x) => e.p.some((y) => midi(x) === midi(y)));
      return isRest(e) ? [] : { e, hand, fresh: !held && starts({ ev })[i] === at };
    });
  }
  const fresh = (step) => (step ? sounding(step).filter((x) => x.fresh) : []);
  const key = () => keyAt(tune, 0), spelled = (number) => spell(number, key(), modeAt(tune, 0));

  /* ---- What it's on ---- */

  let light, buttonOf;                    // light(on, next): lists as sounding() has them; buttonOf(p): the one to press for a pitch, if there is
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
  const lights = (el, worth) => { light = buttons(el, worth); buttonOf = (p) => el.querySelector(`[value="${worth(p)}"]`); };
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
      lights(made.el, (p, e, j) => { const x = at.get(e)?.[j]; return x ? `${x.s}.${x.k}` : ''; });
      return made.el;
    },
    /* The fingering that's on now, and the next one beside it. */
    holes() {
      const made = h('div', { class: 'ns-blown' }), one = ([x], kind) => {
        const p = x?.e.p.at(-1), n = p ? noteOn(staff.holes, midi(p)) : -1;
        return h('div', { class: kind }, n >= 0 && svg('-17 -2 34 76', picture(staff.holes, n)), h('b', {}, p && (tune.names === 'solfa' ? solfege(p.n % 7, p.a, key()) : letterName(p.n % 7, p.a))));
      };
      light = (on, next) => { const now = one(on, 'on'); made.replaceChildren(now, one(next, 'next')); if (on[0]?.fresh) again(now); };
      buttonOf = () => null;
      return made;
    },
  };

  /** Makes it, whatever it is. */
  function make() {
    const is = staff.struck ? 'pads' : pick === 'own' ? own.is : pick;
    board.replaceChildren(makes[is]());
    prepare(staff.sound, new Set(all().flatMap((e) => e.p.map(midi))));
    // There's nothing to press on a recorder.
    waitB.hidden = is === 'holes';
    begin(loop, steps[k]);
  }
  function fit(whole, as) {
    const begins = !tune;
    tune = dressed(whole, as);
    staff = readAt(tune, as);
    const list = staves(tune), first = list.findIndex((s) => s.v === staff.v), end = list.findIndex((s, j) => j > first && !s.brace), was = own?.name;
    lines = list.slice(first, end < 0 ? undefined : end).flatMap((s, j) => [s.v, ...(s.two ? [s.v + 1] : [])].map((v) => ({ v, hand: j })));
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
  const waiting = () => waits && !playing && !el.hidden && !waitB.hidden && steps.length > 0;
  /* They play a pitch, which the music may be waiting for; b is its button. Returns what lets it go. */
  function down(p, b = buttonOf(p)) {
    const up = hold(p, staff.sound), from = performance.now();
    let is = 'held';
    last = p;
    if (waiting()) {
      const need = new Set(fresh(steps[k]).flatMap(({ e }) => e.p.map(midi)));
      is = need.has(midi(p)) ? 'hit' : 'miss';
      if (is === 'hit') { got.add(midi(p)); if (got.size === need.size) goTo(k + 1); else light([], fresh(steps[k])); }
    }
    if (tune.colors) b?.style.setProperty('--lit', colorOf(p));
    b?.classList.add(is);
    return () => { up(); setTimeout(() => b?.classList.remove(is), 180 - performance.now() + from); };
  }
  function goTo(to) {
    if (to >= steps.length) say('You played all of it!');
    k = to % steps.length;
    got = new Set();
    light([], fresh(steps[k]));
    went(waiting() ? steps[k] : null);
  }
  /* From the beginning, or from that of the measures that are looped; or from a step there was, if there still is. */
  function begin(bars = loop, from) {
    loop = bars;
    playing = false;
    if (el.hidden) return;
    steps = perform(tune, bars ? bars[0] : 0, null, bars).steps.filter((x) => !x.voice && !x.over && fresh(x).length);
    if (steps.length) goTo(Math.max(0, steps.findIndex((x) => x.m === from?.m && x.at === from.at))); else { light([], []); went(null); }
  }

  /* ---- A MIDI keyboard ---- */

  async function plug(quiet) {
    const held = new Map(), here = () => !el.hidden && !document.querySelector('dialog[open]') && !!el.closest('.ns-stage') === !!document.querySelector('.ns-stage');
    try {
      keyboard = await keyboards.listen((number) => { if (here()) held.set(number, down(staff.struck ? kitFrom(number) : spelled(number))); }, (number) => { held.get(number)?.(); held.delete(number); });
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
      light(sounding(step), fresh(step.after((x) => fresh(x).length)));
    },
    rest: (bars) => begin(bars, steps[k]),
    to(m) { goTo(Math.max(0, steps.findIndex((x) => x.m >= m))); },
    key(letter) {
      if (el.hidden) return false;
      // The nearest there is to what's next, or to the last one.
      const some = all().flatMap((e) => e.p), near = waiting() ? fresh(steps[k]).flatMap(({ e }) => e.p) : [last || some[0]];
      const far = (p) => Math.min(...near.map((x) => Math.abs(midi(x) - midi(p)))), its = some.filter((p) => p.n % 7 === letter);
      if (its.length) setTimeout(down(its.reduce((a, b) => (far(b) < far(a) ? b : a))), 400);
      return its.length > 0;
    },
    destroy() { gone = true; keyboard?.stop(); },
  };
}
