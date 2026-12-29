/* Sight-reading: a tune nobody has seen before (invent.js), of the notes and the rhythms that are picked (levels.js), and another one at the press of a
   button. It's shown as a shared tune is (view.js), to read, hear, play along with, print, and put on the big screen. What's in it is all in the page's
   address: so a link to it, or its code to scan, gives everyone who opens it one of their own. It's kept on this device, too, for the next time. */
import { view } from './view.js';
import { present } from './big.js';
import { usualNotes, LENGTHS } from './invent.js';
import { FIRST, LEAPS, LEVELS, RHYTHM, STAVES, clefOf, figures, flat, heard, kindOf, made, placed, said, things } from './levels.js';
import { SETS, samePitches, sounds } from './task.js';
import { forPlayer, split } from './link.js';
import { codeBox, copier, linkSender, linkTo, open } from './share.js';
import { keyPick, timePick } from './pick.js';
import { somePiano, someRhythms } from './some.js';
import { hear } from './play.js';
import { CLEFS, keyAlter, midi, spell, topOf } from './tune.js';
import { h, choices, recall, remember } from './parts.js';

/* ---- The menu ---- */

/* What's in it, to change: set(how) has it once it is. { el, fill(how) }. */
function menu(set) {
  let how = null;
  const change = (more) => set({ ...how, ...more });
  // One thing at a time: it isn't at a level then, but has all else that the level had.
  const only = (more) => change({ ...things(how), level: 0, ...more });
  const pick = (label, options, put) => h('select', { 'aria-label': label, onchange: (e) => { const { value } = e.target; e.target.blur(); put(value); } }, choices(options));
  /* The notes there are, which of the lists they're one of ('' for any there are), and one of those lists. */
  const notes = () => things(how).notes, listed = (at, k) => placed(at, SETS[k]), named = () => (!notes() ? '' : Object.keys(SETS).find((k) => samePitches(notes(), listed(how, k))) || 'these');
  /* On another staff or in another key they're the same list, or on the same lines and spaces. */
  function moved(more) {
    const at = { ...how, ...more };
    if (how.level || !how.notes || flat(at)) return more;
    const k = named(), by = topOf({ clef: clefOf(at) }) - topOf({ clef: clefOf(how) }), as = at.mode !== how.mode && TWINS.find((x) => x.includes(k))?.[at.mode === 'minor' ? 1 : at.mode === 'major' ? 0 : -1];
    return { ...more, notes: k !== 'these' ? listed(at, as || k) : how.notes.map(({ n, a }) => ({ n: n + by, a: a - keyAlter(how.key, n) + keyAlter(at.key, n + by) })) };
  }
  /* In another time there can be other rhythms: it has those that are there too, or a level's. */
  function timed(time) {
    const at = { ...how, time }, there = figures(at), some = how.level ? '' : there.map(([x]) => x).filter((x) => how.with.split(' ').includes(x)).join(' ');
    return { time, ...(how.level ? {} : { with: kindOf(at) === kindOf(how) && sounds(there, some) ? some : things({ ...at, level: FIRST.level }).with }) };
  }
  let level = FIRST.level;               // the last one it was at
  const levelS = pick('Level', [...LEVELS.map((_, k) => [k + 1, `Level ${k + 1}`]), [0, 'My own']], (to) => (Number(to) ? change({ level: Number(to) }) : only({})));
  const [easier, harder] = [['−', 'Easier', -1], ['+', 'Harder', 1]].map(([label, says, by]) => h('button', { type: 'button', 'aria-label': says, onclick: () => change({ level: level + by }) }, label));
  const staffS = pick('Staff', [...STAVES.map((k) => [k, k === RHYTHM ? 'Just the rhythm' : `${CLEFS[k].name}${CLEFS[k].name.includes(',') ? '' : ' clef'}`])], (staff) => change(moved({ staff })));
  const keyS = keyPick('Key', (key, mode) => change(moved({ key, mode }))), timeS = timePick('Time signature', (time) => change(timed(time.join('/'))));
  const sizeS = pick('Measures', LENGTHS.map((n) => [n, `${n} measures`]), (size) => change({ size: Number(size) }));
  const notesS = pick('Notes', [['', 'Any note on the staff'], ...Object.keys(SETS).map((k) => [k, k]), ['these', 'These notes']], (k) => only({ notes: k === 'these' ? notes() || usual() : k ? listed(how, k) : null }));
  const leapS = pick('How far it moves', Object.entries(LEAPS), (leap) => only({ leap: Number(leap) }));
  const usual = () => usualNotes({ clef: clefOf(how), key: how.key });
  const piano = somePiano((at) => {
    const some = notes() || usual(), has = some.some((x) => midi(x) === at), x = spell(at, how.key, how.mode);
    // One's always left.
    if (has && some.length < 2) return;
    if (!has) hear([x]);
    only({ notes: has ? some.filter((y) => midi(y) !== at) : [...some, x].sort((p, q) => midi(p) - midi(q)) });
  }), rhythms = someRhythms((to) => only({ with: to })), few = h('div', { class: 'ns-few' }, piano.el);
  return {
    el: h('div', { class: 'ns-what' }, h('span', {}, easier, levelS, harder), staffS, keyS.el, timeS.el, sizeS, notesS, leapS, few, rhythms.el),
    fill(now) {
      how = now;
      const has = things(how), rhythm = flat(how), time = how.time.split('/').map(Number);
      level = how.level || level;
      levelS.value = how.level;
      easier.disabled = level === 1;
      harder.disabled = level === LEVELS.length;
      staffS.value = how.staff;
      keyS.show(how.key, how.mode);
      timeS.show(time);
      sizeS.value = how.size;
      leapS.value = has.leap;
      for (const x of [keyS.el, notesS, leapS, few]) x.hidden = rhythm;
      if (!rhythm) { notesS.value = named(); piano.show(has.notes || usual(), clefOf(how)); }
      rhythms.show(figures(how), has.with, time);
    },
  };
}
/* The same notes, more or less, for a major key and a minor one. */
const TWINS = [['Do re mi so la', 'La do re mi so'], ['Do to so', 'La to mi'], ['Do to do', 'La to la']];

/* ---- The page ---- */

/* What a tune has of how it's seen and heard, which the next one has too. */
const LOOKS = ['names', 'colors', 'sticks', 'per', 'swing', 'sound', 'hit', 'level'], some = (from) => Object.fromEntries(LOOKS.filter((k) => from[k] !== undefined).map((k) => [k, from[k]]));
const chance = () => Math.floor(Math.random() * 2 ** 31), MOST = 100;       // MOST: how many it can go back over

/** Shows one on host. text: the address, after its #; lead: what the page puts first; edit(tune): when they want a copy to change; called(tune): it's
    this one now. Returns { destroy }. */
export function sight(host, { text, lead, edit, called = () => {} }) {
  const [, as] = split(text), asked = text.split('&').slice(1).filter((x) => !/^(for|part|on|song)=/.test(x)).join('&');
  const all = [];                        // each there's been: { how, seed, tune }
  let at = 0, address = '';
  const now = () => all[at], like = (mine, tune = now().tune) => ({ ...structuredClone(tune), ...some(mine) });

  /* One that isn't the same as any of the last few, as one with only a few notes could be. */
  function add(how, seed = chance()) {
    let tune;
    for (let turn = 0; turn < 6; turn++, seed = chance()) {
      tune = made(how, seed);
      const is = JSON.stringify(tune.measures);
      if (!all.slice(-3).some((x) => JSON.stringify(x.tune.measures) === is)) break;
    }
    all.push({ how, seed, tune });
    if (all.length > MOST) all.shift();
    at = all.length - 1;
  }
  const saying = (mine) => said({ ...now().how, names: mine.names, colors: mine.colors, sticks: mine.sticks });
  /* When the page is loaded again it's still this one; a link, or a bookmark, makes another. */
  function chose(as, mine) {
    address = `read&${saying(mine)}${forPlayer(as)}`;
    history.replaceState({ sight: now().seed }, '', `#${address}`);
    called(mine);
  }
  /* The box to share it from: everyone who opens the link has one of their own, or they all have this one. */
  function share(mine, as) {
    const code = codeBox(), own = `${location.origin}/notation/#${address}`, same = linkTo(mine).then((to) => to + forPlayer(as));
    let link = own;
    const show = async (to) => { link = to; await code.show(to); };
    const which = h('select', { 'aria-label': 'Who gets which', onchange: async () => { const to = which.value ? await same : own; if (which.value ? to !== own : to === own) show(to); } }, choices([['', 'A different one each'], ['same', 'This one for everyone']]));
    open('Share', code.el, which, copier('Copy link', () => navigator.clipboard.writeText(link), { class: 'primary' }), linkSender(mine.title, () => link));
    show(own);
  }

  const first = heard(asked || recall('notation-sight') || '');
  add(first, history.state?.sight);
  const tune = { ...like({}), ...(first.names ? { names: first.names } : {}), ...(first.colors ? { colors: true } : {}), ...(first.sticks ? { sticks: true } : {}) };
  chose(as, tune);
  /* What its page, and the big screen, know of the others there are (view.js). A tune they show, mine, is the one that's on, as they see it and hear it. */
  const page = view(host, tune, { lead, from: as, present, chose, edit: () => edit(structuredClone(now().tune)), another: {
    get on() { return now(); },
    now: (mine) => like(mine),
    next(mine) { if (at < all.length - 1) at++; else add(now().how); return like(mine); },
    back(mine) { if (!at) return null; at--; return like(mine); },
    like: (mine) => like(mine, made(now().how, chance())),
    menu(mine, put) {
      const { el, fill } = menu((how) => { add(how); remember('notation-sight', saying(mine)); put(like(mine)); }), again = () => fill(now().how);
      again();
      return { el, fill: again };
    },
    share,
  } });
  return page;
}
