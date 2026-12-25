/* What Notation Station prints from its box (notation/paper.js): the pages, how big they are and for
   whom, and a tune's measures as cards, with what's on their backs. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import * as S from '../notation/staves.js';
import * as K from '../notation/marks.js';
import { pack } from '../notation/link.js';
import { fromABC } from '../notation/abc.js';
import { fill, station, type } from './notation-page.mjs';

/* A fiddle, a piano's two hands, and a staff nobody has named. */
function band() {
  const t = T.newTune({ title: 'Reel', key: 0, measures: 4 });
  fill(t, Array(4).fill('G4:48 A4:48 B4:48 C5:48').join(' '));
  S.nameStaff(t, 0, 'Fiddle');
  const right = S.addStaff(t, 0), left = S.addStaff(t, right, { clef: 'bass', brace: true }), last = S.addStaff(t, left);
  fill(T.line(t, right), 'E4:96 G4:96'); fill(T.line(t, left), 'C3:192'); fill(T.line(t, last), 'C4:192');
  S.setSound(t, last, { sound: 'banjo' });
  return t;
}

test('who plays it, and what only one of them does', () => {
  const t = band();
  assert.deepEqual(S.players(t), [{ v: 0, name: 'Fiddle' }, { v: 1, name: 'Piano' }, { v: 3, name: 'Banjo' }]);
  const part = (v) => { const x = S.partOf(t, v); return [x.name, S.staves(x).map((s) => `${s.clef}${s.brace ? ' joined' : ''}`).join(', '), T.every(x).map((L) => L.measures[0].ev.length).join(' ')]; };
  assert.deepEqual([0, 1, 3].map(part), [['Fiddle', 'treble', '4'], ['Piano', 'treble, bass joined', '2 1'], ['Banjo', 'treble', '1']]);
  assert.deepEqual(t, band(), 'the tune’s as it was');
  // Two of a kind have a number.
  S.nameStaff(t, 3, 'Fiddle');
  assert.deepEqual(S.players(t).map((x) => x.name), ['Fiddle (1)', 'Piano', 'Fiddle (3)']);
  assert.equal(S.partOf(t, 3).name, 'Fiddle');
});

/* ---- In the browser ---- */

const web = station();
const ready = (p) => p.waitForFunction(() => document.querySelector('.ns-pages:not(.wait) svg'));
/* A tune someone shared, with the box open. */
async function boxed(tune, opts) {
  const p = await web.page({ viewport: { width: 1000, height: 760 }, ...opts });
  await p.goto(`${web.mock.base}/notation/#t=${await pack(tune)}`);
  await p.waitForSelector('.ns-view[data-drawn]');
  await p.click('.ns-head button:text-is("Print")');
  await ready(p);
  return p;
}
/* Makes a choice there, and waits for the pages. */
const choose = async (p, label, value) => { await p.selectOption(`.ns-printing [aria-label="${label}"]`, value); await ready(p); };
const press = async (p, name) => { await p.click(`.ns-printing button:text-is("${name}")`); await ready(p); };
const texts = (p) => p.$$eval('.ns-print text', (l) => l.map((x) => x.textContent));
const staves = (p) => p.locator('.ns-print .staffline').count();

test('the box shows the pages, for everyone or for one player, as big as he likes, and then they’re printed', async () => {
  const p = await boxed(band());
  const size = () => p.evaluate(() => Number(document.querySelector('.ns-print svg').getAttribute('viewBox').split(' ')[2]));
  assert.deepEqual([await staves(p), await p.locator('.ns-pages .staffline').count(), await size()], [4, 4, 1020]);
  await choose(p, 'Whose part', { label: 'Piano' });
  assert.deepEqual([await staves(p), (await texts(p)).includes('Piano'), (await texts(p)).includes('Fiddle')], [2, true, false]);
  await choose(p, 'Whose part', { label: 'Banjo' });
  assert.deepEqual([await staves(p), (await texts(p)).includes('Banjo')], [1, true]);
  await choose(p, 'Size', 'Extra large');
  assert.ok(await size() < 700);
  // Enter prints it, and there's nothing else on the paper. The box remembers how big for the next one, and not whose.
  await p.evaluate(() => { window.print = () => { window.sent = document.title; }; });
  await p.focus('.ns-printing .primary');
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => window.sent);
  assert.equal(await p.evaluate(() => window.sent), 'Reel');
  assert.equal(await p.locator('dialog').count(), 0);
  assert.equal(await staves(p), 1);
  await p.click('.ns-head button:text-is("Print")');
  await ready(p);
  assert.deepEqual([await staves(p), await p.inputValue('[aria-label="Size"]')], [8, '1.35'], 'two lines of four');
  // Closed without printing, there's nothing left behind for the browser's own Print.
  await p.keyboard.press('Escape');
  await p.waitForSelector('.ns-print', { state: 'detached' });
  await web.done(p);
});

test('from the keyboard, all of it or what’s selected; and changing his mind quickly comes to the last thing he asked for', async () => {
  const p = await web.fresh({ viewport: { width: 1000, height: 760 } });
  await type(p, '5 D E F G A B C D D D D D Control+Shift+ArrowLeft Control+p');
  await ready(p);
  const heads = () => p.locator('.ns-print .vf-notehead').count();
  assert.equal(await heads(), 12);
  await choose(p, 'Which measures', 'yes');
  assert.equal(await heads(), 4);
  await press(p, 'Cards');
  assert.equal(await heads(), 4);
  await press(p, 'Pages');
  await p.evaluate(() => { const pick = (label, k) => { const el = document.querySelector(`.ns-printing [aria-label="${label}"]`); el.selectedIndex = k; el.dispatchEvent(new Event('change')); }; pick('Size', 4); pick('Which measures', 0); pick('Size', 1); });
  await ready(p);
  assert.deepEqual([await heads(), Math.round(await p.evaluate(() => Number(document.querySelector('.ns-print svg').getAttribute('viewBox').split(' ')[2])))], [12, 1484]);
  await p.keyboard.press('Escape');
  await p.waitForSelector('dialog.ns-printing', { state: 'detached' });
  // An empty tune has only its blank page.
  await type(p, 'Control+a Delete Escape');
  await p.click('.ns-head button:text-is("Print")');
  await ready(p);
  await p.click('.ns-printing button:text-is("Cards")');
  await p.waitForFunction(() => document.querySelector('.ns-pages:not(.wait)')?.textContent === 'There’s nothing in it yet');
  await web.done(p);
});

/* Each card on the pages, as { page, x, y (its middle), notes, said: what's written on it }, down the paper. */
const cards = (p) => p.evaluate(() => [...document.querySelectorAll('.ns-print > div')].flatMap((page, k) => {
  const at = page.getBoundingClientRect();
  return [...page.querySelectorAll(':scope > svg > g')].map((g) => {
    const r = g.getBoundingClientRect(), by = 816 / at.width;
    return { page: k, x: Math.round((r.left + r.right) / 2 * by - at.left * by), y: Math.round((r.top + r.bottom) / 2 * by - at.top * by), wide: Math.round(r.width * by), tall: Math.round(r.height * by), notes: g.querySelectorAll('.vf-notehead').length, said: [...g.querySelectorAll('text')].map((x) => x.textContent).join(' ') };
  });
}));

test('cards: each measure once, only its notes, all in the middle of their own; and what they’re called on the back of the same one', async () => {
  const tune = fromABC('X:1\nT:Reel\nC:Trad.\nM:4/4\nL:1/8\nQ:1/4=90\nK:D\nP:A\n|:"D"d2 "^rit."ef a2 f2|z8|"G"~e4 "A7".e4|d2 ef a2 f2:|\nP:B\nB2 (d2 A2) F2|]\nw:Oh Su-san-na').tune;
  K.dynamic(tune, { m: 0, i: 0 }, 'mf');
  const p = await boxed(tune);
  await press(p, 'Cards');
  const fronts = await cards(p);
  // The fourth is the first again, and there's nothing in the second. No title, chords, words or tempo.
  assert.deepEqual(fronts.map(({ page, notes, said }) => [page, notes, said]), [[0, 5, ''], [0, 2, ''], [0, 4, '']]);
  // Two across and four down, each in the middle.
  const middles = (list) => list.map(({ x, y }) => [Math.round(x / 204), Math.round(y / 130)].join());
  assert.deepEqual(middles(fronts), ['1,1', '3,1', '1,3']);
  assert.ok(fronts.every((c) => c.wide < 408 && c.tall < 260), JSON.stringify(fronts));
  assert.deepEqual(await p.evaluate(() => ['.vf-timesignature', '.vf-stavetempo', '.vf-clef', '.vf-keysignature'].map((x) => document.querySelectorAll(`.ns-print ${x}`).length)), [0, 0, 3, 3]);
  await choose(p, 'Backs', 'abc');
  const both = await cards(p);
  assert.deepEqual(both.slice(3).map(({ page, said }) => [page, said]), [[1, 'D E F♯ A F♯'], [1, 'E E'], [1, 'B D A F♯']]);
  // Turned over sideways, what was on the left is on the right.
  assert.deepEqual([middles(both.slice(0, 3)), middles(both.slice(3))], [['1,1', '3,1', '1,3'], ['3,1', '1,1', '3,3']]);
  // Four to a page are on their sides, which way up it is when the page is turned over.
  await choose(p, 'Cards on a page', '4');
  const four = await cards(p);
  assert.ok(four.every((c) => c.tall > c.wide));
  assert.deepEqual(four.map((c) => [c.page, Math.round(c.x / 204), Math.round(c.y / 260)].join()), ['0,1,1', '0,3,1', '0,1,3', '1,3,1', '1,1,1', '1,3,3']);
  assert.deepEqual(await p.$$eval('.ns-print > div', (l) => l.map((x) => x.querySelector('g').getAttribute('transform').match(/rotate\((.*)\)/)[1])), ['90', '-90']);
  await web.done(p);
});

test('a rhythm’s cards are four beats, with no line; and a pickup goes with its measure', async () => {
  const tune = fromABC('X:1\nT:Taps\nM:2/4\nL:1/8\nK:C\nG|G2 GG|G4|GG GG|G2 z2|]').tune;
  tune.rhythm = true;
  tune.names = 'du';
  const p = await boxed(tune);
  await press(p, 'Cards');
  assert.equal(await p.inputValue('[aria-label="Measures on a card"]'), '2');
  assert.deepEqual((await p.$$eval('[aria-label="Backs"] option', (l) => l.map((x) => x.textContent))), ['Blank backs', 'Backs: Du de', 'Backs: Ta ti-ti', 'Backs: 1 & 2 &'], 'it has no letters');
  // As the music has them on the page; and only on the back, once they're there.
  assert.deepEqual((await cards(p)).map((c) => c.said), ['de du du de du', 'du de du de du']);
  await choose(p, 'Backs', 'ta');
  assert.deepEqual((await cards(p)).map((c) => c.said), ['', '', 'ti ta ti ti ta-a', 'ti ti ti ti ta']);
  assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.ns-print .vf-measure')].map((x) => [x.querySelectorAll(':scope > path').length, x.querySelectorAll(':scope > rect').length].join())), ['0,1', '0,1', '0,0', '0,1', '0,0', '0,1', '0,1', '0,0', '0,1', '0,0'], 'a barline between two, and none at the end');
  await web.done(p);
});
