/* A tune someone shared: its music to read, with names under the notes or not, hear at any speed with
   any of it turned down, and print; and a copy of it to make one's own. A tap on a measure plays from
   there. */
import { sheet } from './draw.js';
import * as sound from './play.js';
import { printTune } from './print.js';
import { mixer, controls } from './mix.js';
import { shareSound } from './share.js';
import { looks } from './look.js';
import { chordRow } from './shapes.js';
import { staves } from './staves.js';
import { h, menus } from './parts.js';

/** The tune on host. lead: what the page puts first; edit(): when they want a copy to change.
    Returns { ready, destroy }. */
export function view(host, tune, { lead = [], edit }) {
  let page = null, playing = null, starting = false, gone = false;
  // Theirs to turn up and down, and to see another way; the tune, and a copy to edit, stay as they came.
  const mine = structuredClone(tune);

  const button = (label, act, more = {}) => h('button', { type: 'button', onclick: act, ...more }, label);
  const playB = button('Play', () => (playing ? halt() : start(0)), { class: 'primary ns-play' });
  const { how, rate, loop, clicks } = controls((x) => playing?.set(x)), mix = mixer(mine, (fn) => { fn(); playing?.mix(); });
  const soundM = h('details', { class: 'ns-menu' }, h('summary', {}, 'Sound'), h('div', { class: 'ns-sound' }, mix.el, h('div', { class: 'ns-how' }, clicks, button('Save as MP3', () => { soundM.open = false; shareSound(mine, undefined, how); }))));
  const look = looks(mine, (fn) => { fn(); look.fill(); mix.fill(); playing?.mix(); draw(); }, () => draw(), () => (staves(mine).find((s) => s.tab) || { v: 0 }).v);
  const viewM = h('details', { class: 'ns-menu' }, h('summary', {}, 'View'), look.el);
  const chords = chordRow(mine);
  const status = h('p', { class: 'ns-status', role: 'status' });
  const printB = button('Print', async () => {
    printB.disabled = true;
    try { await printTune(mine); } catch (e) { console.error(e); status.textContent = 'That couldn’t be printed'; } finally { printB.disabled = false; }
  });

  const paper = h('div', { class: 'ns-paper' }), now = h('div', { class: 'ns-now', hidden: true });
  const area = h('div', { class: 'ns-sheet' }, now, paper, tune.below && h('p', { class: 'ns-under' }, tune.below));
  const foot = h('div', { class: 'ns-foot' }, status, h('div', { class: 'ns-tools', role: 'toolbar', 'aria-label': 'Playing' }, playB, rate, loop, soundM, viewM));
  const root = h('div', { class: 'ns ns-view' },
    h('div', { class: 'ns-head' }, lead, h('h1', {}, tune.title || 'Untitled'), tune.composer && h('p', { class: 'ns-by' }, tune.composer),
      button('Edit a copy', edit), printB), chords.el, area, foot);
  host.append(root);

  const shutMenus = menus(root, [soundM, viewM], [soundM, viewM]);

  function halt() { playing?.stop(); playing = null; now.hidden = true; chords.light(null); playB.textContent = 'Play'; }
  async function start(from) {
    if (starting) return;
    starting = true;
    halt();
    playB.textContent = 'Stop';
    try {
      playing = await sound.play(mine, from, { at: show, chord: (name) => { if (!gone) chords.light(name); }, done: halt, ...how });
      if (gone) halt();
    } finally { starting = false; }
  }
  /* The band goes along with the music, and the page turns to keep the next line in sight. */
  function show(q) {
    const k = !gone && page?.moment(mine, q);
    now.hidden = !k;
    if (!k) return;
    Object.assign(now.style, { left: `${k.x - 1.3 * k.sp}px`, top: `${k.top}px`, width: `${2.6 * k.sp}px`, height: `${k.bottom - k.top}px` });
    const r = now.getBoundingClientRect();
    if (r.bottom + r.height > foot.getBoundingClientRect().top || r.top < 10) scrollBy({ top: r.top - 60, behavior: 'smooth' });
  }

  area.addEventListener('click', (e) => {
    if (e.target.closest('.ns-under')) return;
    const r = paper.getBoundingClientRect(), p = page?.hit(e.clientX - r.left, e.clientY - r.top, mine);
    if (p) start(p.m);
  });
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
    chords.fill(look.size);
    if (busy) { again = true; return; }
    busy = true;
    try {
      do { again = false; await page.draw(mine, look.size); } while (again && !gone);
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
