/* Finding any tool in Notation Station's editor by what it's called: which ones some typing means (notation/called.js) in Node, and the box (tools.js),
   in Chromium. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALSO, seeker } from '../notation/called.js';
import { newTune } from '../notation/tune.js';
import { setTab, usual } from '../notation/tab.js';
import { startFor } from '../notation/starts.js';
import { pack } from '../notation/link.js';
import { music, station, kept, settled, type, fill } from './notation-page.mjs';

/* ---- What some typing means ---- */

const list = (of, place, names) => [{ name: of, place }, ...names.map((name) => ({ name, of, place }))];
const TOOLS = [...['Whole', 'Quarter', 'Eighth', '16th', 'Dot', 'Rest', 'Flat', 'Tie', 'Slur', 'Repeat the last measure'].map((name) => ({ name, place: 'Notes' })), ...['Chord', 'Lyrics', 'Repeat from here', 'Repeat back', 'First ending', 'Take out the note'].map((name) => ({ name, place: 'Music' })),
  ...list('Key', 'Tune', ['C major', 'G major', 'B♭ major', 'G minor', 'B minor', 'F♯ minor']), ...list('Time signature', 'Tune', ['2/2', '3/4', '4/4']), ...list('Pickup', 'Tune', ['No pickup', 'Pickup: 1 beat']), ...list('Tune: sound', 'Sound', ['Piano', 'Fiddle', 'Flute']),
  { name: 'Piano', place: 'Tune' }, { name: 'To G major', also: 'G major', place: 'Transpose' }, { name: 'Up an octave', place: 'Transpose' }, { name: 'Slower', place: 'Sound' }, { name: 'Click', place: 'Sound' }, { name: 'Split the measure', place: 'Measure' }, { name: 'Delete the measure', place: 'Measure' },
  ...['Staccato', 'Fermata', 'Grace note', 'Slide', 'f', 'ff', 'mf', 'Louder', 'Softer'].map((name) => ({ name, place: 'Marks' })), ...['Section', 'D.C.', 'Fine'].map((name) => ({ name, place: 'Form' })), { name: 'Share', place: 'Tune' }, { name: 'Do re mi', also: 'Solfège', place: 'View' }];
const seek = seeker(TOOLS), found = (typed, many = 3) => seek(typed).slice(0, many).map(({ tool, by }) => tool.name + (by ? ` (${by})` : '')).join(', ');

test('a tool’s found by its name, or by what other programs and countries call it, which it says', () => {
  for (const [typed, is] of [
    ['slur', 'Slur'], ['SLU', 'Slur'], ['f', 'f, First ending, F♯ minor'], ['chord', 'Chord'], ['legato', 'Slur (legato)'], ['anacrusis', 'Pickup (anacrusis)'], ['upbeat', 'Pickup (upbeat)'], ['crotchet', 'Quarter (crotchet)'], ['semiquaver', '16th (semiquaver)'],
    ['hairpin', 'Louder (hairpin), Softer (hairpin)'], ['cresc', 'Louder (crescendo)'], ['forte', 'f (forte), mf (mezzo forte)'], ['volta', 'First ending (volta)'], ['da capo', 'D.C. (da capo)'], ['dc', 'D.C.'], ['d.c.', 'D.C.'], ['metronome', 'Click (metronome)'],
    ['mp3', 'Share (MP3)'], ['qr', 'Share (QR code)'], ['8va', 'Up an octave (8va)'], ['solfege', 'Do re mi (Solfège)'], ['kodaly', 'Do re mi (Kodály)'], ['delete bar', 'Delete the measure'], ['bar', 'Repeat the last measure, Split the measure, Delete the measure'], ['delete', 'Delete the measure, Take out the note (delete)'],
    ['repeat', 'Repeat from here, Repeat back, Repeat the last measure'], ['piano', 'Piano, Piano'],
  ]) assert.equal(found(typed), is, typed);
});

test('what there is to choose is there by its own name, with the name of what it’s for or without', () => {
  for (const [typed, is] of [
    ['3/4', '3/4'], ['cut time', '2/2 (cut time)'], ['waltz', '3/4 (waltz)'], ['g major', 'G major, To G major'], ['key g', 'G major, G minor'], ['Bb', 'B♭ major'], ['b flat', 'B♭ major'], ['b♭ major', 'B♭ major'], ['measure', 'Repeat the last measure, Split the measure, Delete the measure'], ['f# minor', 'F♯ minor'], ['transpose g', 'To G major'], ['violin', 'Fiddle (violin)'], ['1 beat', 'Pickup: 1 beat'],
    // Not all of them for the name of what they're for.
    ['key', 'Key, Piano (keyboard), Piano (keyboard)'], ['time sig', 'Time signature, 2/2 (cut time), 4/4 (common time)'],
  ]) assert.equal(found(typed), is, typed);
});

test('small words don’t matter, nor a letter or two that’s wrong; and there may be nothing like it', () => {
  for (const [typed, is] of [
    ['how do I add a slur', 'Slur'], ['key of g', 'G major, G minor'], ['put a fermata on it', 'Fermata'], ['stacato', 'Staccato'], ['fermatta', 'Fermata'], ['cresendo', 'Louder (crescendo)'], ['glisando', 'Slide (glissando)'], ['cord', 'Chord'], ['quater note', 'Quarter'], ['apoggiatura', 'Grace note (appoggiatura)'],
    ['zither', ''], ['mute', ''], ['', ''], ['  ', ''], ['?', ''],
  ]) assert.equal(found(typed, /note/.test(typed) ? 1 : 3), is, typed);
});

/* ---- The box ---- */

const at = station(), BOX = '.ns-finder .find';
/* What it's found: name | other name | where or what for | key. */
const rows = (p) => p.$$eval('.ns-findin li', (all) => all.map((li) => { const s = (q) => li.querySelector(q)?.textContent || ''; return li.querySelector('strong') ? [s('strong'), s('span:not(.pic)'), s('small'), s('kbd')].join('|') : li.textContent; }));
const ask = async (p, text) => { await p.fill(BOX, text); return rows(p); };
const find = async (p, text) => { await p.keyboard.press('?'); await p.keyboard.type(text); await p.keyboard.press('Enter'); };

test('? and a name does it, and the keys are the music’s again', async () => {
  const p = await at.fresh();
  p.setDefaultTimeout(6000);
  await type(p, '5 d f a ?');
  assert.ok(await p.isVisible('.ns-keylist') && !(await p.isVisible('#ns-does')), 'its keys, to begin with');
  await p.keyboard.type('legato');
  assert.deepEqual(await rows(p), ['Slur|legato||S']);
  await p.keyboard.press('Enter');
  await type(p, 'g');
  let tune = await kept(p);
  assert.equal(music(tune)[0], 'D5:48 F#5:48 A5:48 G5:48');
  assert.deepEqual(tune.measures[0].ev.map((e) => !!e.slur), [false, true, false, false]);
  // One in a row that's put away, with the arrows; one that's on says so; and again takes it off.
  await p.keyboard.press('?');
  await p.keyboard.type('accent');
  assert.deepEqual(await rows(p), ['Accent||Marks|Shift+V', 'Strong accent||Marks|Shift+O']);
  await type(p, 'ArrowDown Enter ?');
  await p.keyboard.type('marcato');
  assert.equal(await p.locator('.ns-findin .on strong').textContent(), 'Strong accent');
  assert.deepEqual((await kept(p)).measures[0].ev[3].marks, ['strong-accent']);
  await p.keyboard.press('Enter');
  assert.equal((await kept(p)).measures[0].ev[3].marks, undefined);
  assert.equal(await p.isVisible('[aria-label="Marks"][role=toolbar]'), false);
  // Escape leaves it at once; and Space after a press on the button is a rest.
  await p.click('button[aria-label="Find a tool"]');
  await p.keyboard.type('quar');
  await p.keyboard.press('Escape');
  assert.equal(await p.isVisible('.ns-finder'), false);
  await type(p, '_ c');
  tune = await kept(p);
  assert.equal(music(tune)[1].slice(0, 11), 'r:48 C#6:48');
  // One that can't be done now stays there.
  await p.keyboard.press('?');
  await p.keyboard.type('redo');
  assert.equal(await p.getAttribute('.ns-findin li', 'aria-disabled'), 'true');
  await p.keyboard.press('Enter');
  assert.ok(await p.isVisible('.ns-finder'));
  assert.deepEqual(await ask(p, 'zither'), ['No tool like that']);
  assert.deepEqual((await ask(p, 'select')).slice(0, 3), ['Select|||Shift+← →', 'Select everything|||Ctrl+A', 'Select the measure||Measure|'], 'a key that no button does is there to read');
  await at.done(p);
});

test('a key pressed the moment a box closes is the music’s, before the page has drawn again', async () => {
  const p = await at.fresh();
  p.setDefaultTimeout(6000);
  // The page is held up, so they all come at once when it's free.
  const together = (text) => Promise.all([p.evaluate(() => { const till = performance.now() + 300; while (performance.now() < till); }), ...text.split(' ').map((k) => p.keyboard.press(k))]);
  await p.keyboard.press('?');
  await p.keyboard.type('measure 9');
  await together('Escape 5 d ? m 3 Enter e');
  assert.deepEqual(music(await kept(p)).slice(0, 3), ['D5:48 r:48 r:96', 'r:192', 'E5:48 r:48 r:96']);
  await p.click('.ns-head button:text-is("Print")');
  await p.focus('.ns-printing select, .ns-printing input');
  await together('Escape f');
  assert.equal(music(await kept(p))[2], 'E5:48 F#5:48 r:96');
  await at.done(p);
});

test('keys, times and the rest are chosen from it; and a number’s a measure, or how fast', async () => {
  const p = await at.fresh();
  p.setDefaultTimeout(6000);
  await p.keyboard.press('Escape');
  await find(p, '3/4');
  await find(p, 'key of bb');
  await find(p, 'tempo 132');
  await settled(p);
  let tune = await kept(p);
  assert.deepEqual([tune.time, tune.key, tune.mode, tune.tempo], [[3, 4], -2, 'major', 132]);
  assert.equal(await p.inputValue('[aria-label="Tempo"]'), '132');
  // A list first, and then what's in it.
  await find(p, 'anacrusis');
  assert.equal(await p.getAttribute(BOX, 'placeholder'), 'Pickup');
  assert.equal((await rows(p)).length, 7);
  assert.equal(await p.locator('.ns-findin .on strong').textContent(), 'No pickup');
  await p.keyboard.press('Backspace');
  assert.ok(await p.isVisible('.ns-keylist'), 'and back out of it');
  await p.keyboard.type('pickup');
  await type(p, 'Enter');
  await p.keyboard.type('1 beat');
  await type(p, 'Enter');
  assert.equal((await kept(p)).pickup, 48);
  // The pickup isn't a measure, and there are eight.
  await p.keyboard.press('?');
  assert.deepEqual((await ask(p, '3')).slice(0, 1), ['Go to measure 3|||']);
  assert.ok(!(await ask(p, 'measure 9')).some((x) => /Go to measure/.test(x)));
  await p.keyboard.press('Escape');
  await find(p, 'bar 3');
  await type(p, '5 c');
  await find(p, 'rehearsal letter');
  await find(p, 'beginning');
  await type(p, 'd');
  await find(p, 'go to A');
  await type(p, 'e');
  tune = await kept(p);
  assert.deepEqual(music(tune).map((M) => M.split(' ')[0]).slice(0, 4), ['D5:48', 'r:144', 'r:144', 'Eb5:48']);
  assert.equal(tune.measures[3].sec, 'A');
  await at.done(p);
});

test('every tool there is comes first for its own name, and every other name is for one there is', async () => {
  // Between them these have all the tools: a new tune in the studio, one that can be a round, with chords and a tab, a rhythm, and body percussion.
  const p = await at.fresh({ viewport: { width: 1280, height: 800 } }), tune = newTune({ key: 0, measures: 8 }), names = new Set();
  p.setDefaultTimeout(6000);
  fill(tune, 'C5:48 E5:48 G5:48 E5:48 '.repeat(8).trim());
  tune.measures[0].chords = [{ t: 0, name: 'C' }];
  setTab(tune, 0, usual('guitar', 0, 'major'));
  for (const its of [null, tune, newTune({ measures: 2, rhythm: true }), startFor('body')]) {
    if (its) {
      await p.goto(`${at.mock.base}/notation/#t=${await pack(its)}`);
      await p.click('button:text-is("Edit a copy")');
      await p.waitForSelector('.ns-title');
    }
    await settled(p);
    await p.keyboard.press('Escape');
    await p.keyboard.press('?');
    const got = await p.evaluate(() => {
      const box = document.querySelector('.ns-finder .find'), type = (text) => { box.value = text; box.dispatchEvent(new Event('input')); return [...document.querySelectorAll('.ns-findin li[role=option]')].map((li) => ['strong', 'small'].map((q) => li.querySelector(q)?.textContent || '').join('|')); };
      const all = new Set([...'abcdefghijklmnopqrstuvwxyz0123456789'].flatMap((a) => type(a))), late = [];
      for (const x of all) { const [name, of] = x.split('|'), k = type(`${name}`).filter((y) => y.split('|')[0] === name).indexOf(x), first = type(name)[0]; if (k < 0 || first.split('|')[0].toLowerCase() !== name.toLowerCase()) late.push(`${name} | ${of}: ${first}`); }
      return { all: [...all], late };
    });
    assert.deepEqual(got.late.filter((x) => !/^\d+[×/]/.test(x)), []);
    for (const x of got.all) names.add(x.split('|')[0]);
    // And by what it's called elsewhere: all of these are names that a tool here has.
    for (const name of await p.evaluate((keys) => keys.filter((name) => { const box = document.querySelector('.ns-finder .find'); box.value = name; box.dispatchEvent(new Event('input')); return [...document.querySelectorAll('.ns-findin strong')].some((x) => x.textContent === name); }), Object.keys(ALSO))) names.add(name);
    await p.keyboard.press('Escape');
  }
  const here = [...names], has = (key) => names.has(key) || here.some((x) => x.startsWith(key.replace('…', ' ')) && /…$/.test(key)) || here.some((x) => x.split(': ').includes(key));
  assert.deepEqual(Object.keys(ALSO).filter((key) => !has(key)), []);
  assert.ok(here.length > 250, `${here.length}`);
  await at.done(p);
});

test('on an iPad there’s every tool to look through, and a tap does it, with only the first tools out', async () => {
  const p = await at.page({ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true });
  p.setDefaultTimeout(6000);
  await p.goto(`${at.mock.base}/notation/#new`);
  await p.waitForSelector('.ns[data-drawn]');
  for (const name of ['C5', 'D5']) await p.tap(`.ns-piano [aria-label="${name}"], .ns-piano [value="${{ C5: 72, D5: 74 }[name]}"]`);
  await p.tap('[aria-label="Find a tool"]');
  assert.deepEqual(await p.$$eval('.ns-findin .of', (all) => all.map((x) => x.textContent)), ['Notes', 'Music', 'Measure', 'Staff', 'Tune', 'Transpose', 'Arrange', 'Sound', 'View', 'Marks', 'Form', 'From here', 'Credits', 'What’s selected']);
  assert.equal(await p.locator('.ns-findin kbd').count(), 0, 'with no keys, where there’s no keyboard');
  await p.fill(BOX, 'short');
  await p.tap('.ns-findin li:has-text("Staccato")');
  assert.deepEqual((await kept2(p)).measures[0].ev[1].marks, ['staccato']);
  assert.equal(await p.isVisible('[data-id="staccato"]'), false);
  // Over the tablet's own keyboard.
  await p.tap('[aria-label="Find a tool"]');
  await p.evaluate(() => { Object.defineProperty(visualViewport, 'height', { configurable: true, value: 420 }); visualViewport.dispatchEvent(new Event('resize')); });
  assert.ok(await p.evaluate(() => document.querySelector('.ns-findin').getBoundingClientRect().bottom) <= 420);
  await p.evaluate(() => { delete visualViewport.height; visualViewport.dispatchEvent(new Event('resize')); });
  // What's in a menu that isn't out comes out, and all its row with it.
  await p.fill(BOX, 'transpose');
  await p.tap('.ns-findin li >> nth=0');
  assert.ok(await p.isVisible('button:text-is("Up an octave")'));
  assert.equal(await p.getAttribute('button:text-is("More")', 'aria-pressed'), 'true');
  // With a keyboard on it, the keys are there too.
  await p.keyboard.press('Escape');
  await p.keyboard.press('?');
  assert.ok(await p.isVisible('.ns-keylist'));
  await at.done(p);
});
const kept2 = async (p) => { await p.waitForTimeout(600); return p.evaluate(async () => (await (await import('/notation/store.js')).store('mwm-tunes').all())[0].tune); };

test('an activity has only its own tools, so there’s none to find', async () => {
  const p = await at.page({ viewport: { width: 1280, height: 800 } });
  await p.goto(`${at.mock.base}/notation/#t=${await pack(newTune({ measures: 4 }), { notes: null, with: 'q ee', bars: 4 })}`);
  await p.waitForSelector('.ns.doing[data-drawn]');
  assert.equal(await p.locator('.ns-findb').count(), 0);
  await p.keyboard.press('?');
  assert.equal(await p.locator('dialog').count(), 0);
  await at.done(p);
});
