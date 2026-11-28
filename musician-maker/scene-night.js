/* Night Calls, do re mi only. Mookie on the back fence under a big full moon sings to the alley
   cats, or plays them a toy piano. One of five nights takes turns (THEMES): a backyard, city
   rooftops, a junkyard, a graveyard, the rooftops of Paris.
   The call: Auntie Patina, a bronze cat from Egypt (664-30 BCE) with googly eyes, sings it from
   the chimney of the building across the alley. Each note lights a window: one floor per note
   of the unit (low to high), one window across per note, so the lit windows are the tune.
   The response: each note the learner sings or plays lights its window again, gold on time,
   silver close, red way off (a wrong note lights the wrong floor, red), and a pair of eyes opens
   in the dark below. The eyes creep closer with every note.
   Mookie's act is how the learner answers: Sing It, he sings to the moon; Play It, a toy piano
   with a key per note of the unit, in the notes' colours.
   The alley parties as the combo grows: fireflies; two backup singers on the fence, who sing a
   third above every note he plays; a cat in a trash can crashing the lids; and at the top the
   northern lights, and the moon smiles.
   Win (random, never twice running): the alley choir sings the tune back in harmony; a conga
   line along the fence; a new friend brings a fish skeleton; a rose from a balcony; a cat
   pyramid howls at the moon and the moon winks; a trash-can drum circle.
   Miss: the eyes turn red and the mean cats come out. A scarred tomcat gang rises from the bins,
   he poofs up and flees up a tree; he hides in a trash can and the lid clangs shut; a biker
   with an eyepatch revs a tiny motorcycle and he faints, legs up; dozens of red eyes, and he
   puffs up like a balloon and floats away; the neighbour throws a boot; the mean cats out-yowl
   him with a terrible diss song.
   Boss: Big Tom, a huge one-eyed tomcat on the roof, and his three henchcats in the alley. He
   sings the call himself. Each hit wins a henchcat over to Mookie's side; a miss and Big Tom
   hisses, and the blast slides Mookie back along the fence. Beat him and his tough face cracks,
   he sobs and joins in, in falsetto, and gives Mookie his spiked collar; lose and the gang
   chases Mookie off.
   Any unit's notes: the floors, the piano's keys and the harmony come from the unit's tones
   (make's tones, MTONES by default), and the windows across from its longest tune.
   The photos are public domain museum pieces and NASA's moon (props/CREDITS.txt). Fixed markup
   only: nothing a learner types goes in here (call syllables are do, re, mi). */

import { rigMookie } from './rig.js';
import { fur } from './cats.js';
import { toon, hit as hitSound, croon } from './sound.js';
import { gagDeck } from './gags.js';
import { callBubble } from './speech.js';
import { toneColor } from './tune.js';
import { MTONES, patternsFor, byId } from './steps.js';
import { TONES } from '/assets/patterns/patterns.js';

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
const INK = '#17171b';
// Reduced motion: the alley keeps still between the big moments.
const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
function seeded(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

const GAGS = {
  win: { choir: 'The alley choir sings it back in harmony', conga: 'A conga line along the fence', fish: 'A new friend brings a fish skeleton', rose: 'A rose from a balcony', pyramid: 'A cat pyramid howls, and the moon winks', drums: 'A trash-can drum circle' },
  fail: { gang: 'The tomcat gang, a poof, and up a tree', trashcan: 'Into a trash can, and the lid clangs shut', biker: 'A biker revs, and he faints legs-up', balloon: 'Red eyes everywhere, and he floats away', boot: 'The neighbour throws a boot', diss: 'Out-yowled by a terrible diss song' },
};
const winGag = gagDeck(['choir', 'choir', 'conga', 'fish', 'rose', 'pyramid', 'drums'], () => nightCalls.gagsOn?.win);
const failGag = gagDeck(['gang', 'gang', 'trashcan', 'biker', 'balloon', 'boot', 'diss'], () => nightCalls.gagsOn?.fail);

/* Five nights, one per game in turn: the sky, the skyline, the fence and the building across
   the alley change together (scene-night.css, [data-theme]). */
const THEMES = ['yard', 'roofs', 'junk', 'grave', 'paris'];
let themeAt = Math.floor(Math.random() * THEMES.length);
const nextTheme = () => THEMES[themeAt++ % THEMES.length];

/* Harmony: the note so many steps up (or down) the major scale, in semitones from do. */
const SCALE = [0, 2, 4, 5, 7, 9, 11];
export function diatonic(semi, steps) {
  const oct = Math.floor(semi / 12);
  const pc = semi - oct * 12;
  let d = SCALE.indexOf(pc);
  if (d < 0) d = SCALE.filter((x) => x < pc).length - 1; // a chromatic note: the step below
  const k = d + steps;
  return SCALE[((k % 7) + 7) % 7] + 12 * (oct + Math.floor(k / 7));
}

/* The windows across: the unit's longest tune (3 for do re mi), at least 3. */
function longestTune() {
  let n = 3;
  try {
    for (const id of patternsFor('any', 'tonal')) n = Math.max(n, byId(id)?.tones?.length || 0);
  } catch { /* the default */ }
  return Math.min(n, 8);
}

/* ---------------- drawings ---------------- */

/* The alley cats, sitting, front view (100 x 110, the ground at 106). Friends are round and
   soft; the mean ones are scruffy, with torn ears, scars, a band-aid, a toothpick or an
   eyepatch. Faces swap by class (scene-night.css): sing, joy, love, hiss. */
const KINDS = {
  ginger: { fur: '#e58b3a', dark: '#a9561c', belly: '#f8dcb4', eye: '#86d46a', stripes: true },
  calico: { fur: '#f6f0e4', dark: '#b9ad98', belly: '#fffaf0', eye: '#e9b93a', spots: ['#e58b3a', '#2b2b31'] },
  grey: { fur: '#8f96a5', dark: '#5d6372', belly: '#dadde5', eye: '#f2c94c', stripes: true },
  tux: { fur: '#25252c', dark: '#4a4a56', belly: '#f7f6f1', eye: '#a4e37c', socks: true },
  snow: { fur: '#f8f6f1', dark: '#c9c2b6', belly: '#ffffff', eye: '#6cb8f2', bow: true },
  siamese: { fur: '#f0e3c9', dark: '#6e4c34', belly: '#faf2e2', eye: '#5aa9ff', points: true },
  scrapper: { fur: '#60636b', dark: '#35373d', belly: '#8b8e96', eye: '#f2e24c', mean: true, scar: true, notch: true },
  mange: { fur: '#7d5f40', dark: '#45331f', belly: '#a68a6c', eye: '#d8f24c', mean: true, bandaid: true, notch: true },
  ratty: { fur: '#26262c', dark: '#4a4a55', belly: '#3a3a44', eye: '#ff6a3c', mean: true, pick: true, scar: true },
  spike: { fur: '#c76b2b', dark: '#6e3412', belly: '#e4a46c', eye: '#f2e24c', mean: true, eyepatch: true, notch: true },
};
export const FRIENDS = ['ginger', 'calico', 'grey', 'tux', 'snow', 'siamese'];
export const MEANIES = ['scrapper', 'mange', 'ratty', 'spike'];
const heart = (x, y, s = 1, fill = '#ff4f7a') => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 4 C-9 -3 -5 -9 0 -4.5 C5 -9 9 -3 0 4 Z" fill="${fill}" stroke="#a3123a" stroke-width=".8"/>`;
function catSvg(name) {
  const k = KINDS[name] || KINDS.ginger;
  const seed = name.length * 7 + name.charCodeAt(0);
  const mean = !!k.mean;
  const E = `stroke="${k.dark}" stroke-width="1.4" stroke-linejoin="round"`;
  const body = mean ? fur(50, 86, 18, 21, { tufts: 12, amp: 3.2, seed, flat: 106, top: 0.82 }) : 'M32 106 C27 86 31 64 50 61 C69 64 73 86 68 106 Z';
  const head = mean ? `<path d="${fur(50, 40, 22, 18, { tufts: 15, amp: 2.8, seed: seed + 2, bottom: 1.12 })}" fill="${k.fur}" ${E}/>` : `<ellipse cx="50" cy="40" rx="23" ry="19" fill="${k.fur}" ${E}/>`;
  const tail = mean ? 'M64 100 Q86 102 86 88 L93 81 L84 73' : 'M64 100 Q90 100 88 78 Q87 64 78 60';
  const earL = k.notch ? 'M29 38 L28.6 25 L34 22 L28 12 L47 27 Z' : 'M29 38 L28 12 L47 27 Z';
  const earFur = k.points ? k.dark : k.fur;
  const paw = k.socks ? k.belly : k.points ? k.dark : k.fur;
  const eye = (cx) => `<ellipse cx="${cx}" cy="39" rx="5.6" ry="6.2" fill="${k.eye}" stroke="${INK}" stroke-width="1"/>
      <ellipse cx="${cx}" cy="40" rx="${mean ? 1.3 : 2.4}" ry="4.6" fill="#111"/><circle cx="${cx + 1.8}" cy="36.6" r="1.5" fill="#fff"/>`;
  const lids = mean ? `<path d="M34.5 29 V33 L48 38.5 V29 Z M65.5 29 V33 L52 38.5 V29 Z" fill="${k.fur}"/>
      <path d="M34 33 L48 38.4 M66 33 L52 38.4" stroke="${k.dark}" stroke-width="2.6" stroke-linecap="round"/>` : '';
  return `<svg viewBox="0 0 100 110" aria-hidden="true">
  <path class="ac-tail" d="${tail}" fill="none" stroke="${k.fur}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="${body}" fill="${k.fur}" ${E}/>
  ${k.spots ? `<path d="M57 72 Q70 75 67 97 Q58 93 57 72 Z" fill="${k.spots[1]}"/><path d="M33 90 Q38 82 44 88 Q42 98 34 100 Z" fill="${k.spots[0]}"/>` : ''}
  <path d="M42 106 C39 92 43 78 50 76 C57 78 61 92 58 106 Z" fill="${k.belly}"/>
  ${k.stripes ? `<g stroke="${k.dark}" stroke-width="2.4" fill="none" stroke-linecap="round"><path d="M33 82 Q38 84 38 90 M32 94 Q37 96 37 101 M67 82 Q62 84 62 90 M68 94 Q63 96 63 101"/></g>` : ''}
  <g class="ac-paws"><ellipse cx="42" cy="105" rx="7" ry="4.4" fill="${paw}" ${E}/><ellipse cx="58" cy="105" rx="7" ry="4.4" fill="${paw}" ${E}/></g>
  <g class="ac-head">
    <path d="${earL}" fill="${earFur}" ${E}/><path d="M71 38 L72 12 L53 27 Z" fill="${earFur}" ${E}/>
    <path d="M32.5 33 L32 19 L43 27.5 Z M67.5 33 L68 19 L57 27.5 Z" fill="#e9a3ad"/>
    ${head}
    ${k.spots ? `<path d="M28 36 Q29 22 45 22 Q43 33 34 41 Z" fill="${k.spots[0]}"/><path d="M57 22 Q70 23 72.5 35 Q63 31 57 22 Z" fill="${k.spots[1]}"/>` : ''}
    ${k.stripes ? `<g stroke="${k.dark}" stroke-width="2.2" stroke-linecap="round"><path d="M44 23 L46 29 M50 22 V29 M56 23 L54 29 M28 41 H33 M67 41 H72"/></g>` : ''}
    ${k.points ? `<ellipse cx="50" cy="46" rx="11.5" ry="9" fill="${k.dark}" opacity=".85"/>` : `<ellipse cx="50" cy="47.5" rx="9.5" ry="5.6" fill="${k.belly}" opacity=".9"/>`}
    <g class="ac-eyes">${eye(41)}${eye(59)}${lids}</g>
    <g class="ac-happy" stroke="${INK}" stroke-width="2.4" fill="none" stroke-linecap="round"><path d="M35 40 Q41 33 47 40"/><path d="M53 40 Q59 33 65 40"/></g>
    <g class="ac-love">${heart(41, 39, 1)}${heart(59, 39, 1)}</g>
    <path d="M47.4 45 H52.6 L50 48.2 Z" fill="#c96f7b"/>
    <path class="ac-m-w" d="M50 48.2 Q47.5 52.5 44.5 50.5 M50 48.2 Q52.5 52.5 55.5 50.5" stroke="${INK}" stroke-width="1.4" fill="none" stroke-linecap="round"/>
    <path class="ac-m-open" d="M44.5 50 Q50 61 55.5 50 Q50 52.5 44.5 50 Z" fill="#7a2a35" stroke="${INK}" stroke-width="1.2"/>
    <g class="ac-m-sneer"><path d="M43 52 Q50 48.5 57.5 53" stroke="${INK}" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M53.4 51.3 L55 55.6 L56.6 52.1 Z" fill="#fff" stroke="${INK}" stroke-width=".6"/></g>
    <g class="ac-m-hiss"><path d="M41.5 49 Q50 64 58.5 49 Q50 52 41.5 49 Z" fill="#4a0c14" stroke="${INK}" stroke-width="1.2"/><path d="M44.2 50 L45.8 54.6 L47.4 50.6 Z M52.6 50.6 L54.2 54.6 L55.8 50 Z" fill="#fff"/></g>
    <g stroke="${mean ? '#c9c9c9' : '#fff'}" stroke-width="1" opacity=".8" stroke-linecap="round"><path d="M42 47 L24 44 M42 49.5 L25 51 M58 47 L76 44 M58 49.5 L75 51"/></g>
    ${k.scar ? `<path d="M56 29 L62 49" stroke="#e7909a" stroke-width="2" stroke-linecap="round"/><path d="M56.4 33 L60.4 32 M57.4 37 L61.4 36 M58.4 41 L62.4 40 M59.4 45 L63.4 44" stroke="#6a3a40" stroke-width=".9"/>` : ''}
    ${k.bandaid ? '<g transform="rotate(-24 36 26)"><rect x="29" y="23" width="14" height="6" rx="3" fill="#f1c9a2" stroke="#b8865a" stroke-width=".8"/><rect x="34" y="23.5" width="4" height="5" fill="#e3b088"/></g>' : ''}
    ${k.pick ? '<path class="ac-pick" d="M55 52 L69 57" stroke="#e8d3a0" stroke-width="1.7" stroke-linecap="round"/>' : ''}
    ${k.eyepatch ? '<g class="ac-patch"><path d="M29 31 L71 29" stroke="#111" stroke-width="1.6"/><ellipse cx="59" cy="39" rx="7.6" ry="7.2" fill="#111"/></g>' : ''}
    ${mean ? '' : '<g fill="#f08a9a" opacity=".45"><ellipse cx="33.5" cy="47" rx="4.5" ry="2.6"/><ellipse cx="66.5" cy="47" rx="4.5" ry="2.6"/></g>'}
    ${k.bow ? '<g transform="translate(64 23) rotate(18)"><path d="M0 0 L-8 -5 Q-10 0 -8 5 Z M0 0 L8 -5 Q10 0 8 5 Z" fill="#e8467c" stroke="#a8204e" stroke-width="1"/><circle r="2.3" fill="#c42e62"/></g>' : ''}
  </g></svg>`;
}

/* Big Tom (200 x 210): grizzled, jowly, one eye scarred shut, a torn ear and a bent one, a fish
   bone for a toothpick and a spiked collar. Faces swap with data-mood: smug, hiss, shock,
   sob, falsetto; .nc-cracked puts the crack in his tough face. */
const TOM_FUR = '#78716b';
const TOM_DARK = '#4a4440';
const TOM_LIGHT = '#b8afa6';
const TOM_EDGE = '#2c2724';
/* Silver spikes along a collar (a quadratic curve), pointing out from it. */
function spikes(n, [x0, y0], [cx, cy], [x1, y1], len, w, fill, stroke) {
  let out = '';
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1;
    const y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1;
    const dx = 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx);
    const dy = 2 * (1 - t) * (cy - y0) + 2 * t * (y1 - cy);
    const l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l;
    const ny = dx / l; // pointing down and out from the curve
    const tx = dx / l;
    const ty = dy / l;
    const f = (v) => v.toFixed(1);
    out += `<path d="M${f(x - tx * w)} ${f(y - ty * w)} L${f(x + nx * len)} ${f(y + ny * len)} L${f(x + tx * w)} ${f(y + ty * w)} Z" fill="${fill}" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>`;
  }
  return out;
}
const TOM = (() => {
  const body = fur(100, 152, 60, 52, { tufts: 26, amp: 6, seed: 71, flat: 204, top: 0.85 });
  const belly = fur(100, 166, 30, 34, { tufts: 12, amp: 4, seed: 73, flat: 200 });
  const head = fur(100, 78, 58, 44, { tufts: 28, amp: 5, seed: 79, bottom: 1.18 });
  const E = `stroke="${TOM_EDGE}" stroke-width="1.6" stroke-linejoin="round"`;
  return `<path class="bt-tail" d="M148 196 Q192 194 188 162 Q186 142 197 128" fill="none" stroke="${TOM_FUR}" stroke-width="16" stroke-linecap="round"/>
  <path d="${body}" fill="${TOM_FUR}" ${E}/>
  <path d="${belly}" fill="${TOM_LIGHT}"/>
  <g stroke="${TOM_DARK}" stroke-width="5" fill="none" stroke-linecap="round"><path d="M50 140 Q58 146 56 156 M46 164 Q56 168 54 178 M150 140 Q142 146 144 156 M154 164 Q144 168 146 178"/></g>
  <ellipse cx="70" cy="200" rx="20" ry="10" fill="${TOM_FUR}" ${E}/><ellipse cx="130" cy="200" rx="20" ry="10" fill="${TOM_FUR}" ${E}/>
  <path d="M120 194 l-2 -7 l4 5 M128 192 l0 -8 l3 7 M136 194 l2 -7 l1 7" fill="#fff" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/>
  <g class="bt-collar"><path d="M50 116 Q100 140 150 116" stroke="#1d1d22" stroke-width="12" fill="none" stroke-linecap="round"/>
    ${spikes(9, [50, 116], [100, 140], [150, 116], 10, 3.6, '#e1e4ea', '#6b7180')}
    <circle cx="100" cy="133" r="5" fill="#c9ced8" stroke="#6b7180" stroke-width="1.2"/></g>
  <g class="bt-head">
    <path d="M52 66 L44 14 L61 31 L67 22 L90 40 Z" fill="${TOM_FUR}" ${E}/><path d="M56 56 L52 28 L62 38 L66 33 L80 42 Z" fill="#9a6a68"/>
    <path d="M148 66 L158 24 L112 40 Z" fill="${TOM_FUR}" ${E}/><path d="M158 24 L170 40 L152 40 Z" fill="${TOM_FUR}" ${E}/>
    <path d="${head}" fill="${TOM_FUR}" ${E}/>
    <path d="M84 46 L90 34 L100 46 L110 34 L116 46" stroke="${TOM_DARK}" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M46 70 H58 M44 80 H56 M142 70 H154 M144 80 H156" stroke="${TOM_DARK}" stroke-width="3.5" stroke-linecap="round"/>
    <ellipse cx="74" cy="101" rx="25" ry="15" fill="${TOM_LIGHT}"/><ellipse cx="126" cy="101" rx="25" ry="15" fill="${TOM_LIGHT}"/>
    <path d="M60 76 Q73 82 86 76" stroke="${TOM_EDGE}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    <path d="M70 52 L76 98" stroke="#d98a92" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M66.5 62 L78 60.5 M67.6 72 L79.1 70.5 M68.7 82 L80.2 80.5 M69.8 92 L81.3 90.5" stroke="#5a3434" stroke-width="1.8" stroke-linecap="round"/>
    <g class="bt-glare"><ellipse cx="126" cy="76" rx="13" ry="12" fill="#d4dc4a" stroke="${TOM_EDGE}" stroke-width="1.6"/><ellipse cx="126" cy="77" rx="3" ry="10" fill="#111"/>
      <circle cx="130" cy="71" r="2.4" fill="#fff" opacity=".8"/><path d="M110 58 L144 62 V71 L110 66 Z" fill="${TOM_FUR}"/>
      <path d="M108 62 L146 70" stroke="${TOM_DARK}" stroke-width="5.5" stroke-linecap="round"/></g>
    <g class="bt-wide"><circle cx="126" cy="74" r="16" fill="#f4f2e2" stroke="${TOM_EDGE}" stroke-width="1.8"/><circle cx="126" cy="76" r="3.4" fill="#111"/>
      <path d="M110 52 Q126 44 144 54" stroke="${TOM_DARK}" stroke-width="5" fill="none" stroke-linecap="round"/></g>
    <g class="bt-teary"><path d="M111 78 Q126 69 141 78" stroke="${TOM_EDGE}" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M108 60 Q126 66 146 58" stroke="${TOM_DARK}" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path class="bt-tear" d="M116 82 Q110 112 116 146" stroke="#8fd0ff" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path class="bt-tear" d="M136 82 Q144 112 138 146" stroke="#8fd0ff" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path class="bt-tear" d="M64 82 Q58 112 64 146" stroke="#8fd0ff" stroke-width="6" fill="none" stroke-linecap="round"/></g>
    <g class="bt-happy"><path d="M111 80 Q126 66 141 80" stroke="${TOM_EDGE}" stroke-width="4" fill="none" stroke-linecap="round"/></g>
    <path d="M91 89 H109 L100 99 Z" fill="#9a5a5a" stroke="${TOM_EDGE}" stroke-width="1.4" stroke-linejoin="round"/>
    <g class="bt-m-sneer"><path d="M78 112 Q100 104 124 114" stroke="${TOM_EDGE}" stroke-width="3.2" fill="none" stroke-linecap="round"/>
      <path d="M112 109 L115.5 119 L119 110.5 Z" fill="#fff" stroke="${TOM_EDGE}" stroke-width="1"/>
      <g class="bt-pick" transform="translate(122 112) rotate(16)"><path d="M0 0 H26" stroke="#efe9d8" stroke-width="2.2"/><path d="M6 -4 V4 M11 -5 V5 M16 -4 V4" stroke="#efe9d8" stroke-width="1.6"/><path d="M26 0 L32 -5 M26 0 L32 5" stroke="#efe9d8" stroke-width="2"/></g></g>
    <g class="bt-m-hiss"><path d="M74 104 Q100 138 126 104 Q100 112 74 104 Z" fill="#5a1018" stroke="${TOM_EDGE}" stroke-width="2"/>
      <path d="M82 106 L86.5 118 L91 107.5 Z M109 107.5 L113.5 118 L118 106 Z" fill="#fff"/><path d="M92 124 Q100 116 108 124 Q100 130 92 124 Z" fill="#d9667a"/></g>
    <g class="bt-m-sob"><path d="M78 114 Q85 104 92 113 Q100 121 108 113 Q115 104 122 114 Q100 130 78 114 Z" fill="#5a1018" stroke="${TOM_EDGE}" stroke-width="1.8"/></g>
    <ellipse class="bt-m-o" cx="100" cy="114" rx="6.5" ry="8.5" fill="#5a1018" stroke="${TOM_EDGE}" stroke-width="1.6"/>
    <g stroke="#e8e8e8" stroke-width="1.6" opacity=".7" stroke-linecap="round"><path d="M80 104 L34 97 M80 109 L35 114 M120 104 L166 97 M120 109 L165 114"/></g>
    <path class="bt-crack" d="M100 34 L93 48 L104 58 L94 70 L103 80 M93 48 L84 50 M104 58 L113 61" stroke="#151515" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <g class="bt-blush" fill="#e58a9a" opacity=".55"><ellipse cx="64" cy="104" rx="11" ry="5.5"/><ellipse cx="136" cy="104" rx="11" ry="5.5"/></g>
  </g>`;
})();
/* Big Tom's spiked collar, on its own (the prize he gives away). */
const COLLAR = `<svg viewBox="0 0 110 40" aria-hidden="true"><path d="M5 6 Q55 30 105 6" stroke="#1d1d22" stroke-width="10" fill="none" stroke-linecap="round"/>
  ${spikes(8, [5, 6], [55, 30], [105, 6], 9, 3.2, '#e1e4ea', '#6b7180')}<circle cx="55" cy="23" r="4.5" fill="#c9ced8" stroke="#6b7180" stroke-width="1.2"/></svg>`;

/* The toy piano, drawn into Mookie's own drawing (rig.js, 200 x 222) in front of his body and
   behind his arms, so his paws come down on its keys: a key per note of the unit, low on the
   left, in the notes' colours, and a black key between whole steps, for show. */
const KEYS_X0 = 44;
const KEYS_X1 = 156;
function pianoSvg(unit) {
  const n = unit.length;
  const w = (KEYS_X1 - KEYS_X0) / n;
  const f = (v) => v.toFixed(1);
  const keys = unit.map((t, k) => {
    const x = KEYS_X0 + k * w;
    return `<g class="nc-pk" data-k="${k}"><rect x="${f(x + 0.9)}" y="181" width="${f(w - 1.8)}" height="21" rx="2.6" fill="${toneColor(t)}" stroke="${INK}" stroke-width="1.4"/>
      <rect x="${f(x + 2.8)}" y="183.5" width="${f(Math.max(1.2, w * 0.16))}" height="15" rx="1.2" fill="#fff" opacity=".38"/></g>`;
  }).join('');
  const blacks = unit.slice(0, -1).map((t, k) => (TONES[unit[k + 1]] - TONES[t] === 2
    ? `<rect x="${f(KEYS_X0 + (k + 1) * w - w * 0.17)}" y="181" width="${f(w * 0.34)}" height="11.5" rx="1.6" fill="#141416"/>` : '')).join('');
  return `<g class="nc-act nc-piano">
    <path d="M54 212 L50 222 M146 212 L150 222" stroke="#6b1015" stroke-width="6.5" stroke-linecap="round"/>
    <rect x="36" y="170" width="128" height="45" rx="7" fill="#c62f37" stroke="${INK}" stroke-width="2"/>
    <rect x="36" y="170" width="128" height="9" rx="4" fill="#8a151d"/>
    <path d="M41 208 H159" stroke="#e9b949" stroke-width="2.4"/><circle cx="100" cy="208" r="3.4" fill="#e9b949" stroke="#8a6414" stroke-width="1"/>
    <rect x="41" y="179" width="118" height="25" rx="3" fill="#2a0709"/>
    ${keys}${blacks}
  </g>`;
}
const keyX = (k, n) => KEYS_X0 + ((k + 0.5) * (KEYS_X1 - KEYS_X0)) / n;
/* The arm and its angle that bring a paw down on key k (rig.js arms: 54 long, from the
   shoulders at 77 and 123; 0 is hanging down, the left arm's angles grow outwards). */
function pawFor(k, n) {
  const x = keyX(k, n);
  const left = x <= 100;
  const a = (Math.asin(clamp(((left ? 77 : 123) - x) / 54, -1, 1)) * 180) / Math.PI;
  return { left, a };
}

/* A trash can (40 x 52) with its lid, a layer of its own. */
const CAN = `<svg viewBox="0 0 40 52" aria-hidden="true"><g class="nc-canbody">
  <path d="M6 14 L9 50 H31 L34 14 Z" fill="#8a93a1" stroke="#363b44" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M12 18 L13.5 47 M20 18 V47 M28 18 L26.5 47" stroke="#6b7380" stroke-width="2.2"/>
  <path d="M7 27 H33" stroke="#5c6370" stroke-width="2.6"/><path d="M8 17 L10.5 46" stroke="#fff" stroke-width="1.6" opacity=".3"/></g>
  <g class="nc-canlid"><ellipse cx="20" cy="13" rx="17" ry="4.5" fill="#a4adba" stroke="#363b44" stroke-width="1.6"/>
  <path d="M16.5 9.5 Q20 5 23.5 9.5" stroke="#363b44" stroke-width="2" fill="none"/></g></svg>`;
/* A trash-can lid, as a cymbal. */
const LID = '<svg viewBox="0 0 40 14" aria-hidden="true"><ellipse cx="20" cy="9" rx="18" ry="4.8" fill="#a4adba" stroke="#363b44" stroke-width="1.6"/><path d="M16 5.5 Q20 1 24 5.5" stroke="#363b44" stroke-width="2" fill="none"/></svg>';
/* A fish skeleton, a present. */
const FISHBONE = `<svg viewBox="0 0 62 26" aria-hidden="true"><g fill="none" stroke="#f3efe2" stroke-width="2.4" stroke-linecap="round">
  <path d="M13 13 H47"/><path d="M19 5.5 Q21 13 19 20.5 M26 4.5 Q28 13 26 21.5 M33 4.5 Q35 13 33 21.5 M40 5.5 Q42 13 40 20.5"/>
  <path d="M47 13 L58 5 Q55 13 58 21 Z"/></g>
  <path d="M2 13 Q6 3 15 5.5 Q17 13 15 20.5 Q6 23 2 13 Z" fill="#f3efe2" stroke="#b9b29c" stroke-width="1.4"/>
  <path d="M6.5 9 L10.5 13 M10.5 9 L6.5 13" stroke="#2a2a2a" stroke-width="1.6" stroke-linecap="round"/></svg>`;
/* A tiny motorcycle, side on, facing left. */
const BIKE = `<svg viewBox="0 0 100 60" aria-hidden="true">
  <path d="M74 30 L96 38 Q100 40 96 42 L76 40 Z" fill="#9aa0aa" stroke="${INK}" stroke-width="1.4"/>
  <circle cx="21" cy="47" r="11" fill="none" stroke="#1b1b1f" stroke-width="5"/><circle cx="21" cy="47" r="3" fill="#c9ced8"/>
  <circle cx="79" cy="47" r="11" fill="none" stroke="#1b1b1f" stroke-width="5"/><circle cx="79" cy="47" r="3" fill="#c9ced8"/>
  <path d="M21 47 L30 22 M24 24 L18 12 M14 12 H24" stroke="#c9ced8" stroke-width="3.4" fill="none" stroke-linecap="round"/>
  <path d="M30 34 Q34 22 48 22 H70 Q80 22 84 32 L84 40 H40 Q30 40 30 34 Z" fill="#d62828" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M40 22 Q50 14 64 18 L62 24 H42 Z" fill="#b81d1d" stroke="${INK}" stroke-width="1.4"/>
  <path d="M46 26 Q52 22 60 26" stroke="#fff" stroke-width="2" fill="none" opacity=".5"/>
  <circle cx="27" cy="28" r="4.2" fill="#ffe27a" stroke="${INK}" stroke-width="1.2"/>
  <path d="M50 40 L60 47 M64 40 L70 47" stroke="#555" stroke-width="2.4"/></svg>`;
/* The tree's branch that dips in from the top corner (leaves, or bare in the graveyard). */
const BRANCH = `<svg viewBox="0 0 160 70" aria-hidden="true"><path d="M-10 6 Q40 6 80 24 Q118 40 154 36 L156 42 Q116 48 78 32 Q40 16 -10 18 Z" fill="#2a1d14"/>
  <path d="M60 18 Q66 4 80 0 M98 34 Q104 50 118 56 M126 40 Q132 28 146 24" stroke="#2a1d14" stroke-width="4" fill="none" stroke-linecap="round"/>
  <g class="nc-leaves" fill="#1f3a24"><ellipse cx="80" cy="0" rx="9" ry="5" transform="rotate(-20 80 0)"/><ellipse cx="118" cy="57" rx="9" ry="5" transform="rotate(20 118 57)"/>
    <ellipse cx="146" cy="23" rx="9" ry="5" transform="rotate(-15 146 23)"/><ellipse cx="40" cy="20" rx="8" ry="4.5" transform="rotate(10 40 20)"/><ellipse cx="156" cy="40" rx="8" ry="4.5"/></g></svg>`;
/* The balcony railing for the rose. */
const BALCONY = `<svg viewBox="0 0 60 26" aria-hidden="true"><path d="M2 22 H58 V26 H2 Z" fill="#3a3a44"/>
  <path d="M4 4 H56 M4 4 V22 M56 4 V22 M12 4 V22 M20 4 V22 M28 4 V22 M36 4 V22 M44 4 V22 M52 4 V22" stroke="#2a2a31" stroke-width="2.4" fill="none"/>
  <path d="M8 13 Q12 8 16 13 Q20 18 24 13 Q28 8 32 13 Q36 18 40 13 Q44 8 48 13 Q52 18 56 13" stroke="#2a2a31" stroke-width="1.6" fill="none"/></svg>`;
/* The moon's face: drawn on, only there when the moon has something to say. */
const MOONFACE = `<svg viewBox="0 0 100 100" aria-hidden="true">
  <g class="mf-shut" stroke="#4a4a58" stroke-width="3" fill="none" stroke-linecap="round"><path d="M27 42 Q35 47 43 42"/><path d="M57 42 Q65 47 73 42"/></g>
  <g class="mf-open" fill="#3a3a48"><ellipse cx="35" cy="41" rx="4.2" ry="5.4"/><ellipse class="mf-r" cx="65" cy="41" rx="4.2" ry="5.4"/></g>
  <path class="mf-wink" d="M57 43 Q65 49 73 43" stroke="#3a3a48" stroke-width="3.2" fill="none" stroke-linecap="round"/>
  <path class="mf-smile" d="M37 61 Q50 73 63 61" stroke="#3a3a48" stroke-width="3.2" fill="none" stroke-linecap="round"/>
  <ellipse class="mf-gasp" cx="50" cy="66" rx="5.5" ry="7.5" fill="#3a3a48"/>
  <g class="mf-blush" fill="#f2a0a8" opacity=".5"><ellipse cx="26" cy="56" rx="7" ry="4"/><ellipse cx="74" cy="56" rx="7" ry="4"/></g></svg>`;

/* The skylines behind the alley (800 x 120, the layer is drawn at exactly that shape), in
   silhouette: lit windows and twinkling lights on top. The middle of it is behind the alley;
   the parts that show are above the fence (left of the middle) and past the building. */
function skyline(theme) {
  const r = seeded(THEMES.indexOf(theme) * 97 + 13);
  const lit = (x, y, w = 3, ht = 4, p = 0.35) => (r() < p ? `<rect class="nc-lit" x="${x}" y="${y}" width="${w}" height="${ht}"/>` : '');
  let s = '';
  if (theme === 'yard') {
    const tree = (x, sc) => `<g transform="translate(${x} 120) scale(${sc})"><path d="M-5 0 L-3 -34 Q-11 -48 -20 -54 L-17 -57 Q-8 -50 -2 -42 Q3 -52 13 -58 L15 -55 Q5 -48 2 -34 L4 0 Z"/>
      <circle cx="-20" cy="-62" r="17"/><circle cx="2" cy="-74" r="22"/><circle cx="22" cy="-60" r="16"/><circle cx="-4" cy="-52" r="15"/></g>`;
    s += tree(120, 1.25) + tree(250, 1) + tree(700, 1.2);
    const house = (x, w, ht, roof) => `<path d="M${x} 120 V${120 - ht} L${x + w / 2} ${120 - ht - roof} L${x + w} ${120 - ht} V120 Z"/>
      <rect x="${x + w * 0.7}" y="${120 - ht - roof * 0.9}" width="8" height="${roof * 0.7}"/>
      <path d="M${x + w * 0.3} ${120 - ht - roof * 0.6} V${120 - ht - roof - 22} M${x + w * 0.3 - 8} ${120 - ht - roof - 16} H${x + w * 0.3 + 8} M${x + w * 0.3 - 6} ${120 - ht - roof - 10} H${x + w * 0.3 + 6}" stroke="currentColor" stroke-width="1.6" fill="none"/>
      ${lit(x + w * 0.2, 120 - ht + 8, 7, 8, 0.6)}${lit(x + w * 0.6, 120 - ht + 8, 7, 8, 0.5)}`;
    s += house(150, 70, 40, 28) + house(300, 80, 46, 30) + house(420, 70, 40, 26) + house(560, 80, 44, 30) + house(650, 60, 36, 24);
    s += '<path d="M0 120 Q14 104 30 112 Q46 100 64 112 Q80 104 96 120 Z M380 120 Q396 106 412 114 Q430 104 446 120 Z M600 120 Q616 108 630 116 Q646 104 664 120 Z"/>';
  } else if (theme === 'roofs') {
    const towers = [[110, 30, 70], [140, 40, 98], [180, 34, 58], [214, 44, 86], [258, 30, 50], [288, 46, 112], [334, 36, 66], [370, 48, 104], [418, 34, 72],
      [452, 30, 54], [482, 40, 94], [522, 46, 76], [568, 36, 108], [604, 44, 62], [648, 40, 90], [688, 34, 70]];
    for (const [x, w, ht] of towers) {
      s += `<rect x="${x}" y="${120 - ht}" width="${w}" height="${ht}"/>`;
      for (let wy = 120 - ht + 6; wy < 116; wy += 8) for (let wx = x + 4; wx < x + w - 5; wx += 7) s += lit(wx, wy, 3, 4, 0.28);
    }
    s += '<path d="M222 34 L220 26 M246 34 L248 26" stroke="currentColor" stroke-width="2"/><rect x="218" y="12" width="32" height="16" rx="3"/><path d="M216 12 L234 4 L252 12 Z"/>';
    s += '<rect x="310" y="0" width="2.4" height="10"/><circle class="nc-blink" cx="311" cy="0" r="2.4"/><rect x="585" y="0" width="2.4" height="14"/><circle class="nc-blink" cx="586" cy="1" r="2.4"/>';
  } else if (theme === 'junk') {
    s += '<path d="M90 120 Q110 84 140 92 Q160 70 196 88 Q218 78 240 96 Q262 90 276 120 Z M470 120 Q500 80 530 96 Q552 84 572 98 Q600 88 620 120 Z M640 120 Q660 96 690 104 Q710 96 730 120 Z"/>';
    s += '<path d="M130 84 Q134 74 146 72 H164 Q174 72 178 82 L184 84 V90 H128 V86 Z" transform="rotate(-8 156 82)"/>';
    s += '<path d="M520 84 Q524 76 534 74 H550 Q558 74 562 82 V88 H518 Z" transform="rotate(10 540 82)"/>';
    s += '<g fill="none" stroke="currentColor" stroke-width="6"><circle cx="300" cy="111" r="7"/><circle cx="316" cy="111" r="7"/><circle cx="308" cy="98" r="7"/><circle cx="308" cy="85" r="7"/></g>';
    s += '<rect x="212" y="64" width="14" height="26" transform="rotate(14 219 77)"/><rect x="588" y="70" width="12" height="20" transform="rotate(-10 594 80)"/>';
    s += '<rect x="400" y="14" width="6" height="106"/><path d="M403 16 L478 30 L478 34 L403 24 Z M403 16 L370 24 L370 27 L403 22 Z"/><rect x="366" y="24" width="10" height="12"/>';
    s += '<path d="M470 32 V58" stroke="currentColor" stroke-width="1.4"/><path d="M461 58 H479 V69 H474 V63 H466 V69 H461 Z"/><rect x="394" y="36" width="18" height="14"/>';
    s += lit(398, 40, 10, 6, 1);
  } else if (theme === 'grave') {
    s += '<path d="M0 120 V100 Q80 84 170 96 Q260 82 350 96 Q440 86 520 98 Q620 84 700 96 Q760 90 800 98 V120 Z"/>';
    s += '<path d="M120 98 V66 L142 50 L164 66 V98 Z"/><path d="M134 56 V28 L142 10 L150 28 V54 Z"/><path d="M141 0 H143 V10 H141 Z M138 3 H146 V5 H138 Z"/>';
    s += lit(138, 72, 8, 8, 1);
    const stone = (x, y, w, ht) => `<path d="M${x} ${y} V${y - ht + w / 2} Q${x + w / 2} ${y - ht - w / 4} ${x + w} ${y - ht + w / 2} V${y} Z"/>`;
    const cross = (x, y, ht) => `<path d="M${x} ${y} V${y - ht} H${x + 4} V${y} Z M${x - 5} ${y - ht + 5} H${x + 9} V${y - ht + 9} H${x - 5} Z"/>`;
    s += stone(200, 96, 12, 18) + stone(230, 94, 10, 14) + cross(262, 96, 24) + stone(292, 95, 14, 20) + cross(326, 94, 20) + stone(420, 94, 12, 18) + stone(452, 96, 10, 13) + cross(478, 96, 26) + stone(610, 94, 14, 20) + cross(650, 92, 22);
    s += '<path d="M556 98 L559 58 Q552 44 538 38 L540 35 Q554 40 560 50 Q564 38 576 30 L578 33 Q568 42 565 56 Q574 50 588 50 L588 53 Q572 56 564 66 L562 98 Z"/>';
    s += '<g class="nc-bat" transform="translate(300 34)"><path d="M0 0 Q-4 -5 -11 -3 Q-7 0 -8 4 Q-3 1 0 3 Q3 1 8 4 Q7 0 11 -3 Q4 -5 0 0 Z"/></g>';
    s += '<g class="nc-bat b2" transform="translate(500 20)"><path d="M0 0 Q-4 -5 -11 -3 Q-7 0 -8 4 Q-3 1 0 3 Q3 1 8 4 Q7 0 11 -3 Q4 -5 0 0 Z"/></g>';
  } else {
    const mansard = (x, w, ht) => {
      let m = `<path d="M${x} 120 V${120 - ht} L${x + 8} ${120 - ht - 14} H${x + w - 8} L${x + w} ${120 - ht} V120 Z"/>`;
      for (let k = 0; k < Math.floor((w - 16) / 14); k++) m += lit(x + 12 + k * 14, 120 - ht - 10, 6, 8, 0.5);
      for (let k = 0; k < 3; k++) m += `<rect x="${x + 14 + k * 5}" y="${120 - ht - 22}" width="3" height="8"/>`;
      m += `<rect x="${x + 12}" y="${120 - ht - 16}" width="16" height="4"/>`;
      return m;
    };
    s += mansard(100, 80, 40) + mansard(190, 70, 52) + mansard(270, 90, 38) + mansard(470, 84, 46) + mansard(650, 64, 34) + mansard(716, 84, 50);
    // The tower, past the building (where a wide stage shows it).
    s += '<g transform="translate(222 0)">';
    s += '<path d="M362 120 Q374 82 380 40 L383 6 H385 L388 40 Q394 82 406 120 H396 Q390 104 384 100 Q378 104 372 120 Z"/>';
    s += '<rect x="372" y="78" width="24" height="3.4"/><rect x="377" y="48" width="14" height="2.6"/>';
    [[384, 4], [381, 30], [387, 44], [376, 70], [392, 70], [370, 98], [398, 98], [384, 58], [374, 86], [394, 86]].forEach(([x, y], k) => { s += `<circle class="nc-twinkle t${k % 4}" cx="${x}" cy="${y}" r="1.6"/>`; });
    s += '</g>';
  }
  return `<svg viewBox="0 0 800 120" preserveAspectRatio="none" aria-hidden="true">${s}</svg>`;
}

/* ---------------- photos ---------------- */

const PHOTOS = { cat: 'bronze-cat', moon: 'full-moon', boot: 'boot', grump: 'grump', rose: 'rose' };
const photoUrl = (name) => new URL(`./props/${PHOTOS[name]}.webp`, import.meta.url).href;
let preloaded = false;
function preload() {
  if (preloaded) return;
  preloaded = true;
  Object.keys(PHOTOS).forEach((n) => { const i = new Image(); i.src = photoUrl(n); });
  const a = new Image();
  a.src = new URL('./bg/aurora.jpg', import.meta.url).href;
}
function photo(name, cls = '') {
  const i = document.createElement('img');
  i.src = photoUrl(name);
  i.alt = '';
  i.draggable = false;
  i.className = `ms-photo ${cls}`;
  return i;
}
function googly(x, y, size) {
  const g = h('span', 'googly');
  g.style.left = `${x}%`;
  g.style.top = `${y}%`;
  g.style.setProperty('--gs', `${size}%`);
  g.append(h('i'));
  return g;
}
function jiggle(root) {
  root?.querySelectorAll('.googly i').forEach((p) => {
    p.style.setProperty('--px', `${Math.round(Math.random() * 90 - 45)}%`);
    p.style.setProperty('--py', `${Math.round(Math.random() * 90 - 45)}%`);
  });
}

/* The act for a turn: the toy piano for Play It, singing for everything else. */
export const actFor = ({ task = null } = {}) => (task === 'tune' ? 'piano' : 'sing');
const REST = { sing: { l: 16, r: -16 }, piano: { l: 34, r: -34 } };

/* Where things are, in units (a hundredth of the stage's height) from the middle of the
   stage's bottom edge: x to the right, y up. */
const FENCE = 32; // the top of the fence
const MX = -24; // Mookie's middle, on the fence
// Where eyes open in the dark, in order: under the stoop, under the fence, over the bins...
const LURK = [[20, 2], [-8, 1.6], [8, 12.5], [34, 1.2], [-36, 13], [46, 2], [-48, 2], [68, 4], [-72, 13]];
// Henchcats Mookie wins over go here: the fence either side of him, and the alley in front.
const SIDE = [[-42, FENCE, true], [-6, FENCE, true], [-12, 0, false]];

export const nightCalls = {
  id: 'night-calls',
  name: 'Night Calls',
  tap: 'claves',
  pickClass: 'opt-night',
  slotIcon: (c) => (c === 'ee' ? '👀👀' : '👀'),
  bossName: 'Big Tom',
  gags: GAGS,
  make(stage, { boss = false, task = null, doMidi = 60, tones = null } = {}) {
    stage.className = `stage scene-nc${boss ? ' boss' : ''}`;
    const theme = nextTheme();
    stage.dataset.theme = theme;
    stage.dataset.tier = '0';
    preload();
    const given = (tones?.length ? tones : MTONES).filter((t) => TONES[t] != null);
    const unit = given.length ? [...given].sort((a, b) => TONES[a] - TONES[b]) : ['do', 're', 'mi'];
    const floors = unit.length;
    let cols = longestTune();
    const keyOf = Math.round(Number(doMidi) || 60);
    const midiOf = (semi) => keyOf + semi;

    const cam = h('div', 'nc-cam');
    /* The sky: stars, the northern lights (top tier), the moon with its face, the skyline. */
    const sky = h('div', 'nc-sky');
    const stars = h('div', 'nc-stars');
    for (let k = 0; k < 9; k++) {
      const s = h('i');
      s.style.left = `${(8 + ((k * 37) % 84) + rnd(-3, 3)).toFixed(1)}%`;
      s.style.top = `${(4 + ((k * 23) % 44) + rnd(-2, 2)).toFixed(1)}%`;
      s.style.animationDelay = `${(-k * 0.37).toFixed(2)}s`;
      stars.append(s);
    }
    const aurora = h('div', 'nc-aurora');
    const moon = h('div', 'nc-moon');
    const face = h('i', 'nc-face');
    face.innerHTML = MOONFACE; // fixed markup
    moon.append(h('i', 'nc-halo'), photo('moon', 'nc-moonpic'), face);
    const far = h('div', 'nc-far');
    far.innerHTML = skyline(theme); // fixed markup
    const ground = h('div', 'nc-ground');

    /* The building across the alley: its windows are the tune. */
    const bldg = h('div', 'nc-bldg');
    const winsEl = h('div', 'nc-wins');
    bldg.append(h('i', 'nc-wall'), h('i', 'nc-deco'), h('i', 'nc-cornice'), h('i', 'nc-pipe'), winsEl, h('i', 'nc-cellar'), h('i', 'nc-door'), h('i', 'nc-stoop'));
    const span = boss ? 24 : 32; // from the lowest floor's windows to the highest's, in units
    const wins = new Map();
    const winKey = (c, f) => `${c}:${f}`;
    function layoutWins() {
      winsEl.style.setProperty('--n', String(cols));
      winsEl.style.setProperty('--fl', String(Math.max(1, floors - 1)));
      winsEl.style.setProperty('--ww', Math.min(9, 32 / cols).toFixed(2));
      winsEl.style.setProperty('--wh', Math.min(9.5, (span / Math.max(1, floors - 1)) * 0.78).toFixed(2));
    }
    function winAt(c, f) {
      const key = winKey(c, f);
      if (!wins.has(key)) {
        const w = h('div', 'nc-win');
        w.style.setProperty('--col', String(c));
        w.style.setProperty('--f', String(f));
        w.append(h('i', 'nc-glass'), h('i', 'nc-shade'), h('i', 'nc-shut-l'), h('i', 'nc-shut-r'), h('i', 'nc-sill'));
        winsEl.append(w);
        wins.set(key, w);
      }
      return wins.get(key);
    }
    function widen(n) {
      if (n <= cols) return;
      cols = Math.min(8, n);
      for (let c = 0; c < cols; c++) for (let f = 0; f < floors; f++) winAt(c, f);
      layoutWins();
    }
    for (let c = 0; c < cols; c++) for (let f = 0; f < floors; f++) winAt(c, f);
    layoutWins();
    const clearWins = () => wins.forEach((w) => { w.className = 'nc-win'; w.style.removeProperty('--c'); });
    /* A note's floor: its place among the unit's notes, or its height. */
    function floorOf(tone, up = null) {
      if (tone && unit.includes(tone)) return unit.indexOf(tone);
      if (tone && TONES[tone] != null) {
        let best = 0;
        unit.forEach((t, k) => { if (Math.abs(TONES[t] - TONES[tone]) < Math.abs(TONES[unit[best]] - TONES[tone])) best = k; });
        return best;
      }
      return Math.round(clamp(up ?? 0.5, 0, 1) * (floors - 1));
    }

    /* Auntie Patina on the chimney: her head a layer of its own, googly eyes, a mouth. */
    let patina = null;
    let ptHead = null;
    if (!boss) {
      patina = h('div', 'nc-patina');
      ptHead = h('div', 'nc-pt-head');
      ptHead.append(photo('cat', 'nc-pt-face'), h('i', 'nc-pt-mouth'), googly(36, 15, 24), googly(69.5, 14.8, 24));
      patina.append(photo('cat', 'nc-pt-body'), ptHead);
      bldg.append(h('i', 'nc-chim'), patina, h('i', 'nc-chim-rim'));
    }

    /* The fence, Mookie on top, the bins and a puddle with the moon in it. */
    const fence = h('div', 'nc-fence');
    fence.append(h('i', 'nc-rail'), h('i', 'nc-knot k1'), h('i', 'nc-knot k2'));
    const cat = rigMookie();
    cat.el.classList.add('nc-mookie');
    const root = cat.svg.querySelector('.r-root');
    const armL = cat.svg.querySelector('.r-arm-l');
    const crew = h('div', 'nc-crew'); // every alley cat
    const bins = [3, 13].map((x) => {
      const b = h('div', 'nc-can');
      b.innerHTML = CAN; // fixed markup
      b.style.setProperty('--x', String(x));
      return b;
    });
    bins[1].classList.add('nc-lidhome');
    const puddle = h('div', 'nc-puddle');
    puddle.append(h('i'));
    const lurk = h('div', 'nc-lurk');
    const flies = h('div', 'nc-flies');
    for (let k = 0; k < 10; k++) {
      const f = h('i');
      f.style.setProperty('--x', rnd(-62, 62).toFixed(1));
      f.style.setProperty('--y', rnd(8, 62).toFixed(1));
      f.style.setProperty('--dx', `${rnd(-8, 8).toFixed(1)}`);
      f.style.setProperty('--dy', `${rnd(-6, 6).toFixed(1)}`);
      f.style.animationDelay = `${rnd(-4, 0).toFixed(2)}s`;
      flies.append(f);
    }
    // The cat in the trash can with the lids (tier 3).
    const lidCat = h('div', 'nc-lidcat');
    const lidSvg = h('i', 'nc-lidcat-cat');
    lidSvg.innerHTML = catSvg('grey'); // fixed markup
    const cymL = h('i', 'nc-cym cl');
    const cymR = h('i', 'nc-cym cr');
    cymL.innerHTML = LID; // fixed markup
    cymR.innerHTML = LID; // fixed markup
    lidCat.append(lidSvg, cymL, cymR);

    /* The boss: Big Tom on the roof, three henchcats in the alley. */
    let tom = null;
    const hench = [];
    if (boss) {
      tom = h('div', 'nc-tom');
      tom.innerHTML = `<svg viewBox="0 0 200 210" aria-hidden="true">${TOM}</svg>`; // fixed markup
      tom.dataset.mood = 'smug';
    }

    const fx = h('div', 'ms-fx nc-fx');
    const speed = h('div', 'ms-speed');
    cam.append(sky, stars, aurora, moon, far, ground, bldg);
    if (tom) cam.append(tom);
    cam.append(fence, cat.el, lidCat, ...bins, puddle, lurk, crew, flies);
    stage.append(cam, speed, fx);

    let busy = false;
    let party = false;
    let spb = 60 / 100;
    let beatN = 0;
    let tier = 0;
    let callT0 = null;
    let tapT0 = null;
    let calls = []; // the call's notes: { col, f, tone }
    let callTones = [];
    let noteK = 0;
    let eyes = [];
    let lurkK = 0;
    let act = null;
    let actG = null;
    let restT = 0;
    let mx = 0; // how far Big Tom's hisses have pushed Mookie back
    let won = 0; // henchcats won over
    let arm = 1;

    const beatMs = () => Math.min(0.68, Math.max(0.42, spb)) * 1000;
    const at = (beats, fn) => later(beats * beatMs(), fn);
    const box = () => stage.getBoundingClientRect();
    const U = () => Math.min(box().height / 100, box().width * 0.009) || 4;
    const centre = (el, fx0 = 0.5, fy = 0.5) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width * fx0, y: r.top + r.height * fy };
    };
    /* A point in units (from the middle of the bottom edge) on the page. */
    const uPt = (x, y) => {
      const b = box();
      const u = U();
      return { x: b.left + b.width / 2 + x * u, y: b.bottom - y * u };
    };
    const local = (p) => {
      const b = box();
      return { x: p.x - b.left, y: p.y - b.top };
    };
    /* A point in Mookie's own drawing (200 x 222), on the page. */
    const rigPt = (x, y) => {
      const m = cat.svg.getScreenCTM();
      if (!m) return centre(cat.el);
      const p = new DOMPoint(x, y).matrixTransform(m);
      return { x: p.x, y: p.y };
    };
    const svgPt = (el, x, y, w, ht) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + (r.width * x) / w, y: r.top + (r.height * y) / ht };
    };
    const tomPt = (x, y) => (tom ? svgPt(tom, x, y, 200, 210) : uPt(30, 80));
    const clampX = (x, pad = 0.14) => {
      const w = box().width;
      return Math.max(w * pad, Math.min(w * (1 - pad), x));
    };

    /* ---- effects ---- */

    function comic(text, at0, cls = '') {
      const p = local(at0);
      const c = h('b', `ms-comic ${cls}`, text);
      c.style.left = `${clampX(p.x, cls.includes('big') ? 0.3 : 0.16)}px`;
      c.style.top = `${Math.max(30, p.y)}px`;
      c.style.setProperty('--rot', `${rnd(-8, 8).toFixed(1)}deg`);
      fx.append(c);
      later(900, () => c.remove());
      return c;
    }
    function bubble(text, at0, ms = 800) {
      const p = local(at0);
      const b = h('div', 'ms-bubble', text);
      b.style.left = `${clampX(p.x)}px`;
      b.style.top = `${Math.max(34, p.y)}px`;
      if (ms !== 700) b.style.animationDuration = `${ms}ms`;
      fx.append(b);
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
    function flashSpeed(cls = '') {
      speed.className = `ms-speed ${cls}`;
      bump(speed, 'go');
    }
    function sparkle(at0, n = 6, cls = '') {
      const p = local(at0);
      for (let i = 0; i < n; i++) {
        const s = h('i', `nc-spark ${cls}`);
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
          const s = h('b', 'nc-heart', '♥');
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
        const d = h('i', 'ms-dust nc-dust');
        d.style.left = `${p.x + rnd(-10, 10)}px`;
        d.style.top = `${p.y + rnd(-6, 6)}px`;
        d.style.setProperty('--dx', `${rnd(-40, 40).toFixed(0)}px`);
        d.style.setProperty('--dy', `${rnd(-30, 4).toFixed(0)}px`);
        d.style.setProperty('--s', rnd(1, 2.2).toFixed(2));
        fx.append(d);
        later(600, () => d.remove());
      }
    }
    /* A note floating up in its colour; the ring round it is how it went. */
    function floatNote(p, color, cls = '', rise = 50) {
      const lp = local(p);
      const n = h('b', `nc-note ${cls ? `s-${cls}` : ''}`, pick(['♪', '♫', '♩']));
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

    /* ---- alley cats ---- */

    function place(el, x, y, size = null) {
      el.style.setProperty('--x', x.toFixed(1));
      el.style.setProperty('--y', y.toFixed(1));
      if (size != null) el.style.setProperty('--h', String(size));
    }
    function mkCat(kind, x, y, { size = 13, up = false, flip = false, cls = '' } = {}) {
      const c = h('div', `nc-cat k-${kind}${KINDS[kind]?.mean ? ' nc-mean' : ''}${up ? ' nc-up' : ''}${flip ? ' nc-flip' : ''}${cls ? ` ${cls}` : ''}`);
      c.innerHTML = catSvg(kind); // fixed markup
      place(c, x, y, size);
      crew.append(c);
      return c;
    }
    /* A cat walks (or hops) somewhere over so many beats. */
    function walkTo(c, x, y, beats = 0.5, hop = false) {
      c.style.transitionDuration = `${Math.round(beats * beatMs())}ms`;
      place(c, x, y);
      c.classList.add(hop ? 'nc-hopping' : 'nc-walk');
      later(beats * beatMs(), () => c.classList.remove('nc-walk', 'nc-hopping'));
    }
    function sing(c, beats = 0.4) {
      c.classList.add('nc-sing');
      clearTimeout(c.singT);
      c.singT = later(beats * beatMs(), () => c.classList.remove('nc-sing'));
    }
    /* The cats behind the eyes come out of the dark: friends, or the mean ones. */
    function emerge(n, mean, { size = 13 } = {}) {
      const spots = eyes.map((o) => [o.x, o.y]);
      for (let k = 0; spots.length < n; k++) spots.push(LURK[(lurkK + k) % 6]);
      const kinds = mean ? MEANIES : FRIENDS;
      const off = Math.floor(Math.random() * kinds.length);
      eyes.forEach((o) => o.el.classList.add('nc-shut'));
      return spots.slice(0, n).map(([x, y], k) => {
        const c = mkCat(kinds[(off + k) % kinds.length], x, 0, { size });
        c.style.setProperty('--d', `${k * 70}ms`);
        c.classList.add('nc-in');
        return c;
      });
    }

    /* ---- eyes in the dark ---- */

    function setEye(o) {
      o.el.style.setProperty('--x', o.x.toFixed(1));
      o.el.style.setProperty('--y', o.y.toFixed(1));
      o.el.style.setProperty('--s', o.s.toFixed(2));
    }
    /* A pair of eyes opens (gold, silver, red: how the note went), and the rest creep closer. */
    function peek(cls) {
      const tx = MX + mx;
      for (const o of eyes) {
        o.x += (tx - o.x) * 0.24;
        o.y += (1.5 - o.y) * 0.22;
        o.s = Math.min(1.6, o.s * 1.1);
        setEye(o);
      }
      const [x, y] = LURK[lurkK++ % LURK.length];
      const o = { el: h('i', `nc-eye s-${cls || 'tap'}`), x: x + rnd(-1.5, 1.5), y, s: 1 };
      o.el.style.setProperty('--d', `${rnd(-3, 0).toFixed(2)}s`);
      setEye(o);
      lurk.append(o.el);
      eyes.push(o);
      return o;
    }
    function clearEyes() {
      eyes.splice(0).forEach((o) => {
        o.el.classList.add('nc-shut');
        later(400, () => o.el.remove());
      });
      lurkK = 0;
    }
    /* Every eye in the dark goes red, and more open. */
    function redEyes(more = 2) {
      for (let k = 0; k < more; k++) peek('off');
      eyes.forEach((o) => { o.el.className = 'nc-eye s-off nc-glare'; });
      toon('hiss', undefined, { vol: 0.5 });
    }

    /* ---- the window lights ---- */

    const spbMs = () => spb * 1000;
    /* Where a note lands (in beats of the turn), or null outside it. */
    function noteBeat(cls) {
      const now = performance.now();
      if (!cls) return noteK++;
      if (callT0 != null && now - callT0 < 10 * spbMs()) return (now - callT0) / spbMs() - 4;
      if (cls === 'idle') return null;
      if (tapT0 == null || now - tapT0 > 5 * spbMs()) {
        tapT0 = now;
        clearWins();
      }
      return (now - tapT0) / spbMs();
    }
    /* The learner's note lights the call's window in its place (or the wrong floor, red).
       Returns how it went, and which note it was. */
    function light(cls, tone = null, up = null) {
      let c0 = cls || 'tap';
      const b = noteBeat(cls);
      if (b == null || b < -0.6 || b > cols + 0.6) return { cls: c0, tone };
      const col = clamp(Math.round(b), 0, cols - 1);
      const want = calls[col];
      const f = tone || up != null ? floorOf(tone, up) : (want?.f ?? floorOf(null, 0.5));
      if (want && want.f !== f) c0 = 'off';
      const w = winAt(col, f);
      w.classList.remove('s-on', 's-close', 's-off', 's-tap');
      w.classList.add(`s-${c0}`);
      if (!want || want.f !== f) w.classList.add('s-wrong');
      if (!w.classList.contains('s-call')) w.style.setProperty('--c', tone ? toneColor(tone) : '#fff3c4');
      bump(w, 'nc-lit');
      return { cls: c0, tone: tone || want?.tone || unit[f], f, col };
    }

    /* ---- the act: singing, or the toy piano ---- */

    function rest() {
      const r = REST[act] || REST.sing;
      cat.pose({ l: r.l, r: r.r });
    }
    function setAct(name, animate = false) {
      if (name === act && (actG || name === 'sing')) return;
      const old = actG;
      act = name;
      stage.dataset.act = name;
      actG = name === 'piano' ? svgEl(pianoSvg(unit)) : null;
      if (actG) root.insertBefore(actG, armL);
      if (old && animate) {
        old.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(60px)', opacity: 0 }], { duration: 280, easing: 'ease-in', fill: 'forwards' });
        later(300, () => old.remove());
        toon('swish', undefined, { vol: 0.4 });
      } else old?.remove();
      if (actG && animate) {
        actG.animate([{ transform: 'translateY(-90px)' }, { transform: 'translateY(0)' }], { duration: 380, easing: 'cubic-bezier(.3,1.6,.5,1)' });
        later(330, () => toon('thud', undefined, { vol: 0.4 }));
      }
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
    /* A note of the learner's: the act plays it. */
    function perform(cls, tone, f) {
      const color = tone ? toneColor(tone) : '#fff3c4';
      if (act === 'piano') {
        const k = clamp(f ?? 0, 0, floors - 1);
        const { left, a } = pawFor(k, floors);
        cat.pose(left ? { l: a, r: -36 } : { r: a, l: 36 });
        later(120, () => { if (!busy) cat.pose(left ? { l: a + 10 } : { r: a - 10 }); });
        const key = actG?.querySelector(`.nc-pk[data-k="${k}"]`);
        bump(key, 'nc-press');
        const p = rigPt(keyX(k, floors), 184);
        ring(p, cls, color);
        floatNote(p, color, cls, 40 + (f / Math.max(1, floors - 1)) * 40);
        if (cls === 'off') toon('boing', undefined, { vol: 0.25, rate: 0.7 });
      } else {
        cat.svg.dataset.mouth = 'open';
        cat.look(-0.2, -0.8);
        arm = -arm;
        if (cls === 'on') cat.pose(arm > 0 ? { l: 125, r: -24 } : { r: -125, l: 24 });
        else if (cls === 'close') cat.pose({ l: 60, r: -60 });
        else cat.pose({ l: 8, r: -8 });
        const p = rigPt(100, 104);
        floatNote(p, color, cls, 60 + ((f ?? 1) / Math.max(1, floors - 1)) * 40);
        if (cls === 'on') sparkle(p, 4, 'gold');
        if (cls === 'off') { toon('squeak', undefined, { vol: 0.2, rate: 1.6 }); bump(cat.el, 'nc-wobble'); }
      }
      settle();
    }
    /* Where a note lands: a ring, gold on time, silver close, red off. */
    function ring(p, cls, color) {
      const lp = local(p);
      const r = h('i', `nc-ring s-${cls || 'tap'}`);
      r.style.left = `${lp.x}px`;
      r.style.top = `${lp.y}px`;
      r.style.setProperty('--c', color);
      fx.append(r);
      later(500, () => r.remove());
      if (cls === 'on') sparkle(p, 5, 'gold');
    }

    /* ---- the party ---- */

    // Two backup singers on the fence (tier 2), out of the dark when the combo gets there.
    const backups = boss ? [] : [mkCat(pick(['ginger', 'calico']), -42, FENCE, { size: 12, up: true, cls: 'nc-backup' }),
      mkCat(pick(['tux', 'siamese', 'grey']), -6, FENCE, { size: 12, up: true, flip: true, cls: 'nc-backup' })];
    function harmony(tone) {
      if (!backups.length || tier < 2 || party) return;
      backups.forEach((b) => sing(b, 0.45));
      if (act === 'piano' && tone) croon(midiOf(diatonic(TONES[tone], 2)), undefined, beatMs() / 1000 * 0.6, 0.12);
      const p = centre(backups[0], 0.5, 0.2);
      floatNote(p, tone ? toneColor(unit[Math.min(floors - 1, unit.indexOf(tone) + 2)] || tone) : '#fff3c4', '', 40);
    }

    /* ---- the singer: Auntie Patina, or Big Tom ---- */

    function patinaSing(i, syl, tone) {
      bump(ptHead, 'nc-sing');
      patina.classList.add('nc-talk');
      later(170, () => patina.classList.remove('nc-talk'));
      jiggle(patina);
      // The bubble to her left, at her ears (she's near the top of the stage).
      const p = local(centre(ptHead, -0.9, 0.12));
      if (syl) callBubble(fx, i, syl, p.x, Math.max(34, p.y));
      floatNote(centre(ptHead, 0.55, 0.3), tone ? toneColor(tone) : '#fff3c4', '', 34);
    }
    function tomSing(i, syl, tone) {
      tom.classList.add('nc-talk');
      later(200, () => tom?.classList.remove('nc-talk'));
      bump(tom, 'nc-sing');
      const m = tomPt(100, 30);
      if (syl) { const q = local(m); callBubble(fx, i, syl, q.x, Math.max(34, q.y)); }
      floatNote(tomPt(100, 112), tone ? toneColor(tone) : '#fff3c4', '', 30);
      hench.forEach((c) => { if (!c.classList.contains('nc-love')) bump(c, 'nc-nod'); });
    }

    // Starting poses.
    setAct(actFor({ task }));
    cat.mood('idle');
    rest();
    cat.look(0.6, -0.2);
    if (boss) {
      ['scrapper', 'mange', 'ratty'].forEach((k, n) => hench.push(mkCat(k, 22 + n * 12, 0, { size: 13, flip: n % 2 === 1 })));
    }

    return {
      /* The boss's rounds can each be a different task: the piano comes and goes. */
      act(next = {}) {
        if (busy) return;
        setAct(actFor(next), true);
      },
      onCall(i, syl, tone) {
        if (busy) return;
        const now = performance.now();
        if (i === 0 || callT0 == null) {
          callT0 = now;
          tapT0 = null;
          noteK = 0;
          calls = [];
          callTones = [];
          clearWins();
          clearEyes();
        }
        widen(i + 1);
        const tn = tone?.tone || null;
        const f = floorOf(tn, tone?.up ?? null);
        const col = Math.min(i, cols - 1);
        const w = winAt(col, f);
        w.classList.add('s-call');
        w.style.setProperty('--c', tn ? toneColor(tn) : '#ffe9a8');
        bump(w, 'nc-lit');
        calls[col] = { col, f, tone: tn || unit[f] };
        callTones[i] = tn || unit[f];
        if (boss) tomSing(i, syl, tn);
        else patinaSing(i, syl, tn);
        cat.look(0.85, -0.55);
      },
      onTap(fb) {
        if (busy) return;
        const cls = fb?.cls;
        if (cls === 'idle') {
          // Outside the turn: a little noodle.
          if (act === 'piano') { arm = -arm; cat.pose(arm > 0 ? { l: 26 } : { r: -26 }); settle(); }
          return;
        }
        const r = light(cls, fb?.tone || null, fb?.up ?? null);
        perform(r.cls, r.tone, r.f ?? floorOf(r.tone, fb?.up ?? null));
        peek(r.cls);
        harmony(r.tone);
        if (r.cls === 'off') jiggle(patina);
      },
      onBeat(down, spb0, t = 0) {
        if (spb0) spb = spb0;
        beatN++;
        tier = clamp(t, 0, 4);
        const show = party ? 4 : tier;
        stage.dataset.tier = show;
        stage.dataset.beat = down ? 'a' : 'b';
        if (!busy) cat.beat(down, spb, tier);
        if (down) bump(puddle, 'nc-rip');
        if (show >= 3 && down) bump(lidCat, 'nc-crash');
        if (!still && eyes.length && Math.random() < 0.35) bump(pick(eyes).el, 'nc-blink');
        if (tom && !busy) bump(tom, down ? 'nc-bob' : 'nc-bob2');
        jiggle(patina);
      },
      /* Boss rounds: a hit wins a henchcat over; a miss and Big Tom hisses Mookie back. */
      hit() {
        if (!boss) return;
        const k = won;
        won = Math.min(3, won + 1);
        const c = hench[k];
        cat.mood('star');
        rest();
        at(0.15, () => {
          if (c) {
            c.classList.add('nc-love');
            toon('purr', undefined, { vol: 0.6 });
            hearts(centre(c, 0.5, 0.2), 4);
            const [x, y, up] = SIDE[k];
            at(0.3, () => {
              if (up) c.classList.add('nc-up');
              walkTo(c, x, y, 0.8, up);
            });
          }
          if (busy) return; // the boss's end has begun: it has its own faces
          tom.dataset.mood = 'shock';
          bubble(['Hey!', 'Traitor!', 'Not you too!'][k] || 'Grr...', tomPt(100, 20), 1000);
          comic(['NICE!', 'YES!', 'PURR-FECT!'][k] || 'WOW!', rigPt(100, 20), 'hit');
          sparkle(rigPt(100, 120), 8, 'gold');
        });
        at(1.4, () => { if (tom && !busy) tom.dataset.mood = 'smug'; });
        at(2, () => { if (!busy) { cat.mood('idle'); rest(); } });
      },
      miss() {
        if (!boss) return;
        tom.dataset.mood = 'hiss';
        toon('hiss', undefined, { vol: 1 });
        toon('yowl', undefined, { vol: 0.5, rate: 0.7 });
        const g = h('i', 'nc-gust');
        const from = local(tomPt(100, 116));
        const to = local(rigPt(170, 90));
        g.style.left = `${from.x}px`;
        g.style.top = `${from.y}px`;
        fx.append(g);
        g.animate([{ transform: 'translate(-50%, -50%) scale(.4)', opacity: 1 }, { transform: `translate(calc(-50% + ${to.x - from.x}px), calc(-50% + ${to.y - from.y}px)) scale(1.4)`, opacity: 0.2 }],
          { duration: 0.5 * beatMs(), easing: 'ease-in', fill: 'forwards' });
        later(0.5 * beatMs() + 50, () => g.remove());
        at(0.4, () => {
          if (busy) return;
          mx = Math.max(-12, mx - 4);
          cam.style.setProperty('--mx', String(mx));
          cat.mood('shock');
          cat.svg.classList.add('furry');
          cat.fluff(1.6);
          toon('swish', undefined, { vol: 0.6 });
          dust(rigPt(100, 210), 5);
          hench.forEach((c) => { if (!c.classList.contains('nc-love')) { c.classList.add('nc-hiss'); later(beatMs(), () => c.classList.remove('nc-hiss')); } });
          bubble('heh heh', centre(pick(hench.filter((c) => !c.classList.contains('nc-love')).concat(hench).slice(0, 3)), 0.5, 0), 900);
        });
        at(1.4, () => {
          if (busy) return;
          if (tom) tom.dataset.mood = 'smug';
          cat.svg.classList.remove('furry');
          cat.mood('sad');
          rest();
        });
        at(2.2, () => { if (!busy) cat.mood('idle'); });
      },
      win(force) {
        busy = true;
        party = true;
        clearTimeout(restT);
        stage.dataset.tier = '4';
        if (boss) return bossWin();
        const gag = winGag(force);
        if (gag === 'conga') return winConga();
        if (gag === 'fish') return winFish();
        if (gag === 'rose') return winRose();
        if (gag === 'pyramid') return winPyramid();
        if (gag === 'drums') return winDrums();
        return winChoir();
      },
      fail(force) {
        busy = true;
        clearTimeout(restT);
        lidCat.classList.add('nc-gone');
        backups.forEach((b) => b.classList.add('nc-flee'));
        if (boss) return bossLose();
        const gag = failGag(force);
        if (gag === 'trashcan') return failTrashcan();
        if (gag === 'biker') return failBiker();
        if (gag === 'balloon') return failBalloon();
        if (gag === 'boot') return failBoot();
        if (gag === 'diss') return failDiss();
        return failGang();
      },
    };

    /* ---------------- wins ---------------- */

    function tune() {
      const t = callTones.filter(Boolean);
      return t.length ? t : unit.slice(0, 3);
    }
    /* The cats sing a note: the tune, a third above and a fourth below (a chord on every note). */
    function chord(semi, beats = 0.55, vol = 0.3) {
      const d = (beats * beatMs()) / 1000;
      croon(midiOf(semi), undefined, d, vol);
      croon(midiOf(diatonic(semi, 2)), undefined, d, vol * 0.6);
      croon(midiOf(diatonic(semi, -3)), undefined, d, vol * 0.6);
    }
    /* Every window in the building lights up: the neighbours are listening. */
    function allLights() {
      wins.forEach((w, key) => later(rnd(0, 300), () => { w.classList.add('s-home'); w.style.setProperty('--hue', String(Math.round(rnd(0, 360)))); }));
    }

    /* They come out of the dark and sing the tune back to him, in harmony; he conducts. */
    function winChoir() {
      const choir = emerge(3, false);
      const spots = [[2, 0], [17, 0], [32, 0]];
      choir.forEach((c, k) => at(0.15, () => walkTo(c, spots[k][0], spots[k][1], 0.3)));
      cat.mood('happy');
      cat.pose({ l: 110, r: -110 });
      toon('meow', undefined, { vol: 0.6, rate: 1.2 });
      const t = tune();
      t.forEach((tone, k) => at(0.55 + k * 0.6, () => {
        chord(TONES[tone], 0.55, 0.3);
        [...choir, ...backups].forEach((c) => sing(c, 0.45));
        cat.svg.dataset.mouth = 'open';
        cat.pose(k % 2 ? { l: 130, r: -60 } : { l: 60, r: -130 });
        const col = Math.min(k, cols - 1);
        bump(winAt(col, floorOf(tone)), 'nc-flash');
        choir.forEach((c) => floatNote(centre(c, 0.5, 0.1), toneColor(tone), 'on', 40));
      }));
      at(0.55 + t.length * 0.6 + 0.05, () => {
        chord(0, 1.2, 0.34);
        croon(midiOf(12), undefined, 1.2 * beatMs() / 1000, 0.18);
        toon('choir', undefined, { vol: 0.5 });
        [...choir, ...backups].forEach((c) => { sing(c, 1.1); c.classList.add('nc-joy'); });
        cat.mood('star');
        cat.pose({ l: 150, r: -150 });
        comic('♪ AAAAH ♪', uPt(10, 60), 'big');
        allLights();
      });
      at(3.1, () => { toon('applause', undefined, { vol: 0.35 }); hearts(rigPt(100, 30), 4); });
    }
    /* A conga line along the fence: one, two, three, KICK. */
    function winConga() {
      const line = emerge(3, false, { size: 12 });
      line.forEach((c, k) => at(0.15 + k * 0.1, () => {
        c.classList.add('nc-up');
        walkTo(c, MX - 13 - k * 12, FENCE, 0.4, true);
        toon('sproing', undefined, { vol: 0.25, rate: 1 + k * 0.1 });
      }));
      cat.mood('dance');
      comic('CONGA!', uPt(-20, 82), 'big');
      let x = 0;
      for (let k = 0; k < 8; k++) {
        at(0.8 + k * 0.3, () => {
          const kick = k % 4 === 3;
          hitSound(kick ? 'bongo-high' : 'conga', 0, kick ? 0.8 : 0.6);
          if (kick) {
            cat.pose({ footR: 1, l: 140, r: -40 });
            later(160, () => cat.pose({ footR: 0, l: 30, r: -30 }));
            line.forEach((c) => bump(c, 'nc-kick'));
            comic('HEY!', rigPt(100, 10), 'hit');
          } else {
            x += 2;
            cam.style.setProperty('--mx', String(x));
            cat.pose(k % 2 ? { l: 40, r: -10, sway: 6 } : { l: 10, r: -40, sway: -6 });
            line.forEach((c, n) => walkTo(c, MX + x - 13 - n * 12, FENCE, 0.28, true));
          }
        });
      }
      at(3.2, () => { cat.mood('star'); cat.hop(0.5); });
    }
    /* A new friend comes up with a present in its mouth: a fish skeleton. It's perfect. */
    function winFish() {
      const [c] = emerge(1, false);
      const fish = h('div', 'nc-fishbone');
      fish.innerHTML = FISHBONE; // fixed markup
      c.append(fish);
      at(0.15, () => {
        c.classList.add('nc-up');
        walkTo(c, MX + 15, FENCE, 0.7, true);
        toon('tiptoe', undefined, { vol: 0.5 });
        later(beatMs() * 0.3, () => toon('tiptoe', undefined, { vol: 0.5, rate: 1.2 }));
      });
      at(1.0, () => {
        c.classList.add('nc-joy');
        bubble('for you!', centre(c, 0.5, 0), 900);
        toon('meow', undefined, { vol: 0.5, rate: 1.4 });
      });
      at(1.35, () => {
        const from = centre(fish);
        fish.remove();
        const f2 = h('div', 'nc-fishbone nc-given');
        f2.innerHTML = FISHBONE; // fixed markup
        cat.reach(from.x, from.y, 0.2);
        lob(f2, local(from), local(rigPt(150, 170)), { ms: 0.35 * beatMs(), lift: 20, spin: 20, then: () => toon('bones', undefined, { vol: 0.7 }) });
        later(0.4 * beatMs(), () => f2.classList.add('nc-held'));
      });
      at(1.9, () => {
        cat.mood('star');
        cat.pose({ l: 60, r: -60 });
        hearts(rigPt(100, 70), 6);
        toon('purr', undefined, { vol: 0.8 });
        comic('MY FAVOURITE!', rigPt(100, 0), 'big');
      });
      at(2.7, () => {
        const f = fx.querySelector('.nc-fishbone');
        bump(f, 'nc-flop');
        toon('flop', undefined, { vol: 0.6 });
        bubble('...it moved?', rigPt(100, 30), 800);
      });
    }
    /* A balcony, a white cat with a bow, a sigh, and a rose for Mookie. He catches it in his teeth. */
    function winRose() {
      const w = winAt(0, floors - 1);
      w.classList.add('s-home');
      w.style.setProperty('--hue', '330');
      const bal = h('div', 'nc-balcony');
      const lady = h('i', 'nc-lady');
      lady.innerHTML = catSvg('snow'); // fixed markup
      const rail = h('i', 'nc-rail2');
      rail.innerHTML = BALCONY; // fixed markup
      bal.append(lady, rail);
      w.append(bal);
      toon('creak', undefined, { vol: 0.5 });
      later(120, () => toon('twinkle', undefined, { vol: 0.5 }));
      at(0.5, () => {
        lady.classList.add('nc-sigh');
        hearts(centre(lady, 0.5, 0.2), 4);
        bubble('Mookie...', centre(lady, 0.5, 0), 800);
        toon('ooh', undefined, { vol: 0.4, rate: 1.3 });
      });
      at(1.0, () => {
        const r = photo('rose', 'nc-rose');
        const mouth = local(rigPt(112, 104));
        toon('swish', undefined, { vol: 0.6 });
        lob(r, local(centre(lady, 0.6, 0.6)), mouth, { ms: 0.7 * beatMs(), lift: box().height * 0.2, spin: -340, s0: 0.7, s1: 1, then: () => { r.classList.add('nc-caught'); toon('ting'); } });
      });
      at(1.75, () => {
        cat.mood('star');
        cat.svg.dataset.mouth = 'grin';
        cat.pose({ l: 40, r: -40 });
        comic('MWAH!', centre(lady, 0.5, 0), 'hit');
        hearts(centre(lady, 0.5, 0.3), 3);
      });
      at(2.3, () => {
        bump(cat.el, 'nc-swoon');
        hearts(rigPt(100, 50), 8);
        toon('slide-up', undefined, { vol: 0.4 });
      });
      at(2.9, () => {
        emerge(2, false).forEach((c) => c.classList.add('nc-joy'));
        toon('ooh', undefined, { vol: 0.6 });
      });
    }
    /* They stack up into a pyramid, he jumps on top, they all howl at the moon, and it winks. */
    function winPyramid() {
      const crew0 = emerge(3, false, { size: 12 });
      const extra = [mkCat(pick(FRIENDS), 50, 0, { size: 12 }), mkCat(pick(FRIENDS), 62, 0, { size: 12 }), mkCat(pick(FRIENDS), -4, 0, { size: 12 })];
      extra.forEach((c) => c.classList.add('nc-in'));
      const all = [...crew0, ...extra];
      const rows = [[8, 0], [20, 0], [32, 0], [14, 10.5], [26, 10.5], [20, 21]];
      all.forEach((c, k) => at(0.25 + k * 0.14, () => {
        walkTo(c, rows[k][0], rows[k][1], 0.3, true);
        c.style.zIndex = String(9 + Math.floor(k / 3));
        toon('boing', undefined, { vol: 0.25, rate: 0.9 + k * 0.08 });
      }));
      at(1.35, () => {
        // He jumps from the fence to the top.
        const u = U();
        const dx = (20 - MX) * u;
        const dy = -(21 + 11 - (FENCE - 2.5)) * u;
        cat.el.animate([{ transform: 'translate(0, 0)' }, { transform: `translate(${dx * 0.5}px, ${dy - 30 * u}px)`, offset: 0.5 }, { transform: `translate(${dx}px, ${dy}px) scale(.62)` }],
          { duration: 0.5 * beatMs(), easing: 'ease-in-out', fill: 'forwards' });
        toon('sproing', undefined, { vol: 0.5 });
        cat.mood('happy');
      });
      at(1.95, () => {
        cat.mood('star');
        cat.svg.dataset.mouth = 'o';
        cat.look(-0.5, -1);
        all.forEach((c) => c.classList.add('nc-howl'));
        toon('howl', undefined, { vol: 0.8 });
        croon(midiOf(7), undefined, 0.9, 0.25);
        croon(midiOf(12), undefined, 0.9, 0.2);
        croon(midiOf(16), undefined, 0.9, 0.15);
        comic('AWOOOO!', uPt(10, 70), 'big');
      });
      at(2.7, () => {
        moon.dataset.face = 'wink';
        toon('ting', undefined, { vol: 0.7 });
        toon('twinkle', undefined, { vol: 0.5 });
        sparkle(centre(moon, 0.66, 0.4), 6, 'gold');
        comic('*wink*', centre(moon, 0.5, 0.9), 'hit');
      });
    }
    /* Trash cans roll in, a cat in every one, and they drum: lids for cymbals. */
    function winDrums() {
      const xs = [3, 13, 25, 37, 49];
      const cans = [...bins];
      [25, 37, 49].forEach((x, k) => {
        const b = h('div', 'nc-can nc-rollin');
        b.innerHTML = CAN; // fixed markup
        b.style.setProperty('--x', String(x));
        b.style.setProperty('--d', `${k * 80}ms`);
        cam.insertBefore(b, puddle);
        cans.push(b);
      });
      toon('tin', undefined, { vol: 0.5 });
      eyes.forEach((o) => o.el.classList.add('nc-shut'));
      const drummers = xs.map((x, k) => {
        const c = mkCat(FRIENDS[k % FRIENDS.length], x, 3, { size: 11, cls: 'nc-incan' });
        c.style.setProperty('--d', `${Math.round((0.4 + k * 0.08) * beatMs())}ms`);
        return c;
      });
      at(0.4, () => {
        cans.forEach((b) => b.classList.add('nc-open'));
        toon('pot', undefined, { vol: 0.6 });
        cat.mood('dance');
      });
      const groove = [['bongo-low', 0], ['bongo-high', 1], ['conga', 2], ['bongo-low', 3], ['bongo-high', 4], ['conga', 0], ['bongo-low', 2], ['cowbell', 4]];
      for (let k = 0; k < 14; k++) {
        at(0.9 + k * 0.15, () => {
          const [s, n] = groove[k % groove.length];
          hitSound(s, 0, 0.7);
          bump(drummers[n], 'nc-drum');
          bump(cans[n], 'nc-thump');
          if (k % 2 === 0) cat.pose(k % 4 ? { l: 60, r: -10 } : { l: 10, r: -60 });
        });
      }
      at(3.05, () => {
        toon('crash', undefined, { vol: 0.9 });
        cans.forEach((b) => b.classList.add('nc-fly'));
        cat.mood('star');
        cat.pose({ l: 150, r: -150 });
        comic('CRASH!', uPt(25, 40), 'big');
        punch(uPt(25, 20), 1.06, 380);
      });
    }

    /* ---------------- fails ---------------- */

    /* Mean cats rise out of the bins, his fur goes up like a bottle brush, and he's up a tree. */
    function failGang() {
      redEyes();
      bins.forEach((b) => b.classList.add('nc-pop'));
      toon('pot', undefined, { vol: 0.7 });
      const gang = [mkCat('scrapper', 3, 6, { size: 13, cls: 'nc-rise' }), mkCat('ratty', 13, 6, { size: 13, cls: 'nc-rise' }), ...emerge(2, true)];
      gang.forEach((c) => c.classList.add('nc-hiss'));
      at(0.2, () => { toon('yowl', undefined, { vol: 0.7, rate: 0.8 }); });
      at(0.55, () => {
        cat.mood('shock');
        cat.svg.classList.add('furry');
        cat.fluff(2.1);
        toon('boing', undefined, { vol: 0.6, rate: 0.8 });
        comic('!!', rigPt(100, 10), 'bad');
        punch(rigPt(100, 100), 1.08, 360);
      });
      const branch = h('div', 'nc-branch');
      branch.innerHTML = BRANCH; // fixed markup
      cam.insertBefore(branch, lidCat);
      at(1.0, () => {
        branch.classList.add('nc-down');
        toon('swish', undefined, { vol: 0.5 });
      });
      at(1.25, () => {
        cat.el.classList.add('nc-treed');
        cat.pose({ l: 172, r: -172 });
        toon('zip', undefined, { vol: 0.6 });
        toon('whistle-up', undefined, { vol: 0.4 });
        dust(rigPt(100, 210), 6);
      });
      at(1.9, () => {
        bump(branch, 'nc-shake');
        toon('creak', undefined, { vol: 0.6 });
        gang.forEach((c, k) => walkTo(c, MX - 8 + k * 9, 0, 0.5));
      });
      at(2.6, () => {
        bubble('heh heh heh', centre(gang[0], 0.5, 0), 900);
        toon('hiss', undefined, { vol: 0.6 });
        bump(branch, 'nc-shake');
      });
    }
    /* He dives into a trash can, and the lid clangs shut. Knock knock. */
    function failTrashcan() {
      redEyes();
      const gang = emerge(3, true);
      gang.forEach((c, k) => at(0.2, () => { c.classList.add('nc-hiss'); walkTo(c, 18 + k * 11, 0, 0.6); }));
      at(0.55, () => {
        cat.mood('shock');
        bubble('eep!', rigPt(100, 20), 600);
        toon('squeak', undefined, { vol: 0.5 });
      });
      at(0.95, () => {
        const u = U();
        const dx = (3 - MX - mx) * u;
        const dy = (FENCE - 2.5 - 9) * u;
        bins[0].classList.add('nc-lidup');
        cat.el.animate([{ transform: 'translate(0, 0) rotate(0)' }, { transform: `translate(${dx * 0.55}px, ${-12 * u}px) rotate(160deg)`, offset: 0.5 },
          { transform: `translate(${dx}px, ${dy}px) rotate(180deg) scale(.4)`, opacity: 1, offset: 0.85 }, { transform: `translate(${dx}px, ${dy + 6 * u}px) rotate(180deg) scale(.3)`, opacity: 0 }],
        { duration: 0.5 * beatMs(), easing: 'ease-in', fill: 'forwards' });
        toon('zip', undefined, { vol: 0.6 });
      });
      at(1.5, () => {
        bins[0].classList.remove('nc-lidup');
        bump(bins[0], 'nc-clang');
        toon('pot', undefined, { vol: 1 });
        later(90, () => toon('tin', undefined, { vol: 0.6 }));
        comic('CLANG!', centre(bins[0], 0.5, 0), 'big');
        gang.forEach((c) => c.classList.remove('nc-hiss'));
      });
      at(2.0, () => {
        bins[0].classList.add('nc-peek');
        bump(bins[0], 'nc-shiver');
        toon('squeak', undefined, { vol: 0.3, rate: 0.8 });
      });
      at(2.5, () => {
        bins[0].classList.remove('nc-peek');
        toon('pot', undefined, { vol: 0.7, rate: 1.2 });
        bump(bins[0], 'nc-clang');
      });
      at(2.9, () => {
        toon('tin', undefined, { vol: 0.7 });
        later(beatMs() * 0.25, () => toon('tin', undefined, { vol: 0.7 }));
        bubble('knock knock', centre(gang[0], 0.5, 0), 800);
      });
    }
    /* A biker with an eyepatch on a tiny motorcycle: VROOM. He faints, legs up. */
    function failBiker() {
      redEyes();
      const bike = h('div', 'nc-bike');
      const ride = h('i', 'nc-ride');
      ride.innerHTML = BIKE; // fixed markup
      const rider = h('i', 'nc-rider');
      rider.innerHTML = catSvg('spike'); // fixed markup
      bike.append(rider, ride);
      crew.append(bike);
      toon('vroom', undefined, { vol: 0.8 });
      later(30, () => bike.classList.add('nc-ridein'));
      const smoke = () => dust(centre(ride, 0.95, 0.65), 3);
      at(0.6, smoke);
      at(0.95, () => {
        bike.classList.add('nc-wheelie');
        toon('vroom', undefined, { vol: 0.9, rate: 1.25 });
        smoke();
        comic('VROOM VROOM', centre(bike, 0.5, 0), 'hit');
      });
      at(1.5, () => {
        bike.classList.remove('nc-wheelie');
        rider.classList.add('nc-flip-patch');
        cat.mood('shock');
        toon('honk', undefined, { vol: 0.4 });
      });
      at(1.85, () => {
        cat.mood('dizzy');
        cat.el.classList.add('nc-faint');
        toon('whistle-down', undefined, { vol: 0.4 });
        later(beatMs() * 0.45, () => { toon('thud', undefined, { vol: 0.7 }); comic('*faints*', rigPt(100, 160), 'hit'); });
      });
      at(2.8, () => {
        bike.classList.add('nc-rideoff');
        toon('vroom', undefined, { vol: 0.7, rate: 0.9 });
        smoke();
      });
    }
    /* Red eyes everywhere. He puffs up like a balloon and floats away past the moon. */
    function failBalloon() {
      redEyes(0);
      for (let k = 0; k < 24; k++) {
        at(k * 0.035, () => {
          const e = h('i', 'nc-eye s-off nc-glare nc-swarm');
          e.style.setProperty('--x', rnd(-62, 62).toFixed(1));
          e.style.setProperty('--y', rnd(0, 26).toFixed(1));
          e.style.setProperty('--s', rnd(0.6, 1.3).toFixed(2));
          lurk.append(e);
          if (k % 5 === 0) toon('pop', undefined, { vol: 0.15, rate: rnd(0.8, 1.6) });
        });
      }
      at(0.9, () => {
        cat.mood('shock');
        cat.svg.classList.add('furry');
        cat.fluff(2.4);
        cat.el.classList.add('nc-puff');
        toon('inflate', undefined, { vol: 0.9 });
      });
      at(1.7, () => {
        cat.el.classList.add('nc-float');
        toon('whistle-up', undefined, { vol: 0.4 });
        moon.dataset.face = 'gasp';
      });
      at(2.6, () => { comic('bye...', uPt(MX, 92), 'hit'); });
      at(3.0, () => toon('raspberry', undefined, { vol: 0.4 }));
    }
    /* The neighbour leans out of a window: SCRAM! A boot. BONK. Off the fence he goes. */
    function failBoot() {
      redEyes();
      const w = winAt(cols - 1, floors - 1);
      w.classList.add('s-home', 's-wide');
      w.style.setProperty('--hue', '40');
      const n = h('div', 'nc-neighbour');
      n.append(photo('grump', 'nc-grump'));
      w.append(n);
      toon('creak', undefined, { vol: 0.8 });
      at(0.3, () => {
        bubble('SCRAM, CATS!', centre(n, 0.5, 0), 900);
        toon('roar', undefined, { vol: 0.5, rate: 1.3 });
      });
      at(0.85, () => {
        const b = photo('boot', 'nc-boot');
        toon('swish', undefined, { vol: 0.8 });
        lob(b, local(centre(n, 0.3, 0.6)), local(rigPt(100, 40)), { ms: 0.6 * beatMs(), lift: box().height * 0.15, spin: -540, s0: 0.6, s1: 1, then: () => b.classList.add('nc-bonked') });
      });
      at(1.45, () => {
        toon('punch', undefined, { vol: 1 });
        toon('boing', undefined, { vol: 0.5 });
        comic('BONK!', rigPt(100, 10), 'big');
        cat.mood('dizzy');
        punch(rigPt(100, 60), 1.1, 380);
        sparkle(rigPt(100, 30), 6, '');
      });
      at(2.1, () => {
        cat.el.classList.add('nc-topple');
        toon('whistle-down', undefined, { vol: 0.6 });
      });
      at(2.65, () => {
        toon('crash', undefined, { vol: 0.8 });
        toon('pot', undefined, { vol: 0.6, rate: 0.8 });
        comic('CRASH!', uPt(MX - 14, 14), 'big');
      });
      at(3.0, () => {
        emerge(2, true).forEach((c) => c.classList.add('nc-joy'));
        bubble('heh heh', uPt(20, 18), 800);
        w.classList.remove('s-wide');
        toon('clink', undefined, { vol: 0.5 });
      });
    }
    /* The mean cats line up and yowl his tune back at him, horribly. The neighbours shut their
       windows. */
    function failDiss() {
      redEyes();
      const gang = emerge(3, true);
      gang.forEach((c, k) => at(0.15, () => walkTo(c, 4 + k * 13, 0, 0.35)));
      const t = tune();
      const words = ['♪ NYAH ♪', '♪ NYAH ♪', '♪ PFFFT ♪', '♪ MEH ♪'];
      t.forEach((tone, k) => at(0.6 + k * 0.55, () => {
        const s = TONES[tone];
        const d = (0.5 * beatMs()) / 1000;
        croon(midiOf(s) + 0.45, undefined, d, 0.3);
        croon(midiOf(s) - 1.1, undefined, d, 0.22);
        gang.forEach((c) => sing(c, 0.4));
        bubble(words[k % words.length], centre(gang[k % gang.length], 0.5, 0), 600);
        cat.mood(k ? 'sad' : 'shock');
      }));
      at(0.6 + t.length * 0.55, () => {
        toon('yowl', undefined, { vol: 0.8, rate: 0.75 });
        gang.forEach((c) => sing(c, 0.8));
      });
      at(2.7, () => {
        wins.forEach((w) => { if (w.classList.contains('s-call')) w.classList.add('s-slam'); });
        toon('clink', undefined, { vol: 0.6 });
        later(120, () => toon('clink', undefined, { vol: 0.5, rate: 1.2 }));
        cat.mood('sad');
        rest();
        bubble('...', rigPt(100, 30), 800);
      });
    }

    /* ---------------- Big Tom ---------------- */

    /* His tough face cracks. He sobs. He joins in, in falsetto, and gives Mookie his collar. */
    function bossWin() {
      tom.dataset.mood = 'shock';
      toon('gong', undefined, { vol: 0.3 });
      at(0.35, () => {
        tom.classList.add('nc-cracked');
        toon('clink', undefined, { vol: 0.8, rate: 0.6 });
        toon('scratch', undefined, { vol: 0.4 });
        comic('CRACK!', tomPt(100, 40), 'hit');
      });
      at(0.85, () => {
        tom.dataset.mood = 'sob';
        toon('sob', undefined, { vol: 1 });
        hench.forEach((c, k) => {
          if (!c.classList.contains('nc-love')) {
            c.classList.add('nc-love');
            const [x, y, up] = SIDE[k];
            if (up) c.classList.add('nc-up');
            walkTo(c, x, y, 0.6, up);
          }
        });
      });
      at(1.75, () => {
        tom.dataset.mood = 'falsetto';
        const t = tune();
        t.forEach((tone, k) => later(k * 0.36 * beatMs(), () => {
          croon(midiOf(TONES[tone] + 12), undefined, (0.34 * beatMs()) / 1000, 0.3);
          croon(midiOf(TONES[tone]), undefined, (0.34 * beatMs()) / 1000, 0.22);
          floatNote(tomPt(100, 112), toneColor(tone), 'on', 40);
          hench.forEach((c) => sing(c, 0.3));
          cat.svg.dataset.mouth = 'open';
        }));
        comic('♪ ooo-OOO ♪', tomPt(100, 0), 'hit');
        cat.mood('happy');
      });
      at(2.85, () => {
        const c = h('i', 'nc-collar');
        c.innerHTML = COLLAR; // fixed markup
        tom.classList.add('nc-bare');
        toon('swish', undefined, { vol: 0.6 });
        lob(c, local(tomPt(100, 128)), local(rigPt(100, 124)), { ms: 0.5 * beatMs(), lift: box().height * 0.12, spin: 360, s0: 1.1, s1: 0.7, then: () => { c.classList.add('nc-worn'); toon('clink', undefined, { vol: 0.7 }); cat.mood('star'); sparkle(rigPt(100, 124), 8, 'gold'); } });
      });
    }
    /* "GET HIM!" The gang chases Mookie off, in a cloud of dust. */
    function bossLose() {
      tom.dataset.mood = 'hiss';
      bubble('GET HIM!', tomPt(100, 10), 900);
      toon('yowl', undefined, { vol: 0.9, rate: 0.7 });
      at(0.5, () => {
        hench.forEach((c) => { if (!c.classList.contains('nc-love')) { c.classList.add('nc-hiss'); walkTo(c, MX + 10, 0, 0.5); } });
        tom.classList.add('nc-leap');
        toon('hiss', undefined, { vol: 0.9 });
      });
      at(0.9, () => {
        cat.mood('shock');
        cat.svg.classList.add('furry');
        cat.fluff(2.2);
        toon('boing', undefined, { vol: 0.6 });
        comic('YIKES!', rigPt(100, 10), 'bad');
      });
      at(1.3, () => {
        cat.el.classList.add('nc-run');
        toon('zip', undefined, { vol: 0.7 });
        dust(rigPt(100, 210), 8);
      });
      at(1.6, () => {
        hench.forEach((c) => { if (!c.classList.contains('nc-love')) walkTo(c, -110, 0, 0.6); });
        toon('yowl', undefined, { vol: 0.6 });
      });
      at(2.3, () => {
        toon('crash', undefined, { vol: 0.6 });
        comic('YOWWW!', uPt(-40, 50), 'big');
        dust(uPt(-50, 10), 8);
      });
      at(2.9, () => {
        const friends = hench.filter((c) => c.classList.contains('nc-love'));
        if (friends.length) bubble('...oops', centre(friends[0], 0.5, 0), 800);
        tom.dataset.mood = 'smug';
      });
    }
  },
};
