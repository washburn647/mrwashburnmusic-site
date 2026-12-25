/* Notation Station's teaching tools: names under the notes, colors, fingers, how big it is, a printed
   page with its code, and pictures. The rules in Node, the pages in Chromium. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import * as K from '../notation/marks.js';
import * as St from '../notation/staves.js';
import { called, NAMES } from '../notation/names.js';
import { toXML } from '../notation/xml.js';
import { toText, fromText, pack } from '../notation/link.js';
import { music, n, fill, station, type, kept, settled } from './notation-page.mjs';

const at = (m, i) => ({ m, i });
/** A measure or two of notes, and what each kind of name says under them. */
function said(time, notes, { key = 0, pickup, then } = {}) {
  const t = T.newTune({ time, key, measures: 2 });
  if (pickup) T.setPickup(t, pickup);
  fill(t, notes);
  then?.(t);
  const used = T.lastUsed(t) + 1;
  return Object.fromEntries(Object.keys(NAMES).map((k) => [k, t.measures.slice(0, used).map((M, m) => called(t, m, k).map((x) => x.join('/') || '.').join(' ')).join(' | ')]));
}

/* ---- Names ---- */

test('names under the notes: letters, do re mi, and rhythms said two ways or counted, in any time', () => {
  assert.deepEqual(said([4, 4], 'D4:48 E4:24 F#4:24 G4:12 A4:12 B4:12 C5:12 D5:36 E5:12 C5:96 r:48 B4:24 r:24'), {
    abc: 'D E F♯ G A B C D E | C . B .', solfa: 're mi fi so la ti do re mi | do . ti .',
    du: 'du du de du ta de ta du ta | du . du .', ta: 'ta ti ti ti ka ti ka tim ka | ta-a . ti .', count: '1 2 & 3 e & a 4 a | 1 (3) 4 (&)' });
  // In D, do is D. Three to a beat in 6/8, and twos with a three to end in 7/8.
  const six = said([6, 8], 'D4:24 E4:24 F#4:24 G4:48 A4:24 G4:72 F#4:12 E4:12 D4:12 E4:12 F#4:12 G4:12', { key: 2 });
  assert.equal(six.solfa, 'do re mi fa so | fa mi re do re mi fa');
  assert.equal(six.du, 'du da di du di | du du ta da ta di ta');
  assert.equal(six.count, '1 2 3 4 6 | 1 4 & 5 & 6 &');
  assert.equal(said([7, 8], 'D4:24 E4:24 F4:24 G4:24 A4:24 B4:24 C5:24').du, 'du de du de du da di');
  // A half note is the beat in 2/2.
  const cut = said([2, 2], 'D4:96 E4:48 F4:48 G4:24 A4:24 G4:24 F4:24 E4:96');
  assert.deepEqual([cut.du, cut.count], ['du du de | du ta de ta du', '1 2 & | 1 e & a 2']);
  assert.equal(said([4, 4], 'D4:48 G4:48 A4:48 B4:48', { pickup: 48 }).count, '4 | 1 2 3 (4)');
});

test('a triplet is said as one, a chord has a name for each note, and a held note none', () => {
  const three = said([3, 4], 'D4:48 E4:48 F4:48', { then(t) {
    T.triplet(t, at(0, 0), 24);
    T.write(t, at(0, 1), { d: 24, p: [n('E4')] });
    T.write(t, at(0, 2), { d: 24, p: [n('F4')] });
    T.addPitch(t, at(0, 3), n('Ab4'));
  } });
  assert.deepEqual(three, { abc: 'D E F A♭/E F', solfa: 're mi fa le/mi fa', du: 'du da di du du', ta: 'tri o la ta ta', count: '1 trip let 2 3' });
  const held = said([4, 4], 'D4:144 E4:48 E4:48 D4:48 C4:96', { then: (t) => T.tie(t, at(0, 1)) });
  assert.deepEqual([held.abc, held.ta, held.count], ['D E | . D C', 'ta-a-a ta-a | . ta ta-a', '1 4 | . 2 3']);
});

/* ---- Fingers ---- */

test('fingers as they’re typed: numbers, a thumb, a guitar’s right hand, low and high; and what isn’t one', () => {
  assert.deepEqual(['1', '135', '1 3 5', '0', 't', 'PIma', 'l2', 'H3 1', '-2', ''].map(K.fingers),
    [['1'], ['1', '3', '5'], ['1', '3', '5'], ['0'], ['T'], ['p', 'i', 'm', 'a'], ['L2'], ['H3', '1'], ['', '2'], []]);
  assert.deepEqual(['6', 'L', 'x', '1x'].map(K.fingers), [null, null, null, null]);
});

test('a finger stays with its note: more or fewer in the chord, moved, copied, made longer, and off when it’s a rest', () => {
  const t = T.newTune({ measures: 3 });
  fill(t, 'D4:48 E4:48 F#4:48 G4:48');
  assert.equal(K.finger(t, at(0, 0), 'x'), false);
  K.finger(t, at(0, 0), '1'); K.finger(t, at(0, 1), '234');
  assert.deepEqual(t.measures[0].ev.map((e) => e.fing), [['1'], ['2'], undefined, undefined], 'no more than there are notes');
  // One over it and one under: the first keeps its own.
  T.addPitch(t, at(0, 0), n('A4')); T.addPitch(t, at(0, 0), n('A3'));
  assert.equal(K.fingersAt(t, at(0, 0)), '-1');
  K.finger(t, at(0, 0), '213');
  T.addPitch(t, at(0, 0), n('D4'));
  assert.equal(K.fingersAt(t, at(0, 0)), '23');
  T.move(t, at(0, 0), 1);
  T.setLength(t, at(0, 1), 24);
  assert.deepEqual([K.fingersAt(t, at(0, 0)), K.fingersAt(t, at(0, 1))], ['23', '2']);
  T.paste(t, at(1, 0), T.copy(t, at(0, 0), at(0, 1)));
  assert.deepEqual([K.fingersAt(t, at(1, 0)), K.fingersAt(t, at(1, 1))], ['23', '2']);
  T.write(t, at(1, 0), { d: 48, p: [] });
  assert.equal(t.measures[1].ev[0].fing, undefined);
  K.finger(t, at(0, 1), '');
  assert.equal(t.measures[0].ev[1].fing, undefined);
});

/** Everything there is to show, over two staves. */
function shown() {
  const t = T.newTune({ title: 'Fingers', key: 1, measures: 2 });
  St.addStaff(t, 0, { clef: 'bass', brace: true });
  fill(t, 'D4:48 E4:48 F#4:48 G4:48 A4:192');
  fill(T.line(t, 1), 'G2:96 D3:96 G2:192');
  T.addPitch(t, at(1, 0), n('C5'));
  K.finger(t, at(0, 0), '0'); K.finger(t, at(0, 1), 'L1'); K.finger(t, at(1, 0), '-4'); K.finger(T.line(t, 1), at(0, 0), '5');
  t.measures.length = 2;
  return Object.assign(t, { names: 'solfa', colors: true });
}

test('a link and a file keep them, and a file’s music has no names or colors in it', () => {
  const t = shown();
  assert.deepEqual(fromText(toText(t)), t);
  const plain = T.newTune({ title: 'Plain', measures: 1 });
  assert.doesNotMatch(toText(plain).split('\n')[0], /"n"|"d"/, 'nothing about them in a link that has none');
  const file = toXML(t);
  assert.doesNotMatch(file, /<lyric|notehead/);
  assert.deepEqual(file.match(/<fingering[^/]*/g), ['<fingering>0<', '<fingering>L1<', '<fingering placement="below">5<', '<fingering>4<']);
  // Only what's drawn has them.
  const drawn = toXML(t, { lines: new Set() });
  assert.match(drawn, /<notehead color="#[0-9A-F]{6}"/);
  assert.match(drawn, /<lyric number="0a"/);
});

/* ---- Some of it ---- */

test('a few measures by themselves are in the key, time and tempo they had, both halves of a split one with them', () => {
  const t = T.newTune({ key: 2, time: [4, 4], tempo: 100, measures: 6 });
  T.setPickup(t, 48);
  fill(t, 'A4:48 D4:96 E4:96 F#4:192 G4:192 A4:192 B4:192');
  T.setKey(t, 1, 'major', 3);
  T.setTime(t, [3, 4], 3);
  T.setTempo(t, 60, 3);
  const was = structuredClone(t), last = T.excerpt(t, 4, 4);
  assert.deepEqual([last.key, last.time, last.tempo, last.pickup, last.measures.length], [1, [3, 4], 60, 0, 1]);
  const first = T.excerpt(t, 0, 1);
  assert.deepEqual([first.key, first.time, first.tempo, first.pickup, music(first).join(' | ')], [2, [4, 4], 100, 48, 'A4:48 | D4:96 E4:96']);
  // It ends with an ordinary barline when there's more of the tune, and the tune's own when there isn't.
  const bars = (x) => (toXML(x).match(/light-heavy/g) || []).length;
  assert.deepEqual([bars(first), bars(T.excerpt(t, 2, T.lastUsed(t))), first.measures.at(-1).ev.at(-1).tie], [0, 1, undefined]);
  assert.deepEqual(t, was, 'and the tune is as it was');
  const s = T.newTune({ measures: 3 });
  fill(s, 'D4:48 E4:48 F#4:48 G4:48 A4:192');
  T.split(s, at(0, 2));
  assert.deepEqual([T.excerpt(s, 0, 0), T.excerpt(s, 1, 1)].map((x) => music(x).join(' | ')), Array(2).fill('D4:48 E4:48 | F#4:48 G4:48'));
});

/* ---- The page ---- */

const web = station();
/** What's on the page: each text of a kind, in order. */
const texts = (p, sel) => p.$$eval(sel, (l) => l.map((x) => x.textContent));
const names = (p) => texts(p, '.ns-paper .ns-name');
/** The colors of the notes' heads, but for black. */
const heads = (p) => p.$$eval('.ns-paper .vf-notehead path', (l) => l.map((x) => x.getAttribute('fill').toUpperCase()).filter((x) => x !== '#000000'));
const box = (p) => p.evaluate(() => { const i = document.querySelector('.ns-box input'); return i && [i.getAttribute('aria-label'), i.value]; });

test('fingers are typed one after another; a chord waits for all of its own; a click on one opens it', async () => {
  const p = await web.fresh();
  await type(p, 'D E F G Home i');
  assert.deepEqual(await box(p), ['Fingers', '']);
  await p.keyboard.type('01');
  // On the third note now. What isn't a finger doesn't go in, and says so.
  await p.keyboard.type('x');
  await p.keyboard.press('Space');
  assert.match(await p.locator('.ns-status').innerText(), /^x isn’t a finger/);
  await p.keyboard.press('Backspace');
  await p.keyboard.type('L2');
  await type(p, 'Space Escape');
  assert.deepEqual((await kept(p)).measures[0].ev.slice(0, 4).map((e) => e.fing), [['0'], ['1'], ['L2'], undefined]);
  await settled(p);
  const at = await p.$$eval('.ns-paper svg text', (l) => l.filter((x) => x.textContent === '1').map((x) => { const r = x.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }));
  await p.mouse.click(...at[0]);
  assert.deepEqual(await box(p), ['Fingers', '1']);
  await p.keyboard.type('3');
  assert.deepEqual(await box(p), ['Fingers', 'L2'], 'on to the next');
  // The last note's a chord: it waits for both, then there's nowhere to go on to.
  await type(p, 'Escape End ArrowLeft Shift+B Home i Space Space Space');
  await p.keyboard.type('1');
  assert.deepEqual(await box(p), ['Fingers', '1']);
  await p.keyboard.type('4');
  assert.equal(await box(p), null);
  assert.deepEqual((await kept(p)).measures[0].ev.slice(0, 4).map((e) => e.fing.join('')), ['0', '3', 'L2', '14']);
  await web.done(p);
});

test('View: names, one kind at a time, and colors go with the tune; how big it is stays with the device', async () => {
  const p = await web.fresh();
  await type(p, 'D F A D');
  await p.click('summary:text-is("View")');
  await p.click('button:text-is("A B C")');
  await settled(p);
  assert.deepEqual(await names(p), ['D', 'F♯', 'A', 'D']);
  await p.click('button:text-is("Do re mi")');
  await p.click('button:text-is("Colors")');
  await settled(p);
  assert.deepEqual([await names(p), await heads(p)], [['do', 'mi', 'so', 'do'], ['#F47B20', '#45B267', '#7F4FA3', '#F47B20']]);
  // They follow what's written, and one undo takes a change back.
  await type(p, 'Escape Home ArrowUp');
  await settled(p);
  assert.equal((await names(p))[0], 're');
  const tall = () => p.locator('.ns-paper .vf-notehead').first().evaluate((e) => Math.round(e.getBoundingClientRect().height * 10) / 10);
  const was = await tall();
  await p.click('summary:text-is("View")');
  await p.click('[aria-label="Bigger"]');
  await p.click('[aria-label="Bigger"]');
  await settled(p);
  assert.equal(Math.round(await tall() / was * 10), 13);
  const tune = await kept(p);
  assert.deepEqual([tune.names, tune.colors, 'size' in tune], ['solfa', true, false]);
  await p.reload();
  await p.waitForSelector('.ns[data-drawn]');
  await settled(p);
  assert.deepEqual([(await names(p))[1], Math.round(await tall() / was * 10)], ['mi', 13]);
  await p.click('summary:text-is("View")');
  await p.click('button:text-is("Do re mi")');
  await p.click('button:text-is("Colors")');
  await p.click('[aria-label="Size: 130%"]');
  await settled(p);
  assert.deepEqual([await names(p), await heads(p), await tall()], [[], [], was]);
  await web.done(p);
});

test('someone with the link has names and colors of their own; its copy to edit comes as it was sent', async () => {
  const p = await web.page(), tune = Object.assign(T.newTune({ title: 'Scale', key: 0, measures: 1 }), { names: 'abc' });
  fill(tune, 'C5:48 D5:48 E5:48 F5:48');
  await p.goto(`${web.mock.base}/notation/#t=${await pack(tune)}`);
  await p.waitForSelector('.ns-view .ns-name');
  assert.deepEqual(await names(p), ['C', 'D', 'E', 'F']);
  await p.click('summary:text-is("View")');
  await p.click('button:text-is("Du de")');
  await p.click('button:text-is("Colors")');
  await settled(p);
  assert.deepEqual([await names(p), (await heads(p)).length], [['du', 'du', 'du', 'du'], 4]);
  await p.click('button:text-is("Edit a copy")');
  await p.waitForSelector('.ns:not(.ns-view)[data-drawn]');
  await settled(p);
  assert.deepEqual([await names(p), await heads(p)], [['C', 'D', 'E', 'F'], []]);
  await web.done(p);
});

test('Print with the code: a code in the corner of the first page, over the music and clear of the title', async () => {
  const p = await web.fresh();
  await p.evaluate(() => { window.print = () => { window.printed = true; }; });
  await p.fill('.ns-title', 'The Long and Winding Reel of Old Uncle Somebody from Up the Road');
  await p.press('.ns-title', 'Enter');
  await type(p, 'D F A D');
  const paper = async () => {
    await p.waitForFunction(() => window.printed);
    return p.evaluate(() => {
      window.printed = false;
      const page = document.querySelector('.ns-print > div'), box = (e) => { const r = e.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; };
      const code = page.querySelector('svg svg'), title = [...page.querySelectorAll('text')].find((x) => x.textContent.startsWith('The Long'));
      return { codes: document.querySelectorAll('.ns-print svg svg').length, code: code && box(code), title: title && box(title), staff: box(page.querySelector('.staffline')), page: box(page) };
    });
  };
  await p.click('button:text-is("Print")');
  const plain = await paper();
  assert.equal(plain.codes, 0);
  await p.click('button:text-is("Share")');
  await p.click('button:text-is("Print with the code")');
  const { codes, code, title, staff, page } = await paper(), mm = (page.right - page.left) / 215.9;
  assert.equal(codes, 1);
  assert.ok(code.right - code.left > 19 * mm, 'big enough for a phone');
  assert.ok(title.left > code.right && title.right < page.right - 10 * mm, 'the title fits beside it');
  assert.ok(staff.top > code.bottom && staff.top < code.bottom + 30 * mm);
  assert.ok(title.right - title.left < plain.title.right - plain.title.left);
  // A tune with no title isn't given one.
  await p.click('.ns-share [aria-label="Close"]');
  await p.fill('.ns-title', '');
  await p.press('.ns-title', 'Enter');
  await p.click('button:text-is("Share")');
  await p.click('button:text-is("Print with the code")');
  const bare = await paper();
  assert.deepEqual([bare.codes, bare.title], [1, undefined]);
  assert.doesNotMatch((await texts(p, '.ns-print text')).join(' '), /Untitled/);
  await web.done(p);
});

test('a picture of the tune, or of the measures selected: names, colors and nothing else, to copy or save', async () => {
  const p = await web.page({ permissions: ['clipboard-read', 'clipboard-write'] });
  await p.goto(web.mock.base + '/studio/notation/');
  await p.click('button:text-is("New tune")');
  await p.waitForSelector('.ns[data-drawn]');
  await p.fill('.ns-title', 'Red Wing');
  await p.press('.ns-title', 'Enter');
  await type(p, '6 D 5 F A D F A D');
  await p.click('summary:text-is("View")');
  await p.click('button:text-is("Colors")');
  await type(p, 'Escape');
  /* How big the picture is, and which of the notes' colors are in it. */
  const look = () => p.evaluate(async () => {
    const img = document.querySelector('.ns-picture img');
    await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight }), g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data, seen = new Map();
    for (let i = 0; i < d.length; i += 4) { const k = (d[i] << 16 | d[i + 1] << 8 | d[i + 2]).toString(16).padStart(6, '0'); seen.set(k, (seen.get(k) || 0) + 1); }
    return { width: c.width, height: c.height, corner: d.slice(0, 4).join(), D: seen.get('f47b20') || 0, F: seen.get('45b267') || 0, A: seen.get('7f4fa3') || 0 };
  });
  await p.click('button:text-is("Share")');
  await p.click('.ns-share-by button:text-is("Picture")');
  await p.waitForSelector('.ns-picture img');
  const all = await look();
  assert.equal(all.corner, '255,255,255,255');
  assert.ok(all.width > 1200, 'sharp on a big screen');
  assert.ok(all.D > all.F && all.F > 100 && all.A > 100, JSON.stringify(all));
  await p.click('.ns-share-by button:text-is("Copy")');
  await p.waitForSelector('.ns-share-by button:text-is("Copied")');
  assert.deepEqual(await p.evaluate(async () => (await navigator.clipboard.read())[0].types), ['image/png']);
  const [file] = await Promise.all([p.waitForEvent('download'), p.click('.ns-share-by button:text-is("Download")')]);
  assert.equal(file.suggestedFilename(), 'Red Wing.png');
  await p.click('.ns-share [aria-label="Close"]');
  // The first measure of it: a half note D and quarters F and A.
  await type(p, 'Home Shift+ArrowRight Shift+ArrowRight');
  await p.click('button:text-is("Share")');
  await p.click('.ns-share-by button:text-is("Picture of what’s selected")');
  await p.waitForSelector('.ns-picture img');
  const some = await look();
  assert.ok(some.width < all.width * 0.7 && some.D < all.D / 2 && some.A > 100, JSON.stringify([some, all]));
  await web.done(p);
});
