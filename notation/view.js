/* A tune someone shared: its music to read, with names under the notes or not, for whatever they play
   (readers.js), hear at any speed with any of it turned down, and print; and a copy of it to make one's own.
   A tap on a measure plays from there; or with Loop on, plays that one again and again, and as many more as its handles are pulled
   over (dragging a mouse over some does it at once). There can be an instrument under it to play along on (along.js). On the big screen (big.js) it's as big as fits, the arrows or a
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
import { about, foundOn } from './found.js';
import { staves } from './staves.js';
import { line, perLine } from './tune.js';
import { h, letGoOf, menus, voices } from './parts.js';

/* What turns a page of the big screen, clickers among them; and the size that's easy to read across a room, and the least
   that can be read there at all. */
const TURNS = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }, EASY = SIZES.indexOf(1.5), LEAST = SIZES.indexOf(1.15);

/** The tune on host. lead: what the page puts first; edit(): when they want a copy to change; from: whose part they
    read and what for (readers.js), and what they play along on, as the address says it; chose(as): when they've picked another; present(tune, as): shows
    it on the big screen. On that, there's only close(): when they're done, and host is what scrolls. step: it's part of a lesson
    (courses/steps.js), which says what it is, so there's only the music and what plays it. Returns { ready, destroy }. */
export function view(host, tune, { lead = [], edit, from, chose = () => {}, present, close, step }) {
  let page = null, playing = null, starting = false, gone = false, here = 0;
  // Theirs to turn up and down, and to see another way; the tune, and a copy to edit, stay as they came.
  const mine = structuredClone(tune), as = picks(mine, from);
  let shown = mine;             // what's on the page: all of that, or somebody's part of it

  const button = (label, act, more = {}) => h('button', { type: 'button', onclick: act, ...more }, label);
  const playB = button('Play', () => (playing ? halt() : start(along.waits?.m ?? bars?.[0] ?? 0)), { class: 'primary ns-play' });
  let bars = null;              // the measures that are looped, [first, last], when it isn't all of them
  const { how, rate, loop, quicker, clicks } = controls((x) => {
    playing?.set(x);
    // Let go, it goes on from there to the end.
    if (x.again !== undefined && bars) { bars = null; mark(); if (playing) start(here); else along.rest(null); }
  });
  const status = h('p', { class: 'ns-status', role: 'status' }), say = (text) => { status.textContent = text; clearTimeout(say.t); say.t = setTimeout(() => { status.textContent = ''; }, 3500); };
  /* What they play along on, and what the address says of that and of what they read. */
  const along = playAlong({ from: from.on, wait: from.wait, say, at: (place) => still(place), sized() { chose(seen()); if (close) draw(); } }), seen = () => ({ ...as, on: along.is });
  const mix = mixer(mine, (fn, more, looks) => { fn(); playing?.mix(); if (!more) along.fit(mine, as); if (looks) { draw(); if (playing) start(0); } });
  const soundM = h('details', { class: 'ns-menu' }, h('summary', {}, 'Sound'), h('div', { class: 'ns-sound' }, mix.el, h('div', { class: 'ns-how' }, quicker, clicks, !close && button('Save as MP3', () => { soundM.open = false; shareSound(mine, bars || undefined, how); }))));
  // On the big screen, as big as fits until they pick another size.
  let fits = !!close;
  const look = looks(mine, (fn) => { fn(); look.fill(); mix.fill(); playing?.mix(); along.fit(mine, as); chose(seen()); draw(); }, () => { fits = false; draw(); }, null, as, close && (() => { fits = true; draw(); }));
  const viewM = h('details', { class: 'ns-menu' }, h('summary', {}, 'View'), look.el);
  const chords = chordRow(mine);
  const who = h('p', { class: 'ns-by', hidden: true });

  const paper = h('div', { class: 'ns-paper' }), now = h('div', { class: 'ns-now', hidden: true }), others = voices(), marks = h('div', { class: 'ns-marks' }), finds = h('div', { class: 'ns-marks ns-found' });
  const grips = ['Start of the loop', 'End of the loop'].map((label) => h('button', { type: 'button', class: 'ns-grip', 'aria-label': label, hidden: true }));
  const title = h('h1', {}, tune.title || (close ? '' : 'Untitled')), cover = close && covers(() => shown.measures.length, title);
  const under = tune.below && h('p', { class: 'ns-under' }, tune.below), printB = button('Print', () => toPaper(dressed(mine, as), bars || undefined, as));
  const area = h('div', { class: 'ns-sheet' }, finds, marks, now, others, paper, cover?.el, under, grips);
  const foot = h('div', { class: 'ns-foot' }, status, along.el, h('div', { class: 'ns-tools', role: 'toolbar', 'aria-label': 'Playing' }, playB, rate, loop, soundM, viewM, along.button, step && printB, cover?.tools));
  const head = h('div', { class: 'ns-head' }, step ? who : [lead, title, (tune.composer || tune.found) && h('p', { class: 'ns-by' }, tune.found && !close ? about(tune) : tune.composer), who,
    close ? button('×', () => close(), { class: 'ns-x', 'aria-label': 'Close' }) : [button('Edit a copy', edit), printB, button('Present', () => { halt(); along.shut(); present(mine, seen()); }, { class: 'ns-presents' })]].flat());
  const root = h('div', { class: `ns ns-view${close ? ' ns-big' : step ? ' ns-step' : ''}` }, head, chords.el, area, foot);
  host.append(root);
  along.fit(mine, as);

  const shutMenus = menus(root, [soundM, viewM], [soundM, viewM]);
  letGoOf(root);

  function halt() { playing?.stop(); playing = null; for (const x of [now, ...others]) x.hidden = true; chords.light(null); cover?.rest(); playB.textContent = 'Play'; along.rest(bars); }
  async function start(from) {
    if (starting) return;
    starting = true;
    halt();
    playB.textContent = 'Stop';
    try {
      playing = await sound.play(mine, from, { bars, at: show, chord: (name) => { if (!gone) chords.light(name); }, done: halt, ...how });
      if (gone) halt();
    } finally { starting = false; }
  }
  /* The band goes along with the music, one for each voice of a round, and the page turns to keep the next line in
     sight, of the first that's still singing. */
  function show(q) {
    const el = q.voice ? others[q.voice - 1] : now, k = !gone && !q.over && page?.moment(shown, q, q.voice !== undefined);
    if (!q.voice && !q.over) { here = q.m; cover?.reach(q.m); }
    if (!gone) along.show(q);
    // One player's part can have nothing new then, and there can be no other voices of a round in it.
    if (!k && !q.over && page) return;
    el.hidden = !k || (q.voice > 0 && !shown.round);
    if (!el.hidden) bandOn(el, k);
  }
  function bandOn(el, k) {
    Object.assign(el.style, { left: `${k.x - 1.3 * k.sp}px`, top: `${k.top}px`, width: `${2.6 * k.sp}px`, height: `${k.bottom - k.top}px` });
    if (el !== [now, ...others].find((x) => !x.hidden)) return;
    const r = el.getBoundingClientRect();
    if (r.bottom + r.height > foot.getBoundingClientRect().top || r.top < 10) (close ? host : window).scrollBy({ top: r.top - 60, behavior: 'smooth' });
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
    const all = staves(shown), rows = [all[0], all.at(-1)].map(({ v }) => (bars && page ? page.around(line(shown, v), { m: bars[0], i: 0 }, { m: bars[1], i: line(shown, v).measures[bars[1]].ev.length - 1 }) : []));
    const list = rows[0].map((x, k) => ({ ...x, bottom: rows[1][k].bottom }));
    marks.replaceChildren(...list.map((x) => { const el = h('div'); Object.assign(el.style, { left: `${x.x}px`, top: `${x.top}px`, width: `${x.x2 - x.x}px`, height: `${x.bottom - x.top}px` }); return el; }));
    grips.forEach((g, k) => { g.hidden = !list.length; if (list.length) { const x = list.at(-k); Object.assign(g.style, { left: `${k ? x.x2 : x.x}px`, top: `${k ? x.bottom : x.top}px` }); } });
  }
  const over = (e) => { const r = paper.getBoundingClientRect(); return page?.hit(e.clientX - r.left, e.clientY - r.top, shown)?.m; };
  /* Loops these measures, playing them if go. */
  function round(a, b, go) {
    if (!how.again) loop.click();
    bars = [a, b];
    mark();
    if (go) start(a); else if (!playing) along.rest(bars);
  }
  /* A handle that's being pulled, or the mouse over some measures: { end (0 or 1, the one that moves), m (where the other is), from (where the mouse was) }. */
  let pull = null, pulled = false;
  area.addEventListener('pointerdown', (e) => {
    const end = grips.indexOf(e.target);
    pulled = false;
    if (end >= 0) { pull = { m: bars[1 - end], on: !!playing }; e.preventDefault(); } else if (e.pointerType === 'mouse' && !e.button && !e.target.closest('.ns-under')) pull = { m: over(e), from: e, on: true };
    if (pull?.m === undefined) { pull = null; return; }
    area.setPointerCapture(e.pointerId);
  });
  area.addEventListener('pointermove', (e) => {
    const m = pull && over(e);
    if (m === undefined || m === null || (pull.from && !pulled && (m === pull.m || Math.hypot(e.clientX - pull.from.clientX, e.clientY - pull.from.clientY) < 8))) return;
    pulled = true;
    round(Math.min(m, pull.m), Math.max(m, pull.m));
  });
  for (const is of ['pointerup', 'pointercancel']) area.addEventListener(is, () => { if (pull && pulled && pull.on) start(bars[0]); pull = null; });
  area.addEventListener('click', (e) => {
    if (pulled || e.target.closest('.ns-under, .ns-grip')) return;
    const m = over(e);
    if (m === undefined) return;
    if (cover?.on) { cover.tap(m); return; }
    // With Loop on: that measure; or what's looped goes there, as long as it was.
    if (how.again && !(bars && m >= bars[0] && m <= bars[1])) round(m, Math.min(mine.measures.length - 1, m + (bars ? bars[1] - bars[0] : 0)), true);
    else if (along.waits) along.to(m);
    else start(m);
  });
  /* A handle by the keyboard: the arrows take it a measure along. */
  grips.forEach((g, end) => g.addEventListener('keydown', (e) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key], to = by && bars[end] + by;
    if (!by || to < (end ? bars[0] : 0) || to > (end ? mine.measures.length - 1 : bars[1])) return;
    e.preventDefault();
    round(end ? bars[0] : to, end ? to : bars[1], !!playing);
  }));
  function keys(e) {
    if (!close && document.querySelector('.ns-stage')) return;
    if (e.key === 'Escape') { if (!shutMenus()) { if (close && !playing) close(); else halt(); } return; }
    // A button or link they tabbed to keeps Space.
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, select') || document.querySelector('dialog[open]')) return;
    if (close && TURNS[e.key] && !e.target.closest?.('.ns-grip')) { e.preventDefault(); go(TURNS[e.key]); return; }
    // F is the big screen's own.
    if (!close && /^[a-g]$/i.test(e.key)) { if (!e.repeat && along.key('CDEFGAB'.indexOf(e.key.toUpperCase()))) e.preventDefault(); return; }
    if (!(/^p$/i.test(e.key) || (e.key === ' ' && !e.target.closest?.('button, a, summary')))) return;
    e.preventDefault();
    playB.click();
  }
  document.addEventListener('keydown', keys);

  /* On the big screen: how far down it each line of the music is, and what's under it, when it's not scrolled at all; and
     how much of it there's room for over the buttons. */
  const lines = (its) => { const at = paper.getBoundingClientRect().top + host.scrollTop; return page.systems(its).map((x) => ({ ...x, top: at + x.top, bottom: at + x.bottom })); };
  const words = () => { const r = under.getBoundingClientRect(); return { top: r.top + host.scrollTop, bottom: r.bottom + host.scrollTop }; };
  const room = () => foot.getBoundingClientRect().top;
  /* The next measure that's covered, or the next page; or back. */
  function go(by) {
    if (!page) return;
    const all = lines(shown), m = cover.on ? (by > 0 ? cover.next() : cover.back()) : undefined, on = m !== undefined && all.find((x) => x.to >= m), tall = room(), end = host.scrollHeight - host.clientHeight;
    if (on && on.top >= host.scrollTop && on.bottom <= host.scrollTop + tall) return;
    // A page starts with the first line that isn't whole on the one before; words can go on over a few.
    const pages = [0];
    for (const { top, bottom } of under ? [...all, words()] : all) {
      if (bottom - pages.at(-1) > tall) pages.push(top - 16);
      while (bottom - pages.at(-1) > tall) pages.push(pages.at(-1) + 0.8 * tall);
    }
    const now = pages.findLastIndex((y) => Math.min(y, end) <= host.scrollTop + 2), its = on ? pages.findLastIndex((y) => y <= on.top) : now + by;
    host.scrollTop = pages[Math.max(0, Math.min(pages.length - 1, its))];
  }

  let width = 0, busy = false, again = false;
  async function put(next, size) {
    // Shapes are for the chords in the tune's own key.
    chords.fill(size, Object.hasOwn(READERS, as.is));
    await page.draw(next, size, close && perLine(next));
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
    head.style.marginBottom = '';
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
  /* On the big screen there's nothing past the last of it to scroll to, and what doesn't fill it isn't all up at the top. */
  function settle() {
    paper.style.height = `${page.systems(shown).at(-1).bottom + 10}px`;
    head.style.marginBottom = '';
    head.style.marginBottom = `${Math.max(0, 0.4 * (room() - 10 - (under ? words() : lines(shown).at(-1)).bottom))}px`;
  }
  async function draw() {
    if (!page || gone) return;
    if (busy) { again = true; return; }
    busy = true;
    try {
      do {
        again = false;
        const next = reading(mine, as);
        if (fits) await fit(next); else await put(next, look.size);
        shown = next;
        if (close) settle();
      } while (again && !gone);
      who.hidden = !shown.part;
      who.textContent = shown.part ? shown.name : '';
      mark();
      still(along.waits);
      // Whose it is and how much is right aren't for a whole room to see.
      if (!close && !shown.part) finds.replaceChildren(...foundOn(page, shown)); else finds.replaceChildren();
      cover?.lay(page, shown);
      root.dataset.drawn = String(Number(root.dataset.drawn || 0) + 1);
    } catch (e) { console.error(e); root.dataset.drawn ||= ''; status.textContent = 'That couldn’t be drawn'; } finally { busy = false; }
  }
  let height = 0;
  const size = new ResizeObserver(() => {
    const w = paper.clientWidth, tall = fits ? host.clientHeight : 0;
    if (!w || (Math.abs(w - width) <= 2 && tall === height)) return;
    width = w;
    height = tall;
    draw();
  });
  const ready = sheet(paper).then((s) => { if (gone) return; page = s; size.observe(paper); if (close) size.observe(host); });
  ready.catch(() => { root.dataset.drawn ||= ''; status.textContent = 'The music couldn’t be loaded. Check the connection and open it again.'; });

  return { ready, destroy() { gone = true; halt(); along.destroy(); size.disconnect(); document.removeEventListener('keydown', keys); root.remove(); } };
}
