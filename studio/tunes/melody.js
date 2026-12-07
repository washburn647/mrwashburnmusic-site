/* A tune from a MusicXML score (parsed by lesson/score.js): its title, its speed and its melody,
   for Name That Tune (games/name-that-tune/tunes.js says what a tune is).
   The melody is the first part's first voice: the top note of a chord, tied notes as one,
   grace and cue notes left out, rests kept between notes (never at either end), as
   [midi, beats] (midi 0 a rest; a beat is a quarter note). Its opening is its first two bars
   (three, after a pickup), at least four notes. The speed is the score's first tempo, or 100. */

import { LIMITS } from '/games/name-that-tune/tunes.js';

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const UNIT = { whole: 4, half: 2, quarter: 1, eighth: 0.5, '16th': 0.25 };
const num = (el, sel) => Number(el.querySelector(sel)?.textContent);

function tempo(doc) {
  const s = Number(doc.querySelector('sound[tempo]')?.getAttribute('tempo'));
  if (s > 0) return s;
  const m = doc.querySelector('metronome');
  const per = m && num(m, 'per-minute');
  const unit = m && UNIT[m.querySelector('beat-unit')?.textContent.trim()];
  if (per > 0 && unit) return per * unit * (m.querySelector('beat-unit-dot') ? 1.5 : 1);
  return 100;
}

export function title(doc) {
  const pick = (sel) => doc.querySelector(sel)?.textContent.replace(/\s+/g, ' ').trim() || '';
  const credit = [...doc.querySelectorAll('credit')].find((c) => c.querySelector('credit-type')?.textContent === 'title');
  return pick('work > work-title') || pick('movement-title') || credit?.querySelector('credit-words')?.textContent.replace(/\s+/g, ' ').trim() || '';
}

/** { name, bpm, notes, open } from a MusicXML document. Throws when there's no melody. */
export function melody(doc) {
  const part = doc.querySelector('part');
  if (!part) throw new Error('no music in it');
  let divisions = 1;
  let voice = null;
  let staff = null;
  const notes = [];   // [midi, beats, bar]
  const measures = [...part.querySelectorAll(':scope > measure')];
  const lengths = [];
  for (const [bar, m] of measures.entries()) {
    let length = 0;
    for (const n of m.children) {
      if (n.nodeName === 'attributes' && n.querySelector('divisions')) divisions = num(n, 'divisions') || divisions;
      if (n.nodeName === 'forward' && voice != null && n.querySelector('voice')?.textContent.trim() === voice) {
        const beats = num(n, 'duration') / divisions;
        if (beats > 0) { notes.push([0, beats, bar]); length += beats; }
      }
      if (n.nodeName !== 'note' || n.querySelector('grace, cue')) continue;
      const v = n.querySelector('voice')?.textContent.trim() || '1';
      const st = n.querySelector('staff')?.textContent.trim() || '1';
      voice ??= v;
      staff ??= st;
      if (v !== voice || st !== staff) continue;
      const p = n.querySelector('pitch');
      const midi = p ? (num(p, 'octave') + 1) * 12 + PC[p.querySelector('step')?.textContent.trim()] + (num(p, 'alter') || 0) : 0;
      if (Number.isNaN(midi)) continue;
      if (n.querySelector('chord')) {
        // The top note of a chord is the tune.
        const last = notes.at(-1);
        if (last && midi > last[0]) last[0] = midi;
        continue;
      }
      const beats = num(n, 'duration') / divisions;
      if (!(beats > 0)) continue;
      length += beats;
      const last = notes.at(-1);
      if (last && ((n.querySelector('tie[type="stop"]') && last[0] === midi && midi) || (!midi && !last[0]))) {
        last[1] += beats;
        continue;
      }
      notes.push([midi, beats, bar]);
    }
    lengths.push(length);
  }
  while (notes.length && !notes[0][0]) notes.shift();
  while (notes.length && !notes.at(-1)[0]) notes.pop();
  const list = notes.slice(0, LIMITS.notes);
  if (list.filter(([m]) => m).length < 3) throw new Error('no tune in it');
  // The opening: two bars, three after a pickup (a first bar shorter than the next), at least four notes.
  const pickup = lengths.length > 1 && lengths[0] < lengths[1];
  const firstBar = list[0][2];
  let bars = (pickup && firstBar === 0 ? 3 : 2);
  let open = list.filter(([, , b]) => b < firstBar + bars).length;
  while (open < Math.min(4, list.length)) open = list.filter(([, , b]) => b < firstBar + ++bars).length;
  return {
    name: title(doc),
    bpm: Math.round(Math.max(LIMITS.bpm[0], Math.min(LIMITS.bpm[1], tempo(doc)))),
    notes: list.map(([m, b]) => [m, Math.round(b * 1000) / 1000]),
    open: Math.max(2, open),
  };
}
