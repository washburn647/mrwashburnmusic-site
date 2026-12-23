/* Chop Chop Chippity Chop (videos/chop-chop/): Kyle's clips and where his beats are, the foods and
   his names for them, and the player in Chromium on a fast-forwarded clock: the intro building the
   kitchen, a soup of five good foods and its ending, one with something silly and the other ending,
   End early, what the pantry offers, which takes play, and the ask coming again for a class that
   waits. How exactly the chops land on his beats was measured in Chrome with the real clips;
   Playwright's Chromium can't play them. */
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startMock } from './mock-server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'videos', 'chop-chop');
globalThis.window ??= globalThis;
for (const f of ['song.js', 'names.js', 'foods.js', 'sound.js']) await import(path.join(DIR, f));
const S = globalThis.CHOP, NAMES = globalThis.CHOP_NAMES, L = globalThis.ChopFoods.LIST;
const IDS = Object.keys(L), silly = (id) => L[id].silly;

describe('the clips and the foods', () => {
  test('every clip is there, each under 25 MiB', () => {
    assert.equal(S.rhymes.length, 8);
    assert.equal(S.asks.length, 7);
    for (const c of [S.intro, S.wait, S.good, S.bad, ...S.rhymes, ...S.asks]) {
      const f = path.join(DIR, c.file);
      assert.ok(fs.existsSync(f), f);
      assert.ok(fs.statSync(f).size <= 25 * 1024 * 1024, f);
      assert.ok(c.dur > 1, c.file);
    }
  });

  test('each rhyme: sixteen beats in order, and the toss just before "pot"', () => {
    assert.deepEqual(S.rhymes.map((r) => r.pace).filter(Boolean).sort(), ['quick', 'slow']);
    for (const r of S.rhymes) {
      assert.equal(r.beats.length, 16, r.file);
      r.beats.forEach((t, i) => { if (i) assert.ok(t - r.beats[i - 1] > 0.2 && t - r.beats[i - 1] < 1, `${r.file}: beat ${i}`); });
      assert.ok(r.beats[0] > 0.2 && r.beats[15] < r.dur, r.file);
      assert.ok(r.toss > r.beats[9] && r.toss < r.beats[11], `${r.file}: toss`);
    }
  });

  test('the intro shows everything he talks about, and one whole rhyme', () => {
    const cues = S.intro.cues, at = (what, a) => cues.find((c) => c[1] === what && (a === undefined || c[2] === a))?.[0];
    cues.forEach(([t, what], i) => { assert.ok(t > 0 && t < S.intro.dur, what); if (i) assert.ok(t >= cues[i - 1][0], what); });
    assert.ok(at('pot') < at('knife') && at('knife') < at('board') && at('board') < at('food') && at('food') < at('chop', 0));
    for (let i = 0; i < 16; i++) assert.ok(cues.some(([, what, a]) => (what === 'chop' || what === 'say') && a === i), `beat ${i}`);
    assert.ok(at('toss') < at('say', 11));
  });

  test('the endings: his fists all the way through stirring, and the little spoon through tasting', () => {
    for (const c of [S.good, S.bad]) {
      for (const [track, n] of [[c.stir, 5], [c.taste, 3]]) track.forEach((r, i) => { assert.equal(r.length, n); if (i) assert.ok(r[0] > track[i - 1][0]); assert.ok(r[0] < c.dur); });
      assert.ok(c.stir[c.stir.length - 1][0] < c.taste[0][0] && c.dip > c.taste[0][0] && c.sip[0] > c.dip && c.sip[1] > c.sip[0]);
    }
    assert.ok(S.bad.sip[1] < S.bad.turn && S.bad.turn < S.bad.uhoh && S.bad.uhoh < S.bad.fall && S.bad.fall < S.bad.thump && S.bad.thump < S.bad.dur);
  });

  test('44 foods, 14 of them silly: each drawn, coloured, named by Kyle and with a sound of its own', () => {
    assert.equal(IDS.length, 44);
    assert.equal(IDS.filter(silly).length, 14);
    assert.deepEqual(Object.keys(NAMES).sort(), [...IDS].sort());
    const src = fs.readFileSync(path.join(DIR, 'sound.js'), 'utf8');
    for (const id of IDS) {
      assert.match(globalThis.ChopFoods.svg(id), /^<svg/, id);
      assert.match(L[id].tint, /^#[0-9A-F]{6}$/i, id);
      assert.ok(NAMES[id][0] > 0.25 && NAMES[id][0] < 3, `${id}: ${NAMES[id][0]} s`);
      assert.ok(src.includes(`      ${L[id].snd}(t, v`), `${id}: ${L[id].snd}`);
    }
    // sweets are good food (Kyle)
    for (const id of ['cupcake', 'birthday-cake', 'ice-cream', 'chocolate-sauce', 'chocolate-chips', 'candy']) assert.equal(silly(id), false, id);
  });
});

describe('the player', { concurrency: 2 }, () => {
  let mock, browser;
  before(async () => { mock = await startMock({ headers: true }); browser = await chromium.launch(); });
  after(async () => { await browser?.close(); await mock?.close(); });

  async function open({ safari = false } = {}) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    if (safari) await page.addInitScript(() => { HTMLVideoElement.prototype.webkitSetPresentationMode = () => {}; });
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|play\(\)|media|NotSupported/i.test(m.text())) errors.push(m.text()); });
    // No clips here, so each part keeps time on its own clock, and the clock is fast-forwarded.
    page.asked = [];
    await page.route('**/videos/chop-chop/clips/*.mp4', (r) => { page.asked.push(path.basename(new URL(r.request().url()).pathname, '.mp4')); return r.abort(); });
    await page.clock.install();
    await page.goto(`${mock.base}/videos/chop-chop/`);
    // Left alone, the pretend clock also runs in real time between steps, so a slow machine gets ahead.
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    await page.evaluate(() => { window.done = 0; document.addEventListener('videos:done', () => window.done++); });
    return { page, errors };
  }
  // (a clip that's only now started loading finds out first that it can't play)
  async function run(page, s) {
    await page.waitForFunction(() => [...document.querySelectorAll('#vids video')].every((v) => !v.src || v.error), null, { polling: 10 });
    await page.clock.runFor(Math.round(s * 1000));
  }
  const mode = (page) => page.getAttribute('#stage', 'data-mode');
  // on to when the part playing is m, a step at a time (a small one where the test needs its start)
  async function until(page, m, step = 0.4) {
    for (let s = 0; s < 30; s += step) { if (await mode(page) === m) return; await run(page, step); }
    assert.fail(`never got to ${m}, still ${await mode(page)}`);
  }
  const offered = (page) => page.$$eval('.card:not(.gone):not(.took)', (cs) => cs.map((c) => c.dataset.id));
  const words = (page) => page.$eval('#words', (w) => (w.classList.contains('gone') ? null : [...w.children].map((s) => s.textContent).join(' ')));
  const slabs = (page) => page.locator('#food .slab').count();
  const level = (page) => page.$eval('#stage', (s) => +s.style.getPropertyValue('--lv'));
  async function start(page) {
    await page.click('#play');
    await run(page, 0.4);
    await page.click('#skip');
    await run(page, 0.4);
  }
  const again = (page) => page.click('#again');
  // one round: pick the first food offered of that kind, and through the rhyme
  async function round(page, wantSilly, each) {
    await until(page, 'ask');
    await run(page, 0.3);
    const six = await offered(page), id = six.find((x) => silly(x) === wantSilly);
    await page.click(`.card[data-id="${id}"]`);
    await until(page, 'rhyme', 0.1);
    const take = await page.getAttribute('#stage', 'data-take');
    await each?.(id, S.rhymes[+take.slice(1) - 1]);
    for (let s = 0; await mode(page) === 'rhyme'; s += 0.4) { assert.ok(s < 14); await run(page, 0.4); }
    return { id, six, take };
  }

  test('clips load as they come up, not all at once; in Safari they all get the tap on Play', async () => {
    const { page, errors } = await open();
    const had = () => [...new Set(page.asked)].sort();
    await run(page, 0.2);
    assert.deepEqual(had(), ['intro', 'wait']);
    await page.click('#play');
    await run(page, 0.4);
    assert.deepEqual(had(), ['ask7', 'intro', 'wait']);
    await page.click('#skip');
    await run(page, 0.4);
    const first = had().filter((c) => /^r\d$/.test(c));
    assert.equal(first.length, 1, 'the first take of the rhyme, while he asks');
    assert.ok(had().length <= 5, `${had()}`);
    const { take } = await round(page, false);
    assert.equal(take, first[0]);
    assert.ok(had().includes('good') && !had().includes('bad'), 'the ending this soup would have');
    await round(page, true);
    assert.ok(had().includes('bad'));
    assert.ok(had().length < 12, `${had()}`);
    assert.deepEqual(errors, []);
    await page.close();
    const s = await open({ safari: true });
    await s.page.click('#play');
    await run(s.page, 0.4);
    assert.equal(new Set(s.page.asked).size, 19);
    assert.equal(await mode(s.page), 'intro');
    assert.deepEqual(s.errors, []);
    await s.page.close();
  });

  test('the intro builds the kitchen as he talks, then asks', async () => {
    const { page, errors } = await open();
    const shown = async (id) => page.$eval(id, (e) => !e.classList.contains('out'));
    assert.equal(await shown('#pot'), false);
    await page.click('#play');
    await run(page, 0.3);
    assert.ok(await page.isVisible('#skip') && await page.isVisible('#end'));
    const cue = (w, a) => S.intro.cues.find((c) => c[1] === w && (a === undefined || c[2] === a))[0];
    await run(page, cue('pot') + 0.1 - 0.3);
    assert.ok(await shown('#pot'));
    assert.equal(await shown('#board'), false);
    await run(page, cue('food') + 0.2 - cue('pot') - 0.1);
    assert.ok(await shown('#board') && await shown('#knife'));
    assert.equal(await page.getAttribute('#food', 'data-id'), 'carrot');
    await run(page, cue('chop', 0) + 0.15 - cue('food') - 0.2);
    assert.equal(await words(page), 'Chop, chop, chippity chop!');
    assert.equal(await slabs(page), 7);
    await run(page, cue('say', 11) + 0.2 - cue('chop', 0) - 0.15);
    assert.equal(await words(page), 'we’ll put in the pot!');
    const one = await level(page);
    await run(page, cue('full') + 0.2 - cue('say', 11) - 0.2);
    assert.ok(await level(page) > one);
    await run(page, S.intro.dur - cue('full') - 0.2 + 0.6);
    // the first ask: the pantry's down with six, and the pot's empty again
    assert.equal(await mode(page), 'ask');
    assert.equal(await page.isVisible('#skip'), false);
    assert.equal((await offered(page)).length, 6);
    assert.equal(await level(page), 0.07);
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('five good foods: chopped on the beat, into the pot, and a great soup; then a new one', async () => {
    const { page, errors } = await open();
    await start(page);
    const soup = [], takes = [];
    let lv = await level(page);
    for (let n = 0; n < 5; n++) {
      const { id, six, take } = await round(page, false, n ? null : async (id, r) => {
        assert.equal(await page.getAttribute('#food', 'data-id'), id);
        await run(page, r.beats[3] + 0.1);
        assert.equal(await words(page), 'Chop, chop, chippity chop!');
        assert.equal(await slabs(page), 7);
        await run(page, r.beats[5] - r.beats[3]);
        assert.equal(await words(page), 'Cut off the bottom,');
        await run(page, r.beats[7] - r.beats[5]);
        assert.equal(await words(page), 'and cut off the top,');
        await run(page, r.beats[11] - r.beats[7]);
        assert.equal(await words(page), 'we’ll put in the pot!');
        assert.equal(await page.getAttribute('#food', 'data-id'), null);
      });
      assert.equal(new Set(six).size, 6);
      assert.equal(six.filter(silly).length, 2, six.join());
      assert.equal(six.some((x) => soup.includes(x)), false, `${six} after ${soup}`);
      soup.push(id); takes.push(take);
      const now = await level(page);
      assert.ok(now > lv, `level ${now} after ${lv}`); lv = now;
    }
    // a plain take first; the quick one and the slow one each once after that; none twice
    const pace = takes.map((t) => S.rhymes[+t.slice(1) - 1].pace || '');
    assert.equal(pace[0], '');
    assert.deepEqual(pace.filter(Boolean).sort(), ['quick', 'slow']);
    assert.equal(new Set(takes).size, 5);
    // he stirs it, what went in is on the board, and it's good
    assert.equal(await mode(page), 'outro');
    assert.equal(await page.isVisible('#end'), false);
    await run(page, 1.2);
    assert.deepEqual(await page.$$eval('#menu .dish img', (is) => is.map((i) => i.alt)), soup.map((id) => L[id].name));
    await run(page, S.good.stir[5][0] - 1.2);
    assert.equal(await page.$eval('.stick', (e) => e.classList.contains('out')), false);
    await run(page, S.good.yum + 0.3 - S.good.stir[5][0]);
    assert.equal(await page.getAttribute('#pot .face', 'data-mood'), 'yum');
    assert.equal(await page.getAttribute('#menu', 'class'), 'glad');
    assert.equal(await page.evaluate(() => window.done), 0);
    await until(page, 'done');
    assert.equal(await page.evaluate(() => window.done), 1);
    await again(page);
    await run(page, 0.4);
    assert.equal(await mode(page), 'ask');
    assert.equal(await level(page), 0.07);
    assert.equal(await page.locator('#menu .dish').count(), 0);
    assert.ok(await page.isVisible('#end'));
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('something silly in it, even one of five, and down he goes', async () => {
    const { page, errors } = await open();
    await start(page);
    for (let n = 0; n < 5; n++) {
      await round(page, n === 1);
      assert.equal(await page.$eval('#pot', (p) => p.classList.contains('odd')), n >= 1);
    }
    assert.equal(await mode(page), 'outro');
    await run(page, S.bad.thump + 0.3);
    assert.equal(await page.getAttribute('#pot .face', 'data-mood'), 'ill');
    assert.equal(await page.locator('.stars').count(), 1);
    assert.equal(await page.locator('#menu .odd').count(), 1);
    await until(page, 'done');
    await again(page);
    await run(page, 0.4);
    assert.equal(await page.$eval('#pot', (p) => p.classList.contains('odd')), false);
    assert.equal(await page.locator('.stars').count(), 0);
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('End any time: he tastes the soup as it is', async () => {
    const { page, errors } = await open();
    // in the intro, before there's even a pot
    await page.click('#play');
    await run(page, 0.4);
    await page.click('#end');
    await run(page, 0.2);
    assert.equal(await mode(page), 'outro');
    assert.equal(await page.isVisible('#skip'), false);
    assert.equal(await page.$eval('#pot', (e) => e.classList.contains('out')), false);
    await until(page, 'done');
    // while a silly one is still in the air
    await again(page);
    await round(page, true, async (id, r) => { await run(page, r.toss + 0.05); await page.click('#end'); });
    assert.equal(await mode(page), 'outro');
    assert.ok(await page.$eval('#pot', (p) => p.classList.contains('odd')));
    await run(page, S.bad.thump + 0.2);
    assert.equal(await page.locator('.stars').count(), 1);
    // just as one's picked: it isn't in, and doesn't turn up on the board later
    await until(page, 'done');
    await again(page);
    await run(page, 0.4);
    await page.click('.card >> nth=2');
    await run(page, 0.1);
    await page.click('#end');
    await run(page, 1.5);
    assert.equal(await page.getAttribute('#food', 'data-id'), null);
    assert.equal(await page.locator('#menu .dish').count(), 0);
    // before anything's picked he's asked, and End is a good (plain) soup
    await until(page, 'done');
    await again(page);
    await until(page, 'wait');
    await page.click('#end');
    await run(page, S.good.yum + 0.2);
    assert.equal(await page.getAttribute('#pot .face', 'data-mood'), 'yum');
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('a class that waits: the foods hop, and he asks again, twice at most', async () => {
    const { page, errors } = await open();
    await start(page);
    const six = await offered(page);
    let asks = 1, last = 'ask', nudged = false;
    for (let s = 0; s < 70; s += 0.5) {
      await run(page, 0.5);
      const m = await mode(page);
      if (m === 'ask' && last !== 'ask') asks++;
      last = m;
      nudged ||= await page.$eval('#pantry', (e) => e.classList.contains('nudge'));
    }
    assert.equal(asks, 3);
    assert.ok(nudged);
    assert.deepEqual(await offered(page), six, 'the same six all along');
    // a tap still works, once: a second one does nothing
    await page.click('.card >> nth=0');
    await page.evaluate(() => document.querySelectorAll('.card')[1].click());
    await run(page, 0.7);
    assert.equal(await page.getAttribute('#food', 'data-id'), six[0]);
    assert.match(await mode(page), /^(name|rhyme)$/);   // a short name is soon said
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('every food comes round before any comes again', async () => {
    const { page, errors } = await open();
    await start(page);
    const seen = [];
    for (let n = 0; n < 7; n++) {
      if (await mode(page) === 'outro') { await until(page, 'done'); await again(page); await run(page, 0.4); }
      seen.push(...(await round(page, true)).six.filter(silly));
    }
    assert.deepEqual([...seen].sort(), IDS.filter(silly).sort());
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('on a phone and an iPad everything to tap is on the screen and clear of the buttons', async () => {
    const { page } = await open();
    await start(page);
    for (const [width, height] of [[844, 390], [667, 375], [1024, 768], [1180, 820]]) {
      await page.setViewportSize({ width, height });
      await run(page, 0.2);
      await page.waitForTimeout(700);     // the pantry comes down in real time
      const box = await page.evaluate(() => {
        const r = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; };
        return { cards: [...document.querySelectorAll('.card')].map(r), end: r(document.getElementById('end')), vol: r(document.querySelector('.vc-vol')) };
      });
      assert.equal(box.cards.length, 6);
      const apart = (a, b) => a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1];
      for (const c of box.cards) {
        assert.ok(c[0] >= 0 && c[1] >= 0 && c[2] <= width && c[3] <= height, `${width}x${height}: ${c}`);
        assert.ok(c[2] - c[0] > 80 && c[3] - c[1] > 80, `${width}x${height}: big enough to tap`);
        assert.ok(apart(c, box.end) && apart(c, box.vol), `${width}x${height}: clear of End and the volume`);
      }
    }
    await page.close();
  });
});
