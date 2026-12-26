/* Words as they're written, in Notation Station: how they're split, what's a verse and what's the chorus, the notes they go
   on, and the box they're typed and pasted into. All the verses here are made up. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import * as K from '../notation/marks.js';
import { fromABC } from '../notation/abc.js';
import { ready, shorter, syllables, tongue } from '../notation/syllables.js';
import { said, typeWord, underlay } from '../notation/underlay.js';
import { fill, station, type, kept, settled } from './notation-page.mjs';

const BUTTONS = 'Seven yellow buttons roll\nDown the stairs and out the door', PIGEONS = 'Seven muddy pigeons sang\nOn the wall behind the shed', HOME = 'Roll on, little ones,\nNever coming home';
const split = (text, lang) => text.split(' ').map((w) => syllables(w, lang).join('-')).join(' ');
const tune = (body, { time = '4/4', length = '1/4' } = {}) => fromABC(`X:1\nT:x\nM:${time}\nL:${length}\nK:C\n${body}`).tune;
/* What's under a line of music, verse by verse: '/Sev- en yel- low | but- tons roll', / where a line of them begins, . on a note with none. */
const under = (L) => Array.from({ length: K.verses(L) }, (_, r) => L.measures.slice(0, T.lastUsed(L) + 1).map((M) => M.ev.flatMap((e) => (T.isRest(e) ? [] : e.ly?.[r] ? [`${e.ly[r].nl ? '/' : ''}${e.ly[r].t.replace(/ /g, '~')}${e.ly[r].to || ''}`] : ['.'])).join(' ')).join(' | '));
const lay = (t, text, verse = 0, pos = { m: 0, i: 0 }) => { const did = underlay(t, pos, verse, text); return [did, under(t)]; };

test('an English word is split as it’s sung, by rules until what’s been learned is here', async () => {
  assert.equal(split('yellow buttons, mountain “Little” ROLLING hoped don’t o’er'), 'yel-low but-tons, moun-tain “Lit-tle” ROLL-ING hoped don’t o’er');
  await ready();
  assert.equal(split('yellow buttons, mountain “Little” ROLLING hoped don’t o’er'), 'yel-low but-tons, moun-tain “Lit-tle” ROLL-ING hoped don’t o’er');
  assert.equal(split('seven pigeons people every river wanted horses rhythm dulcimer ukulele banjo station wouldn’t idea hmm 42'),
    'sev-en pi-geons peo-ple ev-ery riv-er want-ed hors-es rhy-thm dul-ci-mer u-ku-le-le ban-jo sta-tion would-n’t i-de-a hmm 42');
  assert.deepEqual(['wandering', 'memory', 'flower', 'buttons'].map((w) => shorter(syllables(w)).map((x) => x.join('-')).join(', ')), ['wan-dering', 'mem-ory', 'flower', ''], 'sung with one fewer');
});

test('words from other languages are split by their own rules, and told by the small ones', () => {
  assert.deepEqual([split('mariposa pequeña caballo ciudad tía', 'es'), split('Schmetterling kleine Häuschen', 'de'), split('papillon petite fenêtre', 'fr'), split('farfalla chitarra giorno', 'it'), split('papilio stella', 'la')],
    ['ma-ri-po-sa pe-que-ña ca-ba-llo ciu-dad tí-a', 'Schmet-ter-ling klei-ne Häu-schen', 'pa-pil-lon pe-ti-te fe-nê-tre', 'far-fal-la chi-tar-ra gior-no', 'pa-pi-li-o stel-la']);
  assert.deepEqual(['the cat is on the wall', 'el gato y la luna en la casa', 'der Vogel ist auf dem Haus und singt', 'le chat est sur la table avec les oiseaux', 'il gatto è sul tetto con la luna', 'stella in nocte et non in die est'].map((x) => tongue(x.split(' '))), ['en', 'es', 'de', 'fr', 'it', 'la']);
  // A line that's nearly all of another is in that one.
  assert.deepEqual(said('The yellow buttons roll away\nLos botones y la luna que se van\nThe pigeons and the moon').verses.flatMap((x) => x.lines.map((l) => l[0].lang)), ['en', 'es', 'en']);
});

/* The verses as V1, V2 and C for a chorus, and how many syllables there are in each line; then a title it left out. */
function shape(text, called) {
  const { verses, title } = said(text, called), all = [...new Set(verses)];
  return verses.map((x) => `${x.chorus ? 'C' : 'V'}${all.indexOf(x) + 1} ${x.lines.map((l) => l.length).join('+')}`).join(', ') + (title && ` (${title})`);
}

test('a song is read as people write one down: verses, a chorus, what’s sung again, and what isn’t sung', async () => {
  await ready();
  const four = 'V1 7+7, C2 5+5, V3 7+7, C2 5+5';
  assert.equal(shape(`${BUTTONS}\n\n${HOME}\n\n${PIGEONS}\n\n${HOME}`), four, 'the chorus is what comes again');
  assert.equal(shape(`Buttons\n\n1. ${BUTTONS}\n\nChorus:\n${HOME}\n\n2. ${PIGEONS}\n\nChorus`, 'Buttons!'), four, 'its title, and numbers');
  assert.equal(shape(`[Verse 1]\r\n${BUTTONS}\r\n\r\n[Chorus]\r\n${HOME}\r\n\r\n[Verse 2]\r\n${PIGEONS}\r\n\r\n[Repeat Chorus]`), four);
  assert.equal(shape(`Verse 1\nC        G7\n${BUTTONS}\n\nRefrain (x2)\n${HOME}\n\nVerse 2\nC   F/A  G7sus4\n${PIGEONS}\n\n(Refrain)`), 'V1 7+7, C2 5+5, C2 5+5, V3 7+7, C2 5+5', 'chords over the words');
  assert.equal(shape('{title: Buttons}\n{soc}\n[C]Roll on, [F]little [C]ones,\nNever [G7]coming [C]home\n{eoc}\n\nSeven yellow buttons roll'), 'C1 5+5, V2 7', 'and in them');
  assert.equal(shape('1 Seven yellow buttons roll\nDown the stairs\n2 Seven muddy pigeons sang\nOn the wall'), 'V1 7+3, V2 7+3', 'no empty line between');
  assert.equal(shape([BUTTONS, HOME, PIGEONS].map((x) => x.replace('\n', '\n\n')).join('\n\n\n')), 'V1 7+7, V2 5+5, V3 7+7', 'one after every line');
  assert.equal(shape('Seven yellow buttons roll (x2)\nDown the stairs (3 times)\nHome 2x'), 'V1 7+7+3+3+3+1+1');
  assert.equal(shape('Seven yellow buttons roll / Down the stairs'), 'V1 7+3');
  assert.equal(shape('Seven yellow buttons roll down the stairs and out the door, never coming home again; seven muddy pigeons sang on the wall behind the shed.'), 'V1 14+7+14', 'a long line’s cut where it’s stopped at');
  assert.deepEqual([shape(''), shape('Chorus:'), shape('C G7 Am'), shape('A B C D E F G')], ['', '', '', 'V1 7'], 'nothing in it, or only chords; the alphabet isn’t');
  // Off the web: a title and who wrote it, tab, a chord chart, who sings, and where it’s from.
  assert.equal(shape(`Seven Buttons\nby Somebody Else\n\n${BUTTONS}\n\n${HOME}`), 'V1 7+7, V2 5+5 (Seven Buttons)');
  assert.equal(shape(`Seven Buttons\nTraditional, arranged by Nobody\nCapo 2\n\nIntro: G C D G\n\nV1:\n${BUTTONS}\n\nCh:\n${HOME}\n\nV2:\n${PIGEONS}\n\nCh.\n\n© 1901 Nobody\nhttps://example.com/buttons`), `${four} (Seven Buttons)`);
  assert.equal(shape(`| C  G | Am F |\ne|---0---2-|\nB|-1--3----|\n${BUTTONS}\n\nInstrumental: | C | G7 |\n\n[Repeat first verse]\n\n${PIGEONS}`), 'V1 7+7, V2 7+7');
  assert.equal(shape('Leader: Seven yellow buttons roll\nAll: Down the stairs and out the door'), 'V1 7+7');
  assert.equal(shape(`Verse One\n${BUTTONS}\n\nVerse II:\n${PIGEONS}\n\nChorus #1: ${HOME}`), 'V1 7+7, V2 7+7, C3 5+5');
  assert.equal(shape(`Roll away, roll away home\n\n${BUTTONS}\n\nRoll away, roll away home\n\n${PIGEONS}`), 'C1 7, V2 7+7, C1 7, V3 7+7', 'a line by itself that comes again isn’t a title');
  // Its own hyphens, where it has them.
  const parts = (text) => said(text).verses[0].lines[0].map((x) => x.t + (x.to || '') + '_'.repeat(x.hold)).join(' ');
  assert.equal(parts('Sev-en yel-low but-tons roll down the stair-way_ home__'), 'Sev- en yel- low but- tons roll down the stair- way_ home__');
  assert.equal(parts('Sev - en yel - low but - tons roll'), 'Sev- en yel- low but- tons roll');
  assert.equal(parts('Merry-go-round — and rub-a-dub!'), 'Mer- ry- go- round— and rub- a- dub!');
});

test('a verse goes under the notes, a line to a phrase; the next one under that, and the chorus once', async () => {
  await ready();
  const t = tune('CCEE|GGE2|FFDD|EEC2|G2E2|FFD2|EEDD|C4|]');
  assert.deepEqual(lay(t, `1. ${BUTTONS}\n\nChorus:\n${HOME}\n\n2. ${PIGEONS}\n\nChorus`), [{ to: null, verses: 4, left: 0, over: 0, title: '' }, [
    '/Sev- en yel- low | but- tons roll | /Down the stairs and | out the door | /Roll on, | lit- tle ones, | /Nev- er com- ing | home',
    '/Sev- en mud- dy | pi- geons sang | /On the wall be- | hind the shed | . . | . . . | . . . . | .']]);
  // With the chorus only given once, the verse after it still goes under the first.
  const u = tune('CCEE|GGE2|FFDD|EEC2|G2E2|FFD2|EEDD|C4|]');
  assert.deepEqual(lay(u, `${BUTTONS}\n\nChorus\n${HOME}\n\nVerse 2\n${PIGEONS}`)[1], under(t));
});

test('what’s held, what’s left out, and what comes round again', async () => {
  await ready();
  // Over a slur, unless some that are slurred have words of their own.
  assert.deepEqual(lay(tune('(CD)E(GF)|E2D2|(FG)A(GF)|E4|]'), 'Down by the river\nNine snails wait there')[1], ['/Down_ . by the_ . | riv- er | /Nine_ . snails wait_ . | there']);
  const own = tune('C(DE)F|G4|]');
  K.word(own, { m: 0, i: 2 }, 0, 'x');
  assert.deepEqual(lay(own, 'Down the stairs we go', 1)[1], ['. . x . | .', 'Down the stairs we | go']);
  // A verse with fewer syllables starts its lines where the others do; without the notes that lead in, if it has nothing for them.
  assert.deepEqual(lay(tune('CCEE|GGE2|FFDD|EEC2|]'), `${BUTTONS}\n\nSeven snails went by\nLate as they could be`)[1][1], '/Sev- en snails_ . | went_ . by | /Late_ . as_ . | they could be');
  assert.deepEqual(lay(tune('C|EEE|GGC|EEE|G2C|EEE|GFE|D3-|D2|]', { time: '3/4' }), 'The kettle was singing\nA song to the spoon\nAnd nobody listened at all\n\nButter was melting\nDown by the moon\nAnd nobody listened at all')[1], [
    '/The | ket- tle was | sing- ing /A | song to the | spoon /And | no- bod- y | lis- tened at | all | .',
    '. | /But- ter was | melt- ing_ . | /Down by the | moon /And | no- bod- y | lis- tened at | all | .']);
  // Through the endings, and back to the beginning, with an empty line between the verses or without.
  assert.deepEqual(lay(tune('|:CCEE|GGE2|FFDD|1EEC2:|2DDC2|]'), `${BUTTONS}\n\n${PIGEONS}`)[1], [
    '/Sev- en yel- low | but- tons roll | /Down the stairs and | out the door | . . .', '/Sev- en mud- dy | pi- geons sang | /On the wall be- | . . . | hind the shed']);
  assert.deepEqual(lay(tune('CCEE|GGE2|FFDD|EEC2|]'), `${BUTTONS}\n${PIGEONS}`)[1], ['/Sev- en yel- low | but- tons roll | /Down the stairs and | out the door', '/Sev- en mud- dy | pi- geons sang | /On the wall be- | hind the shed']);
  assert.deepEqual(lay(tune('CCEE|GGE2!fine!|FFDD|EEC2!D.C.alfine!|]'), `${BUTTONS}\nSeven muddy pigeons sang`)[1], ['/Sev- en yel- low | but- tons roll | /Down the stairs and | out the door', '/Sev- en mud- dy | pi- geons sang | . . . . | . . .']);
  // A verse that comes again is written again, where others are between.
  assert.deepEqual(lay(tune('CCEE|GGE2|]'), 'Seven yellow buttons roll\n\nSeven muddy pigeons sang\n\nSeven yellow buttons roll')[1], ['/Sev- en yel- low | but- tons roll', '/Sev- en mud- dy | pi- geons sang', '/Sev- en yel- low | but- tons roll']);
  // From any note, over whatever was there, and in a verse where the tune doesn't go.
  assert.deepEqual(lay(tune('CCEE|GGE2|FFDD|EEC2|]'), 'Down the stairs and\nout', 0, { m: 2, i: 0 }), [{ to: { m: 3, i: 1, verse: 0 }, verses: 1, left: 0, over: 0, title: '' }, ['. . . . | . . . | /Down the stairs and | /out_ . .']]);
  const old = tune('CCEE|GGE2|]');
  fill(old, 'C4:48 C4:48'); K.word(old, { m: 0, i: 0 }, 0, 'old'); K.word(old, { m: 0, i: 3 }, 0, 'words');
  assert.deepEqual(lay(old, 'Seven muddy pigeons sang')[1], ['Sev- en mud- dy | pi- geons sang']);
  assert.deepEqual(lay(tune('|:CCEE|GGE2|1FFDD|EEC2:|2GGFF|EDC2|]'), 'Down the stairs and out the door', 0, { m: 4, i: 0 })[1], ['. . . . | . . . | . . . . | . . . | Down the stairs and | out the door']);
});

test('verses that don’t say what they are go on through the tune, and round again; or back, when that’s how they fit', async () => {
  await ready();
  const SPOON = 'Granny lost a wooden spoon\nLooking for her other shoe', CAT = 'Nobody could find the cat\nSleeping in the garden hat', A = 'CCEE|GGE2|FFDD|EEC2|', B = 'GGAA|GGE2|FFEE|DDC2|', CHORUS = 'G2E2|FFD2|EEDD|C4|';
  /* Where the lines begin: each verse of the music, and the measures there. */
  const begin = (body, ...verses) => { const t = tune(body); assert.equal(underlay(t, { m: 0, i: 0 }, 0, verses.join('\n\n')).left, 0); return under(t).map((row) => row.split(' | ').flatMap((x, m) => (x.includes('/') ? [m + 1] : [])).join(' ')); };
  assert.deepEqual(begin(`${A}${B}]`, BUTTONS, PIGEONS), ['1 3 5 7']);
  assert.deepEqual(begin(`${A}${B}]`, BUTTONS, PIGEONS, SPOON, CAT), ['1 3 5 7', '1 3 5 7']);
  assert.deepEqual(begin(`${A}${A}${B}]`, BUTTONS, PIGEONS, SPOON), ['1 3 5 7 9 11']);
  assert.deepEqual(begin(`|:${A.slice(0, -1)}:|${B}]`, BUTTONS, PIGEONS, SPOON), ['1 3 5 7', '1 3']);
  // Past some music at the end that has no words; and not past the end of the tune for a verse as long as all of it.
  assert.deepEqual(begin(`${A}${B}CGCG|C4|]`, BUTTONS, PIGEONS, SPOON, CAT), ['1 3 5 7', '1 3 5 7']);
  assert.deepEqual(begin(`${A}${B}]`, `${BUTTONS}\n${PIGEONS}`, `${SPOON}\n${CAT}`), ['1 3 5 7', '1 3 5 7']);
  // The tune has a chorus: its words are only given once, or aren't there.
  assert.deepEqual(begin(`${A}${CHORUS}]`, BUTTONS, HOME, PIGEONS, SPOON), ['1 3 5 7', '1 3', '1 3']);
  assert.deepEqual(begin(`${A}G4|A4|G4|C4|]`, BUTTONS, PIGEONS, SPOON), ['1 3', '1 3', '1 3']);
});

test('when there isn’t room: two words on a note, or what fits, and how much didn’t', async () => {
  await ready();
  assert.deepEqual(lay(tune('CCEE|GGE2|]'), 'Seven yellow buttons rolled away'), [{ to: null, verses: 1, left: 0, over: 0, title: '' }, ['Seven~yel- low but- tons | rolled a- way']]);
  const verses = Array.from({ length: 9 }, (_, k) => `${k + 1}. Seven ${['yellow', 'purple', 'orange', 'silver', 'golden', 'little', 'muddy', 'tiny', 'happy'][k]} buttons roll`).join('\n');
  const [did, rows] = lay(tune('CCEE|GGE2|]'), verses);
  assert.deepEqual([did, rows.length, rows[7]], [{ to: null, verses: 8, left: 1, over: 0, title: '' }, 8, '/Sev- en ti- ny | but- tons roll']);
  assert.deepEqual([lay(tune('CCEE|GGE2|]'), BUTTONS, 7)].map(([x, r]) => [x.over, r[7]]), [[1, '/Sev- en yel- low | but- tons roll']], 'one line of two');
  assert.deepEqual(lay(tune('CCEE|GGE2|]'), 'Down the stairs and out the door of the little yellow house', 7), [{ to: { m: 0, i: 0, verse: 7 }, verses: 0, left: 1, over: 0, title: '' }, []]);
  assert.equal(underlay(tune('CCEE|]'), { m: 0, i: 0 }, 0, '♪ ...'), null);
});

test('a typed word goes a syllable to a note, as far as there’s room; one that’s moved takes those after it along', async () => {
  await ready();
  const at = (m, i) => ({ m, i }), t = tune('CCEE|GG(ED)|C4|]'), put = (pos, text, to, one) => { typeWord(t, pos, 0, text, to, one); return under(t)[0]; };
  assert.equal(put(at(0, 0), 'yellow'), 'yel- low . . | . . . . | .');
  assert.equal(put(at(0, 2), 'buttons'), 'yel- low but- tons | . . . . | .');
  assert.equal(put(at(1, 0), 'rolling'), 'yel- low but- tons | roll- ing . . | .');
  assert.equal(put(at(1, 2), 'down'), 'yel- low but- tons | roll- ing down_ . | .', 'held over what’s slurred');
  assert.equal(put(at(2, 0), 'mountains'), 'yel- low but- tons | roll- ing down_ . | mountains', 'no more notes');
  assert.equal(put(at(0, 2), 'pigeons'), 'yel- low pi- geons | roll- ing down_ . | mountains', 'over one that was there');
  assert.equal(put(at(0, 2), 'pie'), 'yel- low pie geons | roll- ing down_ . | mountains', 'one syllable of it, over the one there');
  assert.equal(put(at(0, 2), 'apple'), 'yel- low apple geons | roll- ing down_ . | mountains', 'not over another word');
  K.word(t, at(0, 3), 0, '');
  assert.equal(put(at(0, 2), 'apple'), 'yel- low ap- ple | roll- ing down_ . | mountains');
  assert.equal(put(at(0, 1), 'lowing'), 'yel- lowing ap- ple | roll- ing down_ . | mountains', 'the end of one that he’s splitting himself');
  assert.equal(put(at(0, 0), 'seven'), 'sev- en ap- ple | roll- ing down_ . | mountains');
  K.word(t, at(1, 0), 0, ''); K.word(t, at(1, 1), 0, '');
  assert.equal(put(at(1, 0), 'little', undefined, true), 'sev- en ap- ple | little . down_ . | mountains', 'one that he wants on one note');
  // A note along, with a hole left for it; and back.
  const move = (from, to) => { const is = K.moveWord(t, from, 0, to); return [is && `${is.m} ${is.i}`, under(t)[0]]; };
  assert.deepEqual(move(at(0, 2), at(0, 3)), ['0 3', 'sev- en_ . ap- | ple little down_ . | mountains'], 'the hole after it closes');
  assert.deepEqual(move(at(0, 3), at(0, 0)), ['0 2', 'sev- en ap- ple | little down_ . . | mountains'], 'as far as there’s room');
  assert.deepEqual(move(at(0, 0), at(0, 1)), ['0 1', '. sev- en ap- | ple little down_ . | mountains']);
  assert.deepEqual(move(at(2, 0), at(1, 3)), ['1 3', '. sev- en ap- | ple little down mountains | .']);
  assert.deepEqual([move(at(0, 0), at(0, 1))[0], move(at(0, 2), at(0, 1))[0]], [null, null], 'no word there, or a word in the way');
  // On another line of the music.
  const two = T.line({ ...tune('CCEE|GGE2|]') }, 0);
  assert.deepEqual(typeWord(two, at(0, 1), 2, 'pigeons').map((x) => [x.at, x.was]), [[at(0, 1), null], [at(0, 2), null]]);
});

/* ---- In the browser ---- */

const S = station(), { fresh, done } = S, box = '.ns-box input';
const learned = (p) => p.evaluate(() => import('/notation/syllables.js').then((m) => m.ready()));
const paste = (p, text) => p.evaluate((x) => { const d = new DataTransfer(); d.setData('text', x); document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }, text);
const words = async (p) => under(await kept(p));
/* Two lines of seven notes, and a chorus of two of five. */
const SONG = '5 d d f f a a 6 f 5 g g e e f f 6 d 6 a f 5 g g 6 e 5 f f e e 7 d';
/* The middle of a word, and of a note by its number from 0. */
const wordOn = async (p, text) => { await settled(p); const b = await p.locator('.ns-paper text', { hasText: new RegExp(`^${text}$`) }).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const noteOn = (p, k) => p.evaluate((i) => { const r = document.querySelectorAll('.ns-paper .vf-notehead')[i].getBoundingClientRect(); return r.x + r.width / 2; }, k);

test('words are typed as they’re written, or a whole song is pasted, from the start of the tune', async () => {
  const p = await fresh({ viewport: { width: 1280, height: 900 } });
  await learned(p);
  await type(p, `${SONG} Control+l`);
  assert.deepEqual([await p.getAttribute(box, 'placeholder'), await p.getAttribute('.ns', 'data-at')], ['Type or paste words', '8,0']);
  await p.keyboard.type('Seven yellow buttons ');
  assert.deepEqual([await p.inputValue(box), await p.getAttribute(box, 'placeholder'), await words(p)], ['', '', ['Sev- en yel- low | but- tons . | . . . . | . . . | . . | . . . | . . . . | .']]);
  // Backspace has it back on one note, where it stays; after anything else, it's to the note before.
  await type(p, 'Backspace');
  assert.deepEqual([await p.inputValue(box), await words(p)], ['buttons', ['Sev- en yel- low | . . . | . . . . | . . . | . . | . . . | . . . . | .']]);
  await p.keyboard.type(' roll ');
  assert.deepEqual(await words(p), ['Sev- en yel- low | buttons roll . | . . . . | . . . | . . | . . . | . . . . | .']);
  await type(p, 'Backspace');
  assert.equal(await p.inputValue(box), 'roll');
  await type(p, 'Escape Control+z Control+z Control+z Control+z Control+z Control+z');
  assert.deepEqual(await words(p), [], 'each is a thing to undo');
  // All of it at once, which is one.
  await type(p, 'Control+l');
  await paste(p, `A Song of Buttons\n\n1. ${BUTTONS}\n\nChorus:\n${HOME}\n\n2. ${PIGEONS}\n\nChorus`);
  await p.waitForFunction(() => !document.querySelector('.ns-box'));
  assert.deepEqual([await p.textContent('.ns-status'), await words(p)], ['Left out the title, “A Song of Buttons”', [
    '/Sev- en yel- low | but- tons roll | /Down the stairs and | out the door | /Roll on, | lit- tle ones, | /Nev- er com- ing | home',
    '/Sev- en mud- dy | pi- geons sang | /On the wall be- | hind the shed | . . | . . . | . . . . | .']]);
  await type(p, 'Control+z');
  assert.deepEqual(await words(p), []);
  // A line at a time: the box goes on to where the next begins, in a tune with no words yet or not.
  await type(p, 'Control+l');
  await paste(p, 'Seven yellow buttons roll');
  await p.waitForFunction(() => document.querySelector('.ns-box input')?.value === '' && !document.querySelector('.ns-box input').placeholder);
  await paste(p, 'Down the stairs and out the door');
  await p.waitForFunction(() => /door/.test(document.querySelector('.ns-paper').textContent));
  assert.deepEqual(await words(p), ['Sev- en yel- low | but- tons roll | Down the stairs and | out the door | . . | . . . | . . . . | .']);
  await paste(p, '♪ ♫');
  await p.waitForFunction(() => document.querySelector('.ns-status').textContent === 'There are no words in that');
  await done(p);
});

test('Lyrics at the end of the tune goes on with the words: from the start, where he left off, or with the next verse', async () => {
  const p = await fresh({ viewport: { width: 1280, height: 900 } }), at = async () => [await p.textContent('.ns-box [title^="Verse"]'), await p.inputValue(box)];
  await learned(p);
  await type(p, '5 d d f f a a 6 f Control+l');
  await p.keyboard.type('Seven yellow');
  await type(p, 'Enter Control+l');
  assert.deepEqual(await at(), ['1.', '']);
  await p.keyboard.type('buttons roll ');
  assert.equal(await p.locator(box).count(), 0, 'no more notes');
  await type(p, 'Control+l');
  assert.deepEqual(await at(), ['2.', '']);
  await p.keyboard.type('Seven muddy');
  // A word put right in the first verse doesn't lose the place in the second.
  await p.mouse.click(...await wordOn(p, 'roll'));
  await p.keyboard.type('rolled');
  await type(p, 'Enter Control+l');
  assert.deepEqual(await at(), ['2.', '']);
  await p.keyboard.type('pigeons sang ');
  assert.deepEqual(await words(p), ['Sev- en yel- low | but- tons rolled', 'Sev- en mud- dy | pi- geons sang']);
  // From a note that he's gone to, it's that one.
  await type(p, 'Home Control+l');
  assert.deepEqual(await at(), ['2.', 'Sev-']);
  await done(p);
});

test('a word goes along to another note, with Alt and an arrow or dragged there, and those after it too', async () => {
  const p = await fresh({ viewport: { width: 1280, height: 900 } });
  await learned(p);
  await type(p, '5 d d f f a a 6 f 5 g g 6 e Control+l');
  await p.keyboard.type('Seven snails went by');
  await type(p, 'ArrowLeft ArrowLeft ArrowLeft ArrowLeft');
  assert.equal(await p.inputValue(box), 'snails');
  await type(p, 'Alt+ArrowRight');
  assert.deepEqual([await p.inputValue(box), await words(p)], ['snails', ['Sev- en_ . snails | went by . | . . .']]);
  await type(p, 'Alt+ArrowLeft Alt+ArrowLeft');
  assert.deepEqual([await p.inputValue(box), await p.textContent('.ns-status'), await words(p)], ['snails', 'There’s no free note before it', ['Sev- en snails went | by . . | . . .']]);
  await type(p, 'Escape');
  // With the mouse: it's shown where it would go, and goes when it's let go.
  const drag = async (text, k) => { const [x, y] = await wordOn(p, text), to = await noteOn(p, k); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move((x + to) / 2, y); await p.mouse.move(to, y + 3); };
  await drag('went', 5);
  assert.deepEqual([await p.textContent('.ns-lifted'), await p.isVisible('.ns-lifted'), await words(p)], ['went', true, ['Sev- en snails went | by . . | . . .']]);
  const [there, note] = [await p.locator('.ns-lifted').boundingBox(), await noteOn(p, 5)];
  assert.ok(there.x < note && there.x + there.width > note, JSON.stringify([there, note]));
  await p.mouse.up();
  assert.deepEqual([await p.isVisible('.ns-lifted'), await p.locator(box).count(), await words(p)], [false, 0, ['Sev- en snails_ . | . went by | . . .']]);
  await drag('went', 0);
  await p.mouse.up();
  assert.deepEqual(await words(p), ['Sev- en snails went | by . . | . . .'], 'as far as there’s room');
  await type(p, 'Control+z Control+z');
  assert.deepEqual(await words(p), ['Sev- en snails went | by . . | . . .'], 'each is one thing to undo');
  // Pressed and let go, it opens.
  await p.mouse.click(...await wordOn(p, 'snails'));
  assert.equal(await p.inputValue(box), 'snails');
  await done(p);
});

test('on an iPad: a finger drags a word, and its keyboard’s whole words go in', async () => {
  const p = await fresh({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true }), cdp = await p.context().newCDPSession(p);
  await learned(p);
  await type(p, '5 d d f f a a 6 f 5 g g 6 e');
  await p.tap('[data-id="lyrics"]');
  // With a space after it, or before it when it follows another.
  for (const x of ['Seven ', 'snails', ' went', ' by']) await p.keyboard.insertText(x);
  await type(p, 'Enter');
  assert.deepEqual(await words(p), ['Sev- en snails went | by . . | . . .']);
  const [x, y] = await wordOn(p, 'went'), to = await noteOn(p, 6), touch = (type, ...at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at.length ? [{ x: at[0], y: at[1] }] : [] });
  await touch('touchStart', x, y);
  for (let k = 1; k <= 5; k++) await touch('touchMove', x + (to - x) * k / 5, y + k);
  assert.equal(await p.textContent('.ns-lifted'), 'went');
  await touch('touchEnd');
  assert.deepEqual([await words(p), await p.locator(box).count()], [['Sev- en snails_ . | . . went | by . .'], 0]);
  await p.touchscreen.tap(...await wordOn(p, 'snails'));
  assert.equal(await p.inputValue(box), 'snails_');
  await done(p);
});
