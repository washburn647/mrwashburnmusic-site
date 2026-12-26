/* The shape of a tune in Notation Station (form.js): sections, words over a staff, the signs and
   words that send players back and on, double bars, and another key, time signature or tempo along
   the way; how it's played, what a file and a link keep of it, and the tools for it on the page. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import * as F from '../notation/form.js';
import * as S from '../notation/staves.js';
import * as K from '../notation/marks.js';
import { performance as perform } from '../notation/perform.js';
import { toXML } from '../notation/xml.js';
import { toABC, fromABC } from '../notation/abc.js';
import { pack, unpack, toText, fromText } from '../notation/link.js';
import { music, chords, n, fill, station, type, kept, settled } from './notation-page.mjs';

/* A tune with these on its measures, a comma between two: '|:' and ':|', 'x3' with one that's played three times, '1' or
   '2' for an ending ('12' for one that's both), a sign or a jump. */
function marked(text) {
  const bars = text.split(','), tune = T.newTune({ measures: bars.length });
  bars.forEach((b, m) => b.trim().split(' ').filter(Boolean).forEach((x) => Object.assign(tune.measures[m],
    x === '|:' ? { rs: true } : x === ':|' ? { re: true } : /^x\d$/.test(x) ? { x: Number(x[1]) } : Number(x) ? { end: Number(x) } : F.SIGNS[x] ? { sign: x } : { jump: x })));
  return tune;
}
const ordered = (text) => F.order(marked(text)).join(' ');
const sections = (tune) => tune.measures.map((M) => M.sec || '-').join(' ');
const near = (a, b, why) => assert.ok(a.length === b.length && a.every((x, k) => Math.abs(x - b[k]) < 0.001), `${why || ''} ${a} is not ${b}`);

test('a D.C. or D.S. goes back once, without the repeats, to the Fine or on to the coda', () => {
  assert.equal(ordered('|:, :| fine, , dc'), '0 1 0 1 2 3 0 1');
  assert.equal(ordered(', segno, to, , ds, coda, '), '0 1 2 3 4 1 2 5 6');
  assert.equal(ordered('|:, 1 :|, 2, dc'), '0 1 0 2 3 0 2 3', 'only the second ending on the way back, and to the end');
  assert.equal(ordered(', :| dc'), '0 1 0 1 0 1', 'the repeat first');
  assert.equal(ordered('segno, |:, segno, :| ds, '), '0 1 2 3 1 2 3 2 3 4', 'to the nearest sign before it');
  assert.equal(ordered(', , ds'), '0 1 2 0 1 2', 'with no sign, to the start');
  assert.equal(ordered('coda, to, , dc, '), '0 1 2 3 0 1 2 3 4', 'a coda before the To Coda isn’t the one');
  // It says where to, once there is somewhere.
  const says = (text, m) => F.jumpText(marked(text), m);
  assert.deepEqual([says(', dc', 1), says('fine, ds', 1), says('fine, to, dc, coda', 2), says('to, ', 0), says(', ', 0)], ['D.C.', 'D.S. al Fine', 'D.C. al Coda', 'To Coda', '']);
  // The ones that stop there bring a double bar, unless something's drawn there already, and take it away.
  const tune = T.newTune({ measures: 4 }), put = (m, jump) => { F.putJump(tune, m, jump); return shape(tune).join(', '); };
  tune.measures[2].re = true;
  assert.deepEqual([put(0, 'fine'), put(1, 'to'), put(2, 'ds'), put(3, 'dc')], ['fine ||, -, -, -', 'fine ||, to, -, -', 'fine ||, to, ds, -', 'fine ||, to, ds, dc']);
  assert.deepEqual([put(0, 'dc'), put(0, 'dc'), put(1, 'to')], ['dc ||, to, ds, dc', '-, to, ds, dc', '-, -, ds, dc']);
  assert.deepEqual(['D.C. al Fine', 'dc', 'Da Capo', 'D. S. al Coda', 'dal segno', 'Fine', 'to coda', 'Finely', 'DC blues'].map(F.jumpFrom), ['dc', 'dc', 'dc', 'ds', 'ds', 'fine', 'to', undefined, undefined]);
});

/* The other way around: what marked() is made from. */
const repeats = (tune) => tune.measures.map(({ rs, re, x, end }) => [rs && '|:', end, re && ':|', x && `x${x}`].filter(Boolean).join(' ')).join(', ');

test('a repeat can be played more than twice, and endings go on past the second, or are for several times', () => {
  assert.equal(ordered('|:, :| x3, '), '0 1 0 1 0 1 2');
  assert.equal(ordered('|:, 1 :|, 2 :|, 3, '), '0 1 0 2 0 3 4');
  assert.equal(ordered('|:, 12 :|, 3, '), '0 1 0 1 0 2 3');
  assert.equal(ordered('|:, 123 :|, 4, 4, |:, :| x4'), '0 1 0 1 0 1 0 2 3 4 5 4 5 4 5 4 5');
  assert.equal(ordered('|:, 13 :|, 2 :|, 4, '), '0 1 0 2 0 1 0 3 4');
  assert.equal(ordered('|:, 1 :|, 2 :|, 3, dc'), '0 1 0 2 0 3 4 0 3 4', 'only the last ending on the way back');
  // As they're found in real scores: only the first marked, or only the second, or the next repeat starting in the second.
  assert.equal(ordered('|:, 1 :|, , :|, '), '0 1 0 2 3 2 3 4');
  assert.equal(ordered(', :|, 2, , :|'), '0 1 0 1 2 3 4 2 3 4');
  assert.equal(ordered('|:, 1 :|, 2 |:, , :|, '), '0 1 0 2 3 4 2 3 4 5');
  assert.equal(ordered('|:, 1 :|, 2 |:, 2, , :|, '), '0 1 0 2 3 4 5 2 3 4 5 6');
  assert.equal(ordered('|:, 1 :|, 2, 1 :|, 2, '), '0 1 0 2 3 4 5', 'two repeats in a row, the second with nothing but endings');
  // One goes back until the last time, however they're put there, and the repeat moves along as it grows.
  const tune = T.newTune({ measures: 7 }), put = (...list) => { list.forEach(([m, n]) => T.setEnding(tune, m, n)); return repeats(tune); };
  assert.equal(put([1, 1], [2, 2]), ', 1 :|, 2, , , , ');
  assert.equal(put([3, 3]), ', 1 :|, 2 :|, 3, , , ', 'a third, and the second goes back too');
  assert.equal(put([4, 3]), ', 1 :|, 2 :|, 3, 3, , ');
  assert.equal(put([5, 4]), ', 1 :|, 2 :|, 3, 3 :|, 4, ');
  assert.equal(put([5, 4], [4, 3], [3, 3]), ', 1 :|, 2, , , , ', 'and as it was');
  assert.equal(put([2, 2], [1, 2]), ', 12 :|, , , , , ');
  assert.equal(put([2, 2], [2, 3], [2, 2]), ', 12 :|, 3, , , , ');
  assert.equal(put([1, 1]), ', 2 :|, 3, , , , ');
  assert.equal(put([1, 2], [2, 3]), ', , , , , , ');
  assert.deepEqual([12, 3, 123, 134, 1234, 0].map(F.endingText), ['1.2.', '3.', '1.–3.', '1.3.4.', '1.–4.', '']);
  assert.deepEqual(['1', '1, 2', '1-3', '1.–3.', '2,1', '4.', '9', '10', '8-12', ''].map(F.endingFrom), [1, 12, 123, 123, 12, 4, 9, 0, 0, 0]);
  assert.deepEqual(['3x', '3×', 'x4', '(3x)', 'Play 3 times', 'repeat 4 times', '2 times', 'x', '3', '3 times slower'].map(F.timesFrom), [3, 3, 4, 3, 3, 4, 2, undefined, undefined, undefined]);
  // How many times through, from the Form row: once is no repeat, and an ending has its own.
  T.setTimes(tune, 2, 4);
  assert.deepEqual([repeats(tune), T.timesThrough(tune, 2)], [', , :| x4, , , , ', 4]);
  T.setTimes(tune, 2, 2);
  assert.equal(repeats(tune), ', , :|, , , , ');
  T.setTimes(tune, 2, 3);
  assert.equal(put([2, 1]), ', , 1 :|, , , , ', 'in an ending, it’s the endings that say');
  T.setTimes(tune, 2, 3);
  assert.equal(repeats(tune), ', , 1 :|, , , , ');
  T.setEnding(tune, 2, 1); T.setTimes(tune, 2, 3); T.toggleRepeat(tune, 2, 're');
  assert.equal(repeats(tune), ', , , , , , ');
});

test('sections are lettered as they come, and close up when one goes', () => {
  const tune = T.newTune({ measures: 6 });
  F.section(tune, 0); F.section(tune, 4);
  assert.equal(sections(tune), 'A - - - B -');
  F.section(tune, 2);
  assert.equal(sections(tune), 'A - B - C -');
  F.section(tune, 2);
  assert.equal(sections(tune), 'A - - - B -');
  // One with a name keeps it, and isn't counted.
  F.nameSection(tune, 4, ' Chorus ');
  F.section(tune, 5);
  assert.equal(sections(tune), 'A - - - Chorus B');
  F.nameSection(tune, 5, 'A');
  F.section(tune, 3);
  assert.equal(sections(tune), 'A - - B Chorus A', 'back to the A');
  F.nameSection(tune, 4, '');
  assert.equal(sections(tune), 'A - - B - A');
  // A measure that's deleted leaves its section, and what else began there, to the next.
  Object.assign(tune.measures[3], { sign: 'segno', tempo: 60 });
  T.deleteMeasure(tune, 3);
  assert.equal(sections(tune), 'A - - B A');
  assert.deepEqual([tune.measures[3].sign, tune.measures[3].tempo], ['segno', 60]);
});

test('another time signature from a measure on bars only what’s before the next change', () => {
  const tune = T.newTune({ key: 0, measures: 5 });
  fill(tune, Array(5).fill('C5:48 D5:48 E5:48 F5:48').join(' '));
  tune.measures.length = 5;
  T.setTime(tune, [2, 4], 4);
  assert.deepEqual([T.timeAt(tune, 3), T.timeAt(tune, 4), tune.measures.length], [[4, 4], [2, 4], 6]);
  Object.assign(tune.measures[3], { sec: 'B', jump: 'fine' });
  T.setChord(tune, { m: 3, t: 144 }, 'G');
  F.setText(tune, { m: 3, t: 144, v: 0 }, 'rit.');
  T.setTime(tune, [3, 4], 2);
  assert.deepEqual(music(tune), ['C5:48 D5:48 E5:48 F5:48', 'C5:48 D5:48 E5:48 F5:48', 'C5:48 D5:48 E5:48', 'F5:48 C5:48 D5:48', 'E5:48 F5:48 r:48', 'C5:48 D5:48', 'E5:48 F5:48']);
  assert.equal(chords(tune)[4], '48G');
  assert.deepEqual([F.textAt(tune, { m: 4, t: 48 }), sections(tune), tune.measures[4].jump], ['rit.', '- - - - B - -', 'fine'], 'what’s on a measure goes with it');
  assert.deepEqual(tune.measures.map((M) => M.time?.join('/')), [undefined, undefined, '3/4', undefined, undefined, '2/4', undefined]);
  // What it was before is no change, and nor is the next one once it's the same.
  T.setTime(tune, [2, 4], 2);
  assert.deepEqual(tune.measures.map((M) => M.time?.join('/')).filter(Boolean), ['2/4']);
  T.setTime(tune, [4, 4], 2);
  assert.ok(tune.measures.every((M) => !M.time));
  // Notes a barline cut in two are one again when it's gone, unless that's no note there is.
  const long = T.newTune({ measures: 2 });
  fill(long, 'D5:96 E5:144 F#5:144');
  long.measures.length = 2;
  const was = structuredClone(long);
  T.setTime(long, [3, 4]);
  assert.deepEqual(music(long), ['D5:96 E5:48~', 'E5:96 F#5:48~', 'F#5:96 r:48']);
  T.setTime(long, [4, 4]);
  assert.deepEqual(long.measures.slice(0, 2), was.measures);
  // From the start, it's the tune's own, up to the first change; a pickup goes with the measure after it.
  T.setPickup(tune, 48);
  T.setTime(tune, [3, 4], 1);
  assert.deepEqual([tune.time, tune.measures[1].time, T.cap(tune, 0)], [[3, 4], undefined, 48]);
});

test('a measure can start on any note: what’s after it is barred again, what’s before it isn’t, and it sounds as it did', () => {
  // The barlines are a beat late: from the note that should start one, and what's before it is the pickup.
  const late = T.newTune({ key: 0, measures: 3 });
  fill(late, 'G4:48 C5:48 D5:48 E5:48 F5:48 G5:96 A5:48 G5:192');
  late.measures.length = 3;
  T.setChord(late, { m: 0, t: 48 }, 'C');
  T.setChord(late, { m: 1, t: 144 }, 'F');
  F.section(late, 1);
  assert.equal(T.startHere(late, { m: 0, i: 1 }), 1);
  assert.deepEqual([late.pickup, music(late), chords(late), sections(late)], [48, ['G4:48', 'C5:48 D5:48 E5:48 F5:48', 'G5:96 A5:48 G5:48~', 'G5:144 r:48'], ['', '0C', '96F', ''], '- - A -']);
  assert.equal(T.startHere(late, { m: 2, i: 0 }), false, 'it starts one already');
  // A longer pickup, one that's a whole measure after all, and one that's only a rest.
  assert.equal(T.startHere(late, { m: 1, i: 1 }), 1);
  assert.deepEqual([late.pickup, music(late)[1]], [96, 'D5:48 E5:48 F5:48 G5:48~']);
  assert.equal(T.startHere(late, { m: 1, i: 2 }), 1);
  assert.deepEqual([late.pickup, music(late).slice(0, 2)], [0, ['G4:48 C5:48 D5:48 E5:48', 'F5:48 G5:96 A5:48']]);
  const rest = T.newTune({ key: 0, measures: 2 });
  fill(rest, 'r:96 C5:48 D5:48 E5:96 F5:96');
  rest.measures.length = 2;
  assert.deepEqual([T.startHere(rest, { m: 0, i: 1 }), rest.pickup, music(rest)], [0, 0, ['C5:48 D5:48 E5:96', 'F5:96 r:96']]);
  // With only rests before another time signature, there's nothing to start.
  const none = T.newTune({ key: 0, measures: 2 });
  T.setTime(none, [3, 4], 1);
  fill(none, 'r:48');
  assert.deepEqual([music(none), T.startHere(none, { m: 0, i: 1 }), music(none)], [['r:48 r:48 r:96', 'r:144'], false, ['r:48 r:48 r:96', 'r:144']]);
  // Further on, the measure it was in is as short as it takes; and another time signature comes in when it did.
  const on = T.newTune({ key: 0, measures: 6 });
  fill(on, Array(6).fill('C5:48 D5:48 E5:48 F5:48').join(' '));
  on.measures.length = 6;
  T.setTime(on, [3, 4], 4);
  assert.equal(T.startHere(on, { m: 2, i: 1 }), 3);
  assert.deepEqual(music(on).slice(0, 7), ['C5:48 D5:48 E5:48 F5:48', 'C5:48 D5:48 E5:48 F5:48', 'C5:48', 'D5:48 E5:48 F5:48 C5:48', 'D5:48 E5:48 F5:48', 'C5:48 D5:48 E5:48', 'F5:48 C5:48 D5:48']);
  assert.deepEqual(on.measures.map((M) => M.time?.join('/')).filter(Boolean), ['3/4']);
  // On any note of any staff, nothing moves, and that note's at a barline.
  const tune = T.newTune({ key: 0, measures: 5 }), heard = (t) => perform(t).notes.map((x) => [Math.round(x.t * 48), Math.round(x.dur * 48), x.midi]).sort((a, b) => a[0] - b[0] || a[2] - b[2]);
  fill(tune, 'C5:72 D5:24 E5:48 F5:48 G5:36 A5:12 G5:48 E5:96 C5:192 D5:24 E5:24 F5:96 D5:48 C5:192');
  S.addStaff(tune, 0, { clef: 'bass' });
  fill(T.line(tune, 1), 'C3:192 G2:96 C3:96 E3:48 D3:96 C3:48 G2:192 C3:192');
  tune.measures.length = 5;
  T.setPickup(tune, 48);
  T.write(tune, { m: 0, i: 0 }, { d: 48, p: [n('G4')] });
  T.setTime(tune, [3, 4], 4);
  const was = heard(tune), barlines = (t) => t.measures.reduce((all, _, m) => [...all, all.at(-1) + T.cap(t, m)], [0]);
  for (const v of [0, 1]) tune.measures.forEach((_, m) => T.line(tune, v).measures[m].ev.forEach((e, i) => {
    const copy = structuredClone(tune), at = barlines(tune)[m] + T.starts(T.line(tune, v).measures[m])[i], got = T.startHere(T.line(copy, v), { m, i });
    assert.equal(got === false, !i);
    assert.ok(barlines(copy).includes(at), `${v} ${m} ${i}`);
    assert.deepEqual(heard(copy), was);
    assert.deepEqual(barlines(copy).filter((x) => x < at).slice(1), barlines(tune).filter((x) => x < at).slice(got === 1 && copy.pickup !== tune.pickup ? 2 : 1), 'what’s before it is as it was');
  }));
});

test('another key or tempo from a measure on, and what follows it', () => {
  const tune = T.newTune({ key: 0, measures: 4, tempo: 120 });
  fill(tune, Array(4).fill('F5:48 B4:48 F5:96').join(' '));
  tune.measures.length = 4;
  T.setKey(tune, 2, 'major', 1);
  T.setKey(tune, -1, 'major', 3);
  assert.deepEqual(music(tune), ['F5:48 B4:48 F5:96', 'F#5:48 B4:48 F#5:96', 'F#5:48 B4:48 F#5:96', 'F5:48 Bb4:48 F5:96'], 'the notes read as the key does');
  assert.equal(T.readsAs(tune, { m: 2, i: 0 }, 38), 1);
  // Up a tone, each key by as much.
  assert.equal(T.transpose(tune, 2), true);
  assert.deepEqual(tune.measures.map((M, m) => T.keyName(T.keyAt(tune, m), T.modeAt(tune, m))), ['D major', 'E major', 'E major', 'G major']);
  assert.equal(music(tune)[3], 'G5:48 C5:48 G5:96');
  T.setKey(tune, 2, 'major', 1);
  assert.equal(tune.measures[1].key, undefined, 'the one before it isn’t a change');
  // The tempo counts the beat there is: an eighth is as long in 6/8.
  T.setTime(tune, [6, 8], 2);
  assert.equal(T.tempoAt(tune, 2), 80);
  T.setTempo(tune, 60, 3);
  T.setTempo(tune, 80, 3);
  assert.equal(tune.measures[3].tempo, undefined);
});

test('it’s played in that order, each stretch at its own tempo, in its own time and key', () => {
  const tune = T.newTune({ key: 0, measures: 3, tempo: 120 });
  fill(tune, 'C5:192 D5:192 E5:192');
  tune.measures.length = 3;
  T.setTempo(tune, 60, 1);
  T.setTime(tune, [3, 4], 2);
  // Half as fast from the second measure: times are in the first tempo's quarters.
  let { notes, length, beats } = perform(tune);
  near(notes.map((x) => x.t), [0, 4, 12]);
  near([length], [24], 'the last note is two measures of three');
  near(beats.filter((b) => b.strong).map((b) => b.t), [0, 4, 12, 18]);
  T.setTempo(tune, 180, 2);
  near(perform(tune).notes.map((x) => x.t), [0, 4, 12]);
  near([perform(tune).length], [12 + 6 * 120 / 180]);
  // Back to the start, it's as fast as it was there; the chords go on in the time there is.
  tune.measures[3].jump = 'dc'; tune.measures[0].jump = 'fine';
  T.setChord(tune, { m: 0, t: 0 }, 'C');
  ({ notes, length, beats } = perform(tune));
  const c = notes.filter((x) => x.v === 0 && x.m === 0).map((x) => x.t);
  near(c, [0, 16]);
  near([length], [20]);
  assert.deepEqual(notes.filter((x) => x.v === undefined && x.m === 2 && x.late === 0 && x.midi < 55).length, 1, 'one boom to a measure of three');
  // A trill is on the notes of the key where it is.
  const trill = T.newTune({ key: 0, measures: 2 });
  fill(trill, 'E5:192 E5:192');
  T.setKey(trill, 2, 'major', 1);
  for (const m of [0, 1]) K.mark(trill, { m, i: 0 }, { m, i: 0 }, 'trill-mark');
  assert.deepEqual([0, 1].map((m) => perform(trill).notes.find((x) => x.m === m && x.midi !== 76).midi), [77, 78]);
});

test('words are over the staff they’re put on, and go with their measure', () => {
  const tune = T.newTune({ measures: 3 });
  const left = S.addStaff(tune, 0, { clef: 'bass' }), at = (m, t, v = 0) => ({ m, t, v });
  F.setText(tune, at(1, 96), 'rit.'); F.setText(tune, at(1, 0), 'Swing'); F.setText(tune, at(1, 0, left), 'pizz.');
  assert.deepEqual(tune.measures[1].texts, [{ t: 0, text: 'Swing' }, { t: 0, text: 'pizz.', v: 1 }, { t: 96, text: 'rit.' }]);
  assert.deepEqual([F.textAt(tune, at(1, 0)), F.textAt(tune, at(1, 0, left)), F.textAt(tune, at(1, 48))], ['Swing', 'pizz.', '']);
  const two = S.secondVoice(tune, 0);
  assert.equal(F.textAt(tune, at(1, 96, two)), 'rit.', 'a second voice is on the same staff');
  assert.equal(tune.measures[1].texts[1].v, 2);
  S.letGo(tune, 0);
  T.addMeasure(tune, 0);
  T.resize(tune, 2, 96);
  assert.deepEqual(tune.measures[2].texts.map((x) => x.text), ['Swing', 'pizz.'], 'a shorter measure has no room for the last');
  T.clear(tune, ...T.measureAt(tune, 2));
  assert.deepEqual(tune.measures[2].texts.map((x) => x.text), ['pizz.'], 'only his staff’s');
  S.removeStaff(tune, 1);
  assert.equal(tune.measures[2].texts, undefined);
});

/* ---- In files and links ---- */

/* A tune with something of all of it. */
function shaped() {
  const tune = T.newTune({ title: 'Shape', key: 1, tempo: 112, measures: 10 });
  T.setPickup(tune, 48);
  fill(tune, `B4:48 ${Array(9).fill('G4:48 B4:48 D5:48 G5:48').join(' ')} G5:192`);
  T.setTime(tune, [3, 4], 6);
  T.setTime(tune, [6, 8], 9);
  T.setKey(tune, -3, 'minor', 5);
  T.setKey(tune, 1, 'major', 8);
  T.setTempo(tune, 72, 5);
  T.setTempo(tune, 90, 9);
  T.resize(tune, 3, 240);
  assert.ok(T.split(tune, { m: 4, i: 2 }));
  F.section(tune, 1); F.section(tune, 5); F.nameSection(tune, 9, 'Tag & <out>');
  F.toggle(tune, 2, 'sign', 'segno'); F.toggle(tune, 9, 'sign', 'coda');
  F.toggle(tune, 4, 'jump', 'to'); F.toggle(tune, 8, 'jump', 'ds'); F.toggle(tune, 7, 'jump', 'fine');
  F.toggle(tune, 4, 'dbl'); F.toggle(tune, 8, 'dbl');
  F.setText(tune, { m: 0, t: 0 }, 'Swing it, “easy”'); F.setText(tune, { m: 1, t: 96 }, 'rit. | ~ [x]'); F.setText(tune, { m: 6, t: 48 }, 'a tempo');
  const bass = S.addStaff(tune, 0, { clef: 'bass' });
  fill(T.line(tune, bass), 'G2:192 D3:96', { m: 1, i: 0 });
  F.setText(tune, { m: 1, t: 0, v: bass }, 'pizz.');
  tune.measures.length = T.lastUsed(tune) + 1;
  return tune;
}
const at = station();
const read = (p, xml) => p.evaluate(async (x) => (await import('/notation/read.js')).fromXML(new DOMParser().parseFromString(x, 'application/xml')), xml);
const part = (...bars) => `<score-partwise><part-list><score-part id="P1"><part-name>x</part-name></score-part></part-list><part id="P1">${bars.map((b, k) => `<measure number="${k + 1}">${b}</measure>`).join('')}</part></score-partwise>`;
const words = (text, more = '') => `<direction><direction-type>${text}</direction-type>${more}</direction>`;
const rest = (beats) => `<note><rest/><duration>${beats}</duration></note>`;

test('a file and a link keep the shape of a tune', async () => {
  const p = await at.page(), tune = shaped();
  await p.goto(at.mock.base + '/studio/notation/');
  assert.deepEqual(await read(p, toXML(tune)), { tune, lost: [] });
  assert.deepEqual(await unpack(await pack(tune)), tune);
  // Another program's: words that mean a jump or a sign, a signature for one measure, a change said in the middle.
  const attributes = (x) => `<attributes>${x}</attributes>`, time = (a, b) => `<time><beats>${a}</beats><beat-type>${b}</beat-type></time>`, key = (k) => `<key><fifths>${k}</fifths></key>`;
  const got = await read(p, part(
    attributes(`<divisions>1</divisions>${key(2)}${time(4, 4)}`) + words('<rehearsal>Verse</rehearsal>') + words('<words>Slowly</words><words font-style="italic">, with\n feeling</words>', '<sound tempo="66"/>') + rest(4),
    words('<segno/>') + attributes(time(2, 4)) + rest(2),
    attributes(time(4, 4)) + rest(4) + words('<words>To Coda</words>') + attributes(key(-1)),
    rest(4) + words('<words>D.S. al Coda</words>') + '<barline location="right"><bar-style>light-light</bar-style></barline>',
    words('<coda/>') + attributes(time(3, 4)) + rest(3), rest(3) + words('<words>Fine</words>')));
  assert.deepEqual(got.lost, []);
  assert.deepEqual(got.tune.measures.map(({ ev, chords: c, ...M }) => M), [{ sec: 'Verse', texts: [{ t: 0, text: 'Slowly, with feeling' }] }, { sign: 'segno', len: 96 }, { jump: 'to' }, { key: -1, mode: 'major', jump: 'ds', dbl: true }, { sign: 'coda', time: [3, 4] }, { jump: 'fine' }]);
  assert.equal(got.tune.tempo, 66);
  await at.done(p);
});

const MANY = '|:, 12 :|, 3, |:, :| x3, , 1 :|, 2 :|, 3, |:, 123 :|, 4, |:, 13 :|, 2 :|, 4, |:, :| x9, fine';
test('later endings and repeats played many times: in a link, as ABC, in a file, and from another program’s', async () => {
  const tune = Object.assign(marked(MANY), { key: 0 });
  fill(tune, MANY.split(',').map(() => 'C5:192').join(' '));
  tune.measures.length = MANY.split(',').length;
  assert.deepEqual(await unpack(await pack(tune)), tune);
  const abc = toABC(tune), again = fromABC(abc);
  assert.deepEqual(abc.split('\n').slice(6), ['|:c8 |1,2 c8 :|3 c8 |:: c8 |', 'c8 ::| c8 |1 c8 :|2 c8 :|', '[3 c8 |: c8 |1-3 c8 :|4 c8 ||', '|:c8 |1,3 c8 :|2 c8 :|4 c8 ||', '|::::::::c8 | c8 ::::::::| "^Fine"c8 |]', '']);
  assert.deepEqual([repeats(again.tune), again.lost], [repeats(tune), []]);
  const p = await at.page();
  await p.goto(at.mock.base + '/studio/notation/');
  const xml = toXML(tune);
  assert.match(xml, /<ending number="1, 2, 3" type="start">1.–3.<\/ending>/);
  assert.match(xml, /<repeat direction="backward" times="3"\/>/);
  assert.deepEqual(await read(p, xml), { tune, lost: [] });
  // Said only in words over it, or with more times than there can be.
  const back = (more = '') => `<barline location="right"><repeat direction="backward"${more}/></barline>`, start = '<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>';
  const said = await read(p, part(start + words('<words>Play 3 times</words>') + rest(4) + back(), rest(4) + words('<words>2x</words>') + back(), rest(4) + back(' times="16"'), `<barline location="left"><ending number="10" type="start"/></barline>${rest(4)}`));
  assert.deepEqual(said.tune.measures.map(({ ev, chords: c, ...M }) => M), [{ re: true, x: 3 }, { re: true, texts: [{ t: 144, text: '2x' }] }, { re: true, x: 9 }, {}]);
  assert.deepEqual(said.lost.sort(), ['endings after the ninth', 'repeats played more than nine times']);
  // The site's other pages draw and play the file with the engraver, which goes through it as we do.
  const walk = await p.evaluate(async (x) => {
    const { loadOSMD, parseXML } = await import('/lesson/score.js'), O = await loadOSMD(), box = document.createElement('div');
    document.body.append(box);
    const osmd = new O.OpenSheetMusicDisplay(box, { autoResize: false, backend: 'svg' });
    await osmd.load(parseXML(x));
    osmd.render();
    const it = osmd.Sheet.MusicPartManager.getIterator(), out = [];
    for (; !it.EndReached && out.length < 200; it.moveToNext()) out.push(it.CurrentMeasureIndex);
    return { order: out.join(' '), says: [...box.querySelectorAll('text')].map((t) => t.textContent).filter((t) => /^(\d\.)+(–\d\.)?$/.test(t)) };
  }, xml);
  assert.deepEqual(walk, { order: F.order(tune).join(' '), says: ['1.2.', '3.', '1.', '2.', '3.', '1.–3.', '4.', '1.3.', '2.', '4.'] });
  await at.done(p);
});

/* What shaped() was as a link when a link could first hold all of this. It has to open the same for
   good, as notation-public.test.mjs's first one does. */
const SECOND = 'zjVBBbsIwEPyKNYeeBoghDcQqldoP9JBKPURRFFBILEoIJBRKSMVD2s_xksoGVI5dab1e73hm7AYfUJKooRDkSZmCmNuTCgpuzwWxgpKyT5RQ7oiYQGHsjsiA477r8FCPfY9Ts3DGQ8UXEAlUGEriCRHDe-LZVJ94TTJxJx6Wm_oRUURsDM5jY0Q7A2IBhYUuluuz7rDfRgyHbKydQc9Fa3ksXpq9dC5Drzc63_Gd1jDvDLNDhwi2usiErilOx-80qT5Pxx9jR5phqff7Liht73vEWtddcRBfItxFBuXRPDoRdbool9bzO1TYYA2F1b8i7-Sp-dcSCjrT8-Ka8W1zm0URx2jZYAqFSVJVoNWbbfN89hcXzuAtRhu1vw2nqm';
test('a link with the shape of a tune still opens as it was', async () => {
  assert.deepEqual(await unpack(SECOND), shaped());
});

/* ---- On the page ---- */

/* The middle of some text in the drawing. */
const drawn = async (p, text) => { const b = await p.locator('.ns-paper text', { hasText: new RegExp(`^${text}$`) }).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const shape = (tune) => tune.measures.map(({ sec, sign, jump, dbl, texts }) => [sec, sign, jump, dbl && '||', ...(texts || []).map((x) => `${x.t}"${x.text}"`)].filter(Boolean).join(' ') || '-');

test('how many measures go on a line, and where one starts: kept in a link, and on the lines of the ABC', () => {
  const tune = T.newTune({ measures: 10 });
  fill(tune, Array(10).fill('C5:192').join(' '));
  const lines = (t) => toABC(t).split('\n').map((x) => x.split('c8').length - 1).filter(Boolean);
  assert.deepEqual(lines(tune), [4, 4, 2]);
  tune.measures.length = 10;
  tune.per = 3;
  F.toggle(tune, 4, 'nl');
  assert.deepEqual(lines(tune), [3, 1, 3, 3]);
  assert.deepEqual(fromText(toText(tune)), tune);
  // One that's taken out leaves its line to start with the next; the first measure needs none.
  T.deleteMeasure(tune, 4);
  assert.deepEqual(lines(tune), [3, 1, 3, 2]);
  for (let k = 0; k < 4; k++) T.deleteMeasure(tune, 0);
  assert.deepEqual([tune.measures.length, tune.measures.some((M) => M.nl)], [5, false]);
  // A link from a page that's newer than this one, with more to choose from, has the usual four.
  assert.equal(fromText(JSON.stringify({ ...JSON.parse(toText(tune)), o: 40 })).per, undefined);
});

test('from the keyboard: a section where the next note goes, words over the note he’s on, and typing D.C. al Fine is one', async () => {
  const p = await at.fresh({ viewport: { width: 1280, height: 900 } });
  await type(p, 'm 5 d e f g m a b c d e');
  await p.keyboard.press('w');
  await p.keyboard.type('rit.');
  await p.keyboard.press('Enter');
  await type(p, 'ArrowLeft ArrowLeft w');
  await p.keyboard.type('Fine');
  await p.keyboard.press('Enter');
  assert.deepEqual(shape(await kept(p)).slice(0, 4), ['A', 'B fine ||', '0"rit."', '-']);
  await type(p, 'End w');
  await p.keyboard.type('d.c. al fine');
  await p.keyboard.press('Enter');
  assert.deepEqual(shape(await kept(p)).slice(0, 4), ['A', 'B fine ||', 'dc || 0"rit."', '-']);
  await settled(p);
  // Pressed on the page, a section's letter opens to be called something else, and words to be changed.
  await p.mouse.click(...await drawn(p, 'B'));
  assert.equal(await p.inputValue('.ns-box [aria-label="Section"]'), 'B');
  await p.keyboard.type('Chorus');
  await p.keyboard.press('Enter');
  await settled(p);
  await p.mouse.click(...await drawn(p, 'rit\\.'));
  assert.equal(await p.inputValue('.ns-box [aria-label="Text"]'), 'rit.');
  await p.keyboard.press('Backspace');
  await p.keyboard.press('Enter');
  assert.deepEqual(shape(await kept(p)).slice(0, 4), ['A', 'Chorus fine ||', 'dc ||', '-']);
  await type(p, 'Control+z Control+z');
  assert.deepEqual(shape(await kept(p)).slice(0, 4), ['A', 'B fine ||', 'dc || 0"rit."', '-']);
  await at.done(p);
});

test('the Form row has a third and a fourth ending, and how many times through a repeat goes; the music says so', async () => {
  const p = await at.fresh({ viewport: { width: 1280, height: 900 } }), press = (id) => p.click(`[data-id="${id}"]`), many = p.locator('[aria-label="Times through"]');
  const over = async () => { await settled(p); return (await p.locator('.ns-paper text').allTextContents()).filter((x) => /^(\d\.)+(–\d\.)?$|×/.test(x)); };
  await type(p, '7 c d e f g');
  await p.click('button:text-is("Form")');
  await type(p, 'ArrowLeft ArrowLeft ArrowLeft');
  // On the measure he's just been to, with the first two in the row they were always in.
  await press('end-1');
  await type(p, 'ArrowRight');
  await press('end-2');
  await type(p, 'ArrowRight');
  await press('end-3');
  assert.equal(repeats(await kept(p)), ', , 1 :|, 2 :|, 3, , , ');
  assert.deepEqual([await many.isDisabled(), await p.getAttribute('[data-id="end-3"]', 'aria-pressed'), await over()], [true, 'true', ['1.', '2.', '3.']]);
  // Two for one: that measure's for the first time and the second.
  await type(p, 'ArrowLeft ArrowLeft');
  await press('end-2');
  assert.equal(repeats(await kept(p)), ', , 12 :|, 2 :|, 3, , , ');
  await type(p, 'ArrowRight');
  await press('end-2');
  assert.deepEqual([repeats(await kept(p)), await over()], [', , 12 :|, , 3, , , ', ['1.2.', '3.']]);
  await type(p, 'Control+z Control+z Control+z Control+z Control+z');
  assert.equal(repeats(await kept(p)), ', , , , , , , ');
  // So many times through: more than two are over the repeat, and once is none.
  assert.equal(await many.inputValue(), '1');
  await many.selectOption('3');
  const on = (await kept(p)).measures.findIndex((M) => M.re);
  assert.deepEqual([repeats(await kept(p)).split(', ')[on], await many.inputValue(), await over()], [':| x3', '3', ['3×']]);
  await many.selectOption('2');
  assert.deepEqual([repeats(await kept(p)).split(', ')[on], await p.getAttribute('[data-id="re"]', 'aria-pressed'), await over()], [':|', 'true', []]);
  await many.selectOption('1');
  assert.equal(repeats(await kept(p)), ', , , , , , , ');
  // The keys go on writing: the choice isn't left holding them.
  await type(p, '3');
  assert.equal(await many.inputValue(), '1');
  await at.done(p);
});

test('Start one here, under Measure: the note he’s on starts a measure, and it undoes in one', async () => {
  const p = await at.fresh(), press = async () => { await p.click('summary:text-is("Measure")'); await p.click('button:text-is("Start one here")'); await settled(p); };
  await type(p, '5 g d e f g a b d');
  await type(p, Array(7).fill('ArrowLeft').join(' '));
  await press();
  const now = await kept(p);
  assert.deepEqual([now.pickup, music(now).slice(0, 3)], [48, ['G4:48', 'D4:48 E4:48 F#4:48 G4:48', 'A4:48 B4:48 D5:48 r:48']]);
  assert.equal(await p.inputValue('[aria-label="Pickup"]'), '48');
  await press();
  assert.equal(await p.innerText('.ns [role="status"]'), 'That note starts a measure already');
  await p.keyboard.press('Control+z');
  assert.equal((await kept(p)).pickup, 0);
  await at.done(p);
});

test('on an iPad: the Form row and Marks take turns; signs, a double bar, and another key, time and tempo from where he is', async () => {
  const p = await at.fresh({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true });
  const press = async (...ids) => { for (const id of ids) await p.tap(`[data-id="${id}"]`); }, out = (name) => p.locator(`.ns-tools[aria-label="${name}"]`).isVisible();
  const pressed = async () => p.locator('.ns-tools[aria-label="Form"] [aria-pressed="true"]').evaluateAll((l) => l.map((b) => b.dataset.id).join(' '));
  await p.tap('button:text-is("Marks")');
  await p.tap('button:text-is("Form")');
  assert.deepEqual([await out('Marks'), await out('Form')], [false, true]);
  // In one line, on the page.
  assert.ok(await p.locator('.ns-tools[aria-label="Form"]').evaluate((r) => r.offsetHeight < 60 && r.scrollWidth <= r.clientWidth));
  await press('len-192');
  for (const k of ['D5', 'E5', 'F5', 'G5']) await p.tap(`.ns-piano [aria-label="${k}"]`);
  // What ends a measure goes on the one he just wrote, and what starts one where the next note goes.
  await press('dc', 'section', 'coda');
  assert.equal(await pressed(), 'section coda dc dbl');
  await press('left', 'left', 'to', 'segno', 'segno');
  assert.equal(await pressed(), 'to');
  assert.deepEqual(shape(await kept(p)).slice(0, 6), ['-', '-', 'to', 'dc ||', 'A coda', '-']);
  await press('right', 'ds');
  assert.equal(shape(await kept(p))[3], 'ds ||', 'one or the other');
  // From here on.
  const now = () => p.locator('.ns-here select, .ns-here input').evaluateAll((l) => l.map((x) => x.value));
  const menu = () => p.tap('summary:text-is("From here")');
  await menu();
  assert.deepEqual(await now(), ['2 major', '4/4', '100', 'treble']);
  await p.selectOption('[aria-label="Key from here"]', '-1 major');
  await p.selectOption('[aria-label="Time signature from here"]', '3/4');
  await p.fill('[aria-label="Tempo from here"]', '66');
  await p.press('[aria-label="Tempo from here"]', 'Enter');
  let tune = await kept(p);
  assert.deepEqual(tune.measures.map(({ key, mode, time, tempo }) => ({ key, mode, time, tempo })).filter((x) => x.time), [{ key: -1, mode: 'major', time: [3, 4], tempo: 66 }]);
  assert.deepEqual([tune.time, music(tune).slice(2, 5)], [[4, 4], ['F5:192', 'G5:144~', 'G5:48 r:48 r:48']]);
  // Its row over the music still says how the tune starts, and it says how it goes wherever he is.
  assert.deepEqual(await Promise.all(['Key', 'Time signature', 'Tempo'].map((x) => p.inputValue(`[aria-label="${x}"]`))), ['2 major', '4/4', '100']);
  assert.deepEqual(await now(), ['-1 major', '3/4', '66', 'treble']);
  await press('left');
  assert.deepEqual(await now(), ['2 major', '4/4', '100', 'treble']);
  await press('right', 'right');
  assert.deepEqual(await now(), ['-1 major', '3/4', '66', 'treble']);
  // No tempo, or the key it was, is no change any more; the piano spells as the key there does.
  await press('left');
  await menu();
  await p.fill('[aria-label="Tempo from here"]', '');
  await p.press('[aria-label="Tempo from here"]', 'Enter');
  await p.selectOption('[aria-label="Time signature from here"]', '4/4');
  assert.deepEqual(await now(), ['-1 major', '4/4', '100', 'treble']);
  await p.tap('.ns-piano [aria-label="A4 sharp"]');
  tune = await kept(p);
  assert.equal(music(tune)[3], 'Bb4:192');
  assert.deepEqual(tune.measures.filter((M) => M.time || M.tempo), []);
  // A letter on the page opens with a tap.
  await settled(p);
  await p.touchscreen.tap(...await drawn(p, 'A'));
  assert.equal(await p.inputValue('.ns-box [aria-label="Section"]'), 'A');
  await at.done(p);
});

test('a section starts a line of music, nothing over it is on top of anything else, and a shared tune plays all of it in order', async () => {
  const tune = T.newTune({ title: 'Round', time: [2, 4], tempo: 300, measures: 10 });
  fill(tune, Array(10).fill('D5:48 F#5:48').join(' '));
  tune.measures.length = 10;
  F.section(tune, 0); F.section(tune, 6); F.nameSection(tune, 6, 'Tag');
  F.toggle(tune, 0, 'jump', 'fine'); F.toggle(tune, 9, 'jump', 'dc');
  F.setText(tune, { m: 1, t: 48 }, 'rit.');
  // A coda nobody's sent to yet is one all the same.
  F.toggle(tune, 6, 'sign', 'coda'); T.setTempo(tune, 280, 6); T.setTempo(tune, 300, 8); F.toggle(tune, 8, 'sign', 'segno');
  const p = await at.page({ viewport: { width: 1280, height: 900 } });
  await p.goto(`${at.mock.base}/notation/#t=${await pack(tune)}`);
  await p.waitForSelector('.ns-view[data-drawn]');
  // Four to a line, but the tag has its own: it's measures 1 to 4, 5 and 6, and 7 to 10.
  const lines = await p.evaluate(() => [...document.querySelectorAll('.ns-paper .staffline')].map((l) => l.querySelectorAll('.vf-measure').length));
  assert.deepEqual(lines, [4, 2, 4]);
  const text = await p.locator('.ns-paper text').allTextContents();
  for (const x of ['A', 'Tag', 'Coda', 'Fine', 'D.C. al Fine', 'rit.']) assert.ok(text.includes(x), `${x} in ${text}`);
  assert.ok(!text.includes('To'));
  const over = await p.evaluate(() => [...document.querySelectorAll('.vf-stavetempo')].map((tempo) => {
    const top = tempo.parentNode.querySelector('path').getBoundingClientRect().top;
    const all = [...tempo.parentNode.children].filter((el) => el.matches('.vf-stavetempo, :not(g)') && !(el.matches('text') && el.previousElementSibling.previousElementSibling.matches('rect'))).map((el) => el.getBoundingClientRect()).filter((r) => r.width && r.bottom < top);
    return [all.length, all.filter((a, k) => all.some((b, j) => j > k && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)).length];
  }));
  assert.deepEqual(over, [[3, 0], [4, 0], [2, 0]], 'how many things are over a measure with a tempo, and how many are on another');
  // The band goes along it, and back to the first measure, where it ends.
  await p.evaluate(() => {
    window.went = [];
    const now = document.querySelector('.ns-now');
    new MutationObserver(() => { const at = `${Math.round(parseFloat(now.style.left))},${Math.round(parseFloat(now.style.top))}`; if (!now.hidden && window.went.at(-1) !== at) window.went.push(at); }).observe(now, { attributes: true });
  });
  await p.click('.ns-play');
  await p.waitForFunction(() => window.went.length && document.querySelector('.ns-play').textContent === 'Play', null, { timeout: 20000 });
  const went = await p.evaluate(() => window.went);
  assert.equal(went.length, 22);
  assert.deepEqual(went.slice(20), went.slice(0, 2));
  await at.done(p);
});

test('a tune can start with a triplet, or a section can: its name and the tempo are clear of the bracket, by the first note', async () => {
  const tune = T.newTune({ title: 'Triplets', measures: 6 });
  for (const m of [0, 2, 4]) { T.triplet(tune, { m, i: 0 }, 24); fill(tune, 'G4:24 A4:24 G4:24 D5:48 B4:48 G4:48', { m, i: 0 }); }
  F.section(tune, 0); F.section(tune, 4);
  T.setTempo(tune, 120, 2); T.setTempo(tune, 90, 4);
  const p = await at.page();
  await p.goto(`${at.mock.base}/notation/#t=${await pack(tune)}`);
  await p.waitForSelector('.ns-view[data-drawn]');
  assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.vf-stavetempo')].map((tempo) => {
    const box = (el) => el.getBoundingClientRect(), a = box(tempo), bracket = [...tempo.parentNode.querySelectorAll('.vf-stavenote ~ rect')].map(box), second = box(tempo.parentNode.querySelectorAll('.vf-stavenote')[1]);
    return [bracket.length, bracket.some((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom), a.left < second.left];
  })), [[4, false, true], [4, false, true], [4, false, true]]);
  assert.deepEqual((await p.locator('.ns-paper text').allTextContents()).filter((x) => /^[AB]$/.test(x)), ['A', 'B']);
  await at.done(p);
});

test('a key signature is drawn in every mode, at the start of each line and where it changes', async () => {
  const p = await at.page();
  let major = null;
  for (const mode of Object.keys(T.MODES)) {
    const tune = T.newTune({ title: mode, key: 2, mode, measures: 8 });
    fill(tune, Array(8).fill('D5:96 A4:96').join(' '));
    T.setKey(tune, -1, mode, 2);
    T.setKey(tune, 3, mode, 4);
    await p.goto(`${at.mock.base}/notation/#t=${await pack(tune)}`);
    await p.waitForFunction((x) => document.querySelector('.ns-view[data-drawn] h1')?.textContent === x, mode);
    const drawn = await p.evaluate(() => [...document.querySelectorAll('.ns-paper .vf-keysignature')].map((k) => k.children.length));
    major = major || drawn;                                // two sharps, then naturals and a flat, then a natural and three sharps
    assert.deepEqual([drawn[0], drawn.length > 2, drawn], [2, true, major], mode);
  }
  await at.done(p);
});

/* How many measures there are on each line of the first staff. */
const perLine = (p) => p.evaluate(() => { const at = new Map(); for (const el of document.querySelectorAll('.ns-paper .staffline')) at.set(el, el.querySelectorAll('.vf-measure').length); return [...at.values()].join(' '); });

test('Enter starts a line where the next note goes; the View menu has how many measures go on one, and so has a shared tune’s', async () => {
  const p = await at.fresh({ viewport: { width: 1180, height: 820 } });
  await type(p, '6 ' + Array(16).fill('D').join(' '));
  await settled(p);
  assert.equal(await perLine(p), '4 4 1', 'and an empty one to write in');
  const newLine = p.locator('button[data-id="line"]');
  await p.click('button:text-is("Form")');
  // The button lets go of the keyboard a moment after it's clicked.
  await p.waitForFunction(() => document.activeElement === document.body);
  await type(p, 'Home');
  assert.equal(await newLine.isDisabled(), true, 'the first line starts there anyway');
  await type(p, 'Enter Control+ArrowRight Control+ArrowRight Enter');
  await settled(p);
  assert.deepEqual([await perLine(p), await newLine.getAttribute('aria-pressed')], ['2 4 3', 'true']);
  await p.click('summary:text-is("View")');
  await p.selectOption('[aria-label="Measures on a line"]', '6');
  await settled(p);
  assert.equal(await perLine(p), '2 6 1');
  const tune = await kept(p);
  assert.deepEqual([tune.per, tune.measures.findIndex((M) => M.nl)], [6, 2]);
  // A file keeps them. Another program's says where all its lines are, and those are only how it came out.
  const back = (xml) => p.evaluate(async (xml) => { const { fromXML } = await import('/notation/read.js'), { tune } = fromXML(new DOMParser().parseFromString(xml, 'application/xml')); return [tune.per, tune.measures.flatMap((M, m) => (M.nl ? m : []))]; }, xml);
  assert.deepEqual(await back(toXML(tune)), [6, [2]]);
  assert.deepEqual(await back(toXML(tune).replace('<software>Notation Station', '<software>Another').replace(/<misc.*misc[^>]*>/, '')), [undefined, []]);
  await p.selectOption('[aria-label="Measures on a line"]', '4');
  await p.keyboard.press('Escape');
  await type(p, 'Enter');
  await settled(p);
  const now = await kept(p);
  assert.deepEqual([await perLine(p), now.per, now.measures.some((M) => M.nl)], ['4 4 1', undefined, false]);
  await at.done(p);

  const q = await at.page({ viewport: { width: 1180, height: 820 } });
  await q.goto(`${at.mock.base}/notation/#t=${await pack(tune)}`);
  await q.waitForSelector('.ns-view[data-drawn]');
  assert.equal(await perLine(q), '2 6');
  await q.click('summary:text-is("View")');
  await q.selectOption('[aria-label="Measures on a line"]', '3');
  await q.waitForFunction(() => document.querySelectorAll('.ns-paper .staffline').length === 3);
  assert.equal(await perLine(q), '2 3 3');
  // On a phone, half as many.
  await q.selectOption('[aria-label="Measures on a line"]', '8');
  await q.waitForFunction(() => document.querySelectorAll('.ns-paper .staffline').length === 2);
  await q.setViewportSize({ width: 390, height: 800 });
  await q.waitForFunction(() => document.querySelectorAll('.ns-paper .staffline').length > 2);
  assert.equal(await perLine(q), '2 4 2');
  await at.done(q);
});
