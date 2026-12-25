/* The sheet music: Kyle's MusicXML, drawn by OpenSheetMusicDisplay (lesson/vendor, BSD
   licence), the measure being played lit. For whoever picks an instrument it has tab under it, or a
   recorder's or a tin whistle's fingerings, or it's written in a clarinet's key or whoever's it is (notation/readers.js),
   and it opens in Notation Station, to print or to practice one measure at a time. Those are drawn as they are there (notation/draw.js), and so is what Kyle wrote there.
   Measures go by the count players use: a pickup isn't one, and a measure split in two (at a repeat) is one
   (timing.js scoreMap). */

import { loadOSMD, parseXML } from '/lesson/score.js';
import { fromXML } from '/notation/read.js';
import { full, beatOf } from '/notation/tune.js';
import { sheet as station } from '/notation/draw.js';
import { TABS, usual, sayTab } from '/notation/tab.js';
import { HOLES } from '/notation/holes.js';
import { READERS, PLAYS, NOTES, reading, readAt } from '/notation/readers.js';
import { choices } from '/notation/parts.js';
import { pack, forPlayer } from '/notation/link.js';

/* Each of the score's measures (in its first part), by the number players give it. */
export function playerNumbers(doc) {
  const part = doc.querySelector('part');
  let n = 0;
  return [...(part ? part.querySelectorAll(':scope > measure') : [])].map((m) => {
    if (m.getAttribute('implicit') !== 'yes') n++;
    return n;
  });
}
/* The same for a tune in Notation Station. */
function numbersOf(tune) {
  let n = 0;
  return tune.measures.map((M, m) => (M.cont || (!m && tune.pickup) ? n : ++n));
}

/* The file as it is: draw(width) gives each measure's box, { x, y, x2, y2 }. */
async function written(paper, doc) {
  const O = await loadOSMD();
  const osmd = new O.OpenSheetMusicDisplay(paper, {
    autoResize: false, backend: 'svg', drawTitle: false, drawSubtitle: false, drawComposer: false, drawLyricist: false,
    drawPartNames: false, drawCredits: false, followCursor: false, pageBackgroundColor: '#FFFFFF',
  });
  await osmd.load(doc);
  return (w) => {
    osmd.zoom = w < 520 ? 0.55 : w < 820 ? 0.75 : Math.min(1.2, w / 1000);
    osmd.render();
    const u = 10 * osmd.zoom;
    return osmd.GraphicSheet.MeasureList.map((row) => {
      const all = (row || []).filter(Boolean).map(({ PositionAndShape: p }) => ({ x: p.AbsolutePosition.x, y: p.AbsolutePosition.y + p.BorderTop, x2: p.AbsolutePosition.x + p.Size.width, y2: p.AbsolutePosition.y + p.BorderBottom }));
      return all.length ? { x: u * Math.min(...all.map((q) => q.x)), y: u * Math.min(...all.map((q) => q.y)), x2: u * Math.max(...all.map((q) => q.x2)), y2: u * Math.max(...all.map((q) => q.y2)) } : null;
    });
  };
}
/* The same for a tune, as Notation Station has it. */
async function drawn(paper, tune) {
  const page = await station(paper);
  return async () => {
    await page.draw(tune);
    return page.boxes.map((b, m) => { const all = page.along(m, 0); return all && { x: b.x, y: all.top, x2: b.x2, y2: all.bottom }; });
  };
}

/** Draws it in host. tune: the one it's for (clean.js); as: which instrument they've picked, one of TABS, HOLES or
    READERS, or '' for none; and picked(is) when they pick another. */
export async function sheet(host, xml, { tune: it = {}, as, picked = () => {} } = {}) {
  const doc = parseXML(xml), el = (tag, cls, more = {}) => Object.assign(document.createElement(tag), { className: cls, ...more });
  let tune = null;
  try {
    ({ tune } = fromXML(doc));
    tune.title ||= it.title || '';
    // As fast as the recording.
    if (it.bpm) tune.tempo = Math.max(20, Math.min(300, Math.round(it.bpm * full(tune) / it.beats / beatOf(tune))));
  } catch (e) { /* only what's in the file, then */ }
  const at = tune && readAt(tune, { v: '' }), has = at?.tab?.is || at?.holes || '';
  const box = el('div', 'sheet-music'), paper = el('div', ''), lit = el('div', 'lit', { hidden: true }), bar = el('div', 'sheet-bar');
  box.append(paper, lit);

  let mine = tune, numbers = [], make = null, by = '';
  /* The tune for the instrument that's picked, with what Kyle chose for his own. */
  function fit() {
    if (as === undefined || (as !== '' && !TABS[as] && !HOLES[as] && !READERS[as])) as = has;
    mine = reading(tune, { v: '', is: as === has ? '' : TABS[as] ? sayTab(usual(as, tune.key, tune.mode)) : as || NOTES });
  }
  if (tune && !at.struck) {
    fit();
    const named = (all, says) => Object.entries(all).map(([k, { name }]) => [k, `${name} ${says}`]);
    const pick = el('select', '', { onchange: () => { as = pick.value; picked(as); fit(); width = 0; draw(); } });
    pick.setAttribute('aria-label', 'Your instrument');
    pick.append(...choices([['', 'Just the notes'], ['Tab', named(TABS, 'tab')], ['Fingerings', named(HOLES, 'fingerings')], ...PLAYS], as));
    bar.append(pick);
  }
  /* The tune as it is, for whoever reads it in a key of their own; or with their tab. */
  const link = async () => (READERS[as] ? `${await pack(tune)}${forPlayer({ v: '', is: as })}` : pack(mine));
  if (tune) bar.append(el('button', '', { type: 'button', textContent: 'Open in Notation Station', onclick: async () => { location.href = `/notation/#t=${await link()}`; } }));
  if (tune) host.append(bar);
  host.append(box);

  let width = 0, boxes = [], shown = null, busy = false, again = false;
  async function draw() {
    const w = box.clientWidth;
    if (!w || w === width) return;
    width = w;
    if (busy) { again = true; return; }
    busy = true;
    try {
      do {
        again = false;
        const now = tune && (it.from || as || has) ? 'tune' : 'file', which = `${now} ${as}`;
        if (which !== by) {
          by = which;
          paper.replaceChildren();
          make = await (now === 'tune' ? drawn(paper, mine) : written(paper, doc));
          numbers = now === 'tune' ? numbersOf(mine) : playerNumbers(doc);
        }
        boxes = await make(width);
      } while (again);
    } finally { busy = false; }
    const a = paper.querySelector('svg').getBoundingClientRect(), b = box.getBoundingClientRect();
    boxes = boxes.map((r) => r && { x: a.left - b.left + r.x, y: a.top - b.top + r.y, x2: a.left - b.left + r.x2, y2: a.top - b.top + r.y2 });
    const was = shown;
    shown = null;
    show(was);
  }

  /* Lights the measure players call n (null: none). follow: keep it on the screen. */
  function show(n, follow = false) {
    if (n === shown) return;
    shown = n;
    const list = n == null ? [] : boxes.filter((r, i) => r && numbers[i] === n);
    if (!list.length) { lit.hidden = true; return; }
    const x = Math.min(...list.map((r) => r.x)), y = Math.min(...list.map((r) => r.y));
    const x2 = Math.max(...list.map((r) => r.x2)), y2 = Math.max(...list.map((r) => r.y2));
    Object.assign(lit.style, { left: `${x - 3}px`, top: `${y - 6}px`, width: `${x2 - x + 6}px`, height: `${y2 - y + 12}px` });
    lit.hidden = false;
    if (follow) {
      const r = lit.getBoundingClientRect();
      if (r.top < 70 || r.bottom > innerHeight - 20) lit.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }

  await draw();
  return {
    el: box,
    show,
    resize: draw,
    measures: numbers.length ? numbers[numbers.length - 1] : 0,
    destroy() { bar.remove(); box.remove(); },
  };
}
