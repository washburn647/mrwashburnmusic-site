/* The Old Time Corner (oldtime/, studio/oldtime/): what a tune may hold (clean.js), where its
   measures fall (timing.js), the Worker's uploads and publishing, and in Chromium the page (the
   list, playing along with the sliders, the jam, the chords and form following along, the sheet
   music, the studio's Try, slower and faster, the stick figures, crooked tunes) and the studio
   (a new tune, uploads, phrases and odd measures, tapping the measures and tapping from partway,
   sheet music, Publish). The recordings here are made-up tones, never Kyle's. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register, createRequire } from 'node:module';
import { startMock, fixed } from './mock-server.mjs';

register('./cf-loader.mjs', import.meta.url);
const W = await import('../worker/index.js');
const C = await import('../oldtime/clean.js');
const T = await import('../oldtime/timing.js');
const X = await import('../studio/oldtime/text.js');
const S = await import('../oldtime/stretch.js');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const FIXTURE = fixed('oldtime/oldtime.json');
const SCORE = fs.readFileSync(new URL('fixtures/oldtime/test-tune.musicxml', import.meta.url), 'utf8');
const TUNE = {
  id: 'over-the-waterfall', title: 'Over the Waterfall', key: 'D', bpm: 100, beats: 2, start: 1, secs: 40,
  stems: { fiddle: 'over-the-waterfall-fiddle.mp3', banjo: '/api/live/oldtime/0123456789abcdef.mp3' },
  parts: [{ name: 'A', chords: ['D', 'D', 'G', 'D A'] }, { name: 'B', chords: ['D', 'C', 'G', 'D'] }],
  form: ['A', 'A', 'B', 'B'],
};
const one = (patch) => C.cleanOldTime({ tunes: [{ ...TUNE, ...patch }] });

/* A recording: a mono 16-bit WAV, a tone while on(t) says. */
function wav(secs, on = () => true, freq = 440, rate = 8000) {
  const n = Math.round(secs * rate);
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVE', 8); b.write('fmt ', 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(on(i / rate) ? Math.round(0.3 * 32767 * Math.sin((2 * Math.PI * freq * i) / rate)) : 0, 44 + i * 2);
  return b;
}
const FREQ = { fiddle: 660, guitar: 330, banjo: 494, bass: 110, dulcimer: 587 };

/* ---------- The rules ---------- */

test('a tune is checked: what it needs, what it may have, and nothing else kept', () => {
  assert.deepEqual(C.cleanOldTime(FIXTURE), FIXTURE, "the tests' copy");
  assert.deepEqual(C.cleanOldTime({ tunes: [] }), { tunes: [] });
  for (const bad of [null, [], {}, { tunes: 'x' }, { tunes: Array(301).fill(TUNE) }]) assert.equal(typeof C.cleanOldTime(bad), 'string');
  assert.equal(typeof C.cleanOldTime({ tunes: [TUNE, TUNE] }), 'string', 'two with one id');
  const cases = [
    [{ id: 'Bad Id' }, /id/], [{ title: ' ' }, /title/], [{ stems: {} }, /recording/],
    [{ stems: { fiddle: '../x.mp3' } }, /recording/], [{ stems: { fiddle: '/api/live/oldtime/zz.mp3' } }, /recording/],
    [{ stems: { fiddle: '/api/live/oldtime/0123456789abcdef.musicxml' } }, /recording/], [{ stems: { fiddle: 'x.wav' } }, /recording/],
    [{ secs: 0 }, /recording/], [{ bpm: 0 }, /tempo/], [{ bpm: 400 }, /tempo/], [{ bpm: '' }, /tempo/], [{ beats: 5 }, /beats/],
    [{ start: 41 }, /start/], [{ start: -1 }, /start/], [{ parts: [] }, /parts/],
    [{ parts: [{ name: 'a', chords: ['D'] }] }, /part/], [{ parts: [{ name: 'A', chords: [] }] }, /part/],
    [{ parts: [{ name: 'A', chords: ['D'] }, { name: 'A', chords: ['G'] }] }, /part/],
    [{ form: [] }, /form/], [{ form: ['A', 'C'] }, /form/], [{ bars: [1, 3, 2] }, /measures/], [{ bars: [1, 50] }, /measures/],
    [{ score: 'x.mp3' }, /sheet music/], [{ score: '/api/live/oldtime/0123456789abcdef.mp3' }, /sheet music/],
  ];
  for (const [patch, why] of cases) assert.match(String(one(patch)), why, JSON.stringify(patch));

  // What is kept, in order, and what isn't.
  const got = one({
    extra: 1, hidden: 'yes', title: ' Over  the <b>Waterfall</b> ', mix: { fiddle: 0.7, banjo: 0.333, bass: 1 },
    parts: [{ name: 'A', chords: ['D', 'D', 'G', 'D A'], score: '1-3, 5', extra: 1 }, { name: 'B', chords: ['D', 'C', 'G', 'D'], score: 'all' }],
    bars: [1, 2.2, 3.4], score: '/api/live/oldtime/fedcba9876543210.musicxml',
  }).tunes[0];
  assert.deepEqual(Object.keys(got), ['id', 'title', 'key', 'bpm', 'beats', 'start', 'bars', 'secs', 'stems', 'mix', 'parts', 'form', 'score']);
  assert.equal(got.title, 'Over the b Waterfall /b');
  assert.deepEqual(got.mix, { banjo: 0.33 }, 'the default and a missing recording left out');
  assert.deepEqual(got.parts, [{ name: 'A', chords: ['D', 'D', 'G', 'D A'], score: '1-3, 5' }, { name: 'B', chords: ['D', 'C', 'G', 'D'] }]);
  assert.equal(one({ hidden: true }).tunes[0].hidden, true);
  assert.deepEqual(C.uploadsOf(one({ score: '/api/live/oldtime/fedcba9876543210.musicxml' })), ['0123456789abcdef.mp3', 'fedcba9876543210.musicxml']);

  assert.deepEqual(C.formOf('aabb A2 B\''), ['A', 'A', 'B', 'B', 'A2', "B'"]);
  assert.deepEqual(C.rangeOf('1-3, 5, x, 9-8'), [1, 2, 3, 5]);
  assert.equal(C.fileSrc('a-fiddle.mp3'), '/oldtime/audio/a-fiddle.mp3');
  assert.equal(C.fileSrc('a.musicxml'), '/oldtime/scores/a.musicxml');
  assert.equal(C.fileSrc('/api/live/oldtime/0123456789abcdef.mp3'), '/api/live/oldtime/0123456789abcdef.mp3');
});

test('where the measures fall: from the tempo, or from the measures Kyle tapped', () => {
  const t = FIXTURE.tunes.find((x) => x.id === 'test-tune');
  assert.deepEqual(T.passes(t), [{ part: 'A', first: 0, n: 4, round: 0 }, { part: 'B', first: 4, n: 4, round: 0 }, { part: 'A', first: 8, n: 4, round: 1 }, { part: 'B', first: 12, n: 4, round: 1 }]);
  const ms = T.measures(t);
  assert.equal(ms.length, 16);
  assert.deepEqual(ms[5], { pass: 1, part: 'B', i: 1, chord: 'C', beats: 2 });

  // From the tempo: 120 a minute, 2 a measure, the first downbeat at 2 s.
  const even = T.barTimes({ ...t, bars: undefined }, 16);
  assert.deepEqual([even[0], even[1], even[16]], [2, 3, 18]);
  // Tapped: as tapped, and on past them at the pace of the last few.
  const tapped = T.barTimes({ ...t, bars: [2, 3.2, 4.2, 5.2, 6.2, 7.2] }, 8);
  assert.deepEqual(tapped.map((x) => Math.round(x * 100) / 100), [2, 3.2, 4.2, 5.2, 6.2, 7.2, 8.2, 9.2, 10.2]);

  assert.deepEqual(T.where(even, 1), { m: -1, frac: 0 });
  assert.deepEqual(T.where(even, 7.5), { m: 5, frac: 0.5 });
  assert.equal(T.where(even, 18).m, 16);
  assert.equal(T.beatAt(even, 2, 1), -2);
  assert.equal(T.beatAt(even, 2, 7.5), 11);

  // The sheet music's measures: each part after the last, or its own.
  assert.deepEqual(T.scoreMap(t), { A: [1, 2, 3, 4], B: [5, 6, 7, 8] });
  assert.deepEqual(T.scoreMap({ ...t, parts: [{ ...t.parts[0], score: '1-3, 5' }, t.parts[1]] }), { A: [1, 2, 3, 5], B: [6, 7, 8, 9] });
  assert.equal(T.rangeText([1, 2, 3, 5, 7, 8]), '1-3, 5, 7-8');

  // The studio's click: a count-in at the first measure's pace, then every beat, downbeats marked.
  const beats = T.beatTimes(even, 2);
  assert.deepEqual(beats.slice(0, 6), [{ t: 0, down: true }, { t: 0.5, down: false }, { t: 1, down: true }, { t: 1.5, down: false }, { t: 2, down: true }, { t: 2.5, down: false }]);
  assert.deepEqual(beats.at(-1), { t: 18, down: true });
});

test('the studio reads chords and form as Kyle types them', () => {
  assert.deepEqual(X.chordsOf('D D G D'), ['D', 'D', 'G', 'D']);
  assert.deepEqual(X.chordsOf('| D | G  | D A |'), ['D', 'G', 'D A']);
  assert.deepEqual(X.chordsOf('D | | G'), ['D', '', 'G']);
  assert.deepEqual(X.chordsOf('  '), []);
  assert.equal(X.chordsText(['D', 'G', 'D A']), 'D | G | D A');
  for (const [typed, form, shown] of [['AABB x3', 'AABBAABBAABB', 'AABB ×3'], ['A A B B ×3', 'AABBAABBAABB', 'AABB ×3'],
    ['aabb x2 c', 'AABBAABBC', 'AABB ×2 C'], ['A A2 B', 'AA2B', 'A A2 B'], ['AB', 'AB', 'AB'], ['', '', ''],
    ['(AABB)×2 C', 'AABBAABBC', 'AABB ×2 C'], ['A (BC)x2', 'ABCBC', 'ABCBC'], ['AABB x3 AA', 'AABBAABBAABBAA', 'AABB ×3 AA'], ['(AB', 'AB', 'AB']]) {
    assert.equal(X.formIn(typed).join(''), form, typed);
    assert.equal(X.formText(X.formIn(typed)), shown, typed);
  }
  assert.equal(X.formIn('ABx99').length, 40);

  // Phrases on lines of their own; % the measure before; ×2 the line again; / marks and lengths.
  assert.deepEqual(X.partOf('D | D | G | D\nD | D | A | D'), { chords: ['D', 'D', 'G', 'D', 'D', 'D', 'A', 'D'], rows: [4, 4] });
  assert.deepEqual(X.partOf('D | G || A | D | E'), { chords: ['D', 'G', 'A', 'D', 'E'], rows: [2, 3] });
  assert.deepEqual(X.partOf('D | % | G | %'), { chords: ['D', 'D', 'G', 'G'], rows: [4] });
  assert.deepEqual(X.partOf('D % G'), { chords: ['D', 'D', 'G'], rows: [3] });
  assert.deepEqual(X.partOf('D | G | D | A ×2'), { chords: ['D', 'G', 'D', 'A', 'D', 'G', 'D', 'A'], rows: [4, 4] });
  assert.deepEqual(X.partOf('D D x2 E'), { chords: ['D', 'D', 'D', 'D', 'E'], rows: [2, 2, 1] });
  assert.deepEqual(X.partOf('D / / A | 3/4 G | E / | %'), { chords: ['D / / A', '3/4 G', 'E /', 'E /'], rows: [4] });
  assert.deepEqual(X.partOf('D / / A'), { chords: ['D / / A'], rows: [1] }, 'one measure, though no |');
  assert.deepEqual(X.partOf('3/4 D'), { chords: ['3/4 D'], rows: [1] });
  assert.deepEqual(X.partOf('\n  \n'), { chords: [], rows: [] });
  assert.equal(X.chordsText(['D', 'D', 'G', 'D', 'A'], [2, 3]), 'D | D\nG | D | A');
  assert.equal(X.chordsText(['D', 'G', 'D A'], [2, 1]), 'D | G\n| D A |', 'one measure, not two');
  assert.deepEqual(X.partOf('D | G\n| D A |'), { chords: ['D', 'G', 'D A'], rows: [2, 1] });
  assert.equal(X.chordsText(['D', 'G'], [2]), 'D | G');
  for (const typed of ['D | D | G | D\nD | D | 3/4 A | D', 'A | D / / A\nE']) {
    const p = X.partOf(typed);
    assert.deepEqual(X.partOf(X.chordsText(p.chords, p.rows)), p, `back and forth: ${typed}`);
  }
  assert.deepEqual(X.badMeasures(['D', '20/4 D', 'D / / / / / / / / / / / / / / / / /', '']), [2, 3]);
});

test('a measure as Kyle writes it: chords, beat marks and its own length, on the chart and in time', () => {
  const m = (text, beats = 2) => T.measureOf(text, beats);
  assert.deepEqual(m('D'), { beats: 2, chords: [{ name: 'D', beats: 2 }] });
  assert.deepEqual(m('D A', 4), { beats: 4, chords: [{ name: 'D', beats: 2 }, { name: 'A', beats: 2 }] });
  assert.deepEqual(m('D / / A', 4), { beats: 4, chords: [{ name: 'D', beats: 3 }, { name: 'A', beats: 1 }] });
  assert.deepEqual(m('D / /'), { beats: 3, chords: [{ name: 'D', beats: 3 }] }, 'a crooked measure: as many beats as marks');
  assert.deepEqual(m('3/4 D A'), { beats: 3, chords: [{ name: 'D', beats: 1.5 }, { name: 'A', beats: 1.5 }] });
  assert.deepEqual(m('/ A'), { beats: 2, chords: [{ name: '', beats: 1 }, { name: 'A', beats: 1 }] });
  assert.deepEqual(m('D/F# G'), { beats: 2, chords: [{ name: 'D/F#', beats: 1 }, { name: 'G', beats: 1 }] }, 'a slash chord is a chord');
  assert.deepEqual(m(''), { beats: 2, chords: [] });
  for (const bad of ['20/4 D', '0/4 D', Array(18).fill('D').join(' ')]) assert.equal(m(bad), null, bad);
  assert.deepEqual(T.beatsOf({ chords: ['D', '3/4 G', 'D / / /'] }, 2), [2, 3, 4]);

  // A crooked tune: its third measure is three beats; tempo 120, first downbeat at 1 s.
  const tune = { bpm: 120, beats: 2, start: 1, parts: [{ name: 'A', chords: ['D', 'G', '3/4 D', 'A'] }], form: ['A', 'A'] };
  assert.deepEqual(T.beatList(tune), [2, 2, 3, 2, 2, 2, 3, 2]);
  const times = T.barTimes(tune);
  assert.deepEqual(times, [1, 2, 3, 4.5, 5.5, 6.5, 7.5, 9, 10]);
  assert.equal(T.beatAt(times, T.beatList(tune), 3.25), 4.5);
  assert.equal(T.beatAt(times, T.beatList(tune), 0.5), -1);
  assert.deepEqual(T.beatOf(times, T.beatList(tune), 3.25), { first: 4, n: 3, secs: 0.5 });
  const click = T.beatTimes(times, T.beatList(tune));
  assert.deepEqual(click.filter((b) => b.t >= 3 && b.t < 5).map((b) => [b.t, b.down]), [[3, true], [3.5, false], [4, false], [4.5, true]]);
  // Tapped: the tempo from the beats, and on past the taps a measure's own length.
  assert.equal(T.tappedBpm([1, 2, 3, 4.5, 5.5], T.beatList(tune), 2), 120);
  assert.deepEqual(T.barTimes({ ...tune, bars: [1, 2, 3, 4.5] }).slice(4, 8), [5.5, 6.5, 7.5, 9]);

  // The chart's lines: as Kyle wrote them, or eight at most.
  assert.deepEqual(T.rowsOf({ chords: Array(9).fill('D'), rows: [4, 5] }), [4, 5]);
  assert.deepEqual(T.rowsOf({ chords: Array(9).fill('D'), rows: [4, 4] }), [8, 1], "rows that don't add up are left");
  assert.deepEqual(T.rowsOf({ chords: Array(16).fill('D') }), [8, 8]);
  // Times through the tune, for the form's gaps.
  assert.equal(T.roundOf([...'AABBAABBAABB']), 4);
  assert.equal(T.roundOf([...'AABBAABBAA']), 4);
  assert.equal(T.roundOf([...'AABC']), 4);

  // What's kept: rows that add up; chords that can be read.
  const crooked = one({ parts: [{ name: 'A', chords: ['D', '3/4 D / A', 'G', 'D / / A'], rows: [2, 2] }, { name: 'B', chords: ['D'], rows: [1] }] }).tunes[0];
  assert.deepEqual(crooked.parts, [{ name: 'A', chords: ['D', '3/4 D / A', 'G', 'D / / A'], rows: [2, 2] }, { name: 'B', chords: ['D'] }]);
  assert.match(String(one({ parts: [{ name: 'A', chords: ['D', 'G'], rows: [1, 2] }, TUNE.parts[1]] })), /part/);
  assert.match(String(one({ parts: [{ name: 'A', chords: ['D', '20/4 G'] }, TUNE.parts[1]] })), /chords/);
});

test('slower and faster without changing pitch: every instrument from the same places', () => {
  const rate = 8000;
  const tone = (f, secs = 3) => Float32Array.from({ length: rate * secs }, (_, i) => 0.5 * Math.sin((2 * Math.PI * f * i) / rate));
  const pitch = (o) => { let c = 0; for (let i = 1; i < o.length; i++) if ((o[i - 1] < 0) !== (o[i] < 0)) c++; return c / 2 / (o.length / rate); };
  const e = new S.Stretch(rate);
  e.load([tone(440), null, tone(110)]);
  for (const speed of [1, 0.5, 0.75, 1.2]) {
    e.start(0.5, speed);
    const n = rate;
    const outs = [new Float32Array(n), null, new Float32Array(n)];
    for (let i = 0; i < n; i += 128) e.fill(outs, i, Math.min(128, n - i));
    const steady = (o) => o.subarray(rate * 0.1);
    assert.ok(Math.abs(pitch(steady(outs[0])) - 440) < 3, `fiddle's pitch at ${speed}: ${pitch(steady(outs[0]))}`);
    assert.ok(Math.abs(pitch(steady(outs[2])) - 110) < 3, `bass's pitch at ${speed}`);
    // Smooth: no step bigger than the tone's own.
    let step = 0;
    for (let i = rate * 0.1 + 1; i < n; i++) step = Math.max(step, Math.abs(outs[0][i] - outs[0][i - 1]));
    assert.ok(step < 0.5 * 2 * Math.PI * 440 / rate * 1.05, `smooth at ${speed}`);
    // A second of it has gone by at its speed.
    const at = speed === 1 ? e.read / rate : e.src / rate;
    assert.ok(Math.abs(at - (0.5 + speed)) < 0.06, `where it is at ${speed}: ${at}`);
  }
});

/* ---------- The Worker ---------- */

function memStorage() {
  const m = new Map();
  const clone = (v) => (v === undefined ? undefined : structuredClone(v));
  return {
    m,
    async get(k) { return Array.isArray(k) ? new Map(k.filter((x) => m.has(x)).map((x) => [x, clone(m.get(x))])) : clone(m.get(k)); },
    async put(k, v) { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) m.set(a, clone(b)); else m.set(k, clone(v)); },
    async delete(k) { for (const x of [].concat(k)) m.delete(x); },
  };
}

let signIns = 0;
async function signIn() {
  const pair = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const kid = `oldtime-test-${++signIns}`;
  const jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid };
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init) => (String(url) === 'https://example.cloudflareaccess.com/cdn-cgi/access/certs'
    ? new Response(JSON.stringify({ keys: [jwk] })) : real(url, init));
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const h = enc({ alg: 'RS256', kid });
  const p = enc({ aud: ['aud'], iss: 'https://example.cloudflareaccess.com', exp: Math.floor(Date.now() / 1000) + 600 });
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, new TextEncoder().encode(h + '.' + p));
  return { headers: { 'Cf-Access-Jwt-Assertion': `${h}.${p}.${Buffer.from(sig).toString('base64url')}` }, done: () => { globalThis.fetch = real; } };
}

test('the Worker: uploads (by range too), publishing needs every upload, only the studio changes it', async () => {
  const storage = memStorage();
  const live = new W.Live({ storage }, {});
  const env = { LIVE: { idFromName: (n) => n, get: () => live }, ACCESS_TEAM: 'example.cloudflareaccess.com', ACCESS_AUD: 'aud' };
  const go = (path, init) => W.default.fetch(new Request('https://mrwashburnmusic.com' + path, init), env, { waitUntil() {} });
  const up = '0123456789abcdef', sheet = 'fedcba9876543210';
  const mp3 = new Uint8Array(2.5 * 1024 * 1024).map((_, i) => i % 251);
  mp3.set([0x49, 0x44, 0x33]);
  const tunes = { tunes: [{ ...TUNE, score: `/api/live/oldtime/${sheet}.musicxml` }] };

  assert.equal((await go('/api/live/oldtime.json')).status, 404);
  assert.equal((await go('/studio/api/live/oldtime', { method: 'PUT', body: JSON.stringify(tunes) })).status, 401);
  assert.equal((await go(`/studio/api/live/oldtime/${up}.mp3`, { method: 'PUT', body: mp3 })).status, 401);

  const kyle = await signIn();
  try {
    const put = (path, body) => go(`/studio/api/live/${path}`, { method: 'PUT', headers: kyle.headers, body });
    assert.equal((await put(`oldtime/${up}.mp3`, new Uint8Array([1, 2, 3, 4]))).status, 400, 'not an MP3');
    assert.equal((await put(`oldtime/${sheet}.musicxml`, '<score-timewise/>')).status, 400, 'not MusicXML');
    assert.equal((await put(`oldtime/${sheet}.musicxml`, 'x'.repeat(5 * 1024 * 1024))).status, 413);
    assert.equal((await put('oldtime/nothex.mp3', mp3)).status, 404);
    assert.equal((await put('oldtime', JSON.stringify(tunes))).status, 409, 'its uploads are not there yet');

    const sent = await put(`oldtime/${up}.mp3`, mp3);
    assert.equal(sent.status, 200);
    assert.equal((await sent.json()).file, `/api/live/oldtime/${up}.mp3`);
    assert.equal((await put(`oldtime/${sheet}.musicxml`, SCORE)).status, 200);
    for (const bad of ['nope', '{"tunes":[{}]}', 'x'.repeat(1100 * 1024)]) assert.ok([400, 413].includes((await put('oldtime', bad)).status), bad.slice(0, 12));
    assert.equal((await put('oldtime', JSON.stringify(tunes))).status, 200);
  } finally {
    kyle.done();
  }

  const r = await go('/api/live/oldtime.json');
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), C.cleanOldTime(tunes));
  const whole = await go(`/api/live/oldtime/${up}.mp3`);
  assert.equal(whole.headers.get('Content-Type'), 'audio/mpeg');
  assert.deepEqual(new Uint8Array(await whole.arrayBuffer()), mp3);
  const part = await go(`/api/live/oldtime/${up}.mp3`, { headers: { Range: `bytes=${1024 * 1024 - 2}-${1024 * 1024 + 1}` } });
  assert.equal(part.status, 206);
  assert.deepEqual(new Uint8Array(await part.arrayBuffer()), mp3.subarray(1024 * 1024 - 2, 1024 * 1024 + 2));
  const score = await go(`/api/live/oldtime/${sheet}.musicxml`);
  assert.match(score.headers.get('Content-Type'), /musicxml/);
  assert.equal(await score.text(), SCORE);
  assert.equal((await go(`/api/live/oldtime/${up}.musicxml`)).status, 404, 'one file, one kind');

  // The Music Library's uploads are kept apart.
  assert.equal((await go(`/api/live/library/${up}.mp3`)).status, 404);

  // An upload no tune uses goes a week after it came.
  storage.m.get('otfile')[`${up}.mp3`].at = Date.now() - 8 * 24 * 3600 * 1000;
  await live.putOldTime(JSON.stringify(tunes), C.uploadsOf(C.cleanOldTime(tunes)));
  assert.ok(storage.m.has(`otfile:${up}.mp3:0`), 'still used: kept');
  await live.putOldTime(JSON.stringify({ tunes: [] }), []);
  assert.ok(!storage.m.has(`otfile:${up}.mp3:0`) && !storage.m.has(`otfile:${up}.mp3:2`));
  assert.ok(storage.m.has(`otfile:${sheet}.musicxml:0`), 'a newer one stays');
  assert.equal((await go(`/api/live/oldtime/${up}.mp3`)).status, 404);
});

test('feedback from the Old Time Corner goes to its own part of the studio', () => {
  assert.equal(W.feedbackPage('/oldtime/').part, 'oldtime');
});

/* ---------- In Chromium ---------- */

let browser, mock;
const errors = [];
before(async () => {
  mock = await startMock({ headers: true });
  browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
});
after(async () => { await browser?.close(); await mock?.close?.(); });

/* A page with the tunes' recordings (tones: each a second in, the dulcimer on and off) and
   the test tune's sheet music. */
async function open(path, { width = 1000, height = 900, init } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route(/\/oldtime\/audio\/[\w-]+\.mp3$/, (r) => {
    const name = r.request().url().split('/').pop().replace('.mp3', '');
    const inst = name.split('-').pop();
    const secs = name.startsWith('soldiers') ? 107 : 20;
    r.fulfill({ contentType: 'audio/wav', body: wav(secs, inst === 'dulcimer' ? (t) => t % 6 < 3 : (t) => t > 1, FREQ[inst]) });
  });
  await page.route(/\/oldtime\/scores\/[\w-]+\.musicxml$/, (r) => r.fulfill({ contentType: 'application/xml', body: SCORE }));
  await page.goto(mock.base + path);
  return page;
}
const lit = (page) => page.evaluate(() => [...document.querySelectorAll('#chords .on')].map((b) => b.getAttribute('aria-label') || b.dataset.part));
const width = async (page, inst) => (await page.locator(`.seat[data-inst="${inst}"]`).boundingBox()).width;

test('the list: the published tunes (not the hidden one), the jam, and a tune opens', async () => {
  const page = await open('/oldtime/');
  await page.waitForSelector('.card');
  assert.deepEqual(await page.locator('.card .c-title').allTextContents(), ["Soldier's Joy", 'Test Tune']);
  assert.deepEqual(await page.locator('.key-name').allTextContents(), ['D', 'G'], 'by key');
  assert.equal(await page.locator('.seat:visible').count(), 5);
  await page.locator('.card', { hasText: 'Test Tune' }).click();
  await page.waitForFunction(() => location.hash === '#test-tune' && !document.getElementById('tune').hidden);
  assert.equal(await page.locator('#tune-title').textContent(), 'Test Tune');
  assert.equal(await page.locator('#tune-key').textContent(), 'G');
  await page.close();
  assert.deepEqual(errors, []);
});

test('playing along: the chords and form follow, the sliders size the animals, a tap hushes one', async () => {
  const page = await open('/oldtime/#test-tune');
  await page.waitForSelector('#play:not([disabled])');
  // Its three instruments, each with a slider; the others stay out of the jam.
  assert.deepEqual(await page.locator('.fader .f-name').allTextContents(), ['Fiddle', 'Guitar', 'Bass']);
  assert.deepEqual(await page.locator('.seat:visible').evaluateAll((s) => s.map((x) => x.dataset.inst).sort()), ['bass', 'fiddle', 'guitar']);
  assert.deepEqual(await page.locator('#form .pass').allTextContents(), ['A', 'B', 'A', 'B']);
  assert.deepEqual(await page.locator('#chart [data-part="A"] .measure').allTextContents(), ['G', 'CG', 'G', 'D']);

  // A measure goes there: the second time through B, its second measure, 7 s in.
  await page.getByRole('button', { name: 'B 2, C' }).click();
  assert.equal(await page.locator('#at').textContent(), '0:07');
  assert.deepEqual(await lit(page), ['B, 2 of 4', 'B', 'B 2, C']);
  assert.deepEqual(await page.locator('#form .pass.done').allTextContents(), ['A']);

  await page.click('#play');
  await page.waitForFunction(() => document.querySelector('#chart .measure.on')?.getAttribute('aria-label') === 'B 3, G D', null, { timeout: 4000 });
  await page.waitForFunction(() => document.querySelector('.seat[data-inst="fiddle"] .avatar')?.dataset.mood === 'play');
  // The bars after the ones tapped go on at their pace: the third A starts at 10 s.
  await page.getByRole('button', { name: 'A, 3 of 4' }).click();
  assert.equal(await page.locator('#at').textContent(), '0:10');
  assert.deepEqual(await lit(page), ['A, 3 of 4', 'A', 'A 1, G'], 'straight there');

  // Louder is bigger; none is small, asleep and grey, and a tap brings it back.
  const before = await width(page, 'fiddle');
  await page.locator('.fader[data-inst="fiddle"] input').fill('1');
  await page.waitForTimeout(500);
  assert.ok((await width(page, 'fiddle')) > before * 1.1, 'bigger');
  await page.locator('.fader[data-inst="bass"] input').fill('0');
  await page.waitForTimeout(500);
  assert.ok((await width(page, 'bass')) < (await width(page, 'guitar')), 'smaller');
  assert.equal(await page.locator('.seat[data-inst="bass"]').getAttribute('aria-pressed'), 'false');
  await page.waitForFunction(() => document.querySelector('.seat[data-inst="bass"] .avatar').dataset.mood === 'sleep');
  await page.locator('.seat[data-inst="bass"]').click();
  assert.equal(await page.locator('.fader[data-inst="bass"] input').inputValue(), '0.7');
  await page.locator('.seat[data-inst="guitar"]').click();
  assert.equal(await page.locator('.fader[data-inst="guitar"] input').inputValue(), '0');
  await page.locator('.seat[data-inst="guitar"]').click();
  assert.equal(await page.locator('.fader[data-inst="guitar"] input').inputValue(), '0.7');

  // Pause holds the place.
  await page.click('#play');
  const at = await page.locator('#seek').inputValue();
  await page.waitForTimeout(400);
  assert.equal(await page.locator('#seek').inputValue(), at);
  await page.close();
  assert.deepEqual(errors, []);
});

test('what is shown: animals, chords, sheet music (its measure lit), kept on the device', async () => {
  const page = await open('/oldtime/#test-tune');
  await page.waitForSelector('#play:not([disabled])');
  assert.equal(await page.locator('#v-sheet').isVisible(), true, 'this tune has sheet music');
  await page.click('#v-sheet');
  await page.waitForSelector('#sheet .sheet-music svg', { timeout: 15000 });
  // Measure 6 of the score is B's second measure: lit where the sixth measure is drawn.
  await page.getByRole('button', { name: 'B 2, C' }).click();
  await page.waitForSelector('#sheet .lit:visible');
  const box = async () => { await page.waitForTimeout(300); return page.locator('#sheet .lit').boundingBox(); };
  const sixth = await box();
  await page.getByRole('button', { name: 'A 1, G' }).click();
  const first = await box();
  assert.ok(first.y < sixth.y || first.x < sixth.x, 'the lit measure moves with the music');

  await page.click('#v-jam');
  await page.click('#v-chords');
  assert.equal(await page.locator('#stage').isVisible(), false);
  assert.equal(await page.locator('#chords').isVisible(), false);
  await page.reload();
  await page.waitForSelector('#play:not([disabled])');
  assert.equal(await page.locator('#stage').isVisible(), false, 'kept');
  assert.equal(await page.locator('#v-jam').getAttribute('aria-pressed'), 'false');
  await page.click('#v-jam');
  await page.click('#v-chords');
  assert.equal(await page.locator('#stage').isVisible(), true);

  // A tune without sheet music has no button for it.
  await page.goto(mock.base + '/oldtime/#soldiers-joy');
  await page.waitForSelector('#tune:not([hidden])');
  assert.equal(await page.locator('#v-sheet').isVisible(), false);
  await page.close();
  assert.deepEqual(errors, []);
});

test('the sheet music has tab or fingerings for whoever picks an instrument, still lit as it plays, and opens in Notation Station', async () => {
  const page = await open('/oldtime/#test-tune');
  await page.waitForSelector('#play:not([disabled])');
  await page.click('#v-sheet');
  await page.waitForSelector('#sheet .sheet-music svg', { timeout: 15000 });
  const frets = () => page.locator('#sheet .vf-tabnote text').allTextContents(), pick = page.getByLabel('Your instrument');
  assert.deepEqual([await frets(), await pick.inputValue()], [[], '']);
  await pick.selectOption('banjo');
  await page.waitForSelector('#sheet .vf-tabnote');
  // An open G banjo: D, then G B D B and C E D.
  assert.deepEqual((await frets()).slice(0, 8), ['0', '0', '0', '0', '0', '1', '2', '0']);
  // The light goes on both staves of the measure that's playing: the sixth is on the second line.
  const lit = async () => { await page.waitForTimeout(300); return page.locator('#sheet .lit').boundingBox(); };
  await page.getByRole('button', { name: 'B 2, C' }).click();
  await page.waitForSelector('#sheet .lit:visible');
  const box = await lit(), inside = (all) => all.filter((r) => r.x > box.x && r.x + r.width < box.x + box.width && r.y > box.y && r.y + r.height < box.y + box.height).length;
  const where = (sel) => page.locator(sel).evaluateAll((l) => l.map((e) => { const { x, y, width, height } = e.getBoundingClientRect(); return { x, y, width, height }; }));
  assert.deepEqual([inside(await where('#sheet .vf-notehead')), inside(await where('#sheet .vf-tabnote text'))], [4, 4]);
  // It's what they play next time too. Fingerings instead, or neither.
  await page.reload();
  await page.waitForSelector('#sheet .vf-tabnote', { timeout: 15000 });
  assert.equal(await pick.inputValue(), 'banjo');
  await pick.selectOption('whistle');
  await page.waitForFunction(() => !document.querySelector('#sheet .vf-tabnote') && document.querySelector('#sheet svg'));
  await pick.selectOption('');
  await pick.selectOption('mandolin');
  await page.waitForSelector('#sheet .vf-tabnote');
  // In Notation Station it's the same, as fast as the recording.
  await page.getByRole('button', { name: 'Open in Notation Station' }).click();
  await page.waitForSelector('.ns-view[data-drawn] .vf-tabnote', { timeout: 15000 });
  const { title, tempo, tab } = await page.evaluate(async () => (await import('/notation/link.js')).unpack(location.hash.slice(3)));
  assert.deepEqual([title, tempo, tab.is], ['Test Tune', 120, 'mandolin']);
  await page.goBack();
  await page.waitForSelector('#sheet .vf-tabnote', { timeout: 15000 });
  // A clarinet reads it a step higher, and has the tune as it is there, written for them.
  const sharps = () => page.locator('#sheet .vf-keysignature').first().locator('path').count();
  await pick.selectOption('');
  await page.waitForFunction(() => !document.querySelector('#sheet .vf-tabnote') && document.querySelector('#sheet svg'));
  const was = await sharps();
  await pick.selectOption('clarinet');
  await page.waitForFunction((n) => document.querySelector('#sheet .vf-keysignature')?.querySelectorAll('path').length > n, was);
  assert.equal(await sharps(), was + 2);
  await page.getByRole('button', { name: 'Open in Notation Station' }).click();
  await page.waitForSelector('.ns-view[data-drawn]', { timeout: 15000 });
  assert.match(await page.evaluate(() => location.hash), /&for=clarinet$/);
  assert.equal(await page.locator('.ns-by').last().textContent(), 'Clarinet in B♭');
  await page.close();
  assert.deepEqual(errors, []);
});

test('slower and faster: the speed, the time and the chords go by at it, and back to as recorded', async () => {
  const page = await open('/oldtime/#soldiers-joy');
  await page.waitForSelector('#play:not([disabled])');
  assert.equal(await page.locator('#speed').isVisible(), true, 'this browser can slow it');
  assert.equal(await page.locator('#speed-at').textContent(), '100%');
  for (let i = 0; i < 4; i++) await page.click('#slower');
  assert.equal(await page.locator('#speed-at').textContent(), '75%');
  for (let i = 0; i < 3; i++) await page.click('#slower');
  assert.equal(await page.locator('#speed-at').textContent(), '50%');
  assert.equal(await page.locator('#slower').isDisabled(), true);
  // How fast the recording goes by, against the clock: measured in the page, so a busy machine
  // doesn't throw it off.
  const pace = () => page.evaluate(async () => {
    const seek = document.getElementById('seek');
    const a = [Number(seek.value), performance.now()];
    await new Promise((done) => setTimeout(done, 2500));
    return (Number(seek.value) - a[0]) / ((performance.now() - a[1]) / 1000);
  });
  await page.click('#play');
  await page.waitForTimeout(500);
  const half = await pace();
  assert.ok(half > 0.4 && half < 0.6, `half speed: ${half}`);
  // Tapping the speed puts it back as recorded, playing on.
  await page.click('#speed-at');
  assert.equal(await page.locator('#speed-at').textContent(), '100%');
  await page.waitForTimeout(300);
  const whole = await pace();
  assert.ok(whole > 0.88 && whole < 1.12, `as recorded: ${whole}`);
  // Another tune starts as recorded.
  await page.click('#slower');
  await page.goto(mock.base + '/oldtime/#test-tune');
  await page.waitForSelector('#play:not([disabled])');
  assert.equal(await page.locator('#speed-at').textContent(), '100%');
  await page.close();
  assert.deepEqual(errors, []);
});

test('the stick figures: picked on the stage, kept on the device, playing on the beat', async () => {
  // Someone who picked the grown-ups' side gets the stick figures first.
  const page = await open('/oldtime/#test-tune', { init: "localStorage.setItem('mwm-home-who', 'grownups')" });
  await page.waitForSelector('#play:not([disabled])');
  await page.waitForSelector('.seat[data-inst="fiddle"] .figure');
  assert.equal(await page.getByRole('button', { name: 'Stick figures' }).getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('.seat:visible .figure').count(), 3);
  // They move while it plays: the fiddler's bow hand goes back and forth.
  const hand = () => page.locator('.seat[data-inst="fiddle"] .f-arm-l .f-hand').getAttribute('transform');
  await page.click('#play');
  await page.waitForTimeout(1500);
  const seen = new Set();
  for (let i = 0; i < 6; i++) { seen.add(await hand()); await page.waitForTimeout(120); }
  assert.ok(seen.size >= 4, 'the bow moves');
  // None on its slider: asleep, and a tap wakes it.
  await page.locator('.fader[data-inst="bass"] input').fill('0');
  assert.equal(await page.locator('.seat[data-inst="bass"]').getAttribute('aria-pressed'), 'false');
  await page.locator('.seat[data-inst="bass"]').click();
  assert.equal(await page.locator('.fader[data-inst="bass"] input').inputValue(), '0.7');
  await page.click('#play');

  // The animals, picked, are kept.
  await page.getByRole('button', { name: 'Animals' }).click();
  assert.equal(await page.locator('.seat:visible .avatar').count(), 3);
  assert.equal(await page.locator('.seat .figure').count(), 0);
  await page.reload();
  await page.waitForSelector('.seat[data-inst="fiddle"] .avatar');
  assert.equal(await page.getByRole('button', { name: 'Animals' }).getAttribute('aria-pressed'), 'true');
  // The stick figures play a dulcimer and a bass too.
  await page.getByRole('button', { name: 'Stick figures' }).click();
  await page.goto(mock.base + '/oldtime/#soldiers-joy');
  await page.waitForSelector('.seat[data-inst="dulcimer"] .figure');
  assert.equal(await page.locator('.seat:visible .figure').count(), 5);
  await page.close();
  assert.deepEqual(errors, []);
});

test('a crooked tune: its phrases on lines, a measure of its own length marked, and timed by its beats', async () => {
  const draft = { tunes: [{
    id: 'crooked', title: 'Crooked', key: 'A', bpm: 120, beats: 2, start: 1, secs: 107,
    stems: { fiddle: 'soldiers-joy-fiddle.mp3', guitar: 'soldiers-joy-guitar.mp3' },
    parts: [{ name: 'A', chords: ['A', 'A', 'D', 'A', 'A', 'A', '3/4 E', 'A'], rows: [4, 4] }, { name: 'B', chords: ['A', 'D', 'E / / A', 'A', 'A'], rows: [2, 3] }],
    form: ['A', 'A', 'B', 'B', 'A', 'A', 'B', 'B'],
  }] };
  const page = await open('/oldtime/?try#crooked', { init: `localStorage.setItem(${JSON.stringify(C.TRY)}, ${JSON.stringify(JSON.stringify(draft))})` });
  await page.waitForSelector('#play:not([disabled])');
  assert.deepEqual(await page.locator('#chart [data-part="B"] .measures').evaluateAll((l) => l.map((x) => x.children.length)), [2, 3]);
  const odd = page.getByRole('button', { name: 'A 7, E, 3 beats' });
  assert.equal(await odd.locator('.beats').textContent(), '3');
  // E / / A: E three beats wide, A one.
  const [e, a] = await page.getByRole('button', { name: 'B 3, E A, 4 beats' }).locator('.ch').evaluateAll((l) => l.map((x) => x.getBoundingClientRect().width));
  assert.ok(e > a * 2.5, `${e} and ${a}`);
  // The second time through starts apart from the first.
  assert.deepEqual(await page.locator('#form .pass').evaluateAll((l) => l.map((x) => x.classList.contains('again'))), [false, false, false, false, true, false, false, false]);
  // The second A's first measure: after 8 measures, one of them three beats: 1 + 7 + 1.5 = 9.5 s.
  await page.getByRole('button', { name: 'A, 2 of 8' }).click();
  assert.equal(await page.locator('#at').textContent(), '0:09');
  assert.equal(await page.evaluate(() => Number(document.getElementById('seek').value)), 9.5);
  await page.close();
  assert.deepEqual(errors, []);
});

test("the studio's Try shows its draft, hidden tunes too, and only whole ones", async () => {
  const draft = { tunes: [{ ...FIXTURE.tunes[0], id: 'mine', title: 'Mine', hidden: true }, { ...FIXTURE.tunes[0], id: 'half', title: 'Half', parts: [] }] };
  const init = `localStorage.setItem(${JSON.stringify(C.TRY)}, ${JSON.stringify(JSON.stringify(draft))})`;
  const page = await open('/oldtime/?try', { init });
  await page.waitForSelector('.card');
  assert.deepEqual(await page.locator('.card .c-title').allTextContents(), ['Mine']);
  await page.goto(mock.base + '/oldtime/');
  await page.waitForSelector('.card');
  assert.deepEqual(await page.locator('.card .c-title').allTextContents(), ["Soldier's Joy", 'Test Tune'], 'without ?try: the site');
  await page.close();
  assert.deepEqual(errors, []);
});

test('the studio: a new tune, its uploads, tapping the measures, sheet music, Publish', async () => {
  const page = await open('/studio/oldtime/', { width: 1040, height: 1200 });
  const uploads = [];
  let sent = null;
  let release;
  const held = new Promise((done) => { release = done; });
  await page.route(/\/api\/live\/oldtime\/[0-9a-f]{16}\.mp3$/, (r) => r.fulfill({ contentType: 'audio/wav', body: wav(20, (t) => t > 1) }));
  await page.route(/\/studio\/api\/live\/oldtime\/[0-9a-f]{16}\.(mp3|musicxml)$/, async (r) => {
    uploads.push({ url: r.request().url(), body: r.request().postDataBuffer() });
    if (uploads.length === 2) await held;   // the second comes in while Kyle types
    r.fulfill({ contentType: 'application/json', body: '{"ok":true}' });
  });
  await page.route('**/studio/api/live/oldtime', (r) => { sent = JSON.parse(r.request().postData()); r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await page.waitForSelector('.tabs button');
  assert.deepEqual(await page.locator('.tabs button').allTextContents(), ["Soldier's Joy", 'Test Tune', 'Hidden Tune', '+']);
  assert.equal(await page.getByRole('button', { name: 'Publish to site' }).isDisabled(), true, 'nothing to publish');

  await page.getByRole('button', { name: 'New tune' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill('Old Joe Clark');
  await page.getByRole('textbox', { name: 'Title' }).press('Tab');
  await page.getByRole('textbox', { name: 'Key' }).fill('A');
  await page.getByRole('textbox', { name: 'Key' }).press('Tab');
  assert.match(await page.locator('.why').textContent(), /Needs a recording/);
  const mp3 = { name: 'fiddle.mp3', mimeType: 'audio/mpeg', buffer: wav(20, (t) => t > 1) };
  await page.setInputFiles('.stem[data-inst="fiddle"] input[type=file]', mp3);
  await page.waitForFunction(() => document.querySelector('.stem[data-inst="fiddle"] .len')?.textContent === '0:20');
  await page.getByRole('textbox', { name: 'Chords, part A' }).fill('A A A E A A E A');
  await page.getByRole('textbox', { name: 'Chords, part A' }).press('Tab');
  await page.getByRole('textbox', { name: 'Chords, part B' }).fill('A | A | D | D | A | A | E A | A');
  await page.getByRole('textbox', { name: 'Chords, part B' }).press('Tab');
  // An upload that finishes while Kyle is typing doesn't lose what he typed.
  await page.setInputFiles('.stem[data-inst="banjo"] input[type=file]', { ...mp3, name: 'banjo.mp3' });
  await page.waitForFunction(() => /Uploading/.test(document.querySelector('.status').textContent));
  await page.getByRole('textbox', { name: 'Form' }).fill('AABB x2');
  release();
  await page.waitForTimeout(300);
  assert.equal(await page.getByRole('textbox', { name: 'Form' }).inputValue(), 'AABB x2');
  await page.getByRole('textbox', { name: 'Form' }).press('Tab');
  await page.waitForFunction(() => document.querySelector('.stem[data-inst="banjo"] input[type=range]'));
  assert.equal(uploads.length, 2);
  assert.ok(uploads.every((u) => /\.mp3$/.test(u.url)));
  assert.equal(await page.locator('.why').count(), 0);
  assert.equal(await page.locator('.preview .pass').count(), 8);
  await page.locator('.stem[data-inst="banjo"] input[type=range]').fill('0.5');

  // Tap the measures: it plays from the start; a tap on each downbeat.
  await page.getByRole('button', { name: 'Tap the measures' }).click();
  const tap = page.getByRole('button', { name: 'Tap', exact: true });
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(i ? 600 : 300);
    await tap.dispatchEvent('pointerdown');
  }
  await page.getByRole('button', { name: 'Done' }).click();
  assert.equal(await page.getByRole('spinbutton', { name: 'Beats per minute' }).isDisabled(), true, 'the taps say the tempo');
  assert.match(await page.locator('.timing .muted').textContent(), /4 tapped/);

  // Sheet music: read, slimmed and uploaded; each part's measures in it.
  await page.setInputFiles('.sheet-box input[type=file]', { name: 'joe.musicxml', mimeType: 'application/xml', buffer: Buffer.from(SCORE) });
  await page.waitForSelector('.range-in');
  const score = uploads.find((u) => /\.musicxml$/.test(u.url));
  assert.match(score.body.toString(), /^(<\?xml[^>]*>)?<score-partwise[^>]*><work>/, 'slimmed: no space between');
  assert.deepEqual(await page.locator('.range-in').evaluateAll((l) => l.map((x) => x.placeholder)), ['1-8', '9-16']);

  await page.getByRole('button', { name: 'Publish to site' }).click();
  await page.waitForFunction(() => document.querySelector('.status').textContent === 'Published');
  assert.deepEqual(C.cleanOldTime(sent), sent, "what the studio sends passes the Worker's check");
  assert.deepEqual(sent.tunes.slice(0, 3), FIXTURE.tunes, 'the others as they were');
  const joe = sent.tunes[3];
  assert.equal(joe.id, 'old-joe-clark');
  assert.equal(joe.key, 'A');
  assert.equal(joe.secs, 20);
  assert.deepEqual(Object.keys(joe.stems), ['fiddle', 'banjo']);
  assert.ok(Object.values(joe.stems).every((f) => C.uploadOf(f)));
  assert.equal(joe.score, `/api/live/oldtime/${score.url.split('/').pop()}`);
  assert.deepEqual(joe.mix, { banjo: 0.5 });
  assert.deepEqual(joe.parts.map((p) => p.chords.length), [8, 8]);
  assert.equal(joe.parts[1].chords[6], 'E A');
  assert.equal(joe.form.join(''), 'AABBAABB');
  assert.equal(joe.bars.length, 4);
  assert.ok(joe.bars.every((b, i) => !i || b > joe.bars[i - 1]));
  assert.equal(joe.start, joe.bars[0]);
  await page.close();
  assert.deepEqual(errors, []);
});

test('the studio: phrases on lines, measures of their own length, and tapping on from partway', async () => {
  const page = await open('/studio/oldtime/', { width: 1040, height: 1300 });
  let sent = null;
  await page.route('**/studio/api/live/oldtime', (r) => { sent = JSON.parse(r.request().postData()); r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await page.waitForSelector('.tabs button');
  await page.locator('.tabs button', { hasText: 'Test Tune' }).click();
  await page.waitForSelector('#p-play:not([disabled])');

  // Two lines, the last measure three beats: the part is two phrases, and the odd one is named.
  const chords = page.getByRole('textbox', { name: 'Chords, part A' });
  await chords.fill('G | C G\nG | %\n3/4 D');
  await chords.press('Tab');
  assert.equal(await page.locator('.p-row .n').first().textContent(), '2+2+1');
  assert.equal(await page.getByRole('textbox', { name: 'Chords, part A' }).inputValue(), 'G | C G\nG | G\n3/4 D');
  assert.match(await page.locator('.hint.odd').textContent(), /A 5: 3\. The others have 2/);
  assert.equal(await page.locator('.preview [data-part="A"] .measures').count(), 3);
  assert.equal(await page.locator('.why').count(), 0);
  await page.getByRole('textbox', { name: 'Form' }).fill('(AB)x2 A');
  await page.getByRole('textbox', { name: 'Form' }).press('Tab');
  assert.equal(await page.getByRole('textbox', { name: 'Form' }).inputValue(), 'AB ×2 A');

  // Tap from here: the measures before where the player is stay; the taps go on from them.
  await page.locator('#p-seek').fill('6.5');
  await page.getByRole('button', { name: 'Tap from here' }).click();
  assert.equal(await page.locator('#tap-n').textContent(), '4', 'kept: 2, 3, 4 and 5 s');
  const tap = page.getByRole('button', { name: 'Tap', exact: true });
  await page.waitForTimeout(2000);
  for (let i = 0; i < 3; i++) {
    await tap.dispatchEvent('pointerdown');
    await page.waitForTimeout(600);
  }
  assert.equal(await page.locator('#tap-n').textContent(), '7');
  await page.getByRole('button', { name: 'Done' }).click();
  assert.match(await page.locator('.timing .muted').textContent(), /^7 of 23 tapped/);

  await page.getByRole('button', { name: 'Publish to site' }).click();
  await page.waitForFunction(() => document.querySelector('.status').textContent === 'Published');
  assert.deepEqual(C.cleanOldTime(sent), sent);
  const t = sent.tunes.find((x) => x.id === 'test-tune');
  assert.deepEqual(t.parts[0], { name: 'A', chords: ['G', 'C G', 'G', 'G', '3/4 D'], rows: [2, 2, 1] });
  assert.equal(t.form.join(''), 'ABABA');
  assert.deepEqual(t.bars.slice(0, 4), [2, 3, 4, 5]);
  assert.ok(t.bars[4] > 5.6 && t.bars[4] < 6.8, `the first tap: ${t.bars[4]}`);
  assert.equal(t.bars.length, 7);
  await page.close();
  assert.deepEqual(errors, []);
});

test('tunes by key: the note it starts on, A to G, flats and sharps by their letter, Kyle’s order within each', () => {
  const t = (title, key) => ({ title, key });
  const got = C.byKey([t('a', 'G'), t('b', 'A mixolydian'), t('c', ''), t('d', 'Bb'), t('e', 'Am'), t('f', 'f#m'), t('g', 'G'), t('h', 'B')]);
  assert.deepEqual(got.map((g) => [g.key, g.tunes.map((x) => x.title).join('')]), [['A', 'be'], ['B♭', 'd'], ['B', 'h'], ['F♯', 'f'], ['G', 'ag'], ['', 'c']]);
});

test('the studio’s row of tunes: sorted by key or A to Z, what each still needs marked, and only those shown', async () => {
  const page = await open('/studio/oldtime/', { width: 1040, height: 900 });
  await page.waitForSelector('.tabs button[data-tune]');
  const row = () => page.evaluate(() => [...document.querySelectorAll('.tabs [data-tune], .tab-key')].map((x) => x.dataset.tune || x.textContent).filter((x) => x !== '+'));
  assert.deepEqual(await row(), ['soldiers-joy', 'test-tune', 'hidden-tune'], 'his order');
  assert.equal(await page.locator('[data-tune=soldiers-joy] .need-score').count(), 1, 'no sheet music');
  assert.equal(await page.locator('[data-tune=test-tune] .needs').count(), 0, 'nothing missing');
  await page.click('.tab-view button:text-is("A–Z")');
  assert.deepEqual(await row(), ['hidden-tune', 'soldiers-joy', 'test-tune']);
  assert.equal(await page.locator('[aria-label="Move tune left"]').count(), 0, 'moving is for his order');
  await page.click('.tab-view button:text-is("Key")');
  assert.deepEqual(await row(), ['D', 'soldiers-joy', 'G', 'test-tune', '?', 'hidden-tune']);
  await page.click('.tab-view button:has-text("No sheet music")');
  assert.deepEqual(await row(), ['D', 'soldiers-joy', '?', 'hidden-tune']);
  await page.reload();
  await page.waitForSelector('.tabs button[data-tune]');
  assert.deepEqual(await row(), ['D', 'soldiers-joy', '?', 'hidden-tune'], 'kept on the device');
  await page.close();
});

test('a rep tune’s keepers taken out: never played, and never all of them', async () => {
  const R = await import('../oldtime/reps.js');
  const tune = { id: 'r', title: 'R', bpm: 120, beats: 2, start: 1, secs: 30, stems: { fiddle: '/api/live/oldtime/0123456789abcdef.mp3' },
    reps: { len: 8, keep: { fiddle: 4 } }, parts: [{ name: 'A', chords: ['D'] }], form: ['A'] };
  const got = (off) => C.cleanOldTime({ tunes: [{ ...tune, reps: { ...tune.reps, off } }] });
  assert.deepEqual(got({ fiddle: [2, 0] }).tunes[0].reps.off, { fiddle: [0, 2] });
  assert.equal(got({ fiddle: [] }).tunes[0].reps.off, undefined);
  for (const off of [{ fiddle: [0, 1, 2, 3] }, { fiddle: [4] }, { fiddle: [1, 1] }, { fiddle: 'x' }]) assert.match(String(got(off)), /reps/, JSON.stringify(off));
  const segs = R.deal({ fiddle: 4 }, 40, Math.random, { fiddle: [0, 2] });
  assert.deepEqual([...new Set(segs.slice(1).map((s) => s[0]))].sort(), [1, 3]);
});
