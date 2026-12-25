/* Activities: a tune that's given out to be written in, with only the notes and rhythms picked for it. What
   one's set up with and what its rules let through (task.js), its link (link.js), the box that makes it
   (activity.js), the editor on someone's copy, and a class's links pasted in together (open.js). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import * as S from '../notation/staves.js';
import * as K from '../notation/task.js';
import { pack, unpack, toText, fromText } from '../notation/link.js';
import { toXML } from '../notation/xml.js';
import { music, n, fill, station, type, settled, printed } from './notation-page.mjs';

const named = (list) => list?.map((x) => 'CDEFGAB'[x.n % 7] + ({ 1: '#', '-1': 'b' }[x.a] || '') + Math.floor(x.n / 7)).join(' ');
/* A tune to give out: these notes in it, and set up like this over what it would begin with. */
function given(text, more = {}, about = {}) {
  const tune = T.newTune({ key: 0, measures: 4, ...about });
  if (text) fill(tune, text);
  const { notes, ...rest } = more, task = K.taskFor(tune, more.v || 0, { ...K.taskFor(tune, more.v || 0), ...rest, ...(notes ? { notes: notes.split(' ').map(n) } : {}) });
  return [K.sized(tune, task), task];
}

/* ---- Setting one up ---- */

test('an activity begins with what suits the tune: how much there is of it, its rhythms, and whether it’s a rhythm', () => {
  const blank = T.newTune({ key: 0 });
  assert.deepEqual(K.taskFor(blank, 0), { with: 'h q e Q', size: 4 });
  const [, answer] = given('G4:48 E4:48 G4:96 G4:24 A4:24 G4:48 E4:72 D4:24');
  assert.deepEqual(answer, { with: 'h q. q e Q', keep: 'bars', size: 4 }, 'what’s there stays, and the lengths in it are there to use');
  const [, whole] = given('C4:192 D4:192 E4:192 C4:192');
  assert.deepEqual(whole, { with: 'w h q e Q', keep: 'rhythm', size: 4 }, 'with no room left, there are its notes to pick');
  const [, last] = given('C4:192 D4:192 E4:192');
  assert.deepEqual([last.keep, last.size], ['bars', 4], 'the fourth is for them');
  assert.equal(K.taskFor(T.newTune({ key: 0, time: [6, 8] }), 0).with, 'q. q e Q');
  const rhythm = S.newRhythm();
  assert.equal(K.taskFor(rhythm, 0).with, 'q ee Q');
  T.setTime(rhythm, [6, 8]);
  assert.equal(K.taskFor(rhythm, 0).with, 'q. eee Q.');
  // On the staff that line's on, whichever voice.
  const two = T.newTune({ key: 0 }), left = S.addStaff(two, 0, { clef: 'bass', brace: true });
  assert.equal(K.taskFor(two, left).v, left);
  assert.equal(K.taskFor(two, 0).v, undefined);
});

test('there’s always somewhere to write, and a setup is put right for a tune that has changed since', () => {
  const [tune] = given('C4:192 D4:192 E4:192 C4:192');
  assert.equal(K.taskFor(tune, 0, { with: 'q', keep: 'bars', size: 4 }).size, 5, 'an empty measure after what stays');
  assert.equal(K.taskFor(tune, 0, { with: 'q', size: 2 }).size, 4, 'never fewer than it has');
  assert.equal(K.taskFor(tune, 0, { with: 'q', size: 99 }).size, K.MOST_BARS);
  assert.equal(K.taskFor(tune, 0, { with: 'q', keep: 'bars' }).size, undefined, 'as many as they like');
  assert.equal(K.taskFor(tune, 0, { with: 'Q', size: 4 }).with, 'w h q e Q', 'rests are never all there is');
  const blank = T.newTune({ key: 0 });
  assert.equal(K.taskFor(blank, 0, { with: 'q', keep: 'bars', size: 4 }).keep, undefined, 'nothing in it to stay');
  // The staff became a drum set, a bass, or only a rhythm: notes it hasn't got are gone.
  const notes = 'C4 E4 G4 C6'.split(' ').map(n);
  T.setClef(blank, 'bass');
  assert.equal(named(K.taskFor(blank, 0, { with: 'q', notes, size: 4 }).notes), 'C4 E4 G4');
  T.setTime(blank, [2, 4]);
  assert.equal(K.taskFor(blank, 0, { with: 'w q', size: 4 }).with, 'q', 'nor a note too long for a measure');
});

test('do re mi and the others are where they’d be sung, in any key and clef', () => {
  const at = (key, clef, name, mode = 'major') => named(K.setOn(T.newTune({ key, mode }), clef, K.SETS[name]));
  assert.equal(at(0, 'treble', 'So mi la'), 'E4 G4 A4');
  assert.equal(at(-1, 'treble', 'Mi re do'), 'F4 G4 A4');
  assert.equal(at(1, 'treble', 'La do re mi so'), 'E4 G4 A4 B4 D5');
  assert.equal(at(2, 'treble', 'Do to do'), 'D4 E4 F#4 G4 A4 B4 C#5 D5');
  assert.equal(at(-1, 'bass', 'Do re mi so la'), 'F2 G2 A2 C3 D3');
  assert.equal(at(-3, 'treble', 'La to la'), 'C4 D4 Eb4 F4 G4 Ab4 Bb4 C5', 'which in E flat is C minor');
  for (const key of [-6, -4, 0, 3, 6]) for (const clef of ['treble', 'treble8', 'alto', 'bass']) for (const steps of Object.values(K.SETS)) {
    const L = { clef };
    assert.ok(K.setOn(T.newTune({ key }), clef, steps).every((x) => T.within(L, x.n)), `${key} ${clef}`);
  }
});

/* ---- Its link ---- */

test('an activity’s link has the tune and how it’s set up; a tune’s own link doesn’t', async () => {
  for (const [text, more, about] of [
    ['', { notes: 'E4 G4 A4', ask: 'Write a “so mi la” song.\nEnd on so.' }, { title: 'So mi la' }],
    ['G4:48 E4:48 G4:96', { with: 'h q ', size: 0 }, { key: -1 }],
    ['F#4:192 D4:192 E4:192 D4:192', { notes: 'C#4 D4 E4 F#4 G#4' }, { key: 2 }],
    ['', { with: 'w', size: 12 }, { time: [4, 4], pickup: 48 }],
  ]) {
    const [tune, task] = given(text, more, about), back = await unpack(await pack(tune, task));
    assert.deepEqual(back, { ...tune, task });
    assert.equal(back.measures.length, tune.measures.length, 'empty ones and all');
    assert.equal((await unpack(await pack({ ...tune, task }))).task, undefined);
    assert.ok(!toXML({ ...tune, task }).includes('song'));
  }
  const rhythm = S.newRhythm(), task = { with: 'q ee (eee) e.s Q', size: 4 };
  assert.deepEqual((await unpack(await pack(K.sized(rhythm, task), task))).task, task);
  const [tune, small] = given('', { notes: 'E4 G4 A4' });
  assert.ok((await pack(tune, small)).length < 140, 'and it makes a small code to scan');
});

test('what a link says there is to write with is checked too', () => {
  const [tune, task] = given('G4:48 E4:48 G4:96', { notes: 'E4 G4 A4', ask: 'Go on' }), good = JSON.parse(toText(tune, task));
  const not = (fn, why) => { const x = structuredClone(good); fn(x.e, x); assert.throws(() => fromText(JSON.stringify(x)), Error, why); };
  fromText(JSON.stringify(good));
  not((e) => { e.w = 'q <b>'; }, 'a rhythm there isn’t');
  not((e) => { delete e.w; }, 'no rhythms');
  not((e) => { e.w = 'q '.repeat(4000) + 'q'; }, 'thousands of them');
  not((e) => { e.n = 'zz!'; }, 'a pitch there isn’t');
  not((e) => { e.n = 'A'; }, 'one that’s off the staff');
  not((e) => { e.v = 1; }, 'a staff there isn’t');
  not((e) => { e.k = 'constructor'; }, 'something else that stays');
  not((e) => { e.a = 7; }, 'words that aren’t');
  not((e, x) => { x.e = null; }, 'nothing at all');
  const long = structuredClone(good);
  long.e.a = 'x'.repeat(5000);
  assert.equal(fromText(JSON.stringify(long)).task.ask.length, K.MOST_ASK);
});

/* ---- Its rules ---- */

test('the rules: the notes there are, where the next goes, and what can’t be changed', () => {
  const [tune, task] = given('G4:48 E4:48 G4:96 r:192 A4:192', { notes: 'E4 G4 A4' }), copy = structuredClone(tune), job = K.rules(K.begun(tune, task).task, copy);
  assert.deepEqual([0, 1, 2, 3].map(job.open), [false, true, false, true]);
  assert.equal(named([job.near(n('F5').n), job.near(n('C4').n), job.by(n('E4'), 1), job.by(n('A4'), -1), job.letter(4, n('C6').n)]), 'A4 E4 G4 G4 G4');
  assert.equal(job.by(n('A4'), 1), null);
  assert.equal(job.letter(0, 30), null, 'there’s no C');
  assert.deepEqual(job.on({ m: 0, i: 0 }), { m: 1, i: 0 });
  assert.deepEqual(job.on({ m: 2, i: 0 }), { m: 3, i: 0 });
  assert.ok(job.fits({ m: 1, i: 0 }, 192) && !job.fits({ m: 1, i: 0 }, 193));
  const was = structuredClone(copy), tried = (fn) => { fn(copy); const why = job.wrong(was); for (const k of Object.keys(copy)) delete copy[k]; Object.assign(copy, structuredClone(was)); return why; };
  assert.equal(tried(() => fill(copy, 'E4:48 G4:48', { m: 1, i: 0 })), '');
  assert.equal(tried((t) => { t.title = 'Mine'; t.tempo = 60; }), '');
  assert.equal(tried(() => fill(copy, 'E4:48', { m: 0, i: 0 })), K.NO.stays);
  assert.equal(tried(() => fill(copy, 'C4:48', { m: 1, i: 0 })), K.NO.others);
  assert.equal(tried(() => fill(copy, 'E4:12', { m: 1, i: 0 })), K.NO.others, 'nor a length there isn’t');
  assert.equal(tried(() => T.addMeasure(copy, 4)), K.NO.end);
  // With only its rhythm to go by.
  const [full, steady] = given('G4:48 E4:48 G4:96 A4:192 A4:192 G4:192', { notes: 'E4 G4 A4' }), mine = structuredClone(full), only = K.rules(K.begun(full, steady).task, mine);
  T.repitch(mine, { m: 0, i: 0 }, () => [n('A4')]);
  assert.equal(only.wrong(full), '');
  fill(mine, 'E4:96', { m: 1, i: 0 });
  assert.equal(only.wrong(full), K.NO.rhythm);
});

/* ---- The page ---- */

const at = station();
const link = async (tune, task) => `${at.mock.base}/notation/#t=${await pack(tune, task)}`;
/* Someone opens an activity. */
async function opened([tune, task], opts) {
  const p = await at.page(opts);
  await p.goto(await link(tune, task));
  await p.waitForSelector('.ns[data-drawn]');
  return p;
}
const mine = (p) => p.evaluate(async () => { const s = (await import('/notation/store.js')).store('mwm-tunes'); return s.all(); });
const saved = async (p) => { await p.waitForTimeout(600); return (await mine(p)).sort((a, b) => b.updated - a.updated)[0]?.tune; };
const said = (p) => p.locator('.ns-status').innerText();
const where = (p) => p.getAttribute('.ns', 'data-at');

test('Kyle makes one in Share: what to do, the notes, the rhythms and how many measures; it’s all in the link, and stays with the tune', async () => {
  const p = await at.fresh({ permissions: ['clipboard-read', 'clipboard-write'] });
  await p.selectOption('[aria-label="Key"]', 'C major');
  await p.fill('.ns-title', 'So mi la');
  await p.press('.ns-title', 'Enter');
  await p.click('button:text-is("Share")');
  await p.click('button:text-is("Make an activity")');
  const box = p.locator('.ns-activity'), task = async () => (await unpack((await box.locator('a').getAttribute('href')).split('#t=')[1])).task;
  await box.locator('.ns-qr svg').waitFor();
  assert.deepEqual(await task(), { with: 'h q e Q', size: 4 });
  assert.ok(await box.locator('[aria-label="What’s written"]').isHidden(), 'there’s nothing written');
  await box.locator('textarea').fill('Write a song.');
  await box.locator('[aria-label="Notes"]').selectOption('So mi la');
  assert.deepEqual(await box.locator('.ns-piano [aria-pressed="true"]').evaluateAll((l) => l.map((b) => b.ariaLabel)), ['E4', 'G4', 'A4']);
  await box.locator('.ns-piano [aria-label="C4"]').click();
  assert.equal(await box.locator('[aria-label="Notes"] option:checked').innerText(), 'These notes');
  await box.locator('.ns-piano [aria-label="A4"]').click();
  await box.locator('[aria-label="half"]').click();
  await box.locator('[aria-label="whole"]').click();
  await box.locator('[aria-label="Measures"]').selectOption('2 measures');
  await p.waitForTimeout(150);
  assert.deepEqual(await task(), { with: 'w q e Q', notes: 'C4 E4 G4'.split(' ').map(n), size: 2, ask: 'Write a song.' });
  // One rhythm with a note is always left.
  for (const x of ['whole', 'quarter', 'eighth']) await box.locator(`[aria-label="${x}"]`).click();
  assert.equal((await task()).with, 'e Q');
  await box.locator('button:text-is("Copy link")').click();
  await box.locator('button:text-is("Copied")').waitFor();
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), await box.locator('a').getAttribute('href'));
  // The code fills the screen, for the room.
  await box.locator('.ns-qr').click();
  assert.ok((await box.locator('.ns-qr').boundingBox()).height >= 700);
  await box.locator('.ns-qr').click();
  await p.keyboard.press('Escape');

  // It's as it was the next time, even with the music undone; and it isn't in the tune's own link.
  await type(p, 'D E Control+z Control+z Control+z');
  await p.click('button:text-is("Share")');
  await p.click('button:text-is("Copy link"):enabled');
  await p.waitForSelector('button:text-is("Copied")');
  assert.equal((await unpack((await p.evaluate(() => navigator.clipboard.readText())).split('#t=')[1])).task, undefined);
  await p.click('button:text-is("Make an activity")');
  await box.locator('.ns-qr svg').waitFor();
  assert.deepEqual(await task(), { with: 'e Q', notes: 'C4 E4 G4'.split(' ').map(n), size: 2, ask: 'Write a song.' });
  await at.done(p);
});

test('one of a tune that’s written: what stays, on which staff; and a rhythm’s, or a drum set’s', async () => {
  const p = await at.fresh(), box = p.locator('.ns-activity');
  const make = async () => { await p.click('button:text-is("Share")'); await p.click('button:text-is("Make an activity")'); await box.locator('.ns-qr svg').waitFor(); };
  const got = async () => { await p.waitForTimeout(150); return unpack((await box.locator('a').getAttribute('href')).split('#t=')[1]); };
  await p.selectOption('[aria-label="Key"]', 'C major');
  await type(p, '6 D D 5 F G A A');
  await make();
  assert.equal(await box.locator('[aria-label="What’s written"] option:checked').innerText(), 'What’s written stays');
  assert.equal((await got()).measures.length, 8);
  await box.locator('[aria-label="Notes"]').selectOption('This tune’s notes');
  assert.equal(named((await got()).task.notes), 'D5 F5 G5 A5');
  await box.locator('[aria-label="What’s written"]').selectOption('Only the rhythm stays');
  assert.ok(await box.locator('.ns-some').isHidden() && await box.locator('[aria-label="Measures"]').isHidden(), 'nothing else to choose');
  const steady = await got();
  assert.equal(steady.measures.length, 2);
  assert.equal(steady.task.keep, 'rhythm');
  await box.locator('[aria-label="What’s written"]').selectOption('What’s written stays');
  assert.equal((await got()).measures.length, 3, 'there’s somewhere to write again');
  await p.keyboard.press('Escape');

  // A drum set under it, to write the beat on.
  await p.click('summary:text-is("Staff")');
  await p.click('button:text-is("Add a staff")');
  await p.click('summary:text-matches("^Staff")');
  await p.click('button:text-is("Drum set")');
  await make();
  assert.equal(await box.locator('[aria-label="Which staff"]').inputValue(), '0', 'as it was set up');
  await box.locator('[aria-label="Which staff"]').selectOption('Staff 2');
  assert.equal(await box.locator('.ns-pads [aria-pressed="true"]').count(), 0);
  await box.locator('.ns-pads [aria-label="Snare"]').click();
  await box.locator('.ns-pads [aria-label="Bass drum"]').click();
  assert.equal((await got()).task.notes.length, 2);
  assert.equal((await got()).task.v, 1);
  await at.done(p);
});

test('writing in one: only its notes and rhythms, from the bars, the keys or the staff, to its last measure and no further', async () => {
  const p = await opened(given('', { with: 'h q Q', notes: 'E4 G4 A4', ask: 'Write a song.' }, { title: 'Ours' }));
  assert.equal(await p.innerText('.ns-ask'), 'Write a song.');
  assert.deepEqual(await p.locator('.ns-bars button').allInnerTexts(), ['E', 'G', 'A']);
  assert.deepEqual(await p.locator('.ns-tools button:visible, .ns-set :is(button, select, summary):visible').evaluateAll((l) => l.map((b) => b.dataset.id || b.getAttribute('aria-label') || b.textContent)),
    ['Sound', 'len-96', 'len-48', 'rest', 'down', 'up', 'erase', 'undo', 'redo', 'Play']);
  assert.ok(await p.locator('.ns-piano').isHidden());
  await p.click('.ns-bars [aria-label="G4"]');
  await p.click('.ns-bars [aria-label="E4"]');
  // A letter is the note there is of it; one there isn't says which there are.
  await type(p, 'a C');
  assert.equal(await said(p), 'Only E G A here');
  // What it hasn't got does nothing: an eighth, a dot, a triplet, a sharp.
  await type(p, '4 . t # 6 g');
  assert.equal(await said(p), 'There’s no room for that', 'a half note, with a beat left');
  assert.equal(await where(p), '0,3');
  await type(p, '5 _');
  assert.equal(music(await saved(p))[0], 'G4:48 E4:48 A4:48 r:48');
  // A press on the staff is the nearest there is, and so is where a note's pulled to.
  const paper = await p.locator('.ns-paper svg').boundingBox(), line = await p.locator('.ns-line').boundingBox();
  await p.mouse.click(line.x + 10, paper.y + 12);
  await settled(p);
  assert.equal(music(await saved(p))[1], 'A4:48 r:48 r:96', 'the highest');
  const band = await p.locator('.ns-band').boundingBox(), x = band.x + band.width / 2, y = band.y + band.height / 2;
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y + 60, { steps: 6 }); await p.mouse.up();
  await settled(p);
  assert.equal(music(await saved(p))[1], 'E4:48 r:48 r:96', 'and the lowest');
  await type(p, 'ArrowUp ArrowUp ArrowUp');
  assert.equal(music(await saved(p))[1], 'A4:48 r:48 r:96', 'up by those there are');
  await type(p, 'ArrowDown');
  assert.equal(music(await saved(p))[1], 'G4:48 r:48 r:96');
  // To the end, where there's no more.
  await type(p, 'ArrowRight e 6 g g g g g');
  assert.deepEqual(music(await saved(p)), ['G4:48 E4:48 A4:48 r:48', 'G4:48 E4:48 G4:96', 'G4:96 G4:96', 'G4:96 G4:96']);
  assert.ok(await p.locator('.ns-line').isHidden(), 'nothing says there’s more to come');
  for (const act of [() => type(p, 'a'), () => p.click('.ns-bars [aria-label="A4"]'), () => type(p, '_'), () => type(p, 'r'), () => type(p, 'Control+a Control+c Control+v')]) {
    await act();
    assert.deepEqual((await saved(p)).measures.length, 4);
  }
  await type(p, 'End ArrowUp Control+z');
  assert.deepEqual(music(await saved(p)), ['G4:48 E4:48 A4:48 r:48', 'G4:48 E4:48 G4:96', 'G4:96 G4:96', 'G4:96 G4:96']);
  await at.done(p);
});

test('what stays can’t be changed, by any way there is; the rest can', async () => {
  const p = await opened(given('G4:48 E4:48 G4:96 r:192 A4:192', { notes: 'E4 G4 A4' })), first = ['G4:48 E4:48 G4:96', 'r:192', 'A4:192', 'r:192'];
  assert.equal(await where(p), '1,0', 'it begins where there’s room');
  assert.equal(await p.locator('.ns-stays div').count(), 2);
  const heads = await p.locator('.vf-stavenote').evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.bottom - 5]; }));
  const same = async () => { await p.waitForTimeout(100); return p.evaluate(() => document.querySelector('[data-id="undo"]').disabled); };
  await p.mouse.click(...heads[0]);
  for (const keys of ['a', '6', 'ArrowUp', 'Backspace', 'Delete', '_', 'Control+x', 'Control+a Control+x', 'Escape Home a']) {
    await type(p, keys);
    assert.ok(await same(), keys);
  }
  await p.mouse.move(...heads[0]); await p.mouse.down(); await p.mouse.move(heads[0][0], heads[0][1] - 40, { steps: 5 }); await p.mouse.up();
  assert.ok(await same(), 'pulled');
  // Written in its own place, it goes on over what stays.
  await type(p, 'Home ArrowRight ArrowRight ArrowRight 6 e 6 g');
  assert.equal(await where(p), '3,0');
  await type(p, 'a a');
  assert.deepEqual(music(await saved(p)), ['G4:48 E4:48 G4:96', 'E4:96 G4:96', 'A4:192', 'A4:96 A4:96']);
  await type(p, 'Control+z Control+z Control+z Control+z');
  assert.ok(await same());
  assert.deepEqual(first, music(await saved(p)));
  await at.done(p);
});

test('with only its rhythm to go by, each letter is the next note’s, and nothing else about it changes', async () => {
  const p = await opened(given('B4:48 A4:48 G4:96 B4:48 A4:48 G4:96 G4:24 G4:24 G4:24 G4:24 A4:96 B4:48 r:48 G4:96', { notes: 'G4 A4 B4', keep: 'rhythm' }, { key: 1 }));
  assert.deepEqual(await p.locator('.ns-tools button:visible').evaluateAll((l) => l.map((b) => b.dataset.id || b.textContent)), ['down', 'up', 'undo', 'redo', 'Play']);
  await type(p, 'g g b _ Backspace 6 . Delete a');
  assert.deepEqual(music(await saved(p)).slice(0, 2), ['G4:48 G4:48 B4:96', 'A4:48 A4:48 G4:96']);
  // On to the last, past the rest.
  await type(p, 'a a b b b b b g');
  assert.equal(await where(p), '3,2');
  await type(p, 'g');
  assert.deepEqual(music(await saved(p)).slice(2), ['B4:24 B4:24 B4:24 B4:24 B4:96', 'G4:48 r:48 G4:96']);
  await type(p, 'a');
  assert.match(await said(p), /^That’s the end/);
  await at.done(p);
});

test('one that’s a rhythm has the figures picked for it; and a drum set the drums', async () => {
  const rhythm = S.newRhythm();
  T.setTime(rhythm, [4, 4]);
  const some = { with: 'q ee Q', size: 1 }, p = await opened([K.sized(rhythm, some), some]);
  assert.deepEqual(await p.locator('.ns-blocks button').evaluateAll((l) => l.map((b) => b.value)), ['q', 'ee', 'Q']);
  await p.click('.ns-blocks [value="ee"]');
  await type(p, 'q h s Shift+Q E');
  assert.equal(await p.locator('.ns-line').isHidden(), true);
  assert.deepEqual(music(await saved(p)).map((x) => x.replace(/[A-G]\d/g, 'x')), ['x:24 x:24 x:48 r:48 x:24 x:24']);
  await type(p, 'q');
  assert.match(await said(p), /^That’s the end/);
  await at.done(p);

  const kit = T.newTune({ key: 0 }), v = S.addStaff(kit, 0, { clef: 'drums' }), task = { v, with: 'q e Q', notes: ['F4', 'C5'].map(n), size: 2 }, q = await opened([K.sized(kit, task), task]);
  assert.deepEqual(await q.locator('.ns-pads button').evaluateAll((l) => l.map((b) => b.ariaLabel)), ['Snare', 'Bass drum']);
  await type(q, 'f c g');
  assert.equal(await said(q), 'That one isn’t in this kit');
  await q.click('.ns-pads [aria-label="Bass drum"]');
  assert.deepEqual(T.line(await saved(q), v).measures.map((M) => M.ev.filter((e) => e.p.length).length), [3, 0]);
  assert.equal(await q.getAttribute('.ns', 'data-line'), String(v));
  await at.done(q);
});

test('as many measures as they like: it goes on as they write', async () => {
  const p = await opened(given('', { size: 0, with: 'w', notes: 'E4 G4' }));
  assert.equal(await p.locator('.ns-tools [data-id^="len-"]:visible').count(), 0, 'nothing to choose, with one length');
  await type(p, 'e g e g e g');
  assert.equal(music(await saved(p)).filter((x) => x !== 'r:192').length, 6);
  await at.done(p);
});

test('it’s kept as they write, to come back to; the link again has theirs and a new one; and theirs is shared as any tune is', async () => {
  const [tune, task] = given('', { notes: 'E4 G4 A4', ask: 'Write a song.' }, { title: 'So mi la' }), p = await opened([tune, task], { permissions: ['clipboard-read', 'clipboard-write'] });
  assert.equal((await mine(p)).length, 0, 'not till there’s something in it');
  await p.fill('[placeholder="Your name"]', 'Ada');
  await p.press('[placeholder="Your name"]', 'Enter');
  await type(p, 'g e a');
  await saved(p);
  await p.reload();
  await p.waitForSelector('.ns[data-drawn]');
  assert.equal(await p.innerText('.ns-ask'), 'Write a song.');
  assert.equal(await p.locator('.ns-bars button').count(), 3);
  await p.click('button:text-is("Share")');
  assert.equal(await p.locator('button:text-is("Make an activity")').count(), 0);
  await p.click('button:text-is("Copy link"):enabled');
  await p.waitForSelector('button:text-is("Copied")');
  const theirs = await unpack((await p.evaluate(() => navigator.clipboard.readText())).split('#t=')[1]);
  assert.deepEqual([theirs.composer, theirs.task, music(theirs)[0]], ['Ada', undefined, 'G4:48 E4:48 A4:48 r:48']);
  await p.goto('about:blank');
  await p.goto(await link(tune, task));
  await p.waitForSelector('.tile:has-text("Ada")');
  assert.equal(await p.innerText('.ns-ask'), 'Write a song.');
  await p.click('.tile.new:has-text("Start a new one")');
  await p.waitForSelector('.ns[data-drawn]');
  await type(p, 'a');
  await saved(p);
  assert.deepEqual((await mine(p)).map((r) => music(r.tune)[0]).sort(), ['A4:48 r:48 r:96', 'G4:48 E4:48 A4:48 r:48']);
  assert.deepEqual(music(tune)[0], 'r:192');
  await at.done(p);
});

/* ---- A class's links ---- */

test('a class’s links pasted together are listed, to open one or all, or print as a book there and then', async () => {
  const links = await Promise.all(['Ada', 'Ben', 'Cy'].map(async (name, k) => { const t = T.newTune({ title: `${name}’s song`, key: 0, measures: 2 }); t.composer = name; fill(t, `${'EGA'[k]}4:192`); return `${at.mock.base}/notation/#t=${await pack(t)}`; }));
  const p = await at.page({ permissions: ['clipboard-read', 'clipboard-write'] }), copy = (text) => p.evaluate((x) => navigator.clipboard.writeText(x), text);
  await p.goto(at.mock.base + '/notation/#tunes');
  await p.waitForSelector('.tiles');
  const text = `Ada, ${links[0]}\nBen: <${links[1]}>.\n${links[0]} again\nCy (${links[2]})\nDot ${links[2].slice(0, -9)}`;
  await copy(text);
  await p.click('button:text-is("Paste ABC or links")');
  await p.waitForSelector('.ns-pick li');
  assert.deepEqual(await p.locator('.ns-pick li button').evaluateAll((l) => l.map((b) => [b.firstChild.textContent, b.lastChild.textContent])), [['Ada’s song', 'Ada'], ['Ben’s song', 'Ben'], ['Cy’s song', 'Cy']]);
  assert.equal(await printed(p, async () => { await p.click('.ns-tunes button:text-is("All")'); await p.waitForFunction(() => document.querySelectorAll('.ns-pages:not(.wait) svg').length > 1); }, () => p.click('.ns-pick button:text-is("Print a book")')), 'Tunes');
  assert.equal((await mine(p)).length, 0, 'none of them are kept');
  await p.keyboard.press('Control+v');
  await p.click('.ns-pick button:text-is("Open all 3")');
  await p.waitForSelector('.news:has-text("Opened 3 tunes. One link couldn’t be opened: part of it may be missing.")');
  assert.deepEqual(await p.locator('.tile:not(.new) strong').allInnerTexts(), ['Ada’s song', 'Ben’s song', 'Cy’s song']);
  // Just the one opens at once, and one that isn't whole says so.
  await copy(links[1]);
  await p.keyboard.press('Control+v');
  await p.waitForSelector('.ns[data-drawn]');
  assert.equal(await p.inputValue('.ns-title'), 'Ben’s song');
  await p.click('text=My tunes');
  await p.waitForSelector('.tiles');
  await copy(links[2].slice(0, -9));
  await p.keyboard.press('Control+v');
  await p.waitForSelector('.news:has-text("That link can’t be opened")');
  await at.done(p);
});

test('an activity’s link pasted in the studio is the tune with its setup, to change', async () => {
  const [tune, task] = given('', { notes: 'E4 G4 A4', ask: 'Write a song.' }, { title: 'So mi la' }), p = await at.page();
  await p.goto(at.mock.base + '/studio/notation/');
  await p.click('button:text-is("Paste ABC or links")');
  await p.fill('.ns-pick textarea', await link(tune, task));
  await p.click('.ns-pick button:text-is("Open")');
  await p.waitForSelector('.ns[data-drawn]');
  assert.equal(await p.locator('.ns-ask').count(), 0);
  await p.click('button:text-is("Share")');
  await p.click('button:text-is("Make an activity")');
  assert.equal(await p.inputValue('.ns-activity textarea'), 'Write a song.');
  assert.equal(await p.inputValue('.ns-activity [aria-label="Notes"]'), 'So mi la');
  await at.done(p);
});
