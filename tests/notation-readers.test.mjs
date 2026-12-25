/* Notation Station's music for a band's and an orchestra's players (notation/readers.js): in each one's clef,
   key and reach, in Node; then in Chromium a shared tune as somebody reads it, its address, and printed parts. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import * as S from '../notation/staves.js';
import * as K from '../notation/marks.js';
import * as R from '../notation/readers.js';
import { TABS } from '../notation/tab.js';
import { HOLES } from '../notation/holes.js';
import { pack, unpack, forPlayer, split } from '../notation/link.js';
import { music, chords, fill, station, settled } from './notation-page.mjs';

const tune = (notes, about = {}) => { const t = T.newTune({ title: 'Reel', key: 0, measures: 1, ...about }); fill(t, notes); return t; };
const first = (t) => music(t)[0].split(' ')[0].replace(/:.*/, '');
/* A melody, a clarinet's part and a bass line. */
function trio() {
  const t = tune('E5:48 D5:48 C5:96 G5:192', { title: 'Trio' });
  T.setChord(t, { m: 0, t: 0 }, 'C');
  S.addStaff(t, 0);
  S.addStaff(t, 1, { clef: 'bass' });
  ['Melody', 'Clarinet', 'Bass line'].forEach((name, v) => S.nameStaff(t, v, name));
  fill(T.line(t, 1), 'C5:48 B4:48 A4:96 E5:192');
  fill(T.line(t, 2), 'C3:192 G2:192');
  return t;
}

test('each player reads it in their own clef and key, so that it sounds as it did', () => {
  const t = tune('C5:48 E5:48 G5:48 C5:48', {}), says = (is) => { const w = R.writtenFor(t, is); return `${w.name}: ${T.keyName(w.key, w.mode)}, ${first(w)}${w.clef ? `, ${w.clef}` : ''}`; };
  assert.deepEqual(Object.keys(R.READERS).map(says), [
    'Flute: C major, C5', 'Oboe: C major, C5', 'Clarinet in B♭: D major, D5', 'Bass clarinet in B♭: D major, D4', 'Bassoon: C major, C3, bass',
    'Alto saxophone in E♭: A major, A4', 'Tenor saxophone in B♭: D major, D5', 'Baritone saxophone in E♭: A major, A4',
    'Trumpet in B♭: D major, D4', 'French horn in F: G major, G4', 'Trombone: C major, C3, bass', 'Baritone: C major, C3, bass', 'Baritone in B♭: D major, D4', 'Tuba: C major, C2, bass',
    'Violin: C major, C5', 'Viola: C major, C4, alto', 'Cello: C major, C3, bass', 'Double bass: C major, C3, bass',
  ]);
  assert.deepEqual([first(t), t.name, t.part], ['C5', undefined, undefined], 'the tune is as it was');
  // Its chords and the notes that aren't in the key go along.
  const own = tune('G5:48 F#5:48 F5:48 Bb4:48', { key: 1, mode: 'major' });
  T.setChord(own, { m: 0, t: 0 }, 'D7/F#');
  const alto = R.writtenFor(own, 'alto-sax');
  assert.deepEqual([music(alto).slice(0, 1), chords(alto).slice(0, 1), T.keyName(alto.key, alto.mode)], [['E5:48 D#5:48 D5:48 G4:48'], ['0B7/D#'], 'E major']);
});

test('no key has more than six sharps or flats, a change of key goes along, and so does a minor one', () => {
  const t = T.newTune({ key: 4, measures: 2 });
  fill(t, 'E4:192 E4:192');
  T.setKey(t, -1, 'minor', 1);
  const alto = R.writtenFor(t, 'alto-sax');
  assert.deepEqual([T.keyName(alto.key, alto.mode), T.keyName(T.keyAt(alto, 1), T.modeAt(alto, 1)), first(alto)], ['D♭ major', 'B minor', 'Db5']);
});

test('it goes in the octave that’s easiest for them, and stays where it is when it’s all in reach', () => {
  // High for a flute is three octaves too high for a tuba, and a clarinet goes lower than a flute can.
  const high = tune('A5:48 B5:48 A5:48 E6:48'), low = tune('G3:48 A3:48 B3:48 G3:48'), octaves = (t, is) => (T.midi(R.writtenFor(t, is).measures[0].ev[0].p[0]) - T.midi(t.measures[0].ev[0].p[0]) - R.READERS[is].up) / 12;
  assert.deepEqual(['flute', 'clarinet', 'trumpet', 'cello', 'tuba'].map((is) => octaves(high, is)), [0, -1, -1, -3, -3]);
  assert.deepEqual(['flute', 'clarinet', 'trumpet', 'cello', 'tuba'].map((is) => octaves(low, is)), [1, 0, 0, 0, -1]);
  // One note in a long tune that's out of reach isn't worth moving all of it for, but one in a short one is.
  const goes = 'C4:48 D4:48 E4:48 G4:48';
  assert.deepEqual([octaves(tune(`${goes} ${'D4:48 E4:48 G4:48 A4:48 '.repeat(6).trim()}`), 'flute'), octaves(tune(goes), 'flute')], [0, 1]);
});

test('what’s only for another instrument isn’t there: tab, fingerings, chord shapes, fingers, and a wind player has no bow', () => {
  const t = tune('D5:48 E5:48 F5:96', { key: 0 });
  Object.assign(t, { tab: { is: 'banjo' }, shapes: { is: 'guitar' }, names: 'solfa' });
  K.mark(t, { m: 0, i: 0 }, { m: 0, i: 0 }, 'up-bow');
  K.mark(t, { m: 0, i: 0 }, { m: 0, i: 0 }, 'accent');
  t.measures[0].ev[1].fing = ['1'];
  t.measures[0].ev[2].str = [2];
  const [flute, cello] = ['flute', 'cello'].map((is) => R.writtenFor(t, is)), about = ({ tab, shapes, names, measures: [{ ev: [a, b, c] }] }) => [tab, shapes, names, a.marks, b.fing, c.str];
  assert.deepEqual(about(flute), [undefined, undefined, 'solfa', ['accent'], undefined, undefined]);
  assert.deepEqual(about(cello), [undefined, undefined, 'solfa', ['accent', 'up-bow'], undefined, undefined]);
  // A violin's own fingers stay for a violin.
  S.nameStaff(t, 0, 'Violin');
  assert.deepEqual([R.writtenFor(t, 'violin'), R.writtenFor(t, 'viola')].map((w) => w.measures[0].ev[1].fing), [['1'], undefined]);
  assert.equal(R.writtenFor(S.newRhythm(), 'flute'), null, 'there’s nothing in a rhythm to read');
});

test('who a staff is for is told by its name, or by its sound', () => {
  const is = (name, sound = 'piano') => R.readerOf({ name, sound });
  assert.deepEqual(['Clarinet 2', 'Bass Clarinet', 'Alto Sax', 'Bari Sax', 'Horn in F', 'Cornet', 'Euphonium', 'Trombone 1', 'Violin', 'Fiddle', 'Bass', 'Voice'].map((x) => is(x)),
    ['clarinet', 'bass-clarinet', 'alto-sax', 'baritone-sax', 'horn', 'trumpet', 'baritone', 'trombone', 'violin', 'violin', 'double-bass', undefined]);
  assert.deepEqual([is('', 'clarinet'), is('', 'piano'), is('Melody', 'tuba'), R.readerOf({ name: 'Trumpet', struck: true })], ['clarinet', undefined, 'tuba', undefined]);
});

test('with several parts, a player has their own if there’s one, or the tune', () => {
  const t = trio(), what = (v, is) => { const w = R.reading(t, { v, is }); return `${w.part ? w.name : 'all'}: ${S.staves(w).length} ${first(w)}`; };
  assert.deepEqual([what('', ''), what('', 'clarinet'), what('', 'flute'), what(1, ''), what(2, 'tuba'), what(0, 'clarinet')],
    ['all: 3 E5', 'Clarinet in B♭: 1 D5', 'Flute (Melody): 1 E5', 'Clarinet: 1 C5', 'Tuba (Bass line): 1 C3', 'Clarinet in B♭ (Melody): 1 F#5']);
  // A tuba and a double bass have each other's part.
  assert.deepEqual([what('', 'tuba'), what('', 'double-bass')], ['Tuba (Bass line): 1 C3', 'Bass line: 1 C3']);
  S.nameStaff(t, 1, 'Clarinet 2');
  assert.equal(R.reading(t, { v: 1, is: 'clarinet' }).name, 'Clarinet 2 in B♭');
  // With only one there's nobody else to tell it from.
  assert.equal(R.reading(tune('C5:192'), { v: '', is: 'trumpet' }).name, 'Trumpet in B♭');
});

test('picking a part has it in its player’s key, and picking an instrument its part, but never over what they’ve picked', () => {
  const t = trio(), as = { v: '', is: '' }, now = () => `${as.v}/${as.is}`, seen = [];
  const part = (v) => { R.toPart(t, as, v); seen.push(now()); }, reader = (is) => { R.toReader(t, as, is); seen.push(now()); };
  part(1); part(2); part(1); reader(''); part(0); part('');
  assert.deepEqual(seen.splice(0), ['1/clarinet', '2/', '1/clarinet', '1/', '0/', '/'], 'it can be read as it sounds');
  reader('trombone'); part(1); part('');
  assert.deepEqual(seen.splice(0), ['0/trombone', '1/trombone', '/'], 'there’s no score in one player’s key');
  reader('clarinet'); part(''); reader('ukulele'); part(2); part('');
  assert.deepEqual(seen.splice(0), ['1/clarinet', '/', '/ukulele', '2/ukulele', '/ukulele'], 'a tab goes along anywhere');
});

test('a link says who it’s for after the tune, by names no two of them share', () => {
  const names = [TABS, HOLES, R.READERS].flatMap(Object.keys);
  assert.equal(new Set(names).size, names.length);
  for (const as of [{ v: '', is: '' }, { v: '', is: 'alto-sax' }, { v: 2, is: '' }, { v: 0, is: 'guitar.dropd.1' }]) assert.deepEqual(split(`eJxAbc-_9${forPlayer(as)}`), ['eJxAbc-_9', as]);
  assert.deepEqual([forPlayer({ v: '', is: '' }), forPlayer({ v: 1, is: 'horn' })], ['', '&for=horn&part=1']);
});

/* ---- In the browser ---- */

const web = station();
const look = async (p, label, value) => { await p.selectOption(`.ns-look [aria-label="${label}"]`, value); await settled(p); };
const heads = (p) => p.locator('.ns-paper .vf-notehead').count(), texts = (p, sel) => p.$$eval(`${sel} text`, (l) => l.map((x) => x.textContent));
/* What's picked, whose it says it is, and what the address has after the tune. */
const now = (p) => p.evaluate(() => [...['Whose part', 'Your instrument'].map((x) => document.querySelector(`.ns-look [aria-label="${x}"]`)?.selectedOptions[0].textContent),
  [...document.querySelectorAll('.ns-by:not([hidden])')].map((x) => x.textContent).join(), location.hash.replace(/^#t=[\w-]+/, '')]);

test('whoever opens a shared tune picks what they play, and the address opens it that way again', async () => {
  const t = trio(), packed = await pack(t), p = await web.page({ viewport: { width: 1000, height: 760 } });
  await p.goto(`${web.mock.base}/notation/#t=${packed}`);
  await p.waitForSelector('.ns-view[data-drawn]');
  assert.deepEqual(await now(p), ['Every part', 'Just the notes', '', '']);
  await p.click('summary:text-is("View")');
  await look(p, 'Your instrument', 'clarinet');
  assert.deepEqual([await now(p), await heads(p), (await texts(p, '.ns-paper')).includes('D')], [['Clarinet', 'Clarinet (B♭)', 'Clarinet in B♭', '&for=clarinet&part=1'], 4, true]);
  await look(p, 'Whose part', '0');
  await look(p, 'Your instrument', 'alto-sax');
  assert.deepEqual(await now(p), ['Melody', 'Alto saxophone (E♭)', 'Alto saxophone in E♭ (Melody)', '&for=alto-sax&part=0']);
  await p.reload();
  await p.waitForSelector('.ns-view[data-drawn]');
  assert.deepEqual([await now(p), (await texts(p, '.ns-paper')).includes('A')], [['Melody', 'Alto saxophone (E♭)', 'Alto saxophone in E♭ (Melody)', '&for=alto-sax&part=0'], true]);
  // A tab is on the part they read, wherever they go.
  await p.click('summary:text-is("View")');
  await look(p, 'Your instrument', 'ukulele');
  await look(p, 'Whose part', '1');
  assert.deepEqual([await now(p), await p.locator('.ns-paper .vf-tabnote').count()], [['Clarinet', 'Ukulele tab', 'Clarinet', '&for=ukulele&part=1'], 4]);
  await look(p, 'Your instrument', '');
  await look(p, 'Whose part', '');
  assert.deepEqual([await now(p), await heads(p)], [['Every part', 'Just the notes', '', ''], 10]);
  // A copy to change is the tune as it came; and what an address says that there isn't, isn't.
  await p.goto('about:blank');
  await p.goto(`${web.mock.base}/notation/#t=${packed}&for=kazoo&part=9`);
  await p.waitForSelector('.ns-view[data-drawn]');
  assert.deepEqual(await now(p), ['Every part', 'Just the notes', '', '&for=kazoo&part=9']);
  await p.goto('about:blank');
  await p.goto(`${web.mock.base}/notation/#t=${packed}&for=horn`);
  await p.waitForSelector('.ns-view[data-drawn]');
  assert.equal((await now(p))[2], 'French horn in F (Melody)');
  await p.click('text=Edit a copy');
  await p.waitForSelector('.ns:not(.ns-view)[data-drawn]');
  assert.equal(await heads(p), 10);
  await web.done(p);
});

test('as it plays, the band goes along one player’s part, and what’s looped is marked on it', async () => {
  const p = await web.page({ viewport: { width: 1000, height: 760 } });
  const t = trio();
  t.tempo = 240;
  await p.goto(`${web.mock.base}/notation/#t=${await pack(t)}&part=2`);
  await p.waitForSelector('.ns-view[data-drawn]');
  // Over a whole note it stays, while the others play four.
  const at = await p.evaluate(async () => {
    const seen = new Set(), band = document.querySelector('.ns-now');
    document.querySelector('.ns-play').click();
    for (const t0 = performance.now(); performance.now() - t0 < 6000 && (!seen.size || !band.hidden);) { if (!band.hidden) seen.add(Math.round(band.getBoundingClientRect().left)); await new Promise((go) => requestAnimationFrame(go)); }
    const [a, b] = [...document.querySelectorAll('.ns-paper .vf-notehead')].map((x) => x.getBoundingClientRect());
    return { seen: [...seen], notes: [a, b].map((r) => (r.left + r.right) / 2), wide: band.offsetWidth };
  });
  assert.equal(at.seen.length, 2, String(at.seen));
  await p.click('button:text-is("Loop")');
  const [box] = await p.$$eval('.ns-paper .staffline', (l) => l.map((x) => { const { x: left, y, width, height } = x.getBoundingClientRect(); return { x: left, y, width, height }; }));
  await p.mouse.click(box.x + box.width * 0.8, box.y + box.height / 2);
  await p.waitForSelector('.ns-marks div');
  const mark = await p.locator('.ns-marks div').boundingBox();
  assert.ok(mark.y < box.y + box.height / 2 && mark.y + mark.height > box.y + box.height / 2 && mark.x > box.x + box.width * 0.3, JSON.stringify([mark, box]));
  await p.click('.ns-play');
  await web.done(p);
});

const ready = (p) => p.waitForFunction(() => document.querySelector('.ns-pages:not(.wait) svg'));
const choose = async (p, label, value) => { await p.selectOption(`.ns-printing [aria-label="${label}"]`, value); await ready(p); };
/* What's written on each page that isn't music. */
const pages = (p) => p.$$eval('.ns-print > div', (l) => l.map((page) => [...page.querySelectorAll('text')].map((x) => x.textContent).filter((x) => /[a-z]{3}/i.test(x)).join(' | ')));

test('parts are printed for whoever plays them: one, each of them, or everyone in a band', async () => {
  const p = await web.page({ viewport: { width: 1000, height: 760 } });
  await p.goto(`${web.mock.base}/notation/#t=${await pack(trio())}`);
  await p.waitForSelector('.ns-view[data-drawn]');
  await p.evaluate(() => { window.print = () => { window.sent = document.title; }; });
  await p.click('.ns-head button:text-is("Print")');
  await ready(p);
  assert.deepEqual(await pages(p), ['Melody | Clarinet | Bass line | Trio']);
  await choose(p, 'Whose part', { label: 'Clarinet' });
  assert.deepEqual([await p.inputValue('.ns-printing [aria-label="Written for"]'), await pages(p)], ['clarinet', ['Trio | Clarinet in B♭']]);
  await choose(p, 'Whose part', 'each');
  assert.deepEqual([await p.locator('.ns-printing [aria-label="Written for"]').isVisible(), await pages(p)], [false, ['Trio | Melody', 'Trio | Clarinet in B♭', 'Trio | Bass line']]);
  await choose(p, 'Whose part', '');
  await choose(p, 'Written for', 'strings');
  assert.deepEqual(await pages(p), [...['Violin', 'Viola', 'Cello'].map((x) => `Trio | ${x} (Melody)`), 'Trio | Bass line']);
  await choose(p, 'Written for', 'band');
  assert.deepEqual([(await pages(p)).length, (await pages(p))[2]], [14, 'Trio | Clarinet in B♭']);
  // Each one's QR code opens it for them.
  await choose(p, 'Written for', 'trombone');
  assert.equal(await p.inputValue('.ns-printing [aria-label="Whose part"]'), '0');
  await p.click('.ns-printing button:text-is("QR code")');
  await ready(p);
  const [has, should] = await p.evaluate(async () => {
    const { qrCode } = await import('/notation/share.js');
    return [document.querySelector('.ns-print svg svg path').getAttribute('d'), (await qrCode(`${location.origin}/notation/${location.hash}&for=trombone&part=0`)).querySelector('path').getAttribute('d')];
  });
  assert.equal(has, should);
  await p.click('.ns-printing .primary');
  await p.waitForFunction(() => window.sent);
  assert.equal(await p.evaluate(() => window.sent), 'Trio, Trombone (Melody)');
  await web.done(p);
});

test('what they read is what’s printed, a worksheet too, and drums are nobody else’s', async () => {
  const t = trio();
  S.addStaff(t, 2, { clef: 'drums' });
  const p = await web.page({ viewport: { width: 1000, height: 760 } });
  await p.goto(`${web.mock.base}/notation/#t=${await pack(t)}&for=viola`);
  await p.waitForSelector('.ns-view[data-drawn]');
  await p.click('.ns-head button:text-is("Print")');
  await ready(p);
  assert.deepEqual(await pages(p), ['Trio | Viola (Melody)']);
  await p.click('.ns-printing button:text-is("Worksheet")');
  await ready(p);
  assert.deepEqual(await pages(p), ['Trio | Viola (Melody) | Name']);
  await choose(p, 'Whose part', { label: 'Drums' });
  assert.equal(await p.locator('.ns-printing [aria-label="Written for"]').isVisible(), false);
  assert.deepEqual((await unpack((await p.evaluate(() => location.hash)).slice(3).split('&')[0])).lines.length, 3);
  await web.done(p);
});
