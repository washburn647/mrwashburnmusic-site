/* Notation Station's song sheets: a tune's words line by line, in verses and choruses, with the chords over them (notation/song.js);
   printed (print.js), and on the screen (songsheet.js), where each is lit as it's sung, a line can be looped and words covered up. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import * as K from '../notation/marks.js';
import { fromABC } from '../notation/abc.js';
import { fromMidi } from '../notation/midifile.js';
import { writeMidi, saying } from '../notation/smf.js';
import { performance as perform } from '../notation/perform.js';
import { song, singer, turnLine, hyphens } from '../notation/song.js';
import { pack, toText, fromText, split, forPlayer } from '../notation/link.js';
import { fill, sing, station, type, kept, settled, printed } from './notation-page.mjs';

const SUSANNA = `X:1
T:Oh, Susanna
C:Stephen Foster
M:2/4
L:1/8
K:G
GA|"G"Bdde|dBGA|BBAG|"D"A3G/A/|"G"Bdde|dBGA|"G"BB"D"AA|"G"G4||
w: I_ come from Al-a-ba-ma with my ban-jo on my knee, I'm_ going to Lou'-si-a-na, my_ true love for to see.
w: It_ rained all night the day I left, the wea-ther it was dry, The_ sun so hot I froze to death, Su-san-na, don't you cry.
"C"c2c2|eeze|"G"ddBG|"D"A3G/A/|"G"Bdde|dBGA|"G"BB"D"AA|"G"G4|]
w: Oh, Su-san-na, oh don't you cry for me, I've_ come from Al-a-ba-ma with my ban-jo on my knee.
`;
const ROW = `X:1
T:Row, Row, Row Your Boat
M:6/8
L:1/8
Q:3/8=120
K:C
C3C3|C2DE3|E2DE2F|G6|ccc GGG|EEE CCC|G2FE2D|C6|]
w: Row, row, row your boat, Gen-tly down the stream. Mer-ri-ly, mer-ri-ly, mer-ri-ly, mer-ri-ly, Life is but a dream.
`;
/* Words that are held where another verse has some, up to a chorus that has two endings and is only written once. */
const JINGLE = `X:1
T:Jingle Bells
M:4/4
L:1/4
K:G
D/|DBAG|D3D/D/|DBAG|E3E|EcBA|F3F|ddcA|B3D|DBAG|D3D|DBAG|E3E|EcBA|dddd|edcA|G2d2||
w: * Dash-ing through the snow in a one-horse o-pen sleigh,_ O'er the fields we go,_ laugh-ing all the way._ Bells on bob-tail ring,_ mak-ing spi-rits bright, what fun it is to ride and sing a sleigh-ing song to-night!_
w: A day or two a-go, I_ thought I'd take a ride, and soon Miss Fan-nie Bright was seat-ed by my side. The horse was lean and lank, mis-for-tune seemed his lot, he got in-to a drift-ed bank and then we got up-sot._
[P:Chorus]|:BBB2|BBB2|BdG>A|B4|cccc|cBBB/B/|1 BAAB|A2d2:|2 ddcA|G4|]
w: jin-gle bells, jin-gle bells, jin-gle all the way! Oh, what fun it is to ride in a one-horse o-pen sleigh! Hey! one-horse o-pen sleigh!
`;
const tuneOf = (abc) => fromABC(abc).tune;
/* A song as text: what each part's called and its verse's number, and its lines, with each chord before its syllable. */
const said = (tune, chords = false) => song(tune).parts.map((p) => `${[p.name, p.verse].filter(Boolean).join(' ')}: ${p.lines.map((l) => l.map((b) => `${chords && b.chord ? `[${b.chord}]` : ''}${b.t}${b.on ? (b.hyphen ? '-' : '') : ' '}`).join('').trim()).join(' / ')}`);
const VERSE = ['1: I come from Alabama / with my banjo on my knee, / I\'m going to Lou\'siana, / my true love for to see.', '2: It rained all night the day I left, / the weather it was dry, / The sun so hot I froze to death, / Susanna, don\'t you cry.'];
const CHORUS = 'Chorus: Oh, Susanna, / oh don\'t you cry for me, / I\'ve come from Alabama / with my banjo on my knee.';

test('a song’s words are found line by line, a verse and then the chorus each time, with each chord over what’s sung on it', () => {
  const tune = tuneOf(SUSANNA);
  assert.deepEqual(said(tune), [VERSE[0], CHORUS, VERSE[1], CHORUS]);
  assert.deepEqual(said(tune, true).slice(0, 2), ['1: I [G]come from Alabama / [G]with my banjo on my [D]knee, / I\'m [G]going to Lou\'siana, / [G]my true love [D]for to [G]see.',
    'Chorus: [C]Oh, Susanna, / oh [G]don\'t you cry for [D]me, / I\'ve [G]come from Alabama / [G]with my banjo [D]on my [G]knee.'], 'and a line begins with the one there is');
  // With no capitals and no commas to go by, it's the tune that says.
  for (const M of tune.measures) for (const e of M.ev) for (const w of e.ly || []) if (w) w.t = w.t.toLowerCase().replace(/[^\p{L}]/gu, '');
  assert.deepEqual(said(tune).map((x) => x.split(' / ').length), [4, 4, 4, 4]);
  assert.match(said(tune)[0], / \/ with my banjo on my knee \/ im going /);
  // It's all written out to be played as it's sung; and there's none without words.
  const { tune: out } = song(tuneOf(SUSANNA));
  assert.deepEqual([out.measures.length, T.cap(out, 16), T.cap(out, 17), out.measures[17].cont], [34, 48, 48, true], 'the pickup to the second verse is in the last measure of the first');
  assert.equal(singer(T.newTune()), null);
  assert.equal(song(T.newTune()), null);
});

test('verses go through the endings, a D.C. goes back to what was sung first, and what’s sung once is no chorus', () => {
  const round = tuneOf(`X:1
T:She'll Be Coming 'Round the Mountain
M:4/4
L:1/8
K:G
DE|:GGGG EDB,D|G6GA|BBBB BdBG|A6dc|BBBB AGGG|EEEE AGFE|DDDD BBAA|1G6 DE:|2G6||
w: She'll be com-in' 'round the moun-tain when she comes, she'll be com-in' 'round the moun-tain when she comes, she'll be com-in' 'round the moun-tain, she'll be com-in' 'round the moun-tain, she'll be com-in' 'round the moun-tain when she comes. She'll be
w: * * driv-in' six white hor-ses when she comes, she'll be driv-in' six white hor-ses when she comes, she'll be driv-in' six white hor-ses, she'll be driv-in' six white hor-ses, she'll be driv-in' six white hor-ses when she * * * comes.
`);
  const verse = (x, first) => `${first} be ${x} when she comes, / she'll be ${x} when she comes, / she'll be ${x}, / she'll be ${x}, / she'll be ${x} when she comes.`;
  assert.deepEqual(said(round), [`1: ${verse('comin\' \'round the mountain', 'She\'ll')}`, `2: ${verse('drivin\' six white horses', 'She\'ll')}`]);
  const back = tuneOf(`X:1
T:Twinkle
M:4/4
L:1/4
K:C
CCGG|AAG2|FFEE|DDC2!fine!|GGFF|EED2|GGFF|EED2!D.C.!|
w: Twin-kle, twin-kle, lit-tle star, How I won-der what you are! Up a-bove the world so high, Like a dia-mond in the sky,
`);
  assert.deepEqual(said(back).join(' ').replaceAll(': ', '').replaceAll(' / ', ' '), 'Twinkle, twinkle, little star, How I wonder what you are! Up above the world so high, Like a diamond in the sky, Twinkle, twinkle, little star, How I wonder what you are!');
  assert.ok(song(back).parts.every((p) => !p.verse && !p.chorus));
  // Each verse has the chorus after it, though its last word is held, and both times through that.
  const chorus = ['Chorus: jingle bells, jingle bells, / jingle all the way! / Oh, what fun it is to ride / in a one-horse open sleigh! Hey!', ': jingle bells, jingle bells, / jingle all the way! / Oh, what fun it is to ride / in a one-horse open sleigh!'];
  assert.deepEqual(said(tuneOf(JINGLE)), ['1: Dashing through the snow / in a one-horse open sleigh, / O\'er the fields we go, / laughing all the way. / Bells on bobtail ring, / making spirits bright, / what fun it is to ride and sing / a sleighing song tonight!', ...chorus,
    '2: A day or two ago, / I thought I\'d take a ride, / and soon Miss Fannie Bright / was seated by my side. / The horse was lean and lank, / misfortune seemed his lot, / he got into a drifted bank / and then we got upsot.', ...chorus]);
});

test('a word has only the hyphens it’s written with', () => {
  const say = (w) => { const parts = w.split('.'), has = hyphens(parts); return parts.map((x, k) => x + (has[k] ? '-' : '')).join(''); };
  for (const [w, is] of Object.entries({ 'moun.tain': 'mountain', 'one.horse': 'one-horse', 'E.I.E.I.O': 'E-I-E-I-O', 'knick.knack': 'knick-knack', 'fa.la.la': 'fa-la-la', 'rock.a.bye': 'rock-a-bye', 'rub.a.dub.dub': 'rub-a-dub-dub',
    'it.sy.bit.sy': 'itsy-bitsy', 'ho.key.po.key': 'hokey-pokey', 'a.hunt.ing': 'a-hunting', 'a.maz.ing': 'amazing', 'a.wak.en.ing': 'awakening', 'for.ty.nine': 'forty-nine', 'sev.en.ty': 'seventy', 'chick.a.dee': 'chickadee',
    'ba.na.na': 'banana', 'ma.ma': 'mama', 'mi.se.re.re': 'miserere', 'Glo.o.o.ri.a': 'Glo-o-o-ri-a', 'Hal.le.lu.jah': 'Hallelujah' })) assert.equal(say(w), is);
});

test('he can say where a line starts, in every verse with a word there; and a link keeps it', async () => {
  const tune = tuneOf(SUSANNA), at = (text, part = 0) => song(tune).parts[part].lines.flat().find((b) => b.t === text);
  // The start of a line joins it to the one before, and any other word starts one.
  turnLine(tune, at('with'));
  assert.match(said(tune)[0], /^1: I come from Alabama with my banjo on my knee, \/ I'm going/);
  assert.deepEqual(said(tune).slice(1), [CHORUS, VERSE[1], CHORUS]);
  turnLine(tune, at('love'));
  assert.match(said(tune)[0], / \/ my true \/ love for to see\.$/);
  assert.equal(said(tune)[2], VERSE[1], 'where it’s the end of a word in the second');
  turnLine(tune, at('love'));
  turnLine(tune, at('for'));
  assert.match(said(tune)[0], / \/ my true love \/ for to see\.$/);
  assert.match(said(tune)[2], / \/ Susanna, \/ don't you cry\.$/);
  turnLine(tune, at('don\'t', 1));
  assert.match(said(tune)[1], /^Chorus: Oh, Susanna, \/ oh \/ don't you cry for me,/);
  assert.equal(said(tune)[3], said(tune)[1]);
  const back = fromText(toText(tune));
  assert.deepEqual(back.measures, tune.measures);
  assert.deepEqual(said(back), said(tune));
  // Only in his own verse, if that's what he says.
  turnLine(tune, at('don\'t', 2), true);
  assert.match(said(tune)[0], / \/ my true love \/ for to see\.$/);
  assert.match(said(tune)[2], / \/ Susanna, don't you cry\.$/);
  // A word that's typed again there still starts one; and one nobody has said anything of says nothing in the link.
  const [m, i] = at('for').of.split(' ').map(Number);
  K.word(tune, { m, i }, 0, 'just');
  assert.match(said(tune)[0], / \/ just to see\.$/);
  assert.ok(!('b' in JSON.parse(toText(tuneOf(SUSANNA))).l[0]));
  const x = JSON.parse(toText(tune));
  for (const b of ['7', ['x'], [0], ['0'], ['5 999 5'], Array(9).fill('')]) assert.throws(() => fromText(JSON.stringify({ ...x, l: [{ ...x.l[0], b }] })), undefined, JSON.stringify(b));
});

test('some of a song has only the words there are in it', () => {
  // From “knee,” on to the first of “Susanna”, and then the second verse there.
  assert.deepEqual(said(T.excerpt(tuneOf(SUSANNA), 4, 9)), ['1: knee, I\'m going to Lou\'siana, / my true love for to see.', ': Oh, Su', '2: dry, / The sun so hot I froze to death, / Susanna, don\'t you cry.', ': Oh, Su']);
});

test('words that are pasted in lines stay in them', () => {
  const tune = T.newTune({ measures: 4 });
  fill(tune, Array(16).fill('D5:48').join(' '));
  assert.equal(sing(tune, { m: 0, i: 0 }, 0, 'Hot cross\nbuns, one a\r\n\r\npen-ny two a pen-ny\nhot cross buns, and more'), null, 'as many as there are notes');
  assert.deepEqual(said(tune), [': Hot cross / buns, one a / penny two a penny / hot cross buns, and more']);
  const plain = T.newTune({ measures: 4 });
  fill(plain, Array(16).fill('D5:48').join(' '));
  assert.deepEqual(sing(plain, { m: 0, i: 0 }, 0, 'Hot cross buns'), { m: 0, i: 3 });
  assert.ok(plain.measures[0].ev.every((e) => !e.ly?.[0]?.nl));
});

test('a karaoke file says where its lines start', () => {
  const words = ['\\Row, ', 'row, ', 'row ', 'your ', 'boat, ', '/Gen', 'tly ', 'down ', 'the ', 'stream.'], file = (list) => fromMidi(writeMidi(96, [list.flatMap((text, k) => [[k * 96, saying(0x05, text)], [k * 96, [0x90, 60 + k % 5, 80]], [k * 96 + 90, [0x80, 60 + k % 5, 0]]])])).tune;
  assert.deepEqual(said(file(words)), [': Row, row, row your boat, / Gently down the stream.']);
  assert.deepEqual(said(file(['One ', 'two\r', 'three ', 'four'])), [': One two / three four']);
});

test('it’s played from any word, and a line that starts before the barline goes round in time', () => {
  const { tune } = song(tuneOf(SUSANNA)), times = (x) => x.steps.map((s) => `${s.m}.${s.at}@${Math.round(s.t * 100) / 100}`).join(' '), own = (x) => x.notes.filter((y) => y.v !== undefined);
  // "I'm going to Lou'siana," from its sixteenths before the barline to the ones before the next line: two measures.
  const line = [{ m: 4, at: 72 }, { m: 6, at: 72 }], it = perform(tune, line[0], null, line);
  assert.equal(it.length, 4);
  assert.equal(times(it), '4.72@0 4.84@0.25 5.0@0.5 5.24@1 5.48@1.5 5.72@2 6.0@2.5 6.24@3 6.48@3.5');
  assert.deepEqual(it.beats.map((b) => [b.t, b.strong]), [[0.5, true], [1.5, false], [2.5, true], [3.5, false]]);
  assert.equal(it.chords[0].name, 'D', 'with the chord there already is');
  assert.ok(it.notes.every((x) => x.t >= 0 && x.t + x.dur <= it.length + 1e-6), 'and nothing goes on past it');
  // The next line can begin before it's time to go round: that isn't sung, but the chords go on.
  const first = perform(tune, { m: 9, at: 0 }, null, [{ m: 9, at: 0 }, { m: 13, at: 0 }, { m: 12, at: 72 }]);
  assert.equal(first.length, 8);
  assert.ok(own(first).every((x) => x.t < 7.5) && first.notes.some((x) => x.v === undefined && x.t >= 7.5));
  // From a word on, to the end of it all; and a round has every voice from its measure on.
  const all = perform(tune), from = perform(tune, { m: 1, at: 24 });
  assert.equal(own(from).length, own(all).length - 3);
  assert.equal(from.length, all.length - 1.5);
  const round = { ...song(tuneOf(ROW)).tune, round: { n: 2, by: 2, times: 1 } };
  assert.deepEqual(perform(round, { m: 2, at: 48 }), perform(round, 2));
});

/* ---- In Chromium ---- */

const at = station();
const shared = async (tune, more = '', opts = { viewport: { width: 1100, height: 760 } }) => {
  const p = await at.page(opts);
  await p.goto(`${at.mock.base}/notation/#t=${await pack(tune)}${more}`);
  await p.waitForSelector('.ns-view[data-drawn]');
  await settled(p);
  return p;
};
/* The lines there are to read on a sheet of words, in the element that has it. */
const read = (p, where) => p.evaluate((where) => [...document.querySelectorAll(`${where} g`)].map((g) => [...g.querySelectorAll('[data-of]')].map((x) => x.firstChild.data).join(' ')).filter(Boolean), where);
const LINES = [VERSE[0], CHORUS, VERSE[1], CHORUS].flatMap((x) => x.replace(/^\w+: /, '').split(' / '));
/* What the light is on. */
const lit = (p, light = '.ns-now') => p.evaluate((light) => {
  const el = [...document.querySelectorAll(light)].findLast((x) => !x.hidden);
  if (!el) return null;
  const b = el.getBoundingClientRect(), word = [...document.querySelectorAll('.ns-words [data-of]')].find((x) => { const r = x.getBoundingClientRect(); return r.left < b.right - 5 && r.right > b.left + 5 && r.top < b.bottom - 5 && r.bottom > b.top + 5; });
  return word?.textContent;
}, light);

test('a file keeps where he’s said a line starts, as karaoke programs do', async () => {
  const tune = tuneOf(SUSANNA), p = await shared(tune);
  turnLine(tune, song(tune).parts[0].lines[1][0]);
  const back = await p.evaluate(async (tune) => {
    const { toXML } = await import('/notation/xml.js'), { fromXML } = await import('/notation/read.js'), xml = toXML(tune), got = fromXML(new DOMParser().parseFromString(xml, 'application/xml'));
    return { xml, words: got.tune.measures.flatMap((M) => M.ev.map((e) => e.ly || null)), lost: got.lost, again: toXML(got.tune) === xml };
  }, tune);
  assert.deepEqual(back.words, tune.measures.flatMap((M) => M.ev.map((e) => e.ly || null)));
  assert.deepEqual([back.lost, back.again], [[], true]);
  assert.match(back.xml, /<text>knee,<\/text><end-line\/><\/lyric>/);
  await at.done(p);
});

test('a song sheet is printed: a chorus once, in its place each time; and a word that’s pressed starts a line, till Undo', async () => {
  const p = await at.fresh();
  await p.evaluate(async (tune) => { const s = await import('/notation/store.js'); await s.put({ ...(await s.get(location.hash.slice(1))), tune }); location.reload(); }, tuneOf(SUSANNA));
  await p.waitForSelector('.ns[data-drawn]');
  await settled(p);
  const sheet = () => read(p, '.ns-pages'), pages = () => p.locator('.ns-pages > svg').count();
  await p.click('.ns-head button:text-is("Print")');
  await p.click('.ns-printing button:text-is("Song sheet")');
  await p.waitForFunction(() => document.querySelector('.ns-pages:not(.wait) [data-of]'));
  assert.deepEqual(await sheet(), LINES.slice(0, 12));
  assert.deepEqual(await p.$$eval('.ns-pages .name, .ns-pages .number', (list) => list.map((x) => x.textContent)), ['1.', 'Chorus', '2.', 'Chorus']);
  assert.equal(await pages(), 1);
  // Each chord begins where its word does.
  assert.equal(await p.evaluate(() => {
    const x = (el) => el.getBoundingClientRect().left, g = [...document.querySelectorAll('.ns-pages g')][3], word = [...g.querySelectorAll('[data-of]')].find((w) => w.firstChild.data.startsWith('for')), chords = [...g.querySelectorAll('.chord')];
    return chords.map((c) => c.textContent).join(' ') + ' ' + chords.some((c) => Math.abs(x(c) - x(word)) < 1.5);
  }), 'G D G true');
  // What there is to choose: the chords, how big, and a code that opens the words.
  await p.selectOption('.ns-printing select[aria-label="Chords"]', 'first');
  await p.waitForFunction(() => document.querySelectorAll('.ns-pages:not(.wait) .chord').length === 14);
  await p.selectOption('.ns-printing select[aria-label="Chords"]', 'none');
  await p.waitForFunction(() => document.querySelector('.ns-pages:not(.wait) [data-of]') && !document.querySelector('.ns-pages .chord'));
  assert.deepEqual(await sheet(), LINES.slice(0, 12));
  await p.selectOption('.ns-printing select[aria-label="Chords"]', 'all');
  await p.selectOption('.ns-printing select[aria-label="Size"]', '1.35');
  await p.waitForFunction(() => parseFloat(document.querySelector('.ns-pages:not(.wait) [data-of]')?.getAttribute('font-size')) === 1.35 * 22);
  await p.selectOption('.ns-printing select[aria-label="Size"]', '');
  await p.click('.ns-printing button:text-is("QR code")');
  await p.waitForFunction(() => document.querySelector('.ns-pages:not(.wait) svg svg path'));
  assert.ok(await p.evaluate(async (tune) => {
    const { qrCode, linkTo } = await import('/notation/share.js');
    return document.querySelector('.ns-pages svg svg path').getAttribute('d') === (await qrCode(`${await linkTo(tune)}&song=1`)).querySelector('path').getAttribute('d');
  }, tuneOf(SUSANNA)));
  // A word that's pressed.
  await p.click('.ns-pages [data-of]:text("banjo")');
  await p.waitForFunction(() => [...document.querySelectorAll('.ns-pages:not(.wait) g')].some((g) => g.querySelector('[data-of]')?.firstChild.data === 'banjo'));
  assert.deepEqual((await sheet()).slice(0, 3), ['I come from Alabama', 'with my', 'banjo on my knee,']);
  assert.equal(await printed(p, () => {}, () => {}), 'Oh, Susanna');
  assert.deepEqual((await read(p, '.ns-print')).slice(1, 3), ['with my', 'banjo on my knee,']);
  await p.keyboard.press('Escape');
  await p.waitForSelector('.ns-printing', { state: 'detached' });
  assert.ok((await kept(p)).measures[2].ev.some((e) => e.ly?.[0]?.nl));
  await p.keyboard.press('Control+z');
  assert.ok((await kept(p)).measures.every((M) => M.ev.every((e) => !e.ly?.some((w) => w?.nl))));
  await at.done(p);
});

test('a shared song has its words to read, each lit as it’s sung, from any of them; and a line of them goes round', async () => {
  const p = await shared(tuneOf(SUSANNA)), words = () => read(p, '.ns-words'), word = (text, k = 0) => p.locator('.ns-words [data-of]').filter({ hasText: new RegExp(`^${text}$`) }).nth(k);
  const press = async (text, k) => { const b = await word(text, k).boundingBox(); await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
  assert.equal(await p.locator('.ns-words').isVisible(), false);
  await p.click('.ns-tools button:text-is("Words")');
  await p.waitForSelector('.ns-words svg');
  assert.deepEqual(await words(), LINES, 'all of it, as it’s sung');
  assert.equal(await p.locator('.ns-paper:not([hidden])').count(), 1);
  assert.match(await p.evaluate(() => location.hash), /&song=1$/);
  // From a word: it's lit first, and the ones after it in turn.
  await press('cry');
  await p.waitForFunction(() => !document.querySelector('.ns-now').hidden);
  assert.equal(await lit(p), 'cry');
  await p.waitForFunction(() => { const b = document.querySelector('.ns-now').getBoundingClientRect(), w = [...document.querySelectorAll('.ns-words [data-of]')].filter((x) => x.textContent === 'me,')[0].getBoundingClientRect(); return b.left < w.right && b.right > w.left && b.top < w.bottom && b.bottom > w.top; });
  await p.click('.ns-play');
  // With Loop on, the line that's pressed, with a box round it; and a handle takes it on to the next.
  await p.click('.ns-tools button:text-is("Loop")');
  await press('going');
  await p.waitForFunction(() => !document.querySelector('.ns-now').hidden);
  assert.equal(await lit(p), 'I\'m');
  const boxes = () => p.$$eval('.ns-marks:not(.ns-found) div', (list) => list.length);
  assert.equal(await boxes(), 1);
  assert.ok(await p.evaluate(() => { const b = document.querySelector('.ns-marks:not(.ns-found) div').getBoundingClientRect(); return [...document.querySelectorAll('.ns-words g')][2].querySelectorAll('text').length > 3 && [...[...document.querySelectorAll('.ns-words g')][2].querySelectorAll('text')].every((x) => { const r = x.getBoundingClientRect(); return r.left >= b.left && r.right <= b.right && r.top > b.top - 6 && r.bottom < b.bottom + 6; }); }));
  await p.click('.ns-play');
  await p.locator('.ns-grip').nth(1).focus();
  await p.keyboard.press('ArrowRight');
  assert.equal(await boxes(), 2);
  await p.keyboard.press('ArrowLeft');
  await p.keyboard.press('ArrowLeft');
  assert.equal(await boxes(), 1, 'and no further back than one');
  // An MP3 is of that line and no more: two measures, with a metronome's 100 to the minute, and the last of the sound.
  await p.click('.ns-tools summary:text-is("Sound")');
  await p.click('button:text-is("Save as MP3")');
  await p.waitForSelector('.ns-heard audio');
  const secs = await p.$eval('.ns-heard audio', async (a) => { if (!a.duration) await new Promise((r) => { a.onloadedmetadata = r; }); return a.duration; });
  assert.ok(secs > 2 && secs < 3.5, `${secs} seconds`);
  await p.keyboard.press('Escape');
  // The chords can go, and they stay gone; and then it's the music again.
  await p.click('.ns-tools summary:text-is("View")');
  assert.deepEqual(await p.$$eval('.ns-look > :not([hidden])', (list) => list.map((x) => x.textContent.slice(0, 15))), ['Chords', 'I IV V', '1 4 5', 'No chord shapes', '−100%+']);
  await p.click('.ns-look button:text-is("Chords")');
  await p.waitForFunction(() => !document.querySelector('.ns-words .chord'));
  await p.reload();
  await p.waitForSelector('.ns-words svg');
  assert.equal(await p.locator('.ns-words .chord').count(), 0);
  assert.deepEqual(await words(), LINES);
  await p.click('.ns-tools button:text-is("Words")');
  await p.waitForSelector('.ns-paper .vf-stavenote');
  assert.equal(await p.locator('.ns-words').isVisible(), false);
  assert.doesNotMatch(await p.evaluate(() => location.hash), /&song/);
  await at.done(p);
});

test('on the big screen it’s a verse at a time, and one more word of each line is covered each time', async () => {
  const p = await shared(tuneOf(SUSANNA), '&song=1', { viewport: { width: 1280, height: 720 } }), stage = '.ns-stage .ns';
  await p.click('button:text-is("Present")');
  await p.waitForSelector(`${stage}[data-drawn]`);
  const still = async () => { for (let was = null; ;) { const now = await p.getAttribute(stage, 'data-drawn'); if (now === was) return; was = now; await p.waitForTimeout(200); } };
  await still();
  /* The lines that are there to read. */
  const seen = () => p.evaluate(() => { const low = document.querySelector('.ns-stage .ns-foot').getBoundingClientRect().top; return [...document.querySelectorAll('.ns-stage .ns-words g')].flatMap((g) => { const r = g.getBoundingClientRect(), text = [...g.querySelectorAll('[data-of]')].map((x) => x.textContent).join(' '); return text && r.top >= 0 && r.bottom <= low && g.style.opacity !== '0' ? [text] : []; }); });
  assert.deepEqual(await seen(), LINES.slice(0, 4));
  assert.ok(await p.evaluate(() => parseFloat(document.querySelector('.ns-stage .ns-words [data-of]').getAttribute('font-size'))) > 45, 'big enough to read across a room');
  for (const part of [1, 2, 3]) { await p.keyboard.press('PageDown'); await p.waitForTimeout(30); assert.deepEqual(await seen(), LINES.slice(4 * part, 4 * part + 4)); }
  for (let k = 0; k < 3; k++) await p.keyboard.press('PageUp');
  // Covered: one in each line, then another; all of them; and a clicker shows them a line at a time.
  const covered = () => p.locator('.ns-stage .ns-covers div').count(), press = (name) => p.click(`.ns-stage button:text-is("${name}")`), all = LINES.join(' ').split(' ').length;
  await press('Cover');
  await press('One more');
  assert.equal(await covered(), 16);
  await press('One more');
  assert.equal(await covered(), 32);
  await press('All');
  assert.equal(await covered(), all);
  await p.keyboard.press('ArrowRight');
  assert.equal(await covered(), all - 4, 'I come from Alabama');
  await p.keyboard.press('ArrowLeft');
  assert.equal(await covered(), all);
  // The one that's being sung shows which it is.
  await p.keyboard.press('p');
  await p.waitForSelector('.ns-stage .ns-covers .on');
  await p.keyboard.press('Escape');
  await press('None');
  const b = await p.locator('.ns-stage [data-of]').filter({ hasText: /^banjo$/ }).first().boundingBox();
  await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  assert.equal(await covered(), 1);
  assert.ok(await p.evaluate(({ x, y, width, height }) => { const r = document.querySelector('.ns-stage .ns-covers div').getBoundingClientRect(); return r.left <= x && r.right >= x + width && Math.abs(r.top + r.height / 2 - y - height / 2) < 12; }, b));
  await at.done(p);
});

test('a round lights a word for each voice, and Wait for me waits at each', async () => {
  const p = await shared({ ...tuneOf(ROW), tempo: 200, round: { n: 4, by: 2, times: 2 } }, '&song=1');
  await p.click('.ns-play');
  await p.waitForFunction(() => [...document.querySelectorAll('.ns-now, .ns-voice')].filter((x) => !x.hidden).length === 4);
  const tops = await p.$$eval('.ns-now, .ns-voice', (list) => list.map((x) => Math.round(x.getBoundingClientRect().top)));
  assert.equal(new Set(tops).size, 4, 'each on its own line');
  await p.click('.ns-play');
  await p.click('.ns-tools button:text-is("Play along")');
  await p.click('.ns-along button:text-is("Wait for me")');
  assert.equal(await lit(p), 'Row,');
  await type(p, 'c c');
  await p.waitForTimeout(50);
  assert.equal(await lit(p), 'row');
  await at.done(p);
});

test('what a link says is only that it opens on the words', () => {
  assert.equal(forPlayer({ v: '', is: '', song: true }), '&song=1');
  assert.deepEqual(split('abc&song=1'), ['abc', { v: '', is: '', song: true }]);
  assert.deepEqual(split('abc&for=flute')[1], { v: '', is: 'flute' });
});
