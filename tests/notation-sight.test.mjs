/* Sight-reading in Notation Station: the tunes that are made up (notation/invent.js), its levels and how they go in an address
   (levels.js), in Node; and its page (sight.js, view.js), the big screen, sharing and printing, in Chromium. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import { invent, usualNotes, LENGTHS } from '../notation/invent.js';
import { FIRST, LEAPS, LEVELS, STAVES, figures, flat, heard, kindOf, made, placed, said, things } from '../notation/levels.js';
import { unpack } from '../notation/link.js';
import { music, station, kept, printed } from './notation-page.mjs';

const at = station();
const name = ({ n, a }) => 'CDEFGAB'[n % 7] + ({ 1: '#', '-1': 'b' }[a] || '') + Math.floor(n / 7), names = (list) => list && list.map(name).join(' ');
const notes = (tune) => tune.measures.flatMap((M) => M.ev.flatMap((e) => e.p));
/* Is a note the one its key's named for? */
const isHome = (p, { key, mode }) => name(p).replace(/\d/, '') === T.tonic(key, mode).replace('♯', '#').replace('♭', 'b');
/* What a line of a tune's rhythm is made of: each length there is in it, or rest. */
const lengths = (tune) => new Set(tune.measures.flatMap((M) => M.ev.map((e) => `${e.p.length ? '' : 'r'}${e.d}${e.dots ? '.' : ''}${e.tup ? '3' : ''}`)));

/* ---- Made up ---- */

test('one’s made of the notes and the rhythms there are, with every measure full, and ends at home', () => {
  let seed = 0, home = 0, all = 0;
  for (const staff of ['treble', 'bass', 'alto']) for (const time of ['4/4', '3/4', '2/4', '6/8', '5/4', '7/8']) for (const level of [1, 3, 5, 8]) {
    const how = { ...FIRST, staff, time, level, key: (seed % 9) - 4, mode: seed % 2 ? 'major' : 'minor', size: LENGTHS[seed % LENGTHS.length] }, tune = made(how, ++seed), has = things(how);
    assert.equal(tune.measures.length, how.size);
    tune.measures.forEach((M, m) => assert.equal(Math.round(M.ev.reduce((t, e) => t + e.len, 0)), T.full(tune, m), `${said(how)}: measure ${m + 1} is full`));
    const there = new Set((has.notes || usualNotes({ clef: staff, key: how.key })).map(name));
    for (const p of notes(tune)) assert.ok(there.has(name(p)), `${name(p)} isn’t one of ${[...there]}`);
    assert.ok(T.isRest(tune.measures[0].ev[0]) === false, 'it begins with a note');
    all++;
    home += isHome(notes(tune).at(-1), how);
  }
  assert.equal(home, all, 'each of them ends on its key’s own note');
});

test('it’s the same one for the same number, and there’s no end of them', () => {
  const how = { ...FIRST, level: 4 }, some = Array.from({ length: 60 }, (_, k) => music(made(how, k)).join('|'));
  assert.deepEqual(music(made(how, 7)), music(made(how, 7)));
  assert.ok(new Set(some).size >= 58, `${new Set(some).size} different ones of 60`);
});

test('by step is by step; skips and leaps are there when they’re asked for; and only what’s picked is in it', () => {
  const how = { clef: 'treble', key: 2, mode: 'major', time: [3, 4], size: 8, with: 'q ee', notes: placed({ ...FIRST, key: 2 }, [0, 1, 2, 3, 4, 5, 6, 7]) };
  const far = (tune) => notes(tune).slice(1).map((p, k) => Math.abs(p.n - notes(tune)[k].n));
  for (let seed = 1; seed <= 12; seed++) {
    const step = invent({ ...how, leap: 1 }, seed), skip = invent({ ...how, leap: 2 }, seed), leap = invent({ ...how, leap: 7 }, seed);
    assert.ok(Math.max(...far(step)) <= 1);
    assert.equal(Math.max(...far(skip)), 2);
    assert.ok(far(leap).some((d) => d > 1) && Math.max(...far(leap)) <= 7);
    assert.deepEqual([...lengths(step)].sort(), ['24', '48'], 'quarters and eighths, and no rests');
  }
  // A few notes that are far apart count as next to each other: there are no others.
  assert.deepEqual([...new Set(notes(invent({ ...how, notes: placed({ ...FIRST, key: 0 }, [2, 4]), leap: 1, key: 0 }, 3)).map(name))].sort(), ['E4', 'G4']);
});

test('only a rhythm is on one line', () => {
  const tune = made({ ...FIRST, staff: 'rhythm', time: '6/8', level: 4 }, 9);
  assert.equal(tune.rhythm, true);
  assert.equal(new Set(notes(tune).map(name)).size, 1);
  assert.equal(tune.title, 'Sight-reading in 6/8');
});

/* ---- Its levels, and its address ---- */

test('each level has what the one before had, and some more', () => {
  assert.deepEqual(LEVELS.map((_, k) => { const x = things({ ...FIRST, level: k + 1 }); return `${names(x.notes) || 'any'} | ${LEAPS[x.leap]} | ${x.with}`; }), [
    'C4 D4 E4 | By step | q h',
    'C4 D4 E4 F4 G4 | By step | q ee h',
    'C4 D4 E4 F4 G4 | Steps and skips | q ee Q h',
    'C4 D4 E4 F4 G4 A4 B4 C5 | Steps and skips | q ee Q h h. w',
    'C4 D4 E4 F4 G4 A4 B4 C5 | Leaps to a fifth | q ee Q h q.e h. w',
    'any | Leaps to a fifth | q ee Q h ssss q.e h. w',
    'any | Leaps to an octave | q ee Q h ssss ess sse q.e h. w',
    'any | Leaps to an octave | q ee Q h ssss ess sse (eee) e.s q.e eqe h. w',
  ]);
  for (const staff of STAVES) for (const time of T.TIMES) for (const mode of Object.keys(T.MODES)) {
    let before = [];
    LEVELS.forEach((_, k) => {
      const how = { ...FIRST, staff, time, mode, key: -2, level: k + 1 }, { notes: some, with: text } = things(how), rhythms = text.split(' ');
      assert.ok(before.every((x) => rhythms.includes(x)) && rhythms.every((x) => figures(how).some(([y]) => y === x)), `${staff} ${time} level ${k + 1}: ${text}`);
      assert.ok(!some || isHome(some[0], how), 'its notes go up from home');
      before = rhythms;
    });
  }
  assert.deepEqual(['4/4', '6/8', '7/8', '2/2', '3/8'].map((time) => kindOf({ ...FIRST, time })), ['twos', 'threes', 'both', 'twos', 'threes']);
});

test('what’s picked goes in the address, and comes out of it the same', () => {
  const own = { staff: 'bass', key: -3, mode: 'minor', time: '6/8', size: 4, level: 0, notes: placed({ staff: 'bass', key: -3, mode: 'minor', time: '6/8' }, [-2, 0, 2]), leap: 4, with: 'q. eee' };
  for (const how of [FIRST, { ...FIRST, staff: 'tenor', key: 6, mode: 'dorian', time: '2/2', size: 16, level: 8 }, own, { ...own, notes: null, names: 'solfa', colors: true }, { staff: 'rhythm', key: 0, mode: 'major', time: '4/4', size: 2, level: 0, notes: null, leap: 2, with: 'q (eee) Ee' }]) {
    const back = heard(said(how));
    assert.equal(said(back), said(how));
    assert.deepEqual(music(made(back, 4)), music(made(how, 4)));
  }
  // These are in links that people have: what they mean never changes.
  assert.equal(said(FIRST), 'staff=treble&key=0&mode=major&time=4/4&bars=8&level=3');
  assert.equal(said(own), 'staff=bass&key=-3&mode=minor&time=6/8&bars=4&notes=48.51.55&leap=4&with=q.+eee');
  const { notes: some, ...rest } = heard('staff=alto&key=2&mode=mixolydian&time=3/4&bars=12&notes=62.64.66.61&leap=7&with=q.e+ssss&names=abc&colors=1&more=later');
  assert.deepEqual(rest, { staff: 'alto', key: 2, mode: 'mixolydian', time: '3/4', size: 12, level: 0, leap: 7, with: 'ssss q.e', names: 'abc', colors: true });
  assert.equal(names(some), 'C#4 D4 E4 F#4');
});

test('an address with something wrong in it is put right', () => {
  for (const [text, is] of [
    ['', said(FIRST)], ['staff=drums&key=9&mode=x&time=99/4&bars=3&level=40', said(FIRST)],
    ['notes=1.2.3.abc.60.60.64.999&with=zz', 'staff=treble&key=0&mode=major&time=4/4&bars=8&notes=60.64&leap=2&with=q+ee+Q+h'],
    ['time=6/8&with=q+ee', 'staff=treble&key=0&mode=major&time=6/8&bars=8&level=3'], ['staff=rhythm&with=Q', 'staff=rhythm&time=4/4&bars=8&level=3'],
    ['with=h', 'staff=treble&key=0&mode=major&time=4/4&bars=8&notes=any&leap=2&with=h'], ['notes=%00%&with=%E0%A4%A', 'staff=treble&key=0&mode=major&time=4/4&bars=8&notes=any&leap=2&with=q+ee+Q+h'],
  ]) {
    const how = heard(text);
    assert.equal(said(how), is, text);
    assert.equal(made(how, 1).measures.length, how.size);
  }
});

/* ---- Its page ---- */

const READ = 'staff=treble&key=0&mode=major&time=4/4&bars=8&level=3';
/* Once it's drawn as it is now, whichever is on top. */
const settled = async (p, on = 'main') => { for (let was = null; ;) { const now = await p.getAttribute(`${on} .ns`, 'data-drawn'); if (now !== null && now === was) return; was = now; await p.waitForTimeout(150); } };
/* What's on the page: { how (what the address says), tune (which that makes, with its number), drawn (how many notes and rests there are in the picture) }. */
async function shown(p, on = 'main') {
  await settled(p, on);
  const [text, seed, title, drawn] = await p.evaluate((on) => [location.hash, history.state.sight, document.querySelector(`${on} .ns-view h1`).textContent, document.querySelectorAll(`${on} .ns-paper .vf-stavenote`).length], on);
  assert.match(text, /^#read&/);
  const how = heard(text.slice(6)), tune = made(how, seed);
  return { text: text.slice(6), how, tune, seed, title, drawn };
}
async function open(text = '', opts = {}) {
  const p = await at.page({ viewport: { width: 1280, height: 800 }, ...opts });
  p.setDefaultTimeout(8000);
  await p.goto(`${at.mock.base}/notation/#read${text && `&${text}`}`);
  await p.waitForSelector('.ns-view[data-drawn]');
  return p;
}
const count = (tune) => tune.measures.reduce((n, M) => n + M.ev.length, 0);
const menu = (p, on = 'main') => p.click(`${on} summary:text-is("What’s in it")`);

test('from the list: another at the press of a button, and the same one when the page is loaded again', async () => {
  const p = await at.page({ viewport: { width: 1280, height: 800 } });
  await p.goto(`${at.mock.base}/notation/#tunes`);
  await p.click('a:has-text("Sight-reading")');
  const first = await shown(p);
  assert.equal(first.text, READ);
  assert.equal(first.title, 'Sight-reading in C major');
  assert.equal(first.drawn, count(first.tune), 'what’s drawn is the one its number makes');
  await p.click('button:text-is("Another")');
  const second = await shown(p);
  assert.notEqual(second.seed, first.seed);
  assert.equal(second.drawn, count(second.tune));
  await p.keyboard.press('n');
  const third = await shown(p);
  assert.notDeepEqual(music(third.tune), music(second.tune));
  await p.reload();
  await p.waitForSelector('.ns-view[data-drawn]');
  assert.equal((await shown(p)).seed, third.seed);
  // As a link, or a bookmark, it makes its own.
  const other = await open(third.text);
  assert.notEqual((await shown(other)).seed, third.seed);
  await at.done(other);
  await at.done(p);
});

test('what’s in it: a level, or one thing at a time; and it’s kept for the next time', async () => {
  const p = await open();
  const has = async () => { const { how, drawn, tune, title } = await shown(p); assert.equal(drawn, count(tune)); return `${title} | ${how.level || 'own'} | ${flat(how) ? 'rhythm' : names(things(how).notes) || 'any'} | ${things(how).with}`; };
  await menu(p);
  await p.click('[aria-label="Harder"]');
  assert.equal(await has(), 'Sight-reading in C major | 4 | C4 D4 E4 F4 G4 A4 B4 C5 | q ee Q h h. w');
  await p.selectOption('[aria-label="Key"]', '2 major');
  assert.equal(await has(), 'Sight-reading in D major | 4 | D4 E4 F#4 G4 A4 B4 C#5 D5 | q ee Q h h. w', 'the level goes along to another key');
  await p.click('.ns-what .ns-piano [value="62"]');
  assert.equal(await has(), 'Sight-reading in D major | own | E4 F#4 G4 A4 B4 C#5 D5 | q ee Q h h. w', 'without the low D, and all else as it was');
  assert.equal(await p.inputValue('.ns-what [aria-label="Level"]'), '0');
  await p.selectOption('[aria-label="Key"]', '1 major');
  assert.equal(await has(), 'Sight-reading in G major | own | E4 F#4 G4 A4 B4 C5 D5 | q ee Q h h. w', 'the same lines and spaces, in its key');
  await p.selectOption('[aria-label="Staff"]', 'bass');
  assert.equal(await has(), 'Sight-reading in G major | own | G2 A2 B2 C3 D3 E3 F#3 | q ee Q h h. w');
  await p.selectOption('[aria-label="Notes"]', 'Do to do');
  assert.equal(await has(), 'Sight-reading in G major | own | G2 A2 B2 C3 D3 E3 F#3 G3 | q ee Q h h. w');
  await p.selectOption('[aria-label="Key"]', '0 minor');
  assert.equal(await has(), 'Sight-reading in A minor | own | A2 B2 C3 D3 E3 F3 G3 A3 | q ee Q h h. w', 'do to do is la to la in a minor key');
  await p.selectOption('[aria-label="Time signature"]', '6/8');
  assert.equal(await has(), 'Sight-reading in A minor | own | A2 B2 C3 D3 E3 F3 G3 A3 | q. eee Q. h.', 'with rhythms that go in it');
  await p.click('.ns-what .ns-some [value="Q."]');
  assert.equal(await has(), 'Sight-reading in A minor | own | A2 B2 C3 D3 E3 F3 G3 A3 | q. eee h.');
  for (const text of ['h.', 'eee', 'q.', 'q.']) await p.click(`.ns-what .ns-some [value="${text}"]`);
  assert.equal(await has(), 'Sight-reading in A minor | own | A2 B2 C3 D3 E3 F3 G3 A3 | q.', 'there’s always one with a note in it');
  await p.selectOption('[aria-label="Staff"]', 'rhythm');
  await p.click('[aria-label="Harder"]');
  assert.equal(await has(), 'Sight-reading in 6/8 | 5 | rhythm | q. eee qe eq Q. h.', 'harder than the last level there was');
  assert.deepEqual(await p.$$eval('.ns-what > *', (list) => list.map((x) => (x.checkVisibility() ? 1 : 0)).join('')), '110110001', 'no key, or notes, for a rhythm');
  await p.selectOption('[aria-label="Measures"]', '4');
  const { text } = await shown(p);
  await p.goto(`${at.mock.base}/notation/#tunes`);
  await p.click('a:has-text("Sight-reading")');
  assert.equal((await shown(p)).text, text, 'it’s how it was left');
  await at.done(p);
});

test('it’s seen and heard the same way from one to the next, and played from its beginning', async () => {
  const p = await open(READ);
  await p.click('main summary:text-is("View")');
  await p.click('.ns-look button:text-is("A B C")');
  await p.click('.ns-look button:text-is("Colors")');
  await p.click('main summary:text-is("Sound")');
  await p.selectOption('[aria-label="Tune: sound"]', 'flute');
  await p.click('.ns-sound button:text-is("Click")');
  await p.keyboard.press('Escape');
  await p.click('[aria-label="Slower"]');
  await p.click('button:text-is("Another")');
  const { text, drawn, tune } = await shown(p);
  assert.equal(text, `${READ}&names=abc&colors=1`);
  assert.equal(drawn, count(tune));
  assert.equal(await p.locator('main .ns-paper .vf-lyric, main .ns-paper .ns-name').count() > 0 || (await p.textContent('main .ns-paper')).includes('C'), true);
  assert.equal(await p.inputValue('[aria-label="Tune: sound"]'), 'flute');
  assert.equal(await p.textContent('main .ns-rate'), '90%');
  assert.equal(await p.getAttribute('.ns-sound button:text-is("Click")', 'aria-pressed'), 'true');
  // It waits for them at the first note of each.
  await p.click('button:text-is("Play along")');
  await p.click('button:text-is("Wait for me")');
  const next = () => p.$$eval('.ns-along .next', (list) => list.map((x) => x.value).join());
  for (let turn = 0; turn < 2; turn++) {
    const { tune: now } = await shown(p), all = notes(now).map(T.midi);
    assert.equal(await next(), String(all[0]));
    await p.locator(`.ns-along .ns-piano [value="${all[0]}"]`).dispatchEvent('pointerdown', { button: 0, pointerId: 1 });
    await p.locator(`.ns-along .ns-piano [value="${all[0]}"]`).dispatchEvent('pointerup', { button: 0, pointerId: 1 });
    assert.equal(await next(), String(all[1]));
    await p.click('button:text-is("Another")');
  }
  // One that's playing stops for the next.
  await p.click('main button:text-is("Play")');
  await p.waitForSelector('main button:text-is("Stop")');
  await p.click('button:text-is("Another")');
  await p.waitForSelector('main button:text-is("Play")');
  await at.done(p);
});

test('a link gives everyone one of their own, or all of them this one; and a copy goes with their tunes', async () => {
  const p = await open(READ, { permissions: ['clipboard-read', 'clipboard-write'] });
  const { tune, seed } = await shown(p);
  const copied = async () => { await p.click('.ns-share .primary'); await p.waitForSelector('.ns-share button:text-is("Copied")'); return p.evaluate(() => navigator.clipboard.readText()); };
  await p.click('.ns-head button:text-is("Share")');
  await p.waitForSelector('.ns-share .ns-qr svg');
  assert.equal(await copied(), `${at.mock.base}/notation/#read&${READ}`);
  await p.selectOption('.ns-share select', 'same');
  await p.waitForTimeout(300);
  const link = await copied();
  assert.match(link, /\/notation\/#t=/);
  assert.deepEqual(music(await unpack(link.split('#t=')[1])), music(tune));
  await p.keyboard.press('Escape');
  await p.click('button:text-is("Edit a copy")');
  await p.waitForSelector('.ns-title');
  const own = await p.evaluate(async () => (await (await import('/notation/store.js')).store('mwm-tunes').get(location.hash.slice(1))).tune);
  assert.deepEqual(music(own), music(tune));
  assert.equal(await p.inputValue('.ns-title'), 'Sight-reading in C major');
  // And back to the one it was.
  await p.goBack();
  await p.waitForSelector('.ns-view[data-drawn]');
  assert.equal((await shown(p)).seed, seed);
  await at.done(p);
});

test('on the big screen a clicker goes on to another, and back; and the page has the last one after', async () => {
  const p = await open(`${READ}&names=abc`), first = await shown(p), BIG = '.ns-stage';
  const drawn = async () => { await settled(p, BIG); return p.locator(`${BIG} .ns-paper .vf-stavenote`).count(); };
  await p.click('button:text-is("Present")');
  await p.waitForSelector(`${BIG} .ns[data-drawn]`);
  assert.equal(await drawn(), first.drawn);
  const were = [first.drawn];
  for (let k = 0; k < 3; k++) { await p.keyboard.press(k ? 'PageDown' : 'ArrowRight'); were.push(await drawn()); }
  assert.ok(new Set(were).size > 1, `${were}`);
  for (const was of were.slice(0, -1).reverse()) { await p.keyboard.press('ArrowLeft'); assert.equal(await drawn(), was); }
  await p.keyboard.press('ArrowLeft');
  assert.equal(await drawn(), first.drawn, 'there’s none before the first');
  // A long one has its pages first.
  await menu(p, BIG);
  await p.selectOption(`${BIG} [aria-label="Measures"]`, '16');
  await p.selectOption(`${BIG} [aria-label="Key"]`, '-1 major');
  await p.keyboard.press('Escape');
  const long = await drawn(), down = () => p.evaluate(() => document.querySelector('.ns-stage').scrollTop);
  assert.equal(await p.textContent(`${BIG} h1`), 'Sight-reading in F major');
  assert.equal(await down(), 0);
  let pages = 0;
  for (let was = -1; (await down()) > was && pages < 9; pages++) { was = await down(); await p.keyboard.press('ArrowRight'); await drawn(); }
  assert.ok(pages > 1, 'it went down to its last page');
  assert.equal(await down(), 0, 'and then to another’s first');
  const now = await drawn();
  await p.click(`${BIG} .ns-x`);
  const page = await shown(p);
  assert.equal(page.drawn, now);
  assert.equal(page.drawn, count(page.tune));
  assert.ok(long > first.drawn);
  assert.equal(page.text, 'staff=treble&key=-1&mode=major&time=4/4&bars=16&level=3&names=abc');
  await at.done(p);
});

test('several different ones are printed at once, with their numbers; or as cards', async () => {
  const p = await open('staff=treble&key=0&mode=major&time=4/4&bars=4&level=4');
  const many = (n) => async () => { await p.selectOption('.ns-printing [aria-label="How many"]', String(n)); await p.waitForFunction(() => !document.querySelector('.ns-pages.wait')); };
  assert.equal(await printed(p, many(6)), 'Sight-reading in C major');
  const text = await p.$$eval('.ns-print > div', (list) => list.map((x) => x.textContent));
  assert.equal(text.length, 1, 'six of four measures go on a page');
  for (let k = 1; k <= 6; k++) assert.ok(text[0].includes(String(k)));
  assert.equal(await p.locator('.ns-print .staffline').count(), 6);
  assert.ok(!text[0].includes('84'), 'without how fast each one goes');
  await p.evaluate(() => document.querySelector('.ns-print').remove());
  await printed(p, async () => { await p.click('.ns-printing button:text-is("Cards")'); await many(4)(); });
  assert.ok(await p.locator('.ns-print svg svg, .ns-print > div').count() >= 1);
  await at.done(p);
});

test('on an iPad and a phone what’s in it is all on the screen, and is there to tap', async () => {
  for (const [width, height, phone] of [[820, 1180], [1180, 820], [390, 844, true]]) {
    const p = await open(READ, { viewport: { width, height }, hasTouch: true, isMobile: !!phone });
    await p.tap('summary:text-is("What’s in it")');
    await p.waitForSelector('.ns-menu[open][style*="--up"]');
    const { left, right, top, bottom } = await p.evaluate(() => { const r = document.querySelector('.ns-what').getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; });
    assert.ok(left >= 0 && right <= width && top >= 0 && bottom <= height, `${width}: ${[left, right, top, bottom]}`);
    await p.tap('.ns-what .ns-piano [value="69"]');
    await p.tap('.ns-what .ns-some [value="Q"]');
    const { how, drawn, tune } = await shown(p);
    assert.equal(names(how.notes), 'C4 D4 E4 F4 G4 A4');
    assert.equal(how.with, 'q ee h');
    assert.equal(drawn, count(tune));
    assert.ok(!flat(how) && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing goes off the side');
    await at.done(p);
  }
});

test('in the studio a copy goes with Kyle’s tunes', async () => {
  const p = await at.page({ viewport: { width: 1280, height: 800 } });
  await p.goto(`${at.mock.base}/studio/notation/`);
  await p.click('button:text-is("Sight-reading")');
  await p.waitForSelector('.ns-view[data-drawn]');
  const { tune } = await shown(p);
  await p.click('button:text-is("Edit a copy")');
  await p.waitForSelector('.ns-title');
  assert.deepEqual(music(await kept(p)), music(tune));
  await p.click('.nt-top a');
  await p.waitForSelector('.nt-list li');
  assert.deepEqual(await p.$$eval('.nt-list a > span', (list) => list.map((x) => x.textContent)), ['Sight-reading in C major']);
  await at.done(p);
});
