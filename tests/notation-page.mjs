/* What Notation Station's tests share: tunes as text, and the studio's page in Chromium with the
   site's headers. */
import { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { startMock } from './mock-server.mjs';
import * as T from '../notation/tune.js';
import { sung, word } from '../notation/marks.js';

const NAMES = 'CDEFGAB';
const say = (e) => (e.p.length ? e.p.map((x) => NAMES[x.n % 7] + ({ 1: '#', '-1': 'b' }[x.a] || '') + Math.floor(x.n / 7)).join('+') : 'r') + ':' + Math.round(e.len) + (e.tie ? '~' : '');
/** Each measure as text: 'D5:24 F#5:24~ r:48' (a length in ticks, ~ tied, a 3 after it in a triplet, and 5:4[ ] round
    five in the time of four). */
export const music = (tune) => tune.measures.map((M) => {
  const groups = T.groupsIn(M).map((g) => g?.of.join(':'));
  return M.ev.map((e, i) => { const is = groups[i], three = is === '3:2'; return `${is && !three && T.groupStarts(e) ? `${is}[` : ''}${say(e)}${three ? '3' : ''}${is && !three && e.tup === 'e' ? ']' : ''}`; }).join(' ');
});
/** Each measure's chords: '0D 48A'. */
export const chords = (tune) => tune.measures.map((M) => M.chords.map((c) => c.t + c.name).join(' '));
/** 'F#5' as a pitch. */
export const n = (name) => ({ n: NAMES.indexOf(name[0]) + 7 * Number(name.at(-1)), a: name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0 });
/** Writes notes one after another: 'D5:24 r:48'. */
export function fill(tune, text, pos = { m: 0, i: 0 }) {
  for (const w of text.split(' ')) {
    const [name, len] = w.split(':');
    pos = T.write(tune, pos, { ...T.valueOf(Number(len)), p: name === 'r' ? [] : [n(name)] }).next;
  }
  return pos;
}

/** Words from a note on, a syllable to each that's sung: 'sil-ver sea_', the last one held; in lines, if there's more than one. Returns the note after them, or null at the tune's end. */
export function sing(tune, pos, verse, text) {
  const lines = text.trim().split(/\s*\n\s*/);
  for (const line of lines) for (const [k, w] of line.split(/\s+/).flatMap((x) => x.match(/[^-]+-?/g)).entries()) {
    if (!pos) return null;
    const [, t, to] = /^(.*?)([-_]?)$/.exec(w);
    word(tune, pos, verse, t, to || undefined, lines.length > 1 ? !k : undefined);
    pos = sung(tune, pos);
  }
  return pos;
}

/** The page, for a test file's browser tests. Each closes what it opened with done(p), which also
    fails on anything that went wrong on it. */
export function station() {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const errors = [], at = {};
  let browser;
  before(async () => { at.mock = await startMock({ headers: true }); browser = await chromium.launch(); });
  after(async () => { await browser?.close(); await at.mock?.close(); });
  async function page(opts) {
    const p = await (await browser.newContext(opts)).newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(m.text()); });
    return p;
  }
  return Object.assign(at, {
    page,
    /** A new tune, open. */
    async fresh(opts) {
      const p = await page(opts);
      await p.goto(at.mock.base + '/studio/notation/');
      await p.click('button:text-is("New tune")');
      await p.waitForSelector('.ns[data-drawn]');
      return p;
    },
    async done(p) { await p.context().close(); assert.deepEqual(errors.splice(0), []); },
  });
}
export const type = async (p, text) => { for (const k of text.split(' ')) await p.keyboard.press(k === '_' ? 'Space' : k); };
/** The tune as it's kept on the device, once saved. */
export const kept = async (p) => {
  await p.waitForTimeout(600);
  return p.evaluate(async () => { const s = await import('/notation/store.js'); return (await s.get(location.hash.slice(1))).tune; });
};
/** Once it's drawn as it is now. */
export const settled = async (p) => { for (let was = null; ;) { const now = await p.getAttribute('.ns', 'data-drawn'); if (now === was) return; was = now; await p.waitForTimeout(250); } };
/** Prints it: opens the box, does what's asked there and presses Print, but no print window opens. A PDF would be called what it gives back. */
export async function printed(p, does = () => {}, open = () => p.click('.ns-head button:text-is("Print")')) {
  await p.evaluate(() => { window.sent = ''; window.print = () => { window.sent = document.title; dispatchEvent(new Event('afterprint')); }; });
  await open();
  await does();
  await p.click('.ns-printing button:text-is("Print")');
  await p.waitForFunction(() => window.sent);
  return p.evaluate(() => window.sent);
}
