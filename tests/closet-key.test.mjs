/* Closet Key (videos/closet-key/): the garden mazes and their hiding spots, Hide mode's ears and
   Mookie's search in Node (classes singing him to the key, made up here), and the player in
   Chromium: the spots' drawings fit the room the maze leaves them, a Find round from Play to the
   goodbye, a Hide round with a fake mic (closed after), one with the mic refused, and Kyle's
   packed clips, drawn with his cut-out and loaded one at a time. */
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

const DIR = new URL('../videos/closet-key/', import.meta.url);
await import(new URL('maze.js', DIR));
await import(new URL('loud.js', DIR));
await import(new URL('seek.js', DIR));
const M = globalThis.ClosetMaze;
const L = globalThis.ClosetLoud;
const S = globalThis.ClosetSeek;
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const HIDE = { loops: 0.85, gaps: 0.15 }; // player.js's Hide gardens
const meets = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
/* What a spot, or the room's middle, takes up (in cells): the maze keeps these apart. */
function boxes(m) {
  const out = m.spots.map((s) => {
    const x = s.c + 0.5 + M.SPOT_AT[s.side][0];
    const y = s.r + 0.5 + M.SPOT_AT[s.side][1];
    return [x + M.SPOT_BOX[0], y + M.SPOT_BOX[1], x + M.SPOT_BOX[2], y + M.SPOT_BOX[3]];
  });
  if (m.room) out.push(M.ROOM_BOX[m.room.kind].map((v, i) => v + (i % 2 ? m.room.r : m.room.c) + 1));
  return out;
}

describe('the garden mazes', () => {
  test('every cell can be reached, and the hiding spots are where they should be', () => {
    for (const kind of [{}, HIDE]) {
      for (let seed = 1; seed <= 150; seed++) {
        const rng = M.seeded(seed);
        const m = M.make({ rng, ...kind });
        const d = M.dist(m, m.gate.c, m.gate.r);
        assert.ok(d.flat().every((x) => x !== Infinity), `seed ${seed}: a cell can't be reached`);
        assert.ok(m.spots.length >= 12 && m.spots.length <= 16, `seed ${seed}: ${m.spots.length} spots`);
        assert.equal(new Set(m.spots.map((s) => `${s.c},${s.r}`)).size, m.spots.length, `seed ${seed}: two spots in a cell`);
        for (const s of m.spots) {
          assert.ok(Math.abs(s.c - m.gate.c) + Math.abs(s.r - m.gate.r) > 1, `seed ${seed}: a spot at the gate`);
          assert.ok(!(s.c === m.cols - 1 && s.r === 0), `seed ${seed}: a spot under the back button`);
          const dir = M.DIRS.find((x) => x.side === s.side);
          assert.ok(!(m.open[s.r][s.c] & dir.bit), `seed ${seed}: a spot against a gap, not a hedge`);
          assert.ok(M.KINDS.includes(s.kind));
        }
        const b = boxes(m);
        // nothing to tap under End, bottom right (videos/CONTROLS.md: it's there all through the song)
        for (const x of b.slice(0, m.spots.length)) assert.ok(!meets(x, M.END_BOX(m.cols, m.rows)), `seed ${seed}: a spot under End`);
        for (let i = 0; i < b.length; i++) {
          for (let j = i + 1; j < b.length; j++) assert.ok(!meets(b[i], b[j]), `seed ${seed}: one spot on another, or on the room's middle`);
        }
        const k = M.hideKey(m, rng, m.spots[0].id);
        assert.notEqual(k.id, m.spots[0].id);
        if (m.spots.some((s) => d[s.r][s.c] >= 3)) assert.ok(d[k.r][k.c] >= 3, `seed ${seed}: the key right by the gate`);
      }
    }
  });
});

/* A class singing, as the mic hears it every 40 ms: target dB, a breath every 4.8 s, the jitter
   of syllables, and the banjo from the speakers. */
function gauss(rng) { let u = 0; while (!u) u = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng()); }
const mixDb = (...dbs) => 10 * Math.log10(dbs.reduce((a, d) => a + 10 ** (d / 10), 0));
function heardAt(target, t, rng) {
  const breath = (t + 99) % 4.8 < 0.3 ? -20 : 0;
  return mixDb(target + breath + gauss(rng) * 2.5, -50, -60);
}

describe('the ears (Hide mode)', () => {
  test('the warm-up learns how loud this room sings loud and soft; nobody singing teaches nothing', () => {
    const rng = M.seeded(3);
    const verse = (db) => Array.from({ length: 225 }, (_, i) => heardAt(db, i * 0.04, rng));
    const cal = L.create().calibrate(verse(-26), verse(-39));
    assert.ok(Math.abs(cal.loud - -24) < 3, JSON.stringify(cal));
    assert.ok(Math.abs(cal.soft - -37) < 3, JSON.stringify(cal));
    assert.ok(cal.span >= 10 && cal.span <= 16);
    assert.equal(L.create().calibrate(verse(-80), verse(-80)), null);
  });

  test('louder and softer after a mark; a breath is neither; nobody singing, then singing again', () => {
    const rng = M.seeded(4);
    const ears = L.create({ loud: -26, soft: -39, span: 13 });
    const events = [];
    const run = (from, to, db) => {
      for (let t = from; t < to; t += 0.04) {
        ears.push(heardAt(db, t, rng), t);
        const h = ears.heard(t);
        if (h) events.push([h, +t.toFixed(2)]);
        if (Math.abs(t - 2) < 0.02) ears.mark(t);
      }
    };
    run(0, 6, -33); // singing along, with breaths: nothing to hear
    assert.deepEqual(events, []);
    run(6, 9, -27);
    assert.equal(events.length, 1);
    assert.equal(events[0][0], 'louder');
    assert.ok(events[0][1] < 7.3, `louder heard at ${events[0][1]}`);
    run(9, 12, -37);
    assert.equal(events[1]?.[0], 'softer', JSON.stringify(events));
    assert.ok(events[1][1] < 10.3);
    run(12, 17, -80);
    assert.deepEqual(events.slice(2).map((e) => e[0]), ['quiet']);
    assert.ok(events[2][1] > 15 && events[2][1] < 16.6, `quiet at ${events[2][1]}`);
    run(17, 19, -33);
    assert.deepEqual(events.slice(3).map((e) => e[0]), ['back']);
  });

  test('with no warm-up, a class that sings on softly is still singing, and warmth follows them', () => {
    const rng = M.seeded(5);
    const ears = L.create();
    const quiet = [];
    for (let t = 0; t < 30; t += 0.04) {
      ears.push(heardAt(t < 8 ? -22 : -36, t, rng), t);
      if (ears.heard(t) === 'quiet') quiet.push(t);
      if (Math.abs(t - 6) < 0.02) assert.ok(ears.warmth > 0.7, `loud: ${ears.warmth}`);
      if (Math.abs(t - 11) < 0.02) assert.ok(ears.warmth < 0.35, `soft: ${ears.warmth}`);
    }
    assert.deepEqual(quiet, []);
  });
});

/* A round of Hide mode in Node: the class sings by how close Mookie looks to the key on the
   screen (and louder or softer as he heads that way or not), a second late; or at random. */
function round(seed, singing, { mic = true } = {}) {
  const rng = M.seeded(seed);
  const m = M.make({ rng, ...HIDE });
  const key = M.hideKey(m, rng);
  const near = (c, r) => 1 - Math.hypot(c - key.c, r - key.r) / 12;
  const ears = mic ? L.create({ loud: -28, soft: -42, span: 14 }) : null;
  const seek = S.create(m, key, { rng, ears, spots: m.spots });
  const rng2 = M.seeded(seed * 7 + 1);
  const STEP = 0.04;
  const CELL = 0.69; // seconds a step, at Hide mode's walk
  const seen = [];
  let t = -3;
  let cell = { ...m.gate };
  let to = null;
  let k = 0;
  let speed = 1;
  let fastUntil = -1;
  let pend = null;
  let at = 0;
  let done = false;
  const act = (d) => {
    if (!d) return;
    if (d.found) done = true;
    if (d.fast) fastUntil = t + 2.5;
    if (d.turn) {
      if (to) {
        [cell, to] = [to, cell];
        k = 1 - k;
      } else {
        pend = null;
        act(seek.next(cell, t));
      }
    }
    if (d.stay) pend = null;
    if (d.go) {
      pend = d;
      at = t + (d.look ? 1.4 : 0) + (d.wait || 0);
    }
  };
  let wobble = 0;
  while (t < 300 && !done) {
    t += STEP;
    let close = near(cell.c, cell.r);
    if (to) close += (near(to.c, to.r) - close) * k;
    seen.push({ close, dir: to ? Math.sign(near(to.c, to.r) - near(cell.c, cell.r)) : 0 });
    const s = seen[Math.max(0, seen.length - 26)];
    wobble = (wobble + gauss(rng2) * 0.4) * 0.995;
    const target = singing === 'near' ? Math.max(-46, Math.min(-24, -42 + 14 * s.close + 5 * s.dir)) : -35 + 7 * Math.sin(t * 0.5 + seed) + wobble;
    if (ears) ears.push(heardAt(target, t, rng2), t);
    if (t < 0) continue;
    if (t < STEP) act(seek.next(cell, t));
    act(seek.tick(t));
    if (done) break;
    if (to) {
      k += STEP / (CELL / (speed * (t < fastUntil ? 1.3 : 1)));
      if (k >= 1) {
        cell = to;
        to = null;
        k = 0;
        speed = 1;
        act(seek.next(cell, t));
      }
    } else if (pend && t >= at) {
      to = pend.go;
      k = 0;
      speed = pend.slow ? S.SLOW : 1;
      pend = null;
    }
  }
  return done ? t : Infinity;
}
const median = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];

describe("Mookie's search (Hide mode)", () => {
  test('a class singing him to the key gets him there sooner than singing at random, and every round ends', () => {
    const seeds = Array.from({ length: 60 }, (_, i) => i + 1);
    const near = seeds.map((s) => round(s, 'near'));
    const random = seeds.map((s) => round(s, 'random'));
    const alone = seeds.map((s) => round(s, 'near', { mic: false }));
    assert.ok(Math.max(...near, ...random) < 200, `a round that went on: ${Math.max(...near)} ${Math.max(...random)}`);
    assert.ok(median(near) < 45, `singing him there: ${median(near)} s`);
    assert.ok(median(near) < median(random) - 10, `${median(near)} s against ${median(random)} s`);
    assert.ok(median(alone) > 15, `with no mic he looks about first, not straight there: ${median(alone)} s`);
    assert.ok(Math.max(...alone) < 80, `with no mic: ${Math.max(...alone)} s`);
  });
});

describe('Kyle on the stage', () => {
  test('only Kyle\'s film: no drawn stand-in left to show between clips', () => {
    for (const f of ['kyle.js', 'art.js', 'player.css']) {
      const src = fs.readFileSync(new URL(f, DIR), 'utf8');
      assert.doesNotMatch(src, /kfig|KYLE_FIG|k-arm|ClosetArt\.kyle/, f);
    }
  });
});

describe('privacy', () => {
  test('never records, keeps or sends what it hears, and opens the mic only through listen.js', () => {
    for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.js'))) {
      const src = fs.readFileSync(new URL(f, DIR), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      for (const bad of ['MediaRecorder', 'fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'EventSource', 'localStorage', 'sessionStorage', 'indexedDB', 'createObjectURL', 'getUserMedia']) {
        assert.ok(!src.includes(bad), `${f}: ${bad}`);
      }
      assert.doesNotMatch(src, /https?:\/\/(?!www\.w3\.org\/2000\/svg)/, f);
    }
    const html = fs.readFileSync(new URL('index.html', DIR), 'utf8');
    assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)/, 'inline script');
    assert.match(html, /<script src="\/videos\/back\.js"><\/script>/);
  });
});

/* Short clips, for the browser: the stand-in acts each out for this long. */
const SONG = `window.CLOSET = {
  intro: { file: null, dur: 1.2 }, wait: { file: null, dur: 9.6, first: 0, last: 9.6 },
  loop: { file: null, dur: 9.6, first: 0, last: 9.6 },
  found: [{ file: null, dur: 1 }, { file: null, dur: 1 }, { file: null, dur: 1 }],
  hideIntro: { file: null, dur: 1 }, warmup: { file: null, dur: 10, loud: [0.2, 4.8], soft: [5, 9.6] },
  banjo: { file: null, dur: 9.6, first: 0, last: 9.6 }, nudge: [{ file: null, dur: 1 }, { file: null, dur: 1 }],
  bye: { file: null, dur: 1 },
};`;
/* The same, with a file each. */
const FILES = ['intro', 'wait', 'loop', 'found1', 'found2', 'found3', 'hide-intro', 'warmup', 'banjo', 'nudge1', 'nudge2', 'bye'];
const FILMED = FILES.reduce((s, f) => s.replace('file: null', `file: 'clips/${f}.webm'`), SONG);
/* Mookie in a hurry, so a Hide round takes seconds: he follows his nose from the start. */
const HURRY = '\n;(() => { const c = ClosetSeek.create; ClosetSeek.create = (m, k, o = {}) => c(m, k, { ...o, nose0: 4, grow: 2, patience: 1 }); })();\n';

/* A class singing (a made-up tune), with a breath every 2.4 s. */
function wav(file, seconds, amp) {
  const RATE = 48000;
  const n = Math.round(seconds * RATE);
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVE', 8);
  b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const f = [494, 494, 440, 440, 494, 494, 392, 392][Math.floor(t / 0.3) % 8];
    ph += (2 * Math.PI * f) / RATE;
    const x = t % 2.4 >= 1.9 ? 0 : amp * (t % 0.3 < 0.27 ? 1 : 0.2) * (Math.sin(ph) + 0.4 * Math.sin(2 * ph));
    b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x)) * 32767), 44 + i * 2);
  }
  fs.writeFileSync(file, b);
  return file;
}

describe('the player in Chromium', { concurrency: true }, () => {
  let mock;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'closet-'));
  before(async () => { mock = await startMock({ headers: true }); });
  after(async () => { await mock.close(); fs.rmSync(tmp, { recursive: true, force: true }); });

  async function open({ voice = null, hurry = false, song = SONG, routes = {}, safari = false, hand = 0 } = {}) {
    const args = ['--autoplay-policy=no-user-gesture-required'];
    if (voice) args.push('--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${voice}`);
    const browser = await chromium.launch({ args });
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...(voice ? { permissions: ['microphone'] } : {}) });
    const page = await ctx.newPage();
    const errors = [];
    const away = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|play\(\)|NotSupported/i.test(m.text())) errors.push(m.text()); });
    page.on('request', (r) => { if (!r.url().startsWith(mock.base) && !/^(data|blob):/.test(r.url())) away.push(r.url()); });
    await page.addInitScript(() => {
      window.__streams = [];
      const md = navigator.mediaDevices;
      if (!md?.getUserMedia) return;
      const real = md.getUserMedia.bind(md);
      md.getUserMedia = async (c) => { const s = await real(c); window.__streams.push(s); return s; };
    });
    if (safari) await page.addInitScript(() => { HTMLVideoElement.prototype.webkitSetPresentationMode = () => {}; });
    if (hand) { // every video a long one, with this many seconds of it loaded ahead
      await page.addInitScript((s) => {
        window.hand = s;
        Object.defineProperty(HTMLMediaElement.prototype, 'duration', { get: () => 60 });
        Object.defineProperty(HTMLMediaElement.prototype, 'buffered', { get() { return { length: 1, start: () => 0, end: () => this.currentTime + window.hand }; } });
      }, hand);
    }
    await page.route('**/videos/closet-key/song.js', (r) => r.fulfill({ contentType: 'text/javascript', body: song }));
    if (hurry) {
      await page.route('**/videos/closet-key/seek.js', async (r) => {
        const res = await r.fetch();
        await r.fulfill({ response: res, body: (await res.text()) + HURRY });
      });
    }
    for (const [url, fn] of Object.entries(routes)) await page.route(url, fn);
    await page.goto(mock.base + '/videos/');
    await page.evaluate(() => sessionStorage.setItem('videos.from', '/videos/#/c/simple-songs'));
    await page.goto(`${mock.base}/videos/closet-key/?debug`);
    return { browser, page, errors, away };
  }
  const debug = (page) => page.locator('#debug').textContent();
  const until = (page, re, ms = 15000) => page.waitForFunction((s) => new RegExp(s).test(document.getElementById('debug').textContent), re.source, { timeout: ms });
  const kyleSize = (page) => page.evaluate(() => +/scale\(([\d.]+)\)/.exec(document.getElementById('kyle').style.transform)?.[1]);
  async function toMenu(page) {
    await page.waitForSelector('.videos-back');
    await page.click('#play');
    await until(page, /^menu/, 5000);
  }

  test('Find: from Play to the goodbye, Kyle coming closer as Mookie nears the key', async () => {
    const { browser, page, errors, away } = await open();
    try {
      await toMenu(page);
      assert.equal(await page.isVisible('#done'), true, 'End is there from Play (videos/CONTROLS.md)');
      await page.click('#find', { force: true });
      await until(page, /^find .*key \d+,\d+/);
      await page.waitForTimeout(800);
      const near = +/near ([\d.]+)/.exec(await debug(page))[1];
      const far = await kyleSize(page);
      assert.ok(near < 0.97, `Mookie starts away from the key: ${near}`);
      assert.ok(Math.abs(far - (0.42 + 0.58 * near)) < 0.04, `Kyle at the gate: ${far}, Mookie ${near} near`);
      // Mookie goes to the key's spot (marked with ?debug) and looks in it
      const key = await page.evaluate(() => { const c = document.querySelector('#scene circle[stroke-dasharray]'); return [+c.getAttribute('cx'), +c.getAttribute('cy')]; });
      const box = await page.locator('#scene').boundingBox();
      await page.mouse.click(box.x + (key[0] * box.width) / 1920, box.y + ((key[1] + 20) * box.height) / 1080);
      await until(page, /^found/, 20000);
      await page.waitForTimeout(500);
      assert.ok((await kyleSize(page)) > 0.95, 'Kyle up close when it is found');
      await until(page, /^menu/, 8000);
      await page.click('#done');
      await page.waitForSelector('#again:not(.hide)', { timeout: 5000 });
      assert.ok(await page.locator('.videos-back.done').count(), 'the way back calls');
      await page.click('#again');
      await until(page, /^menu/, 3000);
      assert.deepEqual(errors, []);
      assert.deepEqual(away, []);
    } finally { await browser.close(); }
  });

  test('every hiding spot, and each room\'s middle, fits the room the maze leaves it', async () => {
    const { browser, page } = await open();
    try {
      const src = fs.readFileSync(new URL('garden.js', DIR), 'utf8');
      const size = +/const SPOT_SIZE = ([\d.]+)/.exec(src)[1];
      const drop = +/rg\._y = Y0 \+ \(maze\.room\.r \+ 1\) \* CELL \+ (\d+)/.exec(src)[1];
      const sizes = await page.evaluate(() => {
        const scene = document.getElementById('scene');
        const measure = (svg) => {
          const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
          g.innerHTML = svg;
          scene.append(g);
          const b = g.getBBox();
          g.remove();
          return [b.x, b.y, b.x + b.width, b.y + b.height];
        };
        return {
          spots: Object.fromEntries(ClosetMaze.KINDS.map((k) => [k, measure(ClosetArt.spot(k).svg)])),
          rooms: Object.fromEntries(Object.keys(ClosetMaze.ROOM_BOX).map((k) => [k, measure(ClosetArt.room(k))])),
        };
      });
      const fits = (b, room, k) => assert.ok(b[0] >= room[0] - 0.5 && b[1] >= room[1] - 0.5 && b[2] <= room[2] + 0.5 && b[3] <= room[3] + 0.5, `${k}: ${b.map(Math.round)} in ${room.map(Math.round)}`);
      for (const [k, b] of Object.entries(sizes.spots)) fits(b.map((v) => v * size), M.SPOT_BOX.map((v) => v * 124), k);
      for (const [k, b] of Object.entries(sizes.rooms)) fits(b.map((v, i) => v + (i % 2 ? drop : 0)), M.ROOM_BOX[k].map((v) => v * 124), k);
    } finally { await browser.close(); }
  });

  test('Hide: the warm-up, the key hidden, Mookie sung to it, and the mic closed after', async () => {
    const voice = wav(path.join(tmp, 'class.wav'), 4.8, 0.25);
    const { browser, page, errors, away } = await open({ voice, hurry: true });
    try {
      await toMenu(page);
      await page.click('#hide', { force: true });
      await until(page, /^warmup/, 6000);
      assert.equal(await page.getAttribute('#mic', 'aria-pressed'), 'true');
      await until(page, /^pick/, 10000);
      // Mookie covers his eyes; a tap on a spot hides the key there
      const spot = await page.evaluate(() => {
        const sc = document.getElementById('scene').getBoundingClientRect();
        const g = [...document.querySelectorAll('#scene .spot.pick')].pop();
        const [, x, y] = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(g.getAttribute('transform')).map(Number);
        return { c: g.dataset.c, r: g.dataset.r, x: sc.x + (x * sc.width) / 1920, y: sc.y + ((y - 30) * sc.height) / 1080 };
      });
      await page.mouse.click(spot.x, spot.y);
      await until(page, /^seek/, 5000);
      const text = await debug(page);
      assert.match(text, new RegExp(`key ${spot.c},${spot.r}`));
      assert.match(text, /loud -?\d/, 'the warm-up was heard');
      await until(page, /^found/, 40000);
      // closed once he has it (the mic light goes off)
      await page.waitForFunction(() => window.__streams.length > 0 && window.__streams.every((s) => s.getTracks().every((t) => t.readyState === 'ended')), null, { timeout: 5000 });
      await until(page, /^menu/, 8000);
      assert.deepEqual(errors, []);
      assert.deepEqual(away, []);
    } finally { await browser.close(); }
  });

  test('Hide with the mic refused: no warm-up, and Mookie looks by himself', async () => {
    const { browser, page, errors } = await open({ hurry: true });
    try {
      await toMenu(page);
      await page.click('#hide', { force: true });
      await until(page, /^pick/, 8000);
      assert.equal(await page.getAttribute('#mic', 'aria-pressed'), 'false');
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Enter');
      await until(page, /^seek/, 5000);
      assert.doesNotMatch(await debug(page), /mic /);
      await until(page, /^found/, 40000);
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });

  // A packed clip, made here: Kyle (red) on top; under it his cut-out, white on the left half
  let made = null;
  const packed = () => (made ??= (async () => {
    const { browser, page } = await open();
    try {
      return Buffer.from(await page.evaluate(async () => {
        const c = document.createElement('canvas');
        c.width = 160;
        c.height = 320;
        const g = c.getContext('2d');
        const draw = () => {
          g.fillStyle = '#ff0000'; g.fillRect(0, 0, 160, 160);
          g.fillStyle = '#000'; g.fillRect(0, 160, 160, 160);
          g.fillStyle = '#fff'; g.fillRect(0, 160, 80, 160);
        };
        draw();
        const rec = new MediaRecorder(c.captureStream(25), { mimeType: 'video/webm;codecs=vp8' });
        const parts = [];
        rec.ondataavailable = (e) => parts.push(e.data);
        const timer = setInterval(draw, 40);
        rec.start();
        await new Promise((r) => setTimeout(r, 2500));
        rec.stop();
        await new Promise((r) => { rec.onstop = r; });
        clearInterval(timer);
        return [...new Uint8Array(await new Blob(parts).arrayBuffer())];
      }));
    } finally { await browser.close(); }
  })());

  test("Kyle's packed clips: drawn with his cut-out, the garden showing round him", async () => {
    const webm = await packed();
    const song = SONG.replace("intro: { file: null, dur: 1.2 }", "intro: { file: 'clips/packed.webm', dur: 2.4 }");
    const routes = { '**/videos/closet-key/clips/packed.webm': (r) => r.fulfill({ contentType: 'video/webm', body: webm }) };
    const { browser, page, errors } = await open({ song, routes });
    try {
      await page.click('#play');
      await page.waitForFunction(() => getComputedStyle(document.querySelector('#kyle .kvid')).visibility === 'visible', null, { timeout: 5000 });
      await page.waitForTimeout(300);
      // where the frame is drawn: contained in Kyle's box, at its feet
      const r = await page.evaluate(() => {
        const cv = document.querySelector('#kyle .kvid');
        const b = cv.getBoundingClientRect();
        const s = Math.min(b.width / cv.width, b.height / cv.height);
        const w = cv.width * s;
        const h = cv.height * s;
        const x = b.x + (b.width - w) / 2;
        const y = b.y + b.height - h;
        return { left: [x + w * 0.25, y + h * 0.5], right: [x + w * 0.75, y + h * 0.5] };
      });
      const png = await page.screenshot();
      const px = await page.evaluate(async ({ data, pts }) => {
        const img = new Image();
        img.src = 'data:image/png;base64,' + data;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0);
        return pts.map(([x, y]) => [...g.getImageData(Math.round(x), Math.round(y), 1, 1).data]);
      }, { data: png.toString('base64'), pts: [r.left, r.right] });
      const [left, right] = px;
      assert.ok(left[0] > 200 && left[1] < 60 && left[2] < 60, `Kyle shows where his cut-out is: ${left}`);
      assert.ok(!(right[0] > 200 && right[1] < 60), `the garden shows round him: ${right}`);
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });

  /* The page with a file for every clip: which it asked for, in order, and any it asked for while
     one was still on its way. held(name): a promise that clip waits for. */
  async function filmed({ held = () => null, ...how } = {}) {
    const webm = await packed();
    const asked = [];
    const over = [];
    let coming = 0;
    const clip = async (r) => {
      const name = /([\w-]+)\.webm/.exec(r.request().url())[1];
      if (!asked.includes(name)) asked.push(name);
      if (coming) over.push(name);
      coming++;
      await held(name);
      await new Promise((ok) => setTimeout(ok, 80));
      coming--;
      await r.fulfill({ contentType: 'video/webm', body: webm }).catch(() => {});
    };
    return { ...(await open({ ...how, song: FILMED, routes: { '**/videos/closet-key/clips/*': clip } })), asked, over };
  }
  async function askedFor(asked, ok) {
    for (const t0 = Date.now(); !ok(); await new Promise((r) => setTimeout(r, 50))) assert.ok(Date.now() - t0 < 20000, `only asked for ${asked}`);
  }

  test('clips load one at a time, the soonest needed first', async () => {
    // A loop's other video comes slowly, so the next clip mustn't start while it is still on its way.
    const times = {};
    const slow = (n) => ((times[n] = (times[n] || 0) + 1) === 2 ? new Promise((ok) => setTimeout(ok, 900)) : null);
    const { browser, errors, asked, over } = await filmed({ held: slow });
    try {
      await askedFor(asked, () => asked.includes('bye'));
      const kinds = asked.map((n) => n.replace(/\d$/, ''));
      assert.deepEqual(kinds, ['intro', 'wait', 'loop', 'found', 'hide-intro', 'banjo', 'warmup', 'nudge', 'bye'], `${asked}`);
      assert.deepEqual(over, [], "one at a time, a loop's two videos too");
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });

  test('nothing else loads while the clip that is on has little in hand, but one needed now does', async () => {
    let play = null;
    const played = new Promise((ok) => { play = ok; }); // (before Play nothing is on, so they'd load)
    const { browser, page, errors, asked } = await filmed({ hand: 3, held: (n) => (n === 'intro' ? played : null) });
    try {
      await page.click('#play');
      play();
      await until(page, /^menu · wait 1\./);
      assert.deepEqual(asked, ['intro', 'wait']);
      await page.click('#find', { force: true });
      await until(page, /^find · loop 1\./);
      assert.deepEqual(asked, ['intro', 'wait', 'loop']);
      await page.evaluate(() => { window.hand = 9; });
      await askedFor(asked, () => asked.includes('hide-intro'));
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });

  test('in Safari every clip loads with the page, and gets the tap on Play', async () => {
    const { browser, page, errors, asked } = await filmed({ safari: true });
    try {
      await askedFor(asked, () => asked.length === FILES.length);
      const tapped = await page.evaluate(() => {
        const vids = new Set();
        const play = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function () { vids.add(this); return play.call(this); };
        document.getElementById('play').click();
        return vids.size; // in the tap itself: any later is too late there
      });
      assert.equal(tapped, FILES.length + 3, 'the three loops have two videos each');
      await until(page, /^menu/);
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
});
