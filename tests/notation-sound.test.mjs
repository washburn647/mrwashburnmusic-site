/* What a tune sounds like in Notation Station: each staff's instrument and how loud it is
   (sounds.js), someone playing along from the chord symbols (backing.js), eighths that swing
   (perform.js), and the menu they're chosen from (mix.js). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from '../notation/tune.js';
import * as S from '../notation/staves.js';
import * as K from '../notation/marks.js';
import * as F from '../notation/form.js';
import { SOUNDS, soundFrom } from '../notation/sounds.js';
import { PLAYERS, STYLES, strums } from '../notation/backing.js';
import { performance as perform } from '../notation/perform.js';
import { toXML } from '../notation/xml.js';
import { pack, unpack } from '../notation/link.js';
import { fill, station, kept, type, settled } from './notation-page.mjs';

const LETTERS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const say = (m) => LETTERS[m % 12] + (Math.floor(m / 12) - 1);
/* A measure's chords as they're played: '0 D3 | 48 A3 D4 F#4 A4'. */
const played = (tune, m, end) => {
  const at = new Map();
  for (const x of strums(tune, m, end)) at.set(x.t, [...(at.get(x.t) || []), say(x.midi)]);
  return [...at].map(([t, list]) => `${t} ${list.join(' ')}`).join(' | ');
};
/* A tune with these chords: 'D, G 96:A7' (a measure's between commas). */
function chorded(text, more = {}) {
  const bars = text.split(','), tune = T.newTune({ measures: bars.length, ...more });
  bars.forEach((b, m) => b.trim().split(' ').filter(Boolean).forEach((c) => { const [, t = 0, name] = /^(?:(\d+):)?(.+)$/.exec(c); assert.ok(T.setChord(tune, { m, t: Number(t) }, name)); }));
  return tune;
}
const near = (a, b) => assert.ok(a.length === b.length && a.every((x, k) => Math.abs(x - b[k]) < 0.001), `${a} is not ${b}`);

test('chord symbols play boom-chuck, as the time signature goes', () => {
  assert.equal(played(chorded('D'), 0), '0 D3 | 48 A3 D4 F#4 A4 | 96 A2 | 144 A3 D4 F#4 A4', 'the root and the fifth in turn');
  assert.equal(played(chorded('G', { time: [2, 4] }), 0), '0 G2 | 24 G3 B3 D4 G4 | 48 D3 | 72 G3 B3 D4 G4', 'twice as fast');
  assert.equal(played(chorded('E', { time: [2, 2] }), 0), '0 E2 | 48 Ab3 B3 E4 Ab4 | 96 B2 | 144 Ab3 B3 E4 Ab4');
  const jig = chorded('Em', { time: [6, 8] });
  assert.equal(played(jig, 0), '0 E2 | 48 G3 B3 E4 G4 | 72 B2 | 120 G3 B3 E4 G4');
  assert.equal(played(chorded('A', { time: [7, 8] }), 0).split(' | ').map((x) => x.split(' ').slice(0, x.split(' ').length > 2 ? 1 : 2).join(' ')).join(' '), '0 A2 24 48 E2 72 96 A2 120 144');
  const waltz = chorded('C, , F, F', { time: [3, 4] });
  assert.deepEqual([0, 1, 2, 3].map((m) => played(waltz, m).split(' | ')[0]), ['0 C3', '0 G2', '0 F2', '0 F2'], 'from measure to measure, till there’s another chord');
  assert.match(played(waltz, 1), /48 .* \| 96 /);
  // Of its own length, or half of one split in two, a measure has as much of it as there's room for.
  const crooked = chorded('D, D, D');
  T.resize(crooked, 0, 144); T.resize(crooked, 1, 240);
  assert.deepEqual([0, 1].map((m) => played(crooked, m).split(' | ').map((x) => x.split(' ')[0]).join(' ')), ['0 48 96', '0 48 96 144 192']);
  const split = chorded('D');
  fill(split, 'D5:48 D5:48 D5:48 D5:48');
  assert.ok(T.split(split, { m: 0, i: 1 }));
  assert.deepEqual([0, 1].map((m) => played(split, m)), ['0 D3', '0 A3 D4 F#4 A4 | 48 A2 | 96 A3 D4 F#4 A4'], 'on from the first half');
});

test('other ways to play the chords, and double time', () => {
  const how = (text, has, more) => played(Object.assign(chorded(text, more), has), 0), times = (...x) => how(...x).split(' | ').map((y) => { const [t, ...keys] = y.split(' '); return t + (keys.length > 1 ? (keys.length > 3 ? '*' : '^') : ''); }).join(' ');
  // Twice as fast against the same tune: what a measure of 2/2 has, in half of one.
  assert.equal(how('D', { chordsTwice: true }), '0 D3 | 24 A3 D4 F#4 A4 | 48 A2 | 72 A3 D4 F#4 A4 | 96 D3 | 120 A3 D4 F#4 A4 | 144 A2 | 168 A3 D4 F#4 A4');
  assert.equal(times('D', { chordsTwice: true }, { time: [2, 4] }), '0 12* 24 36* 48 60* 72 84*');
  assert.equal(times('D', { chordsTwice: true }, { time: [3, 4] }), '0 24* 48 72* 96 120*');
  assert.equal(times('D', { chordsTwice: true }, { time: [6, 8] }), '0 24* 48* 72 96* 120*');
  // * is a strum, ^ one on the way up.
  assert.equal(times('D', { chordsStyle: 'chucka' }), '0 48* 72^ 96 144* 168^');
  assert.equal(times('D', { chordsStyle: 'chucka', chordsTwice: true }), '0 24* 36^ 48 72* 84^ 96 120* 132^ 144 168* 180^');
  assert.equal(times('D', { chordsStyle: 'strum' }), '0* 48* 72^ 96* 144* 168^');
  assert.equal(times('D', { chordsStyle: 'strum' }, { time: [6, 8] }), '0* 48^ 72* 120^');
  assert.equal(times('D', { chordsStyle: 'chop' }), '48* 144*');
  assert.equal(times('D 96:G', { chordsStyle: 'chop' }), '48* 144*');
  assert.equal(how('D', { chordsStyle: 'pick' }), '0 D3 | 24 D4 | 48 F#4 | 72 A4 | 96 A2 | 120 D4 | 144 F#4 | 168 A4');
  assert.equal(how('D 96:G', { chordsStyle: 'long' }), '0 D3 A3 D4 F#4 A4 | 96 G2 G3 B3 D4 G4');
  // Whoever plays it, in any time: each note's in its measure, in order; and the tune ends on a chord that rings.
  for (const chordsStyle of Object.keys(STYLES)) for (const chordsBy of Object.keys(PLAYERS)) for (const chordsTwice of [false, true]) for (const time of T.TIMES) {
    const tune = Object.assign(chorded('D, A', { time: time.split('/').map(Number) }), { chordsStyle, chordsBy, chordsTwice }), size = T.full(tune), list = strums(tune, 0), end = strums(tune, 1, 0);
    assert.ok(list.length && list.every((x, k) => x.len > 0 && Number.isInteger(x.t) && x.t + x.len <= size && (!k || x.t >= list[k - 1].t) && Number.isFinite(x.midi)), [chordsStyle, chordsBy, chordsTwice, time].join());
    assert.ok(end.length >= 4 && end.every((x) => x.t === 0 && x.len === size));
  }
});

test('a chord changes where it’s written, and what’s under a slash is in the bass', () => {
  assert.equal(played(chorded('C 72:G'), 0), '0 C3 | 48 G3 C4 E4 G4 | 72 G2 G3 B3 D4 G4 | 96 D3 | 144 G3 B3 D4 G4', 'between beats, all at once');
  assert.equal(played(chorded('C 48:G'), 0), '0 C3 | 48 G2 G3 B3 D4 G4 | 96 D3 | 144 G3 B3 D4 G4', 'on a chuck too');
  assert.equal(played(chorded('D/F#'), 0), '0 F#2 | 48 A3 D4 F#4 A4 | 96 D3 | 144 A3 D4 F#4 A4');
  assert.equal(played(chorded('Bdim'), 0).split(' | ')[2], '96 F2', 'its own fifth');
  for (const [, [way]] of T.KINDS) for (const root of ['C', 'F#', 'Bb']) {
    const list = strums(chorded(root + way), 0);
    assert.ok(list.filter((x) => x.t === 48).length >= 4 && list.every((x) => x.midi >= 40 && x.midi <= 84 && x.len > 0), root + way);
  }
});

test('nobody plays before the first chord, in a pickup without one, or when it says nobody does', () => {
  const tune = chorded(', D, G');
  T.setPickup(tune, 48);
  assert.deepEqual([0, 1, 2].map((m) => strums(tune, m).length > 0), [false, false, true]);
  T.setChord(tune, { m: 0, t: 0 }, 'A7');
  assert.ok(strums(tune, 0).length && strums(tune, 1).length, 'the pickup’s chord goes on');
  tune.chordsBy = 'none';
  assert.deepEqual(strums(tune, 1), []);
  tune.chordsBy = 'ukulele';
  assert.equal(played(tune, 1).split(' | ')[0], '0 C#4 E4 G4 A4', 'a ukulele only strums');
});

test('they play with the tune, through its repeats, and ring on its last note', () => {
  const tune = chorded('D, G');
  fill(tune, 'D5:48 E5:48 F#5:96 G5:96 D5:96');
  tune.measures[1].re = true;
  const { notes, length } = perform(tune), chords = notes.filter((x) => x.v === undefined);
  assert.equal(length, 16);
  assert.deepEqual([...new Set(chords.map((x) => x.t))], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
  const end = chords.filter((x) => x.t === 14);
  assert.deepEqual([say(end[0].midi), end.length, end.every((x) => x.dur === 2)], ['G2', 5, true], 'the root, and the whole chord, to the end');
  assert.ok(chords.every((x) => x.vol < 0.6), 'under the tune');
  // What's selected is played by itself, and from a measure on they start with the chord there.
  assert.ok(perform(tune, 0, [{ m: 0, i: 0 }, { m: 0, i: 2 }]).notes.every((x) => x.v === 0));
  assert.equal(say(perform(tune, 1).notes.find((x) => x.v === undefined).midi), 'G2');
});

test('eighths swing when the tune does: a triplet and longer notes stay as they are', () => {
  const tune = T.newTune({ measures: 2 });
  fill(tune, 'D5:24 E5:24 F#5:48 G5:24 A5:24 r:24 B5:24');
  T.triplet(tune, { m: 1, i: 0 }, 24);
  fill(tune, 'D5:24 E5:24 F#5:24 A5:72 G5:24', { m: 1, i: 0 });
  const starts = () => perform(tune).notes.map((x) => x.t);
  near(starts(), [0, 0.5, 1, 2, 2.5, 3.5, 4, 4 + 1 / 3, 4 + 2 / 3, 5, 6.5]);
  tune.swing = 2;
  near(starts(), [0, 2 / 3, 1, 2, 2 + 2 / 3, 3 + 2 / 3, 4, 4 + 1 / 3, 4 + 2 / 3, 5, 6 + 2 / 3]);
  const { notes, length, steps } = perform(tune);
  near([notes[0].dur, notes[1].dur, notes[9].dur, length], [2 / 3, 1 / 3, 1 + 2 / 3, 8]);
  assert.ok(notes.every((x) => steps.some((s) => Math.abs(s.t - x.t) < 0.001)), 'the band is where the notes are');
  tune.swing = 1;
  near(starts().slice(0, 2), [0, 0.6]);
  // A fermata in a triplet holds only its own note.
  K.mark(tune, { m: 1, i: 2 }, { m: 1, i: 2 }, 'fermata');
  near(perform(tune).notes.slice(6, 9).map((x) => x.dur), [1 / 3, 1 / 3, 1 / 3 * 1.75]);
  // A pickup's eighth is the short one; and in 6/8 they're even.
  const other = T.newTune({ measures: 1 });
  T.setPickup(other, 24);
  fill(other, 'A4:24 D5:192');
  other.swing = 2;
  near(perform(other).notes.map((x) => x.t), [0, 1 / 3]);
  T.setTime(other, [6, 8]);
  near(perform(other).notes.map((x) => x.t).slice(0, 2), [0, 0.5]);
});

test('some measures by themselves: every line and the chords, through the repeats between them and nothing outside', () => {
  const t = T.newTune({ time: [2, 4], measures: 6, key: 0 });
  fill(t, 'C5:96 D5:96 E5:96 F5:96 G5:96 A5:96');
  const under = S.addStaff(t, 0, { clef: 'bass' });
  fill(T.line(t, under), 'C3:96 D3:96 E3:96 F3:96 G3:96 A3:96');
  T.setChord(t, { m: 0, t: 0 }, 'G');
  T.toggleRepeat(t, 0, 'rs');
  T.setEnding(t, 2, 1);
  T.setEnding(t, 3, 2);
  F.toggle(t, 5, 'jump', 'dc');
  const go = (bars, from = bars[0]) => perform(t, from, null, bars).steps.map((x) => x.m).join(' ');
  assert.deepEqual([go([0, 3]), go([1, 3]), go([1, 1]), go([2, 2]), go([4, 5]), go([3, 5], 4)], ['0 1 2 0 1 3', '1 2 1 3', '1', '2', '4 5', '4 5']);
  const one = perform(t, 1, null, [1, 1]);
  assert.deepEqual([one.length, one.chords, [...new Set(one.notes.map((x) => x.v))]], [2, [{ t: 0, name: 'G' }], [0, 1, undefined]]);
});

test('a metronome clicks the beats, the first of a measure stronger, and a pickup’s where it is', () => {
  const beats = (more, change = () => {}) => { const t = T.newTune({ measures: 1, ...more }); change(t); return perform(t).beats.map((b) => b.t + (b.strong ? '!' : '')).join(' '); };
  assert.equal(beats({}), '0! 1 2 3');
  assert.equal(beats({ time: [6, 8] }), '0! 1.5');
  assert.equal(beats({ time: [2, 2] }), '0! 2');
  assert.equal(beats({ time: [5, 8] }), '0! 0.5 1 1.5 2');
  assert.equal(beats({}, (t) => { T.setPickup(t, 72); T.setChord(t, { m: 1, t: 0 }, 'D'); }), '0.5 1.5! 2.5 3.5 4.5');
});

test('every sound is one the site has, and other programs’ instruments find the nearest', () => {
  const index = JSON.parse(fs.readFileSync(new URL('../assets/sounds/index.json', import.meta.url))).instruments;
  for (const k of [...Object.keys(SOUNDS), ...Object.values(PLAYERS).map((p) => p.sound)]) assert.ok(index[k]?.zones && SOUNDS[k], k);
  for (const [k, { xml, program }] of Object.entries(SOUNDS)) assert.equal(soundFrom(xml, program, ''), k, k);
  for (let program = 1; program <= 128; program++) assert.ok(SOUNDS[soundFrom('', program, '')], String(program));
  for (const [program, sound] of [[1, 'piano'], [26, 'guitar'], [41, 'violin'], [74, 'flute'], [75, 'flute'], [57, 'trumpet'], [66, 'tenor-sax'], [106, 'banjo'], [111, 'violin']]) assert.equal(soundFrom('', program, 'Whatever'), sound, String(program));
  for (const [name, sound] of [['Fiddle 2', 'violin'], ['Violoncello', 'cello'], ['Bass', 'bass-pizz'], ['Bassoon', 'bassoon'], ['Recorder', 'flute'], ['Voice', 'piano'], ['', 'piano']]) assert.equal(soundFrom('', 0, name), sound, name);
});

test('staves share a sound when they’re joined, and keep theirs when one is taken out', () => {
  const tune = T.newTune();
  const left = S.addStaff(tune, 0, { clef: 'bass', brace: true });
  S.setSound(tune, left, { sound: 'organ', level: 40 });
  assert.deepEqual([tune.sound, tune.level, ...S.staves(tune).map((s) => s.sound + s.level)], ['organ', 40, 'organ40', 'organ40']);
  const under = S.addStaff(tune, left);
  S.setSound(tune, under, { sound: 'flute' });
  assert.deepEqual(S.staves(tune).map((s) => s.sound), ['organ', 'organ', 'flute']);
  S.removeStaff(tune, 0);
  assert.deepEqual(S.staves(tune).map((s) => [s.sound, s.level]), [['organ', 40], ['flute', 80]], 'the left hand by itself');
  S.removeStaff(tune, 0);
  assert.deepEqual([tune.sound, tune.level], ['flute', undefined]);
  S.setSound(tune, 0, { sound: 'piano' });
  assert.ok(!('sound' in tune), 'as usual, a tune doesn’t say');
  // Called Fiddle, one sounds like it, till it's given a sound of its own.
  S.nameStaff(tune, 0, 'Fiddle 1');
  assert.equal(tune.sound, 'violin');
  S.nameStaff(tune, 0, 'Banjo'); S.nameStaff(tune, 0, 'Melody');
  assert.equal(tune.sound, 'banjo', 'a name that says nothing of it leaves it');
  S.setSound(tune, 0, { sound: 'harp' });
  S.nameStaff(tune, 0, 'Flute');
  assert.equal(tune.sound, 'harp');
});

/* ---- In files and links ---- */

const at = station();
const read = (p, xml) => p.evaluate(async (x) => (await import('/notation/read.js')).fromXML(new DOMParser().parseFromString(x, 'application/xml')), xml);
function band() {
  const tune = chorded('D, G');
  fill(tune, 'D5:192 G5:192');
  tune.measures.pop();
  S.setSound(tune, 0, { sound: 'violin', level: 100 });
  const uke = S.addStaff(tune, 0);
  S.setSound(tune, uke, { sound: 'ukulele' });
  S.setSound(tune, S.addStaff(tune, uke, { clef: 'bass' }), { level: 0 });
  return Object.assign(tune, { chordsBy: 'piano', chordsLevel: 35, swing: 1 });
}

test('a file and a link keep what a tune sounds like', async () => {
  const p = await at.page(), tune = band();
  await p.goto(at.mock.base + '/studio/notation/');
  assert.deepEqual(await read(p, toXML(tune)), { tune, lost: [] });
  assert.deepEqual(await unpack(await pack(tune)), tune);
  Object.assign(tune, { chordsBy: 'none', swing: 2 });
  delete tune.chordsLevel;
  assert.deepEqual((await read(p, toXML(tune))).tune, tune);
  assert.deepEqual(await unpack(await pack(tune)), tune);
  for (const has of [{ chordsStyle: 'pick' }, { chordsTwice: true }, { chordsStyle: 'long', chordsTwice: true, chordsBy: 'piano' }]) {
    const styled = { ...band(), chordsBy: undefined, ...has };
    if (!styled.chordsBy) delete styled.chordsBy;
    assert.deepEqual((await read(p, toXML(styled))).tune, styled);
    assert.deepEqual(await unpack(await pack(styled)), styled);
  }
  // A tune that says nothing of it has nothing about it in its file, unless its name would.
  assert.doesNotMatch(toXML(T.newTune()), /instrument|miscellaneous|swing/);
  const piano = Object.assign(T.newTune({ measures: 1 }), { name: 'Fiddle' });
  assert.deepEqual((await read(p, toXML(piano))).tune, piano);
  // Another program's: MIDI's number for one, only a name for the next, and MusicXML's for the last.
  const part = (k) => `<part id="P${k}"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>${k === 1 ? '<direction><direction-type><words>Swing</words></direction-type><sound><swing><first>67</first><second>33</second></swing></sound></direction>' : ''}<note><rest measure="yes"/><duration>4</duration></note></measure></part>`;
  const got = await read(p, `<score-partwise><part-list>
    <score-part id="P1"><part-name>Solo</part-name><score-instrument id="P1-I1"><instrument-name>Violin</instrument-name></score-instrument><midi-instrument id="P1-I1"><midi-channel>1</midi-channel><midi-program>41</midi-program><volume>78.7402</volume></midi-instrument></score-part>
    <score-part id="P2"><part-name>Banjo</part-name></score-part>
    <score-part id="P3"><part-name>U.</part-name><score-instrument id="P3-I1"><instrument-name>U.</instrument-name><instrument-sound>pluck.ukulele</instrument-sound></score-instrument><midi-instrument id="P3-I1"><volume>50.4</volume></midi-instrument></score-part>
    </part-list>${[1, 2, 3].map(part).join('')}</score-partwise>`);
  assert.deepEqual(S.staves(got.tune).map((s) => [s.name, s.sound, s.level]), [['Solo', 'violin', 80], ['Banjo', 'banjo', 80], ['U.', 'ukulele', 50]]);
  assert.equal(got.tune.swing, 2);
  await at.done(p);
});

/* ---- On the page ---- */

test('the Sound menu: who plays, how loud, and swing, each kept with the tune and undone in one', async () => {
  const p = await at.fresh(), sent = [];
  p.on('request', (r) => sent.push(new URL(r.url()).pathname));
  await type(p, 'D E F G');
  await p.click('summary:text-is("Sound")');
  assert.deepEqual(await p.locator('.ns-mix select').evaluateAll((l) => l.map((x) => x.getAttribute('aria-label'))), ['Tune: sound', 'Swing'], 'one staff, no chords');
  await p.selectOption('[aria-label="Tune: sound"]', 'violin');
  await p.locator('[aria-label="Tune: volume"]').evaluate((e) => { for (const v of [60, 45, 30]) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); } e.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.selectOption('[aria-label="Swing"]', '2');
  let tune = await kept(p);
  assert.deepEqual([tune.sound, tune.level, tune.swing], ['violin', 30, 2]);
  await p.keyboard.press('Control+z');
  await p.keyboard.press('Control+z');
  tune = await kept(p);
  assert.deepEqual([tune.sound, tune.level, tune.swing], ['violin', undefined, undefined], 'the slider goes back in one');
  assert.equal(await p.inputValue('[aria-label="Tune: volume"]'), '80');
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('.ns-sound').isVisible(), false);
  // Space writes a rest again, rather than opening the menu.
  await type(p, '_');
  assert.equal(await p.locator('.ns-sound').isVisible(), false);
  // A note sounds on the fiddle as it's written, and so does the tune.
  await type(p, 'A');
  await p.waitForFunction(() => performance.getEntriesByType('resource').some((r) => /sounds\/violin\/\d+\.mp3/.test(r.name)));
  // Chords bring their player.
  await p.keyboard.press('k');
  await p.keyboard.type('G');
  await p.keyboard.press('Enter');
  await p.click('summary:text-is("Sound")');
  await p.selectOption('[aria-label="Chords: sound"]', 'ukulele');
  assert.equal((await kept(p)).chordsBy, 'ukulele');
  await p.selectOption('[aria-label="Chord style"]', { label: 'Boom-chucka' });
  await p.selectOption('[aria-label="Chord speed"]', { label: 'Double time' });
  assert.deepEqual([(await kept(p)).chordsStyle, (await kept(p)).chordsTwice], ['chucka', true]);
  await p.click('button:text-is("Play")');
  await p.waitForSelector('.ns-now:visible');
  assert.ok(sent.some((x) => /sounds\/ukulele\//.test(x)));
  // Turned to somebody else while it plays, it plays on.
  await p.click('summary:text-is("Sound")');
  await p.selectOption('[aria-label="Chords: sound"]', 'none');
  await p.waitForTimeout(300);
  assert.ok(await p.locator('button:text-is("Stop")').isVisible());
  await p.click('button:text-is("Stop")');
  await at.done(p);
});

test('Count in gives a measure of clicks before the music', async () => {
  const p = await at.fresh();
  await type(p, 'D');
  await p.fill('[aria-label="Tempo"]', '240');
  await p.press('[aria-label="Tempo"]', 'Enter');
  const wait = () => p.evaluate(async () => {
    const now = document.querySelector('.ns-now'), t = performance.now();
    document.querySelector('.ns-play').click();
    while (now.hidden) await new Promise((ok) => setTimeout(ok, 20));
    document.querySelector('.ns-play').click();
    return performance.now() - t;
  });
  await wait();
  const plain = await wait();
  await p.click('summary:text-is("Sound")');
  await p.click('button:text-is("Count in")');
  const counted = await wait();
  assert.ok(counted - plain > 800 && counted - plain < 1300, `${plain} then ${counted}`);
  await at.done(p);
});

test('in a shared tune the sounds are theirs to change, and a copy has the tune’s own', async () => {
  const p = await at.page();
  await p.goto(`${at.mock.base}/notation/#t=${await pack(band())}`);
  await p.waitForSelector('.ns-view[data-drawn]');
  await p.click('summary:text-is("Sound")');
  assert.deepEqual(await p.locator('.ns-mix select').evaluateAll((l) => l.map((x) => x.value)), ['violin', 'ukulele', 'piano', 'piano', '0', '0', '1', '0'], 'boom-chuck in regular time, and it swings a little, and isn’t a round');
  await p.selectOption('[aria-label="Staff 1: sound"]', 'flute');
  await p.selectOption('[aria-label="Chords: sound"]', 'none');
  await p.keyboard.press('Escape');
  await p.click('button:text-is("Edit a copy")');
  await p.waitForSelector('.ns-title');
  const [{ tune }] = await p.evaluate(async () => (await import('/notation/store.js')).store('mwm-tunes').all());
  assert.deepEqual([tune.sound, tune.chordsBy], ['violin', 'piano']);
  await at.done(p);
});

test('an MP3 has what Play plays when it plays it, at any speed, over again, with clicks first, and says what it is', async () => {
  const p = await at.page();
  await p.goto(at.mock.base + '/notation/');
  await p.waitForSelector('.ns[data-drawn]');
  // A quarter note a second: notes on 1 and 3, and nothing on 2 and 4.
  const tune = T.newTune({ title: 'Été', key: 0, measures: 2, tempo: 60 });
  tune.composer = 'Trad.';
  tune.sound = 'flute';
  fill(tune, 'C5:48 r:48 G4:48 r:48 C5:48');
  /* The seconds an MP3 lasts, and whether there's sound in the middle of each half second. */
  const heard = (bars, how) => p.evaluate(async ([tune, bars, how]) => {
    const file = await (await import('/notation/mp3.js')).mp3(tune, bars, how), bytes = await file.arrayBuffer(), front = new TextDecoder('latin1').decode(bytes.slice(0, 90)).replaceAll('\0', '');
    const b = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(bytes), x = b.getChannelData(0), half = b.sampleRate / 2;
    const loud = Array.from({ length: Math.floor(x.length / half) }, (_, k) => Math.hypot(...x.subarray((k + 0.5) * half, (k + 0.5) * half + 1000)) > 1);
    return { type: file.type, front, secs: Math.round(b.duration), loud: loud.map(Number).join('').replace(/0+$/, '') };
  }, [tune, bars, how]);
  const all = await heard(undefined, {});
  assert.equal(all.type, 'audio/mpeg');
  assert.match(all.front, /^ID3.*TIT2.*Été.*TPE1.*Trad\./s);
  assert.equal(all.loud, '1100110011');
  assert.equal((await heard(undefined, { speed: 0.5 })).loud, '11110000111100001111');
  assert.equal((await heard(undefined, { times: 2 })).loud, '1100110011' + '000000' + '1100110011');
  // Four seconds of clicks before it.
  const clicked = await heard(undefined, { count: true });
  assert.equal(clicked.loud.slice(8), all.loud);
  assert.equal(clicked.secs, all.secs + 4);
  assert.equal((await heard([1, 1], {})).loud, '11');
  await at.done(p);
});

test('Share, MP3: it’s made with the speed and clicks he’s playing at, or what he picks there, to hear and download', async () => {
  const p = await at.fresh({ viewport: { width: 1100, height: 800 }, acceptDownloads: true });
  await p.fill('.ns-title', 'Red Wing');
  await p.press('.ns-title', 'Enter');
  const box = '.ns-share[aria-label="MP3"]', secs = async () => { await p.waitForSelector(`${box} audio`); return p.$eval(`${box} audio`, async (a) => { if (!a.duration) await new Promise((r) => { a.onloadedmetadata = r; }); return a.duration; }); };
  await p.click('button:text-is("Share")');
  await p.click('button:text-is("MP3")');
  assert.equal(await p.textContent(`${box} .ns-heard`), 'There’s nothing to hear in it yet');
  await p.click(`${box} [aria-label="Close"]`);
  await p.fill('[aria-label="Tempo"]', '240');
  await type(p, 'Enter 5 D F A D D F A D');
  await p.click('summary:text-is("Sound")');
  await p.click('.ns-sound [aria-label="Slower"]');
  await type(p, 'Escape');
  await p.click('button:text-is("Share")');
  await p.click('button:text-is("MP3")');
  assert.equal(await p.isDisabled(`${box} button:text-is("Download")`), true);
  // Two seconds of music at 90%, and the last note dying away.
  const once = await secs();
  assert.ok(once > 2.2 && once < 3.2, String(once));
  const [file] = await Promise.all([p.waitForEvent('download'), p.click(`${box} button:text-is("Download")`)]);
  assert.equal(file.suggestedFilename(), 'Red Wing 90%.mp3');
  await p.click(`${box} [aria-label="Faster"]`);
  await p.selectOption(`${box} [aria-label="Times through"]`, '3');
  await p.waitForSelector(`${box} progress`);
  const thrice = await secs();
  assert.ok(Math.abs(thrice - 6 - (once - 2 / 0.9)) < 0.3, `${once} ${thrice}`);
  // What he picked is only the MP3's.
  await p.click(`${box} [aria-label="Close"]`);
  await p.click('summary:text-is("Sound")');
  assert.equal(await p.textContent('.ns-sound .ns-rate'), '90%');
  await type(p, 'Escape');
  // Only the first measure, when that's what's selected.
  await type(p, 'Home Shift+ArrowRight');
  await p.click('button:text-is("Share")');
  await p.click('button:text-is("MP3 of what’s selected")');
  const some = await secs();
  assert.ok(some < once - 0.8, `${once} ${some}`);
  // Shut before it's made, it's let go.
  await p.click(`${box} button:text-is("Click")`);
  await p.click(`${box} [aria-label="Close"]`);
  await p.waitForTimeout(700);
  await at.done(p);
});

test('a shared tune’s MP3 is as it sounds there, and hearing it stops the tune', async () => {
  const p = await at.page(), tune = T.newTune({ title: 'Reel', key: 0, measures: 1, tempo: 30 });
  fill(tune, 'C5:48 D5:48 E5:48 F5:48');
  await p.goto(`${at.mock.base}/notation/#t=${await pack(tune)}`);
  await p.waitForSelector('.ns-view[data-drawn]');
  await p.click('.ns-play');
  await p.waitForSelector('.ns-now:not([hidden])');
  await p.click('summary:text-is("Sound")');
  await p.click('button:text-is("Save as MP3")');
  await p.waitForSelector('.ns-share audio');
  assert.equal(await p.textContent('.ns-play'), 'Stop');
  await p.$eval('.ns-share audio', (a) => a.play());
  await p.waitForFunction(() => document.querySelector('.ns-play').textContent === 'Play');
  await at.done(p);
});

/* A tune of so many measures, each a whole note, shared; and what's looped in it, what's been lit since, and where a measure is. */
async function shared(measures, more = {}) {
  const p = await at.page({ viewport: { width: 1000, height: 700 } }), tune = T.newTune({ title: 'Round', key: 0, measures, tempo: 300, ...more });
  fill(tune, Array.from({ length: measures }, () => 'C5:192').join(' '));
  await p.goto(`${at.mock.base}/notation/#t=${await pack(tune)}`);
  await p.waitForSelector('.ns-view[data-drawn]');
  await p.evaluate(() => {
    const now = document.querySelector('.ns-now'), bars = [...document.querySelectorAll('.vf-measure')].map((e) => e.getBoundingClientRect());
    window.where = (m) => [bars[m].x + bars[m].width * 0.6, bars[m].y + bars[m].height / 2];
    window.under = (r) => bars.findIndex((b) => r.x + r.width / 2 > b.x && r.x + r.width / 2 < b.right && r.y < b.bottom && r.bottom > b.y);
    window.saw = [];
    new MutationObserver(() => { const m = now.hidden ? -1 : window.under(now.getBoundingClientRect()); if (m >= 0 && window.saw.at(-1) !== m) window.saw.push(m); }).observe(now, { attributes: true });
  });
  return { p, tune, where: (m) => p.evaluate((k) => window.where(k), m), saw: () => p.evaluate(() => window.saw.splice(0).join(' ')),
    looped: () => p.evaluate(() => { const all = [...document.querySelectorAll('.ns-marks div')].map((e) => e.getBoundingClientRect()), a = all[0], b = all.at(-1); return a ? [window.under({ ...a.toJSON(), width: 40 }), window.under({ ...b.toJSON(), x: b.right - 40, width: 40 })] : null; }) };
}

test('Loop and a press on a measure plays that one again and again; its handles take in more, and a press elsewhere takes it there', async () => {
  const { p, where, saw, looped } = await shared(8), press = async (m) => p.mouse.click(...await where(m));
  const until = (list) => p.waitForFunction((x) => window.saw.join(' ').endsWith(x), list);
  await p.click('button:text-is("Loop")');
  assert.equal(await looped(), null, 'all of it');
  await press(1);
  assert.deepEqual(await looped(), [1, 1]);
  await p.waitForTimeout(1300);
  assert.equal(await saw(), '1', 'the same one, a second later');
  const [, end] = await p.locator('.ns-grip').all(), box = await end.boundingBox();
  await p.mouse.move(box.x + 22, box.y + 22);
  await p.mouse.down();
  for (const m of [2, 3, 2]) await p.mouse.move(...await where(m), { steps: 2 });
  await p.mouse.up();
  assert.deepEqual(await looped(), [1, 2]);
  await until('1 2 1 2');
  await press(5);
  assert.deepEqual(await looped(), [5, 6], 'as long as it was');
  await until('5 6 5 6');
  // By the keyboard, one end never past the other.
  await end.focus();
  await type(p, 'ArrowLeft ArrowLeft');
  assert.deepEqual(await looped(), [5, 5]);
  // Let go, it goes on to the end.
  await p.click('button:text-is("Loop")');
  assert.equal(await looped(), null);
  await p.waitForSelector('.ns-play:text-is("Play")');
  assert.match(await saw(), /5 6 7$/);
  await at.done(p);
});

test('a mouse dragged over some measures loops them, and an MP3 is of those', async () => {
  const { p, where, looped } = await shared(8);
  await p.mouse.move(...await where(6));
  await p.mouse.down();
  await p.mouse.move(...await where(5), { steps: 3 });
  await p.mouse.up();
  assert.deepEqual([await looped(), await p.textContent('.ns-play'), await p.getAttribute('button:text-is("Loop")', 'aria-pressed')], [[5, 6], 'Stop', 'true']);
  await p.click('.ns-play');
  await p.click('summary:text-is("Sound")');
  await p.click('button:text-is("Save as MP3")');
  await p.waitForSelector('.ns-share audio');
  const secs = await p.$eval('.ns-share audio', async (a) => { if (!a.duration) await new Promise((r) => { a.onloadedmetadata = r; }); return a.duration; });
  assert.ok(secs > 1.6 && secs < 2.6, `two measures: ${secs}`);
  await at.done(p);
});

test('Faster each time goes round, a little faster every time, up to full speed', async () => {
  const { p } = await shared(1);
  await p.click('[aria-label="Slower"]');
  await p.click('[aria-label="Slower"]');
  await p.click('summary:text-is("Sound")');
  await p.click('button:text-is("Faster each time")');
  await p.keyboard.press('Escape');
  assert.equal(await p.getAttribute('button:text-is("Loop")', 'aria-pressed'), 'true');
  await p.evaluate(() => { const rate = document.querySelector('.ns-rate'); window.rates = [rate.textContent]; new MutationObserver(() => window.rates.push(rate.textContent)).observe(rate, { childList: true }); });
  await p.click('.ns-play');
  await p.waitForFunction(() => window.rates.length === 5);
  await p.waitForTimeout(1200);
  assert.deepEqual(await p.evaluate(() => window.rates), ['80%', '85%', '90%', '95%', '100%']);
  await at.done(p);
});

test('whole measures selected in the editor are played with the chords and the other staves; less than that, by itself', async () => {
  const p = await at.fresh();
  await p.evaluate(() => { window.struck = 0; const { start } = AudioBufferSourceNode.prototype; AudioBufferSourceNode.prototype.start = function (...a) { window.struck++; return start.apply(this, a); }; });
  await p.fill('[aria-label="Tempo"]', '240');
  await p.press('[aria-label="Tempo"]', 'Enter');
  await type(p, '5 D F A D Home k');
  await p.keyboard.type('D');
  await type(p, 'Enter Home');
  await settled(p);
  const played = async () => {
    await p.evaluate(() => { window.struck = 0; });
    await p.click('.ns-play');
    await p.waitForSelector('.ns-play:text-is("Play")');
    return p.evaluate(() => window.struck);
  };
  await type(p, 'Shift+ArrowRight');
  assert.equal(await played(), 2);
  await type(p, 'Shift+ArrowRight Shift+ArrowRight');
  // Four notes, two of the bass and two strums.
  assert.ok(await played() > 12);
  await at.done(p);
});
