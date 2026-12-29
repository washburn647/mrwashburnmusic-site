/* Notation Station's finer points: beams he joins or parts (notation/beams.js), who else there is to thank, and where the music slows
   down or speeds up (notation/easing.js). In Node, and then in the editor and on paper. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import { beam, beams } from '../notation/beams.js';
import { paceIn } from '../notation/easing.js';
import { performance, steady } from '../notation/perform.js';
import { toABC, fromABC } from '../notation/abc.js';
import { toText, fromText, pack } from '../notation/link.js';
import { toMidi } from '../notation/midifile.js';
import { readMidi } from '../notation/smf.js';
import { fill, station, type, kept, settled, printed } from './notation-page.mjs';

const eighths = (measures, more = {}) => { const t = T.newTune({ key: 0, measures, ...more }); fill(t, Array(measures * T.full(t) / 24).fill('G4:24').join(' ')); t.measures.length = measures; return t; };
/* The first beam of each note: b(egin), c(ontinue), e(nd) or -. */
const seen = (t, m = 0) => beams(t, m).map(([x]) => (x ? x[0] : '-')).join('');
const q = (i, m = 0) => ({ m, i });

test('a beam is joined or parted, and only what’s different is kept', () => {
  const t = eighths(2);
  assert.equal(seen(t), 'bccebcce');
  assert.equal(beam(t, q(2), q(2)), true);
  assert.deepEqual([seen(t), t.measures[0].ev[2].beam], ['bebebcce', 'part']);
  beam(t, q(2), q(2));
  assert.deepEqual([seen(t), t.measures[0].ev.some((e) => 'beam' in e)], ['bccebcce', false]);
  beam(t, q(4), q(4));
  assert.deepEqual([seen(t), t.measures[0].ev[4].beam], ['bcccccce', 'join']);
  // Some of them are one beam; then a flag each; then as they were.
  const u = eighths(1), ways = Array.from({ length: 4 }, () => { beam(u, q(1), q(5)); return seen(u); });
  assert.deepEqual(ways, ['-bcccebe', '------be', 'bccebcce', '-bcccebe']);
  // Not over a barline, to a longer note or to a rest.
  assert.equal(beam(t, q(0, 1), q(0, 1)), false);
  const v = T.newTune({ measures: 1 });
  fill(v, 'G4:48 G4:24 r:24 G4:24 G4:24 G4:48');
  assert.deepEqual([1, 3].map((i) => beam(v, q(i), q(i))), [false, false]);
  // A note that's made longer has none.
  T.write(t, q(4), { d: 48, dots: 0, p: [{ n: 32, a: 0 }] });
  assert.equal(t.measures[0].ev.some((e) => e.beam), false);
});

test('beams go into a link and ABC, and back', () => {
  const t = eighths(2);
  beam(t, q(2), q(2)); beam(t, q(1, 1), q(5, 1));
  for (const back of [fromText(toText(t)), fromABC(toABC(t)).tune]) assert.deepEqual([back.measures, seen(back), seen(back, 1)], [t.measures, 'bebebcce', '-bcccebe']);
  // Anybody else's ABC is beamed as the time signature has it, however it's spaced.
  assert.equal(seen(fromABC('X:1\nM:4/4\nL:1/8\nK:C\nG G G G GG GG |').tune), 'bccebcce');
  assert.equal(toABC(eighths(1)).includes('%%beamed'), false);
});

const CREDITS = { subtitle: 'A lullaby', composer: 'Ann Example', lyricist: 'Bo Sample', arranger: 'Cy Test', rights: '© 2026 Ann Example' };
const credits = (t) => Object.fromEntries(Object.keys(CREDITS).map((k) => [k, t[k]]));

test('who else there is to thank goes into a link and ABC, and back', () => {
  const t = Object.assign(eighths(1), { title: 'Moon' }, CREDITS);
  for (const back of [fromText(toText(t)), fromABC(toABC(t)).tune]) assert.deepEqual([back.title, credits(back), back.below], ['Moon', CREDITS, undefined]);
  const other = fromABC('X:1\nT:A\nC:Words and music by Di\nC:arr. Ed\nM:4/4\nK:C\nG4 G4|').tune;
  assert.deepEqual([other.composer, other.arranger, other.lyricist], ['Words and music by Di', 'Ed', undefined]);
});

test('rit. and accel. are played, till something says otherwise', () => {
  assert.deepEqual(['rit.', 'Molto rit.', 'poco rall.', 'accel.', 'poco a poco accelerando', 'A tempo', 'ritmico', 'dolce', 'little'].map((x) => paceIn(x)?.by ?? null), [0.7, 0.55, 0.85, 1.35, 1.35, 1, null, null, null]);
  const text = (t, m, at, is) => { (t.measures[m].texts ||= []).push({ t: at, text: is }); return t; };
  const starts = (t) => performance(t).played.map((x) => x.t), long = (t) => performance(t).length;
  assert.equal(long(eighths(4)), 16);
  const rit = text(eighths(4), 3, 0, 'rit.');
  assert.deepEqual(starts(rit), [0, 4, 8, 12]);
  // From as fast as it was to 0.7 of that over four beats: 4 ln(0.7) / -0.3.
  assert.ok(Math.abs(long(rit) - 12 - 4 * Math.log(0.7) / -0.3) < 1e-6);
  const each = performance(rit).notes.filter((x) => x.m === 3).map((x) => x.dur);
  assert.ok(each.every((x, k) => !k || x > each[k - 1]), 'each is longer than the one before');
  assert.ok(long(text(eighths(4), 3, 0, 'accel.')) < 16);
  // In tempo again at a tempo, and at a new section.
  const back = (t) => { const s = starts(t); return s[3] - s[2]; };
  assert.equal(back(text(text(eighths(4), 1, 0, 'rit.'), 2, 0, 'a tempo')), 4);
  const part = text(eighths(4), 1, 0, 'rit.');
  part.measures[2].sec = 'B';
  assert.equal(back(part), 4);
  // Nothing says so: it stays slow.
  assert.ok(back(text(eighths(4), 0, 0, 'rit.')) > 4.5);
  // Into a slower tempo it gets just that slow.
  const into = text(eighths(4), 1, 0, 'rit.');
  T.setTempo(into, 50, 2);
  const last = performance(into).notes.filter((x) => x.m === 1).at(-1).dur;
  assert.ok(last > 0.85 && last < 1, `${last}`);
  assert.equal(long(steady(rit)), 16);
  // In a MIDI file it's another tempo each beat.
  assert.equal(readMidi(toMidi(rit)).tempos.length, 5);
});

test('nobody plays a chord from N.C. to the next one', async () => {
  const t = eighths(4), { partsOf } = await import('../studio/oldtime/tune.js');
  for (const [m, name] of [[0, 'D'], [1, 'nc'], [2, 'G']]) assert.ok(T.setChord(t, { m, t: 0 }, name));
  const strummed = () => [0, 1, 2, 3].map((m) => performance(t).notes.some((x) => x.v === undefined && x.m === m));
  assert.deepEqual([t.measures[1].chords[0].name, strummed()], ['N.C.', [true, false, true, true]]);
  for (const back of [fromText(toText(t)), fromABC(toABC(t)).tune]) assert.deepEqual(back.measures.map((M) => M.chords.map((c) => c.name).join()), ['D', 'N.C.', 'G', '']);
  T.transpose(t, 2);
  assert.deepEqual(t.measures.map((M) => M.chords.map((c) => c.name).join()), ['E', 'N.C.', 'A', '']);
  // The Old Time Corner has no such chord.
  assert.doesNotMatch(JSON.stringify(partsOf(t).parts), /N\.C/);
});

test('a note is respelled, one by its next name and more as the key has them, all sharps and all flats', () => {
  const t = T.newTune({ key: 0, measures: 1 }), names = () => t.measures[0].ev.filter((e) => e.p.length).map((e) => 'CDEFGAB'[e.p[0].n % 7] + ({ 1: '#', '-1': 'b' }[e.p[0].a] || '')).join(' ');
  fill(t, 'F#4:48 A4:48 Bb4:48 G4:48');
  assert.equal(T.respell(t, q(0)), true);
  assert.equal(names(), 'Gb A Bb G');
  T.respell(t, q(0));
  assert.equal(names(), 'F# A Bb G');
  const sound = () => performance(t).notes.map((x) => x.midi).join(), was = sound(), seen = new Set();
  for (let k = 0; k < 3; k++) { T.respell(t, q(0), q(3)); seen.add(names()); assert.equal(sound(), was); }
  assert.ok(seen.has('F# A A# G') && seen.has('Gb A Bb G'), [...seen].join(' | '));
  assert.equal(T.respell(T.newTune({ measures: 1 }), q(0)), false);
});

/* ---- In the browser ---- */

const web = station();

test('a file has the beams and the credits, and one from another program keeps its own beams', async () => {
  const p = await web.page(), t = Object.assign(eighths(2), { title: 'Moon' }, CREDITS);
  T.setChord(t, { m: 0, t: 0 }, 'D'); T.setChord(t, { m: 1, t: 0 }, 'N.C.');
  beam(t, q(2), q(2)); beam(t, q(1, 1), q(5, 1));
  await p.goto(`${web.mock.base}/notation/`);
  const read = (list) => p.evaluate(async (all) => {
    const [{ toXML }, { fromXML }] = await Promise.all([import('/notation/xml.js'), import('/notation/read.js')]);
    const doc = (x) => new DOMParser().parseFromString(x, 'text/xml'), text = toXML(all);
    const bare = text.replace(/<beam .*?<\/beam>/g, '');
    return { back: fromXML(doc(text)), bare: fromXML(doc(bare)).tune, text };
  }, list);
  const { back, bare, text } = await read(t);
  assert.deepEqual([back.tune.measures, credits(back.tune), back.lost], [t.measures, CREDITS, []]);
  assert.match(text, /<creator type="lyricist">Bo Sample<\/creator><creator type="arranger">Cy Test<\/creator><rights>/);
  assert.equal(seen(bare), 'bccebcce', 'a file that says nothing of beams has the usual ones');
  await web.done(p);
});

test('Shift+J, the credits and rit. in the editor, and all of it on paper', async () => {
  const p = await web.fresh();
  await type(p, '4 G G G G Shift+J');
  await settled(p);
  const flags = async () => (await kept(p)).measures[0].ev.slice(0, 4).map((e) => e.beam || '');
  assert.deepEqual(await flags(), ['', '', '', 'part']);
  await type(p, 'Shift+J');
  assert.deepEqual(await flags(), ['', '', '', '']);
  await type(p, '# J');
  assert.deepEqual((await kept(p)).measures[0].ev[3].p, [{ n: 33, a: -1 }], 'G sharp is A flat');
  await type(p, 'J');
  await p.fill('[aria-label="Title"]', 'Moon');
  await p.click('.ns-credits summary');
  for (const [name, k] of [['Subtitle', 'subtitle'], ['Words by', 'lyricist'], ['Arranged by', 'arranger'], ['Copyright', 'rights']]) await p.fill(`.ns-credits [aria-label="${name}"]`, CREDITS[k]);
  await p.fill('[aria-label="Composer"]', CREDITS.composer);
  await p.keyboard.press('Enter');
  assert.deepEqual(credits(await kept(p)), CREDITS);
  await p.click('.ns-tools button:text-is("Form")');
  const rit = async () => { await p.click('summary:text-is("From here")'); await p.click('[data-id="rit"]'); };
  await rit();
  assert.equal((await kept(p)).measures.flatMap((M) => M.texts || []).map((x) => x.text).join(), 'rit.');
  assert.equal(await p.getAttribute('[data-id="rit"]', 'aria-pressed'), 'true');
  await rit();
  assert.equal((await kept(p)).measures.flatMap((M) => M.texts || []).length, 0);
  await printed(p);
  const at = await p.$$eval('.ns-print text', (l) => l.map((x) => { const r = x.getBoundingClientRect(); return [x.textContent, r.top, r.bottom]; }));
  const y = (text) => at.find(([x]) => x === text) || assert.fail(`no ${text}`), music = await p.$eval('.ns-print .staffline', (x) => x.getBoundingClientRect().top);
  const down = ['Moon', 'A lullaby', 'Ann Example', 'Arr. Cy Test'].map(y);
  assert.ok(down.every(([, top], k) => !k || top >= down[k - 1][2] - 6), JSON.stringify(down));
  assert.ok(y('Words by Bo Sample')[2] < music && y('Arr. Cy Test')[2] < music && y('© 2026 Ann Example')[1] > music);
  await web.done(p);
});

test('a shared tune says who else made it', async () => {
  const p = await web.page();
  await p.goto(`${web.mock.base}/notation/#t=${await pack(Object.assign(eighths(2), { title: 'Moon' }, CREDITS))}`);
  await p.waitForSelector('.ns-view[data-drawn]');
  assert.deepEqual([await p.textContent('.ns-view h1'), await p.textContent('.ns-by'), await p.textContent('.ns-rights')], ['MoonA lullaby', 'Ann Example · Words by Bo Sample · Arr. Cy Test', '© 2026 Ann Example']);
  await web.done(p);
});
