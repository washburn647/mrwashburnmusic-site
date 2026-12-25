/* Piano keys: to write with (editor.js), to pick notes on (activity.js), or to play along on (along.js). */
import { midi } from './tune.js';
import { h } from './parts.js';

const BLACK = [0, 1, 3, 4, 5];       // the letters with a black key after them, from C

/** The keys from one white one to another, by where they'd be on a staff (n, as tune.js has it), each with the black one after it
    in a span: key(number, as MIDI has it; its name; 'w' or 'b') makes each. */
export const pianoKeys = (low, high, key) => Array.from({ length: high - low + 1 }, (_, k) => low + k).map((n) => {
  const name = 'CDEFGAB'[n % 7] + Math.floor(n / 7);
  return h('span', {}, key(midi({ n, a: 0 }), name, 'w'), BLACK.includes(n % 7) && n < high && key(midi({ n, a: 1 }), `${name} sharp`, 'b'));
});
