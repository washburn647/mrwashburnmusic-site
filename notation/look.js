/* The View menu: what's written under the notes (names.js), the notes' colors, whether they're only sticks, the chords by their names or by their
   steps (numbers.js), tab (tab.js), a recorder's fingerings (holes.js), the chords' shapes (chords.js), how many measures go on a line, and how big the music is. All but the
   last are the tune's, so they go along when it's shared or printed; in a shared one (view.js) they're
   the reader's to change, and there's whose part they read and what instrument it's for (readers.js). How
   big it is, is this device's. */
import { h, choices, remember, recall } from './parts.js';
import { NAMES } from './names.js';
import { NUMERALS } from './numbers.js';
import { PER, perLine } from './tune.js';
import { TABS, CAPO, usual, made, setTab, sayTab, readTab } from './tab.js';
import { HOLES } from './holes.js';
import { staves, staffOf, setHoles, setSticks, canStick, players, keyless } from './staves.js';
import { HANDS, chordsIn, shapesFor } from './chords.js';
import { READERS, PLAYS, NOTES, readAt, toPart, toReader } from './readers.js';

export const SIZES = [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.15, 1.3, 1.5, 1.75, 2, 2.25, 2.5, 3, 3.5, 4];
const STEPS = { roman: 'Chords as Roman numerals', numbers: 'Chords as numbers' };
const SAYS = { abc: 'Letter names', solfa: 'Solfège', du: 'Rhythm syllables', ta: 'Rhythm syllables', count: 'Counting' };

/** change(fn) makes a change to the tune; sized() draws it again, as big as size says; staff() is the
    line of the staff a tab is for; as, for someone who's reading it, is what they've picked (readers.js),
    which this changes; fit(): makes it as big as fits, on the big screen, where the size isn't kept. Returns { el: what's
    in the menu, fill: when the tune, the staff or the size has changed, size }. */
export function looks(tune, change, sized, staff, as, fit) {
  const button = (label, act, more) => h('button', { type: 'button', onclick: act, ...more }, label);
  const names = Object.entries(NAMES).map(([k, label]) => [k, button(label, () => change(() => { if (tune.names === k) delete tune.names; else tune.names = k; }), { title: SAYS[k] })]);
  // A tune's notes are nothing without their heads, unless it says what they are.
  let named = false;
  const stick = button('Sticks', () => change(() => {
    const { v, struck, sticks } = its();
    setSticks(tune, v, !sticks);
    if (!sticks && !struck && !tune.names) { tune.names = 'solfa'; named = true; } else if (sticks && named) { if (tune.names === 'solfa') delete tune.names; named = false; }
  }), { title: 'Stick notation: no noteheads' });
  const colors = button('Colors', () => change(() => { if (tune.colors) delete tune.colors; else tune.colors = true; }));
  const steps = Object.entries(NUMERALS).map(([k, label]) => [k, button(label, () => change(() => { if (tune.numerals === k) delete tune.numerals; else tune.numerals = k; }), { title: STEPS[k] })]);
  // With the words, whether the chords are over them.
  const beats = button('Beats', () => change(() => { as.beats = !as.beats; remember('notation-beats', as.beats); }), { title: 'A stroke for every beat' });
  const plain = button('Chords', () => change(() => { as.plain = !as.plain; remember('notation-plain', as.plain); }));
  // The staff a tab is for; and whether it's written for some other instrument.
  const its = () => (as ? readAt(tune, as) : staves(tune)[staffOf(tune, staff())]), moved = () => !!as && Object.hasOwn(READERS, as.is);
  const pick = (label, options, put) => h('select', { 'aria-label': label, onchange: (e) => { const { value } = e.target; change(() => put(value)); e.target.blur(); } }, choices(options));
  const capos = Array.from({ length: CAPO + 1 }, (_, k) => [k, k ? `Capo ${k}` : 'No capo']);
  /* An instrument, and its tuning and capo once there's one: get() and set(to) are for what the tune
     has of it, and first(is) is what it has to begin with. */
  function strung(what, options, get, set, first) {
    const isS = pick(what, options, (is) => set(is && first(is)));
    const tuningS = pick(`${what}: tuning`, [], (tuning) => set(made({ ...get(), tuning }))), capoS = pick(`${what}: capo`, capos, (capo) => set(made({ ...get(), capo: Number(capo) })));
    function fill() {
      const { is = '', tuning, capo = 0 } = get() || {}, all = TABS[is] && Object.entries(TABS[is].tunings);
      isS.value = is;
      tuningS.hidden = !all;
      capoS.hidden = !all || !!TABS[is].fingers;
      if (!all) return;
      if (tuningS.dataset.is !== is) { tuningS.dataset.is = is; tuningS.replaceChildren(...all.map(([k, [name]]) => h('option', { value: k }, name))); }
      tuningS.value = tuning || all[0][0];
      capoS.value = capo;
    }
    return { all: [isS, tuningS, capoS], isS, fill };
  }
  const first = (is) => (Object.hasOwn(TABS, is) ? usual(is, tune.key, tune.mode) : { is });
  // A staff has one or the other: a tab, or fingerings. What a reader picks is only for what they see (readers.js).
  const has = () => { const { tab, holes } = its(); return tab || (holes && { is: holes }); };
  const forTabs = Object.entries(TABS).map(([k, { name }]) => [k, `${name} tab`]), forHoles = Object.entries(HOLES).map(([k, { name }]) => [k, `${name} fingerings`]);
  const tabs = as ? strung('Your instrument', [['', 'Just the notes'], ['Tab', forTabs], ['Fingerings', forHoles], ...PLAYS],
    () => (as.is === NOTES ? undefined : as.is ? readTab(as.is) || { is: as.is } : has()), (to) => toReader(tune, as, to ? sayTab(to) : has() ? NOTES : ''), first)
    : strung('Tab', [['', 'No tab'], ...forTabs, ...forHoles], has, (to) => (to && Object.hasOwn(HOLES, to.is) ? setHoles(tune, staff(), to.is) : setTab(tune, staff(), to)), first);
  const hands = strung('Chord shapes', [['', 'No chord shapes'], ...Object.entries(HANDS).map(([k, name]) => [k, `${name} chords`])], () => !moved() && tune.shapes, (to) => { if (to) tune.shapes = to; else delete tune.shapes; }, (is) => shapesFor(tune, is));
  const all = as ? players(tune) : [], whose = all.length > 1 && pick('Whose part', [['', 'Every part'], ...all.map(({ v, name }) => [v, name])], (v) => toPart(tune, as, v && Number(v)));
  const lines = pick('Measures on a line', PER.map((n) => [n, `${n} measure${n > 1 ? 's' : ''} a line`]), (n) => { delete tune.per; if (Number(n) !== perLine(tune)) tune.per = Number(n); });
  const at = button('', () => (fit ? fit() : go(1)), { class: 'ns-rate' });
  // As big as fits can be between two of them.
  const step = (by) => go((by > 0 ? SIZES.find((x) => x > look.size + 0.01) : SIZES.findLast((x) => x < look.size - 0.01)) ?? look.size);
  const smaller = button('−', () => step(-1), { 'aria-label': 'Smaller' }), bigger = button('+', () => step(1), { 'aria-label': 'Bigger' });
  function go(size) { look.size = size; if (!fit) remember('notation-size', size); say(); sized(); }
  function say() {
    at.textContent = `${Math.round(look.size * 100)}%`;
    at.setAttribute('aria-label', `Size: ${at.textContent}`);
    smaller.disabled = look.size <= SIZES[0];
    bigger.disabled = look.size >= SIZES.at(-1);
  }
  const look = {
    size: SIZES.find((x) => String(x) === recall('notation-size')) || 1,
    el: h('div', { class: 'ns-look' }, names.map(([, b]) => b), colors, stick, plain, beats, steps.map(([, b]) => b), whose, tabs.all, hands.all, lines, h('span', {}, smaller, at, bigger)),
    fill() {
      // What's only about the music isn't there with the words.
      const sung = !!as?.song, chart = !!as?.chart, noted = !sung && !chart, chorded = chordsIn(tune).length > 0;
      // Where there's nothing with a letter there are only the words for what hands and feet do.
      const bare = keyless(tune), kit = bare && staves(tune).some((s) => s.kit), idle = { abc: bare && !kit, solfa: bare };
      for (const [k, b] of names) { b.setAttribute('aria-pressed', tune.names === k); b.hidden = !noted || (!!idle[k] && tune.names !== k); if (k === 'abc') b.textContent = kit ? 'Names' : NAMES.abc; }
      colors.setAttribute('aria-pressed', !!tune.colors);
      lines.hidden = !noted;
      colors.hidden = !noted || (bare && !tune.colors);
      stick.setAttribute('aria-pressed', its().sticks);
      stick.hidden = !noted || !canStick(its());
      beats.hidden = !chart;
      beats.setAttribute('aria-pressed', !!as?.beats);
      plain.hidden = !sung || !chorded;
      plain.setAttribute('aria-pressed', !as?.plain);
      for (const [k, b] of steps) { b.setAttribute('aria-pressed', tune.numerals === k); b.hidden = !chorded || (sung && !!as.plain); }
      if (whose) whose.hidden = !noted;
      tabs.fill();
      for (const s of noted ? [] : tabs.all) s.hidden = true;
      // A chart can be for a clarinet, say.
      tabs.isS.hidden = sung || its().struck || (chart && !moved());
      hands.fill();
      hands.isS.hidden = (!sung && moved()) || (!tune.shapes && !chorded);
      if (whose) whose.value = as.v;
      lines.value = perLine(tune);
      say();
    },
  };
  look.fill();
  return look;
}
