/* Which holes of a recorder or a tin whistle are covered for each note, to show under the music
   (lines.js). Pure, like tune.js. */

/* Every note from the lowest up, a semitone after another. x is a hole that's covered, o one that's open, and
   h half of one: a recorder's thumb, pinched for its high notes, or the first of the two little holes
   there are for its lowest. A recorder's thumb comes first, then the rest from the top. + is blown
   harder, and - is a note it hasn't got. The recorder's are the Baroque (or English) ones. */
const RECORDER = 'xxxxxxxx xxxxxxxh xxxxxxxo xxxxxxho xxxxxxoo xxxxxoxx xxxxoxxo xxxxoooo xxxoxxho xxxooooo xxoxxooo xxoooooo '
  + 'xoxooooo oxxooooo ooxooooo ooxxxxxo hxxxxxoo hxxxxoxo hxxxoxoo hxxxoooo hxxoxooo hxxooooo hxxooxxo hxxoxxoo hxooxxoo - hxoxxoxo';
const WHISTLE = 'xxxxxx xxxxxh xxxxxo xxxxho xxxxoo xxxooo xxhooo xxoooo xhoooo xooooo oxxooo oooooo '
  + 'oxxxxx+ xxxxxh+ xxxxxo+ xxxxho+ xxxxoo+ xxxooo+ xxhooo+ xxoooo+ xhoooo+ xooooo+ hooooo+ oooooo+ oxxxxx+';
/** The instruments there are, by the notes they read: they sound an octave higher. low: the lowest, as MIDI has it. */
export const HOLES = {
  recorder: { name: 'Recorder', low: 60, thumb: 1, covers: RECORDER.split(' ') },
  alto: { name: 'Alto recorder', low: 65, thumb: 1, covers: RECORDER.split(' ') },
  whistle: { name: 'Tin whistle', low: 62, thumb: 0, covers: WHISTLE.split(' ') },
};

/** Which of an instrument's notes one is (as MIDI has it), from 0, or -1 when it can't play it. */
export function noteOn(is, key) {
  const { low, covers } = HOLES[is], k = key - low;
  return covers[k] && covers[k] !== '-' ? k : -1;
}

const R = 3.6, STEP = 8.7, GAP = 4;         // when a staff's space is 10
/** Its picture, from the top, with the middle of the holes at 0 and the thumb's beside the first. empty: with
    none of them covered, for someone to fill in. */
export function picture(is, k, empty = false) {
  const { thumb, covers } = HOLES[is], holes = covers[k].replace('+', '');
  const drawn = [...holes].map((x, i) => {
    const row = Math.max(0, i - thumb), at = [thumb && !i ? -10.6 : 0, R + 0.5 + row * STEP + (row > 2 ? GAP : 0)];
    const all = `<circle cx="${at[0]}" cy="${at[1]}" r="${R}" fill="${x === 'x' && !empty ? 'currentColor' : 'none'}" stroke="currentColor"/>`;
    return all + (x === 'h' && !empty ? `<path d="M${at[0]} ${at[1] - R}a${R} ${R} 0 0 0 0 ${2 * R}z" fill="currentColor"/>` : '');
  });
  const low = R + 0.5 + 5 * STEP + GAP + 9.6;
  return drawn.join('') + (covers[k].endsWith('+') ? `<path d="M-3.4 ${low}h6.8M0 ${low - 3.4}v6.8" stroke="currentColor" stroke-width="1.5"/>` : '');
}
