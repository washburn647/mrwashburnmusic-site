/* Notation Station's suggested chords (notation/harmony.js) and the parts written to go with a tune
   (notation/accompany.js), in Node; then in Chromium the Arrange menu, and the chords that fit a spot in the
   chord box, with keys and by touch. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import * as F from '../notation/form.js';
import * as S from '../notation/staves.js';
import { choices, harmonize, fits } from '../notation/harmony.js';
import { PARTS, accompany } from '../notation/accompany.js';
import { toText, fromText } from '../notation/link.js';
import { station, type, kept, settled, fill, music, chords, n } from './notation-page.mjs';

/** A tune as long as its notes. */
function tune(text, { pickup, ...more } = {}) {
  const t = T.newTune({ measures: 1, key: 0, ...more });
  if (pickup) T.setPickup(t, pickup);
  fill(t, text);
  while (t.measures.at(-1).ev.every(T.isRest)) t.measures.pop();
  return t;
}
const TWINKLE = 'C4:48 C4:48 G4:48 G4:48 A4:48 A4:48 G4:96 F4:48 F4:48 E4:48 E4:48 D4:48 D4:48 C4:96';
const WEASEL = 'G4:48 G4:24 A4:48 A4:24 B4:24 D5:24 B4:24 G4:72 G4:48 G4:24 A4:48 A4:24 B4:72 G4:72 G4:48 G4:24 A4:48 A4:24 B4:24 D5:24 B4:24 G4:72 E5:72 A4:48 C5:24 B4:72 G4:72';
const DRUNKEN = 'A4:48 A4:24 A4:24 A4:48 A4:24 A4:24 A4:48 D4:48 F4:48 A4:48 G4:48 G4:24 G4:24 G4:48 G4:24 G4:24 G4:48 C4:48 E4:48 G4:48 A4:48 A4:24 A4:24 A4:48 A4:24 A4:24 A4:48 B4:48 C5:48 D5:48 C5:48 A4:48 G4:48 E4:48 D4:96 D4:96';
const HUSH = 'C4:48 A4:48 A4:24 A4:24 Bb4:24 A4:24 G4:48 G4:48 r:48 C4:24 C4:24 G4:48 G4:24 G4:24 Bb4:24 A4:24 G4:24 G4:24 A4:48 F4:48 r:96';
const suggested = (t, opts) => { const u = structuredClone(t); harmonize(u, opts); return chords(u); };
/** A tune with one of the parts: [the part's staff, its music]. */
function part(t, what, opts) { const u = structuredClone(t), { at } = accompany(u, 0, what, opts); return [S.staves(u)[S.staffOf(u, at)], music(T.line(u, at)), u]; }

/* ---- Chords ---- */

test('tunes everyone knows get the chords they’re played with', () => {
  assert.deepEqual(suggested(tune(TWINKLE)), ['0C', '0F 96C', '0F 96C', '0G 96C']);
  assert.deepEqual(suggested(tune(WEASEL, { key: 1, time: [6, 8] })), ['0G 72D', '0G', '72D', '0G', '72D', '0G', '0C 72D', '0G']);
  assert.deepEqual(suggested(tune(DRUNKEN, { mode: 'dorian' })), ['0Dm', '', '0C', '', '0Dm', '', '0C', '0Dm']);
  // None in a pickup, and a seventh where the tune has it on a beat.
  assert.deepEqual(suggested(tune(HUSH, { key: -1, pickup: 48 })), ['', '0F', '0C7', '', '0F']);
});

test('a key’s chords are the few that most tunes need, then the others', () => {
  const of = (key, mode) => choices(key, mode).map((l) => l.join(' ')).join(' / ');
  assert.equal(of(2, 'major'), 'D G A / Bm Em');
  assert.equal(of(-2, 'major'), 'Bb Eb F / Gm Cm');
  assert.equal(of(1, 'minor'), 'Em Am B D / G C Bm');
  assert.equal(of(0, 'dorian'), 'Dm C G / F Am');
  assert.equal(of(2, 'mixolydian'), 'A G D E / Em Bm');
  assert.equal(of(6, 'major'), 'F# B C# / D#m G#m');
  // With the others, a tune can have those.
  const t = tune('C5:48 E5:48 G5:48 E5:48 A4:48 E5:48 C5:48 E5:48 D5:48 F5:48 A5:48 F5:48 G4:48 B4:48 D5:48 B4:48 C5:192');
  assert.deepEqual([suggested(t), suggested(t, { more: true })], [['0C', '', '0F', '0G', '0C'], ['0C', '0Am', '0Dm', '0G', '0C']]);
});

test('a section, and a second ending, begin with their chord written; there’s nothing to suggest without notes', () => {
  const t = tune('C5:48 E5:48 G5:96 E5:48 C5:48 C5:96 G4:48 B4:48 D5:96 C5:192 G4:48 B4:48 D5:96 C5:192');
  F.toggle(t, 3, 're');
  Object.assign(t.measures[3], { end: 1 });
  Object.assign(t.measures[5], { end: 2 });
  assert.deepEqual(suggested(t)[3], '0C');
  assert.deepEqual(suggested(t)[5], '0C');
  const two = tune('C5:192 C5:192 C5:192 C5:192');
  F.nameSection(two, 2, 'B');
  assert.deepEqual(suggested(two), ['0C', '', '0C', '']);
  assert.equal(harmonize(T.newTune({ measures: 4 })), false);
});

test('only the measures asked for change, going along with the chords around them, and what was held on after them still is', () => {
  const t = tune(`${TWINKLE} ${TWINKLE}`);
  T.setChord(t, { m: 0, t: 0 }, 'C');
  T.setChord(t, { m: 3, t: 0 }, 'Am');
  harmonize(t, { from: 4, to: 5 });
  assert.deepEqual(chords(t), ['0C', '', '', '0Am', '0C', '0F 96C', '0Am', '']);
});

test('what fits a spot comes best first, in one order whichever he picks, and is the key’s chords where there are no notes', () => {
  const t = tune(TWINKLE), at = { m: 1, t: 0 };
  assert.deepEqual(fits(t, at), ['F', 'Dm', 'Am', 'C']);
  for (const name of fits(t, at)) { T.setChord(t, at, name); assert.deepEqual(fits(t, at), ['F', 'Dm', 'Am', 'C'], name); }
  // On a beat between, too.
  assert.equal(fits(t, { m: 3, t: 48 })[0], 'G');
  assert.deepEqual(fits(T.newTune({ measures: 2 }), { m: 1, t: 0 }), ['D', 'G', 'A', 'Bm']);
});

/* ---- Parts ---- */

test('a bass line, a left hand, a harmony and a bordun, each on its own staff', () => {
  const t = tune(TWINKLE);
  harmonize(t);
  const [bass, low] = part(t, 'bass'), [left, chord] = part(t, 'left'), [above, over] = part(t, 'above'), [, under] = part(t, 'below'), [bordun, both] = part(t, 'bordun'), [, turns] = part(t, 'broken');
  assert.deepEqual([[bass.name, bass.clef], [left.brace, left.clef], [above.name, above.clef], [bordun.name, bordun.clef, bordun.sound]], [['Bass', 'bass8'], [true, 'bass'], ['Harmony', 'treble'], ['Bordun', 'treble8', 'marimba']]);
  assert.deepEqual(low, ['C2:96 G1:96', 'F1:96 C2:96', 'F1:96 C2:96', 'G1:96 C2:96'], 'where a bass sounds, an octave under where it’s written');
  assert.deepEqual(chord, ['C3+E3+G3:192', 'C3+F3+A3:96 C3+E3+G3:96', 'C3+F3+A3:96 C3+E3+G3:96', 'B2+D3+G3:96 C3+E3+G3:96']);
  assert.deepEqual(over, ['E4:48 E4:48 C5:48 C5:48', 'C5:48 C5:48 C5:96', 'A4:48 A4:48 G4:48 G4:48', 'B4:48 B4:48 E4:96']);
  assert.deepEqual(under, ['G3:48 G3:48 E4:48 E4:48', 'F4:48 F4:48 E4:96', 'C4:48 C4:48 C4:48 C4:48', 'B3:48 B3:48 G3:96']);
  assert.deepEqual([both[0], turns[0]], ['C3+G3:96 C3+G3:96', 'C3:48 G3:48 C3:48 G3:48']);
});

test('they go as the time signature does, in minor, and rest where there’s a pickup', () => {
  const six = tune(WEASEL, { key: 1, time: [6, 8] }), waltz = tune('E5:48 D5:48 C5:48 G4:96 E4:48 F4:48 A4:48 G4:48 C5:144', { time: [3, 4] }), minor = tune('E4:48 C5:48 C5:48 B4:48 B4:48 C5:48 A4:96 E4:48 E4:48 G#4:48 G#4:48 G#4:48 A4:144', { mode: 'minor', pickup: 48 });
  assert.deepEqual([part(six, 'bass')[1][0], part(six, 'left')[1][0], part(six, 'broken')[1][0]], ['G1:72 D2:72', 'G3+B3+D4:72 F#3+A3+D4:72', 'G3:72 D4:72']);
  assert.deepEqual([part(waltz, 'bass')[1].slice(0, 2), part(waltz, 'broken')[1][0]], [['C2:144', 'G1:144'], 'C3:48 G3:48 G3:48']);
  assert.deepEqual(part(minor, 'bass')[1], ['r:48', 'A1:96 E1:96', 'A1:96 E1:96', 'E1:96 B1:96', 'A1:192']);
  assert.deepEqual(part(minor, 'below')[1].slice(3), ['B3:48 E4:48 E4:48 E4:48', 'C4:144 r:48']);
  // Without chords of his, a bass line has them written, and a harmony doesn't.
  assert.deepEqual([chords(part(minor, 'bass')[2])[1], chords(part(minor, 'below')[2]).join('')], ['0Am 96E', '']);
});

test('every part of every tune here fills its measures, stays on its staff, and comes back from a link', () => {
  const all = [tune(TWINKLE), tune(WEASEL, { key: 1, time: [6, 8] }), tune(DRUNKEN, { mode: 'dorian' }), tune(HUSH, { key: -1, pickup: 48 }), tune('G4:36 A4:12 B4:72 D5:24 G4:96 F#4:144 A4:12 B4:12 G4:24 G4:192', { key: 1 })];
  const crooked = tune(TWINKLE), three = tune(TWINKLE);
  T.setTime(crooked, [3, 4], 2);
  // A chord on the second note of a triplet.
  T.triplet(three, { m: 0, i: 1 }, 24);
  T.write(three, { m: 0, i: 2 }, { ...T.valueOf(24), p: [n('D4')] });
  T.setChord(three, { m: 0, t: 0 }, 'C');
  T.setChord(three, { m: 0, t: 64 }, 'G');
  assert.equal(part(three, 'bass')[1][0], 'C2:48 G1:48 D2:96');
  for (const t of [...all, crooked, three]) {
    for (const what of Object.keys(PARTS)) {
      const u = structuredClone(t), { at } = accompany(u, 0, what), L = T.line(u, at);
      L.measures.forEach((M, m) => assert.equal(Math.round(M.ev.reduce((sum, e) => sum + e.len, 0)), T.cap(u, m), `${what} ${m} ${music(L)[m]}`));
      assert.ok(L.measures.every((M) => M.ev.every((e) => e.p.every((x) => T.within(L, x.n)))), what);
      const back = fromText(toText(u));
      assert.deepEqual(music(T.line(back.tune || back, at)), music(L), what);
    }
  }
});

test('one asked for again goes over the one there was; from a part, it’s for the tune it goes with', () => {
  const t = tune(TWINKLE);
  assert.deepEqual(accompany(t, 0, 'above'), { at: 1, added: true, over: false });
  assert.deepEqual(accompany(t, 1, 'below'), { at: 1, added: false, over: true });
  assert.equal(music(T.line(t, 1))[0], 'G3:48 G3:48 E4:48 E4:48');
  // A left hand goes under the staff it's for, and a harmony under both.
  assert.deepEqual(accompany(t, 0, 'left'), { at: 1, added: true, over: false });
  assert.deepEqual(accompany(t, 1, 'bass').at, 3);
  assert.deepEqual(S.staves(t).map((s) => [s.name, s.brace]), [['', false], ['', true], ['Harmony', false], ['Bass', false]]);
  // Only some measures.
  T.setChord(t, { m: 0, t: 0 }, 'Am');
  accompany(t, 0, 'bass', { from: 0, to: 0 });
  assert.deepEqual(music(T.line(t, 3)).slice(0, 2), ['A1:96 E1:96', 'F1:96 C2:96']);
  // On a bass staff of his in the other bass clef, it's as high as that is.
  T.setClef(t, 'bass', 3);
  accompany(t, 0, 'bass');
  assert.equal(music(T.line(t, 3))[1], 'F2:96 C3:96');
  assert.equal(accompany(T.newTune({ measures: 2 }), 0, 'bass'), null);
  for (let k = S.staves(t).length; k < S.MOST; k++) S.addStaff(t, 0);
  assert.equal(accompany(t, 0, 'bordun'), 0);
});

test('chords suggested again go by the tune, not by the parts made from the first ones', () => {
  const t = tune(TWINKLE), first = suggested(t, { more: true });
  harmonize(t);
  T.setChord(t, { m: 0, t: 0 }, 'Am');
  for (const what of ['left', 'bass', 'above', 'bordun']) accompany(t, 0, what);
  assert.deepEqual(suggested(t, { more: true }), first);
  // A left hand of his own says which they are.
  const own = tune('C5:192 C5:192 D5:192 C5:192');
  S.addStaff(own, 0, { clef: 'bass', brace: true });
  fill(T.line(own, 1), 'C3:96 E3:96 F2:96 A2:96 G2:96 B2:96 C3:192');
  assert.deepEqual(suggested(own).slice(0, 4), ['0C', '0F', '0G', '0C']);
});

/* ---- On the page ---- */

const web = station(), { page, fresh, done } = web;
const where = (p) => p.evaluate(() => { const { line, at } = document.querySelector('.ns').dataset; return `${line}: ${at}`; });
const arrange = async (p, name) => { await p.click('summary:text-is("Arrange")'); await p.click(`.ns-menu button:text-is("${name}")`); await settled(p); };
const said = (p) => p.textContent('.ns-status');
const staffs = async (p) => S.staves(await kept(p)).map((s) => s.name || (s.brace ? 'left hand' : 'tune')).join(', ');
const LINE = '5 D D A A B B 6 A 5 G G F F E E 6 D';

test('the Arrange menu writes chords for a tune, or goes on from where his stop, and each undoes in one', async () => {
  const p = await fresh({ viewport: { width: 1280, height: 900 } });
  await arrange(p, 'Bass line');
  assert.equal(await said(p), 'Write some notes first');
  await type(p, LINE);
  await arrange(p, 'Suggest D, G and A');
  assert.equal(await p.locator('.ns-menu[open]').count(), 0);
  assert.deepEqual(chords(await kept(p)).slice(0, 4), ['0D', '0G 96D', '0G 96D', '0A 96D']);
  assert.equal(await said(p), '');
  await arrange(p, 'Suggest D, G and A');
  assert.equal(await said(p), 'Those fit best already');
  // His own chord in the way is worth a word; and he can have it back.
  await type(p, 'Home k');
  await p.keyboard.type('Bm');
  await type(p, 'Enter');
  await arrange(p, 'Suggest D, G and A');
  assert.equal(await said(p), 'Undo brings back what was there');
  await type(p, 'Control+z');
  assert.equal(chords(await kept(p))[0], '0Bm');
  await arrange(p, 'Take out the chords');
  assert.equal(chords(await kept(p)).join(''), '');
  // His first few, then the rest.
  await type(p, 'End ' + LINE + ' Home k');
  await p.keyboard.type('Bm');
  await type(p, 'Enter');
  await type(p, 'Shift+K');
  assert.deepEqual(chords(await kept(p)).slice(0, 4), ['0Bm', '0G 96D', '0G 96D', '0A 96D']);
  // Only what he selects.
  await arrange(p, 'Take out the chords');
  await type(p, 'Home Control+ArrowRight Shift+Control+ArrowRight Shift+K');
  assert.deepEqual(chords(await kept(p)).slice(0, 4), ['', '0G 96D', '', '']);
  await done(p);
});

test('a part goes in under the tune; he stays where he was; one asked for again goes over it', async () => {
  const p = await fresh({ viewport: { width: 1280, height: 900 } });
  await type(p, LINE + ' Home');
  await arrange(p, 'Harmony below');
  assert.deepEqual([await staffs(p), await where(p)], ['tune, Harmony', '0: 0,0']);
  assert.equal(chords(await kept(p)).join(''), '');
  await type(p, 'Alt+ArrowDown');
  await arrange(p, 'Left hand');
  assert.deepEqual([await staffs(p), await where(p)], ['tune, left hand, Harmony', '2: 0,0'], 'still on the harmony');
  assert.deepEqual(chords(await kept(p)).slice(0, 2), ['0D', '0G 96D']);
  await arrange(p, 'Harmony above');
  assert.deepEqual([await staffs(p), music(T.line(await kept(p), 2))[0], await said(p)], ['tune, left hand, Harmony', 'F#5:48 F#5:48 D5:48 D5:48', '']);
  // Something he changed in it comes back with Undo.
  await type(p, 'ArrowUp');
  await arrange(p, 'Harmony below');
  assert.equal(await said(p), 'Undo brings back what was there');
  await type(p, 'Control+z');
  assert.equal(music(T.line(await kept(p), 2))[0], 'G5:48 F#5:48 D5:48 D5:48');
  await type(p, 'Control+z Control+z Control+z');
  assert.equal(await staffs(p), 'tune, Harmony');
  // Together, they're heard.
  await arrange(p, 'Broken bordun');
  await p.click('.ns-play');
  await p.waitForSelector('.ns-now:not([hidden])');
  await p.keyboard.press('Escape');
  await p.waitForSelector('.ns-play:text-is("Play")');
  await done(p);
  // Rhythms have nothing to arrange.
  const q = await page();
  await q.goto(web.mock.base + '/studio/notation/');
  await q.click('button:text-is("New rhythm")');
  await q.waitForSelector('.ns[data-drawn]');
  assert.equal(await q.isVisible('summary:text-is("Arrange")'), false);
  await done(q);
});

test('the chord box has what fits there: a click writes it, plays the measure and leaves the box for another', async () => {
  const p = await fresh({ viewport: { width: 1280, height: 900 } }), some = () => p.$$eval('.ns-fits button', (l) => l.map((b) => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')));
  await type(p, LINE + ' Home Control+ArrowRight k');
  assert.deepEqual(await some(), ['G', 'Em', 'Bm', 'D']);
  await p.click('.ns-fits button:text-is("Em")');
  await p.waitForSelector('.ns-now:not([hidden])');
  assert.deepEqual([await some(), await p.inputValue('.ns-box input'), await p.evaluate(() => document.activeElement.getAttribute('aria-label'))], [['G', 'Em*', 'Bm', 'D'], 'Em', 'Chord']);
  await p.click('.ns-fits button:text-is("G")');
  await type(p, 'Tab');
  await p.click('.ns-fits button >> nth=0');
  await type(p, 'Enter');
  assert.equal(await p.locator('.ns-box').count(), 0);
  const got = chords(await kept(p));
  assert.deepEqual([got[0], got[1], got[2]], ['', '0G', '0G']);
  // Flats and sharps are shown as they're written in music.
  await p.selectOption('[aria-label="Key"]', { label: 'E♭ major' });
  await type(p, 'End k');
  assert.deepEqual((await some()).slice(0, 3), ['E♭', 'A♭', 'B♭']);
  await done(p);
});

test('on an iPad the keyboard stays away: chords are taps, till he taps the field or types', async () => {
  const p = await fresh({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true });
  const typing = () => p.evaluate(() => document.activeElement.matches('.ns-box input')), chord = '.ns-tools button:text-is("Chord")';
  await type(p, LINE + ' Home');
  await p.tap(chord);
  assert.equal(await typing(), false);
  await p.tap('.ns-fits button:text-is("D")');
  await p.tap('.ns-box [aria-label="Next measure"]');
  await p.tap('.ns-fits button:text-is("Em")');
  assert.equal(await typing(), false);
  // Elsewhere, it's done.
  await p.tap('[data-id="dot"]');
  assert.equal(await p.locator('.ns-box').count(), 0);
  assert.deepEqual(chords(await kept(p)).slice(0, 2), ['0D', '0Em']);
  // The field is for any other.
  await p.tap(chord);
  await p.tap('.ns-box input');
  await p.waitForFunction(() => { const i = document.querySelector('.ns-box input'); return i.selectionStart === 0 && i.selectionEnd === i.value.length && i.value; });
  await p.keyboard.type('F#m7');
  await type(p, 'Enter');
  assert.equal(chords(await kept(p))[0], '0F#m7');
  // A keyboard that's joined to it types there without a tap; what's for the tune still is.
  await p.tap(chord);
  await p.keyboard.type('Bm');
  await type(p, 'Tab');
  assert.equal(await typing(), true);
  await type(p, 'Escape');
  await p.tap(chord);
  await type(p, 'Control+z');
  assert.equal(await p.locator('.ns-box').count(), 0);
  assert.equal(chords(await kept(p))[0], '0F#m7');
  await done(p);
});

test('stopped before its sounds are in, a tune doesn’t begin', async () => {
  const p = await fresh();
  await type(p, LINE);
  await p.evaluate(() => { window.begun = 0; const { start } = AudioBufferSourceNode.prototype; AudioBufferSourceNode.prototype.start = function (...a) { window.begun++; return start.apply(this, a); }; });
  await p.waitForTimeout(400);
  await p.route('**/assets/sounds/**', async (r) => { await new Promise((ok) => setTimeout(ok, 300)); await r.continue(); });
  await p.evaluate(() => { window.begun = 0; });
  await p.click('.ns-play');
  assert.equal(await p.textContent('.ns-play'), 'Stop');
  await p.click('.ns-play');
  assert.equal(await p.textContent('.ns-play'), 'Play');
  await p.waitForTimeout(900);
  assert.deepEqual([await p.isVisible('.ns-now'), await p.textContent('.ns-play')], [false, 'Play']);
  await done(p);
});
