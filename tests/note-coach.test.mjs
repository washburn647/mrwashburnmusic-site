/* Mr. Washburn's face beside a student's note cards (lesson/coach.js): the instruction in a
   speech bubble on the first card, a happy or sad face for each answer, a waiting face when a
   card sits, and his recorded lines listed in the Recorder's Narration. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const RIGHT = ['happy', 'excited', 'amazed', 'goofy-grin'];
const WRONG = ['sad', 'cringe', 'worried'];

let browser, mock;
before(async () => {
  mock = await startMock({ headers: true });
  browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
});
after(async () => {
  await browser?.close();
  await mock?.close();
});

async function open(deck, { clock = false } = {}) {
  const page = await (await browser.newContext({ viewport: { width: 1000, height: 760 } })).newPage();
  if (clock) await page.clock.install();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => { if (r.url().includes('/lesson/faces/') && !r.ok()) errors.push(`${r.status()} ${r.url()}`); });
  await page.goto(mock.base + '/lesson/');
  await page.evaluate(async (deck) => {
    document.body.replaceChildren();
    const { openPractice } = await import('/lesson/practice.js');
    await openPractice(document.body, deck, { title: 'Notes' });
  }, deck);
  return { page, errors };
}

const faceName = (page) => page.$eval('.gface', (i) => i.getAttribute('src').split('/').pop().replace('.webp', ''));
const NOTES = { k: 'n', f: 'g', r: ['C4', 'E4', 'G4'], y: 0, o: 1, g: 4 };

test('the first card asks in a speech bubble, then the face reacts to each answer', async () => {
  const { page, errors } = await open(NOTES);
  await page.click('.gmode');
  await page.waitForSelector('.gcoach .gface');
  assert.equal(await page.$eval('.gbubble', (b) => !b.hidden && b.textContent), 'Click the right note!');
  assert.equal(await faceName(page), 'chatty');
  // The face sits to the right of the card.
  const [card, coach] = await Promise.all(['.gcard', '.gcoach'].map((s) => page.$eval(s, (e) => [e.offsetLeft, e.offsetLeft + e.offsetWidth])));
  assert.ok(coach[0] >= card[1], 'face is right of the card');

  // Answer (right or wrong, whichever the first letter is) and read the face.
  await page.click('.ganswers button:nth-child(1)');
  const ok = await page.$eval('.ganswers button:nth-child(1)', (b) => b.classList.contains('right'));
  assert.equal(await page.$eval('.gbubble', (b) => b.hidden), true);
  assert.ok((ok ? RIGHT : WRONG).includes(await faceName(page)), `face for ${ok ? 'right' : 'wrong'}`);

  // Next card: calm, no bubble.
  await page.waitForFunction(() => document.querySelector('.gcoach')?.dataset.mood === 'idle', null, { timeout: 4000 });
  assert.equal(await faceName(page), 'calm');
  assert.equal(await page.$eval('.gbubble', (b) => b.hidden), true);

  assert.deepEqual(errors, []);
  await page.context().close();
});

test('right and wrong answers each get their own faces', async () => {
  const { page, errors } = await open({ ...NOTES, r: ['G4'] });
  await page.click('.gmode');
  await page.waitForSelector('.ganswers button');
  await page.click('.ganswers button:has-text("G")');
  assert.ok(RIGHT.includes(await faceName(page)));
  assert.equal(await page.$eval('.gcoach', (e) => e.classList.contains('bounce')), true);
  await page.waitForFunction(() => document.querySelector('.gcoach')?.dataset.mood === 'idle', null, { timeout: 4000 });
  await page.click('.ganswers button:has-text("A")');
  assert.ok(WRONG.includes(await faceName(page)));
  assert.equal(await page.$eval('.gcoach', (e) => e.classList.contains('droop')), true);
  assert.deepEqual(errors, []);
  await page.context().close();
});

test('a card left a while gets the waiting faces', async () => {
  const { page, errors } = await open({ ...NOTES, r: ['G4'] }, { clock: true });
  await page.click('.gmode');
  await page.waitForSelector('.ganswers button');
  await page.clock.runFor(7500);
  assert.equal(await page.$eval('.gcoach', (e) => e.dataset.mood), 'wait');
  assert.ok(['thinking', 'puzzled'].includes(await faceName(page)));
  assert.equal(await page.$eval('.gbubble', (b) => b.hidden), true);
  await page.clock.runFor(9000);
  assert.equal(await faceName(page), 'suspicious');
  assert.deepEqual(errors, []);
  await page.context().close();
});

test('only note decks get the face', async () => {
  const { page, errors } = await open({ k: 'r', p: ['rhythm/2-4/q-ee'], o: 1, g: 0, q: 80 });
  await page.click('.gmode');
  await page.waitForSelector('.gcard');
  assert.equal(await page.$('.gcoach'), null);
  assert.deepEqual(errors, []);
  await page.context().close();
});

test('his lines are listed for the Recorder, with ids that never clash', async () => {
  const page = await (await browser.newContext()).newPage();
  await page.goto(mock.base + '/lesson/');
  const ids = await page.evaluate(async () => {
    const [{ NOTE_LINES }, { LINES }] = await Promise.all([import('/lesson/coach.js'), import('/musician-maker/narration.js')]);
    return { note: NOTE_LINES.map((l) => [l.id, l.group, l.text]), game: LINES.map((l) => l.id) };
  });
  const all = [...ids.note.map(([id]) => id), ...ids.game];
  assert.equal(new Set(all).size, all.length);
  assert.ok(ids.note.every(([, group, text]) => group === 'Note cards' && text));
  for (const l of 'ABCDEFG') assert.ok(ids.note.some(([id]) => id === `cards-${l}`));
  await page.context().close();
});
