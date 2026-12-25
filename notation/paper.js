/* The box music is printed from, with its pages as they'll come out: whose part it is, how big, and with a
   QR code that opens it, or not (print.js); or its measures on cards, and what's on their backs
   (cards.js). The print window can save them as a PDF. */
import { stage, pages, print } from './print.js';
import { cards, pieces, ON_A_PAGE } from './cards.js';
import { linkTo, qrCode } from './share.js';
import { NAMES } from './names.js';
import { excerpt, full, beatOf } from './tune.js';
import { pinned } from './tab.js';
import { players, partOf, keyless } from './staves.js';
import { h } from './parts.js';

const SIZES = [['', 'Fewest pages'], [0.55, 'Small'], [0.72, 'Medium'], [1, 'Large'], [1.35, 'Extra large']];
const last = { size: '', many: 8, back: '' };      // what was chosen for the tune before this one

/** Opens it. bars: the first and last measure of what's selected. */
export function paper(tune, bars) {
  const as = { ...last, cards: false, some: false, v: '', coded: false, per: full(tune) / beatOf(tune) < 3 ? 2 : 1 };
  const all = players(tune), toCode = linkTo(tune).then(qrCode).catch(() => null);
  const host = stage(), look = h('div', { class: 'ns-pages' });
  let turn = 0, done = Promise.resolve(), sent = false;

  const pick = (label, name, options) => h('select', { 'aria-label': label, onchange: (e) => { as[name] = e.target.value; if (name in last) last[name] = as[name]; make(); } }, options.map(([k, says]) => h('option', { value: k, selected: String(k) === String(as[name]) }, says)));
  const button = (label, act, more) => h('button', { type: 'button', onclick: act, ...more }, label);
  const kinds = [['Pages', false], ['Cards', true]].map(([label, is]) => [is, button(label, () => { as.cards = is; fill(); make(); })]);
  const codeB = button('QR code', () => { as.coded = !as.coded; fill(); make(); });
  const some = bars && pick('Which measures', 'some', [['', 'All of it'], ['yes', 'What’s selected']]);
  const whose = all.length > 1 && pick('Whose part', 'v', [['', 'Every part'], ...all.map(({ v, name }) => [v, name])]);
  const forPages = [pick('Size', 'size', SIZES), codeB];
  const forCards = [pick('Measures on a card', 'per', [1, 2, 4].map((k) => [k, `${k} measure${k > 1 ? 's' : ''} a card`])), pick('Cards on a page', 'many', Object.keys(ON_A_PAGE).map((k) => [k, `${k} card${k > 1 ? 's' : ''} a page`])),
    pick('Backs', 'back', [['', 'Blank backs'], ...Object.entries(NAMES).filter(([k]) => !keyless(tune) || !['abc', 'solfa'].includes(k)).map(([k, says]) => [k, `Backs: ${says}`])])];
  const goB = button('Print', go, { class: 'primary' });
  const box = h('dialog', { class: 'ns-share ns-printing', 'aria-label': 'Print', onclick: (e) => { if (e.target === box) box.close(); }, onclose: () => { turn++; box.remove(); if (!sent) done.catch(() => {}).then(() => host.remove()); } },
    look, h('div', { class: 'ns-share-by' }, h('span', {}, kinds.map(([, b]) => b)), some, whose, forPages, forCards, goB, button('×', () => box.close(), { class: 'ns-x', 'aria-label': 'Close' })));

  function fill() {
    for (const [is, b] of kinds) b.setAttribute('aria-pressed', as.cards === is);
    for (const x of forPages) x.hidden = as.cards;
    for (const x of forCards) x.hidden = !as.cards;
    codeB.setAttribute('aria-pressed', as.coded);
    toCode.then((code) => { codeB.hidden = as.cards || !code; });
  }
  async function draw() {
    const whole = as.v === '' ? tune : partOf(pinned(tune), Number(as.v)), only = as.some ? bars : undefined;
    if (as.cards) await cards(host, pieces(pinned(whole), Number(as.per), only), Number(as.many), as.back);
    else await pages(host, only ? excerpt(pinned(whole), ...only) : whole, { size: Number(as.size), code: as.coded ? (await toCode)?.cloneNode(true) : null });
  }
  /* One drawing at a time, the last that was asked for. */
  async function make() {
    const me = ++turn;
    look.classList.add('wait');
    await done.catch(() => {});
    if (me !== turn) return;
    done = draw();
    try { await done; } catch (e) { console.error(e); if (me === turn) look.textContent = 'That couldn’t be drawn'; return; }
    if (me !== turn) return;
    look.replaceChildren(...[...host.children].map((page) => page.firstElementChild.cloneNode(true)));
    if (!look.children.length) look.textContent = 'There’s nothing in it yet';
    look.classList.remove('wait');
  }
  async function go() {
    for (let was = null; was !== done;) { was = done; try { await was; } catch { return; } }
    sent = true;
    box.close();
    print(tune.title || 'Tune');
  }
  document.body.append(box);
  box.showModal();
  goB.focus();
  fill();
  make();
}
