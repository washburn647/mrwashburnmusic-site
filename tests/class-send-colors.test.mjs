/* Send colors (sendLook in class/planner.js): a class's title look goes to this week's blank classes. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

let browser, mock;
before(async () => {
  mock = await startMock();
  browser = await chromium.launch();
});
after(async () => {
  await browser.close();
  await mock.close();
});

test('the look goes to this week\'s blank built classes only', async () => {
  const page = await (await browser.newContext()).newPage();
  await page.goto(mock.base + '/404.html');
  const out = await page.evaluate(async () => {
    const store = await import('/class/store.js');
    const { sendLook } = await import('/class/planner.js');
    const solid = (color) => ({ type: 'solid', color });
    const box = (x, y, fill) => ({ t: 'sp', x, y, w: 100, h: 60, ...(fill ? { fill } : {}),
      text: { anchor: 't', ins: [0, 0, 0, 0], paras: [{ runs: [{ t: 'x' }] }] } });
    const title = (bg, a, b) => ({ bg, els: [box(10, 10, a), box(20, 200, b)] });
    const built = (id, grade, no, slide) => ({ id, name: grade + ' ' + no, deck: { w: 960, h: 540,
      built: { year: '2026-27', grade, no }, slides: [slide, { els: [] }] } });
    await store.putPlan({ year: '2026-27', grades: ['PK', 'K', '1'], slots: [], catalog: {}, categories: [],
      pkWeeks: { '2026-11-30': 5, '2026-12-07': 6 },
      calendar: [{ date: '2026-12-01', code: 'A12' }, { date: '2026-12-03', code: 'A13' }, { date: '2026-12-08', code: 'A14' }],
      plan: { PK: [{ no: 5, slots: [] }], K: [{ no: 12, slots: [] }, { no: 13, slots: [] }, { no: 14, slots: [] }],
              '1': [{ no: 12, slots: [] }, { no: 13, slots: [] }] } }, true);
    const pk = built('pk', 'PK', 5, title(solid('#ff0000'), solid('#0000ff'), solid('#00ff00')));
    await store.putDeck(pk, true);
    await store.putDeck(built('k12', 'K', 12, title(solid('#FFFFFF'), solid('#eeeeee'), null)), true);  // last class
    await store.putDeck(built('k13', 'K', 13, title(null, solid('#eeeeee'), null)), true);              // this week's
    await store.putDeck(built('k14', 'K', 14, title(null, null, null)), true);                          // next week
    await store.putDeck(built('g1', '1', 13, title(solid('#123456'), solid('#eeeeee'), null)), true);   // set already
    const plan = await store.getPlan('2026-27');
    const sent = await sendLook(plan, pk, '2026-12-03');
    const look = async (id) => { const s = (await store.getDeck(id)).deck.slides[0]; return [s.bg && s.bg.color, ...s.els.map((e) => e.fill && e.fill.color)]; };
    return { sent, k12: await look('k12'), k13: await look('k13'), k14: await look('k14'), g1: await look('g1') };
  });
  assert.deepEqual(out.sent, ['K 13']);
  assert.deepEqual(out.k13, ['#ff0000', '#0000ff', '#00ff00']);
  assert.deepEqual(out.k12, ['#FFFFFF', '#eeeeee', undefined]);
  assert.deepEqual(out.k14, [null, undefined, undefined]);
  assert.deepEqual(out.g1, ['#123456', '#eeeeee', undefined]);
});
