/* Music Library (library/): recordings on shelves, each credited while it plays.
   - Every track in library.json has its file, a known shelf, a license and a source link;
     no non-commercial or no-derivatives license ever gets in.
   - The recordings come by byte range through the Worker (long pieces, iPads).
   - The page: shelves, a shelf chip shows only that shelf, a track plays with its credit,
     and Next goes on through the same shelf. It plays what Kyle published first.
   - What this device has heard and starred: a dot until enough has really played, stars on the
     cards and in the player, a shelf of each, all kept on the device.
   - Publishing (cleanLibrary, the Worker's /api/live/library): only free licenses, every
     track on a shelf, and every uploaded recording there; uploads come by byte range.
   - The musicians over the player: a lineup for every recording, read from the credit when it
     isn't listed; they pop up, move while it plays, rest when it's paused, let taps
     between them through, and stand still with reduced motion. Animals or stick figures; every
     stick lands on its drum, every bow slides along itself, no arm is out of reach and no
     elbow snaps across in either. The figures' bodies go with the recording's beat.
   - A tapped musician tells about the instrument, with a link to its museum exhibit.
   - The studio (/studio/library/): reorder, shelves, take away and put back, upload, publish;
     recordings waiting in new.json are added from New.
   - The nightly backup keeps those until they're published. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { register, createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

register('./cf-loader.mjs', import.meta.url);
const W = await import('../worker/index.js');
const { cleanLibrary, LICENSE } = await import('../library/clean.js');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = new URL('../library/', import.meta.url);
const waiting = JSON.parse(fs.readFileSync(new URL('new.json', ROOT), 'utf8')).tracks;
const lib = JSON.parse(fs.readFileSync(new URL('library.json', ROOT), 'utf8'));
// A shelf to try things on: the first with a few tracks, whatever Kyle has published.
const SHELF = lib.shelves.find((s) => lib.tracks.filter((t) => t.shelves.includes(s.id)).length >= 3);

test('every track is complete, free to use, and on a shelf', () => {
  const shelves = new Set(lib.shelves.map((s) => s.id));
  const ids = new Set();
  const files = new Set(fs.readdirSync(new URL('audio/', ROOT)));
  for (const t of [...lib.tracks, ...waiting]) {
    assert.ok(!ids.has(t.id), `${t.id} twice`);
    ids.add(t.id);
    for (const k of ['title', 'composer', 'by', 'license', 'source']) assert.ok(t[k], `${t.id}: ${k}`);
    assert.match(t.file, /^[\w-]+\.mp3$/);
    assert.ok(files.has(t.file), `${t.file} missing`);
    assert.match(t.license, /^(public domain|CC0|CC BY(-SA)? [\d.]+)$/, `${t.id}: ${t.license}`);
    assert.match(t.source, /^https:\/\//);
    assert.ok(t.shelves.length && t.shelves.every((s) => shelves.has(s)), t.id);
    assert.ok(t.secs > 0);
  }
  for (const s of shelves) assert.ok(lib.tracks.some((t) => t.shelves.includes(s)), `${s} empty`);
  assert.deepEqual(cleanLibrary(lib), lib, 'the repo\'s file passes the Worker\'s check as it is');
  if (waiting.length) assert.deepEqual(cleanLibrary({ shelves: lib.shelves, tracks: waiting }).tracks, waiting);
  for (const f of files) assert.ok([...lib.tracks, ...waiting].some((t) => t.file === f), `${f} not in library.json or new.json`);
});

test('the recordings come by byte range', async () => {
  const env = { ASSETS: { async fetch() {
    return new Response(new Uint8Array(500), { headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': '500' } });
  } } };
  const r = await W.default.fetch(new Request('https://x.test/library/audio/vltava.mp3', { headers: { Range: 'bytes=100-199' } }), env, {});
  assert.equal(r.status, 206);
  assert.equal(r.headers.get('Content-Range'), 'bytes 100-199/500');
  const page = await W.default.fetch(new Request('https://x.test/library/library.js', { headers: { Range: 'bytes=0-1' } }), env, {});
  assert.equal(page.status, 200);
});

let mock, browser;
before(async () => { mock = await startMock({ headers: true }); browser = await chromium.launch(); });
after(async () => { await browser?.close(); await mock?.close(); });

test('shelves, a credited track, and on through the shelf', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(mock.base + '/library/');
  await page.waitForSelector('.track');
  assert.equal(await page.locator('.shelf').count(), lib.shelves.length);

  await page.click(`.chip[href="#${SHELF.id}"]`);
  await page.waitForFunction(() => document.querySelectorAll('.shelf').length === 1);
  const onShelf = lib.tracks.filter((t) => t.shelves.includes(SHELF.id));
  assert.equal(await page.locator('.track').count(), onShelf.length);

  await page.locator('.track').first().click();
  await page.waitForSelector('#player:not([hidden])');
  assert.equal(await page.textContent('#now-title'), onShelf[0].title);
  assert.equal(await page.getAttribute('#credit a', 'href'), onShelf[0].source);
  assert.match(await page.textContent('#credit'), new RegExp(onShelf[0].by.replace(/[^\w ]/g, '.')));
  await page.waitForFunction(() => document.getElementById('audio').currentTime > 0.2, null, { timeout: 10000 });

  await page.click('#next');
  assert.equal(await page.textContent('#now-title'), onShelf[1].title);
  await page.click('#play');
  await page.waitForFunction(() => document.getElementById('audio').paused);
  assert.deepEqual(errors, []);
  await page.close();
});

/* ---------- The musicians over the player ---------- */

test('every recording has its musicians, and a new one is read from its credit', async () => {
  const E = await import('../library/ensembles.js');
  const { PARTS, cast } = await import('../library/players.js');
  const parts = (l) => [...E.row(l.front), ...E.row(l.back)].map((p) => p.part);
  for (const l of [...Object.values(E.TRACKS), ...Object.values(E.LINEUPS), ...lib.tracks.map(E.lineupFor)]) {
    assert.ok(E.row(l.front, false).length, 'someone comes out on a phone');
    for (const p of parts(l)) assert.ok(PARTS[p], p);
  }
  const by = (credit) => parts(E.guess({ by: credit, title: 'X' }));
  assert.deepEqual(by('Someone, piano'), ['piano']);
  assert.deepEqual(by('Someone, cello, and Someone Else, piano'), ['cello', 'piano']);
  assert.deepEqual(by('Someone and Someone Else, fiddles (1922)'), ['fiddle', 'fiddle']);
  assert.deepEqual(by('Borodin String Quartet'), ['violin', 'violin', 'viola', 'cello']);
  assert.deepEqual(by('Someone, clarinet, with the Borodin String Quartet'), ['violin', 'violin', 'viola', 'cello', 'clarinet']);
  assert.ok(by('Berlin Philharmonic').includes('conductor'));
  assert.ok(by('Someone, piano, with the Berlin Philharmonic').includes('piano'));
  assert.ok(by('United States Navy Band').includes('tuba'));
  assert.ok(by('Original Dixieland Jazz Band').includes('banjo'));
  assert.ok(by('Westminster Choir').every((p) => p === 'singer'));
  assert.deepEqual(by('Unknown'), ['gramophone', 'listener']);
  const who = cast(E.row(E.LINEUPS.quartet.front)).map((p) => p.kind);
  assert.equal(new Set(who).size, 4, 'four different animals');
});

test('what the musicians move to fits its recording', () => {
  const dir = new URL('moves/', ROOT);
  for (const file of fs.readdirSync(dir)) {
    const m = JSON.parse(fs.readFileSync(new URL(file, dir), 'utf8'));
    assert.equal(m.how.length, m.hits.length, file);
    assert.match(m.how, /^[a-o]+$/, file);
    assert.match(m.level, /^[0-9a-z]+$/, file);
    const t = lib.tracks.find((x) => `${x.id}.json` === file);
    if (!t) continue;   // taken out of the library since
    assert.ok(Math.abs(m.level.length / 10 - t.secs) < 3, `${file}: as long as its recording`);
    assert.ok(m.hits.reduce((a, b) => a + b, 0) / 100 <= t.secs + 1, file);
  }
});

test('the musicians pop up, play, rest when paused, and change with the recording', async () => {
  const { lineupFor, row } = await import('../library/ensembles.js');
  const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(mock.base + '/library/');
  await page.waitForSelector('.track');
  assert.equal(await page.locator('.stage').count(), 0, 'nobody before something plays');
  await page.click(`.chip[href="#${SHELF.id}"]`);
  const onShelf = lib.tracks.filter((t) => t.shelves.includes(SHELF.id));
  const want = (t) => { const l = lineupFor(t); return [...row(l.front, false), ...row(l.back, false)].map((p) => p.part).sort(); };
  const out = () => page.locator('.cast:not(.off) .musician').evaluateAll((l) => l.map((e) => e.dataset.part).sort());
  const pose = () => page.locator('.cast:not(.off)').evaluate((e) => [...e.querySelectorAll('.m-all, .m-arm path, [data-bit]')].map((n) => (n.getAttribute('transform') || '') + (n.getAttribute('d') || '')).join());

  await page.locator('.track').first().click();
  await page.waitForSelector('.musician');
  assert.deepEqual(await out(), want(onShelf[0]));
  await page.waitForFunction(() => document.getElementById('audio').currentTime > 1.5, null, { timeout: 15000 });
  const one = await pose();
  await page.waitForFunction(() => document.getElementById('audio').currentTime > 2.2);
  assert.notEqual(await pose(), one, 'they move with it');

  // They stand on the bar, inside the page, and a tap beside them goes through to the list.
  const seen = await page.evaluate(() => {
    const bar = document.getElementById('player').getBoundingClientRect();
    const stage = document.querySelector('.stage').getBoundingClientRect();
    const m = document.querySelector('.musician').getBoundingClientRect();
    return { gap: bar.top - stage.bottom, wide: document.documentElement.scrollWidth, 
      through: !document.elementFromPoint(3, m.top + 2)?.closest('.stage') };
  });
  assert.ok(Math.abs(seen.gap - 6) < 1);
  assert.equal(seen.wide, 390);
  assert.ok(seen.through);

  await page.click('#play');
  await page.waitForTimeout(2200);
  const resting = await pose();
  await page.waitForTimeout(400);
  assert.equal(await pose(), resting, 'still when paused');

  await page.click('#next');
  await page.waitForFunction(() => document.querySelectorAll('.cast').length === 1 && document.querySelector('.cast:not(.off)'));
  assert.deepEqual(await out(), want(onShelf[1]));
  assert.deepEqual(errors, []);
  await page.close();
});

test('with reduced motion the musicians stand still', async () => {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, reducedMotion: 'reduce' });
  await page.goto(mock.base + '/library/');
  await page.locator('.track').first().click();
  await page.waitForSelector('.musician');
  await page.waitForFunction(() => document.getElementById('audio').currentTime > 0.5, null, { timeout: 10000 });
  const pose = () => page.locator('.m-all').evaluateAll((l) => l.map((n) => n.getAttribute('transform')).join());
  const one = await pose();
  await page.waitForTimeout(700);
  assert.equal(await pose(), one);
  assert.equal(await page.locator('.musician').first().evaluate((e) => getComputedStyle(e).animationName), 'none');
  await page.close();
});

const at = (o = {}) => ({ time: 3, on: 1, loud: 0.9, beat: 4, n: 6, p: 0, len: 0.6, since: 0, next: 0.6, low: false, hit: 1, pulse: 1, ...o });

test('sticks land on their drums and bows slide along themselves, in both views', async () => {
  const { PARTS } = await import('../library/players.js');
  const { FIGURES } = await import('../library/figures.js');
  // Where each stick lands: [hand, stick length, x, y, half width, half height] of what it hits.
  const LANDS = [
    ['timpani', PARTS, 'l', 30, 52, 183, 44, 11], ['timpani', PARTS, 'r', 30, 148, 183, 44, 11],
    ['snare', PARTS, 'l', 28, 100, 182, 42, 12], ['snare', PARTS, 'r', 28, 100, 182, 42, 12],
    ['xylophone', PARTS, 'l', 30, 63, 185, 35, 14], ['xylophone', PARTS, 'r', 30, 137, 185, 35, 18],
    ['bassdrum', PARTS, 'r', 30, 96, 200, 46, 46],
    ['drums', PARTS, 'l', 28, 48, 186, 28, 8], ['drums', PARTS, 'r', 28, 178, 146, 28, 7],
    ['timpani', FIGURES, 'l', 25.8, 64, 139, 33, 7.6], ['timpani', FIGURES, 'r', 25.8, 136, 139, 33, 7.6],
    ['snare', FIGURES, 'l', 24, 100, 134, 24, 6.7], ['snare', FIGURES, 'r', 24, 100, 134, 24, 6.7],
    ['xylophone', FIGURES, 'l', 25.8, 76, 140, 23, 10], ['xylophone', FIGURES, 'r', 25.8, 124, 140, 23, 13],
    ['bassdrum', FIGURES, 'r', 25.8, 126, 138, 13, 44],
    ['drums', FIGURES, 'l', 24, 56, 150, 21, 5.9], ['drums', FIGURES, 'r', 24, 162, 113, 22, 5],
  ];
  for (const [part, view, hand, len, x, y, w, h] of LANDS) {
    const [px, py, turn] = view[part].move(at({ n: hand === 'l' ? 7 : 6 }))[hand];
    const a = (turn * Math.PI) / 180;
    const off = [px + len * Math.cos(a) - x, py + len * Math.sin(a) - y];
    // The tip's own size counts: a mallet's head is a few units across.
    assert.ok((off[0] / (w + 2)) ** 2 + (off[1] / (h + 2)) ** 2 <= 1, `${view === PARTS ? 'animal' : 'figure'} ${part} ${hand}: ${off.map(Math.round)}`);
  }
  for (const view of [PARTS, FIGURES]) for (const part of ['violin', 'fiddle', 'viola', 'cello', 'bass']) {
    const [a, b] = [0, 1].map((p) => view[part].move(at({ p, len: 1.2 })).l);
    const a1 = (a[2] * Math.PI) / 180;
    assert.equal(a[2], b[2]);
    assert.ok(Math.abs((b[0] - a[0]) * Math.sin(a1) - (b[1] - a[1]) * Math.cos(a1)) < 0.5, part);
    assert.ok(Math.hypot(b[0] - a[0], b[1] - a[1]) > 15, `${part} bows`);
  }
});

test('stick figures: every part has one, and no arm is out of reach', async () => {
  const { PARTS } = await import('../library/players.js');
  const { FIGURES } = await import('../library/figures.js');
  for (const [part, P] of Object.entries(PARTS)) if (!P.thing) assert.ok(FIGURES[part], part);
  const page = await browser.newPage();
  await page.goto(mock.base + '/library/');
  const bad = await page.evaluate(async (moments) => {
    const { FIGURES, figure } = await import('/library/figures.js');
    const out = [];
    for (const part of Object.keys(FIGURES)) for (const solo of [false, true]) {
      const x = figure({ part, solo });
      for (const m of moments) {
        x.pose(m, null);
        for (const s of ['l', 'r']) {
          const n = x.el.querySelector(`.f-arm-${s} .f-limb path`).getAttribute('d').match(/-?[\d.]+/g).map(Number);
          const long = Math.max(Math.hypot(n[2] - n[0], n[3] - n[1]), Math.hypot(n[4] - n[2], n[5] - n[3]));
          if (!(long < 37)) out.push(`${part} ${s} ${Math.round(long)}`);
        }
      }
    }
    return [...new Set(out)];
  }, [0, 1, 2, 3, 4, 5, 6, 7].flatMap((n) => [0, 0.5, 1].map((p) => at({ n, p, beat: n + p, since: p * 0.6, next: (1 - p) * 0.6, on: n === 7 ? 0 : 1 }))));
  assert.deepEqual(bad, []);
  await page.close();
});

test('a bow is drawn over the arm that holds the neck, in both views', async () => {
  const page = await browser.newPage();
  await page.goto(mock.base + '/library/');
  const order = await page.evaluate(async () => {
    const { figure } = await import('/library/figures.js');
    const { cast, musician } = await import('/library/players.js');
    return ['violin', 'fiddle', 'viola', 'cello', 'bass'].flatMap((part) => [figure({ part }), musician(cast([{ part }])[0])])
      .map(({ el }) => [...el.querySelectorAll('.f-arm-l, .f-arm-r, .m-arm')].at(-1).getAttribute('class').at(-1));
  });
  assert.deepEqual(order, Array(10).fill('l'));
  await page.close();
});

test('no elbow or knee snaps across as they play, in both views, and figures go down on the beat', async () => {
  const id = lib.tracks.map((t) => t.id).find((x) => x === 'haydn-lark-quartet-1') || lib.tracks[0].id;
  const page = await browser.newPage();
  await page.goto(mock.base + '/library/');
  const { bad, low } = await page.evaluate(async (id) => {
    const { figure } = await import('/library/figures.js');
    const { PARTS, cast, musician } = await import('/library/players.js');
    const { hear, notesFor, feel } = await import('/library/stage.js');
    const heard = hear(await (await fetch(`/library/moves/${id}.json`)).json(), 60);
    const body = feel(heard);
    const nums = (n) => n.getAttribute('d').match(/-?[\d.]+/g).map(Number);
    const bad = new Set();
    const heads = [];
    for (const part of Object.keys(PARTS).filter((p) => !PARTS[p].thing)) {
      const list = notesFor(heard, body, PARTS[part].notes);
      for (const [view, x] of [['figure', figure({ part })], ['animal', musician(cast([{ part }])[0])]]) {
        const limbs = [...x.el.querySelectorAll('.f-limb path:first-child, .f-leg-l path:first-child, .f-leg-r path:first-child, .m-arm > path:first-child')];
        let was = null;
        for (let t = 5; t < 25; t += 1 / 30) {
          const i = list.findLastIndex((n) => n.t <= t), b = body.beats.findLastIndex((n) => n <= t);
          const start = list[i]?.t ?? 0, end = list[i + 1]?.t ?? start + 1;
          const beat = b + (t - body.beats[b]) / (body.beats[b + 1] - body.beats[b]);
          x.pose({ time: t, on: 1, loud: 0.8, beat, n: i + 1, p: (t - start) / (end - start), len: end - start, since: t - start, next: end - t, low: false, hit: 0, pulse: 1 }, 1 / 30);
          const now = limbs.map(nums);
          was?.forEach((a, k) => {
            const c = now[k];
            const side = (v) => (v[4] - v[0]) * (v[3] - v[1]) - (v[5] - v[1]) * (v[2] - v[0]);
            if (side(a) * side(c) < 0 && Math.hypot(c[2] - a[2], c[3] - a[3]) > 12) bad.add(`${view} ${part}`);
          });
          was = now;
        }
      }
    }
    // A singer's head is lowest as the beat comes.
    const s = figure({ part: 'singer' });
    for (let k = 0; k < 20; k++) {
      s.pose({ time: 0, on: 1, loud: 0.8, beat: 4 + k / 20, n: 1, p: 0.5, len: 1, since: 0.5, next: 0.5, hit: 0, pulse: 1 }, null);
      heads.push(Number(/translate\(\S+ (\S+)\)/.exec(s.el.querySelector('.f-head').getAttribute('transform'))[1]));
    }
    return { bad: [...bad], low: { at: heads.indexOf(Math.max(...heads)), deep: Math.max(...heads) - Math.min(...heads) } };
  }, id);
  assert.deepEqual(bad, []);
  assert.equal(low.at, 0);
  assert.ok(low.deep > 4, `goes down ${low.deep}`);
  await page.close();
});

test('the beat they feel: the strong one first, plain in a march, faint in a smooth tune', async () => {
  globalThis.matchMedia ??= () => ({ matches: false });   // the module asks as it loads
  const { feel } = await import('../library/stage.js');
  const beats = Array.from({ length: 16 }, (_, i) => i * 0.5);
  const march = feel({ beats, hits: beats.map((t, i) => ({ t, hard: i % 2 ? 1 : 0.6 })) });
  assert.equal(march.beats[0], 0.5, 'starts on the harder one');
  assert.ok(march.pulse.every((p) => p > 0.9));
  const smooth = feel({ beats, hits: beats.map((t) => ({ t: t + 0.25, hard: 1 })) });
  assert.ok(smooth.pulse.every((p) => p === 0));
  const slow = feel({ beats, hits: beats.map((t) => ({ t, hard: 1 })) }, true);
  assert.deepEqual(slow.beats, beats.filter((b, i) => i % 2 === 0));
  assert.ok(slow.pulse.every((p) => p === 0.5));
});

test('bows, slides, sticks and strums go with the beat', async () => {
  globalThis.matchMedia ??= () => ({ matches: false });
  const { feel, notesFor } = await import('../library/stage.js');
  const { PARTS } = await import('../library/players.js');
  const { FIGURES } = await import('../library/figures.js');
  const beats = Array.from({ length: 16 }, (_, i) => 1 + i * 0.5);
  // The recording's own notes come a little off the beat; two to each.
  const hits = beats.flatMap((t) => [{ t: t + 0.04, hard: 0.8 }, { t: t + 0.29, hard: 0.6 }]);
  const play = (part, h = hits, slow = false) => { const heard = { beats, hits: h }; return notesFor(heard, feel(heard, slow), PARTS[part].notes).map((n) => n.t); };
  const twos = beats.flatMap((t) => [t, t + 0.25]);
  for (const part of ['violin', 'trombone', 'piano', 'snare', 'guitar']) assert.deepEqual(play(part), twos, part);
  for (const part of ['cello', 'bass', 'tuba', 'cymbals']) assert.deepEqual(play(part), beats, part);
  assert.deepEqual(play('violin', []), beats, 'a stroke a beat through a long note');
  assert.deepEqual(play('violin', hits, true), beats.filter((t, i) => i % 2 === 0), 'long bows when it’s slow');
  // Every note moves the slide, well out and well in.
  for (const view of [PARTS, FIGURES]) for (let n = 1; n < 12; n++) {
    const [a, b] = [n, n + 1].map((k) => Number(/-?[\d.]+/.exec(view.trombone.move(at({ n: k })).bits.slide.t)[0]));
    assert.ok(Math.abs(a - b) > 5, `note ${n}: ${a} to ${b}`);
  }
});

test('on the page, as a recording plays, hands, bows, slides and sticks really move', async () => {
  // [recording, part, what's watched in either view, how far it goes at least]. None of these moves with the body.
  const L = '.f-arm-l .f-held, .m-arm.l .m-held', R = '.f-arm-r .f-held, .m-arm.r .m-held';
  const WATCH = [['haydn-lark-quartet-1', 'cello', L, 20], ['oliver-chattanooga-stomp-1923', 'trombone', '[data-bit=slide]', 15],
    ['oliver-chattanooga-stomp-1923', 'piano', R, 7], ['oliver-chattanooga-stomp-1923', 'drums', L, 5]];
  await Promise.all(['kids', 'grownups'].flatMap((view) => [...new Set(WATCH.map((w) => w[0]))].map(async (id) => {
    const page = await browser.newPage();
    await page.addInitScript((v) => localStorage.setItem('mwm-library-view', v), view);
    await page.goto(mock.base + '/library/');
    await page.locator(`[data-id="${id}"]`).first().click();
    await page.waitForFunction(() => document.getElementById('audio').currentTime > 1.5, null, { timeout: 15000 });
    const far = await page.evaluate(async (watch) => {
      const at = watch.map(() => []);
      for (const end = performance.now() + 3000; performance.now() < end;) {
        await new Promise(requestAnimationFrame);
        watch.forEach(([, part, q], i) => { const m = document.querySelector(`.cast:not(.off) [data-part=${part}]`).querySelector(q).getAttribute('transform'); at[i].push(m.match(/-?[\d.]+/g).slice(0, 2).map(Number)); });
      }
      return at.map((l) => Math.max(...[0, 1].map((k) => Math.max(...l.map((x) => x[k] || 0)) - Math.min(...l.map((x) => x[k] || 0)))));
    }, WATCH.filter((w) => w[0] === id));
    WATCH.filter((w) => w[0] === id).forEach(([, part, , least], i) => assert.ok(far[i] >= least, `${view} ${part} moves ${far[i]}`));
    await page.close();
  })));
});

test('animals or stick figures, and a tapped musician tells about the instrument', async () => {
  const { EXHIBITS } = await import('../museum/data.js');
  const { PARTS } = await import('../library/players.js');
  const { about } = await import('../library/about.js');
  for (const part of Object.keys(PARTS).filter((p) => p !== 'listener')) {
    const a = about(part);
    assert.ok(a.name && a.facts.length >= 3, part);
    if (a.id) assert.ok(EXHIBITS.some((e) => e.id === a.id), part);
  }
  assert.deepEqual(Object.keys(PARTS).filter((p) => p !== 'listener' && !about(p).id).sort(), ['conductor', 'gramophone', 'singer']);
  for (const p of ['harpsichord', 'harmonica']) assert.equal(about(p).id, p);   // its own exhibit, not a cousin's
  assert.equal(about('violin', { violin: { facts: ['Kyle’s own.'] } }).facts[0], 'Kyle’s own.');

  const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(mock.base + '/library/');
  await page.waitForSelector('.track');
  assert.equal(await page.locator('[data-view=kids]').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
  const track = lib.tracks.find((t) => t.id === 'haydn-lark-quartet-1') || lib.tracks[0];
  await page.locator(`.track[data-id="${track.id}"]`).first().click();
  await page.waitForSelector('.musician .m-all');
  assert.equal(await page.locator('.figure').count(), 0);
  await page.click('[data-view=grownups]');
  await page.waitForSelector('.cast.grownups:not(.off) .figure');
  await page.waitForFunction(() => document.querySelectorAll('.cast').length === 1);

  const first = page.locator('.musician[role=button]').first();
  const part = await first.getAttribute('data-part');
  await page.waitForTimeout(900);
  await first.locator('.f-tap').click();
  await page.waitForSelector('dialog.about[open]');
  assert.equal(await page.locator('.about h2').textContent(), about(part).name);
  assert.equal(await page.locator('.about-go').getAttribute('href'), `/museum/#${about(part).id}`);
  assert.ok(await page.evaluate(() => !document.getElementById('audio').paused), 'the music plays on');
  await page.click('.about-x');
  assert.equal(await page.locator('dialog.about[open]').count(), 0);
  await first.focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector('dialog.about[open]');

  // It's remembered here; the homepage's side is where it starts.
  await page.reload();
  assert.equal(await page.locator('[data-view=grownups]').getAttribute('aria-pressed'), 'true');
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('mwm-home-who', 'grownups'); });
  await page.reload();
  assert.equal(await page.locator('[data-view=grownups]').getAttribute('aria-pressed'), 'true');
  assert.deepEqual(errors, []);
  await page.close();
});

/* ---------- Publishing ---------- */

const T = (o = {}) => ({ id: 'a', file: 'a.mp3', title: 'A', composer: 'C', by: 'B', license: 'CC0', source: 'https://archive.org/x', shelves: ['s'], secs: 60, ...o });
const one = (o) => cleanLibrary({ shelves: [{ id: 's', name: 'S' }], tracks: [T(o)] });

test('only free licenses, a shelf, a source and a recording', () => {
  for (const l of ['public domain', 'CC0', 'CC BY 4.0', 'CC BY-SA 2.0']) assert.equal(typeof one({ license: l }), 'object', l);
  for (const l of ['CC BY-NC 4.0', 'CC BY-ND 4.0', 'all rights reserved', '']) assert.match(one({ license: l }), /license/, l);
  assert.match(one({ shelves: ['nope'] }), /shelf/);
  assert.match(one({ source: 'http://archive.org/x' }), /source/);
  assert.match(one({ file: '../x.mp3' }), /recording/);
  assert.match(one({ file: '/api/live/library/zz.mp3' }), /recording/);
  assert.equal(one({ file: '/api/live/library/0123456789abcdef.mp3' }).tracks[0].file, '/api/live/library/0123456789abcdef.mp3');
  assert.match(one({ composer: ' ' }), /composer/);
  assert.match(one({ secs: 0 }), /length/);
  assert.deepEqual(Object.keys(one({ extra: 1 }).tracks[0]), ['id', 'file', 'title', 'composer', 'by', 'license', 'source', 'shelves', 'secs']);
});

test('the Worker: uploads by range, publishing needs every upload, only the studio changes it', async () => {
  const store = new Map();
  const storage = {
    async get(k) { return Array.isArray(k) ? new Map(k.filter((x) => store.has(x)).map((x) => [x, store.get(x)])) : store.get(k); },
    async put(k, v) { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) store.set(a, b); else store.set(k, v); },
    async delete(k) { for (const x of [].concat(k)) store.delete(x); }
  };
  const live = new W.Live({ storage }, {});
  const env = { LIVE: { idFromName: (n) => n, get: () => live }, ACCESS_TEAM: 'example.cloudflareaccess.com', ACCESS_AUD: 'aud' };
  const go = (path, init) => W.default.fetch(new Request('https://mrwashburnmusic.com' + path, init), env, { waitUntil() {} });
  const up = '0123456789abcdef';
  assert.equal((await go('/studio/api/live/library', { method: 'PUT', body: JSON.stringify(lib) })).status, 401);
  assert.equal((await go(`/studio/api/live/library/${up}.mp3`, { method: 'PUT', body: new Uint8Array([0x49, 0x44, 0x33]) })).status, 401);
  assert.equal((await go('/api/live/library.json')).status, 404);

  // Straight to the object, past the sign-in: 2.5 MB, so it spans three pieces.
  const bytes = new Uint8Array(2.5 * 1024 * 1024).map((_, i) => i % 251);
  bytes.set([0x49, 0x44, 0x33]);
  await live.putLibAudio(up, bytes.buffer);
  const whole = await go(`/api/live/library/${up}.mp3`);
  assert.equal(whole.status, 200);
  assert.deepEqual(new Uint8Array(await whole.arrayBuffer()), bytes);
  const part = await go(`/api/live/library/${up}.mp3`, { headers: { Range: `bytes=${1024 * 1024 - 2}-${1024 * 1024 + 1}` } });
  assert.equal(part.status, 206);
  assert.equal(part.headers.get('Content-Range'), `bytes ${1024 * 1024 - 2}-${1024 * 1024 + 1}/${bytes.length}`);
  assert.deepEqual(new Uint8Array(await part.arrayBuffer()), bytes.subarray(1024 * 1024 - 2, 1024 * 1024 + 2));
  const tail = await go(`/api/live/library/${up}.mp3`, { headers: { Range: 'bytes=-3' } });
  assert.deepEqual(new Uint8Array(await tail.arrayBuffer()), bytes.subarray(-3));
  assert.equal((await go(`/api/live/library/${up}.mp3`, { headers: { Range: `bytes=${bytes.length}-` } })).status, 416);

  const withUp = { ...lib, tracks: [...lib.tracks, T({ id: 'new-one', file: `/api/live/library/${up}.mp3`, shelves: [lib.shelves[0].id] })] };
  const missing = { ...lib, tracks: [...lib.tracks, T({ id: 'other', file: '/api/live/library/fedcba9876543210.mp3', shelves: [lib.shelves[0].id] })] };
  assert.equal((await live.putLibrary(JSON.stringify(missing), ['fedcba9876543210'])).status, 409);
  assert.equal((await live.putLibrary(JSON.stringify(withUp), [up])).status, 200);
  assert.equal((await (await go('/api/live/library.json')).json()).tracks.at(-1).id, 'new-one');

  // An upload nothing plays goes a week after it came.
  store.get('libaudio')[up].at = Date.now() - 8 * 24 * 3600 * 1000;
  await live.putLibrary(JSON.stringify(withUp), [up]);
  assert.ok(store.has(`libaudio:${up}:0`), 'still played: kept');
  await live.putLibrary(JSON.stringify(lib), []);
  assert.ok(!store.has(`libaudio:${up}:0`) && !store.has(`libaudio:${up}:2`));
  assert.equal((await go(`/api/live/library/${up}.mp3`)).status, 404);
});

/* ---------- The studio ---------- */

test('the studio: reorder, a new shelf, take away and put back, upload, publish', async () => {
  const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  let sent = null, uploaded = null;
  await page.route('**/studio/api/live/library', (r) => { sent = JSON.parse(r.request().postData()); r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await page.route(/\/studio\/api\/live\/library\/[0-9a-f]+\.mp3$/, (r) => { uploaded = r.request().url(); r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await page.goto(mock.base + '/studio/library/');
  await page.waitForSelector('.track');
  const publish = page.getByRole('button', { name: 'Publish to site' });
  assert.ok(await publish.isDisabled(), 'nothing to publish yet');

  // Move the shelf's second track up.
  const onShelf = lib.tracks.filter((t) => t.shelves.includes(SHELF.id));
  await page.locator('.seg button', { hasText: SHELF.name }).click();
  await page.getByRole('button', { name: `Move up, ${onShelf[1].title}` }).click();
  assert.deepEqual(await page.locator('.track .title').evaluateAll((l) => l.slice(0, 2).map((i) => i.value)), [onShelf[1].title, onShelf[0].title]);

  // Take one away; it waits under Removed.
  const gone = onShelf[2];
  await page.locator('.track', { has: page.getByLabel(`Title, ${gone.title}`) }).getByRole('button', { name: 'Remove' }).click();
  await page.getByRole('button', { name: 'Remove it?' }).click();
  await page.locator('.seg button', { hasText: 'Removed' }).click();
  assert.deepEqual(await page.locator('.gone-title').allInnerTexts(), [gone.title]);

  // A new shelf, with a new recording on it.
  await page.getByRole('button', { name: 'New shelf' }).click();
  await page.getByLabel('Shelf name').fill('Lullabies');
  await page.getByLabel('Shelf name').press('Enter');
  await page.getByLabel('Shelf name').blur();
  const mp3 = fs.readFileSync(new URL('audio/' + lib.tracks[0].file, ROOT));
  await page.locator('input[type=file]').setInputFiles({ name: 'Brahms_Lullaby.mp3', mimeType: 'audio/mpeg', buffer: mp3 });
  await page.getByLabel('Title, Brahms Lullaby').waitFor();
  assert.match(uploaded, /\/studio\/api\/live\/library\/[0-9a-f]{16}\.mp3$/);
  assert.ok(await publish.isDisabled(), 'it needs its credit first');
  const row = page.locator('.track', { has: page.getByLabel('Title, Brahms Lullaby') });
  const offered = await row.locator('select option').evaluateAll((l) => l.map((o) => o.value).filter(Boolean));
  assert.ok(offered.length && offered.every((l) => LICENSE.test(l)), 'the license menu offers only what the Worker takes');
  // Each change redraws the list, as leaving a field does.
  const type = async (label, text) => { const f = page.getByLabel(`${label}, Brahms Lullaby`); await f.fill(text); await f.blur(); };
  await type('Composer', 'Johannes Brahms');
  await type('Played by', 'Someone, piano');
  await page.getByLabel('License, Brahms Lullaby').selectOption('CC0');
  await type('Source link', 'https://archive.org/details/lullaby');
  await page.waitForFunction(() => !document.querySelector('.track.bad'));

  // Move the new shelf to the front, and publish.
  for (let i = 0; i < lib.shelves.length; i++) await page.getByRole('button', { name: 'Move shelf left' }).click();
  await publish.click();
  await page.waitForFunction(() => document.querySelector('.status').textContent === 'Published');
  assert.equal(sent.shelves[0].name, 'Lullabies');
  assert.deepEqual(cleanLibrary(sent), sent, 'what the studio sends passes the Worker\'s check');
  const added = sent.tracks.find((t) => t.title === 'Brahms Lullaby');
  assert.deepEqual(added.shelves, [sent.shelves[0].id]);
  assert.match(added.file, /^\/api\/live\/library\/[0-9a-f]{16}\.mp3$/);
  assert.equal(added.secs, lib.tracks[0].secs);
  assert.ok(!sent.tracks.some((t) => t.id === gone.id));
  const sentShelf = sent.tracks.filter((t) => t.shelves.includes(SHELF.id)).map((t) => t.id);
  assert.deepEqual(sentShelf.slice(0, 2), [onShelf[1].id, onShelf[0].id]);

  // Put it back.
  await page.locator('.seg button', { hasText: 'Removed' }).click();
  await page.getByRole('button', { name: 'Put back' }).click();
  assert.equal(await page.locator('.seg button', { hasText: 'Removed' }).count(), 0);
  assert.ok(await publish.isEnabled());
  assert.deepEqual(errors, []);
  await page.close();
});

test('the studio: recordings waiting in the repo are heard, added and published', async () => {
  const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const one = (id) => ({ ...T({ id, title: `Piece ${id}`, shelves: [SHELF.id] }), file: lib.tracks[0].file });
  // One of them is published already, so it isn't new.
  await page.route('**/library/new.json', (r) => r.fulfill({ json: { tracks: [one('n1'), one('n2'), one('n3'), lib.tracks[0]] } }));
  let sent = null;
  await page.route('**/studio/api/live/library', (r) => { sent = JSON.parse(r.request().postData()); r.fulfill({ json: { ok: true } }); });
  await page.goto(mock.base + '/studio/library/');
  await page.locator('.seg button', { hasText: 'New' }).click();
  assert.deepEqual(await page.locator('.gone-title').allInnerTexts(), ['Piece n1', 'Piece n2', 'Piece n3']);
  assert.doesNotMatch(await page.locator('#app').innerText(), /\bnull\b/);
  await page.getByRole('button', { name: 'Listen to Piece n1' }).click();
  await page.getByRole('button', { name: 'Stop Piece n1' }).waitFor();
  await page.getByRole('button', { name: 'Add, Piece n2' }).click();
  assert.deepEqual(await page.locator('.gone-title').allInnerTexts(), ['Piece n1', 'Piece n3']);
  await page.getByRole('button', { name: 'Add all' }).click();
  assert.equal(await page.locator('.seg button', { hasText: 'New' }).count(), 0);
  await page.getByRole('button', { name: 'Publish to site' }).click();
  await page.waitForFunction(() => document.querySelector('.status').textContent === 'Published');
  assert.deepEqual(sent.tracks.slice(-3).map((t) => t.id), ['n2', 'n1', 'n3']);
  assert.deepEqual(cleanLibrary(sent), sent);
  assert.deepEqual(errors, []);
  await page.close();
});

test('the studio: a new recording is removed, put back, and removed for good once published', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const one = (id) => ({ ...T({ id, title: `Piece ${id}`, shelves: [SHELF.id] }), file: lib.tracks[0].file });
  await page.route('**/library/new.json', (r) => r.fulfill({ json: { tracks: [one('n1'), one('n2')] } }));
  let sent = null;
  await page.route('**/studio/api/live/library', (r) => { sent = JSON.parse(r.request().postData()); r.fulfill({ json: { ok: true } }); });
  await page.goto(mock.base + '/studio/library/');
  const tabOf = (name) => page.locator('.seg button', { hasText: name });
  const titles = () => page.locator('.gone-title').allInnerTexts();
  const remove = async (title) => {
    const row = page.locator('.track.gone', { hasText: title });
    await row.getByRole('button', { name: 'Remove', exact: true }).click();
    await row.getByRole('button', { name: 'Remove it?' }).click();
  };
  await tabOf('New').click();
  await remove('Piece n1');
  assert.deepEqual(await titles(), ['Piece n2']);
  await tabOf('Removed').click();
  await page.getByRole('button', { name: 'Put back, Piece n1' }).click();
  await tabOf('New').click();
  assert.deepEqual(await titles(), ['Piece n1', 'Piece n2']);
  await remove('Piece n1');
  await page.getByRole('button', { name: 'Publish to site' }).click();
  await page.waitForFunction(() => document.querySelector('.status').textContent === 'Published');
  assert.deepEqual(sent.passed, ['n1']);
  assert.ok(!sent.tracks.some((t) => t.id === 'n1'));
  assert.deepEqual(cleanLibrary(sent), sent);
  // It stays removed when the page opens again.
  await page.route('**/api/live/library.json', (r) => r.fulfill({ json: sent }));
  await page.reload();
  await tabOf('New').click();
  assert.deepEqual(await titles(), ['Piece n2']);
  assert.deepEqual(errors, []);
  await page.close();
});

test('the nightly backup keeps recordings waiting in new.json, and drops the published and removed ones', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pull-'));
  fs.mkdirSync(path.join(dir, 'library/audio'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'tools'));
  fs.mkdirSync(path.join(dir, 'assets/sounds'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'assets/sounds/index.json'), '{}');
  fs.copyFileSync(new URL('../tools/pull_live.py', ROOT), path.join(dir, 'tools/pull_live.py'));
  fs.mkdirSync(path.join(dir, 'library/moves'));
  for (const f of ['no', 'wait']) fs.writeFileSync(path.join(dir, `library/moves/${f}.json`), '{}');
  for (const f of ['old', 'gone', 'in', 'wait', 'no']) fs.writeFileSync(path.join(dir, `library/audio/${f}.mp3`), f);
  const t = (id) => T({ id, file: `${id}.mp3` });
  fs.writeFileSync(path.join(dir, 'library/new.json'), JSON.stringify({ tracks: [t('in'), t('wait'), t('no')] }));
  const live = http.createServer((q, r) => {
    if (q.url !== '/api/live/library.json') { r.writeHead(404); r.end(); return; }
    r.end(JSON.stringify({ shelves: [{ id: 's', name: 'S' }], tracks: [t('old'), t('in')], passed: ['no'] }));
  });
  await new Promise((ok) => live.listen(0, '127.0.0.1', ok));
  try {
    await promisify(execFile)('python3', [path.join(dir, 'tools/pull_live.py'), `http://127.0.0.1:${live.address().port}`]);
    const ids = (f) => JSON.parse(fs.readFileSync(path.join(dir, 'library', f), 'utf8')).tracks.map((x) => x.id);
    assert.deepEqual(ids('new.json'), ['wait']);
    assert.deepEqual(ids('library.json'), ['old', 'in']);
    assert.ok(!('passed' in JSON.parse(fs.readFileSync(path.join(dir, 'library/library.json'), 'utf8'))));
    assert.deepEqual(fs.readdirSync(path.join(dir, 'library/moves')), ['wait.json']);
    assert.deepEqual(fs.readdirSync(path.join(dir, 'library/audio')).sort(), ['in.mp3', 'old.mp3', 'wait.mp3']);
  } finally {
    live.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

/* A repo for the nightly backup to run in, with what it needs for every part. */
function backupDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pull-'));
  for (const d of ['library/audio', 'library/moves', 'tools', 'assets/sounds', 'home']) fs.mkdirSync(path.join(dir, d), { recursive: true });
  fs.writeFileSync(path.join(dir, 'assets/sounds/index.json'), '{}');
  fs.writeFileSync(path.join(dir, 'library/new.json'), JSON.stringify({ tracks: [] }));
  fs.copyFileSync(new URL('../tools/pull_live.py', ROOT), path.join(dir, 'tools/pull_live.py'));
  return dir;
}
const backup = (dir, port) => promisify(execFile)('python3', [path.join(dir, 'tools/pull_live.py'), `http://127.0.0.1:${port}`]);

test('the nightly backup keeps working after a studio upload is saved: the next night skips it', async () => {
  const dir = backupDir();
  const up = '0123456789abcdef';
  const mp3 = Buffer.from('ID3 a recording');
  let fetched = 0;
  const live = http.createServer((q, r) => {
    if (q.url === '/api/live/library.json') return r.end(JSON.stringify({ shelves: [{ id: 's', name: 'S' }], tracks: [T({ id: 'tune', file: `/api/live/library/${up}.mp3` })] }));
    if (q.url === `/api/live/library/${up}.mp3`) {
      r.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Content-Length': mp3.length });
      if (q.method === 'HEAD') return r.end();
      fetched++;
      return r.end(mp3);
    }
    r.writeHead(404); r.end();
  });
  await new Promise((ok) => live.listen(0, '127.0.0.1', ok));
  try {
    for (let night = 1; night <= 3; night++) await backup(dir, live.address().port);
    assert.equal(fetched, 1, 'downloaded once');
    assert.deepEqual(fs.readFileSync(path.join(dir, 'library/audio/tune.mp3')), mp3);
    assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'library/library.json'), 'utf8')).tracks[0].file, 'tune.mp3');
  } finally {
    live.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('one part of the backup failing leaves the others backed up', async () => {
  const dir = backupDir();
  fs.writeFileSync(path.join(dir, 'library/library.json'), '{"before": true}\n');
  const live = http.createServer((q, r) => {
    // A recording the library lists but the site can't find, ahead of the news in the script.
    if (q.url === '/api/live/library.json') return r.end(JSON.stringify({ shelves: [], tracks: [T({ id: 'gone', file: '/api/live/library/fedcba9876543210.mp3' })] }));
    if (q.url === '/api/live/news.json') return r.end(JSON.stringify({ posts: [{ id: 'p', title: 'Hi' }] }));
    r.writeHead(404); r.end();
  });
  await new Promise((ok) => live.listen(0, '127.0.0.1', ok));
  try {
    const err = await backup(dir, live.address().port).then(() => null, (e) => e);
    assert.ok(err, 'it still fails, so the nightly job says so');
    assert.match(err.stderr, /library: NOT backed up: Missing \/api\/live\/library\/fedcba9876543210\.mp3/);
    assert.match(err.stderr, /Not backed up: library$/m);
    assert.equal(fs.readFileSync(path.join(dir, 'library/library.json'), 'utf8'), '{"before": true}\n', 'the library is left as it was');
    assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'home/news.json'), 'utf8')).posts[0].title, 'Hi', 'the news after it is backed up');
  } finally {
    live.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the nightly job commits what the other parts pulled when one fails', () => {
  const job = fs.readFileSync(new URL('../.github/workflows/pull-live.yml', import.meta.url), 'utf8');
  assert.match(job, /- name: Commit what changed\n\s+if: \$\{\{ !cancelled\(\) \}\}/);
});

/* ---------- Heard and starred, on this device ---------- */

test('heard means enough of it really played', async () => {
  const { listener, enough } = await import('../library/mine.js');
  assert.equal(enough(200), 30);
  assert.equal(enough(20), 10);
  let now = 0;
  const l = listener(() => now);
  l.restart();
  now = 5; assert.equal(l.to(5), 5);
  now = 6; assert.equal(l.to(180), 6, 'a skip ahead counts only the second that passed');
  now = 7; assert.equal(l.to(10), 6, 'going back takes nothing off');
  now = 100; l.from(10); now = 101;
  assert.equal(l.to(11), 7, 'a pause counts for nothing');
  now = 131; assert.equal(l.to(41), 37, 'a locked screen that reports late still counts');
  l.restart(); assert.equal(l.to(0), 0);
});

test('unheard dots and stars, kept on the device', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const page = await ctx.newPage();
  const errors = [], sent = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => { if (r.method() !== 'GET') sent.push(r.postData() || ''); });
  // Two short ones, so half of one goes by quickly, and nothing else to hear.
  const [a, b] = lib.tracks.filter((t) => t.shelves.includes(SHELF.id));
  const small = { shelves: [SHELF], tracks: [{ ...a, shelves: [SHELF.id], secs: 2 }, { ...b, shelves: [SHELF.id], secs: 600 }] };
  await page.route('**/api/live/library.json', (r) => r.fulfill({ json: small }));
  await page.goto(mock.base + '/library/');
  const card = (t) => page.locator(`.track[data-id="${t.id}"]`);
  const starOn = (t) => page.locator(`.tracks .star[data-id="${t.id}"]`);
  const chip = (name) => page.locator('.chip', { hasText: name });
  await card(a).waitFor();
  assert.equal(await page.locator('.track.unheard').count(), 2);
  assert.match(await card(a).getAttribute('aria-label'), /not heard yet/);
  assert.ok(await chip('Not heard yet').isVisible());
  assert.ok(await chip('Starred').isHidden(), 'nothing starred yet');

  await chip('Not heard yet').click();
  await card(a).click();
  await page.waitForFunction(() => document.querySelectorAll('.track.unheard').length === 1);
  assert.equal(await page.locator('.track').count(), 2, 'the card stays put once heard');
  assert.doesNotMatch(await card(a).getAttribute('aria-label'), /not heard/);
  await page.click('#next');
  assert.equal(await page.textContent('#now-title'), b.title, 'Next goes on through what was listed');

  // Skipping through isn't hearing it.
  await page.evaluate(() => { const s = document.getElementById('seek'); s.value = String(s.max * .9); s.dispatchEvent(new Event('input')); s.dispatchEvent(new Event('change')); });
  await page.waitForTimeout(700);
  assert.equal(await page.locator('.track.unheard').count(), 1);

  // A star in the player shows on the card, and the other way round.
  await page.click('#star');
  assert.equal(await starOn(b).getAttribute('aria-pressed'), 'true');
  await starOn(b).click();
  assert.equal(await page.getAttribute('#star', 'aria-pressed'), 'false');
  await starOn(b).click();
  await page.reload();
  await card(b).waitFor();
  assert.equal(await page.locator('.track.unheard').count(), 1, 'remembered');
  await page.locator('.chip[data-id=""]').click();
  await chip('Starred').click();
  assert.deepEqual(await page.locator('.t-title').allInnerTexts(), [b.title]);
  await starOn(b).click();
  assert.equal(await page.locator('.track').count(), 1, 'it can be starred again');
  await starOn(b).click();

  // Another tab follows along.
  const other = await ctx.newPage();
  await other.route('**/api/live/library.json', (r) => r.fulfill({ json: small }));
  await other.goto(mock.base + '/library/');
  await other.locator(`.tracks .star[data-id="${a.id}"]`).click();
  await page.locator('.chip[data-id=""]').click();
  await page.waitForFunction((id) => document.querySelector(`.tracks .star[data-id="${id}"]`)?.getAttribute('aria-pressed') === 'true', a.id);

  assert.ok(sent.every((s) => !s.includes(a.id) && !s.includes(b.id)), 'never sent');
  assert.deepEqual(errors, []);
  await ctx.close();
});
