/* Notation Station's staves and second voices: the rules in Node, the editor and the files in Chromium. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import * as K from '../notation/marks.js';
import * as St from '../notation/staves.js';
import { toXML } from '../notation/xml.js';
import { performance as perform } from '../notation/perform.js';
import { music, chords, n, fill, sing, station, type, kept, settled, printed } from './notation-page.mjs';

const at = (m, i) => ({ m, i });
/** Each line of a tune, as text. */
const lines = (t) => T.every(t).map((L) => music(L).join(' | '));
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is ${b}`);
/** A fiddle over a piano with two voices in its right hand, two measures of C. */
function trio() {
  const t = T.newTune({ title: 'Trio', key: 0, measures: 2 });
  St.nameStaff(t, 0, 'Fiddle');
  const right = St.addStaff(t, 0);
  St.nameStaff(t, right, 'Piano');
  St.addStaff(t, right, { clef: 'bass', brace: true });
  St.secondVoice(t, right);
  fill(t, 'C5:48 D5:48 E5:48 F5:48 G5:192');
  fill(T.line(t, 1), 'E5:96 F5:96 E5:192');
  fill(T.line(t, 2), 'C4:96 r:96');
  fill(T.line(t, 3), 'C3:96 G2:96 C3:192');
  T.setChord(t, { m: 0, t: 0 }, 'C');
  T.deleteMeasure(t, 2);                                     // the one after the last note
  return t;
}

test('a staff goes under his, a second voice on it, and each keeps its own clef, name and notes when another goes', () => {
  const t = trio();
  assert.deepEqual(St.staves(t), [
    { v: 0, clef: 'treble', name: 'Fiddle', rhythm: false, struck: false, kit: null, sticks: false, brace: false, two: false, sound: 'violin', level: 80, tab: null, holes: null }, { v: 1, clef: 'treble', name: 'Piano', rhythm: false, struck: false, kit: null, sticks: false, brace: false, two: true, sound: 'piano', level: 80, tab: null, holes: null },
    { v: 3, clef: 'bass', name: '', rhythm: false, struck: false, kit: null, sticks: false, brace: true, two: false, sound: 'piano', level: 80, tab: null, holes: null }]);
  assert.deepEqual([0, 1, 2, 3].map((v) => St.staffOf(t, v)), [0, 1, 1, 2]);
  assert.equal(St.addStaff(t, 0, { clef: 'alto' }), 1);
  assert.deepEqual(lines(t).map((x) => x.split(' ')[0]), ['C5:48', 'r:192', 'E5:96', 'C4:96', 'C3:96']);
  St.removeStaff(t, 1);
  assert.deepEqual(lines(t), lines(trio()));
  // The right hand goes, its second voice with it; the left stands by itself.
  St.removeStaff(t, 2);
  assert.deepEqual([lines(t).length, t.lines, lines(t)[1]], [2, [{ clef: 'bass' }], 'C3:96 G2:96 | C3:192']);
  St.removeStaff(t, 0);
  assert.deepEqual([t.name, t.clef, t.lines, lines(t)], [undefined, 'bass', undefined, ['C3:96 G2:96 | C3:192']]);
  assert.ok(t.measures.every((M) => !('lines' in M)));
  assert.equal(St.removeStaff(t, 0), false);
  // A second voice with nothing in it is let go, but not the one he's on.
  const u = trio();
  T.clear(T.line(u, 2), at(0, 0), at(0, 1));
  assert.equal(St.letGo(u, 2), 2);
  assert.equal(St.letGo(u, 3), 2);
  assert.equal(T.count(u), 3);
});

test('what changes the measures changes them for every staff', () => {
  const t = trio();
  T.addMeasure(t, 1);
  assert.deepEqual(lines(t).map((x) => x.split(' | ')[1]), ['r:192', 'r:192', 'r:192', 'r:192']);
  T.deleteMeasure(t, 1);
  assert.deepEqual(lines(t), lines(trio()));
  // Split where the fiddle has a note: what the others hold over it goes on, tied; joined, it's as long.
  T.split(t, at(0, 1));
  assert.deepEqual(lines(t).map((x) => x.split(' | ').slice(0, 2).join(' | ')), ['C5:48 | D5:48 E5:48 F5:48', 'E5:48~ | E5:48 F5:96', 'C4:48~ | C4:48 r:96', 'C3:48~ | C3:48 G2:96']);
  T.split(t, at(1, 0));
  assert.equal(lines(t)[3].split(' | ')[0], 'C3:48~ C3:48 G2:96');
  const u = trio();
  T.setTime(u, [2, 4]);
  assert.deepEqual(lines(u).map((x) => x.split(' | ').slice(0, 3).join(' | ')), ['C5:48 D5:48 | E5:48 F5:48 | G5:96~', 'E5:96 | F5:96 | E5:96~', 'C4:96 | r:96 | r:96', 'C3:96 | G2:96 | C3:96~']);
  T.setPickup(u, 24);
  assert.deepEqual(lines(u).map((x) => x.split(' | ')[0]), ['r:24', 'r:24', 'r:24', 'r:24']);
  T.transpose(u, 2);
  assert.deepEqual([lines(u).map((x) => x.split(' | ')[1]), chords(u)[1]], [['D5:48 E5:48', 'F#5:96', 'D4:96', 'D3:96'], '0D']);
  // A new staff has as many measures, each as long as it is.
  St.addStaff(u, 0);
  assert.equal(music(T.line(u, 1))[0], 'r:24');
});

test('a note reads by either voice of its staff; music goes from one staff to another, the chords only with the first', () => {
  const t = trio(), upper = T.line(t, 1), lower = T.line(t, 2);
  T.accidental(upper, at(0, 0), 1);
  assert.deepEqual([T.readsAs(lower, at(0, 1), n('E5').n), T.readsAs(T.line(t, 0), at(0, 2), n('E5').n), T.readsAs(lower, at(1, 0), n('E5').n)], [1, 0, 0]);
  const left = T.copy(T.line(t, 3), ...T.measureAt(T.line(t, 3), 0));
  assert.equal(left.chords, undefined);
  T.paste(t, at(0, 0), left);                                // up into the fiddle's staff, by octaves
  assert.deepEqual([music(t)[0], chords(t)[0]], ['C4:96 G3:96', '0C']);
  T.paste(T.line(t, 3), at(1, 0), T.copy(t, ...T.measureAt(t, 0)));
  assert.deepEqual([music(T.line(t, 3))[1], chords(t).join('')], ['C4:96 G3:96', '0C']);
  // Writing on past the end adds a measure for everyone.
  const L = T.line(t, 3), { next } = T.write(L, at(1, 1), { d: 96, p: [n('C3')] });
  assert.deepEqual([next, t.measures.length, L.measures.length, music(T.line(t, 0))[2]], [at(2, 0), 3, 3, 'r:192']);
});

test('every staff sounds together; a piano is as loud all over, and a held note holds them all', () => {
  const t = trio();
  K.dynamic(T.line(t, 1), at(0, 0), 'p');
  K.hairpin(T.line(t, 1), at(1, 0), at(1, 0), '<');
  K.mark(T.line(t, 1), at(0, 1), at(0, 1), 'fermata');
  const { notes, steps, length } = perform(t);
  const of = (v) => notes.filter((x) => x.v === v);
  assert.deepEqual(notes.slice(0, 4).map((x) => [x.t, x.midi, x.vol]), [[0, 72, 1], [0, 76, 0.6], [0, 60, 0.6], [0, 48, 0.6]]);
  assert.deepEqual([of(2).length, of(3).map((x) => x.vol)], [1, [0.6, 0.6, 0.6]]);
  assert.deepEqual(steps.map((s) => [s.t, s.m, s.at]), [[0, 0, 0], [1, 0, 48], [2, 0, 96], [3.75, 0, 144], [5.5, 1, 0]]);
  near(of(1)[1].dur, 3.5);
  near(length, 9.5);
  // The left hand's own dynamic is its own from there on.
  K.dynamic(T.line(t, 3), at(1, 0), 'f');
  assert.deepEqual(perform(t).notes.filter((x) => x.v === 3).map((x) => x.vol), [1, 1, 1.3]);
  // Only what he selected, on its own staff.
  const some = perform(T.line(t, 3), 0, [at(0, 1), at(1, 0)]);
  assert.deepEqual([some.notes.map((x) => [x.t, x.midi]), some.length], [[[0, 43], [2, 48]], 6]);
});

test('a piano is one part with two staves; a second voice is written only where it has something', () => {
  const t = trio();
  T.accidental(T.line(t, 1), at(0, 0), 1);
  T.write(T.line(t, 2), at(0, 1), { d: 96, p: [n('E#5')] });
  const xml = toXML(t), parts = xml.split('<part id').slice(1).map((x) => x.split('<measure ').slice(1));
  assert.deepEqual([parts.length, [...xml.matchAll(/<part-name>(.*?)</g)].map((x) => x[1])], [2, ['Fiddle', 'Piano']]);
  assert.match(parts[1][0], /<staves>2<\/staves><clef number="1"><sign>G<.*<clef number="2"><sign>F</);
  assert.deepEqual([...parts[1][0].matchAll(/<voice>(\d)<\/voice>/g)].map((x) => x[1]).join(''), '112255');
  assert.deepEqual([...parts[1][0].matchAll(/<stem>(\w+)</g)].map((x) => x[1]), ['up', 'up', 'down', 'down']);
  assert.equal([...parts[1][0].matchAll(/<accidental>/g)].length, 1);        // the first voice's; the second's reads by it
  assert.deepEqual([...parts[1][1].matchAll(/<voice>(\d)<\/voice>/g)].map((x) => x[1]).join(''), '15');
  assert.doesNotMatch(parts[1][1], /<stem>/);
  assert.equal([...xml.matchAll(/<harmony>/g)].length, 1);
});

/* ---- In the browser ---- */

const S = station();
const { page, fresh, done } = S;
const read = (p, xml) => p.evaluate(async (x) => {
  const { toXML: write } = await import('/notation/xml.js'), { fromXML } = await import('/notation/read.js');
  const got = fromXML(new DOMParser().parseFromString(x, 'application/xml'));
  return { ...got, xml: write(got.tune) };
}, xml);

test('a score comes back from its file as it was, and other programs’ scores come in', async () => {
  const p = await fresh({ viewport: { width: 1280, height: 900 } });
  const t = trio();
  sing(T.line(t, 3), at(0, 0), 0, 'low words');
  K.slur(T.line(t, 1), at(0, 0), at(0, 1)); K.slur(T.line(t, 3), at(0, 0), at(1, 0));
  K.dynamic(T.line(t, 2), at(0, 1), 'pp'); K.hairpin(T.line(t, 3), at(0, 0), at(0, 1), '>');
  const got = await read(p, toXML(t));
  assert.deepEqual([got.lost, got.xml, got.tune.lines], [[], toXML(t), t.lines]);
  assert.deepEqual(got.tune.measures, JSON.parse(JSON.stringify(t.measures)));
  // A clarinet, written higher than it sounds; a drum; a piano whose measures leave out rests, with
  // three voices in its right hand, a cue and a hidden note; and a guitar, an octave under its notes.
  const note = (pitch, d, { v = 1, s = 0, more = '', of = '' } = {}) => `<note${of}>${/chord|cue/.exec(more) ? more : ''}<pitch><step>${pitch[0]}</step>${pitch[1] === '#' ? '<alter>1</alter>' : ''}<octave>${pitch.at(-1)}</octave></pitch><duration>${d}</duration><voice>${v}</voice>${s ? `<staff>${s}</staff>` : ''}</note>`;
  const back = (d) => `<backup><duration>${d}</duration></backup>`;
  const part = (id, key, clefs, more, notes) => `<part id="${id}"><measure number="1"><attributes><divisions>1</divisions><key><fifths>${key}</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time>${clefs}${more}</attributes>${notes}</measure></part>`;
  const treble = '<clef><sign>G</sign><line>2</line></clef>';
  const other = await read(p, `<score-partwise><part-list>${['Clarinet', 'Drums', 'Piano', 'Guitar'].map((x, k) => `<score-part id="P${k}"><part-name>${x}</part-name></score-part>`).join('')}</part-list>
${part('P0', 2, treble, '<transpose><diatonic>-1</diatonic><chromatic>-2</chromatic></transpose>', note('F#4', 2) + note('D5', 2))}
${part('P1', 0, '', '', '<note><unpitched/><duration>4</duration></note>')}
${part('P2', 0, `<staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef>`, '',
    note('C5', 1, { s: 1 }) + note('E5', 1, { s: 1, more: '<chord/>' }) + note('D5', 1, { s: 1, of: ' print-object="no"' }) + note('E5', 2, { s: 1 }) + back(4) + '<forward><duration>2</duration></forward>' + note('A4', 2, { v: 2, s: 1 }) + back(2) + note('F4', 1, { v: 3, s: 1 })
    + back(3) + note('C3', 1, { v: 5, s: 2 }) + note('B3', 1, { v: 5, s: 2, more: '<cue/>' }) + note('G2', 2, { v: 5, s: 2 }) + note('G#2', 2, { v: 5, s: 2, more: '<chord/>' }))}
${part('P3', 0, treble, '<transpose><chromatic>0</chromatic><octave-change>-1</octave-change></transpose>', note('E4', 4))}</score-partwise>`);
  assert.deepEqual(lines(other.tune), ['E4:96 C5:96', 'B4:192', 'C5+E5:48 r:48 E5:96', 'r:96 A4:96', 'C3:48 r:48 G2+Ab2:96', 'E3:192'], 'and two notes on one line of a chord are on two');
  assert.deepEqual([other.tune.key, other.tune.name, other.tune.lines], [0, 'Clarinet', [{ name: 'Drums', rhythm: true, hit: 'conga' }, { name: 'Piano' }, { voice: 2 }, { clef: 'bass', brace: true }, { clef: 'treble8', name: 'Guitar', sound: 'guitar' }]]);
  assert.deepEqual(other.lost.sort(), ['a third voice on a staff', 'cue notes', 'the instrument’s transposition']);
  await done(p);
});

/* Where a pitch is on the staff he's on, by its line: 9 spaces tall, from 2.5 above the staff. */
async function onStaff(p, clef = 'treble') {
  const b = await p.locator('.ns-line:not([hidden])').or(p.locator('.ns-band:not([hidden])')).last().boundingBox(), sp = b.height / 9;
  return { x: b.x + b.width / 2, sp, y: (name) => b.y + 2.5 * sp + (T.CLEFS[clef].top - n(name).n) * sp / 2 };
}
const where = (p) => p.evaluate(() => { const { line, at: a, typed } = document.querySelector('.ns').dataset; return `${line}: ${a}${typed && ` after ${typed}`}`; });
const menu = async (p, name) => { await p.click('.ns-menu.down:first-child > summary'); await p.click(`.ns-menu.down:first-child button:text-is("${name}")`); };

test('by keyboard: a left hand, the staves above and below, a second voice under a note; undo goes back to the staff it was on', async () => {
  const p = await fresh({ viewport: { width: 1280, height: 900 } });
  await type(p, '5 d e f g');
  await menu(p, 'Add a left hand');
  assert.equal(await where(p), '1: 0,0');
  await type(p, '6 d a 7 d');
  await settled(p);
  assert.deepEqual(lines(await kept(p)).map((x) => x.split(' | ').slice(0, 2).join(' | ')), ['D5:48 E5:48 F#5:48 G5:48 | r:192', 'D3:96 A2:96 | D3:192']);
  assert.equal(await p.locator('.ns-paper .staffline').count(), 4);
  await p.keyboard.press('Alt+ArrowUp');
  assert.equal(await where(p), '0: 2,0');
  await p.keyboard.press('Alt+ArrowUp');                      // there's nothing over it
  await type(p, 'Home ArrowRight ArrowRight');
  await p.keyboard.press('l');                                // under the note he's on
  assert.equal(await where(p), '1: 0,1');
  assert.equal(await p.getAttribute('.ns-menu button:text-is("Second voice")', 'aria-pressed'), 'true');
  await type(p, '5 a b');
  await settled(p);
  assert.deepEqual(lines(await kept(p)).map((x) => x.split(' | ')[0]), ['D5:48 E5:48 F#5:48 G5:48', 'r:96 A4:48 B4:48', 'D3:96 A2:96']);
  assert.equal(await p.locator('.ns-paper .vf-stavenote').count(), 4 + 3 + 3 + 7 + 6);       // with the empty measures' rests
  // Undo is where it was: in the second voice, then the lower staff.
  await type(p, 'u Control+z Control+z');
  assert.equal(await where(p), '1: 0,1');
  await type(p, 'Control+z');
  assert.deepEqual([await where(p), lines(await kept(p)).length], ['1: 1,0 after 0,1', 2]);
  // One he leaves empty isn't kept, and nor is it drawn.
  await p.keyboard.press('Alt+ArrowUp');
  await type(p, 'l Alt+ArrowDown');
  assert.match(await where(p), /^1: /);
  await type(p, '6 b');
  assert.equal(lines(await kept(p)).length, 2);
  await done(p);
});

test('a second voice begun under the middle of a triplet begins where that does', async () => {
  const p = await fresh({ viewport: { width: 1280, height: 900 } });
  await type(p, '5 d 4 t e f g 5 a ArrowLeft ArrowLeft');
  assert.equal(await where(p), '0: 0,3');
  await type(p, 'l 5 b');
  assert.deepEqual(lines(await kept(p)).map((x) => x.split(' | ')[0]), ['D5:48 E5:163 F#5:163 G5:163 A5:48 r:48', 'r:48 B4:48 r:96']);
  await done(p);
});

test('the mouse writes on the staff it’s over and picks a note of either voice; a drag stays on its own staff', async () => {
  const p = await fresh({ viewport: { width: 1280, height: 900 } });
  await type(p, '6 d g');
  await menu(p, 'Add a left hand');
  await settled(p);
  const low = await onStaff(p, 'bass');
  await p.keyboard.press('Alt+ArrowUp');
  const high = await onStaff(p);
  await type(p, 'Home l');
  await type(p, '6 g a');
  await settled(p);
  await p.mouse.click(low.x, low.y('D3'));
  await settled(p);
  assert.deepEqual([await where(p), lines(await kept(p))[2].split(' | ')[0]], ['2: 0,1 after 0,0', 'D3:96 r:96']);
  // On a note's head it's that voice's; anywhere else on the staff, the first's, or the one he's on.
  await p.mouse.click(high.x, high.y('G4'));
  assert.equal(await where(p), '1: 0,0');
  await p.mouse.click(high.x, high.y('D5'));
  assert.equal(await where(p), '0: 0,0');
  // Dragged down past the lower staff, it's still the upper one's.
  await p.waitForTimeout(450);                                // or it's a double click
  await p.mouse.move(high.x, high.y('D5'));
  await p.mouse.down();
  await p.mouse.move(high.x, high.y('C5'));
  await p.mouse.move(high.x, high.y('F3'));
  await p.mouse.up();
  assert.deepEqual(lines(await kept(p)).map((x) => x.split(' | ')[0]), ['F#3:96 G5:96', 'G4:96 A4:96', 'D3:96 r:96']);
  // And so is what's selected along it.
  await p.mouse.move(low.x, low.y('D3'));
  await p.mouse.down();
  await p.mouse.move(low.x + 40, low.y('D3'), { steps: 3 });
  await p.mouse.move(low.x + 600, high.y('D5'), { steps: 3 });
  await p.mouse.up();
  const { line, sel } = await p.evaluate(() => ({ ...document.querySelector('.ns').dataset }));
  assert.equal(line, '2');
  assert.match(sel, /^0,0 [1-3],0$/);
  await done(p);
});

test('on an iPad: a tap goes to the staff it’s on, the piano to its clef, and scrolling leaves him where he was', async () => {
  const p = await fresh({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true });
  await p.tap('.ns-piano [aria-label="D5"]');
  await p.tap('.ns-menu.down:first-child > summary');
  await p.tap('.ns-menu button:text-is("Add a left hand")');
  await settled(p);
  assert.deepEqual(await p.$$eval('.ns-piano .w', (l) => [l[0].ariaLabel, l.at(-1).ariaLabel]), ['B1', 'E4']);
  await p.tap('.ns-piano [aria-label="D3"]');
  await settled(p);
  const low = await onStaff(p, 'bass');
  await p.keyboard.press('Alt+ArrowUp');
  await settled(p);
  const high = await onStaff(p);
  assert.deepEqual(await p.$$eval('.ns-piano .w', (l) => l[0].ariaLabel), 'G3');
  await p.touchscreen.tap(low.x, low.y('A2'));
  assert.equal(await where(p), '1: 0,2 after 0,1');
  await p.touchscreen.tap(high.x, high.y('F5'));
  await settled(p);
  assert.deepEqual([await where(p), lines(await kept(p)).map((x) => x.split(' | ')[0])], ['0: 0,2 after 0,1', ['D5:24 F#5:24 r:48 r:96', 'D3:24 A2:24 r:48 r:96']]);
  // A finger that only scrolls the page doesn't take him to where it began.
  const cdp = await p.context().newCDPSession(p), touch = (kind, y) => cdp.send('Input.dispatchTouchEvent', { type: kind, touchPoints: y ? [{ x: low.x + 200, y }] : [] });
  await touch('touchStart', low.y('A2'));
  for (let k = 1; k < 6; k++) await touch('touchMove', low.y('A2') - 20 * k);
  await touch('touchEnd');
  assert.match(await where(p), /^0: /);
  await done(p);
});

test('the staff menu: a name, a clef, an octave for both its voices, and out again', async () => {
  const p = await fresh({ viewport: { width: 1280, height: 900 } });
  await type(p, '6 d g Home l 6 g a');
  await menu(p, 'Add a staff');
  await p.click('.ns-menu.down:first-child > summary');
  await p.fill('[aria-label="Staff name"]', 'Guitar');
  await p.keyboard.press('Enter');
  await p.click('.ns-clefs button:text-is("Treble, octave down")');
  await type(p, '6 e');
  await settled(p);
  assert.equal(await p.textContent('.ns-set summary'), 'Staff 2');
  assert.ok((await p.$$eval('.ns-paper text', (l) => l.map((x) => x.textContent))).includes('Guitar'));
  let t = await kept(p);
  assert.deepEqual([t.lines, lines(t)[2].split(' | ')[0]], [[{ voice: 2 }, { clef: 'treble8', name: 'Guitar', sound: 'guitar' }], 'E4:96 r:96']);
  await p.keyboard.press('Alt+ArrowUp');
  assert.equal(await p.textContent('.ns-set summary'), 'Staff 1');
  await p.click('summary:text-is("Transpose")');
  await p.click('button:text-is("Up an octave")');
  await settled(p);
  assert.deepEqual(lines(await kept(p)).map((x) => x.split(' | ')[0]), ['D6:96 G6:96', 'G5:96 A5:96', 'E4:96 r:96']);
  await menu(p, 'Take out this staff');
  t = await kept(p);
  assert.deepEqual([t.name, t.clef, t.lines, lines(t).map((x) => x.split(' | ')[0])], ['Guitar', 'treble8', undefined, ['E4:96 r:96']]);
  assert.equal(await p.isDisabled('.ns-menu button:text-is("Take out this staff")'), true);
  await done(p);
});

test('words go under the staff he’s on and chords over the first; the band goes down them all as it plays', async () => {
  const p = await page({ viewport: { width: 1280, height: 900 } });
  await p.goto(S.mock.base + '/studio/notation/');
  await p.setInputFiles('input[type="file"]', { name: 'trio.musicxml', mimeType: 'application/xml', buffer: Buffer.from(toXML(trio())) });
  await p.waitForSelector('.ns[data-drawn]');
  await settled(p);
  await p.keyboard.press('Alt+ArrowDown');
  await p.keyboard.press('Alt+ArrowDown');
  await type(p, 'Control+l');
  await p.keyboard.type('low ');
  await p.keyboard.press('Escape');
  await type(p, 'k');
  await p.keyboard.type('F');
  await p.keyboard.press('Enter');
  await settled(p);
  const text = async (x) => p.locator('.ns-paper text', { hasText: new RegExp(`^${x}$`) }).boundingBox();
  const heads = await p.$$eval('.ns-paper .staffline', (l) => l.map((x) => x.querySelector('.vf-notehead').getBoundingClientRect().top));      // each staff's first
  assert.deepEqual([chords(await kept(p))[0], (await text('F')).y < heads[0], (await text('low')).y > heads[2]], ['0F', true, true]);
  // From the fiddle, pressing the word goes to the left hand and opens it.
  await type(p, 'Alt+ArrowUp Alt+ArrowUp');
  const w = await text('low');
  await p.mouse.click(w.x + w.width / 2, w.y + w.height / 2);
  assert.equal(await p.inputValue('.ns-box input'), 'low');
  await p.keyboard.type('deep');
  await p.keyboard.press('Enter');
  assert.deepEqual([(await where(p))[0], T.evOf((await kept(p)).measures[0], 3)[0].ly], ['3', [{ t: 'deep' }]]);
  await p.click('.ns-play');
  await p.waitForSelector('.ns-now:not([hidden])');
  const now = await p.locator('.ns-now').boundingBox();
  assert.ok(now.y < heads[0] && now.y + now.height > heads[2] + 10);
  await done(p);
});

test('Print has every staff, by name; the studio’s tools take the first as the tune', async () => {
  const p = await page({ viewport: { width: 1200, height: 900 } });
  await p.goto(S.mock.base + '/studio/notation/');
  const t = trio();
  await p.setInputFiles('input[type="file"]', { name: 'trio.musicxml', mimeType: 'application/xml', buffer: Buffer.from(toXML(t)) });
  await p.waitForSelector('.ns[data-drawn]');
  await printed(p);
  const names = await p.$$eval('.ns-print text', (l) => l.map((x) => x.textContent));
  assert.deepEqual(['Trio', 'Fiddle', 'Piano'].filter((x) => !names.includes(x)), []);
  assert.equal(await p.locator('.ns-print .staffline').count(), 3);
  // A piano by itself, its right hand's upper voice being the tune.
  St.removeStaff(t, 0);
  const got = await p.evaluate(async (files) => {
    const { parseXML, slimXML, pieceInfo } = await import('/lesson/score.js');
    const { melody } = await import('/studio/tunes/melody.js'), { snippet } = await import('/hall-of-fame/music.js');
    return files.map((xml) => ({ tune: melody(parseXML(xml)).notes, bars: snippet(xml).bars, parts: pieceInfo(slimXML(xml)).parts }));
  }, [toXML(trio()), toXML(t)]);
  assert.deepEqual(got, [{ tune: [[72, 1], [74, 1], [76, 1], [77, 1], [79, 4]], bars: 2, parts: ['Fiddle', 'Piano'] }, { tune: [[76, 2], [77, 2], [76, 4]], bars: 2, parts: ['Piano'] }]);
  await done(p);
});
