/* Playing music in to Notation Station, along with a click (notation/dictation.js, notation/playin.js): what
   he plays is written as he meant it, though nobody plays exactly on the beat; and the row, the pad and
   the keys he does it with. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import { written } from '../notation/dictation.js';
import { station, music, fill, n, type, kept, settled } from './notation-page.mjs';

const web = station();
/* Notes played: 'B4 0 48' is one that starts at 0 and is held for 48 ticks. */
const play = (text, change = (x) => x) => text.split(', ').map((x) => { const [name, on, len] = x.split(' '); return change({ on: Number(on), off: Number(on) + Number(len), p: name.split('+').map(n) }); });
/* What's written of it, in a tune of its own, as notation-page.mjs says music. */
function got(played, { tune = {}, ...more } = {}) {
  const t = T.newTune({ key: 0, measures: 2, tempo: 100, ...tune }), w = written(played, t, 0, more);
  if (!w) return null;
  if (more.from) T.write(t, { m: 0, i: 0 }, { ...T.valueOf(more.from), p: [] });
  T.takeDown(t, { m: 0, i: T.indexAt(t.measures[0], more.from || 0) }, w.ev);
  return Object.assign(w, { says: music(t).filter((x, m) => !T.silent(t.measures[m].ev)).join(' | ') });
}

test('played as it’s written, it’s written so: rests where he lets go, ties over the middle and the barline', () => {
  const rhythm = (text, more) => got(play(text.split(' ').map((x) => `B4 ${x.replace('-', ' ')}`).join(', ')), more).says.replaceAll('B4:', '');
  assert.equal(rhythm('0-40 48-20 72-20 96-90'), '48 24 24 96');
  assert.equal(rhythm('0-60 72-20 96-90'), '72 24 96', 'a dotted quarter');
  assert.equal(rhythm('0-10 96-10'), '48 r:48 48 r:48', 'a quick tap is a beat, and then there’s a rest');
  assert.equal(rhythm('0-90 96-10'), '96 48 r:48', 'one that’s held is longer');
  assert.equal(rhythm('0-40 48-20 72-40 120-20 144-40'), '48 24 24~ 24 24 48');
  assert.equal(rhythm('144-90 240-40'), 'r:96 r:48 48~ | 48 48 r:96');
  assert.equal(rhythm('0-12 12-12 24-24 48-36 84-12 96-12 108-24 132-12 144-40'), '12 12 24 36 12 12 24 12 48');
  assert.equal(rhythm('0-16 16-16 32-16 48-40 96-90'), '163 163 163 48 96', 'a triplet');
  assert.equal(rhythm('24-20 48-40'), 'r:24 24 48 r:96');
  assert.equal(rhythm('0-48 48-24 72-36 108-12 120-24', { tune: { time: [6, 8], tempo: 70 } }), '48 24 36 12 24');
  assert.equal(rhythm('0-40 48-20 72-20 96-40', { tune: { time: [3, 4] } }), '48 24 24 48');
  assert.equal(rhythm('0-700'), '192~ | 192~ | 192~ | 144 r:48', 'held for as long as it is');
  assert.equal(got([]), null);
});

test('a bit off the beat, or always late; two at once; swung; and where he began and has to stop', () => {
  const tune = 'D5 0 40, B4 48 20, A4 72 20, F4 96 90, D5 192 40, B4 240 40, A4 288 90', says = 'D5:48 B4:24 A4:24 F4:96 | D5:48 B4:48 A4:96';
  const shaky = [2, -3, 1, 3, -2, 2, -1];
  assert.equal(got(play(tune).map((x, k) => ({ ...x, on: x.on + shaky[k] }))).says, says);
  // By a hundred milliseconds, as the sound of a speaker without a wire might be.
  assert.equal(got(play(tune, (x) => ({ ...x, on: x.on + 8, off: x.off + 8 }))).says, says);
  assert.equal(got(play(tune, (x) => ({ ...x, on: x.on - 4, off: x.off - 4 }))).says, says);
  assert.equal(got(play('F4 0 90, A4 2 88, D5 96 90, D5 98 10')).says, 'F4+A4:96 D5:96', 'and a tap that bounced is one');
  assert.equal(got(play('E4 0 90, Eb4 1 90, G4 96 90')).says, 'D#4+E4:96 G4:96', 'two keys next to each other, each on its own line');
  const swung = got(play('D5 0 30, B4 32 14, A4 48 30, B4 80 14, D5 96 30, E5 128 14, D5 144 40'));
  assert.deepEqual([swung.says, swung.swung], ['D5:24 B4:24 A4:24 B4:24 D5:24 E5:24 D5:48', true]);
  assert.equal(got(play('D5 0 30, B4 32 14, A4 48 30, B4 80 14, D5 96 90'), { can: { threes: true } }).says, 'D5:323 B4:163 A4:323 B4:163 D5:96', 'unless he says they’re triplets');
  assert.equal(got(play('D5 0 30, B4 34 10, A4 48 90'), { can: { fine: false, threes: false } }).says, 'D5:24 B4:24 A4:96 r:48');
  // From the third beat; the clicks he tapped along with before it don't count, nor what comes after the end.
  assert.equal(got(play('B4 0 10, B4 48 10, D5 96 40, B4 144 40, A4 191 40'), { from: 96, to: 192 }).says, 'r:96 D5:48 B4:48');
  const strings = written([{ on: 0, off: 40, p: [n('E4'), n('C4')], str: [4, 5] }], T.newTune(), 0).ev[0];
  assert.deepEqual([strings.p.map((x) => x.n), strings.str], [[28, 30], [5, 4]], 'the strings go with their pitches, from the lowest');
});

test('people are unsteady: easy rhythms come out right all the same', () => {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, off = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
  let right = 0;
  for (let k = 0; k < 40; k++) {
    const want = Array.from({ length: 8 }, () => (rnd() < 0.5 ? [48] : [24, 24])).flat(), late = 30 * off();
    let t = 0;
    // 35 milliseconds off, more or less, at 100 beats a minute.
    const list = want.map((len) => { const on = t; t += len; return { on: on + (late + 35 * off()) / 12.5, off: t - 6, p: [n('B4')] }; });
    right += got(list).says.replaceAll('B4:', '').replace(' | ', ' ') === want.join(' ');
  }
  assert.ok(right >= 36, `${right} of 40`);
});

/* Starts it, and waits for the first beat after the count. Then notes are sent with the times they'd have been
   played at, in beats from it (half a second each): exactly, however busy the computer is. */
async function begin(p, how) {
  await how();
  await p.waitForFunction(() => { const el = document.querySelector('.ns-beats:not(.count)'); if (el?.querySelector('.on')) window.t0 = Number(el.dataset.at); return !!window.t0; });
}
const beats = (p, list) => p.evaluate((list) => {
  const t0 = window.t0, send = (el, e, t) => { Object.defineProperty(e, 'timeStamp', { value: t0 + t * 500 }); el.dispatchEvent(e); };
  window.t0 = 0;
  list.forEach(([what, on, off], k) => {
    const el = what === ' ' || what.length === 1 ? null : what === 'pad' ? document.querySelector('.ns-pad') : document.querySelector(`.ns-foot [aria-label="${what}"]`);
    const make = (down) => (el ? new PointerEvent(down ? 'pointerdown' : 'pointerup', { bubbles: true, pointerId: 50 + k, pointerType: 'touch' }) : new KeyboardEvent(down ? 'keydown' : 'keyup', { bubbles: true, key: what, code: `K${what}` }));
    send(el || document, make(true), on);
    send(el || document, make(false), off);
  });
}, list);
const row = (p) => p.locator('.ns-take');

test('tapped in on a rhythm: a measure of counting, a pad to tap, the tools put away; and it’s one thing to undo', async () => {
  const p = await web.fresh({ viewport: { width: 1180, height: 800 }, hasTouch: true });
  await p.click('a:text("Tunes")');
  await p.click('button:text-is("New rhythm")');
  await p.waitForSelector('.ns.rhythm[data-drawn]');
  await p.selectOption('.ns-set [aria-label="Time signature"]', '2/4');
  await p.fill('.ns-set [aria-label="Tempo"]', '120'); await p.keyboard.press('Enter');
  assert.equal(await p.locator('.ns-pad').isVisible(), false);
  await begin(p, async () => {
    await p.click('button:text-is("Tap it in")');
    await p.waitForSelector('.ns-beats.count .on');
    assert.deepEqual([await p.locator('.ns-beats i').allInnerTexts(), await p.locator('.ns-tools:visible').count(), await p.locator('.ns-pad').isVisible()], [['1', '2'], 0, true]);
  });
  await beats(p, [['pad', 0, 0.4], ['pad', 1, 1.3], ['pad', 1.5, 1.8], ['pad', 2, 2.2], [' ', 3, 3.1], [' ', 3.25, 3.3], ['x', 3.5, 3.7]]);
  await row(p).locator('button:text-is("Stop")').click();
  assert.deepEqual([await p.locator('.ns-tools:visible').count() > 1, await p.locator('.ns-pad').isVisible()], [true, false]);
  const rhythm = async () => music(await kept(p)).slice(0, 2).join(' | ').replaceAll('B4:', '');
  assert.equal(await rhythm(), '48 24 24 | 48 12 12 24');
  const pressed = (name) => row(p).locator(`[aria-label="${name}"]`).getAttribute('aria-pressed');
  assert.deepEqual([await pressed('Sixteenths'), await pressed('Triplets')], ['true', 'false']);
  // Those were triplets, he says; and then that they weren't.
  await row(p).locator('[aria-label="Triplets"]').click();
  assert.equal(await rhythm(), '48 24 24 | 48 163 163 163');
  assert.deepEqual([await pressed('Sixteenths'), await pressed('Triplets')], ['false', 'true']);
  await row(p).locator('[aria-label="Sixteenths"]').click();
  await row(p).locator('[aria-label="Triplets"]').click();
  assert.equal(await rhythm(), '48 24 24 | 48 12 12 24');
  // Another go, in place of that one.
  await begin(p, () => row(p).locator('button:text-is("Try again")').click());
  await beats(p, [['pad', 0, 1.8], ['pad', 2, 2.4], ['pad', 3, 3.4]]);
  await p.keyboard.press('Escape');
  assert.equal(await rhythm(), '96 | 48 48');
  await p.keyboard.press('Control+z');
  assert.equal(await rhythm(), 'r:96 | r:96');
  assert.equal(await row(p).isVisible(), false);
  // Once he's done something else, that's that.
  await p.keyboard.press('Control+Shift+z');
  assert.equal(await row(p).isVisible(), true);
  await p.keyboard.press('q');
  assert.equal(await row(p).isVisible(), false);
  await web.done(p);
});

test('played in on the piano, or by the letters, from the note he’s on: over what was there, as far as he goes', async () => {
  const p = await web.fresh({ viewport: { width: 1180, height: 820 }, hasTouch: true });
  await p.fill('.ns-set [aria-label="Tempo"]', '120'); await p.keyboard.press('Enter');
  await p.selectOption('.ns-set [aria-label="Time signature"]', '2/4');
  await type(p, '5 g g g g a a b b');
  // From the third measure; two fingers at once for the last.
  await p.keyboard.press('Control+ArrowLeft');
  await p.keyboard.press('Control+ArrowLeft');
  await begin(p, () => p.keyboard.press('Shift+P'));
  await beats(p, [['D5', 0, 0.4], ['C5 sharp', 0.5, 0.9], ['A4', 1, 1.8], ['F4 sharp', 1.01, 1.8]]);
  await row(p).locator('button:text-is("Stop")').click();
  const now = async () => music(await kept(p)).filter((x) => x !== 'r:96');
  assert.deepEqual(await now(), ['G4:48 G4:48', 'G4:48 G4:48', 'D5:24 C#5:24 F#4+A4:48', 'B4:48 B4:48']);
  // The line's after it, and what he types next goes there.
  await type(p, 'e');
  assert.equal((await now())[3], 'E4:48 B4:48');
  // What he selected is where it stops, without being told to.
  await p.keyboard.press('Home');
  await p.keyboard.press('Shift+Control+ArrowRight');
  await begin(p, () => p.click('button:text-is("Play it in")'));
  await beats(p, [['a', 0, 0.4], ['b', 0.5, 0.9], ['c', 1, 1.4], [' ', 1.5, 1.9], ['e', 2, 2.4]]);
  await p.waitForSelector('.ns:not(.taking)');
  assert.deepEqual((await now()).slice(0, 2), ['A4:24 B4:24 C#5:24 C#5:24', 'G4:48 G4:48']);
  // Nothing played, nothing changed.
  await begin(p, () => p.keyboard.press('Shift+P'));
  await p.keyboard.press('Shift+P');
  await p.waitForSelector('.ns-status:text("Nothing was played")');
  assert.deepEqual((await now()).slice(0, 2), ['A4:24 B4:24 C#5:24 C#5:24', 'G4:48 G4:48']);
  await web.done(p);
});
