/* The box music is printed from, with its pages as they'll come out. For a tune: whose part it is and what
   instrument it's written for (readers.js), or a page for each of them, how big, and with a QR code that opens
   it, or not; or a worksheet, and what there is to fill in on it; or a song sheet, its words with the chords over them, or a chart of
   those (print.js); or its measures on cards, and what's on their backs (cards.js). For several: which of them, in a book (book.js). The print window can save
   what's in it as a PDF. */
import { stage, pages, print, worksheet, blanks, songPages, chartPages } from './print.js';
import { cards, pieces, ON_A_PAGE } from './cards.js';
import { book } from './book.js';
import { linkTo, qrCode } from './share.js';
import { forPlayer } from './link.js';
import { finder } from './search.js';
import { excerpt, full, beatOf } from './tune.js';
import { pinned } from './tab.js';
import { players, staves } from './staves.js';
import { singer, turnLine } from './song.js';
import { chordsIn } from './chords.js';
import { READERS, FAMILIES, PLAYS, movedFor, reading, toPart, toReader } from './readers.js';
import { h, choices, drawn } from './parts.js';

const SIZES = [['', 'Fewest pages'], [0.55, 'Small'], [0.72, 'Medium'], [1, 'Large'], [1.35, 'Extra large']];
const last = { size: '', many: 8, back: '', is: '', chords: 'all', row: '', beats: false };      // what was chosen the time before

const button = (label, act, more) => h('button', { type: 'button', onclick: act, ...more }, label);
const codeOf = (tune) => linkTo(tune).then(qrCode).catch(() => null);

/* The box. draw(host, late) puts what's to be printed in host, and can leave off once late() says there's another to
   draw; name() is what a PDF of it is called; and kids are what there is to choose. Returns { make: draws it again, look: where the pages show }. */
function box(draw, name, ...kids) {
  const host = stage(), look = h('div', { class: 'ns-pages' });
  let turn = 0, done = Promise.resolve(), sent = false;
  /* One drawing at a time, and the last that was asked for. */
  async function make() {
    const me = ++turn;
    look.classList.add('wait');
    await done.catch(() => {});
    if (me !== turn) return;
    done = draw(host, () => me !== turn);
    try { await done; } catch (e) { console.error(e); if (me === turn) look.textContent = 'That couldn’t be drawn'; return; }
    if (me !== turn) return;
    const { scrollTop } = look;
    look.replaceChildren(...[...host.children].map((page) => page.firstElementChild.cloneNode(true)));
    if (!look.children.length) look.textContent = 'There’s nothing in it yet';
    look.scrollTop = scrollTop;
    look.classList.remove('wait');
  }
  async function go() {
    for (let was = null; was !== done;) { was = done; try { await was; } catch { return; } }
    if (!host.children.length) return;
    sent = true;
    el.close();
    print(name());
  }
  const goB = button('Print', go, { class: 'primary' });
  const el = h('dialog', { class: 'ns-share ns-printing', 'aria-label': 'Print', onclick: (e) => { if (e.target === el) el.close(); }, onclose: () => { turn++; el.remove(); if (!sent) done.catch(() => {}).then(() => host.remove()); } },
    look, h('div', { class: 'ns-share-by' }, ...kids, goB, button('×', () => el.close(), { class: 'ns-x', 'aria-label': 'Close' })));
  document.body.append(el);
  el.showModal();
  goB.focus();
  make();
  return { make, look };
}
/* Each of these once. */
const unlike = (list) => [...new Map(list.map((x) => [JSON.stringify(x.measures), x])).values()];
/* A list to choose from, for one of the things in as; put() once it's chosen, set(value) if that isn't all there is to it. */
const pick = (as, put) => (label, name, options, set = (value) => { as[name] = value; if (name in last) last[name] = value; }) => h('select', { 'aria-label': label, onchange: (e) => { set(e.target.value); put(); } }, choices(options, as[name]));

/* Everyone in a band, or in an orchestra's strings: a page for each of them. */
const SETS = { band: [...FAMILIES.Woodwinds, ...FAMILIES.Brass], strings: FAMILIES.Strings };

/** Prints a tune. bars: the first and last measure of what's selected; who: whose part, and written for whom, to begin
    with ({ v, is }, look.js), or song: its song sheet, or chart: its chord chart. turn(b, own) starts a line of a song's words where one is pressed (song.js's
    turnLine), in the tune. more(): makes another one like it (sight.js), so there can be several, each with its number. */
export function paper(tune, bars, { v = '', is = '', song = false, chart = false, beats = last.beats } = {}, turn = (b, own) => turnLine(tune, b, own), more = null) {
  const who = { v, is: Object.hasOwn(READERS, is) ? is : '' }, as = { ...last, beats, kind: song ? 'Song sheet' : chart ? 'Chord chart' : 'Pages', some: '', copies: 1, coded: false, answers: false, per: full(tune) / beatOf(tune) < 3 ? 2 : 1 }, there = blanks(tune);
  if (!there[as.is]) as.is = tune.names || staves(tune).find((s) => s.holes)?.holes || Object.keys(there)[0];
  const all = players(tune), link = linkTo(tune), toCode = link.then(qrCode).catch(() => null), choose = pick(as, () => it.make());
  const kinds = ['Pages', singer(tune) !== null && 'Song sheet', chordsIn(tune).length && 'Chord chart', 'Worksheet', 'Cards'].filter(Boolean).map((kind) => [kind, button(kind, () => { as.kind = kind; fill(); it.make(); })]);
  const [codeB, answersB, beatsB] = [['QR code', 'coded'], ['Answers', 'answers'], ['Beats', 'beats']].map(([label, k]) => button(label, () => { as[k] = !as[k]; fill(); it.make(); }));
  const some = bars && choose('Which measures', 'some', [['', 'All of it'], ['yes', 'What’s selected']]);
  // How many of them, when there are more like it to be had: they're numbered, under one title, or with a worksheet for each.
  const set = [tune], copiesS = more && choose('How many', 'copies', [[1, 'Only this one'], ...[2, 4, 6, 8, 10, 20, 30].map((n) => [n, `${n} different ones`])]);
  const copies = () => {
    while (set.length < as.copies) set.push(more());
    return as.copies > 1 ? set.slice(0, as.copies).map((t, k) => { const out = structuredClone(t); if (k && as.kind === 'Pages') out.title = ''; out.measures[0].sec = String(k + 1); return out; }) : [tune];
  };
  const chooseWho = pick(who, () => { fill(); it.make(); });
  const whose = all.length > 1 && chooseWho('Whose part', 'v', [['', 'Every part'], ['each', 'A page for each part'], ...all.map(({ v, name }) => [v, name])], (to) => toPart(tune, who, to === '' || to === 'each' ? to : Number(to)));
  const forS = chooseWho('Written for', 'is', [['', 'As written'], ['A page for each', [['band', 'Every band instrument'], ['strings', 'Every string instrument']]], ...PLAYS], (to) => toReader(tune, who, to));
  /* Each part that's printed, as somebody reads it. */
  const each = () => (who.v === 'each' ? all.map(({ v }) => ({ v, is: movedFor(tune, v) })) : (SETS[who.is] || [who.is]).map((is) => ({ v: who.v, is })));
  const sizeS = choose('Size', 'size', SIZES), isS = choose('What to fill in', 'is', Object.entries(there).map(([k, says]) => [k, `Fill in: ${says}`]));
  const rowS = choose('Measures in a row', 'row', [['', 'Rows that fit best'], ...[3, 4, 5, 6, 8].map((k) => [k, `${k} measures in a row`])]);
  const chordS = choose('Chords', 'chords', [['all', 'Chords on every verse'], ['first', 'Chords on the first verse'], ['none', 'Just the words']]);
  const forCards = [choose('Measures on a card', 'per', [1, 2, 4].map((k) => [k, `${k} measure${k > 1 ? 's' : ''} a card`])), choose('Cards on a page', 'many', Object.keys(ON_A_PAGE).map((k) => [k, `${k} card${k > 1 ? 's' : ''} a page`])),
    choose('Backs', 'back', [['', 'Blank backs'], ...Object.entries(there).filter(([k]) => k !== 'notes').map(([k, says]) => [k, `Backs: ${says}`])])];
  function fill() {
    const { kind } = as, sung = kind === 'Song sheet', chart = kind === 'Chord chart';
    for (const [is, b] of kinds) b.setAttribute('aria-pressed', kind === is);
    // Drums are nobody else's to read, and each part is for its own player.
    forS.hidden = sung || who.v === 'each' || staves(tune).every((s) => s.struck || (who.v !== '' && s.v !== who.v));
    forS.value = who.is;
    if (whose) { whose.value = who.v; whose.hidden = sung || chart; }
    rowS.hidden = beatsB.hidden = !chart;
    beatsB.setAttribute('aria-pressed', as.beats);
    chordS.hidden = !sung || !tune.measures.some((M) => M.chords.length);
    sizeS.hidden = kind === 'Cards';
    isS.hidden = answersB.hidden = kind !== 'Worksheet';
    for (const x of forCards) x.hidden = kind !== 'Cards';
    codeB.setAttribute('aria-pressed', as.coded);
    answersB.setAttribute('aria-pressed', as.answers);
    codeB.hidden = kind !== 'Pages' && !sung && !chart;
    toCode.then((code) => { if (!code) codeB.hidden = true; });
  }
  let named = '';
  async function draw(host, late) {
    const made = [], list = each(), only = as.some ? bars : undefined, size = Number(as.size);
    if (as.kind === 'Song sheet') {
      named = '';
      await songPages(host, only ? excerpt(tune, ...only) : tune, { size, chords: as.chords, code: as.coded ? await link.then((to) => qrCode(`${to}${forPlayer({ v: '', is: '', song: true })}`)).catch(() => null) : null });
      // What a press on each word does.
      host.querySelectorAll('[data-of]').forEach((word, k) => { if (k) word.append(drawn('title', {}, word.parentNode.querySelector('[data-of]') === word ? 'Join the line before' : 'Start a line here')); });
      return;
    }
    if (as.kind === 'Chord chart') {
      // The chords are everybody's, but not all of them read them in the same key.
      const put = [], ways = list.filter((x, k) => list.findIndex((y) => y.is === x.is) === k);
      for (const { is } of ways) {
        const code = as.coded ? await link.then((to) => qrCode(`${to}${forPlayer({ v: '', is, chart: true })}`)).catch(() => null) : null, its = reading(tune, { v: '', is });
        named = ways.length === 1 && its.part ? its.name : '';
        await chartPages(host, only ? excerpt(its, ...only) : its, { size, code, per: Number(as.row) || undefined, beats: as.beats });
        put.push(...host.children);
        if (late()) return;
      }
      host.replaceChildren(...put);
      return;
    }
    for (const one of list) {
      const all = copies().map((t) => (one.v === '' && !one.is ? t : reading(pinned(t), one))), [whole] = all;
      const codeOn = (to) => (as.coded ? to.then((text) => qrCode(text + forPlayer(one))).catch(() => null) : null);
      named = list.length === 1 && whole.part ? whole.name : '';
      if (as.kind === 'Cards') await cards(host, unlike(all.flatMap((t) => pieces(pinned(t), Number(as.per), all[1] ? undefined : only))), Number(as.many), as.back);
      else if (as.kind === 'Pages' && all[1]) {
        const list = [];
        for (const [id, t] of all.entries()) list.push({ id, tune: t, code: await codeOn(linkTo(set[id])) });
        await book(host, list, { size, tempo: false });
      } else for (const t of all) {
        if (t !== whole) made.push(...host.children);
        const piece = only && !all[1] ? excerpt(pinned(t), ...only) : t;
        if (as.kind === 'Worksheet') await worksheet(host, piece, { is: as.is, answers: as.answers, size }); else await pages(host, piece, { size, code: await codeOn(link) });
        if (late()) return;
      }
      if (late()) return;
      made.push(...host.children);
    }
    host.replaceChildren(...made);
  }
  fill();
  const it = box(draw, () => [tune.title || 'Tune', named].filter(Boolean).join(', '), h('span', {}, kinds.map(([, b]) => b)), copiesS, some, whose, forS, isS, rowS, sizeS, chordS, beatsB, answersB, codeB, forCards);
  // A line of the words starts where he says: at the word he presses, or not at the one it does. That goes for every verse, till he presses
  // the same note's word in another: that one's different, then.
  const pressed = new Map();
  it.look.addEventListener('click', (e) => {
    const { of, row } = e.target.dataset || {};
    if (of === undefined) return;
    const [m, i] = of.split(' ').map(Number), b = { of: `${m + (as.some ? bars[0] : 0)} ${i}`, row: Number(row) };
    turn(b, (pressed.get(b.of) ?? b.row) !== b.row);
    pressed.set(b.of, b.row);
    it.make();
  });
}

const FEW = 8;                             // a list no longer than this needs no box to look through it
/** Prints some of these tunes as a book: list is the records there are (store.js). They're in the order
    they're chosen in, or from A to Z when all of them are at once. */
export function paperBook(list) {
  const as = { ...last, coded: false, each: false, contents: true }, made = new Map(), codes = new Map(), chosen = [];
  const again = () => { fill(); it.make(); };
  const called = (r) => r.tune.title || 'Untitled', sorted = [...list].sort((a, b) => called(a).localeCompare(called(b), undefined, { numeric: true, sensitivity: 'base' }));
  let wait = 0;
  const title = h('input', { type: 'text', placeholder: 'Title', 'aria-label': 'Title of the book', maxLength: 120, oninput: () => { clearTimeout(wait); wait = setTimeout(() => it.make(), 250); } });
  const find = h('input', { type: 'search', placeholder: 'Find a tune', 'aria-label': 'Find a tune', hidden: list.length <= FEW, autocomplete: 'off', oninput: () => fill() });
  const rows = sorted.map((r) => {
    const at = h('span'), tick = h('input', { type: 'checkbox', onchange: () => { if (tick.checked) chosen.push(r); else chosen.splice(chosen.indexOf(r), 1); again(); } });
    return { r, at, tick, el: h('li', {}, h('label', {}, tick, at, h('strong', {}, called(r)), r.tune.composer && h('small', {}, r.tune.composer))) };
  });
  const allB = button('All', () => {
    const shown = rows.filter((x) => !x.el.hidden).map((x) => x.r), more = shown.filter((r) => !chosen.includes(r));
    if (more.length) chosen.push(...more); else for (const r of shown) chosen.splice(chosen.indexOf(r), 1);
    again();
  });
  const toggles = [['contents', 'Contents'], ['each', 'A page each'], ['coded', 'QR codes']].map(([k, label]) => [k, button(label, () => { as[k] = !as[k]; again(); })]);
  function fill() {
    const found = finder(find.value);
    for (const { r, at, tick, el } of rows) {
      const k = chosen.indexOf(r);
      el.hidden = !found(r.tune);
      tick.checked = k >= 0;
      at.textContent = k < 0 ? '' : k + 1;
    }
    for (const [k, b] of toggles) b.setAttribute('aria-pressed', as[k]);
  }
  async function draw(host) {
    const some = [];
    for (const { id, tune } of [...chosen]) {
      if (as.coded && !codes.has(id)) codes.set(id, await codeOf(tune));
      some.push({ id, tune, code: as.coded ? codes.get(id) : null });
    }
    await book(host, some, { title: title.value.trim(), contents: as.contents, each: as.each, size: Number(as.size), made });
  }
  const it = box(draw, () => title.value.trim() || 'Tunes', title, h('div', { class: 'ns-tunes' }, h('span', {}, find, allB), h('ul', {}, rows.map((x) => x.el))), pick(as, () => it.make())('Size', 'size', SIZES), h('span', {}, toggles.map(([, b]) => b)));
  fill();
  title.focus();
}
