/* Notation Station's clef, key, time signature and tempo, pressed on where they are in the music to change them from
   there on; and as they're typed. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import * as S from '../notation/staves.js';
import * as Tab from '../notation/tab.js';
import { pack } from '../notation/link.js';
import { music, n, fill, station, type, kept, settled } from './notation-page.mjs';

test('a time signature is read as it’s typed', () => {
  const list = { '3/4': [3, 4], 34: [3, 4], '12 8': [12, 8], 128: [12, 8], 316: [3, 16], ' 6/8 ': [6, 8], C: [4, 4], 'c|': [2, 2], '11/8': [11, 8] };
  for (const [text, is] of Object.entries(list)) assert.deepEqual(T.timeFrom(text), is, text);
  for (const text of ['', '4', '0/4', '3/5', '25/4', '4/4/4', 'fast', '3/1']) assert.equal(T.timeFrom(text), null, text);
});

/* ---- In the browser ---- */

const at = station();
const { page, done } = at;
/* A tune of someone's own, open on the public page, which has the same editor. */
async function open(tune, opts = { viewport: { width: 1200, height: 900 } }) {
  const p = await page(opts);
  await p.goto(at.mock.base + '/notation/');
  await p.evaluate(async (t) => { const { store } = await import('/notation/store.js'); await store('mwm-tunes').put({ id: 'mine', tune: t, created: 1 }); location.hash = 'mine'; }, tune);
  await p.waitForSelector('.ns[data-drawn]');
  await settled(p);
  return p;
}
const mine = async (p) => { await p.waitForTimeout(600); return p.evaluate(async () => (await (await import('/notation/store.js')).store('mwm-tunes').get('mine')).tune); };
/* Where one of the signs is: the middle of it. which: clef, keysignature, timesignature, stavetempo, or modifiers (a clef inside a
   measure); k: the how manieth, down the page and along it. */
const spot = (p, which, k = 0) => p.$$eval(`.ns-sheet .vf-${which}`, (list, i) => {
  const all = list.map((el) => el.getBoundingClientRect()).filter((r) => r.width > 4).sort((a, b) => Math.round((a.y - b.y) / 60) || a.x - b.x), r = all.at(i);
  return [r.x + r.width / 2, r.y + r.height / 2];
}, k);
const press = async (p, which, k) => { const [x, y] = await spot(p, which, k); await p.mouse.click(x, y); await p.waitForSelector('.ns-box'); };
const pick = async (p, name) => { await p.click(`.ns-box button:text-is("${name}")`); await settled(p); };
const now = (p) => p.$$eval('.ns-box [aria-pressed="true"]', (l) => l.map((b) => b.textContent).join(' '));
const shut = async (p) => assert.equal(await p.locator('.ns-box').count(), 0);
const tuneOf = (text, more) => { const t = T.newTune({ key: 0, measures: 1, ...more }); fill(t, text); return t; };
const eight = (more) => tuneOf(Array(8).fill('C4:48 E4:48 G4:48 E4:48').join(' '), more);

test('a time signature is picked, or typed; from a later line, or its warning at the end of the one before, it’s from there', async () => {
  const t = eight();
  t.measures[4].nl = true;
  const p = await open(t);
  await press(p, 'timesignature');
  assert.equal(await now(p), '4/4');
  await pick(p, '3/4');
  await shut(p);
  let is = await mine(p);
  assert.deepEqual([is.time, music(is)[0]], [[3, 4], 'C4:48 E4:48 G4:48']);
  assert.equal(await p.$eval('select[aria-label="Time signature"]', (el) => el.value), '3/4', 'and the fields over the music say so');
  await press(p, 'timesignature');
  await type(p, '4 4 Enter');
  assert.deepEqual((await mine(p)).time, [4, 4]);
  await press(p, 'timesignature');
  await type(p, '9 9 Enter');
  assert.equal(await p.textContent('.ns-status'), '99 isn’t a time signature I know');
  await type(p, 'Escape');
  await shut(p);
  // From the fifth measure on.
  await type(p, 'Home');
  await p.evaluate(() => {});
  is = await mine(p);
  T.setTime(is, [2, 4], 4);
  await p.context().close();
  const q = await open(is);
  await press(q, 'timesignature', 1);                        // the warning, after the last barline of the first line
  assert.equal(await now(q), '2/4');
  await pick(q, '3/4');
  is = await mine(q);
  assert.deepEqual([is.time, is.measures[4].time, is.measures.findIndex((M) => M.time)], [[4, 4], [3, 4], 4]);
  await press(q, 'timesignature', 2);
  await pick(q, '4/4');
  assert.equal((await mine(q)).measures.some((M) => M.time), false, 'and it’s no change to what it was before');
  await done(q);
});

test('a key is picked by its kind and its note, and nothing’s changed till then', async () => {
  const t = tuneOf('F#4:48 F4:48 G4:48 A4:48 F#4:192 F#4:192', { key: 1 });
  T.setKey(t, 2, 'major', 2);
  Tab.setTab(t, 0, Tab.usual('banjo', 1, 'major'));
  const p = await open(t);
  await press(p, 'keysignature', 1);
  assert.equal(await now(p), 'major D');
  await p.click('.ns-box button:text-is("minor")');
  assert.equal(await now(p), 'minor', 'D major isn’t one of these');
  assert.deepEqual((await mine(p)).measures[2].key, 2);
  await pick(p, 'D');
  await shut(p);
  let is = await mine(p);
  assert.deepEqual([is.key, is.measures[2].key, is.measures[2].mode, music(is).slice(0, 3)], [1, -1, 'minor', ['F#4:48 F4:48 G4:48 A4:48', 'F#4:192', 'F4:192']]);
  // The tune's own, with its banjo's tuning.
  await press(p, 'keysignature');
  assert.equal(await now(p), 'major G');
  await pick(p, 'D');
  is = await mine(p);
  assert.deepEqual([is.key, is.measures[2].key, is.tab], [2, -1, Tab.usual('banjo', 2, 'major')]);
  assert.equal(await p.$eval('select[aria-label="Key"]', (el) => el.selectedOptions[0].text), 'D major');
  await type(p, 'Control+z');
  assert.deepEqual([(await mine(p)).key, (await mine(p)).tab], [1, Tab.usual('banjo', 1, 'major')]);
  await done(p);
});

test('a clef is picked for its own staff, from where it’s pressed on', async () => {
  const t = eight();
  t.measures[4].nl = true;
  S.addStaff(t, 0, { clef: 'bass', brace: true });
  fill(T.line(t, 1), Array(8).fill('C3:192').join(' '));
  T.setClef(t, 'treble', 1, { m: 1, t: 0 }, { m: 2, t: 0 });
  T.setClef(t, 'bass', 0, { m: 2, t: 96 }, { m: 3, t: 0 });
  const p = await open(t), clefs = async (v) => { const is = await mine(p); return [(v ? is.lines[v - 1] : is).clef || 'treble', ...is.measures.flatMap((M, m) => (M.clefs || []).filter((x) => (x.v || 0) === v).map((x) => `${m}.${x.t} ${x.clef}`))].join(' '); };
  assert.equal(await clefs(0), 'treble 2.96 bass 3.0 treble');
  // The one in the middle of the top staff's third measure.
  await press(p, 'modifiers');
  assert.equal(await now(p), 'Bass');
  await pick(p, 'Alto');
  await shut(p);
  assert.equal(await clefs(0), 'treble 2.96 alto 3.0 treble');
  // The left hand's, at the end of its first measure, though he's on the other; as it was before there is no change.
  assert.equal(await p.getAttribute('.ns', 'data-line'), '0');
  const [x, y] = await p.evaluate(() => { const r = [...document.querySelectorAll('.staffline')][1].querySelectorAll('.vf-clef')[1].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await p.mouse.click(x, y);
  assert.equal(await now(p), 'Treble');
  await pick(p, 'Bass');
  assert.equal(await clefs(1), 'bass');
  // At the beginning of the second line: from there on.
  await press(p, 'clef', -4);
  assert.equal(await now(p), 'Treble');
  await pick(p, 'Treble, octave down');
  assert.equal(await clefs(0), 'treble 2.96 alto 3.0 treble 4.0 treble8');
  await done(p);
});

test('a tempo is typed over the one that’s there', async () => {
  const t = eight();
  T.setTempo(t, 140, 2);
  const p = await open(t);
  await press(p, 'stavetempo');
  await type(p, '7 2 Enter');
  assert.equal((await mine(p)).tempo, 72);
  assert.equal(await p.inputValue('input[aria-label="Tempo"]'), '72');
  await settled(p);
  await press(p, 'stavetempo', 1);
  assert.equal(await p.inputValue('.ns-box input'), '140');
  await type(p, '9 0 0 Enter');
  assert.equal(await p.textContent('.ns-status'), 'A tempo is from 20 to 300');
  await type(p, 'Backspace Enter');
  assert.equal((await mine(p)).measures[2].tempo, undefined, 'with none, it goes on as it was');
  await done(p);
});

test('a press on one that moves along selects from there, and one that doesn’t writes nothing; a key goes on writing', async () => {
  const p = await open(tuneOf('C5:192 D5:192 E5:192 r:192 C5:192')), was = music(await mine(p));
  const [x, y] = await spot(p, 'clef');
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 60, y, { steps: 4 }); await p.mouse.move(x + 500, y, { steps: 6 }); await p.mouse.up();
  await shut(p);
  assert.match(await p.getAttribute('.ns', 'data-sel'), /^0,0 [12],0$/);
  await type(p, 'Escape');
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y + 25, { steps: 4 }); await p.mouse.up();
  await shut(p);
  assert.deepEqual(music(await mine(p)), was);
  // Escape only closes it; a letter closes it and is written.
  await type(p, 'End');
  await press(p, 'clef');
  await type(p, 'Escape');
  await shut(p);
  await press(p, 'clef');
  await type(p, '5 d');
  await shut(p);
  assert.match(music(await mine(p)).join(' | '), /D5:48/);
  await done(p);
});

test('what’s typed is kept before a press somewhere else, which is still on what he pressed', async () => {
  const p = await open(tuneOf('C4:48 E4:48 G4:48 B4:48 C4:24 D4:24 E4:24 F4:24 G4:48 A4:48 C5:96 r:48 r:48 C5:192'));
  const head = (k) => p.$$eval('.ns-sheet .vf-notehead', (l, i) => { const r = l[i].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, k);
  // Up two notes, and no more than one before what was typed can have been kept.
  const drag = async (k) => { const [x, y] = await head(k); await p.mouse.move(x, y); await p.mouse.down(); await p.waitForTimeout(80); await p.mouse.move(x, y - 5); await p.mouse.move(x, y - 10); await p.mouse.up(); await shut(p); };
  const bars = async () => music(await mine(p)).slice(0, 5);
  // Five in the time of four, before the note he drags.
  await p.mouse.click(...await head(4));
  await type(p, '; 5');
  await drag(8);
  assert.deepEqual((await bars())[1], '5:4[C4:19 r:19 r:20 r:19 r:19] B4:48 A4:48');
  await type(p, 'Control+z Control+z');
  assert.deepEqual((await bars())[1], 'C4:24 D4:24 E4:24 F4:24 G4:48 A4:48', 'what was typed came first, and each is undone by itself');
  // The notes after another time signature are somewhere else, so a press there is only to be done typing.
  await press(p, 'timesignature');
  await type(p, '3 / 4');
  await drag(8);
  assert.deepEqual(await bars(), ['C4:48 E4:48 G4:48', 'B4:48 C4:24 D4:24 E4:24 F4:24', 'G4:48 A4:48 C5:48~', 'C5:48 r:48 r:48', 'C5:144~']);
  await type(p, 'Control+z');
  await settled(p);
  await press(p, 'timesignature');
  await type(p, '3 / 4');
  await drag(1);
  assert.deepEqual((await bars()).slice(0, 2), ['C4:48 G4:48 G4:48', 'B4:48 C4:24 D4:24 E4:24 F4:24'], 'but not one that’s where it was');
  // And from one box to another.
  await press(p, 'timesignature');
  await type(p, '4 / 4');
  await p.mouse.click(...await spot(p, 'clef'));
  await p.waitForSelector('.ns-box.clefs');
  assert.deepEqual([(await mine(p)).time, await now(p)], [[4, 4], 'Treble']);
  await done(p);
});

test('a rhythm or a drum set has only a time to press on, and an activity has nothing', async () => {
  const p = await open(tuneOf('F4:48 F4:48 F4:96', { key: 2, rhythm: true }));
  assert.equal(await p.locator('.ns-sheet .vf-keysignature').count(), 0);
  const [x, y] = await spot(p, 'clef');
  await p.mouse.click(x, y);
  await shut(p);
  await press(p, 'timesignature');
  await pick(p, '2/4');
  assert.deepEqual((await mine(p)).time, [2, 4]);
  await p.context().close();
  const q = await page({ viewport: { width: 1200, height: 900 } });
  await q.goto(at.mock.base + '/notation/#t=' + await pack(T.newTune({ key: 2, measures: 4 }), { with: 'h q e Q', size: 4 }));
  await q.waitForSelector('.ns[data-drawn]');
  await settled(q);
  for (const which of ['clef', 'timesignature']) { await q.mouse.click(...await spot(q, which)); await shut(q); }
  await done(q);
});

test('a finger opens them too, on the screen, with the keyboard away till there’s something to type', async () => {
  for (const viewport of [{ width: 820, height: 1180 }, { width: 360, height: 700 }]) {
    const p = await open(eight({ key: 2 }), { viewport, hasTouch: true, isMobile: true });
    for (const [which, name] of [['clef', 'Alto'], ['keysignature', 'A'], ['timesignature', '6/8'], ['stavetempo', null]]) {
      await p.touchscreen.tap(...await spot(p, which));
      await p.waitForSelector('.ns-box');
      const { left, right, bottom, foot, focus } = await p.evaluate(() => { const r = document.querySelector('.ns-box').getBoundingClientRect(); return { left: r.left, right: innerWidth - r.right, bottom: r.bottom, foot: document.querySelector('.ns-foot').getBoundingClientRect().top, focus: document.activeElement.tagName }; });
      assert.ok(left >= 0 && right >= 0 && bottom <= foot, `${which} at ${viewport.width}: ${[left, right, bottom, foot]}`);
      assert.equal(focus, 'BODY');
      if (name) { await p.tap(`.ns-box button:text-is("${name}")`); await settled(p); } else {
        await p.tap('.ns-box input');
        await p.waitForFunction(() => { const i = document.querySelector('.ns-box input'); return i.selectionStart === 0 && i.selectionEnd === i.value.length; });
        await p.keyboard.type('66');
        await p.keyboard.press('Enter');
      }
      await shut(p);
    }
    const is = await mine(p);
    assert.deepEqual([is.clef, is.key, is.time, is.tempo], ['alto', 3, [6, 8], 66]);
    await done(p);
  }
});
