/* Writing a tune down by ear: an activity where the students hear the tune and write all of it, or its notes,
   or its rhythm. What it's set up with, what's in their copy and how they're told they've got on (task.js), its
   link (link.js), the box that makes it (activity.js), and the editor's Listen and Check. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import * as S from '../notation/staves.js';
import * as K from '../notation/task.js';
import * as F from '../notation/found.js';
import { pack, unpack, toText, fromText } from '../notation/link.js';
import { music, n, fill, station, type, settled } from './notation-page.mjs';

const named = (list) => list?.map((x) => 'CDEFGAB'[x.n % 7] + ({ 1: '#', '-1': 'b' }[x.a] || '') + Math.floor(x.n / 7)).join(' ');
/* A tune, without the empty measure that comes after what's written. */
const make = (text, { pickup = 0, ...about } = {}) => {
  const tune = T.newTune({ key: 0, measures: 1, ...about });
  T.setPickup(tune, pickup);
  fill(tune, text);
  if (T.isBlank(tune.measures.at(-1))) tune.measures.pop();
  return tune;
};
/* What a student sent back of it, a link that's out there. */
const SENT = 'zJcJBCoMwFEXRrcgdf9oIjt7MdtI9iARJhEpLbRItBXHvDjycjR-qjQXxmJfqnudSqtv6KRgB0cYB44WcURDNtcFIqHbOeKNuIyNSep4xvogxhjGG6D17b0yoc8Yl_z39fgAf9gh';
const BUNS = 'E4:48 D4:48 C4:96 E4:48 D4:48 C4:96 C4:24 C4:24 C4:24 C4:24 D4:24 D4:24 D4:24 D4:24 E4:48 D4:48 C4:96';
const buns = (more) => make(BUNS, { title: 'Hot Cross Buns', ...more });
/* What someone's given: { tune, task }, and the task it's from. */
const begun = (tune, hear, more = {}) => { const task = { ...K.taskFor(tune, 0, { hear }), ...more }; return { ...K.begun(K.sized(tune, task), task), from: task }; };

/* ---- Setting one up ---- */

test('one begins with what the tune takes: its notes, its rhythms and how long it is, and the start of a longer one is there', () => {
  assert.deepEqual(K.taskFor(buns(), 0, { hear: 'all' }), { with: 'h q e', size: 4, hear: 'all', notes: ['C4', 'D4', 'E4'].map(n) });
  const eight = buns({ time: [2, 4] });
  T.addMeasure(eight, 8);
  assert.deepEqual(K.taskFor(eight, 0, { hear: 'all' }).given, [0]);
  assert.equal(K.taskFor(eight, 0, { hear: 'all' }).size, 8, 'without the empty measure after it');
  assert.equal(K.taskFor(eight, 0, { hear: 'notes' }).given, undefined);
  const up = make(`G4:48 ${BUNS}`, { time: [2, 4], pickup: 48 });
  assert.deepEqual(K.taskFor(up, 0, { hear: 'all' }).given, [0, 1], 'a pickup and the measure after it');
  const only = K.taskFor(buns(), 0, { hear: 'rhythm' });
  assert.deepEqual([only.with, only.notes], ['q ee h', undefined]);
  // A rest is only something to write with where there's a note after it.
  assert.equal(K.taskFor(make('r:48 C4:48 C4:96 E4:48 r:48 r:96'), 0, { hear: 'all' }).with, 'h q Q');
  assert.equal(K.taskFor(make('C4:48 r:48 r:96'), 0, { hear: 'all' }).with, 'q');
  assert.equal(K.taskFor(make('C4:36 D4:12 E4:48 C4:96'), 0, { hear: 'all' }).with, 'h q e. s', 'a dotted eighth, for a tune that has one');
  // What to do is kept, and so is the staff.
  const two = buns(), v = S.addStaff(two, 0, { clef: 'bass' });
  fill(T.line(two, v), 'C3:192 G2:192');
  const low = K.taskFor(two, 0, { v, hear: 'all', ask: 'Write the bass.' });
  assert.deepEqual([low.v, named(low.notes), low.size, low.ask], [v, 'G2 C3', 4, 'Write the bass.']);
});

test('what they need is always there, whatever’s picked; and what they couldn’t write is there for them', () => {
  const tune = buns(), set = (more) => K.taskFor(tune, 0, { ...K.taskFor(tune, 0, { hear: 'all' }), ...more });
  assert.equal(set({ with: 'w q Q' }).with, 'w h q e Q');
  assert.equal(named(set({ notes: ['G4', 'C4'].map(n) }).notes), 'C4 D4 E4 G4');
  assert.equal(set({ notes: undefined }).notes, undefined, 'any note');
  assert.deepEqual(K.needs(tune, set({ given: [2] })).with.filter((x) => x === 'e'), [], 'the eighths are in the one they’re given');
  assert.deepEqual(set({ given: [0, 1, 2, 3] }).given, undefined, 'there’s always something to write');
  assert.deepEqual(set({ given: [9, 3] }).given, [3]);

  // Notes together, one held over a barline, and a triplet where there are only single notes.
  const hard = make('C4:48 D4:48 E4:96 C4:192 C4:192 E4:48 r:48 r:96 C4:96 r:96');
  T.addPitch(hard, { m: 0, i: 0 }, n('E4'));
  T.tie(hard, { m: 1, i: 0 });
  assert.deepEqual(K.taskFor(hard, 0, { hear: 'all', given: [] }).given, [0, 1, 2]);
  assert.deepEqual([...K.needs(hard, { hear: 'all' }).given], [0, 1, 2]);
  assert.deepEqual(K.taskFor(hard, 0, { hear: 'notes', given: [2] }).given, [0, 1, 2], 'both of those that are tied');
  assert.deepEqual(K.taskFor(hard, 0, { hear: 'notes' }).given, [0], 'or neither');
  const three = make('C4:192 D4:48 r:48 r:96');
  T.triplet(three, { m: 1, i: 0 }, 24);
  assert.deepEqual(K.taskFor(three, 0, { hear: 'all' }).given, [1]);
  assert.equal(K.taskFor(three, 0, { hear: 'rhythm' }).given?.length, 1, 'one note of a triplet isn’t a figure there is');

  assert.deepEqual(K.hears(tune, 0), ['all', 'notes', 'rhythm']);
  assert.deepEqual(K.hears(T.newTune({ key: 0 }), 0), [], 'nothing to hear');
  const rhythm = S.newRhythm();
  fill(rhythm, 'B4:48 B4:24 B4:24 B4:12 B4:12 B4:12 B4:12 r:48');
  assert.deepEqual([K.hears(rhythm, 0), K.taskFor(rhythm, 0, { hear: 'all' }).with], [['all'], 'q ee ssss']);
  // The tune has changed since, and there's nothing left to hear.
  assert.deepEqual(K.taskFor(T.newTune({ key: 0 }), 0, { hear: 'all', with: 'q', size: 4, ask: 'Listen.' }), { with: 'h q e Q', size: 4, ask: 'Listen.' });
});

/* ---- Someone's copy ---- */

test('their copy hasn’t the answer in it, and what they hear has', () => {
  const all = begun(buns(), 'all', { given: [0] });
  assert.deepEqual(music(all.tune), ['E4:48 D4:48 C4:96', 'r:192', 'r:192', 'r:192']);
  assert.deepEqual(music(K.answered(all.tune, all.task)), music(buns()));
  assert.deepEqual(all.task.kept, [0]);
  assert.ok(!('answer' in all.from));

  // Its rhythm is on one line: the first note's.
  const tied = make('E4:144 D4:48 C4:192 C4:192 G4:48 r:48 E4:96'); T.tie(tied, { m: 1, i: 0 });
  Object.assign(tied.measures[0].ev[0], { fing: ['1'], ly: [{ t: 'La' }] });
  const steady = begun(tied, 'notes');
  assert.deepEqual(music(steady.tune), ['E4:144 E4:48', 'E4:192~', 'E4:192', 'E4:48 r:48 E4:96']);
  assert.deepEqual([steady.tune.measures[0].ev[0].fing, steady.tune.measures[0].ev[0].ly], [undefined, [{ t: 'La' }]], 'the words stay; a finger would give it away');

  const flat = begun(buns(), 'rhythm');
  assert.deepEqual([flat.tune.rhythm, music(flat.tune)[2]], [true, 'r:192']);
  const heard = K.answered(flat.tune, flat.task);
  assert.deepEqual([heard.rhythm, music(heard)], [undefined, music(buns())], 'they hear the tune itself');

  // On a second staff, the first is there to see and to hear.
  const two = buns(), v = S.addStaff(two, 0, { clef: 'bass' });
  fill(T.line(two, v), 'C3:192 G2:192 C3:192 G2:192');
  const task = K.taskFor(two, v, { v, hear: 'all' }), low = K.begun(K.sized(two, task), task);
  assert.deepEqual([music(low.tune), music(T.line(low.tune, v))[1]], [music(buns()), 'r:192']);
  assert.deepEqual(music(T.line(K.answered(low.tune, low.task), v)), ['C3:192', 'G2:192', 'C3:192', 'G2:192']);
});

test('it’s right when it sounds the same, however it’s written; and what of it is right is said', () => {
  const check = (it, text, from = { m: 0, i: 0 }) => { const mine = structuredClone(it.tune); if (text) fill(mine, text, from); return K.checked(mine, it.task); };
  const it = begun(buns(), 'all', { given: [0] });
  assert.deepEqual(check(it), [null, 'none', 'none', 'none']);
  assert.deepEqual(check(it, 'E4:48 D4:48 C4:96 C4:48 C4:48 D4:48 D4:48 E4:48 D4:48 r:48 C4:48', { m: 1, i: 0 }), [null, 'right', '', 'notes']);
  assert.deepEqual(check(it, 'D4:48 D4:48 C4:96 r:192 E4:24 D4:24 C4:48', { m: 1, i: 0 }), [null, 'rhythm', 'none', 'notes']);
  // Rests are how long nothing sounds, not how they're drawn.
  const rests = begun(make('C4:48 r:96 C4:48 D4:48 r:48 r:96'), 'all'), mine = structuredClone(rests.tune);
  fill(mine, 'C4:48 r:48 r:48 C4:48 D4:48');
  assert.deepEqual(K.checked(mine, rests.task), ['right', 'right']);
  const held = begun(make('C4:48 C4:24 D4:24 C4:96'), 'all', { with: 'h q. e' });
  assert.deepEqual(K.checked(held.tune, held.task), ['none']);
  // A tie within a measure is one note, which can be written as one.
  const tie = make('C4:48 C4:24 D4:24 C4:96'); T.tie(tie, { m: 0, i: 0 });
  const one = begun(tie, 'all');
  assert.equal(one.from.with, 'h q. e');
  assert.deepEqual(check(one, 'C4:72 D4:24 C4:96'), ['right']);

  const steady = begun(buns(), 'notes'), tune = steady.tune;
  assert.deepEqual(K.checked(tune, steady.task), ['none', 'none', 'none', 'none'], 'as it’s given, nothing’s been done');
  T.repitch(tune, { m: 0, i: 1 }, () => [n('D4')]);
  assert.equal(K.checked(tune, steady.task)[0], '');
  T.repitch(tune, { m: 0, i: 2 }, () => [n('C4')]);
  assert.equal(K.checked(tune, steady.task)[0], 'right');

  const flat = begun(buns(), 'rhythm');
  assert.deepEqual(check(flat, 'B4:48 B4:48 B4:96 B4:96 B4:96'), ['right', '', 'none', 'none'], 'whichever notes a rhythm is of');
});

/* ---- Its link ---- */

test('its link says what they hear and which measures they’re given, and what it says is checked', async () => {
  for (const hear of ['all', 'notes', 'rhythm']) {
    const task = { ...K.taskFor(buns(), 0, { hear }), given: [1, 3], ask: 'Listen first.' }, back = await unpack(await pack(K.sized(buns(), task), task));
    assert.deepEqual(back, { ...K.sized(buns(), task), task });
  }
  const task = K.taskFor(buns(), 0, { hear: 'all' }), good = JSON.parse(toText(K.sized(buns(), task), task));
  assert.deepEqual([good.e.h, good.e.g], ['a', undefined]);
  const not = (fn, why) => { const x = structuredClone(good); fn(x.e, x); assert.throws(() => fromText(JSON.stringify(x)), Error, why); };
  not((e) => { e.h = 'x'; }, 'something else to do');
  not((e) => { e.g = [0, 1, 2, 3]; }, 'nothing to write');
  not((e) => { e.g = [4]; }, 'a measure there isn’t');
  not((e) => { e.g = '0'; }, 'not a list');
  not((e) => { e.m = 1; }, 'more measures than there are to hear');
  not((e, x) => { Object.assign(x.l[0], { r: 'ffff', p: '' }); }, 'nothing to hear');
  not((e, x) => { x.l[0].o = 1; e.h = 'n'; }, 'the notes of a rhythm');
});

test('what they send back says which measures are right', async () => {
  const it = begun(buns(), 'all', { given: [0] }), mine = structuredClone(it.tune);
  mine.composer = 'Ada';
  fill(mine, 'E4:48 D4:48 C4:96 D4:48 r:48 r:96', { m: 1, i: 0 });
  const theirs = { ...mine, found: { is: K.checked(mine, it.task) } }, packed = await pack(theirs), back = await unpack(packed);
  assert.deepEqual(back.found, { is: [null, 'right', '', 'none'] });
  assert.equal(back.measures.length, 3, 'without the empty one, though it’s counted');
  assert.deepEqual(F.tally(back.found.is), { right: 1, of: 3 });
  assert.equal(F.about(back), 'Ada · 1 of 3 right');
  assert.equal(await pack(back), packed);
  assert.equal(await unpack(SENT).then((t) => JSON.stringify(t)), JSON.stringify(back), 'a link that’s out there opens the same');
  // It isn't an activity's, nor any more of a tune's that's made one of.
  const task = K.taskFor(back, 0, { hear: 'all' });
  assert.equal((await unpack(await pack(K.sized(back, task), task))).found, undefined);
  assert.equal(K.sized(back, { size: 4 }).found, undefined);
  // On the second staff.
  const two = buns(), v = S.addStaff(two, 0, { clef: 'bass' });
  two.found = { v, is: ['right', 'notes', 'rhythm', ''] };
  assert.deepEqual((await unpack(await pack(two))).found, two.found);

  const good = JSON.parse(toText(theirs)), not = (i, why) => assert.throws(() => fromText(JSON.stringify({ ...good, i })), Error, why);
  assert.deepEqual(good.i, [0, '.rx_']);
  not([1, '.rx_'], 'a line there isn’t');
  not([0, '.r'], 'fewer than its measures');
  not([0, '....'], 'nothing of theirs');
  not([0, '.rz_'], 'something else');
  not('.rx_', 'not a list');
  assert.equal(F.results([theirs, buns(), { ...back, composer: '' }]), 'Ada\t1 of 3 right\nHot Cross Buns\t1 of 3 right');
});

test('a list says whose a tune is where there’s more than one with its title', () => {
  const [a, b, c, d, e] = ['Ada', 'Ben', '', 'Cy', ''].map((composer, k) => Object.assign(buns({ title: k < 3 ? 'Buns' : k < 4 ? 'Other' : '' }), { composer }));
  const says = F.abouts([a, b, c, d, e, buns({ title: '' })]);
  assert.deepEqual([a, b, c, d, e].map(says), ['Ada · C major, 4/4', 'Ben · C major, 4/4', 'C major, 4/4', 'C major, 4/4', 'C major, 4/4']);
});

/* ---- The page ---- */

const at = station();
async function opened(tune, hear, more = {}, opts) {
  const task = { ...K.taskFor(tune, 0, { hear }), ...more }, p = await at.page(opts);
  await p.goto(`${at.mock.base}/notation/#t=${await pack(K.sized(tune, task), task)}`);
  await p.waitForSelector('.ns[data-drawn]');
  return p;
}
const saved = async (p) => { await p.waitForTimeout(600); return p.evaluate(async () => { const s = (await import('/notation/store.js')).store('mwm-tunes'); return (await s.all())[0]?.tune; }); };
const said = (p) => p.locator('.ns-status').innerText();
const ears = (p) => p.locator('.ns-ears button').allInnerTexts();
/* How the measures are marked: what's under each, a * for one that's right. */
const marked = async (p) => { await settled(p); return p.locator('.ns-found div').evaluateAll((l) => l.map((x) => (x.className === 'right' ? '*' : '') + x.textContent)); };

test('Kyle makes one in Share: what they write down, and which measures they’re shown; what the tune takes can’t be taken away', async () => {
  const p = await at.fresh();
  await p.selectOption('[aria-label="Key"]', 'C major');
  await p.click('button:text-is("Share")');
  await p.click('button:text-is("Make an activity")');
  const box = p.locator('.ns-activity'), does = box.locator('[aria-label="What they do"]');
  await box.locator('.ns-qr svg').waitFor();
  assert.ok(await does.isHidden(), 'there’s nothing to hear yet');
  await p.keyboard.press('Escape');
  await type(p, '5 e d 6 c 5 e d 6 c 4 c c c c d d d d 5 e d 6 c');
  await p.click('button:text-is("Share")');
  await p.click('button:text-is("Make an activity")');
  await box.locator('.ns-qr svg').waitFor();
  const task = async () => { await p.waitForTimeout(150); return (await unpack((await box.locator('a').getAttribute('href')).split('#t=')[1])).task; };
  assert.equal(await does.inputValue(), '');
  await box.locator('textarea').fill('Listen first.');
  await does.selectOption('They write down what they hear');
  assert.deepEqual(await task(), { with: 'h q e', notes: ['C5', 'D5', 'E5'].map(n), size: 4, ask: 'Listen first.', hear: 'all' });
  assert.ok(await box.locator('[aria-label="What’s written"]').isHidden() && await box.locator('[aria-label="Measures"]').isHidden());
  assert.deepEqual(await box.locator('.ns-some [aria-pressed="true"]').evaluateAll((l) => l.map((b) => [b.value, b.disabled])), [['h', true], ['q', true], ['e', true]]);
  assert.ok(await box.locator('.ns-piano [aria-label="D5"]').isDisabled());
  await box.locator('.ns-piano [aria-label="G5"]').click();
  await box.locator('.ns-given button:text-is("3")').click();
  const now = await task();
  assert.deepEqual([named(now.notes), now.given], ['C5 D5 E5 G5', [2]]);
  // The eighths were only in that one.
  await box.locator('.ns-some [value="e"]').click();
  assert.equal((await task()).with, 'h q');
  await box.locator('.ns-given button:text-is("3")').click();
  assert.deepEqual([(await task()).with, (await task()).given], ['h q e', undefined]);

  await does.selectOption('They write down the rhythm they hear');
  assert.ok(await box.locator('.ns-few').isHidden());
  assert.deepEqual(await task(), { with: 'q ee h', size: 4, ask: 'Listen first.', hear: 'rhythm' });
  await does.selectOption('They write down the notes they hear');
  assert.ok(await box.locator('.ns-some').isHidden() && await box.locator('.ns-few').isVisible());
  await does.selectOption('They write their own music');
  const own = await task();
  assert.deepEqual([own.hear, own.keep, own.ask], [undefined, 'bars', 'Listen first.']);
  assert.ok(await box.locator('.ns-given').isHidden() && await box.locator('.ns-piano [aria-label="G4"]').isVisible());
  await at.done(p);
});

test('a student listens to it, or to a measure of it, and to theirs; and the page doesn’t give away what they hear', async () => {
  const p = await opened(buns(), 'all', { given: [0] });
  assert.deepEqual(await ears(p), ['Listen', 'Measure 2', 'Play mine', 'Check']);
  assert.equal(await p.locator('.vf-notehead, .vf-stavenote').evaluateAll((l) => l.length > 0), true);
  await p.click('.ns-ears button:text-is("Listen")');
  await p.waitForSelector('.ns-now:not([hidden])');
  assert.deepEqual(await ears(p), ['Stop', 'Measure 2', 'Play mine', 'Check']);
  // The band's on all of the measure, wherever in it the music is.
  const [now, given] = [await p.locator('.ns-now').boundingBox(), await p.locator('.ns-stays div').first().boundingBox()];
  assert.ok(Math.abs(now.x - given.x) < 2 && Math.abs(now.width - given.width) < 2);
  // Another button plays what it's for instead, and the same one stops it.
  await p.click('.ns-ears button:text-is("Measure 2")');
  await p.waitForFunction(() => { const x = document.querySelector('.ns-now'), y = document.querySelector('.ns-line'); return !x.hidden && x.getBoundingClientRect().left < y.getBoundingClientRect().left && x.getBoundingClientRect().right > y.getBoundingClientRect().right; });
  assert.deepEqual(await ears(p), ['Listen', 'Stop', 'Play mine', 'Check']);
  await p.click('.ns-ears button:text-is("Stop")');
  assert.deepEqual(await ears(p), ['Listen', 'Measure 2', 'Play mine', 'Check']);
  assert.ok(await p.locator('.ns-now').isHidden());
  // From the keys too: L, M and P.
  await type(p, 'l');
  assert.equal((await ears(p))[0], 'Stop');
  await type(p, 'p');
  assert.deepEqual(await ears(p), ['Listen', 'Measure 2', 'Stop', 'Check']);
  await type(p, 'Escape m');
  assert.equal((await ears(p))[1], 'Stop');
  await type(p, 'm');
  await type(p, '5 e d 6 c');
  assert.equal((await ears(p))[1], 'Measure 3', 'on to the next');
  await at.done(p);
});

test('Check marks what’s right, and what of the rest is; a mark goes when its measure’s changed', async () => {
  const p = await opened(buns(), 'all');
  await p.click('.ns-ears button:text-is("Check")');
  assert.equal(await said(p), 'Listen, then write what you hear');
  assert.deepEqual(await marked(p), []);
  await type(p, '5 e d 6 c 5 d d 6 c 5 c c d d');
  await type(p, 'Enter');
  assert.equal(await said(p), '1 of 4 measures is right');
  assert.deepEqual(await marked(p), ['*✓', 'Rhythm ✓', '']);
  await p.waitForTimeout(3600);
  assert.equal(await said(p), '1 of 4 measures is right', 'it stays till there’s a change');
  // The second is put right, and it isn't marked till they ask again.
  await type(p, 'Home ArrowRight ArrowRight ArrowRight ArrowUp');
  assert.equal(await said(p), '');
  assert.deepEqual(await marked(p), ['*✓', '']);
  await type(p, 'Enter');
  assert.deepEqual(await marked(p), ['*✓', '*✓', '']);
  assert.equal(await said(p), '2 of 4 measures are right');
  await type(p, 'ArrowRight ArrowRight ArrowRight 4 c c c c d d d d 5 e d 6 c Enter');
  assert.equal(await said(p), 'All of it is right!');
  assert.deepEqual(await marked(p), ['*✓', '*✓', '*✓', '*✓']);
  assert.deepEqual(music(await saved(p)), music(buns()));
  // It's there to go on with, answer and all, when they come back.
  await type(p, 'Backspace');
  await saved(p);
  await p.reload();
  await p.waitForSelector('.ns[data-drawn]');
  await type(p, 'Enter');
  assert.equal(await said(p), '3 of 4 measures are right');
  await at.done(p);
});

test('with its rhythm there they pick the notes, and one that’s held on is one to pick; with only its rhythm to write, there are the figures', async () => {
  const tied = make('E4:144 D4:48 C4:192 C4:192 G4:48 r:48 E4:96'); T.tie(tied, { m: 1, i: 0 });
  const p = await opened(tied, 'notes');
  assert.deepEqual(await p.locator('.ns-bars button').allInnerTexts(), ['C', 'D', 'E', 'G']);
  await type(p, 'e d c g e');
  assert.deepEqual(music(await saved(p)), music(tied), 'the tie and all');
  await type(p, 'Enter');
  assert.equal(await said(p), 'All of it is right!');
  await type(p, 'c');
  assert.match(await said(p), /^That’s the end/);
  await at.done(p);

  const q = await opened(buns(), 'rhythm');
  assert.deepEqual(await q.locator('.ns-blocks button').evaluateAll((l) => l.map((b) => b.value)), ['q', 'ee', 'h']);
  await type(q, 'q q h q h q Enter');
  assert.equal(await said(q), '1 of 4 measures is right');
  assert.deepEqual(await marked(q), ['*✓', '']);
  await q.click('.ns-ears button:text-is("Listen")');
  await q.waitForSelector('.ns-now:not([hidden])');
  await at.done(q);
});

test('what a class sends back: how much each has right, to see, to copy, and on the music till it’s changed', async () => {
  // Ada writes two of them, and sends it.
  const p = await opened(buns(), 'all', {}, { permissions: ['clipboard-read', 'clipboard-write'] });
  await p.fill('[placeholder="Your name"]', 'Ada');
  await p.press('[placeholder="Your name"]', 'Enter');
  await type(p, '5 e d 6 c 5 e d 6 e');
  await p.click('button:text-is("Share")');
  assert.match(await p.innerText('.ns-share p'), /^The link has the tune as it is now, and how much of it is right\.$/);
  await p.click('button:text-is("Copy link"):enabled');
  await p.waitForSelector('button:text-is("Copied")');
  const ada = await p.evaluate(() => navigator.clipboard.readText());
  assert.deepEqual((await unpack(ada.split('#t=')[1])).found, { is: ['right', 'rhythm', 'none', 'none'] });
  assert.equal((await saved(p)).found, undefined);
  await p.goto('about:blank');
  await p.goto(ada);
  await p.waitForSelector('.ns[data-drawn]');
  assert.deepEqual(await marked(p), ['*✓', 'Rhythm ✓']);
  assert.ok((await p.locator('.ns-by').allInnerTexts()).includes('Ada · 1 of 4 right'));
  await p.click('button:text-is("Present")');
  await p.waitForSelector('.ns-big .vf-stavenote');
  assert.equal(await p.locator('.ns-big .ns-found div').count(), 0, 'not for the whole room to see');
  assert.ok((await p.locator('.ns-big .ns-by').allInnerTexts()).includes('Ada'));
  await at.done(p);

  const ben = { ...buns(), composer: 'Ben', found: { is: ['right', 'right', 'right', 'right'] } }, q = await at.page({ permissions: ['clipboard-read', 'clipboard-write'] });
  await q.goto(at.mock.base + '/studio/notation/');
  await q.evaluate((x) => navigator.clipboard.writeText(x), `${ada}\n${at.mock.base}/notation/#t=${await pack(ben)}`);
  await q.click('button:text-is("Paste ABC or links")');
  await q.waitForSelector('.ns-pick li');
  assert.deepEqual(await q.locator('.ns-pick li small').allInnerTexts(), ['Ada · 1 of 4 right', 'Ben · 4 of 4 right']);
  await q.click('.ns-pick button:text-is("Copy results")');
  await q.waitForSelector('.ns-pick button:text-is("Copied")');
  assert.equal(await q.evaluate(() => navigator.clipboard.readText()), 'Ada\t1 of 4 right\nBen\t4 of 4 right');
  await q.click('.ns-pick button:text-is("Open all 2")');
  await q.waitForSelector('.nt-list li');
  assert.deepEqual((await q.locator('.nt-list small').allInnerTexts()).sort(), ['Ada · 1 of 4 right', 'Ben · 4 of 4 right']);
  await q.click('.nt-list a:has-text("Ada")');
  await q.waitForSelector('.ns[data-drawn]');
  assert.deepEqual(await marked(q), ['*✓', 'Rhythm ✓']);
  await type(q, 'Home ArrowUp');
  assert.deepEqual(await marked(q), [], 'it isn’t what was sent now');
  await type(q, 'Control+z');
  assert.deepEqual(await marked(q), ['*✓', 'Rhythm ✓']);
  await at.done(q);
});
