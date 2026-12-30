/* What a tune sounds like, to choose: who plays each staff and the chords, how loud each is, whether
   its eighths swing, and whether it's a round; and how it's played back: how fast, on a loop, with clicks. The editor
   keeps the first with the tune. In a shared one (view.js) it's all only for as long as they listen. */
import { h } from './parts.js';
import { timeAt } from './tune.js';
import { staves, setSound } from './staves.js';
import { SOUNDS, HITS, STRUM, LEVEL, soundName } from './sounds.js';
import { PLAYERS, playerOf, STYLES, styleOf } from './backing.js';
import { VOICES, TIMES, apartIn, best } from './round.js';

const option = (value, name, on) => h('option', { value, selected: value === on }, name);
const EVERY = [...new Set(Object.values(SOUNDS).map((s) => s.group))];
/** What a staff can sound like, to choose from, with what it does (on). */
export const sounds = (on, kit) => (SOUNDS[on] ? EVERY.map((group) => h('optgroup', { label: group }, Object.keys(SOUNDS).filter((k) => SOUNDS[k].group === group).map((k) => option(k, SOUNDS[k].name, on))))
  : HITS[on] || on === STRUM ? [...Object.keys(HITS), STRUM].map((k) => option(k, soundName(k), on)) : [option(on, kit ? 'Body percussion' : 'Drum set', on)]);

/** The tune's sounds. change(fn, more, seen) makes a change to it; more: the same slider still moving; seen: it
    shows over the music too. Returns { el, fill }: fill when the tune has changed some other way. */
export function mixer(tune, change) {
  const el = h('div', { class: 'ns-mix' });
  /* A staff, or the chords: pick(value) and loud(level) change it, looks(value): and how it's written. */
  function row(name, label, options, level, pick, loud, looks = () => false) {
    let moving = false;
    return [label && h('span', {}, label),
      h('select', { 'aria-label': `${name}: sound`, onchange: (e) => { const to = e.target.value; change(() => pick(to), false, looks(to)); e.target.blur(); } }, options),
      h('input', { type: 'range', min: 0, max: 100, step: 5, value: level, 'aria-label': `${name}: volume`,
        oninput: (e) => { change(() => loud(Number(e.target.value)), moving); moving = true; }, onchange: (e) => { moving = false; e.target.blur(); } })];
  }
  const pick = (label, options, on, set, more = {}) => h('select', { 'aria-label': label, onchange: (e) => { const to = Number(e.target.value); change(() => set(to), false, true); fill(); }, ...more }, options.map(([k, name]) => option(k, name, on)));
  /* Whether it's sung as a round; how far apart the voices come in, which starts as what sounds best; and how many times each goes through. */
  function rounds() {
    const { round } = tune, apart = apartIn(tune);
    if (!apart.length) return [];
    const by = round && !apart.includes(round.by) ? [...apart, round.by].sort((a, b) => a - b) : apart;
    return [pick('Round', [[0, 'Not a round'], ...VOICES.map((n) => [n, `Round: ${n} voices`])], round?.n || 0, (n) => { if (n) tune.round = { by: best(tune), times: 2, ...round, n }; else delete tune.round; }, { class: 'ns-wide' }),
      round && h('div', { class: 'ns-wide ns-round' },
        pick('Measures apart', by.map((n) => [n, n === 1 ? '1 measure apart' : `${n} measures apart`]), round.by, (n) => { round.by = n; }),
        pick('Times through', TIMES.map((n) => [n, n === 1 ? 'Once each' : n === 2 ? 'Twice each' : `${n} times each`]), round.times, (n) => { round.times = n; }))].filter(Boolean);
  }
  function fill() {
    const list = staves(tune).filter((s) => !s.brace), chords = tune.measures.some((M) => M.chords.length), many = list.length + chords > 1;
    el.classList.toggle('many', many);
    el.replaceChildren(...list.flatMap(({ v, name, kit, sound, level }, k) => {
      const what = name || (list.length > 1 ? `Staff ${k + 1}` : 'Tune');
      return row(what, many && what, sounds(sound, kit), level, (to) => setSound(tune, v, { sound: to }), (to) => setSound(tune, v, { level: to }), (to) => (to === STRUM) !== (sound === STRUM));
    }).filter(Boolean),
    ...(chords ? row('Chords', 'Chords', [...Object.entries(PLAYERS).map(([k, p]) => option(k, p.name, playerOf(tune))), option('none', 'Nobody', playerOf(tune))], tune.chordsLevel ?? LEVEL,
      (to) => { if (to === 'guitar') delete tune.chordsBy; else tune.chordsBy = to; }, (to) => { if (to === LEVEL) delete tune.chordsLevel; else tune.chordsLevel = to; }) : []),
    ...(chords && playerOf(tune) !== 'none' ? [h('div', { class: 'ns-wide ns-round' },
      pick('Chord style', Object.values(STYLES).map((name, k) => [k, name]), Object.keys(STYLES).indexOf(styleOf(tune)), (k) => { if (k) tune.chordsStyle = Object.keys(STYLES)[k]; else delete tune.chordsStyle; }),
      pick('Chord speed', [[0, 'Regular time'], [1, 'Double time']], tune.chordsTwice ? 1 : 0, (on) => { if (on) tune.chordsTwice = true; else delete tune.chordsTwice; }))] : []),
    ...(tune.measures.every((M, m) => timeAt(tune, m)[1] > 4) ? [] : [h('select', { class: 'ns-wide', 'aria-label': 'Swing', onchange: (e) => { const to = Number(e.target.value); change(() => { if (to) tune.swing = to; else delete tune.swing; }); e.target.blur(); } },
      ['Even eighths', 'A little swing', 'Swing'].map((name, k) => option(String(k), name, String(tune.swing || 0))))]), ...rounds());
  }
  fill();
  return { el, fill };
}

const SPEEDS = [0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.25, 1.5];
/** How it's played back, to begin with as first has it. set(what) when they've changed it, for what's
    playing now. Returns { how (play.js's speed, again, lap, click and count), rate, loop, quicker,
    clicks }: its buttons. */
export function controls(set, first = {}) {
  const how = { speed: 1, again: false, quicker: false, click: false, count: false, ...first, lap };
  const button = (label, act, more = {}) => h('button', { type: 'button', onclick: act, ...more }, label);
  const flip = (label, key, then = () => {}) => { const b = button(label, () => { how[key] = !how[key]; b.setAttribute('aria-pressed', how[key]); set({ [key]: how[key] }); then(); }, { 'aria-pressed': String(how[key]) }); return b; };
  const at = button('', () => go(1), { class: 'ns-rate' });
  const slower = button('−', () => go(SPEEDS.findLast((x) => x < how.speed)), { 'aria-label': 'Slower' }), faster = button('+', () => go(SPEEDS.find((x) => x > how.speed)), { 'aria-label': 'Faster' });
  // Faster each time is for going round and round, up to the speed it goes at.
  const loop = flip('Loop', 'again'), quicker = flip('Faster each time', 'quicker', () => { if (how.quicker && !how.again) loop.click(); });
  function lap() {
    if (how.quicker && how.speed < 1) { how.speed = Math.min(1, Math.round(how.speed * 100 + 5) / 100); say(); }
    return how.speed;
  }
  function say() {
    at.textContent = `${Math.round(how.speed * 100)}%`;
    at.setAttribute('aria-label', `Speed: ${at.textContent}`);
    slower.disabled = how.speed === SPEEDS[0];
    faster.disabled = how.speed === SPEEDS.at(-1);
  }
  function go(speed) { how.speed = speed; say(); set({ speed }); }
  say();
  return { how, rate: h('span', {}, slower, at, faster), loop, quicker, clicks: [flip('Click', 'click'), flip('Count in', 'count')] };
}
