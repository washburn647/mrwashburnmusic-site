/* Notation Station for everyone (/notation/): the link that holds a whole tune (link.js), which is
   all that sharing one is; a visitor's own tunes, kept on their device; the editor with only its
   first tools out; and a shared tune to read, hear and copy (view.js). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../notation/tune.js';
import * as K from '../notation/marks.js';
import * as S from '../notation/staves.js';
import { pack, unpack, toText, fromText } from '../notation/link.js';
import { toXML } from '../notation/xml.js';
import { music, chords, n, fill, sing, station, type, settled } from './notation-page.mjs';

/* A tune with something of everything. */
function everything() {
  const tune = T.newTune({ title: 'Tam Lin / “The Glasgow Reel” – ♭ & <b>', key: -1, mode: 'minor', time: [4, 4], tempo: 104, measures: 5 });
  tune.composer = 'D. Lang';
  T.setPickup(tune, 24);
  fill(tune, 'A4:24 D5:36 E5:12 F5:24 G5:24 A5:96 Bb5:48 C#6:24 r:24 D6:48 r:48 D5:24 F5:24 A5:24 D6:24 C6:48 A5:48 G5:192');
  T.triplet(tune, { m: 4, i: 0 }, 24);
  fill(tune, 'D5:24 r:24 F5:24', { m: 4, i: 0 });
  T.setEnding(tune, 3, 1); T.setEnding(tune, 4, 2);
  T.toggleRepeat(tune, 1, 'rs');
  T.resize(tune, 2, 144);
  T.split(tune, { m: 3, i: 2 });
  T.setChord(tune, { m: 1, t: 0 }, 'Dm'); T.setChord(tune, { m: 1, t: 96 }, 'C/E'); T.setChord(tune, { m: 2, t: 48 }, 'A7');
  T.addPitch(tune, { m: 1, i: 0 }, n('A4'));
  T.repitch(tune, { m: 2, i: 0 }, (p) => p.map((x) => ({ ...x, a: -2 })));
  K.slur(tune, { m: 1, i: 0 }, { m: 1, i: 2 }); K.slur(tune, { m: 1, i: 2 }, { m: 1, i: 4 });
  K.mark(tune, { m: 1, i: 0 }, { m: 1, i: 1 }, 'staccato'); K.mark(tune, { m: 1, i: 0 }, { m: 1, i: 0 }, 'up-bow'); K.mark(tune, { m: 1, i: 4 }, { m: 1, i: 4 }, 'fermata');
  K.dynamic(tune, { m: 1, i: 0 }, 'mf'); K.hairpin(tune, { m: 1, i: 1 }, { m: 1, i: 3 }, '<'); K.dynamic(tune, { m: 2, i: 0 }, 'ff');
  K.grace(tune, { m: 1, i: 3 }, n('F5')); K.grace(tune, { m: 1, i: 3 }, n('G#5'));
  sing(tune, { m: 1, i: 0 }, 0, 'Oh Su-san-na_ don’t'); K.word(tune, { m: 1, i: 1 }, 2, 'a-b c_d\\e');
  const bass = S.addStaff(tune, 0, { clef: 'bass', brace: true });
  fill(T.line(tune, bass), 'r:24 D3:96 A2:96');
  const under = S.secondVoice(tune, bass);
  fill(T.line(tune, under), 'r:24 r:48 F3:48');
  const fiddle = S.addStaff(tune, bass, { clef: 'alto' });
  tune.lines[fiddle - 1].name = 'Viola'; tune.name = 'Fiddle';
  fill(T.line(tune, fiddle), 'D4:24');
  tune.measures.length = T.lastUsed(tune) + 1;
  return tune;
}

test('a link holds all of a tune and gives it back the same, without the empty measures after it', async () => {
  const tune = everything(), link = await pack(tune);
  assert.deepEqual(await unpack(link), tune);
  assert.match(link, /^z[\w-]+[0-9a-z]$/, 'only what a message app takes as part of a link');
  const more = structuredClone(tune);
  T.addMeasure(more, more.measures.length); T.addMeasure(more, more.measures.length);
  assert.deepEqual(await unpack(await pack(more)), tune);
  const plain = T.newTune({ title: 'Plain' });
  assert.deepEqual(music(await unpack(await pack(plain))), ['r:192'], 'an empty one has a measure');
});

/* What everything() was as a link when links began. Links are kept by whoever they were sent to, so
   this has to open the same for good: when a tune can hold more, add another, and leave this be. */
const FIRST = 'zVVDdShtBFH6V8buQiidNNoxWD4lQ_LsRCjW0lEwcJtmzzja7s0426kVIyDt4JbSP0JfaJykuCnp34Ps737fCAzghLMEYuVJd5UF1VbP9M_KiLgtX31aP6rtI0Wz_qmb7pJrnf2pXDaYnIMzAOPusrly4BWEO7iSEEowyD9UChBoM3dUgRHDS04Q7cF8TpmAM-5rGNEy0pkky1Ec0a-8-CB4MOivV8SGfds9JH_HXLyAU4PEKAYyLPE0LAWEBhpz3DjZp3dsM5GYgm4E_jrlIFBGJ8ZOI7EWPNhre786LclXuh3Wodu72o13My2oRq7ktrQXhETyG-ubV9X2ndqETnE2r0GyflyCAoJQzpjM1Rs2Msakxxggma1q1Y0xdXYPwu520fc37LMuy13T7c4QX6gO4_4rH-IFgf1m8mbliWYHauj_yqnBvbbN3ghTryfo_12l0';
test('a link from before still opens as it was', async () => {
  assert.deepEqual(await unpack(FIRST), everything());
});

test('a link that lost some of itself on the way says so', async () => {
  const link = await pack(everything());
  for (const x of ['', 'z', link.slice(0, -1), link.slice(0, 40), link.slice(1), link.replace(/.{3}$/, 'abc'), link + '.', link.slice(0, 50) + (link[50] === 'A' ? 'B' : 'A') + link.slice(51), 'a'.repeat(70000)]) {
    await assert.rejects(unpack(x), /Part of that link is missing/, x.slice(0, 60));
  }
});

test('what a link says is checked: anything that isn’t a tune is turned away', () => {
  const good = JSON.parse(toText(everything())), not = (fn, why) => { const x = structuredClone(good); fn(x); assert.throws(() => fromText(JSON.stringify(x)), Error, why); };
  fromText(JSON.stringify(good));
  not((x) => { x.v = 2; }, 'a version to come');
  not((x) => { x.k = 9; }, 'a key there isn’t');
  not((x) => { x.m = 'constructor'; }, 'a mode there isn’t');
  not((x) => { x.s = '4/5'; }, 'a time there isn’t');
  not((x) => { x.q = 1e9; }, 'a tempo there isn’t');
  not((x) => { x.p = 500; }, 'a pickup longer than a measure');
  not((x) => { x.t = { toString: 1 }; }, 'a title that isn’t words');
  not((x) => { x.l = []; }, 'no music');
  not((x) => { x.l = Array(17).fill(x.l[0]); }, 'too many lines');
  not((x) => { x.l[0].r += 'w'; }, 'more rhythm than notes');
  not((x) => { x.l[0].p += 'j'; }, 'more notes than rhythm');
  not((x) => { x.l[0].r = 'q'; x.l[0].p = 'j'; }, 'a measure that isn’t full');
  not((x) => { x.l[0].r = x.l[0].r.replace('(', ''); }, 'half a triplet');
  not((x) => { x.l[0].r = x.l[0].r.replace('q', 'q%'); }, 'a mark there isn’t');
  not((x) => { x.l[1].c = 'toString'; }, 'a clef there isn’t');
  not((x) => { x.l[0].v = 2; }, 'a second voice on nothing');
  not((x) => { x.l[3].v = 2; }, 'a third voice');
  not((x) => { x.l[0].w = 'la la'; }, 'verses that aren’t a list');
  not((x) => { x.h = 'H'; }, 'a chord there isn’t');
  not((x) => { x.h = ',900:D'; }, 'a chord after its measure');
  not((x) => { x.b = 'c'; }, 'a second half with no first');
  not((x) => { x.b = '[[[['; }, 'a measure’s things that aren’t');
  assert.throws(() => fromText('null'));
  // Any other change either isn't a tune, or is one the rest of the editor can take.
  const text = toText(everything());
  let seed = 7, tunes = 0;
  const any = (k) => { seed = (seed * 48271) % 2147483647; return seed % k; };
  for (let k = 0; k < 600; k++) {
    const at = any(text.length), x = text.slice(0, at) + text[any(text.length)] + text.slice(at + 1);
    let tune = null;
    try { tune = fromText(x); } catch { continue; }
    tunes++;
    tune.measures.forEach((M, m) => { for (const ev of [M.ev, ...(M.lines || [])]) assert.equal(ev.reduce((s, e) => s + e.len, 0), T.cap(tune, m), x); });
    assert.match(toXML(tune), /<\/score-partwise>/);
    assert.deepEqual(fromText(toText(tune)), tune, x);
  }
  assert.ok(tunes > 100, `${tunes} of them still a tune`);
});

test('a link is short: a fiddle tune’s fits a small QR code', async () => {
  const tune = T.newTune({ title: 'Angeline the Baker', key: 2 });
  fill(tune, Array(4).fill('D5:24 E5:24 F#5:48 F#5:24 E5:24 D5:48 E5:24 D5:24 B4:48 D5:96').join(' '));
  for (const m of [0, 2, 4, 6]) T.setChord(tune, { m, t: 0 }, m % 4 ? 'G' : 'D');
  const link = await pack(tune);
  assert.ok(link.length < 200, `${link.length} characters`);
});

/* ---- The page ---- */

const at = station();
const mine = (p) => p.evaluate(async () => { const { store } = await import('/notation/store.js'); return (await store('mwm-tunes').all()).map((r) => r.tune); });
const open = async (opts) => { const p = await at.page(opts); await p.goto(at.mock.base + '/notation/'); await p.waitForSelector('.ns[data-drawn]'); return p; };
const saved = (p) => p.waitForFunction(() => /^#[0-9a-f-]{36}$/.test(location.hash));

test('the first visit opens on an empty tune, kept once there’s something in it, and apart from the studio’s', async () => {
  const p = await open();
  assert.equal((await mine(p)).length, 0);
  assert.equal(new URL(p.url()).hash, '');
  await type(p, 'C C G G');
  await saved(p);
  const [tune] = await mine(p);
  assert.deepEqual(music(tune), ['C5:48 C5:48 G4:48 G4:48', ...Array(7).fill('r:192')], 'quarter notes, to begin with');
  // The next visit begins at the list, and a tune opens from it.
  await p.goto(at.mock.base + '/help/');
  await p.goto(at.mock.base + '/notation/');
  await p.click('.tile:not(.new)');
  await p.waitForSelector('.ns[data-drawn]');
  await p.fill('.ns-title', 'Twinkle');
  await p.press('.ns-title', 'Enter');
  await p.click('text=My tunes');
  await p.waitForSelector('.tiles strong:text-is("Twinkle")');
  assert.equal(await p.locator('.tile .mini ellipse').count(), 4);
  // Kyle's list, in the studio on the same device, doesn't have it.
  await p.goto(at.mock.base + '/studio/notation/');
  await p.waitForSelector('button:text-is("New tune")');
  assert.equal(await p.locator('.nt-list li').count(), 0);
  await at.done(p);
});

test('a tune is deleted at once, and Undo brings it back; one from a file is added', async () => {
  const p = await open();
  await type(p, 'E D C');
  await saved(p);
  await p.click('text=My tunes');
  await p.click('.tiles .x');
  await p.waitForSelector('.news:has-text("Deleted Untitled")');
  assert.equal((await mine(p)).length, 0);
  await p.click('.news button');
  await p.waitForSelector('.tile:not(.new)');
  assert.deepEqual((await mine(p)).map((t) => music(t)[0]), ['E5:48 D5:48 C5:48 r:48']);
  const other = T.newTune({ title: 'From a file' });
  fill(other, 'D5:96 A4:96');
  await p.setInputFiles('input[type=file]', { name: 'x.musicxml', mimeType: 'text/xml', buffer: Buffer.from(toXML(other)) });
  await p.waitForSelector('.ns[data-drawn]');
  assert.equal(await p.inputValue('.ns-title'), 'From a file');
  await p.click('text=My tunes');
  await p.waitForSelector('.tile');
  assert.deepEqual(await p.locator('.tile strong').allInnerTexts(), ['New tune', 'New rhythm', 'New score', 'Sight-reading', 'From a file', 'Untitled']);
  await p.setInputFiles('input[type=file]', { name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await p.waitForSelector('.news:has-text("Couldn’t open x.txt")');
  assert.equal((await mine(p)).length, 2);
  await at.done(p);
});

test('only the first tools are out, till More; and the piano has its letters', async () => {
  const p = await open({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true });
  const seen = () => p.locator('.ns-tools button:visible, .ns-set :is(button, select, summary):visible').evaluateAll((l) => l.map((b) => b.dataset.id || b.getAttribute('aria-label') || b.textContent));
  assert.deepEqual(await seen(), ['Key', 'Time signature', 'Sound', 'View', 'len-192', 'len-96', 'len-48', 'len-24', 'len-12', 'dot', 'rest', 'flat', 'natural', 'sharp', 'down', 'up', 'erase', 'undo', 'redo', 'More', 'Play']);
  assert.match(await p.locator('.ns-piano').innerText(), /^G\s+A\s+B\s+C\s+D/);
  // All on one line, with nothing off the side of the page.
  assert.equal(new Set(await p.locator('.ns-tools button:visible').evaluateAll((l) => l.map((b) => Math.round(b.getBoundingClientRect().top)))).size, 1);
  assert.ok(await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth));
  await p.tap('.ns-piano [aria-label="C4"]'); await p.tap('.ns-piano [aria-label="F4 sharp"]');
  await p.click('button:text-is("More")');
  for (const id of ['triplet', 'slur', 'chord', 'lyrics', 'rs', 'Transpose', 'Pickup', 'Staff']) assert.ok((await seen()).includes(id), id);
  assert.ok((await p.locator('.ns-under').boundingBox()).height > 36, 'room to write under the music');
  await saved(p);
  assert.equal(music((await mine(p))[0])[0], 'C4:48 F#4:48 r:96');
  await p.reload();
  await p.waitForSelector('.ns[data-drawn]');
  assert.ok((await seen()).includes('triplet'), 'remembered on this device');
  await at.done(p);
});

test('a shared tune: its link opens it for someone else, who can hear it and make a copy; the site is sent nothing of it', async () => {
  const p = await open({ permissions: ['clipboard-read', 'clipboard-write'] });
  await p.fill('.ns-title', 'Cluck Old Hen');
  await p.press('.ns-title', 'Enter');
  await type(p, 'A G E D 4 E E G _');
  await p.waitForTimeout(600);
  await p.click('button:text-is("Share")');
  await p.waitForSelector('.ns-qr svg');
  await p.click('button:text-is("Copy link")');
  await p.waitForSelector('button:text-is("Copied")');
  const link = await p.evaluate(() => navigator.clipboard.readText()), notes = music((await mine(p))[0]);
  assert.ok(link.startsWith(at.mock.base + '/notation/#t='), link);
  await at.done(p);

  const q = await at.page(), sent = [];
  q.on('request', (r) => sent.push(`${r.url()} ${r.postData() || ''} ${JSON.stringify(r.headers())}`));
  await q.goto(link);
  await q.waitForSelector('.ns-view[data-drawn]');
  assert.equal(await q.locator('h1:visible').innerText(), 'Cluck Old Hen');
  assert.equal(await q.locator('.ns-paper .vf-stavenote').count(), 9, 'its two measures, without the empty ones');
  await q.click('button:text-is("Play")');
  await q.waitForSelector('.ns-now:visible');
  await q.click('button:text-is("Stop")');
  assert.ok(await q.locator('.ns-now').isHidden());
  await q.click('button:text-is("Edit a copy")');
  await q.waitForSelector('.ns-title');
  assert.equal(await q.inputValue('.ns-title'), 'Cluck Old Hen');
  assert.deepEqual((await mine(q)).map(music), [notes.slice(0, 2)]);
  const code = link.split('#t=')[1];
  assert.ok(sent.length > 5 && !sent.some((x) => x.includes(code.slice(0, 20)) || /cluck/i.test(x)), 'nothing in any request');
  // Changing the copy doesn't change the link's.
  await q.goBack();
  await q.waitForSelector('.ns-view[data-drawn]');
  await at.done(q);
});

test('a shared tune plays from the measure that’s pressed, faster or slower, and again and again', async () => {
  const p = await at.page(), tune = T.newTune({ title: 'Round', tempo: 240, time: [2, 4], measures: 3 });
  fill(tune, 'D5:48 E5:48 F#5:48 G5:48 A5:48 r:48');
  await p.goto(`${at.mock.base}/notation/#t=${await pack(tune)}`);
  await p.waitForSelector('.ns-view[data-drawn]');
  const where = () => p.evaluate(() => { const n = document.querySelector('.ns-now'); return n.hidden ? null : n.getBoundingClientRect().x; });
  const box = await p.locator('.ns-paper svg').boundingBox(), heads = await p.locator('.vf-stavenote').evaluateAll((l) => l.map((e) => e.getBoundingClientRect().x));
  await p.mouse.click(heads[2] + 6, box.y + 90);
  await p.waitForSelector('.ns-now:visible');
  assert.ok(await where() > heads[1], 'from the second measure');
  // Slower and slower, and it's still going long after it would have ended.
  for (let k = 0; k < 6; k++) await p.click('[aria-label="Slower"]');
  assert.equal(await p.locator('[aria-label^="Speed:"]').innerText(), '40%');
  assert.ok(await p.locator('[aria-label="Slower"]').isDisabled());
  await p.waitForTimeout(1300);
  assert.equal(await p.locator('.ns-play').innerText(), 'Stop');
  await p.click('[aria-label^="Speed:"]');
  assert.equal(await p.locator('[aria-label^="Speed:"]').innerText(), '100%');
  await p.waitForSelector('.ns-play:text-is("Play")');
  // Again and again, till it's let go.
  await p.click('button:text-is("Loop")');
  await p.keyboard.press('p');
  await p.waitForFunction((x) => { const n = document.querySelector('.ns-now'); window.saw ||= []; if (!n.hidden) { const now = n.getBoundingClientRect().x < x; if (window.saw.at(-1) !== now) window.saw.push(now); } return window.saw.filter(Boolean).length > 2; }, heads[1], { timeout: 15000 });
  await p.click('button:text-is("Loop")');
  await p.waitForSelector('.ns-play:text-is("Play")');
  await at.done(p);
});

test('a link that’s cut short says so, over the visitor’s own tunes', async () => {
  const p = await at.page(), link = await pack(everything());
  await p.goto(`${at.mock.base}/notation/#t=${link.slice(0, -30)}`);
  await p.waitForSelector('.news:has-text("That link can’t be opened")');
  await p.click('.tile.new:has-text("New tune")');
  await p.waitForSelector('.ns[data-drawn]');
  await at.done(p);
});

test('Share in the studio gives the same kind of link, and Send where the device has it', async () => {
  const p = await at.page();
  await p.addInitScript(() => { navigator.share = (x) => { window.shared = x; return Promise.resolve(); }; });
  await p.goto(at.mock.base + '/studio/notation/');
  await p.click('button:text-is("New tune")');
  await p.waitForSelector('.ns[data-drawn]');
  await type(p, 'D F A');
  await settled(p);
  assert.ok(await p.locator('button:text-is("More")').count() === 0 && await p.locator('[data-id="triplet"]').isVisible(), 'all the tools');
  await p.click('button:text-is("Share")');
  await p.click('button:text-is("Send"):enabled');
  const { url } = await p.evaluate(() => window.shared);
  assert.ok(url.startsWith(at.mock.base + '/notation/#t='));
  assert.equal(music(await unpack(url.split('#t=')[1]))[0], 'D5:24 F#5:24 A5:24 r:24 r:96');
  await p.click('.ns-share [aria-label="Close"]');
  await p.waitForSelector('.ns-share', { state: 'detached' });
  await at.done(p);
});
