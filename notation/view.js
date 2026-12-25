/* A tune someone shared: its music to read, with names under the notes or not, for whatever they play
   (readers.js), hear at any speed with any of it turned down, and print; and a copy of it to make one's own.
   A tap on a measure plays from there; or with Loop on, plays that one again and again, and as many more as its handles are pulled
   over (dragging a mouse over some does it at once). */
import { sheet } from './draw.js';
import * as sound from './play.js';
import { paper as toPaper } from './paper.js';
import { mixer, controls } from './mix.js';
import { shareSound } from './share.js';
import { looks } from './look.js';
import { READERS, reading, dressed, picks } from './readers.js';
import { chordRow } from './shapes.js';
import { staves } from './staves.js';
import { line } from './tune.js';
import { h, menus, voices } from './parts.js';

/** The tune on host. lead: what the page puts first; edit(): when they want a copy to change; from: whose part they
    read and what for (readers.js), as the address says it; chose(as): when they've picked another. Returns { ready, destroy }. */
export function view(host, tune, { lead = [], edit, from, chose }) {
  let page = null, playing = null, starting = false, gone = false, here = 0;
  // Theirs to turn up and down, and to see another way; the tune, and a copy to edit, stay as they came.
  const mine = structuredClone(tune), as = picks(mine, from);
  let shown = mine;             // what's on the page: all of that, or somebody's part of it

  const button = (label, act, more = {}) => h('button', { type: 'button', onclick: act, ...more }, label);
  const playB = button('Play', () => (playing ? halt() : start(bars ? bars[0] : 0)), { class: 'primary ns-play' });
  let bars = null;              // the measures that are looped, [first, last], when it isn't all of them
  const { how, rate, loop, quicker, clicks } = controls((x) => {
    playing?.set(x);
    // Let go, it goes on from there to the end.
    if (x.again !== undefined && bars) { bars = null; mark(); if (playing) start(here); }
  });
  const mix = mixer(mine, (fn, more, seen) => { fn(); playing?.mix(); if (seen) { draw(); if (playing) start(0); } });
  const soundM = h('details', { class: 'ns-menu' }, h('summary', {}, 'Sound'), h('div', { class: 'ns-sound' }, mix.el, h('div', { class: 'ns-how' }, quicker, clicks, button('Save as MP3', () => { soundM.open = false; shareSound(mine, bars || undefined, how); }))));
  const look = looks(mine, (fn) => { fn(); look.fill(); mix.fill(); playing?.mix(); chose(as); draw(); }, () => draw(), null, as);
  const viewM = h('details', { class: 'ns-menu' }, h('summary', {}, 'View'), look.el);
  const chords = chordRow(mine);
  const status = h('p', { class: 'ns-status', role: 'status' }), who = h('p', { class: 'ns-by', hidden: true });

  const paper = h('div', { class: 'ns-paper' }), now = h('div', { class: 'ns-now', hidden: true }), others = voices(), marks = h('div', { class: 'ns-marks' });
  const grips = ['Start of the loop', 'End of the loop'].map((label) => h('button', { type: 'button', class: 'ns-grip', 'aria-label': label, hidden: true }));
  const area = h('div', { class: 'ns-sheet' }, marks, now, others, paper, tune.below && h('p', { class: 'ns-under' }, tune.below), grips);
  const foot = h('div', { class: 'ns-foot' }, status, h('div', { class: 'ns-tools', role: 'toolbar', 'aria-label': 'Playing' }, playB, rate, loop, soundM, viewM));
  const root = h('div', { class: 'ns ns-view' },
    h('div', { class: 'ns-head' }, lead, h('h1', {}, tune.title || 'Untitled'), tune.composer && h('p', { class: 'ns-by' }, tune.composer), who,
      button('Edit a copy', edit), button('Print', () => toPaper(dressed(mine, as), bars || undefined, as))), chords.el, area, foot);
  host.append(root);

  const shutMenus = menus(root, [soundM, viewM], [soundM, viewM]);

  function halt() { playing?.stop(); playing = null; for (const x of [now, ...others]) x.hidden = true; chords.light(null); playB.textContent = 'Play'; }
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
    if (!q.voice && !q.over) here = q.m;
    // One player's part can have nothing new then, and there can be no other voices of a round in it.
    if (!k && !q.over && page) return;
    el.hidden = !k || (q.voice > 0 && !shown.round);
    if (el.hidden) return;
    Object.assign(el.style, { left: `${k.x - 1.3 * k.sp}px`, top: `${k.top}px`, width: `${2.6 * k.sp}px`, height: `${k.bottom - k.top}px` });
    if (el !== [now, ...others].find((x) => !x.hidden)) return;
    const r = el.getBoundingClientRect();
    if (r.bottom + r.height > foot.getBoundingClientRect().top || r.top < 10) scrollBy({ top: r.top - 60, behavior: 'smooth' });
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
    if (go) start(a);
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
    // With Loop on: that measure; or what's looped goes there, as long as it was.
    if (how.again && !(bars && m >= bars[0] && m <= bars[1])) round(m, Math.min(mine.measures.length - 1, m + (bars ? bars[1] - bars[0] : 0)), true);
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
    if (e.key === 'Escape') { if (!shutMenus()) halt(); return; }
    // A button or link they tabbed to keeps Space.
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, select') || document.querySelector('dialog[open]') || !(/^p$/i.test(e.key) || (e.key === ' ' && !e.target.closest?.('button, a, summary')))) return;
    e.preventDefault();
    playB.click();
  }
  document.addEventListener('keydown', keys);

  let width = 0, busy = false, again = false;
  async function draw() {
    if (!page || gone) return;
    // Shapes are for the chords in the tune's own key.
    chords.fill(look.size, Object.hasOwn(READERS, as.is));
    if (busy) { again = true; return; }
    busy = true;
    try {
      do {
        again = false;
        const next = reading(mine, as);
        await page.draw(next, look.size);
        shown = next;
      } while (again && !gone);
      who.hidden = !shown.part;
      who.textContent = shown.part ? shown.name : '';
      mark();
      root.dataset.drawn = String(Number(root.dataset.drawn || 0) + 1);
    } catch (e) { console.error(e); status.textContent = 'That couldn’t be drawn'; } finally { busy = false; }
  }
  const seen = new ResizeObserver(() => {
    const w = paper.clientWidth;
    if (!w || Math.abs(w - width) <= 2) return;
    width = w;
    draw();
  });
  const ready = sheet(paper).then((s) => { if (gone) return; page = s; seen.observe(paper); });
  ready.catch(() => { status.textContent = 'The music couldn’t be loaded. Check the connection and open it again.'; });

  return { ready, destroy() { gone = true; halt(); seen.disconnect(); document.removeEventListener('keydown', keys); root.remove(); } };
}
