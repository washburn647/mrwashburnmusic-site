/* Measures that are covered up on the big screen (big.js), so that a class sings from memory what it can't see any more:
   the ones that are tapped, one more each time, or all of them, to show one after another. Or each one goes as the
   music gets to it, so that they read ahead. With a song's words on it, it's those: one more in every line each time, and
   they come back a line at a time. The title can be covered too, to guess the tune. */
import { h } from './parts.js';

/** many(): how many measures there are to cover; title: its element; lines(): when it's words, which are on each line, [[0, 1, …], …]. Returns { el (what goes over the music), tools
    (its buttons), on (whether a tap covers), tap(m), next() and back() (shows the next one, or covers it again: which it
    was, or undefined), reach(m) (the music has got to that one, which shows on it), rest() (it's stopped), none() (nothing's covered), lay(page, tune) }. */
export function covers(many, title, lines) {
  const el = h('div', { class: 'ns-covers' }), off = new Set(), gone = new Set();
  let on = false, ahead = false, boxes = [], last = -1;
  const button = (label, act, more) => h('button', { type: 'button', onclick: act, ...more }, label);
  const all = () => Array.from({ length: many() }, (_, m) => m), first = () => all().find((m) => off.has(m));
  const coverB = button('Cover', () => { on = !on; off.clear(); if (!on) { ahead = false; gone.clear(); title.classList.remove('covered'); } show(); }, { 'aria-pressed': 'false' });
  const more = (some) => { const left = some.filter((m) => !off.has(m)); if (left.length) off.add(left[Math.floor(Math.random() * left.length)]); }, its = (m) => lines()?.find((x) => x.includes(m)) || [m];
  const moreB = button('One more', () => { (lines() || [all()]).forEach(more); show(); });
  const allB = button('All', () => { for (const m of all()) off.add(m); show(); }), noneB = button('None', () => { off.clear(); title.classList.remove('covered'); show(); });
  const aheadB = button('As it plays', () => { ahead = !ahead; gone.clear(); show(); });
  const tools = h('span', { class: 'ns-covering' }, coverB, moreB, allB, noneB, aheadB);
  title.addEventListener('click', () => { if (on) title.classList.toggle('covered'); });

  function show() {
    coverB.setAttribute('aria-pressed', on);
    aheadB.setAttribute('aria-pressed', ahead);
    for (const b of [moreB, allB, noneB, aheadB]) b.hidden = !on;
    moreB.disabled = allB.disabled = off.size === many();
    el.replaceChildren(...boxes.filter((x) => off.has(x.m) || gone.has(x.m)).map(({ m, x, x2, top, bottom }) => {
      const cover = h('div', { 'data-m': m });
      Object.assign(cover.style, { left: `${x}px`, top: `${top}px`, width: `${x2 - x}px`, height: `${bottom - top}px` });
      return cover;
    }));
    light();
  }
  function light() { for (const x of el.children) x.classList.toggle('on', x.dataset.m === String(last)); }
  show();
  return {
    el, tools,
    get on() { return on; },
    none() { off.clear(); gone.clear(); boxes = []; show(); },
    tap(m) { if (gone.has(m)) gone.delete(m); else if (off.has(m)) off.delete(m); else off.add(m); show(); },
    next() { const m = first(); if (m !== undefined) { for (const x of its(m)) off.delete(x); show(); } return m; },
    back() { const m = (first() ?? many()) - 1; if (m < 0) return undefined; for (const x of its(m)) off.add(x); show(); return m; },
    reach(m) {
      if (m === last || m === undefined) return;
      // Each time through it's all there again.
      if (m < last) gone.clear();
      last = m;
      if (ahead) { gone.add(m); show(); } else light();
    },
    rest() { last = -1; gone.clear(); show(); },
    /* Where they go, once it's drawn: over all there is in that line of music, but for what a measure starts with (a
       clef, a key, a repeat) and ends with. */
    lay(page, tune) {
      boxes = page.tiles?.map((x, m) => ({ m, ...x })) || page.systems(tune).flatMap(({ from, to, top, bottom }) => Array.from({ length: to - from + 1 }, (_, k) => {
        const m = from + k, { x, x2, begin, sp } = page.boxes[m], first = begin - 1.4 * sp;
        return { m, x: first - x > 1.5 * sp ? first : x + 0.4 * sp, x2: x2 - (tune.measures[m].re ? 1.8 : 0.4) * sp, top, bottom };
      }));
      show();
    },
  };
}
