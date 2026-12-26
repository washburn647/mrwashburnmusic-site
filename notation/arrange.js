/* The Arrange menu: chords for the tune (harmony.js), and parts to go with it (accompany.js). */
import { h } from './parts.js';
import { keyAt, modeAt, lastUsed } from './tune.js';
import { choices, harmonize } from './harmony.js';
import { PARTS, accompany } from './accompany.js';

/** A chord as it's shown: B♭, F♯m. */
export const shown = (name) => name.replace(/#/g, '♯').replace(/b/g, '♭');
const listed = (names) => names.map(shown).join(', ').replace(/, ([^,]*)$/, ' and $1');

/** at() is the measure he's in, some() the first and last he selected, if he has, and v() the line he's on, which
    is one further down once there's a new one (added(line)) over it. change(fn) and say(text) are the editor's.
    Returns { el: what's in the menu, fill: when the tune or where he is has changed, suggest(more) }. */
export function arranger(tune, { at, some, v, added, change, say }) {
  const button = (label, act) => h('button', { type: 'button', onclick: act }, label);
  const chords = () => JSON.stringify(tune.measures.map((M) => M.chords));
  /* What's written over is worth a word, unless it's only what the menu has just made, as when he tries one after another. */
  let ours = '';
  const music = () => JSON.stringify(tune.measures), fresh = () => music() !== ours, BACK = 'Undo brings back what was there';
  /* For what he selected, or all of it; or if his stop well before the end, from there on. */
  function suggest(more) {
    const last = lastUsed(tune), stop = tune.measures.findLastIndex((M) => M.chords.length), [from, to] = some() || [stop >= 0 && last - stop > 3 ? stop + 1 : 0, last];
    const was = chords(), over = fresh() && tune.measures.slice(from, to + 1).some((M) => M.chords.length);
    if (change(() => harmonize(tune, { from, to, more })) === false) { say('Write some notes first'); return; }
    say(chords() === was ? 'Those fit best already' : over ? BACK : '');
    ours = music();
  }
  function part(what) {
    const [from, to] = some() || [], yours = fresh();
    let made = null;
    change(() => { made = accompany(tune, v(), what, { from, to }); if (made?.added) added(made.at); return !!made; });
    if (!made) { say(made === 0 ? 'That’s as many staves as there can be' : 'Write some notes first'); return; }
    say(made.over && yours ? BACK : '');
    ours = music();
  }
  const few = button('', () => suggest(false)), others = button('', () => suggest(true));
  few.title = 'Suggest chords (Shift+K)';
  const off = button('Take out the chords', () => { const [from, to] = some() || [0, tune.measures.length - 1]; change(() => { for (let m = from; m <= to; m++) tune.measures[m].chords = []; }); });
  return {
    el: h('div', {}, few, others, off, h('div', { class: 'ns-parts' }, Object.entries(PARTS).map(([k, name]) => button(name, () => part(k))))), suggest,
    fill() {
      const [some, more] = choices(keyAt(tune, at()), modeAt(tune, at()));
      few.textContent = `Suggest ${listed(some)}`;
      others.textContent = `Suggest ${listed(more)} too`;
      off.hidden = !tune.measures.some((M) => M.chords.length);
    },
  };
}
