/* Notation Station's chord shapes (notation/chords.js): the usual ones, tunings, capos and slash chords,
   and what they sound, in Node; then in Chromium the row over the music: lit as it plays, played by a
   tap, picked and typed; a reader's own; and on paper, in a picture and in a file. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import * as C from '../notation/chords.js';
import * as Tab from '../notation/tab.js';
import * as S from '../notation/staves.js';
import { performance as perform } from '../notation/perform.js';
import { pack, toText, fromText } from '../notation/link.js';
import { toXML } from '../notation/xml.js';
import { station, type, kept, fill } from './notation-page.mjs';

const first = (on, names) => names.split(' ').map((name) => C.ways(on, name)[0]).join(' ');
/** A tune of whole notes, or half notes under two chords: 'D G Em/A7 D'. */
function song(chords, more = {}) {
  const t = T.newTune({ title: 'Angeline', key: 2, measures: 1, tempo: 240 });
  chords.split(' ').forEach((bar, m) => {
    fill(t, 'D5:192', { m, i: 0 });
    bar.split('/').forEach((name, k) => T.setChord(t, { m, t: k * 96 }, name.replace('|', '/')));
  });
  t.measures.length = chords.split(' ').length;
  return Object.assign(t, more);
}

test('the usual shape comes first, in the tuning there is, from the capo up, and over the note under a slash', () => {
  assert.equal(first({ is: 'guitar' }, 'G C D A E Am Em Dm F Bm B Bb Gm C#m A7 B7 Fmaj7 Asus4'), '320003 x32010 xx0232 x02220 022100 x02210 022000 xx0231 133211 x24432 x24442 x13331 355333 x46654 x02020 x21202 xx3210 x02230');
  assert.equal(first({ is: 'guitar' }, 'D/F# G/B C/G Am/G Em/D C/B'), '200232 x20003 332010 302210 xx0000 x22010');
  assert.equal(first({ is: 'guitar' }, 'E5 A5 D5 G5'), '022xxx x022xx xx023x 355xxx');
  assert.equal(first({ is: 'guitar', capo: 2 }, 'A D E F#m E/G#'), '320003 x32010 xx0232 022000 200232', 'as G, C, D, Em and D/F# are without it');
  assert.equal(first({ is: 'guitar', tuning: 'dropd' }, 'D A'), '000232 x02220');
  assert.equal(first({ is: 'ukulele' }, 'C F G Am D Em E7'), '0003 2010 0232 2000 2220 0432 1202');
  assert.equal(first({ is: 'ukulele', tuning: 'baritone' }, 'G C D7'), '0003 2010 0212', 'a guitar’s top four strings');
  assert.equal(first({ is: 'banjo' }, 'G C D7 Em'), '0000 2012 0214 2002');
  assert.equal(first({ is: 'banjo', tuning: 'doublec', capo: 2 }, 'D'), '0002');
  assert.equal(first({ is: 'mandolin' }, 'G C D A E Em'), '0023 0230 2002 2240 1220 0220');
  // On a piano, the notes as they are, or with what's under the slash the lowest.
  assert.deepEqual([C.keysOf({ is: 'piano' }, 'C'), C.keysOf({ is: 'piano' }, 'C', '1'), C.keysOf({ is: 'piano' }, 'D/F#'), C.keysOf({ is: 'piano' }, 'C/B')], [[60, 64, 67], [64, 67, 72], [66, 69, 74], [59, 60, 64, 67]]);
});

test('every shape sounds its chord and nothing else, on every instrument in every tuning', () => {
  let tried = 0;
  for (const is of Object.keys(C.HANDS)) {
    for (const tuning of is === 'piano' ? [undefined] : Object.keys(Tab.TABS[is].tunings)) {
      for (const root of ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']) {
        for (const [, [q], notes] of T.KINDS) {
          const on = { is, ...(tuning ? { tuning } : {}), ...(root === 'A' && is !== 'piano' ? { capo: 2 } : {}) }, pc = T.pcOf(T.chordOf(root + q).root), its = notes.map((x) => (pc + x) % 12);
          for (const shape of C.ways(on, root + q)) {
            const keys = C.keysOf(on, root + q, shape), heard = new Set(keys.map((k) => k % 12)), say = JSON.stringify([on, root + q, shape]);
            assert.ok([...heard].every((k) => its.includes(k)), say);
            assert.ok(its.every((k) => heard.has(k) || (its.length > 3 && k === (pc + 7) % 12)), say);
            if (is === 'guitar') assert.equal(keys[0] % 12, pc, say);
            tried++;
          }
        }
      }
      // Chords in ordinary use all have one.
      for (const name of 'C D E F G A B Bb Eb Am Bm Cm Dm Em Fm Gm F#m C7 D7 E7 G7 A7 B7'.split(' ')) assert.ok(C.ways({ is, tuning }, name).length, `${is} ${tuning} ${name}`);
    }
  }
  assert.ok(tried > 10000, String(tried));
});

test('a shape as people type it, one he picked, and the words a link and a file keep them in', () => {
  const guitar = { is: 'guitar' };
  assert.deepEqual(['x32010', ' X32010 ', 'x 3 2 0 1 0', '10-12-12-11-10-10', '10 12 12 11 10 10', 'xxx003', '33', 'xxxxxx', '32000y', '3 2 0 0 0 25', ''].map((x) => C.readShape(guitar, x)),
    ['x32010', 'x32010', 'x32010', '10-12-12-11-10-10', '10-12-12-11-10-10', 'xxx003', null, null, null, null, null]);
  assert.deepEqual(['0000', '00000', '000'].map((x) => C.readShape({ is: 'banjo' }, x)), ['0000', '0000', null], 'with a banjo’s fifth string or without');
  const t = song('G C D G', { shapes: { is: 'guitar', capo: 2 } });
  C.pickShape(t, 'G', 'xxx003');
  C.pickShape(t, 'C', 'x32013');
  assert.deepEqual([C.shapeOf(t.shapes, 'G'), t.shapes], ['xxx003', { is: 'guitar', capo: 2, own: { G: 'xxx003', C: 'x32013' } }]);
  // The usual one is no choice of his.
  C.pickShape(t, 'C', C.ways(t.shapes, 'C')[0]);
  assert.deepEqual(t.shapes.own, { G: 'xxx003' });
  for (const x of ['guitar..2 G:xxx003', 'banjo.doublec.2', 'piano C:1 D/F#:0', 'mandolin', 'guitar Bm:x-14-16-16-15-14']) assert.equal(C.sayShapes(C.readShapes(x)), x);
  for (const x of ['', 'lute', 'bass', 'dulcimer', 'constructor', 'piano.x']) assert.equal(C.readShapes(x), undefined, x);
  assert.deepEqual(C.readShapes('guitar G:9 H:x32010 __proto__:x32010 C:x32010'), { is: 'guitar', own: { C: 'x32010' } });
  assert.deepEqual(fromText(toText(t)), t);
  assert.match(toXML(t), /<miscellaneous-field name="shapes">guitar\.\.2 G:xxx003<\/miscellaneous-field>/);
  // A link from a page with an instrument this one doesn't know has the music.
  assert.equal('shapes' in fromText(toText(t).replace('guitar..2 G:xxx003', 'lute')), false);
});

test('whose shapes they are to begin with: the tab’s tuning and capo if it’s the same, or as the key has it, and moved with the key', () => {
  const t = song('D G');
  assert.deepEqual(C.shapesFor(t, 'guitar'), { is: 'guitar' });
  assert.deepEqual(C.shapesFor(t, 'banjo'), { is: 'banjo', tuning: 'doublec', capo: 2 });
  Tab.setTab(t, 0, { is: 'guitar', tuning: 'dropd', capo: 3 });
  assert.deepEqual([C.shapesFor(t, 'guitar'), C.shapesFor(t, 'piano')], [{ is: 'guitar', tuning: 'dropd', capo: 3 }, { is: 'piano' }]);
  t.shapes = C.shapesFor(t, 'banjo');
  Tab.retune(t, () => T.transpose(t, 1));
  assert.deepEqual([t.shapes, C.chordsIn(t)], [{ is: 'banjo' }, ['G', 'C']]);
  // One he has tuned, or picked a shape on, stays.
  t.shapes = { is: 'banjo', own: { G: '5000' } };
  Tab.retune(t, () => T.transpose(t, 0));
  assert.deepEqual(t.shapes, { is: 'banjo', own: { G: '5000' } });
});

test('which chord it’s on as it plays, back at a repeat too', () => {
  const t = song('D G/A7 D');
  t.measures[2].chords = [];
  T.toggleRepeat(t, 0, 'rs');
  T.toggleRepeat(t, 1, 're');
  const said = (from) => perform(t, from).chords.map((c) => `${c.t}${c.name}`).join(' ');
  assert.equal(said(0), '0D 4G 6A7 8D 12G 14A7 16A7', 'the last measure is still on the one before it');
  assert.equal(said(2), '0A7');
  assert.deepEqual(perform(t, 0, [{ m: 0, i: 0 }, { m: 1, i: 0 }]).chords, []);
});

/* ---- In the browser ---- */

const web = station();
const row = (p) => p.$$eval('.ns-chords > button', (all) => all.map((b) => b.getAttribute('aria-label')).join(' | '));
const chord = (name) => `.ns-chords > button[value="${name}"]`;
const more = '.ns-chords .ns-ways';

test('a chord that comes in while a note’s held is over its own beat, and none is on top of another', async () => {
  const t = T.newTune({ key: 0, measures: 1 }), names = ['C C/E|96 Am7|144', 'Dm G7|144', 'F|48 Bb|96 Ebmaj7|144', 'C G/B|24 F|48 D7|72 G|96'];
  fill(t, 'C5:192 D5:192 r:192 C5:48 D5:48 E5:96');
  S.addStaff(t, 0, { clef: 'bass', brace: true });
  fill(T.line(t, 1), 'C3:24 E3:24 G3:24 E3:24 C3:48 A2:48 D3:192 F3:192 C3:192');
  t.measures.length = 4;
  names.forEach((bar, m) => bar.split(' ').forEach((x) => { const [name, at = 0] = x.split('|'); assert.ok(T.setChord(t, { m, t: Number(at) }, name)); }));
  const p = await web.page({ viewport: { width: 1200, height: 800 } });
  await p.goto(web.mock.base + '/notation/#t=' + await pack(t));
  await p.waitForSelector('.ns[data-drawn]');
  const { labels, heads, bars } = await p.evaluate(() => {
    const box = (el) => { const { left, right, top, bottom } = el.getBoundingClientRect(); return { left, right, top, bottom, says: el.textContent }; }, all = (what) => [...document.querySelectorAll(`.ns-sheet ${what}`)].map(box);
    return { labels: all('text').filter((x) => /^[A-G]/.test(x.says)), heads: all('.vf-notehead'), bars: [...new Set(all('.vf-measure > rect').map((x) => Math.round(x.left)))].sort((a, b) => a - b) };
  });
  assert.deepEqual(labels.map((x) => x.says), names.flatMap((x) => x.split(' ').map((y) => y.split('|')[0].replace('b', '♭'))));
  labels.forEach((x, k) => { const next = labels[k + 1]; if (next) assert.ok(x.right < next.left && Math.abs(x.top - next.top) < 1.5, JSON.stringify([x, next])); });
  const low = heads.filter((x) => x.top > labels[0].bottom + 90).sort((a, b) => a.left - b.left), by = (says, k = 0) => labels.filter((x) => x.says === says)[k];
  // Over the left hand's third beat and its fourth; and where it holds a note too, three quarters of the way along.
  assert.ok(Math.abs(by('C/E').left - low[4].left) < 8 && Math.abs(by('Am7').left - low[5].left) < 8, JSON.stringify([by('C/E'), by('Am7'), low.slice(4, 6)]));
  const from = by('Dm').left, to = bars.find((x) => x > by('G7').right), along = (by('G7').left - from) / (to - from);
  assert.ok(along > 0.6 && along < 0.8, JSON.stringify([from, to, along]));
  await web.done(p);
});

test('View puts the shapes over the music; a tap plays one and opens the others; a pick or a typed one stays, and undoes', async () => {
  const p = await web.fresh();
  await type(p, '6 D D');
  await p.click('summary:text-is("View")');
  assert.equal(await p.isVisible('[aria-label="Chord shapes"]'), false, 'there are none to show');
  await type(p, 'Escape Home k');
  await p.keyboard.type('G'); await p.keyboard.press('Space'); await p.keyboard.press('Space');
  await p.keyboard.type('D/F#'); await p.keyboard.press('Enter');
  await p.click('summary:text-is("View")');
  await p.selectOption('[aria-label="Chord shapes"]', 'guitar');
  assert.equal(await row(p), 'G: 320003 | D/F#: 200232');
  await p.selectOption('[aria-label="Chord shapes: capo"]', '2');
  assert.equal(await p.textContent('.ns-chords p'), 'Capo 2');
  await p.selectOption('[aria-label="Chord shapes: capo"]', '0');
  await type(p, 'Escape');
  // The music is as it was, under them.
  const [low, high] = await p.evaluate(() => [document.querySelector('.ns-chords').getBoundingClientRect().bottom, document.querySelector('.ns-sheet').getBoundingClientRect().top]);
  assert.ok(Math.abs(low - high) < 1);
  await p.click(chord('G'));
  await p.waitForSelector(`${more} button[value="320033"]`);
  assert.equal(await p.getAttribute(`${more} button[value="320003"]`, 'aria-pressed'), 'true');
  await p.click(chord('G'));
  assert.equal(await p.isVisible(more), false, 'a second tap shuts it');
  await p.click(chord('G'));
  await p.click(`${more} button[value="320033"]`);
  assert.equal(await row(p), 'G: 320033 | D/F#: 200232');
  assert.equal(await p.isVisible(more), false);
  await p.click(chord('G'));
  await p.fill(`${more} input`, 'xxx');
  await p.keyboard.press('Enter');
  assert.equal(await p.textContent('.ns-status'), 'Type a fret, or x, for each of the 6 strings');
  await p.fill(`${more} input`, 'xxx003');
  await p.keyboard.press('Enter');
  assert.deepEqual((await kept(p)).shapes, { is: 'guitar', own: { G: 'xxx003' } });
  // And the keys are the music's again.
  await type(p, 'Control+z');
  assert.equal(await row(p), 'G: 320033 | D/F#: 200232');
  await type(p, 'End a');
  assert.equal((await kept(p)).measures[1].ev[0].p.length, 1);
  await p.click('summary:text-is("View")');
  await p.selectOption('[aria-label="Chord shapes"]', '');
  assert.equal(await p.isVisible('.ns-chords'), false);
  assert.equal('shapes' in await kept(p), false);
  await web.done(p);
});

test('whoever opens a shared tune picks who they’re for, and the one that’s playing is lit', async () => {
  const p = await web.page(), sounds = new Set();
  p.on('request', (r) => { const m = /\/sounds\/([a-z]+)/.exec(r.url()); if (m) sounds.add(m[1]); });
  await p.goto(`${web.mock.base}/notation/#t=${await pack(song('D G/A7 D', { shapes: { is: 'guitar' } }))}`);
  await p.waitForSelector('.ns[data-drawn]');
  assert.equal(await row(p), 'D: xx0232 | G: 320003 | A7: x02020');
  await p.click('summary:text-is("View")');
  await p.selectOption('[aria-label="Chord shapes"]', 'ukulele');
  assert.equal(await row(p), 'D: 2220 | G: 0232 | A7: 0100');
  await p.keyboard.press('Escape');
  await p.click(chord('G'));
  assert.equal(await p.isVisible(more), false, 'the shapes are the tune’s');
  await p.waitForFunction(() => performance.getEntriesByType('resource').some((r) => /ukulele/.test(r.name)));
  await p.evaluate(() => {
    window.lit = [];
    new MutationObserver(() => { const on = document.querySelector('.ns-chords .on')?.value ?? ''; if (window.lit.at(-1) !== on) window.lit.push(on); }).observe(document.querySelector('.ns-chords'), { subtree: true, attributes: true, attributeFilter: ['class'] });
  });
  await p.click('.ns-play');
  await p.waitForFunction(() => window.lit.length === 5);
  assert.deepEqual(await p.evaluate(() => window.lit), ['D', 'G', 'A7', 'D', '']);
  // What it was sent with is what there is to edit.
  await p.click('button:text-is("Edit a copy")');
  await p.waitForSelector('.ns:not(.ns-view)[data-drawn]');
  assert.equal(await row(p), 'D: xx0232 | G: 320003 | A7: x02020');
  await web.done(p);
});

test('on paper they’re under the title and over the music; a picture has them, and a file brings them back', async () => {
  const p = await web.page();
  await p.goto(`${web.mock.base}/notation/#t=${await pack(song('D G/A7 Bm D|F#', { shapes: { is: 'guitar', capo: 2, own: { D: 'x32013' } }, composer: 'Trad.' }))}`);
  await p.waitForSelector('.ns[data-drawn]');
  const paper = (code) => p.evaluate(async (code) => {
    const { unpack } = await import('/notation/link.js'), { stage, pages } = await import('/notation/print.js'), { svg } = await import('/notation/parts.js'), tune = await unpack(location.hash.slice(3));
    await pages(stage(), tune, { code: code ? svg('0 0 45 45', '<path d="M0 0h45v45h-45z"/>') : null });
    const page = document.querySelector('.ns-print > div'), box = (e) => { const r = e.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; };
    const said = (text) => box([...page.querySelectorAll('text')].find((x) => x.textContent === text && !x.closest('svg svg'))), [shapes, corner] = page.querySelectorAll('svg svg');
    return { names: [...shapes.querySelectorAll('text')].map((x) => x.textContent), color: getComputedStyle(shapes).fill, shapes: box(shapes), corner: corner && box(corner), title: said('Angeline'), by: said('Trad.'), staff: box(page.querySelector('.staffline')), page: box(page) };
  }, code);
  const plain = await paper(false);
  assert.deepEqual([plain.names, plain.color], [['Capo 2', 'D', 'G', 'A7', 'Bm', 'D/F♯'], 'rgb(0, 0, 0)']);
  assert.ok(plain.shapes.top >= plain.title.bottom - 6 && plain.shapes.bottom <= plain.by.top && plain.by.bottom < plain.staff.top, JSON.stringify(plain));
  const coded = await paper(true);
  assert.ok(coded.shapes.top >= coded.corner.bottom && coded.shapes.bottom <= coded.by.top, JSON.stringify(coded));
  const tall = await p.evaluate(async () => {
    const { unpack } = await import('/notation/link.js'), { picture } = await import('/notation/picture.js'), tune = await unpack(location.hash.slice(3)), bare = structuredClone(tune);
    delete bare.shapes;
    return [await picture(bare), await picture(tune), await picture(tune, 1, 1)].map((x) => x.height);
  });
  assert.ok(tall[1] > tall[0] + 80 && tall[2] > 80, String(tall));
  const back = await p.evaluate(async () => {
    const { unpack } = await import('/notation/link.js'), { toXML } = await import('/notation/xml.js'), { fromXML } = await import('/notation/read.js');
    return fromXML(new DOMParser().parseFromString(toXML(await unpack(location.hash.slice(3))), 'application/xml')).tune.shapes;
  });
  assert.deepEqual(back, { is: 'guitar', capo: 2, own: { D: 'x32013' } });
  await web.done(p);
});
