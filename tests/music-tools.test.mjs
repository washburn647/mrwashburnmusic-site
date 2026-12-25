/* Music Tools (music-tools/): the theory under the tools (chord names, transposing, keys), the
   chord shapes it works out, the tuner's pitch finder and the metronome's rhythms in Node; then
   every tool in Chromium under the site's headers: the tuner hearing a 440 Hz tone (and closing
   the microphone), the metronome, the chord finder, the slow-downer playing and looping a file,
   the transposer, the circle of fifths and the printable paper. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const T = await import('../music-tools/theory.js');
const S = await import('../music-tools/shapes.js');
const P = await import('../music-tools/pitch.js');
const R = await import('../music-tools/rhythm.js');
const { NEW_PLACES } = await import('../home/clean.js');
const ROOT = new URL('../', import.meta.url);
const read = (f) => fs.readFileSync(new URL(f, ROOT), 'utf8');
const code = (f) => read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const frets = (a) => a.map((f) => (f < 0 ? 'x' : f)).join('');
const chord = (inst, name, n = 1) => {
  const c = T.parseChord(name);
  return S.shapes(inst, c.root, c.quality, { max: n }).map((s) => frets(s.frets));
};

/* ---------- In Node ---------- */

test('chord names read and write both ways', () => {
  assert.deepEqual(T.parseChord('F#m7'), { root: 6, quality: 'm7', bass: null, flat: false });
  assert.deepEqual(T.parseChord('Bb/D'), { root: 10, quality: '', bass: 2, flat: true });
  assert.equal(T.parseChord('E♭maj7').quality, 'maj7');
  assert.equal(T.parseChord('Gsus').quality, 'sus4');
  assert.equal(T.parseChord('Hello'), null);
  assert.equal(T.parseChord('Am7b5').quality, 'm7b5');
  assert.equal(T.chordName(1, 'm', true), 'D♭m');
  assert.equal(T.chordName(7, '7', false, 11), 'G7/B');
  assert.equal(T.chordName(11, 'm7b5'), 'Bm7♭5');
});

test('transposing moves chord lines and [bracketed] chords, and leaves words alone', () => {
  const sheet = 'G       C      D\nA little song about a day\n[G]Sing it [Em]now\n| C / G/B | Am7 |';
  assert.equal(T.transposeText(sheet, 2, false), 'A       D      E\nA little song about a day\n[A]Sing it [F♯m]now\n| D / A/C♯ | Bm7 |');
  assert.equal(T.transposeText('C F G', 3, true), 'E♭ A♭ B♭');
  assert.equal(T.transposeText('A', 0, false), 'A');
  assert.deepEqual(T.chordsIn(sheet).map((c) => c.root), [7, 0, 2, 7, 4, 0, 7, 9]);
});

test('the key of a song is guessed from its chords', () => {
  const key = (s) => T.guessKey(T.chordsIn(s));
  assert.deepEqual(key('G C D G'), { root: 7, minor: false });
  assert.deepEqual(key('Am Dm E Am'), { root: 9, minor: true });
  assert.deepEqual(key('F Bb C7 F'), { root: 5, minor: false });
  assert.equal(T.keyName(10), 'B♭');
  assert.equal(T.keyName(6, true), 'F♯m');
});

test('key signatures go round the circle', () => {
  assert.deepEqual(T.CIRCLE.map(T.signature), [0, 1, 2, 3, 4, 5, 6, -5, -4, -3, -2, -1]);
  assert.deepEqual(T.keyChords(7).map((c) => T.chordName(c.root, c.quality)), ['G', 'Am', 'Bm', 'C', 'D', 'Em', 'F♯dim']);
});

test('the shapes found first are the ones in every chord book', () => {
  const book = {
    guitar: { C: 'x32010', G: '320003', D: 'xx0232', A: 'x02220', E: '022100', Am: 'x02210', Em: '022000', Dm: 'xx0231',
      F: '133211', B7: 'x21202', G7: '320001', C7: 'x32310', E7: '020100', A7: 'x02020', D7: 'xx0212', Bm: 'x24432', Cmaj7: 'x32000',
      B: 'x24442', Bb: 'x13331', 'C#m': 'x46654', Gm: '355333', 'F#m': '244222', Fmaj7: 'xx3210', Asus4: 'x02230', Dsus4: 'xx0233' },
    ukulele: { C: '0003', G: '0232', F: '2010', Am: '2000', D: '2220', A: '2100', G7: '0212', C7: '0001', A7: '0100', Bb: '3211', Dm: '2210', E: '4442', Em: '0432' },
    banjo: { G: '0000', C: '2012', D: '0234', Em: '2002', Am: '2212', F: '3213', A: '2222' },
  };
  for (const [inst, chords] of Object.entries(book)) {
    for (const [name, want] of Object.entries(chords)) assert.equal(chord(inst, name)[0], want, `${inst} ${name}`);
  }
});

test('every chord has shapes on every instrument, each with all its notes and four fingers at most', () => {
  for (const inst of Object.keys(S.INSTRUMENTS)) {
    for (let root = 0; root < 12; root++) {
      for (const q of T.QUALITIES) {
        const list = S.shapes(inst, root, q.id);
        assert.ok(list.length >= 2, `${inst} ${root} ${q.id}`);
        const pcs = T.chordPcs(root, q.id);
        const fifth = (root + 7) % 12;
        for (const s of list) {
          const heard = new Set(S.shapeNotes(inst, s).map((m) => m % 12));
          for (const p of pcs) if (!(pcs.length >= 4 && p === fifth)) assert.ok(heard.has(p), `${inst} ${root}${q.id} ${frets(s.frets)}`);
          for (const p of heard) assert.ok(pcs.includes(p), `${inst} ${root}${q.id} ${frets(s.frets)} has a wrong note`);
          assert.ok(S.fingers(s.frets) <= 4);
        }
        if (inst === 'guitar') assert.equal(S.shapeNotes(inst, list[0])[0] % 12, root, `guitar ${root}${q.id}: the root in the bass`);
      }
    }
  }
  assert.ok(chord('banjo', 'G')[0] && S.shapes('banjo', 7, '')[0].drone, 'the fifth string rings with a G');
  assert.ok(!S.shapes('banjo', 2, '')[0].drone, 'and not with a D');
  assert.deepEqual(S.pianoNotes(0, ''), [60, 64, 67]);
  assert.deepEqual(S.pianoNotes(9, 'm', 60, 1), [72, 76, 81]);
});

test('the tuner finds a note within a cent or two, from a bass guitar to a violin, and nothing in noise', () => {
  const rate = 48000;
  for (const hz of [41.2, 55, 82.41, 196, 261.63, 440, 659.25, 1318.5]) {
    const b = new Float32Array(4096);
    for (let i = 0; i < b.length; i++) {
      const t = i / rate;
      b[i] = 0.5 * Math.sin(2 * Math.PI * hz * t) + 0.3 * Math.sin(4 * Math.PI * hz * t) + 0.15 * Math.sin(6 * Math.PI * hz * t);
    }
    const p = P.pitchOf(b, rate);
    assert.ok(p && Math.abs(1200 * Math.log2(p.hz / hz)) < 2, `${hz}: ${p?.hz}`);
    assert.equal(Math.round(T.midiOfHz(p.hz)), Math.round(T.midiOfHz(hz)));
  }
  let seed = 7;
  const noise = Float32Array.from({ length: 4096 }, () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5));
  assert.equal(P.pitchOf(noise, rate), null);
  assert.equal(T.midiOfHz(432, 432), 69);
});

test('the metronome’s rhythms fit in a beat, and tapping finds the tempo', () => {
  for (const p of R.PATTERNS) {
    assert.equal(p.at[0], 0, p.id);
    assert.ok(Math.abs(p.d.reduce((a, b) => a + b, 0) - 1) < 1e-9, p.id);
    p.at.forEach((t, i) => assert.ok(Math.abs(t - p.d.slice(0, i).reduce((a, b) => a + b, 0)) < 1e-9, p.id));
    assert.match(R.drawPattern(p), /^<svg [^>]+>.*<\/svg>$/);
  }
  assert.equal(R.tapTempo([0]), null);
  assert.equal(R.tapTempo([0, 500, 1000, 1500]), 120);
  assert.equal(R.tapTempo([0, 1000, 1500, 2000, 2500]), 120, 'a slow first tap is left out');
  assert.equal(R.tempoWord(100), 'Andante');
});

test('the tuner and spectrogram never record, keep or send what they hear; the slow-downer never sends its file', () => {
  const tuner = code('music-tools/tuner.js') + code('music-tools/pitch.js') + code('music-tools/spectrogram.js');
  for (const bad of ['MediaRecorder', 'fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'localStorage', 'indexedDB', 'createObjectURL']) assert.ok(!tuner.includes(bad), bad);
  assert.ok(!/connect\([^)]*destination/.test(tuner), 'the microphone never goes to the speakers');
  const slow = code('music-tools/slow.js') + code('music-tools/slow-worklet.js');
  for (const bad of ['fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'indexedDB', 'createObjectURL']) assert.ok(!slow.includes(bad), bad);
});

test('the homepage has a Music Tools place, kept for a homepage published before it', () => {
  const home = JSON.parse(read('home/home.json'));
  const place = home.places.find((p) => p.id === 'tools');
  assert.equal(place.href, '/music-tools/');
  assert.ok(home.grownups.places.includes('tools'));
  assert.ok(NEW_PLACES.includes('tools'));
  const tools = read('music-tools/tools.js');
  for (const f of [...tools.matchAll(/id: '([\w-]+)'(?![^}]*href)/g)].map((m) => m[1])) {
    assert.ok(fs.existsSync(new URL(`music-tools/${f}.js`, ROOT)), f);
  }
});

/* ---------- In Chromium ---------- */

function wav(file, seconds, hz, rate = 48000) {
  const n = Math.round(seconds * rate);
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    b.writeInt16LE(Math.round(9000 * (Math.sin(2 * Math.PI * hz * t) + 0.4 * Math.sin(4 * Math.PI * hz * t))), 44 + i * 2);
  }
  fs.writeFileSync(file, b);
  return file;
}

let mock, browser;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tools-'));
const A440 = wav(path.join(dir, 'a440.wav'), 4, 440);
before(async () => {
  mock = await startMock({ headers: true });
  browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',
    `--use-file-for-fake-audio-capture=${A440}`, '--autoplay-policy=no-user-gesture-required'] });
});
after(async () => {
  await browser?.close();
  await mock?.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

async function open(hash = '', viewport = { width: 1000, height: 900 }) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  // keeps the microphone's tracks, to see that they're closed
  await page.addInitScript(() => {
    const get = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    window.__tracks = [];
    navigator.mediaDevices.getUserMedia = async (c) => { const s = await get(c); window.__tracks.push(...s.getTracks()); return s; };
  });
  await page.goto(mock.base + '/music-tools/' + hash);
  return { page, errors, close: () => ctx.close() };
}

test('the tiles open each tool, and back', async () => {
  const { page, errors, close } = await open('', { width: 390, height: 800 });
  try {
    const ids = await page.$$eval('.tile', (a) => a.map((x) => x.dataset.tool));
    assert.deepEqual(ids, ['tuner', 'metronome', 'drone', 'pipe', 'chords', 'slow', 'transpose', 'fifths', 'paper', 'spectrogram']);
    for (const id of ids) {
      await page.click(`.tile[data-tool="${id}"]`);
      await page.waitForSelector(`.tool-${id} > *`);
      assert.ok(await page.title().then((t) => t.endsWith('· Mr. Washburn Music')));
      await page.click('.title');
      await page.waitForSelector('.tiles');
    }
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('the tuner hears A 440 in tune, and closes the microphone when stopped or left', async () => {
  const { page, errors, close } = await open('#tuner');
  try {
    await page.click('.tool-tuner .big-btn');
    await page.waitForFunction(() => document.querySelector('.tn-note').textContent === 'A', null, { timeout: 8000 });
    assert.equal(await page.textContent('.tn-oct'), '4');
    const cents = [];
    for (let i = 0; i < 15; i++) {
      cents.push(Number((await page.textContent('.tn-cents')).replace('−', '-') || 0));
      await page.waitForTimeout(100);
    }
    cents.sort((x, y) => x - y);
    assert.ok(Math.abs(cents[7]) <= 3, cents.join());
    // a B♭ instrument reads it as its B
    await page.click('.tool-settings button[data-v="2"]');
    await page.waitForFunction(() => document.querySelector('.tn-note').textContent === 'B');
    await page.click('.tool-settings button[data-v="guitar"]');
    assert.equal(await page.$$eval('.tn-string', (b) => b.length), 6);
    await page.click('.tool-settings button[data-v="ukulele"]');
    await page.waitForSelector('.tn-string.near[data-midi="69"]', { timeout: 3000 });
    await page.click('.tool-tuner .big-btn');
    assert.ok(await page.evaluate(() => window.__tracks.length && window.__tracks.every((t) => t.readyState === 'ended')));
    await page.click('.tool-tuner .big-btn');
    await page.waitForFunction(() => window.__tracks.length === 2);
    await page.click('.title');
    await page.waitForSelector('.tiles');
    assert.ok(await page.evaluate(() => window.__tracks.every((t) => t.readyState === 'ended')), 'leaving the tuner closes it');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('the metronome keeps a beat, lights each one, and taps a tempo', async () => {
  const { page, errors, close } = await open('#metronome');
  try {
    await page.click('.mt-patterns button[data-v="trip"]');
    await page.click('.tool-metronome .big-btn');
    const lit = new Set();
    for (let i = 0; i < 30; i++) {
      lit.add(await page.$$eval('.mt-dot', (d) => d.findIndex((x) => x.classList.contains('now'))));
      await page.waitForTimeout(100);
    }
    assert.ok([0, 1, 2, 3].every((i) => lit.has(i)), [...lit].join());
    await page.click('.tool-metronome .big-btn');
    for (let i = 0; i < 4; i++) { await page.dispatchEvent('.mid-btn', 'pointerdown'); await page.waitForTimeout(400); }
    const bpm = Number(await page.textContent('.mt-tempo .step-value'));
    assert.ok(bpm >= 140 && bpm <= 155, String(bpm));
    await page.keyboard.press('ArrowUp');
    assert.equal(Number(await page.textContent('.mt-tempo .step-value')), bpm + 1);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('the chord finder shows and plays a chord on each instrument', async () => {
  const { page, errors, close } = await open('#chords');
  try {
    await page.click('.tabs button[data-v="ukulele"]');
    await page.click('.note-grid button[data-v="7"]');
    assert.equal(await page.textContent('.ch-name'), 'G');
    assert.equal(await page.textContent('.ch-notes'), 'G  B  D');
    assert.equal(await page.$$eval('.ch-pic .diagram circle[r="6.5"]', (c) => c.length), 3);
    await page.click('.q-grid button[data-v="m7"]');
    assert.equal(await page.textContent('.ch-name'), 'Gm7');
    assert.equal(await page.textContent('.ch-notes'), 'G  B♭  D  F');
    await page.click('.ch-row .round-btn:last-child');
    assert.match(await page.textContent('.ch-count'), /^2 \/ \d+$/);
    await page.click('.tabs button[data-v="piano"]');
    assert.equal(await page.$$eval('.keys .lit', (k) => k.length), 4);
    await page.click('.tool-chords .big-btn');
    await page.waitForTimeout(300);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('the slow-downer plays a file from the device slower, and loops a stretch of it', async () => {
  const { page, errors, close } = await open('#slow');
  try {
    let sent = 0;
    page.on('request', (r) => { if (['POST', 'PUT'].includes(r.method()) && !r.url().includes('/api/count')) sent++; });
    await page.setInputFiles('.sd-open input', wav(path.join(dir, 'tune.wav'), 6, 330));
    await page.waitForSelector('.tool-slow .tool:not([hidden])');
    assert.equal(await page.textContent('.sd-time span:last-child'), '0:06');
    await page.click('.sd-speed button[data-v="50"]');
    await page.click('.tool-slow .big-btn');
    await page.waitForTimeout(1500);
    const at = await page.evaluate(() => parseFloat(document.querySelector('.sd-head').style.left.match(/[\d.]+/)[0]));
    // 1.5 s at half speed is about 0.75 s of 6 (12.5%)
    assert.ok(at > 7 && at < 18, String(at));
    // a drag across the wave marks a loop
    const box = await page.locator('.sd-wave').boundingBox();
    await page.mouse.move(box.x + box.width * 0.2, box.y + 50);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.3, box.y + 50, { steps: 5 });
    await page.mouse.up();
    assert.equal(await page.getAttribute('.tool-slow .toggle-btn', 'aria-pressed'), 'true');
    await page.waitForTimeout(2500);
    const pos = await page.evaluate(() => parseFloat(document.querySelector('.sd-head').style.left.match(/[\d.]+/)[0]));
    assert.ok(pos >= 19 && pos <= 31, `still in the loop: ${pos}`);
    await page.click('.tool-slow .big-btn');
    assert.equal(sent, 0, 'nothing is sent');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('the transposer moves chords to a new key and finds capo spots', async () => {
  const { page, errors, close } = await open('#transpose');
  try {
    await page.fill('.tp-text', 'G C D\n[G]Here we [D]go');
    assert.equal(await page.inputValue('.tp-keys select:first-of-type'), '7');
    await page.click('.tp-keys .round-btn:last-child');
    await page.click('.tp-keys .round-btn:last-child');
    assert.equal(await page.textContent('.tp-out'), 'A D E\n[A]Here we [E]go');
    await page.click('.tp-capo button[data-v="2"]');
    assert.deepEqual(await page.$$eval('.tp-shape > span', (s) => s.map((x) => x.textContent)), ['G', 'C', 'D']);
    assert.match(await page.textContent('.tp-capo button[data-v="2"]'), /G ★/);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('the circle of fifths picks a key, shows its signature and its chords', async () => {
  const { page, errors, close } = await open('#fifths');
  try {
    // C has no sharps or flats, but its scale and chord are there
    await page.waitForFunction(() => document.querySelectorAll('.cf-staff .vf-stavenote').length === 9);
    await page.dispatchEvent('.cf-key[aria-label="D major"]', 'pointerdown');
    await page.waitForFunction(() => document.querySelectorAll('.cf-staff .vf-stavenote').length === 9 && document.querySelector('.cf-staff .vf-keysignature'));
    assert.deepEqual(await page.$$eval('.cf-chord', (b) => b.map((x) => x.firstChild.textContent)), ['D', 'Em', 'F♯m', 'G', 'A', 'Bm', 'C♯°']);
    await page.dispatchEvent('.cf-key[aria-label="C minor"]', 'pointerdown');
    await page.waitForFunction(() => document.querySelector('.cf-chord').firstChild.textContent === 'Cm');
    assert.equal(await page.$eval('.cf-chord:nth-child(3)', (b) => b.firstChild.textContent), 'E♭');
    assert.equal(await page.$eval('.cf-staff', (s) => s.dataset.accidentals), '0', 'the scale needs none beyond the signature');
    // every key's scale and tonic chord are written by its signature alone
    for (const label of await page.$$eval('.cf-key', (k) => k.map((x) => x.getAttribute('aria-label')))) {
      await page.dispatchEvent(`.cf-key[aria-label="${label}"]`, 'pointerdown');
      await page.waitForFunction((l) => document.querySelector('.cf-middle text').textContent.startsWith(l[0]) && document.querySelector('.cf-staff').dataset.accidentals != null, label);
      await page.waitForTimeout(30);
      assert.equal(await page.$eval('.cf-staff', (s) => s.dataset.accidentals), '0', label);
    }
    await page.dispatchEvent('.cf-key[aria-label="C minor"]', 'pointerdown');
    // the minor key's V chord needs its raised leading tone (B natural) written in
    await page.click('.cf-chord:nth-child(6)');
    await page.waitForFunction(() => document.querySelector('.cf-staff').dataset.accidentals === '1');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('printable paper draws each kind of page', async () => {
  const { page, errors, close } = await open('#paper');
  try {
    for (const kind of ['staff', 'grand', 'tab', 'stafftab', 'boxes']) {
      await page.click(`.tabs button[data-v="${kind}"]`);
      await page.waitForFunction(() => document.querySelector('.pa-page svg')?.childElementCount > 5);
    }
    await page.emulateMedia({ media: 'print' });
    assert.equal(await page.$eval('.top', (e) => getComputedStyle(e).display), 'none');
    assert.equal(await page.$eval('.pa-page', (e) => getComputedStyle(e).display), 'block');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('the drone and pitch pipe play without trouble', async () => {
  const { page, errors, close } = await open('#drone');
  try {
    await page.click('.note-grid button[data-v="9"]');
    assert.equal(await page.textContent('.dr-note'), 'A');
    assert.ok(await page.$('.tool-drone.on'));
    await page.click('.tool-drone .big-btn');
    assert.ok(!(await page.$('.tool-drone.on')));
    await page.goto(mock.base + '/music-tools/#pipe');
    await page.dispatchEvent('.pp-hole[data-pc="7"]', 'pointerdown');
    await page.waitForTimeout(200);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('the spectrogram draws what is played on it and what the microphone hears, and closes the microphone', async () => {
  const { page, errors, close } = await open('#spectrogram');
  try {
    const bright = () => page.$eval('.sp-canvas', (c) => {
      const d = c.getContext('2d').getImageData(c.width - 40, 0, 30, c.height).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] > 150) n++;
      return n;
    });
    await page.waitForTimeout(300);
    assert.equal(await bright(), 0);
    const b = await page.locator('.sp-stage').boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 3, { steps: 10 });
    await page.waitForTimeout(500);
    assert.ok(await bright() > 0, 'the drawn tone shows');
    await page.mouse.up();
    await page.waitForTimeout(1500);
    await page.click('.tool-spectrogram .big-btn');
    await page.waitForTimeout(600);
    assert.ok(await bright() > 0, 'the 440 Hz tone heard shows');
    await page.click('.title');
    await page.waitForSelector('.tiles');
    assert.ok(await page.evaluate(() => window.__tracks.length === 1 && window.__tracks[0].readyState === 'ended'));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
