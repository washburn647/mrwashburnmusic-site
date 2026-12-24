/* Printable Paper: blank staff, tab and chord box pages, drawn here and printed from the browser. */

import { el, choices, stepper, pref, setPref, vexflow } from './ui.js';
import { fretboard } from './diagram.js';

const KINDS = [['staff', 'Staff'], ['grand', 'Grand staff'], ['tab', 'Tab'], ['stafftab', 'Staff + tab'], ['boxes', 'Chord boxes']];
const CLEFS = [['treble', 'Treble'], ['bass', 'Bass'], ['alto', 'Alto'], ['none', 'No clef']];
const STRINGS = [[6, '6 strings'], [4, '4 strings']];
const SIZES = { letter: [612, 792], a4: [595, 842] }; // points
const MARGIN = 40;

export function mount(box) {
  let kind = pref('paperKind', 'staff');
  let clef = pref('paperClef', 'treble');
  let strings = pref('paperStrings', 6);
  let size = pref('paperSize', 'letter');
  let rows = pref('paperRows', 10);

  const pages = el('div', { class: 'pa-pages' });
  const pageStyle = el('style');
  document.head.append(pageStyle);
  const clefRow = choices(CLEFS, clef, (v) => { clef = v; setPref('paperClef', v); draw(); }, { label: 'Clef' });
  const stringRow = choices(STRINGS, strings, (v) => { strings = Number(v); setPref('paperStrings', strings); draw(); }, { label: 'Strings' });
  const rowsBox = stepper(rows, { min: 4, max: 14, label: 'Rows', change: (v) => { rows = v; setPref('paperRows', v); draw(); } });

  box.append(
    choices(KINDS, kind, (v) => { kind = v; setPref('paperKind', v); draw(); }, { label: 'Paper', cls: 'tabs' }),
    el('div', { class: 'tool-settings' }, [
      clefRow, stringRow,
      el('div', { class: 'setting-row' }, [el('span', { class: 'setting-label' }, 'Rows'), rowsBox]),
      choices([['letter', 'Letter'], ['a4', 'A4']], size, (v) => { size = v; setPref('paperSize', v); draw(); }, { label: 'Page size' }),
    ]),
    el('button', { type: 'button', class: 'big-btn', onclick: () => print() }, 'Print'),
    pages,
  );

  async function draw() {
    clefRow.hidden = !['staff', 'stafftab'].includes(kind);
    stringRow.hidden = !['tab', 'stafftab', 'boxes'].includes(kind);
    const [W, H] = SIZES[size];
    pageStyle.textContent = `@media print { @page { size: ${size === 'a4' ? 'A4' : 'letter'}; margin: 0; } }`;
    const page = el('div', { class: 'pa-page', style: `--ratio:${W} / ${H}; padding:0` });
    pages.replaceChildren(page);
    if (kind === 'boxes') { page.innerHTML = boxes(W, H); return; }
    const VF = await vexflow().catch(() => null);
    if (!VF || !page.isConnected) return;
    const r = new VF.Renderer(page, VF.Renderer.Backends.SVG);
    r.resize(W, H);
    const ctx = r.getContext();
    ctx.setFillStyle('#000');
    ctx.setStrokeStyle('#000');
    // each row (a staff, or a pair) gets an equal share of the page; the staff size follows
    const pair = kind === 'grand' || kind === 'stafftab';
    const n = pair ? Math.max(2, Math.round(rows / 2)) : rows;
    const per = (H - MARGIN * 2) / n;
    const sp = Math.min(12, per / (pair ? 13 : 7.5)); // the space between two staff lines
    const k = sp / 10; // VexFlow draws with 10 between lines
    ctx.scale(k, k);
    const x = MARGIN / k, w = (W - MARGIN * 2) / k;
    for (let i = 0; i < n; i++) {
      const y = (MARGIN + i * per) / k - 30; // a stave starts 4 spaces above its top line
      const top = (cl) => {
        const s = new VF.Stave(x, y, w);
        if (cl !== 'none') s.addClef(cl);
        return s.setContext(ctx).draw();
      };
      if (kind === 'staff') top(clef);
      else if (kind === 'grand') {
        const a = top('treble');
        const b = new VF.Stave(x, y + 70, w).addClef('bass').setContext(ctx).draw();
        new VF.StaveConnector(a, b).setType(VF.StaveConnector.type.BRACE).setContext(ctx).draw();
        new VF.StaveConnector(a, b).setType(VF.StaveConnector.type.SINGLE_LEFT).setContext(ctx).draw();
      } else if (kind === 'tab') {
        new VF.TabStave(x, y, w, { num_lines: strings }).addTabGlyph().setContext(ctx).draw();
      } else {
        const a = top(clef);
        const b = new VF.TabStave(x, y + 65, w, { num_lines: strings }).addTabGlyph().setContext(ctx).draw();
        new VF.StaveConnector(a, b).setType(VF.StaveConnector.type.SINGLE_LEFT).setContext(ctx).draw();
      }
    }
    const s = page.querySelector('svg');
    // the rows sit in the middle of the page, top to bottom
    let y0 = 0;
    try { const bb = s.getBBox(); y0 = bb.y + bb.height / 2 - H / 2; } catch { /* not laid out */ }
    s.setAttribute('viewBox', `0 ${y0} ${W} ${H}`);
    s.removeAttribute('width');
    s.removeAttribute('height');
    s.style.cssText = '';
  }

  function boxes(W, H) {
    const cols = strings === 6 ? 5 : 6;
    const across = Math.max(3, Math.round(rows / 2));
    const cw = (W - MARGIN * 2) / cols, ch = (H - MARGIN * 2) / across;
    const one = fretboard(strings === 6 ? 'guitar' : 'ukulele', null, { blank: true });
    const vb = /viewBox="([^"]+)"/.exec(one)[1].split(' ').map(Number);
    const inner = one.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
    const scale = Math.min((cw * 0.78) / vb[2], (ch * 0.8) / (vb[3] + 18));
    const parts = [];
    for (let r = 0; r < across; r++) {
      for (let c = 0; c < cols; c++) {
        const x = MARGIN + c * cw + (cw - vb[2] * scale) / 2;
        const y = MARGIN + r * ch + (ch - (vb[3] + 18) * scale) / 2;
        parts.push(`<line x1="${x + 6 * scale}" x2="${x + (vb[2] - 6) * scale}" y1="${y + 8 * scale}" y2="${y + 8 * scale}" stroke="#bbb" stroke-width="0.6"/>`);
        parts.push(`<g transform="translate(${x} ${y + 18 * scale}) scale(${scale})">${inner}</g>`);
      }
    }
    return `<svg viewBox="0 0 ${W} ${H}" fill="#000">${parts.join('')}</svg>`;
  }

  draw();
  return () => pageStyle.remove();
}
