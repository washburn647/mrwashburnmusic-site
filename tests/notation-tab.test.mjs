/* Notation Station's tablature (notation/tab.js): which string and fret each note is on, tunings and
   capos, writing by frets, in Node; then in Chromium the drawing, typing on a tab, the neck, a shared
   tune, and files, ours and as other programs write them. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as T from '../notation/tune.js';
import * as St from '../notation/staves.js';
import * as K from '../notation/marks.js';
import * as Tab from '../notation/tab.js';
import { pack, toText, fromText } from '../notation/link.js';
import { toXML } from '../notation/xml.js';
import { music, n, fill, station, type, kept, settled } from './notation-page.mjs';

const { devices } = createRequire(import.meta.url)('playwright');
const at = (m, i) => ({ m, i });
/** Where a staff's notes are, a measure after another: '3.2' the third string's second fret, + between those
    played together, ~ one that's held on, x one that's nowhere. */
function on(tune, v = 0) {
  const { lines, at: where } = Tab.tabOf(tune, v);
  return T.line(tune, v).measures.map((M) => M.ev.filter((e) => e.p.length).map((e) => where.get(e).map((x) => (x ? `${x.s + 1}.${lines[x.s].say(x.k)}${x.held ? '~' : ''}` : 'x')).join('+')).join(' '));
}
/** Quarter notes (or 'D5:24'), on a tab. */
function tune(tab, notes, { clef, ...more } = {}) {
  const t = T.newTune({ key: 0, measures: 2, ...more });
  if (clef) T.setClef(t, clef);
  Tab.setTab(t, 0, tab);
  fill(t, notes.split(' ').map((x) => (x.includes(':') ? x : `${x}:48`)).join(' '));
  return t;
}
const played = (...a) => on(tune(...a)).join(' ').trim();

test('each instrument has a tune where its players would: open strings, low on the neck, and a hand that stays put', () => {
  assert.equal(played({ is: 'guitar' }, 'C4 D4 E4 F4 G4 A4 B4 C5'), '5.3 4.0 4.2 4.3 3.0 3.2 2.0 2.1');
  assert.equal(played({ is: 'guitar' }, 'C3 D3 E3 F3', { clef: 'treble8' }), '5.3 4.0 4.2 4.3', 'the same with the clef that says it’s an octave down');
  assert.equal(played({ is: 'guitar' }, 'A5 B5 C6 B5 A5 C5 A5 B5'), '1.5 1.7 1.8 1.7 1.5 3.5 1.5 1.7');
  assert.equal(played({ is: 'banjo' }, 'D4 G4 B4 D5 G5 A4 E5 C5'), '4.0 3.0 2.0 1.0 5.0 3.2 1.2 2.1');
  assert.equal(played({ is: 'ukulele' }, 'C4 E4 G4 A4 D4 F4 B4 C5'), '3.0 2.0 2.3 1.0 3.2 2.1 1.2 1.3');
  assert.equal(played({ is: 'mandolin' }, 'D4 E4 F#4 G4 A4 B4 C#5 D5'), '3.0 3.2 3.4 3.5 2.0 2.2 2.4 2.5');
  assert.equal(played({ is: 'bass' }, 'E2 A2 D3 G3 F2 B2 E3 C3', { clef: 'bass' }), '4.0 3.0 2.0 1.0 4.1 3.2 2.2 3.3');
  assert.equal(played({ is: 'bass' }, 'G3 D4 A4 E5'), '4.3 2.0 1.2 1.9', 'a fiddle tune, where a bass would play it');
  assert.equal(played({ is: 'guitar' }, 'E2 A2 D3 G3', { clef: 'bass' }), '6.0 5.0 4.0 3.0');
  // A dulcimer's frets are as its players count them, and there isn't one for every note.
  assert.equal(played({ is: 'dulcimer' }, 'D4 E4 F#4 G4 A4 B4 C5 C#5 D5'), '3.0 3.1 3.2 3.3 3.4 3.5 3.6 3.6+ 3.7');
  assert.equal(played({ is: 'dulcimer' }, 'A3 D3 D#4 C3'), '2.0 1.0 x x');
  // With a capo it's as if the neck began there.
  assert.equal(played({ is: 'guitar', capo: 2 }, 'D4 E4 F#4 G4 C4 F#3'), '5.3 4.0 4.2 4.3 5.1 6.0');
});

test('notes together are each on a string of their own, one that’s held on is where it was, and two voices share the neck', () => {
  const t = tune({ is: 'guitar' }, 'C4:192 C4:96 D4:96');
  for (const x of ['E4', 'G4', 'C5', 'E5']) T.addPitch(t, at(0, 0), n(x));
  T.repitch(t, at(1, 0), () => ['C4', 'E4', 'G4', 'C5', 'E5'].map(n));
  T.tie(t, at(0, 0));
  assert.deepEqual(on(t).slice(0, 2), ['5.3+4.2+3.0+2.1+1.0', '5.3~+4.2~+3.0~+2.1~+1.0~ 4.0']);
  const under = St.secondVoice(t, 0);
  fill(T.line(t, under), 'r:192 r:96 B3:48 G3:48');
  assert.equal(on(t, under)[1], '5.2 6.3');
  // On its own the D is on the open string; with an E under it that has that one, it's on the next.
  T.repitch(T.line(t, under), at(1, 1), () => [n('E4')]);
  assert.equal(`${on(t)[1].split(' ')[1]} ${on(t, under)[1]}`, '5.5 4.2 6.3');
});

test('an old-time banjo is tuned for the key, a tuning and a capo are read and said, and a file’s strings are known in any octave', () => {
  const banjo = (key, mode) => Tab.sayTab(Tab.usual('banjo', key, mode));
  assert.deepEqual([banjo(1, 'major'), banjo(3, 'major'), banjo(0, 'major'), banjo(2, 'major'), banjo(1, 'dorian'), banjo(2, 'mixolydian'), banjo(0, 'minor'), banjo(-1, 'major')],
    ['banjo', 'banjo..2', 'banjo.doublec', 'banjo.doublec.2', 'banjo.sawmill.2', 'banjo..2', 'banjo.sawmill.2', 'banjo']);
  assert.equal(Tab.sayTab(Tab.usual('guitar', 2, 'major')), 'guitar');
  for (const x of ['guitar', 'guitar.dadgad', 'banjo..3', 'dulcimer.daa.1']) assert.equal(Tab.sayTab(Tab.readTab(x)), x);
  assert.equal(Tab.sayTab(Tab.readTab('guitar.standard.0')), 'guitar');
  for (const x of ['', 'lute', 'constructor', 'guitar..9', 'guitar..x']) assert.equal(Tab.readTab(x), null, x);
  assert.deepEqual(['guitar', 'guitar..2', 'guitar.dropd', 'banjo.doublec.2'].map((x) => Tab.setUp(Tab.readTab(x))), ['', 'Capo 2', 'Drop D', 'Double C (gCGCD), capo 2']);
  const known = (opens, capo = 0, name = '') => { const t = Tab.tabLike(opens, capo, name); return t && Tab.sayTab(t); };
  assert.equal(known([64, 59, 55, 50, 45, 40]), 'guitar');
  assert.equal(known([64, 59, 55, 50, 45, 38], 3), 'guitar.dropd.3');
  assert.equal(known([62, 59, 55, 50, 67]), 'banjo');
  assert.equal(known([64, 57, 50, 43]), 'mandolin', 'an octave one');
  assert.equal(known([64, 60, 57, 50]), null);
  assert.equal(known(Array(4).fill(null), 0, 'Mandolin'), 'mandolin', 'by what it’s called, when that’s all there is');
});

test('a fret typed on a string is that note there, with what the other strings have; it goes to another string, and comes off', () => {
  const t = tune({ is: 'guitar' }, 'E4 G4'), put = (i, s, text, d = 48) => Tab.putFret(t, 0, at(0, i), s, text, { d, dots: 0 });
  assert.deepEqual(put(0, 3, '9'), { at: at(0, 0), next: at(0, 1) });
  assert.deepEqual([music(t)[0], on(t)[0]], ['E4+E5:48 G4:48 r:96', '4.2+3.9 3.0'], 'over a note there, another with it');
  put(0, 3, '');
  put(0, 4, '3');
  assert.deepEqual([music(t)[0], on(t)[0]], ['F4:48 G4:48 r:96', '4.3 3.0'], 'on the same string, in its place');
  // On a rest, as long as he says; a sharp or a flat as the key has it.
  assert.deepEqual(put(2, 2, '2', 24), { at: at(0, 2), next: at(0, 3) });
  assert.deepEqual(music(t)[0], 'F4:48 G4:48 C#5:24 r:24 r:48');
  assert.deepEqual(['1', '25', 'x', '3+'].map((x) => (x === '1' ? Tab.fretAt(t, 0, at(0, 2), 2) : put(2, 2, x))), ['2', false, false, false], 'not a fret there is');
  assert.equal(put(1, 4, '5'), false, 'that note, on another string');
  // To the next string that has it, and round.
  assert.equal(on(t)[0], '4.3 3.0 2.2');
  assert.equal(Tab.otherString(t, 0, at(0, 1), 3), 4);
  assert.equal(on(t)[0], '4.3 4.5 2.2');
  assert.equal(Tab.otherString(t, 0, at(0, 1), 4), 5);
  assert.equal(Tab.otherString(t, 0, at(0, 1), 5, -1), 4);
  assert.equal(Tab.otherString(t, 0, at(0, 1), 2), null, 'nothing on that one');
  // The last one off leaves a rest.
  assert.deepEqual(put(1, 4, ''), { at: at(0, 1), next: at(0, 1) });
  assert.equal(music(t)[0], 'F4:48 r:48 C#5:24 r:24 r:48');
});

test('a note stays on the string he put it on, till the tab is for something else, and is there again when it’s this one', () => {
  const t = tune({ is: 'guitar' }, 'E4 G4 B4 E5');
  Tab.otherString(t, 0, at(0, 1), 3);
  T.move(t, at(0, 1), 1);
  assert.equal(on(t)[0], '4.2 4.7 2.0 1.0', 'moved, it’s on that string still');
  const put = on(t)[0];
  Tab.setTab(t, 0, { is: 'mandolin' });
  assert.equal(on(t)[0], '3.2 2.0 2.2 1.0');
  Tab.setTab(t, 0, { is: 'guitar', capo: 2 });
  assert.equal(on(t)[0], '4.0 4.5 3.2 2.3', 'a capo is the same strings');
  Tab.setTab(t, 0, null);
  assert.equal(Tab.tabOf(t, 0), null);
  Tab.setTab(t, 0, { is: 'guitar' });
  assert.equal(on(t)[0], put);
  // Putting one on another instrument's lets go of the guitar's.
  Tab.setTab(t, 0, { is: 'mandolin' });
  Tab.otherString(t, 0, at(0, 2), 2);
  Tab.setTab(t, 0, { is: 'guitar' });
  assert.equal(on(t)[0], '4.2 3.2 2.0 1.0');
});

test('a copy takes its strings to a tab for the same instrument, and a picture of some of it has the frets that are on the page', () => {
  const t = tune({ is: 'guitar' }, 'E4 G4 B4 E5');
  Tab.otherString(t, 0, at(0, 1), 3);
  const clip = { ...T.copy(t, at(0, 1), at(0, 2)), strung: St.about(t, 0).strung };
  const into = (tab) => { const u = tune(tab, 'E4'); T.paste(u, at(0, 0), Tab.carry(u, 0, clip)); return on(u)[0]; };
  assert.deepEqual([into({ is: 'guitar' }), into({ is: 'guitar', tuning: 'dropd' }), into({ is: 'banjo' })], ['4.5 2.0', '3.0 2.0', '3.0 2.0']);
  const high = tune({ is: 'guitar' }, 'C6 B5 A5 C6 C5 D5 E5 A5');
  const whole = on(high), alone = (x) => on(T.excerpt(x, 1, 1))[0];
  assert.notEqual(alone(high), whole[1]);
  assert.equal(alone(Tab.pinned(high)), whole[1]);
  assert.equal(St.about(high, 0).strung, undefined, 'the tune is as it was');
});

test('a change of key tunes a banjo for it, but not one he has tuned or put notes on', () => {
  const t = tune(Tab.usual('banjo', 1, 'major'), 'G4 A4 B4 D5', { key: 1 }), was = on(t);
  const to = (k) => { assert.ok(Tab.retune(t, () => T.transpose(t, k))); return Tab.sayTab(t.tab); };
  assert.equal(to(3), 'banjo..2');
  assert.deepEqual(on(t), was, 'the same frets, over a capo');
  assert.equal(to(0), 'banjo.doublec');
  assert.equal(to(1), 'banjo');
  Tab.setTab(t, 0, { is: 'banjo', capo: 4 });
  assert.equal(to(3), 'banjo..4');
  to(1);
  Tab.setTab(t, 0, { is: 'banjo' });
  Tab.otherString(t, 0, at(0, 0), 3);
  assert.equal(to(0), 'banjo');
});

test('a link has the tab, and the strings he put notes on; one for an instrument that isn’t known has the music', () => {
  const t = tune({ is: 'banjo', tuning: 'doublec', capo: 2 }, 'D4 F#4 A4 D5', { key: 2 });
  t.measures.length = 1;
  assert.ok(!JSON.parse(toText(t)).l[0].s);
  Tab.otherString(t, 0, at(0, 2), 3);
  Tab.putFret(t, 0, at(0, 2), 1, '2', { d: 48, dots: 0 });
  St.addStaff(t, 0, { clef: 'bass' });
  Tab.setTab(t, 1, { is: 'bass' });
  assert.deepEqual(fromText(toText(t)), t);
  const l = JSON.parse(toText(t)), not = (more) => fromText(JSON.stringify({ ...l, l: [{ ...l.l[0], ...more }, l.l[1]] }));
  assert.deepEqual([l.l[0].t, l.l[1].t], ['banjo.doublec.2', 'bass']);
  const plain = not({ t: 'lute' });
  assert.deepEqual([plain.tab, plain.strung, music(plain)], [undefined, undefined, music(t)]);
  for (const s of ['9', 'x', '1 1 1 1 1']) assert.throws(() => not({ s }), Error, s);
  assert.throws(() => not({ t: 5 }));
  // A tab that's another now has nothing to say of the strings.
  Tab.setTab(t, 0, { is: 'guitar' });
  assert.ok(!('s' in JSON.parse(toText(t)).l[0]));
});

/* ---- In the browser ---- */

const S = station();
const { page, fresh, done } = S;
const look = (p, name) => p.locator(`.ns-look select[aria-label="${name}"]`);
async function choose(p, name, value) {
  await p.click('.ns-set summary:text-is("View")');
  await look(p, name).selectOption(value);
  await p.keyboard.press('Escape');
  await settled(p);
}
/** What's written on the page's tabs, in order. */
const frets = (p) => p.locator('.ns-paper .vf-tabnote text').allTextContents();
/** Where a string of the tab under the first staff is, in a measure and so far across it. */
const spot = (p, m, s, across) => p.evaluate(([m, s, across]) => {
  const M = document.querySelectorAll('.ns-paper .staffline')[1].querySelectorAll('.vf-measure')[m], ys = [...M.children].filter((x) => x.nodeName === 'path').map((x) => x.getBoundingClientRect());
  return [ys[0].x + ys[0].width * across, ys[s - 1].y];
}, [m, s, across]);
const box = (p) => p.evaluate(() => { const i = document.querySelector('.ns-frets input'); return i && `${i.value}@${document.querySelector('.ns').dataset.at}`; });

test('frets typed on a tab: click a string, a digit for each note, chords, other strings, lengths, undo', async () => {
  const p = await fresh({ viewport: { width: 1280, height: 900 } });
  await choose(p, 'Tab', 'guitar');
  assert.equal(await look(p, 'Tab: tuning').inputValue(), 'standard');
  await p.mouse.click(...await spot(p, 0, 3, 0.3));
  await p.waitForSelector('.ns-frets');
  await p.keyboard.type('02');
  assert.deepEqual(music(await kept(p))[0], 'G4:24 A4:24 r:48 r:96');
  await p.keyboard.press('ArrowUp');                           // another string for the same note
  await p.keyboard.type('3');
  assert.deepEqual(music(await kept(p))[0], 'G4:24 A4+D5:24 r:48 r:96');
  await p.keyboard.type('0q1');                                // the next note; then a longer one, 1 or 1-something
  await p.keyboard.type('2');
  let t = await kept(p);
  assert.deepEqual([music(t)[0], t.strung], ['G4:24 A4+D5:24 B4:24 B5:48 r:24 r:48', 'guitar']);
  assert.equal(on(t)[0], '3.0 3.2+2.3 2.0 2.12');
  await p.keyboard.press('Control+ArrowUp');                   // the same note, on the string above
  t = await kept(p);
  assert.equal(on(t)[0], '3.0 3.2+2.3 2.0 1.7');
  await p.keyboard.press('Backspace');
  assert.equal(music(await kept(p))[0], 'G4:24 A4+D5:24 B4:24 r:48 r:24 r:48');
  await p.keyboard.press('Control+z');
  assert.equal(on(await kept(p))[0], '3.0 3.2+2.3 2.0 1.7');
  assert.equal(await box(p), '7@0,4', 'on the note he wrote, and the next goes after it');
  await p.keyboard.type('9');
  await p.keyboard.type('9');
  await p.keyboard.press('ArrowLeft');
  await p.keyboard.press('ArrowLeft');
  assert.match(await box(p), /@0,3$/);
  // Letters write notes again once it's put away, and they're on the tab too.
  await p.keyboard.press('Escape');
  assert.equal(await box(p), null);
  await p.keyboard.press('End');
  await type(p, '5 e');
  await settled(p);
  assert.equal((await kept(p)).measures[0].ev.length, 6);
  await done(p);
});

test('a banjo tab is drawn in the tuning for the key, says so, and is played by a banjo; no tab puts it all back', async () => {
  const p = await fresh({ viewport: { width: 1280, height: 900 } });
  await type(p, '5 d f a d');
  await choose(p, 'Tab', 'banjo');
  assert.deepEqual([await look(p, 'Tab: tuning').inputValue(), await look(p, 'Tab: capo').inputValue()], ['doublec', '2']);
  const says = () => p.locator('.ns-paper text').filter({ hasText: /capo|Double/i }).allTextContents();
  assert.deepEqual(await says(), ['Double C (gCGCD), capo 2']);
  assert.deepEqual(await frets(p), ['0', '2', '0', '10']);
  await p.click('.ns-set summary:text-is("Sound")');
  await p.waitForFunction(() => document.querySelector('.ns-sound select').value === 'banjo');
  await p.keyboard.press('Escape');
  await p.selectOption('[aria-label="Key"]', '1 major');
  await settled(p);
  assert.deepEqual(await says(), []);
  await choose(p, 'Tab', '');
  assert.deepEqual(await frets(p), []);
  assert.equal((await kept(p)).tab, undefined);
  await done(p);
});

test('the neck on an iPad: out with the tab, a tap writes on that string, and it lights the note he’s on', async () => {
  const p = await fresh({ ...devices['iPad (gen 7) landscape'] });
  assert.equal(await p.locator('.ns-neck').isVisible(), false);
  await choose(p, 'Tab', 'ukulele');
  assert.deepEqual([await p.locator('.ns-neck').isVisible(), await p.locator('.ns-piano').isVisible()], [true, false], 'in place of the piano');
  const at = (where) => p.locator(`.ns-neck [aria-label="${where}"]`), lit = () => p.locator('.ns-neck .on').evaluateAll((list) => list.map((x) => x.getAttribute('aria-label')).join(' + '));
  await at('String 4, open').tap();
  await at('String 3, open').tap();
  await at('String 2, fret 1').tap();
  assert.equal(await lit(), 'String 2, fret 1');
  let t = await kept(p);
  assert.deepEqual([music(t)[0], on(t)[0]], ['G4:24 C4:24 F4:24 r:24 r:96', '4.0 3.0 2.1'], 'on the strings he tapped');
  // Two at once are played together.
  await p.click('[data-id="len-48"]');
  await p.evaluate(() => {
    const press = (type, name, id) => document.querySelector(`.ns-neck [aria-label="${name}"]`).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', isPrimary: id === 11 }));
    press('pointerdown', 'String 1, fret 3', 11); press('pointerdown', 'String 2, open', 12); press('pointerup', 'String 1, fret 3', 11); press('pointerup', 'String 2, open', 12);
  });
  await settled(p);
  t = await kept(p);
  assert.deepEqual(on(t)[0], '4.0 3.0 2.1 2.0+1.3');
  assert.equal(await lit(), 'String 1, fret 3 + String 2, open');
  // The piano back, and away with it.
  await p.tap('button:text-is("Piano")');
  assert.deepEqual([await p.locator('.ns-neck').isVisible(), await p.locator('.ns-piano').isVisible()], [false, true]);
  await p.tap('button:text-is("Neck")');
  assert.deepEqual([await p.locator('.ns-neck').isVisible(), await p.locator('.ns-piano').isVisible()], [true, false]);
  await done(p);
});

test('whoever opens a shared tune can see it as tab for what they play, and a dulcimer’s has its own frets', async () => {
  const t = T.newTune({ title: 'Shared', key: 2 });
  fill(t, 'D4:48 F#4:48 C5:48 C#5:48 D5:192');
  const p = await page({ viewport: { width: 1100, height: 900 } });
  await p.goto(`${S.mock.base}/notation/#t=${await pack(t)}`);
  await p.waitForSelector('.ns-view[data-drawn]');
  assert.deepEqual(await frets(p), []);
  await p.click('summary:text-is("View")');
  await look(p, 'Your instrument').selectOption('dulcimer');
  await settled(p);
  assert.deepEqual(await frets(p), ['0', '2', '6', '6+', '7']);
  await look(p, 'Your instrument').selectOption('guitar');
  await look(p, 'Your instrument: tuning').selectOption('dadgad');
  await look(p, 'Your instrument: capo').selectOption('2');
  await settled(p);
  assert.deepEqual(await frets(p), ['3', '2', '1', '2', '3']);
  // One that was shared with a tab has it from the start, in the copy too.
  Tab.setTab(t, 0, { is: 'mandolin' });
  await p.goto('about:blank');
  await p.goto(`${S.mock.base}/notation/#t=${await pack(t)}`);
  await p.waitForSelector('.ns-view[data-drawn]');
  assert.deepEqual(await frets(p), ['0', '4', '3', '4', '5']);
  await p.click('text=Edit a copy');
  await p.waitForSelector('.ns:not(.ns-view)[data-drawn]');
  assert.deepEqual(await frets(p), ['0', '4', '3', '4', '5']);
  await done(p);
});

/* A guitar's part as other programs write it: a staff and its tab, a bass's with only a tab. */
const note = (step, octave, len, more = '', staff = 0) => `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>${len}</duration><voice>${staff === 2 ? 5 : 1}</voice><type>${len === 4 ? 'whole' : 'half'}</type>${staff ? `<staff>${staff}</staff>` : ''}${more}</note>`;
const string = (s, f) => `<notations><technical><string>${s}</string><fret>${f}</fret></technical></notations>`;
const tuning = (list) => list.map(([step, octave], k) => `<staff-tuning line="${k + 1}"><tuning-step>${step}</tuning-step><tuning-octave>${octave}</tuning-octave></staff-tuning>`).join('');
const THEIRS = `<score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Guitar</part-name></score-part><score-part id="P2"><part-name>Bass</part-name></score-part></part-list>
  <part id="P1"><measure number="1"><attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line><clef-octave-change>-1</clef-octave-change></clef><clef number="2"><sign>TAB</sign><line>5</line></clef>
    <staff-details number="2"><staff-lines>6</staff-lines>${tuning([['D', 2], ['A', 2], ['D', 3], ['G', 3], ['B', 3], ['E', 4]])}<capo>1</capo></staff-details></attributes>
    ${note('G', 3, 2, '', 1)}${note('C', 4, 2, '', 1)}<backup><duration>4</duration></backup>${note('G', 3, 2, string(4, 4), 2)}${note('C', 4, 2, string(2, 0), 2)}</measure></part>
  <part id="P2"><measure number="1"><attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>TAB</sign><line>5</line></clef>
    <staff-details><staff-lines>4</staff-lines>${tuning([['E', 1], ['A', 1], ['D', 2], ['G', 2]])}</staff-details></attributes>${note('A', 1, 4, string(4, 5))}</measure></part></score-partwise>`;

test('a file keeps the tab and each note’s string, and another program’s tab comes in with the staff it’s for', async () => {
  const p = await fresh();
  const read = (xml) => p.evaluate(async (xml) => (await import('/notation/read.js')).fromXML(new DOMParser().parseFromString(xml, 'application/xml')), xml);
  const t = tune({ is: 'banjo', tuning: 'doublec', capo: 2 }, 'D4 F#4 A4 D5 D4:24 A5:24 D5+A5:48 B4:96', { key: 2, title: 'Ours' });
  T.tie(t, at(0, 3));
  Tab.otherString(t, 0, at(0, 2), 3);
  K.grace(t, at(0, 1), n('E4'));
  St.addStaff(t, 0, { clef: 'bass', brace: true });
  fill(T.line(t, 1), 'D3:192');
  t.measures.length = 2;
  const xml = toXML(t), back = await read(xml);
  assert.deepEqual([back.lost, back.tune], [[], t]);
  // For the studio's other tools it's only the notes.
  assert.equal(/TAB|<fret>/.test(xml), true);
  const plain = toXML(t, { tabs: false }), { tune: notes } = await read(plain);
  assert.equal(/TAB|<fret>|staff-details/.test(plain), false);
  assert.deepEqual([notes.tab, notes.sound, music(notes)], [undefined, 'banjo', music(t)]);

  const theirs = await read(THEIRS);
  assert.deepEqual(theirs.lost, ['the octave it sounds (it’s written higher here, as a bass is)']);
  assert.deepEqual(St.staves(theirs.tune).map((s) => [s.name, s.clef, s.sound, Tab.sayTab(s.tab)]), [['Guitar', 'treble8', 'guitar', 'guitar.dropd.1'], ['Bass', 'bass', 'bass-pizz', 'bass']]);
  assert.deepEqual([on(theirs.tune), on(theirs.tune, 1)], [['4.4 2.0'], ['4.5']]);
  // Strings it doesn't know: the notes, and it says the tab isn't there.
  const lute = await read(THEIRS.replace('<tuning-step>B</tuning-step>', '<tuning-step>C</tuning-step>'));
  assert.ok(lute.lost.includes('a tab'));
  assert.equal(lute.tune.tab, undefined);
  await done(p);
});
