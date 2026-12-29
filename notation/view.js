/* A tune someone shared: its music to read, with names under the notes or not, for whatever they play
   (readers.js), hear at any speed with any of it turned down, and print; and a copy of it to make one's own. If it's sung there are its
   words, too, every verse of them with the chords over them (songsheet.js), and each is lit as it's sung; and if it has chords, there's a chart of
   them (grid.js), and those are. A tap on a measure, or a word, plays from there; or with Loop on, plays that measure or that line of the words again and again, and
   as many more as its handles are pulled over (dragging a mouse over some does it at once). There can be an instrument under it to play along on (along.js). On the big screen (big.js) it's as big as fits, the arrows or a
   clicker turn its pages, and measures can be covered up (cover.js). */
import { sheet } from './draw.js';
import * as sound from './play.js';
import { paper as toPaper } from './paper.js';
import { mixer, controls } from './mix.js';
import { shareSound } from './share.js';
import { looks, SIZES } from './look.js';
import { covers } from './cover.js';
import { playAlong } from './along.js';
import { READERS, reading, dressed, picks } from './readers.js';
import { chordRow } from './shapes.js';
import { singer, song, turnLine } from './song.js';
import { songOn, biggest } from './songsheet.js';
import { gridOn, biggest as biggestChart } from './grid.js';
import { chordsIn } from './chords.js';
import { about, foundOn } from './found.js';
import { staves } from './staves.js';
import { line, perLine } from './tune.js';
import { h, letGoOf, menus, recall, remember, voices } from './parts.js';

/* What turns a page of the big screen, clickers among them; and the size that's easy to read across a room, and the least
   that can be read there at all. */
const TURNS = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }, EASY = SIZES.indexOf(1.5), LEAST = SIZES.indexOf(1.15);

/* Who it's by, and who wrote the words and arranged it. */
const byWhom = (tune) => [tune.composer, tune.lyricist && `Words by ${tune.lyricist}`, tune.arranger && `Arr. ${tune.arranger}`].filter(Boolean).join(' · ');

/** The tune on host. lead: what the page puts first; edit(): when they want a copy to change; from: whose part they
    read and what for (readers.js), and what they play along on, as the address says it; chose(as): when they've picked another; present(tune, as): shows
    it on the big screen. On that, there's only close(): when they're done, and host is what scrolls. step: it's part of a lesson
    (courses/steps.js), which says what it is, so there's only the music and what plays it. another: there are more where it came from
    (sight.js, which says what's in this). Returns { ready, destroy }. */
export function view(host, tune, { lead = [], edit, from, chose = () => {}, present, close, step, another }) {
  let page = null, playing = null, starting = false, gone = false, here = 0;
  // Theirs to turn up and down, and to see another way; the tune, and a copy to edit, stay as they came.
  const mine = structuredClone(tune), sings = singer(mine) !== null, chorded = chordsIn(mine).length > 0;
  /* The words, or the chart, as they last had them. */
  const lately = { song: () => ({ song: true, plain: recall('notation-plain') === 'true' }), chart: () => ({ chart: true, beats: recall('notation-beats') === 'true' }) };
  const as = { ...picks(mine, from), ...(sings && from.song ? lately.song() : chorded && from.chart ? lately.chart() : {}) }, kind = () => (as.song ? 'words' : as.chart ? 'chart' : 'music');
  let shown = mine;             // what's on the page: all of that, or somebody's part of it
  let sung = as.song ? song(mine) : null;             // or its words, and it written out as they're sung, which is what plays then
  const played = () => sung?.tune || mine;

  const button = (label, act, more = {}) => h('button', { type: 'button', onclick: act, ...more }, label);
  const playB = button('Play', () => (playing ? halt() : start(along.waits?.m ?? bars()?.[0] ?? 0)), { class: 'primary ns-play' });
  let loops = null;             // what's looped, [first, last], when it isn't all of it: measures, lines of the words, or boxes of the chart
  /* What that is to play. */
  const bars = () => loops && (page.stretch ? page.stretch(...loops) : loops);
  const { how, rate, loop, quicker, clicks } = controls((x) => {
    playing?.set(x);
    // Let go, it goes on from there to the end.
    if (x.again !== undefined && loops) { loops = null; mark(); if (playing) start(here); else along.rest(null); }
  });
  const status = h('p', { class: 'ns-status', role: 'status' }), say = (text) => { status.textContent = text; clearTimeout(say.t); say.t = setTimeout(() => { status.textContent = ''; }, 3500); };
  /* What they play along on, and what the address says of that and of what they read. */
  const along = playAlong({ from: from.on, wait: from.wait, say, at: (place) => still(place), sized() { chose(seen(), mine); if (close) draw(); } }), seen = () => ({ ...as, on: along.is });
  /* What it sounds like has changed. */
  const mixed = () => { if (sung) Object.assign(sung.tune, { ...mine, measures: sung.tune.measures }); playing?.mix(); };
  const mix = mixer(mine, (fn, more, looks) => { fn(); mixed(); if (!more) along.fit(played(), as); if (looks) { draw(); if (playing) start(0); } });
  const soundM = h('details', { class: 'ns-menu' }, h('summary', {}, 'Sound'), h('div', { class: 'ns-sound' }, mix.el, h('div', { class: 'ns-how' }, quicker, clicks, !close && button('Save as MP3', () => { soundM.open = false; shareSound(played(), bars() || undefined, how); }))));
  // On the big screen, as big as fits until they pick another size.
  let fits = !!close;
  const look = looks(mine, (fn) => { fn(); look.fill(); mix.fill(); if (sung) sung.parts = song(mine).parts; mixed(); along.fit(played(), as); chose(seen(), mine); draw(); }, () => { fits = false; draw(); }, null, as, close && (() => { fits = true; draw(); }));
  const viewM = h('details', { class: 'ns-menu' }, h('summary', {}, 'View'), look.el);
  const what = another?.menu(mine, swap), whatM = what && h('details', { class: 'ns-menu' }, h('summary', {}, 'What’s in it'), what.el);
  const anotherB = another && button('Another', () => swap(another.next(mine)), { class: 'primary ns-another', title: 'N' });
  const chords = chordRow(mine);
  const who = h('p', { class: 'ns-by', hidden: true });

  const [paper, lyrics, grid] = ['', 'ns-words', 'ns-chart'].map((is) => h('div', { class: `ns-paper ${is}`, hidden: true })), papers = { music: paper, words: lyrics, chart: grid }, on = () => papers[kind()], now = h('div', { class: 'ns-now', hidden: true }), others = voices(), marks = h('div', { class: 'ns-marks' }), finds = h('div', { class: 'ns-marks ns-found' });
  const grips = ['Start of the loop', 'End of the loop'].map((label) => h('button', { type: 'button', class: 'ns-grip', 'aria-label': label, hidden: true }));
  const title = h('h1', {}, tune.title || (close ? '' : 'Untitled'), tune.subtitle && h('small', {}, tune.subtitle)), cover = close && covers(() => (kind() === 'music' ? shown.measures : page?.tiles || []).length, title, () => (as.song ? page.lines() : null));
  const under = tune.below && h('p', { class: 'ns-under' }, tune.below), printB = button('Print', () => { const its = dressed(mine, as); toPaper(its, (!as.song && bars()) || undefined, as, (b, own) => { for (const one of new Set([its, mine])) turnLine(one, b, own); if (as.song) sing(); }, another && (() => dressed(another.like(mine), as))); });
  // The music, or its words, or the chart of its chords.
  const wordsB = sings && button('Words', () => turn('song')), chartB = chorded && button('Chart', () => turn('chart'), { title: 'Its chords, a box for each measure' });
  const said = () => { for (const [b, is] of [[wordsB, as.song], [chartB, as.chart]]) if (b) b.setAttribute('aria-pressed', !!is); };
  function turn(is) {
    loops = null;
    halt();
    const back = as[is];
    delete as.song;
    delete as.chart;
    if (!back) Object.assign(as, lately[is]());
    said();
    cover?.none();
    chose(seen(), mine);
    look.fill();
    sing();
    along.rest(null);
  }
  said();
  const area = h('div', { class: 'ns-sheet' }, finds, marks, now, others, paper, lyrics, grid, cover?.el, under, !close && tune.rights && h('p', { class: 'ns-rights' }, tune.rights), grips);
  const foot = h('div', { class: 'ns-foot' }, status, along.el, h('div', { class: 'ns-tools', role: 'toolbar', 'aria-label': 'Playing' }, anotherB, playB, rate, loop, whatM, soundM, viewM, wordsB, chartB, along.button, step && printB, cover?.tools));
  const head = h('div', { class: 'ns-head' }, step ? who : [lead, title, (byWhom(tune) || tune.found) && h('p', { class: 'ns-by' }, tune.found && !close ? about(tune) : byWhom(tune)), who,
    close ? button('×', () => close(), { class: 'ns-x', 'aria-label': 'Close' }) : [button('Edit a copy', edit), printB, another && button('Share', () => another.share(mine, seen())), button('Present', big, { class: 'ns-presents' })]].flat());
  const root = h('div', { class: `ns ns-view${close ? ' ns-big' : step ? ' ns-step' : ''}` }, head, chords.el, area, foot);
  host.append(root);
  along.fit(played(), as);

  const opens = [whatM, soundM, viewM].filter(Boolean), shutMenus = menus(root, opens, opens);
  letGoOf(root);

  function big() {
    halt();
    along.shut();
    // The one that's on it when it's closed is here then, too.
    const was = another?.on;
    present(mine, seen(), another, () => { if (another?.on !== was) swap(another.now(mine)); });
  }
  /* Another tune in its place, seen and heard just as this one is. */
  function swap(next) {
    if (!next) return;
    halt();
    loops = null;
    for (const k of Object.keys(mine)) delete mine[k];
    Object.assign(mine, next);
    title.textContent = mine.title;
    cover?.none();
    along.fit(mine, as);
    if (along.waits) along.to({ m: 0 });
    for (const x of [what, look, mix]) x.fill();
    chose(seen(), mine);
    if (close) host.scrollTop = 0; else scrollBy(0, Math.min(0, area.getBoundingClientRect().top - 10));
    draw();
  }

  function halt() { playing?.stop(); playing = null; for (const x of [now, ...others]) x.hidden = true; chords.light(null); cover?.rest(); playB.textContent = 'Play'; along.rest(bars()); }
  async function start(from) {
    if (starting) return;
    starting = true;
    halt();
    playB.textContent = 'Stop';
    try {
      playing = await sound.play(played(), from, { bars: bars(), at: show, chord: (name) => { if (!gone) chords.light(name); }, done: halt, ...how });
      if (gone) halt();
    } finally { starting = false; }
  }
  /* The band goes along with the music, one for each voice of a round, and the page turns to keep the next line in
     sight, of the first that's still singing. */
  function show(q) {
    // A round's voices are all on the same chords.
    const el = q.voice ? others[q.voice - 1] : now, k = !gone && !q.over && !(as.chart && q.voice) && page?.moment(shown, q, q.voice !== undefined);
    if (!q.voice && !q.over) { here = as.song ? { m: q.m, at: q.at } : q.m; cover?.reach(as.song ? page?.wordAt(q) : as.chart ? page?.boxAt(q.m) : q.m); }
    if (!gone) along.show(q);
    // One player's part can have nothing new then, and there can be no other voices of a round in it.
    if (!k && !q.over && page) return;
    el.hidden = !k || (q.voice > 0 && !shown.round);
    if (!el.hidden) bandOn(el, k);
  }
  function bandOn(el, k) {
    const [x, x2] = k.line ? [k.x - 0.14 * k.sp, k.x2 + 0.14 * k.sp] : [k.x - 1.3 * k.sp, k.x + 1.3 * k.sp];
    Object.assign(el.style, { left: `${x}px`, top: `${k.top}px`, width: `${x2 - x}px`, height: `${k.bottom - k.top}px` });
    if (el !== [now, ...others].find((x) => !x.hidden)) return;
    // Of a word, it's its line that's kept in sight.
    const r = el.getBoundingClientRect(), { top, bottom } = k.line ? { top: r.top + k.line.top - k.top, bottom: r.top + k.line.bottom - k.top } : r;
    if (2 * bottom - top > foot.getBoundingClientRect().top || top < 10) (close ? host : window).scrollBy({ top: top - (k.line ? 14 : 60), behavior: 'smooth' });
  }
  /* It isn't playing, but waits for them there, if it does. */
  function still(place) {
    if (playing || starting || gone) return;
    const k = place && page?.moment(shown, place);
    now.hidden = !k;
    if (k) bandOn(now, k);
  }

  /* What's looped, a box on each line of music it's on, down all of its staves, with a handle at each end. */
  function mark() {
    const [a, b] = loops || [], all = staves(shown), round = (v) => page.around(line(shown, v), { m: a, i: 0 }, { m: b, i: line(shown, v).measures[b].ev.length - 1 });
    let list = [];
    if (loops && page) if (page.stretch) list = page.around(a, b); else { const low = round(all.at(-1).v); list = round(all[0].v).map((x, k) => ({ ...x, bottom: low[k].bottom })); }
    marks.replaceChildren(...list.map((x) => { const el = h('div'); Object.assign(el.style, { left: `${x.x}px`, top: `${x.top}px`, width: `${x.x2 - x.x}px`, height: `${x.bottom - x.top}px` }); return el; }));
    grips.forEach((g, k) => { g.hidden = !list.length; if (list.length) { const x = list.at(-k); Object.assign(g.style, { left: `${k ? x.x2 : x.x}px`, top: `${k ? x.bottom : x.top}px` }); } });
  }
  const spot = (e) => { const r = on().getBoundingClientRect(); return page?.hit(e.clientX - r.left, e.clientY - r.top, shown); }, over = (e) => { const x = spot(e); return x?.k ?? x?.m; };
  const last = () => (page.stretch ? page.many : mine.measures.length) - 1;
  /* Loops these measures, or lines of the words, or boxes, playing them if go. */
  function round(a, b, go) {
    if (!how.again) loop.click();
    loops = [a, b];
    mark();
    if (go) start(bars()[0]); else if (!playing) along.rest(bars());
  }
  /* A handle that's being pulled, or the mouse over some of them: { m (where the other end is), from (where the mouse was) }. */
  let pull = null, pulled = false;
  area.addEventListener('pointerdown', (e) => {
    const end = grips.indexOf(e.target);
    pulled = false;
    if (end >= 0) { pull = { m: loops[1 - end], on: !!playing }; e.preventDefault(); } else if (e.pointerType === 'mouse' && !e.button && !e.target.closest('.ns-under')) pull = { m: over(e), from: e, on: true };
    if (pull?.m === undefined) { pull = null; return; }
    area.setPointerCapture(e.pointerId);
  });
  area.addEventListener('pointermove', (e) => {
    const m = pull && over(e);
    if (m === undefined || m === null || (pull.from && !pulled && (m === pull.m || Math.hypot(e.clientX - pull.from.clientX, e.clientY - pull.from.clientY) < 8))) return;
    pulled = true;
    round(Math.min(m, pull.m), Math.max(m, pull.m));
  });
  for (const is of ['pointerup', 'pointercancel']) area.addEventListener(is, () => { if (pull && pulled && pull.on) start(bars()[0]); pull = null; });
  area.addEventListener('click', (e) => {
    if (pulled || e.target.closest('.ns-under, .ns-grip')) return;
    const at = spot(e), k = over(e);
    if (!at) return;
    if (cover?.on) { cover.tap(as.song ? at.w : k); return; }
    // With Loop on: that one; or what's looped goes there, as long as it was.
    if (how.again && !(loops && k >= loops[0] && k <= loops[1])) round(k, Math.min(last(), k + (loops ? loops[1] - loops[0] : 0)), true);
    else if (along.waits) along.to(as.song ? at : { m: at.m });
    else start(as.song ? { m: at.m, at: at.at } : at.m);
  });
  /* A handle by the keyboard: the arrows take it one along. */
  grips.forEach((g, end) => g.addEventListener('keydown', (e) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key], to = by && loops[end] + by;
    if (!by || to < (end ? loops[0] : 0) || to > (end ? last() : loops[1])) return;
    e.preventDefault();
    round(end ? loops[0] : to, end ? to : loops[1], !!playing);
  }));
  function keys(e) {
    if (!close && document.querySelector('.ns-stage')) return;
    if (e.key === 'Escape') { if (!shutMenus()) { if (close && !playing) close(); else halt(); } return; }
    // A button or link they tabbed to keeps Space.
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, select') || document.querySelector('dialog[open]')) return;
    if (close && TURNS[e.key] && !e.target.closest?.('.ns-grip')) { e.preventDefault(); go(TURNS[e.key]); return; }
    if (another && /^n$/i.test(e.key)) { if (!e.repeat) anotherB.click(); return; }
    // F is the big screen's own.
    if (!close && /^[a-g]$/i.test(e.key)) { if (!e.repeat && along.key('CDEFGAB'.indexOf(e.key.toUpperCase()))) e.preventDefault(); return; }
    if (!(/^p$/i.test(e.key) || (e.key === ' ' && !e.target.closest?.('button, a, summary')))) return;
    e.preventDefault();
    playB.click();
  }
  document.addEventListener('keydown', keys);

  /* On the big screen: how far down it each line of the music is, and what's under it, when it's not scrolled at all; and
     how much of it there's room for over the buttons. */
  const below = () => kind() === 'music' && under, lines = (its, list = page.systems(its)) => { const at = on().getBoundingClientRect().top + host.scrollTop; return list.map((x) => ({ ...x, top: at + x.top, bottom: at + x.bottom })); };
  const words = () => { const r = under.getBoundingClientRect(); return { top: r.top + host.scrollTop, bottom: r.bottom + host.scrollTop }; };
  const room = () => foot.getBoundingClientRect().top;
  /* The next measure that's covered, or the next page; or back. After the last page there can be another one. */
  function go(by) {
    if (!page) return;
    const all = lines(shown), m = cover.on ? (by > 0 ? cover.next() : cover.back()) : undefined, on = m !== undefined && all.find((x) => x.to >= m), tall = room(), end = host.scrollHeight - host.clientHeight;
    if (on && on.top >= host.scrollTop && on.bottom <= host.scrollTop + tall) return;
    // A page starts with the first line that isn't whole on the one before; words can go on over a few.
    const pages = [0], whole = page.whole ? lines(shown, page.whole(tall - 16)) : all;
    for (const { top, bottom } of below() ? [...whole, words()] : whole) {
      if (bottom - pages.at(-1) > tall) pages.push(top - 16);
      while (bottom - pages.at(-1) > tall) pages.push(pages.at(-1) + 0.8 * tall);
    }
    const now = pages.findLastIndex((y) => Math.min(y, end) <= host.scrollTop + 2), its = on ? pages.findLastIndex((y) => y <= on.top) : now + by;
    if (another && (its < 0 || its >= pages.length)) { swap(by > 0 ? another.next(mine) : another.back(mine)); return; }
    host.scrollTop = pages[Math.max(0, Math.min(pages.length - 1, its))];
  }

  let width = 0, busy = false, again = false, cols = 1, per;      // cols: how many columns the words are in; per: how many boxes are in a row of the chart, when that's not as usual
  async function put(next, size) {
    // Shapes are for the chords in the tune's own key.
    chords.fill(kind() === 'music' ? size : Math.min(1.5, size), !as.song && Object.hasOwn(READERS, as.is));
    if (under) under.hidden = kind() !== 'music';
    root.classList.toggle('ns-sung', kind() !== 'music');
    if (as.song) page.draw(sung, size, { chords: !as.plain, cols }); else if (as.chart) page.draw(next, size, { per, beats: as.beats }); else await page.draw(next, size, close && perLine(next));
  }
  /* How much room there is for it under what's over it, on the big screen. */
  const roomFor = (el) => ({ width: el.clientWidth - 24, height: room() - 26 - el.getBoundingClientRect().top - host.scrollTop }), least = (least, part) => Math.max(least, part * Math.min(host.clientHeight, host.clientWidth));
  /* The words, as big as fits with all of them on the screen, or else a verse at a time. */
  function fitWords() {
    head.style.marginBottom = '';
    // The chords' shapes over them are as big as they are, about.
    for (let turn = 0, size = look.size; turn < 2; turn++) {
      chords.fill(Math.min(1.5, size));
      ({ size, cols } = biggest(sung, { ...roomFor(lyrics), chords: !as.plain, least: least(26, 0.042) }));
      look.size = size;
    }
    cols ||= 1;
    put(shown, look.size);
    look.fill();
  }
  /* And the chart, or else four rows of it. */
  function fitChart(next) {
    head.style.marginBottom = '';
    for (let turn = 0, size = look.size; turn < 2; turn++) {
      chords.fill(Math.min(1.5, size), Object.hasOwn(READERS, as.is));
      ({ size, per } = biggestChart(next, { ...roomFor(grid), beats: as.beats, least: least(28, 0.05) }));
      look.size = size;
    }
    put(next, look.size);
    look.fill();
  }
  /* As big as it goes and still has all of it on the screen, words and all; or if that isn't easy to read, all of the
     music, with a full line of it on two if need be. When there's too much of it for that there are pages to turn, with two
     lines of it on each, or at least one whole one. */
  async function fit(next) {
    const tried = [], ok = (x) => x.bottom < room() - 10;
    let last = -1, k = EASY;
    async function at(it) {
      if (tried[it]) return tried[it];
      await put(next, SIZES[it]);
      last = it;
      return (tried[it] = { cut: page.cut, all: lines(next), below: under && words() });
    }
    head.style.marginBottom = paper.style.height = '';
    for (const [least, fits, most = SIZES.length] of [
      [EASY, (x) => !x.cut && ok(x.below || x.all.at(-1))], [EASY, (x) => !x.cut && ok(x.all.at(-1))], [EASY, (x) => ok(x.all.at(-1))],
      [LEAST, (x) => !x.cut && ok(x.all[1] || x.all[0])], [0, (x) => ok(x.all[0]), EASY + 1],
    ]) {
      if (!fits(await at(least))) continue;
      k = least;
      for (let over = most; over - k > 1;) { const it = (k + over) >> 1; if (fits(await at(it))) k = it; else over = it; }
      break;
    }
    if (last !== k) await put(next, SIZES[k]);
    look.size = SIZES[k];
    look.fill();
  }
  /* On the big screen a line of the words that isn't whole over the buttons isn't there yet. */
  const upTo = () => { if (as.song) page?.upTo?.(room() - on().getBoundingClientRect().top); };
  if (close) host.addEventListener('scroll', upTo, { passive: true });
  /* And there's nothing past the last of it to scroll to, and what doesn't fill it isn't all up at the top. */
  function settle() {
    head.style.marginBottom = '';
    const all = page.whole ? page.whole(room() - 16) : page.systems(shown), last = all.at(-1).bottom + 10;
    on().style.height = `${last}px`;
    // The last page of the words, or of a chart, begins with its own first line.
    if (page.whole && lines(shown).at(-1).bottom > room()) {
      const tall = room() - 16, pages = lines(shown, all);
      let from = pages[0].top;
      for (const { top, bottom } of pages) if (bottom - from > tall) from = top;
      on().style.height = `${from - lines(shown, [{ top: 0, bottom: 0 }])[0].top + tall}px`;
    }
    head.style.marginBottom = `${Math.max(0, 0.4 * (room() - 10 - (below() ? words() : lines(shown).at(-1)).bottom))}px`;
    upTo();
  }
  async function draw() {
    if (!page || gone) return;
    if (busy) { again = true; return; }
    busy = true;
    try {
      do {
        again = false;
        if (page !== pageOf[kind()]) return;
        // The chords are everybody's, whoever's part it is.
        const next = sung?.tune || reading(mine, as.chart ? { ...as, v: '' } : as);
        if (as.song) shown = next;
        cols = 1;
        per = undefined;
        if (!fits) await put(next, look.size); else if (as.song) fitWords(); else if (as.chart) fitChart(next); else await fit(next);
        shown = next;
        if (close) settle();
      } while (again && !gone);
      who.hidden = !shown.part;
      who.textContent = shown.part ? shown.name : '';
      mark();
      still(along.waits);
      // Whose it is and how much is right aren't for a whole room to see.
      if (!close && !shown.part && kind() === 'music') finds.replaceChildren(...foundOn(page, shown)); else finds.replaceChildren();
      cover?.lay(page, shown);
      root.dataset.drawn = String(Number(root.dataset.drawn || 0) + 1);
    } catch (e) { console.error(e); root.dataset.drawn ||= ''; status.textContent = 'That couldn’t be drawn'; } finally { busy = false; }
  }
  let height = 0;
  function resized() {
    const w = on().clientWidth, tall = fits ? host.clientHeight : 0;
    if (!w || (Math.abs(w - width) <= 2 && tall === height)) return;
    width = w;
    height = tall;
    draw();
  }
  const size = new ResizeObserver(resized);
  /* The music, the words or the chart, whichever it is now: each is only made once it's asked for. */
  const pageOf = {}, makes = { music: () => sheet(paper), words: () => songOn(lyrics), chart: () => gridOn(grid) }, made = {};
  async function sing() {
    const is = kind();
    sung = as.song ? song(mine) : null;
    along.fit(played(), as);
    const its = await (made[is] ||= makes[is]());
    if (gone || kind() !== is) return;
    pageOf[is] = page = its;
    for (const [k, el] of Object.entries(papers)) el.hidden = k !== is;
    width = 0;
    resized();
    size.observe(on());
  }
  const ready = sing().then(() => { if (!gone && close) size.observe(host); });
  ready.catch(() => { root.dataset.drawn ||= ''; status.textContent = 'The music couldn’t be loaded. Check the connection and open it again.'; });

  return { ready, destroy() { gone = true; halt(); along.destroy(); size.disconnect(); document.removeEventListener('keydown', keys); root.remove(); } };
}
