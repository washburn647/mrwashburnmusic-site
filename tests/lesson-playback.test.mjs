/* Lesson pages' piece player (lesson/player.js): a section, or the whole piece, plays once and
   stops for the student to press play again. Only a loop the teacher draws repeats. And drums and
   rhythms are struck: no pitch, name or color. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';
import { newTune, valueOf, write, line } from '../notation/tune.js';
import { addStaff, nameStaff } from '../notation/staves.js';
import { KIT } from '../notation/sounds.js';
import { toXML } from '../notation/xml.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const bar = (n) => `<measure number="${n}">${n === 1 ? '<attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes><sound tempo="240"/>' : ''}${'<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>'.repeat(4)}</measure>`;
const XML = `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">${[1, 2, 3].map(bar).join('')}</part></score-partwise>`;

let browser, mock;
before(async () => {
  mock = await startMock();
  browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
});
after(async () => {
  await browser?.close();
  await mock?.close();
});

async function open(setup, { xml = XML, mode = 'sheet' } = {}) {
  const page = await (await browser.newContext()).newPage();
  const errors = [], sounds = new Set();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => { const m = /\/sounds\/(.*)\.mp3/.exec(r.url()); if (m) sounds.add(m[1]); });
  await page.goto(mock.base + '/lesson/');
  await page.evaluate(async ({ xml, setup, mode }) => {
    document.body.replaceChildren();
    window.finished = 0;
    const { openPlayer } = await import('/lesson/player.js');
    await openPlayer(document.body, { xml, setup, mode, onFinish: () => { window.finished++; } });
  }, { xml, setup, mode });
  await page.waitForSelector('button.play');
  return { page, errors, sounds };
}

const playing = (page) => page.$eval('button.play', (b) => b.getAttribute('aria-label') === 'Pause');

test('a section plays once, stops, and waits at its start', async () => {
  const { page, errors } = await open({ sec: [['A', 2, 2]] });
  await page.click('.pchips button:nth-child(2)');
  await page.click('button.play');
  assert.ok(await playing(page));
  // One bar at 240 is a second; a loop would still be going.
  await page.waitForFunction(() => document.querySelector('button.play').getAttribute('aria-label') === 'Play', null, { timeout: 5000 });
  await page.waitForTimeout(1500);
  assert.equal(await playing(page), false);
  assert.equal(await page.evaluate(() => window.finished), 0);
  // Play again starts the section over.
  await page.click('button.play');
  assert.ok(await playing(page));
  await page.waitForFunction(() => document.querySelector('button.play').getAttribute('aria-label') === 'Play', null, { timeout: 5000 });
  assert.deepEqual(errors, []);
  await page.context().close();
});

test('the whole piece plays once and does not start over', async () => {
  const { page, errors } = await open({});
  await page.click('button.play');
  await page.waitForFunction(() => window.finished === 1, null, { timeout: 8000 });
  await page.waitForTimeout(1500);
  assert.equal(await playing(page), false);
  assert.equal(await page.evaluate(() => window.finished), 1);
  assert.deepEqual(errors, []);
  await page.context().close();
});

test('a rhythm and drums under a melody are struck: they have no names or colors, and light no keys', async () => {
  const tune = newTune({ title: '', key: 0, measures: 1, tempo: 240 });
  const put = (v, notes) => notes.reduce((pos, [n, len, a = 0]) => write(line(tune, v), pos, { ...valueOf(len), p: [{ n, a }] }).next, { m: 0, i: 0 });
  put(0, [[35, 48], [36, 48], [37, 48], [38, 48]]);
  const sticks = addStaff(tune, 0, { rhythm: true }), drums = addStaff(tune, sticks, { clef: 'drums' });
  nameStaff(tune, sticks, 'Sticks');
  put(sticks, [[34, 48], [34, 48], [34, 96]]);
  const of = (name) => { const { n, a } = KIT.find((x) => x.name === name); return [n, 48, a]; };
  put(drums, [of('Bass drum'), of('Snare'), of('Bass drum'), of('Snare')]);
  const { page, errors, sounds } = await open({ n: 1, c: 1, k: 2 }, { xml: toXML(tune), mode: 'both' });
  assert.deepEqual(await page.$$eval('.nname', (all) => all.map((x) => x.textContent)), ['D', 'E', 'F♯', 'G']);
  const colors = await page.$$eval('.vf-notehead path', (all) => all.map((x) => x.getAttribute('fill')));
  assert.equal(colors.filter((c) => c && !/^(#000000|black)$/i.test(c)).length, 4, colors.join(' '));
  await page.evaluate(() => {
    window.lit = new Set();
    new MutationObserver(() => { for (const k of document.querySelectorAll('.lit, .lit2')) window.lit.add(k.dataset.midi || k.getAttribute('aria-label')); }).observe(document.querySelector('.pkeys'), { subtree: true, attributes: true });
  });
  await page.click('button.play');
  await page.waitForFunction(() => window.finished === 1, null, { timeout: 5000 });
  assert.equal(await page.evaluate(() => window.lit.size), 4);
  assert.deepEqual([...sounds].filter((x) => x.startsWith('hits/')).sort(), ['hits/claves', 'hits/kit-kick', 'hits/kit-snare']);
  assert.deepEqual(errors, []);
  await page.context().close();
});

test('a chord that comes in while a note is held is over its own beat, however a file says when that is', async () => {
  const chord = (root, off = '') => `<harmony><root><root-step>${root}</root-step></root><kind text="7">dominant</kind>${off && `<offset>${off}</offset>`}</harmony>`;
  const held = '<note><pitch><step>C</step><octave>5</octave></pitch><duration>4</duration><type>whole</type></note>', move = (tag, long) => `<${tag}><duration>${long}</duration></${tag}>`;
  const xml = XML.replace(/(<measure number="1">.*?tempo="240"\/>).*?<\/measure>/, `$1${chord('C')}${chord('D', 2)}${chord('E', 3)}${held}</measure>`)
    .replace(/<measure number="2">.*?<\/measure>/, `<measure number="2">${chord('F')}${held}${move('backup', 2)}${chord('G')}${move('forward', 1)}${chord('A')}${move('forward', 1)}</measure>`);
  const { page, errors } = await open({}, { xml });
  const at = await page.$$eval('text', (all) => Object.fromEntries(all.filter((x) => /^[A-G]7$/.test(x.textContent)).map((x) => [x.textContent[0], x.getBoundingClientRect().left])));
  for (const [a, b, c] of ['CDE', 'FGA']) {
    const beat = at[c] - at[b];
    assert.ok(beat > 20 && Math.abs(at[b] - at[a] - 2 * beat) < 6, `${a} ${b} ${c}: ${[a, b, c].map((x) => Math.round(at[x]))}`);
  }
  assert.deepEqual(errors, []);
  await page.context().close();
});
