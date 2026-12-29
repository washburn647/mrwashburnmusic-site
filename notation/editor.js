/* Notation Station's editor: a tune on the page, written with the computer keyboard, the mouse,
   or on an iPad with taps and the piano along the bottom (a neck, whole rhythms or drums, on a staff
   that has those). The studio's page (studio/notation/) mounts it, and so does the public one
   (page.js); it knows nothing of either.

   Two places matter, and both show. The band is on the note that what he presses changes: the one
   just written, or the one he picked. The line is where the next note goes. When he has selected
   a stretch of the tune, that shows instead, and what he presses is for all of it. All of these
   are in one line of music, the one he's on: a staff, or the second voice of one. */
import * as T from './tune.js';
import * as K from './marks.js';
import * as F from './form.js';
import { beam } from './beams.js';
import { PACES } from './easing.js';
import * as S from './staves.js';
import * as Tab from './tab.js';
import { sheet } from './draw.js';
import * as sound from './play.js';
import * as midi from './midi.js';
import { paper as toPaper } from './paper.js';
import { turnLine } from './song.js';
import { present } from './big.js';
import { share, sharePicture, saveFile } from './share.js';
import { activity } from './activity.js';
import { rules, answered, checked, NO as WHY } from './task.js';
import { boxesFor, foundOn, listOf, tally } from './found.js';
import { boxes } from './box.js';
import { mixer, controls } from './mix.js';
import { looks } from './look.js';
import { chordRow } from './shapes.js';
import { fromABC, toABC, tunesIn } from './abc.js';
import { arranger } from './arrange.js';
import { neck as makeNeck } from './neck.js';
import { keyPick, timePick } from './pick.js';
import { pianoKeys } from './piano.js';
import { blocks as makeBlocks, pads as makePads, bars as makeBars, eventsOf } from './blocks.js';
import { playIn } from './playin.js';
import { toolbox } from './tools.js';
import { inKit, kitFrom, drumsOn, STRUM } from './sounds.js';
import { playedBy } from './perform.js';
import { letterName } from '../lesson/names.js';
import { h, svg, remember, recall, keepInSight, letGoOf, menus, voices, noteIcon, TIE, SLUR, SLIDE, TRIPLET, TUPLET, BEAM, REST, SAME, FIND, repeat, MARK, word, HAIR, GRACE, FINGERS, SIGN, DOUBLE } from './parts.js';

/* Is a key for something other than the music? A box that's closed can still be given them, in some browsers, till the next time they draw. */
const typing = (el) => !!el?.closest?.('input, select, textarea, dialog')?.getClientRects().length;
const MAC = /Mac|iPhone|iPad/.test(navigator.platform);
const CTRL = MAC ? '⌘' : 'Ctrl+', ALT = MAC ? '⌥' : 'Alt+';

/* What the keys do (tools.js); the ones that no button does have a 1. */
const HELP = [{ list: [
  ['?', 'Find a tool'], ['A to G', 'Write a note', 1], ['Shift+A to G', 'Add a note to it', 1], ['Space', 'Rest'],
  ['4 5 6 7', 'Eighth, quarter, half, whole'], ['3 2', '16th, 32nd'], ['[ ]', 'Shorter, longer', 1], ['.', 'Dot'], ['T', 'Triplet'], [';', 'Another tuplet'], [',', 'Tie'],
  ['# - =', 'Sharp, flat, natural'], ['J', 'Respell'], ['Shift+J', 'Join or part a beam'], ['/ then A to G', 'Grace note'],
] }, { of: 'On a tab', list: [
  ['Click a tab', 'Type frets', 1], ['↑ ↓', 'Another string', 1], ['Space', 'The next note', 1], ['/', 'Slide', 1], ['Shift+H P', 'Hammer on, pull off', 1], [`${CTRL}↑ ↓`, 'The same note on another string', 1], ['W H Q E S T', 'Whole, half, quarter, eighth, 16th, 32nd'],
] }, { list: [
  ['Q E H W S', 'On a rhythm: a quarter, eighth, half, whole, 16th', 1], ['Shift+Q', 'Its rest'], ['D U X', 'On strums: down, up, muted', 1],
  ['F C G B', 'On a drum set: bass drum, snare, hi-hat, crash', 1], ['E D A', 'High, middle and low toms', 1], ['#', 'Open hi-hat, rim or ride bell', 1],
] }, { list: [
  ['S', 'Slur'], ['\\ |', 'Slide, slide in'], ['K', 'Chord'], ['Shift+K', 'Suggest chords'], [`${CTRL}L`, 'Lyrics'], [`${ALT}← →`, 'Move a word to the next note', 1], ['V N', 'Up bow, down bow'], ['< >', 'Louder, softer'], ['H', 'Fermata'],
  ['Shift+S', 'Staccato'], ['Shift+N', 'Tenuto'], ['Shift+V', 'Accent'], ['Shift+T', 'Trill'], ['Shift+R', 'Tremolo, roll'], ["'", 'Breath'], ['X', 'Clap or spoken'], ['Shift+X', 'Strum'], ['(', 'Parentheses'], ['I', 'Fingers'], ['{ }', 'Repeat marks'], ['M', 'Section'], ['W', 'Text over the staff'], ['Enter', 'New line'],
] }, { list: [
  ['↑ ↓', 'Up or down a step'], [`${CTRL}↑ ↓`, 'Up or down an octave', 1], ['← →', 'Move'], [`${CTRL}← →`, 'Move by a measure', 1],
  ['Shift+← →', 'Select', 1], [`Shift+${CTRL}← →`, 'Select by the measure', 1], [`${CTRL}C X V`, 'Copy, cut, paste'], ['R', 'Repeat the last measure'],
  ['U L', 'Upper or lower voice'], [`${ALT}↑ ↓`, 'The staff above or below', 1], ['Backspace', 'Take out'], ['P', 'Play or stop'], ['Shift+P', 'Play or tap music in'], [`${CTRL}Z`, 'Undo'],
] }];

/* What a key taps in, in an activity on a rhythm: the first of these it has. */
const TAPS = { q: ['q', 'q.'], Q: ['Q', 'Q.'], e: ['ee', 'eee'], h: ['h', 'h.'], w: ['w'], s: ['ssss', 'ssssss'] };

/** The editor on host. changed(tune) after every change; simple: it begins with only the tools a
    first tune needs, bigger, and More has the rest; lead: what the page puts before the title; task: the
    tune is someone's copy of an activity, with only what that has to write with (task.js).
    Returns { tune, ready, replace, destroy }; replace(other) puts another tune's music in place of
    this one's, as a change that can be undone. */
export function editor(host, tune, { changed = () => {}, simple = false, lead = [], task = null } = {}) {
  const job = task && rules(task, tune), ear = !!task?.answer;       // ear: they're writing down what they hear
  let v = job ? job.v : 0;      // the line of music he's on, of the tune's lines
  let c = { m: 0, i: 0 };       // where the next note goes, or the note he picked
  let typed = null;             // the note just written
  let sel = null;               // what he selected: { a, b }, b the end that moves (c is there too)
  let hand = false;             // selected with the mouse or a finger: its buttons and grips are out
  let len = job?.lengths.find((x) => x.d === 48) || job?.lengths[0] || { d: simple ? 48 : 24, dots: 0 };     // the next note's length
  let chose = false;            // he picked a length since coming here, so it's used even over a note
  let acc = null;               // a sharp, flat or natural waiting for the next note
  let gracing = null;           // the note waiting for a grace note before it: the next pitch is that
  let past = [], future = [];
  let playing = null, page = null, gone = false;
  let press = null;             // a finger, pencil or mouse that's down on the music
  let few = !!job || (simple && recall('notation-more') !== 'true');     // only the first tools are out
  let fretted = null;           // where his staff's tab has every note (tab.js), once it's been asked for

  /* His line as a tune by itself, which is what changes its notes; and an event of it. */
  const own = () => T.line(tune, v);
  const ev = ({ m, i }) => tune.measures[m] && T.evOf(tune.measures[m], v)[i];
  const target = () => (sel ? null : typed && ev(typed) && !T.isRest(ev(typed)) ? typed : ev(c) && !T.isRest(ev(c)) ? c : null);
  const measure = () => (typed || c).m;
  const span = () => T.stretch(own(), sel.a, sel.b);
  /* The measures he means: the first and last he selected, or the one he's in; and the one where
     something that goes at the start of a measure goes, which is where the next note does. */
  const bars = () => (sel ? span().map((q) => q.m) : [measure(), measure()]);
  const startBar = () => (sel ? bars()[0] : c.m);

  const staff = () => S.staves(tune)[S.staffOf(tune, v)];
  const frets = () => (fretted ||= Tab.tabOf(tune, v));
  const strums = () => staff().sound === STRUM;
  /* A note he wrote or picked, as his staff sounds; or as it's clapped or strummed there (q). */
  const hear = (p, q = strums() ? c : null) => sound.run([{ p, len: 0.45, ...(q && playedBy(tune, v, q)) }], staff().sound, 1);

  /* ---- Changing the tune ----
     join: more of the change before, to undo as one; heard: only how it sounds, so it's drawn as it was. */

  const snap = () => JSON.stringify({ tune, v, c, typed, sel });
  function change(fn, { join = false, heard = false } = {}) {
    const before = snap(), music = JSON.stringify(tune);
    fretted = null;
    if (fn() === false) { restore(before); return false; }
    const why = job && job.wrong(JSON.parse(before).tune);
    if (why) { restore(before); say(why); return false; }
    if (music !== JSON.stringify(tune)) {
      if (say.stays) say('');
      if (tune.found && JSON.stringify(JSON.parse(before).tune.measures) !== JSON.stringify(tune.measures)) delete tune.found;
      if (!join) { past.push(before); if (past.length > 300) past.shift(); }
      future = [];
      changed(tune);
      if (!heard) redraw();
    }
    refresh();
    return true;
  }
  function restore(text) {
    const s = JSON.parse(text), { task: setUp } = tune;
    for (const k of Object.keys(tune)) delete tune[k];
    // How an activity's set up isn't undone with the music.
    Object.assign(tune, s.tune, setUp && { task: setUp });
    v = s.v; c = s.c; typed = s.typed; sel = s.sel;
    fretted = null;
  }
  function step(from, to) {
    if (!from.length) return;
    to.push(snap());
    restore(from.pop());
    hand = false;
    halt();
    fields();
    changed(tune);
    redraw();
    refresh();
  }
  const undo = () => step(past, future), redo = () => step(future, past);
  /* stays: till something else is said, or the music's changed. */
  function say(text, stays = false) { status.textContent = text; say.stays = stays; clearTimeout(say.t); if (!stays) say.t = setTimeout(() => { status.textContent = ''; }, Math.max(3500, 60 * text.length)); }

  /* The top line of his staff in the clef it's in at a place, and its middle one. */
  const topOn = (q) => T.CLEFS[T.clefAt(tune, v, q.m, T.starts(own().measures[q.m])[q.i])].top, middle = (q) => topOn(q) - 4;
  /* The pitch letters are found from: the last note written, or the one before here. In another clef than that was in, it's the
     middle of the staff. */
  function near() {
    if (typed && ev(typed)?.p.length) return topOn(typed) === topOn(c) ? ev(typed).p.at(-1).n : middle(c);
    if (ev(c).p.length) return ev(c).p.at(-1).n;
    const L = own();
    for (let q = T.prev(L, c), k = 0; q && k < 64 && topOn(q) === topOn(c); q = T.prev(L, q), k++) if (ev(q).p.length) return ev(q).p.at(-1).n;
    return middle(c);
  }
  /* How long what he writes at a place is. A note that's there keeps its rhythm, unless he picked another length or it's
     for a rest; and so does anything in a tuplet. */
  const asLong = (q, rest) => { const e = ev(q); return (e.tup ? job || !chose : !chose && !rest && !T.isRest(e)) ? { d: e.d, dots: e.dots } : len; };
  /* s: the string it's on, if he said; how: the way it's strummed, a mark. */
  function enter(p, s, how) {
    letGo();
    const here = ev(c), as = asLong(c, !p.length);
    if (job && !room(c, here.tup ? here.len : T.written(as))) return;
    if (!change(() => {
      // One that's held on goes on being, where the rhythm's to stay.
      const all = job?.steady && T.chain(own(), c);
      if (all?.length > 1) {
        const next = T.next(own(), all.at(-1));
        [typed] = all;
        c = next ? job.on(next, typed) : typed;
        return T.repitch(own(), typed, () => p);
      }
      if (s) Tab.begin(tune, v);
      const w = T.write(own(), c, { ...as, p, ...(p.length ? T.carried(here, p) : T.onward(here)), ...(s ? { str: [s] } : {}) });
      typed = p.length ? w.at : null;
      c = job ? job.on(w.next, w.at) : w.next;
      // Over a strum, a pitch is a note again.
      for (const x of !p.length ? [] : how ? [how, 'x'] : ['slash']) if ((x === how) !== !!ev(w.at).marks?.includes(x)) K.mark(own(), w.at, w.at, x);
    })) return;
    acc = null;
    if (len.dots && !job) len = { d: len.d, dots: 0 };
    if (p.length) hear(p, typed);
    refresh();
  }
  const same = (p, q) => p.m === q.m && p.i === q.i;
  /* In an activity: nowhere is left after the note just written; and may something so long go in at a place?
     If not, it says why. */
  const ended = () => !!typed && same(typed, c);
  function room(q, long) {
    const why = ended() ? WHY.end : !job.open(q.m) ? WHY.stays : !job.fits(q, long) ? WHY.room : '';
    if (why) say(why);
    return !why;
  }
  const waiting = () => gracing && target() && same(gracing, target());
  /* What there is on his staff, when it's drums; and how a line or space reads at a place, with the sharp or flat that's waiting: on
     drums, if it can be played so. */
  const drums = () => drumsOn(staff().kit);
  const reads = (q, n) => { const usual = T.readsAs(own(), q, n); return acc === null || (T.onDrums(own()) && !inKit({ n, a: acc }, drums())) ? usual : acc; };
  /* A pitch he typed, tapped or played: the next note, or the grace note one's waiting for. */
  function pitch(n, a, s) {
    const q = target();
    if (job?.notes) {
      const x = a === undefined ? job.near(n) : { n, a };
      if (!job.allowed(x)) { only(); return; }
      ({ n, a } = x);
    }
    if (!waiting()) { letGo(); enter([{ n, a: a ?? reads(c, n) }], s); return; }
    const x = { n, a: a ?? reads(q, n) };
    gracing = acc = null;
    change(() => K.grace(own(), q, x));
    hear([x], null);
  }
  const letter = (k) => {
    if (!waiting()) letGo();
    const n = T.nearest(k, near(), own());
    if (n === undefined) { say(LETTERS()); return; }
    if (!job?.notes) { pitch(n); return; }
    const x = T.onDrums(own()) ? { n, a: T.readsAs(own(), c, n) } : job.letter(k, near());
    if (x) pitch(x.n, x.a); else only();
  };
  /* What there's a letter for, for whoever types another. */
  const LETTERS = () => drums().filter((x) => x.letter).map((x) => `${x.letter} ${x.name.toLowerCase()}`).join(', ');
  /* The notes an activity has, for whoever wants another. */
  const only = () => say(T.onDrums(own()) ? 'That one isn’t in this kit' : `Only ${[...new Set(job.notes.map((x) => letterName(x.n % 7, x.a)))].join(' ')} here`);
  /* What's for one note only says so when there are more. */
  const one = () => { if (sel) say('Pick one note for that'); return !sel; };
  function stack(k) {
    if (!one()) return undefined;
    const q = target();
    if (!q || staff().rhythm || job) return letter(k);
    if (whole(q)) return undefined;
    const at = ev(q).p.at(-1).n;
    const n = T.onDrums(own()) ? T.nearest(k, at, own()) : at + ((k - at % 7 + 7) % 7 || 7);
    if (n === undefined) { say(LETTERS()); return undefined; }
    change(() => T.addPitch(own(), q, { n, a: T.readsAs(own(), q, n) }));
    hear(ev(q).p, q);
  }
  /* There's nothing to add to a strum. */
  const whole = (q) => { const is = T.strummed(ev(q)); if (is) say('A strum is the whole chord already'); return is; };
  function pickLength(d, dots = 0) {
    if (job && (job.steady || !job.has({ d, dots }))) return;
    len = { d, dots };
    chose = true;
    if (!typed && target()) lengthen(d, dots);
    refresh();
  }
  function lengthen(d, dots) {
    const q = target();
    let ok = null;
    change(() => {
      ok = T.setLength(own(), q, d, dots);
      if (!ok) return false;
      if (typed) c = ok.next;
    });
    if (!ok) say(dots && d < 12 ? 'That note can’t have a dot' : 'There’s no room for that under the bracket');
    return ok;
  }
  function shift(by) {
    const q = target(), d = q ? ev(q).d : len.d;
    const to = T.VALUES[T.VALUES.indexOf(d) + by];
    if (!to || (q && !lengthen(to, 0))) return;
    len = { d: to, dots: 0 };
    chose = true;
    refresh();
  }
  function dot() {
    const q = target();
    if (q) lengthen(ev(q).d, ev(q).dots ? 0 : 1);
    else if (job ? job.has({ d: len.d, dots: len.dots ? 0 : 1 }) : len.d >= 12) { len = { d: len.d, dots: len.dots ? 0 : 1 }; chose = true; refresh(); }
  }
  /* The first note of the tuplet a place is in, or null. */
  const tupletAt = (q, L = own()) => { const g = T.group(L.measures[q.m], q.i); return g && { m: q.m, i: g[0] }; };
  /* Makes a triplet, or a tuplet of so many (of: [5], or [7, 8], in the time of eight): of what he selected (some: the first and last
     of it), or from a place on, of notes as long as he's writing, or shorter where there's no room for those. One that's there
     already has so many instead; or it's let go, when that's what it has or he doesn't say. L: his line, or a copy of it. False when it can't be. */
  function toTuplet(L, q, some, of) {
    const at = (x) => L.measures[x.m].ev[x.i], there = (some ? T.places(L, ...some) : [q]).map((x) => tupletAt(x, L));
    if (there.every((x) => x)) {
      return there.filter((x, k) => !k || !same(x, there[k - 1])).reverse().every((x) => { const now = T.ratio(at(x)); return of && (of[0] !== now[0] || (of[1] && of[1] !== now[1])) ? T.regroup(L, x, of) : T.triplet(L, x); });
    }
    if (some) return T.gather(L, ...some, of);
    const most = !typed && !T.isRest(at(q)) ? at(q).d : len.d;
    return T.VALUES.some((d) => { const [n = 3, time = T.usual(L, q.m, n, d)] = of || []; return d <= most && T.triplet(L, q, d, [n, time]); });
  }
  /* The same in the tune, and then he's on the first of them; or on the first empty one, unless he's writing along. */
  function tuplet(of, q = c, some = sel && span()) {
    const from = some ? some[0] : tupletAt(q) || q, along = typed && !tupletAt(q), made = some && !T.places(own(), ...some).some((x) => ev(x).tup);
    if (!toTuplet(own(), q, some, of)) return false;
    typed = null;
    if (made) { sel = { a: some[0], b: some[1] }; return true; }
    const g = T.group(own().measures[from.m], from.i);
    sel = null;
    c = (g && !along && T.places(own(), from, { m: from.m, i: g[1] }).find((x) => T.isRest(ev(x)))) || from;
    if (g) len = { d: T.groupsIn(own().measures[from.m])[from.i].unit, dots: 0 };
    return true;
  }
  function triplet() { if (!change(() => tuplet())) say(sel ? 'Those can’t be a triplet' : 'No room for a triplet in this measure'); }
  function tie() {
    const q = target();
    if (!one() || !q) return;
    if (change(() => T.tie(own(), q))) return;
    const f = T.next(own(), q);
    if (f && !T.isRest(ev(f))) {
      // On a rhythm any two can be one, whatever notes they were.
      if (staff().rhythm) change(() => { T.repitch(own(), f, () => ev(q).p.map((x) => ({ ...x }))); T.tie(own(), q); }); else say('A tie joins two notes of the same pitch');
      return;
    }
    // Nothing after it yet: the same note again, held on.
    change(() => {
      const to = f || T.after(own(), q), w = T.write(own(), to, { ...asLong(to), p: ev(q).p });
      T.tie(own(), q);
      typed = w.at; c = w.next;
    });
  }
  /* A rhythm has no high or low, though the notes it's of are kept; and nor has a strum. */
  const flat = () => {
    const its = (sel ? T.places(own(), ...span()) : target() ? [target()] : []).map(ev).filter((e) => !T.isRest(e));
    const why = staff().rhythm ? FLAT : its.length && its.every(T.strummed) ? HIGHLESS : '';
    if (why) say(why);
    return !!why;
  };
  function move(by) {
    if (flat()) return;
    if (job?.notes) {
      // To the next one up or down that the activity has.
      const list = (sel ? T.places(own(), ...span()) : [target()]).filter((q) => q && !T.isRest(ev(q)) && same(T.chain(own(), q)[0], q));
      if (list.length && change(() => list.every((q) => T.repitch(own(), q, (p) => p.map((x) => job.by(x, by) || x))))) hear(ev(list[0]).p, list[0]);
      return;
    }
    if (T.onDrums(own())) by = Math.sign(by);
    if (sel) {
      const notes = T.places(own(), ...span()).filter((q) => !T.isRest(ev(q)));
      if (!notes.length) return;
      if (change(() => T.moveAll(own(), ...span(), by))) hear(ev(notes[0]).p, notes[0]); else say('That’s as far as it goes');
      return;
    }
    const q = target();
    if (!q) return;
    if (change(() => T.move(own(), q, by))) hear(ev(q).p, q);
  }
  function accidental(a) {
    if (!one() || flat()) return;
    const q = target();
    if (!q || waiting()) { acc = acc === a ? null : a; refresh(); return; }
    if (change(() => T.accidental(own(), q, a))) hear(ev(q).p, q);
  }
  /* The same notes by other names: F♯ as G♭. */
  function respell() {
    if (flat()) return;
    if (!sel && !target()) say('Pick a note first'); else if (!change(() => T.respell(own(), ...marking()))) say('There’s no other way to write that');
  }

  /* ---- Marks ---- */

  /* The first and last note a mark goes on: what he selected, or the note he's on. */
  const marking = () => (sel ? span() : target() && [target(), target()]);
  function putOn(fn) { if (marking()) change(() => fn(...marking())); else say('Pick a note first'); }
  function putMark(name) {
    if (K.HEADS.includes(name) && T.onDrums(own())) { say('Each drum has its own kind of note'); return; }
    if (name === 'slash' && strumHere()) return;
    putOn((a, b) => K.mark(own(), a, b, name) || void say(name === 'arpeggiate' ? 'A rolled chord has two notes or more' : 'Pick a note first'));
  }
  /* Where there are only rests, a strum on each beat of the one he's on, or of all he selected; and he goes on after them, so the same again
     is for what comes next. On a staff of strums that's all there is for it to do. Says if that's what it was. */
  function strumHere() {
    const [a, b] = sel ? span() : [c, c];
    if (sel ? !T.places(own(), a, b).every((q) => T.isRest(ev(q))) : target()) { if (strums()) say('Every note here is a strum'); return strums(); }
    if (job) { say('Pick a note first'); return true; }
    const end = T.starts(own().measures[b.m])[b.i] + ev(b).len;
    let first = null;
    if (!change(() => {
      if (!K.strumRests(own(), a, b, strums())) return false;
      first = a; sel = typed = null; chose = false;
      c = T.after(own(), { m: b.m, i: T.indexAt(own().measures[b.m], end - 1) });
    })) { say('A triplet’s rests can’t be strummed all at once'); return true; }
    hear(ev(first).p, first);
    follow();
    return true;
  }
  const putLoud = (how) => putOn((a) => K.dynamic(own(), a, how));
  const putHair = (way) => putOn((a, b) => K.hairpin(own(), a, b, way));
  /* What a slur goes over: what he selected; or the note he just wrote and the one before, so it
     grows as he writes; or the one he picked and the next. */
  function under() {
    if (sel) return span();
    const q = target(), to = q && K.sung(own(), q, typed ? -1 : 1);
    return to && (typed ? [to, q] : [q, to]);
  }
  function slur() { if (!under() || !change(() => K.slur(own(), ...under(), !sel))) say('A slur goes over two notes or more'); }
  /* A slide goes from one of those to the next. */
  function slide() { if (!under() || !change(() => K.slide(own(), ...under()))) say('A slide goes from one note to another'); }
  /* A beam from the note he's on to the one before; or over all he selected. */
  function putBeam() { if (!marking() || !change(() => beam(own(), ...marking()))) say('A beam joins two short notes, side by side'); }
  /* Waits for a grace note's pitch. Asked again, it takes off those there are. */
  function grace() {
    if (!one()) return;
    const q = target();
    if (!q) { say('Pick the note it leads to'); return; }
    const again = waiting();
    if (again && ev(q).grace) change(() => K.grace(own(), q));
    gracing = again ? null : q;
    if (gracing) say('Now the grace note');
    refresh();
  }

  /* What he selected becomes rests. */
  const empty = () => change(() => { c = T.clear(own(), ...span()); sel = typed = null; });
  function backspace() {
    if (sel) { empty(); return; }
    change(() => {
      let q = typed || c;
      if (!typed && T.isRest(ev(c))) q = T.prev(own(), c) || c;
      c = T.isRest(ev(q)) ? q : T.erase(own(), q);
      typed = null;
    });
    chose = false;
    refresh();
  }
  function go(q) {
    if (!q) return;
    c = q; typed = sel = null; chose = false;
    const e = ev(c);
    if (e.p.length) { if (!job) len = { d: e.d, dots: 0 }; else if (job.has(e)) len = { d: e.d, dots: e.dots }; if (!playing) hear(e.p, c); }
    refresh();
    follow();
  }
  const left = () => go(sel ? span()[0] : typed || T.prev(own(), c)), right = () => go(sel ? span()[1] : typed ? c : beyond(c));
  /* The place after this one. When the tune's last measure ends here, that's in a new one, for him to go on in. */
  function beyond(q) {
    const to = T.next(own(), q);
    if (to || job || T.isBlank(tune.measures.at(-1))) return to;
    const made = T.after(own(), q);
    redraw();
    return made;
  }
  /* After the last note there is. */
  function goEnd() {
    const L = own();
    let q = T.measureAt(L, T.lastUsed(tune))[1];
    while (T.isRest(ev(q)) && T.prev(L, q)) q = T.prev(L, q);
    go(T.isRest(ev(q)) ? q : beyond(q) || q);
  }
  /* To the start of this measure, or the one before when he's there already; or of the next one. */
  const jump = (by) => {
    const q = sel ? span()[by > 0 ? 1 : 0] : by > 0 ? c : typed || c;
    go({ m: Math.max(0, Math.min(tune.measures.length - 1, by > 0 ? q.m + 1 : q.i ? q.m : q.m - 1)), i: 0 });
  };

  /* ---- Staves and voices ---- */

  /* To another line of music, at the same time in it. A second voice he leaves with nothing in it goes. */
  function turn(w) {
    if (w === v || job) return;
    const M = own().measures[c.m], [t, from] = [c.i, T.group(M, c.i)?.[0] ?? c.i].map((i) => T.starts(M)[i]);
    typed = sel = gracing = fretted = null; chose = false;
    v = S.letGo(tune, w);
    // A second voice begins under the note he was on, or the triplet that's in.
    if (v !== T.headOf(tune, v) && S.nothing(own().measures[c.m].ev)) T.cut(own(), c.m, from);
    c = { m: c.m, i: T.indexAt(own().measures[c.m], t) };
  }
  function voice(second) {
    const head = T.headOf(tune, v);
    turn(second ? S.secondVoice(tune, head) : head);
    refresh();
    follow();
  }
  /* The staff above or below. */
  function staffBy(by) {
    const to = S.staves(tune)[S.staffOf(tune, v) + by];
    if (!to) return;
    turn(to.v);
    refresh();
    follow();
  }
  /* Another clef for his staff, from the beginning or from a time in a measure (T.setClef); or only its rhythm, or its notes again. */
  function toClef(k, from, to) { if (!change(() => { S.showRhythm(tune, v, false); return T.setClef(tune, k, v, from, to); })) say(NO); playing?.mix(); }
  function toRhythm() { change(() => S.showRhythm(tune, v, !staff().rhythm)); playing?.mix(); }
  /* A new staff under his, to write on from the beginning. */
  function addStaff(what) { change(() => { v = S.addStaff(tune, v, what); goIn(0); }); follow(); }
  const removeStaff = () => change(() => {
    const head = T.headOf(tune, v);
    S.removeStaff(tune, v);
    v = T.headOf(tune, Math.min(head, T.count(tune) - 1));
    goIn(c.m);
  });

  /* ---- Selecting ---- */

  function select(a, b, byHand = false) {
    sel = { a, b }; c = b; typed = acc = null; chose = false; hand = byHand;
    refresh();
    if (!byHand) follow();
  }
  /* Lets go of it, back to where it begins. */
  function letGo() { if (sel) { c = span()[0]; sel = null; } }
  const selectBars = (m, to = m, byHand = true) => select(T.measureAt(own(), m)[to < m ? 1 : 0], T.measureAt(own(), to)[to < m ? 0 : 1], byHand);
  function selectAll() { selectBars(0, T.lastUsed(tune), false); }
  /* Where selecting begins: at the note that's picked, or on either side of the line. */
  const anchor = (by) => (sel ? sel.a : (!typed && target()) || by > 0 ? c : T.prev(own(), c) || c);
  /* Shift and an arrow: by a note, or by the measure. */
  function extend(by, measures) {
    const a = anchor(by), was = sel ? sel.b : !typed && target();
    let b = was || a;
    if (measures) {
      const edge = (m) => T.measureAt(own(), m)[by > 0 ? 1 : 0], here = edge(b.m);
      b = was && b.i === here.i && tune.measures[b.m + by] ? edge(b.m + by) : here;
    } else if (was) {
      const g = T.group(own().measures[b.m], b.i), q = { m: b.m, i: g ? g[by > 0 ? 1 : 0] : b.i };
      b = (by > 0 ? T.next : T.prev)(own(), q) || b;
    }
    select(a, b);
  }

  /* ---- Copying ---- */

  /* The last thing copied, in this tune or another. text: what the clipboard has of it, so it's known when something else has been
     copied since, somewhere else. */
  let clip = null;
  function copied() {
    clip = JSON.parse(recall('notation-clip')) || clip;       // none in a private window: what was copied here
    return clip;
  }
  const held = () => (sel ? span() : target() && T.stretch(own(), target(), target()));
  const copyOf = (a, b) => ({ ...T.copy(own(), a, b), strung: S.about(tune, T.headOf(tune, v)).strung });
  function copy() {
    if (!held()) { say('Select some music first'); return false; }
    const [a, b] = held(), its = clip = copyOf(a, b), text = toABC(T.excerpt(tune, a.m, b.m));
    const keep = () => remember('notation-clip', JSON.stringify(its));
    keep();
    navigator.clipboard?.writeText(text).then(() => { its.text = text; if (clip === its) keep(); }, () => {});
    say('Copied');
    return true;
  }
  function cut() { if (copy()) { if (sel) empty(); else backspace(); say('Cut'); } }
  /* Puts a copy in the tune; the line goes after it. */
  function put(what, where) {
    if (job && ended()) { say(WHY.end); return false; }
    const done = change(() => {
      const w = T.paste(own(), where(), Tab.carry(tune, v, what));
      typed = T.isRest(ev(w.b)) ? null : w.b;
      c = job ? job.on(w.next, w.b) : w.next; sel = null;
    });
    follow();
    return done;
  }
  function paste() {
    if (copied()) put(clip, () => (sel ? span()[0] : c)); else say('Nothing copied yet');
  }
  /* The button, when there's nothing from here: the browser may ask him first. */
  function pasteAny() {
    if (copied() || job || !navigator.clipboard?.readText) paste(); else navigator.clipboard.readText().then(pasteText, paste);
  }
  /* What was copied last, when it was somewhere else: a tune's ABC, or words and chords (box.js). */
  function pasteText(text) {
    const was = copied(), bare = (x) => x.replace(/\s+/g, ' ').trim(), at = sel ? span()[0] : target() || c;
    if (job || !bare(text) || (was && (!was.text || bare(was.text) === bare(text)))) { paste(); return; }
    const [abc] = tunesIn(text);
    if (!abc) { if (!box.pasted(text, v, at, !sel)) paste(); return; }
    let got;
    try { got = fromABC(abc.text); } catch { say('That couldn’t be read'); return; }
    if (tune.measures.every(T.isBlank) && !tune.title) { replace(got.tune); return; }
    put(T.copy(T.line(got.tune, 0), { m: 0, i: 0 }, T.measureAt(got.tune, T.lastUsed(got.tune))[1]), () => (sel ? span()[0] : c));
  }
  /* R: what he selected or picked once more, right after it. While he's writing, the measure he
     just finished, or in the middle of one his last note. Pressed again, the same again. */
  let more = null;
  const here = () => JSON.stringify([v, c, typed, sel]);
  function sameAgain() {
    if (job && ended()) { say(WHY.end); return; }
    let what = more?.here === here() ? more.what : null, where = () => c;
    if (!what) {
      const last = typed || (!sel && !target() && T.prev(own(), c));
      if (last && c.i) {
        const e = ev(last);
        if (T.isRest(e)) { say('Nothing to repeat yet'); return; }
        // One that's tied over a barline counts as the length it was written.
        let long = 0;
        for (let q = last; q; q = ev(q).tie ? T.next(own(), q) : null) long += ev(q).len;
        if (job && !room(c, long)) return;
        change(() => { const w = T.write(own(), c, { ...(!e.tup && T.valueOf(long)) || { d: e.d, dots: e.dots }, p: e.p, ...K.kind(e, strums() || T.strummed(e)) }); typed = w.at; c = job ? job.on(w.next, w.at) : w.next; });
        hear(e.p, typed);
        follow();
        return;
      }
      const from = last ? T.measureAt(own(), last.m) : held();
      what = from && copyOf(...from);
      if (!what || what.ev.every(T.isRest)) { say('Nothing to repeat yet'); return; }
      where = () => T.after(own(), from[1]);
    }
    put(what, where);
    more = { what, here: here() };
  }

  /* ---- Measures ---- */

  /* Each of them; false when one can't. */
  const each = (fn) => { const [a, b] = bars(); for (let m = a; m <= b; m++) if (fn(m) === false) return false; return true; };
  const goIn = (m) => { c = { m: Math.min(m, tune.measures.length - 1), i: 0 }; typed = sel = null; };
  const add = (m) => { change(() => goIn(T.addMeasure(tune, m))); follow(); };
  const deleteMeasures = () => { const [a, b] = bars(); change(() => { for (let m = b; m >= a; m--) T.deleteMeasure(tune, m); goIn(a); }); };
  const splitting = () => { const q = sel ? span()[0] : typed || c; if (change(() => { const r = T.split(own(), q); if (r) goIn(q.m); return r; }) === false) say('Pick the note the second half starts on'); };
  function startHere() {
    let m = null;
    if (change(() => { m = T.startHere(own(), sel ? span()[0] : typed || c); if (!Number.isInteger(m)) return false; goIn(m); })) { fields(); follow(); }
    else say(m === false ? 'That note starts a measure already' : 'Pick the first note under the bracket');
  }
  /* A sign, a jump or a double bar on one of them, or off it. */
  const putSign = (sign) => change(() => F.toggle(tune, startBar(), 'sign', sign));
  const putJump = (jump) => change(() => F.putJump(tune, bars()[1], jump));
  /* Puts them in the ending for the nth time, or if they're all in it, out of it. */
  function ending(n) {
    const its = (m) => T.timesOf(tune.measures[m].end).includes(n);
    if (!bars()[0] && !its(0)) { say('The first measure can’t be an ending'); return; }
    change(() => { const all = each(its); each((m) => { if (its(m) === all) T.setEnding(tune, m, n); }); });
  }

  /* ---- The page ---- */

  const btn = (label, body, act, more = {}) => h('button', { type: 'button', title: more.key ? `${label} (${more.key})` : label, 'aria-label': label, onclick: act, ...(more.id ? { 'data-id': more.id } : {}) }, body);
  const KEY = { 192: '7', 96: '6', 48: '5', 24: '4', 12: '3', 6: '2' };
  const lengths = (job?.lengths || T.VALUES.map((d) => ({ d, dots: 0 }))).map(({ d, dots }) => Object.assign(btn(`${dots ? 'dotted ' : ''}${T.VALUE_NAMES[d]}`.replace(/^./, (x) => x.toUpperCase()), noteIcon(d, dots), () => pickLength(d, dots), { key: !dots && KEY[d], id: `len-${d}${dots ? '-dot' : ''}` }), { d, dots }));
  const dotB = btn('Dot', svg('0 0 22 34', '<circle cx="11" cy="24" r="3.4"/>'), dot, { key: '.', id: 'dot' });
  const tripB = btn('Triplet', svg('0 0 33 34', TRIPLET), triplet, { key: 'T', id: 'triplet' });
  const restB = btn('Rest', svg('0 0 22 34', REST), () => enter([]), { key: 'Space', id: 'rest' });
  const tieB = btn('Tie', svg('0 0 32 24', TIE), tie, { key: ',', id: 'tie' });
  const accB = [[-1, 'Flat', '♭', '-'], [0, 'Natural', '♮', '='], [1, 'Sharp', '♯', '#']].map(([a, name, s, key]) => Object.assign(btn(name, s, () => accidental(a), { key, id: name.toLowerCase() }), { a }));
  const slurB = btn('Slur', svg('0 0 32 24', SLUR), slur, { key: 'S', id: 'slur' });
  const chordB = btn('Chord', 'Chord', (e) => openChord(e), { key: 'K', id: 'chord' });
  const wordsB = btn('Lyrics', 'Lyrics', () => openWords(), { key: `${CTRL}L`, id: 'lyrics' });
  const repeatAt = (m, which) => change(() => T.toggleRepeat(tune, m, which));
  const rsB = btn('Repeat from here', svg('0 0 24 32', repeat()), () => repeatAt(startBar(), 'rs'), { key: '{', id: 'rs' });
  const reB = btn('Repeat back', svg('0 0 24 32', repeat(true)), () => repeatAt(bars()[1], 're'), { key: '}', id: 're' });
  const endB = ['First', 'Second', 'Third', 'Fourth'].map((nth, k) => btn(`${nth} ending`, `${k + 1}.`, () => ending(k + 1), { id: `end-${k + 1}` }));
  const timesS = h('select', { 'aria-label': 'Times through', title: 'Times through', onchange: () => { change(() => T.setTimes(tune, bars()[1], Number(timesS.value))); timesS.blur(); } },
    Array.from({ length: T.MOST_TIMES }, (_, k) => h('option', { value: k + 1 }, F.timesText(k + 1))));
  const splitB = h('button', { type: 'button', 'data-tool': 'Split the measure', onclick: splitting }, 'Split');
  const menu = h('details', { class: 'ns-menu' }, h('summary', {}, 'Measure'), h('div', {},
    h('button', { type: 'button', 'data-tool': 'Select the measure', onclick: () => selectBars(...bars()) }, 'Select'),
    h('button', { type: 'button', 'data-tool': 'Add a measure before', onclick: () => add(bars()[0]) }, 'Add before'),
    h('button', { type: 'button', 'data-tool': 'Add a measure after', onclick: () => add(bars()[1] + 1) }, 'Add after'),
    h('button', { type: 'button', 'data-tool': 'Delete the measure', onclick: deleteMeasures }, 'Delete'),
    h('button', { type: 'button', 'data-tool': 'Start a measure here', onclick: startHere }, 'Start one here'),
    splitB,
    h('button', { type: 'button', onclick: () => sizeBy(-1) }, 'A beat shorter'),
    h('button', { type: 'button', onclick: () => sizeBy(1) }, 'A beat longer')));
  const sizeBy = (k) => {
    if (!change(() => {
      const [m] = bars();
      if (!each((q) => {
        const to = T.cap(tune, q) + k * (T.timeAt(tune, q)[1] === 8 ? 24 : T.Q);
        if (to <= 0 || to > 768 || (q === 0 && tune.pickup)) return false;
        T.resize(tune, q, to);
        return true;
      })) return false;
      goIn(m);
    })) say('This measure can’t be that long');
  };
  const icon = (body) => svg('0 0 32 24', body);
  const MARK_KEY = { staccato: 'Shift+S', tenuto: 'Shift+N', accent: 'Shift+V', 'strong-accent': 'Shift+O', 'down-bow': 'N', 'up-bow': 'V', 'trill-mark': 'Shift+T', fermata: 'H', scoop: '|', 'tremolo-3': 'Shift+R', 'breath-mark': "'", x: 'X', slash: 'Shift+X', parens: '(' };
  // Those that aren't wanted as often are in a menu at the end of the row, most of them by name.
  const LESS = ['breath-mark', 'caesura', 'staccatissimo', 'detached-legato', 'inverted-mordent', 'inverted-turn', 'harmonic', 'arpeggiate', 'parens', 'diamond'];
  const markB = Object.entries(K.MARKS).map(([k, { name }]) => [k, btn(name, LESS.includes(k) ? [icon(MARK[k]), name] : icon(MARK[k]), () => putMark(k), { key: MARK_KEY[k], id: k })]);
  const loudB = K.DYNAMICS.map((k) => [k, btn(k, icon(word(k)), () => putLoud(k), { id: k })]);
  const hairB = [['<', 'Louder'], ['>', 'Softer']].map(([k, name]) => [k, btn(name, icon(HAIR[k]), () => putHair(k), { key: k, id: name.toLowerCase() })]);
  const slideB = btn('Slide', icon(SLIDE), slide, { key: '\\', id: 'slide' });
  const tupB = btn('Tuplet', icon(TUPLET), (e) => openTuplet(e), { key: ';', id: 'tuplet' });
  const beamB = btn('Beam', icon(BEAM), putBeam, { key: 'Shift+J', id: 'beam' });
  const graceB = btn('Grace note', icon(GRACE), grace, { key: '/', id: 'grace' }), fingersB = btn('Fingers', icon(FINGERS), () => openFingers(), { key: 'I', id: 'fingers' });
  const sameB = btn('Repeat the last measure', svg('0 0 32 32', SAME), sameAgain, { key: 'R', id: 'same' });
  const pasteB = btn('Paste', 'Paste', pasteAny, { key: `${CTRL}V`, id: 'paste' });

  const plays = (name, key, act, kind = '') => h('button', { type: 'button', class: kind, title: `${name} (${key})`, onclick: act }, name);
  const playB = plays('Play', 'P', () => toggle(), `${ear ? '' : 'primary '}ns-play`);
  // For writing down what they hear.
  const listenB = plays('Listen', 'L', () => listen(listenB), 'primary'), hereB = plays('This measure', 'M', () => listen(hereB, heard())), checkB = plays('Check', 'Enter', () => check());
  const undoB = btn('Undo', '↶', undo, { key: `${CTRL}Z`, id: 'undo' }), redoB = btn('Redo', '↷', redo, { id: 'redo' });
  /* A row over the tools that he shows or hides, which this device remembers. When one comes out, the
     other is put away. */
  const rows = [];
  function row(label, name, el) {
    let out = recall(name) === 'true';
    const show = () => { el.hidden = !out; b.setAttribute('aria-pressed', out); };
    const put = (to) => { if (out !== to) { out = to; remember(name, out); show(); } };
    const b = h('button', { type: 'button', onclick: () => { for (const other of rows) if (other !== put) other(false); put(!out); } }, label);
    rows.push(put);
    show();
    return b;
  }
  const inRow = Object.fromEntries([...markB, ...loudB, ...hairB, ['fingers', fingersB], ['grace', graceB], ['tuplet', tupB], ['beam', beamB], ['slide', slideB]]);
  const ofRow = (names) => h('span', {}, names.split(' ').map((k) => inRow[k]));
  const marksM = h('details', { class: 'ns-menu' }, h('summary', { 'aria-label': 'More marks' }, 'More'),
    h('div', { class: 'ns-less' }, LESS.map((k) => inRow[k]), ofRow('tremolo-1 tremolo-2 tremolo-3'), ofRow('ppp fff fp sfp sf sfz fz')));
  const markRow = h('div', { class: 'ns-tools small', role: 'toolbar', 'aria-label': 'Marks' },
    ['staccato tenuto accent strong-accent', 'down-bow up-bow fingers', 'trill-mark mordent turn fermata grace tuplet beam', 'slide scoop', 'x slash', 'pp p mp mf f ff', '< >'].map(ofRow), marksM);

  /* ---- The shape of it: sections, signs, and other keys, times and tempos along the way (form.js) ---- */

  const sectionB = btn('Section', 'Section', () => change(() => F.section(tune, startBar())), { key: 'M', id: 'section' });
  const textB = btn('Text', 'Text', () => openOver(), { key: 'W', id: 'text' });
  const paceB = Object.entries(PACES).map(([k, name]) => [k, btn(name, k, () => change(() => F.toggleText(tune, overAt(), k)), { id: k.replace(/\W/g, '') })]);
  const lineB = btn('New line', 'New line', () => { if (startBar()) change(() => F.toggle(tune, startBar(), 'nl')); }, { key: 'Enter', id: 'line' });
  const signB = Object.keys(F.SIGNS).map((k) => [k, btn(F.SIGNS[k], icon(SIGN[k]), () => putSign(k), { id: k })]);
  const jumpB = Object.keys(F.JUMPS).map((k) => [k, btn(F.JUMPS[k], k === 'to' ? ['To', icon(SIGN.coda)] : F.JUMPS[k], () => putJump(k), { id: k })]);
  const dblB = btn('Double bar', svg('0 0 24 32', DOUBLE), () => change(() => F.toggle(tune, bars()[1], 'dbl')), { id: 'dbl' });
  /* What says the tempo, as pick.js has the key and the time signature. */
  function tempoPick(label, set) {
    const box = h('input', { type: 'number', min: 20, max: 300, 'aria-label': label, onchange: () => { set(box.value && Math.max(20, Math.min(300, Math.round(Number(box.value)) || 100))); fields(); refresh(); } });
    const beat = h('span', { class: 'ns-beat' });
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter') box.blur(); });
    return { el: h('label', { class: 'ns-tempo' }, beat, box), show(tempo, ticks) {
      if (document.activeElement !== box || box.value) box.value = tempo;
      const { d, dots } = T.valueOf(ticks);
      beat.replaceChildren(noteIcon(d), dots ? '.' : '', ' =');
    } };
  }
  /* From the measure he's at to the next change. What it was before that takes the change off, and
     so does no tempo. */
  const keyHere = keyPick('Key from here', (k, mode) => { change(() => T.setKey(tune, k, mode, startBar())); fields(); });
  const timeHere = timePick('Time signature from here', (time) => { change(() => { const m = startBar(); T.setTime(tune, time, m); goIn(m); }); fields(); });
  const tempoHere = tempoPick('Tempo from here', (tempo) => change(() => { const m = startBar(); T.setTempo(tune, tempo || T.tempoAt(tune, Math.max(0, m - 1)), m); }));
  /* The clef is from the note he's at, or only for what he selected. */
  const clefHere = h('select', { 'aria-label': 'Clef from here', onchange: () => { toClef(clefHere.value, ...clefSpan()); refresh(); clefHere.blur(); } },
    Object.keys(T.CLEFS).filter((k) => k !== 'drums').map((k) => h('option', { value: k }, T.clefName(k))));
  function clefSpan() {
    const at = ({ m, i }) => ({ m, t: T.starts(own().measures[m])[i] });
    if (!sel) return [at(c)];
    const [a, b] = span(), next = T.next(own(), b);
    return [at(a), next && at(next)];
  }
  const hereM = h('details', { class: 'ns-menu' }, h('summary', {}, 'From here'), h('div', { class: 'ns-here' }, keyHere.el, timeHere.el, tempoHere.el, h('div', { class: 'ns-paces' }, paceB.map(([, b]) => b)), clefHere));
  const formRow = h('div', { class: 'ns-tools small', role: 'toolbar', 'aria-label': 'Form' },
    h('span', {}, sectionB, textB, lineB), h('span', {}, signB.map(([, b]) => b), jumpB.map(([, b]) => b)), h('span', {}, dblB, endB.slice(2), timesS), h('span', {}, hereM));

  /* The piano, from under the staff to over it, each black key spelled as the key would; and for a
     staff with a tab, the neck of what that's for. */
  const piano = h('div', { class: 'ns-piano' });
  function fitPiano() {
    const top = topOn(c);
    if (Number(piano.dataset.top) === top) return;
    piano.dataset.top = top;
    piano.replaceChildren(...pianoKeys(top - 13, top + 4, (key, name, is) => h('button', { type: 'button', class: is === 'w' && name[0] === 'C' ? 'w c' : is, tabIndex: -1, 'aria-label': name, value: key }, is === 'w' && [...name].map((x) => h('i', {}, x)))));
  }
  const neck = makeNeck();
  /* Where it all fits on the screen a press writes the moment it's touched; a narrow one scrolls, so
     there it waits to see it's a tap, unless he's playing in time. act(value of what's pressed, when, whose
     finger, with Shift). */
  function playable(el, act) {
    let touched = false;
    const at = (e) => e.target.closest('button')?.value;
    el.addEventListener('pointerdown', (e) => {
      touched = !e.button && (solo.on || el.scrollWidth <= el.clientWidth) && !!at(e);
      if (touched) act(at(e), e.timeStamp, e.pointerId, e.shiftKey);
    });
    for (const up of ['pointerup', 'pointercancel']) el.addEventListener(up, (e) => pressed.delete(e.pointerId));
    // An iPad lets a page make its first sound only once the finger lifts.
    el.addEventListener('click', (e) => { if (touched) sound.wake(); else if (at(e)) act(at(e), e.timeStamp, undefined, e.shiftKey); touched = false; });
    // The keys never take the keyboard's focus, so Space is still a rest.
    el.addEventListener('mousedown', (e) => e.preventDefault());
  }
  /* What's pressed together is one chord, and Shift adds to the note he's on. */
  const pressed = new Set();
  let struck = 0;
  /* One goes down: its pitch, when, whose finger, and with Shift or not. alone() writes it as the next
     note; add(q) puts it on a note. str: the string it's on, if it is. */
  function down(x, when, finger, shift, alone, add, str) {
    if (solo.on) { if (solo.ready && T.within(own(), x.n)) solo.down(x, when, finger, str); return; }
    const together = !job && typed && pressed.size > 0 && when - struck < 100, { rhythm } = staff(), q = rhythm || job ? null : together ? typed : shift && target();
    struck = when;
    if (finger !== undefined) pressed.add(finger);
    if (rhythm && together) return;
    if (!T.within(own(), x.n)) { say(x.n < T.topOf(own()) ? 'Too low for the staff' : 'Too high for the staff'); return; }
    if (!q || waiting()) { alone(); return; }
    if (whole(q) || ev(q).p.some((y) => y.n === x.n)) return;
    if (change(() => add(q), { join: together })) hear(ev(q).p, q);
  }
  const spelled = (key) => T.spell(key, T.keyAt(tune, c.m), T.modeAt(tune, c.m));
  /* A piano key goes down, on the screen or a MIDI keyboard, where any will do for a rhythm and MIDI's drums are a drum set's. */
  function strike(key, when, finger, shift) {
    const { n, a } = staff().rhythm ? plain(c) : T.onDrums(own()) ? kitFrom(Number(key), drums()) : spelled(Number(key)), x = { n, a };
    down(x, when, finger, shift, () => pitch(x.n, x.a), (q) => T.addPitch(own(), q, x));
  }
  /* A place on the neck: the string, from 0, and how many semitones up it. */
  function pluck(at, when, finger, shift) {
    const [s, k] = at.split('.').map(Number), on = frets().lines[s], x = spelled(on.open + k);
    down(x, when, finger, shift, () => pitch(x.n, x.a, s + 1), (q) => !!Tab.putFret(tune, v, q, s + 1, on.say(k), len), s + 1);
  }
  /* Whole rhythms, what's on a drum set, and the notes of an activity that has only some (blocks.js). */
  const blocks = makeBlocks(task && task.with.split(' ')), pads = makePads(job?.notes), tones = makeBars(job?.notes || []);
  /* What a note on a rhythm is, where there was none: in the middle of the staff, should he want them as notes. */
  const plain = (q) => { const n = middle(q); return { n, a: T.readsAs(own(), q, n) }; };
  /* Some of his line, one after another, as it sounds there. */
  function runOver(a, b) {
    const list = [];
    for (const q of T.places(own(), a, b)) {
      const { p, len, tie } = ev(q), was = list.at(-1);
      if (was?.tie) Object.assign(was, { len: was.len + len, tie }); else list.push({ p, len, tie, ...(p.length && playedBy(tune, v, q)) });
    }
    sound.run(list, staff().sound, 60 / T.pace(tune, a.m));
  }
  /* A whole measure of strums, in each that he selected, which stay so for him to try another; or in the one he's in, and he goes on
     after it. One that's short has the end of it, and one in another time stays as it is. */
  function strumBars(text) {
    const [a, b] = sel ? bars() : [c.m, c.m], time = String(T.timeAt(tune, a));
    if (!change(() => {
      for (let m = a; m <= b; m++) if (String(T.timeAt(tune, m)) === time) T.fillBar(own(), m, eventsOf(text, plain({ m, i: 0 }), T.beatOf(tune, m) === 96));
      const [first, last] = [T.measureAt(own(), a)[0], T.measureAt(own(), b)[1]];
      typed = null; chose = false;
      if (sel) { sel = { a: first, b: last }; c = last; } else c = T.after(own(), last);
    })) return;
    runOver(...T.measureAt(own(), a));
    follow();
  }
  /* A rhythm from its button, in time. */
  function tapOut(text) {
    if (text[0] === '|') { strumBars(text); return; }
    const at = sel ? span()[0] : c, list = eventsOf(text, plain(at), T.beatOf(tune, at.m) === 96), long = list.reduce((t, e) => t + e.len, 0);
    if (job && !room(at, long)) return;
    if (!put({ time: T.timeAt(tune, at.m), len: long, ev: list }, () => at)) return;
    chose = false;
    runOver(at, typed || T.prev(own(), c) || at);
  }
  /* One strum on a staff of them: down, up or muted, by its mark. */
  function strumOne(how) { letGo(); enter([plain(c)], undefined, how); }
  /* A note or rest on a rhythm from its letter. */
  function tapOne(d, rest) {
    if (job) {
      const by = 'whqes'[T.VALUES.indexOf(d)], text = (TAPS[rest ? by.toUpperCase() : by] || []).find((x) => task.with.split(' ').includes(x));
      if (text) tapOut(text);
      return;
    }
    letGo();
    len = { d, dots: 0 }; chose = true;
    enter(rest ? [] : [plain(c)]);
  }
  function hit(at, when, finger, shift) {
    const [n, a] = at.split('.').map(Number);
    down({ n, a }, when, finger, shift, () => pitch(n, a), (q) => T.addPitch(own(), q, { n, a }));
  }

  /* ---- Playing it in, in time (playin.js) ---- */

  let base = null, mine = null;       // the tune as it was before he began, and what undoes all he has played since
  const solo = playIn({
    begin() {
      halt();
      base = snap(); mine = null;
      const q = sel ? span()[0] : c, M = own().measures[q.m];
      return { tune, v, m: q.m, from: T.starts(M)[T.group(M, q.i)?.[0] ?? q.i], to: sel ? span()[1].m : undefined, speed: how.speed };
    },
    write({ ev: list, end, swung }, on, first) {
      change(() => {
        restore(base);
        const { m, i } = sel ? span()[0] : c;
        // The first music in a tune says how it goes.
        if (swung && T.every(tune).every((L) => L.measures.every((M) => M.ev.every(T.isRest)))) tune.swing ||= 2;
        if (list.some((e) => e.str)) Tab.begin(tune, v);
        T.takeDown(own(), { m, i }, list);
        // The line goes after his last note; and there's a measure for him to go on in.
        let k = m, t = end - 1;
        while (t >= T.cap(tune, k)) t -= T.cap(tune, k++);
        sel = null;
        typed = { m: k, i: T.indexAt(own().measures[k], t) };
        c = T.after(own(), typed);
        while (on >= tune.measures.length) T.addMeasure(tune, tune.measures.length);
      }, { join: !first });
      if (first) mine = past.at(-1);
    },
    hear,
    at(m, part) { place(now, m === null ? null : page?.along(m, part), 2.6); if (m !== null) follow(now); },
    done(any) { turned(); if (!any) say('Nothing was played'); },
    again() { if (past.at(-1) === mine) undo(); },
  });
  function playAlong() { if (solo.on) { solo.stop(); return; } sound.wake(); solo.start(); turned(); }
  /* What Space or the pad is: the note he played last, or one near what's there; or a snare. */
  const sameOne = () => { if (staff().rhythm) return plain(c); if (solo.last) return solo.last; const { n } = T.onDrums(own()) ? kitFrom(38, drums()) : { n: near() }; return { n, a: reads(c, n) }; };
  const onPad = (e) => { if (!e.button) down(sameOne(), e.timeStamp, e.pointerId); };
  solo.pad.addEventListener('pointerdown', onPad);
  solo.pad.addEventListener('mousedown', (e) => e.preventDefault());
  /* The keyboard as he plays: letters are notes, and anything else the last one again. */
  function playKey(e) {
    const k = e.key;
    if (e.ctrlKey || e.metaKey || e.altKey || k === 'Shift' || k === 'Tab') return;
    e.preventDefault();
    if (k === 'Escape' || k === 'Enter' || /^p$/i.test(k)) { solo.stop(); return; }
    if (e.repeat) return;
    const letters = !staff().rhythm && /^[a-g]$/i.test(k), n = letters && T.nearest('CDEFGAB'.indexOf(k.toUpperCase()), solo.last?.n ?? near(), own());
    down(letters && n !== undefined ? { n, a: T.onDrums(own()) ? T.readsAs(own(), c, n) : T.keyAlter(T.keyAt(tune, c.m), n) } : sameOne(), e.timeStamp, `key ${e.code}`);
  }
  const keyUp = (e) => solo.up(`key ${e.code}`, e.timeStamp);
  document.addEventListener('keyup', keyUp);

  playable(piano, strike);
  playable(neck.el, pluck);
  playable(blocks.el, tapOut);
  playable(pads.el, hit);
  playable(tones.el, hit);
  /* Lights the keys, the places on the neck or the drums of some notes on his staff. */
  function light(list) {
    const keys = new Set(piano.hidden ? [] : list.flatMap((e) => (T.unpitched(e) ? [] : e.p.map(T.midi))));
    for (const b of piano.querySelectorAll('button')) b.classList.toggle('on', keys.has(Number(b.value)));
    if (!neck.el.hidden) neck.show(list.flatMap((e) => frets().at.get(e) || []));
    if (!pads.el.hidden) pads.show(list.flatMap((e) => e.p));
    if (!tones.el.hidden) tones.show(list.flatMap((e) => e.p));
  }

  /* The piano or the neck is out, or neither. A tablet has them out to begin with, and so do the first
     tools; a staff with a tab has the neck. One that's only struck has its rhythms or drums out until
     he puts them away. */
  const out = Object.fromEntries(['piano', 'neck', 'hits'].map((k) => [k, (recall(`notation-${k}`) ?? String(k === 'hits' || matchMedia('(pointer: coarse)').matches)) === 'true']));
  const putOut = (k, to) => { out[k] = to; remember(`notation-${k}`, to); };
  // The place he's at stays in sight over it.
  const turned = () => { refresh(); follow(undefined, true); };
  const pianoB = h('button', { type: 'button', onclick: () => {
    if (staff().struck) putOut('hits', !out.hits); else { const to = piano.hidden; putOut('piano', to); if (to) putOut('neck', false); }
    turned();
  } }, 'Piano');
  const neckB = h('button', { type: 'button', onclick: () => { putOut('neck', neck.el.hidden); turned(); } }, 'Neck');
  function instruments() {
    const { tab, clef, kit, rhythm, struck } = staff();
    neckB.hidden = !tab;
    neck.el.hidden = !tab || (job ? !!job.notes : !out.neck);
    if (tab) neck.fit(tab, clef);
    blocks.el.hidden = !rhythm || solo.on || !(out.hits || few);
    if (rhythm) blocks.fit(tune, c.m, strums() ? 'strums' : staff().sticks ? 'sticks' : '');
    pads.el.hidden = !struck || rhythm || !(out.hits || few);
    if (struck) pads.fit(kit);
    tones.el.hidden = !job?.notes || struck;
    if (!tones.el.hidden) tones.fit(tune, T.keyAt(tune, c.m));
    fitPiano();
    piano.hidden = struck || !neck.el.hidden || !tones.el.hidden || !(out.piano || few);
    pianoB.textContent = strums() ? 'Strums' : rhythm ? 'Rhythms' : kit ? 'Pads' : struck ? 'Drums' : 'Piano';
    on(pianoB, ![piano, blocks.el, pads.el].every((x) => x.hidden));
    on(neckB, !neck.el.hidden);
    // While he plays there's always something to play on.
    solo.pad.hidden = !solo.on || ![piano, neck.el, pads.el].every((x) => x.hidden);
    solo.pad.textContent = matchMedia('(pointer: coarse)').matches ? 'Tap here' : rhythm ? 'Tap Space' : 'Play the letters, or tap Space';
    takeB.textContent = struck ? 'Tap it in' : 'Play it in';
    root.classList.toggle('taking', solo.on);
    solo.el.hidden = !solo.on && !(mine && past.at(-1) === mine);
  }
  const takeB = h('button', { type: 'button', class: 'ns-in', title: 'Along with a click (Shift+P)', onclick: playAlong }, 'Play it in');
  const marksB = row('Marks', 'notation-marks', markRow), formB = row('Form', 'notation-form', formRow);

  const goB = [btn('Move left', '←', left, { key: '←', id: 'left' }), btn('Move right', '→', right, { key: '→', id: 'right' })];
  /* Puts away all but the first tools, or gets them out again. */
  const moreB = simple && !job && h('button', { type: 'button', onclick: () => { few = !few; remember('notation-more', !few); fewer(); tall(); refresh(); } }, 'More');
  const fewer = () => { root.classList.toggle('few', few); if (moreB) moreB.setAttribute('aria-pressed', !few); };
  const tools = h('div', { class: 'ns-tools', role: 'toolbar', 'aria-label': 'Notes' },
    h('span', {}, lengths, dotB, tripB, restB),
    h('span', { class: 'ns-bend' }, accB, tieB, slurB,
      btn('Down a step', '↓', () => move(-1), { key: '↓', id: 'down' }), btn('Up a step', '↑', () => move(1), { key: '↑', id: 'up' })),
    h('span', {}, sameB, pasteB));
  const tools2 = h('div', { class: 'ns-tools', role: 'toolbar', 'aria-label': 'Music' },
    h('span', {}, chordB, wordsB, marksB, formB, rsB, reB, endB.slice(0, 2), menu),
    h('span', { class: 'ns-go' }, goB, btn('Take out the note', '⌫', backspace, { key: 'Backspace', id: 'erase' }), undoB, redoB, moreB, !ear && playB));
  const tools3 = ear && h('div', { class: 'ns-tools ns-ears', role: 'toolbar', 'aria-label': 'Listening' }, h('span', {}, listenB, tune.measures.length > 1 && hereB), h('span', {}, playB, checkB));

  let keyboard = null;
  const midiB = midi.here() && h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => (keyboard ? unplug() : plugIn()) }, 'MIDI');
  async function plugIn(quiet) {
    try {
      keyboard = await midi.listen((key, when) => { if (!document.querySelector('dialog[open], .ns-stage')) strike(key, when, `key ${key}`); }, (key, when) => { pressed.delete(`key ${key}`); solo.up(`key ${key}`, when); });
      if (gone) { unplug(); return; }
      midiB.setAttribute('aria-pressed', 'true');
      remember('notation-midi', 'true');
      if (!quiet) say(keyboard.names().length ? `Listening to ${keyboard.names().join(' and ')}` : 'Plug in a MIDI keyboard to write with it');
    } catch { if (!quiet) say('The browser won’t let this page hear a MIDI keyboard. Allow MIDI in its settings for this site.'); }
  }
  function unplug() { keyboard?.stop(); keyboard = null; midiB.setAttribute('aria-pressed', 'false'); if (!gone) remember('notation-midi', 'false'); }
  if (midiB && recall('notation-midi') === 'true') midi.allowed().then((yes) => { if (yes && !gone) plugIn(true); });

  const title = h('input', { class: 'ns-title', 'aria-label': 'Title', placeholder: 'Title', maxLength: 120, onchange: () => change(() => { tune.title = title.value.trim(); }) });
  const composer = h('input', { class: 'ns-composer', 'aria-label': job ? 'Your name' : 'Composer', placeholder: job ? 'Your name' : 'Composer', maxLength: 120, oninput: () => wide(), onchange: () => change(() => { tune.composer = composer.value.trim(); }) });
  // It's as wide as what's in it, and the title has the rest.
  const wide = () => { composer.size = Math.max(8, Math.min(26, composer.value.length)); };
  // Who else there is to thank, and what's under the title.
  const creditB = Object.entries({ subtitle: 'Subtitle', lyricist: 'Words by', arranger: 'Arranged by', rights: 'Copyright' }).map(([k, name]) => [k, h('input', { 'aria-label': name, placeholder: name, maxLength: 120, onchange: (e) => change(() => { const is = e.target.value.trim(); if (is) tune[k] = is; else delete tune[k]; }) })]);
  const creditsM = !job && h('details', { class: 'ns-menu down ns-credits' }, h('summary', {}, 'Credits'), h('div', {}, creditB.map(([, box]) => box)));
  // What's under the music is kept as it's typed, and undone a visit at a time.
  let writing = false;
  const below = h('textarea', { class: 'ns-under', rows: 1, 'aria-label': 'Under the music', placeholder: 'Verses or notes', maxLength: T.MOST_BELOW, readOnly: !!job, onfocus: () => { writing = false; }, oninput: () => {
    tall();
    change(() => { if (below.value.trim()) tune.below = below.value.trimEnd(); else delete tune.below; }, { join: writing, heard: true });
    writing = true;
  } });
  const tall = () => { below.style.height = 'auto'; below.style.height = `${below.scrollHeight}px`; };
  const keyS = keyPick('Key', (k, mode) => { change(() => Tab.retune(tune, () => T.setKey(tune, k, mode))); fields(); });
  const staffName = h('input', { 'aria-label': 'Staff name', placeholder: 'Name', maxLength: 40, onchange: () => change(() => S.nameStaff(tune, v, staffName.value.trim())) });
  const clefB = [...Object.entries(T.CLEFS).map(([k, { name }]) => [k, h('button', { type: 'button', 'data-tool': k === 'drums' ? name : T.clefName(k), onclick: () => toClef(k) }, name)]), ['body', h('button', { type: 'button', onclick: () => toClef('body') }, 'Body percussion')], ['rhythm', h('button', { type: 'button', 'data-tool': 'Rhythm staff', onclick: toRhythm }, 'Rhythm')]];
  const voiceB = h('button', { type: 'button', title: 'Second voice (L, and U to go back)', onclick: () => voice(v === T.headOf(tune, v)) }, 'Second voice');
  const addB = h('button', { type: 'button', onclick: () => addStaff({ clef: own().clef, kit: staff().kit, rhythm: staff().rhythm }) }, 'Add a staff');
  const leftB = h('button', { type: 'button', onclick: () => addStaff({ clef: 'bass', brace: true }) }, 'Add a left hand');
  const strumB = h('button', { type: 'button', onclick: () => addStaff({ rhythm: true, hit: STRUM }) }, 'Add strums');
  const outB = h('button', { type: 'button', onclick: removeStaff }, 'Take out this staff');
  const staffIs = h('summary');
  const staffM = h('details', { class: 'ns-menu down' }, staffIs, h('div', {}, staffName, h('div', { class: 'ns-pairs ns-clefs' }, clefB.map(([, b]) => b)), h('div', { class: 'ns-pairs' }, voiceB, addB, leftB, strumB, outB)));
  const timeS = timePick('Time signature', (time) => { change(() => { T.setTime(tune, time); goIn(0); }); fields(); });
  const pickS = h('select', { 'aria-label': 'Pickup', onchange: () => { change(() => { T.setPickup(tune, Number(pickS.value)); goIn(0); }); pickS.blur(); } });
  const tempoS = tempoPick('Tempo', (tempo) => change(() => T.setTempo(tune, tempo || 100)));
  /* Every note into another key; or his staff's up or down an octave (only what's selected, if anything is). */
  const NO = 'That goes too high or too low', FLAT = 'There’s no high or low on this staff', HIGHLESS = 'A strum has no high or low';
  const transposeTo = (k) => { if (!change(() => Tab.retune(tune, () => T.transpose(tune, k)))) say(NO); fields(); };
  const octave = (by) => {
    if (staff().struck) { say(FLAT); return; }
    const lines = sel ? [own()] : T.every(tune).filter((L, w) => T.headOf(tune, w) === T.headOf(tune, v));
    const list = lines.map((L) => [L, ...(sel ? span() : [{ m: 0, i: 0 }, T.measureAt(L, tune.measures.length - 1)[1]])]).filter(([L, a, b]) => T.places(L, a, b).some((q) => !T.isRest(T.at(L, q))));
    if (list.length && !change(() => list.every(([L, a, b]) => T.moveAll(L, a, b, by)))) say(NO);
  };
  const toKeys = h('div', { class: 'ns-keys' });
  const transposeM = h('details', { class: 'ns-menu down' }, h('summary', {}, 'Transpose'), h('div', {}, toKeys,
    h('button', { type: 'button', onclick: () => octave(7) }, 'Up an octave'), h('button', { type: 'button', onclick: () => octave(-7) }, 'Down an octave'), h('button', { type: 'button', title: 'F♯ as G♭ (J)', onclick: () => respell() }, 'Respell')));
  const arrange = arranger(tune, { at: () => startBar(), some: () => sel && bars(), v: () => v, added: (w) => { if (w <= v) v++; }, change, say });
  const arrangeM = h('details', { class: 'ns-menu down' }, h('summary', {}, 'Arrange'), arrange.el);
  const { how, rate, loop, quicker, clicks } = controls((x) => playing?.set(x));
  const mix = mixer(tune, (fn, join, seen) => { change(fn, { join, heard: !seen }); playing?.mix(); if (seen && playing) start(0); });
  const soundM = h('details', { class: 'ns-menu down', ontoggle: () => { if (soundM.open) mix.fill(); } }, h('summary', {}, 'Sound'), h('div', { class: 'ns-sound' }, mix.el, h('div', { class: 'ns-how' }, rate, loop, quicker, clicks)));
  const look = looks(tune, (fn) => { change(fn); playing?.mix(); }, () => paint(), () => T.headOf(tune, v));
  /* How big it's drawn: as he has it on this device; or an activity, so that two measures or four fill a line. */
  const size = () => (!job || recall('notation-size') ? look.size : paper.clientWidth < 820 ? 1.3 : Math.min(1.5, paper.clientWidth / 820));
  const viewM = h('details', { class: 'ns-menu down' }, h('summary', {}, 'View'), look.el);
  const chords = chordRow(tune, (fn) => change(fn), say);
  // Enter goes back to the music.
  for (const box of [title, composer, staffName, ...creditB.map(([, x]) => x)]) box.addEventListener('keydown', (e) => { if (e.key === 'Enter') box.blur(); });
  function fields() {
    if (title.value !== tune.title) title.value = tune.title;
    if (composer.value !== tune.composer) composer.value = tune.composer;
    for (const [k, box] of creditB) if (box.value !== (tune[k] || '')) box.value = tune[k] || '';
    wide();
    if (below.value.trimEnd() !== (tune.below || '')) below.value = tune.below || '';
    tall();
    keyS.show(tune.key, tune.mode);
    toKeys.replaceChildren(...[0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5].map((k) => k - T.MODES[tune.mode]).map((k) => (k < -6 ? k + 12 : k)).map((k) => h('button', {
      type: 'button', title: T.keyName(k, tune.mode), 'aria-label': `To ${T.keyName(k, tune.mode)}`, 'aria-pressed': String(k === tune.key), onclick: () => transposeTo(k) }, T.tonic(k, tune.mode))));
    timeS.show(tune.time);
    const sizes = [...new Set([12, ...Array.from({ length: T.full(tune) / 24 - 1 }, (_, k) => (k + 1) * 24), ...(tune.pickup ? [tune.pickup] : [])])].filter((x) => x < T.full(tune)).sort((a, b) => a - b);
    const say1 = (x) => (x === 12 ? '16th' : x % 24 ? `${x / 12} 16ths` : tune.time[1] !== 8 && x % 48 === 0 ? `${x / 48} beat${x > 48 ? 's' : ''}` : `${x / 24} eighth${x > 24 ? 's' : ''}`);
    pickS.replaceChildren(h('option', { value: 0 }, 'No pickup'), ...sizes.map((x) => h('option', { value: x }, `Pickup: ${say1(x)}`)));
    pickS.value = tune.pickup;
    tempoS.show(tune.tempo, T.beatOf(tune));
    mix.fill();
  }

  const paperCopy = () => toPaper(tune, sel ? bars() : undefined, {}, (b, own) => change(() => turnLine(tune, b, own)));
  const status = h('p', { class: 'ns-status', role: 'status' });
  const paper = h('div', { class: 'ns-paper' });
  const band = h('div', { class: 'ns-band', hidden: true }), line = h('div', { class: 'ns-line', hidden: true });
  const now = h('div', { class: 'ns-now', hidden: true }), others = voices(), ghost = h('div', { class: 'ns-ghost', hidden: true }), lifted = h('div', { class: 'ns-lifted', hidden: true });
  const marks = h('div', { class: 'ns-marks' }), stays = h('div', { class: 'ns-marks ns-stays' }), finds = h('div', { class: 'ns-marks ns-found' });
  const grips = ['a', 'b'].map((end) => h('div', { class: `ns-grip ${end}`, 'data-grip': end, hidden: true }));
  const callout = h('div', { class: 'ns-callout', hidden: true, role: 'toolbar', 'aria-label': 'What’s selected' },
    [['Copy', copy, 'C'], ['Cut', cut, 'X'], ['Paste', paste], ['Repeat', sameAgain], ['Picture', () => sharePicture(tune, bars())]].map(([name, does, key]) => h('button', { type: 'button', title: key && `${name} (${CTRL}${key})`, 'data-tool': does === paste || does === sameAgain ? '' : null, onclick: () => { does(); hand = false; refresh(); } }, name)));
  const area = h('div', { class: 'ns-sheet' }, stays, finds, marks, band, now, others, line, paper, below, ghost, lifted, grips, callout);
  const foot = h('div', { class: 'ns-foot' }, status, markRow, formRow, solo.el, tools, tools2, tools3, piano, neck.el, blocks.el, pads.el, tones.el, solo.pad);
  const setRow = h('div', { class: 'ns-set' }, staffM, keyS.el, transposeM, arrangeM, timeS.el, pickS, tempoS.el, soundM, viewM, pianoB, neckB, midiB, takeB);
  const headRow = h('div', { class: 'ns-head' }, lead, title, composer, creditsM, !simple && h('button', { type: 'button', onclick: () => saveFile(tune) }, h('span', { class: 'ns-word' }, 'Download '), 'MusicXML'),
      h('button', { type: 'button', onclick: () => share(ear ? { ...tune, found: { ...(v ? { v } : {}), is: checked(tune, task) } } : tune, sel ? bars() : undefined, how, !job && (() => activity(tune, v, (to) => { tune.task = to; changed(tune); }))) }, 'Share'),
      h('button', { type: 'button', title: `Print (${CTRL}P)`, onclick: paperCopy }, 'Print'), !job && h('button', { type: 'button', class: 'ns-presents', onclick: () => { halt(); present(tune); } }, 'Present'), !job && h('button', { type: 'button', class: 'ns-findb', title: 'Find a tool (?)', 'aria-label': 'Find a tool', 'data-tool': '', onclick: (e) => find.open({ pressed: e.detail > 0, keyed }) }, svg('0 0 24 24', FIND), h('span', { class: 'ns-word' }, 'Find a tool')));
  /* ---- Any tool, by its name (tools.js) ---- */

  /* The ones there's no button for. */
  const unseen = () => [{ name: 'Select everything', key: `${CTRL}A`, does: selectAll }, { name: 'Go to the beginning', key: 'Home', does: () => go({ m: 0, i: 0 }) }, { name: 'Go to the end', key: 'End', does: goEnd },
    ...tune.measures.flatMap(({ sec }, m) => (sec ? [{ name: `Go to ${sec}`, also: `section ${sec}, ${sec} part`, does: () => go({ m, i: 0 }) }] : []))];
  /* What a number is: a measure's, or how fast. */
  function numbered(typed) {
    const [, says, n] = typed.toLowerCase().match(/^(.*?)[\s=]*(\d{1,3})(?: ?bpm)?$/) || [], m = n && /^(go\b ?)?(to\b ?)?(measure|meas|bar|m)?\.?$/.test(says) ? tune.measures.findIndex((_, k) => T.barName(tune, k) === n) : -1;
    const fast = Number(n) >= 20 && Number(n) <= 300 && (/^(tempo|speed)$/.test(says) || /bpm$/i.test(typed) || (!says && n >= 40));
    return [m >= 0 && { name: `Go to measure ${n}`, does: () => go({ m, i: 0 }) }, fast && { name: `Tempo: ${n}`, does() { change(() => T.setTempo(tune, Number(n))); fields(); } }].filter(Boolean);
  }
  /* Gets out the row or the menu that one of them's in. */
  function getOut(el) {
    const its = el.closest('details');
    if (markRow.contains(el) && markRow.hidden) marksB.click();
    if (formRow.contains(el) && formRow.hidden) formB.click();
    if (few && !(its || el).getClientRects().length) moreB.click();
    if (its) its.open = true;
  }
  const find = !job && toolbox({ keys: HELP, parts: () => [tools, tools2, setRow, markRow, formRow, headRow, callout, below], unseen, numbered, show: getOut });
  const root = h('div', { class: 'ns' }, headRow, setRow,
    task?.ask && h('p', { class: 'ns-ask' }, task.ask), chords.el, area, foot, find.el);
  host.append(root);

  // What a first tune doesn't need, put away at first on the public page; and in an activity, all that it hasn't got.
  if (simple || job) {
    for (const x of [!job && lengths.at(-1), tripB, tieB, slurB, sameB.parentNode, tools2.firstChild, ...goB, staffM, transposeM, arrangeM, pickS, pianoB, midiB, markRow, formRow]) if (x) x.classList.add('ns-more');
    if (job) {
      const { rhythm } = staff(), last = tools2.querySelector('[data-id="erase"]');
      for (const x of [keyS.el, timeS.el, viewM, neckB, takeB, dotB, ...(job.notes ? accB : []), ...(rhythm || job.steady ? [...lengths, restB] : []), !job.rests && restB, job.steady && last, rhythm && tools]) if (x) x.classList.add('ns-more');
      if (lengths.length === 1) lengths[0].classList.add('ns-more');
    }
    fewer();
  }

  /* ---- Drawing ---- */

  let busy = false, again = false, wait = 0;
  function redraw() {
    clearTimeout(wait);
    // Where a full drawing is slow, it waits for a breath in his typing; a plain notehead stands in.
    if (page?.took > 140) { standIn(); wait = setTimeout(paint, 160); } else paint();
  }
  async function paint() {
    if (!page || gone) return;
    if (busy) { again = true; return; }
    busy = true;
    try {
      do { again = false; await page.draw(tune, size()); } while (again && !gone);
      area.querySelectorAll('.ns-quick').forEach((x) => x.remove());
      root.dataset.drawn = String(Number(root.dataset.drawn || 0) + 1);
      staying();
      showFound();
      refresh();
      box.lay();
      follow();
    } catch (e) { console.error(e); root.dataset.drawn ||= ''; say('That couldn’t be drawn'); } finally { busy = false; }
  }
  function standIn() {
    const q = typed && page.column(own(), typed);
    if (!q || !ev(typed).p.length) return;
    for (const x of ev(typed).p) {
      const n = h('div', { class: 'ns-quick' });
      Object.assign(n.style, { left: `${q.into}px`, top: `${page.yOf(q.box, x.n)}px`, width: `${q.sp * 1.3}px`, height: `${q.sp}px` });
      area.append(n);
    }
  }
  const lay = (el, x, y, w, tall) => Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${tall}px` });
  /* Puts something over a place on the page (draw.js's column or moment), or hides it. */
  const place = (el, k, wide, x = 'x') => {
    el.hidden = !k;
    if (k) lay(el, k[x] - wide * k.sp / 2, k.top, wide * k.sp, k.bottom - k.top);
  };
  const boxed = (host, list) => host.replaceChildren(...list.map((r) => { const el = h('div'); lay(el, r.x, r.top, r.x2 - r.x, r.bottom - r.top); return el; }));
  /* What stays as it is in an activity: some measures of his staff, and all of the others. */
  function staying() {
    if (!job) return;
    const runs = [];
    tune.measures.forEach((M, m) => { if (job.open(m)) return; if (runs.at(-1)?.[1] === m - 1) runs.at(-1)[1] = m; else runs.push([m, m]); });
    const around = (L, a, b) => page.around(L, T.measureAt(L, a)[0], T.measureAt(L, b)[1]);
    boxed(stays, [...runs.flatMap(([a, b]) => around(own(), a, b)), ...S.staves(tune).filter((s) => s.v !== v).flatMap((s) => around(T.line(tune, s.v), 0, tune.measures.length - 1))]);
  }
  /* What's selected, a box on each line of music it's on; its grips and buttons, if he did it by hand. */
  function mark() {
    const list = sel && page ? page.around(own(), ...span()) : [];
    boxed(marks, list);
    const out = hand && list.length > 0;
    grips.forEach((g, k) => { g.hidden = !out; if (out) { const r = list.at(-k); Object.assign(g.style, { left: `${k ? r.x2 : r.x}px`, top: `${k ? r.bottom : r.top}px` }); } });
    callout.hidden = !out || !!press;
    if (callout.hidden) return;
    const above = area.getBoundingClientRect().top + list[0].top > 70, r = above ? list[0] : list.at(-1);
    Object.assign(callout.style, { top: `${above ? r.top - 60 : r.bottom + 20}px`, left: `${Math.max(0, Math.min(paper.clientWidth - callout.offsetWidth, (r.x + r.x2 - callout.offsetWidth) / 2))}px` });
  }
  const on = (b, yes) => b.setAttribute('aria-pressed', String(!!yes));
  /* Which staff he's on, and which voice of it. */
  function onStaff() {
    const all = S.staves(tune), k = S.staffOf(tune, v), { v: head, name, clef, kit, rhythm, struck } = all[k], bare = S.keyless(tune);
    root.classList.toggle('second', v !== head);
    // What has no use on a staff that's only struck is put away, and the key when they all are.
    root.classList.toggle('struck', struck);
    root.classList.toggle('rhythm', rhythm);
    for (const el of [keyS.el, keyHere.el, transposeM, arrangeM]) el.hidden = bare;
    clefHere.hidden = struck;
    staffIs.textContent = all.length > 1 ? `Staff ${k + 1}` : 'Staff';
    if (document.activeElement !== staffName) staffName.value = name;
    clefB.forEach(([x, b]) => on(b, x === (rhythm ? 'rhythm' : kit || clef)));
    on(voiceB, v !== head);
    addB.disabled = all.length >= S.MOST;
    strumB.disabled = addB.disabled;
    leftB.disabled = addB.disabled || struck || !!all[k + 1]?.brace;
    outB.disabled = all.length < 2;
    instruments();
  }
  function refresh() {
    if (sel && !(ev(sel.a) && ev(sel.b))) sel = null;
    if (!waiting()) gracing = null;
    const q = target(), e = q && ev(q), M = tune.measures[bars()[1]], picked = !typed && q;
    place(band, q && !solo.on && page?.column(own(), q), 2.6);
    place(line, !picked && !sel && !solo.on && !(job && ended()) && page?.column(own(), c), 0.3, 'into');
    mark();
    onStaff();
    for (const b of lengths) { const { d, dots } = picked ? e : len; on(b, b.d === d && (!job || b.dots === dots)); }
    on(dotB, e ? e.dots : len.dots);
    on(tieB, e?.tie);
    // The marks on all he selected, or on the note he's on; how loud, where it begins.
    const list = sel ? T.places(own(), ...span()).map(ev) : e ? [e] : [], notes = list.filter((x) => !T.isRest(x)), slurred = under();
    // The tuplet he's in, or all of those he selected.
    const inside = (sel ? list : [ev(c)]).every((x) => x?.tup) && T.ratio(ev(tupletAt(sel ? span()[0] : c)));
    on(tripB, inside);
    on(tupB, inside && String(inside) !== '3,2');
    markB.forEach(([k, b]) => on(b, notes.length && notes.every((x) => x.marks?.includes(k))));
    loudB.forEach(([k, b]) => on(b, list[0]?.dyn === k));
    hairB.forEach(([k, b]) => on(b, list.length && list.every((x) => x.hair === k)));
    marksM.classList.toggle('on', !!marksM.querySelector('[aria-pressed="true"]'));
    on(slurB, slurred && T.places(own(), ...slurred).slice(0, -1).every((x) => ev(x).slur));
    on(slideB, slurred && K.slid(own(), ...slurred));
    on(beamB, notes.some((x) => x.beam));
    on(graceB, waiting());
    accB.forEach((b) => on(b, acc === b.a));
    on(fingersB, notes.length && notes.every((x) => x.fing));
    if (ear) names();
    look.fill();
    arrange.fill();
    chords.fill(size());
    if (!playing) light(e && !solo.on ? [e] : []);
    const from = startBar(), N = tune.measures[from];
    on(rsB, N.rs); on(reB, M.re);
    on(sectionB, N.sec); on(lineB, N.nl); on(dblB, M.dbl);
    lineB.disabled = !from;
    on(textB, F.textAt(tune, overAt()));
    paceB.forEach(([k, b]) => on(b, F.textAt(tune, overAt()) === k));
    signB.forEach(([k, b]) => on(b, N.sign === k));
    jumpB.forEach(([k, b]) => on(b, M.jump === k));
    keyHere.show(T.keyAt(tune, from), T.modeAt(tune, from));
    timeHere.show(T.timeAt(tune, from));
    tempoHere.show(T.tempoAt(tune, from), T.beatOf(tune, from));
    if (!clefHere.hidden) { const [{ m, t }] = clefSpan(); clefHere.value = T.clefAt(tune, v, m, t); }
    endB.forEach((b, k) => on(b, T.timesOf(M.end).includes(k + 1)));
    timesS.value = M.re ? T.timesThrough(tune, bars()[1]) : 1;
    timesS.disabled = !!M.end;
    splitB.textContent = M.cont || tune.measures[bars()[1] + 1]?.cont ? 'Join' : 'Split';
    undoB.disabled = !past.length; redoB.disabled = !future.length;
    // For the tests: where he is.
    root.dataset.line = v;
    root.dataset.at = `${c.m},${c.i}`;
    root.dataset.typed = typed ? `${typed.m},${typed.i}` : '';
    root.dataset.sel = sel ? span().map((x) => `${x.m},${x.i}`).join(' ') : '';
  }
  /* Keeps a place on the screen, clear of the tools; not while he's busy in what's over the music,
     unless sure. */
  function follow(el = box.el || (sel ? (T.before(sel.b, sel.a) ? marks.firstChild : marks.lastChild) : line.hidden ? band : line), sure = false) {
    if (el && !el.hidden && (sure || !document.activeElement?.closest('.ns-set, .ns-head, .ns-under'))) keepInSight(el, foot);
  }

  /* ---- Mouse, pencil and finger ----
     A press on a note picks it, and moving it up or down changes it; on a rest it writes. Along the
     music it selects, and so does Shift. Twice, or a finger held down, is the whole measure. A
     finger otherwise scrolls the page as ever. */

  /* What a press is on; or with w, where it is on that line. */
  const point = (e, w, dx = 0, dy = 0) => { const r = paper.getBoundingClientRect(); return page?.hit(e.clientX + dx - r.left, e.clientY + dy - r.top, tune, w ?? v, w !== undefined); };
  const inside = (n) => { const [low, high] = T.range(own()); return Math.max(low, Math.min(high, n)); };
  let tap = null;           // the last one: { t, x, y, wrote }
  let tapped = null;        // a finger's, till its click comes
  let text = null;          // the chord, word, section, clef, time signature or string of a tab he pressed on, which a click opens
  const textAt = (e) => {
    const r = paper.getBoundingClientRect(), at = [e.clientX - r.left, e.clientY - r.top], tab = page?.tabAt(...at, tune);
    return tab ? { is: 'tab', ...tab } : page?.textAt(...at, tune);
  };
  function showGhost(p) {
    const no = p && job && (p.v !== v || !job.open(p.m) || job.steady);
    const L = p && T.line(tune, p.v), q = p && !no && T.isRest(T.at(L, p)) && (job?.notes || T.within(L, p.n)) ? page.column(L, p) : null;
    ghost.hidden = !q;
    if (q) lay(ghost, q.into, page.yOf(q.box, job?.notes ? job.near(p.n).n : p.n), q.sp * 1.3, q.sp);
  }
  /* A tap where there's no note. */
  function write(p) {
    letGo();
    if (!job?.notes && !T.within(own(), p.n)) { refresh(); return; }
    c = { m: p.m, i: p.i }; typed = null;
    pitch(p.n);
  }
  /* The second of two: the whole measure, without the note the first one wrote. */
  function twice(p) {
    if (tap.wrote) { restore(past.pop()); changed(tune); redraw(); }
    tap = null;
    selectBars(p.m);
  }
  /* To the line a press was on. */
  function take(s) { turn(s.v); s.v = v; }
  /* The word he pressed on, along to another note: it's shown where it would go, and goes there when he lets go. */
  function dragWord(s, p) {
    const { v: w, verse, at, t } = s.word, L = T.line(structuredClone(tune), w), to = K.singing(L, p);
    if (!s.does) { s.does = 'word'; turn(w); refresh(); lifted.textContent = t; ghost.hidden = lifted.hidden = true; area.setPointerCapture(s.id); area.style.cursor = 'grabbing'; }
    if (!to) return;
    s.word.to = K.moveWord(L, at, verse, to) || at;
    const { m, i } = s.word.to, { sp } = page.boxes[m];
    Object.assign(lifted.style, { left: `${page.xAt(m, T.starts(L.measures[m])[i]) - sp}px`, top: `${page.wordsY(T.line(tune, w), m, verse) - 1.05 * sp}px`, fontSize: `${2 * sp}px` });
    lifted.hidden = false;
  }
  /* Nothing's pressed on any more: the music is another now. */
  function unpress() { clearTimeout(press?.hold); press = tapped = text = null; }
  /* He's pressed on p, or on text: what he was typing is kept first, wherever that was. A tuplet can make p another of its measure's
     notes, by count. Another time signature puts the notes after it in other measures: a press on one of those only ends the typing. */
  function doneTyping(p) {
    const bar = () => ({ ev: T.evOf(tune.measures[p.m], p.v) }), caps = () => tune.measures.map((M, m) => T.cap(tune, m));
    const was = caps(), t = p && T.starts(bar())[p.i];
    document.activeElement?.blur?.();
    box.done();
    const is = caps(), from = is.findIndex((x, m) => x !== was[m]), moved = (q) => from >= 0 && (q.m > from || (q.m === from && q.t >= is[from]));
    if (text && moved(text)) text = null;
    return p && !moved({ m: p.m, t }) ? { ...p, i: T.indexAt(bar(), t) } : null;
  }
  function hold() {
    if (!press || press.does) return;
    text = null;
    press.does = 'measures';
    area.setPointerCapture(press.id);
    take(press);
    selectBars(press.at.m);
  }

  area.addEventListener('pointerdown', (e) => {
    if (solo.on || e.button || !e.isPrimary || e.target.closest('.ns-box, .ns-callout, .ns-under')) return;
    unpress();
    text = job || e.target.dataset.grip ? null : textAt(e);
    const touch = e.pointerType === 'touch', end = e.target.dataset.grip;
    const p = doneTyping(point(e, end || e.shiftKey || waiting() ? v : undefined)), q = e.target === band && p?.v === v && target();
    if (!p || (job && p.v !== v)) { letGo(); refresh(); return; }
    press = { id: e.pointerId, touch, x: e.clientX, y: e.clientY, v: p.v, at: { m: p.m, i: p.i }, n: p.n, q,
      twice: tap && e.timeStamp - tap.t < 400 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < (touch ? 24 : 8) };
    // From a clef or a key he can select along the music too, as from beside it.
    press.sign = text?.sign;
    if (text?.is === 'word') { const L = T.line(tune, text.v), at = { m: text.m, i: T.starts(L.measures[text.m]).indexOf(text.t) }, is = K.wordAt(L, at, text.verse); if (is) press.word = { v: text.v, verse: text.verse, at, to: at, t: is.t }; }
    if (text && !touch) { if (!text.sign && !press.word) press.does = 'done'; ghost.hidden = true; return; }
    if (!touch) take(press);
    if (end) {
      const [a, b] = span(), [stays, goes] = end === 'a' ? [b, a] : [a, b], k = page.column(own(), goes), r = paper.getBoundingClientRect();
      Object.assign(press, { at: stays, does: 'notes', dx: r.left + k.into - e.clientX, dy: r.top + k.box.y + 2 * k.sp - e.clientY });
    } else if (touch) {
      // The note he's on waits for the finger to move it, however long it takes.
      if (!q) { press.hold = setTimeout(hold, 450); mark(); return; }
    } else if (waiting()) { press.does = 'done'; if (T.within(own(), p.n)) pitch(p.n); } else if (press.twice) { press.does = 'measures'; twice(p); }
    else if (e.shiftKey) {
      press.does = 'notes';
      if (target() && same(target(), p) && !staff().rhythm) { const x = target(); if (!whole(x)) { change(() => T.addPitch(own(), x, { n: p.n, a: T.readsAs(own(), x, p.n) })); hear(ev(x).p, x); } press.does = 'done'; }
      else { press.at = anchor(T.before(p, c) ? -1 : 1); select(press.at, { m: p.m, i: p.i }, true); }
    } else if (q) go(q);
    else if (!T.isRest(ev(p))) { press.q = press.at; go(press.at); }
    else showGhost({ ...p, v });
    mark();
    e.preventDefault();
    area.setPointerCapture(e.pointerId);
  });

  area.addEventListener('pointermove', (e) => {
    const s = press;
    if (!s) {
      if (e.pointerType !== 'mouse' || e.buttons) return;
      if (e.target === below) { ghost.hidden = true; return; }
      const words = !job && textAt(e);
      area.style.cursor = words?.sign ? 'pointer' : words ? 'text' : '';
      showGhost(words ? null : point(e));
      return;
    }
    if (s.id !== e.pointerId) return;
    const p = point(e, s.v, s.dx, s.dy), dx = Math.abs(e.clientX - s.x), dy = Math.abs(e.clientY - s.y);
    if (dx + dy) s.moved = true;
    if (dx + dy > 10) { clearTimeout(s.hold); text = null; }
    if (!p || s.does === 'done') return;
    if (s.word && (s.does === 'word' || (!s.does && dx > 12 && dx > dy))) { dragWord(s, p); return; }
    if (s.word && !s.touch) return;
    if (!s.does && dx > 12 && dx > dy * 1.5 && !same(p, s.at)) {
      s.does = 'notes';
      take(s);
      ghost.hidden = true;
      area.setPointerCapture(e.pointerId);
    }
    if (s.does === 'notes') {
      if (!sel || !same(sel.b, p)) select(s.at, { m: p.m, i: p.i }, true);
    } else if (s.does === 'measures') {
      if (sel.b.m !== p.m) selectBars(s.at.m, p.m);
    } else if (s.q && T.strummed(ev(s.q))) { if (dy > 10 && dy > dx) say(HIGHLESS); } else if (s.q) {
      const x = job?.notes && job.near(p.n), to = x ? x.n : inside(p.n), by = x ? x.n - ev(s.q).p.at(-1).n : T.onDrums(own()) ? T.drumsFrom(own(), s.n, to) : to - s.n;
      if (by && (s.does || dy > dx) && change(() => (x ? T.repitch(own(), s.q, () => [x]) : T.move(own(), s.q, by)), { join: !!s.does })) { s.n = to; s.does = 'pitch'; hear(ev(s.q).p, s.q); }
    } else if (!s.touch && !s.sign) showGhost({ ...s.at, v, n: inside(p.n) });
  });
  area.addEventListener('pointerleave', () => { if (!press) ghost.hidden = true; });

  function lift(e, off) {
    const s = press;
    if (s?.id !== e.pointerId) return;
    clearTimeout(s.hold);
    press = null;
    ghost.hidden = lifted.hidden = true;
    if (s.does === 'word' && !off && !same(s.word.at, s.word.to)) change(() => !!K.moveWord(own(), s.word.at, s.word.verse, s.word.to));
    // What was typed when he pressed may have moved the music since; it's still what he pressed on.
    const p = !s.does && !off && (s.moved ? point(e, s.v) : { v: s.v, ...s.at, n: s.n });
    if (s.does || s.sign || (s.word && !s.touch)) tap = null;
    else if (p && s.touch) tapped = { ...s, p };
    else if (p) done(e, () => { if (!s.q) write({ ...s.at, n: p.n }); });
    mark();
  }
  function done(e, fn) {
    const was = past.at(-1);
    fn();
    tap = { t: e.timeStamp, x: e.clientX, y: e.clientY, wrote: past.at(-1) !== was };
  }
  area.addEventListener('pointerup', (e) => lift(e, false));
  area.addEventListener('pointercancel', (e) => lift(e, true));
  // A finger's tap is its click, which is what lets an iPad make a sound.
  area.addEventListener('click', (e) => {
    const s = tapped, w = text;
    tapped = text = null;
    if (w) { openText(w); return; }
    if (!s) return;
    if (waiting()) { if (T.within(own(), s.p.n)) pitch(s.p.n); return; }
    take(s);
    if (s.twice) twice(s.p);
    else done(e, () => { if (s.q) return; if (T.isRest(ev(s.p))) write(s.p); else go(s.at); });
  });
  // The page stays still under a pencil, and under a finger that's selecting or about to.
  area.addEventListener('touchmove', (e) => {
    const [t] = e.touches;
    if (press && e.cancelable && (!press.touch || press.does || Math.abs(t.clientX - press.x) > Math.abs(t.clientY - press.y))) e.preventDefault();
  }, { passive: false });
  area.addEventListener('contextmenu', (e) => { if (press?.touch || tapped) e.preventDefault(); });

  /* ---- What's typed over the music (box.js) ---- */

  /* What writing frets needs: where he is and the next note's place, how long that is, and what he does
     with the other keys. */
  const pen = {
    get v() { return v; }, get at() { return typed || c; }, get next() { return typed ? c : null; }, len: (q) => asLong(q),
    /* One's been written, over a note that was there or not; or taken off. */
    wrote(w, is, over) {
      // A length he has picked since the last one is for this one, as when he types over notes.
      const { at, next } = (is && over && chose && T.setLength(own(), w.at, len.d, len.dots)) || w;
      typed = is ? at : null; c = is ? next : at; acc = null;
      if (len.dots) len = { d: len.d, dots: 0 };
      if (is) hear(ev(at).p, at);
    },
    stay(q) { c = q; typed = sel = null; chose = false; refresh(); },
    go, undo, redo, dot, tie, length: pickLength, shorter: () => shift(1), longer: () => shift(-1),
  };
  /* And what writing a tuplet does, at a place as the box has it: { m, t, v, some (the first and last of what he selected), c and sel
     (as they were when it opened) }. */
  const placeOf = ({ m, t }) => ({ m, i: T.indexAt(own().measures[m], t) });
  const tuplets = {
    /* The one that's there: [5, 4], or undefined. */
    at: ({ m, t }) => { const q = placeOf({ m, t }); return T.groupsIn(own().measures[m])[q.i]?.of; },
    /* Those there are to tap, each as [5, 4]. */
    fits(at) {
      const q = placeOf(at), now = tuplets.at(at), some = at.some ? [2, 3, 4, 5, 6, 7, 8, 9] : T.compound(tune, q.m) ? [2, 3, 4, 5, 7] : [3, 5, 6, 7, 9];
      return some.flatMap((n) => {
        if (n === now?.[0]) return [now];
        const L = T.line(structuredClone(tune), v);
        return toTuplet(L, q, at.some, [n]) ? [T.ratio(L.measures[q.m].ev[tupletAt(q, L).i])] : [];
      });
    },
    put(at, text) {
      const of = /^(\d+)(?:\D+(\d+))?$/.exec(text)?.slice(1).filter((x) => x).map(Number), now = { m: c.m, t: T.starts(own().measures[c.m])[c.i] }, gone = at.c !== c || at.sel !== sel;
      if (!of || !tuplet(of, placeOf(at), at.some)) return false;
      // What closed the box was going somewhere else.
      if (gone) { c = placeOf(now); sel = null; }
      return true;
    },
  };
  const box = boxes({ tune, area, page: () => page, change, say, follow: () => follow(), pen, tuplets, hear: (m) => start(m, { bars: [m, m] }), anew(m) { if (m !== undefined) goIn(m); fields(); } });
  /* The note he's on, or the first he selected, as a time in its measure. */
  const when = () => { const q = sel ? span()[0] : target() || c; return { m: q.m, t: T.starts(own().measures[q.m])[q.i] }; };
  /* From a tap, an iPad's keyboard stays away: what fits there is in the box to tap. */
  const openChord = (e) => box.chord(when(), !!e && matchMedia('(pointer: coarse)').matches);
  /* From what he selected on, or the one he's in, or where he is. */
  function openTuplet(e) {
    const some = sel && span(), q = some ? some[0] : tupletAt(c) || c;
    box.tuplet({ m: q.m, t: T.starts(own().measures[q.m])[q.i], v, some, c, sel }, !!e && matchMedia('(pointer: coarse)').matches);
  }
  const overAt = () => ({ ...when(), v: T.headOf(tune, v) });
  const openOver = () => box.text(overAt());
  /* One that's there already. */
  function openText({ is, v: w, m, t, verse, s, x, y }) {
    if (is === 'tab') { openFret(w, m, t, s); return; }
    if (is === 'tuplet') { turn(w); pen.stay(placeOf({ m, t })); openTuplet(true); return; }
    const onNote = { word: 'words', finger: 'fingers' }[is];
    if (!onNote) { box[is]({ m, t, v: w, x, y }, matchMedia('(pointer: coarse)').matches); return; }
    turn(w);
    refresh();
    box[onNote](v, { m, i: T.starts(own().measures[m]).indexOf(t) }, verse);
  }
  /* On a string of a staff's tab: the note there, in either voice, or the place in the one he's on. */
  function openFret(head, m, t, s) {
    const { at } = Tab.tabOf(tune, head), here = (w) => ({ m, i: T.indexAt({ ev: T.evOf(tune.measures[m], w) }, t) });
    const all = S.staves(tune)[S.staffOf(tune, head)].two ? [head, head + 1] : [head], mine = all.includes(v) ? v : head;
    turn([mine, ...all].find((w) => at.get(T.evOf(tune.measures[m], w)[here(w).i])?.some((x) => x?.s === s - 1)) ?? mine);
    go(T.chain(own(), here(v))[0]);
    box.fret(v, c, s);
  }
  /* From the note he's on, or the nearest. */
  const openOn = (what) => { const q = K.singing(own(), sel ? span()[0] : target() || c); if (q) box[what](v, q); else say('Write some notes first'); };
  /* From the end of the tune, it's most likely not for the last note. */
  function openWords() {
    const L = own(), q = !sel && K.singing(L, target() || c), to = q && !K.sung(L, q) && box.goOn(v);
    if (to) box.words(v, to.at, to.verse); else openOn('words');
  }
  const openFingers = () => { if (!staff().struck) openOn('fingers'); };

  /* ---- Playing ---- */

  let asked = 0, loading = false;      // how many times something has begun or stopped, and is the last of them waiting for its sounds?
  let stopB = null;                    // the button that stops what's playing, which is the one that began it
  function halt() { asked++; loading = false; playing?.stop(); playing = stopB = null; for (const x of [now, ...others]) x.hidden = true; chords.light(null); names(); light(target() ? [ev(target())] : []); }
  /* Stops what's playing. Was that what this button is for? */
  function stopped(b) { const was = (playing || loading) && stopB; if (was) halt(); return was === b; }
  /* What's on those buttons. */
  function names() {
    playB.textContent = stopB === playB ? 'Stop' : ear ? 'Play mine' : 'Play';
    if (!ear) return;
    listenB.textContent = stopB === listenB ? 'Stop' : 'Listen';
    const [a, b] = heard().map((m) => T.barName(tune, m));
    hereB.textContent = stopB === hereB ? 'Stop' : a !== b ? `${a === 'Pickup' ? '' : 'Measures '}${a}–${b}` : a === 'Pickup' ? a : `Measure ${a}`;
  }
  /* The band goes along with the music, one for each voice of a round, and lights what's sounding on his staff. */
  function show(q) {
    if (gone) return;
    const el = q.voice ? others[q.voice - 1] : now;
    place(el, q.over ? null : page?.moment(tune, q, q.voice !== undefined), 2.6);
    // The page goes with the first that's still singing.
    if (el === [now, ...others].find((x) => !x.hidden)) follow(el);
    if (q.voice) return;
    if (q.over) { light([]); return; }
    const { v: head, two } = staff(), M = tune.measures[q.m];
    light((two ? [head, head + 1] : [head]).map((w) => { const list = T.evOf(M, w); return list[T.indexAt({ ev: list }, q.at)]; }));
  }
  /* Plays from measure m on, or only what's said (as play() has it), unless something else is asked for before its
     sounds are in. b: the button it's from. */
  async function start(m, what, music = tune, b = playB) {
    halt();
    const mine = asked;
    loading = true;
    stopB = b;
    names();
    const it = await sound.play(music, m, { at: show, chord: (name) => { if (!gone) chords.light(name); }, done: halt, ...how, ...what });
    if (mine !== asked || gone) { it.stop(); return; }
    loading = false;
    playing = it;
  }
  async function toggle() {
    if (solo.on) { solo.stop(); return; }
    if (stopped(playB)) return;
    // What he selected, or everyone in those measures when it's all of them; or from the measure he
    // picked a note in; from the start while he's writing.
    const some = sel && span(), whole = some && T.isWhole(own(), ...some), from = whole ? some[0].m : !typed && !T.isRest(ev(c)) ? c.m : 0;
    await start(from, { only: !whole && some, bars: whole && some.map((q) => q.m) }, some && !whole ? own() : tune);
  }

  /* ---- Writing down what they hear (task.js) ---- */

  /* The measures there's a button to hear by themselves: those that are selected, or the one the next note's for. */
  const heard = () => (sel ? bars() : [c.m, c.m]);
  /* Plays what they're to write down, all of it or some measures. The band's on the whole measure, or it would show the rhythm. */
  function listen(b, some) {
    if (stopped(b)) return;
    const at = ({ m, voice, over }) => {
      if (gone || voice) return;
      const [r] = (!over && page?.around(own(), ...T.measureAt(own(), m))) || [];
      now.hidden = !r;
      if (r) { lay(now, r.x, r.top, r.x2 - r.x, r.bottom - r.top); follow(now); }
    };
    start(some ? some[0] : 0, { bars: some, at }, answered(tune, task), b);
  }
  let found = [];               // how each measure was when they last asked, till it's changed: [{ m, is, ev }] (found.js)
  const evIn = (m) => JSON.stringify(T.evOf(tune.measures[m], v));
  function check() {
    const all = checked(tune, task), { right, of } = tally(all);
    found = listOf(all).map((x) => ({ ...x, ev: evIn(x.m) }));
    showFound();
    say(right === of ? 'All of it is right!' : right ? `${right} of ${of} measures ${right > 1 ? 'are' : 'is'} right` : found.length ? 'Not yet. Listen again.' : 'Listen, then write what you hear', true);
  }
  function showFound() {
    found = found.filter((x) => x.ev === evIn(x.m));
    if (page) finds.replaceChildren(...boxesFor(page, own(), found), ...foundOn(page, tune));
  }

  /* ---- Keys ---- */

  /* In an activity there are only the keys for what it has. */
  function ours(e, k, cmd) {
    if (cmd) return /^([zycxvap]|Arrow(Left|Right))$/i.test(k);
    if (e.altKey || (e.shiftKey && /^p$/i.test(k))) return false;
    if (ear && /^(l|m|Enter)$/i.test(k)) return true;
    if (k === '.') return job.lengths.some((x) => x.dots);
    if (k === ' ' && (!job.rests || job.steady)) { if (!e.target.closest?.('button, summary, a')) e.preventDefault(); return false; }
    return /^([rp ]|Arrow\w+|Backspace|Delete|Escape|Home|End)$/i.test(k) || (staff().rhythm ? /^[whqes]$/i : job.notes ? /^[a-g2-7]$/i : /^[a-g2-7#=+-]$/i).test(k);
  }
  // Has he a keyboard? One on the screen is only there to type in a box.
  let keyed = !matchMedia('(pointer: coarse)').matches;
  function keys(e) {
    if (typing(e.target) || document.querySelector('dialog[open], .ns-stage')) return;
    keyed = true;
    if (box.idle) {
      if (/^(Shift|Control|Alt|Meta)$/.test(e.key)) return;
      if (box.idle.key && !e.ctrlKey && !e.metaKey && !e.altKey) { box.idle.key(e); return; }
      box.idle.shut();
      if (e.key === 'Escape') return;
    }
    if (solo.on) { playKey(e); return; }
    const k = e.key, cmd = e.ctrlKey || e.metaKey;
    if (job && !ours(e, k, cmd)) return;
    // The browser says what there is to paste, right after this; if it doesn't, it's what was copied here.
    if (cmd && /^v$/i.test(k)) { clearTimeout(pasting); pasting = setTimeout(() => { pasting = 0; paste(); }, 400); return; }
    let does = null;
    if (cmd) {
      const far = (by) => () => (e.shiftKey ? extend(by, true) : jump(by));
      does = { z: e.shiftKey ? redo : undo, y: redo, ArrowUp: () => move(7), ArrowDown: () => move(-7), ArrowLeft: far(-1), ArrowRight: far(1),
        // With nothing to copy, the browser's own copy.
        c: held() && copy, x: held() && cut, a: selectAll, p: paperCopy, l: openWords }[k.length === 1 ? k.toLowerCase() : k];
    } else if (e.altKey) does = { ArrowUp: () => staffBy(-1), ArrowDown: () => staffBy(1) }[k];
    else if (strums() && !job && !e.shiftKey && (/^[dx]$/i.test(k) || (/^u$/i.test(k) && v === T.headOf(tune, v)))) does = () => strumOne({ d: 'down-bow', u: 'up-bow', x: 'x' }[k.toLowerCase()]);
    else if (staff().rhythm && /^[whqes]$/i.test(k)) does = () => tapOne(T.VALUES['whqes'.indexOf(k.toLowerCase())], e.shiftKey);
    else if (/^[a-g]$/i.test(k)) does = () => (e.shiftKey ? stack : letter)('CDEFGAB'.indexOf(k.toUpperCase()));
    else if (/^[2-7]$/.test(k)) does = () => pickLength([6, 12, 24, 48, 96, 192][k - 2]);
    else {
      // A button he tabbed to keeps Space and Enter.
      if ((k === ' ' || k === 'Enter') && e.target.closest?.('button, summary, a')) return;
      const first = { m: 0, i: 0 };
      // A letter is by its key, whether or not Caps Lock is on.
      const name = /^[a-z]$/i.test(k) ? (e.shiftKey ? 'Shift+' : '') + k.toUpperCase() : k;
      does = { ' ': () => enter([]), R: sameAgain, '[': () => shift(1), ']': () => shift(-1), '.': dot, T: triplet, ';': openTuplet, 'Shift+J': putBeam, ',': tie, S: slur,
        ArrowUp: () => move(1), ArrowDown: () => move(-1), ArrowLeft: e.shiftKey ? () => extend(-1) : left, ArrowRight: e.shiftKey ? () => extend(1) : right,
        '#': () => accidental(1), '+': () => accidental(1), '-': () => accidental(-1), '=': () => accidental(0), J: respell,
        '<': () => putHair('<'), '>': () => putHair('>'), '/': grace, '?': () => find.open({ keyed }), '\\': slide, '{': () => rsB.click(), '}': () => reB.click(),
        Backspace: backspace, Delete: sel ? empty : () => change(() => { if (target()) { c = T.erase(own(), target()); typed = null; } }), K: openChord, 'Shift+K': () => arrange.suggest(false), I: openFingers, M: () => sectionB.click(), W: openOver, Enter: () => lineB.click(), P: toggle, 'Shift+P': playAlong, U: () => voice(false), L: () => voice(true),
        Home: () => (e.shiftKey ? select(anchor(-1), first) : go(first)), End: () => (e.shiftKey ? select(anchor(1), T.measureAt(own(), T.lastUsed(tune))[1]) : goEnd()),
        Escape: () => { if (shutMenus()) return; if (playing || loading) halt(); else { letGo(); typed = gracing = null; refresh(); } },
        ...Object.fromEntries(Object.entries(MARK_KEY).map(([mark, key]) => [key, () => putMark(mark)])),
        ...(ear ? { L: () => listenB.click(), M: () => hereB.click(), Enter: check } : {}) }[name];
    }
    if (!does) return;
    e.preventDefault();
    unpress();
    does();
  }
  let pasting = 0;
  function onPaste(e) {
    if (typing(e.target) || document.querySelector('dialog[open], .ns-stage') || solo.on || (!pasting && !root.contains(e.target) && e.target !== document.body)) return;
    clearTimeout(pasting);
    pasting = 0;
    e.preventDefault();
    unpress();
    pasteText(e.clipboardData?.getData('text/plain') || '');
  }
  document.addEventListener('paste', onPaste);
  document.addEventListener('keydown', keys);
  root.addEventListener('pointerdown', (e) => { if (!e.target.closest('.ns-box')) box.idle?.shut(); }, true);
  letGoOf(root);
  const shutMenus = menus(root, [menu, hereM, marksM, transposeM, arrangeM, staffM, soundM, viewM, chords.pop, creditsM].filter(Boolean), [soundM, viewM]);
  let width = 0;
  const seen = new ResizeObserver(() => { const w = paper.clientWidth; if (w && Math.abs(w - width) > 2) { width = w; tall(); paint(); } });

  if (job) { c = job.on(c, c); root.classList.add('doing'); } else S.letGo(tune, 0);
  fields();
  refresh();
  const ready = sheet(paper).then((s) => { if (gone) return; page = s; seen.observe(paper); });
  ready.catch(() => { root.dataset.drawn ||= ''; say('The music couldn’t be loaded. Check the connection and open it again.'); });
  function replace(other) {
    halt();
    unpress();
    change(() => {
      for (const k of Object.keys(tune)) delete tune[k];
      Object.assign(tune, structuredClone(other));
      v = 0;
      goIn(0);
    });
    fields();
  }
  return { tune, ready, replace, destroy() { if (solo.on) solo.stop(); gone = true; halt(); keyboard?.stop(); seen.disconnect(); document.removeEventListener('paste', onPaste); document.removeEventListener('keydown', keys); document.removeEventListener('keyup', keyUp); root.remove(); } };
}
