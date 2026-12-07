/* Copy Cat's drums (Drums): Mookie plays a rhythm on his drum and the player plays it back on
   theirs; then he plays it again, a beat longer. A beat is du (one hit), du de (two, half a beat
   apart) or, past Easy, a rest.
   - Easy: one drum, du and du de. Medium: one drum, and rests. Hard: two drums, low and high.
   The player's hits are judged by their rhythm, counted from their first: each where it belongs,
   give or take TOLERANCE of a beat, at Mookie's speed or a little faster or slower (SCALE).
   Mookie's drums are drawn into his own drawing (rig.js's 200 x 222 units), in front of him, so
   his paws come down on them; the player's are buttons (pads()).
   Fixed markup only: nothing a player types goes in here. */

/* Each level's beats, its drums' sounds (from /assets/sounds/) and their colours. */
export const DRUM_LEVELS = {
  easy: { id: 'easy', name: 'Easy', beats: ['du', 'dude'], sounds: ['conga'], colors: ['#d2463c'] },
  medium: { id: 'medium', name: 'Medium', beats: ['du', 'dude', 'rest'], sounds: ['conga'], colors: ['#3d6fd1'] },
  hard: { id: 'hard', name: 'Hard', beats: ['du', 'dude', 'rest'], sounds: ['conga', 'bongo-high'], colors: ['#a34a28', '#d9a11e'] },
};

/* ms a beat, at Mookie's normal speed. */
export const DRUM_BEAT = 600;
export const TOLERANCE = 0.28;
export const SCALE = [0.8, 1.25];

/** The pattern a beat longer: a du or a du de, and now and then (past Easy) a rest before it.
    A pattern never starts or ends with a rest, nor has two in a row. A beat is { b, d }: d is
    the drum (0 low, 1 high) of each of its hits. */
export function grow(pattern, level, random = Math.random) {
  const L = DRUM_LEVELS[level];
  const two = L.sounds.length > 1;
  const drum = () => (two ? Math.floor(random() * 2) : 0);
  const next = [...pattern];
  if (L.beats.includes('rest') && next.length && next.at(-1).b !== 'rest' && random() < 0.3) next.push({ b: 'rest', d: [] });
  const b = random() < 0.5 ? 'du' : 'dude';
  next.push({ b, d: b === 'du' ? [drum()] : [drum(), drum()] });
  return next;
}

/** Each hit of a pattern, in order: { at (in beats, the first at 0), drum }. */
export function hits(pattern) {
  return pattern.flatMap((x, k) => (x.b === 'du' ? [{ at: k, drum: x.d[0] }]
    : x.b === 'dude' ? [{ at: k, drum: x.d[0] }, { at: k + 0.5, drum: x.d[1] }] : []));
}

/** Whether taps (ms) are the rhythm of want (hits()), at beat ms a beat: as many, and each
    where it belongs from the first, at the speed (within SCALE) that fits them best. */
export function judge(want, taps, beat) {
  if (taps.length !== want.length) return false;
  if (want.length < 2) return true;
  const r = taps.map((t) => (t - taps[0]) / beat);
  const e = want.map((h) => h.at - want[0].at);
  let num = 0;
  let den = 0;
  for (let k = 1; k < e.length; k++) {
    num += r[k] * e[k];
    den += e[k] * e[k];
  }
  const s = Math.max(SCALE[0], Math.min(SCALE[1], num / den));
  return e.every((x, k) => Math.abs(r[k] - s * x) <= TOLERANCE * s);
}

/* ---- Mookie's drums, drawn into his drawing ---- */

const INK = '#1c1c22';
const HEAD = '#f3e6c8';
const GOLD = '#e8b630';

/* One drum (Easy, Medium): a toy drum, in its level's colour, ropes zigzagging round it. */
const one = (c) => `<g class="cc-inst">
  <path d="M60 181 V213 A40 9 0 0 0 140 213 V181 Z" fill="${c}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
  <path d="M61 188 L71 206 L81 190 L91 208 L100 190.5 L109 208 L119 190 L129 206 L139 188" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M60 209 A40 9 0 0 0 140 209" fill="none" stroke="${GOLD}" stroke-width="5"/>
  <g class="cc-mk" data-i="0" style="--c:#ffe1a0"><ellipse class="cc-face" cx="100" cy="181" rx="40" ry="9.5" fill="${HEAD}" stroke="${INK}" stroke-width="2"/></g>
  <path d="M60 181 A40 9.5 0 0 0 140 181" fill="none" stroke="${GOLD}" stroke-width="4.5"/></g>`;

/* Two drums (Hard): bongos, the low one on the left. */
const TWO = `<g class="cc-inst">
  <path d="M60 213 L56 222 M80 213 L84 222 M124 212 L121 222 M144 212 L147 222" stroke="#3a2a1e" stroke-width="4" stroke-linecap="round"/>
  <path d="M94 192 H113" stroke="#5a3418" stroke-width="8"/>
  <path d="M40 184 L47 213 L91 213 L98 184 Z" fill="${DRUM_LEVELS.hard.colors[0]}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
  <path d="M43 198 H95" stroke="#6b2a12" stroke-width="3"/>
  <path d="M112 186 L117 212 L151 212 L156 186 Z" fill="${DRUM_LEVELS.hard.colors[1]}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
  <path d="M114 199 H154" stroke="#9c700c" stroke-width="3"/>
  <g class="cc-mk" data-i="0" style="--c:#ffc9a6"><ellipse class="cc-face" cx="69" cy="184" rx="29" ry="7.5" fill="${HEAD}" stroke="${INK}" stroke-width="2"/></g>
  <g class="cc-mk" data-i="1" style="--c:#fff0a8"><ellipse class="cc-face" cx="134" cy="186" rx="22" ry="6" fill="${HEAD}" stroke="${INK}" stroke-width="2"/></g></g>`;

/** Mookie's drums for a level, for copy-cat.js's stage: what's drawn, where his paw comes down
    for the nth hit on drum i (one drum: left paw, then right), each drum's colour, how high the
    other paw waits, and the paw bounces back up after a hit. */
export function drumLook(L) {
  const two = L.sounds.length > 1;
  return {
    draw: () => ({ front: two ? TWO : one(L.colors[0]), back: '' }),
    point: (i, n = 0) => (two ? (i ? { x: 131, y: 186, left: false } : { x: 72, y: 184, left: true })
      : n % 2 ? { x: 116, y: 182, left: false } : { x: 84, y: 182, left: true }),
    color: (i) => L.colors[i] || L.colors[0],
    lift: 62,
    bounce: true,
  };
}

/** The drums alone, for the level cards (viewBox to fit). */
export const drumPic = (L) => `<svg viewBox="34 168 132 56" aria-hidden="true">${drumLook(L).draw().front}</svg>`;

/* ---- The player's drums ---- */

/** A button for each drum: { el, pads, press(i), show(i) }. onPress(i, event). */
export function pads(L, onPress) {
  const two = L.sounds.length > 1;
  const box = document.createElement('div');
  box.className = `cc-pads${two ? ' two' : ''}`;
  const names = two ? ['Low drum', 'High drum'] : ['Drum'];
  const list = names.map((name, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cc-pad';
    b.dataset.i = String(i);
    b.setAttribute('aria-label', name);
    b.style.setProperty('--rim', L.colors[i]);
    const head = document.createElement('i');
    head.className = 'cc-head';
    b.append(head);
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      onPress(i, e);
    });
    // A tap from a screen reader or the keyboard's own Enter comes as a click with no pointer.
    b.addEventListener('click', (e) => { if (e.detail === 0) onPress(i, e); });
    box.append(b);
    return b;
  });
  const timers = new Map();
  return {
    el: box,
    pads: list,
    /** A drum bounces and ripples, as it's hit. */
    press(i) {
      const b = list[i];
      if (!b) return;
      b.classList.remove('down');
      void b.offsetWidth;
      b.classList.add('down');
      clearTimeout(timers.get(i));
      timers.set(i, setTimeout(() => b.classList.remove('down'), 380));
    },
    /** A pulsing ring on the drum that was right. */
    show(i) {
      const b = list[i];
      if (!b) return;
      b.classList.remove('right');
      void b.offsetWidth;
      b.classList.add('right');
      setTimeout(() => b.classList.remove('right'), 1400);
    },
  };
}
