/* Notation Station's rounds (notation/round.js): when each voice comes in and what goes along with them, in Node;
   then in Chromium choosing one in the Sound menu, the numbers where they come in, and the bands as it plays, in
   the editor and in a shared tune. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import * as F from '../notation/form.js';
import * as S from '../notation/staves.js';
import { mark } from '../notation/marks.js';
import { apartIn, best, entries } from '../notation/round.js';
import { performance as perform } from '../notation/perform.js';
import { toText, fromText, pack } from '../notation/link.js';
import { toXML } from '../notation/xml.js';
import { station, type, kept, settled, printed, fill } from './notation-page.mjs';

/** A tune as long as its notes; round: [voices, measures apart, times through]. */
function tune(text, { pickup, round, ...more } = {}) {
  const t = T.newTune({ measures: 1, key: 0, ...more });
  if (pickup) T.setPickup(t, pickup);
  fill(t, text);
  while (t.measures.at(-1).ev.every(T.isRest)) t.measures.pop();
  if (round) t.round = { n: round[0], by: round[1], times: round[2] };
  return t;
}
const twice = (s) => `${s} ${s}`;
const FRERE = [twice('C4:48 D4:48 E4:48 C4:48'), twice('E4:48 F4:48 G4:96'), twice('G4:24 A4:24 G4:24 F4:24 E4:48 C4:48'), twice('C4:48 G3:48 C4:96')].join(' ');
const ROW = 'C4:72 C4:72 C4:48 D4:24 E4:72 E4:48 D4:24 E4:48 F4:24 G4:144 C5:24 C5:24 C5:24 G4:24 G4:24 G4:24 E4:24 E4:24 E4:24 C4:24 C4:24 C4:24 G4:48 F4:24 E4:48 D4:24 C4:144';
const MICE = [twice('E4:72 D4:72 C4:144'), 'G4:72 F4:48 F4:24 E4:144 G4:72 F4:48 F4:24 E4:72 r:48 G4:24 C5:48 C5:24 B4:24 A4:24 B4:24 C5:48 G4:24 G4:48 G4:24 C5:24 C5:24 C5:24 B4:24 A4:24 B4:24 C5:48 G4:24 G4:48 G4:24 C5:48 C5:24 B4:24 A4:24 B4:24 C5:24 G4:24 G4:24 G4:48 F4:24 E4:72 D4:72 C4:144'].join(' ');
const TALLIS = 'G4:48 G4:48 F#4:48 G4:48 G4:48 A4:48 A4:48 B4:48 G4:48 C5:48 C5:48 B4:48 B4:48 A4:48 A4:48 G4:48 D4:48 E4:48 F#4:48 G4:48 G4:48 A4:48 A4:48 B4:48 D5:48 C5:48 B4:48 A4:48 G4:48 A4:48 F#4:48 G4:48';
const near = (a, b) => Math.abs(a - b) < 0.001;
/** When a voice starts its notes, and what they are: 't:midi'. */
const sung = (p, voice) => p.notes.filter((x) => x.voice === voice).map((x) => `${Math.round(x.t * 100) / 100}:${x.midi}`);
/** Where the strong beats are. */
const strong = (p) => p.beats.filter((x) => x.strong).map((x) => Math.round(x.t * 100) / 100);

/* ---- How it goes ---- */

test('each voice comes in so far after the one before, and goes through it as many times', () => {
  const alone = perform(tune(FRERE)), p = perform(tune(FRERE, { round: [3, 2, 2] }));
  const once = alone.notes.map((x) => [x.t, x.midi]), through = [...once, ...once.map(([t, k]) => [t + 32, k])];
  for (const voice of [0, 1, 2]) assert.deepEqual(sung(p, voice), through.map(([t, k]) => `${t + 8 * voice}:${k}`), `voice ${voice}`);
  assert.equal(p.length, 2 * 8 + 2 * 32);
  assert.deepEqual(p.steps.filter((x) => x.over).map((x) => [x.voice, x.t]), [[0, 64], [1, 72], [2, 80]]);
  assert.deepEqual(strong(p), Array.from({ length: 20 }, (_, k) => k * 4));
});

test('one with a pickup: each comes in on the notes before its barline, and nobody waits at the end', () => {
  const t = tune(TALLIS, { key: 1, pickup: 48, round: [2, 1, 2] });
  assert.deepEqual(entries(t), [{ m: 0, t: 0, k: 1 }, { m: 1, t: 144, k: 2 }]);
  // Its last measure ends with a rest, or is a beat short: the first voice goes straight on either way, and the
  // second is a measure behind, pickup and all.
  for (const long of [69, 68]) {
    const p = perform(t);
    assert.deepEqual([0, 1].map((voice) => [0, 1, 32].map((k) => parseFloat(sung(p, voice)[k]))), [[0, 1, 32], [4, 5, 36]]);
    assert.equal(p.length, long);
    assert.deepEqual(strong(p), Array.from({ length: 17 }, (_, k) => 1 + k * 4));
    T.resize(t, 8, 144);
  }
});

test('how far apart they sound best is what everyone sings them at', () => {
  const eight = { time: [6, 8] };
  assert.deepEqual([tune(FRERE), tune(ROW, eight), tune(MICE, eight), tune(TALLIS, { key: 1, pickup: 48 })].map(best), [2, 2, 4, 1]);
  // Less than all of it, so they're together for some.
  assert.deepEqual(apartIn(tune(FRERE)), [1, 2, 3, 4, 6]);
  assert.deepEqual(apartIn(tune('C4:48')), []);
});

test('the chords, the other staves and the clicks go along with them all', () => {
  const t = tune(FRERE, { round: [3, 2, 1] });
  S.addStaff(t, 0, { clef: 'bass' });
  t.measures.forEach((M) => { M.lines[0] = [{ ...T.valueOf(192), p: [{ n: 21, a: 0 }], len: 192 }]; });
  T.setChord(t, { m: 0, t: 0 }, 'C');
  const p = perform(t), low = p.notes.filter((x) => x.v === 1);
  assert.ok(low.every((x) => x.voice === undefined));
  // Twelve measures: the tune's eight, and four more till the last voice is done.
  assert.deepEqual(low.map((x) => x.t), Array.from({ length: 12 }, (_, k) => k * 4));
  const strums = [...new Set(p.notes.filter((x) => x.v === undefined).map((x) => Math.floor(x.t / 4)))];
  assert.deepEqual(strums, Array.from({ length: 12 }, (_, k) => k));
  assert.equal(p.beats.length, 48);
  assert.equal(p.length, 48);
});

test('from a later measure, the others are where they’d be by then', () => {
  const p = perform(tune(FRERE, { round: [3, 2, 1] }), 5), at = (voice) => p.steps.find((x) => x.voice === voice);
  assert.deepEqual([0, 1, 2].map((voice) => [at(voice).t, at(voice).m]), [[0, 5], [0, 3], [0, 1]]);
  assert.equal(p.length, 48 - 20);
});

test('what’s selected plays by itself, and nothing’s held while they’re all singing', () => {
  const t = tune(FRERE, { round: [2, 2, 1] });
  assert.ok(perform(t, 0, null, [0, 1]).steps.every((x) => x.voice === undefined));
  mark(t, { m: 3, i: 2 }, { m: 3, i: 2 }, 'fermata');
  assert.ok(perform(t).notes.every((x) => near(x.t % 0.5, 0)));
  assert.ok(T.excerpt(t, 0, 3).round === undefined);
  assert.equal(t.measures[3].ev[2].marks.join(), 'fermata', 'and it’s still written');
});

test('repeats and endings are sung as they’re written, by every voice', () => {
  const t = tune('C4:48 D4:48 E4:48 F4:48 G4:96', { time: [2, 4], round: [2, 1, 1] });
  F.toggle(t, 0, 'rs');
  F.toggle(t, 1, 're');
  const p = perform(t), own = [60, 62, 64, 65, 60, 62, 64, 65, 67];
  for (const voice of [0, 1]) assert.deepEqual(p.notes.filter((x) => x.voice === voice).map((x) => x.midi), own);
});

/* ---- Kept ---- */

test('a link and a file keep it, and the file says where each voice comes in', () => {
  const t = tune(FRERE, { round: [3, 2, 4] }), as = { n: 3, by: 2, times: 4 };
  assert.deepEqual(fromText(toText(t)).round, as);
  const xml = toXML(t);
  assert.deepEqual([...xml.matchAll(/<words font-weight="bold" enclosure="circle">(\d)<\/words>/g)].map((x) => x[1]), ['1', '2', '3']);
  assert.match(xml, /<miscellaneous-field name="round">3 2 4</);
  // One there can't be is let go, and the tune still opens.
  for (const j of [[9, 2, 2], [3, 0, 2], [3, 2, 5], 'round', [3]]) assert.equal(fromText(toText(t).replace('"j":[3,2,4]', `"j":${JSON.stringify(j)}`)).round, undefined, JSON.stringify(j));
  // The numbers of one that isn't a round aren't written; nor when what's sung isn't there.
  delete t.round;
  assert.doesNotMatch(toXML(t), /enclosure/);
  const two = tune(FRERE, { round: [3, 2, 4] });
  S.addStaff(two, 0);
  assert.equal(S.partOf(two, 0).round.n, 3);
  assert.equal(S.partOf(two, 1).round, undefined);
});

/* ---- On the page ---- */

const at = station();
/* Frère Jacques, in the key a new tune's in. */
const ROUND = '5 D E F D D E F D F G 6 A 5 F G 6 A 4 A B A G 5 F D 4 A B A G 5 F D D A 6 D 5 D A 6 D';
const SMALL = 'C4:48 D4:48 E4:48 C4:48 E4:48 F4:48 G4:96 G4:48 E4:48 D4:48 C4:48';
const rings = (p) => p.locator('.ns-paper .ns-enters').evaluateAll((l) => l.map((g) => { const r = g.getBoundingClientRect(); return [g.textContent, Math.round(r.x + r.width / 2), Math.round(r.y)]; }));
const heads = (p) => p.locator('.ns-paper .vf-stavenote').evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return Math.round(r.x + r.width / 2); }));
const bands = (p) => p.locator('.ns-now, .ns-voice').evaluateAll((l) => l.map((e) => !e.hidden));

test('the Sound menu makes it a round, as far apart as sounds best, with a number where each voice comes in', async () => {
  const p = await at.fresh({ viewport: { width: 1180, height: 820 } });
  await p.evaluate(() => document.activeElement.blur());
  await type(p, ROUND);
  await p.click('summary:text-is("Sound")');
  // All of it on the screen.
  await p.waitForFunction(() => { const r = document.querySelector('.ns-sound').getBoundingClientRect(); return r.width && r.left >= 0 && r.right <= innerWidth; });
  assert.equal(await p.locator('[aria-label="Measures apart"]').count(), 0);
  await p.selectOption('[aria-label="Round"]', '3');
  /* Their numbers are over these notes. */
  const over = async (...notes) => {
    await settled(p);
    const now = await rings(p), x = await heads(p);
    assert.deepEqual(now.map((r) => r[0]), notes.map((_, k) => String(k + 1)));
    now.forEach((r, k) => assert.ok(Math.abs(r[1] - x[notes[k]]) < 14, `${k + 1} at ${r[1]}, its note at ${x[notes[k]]}`));
  };
  await over(0, 8, 14);
  await p.selectOption('[aria-label="Measures apart"]', '3');
  await over(0, 11, 26);
  await p.selectOption('[aria-label="Times through"]', '1');
  assert.deepEqual((await kept(p)).round, { n: 3, by: 3, times: 1 });
  // It's undone like anything else, and the menu says so.
  await p.keyboard.press('Escape');
  await p.keyboard.press('Control+z');
  await p.keyboard.press('Control+z');
  await p.keyboard.press('Control+z');
  await settled(p);
  await over();
  await p.click('summary:text-is("Sound")');
  assert.equal(await p.inputValue('[aria-label="Round"]'), '0');
  await at.done(p);
});

test('as it plays each voice has its band, on the staff that’s sung, till it’s done', async () => {
  const p = await at.page({ viewport: { width: 1180, height: 820 } }), t = tune(SMALL, { time: [2, 4], tempo: 200, round: [3, 1, 1] });
  S.addStaff(t, 0, { clef: 'bass' });
  await p.goto(`${at.mock.base}/notation/#t=${await pack(t)}`);
  await p.waitForSelector('.ns-view[data-drawn]');
  assert.deepEqual((await rings(p)).map((r) => r[0]), ['1', '2', '3']);
  await p.evaluate(() => {
    window.saw = [];
    const look = () => { const on = [...document.querySelectorAll('.ns-now, .ns-voice')].map((e) => (e.hidden ? '-' : '#')).join(''); if (window.saw.at(-1) !== on) window.saw.push(on); requestAnimationFrame(look); };
    look();
  });
  await p.click('button:text-is("Play")');
  await p.waitForFunction(() => document.querySelectorAll('.ns-now:not([hidden]), .ns-voice:not([hidden])').length === 3);
  const [first, second, low] = await p.evaluate(() => [...document.querySelectorAll('.ns-now, .ns-voice.v2')].map((e) => e.getBoundingClientRect()).concat([...document.querySelectorAll('.ns-paper .vf-stavenote')].at(-1).getBoundingClientRect()).map((r) => ({ x: r.x, top: r.top, bottom: r.bottom })));
  assert.ok(first.x > second.x, 'the first is ahead');
  assert.ok(first.bottom < low.top, 'and only on the staff that’s sung');
  await p.waitForSelector('.ns-play:text-is("Play")', { timeout: 15000 });
  assert.deepEqual(await p.evaluate(() => window.saw), ['----', '#---', '##--', '###-', '-##-', '--#-', '----']);
  // Whoever's listening can have it otherwise, or not a round at all.
  await p.click('summary:text-is("Sound")');
  await p.selectOption('[aria-label="Round"]', '0');
  await p.waitForFunction(() => !document.querySelector('.ns-paper .ns-enters'));
  await p.keyboard.press('p');
  await p.waitForSelector('.ns-now:not([hidden])');
  await p.waitForTimeout(1200);
  assert.deepEqual(await bands(p), [true, false, false, false]);
  await p.click('button:text-is("Stop")');
  assert.deepEqual(await bands(p), [false, false, false, false]);
  await at.done(p);
});

test('changed while it plays, it begins again that way; and it prints with its numbers', async () => {
  const p = await at.fresh({ viewport: { width: 1180, height: 820 } });
  await p.evaluate(() => document.activeElement.blur());
  await type(p, ROUND);
  await p.click('.ns-play');
  await p.waitForSelector('.ns-now:not([hidden])');
  await p.click('summary:text-is("Sound")');
  await p.selectOption('[aria-label="Round"]', '2');
  await p.selectOption('[aria-label="Measures apart"]', '1');
  await p.waitForSelector('.ns-voice.v2:not([hidden])');
  assert.equal(await p.innerText('.ns-play'), 'Stop');
  await p.keyboard.press('Escape');
  await p.click('.ns-play');
  assert.deepEqual(await bands(p), [false, false, false, false]);
  await printed(p);
  assert.deepEqual(await p.locator('.ns-print .ns-enters').evaluateAll((l) => l.map((g) => g.textContent)), ['1', '2']);
  await at.done(p);
});
