/* The Old Time Corner (oldtime/, studio/oldtime/): what a tune may hold (clean.js), where its
   measures fall (timing.js), the Worker's uploads and publishing, and in Chromium the page (the
   list, playing along with the sliders, the jam, the chords and form following along, the sheet
   music, the studio's Try) and the studio (a new tune, uploads, tapping the measures, sheet
   music, Publish). The recordings here are made-up tones, never Kyle's. */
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
  assert.deepEqual(T.passes(t), [{ part: 'A', first: 0, n: 4 }, { part: 'B', first: 4, n: 4 }, { part: 'A', first: 8, n: 4 }, { part: 'B', first: 12, n: 4 }]);
  const ms = T.measures(t);
  assert.equal(ms.length, 16);
  assert.deepEqual(ms[5], { pass: 1, part: 'B', i: 1, chord: 'C' });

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
    ['aabb x2 c', 'AABBAABBC', 'AABBAABBC'], ['A A2 B', 'AA2B', 'A A2 B'], ['AB', 'AB', 'AB'], ['', '', '']]) {
    assert.equal(X.formIn(typed).join(''), form, typed);
    assert.equal(X.formText(X.formIn(typed)), shown, typed);
  }
  assert.equal(X.formIn('ABx99').length, 40);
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
