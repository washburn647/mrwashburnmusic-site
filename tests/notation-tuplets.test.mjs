/* Notation Station's triplets and other tuplets: so many notes in the time of so many, with any lengths that make
   those up. In the tune, its file, its link and ABC, how they're said and played, and written on the page. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as T from '../notation/tune.js';
import { toText, fromText, pack } from '../notation/link.js';
import { fromABC, toABC } from '../notation/abc.js';
import { toXML } from '../notation/xml.js';
import { performance as perform } from '../notation/perform.js';
import { called } from '../notation/names.js';
import * as Tab from '../notation/tab.js';
import { music as all, n, fill, station, type, kept, settled } from './notation-page.mjs';

/* Without the empty measure after the last. */
const music = (t) => all(t).slice(0, T.lastUsed(t) + 1);

/* A tune with a tuplet at the beginning of each measure: [how many of a note in the time of how many, that note, what's in it]. */
function tuneOf(time, list) {
  const t = T.newTune({ time, key: 0, measures: list.length });
  list.forEach(([of, d, text], m) => { assert.equal(T.triplet(t, { m, i: 0 }, d, of), true, String(of)); fill(t, text, { m, i: 0 }); });
  return t;
}
const EVERY = () => tuneOf([4, 4], [
  [[5, 4], 24, 'C5:24 D5:24 E5:24 F5:24 G5:24 C5:48'],
  [[7, 4], 12, 'C5:12 D5:12 E5:12 F5:12 G5:12 A5:12 B5:12'],
  [[3, 2], 24, 'C5:48 E5:24 G5:48'],
  [[3, 2], 24, 'C5:36 D5:12 E5:24'],
  [[6, 4], 12, 'C5:12 D5:12 E5:12 F5:24 G5:12'],
  [[9, 8], 12, 'C5:12 D5:12 E5:12 F5:12 G5:12 A5:12 B5:12 C6:12 D6:12'],
  [[7, 8], 24, 'C5:24 r:24 E5:48 G5:24 A5:24 B5:24'],
  [[5, 4], 48, 'C5:48 D5:96 E5:48 F5:48'],
]);
const AS = ['5:4[C5:19 D5:19 E5:20 F5:19 G5:19] C5:48 r:48', '7:4[C5:7 D5:7 E5:7 F5:6 G5:7 A5:7 B5:7] r:48 r:96', 'C5:323 E5:163 G5:48 r:96', 'C5:243 D5:83 E5:163 r:48 r:96',
  '6:4[C5:8 D5:8 E5:8 F5:16 G5:8] r:48 r:96', '9:8[C5:11 D5:10 E5:11 F5:11 G5:10 A5:11 B5:11 C6:10 D6:11] r:96', '7:8[C5:27 r:28 E5:55 G5:27 A5:28 B5:27]', '5:4[C5:38 D5:77 E5:39 F5:38]'];
const SIXES = () => tuneOf([6, 8], [[[2, 3], 24, 'C5:24 D5:24'], [[4, 3], 24, 'C5:24 D5:24 E5:24 F5:24'], [[5, 3], 24, 'C5:24 D5:24 E5:24 F5:24 G5:24'], [[7, 6], 12, 'C5:12 D5:12 E5:12 F5:12 G5:12 A5:12 B5:12']]);

test('any number of notes in the time of any other, and any lengths in one', () => {
  assert.deepEqual(music(EVERY()), AS);
  assert.deepEqual(music(SIXES()), ['2:3[C5:36 D5:36] r:72', '4:3[C5:18 D5:18 E5:18 F5:18] r:72', '5:3[C5:14 D5:15 E5:14 F5:15 G5:14] r:72', '7:6[C5:10 D5:11 E5:10 F5:10 G5:10 A5:11 B5:10] r:72']);
  // How many five are in the time of, when it isn't said: four, or where the beat's in threes, that.
  assert.deepEqual([3, 5, 6, 7, 9, 11, 13].map((x) => T.usual({ time: [4, 4], measures: [{}] }, 0, x, 24)), [2, 4, 4, 4, 8, 8, 8]);
  assert.deepEqual([2, 4, 5, 7, 8].map((x) => T.usual({ time: [6, 8], measures: [{}] }, 0, x, 24)), [3, 3, 3, 6, 6]);
  assert.deepEqual([[3, 2], [5, 4], [2, 3], [64, 16], [1, 2], [3, 3], [9, 2], [65, 32], [3.5, 2]].map(T.canGroup), [true, true, true, true, false, false, false, false, false]);
});

test('a note in one is as long as there’s room for, and its length can be changed there', () => {
  const t = T.newTune({ key: 0, measures: 2 }), at = (i, m = 0) => ({ m, i });
  T.triplet(t, at(0), 24);
  // A quarter and an eighth; and what was longer leaves a rest when it's shorter.
  assert.deepEqual(T.write(t, at(0), { d: 48, p: [n('C5')] }), { at: at(0), next: at(1) });
  T.write(t, at(1), { d: 24, p: [n('D5')] });
  assert.equal(music(t)[0], 'C5:323 D5:163 r:48 r:96');
  assert.deepEqual(T.setLength(t, at(0), 24), { at: at(0), next: at(1) });
  assert.equal(music(t)[0], 'C5:163 r:163 D5:163 r:48 r:96');
  assert.deepEqual(T.setLength(t, at(0), 24, 1), { at: at(0), next: at(1) });
  assert.equal(music(t)[0], 'C5:243 r:83 D5:163 r:48 r:96');
  // There's no room for more than what's left, and it stays as it was.
  assert.equal(T.setLength(t, at(2), 48), null);
  assert.equal(T.setLength(t, at(0), 48, 1), null);
  assert.equal(music(t)[0], 'C5:243 r:83 D5:163 r:48 r:96');
  // One that's as long as all of it goes over it, from its beginning.
  T.write(t, at(0), { d: 96, p: [n('G5')] });
  assert.equal(music(t)[0], 'G5:96 r:96');
});

test('what’s there becomes one: a triplet, two of them, five, or as many as he says; and it’s let go', () => {
  const gathered = (time, text, b, of) => { const t = T.newTune({ time, key: 0, measures: 1 }); fill(t, text); const done = T.gather(t, { m: 0, i: 0 }, { m: 0, i: b }, of); return done && music(t)[0]; };
  assert.equal(gathered([2, 4], 'C5:24 D5:24 E5:24', 2), 'C5:163 D5:163 E5:163 r:24 r:24');
  assert.equal(gathered([2, 4], 'C5:36 D5:12 E5:24', 2), 'C5:243 D5:83 E5:163 r:24 r:24');
  assert.equal(gathered([4, 4], 'C5:48 D5:24 E5:24 F5:24 G5:24', 4), 'C5:323 D5:163 E5:163 F5:163 G5:163 r:48 r:48');
  assert.equal(gathered([4, 4], 'C5:24 D5:24 E5:24 F5:24 G5:24', 4), '5:4[C5:19 D5:19 E5:20 F5:19 G5:19] r:24 r:24 r:48');
  assert.equal(gathered([4, 4], 'C5:24 D5:24 E5:24 F5:24 G5:24 A5:24', 5, [6]), '6:4[C5:16 D5:16 E5:16 F5:16 G5:16 A5:16] r:48 r:48');
  assert.equal(gathered([4, 4], 'C5:24 D5:24 E5:24 F5:24 G5:24 A5:24 B5:24', 6, [7, 8]), '7:8[C5:27 D5:28 E5:27 F5:28 G5:27 A5:28 B5:27]');
  // Two of them, or four, only where the beat's in threes.
  assert.equal(gathered([6, 8], 'C5:24 D5:24', 1), '2:3[C5:36 D5:36] r:72');
  assert.deepEqual([gathered([4, 4], 'C5:24 D5:24', 1), gathered([4, 4], 'C5:24 D5:24 E5:24 F5:24', 3), gathered([4, 4], 'C5:24 D5:24 E5:24 F5:24', 3, [5])], [false, false, false]);

  const t = T.newTune({ key: 0, measures: 1 });
  T.triplet(t, { m: 0, i: 0 }, 24);
  fill(t, 'C5:24 D5:24 E5:24');
  // Five in the time those three were in, and then seven.
  assert.equal(T.regroup(t, { m: 0, i: 1 }, [5]), true);
  assert.equal(music(t)[0], '5:4[C5:10 D5:9 E5:10 r:9 r:10] r:48 r:96');
  assert.equal(T.regroup(t, { m: 0, i: 1 }, [3]), true);
  assert.equal(music(t)[0], 'C5:163 D5:163 E5:163 r:48 r:96');
  // Let go, its notes go on over the rest that's after it; and when there isn't one, as many stay as there's room for.
  T.triplet(t, { m: 0, i: 2 });
  assert.equal(music(t)[0], 'C5:24 D5:24 E5:24 r:24 r:96');
  T.gather(t, { m: 0, i: 0 }, { m: 0, i: 2 });
  T.write(t, { m: 0, i: 3 }, { d: 48, p: [n('G5')] });
  T.triplet(t, { m: 0, i: 0 });
  assert.equal(music(t)[0], 'C5:24 D5:24 G5:48 r:96');
});

test('they stay whole when they’re copied, when the time changes, and when a measure has another length', () => {
  const t = EVERY(), piece = T.copy(t, ...T.stretch(t, { m: 0, i: 1 }, { m: 1, i: 0 }));
  assert.equal(piece.len, 192 + 48);
  const to = T.newTune({ key: 0, measures: 3 });
  T.paste(to, { m: 0, i: 0 }, piece);
  assert.deepEqual(music(to).slice(0, 2), [AS[0], '7:4[C5:7 D5:7 E5:7 F5:6 G5:7 A5:7 B5:7] r:48 r:96']);
  // One that a barline would cut is let go: as many notes as there's time for.
  T.paste(to, { m: 1, i: 1 }, piece);
  assert.equal(to.measures.flatMap((M) => M.ev).reduce((sum, e) => sum + e.len, 0), 192 * to.measures.length);
  T.setTime(t, [3, 4]);
  for (const M of t.measures) assert.equal(M.ev.reduce((sum, e) => sum + e.len, 0), 144);
  for (const M of t.measures) for (const g of T.groupsIn(M)) assert.ok(!g || g.unit);
});

test('a link has them, and one to a triplet is as it always was', () => {
  for (const t of [EVERY(), SIXES()]) assert.deepEqual(music(fromText(toText(t))), music(t));
  const t = T.newTune({ time: [2, 4], key: 0, measures: 1 });
  T.triplet(t, { m: 0, i: 0 }, 24);
  fill(t, 'C5:24 D5:24 E5:24 C5:48');
  assert.match(toText(t), /"r":"\(eee\)q"/);
  assert.match(toText(EVERY()), /"r":"\(5:4eeeee\)qq/);
  // One that isn't whole isn't a tune.
  for (const [was, is] of [['(eee)', '(5:4eee)'], ['(eee)', '(eeee)'], ['(eee)', '(99:2eee)'], ['(eee)', '(3:2e)']]) assert.throws(() => fromText(toText(t).replace(was, is)), undefined, is);
});

test('ABC has them both ways', () => {
  for (const t of [EVERY(), SIXES()]) assert.deepEqual(music(fromABC(toABC(t)).tune), music(t));
  const read = (time, text) => music(fromABC(`X:1\nM:${time}\nL:1/8\nK:C\n${text}`).tune);
  // Five in the time of two or three, as ABC has it, are written shorter, in the time of four or three.
  assert.deepEqual(read('2/4', '(5CDEFG z2|'), ['5:4[C4:10 D4:9 E4:10 F4:9 G4:10] r:48']);
  assert.deepEqual(read('6/8', '(5CDEFG z3|(2CDz3|(4CDEFz3|'), ['5:3[C4:14 D4:15 E4:14 F4:15 G4:14] r:72', '2:3[C4:36 D4:36] r:72', '4:3[C4:18 D4:18 E4:18 F4:18] r:72']);
  assert.deepEqual(read('2/4', '(3:2:2C2D z2|(3C>DE z2|'), ['C4:323 D4:163 r:48', 'C4:243 D4:83 E4:163 r:48']);
  assert.match(toABC(EVERY()), /\(5:4:5/);
});

test('how they’re said and counted', () => {
  const said = (t, how) => music(t).map((_, m) => called(t, m, how).flatMap(([x = ''], i) => (T.isRest(t.measures[m].ev[i]) ? [] : x)).join(' '));
  const t = tuneOf([4, 4], [[[3, 2], 24, 'C5:48 E5:24'], [[6, 4], 12, 'C5:12 D5:12 E5:12 F5:12 G5:12 A5:12'], [[5, 4], 12, 'C5:12 D5:12 E5:12 F5:12 G5:12'], [[3, 2], 48, 'C5:48 D5:48 E5:48']]);
  assert.deepEqual(said(t, 'du'), ['du di', 'du ta da ta di ta', 'du ta ta ta ta', 'du da di']);
  assert.deepEqual(said(t, 'count'), ['1 let', '1 trip let & trip let', '1 2 3 4 5', '1 trip let']);
  assert.equal(said(t, 'ta')[0], 'tri la');
});

test('each note of five is a fifth of the time, however the ticks fall', () => {
  const t = EVERY();
  t.tempo = 60;
  const notes = perform(t).notes.filter((x) => x.m === 0);
  notes.slice(0, 5).forEach((x, k) => assert.ok(Math.abs(x.t - k * 0.4) < 1e-9, `${k}: ${x.t}`));
  assert.ok(Math.abs(notes[5].t - 2) < 1e-9);
});

/* ---- In the browser ---- */

const { devices } = createRequire(import.meta.url)('playwright');
const S = station();
const { page, fresh, done } = S;
const read = (p, xml) => p.evaluate(async (x) => {
  try { return (await import('/notation/read.js')).fromXML(new DOMParser().parseFromString(x, 'application/xml')); } catch (e) { return e.message; }
}, xml);

test('a file has them as other programs do, each note as long as it is, and comes back as it was', async () => {
  const p = await page();
  await p.goto(S.mock.base + '/notation/');
  for (const t of [EVERY(), SIXES()]) {
    Tab.setTab(t, 0, Tab.made({ is: 'guitar' }));
    const xml = toXML(t), got = await read(p, xml);
    assert.deepEqual([music(got.tune), got.lost], [music(t), []]);
    // On the staff and on the tab, every measure is as long as it should be, to the last tick.
    const by = Number(/<divisions>(\d+)/.exec(xml)[1]) / 48;
    for (const [m, bar] of xml.split('<measure ').slice(1).entries()) {
      const sum = {};
      for (const [note] of bar.matchAll(/<note>.*?<\/note>/g)) if (!note.includes('<chord/>')) { const [, voice] = /<voice>(\d+)/.exec(note); sum[voice] = (sum[voice] || 0) + Number(/<duration>(\d+)/.exec(note)[1]); }
      assert.deepEqual([...new Set(Object.values(sum))], [by * T.cap(t, m)], `measure ${m + 1}`);
    }
  }
  const xml = toXML(EVERY());
  assert.match(xml, /<actual-notes>5<\/actual-notes><normal-notes>4<\/normal-notes><\/time-modification>/);
  // A quarter in a triplet of eighths says that's what it is of.
  assert.match(xml, /<type>quarter<\/type><time-modification><actual-notes>3<\/actual-notes><normal-notes>2<\/normal-notes><normal-type>eighth<\/normal-type>/);

  // Another program's, which doesn't say where they begin and end, and whose lengths are rounded; and one that stops halfway.
  const note = (d, type, of, step = 'C') => `<note><pitch><step>${step}</step><octave>5</octave></pitch><duration>${d}</duration><voice>1</voice><type>${type}</type><time-modification><actual-notes>${of[0]}</actual-notes><normal-notes>${of[1]}</normal-notes></time-modification></note>`;
  const score = (notes) => `<score-partwise><part-list><score-part id="P1"><part-name/></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>16</divisions><key><fifths>0</fifths></key><time><beats>2</beats><beat-type>4</beat-type></time></attributes>${notes}</measure></part></score-partwise>`;
  const five = [3, 3, 4, 3, 3].map((d) => note(d, '16th', [5, 4])).join('');
  assert.deepEqual(music((await read(p, score(five + note(11, 'quarter', [3, 2]) + note(5, 'eighth', [3, 2], 'D')))).tune), ['5:4[C5:10 C5:9 C5:10 C5:9 C5:10] C5:323 D5:163']);
  assert.equal(await read(p, score(note(3, '16th', [5, 4]) + note(3, '16th', [5, 4]))), 'Measure 1 has a group of 5 that isn’t whole');
  await done(p);
});

test('by keyboard: T is a triplet and ; any other, with longer and shorter notes in them; and of what’s selected', async () => {
  const p = await fresh({ viewport: { width: 1280, height: 900 } });
  const now = async () => music(await kept(p)), at = () => p.getAttribute('.ns', 'data-at');
  // Five eighths in the time of four. He goes on writing in it, and then after it.
  await type(p, '; 5 Enter D E F G A 5 G _');
  assert.deepEqual(await now(), ['5:4[D5:19 E5:19 F#5:20 G5:19 A5:19] G5:48 r:48']);
  // A quarter in a triplet, and a dotted eighth and a 16th.
  await type(p, '4 T 5 F 4 E T F . 3 G 4 A');
  assert.equal((await now())[1], 'F#5:323 E5:163 F#5:243 G5:83 A5:163 r:96');
  // Longer than there's room for.
  await type(p, 'ArrowLeft 6');
  assert.equal(await p.textContent('.ns-status'), 'There’s no room for that under the bracket');
  // From its number, or from ; when he's in one: another, or the same again to let go. There's 7:8 too.
  await type(p, ';');
  assert.deepEqual(await p.$$eval('.ns-fits button', (all) => all.map((b) => `${b.title}${b.getAttribute('aria-pressed') === 'true' ? ', on' : ''}`)), ['3 in the time of 2, on', '5 in the time of 4', '6 in the time of 4', '7 in the time of 4', '9 in the time of 8']);
  await p.click('.ns-fits button:text-is("5")');
  assert.equal((await now())[1], 'F#5:323 E5:163 5:4[F#5:10 G5:9 A5:10 r:9 r:10] r:96');
  assert.equal(await at(), '1,5');
  await type(p, '; x Enter');
  assert.equal(await p.textContent('.ns-status'), 'There can’t be x here');
  await type(p, 'Control+a 5 Enter');                          // the same number, so it's let go
  await type(p, 'Escape');
  // What he selects: three are a triplet, and pressed again they aren't.
  await type(p, 'Home Control+ArrowRight Control+ArrowRight 4 D E F G A 5 B');
  await type(p, 'Control+ArrowLeft Shift+ArrowRight Shift+ArrowRight T');
  assert.match((await now())[2], /^D6:163 E6:163 F#6:163 r:24 G6:24/);
  assert.equal(await p.getAttribute('.ns', 'data-sel'), '2,0 2,2');
  await type(p, 'T');
  assert.match((await now())[2], /^D6:24 E6:24 F#6:24 G6:24/);
  await type(p, 'Shift+ArrowRight T');
  assert.equal(await p.textContent('.ns-status'), 'Those can’t be a triplet');
  await done(p);
});

test('on an iPad: from the Marks row, by tapping a number, and by tapping the one over it; and frets stay under their notes', async () => {
  const p = await fresh({ ...devices['iPad Mini'] });
  const now = async () => music(await kept(p))[0], keys = async (...names) => { for (const x of names) await p.tap(`.ns-piano button[aria-label="${x}"]`); };
  await p.tap('button:text-is("Marks")');
  await p.tap('[data-id="tuplet"]');
  assert.equal(await p.evaluate(() => document.activeElement.tagName), 'BUTTON', 'its keyboard stays away');
  await p.tap('.ns-fits button:text-is("5")');
  assert.equal(await p.locator('.ns-box').count(), 0);
  await keys('G4', 'A4', 'B4', 'A4', 'G4');
  assert.equal(await now(), '5:4[G4:19 A4:19 B4:20 A4:19 G4:19] r:96');
  assert.equal(await p.getAttribute('[data-id="tuplet"]', 'aria-pressed'), 'false');
  // The 5 over them, which is the last thing drawn there.
  await settled(p);
  const five = await p.evaluate(() => { const r = [...document.querySelectorAll('.ns-paper .vf-stavenote ~ path')].at(-1).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await p.touchscreen.tap(...five);
  await p.tap('.ns-fits button[aria-pressed="true"]');
  assert.equal(await now(), 'G4:24 A4:24 B4:24 A4:24 G4:24 r:24 r:48');
  await done(p);

  const q = await page({ viewport: { width: 1100, height: 700 } }), t = tuneOf([4, 4], [[[5, 4], 24, 'C5:24 D5:24 E5:24 F5:24 G5:24 C5:48 D5:48'], [[3, 2], 24, 'E5:24 F5:24 G5:24 C5:48 D5:96']]);
  Tab.setTab(t, 0, Tab.made({ is: 'guitar' }));
  await q.goto(`${S.mock.base}/notation/#t=${await pack(t)}`);
  await q.waitForSelector('.ns[data-drawn]');
  const [heads, frets] = await q.evaluate(() => ['.vf-notehead', '.vf-tabnote text'].map((what) => [...document.querySelectorAll(`.ns-paper ${what}`)].map((el) => { const r = el.getBoundingClientRect(); return r.x + r.width / 2; })));
  assert.equal(heads.length, 12);
  heads.forEach((x, k) => assert.ok(Math.abs(x - frets[k]) < 4, `${k}: ${x} and ${frets[k]}`));
  await done(q);
});
