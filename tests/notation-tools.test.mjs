/* Notation Station's tunes in the studio's other tools (studio/notation/from.js), with no file
   between: the parts, chords and form the Old Time Corner reads in one (studio/oldtime/tune.js), in
   Node; then in Chromium each tool picking a tune, the tune changed in Notation Station, and Update
   bringing it in again, up to what's published. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

const T = await import('../notation/tune.js');
const { partsOf, formFor } = await import('../studio/oldtime/tune.js');
const { partOf, chordsText } = await import('../studio/oldtime/text.js');
const { measureOf, scoreMap } = await import('../oldtime/timing.js');
const { cleanOldTime } = await import('../oldtime/clean.js');
const { clean: cleanTunes } = await import('../games/name-that-tune/tunes.js');
const { cleanFame } = await import('../hall-of-fame/clean.js');
const { sing } = await import('./notation-page.mjs');
const { chromium } = createRequire(import.meta.url)('playwright');

/* A tune of quarter notes. chords: { measure: 'D', '2.48': 'A' } (from 0, and ticks into it). */
function tune(o, chords = {}, more = () => {}) {
  const t = T.newTune({ time: [2, 4], key: 2, measures: 8, ...o });
  const n = t.measures.length;
  let pos = { m: 0, i: 0 };
  for (let k = 0; k < T.full(t) / 48 * n; k++) pos = T.write(t, pos, { d: 48, p: [{ n: 36 + k % 5, a: 0 }] }).next || pos;
  t.measures.length = n;
  more(t);
  for (const [at, name] of Object.entries(chords)) { const [m, tick] = at.split('.').map(Number); assert.ok(T.setChord(t, { m, t: tick || 0 }, name)); }
  return t;
}
/* Its parts as text: "A D | G | D A (1-3)". */
const said = (t) => partsOf(t).parts.map((p) => `${p.name} ${p.chords.join(' | ')}${p.score ? ` (${p.score})` : ''}`);

test('the Old Time Corner’s parts, chords and form are read from a tune', () => {
  const aabb = tune({ measures: 16 }, { 0: 'D', 2: 'G', 4: 'D', '7.48': 'A7', 8: 'Bm', 15: 'A', '15.48': 'D' },
    (t) => { t.measures[7].re = true; t.measures[8].rs = true; t.measures[15].re = true; });
  const got = partsOf(aabb);
  assert.deepEqual([got.key, got.beats, got.form.join('')], ['D', 2, 'AABB']);
  assert.deepEqual(said(aabb), ['A D | D | G | G | D | D | D | D A7', 'B Bm | Bm | Bm | Bm | Bm | Bm | Bm | A D']);
  assert.deepEqual(got.parts.map((p) => p.rows), [[4, 4], [4, 4]]);

  // A pickup isn't a measure, and a measure split at the repeat is one, its second half B's pickup.
  const pickup = tune({ measures: 16, key: 1, mode: 'dorian' }, {}, (t) => {
    T.setPickup(t, 48);
    T.split(t, { m: 8, i: 1 });
    t.measures[8].re = true; t.measures[9].rs = true; t.measures.at(-1).re = true;
  });
  T.setChord(pickup, { m: 1, t: 0 }, 'Am'); T.setChord(pickup, { m: 10, t: 0 }, 'G');
  assert.equal(partsOf(pickup).key, 'A dorian');
  assert.deepEqual(said(pickup).map((x) => x.split(' | ')), [['A Am', ...Array(7).fill('Am')], ['B G', ...Array(7).fill('G')]]);

  // First and second endings are two parts, each with its own last measure in the sheet music.
  const endings = tune({ measures: 9, time: [4, 4] }, { 0: 'G', '2.144': 'D7', 3: 'G', 4: 'C' }, (t) => { T.setEnding(t, 3, 1); T.setEnding(t, 4, 2); t.measures[5].rs = true; t.measures[8].re = true; });
  assert.deepEqual(said(endings), ['A G | G | G / / D7 | G', 'A2 G | G | G / / D7 | C (1-3, 5)', 'B C | C | C | C']);
  assert.equal(partsOf(endings).form.join(' '), 'A A2 B B');
  // A third is one more, and so is an ending for several times; a repeat played four times is that many in the form.
  const more = tune({ measures: 8, time: [4, 4] }, { 0: 'G', 5: 'C' }, (t) => { T.setEnding(t, 2, 1); T.setEnding(t, 3, 2); T.setEnding(t, 4, 3); t.measures[5].rs = true; T.setTimes(t, 7, 4); });
  assert.deepEqual([partsOf(more).form.join(' '), partsOf(more).parts.map((x) => `${x.name} ${x.score || '-'}`)], ['A A2 A3 B B B B', ['A -', 'A2 1-2, 4', 'A3 1-2, 5', 'B -']]);
  assert.equal(partsOf(tune({ measures: 4 }, { 0: 'G' }, (t) => { T.setEnding(t, 2, 1); T.setEnding(t, 2, 2); T.setEnding(t, 3, 3); })).form.join(' '), 'A A A2');

  // A section he marked is a part by that letter, and so is a coda; one with a name gets a letter of its own.
  const marked = (more) => tune({ measures: 12, time: [4, 4] }, { 0: 'D', 4: 'G', 8: 'A' }, (t) => { for (const [m, x] of Object.entries(more)) Object.assign(t.measures[m], x); });
  const form = (more) => { const { parts, form: f } = partsOf(marked(more)); return [f.join(' '), ...parts.map((p) => `${p.name} ${p.chords.length}${p.score && ` (${p.score})`}`)]; };
  assert.deepEqual(form({}), ['A', 'A 12']);
  assert.deepEqual(form({ 0: { sec: 'A' }, 4: { sec: 'B' }, 8: { sec: 'Tag' } }), ['A B C', 'A 4', 'B 4', 'C 4']);
  assert.deepEqual(form({ 0: { sec: 'Verse' }, 4: { sec: 'A' }, 8: { sec: 'D' } }), ['B A D', 'B 4', 'A 4', 'D 4']);
  assert.deepEqual(form({ 0: { sec: 'A' }, 2: { jump: 'to' }, 4: { sec: 'B' }, 7: { jump: 'dc' }, 8: { sign: 'coda' } }), ['A B A2 C', 'A 4', 'B 4', 'A2 3 (1-3)', 'C 4']);
  // A stretch in another time says so, a measure at a time.
  assert.deepEqual(said(tune({ measures: 4, time: [4, 4] }, { 0: 'D', 2: 'G' }, (t) => T.setTime(t, [3, 4], 2))).join(), 'A D | D | 3/4 G | 3/4 G | 3/4 G');

  // Beats: a waltz's three, a jig's two, 7/8's own; a measure of its own length says so.
  assert.equal(partsOf(tune({ time: [3, 4] })).beats, 3);
  assert.equal(partsOf(tune({ time: [6, 8], measures: 4 }, { 0: 'D', '1.72': 'G' })).beats, 2);
  assert.deepEqual(said(tune({ time: [6, 8], measures: 3 }, { 0: 'D', '1.72': 'G' })), ['A D | D G | G']);
  assert.deepEqual(said(tune({ measures: 4 }, { 0: 'D', '2.96': 'A' }, (t) => T.resize(t, 2, 144))), ['A D | D | D / A | A']);
  assert.deepEqual(said(tune({ measures: 4 }, { 0: 'D' }, (t) => T.resize(t, 2, 144))), ['A D | D | 3/4 D | D']);
  // Before the first chord there are only beats; with no chords at all, none are made up.
  assert.deepEqual(said(tune({ measures: 3 }, { 1: 'D' })), ['A / / | D | D']);
  assert.deepEqual(partsOf(tune({ measures: 3 })), { key: 'D', beats: 2, form: ['A'], parts: [{ name: 'A', chords: [], rows: [], score: '' }] });
  // Nine measures are four and five; more than a part holds go on in the next.
  assert.deepEqual(partsOf(tune({ measures: 9 }, { 0: 'D' })).parts[0].rows, [4, 5]);
  assert.deepEqual(partsOf(tune({ measures: 80 }, { 0: 'D' })).parts.map((p) => p.chords.length), [64, 16]);
});

test('the form keeps its times through', () => {
  const form = (was, round) => formFor([...was], [...round]).join('');
  assert.equal(form('AABBAABBAABB', 'AABB'), 'AABBAABBAABB');
  assert.equal(form('AABBAABBAA', 'AABB'), 'AABBAABBAA', 'as Kyle has it, when it plays these parts already');
  assert.equal(form('AABBAABBAABB', 'AABBCC'), 'AABBCCAABBCCAABBCC');
  assert.equal(form('AAA', 'AABB'), 'AABBAABBAABB', 'repeats added since');
  assert.equal(form('', 'AB'), 'ABABAB');
  assert.equal(formFor([...'AABB'], Array(90).fill('A')).length, 90);
  assert.equal(formFor(Array(6).fill([...'AABB']).flat(), Array(90).fill('B')).length, 200);
});

test('any tune’s chords read back as they are, last as long as its measures, and can be published', () => {
  let seed = 7;
  const R = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };
  let checked = 0;
  for (let k = 0; k < 400; k++) {
    const time = [[2, 4], [4, 4], [3, 4], [6, 8], [2, 2], [9, 8], [12, 8], [3, 8], [6, 4]][R(9)];
    const t = tune({ time, measures: 1 + R(20) }, {}, (x) => {
      const any = () => x.measures[R(x.measures.length)];
      if (R(2)) T.setPickup(x, 24);
      for (let j = R(4); j--;) any().re = true;
      for (let j = R(3); j--;) any().rs = true;
      const m = R(x.measures.length);
      if (!R(3) && m + 1 < x.measures.length) { T.setEnding(x, m, 1); T.setEnding(x, m + 1, 2); if (R(2) && m + 2 < x.measures.length) T.setEnding(x, m + 2, 3); }
      if (!R(4)) T.setTimes(x, R(x.measures.length), 1 + R(4));
      if (!R(4) && x.measures[m].ev.length > 1) T.split(x, { m, i: 1 });
      if (!R(5)) T.resize(x, R(x.measures.length), [48, 72, 144, 240][R(4)]);
    });
    for (let j = 1 + R(10); j--;) { const m = R(t.measures.length); T.setChord(t, { m, t: Math.min(T.cap(t, m) - 1, T.beatOf(t) * R(4)) }, ['D', 'A7', 'F#m', 'Bb', 'C/E', 'Bm7b5'][R(6)]); }
    const got = partsOf(t), unit = T.full(t) / got.beats, where = `${k} ${time.join('/')}`;
    // How long each measure is, by the number players give it.
    let n = 0;
    const long = {}, own = new Set();
    t.measures.forEach((M, m) => { if (!(m === 0 && t.pickup) && !M.cont) n++; long[n] = (long[n] || 0) + T.cap(t, m); if (T.crooked(t, m)) own.add(n); });
    const map = scoreMap(got);
    for (const p of got.parts) {
      assert.deepEqual(partOf(chordsText(p.chords, p.rows)), { chords: p.chords, rows: p.rows }, where);
      p.chords.forEach((c, i) => { const at = map[p.name][i]; assert.ok(Math.abs(measureOf(c, got.beats).beats * unit - (own.has(at) ? long[at] : T.full(t))) <= unit / 2, `${where} ${c}`); checked++; });
    }
    assert.ok(got.form.length && got.parts.length, where);
    if (got.parts.length <= 12) assert.equal(typeof cleanOldTime({ tunes: [{ id: 'x', title: 'X', bpm: 100, start: 0, secs: 9, stems: { fiddle: 'x.mp3' }, ...got, form: formFor([...'AABB'], got.form) }] }), 'object', where);
  }
  assert.ok(checked > 3000);
});

test('what’s published keeps which tune it came from, and nothing else that says so', () => {
  const from = '0b4c-12.1798124530967';
  const old = (o) => cleanOldTime({ tunes: [{ id: 'x', title: 'X', bpm: 100, beats: 2, start: 0, secs: 9, stems: { fiddle: 'x.mp3' }, parts: [{ name: 'A', chords: ['D'] }], form: ['A'], ...o }] }).tunes[0].from;
  assert.equal(old({ score: 'x.musicxml', from }), from);
  assert.equal(old({ from }), undefined, 'no sheet music');
  for (const bad of ['x', '<b>.1', { a: 1 }, 'a.b', `${'a'.repeat(65)}.1`]) assert.equal(old({ score: 'x.musicxml', from: bad }), undefined, String(bad));
  const song = (o) => cleanTunes({ off: [], tunes: [{ id: 'x', name: 'X', notes: [[60, 1], [62, 1], [64, 1]], ...o }] }).tunes[0];
  assert.equal(song({ from }).from, from);
  assert.ok(!('from' in song({ from: 'x' })));
  const music = (o) => cleanFame({ classes: [{ year: 2020, reveal: '2020-01-01T05:00:00.000Z', inductees: [{ id: 'x', name: 'X', music: [{ title: 'T', xml: '<score-partwise><part-list/><part id="P1"/></score-partwise>', ...o }] }] }] }).classes[0].inductees[0].music[0];
  assert.equal(music({ from }).from, from);
  assert.ok(!('from' in music({ from: '../x' })));
});

/* ---- In the browser ---- */

let browser, mock;
const errors = [];
before(async () => { mock = await startMock({ headers: true }); browser = await chromium.launch(); });
after(async () => { await browser?.close(); await mock?.close(); });

/* A device with these tunes in Notation Station ({ id: tune }), at a tool. Uploads are kept, and
   given back as the site does. */
async function open(path, tunes, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 1000 }, ...opts });
  const files = new Map();
  await ctx.route(/\/studio\/api\/live\/oldtime\/[0-9a-f]+\.musicxml$/, (r) => { files.set(r.request().url().split('/').at(-1), r.request().postData()); return r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await ctx.route(/:\d+\/api\/live\/oldtime\/[0-9a-f]+\.musicxml$/, (r) => r.fulfill({ contentType: 'application/xml', body: files.get(r.request().url().split('/').at(-1)) }));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(mock.base + '/404.html');
  await write(p, tunes);
  await p.goto(mock.base + path);
  return p;
}
const write = (p, tunes) => p.evaluate(async (tunes) => {
  const s = await import('/notation/store.js');
  for (const [id, tune] of Object.entries(tunes)) await s.put({ created: 1, ...await s.get(id), id, tune });
}, tunes);
/* The tune changed in Notation Station, in another tab, and back. */
async function change(p, id, tune) {
  const q = await p.context().newPage();
  await q.goto(mock.base + '/404.html');
  await write(q, { [id]: tune });
  await q.close();
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await p.waitForSelector('.from-ns button:text-is("Update")');
}
const pick = async (p, button, title) => { await p.click(button); await p.click(`.pickdlg a:has-text("${title}")`); await p.waitForSelector('.pickdlg', { state: 'detached' }); };
const update = async (p) => { await p.click('.from-ns button:text-is("Update")'); await p.waitForSelector('.from-ns button:text-is("Update")', { state: 'detached' }); };

const RABBIT = tune({ title: 'Rabit', measures: 8 }, { 0: 'D', 4: 'G' });
const OTHERS = Object.fromEntries(Array.from({ length: 9 }, (_, k) => [`o${k}`, tune({ title: `Other ${k}`, measures: 2, key: 0 })]));

test('the Old Time Corner: a tune fills in a new one; Update brings what changed, but not over what Kyle changed', async () => {
  const p = await open('/studio/oldtime/', { r1: RABBIT, ...OTHERS });
  const draft = () => p.evaluate(() => { const t = JSON.parse(localStorage.getItem('studio-oldtime-draft')).tunes.at(-1); return { ...t, parts: t.parts.map((x) => `${x.name} ${x.chords.join(' ')}`), form: t.form.join('') }; });
  await p.click('button[aria-label="New tune"]');
  await p.click('.tune-head button:text-is("From Notation Station")');
  await p.fill('.pickdlg [type="search"]', 'rab');
  assert.equal(await p.locator('.pickdlg li').count(), 1);
  await p.click('.pickdlg button:text-is("Cancel")');
  assert.equal(await p.locator('.sheet-box a').count(), 0);
  await pick(p, '.tune-head button:text-is("From Notation Station")', 'Rabit');
  await p.waitForSelector('.range-in');
  let t = await draft();
  assert.deepEqual([t.title, t.id, t.key, t.beats, t.parts, t.form], ['Rabit', 'rabit', 'D', 2, ['A D D D D G G G G'], 'AAA']);
  assert.match(t.from, /^r1\.\d+$/);
  assert.equal(await p.locator('.why').textContent(), 'Needs a recording');
  assert.equal(await p.getAttribute('.sheet-box .from-ns a', 'href'), '/studio/notation/#r1');
  assert.equal(await p.locator('button:text-is("Fill in from the tune")').count(), 0, 'they are the tune’s');

  // A better title, another key, and the repeats he forgot.
  const better = tune({ title: 'Rabbit', measures: 8, key: 1 }, { 0: 'D', 4: 'G', 6: 'A' }, (x) => { x.measures[3].re = x.measures[7].re = true; });
  await change(p, 'r1', better);
  await update(p);
  await p.waitForSelector('.tabs button:text-is("Rabbit")');
  t = await draft();
  assert.deepEqual([t.title, t.key, t.parts, t.form], ['Rabbit', 'G', ['A D D D D', 'B G G A A'], 'AABBAABBAABB']);

  // A chord of his own stays when the tune changes, until he asks for the tune's.
  await p.fill('[aria-label="Chords, part A"]', 'D | Em | D | D');
  await p.press('[aria-label="Chords, part A"]', 'Tab');
  T.setChord(better, { m: 7, t: 0 }, 'C');
  await change(p, 'r1', better);
  await update(p);
  const was = await draft();
  assert.deepEqual(was.parts, ['A D Em D D', 'B G G A A']);
  assert.notEqual(was.score, t.score);
  await p.click('button:text-is("Fill in from the tune")');
  await p.click('button:text-is("Replace them?")');
  assert.deepEqual((await draft()).parts, ['A D D D D', 'B G G A C']);
  assert.equal(await p.locator('button:text-is("Fill in from the tune")').count(), 0);
  // The sheet music taken off: nothing left of the tune's.
  await p.click('.sheet-box button:text-is("Remove")');
  await p.click('.sheet-box button:text-is("Remove it?")');
  assert.equal((await draft()).from, '');
  assert.equal(await p.locator('.sheet-box .from-ns').count(), 0);
  await p.context().close();
  assert.deepEqual(errors.splice(0), []);
});

test('Name That Tune: from a tune written in Notation Station to published, with no file; a changed one keeps its name and picture', async () => {
  const p = await open('/studio/tunes/', { r1: RABBIT });
  let sent = null;
  await p.route('**/studio/api/live/tunes', (r) => { sent = JSON.parse(r.request().postData()); return r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await pick(p, 'button:text-is("Add from Notation Station")', 'Rabit');
  await p.waitForSelector('.tn-tune[data-tune="rabit"]');
  await p.fill('.tn-tune[data-tune="rabit"] .tn-name', 'Rabbit in the Rye');
  await change(p, 'r1', tune({ title: 'Rabit', measures: 2 }));
  await update(p);
  assert.equal(await p.textContent('.status'), 'Updated Rabbit in the Rye.');
  await pick(p, 'button:text-is("Add from Notation Station")', 'Rabit');          // the same one again
  await p.waitForTimeout(100);
  await p.click('button:text-is("Publish to site")');
  await p.waitForFunction(() => document.querySelector('.status').textContent.startsWith('Published'));
  assert.deepEqual(cleanTunes(sent), sent);
  assert.deepEqual(sent.tunes.map(({ from, ...t }) => t), [{ id: 'rabit', name: 'Rabbit in the Rye', pic: '🎵', on: true, bpm: 100, open: 4, notes: [[74, 1], [76, 1], [77, 1], [79, 1]] }]);
  assert.match(sent.tunes[0].from, /^r1\.\d+$/);
  await p.context().close();
  assert.deepEqual(errors.splice(0), []);
});

test('the Hall of Fame and Lesson pages: a tune comes in, and Update brings it in again in its place', async () => {
  const p = await open('/studio/fame/', { r1: RABBIT });
  await p.waitForSelector('.inductee');
  await pick(p, '.inductee >> nth=0 >> button:text-is("+ From Notation Station")', 'Rabit');
  await p.fill('[aria-label="Tune 1 title"]', 'Rabbit');
  await p.press('[aria-label="Tune 1 title"]', 'Tab');
  assert.equal(await p.inputValue('[aria-label="Tune 1 bars"]'), '4');
  await change(p, 'r1', tune({ title: 'Rabit', measures: 3 }, {}, (t) => { t.tab = { is: 'guitar' }; }));
  await update(p);
  assert.equal(await p.inputValue('[aria-label="Tune 1 title"]'), 'Rabbit');
  assert.deepEqual([await p.inputValue('[aria-label="Tune 1 bars"]'), await p.getAttribute('[aria-label="Tune 1 bars"]', 'max')], ['3', '3']);
  const [music] = await p.evaluate(() => JSON.parse(localStorage.getItem('studio-fame-draft')).classes[0].inductees[0].music);
  assert.match(music.from, /^r1\.\d+$/);
  assert.match(music.xml, /<measure number="3">/);
  assert.doesNotMatch(music.xml, /TAB|<fret>/, 'the music, without its tab');

  await p.goto(mock.base + '/studio/lessons/#/library');
  await pick(p, 'button:text-is("From Notation Station")', 'Rabit');
  await p.waitForSelector('.libitem');
  await p.fill('[aria-label="Piece name"]', 'My rabbit');
  await p.press('[aria-label="Piece name"]', 'Tab');
  const pieces = () => p.evaluate(async () => (await (await import('/studio/db.js')).store('pieces').all()).map((x) => [x.id, x.title, x.measures, x.parts.join()]));
  const [[id, ...first]] = await pieces();
  assert.deepEqual(first, ['My rabbit', 3, 'Melody']);
  await change(p, 'r1', tune({ title: 'Rabit', measures: 5 }));
  await update(p);
  assert.deepEqual(await pieces(), [[id, 'My rabbit', 5, 'Melody']]);
  // And straight into a lesson, where it's the piece that's there already.
  await p.goto(mock.base + '/studio/lessons/#/');
  await p.click('button:text-is("Add student")');
  await p.click('button[title="Add a piece"]');
  await pick(p, '.pickdlg button:text-is("From Notation Station")', 'Rabit');
  await p.waitForSelector('.piecebox .chip:has-text("My rabbit")');
  assert.equal((await pieces()).length, 1);
  await p.context().close();
  assert.deepEqual(errors.splice(0), []);
});

test('the Courses: a tune is a step of a lesson, on its own instrument when it has tab, and Update brings it in again', async () => {
  const p = await open('/studio/courses/', { r1: { ...RABBIT, tab: { is: 'guitar', tuning: 'standard', capo: 0 } }, r2: OTHERS.o1, r3: tune({ title: 'Buttons', measures: 2 }, { 0: 'D', 1: 'A' }, (t) => sing(t, { m: 0, i: 0 }, 0, 'Sev-en but-tons')) });
  const step = () => p.evaluate(async () => {
    const { unpack } = await import('/notation/link.js'), { tune, ...s } = JSON.parse(localStorage.getItem('studio-courses-draft')).courses[0].tiles.find((t) => t.id === 'welcome').steps.at(-1);
    const { title, measures } = await unpack(tune);
    return { ...s, from: s.from.split('.')[0], tune: [title, measures.length] };
  });
  await p.click('[data-id="welcome"]');
  await p.click('.adds button:has-text("Music")');
  assert.equal(await p.locator('.step-card.bad .why:text-is("Pick a tune")').count(), 1);
  await pick(p, '.step-card button:text-is("From Notation Station")', 'Rabit');
  await p.waitForSelector('.glance:has-text("Rabit") svg');
  assert.deepEqual(await step(), { type: 'music', title: 'Rabit', from: 'r1', on: 'own', tune: ['Rabit', 8] });
  await p.check('label:has-text("Waits for each note") input');
  await p.fill('.step-card >> nth=-1 >> [aria-label="Title"]', 'Play it');
  await change(p, 'r1', tune({ title: 'Rabbit', measures: 5 }));
  await update(p);
  assert.deepEqual(await step(), { type: 'music', title: 'Play it', from: 'r1', on: 'own', wait: true, tune: ['Rabbit', 5] });
  await pick(p, '.step-card button:text-is("Another tune")', 'Other 1');
  await p.selectOption('[aria-label="Play along"]', '');
  assert.deepEqual(await step(), { type: 'music', title: 'Play it', from: 'r2', tune: ['Other 1', 2] });
  // One with words can open on them; the next one has none.
  const opens = p.locator('.step-card [aria-label="Opens on"]');
  assert.equal(await opens.count(), 0);
  await pick(p, '.step-card button:text-is("Another tune")', 'Buttons');
  await opens.selectOption('song');
  assert.deepEqual(await step(), { type: 'music', title: 'Play it', from: 'r3', song: true, tune: ['Buttons', 2] });
  await opens.selectOption('chart');
  assert.deepEqual(await step(), { type: 'music', title: 'Play it', from: 'r3', chart: true, tune: ['Buttons', 2] });
  await pick(p, '.step-card button:text-is("Another tune")', 'Other 1');
  assert.deepEqual(await step(), { type: 'music', title: 'Play it', from: 'r2', tune: ['Other 1', 2] });
  await p.context().close();
  assert.deepEqual(errors.splice(0), []);
});
