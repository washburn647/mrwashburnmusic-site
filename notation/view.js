/* A tune someone shared: its music to read, hear at any speed, and print; and a copy of it to make
   one's own. A tap on a measure plays from there. */
import { sheet } from './draw.js';
import * as sound from './play.js';
import { printTune } from './print.js';
import { h } from './parts.js';

const SPEEDS = [0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.25, 1.5];

/** The tune on host. lead: what the page puts first; edit(): when they want a copy to change.
    Returns { ready, destroy }. */
export function view(host, tune, { lead = [], edit }) {
  let page = null, playing = null, starting = false, gone = false, speed = 1, again = false;

  const button = (label, act, more = {}) => h('button', { type: 'button', onclick: act, ...more }, label);
  const playB = button('Play', () => (playing ? halt() : start(0)), { class: 'primary ns-play' });
  const rate = button('', () => setSpeed(1), { class: 'ns-rate' });
  const step = (by) => setSpeed(SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, SPEEDS.indexOf(speed) + by))]);
  const slower = button('−', () => step(-1), { 'aria-label': 'Slower' }), faster = button('+', () => step(1), { 'aria-label': 'Faster' });
  const againB = button('Loop', () => { again = !again; againB.setAttribute('aria-pressed', again); playing?.set({ again }); }, { 'aria-pressed': 'false' });
  const status = h('p', { class: 'ns-status', role: 'status' });
  const printB = button('Print', async () => {
    printB.disabled = true;
    try { await printTune(tune); } catch (e) { console.error(e); status.textContent = 'That couldn’t be printed'; } finally { printB.disabled = false; }
  });

  const paper = h('div', { class: 'ns-paper' }), now = h('div', { class: 'ns-now', hidden: true });
  const area = h('div', { class: 'ns-sheet' }, now, paper);
  const foot = h('div', { class: 'ns-foot' }, status, h('div', { class: 'ns-tools', role: 'toolbar', 'aria-label': 'Playing' }, playB, h('span', {}, slower, rate, faster), againB));
  const root = h('div', { class: 'ns ns-view' },
    h('div', { class: 'ns-head' }, lead, h('h1', {}, tune.title || 'Untitled'), tune.composer && h('p', { class: 'ns-by' }, tune.composer),
      button('Edit a copy', edit), printB), area, foot);
  host.append(root);

  function setSpeed(x) {
    speed = x;
    rate.textContent = `${Math.round(x * 100)}%`;
    rate.setAttribute('aria-label', `Speed: ${Math.round(x * 100)}%`);
    slower.disabled = x === SPEEDS[0];
    faster.disabled = x === SPEEDS.at(-1);
    playing?.set({ speed });
  }
  setSpeed(1);

  function halt() { playing?.stop(); playing = null; now.hidden = true; playB.textContent = 'Play'; }
  async function start(from) {
    if (starting) return;
    starting = true;
    halt();
    playB.textContent = 'Stop';
    try {
      playing = await sound.play(tune, from, { at: show, done: halt, speed, again });
      if (gone) halt();
    } finally { starting = false; }
  }
  /* The band goes along with the music, and the page turns to keep the next line in sight. */
  function show(q) {
    const k = !gone && page?.moment(tune, q);
    now.hidden = !k;
    if (!k) return;
    Object.assign(now.style, { left: `${k.x - 1.3 * k.sp}px`, top: `${k.top}px`, width: `${2.6 * k.sp}px`, height: `${k.bottom - k.top}px` });
    const r = now.getBoundingClientRect();
    if (r.bottom + r.height > foot.getBoundingClientRect().top || r.top < 10) scrollBy({ top: r.top - 60, behavior: 'smooth' });
  }

  area.addEventListener('click', (e) => {
    const r = paper.getBoundingClientRect(), p = page?.hit(e.clientX - r.left, e.clientY - r.top, tune);
    if (p) start(p.m);
  });
  function keys(e) {
    // A button or link he tabbed to keeps Space.
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || !(/^p$/i.test(e.key) || (e.key === ' ' && !e.target.closest?.('button, a')))) return;
    e.preventDefault();
    playB.click();
  }
  document.addEventListener('keydown', keys);

  let width = 0;
  const seen = new ResizeObserver(() => {
    const w = paper.clientWidth;
    if (!w || Math.abs(w - width) <= 2) return;
    width = w;
    page.draw(tune).then(() => { root.dataset.drawn = 'yes'; }, (e) => { console.error(e); status.textContent = 'That couldn’t be drawn'; });
  });
  const ready = sheet(paper).then((s) => { if (gone) return; page = s; seen.observe(paper); });
  ready.catch(() => { status.textContent = 'The music couldn’t be loaded. Check the connection and open it again.'; });

  return { ready, destroy() { gone = true; halt(); seen.disconnect(); document.removeEventListener('keydown', keys); root.remove(); } };
}
