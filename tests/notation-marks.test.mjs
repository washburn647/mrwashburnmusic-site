/* Notation Station's marks: slurs, bowings and the rest over a note, how loud, grace notes, the words
   and the clefs; the rules in Node, the editor and the files in Chromium. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import * as K from '../notation/marks.js';
import { toXML } from '../notation/xml.js';
import { performance as perform } from '../notation/perform.js';
import { music, n, fill, sing, station, type, kept, settled } from './notation-page.mjs';

const at = (m, i) => ({ m, i });
const tuneOf = (text, more = {}) => { const t = T.newTune({ key: 0, measures: 2, ...more }); fill(t, text); return t; };
/** What each event up to the last note carries, as text: 'slur', 's' (a new slur too), 'staccato', 'mf', '<', a syllable, 'grace'. */
const carried = (t) => T.places(t, at(0, 0), at(T.lastUsed(t), t.measures[T.lastUsed(t)].ev.findLastIndex((e) => !T.isRest(e)))).map((q) => T.at(t, q)).map((e) => [e.dyn, e.hair, e.slur === true ? 'slur' : e.slur, ...(e.marks || []), ...(e.ly || []).map((w) => (w ? w.t + (w.to || '') : '.')), e.grace && 'grace'].filter(Boolean).join(' '));

test('a note has one mark of each kind; a mark goes on every note he means, and off when they all have it', () => {
  const t = tuneOf('C5:48 D5:48 r:48 E5:48 F5:96 G5:96');
  t.measures[0].ev[3].p = [n('F5')];
  T.tie(t, at(0, 3));                                       // held on into the next measure
  K.mark(t, at(0, 0), at(1, 1), 'staccato');
  assert.deepEqual(carried(t), ['staccato', 'staccato', '', 'staccato', '', 'staccato']);
  K.mark(t, at(0, 0), at(0, 0), 'tenuto');
  K.mark(t, at(0, 0), at(0, 0), 'up-bow');
  assert.equal(carried(t)[0], 'tenuto up-bow');
  K.mark(t, at(0, 0), at(0, 1), 'staccato');
  assert.deepEqual(carried(t).slice(0, 2), ['staccato up-bow', 'staccato']);
  K.mark(t, at(0, 0), at(1, 1), 'staccato');
  assert.deepEqual(carried(t), ['up-bow', '', '', '', '', '']);
  assert.equal(K.mark(t, at(0, 2), at(0, 2), 'fermata'), false);
});

test('a slur grows as he writes, two can share a note, and it keeps to notes', () => {
  const t = tuneOf('C5:24 D5:24 E5:24 F5:24 G5:24 r:24 A5:48');
  K.slur(t, at(0, 0), at(0, 1), true);
  K.slur(t, at(0, 1), at(0, 2), true);                      // on from the one that's there
  assert.deepEqual(carried(t).slice(0, 4), ['slur', 'slur', '', '']);
  K.slur(t, at(0, 2), at(0, 4));                            // selected: another one, from its last note
  assert.deepEqual(carried(t).slice(0, 5), ['slur', 'slur', 's', 'slur', '']);
  K.slur(t, at(0, 0), at(0, 2));
  assert.deepEqual(carried(t).slice(0, 5), ['', '', 'slur', 'slur', '']);
  K.slur(t, at(0, 0), at(0, 2));                            // and back, up to where the next one starts
  assert.deepEqual(carried(t).slice(0, 5), ['slur', 'slur', 's', 'slur', '']);
  assert.equal(K.slur(t, at(0, 4), at(0, 5)), false);       // one note and a rest
  T.erase(t, at(0, 3));
  assert.deepEqual(carried(t).slice(0, 5), ['slur', 'slur', 's', 'slur', '']);      // over a rest in the middle
  T.erase(t, at(0, 4));
  assert.deepEqual(carried(t).slice(0, 4), ['slur', 'slur', '', '']);
  // To the end of a note that's held.
  const u = tuneOf('C5:144 D5:48 D5:96 E5:96');
  T.tie(u, at(0, 1));
  K.slur(u, at(0, 0), at(0, 1));
  assert.deepEqual(carried(u), ['slur', 'slur', '', '']);
  assert.equal(K.slur(tuneOf('C5:96 C5:96'), at(0, 0), at(0, 0)), false);
});

test('words go on the notes that are sung, a syllable to each, in as many verses as there are', () => {
  const t = tuneOf('C5:48 r:48 D5:96 D5:48 E5:48 F5:48 G5:48');
  T.tie(t, at(0, 2));
  const end = sing(t, at(0, 0), 0, ' Oh  Su-san-na ');
  assert.deepEqual(carried(t), ['Oh', '', 'Su-', '', 'san-', 'na', '']);
  assert.deepEqual(end, at(1, 3));
  K.word(t, at(1, 0), 1, 'x');
  assert.deepEqual(K.singing(t, at(1, 0)), at(0, 2));       // a held note's word is where it began
  K.word(t, at(1, 0), 1, '');
  sing(t, at(0, 2), 1, 'la_ me');
  assert.deepEqual(carried(t), ['Oh', '', 'Su- la_', '', 'san- me', 'na', '']);
  assert.equal(K.verses(t), 2);
  assert.equal(sing(t, at(1, 2), 0, 'far too man-y'), null);
  assert.deepEqual(carried(t).slice(-2), ['far', 'too']);
});

test('what notes carry goes with them: copied, barred again, in another key or clef, made longer, or played over', () => {
  const t = tuneOf('C5:48 D5:48 E5:48 F5:48 G5:96 r:96');
  K.slur(t, at(0, 1), at(1, 0));
  K.dynamic(t, at(0, 0), 'p');
  K.hairpin(t, at(0, 0), at(0, 2), '<');
  sing(t, at(0, 0), 0, 'one two three four five');
  K.grace(t, at(0, 2), n('D5'));
  const was = ['p < one', '< slur two', '< slur three grace', 'slur four', 'five', ''];         // and a rest
  assert.deepEqual(carried(t), was.slice(0, 5));
  T.paste(t, at(2, 0), T.copy(t, at(0, 0), at(1, 1)));
  assert.deepEqual(carried(t), [...was, ...was.slice(0, 5)]);
  assert.ok(!T.copy(t, at(0, 1), at(0, 2)).ev[1].slur);     // no slur to what wasn't copied
  T.setTime(t, [3, 4]);
  assert.deepEqual(carried(t).slice(0, 5), was.slice(0, 5));
  T.setTime(t, [4, 4]);
  T.transpose(t, 2);
  assert.deepEqual([music(t)[0], t.measures[0].ev[2].grace], ['D5:48 E5:48 F#5:48 G5:48', [n('E5')]]);
  T.setClef(t, 'bass');                                     // as it sounds, if it fits; or an octave from it
  assert.equal(music(t)[0], 'D4:48 E4:48 F#4:48 G4:48');
  T.setClef(t, 'treble');
  assert.deepEqual([music(t)[0], t.clef], ['D4:48 E4:48 F#4:48 G4:48', undefined]);
  // Too long for its measure: how loud and the word are at its start, the slur and the hairpin to its end.
  T.setLength(t, at(0, 2), 192);
  assert.deepEqual(carried(t).slice(0, 4), ['p < one', '< slur two', '< slur three grace', '<']);
});

test('it plays as it’s marked', () => {
  const t = tuneOf('C5:48 D5:48 E5:48 F5:48 G5:48 A5:48 B5:48 C6:48', { measures: 3 });
  K.dynamic(t, at(0, 0), 'p');
  K.hairpin(t, at(0, 2), at(0, 3), '<');
  K.dynamic(t, at(1, 0), 'f');
  K.mark(t, at(0, 1), at(0, 1), 'staccato');
  K.mark(t, at(1, 1), at(1, 1), 'accent');
  K.slur(t, at(0, 2), at(0, 3));
  K.mark(t, at(1, 3), at(1, 3), 'fermata');
  const { notes, length } = perform(t);
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is ${b}`);
  assert.deepEqual(notes.slice(0, 2).map((x) => x.vol), [0.6, 0.6]);
  assert.ok(notes[2].vol < notes[3].vol && notes[3].vol < notes[4].vol && notes[4].vol < notes[5].vol && notes[6].vol === notes[4].vol);
  assert.deepEqual(notes.slice(0, 4).map((x) => x.gate), [0.96, 0.5, 1, 0.96]);
  near(notes[7].dur, 1.75);
  near(length, 8.75);
  // A trill goes to the note above in the key; grace notes come first, out of the note's own time.
  const u = tuneOf('B4:48 r:48 C5:96', { key: 1, measures: 1 });
  K.mark(u, at(0, 0), at(0, 0), 'trill-mark');
  K.grace(u, at(0, 2), n('B4'));
  K.grace(u, at(0, 2), n('D5'));
  const p = perform(u).notes, trill = p.filter((x) => x.t < 1);
  assert.deepEqual([...new Set(trill.map((x) => x.midi))], [71, 72]);
  assert.equal(trill.at(-1).midi, 71);
  near(trill.reduce((s, x) => s + x.dur, 0), 1);
  assert.deepEqual(p.filter((x) => x.t >= 2).map((x) => x.midi), [71, 74, 72]);
  near(p.at(-1).t + p.at(-1).dur, 4);
});

/* ---- In the browser ---- */

const S = station();
const { page, fresh, done } = S;
// All but a strum, which has no pitch in a file: it's in the middle of the staff (tests/notation-heads.test.mjs).
const PITCHED = Object.keys(K.MARKS).filter((k) => k !== 'slash');
const back = (p, xml) => p.evaluate(async (x) => { const { toXML } = await import('/notation/xml.js'), { fromXML } = await import('/notation/read.js'); const got = fromXML(new DOMParser().parseFromString(x, 'application/xml')); return { ...got, xml: toXML(got.tune) }; }, xml);

test('everything a note can carry is the same after MusicXML and back, and other programs’ ways are read too', async () => {
  const p = await fresh({ viewport: { width: 1280, height: 900 } });
  const t = tuneOf('C5:24 D5:24 E5:24 F5:24 G5:48 A5:48 B5:96 C6:48 r:48 C5:48 D5:48 E5:48 F5:48 C5:48 D5:48 E5:48 F5:48 G5:48 A5:48 B5:48 C5:48 C5:48 D5:48 E5:48 F5:48 G5:48 E5:48 D5:96', { title: 'All of it' });
  const places = T.places(t, at(0, 0), at(6, 2)).filter((x) => !T.isRest(T.at(t, x)));
  PITCHED.forEach((k, i) => { if (k === 'arpeggiate') T.addPitch(t, places[i], n('E4')); assert.equal(K.mark(t, places[i], places[i], k), true, k); });
  K.mark(t, at(0, 0), at(0, 0), 'fermata');
  K.slur(t, at(0, 0), at(0, 2)); K.slur(t, at(0, 2), at(0, 4)); K.slur(t, at(0, 5), at(1, 1)); K.slur(t, at(2, 0), at(2, 3));
  K.dynamic(t, at(0, 0), 'pp'); K.dynamic(t, at(1, 2), 'ff');
  K.hairpin(t, at(0, 1), at(1, 0), '<'); K.hairpin(t, at(2, 0), at(2, 3), '>');
  K.grace(t, at(0, 4), n('F#5')); K.grace(t, at(2, 1), n('E5')); K.grace(t, at(2, 1), n('C5'));
  sing(t, at(0, 0), 0, 'Oh Su-san-na don’t you_ cry');
  sing(t, at(0, 1), 2, 'third <verse> & all');
  t.clef = 'treble8';
  T.setClef(t, 'treble8');
  const got = await back(p, toXML(t));
  assert.deepEqual([got.lost, got.xml], [[], toXML(t)]);
  const plain = (x) => JSON.parse(JSON.stringify(x));
  assert.deepEqual(got.tune.measures, plain(t.measures.slice(0, T.lastUsed(t) + 1)));
  assert.equal(got.tune.clef, 'treble8');
  // Slurs numbered as they like, one inside another; a hairpin by its offset; syllables with an elision.
  const note = (s, more = '', of = '') => `<note>${of}<pitch><step>${s}</step><octave>3</octave></pitch>${/grace/.test(of) ? '' : '<duration>4</duration>'}<voice>1</voice>${more}</note>`;
  const slur = (type, k) => `<notations><slur type="${type}" number="${k}"/></notations>`;
  const other = await back(p, `<score-partwise><part-list/><part id="P1"><measure number="1"><attributes><divisions>4</divisions><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>F</sign><line>4</line></clef></attributes>
<direction><direction-type><wedge type="crescendo"/></direction-type><offset>4</offset></direction><direction><direction-type><dynamics><sfz/></dynamics></direction-type></direction>
${note('C', slur('start', 3) + '<lyric><text>Glo</text><elision> </elision><text>ri</text><syllabic>begin</syllabic></lyric>')}${note('D', slur('start', 1))}${note('E', '', '<grace/>')}${note('E', slur('stop', 1))}
<direction><direction-type><wedge type="stop"/></direction-type></direction>${note('F', slur('stop', 3) + '<lyric number="2"><text>two</text></lyric>')}</measure></part></score-partwise>`);
  assert.deepEqual(carried(other.tune), ['sfz Glo ri-', '< slur', '< grace', '. two']);
  assert.equal(other.tune.clef, 'bass');
  assert.deepEqual(other.lost, ['slurs inside other slurs']);
  await done(p);
});

test('the studio’s other tools take a tune with marks and words as they do a plain one', async () => {
  const p = await page({ viewport: { width: 1200, height: 900 } });
  await p.goto(S.mock.base + '/studio/notation/');
  const t = tuneOf('C5:24 D5:24 E5:24 F5:24 G5:48 A5:48 B5:96 C6:96', { title: 'Marked' }), plain = toXML(t);
  PITCHED.slice(2).forEach((k, i) => { const q = T.places(t, at(0, 0), at(1, 1))[i % 8]; K.mark(t, q, q, k); });
  K.slur(t, at(0, 0), at(0, 3)); K.dynamic(t, at(0, 0), 'p'); K.hairpin(t, at(0, 0), at(1, 0), '<'); sing(t, at(0, 0), 0, 'Oh Su-san-na don’t you cry'); K.grace(t, at(0, 4), n('F5'));
  const got = await p.evaluate(async (files) => {
    const { parseXML, slimXML, pieceInfo } = await import('/lesson/score.js');
    const { melody } = await import('/studio/tunes/melody.js');
    const { snippet, draw } = await import('/hall-of-fame/music.js');
    const { sheet, playerNumbers } = await import('/oldtime/sheet.js');
    const out = [];
    for (const xml of files) {
      const box = document.createElement('div');
      box.style.width = '800px';
      document.body.append(box);
      const few = snippet(xml);
      await draw(box, few);
      const old = await sheet(box, slimXML(xml));
      out.push({ melody: melody(parseXML(xml)), bars: few.bars, numbers: playerNumbers(parseXML(xml)), measures: old.measures, lesson: pieceInfo(slimXML(xml)), drawn: box.querySelectorAll('svg').length });
    }
    return out;
  }, [plain, toXML(t)]);
  assert.deepEqual(got[1], got[0]);
  assert.equal(got[0].melody.notes.length, 8);
  await done(p);
});

test('marks from the keyboard: slurs as he writes and over what’s selected, bowings, hairpins, a grace note', async () => {
  const p = await fresh({ viewport: { width: 1280, height: 900 } });
  await type(p, '4 d f s a s v g Shift+S n b');
  assert.deepEqual(carried(await kept(p)).slice(0, 5), ['slur', 'slur', 'up-bow', 'staccato down-bow', '']);
  assert.equal(await p.getAttribute('[data-id="slur"]', 'aria-pressed'), 'false');
  await type(p, 's');
  assert.equal(await p.getAttribute('[data-id="slur"]', 'aria-pressed'), 'true');
  await type(p, 's Shift+ArrowLeft Shift+ArrowLeft Shift+ArrowLeft s < h');
  assert.deepEqual(carried(await kept(p)).slice(0, 5), ['slur', 'slur', '< s up-bow fermata', '< slur staccato down-bow fermata', '< fermata']);
  await type(p, 'Home / # c / d');                          // C#5 and D5 lead to the first note
  assert.deepEqual((await kept(p)).measures[0].ev[0].grace, [n('C#5'), n('D5')]);
  assert.equal(music(await kept(p))[0], 'D5:24 F#5:24 A5:24 G5:24 B5:24 r:24 r:48');
  await type(p, '/ /');                                     // asked twice: none
  assert.equal(carried(await kept(p))[0], 'slur');
  await type(p, '/ Escape a');                              // let go: the next letter's a note again, with what was on it
  assert.deepEqual([music(await kept(p))[0], carried(await kept(p))[0]], ['A4:24 F#5:24 A5:24 G5:24 B5:24 r:24 r:48', 'slur']);
  await done(p);
});

test('words are typed under the notes: on with Space or a hyphen, back, another verse, a whole line pasted', async () => {
  const p = await fresh({ viewport: { width: 1280, height: 900 } });
  await type(p, '4 g a b _ d e g Home Control+l');
  const box = '.ns-box input';
  await p.keyboard.type('Oh Su-san-');
  assert.equal(await p.inputValue(box), '');
  await type(p, 'ArrowLeft ArrowLeft');
  assert.equal(await p.inputValue(box), 'Su-');
  await p.keyboard.type('Sue ');                            // over it: no hyphen now
  await type(p, 'Tab n a Enter');
  assert.equal(await p.locator(box).count(), 0);
  assert.deepEqual(carried(await kept(p)).slice(0, 7), ['Oh', 'Sue', 'san-', '', 'na', '', '']);
  // Each word is a thing to undo.
  await type(p, 'Control+z Control+z');
  assert.deepEqual(carried(await kept(p)).slice(0, 5), ['Oh', 'Su-', 'san-', '', '']);
  // The second verse, pasted.
  await type(p, 'Home Control+l ArrowDown');
  assert.equal(await p.textContent('.ns-box [title^="Verse"]'), '2.');
  await p.evaluate(() => { const d = new DataTransfer(); d.setData('text', 'Down they go\n rolling'); document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); });
  assert.deepEqual([carried(await kept(p)).slice(0, 7), await p.locator(box).count()], [['Oh Down', 'Su- they', 'san- go', '', '. roll-', '', '. ing'], 0]);
  // Escape is done, and keeps the word; a chord that isn't one is let go.
  await type(p, 'Home Control+l U p Escape');
  assert.deepEqual([carried(await kept(p))[0], await p.locator(box).count()], ['Oh Up', 0]);
  await type(p, 'Home k h Enter');
  assert.equal(await p.locator('.ns-box.bad').count(), 1);
  await type(p, 'Escape');
  assert.deepEqual([(await kept(p)).measures[0].chords, await p.locator(box).count()], [[], 0]);
  // The box is where the words are drawn, and stays there as they spread the notes out.
  await type(p, 'Home Control+l');
  await p.keyboard.type('Strengths ');
  await settled(p);
  const [mine, drawn] = [await p.locator(box).boundingBox(), await p.locator('.ns-paper text', { hasText: /^they$/ }).boundingBox()];
  assert.ok(Math.abs(mine.x + 8 - drawn.x) < 8 && Math.abs(mine.y + mine.height / 2 - drawn.y - drawn.height / 2) < 8, JSON.stringify([mine, drawn]));
  await done(p);
});

test('a word or a chord on the page opens with a click or a tap', async () => {
  for (const [opts, press] of [[{ viewport: { width: 1280, height: 900 } }, (p, x, y) => p.mouse.click(x, y)], [{ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true }, (p, x, y) => p.touchscreen.tap(x, y)]]) {
    const p = await fresh(opts);
    await type(p, '5 d f a b Home k');
    await p.keyboard.type('G7');
    await type(p, 'Enter Control+l');
    await p.keyboard.type('one two three');
    await type(p, 'Enter');
    await settled(p);
    const on = async (word) => {
      const b = await p.locator('.ns-paper text', { hasText: new RegExp(`^${word}$`) }).boundingBox();
      await press(p, b.x + b.width / 2, b.y + b.height / 2);
      await p.waitForFunction((w) => document.querySelector('.ns-box input')?.value === w, word);
      return p.evaluate(() => document.activeElement.matches('.ns-box input'));
    };
    // An iPad's keyboard comes for words; a chord has some to tap first.
    assert.deepEqual([await on('two'), await on('three'), await on('G7')], [true, true, !opts.hasTouch]);
    await p.fill('.ns-box input', 'C');
    await type(p, 'Enter');
    const t = await kept(p);
    assert.deepEqual([t.measures[0].chords, music(t)[0]], [[{ t: 0, name: 'C' }], 'D5:48 F#5:48 A5:48 B5:48']);
    await done(p);
  }
});

test('on an iPad: marks from their row, a grace note from the piano or the staff, and words with the box’s buttons', async () => {
  const p = await fresh({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true });
  for (const k of ['G4', 'A4', 'B4']) await p.tap(`.ns-piano [aria-label="${k}"]`);
  await p.tap('.ns-tools >> text=Marks');
  const id = (x) => `[data-id="${x}"]`;
  for (const x of ['up-bow', 'mf', 'slur', 'grace']) await p.tap(id(x));
  assert.equal(await p.getAttribute(id('grace'), 'aria-pressed'), 'true');
  await p.tap('.ns-piano [aria-label="C5"]');
  assert.equal(await p.getAttribute(id('up-bow'), 'aria-pressed'), 'true');
  let t = await kept(p);
  assert.deepEqual([music(t)[0], carried(t)[2], t.measures[0].ev[2].grace], ['G4:24 A4:24 B4:24 r:24 r:96', 'mf up-bow grace', [n('C5')]]);
  await p.tap(id('grace'));
  await settled(p);
  const b = await p.locator('.ns-band').boundingBox();
  await p.touchscreen.tap(b.x + 60, await p.evaluate(() => document.querySelector('.ns-paper .vf-measure path').getBoundingClientRect().y));      // on the top line, F
  t = await kept(p);
  assert.deepEqual([music(t)[0], t.measures[0].ev[2].grace], ['G4:24 A4:24 B4:24 r:24 r:96', [n('C5'), n('F#5')]]);
  await p.tap(id('lyrics'));
  // They begin where the tune does.
  await p.keyboard.type('Gig');
  await p.tap('.ns-box [aria-label="The word goes on"]');
  await p.keyboard.type('gle');
  await p.tap('.ns-box [aria-label="Next note"]');
  await p.waitForTimeout(100);
  assert.equal(await p.locator('.ns-box').count(), 0);      // it's held over the last note, which is slurred
  assert.deepEqual(carried(await kept(p)).slice(0, 3), ['Gig-', 'slur gle_', 'mf up-bow grace']);
  await done(p);
});

test('a bass clef: letters, the piano and taps go by it, and the tune sounds as it did where it can', async () => {
  const p = await fresh({ viewport: { width: 1280, height: 900 } });
  const clef = async (name) => { await p.click('summary:text-is("Staff")'); await p.click(`.ns-clefs button:text-is("${name}")`); };
  await clef('Bass');
  await type(p, '5 d a f');
  assert.equal(music(await kept(p))[0], 'D3:48 A2:48 F#2:48 r:48');
  await p.click('button:text-is("Piano")');
  assert.deepEqual(await p.$$eval('.ns-piano .w', (l) => [l[0].ariaLabel, l.at(-1).ariaLabel]), ['B1', 'E4']);
  await p.click('.ns-piano [aria-label="C4"]');
  assert.equal(music(await kept(p))[0], 'D3:48 A2:48 F#2:48 C4:48');
  await clef('Treble');                                     // that low, it goes up an octave
  const t = await kept(p);
  assert.deepEqual([music(t)[0], t.clef], ['D4:48 A3:48 F#3:48 C5:48', undefined]);
  await type(p, 'Control+z');
  assert.equal(await p.getAttribute('.ns-clefs button:text-is("Bass")', 'aria-pressed'), 'true');
  await done(p);
});

test('a line too full for the page is cut in half, not left with a measure over', async () => {
  const p = await fresh({ viewport: { width: 1280, height: 900 } });
  const lines = () => p.$$eval('.ns-paper .staffline', (l) => l.map((x) => x.querySelectorAll('.vf-measure').length));
  await type(p, '4 ' + 'd f a b a f e d '.repeat(8).trim());
  await settled(p);
  assert.deepEqual(await lines(), [4, 4, 1]);
  await type(p, 'Home Control+l');
  await p.evaluate(() => { const d = new DataTransfer(); d.setData('text', 'strong '.repeat(64)); document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); });
  await type(p, 'Escape');
  await settled(p);
  assert.deepEqual(await lines(), [2, 2, 2, 2, 1]);
  await type(p, 'Control+z');
  await settled(p);
  assert.deepEqual(await lines(), [4, 4, 1]);
  await done(p);
});
