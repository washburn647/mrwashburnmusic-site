/* The sheet music: Kyle's MusicXML, drawn by OpenSheetMusicDisplay (lesson/vendor, BSD
   licence), the measure being played lit. Measures go by the count players use: a pickup isn't
   one, and a measure split in two (at a repeat) is one (timing.js scoreMap). */

import { loadOSMD, parseXML } from '/lesson/score.js';

/* Each of the score's measures (in its first part), by the number players give it. */
export function playerNumbers(doc) {
  const part = doc.querySelector('part');
  let n = 0;
  return [...(part ? part.querySelectorAll(':scope > measure') : [])].map((m) => {
    if (m.getAttribute('implicit') !== 'yes') n++;
    return n;
  });
}

export async function sheet(host, xml) {
  const doc = parseXML(xml);
  const numbers = playerNumbers(doc);
  const O = await loadOSMD();
  const box = document.createElement('div');
  box.className = 'sheet-music';
  const paper = document.createElement('div');
  const lit = document.createElement('div');
  lit.className = 'lit';
  lit.hidden = true;
  box.append(paper, lit);
  host.append(box);
  const osmd = new O.OpenSheetMusicDisplay(paper, {
    autoResize: false, backend: 'svg', drawTitle: false, drawSubtitle: false, drawComposer: false, drawLyricist: false,
    drawPartNames: false, drawCredits: false, followCursor: false, pageBackgroundColor: '#FFFFFF',
  });
  await osmd.load(doc);
  let width = 0;
  let boxes = [];
  let shown = null;

  function draw() {
    const w = box.clientWidth;
    if (!w || w === width) return;
    width = w;
    osmd.zoom = w < 520 ? 0.55 : w < 820 ? 0.75 : Math.min(1.2, w / 1000);
    osmd.render();
    const u = 10 * osmd.zoom;
    const svg = paper.querySelector('svg');
    const a = svg?.getBoundingClientRect(), b = box.getBoundingClientRect();
    const o = a ? { x: a.left - b.left, y: a.top - b.top } : { x: 0, y: 0 };
    boxes = osmd.GraphicSheet.MeasureList.map((row) => {
      let r = null;
      for (const gm of row || []) {
        if (!gm) continue;
        const p = gm.PositionAndShape;
        const q = { x: p.AbsolutePosition.x, y: p.AbsolutePosition.y + p.BorderTop, x2: p.AbsolutePosition.x + p.Size.width, y2: p.AbsolutePosition.y + p.BorderBottom };
        r = r ? { x: Math.min(r.x, q.x), y: Math.min(r.y, q.y), x2: Math.max(r.x2, q.x2), y2: Math.max(r.y2, q.y2) } : q;
      }
      return r && { x: o.x + r.x * u, y: o.y + r.y * u, w: (r.x2 - r.x) * u, h: (r.y2 - r.y) * u };
    });
    const was = shown;
    shown = null;
    show(was);
  }

  /* Lights the measure players call n (null: none). follow: keep it on the screen. */
  function show(n, follow = false) {
    if (n === shown) return;
    shown = n;
    const list = n == null ? [] : boxes.filter((_, i) => numbers[i] === n).filter(Boolean);
    if (!list.length) { lit.hidden = true; return; }
    const x = Math.min(...list.map((r) => r.x)), y = Math.min(...list.map((r) => r.y));
    const x2 = Math.max(...list.map((r) => r.x + r.w)), y2 = Math.max(...list.map((r) => r.y + r.h));
    Object.assign(lit.style, { left: `${x - 3}px`, top: `${y - 6}px`, width: `${x2 - x + 6}px`, height: `${y2 - y + 12}px` });
    lit.hidden = false;
    if (follow) {
      const r = lit.getBoundingClientRect();
      if (r.top < 70 || r.bottom > innerHeight - 20) lit.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }

  draw();
  return {
    el: box,
    show,
    resize: draw,
    measures: numbers.length ? numbers[numbers.length - 1] : 0,
    destroy() { box.remove(); },
  };
}
