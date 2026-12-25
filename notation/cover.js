/* Measures that are covered up on the big screen (big.js), so that a class sings from memory what it can't see any more:
   the ones that are tapped, one more each time, or all of them, to show one after another. Or each one goes as the
   music gets to it, so that they read ahead. The title can be covered too, to guess the tune. */
import { h } from './parts.js';

/** many(): how many measures there are to cover; title: its element. Returns { el (what goes over the music), tools
    (its buttons), on (whether a tap covers), tap(m), next() and back() (shows the next one, or covers it again: which it
    was, or undefined), reach(m) (the music has got to that one), rest() (it's stopped), lay(page, tune) }. */
export function covers(many, title) {
  const el = h('div', { class: 'ns-covers' }), off = new Set(), gone = new Set();
  let on = false, ahead = false, boxes = [], last = -1;
  const button = (label, act, more) => h('button', { type: 'button', onclick: act, ...more }, label);
  const all = () => Array.from({ length: many() }, (_, m) => m), first = () => all().find((m) => off.has(m));
  const coverB = button('Cover', () => { on = !on; off.clear(); if (!on) { ahead = false; gone.clear(); title.classList.remove('covered'); } show(); }, { 'aria-pressed': 'false' });
  const moreB = button('One more', () => { const left = all().filter((m) => !off.has(m)); off.add(left[Math.floor(Math.random() * left.length)]); show(); });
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
  }
  show();
  return {
    el, tools,
    get on() { return on; },
    tap(m) { if (gone.has(m)) gone.delete(m); else if (off.has(m)) off.delete(m); else off.add(m); show(); },
    next() { const m = first(); if (m !== undefined) { off.delete(m); show(); } return m; },
    back() { const m = (first() ?? many()) - 1; if (m < 0) return undefined; off.add(m); show(); return m; },
    reach(m) {
      if (!ahead || m === last) return;
      // Each time through it's all there again.
      if (m < last) gone.clear();
      last = m;
      gone.add(m);
      show();
    },
    rest() { last = -1; gone.clear(); show(); },
    /* Where they go, once it's drawn: over all there is in that line of music, but for what a measure starts with (a
       clef, a key, a repeat) and ends with. */
    lay(page, tune) {
      boxes = page.systems(tune).flatMap(({ from, to, top, bottom }) => Array.from({ length: to - from + 1 }, (_, k) => {
        const m = from + k, { x, x2, begin, sp } = page.boxes[m], first = begin - 1.4 * sp;
        return { m, x: first - x > 1.5 * sp ? first : x + 0.4 * sp, x2: x2 - (tune.measures[m].re ? 1.8 : 0.4) * sp, top, bottom };
      }));
      show();
    },
  };
}
