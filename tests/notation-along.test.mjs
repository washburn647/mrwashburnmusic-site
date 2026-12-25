/* Playing along with a shared tune (notation/along.js), in Chromium: what's lit and what's next on a piano, bars, a neck,
   a recorder and drums; and the music waiting for them, by the screen, the letters and a MIDI keyboard. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import * as S from '../notation/staves.js';
import { colorOf } from '../notation/names.js';
import { pack, forPlayer, split } from '../notation/link.js';
import { n, fill, station, settled } from './notation-page.mjs';

const BUNS = 'B4:48 A4:48 G4:96 B4:48 A4:48 G4:96 G4:24 G4:24 G4:24 G4:24 A4:24 A4:24 A4:24 A4:24 B4:48 A4:48 G4:96';
const tune = (notes, about = {}) => { const t = T.newTune({ title: 'Buns', key: 1, measures: 1 }); fill(t, notes); return Object.assign(t, about); };
const at = station();
/* A shared tune, open, with what's after it in the address. */
async function open(t, more = '', opts = {}) {
  const p = await at.page({ viewport: { width: 1100, height: 760 }, ...opts });
  await show(p, t, more);
  return p;
}
async function show(p, t, more = '') {
  await p.goto('about:blank');
  await p.goto(`${at.mock.base}/notation/#t=${await pack(t)}${more}`);
  await p.waitForSelector('.ns-view[data-drawn]');
  await settled(p);
}
/* The button lets go of the keys just after. */
const press = async (p, name, where = '.ns') => { await p.click(`${where} button:text-is("${name}")`); await p.waitForTimeout(30); };
const view = async (p, label, value) => { await p.click('summary:text-is("View")'); await p.selectOption(`.ns-look [aria-label="${label}"]`, value); await p.click('summary:text-is("View")'); await settled(p); };
/* What's lit and what has a ring, by name. */
const lit = (p, where = '.ns-along') => p.evaluate((where) => ['on', 'next'].map((is) => [...document.querySelectorAll(`${where} button.${is}`)].map((x) => x.ariaLabel).join(' ')).join(' > '), where);
const next = async (p) => (await lit(p)).replace(/^.*> /, '');
const after = (p) => p.evaluate(() => location.hash.replace(/^#t=[\w-]+/, ''));
const plays = async (p, letters) => { for (const k of letters) await p.keyboard.press(k); };
const measure = async (p, m) => { const r = await p.evaluate(() => { const b = document.querySelector('.ns-paper').getBoundingClientRect(); return [...document.querySelectorAll('.ns-paper .vf-stavenote')].map((x) => { const y = x.getBoundingClientRect(); return [y.left + y.width / 2, b.top + 90]; }); }); await p.mouse.click(...r[m]); };

test('a link can have an instrument out', () => {
  for (const as of [{ v: '', is: '', on: 'piano' }, { v: 1, is: 'ukulele', on: 'own' }, { v: '', is: '' }]) assert.deepEqual(split(`eJxA${forPlayer(as)}`), ['eJxA', as]);
  assert.equal(forPlayer({ v: '', is: '', on: 'bars' }), '&on=bars');
});

test('a piano shows what sounds and what’s next, from the address too, and stays out for the next tune', async () => {
  const p = await open(tune(BUNS, { tempo: 60 }));
  assert.deepEqual([await p.isVisible('.ns-along'), await after(p)], [false, '']);
  await press(p, 'Play along');
  assert.deepEqual([await lit(p), await after(p)], [' > B4', '&on=piano']);
  assert.deepEqual(await p.$$eval('.ns-along .w', (l) => [l[0].ariaLabel, l.at(-1).ariaLabel, l.map((x) => x.textContent).join('')]), ['F4', 'E6', 'FGABCDEFGABCDE'], 'two octaves, from a C or an F');
  await p.keyboard.press('Space');
  await p.waitForSelector('.ns-along .on');
  assert.equal(await lit(p), 'B4 > A4');
  await p.waitForFunction(() => document.querySelector('.ns-along .on')?.ariaLabel === 'G4');
  assert.equal(await lit(p), 'G4 > B4');
  await p.keyboard.press('Space');
  assert.equal(await lit(p), ' > B4');
  // Another tune has it out, and one that's been put away stays away.
  await show(p, tune('C4:48 E4:48 G4:48 C6:48', { key: 0 }));
  assert.deepEqual([await lit(p), await p.$$eval('.ns-along .w', (l) => [l[0].ariaLabel, l.at(-1).ariaLabel])], [' > C4', ['C4', 'E6']]);
  await press(p, 'Play along');
  await show(p, tune(BUNS));
  assert.deepEqual([await p.isVisible('.ns-along'), await after(p)], [false, '']);
  await show(p, tune(BUNS), '&on=bars');
  assert.deepEqual(await p.$$eval('.ns-along .ns-bars button', (l) => l.map((x) => x.textContent)), ['G', 'A', 'B']);
  await at.done(p);
});

test('a piano’s hands are told apart, and what’s held on stays lit without being struck again', async () => {
  const t = tune('E4:48 D4:48 C4:48 D4:48', { key: 0, tempo: 60 }), v = S.addStaff(t, 0, { clef: 'bass', brace: true });
  fill(T.line(t, v), 'C3:192');
  const p = await open(t, '&on=piano');
  const hands = () => p.$$eval('.ns-along :is(.on, .next)', (l) => l.map((x) => `${x.ariaLabel}${x.classList.contains('left') ? ' left' : ''}${x.classList.contains('next') ? ' next' : ''}`));
  assert.deepEqual(await hands(), ['C3 left next', 'E4 next']);
  await p.keyboard.press('Space');
  await p.waitForFunction(() => document.querySelector('.ns-along [aria-label="D4"].on'));
  assert.deepEqual(await hands(), ['C3 left', 'C4 next', 'D4'], 'the left one is still down');
  await at.done(p);
});

test('bars are only the notes there are, in their colors and names; their own instrument is there when they’ve said what it is', async () => {
  const p = await open(tune(BUNS, { names: 'solfa', colors: true }), '&on=bars'), kinds = () => p.$$eval('.ns-along select option', (l) => l.map((x) => x.textContent + (x.selected ? '*' : '')));
  const color = (at) => p.$eval(`.ns-along ${at}`, (x) => getComputedStyle(x).getPropertyValue('--bar'));
  assert.deepEqual([await p.$$eval('.ns-along .ns-bars button', (l) => l.map((x) => x.textContent)), await color('[aria-label="G4"]'), await kinds()], [['do', 're', 'mi'], colorOf(n('G4')), ['Piano', 'Bars*', 'Just the music']]);
  await view(p, 'Your instrument', 'ukulele');
  assert.deepEqual([await kinds(), await lit(p), await after(p)], [['Ukulele*', 'Piano', 'Bars', 'Just the music'], ' > String 1, fret 2', '&for=ukulele&on=own']);
  await p.selectOption('.ns-along select', 'piano');
  assert.deepEqual([await lit(p), await after(p)], [' > B4', '&for=ukulele&on=piano']);
  await view(p, 'Your instrument', 'recorder');
  assert.deepEqual([await kinds(), await after(p)], [['Recorder*', 'Piano', 'Bars', 'Just the music'], '&for=recorder&on=own']);
  const names = () => p.$$eval('.ns-blown b', (l) => l.map((x) => x.textContent));
  assert.deepEqual(await names(), ['', 'mi']);
  await p.keyboard.press('Space');
  await p.waitForFunction(() => document.querySelector('.ns-blown .on b').textContent);
  assert.deepEqual(await names(), ['mi', 're']);
  assert.equal(await p.locator('.ns-blown .on svg').count(), 1);
  await p.keyboard.press('Space');
  await p.reload();
  await p.waitForSelector('.ns-view[data-drawn]');
  assert.deepEqual([await kinds(), await names()], [['Recorder*', 'Piano', 'Bars', 'Just the music'], ['', 'mi']]);
  // Without it, it's what was out before.
  await view(p, 'Your instrument', '');
  assert.deepEqual([await kinds(), await lit(p)], [['Piano*', 'Bars', 'Just the music'], ' > B4']);
  await at.done(p);
});

test('when it waits, it goes on once they’ve played what’s next', async () => {
  const t = tune('B4:48 A4:48 r:96 G4:48 G4:48 A4:96');
  T.write(t, { m: 0, i: 0 }, { ...T.valueOf(48), p: [n('G4'), n('B4')] });
  T.tie(t, { m: 1, i: 0 });
  const p = await open(t, '&on=piano'), band = () => p.$eval('.ns-now', (x) => (x.hidden ? null : Math.round(x.getBoundingClientRect().left)));
  assert.equal(await band(), null);
  await press(p, 'Wait for me');
  const places = [await band()];
  assert.equal(await next(p), 'G4 B4', 'a chord');
  await p.click('.ns-along [aria-label="B4"]');
  assert.deepEqual([await next(p), await band()], ['G4', places[0]], 'the rest of it');
  await p.mouse.move(...await p.$eval('.ns-along [aria-label="C5"]', (x) => { const r = x.getBoundingClientRect(); return [r.left + r.width / 2, r.bottom - 10]; }));
  await p.mouse.down();
  assert.deepEqual([await next(p), await p.locator('.ns-along [aria-label="C5"].miss').count()], ['G4', 1], 'that isn’t it');
  await p.mouse.up();
  await p.waitForFunction(() => !document.querySelector('.ns-along .miss'));
  await p.keyboard.press('g');
  assert.equal(await p.locator('.ns-along [aria-label="G4"].hit').count(), 1);
  for (const [key, is] of [['a', 'G4'], ['g', 'A4']]) { places.push(await band()); await p.keyboard.press(key); assert.equal(await next(p), is, 'past the rest, and what’s tied on'); }
  places.push(await band());
  assert.deepEqual(places, [...places].sort((a, b) => a - b));
  assert.equal(new Set(places).size, 4);
  // It stays there however it's seen, and Play is from that measure.
  await p.click('summary:text-is("View")');
  await p.click('.ns-look button:text-is("Do re mi")');
  await settled(p);
  assert.deepEqual([await next(p), await p.$eval('.ns-along .next', (x) => x.textContent)], ['A4', 're']);
  await p.keyboard.press('Escape');
  await p.keyboard.press('Space');
  await p.waitForSelector('.ns-along .on');
  assert.equal(await lit(p), 'G4 > A4');
  await p.keyboard.press('Space');
  assert.equal(await lit(p), ' > A4', 'and it waits where it did');
  await p.keyboard.press('a');
  assert.deepEqual([await next(p), await p.textContent('.ns-status')], ['G4 B4', 'You played all of it!'], 'from the top again');
  // Put away, it doesn't wait.
  await press(p, 'Play along');
  assert.equal(await band(), null);
  await press(p, 'Play along');
  assert.deepEqual([await band(), await p.getAttribute('button:text-is("Wait for me")', 'aria-pressed')], [null, 'false']);
  await at.done(p);
});

test('a tap on the music has it wait there, and a loop goes round only that; a repeat is played twice, and a round once', async () => {
  const t = tune('C4:192 D4:192 E4:192 F4:192', { key: 0 });
  const p = await open(t, '&on=piano');
  await press(p, 'Wait for me');
  await measure(p, 2);
  assert.equal(await next(p), 'E4');
  await press(p, 'Loop');
  await measure(p, 1);
  await p.waitForSelector('.ns-along .on');
  await p.keyboard.press('Space');
  const seen = [];
  for (const k of 'ddc') { seen.push(await next(p)); await p.keyboard.press(k); }
  assert.deepEqual([seen, await next(p)], [['D4', 'D4', 'D4'], 'D4']);
  await press(p, 'Loop');
  assert.equal(await next(p), 'D4', 'it’s still there when the loop isn’t');
  await p.keyboard.press('d');
  assert.equal(await next(p), 'E4');
  // The way it's played: C D C D E F.
  const again = tune('C4:192 D4:192 E4:192 F4:192', { key: 0 });
  again.measures[1].re = true;
  await show(p, again, '&on=piano');
  await press(p, 'Wait for me');
  const all = [];
  for (const k of 'cdcdef') { all.push(await next(p)); await p.keyboard.press(k); }
  assert.deepEqual([all, await p.textContent('.ns-status')], [['C4', 'D4', 'C4', 'D4', 'E4', 'F4'], 'You played all of it!']);
  await show(p, { ...t, round: { n: 2, by: 1, times: 1 } }, '&on=piano');
  await press(p, 'Wait for me');
  await plays(p, 'cde');
  assert.equal(await next(p), 'F4', 'the first voice’s');
  await p.keyboard.press('f');
  assert.equal(await next(p), 'C4');
  await at.done(p);
});

test('a drum set has a pad for each drum there is, which its letter plays too; a rhythm has nothing to play along on', async () => {
  const t = tune('C4:192', { key: 0 }), v = S.addStaff(t, 0, { clef: 'drums' });
  fill(T.line(t, v), 'F4:48 C5:48 F4:48 C5:48');
  const p = await open(t, `&part=${v}&on=piano`);
  assert.deepEqual([await p.$$eval('.ns-along .ns-pads button', (l) => l.map((x) => x.ariaLabel)), await lit(p), await p.isVisible('.ns-along select')], [['Snare', 'Bass drum'], ' > Bass drum', false]);
  await press(p, 'Wait for me');
  await plays(p, 'c');
  assert.equal(await next(p), 'Bass drum');
  await plays(p, 'fc');
  await p.click('.ns-along [aria-label="Bass drum"]');
  assert.equal(await next(p), 'Snare');
  await show(p, S.newRhythm(), '&on=piano');
  assert.deepEqual([await p.isVisible('.ns-along'), await p.isVisible('button:text-is("Play along")')], [false, false]);
  await at.done(p);
});

test('a MIDI keyboard plays it, on the page or on the big screen, whichever they’re at', async () => {
  const p = await at.page({ viewport: { width: 1100, height: 760 } });
  await p.addInitScript(() => {
    const all = [];
    window.midi = (...data) => all.forEach((x) => x.onmidimessage?.({ data, timeStamp: performance.now() }));
    Object.defineProperty(navigator, 'requestMIDIAccess', { value: async () => { const x = { state: 'connected', name: 'Keys' }; all.push(x); return { inputs: new Map([['1', x]]), onstatechange: null }; } });
  });
  const key = async (number) => { await p.evaluate((k) => midi(0x90, k, 90), number); await p.evaluate((k) => midi(0x80, k, 0), number); };
  await show(p, tune(BUNS), '&on=piano');
  await press(p, 'MIDI');
  assert.equal(await p.textContent('.ns-status'), 'Listening to Keys');
  await press(p, 'Wait for me');
  await key(71);
  assert.equal(await next(p), 'A4');
  await p.click('button:text-is("Present")');
  await p.waitForSelector('.ns-stage .ns[data-drawn]');
  assert.equal(await lit(p, '.ns-stage .ns-along'), ' > B4', 'it’s out there too');
  await press(p, 'Wait for me', '.ns-stage');
  await press(p, 'MIDI', '.ns-stage');
  await key(71);
  await key(69);
  assert.deepEqual([await lit(p, '.ns-stage .ns-along'), await lit(p, '.ns-view:not(.ns-big) .ns-along')], [' > G4', ' > A4']);
  await press(p, '×', '.ns-stage');
  await key(69);
  assert.equal(await next(p), 'G4');
  await at.done(p);
});

test('on the big screen it fits over the tools, and on a phone what’s played stays in sight', async () => {
  const long = tune(`${BUNS} ${BUNS}`), p = await open(long, '&on=piano', { viewport: { width: 1280, height: 720 } });
  await p.click('button:text-is("Present")');
  await p.waitForSelector('.ns-stage .ns[data-drawn]');
  await p.waitForTimeout(500);
  const fits = () => p.evaluate(() => { const s = document.querySelector('.ns-stage'), lines = [...s.querySelectorAll('.staffline')].map((x) => x.getBoundingClientRect().bottom); return [s.scrollHeight - s.clientHeight <= 1, Math.max(...lines) < s.querySelector('.ns-foot').getBoundingClientRect().top, s.querySelector('.ns-along').getBoundingClientRect().bottom <= innerHeight]; });
  assert.deepEqual(await fits(), [true, true, true]);
  const size = () => p.locator('.ns-stage .ns-look .ns-rate').textContent().then(parseFloat), small = await size();
  await press(p, 'Play along', '.ns-stage');
  await p.waitForTimeout(500);
  assert.ok(await size() > small, 'the music has the room again');
  assert.deepEqual(await fits(), [true, true, true]);
  // From the lowest to the highest, more keys than a phone is wide.
  const wide = await open(tune('C3:48 C4:48 C5:48 C6:48 B5:96', { key: 0 }), '&on=piano', { viewport: { width: 390, height: 844 }, hasTouch: true });
  await press(wide, 'Wait for me');
  const there = () => wide.$eval('.ns-along .next', (x) => { const r = x.getBoundingClientRect(); return [x.ariaLabel, r.left >= 0 && r.right <= innerWidth]; });
  for (const [k, name] of [['c', 'C4'], ['c', 'C5'], ['c', 'C6'], ['c', 'B5'], ['b', 'C3']]) {
    await wide.keyboard.press(k);
    await wide.waitForTimeout(500);
    assert.deepEqual(await there(), [name, true]);
  }
  await wide.context().close();
  await at.done(p);
});
