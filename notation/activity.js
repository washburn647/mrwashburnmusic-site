/* The box that makes an activity of a tune (task.js): whether they write music of their own, or the tune by
   ear; what to do; the notes and rhythms there are to do it with; what's written already that stays; and how
   many measures. Its link, or its code to scan, opens a copy to write in. How it's set up stays with the
   tune, for the next time. */
import { MOST_ASK, MOST_BARS, SETS, hears, needs, notesIn, rhythmsOn, samePitches, setOn, sized, taskFor } from './task.js';
import { button, codeBox, copier, linkSender, linkTo, open } from './share.js';
import { pads } from './blocks.js';
import { somePiano, someRhythms } from './some.js';
import { hear } from './play.js';
import { staves, staffOf } from './staves.js';
import { barName, isRest, keyAt, lastUsed, line, midi, modeAt, onDrums, spell } from './tune.js';
import { h } from './parts.js';

/* What they do, by the task's hear. */
const DOES = { '': 'They write their own music', all: 'They write down what they hear', notes: 'They write down the notes they hear', rhythm: 'They write down the rhythm they hear' };

/** Opens it for a tune, on the staff that line v is on. keep(task): when there's a change to keep. */
export function activity(tune, v, keep) {
  let task = taskFor(tune, v), link = '', turn = 0;
  const all = staves(tune), staff = () => all[staffOf(tune, task.v || 0)], own = () => line(tune, task.v || 0);

  /* A list to choose from: options() are [[value, what it says]], and put(value) is for the one chosen. */
  const pick = (label, put) => {
    const el = h('select', { 'aria-label': label, onchange: () => set(() => put(el.value)) });
    return { el, show(options, value) { el.replaceChildren(...options.map(([k, says]) => h('option', { value: k, selected: k === value }, says))); } };
  };
  /* What they do, on which staff, from what suits it. */
  const start = (hear, on = task.v || 0) => { const { ask } = task; task = { ...(hear ? { hear, ...(on ? { v: on } : {}) } : taskFor(tune, on, null)), ...(ask ? { ask } : {}) }; };
  const doesS = pick('What they do', (to) => start(to));
  const ask = h('textarea', { rows: 3, placeholder: 'What to do', 'aria-label': 'What to do', maxLength: MOST_ASK, value: task.ask || '', oninput: () => set(() => { task.ask = ask.value.trim(); }) });
  const staffS = pick('Which staff', (to) => { if (task.hear) { start(task.hear, Number(to)); return; } const was = named(); task.v = Number(to); choose(was); });
  const notesS = pick('Notes', (to) => choose(to)), keys = h('div', { class: 'ns-few' }), piano = somePiano((at) => set(() => flip((task.notes || []).find((x) => midi(x) === at) || { ...spell(at, keyAt(tune), modeAt(tune)) })));
  const hits = pads(), { el: kit } = hits, rhythms = someRhythms((to) => set(() => { task.with = to; }));
  kit.addEventListener('click', (e) => { const at = e.target.closest('button')?.value; if (at) { const [n, a] = at.split('.').map(Number); set(() => flip({ n, a })); } });
  const keepS = pick('What’s written', (to) => { task.keep = to; }), sizeS = pick('Measures', (to) => { task.size = Number(to); });
  const givenB = h('div', { class: 'ns-given', role: 'group', 'aria-label': 'Measures to show them' });

  /* ---- Its notes ---- */

  /* Which of the lists in notesS it has now. */
  const named = () => (!task.notes ? '' : samePitches(task.notes, notesIn(tune, task.v || 0)) ? 'mine' : Object.keys(SETS).find((k) => !onDrums(own()) && samePitches(task.notes, setOn(tune, own().clef, SETS[k]))) || 'these');
  function choose(k) { task.notes = k === 'mine' ? notesIn(tune, task.v || 0) : SETS[k] && !onDrums(own()) ? setOn(tune, own().clef, SETS[k]) : k ? task.notes : undefined; }
  /* One of them, in or out. */
  function flip(x) {
    const some = task.notes || [], has = some.some((y) => y.n === x.n && y.a === x.a);
    task.notes = has ? some.filter((y) => y.n !== x.n || y.a !== x.a) : [...some, x].sort((p, q) => midi(p) - midi(q));
    if (!has) hear([x], staff().sound);
  }

  /* ---- Showing it ---- */

  function show() {
    const { hear } = task, rhythm = staff().rhythm || hear === 'rhythm', has = notesIn(tune, task.v || 0), drums = onDrums(own()), ears = hears(tune, task.v || 0), one = staff().kit ? 'sound' : 'drum';
    // What the tune they hear takes is always there.
    const must = hear ? needs(tune, task) : { with: [], notes: [], given: new Set() };
    doesS.show([['', DOES['']], ...ears.map((k) => [k, DOES[k]])], hear || '');
    doesS.el.hidden = !ears.length;
    staffS.show(all.map((s, k) => [String(s.v), s.name || `Staff ${k + 1}`]), String(task.v || 0));
    staffS.el.hidden = all.length < 2;
    notesS.show([['', drums ? `Any ${one}` : 'Any note'], ...(has.length ? [['mine', drums ? `This tune’s ${one}s` : 'This tune’s notes']] : []), ...(drums ? [] : Object.keys(SETS).map((k) => [k, k])), ['these', drums ? `These ${one}s` : 'These notes']], named());
    notesS.el.hidden = keys.hidden = rhythm;
    // The piano, or the drums, only where the other was: so a key keeps the focus.
    if (drums) hits.fit(staff().kit);
    if (!keys.contains(drums ? kit : piano.el)) keys.replaceChildren(drums ? kit : piano.el);
    const notes = task.notes || [], stay = task.notes ? must.notes : [];
    if (!drums) piano.show(notes, own().clef, stay);
    else for (const b of kit.querySelectorAll('button')) { const is = ({ n, a }) => b.value === `${n}.${a}`; b.setAttribute('aria-pressed', notes.some(is)); b.disabled = stay.some(is); }
    rhythms.show(rhythmsOn(tune, { rhythm }), task.with, tune.time, { stay: must.with, single: !rhythm });
    rhythms.el.hidden = task.keep === 'rhythm' || hear === 'notes';
    givenB.hidden = !hear;
    givenB.replaceChildren(h('span', {}, 'Measures to show them'), ...Array.from({ length: hear ? task.size : 0 }, (_, m) => h('button', { type: 'button', class: !m && tune.pickup > 0 && 'long', value: m, 'aria-pressed': String(!!task.given?.includes(m)), disabled: must.given.has(m), onclick: () => {
      const { given = [] } = task;
      set(() => { task.given = given.includes(m) ? given.filter((x) => x !== m) : [...given, m]; });
      givenB.querySelector(`[value="${m}"]`).focus();
    } }, barName(tune, m))));
    const last = lastUsed(tune), pickup = tune.pickup ? 1 : 0;
    keepS.show([['bars', 'What’s written stays'], ...(rhythm ? [] : [['rhythm', 'Only the rhythm stays']]), ['', 'They can change it all']], task.keep || '');
    keepS.el.hidden = !!hear || !own().measures.some((M) => M.ev.some((e) => !isRest(e)));
    // Only what taskFor lets there be.
    const least = taskFor(tune, v, { ...task, size: 1 }).size;
    sizeS.show([...Array.from({ length: MOST_BARS + 1 - least }, (_, k) => least + k).map((n) => [String(n), `${n - pickup} measure${n - pickup === 1 ? '' : 's'}`]), ['0', 'As many as they like']], String(task.size || 0));
    sizeS.el.hidden = !!hear || task.keep === 'rhythm';
    make();
  }
  /* A change he makes: what goes with it is put right, and it's kept. */
  function set(fn) {
    fn();
    task = taskFor(tune, v, task);
    keep(task);
    show();
  }

  /* ---- Its link ---- */

  const code = codeBox();
  const copyB = copier('Copy link', () => navigator.clipboard.writeText(link), { class: 'primary' }), sendB = linkSender(tune.title || 'An activity', () => link);
  const tryB = h('a', { target: '_blank', rel: 'noopener' }, 'Try it');
  async function make() {
    const me = ++turn, to = await linkTo(sized(tune, task), task);
    if (me !== turn) return;
    tryB.href = link = to;
    await code.show(link);
  }

  const box = open('Activity', code.el, doesS.el, ask, staffS.el, notesS.el, keys, rhythms.el, givenB, h('div', { class: 'ns-pair' }, keepS.el, sizeS.el), h('div', { class: 'ns-pair' }, copyB, sendB, tryB));
  box.classList.add('ns-activity');
  show();
}
