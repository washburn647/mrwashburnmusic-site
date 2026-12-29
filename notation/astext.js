/* A tune's chords as plain text, for a message, a document or another program: a chart of them (as chart.js reads one), or its words with each
   chord over its syllable (as underlay.js does). They line up where every letter is as wide as the next. Pure, like tune.js. */
import { keyName } from './tune.js';
import { chartOf } from './chart.js';
import { endingText, timesText } from './form.js';
import { perRow, rowsOf } from './grid.js';
import { song } from './song.js';

/* A chord as it's typed: F#m, Bb; or its step, V7. */
const typed = (tune) => ({ name, says }) => (tune.numerals ? says.normalize('NFKC') : name);
/* What's over it all. */
const top = (tune) => [tune.title, tune.subtitle, tune.composer && `by ${tune.composer}`, tune.lyricist && `Words by ${tune.lyricist}`, tune.arranger && `Arranged by ${tune.arranger}`, `Key: ${keyName(tune.key, tune.mode)}, ${tune.time.join('/')}`].filter(Boolean).join('\n');

/* The chords in a box: G A when each has as many of its beats, and D / / A, with a mark for every beat, when they don't. */
function cell(b, say) {
  const names = b.all.map(say), even = b.all.every((c) => c.len === b.all[0].len && !(c.len % b.beat)) || b.all.length < 2, time = b.time ? `${b.time} ` : '';
  if (even) return time + (names.join(' ') || 'N.C.');
  const mark = [b.beat, b.beat / 2, b.beat / 4].find((x) => b.all.every(({ t }) => !(t % x))) || 6;
  return time + Array.from({ length: Math.round(b.size / mark) }, (_, k) => { const n = b.all.findIndex(({ t }) => Math.round(t / mark) === k); return n < 0 ? '/' : names[n]; }).join(' ');
}
/** A tune's chart: a row of boxes on each line, between barlines, a part's name before its first. */
export function chartText(tune) {
  const boxes = chartOf(tune), rows = rowsOf(boxes, perRow(tune)), say = typed(tune), name = (b) => (b.part ? `${b.part}: ` : ''), before = Math.max(...boxes.map((b) => name(b).length + (b.lead ? 1 + b.lead.length : 0)));
  const cells = boxes.map((b, k) => `${b.end && b.end !== boxes[k - 1]?.end ? `${endingText(b.end)} ` : ''}${cell(b, say)}`), wide = [];
  for (const { list, at } of rows) list.forEach((k, j) => { wide[at + j] = Math.max(wide[at + j] || 0, cells[k].length); });
  const lines = rows.map(({ list, at, gap }, n) => {
    const first = boxes[list[0]], last = boxes[list.at(-1)], said = first.key ? `(${first.key})\n` : '';
    const space = wide.slice(0, at).reduce((x, y) => x + y + 3, 0), body = list.map((k, j) => cells[k].padEnd(wide[at + j])).reduce((x, y, j) => `${x} ${boxes[list[j - 1]].re ? ':' : ''}| ${y}`);
    return `${gap && n ? '\n' : ''}${said}${`${name(first)}${first.lead || ''}`.padEnd(before)}${' '.repeat(space)}|${first.rs ? ': ' : '  '}${body} ${last.re ? ':|' : ' |'}${last.times ? ` ${timesText(last.times).replace('×', 'x')}` : ''}${last.jump ? ` (${last.jump})` : ''}`;
  });
  return `${top(tune)}\n\n${lines.join('\n')}\n`;
}

/* A line of words with its chords over it, as two rows, or one when it has none. A chord that's longer than what's under it moves what's next along, with
   hyphens in the middle of a word. */
function sungLine(bits, say) {
  let over = '', text = '';
  bits.forEach((b, k) => {
    const chord = b.chord ? say({ name: b.chord, says: b.says }) : '';
    if (k && !bits[k - 1].on) text += ' ';
    if (chord) {
      const to = over ? over.length + 1 : 0;
      if (to > text.length) text = text.padEnd(to, k && bits[k - 1].on ? '-' : ' ');
      over = over.padEnd(text.length) + chord;
    }
    text += b.t + (b.hyphen ? '-' : '');
  });
  return [over, text.trimEnd()].filter((x, k) => k || x).join('\n');
}
/** A tune's words, each verse and chorus in turn, with the chords over them; or null when it has none. */
export function wordsText(tune) {
  const its = song(tune);
  if (!its) return null;
  const say = typed(tune), parts = its.parts.map((p) => [p.name ? `[${p.name}]` : p.verse ? `[Verse ${p.verse}]` : '', ...p.lines.map((line) => sungLine(line, say))].filter(Boolean).join('\n'));
  return `${top(tune)}\n\n${parts.join('\n\n')}\n${tune.below ? `\n${tune.below}\n` : ''}`;
}
