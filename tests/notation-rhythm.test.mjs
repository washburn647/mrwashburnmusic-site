/* Rhythms and drums in Notation Station: a staff that shows only its rhythm, tapped on an instrument, and a
   drum set's; how they sound, and go into a link, ABC and a file and come back, in Node; then in
   Chromium whole rhythms to tap in, letters that write one, the drums' pads, and files. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as T from '../notation/tune.js';
import * as K from '../notation/marks.js';
import * as F from '../notation/form.js';
import * as St from '../notation/staves.js';
import { KIT, HITS, hitFrom, kitFrom, inKit } from '../notation/sounds.js';
import { performance as perform } from '../notation/perform.js';
import { fromABC, toABC } from '../notation/abc.js';
import { toText, fromText } from '../notation/link.js';
import { toXML } from '../notation/xml.js';
import { eventsOf } from '../notation/blocks.js';
import { music, n, fill, station, type, kept, settled } from './notation-page.mjs';

const { devices } = createRequire(import.meta.url)('playwright');
const at = (m, i) => ({ m, i }), copy = (x) => JSON.parse(JSON.stringify(x));
const drum = (name) => { const { n: line, a } = KIT.find((x) => x.name === name); return { n: line, a }; };
/** Each measure's drums by name, up to the last there are, + between those struck together: 'Bass drum+Hi-hat:24'. */
const struck = (tune, v = 0) => T.line(tune, v).measures.slice(0, T.lastUsed(tune) + 1).map((M) => M.ev.map((e) => `${e.p.map((x) => inKit(x)?.name).join('+') || 'r'}:${e.len}`).join(' '));
/** A drum set playing eighths: a beat, and the last hi-hat open. */
function beat(measures = 1) {
  const t = T.newTune({ key: 0, measures });
  T.setClef(t, 'drums');
  for (let k = 0; k < 8 * measures; k++) {
    const q = at(Math.floor(k / 8), k % 8);
    T.write(t, q, { d: 24, p: [drum(k % 8 === 7 ? 'Open hi-hat' : 'Hi-hat')] });
    if (k % 2 === 0) T.addPitch(t, q, drum(k % 4 ? 'Snare' : 'Bass drum'));
  }
  return t;
}

test('a rhythm is only what a staff shows: it’s tapped once for each note, and the notes are still there after', () => {
  const t = T.newTune({ key: 0, measures: 1 });
  fill(t, 'C4:48 E4:24 G4:24 C5:96');
  T.addPitch(t, at(0, 3), n('E5'));
  St.setSound(t, 0, { sound: 'violin' });
  const before = copy(t);
  St.showRhythm(t, 0, true);
  const [s] = St.staves(t), { notes } = perform(t);
  assert.deepEqual([s.rhythm, s.struck, s.sound, s.clef], [true, true, 'claves', 'treble']);
  assert.deepEqual(notes.map((x) => x.t), [0, 1, 1.5, 2]);
  St.setSound(t, 0, { sound: 'tambourine' });
  assert.deepEqual([t.hit, t.sound, St.staves(t)[0].sound], ['tambourine', 'violin', 'tambourine']);
  St.setSound(t, 0, { sound: 'claves' });
  St.showRhythm(t, 0, false);
  assert.deepEqual(copy(t), before);
  // Its tab, if it had one, waits too; and it's never half of a piano.
  Object.assign(t, { tab: { is: 'guitar' }, rhythm: true });
  St.addStaff(t, 0, { clef: 'bass', brace: true });
  assert.deepEqual(St.staves(t).map((x) => [x.tab, x.brace]), [[null, false], [null, false]]);
});

test('a drum set has a letter for the usual ones, another way to play some, and goes up and down by drums', () => {
  const t = beat();
  assert.deepEqual(struck(t), ['Bass drum+Hi-hat:24 Hi-hat:24 Snare+Hi-hat:24 Hi-hat:24 Bass drum+Hi-hat:24 Hi-hat:24 Snare+Hi-hat:24 Open hi-hat:24']);
  assert.deepEqual([...'CDEFGAB'].map((k) => inKit({ n: T.nearest('CDEFGAB'.indexOf(k), 0, t), a: 0 }).name), ['Snare', 'Middle tom', 'High tom', 'Bass drum', 'Hi-hat', 'Low tom', 'Crash']);
  // A sharp is the other way to play it, and again takes that off; a bass drum hasn't one.
  assert.equal(T.accidental(t, at(0, 1), 1), true);
  assert.equal(inKit(t.measures[0].ev[1].p[0]).name, 'Open hi-hat');
  T.accidental(t, at(0, 1), 1);
  assert.equal(inKit(t.measures[0].ev[1].p[0]).name, 'Hi-hat');
  T.write(t, at(0, 1), { d: 24, p: [drum('Bass drum')] });
  assert.equal(T.accidental(t, at(0, 1), 1), false);
  // Up from the bass drum is the next thing there is, whichever line that's on; and there's an end to it.
  const names = [];
  for (let k = 0; k < 12; k++) { names.push(inKit(t.measures[0].ev[1].p[0]).name); if (!T.move(t, at(0, 1), 1)) break; }
  assert.deepEqual(names, ['Bass drum', 'Low tom', 'Snare', 'Middle tom', 'High tom', 'Ride', 'Hi-hat', 'Crash', 'Splash']);
  assert.equal(T.drumsFrom(t, drum('Bass drum').n, drum('Snare').n), 2);
  // Two of them can't be brought onto one line, and nothing else can be written there.
  T.repitch(t, at(0, 0), () => [drum('Low tom'), drum('Snare')]);
  assert.equal(T.repitch(t, at(0, 0), (p) => [p[0], { ...p[0] }]), false);
  assert.equal(T.repitch(t, at(0, 0), () => [{ n: 34, a: 0 }]), false);
});

test('notes that come to a drum set are the nearest drums; a key and what it does leave drums alone', () => {
  const t = T.newTune({ key: 2, measures: 1 });
  fill(t, 'D4:48 F#4:48 A4:48 D5:48');
  St.addStaff(t, 0, { clef: 'drums' });
  T.paste(T.line(t, 1), at(0, 0), T.copy(t, at(0, 0), at(0, 3)));
  assert.deepEqual(struck(t, 1), ['Hi-hat pedal:48 Bass drum:48 Low tom:48 Middle tom:48']);
  const before = copy(t.measures[0].lines);
  T.transpose(t, -3); T.setKey(t, 4, 'major');
  assert.deepEqual([copy(t.measures[0].lines), music(t)[0]], [before, 'E4:48 G#4:48 B4:48 E5:48']);
  T.setClef(t, 'drums');
  assert.deepEqual(struck(t), ['Bass drum:48 Low tom:48 Snare:48 High tom:48']);
  assert.deepEqual([St.keyless(t), St.inShort(t), St.inShort(T.newTune())], [true, '4/4', 'D major, 4/4']);
});

test('an open hi-hat rings till the hi-hat’s played again, and a trill on a drum is a roll', () => {
  const t = beat(2), { notes } = perform(t), open = notes.filter((x) => x.ring);
  assert.deepEqual(open.map((x) => [x.t, x.ring]), [[3.5, 0.5]]);
  assert.equal(notes.length, 16 + 8);
  K.mark(t, at(0, 2), at(0, 2), 'trill-mark');
  assert.equal(new Set(perform(t).notes.filter((x) => x.i === 2 && !x.m).map((x) => x.midi)).size, 2);
});

test('a file says what each thing struck is, as other programs do', () => {
  const t = T.newTune({ key: 0, measures: 1 });
  fill(t, 'C5:48 C5:24 C5:24 C5:96');
  Object.assign(t, { rhythm: true, hit: 'tambourine' });
  const xml = toXML(t);
  assert.match(xml, /<part-name>Rhythm<\/part-name>/);
  assert.match(xml, /<instrument-sound>drum\.tambourine<\/instrument-sound>.*<midi-channel>10<\/midi-channel>.*<midi-unpitched>55<\/midi-unpitched>/s);
  assert.match(xml, /<clef><sign>percussion<\/sign>.*<staff-lines>1<\/staff-lines>/s);
  assert.equal([...xml.matchAll(/<unpitched><display-step>E<\/display-step><display-octave>4<\/display-octave><\/unpitched>/g)].length, 4);
  assert.doesNotMatch(xml, /<pitch>|<accidental>/);
  const kit = toXML(beat());
  assert.deepEqual([...kit.matchAll(/<instrument-name>(.*?)</g)].map((x) => x[1]).sort(), ['Bass drum', 'Hi-hat', 'Open hi-hat', 'Snare']);
  assert.deepEqual([...kit.matchAll(/<notehead>(.*?)</g)].map((x) => x[1]), [...Array(7).fill('x'), 'circle-x']);
  assert.match(kit, /<midi-unpitched>37<\/midi-unpitched>/);          // one more than its number: MusicXML counts from 1
});

test('what a part is tapped on, from what another program calls it', () => {
  assert.deepEqual([hitFrom('metal.triangle', 0, ''), hitFrom('', 81, ''), hitFrom('', 80, ''), hitFrom('', 0, 'Egg shaker'), hitFrom('', 0, 'Snare'), hitFrom('', 0, ''), hitFrom('drum.timbale', 65, 'x')],
    ['triangle', 'triangle', 'finger-cymbals', 'shaker', 'snare', 'claves', 'snare']);
  assert.deepEqual([35, 40, 57, 46, 48, 99].map((k) => kitFrom(k).name), ['Bass drum', 'Snare', 'Crash', 'Open hi-hat', 'High tom', 'Snare']);
  for (const [k, { key }] of Object.entries(HITS)) assert.equal(hitFrom('', key, ''), k);
});

test('a drum set and a rhythm go into a link, and one with what isn’t a drum doesn’t open', () => {
  const t = beat();
  St.addStaff(t, 0, { rhythm: true });
  St.setSound(t, 1, { sound: 'cowbell' });
  fill(T.line(t, 1), 'F5:48 r:48 C4:96');
  t.measures.length = 1;
  assert.deepEqual(fromText(toText(t)), copy(t));
  const melody = T.newTune({ key: 0, measures: 1 });
  fill(melody, 'B4:192');
  const text = toText(melody), x = JSON.parse(text);
  x.l[0].c = 'drums';
  assert.throws(() => fromText(JSON.stringify(x)));
});

test('ABC has them as abc2midi and abcm2ps know them, and other people’s drum parts come in', () => {
  const t = beat();
  St.addStaff(t, 0, { rhythm: true });
  St.setSound(t, 1, { sound: 'cowbell' });
  fill(T.line(t, 1), 'B4:48 B4:24 B4:24 B4:96');
  t.measures.length = 1;
  const text = toABC(t);
  for (const line of ['V:1 clef=perc', 'V:2 clef=perc stafflines=1', '%%MIDI drummap B 56', '%%MIDI drummap ^g 46', '%%percmap F 36', '%%MIDI channel 10', 'K:C']) assert.ok(text.split('\n').includes(line), `${line}\n${text}`);
  const back = fromABC(text);
  assert.deepEqual([struck(back.tune), music(T.line(back.tune, 1)), back.tune.lines, back.lost], [struck(t), ['B4:48 B4:24 B4:24 B4:96'], [{ rhythm: true, hit: 'cowbell' }], []]);
  // A drum part under a tune, by what its notes are said to be.
  const other = fromABC(`X:1
T:Jig with drums
M:6/8
L:1/8
V:1
V:2 clef=perc
K:G
%%MIDI drummap F 36
%%MIDI drummap ^c 42
%%MIDI drummap c 38
[V:1] GBd gdB | G6 |
[V:2] F2^c =c2^c | F6 |`);
  assert.deepEqual([other.lost, St.staves(other.tune).map((s) => s.sound), struck(other.tune, 1)], [[], ['piano', 'drums'], ['Bass drum:48 Hi-hat:24 Snare:48 Hi-hat:24', 'Bass drum:144']]);
  // One thing by itself is a rhythm.
  const bodhran = fromABC('X:1\nM:6/8\nL:1/8\nK:C clef=perc stafflines=1\nB3 BBB|B6|');
  assert.deepEqual([St.staves(bodhran.tune)[0].rhythm, music(bodhran.tune)], [true, ['B4:72 B4:24 B4:24 B4:24', 'B4:144']]);
});

/* A rhythm has only its rhythm anywhere else, and nothing struck has fingers; in ABC, music with only that is in no key. */
function shown(tune, abc = false) {
  const t = copy(tune), list = St.staves(t);
  if (abc && St.keyless(t)) { Object.assign(t, { key: 0, mode: 'major' }); for (const M of t.measures) { delete M.key; delete M.mode; } }
  for (const s of list) for (const v of s.two ? [s.v, s.v + 1] : [s.v]) for (const e of T.line(t, v).measures.flatMap((M) => M.ev)) {
    if (s.struck) delete e.fing;
    if (s.rhythm) { if (e.p.length) e.p = [{ n: 34, a: 0 }]; if (e.grace) e.grace = e.grace.map(() => ({ n: 34, a: 0 })); }
  }
  return t;
}
/* All there is to a tune, whichever way its measures say how long they are, up to its last note. */
function whole(tune) {
  const { measures, ...rest } = copy(tune), last = T.lastUsed(tune);
  return { ...rest, measures: measures.slice(0, last + 1).map(({ len, time, ...M }, m) => ({ ...M, long: T.cap(tune, m), time: T.crooked(tune, m) ? T.ownTime(tune, m) : T.timeAt(tune, m) })) };
}
function anyTunes(many) {
  let seed = 11;
  const R = (k) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % k; }, one = (list) => list[R(list.length)], out = [];
  for (let k = 0; k < many; k++) {
    const tune = T.newTune({ title: 'Tune', time: one(T.TIMES).split('/').map(Number), key: R(11) - 5, mode: one(Object.keys(T.MODES)), measures: 3 + R(3) }), kind = R(4);
    if (kind === 0) St.showRhythm(tune, 0, true); else if (kind === 1) T.setClef(tune, 'drums'); else St.addStaff(tune, 0, kind === 2 ? { rhythm: true } : { clef: 'drums' });
    for (const s of St.staves(tune)) if (s.rhythm && R(2)) St.setSound(tune, s.v, { sound: one(Object.keys(HITS)) });
    if (!R(3)) St.secondVoice(tune, T.count(tune) - 1);
    for (let j = 0; j < 45; j++) {
      const L = T.line(tune, R(T.count(tune))), m = R(tune.measures.length), pos = at(m, R(L.measures[m].ev.length)), note = !T.isRest(T.at(L, pos)), end = T.places(L, pos, at(tune.measures.length - 1, 0))[R(5)] || pos;
      const x = () => (T.onDrums(L) ? drum(one(KIT).name) : { n: T.topOf(L) - 10 + R(14), a: R(3) - 1 }), p = [x()];
      one([() => T.write(L, pos, { d: one(T.VALUES), p: R(5) ? p : [] }), () => T.write(L, pos, { d: one(T.VALUES.slice(0, 5)), dots: 1, p }), () => T.write(L, pos, { d: 24, p }), () => T.triplet(L, pos, one([12, 24, 48]), one([[3, 2], [3, 2], [5, 4], [7, 4], [2, 3], [4, 3], [6, 4], [9, 8], [7, 8]])), () => T.tie(L, pos),
        () => note && T.addPitch(L, pos, x()), () => note && K.grace(L, pos, x()), () => note && T.accidental(L, pos, R(3) - 1), () => note && T.move(L, pos, R(3) - 1), () => K.mark(L, pos, end, one(Object.keys(K.MARKS))), () => K.hairpin(L, pos, end, one(['<', '>'])),
        () => T.setChord(tune, { m, t: 24 * R(T.cap(tune, m) / 24) }, one(['G', 'Am7'])), () => F.setText(tune, { m, t: 0 }, 'softly'), () => T.toggleRepeat(tune, m, one(['rs', 're'])), () => R(3) || T.setTime(tune, one(T.TIMES).split('/').map(Number), m),
        () => R(3) || T.setKey(tune, R(11) - 5, 'minor', m), () => T.moveAll(L, pos, end, R(3) - 1), () => R(3) || T.transpose(tune, R(11) - 5)])();
      for (const Q of T.every(tune)) for (const e of Q.measures.flatMap((M) => M.ev)) for (const y of [...e.p, ...(e.grace || [])]) assert.ok(T.onDrums(Q) ? inKit(y) : T.within(Q, y.n), JSON.stringify([k, j, y]));
    }
    // Something on every line, and each empty measure one rest.
    for (const L of T.every(tune)) if (T.isRest(L.measures[0].ev[0])) T.write(L, at(0, 0), { d: 24, p: [T.onDrums(L) ? drum('Snare') : { n: T.topOf(L) - 4, a: 0 }] });
    tune.measures.forEach((M, m) => { for (const ev of [M.ev, ...(M.lines || [])]) if (T.silent(ev)) ev.splice(0, ev.length, { len: T.cap(tune, m), d: 0, dots: 0, p: [], full: true }); });
    tune.measures.length = T.lastUsed(tune) + 1;
    out.push(tune);
  }
  return out;
}

test('any rhythm or drum part at all is the same through a link, and as ABC and back', () => {
  for (const tune of anyTunes(80)) {
    perform(tune);
    assert.deepEqual(fromText(toText(tune)), copy(tune));
    const text = toABC(tune), back = fromABC(text);
    assert.deepEqual([whole(back.tune), back.lost], [whole(shown(tune, true)), []], text);
  }
});

test('a figure goes in anywhere, whatever the time: what it’s made of adds up, and every measure is still full', () => {
  assert.deepEqual(eventsOf('q.e', n('B4')).map((e) => [e.len, e.d, e.dots, e.p.length]), [[72, 48, 1, 1], [24, 24, 0, 1]]);
  assert.deepEqual(eventsOf('(eee)', n('B4')).map((e) => [e.len, e.tup]), [[16, 's'], [16, 'm'], [16, 'e']]);
  assert.deepEqual(eventsOf('Ee', n('B4'), true).map((e) => [e.len, e.d, e.p.length]), [[48, 48, 0], [48, 48, 1]]);
  for (const time of T.TIMES) for (const text of ['q', 'ssss', 'e.s', '(eee)', 'q.e', 'eqe', 'eee', 'h.', 'Q.', 'Qe']) for (let t = 0; t < 8; t++) {
    const tune = T.newTune({ time: time.split('/').map(Number), measures: 2 });
    for (let k = 0; k < t; k++) T.write(tune, T.places(tune, at(0, 0), at(1, 0))[k] || at(0, 0), { d: 12, p: [n('B4')] });
    const ev = eventsOf(text, n('B4')), { b, next } = T.paste(tune, at(0, tune.measures[0].ev.length - 1), { time: tune.time, len: ev.reduce((s, e) => s + e.len, 0), ev });
    assert.ok(T.at(tune, b) && T.at(tune, next));
    tune.measures.forEach((M, m) => assert.ok(Math.abs(M.ev.reduce((s, e) => s + e.len, 0) - T.cap(tune, m)) < 1e-6, `${time} ${text} ${t}`));
  }
});

/* ---- In the browser ---- */

const S = station();
const { page, done } = S;
/* A new rhythm, open in the studio. */
async function rhythm(opts) {
  const p = await page(opts);
  await p.goto(S.mock.base + '/studio/notation/');
  await p.click('button:text-is("New rhythm")');
  await p.waitForSelector('.ns[data-drawn]');
  return p;
}
const COMPUTER = { viewport: { width: 1280, height: 900 } }, IPAD = { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true };
const staffIs = async (p, name) => { await p.click('.ns-menu.down:first-child > summary'); await p.click(`.ns-clefs button:text-is("${name}")`); await p.keyboard.press('Escape'); await settled(p); };
const shows = (p, list) => p.evaluate((all) => all.map((q) => { const el = document.querySelector(q); return !!el && el.offsetParent !== null; }), list);
const lit = (p) => p.$$eval('.ns-pads .on', (l) => l.map((x) => x.ariaLabel));
const used = (t, v = 0) => music(T.line(t, v)).slice(0, T.lastUsed(t) + 1);

test('a new rhythm by keyboard: a letter for each length, a rest with Shift, a dot, a tie, and notes again if he wants them', async () => {
  const p = await rhythm(COMPUTER);
  // There's no key, no sharps and no up or down to it.
  assert.deepEqual(await shows(p, ['[aria-label="Key"]', '[data-id="sharp"]', '[data-id="up"]', '.ns-piano', '.ns-blocks', '[aria-label="Time signature"]']), [false, false, false, false, true, true]);
  await type(p, 'q q e e q Shift+Q q . e h s s');
  await settled(p);
  assert.deepEqual(used(await kept(p)), ['B4:48 B4:48 B4:24 B4:24 B4:48', 'r:48 B4:72 B4:24 B4:48~', 'B4:48 B4:12 B4:12 r:24 r:96']);
  await type(p, 'ArrowUp #');
  assert.equal(await p.textContent('.ns-status'), 'There’s no high or low on this staff');
  // Over a note he's gone back to it's another one, in its place.
  await type(p, 'Home h');
  assert.equal(used(await kept(p))[0], 'B4:96 B4:24 B4:24 B4:48');
  await type(p, 'ArrowLeft ,');
  assert.equal(used(await kept(p))[0], 'B4:96~ B4:24 B4:24 B4:48');
  // A melody shown this way is a melody again, and two different notes can be held as one.
  await staffIs(p, 'Treble');
  assert.deepEqual(await shows(p, ['[aria-label="Key"]', '[data-id="sharp"]', '.ns-blocks']), [true, true, false]);
  await type(p, 'End 5 c e');
  await staffIs(p, 'Rhythm');
  assert.equal(used(await kept(p))[2], 'B4:48 B4:12 B4:12 C5:48 E5:48 r:24');
  await type(p, 'ArrowLeft ArrowLeft ,');
  assert.equal(used(await kept(p))[2], 'B4:48 B4:12 B4:12 C5:48~ C5:48 r:24');
  await done(p);
});

test('on an iPad: whole rhythms tapped in, as the time signature and what they’re said like have them', async () => {
  const p = await rhythm(IPAD);
  const figures = () => p.$$eval('.ns-blocks button', (l) => l.map((x) => x.value));
  assert.deepEqual((await figures()).slice(0, 5), ['q', 'ee', 'Q', 'h', 'ssss']);
  for (const x of ['q', 'ee', 'ssss', '(eee)', 'q.e', 'Ee']) await p.tap(`.ns-blocks [value="${x}"]`);
  await settled(p);
  assert.deepEqual(used(await kept(p)), ['B4:48 B4:24 B4:24 B4:12 B4:12 B4:12 B4:12 B4:163 B4:163 B4:163', 'B4:72 B4:24 r:24 B4:24 r:48']);
  // Each is one thing to undo, or to take back a note at a time.
  await p.tap('[data-id="undo"]');
  await p.tap('[data-id="undo"]');
  await p.tap('[data-id="erase"]');
  assert.deepEqual(used(await kept(p)), ['B4:48 B4:24 B4:24 B4:12 B4:12 B4:12 B4:12 B4:163 B4:163 r:163']);
  // In six-eight they're six-eight's, with what they're said like once the tune shows that.
  await p.selectOption('[aria-label="Time signature"]', '6/8');
  assert.deepEqual((await figures()).slice(0, 4), ['q.', 'eee', 'qe', 'eq']);
  assert.equal(await p.locator('.ns-blocks text').count(), 0);
  await p.tap('summary:text-is("View")');
  await p.tap('.ns-look button:text-is("Du de")');
  assert.deepEqual(await p.$$eval('.ns-blocks [value="eee"] text', (l) => l.map((x) => x.textContent)), ['du', 'da', 'di']);
  // None is longer than a measure. They're put away, and that's remembered.
  await p.selectOption('[aria-label="Time signature"]', '2/4');
  assert.deepEqual([(await figures()).includes('h'), (await figures()).includes('w')], [true, false]);
  await p.tap('.ns-set button:text-is("Rhythms")');
  assert.deepEqual(await shows(p, ['.ns-blocks', '.ns-piano']), [false, false]);
  await p.reload();
  await p.waitForSelector('.ns[data-drawn]');
  assert.deepEqual(await shows(p, ['.ns-blocks']), [false]);
  await done(p);
});

test('a MIDI keyboard plays a rhythm with any key, and a drum set with MIDI’s own drums', async () => {
  const p = await page(COMPUTER);
  await p.addInitScript(() => {
    const input = { name: 'My pads', state: 'connected', onmidimessage: null };
    window.play = (...keys) => { for (const how of [80, 0]) for (const key of keys) input.onmidimessage?.({ data: [0x90, key, how], timeStamp: performance.now() }); };
    Object.defineProperty(navigator, 'requestMIDIAccess', { value: async () => ({ inputs: new Map([['1', input]]), onstatechange: null }) });
  });
  await p.goto(S.mock.base + '/studio/notation/');
  await p.click('button:text-is("New rhythm")');
  await p.waitForSelector('.ns[data-drawn]');
  await p.click('button:text-is("MIDI")');
  await type(p, '4');
  for (const key of [21, 60, 108]) await p.evaluate((k) => window.play(k), key);
  await p.evaluate(() => window.play(60, 64));
  assert.deepEqual(used(await kept(p)), ['B4:24 B4:24 B4:24 B4:24 r:96']);
  await staffIs(p, 'Drum set');
  await type(p, 'End');
  await p.evaluate(() => { window.play(36, 42); window.play(40); });
  assert.match(struck(await kept(p))[0], / Bass drum\+Hi-hat:24 Snare:24 r:48$/);
  await done(p);
});

test('a drum set: letters and pads, two struck at once, up and down by drums, a tap and a drag on the staff', async () => {
  const p = await rhythm(IPAD);
  await staffIs(p, 'Drum set');
  await type(p, '4 f Shift+G g c Shift+G g #');
  await settled(p);
  assert.deepEqual([struck(await kept(p)), await lit(p)], [['Bass drum+Hi-hat:24 Hi-hat:24 Snare+Hi-hat:24 Open hi-hat:24 r:96'], ['Open hi-hat']]);
  // Two pads pressed at once are struck together.
  const mid = async (name) => { const b = await p.locator(`.ns-pads [aria-label="${name}"]`).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const cdp = await p.context().newCDPSession(p), [x, y] = [await mid('Crash'), await mid('Bass drum')];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...x, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...x, id: 1 }, { ...y, id: 2 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  assert.equal(struck(await kept(p))[0], 'Bass drum+Hi-hat:24 Hi-hat:24 Snare+Hi-hat:24 Open hi-hat:24 Bass drum+Crash:24 r:24 r:48');
  assert.deepEqual(await lit(p), ['Crash', 'Bass drum']);
  await p.tap('.ns-pads [aria-label="Snare"]');
  await p.tap('[data-id="up"]');
  assert.match(struck(await kept(p))[0], / Middle tom:24 r:48$/);
  assert.deepEqual(await lit(p), ['Middle tom']);
  // A tap on the staff is the drum that's nearest, and a drag goes from one to another.
  const spot = async (over, name) => { await settled(p); const b = await p.locator(`${over}:not([hidden])`).boundingBox(), sp = b.height / 9; return [b.x + b.width / 2, b.y + (2.4 + (38 - drum(name).n) / 2) * sp]; };
  await p.touchscreen.tap(...await spot('.ns-line', 'High tom'));
  assert.deepEqual(await lit(p), ['High tom']);
  await p.keyboard.press('ArrowLeft');
  const from = await spot('.ns-band', 'High tom'), to = await spot('.ns-band', 'Low tom');
  await p.mouse.move(...from);
  await p.mouse.down();
  await p.mouse.move(...to, { steps: 4 });
  await p.mouse.up();
  assert.deepEqual(await lit(p), ['Low tom']);
  await done(p);
});

const read = (p, list) => p.evaluate(async (all) => {
  const { fromXML } = await import('/notation/read.js');
  return all.map((x) => fromXML(new DOMParser().parseFromString(x, 'application/xml')));
}, [list].flat());

test('a file keeps a rhythm and a drum set as they were, and other programs’ drum parts come in as one or the other', async () => {
  const p = await page(COMPUTER);
  await p.goto(S.mock.base + '/notation/#tunes');
  // (A first measure in a time of its own comes in as a crooked one.)
  const tunes = anyTunes(30).filter((t) => !T.crooked(t, 0) && !t.measures[1]?.time), back = await read(p, tunes.map((t) => toXML(t)));
  back.forEach((got, k) => assert.deepEqual([whole(got.tune), got.lost], [whole(shown(tunes[k])), []], `${k}`));
  // As MuseScore has them: a set in two voices, with the hi-hat's own instrument; and a triangle.
  const note = (step, octave, of, d, { v = 1, head = '', chord = '' } = {}) => `<note>${chord}<unpitched><display-step>${step}</display-step><display-octave>${octave}</display-octave></unpitched><duration>${d}</duration><instrument id="${of}"/><voice>${v}</voice><type>${{ 1: 'eighth', 2: 'quarter', 8: 'whole' }[d]}</type>${head && `<notehead>${head}</notehead>`}</note>`;
  const one = (id, name, instruments) => `<score-part id="${id}"><part-name>${name}</part-name>${instruments.map(([k, called]) => `<score-instrument id="${id}-I${k}"><instrument-name>${called}</instrument-name></score-instrument>`).join('')}${instruments.map(([k]) => `<midi-instrument id="${id}-I${k}"><midi-channel>10</midi-channel><midi-program>1</midi-program><midi-unpitched>${k}</midi-unpitched></midi-instrument>`).join('')}</score-part>`;
  const signs = (lines) => `<attributes><divisions>2</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>percussion</sign><line>2</line></clef>${lines ? `<staff-details><staff-lines>${lines}</staff-lines></staff-details>` : ''}</attributes>`;
  const [{ tune, lost }] = await read(p, `<score-partwise><part-list>${one('P1', 'Drumset', [[37, 'Acoustic Bass Drum'], [39, 'Acoustic Snare'], [43, 'Closed Hi-Hat'], [47, 'Open Hi-Hat']])}${one('P2', 'Triangle', [[82, 'Open Triangle']])}</part-list>
<part id="P1"><measure number="1">${signs()}${[43, 43, 43, 47, 43, 43, 43, 47].map((k) => note('G', 5, `P1-I${k}`, 1, { head: 'x' })).join('')}<backup><duration>8</duration></backup>${note('F', 4, 'P1-I37', 2, { v: 2 })}${note('C', 5, 'P1-I39', 2, { v: 2 })}${note('F', 4, 'P1-I37', 2, { v: 2 })}${note('C', 5, 'P1-I39', 2, { v: 2 })}</measure></part>
<part id="P2"><measure number="1">${signs(1)}${note('E', 4, 'P2-I82', 8)}</measure></part></score-partwise>`);
  assert.deepEqual([lost, St.staves(tune).map((s) => [s.sound, s.rhythm, s.two])], [[], [['drums', false, true], ['triangle', true, false]]]);
  assert.deepEqual([struck(tune), struck(tune, 1), music(T.line(tune, 2))], [[[1, 2].map(() => 'Hi-hat:24 Hi-hat:24 Hi-hat:24 Open hi-hat:24').join(' ')], ['Bass drum:48 Snare:48 Bass drum:48 Snare:48'], ['B4:192']]);
  await done(p);
});

test('for everyone: New rhythm on the list, its figures and Play from the first tools, and in a link', async () => {
  const p = await page({ ...devices['iPhone 13'] }), heard = [];
  p.on('request', (r) => { if (/\/assets\/sounds\/.*mp3/.test(r.url())) heard.push(r.url()); });
  await p.goto(S.mock.base + '/notation/#tunes');
  await p.tap('a:has-text("New rhythm")');
  await p.waitForSelector('.ns.few[data-drawn]');
  for (const x of ['q', 'ee', 'q', 'q']) await p.tap(`.ns-blocks [value="${x}"]`);
  await settled(p);
  await p.tap('.ns-play');
  await p.waitForSelector('.ns-now:not([hidden])');
  await p.waitForSelector('.ns-play:text-is("Play")');
  const id = await p.evaluate(() => location.hash);
  assert.ok(heard.some((x) => /claves/.test(x)) && !heard.some((x) => /piano/.test(x)), heard.join());
  await p.goto(S.mock.base + '/notation/#tunes');
  await p.waitForSelector('.tile .mini');
  assert.deepEqual([await p.getAttribute('.tile:not(.new)', 'href'), await p.innerText('.tile:not(.new) small'), await p.locator('.tile .mini path[d^="M0"]').count()], [id, '4/4', 1]);
  // A drum set someone shared, seen and copied.
  const drums = beat();
  St.nameStaff(drums, 0, 'Drums');
  await p.goto(`${S.mock.base}/notation/#t=${await p.evaluate(async (t) => (await import('/notation/link.js')).pack(t), drums)}`);
  await p.waitForSelector('.ns-view[data-drawn], .ns-view .ns-paper svg');
  assert.equal(await p.locator('.ns-paper .vf-stavenote').count(), 8);
  await done(p);
});
