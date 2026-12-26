/* Notation Station's search (notation/search.js): words, keys and time signatures, and notes by letter,
   do re mi or how their rhythm's said, in Node; then in Chromium the box over both lists of tunes and in
   the studio's picker. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import * as S from '../notation/staves.js';
import * as K from '../notation/marks.js';
import { fromABC } from '../notation/abc.js';
import { finder } from '../notation/search.js';
import { fill, sing, station } from './notation-page.mjs';

const abc = (text) => fromABC(text).tune;
const TUNES = {
  Angeline: abc('X:1\nT:Angeline the Baker\nC:Stephen Foster\nM:4/4\nL:1/8\nK:D\nd2 ef a2 f2|e2 d4 A2|G2 AB d4|]\nW:Angeline the baker lives on the village green'),
  Rain: abc('X:2\nT:Rain, Rain\nM:2/4\nL:1/8\nK:C\nG2 E2|GG E2|G2 EA|G2 E2|]\nw:Rain rain go a-way* come a-gain an-'),
  Ete: abc('X:3\nT:Été O’Leary\nM:6/8\nL:1/8\nK:Ddor\nD3 DEF|z3 G3-|G3 A3|]'),
};
/* The tunes some text finds, each with the measure its notes begin in, when it's notes. */
const found = (text) => { const at = finder(text); return Object.entries(TUNES).map(([k, t]) => { const x = at(t); return x && k + (x.from ? x.from.m + 1 : ''); }).filter(Boolean).join(' '); };

test('words, in any order and from their beginnings: the title, who it’s by, its verses, what’s sung, its key and time', () => {
  for (const [text, want] of [['', 'Angeline Rain Ete'], ['  ', 'Angeline Rain Ete'], ['baker ang', 'Angeline'], ['geline', ''], ['FOSTER', 'Angeline'], ['village', 'Angeline'],
    ['ete oleary', 'Ete'], ['O’Leary', 'Ete'], ['o\'l', 'Ete'], ['rain go away', 'Rain'], ['6/8', 'Ete'], ['dorian', 'Ete'], ['d major 4/4', 'Angeline'], ['zither', '']]) assert.equal(found(text), want, text);
});

test('notes in a row, over the barlines: letters, do re mi, and rhythms said either way', () => {
  for (const [text, want] of [['d e f a', 'Angeline1'], ['D E F# A', 'Angeline1'], ['D, E, F♯, A', 'Angeline1'], ['d e fb', ''], ['b d', 'Angeline3'], ['d e f', 'Angeline1 Ete1'],
    ['so mi so mi la', 'Rain2'], ['sol mi sol sol mi', 'Rain1'], ['do re mi', 'Angeline1'], ['re re mi fa so', 'Ete1'],
    ['du du-de du', 'Angeline1 Rain1'], ['du da di', 'Ete1'], ['ta ta ti-ti', 'Angeline2 Rain1'], ['ta ta-a ta', 'Angeline2'], ['ta-a ta-a', ''], ['du du', 'Angeline1 Rain1 Ete1']]) assert.equal(found(text), want, text);
  // Just one is a word, or the beginning of one.
  assert.equal(found('do'), 'Ete');
  // What reads as notes can still be words, as they were typed.
  assert.deepEqual(finder('la la')(Object.assign(T.newTune({ title: 'Tra La La' }))), {});
});

test('a rest stops a rhythm, not a melody; a held note is one; and every staff is looked in', () => {
  const t = T.newTune({ time: [2, 4], measures: 3, key: 0 });
  fill(t, 'C5:48 r:48 D5:24 E5:24 F5:48 F5:96');
  // Which line, and the measure and place of the first and the last. A copy, as a tune's only read once.
  const at = (text) => { const x = finder(text)(structuredClone(t)); return x && (x.from ? [x.v, x.from.m, x.from.i, x.to.m, x.to.i] : 'words'); };
  assert.deepEqual(at('c d e'), [0, 0, 0, 1, 1]);
  assert.equal(at('du du-de'), null);
  assert.deepEqual(at('du-de du du'), [0, 1, 0, 2, 0]);
  T.tie(t, { m: 1, i: 2 });
  assert.equal(at('f f'), null);
  const under = S.addStaff(t, 0, { clef: 'bass' });
  fill(T.line(t, under), 'C3:48 G3:48');
  sing(T.line(t, under), { m: 0, i: 0 }, 1, 'Doo-wop');
  assert.deepEqual([at('so do'), at('do so'), at('doowop'), at('doo-wop')], [null, [under, 0, 0, 0, 1], 'words', 'words']);
});

/* ---- In the browser ---- */

const web = station();
/* Ten tunes on the device, and the list of them. */
async function listed(path, db, opts) {
  const p = await web.page({ viewport: { width: 1000, height: 700 }, ...opts });
  await p.goto(web.mock.base + path);
  const tunes = [...Array.from({ length: 7 }, (_, k) => T.newTune({ title: `Tune ${k + 1}`, key: 0 })), ...Object.values(TUNES)];
  await p.evaluate(async ([db, tunes]) => { const s = (await import('/notation/store.js')).store(db); for (const tune of tunes) await s.put({ id: crypto.randomUUID(), tune, created: Date.now() }); }, [db, tunes]);
  await p.goto(`${web.mock.base}${path}#tunes`);
  await p.reload();
  await p.waitForSelector('.find');
  return p;
}
const titles = (p, at) => p.$$eval(at, (l) => l.map((x) => x.textContent).join(' | '));

test('the public list: a box once there are nine, with the notes that were found in blue; Enter opens the first', async () => {
  const p = await listed('/notation/', 'mwm-tunes'), shown = () => titles(p, '.tiles li:not(.begin) strong');
  assert.equal((await shown()).split(' | ').length, 10);
  await p.fill('.find', 'so mi so mi la');
  assert.equal(await shown(), 'Rain, Rain');
  assert.equal(await p.locator('.tile.new').count(), 0);
  assert.equal(await p.locator('.tile .mini g[color]').count(), 5);
  await p.fill('.find', 'zither');
  assert.deepEqual([await shown(), await p.textContent('.finds p')], ['', 'No tunes like that']);
  await p.fill('.find', 'baker');
  await p.press('.find', 'Enter');
  await p.waitForSelector('.ns-title');
  assert.equal(await p.inputValue('.ns-title'), 'Angeline the Baker');
  // Back at the list, it's as they left it.
  await p.click('a:text-is("My tunes")');
  await p.waitForSelector('.find');
  assert.deepEqual([await p.inputValue('.find'), await shown()], ['baker', 'Angeline the Baker']);
  await p.fill('.find', '');
  assert.equal(await p.locator('.tile.new').count(), 3);
  // One that's deleted is gone from what it looks through. With two gone there are only eight, and no box.
  for (const name of ['Tune 1', 'Tune 2']) {
    await p.click(`[aria-label="Delete ${name}"]`);
    await p.waitForSelector(`[aria-label="Delete ${name}"]`, { state: 'detached' });
  }
  await p.fill('.find', 'tune');
  assert.equal(await shown(), 'Tune 7 | Tune 6 | Tune 5 | Tune 4 | Tune 3');
  await p.reload();
  await p.waitForSelector('.tiles .x');
  assert.equal(await p.isVisible('.find'), false);
  await web.done(p);
});

test('the studio’s list finds them the same way, and keeps the box while he types if a tune comes from another device', async () => {
  const p = await listed('/studio/notation/', 'mwm-notation'), shown = () => titles(p, '.nt-list a > span:first-child');
  await p.fill('.find', 'du da di');
  assert.deepEqual([await shown(), await p.locator('.nt-list .mini g[color]').count()], ['Été O’Leary', 3]);
  await p.fill('.find', 'fost');
  assert.deepEqual([await shown(), await p.locator('.nt-list .mini').count()], ['Angeline the Baker', 0]);
  await p.evaluate(() => dispatchEvent(new HashChangeEvent('hashchange')));
  await p.waitForFunction(() => document.activeElement?.matches('.find'));
  await p.keyboard.type('er');
  assert.deepEqual([await p.inputValue('.find'), await shown()], ['foster', 'Angeline the Baker']);
  await web.done(p);
});
