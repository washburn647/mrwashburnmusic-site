/* The courses' sounds: the site's recorded guitar (assets/sounds/), loaded the first time
   something plays. Notes are groups of MIDI numbers, as readNotes gives them (clean.js). */
import * as samples from '/assets/sounds/samples.js';

let guitar = null;
let stops = [];

export function hush() { for (const s of stops) s(); stops = []; }

/* Plays each group after the last, a group of several as a strum. */
export async function play(groups, gap = 0.55) {
  hush();
  samples.now();   // inside the tap: a phone lets sound start only there
  guitar ||= samples.instrument('guitar', { lo: 40, hi: 76 }).catch(() => { guitar = null; });
  const g = await guitar;
  if (!g) return;
  const t = samples.now() + 0.06;
  groups.forEach((notes, i) => notes.forEach((m, k) => stops.push(g.note(m, t + i * gap + k * 0.035, 2, { vol: notes.length > 1 ? 0.18 : 0.28 }))));
}
