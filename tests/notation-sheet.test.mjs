/* Notation Station's chord symbols: what they can be, how they're typed, kept in a file and drawn, and how a sheet or a chart of them goes on
   the notes. All the words here are made up. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import { toABC, fromABC } from '../notation/abc.js';
import { pack, toText, fromText } from '../notation/link.js';
import { toXML } from '../notation/xml.js';
import { chartIn, putChart } from '../notation/chart.js';
import { said, sheetOver, underlay } from '../notation/underlay.js';
import { chords, fill, kept, music, settled, sing, station, type } from './notation-page.mjs';

const QUALITIES = T.KINDS.map(([, [q]]) => q), named = (text) => T.chordOf(text)?.name ?? null;
/* A tune with one of each, two to a measure, on roots that need a sharp or a flat and on some that don't, some over another note. */
function each() {
  const t = T.newTune({ title: 'Paint Box', key: 0, measures: Math.ceil(QUALITIES.length / 2) }), roots = ['C', 'F#', 'Bb', 'E'], names = QUALITIES.map((q, k) => roots[k % 4] + q + (k % 5 === 4 ? '/G#' : ''));
  names.forEach((name, k) => { const at = { m: k >> 1, t: (k % 2) * 96 }; fill(t, 'C5:96', { m: at.m, i: k % 2 }); assert.ok(T.setChord(t, at, name), name); });
  t.measures.length = Math.ceil(names.length / 2);
  return { t, names };
}

test('a chord’s read however it’s typed, and has one name', () => {
  for (const [name, typed] of Object.entries({
    C: 'c Cmaj CM C(maj) Cmajor', Cm: 'cm Cmin CMin C- Cmi Cminor', C7: 'Cdom7', Cmaj7: 'CM7 CMaj7 Cma7 CMA7 CMAJ7 CΔ CΔ7 C△7 Cmajor7', Cm7: 'Cmin7 C-7 Cmi7 CMin7 CMI7', Cdim: 'Co C° Cº', Cdim7: 'Co7 C°7 Cº7', Cm7b5: 'Cø Cø7 CØ7 Cm7♭5 Cm7(b5) C-7b5 Cmin7b5 Cm7-5',
    Caug: 'C+', Caug7: 'C+7 C7+ C7#5 C7♯5 C7(#5) C7+5', Csus4: 'Csus C4 CSus4', Csus2: 'Csus2', Cadd9: 'Cadd2 C2 C(add9) CAdd9 Cmaj(add9)', Cmadd9: 'Cm(add9) Cmadd2 Cmin(add9)', C7sus4: 'C7sus Csus7 C7(sus4)', C9sus4: 'C9sus', 'C6/9': 'C69 C6(9)', 'Cm(maj7)': 'CmM7 Cmmaj7 C-maj7 CminMaj7 CmiMa7',
    Cmaj9: 'CM9 CΔ9', Cm9: 'Cmin9 C-9', C7b9: 'C7(b9) C7♭9 C7-9 C7(♭9)', 'C7#9': 'C7(#9) C7♯9 C7+9', 'Cmaj7#11': 'CM7#11 CΔ7#11 Cmaj7(#11)', 'Bbm7/Ab': 'bbm7/ab B♭m7/A♭ Bb-7/Ab', 'C6/9/E': 'C69/E', 'F#7': 'f♯7',
  })) for (const x of [name, ...typed.split(' ')]) assert.equal(named(x), name, x);
  for (const bad of ['H', 'Dx', '7', 'D/', 'D/H', 'Csus3', 'C7b', 'C77', 'Do', 'Add', '']) assert.equal(named(bad), bad === 'Do' ? 'Ddim' : null, bad);
  for (const none of ['N.C.', 'nc', 'N.C', 'no chord', 'Tacet']) assert.equal(named(none), 'N.C.', none);
  // No way of typing one is another's too.
  const ways = T.KINDS.flatMap(([, all]) => all);
  assert.equal(new Set(ways).size, ways.length);
  for (const [kind, [first, ...more]] of T.KINDS) for (const x of [first, ...more]) assert.deepEqual([T.chordOf(`A${x}`).kind, named(`A${x}/C#`)], [kind, `A${first}/C#`], x);
});

test('a link and ABC keep every kind of chord', async () => {
  const { t } = each(), is = chords(t), { tune, lost } = fromABC(toABC(t));
  assert.deepEqual(chords(fromText(toText(t))), is);
  assert.deepEqual([chords(tune), lost], [is, []]);
});

/* ---- A sheet, with its words ---- */

const VERSE = 'D5:48 D5:48 F#5:48 A5:48 B5:48 A5:48 F#5:96 E5:48 E5:48 G5:48 B5:48 A5:48 G5:48 F#5:96', CHORUS = 'G5:48 G5:48 B5:48 G5:48 F#5:48 F#5:48 A5:96 E5:48 F#5:48 G5:48 E5:48 F#5:48 E5:48 D5:96';
const SONG = '0D | 0G 96D | 0A | 0D | 0G | 0D | 0A | 0D';
const TIN = `D                G      D
Tin man, red hat, up the hill,
A                 D
old black cat is sleeping still.
`, RING = `G                 D
Ring the bell and ring it well,
A                 D
hear it sound across the dell.
`, HEN = `D                 G     D
Fat hen, blue door, by the mill,
A                 D
one brown dog is running still.
`;
/* Words without the chords over them, and a tune with those notes. */
const plain = (text) => text.split('\n').filter((x) => !/^[A-G] /.test(x)).join('\n'), tuneOf = (notes, does = () => {}, more = {}) => { const t = T.newTune({ measures: 1, ...more }); fill(t, notes); t.measures.length = T.lastUsed(t) + 1; does(t); return t; };
const song = (does) => tuneOf(`${VERSE} ${CHORUS}`, does), words = (t) => t.measures.map((M) => M.ev.map((e) => (e.ly || []).map((w) => (w ? w.t + (w.to || '') : '.')).join('/')).join(' '));
const over = (t, text, verse = 0) => { const did = underlay(t, { m: 0, i: 0 }, verse, text); return [chords(t).join(' | '), did.chords]; };

test('chords written over words go on the beats where those are sung, and in brackets among them too', () => {
  const t = song(), all = over(t, TIN + RING);
  assert.deepEqual(all, [SONG, { many: 9, kept: false }]);
  assert.deepEqual(words(t).slice(0, 4), ['Tin man, red hat,', 'up the hill,', 'old black cat is', 'sleep- ing still.']);
  for (const text of [
    '[D]Tin man, red hat, [G]up the [D]hill,\n[A]old black cat is [D]sleeping still.\n[G]Ring the bell and [D]ring it well,\n[A]hear it sound a[D]cross the dell.',
    '(D)Tin man, red hat, (G)up the (D)hill,\n(A)old black cat is (D)sleeping still.\n(G)Ring the bell and (D)ring it well,\n(A)hear it sound a(D)cross the dell.',
    `{title: Up the Hill}\n${TIN}\n{soc}\n${RING}{eoc}`, `[Verse 1]\n[tab]${TIN}[/tab]\n[Chorus]\n${RING}`.replace(/(^|\s)([DGA])(?= |$)/gm, '$1[ch]$2[/ch]').replace(/\[ch\]A\[\/ch\]/, 'A'),
    (TIN + RING).split('\n').join('\n\n'), `Capo 2\n\n${TIN}${RING}`,
  ]) assert.deepEqual(over(song(), text)[0], SONG, text);
  // Not just under them: a letter or two away, or lined up by eye.
  assert.equal(over(song(), `D               G        D\nTin man, red hat, up the hill,\nA                D\nold black cat is sleeping still.\nG                  D\nRing the bell and ring it well,\nA                   D\nhear it sound across the dell.`)[0], SONG);
});

test('each verse has its chords, and they’re written the first time those measures come', () => {
  const twice = (t) => { t.measures[7].re = true; }, verse = (t) => { t.measures[3].re = t.measures[4].rs = true; };
  assert.deepEqual(over(song(twice), `${TIN}${RING}\n${HEN}${RING}`), [SONG, { many: 9, kept: false }]);
  assert.equal(over(song(verse), `Verse 1\n${TIN}\nVerse 2\n${HEN}\nChorus\n${RING}`)[0], SONG);
  assert.equal(over(song(), `Verse 1\n${TIN}\nChorus\n${RING}\nVerse 2\n${plain(HEN)}\nChorus`)[0], SONG, 'and those with none are sung to the same ones');
  assert.equal(over(song(verse), `${plain(TIN)}\n${HEN}\nChorus:\n${RING}`)[0], SONG, 'or the first verse has none');
});

test('a sheet in another key is moved into the tune’s, and only then', () => {
  const up = (text, to) => text.split('\n').map((x) => (/^[A-G] /.test(x) ? x.replace(/[A-G]m?/g, (c) => to[c]) : x)).join('\n'), sheet = TIN + RING;
  assert.deepEqual(over(song(), up(sheet, { D: 'G', G: 'C', A: 'D' })), [SONG, { many: 9, kept: false, from: 'G', to: 'D' }]);
  assert.deepEqual(over(song(), up(sheet, { D: 'Bb', G: 'Eb', A: 'F7' })), [SONG.replaceAll('A', 'A7'), { many: 9, kept: false, from: 'B♭', to: 'D' }]);
  // As the tune's key spells them, with what they're over; and in a minor one.
  const flat = song((t) => { T.transpose(t, -3); });
  assert.deepEqual(over(flat, up(sheet, { D: 'D', G: 'G/B', A: 'F#m' }))[0], '0Eb | 0Ab/C 96Eb | 0Gm | 0Eb | 0Ab/C | 0Eb | 0Gm | 0Eb');
  const sad = tuneOf('A4:48 A4:48 C5:48 E5:48 F5:48 E5:48 C5:96 B4:48 B4:48 D5:48 G#4:48 A4:48 B4:48 C5:96', undefined, { key: 0, mode: 'minor' });
  assert.deepEqual(over(sad, up(TIN, { D: 'Em', G: 'Am', A: 'B7' })), ['0Am | 0Dm 96Am | 0E7 | 0Am', { many: 5, kept: false, from: 'E', to: 'A' }]);
  // One line that stops on the fifth is still in the tune's key.
  const line = tuneOf('D5:48 F#5:48 A5:48 D5:48 G5:48 B5:48 A5:48 G5:48 F#5:48 D5:48 E5:48 F#5:48 E5:192');
  assert.deepEqual(over(line, 'D                  G\nTin man, red hat, hop up the old\nD              A\nhill in the snow now'), ['0D | 0G | 0D | 0A', { many: 4, kept: false }]);
});

test('chords that are there already stay, unless it’s the chords that were asked for; and then the words stay', () => {
  const t = song((x) => T.setChord(x, { m: 0, t: 0 }, 'Bm'));
  assert.deepEqual(over(t, TIN + RING), [SONG.replace('D', 'Bm'), { many: 8, kept: true }]);
  assert.equal(over(t, TIN + RING)[1].many, 0, 'and it’s the same again');
  const was = words(t), did = sheetOver(t, { m: 0, i: 0 }, TIN.replace(/G/g, 'Em') + RING);
  assert.deepEqual([chords(t).join(' | '), words(t), did.chords.kept], [SONG.replace('0G', '0Em'), was, false]);
  // The same song in somebody else's words.
  sheetOver(t, { m: 0, i: 0 }, TIN.replace('sleeping', 'snoring').replace('up the', 'on a') + RING);
  assert.deepEqual([chords(t).join(' | '), words(t)], [SONG, was]);
  // With no words yet, the sheet's are laid too; and from the middle of a tune it's from there on.
  const bare = song();
  sheetOver(bare, { m: 4, i: 0 }, RING);
  assert.deepEqual([chords(bare).join(' | '), words(bare)[4]], [` |  |  |  | ${SONG.slice(SONG.indexOf('0G | 0D'))}`, 'Ring the bell and']);
});

test('a sheet that was lined up in a word processor, or that lost its spaces on the way, still finds its beats', () => {
  // In a font with letters of different widths a space is half as wide as a letter, so there are more of them.
  const wide = 'D                              G        D\nTin man, red hat, up the hill,\nA                              D\nold black cat is sleeping still.\nG                               D\nRing the bell and ring it well,\nA                               D\nhear it sound across the dell.';
  assert.equal(over(song(), wide)[0], SONG);
  assert.equal(over(song(), (TIN + RING).replace(/ {2,}/g, ' '))[0], SONG, 'by how they go with the notes');
});

/* ---- A chart, with none ---- */

/* The first way a chart can be read, as it's played: [B] where a part's named, and |: :|2 for repeats. */
const read = (text, n) => chartIn(text, n)?.[0].map((x) => `${x.part ? `[${x.part}] ` : ''}${x.rs ? '|: ' : ''}${x.all.map(([c, beats]) => (c === null ? '=' : c || 'none') + (beats > 1 ? beats : '')).join(' ') || '.'}${x.re ? ` :|${x.re}` : ''}`).join(' | ') ?? null;

test('a chart’s read however it’s written', () => {
  for (const [text, is, n] of [
    ['D | D | G | D A', 'D | D | G | D A'], ['| D | G |\n| A | D |', 'D | G | A | D'], ['D D G D', 'D | D | G | D'], ['D / / A | G / D /', 'D3 A | G2 D2'], ['D | % | G | D x2', '|: D | D | G | D :|2'], ['D | G ×2 | A | D ×3', '|: D | G :|2 | |: A | D :|3'],
    ['A: |: D | G :|\nB: G | D', '[A] |: D | G :|2 | [B] G | D'], ['||: D | G | A | D :|| x3', '|: D | G | A | D :|3'], ['| D . . . | G . A . |', 'D4 | G2 A2'], ['D / / / G / / /', 'D4 | G4'], ['D / G / D / A /', 'D2 G2 | D2 A2'], ['G //// C ////', 'G4 | C4'], ['G /// C ///', 'G4 | C4'], ['G // C //', 'G3 | C3', 3],
    ['D\tD\tG\tD A', 'D | D | G | D A'], ['D   D   G   D A', 'D | D | G | D A'], ['D-A G D', 'D A | G | D'], ['G-D-Em-C', 'G | D | Em | C'], ['[A] [D] [E]', 'A | D | E'], ['D | N.C. | G', 'D | none | G'], ['D |  | G', 'D | . | G'], ['D | G riff | A | D', 'D | G | A | D'],
    ['Intro: G C G D', '[INTRO] G | C | G | D'], ['[Verse 1]\nG | C\n[Chorus]\nD | G\n[Verse 1]', '[VERSE 1] G | C | [CHORUS] D | G | [VERSE 1] G | C'], ['A part x2\nD | G\nB part\nG | D', '[A] |: D | G :|2 | [B] G | D'],
    ['Up the Hill\nKey of D\n\nA\nD | G | A | D\nB\nG | D | A | D\n\nThanks to Mookie', '[A] D | G | A | D | [B] G | D | A | D'], ['A B C#m E', 'A | B | C#m | E'], ['D7sus4 F♯m7♭5 | G/B', 'D7sus4 F#m7b5 | G/B'],
  ]) assert.equal(read(text, n), is, text);
  // Words, notes and the alphabet aren't one.
  for (const text of [TIN, plain(TIN), 'D\nTin man\nG\nred hat', 'D G A D\n\nTin man, red hat,\nup the hill', 'A B C D E F G', 'Go to bed', 'D2 F2 | A2 d2 | e4 |', 'D | G z2 A z2 | B3', 'https://example.com', '', '12 | 34']) assert.equal(chartIn(text), null, text);
  assert.deepEqual(chartIn('D D G A\nD / A /').map((x) => x.length), [5, 2, 3], 'and where some rows mark the beats, the others could be beats too');
});

const REEL = 'D5:48 F#5:48 A5:48 F#5:48 G5:48 B5:48 A5:48 G5:48 F#5:48 A5:48 D5:48 F#5:48 E5:48 C#5:48 A4:96', TURN = 'G5:48 B5:48 D5:48 B4:48 F#5:48 A5:48 D5:48 F#5:48 E5:48 G5:48 C#5:48 A4:48 D5:192';
const put = (t, text, m = 0) => { const did = putChart(t, m, chartIn(text, 4)); return [chords(t).join(' | '), did]; };

test('a chart goes on a tune’s measures, whichever way each of them has the repeats', () => {
  const PLAIN = '0D | 0G | 0D | 0A | 0G | 0D | 0A | 0D', A = 'D | G | D | A', B = 'G | D | A | D', reel = (does) => tuneOf(`${REEL} ${TURN}`, does), both = (t) => { t.measures[3].re = t.measures[4].rs = t.measures[7].re = true; };
  assert.deepEqual(put(reel(), `${A}\n${B}`), [PLAIN, { many: 8, left: 0, next: null }]);
  for (const text of [`${A}\n${B}`, `A: ${A} x2\nB: ${B} x2`, `|: ${A} :|\n|: ${B} :|`, `${A}\n${A}\n${B}\n${B}`]) assert.deepEqual(put(reel(both), text), [PLAIN, { many: 8, left: 0, next: null }], text);
  // Each part has another ending the second time, which goes as the first does, or as it's written out.
  const ends = (t) => { const last = structuredClone(t.measures[3]); Object.assign(t.measures[3], { end: 1, re: true }); last.end = 2; t.measures.splice(4, 0, last); t.measures[5].rs = true; t.measures[8].re = true; };
  assert.equal(put(reel(ends), `${A}\n${B}`)[0], '0D | 0G | 0D | 0A | 0A | 0G | 0D | 0A | 0D');
  assert.equal(put(reel(ends), `${A}\nD | G | D | A7\n${B}\n${B}`)[0], '0D | 0G | 0D | 0A | 0A7 | 0G | 0D | 0A | 0D');
  // A part goes to the tune's own of that name; one that's on is written again where a part starts.
  const named = reel((t) => { t.measures[4].sec = 'B'; });
  assert.deepEqual(put(named, 'B: G | D | A | D'), [' |  |  |  | 0G | 0D | 0A | 0D', { many: 4, left: 0, next: null }]);
  assert.equal(put(named, 'D | D | G | G\nB: G | G | D | D')[0], '0D |  | 0G |  | 0G |  | 0D | ');
});

test('it starts at the first whole measure, shares out the beats, and says what there’s no room for', () => {
  const waltz = T.newTune({ time: [3, 4], measures: 2 }), jig = T.newTune({ time: [6, 8], measures: 2 }), late = T.newTune({ measures: 3 });
  T.setPickup(late, 48);
  fill(late, 'A4:48 D5:192 D5:192 D5:96 D5:48');
  assert.deepEqual(put(late, 'D | G | A'), [' | 0D | 0G | 0A', { many: 3, left: 0, next: null }]);
  assert.equal(putChart(waltz, 0, chartIn('D A | D G A', 3)).many, 5);
  assert.equal(putChart(jig, 0, chartIn('D A | D', 2)).many, 3);
  assert.deepEqual([chords(waltz), chords(jig)], [['0D 96A', '0D 48G 96A'], ['0D 72A', '0D']]);
  assert.deepEqual([chords(T.newTune()).length, put(T.newTune({ measures: 1 }), 'D G A | D / / A')[0]], [8, '0D 96G 144A | 0D 144A']);
  // One that's empty at the end gets the measures it needs, but not one that's done.
  const long = 'D | G | A | D | G | D | A | D | D';
  assert.deepEqual(put(T.newTune({ measures: 4 }), long)[1], { many: 8, left: 0, next: null });
  assert.deepEqual(put(tuneOf(`${REEL} ${TURN}`), long)[1], { many: 8, left: 1, next: null });
  assert.deepEqual(put(tuneOf(`${REEL} ${TURN}`), 'A | D', 2)[1], { many: 2, left: 0, next: 4 });
});

test('a chart in another key is moved into the tune’s; and with no barlines, it’s two chords a measure when that’s what fits', () => {
  const reel = () => tuneOf(`${REEL} ${TURN}`);
  assert.deepEqual(put(reel(), 'G | C | G | D\nC | G | D | G'), ['0D | 0G | 0D | 0A | 0G | 0D | 0A | 0D', { many: 8, left: 0, next: null, from: 'G', to: 'D' }]);
  assert.deepEqual(put(T.newTune(), 'G | C | G | D')[1], { many: 4, left: 0, next: 4 }, 'with no notes there’s no telling');
  assert.equal(put(reel(), 'D D G G D D A A\nG G D D A A D D')[0], '0D | 0G | 0D | 0A | 0G | 0D | 0A | 0D');
});

/* ---- In the browser ---- */

const web = station();

test('a file keeps them all, and other programs’ ways of writing them are read; what there’s no name for goes by its kind, and is said', async () => {
  const { t } = each(), p = await web.page();
  await p.goto(web.mock.base + '/notation/');
  const read = (xml) => p.evaluate(async (x) => { const { tune, lost } = (await import('/notation/read.js')).fromXML(new DOMParser().parseFromString(x, 'application/xml')); return { tune, lost: [...lost] }; }, xml);
  const back = await read(toXML(t));
  assert.deepEqual([chords(back.tune), back.lost], [chords(t), []]);
  // kind, what's written there, and what's added (value, alter, type), as MuseScore, Finale, Sibelius and Noteflight have them.
  const symbol = ([kind, text, ...degrees]) => `<harmony><root><root-step>D</root-step></root><kind${text === undefined ? '' : ` text="${text}"`}>${kind}</kind>${degrees.map(([n, alter, type]) => `<degree><degree-value>${n}</degree-value><degree-alter>${alter}</degree-alter><degree-type>${type}</degree-type></degree>`).join('')}</harmony>`;
  const file = (all) => `<score-partwise><part-list><score-part id="P1"><part-name/></score-part></part-list><part id="P1">${all.map((x, k) => `<measure number="${k + 1}">${k ? '' : '<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>'}${symbol(x)}<note><pitch><step>D</step><octave>5</octave></pitch><duration>4</duration><type>whole</type></note></measure>`).join('')}</part></score-partwise>`;
  const cases = [
    [['major', 'add9', [9, 0, 'add']], 'Dadd9'], [['major', undefined, [2, 0, 'add']], 'Dadd9'], [['dominant', undefined, [9, -1, 'add']], 'D7b9'], [['dominant', '7(b9)', [9, -1, 'alter']], 'D7b9'], [['suspended-fourth', '7sus4', [7, 0, 'add']], 'D7sus4'],
    [['dominant', '7sus4', [3, 0, 'subtract'], [4, 0, 'add']], 'D7sus4'], [['major-sixth', undefined, [9, 0, 'add']], 'D6/9'], [['dominant', undefined, [5, 1, 'alter']], 'Daug7'], [['half-diminished', undefined], 'Dm7b5'], [['minor', '-'], 'Dm'], [['major-minor', undefined], 'Dm(maj7)'],
    [['other', 'maj7#11'], 'Dmaj7#11'], [['major-seventh', undefined, [11, 1, 'add']], 'Dmaj7#11'],
  ];
  const got = await read(file(cases.map(([x]) => x)));
  assert.deepEqual([chords(got.tune), got.lost], [cases.map(([, name]) => `0${name}`), []]);
  const odd = await read(file([['dominant', undefined, [13, -1, 'add']], ['Tristan', 'Tristan']]));
  assert.deepEqual([chords(odd.tune), odd.lost.sort()], [['0D7', ''], ['added notes in chord symbols', 'some chord symbols']]);
  await web.done(p);
});

test('over the music they’re called what they’re typed as, with real sharps and flats, and none’s on top of another', async () => {
  const { t, names } = each(), p = await web.page({ viewport: { width: 1200, height: 900 } });
  await p.goto(web.mock.base + '/notation/#t=' + await pack(t));
  await p.waitForSelector('.ns[data-drawn]');
  const labels = await p.$$eval('.ns-sheet text', (all) => all.filter((x) => /^[A-G]/.test(x.textContent)).map((x) => { const { left, right, top } = x.getBoundingClientRect(); return { says: x.textContent, left, right, top }; }));
  assert.deepEqual(labels.map((x) => x.says), names.map((x) => x.replace(/b/g, '♭').replace(/#/g, '♯')));
  labels.forEach((x, k) => { const next = labels[k + 1]; if (next && Math.abs(next.top - x.top) < 5) assert.ok(x.right < next.left, `${x.says} ${next.says}`); });
  await web.done(p);
});

const NOTES = '5 d d f a b a 6 f 5 e e g b a g 6 f 5 g g b g f f 6 a 5 e f g e f e 6 d';
/* A new tune with the song's notes in it (or others), where things can be copied from elsewhere. */
async function open(notes = NOTES, opts) {
  const p = await web.fresh({ permissions: ['clipboard-read', 'clipboard-write'], ...opts });
  p.setDefaultTimeout(8000);
  if (notes) await type(p, notes);
  return p;
}
const copy = (p, text) => p.evaluate((x) => navigator.clipboard.writeText(x), text), now = async (p) => chords(await kept(p)).slice(0, 8).join(' | ');

test('a chart pasted in the chord box goes on from there, and the box goes on after it; a sheet brings its words', async () => {
  const p = await open();
  await type(p, 'Home k');
  await copy(p, 'D | G D');
  await p.keyboard.press('Control+v');
  await p.waitForFunction(() => document.querySelector('.ns-box input')?.value === '');
  await copy(p, 'A7 D');
  await type(p, 'Control+v');
  assert.equal(await now(p), '0D | 0G 96D | 0A7 | 0D |  |  |  | ');
  await p.keyboard.type('Em');
  await type(p, 'Enter Control+z');
  assert.equal(await now(p), '0D | 0G 96D | 0A7 | 0D |  |  |  | ', 'Em was in the fifth measure');
  await p.keyboard.press('Control+z');
  assert.equal(await now(p), '0D | 0G 96D |  |  |  |  |  | ', 'a chart’s undone at once');
  // One chord is pasted as it would be anywhere.
  await type(p, 'Home k');
  await copy(p, 'Bm7');
  await type(p, 'Control+v Enter Home k');
  assert.equal(await now(p), '0Bm7 | 0G 96D |  |  |  |  |  | ');
  await copy(p, (TIN + RING).replace(/[DGA](?= |\n)/g, (c) => ({ D: 'G', G: 'C', A: 'D' })[c]));
  await p.keyboard.press('Control+v');
  await p.waitForSelector('.ns-status:has-text("The chords were in G, so they’re in D now")');
  assert.equal(await now(p), SONG);
  assert.equal(words(await kept(p))[1], 'up the hill,');
  assert.equal(await p.locator('.ns-box').count(), 0, 'and at the end of the tune the box closes');
  // Words that aren't a sheet's have no chords in them.
  await type(p, 'Home k');
  await copy(p, 'Tin man, red hat');
  await p.keyboard.press('Control+v');
  await p.waitForSelector('.ns-status:has-text("There are no chords in that")');
  await type(p, 'Escape Control+l');
  await copy(p, 'Bm | Em | A | D');
  await p.keyboard.press('Control+v');
  assert.match(await now(p), /^0Bm \| 0Em \| 0A \| 0D \| 0G/, 'a chart does as well in Lyrics');
  await web.done(p);
});

test('what’s pasted on the music is whatever was copied last: notes from here, or words, chords or ABC from anywhere', async () => {
  const p = await open();
  // From the end of the tune it's for all of it, and then it goes on from there.
  await copy(p, 'D | G D | A | D');
  await p.keyboard.press('Control+v');
  assert.equal(await now(p), '0D | 0G 96D | 0A | 0D |  |  |  | ');
  await copy(p, 'G | D | A | D');
  await p.keyboard.press('Control+v');
  assert.equal(await now(p), SONG);
  await type(p, 'Home');
  await copy(p, plain(TIN));
  await p.keyboard.press('Control+v');
  await p.waitForFunction(() => document.querySelector('.ns-sheet').textContent.includes('sleep'));
  await copy(p, plain(RING));
  await p.keyboard.press('Control+v');
  await p.waitForFunction(() => document.querySelector('.ns-sheet').textContent.includes('sound'));
  assert.deepEqual(words(await kept(p)).slice(0, 8), ['Tin man, red hat,', 'up the hill,', 'old black cat is', 'sleep- ing still.', 'Ring the bell and', 'ring it well,', 'hear it sound a-', 'cross the dell.']);
  // Another verse goes under it.
  await type(p, 'Home');
  await copy(p, plain(HEN));
  await p.keyboard.press('Control+v');
  await p.waitForFunction(() => document.querySelector('.ns-sheet').textContent.includes('Fat'));
  assert.equal(words(await kept(p))[0], 'Tin/Fat man,/hen, red/blue hat,/door,');
  // Notes copied here since are what's pasted, and still are when what was copied after them is nothing for a tune.
  await type(p, 'Home Shift+ArrowRight Control+c');
  await p.waitForFunction(async () => /^X:1/.test(await navigator.clipboard.readText()));
  await type(p, 'End Control+v');
  const ends = async () => music(await kept(p))[8];
  assert.equal(await ends(), 'D5:48 D5:48 r:96');
  await copy(p, 'https://example.com/tunes');
  await type(p, 'Control+z End Control+v');
  assert.equal(await ends(), 'D5:48 D5:48 r:96');
  // A tune's ABC fills a new one, or goes where he is in one that's begun.
  await p.click('text=‹ Tunes');
  await p.click('button:text-is("New tune")');
  await p.waitForSelector('.ns[data-drawn]');
  await copy(p, 'X:1\nT:Up and Down\nM:3/4\nL:1/4\nK:G\n"G"G A B | "D7"d3 |]');
  await p.keyboard.press('Control+v');
  let t = await kept(p);
  assert.deepEqual([t.title, t.key, t.time, music(t), chords(t)], ['Up and Down', 1, [3, 4], ['G4:48 A4:48 B4:48', 'D5:144'], ['0G', '0D7']]);
  await type(p, 'End Control+v');
  t = await kept(p);
  assert.deepEqual(music(t).slice(0, 4), ['G4:48 A4:48 B4:48', 'D5:144', 'G4:48 A4:48 B4:48', 'D5:144']);
  await web.done(p);
});

test('with a finger, Paste takes what was copied elsewhere when nothing’s been copied here', async () => {
  const p = await open('', { hasTouch: true, viewport: { width: 1180, height: 820 } }), paste = () => p.tap('.ns-foot button:text-is("Paste")');
  await copy(p, 'D | G | A | D');
  await paste();
  await p.waitForFunction(() => document.querySelector('.ns-sheet').textContent.includes('G'));
  assert.equal(await now(p), '0D | 0G | 0A | 0D |  |  |  | ');
  await copy(p, 'https://example.com');
  await paste();
  await p.waitForSelector('.ns-status:has-text("Nothing copied yet")');
  await web.done(p);
});
