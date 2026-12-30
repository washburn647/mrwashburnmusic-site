/* A planner song's tune in the Class app: the mark on its cards in a deck, and the Tune widget, set up in the
   editor and played in Present (class/pieces.js, class/tunes.js). The songs and tunes here are made up. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const SHOTS = process.env.SHOTS;
let browser, mock;
before(async () => { mock = await startMock({ headers: true }); browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); });
after(async () => { await browser?.close(); await mock?.close(); });

const song = (name) => ({ name, min: 2, turns: '', pos: '', loc: '', eng: 0, cmf: 0, max: { K: 1 }, more: {} });
const PLAN = { year: '2026-27', grades: ['K'], slots: ['Simple Songs'], categories: ['Simple Songs', 'Songtales'], fields: {}, calendar: [], pkWeeks: {}, updated: 1,
  plan: { K: [{ no: 1, intro: '', special: '', slots: [''] }] }, catalog: { 'Simple Songs': [song('Blue Kite'), song('Red Boat')], Songtales: [song('The Tin Fox')] } };
const errors = [];

/* A device with the plan, a deck of its songs and some tunes; signedIn: whether the studio answers. */
async function device(signedIn = true) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: SHOTS ? 2 : 1, serviceWorkers: 'block' });
  const json = (route, body, status = 200) => route.fulfill({ status, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  await ctx.route('**/studio/api/notation/**', (route) => json(route, { tunes: {} }, signedIn ? 200 : 403));
  if (!signedIn) await ctx.route('**/studio/notation/sync.js', (route) => route.abort());
  await ctx.route(/\/\/[^/]+\/api\/class\//, (route) => json(route, { decks: {}, plans: {}, library: {}, media: [], timings: [] }));
  ctx.setDefaultTimeout(8000);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(mock.base + '/404.html');
  await p.evaluate(async (plan) => {
    const store = await import('/class/store.js'), T = await import('/notation/tune.js'), s = await import('/notation/store.js');
    await store.putPlan(plan, true);
    const words = (t) => ({ t: 'sp', x: 60, y: 40, w: 840, h: 90, geom: 'rect', adj: {}, text: { anchor: 'ctr', ins: [0, 0, 0, 0], wrap: true, paras: [{ algn: 'ctr', runs: [{ t, sz: 40, font: 'Comic Sans MS', color: '#2F4A3A' }] }] } });
    // A song's slide has its counter in the corner; the second one in a category deck is the kids' choice.
    const slide = (t) => ({ els: [words(t), { ...words('x/y'), x: 10, y: 5, w: 60, h: 30 }], title: t, bg: { type: 'solid', color: '#F6EBD0' }, notes: '' });
    await store.putDeck({ id: 'S', name: 'Simple Songs', created: 1, updated: 1, deck: { w: 960, h: 540, gradesSet: true, slides: [slide('Blue Kite'), slide('???'), slide('Red Boat')] } }, true);
    for (const [title, chords] of [['Blue Kite', true], ['Plain Song', false]]) {
      const tune = T.newTune({ title, measures: 4, key: 0 });
      for (let m = 0; m < 4; m++) {
        let pos = { m, i: 0 };
        for (const n of [28, 30, 32, 30]) { T.write(tune, pos, { d: 48, p: [{ n: n + 7, a: 0 }] }); pos = { m, i: pos.i + 1 }; }
        if (chords) T.setChord(tune, { m, t: 0 }, m === 2 ? 'G' : 'C');
      }
      await s.put({ id: title.toLowerCase().replace(' ', '-'), tune, created: 1 });
    }
  }, PLAN);
  return p;
}
const done = async (p) => { await p.context().close(); assert.deepEqual(errors.splice(0), []); };
const until = async (fn, want) => { let got; for (let k = 0; k < 80; k++) { got = await fn(); if (JSON.stringify(got) === JSON.stringify(want)) return; await new Promise((ok) => setTimeout(ok, 100)); } assert.deepEqual(got, want); };
const shot = (p, name) => (SHOTS ? p.screenshot({ path: `${SHOTS}/${name}.png` }) : null);

test('a deck’s song cards say whether each has a tune, and a tap puts one with it or takes it off', async () => {
  const p = await device();
  await p.goto(mock.base + '/class/#/deck/S');
  const marks = p.locator('.tune-mark');
  await until(() => marks.evaluateAll((l) => l.map((m) => [m.hidden, m.title])), [[false, 'No tune'], [false, 'No tune']]);
  await marks.first().click();
  assert.equal(await p.locator('.present').count(), 0);
  assert.deepEqual(await p.locator('.tune-list label span').allInnerTexts(), ['Blue Kite', 'Plain Song']);
  await shot(p, 'tag');
  await p.getByRole('checkbox', { name: 'Blue Kite' }).check();
  await p.click('.wg-dialog button:text-is("Done")');
  await until(() => marks.evaluateAll((l) => l.map((m) => [m.classList.contains('on'), m.title])), [[true, 'Tune: Blue Kite'], [false, 'No tune']]);
  const record = () => p.evaluate(async () => (await (await import('/notation/store.js')).get('blue-kite')).song);
  assert.deepEqual(await record(), { category: 'Simple Songs', name: 'Blue Kite' });
  await shot(p, 'cards');
  await marks.first().click();
  await p.getByRole('checkbox', { name: 'Blue Kite' }).uncheck();
  await p.click('.wg-dialog button:text-is("Done")');
  await until(() => marks.first().getAttribute('title'), 'No tune');
  assert.equal(await record(), undefined);
  await done(p);
});

test('where his tunes can’t be reached, the cards have no marks', async () => {
  const p = await device(false);
  await p.goto(mock.base + '/class/#/deck/S');
  await p.waitForSelector('.tune-mark', { state: 'attached' });
  await new Promise((ok) => setTimeout(ok, 500));
  assert.equal(await p.locator('.tune-mark:visible').count(), 0);
  await done(p);
});

test('a Tune on a slide: set up in the editor, kept with it, and played that way in Present', async () => {
  const p = await device();
  await p.evaluate(async () => (await import('/notation/store.js')).file('plain-song', { song: { category: 'Simple Songs', name: 'Blue Kite' } }));
  await p.goto(mock.base + '/class/#/deck/S/edit/1');
  await p.click('.ed-anchor button[title="Widget"]');
  await p.click('.ed-wmenu button:text-is("Tune")');
  const box = p.locator('.wg-tune-box');
  await box.waitFor();
  // The song's own is first; the other one's there too.
  assert.deepEqual(await box.locator('.wg-names-title').evaluate((s) => [s.value, ...[...s.querySelectorAll('optgroup')].map((g) => g.label)]), ['plain-song', 'Blue Kite', 'All']);
  // It has no chords, so they're off, until he wants some.
  const chords = box.getByRole('button', { name: 'Chords', exact: true });
  assert.equal(await chords.getAttribute('aria-pressed'), 'false');
  await chords.click();
  await until(() => chords.getAttribute('aria-pressed'), 'true');
  await box.getByLabel('Chords: instrument').selectOption('ukulele');
  await box.getByLabel('Tune: instrument').selectOption('flute');
  await box.getByLabel('Bass', { exact: true }).selectOption('bass');
  await box.getByLabel('Chords', { exact: true }).and(box.locator('select')).selectOption('pick');
  await box.getByRole('button', { name: 'Chords in double time' }).click();
  await box.getByLabel('Key').selectOption({ label: 'D' });
  await box.getByRole('button', { name: 'Slower' }).click();
  await box.getByRole('button', { name: 'Loop', exact: true }).click();
  await box.getByRole('button', { name: 'Play' }).click();
  await box.getByRole('button', { name: 'Stop' }).waitFor();
  await until(() => box.locator('.wg-dplay').innerText(), '■');
  await shot(p, 'settings');
  await box.locator('.btn:text-is("Done")').click();
  const kept = () => p.evaluate(async () => { const { tune, ...e } = (await (await import('/class/store.js')).getDeck('S')).deck.slides[0].els.find((x) => x.t === 'wg') || {}; return tune && { piece: e.piece, name: e.name, title: tune.title, set: e.set }; });
  const set = { chords: true, by: 'ukulele', sounds: { '|1': 'flute' }, low: 'bass', style: 'pick', twice: true, key: 2, speed: 0.9, again: true };
  await until(kept, { piece: 'plain-song', name: 'Plain Song', title: 'Plain Song', set });
  // What's played: the tune up a step on a flute, chords on a ukulele, and a bass line.
  const heard = await p.evaluate(async () => {
    const { arrange } = await import('/class/tunes.js'), { staves } = await import('/notation/staves.js'), { performance } = await import('/notation/perform.js');
    const e = (await (await import('/class/store.js')).getDeck('S')).deck.slides[0].els.find((x) => x.t === 'wg'), it = arrange(e.tune, e.set), off = arrange(e.tune, { ...e.set, off: ['|1'], chords: false });
    return { first: performance(it).notes.find((x) => x.v === 0).midi, was: performance(e.tune).notes[0].midi, by: [it.chordsBy, it.chordsStyle, it.chordsTwice].join(), staves: staves(it).map((s) => [s.name, s.sound, s.level]), off: [off.level, off.chordsLevel], same: !e.tune.measures.some((M) => M.chords.length) };
  });
  assert.deepEqual([heard.first - heard.was, heard.by, heard.staves[0], heard.staves[1][0], heard.off, heard.same], [2, 'ukulele,pick,true', ['', 'flute', 80], 'Bass', [0, 0], true]);
  // In Present.
  await p.goto(mock.base + '/class/#/deck/S/present');
  await p.reload();
  await p.click('.present .wg-tune');
  const dock = p.locator('.present .wg-dock');
  await until(() => dock.locator('.wg-dplay').innerText(), '■');
  assert.equal(await dock.locator('.ns-rate').innerText(), '90%');
  await until(() => p.locator('.present .wg-stop').isVisible(), true);
  await until(async () => Number(await dock.getByLabel('Measure', { exact: true }).inputValue()) > 0, true);
  await dock.getByRole('button', { name: 'Tune', exact: true }).click();
  assert.equal(await dock.getByRole('button', { name: 'Tune', exact: true }).getAttribute('aria-pressed'), 'false');
  await dock.getByTitle('More').click();
  await dock.getByLabel('Key').selectOption({ label: 'C' });
  await until(() => dock.locator('.wg-dplay').innerText(), '■');
  await shot(p, 'present');
  await dock.getByTitle('More').click();
  await p.click('.present .wg-stop');
  await until(() => dock.count(), 0);
  // What's changed in Present is for then only; and it stops on a slide without it.
  assert.deepEqual((await kept()).set, set);
  await p.click('.present .wg-tune');
  await dock.waitFor();
  await p.keyboard.press('ArrowRight');
  await until(() => dock.count(), 0);
  // Gone from Notation Station, the slide's copy plays, as it does for a sub.
  await p.evaluate(async () => (await import('/notation/store.js')).remove('plain-song'));
  await p.reload();
  await p.click('.present .wg-tune');
  await until(() => dock.locator('.wg-dplay').innerText(), '■');
  await done(p);
});

test('Class keeps every file that plays a tune, for when there’s no connection', () => {
  const root = path.resolve(import.meta.dirname, '..'), shell = fs.readFileSync(path.join(root, 'class/sw.js'), 'utf8'), seen = new Set();
  const go = (at) => {
    if (seen.has(at)) return;
    seen.add(at);
    for (const [, to] of fs.readFileSync(path.join(root, at), 'utf8').matchAll(/^\s*(?:import|export)\s(?:[^;]*?\sfrom\s+)?'([^']+)'/gm)) go(to[0] === '/' ? to : path.posix.join(path.posix.dirname(at), to));
  };
  go('/class/tunes.js');
  assert.ok(seen.size > 10);
  assert.deepEqual([...seen].filter((at) => !shell.includes(`'${at.replace(/^\/class\//, '')}'`)), []);
  for (const [, at] of shell.matchAll(/'(\/[\w/.-]+\.\w+)'/g)) assert.ok(fs.existsSync(path.join(root, at)), at);
});
