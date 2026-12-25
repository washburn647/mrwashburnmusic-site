/* Notation Station's big screen (notation/big.js), in Chromium: a tune with nothing else round it, as big as fits;
   the pages it has when it's long; and measures that are covered up (notation/cover.js). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import * as S from '../notation/staves.js';
import { shapesFor } from '../notation/chords.js';
import { pack } from '../notation/link.js';
import { fill, station, type, kept, settled } from './notation-page.mjs';

const at = station();
const ODE = ['E5:48 E5:48 F5:48 G5:48', 'G5:48 F5:48 E5:48 D5:48', 'C5:48 C5:48 D5:48 E5:48', 'E5:72 D5:24 D5:96', 'E5:48 E5:48 F5:48 G5:48', 'G5:48 F5:48 E5:48 D5:48', 'C5:48 C5:48 D5:48 E5:48', 'D5:72 C5:24 C5:96'];
const ode = (measures = 8, about = {}) => { const t = T.newTune({ title: 'Ode to Joy', key: 0, measures, tempo: 200 }); fill(t, Array.from({ length: measures }, (_, m) => ODE[m % 8]).join(' ')); return Object.assign(t, about); };
/* As big as fits, once it is. */
const drawn = async (p) => { const el = p.locator('.ns-stage .ns'); await p.waitForSelector('.ns-stage .ns[data-drawn]'); for (let was = null; ;) { const now = await el.getAttribute('data-drawn'); if (now === was) return; was = now; await p.waitForTimeout(200); } };
/* A shared tune, on the big screen. */
async function big(tune, viewport = { width: 1280, height: 720 }) {
  const p = await at.page({ viewport });
  await p.goto(`${at.mock.base}/notation/#t=${await pack(tune)}`);
  await p.waitForSelector('.ns-view[data-drawn]');
  await p.click('button:text-is("Present")');
  await drawn(p);
  return p;
}
/* The button lets go of the keys just after. */
const press = async (p, name) => { await p.click(`.ns-stage button:text-is("${name}")`); await p.waitForTimeout(30); };
const size = (p) => p.locator('.ns-stage .ns-look .ns-rate').textContent();
const down = (p) => p.evaluate(() => { const s = document.querySelector('.ns-stage'); return [Math.round(s.scrollTop), s.scrollHeight - s.clientHeight]; });
const covered = (p) => p.$$eval('.ns-stage .ns-covers div', (list) => list.map((x) => Number(x.dataset.m)).sort((a, b) => a - b));
/* Where each line of music is on the screen: [its top, its bottom]. */
const lines = (p) => p.$$eval('.ns-stage .staffline', (list) => list.map((x) => { const r = x.getBoundingClientRect(); return [r.top, r.bottom]; }));
const bar = (p) => p.evaluate(() => document.querySelector('.ns-stage .ns-foot').getBoundingClientRect().top);

test('from the editor and back: nothing under it can be pressed or typed into', async () => {
  const p = await at.fresh({ viewport: { width: 1280, height: 720 } });
  await type(p, '5 d e f');
  await p.click('button:text-is("Present")');
  await drawn(p);
  assert.equal(await p.locator('.ns-stage .vf-stavenote').count(), 4, 'one measure of it, with its rest, and none of the empty ones');
  assert.equal(await p.evaluate(() => document.fullscreenElement?.className), 'ns-stage');
  assert.equal(await p.evaluate(() => [...document.body.children].every((x) => x.inert || x.matches('.ns-stage'))), true);
  await type(p, 'g a');
  await press(p, '×');
  assert.equal(await p.locator('.ns-stage, [inert]').count(), 0);
  assert.equal(await p.evaluate(() => document.fullscreenElement), null);
  await type(p, 'b');
  const { measures } = await kept(p);
  assert.deepEqual(measures[0].ev.map((e) => e.p.map((x) => x.n % 7).join()), ['1', '2', '3', '6'], 'D, E, F and then B');
  await at.done(p);
});

test('it’s as big as fits, whatever there is of it', async () => {
  const quick = (list, measures) => { const t = T.newTune({ title: 'Quick', key: 0, measures }); fill(t, list.join(' ')); return t; }, notes = (count, d) => Array.from({ length: count }, (_, k) => `${['D5', 'E5', 'G5', 'A5', 'B5'][k % 5]}:${d}`);
  const piano = ode(), left = S.addStaff(piano, 0, { clef: 'bass', brace: true });
  fill(T.line(piano, left), Array(8).fill('C3:96 G3:96').join(' '));
  const strummed = ode();
  ['C', 'G7', 'Am', 'F'].forEach((name, m) => T.setChord(strummed, { m, t: 0 }, name));
  strummed.shapes = shapesFor(strummed, 'guitar');
  const p = await big(ode(4));
  const show = async (tune) => {
    await press(p, '×');
    await p.goto('about:blank');
    await p.goto(`${at.mock.base}/notation/#t=${await pack(tune)}`);
    await p.waitForSelector('.ns-view[data-drawn]');
    await p.click('button:text-is("Present")');
    await drawn(p);
  };
  /* All of it's on the screen, with nothing to scroll to; so many lines, and its size. */
  const whole = async (says, count) => {
    const all = await lines(p), [, more] = await down(p);
    assert.ok(all.at(-1)[1] < await bar(p) && more <= 1, `${says}: all of it is there`);
    assert.equal(all.length, count, says);
    return parseFloat(await size(p));
  };
  assert.ok(await whole('four measures', 1) >= 200);
  await show(ode(2));
  assert.ok(await whole('two measures', 1) >= 300);
  await show(ode());
  const music = await whole('eight', 2);
  assert.ok(music >= 200);
  await show(strummed);
  assert.ok(await whole('with its chords’ shapes', 2) >= 150);
  assert.equal(await p.locator('.ns-stage .ns-chords > button').count(), 4);
  await show(piano);
  assert.ok(await whole('two hands', 4) >= 115);
  // The words under it, if they fit with it; or else they're on the next page.
  await show(ode(8, { below: 'A verse' }));
  assert.ok(await whole('a verse', 2) <= music);
  assert.ok(await p.evaluate(() => document.querySelector('.ns-stage .ns-under').getBoundingClientRect().bottom < document.querySelector('.ns-stage .ns-foot').getBoundingClientRect().top));
  // What's full of notes has two measures on a line rather than four that nobody can read.
  await show(quick(notes(128, 12), 8));
  assert.equal(await size(p), '150%');
  assert.equal((await lines(p)).length, 4);
  // A window that's another shape has it another size; F leaves the full screen, and it stays.
  await show(ode());
  await p.keyboard.press('f');
  await p.waitForFunction(() => !document.fullscreenElement);
  await p.setViewportSize({ width: 700, height: 900 });
  await drawn(p);
  assert.ok(await whole('a narrow window, with two on a line', 4) < music);
  await at.done(p);
});

test('a long one has pages, which the arrows and a clicker turn', async () => {
  const p = await big(ode(32));
  const [, end] = await down(p);
  assert.ok(end > 300);
  /* What's whole on the screen, as the lines' numbers. */
  const seen = async () => { const low = await bar(p); return (await lines(p)).flatMap(([top, bottom], k) => (top >= 0 && bottom <= low ? [k] : [])); };
  const pages = [await seen()];
  assert.ok(pages[0].length >= 2);
  for (const key of ['PageDown', 'ArrowRight', 'ArrowDown', 'PageDown', 'PageDown']) { await p.keyboard.press(key); pages.push(await seen()); }
  assert.deepEqual([...new Set(pages.flat())], [0, 1, 2, 3, 4, 5, 6, 7], 'each line is whole on some page');
  assert.ok(pages[1][0] === pages[0].at(-1) + 1, 'a page starts with the line after the one before');
  assert.deepEqual(await down(p), [end, end]);
  for (const key of ['PageUp', 'ArrowLeft', 'ArrowUp', 'PageUp', 'PageUp']) await p.keyboard.press(key);
  assert.equal((await down(p))[0], 0);
  // Another size is theirs to pick, till they ask for as big as fits again.
  const was = await size(p);
  await p.click('.ns-stage summary:text-is("View")');
  await p.click('.ns-stage [aria-label="Smaller"]');
  await drawn(p);
  assert.notEqual(await size(p), was);
  assert.equal(await p.evaluate(() => localStorage.getItem('notation-size')), null, 'which isn’t the editor’s');
  await p.click('.ns-stage .ns-look .ns-rate');
  await drawn(p);
  assert.equal(await size(p), was);
  // Escape shuts the menu, then stops it playing, then closes it.
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('.ns-stage details[open]').count(), 0);
  await p.keyboard.press('Space');
  await p.waitForSelector('.ns-stage .ns-now:not([hidden])');
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('.ns-stage .ns-play').textContent(), 'Play');
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('.ns-stage').count(), 0);
  await at.done(p);
});

test('measures are covered up: one more, all of them, and shown again one after another', async () => {
  const sung = ode();
  for (const M of sung.measures) for (const e of M.ev) if (e.p.length) e.ly = [{ t: 'jog' }];
  const p = await big(sung);
  assert.equal(await p.locator('.ns-stage button:text-is("One more")').isVisible(), false);
  const tap = async (m) => { const box = await p.evaluate((m) => { const all = [...document.querySelectorAll('.ns-stage .vf-measure')][m].getBoundingClientRect(); return [all.x + 0.6 * all.width, all.y + all.height / 2]; }, m); await p.mouse.click(...box); };
  await press(p, 'Cover');
  await tap(2);
  await tap(5);
  assert.deepEqual(await covered(p), [2, 5]);
  assert.equal(await p.locator('.ns-stage .ns-play').textContent(), 'Play', 'a tap covers one, and doesn’t play from it');
  // Every note of it and its words are under its cover, and its barline isn't.
  const under = await p.evaluate(() => {
    const c = document.querySelector('.ns-covers [data-m="2"]').getBoundingClientRect(), m = [...document.querySelectorAll('.ns-stage .vf-measure')][2], on = (r) => r.left >= c.left && r.right <= c.right && r.top >= c.top && r.bottom <= c.bottom;
    const words = [...document.querySelectorAll('.ns-stage svg text')].filter((x) => x.textContent === 'jog').map((x) => x.getBoundingClientRect()), notes = [...m.querySelectorAll('.vf-stavenote')].map((x) => x.getBoundingClientRect());
    return [notes.every(on), words.filter(on).length, words.filter((r) => !on(r) && r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top).length];
  });
  assert.deepEqual(under, [true, 4, 0]);
  await tap(2);
  assert.deepEqual(await covered(p), [5]);
  for (let k = 0; k < 3; k++) await press(p, 'One more');
  assert.equal((await covered(p)).length, 4);
  await press(p, 'All');
  assert.equal((await covered(p)).length, 8);
  await p.click('.ns-stage h1');
  assert.equal(await p.locator('.ns-stage h1.covered').count(), 1);
  // A clicker shows them in order, and the way back covers them.
  await type(p, 'ArrowRight PageDown ArrowRight');
  assert.deepEqual(await covered(p), [3, 4, 5, 6, 7]);
  await type(p, 'ArrowLeft');
  assert.deepEqual(await covered(p), [2, 3, 4, 5, 6, 7]);
  // They stay over the same ones at another size.
  await p.keyboard.press('f');
  await p.waitForFunction(() => !document.fullscreenElement);
  await p.setViewportSize({ width: 1000, height: 700 });
  await drawn(p);
  assert.deepEqual(await covered(p), [2, 3, 4, 5, 6, 7]);
  await press(p, 'None');
  assert.deepEqual(await covered(p), []);
  assert.equal(await p.locator('.ns-stage h1.covered').count(), 0);
  // As it plays, each goes as the music gets to it, and they're all back when it stops.
  await press(p, 'As it plays');
  await p.keyboard.press('Space');
  await p.waitForFunction(() => document.querySelectorAll('.ns-stage .ns-covers div').length === 2);
  assert.deepEqual(await covered(p), [0, 1]);
  await p.keyboard.press('Space');
  assert.deepEqual(await covered(p), []);
  await press(p, 'Cover');
  assert.equal(await p.locator('.ns-stage button:text-is("One more")').isVisible(), false);
  await at.done(p);
});

test('the next covered measure is brought into sight, and the browser’s Back closes it', async () => {
  const p = await big(ode(32));
  await press(p, 'Cover');
  await press(p, 'All');
  /* The last of those shown is in sight, over the buttons. */
  const shown = () => p.evaluate(() => { const next = document.querySelectorAll('.ns-stage .ns-covers div')[0], m = next ? Number(next.dataset.m) - 1 : 31, r = [...document.querySelectorAll('.ns-stage .vf-measure')][m].getBoundingClientRect(); return r.top >= 0 && r.bottom <= document.querySelector('.ns-stage .ns-foot').getBoundingClientRect().top; });
  for (let k = 0; k < 32; k++) { await p.keyboard.press('ArrowRight'); assert.equal(await shown(), true, `measure ${k + 1}`); }
  assert.deepEqual(await covered(p), []);
  await p.evaluate(() => { location.hash = '#new'; });
  await p.waitForSelector('.ns[data-drawn]:not(.ns-view)');
  assert.equal(await p.locator('.ns-stage, [inert]').count(), 0);
  await settled(p);
  await at.done(p);
});
