/* Phone Call, do re mi only. Mookie on the phone with Bindi or Rusty (they take turns), split
   screen: his room on the left, theirs on the right, the telephone pole between them, and the
   phone line overhead. One of five eras takes turns (THEMES), both rooms to match: the 1950s
   (pastel rotary phones), the 1970s (avocado and harvest gold, wood panelling), the 1980s (a
   banana phone and a hamburger phone, real photos), a snowy cabin, and a space station.
   The call: the friend sings it down the phone. Each note runs along the line as a spark and
   lands as a bird on its own wire, one wire per note of the unit (low to high), one bird across
   per note, so the birds on the wires are the tune.
   The response: Mookie sings it back into the phone, or plays it on the phone's keys (Play It,
   a key per note in its colour, touch-tone beeps). Each of his notes runs along the line from
   his side to its bird: gold on time, silver close, red way off (the bird gets ruffled); a note
   on the wrong wire crackles with static there. The friend nods along, or holds the phone away
   from their ear.
   The line parties as the combo grows: sparrows along the wires; string lights on the wires;
   a big pigeon on Mookie's roof that head-bobs to the beat; and at the top it's a party line: a
   goat and a hen pick up too, at the windows, and chime in.
   Win (random, never twice running): they sing it together in harmony; "You hang up first!"
   "No, you!"; a fish comes down the line and out of his phone; the friend bursts through both
   walls for a hug, phone and all; purring down the line; a kiss down the line. Every one ends
   with both of them hanging up happy.
   Miss: static frazzles fur and feathers; a crossed line, and a goat climbs the pole with its own
   phone and chews the line in two; tangled up in the cords; the friend hangs up first and it's
   the dial tone; wrong number, a bulldog answers; put on hold forever (hold music, cobwebs, a
   beard). Every one ends with both of them slamming the phone down, mad.
   Boss: The Prank Caller, Rusty in disguise (a fedora, nose-and-mustache glasses, a mustache)
   in a phone booth at night. He sings the call himself. Each hit pulls a piece of the disguise
   off; a miss and he blows a raspberry down the line and Mookie's fur poofs. Beat him and he's
   caught red-faced, they both laugh and hang up happy, and his disguise glasses come down the
   line onto Mookie; lose and a cream pie comes out of Mookie's phone.
   Any unit's notes: the wires and the phone's keys come from the unit's tones (make's tones,
   MTONES by default), and the birds across from its longest tune.
   The photos are public domain (US government photos) and CC0 (props/CREDITS.txt). Fixed
   markup only: nothing a learner types goes in here (call syllables are do, re, mi). */

import { rigMookie } from './rig.js';
import { rigCat } from './cats.js';
import { toon, croon } from './sound.js';
import { gagDeck } from './gags.js';
import { callBubble } from './speech.js';
import { toneColor } from './tune.js';
import { MTONES, patternsFor, byId } from './steps.js';
import { TONES } from '/assets/patterns/patterns.js';
import { diatonic } from './scene-night.js';

const NS = 'http://www.w3.org/2000/svg';
function h(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
}
function bump(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}
/* An svg element from fixed markup. */
function svgEl(markup) {
  const s = document.createElementNS(NS, 'svg');
  s.innerHTML = markup; // fixed markup
  return s.firstElementChild;
}
const later = (ms, fn) => setTimeout(fn, ms);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const f1 = (v) => v.toFixed(1);
const INK = '#17171b';
// Reduced motion: the line keeps still between the big moments.
const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const GAGS = {
  win: { duet: 'They sing it together in harmony', bye: 'You hang up first, no YOU hang up first', fish: 'A fish comes down the line', burst: 'Bursts through the wall for a hug', purr: 'Purring down the line', kiss: 'A kiss down the line' },
  fail: { zap: 'Static frazzles fur and feathers', goat: 'Crossed line, a goat butts in', tangle: 'Tangled up in the cords', dialtone: 'Hung up on, the dial tone', wrong: 'Wrong number, a bulldog answers', hold: 'Put on hold forever' },
};
const winGag = gagDeck(['duet', 'duet', 'bye', 'fish', 'burst', 'purr', 'kiss'], () => phoneCall.gagsOn?.win);
const failGag = gagDeck(['zap', 'zap', 'goat', 'tangle', 'dialtone', 'wrong', 'hold'], () => phoneCall.gagsOn?.fail);

/* Five eras, one per game in turn: the rooms, the phones and the sky change together
   (scene-phone.css, [data-theme]). The friend takes turns too. The game makes each scene off
   the stage first, then for real: only the real one moves either on. */
export const THEMES = ['pastel', 'groovy', 'neon', 'snowy', 'space'];
export const FRIENDS = ['bindi', 'rusty'];
let themeAt = Math.floor(Math.random() * THEMES.length);
let friendAt = Math.floor(Math.random() * FRIENDS.length);

/* The birds across: the unit's longest tune (3 for do re mi), at least 3. */
function longestTune() {
  let n = 3;
  try {
    for (const id of patternsFor('any', 'tonal')) n = Math.max(n, byId(id)?.tones?.length || 0);
  } catch { /* the default */ }
  return Math.min(n, 8);
}

/* ---------------- photos ---------------- */

const PHOTOS = { banana: 'banana', bun: 'burger-bun', burger: 'burger-base', goat: 'goat', dog: 'bulldog', pigeon: 'pigeon', hen: 'hen', fish: 'tarpon' };
const photoUrl = (name) => new URL(`./props/${PHOTOS[name]}.webp`, import.meta.url).href;
let preloaded = false;
function preload() {
  if (preloaded) return;
  preloaded = true;
  Object.keys(PHOTOS).forEach((n) => { const i = new Image(); i.src = photoUrl(n); });
}
function photo(name, cls = '') {
  const i = document.createElement('img');
  i.src = photoUrl(name);
  i.alt = '';
  i.draggable = false;
  i.className = `ms-photo ${cls}`;
  return i;
}

/* ---------------- drawings ---------------- */

/* A handset, upright, its middle at 0 0: the earpiece up, the mouthpiece down, both cups facing
   +x (the cat's face). Kinds: classic (the era's colours, scene-phone.css), space, pay (the
   booth's), and the 1980s novelty phones as photos: a banana, and a hamburger's top bun. */
function handset(kind) {
  if (kind === 'banana' || kind === 'bun') {
    const [w, ht] = kind === 'banana' ? [36, 68] : [32, 61];
    return `<image href="${photoUrl(kind)}" x="${-w / 2 + 2}" y="${-ht / 2}" width="${w}" height="${ht}" preserveAspectRatio="xMidYMid meet"/>`;
  }
  if (kind === 'space') {
    return `<path class="pc-hs1" d="M-1 -33 Q11 -33 13 -21 L13 21 Q11 33 -1 33 Q-9 31 -9 21 L-9 -21 Q-9 -31 -1 -33 Z" stroke="${INK}" stroke-width="1.4"/>
      <path d="M-5 -31 L-13 -45" stroke="#9aa6b8" stroke-width="2" stroke-linecap="round"/><circle cx="-13" cy="-46" r="2.6" class="pc-glow"/>
      <rect class="pc-glow" x="9" y="-27" width="2.8" height="11" rx="1.4"/><rect class="pc-glow" x="9" y="16" width="2.8" height="11" rx="1.4"/>
      <path d="M-5 -16 V16" stroke="#fff" stroke-opacity=".6" stroke-width="2.2" stroke-linecap="round"/>`;
  }
  return `<path class="pc-hs1" d="M-1 -29 C-13 -14 -13 14 -1 29 L6 27 C-4 12 -4 -12 6 -27 Z" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>
    <path class="pc-hs1" d="M-5 -34 Q6 -39 15 -31 Q20 -25 16 -18 Q8 -13 0 -18 Q-8 -25 -5 -34 Z" stroke="${INK}" stroke-width="1.4"/>
    <path class="pc-hs1" d="M-5 34 Q6 39 15 31 Q20 25 16 18 Q8 13 0 18 Q-8 25 -5 34 Z" stroke="${INK}" stroke-width="1.4"/>
    <ellipse class="pc-hs2" cx="14.5" cy="-25.5" rx="3" ry="5.6"/><ellipse class="pc-hs2" cx="14.5" cy="25.5" rx="3" ry="5.6"/>
    <path d="M-7 -12 Q-9 0 -7 12" stroke="#fff" stroke-opacity=".38" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
}
const kindOf = (theme, who) => (theme === 'neon' ? (who === 'mookie' ? 'banana' : 'bun') : theme === 'space' ? 'space' : 'classic');

/* Where a handset sits in a paw at the hold angle, in the paw's own frame (rig.js and cats.js
   draw a paw turned along its arm): from the handset's middle and its tilt in the cat's drawing. */
function inPaw({ sx, sy, L, angle, turn }, [cx, cy], tilt) {
  const rad = (angle * Math.PI) / 180;
  const tx = sx - Math.sin(rad) * L;
  const ty = sy + Math.cos(rad) * L;
  const rot = (Math.atan2(ty - sy, tx - sx) * 180) / Math.PI - 90 + turn;
  const r = (-rot * Math.PI) / 180;
  const dx = cx - tx;
  const dy = cy - ty;
  return `translate(${f1(dx * Math.cos(r) - dy * Math.sin(r))} ${f1(dx * Math.sin(r) + dy * Math.cos(r))}) rotate(${f1(tilt - rot)})`;
}
// Mookie holds his in his left paw (on the viewer's left), at his cheek; the friend in the right.
export const HOLD = { mookie: 145, friend: -145 };
const HS_MOOKIE = inPaw({ sx: 77, sy: 130, L: 54, angle: HOLD.mookie, turn: 180 }, [54, 83], -12);
const hsFriend = (kind) => `${inPaw({ sx: 121, sy: 128, L: 64, angle: HOLD.friend, turn: 0 }, [kind === 'rusty' ? 151 : 148, 83], 12)} scale(-1 1)`;

/* Mookie's phone, drawn into his own drawing (rig.js, 200 x 222) on his lap, in front of his
   body and behind his arms: for singing, the era's desk phone with its dial; for Play It,
   a key per note of the unit, low on the left, in the notes' colours, numbered like a
   phone's. Its handset rests on the cradle when he hangs up. */
const KEYS_X0 = 54;
const KEYS_X1 = 146;
const keyX = (k, n) => KEYS_X0 + ((k + 0.5) * (KEYS_X1 - KEYS_X0)) / n;
function mookieBase(act, unit, theme) {
  const kind = kindOf(theme, 'mookie');
  const rest = `<g class="pc-cradle" transform="translate(100 ${act === 'keys' ? 163 : 165}) rotate(90)">${handset(kind)}</g>`;
  if (act === 'keys') {
    const n = unit.length;
    const w = (KEYS_X1 - KEYS_X0) / n;
    const keys = unit.map((t, k) => {
      const x = KEYS_X0 + k * w;
      return `<g class="pc-key" data-k="${k}"><rect x="${f1(x + 1.2)}" y="182" width="${f1(w - 2.4)}" height="20" rx="4" fill="${toneColor(t)}" stroke="${INK}" stroke-width="1.4"/>
        <rect x="${f1(x + 3.4)}" y="184.4" width="${f1(Math.max(1.4, w * 0.18))}" height="13" rx="1.4" fill="#fff" opacity=".4"/>
        ${n <= 9 ? `<text x="${f1(x + w / 2)}" y="197.5" text-anchor="middle" font-size="11" font-weight="700" fill="${INK}" opacity=".7">${k + 1}</text>` : ''}</g>`;
    }).join('');
    return `<g class="pc-act pc-base pc-keys">
      <path class="pc-b1" d="M40 214 L47 173 Q100 162 153 173 L160 214 Z" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
      <path class="pc-b2" d="M44 210 H156 L157 216 Q100 221 43 216 Z"/>
      <path class="pc-b2" d="M64 172 L61 163 H75 L73 172 Z M136 172 L139 163 H125 L127 172 Z" stroke="${INK}" stroke-width="1.2"/>
      <rect x="50" y="179" width="100" height="26" rx="6" fill="#00000030"/>
      ${keys}${rest}</g>`;
  }
  const holes = Array.from({ length: 10 }, (_, k) => {
    const a = ((k * 28 + 200) * Math.PI) / 180;
    return `<circle cx="${f1(100 + Math.cos(a) * 9.6)}" cy="${f1(193 + Math.sin(a) * 9.6)}" r="2.6" fill="#fffaf0" stroke="${INK}" stroke-width=".8"/>`;
  }).join('');
  const face = kind === 'space'
    ? `<rect class="pc-screen" x="80" y="181" width="40" height="22" rx="4"/><path class="pc-glow" d="M86 195 l4 -6 4 4 4 -8 4 10 4 -4 4 2" fill="none" stroke-width="1.6"/>`
    : `<g class="pc-dial"><circle cx="100" cy="193" r="14" class="pc-b3" stroke="${INK}" stroke-width="1.4"/>${holes}<circle cx="100" cy="193" r="4.5" class="pc-b2" stroke="${INK}" stroke-width="1"/></g>`;
  return `<g class="pc-act pc-base pc-sing">
    <path class="pc-b1" d="M56 214 L64 176 Q100 166 136 176 L144 214 Z" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <path class="pc-b2" d="M59 210 H141 L142 216 Q100 221 58 216 Z"/>
    <path class="pc-b2" d="M71 176 L68 167 H82 L80 176 Z M129 176 L132 167 H118 L120 176 Z" stroke="${INK}" stroke-width="1.2"/>
    ${face}${rest}</g>`;
}
// Where Mookie's cord goes into his phone (his drawing's units).
const PLUG = { sing: [60, 200], keys: [44, 199] };

/* The friend's phone on the side table (100 x 64; the cord plugs in at its left). In the 1980s
   it's a hamburger: the bottom half is the phone, the top bun is the handset. */
function friendBase(theme) {
  const kind = kindOf(theme, 'friend');
  if (kind === 'bun') {
    return `<svg viewBox="0 0 100 64" aria-hidden="true"><image href="${photoUrl('burger')}" x="8" y="22" width="84" height="40" preserveAspectRatio="xMidYMax meet"/>
      <g class="pc-cradle" transform="translate(50 18) rotate(90)">${handset('bun')}</g></svg>`;
  }
  const face = kind === 'space'
    ? `<rect class="pc-screen" x="36" y="32" width="28" height="18" rx="3"/><path class="pc-glow" d="M40 43 l3 -5 3 3 3 -6 3 8 3 -3 3 1" fill="none" stroke-width="1.4"/>`
    : `<g class="pc-dial"><circle cx="50" cy="41" r="12" class="pc-b3" stroke="${INK}" stroke-width="1.3"/>${Array.from({ length: 10 }, (_, k) => {
      const a = ((k * 28 + 200) * Math.PI) / 180;
      return `<circle cx="${f1(50 + Math.cos(a) * 8.2)}" cy="${f1(41 + Math.sin(a) * 8.2)}" r="2.2" fill="#fffaf0" stroke="${INK}" stroke-width=".7"/>`;
    }).join('')}<circle cx="50" cy="41" r="3.8" class="pc-b2" stroke="${INK}" stroke-width=".9"/></g>`;
  return `<svg viewBox="0 0 100 64" aria-hidden="true">
    <path class="pc-b1" d="M10 62 L18 24 Q50 14 82 24 L90 62 Z" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <path class="pc-b2" d="M24 24 L21 15 H35 L33 24 Z M76 24 L79 15 H65 L67 24 Z" stroke="${INK}" stroke-width="1.2"/>
    ${face}<g class="pc-cradle" transform="translate(50 14) rotate(90)">${handset(kind)}</g></svg>`;
}

/* The payphone in the booth (the boss's phone): 60 x 90, the cord out of its bottom left. */
const PAYPHONE = `<svg viewBox="0 0 60 90" aria-hidden="true">
  <rect x="6" y="4" width="48" height="82" rx="6" fill="#9aa3ad" stroke="${INK}" stroke-width="2"/>
  <rect x="12" y="10" width="36" height="14" rx="2" fill="#2b3a2e" stroke="${INK}" stroke-width="1.2"/>
  <path d="M15 17 H44" stroke="#7dff9a" stroke-width="2" stroke-dasharray="3 2" opacity=".7"/>
  ${Array.from({ length: 12 }, (_, k) => `<rect x="${16 + (k % 3) * 10}" y="${30 + Math.floor(k / 3) * 9}" width="7" height="6" rx="1.5" fill="#e9ecef" stroke="${INK}" stroke-width=".8"/>`).join('')}
  <rect x="42" y="70" width="8" height="10" rx="1" fill="#3b4148"/><path d="M46 72 V78" stroke="#c9ced8" stroke-width="1.4"/>
  <path d="M6 36 H2 V58 H6" fill="none" stroke="${INK}" stroke-width="2.4"/></svg>`;

/* A bird on the wire, front view (40 x 40, feet at 20 39): its body in its note's colour. Its
   beak opens to sing; frazzled, its feathers stand up and its eyes go to crosses. */
const BIRD = `<svg viewBox="0 0 40 40" aria-hidden="true">
  <g class="pc-bd">
    <path d="M27 27 L38 31 L35 23 Z" class="pc-c2" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"/>
    <path class="pc-frz" d="M20 9 L23 12 L27 10 L28 14 L33 14 L32 18 L36 21 L33 24 L35 29 L30 30 L29 35 L24 33 L20 37 L16 33 L11 35 L10 30 L5 29 L7 24 L4 21 L8 18 L7 14 L12 14 L13 10 L17 12 Z" class="pc-c1" stroke="${INK}" stroke-width="1.1"/>
    <ellipse cx="20" cy="24" rx="13" ry="12.5" class="pc-c1" stroke="${INK}" stroke-width="1.4"/>
    <ellipse cx="20" cy="28.5" rx="7.5" ry="6.5" fill="#fff" opacity=".42"/>
    <path class="pc-wl pc-c2" d="M8 21 Q1 27 7 34 Q12 31 12.5 25 Z" stroke="${INK}" stroke-width="1.1"/>
    <path class="pc-wr pc-c2" d="M32 21 Q39 27 33 34 Q28 31 27.5 25 Z" stroke="${INK}" stroke-width="1.1"/>
    <path d="M17.5 12 Q19 6 21 11 Q22.5 7 23.5 12" fill="none" stroke="${INK}" stroke-width="1.2" stroke-linecap="round"/>
    <g class="pc-eyes"><circle cx="15.3" cy="19.5" r="3.7" fill="#fff" stroke="${INK}" stroke-width=".9"/><circle cx="24.7" cy="19.5" r="3.7" fill="#fff" stroke="${INK}" stroke-width=".9"/>
      <circle class="pc-pup" cx="15.8" cy="20" r="1.8" fill="${INK}"/><circle class="pc-pup" cx="24.2" cy="20" r="1.8" fill="${INK}"/></g>
    <g class="pc-xeyes" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"><path d="M13 17.5 L17.5 21.5 M17.5 17.5 L13 21.5 M22.5 17.5 L27 21.5 M27 17.5 L22.5 21.5"/></g>
    <path class="pc-beak" d="M17.3 23 H22.7 L20 27.2 Z" fill="#f29a3c" stroke="#a85a14" stroke-width=".8" stroke-linejoin="round"/>
    <path class="pc-beak-open" d="M17 22.3 H23 L20 24.6 Z M17.6 25.3 H22.4 L20 29.4 Z" fill="#f29a3c" stroke="#a85a14" stroke-width=".8" stroke-linejoin="round"/>
    <path class="pc-soot" d="M9 27 q4 -3 7 1 q3 -4 7 0 q3 -3 7 1" fill="none" stroke="#2b2b2f" stroke-width="2.2" stroke-linecap="round" opacity=".55"/>
  </g>
  <path d="M15.5 35.5 V39.5 M24.5 35.5 V39.5 M13.5 39.5 H17.5 M22.5 39.5 H26.5" stroke="#a85a14" stroke-width="1.5" stroke-linecap="round"/></svg>`;

/* A darker shade of a colour, for wings and tails. */
function shade(hex, k = 0.72) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * k));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/* A little handset for the photo animals on the party line and the crossed line (40 x 70). */
const MINI = `<svg viewBox="-20 -36 40 72" aria-hidden="true"><g class="pc-mini">${handset('classic')}</g></svg>`;

/* The Prank Caller's disguise, drawn into Rusty's drawing (cats.js, 200 x 222): a fedora, the
   nose-and-mustache glasses, and the mustache on its own, each a layer that can come off. */
// A pale rim round the black bits, so the disguise shows up on a black cat too.
const RIM = '#f6efe2';
const FEDORA = `<g class="pc-dg pc-fedora"><path d="M30 44 Q100 26 170 44 Q160 52 100 50 Q40 52 30 44 Z" fill="#4b3f35" stroke="${INK}" stroke-width="1.8"/>
  <path d="M58 44 Q56 8 100 4 Q144 8 142 44 Q100 36 58 44 Z" fill="#5e5044" stroke="${INK}" stroke-width="1.8"/>
  <path d="M58 40 Q100 31 142 40 L142 46 Q100 38 58 46 Z" fill="#2b2420"/><path d="M84 8 Q100 18 116 8" stroke="#3b3129" stroke-width="2.4" fill="none"/></g>`;
const GLASSES = `<g class="pc-dg pc-specs"><g stroke="${RIM}" fill="none" stroke-linecap="round"><path d="M64 62 Q81 54 97 62 M103 62 Q119 54 136 62" stroke-width="9"/>
  <circle cx="81" cy="79" r="13.5" stroke-width="7.2"/><circle cx="119" cy="79" r="13.5" stroke-width="7.2"/><path d="M94.5 78 Q100 74 105.5 78" stroke-width="6.4"/></g>
  <path d="M64 62 Q81 54 97 62 M103 62 Q119 54 136 62" stroke="#141416" stroke-width="5.5" fill="none" stroke-linecap="round"/>
  <circle cx="81" cy="79" r="13.5" fill="#ffffff" fill-opacity=".14" stroke="#141416" stroke-width="3.6"/><circle cx="119" cy="79" r="13.5" fill="#ffffff" fill-opacity=".14" stroke="#141416" stroke-width="3.6"/>
  <path d="M94.5 78 Q100 74 105.5 78" stroke="#141416" stroke-width="3" fill="none"/>
  <ellipse cx="100" cy="96" rx="9.5" ry="11.5" fill="#f2a38f" stroke="#a65a48" stroke-width="1.4"/><ellipse cx="97" cy="91" rx="3" ry="4" fill="#fff" opacity=".5"/></g>`;
const STACHE = `<g class="pc-dg pc-stache"><path d="M100 104 Q90 99 80 103 Q72 107 68 103 Q70 113 82 112 Q93 111 100 107 Q107 111 118 112 Q130 113 132 103 Q128 107 120 103 Q110 99 100 104 Z" fill="#141416" stroke="${RIM}" stroke-width="4" paint-order="stroke"/></g>`;
const CHEEKS = `<g class="pc-cheeks" fill="#ff5a6e" opacity=".55"><ellipse cx="66" cy="96" rx="11" ry="6"/><ellipse cx="134" cy="96" rx="11" ry="6"/></g>`;
/* The same glasses on their own, flying down the line to Mookie (a prize: 80 x 50), and on his
   face (his eyes are a little higher than Rusty's). */
const SPECS_ONLY = `${GLASSES.replace('pc-dg pc-specs', 'pc-specs-only')}${STACHE.replace('pc-dg pc-stache', 'pc-stache-only')}`;
const SPECS = `<svg viewBox="58 52 84 60" aria-hidden="true">${SPECS_ONLY}</svg>`;
const WORN = `<g class="pc-worn" transform="translate(0 -4)">${SPECS_ONLY}</g>`;
/* A long grey beard, for being on hold forever (Mookie's drawing; it grows down from his chin). */
const BEARD = `<g class="pc-beard"><path d="M76 100 Q100 116 124 100 Q130 128 116 150 Q108 162 100 176 Q92 162 84 150 Q70 128 76 100 Z" fill="#e4e4ea" stroke="#9a9aa6" stroke-width="1.6"/>
  <path d="M88 116 Q90 136 96 150 M100 118 V160 M112 116 Q110 136 104 150 M80 112 Q82 126 88 136 M120 112 Q118 126 112 136" stroke="#b4b4be" stroke-width="1.3" fill="none" stroke-linecap="round"/></g>`;
/* A cat-shaped hole in a wall, arms out (40 x 60), the friend's way through. */
const HOLE = `<svg viewBox="0 0 40 60" aria-hidden="true"><path d="M13 4 L17 12 Q20 11 23 12 L27 4 L29 15 Q32 19 31 24 L39 18 L38 25 L31 31 Q33 40 31 48 L34 58 H25 L22 50 Q20 51 18 50 L15 58 H6 L9 48 Q7 40 9 31 L2 25 L1 18 L9 24 Q8 19 11 15 Z" class="pc-hole-in" stroke="#3a2a1d" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M5 9 l3 2 M35 9 l-3 2 M2 40 l3 -1 M38 40 l-3 -1 M8 56 l-3 2 M32 56 l3 2" stroke="#3a2a1d" stroke-width="1.4" stroke-linecap="round"/></svg>`;

/* Lips, for the kiss down the line (60 x 40), and the lipstick mark it leaves. */
const LIPS = `<svg viewBox="0 0 60 40" aria-hidden="true"><path d="M4 20 Q14 6 24 10 Q30 12 30 15 Q30 12 36 10 Q46 6 56 20 Q44 36 30 36 Q16 36 4 20 Z" fill="#e8304f" stroke="#8c0f26" stroke-width="2" stroke-linejoin="round"/>
  <path d="M8 20 Q20 18 30 22 Q40 18 52 20" stroke="#8c0f26" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M14 13 Q20 10 25 13" stroke="#fff" stroke-width="2" opacity=".55" fill="none" stroke-linecap="round"/></svg>`;
/* A cream pie (70 x 44). */
const PIE = `<svg viewBox="0 0 70 44" aria-hidden="true"><path d="M5 26 L11 40 Q35 46 59 40 L65 26 Z" fill="#d39a52" stroke="#7a4f1e" stroke-width="2" stroke-linejoin="round"/>
  <path d="M8 31 L62 31" stroke="#a8722f" stroke-width="2" stroke-dasharray="4 3"/>
  <path d="M3 26 Q2 14 14 14 Q14 4 26 7 Q32 -1 42 6 Q54 2 56 13 Q68 13 67 26 Z" fill="#fffaf0" stroke="#c9bfae" stroke-width="2"/>
  <circle cx="35" cy="6" r="5" fill="#d9304f" stroke="#8c0f26" stroke-width="1.4"/><path d="M35 1 Q38 -4 42 -3" stroke="#3a7a2a" stroke-width="1.6" fill="none"/></svg>`;
/* A splat of cream on a face (80 x 60). */
const SPLAT = `<svg viewBox="0 0 80 60" aria-hidden="true"><path d="M40 4 Q48 14 56 6 Q58 18 72 14 Q66 26 78 32 Q64 36 70 50 Q56 44 50 58 Q42 46 32 56 Q30 44 14 50 Q20 38 4 32 Q16 26 8 14 Q22 18 24 6 Q32 14 40 4 Z" fill="#fffaf0" stroke="#d9cfbd" stroke-width="2"/>
  <circle cx="44" cy="22" r="6" fill="#d9304f" stroke="#8c0f26" stroke-width="1.4"/><path d="M26 38 Q30 44 26 52 M54 40 Q52 46 56 54" stroke="#fffaf0" stroke-width="5" stroke-linecap="round"/></svg>`;
/* Cross eyes peeking out through the cream (the cats' own drawing). */
const PEEK = `<g class="pc-peek">${[[82, 1], [118, -1]].map(([x, s]) => `<g transform="translate(${x} 78)"><ellipse rx="7.5" ry="6.5" fill="#fff" stroke="#c9bfae" stroke-width="1.4"/>
  <circle r="3" fill="#141416"/><path d="M${-9 * s} -11 L${7 * s} -5" stroke="#141416" stroke-width="3" stroke-linecap="round"/></g>`).join('')}</g>`;
/* A zigzag bolt of static (stage px, drawn per use). */
function bolt(w, ht, n = 6) {
  let d = `M0 ${f1(ht / 2)}`;
  for (let k = 1; k <= n; k++) d += ` L${f1((w * k) / n)} ${f1(k === n ? ht / 2 : ht / 2 + (k % 2 ? -1 : 1) * rnd(0.2, 0.5) * ht)}`;
  return `<svg viewBox="0 0 ${f1(w)} ${f1(ht)}" aria-hidden="true"><path d="${d}" fill="none" stroke="#fff6a8" stroke-width="3" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#ffd23a" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
}
/* The cartoon x-ray (the cats' own 200 x 222 drawing): a skull with ears, ribs, a spine, a
   pelvis, leg and foot bones, toe bones in the paws, a bony tail. Its groups copy the drawing's
   moving parts every frame (xray() in the scene). k: 'r' for Mookie, 'k' for Bindi and Rusty. */
function xrayBones(k, balls = 0) {
  const knob = (x, y, r = 3.2) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
  const sh = k === 'r' ? [[77, 130], [123, 130]] : [[79, 128], [121, 128]];
  const ribs = [0, 1, 2, 3].map((n) => {
    const y = 128 + n * 11;
    const w = 31 - n * 4;
    return `<path d="M100 ${y} C${f1(100 - w * 0.7)} ${y - 7} ${100 - w} ${y} ${100 - w + 3} ${y + 10} M100 ${y} C${f1(100 + w * 0.7)} ${y - 7} ${100 + w} ${y} ${100 + w - 3} ${y + 10}"/>`;
  }).join('');
  const toes = `<circle cx="-5" cy="-3" r="2.5"/><circle cx="0" cy="-5.6" r="2.5"/><circle cx="5" cy="-3" r="2.5"/><ellipse cx="0" cy="2.2" rx="4.4" ry="3.2"/>`;
  return `<g class="x-root">
  ${k === 'r' ? '<path class="x-tail" d=""/>' : `<g class="x-balls">${'<circle class="x-ball" r="0"/>'.repeat(balls)}</g>`}
  <g class="x-body">
    ${Array.from({ length: 8 }, (_, n) => `<rect x="95.5" y="${114 + n * 9}" width="9" height="6.5" rx="3"/>`).join('')}
    <g class="x-ribs">${ribs}</g>
    <path d="M83 185 C83 176 95 177 100 183 C105 177 117 176 117 185 C117 193 106 195 100 191 C94 195 83 193 83 185 Z"/>
    <ellipse class="x-hole" cx="91" cy="186" rx="3" ry="2.4"/><ellipse class="x-hole" cx="109" cy="186" rx="3" ry="2.4"/>
    <path class="x-stick" d="M90 190 L82 197 M110 190 L118 197 M69 201 H91 M109 201 H131"/>
    ${knob(69, 201, 3)}${knob(91, 201, 3)}${knob(109, 201, 3)}${knob(131, 201, 3)}
  </g>
  <path class="x-stick x-arm-l" d=""/><path class="x-stick x-arm-r" d=""/>
  ${knob(sh[0][0], sh[0][1], 4.6)}${knob(sh[1][0], sh[1][1], 4.6)}
  <g class="x-paw-l">${toes}</g><g class="x-paw-r">${toes}</g>
  <g class="x-head">
    <path d="M67 62 L62 27 L89 47 Z M133 62 L138 27 L111 47 Z"/>
    <path d="M64 78 C64 54 80 45 100 45 C120 45 136 54 136 78 C136 92 128 100 122 103 L121 111 Q100 116 79 111 L78 103 C72 100 64 92 64 78 Z"/>
    <ellipse class="x-hole" cx="82" cy="76" rx="11" ry="12.5"/><ellipse class="x-hole" cx="118" cy="76" rx="11" ry="12.5"/>
    <circle cx="83" cy="78" r="3.4"/><circle cx="117" cy="78" r="3.4"/>
    <path class="x-hole" d="M95 89 H105 L100 96 Z"/>
    <path class="x-teeth" d="M80 104 H120 M86 101 V109 M93 101 V110 M100 101 V110 M107 101 V110 M114 101 V109"/>
  </g>
</g>`;
}
/* A clock with hands that spin (40 x 40), for being put on hold. */
const CLOCK = `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" fill="#fffaf0" stroke="${INK}" stroke-width="2.4"/>
  ${Array.from({ length: 12 }, (_, k) => { const a = (k * Math.PI) / 6; return `<path d="M${f1(20 + Math.sin(a) * 13)} ${f1(20 - Math.cos(a) * 13)} L${f1(20 + Math.sin(a) * 15)} ${f1(20 - Math.cos(a) * 15)}" stroke="${INK}" stroke-width="1.4"/>`; }).join('')}
  <path class="pc-hand-h" d="M20 20 V11" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/><path class="pc-hand-m" d="M20 20 V6" stroke="#d9304f" stroke-width="1.8" stroke-linecap="round"/>
  <circle cx="20" cy="20" r="2" fill="${INK}"/></svg>`;
/* A cobweb (60 x 60), from a corner. */
const WEB = `<svg viewBox="0 0 60 60" aria-hidden="true"><g fill="none" stroke="#f4f4f6" stroke-width="1" opacity=".85">
  <path d="M0 0 L60 22 M0 0 L48 48 M0 0 L22 60 M0 0 L58 4 M0 0 L4 58"/>
  <path d="M14 1 Q12 8 16 6 Q13 12 12 14 Q8 12 6 16 Q3 13 1 14"/><path d="M30 2 Q26 14 32 12 Q26 22 24 26 Q18 24 12 30 Q8 26 2 28"/>
  <path d="M46 3 Q40 20 48 18 Q40 32 36 38 Q28 34 18 44 Q12 40 3 44"/></g>
  <path d="M40 40 V52" stroke="#f4f4f6" stroke-width=".8"/><circle cx="40" cy="55" r="3.4" fill="#2b2b2f"/><path d="M36 53 L33 51 M36 56 L33 58 M44 53 L47 51 M44 56 L47 58" stroke="#2b2b2f" stroke-width="1"/></svg>`;
/* A fly-swatter-sized PLEASE HOLD sign, hanging (stage px via CSS). */

/* The pictures on the walls, a decoration per era, and the sky's extras (scene-phone.css). */
const FISHPIC = `<svg viewBox="0 0 60 46" aria-hidden="true"><rect x="2" y="2" width="56" height="42" rx="3" class="pc-frame" stroke="${INK}" stroke-width="1.6"/>
  <rect x="7" y="7" width="46" height="32" fill="#bfe3f2"/><path d="M14 23 Q24 13 36 23 Q24 33 14 23 Z M36 23 L44 16 L43 30 Z" fill="#f2853a" stroke="${INK}" stroke-width="1.2"/>
  <circle cx="19.5" cy="21.5" r="1.6" fill="${INK}"/><path d="M47 12 q2 -3 4 0 M44 30 q2 -3 4 0" stroke="#fff" fill="none" stroke-width="1.2"/></svg>`;
const HEARTPIC = `<svg viewBox="0 0 60 46" aria-hidden="true"><rect x="2" y="2" width="56" height="42" rx="3" class="pc-frame" stroke="${INK}" stroke-width="1.6"/>
  <rect x="7" y="7" width="46" height="32" fill="#ffd6e2"/><path d="M30 34 C14 24 18 12 30 19 C42 12 46 24 30 34 Z" fill="#e5484d" stroke="#8c0f26" stroke-width="1.2"/>
  <path d="M24 22 L22 14 L28 18 Z M36 22 L38 14 L32 18 Z" fill="#17171b"/><circle cx="26.5" cy="24" r="1.6" fill="#cde374"/><circle cx="33.5" cy="24" r="1.6" fill="#cde374"/></svg>`;
const SELFIE = `<svg viewBox="0 0 60 46" aria-hidden="true"><rect x="2" y="2" width="56" height="42" rx="3" class="pc-frame" stroke="${INK}" stroke-width="1.6"/>
  <rect x="7" y="7" width="46" height="32" fill="#f6e7b8"/><circle cx="30" cy="27" r="11" fill="#8d6b47" stroke="#5e4530" stroke-width="1.2"/>
  <path d="M21 20 L20 9 L27 17 Z M39 20 L40 9 L33 17 Z" fill="#8d6b47" stroke="#5e4530" stroke-width="1.2"/><path d="M25 30 Q30 33 35 30" stroke="#3a2a1d" stroke-width="1.4" fill="none"/>
  <circle cx="26" cy="25" r="1.6" fill="#cdc65c"/><circle cx="34" cy="25" r="1.6" fill="#cdc65c"/><path d="M14 10 l2 4 4 1 -3 3 1 4 -4 -2 -4 2 1 -4 -3 -3 4 -1 Z" fill="#f5c518"/></svg>`;
function decoSvg(theme) {
  if (theme === 'groovy') {
    // A lava lamp: blobs that rise and fall.
    return `<svg viewBox="0 0 30 80" aria-hidden="true"><path d="M8 60 L4 78 H26 L22 60 Z" fill="#c0c4c8" stroke="${INK}" stroke-width="1.4"/>
      <path d="M9 60 L6 18 Q15 8 24 18 L21 60 Z" fill="#ff9f43" fill-opacity=".55" stroke="${INK}" stroke-width="1.4"/><path d="M11 18 L8 4 H22 L19 18 Z" fill="#c0c4c8" stroke="${INK}" stroke-width="1.4"/>
      <g class="pc-lava" fill="#ff4f5a"><ellipse cx="15" cy="50" rx="5" ry="6"/><ellipse cx="13" cy="32" rx="3.4" ry="4.4"/><ellipse cx="17" cy="22" rx="2.6" ry="3"/></g></svg>`;
  }
  if (theme === 'neon') {
    // A boombox.
    return `<svg viewBox="0 0 60 36" aria-hidden="true"><path d="M14 8 Q14 1 30 1 Q46 1 46 8" stroke="#c8c8d2" stroke-width="2.4" fill="none"/>
      <rect x="2" y="8" width="56" height="26" rx="4" fill="#3a3a48" stroke="#ff4fd8" stroke-width="1.6"/>
      <circle class="pc-spk" cx="14" cy="22" r="8" fill="#20202a" stroke="#5ef2ff" stroke-width="1.4"/><circle class="pc-spk" cx="46" cy="22" r="8" fill="#20202a" stroke="#5ef2ff" stroke-width="1.4"/>
      <rect x="24" y="13" width="12" height="7" rx="1" fill="#5ef2ff" opacity=".6"/><path d="M25 26 H35" stroke="#ff4fd8" stroke-width="2"/></svg>`;
  }
  if (theme === 'snowy') {
    // A fireplace with a fire.
    return `<svg viewBox="0 0 70 56" aria-hidden="true"><rect x="2" y="2" width="66" height="10" rx="2" fill="#7a4a2a" stroke="${INK}" stroke-width="1.4"/>
      <path d="M6 12 H64 V56 H6 Z" fill="#a85d3a" stroke="${INK}" stroke-width="1.4"/><path d="M6 22 H64 M6 34 H64 M6 46 H64 M20 12 V22 M44 12 V22 M30 22 V34 M54 22 V34 M16 34 V46 M40 34 V46" stroke="#7a3f22" stroke-width="1.2"/>
      <path d="M18 56 V32 Q35 22 52 32 V56 Z" fill="#1d1414"/><g class="pc-fire"><path d="M24 56 Q22 44 30 38 Q30 46 35 44 Q34 34 42 30 Q40 42 46 46 Q48 52 46 56 Z" fill="#ff8a2a"/>
      <path d="M30 56 Q30 48 35 46 Q36 50 40 49 Q42 53 40 56 Z" fill="#ffd23a"/></g><path d="M22 54 H48" stroke="#5a3a22" stroke-width="3" stroke-linecap="round"/></svg>`;
  }
  if (theme === 'space') {
    // A porthole with a ringed planet going by.
    return `<svg viewBox="0 0 50 50" aria-hidden="true"><circle cx="25" cy="25" r="23" fill="#9aa6b8" stroke="${INK}" stroke-width="1.6"/>
      <circle cx="25" cy="25" r="17" fill="#0b0f2a" stroke="${INK}" stroke-width="1.4"/><g class="pc-planet"><circle cx="25" cy="25" r="6" fill="#f5b56a"/><ellipse cx="25" cy="25" rx="11" ry="3" fill="none" stroke="#e8d3a8" stroke-width="1.6" transform="rotate(-18 25 25)"/></g>
      ${[[12, 14], [36, 12], [16, 34], [38, 33]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".9" fill="#fff"/>`).join('')}
      ${Array.from({ length: 8 }, (_, k) => { const a = (k * Math.PI) / 4; return `<circle cx="${f1(25 + Math.cos(a) * 20)}" cy="${f1(25 + Math.sin(a) * 20)}" r="1.4" fill="#5d6678"/>`; }).join('')}</svg>`;
  }
  // The 1950s: a starburst clock.
  return `<svg viewBox="0 0 50 50" aria-hidden="true"><g stroke="#d4a017" stroke-width="2" stroke-linecap="round">
    ${Array.from({ length: 12 }, (_, k) => { const a = (k * Math.PI) / 6; return `<path d="M${f1(25 + Math.cos(a) * 11)} ${f1(25 + Math.sin(a) * 11)} L${f1(25 + Math.cos(a) * (k % 2 ? 19 : 23))} ${f1(25 + Math.sin(a) * (k % 2 ? 19 : 23))}"/>`; }).join('')}</g>
    <circle cx="25" cy="25" r="10" fill="#fffaf0" stroke="${INK}" stroke-width="1.4"/><path d="M25 25 V18 M25 25 L30 27" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/></svg>`;
}

/* The act for a turn: the phone's keys for Play It, singing for everything else. */
export const actFor = ({ task = null } = {}) => (task === 'tune' ? 'keys' : 'sing');

/* Where things are: x in percent of the stage's width, y in units (a hundredth of the stage's
   height, or a little less on a narrow one) up from its bottom edge. The rooms are below 62,
   the line above. */
const WIRE_LO = 69;
const WIRE_HI = 92;
const SAG = 1.6; // how far a wire sags between the poles (the houses at the edges, the pole in the middle)
const sagAt = (x) => { const t = (((x % 50) + 50) % 50) / 50; return SAG * 4 * t * (1 - t); };

export const phoneCall = {
  id: 'phone-call',
  name: 'Phone Call',
  tap: 'agogo',
  pickClass: 'opt-phone',
  slotIcon: (c) => (c === 'ee' ? '🐦🐦' : '🐦'),
  bossName: 'The Prank Caller',
  gags: GAGS,
  make(stage, { boss = false, task = null, doMidi = 60, tones = null } = {}) {
    const real = stage.isConnected;
    stage.className = `stage scene-pc${boss ? ' boss' : ''}`;
    const theme = THEMES[(real ? themeAt++ : themeAt) % THEMES.length];
    const who = boss ? 'rusty' : FRIENDS[(real ? friendAt++ : friendAt) % FRIENDS.length];
    stage.dataset.theme = theme;
    stage.dataset.friend = who;
    stage.dataset.tier = '0';
    preload();
    const given = (tones?.length ? tones : MTONES).filter((t) => TONES[t] != null);
    const unit = given.length ? [...given].sort((a, b) => TONES[a] - TONES[b]) : ['do', 're', 'mi'];
    const wiresN = unit.length;
    let cols = longestTune();
    const keyOf = Math.round(Number(doMidi) || 60);
    const midiOf = (semi) => keyOf + semi;
    const wireY = (f) => (wiresN > 1 ? WIRE_LO + (f * (WIRE_HI - WIRE_LO)) / (wiresN - 1) : (WIRE_LO + WIRE_HI) / 2);
    const gap = wiresN > 1 ? (WIRE_HI - WIRE_LO) / (wiresN - 1) : 12;
    const birdSize = clamp(gap * 0.82, 4.2, 8.6);
    const colX = (c) => 14 + ((c + 0.5) * 72) / cols;
    /* A note's wire: its place among the unit's notes, or its height. */
    function wireOf(tone, up = null) {
      if (tone && unit.includes(tone)) return unit.indexOf(tone);
      if (tone && TONES[tone] != null) {
        let best = 0;
        unit.forEach((t, k) => { if (Math.abs(TONES[t] - TONES[tone]) < Math.abs(TONES[unit[best]] - TONES[tone])) best = k; });
        return best;
      }
      return Math.round(clamp(up ?? 0.5, 0, 1) * (wiresN - 1));
    }

    const cam = h('div', 'pc-cam');
    /* The sky and the line. */
    const sky = h('div', 'pc-sky');
    const extras = h('div', 'pc-extras');
    for (let k = 0; k < 14; k++) {
      const s = h('i');
      s.style.setProperty('--x', f1(rnd(2, 98)));
      s.style.setProperty('--y', f1(rnd(64, 100)));
      s.style.setProperty('--d', `${f1(rnd(-6, 0))}s`);
      s.style.setProperty('--s', rnd(0.6, 1.4).toFixed(2));
      extras.append(s);
    }
    const pole = h('div', 'pc-pole');
    for (let f = 0; f < wiresN; f++) {
      const arm = h('i', 'pc-arm');
      arm.style.setProperty('--y', f1(wireY(f)));
      pole.append(arm);
    }
    const wires = h('div', 'pc-wires');
    const wireSvg = document.createElementNS(NS, 'svg');
    wireSvg.setAttribute('viewBox', '0 0 100 40');
    wireSvg.setAttribute('preserveAspectRatio', 'none');
    wireSvg.setAttribute('aria-hidden', 'true');
    const vy = (y) => f1(100 - y); // a height in units, in the wires' drawing (its bottom is at 60)
    wireSvg.innerHTML = unit.map((t, f) => { // fixed markup
      const y = wireY(f);
      const d = `M-1 ${vy(y + 60)} Q25 ${vy(y + 60 - 2 * SAG)} 50 ${vy(y + 60)} Q75 ${vy(y + 60 - 2 * SAG)} 101 ${vy(y + 60)}`;
      return `<g class="pc-wire" data-f="${f}"><path d="${d}" class="pc-w0"/><path d="${d}" class="pc-w1" stroke="${toneColor(t)}"/><path d="${d}" class="pc-w2"/></g>`;
    }).join('');
    // The wires' drawing spans 60 to 100: move every point down by 60.
    wireSvg.querySelectorAll('path').forEach((p) => p.setAttribute('d', p.getAttribute('d').replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (m, x, y) => `${x} ${f1(Number(y) + 60)}`)));
    wires.append(wireSvg);
    const birds = h('div', 'pc-birds');
    const lights = h('div', 'pc-lights'); // tier 2: string lights along the wires
    for (let f = 0; f < wiresN; f++) {
      for (let k = 0; k < 14; k++) {
        const x = 3 + k * 7.2;
        const b = h('i');
        b.style.setProperty('--x', f1(x));
        b.style.setProperty('--y', f1(wireY(f) - sagAt(x) - 0.9));
        b.style.setProperty('--c', toneColor(unit[(k + f) % wiresN]));
        lights.append(b);
      }
    }

    /* The rooms: his on the left, theirs on the right (the booth, for the boss). */
    function room(side) {
      const r = h('div', `pc-room pc-${side}`);
      const win = h('div', 'pc-window');
      win.append(h('i', 'pc-pane'), h('i', 'pc-curtain l'), h('i', 'pc-curtain r'));
      const pic = h('div', 'pc-pic');
      pic.innerHTML = side === 'l' ? FISHPIC : who === 'rusty' ? SELFIE : HEARTPIC; // fixed markup
      const deco = h('div', 'pc-deco');
      deco.innerHTML = decoSvg(theme); // fixed markup
      r.append(h('i', 'pc-wall'), win, pic, deco, h('i', 'pc-floor'), h('i', 'pc-rug'));
      return r;
    }
    const roomL = room('l');
    const roomR = room('r');
    let booth = null;
    if (boss) {
      roomR.classList.add('pc-street');
      booth = h('div', 'pc-booth');
      booth.append(h('i', 'pc-booth-sign'), h('i', 'pc-booth-back'));
      roomR.append(h('i', 'pc-lamp'), booth);
    }

    /* Mookie, his phone on his lap and its handset in his paw. */
    const cat = rigMookie();
    cat.el.classList.add('pc-mookie');
    const mRoot = cat.svg.querySelector('.r-root');
    const mArmL = cat.svg.querySelector('.r-arm-l');
    const mPaw = cat.svg.querySelector('.r-arm-l .r-paw');
    const hsM = svgEl(`<g class="pc-hs pc-hs-m" transform="${HS_MOOKIE}">${handset(kindOf(theme, 'mookie'))}</g>`);
    mPaw.prepend(hsM);
    /* The friend, and their phone on the side table (the booth's payphone, for the boss). */
    const pal = rigCat(who);
    pal.el.classList.add('pc-pal');
    const fPaw = pal.el.querySelector('.k-arm-r .k-paw');
    const hsF = svgEl(`<g class="pc-hs pc-hs-f" transform="${hsFriend(who)}">${handset(boss ? 'pay' : kindOf(theme, 'friend'))}</g>`);
    fPaw.prepend(hsF);
    const table = h('div', 'pc-table');
    const fBase = h('div', 'pc-fbase');
    if (boss) fBase.innerHTML = PAYPHONE; // fixed markup
    else {
      fBase.innerHTML = friendBase(theme); // fixed markup
      table.append(h('i', 'pc-table-top'), h('i', 'pc-table-legs'));
    }
    // The Prank Caller's disguise, in layers on Rusty's head.
    const head = pal.el.querySelector('.k-head');
    if (boss) {
      head.append(svgEl(CHEEKS), svgEl(GLASSES), svgEl(STACHE), svgEl(FEDORA));
      pal.el.classList.add('pc-disguised');
    }

    /* The coiled cords: drawn every frame from each phone to its handset. */
    const cordSvg = document.createElementNS(NS, 'svg');
    cordSvg.setAttribute('class', 'pc-cords');
    cordSvg.setAttribute('aria-hidden', 'true');
    const cordM = document.createElementNS(NS, 'g');
    const cordF = document.createElementNS(NS, 'g');
    cordM.setAttribute('class', 'pc-cord pc-cord-m');
    cordF.setAttribute('class', `pc-cord pc-cord-f${boss ? ' pc-armoured' : ''}`);
    for (const g of [cordM, cordF]) {
      for (const c of ['pc-c0', 'pc-c1']) {
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('class', c);
        g.append(p);
      }
    }
    cordSvg.append(cordM, cordF);

    const fx = h('div', 'ms-fx pc-fx');
    const speed = h('div', 'ms-speed');
    const guests = []; // tier 4: the party line's guests, at the windows
    cam.append(sky, extras, roomL, roomR, pole, wires, lights, birds, table, fBase, pal.el, cat.el, cordSvg);
    stage.append(cam, speed, fx);

    let busy = false;
    let partying = false;
    let spb = 60 / 100;
    let beatN = 0;
    let tier = 0;
    let callT0 = null;
    let tapT0 = null;
    let calls = []; // the call's notes: { col, f, tone, el }
    let callTones = [];
    let noteK = 0;
    let act = null;
    let actG = null;
    let restT = 0;
    let arm = 1;
    let mHolding = true; // Mookie's handset in his paw (or on its cradle)
    let fHolding = !!boss; // the friend's
    let peeled = 0; // pieces of the disguise off
    const crowd = []; // tier 1: birds along the wires
    let pigeon = null; // tier 3

    const beatMs = () => Math.min(0.68, Math.max(0.42, spb)) * 1000;
    const at = (beats, fn) => later(beats * beatMs(), fn);
    const box = () => stage.getBoundingClientRect();
    const U = () => Math.min(box().height / 100, box().width * 0.009) || 4;
    const centre = (el, fx0 = 0.5, fy = 0.5) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width * fx0, y: r.top + r.height * fy };
    };
    /* A point at x percent across and y units up, on the page. */
    const pt = (x, y) => {
      const b = box();
      return { x: b.left + (b.width * x) / 100, y: b.bottom - y * U() };
    };
    const local = (p) => {
      const b = box();
      return { x: p.x - b.left, y: p.y - b.top };
    };
    /* A point in a drawing (its svg's own units), on the page. */
    const inSvg = (svg, x, y) => {
      const m = svg?.getScreenCTM?.();
      if (!m) return null;
      const p = new DOMPoint(x, y).matrixTransform(m);
      return { x: p.x, y: p.y };
    };
    const rigPt = (x, y) => inSvg(cat.svg, x, y) || centre(cat.el);
    const palSvg = pal.el.querySelector('svg');
    const palPt = (x, y) => inSvg(palSvg, x, y) || centre(pal.el);
    const clampX = (x, pad = 0.14) => {
      const w = box().width;
      return Math.max(w * pad, Math.min(w * (1 - pad), x));
    };
    // Where each of them talks from: the mouthpiece.
    const mouthM = () => (mHolding ? inSvg(hsM, 12, 26) : null) || rigPt(100, 104);
    const mouthF = () => (fHolding ? inSvg(hsF, 12, 26) : null) || palPt(100, 104);

    /* ---- effects ---- */

    /* A new word or bubble knocks out any older one of its kind it would land on (their
       layout boxes: comics are centred on their spot, bubbles sit above it). */
    function knockOut(el, sel, up) {
      const box = (e) => ({ x: e.offsetLeft - e.offsetWidth / 2, y: e.offsetTop - e.offsetHeight * up, w: e.offsetWidth, h: e.offsetHeight });
      const a = box(el);
      fx.querySelectorAll(sel).forEach((o) => {
        if (o === el) return;
        const b = box(o);
        if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) o.remove();
      });
    }
    function comic(text, at0, cls = '') {
      const p = local(at0);
      const c = h('b', `ms-comic ${cls}`, text);
      c.style.left = `${clampX(p.x, cls.includes('big') ? 0.3 : 0.16)}px`;
      c.style.top = `${Math.max(30, p.y)}px`;
      c.style.setProperty('--rot', `${rnd(-8, 8).toFixed(1)}deg`);
      fx.append(c);
      knockOut(c, '.ms-comic', 0.5);
      later(900, () => c.remove());
      return c;
    }
    function bubble(text, at0, ms = 800, cls = '') {
      const p = local(at0);
      const b = h('div', `ms-bubble${cls ? ` ${cls}` : ''}`, text);
      b.style.left = `${clampX(p.x)}px`;
      b.style.top = `${Math.max(34, p.y)}px`;
      if (ms !== 700) b.style.animationDuration = `${ms}ms`;
      fx.append(b);
      knockOut(b, '.ms-bubble', 1);
      later(ms, () => b.remove());
      return b;
    }
    function punch(at0, scale = 1.1, ms = 480) {
      const p = local(at0);
      cam.style.transformOrigin = `${p.x}px ${p.y}px`;
      cam.animate([
        { transform: 'scale(1)' }, { transform: `scale(${scale}) rotate(-1.5deg)`, offset: 0.18 },
        { transform: `scale(${scale * 1.02}) rotate(-1.5deg)`, offset: 0.6 }, { transform: 'scale(1)' },
      ], { duration: ms, easing: 'cubic-bezier(.2,.8,.3,1)' });
    }
    function shake(ms = 360) {
      if (still) return;
      cam.animate([{ translate: '0 0' }, { translate: '-6px 2px' }, { translate: '5px -3px' }, { translate: '-4px 3px' }, { translate: '3px -1px' }, { translate: '0 0' }], { duration: ms });
    }
    function flashSpeed(cls = '') {
      speed.className = `ms-speed ${cls}`;
      bump(speed, 'go');
    }
    function sparkle(at0, n = 6, cls = '') {
      const p = local(at0);
      for (let i = 0; i < n; i++) {
        const s = h('i', `pc-spark-fx ${cls}`);
        const a = (i / n) * Math.PI * 2 + Math.random();
        const d = rnd(18, 50);
        s.style.left = `${p.x}px`;
        s.style.top = `${p.y}px`;
        s.style.setProperty('--dx', `${(Math.cos(a) * d).toFixed(0)}px`);
        s.style.setProperty('--dy', `${(Math.sin(a) * d).toFixed(0)}px`);
        s.style.setProperty('--s', rnd(0.6, 1.3).toFixed(2));
        fx.append(s);
        later(650, () => s.remove());
      }
    }
    function hearts(at0, n = 5) {
      const p = local(at0);
      for (let i = 0; i < n; i++) {
        later(i * 90, () => {
          const s = h('b', 'pc-heart', '♥');
          s.style.left = `${(p.x + rnd(-30, 30)).toFixed(0)}px`;
          s.style.top = `${p.y}px`;
          s.style.setProperty('--dx', `${rnd(-20, 20).toFixed(0)}px`);
          s.style.setProperty('--s', rnd(0.8, 1.4).toFixed(2));
          fx.append(s);
          later(1200, () => s.remove());
        });
      }
    }
    function dust(at0, n = 6) {
      const p = local(at0);
      for (let i = 0; i < n; i++) {
        const d = h('i', 'ms-dust pc-dust');
        d.style.left = `${p.x + rnd(-10, 10)}px`;
        d.style.top = `${p.y + rnd(-6, 6)}px`;
        d.style.setProperty('--dx', `${rnd(-40, 40).toFixed(0)}px`);
        d.style.setProperty('--dy', `${rnd(-30, 4).toFixed(0)}px`);
        d.style.setProperty('--s', rnd(1, 2.2).toFixed(2));
        fx.append(d);
        later(600, () => d.remove());
      }
    }
    /* Steam out of a hot head: puffs either side, rising. */
    function steam(el, n = 4) {
      for (let i = 0; i < n; i++) {
        later(i * 120, () => {
          const side = i % 2 ? 0.08 : 0.92;
          const p = local(centre(el, side, 0.16));
          const s = h('i', 'pc-steam');
          s.style.left = `${p.x}px`;
          s.style.top = `${p.y}px`;
          s.style.setProperty('--dx', `${(side < 0.5 ? -1 : 1) * rnd(10, 26)}px`);
          fx.append(s);
          later(900, () => s.remove());
        });
      }
    }
    /* A note floating up in its colour; the ring round it is how it went. */
    function floatNote(p, color, cls = '', rise = 50) {
      const lp = local(p);
      const n = h('b', `pc-note ${cls ? `s-${cls}` : ''}`, pick(['♪', '♫', '♩']));
      n.style.left = `${lp.x}px`;
      n.style.top = `${lp.y}px`;
      n.style.setProperty('--c', color);
      n.style.setProperty('--rise', `${-rise}px`);
      n.style.setProperty('--dx', `${rnd(-26, 26).toFixed(0)}px`);
      fx.append(n);
      later(1000, () => n.remove());
    }
    /* Throw something along an arc (stage px). */
    function lob(el, from, to, { ms = 520, lift = 90, spin = 540, s0 = 1, s1 = 1, then } = {}) {
      fx.append(el);
      const w = el.offsetWidth || 20;
      const ht = el.offsetHeight || 20;
      el.style.left = `${to.x - w / 2}px`;
      el.style.top = `${to.y - ht / 2}px`;
      const dx = from.x - to.x;
      const dy = from.y - to.y;
      el.animate([
        { transform: `translate(${dx}px, ${dy}px) rotate(0deg) scale(${s0})` },
        { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - lift}px) rotate(${spin * 0.5}deg) scale(${(s0 + s1) / 2})`, offset: 0.5 },
        { transform: `translate(0, 0) rotate(${spin}deg) scale(${s1})` },
      ], { duration: ms, easing: 'cubic-bezier(.35,.5,.6,1)', fill: 'forwards' });
      later(ms, () => then?.());
      return el;
    }

    /* ---- the line: sparks along a wire, birds on it ---- */

    /* A spark runs along wire f, from Mookie's side (l) or the friend's (r) to x percent. */
    function spark(side, f, x, color, ms = 170) {
      const s = h('i', 'pc-zip');
      s.style.setProperty('--c', color);
      birds.append(s);
      const x0 = side === 'l' ? -2 : 102;
      const steps = 6;
      const frames = Array.from({ length: steps + 1 }, (_, k) => {
        const xx = x0 + ((x - x0) * k) / steps;
        return { left: `${f1(xx)}%`, bottom: `calc(${f1(wireY(f) - sagAt(xx))} * var(--u))` };
      });
      s.animate(frames, { duration: ms, easing: 'linear', fill: 'forwards' });
      later(ms + 120, () => s.remove());
      return s;
    }
    function birdAt(col, f, tone) {
      const b = h('div', 'pc-bird');
      b.innerHTML = BIRD; // fixed markup
      const x = colX(col);
      const c = tone ? toneColor(tone) : '#9aa3ad';
      b.style.setProperty('--x', f1(x));
      b.style.setProperty('--y', f1(wireY(f) - sagAt(x)));
      b.style.setProperty('--bs', f1(birdSize));
      b.style.setProperty('--c', c);
      b.style.setProperty('--c2', shade(c));
      b.style.setProperty('--col', String(col));
      b.style.setProperty('--f', String(f));
      birds.append(b);
      return b;
    }
    function clearBirds() {
      calls.forEach((c) => {
        if (!c?.el) return;
        c.el.classList.add('pc-flyoff');
        const el = c.el;
        later(500, () => el.remove());
      });
      birds.querySelectorAll('.pc-zap').forEach((z) => z.remove());
      calls = [];
    }
    function widen(n) {
      if (n <= cols) return;
      cols = Math.min(8, n);
      calls.forEach((c) => {
        if (!c?.el) return;
        const x = colX(c.col);
        c.el.style.setProperty('--x', f1(x));
        c.el.style.setProperty('--y', f1(wireY(c.f) - sagAt(x)));
      });
    }
    function chirp(b, beats = 0.35) {
      if (!b) return;
      b.classList.add('pc-sing');
      clearTimeout(b.singT);
      b.singT = later(beats * beatMs(), () => b.classList.remove('pc-sing'));
    }

    /* ---- the cords ---- */

    /* A coiled cord from a to b (stage px): a sagging curve with a coil wound round it, the ends
       straight. Fewer loops the more it's stretched. */
    function coil(a, b, { r = 4, slack = 1, flat = false } = {}) {
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const sag = Math.max(8, 90 - len * 0.25) * slack;
      const c = { x: (a.x + b.x) / 2, y: Math.max(a.y, b.y) + sag };
      const loops = flat ? 0 : clamp(Math.round(len / (r * 2.1)), 4, 46);
      const N = Math.max(24, loops * 9);
      let d = '';
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const x = (1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t * t * b.x;
        const y = (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t * t * b.y;
        const tx = 2 * (1 - t) * (c.x - a.x) + 2 * t * (b.x - c.x);
        const ty = 2 * (1 - t) * (c.y - a.y) + 2 * t * (b.y - c.y);
        const L = Math.hypot(tx, ty) || 1;
        const env = Math.min(1, t * 9, (1 - t) * 9);
        const ph = t * loops * Math.PI * 2;
        const o = Math.sin(ph) * r * env;
        const fwd = Math.cos(ph) * r * 0.55 * env;
        d += `${i ? 'L' : 'M'}${f1(x - (ty / L) * o + (tx / L) * fwd)} ${f1(y + (tx / L) * o + (ty / L) * fwd)}`;
      }
      return d;
    }
    let tangled = 0; // the tangle fail: extra loops round each cat
    function cordEnds() {
      const s = box();
      const off = (p) => (p ? { x: p.x - s.left, y: p.y - s.top } : null);
      const mPlug = actG ? off(inSvg(cat.svg, ...PLUG[act])) : null;
      const mHs = off(mHolding ? inSvg(hsM, 3, 30) : inSvg(actG?.querySelector('.pc-cradle'), 3, 30));
      const fb = fBase.getBoundingClientRect();
      const fPlug = boss ? { x: fb.left - s.left + fb.width * 0.08, y: fb.top - s.top + fb.height * 0.52 } : { x: fb.left - s.left + fb.width * 0.14, y: fb.top - s.top + fb.height * 0.78 };
      const fHs = off(fHolding ? inSvg(hsF, 3, 30) : inSvg(fBase.querySelector('.pc-cradle'), 3, 30));
      return { mPlug, mHs, fPlug, fHs };
    }
    let lastW = 0;
    let lastH = 0;
    function drawCords() {
      if (!cordSvg.isConnected) return;
      const s = box();
      if (s.width && (s.width !== lastW || s.height !== lastH)) {
        lastW = s.width;
        lastH = s.height;
        cordSvg.setAttribute('viewBox', `0 0 ${f1(s.width)} ${f1(s.height)}`);
      }
      const u = U();
      const e = cordEnds();
      const draw = (g, a, b, opts) => {
        const d = a && b ? coil(a, b, opts) : '';
        g.querySelectorAll('path').forEach((p) => p.setAttribute('d', d));
      };
      draw(cordM, e.mHs, e.mPlug, { r: 0.75 * u, slack: mHolding ? 1 : 0.4 });
      draw(cordF, e.fHs, e.fPlug, boss ? { r: 0.4 * u, slack: 0.7, flat: true } : { r: 0.75 * u, slack: fHolding ? 1 : 0.4 });
      if (tangled) {
        // Wound round each of them, tighter and tighter.
        const wrap = (g, el, k) => {
          const r = el.getBoundingClientRect();
          const cx = r.left - s.left + r.width / 2;
          const cy = r.top - s.top + r.height * 0.62;
          let d = '';
          const turns = 3;
          for (let i = 0; i <= 90; i++) {
            const t = i / 90;
            const a = t * turns * Math.PI * 2;
            const rx = r.width * (0.42 - 0.06 * k * t);
            const ry = r.height * 0.05;
            d += `${i ? 'L' : 'M'}${f1(cx + Math.cos(a) * rx)} ${f1(cy - r.height * 0.22 + t * r.height * 0.4 + Math.sin(a) * ry)}`;
          }
          const p = g.querySelector('.pc-wrap') || g.appendChild(document.createElementNS(NS, 'path'));
          p.setAttribute('class', 'pc-wrap');
          p.setAttribute('d', d);
        };
        wrap(cordM, cat.el, tangled);
        wrap(cordF, pal.el, tangled);
      }
      requestAnimationFrame(drawCords);
    }
    requestAnimationFrame(drawCords);

    /* ---- the act: singing, or the phone's keys ---- */

    function hold() {
      if (mHolding) cat.pose({ l: HOLD.mookie });
    }
    function rest() {
      cat.pose(act === 'keys' ? { l: mHolding ? HOLD.mookie : 20, r: -30 } : { l: mHolding ? HOLD.mookie : 20, r: -18 });
    }
    function palHold() {
      if (fHolding) pal.pose({ r: HOLD.friend });
    }
    function palMood(name) {
      pal.mood(name);
      palHold();
    }
    function catMood(name) {
      cat.mood(name);
      rest();
    }
    function setAct(name, animate = false) {
      if (name === act && actG) return;
      const old = actG;
      act = name;
      stage.dataset.act = name;
      actG = svgEl(mookieBase(name, unit, theme));
      mRoot.insertBefore(actG, mArmL);
      actG.classList.toggle('pc-off', mHolding);
      if (old && animate) {
        old.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(60px)', opacity: 0 }], { duration: 280, easing: 'ease-in', fill: 'forwards' });
        later(300, () => old.remove());
        toon('swish', undefined, { vol: 0.4 });
        actG.animate([{ transform: 'translateY(-90px)' }, { transform: 'translateY(0)' }], { duration: 380, easing: 'cubic-bezier(.3,1.6,.5,1)' });
        later(330, () => toon('thud', undefined, { vol: 0.4 }));
      } else old?.remove();
      rest();
    }
    function settle() {
      clearTimeout(restT);
      restT = later(beatMs() * 0.9, () => {
        if (busy) return;
        rest();
        if (cat.svg.dataset.mouth === 'open') cat.svg.dataset.mouth = 'w';
      });
    }
    /* A note of the learner's: the act plays it, and it runs along the line to its bird. */
    function perform(cls, tone, f, col) {
      const color = tone ? toneColor(tone) : '#fff3c4';
      if (act === 'keys') {
        const k = clamp(f ?? 0, 0, wiresN - 1);
        const key = actG?.querySelector(`.pc-key[data-k="${k}"]`);
        bump(key, 'pc-press');
        const p = rigPt(keyX(k, wiresN), 190);
        cat.reach(p.x, p.y, 0.12);
        floatNote(p, color, cls, 40 + (f / Math.max(1, wiresN - 1)) * 40);
        if (cls === 'off') toon('boing', undefined, { vol: 0.25, rate: 0.7 });
      } else {
        cat.svg.dataset.mouth = 'open';
        cat.look(0.4, -0.6);
        arm = -arm;
        if (cls === 'on') cat.pose({ r: arm > 0 ? -125 : -80 });
        else if (cls === 'close') cat.pose({ r: -60 });
        else cat.pose({ r: -12 });
        floatNote(mouthM(), color, cls, 60 + ((f ?? 1) / Math.max(1, wiresN - 1)) * 40);
        if (cls === 'on') sparkle(mouthM(), 4, 'gold');
        if (cls === 'off') { toon('squeak', undefined, { vol: 0.2, rate: 1.6 }); bump(cat.el, 'pc-wobble'); }
      }
      if (col != null && f != null) spark('l', f, colX(col), color);
      settle();
    }
    /* The friend hears it: a nod, a smile, or the phone held away from the ear. */
    function hears(cls) {
      if (boss) {
        if (cls === 'off') { pal.say(220, 'grin'); bump(pal.el, 'pc-snicker'); }
        else pal.say(160, 'o');
        return;
      }
      if (cls === 'on') { pal.nod(1); pal.say(200, 'grin'); }
      else if (cls === 'close') pal.nod(0.5);
      else {
        pal.say(260, 'o');
        if (fHolding) {
          pal.pose({ r: -95 });
          later(0.5 * beatMs(), () => { if (!busy) palHold(); });
        }
      }
    }

    /* ---- marking the learner's notes on the line ---- */

    const spbMs = () => spb * 1000;
    /* Where a note lands (in beats of the turn), or null outside it. */
    function noteBeat(cls) {
      const now = performance.now();
      if (!cls) return noteK++;
      if (callT0 != null && now - callT0 < 10 * spbMs()) return (now - callT0) / spbMs() - 4;
      if (cls === 'idle') return null;
      if (tapT0 == null || now - tapT0 > 5 * spbMs()) {
        tapT0 = now;
        unmark();
      }
      return (now - tapT0) / spbMs();
    }
    function unmark() {
      calls.forEach((c) => c?.el?.classList.remove('s-on', 's-close', 's-off', 's-tap'));
      birds.querySelectorAll('.pc-zap').forEach((z) => z.remove());
    }
    /* The learner's note reaches the call's bird in its place: gold, silver, or red, ruffled;
       on the wrong wire, static crackles there. Returns how it went, and which note it was. */
    function mark(cls, tone = null, up = null) {
      let c0 = cls || 'tap';
      const b = noteBeat(cls);
      if (b == null || b < -0.6 || b > cols + 0.6) return { cls: c0, tone };
      const col = clamp(Math.round(b), 0, cols - 1);
      const want = calls[col];
      const f = tone || up != null ? wireOf(tone, up) : (want?.f ?? wireOf(null, 0.5));
      if (want && want.f !== f) c0 = 'off';
      if (want?.el) {
        const el = want.el;
        const delay = 170;
        later(delay, () => {
          el.classList.remove('s-on', 's-close', 's-off', 's-tap');
          el.classList.add(`s-${want.f === f ? c0 : 'off'}`);
          bump(el, 'pc-react');
          if (c0 === 'on' || c0 === 'close') chirp(el, 0.3);
        });
      }
      if (!want || want.f !== f) {
        const z = h('i', 'pc-zap s-off s-wrong');
        const x = colX(col);
        z.style.setProperty('--x', f1(x));
        z.style.setProperty('--y', f1(wireY(f) - sagAt(x)));
        z.style.setProperty('--f', String(f));
        z.style.setProperty('--col', String(col));
        birds.append(z);
      }
      return { cls: c0, tone: tone || want?.tone || unit[f], f, col };
    }

    /* ---- the singer: the friend, or the Prank Caller ---- */

    function sings(i, syl, tone) {
      pal.say(Math.min(260, beatMs() * 0.6), 'open');
      pal.nod(0.4);
      const p = local(palPt(100, 30));
      if (syl) callBubble(fx, i, syl, p.x, Math.max(34, p.y));
      floatNote(mouthF(), tone ? toneColor(tone) : '#fff3c4', '', 34);
      if (boss) bump(pal.el, 'pc-warble');
    }

    /* ---- picking up and hanging up ---- */

    /* Into the paw: the handset leaves its cradle. */
    function liftM() {
      mHolding = true;
      actG?.classList.add('pc-off');
      hsM.classList.remove('pc-off');
      hold();
    }
    function liftF() {
      fHolding = true;
      fBase.classList.add('pc-lifted');
      hsF.classList.remove('pc-off');
      palHold();
    }
    /* Back on the cradle: gently (happy) or with a slam (mad). */
    function hangM(mood) {
      if (!mHolding) return;
      cat.pose({ l: 30 });
      later(0.25 * beatMs(), () => {
        mHolding = false;
        hsM.classList.add('pc-off');
        actG?.classList.remove('pc-off');
        bump(actG, mood === 'mad' ? 'pc-slammed' : 'pc-set');
        if (mood === 'mad') {
          toon('slam', undefined, { vol: 0.8 });
          comic('SLAM!', rigPt(100, 170), 'bad');
          dust(rigPt(100, 200), 5);
          shake(300);
        } else toon('clack', undefined, { vol: 0.6 });
        later(0.3 * beatMs(), () => cat.pose({ l: mood === 'mad' ? -40 : 20, r: mood === 'mad' ? 40 : -20 }));
      });
    }
    function hangF(mood) {
      if (!fHolding) return;
      const c = centre(fBase.querySelector('svg') || fBase, 0.5, 0.25);
      pal.reach?.(c.x, c.y, 0.35);
      later(0.25 * beatMs(), () => {
        fHolding = false;
        hsF.classList.add('pc-off');
        fBase.classList.remove('pc-lifted');
        bump(fBase, mood === 'mad' ? 'pc-slammed' : 'pc-set');
        if (mood === 'mad') {
          toon('slam', undefined, { vol: 0.7, rate: 0.9 });
          comic('SLAM!', centre(fBase, 0.5, 0), 'bad');
          dust(centre(fBase, 0.5, 0.8), 5);
        } else toon('clack', undefined, { vol: 0.5, rate: 1.1 });
        later(0.3 * beatMs(), () => pal.pose({ l: mood === 'mad' ? -40 : 10, r: mood === 'mad' ? 40 : -10 }));
      });
    }
    /* Both of them hang up: happy (smiles, hearts) or mad (a slam, arms crossed, steam). */
    function hangUp(mood, { stagger = 0.15 } = {}) {
      if (mood === 'mad') {
        catMood('mad');
        palMood('mad');
        steam(cat.el);
        later(150, () => steam(pal.el));
        hangM('mad');
        at(stagger, () => hangF('mad'));
        at(1.2, () => { cat.mood('mad'); cat.pose({ l: -40, r: 40 }); bump(cat.el, 'pc-huff'); pal.mood('mad'); pal.pose({ l: -40, r: 40 }); bump(pal.el, 'pc-huff'); });
      } else {
        catMood('happy');
        palMood('happy');
        hangM('happy');
        at(stagger, () => hangF('happy'));
        at(0.8, () => { hearts(rigPt(100, 20), 3); hearts(palPt(100, 20), 3); cat.svg.classList.add('blush'); });
      }
    }

    // Starting poses: Mookie made the call and is on the line; the friend's phone rings.
    setAct(actFor({ task }));
    cat.mood('idle');
    hold();
    cat.look(0.7, -0.2);
    pal.mood(boss ? 'smug' : 'idle');
    pal.look(-0.8, 0);
    hsF.classList.toggle('pc-off', !fHolding);
    fBase.classList.toggle('pc-lifted', fHolding);
    if (boss) {
      // The Prank Caller rings him: Mookie's phone is on its cradle until he picks up.
      mHolding = false;
      hsM.classList.add('pc-off');
      actG.classList.remove('pc-off');
      cat.pose({ l: 20 });
      palHold();
    }
    let answered = false;
    function answer() {
      if (answered) return;
      answered = true;
      if (boss) liftM();
      else liftF();
    }
    /* The ring, while the game cues up: only the real scene makes a sound. */
    if (real) {
      const ringing = boss ? actG : fBase;
      later(120, () => {
        if (answered || !stage.isConnected || boss) return;
        // Mookie dials: round goes the dial, or beep-beep go the keys.
        const dial = actG.querySelector('.pc-dial');
        if (dial) {
          bump(dial, 'pc-spin');
          toon('dial', undefined, { vol: 0.45 });
        } else {
          actG.querySelectorAll('.pc-key').forEach((k, i) => later(i * 110, () => bump(k, 'pc-press')));
          toon('touchtone', undefined, { vol: 0.45 });
        }
      });
      later(boss ? 200 : 700, () => {
        if (answered || !stage.isConnected) return;
        bump(ringing, 'pc-ringing');
        toon('ring', undefined, { vol: 0.55 });
        comic('RING!', boss ? rigPt(60, 150) : centre(fBase, 0.5, 0), 'hit');
      });
      later(boss ? 1100 : 1500, () => {
        if (answered || !stage.isConnected) return;
        answer();
        toon('clack', undefined, { vol: 0.5 });
        if (boss) {
          bubble('Hello?', rigPt(100, 10), 900);
          later(500, () => { if (!busy) bubble('heh heh heh...', palPt(100, 6), 900, 'pc-sly'); });
        } else {
          bubble('Hello?', palPt(100, 6), 900);
          later(450, () => { if (!busy) bubble(`Hi ${who === 'rusty' ? 'Rusty' : 'Bindi'}!`, rigPt(100, 10), 900); });
        }
      });
    } else answer();

    return {
      /* The boss's rounds can each be a different task: the keys come and go. */
      act(next = {}) {
        if (busy) return;
        setAct(actFor(next), true);
      },
      onCall(i, syl, tone) {
        if (busy) return;
        answer();
        const now = performance.now();
        if (i === 0 || callT0 == null) {
          callT0 = now;
          tapT0 = null;
          noteK = 0;
          clearBirds();
          callTones = [];
        }
        widen(i + 1);
        const tn = tone?.tone || null;
        const f = wireOf(tn, tone?.up ?? null);
        const col = Math.min(i, cols - 1);
        const t = tn || unit[f];
        const b = birdAt(col, f, t);
        b.classList.add('s-call');
        calls[col] = { col, f, tone: t, el: b };
        callTones[i] = t;
        spark('r', f, colX(col), toneColor(t));
        later(170, () => chirp(b, 0.4));
        sings(i, syl, tn);
        cat.look(0.9, -0.5);
        // On a party line the guests chime in.
        if (guests.length) {
          const g = guests[i % guests.length];
          bump(g, 'pc-chime');
          floatNote(centre(g, 0.5, 0.2), toneColor(t), '', 30);
        }
      },
      onTap(fb) {
        if (busy) return;
        const cls = fb?.cls;
        if (cls === 'idle') {
          // Outside the turn: a little fidget with the phone.
          if (act === 'keys') { const p = rigPt(keyX(Math.floor(Math.random() * wiresN), wiresN), 190); cat.reach(p.x, p.y, 0.1); }
          settle();
          return;
        }
        const r = mark(cls, fb?.tone || null, fb?.up ?? null);
        perform(r.cls, r.tone, r.f ?? wireOf(r.tone, fb?.up ?? null), r.col);
        hears(r.cls);
      },
      onBeat(down, spb0, t = 0) {
        if (spb0) spb = spb0;
        beatN++;
        tier = clamp(t, 0, 4);
        const show = partying ? 4 : tier;
        stage.dataset.tier = show;
        stage.dataset.beat = down ? 'a' : 'b';
        if (!busy) {
          cat.beat(down, spb, tier);
          pal.beat(down, spb, tier);
          if (tier >= 3 && down) cat.hop(0.25);
        }
        if (show >= 1) crowdIn();
        crowd.forEach((c, k) => bump(c, (k + beatN) % 2 ? 'pc-bob' : 'pc-bob2'));
        if (show >= 3) pigeonIn();
        if (pigeon) bump(pigeon, down ? 'pc-peck' : 'pc-peck2');
        if (show >= 4) partyLine();
        guests.forEach((g, k) => bump(g, (k + beatN) % 2 ? 'pc-bob' : 'pc-bob2'));
        if (!still && down) calls.forEach((c) => { if (c?.el && Math.random() < 0.3) bump(c.el, 'pc-blink'); });
      },
      /* Boss rounds: a hit pulls a piece of his disguise off; a miss and he blows a raspberry
         down the line. */
      hit() {
        if (!boss) return;
        const k = peeled;
        peeled = Math.min(3, peeled + 1);
        catMood('star');
        at(0.15, () => {
          peel(k);
          if (busy) return; // the boss's end has begun: it has its own faces
          palMood('shock');
          bubble(['Hey!', 'Uh oh...', 'Not the hat!'][k] || 'Eep!', palPt(100, 4), 1000);
          comic(['RIP!', 'POP!', 'WHOOSH!'][k] || 'HA!', palPt(-20, 120), 'hit');
          sparkle(rigPt(100, 120), 8, 'gold');
        });
        at(1.4, () => { if (!busy) palMood('smug'); });
        at(2, () => { if (!busy) catMood('idle'); });
      },
      miss() {
        if (!boss) return;
        palMood('smug');
        pal.say(500, 'tongue');
        toon('raspberry', undefined, { vol: 0.9 });
        raspberry();
        at(0.45, () => {
          if (busy) return;
          cat.mood('shock');
          rest();
          cat.svg.classList.add('furry');
          cat.fluff(1.6);
          toon('sproing', undefined, { vol: 0.4 });
          bubble(pick(['Is your fridge running?', 'Is this the zoo?', 'Knock knock!', 'Who is this?']), palPt(100, 4), 1100, 'pc-sly');
        });
        at(1.4, () => {
          if (busy) return;
          cat.svg.classList.remove('furry');
          catMood('sad');
          bump(pal.el, 'pc-cackle');
        });
        at(2.2, () => { if (!busy) catMood('idle'); });
      },
      win(force) {
        busy = true;
        partying = true;
        clearTimeout(restT);
        stage.dataset.tier = '4';
        answer();
        if (boss) return bossWin();
        const gag = winGag(force);
        if (gag === 'bye') return winBye();
        if (gag === 'fish') return winFish();
        if (gag === 'burst') return winBurst();
        if (gag === 'purr') return winPurr();
        if (gag === 'kiss') return winKiss();
        return winDuet();
      },
      fail(force) {
        busy = true;
        clearTimeout(restT);
        answer();
        guests.forEach((g) => g.classList.add('pc-gone'));
        if (pigeon) pigeon.classList.add('pc-flee');
        crowd.forEach((c) => c.classList.add('pc-flyoff'));
        if (boss) return bossLose();
        const gag = failGag(force);
        if (gag === 'goat') return failGoat();
        if (gag === 'tangle') return failTangle();
        if (gag === 'dialtone') return failDialtone();
        if (gag === 'wrong') return failWrong();
        if (gag === 'hold') return failHold();
        return failZap();
      },
    };

    /* ---- the line livens up with the combo ---- */

    /* Tier 1: sparrows along the wires, out at the ends (browns and greys: not notes). */
    function crowdIn() {
      if (crowd.length) return;
      const top = wiresN - 1;
      const mid = Math.floor(top / 2);
      [[3, top], [9.5, mid], [90.5, mid], [97, top]].forEach(([x, f], k) => {
        const b = h('div', 'pc-bird pc-crowd');
        b.innerHTML = BIRD; // fixed markup
        const c = ['#a47e5a', '#8f8f99', '#b89c7a', '#7d8fa3'][k];
        b.style.setProperty('--x', f1(x));
        b.style.setProperty('--y', f1(wireY(f) - sagAt(x)));
        b.style.setProperty('--bs', f1(birdSize * 0.8));
        b.style.setProperty('--c', c);
        b.style.setProperty('--c2', shade(c));
        birds.append(b);
        crowd.push(b);
        if (!still) b.animate([{ translate: `${x < 50 ? -60 : 60}px -80px`, opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 520, delay: k * 90, easing: 'cubic-bezier(.3,1.3,.5,1)', fill: 'backwards' });
      });
      if (!busy) toon('chirp', undefined, { vol: 0.3 });
    }
    /* Tier 3: a big pigeon lands on Mookie's roof and bobs its head to the beat. */
    function pigeonIn() {
      if (pigeon) return;
      pigeon = h('div', 'pc-pigeon');
      pigeon.append(photo('pigeon'));
      cam.insertBefore(pigeon, table);
      if (!still) pigeon.animate([{ translate: '-30% -90%', rotate: '-25deg', opacity: 0 }, { translate: '0 0', rotate: '0deg', opacity: 1 }], { duration: 600, easing: 'cubic-bezier(.3,1.3,.5,1)', fill: 'backwards' });
      if (!busy) toon('coo', undefined, { vol: 0.5 });
    }
    /* Tier 4: a party line. A goat and a hen pick up too, at the windows, on little phones. */
    function partyLine() {
      if (guests.length || (busy && !partying)) return;
      const guest = (name, where) => {
        if (!where) return;
        const g = h('div', `pc-guest pc-g-${name}`);
        const m = h('div', 'pc-mini');
        m.innerHTML = MINI; // fixed markup
        g.append(photo(name), m);
        where.prepend(g);
        guests.push(g);
      };
      guest('goat', roomL.querySelector('.pc-window'));
      guest('hen', boss ? booth : roomR.querySelector('.pc-window'));
      if (!busy) {
        toon('bleat', undefined, { vol: 0.35 });
        later(260, () => toon('cluck', undefined, { vol: 0.45 }));
      }
    }

    /* Something sent down the line rides wire f from x0 to x1 (percent); the birds on that wire
       hop to let it by. */
    function along(el, f, x0, x1, beats) {
      birds.append(el);
      const ms = beats * beatMs();
      const frames = Array.from({ length: 9 }, (_, k) => {
        const xx = x0 + ((x1 - x0) * k) / 8;
        return { left: `${f1(xx)}%`, bottom: `calc(${f1(wireY(f) - sagAt(xx))} * var(--u))` };
      });
      el.animate(frames, { duration: ms, easing: 'linear', fill: 'forwards' });
      calls.forEach((c) => {
        if (!c?.el || c.f !== f) return;
        const t = (colX(c.col) - x0) / (x1 - x0);
        if (t >= 0 && t <= 1) later(Math.max(0, t * ms - 90), () => bump(c.el, 'pc-duck'));
      });
      later(ms, () => el.remove());
      return el;
    }
    function earM() {
      return (mHolding ? inSvg(hsM, 12, -26) : null) || rigPt(54, 83);
    }
    function midWire() {
      return Math.floor((wiresN - 1) / 2);
    }
    /* Cream all over a face (either cat's drawing). */
    function creamed(svg, dy = 0) {
      const head = svg.querySelector('.r-head, .k-head');
      head?.append(svgEl(SPLAT.replace('<svg ', `<svg class="pc-splat" x="60" y="${58 + dy}" width="80" height="60" `)));
      // ...and a moment later two cross eyes blink out through the cream.
      later(0.5 * beatMs(), () => head?.append(svgEl(PEEK.replace('<g class="pc-peek">', `<g class="pc-peek" transform="translate(0 ${dy})">`))));
    }
    /* Birds and sparrows: everyone on the wires. */
    function onWires() {
      return [...calls.map((c) => c?.el), ...crowd].filter(Boolean);
    }
    /* Zapped: twice (no strobing), a cat goes black with its skeleton showing, the bones
       following the drawing frame by frame. Reduced motion: once. */
    function xray(who, ms) {
      const kat = who !== 'm';
      const el = kat ? pal.el : cat.el;
      const svg = kat ? palSvg : cat.svg;
      const p = kat ? 'k' : 'r';
      const q = (s) => svg.querySelector(s);
      const balls = kat ? [...svg.querySelectorAll('.k-tail circle')] : [];
      const x = document.createElementNS(NS, 'svg');
      x.setAttribute('class', 'pc-xray');
      x.setAttribute('viewBox', '0 0 200 222');
      x.setAttribute('aria-hidden', 'true');
      x.innerHTML = xrayBones(p, balls.length); // fixed markup
      el.append(x);
      const xq = (s) => x.querySelector(s);
      const links = [
        [q(`.${p}-root`), xq('.x-root'), 'transform'], [q(`.${p}-head`), xq('.x-head'), 'transform'],
        [q('.k-body'), xq('.x-body'), 'transform'], [q('.r-tail'), xq('.x-tail'), 'd'],
        [q(`.${p}-arm-l .${p}-arm`), xq('.x-arm-l'), 'd'], [q(`.${p}-arm-r .${p}-arm`), xq('.x-arm-r'), 'd'],
        [q(`.${p}-arm-l .${p}-paw`), xq('.x-paw-l'), 'transform'], [q(`.${p}-arm-r .${p}-paw`), xq('.x-paw-r'), 'transform'],
      ].filter(([a, b]) => a && b);
      const vert = [...x.querySelectorAll('.x-ball')];
      const sync = () => {
        if (!x.isConnected) return;
        links.forEach(([a, b, attr]) => { const v = a.getAttribute(attr); if (v != null) b.setAttribute(attr, v); });
        balls.forEach((b, i) => {
          vert[i].setAttribute('cx', b.getAttribute('cx') || '0');
          vert[i].setAttribute('cy', b.getAttribute('cy') || '0');
          vert[i].setAttribute('r', f1(Number(b.getAttribute('r') || 0) * 0.42));
        });
        requestAnimationFrame(sync);
      };
      sync();
      const steps = still ? [[0, true], [ms, false]] : [[0, true], [0.42 * ms, false], [0.6 * ms, true], [ms, false]];
      steps.forEach(([t, on]) => later(t, () => el.classList.toggle('pc-xraying', on)));
      later(ms + 30, () => x.remove());
    }

    /* ---- the Prank Caller ---- */

    /* A piece of our own drawing comes loose and flies off (a copy, in the effects layer). */
    function flyOff(el, [dx, dy, spin], ms = 900) {
      if (!el || el.classList.contains('pc-gone')) return;
      const r = el.getBoundingClientRect();
      let bb = null;
      try { bb = el.getBBox(); } catch { /* not drawn */ }
      const markup = el.outerHTML; // our own fixed markup
      el.classList.add('pc-gone');
      if (!bb || !r.width) return;
      const s = document.createElementNS(NS, 'svg');
      s.setAttribute('viewBox', `${f1(bb.x)} ${f1(bb.y)} ${f1(bb.width)} ${f1(bb.height)}`);
      s.setAttribute('class', 'pc-flypiece');
      s.setAttribute('aria-hidden', 'true');
      s.innerHTML = markup;
      const p = local({ x: r.left, y: r.top });
      Object.assign(s.style, { left: `${p.x}px`, top: `${p.y}px`, width: `${r.width}px`, height: `${r.height}px` });
      fx.append(s);
      const u = U() / 4;
      s.animate([
        { transform: 'translate(0, 0) rotate(0deg)' },
        { transform: `translate(${f1(dx * 0.5 * u)}px, ${f1(dy * u)}px) rotate(${spin * 0.5}deg)`, offset: 0.45 },
        { transform: `translate(${f1(dx * u)}px, ${f1((dy + 300) * u)}px) rotate(${spin}deg)`, opacity: 0 },
      ], { duration: ms, easing: 'cubic-bezier(.25,.6,.5,1)', fill: 'forwards' });
      later(ms + 50, () => s.remove());
    }
    /* A hit pulls a piece of the disguise off: the mustache, then the glasses, then the hat. */
    function peel(k) {
      const piece = head.querySelector(['.pc-stache', '.pc-specs', '.pc-fedora'][k] || null);
      if (!piece) { pal.el.classList.add('pc-caught'); return; }
      flyOff(piece, [[-70, -60, -420], [80, -90, 520], [30, -170, 760]][k]);
      toon(['pop', 'sproing', 'whistle-up'][k], undefined, { vol: 0.6 });
    }
    /* A raspberry down the line: a pink wobble from the booth to Mookie's ear. */
    function raspberry() {
      const f = midWire();
      for (let k = 0; k < 5; k++) later(k * 55, () => spark('r', f, -2, '#ff5ab0', 460).classList.add('pc-razz'));
      comic('PFFFT!', pt(64, wireY(f) + 5), 'bad');
      later(300, () => onWires().forEach((b) => bump(b, 'pc-ruffle')));
    }
    /* The prize: his spare disguise rides the top wire over and lands on Mookie's face. */
    function prizeDown() {
      const top = wiresN - 1;
      const s = h('div', 'pc-ride pc-prize');
      s.innerHTML = SPECS; // fixed markup
      along(s, top, 94, 26, 0.5);
      toon('zip', undefined, { vol: 0.5 });
      bubble('Here, keep them!', palPt(100, 6), 800);
      later(0.5 * beatMs(), () => {
        const s2 = h('div', 'pc-prize pc-prize-fly');
        s2.innerHTML = SPECS; // fixed markup
        s2.style.width = `${cat.svg.getBoundingClientRect().width * 0.42}px`;
        lob(s2, local(pt(26, wireY(top) - sagAt(26))), local(rigPt(100, 80)), {
          ms: 0.4 * beatMs(), lift: 24, spin: 360,
          then: () => {
            s2.remove();
            cat.svg.querySelector('.r-head')?.append(svgEl(WORN));
            toon('clink', undefined, { vol: 0.8 });
            sparkle(rigPt(100, 80), 10, 'gold');
            comic('NEW LOOK!', rigPt(100, 0), 'hit');
          },
        });
      });
    }
    /* Caught! What's left of the disguise flies off and he goes red. They laugh, they hang up
       happy, and his spare disguise comes down the line onto Mookie. */
    function bossWin() {
      head.querySelectorAll('.pc-dg:not(.pc-gone)').forEach((el, k) => later(k * 110, () => flyOff(el, [rnd(-90, 90), rnd(-150, -90), rnd(-640, 640)])));
      pal.el.classList.add('pc-caught');
      palMood('shock');
      catMood('shock');
      toon('gong', undefined, { vol: 0.35 });
      comic('BUSTED!', palPt(100, 30), 'big');
      at(0.5, () => {
        bubble('RUSTY?!', rigPt(100, 6), 900);
        toon('ooh', undefined, { vol: 0.45 });
      });
      at(1.0, () => {
        palMood('happy');
        bubble('...hi, Mookie', palPt(100, 6), 800, 'pc-sly');
      });
      at(1.4, () => {
        catMood('happy');
        bump(cat.el, 'pc-laugh');
        bump(pal.el, 'pc-laugh');
        toon('meow', undefined, { vol: 0.4, rate: 1.5 });
        later(150, () => toon('meow', undefined, { vol: 0.4, rate: 1.25 }));
        comic('HA HA HA!', pt(50, 46), 'big');
      });
      at(1.9, () => prizeDown());
      at(2.75, () => hangUp('happy'));
    }
    /* "Special delivery!" A cream pie down the line, out of Mookie's phone and into his face.
       He sends it straight back. Both of them, creamed, slam the phone down. */
    function bossLose() {
      palMood('smug');
      bubble('Special delivery!', palPt(100, 6), 900, 'pc-sly');
      bump(fBase, 'pc-press');
      toon('touchtone', undefined, { vol: 0.4 });
      const f = midWire();
      at(0.35, () => {
        const pie = h('div', 'pc-ride pc-pie');
        pie.innerHTML = PIE; // fixed markup
        along(pie, f, 96, 22, 0.55);
        toon('whistle-down', undefined, { vol: 0.45 });
      });
      at(0.95, () => {
        const pie = h('div', 'pc-pie pc-pie-fly');
        pie.innerHTML = PIE; // fixed markup
        toon('pop', undefined, { vol: 0.7 });
        lob(pie, local(earM()), local(rigPt(100, 86)), {
          ms: 0.22 * beatMs(), lift: 12, spin: 80, s0: 0.5, s1: 1.3,
          then: () => {
            pie.remove();
            creamed(cat.svg, -2);
            toon('splat', undefined, { vol: 0.9 });
            comic('SPLAT!', rigPt(100, 30), 'big');
            catMood('shock');
            shake(260);
          },
        });
      });
      at(1.5, () => {
        pal.mood('happy');
        palHold();
        bump(pal.el, 'pc-cackle');
        comic('HAW HAW HAW!', palPt(100, 20), 'hit');
        toon('honk', undefined, { vol: 0.4 });
      });
      at(1.95, () => {
        catMood('mad');
        const p = mouthM();
        cat.reach(p.x, p.y, 0.2);
        along(h('i', 'pc-ride pc-cream'), f, 22, 94, 0.45);
        toon('slurp', undefined, { vol: 0.6 });
        bubble('Right back at you!', rigPt(100, 6), 800);
      });
      at(2.45, () => {
        creamed(palSvg, 0);
        toon('splat', undefined, { vol: 0.9, rate: 1.1 });
        comic('SPLAT!', palPt(100, 30), 'big');
        palMood('shock');
      });
      at(2.85, () => hangUp('mad'));
    }

    /* ---- wins: every one ends with both of them hanging up happy ---- */

    /* They sing the tune together, the friend a third above, and the birds sing along. */
    function winDuet() {
      catMood('happy');
      palMood('happy');
      const tune = callTones.filter(Boolean);
      const t = tune.length ? tune : unit.slice(0, 3);
      const step = Math.min(0.5, 2 / t.length);
      t.forEach((tone, k) => at(0.2 + k * step, () => {
        const semi = TONES[tone] ?? 0;
        const d = (step * 0.9 * beatMs()) / 1000;
        croon(midiOf(semi), undefined, d, 0.28);
        croon(midiOf(diatonic(semi, 2)), undefined, d, 0.2);
        cat.svg.dataset.mouth = 'open';
        pal.say(step * 0.8 * beatMs(), 'open');
        cat.pose({ r: k % 2 ? -130 : -70 });
        pal.pose({ l: k % 2 ? 130 : 70 });
        floatNote(mouthM(), toneColor(tone), 'on', 60);
        floatNote(mouthF(), toneColor(tone), 'on', 60);
        const c = calls[Math.min(k, cols - 1)];
        if (c?.el) { c.el.classList.add('s-on'); chirp(c.el, step * 0.9); }
      }));
      const end = 0.2 + t.length * step;
      at(end, () => {
        const d = (1.1 * beatMs()) / 1000;
        croon(midiOf(0), undefined, d, 0.24);
        croon(midiOf(4), undefined, d, 0.2);
        croon(midiOf(7), undefined, d, 0.18);
        onWires().forEach((b) => chirp(b, 1.1));
        cat.mood('star');
        cat.pose({ r: -150 });
        pal.pose({ l: 150 });
        comic('♪ AAAH ♪', pt(50, 50), 'big');
        toon('twinkle', undefined, { vol: 0.5 });
      });
      at(Math.max(end + 0.7, 2.3), () => hangUp('happy'));
    }
    /* "Bye!" "Bye!" "You hang up first!" "No, YOU hang up first!" ... On three. */
    function winBye() {
      catMood('happy');
      palMood('happy');
      const lines = [['f', 'Bye!'], ['m', 'Bye!'], ['f', 'You hang up first!'], ['m', 'No, YOU hang up first!'], ['f', 'No, YOU!'], ['m', 'YOU!'], ['f', 'YOU!!']];
      // One bubble each at a time: a new line pops the speaker's last one.
      const said = { m: null, f: null };
      const say = (s, text, ms) => {
        said[s]?.remove();
        said[s] = bubble(text, s === 'm' ? rigPt(100, 6) : palPt(100, 6), ms);
      };
      lines.forEach(([s, text], k) => at(0.1 + k * 0.27, () => {
        say(s, text, 0.5 * beatMs() + 150);
        if (s === 'm') cat.svg.dataset.mouth = 'open';
        else pal.say(200, 'open');
        bump(s === 'm' ? cat.el : pal.el, 'pc-giggle');
        if (k >= 2) toon('squeak', undefined, { vol: 0.2 + k * 0.02, rate: 1 + k * 0.08 });
      }));
      at(2.05, () => {
        said.f?.remove();
        say('m', 'Together! On three!', 0.4 * beatMs() + 200);
        hearts(pt(50, 50), 4);
      });
      let count = null;
      at(2.35, () => { count = comic('1... 2... 3!', pt(50, 56), 'big'); });
      at(2.65, () => {
        count?.remove();
        hangUp('happy', { stagger: 0 });
        comic('CLICK!', pt(50, 36), 'hit');
      });
    }
    /* A fish down the line, and out of Mookie's phone. CHOMP. CHOMP. BURP. */
    function winFish() {
      palMood('happy');
      bubble('Got something for you!', palPt(100, 6), 800);
      const fish = photo('fish', 'pc-fish');
      lob(fish, local(centre(fBase, 0.5, 0)), local(mouthF()), {
        ms: 0.4 * beatMs(), lift: 50, spin: -200, s0: 1, s1: 0.15,
        then: () => { fish.remove(); toon('slurp', undefined, { vol: 0.6 }); },
      });
      at(0.45, () => {
        along(photo('fish', 'pc-ride pc-fishzip'), wiresN - 1, 100, 2, 0.8);
        toon('zip', undefined, { vol: 0.5, rate: 0.7 });
        comic('WHOOSH', pt(50, 82), 'hit');
      });
      at(1.3, () => {
        const fish2 = photo('fish', 'pc-fish pc-got');
        toon('pop', undefined, { vol: 0.8 });
        catMood('shock');
        comic('FISH!', earM(), 'hit');
        const to = rigPt(150, 150);
        lob(fish2, local(earM()), local(to), { ms: 0.35 * beatMs(), lift: 60, spin: 380 });
        later(0.3 * beatMs(), () => cat.reach(to.x, to.y, 0.9));
      });
      at(1.8, () => {
        cat.mood('eat');
        rest();
        toon('chomp', undefined, { vol: 0.7 });
        comic('CHOMP!', rigPt(150, 110), 'hit');
        bump(fx.querySelector('.pc-got'), 'pc-bite');
        hearts(rigPt(100, 40), 4);
      });
      at(2.15, () => {
        toon('chomp', undefined, { vol: 0.7 });
        fx.querySelector('.pc-got')?.classList.add('pc-eaten');
      });
      at(2.5, () => {
        toon('burp', undefined, { vol: 0.6 });
        comic('BURP!', rigPt(100, 30), 'hit');
        hangUp('happy');
      });
    }
    /* "I'm coming over!" The friend jumps clean through both walls, phone and all, for a hug. */
    function winBurst() {
      palMood('happy');
      bubble("I'm coming over!", palPt(100, 6), 800);
      bump(pal.el, 'pc-crouch');
      at(0.5, () => {
        const a = pal.el.getBoundingClientRect();
        const b = cat.el.getBoundingClientRect();
        const dx = b.left + b.width * 0.62 - a.left;
        pal.el.style.zIndex = '7';
        pal.el.animate([
          { translate: '0 0' },
          { translate: `${f1(dx * 0.5)}px ${f1(-box().height * 0.14)}px`, offset: 0.5 },
          { translate: `${f1(dx)}px 0` },
        ], { duration: 0.6 * beatMs(), easing: 'ease-in-out', fill: 'forwards' });
        toon('whistle-up', undefined, { vol: 0.5 });
      });
      at(0.75, () => {
        roomR.append(h('i', 'pc-hole pc-hole-r'));
        roomL.append(h('i', 'pc-hole pc-hole-l'));
        stage.querySelectorAll('.pc-hole').forEach((x) => { x.innerHTML = HOLE; }); // fixed markup
        toon('crash', undefined, { vol: 0.8 });
        comic('CRASH!', pt(50, 34), 'big');
        dust(pt(50, 26), 12);
        shake(400);
      });
      at(1.15, () => {
        catMood('happy');
        palMood('happy');
        cat.pose({ r: -150 });
        pal.pose({ l: 150 });
        hearts(pt(36, 52), 6);
        toon('purr', undefined, { vol: 0.7 });
        comic('HUG!', pt(36, 62), 'hit');
      });
      at(2.3, () => hangUp('happy'));
    }
    /* The friend purrs down the line: the wires hum, the birds melt, and so does Mookie. */
    function winPurr() {
      pal.mood('sleepy');
      palHold();
      toon('purr', undefined, { vol: 0.9 });
      comic('PRRRRR', palPt(100, 30), 'hit');
      wires.classList.add('pc-hum');
      for (let f = 0; f < wiresN; f++) {
        for (let k = 0; k < 3; k++) at(0.15 + k * 0.25 + f * 0.05, () => spark('r', f, -2, '#ffb3c8', 0.7 * beatMs()).classList.add('pc-purrwave'));
      }
      at(0.6, () => onWires().forEach((b) => b.classList.add('pc-melt')));
      at(0.9, () => {
        cat.mood('purr');
        rest();
        bump(cat.el, 'pc-vibe');
        toon('purr', undefined, { vol: 0.8, rate: 1.2 });
        comic('PRRRRR', rigPt(100, 10), 'hit');
        hearts(rigPt(100, 40), 5);
      });
      at(1.7, () => hearts(pt(50, 80), 6));
      at(2.3, () => {
        wires.classList.remove('pc-hum');
        hangUp('happy');
      });
    }
    /* MWAH! A kiss down the line: the birds swoon as it goes by, and it lands on his cheek. */
    function winKiss() {
      palMood('happy');
      pal.say(500, 'o');
      toon('mwah', undefined, { vol: 0.8 });
      comic('MWAH!', palPt(100, 30), 'hit');
      const top = wiresN - 1;
      at(0.3, () => {
        const lips = h('div', 'pc-ride pc-lips');
        lips.innerHTML = LIPS; // fixed markup
        along(lips, top, 98, 4, 0.8);
        calls.forEach((c) => {
          if (!c?.el) return;
          const t = (98 - colX(c.col)) / 94;
          later(t * 0.8 * beatMs(), () => { c.el.classList.add('pc-swoon'); hearts(centre(c.el), 2); });
        });
      });
      at(1.15, () => {
        const l2 = h('div', 'pc-lips pc-lips-fly');
        l2.innerHTML = LIPS; // fixed markup
        lob(l2, local(earM()), local(rigPt(128, 96)), {
          ms: 0.3 * beatMs(), lift: 30, spin: 20,
          then: () => {
            l2.remove();
            cat.svg.querySelector('.r-head')?.append(svgEl(LIPS.replace('<svg ', '<svg class="pc-kissmark" x="115" y="84" width="27" height="18" ')));
            toon('mwah', undefined, { vol: 0.7, rate: 1.15 });
          },
        });
      });
      at(1.6, () => {
        cat.mood('star');
        rest();
        bump(cat.el, 'pc-swoony');
        hearts(rigPt(100, 40), 8);
        toon('slide-up', undefined, { vol: 0.4 });
      });
      at(2.4, () => hangUp('happy'));
    }

    /* ---- fails: every one ends with both of them slamming the phone down, mad ---- */

    /* Static! It crackles along every wire, frazzles the birds and goes down both phones. */
    function failZap() {
      toon('crackle', undefined, { vol: 0.8 });
      toon('zap', undefined, { vol: 0.7 });
      flashSpeed('pc-flash');
      for (let f = 0; f < wiresN; f++) {
        const z = h('i', 'pc-bolt');
        z.innerHTML = bolt(400, 24, 18).replace('<svg ', '<svg preserveAspectRatio="none" '); // fixed markup
        z.style.setProperty('--y', f1(wireY(f) - SAG / 2));
        birds.append(z);
        later(0.9 * beatMs(), () => z.remove());
      }
      comic('ZZZAP!', pt(50, 86), 'big');
      onWires().forEach((b) => b.classList.add('pc-frazzled'));
      at(0.35, () => {
        cat.mood('shock');
        hold();
        cat.svg.classList.add('furry');
        cat.fluff(2.4);
        pal.mood('shock');
        palHold();
        pal.poof(2);
        bump(cat.el, 'pc-zapped');
        bump(pal.el, 'pc-zapped');
        xray('m', Math.max(560, 0.8 * beatMs()));
        xray('f', Math.max(560, 0.8 * beatMs()));
        toon('zap', undefined, { vol: 0.8, rate: 0.8 });
        shake(400);
      });
      at(1.1, () => {
        onWires().forEach((b, k) => later(k * 50, () => b.classList.add('pc-fall')));
        toon('flop', undefined, { vol: 0.4 });
        comic('...ow', pt(50, 70), 'bad');
      });
      at(1.5, () => hangUp('mad'));
    }
    /* A crossed line: a goat climbs the pole with its own phone, MEHHH, and chews the line in two. */
    function failGoat() {
      toon('crackle', undefined, { vol: 0.7 });
      comic('CROSSED LINE!', pt(50, 58), 'bad');
      onWires().forEach((b) => b.classList.add('pc-flyoff'));
      const goat = h('div', 'pc-climber');
      const m = h('div', 'pc-mini');
      m.innerHTML = MINI; // fixed markup
      goat.append(photo('goat'), m);
      goat.style.setProperty('--y', f1(wireY(0)));
      cam.insertBefore(goat, table);
      toon('sproing', undefined, { vol: 0.5 });
      at(0.35, () => {
        toon('bleat', undefined, { vol: 0.9 });
        bubble('MEHHHH!', centre(goat, 0.5, 0), 900);
        catMood('shock');
        palMood('shock');
      });
      at(0.9, () => bubble('Who is THIS?!', rigPt(100, 6), 800));
      let chomp = null;
      at(1.2, () => {
        bump(goat, 'pc-chew');
        [0, 160, 320].forEach((d, k) => later(d, () => toon('chomp', undefined, { vol: 0.8, rate: 1 + k * 0.1 })));
        chomp = comic('CHOMP CHOMP', pt(27, 85), 'hit');
      });
      at(1.65, () => {
        chomp?.remove();
        wires.classList.add('pc-snapped');
        ['l', 'r'].forEach((side) => {
          const half = wireSvg.cloneNode(true);
          half.setAttribute('class', `pc-half pc-half-${side}`);
          wires.append(half);
        });
        lights.classList.add('pc-gone');
        toon('sproing', undefined, { vol: 0.7, rate: 0.7 });
        comic('SNAP!', pt(50, 80), 'big');
      });
      at(2.0, () => hangUp('mad'));
      at(2.7, () => bubble('meh.', centre(goat, 0.5, 0), 700));
    }
    /* They talk with their hands so much the cords wind round and round them both, tighter and
       tighter, then YANK. */
    function failTangle() {
      bubble('...and THEN...', rigPt(100, 6), 700);
      cat.pose({ r: -150 });
      pal.pose({ l: 150 });
      bump(cat.el, 'pc-twirl');
      bump(pal.el, 'pc-twirl');
      toon('swish', undefined, { vol: 0.5 });
      tangled = 1;
      at(0.4, () => {
        tangled = 2;
        bump(cat.el, 'pc-twirl');
        bump(pal.el, 'pc-twirl');
        toon('swish', undefined, { vol: 0.5, rate: 1.2 });
      });
      at(0.8, () => {
        tangled = 3;
        cat.mood('shock');
        pal.mood('shock');
        bump(cat.el, 'pc-squeeze');
        bump(pal.el, 'pc-squeeze');
        toon('creak', undefined, { vol: 0.6 });
        comic('UH OH', pt(50, 50), 'bad');
      });
      at(1.3, () => {
        toon('boing', undefined, { vol: 0.7 });
        comic('YANK!', pt(50, 40), 'big');
        cat.svg.classList.add('furry');
        cat.fluff(1.8);
        pal.poof(1.8);
        shake(300);
      });
      at(1.8, () => {
        tangled = 0;
        cordSvg.querySelectorAll('.pc-wrap').forEach((p) => p.remove());
        toon('pop', undefined, { vol: 0.6 });
        dust(rigPt(100, 160), 6);
        dust(palPt(100, 160), 6);
        cat.svg.classList.remove('furry');
        hangUp('mad');
      });
    }
    /* The friend's had enough and hangs up first. Mookie talks on... to the dial tone. */
    function failDialtone() {
      palMood('mad');
      bubble('Ugh. Bye!', palPt(100, 6), 700);
      hangF('mad');
      at(0.45, () => {
        cat.svg.dataset.mouth = 'open';
        bubble('...so anyway, then I...', rigPt(100, 6), 800);
      });
      at(0.9, () => {
        toon('dialtone', undefined, { vol: 0.5 });
        comic('BZZZZZ', earM(), 'bad');
        cat.mood('shock');
        cat.pose({ l: 95 });
        cat.look(-1, -0.3);
        bump(hsM, 'pc-buzz');
      });
      at(1.5, () => {
        cat.mood('sad');
        hold();
        bubble('Hello? HELLO?!', rigPt(100, 6), 800);
      });
      at(2.1, () => hangUp('mad'));
    }
    /* Wrong number! The friend's side swaps for a bulldog's: WOOF. */
    function failWrong() {
      toon('crackle', undefined, { vol: 0.6 });
      const panel = h('div', 'pc-panel');
      const m = h('div', 'pc-mini');
      m.innerHTML = MINI; // fixed markup
      panel.append(h('i', 'pc-panel-wall'), photo('dog'), m);
      cam.append(panel);
      toon('swish', undefined, { vol: 0.5 });
      at(0.3, () => {
        toon('woof', undefined, { vol: 0.9 });
        comic('WOOF!', centre(panel, 0.5, 0.3), 'big');
        catMood('shock');
        cat.svg.classList.add('furry');
        cat.fluff(2);
        shake(300);
      });
      at(0.85, () => {
        bubble('Wrong number!', rigPt(100, 6), 800);
        cat.svg.classList.remove('furry');
      });
      at(1.25, () => {
        toon('woof', undefined, { vol: 0.8, rate: 0.85 });
        bump(panel, 'pc-growl');
        comic('GRRR', centre(panel, 0.5, 0.35), 'bad');
      });
      at(1.7, () => {
        panel.classList.add('pc-out');
        palMood('mad');
        bubble('Mookie?!', palPt(100, 6), 700);
      });
      at(2.1, () => hangUp('mad'));
    }
    /* "Can you hold?" Hold music. The clock spins, the cobwebs grow, his beard grows, and the
       friend nods off. */
    function failHold() {
      bubble('Can you hold?', palPt(100, 6), 700);
      bump(fBase, 'pc-press');
      toon('ting', undefined, { vol: 0.5 });
      at(0.35, () => {
        toon('holdmusic', undefined, { vol: 0.45 });
        const sign = h('div', 'pc-holdsign', 'PLEASE HOLD');
        sign.style.setProperty('--y', f1(wireY(midWire()) - SAG));
        birds.append(sign);
        for (let k = 0; k < 4; k++) later(k * 0.45 * beatMs(), () => floatNote(earM(), '#c9ced8', '', 40));
        pal.mood('sleepy');
        palHold();
      });
      at(0.75, () => {
        const clock = h('div', 'pc-clock');
        clock.innerHTML = CLOCK; // fixed markup
        const p = local(rigPt(178, 30));
        clock.style.left = `${p.x}px`;
        clock.style.top = `${p.y}px`;
        fx.append(clock);
        cat.mood('sad');
        hold();
      });
      at(1.1, () => {
        const web = h('div', 'pc-web');
        web.innerHTML = WEB; // fixed markup
        const p = local(rigPt(52, 20));
        web.style.left = `${p.x}px`;
        web.style.top = `${p.y}px`;
        fx.append(web);
        cat.svg.querySelector('.r-head')?.append(svgEl(BEARD));
        requestAnimationFrame(() => cat.svg.classList.add('pc-bearded'));
        cat.mood('yawn');
        hold();
        toon('yawn', undefined, { vol: 0.5 });
        later(300, () => toon('snore', undefined, { vol: 0.6 }));
      });
      at(2.0, () => {
        pal.mood('shock');
        palHold();
        bubble('Oh! Who is this?', palPt(100, 6), 700);
      });
      at(2.35, () => hangUp('mad'));
    }
  },
};
