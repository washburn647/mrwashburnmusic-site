/* Typing over the music: a chord above a beat, the words under the notes, their fingers, frets on a
   tab, text over a staff, what a section is called, how many there are in a tuplet, or a time signature or a tempo; and what to
   pick another clef or key from. There's one box at a time. It goes along from place to place, keeping what's typed, and stays
   with the music as that's drawn again. */
import * as T from './tune.js';
import * as K from './marks.js';
import * as F from './form.js';
import { TABS, strings, fretAt, putFret, otherString, place, retune } from './tab.js';
import { staves, staffOf } from './staves.js';
import { fits } from './harmony.js';
import { shown } from './arrange.js';
import { h } from './parts.js';

/** tune: the music; area: what the box goes on; page: () → what's drawn (draw.js); change, say and
    follow: the editor's, and pen and tuplets, what writing frets and those needs of it; hear(m) plays a measure; anew(m) is told when the
    key, time or tempo is another one, from measure m. Returns { chord(at), text(at),
    section(at), tuplet(at), words(v, at, verse), fingers(v, at), fret(v, at, s), clef(at), key(at), time(at), tempo(at), lay, done, el }, at being { m, t }, a time
    in a measure (and for text its staff's first line, v, or for a tuplet its line), or one of what the page has as its signs, and for words, fingers and frets a place in
    the tune's line v. s: the string, 1 the top line. chord(at, true) leaves an iPad's keyboard away until
    he taps what's written: idle, till then, is what a key goes to (when it's a box to type in) and what closes it. */
export function boxes({ tune, area, page, change, say, follow, pen, tuplets, hear, anew }) {
  let open = null;
  // A button in the box leaves the typing where it is.
  const button = (label, body, does) => h('button', { type: 'button', title: label, 'aria-label': label.replace(/ \(.*/, ''), onpointerdown: (e) => e.preventDefault(), onmousedown: (e) => e.preventDefault(), onclick: does }, body);
  /* Some to pick from, [[value, label, what's on it]], now being the one there is. */
  const fitting = () => h('span', { class: 'ns-fits' });
  const choose = (row, all, now, does) => row.replaceChildren(...all.map(([value, label, body]) => { const one = button(label, body, () => does(value)); one.setAttribute('aria-pressed', value === now); return one; }));

  /* kind: { name, attrs, get(at) → text, put(at, text) → false when it can't, bad(text) → why not,
     where(at) → [x, y] (the middle of its left side, or its top left with under), shown(), keys(b, e) → { key: does }, build(b) → what's in the box, picks (there's
     nothing to type, only to pick) }. */
  function start(kind, at, idle = false) {
    idle ||= !!kind.picks;
    open?.keep(null, true);
    if (!page()?.boxes[at?.m]) return;
    const input = h('input', { 'aria-label': kind.name, autocomplete: 'off', autocapitalize: 'none', ...kind.attrs });
    for (const [k, v] of [['autocorrect', 'off'], ['spellcheck', 'false']]) input.setAttribute(k, v);
    const el = h('div', { class: 'ns-box' });
    const b = open = { el, input, at, was: '', idle, picks: kind.picks,
      lay() {
        if (!still(b.at)) { shut(); return; }
        if (!page().boxes[b.at.m]) return;
        const [x, y] = kind.where(b.at) || [];
        if (y === undefined) { shut(); return; }
        Object.assign(el.style, { left: `${Math.max(0, Math.min(x - input.offsetLeft, area.clientWidth - 20 - el.offsetWidth))}px`, top: `${kind.under ? y : y - input.offsetHeight / 2}px` });
      },
      go(to) {
        b.at = to;
        b.was = input.value = kind.get(to);
        kind.shown?.();
        b.lay();
        if (!b.idle) { input.focus({ preventScroll: true }); input.select(); }
        follow();
      },
      /* Keeps what's typed, then goes on to another place, or closes. False when it can't be kept;
         on leaving, that's let go. */
      keep(to = null, leaving = false) {
        if (open !== b) return true;
        if (!still(b.at)) { shut(); return true; }
        const text = input.value.trim();
        if (text !== b.was && change(() => kind.put(b.at, text)) === false && !leaving) {
          el.classList.add('bad');
          say(kind.bad(text));
          input.select();
          return false;
        }
        if (to) b.go(to); else shut();
        return true;
      } };
    if (kind.class) el.classList.add(...kind.class.split(' '));
    el.append(...kind.build(b));
    b.key = (e) => {
      // Escape is done typing, as in other notation programs: what's there stays, if it can.
      const does = { Enter: () => b.keep(), Escape: () => b.keep(null, true), ...kind.keys(b, e) }[e.key];
      if (does && !e.isComposing) { e.preventDefault(); does(); }
    };
    input.addEventListener('keydown', (e) => { b.key(e); e.stopPropagation(); });
    input.addEventListener('focus', () => { if (b.idle) setTimeout(() => input.select()); b.idle = false; });
    input.addEventListener('input', () => el.classList.remove('bad'));
    input.addEventListener('blur', () => setTimeout(() => { if (!el.contains(document.activeElement) && document.hasFocus()) b.keep(null, true); }));
    area.append(el);
    b.go(at);
  }
  function shut() { const b = open; open = null; b?.el.remove(); }
  /* Is there still a place there? The music can be changed under a box, from another device. */
  const still = ({ m, t = 0, i, v: on = 0 }) => !!tune.measures[m] && t < T.cap(tune, m) && on < T.count(tune) && (i === undefined || (v < T.count(tune) && !!line().measures[m].ev[i]));

  /* ---- Chords ---- */

  const bar = (at, k) => (tune.measures[at.m + k] ? { m: at.m + k, t: 0 } : null);
  const beat = (b) => () => b.keep(T.nextBeat(tune, b.at));
  /* What fits there, the best first: one that's tapped is written and heard, and he can try the next. */
  const ideas = fitting();
  const chord = {
    name: 'Chord', attrs: { maxLength: 12, autocapitalize: 'characters' }, class: 'ns-chording',
    shown() {
      const b = open;
      choose(ideas, fits(tune, b.at).map((name) => [name, name, shown(name)]), T.chordAt(tune, b.at), (name) => { b.input.value = name; b.keep(b.at); hear(b.at.m); });
    },
    get: (at) => T.chordAt(tune, at),
    put: (at, text) => T.setChord(tune, at, text),
    bad: (text) => `${text} isn’t a chord I know`,
    where: (at) => { const b = page().boxes[at.m]; return [page().xAt(at.m, at.t) - 14, b.on[0].y - 3.4 * b.sp]; },
    keys: (b, e) => ({ ' ': beat(b), Tab: () => b.keep(bar(b.at, e.shiftKey ? -1 : 1)) }),
    build: (b) => [b.input, ideas, button('Next beat (Space)', '›', beat(b)), button('Next measure (Tab)', '»', () => b.keep(bar(b.at, 1)))],
  };

  /* ---- Text over a staff, and a section's name ---- */

  const text = {
    name: 'Text', attrs: { maxLength: 80, class: 'long' },
    get: (at) => F.textAt(tune, at),
    // Fine, or D.C. al Fine, is the sign for it, so it's played.
    put(at, said) {
      const jump = F.jumpFrom(said), sign = F.signFrom(said), M = tune.measures[at.m];
      if (jump && M.jump !== jump) F.putJump(tune, at.m, jump);
      if (sign) M.sign = sign;
      F.setText(tune, at, jump || sign ? '' : said);
    },
    where(at) { const p = page(), s = p.staff(T.line(tune, at.v), at.m); return [p.xAt(at.m, at.t) - 1.6 * s.sp, p.textY('text', at.m, at.t, at.v) ?? s.y - 5.4 * s.sp]; },
    keys: () => ({}), build: (b) => [b.input],
  };
  const section = {
    name: 'Section', attrs: { maxLength: 30, class: 'long' },
    get: (at) => tune.measures[at.m].sec || '',
    put: (at, said) => F.nameSection(tune, at.m, said),
    where(at) { const p = page(), b = p.boxes[at.m]; return [b.x, p.textY('section', at.m) ?? b.on[0].y - 7 * b.sp]; },
    keys: () => ({}), build: (b) => [b.input],
  };

  /* ---- Tuplets ----
     How many notes there are in the time of how many: 5, or 7:8. The number of the one that's there, tapped, takes it off again. */

  const many = fitting();
  const tuplet = {
    name: 'Tuplet', attrs: { maxLength: 5, inputMode: 'numeric', class: 'short' },
    shown() {
      const b = open, now = tuplets.at(b.at);
      b.input.placeholder = (now || [3, 2]).join(':');
      choose(many, tuplets.fits(b.at).map(([n, time]) => [n, `${n} in the time of ${time}`, n]), now?.[0], (n) => { b.input.value = n; b.keep(); });
    },
    get: () => '', put: tuplets.put, bad: (text) => `There can’t be ${text} here`,
    // A little over its number, clear of the notes.
    where(at) { const p = page(), s = p.staff(T.line(tune, at.v), at.m); return [p.xAt(at.m, at.t) - 1.6 * s.sp, (p.textY('tuplet', at.m, at.t, at.v) ?? s.y - 1.8 * s.sp) - 1.2 * s.sp]; },
    keys: () => ({}), build: (b) => [b.input, many],
  };

  /* ---- What the music says of itself: a clef, a key, a time signature, a tempo ----
     Pressed on where it is, for another one from there to the next change. */

  const pressed = (is, kind) => ({
    under: is !== 'tempo', keys: () => ({}), ...kind,
    // The one that was pressed on: the same can be at the end of a line, and at the beginning of the next.
    where(at) {
      const far = (w) => Math.hypot(w.x - at.x, w.y - at.y), all = page().signs(tune).filter((w) => w.is === is && w.m === at.m && w.t === at.t && w.v === at.v);
      const w = all.reduce((a, b) => (a && far(a) <= far(b) ? a : b), null);
      const { sp } = page().boxes[at.m];
      // A tempo's is on its number.
      return w && (is === 'tempo' ? [w.x2 - 3.4 * sp, (w.y + w.y2) / 2] : [w.x, w.low + sp]);
    },
  });
  const pick = (value) => { open.input.value = value; open.keep(); };
  const clefs = fitting(), modes = fitting(), tonics = fitting(), times = fitting();
  const clef = pressed('clef', {
    name: 'Clef', picks: true, class: 'ns-signs clefs',
    get: ({ v: on, m, t }) => T.clefAt(tune, on, m, t), put: ({ v: on, m, t }, k) => T.setClef(tune, k, on, { m, t }), bad: () => 'That goes too high or too low',
    shown: () => choose(clefs, Object.entries(T.CLEFS).filter(([k]) => k !== 'drums').map(([k, { name }]) => [k, T.clefName(k), name]), open.input.value, pick),
    build: () => [clefs],
  });
  /* What kind it is first, though nothing's changed till he picks the note it's on: those with sharps, then those with flats. */
  let mode = 'major';
  const key = pressed('key', {
    name: 'Key', picks: true, class: 'ns-signs keys',
    get({ m }) { mode = T.modeAt(tune, m); return `${T.keyAt(tune, m)} ${mode}`; },
    put({ m }, text) {
      const [k, is] = text.split(' '), set = () => T.setKey(tune, Number(k), is, m);
      if (m) set(); else retune(tune, set);
      anew();
    },
    shown() {
      choose(modes, Object.keys(T.MODES).map((is) => [is, is, is]), mode, (is) => { mode = is; key.shown(); });
      choose(tonics, [0, 1, 2, 3, 4, 5, 6, -1, -2, -3, -4, -5, -6].map((k) => [`${k} ${mode}`, T.keyName(k, mode), T.tonic(k, mode)]), open.input.value, pick);
    },
    build: () => [h('div', {}, modes), tonics],
  });
  const time = pressed('time', {
    name: 'Time signature', attrs: { maxLength: 5, class: 'short' }, class: 'ns-signs times',
    get: ({ m }) => T.timeAt(tune, m).join('/'),
    put({ m }, text) { const is = T.timeFrom(text); if (!is) return false; T.setTime(tune, is, m); anew(m); return true; },
    bad: (text) => `${text || 'That'} isn’t a time signature I know`,
    shown: () => choose(times, T.TIMES.map((x) => [x, x, x]), open.input.value, pick),
    build: (b) => [b.input, times],
  });
  const tempo = pressed('tempo', {
    name: 'Tempo', attrs: { maxLength: 3, inputMode: 'numeric', class: 'short' },
    get: ({ m }) => String(T.tempoAt(tune, m)),
    // With none it's as it was before.
    put({ m }, text) {
      const is = Math.round(text || (m ? T.tempoAt(tune, m - 1) : 100));
      if (!(is >= 20 && is <= 300)) return false;
      T.setTempo(tune, is, m);
      anew();
      return true;
    },
    bad: () => 'A tempo is from 20 to 300',
    build: (b) => [b.input],
  });

  /* ---- Words ----
     A syllable, as it's typed: "Su-" when its word goes on over the next note, "la_" when it's held. */

  let verse = 0, v = 0;
  const line = () => T.line(tune, v);
  const which = h('button', { type: 'button', title: 'Verse (↑ ↓)' });
  const on = (b, by = 1) => () => b.keep(K.sung(line(), b.at, by));
  /* Space goes on to the next note, and so do a hyphen and a line, which stay with the word. */
  function sign(b, x) {
    const text = b.input.value.trim().replace(/[-_]+$/, '');
    if (x !== ' ' && text) b.input.value = text + x;
    on(b)();
  }
  /* Another verse on the same note: around those there are, and one more. */
  function turn(b, by) {
    b.keep(b.at);
    const all = Math.min(8, K.verses(line()) + 1);
    verse = (verse + by + all) % all;
    b.go(b.at);
  }
  const words = {
    name: 'Words', attrs: { maxLength: 60 },
    get: (at) => { const w = K.wordAt(line(), at, verse); return w ? w.t + (w.to || '') : ''; },
    put: (at, text) => { const [, t, to] = /^(.*?)([-_]?)[-_]*$/.exec(text); K.word(line(), at, verse, t, to); },
    where: (at) => { const p = page(), { sp } = p.boxes[at.m]; return [p.xAt(at.m, T.starts(line().measures[at.m])[at.i]) - 1.8 * sp, p.wordsY(line(), at.m, verse) - 0.7 * sp]; },
    shown: () => { which.textContent = `${verse + 1}.`; which.setAttribute('aria-label', `Verse ${verse + 1}`); },
    keys: (b, e) => {
      const { value, selectionStart: from, selectionEnd: to } = b.input, all = !from && to === value.length;
      return { Tab: on(b, e.shiftKey ? -1 : 1), ArrowDown: () => turn(b, 1), ArrowUp: () => turn(b, -1), Backspace: value ? null : on(b, -1),
        // From either end of a word, to the note next to it.
        ...(e.shiftKey ? {} : { ArrowLeft: all || !to ? on(b, -1) : null, ArrowRight: all || from === value.length ? on(b) : null }) };
    },
    build(b) {
      verse = Math.min(verse, Math.max(0, K.verses(line()) - 1));
      which.onpointerdown = which.onmousedown = (e) => e.preventDefault();
      which.onclick = () => turn(b, 1);
      // As they go in rather than as keys, which an iPad's or a phone's own keyboard may not name.
      b.input.addEventListener('beforeinput', (e) => {
        if (![' ', '-', '_'].includes(e.data) || b.input.selectionEnd < b.input.value.length) return;
        e.preventDefault();
        sign(b, e.data);
      });
      // Whole lines of them at once go a syllable to a note.
      b.input.addEventListener('paste', (e) => {
        const text = e.clipboardData.getData('text').trim();
        if (!/[\s-]/.test(text)) return;
        e.preventDefault();
        let to = null;
        change(() => { to = K.words(line(), b.at, verse, text); });
        if (to) b.go(to); else shut();
      });
      return [which, b.input, button('The word goes on (-)', '-', () => sign(b, '-')), button('Next note (Space)', '›', on(b))];
    },
  };

  /* ---- Fingers ----
     Once there's one for each pitch it goes on to the next note by itself. */

  const fingers = {
    name: 'Fingers', attrs: { maxLength: 16, inputMode: 'numeric', class: 'short' },
    get: (at) => K.fingersAt(line(), at), put: (at, text) => K.finger(line(), at, text), bad: (text) => `${text} isn’t a finger`,
    // Clear of the note: over it, or under a left hand's.
    where(at) {
      const p = page(), L = line(), { x, box: s } = p.column(L, at), y = T.at(L, at).p.map((q) => p.yOf(s, q.n)), under = staves(tune)[staffOf(tune, v)].brace;
      return [x - 25, under ? Math.max(s.y + 4 * s.sp, ...y) + 1.2 * s.sp + 20 : Math.min(s.y, ...y) - 1.2 * s.sp - 20];
    },
    keys: (b, e) => ({ ' ': on(b), Tab: on(b, e.shiftKey ? -1 : 1), ArrowRight: on(b), ArrowLeft: on(b, -1), Backspace: b.input.value ? null : on(b, -1) }),
    build(b) {
      b.input.addEventListener('input', () => { if (K.fingers(b.input.value)?.length >= T.at(line(), b.at).p.length) on(b)(); });
      return [b.input, button('Next note (Space)', '›', on(b))];
    },
  };

  /* ---- Frets ----
     On one string of the tab. A fret is written as it's typed, and heard, and the next one is for the next
     note, unless he goes to another string of this one first. A 1 may be the start of 10 to 19, so what
     comes after it is part of it, till Space. On a fiddle it's a finger, which goes where the key has it. A / slides on
     to the next note, and a capital H or P hammers on or pulls off to it (a slur): the one that's there, or the next fret
     he types. With nothing on the string yet, it's slid up into. */

  let string = 1, said = '';
  let joining = null;         // what the next fret is joined to: { from (null when it's slid up into), how: 'slide' or 'slur', sign (shown after the fret when there's no note yet to join), done (it has been, but there may be more of the fret to come) }
  const lines = () => { const { tab, clef } = staves(tune)[staffOf(tune, v)]; return tab ? strings(tab, clef) : []; };
  const LENGTHS = { w: 192, h: 96, q: 48, e: 24, s: 12, t: 6 };
  /* The box where he is now, after something else he's done there. */
  function there(b) { said = ''; joining = null; b.go(pen.at); }
  /* The next note or rest, or the one before; not one that's only held on. */
  function along(b, by = 1) {
    const L = line(), all = T.chain(L, b.at), q = by > 0 ? pen.next || T.next(L, all.at(-1)) : T.prev(L, all[0]);
    if (q) pen.go(by > 0 ? q : T.chain(L, q)[0]);
    there(b);
  }
  function across(b, by) {
    const n = lines().length;
    string = (string - 1 + by + n) % n + 1;
    pen.stay(b.at);
    there(b);
  }
  function other(b, by = 1) {
    let to = null;
    change(() => { to = otherString(tune, v, b.at, string, by); return to !== null; });
    if (to) string = to; else say(b.input.value ? 'It’s only on this string' : 'There’s no note on that string');
    there(b);
  }
  function put(b, text, more, q) {
    const over = !T.isRest(T.at(line(), b.at));
    let w = null;
    change(() => { w = putFret(tune, v, b.at, string, text, pen.len(b.at), q); if (!w) return false; pen.wrote(w, !!text, over); if (text) joinTo(w.at); }, { join: more });
    if (!w) { b.el.classList.add('bad'); say(`${text} doesn’t go there`); return; }
    if (!text) joining = null;
    b.go(pen.at);
    said = text;
  }
  const waiting = () => joining && !joining.done && joining, last = (q) => T.chain(line(), q).at(-1);
  function wait(b, j) { joining = j; said = ''; b.input.value += j.sign; }
  /* To the note that's there, or off it; or when there isn't one it waits, and doesn't when he asks again. */
  function joinOn(b, how, sign) {
    const L = line(), to = pen.next || T.next(L, last(b.at)), on = b.input.value;
    if (waiting()?.sign) there(b);
    else if (on && to && change(() => T.into(T.at(L, b.at), T.at(L, to)).length > 0 && K[how](L, b.at, to, true)) !== false) {
      there(b);
      if (T.at(L, last(b.at))[how]) wait(b, { from: b.at, how, sign: '' });
    } else if (on || how === 'slide') wait(b, { from: on ? b.at : null, how, sign });
  }
  function joinTo(to) {
    const L = line();
    if (!joining) return;
    const { from, how } = joining;
    joining.done = true;
    if (!from) { if (!T.at(L, to).marks?.includes('scoop')) K.mark(L, to, to, 'scoop'); } else if (!T.at(L, last(from))[how]) K[how](L, from, to, true);
  }
  /* The next fret he types is for the next note, once there's one here, or this is to be joined to it. */
  function onward(b) {
    if (!waiting()) joining = null;
    const to = pen.next || (joining?.from && T.next(line(), last(b.at)));
    if (to) b.go(to);
  }
  const its = () => TABS[staves(tune)[staffOf(tune, v)].tab?.is] || {};
  /* A finger, or the one that's there moved (by), as place() has it. */
  function finger(b, x, by) {
    const to = x && place(lines()[string - 1], x, T.keyAt(tune, b.at.m), by);
    if (to) put(b, to.text, by !== undefined && !!said, to.q); else if (by === undefined) put(b, x);
  }
  function type(b, x) {
    if (its().fingers) {
      if (/\d/.test(x)) { onward(b); finger(b, x); } else finger(b, b.input.value, x === '+' ? 1 : -1);
      return;
    }
    const l = lines()[string - 1], more = (said || (x === '+' ? b.input.value : '')) + x;
    if (/^1\d$|\+$/.test(more) && l.from(more) !== null) { put(b, more, !!said); return; }
    onward(b);
    put(b, x);
  }
  const frets = {
    name: 'Fret', attrs: { maxLength: 3, inputMode: 'numeric' }, class: 'ns-frets',
    get: (at) => (lines().length ? fretAt(tune, v, at, string) : ''), put: () => {},
    where(at) {
      const s = page().staff(line(), at.m), ev = line().measures[at.m]?.ev;
      if (!s?.tab || !lines().length || !ev?.[at.i]) return null;
      const y = s.tab.y + (string - 1) * s.tab.gap;
      open.el.style.setProperty('--down', `${s.tab.y2 - y + 26}px`);
      return [page().xAt(at.m, T.starts({ ev })[at.i]) - 17, y];
    },
    keys(b, e) {
      const back = (step) => () => { step(); v = pen.v; there(b); }, undo = back(e.shiftKey ? pen.redo : pen.undo);
      if (e.ctrlKey || e.metaKey) return { ArrowUp: () => other(b, -1), ArrowDown: () => other(b), z: undo, Z: undo, y: back(pen.redo) };
      const off = () => (waiting()?.sign ? there(b) : put(b, ''));
      return { ArrowUp: () => across(b, -1), ArrowDown: () => across(b, 1), ArrowLeft: () => along(b, -1), ArrowRight: () => along(b), Tab: () => along(b, e.shiftKey ? -1 : 1),
        Backspace: b.input.value ? off : () => along(b, -1), Delete: off, ...(e.shiftKey ? { H: () => joinOn(b, 'slur', 'H'), P: () => joinOn(b, 'slur', 'P') } : {}) };
    },
    build(b) {
      said = '';
      const does = (x) => { const j = waiting(); if (LENGTHS[x]) pen.length(LENGTHS[x]); else pen[{ '[': 'shorter', ']': 'longer', '.': 'dot', ',': 'tie' }[x]]?.(); there(b); if (j) wait(b, j); };
      // As they go in, not as keys, as with words.
      b.input.addEventListener('beforeinput', (e) => {
        e.preventDefault();
        if (e.inputType.startsWith('delete')) { if (waiting()?.sign) there(b); else put(b, ''); return; }
        for (const x of (e.data || '').toLowerCase()) if (/[\d+]/.test(x) || (/[-−]/.test(x) && its().fingers)) type(b, x); else if (x === ' ') along(b); else if ('/\\'.includes(x)) joinOn(b, 'slide', '/'); else if (LENGTHS[x] || '[].,'.includes(x)) does(x);
      });
      return [b.input, h('span', {}, its().fingers ? button('Lower or higher (− +)', '±', () => finger(b, b.input.value, 0)) : its().frets && button('Half a fret more (+)', '+', () => type(b, '+')), button('Another string (Ctrl+↑ ↓)', '⇅', () => other(b)), button('Next note (Space)', '›', () => along(b)))];
    },
  };

  return {
    chord: (at, quiet) => start(chord, at, quiet), text: (at) => start(text, at), section: (at) => start(section, at), tuplet: (at, quiet) => start(tuplet, at, quiet),
    words(w, at, n = verse) { open?.keep(null, true); v = w; verse = n; start(words, at); },
    fingers(w, at) { open?.keep(null, true); v = w; start(fingers, at); },
    fret(w, at, s) { open?.keep(null, true); v = w; string = s; start(frets, at); },
    clef: (at) => start(clef, at), key: (at) => start(key, at), time: (at, quiet) => start(time, at, quiet), tempo: (at, quiet) => start(tempo, at, quiet),
    lay: () => open?.lay(), get el() { return open?.el; },
    /* He's gone on to something else: what's typed is kept, if it can be. */
    done() { open?.keep(null, true); },
    /* The box, while it's open with nothing typed in it yet. */
    get idle() {
      const b = open;
      return b?.idle ? { shut: () => b.keep(null, true), key: b.picks ? null : (e) => { b.idle = false; b.input.focus({ preventScroll: true }); b.input.select(); b.key(e); } } : null;
    },
  };
}
