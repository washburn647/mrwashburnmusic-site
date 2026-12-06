/* The micro-games. A game is a silly world and a gesture; the engine hands it a question
   and grades the answer. Each game draws its scene into the stage and returns:
     onCall(i, syl, tone)  a note of the call sounds (syl is set when the call is in
                     syllables; in a do re mi game tone is { tone, up }: up 0 lowest to 1 highest)
     onTap(fb)       the learner tapped (or spoke) a note; fb.cls is its timing when known
                     (on, close, off, idle outside the turn, tap with nothing to time it by);
                     a note played on the tuned instrument also has fb.tone and fb.up
     win(), fail()   the payoff gag
     onBeat(down, spb, tier)  every beat of the groove (down: beat 1 of the 2/4 bar; tier:
                     the combo tier), so the scene shows the pulse and parties with the band
     hit(), miss()   boss rounds only (optional; a game with a bossName can host the boss)
   plus its kit for the tasks (tasks.js): the object Tap It taps and the instrument Play It
   plays (and the stimulus "on the instrument" sounds on). KITS holds them, so a scene file
   doesn't need to; a scene can set its own `kit` instead. Their sounds can be changed in the
   game workshop (options.js: tap, play).
   These are first versions of Kyle's ideas; see the design doc's Game ideas. */

import { mouseCatcher } from './scene-mouse.js';
import { supperTime } from './scene-supper.js';
import { brushingTime } from './scene-brush.js';
import { pettingTime } from './scene-pet.js';
import { litterbox } from './scene-litter.js';
import { dancingTime } from './scene-dance.js';
import { bedtime } from './scene-bed.js';
import { talentShow } from './scene-talent.js';
import { nightCalls } from './scene-night.js';
import { phoneCall } from './scene-phone.js';

export { mouseCatcher, supperTime, brushingTime, pettingTime, litterbox, dancingTime, bedtime, talentShow, nightCalls, phoneCall };

/* Restart a CSS animation class. */
export function bump(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

export const GAMES = [mouseCatcher, supperTime, brushingTime, pettingTime, litterbox, dancingTime, bedtime, talentShow, nightCalls, phoneCall];

export const KITS = {
  'mouse-catcher': { object: { name: 'the mouse', icon: '🐭' }, instrument: { name: 'the bongos', icon: '🪘', sound: 'bongo-high' } },
  'supper-time': { object: { name: 'the gong bowl', icon: '🥣' }, instrument: { name: 'the dinner bell', icon: '🔔', sound: 'cowbell' } },
  'brushing-time': { object: { name: 'the brush', icon: '🪮' }, instrument: { name: 'the maracas', icon: '🪇', sound: 'shaker' } },
  'petting-time': { object: { name: 'Mookie', icon: '🐈‍⬛' }, instrument: { name: 'the guiro', icon: '🪵', sound: 'guiro' } },
  litterbox: { object: { name: 'Mookie\'s paw', icon: '🐾' }, instrument: { name: 'the litter tub', icon: '🥁', sound: 'log-drum-low' } },
  'dancing-time': { object: { name: 'the disco ball', icon: '🪩' }, instrument: { name: 'the tambourine', icon: '🥁', sound: 'tambourine' } },
  bedtime: { object: { name: 'the pillow', icon: '🛏️' }, instrument: { name: 'the triangle', icon: '🔺', sound: 'triangle' } }, // do re mi only: Play It is the harp (TUNES)
  'talent-show': { object: { name: 'the drum', icon: '🥁' }, instrument: { name: 'the conga', icon: '🪘', sound: 'conga' } },
  'night-calls': { object: { name: 'the fence', icon: '🪵' }, instrument: { name: 'the trash-can lid', icon: '🗑️', sound: 'cowbell' } }, // do re mi only: Play It is the toy piano (TUNES)
  'phone-call': { object: { name: 'the handset', icon: '📞' }, instrument: { name: 'the telephone bell', icon: '🔔', sound: 'triangle' } }, // do re mi only: Play It is the phone's keys (TUNES)
};
/* The tuned instruments for do re mi (Play It, task 'tune'), for the games that play it. */
const TUNES = {
  'supper-time': { name: 'the gong bowls', icon: '🥣', sound: 'bowl', look: 'bowls' },
  'dancing-time': { name: 'the xylophone', icon: '🎶', sound: 'xylophone', look: 'xylophone' },
  bedtime: { name: 'the harp', icon: '🎵', sound: 'harp', look: 'harp' },
  'talent-show': { name: 'the xylophone', icon: '🎶', sound: 'xylophone', look: 'xylophone' },
  'night-calls': { name: 'the toy piano', icon: '🎹', sound: 'piano', look: 'piano' },
  'phone-call': { name: 'the phone keys', icon: '☎️', sound: 'beep', look: 'keypad' },
};
/* Which kinds of pattern each game plays: rhythm (Unit 1), tonal (do re mi, Unit 4), or both. */
const MODES = { 'supper-time': ['rhythm', 'tonal'], 'dancing-time': ['rhythm', 'tonal'], bedtime: ['tonal'], 'talent-show': ['rhythm', 'tonal'], 'night-calls': ['tonal'], 'phone-call': ['tonal'] };
const DEFAULT_KIT = { object: { name: 'the pad', icon: '👆' }, instrument: { name: 'the drum', icon: '🥁', sound: 'conga' } };
for (const g of GAMES) {
  g.kit ||= KITS[g.id] || DEFAULT_KIT;
  if (TUNES[g.id]) g.kit.tune ||= TUNES[g.id];
  g.modes ||= MODES[g.id] || ['rhythm'];
}
