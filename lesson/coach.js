/* Mr. Washburn's face beside the note cards: a speech bubble with what to do on the first card,
   then a happy or sad face for each answer, and a waiting face when a card sits a while.
   Kyle's voice: the lines below, recorded at /studio/record/ (Narration, "Note cards") and
   published with his takes. Each plays once it's recorded; until then the face is silent.
   Ids name the takes: don't rename one that has takes. */

import * as samples from '/assets/sounds/samples.js';
import { FACES } from './paths.js';

const ASK = 'Click the right note!';

export const NOTE_LINES = [
  { id: 'cards-ask', label: 'First card', text: ASK },
  ...['Yes!', 'You got it!', 'Nice one!', 'That\'s it!'].map((text, i) => ({ id: `cards-right-${i + 1}`, label: `Right ${i + 1}`, text })),
  ...['Oops!', 'Not quite.', 'Almost!'].map((text, i) => ({ id: `cards-wrong-${i + 1}`, label: `Wrong ${i + 1}`, text })),
  ...['Take your time.', 'Hmm... what note is it?'].map((text, i) => ({ id: `cards-wait-${i + 1}`, label: `Waiting ${i + 1}`, text })),
  { id: 'cards-goal', label: 'Goal reached', text: 'You did it!' },
  ...'ABCDEFG'.split('').map((l) => ({ id: `cards-${l}`, label: `Letter ${l} (after a miss: the right note)`, text: l })),
  { id: 'cards-sharp', label: 'Sharp (after a letter)', text: 'sharp' },
  { id: 'cards-flat', label: 'Flat (after a letter)', text: 'flat' },
].map((l) => ({ ...l, group: 'Note cards' }));

const FACE = {
  idle: ['calm'],
  ask: ['chatty'],
  wait: ['thinking', 'puzzled'],
  long: ['suspicious'],
  right: ['happy', 'excited', 'amazed', 'goofy-grin'],
  wrong: ['sad', 'cringe', 'worried'],
};
const WAIT_MS = 7000;
const LONG_MS = 16000;

let voice = null;
const kyle = () => (voice ||= samples.takes('kyle').catch(() => null));

function el(tag, cls, ...kids) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...kids);
  return e;
}

/* The coach element and its moods. say(id) plays a line when it's recorded; it resolves
   false when it isn't. */
export function coach() {
  const img = el('img', 'gface');
  img.alt = '';
  img.draggable = false;
  const bubble = el('div', 'gbubble', ASK);
  bubble.hidden = true;
  const root = el('div', 'gcoach', bubble, img);
  const last = {};
  let timers = [];
  let asked = false;

  // Load every face now, so a reaction never waits on the network.
  for (const name of Object.values(FACE).flat()) new Image().src = `${FACES}${name}.webp`;

  const pick = (mood) => {
    const list = FACE[mood];
    const options = list.length > 1 ? list.filter((n) => n !== last[mood]) : list;
    return (last[mood] = options[Math.floor(Math.random() * options.length)]);
  };
  const show = (mood, anim) => {
    img.src = `${FACES}${pick(mood)}.webp`;
    root.dataset.mood = mood;
    if (anim) { root.classList.remove('bounce', 'droop'); void root.offsetWidth; root.classList.add(anim); }
  };
  const clear = () => { timers.forEach(clearTimeout); timers = []; };

  async function say(id, at = 0.05) {
    const v = await kyle();
    const cue = `line/${id}`;
    if (!v?.hasCue(cue)) return false;
    v.cue(cue, samples.now() + at);
    return true;
  }
  const sayOne = (prefix, n) => say(`${prefix}-${1 + Math.floor(Math.random() * n)}`);

  return {
    el: root,
    say,
    /* A new card is up: the instruction on the first one, then a calm face, and the waiting
       faces if no answer comes. */
    card() {
      clear();
      if (!asked) {
        asked = true;
        bubble.hidden = false;
        show('ask');
        say('cards-ask');
      } else show('idle');
      timers.push(setTimeout(() => { bubble.hidden = true; show('wait'); sayOne('cards-wait', 2); }, WAIT_MS));
      timers.push(setTimeout(() => show('long'), LONG_MS));
    },
    /* How it went. On a miss, Kyle names the right note (letter, then sharp or flat) when
       those are recorded, otherwise one of his "oops" lines. */
    async answer(ok, { name = '', goal = false } = {}) {
      clear();
      bubble.hidden = true;
      show(ok ? 'right' : 'wrong', ok ? 'bounce' : 'droop');
      if (ok) {
        if (!goal || !(await say('cards-goal'))) sayOne('cards-right', 4);
        return;
      }
      const m = /^([A-G])([♯#]|[♭b])?$/.exec(name);
      if (m && await say(`cards-${m[1]}`, 0.35)) {
        if (m[2]) say(/[♯#]/.test(m[2]) ? 'cards-sharp' : 'cards-flat', 0.85);
        return;
      }
      sayOne('cards-wrong', 3);
    },
    stop() { clear(); },
  };
}
