/* Which of Notation Station's tunes some music came from, and which version of it: "<id>.<u>". The
   studio's tools keep it with the music (studio/notation/from.js), so once Kyle changes the tune it
   can be brought in again. It says nothing of the tune, which only his sign-in opens. */
const FROM = /^[\w-]{1,64}\.\d{1,16}$/;
export const cleanFrom = (v) => (typeof v === 'string' && FROM.test(v) ? v : '');
/** Did both come from the same tune, whichever version? */
export const sameTune = (a, b) => !!a && !!b && a.split('.')[0] === b.split('.')[0];
