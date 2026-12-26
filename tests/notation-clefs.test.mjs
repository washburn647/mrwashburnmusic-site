/* Notation Station's changes of clef in the middle of a tune, such as a pianist's left hand that goes up into treble:
   where they are as the music around them changes, in a link, ABC and the files, drawn, and written on after. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import * as K from '../notation/marks.js';
import * as S from '../notation/staves.js';
import * as Tab from '../notation/tab.js';
import { toText, fromText, pack } from '../notation/link.js';
import { fromABC, toABC } from '../notation/abc.js';
import { toXML } from '../notation/xml.js';
import { writtenFor } from '../notation/readers.js';
import { accompany } from '../notation/accompany.js';
import { music, n, fill, sing, station, type, kept, settled } from './notation-page.mjs';

const at = (m, i) => ({ m, i }), when = (m, t = 0) => ({ m, t });
const tuneOf = (text, more) => { const t = T.newTune({ key: 0, measures: 1, ...more }); fill(t, text); return t; };
/* A staff's clef, and each it changes to with its measure and time: 'bass 1.96 treble'. */
const clefs = (t, v = 0) => [(v ? t.lines[v - 1] : t).clef || 'treble', ...t.measures.flatMap((M, m) => (M.clefs || []).filter((x) => (x.v || 0) === v).map((x) => `${m}.${x.t} ${x.clef}`))].join(' ');
/* Its music, as far as there is any. */
const notes = (t, v = 0) => music(T.line(t, v)).slice(0, T.lastUsed(t) + 1);
const scale = (more) => tuneOf('C4:48 D4:48 E4:48 F4:48 G4:48 A4:48 B4:48 C5:48 D5:48 E5:48 F5:48 G5:48', more);
/* A piano's left hand that goes up into treble in the middle of its second measure, and comes back at the fourth. */
function left() {
  const t = tuneOf('C5:192 C5:192 C5:192 C5:192');
  S.addStaff(t, 0, { clef: 'bass', brace: true });
  fill(T.line(t, 1), 'C3:48 E3:48 G3:48 E3:48 C3:48 G3:48 C5:48 E5:48 G5:96 E5:96 C3:192');
  assert.equal(T.setClef(t, 'treble', 1, when(1, 96), when(3)), true);
  return t;
}

test('a clef is from a note till the next change, or only for some of them, and the notes sound as they did', () => {
  const t = scale(), was = notes(t);
  T.setClef(t, 'alto', 0, when(1, 96));
  assert.equal(clefs(t), 'treble 1.96 alto');
  T.setClef(t, 'bass', 0, when(0, 48));
  assert.equal(clefs(t), 'treble 0.48 bass 1.96 alto');
  assert.deepEqual([[0, 0], [0, 47], [0, 48], [1, 95], [1, 96], [2, 0]].map(([m, k]) => T.clefAt(t, 0, m, k)), ['treble', 'treble', 'bass', 'bass', 'alto', 'alto']);
  // Only for some, the one it was in comes back; and one inside them goes.
  T.setClef(t, 'tenor', 0, when(1), when(2));
  assert.equal(clefs(t), 'treble 0.48 bass 1.0 tenor 2.0 alto');
  assert.deepEqual(notes(t), was);
  // What's no change isn't kept.
  T.setClef(t, 'treble', 0, when(0, 48), when(1));
  assert.equal(clefs(t), 'treble 1.0 tenor 2.0 alto');
  T.setClef(t, 'treble', 0, when(1));
  assert.equal(clefs(t), 'treble 2.0 alto');
  T.setClef(t, 'alto');
  assert.equal(clefs(t), 'alto');
  assert.equal(t.measures[2].clefs, undefined);
});

test('notes that would be off the new clef’s page go octaves, and only those that are in it', () => {
  const t = tuneOf('C4:48 E4:48 G4:48 C5:48 C6:48 E6:48 G6:48 E6:48 C6:192');
  T.setClef(t, 'bass', 0, when(1), when(2));
  assert.deepEqual(notes(t), ['C4:48 E4:48 G4:48 C5:48', 'C4:48 E4:48 G4:48 E4:48', 'C6:192']);
  assert.equal(clefs(t), 'treble 1.0 bass 2.0 treble');
  // A note goes as high and low as any of its clefs, so what's in one is never lost to another.
  assert.deepEqual([n('C2'), n('C7'), n('D7')].map(({ n: x }) => T.within(t, x)), [true, true, false]);
  const wide = tuneOf('C4:48 F3:48 C6:48 C7:48');
  assert.equal(T.setClef(wide, 'bass', 0, when(0, 48)), false, 'there’s no octave they all fit in');
  assert.equal(clefs(wide), 'treble');
});

test('a drum set, or a rhythm that’s tapped, is all of a staff', () => {
  const t = scale();
  T.setClef(t, 'bass', 0, when(1));
  T.setClef(t, 'drums', 0, when(2));
  assert.equal(clefs(t), 'drums');
  T.setClef(t, 'treble');
  assert.equal(clefs(t), 'treble');
  const tapped = left();
  S.showRhythm(tapped, 1, true);
  assert.equal(S.turnsOf(tapped, S.staves(tapped)[1]).size, 0, 'and there’s none to see on one');
});

test('they stay with the music as measures come, go and are barred again', () => {
  const made = () => { const t = scale(); T.setClef(t, 'alto', 0, when(1, 48)); return t; };
  let t = made();
  T.addMeasure(t, 0);
  assert.equal(clefs(t), 'treble 2.48 alto');
  t = made(); T.deleteMeasure(t, 0);
  assert.equal(clefs(t), 'treble 0.48 alto');
  t = made(); T.deleteMeasure(t, 1);
  assert.equal(clefs(t), 'treble 1.0 alto', 'what comes after is in it still');
  t = made(); T.setClef(t, 'bass', 0, when(0, 96)); T.deleteMeasure(t, 0); T.deleteMeasure(t, 0);
  assert.equal(clefs(t), 'alto');
  t = made(); T.split(t, at(1, 2));
  assert.equal(clefs(t), 'treble 1.48 alto');
  T.split(t, at(1, 1));
  assert.equal(clefs(t), 'treble 1.48 alto', 'joined again, and cut in front of it');
  t = made(); T.split(t, at(1, 1));
  assert.equal(clefs(t), 'treble 2.0 alto');
  t = made(); T.resize(t, 1, 48);
  assert.equal(clefs(t), 'treble 2.0 alto', 'where its measure has ended, it’s the next one’s');
  t = made(); T.setTime(t, [3, 4]);
  assert.equal(clefs(t), 'treble 1.96 alto');
  T.setTime(t, [4, 4]);
  assert.equal(clefs(t), 'treble 1.48 alto');
  t = made(); T.setPickup(t, 48);
  assert.equal(clefs(t), 'treble 2.48 alto');
  T.setClef(t, 'bass', 0, when(0)); T.setPickup(t, 0);
  assert.equal(clefs(t), 'bass 1.48 alto');
  // A piece of it starts in the clef it was in there.
  t = made();
  assert.deepEqual([clefs(T.excerpt(t, 0, 0)), clefs(T.excerpt(t, 1, 1)), clefs(T.excerpt(t, 2, 2))], ['treble', 'treble 0.48 alto', 'alto']);
});

test('each staff has its own, which go where it goes; both of its voices are in them', () => {
  const t = left();
  S.addStaff(t, 0, { clef: 'alto' });
  assert.deepEqual(S.staves(t).map(({ v }) => clefs(t, v)), ['treble', 'alto', 'bass 1.96 treble 3.0 bass']);
  S.secondVoice(t, 0);
  assert.deepEqual(S.staves(t).map(({ v }) => clefs(t, v)), ['treble', 'alto', 'bass 1.96 treble 3.0 bass']);
  assert.deepEqual([T.clefAt(t, 3, 2), T.clefAt(t, 1, 2)], ['treble', 'treble']);
  S.removeStaff(t, 0);
  assert.deepEqual(S.staves(t).map(({ v }) => clefs(t, v)), ['alto', 'bass 1.96 treble 3.0 bass']);
  S.removeStaff(t, 0);
  assert.equal(clefs(t), 'bass 1.96 treble 3.0 bass');
  S.addStaff(t, 0, { clef: 'treble' });
  S.removeStaff(t, 1);
  assert.equal(clefs(t), 'bass 1.96 treble 3.0 bass');
  assert.equal(JSON.stringify(t).includes('"v":'), false, 'the top one’s don’t say which');
  // Each is in front of a note: the second voice's when the first has none there, or the next when one is held.
  const two = tuneOf('E5:192 E5:96 G5:96');
  S.secondVoice(two, 0);
  fill(T.line(two, 1), 'C4:48 D4:48 E4:48 F4:48 r:192');
  T.setClef(two, 'alto', 0, when(0, 96));
  T.setClef(two, 'bass', 0, when(1, 48));
  assert.deepEqual([...S.turnsOf(two, S.staves(two)[0])], [[0, [{ t: 96, clef: 'alto', j: 1 }]], [1, [{ t: 96, clef: 'bass', j: 0 }]]]);
});

test('a part for someone else is in their own clef, and one that goes with the tune is in its', () => {
  const t = scale();
  T.setClef(t, 'alto', 0, when(1));
  assert.equal(clefs(writtenFor(t, 'clarinet')), 'treble');
  T.setClef(t, 'bass', 0, when(0), when(1));
  for (const m of [0, 1, 2]) T.setChord(t, when(m), 'C');
  accompany(t, 0, 'below');
  assert.equal(clefs(t, 1), clefs(t));
  // One written again over a staff that changes is in what it's written for.
  accompany(t, 0, 'left');
  const { v } = S.staves(t).find((s) => s.brace);
  T.setClef(t, 'treble', v, when(1));
  assert.match(clefs(t, v), /^bass 1\.0 treble/);
  accompany(t, 0, 'left');
  assert.equal(clefs(t, v), 'bass');
});

test('a link has them, and one that says what can’t be isn’t opened', () => {
  const t = left();
  T.setClef(t, 'alto', 0, when(2));
  const x = JSON.parse(toText(t));
  assert.deepEqual(x.l.map((l) => l.u), [[[2, 0, 'alto']], [[1, 96, 'treble'], [3, 0, 'bass']]]);
  const back = fromText(toText(t));
  assert.deepEqual([clefs(back), clefs(back, 1), notes(back, 1)], [clefs(t), clefs(t, 1), notes(t, 1)]);
  assert.equal(JSON.parse(toText(scale())).l[0].u, undefined);
  for (const u of ['bass', [[9, 0, 'bass']], [[1, 192, 'bass']], [[1, 0.5, 'bass']], [[1, 0, 'drums']], [[1, 0, 'french']], [[1, 0, 'constructor']]]) {
    assert.throws(() => fromText(JSON.stringify({ ...x, l: [x.l[0], { ...x.l[1], u }] })), String(u));
  }
});

test('ABC has them on each voice, and other people’s are read', () => {
  const t = left(), text = toABC(t);
  assert.match(text, /\[K:clef=treble\]/);
  const { tune, lost } = fromABC(text);
  assert.deepEqual([lost, clefs(tune), clefs(tune, 1), notes(tune, 1)], [[], clefs(t), clefs(t, 1), notes(t, 1)]);
  const low = tuneOf('C3:48 D3:48 E3:48 F3:48 C3:96 E3:96', { clef: 'treble8' });
  T.setClef(low, 'bass', 0, when(0, 96)); T.setClef(low, 'treble8', 0, when(1));
  const again = fromABC(toABC(low)).tune;
  assert.deepEqual([clefs(again), notes(again)], [clefs(low), notes(low)]);
  // In the key, in the voice, and before a note, or on a line of its own; one that's there already is no change.
  const theirs = fromABC('X:1\nL:1/4\nM:4/4\nK:C clef=bass\nC,D,[K:clef=tenor]E,F, | [K:G clef=tenor] G,A,[V:1 clef=treble]Bc |\nK:clef=bass\nC,4 | [K:bass]C,4 |');
  assert.deepEqual([theirs.lost, clefs(theirs.tune), T.keyAt(theirs.tune, 1)], [[], 'bass 0.96 tenor 1.96 treble 2.0 bass', 1]);
  // Two voices on a staff that both say so change it once.
  const both = fromABC('X:1\nL:1/4\nM:4/4\n%%score (1 2)\nK:C\nV:1\nc4 | [K:clef=alto] c4 |\nV:2\nCDEF | [K:clef=alto] C4 |').tune;
  assert.equal(clefs(both), 'treble 1.0 alto');
});

/* ---- In the browser ---- */

const at8 = station();
const { page, fresh, done } = at8;
const see = async (p, tune) => {
  await p.goto('about:blank');
  await p.goto(at8.mock.base + '/notation/#t=' + await pack(tune));
  await p.waitForSelector('.ns[data-drawn]');
  await settled(p);
};
/* What's drawn, from left to right: [x, y, how wide, how high]. A clef inside a measure is one of the things its note has. */
const CLEF = ':is(.vf-clef, .vf-modifiers:not(:empty))';
const drawn = (p, what) => p.$$eval(`.ns-sheet ${what}`, (list) => list.map((el) => { const r = el.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }).sort((a, b) => a[0] - b[0]));

test('files: ours are the same after, and other programs’ are read', async () => {
  const p = await page();
  await p.goto(at8.mock.base + '/notation/');
  const back = (xml) => p.evaluate(async (x) => { const { toXML } = await import('/notation/xml.js'), { fromXML } = await import('/notation/read.js'); const got = fromXML(new DOMParser().parseFromString(x, 'application/xml')); return { ...got, xml: toXML(got.tune) }; }, xml);
  const t = left();
  S.secondVoice(t, 1);
  fill(T.line(t, 2), 'C3:192 C3:24 D3:24 E3:48 F3:96');
  T.setClef(t, 'tenor', 1, when(1, 24), when(1, 96));        // only the second voice has a note there
  const xml = toXML(t), got = await back(xml);
  assert.deepEqual([got.lost, got.xml, clefs(got.tune, 1)], [[], xml, 'bass 1.24 tenor 1.96 treble 3.0 bass']);
  const clef = (sign, line, more = '') => `<clef${more}><sign>${sign}</sign><line>${line}</line></clef>`;
  const note = (s, o, len = 1) => `<note><pitch><step>${s}</step><octave>${o}</octave></pitch><duration>${len}</duration><type>${{ 1: 'quarter', 2: 'half', 4: 'whole' }[len]}</type></note>`;
  const file = (...bars) => `<score-partwise><part-list/><part id="P1">${bars.map((x, k) => `<measure number="${k + 1}">${x}</measure>`).join('')}</part></score-partwise>`;
  const begin = (first, more = '') => `<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time>${first}${more}</attributes>`;
  // One at the end of a measure is the next one's, and one that says it again there is no change.
  const theirs = await back(file(`${begin(clef('F', 4))}${note('C', 3, 2)}<attributes>${clef('C', 4)}</attributes>${note('E', 3, 2)}<attributes>${clef('G', 2)}</attributes>`, `<attributes>${clef('G', 2)}</attributes>${note('C', 5, 4)}`, `${note('C', 5, 2)}<attributes>${clef('C', 1)}</attributes>${note('C', 4, 2)}`));
  assert.equal(clefs(theirs.tune), 'bass 0.96 tenor 1.0 treble 2.96 alto');
  assert.deepEqual(theirs.lost, ['some clefs (with others in their place)']);
  // A guitar's part, that sounds an octave below where it's written.
  const guitar = await back(file(`${begin(clef('G', 2), '<transpose><diatonic>0</diatonic><chromatic>0</chromatic><octave-change>-1</octave-change></transpose>')}${note('C', 4, 4)}`, `<attributes>${clef('F', 4)}</attributes>${note('C', 3, 4)}`));
  assert.deepEqual([clefs(guitar.tune), music(guitar.tune).slice(0, 2)], ['treble8 1.0 bass8', ['C3:192', 'C2:192']]);
  // To a tab and back isn't a change we have.
  const odd = await back(file(`${begin(clef('G', 2))}${note('C', 4, 4)}`, `<attributes>${clef('TAB', 5)}</attributes>${note('C', 4, 4)}`));
  assert.deepEqual([clefs(odd.tune), odd.lost], ['treble', ['changes of clef']]);
  await done(p);
});

test('it’s drawn in front of its notes, and they’re on the lines and spaces it says', async () => {
  const p = await page({ viewport: { width: 1200, height: 800 } }), t = tuneOf('C4:48 C4:48 C4:48 C4:48 C4:192 C4:192');
  T.setClef(t, 'bass', 0, when(0, 96)); T.setClef(t, 'treble', 0, when(1)); T.setClef(t, 'alto', 0, when(2));
  T.setChord(t, when(0, 96), 'F'); sing(t, at(0, 0), 0, 'one two three four five six');
  await see(p, t);
  const heads = await drawn(p, '.vf-notehead'), signs = await drawn(p, CLEF), y = heads.map((h) => h[1]);
  assert.equal(signs.length, 4);
  const under = (k) => Math.round((y[0] - y[k]) / 5);          // in lines and spaces of 5 pixels, over middle C under a treble staff
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(under), [0, 0, 12, 12, 0, 6]);
  // The first after two notes, one before each barline.
  const left = (k) => heads.filter((h) => h[0] < signs[k][0]).length;
  assert.deepEqual([0, 1, 2, 3].map(left), [0, 2, 4, 5]);
  for (const [x, , w] of signs) assert.ok(heads.every((h) => h[0] > x + w || h[0] + h[2] < x), 'clear of the notes');
  await done(p);
});

test('a tap, a letter and the piano are in the clef that’s there', async () => {
  const p = await fresh({ viewport: { width: 1200, height: 900 } }), choose = async (clef) => { await p.click('summary:text-is("From here")'); await p.selectOption('select[aria-label="Clef from here"]', clef); await p.click('summary:text-is("From here")'); };
  await type(p, '5 c d e f');
  await p.click('.ns-tools button:text-is("Form")');
  // The boxes in the menu are as wide as what's in them.
  await p.click('summary:text-is("From here")');
  const cut = await p.$$eval('.ns-here select', (list) => list.filter((el) => el.offsetParent && el.clientWidth < 60).map((el) => el.ariaLabel));
  assert.deepEqual(cut, []);
  assert.equal(await p.$eval('select[aria-label="Clef from here"]', (el) => el.selectedOptions[0].text), 'Treble clef');
  await p.click('summary:text-is("From here")');
  await choose('bass');
  await type(p, 'c g');
  let t = await kept(p);
  assert.deepEqual([clefs(t), music(t)[1]], ['treble 1.0 bass', 'C#3:48 G2:48 r:96'], 'nearest the middle of a bass staff');
  assert.equal(await p.$eval('.ns-piano', (el) => Number(el.dataset.top)), T.CLEFS.bass.top);
  // A tap on the top line, after them, is an A in bass clef.
  await settled(p);
  const [c3, , rest] = await drawn(p, '.vf-measure[id="2"] .vf-notehead');
  await p.mouse.click(rest[0] + rest[2] / 2, c3[1] + c3[3] / 2 - 5 * 5);        // C3 is in the second space up, and the top line is five over it
  t = await kept(p);
  assert.equal(music(t)[1], 'C#3:48 G2:48 A3:48 r:48');
  // Only what's selected: the one there was comes back after it.
  await type(p, 'ArrowLeft Shift+ArrowLeft');
  await choose('alto');
  t = await kept(p);
  assert.equal(clefs(t), 'treble 1.0 bass 1.48 alto 1.144 bass');
  assert.equal(await p.$eval('select[aria-label="Clef from here"]', (el) => el.value), 'alto');
  await type(p, 'Control+z');
  assert.equal(clefs(await kept(p)), 'treble 1.0 bass');
  // A drum set has none to choose.
  await p.click('.ns-set summary:text-is("Staff")');
  await p.click('.ns-clefs button:text-is("Drum set")');
  await p.click('summary:text-is("From here")');
  assert.equal(await p.isVisible('select[aria-label="Clef from here"]'), false);
  await done(p);
});
