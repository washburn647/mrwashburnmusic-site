/* Notation Station's signs that aren't wanted as often: breaths and caesuras, tremolos and rolls, rolled chords,
   portato and the rest of the ornaments, and the very loud, very soft and sudden dynamics. On the notes they belong
   on, in the files, a link and ABC, how they're played, and drawn and chosen on the page. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import * as K from '../notation/marks.js';
import * as S from '../notation/staves.js';
import { toText, fromText, pack } from '../notation/link.js';
import { fromABC, toABC } from '../notation/abc.js';
import { toXML } from '../notation/xml.js';
import { writtenFor } from '../notation/readers.js';
import { performance as perform } from '../notation/perform.js';
import { n, fill, sing, station, type, kept, settled } from './notation-page.mjs';

const at = (m, i) => ({ m, i });
/* 'C5:48>breath-mark,accent!sfz C4+E4:96': notes, each with its marks and how loud it is. */
function tuneOf(text, { sound, ...more } = {}) {
  const t = T.newTune({ key: 0, measures: 1, tempo: 60, ...more });
  if (sound) t.sound = sound;
  let p = at(0, 0);
  for (const x of text.split(' ')) {
    const [, notes, len, marks, dyn] = /^([^:]+):(\d+)(?:>([^!]+))?(?:!(\w+))?$/.exec(x), q = p;
    p = T.write(t, p, { ...T.valueOf(Number(len)), p: notes === 'r' ? [] : notes.split('+').map(n) }).next;
    for (const k of marks?.split(',') || []) assert.equal(K.mark(t, q, q, k), true, x);
    if (dyn) K.dynamic(t, q, dyn);
  }
  return t;
}
/* Every note's length (~ tied), marks and dynamic, up to the last. */
const signs = (t) => t.measures.flatMap((M) => M.ev.filter((e) => e.p.length).map((e) => [e.len + (e.tie ? '~' : ''), ...(e.marks || []), e.dyn].filter(Boolean).join(' ')));
const NEW = ['staccatissimo', 'detached-legato', 'inverted-mordent', 'inverted-turn', 'harmonic', 'arpeggiate', 'tremolo-1', 'tremolo-2', 'tremolo-3', 'breath-mark', 'caesura'];
/* A tune with all of the marks, one after another, then each dynamic. */
const every = () => {
  const list = [...Object.keys(K.MARKS).map((k) => `>${k}`), ...K.DYNAMICS.map((k) => `!${k}`)];
  return tuneOf(list.map((k) => `C5+E5:48${k}`).join(' '), { title: 'Signs' });
};

test('each goes where it belongs: a breath at the end, a tremolo on all of a note, a roll on chords', () => {
  const t = tuneOf('C5:48 D5:48 r:48 E5:48 E5:48 C4+E4:48 F5:96');
  T.tie(t, at(0, 3));
  K.mark(t, at(0, 0), at(1, 0), 'breath-mark');             // after the last of them, where it ends
  assert.deepEqual(signs(t), ['48', '48', '48~', '48 breath-mark', '48', '96']);
  K.mark(t, at(0, 3), at(0, 3), 'caesura');                 // in its place, from any part of the note
  assert.deepEqual(signs(t).slice(2, 4), ['48~', '48 caesura']);
  K.mark(t, at(0, 1), at(0, 3), 'tremolo-3');
  assert.deepEqual(signs(t).slice(0, 4), ['48', '48 tremolo-3', '48~ tremolo-3', '48 tremolo-3 caesura']);
  K.mark(t, at(0, 1), at(0, 1), 'tremolo-1');
  assert.equal(signs(t)[1], '48 tremolo-1');
  K.mark(t, at(0, 3), at(0, 3), 'tremolo-3');
  assert.deepEqual(signs(t).slice(2, 4), ['48~', '48 caesura']);
  assert.equal(K.mark(t, at(0, 0), at(0, 1), 'arpeggiate'), false);
  assert.equal(K.mark(t, at(0, 0), at(1, 2), 'arpeggiate'), true);
  assert.deepEqual(signs(t).slice(4), ['48 arpeggiate', '96']);
  T.write(t, at(1, 1), { d: 48, p: [n('C4')], marks: t.measures[1].ev[1].marks });
  assert.equal(signs(t)[4], '48', 'one note isn’t rolled');
  K.mark(t, at(0, 0), at(0, 0), 'staccato'); K.mark(t, at(0, 0), at(0, 0), 'staccatissimo');
  assert.equal(signs(t)[0], '48 staccatissimo');
  assert.deepEqual(K.marksFrom(['tenuto', 'accent', 'staccato']), ['accent', 'detached-legato']);
});

test('a barline that cuts a note leaves a breath where it ends and a tremolo all along it, and they’re one again after', () => {
  const t = tuneOf('r:96 r:48 C5:96>accent,tremolo-3,breath-mark D5:48');
  assert.deepEqual(signs(t), ['48~ accent tremolo-3', '48 tremolo-3 breath-mark', '48']);
  T.setTime(t, [6, 4]);
  assert.deepEqual(signs(t), ['96 accent tremolo-3 breath-mark', '48']);
  T.setTime(t, [4, 4]);
  assert.deepEqual(signs(t), ['48~ accent tremolo-3', '48 tremolo-3 breath-mark', '48']);
  T.split(t, at(0, 2));
  assert.deepEqual(signs(t), ['48~ accent tremolo-3', '48 tremolo-3 breath-mark', '48']);
});

test('they’re the same after a link, ABC and a file, and a link from before still says what it did', () => {
  const t = every();
  assert.deepEqual(signs(fromText(toText(t))), signs(t));
  const { tune, lost } = fromABC(toABC(t));
  assert.deepEqual([lost, signs(tune)], [[], signs(t)]);
  // What each letter in a link means stays as it is.
  const link = '{"v":1,"k":0,"s":"4/4","q":100,"l":[{"r":"q0jq1aq2bq3cq4dq5gq6iq7kq8lq9mqnuqovqpxqyqzqAqBqCqDqFqGqIqJqKqLqMh","p":"j&lj&lj&lj&lj&lj&lj&lj&lj&lj&lj&lj&lj&lj&lj&lj&lj&lj&lj&lj&lj&lj&lj&lj&lj&lj&l_"}]}';
  assert.deepEqual(signs(fromText(link)), [...Object.keys(K.MARKS).map((k, i) => ['48', k, K.DYNAMICS[i]].filter(Boolean).join(' '))]);
  // ABC as others write it.
  const other = fromABC('X:1\nL:1/4\nK:C\n+breath+C !///!D !uppermordent!E !lowermordent!F | !ppp!C "f"D "_sfz"E !arpeggio![CEG] |');
  assert.deepEqual(signs(other.tune), ['48 breath-mark', '48 tremolo-3', '48 inverted-mordent', '48 mordent', '48 ppp', '48 f', '48 sfz', '48 arpeggiate']);
  assert.match(toABC(t), /!ppp!.*"_fp".*!sfz!/s, 'one that ABC has no sign for is words under the staff');
});

test('they’re played: how fast, how short, how loud, and what waits', () => {
  const near = (x, y, why) => assert.ok(Math.abs(x - y) < 0.011, `${why}: ${x} for ${y}`);
  const heard = (text, more) => perform(tuneOf(text, more)).notes;
  // At 60, so a second is a quarter note. Everybody waits a beat after a caesura, and a breath is taken out of the note.
  const [a, b, c, d] = heard('C5:48>breath-mark D5:48>caesura E5:48!fp F5:48', { sound: 'violin' });
  near(a.dur * a.gate, 0.7, 'a breath'); near(b.dur, 1, 'before a caesura'); near(c.t, 3, 'after it');
  near(c.vol, 1.3, 'fp, as it’s struck'); near(c.swell.at(-1)[1] * c.vol, 0.6, 'and then'); near(d.vol, 0.6, 'and on');
  const slow = tuneOf('C5:96>caesura', { sound: 'violin' });
  S.addStaff(slow, 0);
  T.write(T.line(slow, 1), at(0, 0), { d: 192, dots: 0, p: [n('C4')] });
  assert.deepEqual(perform(slow).notes.map((x) => [x.midi, x.dur]), [[72, 2], [60, 5]], 'what’s held goes on through the wait');
  // One stroke is eighths, two are sixteenths, and three are as fast as hands go. They follow a hairpin.
  assert.deepEqual([1, 2, 3].map((k) => heard(`C5:96>tremolo-${k}`).length), [4, 8, 26]);
  assert.equal(heard('C5:24>tremolo-1').length, 2, 'an eighth with a stroke is two sixteenths');
  const swells = tuneOf('C5:96>tremolo-1 D5:96');
  K.hairpin(swells, at(0, 0), at(0, 0), '<');
  const vols = perform(swells).notes.map((x) => x.vol);
  assert.ok(vols[1] < vols[2] && vols[2] < vols[3] && vols[3] < vols[4], String(vols));
  // A chord is rolled from the bottom, and they all stop together.
  const roll = heard('C4+E4+G4:48>arpeggiate');
  assert.deepEqual(roll.map((x) => x.midi), [60, 64, 67]);
  near(roll[1].t, 0.045, 'the second of them'); near(roll[2].t + roll[2].dur, 1, 'their end');
  assert.deepEqual(heard('C5:48>mordent').map((x) => x.midi), [72, 71, 72]);
  assert.deepEqual(heard('C5:48>inverted-mordent').map((x) => x.midi), [72, 74, 72]);
  assert.deepEqual(heard('C5:48>turn').map((x) => x.midi), [74, 72, 71, 72]);
  assert.deepEqual(heard('C5:48>inverted-turn').map((x) => x.midi), [71, 72, 74, 72]);
  const [short] = heard('C5:48>staccatissimo'), [dot] = heard('C5:48>staccato'), [between] = heard('C5:48>detached-legato');
  assert.ok(short.gate < dot.gate && dot.gate < between.gate && between.gate < 0.96);
  const loud = (k) => heard(`C5:48!${k}`)[0].vol;
  assert.ok(loud('ppp') < loud('pp') && loud('ff') < loud('fff') && loud('sfz') > 1 && heard('C5:48!sfz D5:48')[1].vol === 1);
});

test('a part for a clarinet has no harmonics, and one for a violin does', () => {
  const t = tuneOf('C5:48>harmonic D5:48>tremolo-3');
  assert.deepEqual(signs(writtenFor(t, 'clarinet')), ['48', '48 tremolo-3']);
  assert.deepEqual(signs(writtenFor(t, 'violin')), ['48 harmonic', '48 tremolo-3']);
});

/* ---- In the browser ---- */

const at8 = station();
const { page, fresh, done } = at8;
const see = async (p, tune) => {
  await p.goto('about:blank');
  await p.goto(at8.mock.base + '/notation/#t=' + await pack(tune));
  await p.waitForSelector('.ns[data-drawn]');
  await settled(p);
};
/* What lines.js drew, from left to right, and the notes' heads: [x, y, how wide, how high]. */
const drawn = (p, what = '.ns-join') => p.$$eval(`.ns-sheet ${what}`, (list) => list.map((el) => { const r = el.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }).sort((a, b) => a[0] - b[0]));

test('files: ours are the same after, other programs’ signs are read, and a held note gets louder when it’s heard', async () => {
  const p = await page();
  await p.goto(at8.mock.base + '/notation/');
  const back = (xml) => p.evaluate(async (x) => { const { toXML } = await import('/notation/xml.js'), { fromXML } = await import('/notation/read.js'); const got = fromXML(new DOMParser().parseFromString(x, 'application/xml')); return { ...got, xml: toXML(got.tune) }; }, xml);
  const xml = toXML(every()), got = await back(xml);
  assert.deepEqual([got.lost, got.xml, signs(got.tune)], [[], xml, signs(every())]);
  assert.match(xml, /<staccato\/><tenuto\/>/);
  assert.equal(xml.match(/<arpeggiate\/>/g).length, 2, 'on each note of the chord');
  const note = (s, notations, more = '') => `<note><pitch><step>${s}</step><octave>5</octave></pitch><duration>1</duration><type>quarter</type>${more}<notations>${notations}</notations></note>`;
  const theirs = await back(`<score-partwise><part-list/><part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
${note('C', '<articulations><spiccato/></articulations>')}${note('D', '<ornaments><trill-mark/><wavy-line type="start"/><wavy-line type="stop"/></ornaments>')}${note('E', '<ornaments><tremolo>2</tremolo></ornaments>')}${note('F', '<articulations><staccato/><tenuto/><breath-mark/></articulations>')}</measure>
<measure number="2">${note('C', '<ornaments><tremolo type="start">3</tremolo></ornaments>')}${note('E', '<ornaments><tremolo type="stop">3</tremolo></ornaments>')}<direction><direction-type><dynamics><sfz/></dynamics></direction-type></direction>${note('C', '<dynamics><ppp/></dynamics>')}</measure></part></score-partwise>`);
  assert.deepEqual(signs(theirs.tune).slice(0, 4), ['48 staccatissimo', '48 trill-mark', '48 tremolo-2', '48 detached-legato breath-mark']);
  assert.deepEqual(theirs.lost.length, 1, String(theirs.lost));
  const held = tuneOf('A4:192', { sound: 'violin' });
  K.dynamic(held, at(0, 0), 'pp'); K.hairpin(held, at(0, 0), at(0, 0), '<');
  T.write(held, at(1, 0), { d: 48, dots: 0, p: [n('A4')], dyn: 'ff' });
  const [soft, loud] = await p.evaluate(async (t) => {
    const { render } = await import('/notation/play.js'), { samples, rate } = await render(t);
    return [[0.5, 1], [3.2, 3.7]].map(([a, b]) => { let s = 0; for (let i = Math.round(a * rate); i < b * rate; i++) s += samples[i] ** 2; return Math.sqrt(s); });
  }, held);
  assert.ok(loud > 1.7 * soft, `${soft} to ${loud}`);
  await done(p);
});

test('they’re drawn once each: strokes on the stem, and what comes after a note before the next one', async () => {
  const p = await page({ viewport: { width: 1200, height: 800 } });
  const heads = () => drawn(p, '.vf-notehead');
  await see(p, tuneOf('G4:48>tremolo-1 A4:48>tremolo-2 B4:48>tremolo-3 C5:48'));
  const strokes = await drawn(p), first = await heads();
  assert.deepEqual(first.map(([x, , w]) => strokes.filter((s) => s[0] + s[2] > x && s[0] < x + w).length), [1, 2, 3, 0]);
  // Clear of the notes' heads.
  for (const [x, y, w, h] of strokes) assert.ok(first.every(([a, b, c, d]) => x + w < a || a + c < x || y + h <= b + 1 || b + d <= y + 1), String([x, y, w, h]));
  await see(p, tuneOf('G4:48>breath-mark A5:48>caesura r:48 B4:48>breath-mark C5:192>tremolo-3'));
  const after = await drawn(p), notes = await heads();      // the rest is one of these
  const between = (k, i) => assert.ok(after[k][0] > notes[i][0] + notes[i][2] && after[k][0] + after[k][2] < notes[i + 1][0], `${after[k]} from ${notes[i]} to ${notes[i + 1]}`);
  assert.equal(after.length, 7, 'a breath, the two strokes of a caesura, another breath and three strokes');
  between(0, 0); between(1, 1); between(2, 1); between(3, 3);
  // A rhythm's one line has them too.
  await see(p, tuneOf('G4:48>tremolo-3 G4:48>breath-mark G4:96', { rhythm: true, hit: 'snare' }));
  assert.equal((await drawn(p)).length, 4);
  await done(p);
});

test('a whole note’s strokes, and a breath, keep clear of what’s over and under the staff', async () => {
  const p = await page({ viewport: { width: 1200, height: 800 } }), t = tuneOf('C5:192>tremolo-3!ppp A4:192>tremolo-3!f A5:192>tremolo-3,accent D5:192>tremolo-3,breath-mark');
  S.secondVoice(t, 0);
  fill(T.line(t, 1), 'r:192 r:192 C4:192 r:192');
  K.mark(T.line(t, 1), at(2, 0), at(2, 0), 'tremolo-3');
  K.dynamic(t, at(2, 0), 'pp');
  for (const m of [0, 1, 2, 3]) T.setChord(t, { m, t: 0 }, 'G7');
  T.setChord(t, { m: 3, t: 144 }, 'Bm7b5');
  sing(t, at(0, 0), 0, 'Oh my dar- ling');
  await see(p, t);
  const signs = await drawn(p), words = await drawn(p, 'svg text');
  assert.equal(signs.length, 16, 'three strokes on each of five notes, and a breath');
  for (const [x, y, w, h] of signs) assert.ok(words.every(([a, b, c, d]) => x + w < a || a + c < x || y + h < b || b + d < y), String([x, y, w, h]));
  await done(p);
});

test('the Marks row has them under More, and there are keys for a breath and a roll', async () => {
  const p = await fresh({ viewport: { width: 1280, height: 800 } }), more = '.ns-tools summary[aria-label="More marks"]', button = (k) => p.click(`.ns-less [data-id="${k}"]`);
  await type(p, '5 d f a');
  await p.click('.ns-tools button:text-is("Marks")');
  await p.click(more);
  await button('breath-mark');
  assert.equal(await p.isVisible('.ns-less'), false, 'it closes');
  assert.equal(await p.$eval('.ns-menu:has(.ns-less)', (el) => el.classList.contains('on')), true, 'what’s in it is on this note');
  await type(p, 'ArrowLeft ArrowLeft Shift+R');
  assert.equal(await p.getAttribute('.ns-less [data-id="tremolo-3"]', 'aria-pressed'), 'true');
  await p.click(more); await button('arpeggiate');
  assert.equal(await p.textContent('.ns-status'), 'A rolled chord has two notes or more');
  await p.click(more); await button('sfz');
  await type(p, "ArrowLeft '");
  assert.deepEqual(signs(await kept(p)), ['48 breath-mark', '48 tremolo-3 sfz', '48 breath-mark']);
  await type(p, 'End Control+ArrowLeft Shift+F');
  await p.click(more); await button('arpeggiate');
  assert.equal(signs(await kept(p))[0], '48 arpeggiate breath-mark');
  await type(p, 'Control+z');
  assert.equal(signs(await kept(p))[0], '48 breath-mark');
  await done(p);
});

test('on an iPad and a phone the menu is on the screen', async () => {
  for (const viewport of [{ width: 820, height: 1180 }, { width: 390, height: 780 }]) {
    const p = await fresh({ viewport, hasTouch: true, isMobile: true });
    await p.tap('.ns-tools button:text-is("Marks")');
    await p.locator('.ns-tools summary[aria-label="More marks"]').scrollIntoViewIfNeeded();
    await p.tap('.ns-tools summary[aria-label="More marks"]');
    const box = await p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => { const r = document.querySelector('.ns-less').getBoundingClientRect(); ok([r.left, r.top, innerWidth - r.right, innerHeight - r.bottom]); }))));
    assert.ok(box.every((x) => x >= 0), String(box));
    await done(p);
  }
});
