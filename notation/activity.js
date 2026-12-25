/* The box that makes an activity of a tune (task.js): what to do; the notes and rhythms there are to do it
   with; what's written already that stays; and how many measures. Its link, or its code to scan, opens a
   copy to write in. How it's set up stays with the tune, for the next time. */
import { MOST_ASK, MOST_BARS, SETS, notesIn, rhythmsOn, samePitches, setOn, sized, sounds, taskFor } from './task.js';
import { button, codeBox, copier, linkSender, linkTo, open } from './share.js';
import { pads, pictured } from './blocks.js';
import { hear } from './play.js';
import { staves, staffOf } from './staves.js';
import { isRest, keyAt, lastUsed, line, midi, modeAt, onDrums, spell, topOf } from './tune.js';
import { h } from './parts.js';

/** Opens it for a tune, on the staff that line v is on. keep(task): when there's a change to keep. */
export function activity(tune, v, keep) {
  let task = taskFor(tune, v), link = '', turn = 0;
  const all = staves(tune), staff = () => all[staffOf(tune, task.v || 0)], own = () => line(tune, task.v || 0);

  /* A list to choose from: options() are [[value, what it says]], and put(value) is for the one chosen. */
  const pick = (label, put) => {
    const el = h('select', { 'aria-label': label, onchange: () => set(() => put(el.value)) });
    return { el, show(options, value) { el.replaceChildren(...options.map(([k, says]) => h('option', { value: k, selected: k === value }, says))); } };
  };
  const ask = h('textarea', { rows: 3, placeholder: 'What to do', 'aria-label': 'What to do', maxLength: MOST_ASK, value: task.ask || '', oninput: () => set(() => { task.ask = ask.value.trim(); }) });
  const staffS = pick('Which staff', (to) => { const was = named(); task.v = Number(to); choose(was); });
  const notesS = pick('Notes', (to) => choose(to)), keys = h('div', { class: 'ns-few' });
  const rhythms = h('div', { class: 'ns-some', role: 'group', 'aria-label': 'Rhythms' });
  const keepS = pick('What’s written', (to) => { task.keep = to; }), sizeS = pick('Measures', (to) => { task.size = Number(to); });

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
  /* A small piano, or the drums there are, to press the notes on. */
  function board() {
    if (onDrums(own())) {
      const { el } = pads();
      el.addEventListener('click', (e) => { const at = e.target.closest('button')?.value; if (at) { const [n, a] = at.split('.').map(Number); set(() => flip({ n, a })); } });
      return el;
    }
    const top = topOf(own()), low = Math.min(top - 13, ...(task.notes || []).map((x) => x.n)), high = Math.max(top + 4, ...(task.notes || []).map((x) => x.n));
    const key = (at, name, kind) => h('button', { type: 'button', class: kind, value: at, 'aria-label': name, onclick: () => set(() => flip((task.notes || []).find((x) => midi(x) === at) || { ...spell(at, keyAt(tune), modeAt(tune)) })) }, kind === 'w' && h('i', {}, name[0]));
    return h('div', { class: 'ns-piano', role: 'group', 'aria-label': 'Which notes' }, Array.from({ length: high - low + 1 }, (_, k) => low + k).map((n) => {
      const name = 'CDEFGAB'[n % 7] + Math.floor(n / 7);
      return h('span', {}, key(midi({ n, a: 0 }), name, 'w'), [0, 1, 3, 4, 5].includes(n % 7) && n < high && key(midi({ n, a: 1 }), `${name} sharp`, 'b'));
    }));
  }

  /* ---- Showing it ---- */

  let shown = '';
  function show() {
    const { rhythm } = staff(), has = notesIn(tune, task.v || 0), drums = onDrums(own());
    staffS.show(all.map((s, k) => [String(s.v), s.name || `Staff ${k + 1}`]), String(task.v || 0));
    staffS.el.hidden = all.length < 2;
    notesS.show([['', drums ? 'Any drum' : 'Any note'], ...(has.length ? [['mine', drums ? 'This tune’s drums' : 'This tune’s notes']] : []), ...(drums ? [] : Object.keys(SETS).map((k) => [k, k])), ['these', drums ? 'These drums' : 'These notes']], named());
    notesS.el.hidden = keys.hidden = rhythm;
    // The board's made again only for another staff, so a key keeps the focus, and its place if it slides along.
    const now = JSON.stringify([task.v, task.notes?.[0]?.n < topOf(own()) - 13, task.notes?.at(-1)?.n > topOf(own()) + 4]);
    if (!rhythm && now !== shown) keys.replaceChildren(board());
    shown = now;
    for (const b of keys.querySelectorAll('button')) b.setAttribute('aria-pressed', String((task.notes || []).some((x) => (drums ? `${x.n}.${x.a}` : String(midi(x))) === b.value)));
    const there = rhythmsOn(tune, staff()), some = task.with.split(' ');
    rhythms.replaceChildren(...there.map(([text, ev]) => {
      const { picture, says } = pictured(ev, tune.time);
      return h('button', { type: 'button', value: text, 'aria-label': !rhythm && ev.every(isRest) ? 'rests' : says, 'aria-pressed': String(some.includes(text)), onclick: () => {
        const next = there.map(([x]) => x).filter((x) => (x === text) !== some.includes(x)).join(' ');
        // One with a note in it is always left.
        if (sounds(there, next)) set(() => { task.with = next; });
        rhythms.querySelector(`[value="${text}"]`).focus();
      } }, picture);
    }));
    rhythms.hidden = task.keep === 'rhythm';
    const last = lastUsed(tune), pickup = tune.pickup ? 1 : 0;
    keepS.show([['bars', 'What’s written stays'], ...(rhythm ? [] : [['rhythm', 'Only the rhythm stays']]), ['', 'They can change it all']], task.keep || '');
    keepS.el.hidden = !own().measures.some((M) => M.ev.some((e) => !isRest(e)));
    // Only what taskFor lets there be.
    const least = taskFor(tune, v, { ...task, size: 1 }).size;
    sizeS.show([...Array.from({ length: MOST_BARS + 1 - least }, (_, k) => least + k).map((n) => [String(n), `${n - pickup} measure${n - pickup === 1 ? '' : 's'}`]), ['0', 'As many as they like']], String(task.size || 0));
    sizeS.el.hidden = task.keep === 'rhythm';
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

  const box = open('Activity', code.el, ask, staffS.el, notesS.el, keys, rhythms, h('div', { class: 'ns-pair' }, keepS.el, sizeS.el), h('div', { class: 'ns-pair' }, copyB, sendB, tryB));
  box.classList.add('ns-activity');
  show();
}
