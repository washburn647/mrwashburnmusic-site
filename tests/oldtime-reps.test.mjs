/* Recording a tune rep by rep in the Old Time Corner's studio (studio/oldtime/record.js, cut.js,
   takes.js), which the page plays round and round (oldtime/reps.js, stretch.js, player.js): what a rep
   tune may hold, the order its reps play in, End, the audio thread's reps at any speed, cutting takes
   into reps and the recordings made from the picks; and in Chromium, recording two instruments with a
   made-up microphone, picking, the tune taking them, and the page going round till End. Nothing here is Kyle's playing. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

const C = await import('../oldtime/clean.js');
const R = await import('../oldtime/reps.js');
const S = await import('../oldtime/stretch.js');
const T = await import('../notation/tune.js');
const K = await import('../studio/oldtime/cut.js');
const P = await import('../studio/oldtime/tune.js');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const TUNE = {
  id: 'reel', title: 'Reel', key: 'D', bpm: 120, beats: 2, start: 1, secs: 30,
  reps: { len: 8, tail: 2, keep: { fiddle: 2, banjo: 3 } },
  stems: { fiddle: '/api/live/oldtime/0123456789abcdef.mp3', banjo: '/api/live/oldtime/fedcba9876543210.mp3' },
  parts: [{ name: 'A', chords: ['D', 'G', 'D', 'A'] }], form: ['A', 'A'],
};
const one = (patch) => C.cleanOldTime({ tunes: [{ ...TUNE, ...patch }] });

/* A tune in Notation Station: D major, 2/4, |: D G D A :|, at 120 (or once through, without the repeat). */
function reel(again = true) {
  const t = T.newTune({ title: 'Test Reel', time: [2, 4], tempo: 120, measures: 4, key: 2 });
  let pos = { m: 0, i: 0 };
  for (const n of [36, 38, 40, 38, 39, 41, 40, 38]) pos = T.write(t, pos, { ...T.valueOf(48), p: [{ n, a: 0 }] }).next;
  ['D', 'G', 'D', 'A'].forEach((c, m) => T.setChord(t, { m, t: 0 }, c));
  if (again) { t.measures[0].rs = true; t.measures[3].re = true; }
  return t;
}

test('a rep tune: how long a rep is, its tail and each instrument’s keepers, and nothing else', () => {
  const got = one({}).tunes[0];
  assert.deepEqual(Object.keys(got).slice(0, 7), ['id', 'title', 'key', 'bpm', 'beats', 'start', 'reps']);
  assert.deepEqual(got.reps, { len: 8, gap: 0, tail: 2, keep: { fiddle: 2, banjo: 3 } });
  assert.equal(one({ bars: [1, 2, 3] }).tunes[0].bars, undefined, 'its measures are the tempo’s');
  for (const reps of [{ len: 0, keep: { fiddle: 1, banjo: 1 } }, { len: 8, keep: { fiddle: 1 } }, { len: 8, keep: { fiddle: 0, banjo: 1 } },
    { len: 8, keep: { fiddle: 1.5, banjo: 1 } }, { len: 8, keep: { fiddle: 25, banjo: 1 } }, { len: 8, tail: 30, keep: { fiddle: 1, banjo: 1 } }, { len: 8, gap: 1, keep: { fiddle: 1, banjo: 1 } }, 'x']) {
    assert.match(String(one({ reps })), /reps/, JSON.stringify(reps));
  }
  assert.deepEqual(one({ reps: { len: 8.123456, keep: { fiddle: 1, banjo: 2, bass: 4 } } }).tunes[0].reps, { len: 8.1235, gap: 0, tail: 0, keep: { fiddle: 1, banjo: 2 } });
});

test('the order: the intro, each instrument’s keepers in turns of its own, and End brings the outros', () => {
  const rand = (() => { let x = 7; return () => ((x = (x * 16807) % 2147483647) / 2147483647); })();
  const p = R.planOf(TUNE, rand);
  assert.equal(p.segs[0], null);
  const fiddle = p.segs.slice(1, 9).map((s) => s[0]), banjo = p.segs.slice(1, 10).map((s) => s[2]);
  for (let k = 0; k < 8; k += 2) assert.deepEqual([...fiddle.slice(k, k + 2)].sort(), [0, 1], 'every keeper once a turn');
  for (let k = 0; k < 9; k += 3) assert.deepEqual([...banjo.slice(k, k + 3)].sort(), [0, 1, 2]);
  for (let k = 1; k < banjo.length; k++) assert.notEqual(banjo[k], banjo[k - 1], 'never the same one twice running');
  assert.ok(p.segs.slice(1).every((s) => s[1] === -1 && s[3] === -1), 'no guitar or bass');
  assert.deepEqual(p.outro, [2, -1, 3, -1, -1]);

  // Where everything is: the intro from 0 (its downbeat at 1), rep k at 1 + 8k.
  assert.deepEqual([R.repStart(p, 0), R.repStart(p, 1), R.repStart(p, 2)], [0, 9, 17]);
  assert.deepEqual([R.repAt(p, 0), R.repAt(p, 8.9), R.repAt(p, 9), R.repAt(p, 24.9)], [0, 0, 1, 2]);
  assert.equal(R.sourceAt(p, 0, 3), 3, 'the intro as it is');
  assert.equal(R.sourceAt(p, 0, 10), 1 + 8 * (1 + p.segs[1][0]) + 1, 'a keeper from its slot');
  assert.equal(R.sourceAt(p, 1, 10), -1, 'no guitar');

  // End: the next rep, or the one after when it's too near.
  assert.equal(R.endAt(p, 10), 2);
  assert.equal(R.endAt(p, 16), 3);
  p.end = 2;
  assert.equal(R.lengthOf(p), 17 + 8 + 2);
  assert.equal(R.sourceAt(p, 2, 18), 1 + 8 * 4 + 1, 'the banjo’s outro after its three keepers');
  assert.equal(R.sourceAt(p, 2, 26), 1 + 8 * 4 + 9, 'into its tail');
  assert.equal(R.sourceAt(p, 2, 27.5), -1, 'then nothing');

  // Timed for the page: once through, so many times over, at the reps' pace.
  const t = R.timed(TUNE, 3);
  assert.equal(t.form.length, 6);
  assert.equal(t.bpm, 16 * 60 / 8);
});

test('the audio thread plays each rep from its slot, faded across, at any speed', () => {
  const rate = 2000, pre = 0.5, len = 1, gap = 0.1, tail = 0.5;
  // Each slot of a recording is its own level, what came after it too: the intro 0.1, the keepers 0.2, 0.3, the outro 0.9.
  const stem = (levels) => Float32Array.from({ length: Math.round((pre + (len + gap) * (levels.length - 1) + len + tail) * rate) }, (_, i) => {
    const t = i / rate;
    return levels[Math.min(levels.length - 1, Math.max(0, Math.floor((t - pre) / (len + gap))))];
  });
  const e = new S.Stretch(rate);
  e.load([stem([0.1, 0.2, 0.3, 0.9]), null, stem([-0.1, -0.2, -0.9])]);
  const plan = { pre, len, gap, tail, segs: [null, [1, -1, 0], [0, -1, 0], [1, -1, 0], [0, -1, 0]], outro: [2, -1, 1], end: -1 };
  e.plan(plan);
  const heard = (speed, secs) => {
    e.start(0, speed);
    const n = Math.round(secs * rate), outs = [new Float32Array(n), null, new Float32Array(n)];
    for (let i = 0; i < n; i += 128) e.fill(outs, i, Math.min(128, n - i));
    return outs;
  };
  let [f, , b] = heard(1, 5.5);
  const at = (o, t) => Math.round(o[Math.round(t * rate)] * 100) / 100;
  assert.deepEqual([at(f, 1), at(f, 2), at(f, 3), at(f, 4), at(f, 5)], [0.1, 0.3, 0.2, 0.3, 0.2], 'the fiddle’s keepers in its order');
  assert.deepEqual([at(b, 1), at(b, 2), at(b, 3)], [-0.1, -0.2, -0.2]);
  // Across a rep's start: from one to the other, with no jump.
  let step = 0;
  for (let i = Math.round(1.4 * rate); i < Math.round(1.6 * rate); i++) step = Math.max(step, Math.abs(f[i] - f[i - 1]));
  assert.ok(step < 0.06, `faded across: ${step}`);

  // End: the outro on rep 3, its tail, then silence; and it's that long.
  plan.end = 3;
  e.plan(plan);
  assert.equal(e.length, Math.round((pre + 3 * len + len + tail) * rate));
  [f, , b] = heard(1, 6);
  assert.deepEqual([at(f, 3), at(f, 4), at(f, 4.7), at(f, 5.2)], [0.2, 0.9, 0.9, 0]);
  assert.deepEqual([at(b, 4), at(b, 4.7)], [-0.9, -0.9]);

  // Slower: the same reps, in the same order, as it goes by at half the speed.
  e.end(-1);
  [f] = heard(0.5, 6);
  assert.deepEqual([at(f, 2), at(f, 4), at(f, 5.9)], [0.1, 0.3, 0.2]);
});

test('takes are cut into reps on the beat, picked, and made into each instrument’s recording', () => {
  const t = reel();
  assert.deepEqual(K.repOf(t, 120), { len: 8, pick: 0, beat: 0.5, bar: 1 }, 'eight measures of two at 120');
  assert.equal(K.repOf(t, 240).len, 4);

  // Takes: at 100 samples a second, each rep's samples its own number (1, 2, 3...), after a lead.
  const rate = 100, len = 2;
  const take = (id, inst, reps, lead = 50, after = 30) => {
    const pcm = new Int16Array(lead + reps * len * rate + after);
    for (let i = 0; i < pcm.length; i++) pcm[i] = i < lead ? 100 : Math.min(reps, 1 + Math.floor((i - lead) / (len * rate))) * 1000 + (i >= lead + reps * len * rate ? 500 : 0);
    return { id, tune: 'x', inst, created: 1, rate, pcm, down: lead, len, bpm: 120 };
  };
  const a = take('a', 'fiddle', 4), b = take('b', 'fiddle', 2, 120), c = take('c', 'banjo', 3);
  assert.equal(K.repsIn(a), 4);
  assert.equal(K.repsIn(a, 0.4), 3, 'lined up later: the last one isn’t whole');
  assert.deepEqual(K.firstPicks(a), { intro: ['a', 0], outro: ['a', 3], keep: [['a', 1], ['a', 2]] });
  assert.deepEqual(K.firstPicks(b), { intro: ['b', 0], outro: ['b', 1], keep: [['b', 0], ['b', 1]] });
  let p = K.toggle(K.firstPicks(a), 'keep', ['b', 1]);
  p = K.toggle(p, 'keep', ['a', 1]);
  assert.deepEqual(p.keep, [['a', 2], ['b', 1]]);
  assert.equal(K.has(p, 'intro', ['a', 0]), true);
  assert.equal(K.toggle(p, 'intro', ['a', 0]).intro, null);
  assert.deepEqual(K.usable({ ...p, keep: [...p.keep, ['gone', 0], ['a', 9]] }, [a, b], len).keep, p.keep, 'gone or past the end: left out');
  assert.equal(K.whole(K.usable(p, [a, b], 4)), false, 'another tempo’s');

  const made = K.cut({ fiddle: p, banjo: K.firstPicks(c), bass: { intro: ['a', 0] } }, [a, b, c], len);
  assert.deepEqual(Object.keys(made.stems), ['fiddle', 'banjo'], 'only whole picks');
  assert.deepEqual(made.keep, { fiddle: 2, banjo: 1 });
  assert.equal(made.pre, 0.5, 'as much lead as every intro has');
  assert.equal(made.tail, 0.3);
  const f = made.stems.fiddle, v = (x, s) => Math.round(x[Math.round(s * rate)] * 32768);
  assert.equal(made.gap, K.GAP);
  assert.equal(f.length, 50 + 3 * 205 + 200 + 30, 'each rep with what came after it, but the outro');
  assert.deepEqual([v(f, 0.3), v(f, 1), v(f, 2.53), v(f, 3), v(f, 5), v(f, 7), v(f, 8.8)], [100, 1000, 2000, 3000, 2000, 4000, 4500], 'lead, intro and on, keepers (a 3, b 2), outro and its tail');
  const g = made.stems.banjo;
  assert.deepEqual([v(g, 1), v(g, 3), v(g, 5)], [1000, 2000, 3000]);
  assert.equal(K.cut({ fiddle: { intro: ['a', 0] } }, [a], len), null, 'nothing whole');
});

test('what’s played along with: the chords once through the form, or its sheet music when that’s once through', () => {
  assert.deepEqual(K.onceOf(['A', 'A', 'B', 'B', 'A', 'A', 'B', 'B']), ['A', 'A', 'B', 'B']);
  assert.deepEqual(K.onceOf(['A', 'A', 'B', 'B', 'A']), ['A', 'A', 'B', 'B', 'A']);
  const t = K.chordTune({ beats: 2, bpm: 110, form: ['A', 'B', 'A', 'B'], parts: [{ name: 'A', chords: ['D', 'D / A /'] }, { name: 'B', chords: ['3/4 / / G', 'x'] }] });
  assert.deepEqual(t.measures.map((m) => m.chords.map((c) => [c.t, c.name])), [[[0, 'D']], [[0, 'D'], [96, 'A']], [[0, 'A'], [96, 'G']], [[0, 'G']]], 'the one still going where a measure has none');
  assert.deepEqual(K.repOf(t, 120), { len: 5.5, pick: 0, beat: 0.5, bar: 1 }, 'two, four, three and two beats');
  assert.deepEqual(P.partsOf(reel(false)).form, ['A'], 'sheet music once through: it plays the tune too');
});

/* ---------- In Chromium ---------- */

let mock, browser;
before(async () => {
  mock = await startMock({ headers: true });
  browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
});
after(async () => { await browser?.close(); await mock?.close(); });

test('recording two instruments, picking, sending, and the page going round till End', async () => {
  const ctx = await browser.newContext({ permissions: ['microphone'], viewport: { width: 1280, height: 900 } });
  const files = new Map(), errors = [];
  let published = null;
  await ctx.route(/\/studio\/api\/live\/oldtime\/\w+\.(mp3|musicxml)$/, (r) => { files.set(r.request().url().split('/').pop(), r.request().postDataBuffer()); r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await ctx.route('**/studio/api/live/oldtime', (r) => { published = JSON.parse(r.request().postData()); r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await ctx.route(/\/api\/live\/oldtime\/\w+\.(mp3|musicxml)$/, (r) => {
    if (r.request().url().includes('/studio/')) return r.fallback();
    const id = r.request().url().split('/').pop();
    return r.fulfill({ contentType: id.endsWith('mp3') ? 'audio/mpeg' : 'application/xml', body: files.get(id) });
  });
  ctx.on('page', (p) => {
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  });
  let p = await ctx.newPage();
  await p.goto(mock.base + '/studio/oldtime/');
  await p.evaluate(() => {
    localStorage.setItem('studio-oldtime-draft', JSON.stringify({ tunes: [{ id: 'test-reel', title: 'Test Reel', key: 'D', bpm: 120, beats: 2, start: 0, secs: 0, stems: {}, mix: {},
      parts: [{ name: 'A', chords: ['D', 'G', 'D', 'A'], rows: [], score: '' }], form: ['A', 'A'] }] }));
    localStorage.setItem('studio-oldtime-tune', 'test-reel');
  });
  await p.reload();
  await p.click('.stems button:text-is("Record")');
  await p.waitForSelector('.rec-dlg');
  assert.equal(await p.inputValue('.rec-dlg [aria-label=Tempo]'), '120', 'the tune’s tempo');
  assert.equal(await p.locator('.rec-mix [aria-label="Tune volume"]').count(), 0, 'no sheet music: only chords');
  assert.equal(await p.inputValue('.rec-dlg [aria-label=Count-in]'), '4', 'two measures');
  await p.fill('.rec-dlg [aria-label=Tempo]', '240');
  await p.press('.rec-dlg [aria-label=Tempo]', 'Enter');
  await p.selectOption('.rec-dlg [aria-label=Count-in]', '2');
  await p.waitForSelector('.rec-btn:not([disabled])', { timeout: 20000 });

  // The fiddle, a few reps (2 s each); the count-in, then the rep it's on.
  const record = async (secs, space = false) => {
    if (space) await p.keyboard.press('Space'); else await p.click('.rec-btn');
    await p.waitForFunction(() => /^Rep \d/.test(document.querySelector('.rec-big').textContent), null, { timeout: 5000 });
    assert.equal(await p.getAttribute('.rec-big', 'class'), 'rec-big rolling', 'on the take');
    await p.waitForTimeout(secs * 1000);
    if (space) await p.keyboard.press('Space'); else await p.click('.rec-btn');
    await p.waitForFunction(() => /^Kept/.test(document.querySelector('.rec-say').textContent));
  };
  // The microphone turned up, and the space bar to record and stop.
  await p.locator('.rec-dlg [aria-label="Mic level"]').fill('6');
  await p.locator('.rec-dlg [aria-label="Mic level"]').dispatchEvent('change');
  assert.equal(await p.textContent('.rec-db'), '+6 dB');
  assert.equal(await p.evaluate(() => localStorage.getItem('studio-record-boost')), '6');
  await p.locator('.rec-dlg h2').click();
  await record(6.6, true);
  assert.ok(await p.evaluate(() => { const c = document.querySelector('.rec-group[data-inst=fiddle] .rec-rep canvas'); return c.width > 96; }), 'the first rep shows its lead-in');
  const n = await p.locator('.rec-group[data-inst=fiddle] .rec-rep').count(), many = (k) => `${k} ${k === 1 ? 'keeper' : 'keepers'}`;
  assert.ok(n >= 3, `${n} reps`);
  assert.equal(await p.textContent('.rec-group[data-inst=fiddle] h3 small'), `intro · ${many(n - 2)} · outro`, 'first picks');

  // The banjo, hearing the fiddle; and its keepers picked.
  await p.selectOption('.rec-dlg select >> nth=0', 'banjo');
  assert.equal(await p.locator('.rec-mix [aria-label="Fiddle volume"]').count(), 1);
  await record(7);
  const m = await p.locator('.rec-group[data-inst=banjo] .rec-rep').count();
  await p.click('[aria-label="Keep, take 1, rep 1"] >> nth=0');
  assert.equal(await p.textContent('.rec-group[data-inst=banjo] h3 small'), `intro · ${many(m - 1)} · outro`);
  // Listening to a rep, and stopping it.
  await p.click('[aria-label="Play take 1, rep 2"] >> nth=0');
  await p.waitForSelector('.rec-rep.on');
  await p.click('[aria-label="Stop take 1, rep 2"] >> nth=0');
  await p.waitForSelector('.rec-rep.on', { state: 'detached' });
  // Kept on the device.
  const kept = await p.evaluate(async () => { const s = await import('/studio/oldtime/takes.js'); return { takes: (await s.takesOf('test-reel')).length, desk: await s.deskOf('test-reel') }; });
  assert.equal(kept.takes, 2);
  assert.equal(kept.desk.tempo, 240);
  assert.equal(kept.desk.picks.banjo.keep.length, m - 1);

  await p.click('button:text-is("Use these takes")');
  await p.waitForSelector('.rec-dlg', { state: 'detached', timeout: 30000 });
  assert.equal(files.size, 2, 'two recordings uploaded');
  // The tune: its recordings and reps, once through, the recording's timing.
  await p.waitForFunction(() => /Recorded rep by rep/.test(document.querySelector('.timing').textContent));
  assert.match(await p.textContent('.status'), /Recorded/);
  // Each keeper on its own: one of the banjo's taken out (but never the last one).
  assert.equal(await p.locator('.reps-row[data-inst=banjo] .keeper').count(), m - 1);
  await p.click('[aria-label="Take out banjo keeper 1"]');
  assert.equal(await p.locator('.reps-row[data-inst=banjo] .keeper.out').count(), 1);
  if (m - 1 === 2) assert.equal(await p.isDisabled('[aria-label="Take out banjo keeper 2"]'), true);
  await p.click('[aria-label="Play banjo keeper 2"]');
  await p.waitForSelector('.rep-hear.on');
  await p.click('[aria-label="Play banjo keeper 2"]');
  await p.click('button:text-is("Publish to site")');
  await p.waitForFunction(() => /Published/.test(document.body.textContent));
  const tune = published.tunes.find((x) => x.id === 'test-reel');
  assert.deepEqual(tune.form, ['A']);
  assert.deepEqual(tune.reps.keep, { fiddle: n - 2, banjo: m - 1 });
  assert.deepEqual(tune.reps.off, { banjo: [0] });
  assert.equal(tune.bpm, 240);
  assert.equal(tune.reps.len, 2);
  assert.ok(Math.abs(tune.start - 0.5) < 0.01, `the count-in's last beats (two here) come first: ${tune.start}`);
  assert.equal(tune.bars, undefined);

  // Another day, the guitar alone (the others' takes gone from this device): it joins them.
  await p.evaluate(async () => { const s = await import('/studio/oldtime/takes.js'); for (const t of await s.takesOf('test-reel')) await s.dropTake(t.id); });
  await p.click('.stems button:text-is("Record")');
  await p.waitForSelector('.rec-btn:not([disabled])', { timeout: 20000 });
  await p.selectOption('.rec-dlg select >> nth=0', 'guitar');
  await record(5);
  await p.click('button:text-is("Use these takes")');
  await p.waitForSelector('.rec-dlg', { state: 'detached', timeout: 30000 });
  await p.click('button:text-is("Publish to site")');
  await p.waitForFunction(() => /Published/.test(document.body.textContent));
  const both = published.tunes.find((x) => x.id === 'test-reel');
  assert.deepEqual(Object.keys(both.stems).sort(), ['banjo', 'fiddle', 'guitar']);
  assert.equal(both.stems.fiddle, tune.stems.fiddle, 'the fiddle as it was');
  assert.deepEqual(both.reps.off, { banjo: [0] });
  assert.equal(both.start, tune.start, 'from the same start');

  // The page: round and round, End, and it stops after the outro.
  const [q] = await Promise.all([ctx.waitForEvent('page'), p.click('a:text-is("Try")')]);
  p = q;
  await p.waitForSelector('#play:not([disabled])', { timeout: 20000 });
  assert.equal(await p.isVisible('#end'), true);
  assert.equal(await p.isVisible('#seek'), false, 'no end to seek to');
  await p.click('#play');
  await p.waitForTimeout(4500);
  assert.equal(await p.getAttribute('#play', 'aria-label'), 'Pause');
  assert.ok(await p.locator('#chart .measure.on').count(), 'a measure lit');
  await p.click('#end');
  assert.equal(await p.getAttribute('#end', 'aria-pressed'), 'true');
  await p.click('#end');
  assert.equal(await p.getAttribute('#end', 'aria-pressed'), 'false', 'again: on as before');
  await p.click('#end');
  await p.waitForFunction(() => document.querySelector('#play').getAttribute('aria-label') === 'Play', null, { timeout: 12000 });
  assert.equal(await p.getAttribute('#end', 'aria-pressed'), 'false');
  await ctx.close();
  assert.deepEqual(errors, []);
});

test('the microphone picked stays picked', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  // Two microphones; a browser that, like Chrome on Windows, gives the default one for a microphone only wished for.
  await p.addInitScript(() => {
    const mics = [{ kind: 'audioinput', deviceId: 'one', label: 'Laptop mic' }, { kind: 'audioinput', deviceId: 'two', label: 'USB mic' }];
    window.asked = [];
    navigator.mediaDevices.enumerateDevices = async () => mics;
    navigator.mediaDevices.getUserMedia = async ({ audio }) => {
      window.asked.push(audio.deviceId || null);
      const stream = new AudioContext().createMediaStreamDestination().stream, track = stream.getAudioTracks()[0], was = track.getSettings.bind(track);
      track.getSettings = () => ({ ...was(), deviceId: audio.deviceId?.exact || 'one' });
      return stream;
    };
  });
  await p.goto(mock.base + '/studio/oldtime/');
  await p.evaluate(() => {
    localStorage.setItem('studio-oldtime-draft', JSON.stringify({ tunes: [{ id: 'test-reel', title: 'Test Reel', key: 'D', bpm: 120, beats: 2, start: 0, secs: 0, stems: {}, mix: {},
      parts: [{ name: 'A', chords: ['D', 'G', 'D', 'A'], rows: [], score: '' }], form: ['A'] }] }));
    localStorage.setItem('studio-oldtime-tune', 'test-reel');
  });
  await p.reload();
  await p.click('.stems button:text-is("Record")');
  await p.waitForSelector('.rec-mics option[value=two]', { state: 'attached' });
  await p.selectOption('.rec-mics', 'two');
  await p.waitForFunction(() => window.asked.some((x) => x?.exact === 'two'));
  await p.waitForTimeout(300);
  assert.equal(await p.inputValue('.rec-mics'), 'two');
  await p.click('.rec-dlg button:text-is("Close")');
  await p.click('.stems button:text-is("Record")');
  await p.waitForSelector('.rec-mics option[value=two]', { state: 'attached' });
  await p.waitForTimeout(300);
  assert.equal(await p.inputValue('.rec-mics'), 'two', 'and next time');
  await ctx.close();
});
