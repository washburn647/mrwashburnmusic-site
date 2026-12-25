/* ABC in Notation Station (abc.js), the text old-time and Irish tunes are passed around as: tunes read
   from it and written as it, in Node; then on the page, files and books of them, dropped or pasted
   (open.js), a tune copied out as ABC, and the verses and notes that can be under the music. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import * as K from '../notation/marks.js';
import * as F from '../notation/form.js';
import * as S from '../notation/staves.js';
import { fromABC, toABC, tunesIn } from '../notation/abc.js';
import { toXML } from '../notation/xml.js';
import { pack, fromText, toText } from '../notation/link.js';
import { music, chords, n, fill, station, kept, settled, printed } from './notation-page.mjs';

/* The tune in some ABC, with nothing left out. */
function read(text) {
  const { tune, lost } = fromABC(text);
  assert.deepEqual(lost, []);
  return tune;
}
/* What each measure has besides its notes and chords. */
const about = (tune) => tune.measures.map(({ rs, re, end, dbl, sec, sign, jump }) => [rs && '|:', sec, sign, end, jump, dbl && '||', re && ':|'].filter(Boolean).join(' ') || '-').join(', ');
const events = (tune) => tune.measures.flatMap((M) => M.ev);
/* All there is to a tune, whichever way its measures say how long they are, up to its last note. */
function whole(tune) {
  const { measures, ...rest } = structuredClone(tune), last = T.lastUsed(tune);
  return { ...rest, measures: measures.slice(0, last + 1).map(({ len, time, ...M }, m) => ({ ...M, long: T.cap(tune, m), time: T.crooked(tune, m) ? T.ownTime(tune, m) : T.timeAt(tune, m) })) };
}
const throughABC = (tune, why) => { const text = toABC(tune), back = fromABC(text); assert.deepEqual([whole(back.tune), back.lost], [whole(tune), []], why || text); return text; };

/* ---- Reading it ---- */

test('an ABC tune opens as it’s written: its title, key and time, how fast such a tune goes, and where it’s from under the music', () => {
  const tune = read(`X:12
T:Sugar Hollow, The
T:Old Sugar Hollow
C:Traditional
R:reel
S:Aunt Mae's kitchen
Z:Someone <someone@example.com>, 2001
M:4/4
L:1/8
K:D
A2|"D"d2fd adfd|"G"BG3 "A7"A3 A|(3def "D"d>e f<d A2-|A6:|
W:Up in the hollow
W:The sugar runs`);
  assert.deepEqual({ ...tune, measures: undefined }, { title: 'The Sugar Hollow', composer: 'Traditional', key: 2, mode: 'major', time: [4, 4], tempo: 180, pickup: 48, measures: undefined,
    below: 'Also called Old Sugar Hollow\nSource: Aunt Mae\'s kitchen\nTranscription: Someone, 2001\n\nUp in the hollow\nThe sugar runs' });
  assert.deepEqual(music(tune), ['A4:48', 'D5:48 F#5:24 D5:24 A5:24 D5:24 F#5:24 D5:24', 'B4:24 G4:72 A4:72 A4:24', 'D5:163 E5:163 F#5:163 D5:36 E5:12 F#5:12 D5:36 A4:48~', 'A4:144']);
  assert.deepEqual([chords(tune), about(tune)], [['', '0D', '0G 96A7', '48D', ''], '-, -, -, -, :|']);
});

test('lengths, chords of notes, octaves, and accidentals that last to the barline', () => {
  const tune = read('X:1\nM:4/4\nL:1/8\nK:C\nC C2 C/C/ C3/2C/2 z C|[CEG]2 [C2E2]2 z2|_B,2 ^F2 F2 =F2 | f,2 c\'2 z4|');
  assert.deepEqual(music(tune), ['C4:24 C4:48 C4:12 C4:12 C4:36 C4:12 r:24 C4:24', 'C4+E4+G4:48 C4+E4:96 r:48', 'Bb3:48 F#4:48 F#4:48 F4:48', 'F4:48 C6:48 r:96']);
  assert.deepEqual(music(read('X:1\nM:4/4\nL:1/4\nK:C\n[C_E=EG]2 [CEEG]2|')), ['C4+D#4+E4+G4:96 C4+E4+G4:96'], 'a line has one note on it');
  // Without an L:, a note is a sixteenth in a short measure and an eighth in others.
  assert.deepEqual([music(read('X:1\nM:2/4\nK:C\nC4 D4|')), music(read('X:1\nM:6/8\nK:C\nC3 D3|'))], [['C4:48 D4:48'], ['C4:72 D4:72']]);
});

test('keys: every mode, the pipes’, and ones spelled out', () => {
  const keyOf = (k) => { const { key, mode } = read(`X:1\nK:${k}\nCDEF GABc|`); return `${key} ${mode}`; };
  assert.deepEqual(['D', 'Bb', 'Ador', 'E Dorian', 'Amix', 'Em', 'F#m', 'E minor', 'G lydian', 'HP', 'D ^g', 'none', 'C clef=treble'].map(keyOf),
    ['2 major', '-2 major', '1 dorian', '2 dorian', '2 mixolydian', '1 minor', '3 minor', '1 minor', '2 major', '2 mixolydian', '3 major', '0 major', '0 major']);
});

test('repeats and endings however they’re written, sections, and changes along the way', () => {
  const tune = read(`X:1
M:2/4
L:1/8
K:G
P:A
|:G2B2|1 e4:|2 g4|]
P:Chorus
c4|B4::A4|G4:|
|:G4 [1 A4 :| [2 B4 ||
[M:3/4] G6 | [K:Dm] [Q:1/4=90] A6 |`);
  assert.equal(about(tune), '|: A, 1 :|, 2 ||, Chorus, :|, |:, :|, |:, 1 :|, 2 ||, -, -');
  assert.deepEqual([10, 11].map((m) => [T.timeAt(tune, m).join('/'), T.keyAt(tune, m), T.modeAt(tune, m), T.tempoAt(tune, m)]), [['3/4', 1, 'major', 100], ['3/4', -1, 'minor', 90]]);
  // A measure in two halves around a repeat stays one, split.
  assert.deepEqual(read('X:1\nM:4/4\nL:1/4\nK:C\nC|CDEF|CDE:|G|CDEF|CDE:|').measures.map((M) => !!M.cont), [false, false, false, true, false, false]);
});

test('bowings and other marks, slurs, fingers, loud and soft, words over the staff, and the signs players go by', () => {
  const tune = read(`X:1
M:4/4
L:1/8
K:D
(vA2 uB2) .c2 Td2 | !f!{e}f2 !<(!g2 a2 !<)!b2 | !1!A2 "2"B2 "^slow"c2 "_softly"d2 | S d2 e2 f2 "^Fine"g2 | [!1!D!3!F]4 ~A4 | "^To Coda"d8 | O e8 | "D.S. al Coda" f8 ||`);
  const [slurred, loud, fingered, , both] = tune.measures.map((M) => M.ev);
  assert.deepEqual([slurred.map((e) => e.marks[0]), slurred.map((e) => !!e.slur)], [['down-bow', 'up-bow', 'staccato', 'trill-mark'], [true, false, false, false]]);
  assert.deepEqual([loud[0].dyn, loud[0].grace, loud.map((e) => e.hair || '')], ['f', [n('E5')], ['', '<', '<', '<']]);
  assert.deepEqual([fingered.map((e) => e.fing?.[0] || ''), tune.measures[2].texts], [['1', '2', '', ''], [{ t: 96, text: 'slow' }, { t: 144, text: 'softly' }]]);
  assert.deepEqual([both[0].fing, both[1].marks], [['1', '3'], ['turn']]);
  assert.equal(about(tune), '-, -, -, segno fine, -, to, coda, ds');
});

test('words under the notes, in verses: held, skipped, and going on from the line before', () => {
  const tune = read('X:1\nM:2/4\nL:1/8\nK:G\nG2 A2|B2 c2|d4|\nw:Oh Su-san-na_\nw:I\'ve * come~from\nB4|A4|\nw:_ don\'t');
  const verse = (k) => events(tune).map((e) => { const w = e.ly?.[k]; return w ? w.t + (w.to || '') : '.'; }).join(' ');
  assert.deepEqual([verse(0), verse(1)], ['Oh Su- san- na_ . . don\'t', 'I\'ve . come from . . . .']);
});

test('several voices: on staves of their own, two on one, a piano’s joined, in their clefs and names', () => {
  const tune = read(`X:1
M:3/4
L:1/4
%%score {(1 2) 3} 4
V:1 clef=treble name="Right"
V:2
V:3 clef=bass
V:4 clef=treble-8 name="Guitar"
K:G
[V:1] B2 d | g3 |
[V:2] G3 | B3 |
[V:3] G,,3 | G,,3 |
[V:4] g3 | g3 |`);
  assert.deepEqual(S.staves(tune).map(({ v, clef, name, brace, two }) => [v, clef, name, !!brace, !!two]), [[0, 'treble', 'Right', false, true], [2, 'bass', '', true, false], [3, 'treble8', 'Guitar', false, false]]);
  assert.deepEqual([0, 1, 2, 3].map((v) => music(T.line(tune, v))), [['B4:96 D5:48', 'G5:144'], ['G4:144', 'B4:144'], ['G2:144', 'G2:144'], ['G4:144', 'G4:144']]);
  // The same thing said with an & for the second voice.
  assert.deepEqual(music(T.line(read('X:1\nM:3/4\nL:1/4\nK:G\nB2 d & G3 | g3 & B3 |'), 1)), ['G4:144', 'B4:144']);
});

test('barlines that were left out, at the end of a line or in the middle of one; and music with no time signature', () => {
  const tune = read('X:1\nM:4/4\nL:1/4\nK:C\nCDEF\nGABc | cBAG "F"FEDC | C4 |]');
  assert.deepEqual([music(tune), chords(tune)], [['C4:48 D4:48 E4:48 F4:48', 'G4:48 A4:48 B4:48 C5:48', 'C5:48 B4:48 A4:48 G4:48', 'F4:48 E4:48 D4:48 C4:48', 'C4:192'], ['', '', '', '0F', '']]);
  // One that's long on purpose is as it was.
  assert.deepEqual(music(read('X:1\nM:4/4\nL:1/4\nK:C\nCDEFG|C4|CDEF CDEFG|C4|')), ['C4:48 D4:48 E4:48 F4:48 G4:48', 'C4:192', 'C4:48 D4:48 E4:48 F4:48 C4:48 D4:48 E4:48 F4:48 G4:48', 'C4:192']);
  assert.deepEqual(music(read('X:1\nM:none\nL:1/4\nK:C\nCDEFGA\nBcd4\nC')), ['C4:48 D4:48 E4:48 F4:48 G4:48 A4:48', 'B4:48 C5:48 D5:192', 'C4:48']);
});

test('what’s left out is said, and what can’t be opened says why', () => {
  const lost = (abc) => fromABC(`X:1\nM:4/4\nL:1/4\nK:C\n${abc}`).lost;
  assert.deepEqual([lost('!snap!C4|'), lost('"Cadd9#11"C4|'), lost('|:C4|1 D4:|10 E4|'), lost('!pppp!C4|')], [['some marks on notes'], ['added notes in chord symbols'], ['endings after the ninth'], ['some dynamics']]);
  assert.throws(() => fromABC('X:1\nM:4/4\nL:1/4\nK:C\nCDEF|(3:20CDE z|'), { message: 'Measure 2 has 3 notes in the time of 20, which can’t be written here yet' });
  assert.throws(() => fromABC('X:1\nM:4/4\nL:1/4\nK:C\nCDEF|(3CD|EFG2|'), { message: 'Measure 2 has a triplet that isn’t whole' });
  assert.throws(() => fromABC('X:1\nT:Nothing\nK:C\n'), { message: 'There’s no music in it' });
});

test('a chord after a measure’s last note is the next measure’s', () => {
  const tune = read('X:1\nM:2/4\nL:1/4\nK:C\nCD"F"|EF|"G"C2"C"|"G7"D2"C"|');
  assert.deepEqual(chords(tune), ['', '0F', '0G', '0G7']);
  assert.deepEqual(chords(fromText(toText(tune))), chords(tune), 'and a link to it opens');
});

test('the tunes in a file: a book with something said for all of them, ones without numbers, a line of music, or none', () => {
  const book = tunesIn('%%titlefont Times\nM:6/8\nL:1/8\nS:The green book\n\nX:1\nT:One\nK:G\nGAB c3|\n\nX:2\nT:Two, The\nM:4/4\nK:Ador\nA2B2 c4|\n\nA line between tunes.\n\nX:3\nT:No key\n');
  assert.deepEqual(book.map(({ title, about: a }) => [title, a]), [['One', 'G major, 6/8'], ['The Two', 'A dorian, 4/4']]);
  assert.deepEqual(book.map(({ text }) => { const tune = read(text); return [tune.title, tune.time.join('/'), tune.below, music(tune)[0]]; }), [['One', '6/8', 'Source: The green book', 'G4:24 A4:24 B4:24 C5:72'], ['The Two', '4/4', 'Source: The green book', 'A4:48 B4:48 C5:96']]);
  assert.deepEqual(tunesIn('T:One\r\nK:G\r\nGAB|\r\n\r\nT:Two\r\nK:D\r\nDEF|\r\n').map((x) => x.title), ['One', 'Two']);
  assert.deepEqual(tunesIn('|:G2AB c2BA|G4 d4:|').map((x) => music(read(x.text)).length), [2]);
  assert.deepEqual([tunesIn(''), tunesIn('hello there'), tunesIn('Dear Kyle | see you at the dance'), tunesIn('<html>K: no</html>')], [[], [], [], []]);
});

/* ---- Writing it ---- */

test('a tune copied as ABC is plain to read, and has what’s under the music in the right places', () => {
  const tune = T.newTune({ title: 'Angeline the Baker', key: 2, tempo: 104, measures: 4 });
  fill(tune, 'D5:24 E5:24 F#5:48 F#5:36 E5:12 D5:48 E5:24 D5:24 B4:48 D5:96 D5:24 E5:24 F#5:48 F#5:24 E5:24 D5:48');
  T.triplet(tune, { m: 3, i: 0 }, 24);
  fill(tune, 'A4:24 B4:24 A4:24 F#4:48 D4:96', { m: 3, i: 0 });
  T.setChord(tune, { m: 0, t: 0 }, 'D');
  T.setChord(tune, { m: 1, t: 0 }, 'G');
  T.setChord(tune, { m: 1, t: 120 }, 'A7');
  Object.assign(tune.measures[0], { rs: true, sec: 'A' });
  tune.measures[3].re = true;
  Object.assign(tune, { composer: 'Stephen Foster', below: 'Source: a 100% true story\nAlso called Angeline\n\nAngeline the baker\nLives on the village green' });
  assert.equal(toABC(tune), `X:1
T:Angeline the Baker
C:Stephen Foster
S:a 100\\% true story
T:Angeline
M:4/4
L:1/8
Q:1/4=104
K:D
P:A
|:"D"de f2 f>e d2 | "G"ed B2 d4 & x4 x "A7"x3 | de f2 fe d2 | (3ABA F2 D4 :|
W:Angeline the baker
W:Lives on the village green
`);
});

test('everything ABC can hold is the same when it’s read back', () => {
  const tune = T.newTune({ title: 'Übung \\ "One" 50%', key: -1, mode: 'minor', time: [6, 8], tempo: 96, measures: 8 }), lines = () => [T.line(tune, 0), T.line(tune, 1)];
  Object.assign(tune, { composer: 'Me & you', below: 'A verse\n\nAnd another one' });
  fill(tune, 'D5:24 E5:24 F5:24 G5:72 A5:72 r:72 Bb5:36 A5:12 G5:24 F5:72 E5:48 D5:24 C#5:72 D5:144 A4:72 r:72 F5:24 E5:24 D5:24 A4:72 D5:144');
  S.addStaff(tune, 0, { clef: 'bass', brace: true });
  T.write(lines()[1], { m: 0, i: 0 }, { d: 48, dots: 1, p: [n('D3'), n('A3')] });
  T.write(lines()[1], { m: 1, i: 0 }, { d: 48, dots: 1, p: [n('F3')] });
  S.nameStaff(tune, 0, 'Fiddle');
  const [top] = lines(), at = (m, i) => ({ m, i });
  K.slur(top, at(0, 0), at(0, 2));
  K.slur(top, at(2, 0), at(3, 0));
  K.mark(top, at(0, 0), at(0, 0), 'down-bow');
  K.mark(top, at(0, 3), at(0, 3), 'staccato');
  K.mark(top, at(0, 3), at(0, 3), 'accent');
  K.dynamic(top, at(1, 0), 'mp');
  K.hairpin(top, at(2, 0), at(2, 3), '<');
  K.grace(top, at(2, 0), n('A5'));
  K.finger(top, at(0, 1), '1');
  K.words(top, K.sung(top, K.words(top, at(0, 0), 0, 'Down in the val-ley_')), 0, 'low');
  K.words(top, at(0, 0), 1, 'Late in the eve-ning');
  T.tie(top, at(4, 0));
  Object.assign(tune.measures[0], { rs: true });
  Object.assign(tune.measures[2], { end: 1, re: true });
  Object.assign(tune.measures[3], { end: 2, dbl: true });
  F.nameSection(tune, 4, 'Coda part');
  F.toggle(tune, 1, 'sign', 'segno');
  F.toggle(tune, 6, 'sign', 'coda');
  F.putJump(tune, 5, 'ds');
  F.setText(tune, { m: 1, t: 0 }, 'slowly');
  F.setText(tune, { m: 1, t: 96, v: 1 }, 'bass alone');
  T.setKey(tune, 1, 'major', 5);
  T.setTime(tune, [3, 4], 6);
  T.setTempo(tune, 120, 6);
  for (const [m, t, name] of [[0, 0, 'Dm'], [0, 72, 'A7'], [1, 24, 'F/A'], [2, 0, 'Bbmaj7']]) T.setChord(tune, { m, t }, name);
  throughABC(tune);
});

test('any tune at all is the same as ABC and back', () => {
  let seed = 5;
  const R = (k) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % k; }, one = (list) => list[R(list.length)];
  for (let k = 0; k < 80; k++) {
    const tune = T.newTune({ title: 'Tune', time: one(T.TIMES).split('/').map(Number), key: R(11) - 5, mode: one(Object.keys(T.MODES)), measures: 4 + R(4) });
    if (R(2)) S.addStaff(tune, 0, { clef: one(Object.keys(T.CLEFS).filter((c) => c !== 'drums')), brace: !R(3) });
    for (let j = 0; j < 50; j++) {
      const L = T.line(tune, R(T.count(tune))), m = R(tune.measures.length), pos = { m, i: R(L.measures[m].ev.length) }, p = [{ n: T.topOf(L) - 10 + R(14), a: R(3) - 1 }], end = T.places(L, pos, { m: tune.measures.length - 1, i: 0 })[R(5)] || pos, t = 24 * R(T.cap(tune, m) / 24);
      one([() => T.write(L, pos, { d: one(T.VALUES), p: R(5) ? p : [] }), () => T.write(L, pos, { d: one(T.VALUES.slice(0, 5)), dots: 1, p }), () => T.write(L, pos, { d: 24, p }), () => T.triplet(L, pos, one([12, 24, 48]), one([[3, 2], [3, 2], [5, 4], [7, 4], [2, 3], [4, 3], [6, 4], [9, 8], [7, 8]])), () => T.tie(L, pos),
        () => T.setChord(tune, { m, t }, one(['G', 'Am7', 'D/F♯', 'Bb'])), () => K.mark(L, pos, end, one(Object.keys(K.MARKS))), () => K.slide(L, pos, end), () => K.hairpin(L, pos, end, one(['<', '>'])), () => F.setText(tune, { m, t }, one(['slow', 'as one'])),
        () => T.toggleRepeat(tune, m, one(['rs', 're'])), () => R(3) || T.setTime(tune, one(T.TIMES).split('/').map(Number), m), () => R(3) || T.setKey(tune, R(11) - 5, 'minor', m), () => !m || R(3) || T.resize(tune, m, one([72, 120, 168]))])();
    }
    T.write(tune, { m: 0, i: 0 }, { d: 24, p: [n('G4')] });
    // A measure with nothing in it can be one rest or many.
    for (const M of tune.measures) for (const ev of [M.ev, ...(M.lines || [])]) if (T.silent(ev)) ev.splice(0, ev.length, { len: T.cap(tune, tune.measures.indexOf(M)), d: 0, dots: 0, p: [], full: true });
    throughABC(tune);
  }
});

/* ---- The page ---- */

const at = station();
const tuneOf = (title, x = 1) => `X:${x}\nT:${title}\nM:4/4\nL:1/8\nK:D\n|:d2fd adfd|A2FA D4:|\n`;
const book = (many) => Array.from({ length: many }, (_, k) => tuneOf(`Tune ${String.fromCharCode(65 + k)}`, k + 1)).join('\n');
const file = (name, text) => ({ name, mimeType: 'text/plain', buffer: Buffer.from(text) });
const list = async (opts) => { const p = await at.page(opts); await p.goto(at.mock.base + '/notation/#tunes'); await p.waitForSelector('.tiles'); return p; };
const titles = async (p) => (await p.locator('.tile:not(.new) strong').allInnerTexts());

test('a book of tunes: pick one from it, find one by name, or open them all', async () => {
  const p = await list();
  await p.setInputFiles('input[type=file]', file('book.abc', book(12)));
  await p.waitForSelector('.ns-pick li');
  assert.equal(await p.locator('.ns-pick li').count(), 12);
  assert.equal(await p.innerText('.ns-pick li button'), 'Tune A\nD major, 4/4');
  await p.fill('.ns-pick input', 'tune c');
  assert.deepEqual(await p.locator('.ns-pick li').allInnerTexts(), ['Tune C\nD major, 4/4']);
  await p.click('.ns-pick li button');
  await p.waitForSelector('.ns[data-drawn]');
  assert.equal(await p.inputValue('.ns-title'), 'Tune C');
  await p.click('text=My tunes');
  await p.waitForSelector('.tile:not(.new)');
  await p.setInputFiles('input[type=file]', file('book.abc', book(12)));
  await p.click('.ns-pick button:text-is("Open all 12")');
  await p.waitForSelector('.news:has-text("Opened 12 tunes")');
  assert.deepEqual((await titles(p)).slice(0, 3), ['Tune A', 'Tune B', 'Tune C'], 'in the order they were in');
  // Closing it opens nothing.
  await p.setInputFiles('input[type=file]', file('book.abc', book(2)));
  await p.waitForSelector('.ns-pick li');
  await p.keyboard.press('Escape');
  await p.waitForSelector('.ns-pick', { state: 'detached' });
  assert.equal((await titles(p)).length, 13);
  await at.done(p);
});

test('several files at once; and ABC from before UTF-8', async () => {
  const p = await list(), xml = T.newTune({ title: 'From MusicXML', measures: 1 });
  fill(xml, 'D5:96');
  await p.setInputFiles('input[type=file]', [file('one.abc', tuneOf('One')), { ...file('old.abc', ''), buffer: Buffer.from(tuneOf('Caf\u00e9 \u0092n\u0092 Jam'), 'latin1') }, { name: 'x.musicxml', mimeType: 'text/xml', buffer: Buffer.from(toXML(xml)) }]);
  await p.waitForSelector('.news:has-text("Opened 3 tunes")');
  assert.deepEqual(await titles(p), ['One', 'Café ’n’ Jam', 'From MusicXML']);
  await at.done(p);
});

test('ABC that’s been copied opens with a click, or pasted onto the list, or in a box when there’s none', async () => {
  const p = await list({ permissions: ['clipboard-read', 'clipboard-write'] }), copy = (text) => p.evaluate((x) => navigator.clipboard.writeText(x), text);
  const opened = async () => { await p.waitForSelector('.ns[data-drawn]'); const title = await p.inputValue('.ns-title'); await p.click('text=My tunes'); await p.waitForSelector('.tiles'); return title; };
  await copy(tuneOf('Copied'));
  await p.click('button:text-is("Paste ABC or links")');
  assert.equal(await opened(), 'Copied');
  await copy(tuneOf('With the keys'));
  await p.keyboard.press('Control+v');
  assert.equal(await opened(), 'With the keys');
  await copy('something else');
  await p.keyboard.press('Control+v');
  await p.click('button:text-is("Paste ABC or links")');
  await p.fill('.ns-pick textarea', 'not a tune');
  await p.click('.ns-pick button:text-is("Open")');
  assert.equal(await p.innerText('.ns-pick [role=status]'), 'There’s no ABC in that, and no link to a tune');
  await p.fill('.ns-pick textarea', '');
  await copy(tuneOf('In the box'));
  await p.focus('.ns-pick textarea');
  await p.keyboard.press('Control+v');
  assert.equal(await opened(), 'In the box', 'without pressing Open');
  await at.done(p);
});

test('files dropped anywhere on the page open, in the studio too', async () => {
  const p = await at.page();
  await p.goto(at.mock.base + '/studio/notation/');
  await p.waitForSelector('button:text-is("New tune")');
  const drop = (name, text) => p.evaluate(([a, b]) => {
    const data = new DataTransfer();
    data.items.add(new File([b], a));
    for (const type of ['dragover', 'drop']) document.body.dispatchEvent(new DragEvent(type, { dataTransfer: data, bubbles: true, cancelable: true }));
  }, [name, text]);
  await drop('one.abc', tuneOf('Dropped'));
  await p.waitForSelector('.ns[data-drawn]');
  assert.equal(await p.inputValue('.ns-title'), 'Dropped');
  // Over a tune that's open, it's another one.
  await drop('two.abc', tuneOf('Another'));
  await p.waitForFunction(() => document.querySelector('.ns-title')?.value === 'Another');
  await at.done(p);
});

test('Copy ABC, in Share', async () => {
  const p = await list({ permissions: ['clipboard-read', 'clipboard-write'] });
  await p.setInputFiles('input[type=file]', file('x.abc', tuneOf('There and back')));
  await p.waitForSelector('.ns[data-drawn]');
  await p.click('button:text-is("Share")');
  await p.click('button:text-is("Copy ABC")');
  await p.waitForSelector('.ns-share button:text-is("Copied")');
  const [{ text }] = tunesIn(await p.evaluate(() => navigator.clipboard.readText()));
  assert.deepEqual(whole(read(text)), whole(read(tuneOf('There and back'))));
  await at.done(p);
});

/* ---- What's under the music ---- */

test('verses and notes under the music are kept as they’re typed, undone a visit at a time, and leave the notes alone', async () => {
  const p = await at.fresh();
  await p.keyboard.press('d');
  await p.click('.ns-under');
  await p.keyboard.type('Old Aunt Jenny a b c\nHad a farm');
  await p.click('.ns-title');
  await p.click('.ns-under');
  await p.keyboard.press('Control+End');
  await p.keyboard.type('!');
  assert.equal((await kept(p)).below, 'Old Aunt Jenny a b c\nHad a farm!');
  await p.click('.ns-sheet', { position: { x: 400, y: 20 } });
  const tall = () => p.$eval('.ns-under', (e) => e.offsetHeight), two = await tall();
  await p.keyboard.press('Control+z');
  assert.equal(await p.inputValue('.ns-under'), 'Old Aunt Jenny a b c\nHad a farm');
  await p.keyboard.press('Control+z');
  assert.equal(await p.inputValue('.ns-under'), '');
  assert.ok(await tall() < two, 'as tall as what’s in it');
  const tune = await kept(p);
  assert.deepEqual([music(tune)[0], 'below' in tune], ['D5:24 r:24 r:48 r:96', false]);
  await p.keyboard.press('Control+Shift+z');
  assert.equal((await kept(p)).below, 'Old Aunt Jenny a b c\nHad a farm');
  await at.done(p);
});

test('a link and a file keep it; someone with the link sees it, and it’s on the page they print', async () => {
  const verse = (k) => `Verse ${k} has a line\nAnd another line\nAnd <one> & more`, tune = T.newTune({ title: 'Long song', measures: 1 });
  fill(tune, 'D5:96');
  tune.below = Array.from({ length: 6 }, (_, k) => verse(k + 1)).join('\n\n');
  assert.equal(fromText(toText(tune)).below, tune.below);
  const p = await at.page();
  await p.goto(`${at.mock.base}/notation/#t=${await pack(tune)}`);
  await p.waitForSelector('.ns-view .ns-paper svg');
  assert.equal(await p.innerText('.ns-under'), tune.below);
  assert.equal(await p.evaluate(async (xml) => (await import('/notation/read.js')).fromXML((await import('/lesson/score.js')).parseXML(xml)).tune.below, toXML(tune)), tune.below);
  await printed(p);
  const { pages, lines, low } = await p.evaluate(() => {
    const page = document.querySelector('.ns-print > div'), box = (e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), said: e.textContent }; };
    return { pages: document.querySelectorAll('.ns-print > div').length, low: page.querySelector('.staffline').getBoundingClientRect().bottom, lines: [...page.querySelectorAll('text')].filter((x) => /line|more$/.test(x.textContent)).map(box) };
  });
  assert.deepEqual([pages, lines.length, lines[0].said, lines[2].said], [1, 18, 'Verse 1 has a line', 'And <one> & more']);
  assert.ok(lines.every((x) => x.y > low), 'under the music');
  // Three verses beside three.
  assert.ok(new Set(lines.map((x) => x.x)).size === 2 && lines[9].said === 'Verse 4 has a line' && lines[9].y === lines[0].y && lines[9].x > lines[0].x + 200);
  await at.done(p);
});
