/* What a note is called: its letter, or its solfège. letter: 0 C .. 6 B; alter: sharps, or minus flats. */

const LETTERS = 'CDEFGAB';
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
/* Major-key tonic letter for key signatures from 7 flats to 7 sharps. */
const TONIC_LETTER = [0, 4, 1, 5, 2, 6, 3, 0, 4, 1, 5, 2, 6, 3, 0];
const SYL = ['do', 're', 'mi', 'fa', 'so', 'la', 'ti'];
const SYL_UP = { do: 'di', re: 'ri', fa: 'fi', so: 'si', la: 'li' };
const SYL_DOWN = { re: 'ra', mi: 'me', so: 'se', la: 'le', ti: 'te' };

export function letterName(letter, alter) {
  return LETTERS[letter] + (alter > 0 ? '♯'.repeat(alter) : '♭'.repeat(-alter));
}

/* Moveable do; minor keys are la-based, so do is the relative major's tonic. */
export function solfege(letter, alter, fifths) {
  const f = Math.max(-7, Math.min(7, fifths | 0));
  const doLetter = TONIC_LETTER[f + 7];
  const doPc = ((f * 7) % 12 + 12) % 12;
  const deg = (letter - doLetter + 7) % 7;
  const pc = (LETTER_PC[letter] + alter + 12) % 12;
  let diff = (pc - doPc - LETTER_PC[deg] + 24) % 12;
  if (diff > 6) diff -= 12;
  const base = SYL[deg];
  if (diff === 1) return SYL_UP[base] || base;
  if (diff === -1) return SYL_DOWN[base] || base;
  return base;
}
