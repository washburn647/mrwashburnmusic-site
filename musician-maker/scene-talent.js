/* Talent Show, rhythm and do re mi. Mookie on stage, and the crowd in front of him: the backs
   of their heads along the bottom of the screen. The place is different every round (THEMES):
   a comedy club's brick wall, an opera house, a school gym, a county-fair barn, the Moon.
   The host: Mr. Toby, a real Toby jug from about 1780 (props/CREDITS.txt) with googly eyes,
   on his pedestal at the side of the stage. He sings the call into his little mic and tips his
   hat on every note (he's bald under it).
   The light board over the stage shows the call: each note puts a bulb up in its count (a
   du-de, two in one count); in do re mi games each bulb sits as high as its note. Each of the
   learner's notes lights one: gold on time, silver close, red way off.
   Mookie's act is how the learner answers (make's kind and task): Speak It or Sing It, he's at
   the mic; a do re mi game's other tasks, a rainbow xylophone with a bar per note in the
   notes' colours; everything else, the drum (and a cymbal, for show). Every note the learner
   plays is his: a stick comes down, a mallet hits its bar, or a note comes out of the mic.
   The crowd parties as the combo grows: they bob, they clap, they hold up their phones, the
   lights sweep, and at the top there's confetti, pyro and a rainbow light board.
   Win (random, never twice running): a standing ovation and roses; an encore solo that brings
   the house down; the trophy comes down and it's too heavy; Bindi and Rusty in the front row
   swoon; fireworks in his shape; the curtain comes down and up again on a cape and a crown.
   Miss: boos and tomatoes, one way or another: a hail of them; the hook drags him off; one hits
   the screen and a windscreen wiper wipes it; a herring slaps him; Mr. Toby pulls the trapdoor;
   the lights go out, crickets, and one tomato out of the dark.
   Boss: The Heckler. Rusty in a theatre box with a crate of tomatoes and a bib, heckling the
   call. Each hit wins him over a little (he puts a tomato back); a miss and he throws one.
   Beat him and he throws a rose, leans on his crate, and it tips over onto him; lose and he
   dumps the whole crate on Mookie.
   Fixed markup only: nothing a learner types goes in here (call syllables are du/de, or do re mi). */

import { rigMookie } from './rig.js';
import { rigCat } from './cats.js';
import { toon, hit as hitSound, note as noteSound } from './sound.js';
import { gagDeck } from './gags.js';
import { callBubble } from './speech.js';
import { fitSigns } from './signs.js';
import { toneColor } from './tune.js';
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
const INK = '#17171b';
// Reduced motion: the crowd and the lights keep still between the big moments.
const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const GAGS = {
  win: { ovation: 'Standing ovation and roses', encore: 'Encore! A solo that brings the house down', trophy: 'The trophy, too heavy', fans: 'Bindi and Rusty swoon', fireworks: 'Fireworks shaped like him', cape: 'Curtain down, up again in a cape and crown' },
  fail: { tomatoes: 'Boos and a hail of tomatoes', hook: 'The hook drags him off', splat: 'A tomato on the screen, and the wiper', fish: 'Slapped with a herring', trapdoor: 'Mr. Toby pulls the trapdoor', crickets: 'Lights out, crickets, one tomato' },
};
const winGag = gagDeck(['ovation', 'ovation', 'encore', 'trophy', 'fans', 'fireworks', 'cape'], () => talentShow.gagsOn?.win);
const failGag = gagDeck(['tomatoes', 'tomatoes', 'hook', 'splat', 'fish', 'trapdoor', 'crickets'], () => talentShow.gagsOn?.fail);

/* Five places, one per game in turn: the backdrop, the curtains' velvet, the drum's wrap, the
   crowd and a sign change together (scene-talent.css, [data-theme]). */
const THEMES = [
  { id: 'club', fans: ['cat', 'beanie', 'bear', 'bunny', 'cat', 'bun'], sign: 'OPEN MIC' },
  { id: 'opera', fans: ['tophat', 'tiara', 'feather', 'tophat', 'bun', 'tiara'] },
  { id: 'gym', fans: ['cat', 'party', 'bunny', 'pigtails', 'bear', 'party'], sign: 'GO MOOKIE!' },
  { id: 'barn', fans: ['chicken', 'cow', 'pig', 'sheep', 'chicken', 'cow'], sign: 'COUNTY FAIR' },
  { id: 'moon', fans: ['alien', 'robot', 'blob', 'alien', 'robot'], sign: 'LIVE FROM THE MOON' },
];
let themeAt = Math.floor(Math.random() * THEMES.length);
const nextTheme = () => THEMES[themeAt++ % THEMES.length];

/* ---------------- drawings ---------------- */

/* The crowd, from behind (40 x 50 each, shoulders on y = 50): heads, ears and hats. Arms go
   up to cheer and clap, and shake at a boo. */
const HEAD = '<ellipse cx="20" cy="23" rx="11.5" ry="12"/>';
const TOPS = {
  cat: '<path d="M10.5 18 L9 5 L17.5 12.5 Z M29.5 18 L31 5 L22.5 12.5 Z"/>',
  bear: '<circle cx="10.5" cy="13.5" r="5"/><circle cx="29.5" cy="13.5" r="5"/>',
  bunny: '<path d="M14.5 15 Q9 -6 14.5 -9 Q19.5 -6 18.5 14 Z M25.5 15 Q31 -6 25.5 -9 Q20.5 -6 21.5 14 Z"/>',
  beanie: '<path d="M10.5 18 L9 5 L17.5 12.5 Z M29.5 18 L31 5 L22.5 12.5 Z"/><path d="M8.5 19 Q9 7 20 7 Q31 7 31.5 19 Z"/><circle cx="20" cy="5.5" r="3.4"/>',
  bun: '<circle cx="20" cy="9.5" r="5.5"/><path class="gold" d="M15.5 9 Q20 6.5 24.5 9" stroke-width="1.4" fill="none"/>',
  tophat: '<rect x="12.5" y="-4" width="15" height="15" rx="1.2"/><rect x="7.5" y="10" width="25" height="3.4" rx="1.7"/><rect class="tband" x="12.5" y="7" width="15" height="3"/>',
  tiara: '<circle cx="20" cy="10" r="5"/><path class="gold" d="M11 15 L13 8.5 L16 13 L20 6 L24 13 L27 8.5 L29 15 Z"/>',
  feather: '<path d="M7.5 16 Q20 4 32.5 16 Z"/><path class="plume" d="M27 12 Q41 -7 31 -12 Q34 -1 24 11 Z"/>',
  party: '<path d="M10.5 18 L9 5 L17.5 12.5 Z M29.5 18 L31 5 L22.5 12.5 Z"/><path class="hat" d="M14.5 12 L20 -8 L25.5 12 Z"/><circle class="hat" cx="20" cy="-8.5" r="2.6"/>',
  pigtails: '<circle cx="7.5" cy="21" r="5.2"/><circle cx="32.5" cy="21" r="5.2"/><path class="tband" d="M10.5 18 L13 21 M29.5 18 L27 21" stroke-width="2.4"/>',
  chicken: '<path class="comb" d="M13 13 Q13 4 17 8 Q18 1 21.5 7 Q24 1 26.5 8.5 Q30 6 27.5 14 Z"/>',
  cow: '<path class="horn" d="M11 15 Q3 12 4.5 4 Q8 10 14 11.5 Z M29 15 Q37 12 35.5 4 Q32 10 26 11.5 Z"/><ellipse cx="6.5" cy="20" rx="5.5" ry="2.6" transform="rotate(-18 6.5 20)"/><ellipse cx="33.5" cy="20" rx="5.5" ry="2.6" transform="rotate(18 33.5 20)"/>',
  pig: '<path d="M10.5 14 L4 23 L13.5 20 Z M29.5 14 L36 23 L26.5 20 Z"/>',
  sheep: '<circle cx="11.5" cy="17" r="6.5"/><circle cx="20" cy="12.5" r="7.5"/><circle cx="28.5" cy="17" r="6.5"/><circle cx="12" cy="27" r="6.5"/><circle cx="28" cy="27" r="6.5"/>',
  alien: '<path d="M15 12 L10 2 M25 12 L30 2" stroke-width="1.8" fill="none" stroke-linecap="round"/><circle class="glow" cx="10" cy="2" r="2.6"/><circle class="glow" cx="30" cy="2" r="2.6"/><ellipse cx="20" cy="20" rx="14" ry="13"/>',
  robot: '<rect x="8.5" y="9" width="23" height="22" rx="3"/><path d="M20 9 V2" stroke-width="1.8" fill="none"/><circle class="blink" cx="20" cy="2" r="2.6"/><rect x="5.5" y="15" width="3" height="9" rx="1"/><rect x="31.5" y="15" width="3" height="9" rx="1"/>',
  blob: '<path d="M16 17 L12 6 M24 17 L28 6" stroke-width="1.8" fill="none" stroke-linecap="round"/><circle cx="12" cy="5" r="3.4"/><circle cx="28" cy="5" r="3.4"/><circle class="pupil" cx="12" cy="5" r="1.4"/><circle class="pupil" cx="28" cy="5" r="1.4"/>',
};
const NO_HEAD = new Set(['robot']);
const ARMS = '<g class="arms"><path class="arm" d="M9.5 44 Q1 33 3 14"/><path class="arm" d="M30.5 44 Q39 33 37 14"/><circle cx="3" cy="13" r="3.8"/><circle cx="37" cy="13" r="3.8"/></g>';
const fanSvg = (kind) => `<svg viewBox="0 0 40 50" aria-hidden="true">${ARMS}<path d="M2.5 52 Q3.5 34.5 20 33.5 Q36.5 34.5 37.5 52 Z"/>${kind === 'blob' ? '<path d="M6 52 Q2 32 10 25 Q20 15 30 25 Q38 32 34 52 Z"/>' : NO_HEAD.has(kind) ? '' : HEAD}${TOPS[kind] || ''}</svg>`;

/* The light board's paw print, the drum's logo. */
const PAW = '<ellipse cx="20" cy="30" rx="11" ry="9.5"/><ellipse cx="7" cy="17" rx="4.6" ry="5.6" transform="rotate(-20 7 17)"/><ellipse cx="15.5" cy="8.5" rx="4.6" ry="5.8" transform="rotate(-6 15.5 8.5)"/><ellipse cx="24.5" cy="8.5" rx="4.6" ry="5.8" transform="rotate(6 24.5 8.5)"/><ellipse cx="33" cy="17" rx="4.6" ry="5.6" transform="rotate(20 33 17)"/>';
const SPARK = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -10 Q1.5 -1.5 10 0 Q1.5 1.5 0 10 Q-1.5 1.5 -10 0 Q-1.5 -1.5 0 -10 Z"/>`;

/* Mookie's three acts, drawn into his own drawing (rig.js, 200 x 222) in front of his body and
   behind his arms, so his paws come down on them. */
const LUGS = [64, 80, 120, 136].map((x) => `<rect x="${x - 1.6}" y="${190 + Math.abs(x - 100) * 0.05}" width="3.2" height="13" rx="1.3"/>`).join('');
const DRUM = `<g class="ts-act ts-drum">
  <g class="dr-cym"><path d="M186 151 V227 M177 227 L186 214 L195 227" stroke="#8d929c" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <g class="dr-cymbal"><ellipse cx="185" cy="149" rx="21" ry="5" fill="#e8b93a" stroke="#8a6414" stroke-width="1.4"/>
      <ellipse cx="185" cy="148" rx="5" ry="1.6" fill="#b88a20"/><path d="M169 149.5 Q185 145 201 149.5" stroke="#fff3c4" stroke-width="1.2" fill="none" opacity=".8"/></g></g>
  <path d="M66 205 L53 229 M134 205 L147 229 M100 214 V230" stroke="#8d929c" stroke-width="3.4" stroke-linecap="round"/>
  <path class="dr-shell" d="M56 185 V207 Q100 221 144 207 V185 Z" stroke="${INK}" stroke-width="2.2"/>
  <path d="M61 188 V209" stroke="#fff" stroke-opacity=".35" stroke-width="3.5" stroke-linecap="round"/>
  <path d="M69 189.5 V211" stroke="#fff" stroke-opacity=".18" stroke-width="2" stroke-linecap="round"/>
  <g class="dr-glints" fill="#fff">${SPARK(126, 194, 0.35)}${SPARK(76, 204, 0.25)}${SPARK(140, 205, 0.22)}</g>
  <g fill="#dfe3ea" stroke="#5e626a" stroke-width=".8">${LUGS}</g>
  <g class="dr-logo" transform="translate(91.5 191.5) scale(.42)">${PAW}</g>
  <path d="M56 207 Q100 221 144 207" stroke="#c9cdd5" stroke-width="3" fill="none"/>
  <g class="dr-top"><ellipse class="dr-head" cx="100" cy="185" rx="44" ry="9.5" fill="#f6eedb" stroke="#c9cdd5" stroke-width="3.2"/>
    <ellipse cx="100" cy="185.5" rx="15" ry="3.2" fill="#e8dcc0"/></g>
</g>`;
/* The xylophone: a bar per note, do to do', in the notes' colours, low (and long) on the
   left, wider than he is. */
const XTONES = ['do', 're', 'mi', 'fa', 'so', 'la', 'ti', 'hdo'];
const barX = (k) => 30 + k * 20;
const BARS = XTONES.map((t, k) => {
  const x = barX(k) - 8.5;
  const y0 = 159 + k * 1.7;
  const y1 = 211 - k * 1.7;
  return `<g class="xb" data-k="${k}"><rect x="${x}" y="${y0.toFixed(1)}" width="17" height="${(y1 - y0).toFixed(1)}" rx="3.5" fill="${toneColor(t)}" stroke="${INK}" stroke-width="1.6"/>
    <path d="M${x + 4} ${(y0 + 4).toFixed(1)} V${(y1 - 4).toFixed(1)}" stroke="#fff" stroke-opacity=".5" stroke-width="2.8" stroke-linecap="round"/>
    <circle cx="${x + 8.5}" cy="${(y0 + 6).toFixed(1)}" r="1.6" fill="#3a3a44"/><circle cx="${x + 8.5}" cy="${(y1 - 6).toFixed(1)}" r="1.6" fill="#3a3a44"/></g>`;
}).join('');
const XYLO = `<g class="ts-act ts-xylo">
  <path d="M26 204 L14 231 M174 194 L186 231 M18 222 H182" stroke="#6e3b1d" stroke-width="4" fill="none" stroke-linecap="round"/>
  <path d="M14 168 L186 180 M14 204 L186 192" stroke="#9a5b32" stroke-width="7" stroke-linecap="round"/>
  ${BARS}
</g>`;
/* A 1950s mic on a stand, just under his chin. */
const MIC = `<g class="ts-act ts-mic">
  <path d="M100 140 V214" stroke="#2b2b33" stroke-width="4.2"/>
  <ellipse cx="100" cy="216" rx="24" ry="5.5" fill="#2b2b33"/><ellipse cx="95" cy="214.5" rx="10" ry="1.6" fill="#5a5a66"/>
  <path d="M93 141 H107" stroke="#2b2b33" stroke-width="5" stroke-linecap="round"/>
  <g class="mc-head"><rect x="87" y="117" width="26" height="25" rx="11" fill="#d5d9e0" stroke="${INK}" stroke-width="2"/>
    <path d="M89.5 123 H110.5 M89 135.5 H111" stroke="#7d828c" stroke-width="1.6"/>
    <path d="M87 129.5 H113" stroke="${INK}" stroke-width="3.4"/>
    <path d="M92 120.5 Q95 119 99 119.5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".85"/></g>
</g>`;
/* Held in his paws (drawn under each paw, so the paw grips it): drumsticks, or mallets. */
const STICK = (dir) => `<g class="ts-stick"><path d="M${-dir * 2} 1 L${dir * 27} 3.5" stroke="#3a2a12" stroke-width="5.6" stroke-linecap="round"/><path d="M${-dir * 2} 1 L${dir * 27} 3.5" stroke="#ecc98a" stroke-width="3.4" stroke-linecap="round"/></g>`;
const MALLET = `<g class="ts-mallet"><path d="M0 -4 V-14" stroke="#3a2a12" stroke-width="3.8" stroke-linecap="round"/><path d="M0 -4 V-14" stroke="#ecc98a" stroke-width="2.2" stroke-linecap="round"/>
  <circle cy="-17.5" r="4.8" fill="#e5484d" stroke="${INK}" stroke-width="1.3"/><circle cx="-1.6" cy="-19" r="1.4" fill="#fff" opacity=".75"/></g>`;
/* What he wears in the wins: a cape behind him and a crown. */
const CAPE = `<g class="ts-prop ts-cape"><path d="M64 112 Q34 168 26 216 Q100 232 174 216 Q166 168 136 112 Z" fill="#7b2cbf" stroke="#3c0f66" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M40 200 Q100 214 160 200" stroke="#f2c94c" stroke-width="3" fill="none"/><g fill="#fff6c4">${SPARK(46, 168, 0.5)}${SPARK(154, 160, 0.45)}${SPARK(40, 196, 0.35)}${SPARK(162, 196, 0.4)}</g>
  <path d="M60 116 Q52 100 66 96 L80 112 Z M140 116 Q148 100 134 96 L120 112 Z" fill="#f4eee0" stroke="#3c0f66" stroke-width="1.6"/></g>`;
const CROWN = `<g class="ts-prop ts-crown"><path d="M70 47 L65 17 L83 33 L100 9 L117 33 L135 17 L130 47 Z" fill="#f2c94c" stroke="#8a6414" stroke-width="2" stroke-linejoin="round"/>
  <path d="M71 41 H129" stroke="#c9952a" stroke-width="2"/><circle cx="100" cy="36" r="4.2" fill="#e5484d" stroke="#8a1c1c"/><circle cx="83" cy="39" r="3" fill="#3e7be0"/><circle cx="117" cy="39" r="3" fill="#46a758"/>
  <circle cx="65" cy="17" r="3.2" fill="#fff6c4"/><circle cx="100" cy="9" r="3.2" fill="#fff6c4"/><circle cx="135" cy="17" r="3.2" fill="#fff6c4"/></g>`;

/* A tomato, and the splat it makes. */
const TOMATO = `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="22" r="15.5" fill="#e0322b" stroke="#7a1410" stroke-width="2"/>
  <path d="M11 21 Q12 14 18 13" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".55"/>
  <path d="M20 7.5 L23 11.5 L29.5 9.5 L25.5 15 L28.5 19 L21.5 17 L20 21.5 L18.5 17 L11.5 19 L14.5 15 L10.5 9.5 L17 11.5 Z" fill="#3f9a3c" stroke="#1f5a1c" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
const BLOB = 'M0 -13 Q5 -15 7 -9 Q13 -11 12 -4 Q19 -1 12 4 Q16 11 8 10 Q7 17 1 12 Q-4 17 -6 10 Q-14 12 -11 5 Q-18 1 -12 -3 Q-15 -11 -6 -9 Q-4 -15 0 -13 Z';
const GOO = (x, y, s, r = 0) => `<g class="ts-goo" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${r.toFixed(0)}) scale(${s.toFixed(2)})"><g class="gi">
  <path d="${BLOB}" fill="#d62828" stroke="#8a1010" stroke-width="1.2"/><path class="drip" d="M3 10 Q4.5 20 2.5 25 Q0 21 1 11 Z" fill="#d62828"/>
  <g fill="#f6d36b"><ellipse cx="-4" cy="-2" rx="1.6" ry="1"/><ellipse cx="3" cy="2" rx="1.6" ry="1" transform="rotate(40 3 2)"/><ellipse cx="0" cy="-7" rx="1.4" ry=".9"/></g>
  <path d="M-6 -6 Q-2 -10 3 -9" stroke="#ff8a7a" stroke-width="2" fill="none" stroke-linecap="round"/></g></g>`;
const SPLAT = `<svg viewBox="-20 -20 40 46" aria-hidden="true">${GOO(0, 0, 1)}</svg>`;
const ROSE = `<svg viewBox="0 0 30 60" aria-hidden="true"><path d="M15 22 Q13 40 16 58" stroke="#2f7a3c" stroke-width="2.6" fill="none" stroke-linecap="round"/>
  <path d="M15 38 Q24 34 26 26 Q18 28 15 38 Z" fill="#3f9a4c"/><path d="M15 46 Q6 44 4 36 Q12 37 15 46 Z" fill="#3f9a4c"/>
  <circle cx="15" cy="13" r="10" fill="#d0213b" stroke="#7a0f1f" stroke-width="1.4"/><path d="M9 11 Q15 4 21 11 Q15 18 9 11 Z M11 16 Q15 21 20 15" stroke="#7a0f1f" stroke-width="1.3" fill="none"/></svg>`;
/* The vaudeville hook: a shepherd's crook on a very long pole, from the wings. */
const HOOK = `<svg viewBox="0 0 1600 70" aria-hidden="true"><path d="M1600 46 H72 Q24 46 24 22 Q24 4 44 4 Q64 4 64 22" stroke="#4a2a12" stroke-width="12" fill="none" stroke-linecap="round"/>
  <path d="M1600 46 H72 Q24 46 24 22 Q24 4 44 4 Q64 4 64 22" stroke="#b07a42" stroke-width="7" fill="none" stroke-linecap="round"/>
  <path d="M1600 43 H80" stroke="#e0b07a" stroke-width="2" opacity=".7"/></svg>`;
/* The windscreen wiper (its pivot at the bottom of the svg). */
const WIPER = `<svg viewBox="0 0 40 400" aria-hidden="true"><path d="M20 400 V30" stroke="#1d1d22" stroke-width="10" stroke-linecap="round"/>
  <rect x="13" y="0" width="14" height="300" rx="6" fill="#2b2b33"/><path d="M20 6 V294" stroke="#55555f" stroke-width="3"/><circle cx="20" cy="390" r="14" fill="#1d1d22"/></svg>`;
/* The tomato crate (the boss's ammunition). */
const CRATE = `<svg viewBox="0 0 120 80" aria-hidden="true">
  <g class="cr-toms">${[[18, 22], [34, 16], [52, 20], [70, 14], [88, 20], [104, 22], [26, 8], [60, 4], [44, 6], [80, 6], [96, 10]].map(([x, y]) => `<circle cx="${x}" cy="${y + 8}" r="10" fill="#e0322b" stroke="#7a1410" stroke-width="1.6"/><path d="M${x - 4} ${y + 1} L${x} ${y + 3} L${x + 4} ${y + 1}" stroke="#3f9a3c" stroke-width="2.4" fill="none" stroke-linecap="round"/>`).join('')}</g>
  <rect x="2" y="28" width="116" height="50" rx="3" fill="#c48a4a" stroke="#5a3a1a" stroke-width="2.4"/>
  <path d="M2 44 H118 M2 62 H118" stroke="#8a5a2a" stroke-width="2"/><path d="M10 30 V76 M110 30 V76" stroke="#8a5a2a" stroke-width="3"/>
  <text x="60" y="58" font-family="Fredoka, sans-serif" font-weight="700" font-size="13" text-anchor="middle" fill="#7a1410" data-fit="88">TOMATOES</text></svg>`;
/* A heap of tomatoes (200 x 120): rows of 8, 6, 5 and 3. */
const HEAP = `<svg viewBox="0 0 200 120" aria-hidden="true">${Array.from({ length: 22 }, (_, k) => {
  const row = k < 8 ? 0 : k < 14 ? 1 : k < 19 ? 2 : 3;
  const n = [8, 6, 5, 3][row];
  const i = [0, 8, 14, 19][row];
  const x = 100 + ((k - i) - (n - 1) / 2) * 23 + (row % 2) * 4;
  const y = 104 - row * 19;
  return `<circle cx="${x}" cy="${y}" r="13" fill="#e0322b" stroke="#7a1410" stroke-width="2"/><path d="M${x - 5} ${y - 11} L${x} ${y - 8} L${x + 5} ${y - 11}" stroke="#3f9a3c" stroke-width="3" fill="none" stroke-linecap="round"/>`;
}).join('')}<path d="M20 112 Q30 122 44 113 M150 114 Q166 124 178 112" stroke="#d62828" stroke-width="5" fill="none" stroke-linecap="round"/></svg>`;
/* The theatre box's gilded front. */
const BOX_RAIL = `<svg viewBox="0 0 160 60" preserveAspectRatio="none" aria-hidden="true">
  <path d="M0 6 Q80 -4 160 6 V50 Q80 64 0 50 Z" fill="#7a1525" stroke="#3a0a12" stroke-width="2.5"/>
  <path d="M0 6 Q80 -4 160 6" stroke="#f2c94c" stroke-width="6" fill="none"/><path d="M0 50 Q80 64 160 50" stroke="#c9952a" stroke-width="5" fill="none"/>
  <g fill="#f2c94c"><circle cx="24" cy="29" r="5"/><circle cx="80" cy="31" r="7"/><circle cx="136" cy="29" r="5"/></g>
  <path d="M38 30 Q59 18 66 30 M94 30 Q101 18 122 30" stroke="#f2c94c" stroke-width="2.6" fill="none" stroke-linecap="round"/></svg>`;
/* Mr. Toby's pedestal, with his little mic on a gooseneck. */
const PEDESTAL = `<svg viewBox="0 0 100 64" aria-hidden="true">
  <path d="M8 10 H92 L86 60 H14 Z" fill="#2e2a3a" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M22 14 L24 58 M40 14 L41 58 M60 14 L59 58 M78 14 L76 58" stroke="#4a4458" stroke-width="3"/>
  <rect x="2" y="3" width="96" height="10" rx="4" fill="#f2c94c" stroke="#8a6414" stroke-width="2"/>
  <rect x="28" y="26" width="44" height="16" rx="3" fill="#f2c94c" stroke="#8a6414" stroke-width="1.6"/>
  <text x="50" y="38.5" font-family="Fredoka, sans-serif" font-weight="700" font-size="11" text-anchor="middle" fill="#3a2a08" letter-spacing="1" data-fit="38">HOST</text></svg>`;
const TOBY_MIC = `<svg viewBox="0 0 30 70" aria-hidden="true"><path d="M24 70 V44 Q24 30 14 26" stroke="#2b2b33" stroke-width="2.6" fill="none"/>
  <rect x="4" y="12" width="15" height="18" rx="7" fill="#d5d9e0" stroke="${INK}" stroke-width="1.6" transform="rotate(-24 11 21)"/>
  <path d="M5 19 H18" stroke="${INK}" stroke-width="2" transform="rotate(-24 11 21)"/></svg>`;
const DOME = `<svg viewBox="0 0 60 34" aria-hidden="true"><path d="M3 34 Q3 6 30 5 Q57 6 57 34 Z" fill="#efe2cb" stroke="#b5a184" stroke-width="1.4"/>
  <path d="M14 16 Q21 10 30 9" stroke="#fff" stroke-width="3.2" fill="none" opacity=".75" stroke-linecap="round"/>
  <g class="tt-hairs" stroke="#5a4632" stroke-width="1.3" fill="none" stroke-linecap="round"><path d="M27 6 Q24 -3 29 -7"/><path d="M31 5 Q33 -4 29.5 -9"/><path d="M35 6 Q39 -1 37 -6"/></g></svg>`;

/* The places' signs. */
const SIGNS = {
  club: (t) => `<svg viewBox="0 0 160 44" aria-hidden="true"><rect x="3" y="3" width="154" height="38" rx="19" fill="none" stroke="#38e8ff" stroke-width="3"/>
    <text x="80" y="30" font-family="Fredoka, sans-serif" font-weight="700" font-size="22" text-anchor="middle" fill="none" stroke="#ff5fd2" stroke-width="2.4" letter-spacing="2" data-fit="136">${t}</text></svg>`,
  gym: (t) => `<svg viewBox="0 0 200 50" preserveAspectRatio="none" aria-hidden="true"><path d="M2 6 Q100 -2 198 6 L196 44 Q100 52 4 44 Z" fill="#fffdf2" stroke="#c9c0a8" stroke-width="2"/>
    <text x="100" y="34" font-family="Fredoka, sans-serif" font-weight="700" font-size="24" text-anchor="middle" fill="#3e7be0" stroke="#17171b" stroke-width=".8" data-fit="176">${t}</text></svg>`,
  barn: (t) => `<svg viewBox="0 0 180 46" aria-hidden="true"><path d="M4 4 H176 V42 H4 Z" fill="#f2e2b8" stroke="#6a4424" stroke-width="3"/><path d="M4 18 H176 M4 30 H176" stroke="#d8c08a" stroke-width="1.2"/>
    <text x="90" y="31" font-family="Fredoka, sans-serif" font-weight="700" font-size="20" text-anchor="middle" fill="#a8241c" data-fit="158">${t}</text></svg>`,
  moon: (t) => `<svg viewBox="0 0 220 40" aria-hidden="true"><rect x="2" y="2" width="216" height="36" rx="6" fill="#0c1424" stroke="#3a5a8a" stroke-width="2.5"/>
    <text x="110" y="27" font-family="Fredoka, sans-serif" font-weight="700" font-size="17" text-anchor="middle" fill="#7cf6ff" letter-spacing="1.5" data-fit="196">${t}</text></svg>`,
};
/* The hoop in the gym, the moon's Earth, the barn's string of lights: drawn by CSS. */

/* ---------------- photos ---------------- */

const PHOTOS = { toby: 'props/toby.webp', herring: 'props/herring.png', trophy: 'props/trophy.png' };
const BACKDROPS = ['brick', 'curtain', 'earth', 'wood', 'moon'];
const photoUrl = (name) => new URL(`./${PHOTOS[name]}`, import.meta.url).href;
let preloaded = false;
function preload() {
  if (preloaded) return;
  preloaded = true;
  Object.keys(PHOTOS).forEach((n) => { const i = new Image(); i.src = photoUrl(n); });
  BACKDROPS.forEach((n) => { const i = new Image(); i.src = new URL(`./bg/${n}.jpg`, import.meta.url).href; });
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
  root.querySelectorAll('.googly i').forEach((p) => {
    p.style.setProperty('--px', `${Math.round(Math.random() * 90 - 45)}%`);
    p.style.setProperty('--py', `${Math.round(Math.random() * 90 - 45)}%`);
  });
}

/* Which bar of the xylophone a note is: by its name, or by its height among do re mi. */
function barOf(tone, up) {
  if (tone && TONES[tone] != null) {
    const k = XTONES.findIndex((t) => TONES[t] >= TONES[tone]);
    return k < 0 ? 7 : k;
  }
  return Math.max(0, Math.min(7, Math.round((up ?? 0.5) * 2)));
}
/* The arm and its angle that bring a mallet down on bar k (rig.js arms: 54 long, from the
   shoulders at 77 and 123; the mallet's head is 17 past the paw). */
function malletFor(k) {
  const x = barX(k);
  const left = k <= 3;
  const a = (Math.asin(Math.max(-1, Math.min(1, ((left ? 77 : 123) - x) / 71))) * 180) / Math.PI;
  return { left, a };
}
/* The act for a turn: the mic for Speak It and Sing It, the xylophone for do re mi, the drum. */
export const actFor = ({ kind = null, task = null } = {}) => (task === 'say' || task === 'sing' ? 'mic' : kind === 'tonal' || task === 'tune' ? 'xylo' : 'drum');
const ACTS = { drum: DRUM, xylo: XYLO, mic: MIC };
const REST = { drum: { l: 20, r: -20 }, xylo: { l: 30, r: -30 }, mic: { l: 34, r: -12 } };

export const talentShow = {
  id: 'talent-show',
  name: 'Talent Show',
  tap: 'snare',
  pickClass: 'opt-stage',
  slotIcon: (c) => (c === 'ee' ? '💡💡' : '💡'),
  bossName: 'The Heckler',
  gags: GAGS,
  make(stage, { boss = false, kind = null, task = null } = {}) {
    stage.className = `stage scene-ts${boss ? ' boss' : ''}`;
    const theme = nextTheme();
    stage.dataset.theme = theme.id;
    stage.dataset.tier = '0';
    preload();

    const cam = h('div', 'ts-cam');
    /* The back of the stage: the place's own wall, and its sign. */
    const back = h('div', 'ts-back');
    back.append(h('i', 'ts-backpic'), h('i', 'ts-deco d1'), h('i', 'ts-deco d2'), h('i', 'ts-deco d3'));
    if (theme.sign && SIGNS[theme.id]) {
      const sign = h('div', 'ts-sign');
      sign.innerHTML = SIGNS[theme.id](theme.sign); // fixed markup
      back.append(sign);
    }
    const floor = h('div', 'ts-floor');
    const apron = h('div', 'ts-apron');
    const foot = h('div', 'ts-foot');
    for (let k = 0; k < 9; k++) foot.append(h('i'));
    apron.append(foot);
    const trap = h('div', 'ts-trap');
    const pool = h('div', 'ts-pool');
    const spot = h('div', 'ts-spot');
    /* The curtains: a valance along the top, the legs either side, and the one that drops. */
    const curtL = h('div', 'ts-curtain l');
    const curtR = h('div', 'ts-curtain r');
    const valance = h('div', 'ts-valance');
    const drop = h('div', 'ts-drop');
    /* The light board: a frame of chasing bulbs round a board of four counts. */
    const board = h('div', 'ts-board');
    const bHead = h('div', 'tb-head');
    bHead.append(h('b', '', boss ? 'THE HECKLER' : 'TALENT SHOW'));
    const frame = h('div', 'tb-frame');
    const FB = [];
    const ring = (n, side) => {
      for (let k = 0; k < n; k++) {
        const b = h('i', 'fb');
        const f = (k + 0.5) / n;
        if (side === 't') { b.style.left = `${f * 100}%`; b.style.top = '0'; }
        if (side === 'r') { b.style.left = '100%'; b.style.top = `${f * 100}%`; }
        if (side === 'b') { b.style.left = `${(1 - f) * 100}%`; b.style.top = '100%'; }
        if (side === 'l') { b.style.left = '0'; b.style.top = `${(1 - f) * 100}%`; }
        frame.append(b);
        FB.push(b);
      }
    };
    ring(14, 't'); ring(3, 'r'); ring(14, 'b'); ring(3, 'l');
    const notesEl = h('div', 'tb-notes');
    for (let k = 0; k < 3; k++) {
      const line = h('i', 'tb-line');
      line.style.setProperty('--up', String(k / 2));
      notesEl.append(line);
    }
    for (let k = 0; k < 4; k++) {
      const n = h('b', 'tb-count', String(k + 1));
      n.style.left = `${((k + 0.25) / 4) * 100}%`;
      notesEl.append(n);
    }
    board.append(frame, bHead, notesEl);

    /* Mr. Toby: the jug, his hat a layer of its own over a bald dome, googly eyes, a mouth
       that opens, on his pedestal with a little mic. */
    const toby = h('div', 'ts-toby');
    const ped = h('div', 'tt-ped');
    ped.innerHTML = PEDESTAL; // fixed markup
    const tIn = h('div', 'tt-in');
    const dome = h('i', 'tt-dome');
    dome.innerHTML = DOME; // fixed markup
    const tMouth = h('i', 'tt-mouth');
    const tHat = photo('toby', 'tt-hat');
    tIn.append(dome, photo('toby', 'tt-body'), tMouth, googly(31.5, 19.3, 12.5), googly(52.5, 19.1, 12.5), tHat);
    const tMic = h('i', 'tt-mic');
    tMic.innerHTML = TOBY_MIC; // fixed markup
    const lever = h('i', 'tt-lever');
    toby.append(lever, ped, tIn, tMic);

    /* Mookie and his act. */
    const cat = rigMookie();
    cat.el.classList.add('ts-mookie');
    const root = cat.svg.querySelector('.r-root');
    const armL = cat.svg.querySelector('.r-arm-l');
    const headG = cat.svg.querySelector('.r-head');
    const paws = [...cat.svg.querySelectorAll('.r-paw')];
    paws[0].prepend(svgEl(STICK(-1)), svgEl(MALLET));
    paws[1].prepend(svgEl(STICK(1)), svgEl(MALLET));
    const kit = h('div', 'ts-kitbox'); // where the act stands when he's away from it
    let act = null;
    let actG = null;
    let detached = false;

    /* The boss: Rusty in a theatre box, a bib on, his crate of tomatoes beside him. */
    let rusty = null;
    let bx = null;
    let crate = null;
    if (boss) {
      bx = h('div', 'ts-box');
      const bxBack = h('div', 'bx-back');
      bxBack.append(h('i', 'bx-drape l'), h('i', 'bx-drape r'));
      rusty = rigCat('rusty');
      rusty.el.classList.add('ts-rusty');
      rusty.set('bib');
      crate = h('div', 'bx-crate');
      crate.innerHTML = CRATE; // fixed markup
      fitSigns(crate);
      const rail = h('div', 'bx-rail');
      rail.innerHTML = BOX_RAIL; // fixed markup
      const pile = h('div', 'bx-pile');
      pile.innerHTML = HEAP; // fixed markup
      bx.append(bxBack, rusty.el, pile, crate, rail);
    }

    /* The crowd: two rows, from behind. */
    const crowd = h('div', 'ts-crowd');
    const fans = [];
    const rows = [{ n: 9, y: 9.5, s: 0.82, cls: 'far' }, { n: 7, y: 0, s: 1.1, cls: 'near' }];
    let fk = Math.floor(Math.random() * theme.fans.length);
    for (const row of rows) {
      for (let k = 0; k < row.n; k++) {
        const kind0 = theme.fans[fk++ % theme.fans.length];
        const f = h('div', `ts-fan ${row.cls} k-${kind0}`);
        f.innerHTML = fanSvg(kind0); // fixed markup
        const x = ((k + 0.5) / row.n) * 100 + rnd(-2, 2);
        f.style.left = `${x.toFixed(1)}%`;
        f.style.bottom = `calc(${row.y} * var(--u) - 2 * var(--u))`;
        f.style.setProperty('--s', (row.s * rnd(0.9, 1.08)).toFixed(2));
        f.style.setProperty('--d', `${rnd(0, 0.12).toFixed(2)}s`);
        f.style.setProperty('--h', String(Math.round(rnd(0, 360))));
        f.append(h('i', 'held'));
        if (Math.random() < 0.5) f.classList.add('flip');
        crowd.append(f);
        fans.push(f);
      }
    }
    // A superfan's sign in the front row, up when the band is in.
    const fanSign = h('div', 'ts-fansign');
    fanSign.append(h('b', '', 'MOOKIE'), h('i', '', '♥'));
    crowd.append(fanSign);

    const lights = h('div', 'ms-lights ts-lights');
    lights.append(h('i', 'l'), h('i', 'r'));
    const pyro = h('div', 'ts-pyro');
    pyro.append(h('i', 'l'), h('i', 'r'));
    const dark = h('div', 'ts-dark');
    const fx = h('div', 'ms-fx ts-fx');
    const glass = h('div', 'ts-glass'); // the screen: a tomato can hit it
    const speed = h('div', 'ms-speed');
    cam.append(back, floor, trap, spot, pool, board, curtL, curtR, valance, toby, cat.el, kit, apron);
    if (bx) cam.append(bx);
    cam.append(pyro, drop, lights, crowd, dark);
    stage.append(cam, speed, fx, glass);

    let busy = false;
    let spb = 60 / 108;
    let beatN = 0;
    let downs = 0;
    let tier = 0;
    let callT0 = null;
    let tapT0 = null;
    let taps = [];
    let bulbs = [];
    let noteK = 0;
    let tonal = kind === 'tonal';
    let hand = 1; // which stick comes down next (-1 left, 1 right)
    let restT = 0;
    let warm = 0; // the boss: how far Mookie has won him over (0 to 3)
    let party = false;

    const beatMs = () => Math.min(0.68, Math.max(0.42, spb)) * 1000;
    const at = (beats, fn) => later(beats * beatMs(), fn);
    const box = () => stage.getBoundingClientRect();
    const centre = (el, fx0 = 0.5, fy = 0.5) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width * fx0, y: r.top + r.height * fy };
    };
    const local = (p) => {
      const b = box();
      return { x: p.x - b.left, y: p.y - b.top };
    };
    /* A point in a rigged cat's own drawing (200 x 222), on the page. */
    const rigPt = (c, x, y) => {
      const svg = c.el.querySelector('svg');
      const m = svg.getScreenCTM();
      if (!m) return centre(c.el);
      const p = new DOMPoint(x, y).matrixTransform(m);
      return { x: p.x, y: p.y };
    };
    const clampX = (x, pad = 0.14) => {
      const w = box().width;
      return Math.max(w * pad, Math.min(w * (1 - pad), x));
    };
    const U = () => Math.min(box().height / 100, box().width * 0.009) || 4;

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
    function bubble(text, at0, ms = 700) {
      const p = local(at0);
      const b = h('div', 'ms-bubble', text);
      b.style.left = `${clampX(p.x)}px`;
      b.style.top = `${Math.max(34, p.y)}px`;
      if (ms !== 700) b.style.animationDuration = `${ms}ms`;
      fx.append(b);
      later(ms, () => b.remove());
      return b;
    }
    function punch(at0, scale = 1.12, ms = 520) {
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
        const s = h('i', `ts-spark ${cls}`);
        const a = (i / n) * Math.PI * 2 + Math.random();
        const d = rnd(20, 56);
        s.style.left = `${p.x}px`;
        s.style.top = `${p.y}px`;
        s.style.setProperty('--dx', `${(Math.cos(a) * d).toFixed(0)}px`);
        s.style.setProperty('--dy', `${(Math.sin(a) * d).toFixed(0)}px`);
        s.style.setProperty('--s', rnd(0.6, 1.3).toFixed(2));
        fx.append(s);
        later(650, () => s.remove());
      }
    }
    function confetti(n = 30) {
      const w = box().width;
      for (let i = 0; i < n; i++) {
        const c = h('i', 'ts-confetti');
        c.style.left = `${(Math.random() * w).toFixed(0)}px`;
        c.style.setProperty('--h', String(Math.round(rnd(0, 360))));
        c.style.setProperty('--dx', `${rnd(-60, 60).toFixed(0)}px`);
        c.style.setProperty('--r', `${rnd(-720, 720).toFixed(0)}deg`);
        c.style.setProperty('--t', `${rnd(1.1, 1.9).toFixed(2)}s`);
        c.style.animationDelay = `${rnd(0, 0.35).toFixed(2)}s`;
        fx.append(c);
        later(2400, () => c.remove());
      }
    }
    /* Throw something along an arc (stage px), shrinking as it goes into the scene. */
    function lob(el, from, to, { ms = 520, lift = 90, spin = 540, s0 = 1.2, s1 = 0.62, then } = {}) {
      fx.append(el);
      const w = el.offsetWidth || 20;
      const ht = el.offsetHeight || 20;
      el.style.left = `${to.x - w / 2}px`;
      el.style.top = `${to.y - ht / 2}px`;
      const dx = from.x - to.x;
      const dy = from.y - to.y;
      el.animate([
        { transform: `translate(${dx}px, ${dy}px) rotate(0deg) scale(${s0})` },
        { transform: `translate(${dx * 0.42}px, ${dy * 0.42 - lift}px) rotate(${spin * 0.5}deg) scale(${(s0 + s1) / 2})`, offset: 0.5 },
        { transform: `translate(0, 0) rotate(${spin}deg) scale(${s1})` },
      ], { duration: ms, easing: 'cubic-bezier(.35,.5,.6,1)', fill: 'forwards' });
      later(ms, () => then?.());
      return el;
    }
    /* Where in the crowd a throw comes from: a head, picked at random (the near row by default). */
    function fromCrowd(near = true) {
      const list = fans.filter((f) => f.classList.contains(near ? 'near' : 'far'));
      const f = pick(list.length ? list : fans);
      bump(f, 'throw');
      return local(centre(f, 0.5, 0.25));
    }
    /* A splat on the stage (stage px), that stays. */
    function splatAt(p, size = 1, cls = '') {
      const s = h('i', `ts-splat ${cls}`);
      s.innerHTML = SPLAT; // fixed markup
      s.style.left = `${p.x}px`;
      s.style.top = `${p.y}px`;
      s.style.setProperty('--sz', size.toFixed(2));
      s.style.setProperty('--r', `${rnd(-40, 40).toFixed(0)}deg`);
      fx.append(s);
      return s;
    }
    /* Tomato on Mookie, in his own drawing, so it stays on him. */
    function goo(x, y, s = 1) {
      const g = svgEl(GOO(x, y, s, rnd(-60, 60)));
      if (y < 116) headG.append(g);
      else root.insertBefore(g, armL);
      bump(g, 'on');
      return g;
    }
    /* A tomato from the crowd at Mookie: a point in his drawing (face or tummy). */
    function tomatoAt(x, y, { from = null, ms = 520, s = 1, sound = true } = {}) {
      const t = h('i', 'ts-tomato');
      t.innerHTML = TOMATO; // fixed markup
      const to = local(rigPt(cat, x, y));
      toon('swish', undefined, { vol: 0.35, rate: 1.3 });
      lob(t, from || fromCrowd(), to, {
        ms,
        lift: box().height * 0.22,
        then: () => {
          t.remove();
          if (sound) toon('splat', undefined, { vol: 0.8 });
          goo(x, y, s);
          splatAt(to, 0.5 * s, 'fly');
          bump(cat.el, 'splatted');
        },
      });
    }
    function cheer(big = true) {
      crowd.classList.remove('boo');
      bump(crowd, 'cheer');
      clearTimeout(cheer.t);
      cheer.t = at(3, () => crowd.classList.remove('cheer'));
      toon('cheer', undefined, { vol: big ? 0.9 : 0.6 });
      toon('applause', undefined, { vol: big ? 1 : 0.7 });
    }
    function boo(n = 3) {
      crowd.classList.remove('cheer');
      bump(crowd, 'boo');
      clearTimeout(boo.t);
      boo.t = at(3, () => crowd.classList.remove('boo'));
      toon('boo', undefined, { vol: 0.9 });
      const b = box();
      const s0 = Math.floor(Math.random() * n); // one boo per slice of the stage, so they don't pile up
      for (let k = 0; k < n; k++) {
        later(k * 160, () => {
          const w = h('b', 'ts-boo', pick(['BOO!', 'BOOO', 'boo', 'BOOOO!']));
          w.style.left = `${((0.12 + (0.76 * (((s0 + k) % n) + rnd(0.2, 0.8))) / n) * b.width).toFixed(0)}px`;
          w.style.top = `${(b.height * rnd(0.72, 0.86)).toFixed(0)}px`;
          w.style.setProperty('--rot', `${rnd(-14, 14).toFixed(0)}deg`);
          fx.append(w);
          later(1300, () => w.remove());
        });
      }
    }

    /* ---- the act: the drum, the xylophone or the mic ---- */

    function rest() {
      const r = REST[act] || REST.drum;
      cat.pose({ l: r.l, r: r.r });
    }
    function setAct(name, animate = false) {
      if (name === act && actG) return;
      const old = actG;
      act = name;
      cat.svg.classList.remove('act-drum', 'act-xylo', 'act-mic');
      cat.svg.classList.add(`act-${name}`);
      stage.dataset.act = name;
      actG = svgEl(ACTS[name]);
      if (detached) kit.querySelector('svg').append(actG);
      else root.insertBefore(actG, name === 'mic' ? headG : armL);
      if (old && animate) {
        // Stagehands: the old act slides off, the new one slides on.
        old.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(260px)' }], { duration: 300, easing: 'ease-in', fill: 'forwards' });
        later(300, () => old.remove());
        actG.animate([{ transform: 'translateX(-260px)' }, { transform: 'translateX(0)' }], { duration: 360, delay: 120, easing: 'cubic-bezier(.2,.9,.3,1.2)', fill: 'backwards' });
        toon('swish', undefined, { vol: 0.5 });
      } else old?.remove();
      rest();
    }
    /* The act stays where it is and Mookie can go: it moves out of his drawing into one of its
       own, over him. */
    function detach() {
      if (detached || !actG) return;
      detached = true;
      const s = document.createElementNS(NS, 'svg');
      s.setAttribute('viewBox', '0 0 200 222');
      s.setAttribute('aria-hidden', 'true');
      s.append(actG);
      kit.append(s);
    }
    function moodTo(name) {
      cat.mood(name);
      if (!busy) rest();
    }
    // Back to the resting pose a moment after the last note.
    function settle() {
      clearTimeout(restT);
      restT = later(beatMs() * 0.9, () => { if (!busy) rest(); });
    }

    /* A note of the learner's: the act plays it. up and tone: a do re mi note's. */
    function play(cls, up = null, tone = null) {
      if (act === 'xylo') return mallet(cls, up, tone);
      if (act === 'mic') return voice(cls, up, tone);
      return drum(cls);
    }
    function drum(cls) {
      hand = -hand;
      const left = hand < 0;
      // The stick that comes down, and the other one up, ready for the next.
      cat.pose(left ? { l: 6, r: -52 } : { l: 52, r: -6 });
      later(110, () => { if (!busy) cat.pose(left ? { l: 24 } : { r: -24 }); });
      const head = actG?.querySelector('.dr-top');
      bump(head, 'hit');
      const p = rigPt(cat, left ? 82 : 118, 185);
      boom(p, cls);
      if (cls === 'off') flipStick(left);
      settle();
    }
    function mallet(cls, up, tone) {
      const k = barOf(tone, up);
      const { left, a } = malletFor(k);
      cat.pose(left ? { l: a, r: -30 } : { r: a, l: 30 });
      later(120, () => { if (!busy) cat.pose(left ? { l: a + 9 } : { r: a - 9 }); });
      const bar = actG?.querySelector(`.xb[data-k="${k}"]`);
      bump(bar, 'hit');
      const p = rigPt(cat, barX(k), 196);
      boom(p, cls, toneColor(XTONES[k]));
      floatNote(p, XTONES[k], cls);
      settle();
    }
    function voice(cls, up, tone) {
      const was = cat.svg.dataset.mouth;
      cat.svg.dataset.mouth = 'open';
      cat.look(0, -0.5);
      // A showman's arm: up for a good one.
      cat.pose({ l: cls === 'on' ? 128 : cls === 'off' ? 10 : 80 });
      clearTimeout(voice.t);
      voice.t = later(170, () => { cat.svg.dataset.mouth = was === 'open' ? 'w' : was; cat.look(0, 0); });
      bump(actG?.querySelector('.mc-head'), 'hit');
      const p = rigPt(cat, 100, 125);
      const k = barOf(tone, up);
      if (tonal || tone) floatNote(p, XTONES[k], cls, up);
      else waves(p, cls);
      if (cls === 'off') { toon('squeak', undefined, { vol: 0.25, rate: 2.2 }); bump(actG, 'wobble'); }
      settle();
    }
    /* Where a note lands: a burst, gold on time, silver close, red off. */
    function boom(p, cls, color = null) {
      const lp = local(p);
      const r = h('i', `ts-ring ${cls || 'tap'}`);
      r.style.left = `${lp.x}px`;
      r.style.top = `${lp.y}px`;
      if (color) r.style.setProperty('--c', color);
      fx.append(r);
      later(500, () => r.remove());
      if (cls === 'on') sparkle(p, 6, 'gold');
      else if (cls === 'close') sparkle(p, 3, '');
      pool.className = `ts-pool ${cls || 'tap'}`;
      bump(pool, 'hit');
    }
    /* A note in its colour, floating up out of the bar or the mic. */
    function floatNote(p, t, cls, up = null) {
      const lp = local(p);
      const n = h('b', `ts-note ${cls || ''}`, pick(['♪', '♫', '♩']));
      n.style.left = `${lp.x}px`;
      n.style.top = `${lp.y}px`;
      n.style.setProperty('--c', toneColor(t));
      n.style.setProperty('--rise', `${(-40 - (up ?? XTONES.indexOf(t) / 2) * 50).toFixed(0)}px`);
      n.style.setProperty('--dx', `${rnd(-24, 24).toFixed(0)}px`);
      fx.append(n);
      later(900, () => n.remove());
    }
    /* Sound waves out of the mic, for a spoken note. */
    function waves(p, cls) {
      const lp = local(p);
      for (const side of [-1, 1]) {
        const w = h('i', `ts-wave ${cls || ''}`);
        w.style.left = `${lp.x}px`;
        w.style.top = `${lp.y}px`;
        w.style.setProperty('--side', String(side));
        fx.append(w);
        later(550, () => w.remove());
      }
    }
    /* A wrong hit: the stick flies out of his paw, spins, and he catches it. */
    function flipStick(left) {
      const st = cat.svg.querySelectorAll('.ts-stick')[left ? 0 : 1];
      if (!st || st.classList.contains('gone')) return;
      st.classList.add('gone');
      const s = h('i', 'ts-flystick');
      const from = local(rigPt(cat, left ? 70 : 130, 182));
      s.style.left = `${from.x}px`;
      s.style.top = `${from.y}px`;
      fx.append(s);
      s.animate([{ transform: 'translate(-50%, -50%) rotate(0deg)' }, { transform: `translate(-50%, ${-box().height * 0.28}px) rotate(${left ? -720 : 720}deg)`, offset: 0.5 },
        { transform: 'translate(-50%, -50%) rotate(1440deg)' }], { duration: 700, easing: 'ease-in-out' });
      toon('whistle-up', undefined, { vol: 0.25 });
      later(700, () => { s.remove(); st.classList.remove('gone'); toon('clink', undefined, { vol: 0.4 }); });
    }

    /* ---- the light board ---- */

    const spbMs = () => spb * 1000;
    const xOf = (b) => ((Math.max(-0.2, Math.min(3.95, b)) + 0.25) / 4) * 100;
    function addBulb(b, cls, up = null, tone = null) {
      const el = h('i', `tb-bulb ${cls}`);
      el.style.left = `${xOf(b).toFixed(2)}%`;
      if (up != null) el.style.setProperty('--up', up.toFixed(3));
      if (tone && cls === 'call') el.style.setProperty('--c', toneColor(tone));
      notesEl.append(el);
      const p = { el, b, call: cls === 'call', done: false, up, tone };
      bulbs.push(p);
      return p;
    }
    function clearBulbs() {
      bulbs.splice(0).forEach((p) => {
        p.el.classList.add('gone');
        later(400, () => p.el.remove());
      });
    }
    /* Where a note lands on the board (in beats of the turn), or null outside it. */
    function noteBeat(cls) {
      const now = performance.now();
      if (!cls) return noteK++ % 4; // Note It: one per note picked, in order
      if (callT0 != null && now - callT0 < 10 * spbMs()) return (now - callT0) / spbMs() - 4;
      if (cls === 'idle') return null;
      if (tapT0 == null || now - tapT0 > 5 * spbMs()) {
        tapT0 = now;
        clearBulbs();
      }
      return (now - tapT0) / spbMs();
    }
    /* Light the call's bulb this note answers (or put up a new one where it fell). */
    function light(cls, up = null, tone = null) {
      const b = noteBeat(cls);
      if (b == null || b < -0.6 || b > 4.4) return null;
      let kind0 = cls || 'tap';
      taps.push({ b, cls: kind0 });
      let near = null;
      bulbs.forEach((p) => {
        if (p.call && !p.done && Math.abs(p.b - b) < 0.3 && (!near || Math.abs(p.b - b) < Math.abs(near.b - b))) near = p;
      });
      // Do re mi: a note played on another bar is in the wrong place.
      if (near && up != null && near.up != null && Math.abs(near.up - up) > 0.01) {
        kind0 = 'off';
        near = null;
      }
      if (!near && up == null && tonal) {
        const ref = bulbs.filter((p) => p.call)[taps.length - 1];
        up = ref?.up ?? 0.5;
        tone = ref?.tone ?? null;
      }
      if (near && kind0 !== 'off') {
        near.done = true;
        near.el.classList.remove('call');
        near.el.classList.add(kind0);
        bump(near.el, 'pop');
        return near;
      }
      const p = addBulb(b, kind0, up, tone);
      bump(p.el, 'pop');
      return p;
    }

    /* ---- Mr. Toby ---- */

    function tobySing(i, syl) {
      bump(tHat, 'tip');
      bump(dome, 'boing');
      toby.classList.add('talk');
      later(150, () => toby.classList.remove('talk'));
      bump(tIn, 'sing');
      jiggle(toby);
      const p = local(centre(tIn, 0.45, 0));
      if (syl) callBubble(fx, i, syl, p.x, Math.max(34, p.y));
      const n = h('b', 'ts-note', i % 3 === 2 ? '♫' : '♪');
      const m = local(centre(tMic, 0.3, 0.2));
      n.style.left = `${m.x}px`;
      n.style.top = `${m.y}px`;
      n.style.setProperty('--c', '#fff6c4');
      n.style.setProperty('--rise', '-50px');
      n.style.setProperty('--dx', '30px');
      fx.append(n);
      later(900, () => n.remove());
    }
    function tobySay(text, ms = 1000) {
      toby.classList.add('talk');
      later(200, () => toby.classList.remove('talk'));
      jiggle(toby);
      return bubble(text, centre(tIn, 0.45, 0.02), ms);
    }

    // Starting poses.
    setAct(actFor({ kind, task }));
    cat.mood('idle');
    rest();
    cat.look(-0.4, 0);
    if (boss) {
      rusty.mood('smug');
      rusty.look(-0.8, 0.2);
    }

    return {
      /* The boss's rounds can each be a different task: the act changes between them. */
      act(next = {}) {
        if (busy) return;
        if (next.kind) tonal = next.kind === 'tonal';
        setAct(actFor(next), true);
      },
      onCall(i, syl, tone) {
        if (busy) return;
        const now = performance.now();
        if (tone && !tonal) tonal = true;
        else if (!tone && tonal && i === 0) tonal = false;
        board.classList.toggle('tonal', tonal);
        // A call of the other kind: the xylophone for a tune, the drum for a rhythm (the mic stays).
        if (i === 0 && act !== 'mic' && (act === 'xylo') !== tonal) setAct(tonal ? 'xylo' : 'drum', true);
        if (i === 0 || callT0 == null) {
          callT0 = now;
          tapT0 = null;
          taps = [];
          noteK = 0;
          clearBulbs();
        }
        const b = Math.round(((now - callT0) / spbMs()) * 2) / 2;
        const p = addBulb(b, 'call', tone ? tone.up : null, tone?.tone);
        bump(p.el, 'pop');
        if (boss) {
          // The Heckler heckles it, and points.
          rusty.say(180, 'yowl');
          rusty.hop(0.3);
          const at0 = rigPt(rusty, 100, 22);
          if (syl) { const q = local(at0); callBubble(fx, i, syl, q.x, Math.max(34, q.y)); } else bubble(pick(['nyah', 'ha!', 'nyeh']), at0);
          cat.look(0.7, -0.6);
          return;
        }
        tobySing(i, syl);
        cat.look(-0.85, -0.25);
      },
      onTap(fb) {
        if (busy) return;
        const cls = fb?.cls;
        if (cls === 'idle') {
          // Outside the turn: he noodles, quietly.
          if (act === 'drum') { cat.pose(hand > 0 ? { l: 14 } : { r: -14 }); hand = -hand; settle(); }
          return;
        }
        const p = light(cls, fb?.up ?? null, fb?.tone || null);
        play(cls || 'tap', fb?.up ?? p?.up ?? null, fb?.tone || p?.tone || null);
        cat.look(0, 0.35);
        if (cls === 'on' && Math.random() < 0.35) bump(pick(fans), 'pop');
        if (cls === 'off') bump(toby, 'wince');
      },
      onBeat(down, spb0, t = 0) {
        if (spb0) spb = spb0;
        beatN++;
        if (down) downs++;
        tier = Math.max(0, Math.min(4, t));
        const show = party ? 4 : tier;
        stage.dataset.tier = show;
        stage.dataset.beat = down ? 'a' : 'b';
        if (!busy) {
          cat.beat(down, spb, tier);
          rusty?.beat(down, spb, tier);
          if (boss && warm >= 1 && warm < 3) rusty.step(0.4);
        }
        // The light board's frame chases round; faster, and in colours, with the band in.
        const step = show >= 3 ? 2 : 3;
        FB.forEach((b, k) => b.classList.toggle('on', (k + beatN) % step === 0));
        if (down) bump(board, 'thump');
        if (down) bump(apron, 'lit');
        lights.className = show >= 3 ? `ms-lights ts-lights on ${down ? 'a' : 'b'}` : 'ms-lights ts-lights';
        if (show >= 4 && down && !still) {
          confetti(5);
          if (downs % 2) bump(pyro, 'go');
        }
        jiggle(toby);
      },
      /* Boss rounds: a hit wins The Heckler over a little; a miss and he throws a tomato. */
      hit() {
        if (!boss) return;
        warm = Math.min(3, warm + 1);
        bx.dataset.warm = warm;
        cat.mood('star');
        rest();
        at(0.15, () => {
          // He puts a tomato back in the crate.
          const t = h('i', 'ts-tomato small');
          t.innerHTML = TOMATO; // fixed markup
          lob(t, local(rigPt(rusty, 150, 130)), local(centre(crate, 0.5, 0.2)), { ms: 380, lift: 40, spin: 200, s0: 0.8, s1: 0.6, then: () => { t.remove(); toon('pop', undefined, { vol: 0.5 }); bump(crate, 'plop'); } });
          rusty.mood(warm >= 3 ? 'happy' : warm === 2 ? 'idle' : 'sad');
          rusty.look(-0.6, 0.3);
          bubble(['Hmph.', '…not bad.', 'OK, OK!'][warm - 1], rigPt(rusty, 100, 20), 1100);
          comic(['NICE!', 'YES!', 'WOW!'][warm - 1], rigPt(cat, 100, 30), 'hit');
          cheer(false);
          sparkle(rigPt(cat, 100, 120), 8, 'gold');
        });
        at(2, () => { if (!busy) { cat.mood('idle'); rest(); } });
      },
      miss() {
        if (!boss) return;
        rusty.mood('smug');
        rusty.say(300, 'open');
        const hand0 = rigPt(rusty, 150, 118);
        rusty.reach(hand0.x - box().width * 0.08, hand0.y - box().height * 0.1, 0.3);
        at(0.25, () => {
          tomatoAt(100 + rnd(-14, 14), 80 + rnd(-10, 10), { from: local(rigPt(rusty, 130, 110)), ms: 420, s: 1.1 });
          bubble('HAW HAW!', rigPt(rusty, 100, 10), 1000);
        });
        at(0.95, () => {
          cat.mood('sad');
          rest();
          toon('boo', undefined, { vol: 0.35 });
        });
        at(2, () => { if (!busy) { cat.mood('idle'); rest(); } });
      },
      win(force) {
        busy = true;
        party = true;
        clearTimeout(restT);
        if (boss) return bossWin();
        const gag = winGag(force);
        if (gag === 'encore') return winEncore();
        if (gag === 'trophy') return winTrophy();
        if (gag === 'fans') return winFans();
        if (gag === 'fireworks') return winFireworks();
        if (gag === 'cape') return winCape();
        return winOvation();
      },
      fail(force) {
        busy = true;
        clearTimeout(restT);
        if (boss) return bossLose();
        const gag = failGag(force);
        if (gag === 'hook') return failHook();
        if (gag === 'splat') return failSplat();
        if (gag === 'fish') return failFish();
        if (gag === 'trapdoor') return failTrapdoor();
        if (gag === 'crickets') return failCrickets();
        return failTomatoes();
      },
    };

    /* ---------------- wins ---------------- */

    /* A bow: down, and up again. */
    function bow(beats = 0.8) {
      cat.mood('happy');
      cat.pose({ l: 40, r: -40 });
      cat.el.animate([{ transform: 'none' }, { transform: 'translateY(4%) scale(1.04, .8)', offset: 0.4 }, { transform: 'translateY(4%) scale(1.04, .8)', offset: 0.6 }, { transform: 'none' }],
        { duration: beats * beatMs(), easing: 'ease-in-out' });
    }
    /* Roses from the crowd, onto the stage round his feet. */
    function roses(n = 6) {
      const b = box();
      for (let k = 0; k < n; k++) {
        later(k * 120, () => {
          const r = h('i', 'ts-rose');
          r.innerHTML = ROSE; // fixed markup
          const to = local(rigPt(cat, 100 + rnd(-110, 110), 222 + rnd(-4, 10)));
          lob(r, fromCrowd(k % 2 === 0), { x: Math.max(20, Math.min(b.width - 20, to.x)), y: to.y }, {
            ms: 560, lift: b.height * 0.25, spin: rnd(-300, 300), s0: 1.1, s1: 0.75,
            then: () => { r.classList.add('landed'); toon('pat', undefined, { vol: 0.3, rate: 1.5 }); },
          });
        });
      }
    }
    function winOvation() {
      crowd.classList.add('stand');
      cheer();
      toon('fanfare', undefined, { vol: 0.6 });
      comic('BRAVO!', centre(tIn, 0.5, 0), 'big');
      bump(tHat, 'tip');
      roses(7);
      at(0.6, () => bow(1));
      at(1.8, () => {
        cat.mood('star');
        cat.pose({ l: 150, r: -150 });
        cat.hop(0.6);
        comic('THANK YOU!', rigPt(cat, 100, 10), 'big');
        confetti(30);
        toon('cheer', undefined, { vol: 0.7, rate: 1.1 });
      });
      at(2.8, () => bow(0.9));
    }
    /* "ENCORE!", and a solo: a drum roll and a cymbal crash, a glissando both ways, or a note
       so high the board's bulbs pop; then pyro. */
    function winEncore() {
      cheer();
      for (let k = 0; k < 3; k++) at(k * 0.35, () => comic('ENCORE!', local2page(fromCrowd(k !== 1)), 'hit'));
      flashSpeed('gold');
      if (act === 'xylo') {
        // Up the bars and down again, every one lighting.
        for (let k = 0; k < 16; k++) {
          const bar = k < 8 ? k : 15 - k;
          at(0.9 + k * 0.12, () => {
            mallet('on', null, XTONES[bar]);
            noteSound('xylophone', 72 + [0, 2, 4, 5, 7, 9, 11, 12][bar], 0, 0.3, 0.3);
          });
        }
      } else if (act === 'mic') {
        // The high note: it goes on, and on, and the board's bulbs pop one by one.
        cat.mood('star');
        cat.pose({ l: 150, r: 20 });
        at(0.9, () => { cat.svg.dataset.mouth = 'open'; toon('choir', undefined, { vol: 0.8 }); toon('whistle-up', undefined, { vol: 0.4 }); });
        FB.forEach((b, k) => at(1 + k * 0.04, () => { b.classList.add('popped'); if (k % 4 === 0) toon('pop', undefined, { vol: 0.3, rate: 1 + k / 30 }); }));
        at(2.4, () => { comic('♪ AAAAAH ♪', rigPt(cat, 100, 20), 'big'); });
      } else {
        // A drum roll that gets faster, sticks a blur, and the cymbal.
        for (let k = 0; k < 14; k++) at(0.9 + k * 0.09, () => { drum('on'); hitSound('snare', 0, 0.5); });
        at(2.25, () => {
          cat.pose({ r: -76 });
          bump(actG?.querySelector('.dr-cymbal'), 'crash');
          toon('crash', undefined, { vol: 0.9 });
        });
      }
      at(2.4, () => {
        busy = true;
        bump(pyro, 'go');
        toon('firework', undefined, { vol: 0.6 });
        cat.mood('star');
        cat.pose({ l: 150, r: -150 });
        cat.hop(0.7);
        comic('ROCK ON!', rigPt(cat, 100, 0), 'big');
        confetti(36);
        cheer();
      });
    }
    // fromCrowd gives stage px; comic wants page px.
    function local2page(p) {
      const b = box();
      return { x: p.x + b.left, y: p.y + b.top };
    }
    /* The trophy comes down on a rope: he takes it, lifts it, and it's far too heavy. */
    function winTrophy() {
      detach();
      toon('drumroll', undefined, { vol: 0.7 });
      const tr = h('div', 'ts-trophy');
      tr.append(h('i', 'rope'), photo('trophy', 'tr-pic'));
      cam.insertBefore(tr, crowd);
      const lp = local(rigPt(cat, 100, 204));
      tr.style.left = `${lp.x}px`;
      tr.style.top = `${lp.y}px`;
      comic('AND THE WINNER IS…', centre(board, 0.5, 0.9), 'hit');
      cat.mood('star');
      cat.pose({ l: 150, r: -150 });
      at(1.1, () => {
        tr.classList.add('held');
        cat.pose({ l: -4, r: 4 });
        cat.svg.classList.add('sweat');
        toon('crash', undefined, { vol: 0.8 });
        toon('fanfare', undefined, { vol: 0.7 });
        cheer();
        confetti(20);
      });
      // Too heavy: he wobbles, and goes over backwards behind the drum, feet in the air.
      at(1.7, () => {
        cat.mood('shock');
        cat.svg.classList.add('sweat');
        toon('creak', undefined, { vol: 0.8 });
        cat.el.animate([{ rotate: '0deg' }, { rotate: '-7deg', offset: 0.3 }, { rotate: '7deg', offset: 0.7 }, { rotate: '0deg' }], { duration: beatMs() * 0.9 });
        tr.animate([{ rotate: '0deg' }, { rotate: '-9deg', offset: 0.3 }, { rotate: '9deg', offset: 0.7 }, { rotate: '0deg' }], { duration: beatMs() * 0.9 });
      });
      at(2.6, () => {
        cat.el.classList.add('ts-topple');
        tr.classList.add('topple');
        toon('whistle-down', undefined, { vol: 0.6 });
        later(beatMs() * 0.45, () => {
          toon('thud', undefined, { vol: 0.9 });
          comic('OOF!', centre(kit, 0.5, 0.4), 'big');
          punch(centre(kit, 0.5, 0.6), 1.08, 400);
          cat.mood('dizzy');
        });
      });
      at(3.4, () => { cheer(false); bubble('ha ha ha!', local2page(fromCrowd()), 900); });
    }
    /* Bindi and Rusty in the front row: a sign, screams, hearts, and they faint. */
    function winFans() {
      const two = ['bindi', 'rusty'].map((k, i) => {
        const c = rigCat(k);
        c.el.classList.add('ts-superfan', `f${i}`);
        c.mood('happy');
        c.look(i ? -0.4 : 0.4, -0.6);
        crowd.append(c.el);
        return c;
      });
      const sign = h('div', 'ts-fansign big');
      sign.append(h('b', '', 'MOOKIE'), h('i', '', '♥'));
      crowd.append(sign);
      later(30, () => { two.forEach((c) => c.el.classList.add('up')); sign.classList.add('up'); });
      cheer();
      at(0.4, () => {
        two.forEach((c, i) => { c.mood('yowl'); c.say(500, 'yowl'); later(i * 120, () => toon('yowl', undefined, { vol: 0.5, rate: i ? 0.8 : 1.3 })); });
        comic('EEEEEE!', centre(sign, 0.5, -0.4), 'big');
      });
      at(0.8, () => {
        cat.mood('smug');
        cat.pose({ l: 150 });
        bubble('😉', rigPt(cat, 120, 50), 900);
        toon('ting', undefined, { vol: 0.7 });
      });
      for (let k = 0; k < 5; k++) at(1 + k * 0.25, () => two.forEach((c) => hearts(rigPt(c, 100, 60), 2)));
      at(2.3, () => {
        two.forEach((c, i) => { c.mood('dizzy'); later(i * 160, () => { c.el.classList.add('faint'); toon('thud', undefined, { vol: 0.6 }); }); });
        sign.classList.add('drop');
        comic('*THUD*', centre(sign, 0.5, 0), 'hit');
      });
      at(3, () => { cat.mood('star'); cat.hop(0.5); confetti(18); });
    }
    function hearts(at0, n = 4) {
      const p = local(at0);
      for (let k = 0; k < n; k++) {
        const ht = h('i', 'ts-heart', '♥');
        ht.style.left = `${p.x + rnd(-30, 30)}px`;
        ht.style.top = `${p.y}px`;
        ht.style.animationDelay = `${k * 90}ms`;
        fx.append(ht);
        later(1300 + k * 90, () => ht.remove());
      }
    }
    /* The house lights go down for fireworks over the stage: bursts, then one in his shape (a
       cat's face, ears and all). */
    function winFireworks() {
      cheer();
      dark.classList.add('hole', 'dim');
      const b = box();
      const bursts = [[0.17, 0.24, 50], [0.83, 0.22, 200], [0.27, 0.16, 300], [0.73, 0.3, 120]];
      bursts.forEach(([x, y, hue], k) => at(0.05 + k * 0.25, () => firework({ x: b.width * x, y: b.height * y }, burst(), hue)));
      at(1.2, () => {
        // This one holds its shape a moment before it falls.
        firework({ x: b.width * 0.5, y: b.height * 0.29 }, catFace(), 48, 1.45, true);
        toon('ooh', undefined, { vol: 0.8 });
        cat.mood('star');
        cat.pose({ l: 150, r: -150 });
        cat.hop(0.5);
      });
      at(2.6, () => { comic('MEOW-VELOUS!', rigPt(cat, 100, 250), 'big'); cheer(); });
      at(3.6, () => dark.classList.remove('dim', 'hole'));
    }
    /* A round burst: 28 points on a circle. */
    function burst() {
      return Array.from({ length: 28 }, (_, k) => { const a = (k / 28) * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; });
    }
    /* Points on Mookie's face: a round head, two pointy ears, eyes, a nose and whiskers. */
    function catFace() {
      const pts = [];
      const line = (x0, y0, x1, y1, n) => { for (let k = 0; k <= n; k++) pts.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]); };
      for (let k = 0; k < 30; k++) {
        const a = (k / 30) * Math.PI * 2;
        if (Math.sin(a) < -0.55 && Math.abs(Math.cos(a)) < 0.75 && Math.abs(Math.cos(a)) > 0.3) continue; // where the ears join
        pts.push([Math.cos(a) * 0.9, Math.sin(a) * 0.78 + 0.12]);
      }
      for (const s0 of [-1, 1]) {
        line(s0 * 0.72, -0.4, s0 * 0.78, -1.15, 3);
        line(s0 * 0.78, -1.15, s0 * 0.2, -0.62, 4);
        pts.push([s0 * 0.34, 0.02], [s0 * 0.3, 0.12], [s0 * 0.38, 0.12]);
        line(s0 * 0.3, 0.38, s0 * 1.25, 0.24, 3);
        line(s0 * 0.3, 0.46, s0 * 1.28, 0.5, 3);
      }
      pts.push([0, 0.32], [-0.06, 0.28], [0.06, 0.28]);
      return pts;
    }
    function firework(c, pts, hue = 40, size = 1, shape = false) {
      toon('firework', undefined, { vol: 0.5, rate: rnd(0.85, 1.15) });
      const r = Math.min(box().width, box().height) * 0.16 * size;
      const flash = h('i', 'ts-flash');
      flash.style.left = `${c.x}px`;
      flash.style.top = `${c.y}px`;
      fx.append(flash);
      later(500, () => flash.remove());
      pts.forEach(([x, y], k) => {
        const s = h('i', shape ? 'ts-fw shape' : 'ts-fw');
        s.style.left = `${c.x}px`;
        s.style.top = `${c.y}px`;
        s.style.setProperty('--dx', `${(x * r).toFixed(1)}px`);
        s.style.setProperty('--dy', `${(y * r).toFixed(1)}px`);
        s.style.setProperty('--h', String((hue + (k % 5) * (shape ? 3 : 12)) % 360));
        fx.append(s);
        later(shape ? 2100 : 1500, () => s.remove());
      });
    }
    /* The curtain comes down, and goes up on Mookie in a cape and a crown. */
    function winCape() {
      toon('drumroll', undefined, { vol: 0.6 });
      drop.classList.add('down');
      toon('swish', undefined, { vol: 0.7, rate: 0.7 });
      at(1, () => {
        root.insertBefore(svgEl(CAPE), root.querySelector('.r-fluff'));
        headG.append(svgEl(CROWN));
        cat.mood('smug');
        cat.pose({ l: 150, r: -40 });
        cat.svg.classList.add('shades');
      });
      at(1.5, () => {
        drop.classList.remove('down');
        drop.classList.add('up');
        toon('crash', undefined, { vol: 0.8 });
        toon('fanfare', undefined, { vol: 0.7 });
        flashSpeed('gold');
        stage.classList.add('glam');
        sparkle(rigPt(cat, 100, 30), 10, 'gold');
      });
      at(1.9, () => { comic('ROYALTY!', rigPt(cat, 100, 0), 'big'); cheer(); confetti(30); cat.hop(0.4); });
      at(2.8, () => { cat.pose({ l: 20, r: -150 }); sparkle(rigPt(cat, 100, 30), 8, 'gold'); });
    }

    /* ---------------- misses: boos and tomatoes ---------------- */

    function failTomatoes() {
      boo(5);
      cat.mood('shock');
      rest();
      const spots = [[96, 78], [118, 150], [78, 160], [108, 96], [86, 70], [124, 120], [70, 130], [100, 170]];
      spots.forEach(([x, y], k) => at(0.2 + k * 0.22, () => tomatoAt(x + rnd(-6, 6), y + rnd(-6, 6), { ms: 440, s: rnd(0.8, 1.2), sound: k % 2 === 0 || k > 5 })));
      at(1.2, () => { cat.mood('sad'); rest(); });
      // The last one sits on his head like a hat.
      at(2.3, () => {
        const t = h('i', 'ts-tomato');
        t.innerHTML = TOMATO; // fixed markup
        lob(t, fromCrowd(), local(rigPt(cat, 100, 30)), {
          ms: 520, lift: box().height * 0.3, spin: 360,
          then: () => {
            t.remove();
            headG.append(svgEl(`<g class="ts-tomhat"><circle cx="100" cy="32" r="16" fill="#e0322b" stroke="#7a1410" stroke-width="2"/>
              <path d="M92 19 L96 22 L100 17 L104 22 L108 19 L105 25 L95 25 Z" fill="#3f9a3c" stroke="#1f5a1c" stroke-width="1.2"/><path d="M90 30 Q91 24 97 23" stroke="#fff" stroke-width="2.6" fill="none" opacity=".5" stroke-linecap="round"/></g>`));
            toon('boing', undefined, { vol: 0.6 });
            comic('PLOP', rigPt(cat, 100, 10), 'bad');
          },
        });
      });
      at(3, () => { bubble('…', rigPt(cat, 100, 40), 900); cat.look(0, 0.6); });
    }
    /* The hook from the wings: round his neck, and off. His act stays. */
    function failHook() {
      boo(4);
      detach();
      const hook = h('div', 'ts-hook');
      hook.innerHTML = HOOK; // fixed markup
      const neck = local(rigPt(cat, 100, 112));
      hook.style.top = `${neck.y}px`;
      hook.style.setProperty('--x', `${neck.x}px`);
      fx.append(hook);
      cat.mood('shock');
      cat.pose({ l: 60, r: -60 });
      later(30, () => hook.classList.add('in'));
      toon('swish', undefined, { vol: 0.6, rate: 0.6 });
      at(1, () => {
        toon('zip', undefined, { vol: 0.9 });
        hook.classList.add('yank');
        cat.el.classList.add('ts-yanked');
        comic('YOINK!', rigPt(cat, 100, 40), 'big');
        flashSpeed();
      });
      at(1.8, () => { bump(kit, 'wobble'); toon('clink', undefined, { vol: 0.5 }); });
      at(2.4, () => {
        const tw = h('i', 'ts-tumble');
        cam.insertBefore(tw, crowd);
        toon('swish', undefined, { vol: 0.3, rate: 0.5 });
        tobySay('Next!', 900);
      });
    }
    /* One comes straight at the screen: SPLAT on the glass. A windscreen wiper wipes it off. */
    function failSplat() {
      boo(3);
      cat.mood('shock');
      rest();
      const b = box();
      const t = h('i', 'ts-tomato huge');
      t.innerHTML = TOMATO; // fixed markup
      const to = { x: b.width * rnd(0.4, 0.6), y: b.height * rnd(0.38, 0.5) };
      at(0.3, () => {
        // Mookie bats it back, right at us.
        cat.pose({ r: -110 });
        toon('punch', undefined, { vol: 0.7 });
        comic('THWACK', rigPt(cat, 140, 80), 'hit');
        lob(t, local(rigPt(cat, 150, 90)), to, {
          ms: 420, lift: b.height * 0.1, spin: 200, s0: 0.4, s1: 5,
          then: () => {
            t.remove();
            toon('splat', undefined, { vol: 1, rate: 0.7 });
            const s = h('i', 'ts-glass-splat');
            s.innerHTML = SPLAT; // fixed markup
            s.style.left = `${to.x}px`;
            s.style.top = `${to.y}px`;
            glass.append(s);
            comic('SPLAT!', { x: b.left + to.x, y: b.top + to.y - b.height * 0.25 }, 'big');
            at(1, () => {
              // Swish, swish.
              const wiper = h('i', 'ts-wiper');
              wiper.innerHTML = WIPER; // fixed markup
              glass.append(wiper);
              later(20, () => wiper.classList.add('go'));
              toon('wiper', undefined, { vol: 0.7 });
              later(beatMs() * 0.55, () => s.classList.add('smear'));
              later(beatMs() * 1.1, () => toon('wiper', undefined, { vol: 0.6, rate: 1.1 }));
            });
          },
        });
      });
      at(2.6, () => { cat.mood('sad'); bubble('…', rigPt(cat, 100, 40), 900); });
    }
    /* A herring: it slaps him one way, then the other, and flops about on the stage. */
    function failFish() {
      boo(3);
      const fish = h('div', 'ts-herring');
      fish.append(photo('herring', 'hr-pic'));
      cam.insertBefore(fish, crowd);
      const face = local(rigPt(cat, 100, 80));
      fish.style.left = `${face.x}px`;
      fish.style.top = `${face.y}px`;
      fish.classList.add('in');
      toon('swish', undefined, { vol: 0.6 });
      const slap = (k) => at(0.45 + k * 0.45, () => {
        toon('slap', undefined, { vol: 0.9 });
        cat.mood(k % 2 ? 'dizzy' : 'shock');
        cat.look(k % 2 ? 1 : -1, 0);
        bump(cat.el, k % 2 ? 'slap-r' : 'slap-l');
        fish.classList.toggle('swing', k % 2 === 0);
        comic(k % 2 ? 'SLAP!' : 'THWAP!', rigPt(cat, k % 2 ? 40 : 160, k % 2 ? 40 : 110), 'bad');
        punch(rigPt(cat, 100, 80), 1.06, 300);
      });
      slap(0);
      slap(1);
      slap(2);
      at(1.9, () => {
        fish.classList.add('flop');
        toon('flop', undefined, { vol: 0.8 });
        later(beatMs() * 0.4, () => toon('flop', undefined, { vol: 0.6, rate: 1.2 }));
        cat.mood('dizzy');
        rest();
      });
      at(2.8, () => { boo(2); bubble('…why a fish?', rigPt(cat, 100, 30), 1000); });
    }
    /* Mr. Toby pulls a lever: a trapdoor, and down he goes. A stick comes back up: ba-dum-tss. */
    function failTrapdoor() {
      boo(3);
      detach();
      toby.classList.add('lever');
      toon('creak', undefined, { vol: 0.7 });
      tobySay('NEXT!', 900);
      at(0.7, () => {
        trap.classList.add('open');
        toon('creak', undefined, { vol: 0.9, rate: 0.7 });
        cat.mood('shock');
        cat.pose({ l: 150, r: -150 });
        // A cartoon beat in mid-air before he falls.
        cat.el.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-4%)' }], { duration: 160, fill: 'forwards' });
      });
      at(1.3, () => {
        cat.el.classList.add('ts-falling');
        toon('whistle-down', undefined, { vol: 0.7 });
        later(beatMs() * 0.8, () => { toon('thud', undefined, { vol: 0.5, rate: 0.7 }); comic('*thud*', centre(trap, 0.5, 0.2), 'hit'); });
      });
      at(2.4, () => {
        trap.classList.remove('open');
        toon('thud', undefined, { vol: 0.5 });
      });
      at(2.9, () => {
        // Ba-dum-tss.
        bump(kit, 'rim');
        toon('rimshot', undefined, { vol: 0.9 });
        comic('ba-dum-TSS', centre(kit, 0.5, 0.2), 'hit');
      });
    }
    /* Lights out. Crickets. A cough. One tomato out of the dark, the only thing lit. */
    function failCrickets() {
      dark.classList.add('on');
      spot.classList.add('off');
      cat.mood('sad');
      rest();
      toon('cricket', undefined, { vol: 0.6 });
      at(0.8, () => toon('cricket', undefined, { vol: 0.5 }));
      at(1.3, () => { toon('cough', undefined, { vol: 0.6 }); bubble('*cough*', local2page(fromCrowd(false)), 800); });
      at(1.9, () => {
        spot.classList.remove('off');
        spot.classList.add('thin');
        dark.classList.add('hole');
        tomatoAt(100, 80, { ms: 560, s: 1.4 });
      });
      at(2.6, () => { boo(2); toon('cricket', undefined, { vol: 0.4 }); });
      at(3.2, () => bubble('…', rigPt(cat, 100, 40), 800));
    }

    /* ---------------- The Heckler ---------------- */

    /* He throws a rose, leans on his crate to clap, and it tips over onto him. */
    function bossWin() {
      bx.dataset.warm = 3;
      rusty.mood('happy');
      bubble('BRAVO!!', rigPt(rusty, 100, 10), 1100);
      toon('cheer', undefined, { vol: 0.8 });
      at(0.5, () => {
        const r = h('i', 'ts-rose');
        r.innerHTML = ROSE; // fixed markup
        lob(r, local(rigPt(rusty, 140, 110)), local(rigPt(cat, 130, 140)), { ms: 600, lift: box().height * 0.2, spin: -420, s0: 0.7, s1: 1, then: () => { r.classList.add('caught'); cat.mood('star'); toon('ting'); } });
      });
      at(1.4, () => {
        crate.classList.add('tip');
        toon('creak', undefined, { vol: 0.8 });
        rusty.mood('shock');
      });
      at(1.9, () => {
        bx.classList.add('buried');
        toon('splat', undefined, { vol: 1, rate: 0.8 });
        later(120, () => toon('splat', undefined, { vol: 0.8, rate: 1.1 }));
        later(240, () => toon('splat', undefined, { vol: 0.7 }));
        comic('SQUISH!', centre(bx, 0.5, 0.3), 'big');
        punch(centre(bx, 0.5, 0.5), 1.08, 400);
      });
      at(2.5, () => {
        cheer();
        confetti(40);
        bow(0.9);
      });
      at(3.4, () => { cat.mood('star'); cat.pose({ l: 150, r: -150 }); cat.hop(0.5); });
    }
    /* He stands up and dumps the whole crate over the rail. Mookie's under a heap. */
    function bossLose() {
      rusty.mood('smug');
      bubble('ENCORE? NO.', rigPt(rusty, 100, 10), 1100);
      at(0.6, () => {
        crate.classList.add('dump');
        toon('creak', undefined, { vol: 0.7 });
      });
      for (let k = 0; k < 9; k++) {
        at(0.9 + k * 0.1, () => tomatoAt(100 + rnd(-40, 40), 60 + rnd(0, 120), { from: local(centre(crate, 0.3, 0.3)), ms: 380, s: rnd(0.8, 1.2), sound: k % 3 === 0 }));
      }
      at(1.9, () => {
        cat.mood('sad');
        const heap = h('div', 'ts-heap');
        heap.innerHTML = HEAP; // fixed markup
        cam.insertBefore(heap, crowd);
        toon('splat', undefined, { vol: 1, rate: 0.6 });
        later(beatMs() * 0.3, () => cat.el.classList.add('buried'));
        comic('SPLOOSH', centre(cat.el, 0.5, 0.5), 'big');
        boo(3);
      });
      at(2.8, () => { rusty.mood('happy'); bubble('HAW HAW HAW', rigPt(rusty, 100, 10), 1000); });
      at(3.3, () => bubble('…', centre(cat.el, 0.5, 0.6), 800));
    }
  },
};
