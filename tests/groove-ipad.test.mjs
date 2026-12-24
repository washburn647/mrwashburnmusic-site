/* The studio's Groove Lab (studio/groove/) under fingers, in Chromium as an iPad: a tap writes,
   a swipe scrolls the grid and then the page, a sideways drag writes a long note, two fingers
   scroll and zoom and take back what the first one started, a palm beside a Pencil does nothing,
   and the controls are big enough and fit both ways up. */
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const FLAT = { width: 1180, height: 750 };
let browser, mock, page, cdp;
const errors = [];

before(async () => {
  mock = await startMock({ headers: true });
  browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: FLAT, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  await page.addInitScript(() => { delete Navigator.prototype.requestMIDIAccess; }); // Safari has none
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  cdp = await ctx.newCDPSession(page);
});
after(async () => {
  await browser?.close();
  await mock?.close();
});
beforeEach(async () => {
  errors.length = 0;
  await page.setViewportSize(FLAT);
  await page.goto(mock.base + '/studio/groove/');
  await page.evaluate(() => localStorage.clear());
  await page.goto(mock.base + '/studio/groove/');
  await page.waitForSelector('canvas.grid');
});

const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('mwm-groove-lab-1')));
const wait = (ms) => page.waitForTimeout(ms);
const layer = (name) => page.tap(`.layer-tab:has-text("${name}")`);
const touch = (type, ...points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
/* Fingers from a to b ([[x, y], ...]) in steps, then up. */
async function fingers(a, b, { steps = 8, up = true, gap = 12 } = {}) {
  await touch('touchStart', ...a.slice(0, 1));
  if (a.length > 1) await touch('touchStart', ...a);
  for (let k = 1; k <= steps; k++) {
    await touch('touchMove', ...a.map(([x, y], i) => [x + ((b[i][0] - x) * k) / steps, y + ((b[i][1] - y) * k) / steps]));
    await wait(gap);
  }
  if (up) await touch('touchEnd');
}
/* The first piano roll: its box, how far it's scrolled, and where a step and a row in view are. */
const roll = () => page.evaluate(() => {
  const el = document.querySelector('.gridwrap.roll');
  const c = el.querySelector('canvas').getBoundingClientRect();
  return { x: c.x, y: c.y, w: c.width, h: c.height, top: el.scrollTop, tall: el.scrollHeight };
});
const at = (r, s, row) => [r.x + 44 + ((s + 0.5) * (r.w - 44)) / 32, r.y + row * 22 + 11 - (r.top % 22)];
const notes = async (name = 'bass') => { const st = await saved(); return st.grooves.at(-1).versions['2/4'].layers[name].flatMap((t) => t.notes); };
async function fresh(name) {
  await layer(name);
  await page.tap('button:has-text("New")');
  await wait(60);
}

test('a tap writes a note and takes it out; a sideways drag writes a long one', async () => {
  await fresh('Bass');
  const r = await roll();
  await fingers([at(r, 4, 5)], [at(r, 4, 5)], { steps: 1 });
  const [n] = await notes();
  assert.deepEqual([n.s, n.l], [4, 1]);
  await fingers([at(r, 8, 9)], [at(r, 13, 9)]);
  assert.deepEqual((await notes()).map((x) => [x.s, x.l]), [[4, 1], [8, 6]]);
  assert.equal((await notes())[1].m, n.m - 4);
  await fingers([at(r, 10, 9)], [at(r, 10, 9)], { steps: 1 });
  assert.equal((await notes()).length, 1);
  // Percussion: a tap, and a drag along the row.
  await fresh('Drums');
  const b = await page.locator('.gridwrap.hits canvas').boundingBox();
  const p = (s, y) => [b.x + 44 + ((s + 0.5) * (b.width - 44)) / 32, b.y + y];
  await fingers([p(0, 20)], [p(0, 20)], { steps: 1 });
  await fingers([p(4, 66)], [p(7, 70)]);
  const drums = (await saved()).grooves.at(-1).versions['2/4'].layers.drums;
  assert.deepEqual(drums.map((t) => t.notes.map((x) => x.s)), [[0], [4, 5, 6, 7]]);
  assert.deepEqual(errors, []);
});

test('a swipe scrolls the roll, then the page, and writes nothing', async () => {
  await fresh('Bass');
  const r = await roll();
  await fingers([at(r, 10, 12)], [[at(r, 10, 12)[0] + 6, at(r, 10, 12)[1] - 120]], { gap: 40 });
  await wait(500);
  const then = await roll();
  assert.ok(then.top > r.top + 90, `${r.top} to ${then.top}`);
  assert.equal((await notes()).length, 0);
  // A flick runs on, and at the roll's end the page goes on.
  await page.evaluate(() => { const el = document.querySelector('.gridwrap.roll'); el.scrollTop = el.scrollHeight; window.scrollTo(0, 0); });
  await wait(100);
  const low = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  assert.ok(low > 20);
  await fingers([at(r, 10, 12)], [[at(r, 10, 12)[0], at(r, 10, 12)[1] - 150]], { gap: 8 });
  await wait(700);
  assert.ok(await page.evaluate(() => scrollY) > 20);
  assert.equal((await notes()).length, 0);
  assert.deepEqual(errors, []);
});

test('two fingers scroll and zoom, and take back what the first one started', async () => {
  await fresh('Bass');
  const r = await roll();
  // The first finger draws a long note; then a second one lands, and they spread apart sideways.
  const a = at(r, 10, 8);
  await touch('touchStart', a);
  for (let k = 1; k <= 6; k++) await touch('touchMove', [a[0] + k * 12, a[1]]);
  const b = [a[0] + 72, a[1]];
  await touch('touchStart', b, [b[0] + 100, b[1]]);
  for (let k = 1; k <= 10; k++) { await touch('touchMove', [b[0] - k * 5, b[1]], [b[0] + 100 + k * 5, b[1]]); await wait(12); }
  await touch('touchEnd');
  await wait(500);
  assert.equal((await notes()).length, 0);
  const zoomX = (await saved()).settings.zoomX;
  assert.ok(zoomX > 1.8 && zoomX < 2.2, String(zoomX));
  // The scrollbar shows how much of the loop is in view, and where.
  const bar = () => page.evaluate(() => {
    const [b, t] = [document.querySelector('.hbar'), document.querySelector('.hbar div')].map((el) => el.getBoundingClientRect());
    return { part: b.width / t.width, at: ((t.left - b.left) * b.width) / t.width };
  });
  const { part, at: was } = await bar();
  assert.ok(Math.abs(part - zoomX) < 0.02);
  // Two fingers slide it along.
  await fingers([[b[0], b[1]], [b[0] + 40, b[1]]], [[b[0] - 150, b[1]], [b[0] - 110, b[1]]], { gap: 40 });
  await wait(400);
  const { at: now } = await bar();
  assert.ok(now > was + 100, `${was} to ${now}`);
  assert.equal((await saved()).settings.zoomX, zoomX);
  // The next finger writes again.
  await fingers([[r.x + 300, a[1]]], [[r.x + 300, a[1]]], { steps: 1 });
  assert.equal((await notes()).length, 1);
  assert.deepEqual(errors, []);
});

test('a palm resting beside the Pencil writes nothing', async () => {
  await fresh('Bass');
  const r = await roll();
  const [x, y] = at(r, 6, 6);
  const pen = (type, extra = {}) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen', ...extra });
  await pen('mousePressed');
  await fingers([at(r, 12, 12)], [at(r, 12, 12)], { steps: 1 });
  await pen('mouseReleased');
  assert.deepEqual((await notes()).map((n) => n.s), [6]);
  assert.deepEqual(errors, []);
});

test('a finger or a Pencil on a grid as the page is built again leaves the next finger writing', async () => {
  await fresh('Bass');
  // Here, nothing hears that they lifted.
  for (const [pointerType, s] of [['touch', 4], ['pen', 9]]) {
    const r = await roll();
    await page.$eval('.gridwrap.roll canvas', (c, [type, x, y]) => c.dispatchEvent(new PointerEvent('pointerdown',
      { pointerId: 77, pointerType: type, clientX: x, clientY: y, buttons: 1, bubbles: true })), [pointerType, ...at(r, 20, 3)]);
    await layer('Drums');
    await layer('Bass');
    await wait(550);
    await fingers([at(r, s, 5)], [at(r, s, 5)], { steps: 1 });
  }
  assert.deepEqual((await notes()).map((n) => n.s), [4, 9]);
  assert.deepEqual(errors, []);
});

test('it fits an iPad both ways up: controls a finger can press, each row of them one line, and the notes near the top', async () => {
  await page.selectOption('select.pick', { label: 'Rusty\'s Groove' });
  await layer('Band');
  // A 9.7-inch iPad and an 11-inch one, each way up.
  for (const [width, height, top] of [[768, 950, 420], [820, 1106, 420], [1024, 670, 370], [1180, 750, 370]]) {
    await page.setViewportSize({ width, height });
    await wait(100);
    for (const [tool, take] of [['Draw', 1], ['Select', 2]]) {
      await page.tap(`.brush .seg button:has-text("${tool}")`);
      await page.tap(`.takes .seg button:nth-child(${take})`);
      const seen = await page.evaluate(() => {
        const box = (el) => el.getBoundingClientRect();
        const shown = (sel) => [...document.querySelectorAll(sel)].filter((el) => el.offsetParent);
        const said = (el) => el.textContent.slice(0, 20) || el.title;
        return {
          small: shown('main button, main summary, main select, main .toggle').filter((el) => box(el).width < 26 || box(el).height < 26).map(said),
          wrapped: shown('.dock .bar, .takes, .roll .head .line').filter((el) => {
            const mid = [...el.children].filter((k) => k.offsetParent && box(k).height).map((k) => (box(k).top + box(k).bottom) / 2);
            return Math.max(...mid) - Math.min(...mid) > 6;
          }).map(said),
          out: shown('.bar > *, .head > *, .top > *').filter((el) => box(el).right > Math.min(innerWidth, box(el.parentElement).right) + 1).map(said),
          wide: document.documentElement.scrollWidth,
          top: box(document.querySelector('.gridwrap.hits')).top + scrollY,
        };
      });
      const { top: at, ...rest } = seen;
      assert.deepEqual(rest, { small: [], wrapped: [], out: [], wide: width }, `${width} ${tool}`);
      assert.ok(at < top, `${width}: the notes start at ${at}`);
    }
    // The sound picker stays on the page.
    await page.tap('details[data-pop=add] summary');
    await wait(400);
    const panel = await page.locator('details[data-pop=add] .panel').boundingBox();
    assert.ok(panel.x >= 0 && panel.x + panel.width <= width && panel.y >= 0 && panel.y + panel.height <= height, `${width}: ${JSON.stringify(panel)}`);
    await page.tap('details[data-pop=add] summary');
  }
  assert.deepEqual(errors, []);
});
