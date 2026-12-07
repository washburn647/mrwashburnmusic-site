/* Lesson pages' piece player (lesson/player.js): a section, or the whole piece, plays once and
   stops for the student to press play again. Only a loop the teacher draws repeats. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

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

async function open(setup) {
  const page = await (await browser.newContext()).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(mock.base + '/lesson/');
  await page.evaluate(async ({ xml, setup }) => {
    document.body.replaceChildren();
    window.finished = 0;
    const { openPlayer } = await import('/lesson/player.js');
    await openPlayer(document.body, { xml, setup, mode: 'sheet', onFinish: () => { window.finished++; } });
  }, { xml: XML, setup });
  await page.waitForSelector('button.play');
  return { page, errors };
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
