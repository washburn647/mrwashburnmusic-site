/* A tune's form (each pass of a part, in the order they're played) and its chords (a row of
   measures for each part), as buttons that go there, with the one being played lit. The page
   (/oldtime/) and the studio's preview draw them the same (chart.css). */

import { measures, passes, measureOf, rowsOf } from './timing.js';

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

/* go(m): to measure m, its place in measures(tune). */
export function chart(formEl, chartEl, tune, go) {
  const ms = measures(tune);
  const ps = passes(tune);
  let cur = null;

  formEl.replaceChildren(...ps.map((p, k) => {
    const b = el('button', 'pass', p.part);
    b.type = 'button';
    b.dataset.k = String(k);
    // Each time through the tune starts a little apart from the one before.
    if (k && p.round !== ps[k - 1].round) b.classList.add('again');
    b.setAttribute('aria-label', `${p.part}, ${k + 1} of ${ps.length}`);
    b.addEventListener('click', () => go(p.first));
    return b;
  }));

  chartEl.replaceChildren(...tune.parts.map((p) => {
    const row = el('div', 'part');
    row.dataset.part = p.name;
    row.append(el('span', 'p-name', p.name));
    const lines = el('div', 'lines');
    let i = 0;
    for (const n of rowsOf(p)) {
      // A line for each phrase: as many boxes as it has measures (up to eight across).
      const bars = el('div', 'measures');
      bars.style.setProperty('--cols', String(Math.min(8, n)));
      bars.style.setProperty('--cols-narrow', String(n <= 6 ? n : Math.min(4, n)));
      for (const end = i + n; i < end; i++) bars.append(box(p, i));
      lines.append(bars);
    }
    row.append(lines);
    return row;
  }));

  /* A measure's box: its chords (each as wide as its beats), and its beats when they aren't
     the tune's. */
  function box(p, i) {
    const c = p.chords[i];
    const read = measureOf(c, tune.beats) || { beats: tune.beats, chords: [{ name: c, beats: tune.beats }] };
    const b = el('button', 'measure');
    b.type = 'button';
    b.dataset.i = String(i);
    const shown = read.chords.length ? read.chords : [{ name: '', beats: read.beats }];
    if (shown.length > 1) b.classList.add('split');
    b.append(...shown.map((ch) => {
      const s = el('span', 'ch', ch.name);
      s.style.flexGrow = String(ch.beats);
      return s;
    }));
    const odd = read.beats !== tune.beats;
    if (odd) {
      b.classList.add('odd');
      b.append(el('span', 'beats', String(read.beats)));
    }
    const words = read.chords.map((ch) => ch.name).filter(Boolean).join(' ');
    b.setAttribute('aria-label', `${p.name} ${i + 1}${words ? `, ${words}` : ''}${odd ? `, ${read.beats} beats` : ''}`);
    b.addEventListener('click', () => toMeasure(p.name, i));
    return b;
  }

  /* A part's measure: in the pass of it being played, or the next one, or the first. */
  function toMeasure(part, i) {
    const now = cur ? cur.pass : -1;
    const list = ps.map((p, k) => ({ ...p, k })).filter((p) => p.part === part);
    const pick = list.find((p) => p.k === now) || list.find((p) => p.k > now) || list[0];
    if (pick) go(pick.first + i);
  }

  return {
    /* Lights measure m (-1 before the first, past the last when they've all been played), and
       returns it ({ pass, part, i, chord }), or null. */
    light(m) {
      cur = m >= 0 && m < ms.length ? ms[m] : null;
      for (const b of formEl.children) {
        const k = Number(b.dataset.k);
        b.classList.toggle('on', !!cur && cur.pass === k);
        b.classList.toggle('done', cur ? k < cur.pass : m >= ms.length);
      }
      for (const row of chartEl.children) {
        const on = !!cur && row.dataset.part === cur.part;
        row.classList.toggle('on', on);
        for (const b of row.querySelectorAll('.measure')) b.classList.toggle('on', on && Number(b.dataset.i) === cur.i);
      }
      return cur;
    },
  };
}
