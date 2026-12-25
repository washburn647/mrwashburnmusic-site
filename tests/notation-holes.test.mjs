/* Notation Station's fingerings (notation/holes.js) and fiddle tab: which holes a recorder and a tin whistle
   cover for each note, and which finger a fiddle has, in Node; then in Chromium their pictures under the
   music, files and links, typing fingers, and worksheets (notation/print.js). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import * as S from '../notation/staves.js';
import * as Tab from '../notation/tab.js';
import { HOLES, noteOn } from '../notation/holes.js';
import { pack, toText, fromText } from '../notation/link.js';
import { fromABC } from '../notation/abc.js';
import { toXML } from '../notation/xml.js';
import { music, n, fill, station, type, kept, settled } from './notation-page.mjs';

const holes = (is, note) => { const k = noteOn(is, T.midi(n(note))); return k < 0 ? null : HOLES[is].covers[k]; };

test('a recorder’s fingerings are the Baroque ones, an alto’s are the same a fourth higher, and a whistle’s are in D', () => {
  // The thumb, three fingers, and four more, as every method book has them.
  const known = { C4: 'xxxxxxxx', D4: 'xxxxxxxo', E4: 'xxxxxxoo', F4: 'xxxxxoxx', 'F#4': 'xxxxoxxo', G4: 'xxxxoooo', A4: 'xxxooooo', Bb4: 'xxoxxooo', B4: 'xxoooooo', C5: 'xoxooooo', 'C#5': 'oxxooooo', D5: 'ooxooooo', E5: 'hxxxxxoo', F5: 'hxxxxoxo', G5: 'hxxxoooo', A5: 'hxxooooo' };
  for (const [note, is] of Object.entries(known)) assert.equal(holes('recorder', note), is, note);
  assert.deepEqual(['B3', 'C#6', 'D6', 'D#6'].map((x) => holes('recorder', x)), [null, null, 'hxoxxoxo', null], 'nothing for what it can’t play');
  assert.deepEqual(['E4', 'F4', 'G4', 'C5', 'E5'].map((x) => holes('alto', x)), [null, 'xxxxxxxx', 'xxxxxxxo', 'xxxxoooo', 'xxoooooo']);
  assert.deepEqual(['C#4', 'D4', 'F#4', 'G4', 'B4', 'C5', 'C#5', 'D5', 'E5', 'B5', 'E6'].map((x) => holes('whistle', x)), [null, 'xxxxxx', 'xxxxoo', 'xxxooo', 'xooooo', 'oxxooo', 'oooooo', 'oxxxxx+', 'xxxxxo+', 'xooooo+', null]);
  for (const { covers, thumb } of Object.values(HOLES)) for (const x of covers) assert.match(x, thumb ? /^([xoh]{8}|-)$/ : /^[xoh]{6}\+?$/);
});

test('a fiddle’s tab says the finger for each note, low or high; and one that’s typed goes where the key has it', () => {
  const t = T.newTune({ key: 0, measures: 4 });
  Tab.setTab(t, 0, { is: 'fiddle' });
  fill(t, 'G3:48 Bb3:48 B3:48 C#4:48 D4:48 F4:48 F#4:48 G#4:48 A4:48 E5:48 Ab5:48 Bb5:48 A#5:48 B5:48 C6:48 D6:48');
  const { lines, at } = Tab.tabOf(t, 0), said = t.measures.slice(0, 4).map((M) => M.ev.map((e) => { const [x] = at.get(e); return x ? 'EADG'[x.s] + Tab.sayOn(lines[x.s], x.k, e.p[0]) : '-'; }).join(' '));
  assert.deepEqual(said, ['G0 GL2 G2 GH3', 'D0 DL2 D2 DH3', 'A0 E0 EL3 EL4', 'EH3 E4 EH4 -']);
  const [E, A, D] = lines, there = (l, key, now = ['1', '2', '3', '4'], by) => now.map((x) => { const to = Tab.place(l, x, key, by); return to ? `${to.text} ${'CDEFGAB'[to.q.n % 7]}${{ 1: '#', '-1': 'b' }[to.q.a] || ''}` : '-'; }).join(', ');
  assert.equal(there(A, 0), '1 B, L2 C, 3 D, 4 E');
  assert.equal(there(A, 2), '1 B, 2 C#, 3 D, 4 E');
  assert.equal(there(D, 3), '1 E, 2 F#, H3 G#, 4 A');
  assert.equal(there(E, -3), 'L1 F, L2 G, L3 Ab, L4 Bb');
  // Moved up or down as far as that finger goes, or to each of its places in turn.
  assert.equal(there(D, 0, ['L2', '2', '3', 'H3', '4'], 1), '2 F#, -, H3 G#, -, H4 A#');
  assert.equal(there(D, 0, ['2', 'L2', '3', '1'], -1), 'L2 F, -, L3 Gb, L1 Eb');
  assert.equal(there(D, 0, ['3', 'H3', 'L3', '2', '0'], 0), 'H3 G#, L3 Gb, 3 G, L2 F, 0 D');
  assert.equal(there(E, 0, ['4'], 1), 'H4 C', 'and not B sharp');
  assert.equal(there(A, 0, ['5']), '-');
});

test('whose fingerings are under a staff goes in a link, and the staff sounds like it', () => {
  const t = T.newTune({ key: 1, measures: 1 });
  fill(t, 'G4:48 A4:48 B4:48');
  const low = S.addStaff(t, 0, { clef: 'bass' });
  fill(T.line(t, low), 'G3:48');
  S.setHoles(t, 0, 'recorder');
  assert.deepEqual(S.staves(t).map((s) => [s.holes, s.sound]), [['recorder', 'flute'], [null, 'piano']]);
  assert.deepEqual(fromText(toText(t)), t);
  // A page from before there were any opens it without.
  assert.equal(JSON.parse(toText(t)).l[0].t, 'recorder');
  assert.equal(Tab.readTab('recorder'), null);
  // The staff above goes, and takes them with it; a tab is there in their place.
  Tab.setTab(t, 0, { is: 'fiddle' });
  assert.equal(S.staves(t)[0].holes, null);
  S.setHoles(t, 0, 'alto');
  assert.deepEqual([S.staves(t)[0].tab, t.holes], [null, 'alto'], 'one or the other');
  S.setHoles(t, low, 'whistle');
  S.removeStaff(t, 0);
  assert.deepEqual([t.holes, S.staves(t).length], ['whistle', 1]);
  Tab.setTab(t, 0, null);
  assert.deepEqual([t.holes, S.staves(t)[0].sound], [undefined, 'piano']);
});

/* ---- In the browser ---- */

const web = station();
/* The pictures of holes on the page, each as holes.js has it: x covered, h half, o open, + blown harder. */
const pictures = (p, inside = '.ns-paper') => p.$$eval(`${inside} .ns-holes`, (l) => l.map((g) => [...g.children].map((x) => (x.nodeName !== 'circle' ? (x.hasAttribute('stroke') ? '+' : '') : x.getAttribute('fill') !== 'none' ? 'x' : x.nextElementSibling?.matches('path[fill]') ? 'h' : 'o')).join('')));
const said = (p, inside = '.ns-paper') => p.locator(`${inside} .ns-name`).allTextContents();
async function choose(p, name, value) {
  await p.click('summary:text-is("View")');
  await p.selectOption(`.ns-look select[aria-label="${name}"]`, value);
  await p.keyboard.press('Escape');
  await settled(p);
}
const tune = () => fromABC('X:1\nT:Buns\nM:4/4\nL:1/4\nQ:1/4=100\nK:G\nB A G2-|G G, [EB] z|e2 ^c2|]\nw:Hot cross buns').tune;

test('fingerings under the notes: a picture for each one that’s struck, under its name, for whoever opens it to change', async () => {
  const t = Object.assign(tune(), { holes: 'recorder', names: 'abc' }), p = await web.page({ viewport: { width: 1000, height: 760 } });
  await p.goto(`${web.mock.base}/notation/#t=${await pack(t)}`);
  await p.waitForSelector('.ns-view[data-drawn]');
  // Nothing for a note that's held on or one it can't play, and for two at once the higher.
  assert.deepEqual(await pictures(p), ['B4', 'A4', 'G4', 'B4', 'E5', 'C#5'].map((x) => holes('recorder', x)));
  // Each is in the middle under its note, between its name and its word.
  const places = await p.evaluate(() => {
    const mid = (r) => (r.left + r.right) / 2, at = (sel, k = 0) => document.querySelectorAll(`.ns-paper ${sel}`)[k].getBoundingClientRect(), holes = at('.ns-holes circle:last-of-type'), head = at('.vf-notehead');
    const word = [...document.querySelectorAll('.ns-paper text')].find((x) => x.textContent === 'Hot').getBoundingClientRect();
    return [Math.abs(mid(holes) - mid(head)) < 4, at('.ns-name').bottom < at('.ns-holes').top + 4, at('.ns-holes').bottom < word.top + 6, at('.ns-holes').top > head.bottom];
  });
  assert.deepEqual(places, [true, true, true, true]);
  await choose(p, 'Your instrument', 'whistle');
  assert.deepEqual(await pictures(p), ['B4', 'A4', 'G4', 'B4', 'E5', 'C#5'].map((x) => holes('whistle', x)));
  await choose(p, 'Your instrument', 'fiddle');
  assert.deepEqual([await pictures(p), await p.locator('.ns-paper .vf-tabnote text').allTextContents()], [[], ['1', '0', '3', '0', '1', '1', '0', '2']]);
  await choose(p, 'Your instrument', '');
  assert.deepEqual([await pictures(p), (await said(p)).length], [[], 8]);
  await web.done(p);
});

test('in the editor they’re there as he writes, a change like any other, and in the file', async () => {
  const p = await web.fresh({ viewport: { width: 1280, height: 900 } });
  await choose(p, 'Tab', 'recorder');
  assert.equal(await p.locator('.ns-look select[aria-label="Tab: capo"]').isVisible(), false);
  await type(p, '5 b a g');
  await settled(p);
  assert.deepEqual(await pictures(p), ['B4', 'A4', 'G4'].map((x) => holes('recorder', x)));
  assert.equal((await kept(p)).holes, 'recorder');
  await p.click('.ns-set summary:text-is("Sound")');
  await p.waitForFunction(() => document.querySelector('.ns-sound select').value === 'flute');
  await p.keyboard.press('Escape');
  await type(p, 'Control+z Control+z Control+z Control+z');
  await settled(p);
  assert.deepEqual([(await kept(p)).holes, await pictures(p)], [undefined, []]);
  // Ours says whose they are, and which of the instruments with its strings a tab's for.
  const two = Object.assign(tune(), { holes: 'alto', sound: 'piano' }), fiddle = Object.assign(tune(), { tab: { is: 'fiddle' }, sound: 'guitar' }), low = S.addStaff(two, 0);
  S.setHoles(two, low, 'whistle');
  const read = (xml) => p.evaluate(async (all) => { const { fromXML } = await import('/notation/read.js'), S = await import('/notation/staves.js'); return all.map((x) => S.staves(fromXML(new DOMParser().parseFromString(x, 'application/xml')).tune).map((s) => [s.tab?.is || s.holes, s.sound].join(' '))); }, xml);
  assert.deepEqual(await read([toXML(two), toXML(fiddle)]), [['alto piano', 'whistle flute'], ['fiddle guitar']]);
  // Another program's says what it's called.
  const theirs = (name) => toXML({ ...tune(), name, tab: { is: 'mandolin' }, sound: 'piano' }).replace(/<miscellaneous>.*?<\/miscellaneous>/, '');
  assert.deepEqual((await read(['Violin', 'Mandolin', 'Lead'].map(theirs))).flat(), ['fiddle piano', 'mandolin piano', 'mandolin piano']);
  await web.done(p);
});

test('fingers typed on a fiddle’s tab go where the key has them, and move lower or higher', async () => {
  const p = await web.fresh({ viewport: { width: 1280, height: 900 } });
  await p.selectOption('[aria-label="Key"]', '0 major');
  await choose(p, 'Tab', 'fiddle');
  const frets = async () => { await settled(p); return p.locator('.ns-paper .vf-tabnote text').allTextContents(); };
  const [x, y] = await p.evaluate(() => { const M = document.querySelectorAll('.ns-paper .staffline')[1].querySelector('.vf-measure'), r = [...M.children].filter((e) => e.nodeName === 'path')[1].getBoundingClientRect(); return [r.x + r.width * 0.3, r.y]; });
  await p.mouse.click(x, y);
  await p.waitForSelector('.ns-frets');
  await p.keyboard.type('123');
  assert.deepEqual([music(await kept(p))[0], await frets()], ['B4:24 C5:24 D5:24 r:24 r:96', ['1', 'L2', '3']]);
  await p.keyboard.type('+');
  assert.deepEqual([music(await kept(p))[0], await frets()], ['B4:24 C5:24 D#5:24 r:24 r:96', ['1', 'L2', 'H3']]);
  await p.keyboard.type('--');
  assert.deepEqual([music(await kept(p))[0], await p.inputValue('.ns-frets input')], ['B4:24 C5:24 Db5:24 r:24 r:96', 'L3']);
  await p.click('.ns-frets button:text-is("±")');
  assert.equal(music(await kept(p))[0], 'B4:24 C5:24 D5:24 r:24 r:96');
  await p.keyboard.type('0');
  assert.deepEqual([music(await kept(p))[0], await frets()], ['B4:24 C5:24 D5:24 A4:24 r:96', ['1', 'L2', '3', '0']]);
  await p.keyboard.press('Escape');
  await p.click('.ns-set button:text-is("Neck")');
  assert.deepEqual(await p.locator('.ns-neck small').allTextContents(), ['L1', '1', 'L2', '2', '3', 'H3', '4', 'H4']);
  await web.done(p);
});

test('a worksheet: what the notes are called, a recorder’s holes, or the notes themselves to fill in, and the answers', async () => {
  const p = await web.page({ viewport: { width: 1000, height: 760 } }), t = Object.assign(tune(), { colors: true });
  await p.goto(`${web.mock.base}/notation/#t=${await pack(t)}`);
  await p.waitForSelector('.ns-view[data-drawn]');
  await p.click('.ns-head button:text-is("Print")');
  const ready = () => p.waitForFunction(() => document.querySelector('.ns-pages:not(.wait) svg'));
  const what = async (is) => { await p.selectOption('[aria-label="What to fill in"]', is); await ready(); };
  await ready();
  await p.click('.ns-printing button:text-is("Worksheet")');
  await ready();
  /* What's on each page: its heading, the names there are, the lines to write them on, and noteheads. */
  const sheets = () => p.$$eval('.ns-print > div', (l) => l.map((x) => [[...x.querySelectorAll('text')].map((y) => y.textContent).find((y) => /Name|Answers/.test(y)), [...x.querySelectorAll('.ns-name')].map((y) => y.textContent).join(' '), x.querySelectorAll('.ns-blank').length, x.querySelectorAll('.vf-notehead').length].join('|')));
  assert.deepEqual(await sheets(), ['Name||8|10']);
  assert.ok(await p.evaluate(() => [...document.querySelectorAll('.ns-print .vf-notehead path')].every((x) => /^(#000000|black|#000)$/.test(x.getAttribute('fill') || '#000'))), 'their colors would say');
  await p.click('.ns-printing button:text-is("Answers")');
  await ready();
  assert.deepEqual(await sheets(), ['Name||8|10', 'Answers|B A G G B E E C♯|8|10']);
  // Both are just alike, and each answer is on its line.
  const lines = await p.$$eval('.ns-print > div', (l) => l.map((x) => [...x.querySelectorAll('.ns-blank')].map((y) => y.getAttribute('d')).join()));
  assert.equal(lines[0], lines[1]);
  await what('du');
  assert.deepEqual(await sheets(), ['Name||7|10', 'Answers|du du du du du du du|7|10']);
  await what('recorder');
  assert.deepEqual(await pictures(p, '.ns-print > :first-child'), Array(6).fill('oooooooo'));
  assert.deepEqual(await pictures(p, '.ns-print > :last-child'), ['B4', 'A4', 'G4', 'B4', 'E5', 'C#5'].map((x) => holes('recorder', x)));
  await what('notes');
  assert.deepEqual(await sheets(), ['Name|B A G G B E E C♯|0|0', 'Answers|B A G G B E E C♯|0|10']);
  // On the backs of cards, the same.
  await p.click('.ns-printing button:text-is("Cards")');
  await p.selectOption('[aria-label="Backs"]', 'whistle');
  await ready();
  assert.deepEqual([await pictures(p, '.ns-print > :first-child'), (await pictures(p, '.ns-print > :last-child')).length], [[], 7], 'the held one is by itself on its card');
  await web.done(p);
});
