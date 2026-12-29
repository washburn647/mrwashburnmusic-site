/* What a note's head says it is, in Notation Station: clapped or spoken, strummed, in parentheses; a staff of strums, and one
   of hands and feet; and notes that are only sticks. How they're written and what they sound like, and that they're the same
   through a link, ABC, MIDI and a file; then the keys, tiles and pads that write them, in Chromium. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as T from '../notation/tune.js';
import * as K from '../notation/marks.js';
import * as S from '../notation/staves.js';
import { BODY, KIT, STRUM, inKit, soundName } from '../notation/sounds.js';
import { performance as perform, playedBy } from '../notation/perform.js';
import { strumAt } from '../notation/backing.js';
import { fromABC, toABC } from '../notation/abc.js';
import { toText, fromText } from '../notation/link.js';
import { fromMidi, toMidi } from '../notation/midifile.js';
import { toXML } from '../notation/xml.js';
import { beams } from '../notation/beams.js';
import { eventsOf, strumsIn } from '../notation/blocks.js';
import { startFor, like } from '../notation/starts.js';
import { music, n, fill, sing, station, type, kept, settled } from './notation-page.mjs';

const { devices } = createRequire(import.meta.url)('playwright');
const at = (m, i) => ({ m, i }), copy = (x) => JSON.parse(JSON.stringify(x));
/** Each measure's events of a line, as far as there are any: how long each is, ~ when it's tied, and its marks: '48x 24~ r96'. */
const kinds = (tune, v = 0) => T.line(tune, v).measures.slice(0, T.lastUsed(tune) + 1).map((M) => M.ev.map((e) => `${e.p.length ? '' : 'r'}${e.len}${e.tie ? '~' : ''}${(e.marks || []).join('+')}`).join(' '));
/** What a tune's performance has of some measure: each time, with the keys there, in the order they come. */
function heard(tune, m = 0) {
  const by = new Map();
  for (const x of perform(tune).notes.filter((q) => q.m === m)) by.set(x.t, [...(by.get(x.t) || []), x]);
  return [...by].sort((a, b) => a[0] - b[0]);
}
const does = (name) => { const { n: line, a } = BODY.find((x) => x.name === name); return { n: line, a }; };
/** A tune with chords, and strums under it: down, down up, down up, muted. */
function strummed() {
  const t = T.newTune({ title: 'Over the Gate', key: 2, measures: 2 });
  fill(t, 'D5:96 A4:96 B4:96 A4:96');
  t.measures.length = 2;
  T.setChord(t, { m: 0, t: 0 }, 'D'); T.setChord(t, { m: 0, t: 96 }, 'G'); T.setChord(t, { m: 1, t: 0 }, 'A7');
  const v = S.addStaff(t, 0, { rhythm: true, hit: STRUM });
  for (const m of [0, 1]) T.fillBar(T.line(t, v), m, eventsOf('qveve^eve^qx', { n: 34, a: 0 }));
  return t;
}
/** Every kind of head there is, on a tune. */
function headed() {
  const t = T.newTune({ title: 'Heads', key: 0, measures: 3 });
  fill(t, 'C5:48 E5:48 G5:48 C5:48 B4:24 B4:24 B4:48 G5:96 C5:192');
  t.measures.length = 3;
  T.tie(t, at(1, 3));
  [['x', at(0, 0), at(0, 1)], ['diamond', at(0, 2), at(0, 2)], ['parens', at(0, 2), at(0, 3)], ['slash', at(1, 0), at(1, 2)], ['parens', at(1, 1), at(1, 1)]].forEach(([k, a, b]) => K.mark(t, a, b, k));
  return t;
}

test('a note’s head is one of its marks, on all of it when it’s held; a drum has its own', () => {
  const t = headed();
  assert.deepEqual(kinds(t), ['48x 48x 48diamond+parens 48parens', '24slash 24slash+parens 48slash 96', '192']);
  assert.deepEqual([K.headIn(t.measures[0].ev[0]), K.headIn(t.measures[0].ev[3])], ['x', '']);
  // One head to a note, and it goes when they all have it.
  K.mark(t, at(0, 0), at(0, 2), 'slash');
  assert.deepEqual(t.measures[0].ev.slice(0, 3).map(K.headIn), ['slash', 'slash', 'slash']);
  K.mark(t, at(0, 0), at(0, 2), 'slash');
  assert.deepEqual(t.measures[0].ev.slice(0, 3).map(K.headIn), ['', '', '']);
  const held = T.newTune({ key: 0, measures: 2 });
  fill(held, 'C5:96 G4:96 G4:96 C5:96');
  T.tie(held, at(0, 1));
  K.mark(held, at(0, 1), at(0, 1), 'x');
  assert.deepEqual(kinds(held), ['96 96~x', '96x 96']);
  T.setClef(held, 'drums');
  const before = copy(held);
  assert.ok(!K.mark(held, at(0, 0), at(0, 0), 'x'));
  assert.deepEqual(copy(held), before);
});

test('strums go on each beat of the rests he means, in the middle of the staff, and never over notes', () => {
  const t = T.newTune({ key: 2, measures: 3 });
  T.setPickup(t, 48);
  fill(t, 'A4:48 D5:72');
  assert.equal(K.strumRests(t, at(1, 0), at(1, 1), false), false);
  assert.equal(K.strumRests(t, at(1, 1), at(1, t.measures[1].ev.length - 1), false), true);
  // What's left of a beat, then the beats.
  assert.deepEqual(kinds(t)[1], '72 24slash 48slash 48slash');
  assert.deepEqual(t.measures[1].ev.slice(1).map((e) => e.p), Array(3).fill([{ n: 34, a: 0 }]));
  const six = T.newTune({ key: 0, time: [6, 8], measures: 1 });
  T.setClef(six, 'bass');
  K.strumRests(six, at(0, 0), at(0, 0), true);
  assert.deepEqual([kinds(six), six.measures[0].ev.map((e) => e.p[0].n)], [['72 72'], [22, 22]]);
});

test('a strum is the chord that’s on, down on the beats and up between them, as the strings go', () => {
  const t = strummed(), [one, two, and, three, , four] = heard(t).map(([, list]) => list.filter((x) => x.v !== 0));
  assert.deepEqual(heard(t).map(([when]) => when), [0, 1, 1.5, 2, 2.5, 3]);
  // A guitar's D, from the lowest string; up, only the highest strings, from the top.
  assert.deepEqual([one, two, and].map((l) => l.map((x) => x.midi)), [[50, 57, 62, 66], [50, 57, 62, 66], [66, 62, 57]]);
  assert.ok(one.every((x, k) => x.by === 'guitar' && Math.abs(x.late - 0.012 * k) < 1e-9 && !x.dead));
  assert.ok(and[0].vol < one[0].vol);
  assert.equal(three[0].midi % 12, 7, 'the G comes in where it’s written');
  assert.ok(four.every((x) => x.dead && x.gate < 0.2));
  // Nobody else plays the chords there, but they do where no strums are written.
  assert.ok(perform(t).notes.every((x) => x.v !== undefined));
  for (const e of t.measures[1].lines[0]) { e.p = []; delete e.marks; }
  assert.ok(perform(t).notes.some((x) => x.m === 1 && x.v !== undefined) && perform(t).notes.every((x) => x.v !== undefined), 'a rest on a staff of strums is a silence');
  t.measures[0].lines[0] = t.measures[1].lines[0];
  assert.ok(perform(t).notes.some((x) => x.v === undefined));
});

test('whoever plays the chords strums them, or the staff’s own instrument; and in the key’s chord before there are any', () => {
  const t = strummed(), by = (tune) => [...new Set(perform(tune).notes.filter((x) => x.by).map((x) => x.by))];
  assert.deepEqual(by(t), ['guitar']);
  t.chordsBy = 'ukulele';
  assert.deepEqual([by(t), heard(t)[0][1].filter((x) => x.by).map((x) => x.midi % 12)], [['ukulele'], [9, 2, 6, 9]]);
  t.chordsBy = 'none';
  assert.deepEqual(by(t), ['guitar'], 'what’s written is played, though nobody plays along');
  // Slashes on a banjo's own staff.
  const own = T.newTune({ key: 1, measures: 1 });
  S.setSound(own, 0, { sound: 'banjo' });
  K.strumRests(own, at(0, 0), at(0, 0), false);
  assert.deepEqual(by(own), ['banjo']);
  assert.deepEqual([...new Set(heard(own)[0][1].map((x) => x.midi % 12))].sort((a, b) => a - b), [2, 7, 11], 'G, before any chord');
  Object.assign(own, { key: 0, mode: 'minor' });
  own.key = 0;
  assert.deepEqual([...new Set(strumAt(own, 'guitar', 0, 0).keys.map((x) => x % 12))].sort((a, b) => a - b), [0, 4, 9], 'A minor');
});

test('a hand goes by sixteenths in a beat that has them, by thirds in a triplet, and as a bow’s mark says', () => {
  const ways = (text, time) => {
    const t = T.newTune({ key: 0, time, measures: 1 });
    T.setChord(t, { m: 0, t: 0 }, 'C');
    Object.assign(t, { rhythm: true, hit: STRUM });
    T.fillBar(t, 0, eventsOf(text, { n: 34, a: 0 }));
    return heard(t).map(([, l]) => (l[1].midi > l[0].midi ? 'D' : 'U')).join('');
  };
  assert.deepEqual([ways('qeeqee'), ways('qeessssq'), ways('eeeeee', [6, 8]), ways('(eee)qqq'), ways('q^evevqq')], ['DDUDDU', 'DDUDUDUD', 'DDDDDD', 'DUDDDD', 'UDDDD']);
});

test('a clap is a clap, a word that’s said is a tap, a note in parentheses is quieter, and one by itself sounds the same', () => {
  const t = headed(), [[, [clap]], , [, [soft]], [, [aside]]] = heard(t);
  assert.deepEqual([clap.by, soft.by, aside.by], ['clap', undefined, undefined]);
  assert.ok(aside.vol < clap.vol);
  sing(t, at(0, 0), 0, 'Hey you');
  assert.deepEqual(heard(t).slice(0, 2).map(([, [x]]) => x.by), ['claves', 'claves']);
  assert.deepEqual([playedBy(t, 0, at(0, 0)), playedBy(t, 0, at(0, 2))], [{ by: 'claves' }, null]);
  const strum = playedBy(t, 0, at(1, 0));
  assert.deepEqual([strum.by, strum.dead, strum.keys.length > 3], ['guitar', false, true]);
  // On a staff of strums, a rest he's about to write on has a strum's sound too.
  const u = strummed();
  assert.deepEqual([playedBy(u, 1, at(0, 5)).dead, playedBy(u, 0, at(0, 0))], [true, null]);
  assert.equal(soundName(STRUM), 'Strummed chords');
});

test('hands and feet: a letter for each, up and down from one to the next, and what notes and a drum set’s become', () => {
  const t = T.newTune({ key: 0, measures: 1 });
  fill(t, 'C4:48 G4:48 C5:48 E5:48');
  t.measures.length = 1;
  T.setClef(t, 'body');
  const names = (tune = t) => tune.measures[0].ev.map((e) => e.p.map((x) => inKit(x).name).join('+'));
  assert.deepEqual([t.clef, t.kit, S.staves(t)[0].kit, S.keyless(t)], ['drums', 'body', 'body', true]);
  assert.deepEqual(names(), ['Stamp', 'Pat', 'Clap', 'Snap']);
  assert.deepEqual([...'CDEFGAB'].map((k) => { const at = T.nearest('CDEFGAB'.indexOf(k), 0, t); return at === undefined ? '' : inKit({ n: at, a: -1 }).name; }), ['Clap', '', 'Snap', 'Stamp', '', 'Pat', '']);
  T.move(t, at(0, 0), 1); T.move(t, at(0, 2), -1);
  assert.deepEqual(names(), ['Pat', 'Pat', 'Pat', 'Snap']);
  assert.ok(!T.move(t, at(0, 3), 1), 'nothing’s higher than a snap');
  assert.deepEqual(perform(t).notes.map((x) => x.midi), ['Pat', 'Pat', 'Pat', 'Snap'].map((x) => T.midi(does(x))));
  T.setClef(t, 'drums');
  assert.deepEqual([t.kit, names().every((x) => KIT.some((d) => d.name === x))], [undefined, true]);
  T.setClef(t, 'body');
  assert.ok(names().every((x) => BODY.some((d) => d.name === x)));
  T.setClef(t, 'treble');
  assert.deepEqual([t.clef, t.kit, t.measures[0].ev.every((e) => e.p[0].a === 0)], [undefined, undefined, true], 'they’re ordinary notes again');
});

test('a whole measure of something goes in its place: a pickup has the end of it, and the chords stay', () => {
  const t = strummed(), L = T.line(t, 1), had = copy(t.measures.map((M) => M.chords));
  T.fillBar(L, 0, eventsOf('qvqvqvqv', { n: 34, a: 0 }));
  assert.deepEqual([kinds(t, 1)[0], copy(t.measures.map((M) => M.chords))], ['48down-bow 48down-bow 48down-bow 48down-bow', had]);
  const up = T.newTune({ key: 0, measures: 2, rhythm: true });
  T.setPickup(up, 72);
  T.fillBar(up, 0, eventsOf('qveve^eve^qv', { n: 34, a: 0 }));
  assert.equal(kinds(up)[0], '24up-bow 48down-bow');
  // Held into one that's written over, it isn't any more.
  const held = T.newTune({ key: 0, measures: 2 });
  fill(held, 'C5:192 C5:192');
  T.tie(held, at(0, 0));
  T.fillBar(held, 1, eventsOf('qqqq', { n: 34, a: 0 }));
  assert.deepEqual(kinds(held), ['192', '48 48 48 48']);
  // There's one for every time there is, and it always fits.
  for (const time of T.TIMES) {
    const list = strumsIn(T.newTune({ key: 0, time: T.timeFrom(time), measures: 1 }));
    assert.ok(list.length > 3 && list.some(([x]) => x[0] === '|') === !['7/8'].includes(time) && list.every(([, ev]) => ev.reduce((sum, e) => sum + e.len, 0) <= T.full({ time: T.timeFrom(time), measures: [{}] })), time);
  }
});

test('eighths are beamed by the beat on a rhythm and on sticks, and four together everywhere else', () => {
  const t = T.newTune({ key: 0, measures: 1 }), say = () => beams(t, 0).map(([x = '-']) => x[0]).join('');
  fill(t, 'G4:24 G4:24 G4:24 G4:24 G4:24 G4:24 G4:24 G4:24');
  t.measures.length = 1;
  assert.equal(say(), 'bccebcce');
  S.setSticks(t, 0, true);
  assert.equal(say(), 'bebebebe');
  S.setSticks(t, 0, false); S.showRhythm(t, 0, true);
  assert.equal(say(), 'bebebebe');
  S.setSound(t, 0, { sound: STRUM });
  assert.equal(say(), 'bccebcce', 'strums, by the half measure as they’re counted');
  S.setSound(t, 0, { sound: 'claves' });
  t.time = [2, 2];
  assert.equal(say(), 'bccebcce', 'the beat’s a half note');
});

test('sticks are for notes and rhythms, not for drums or strums; staves that are joined have them together', () => {
  const t = strummed();
  for (const v of [0, 1]) S.setSticks(t, v, true);
  assert.deepEqual(S.staves(t).map((s) => s.sticks), [true, false]);
  S.setSound(t, 1, { sound: 'claves' });
  assert.deepEqual(S.staves(t).map((s) => s.sticks), [true, true]);
  T.setClef(t, 'drums');
  assert.equal(S.staves(t)[0].sticks, false);
  const piano = startFor('piano');
  S.setSticks(piano, 1, true);
  assert.deepEqual([piano.sticks, S.staves(piano).map((s) => s.sticks)], [true, [true, true]]);
  S.removeStaff(piano, 0);
  assert.deepEqual([piano.sticks, piano.clef], [true, 'bass']);
  assert.equal(like(piano).sticks, true);
  // A worksheet that asks what the notes are has them on a staff.
  assert.deepEqual(['abc', 'recorder', 'du', 'notes'].map((is) => !!S.toName(copy(piano), is).sticks), [false, false, true, true]);
});

test('a file has the notes that sticks are of, and says that’s what they are; only the page is drawn with them', () => {
  const t = T.newTune({ title: 'Up the Hill', key: 0, time: [2, 4], measures: 2 });
  fill(t, 'G4:48 E4:48 C4:96');
  t.measures.length = 2;
  const plain = toXML(t);
  S.setSticks(t, 0, true);
  assert.equal(toXML(t).replace(/<miscellaneous>.*<\/miscellaneous>/, ''), plain);
  assert.match(toXML(t), /<miscellaneous-field name="sticks">yes</);
  const page = toXML(t, { lines: new Set() });
  assert.match(page, /<sign>percussion<\/sign>/);
  assert.equal(page.match(/<unpitched>/g).length, 3);
});

test('all of it is the same through a link and through ABC, but for what ABC has no way to say', () => {
  const body = startFor('body');
  body.title = 'Stamp and Clap';
  body.measures.length = 1;
  T.fillBar(body, 0, eventsOf('qeeqq', does('Stamp')));
  body.measures[0].ev[3].p = [does('Snap')]; body.measures[0].ev[4].p = [does('Stamp'), does('Clap')];
  const stuck = Object.assign(headed(), { sticks: true });
  for (const [name, t] of Object.entries({ heads: headed(), strums: strummed(), body, stuck })) assert.deepEqual(copy(fromText(toText(t))), copy(t), name);
  assert.throws(() => fromText(toText(body).replace('"body"', '"feet"')));
  for (const [name, t] of Object.entries({ heads: headed(), strums: strummed(), body })) {
    const got = fromABC(toABC(t)).tune;
    assert.deepEqual([music(got), kinds(got), S.staves(got).map((s) => [s.sound, s.kit])], [music(t), kinds(t), S.staves(t).map((s) => [s.sound, s.kit])], name);
    if (t.lines) assert.deepEqual(kinds(got, 1), kinds(t, 1), name);
  }
  const midi = fromMidi(toMidi(body)).tune;
  assert.deepEqual([midi.kit, music(midi)], ['body', music(body)]);
});

/* ---- On the page ---- */

const web = station(), { fresh, done } = web;
const status = (p) => p.textContent('.ns-status'), here = (p) => p.getAttribute('.ns', 'data-at');
const menu = (p, name) => p.click(`.ns-set details:has(> summary:text-matches("^${name}")) > summary`);
/** How many heads are drawn, or rests, and stems, and clefs. */
const drawn = (p) => p.evaluate(() => ({ heads: document.querySelectorAll('.vf-note > .vf-notehead').length, stems: document.querySelectorAll('.vf-measure path.vf-stem').length, clefs: document.querySelectorAll('.vf-clef').length }));

test('a file has all of it, and the heads other programs write are the same ones', async () => {
  const p = await fresh();
  const back = (xml) => p.evaluate(async (x) => { const { fromXML } = await import('/notation/read.js'), { toXML } = await import('/notation/xml.js'); const got = fromXML(new DOMParser().parseFromString(x, 'application/xml')); return { ...got, lost: [...got.lost], xml: toXML(got.tune) }; }, xml);
  const body = startFor('body');
  body.measures.length = 1;
  T.fillBar(body, 0, eventsOf('qeeqq', does('Clap')));
  const stuck = startFor('song');
  S.setSticks(stuck, 1, true); S.setSticks(stuck, 0, true);
  fill(stuck, 'C5:192');
  for (const [name, t] of Object.entries({ heads: headed(), strums: strummed(), body, stuck })) {
    const got = await back(toXML(t));
    assert.deepEqual([got.lost, got.xml], [[], toXML(t)], name);
    assert.deepEqual([got.tune.measures, S.staves(got.tune)], copy([t.measures.slice(0, T.lastUsed(t) + 1), S.staves(t)]), name);
  }
  // A strum is in the middle of the staff, whatever note it was; a note without a pitch, and one in parentheses.
  const high = T.newTune({ key: 0, measures: 1 });
  fill(high, 'A5:192');
  K.mark(high, at(0, 0), at(0, 0), 'slash');
  assert.match(toXML(high), /<step>B<\/step><octave>4<\/octave>.*<notehead>slash<\/notehead>/s);
  const other = (heads) => `<score-partwise><part-list><score-part id="P1"><part-name>Voice</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
${heads.map((x) => `<note><pitch><step>B</step><octave>4</octave></pitch><duration>1</duration><voice>1</voice><type>quarter</type>${x}</note>`).join('')}</measure></part></score-partwise>`;
  const got = await back(other(['<notehead>x</notehead>', '<notehead>cross</notehead>', '<notehead filled="yes">slash</notehead>', '<notehead parentheses="yes">normal</notehead>']));
  assert.deepEqual([got.lost, kinds(got.tune)], [[], ['48x 48x 48slash 48parens']]);
  await done(p);
});

test('strums: D, U and X, whole patterns that fill the measure he’s in or all he selected, and what there’s no use for says so', async () => {
  const p = await fresh({ viewport: { width: 1280, height: 900 } });
  await type(p, '4 d f a f d f a f g b g e');
  await menu(p, 'Staff'); await p.click('button:text-is("Add strums")');
  await type(p, '5 d 4 d u 5 x Shift+Q');
  const evs = async () => kinds(await kept(p), 1);
  assert.deepEqual(await evs(), ['48down-bow 24down-bow 24up-bow 48x r48', 'r192']);
  assert.equal(await here(p), '1,0');
  // A pattern, and the one after it; then another in all he selected, which stay selected to try the next.
  const tiles = p.locator('.ns-blocks button.whole');
  await tiles.nth(1).click(); await tiles.nth(0).click();
  assert.deepEqual([(await evs()).slice(1), await here(p)], [['48down-bow 24down-bow 24up-bow 48down-bow 24down-bow 24up-bow', '48down-bow 48down-bow 48down-bow 48down-bow'], '3,0']);
  await p.keyboard.press('Control+a'); await tiles.nth(0).click();
  assert.deepEqual([await evs(), await p.getAttribute('.ns', 'data-sel')], [Array(3).fill('48down-bow 48down-bow 48down-bow 48down-bow'), '0,0 2,3']);
  await p.keyboard.press('Control+z');
  assert.equal((await evs())[0], '48down-bow 24down-bow 24up-bow 48x r48');
  await type(p, 'Escape Home ArrowUp');
  assert.equal(await status(p), 'There’s no high or low on this staff');
  await settled(p);
  assert.ok(await p.isVisible('.ns-set button:text-is("Strums")'));
  // Which way each goes is under it in letters, over the count if that's there. A file has a bow's marks.
  const under = () => p.$$eval('.ns-name', (l) => l.sort((a, b) => a.getAttribute('y') - b.getAttribute('y')).map((x) => x.textContent).join(' '));
  assert.equal(await under(), 'D D U D D U D D U D D D D');
  await menu(p, 'View'); await p.click('button:text-is("1 & 2 &")'); await settled(p);
  assert.equal(await under(), '1 & 2 & 3 & 4 & 1 & 2 & (3) D D U D D U D D U D D D D 1 2 & 3 (4) 1 2 & 3 4 & 1 2 3 4');
  assert.equal(toXML(await kept(p)).match(/<(down|up)-bow\/>/g).length, 13);
  // Nobody else plays the chords there.
  const tune = await kept(p);
  assert.deepEqual([S.staves(tune)[1].sound, tune.lines[0].name], [STRUM, undefined]);
  await done(p);
});

test('on a tune: X is a clap, Shift+X strums the beats, ( puts one in parentheses, and a letter over a strum is a note again', async () => {
  const p = await fresh({ viewport: { width: 1180, height: 820 } });
  await type(p, '5 d f a d ArrowLeft x');
  assert.deepEqual(kinds(await kept(p)), ['48 48 48 48x']);
  await type(p, 'x ( ArrowRight Shift+X');
  assert.deepEqual([kinds(await kept(p)), await here(p)], [['48 48 48 48parens', '48slash 48slash 48slash 48slash'], '2,0']);
  await type(p, 'ArrowLeft ArrowUp');
  assert.equal(await status(p), 'A strum has no high or low');
  await settled(p);
  // Nor with a mouse.
  const { x, y } = await p.evaluate(() => { const r = [...document.querySelectorAll('.vf-stavenote')][7].querySelector('.vf-notehead').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 1, y - 40, { steps: 4 });
  assert.equal(await status(p), 'A strum has no high or low');
  await p.mouse.up();
  await type(p, 'a');
  const t = await kept(p);
  assert.deepEqual([kinds(t)[1], T.midi(t.measures[1].ev[3].p[0])], ['48slash 48slash 48slash 48', 69]);
  await done(p);
});

test('on an iPad: hands and feet from their pads, with what each is under it', async () => {
  const p = await fresh({ ...devices['iPad (gen 7) landscape'], defaultBrowserType: undefined });
  await p.tap('.ns-set details:has(> summary:text-matches("^Staff")) > summary'); await p.tap('button:text-is("Body percussion")');
  assert.deepEqual(await p.$$eval('.ns-pads button', (l) => l.map((b) => b.firstChild.textContent)), ['Snap', 'Clap', 'Pat', 'Stamp']);
  for (const name of ['Stamp', 'Stamp', 'Clap', 'Snap']) await p.tap(`.ns-pads button:has-text("${name}")`);
  await p.tap('.ns-set details:has(> summary:text-is("View")) > summary');
  assert.ok(await p.isHidden('.ns-look button:text-is("Do re mi")'));
  await p.tap('.ns-look button:text-is("Names")');
  const t = await kept(p);
  assert.deepEqual([t.kit, t.names, t.measures[0].ev.slice(0, 4).map((e) => inKit(e.p[0]).name)], ['body', 'abc', ['Stamp', 'Stamp', 'Clap', 'Snap']]);
  await settled(p);
  assert.deepEqual(await p.$$eval('.ns-name', (l) => l.map((x) => x.textContent)), ['stamp', 'stamp', 'clap', 'snap']);
  await done(p);
});

test('sticks: a tune’s have do re mi under them, only a longer note has its head, and what he writes is where he was', async () => {
  const p = await fresh({ viewport: { width: 1180, height: 820 } });
  await type(p, '5 a f 4 a a 5 f 4 b b a f 6 d'); await settled(p);
  const was = await drawn(p);
  assert.equal(was.clefs, 2);
  await menu(p, 'View'); await p.click('.ns-look button:text-is("Sticks")'); await p.keyboard.press('Escape'); await settled(p);
  let t = await kept(p);
  assert.deepEqual([t.sticks, t.names], [true, 'solfa']);
  assert.deepEqual(await drawn(p), { heads: was.heads - 9, stems: was.stems, clefs: 0 });
  // Each stick is over the middle of what it's called, and the tempo's still on the page.
  const off = await p.evaluate(() => { const mid = (el) => { const r = el.getBoundingClientRect(); return r.x + r.width / 2; }; return Math.abs(mid(document.querySelector('.vf-measure path.vf-stem')) - mid(document.querySelector('.ns-name'))); });
  assert.ok(off < 1.5, `${off}`);
  assert.ok(await p.evaluate(() => document.querySelector('.vf-stavetempo').getBoundingClientRect().left >= document.querySelector('.ns-paper svg, .ns-music svg').getBoundingClientRect().left));
  // A click where there's nothing yet has the last note there was; and off, the names it put there go too.
  const at4 = await p.evaluate(() => { const r = document.querySelectorAll('.vf-measure')[4].getBoundingClientRect(); return { x: r.x + 30, y: r.y + 20 }; });
  await p.mouse.click(at4.x, at4.y);
  t = await kept(p);
  assert.deepEqual([music(t)[4], S.staves(t)[0].sticks], ['D4:96 r:96', true]);
  await menu(p, 'View'); await p.click('.ns-look button:text-is("Sticks")');
  t = await kept(p);
  assert.deepEqual([t.sticks, t.names], [undefined, undefined]);
  await done(p);
});

test('a rhythm’s tiles are sticks when it is, and a worksheet that asks what the notes are has them on a staff', async () => {
  const p = await fresh({ viewport: { width: 1180, height: 820 } }), stick = async () => { await menu(p, 'View'); await p.click('.ns-look button:text-is("Sticks")'); await p.keyboard.press('Escape'); };
  await type(p, '5 a f a f');
  await stick(); await settled(p);
  const sheet = (is) => p.evaluate(async (is) => {
    const { worksheet } = await import('/notation/print.js'), { get } = await import('/notation/store.js'), { tune } = await get(location.hash.slice(1)), host = document.createElement('div');
    host.className = 'ns-print'; document.body.append(host);
    await worksheet(host, tune, { is, size: '1' });
    const n = host.querySelectorAll('.vf-notehead').length;
    host.remove();
    return n;
  }, is);
  await kept(p);
  assert.deepEqual([await sheet('solfa'), await sheet('ta')], [4, 0]);
  await menu(p, 'Staff'); await p.click('button:text-is("Rhythm")');
  const heads = () => p.$$eval('.ns-blocks button', (l) => l[0].querySelectorAll('ellipse').length);
  await settled(p);
  assert.equal(await heads(), 0);
  await stick();
  await p.waitForFunction(() => document.querySelector('.ns-blocks button ellipse'));
  assert.equal(await heads(), 1);
  await done(p);
});

test('cards keep what kind of note each is, so two patterns that only go the other way are two cards', async () => {
  const p = await fresh(), t = T.newTune({ key: 0, time: [2, 4], measures: 4 });
  Object.assign(t, { rhythm: true, hit: STRUM });
  ['qveve^', 'qve^ev', 'qveve^', 'qxqv'].forEach((text, m) => T.fillBar(t, m, eventsOf(text, { n: 34, a: 0 })));
  K.mark(t, at(0, 0), at(0, 0), 'accent');
  const list = await p.evaluate(async (tune) => (await import('/notation/cards.js')).pieces(tune, 1), copy(t));
  assert.deepEqual(list.map((x) => kinds(x)[0]), ['48down-bow 24down-bow 24up-bow', '48down-bow 24up-bow 24down-bow', '48x 48down-bow']);
  await done(p);
});
