/* Notation Station: selecting part of a tune, copying it, repeating it, and moving it to another
   key. The rules in Node, then the page: with the keyboard, the mouse and a finger. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import { performance as perform } from '../notation/perform.js';
import { music, chords, n, fill, station, type, kept, settled } from './notation-page.mjs';

const at = (m, i) => ({ m, i });

test('a copy of whole measures goes over whole measures, chords and all; part of one goes on from where it’s put', () => {
  const t = T.newTune({ time: [2, 4], measures: 4, key: 0 });
  fill(t, 'C5:24 D5:24 E5:48 F5:48 G5:48 A5:48 B5:48 C6:96');
  T.setChord(t, { m: 0, t: 0 }, 'C'); T.setChord(t, { m: 1, t: 48 }, 'G7'); T.setChord(t, { m: 3, t: 0 }, 'F');
  const two = T.copy(t, at(0, 0), at(1, 1));
  assert.deepEqual(T.paste(t, at(2, 0), two), { a: at(2, 0), b: at(3, 1), next: at(4, 0) });
  assert.deepEqual(music(t), ['C5:24 D5:24 E5:48', 'F5:48 G5:48', 'C5:24 D5:24 E5:48', 'F5:48 G5:48', 'r:96']);
  assert.deepEqual(chords(t), ['0C', '48G7', '0C', '48G7', '']);
  // From the middle of a measure it's barred again, and what's before it stays.
  T.paste(t, at(3, 1), T.copy(t, at(0, 1), at(1, 0)));
  assert.deepEqual(music(t).slice(3), ['F5:48 D5:24 E5:24~', 'E5:24 F5:48 r:24']);
  // The start of a measure takes part of one too, and leaves the rest of it alone.
  T.paste(t, at(0, 0), T.copy(t, at(1, 1), at(1, 1)));
  assert.deepEqual([music(t)[0], chords(t)[0]], ['G5:48 E5:48', '0G7']);
});

test('a measure of its own length keeps it when it’s copied; a pickup and another time signature are barred again', () => {
  const t = T.newTune({ time: [4, 4], measures: 4, key: 0 });
  T.setPickup(t, 48);
  fill(t, 'G4:48 C5:96 D5:96 E5:192');
  T.resize(t, 2, 144);
  const crooked = T.copy(t, ...T.measureAt(t, 2));
  T.paste(t, at(3, 0), crooked);
  assert.equal(T.cap(t, 3), 144);
  T.paste(t, at(4, 0), T.copy(t, at(0, 0), at(0, 0)));
  assert.equal(music(t)[4], 'G4:48 r:48 r:96');
  assert.equal(T.cap(t, 4), 192);
  const waltz = T.newTune({ time: [3, 4], measures: 1, key: 0 });
  T.paste(waltz, at(0, 0), T.copy(t, ...T.measureAt(t, 1)));
  assert.deepEqual(music(waltz), ['C5:96 D5:48~', 'D5:48 r:48 r:48']);
});

test('triplets are copied whole, and a tie doesn’t reach out of a copy', () => {
  const t = T.newTune({ time: [2, 4], measures: 3, key: 0 });
  fill(t, 'C5:48 D5:48');
  T.triplet(t, at(0, 1), 24);
  T.write(t, at(0, 2), { d: 24, p: [n('E5')] });
  assert.deepEqual(T.stretch(t, at(0, 2), at(0, 2)), [at(0, 1), at(0, 3)]);
  T.paste(t, at(1, 0), T.copy(t, ...T.stretch(t, at(0, 2), at(0, 2))));
  assert.equal(music(t)[1], 'D5:163 E5:163 r:163 r:48');
  const tied = T.newTune({ time: [2, 4], measures: 3, key: 0 });
  fill(tied, 'C5:48 D5:96');
  T.paste(tied, at(2, 0), T.copy(tied, ...T.measureAt(tied, 0)));
  assert.deepEqual(music(tied), ['C5:48 D5:48~', 'D5:48 r:48', 'C5:48 D5:48', 'r:96']);
});

test('clearing leaves rests as long, and takes a whole measure’s chords with it', () => {
  const t = T.newTune({ time: [2, 4], measures: 2, key: 0 });
  fill(t, 'C5:24 D5:24 E5:48 F5:96');
  T.setChord(t, { m: 0, t: 0 }, 'C'); T.setChord(t, { m: 1, t: 0 }, 'F');
  assert.deepEqual(T.clear(t, at(0, 1), at(0, 2)), at(0, 1));
  assert.deepEqual([music(t)[0], chords(t)[0]], ['C5:24 r:24 r:48', '0C']);
  T.clear(t, ...T.measureAt(t, 1));
  assert.deepEqual([music(t)[1], chords(t)[1]], ['r:96', '']);
});

test('moving by steps stays in the key, and keeps what was raised raised', () => {
  const t = T.newTune({ time: [4, 4], measures: 1, key: 2 });
  fill(t, 'D5:48 F#5:48 G#5:48 A5:48');
  assert.equal(T.moveAll(t, at(0, 0), at(0, 3), 1), true);
  assert.equal(music(t)[0], 'E5:48 G5:48 A#5:48 B5:48');
  T.moveAll(t, at(0, 0), at(0, 3), -1);
  assert.equal(music(t)[0], 'D5:48 F#5:48 G#5:48 A5:48');
  assert.equal(T.moveAll(t, at(0, 0), at(0, 3), 14), false);
});

test('another key signature: the notes stay on their lines and read as it does; their own sharps stay', () => {
  const t = T.newTune({ time: [4, 4], measures: 1, key: 0 });
  fill(t, 'F5:48 C5:48 G#5:48 B5:48');
  T.setKey(t, 2, 'major');
  assert.equal(music(t)[0], 'F#5:48 C#5:48 G#5:48 B5:48');
  T.setKey(t, -1, 'major');
  assert.equal(music(t)[0], 'F5:48 C5:48 G#5:48 Bb5:48');
});

test('to another key: every note and chord as far, the near way unless a fiddle can’t play it', () => {
  const t = T.newTune({ time: [4, 4], measures: 1, key: 2 });
  fill(t, 'D5:48 F#5:48 G#5:48 C5:48');
  T.setChord(t, { m: 0, t: 0 }, 'D'); T.setChord(t, { m: 0, t: 96 }, 'E7/G#'); T.setChord(t, { m: 0, t: 144 }, 'Am7');
  const was = structuredClone(t);
  assert.equal(T.transpose(t, 1), true);
  assert.deepEqual([t.key, music(t)[0], chords(t)[0]], [1, 'G5:48 B5:48 C#6:48 F5:48', '0G 96A7/C# 144Dm7']);
  T.transpose(t, -3);
  assert.deepEqual([music(t)[0], chords(t)[0]], ['Eb5:48 G5:48 A5:48 Db5:48', '0Eb 96F7/A 144Bbm7']);
  T.transpose(t, 2);
  assert.deepEqual(t, was);
  // G up a fourth would go off the top of the fiddle, so it's down a fifth.
  const high = T.newTune({ time: [4, 4], measures: 1, key: 1 });
  fill(high, 'G5:96 E6:96');
  T.transpose(high, 0);
  assert.equal(music(high)[0], 'C5:96 A5:96');
});

test('a key on a piano is spelled as the tune’s key would', () => {
  const names = (key, mode) => Array.from({ length: 12 }, (_, k) => { const x = T.spell(60 + k, key, mode); assert.equal(T.midi(x), 60 + k); return 'CDEFGAB'[x.n % 7] + ({ 1: '#', '-1': 'b' }[x.a] || ''); }).join(' ');
  assert.equal(names(0), 'C C# D Eb E F F# G Ab A Bb B');
  assert.equal(names(0, 'minor'), 'C C# D Eb E F F# G G# A Bb B');
  assert.equal(names(2), 'C C# D D# E F F# G G# A Bb B');
  assert.equal(names(-3), 'C Db D Eb E F Gb G Ab A Bb Cb');
});

test('only what’s selected is played, once, and a tie at its end stops there', () => {
  const t = T.newTune({ time: [2, 4], measures: 2, key: 0 });
  fill(t, 'C5:48 D5:96 E5:48');
  t.measures[1].re = true;
  const p = perform(t, 0, [at(0, 1), at(0, 1)]);
  assert.deepEqual([p.notes.map((x) => [x.t, x.dur, x.midi]), p.length], [[[0, 1, 74]], 1]);
  assert.equal(perform(t, 0, [at(0, 0), at(1, 1)]).length, 4);
});

test('a new measure goes after a pickup, and never between the halves of a split one', () => {
  const t = T.newTune({ time: [2, 4], measures: 2, key: 0 });
  T.setPickup(t, 24);
  assert.equal(T.addMeasure(t, 0), 1);
  fill(t, 'C5:48 D5:48', at(2, 0));
  T.split(t, at(2, 1));
  assert.equal(T.addMeasure(t, 3), 4);
  assert.deepEqual(music(t), ['r:24', 'r:96', 'C5:48', 'D5:48', 'r:96', 'r:96']);
});

/* ---- In the browser ---- */

const { fresh, done } = station();
const selected = (p) => p.getAttribute('.ns', 'data-sel');
const says = (p) => p.textContent('.ns-status');
const DESK = { viewport: { width: 1280, height: 900 } };

test('R writes the measure he just finished again, and again; in the middle of one, his last note', async () => {
  const p = await fresh(DESK);
  await type(p, 'r');
  assert.equal(await says(p), 'Nothing to repeat yet');
  await type(p, '5 d f a 4 d e r r 6 g r');
  assert.deepEqual(music(await kept(p)).slice(0, 5), ['D5:48 F#5:48 A5:48 D6:24 E6:24', 'D5:48 F#5:48 A5:48 D6:24 E6:24', 'D5:48 F#5:48 A5:48 D6:24 E6:24', 'G6:96 G6:96', 'r:192']);
  await type(p, 'Control+z Control+z 5 g . r');               // a dotted one stays dotted
  assert.deepEqual(music(await kept(p)).slice(3, 4), ['G6:72 G6:72 r:48']);
  // Of what he picked: right after it, over what's there; and from there on again.
  await type(p, 'Home ArrowRight r r');
  assert.equal(music(await kept(p))[0], 'D5:48 F#5:48 F#5:48 F#5:48');
  await done(p);
});

test('the keyboard selects by the note and the measure; copy, cut, paste, clear, move and play what’s selected', async () => {
  const p = await fresh(DESK);
  await type(p, '5 d f a d 4 g f e d 5 c d');
  await type(p, 'Shift+ArrowLeft');                          // the note just written, then the one before
  assert.equal(await selected(p), '1,5 1,5');
  await type(p, 'Shift+ArrowLeft Shift+ArrowLeft Shift+ArrowRight');
  assert.equal(await selected(p), '1,4 1,5');
  await type(p, 'Control+Shift+ArrowLeft Control+Shift+ArrowLeft');
  assert.equal(await selected(p), '0,0 1,5');
  await type(p, 'Control+c End Control+v');
  const two = ['D5:48 F#5:48 A5:48 D6:48', 'G6:24 F#6:24 E6:24 D6:24 C#6:48 D6:48'];
  assert.deepEqual(music(await kept(p)).slice(0, 5), [...two, ...two, 'r:192']);
  // Everything, up a step and back; and the arrows let go at either end.
  await type(p, 'Control+a ArrowUp');
  assert.equal(await selected(p), '0,0 3,5');
  assert.equal(music(await kept(p))[3], 'A6:24 G6:24 F#6:24 E6:24 D6:48 E6:48');
  await type(p, 'ArrowDown ArrowLeft');
  assert.deepEqual([await selected(p), await p.getAttribute('.ns', 'data-at')], ['', '0,0']);
  assert.deepEqual(music(await kept(p)).slice(2, 4), two);
  // From a picked note on; what's cut leaves rests, and goes in where he pastes it.
  await type(p, 'Shift+ArrowRight Control+x');
  assert.equal(music(await kept(p))[0], 'r:96 A5:48 D6:48');
  await type(p, 'Control+z');
  assert.equal(await selected(p), '0,0 0,1');
  await type(p, 'Control+ArrowRight Control+ArrowRight ArrowRight ArrowRight Control+v');
  assert.equal(music(await kept(p))[2], 'D5:48 F#5:48 D5:48 F#5:48');
  // A letter goes where it starts; what only one note can do says so.
  await type(p, 'Control+a t');
  assert.equal(await says(p), 'Pick one note for that');
  await type(p, 'Backspace');
  assert.ok((await kept(p)).measures.every(T.isBlank));
  await type(p, 'Control+z Shift+Home Escape Shift+End 5 e');
  assert.equal(music(await kept(p))[0], 'E5:48 F#5:48 A5:48 D6:48');
  await type(p, 'Home Shift+ArrowRight p');
  await p.waitForSelector('.ns-now:not([hidden])');
  await p.waitForFunction(() => document.querySelector('.ns-play').textContent === 'Play', null, { timeout: 5000 });
  await done(p);
});

test('what’s copied in one tune goes into another', async () => {
  const p = await fresh(DESK);
  await type(p, '5 d f a d Control+Shift+ArrowLeft Control+c');
  await p.click('a:text-is("‹ Tunes")');
  await p.click('button:text-is("New tune")');
  await p.waitForSelector('.ns[data-drawn]');
  await p.click('[data-id="paste"]');
  await type(p, '4 g');
  assert.deepEqual(music(await kept(p)).slice(0, 2), ['D5:48 F#5:48 A5:48 D6:48', 'G6:24 r:24 r:48 r:96']);
  await done(p);
});

/* The middle of a notehead (or rest) on the page, by its place among all there are. */
const head = (p, k) => p.evaluate((k2) => { const el = document.querySelectorAll('.ns-paper .vf-stavenote')[k2]; const r = (el.querySelector('.vf-notehead') || el).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, k);

test('the mouse selects along the notes, with Shift, and by the measure; its buttons act on that', async () => {
  const p = await fresh(DESK);
  await type(p, '5 d f a d e c a e f d f a');
  await settled(p);
  const [a, b, c] = [await head(p, 1), await head(p, 6), await head(p, 9)];
  await p.mouse.move(a.x, a.y);
  await p.mouse.down();
  await p.mouse.move(a.x + 20, a.y + 6);
  await p.mouse.move(b.x, b.y + 30, { steps: 4 });
  assert.equal(await p.locator('.ns-callout').isVisible(), false);
  await p.mouse.up();
  assert.equal(await selected(p), '0,1 1,2');
  assert.equal(music(await kept(p))[0], 'D5:48 F#5:48 A5:48 D6:48', 'going along the music moves no note');
  await p.keyboard.down('Shift');
  await p.mouse.click(c.x, c.y);
  await p.keyboard.up('Shift');
  assert.equal(await selected(p), '0,1 2,1');
  // Twice is the measure; Repeat puts it after itself.
  await p.waitForTimeout(450);
  await p.mouse.dblclick(b.x, b.y);
  assert.equal(await selected(p), '1,0 1,3');
  await p.click('.ns-callout button:text-is("Repeat")');
  assert.deepEqual(music(await kept(p)).slice(0, 4), ['D5:48 F#5:48 A5:48 D6:48', 'E6:48 C#6:48 A5:48 E5:48', 'E6:48 C#6:48 A5:48 E5:48', 'r:192']);
  await settled(p);
  // On an empty measure too, without leaving a note there; and the Measure menu acts on it.
  const e = await head(p, 12);
  await p.mouse.dblclick(e.x, e.y + 4);
  assert.equal(await selected(p), '3,0 3,0');
  assert.equal(music(await kept(p))[3], 'r:192');
  await p.click('summary:text-is("Measure")');
  await p.click('button:text-is("Add before")');
  await type(p, '7 g');
  assert.deepEqual(music(await kept(p)).slice(2, 5), ['E6:48 C#6:48 A5:48 E5:48', 'G5:192', 'r:192']);
  // A press on the note he's on adds one to it.
  await settled(p);
  await type(p, 'Home');
  const d = await head(p, 0);
  await p.keyboard.down('Shift');
  await p.mouse.click(d.x, d.y - 10);
  await p.keyboard.up('Shift');
  assert.equal(music(await kept(p))[0].split(' ')[0], 'D5+F#5:48');
  await done(p);
});

test('a finger selects along the notes, held down by the measure, and the grips change it', async () => {
  const p = await fresh({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true });
  await type(p, '5 d f a d e c a e f d f a');
  await settled(p);
  const cdp = await p.context().newCDPSession(p);
  const touch = (kind, x, y) => cdp.send('Input.dispatchTouchEvent', { type: kind, touchPoints: x === undefined ? [] : [{ x, y }] });
  const [a, b] = [await head(p, 1), await head(p, 5)];
  await touch('touchStart', a.x, a.y);
  await touch('touchMove', a.x + 30, a.y + 4);
  await touch('touchMove', b.x, b.y + 20);
  await touch('touchEnd');
  assert.equal(await selected(p), '0,1 1,1');
  // The grip at its end, back over two notes.
  const grip = await p.locator('.ns-grip.b').boundingBox(), g = { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2 }, to = await head(p, 3);
  await touch('touchStart', g.x, g.y);
  await touch('touchMove', g.x - 20, g.y);
  await touch('touchMove', g.x + to.x - b.x, g.y);
  await touch('touchEnd');
  assert.equal(await selected(p), '0,1 0,3');
  await p.tap('.ns-callout button:text-is("Copy")');
  assert.equal(await p.locator('.ns-callout').isVisible(), false);
  // Held down on the third measure, then on to the fourth.
  const [c, e] = [await head(p, 9), await head(p, 12)];
  await touch('touchStart', c.x, c.y);
  await p.waitForSelector('.ns[data-sel="2,0 2,3"]', { state: 'attached' });
  await touch('touchMove', e.x, e.y);
  await touch('touchEnd');
  assert.equal(await selected(p), '2,0 3,0');
  await p.tap('.ns-callout button:text-is("Paste")');
  assert.equal(music(await kept(p))[2], 'F#5:48 A5:48 D6:48 A5:48');
  // A tap still picks a note, and going down the page over the music scrolls it.
  await p.touchscreen.tap(a.x, a.y);
  assert.deepEqual([await selected(p), await p.getAttribute('.ns', 'data-at')], ['', '0,1']);
  assert.equal(music(await kept(p))[0], 'D5:48 F#5:48 A5:48 D6:48');
  await done(p);
});

test('Transpose moves the tune to another key or octave, and Key changes only the signature', async () => {
  const p = await fresh(DESK);
  await type(p, '5 d f a d Home k');
  await p.keyboard.type('D');
  await p.keyboard.press('Enter');
  await p.click('summary:text-is("Transpose")');
  assert.equal(await p.getAttribute('[aria-label="To D major"]', 'aria-pressed'), 'true');
  await p.click('[aria-label="To A major"]');
  let t = await kept(p);
  assert.deepEqual([t.key, music(t)[0], chords(t)[0]], [3, 'A4:48 C#5:48 E5:48 A5:48', '0A']);
  assert.equal(await p.inputValue('[aria-label="Key"]'), '3 major');
  await p.selectOption('[aria-label="Key"]', '1 mixolydian');
  t = await kept(p);
  assert.deepEqual([t.mode, music(t)[0]], ['mixolydian', 'A4:48 C5:48 E5:48 A5:48']);
  await p.click('summary:text-is("Transpose")');
  assert.equal(await p.locator('.ns-keys').innerText().then((x) => x.split(/\s+/).join(' ')), 'C D♭ D E♭ E F F♯ G A♭ A B♭ B');
  await p.click('button:text-is("Up an octave")');
  assert.equal(music(await kept(p))[0], 'A5:48 C6:48 E6:48 A6:48');
  await p.click('summary:text-is("Transpose")');
  await p.click('button:text-is("Up an octave")');
  assert.equal(await says(p), 'That goes too high or too low');
  await type(p, 'Home Shift+ArrowRight');                   // only what's selected
  await p.click('summary:text-is("Transpose")');
  await p.click('button:text-is("Down an octave")');
  assert.equal(music(await kept(p))[0], 'A4:48 C5:48 E6:48 A6:48');
  await done(p);
});
