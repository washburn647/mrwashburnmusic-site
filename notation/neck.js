/* The neck of the instrument a tab is for, to write on with a finger: a string for each of the tab's
   lines, in the same order, and its frets from the capo up, numbered as the tab says them. */
import { TABS, strings, sayTab } from './tab.js';
import { spell } from './tune.js';
import { h } from './parts.js';

const MOST = 16;           // how many places on a string it shows, the open one too
const letter = (open) => { const { n, a } = spell(open, 0); return 'CDEFGAB'[n % 7] + ({ 1: '♯', '-1': '♭' }[a] || ''); };

/** { el, fit(tab, clef): makes it the neck for this one, show(list): lights those places, [{ s, k }] as
    tab.js has them }. Its buttons say where they are in value: 's.k'. */
export function neck() {
  const el = h('div', { class: 'ns-neck', role: 'group', 'aria-label': 'Neck' });
  let is = '';
  function fit(tab, clef) {
    const now = `${sayTab(tab)} ${clef}`;
    if (now === is) return;
    is = now;
    const lines = strings(tab, clef), { short = {}, dots, most } = TABS[tab.is], long = lines[0];
    const frets = Array.from({ length: most + 1 }, (_, f) => f).filter((f) => long.say(f) !== null).slice(0, MOST), col = (f) => frets.indexOf(f) + 1;
    el.style.gridTemplateColumns = frets.map((f, i) => (f ? `minmax(42px, ${Math.round(100 * 2 ** (-i / 30))}fr)` : '46px')).join(' ');
    el.style.setProperty('--strings', lines.length);
    const place = (x, row, at, wide = 1) => { x.style.gridArea = `${row} / ${at} / auto / span ${wide}`; return x; };
    el.replaceChildren(h('div', { class: 'board' }),
      ...dots.map((d) => d - (tab.capo || 0)).filter((f) => f > 0 && col(f)).map((f) => { const x = h('i', { class: f + (tab.capo || 0) === 12 ? 'dot two' : 'dot' }); x.style.gridColumn = col(f); return x; }),
      ...lines.flatMap(({ open }, s) => {
        const begins = short[s] || 0;
        return frets.filter((f) => !f || f > begins).map((f) => {
          const k = f && f - begins, said = lines[s].say(k);
          // A banjo's fifth string begins up the neck, which is narrower before it.
          const b = h('button', { type: 'button', tabIndex: -1, class: f ? '' : begins ? 'open late' : 'open', value: `${s}.${k}`, 'aria-label': `String ${s + 1}, ${f ? `fret ${said}` : 'open'}` }, f ? null : h('b', {}, letter(open)));
          b.style.setProperty('--thick', `${begins ? 1.5 : 1.5 + s * 0.4}px`);
          return place(b, s + 1, col(f), f ? 1 : col(begins));
        });
      }),
      ...frets.slice(1).map((f) => place(h('small', {}, long.say(f)), lines.length + 1, col(f))));
  }
  function show(list) {
    const on = new Set(list.filter(Boolean).map(({ s, k }) => `${s}.${k}`));
    for (const b of el.querySelectorAll('button')) b.classList.toggle('on', on.has(b.value));
  }
  return { el, fit, show };
}
