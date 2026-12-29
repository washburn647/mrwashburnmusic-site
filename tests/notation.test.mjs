/* Notation Station (notation/, studio/notation/): the rules for changing a tune, in Node; then in
   Chromium with the site's headers, a tune written with the keyboard, mouse, finger and piano, its
   chords, repeats and endings, kept on the device, downloaded, read back the same, and taken by
   each studio tool that takes MusicXML. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from '../notation/tune.js';
import * as F from '../notation/form.js';
import { NAMES } from '../notation/names.js';
import * as C from '../notation/chords.js';
import { toXML } from '../notation/xml.js';
import { performance as perform } from '../notation/perform.js';
import * as K from '../notation/marks.js';
import * as St from '../notation/staves.js';
import * as Tab from '../notation/tab.js';
import { toText, fromText } from '../notation/link.js';
import { typeWord, underlay } from '../notation/underlay.js';
import { music, n, fill, sing, station, type, kept, settled, printed } from './notation-page.mjs';

test('a note takes the place of what was there, the rest of the measure kept to the beat, and one too long goes on tied', () => {
  const t = T.newTune({ measures: 2, key: 0 });
  assert.deepEqual(music(t), ['r:192', 'r:192']);
  T.write(t, { m: 0, i: 0 }, { d: 24, p: [n('C5')] });
  assert.equal(music(t)[0], 'C5:24 r:24 r:48 r:96');
  fill(t, 'C5:96 D5:48 E5:24');
  const w = T.write(t, { m: 0, i: 3 }, { d: 96, p: [n('G5')] });
  assert.deepEqual(music(t), ['C5:96 D5:48 E5:24 G5:24~', 'G5:72 r:24 r:96']);
  assert.deepEqual(w, { at: { m: 0, i: 3 }, next: { m: 1, i: 1 } });
  // The two halves of a tied note move together.
  assert.equal(T.move(t, { m: 1, i: 0 }, 1), true);
  assert.equal(music(t)[0].split(' ').at(-1), 'A5:24~');
  // Shorter leaves a rest; longer takes from what follows; past the end there's a new measure.
  T.setLength(t, { m: 0, i: 0 }, 48);
  assert.equal(music(t)[0], 'C5:48 r:48 D5:48 E5:24 A5:24~');
  assert.deepEqual(T.write(t, { m: 1, i: 2 }, { d: 192, p: [n('C5')] }).next, { m: 2, i: 1 });
  assert.equal(t.measures.length, 3);
});

test('triplets come and go whole, and don’t cross a barline', () => {
  const t = T.newTune({ time: [2, 4], measures: 1, key: 0 });
  fill(t, 'C5:24 D5:24');
  assert.equal(T.triplet(t, { m: 0, i: 1 }, 24), true);
  assert.equal(music(t)[0], 'C5:24 D5:163 r:163 r:163 r:24');
  T.write(t, { m: 0, i: 2 }, { d: 96, p: [n('E5')] });   // there's no room for one so long, so it's as long as what was there
  assert.equal(music(t)[0], 'C5:24 D5:163 E5:163 r:163 r:24');
  assert.equal(T.setLength(t, { m: 0, i: 2 }, 96), null);
  assert.equal(T.triplet(t, { m: 0, i: 4 }, 24), false);
  assert.equal(T.triplet(t, { m: 0, i: 2 }, 24), true);
  assert.equal(music(t)[0], 'C5:24 D5:24 E5:24 r:24');
});

test('a letter reads as the key and the measure have it; accidentals go on and off', () => {
  const t = T.newTune({ key: 2, measures: 2 });
  assert.equal(T.readsAs(t, { m: 0, i: 0 }, n('F4').n), 1);
  fill(t, 'F#4:48 G4:48');
  T.accidental(t, { m: 0, i: 0 }, 0);
  assert.equal(T.readsAs(t, { m: 0, i: 1 }, n('F4').n), 0);
  assert.equal(T.readsAs(t, { m: 1, i: 0 }, n('F4').n), 1);
  T.accidental(t, { m: 0, i: 1 }, 1);
  T.accidental(t, { m: 0, i: 1 }, 1);
  assert.equal(music(t)[0], 'F4:48 G4:48 r:96');
  assert.deepEqual([T.nearest(0, 34), T.nearest(6, 35), T.nearest(4, 35)], [35, 34, 32]);
});

test('repeats and endings play in order; a split measure’s repeat stays with its first half', () => {
  const t = T.newTune({ measures: 6 });
  t.measures[0].rs = true;
  T.setEnding(t, 2, 1);
  T.setEnding(t, 3, 2);
  assert.equal(t.measures[2].re, true);
  t.measures[4].rs = t.measures[5].re = true;
  assert.deepEqual(F.order(t), [0, 1, 2, 0, 1, 3, 4, 5, 4, 5]);
  T.setEnding(t, 2, 1);
  assert.ok(!t.measures[2].re && !t.measures[2].end);
  const s = T.newTune({ time: [2, 4], measures: 2, key: 0 });
  fill(s, 'C5:48 D5:24 E5:24');
  s.measures[0].re = true;
  T.setChord(s, { m: 0, t: 48 }, 'g');
  assert.equal(T.split(s, { m: 0, i: 1 }), true);
  assert.deepEqual(music(s), ['C5:48', 'D5:24 E5:24', 'r:96']);
  assert.deepEqual(F.order(s), [0, 0, 1, 2]);
  assert.deepEqual(s.measures[1].chords, [{ t: 0, name: 'G' }]);
  assert.match(toXML(s), /<measure number="X1" implicit="yes">/);
  T.split(s, { m: 1, i: 0 });
  assert.deepEqual(music(s), ['C5:48 D5:24 E5:24', 'r:96']);
});

test('another time signature bars the same notes again', () => {
  const t = T.newTune({ measures: 1, key: 0 });
  fill(t, 'C5:48 D5:48 E5:48 F5:48');
  T.setChord(t, { m: 0, t: 96 }, 'C');
  T.setTime(t, [2, 4]);
  assert.deepEqual(music(t).slice(0, 2), ['C5:48 D5:48', 'E5:48 F5:48']);
  assert.deepEqual(t.measures[1].chords, [{ t: 0, name: 'C' }]);
  T.setTime(t, [3, 4]);
  assert.deepEqual(music(t).slice(0, 2), ['C5:48 D5:48 E5:48', 'F5:48 r:48 r:48']);
  const many = t.measures.length;
  T.setPickup(t, 48);
  assert.equal(t.measures[0].len, 48);
  T.setPickup(t, 0);
  assert.equal(t.measures.length, many);
});

test('chords are read as people type them', () => {
  for (const [typed, name] of [['d', 'D'], ['Bbm7', 'Bbm7'], ['f#min', 'F#m'], ['D/f#', 'D/F#'], ['GM7', 'Gmaj7'], ['E♭', 'Eb']]) assert.equal(T.chordOf(typed)?.name, name);
  for (const bad of ['H', 'Dx', '7', 'D/']) assert.equal(T.chordOf(bad), null, bad);
});

test('the notes of a chord are each on a line of their own: of two that land on one, one’s spelled another way', () => {
  const say = (e) => e.p.map((x) => 'CDEFGAB'[x.n % 7] + ({ '-2': 'bb', '-1': 'b', 1: '#', 2: '##' }[x.a] || '')).join(' ');
  const as = (key, ...keys) => say(T.apart({ p: keys.map((k) => T.spell(k, key)) }));
  assert.deepEqual([as(0, 60, 63, 64, 67), as(2, 60, 61), as(0, 60, 61, 62), as(0, 60, 61, 62, 63, 64)], ['C D# E G', 'C Db', 'B# C# D', 'B# C# D Eb Fb']);
  assert.equal(say(T.apart({ p: [n('B4'), n('Bb4'), n('B4')] })), 'A# B', 'and one that’s there twice is one');
  assert.deepEqual(T.apart({ p: [n('Eb4'), n('E4'), n('G4')], fing: ['1', '', '3'], str: [4, 3] }), { p: [n('D#4'), n('E4'), n('G4')], fing: ['1', '', '3'], str: [4, 3, 0] });
  const cluster = T.apart({ p: [60, 61, 62, 63, 64, 65, 66, 67, 68].map((k) => T.spell(k, 0)) }).p;
  assert.ok(cluster.length > 6 && cluster.every((x, k) => !k || x.n > cluster[k - 1].n));
  // In another key, a double sharp that would be a triple one is the next letter, where there can be a note already.
  const t = T.newTune({ key: 0, measures: 1 });
  T.write(t, { m: 0, i: 0 }, { d: 48, p: [{ ...n('C5'), a: 2 }, n('Db5')] });
  T.transpose(t, 7);
  assert.equal(say(t.measures[0].ev[0]), 'D Eb');
});

test('hundreds of changes at random, on one staff or several, always leave measures full and triplets whole', () => {
  let seed = 7;
  const R = (k) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % k; };
  let clip = null;
  const tabs = Object.entries(Tab.TABS).flatMap(([is, { tunings }]) => Object.keys(tunings).map((tuning, k) => ({ is, tuning, capo: k % 3 }))), strung = (t, v) => St.staves(t)[St.staffOf(t, v)].tab;
  // What was put there is there, and what comes after it is what was after it. Chords go only from
  // the first line to the first.
  function paste(t, pos) {
    if (!clip) return;
    const { a, b, next } = T.paste(t, pos, clip);
    const got = T.copy(t, a, b);
    assert.equal(got.len, clip.len);
    if (got.chords && clip.chords) assert.deepEqual(got.chords, clip.chords);
    if (clip.ev.every((e) => !e.tup) && clip.clef === t.clef) assert.deepEqual(sounds(got), sounds(clip));
    assert.deepEqual(T.next(t, b), next);
  }
  // Another clef from one place on, or to another. Its notes are where they were or octaves off, and what's after it is in the one it was in.
  let turned = false;
  function turn(t, v, a, to) {
    const at = (q) => ({ m: q.m, t: T.starts(T.line(t, v).measures[q.m])[q.i] }), end = to && at(to), was = end && T.clefAt(t, v, end.m, end.t), k = Object.keys(T.CLEFS)[R(6)], { m, t: from } = at(a);
    if (!T.setClef(t, k, v, at(a), end || null)) return;
    turned = true;
    assert.deepEqual([T.clefAt(t, v, m, from), end && T.clefAt(t, v, end.m, end.t)], [k, was]);
  }
  const OF = [[3, 2], [3, 2], [5, 4], [7, 4], [2, 3], [6, 4], [9, 8], [7, 8]], marks = Object.keys(K.MARKS);
  const sounds = (x) => { let at = 0; return x.ev.flatMap((e, i) => { const from = at; at += e.len; return x.ev[i - 1]?.tie ? [] : e.p.map((p) => `${from} ${T.midi(p)}`); }); };
  for (let r = 0; r < 100; r++) {
    // One staff and voice, or up to three staves, some with two.
    const all = T.newTune({ time: T.TIMES[R(11)].split('/').map(Number), key: R(13) - 6, measures: 4 }), lines = r % 2;
    turned = false;
    for (let k = 0; k < 50; k++) {
      const v = R(T.count(all)), t = T.line(all, v);
      const m = R(t.measures.length), pos = { m, i: R(t.measures[m].ev.length) }, note = !T.isRest(T.at(t, pos));
      const [a, b] = R(3) ? T.stretch(t, pos, T.places(t, pos, { m: t.measures.length - 1, i: 0 })[R(6)] || pos) : [{ m, i: 0 }, T.measureAt(t, Math.min(m + R(3), t.measures.length - 1))[1]];
      [() => T.write(t, pos, { d: T.VALUES[R(6)], p: R(4) ? [{ n: T.topOf(t) - 10 + R(14), a: R(3) - 1 }] : [] }), () => T.triplet(t, pos, [12, 24, 48][R(3)], OF[R(8)]),
        () => T.setLength(t, pos, T.VALUES[R(5)], R(2)), () => T.erase(t, pos), () => T.tie(t, pos), () => note && T.move(t, pos, R(9) - 4), () => T.split(t, pos),
        () => T.setPickup(all, [0, 24, 48][R(3)]), () => T.setTime(all, T.TIMES[R(11)].split('/').map(Number)), () => T.addMeasure(all, m), () => T.deleteMeasure(all, m), () => T.startHere(t, pos),
        () => T.setEnding(all, m, 1 + R(4)), () => T.setTimes(all, m, 1 + R(5)), () => T.setChord(all, { m, t: 0 }, 'G'),
        () => T.clear(t, a, b), () => T.moveAll(t, a, b, R(9) - 4), () => T.setKey(all, R(13) - 6, 'major'), () => T.transpose(all, R(13) - 6),
        () => { clip = { ...T.copy(t, a, b), clef: t.clef }; }, () => paste(t, pos), () => paste(t, pos), () => paste(t, pos),
        () => K.mark(t, a, b, marks[R(marks.length)]), () => K.slur(t, a, b, !R(2)), () => K.slide(t, a, b), () => K.hairpin(t, a, b, '<>'[R(2)]), () => K.dynamic(t, pos, K.DYNAMICS[R(K.DYNAMICS.length)]),
        () => note && K.grace(t, pos, R(4) ? { n: T.topOf(t) - 5 + R(9), a: R(3) - 1 } : null), () => sing(t, K.singing(t, pos), R(2), 'Oh Su-san-na'), () => note && typeWord(t, K.singing(t, pos), R(2), ['buttons', 'rolling_', 'by'][R(3)]),
        () => note && underlay(t, K.singing(t, pos), R(2), 'Seven yellow buttons\nroll away'), () => { const q = note && K.singing(t, pos), to = q && K.sung(t, q, R(2) || -1); if (to) K.moveWord(t, q, R(2), to); }, () => T.setClef(all, Object.keys(T.CLEFS)[R(5)], v),
        () => (m || !all.pickup) && T.resize(all, m, T.cap(all, m) + (R(3) - 1) * 24),
        () => T.setTime(all, T.TIMES[R(11)].split('/').map(Number), m), () => T.setKey(all, R(13) - 6, 'minor', m), () => T.setTempo(all, 60 + 20 * R(5), m), () => F.section(all, m), () => F.setText(all, { m, t: T.starts(t.measures[m])[pos.i], v }, R(3) ? 'rit.' : ''),
        () => m && F.toggle(all, m, 'nl'), () => F.toggle(all, m, 'sign', Object.keys(F.SIGNS)[R(2)]), () => F.toggle(all, m, 'jump', Object.keys(F.JUMPS)[R(4)]),
        () => lines && St.staves(all).length < 3 && St.addStaff(all, v, { clef: Object.keys(T.CLEFS)[R(5)], brace: !R(2) }), () => lines && St.secondVoice(all, v), () => !R(4) && St.removeStaff(all, v), () => St.letGo(all, v),
        () => note && K.finger(t, pos, ['0', '13', '-2', ''][R(4)]), () => note && T.addPitch(t, pos, { n: T.topOf(t) - 10 + R(14), a: 0 }),
        () => Tab.setTab(all, v, R(5) ? Tab.made(tabs[R(tabs.length)]) : null), () => strung(all, v) && Tab.putFret(all, v, pos, 1 + R(3), ['0', '2', '3', '7', ''][R(5)], { d: T.VALUES[R(6)], dots: 0 }), () => strung(all, v) && Tab.otherString(all, v, pos, 1 + R(3)),
        () => St.setHoles(all, v, ['recorder', 'alto', 'whistle'][R(3)]), () => T.gather(t, a, b, [undefined, [5], [3], [7, 8]][R(4)]), () => T.gather(t, a, b), () => T.at(t, pos).tup && T.regroup(t, pos, OF[R(8)].slice(0, 1 + R(2))),
        () => turn(all, v, a, R(2) && T.next(t, b)), () => turn(all, v, a, R(2) && T.next(t, b))][R(58)]();
      const tidy = structuredClone(all);
      T.every(all).forEach((L, w) => {
        L.measures.forEach((M, q) => {
          assert.equal(M.ev.reduce((a, e) => a + e.len, 0), T.cap(all, q));
          assert.ok(M.chords.every((c, k) => c.t < T.cap(all, q) && (!k || c.t > M.chords[k - 1].t)));
          // Every note's as long as it's written, or in a tuplet so much faster, to the nearest tick; and a tuplet has as many of a note as it says.
          let inside = null, sum = 0;
          for (const e of M.ev) {
            assert.ok(e.p.every((x, j) => !j || x.n > e.p[j - 1].n), JSON.stringify(e.p));
            assert.equal(!!e.tup && !T.groupStarts(e), !!inside);
            if (T.groupStarts(e)) { inside = T.ratio(e); sum = 0; }
            const [x, y] = inside || [1, 1];
            if (!e.full) assert.ok(Math.abs(T.written(e) * y / x - e.len) < (inside ? 1 : 1e-9) && Number.isInteger(e.len), JSON.stringify(e));
            sum += e.len;
            if (e.tup === 'e') { assert.ok(T.VALUES.includes(sum / y), `${sum} for ${inside}`); inside = null; }
          }
          assert.equal(inside, null);
        });
        assert.ok(L.measures.every((M) => M.ev.every((e) => [...e.p, ...(e.grace || [])].every((x) => T.within(L, x.n) || turned) && (!e.fing || (e.fing.length <= e.p.length && e.fing.at(-1))))));
        T.tidy(T.line(tidy, w));
      });
      // Nothing's left over that means nothing: a mark or a word on a rest, a slur, a slide or a tie to nowhere.
      assert.deepEqual(all, tidy);
      assert.ok(all.measures.every((M) => (M.lines?.length || 0) === (all.lines?.length || 0)));
      // On a tab every note's on a string that can play it, and no two are on one string at once.
      for (const { v: head, two, tab } of St.staves(all)) {
        if (!tab) continue;
        const { lines: on, at } = Tab.tabOf(all, head);
        all.measures.forEach((_, q) => {
          const now = {};
          for (const w of two ? [head, head + 1] : [head]) {
            const s = T.starts(T.line(all, w).measures[q]);
            T.evOf(all.measures[q], w).forEach((e, i) => e.p.forEach((x, j) => {
              const is = at.get(e)[j];
              if (!is) return;
              assert.ok(on[is.s].open + is.k === T.midi(x) && on[is.s].say(is.k) !== null, JSON.stringify([tab, is, x]));
              if (!is.held) { const id = `${s[i]} ${is.s}`; assert.equal(now[id] ?? T.midi(x), T.midi(x), 'one string, two notes'); now[id] = T.midi(x); }
            }));
          }
        });
      }
      // Words and clefs are on a staff there is, in the time there is; and only a change is said to be one.
      all.measures.forEach((M, q) => T.TIMED.flatMap((what) => M[what] || []).forEach((x) => assert.ok(x.t < T.cap(all, q) && T.headOf(all, x.v || 0) === (x.v || 0) && (x.v || 0) < T.count(all), JSON.stringify(x))));
      T.settle(tidy);
      assert.deepEqual(all, tidy);
      toXML(all);
      perform(all);
      // A link has all of it, but for strings that were for another tab.
      if (k % 10 === 9) {
        const sent = structuredClone(all), hand = Object.keys(C.HANDS)[R(5)];
        sent.measures.length = T.lastUsed(sent) + 1;
        if (R(2)) sent.shapes = C.shapesFor(sent, hand);
        if (sent.shapes && R(2)) C.pickShape(sent, 'G', C.ways(sent.shapes, 'G')[1]);
        for (const { v: head, two, tab } of St.staves(sent)) {
          const on = St.about(sent, head), put = sent.measures.flatMap((M) => (two ? [head, head + 1] : [head]).flatMap((w) => T.evOf(M, w))).filter((e) => e.str);
          if (!tab || !put.length || on.strung !== Tab.kind(tab)) { delete on.strung; for (const e of put) delete e.str; }
        }
        assert.deepEqual(fromText(toText(sent)), sent);
      }
      // Some of it by itself is as good, and there's a name for everything that wants one.
      const q = R(all.measures.length), some = T.excerpt(all, q, Math.min(q + R(3), all.measures.length - 1));
      T.every(some).forEach((L) => L.measures.forEach((M, i) => assert.equal(M.ev.reduce((x, e) => x + e.len, 0), T.cap(some, i))));
      some.names = Object.keys(NAMES)[R(5)];
      toXML(some, { lines: new Set() });
      assert.deepEqual(all, tidy);
    }
  }
});

/* ---- In the browser ---- */

const S = station();
const { page, fresh, done } = S;

let file = '';    // the tune's MusicXML, for the tools' test

test('a tune written with the keyboard: pickup, chords, a triplet, a tie, a repeat, endings; kept, undone, downloaded and read back the same', async () => {
  const p = await fresh({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  await p.fill('.ns-title', 'Rabbits & <Reels>');
  await p.keyboard.press('Enter');
  await p.selectOption('[aria-label="Time signature"]', '2/4');
  await p.selectOption('[aria-label="Pickup"]', '24');
  await type(p, '3 a g 4 f a . 3 b 4 a');                     // a length, a dot on the note just written
  await type(p, '5 d t d e f');                               // no room for one of quarters, so it's of eighths
  await type(p, '5 g , ArrowUp');                             // tied on; the pair moves together
  await type(p, '5 d # Shift+F');
  await type(p, '5 d _');
  assert.deepEqual(music(await kept(p)).slice(0, 5), ['A4:12 G4:12', 'F#4:24 A4:36 B4:12 A4:24', 'D5:48 D5:163 E5:163 F#5:163', 'A5:48~ A5:48', 'D#6+F#6:48 D#6:48']);
  await p.click('[data-id="end-1"]');                         // where he is: the rest's measure
  assert.equal((await kept(p)).measures[5].re, true);
  await type(p, 'Backspace');
  // Undo goes back a step at a time, and redo forward.
  const before = await kept(p);
  await type(p, 'c Control+z');
  assert.deepEqual(await kept(p), before);
  await type(p, 'Control+Shift+z');
  assert.notDeepEqual(await kept(p), before);
  // A tune doesn't begin with an ending.
  await type(p, 'Home');
  await p.click('[data-id="end-1"]');
  assert.equal(await p.textContent('.ns-status'), 'The first measure can’t be an ending');
  assert.equal((await kept(p)).measures[0].end, undefined);
  // Chords: Tab to the next measure, Space to the next beat; one it can't read stays open.
  await type(p, 'k');
  await p.keyboard.press('Tab');
  await p.keyboard.type('d'); await p.keyboard.press('Space');
  await p.keyboard.type('A7/C#'); await p.keyboard.press('Space');
  await p.keyboard.type('Q'); await p.keyboard.press('Enter');
  assert.equal(await p.textContent('.ns-status'), 'Q isn’t a chord I know');
  await p.keyboard.type('G'); await p.keyboard.press('Enter');
  await p.waitForSelector('.ns-box', { state: 'detached' });
  const tune = await kept(p);
  assert.deepEqual(tune.measures.slice(0, 3).map((M) => M.chords), [[], [{ t: 0, name: 'D' }, { t: 48, name: 'A7/C#' }], [{ t: 0, name: 'G' }]]);
  // Still there after a reload, and in the list.
  await p.reload();
  await p.waitForSelector('.ns[data-drawn]');
  assert.equal(await p.inputValue('.ns-title'), 'Rabbits & <Reels>');
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('button:has-text("Download MusicXML")')]);
  assert.equal(d.suggestedFilename(), 'Rabbits & Reels.musicxml');
  file = fs.readFileSync(await d.path(), 'utf8');
  const back = await p.evaluate(async (xml) => (await import('/notation/read.js')).fromXML(new DOMParser().parseFromString(xml, 'application/xml')), file);
  assert.deepEqual(back.lost, []);
  // The empty measures at the end aren't in the file.
  assert.deepEqual(back.tune, { ...tune, measures: tune.measures.slice(0, back.tune.measures.length) });
  assert.ok(tune.measures.slice(back.tune.measures.length).every(T.isBlank));
  await p.click('a:text-is("‹ Tunes")');
  await p.waitForSelector('.nt-list li');
  assert.equal(await p.textContent('.nt-list a small'), 'D major, 2/4');
  await p.click('button:text-is("Delete")');
  await p.click('button:text-is("Sure?")');
  await p.waitForSelector('.nt-list li', { state: 'detached' });
  await done(p);
});

test('everything in a menu fits in it, and the menu’s on the screen', async () => {
  for (const viewport of [{ width: 1180, height: 820 }, { width: 390, height: 844 }]) {
    const p = await fresh({ viewport }), menus = p.locator('.ns-menu'), seen = [];
    for (let k = 0; k < await menus.count(); k++) {
      const name = menus.nth(k).locator('> summary');
      if (!await name.isVisible()) continue;
      await name.click();
      const out = await menus.nth(k).locator('> div').evaluate(async (box) => {
        // One that would go off the side moves back once it's open.
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        const r = box.getBoundingClientRect(), on = (x) => x.getBoundingClientRect().right <= r.right + 1 && (x.tagName !== 'BUTTON' || x.scrollWidth <= x.clientWidth + 1);
        return [...(r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight ? ['the menu'] : []), ...[...box.querySelectorAll('button, input, select')].filter((x) => x.offsetParent && !on(x)).map((x) => x.innerText || x.ariaLabel)];
      });
      seen.push(await name.innerText());
      assert.deepEqual(out, [], `${seen.at(-1)} at ${viewport.width}`);
      await name.click();
    }
    assert.deepEqual(seen, ['Credits', 'Staff', 'Transpose', 'Arrange', 'Sound', 'View', 'Measure']);
    await done(p);
  }
});

test('the mouse: a click on the staff writes, a click on a note picks it, a drag moves it, and typing over it keeps its rhythm', async () => {
  const p = await fresh({ viewport: { width: 1280, height: 900 } });
  await type(p, '5 d f 4 a');
  await settled(p);
  const band = await p.locator('.ns-band').boundingBox();     // on the A just written, 9 spaces tall from 2.5 above the staff
  const sp = band.height / 9, top = band.y + 2.5 * sp, y = (name) => top + (38 - n(name).n) * sp / 2;
  const line = await p.locator('.ns-line').boundingBox();
  await p.mouse.click(line.x + 1, y('C5'));
  assert.equal(music(await kept(p))[0], 'D5:48 F#5:48 A5:24 C#5:24 r:48');
  await settled(p);
  // Pick the A (left of the C) and drag it down a third.
  await type(p, 'ArrowLeft ArrowLeft');
  const a = await p.locator('.ns-band').boundingBox();
  const x = a.x + a.width / 2;
  await p.mouse.move(x, y('A5'));
  await p.mouse.down();
  await p.mouse.move(x, y('G5'));
  await p.mouse.move(x, y('F5'));
  await p.mouse.up();
  assert.equal(music(await kept(p))[0], 'D5:48 F#5:48 F#5:24 C#5:24 r:48');
  await type(p, 'Control+z');                                 // one drag, one undo
  assert.equal(music(await kept(p))[0], 'D5:48 F#5:48 A5:24 C#5:24 r:48');
  await type(p, 'Home e');
  assert.equal(music(await kept(p))[0], 'E5:48 F#5:48 A5:24 C#5:24 r:48');
  await type(p, 'Home 4 g');
  assert.equal(music(await kept(p))[0].split(' ').slice(0, 2).join(' '), 'G5:24 r:24');
  await done(p);
});

test('on an iPad: the piano is out, taps write and pick, the picked note drags, and the page fits', async () => {
  const p = await fresh({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true });
  assert.equal(await p.locator('.ns-piano').isVisible(), true);
  await p.tap('[data-id="len-48"]');
  await p.tap('.ns-piano [aria-label="D5"]');
  await p.tap('.ns-piano [aria-label="F4 sharp"]');
  await p.tap('[data-id="up"]');
  await settled(p);
  assert.equal(music(await kept(p))[0], 'D5:48 G4:48 r:96');
  const band = await p.locator('.ns-band').boundingBox(), line = await p.locator('.ns-line').boundingBox(), sp = band.height / 9;
  await p.touchscreen.tap(line.x + 1, band.y + 2.5 * sp + 2 * sp);       // the middle line
  assert.equal(music(await kept(p))[0], 'D5:48 G4:48 B4:48 r:48');
  await settled(p);
  await p.touchscreen.tap(band.x + band.width / 2, band.y + 5 * sp);     // the G: picked
  assert.equal(await p.getAttribute('.ns', 'data-at'), '0,1');
  // Drag it up a third with a finger.
  const cdp = await p.context().newCDPSession(p), x = band.x + band.width / 2;
  const touch = (kind, y) => cdp.send('Input.dispatchTouchEvent', { type: kind, touchPoints: y === undefined ? [] : [{ x, y }] });
  await touch('touchStart', band.y + 5 * sp);
  await touch('touchMove', band.y + 4.5 * sp);
  await touch('touchMove', band.y + 4 * sp);
  await touch('touchEnd');
  assert.equal(music(await kept(p))[0], 'D5:48 B4:48 B4:48 r:48');
  assert.ok(await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth));
  await done(p);
});

test('two piano keys touched together are one chord; one after the other, two notes; on a phone the piano scrolls', async () => {
  const p = await fresh({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true });
  const key = async (name) => { const b = await p.locator(`.ns-piano [aria-label="${name}"]`).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height - 8 }; };
  const [a, e, f] = [await key('A4'), await key('E5'), await key('F4 sharp')];
  const cdp = await p.context().newCDPSession(p);
  const touch = (kind, ...at) => cdp.send('Input.dispatchTouchEvent', { type: kind, touchPoints: at.map((q, id) => ({ ...q, id })) });
  await Promise.all([touch('touchStart', a), touch('touchStart', a, e)]);
  await touch('touchEnd');
  await touch('touchStart', f);
  await touch('touchEnd');
  await touch('touchStart', a);
  await touch('touchEnd');
  assert.equal(music(await kept(p))[0], 'A4+E5:24 F#4:24 A4:24 r:24 r:96');
  await p.tap('[data-id="undo"]');
  await p.tap('[data-id="undo"]');
  await p.tap('[data-id="undo"]');                            // the chord is one thing to undo
  assert.equal(music(await kept(p))[0], 'r:192');
  await done(p);
  // Too narrow for the whole piano: a swipe along it writes nothing, a tap does.
  const q = await fresh({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const at = await q.locator('.ns-piano [aria-label="B3"]').boundingBox(), cdp2 = await q.context().newCDPSession(q);
  for (let x = 200; x > 60; x -= 20) await cdp2.send('Input.dispatchTouchEvent', { type: x === 200 ? 'touchStart' : 'touchMove', touchPoints: [{ x, y: at.y + 90 }] });
  await cdp2.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  assert.equal(music(await kept(q))[0], 'r:192');
  await q.tap('.ns-piano [aria-label="D5"]');
  assert.equal(music(await kept(q))[0], 'D5:24 r:24 r:48 r:96');
  await done(q);
});

test('a MIDI keyboard writes, spelled in the key, and keys down together are a chord; it’s remembered', async () => {
  const p = await page({ viewport: { width: 1280, height: 900 } });
  await p.addInitScript(() => {
    const input = { name: 'My keys', state: 'connected', onmidimessage: null };
    window.play = (...data) => input.onmidimessage?.({ data, timeStamp: performance.now() });
    Object.defineProperty(navigator, 'requestMIDIAccess', { value: async () => ({ inputs: new Map([['1', input]]), onstatechange: null }) });
    navigator.permissions.query = async ({ name }) => ({ state: name === 'midi' ? 'granted' : 'prompt' });
  });
  await p.goto(S.mock.base + '/studio/notation/');
  await p.click('button:text-is("New tune")');
  await p.waitForSelector('.ns[data-drawn]');
  await p.evaluate(() => window.play(0x90, 74, 80));         // not on yet
  await p.click('button:text-is("MIDI")');
  assert.equal(await p.textContent('.ns-status'), 'Listening to My keys');
  await p.evaluate(async () => {
    const wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), tap = (k) => { window.play(0x90, k, 80); window.play(0x80, k, 0); };
    tap(74);
    tap(78);
    await wait(130);
    window.play(0x91, 69, 64); window.play(0x91, 73, 64); window.play(0x91, 76, 64);
    window.play(0x91, 69, 0); window.play(0x91, 73, 0); window.play(0x91, 76, 0);     // a note on with no force is a note off
    await wait(130);
    window.play(0x90, 70, 80);
    await wait(130);
    window.play(0x90, 72, 80);                               // the last still down, but long since
    window.play(0x90, 20, 80);
  });
  assert.equal(await p.textContent('.ns-status'), 'Too low for the staff');
  assert.equal(music(await kept(p))[0], 'D5:24 F#5:24 A4+C#5+E5:24 Bb4:24 C5:24 r:24 r:48');
  await p.reload();
  await p.waitForSelector('button:text-is("MIDI")[aria-pressed="true"]');
  await p.click('button:text-is("MIDI")');
  await p.reload();
  await p.waitForSelector('.ns[data-drawn]');
  assert.equal(await p.getAttribute('button:text-is("MIDI")', 'aria-pressed'), 'false');
  await done(p);
});

test('Print makes clean pages of just the music, on one page if it can be', async () => {
  const p = await fresh({ viewport: { width: 1280, height: 900 } });
  await p.fill('[aria-label="Title"]', 'Cluck Old Hen');
  await p.fill('[aria-label="Composer"]', 'Traditional');
  await p.keyboard.press('Enter');
  await type(p, '4 a b a g e g a b Control+Shift+ArrowLeft r r r');
  const pages = async (how) => {
    assert.equal(await printed(p, undefined, how), 'Cluck Old Hen');
    return p.evaluate(() => [...document.querySelectorAll('.ns-print > div')].map((x) => ({ staves: x.querySelectorAll('.staffline').length, size: x.querySelector('svg').getAttribute('viewBox').split(' ')[2], text: [...x.querySelectorAll('text')].map((y) => y.textContent).join('|') })));
  };
  const one = await pages();
  assert.deepEqual(one.map((x) => [x.staves, x.size]), [[1, '1020']]);
  assert.match(one[0].text, /Cluck Old Hen.*Traditional/);
  assert.equal(await p.title(), 'Cluck Old Hen · Mr. Washburn Notation Station');
  // On paper there's nothing else, and it's the width of the page.
  await p.emulateMedia({ media: 'print' });
  assert.deepEqual(await p.evaluate(() => [...document.body.children].filter((x) => x.getBoundingClientRect().height).map((x) => x.className)), ['ns-print']);
  assert.equal(await p.evaluate(() => document.querySelector('.ns-print svg').getBoundingClientRect().width), 1280);
  await p.emulateMedia({ media: 'screen' });
  // Longer: a bit smaller to stay on one page, and when it can't, as big as ever on two.
  const long = async (times) => { await type(p, 'Control+a Control+c'); for (let k = 0; k < times; k++) await type(p, 'End Control+v'); };
  await long(1);
  await long(3);
  const more = await pages(() => p.keyboard.press('Control+p'));
  assert.deepEqual([more.map((x) => x.staves), Number(more[0].size) >= 1020], [[8], true]);
  await long(1);
  const two = await pages(() => p.keyboard.press('Control+p'));
  assert.deepEqual([two.length, two.reduce((n2, x) => n2 + x.staves, 0), two[0].size], [2, 16, '1020']);
  await done(p);
});

test('the line stands where the next note lands, in an empty measure and while the drawing catches up', async () => {
  const p = await fresh({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true });
  const middle = async (what) => { const b = await p.locator(what).boundingBox(); return b.x + b.width / 2; };
  const first = await middle('.ns-line');
  await p.tap('.ns-piano [aria-label="D5"]');
  await settled(p);
  assert.ok(Math.abs(await middle('.ns-band') - first) < 1, 'the first note is where the line was');
  // Every measure empty in turn: at the start of a line, after a repeat sign, in any key, with a pickup.
  const off = await p.evaluate(async () => {
    const T2 = await import('/notation/tune.js'), { sheet } = await import('/notation/draw.js');
    const host = document.createElement('div');
    host.style.width = '900px';
    document.body.append(host);
    const s = await sheet(host), far = [];
    for (const [key, time, pickup] of [[0, [4, 4], 0], [4, [6, 8], 24], [-5, [2, 4], 48]]) {
      const full = T2.newTune({ key, time, measures: 6 });
      T2.setPickup(full, pickup);
      full.measures[2].rs = full.measures[3].re = full.measures[4].rs = true;
      for (let pos = { m: 0, i: 0 }; pos.m < 6;) pos = T2.write(full, pos, { d: 24, p: [{ n: 34, a: T2.readsAs(full, pos, 34) }] }).next;
      await s.draw(full);
      const left = host.getBoundingClientRect().left, notes = [...host.querySelectorAll('.vf-stavenote')];
      let k = 0;
      const lands = full.measures.slice(0, 6).map((M, m) => {
        const r = notes[k].querySelector('.vf-notehead').getBoundingClientRect();
        k += M.ev.length;
        return r.left + r.width / 2 - left - s.boxes[m].x;
      });
      for (let m = 0; m < 6; m++) {
        const one = structuredClone(full);
        one.measures[m].ev = [{ len: T2.cap(full, m), d: 0, dots: 0, p: [], full: true }];
        await s.draw(one);
        far.push(Math.abs(s.column(one, { m, i: 0 }).into - s.boxes[m].x - lands[m]));
        // The rest's own highlight, as it plays, is on the rest.
        const r = [...host.querySelectorAll('.vf-stavenote')][one.measures.slice(0, m).reduce((a, M) => a + M.ev.length, 0)].getBoundingClientRect();
        far.push(Math.abs(s.column(one, { m, i: 0 }).x - (r.left + r.width / 2 - left)));
      }
    }
    // Four notes typed before it's drawn again: each stands in after the last, in order.
    const t = T2.newTune({ time: [2, 4], measures: 2 });
    await s.draw(t);
    const xs = [];
    for (let pos = { m: 0, i: 0 }; pos.m < 1;) { const w = T2.write(t, pos, { d: 24, p: [{ n: 34, a: 0 }] }); xs.push(s.column(t, w.at).into); pos = w.next; }
    host.remove();
    return { far: far.map((x) => Math.round(x * 10) / 10), xs, ends: s.boxes[0].x2, sp: s.boxes[0].sp };
  });
  assert.ok(Math.max(...off.far) < 5, `within half a staff space: ${off.far}`);
  assert.ok(off.xs.length === 4 && off.xs.every((x, k) => x < off.ends && (!k || x > off.xs[k - 1] + off.sp)), `${off.xs}`);
  await done(p);
});

test('an iPad in silent mode plays: the page says it plays music before its first sound', async () => {
  const p = await page({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true });
  // Chromium has no audio session: one that notes what it was when the sound was opened.
  await p.addInitScript(() => {
    const session = { type: 'auto' };
    Object.defineProperty(navigator, 'audioSession', { value: session, configurable: true });
    const Was = window.AudioContext;
    window.opened = [];
    window.AudioContext = class extends Was { constructor(...a) { super(...a); window.opened.push(session.type); } };
  });
  await p.goto(S.mock.base + '/studio/notation/');
  await p.click('button:text-is("New tune")');
  await p.waitForSelector('.ns[data-drawn]');
  assert.deepEqual(await p.evaluate(() => [navigator.audioSession.type, window.opened]), ['auto', []]);
  await p.tap('.ns-piano [aria-label="D5"]');
  assert.deepEqual(await p.evaluate(() => [navigator.audioSession.type, window.opened]), ['playback', ['playback']]);
  await done(p);
});

test('Play goes through the repeat and stops at the end', async () => {
  const p = await fresh({ viewport: { width: 1280, height: 900 } });
  await p.fill('[aria-label="Tempo"]', '300');
  await p.keyboard.press('Enter');
  await p.selectOption('[aria-label="Time signature"]', '2/4');
  await type(p, '5 d f');
  await p.click('[data-id="re"]');
  const heard = await p.evaluate(async () => {
    const s = await import('/notation/store.js');
    await new Promise((ok) => setTimeout(ok, 600));
    const { tune } = await s.get(location.hash.slice(1));
    const P = await import('/notation/perform.js');
    return P.performance(tune).notes.slice(0, 5).map((x) => x.midi);
  });
  assert.deepEqual(heard, [74, 78, 74, 78]);
  await p.keyboard.press('Home');
  await p.click('.ns-play');
  await p.waitForSelector('.ns-now:not([hidden])');
  await p.waitForFunction(() => document.querySelector('.ns-play').textContent === 'Play', null, { timeout: 20000 });
  await done(p);
});

test('a file from elsewhere opens as a copy, and says what it left out', async () => {
  const p = await page({ viewport: { width: 1280, height: 900 } });
  await p.goto(S.mock.base + '/studio/notation/');
  const note = (s, o, d, more = '') => `<note><pitch><step>${s}</step><octave>${o}</octave></pitch><duration>${d}</duration><voice>1</voice>${more}</note>`;
  const xml = `<score-partwise version="3.1"><movement-title>From Noteflight</movement-title><part-list><score-part id="P1"><part-name>x</part-name></score-part></part-list><part id="P1">
<measure number="1"><attributes><divisions>2</divisions><key><fifths>-1</fifths></key><time><beats>3</beats><beat-type>4</beat-type></time></attributes><direction><direction-type><words>Slow</words></direction-type><sound tempo="90"/></direction>
${note('B', 4, 5)}${note('C', 5, 1, '<notations><articulations><falloff/></articulations></notations>')}<backup><duration>6</duration></backup><note><pitch><step>C</step><octave>4</octave></pitch><duration>6</duration><voice>2</voice></note></measure></part></score-partwise>`;
  await p.setInputFiles('input[type="file"]', { name: 'a.musicxml', mimeType: 'application/xml', buffer: Buffer.from(xml) });
  await p.waitForSelector('.ns[data-drawn]');
  assert.equal(await p.textContent('.status'), 'Opened a copy without some marks on notes');
  const t = await kept(p);
  assert.deepEqual(t.measures[0].texts, [{ t: 0, text: 'Slow' }]);
  assert.deepEqual([t.title, t.key, t.tempo, ...music(t), ...music(T.line(t, 1))], ['From Noteflight', -1, 90, 'B4:96~ B4:24 C5:24', 'C4:144']);
  // It ends with a full measure, so what comes after is a new one for him to go on in, there to stay once he writes in it.
  await type(p, 'End ArrowRight');
  assert.equal((await kept(p)).measures.length, 1);
  await type(p, 'd');
  assert.deepEqual(music(await kept(p)), ['B4:96~ B4:24 C5:24', 'D5:24 r:24 r:48 r:48']);
  await p.click('a:text-is("‹ Tunes")');
  await p.setInputFiles('input[type="file"]', { name: 'b.xml', mimeType: 'application/xml', buffer: Buffer.from('<html/>') });
  await p.waitForFunction(() => /Couldn’t open b.xml/.test(document.querySelector('.status').textContent));
  await done(p);
});

test('each studio tool that takes MusicXML takes the file as it’s written', async () => {
  assert.ok(file, 'the file from the keyboard test');
  const p = await page({ viewport: { width: 1200, height: 1000 } });
  await p.goto(S.mock.base + '/studio/notation/');
  const got = await p.evaluate(async (xml) => {
    const { parseXML, slimXML, pieceInfo } = await import('/lesson/score.js');
    const { melody } = await import('/studio/tunes/melody.js');
    const { snippet, draw } = await import('/hall-of-fame/music.js');
    const { sheet, playerNumbers } = await import('/oldtime/sheet.js');
    const box = document.createElement('div');
    box.style.width = '800px';
    document.body.append(box);
    const few = snippet(xml);
    await draw(box, few);
    const old = await sheet(box, slimXML(xml));
    return { tune: melody(parseXML(xml)), few: [few.title, few.bars], numbers: playerNumbers(parseXML(xml)), measures: old.measures, lesson: pieceInfo(slimXML(xml)), drawn: box.querySelectorAll('svg').length };
  }, file);
  assert.deepEqual([got.tune.name, got.tune.bpm], ['Rabbits & <Reels>', 100]);
  assert.deepEqual(got.tune.notes.slice(0, 6), [[69, 0.25], [67, 0.25], [66, 0.5], [69, 0.75], [71, 0.25], [69, 0.5]]);
  assert.deepEqual(got.few, ['Rabbits & <Reels>', 4]);
  assert.deepEqual(got.numbers.slice(0, 3), [0, 1, 2]);     // a pickup isn't a measure
  assert.equal(got.measures, got.numbers.at(-1));
  assert.deepEqual([got.lesson.title, got.lesson.parts], ['Rabbits & <Reels>', ['Melody']]);
  assert.equal(got.drawn, 2);
  await done(p);
});
