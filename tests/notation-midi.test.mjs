/* MIDI files in Notation Station: a tune as one, and one as a tune (midifile.js, and smf.js for the bytes), those
   other programs make and ones played by hand; then opened and downloaded on the page. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as T from '../notation/tune.js';
import * as S from '../notation/staves.js';
import { KIT } from '../notation/sounds.js';
import { fromABC } from '../notation/abc.js';
import { fromMidi, toMidi, midiParts } from '../notation/midifile.js';
import { readMidi, writeMidi, saying } from '../notation/smf.js';
import { music, n, station } from './notation-page.mjs';

const abc = (text) => fromABC(`X:1\n${text}`).tune;
/* The tune in a file, with nothing left out. */
function read(bytes) {
  const { tune, lost } = fromMidi(bytes);
  assert.deepEqual(lost, []);
  return tune;
}
/* Each of a tune's lines, as music() has them; and one of them written, 'C3+G3:192 r:48'. */
const lines = (tune) => T.every(tune).map(music);
function put(tune, v, text) {
  let pos = { m: 0, i: 0 };
  for (const w of text.split(' ')) { const [p, len] = w.split(':'); pos = T.write(T.line(tune, v), pos, { ...T.valueOf(Number(len)), p: p === 'r' ? [] : p.split('+').map(n) }).next; }
}
/* A track's notes: 'when-end:key', in quarter notes. */
const keys = ({ notes }, per = 480) => notes.map((x) => `${+(x.t / per).toFixed(2)}-${+(x.end / per).toFixed(2)}:${x.key}`).join(' ');

/* A file such as some other program's: heard(when, how long, key) in quarter notes, for each track. */
const PER = 96, tempo = (q) => { const us = Math.round(60e6 / q); return saying(0x51, [us >> 16, (us >> 8) & 255, us & 255]); }, time = (n, d) => saying(0x58, [n, Math.log2(d), 24, 8]);
const heard = (list, ch = 0) => list.flatMap(([t, long, key]) => [[Math.round(t * PER), [0x90 | ch, key, 80]], [Math.round((t + long) * PER), [0x80 | ch, key, 0]]]);
const file = (head, ...tracks) => writeMidi(PER, [head, ...tracks]);
/* A tempo that changes in every measure. */
const slower = Array.from({ length: 12 }, (_, k) => [k * 4 * PER, tempo(120 - 8 * k)]);
/* Notes one after another from a time: 'key:how long', in quarter notes, 0 being a rest. */
const run = (text, t = 0) => text.split(' ').flatMap((w) => { const [key, long] = w.split(':').map(Number), at = t; t += long; return key ? [[at, long, key]] : []; });

/* ---- Out ---- */

test('a tune as a MIDI file is what it says and what it plays: its name, key, time and tempo, then a track for each staff', () => {
  const tune = abc('T:Two of Them\nM:3/4\nL:1/4\nQ:1/4=96\nK:Dm\nD|"Dm"F2A|"A7"^c3|');
  S.addStaff(tune, 0, { clef: 'bass' });
  S.nameStaff(tune, 0, 'Tune');
  S.setSound(tune, 1, { sound: 'cello', level: 50 });
  put(tune, 1, 'r:48 D3:144');
  const bytes = toMidi(tune), got = readMidi(bytes);
  assert.deepEqual([[...bytes.slice(0, 14)], bytes.length], [[77, 84, 104, 100, 0, 0, 0, 6, 0, 1, 0, 4, 1, 224], bytes.length]);
  assert.deepEqual(got.tempos.map((x) => [x.t, Math.round(x.q)]), [[0, 96]]);
  assert.deepEqual([got.times, got.keys], [[{ t: 0, time: [1, 4] }, { t: 480, time: [3, 4] }], [{ t: 0, key: -1, mode: 'minor' }]]);
  assert.deepEqual(got.tracks.map((x) => [x.name, [...x.sounds], [...x.loud]]), [['Two of Them', [], []], ['Tune', [[0, 0]], [[0, 102]]], ['Cello', [[1, 42]], [[1, 64]]], ['Chords', [[2, 24]], [[2, 102]]]]);
  assert.equal(keys(got.tracks[1]), '0-0.96:62 1-2.92:65 3-3.96:69 4-6.88:73');
  assert.equal(keys(got.tracks[2]), '1-3.88:50');
});

test('it goes as it’s played: repeats and endings taken, and eighths swung', () => {
  const tune = abc('M:2/4\nL:1/8\nK:C\n|:c2d2|1 e4:|2 g4|]');
  assert.equal(readMidi(toMidi(tune)).tracks[1].notes.map((x) => `${x.t / 480}:${x.key}`).join(' '), '0:72 1:74 2:76 4:72 5:74 6:79');
  const swung = Object.assign(abc('M:2/4\nL:1/8\nK:C\ncdec|g4|]'), { swing: 2 });
  assert.equal(readMidi(toMidi(swung)).tracks[1].notes.map((x) => x.t).join(' '), '0 320 480 800 960');
});

test('a round has a track for each voice', () => {
  const tune = Object.assign(abc('T:Round\nM:4/4\nL:1/4\nK:F\nFGAF|ABc2|]'), { round: { n: 2, by: 1, times: 1 } });
  const [, a, b, ...more] = readMidi(toMidi(tune)).tracks, at = (x) => x.notes.map((y) => `${y.t / 480}:${y.key}`).join(' ');
  assert.deepEqual([a.name, at(a), b.name, at(b), more.length], ['Piano 1', '0:65 1:67 2:69 3:65 4:69 5:70 6:72', 'Piano 2', '4:65 5:67 6:69 7:65 8:69 9:70 10:72', 0]);
});

/* ---- And back ---- */

test('a tune that’s been out comes back as it was written', () => {
  for (const text of ['T:Pickup, dots and triplets\nM:4/4\nL:1/8\nQ:1/4=96\nK:G\nD2|G2BG dGBd|(3efg d>B A2-A/B/c/^c/|d4 z2 ^de|e2=f2 g4|{B}G8|',
    'T:Jig\nM:6/8\nL:1/8\nQ:3/8=110\nK:Em\nB|e3 ^d3|efg fed|B3-Bc^c|d2z e3|', 'T:In three flats\nM:3/4\nL:1/4\nQ:1/4=80\nK:Eb\nEGB|=B2c|_d2c|e3|', 'T:A minor one\nM:2/4\nL:1/8\nQ:1/4=120\nK:Am\nABcd|e^ga2|=gfed|^cd2B|A4|']) {
    const tune = abc(text), back = read(toMidi(tune));
    assert.deepEqual(music(back), music(tune), text);
    assert.deepEqual([back.title, back.key, back.mode, back.time, back.tempo, back.pickup], [tune.title, tune.key, tune.mode, tune.time, tune.tempo, tune.pickup]);
    assert.deepEqual(back.measures.map((M) => M.ev.map((e) => e.grace)), tune.measures.map((M) => M.ev.map((e) => e.grace)));
  }
});

test('changes of key, time and tempo come back where they were, and what was swung is even again', () => {
  const back = read(toMidi(abc('M:4/4\nL:1/8\nQ:1/4=100\nK:D\nA2|d2f2 a2f2|[M:3/4][K:G]g2b2g2|[Q:1/4=60]d6|[M:4/4]g8|G8|]')));
  assert.deepEqual(music(back), ['A4:48', 'D5:48 F#5:48 A5:48 F#5:48', 'G5:48 B5:48 G5:48', 'D5:144', 'G5:192', 'G4:192']);
  assert.deepEqual([0, 1, 2, 3, 4].map((m) => [T.timeAt(back, m).join('/'), T.keyAt(back, m), T.tempoAt(back, m)]), [['4/4', 2, 100], ['4/4', 2, 100], ['3/4', 1, 100], ['3/4', 1, 60], ['4/4', 1, 60]]);
  for (const swing of [1, 2]) {
    const tune = Object.assign(abc('M:4/4\nL:1/8\nK:C\nceg2 agec|d2ef g4|agfe dcBc|c8|'), { swing }), even = read(toMidi(tune));
    assert.deepEqual([even.swing, music(even)], [swing, music(tune)]);
  }
});

test('a piano’s two staves, and two voices on one, come back as they were', () => {
  const tune = abc('T:Both Hands\nM:4/4\nL:1/4\nK:C\ncdec|g4|');
  S.addStaff(tune, 0, { clef: 'bass', brace: true });
  put(tune, 1, 'C3+G3:192 G2+D3:192');
  const back = read(toMidi(tune));
  assert.deepEqual([S.staves(back).map((s) => s.clef), lines(back)], [['treble', 'bass'], [['C5:48 D5:48 E5:48 C5:48', 'G5:192'], ['C3+G3:192', 'G2+D3:192']]]);
  const two = abc('T:Two Voices\nM:4/4\nL:1/4\nK:C\ngagf|e4|'), v = S.secondVoice(two, 0);
  put(two, v, 'C5:192 C5:192');
  const got = read(toMidi(two));
  assert.deepEqual([S.staves(got).length, lines(got)], [1, [['G5:48 A5:48 G5:48 F5:48', 'C5+E5:192'], ['C5:192', 'r:192']]]);
});

test('rhythms and drums go on the drums’ channel, and come back as drums', () => {
  const tune = S.newRhythm();
  let pos = { m: 0, i: 0 };
  for (const len of [48, 24, 24, 96]) pos = T.write(tune, pos, { ...T.valueOf(len), p: [{ n: 34, a: 0 }] }).next;
  const { tracks: [, tapped] } = readMidi(toMidi(tune)), back = read(toMidi(tune));
  assert.deepEqual([tapped.name, [...new Set(tapped.notes.map((x) => `${x.ch}:${x.key}`))]], ['Rhythm', ['9:75']]);
  assert.deepEqual([S.staves(back)[0].rhythm, back.measures[0].ev.map((e) => e.len)], [true, [48, 24, 24, 96]]);

  const drums = T.newTune({ key: 0, measures: 1 }), kick = KIT.find((x) => x.name === 'Bass drum'), snare = KIT.find((x) => x.name === 'Snare');
  T.setClef(drums, 'drums');
  pos = { m: 0, i: 0 };
  for (const { n, a } of [kick, snare, kick, snare]) pos = T.write(drums, pos, { ...T.valueOf(48), p: [{ n, a }] }).next;
  const played = read(toMidi(drums));
  assert.deepEqual([S.staves(played)[0].clef, played.measures[0].ev.map((e) => e.p[0].n)], ['drums', [kick, snare, kick, snare].map((x) => x.n)]);
});

/* ---- From other programs ---- */

test('what a file doesn’t say is worked out: the pickup, the key, the clef, and what each note’s called', () => {
  // Nothing for three beats, then up to the barline.
  const got = read(file([[0, time(4, 4)], [0, tempo(112)]], heard(run('50:1 55:1 59:.5 60:.5 62:1 62:1 64:1 60:1 64:1 66:1 67:2 54:1 55:2', 3))));
  assert.deepEqual([got.pickup, got.time, got.tempo, got.key, got.mode, S.staves(got)[0].clef], [48, [4, 4], 112, 1, 'major', 'bass']);
  assert.deepEqual(music(got), ['D3:48', 'G3:48 B3:24 C4:24 D4:48 D4:48', 'E4:48 C4:48 E4:48 F#4:48', 'G4:96 F#3:48 G3:48~', 'G3:48 r:48 r:96']);
  // In C: up by sharps, down by flats, and by the chord that's under it.
  const named = (text, more = []) => music(read(file([[0, time(4, 4)]], heard([...run(text), ...more])))).join(' | ').replaceAll(':48', '');
  assert.equal(named('72:1 73:1 74:1 76:1 77:1 78:1 79:1 72:1 79:4'), 'C5 C#5 D5 E5 | F5 F#5 G5 C5 | G5:192');
  assert.equal(named('72:1 71:1 70:1 69:1 72:1 69:1 67:1 65:1 64:4'), 'C5 B4 Bb4 A4 | C5 A4 G4 F4 | E4:192');
  assert.equal(named('63:4', [[0, 4, 64], [0, 4, 67]]), 'D#4+E4+G4:192', 'two that would be on one line');
});

test('a piano on two tracks is one part with two staves, and one that’s all on one track is shared between two hands', () => {
  const right = run('72:1 74:1 76:1 72:1 79:4'), left = run('48:2 52:2 43:4'), named = (name, list) => [[0, saying(0x03, name)], ...heard(list)];
  const want = [['C5:48 D5:48 E5:48 C5:48', 'G5:192'], ['C3:96 E3:96', 'G2:192']];
  for (const got of [read(file([[0, time(4, 4)]], named('Piano RH', right), named('Piano LH', left))), read(file([[0, time(4, 4)]], heard([...right, ...left])))]) {
    assert.deepEqual([S.staves(got).length, S.staves(got).map((s) => s.clef), lines(got)], [2, ['treble', 'bass'], want]);
    assert.ok(got.lines[0].brace);
  }
  const choir = read(file([[0, time(4, 4)]], named('Soprano', right), named('Bass', left)));
  assert.deepEqual(S.staves(choir).map((s) => [s.name, !!s.brace]), [['Soprano', false], ['Bass', false]]);
});

test('notes let go of early are written whole, short ones are staccato, and a rest is still a rest', () => {
  const early = run('72:1 74:.5 76:.5 77:1.5 79:.5 76:2 0:1 72:1').map(([t, long, key]) => [t, long * 0.88, key]);
  assert.deepEqual(music(read(file([[0, time(4, 4)]], heard(early)))), ['C5:48 D5:24 E5:24 F5:72 G5:24', 'E5:96 r:48 C5:48']);
  const short = read(file([[0, time(2, 4)]], heard([...run('72:.5 74:.5 76:1').map(([t, long, key], k) => [t, k === 1 ? 0.25 : long, key]), ...run('77:.5 76:.5 74:1 72:2', 2)])));
  assert.deepEqual([music(short), short.measures[0].ev.map((e) => e.marks)], [['C5:24 D5:24 E5:48', 'F5:24 E5:24 D5:48', 'C5:96'], [undefined, ['staccato'], undefined]]);
});

test('fingers that let go a little after the next note don’t make a second voice, and a note that’s held does', () => {
  const tune = run(Array(3).fill('72:1 74:.5 76:.5 77:1 79:1').join(' ')), late = tune.map(([t, long, key], k) => [t, long + (k % 3 ? 0.1 : 0.05), key]);
  assert.deepEqual(lines(read(file([[0, time(3, 4)]], heard(late)))), [['C5:48 D5:24 E5:24 F5:48', 'G5:48 C5:48 D5:24 E5:24', 'F5:48 G5:48 C5:48', 'D5:24 E5:24 F5:48 G5:48']]);
  const held = read(file([[0, time(4, 4)]], heard([...run('79:1 77:1 76:1 74:1 72:4'), [0, 4, 60], [4, 4, 64]])));
  assert.deepEqual(lines(held), [['G5:48 F5:48 E5:48 D5:48', 'E4+C5:192'], ['C4:192', 'r:192']]);
});

test('played by hand to a click, it’s written as it was meant; with no click, it says so', () => {
  // The same wobble every time: up to 25 thousandths of a second either way, and lengths that are anyone's guess.
  let x = 7;
  const chance = () => { x = (x * 16807) % 2147483647; return x / 2147483647; };
  const wobbly = (list, by) => list.map(([t, long, key]) => [Math.max(0, t + (chance() - 0.5) * 2 * by), long * (0.6 + 0.35 * chance()), key]);
  const tunes = { '67:1 71:.5 74:.5 79:1 74:1 76:.75 74:.25 72:.5 71:.5 69:2 67:1.5 69:.5 71:1 67:1 67:4': ['G4:48 B4:24 D5:24 G5:48 D5:48', 'E5:36 D5:12 C5:24 B4:24 A4:96', 'G4:72 A4:24 B4:48 G4:48', 'G4:192'],
    '67:.3333 71:.3333 74:.3334 79:1 78:.5 76:.5 74:1 72:.25 71:.25 69:.25 67:.25 66:1 67:2': ['G4:163 B4:163 D5:163 G5:48 F#5:24 E5:24 D5:48', 'C5:12 B4:12 A4:12 G4:12 F#4:48 G4:96'] };
  for (const [text, want] of Object.entries(tunes)) assert.deepEqual(music(read(file([[0, time(4, 4)], [0, tempo(100)], [0, saying(0x59, [1, 0])]], heard(wobbly(run(text), 0.04))))), want);
  // At its own speed, which isn't the file's.
  const loose = run(Array(4).fill('67:1 71:.5 74:.5 79:1 74:1 76:.75 74:.25 72:.5 71:.5 69:2').join(' ')).map(([t, long, key]) => [t * 1.283 + 0.21 * Math.sin(t), long * 1.1, key]);
  assert.deepEqual(fromMidi(file([], heard(loose))).lost, ['its exact rhythms, as it wasn’t played to a click']);
});

test('swing that’s played is written even, and named', () => {
  const swung = run('72:.667 74:.333 76:.667 77:.333 79:.667 76:.333 72:1 74:.667 76:.333 77:.667 74:.333 72:2'), got = read(file([[0, time(4, 4)]], heard(swung)));
  assert.deepEqual([got.swing, music(got)], [2, ['C5:24 D5:24 E5:24 F5:24 G5:24 E5:24 C5:48', 'D5:24 E5:24 F5:24 D5:24 C5:96']]);
});

test('words to sing go under their notes, with the hyphens a word has', () => {
  const said = ['Twin-', 'kle', ' twin-', 'kle', ' lit-', 'tle', ' star'], notes = run('72:1 72:1 79:1 79:1 81:1 81:1 79:2');
  const got = read(file([[0, time(4, 4)]], [...notes.map(([t], k) => [t * PER, saying(0x05, said[k])]), ...heard(notes)]));
  assert.deepEqual(got.measures.flatMap((M) => M.ev).map((e) => e.ly[0].t + (e.ly[0].to || '')), ['Twin-', 'kle', 'twin-', 'kle', 'lit-', 'tle', 'star']);
});

test('a bass is in its own clef, an octave down', () => {
  const bass = read(file([[0, time(4, 4)]], [[0, [0xC0, 32]], ...heard(run('28:2 33:2 35:4'))]));
  assert.deepEqual([bass.clef, bass.sound, music(bass)], ['bass8', 'bass-pizz', ['E1:96 A1:96', 'B1:192']]);
});

test('what can’t be kept is said: a tempo that never settles, and staves after the eighth', () => {
  const slowing = fromMidi(file([[0, time(4, 4)], ...slower], heard(run(Array(12).fill('72:4').join(' ')))));
  assert.deepEqual([slowing.lost, slowing.tune.tempo, slowing.tune.measures.some((M) => M.tempo)], [['changes of tempo'], 120, false]);
  const many = fromMidi(file([[0, time(4, 4)]], ...Array.from({ length: 10 }, (_, k) => heard(run(`${60 + k}:4`), k < 9 ? k : k + 1))));
  assert.deepEqual([S.staves(many.tune).length, many.lost], [8, ['the staves after the eighth']]);
});

test('its parts are named and in words, drums on several tracks are one, and so are an instrument’s channels', () => {
  const named = (name, ...list) => [...(name ? [[0, saying(0x03, name)]] : []), ...list.flat()], on = (ch, program, text) => [[0, [0xC0 | ch, program]], ...heard(run(text), ch)];
  const band = file([[0, saying(0x03, 'Our Song')], [0, time(4, 4)]], named('Lead_1', on(0, 73, '72:4')), named('Gtr', on(1, 25, '52:4'), on(2, 25, '59:4')), named('Kick', heard(run('36:4'), 9)), named('Snare', heard(run('0:1 38:3'), 9)), named('Track 6', on(3, 0, '60:2 64:2')));
  assert.deepEqual(midiParts(band).map((x) => `${x.name}: ${x.sound}`), ['Lead_1: Flute', 'Gtr: Guitar', 'Drums: Drums', 'Piano: Piano']);
  const all = read(band), some = fromMidi(band, [1, 3]).tune;
  assert.deepEqual([all.title, S.staves(all).map((s) => `${s.name}: ${s.clef}`), T.evOf(all.measures[0], 2).map((e) => e.p.length)], ['Our Song', ['Lead_1: treble', 'Gtr: treble8', 'Drums: drums', 'Piano: treble'], [1, 1]]);
  assert.deepEqual([some.title, S.staves(some).map((s) => s.name), lines(some)], ['Our Song', ['Gtr', 'Piano'], [['E3+B3:192'], ['C4:96 E4:96']]]);
  // One track with everybody on it is called what the tune is, and one with only a tune on it is too, unless that's who plays.
  const one = read(writeMidi(PER, [named('Our Song', [[0, time(4, 4)]], on(0, 73, '72:4'), on(1, 32, '36:4'))]));
  assert.deepEqual([one.title, S.staves(one).map((s) => s.name)], ['Our Song', ['Flute', 'Bass']]);
  assert.deepEqual(['Soldier’s Joy', 'Fiddle'].map((name) => read(writeMidi(PER, [named(name, on(0, 40, '72:4'))])).title), ['Soldier’s Joy', '']);
  // A karaoke file says what it's called in its words.
  const kar = file([[0, saying(0x03, 'Soft karaoke')], [0, saying(0x01, '@KMIDI KARAOKE FILE')], [0, saying(0x01, '@TSkip to My Lou')], [0, saying(0x01, '@TTraditional')]], heard(run('72:4')));
  assert.equal(read(kar).title, 'Skip to My Lou');
});

test('a file with something odd in it still opens: a tempo of nothing, a key there isn’t, one beat in every measure, a note a week later', () => {
  const tune = heard(run('72:1 74:1 76:1 77:1 79:4'));
  const odd = read(file([[0, saying(0x51, [0, 0, 0])], [0, saying(0x59, [9, 0])], [0, time(1, 4)]], tune));
  assert.deepEqual([odd.tempo, odd.key, odd.time, music(odd)], [120, 0, [4, 4], ['C5:48 D5:48 E5:48 F5:48', 'G5:192']]);
  const long = fromMidi(file([[0, time(4, 4)]], tune, heard([[9e5, 4, 60]], 1)));
  assert.deepEqual([long.lost, long.tune.measures.length, music(long.tune).slice(0, 2)], [['everything after measure 2,000'], 2, music(odd)]);
  // It's from the first note, so one that starts late has all of its measures.
  assert.deepEqual(music(read(file([[0, time(4, 4)]], tune.map(([t, e]) => [t + 9e5 * PER / 4, e])))), music(odd));
  // A track is read as far as it makes sense.
  const bytes = file([[0, time(4, 4)]], tune), at = bytes.length - 14;
  bytes[at] = 0xF4;
  assert.ok(music(read(bytes))[0].startsWith('C5:48 D5:48 E5:48'));
});

test('the bytes: a status that goes on, a note struck again while it’s held, old text, and a wrapper round it all', () => {
  const raw = (...data) => { const long = data.length + 4; return new Uint8Array([77, 84, 104, 100, 0, 0, 0, 6, 0, 0, 0, 1, 0, 96, 77, 84, 114, 107, 0, 0, long >> 8, long & 255, ...data, 0, 0xFF, 0x2F, 0]); };
  // One status for four notes, each off as a note on with no loudness; then a system message, and a controller.
  const kept = raw(0, 0x90, 60, 80, 96, 60, 0, 0, 62, 80, 96, 62, 0, 0, 0xF0, 3, 1, 2, 0xF7, 0, 0xB0, 64, 127, 0, 0x90, 64, 80, 129, 64, 64, 0);
  assert.equal(keys(readMidi(kept).tracks[0], 96), '0-1:60 1-2:62 2-4:64');
  const again = raw(0, 0x90, 60, 80, 48, 60, 90, 48, 60, 0, 48, 60, 0);
  assert.equal(keys(readMidi(again).tracks[0], 96), '0-1.5:60 0.5-1:60');
  const name = (bytes) => readMidi(raw(0, 0xFF, 3, bytes.length, ...bytes)).tracks[0].name;
  assert.deepEqual([name([0x43, 0x61, 0x66, 0xE9]), name([0x43, 0x61, 0x66, 0xC3, 0xA9]), name([0x83, 0x73, 0x83, 0x41, 0x83, 0x6D])], ['Café', 'Café', 'ピアノ']);
  assert.equal(readMidi(new Uint8Array([82, 73, 70, 70, 9, 9, 9, 9, 82, 77, 73, 68, ...kept])).tracks.length, 1);
});

test('something that isn’t a MIDI file, or has no music in it, says so; one that’s been cut short opens with what’s there', () => {
  assert.throws(() => fromMidi(new Uint8Array()), /^Error: It isn’t a MIDI file$/);
  assert.throws(() => fromMidi(new TextEncoder().encode('X:1\nK:C\nCDEF|')), /^Error: It isn’t a MIDI file$/);
  assert.throws(() => fromMidi(file([[0, time(4, 4)]])), /^Error: There’s no music in that file$/);
  const whole = file([[0, time(4, 4)]], heard(run('72:1 74:1 76:1 77:1 79:4')));
  for (let k = whole.length; k > 14; k--) { try { assert.ok(fromMidi(whole.slice(0, k)).tune.measures.length < 3); } catch (e) { assert.equal(e.message, 'There’s no music in that file', `cut to ${k}`); } }
});

/* ---- On the page ---- */

const at = station();

const opens = (p, name, buffer) => p.setInputFiles('input[type=file]', { name, mimeType: 'audio/midi', buffer: Buffer.from(buffer) });
const list = async () => { const p = await at.page(); await p.goto(at.mock.base + '/notation/#tunes'); await p.waitForSelector('.tiles'); return p; };
const mine = async (p) => { await p.waitForTimeout(600); return p.evaluate(async () => { const { store } = await import('/notation/store.js'); return (await store('mwm-tunes').all()).map((r) => r.tune); }); };

test('a MIDI file opens from the list, says what it left out, and Share downloads one', async () => {
  const p = await list();
  await opens(p, 'notes.mid', new TextEncoder().encode('Not music'));
  await p.waitForFunction(() => document.querySelector('.news').textContent);
  assert.equal(await p.innerText('.news'), 'Couldn’t open notes.mid. It isn’t a MIDI file.');
  await opens(p, 'Low_One.mid', file([[0, time(4, 4)], ...slower], [[0, [0xC0, 32]], ...heard(run('28:2 33:2 35:4 28:40'))]));
  await p.waitForSelector('.ns[data-drawn]');
  assert.equal(await p.inputValue('.ns-title'), 'Low One', 'by the file’s name, when it has none of its own');
  assert.match(await p.innerText('body'), /Opened a copy without changes of tempo/);
  await p.click('button:text-is("Share")');
  const [saved] = await Promise.all([p.waitForEvent('download'), p.click('.ns-share button:text-is("MIDI")')]);
  assert.equal(saved.suggestedFilename(), 'Low One.mid');
  const back = fromMidi(new Uint8Array(await readFile(await saved.path()))).tune;
  assert.deepEqual([back.title, back.clef, music(back).slice(0, 2)], ['Low One', 'bass8', ['E1:96 A1:96', 'B1:192']]);
  await at.done(p);
});

test('a band’s file asks which parts to open, and each can be heard first', async () => {
  const band = file([[0, saying(0x03, 'Our Song')], [0, time(4, 4)]], ...[['Singer', 73, 0, '72:1 74:1 76:2'], ['Piano', 0, 1, '60:4'], ['', 33, 2, '28:4']].map(([name, program, ch, text]) => [[0, saying(0x03, name)], [0, [0xC0 | ch, program]], ...heard(run(text), ch)]));
  const p = await list(), rows = () => p.$$eval('.ns-part', (all) => all.map((x) => `${x.innerText.trim().replace(/\s+/g, ' ')}${x.lastChild.ariaPressed === 'true' ? ' *' : ''}`)), open = () => p.innerText('.ns-pick .primary');
  await opens(p, 'song.mid', band);
  await p.waitForSelector('.ns-part');
  assert.deepEqual([await rows(), await open()], [['Singer Flute', 'Piano', 'Electric bass'], 'Open all 3']);
  // One is heard at a time, till it's pressed again or it's over.
  const heardNow = () => p.$$eval('.ns-hear[aria-pressed="true"]', (all) => all.map((x) => x.ariaLabel));
  await p.click('[aria-label="Hear Singer"]');
  assert.deepEqual(await heardNow(), ['Hear Singer']);
  await p.click('[aria-label="Hear Piano"]');
  assert.deepEqual(await heardNow(), ['Hear Piano']);
  await p.click('[aria-label="Hear Piano"]');
  assert.deepEqual(await heardNow(), []);
  await p.click('.ns-part >> text="Electric bass"');
  await p.click('.ns-part >> text="Singer"');
  assert.deepEqual([await rows(), await open()], [['Singer Flute *', 'Piano', 'Electric bass *'], 'Open 2']);
  await p.click('.ns-pick .primary');
  await p.waitForSelector('.ns[data-drawn]');
  const [{ title, name, lines: [bass] }] = await mine(p);
  assert.deepEqual([title, name, bass.name, bass.clef], ['Our Song', 'Singer', 'Electric bass', 'bass8']);
  // Closing the box opens nothing.
  await p.click('text=My tunes');
  await p.waitForSelector('.tiles');
  await opens(p, 'song.mid', band);
  await p.click('.ns-pick [aria-label="Close"]');
  await p.waitForSelector('.ns-pick', { state: 'detached' });
  assert.equal(await p.$$eval('.tiles a.tile:not(.new)', (all) => all.length), 1);
  await at.done(p);
});
