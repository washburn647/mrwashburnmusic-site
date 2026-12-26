/* Notation Station's chord charts: a tune's chords as a box for each measure (notation/chart.js, grid.js), on the screen, the big screen
   and paper; as steps of the key, I IV V or 1 4 5 (numbers.js); and as text to paste somewhere, or back in (astext.js). All the words here
   are made up. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import { chartOf, chartIn, putChart } from '../notation/chart.js';
import { chartText, wordsText } from '../notation/astext.js';
import { endingText } from '../notation/form.js';
import { rowsOf } from '../notation/grid.js';
import { numbered, chordFrom } from '../notation/numbers.js';
import { pack, toText, fromText, forPlayer, split } from '../notation/link.js';
import { sheetOver } from '../notation/underlay.js';
import { toXML } from '../notation/xml.js';
import { chords, fill, kept, printed, settled, sing, station, type } from './notation-page.mjs';

/* A tune in quarter notes, with its chords a measure at a time: 'D G/A', D and then G and A in halves; '.' is none, and D|F# is one over another note. */
function made(text, { set, ...more } = {}) {
  const bars = text.split(' '), t = Object.assign(T.newTune({ title: 'Up the Hill', key: 2, measures: bars.length, tempo: 200, ...more }), set);
  bars.forEach((bar, m) => {
    fill(t, Array(T.full(t, m) / 48).fill('D5:48').join(' '), { m, i: 0 });
    bar.split('/').forEach((name, k, all) => { if (name !== '.') assert.ok(T.setChord(t, { m, t: (k * T.full(t, m)) / all.length }, name.replace('|', '/')), name); });
  });
  t.measures.length = Math.max(bars.length, more.measures || 0);
  return t;
}
/* Two parts, each played twice, the second with two endings. */
function reel(more) {
  const t = made('D D G A D D G/A D D G D Em A D G D/A D', more), M = t.measures;
  Object.assign(M[0], { sec: 'A', rs: true });
  Object.assign(M[8], { sec: 'B', rs: true });
  M[7].re = true;
  Object.assign(M[15], { end: 1, re: true });
  M[16].end = 2;
  return t;
}
/* What's on in each of its measures, less a chord that's only said again. */
const on = (t) => { let was = ''; return t.measures.map((M) => M.chords.filter((c) => { const same = c.name === was; was = c.name; return !same; }).map((c) => c.t + c.name).join(' ')); };
/* Its boxes as text. */
const boxes = (t) => chartOf(t).map((b) => [b.lead && `(${b.lead})`, b.part && `${b.part}:`, b.rs && '|:', b.end && endingText(b.end), b.time, b.key, b.all.map((c) => c.says).join(' ') || '-', b.re && ':|', b.times && `${b.times}x`, b.jump].filter(Boolean).join(' '));

test('a chord is a step of its key, as numerals and as numbers, and either is the chord again', () => {
  const said = (key, mode, all) => { for (const [name, is] of Object.entries(all)) assert.equal(`${numbered(name, key, mode, 'roman')} ${numbered(name, key, mode, 'numbers')}`, is, `${name} in ${T.keyName(key, mode)}`); };
  said(2, 'major', { D: 'I 1', Em: 'ii 2m', 'F#m': 'iii 3m', G: 'IV 4', A7: 'V⁷ 5⁷', Bm: 'vi 6m', 'C#dim': 'vii° 7°', 'C#m7b5': 'viiø⁷ 7ø⁷', C: '♭VII ♭7', E7: 'II⁷ 2⁷', Gm: 'iv 4m', 'D/F#': 'I/3 1/3', G6: 'IVadd6 4⁶', Dmaj7: 'Imaj7 1maj7', A7sus4: 'V⁷sus4 5⁷sus4', 'G#dim7': '♯iv°⁷ ♯4°⁷', Daug: 'I+ 1+' });
  // A minor key's numerals go by its own scale, with its leading note under a slash or a diminished chord; every other mode's by the major one.
  said(0, 'minor', { Am: 'i 1m', Dm: 'iv 4m', E7: 'V⁷ 5⁷', F: 'VI ♭6', G: 'VII ♭7', C: 'III ♭3', 'G#dim': 'vii° 7°', Bdim: 'ii° 2°', 'Am/C': 'i/3 1m/♭3', 'E/G#': 'V/♯7 5/7' });
  said(2, 'mixolydian', { A: 'I 1', G: '♭VII ♭7', D: 'IV 4', Em: 'v 5m' });
  // Any chord on any note in any key, there and back.
  const at = (name) => { const { root, kind, bass } = T.chordOf(name), pc = (x) => x && ([0, 2, 4, 5, 7, 9, 11]['CDEFGAB'.indexOf(x.step)] + x.alter + 12) % 12; return [pc(root), kind, pc(bass)].join(); };
  for (const mode of ['major', 'minor', 'dorian']) for (const key of [-5, 0, 2, 6]) for (const as of ['roman', 'numbers']) for (const root of ['C', 'C#', 'Db', 'E', 'F#', 'Gb', 'Bb', 'B']) for (const [, [kind]] of T.KINDS) for (const under of ['', '/E', '/Bb']) {
    const { name } = T.chordOf(root + kind + under), is = numbered(name, key, mode, as);
    assert.equal(at(chordFrom(is, key, mode) || 'C'), at(name), `${name} in ${T.keyName(key, mode)} is ${is}`);
  }
  // As they're typed; but b7 is a B7, 8 and V/V aren't anything, and ♭VII is VII to some in a minor key.
  const typed = (key, mode, all) => assert.deepEqual(Object.keys(all).map((x) => chordFrom(x, key, mode)), Object.values(all));
  typed(2, 'major', { 4: 'G', 57: 'A7', '2m': 'Em', '2-': 'Em', vi: 'Bm', V7: 'A7', '♭VII': 'C', bVII: 'C', '7b': 'C', '1/3': 'D/F#', 'V7/3': 'A7/F#', viio: 'C#dim', IVmaj7: 'Gmaj7', '5sus': 'Asus4', b7: null, 8: null, 'V/V': null, IX: null });
  typed(0, 'minor', { VII: 'G', bVII: 'G', bVI: 'F', 'V7': 'E7', iv: 'Dm', 7: 'G#' });
});

test('a tune’s chart has a box for each measure, with the chord that’s on in it, and its repeats, endings and parts', () => {
  assert.deepEqual(boxes(reel()), ['A: |: D', 'D', 'G', 'A', 'D', 'D', 'G A', 'D :|', 'B: |: D', 'G', 'D', 'Em', 'A', 'D', 'G', '1. D A :|', '2. D']);
  // A chord goes on till the next one; what's empty at the end isn't on it; and as steps of the key.
  const plain = made('D . G . A7/D D', { measures: 8, set: { numerals: 'numbers' } });
  assert.deepEqual(boxes(plain), ['1', '1', '4', '4', '5⁷ 1', '1']);
  assert.deepEqual(chartOf(plain)[4].all.map(({ t, len, name }) => [t, len, name]), [[0, 96, 'A7'], [96, 96, 'D']]);
  // Endings with the same chords are only a repeat, for as many times as they are.
  const same = made('D G A D A D A D', {}), M = same.measures;
  M.forEach((x, m) => { if (m > 1) x.end = 1 + ((m - 2) >> 1); });
  M[3].re = M[5].re = true;
  assert.deepEqual(boxes(same), ['D', 'G', 'A', 'D :| 3x']);
  assert.deepEqual(chartOf(same)[2].on.map((x) => x.m), [2, 4, 6]);
  T.setChord(same, { m: 7, t: 96 }, 'A');
  assert.deepEqual(boxes(same).slice(2), ['1. A', '1. D :|', '2. A', '2. D :|', '3. A', '3. D A']);
  // A pickup's chord is before the first box. A measure that's split at a repeat is one box, a beat too many says so, and so does a new key.
  const odd = made('D G A D G G C G');
  T.setPickup(odd, 48);
  T.setChord(odd, { m: 0, t: 0 }, 'A7');
  T.split(odd, { m: 4, i: 3 });
  Object.assign(odd.measures[5], { rs: true, sec: 'B' });
  T.setKey(odd, 1, 'major', 7);
  T.resize(odd, 2, 240);
  assert.deepEqual(boxes(odd), ['(A7) D', '5/4 G', 'A', 'D', 'B: |: G', 'G major G', 'C', 'G']);
});

test('a chart’s rows are four boxes, a part begins one, a later ending is under the first, and one box left over doesn’t have a row to itself', () => {
  const rows = (t, per) => rowsOf(chartOf(t), per).map((r) => `${r.gap ? '+' : ''}${' '.repeat(r.at)}${r.list.length} of ${r.cols}`);
  assert.deepEqual(rows(reel()), ['+4 of 4', '4 of 4', '+4 of 4', '4 of 4', '   1 of 4']);
  assert.deepEqual(rows(reel(), 8), ['+8 of 8', '+8 of 8', '       1 of 8']);
  const nine = made('D D G A D D G A D');
  assert.deepEqual(rows(nine), ['+4 of 4', '5 of 5']);
  assert.deepEqual(rows(nine, 2), ['+2 of 2', '2 of 2', '2 of 2', '2 of 2', '1 of 2'], 'three wouldn’t fit where two only just do');
  // A line that's been started in the middle of a row starts one here.
  nine.measures[2].nl = true;
  assert.deepEqual(rows(nine), ['+2 of 4', '4 of 4', '3 of 4']);
  // An ending of two measures; with a third one that there's still room for on the row, and one there isn't.
  const three = made('D G A D D A D D D G'), M = three.measures;
  M.forEach((x, m) => { if (m > 1 && m < 8) x.end = 1 + ((m - 2) >> 1); });
  M[3].re = M[5].re = true;
  assert.deepEqual(rows(three), ['+4 of 4', '  2 of 4', '  2 of 4', '+2 of 4']);
});

test('a chart goes out as text that lines up, and comes back the same', () => {
  const t = reel({ set: { composer: 'A. Person' } });
  t.measures[7].jump = 'fine';
  t.measures[7].x = 3;
  assert.equal(chartText(t), `Up the Hill
by A. Person
Key: D major, 4/4

A: |: D | D | G   | A       |
   |  D | D | G A | D      :| 3x (Fine)

B: |: D | G | D   | Em      |
   |  A | D | G   | 1. D A :|
                 |  2. D    |
`);
  const back = (x, beats = T.full(x) / T.beatOf(x)) => {
    const bare = structuredClone(x), key = { key: x.key, mode: x.mode };
    for (const M of bare.measures) M.chords = [];
    putChart(bare, 0, chartIn(chartText(x), beats, key));
    assert.deepEqual(on(bare), on(x), chartText(x));
  };
  back(t);
  for (const numerals of ['roman', 'numbers']) back(reel({ set: { numerals } }));
  // Three in a measure, one for a beat, halfway through one, and in three-four, where two share it evenly and don't.
  T.setChord(t, { m: 2, t: 48 }, 'Em7');
  T.setChord(t, { m: 2, t: 120 }, 'F#m7b5');
  back(t);
  assert.match(chartText(t), /\| G \/ Em7 \/ \/ F#m7b5 \/ \/ /);
  back(made('D G/A/D D/G A|C# D', { time: [3, 4] }));
  back(made('Am Dm/E7 Am G F|C C/G G#dim Am', { key: 0, mode: 'minor', time: [6, 8], set: { numerals: 'roman' } }));
  assert.match(chartText(made('D . . A', {})), /\|  D \| D \| D \| A  \|/);
});

test('a chart that’s pasted can have endings, steps of the key, and words that say where to go', () => {
  const D = { key: 2, mode: 'major' }, read = (text, key) => chartIn(text, 4, key)?.[0].map((b) => [b.part, b.rs && '|:', b.end && `${b.end}.`, b.all.map(([name, beats]) => name + (beats > 1 ? beats : '')).join(' '), b.re && ':|'].filter(Boolean).join(' ')) ?? null;
  const four = ['|: D', 'G', '1. A :|', '2. D'];
  for (const text of ['|: D | G | 1. A :| 2. D |', '|: D | G |1. A :|2. D |', '|: D | G [1. A :| [2. D |', '|: D | G | 1) A :|\n         | 2) D |']) assert.deepEqual(read(text), four, text);
  assert.deepEqual(read('A: | D | G | D | A | (Fine)\nB: | G | D | 2/4 A | D | D.C. al Fine'), ['A D', 'G', 'D', 'A', 'B G', 'D', 'A', 'D']);
  // Between barlines, or where only chords can be: a page that starts '1 2 3 4' is something else.
  assert.deepEqual([read('| I | IV vi | V7 | I |', D), read('| 1 | 4 6m | 57 | 1 |', D)], Array(2).fill(['D', 'G Bm', 'A7', 'D']));
  assert.deepEqual([read('I IV V7 I', D), read('1 2 3 4', D), read('| 1 | 4 | 5 | 1 |')], [null, null, null]);
  assert.deepEqual(read('1 4 5 1', { ...D, alone: true }), ['D', 'G', 'A', 'D']);
  // The endings go on the endings that are there.
  const t = reel();
  for (const M of t.measures) M.chords = [];
  putChart(t, 0, chartIn('A: |: D | D | G | A | D | D | G | D :|\nB: |: G | G | D | D | A | A | D | 1. A :| 2. D |', 4));
  assert.deepEqual(chords(t).slice(8), ['0G', '', '0D', '', '0A', '', '0D', '0A', '0D']);
});

test('a song goes out as its words with the chords over them, and comes back the same', () => {
  const t = T.newTune({ title: 'The Yellow Taxi', key: 0, measures: 8 });
  fill(t, 'C5:48 C5:48 D5:48 E5:48 F5:48 E5:48 D5:96 D5:48 D5:48 E5:48 F5:48 E5:192 C5:48 C5:48 D5:48 E5:48 F5:48 E5:48 D5:96 G5:48 F5:48 E5:48 D5:48 C5:192');
  t.measures.length = 8;
  ['C', 'G7', 'Am/F', 'C', 'C', 'Bbmaj7#11/G7', 'F/G7', 'C'].forEach((x, m) => x.split('/').forEach((name, k) => assert.ok(T.setChord(t, { m, t: 96 * k }, name))));
  sing(t, { m: 0, i: 0 }, 0, 'Tin-y yel-low taxi on the\nhill is go-ing home_\nRain-y rub-ber boots and a\nbig old foot-ball too_');
  sing(t, { m: 0, i: 0 }, 1, 'See the pur-ple pump-kin roll\ndown be-side the sea_\nEv-ery lit-tle don-key knows\nwhat is good for tea_');
  // Chords that are longer than what they're over move the next word along, or the rest of the same one.
  T.setChord(t, { m: 5, t: 48 }, 'A7sus4');
  const text = wordsText(t), bare = structuredClone(t);
  assert.deepEqual(text.split('\n').slice(0, 12), ['The Yellow Taxi', 'Key: C major, 4/4', '', '[Verse 1]',
    'C           G7', 'Tiny yellow taxi on the', 'Am      F     C', 'hill is going home', 'C            Bbmaj7#11 A7sus4 G7', 'Rainy rubber boots     and    a', 'F       G7       C', 'big old football too']);
  assert.match(text, /\nEvery little don-------key    knows\n/);
  for (const M of bare.measures) { M.chords = []; for (const e of M.ev) delete e.ly; }
  sheetOver(bare, { m: 0, i: 0 }, text);
  assert.equal(wordsText(bare), text);
  assert.deepEqual(on(bare), on(t));
  assert.equal(wordsText(made('D G')), null);
});

test('how its chords are shown is kept in a tune’s link and its file, and a link can open on the chart', () => {
  for (const numerals of ['roman', 'numbers']) {
    const t = made('D G/A7 D|F# Em', { set: { numerals } });
    assert.deepEqual(fromText(toText(t)), t);
    assert.match(toXML(t), new RegExp(`numerals[^>]*>${numerals}<`));
  }
  assert.equal(fromText(toText(Object.assign(made('D'), { numerals: 'solfa' }))).numerals, undefined);
  assert.equal(forPlayer({ v: '', is: 'Bb', chart: true }), '&for=Bb&chart=1');
  assert.deepEqual(split('abc&for=Bb&chart=1'), ['abc', { v: '', is: 'Bb', chart: true }]);
});

const at = station();
const shared = async (tune, more = '&chart=1', opts = {}) => {
  const p = await at.page({ viewport: { width: 1100, height: 760 }, ...opts });
  await p.goto(`${at.mock.base}/notation/#t=${await pack(tune)}${more}`);
  await p.waitForSelector('.ns-view[data-drawn]');
  await settled(p);
  return p;
};
/* The chords on a chart as they're read, a row to each string; and where one of them is. */
const read = (p, where = '.ns-chart') => p.evaluate((where) => {
  const rows = [];
  let last = Infinity;
  for (const x of document.querySelectorAll(`${where} .chord`)) { const { left } = x.getBoundingClientRect(); if (left <= last) rows.push([]); rows.at(-1).push(x.textContent); last = left; }
  return rows.map((x) => x.join(' '));
}, where);
const press = async (p, text, k = 0, where = '.ns-chart') => { const b = await p.locator(`${where} .chord`).filter({ hasText: new RegExp(`^${text}$`) }).nth(k).boundingBox(); await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
/* The chord that the light is on, and how many of them have the same name before it. */
const lit = (p) => p.evaluate(() => {
  const el = [...document.querySelectorAll('.ns-now')].findLast((x) => !x.hidden);
  if (!el) return null;
  const b = el.getBoundingClientRect(), all = [...document.querySelectorAll('.ns-chart .chord')], on = all.filter((x) => { const r = x.getBoundingClientRect(), mid = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2; return mid > b.left && mid < b.right && y > b.top && y < b.bottom; });
  return on.map((x) => `${x.textContent} ${all.filter((y) => y.textContent === x.textContent).indexOf(x)}`).join(' and ');
});

test('a shared tune’s chart: each box is lit as it plays, from one that’s pressed; some go round and round; and it’s as they want to see it', async () => {
  const p = await shared(reel({ tempo: 240 }), '');
  await p.click('.ns-tools button:text-is("Chart")');
  await p.waitForSelector('.ns-chart svg');
  assert.match(await p.evaluate(() => location.hash), /&chart=1$/);
  assert.equal(await p.locator('.ns-paper:not([hidden])').count(), 1);
  assert.deepEqual(await read(p), ['D D G A', 'D D G A D', 'D G D Em', 'A D G D A', 'D']);
  // From a box: it's lit first, then the ones after it, one of two chords in a measure at a time, and the second ending the second time.
  await press(p, 'G', 1);
  await p.waitForFunction(() => !document.querySelector('.ns-now').hidden);
  assert.equal(await lit(p), 'G 1');
  const seen = [];
  for (let k = 0; k < 60 && seen.at(-1) !== 'D 5'; k++) { const now = await lit(p); if (now && now !== seen.at(-1)) seen.push(now); await p.waitForTimeout(60); }
  assert.deepEqual(seen.slice(0, 4), ['G 1', 'A 1', 'D 4', 'D 0'], 'and round again, as it’s repeated');
  await p.click('.ns-play');
  // Drawn across, it's what's looped.
  const box = async (text, k) => { const b = await p.locator('.ns-chart .chord').filter({ hasText: new RegExp(`^${text}$`) }).nth(k).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const from = await box('Em', 0), to = await box('G', 2);
  await p.mouse.move(...to);
  await p.mouse.down();
  await p.mouse.move((from[0] + to[0]) / 2, to[1], { steps: 4 });
  await p.mouse.move(...from, { steps: 6 });
  await p.mouse.up();
  await p.waitForSelector('.ns-grip');
  assert.equal(await p.getAttribute('.ns-tools button:text-is("Loop")', 'aria-pressed'), 'true');
  assert.equal(await p.locator('.ns-marks:not(.ns-found) div').count(), 1);
  await p.locator('.ns-grip').nth(1).focus();
  await p.keyboard.press('ArrowRight');
  assert.equal(await p.locator('.ns-marks:not(.ns-found) div').count(), 2, 'and on to the next row');
  // As steps, with strokes, and as the music again; which of them it was is for the next tune, too.
  await p.click('.ns-tools summary:text-is("View")');
  assert.deepEqual(await p.$$eval('.ns-look > :not([hidden])', (list) => list.map((x) => x.textContent.slice(0, 15))), ['Beats', 'I IV V', '1 4 5', 'No chord shapes', '−100%+']);
  await p.click('.ns-look button:text-is("I IV V")');
  await p.click('.ns-look button:text-is("Beats")');
  await settled(p);
  assert.deepEqual((await read(p)).slice(0, 3), ['I I IV V', 'I I IV V I', 'I IV I ii']);
  const strokes = () => p.locator('.ns-chart path[stroke="#D8CDBC"]').count();
  assert.equal(await strokes(), 17 * 4 - 19 + 2, 'one for each beat there’s no chord on, and what’s between two chords');
  await p.keyboard.press('Escape');
  await p.click('.ns-tools button:text-is("Chart")');
  await p.waitForSelector('.ns-paper:not([hidden]) .vf-stavenote');
  assert.doesNotMatch(await p.evaluate(() => location.hash), /chart/);
  await p.click('.ns-tools button:text-is("Chart")');
  await p.waitForSelector('.ns-chart:not([hidden]) svg');
  assert.ok(await strokes() > 40);
  await at.done(p);
});

test('it fits a phone, two boxes to a row when a chord’s too long to read with four; and on the big screen it’s as big as it goes, and can be covered up', async () => {
  const phone = { viewport: { width: 390, height: 760 } }, sizes = (p) => p.$$eval('.ns-chart .chord', (list) => list.map((x) => Number(x.getAttribute('font-size'))));
  const p = await shared(reel(), '&chart=1', phone);
  assert.deepEqual((await read(p))[0], 'D D G A');
  assert.ok(Math.min(...await sizes(p)) >= 14);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.ns-chart text')].every((x) => { const b = x.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth; })));
  // Bigger has fewer to a row.
  await p.click('.ns-tools summary:text-is("View")');
  for (let k = 0; k < 3; k++) await p.click('.ns-look [aria-label="Bigger"]');
  await settled(p);
  assert.equal((await read(p))[0], 'D D');
  await at.done(p);
  const long = made('G Ebmaj7#11/F#m7b5 Am7 D7 G C/D7 G', { key: 1 }), q = await shared(long, '&chart=1', phone);
  assert.deepEqual(await read(q), ['G E♭maj7♯11 F♯m7♭5', 'Am7 D7', 'G C D7', 'G']);
  // Those two are as big as each other, and none of the others is smaller for them.
  const [g, one, two, am] = await sizes(q);
  assert.ok(one === two && one >= 10 && one < g && g === am, [g, one, two, am].join());
  await at.done(q);
  // On a computer four go in a row.
  const r = await shared(long);
  assert.equal((await read(r))[0], 'G E♭maj7♯11 F♯m7♭5 Am7 D7');
  await at.done(r);
  const big = await shared(reel(), '&chart=1', { viewport: { width: 1280, height: 720 } });
  await big.click('button:text-is("Present")');
  await big.waitForSelector('.ns-stage .ns[data-drawn] .ns-chart svg');
  await settled(big);
  const stage = (does) => big.evaluate(does), all = await stage(() => { const r = document.querySelector('.ns-stage .ns-chart svg').getBoundingClientRect(), foot = document.querySelector('.ns-stage .ns-foot').getBoundingClientRect(); return [r.bottom, foot.top, Number(document.querySelector('.ns-stage .ns-chart .chord').getAttribute('font-size'))]; });
  assert.ok(all[0] <= all[1] && all[2] >= 36, `all of it there, and to be read from the back: ${all}`);
  await big.click('.ns-stage button:text-is("Cover")');
  await big.click('.ns-stage button:text-is("One more")');
  await big.click('.ns-stage button:text-is("One more")');
  // Two of them are over two of the boxes, each inside its lines.
  const under = await stage(() => { const at = (x) => x.getBoundingClientRect(); return [...document.querySelectorAll('.ns-stage .ns-covers div')].map((c) => [...document.querySelectorAll('.ns-stage .ns-chart .chord')].filter((x) => at(x).left > at(c).left && at(x).right < at(c).right && at(x).top > at(c).top - 9 && at(x).bottom < at(c).bottom + 9).length); });
  assert.ok(under.length === 2 && under.every((many) => many >= 1), under.join());
  await at.done(big);
});

test('a chord can be typed by its step, and the chart copied, pasted and printed', async () => {
  const p = await at.fresh({ viewport: { width: 1200, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] }), copied = () => p.evaluate(() => navigator.clipboard.readText());
  await type(p, '5 d d f a b a 6 f 5 e e g b a g 6 f Home');
  await p.click('button:text-is("Chord")');
  await p.keyboard.type('1');
  await p.keyboard.press('Tab');
  await p.keyboard.type('ii');
  await p.keyboard.press('Tab');
  await p.keyboard.type('57');
  await p.keyboard.press('Enter');
  assert.deepEqual(chords(await kept(p)).slice(0, 4), ['0D', '0Em', '0A7', '']);
  await p.keyboard.press('Escape');
  await p.click('.ns-head button:text-is("Share")');
  await p.click('dialog button:text-is("Copy chart")');
  await p.waitForSelector('dialog button:text-is("Copied")');
  assert.match(await copied(), /\n\n\|  D \| Em \| A7 \| A7  \|\n$/);
  assert.equal(await p.locator('dialog button:has-text("Copy words")').count(), 0, 'it has none');
  await p.keyboard.press('Escape');
  // A chart in numbers goes in the key it's in, wherever it's from.
  await p.evaluate(() => navigator.clipboard.writeText('| 1 | 6m | 4 5 | 1 |'));
  await type(p, 'Home Control+v');
  assert.deepEqual(chords(await kept(p)).slice(0, 4), ['0D', '0Bm', '0G 96A', '0D']);
  // On paper: in rows of three, with strokes; or for a clarinet.
  const paper = () => p.evaluate(() => [...document.querySelectorAll('.ns-print svg')].filter((x) => !x.parentNode.closest('svg')).map((x) => [...x.querySelectorAll('.chord')].map((y) => y.textContent).join(' ')));
  await p.fill('[aria-label="Title"]', 'Up the Hill');
  assert.equal(await printed(p, async () => {
    await p.click('.ns-printing button:text-is("Chord chart")');
    await p.waitForSelector('.ns-pages:not(.wait) .chord');
    assert.equal(await p.locator('.ns-printing select[aria-label="Whose part"], .ns-printing select[aria-label="What to fill in"]').filter({ visible: true }).count(), 0);
    await p.selectOption('.ns-printing select[aria-label="Measures in a row"]', '3');
  }), 'Up the Hill');
  assert.deepEqual(await paper(), ['D Bm G A D']);
  assert.equal(await printed(p, async () => {
    await p.click('.ns-printing button:text-is("Chord chart")');
    await p.selectOption('.ns-printing select[aria-label="Written for"]', 'clarinet');
    await p.waitForFunction(() => document.querySelector('.ns-pages:not(.wait) .chord')?.textContent === 'E');
  }), 'Up the Hill, Clarinet in B♭');
  assert.deepEqual(await paper(), ['E C♯m A B E']);
  await at.done(p);
});
