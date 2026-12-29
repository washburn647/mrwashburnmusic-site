/* What a new score can start as (notation/starts.js), and copies of a tune: in Node, then on both pages in Chromium. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import * as S from '../notation/staves.js';
import { STARTS, startFor, like, theirs, copyOf } from '../notation/starts.js';
import { pack, unpack } from '../notation/link.js';
import { toXML } from '../notation/xml.js';
import { sayTab } from '../notation/tab.js';
import { SOUNDS, HITS, STRUM } from '../notation/sounds.js';
import { fill, station, type, kept } from './notation-page.mjs';

const at = station();
/* A tune's staves as text: 'Cello: bass, cello'. */
const says = (tune) => S.staves(tune).map((s) => `${s.name}: ${[s.rhythm ? 'rhythm' : s.clef, s.sound, s.tab && sayTab(s.tab), s.holes, s.brace && 'joined'].filter(Boolean).join(', ')}`);

/* A visitor's tune that's open, as it's kept. */
const theirsNow = async (p) => { await p.waitForTimeout(600); return p.evaluate(async () => { const { store } = await import('/notation/store.js'); return (await store('mwm-tunes').get(location.hash.slice(1))).tune; }); };

test('each has its staves, with their clefs and sounds, and nothing on them', async () => {
  assert.deepEqual(Object.fromEntries(Object.keys(STARTS).map((k) => [k, says(startFor(k))])), {
    piano: [': treble, piano', ': bass, piano, joined'],
    song: ['Voice: treble, piano', 'Piano: treble, piano', ': bass, piano, joined'],
    guitar: [': treble, guitar, guitar'],
    ukulele: [': treble, ukulele, ukulele'],
    banjo: [': treble, banjo, banjo'],
    recorder: [': treble, flute, recorder'],
    drums: [': drums, drums'],
    body: [': drums, drums'],
    strums: ['Voice: treble, piano', 'Strums: rhythm, strum'],
    rhythms: ['Rhythm sticks: rhythm, claves', 'Hand drum: rhythm, conga'],
    chorus: ['Part 1: treble, piano', 'Part 2: treble, piano', 'Piano: treble, piano', ': bass, piano, joined'],
    choir: ['Soprano: treble, piano', 'Alto: treble, piano', 'Tenor: treble8, piano', 'Bass: bass, piano'],
    orff: ['Voice: treble, piano', 'Glockenspiel: treble, glockenspiel', 'Alto xylophone: treble, marimba', 'Bass xylophone: treble8, marimba', 'Hand drum: rhythm, conga'],
    band: ['Flute: treble, flute', 'Clarinet: treble, clarinet', 'Alto sax: treble, tenor-sax', 'Trumpet: treble, trumpet', 'Trombone: bass, trombone', 'Tuba: bass, tuba', 'Drums: drums, drums'],
    strings: ['Violin 1: treble, violin', 'Violin 2: treble, violin', 'Viola: alto, violas', 'Cello: bass, cello'],
    oldtime: ['Fiddle: treble, violin', 'Banjo: treble, banjo, banjo.doublec.2', 'Bass: bass8, bass-pizz'],
    rock: ['Voice: treble, piano', 'Electric guitar: treble, electric-guitar, guitar', 'Electric bass: bass8, electric-bass, bass', 'Drums: drums, drums'],
  });
  assert.deepEqual(S.staves(startFor('body')).map((s) => s.kit), ['body']);
  for (const k of Object.keys(STARTS)) {
    const t = startFor(k);
    assert.ok(S.staves(t).every((s) => SOUNDS[s.sound] || HITS[s.sound] || ['drums', STRUM].includes(s.sound)), k);
    assert.ok(Array.from({ length: T.count(t) }, (_, v) => S.isEmpty(t, v)).every(Boolean), `${k} is empty`);
    const { task, ...back } = await unpack(await pack(t));
    assert.deepEqual(says(back), says(t), `${k} in a link`);
    assert.match(toXML(t), /<score-partwise/, k);
  }
});

test('another for the same players as one of theirs, and a copy', () => {
  const own = startFor('orff');
  S.nameStaff(own, 0, 'Everyone');
  S.setSound(own, 1, { level: 40 });
  const last = S.addStaff(own, 4, { clef: 'bass' });
  S.nameStaff(own, last, 'Contrabass bar');
  Object.assign(own, { title: 'Winter Song', key: 1, mode: 'minor', time: [3, 4], tempo: 88, swing: 1.5, colors: true });
  fill(own, 'E4:48 G4:48 B4:48');
  const two = S.secondVoice(own, 0);
  fill(T.line(own, two), 'E4:144');
  const next = like(own);
  assert.deepEqual(says(next), says(own));
  assert.deepEqual([next.title, next.key, next.mode, next.time, next.tempo, next.swing, next.colors, next.measures.length, S.staves(next)[1].level], ['', 1, 'minor', [3, 4], 88, 1.5, true, 8, 40]);
  assert.equal(T.count(next), 6, 'without the second voice');
  assert.ok(next.measures.every((M, m) => T.cap(next, m) === 144 && S.nothing(M.ev) && M.lines.every(S.nothing)));
  // Only those for players it hasn't got here, each once.
  const again = structuredClone(own), plain = T.newTune({ title: 'Reel' });
  fill(plain, 'D5:48');
  assert.deepEqual(theirs([plain, startFor('piano'), own, again, S.newRhythm()]), [own]);
  assert.equal(theirs([own, ...['A', 'B', 'C', 'D', 'E'].map((name) => { const t = startFor('strings'); S.nameStaff(t, 0, name); return t; })]).length, 4);
  // A copy is all of it, and changing it leaves the first alone.
  const copy = copyOf(own);
  assert.deepEqual({ ...copy, title: 'Winter Song' }, own);
  assert.equal(copy.title, 'Winter Song (copy)');
  fill(copy, 'C5:144');
  assert.notDeepEqual(copy.measures[0].ev, own.measures[0].ev);
});

test('at /notation/, one is picked, and kept once there’s something in it; and the page draws every one of them', async () => {
  const p = await at.page({ viewport: { width: 1280, height: 800 } });
  await p.goto(`${at.mock.base}/notation/#tunes`);
  await p.click('button:has-text("New score")');
  await p.waitForSelector('dialog[open] li');
  assert.equal(await p.locator('dialog li').count(), Object.keys(STARTS).length);
  await p.click('dialog button:has-text("String quartet")');
  await p.waitForSelector('.ns[data-drawn]');
  assert.equal(await p.evaluate(() => location.hash), '#new-strings');
  assert.equal(await p.locator('.staffline').count() % 4, 0);
  await type(p, 'g e c');
  assert.deepEqual(says(await theirsNow(p)), says(startFor('strings')));
  // Theirs come first once it has some for other players.
  await p.goto(`${at.mock.base}/notation/#tunes`);
  await p.waitForSelector('.tile:not(.new)');
  await p.click('[aria-label="Make a copy of Untitled"]');
  await p.waitForSelector('.ns[data-drawn]');
  assert.equal(await p.inputValue('.ns-title'), 'Untitled (copy)');
  await p.fill('.ns-title', 'Mine');
  await p.keyboard.press('Enter');
  assert.equal((await theirsNow(p)).title, 'Mine');
  await p.evaluate(async () => { const { store } = await import('/notation/store.js'), S = await import('/notation/staves.js'), tunes = store('mwm-tunes'), r = (await tunes.all()).find((x) => x.tune.title !== 'Mine'); r.tune.title = 'Trio'; S.removeStaff(r.tune, 0); await tunes.put(r); });
  await p.goto(`${at.mock.base}/notation/#tunes`);
  await p.reload();
  await p.waitForSelector('.tile:not(.new)');
  await p.click('button:has-text("New score")');
  assert.equal(await p.locator('dialog li').first().textContent(), 'Like TrioViolin 2, Viola, Cello');
  await p.click('dialog li button');
  await p.waitForSelector('.ns[data-drawn]');
  assert.deepEqual(says(await theirsNow(p)), says(startFor('strings')).slice(1));
  // An address opens each of them, too.
  for (const k of Object.keys(STARTS)) {
    await p.goto('about:blank');
    await p.goto(`${at.mock.base}/notation/#new-${k}`);
    await p.waitForSelector('.ns[data-drawn]');
    assert.equal(await p.locator('.ns-status').textContent(), '', k);
    assert.equal(await p.locator('.staffline').count() % S.rows(startFor(k)).length, 0, `${k}’s staves`);
  }
  await p.goto('about:blank');
  await p.goto(`${at.mock.base}/notation/#new-toString`);
  await p.waitForSelector('.tiles');
  await at.done(p);
});

test('in the studio, too: a new score, and a copy', async () => {
  const p = await at.page({ viewport: { width: 1280, height: 800 } });
  await p.goto(`${at.mock.base}/studio/notation/`);
  await p.click('button:text-is("New score")');
  await p.click('dialog button:text-is("Voice and piano")');
  await p.waitForSelector('.ns[data-drawn]');
  await type(p, 'g');
  assert.deepEqual(says(await kept(p)), says(startFor('song')));
  await p.click('a:text-is("‹ Tunes")');
  await p.click('.nt-list button:text-is("Copy")');
  await p.waitForSelector('.ns[data-drawn]');
  assert.equal(await p.inputValue('.ns-title'), 'Untitled (copy)');
  await p.click('a:text-is("‹ Tunes")');
  await p.waitForSelector('.nt-list li:nth-child(2)');
  await at.done(p);
});
