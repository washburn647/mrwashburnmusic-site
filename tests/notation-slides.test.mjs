/* Slides from one note to another or up into one, and the slurs that are hammer-ons and pull-offs on a tab: in a
   tune, its links and ABC, on their strings and as they sound, in Node; then in Chromium in files, ours and as other
   programs write them, on the page, and written with the buttons, the keys and on a tab. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import * as St from '../notation/staves.js';
import * as K from '../notation/marks.js';
import * as Tab from '../notation/tab.js';
import { performance as perform } from '../notation/perform.js';
import { pack, unpack, toText, fromText } from '../notation/link.js';
import { toABC, fromABC } from '../notation/abc.js';
import { toXML } from '../notation/xml.js';
import { n, fill, sing, station, type, kept, settled } from './notation-page.mjs';

const at = (m, i) => ({ m, i });
/* A tune, and what joins its notes: 'A4/B4 C5(D5 >E5', a slide, a slur and a slide in; + between those together. */
const NAMES = 'CDEFGAB', name = (x) => NAMES[x.n % 7] + ({ 1: '#', '-1': 'b' }[x.a] || '') + Math.floor(x.n / 7);
const says = (tune, v = 0) => T.line(tune, v).measures.flatMap((M) => M.ev).filter((e) => e.p.length).map((e) => `${e.marks?.includes('scoop') ? '>' : ''}${e.p.map(name).join('+')}${e.tie ? '~' : ''}${e.slur ? '(' : ''}${e.slide ? '/' : ''}`).join(' ').replace(/([(/]) /g, '$1');
function tuneOf(notes, { len = 48, tab = null, ...more } = {}) {
  const t = T.newTune({ key: 1, measures: 1, ...more });
  let pos = at(0, 0);
  for (const x of notes.replace(/([(/]+)(?=\S)/g, '$1 ').split(' ')) {
    const [, scoop, p, how] = /^(>?)([^(/]*)([(/]*)$/.exec(x), was = pos;
    pos = T.write(t, pos, { ...T.valueOf(len), p: p === 'r' ? [] : p.split('+').map(n) }).next;
    T.at(t, was).waits = how;
    if (scoop) K.mark(t, was, was, 'scoop');
  }
  for (const q of T.places(t, at(0, 0), pos)) { const e = T.at(t, q), how = e.waits; delete e.waits; if (how?.includes('/')) K.slide(t, q, T.next(t, q)); if (how?.includes('(')) K.slur(t, q, T.next(t, q), true); }
  if (tab) Tab.setTab(t, 0, tab);
  return t;
}

test('a note slides into the next when that’s another pitch: on, and off again; and it goes with the music', () => {
  const t = tuneOf('A4 B4 B4 r C5+E5 D5+F#5 G5 r');
  assert.equal(K.slide(t, at(0, 0), at(0, 1)), true);
  assert.equal(says(t), 'A4/B4 B4 C5+E5 D5+F#5 G5');
  assert.deepEqual([K.slide(t, at(0, 1), at(0, 2)), K.slide(t, at(0, 2), at(1, 0))], [false, false], 'nowhere to slide to');
  assert.equal(K.slide(t, at(0, 0), at(1, 2)), true, 'all of those that can');
  assert.equal(says(t), 'A4/B4 B4 C5+E5/D5+F#5/G5');
  assert.equal(K.slid(t, at(0, 0), at(1, 2)), true);
  K.slide(t, at(1, 0), at(1, 1));
  assert.equal(says(t), 'A4/B4 B4 C5+E5 D5+F#5/G5');
  assert.deepEqual([T.into(T.at(t, at(1, 0)), T.at(t, at(1, 1))), T.into(T.at(t, at(1, 1)), T.at(t, at(1, 2)))], [[[0, 0], [1, 1]], [[1, 0]]], 'both, or the top one');
  // Copied, but not to a note that isn't; in another key; and gone with the note it went to.
  const clip = T.copy(t, at(1, 0), at(1, 1));
  assert.equal(clip.ev.some((e) => e.slide), false);
  T.paste(t, at(2, 0), T.copy(t, at(1, 1), at(1, 2)));
  T.transpose(t, 3);
  assert.equal(says(t), 'B4/C#5 C#5 D5+F#5 E5+G#5/A5 E5+G#5/A5');
  T.move(t, at(0, 0), 1);
  assert.equal(says(t).slice(0, 7), 'C#5 C#5');
  // It's from where a tied note ends, wherever a barline goes.
  const u = tuneOf('A4/B4', { len: 96 });
  T.tie(u, at(0, 0));
  assert.equal(says(u), 'A4/B4', 'not tied to another pitch');
  T.setLength(u, at(0, 0), 192);
  T.write(u, at(1, 0), { d: 96, p: [n('A4')] });
  T.write(u, at(1, 1), { d: 96, p: [n('C5')] });
  T.tie(u, at(0, 0));
  K.slide(u, at(1, 0), at(1, 1));
  assert.equal(says(u), 'A4~ A4/C5');
  T.setTime(u, [2, 4]);
  assert.equal(says(u), 'A4~ A4~ A4/C5');
  T.setTime(u, [4, 4]);
  assert.equal(says(u), 'A4~ A4/C5');
  // There's no pitch on a rhythm or a drum.
  const r = T.newTune({ rhythm: true, measures: 1 });
  r.measures[0].ev = [0, 1, 2, 3].map(() => ({ ...T.valueOf(48), len: 48, p: [{ n: 34, a: 0 }] }));
  assert.equal(K.slide(r, at(0, 0), at(0, 3)), false);
});

/* The tune in the next test as a link when a link could first hold slides. It has to open the same for good, as
   notation-public.test.mjs's first one does. */
const THIRD = 'zHcSxCoAgGIXRd_kGJ8ECl_5XiXZLi25hi9izB53hNB5s9OT_GyOGiEfYNHgKNjcuDAW9eqWqIFU8J0Zat1Sy24s7VvrSPwfli1';
test('links and ABC have them, and ABC’s other ways are read', async () => {
  const t = tuneOf('A4/B4( C5( A4 >E5 D5+F#5/E5+G5 >B4', { tempo: 90 });
  assert.equal(says(t), 'A4/B4(C5(A4 >E5 D5+F#5/E5+G5 >B4');
  t.measures.length = 2;
  assert.deepEqual([fromText(toText(t)), await unpack(THIRD)], [t, t]);
  const abc = toABC(t);
  assert.match(abc, /!~\(!A2 \(!~\)!B2 c2 A2\) \| !slide!e2/);
  assert.equal(says(fromABC(abc).tune), says(t));
  assert.equal(says(fromABC('X:1\nL:1/4\nK:G\n!-(!A !-)!B !glissando(!c !glissando)!A|!slide!B JA G2|').tune), 'A4/B4 C5/A4 >B4 >A4 G4');
  // A link from before there were any opens as it did.
  const old = fromText(toText(tuneOf('A4 B4( C5')));
  assert.equal(says(old), 'A4 B4(C5');
});

/* The string and fret each note is on: '3.2'. */
const strings = (tune) => { const { lines, at: where } = Tab.tabOf(tune, 0); return tune.measures.flatMap((M) => M.ev).filter((e) => e.p.length).map((e) => where.get(e).map((x) => `${x.s + 1}.${lines[x.s].say(x.k)}`).join('+')).join(' '); };
/* What joins them there. */
const joined = (tune) => { const { tab } = St.staves(tune)[0]; return Tab.joins(tune, tab, Tab.tabOf(tune, 0).at).map((x) => x.by); };

test('on a tab, notes that are joined are on one string: a slide with a finger down, and a slur hammered on or pulled off', () => {
  const t = tuneOf('A4/B4 A4( G4 G4( A4( B4 D5/E5', { len: 24, tab: { is: 'banjo' } });
  assert.equal(strings(t), '3.2 3.4 3.2 3.0 3.0 3.2 3.4 2.3 2.5', 'a slide not from an open string');
  assert.deepEqual(joined(t), ['slide', 'pull-off', 'hammer-on', 'hammer-on', 'slide']);
  assert.equal(strings(tuneOf('A4 B4 A4 G4 D5 E5', { len: 24, tab: { is: 'banjo' } })), '3.2 2.0 3.2 3.0 1.0 1.2', 'and where they were when they aren’t');
  assert.equal(strings(tuneOf('D4 >E4', { tab: { is: 'guitar' } })), '4.0 4.2');
  assert.equal(strings(tuneOf('D4 >G4', { tab: { is: 'guitar' } })), '4.0 4.5', 'nor up into one');
  // A fiddle's slurs are bowed, and so are those of a tune written for one, in whoever reads it as tab.
  const fiddle = tuneOf('A4( B4( C#5 E5', { tab: { is: 'fiddle' } });
  assert.deepEqual([strings(fiddle), joined(fiddle)], ['2.0 2.1 2.2 1.0', []]);
  Tab.setTab(fiddle, 0, { is: 'guitar' }, true);
  assert.deepEqual(joined(fiddle), []);
  const mine = tuneOf('A4( B4( C#5 E5', { tab: { is: 'guitar' } });
  Tab.setTab(mine, 0, { is: 'mandolin' }, true);
  assert.deepEqual(joined(mine), ['hammer-on', 'hammer-on']);
  // Two at once are each on a string of their own.
  const two = tuneOf('D4+A4/E4+B4', { tab: { is: 'guitar' } });
  assert.deepEqual([strings(two), joined(two)], ['5.5+3.2 5.7+3.4', ['slide', 'slide']]);
});

const plays = (tune, ...a) => perform(tune, ...a).notes.map((x) => [x.t, x.dur, x.midi, ...(x.soft ? ['soft'] : []), ...(x.bend ? [x.bend.map(([t, by]) => `${Math.round(t * 1000) / 1000}:${by}`).join(' ')] : [])]);
const as = (tune, sound) => { tune.sound = sound; return tune; };

test('a slide glides at the end of its note, and what’s slid or slurred into isn’t struck again', () => {
  assert.deepEqual(plays(as(tuneOf('A4/B4( C5 A4'), 'guitar')), [[0, 1, 69, '0.708:0 1:2'], [1, 1, 71, 'soft'], [2, 1, 72, 'soft'], [3, 1, 69]]);
  assert.deepEqual(plays(as(tuneOf('D4+A4/E4+B4 >G4'), 'violin')), [[0, 1, 62, '0.708:0 1:2'], [0, 1, 69, '0.708:0 1:2'], [1, 1, 64, 'soft'], [1, 1, 71, 'soft'], [2, 1, 67, '0:-2 0.167:0']]);
  // A piano goes through the notes between.
  const keys = plays(as(tuneOf('G4/D5 A4/B4 >G4'), 'piano')).map(([t, , key]) => [Math.round(t * 100) / 100, key]);
  assert.deepEqual(keys, [[0, 67], [0.5, 69], [0.67, 71], [0.83, 72], [1, 74], [2, 69], [2.71, 70], [3, 71], [4, 66], [4.13, 67]]);
  // There are none to the same letter flat, or to one that's written higher and sounds lower.
  assert.deepEqual(plays(as(tuneOf('C5/Cb5 E#4/Fb4'), 'piano')).map(([t, , key]) => [t, key]), [[0, 72], [1, 71], [2, 65], [3, 64]]);
  // One that's held slides at the end of all of it; and one slid into from a grace note, from that.
  const held = tuneOf('A4 A4/B4 G4', { len: 96 });
  T.tie(held, at(0, 0));
  T.at(held, at(1, 1)).grace = [n('F#4')];
  K.mark(held, at(1, 1), at(1, 1), 'scoop');
  assert.deepEqual(plays(as(held, 'guitar')), [[0, 4, 69, '3.708:0 4:2'], [4, 2, 71, 'soft'], [6, 0.125, 66, '0.042:0 0.125:1'], [6.125, 1.875, 67, 'soft']]);
  // From a trill, it's the last of that which slides.
  const trill = tuneOf('A4/B4', { len: 48 });
  K.mark(trill, at(0, 0), at(0, 0), 'trill-mark');
  for (const sound of ['violin', 'piano']) assert.ok(perform(as(trill, sound)).notes.every((x) => x.dur > 0.01 && x.t + x.dur <= 2.001), sound);
  // Only to the note that's played next: not back at a repeat, or out of what's selected.
  const again = tuneOf('A4 B4 C5 D5/E5 r r r');
  again.measures[0].re = true;
  const ends = (list) => list.filter(([, , key]) => key === 74).map((x) => x.length > 3);
  assert.deepEqual([ends(plays(as(again, 'banjo'))), ends(plays(again, 0, [at(0, 2), at(0, 3)])), ends(plays(again, 0, [at(0, 3), at(1, 0)]))], [[false, true], [false], [true]]);
});

/* ---- In the browser ---- */

const S = station();
const { page, fresh, done } = S;
const read = (p, xml) => p.evaluate(async (x) => { const { fromXML } = await import('/notation/read.js'); return fromXML(new DOMParser().parseFromString(x, 'application/xml')); }, xml);

test('a file keeps them, on a staff and its tab, and has them as other programs do', async () => {
  const p = await page();
  await p.goto(S.mock.base + '/studio/notation/');
  const t = tuneOf('A4/B4( C5( A4 D4+A4/E4+B4/D5 >G4 A4 A4/B4', { measures: 3, tab: { is: 'guitar' } });
  T.at(t, at(1, 3)).grace = [n('F#4')];
  K.mark(t, at(1, 3), at(1, 3), 'scoop');
  T.tie(t, at(2, 0));
  t.measures.length = 3;
  const xml = toXML(t), got = await read(p, xml);
  assert.deepEqual([says(got.tune), got.lost], [says(t), []]);
  assert.deepEqual(got.tune.measures[1].ev[3].grace, [n('F#4')]);
  assert.deepEqual([...xml.matchAll(/<(hammer-on|pull-off) type="start"[^>]*>(.)</g)].map((x) => x[2]), ['H', 'P']);
  // Each slide begins and ends on the same number, and no two are open at once with one.
  const open = new Set();
  for (const [, how, number] of xml.matchAll(/<slide type="(\w+)" line-type="solid" number="(\d+)"/g)) {
    assert.equal(open.has(number), how === 'stop', `${how} ${number}`);
    if (how === 'start') open.add(number); else open.delete(number);
  }
  assert.equal(open.size, 0);
  assert.equal(/<slide|<scoop|hammer-on/.test(toXML(t, { lines: new Set() })), false, 'the page draws its own');
  // By another program: a glissando, a slide between tab notes, hammered on by the tab alone, and a slide past a note.
  const note = (s, o, more, voice = 1) => `<note><pitch><step>${s}</step><octave>${o}</octave></pitch><duration>1</duration><voice>${voice}</voice><type>quarter</type><notations>${more}</notations></note>`;
  const tab = (string, fret, more = '') => `<technical><string>${string}</string><fret>${fret}</fret>${more}</technical>`;
  const file = (notes, clef = '') => `<score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Guitar</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><key><fifths>1</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time>${clef}</attributes>${notes}</measure></part></score-partwise>`;
  const one = await read(p, file(note('A', 4, '<glissando type="start" number="1" line-type="wavy">gliss.</glissando>') + note('B', 4, '<glissando type="stop" number="1"/><slide type="start"/>') + note('C', 5, '') + note('D', 5, '<slide type="stop"/>')));
  assert.deepEqual([says(one.tune), one.lost], ['A4/B4 C5 D5', ['slides over other notes']]);
  const two = await read(p, file(note('A', 4, `<slide type="start"/>${tab(3, 2)}`) + note('B', 4, `<slide type="stop"/>${tab(3, 4, '<hammer-on type="start" number="1">H</hammer-on>')}`) + note('C', 5, tab(3, 5, '<hammer-on type="stop" number="1"/><pull-off type="start">P</pull-off>')) + note('A', 4, tab(3, 2, '<pull-off type="stop"/>')), '<clef><sign>TAB</sign><line>5</line></clef>'));
  assert.deepEqual([says(two.tune), two.lost], ['A4/B4(C5(A4', []]);
  assert.equal(strings(two.tune), '3.2 3.4 3.5 3.2');
  await done(p);
});

test('any slides and slurs are the same after a file and back', async () => {
  let seed = 3;
  const R = (k) => { seed = (seed * 48271) % 2147483647; return seed % k; }, tunes = [];
  for (let k = 0; k < 25; k++) {
    const t = T.newTune({ key: 1, measures: 3, time: [[4, 4], [3, 4], [6, 8]][R(3)] });
    if (R(2)) St.secondVoice(t, 0);
    if (R(2)) Tab.setTab(t, 0, { is: ['guitar', 'banjo', 'mandolin', 'dulcimer'][R(4)] });
    for (let v = 0; v < T.count(t); v++) {
      const L = T.line(t, v);
      for (let j = 0; j < 30; j++) {
        const m = R(3), pos = at(m, R(L.measures[m].ev.length)), note = !T.isRest(T.at(L, pos)), end = T.places(L, pos, at(2, 0))[R(4)] || pos;
        [() => T.write(L, pos, { d: [24, 48, 96][R(3)], p: [{ n: 30 + R(9), a: 0 }] }), () => note && T.addPitch(L, pos, { n: 30 + R(9), a: 0 }), () => K.slide(L, pos, end), () => K.slide(L, pos, end), () => K.slur(L, pos, end, !R(2)), () => note && K.mark(L, pos, pos, 'scoop'),
          () => note && K.grace(L, pos, { n: 29 + R(9), a: 0 }), () => T.tie(L, pos)][R(8)]();
      }
    }
    T.write(t, at(2, 0), { d: 24, p: [n('G4')] });
    tunes.push(t);
  }
  const p = await page();
  await p.goto(S.mock.base + '/studio/notation/');
  for (const t of tunes) {
    const { tune, lost } = await read(p, toXML(t));
    assert.deepEqual(lost, []);
    for (let v = 0; v < T.count(t); v++) assert.equal(says(tune, v), says(t, v));
  }
  await done(p);
});

/* What's drawn to join notes, on each line of the page: its letters, and how many lines and curves. */
const drawn = (p) => p.evaluate(() => [...document.querySelectorAll('.ns-paper .staffline')].map((line) => { const all = [...line.querySelectorAll('.ns-join')]; return `${all.filter((x) => x.nodeName === 'path').length} ${all.map((x) => x.textContent).join(' ').replace(/ +/g, ' ').trim()}`.trim(); }));

test('they’re on the page, on the staff and the tab, clear of the notes and of the words between', async () => {
  const p = await page({ viewport: { width: 1000, height: 900 } });
  const t = tuneOf('A4/B4( A4 D4+A4/D4+B4 E4+C5/D5 >B4 G4', { tab: { is: 'guitar' } });
  sing(t, at(0, 0), 0, 'Slide on down to the riv-er gin');
  await p.goto(`${S.mock.base}/notation/#t=${await pack(t)}`);
  await p.waitForSelector('.ns-view[data-drawn]');
  assert.deepEqual(await drawn(p), ['4', '5 sl. P sl. sl.']);
  const clear = await p.evaluate(() => {
    const box = (x) => x.getBoundingClientRect(), all = [...document.querySelectorAll('.ns-paper .ns-join')], words = [...document.querySelectorAll('.ns-paper text')].filter((x) => /^(Slide|down|riv|er|gin)$/.test(x.textContent)).map(box), heads = [...document.querySelectorAll('.ns-paper .vf-notehead')].map(box);
    const meet = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    return { words: words.length, letters: all.filter((x) => x.nodeName === 'text' && words.some((w) => meet(box(x), w))).length, across: all.filter((x) => x.nodeName === 'path' && heads.some((h) => box(x).left < h.left + 2 && box(x).right > h.right - 2 && meet(box(x), h))).length };
  });
  assert.deepEqual(clear, { words: 5, letters: 0, across: 0 });
  await done(p);
});

test('a slide over the end of a line is half on it, and half on the next', async () => {
  const p = await page({ viewport: { width: 1000, height: 900 } });
  const t = tuneOf(`${'G4 A4 B4 '.repeat(5)}D5/E5`, { tab: { is: 'mandolin' } });
  await p.goto(`${S.mock.base}/notation/#t=${await pack(t)}`);
  await p.waitForSelector('.ns-view[data-drawn]');
  assert.deepEqual(await drawn(p), ['1', '1 sl.', '1', '1 sl.']);
  const [a, b] = await p.evaluate(() => [...document.querySelectorAll('.ns-paper .staffline')].filter((_, k) => k % 2 === 0).map((line) => { const r = line.getBoundingClientRect(), x = line.querySelector('.ns-join').getBoundingClientRect(); return [(x.left - r.left) / r.width, (x.right - r.left) / r.width, x.width]; }));
  assert.ok(a[1] > 0.95 && a[1] <= 1.001 && b[0] < 0.25 && a[2] > 8 && b[2] > 8, JSON.stringify([a, b]));
  await done(p);
});

test('Slide and Slide in are in Marks, and on the keys: over the note just written, the one that’s picked, or all he selected', async () => {
  const p = await fresh({ viewport: { width: 1280, height: 900 } });
  await type(p, 'd e \\ f \\ g |');
  assert.equal(says(await kept(p)), 'D5/E5/F#5 >G5');
  await p.click('.ns-tools button:text-is("Marks")');
  const lit = () => p.evaluate(() => ['slide', 'scoop'].filter((k) => document.querySelector(`[data-id="${k}"]`).getAttribute('aria-pressed') === 'true'));
  assert.deepEqual(await lit(), ['scoop']);
  await p.click('[data-id="slide"]');
  assert.deepEqual(await lit(), ['slide', 'scoop']);
  await p.click('[data-id="scoop"]');
  await type(p, 'Home');
  assert.deepEqual(await lit(), ['slide'], 'from the note he’s on to the next');
  await p.click('[data-id="slide"]');
  assert.equal(says(await kept(p)), 'D5 E5/F#5/G5');
  await type(p, 'Control+a');
  assert.deepEqual(await lit(), []);
  await p.click('[data-id="slide"]');
  assert.equal(says(await kept(p)), 'D5/E5/F#5/G5');
  await type(p, 'Control+z Control+z Escape End b g g \\');
  assert.equal(await p.textContent('.ns-status'), 'A slide goes from one note to another');
  assert.equal(says(await kept(p)), 'D5/E5/F#5/G5 B5 G5 G5');
  await done(p);
});

/** Where a string of the tab under the first staff is, in a measure and so far across it. */
const spot = (p, m, s, across) => p.evaluate(([m, s, across]) => {
  const M = document.querySelectorAll('.ns-paper .staffline')[1].querySelectorAll('.vf-measure')[m], ys = [...M.children].filter((x) => x.nodeName === 'path').map((x) => x.getBoundingClientRect());
  return [ys[0].x + ys[0].width * across, ys[s - 1].y];
}, [m, s, across]);

test('on a tab they’re typed as they’re read: 2/4, a capital H or P, and /5', async () => {
  const p = await fresh({ viewport: { width: 1280, height: 900 } });
  await p.click('.ns-set summary:text-is("View")');
  await p.selectOption('[aria-label="Tab"]', 'guitar');
  await p.keyboard.press('Escape');
  await settled(p);
  await p.mouse.click(...await spot(p, 0, 3, 0.3));
  await p.waitForSelector('.ns-frets');
  const box = () => p.inputValue('.ns-frets input'), write = async (...keys) => { for (const k of keys) await (k.length > 1 ? p.keyboard.press(k) : p.keyboard.type(k)); };
  await write('2', '/');
  assert.equal(await box(), '2/', 'it says that it’s waiting');
  await write('4', 'Shift+P', '2', 'Shift+H', '1', '2');
  let t = await kept(p);
  assert.deepEqual([says(t), strings(t), joined(t)], ['A4/B4(A4(G5', '3.2 3.4 3.2 3.12', ['slide', 'pull-off', 'hammer-on']]);
  // It waits through another length, and not once it's taken back.
  await write('/', 'Backspace', 'q', '7', '/', 'e', '5');
  t = await kept(p);
  assert.deepEqual([says(t), t.measures[0].ev.slice(4, 6).map((e) => e.len)], ['A4/B4(A4(G5 D5/C5', [48, 24]]);
  await write('Space', '/', '4');
  assert.equal(says(await kept(p)), 'A4/B4(A4(G5 D5/C5 >B4');
  // Over notes that are there, it's between those: on, and off.
  await write(...Array(7).fill('ArrowLeft'), '/');
  assert.equal(says(await kept(p)).slice(0, 5), 'A4 B4');
  await write('ArrowRight', '/', '5');
  assert.equal(says(await kept(p)).slice(0, 12), 'A4 B4(/C5(G5');
  await write('Control+z', 'Control+z');
  assert.equal(says(await kept(p)).slice(0, 9), 'A4 B4(A4(');
  // The buttons are for the note he's just typed and the one before it, with the box open or not.
  await write('Escape');
  await p.click('.ns-tools button:text-is("Marks")');
  await p.mouse.click(...await spot(p, 2, 3, 0.4));
  await write('0', '2');
  await p.click('[data-id="slide"]');
  assert.match(says(await kept(p)), / G4\/A4$/);
  await done(p);
});

test('the sound glides from one pitch to the other, and what it lands on comes in under it', async () => {
  const p = await page();
  await p.goto(S.mock.base + '/notation/');
  const t = as(tuneOf('A4/B4', { len: 96, tempo: 120 }), 'violin');
  const heard = await p.evaluate(async (t) => {
    const { render } = await import('/notation/play.js'), { samples, rate } = await render(t);
    // How high it is, in half steps from A4, by how often it goes up through the middle.
    const high = (from, to) => { const a = Math.round(from * rate), b = Math.round(to * rate), corr = (lag) => { let s = 0; for (let i = a; i < b; i++) s += samples[i] * samples[i + lag]; return s; }; let top = 0; for (let lag = 80; lag < 112; lag++) if (!top || corr(lag) > corr(top)) top = lag; return 12 * Math.log2(rate / top / 440); };
    const loud = (from, to) => { let s = 0; for (let i = Math.round(from * rate); i < to * rate; i++) s += samples[i] ** 2; return Math.sqrt(s / (to - from) / rate); };
    const quiet = Array.from({ length: 20 }, (_, k) => loud(0.95 + k * 0.01, 0.98 + k * 0.01));
    return { high: [[0.4, 0.5], [0.96, 1], [1.2, 1.3]].map((x) => Math.round(high(...x) * 10) / 10), dip: Math.min(...quiet) / loud(1.3, 1.6) };
  }, t);
  assert.ok(Math.abs(heard.high[0]) < 0.3 && heard.high[1] > 0.4 && heard.high[1] < 1.7 && Math.abs(heard.high[2] - 2) < 0.3, JSON.stringify(heard));
  assert.ok(heard.dip > 0.3, `it doesn’t stop between them: ${heard.dip}`);
  await done(p);
});
