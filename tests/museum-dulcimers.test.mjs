/* The Instrument Museum's harpsichord, mountain dulcimer, hammered dulcimer and harmonica, in
   Chromium: every string, course and hole plays the note it should where it is drawn. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';
import { byId } from '../museum/data.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const full = (m) => `${NAMES[m % 12]}${Math.floor(m / 12) - 1}`;

let browser, mock, page;
const errors = [];
before(async () => {
  mock = await startMock();
  browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
});
after(async () => {
  await browser.close();
  await mock.close();
});

async function open(pg, id) {
  await pg.goto(`${mock.base}/museum/#${id}`);
  await pg.reload();
  await pg.waitForFunction(() => !document.getElementById('stage').classList.contains('loading')
    && document.querySelector('#stage canvas'), null, { timeout: 15000 });
}
const at = (pg, ...where) => pg.evaluate((w) => {
  const c = document.querySelector('#stage canvas');
  const p = c.museumAt(...w);
  const r = c.getBoundingClientRect();
  return { x: r.left + p.u, y: r.top + p.v };
}, where);
const readout = (pg) => pg.evaluate(() => document.getElementById('nn').textContent);
const press = async (pg, p) => { await pg.mouse.move(p.x, p.y); await pg.mouse.down(); };
async function tap(pg, ...where) {
  await press(pg, await at(pg, ...where));
  const n = await readout(pg);
  await pg.mouse.up();
  return n;
}
async function onPhone(id, fn) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const phone = await ctx.newPage();
  phone.on('pageerror', (e) => errors.push(e.message));
  await open(phone, id);
  await fn(phone);
  await ctx.close();
}

test('the harpsichord plays its keys and its strings, with the lute stop off and on', async () => {
  await open(page, 'harpsichord');
  for (const lute of [false, true]) {
    if (lute) await page.getByRole('button', { name: 'Lute stop' }).click();
    for (const m of [60, 61, 64]) {
      assert.equal(await tap(page, m), full(m));
      assert.equal(await tap(page, m, 'inside'), full(m), 'its string');
    }
  }
  assert.deepEqual(errors, []);
});

test('the mountain dulcimer: D A D, the melody nearest the player, frets that skip half steps, and slides', async () => {
  const check = async (pg, side) => {
    const spots = [];
    for (const [i, m] of byId['mountain-dulcimer'].opts.strings.entries()) {
      assert.equal(await tap(pg, 'string', i), full(m), `string ${i + 1}`);
      spots.push(side(await at(pg, 'string', i)));
    }
    assert.ok(spots[0] < spots[1] && spots[1] < spots[2], 'the bass farthest from the player');
    const scale = [62, 64, 66, 67, 69, 71, 72, 73, 74];
    for (const [f, m] of scale.entries()) assert.equal(await tap(pg, 'fret', 2, f), full(m), `fret ${f}`);
  };
  await open(page, 'mountain-dulcimer');
  await check(page, (p) => p.y);
  await press(page, await at(page, 'fret', 2, 2));
  const to = await at(page, 'fret', 2, 4);
  await page.mouse.move(to.x, to.y, { steps: 4 });
  assert.equal(await readout(page), 'A4', 'the note slides with the finger');
  await page.mouse.up();
  await onPhone('mountain-dulcimer', (pg) => check(pg, (p) => -p.x));
  assert.deepEqual(errors, []);
});

test('the hammered dulcimer: every course plays its note, a fifth higher left of the treble bridge, and holding rolls', async () => {
  const { treble, bass } = byId['hammered-dulcimer'].opts;
  const check = async (pg) => {
    for (const [k, m] of treble.entries()) {
      assert.equal(await tap(pg, 'right', k), full(m), `treble ${k + 1}, right`);
      assert.equal(await tap(pg, 'left', k), full(m + 7), `treble ${k + 1}, left`);
    }
    for (const [k, m] of bass.entries()) assert.equal(await tap(pg, 'bass', k), full(m), `bass ${k + 1}`);
  };
  await open(page, 'hammered-dulcimer');
  await check(page);
  await onPhone('hammered-dulcimer', check);
  // held, the hammers go on striking: count the notes started
  await page.evaluate(() => {
    window.started = 0;
    const { start } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function (...a) { window.started++; return start.apply(this, a); };
  });
  await press(page, await at(page, 'right', 4));
  await page.waitForFunction(() => window.started >= 4, null, { timeout: 5000 });
  await page.mouse.up();
  const n = await page.evaluate(() => window.started);
  await page.waitForTimeout(300);
  assert.ok(await page.evaluate(() => window.started) <= n + 1, 'and stop when let go');
  assert.deepEqual(errors, []);
});

test('the harmonica: each hole plays one note blown and another drawn, never both at once, and chords fill three holes', async () => {
  const { blow, draw } = byId.harmonica.opts;
  const reeds = () => page.evaluate(() => document.querySelector('#stage canvas').museumReeds());
  await open(page, 'harmonica');
  for (let i = 0; i < 10; i++) {
    assert.equal(await tap(page, 'blow', i), full(blow[i]), `hole ${i + 1}, blown`);
    assert.equal(await tap(page, 'draw', i), full(draw[i]), `hole ${i + 1}, drawn`);
  }
  assert.deepEqual(await reeds(), [], 'silent when the breath stops');
  await page.keyboard.down('4');
  await page.keyboard.down('5');
  assert.deepEqual(await reeds(), ['blow3', 'blow4']);
  await page.keyboard.down('r');
  assert.deepEqual(await reeds(), ['draw3'], 'drawing stops the holes being blown');
  for (const k of ['4', '5', 'r']) await page.keyboard.up(k);
  assert.deepEqual(await reeds(), []);
  await page.getByRole('button', { name: 'Chords' }).click();
  for (const [hole, want] of [[0, ['blow0', 'blow1', 'blow2']], [4, ['blow3', 'blow4', 'blow5']], [9, ['blow7', 'blow8', 'blow9']]]) {
    await press(page, await at(page, 'blow', hole));
    assert.deepEqual(await reeds(), want);
    await page.mouse.up();
  }
  assert.deepEqual(errors, []);
});
