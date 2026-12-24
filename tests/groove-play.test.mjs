/* The studio's Groove Lab (studio/groove/) on a computer, in Chromium: playing (Stop, tempo,
   another groove, the breather), the keyboard after the mouse, sliders, Undo's place on the page,
   two tabs, grooves that don't load, a missing 6/8 version, and zoomed-in grids whose beats still
   line up. The note editing is in groove-lab.test.mjs, the iPad in groove-ipad.test.mjs, syncing
   in groove-sync.test.mjs. */
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { startMock, fixed } from './mock-server.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
let browser, mock, page;
const errors = [];

// Each sound started (window.log: when, and whether a recording or a synth stand-in), and how
// loud the page gets for a while (window.loud: ms, starting after ms). It goes by the audio
// clock, which falls behind on a busy machine.
const INIT = () => {
  window.log = [];
  for (const [kind, P] of [['recording', AudioBufferSourceNode], ['synth', OscillatorNode]]) {
    const start = P.prototype.start;
    P.prototype.start = function (t = 0, ...a) { window.log.push({ kind, t }); return start.call(this, t, ...a); };
  }
  const connect = AudioNode.prototype.connect;
  let ear = null;
  AudioNode.prototype.connect = function (to, ...a) {
    if (to instanceof AudioDestinationNode) connect.call(this, ear ||= this.context.createAnalyser());
    return connect.call(this, to, ...a);
  };
  window.loud = async (ms, after) => {
    const x = new Float32Array(2048);
    const from = ear.context.currentTime + after / 1000;
    let peak = 0;
    while (ear.context.currentTime < from + ms / 1000) {
      await new Promise((r) => setTimeout(r, 20));
      if (ear.context.currentTime < from) continue;
      ear.getFloatTimeDomainData(x);
      peak = Math.max(peak, ...x.map(Math.abs));
    }
    return peak;
  };
};

before(async () => {
  mock = await startMock({ headers: true });
  browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 700 }, deviceScaleFactor: 2 });
  page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  await page.addInitScript(INIT);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(m.text()); });
});
after(async () => {
  await browser?.close();
  await mock?.close();
});
beforeEach(async () => {
  errors.length = 0;
  await page.goto(mock.base + '/studio/groove/');
  await page.evaluate(() => localStorage.clear());
  await page.goto(mock.base + '/studio/groove/');
  await page.waitForSelector('canvas.grid');
});

const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('mwm-groove-lab-1')));
const wait = (ms) => page.waitForTimeout(ms);
const layer = (name) => page.click(`.layer-tab:has-text("${name}")`);
const hear = (name) => page.click(`.seg button:has-text("${name}")`);
const open = (label) => page.selectOption('select.pick', { label });
const opened = () => page.$eval('select.pick', (s) => s.selectedOptions[0].textContent);
const playing = () => page.locator('button.play.on').count().then(Boolean);
/* Waits for n more sounds. */
const sounds = async (n) => { const had = await page.evaluate(() => window.log.length); await page.waitForFunction((n) => window.log.length >= n, had + n); };
/* How loud it gets over a while, once what was scheduled before is over. */
const loud = (ms = 700, after = 350) => page.evaluate(([ms, after]) => window.loud(ms, after), [ms, after]);

test('Stop silences the notes already scheduled', async () => {
  await page.click('button.play');
  assert.ok(await loud() > 0.01);
  await page.click('button.play');
  assert.equal(await playing(), false);
  assert.ok(await loud(500, 200) < 0.0005);
  assert.deepEqual(errors, []);
});

test('a new tempo comes in on the beat: nothing restarts or sounds twice', async () => {
  await hear('Combo 0'); // the claves, once a beat
  await page.click('button.play');
  await sounds(3);
  await page.click('.tempo button:has-text("126")');
  await sounds(5);
  await page.click('button.play');
  const times = await page.evaluate(() => window.log.map((x) => x.t));
  const gaps = times.slice(1).map((t, i) => t - times[i]);
  // Whole beats (a busy machine can skip one), slow and then fast.
  const beats = (d, bpm) => { const n = (d * bpm) / 60; return n > 0.9 && Math.abs(n - Math.round(n)) < 0.01; };
  const slow = gaps.findIndex((d) => !beats(d, 108));
  assert.ok(slow >= 1 && gaps.length - slow >= 3, String(gaps));
  assert.ok(gaps.slice(slow).every((d) => beats(d, 126)), String(gaps));
  assert.deepEqual(errors, []);
});

test('another groove or instrument picked while one plays comes in with its own sound, never a synth stand-in', async () => {
  await page.click('button.play');
  await sounds(10);
  // Over a slow connection.
  await page.route('**/*.mp3', async (route) => { await wait(1500); await route.continue().catch(() => {}); });
  await open('Flute Tooters');
  await sounds(50);
  await layer('Bass');
  await page.selectOption('.head select', { label: 'Tuba' });
  await sounds(50);
  await page.unroute('**/*.mp3');
  assert.equal(await playing(), true);
  assert.equal((await page.evaluate(() => window.log)).filter((x) => x.kind === 'synth').length, 0);
  assert.deepEqual(errors, []);
});

test('Breather plays the pulse when the breakdown is empty, as the game does', async () => {
  await open('City Slicker');
  await hear('Breather');
  await page.click('button.play');
  assert.ok(await loud() > 0.01);
  assert.deepEqual(errors, []);
});

test('Space plays after a switch, a button or a slider was clicked, and presses none of them again', async () => {
  await page.check('label:has-text("Key lock") input');
  await page.keyboard.press('Space');
  assert.equal(await playing(), true);
  assert.equal((await saved()).settings.keyLock, true);
  await page.keyboard.press('Space');
  assert.equal(await playing(), false);
  // Delete, armed by a click: Space must not be the second one.
  const n = fixed('musician-maker/grooves.json').grooves.length;
  await page.click('details[data-pop=groove] summary');
  await page.click('.panel button:has-text("Delete")');
  await page.keyboard.press('Space');
  assert.equal(await playing(), true);
  assert.equal(await page.locator('select.pick option').count(), n);
  await page.keyboard.press('Space');
  // Reached with the keyboard, a switch keeps its Space.
  await page.focus('label:has-text("Key lock") input');
  await page.keyboard.press('Space');
  assert.equal(await playing(), false);
  assert.equal((await saved()).settings.keyLock, false);
  assert.deepEqual(errors, []);
});

test('a volume slider is heard as it moves, and is one undo step', async () => {
  await layer('Pulse');
  await hear('Combo 0');
  await page.click('button.play');
  assert.ok(await loud() > 0.01);
  const slide = (type, value) => page.$eval('.hits .level input', (el, [type, value]) => {
    if (value != null) el.value = value;
    el.dispatchEvent(new Event(type, { bubbles: true }));
  }, [type, value]);
  await slide('input', '0.4');
  await slide('input', '0');
  assert.ok(await loud(700, 2000) < 0.0005); // once the last hit has died away
  await slide('change');
  const vol = async () => (await saved()).grooves[0].versions['2/4'].layers.pulse[0].vol;
  assert.equal(await vol(), 0);
  await page.click('button[aria-label="Undo"]');
  assert.equal(await vol(), 1);
  assert.equal(await page.locator('button[aria-label="Undo"]').isDisabled(), true);
  assert.ok(await loud() > 0.01);
  assert.deepEqual(errors, []);
});

test('Undo goes to where the change was made: a groove deleted, a note in another groove', async () => {
  await open('Kyle');
  await page.click('details[data-pop=groove] summary');
  await page.click('.panel button:has-text("Delete")');
  await page.click('.panel button:has-text("Delete?")');
  assert.notEqual(await opened(), 'Kyle');
  await page.keyboard.press('Control+z');
  assert.equal(await opened(), 'Kyle');
  assert.deepEqual((await saved()).grooves, fixed('musician-maker/grooves.json').grooves);
  await layer('Drums');
  const box = await page.locator('.gridwrap.hits canvas').boundingBox();
  await page.mouse.click(box.x + box.width - 6, box.y + 10);
  await open('Basic');
  await layer('Bass');
  await page.keyboard.press('Control+z');
  assert.equal(await opened(), 'Kyle');
  assert.match(await page.locator('.layer-tab.on').innerText(), /Drums/);
  assert.deepEqual((await saved()).grooves, fixed('musician-maker/grooves.json').grooves);
  await page.keyboard.press('Control+y');
  assert.notDeepEqual((await saved()).grooves, fixed('musician-maker/grooves.json').grooves);
  assert.deepEqual(errors, []);
});

test('open in two tabs: a setting changed in one leaves the notes written in the other, which shows in both', async () => {
  await layer('Drums');
  const other = await page.context().newPage();
  await other.goto(mock.base + '/studio/groove/');
  await other.waitForSelector('canvas.grid');
  await other.click('.tempo button:has-text("126")');
  await wait(200);
  const drums = async () => (await saved()).grooves[0].versions['2/4'].layers.drums[0].notes.length;
  const had = await drums();
  const box = await page.locator('.gridwrap.hits canvas').boundingBox();
  await page.mouse.click(box.x + box.width - 6, box.y + 10);
  assert.equal(await drums(), had + 1);
  const count = (p) => p.locator('.layer-tab:has-text("Drums") small').innerText();
  await other.waitForFunction((text) => [...document.querySelectorAll('.layer-tab small')].some((el) => el.innerText === text), await count(page));
  await other.close();
  assert.deepEqual(errors, []);
});

test('open in two tabs: a list still coming in from another device to one isn\'t all there is to the other', async () => {
  await page.click('.tempo button:has-text("126")'); // kept
  const all = await saved();
  const other = await page.context().newPage();
  await other.goto(mock.base + '/studio/groove/groove.css');
  const keep = (grooves) => other.evaluate((was) => localStorage.setItem('mwm-groove-lab-1', JSON.stringify(was)), { ...all, grooves });
  await keep([]);
  await wait(200);
  // It used to put a blank groove there.
  assert.deepEqual((await saved()).grooves, []);
  await keep(all.grooves.slice(1));
  await page.waitForFunction((n) => document.querySelectorAll('select.pick option').length === n, all.grooves.length - 1);
  await other.close();
  assert.deepEqual(errors, []);
});

test('the first time on a device, grooves that don\'t arrive leave nothing in their place', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 700 } });
  const mine = await ctx.newPage();
  mine.setDefaultTimeout(8000);
  mine.on('pageerror', (e) => errors.push(e.message));
  // No connection: it says so.
  await mine.route('**/grooves.json', (route) => route.abort());
  await mine.goto(mock.base + '/studio/groove/');
  await mine.waitForSelector('button:has-text("Try again")');
  assert.equal(await mine.evaluate(() => localStorage.getItem('mwm-groove-lab-1')), null);
  // Left while they're on their way: a blank groove used to be kept, the only one there from then on.
  await mine.unrouteAll();
  const asked = new Promise((ok) => { mine.route('**/musician-maker/grooves.json', ok); }); // never answered
  await mine.click('button:has-text("Try again")');
  await asked;
  await mine.unrouteAll();
  await mine.goto(mock.base + '/studio/groove/');
  await mine.waitForSelector('canvas.grid');
  assert.deepEqual(await mine.locator('select.pick option').allInnerTexts(), fixed('musician-maker/grooves.json').grooves.map((G) => G.name));
  await ctx.close();
  assert.deepEqual(errors, []);
});

test('no 6/8 version yet: the page keeps its controls, and other grooves open in the meter they have', async () => {
  await page.click('button.play');
  await wait(300);
  await page.click('.seg button:has-text("6/8 +")');
  await page.waitForSelector('.missing');
  await wait(400);
  assert.equal(await page.locator('button:has-text("Publish to site")').count(), 1);
  assert.equal(await page.locator('button[aria-label="Undo"]').count(), 1);
  await page.keyboard.press('Space');
  await open('Kyle'); // 2/4 only
  assert.equal(await page.locator('.missing').count(), 0);
  assert.equal(await page.locator('.gridwrap.hits').count(), 1);
  assert.equal(await playing(), false);
  await page.click('.seg button:has-text("6/8 +")');
  await page.click('button:has-text("Start from the 2/4 version")');
  assert.equal(await page.locator('.missing').count(), 0);
  await page.click('button.play');
  assert.ok(await loud() > 0.01);
  assert.deepEqual(errors, []);
});

test('zoomed all the way in, the grids stay the size of the page and in step to the end of the loop', async () => {
  await open('Rusty\'s Groove');
  await layer('Band'); // a percussion row, and two piano rolls
  for (const [name, times] of [['Wider steps', 4], ['Taller rows', 5]]) {
    for (let i = 0; i < times; i++) await page.locator(`button[aria-label="${name}"]`).click({ force: true, timeout: 1000 }).catch(() => {});
  }
  await wait(100);
  const size = await page.evaluate(() => {
    const el = [...document.querySelectorAll('canvas.grid')];
    return { all: el.reduce((a, c) => a + c.width * c.height, 0), widest: Math.max(...el.map((c) => c.width)), page: innerWidth * innerHeight * 4 };
  });
  assert.ok(size.widest <= 1366 * 2);
  assert.ok(size.all < size.page * 1.5, JSON.stringify(size)); // it was more than ten pages' worth
  // The scrollbar takes them all to the end together: the last step is at the right of each.
  const bar = await page.locator('.hbar').boundingBox();
  await page.mouse.move(bar.x + 5, bar.y + 4);
  await page.mouse.down();
  await page.mouse.move(bar.x + bar.width, bar.y + 4, { steps: 5 });
  await page.mouse.up();
  await wait(100);
  const at = async (sel) => { const b = await page.locator(sel).first().boundingBox(); return { x: b.x + b.width - 20, y: b.y + 20 }; };
  const hit = await at('.gridwrap.hits canvas');
  const roll = await at('.gridwrap.roll canvas');
  assert.ok(Math.abs(hit.x - roll.x) < 1);
  const last = async () => (await saved()).grooves[1].versions['2/4'].layers.band.map((tr) => Math.max(-1, ...tr.notes.map((n) => n.s)));
  assert.deepEqual((await last()).slice(0, 1), [-1]);
  await page.mouse.click(hit.x, hit.y);
  await page.mouse.click(roll.x, roll.y);
  assert.deepEqual((await last()).slice(0, 2), [31, 31]);
  assert.deepEqual(errors, []);
});

test('a quick drag along a percussion row paints every step', async () => {
  await page.click('button:has-text("New")');
  await layer('Drums');
  const b = await page.locator('.gridwrap.hits canvas').boundingBox();
  const x = (s) => b.x + 44 + ((s + 0.5) * (b.width - 44)) / 32;
  await page.mouse.move(x(2), b.y + 18);
  await page.mouse.down();
  await page.mouse.move(x(13), b.y + 24, { steps: 2 });
  await page.mouse.up();
  const st = await saved();
  assert.deepEqual(st.grooves.at(-1).versions['2/4'].layers.drums[0].notes.map((n) => n.s), [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
  assert.deepEqual(errors, []);
});

test('the groove\'s panel stays open while its key, length and swing change', async () => {
  await page.click('details[data-pop=groove] summary');
  await page.selectOption('.panel select', { label: 'G major' });
  await page.click('.panel .seg button:has-text("16 beats")');
  assert.match(await page.locator('details[data-pop=groove] summary').innerText(), /G major · 16 beats/);
  assert.equal(await page.locator('details[data-pop=groove][open]').count(), 1);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('details[open]').count(), 0);
  const [basic] = (await saved()).grooves;
  assert.equal(basic.key, 7);
  assert.equal(basic.versions['2/4'].beats, 16);
  // A press on a grid shuts a panel, and writes nothing.
  await page.click('details[data-pop=more] summary');
  const b = await page.locator('.gridwrap.hits canvas').boundingBox();
  await page.mouse.click(b.x + b.width - 6, b.y + 10);
  assert.equal(await page.locator('details[open]').count(), 0);
  assert.deepEqual((await saved()).grooves[0], basic);
  assert.deepEqual(errors, []);
});
