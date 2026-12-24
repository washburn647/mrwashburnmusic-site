/* Circle of Fifths: every key round a ring (majors outside, their minors inside). A tap picks a
   key and plays it; its signature shows on a staff, and its chords are there to hear. */

import { el, svgEl, vexflow } from './ui.js';
import { instrument, audio } from './audio.js';
import { CIRCLE, signature, nameOf, keyUsesFlats } from './theory.js';

const mod = (n) => ((n % 12) + 12) % 12;
/* Each spot's major and minor names, and the signature VexFlow draws. */
const MAJ = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F'];
const MIN = ['A', 'E', 'B', 'F♯', 'C♯', 'G♯', 'D♯', 'B♭', 'F', 'C', 'G', 'D'];
const ALT = { 6: ['G♭', 'E♭'] }; // the bottom spot: F♯ or G♭ (and their minors)
const VF_KEY = (n) => n.replace('♯', '#').replace('♭', 'b');

const MAJOR_CHORDS = [['I', 0, ''], ['ii', 2, 'm'], ['iii', 4, 'm'], ['IV', 5, ''], ['V', 7, ''], ['vi', 9, 'm'], ['vii°', 11, 'dim']];
const MINOR_CHORDS = [['i', 0, 'm'], ['ii°', 2, 'dim'], ['III', 3, ''], ['iv', 5, 'm'], ['v', 7, 'm'], ['V', 7, ''], ['VI', 8, ''], ['VII', 10, '']];
const TRIAD = { '': [0, 4, 7], m: [0, 3, 7], dim: [0, 3, 6] };

export function mount(box) {
  let sel = { spot: 0, minor: false, alt: false };
  let piano = null;

  async function chord(root, q, lo = 55) {
    piano ||= await instrument('piano', { lo: 40, hi: 84 }).catch(() => null);
    if (!piano) return;
    const base = lo + mod(root - lo);
    const t = audio().currentTime + 0.03;
    piano.note(base - 12, t, 1.6, { vol: 0.18 });
    TRIAD[q].forEach((d, i) => piano.note(base + d, t + i * 0.01, 1.6, { vol: 0.2 }));
  }

  const R = { out: 236, mid: 162, inn: 98 };
  const svg = svgEl('svg', { viewBox: '-240 -240 480 480', class: 'cf-circle', role: 'group', 'aria-label': 'Keys' });
  const arc = (r1, r2, a1, a2) => {
    const p = (r, a) => `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`;
    return `M${p(r2, a1)} A${r2} ${r2} 0 0 1 ${p(r2, a2)} L${p(r1, a2)} A${r1} ${r1} 0 0 0 ${p(r1, a1)} Z`;
  };
  const keys = [];
  for (let i = 0; i < 12; i++) {
    const a1 = ((i - 0.5) / 12) * 2 * Math.PI, a2 = ((i + 0.5) / 12) * 2 * Math.PI, am = (i / 12) * 2 * Math.PI;
    for (const minor of [false, true]) {
      const g = svgEl('g', { class: `cf-key ${minor ? 'minor' : 'major'}`, tabindex: 0, role: 'button' });
      g.append(svgEl('path', { d: minor ? arc(R.inn, R.mid, a1, a2) : arc(R.mid, R.out, a1, a2) }));
      const r = minor ? (R.inn + R.mid) / 2 : (R.mid + R.out) / 2 - 6;
      const t = svgEl('text', { x: Math.sin(am) * r, y: -Math.cos(am) * r + (minor ? 5 : 2), 'text-anchor': 'middle' });
      t.textContent = minor ? MIN[i].toLowerCase() + (ALT[i] ? '/' + ALT[i][1].toLowerCase() : '') : MAJ[i] + (ALT[i] ? '/' + ALT[i][0] : '');
      g.append(t);
      g.setAttribute('aria-label', minor ? `${MIN[i]} minor` : `${MAJ[i]} major`);
      if (!minor) {
        const s = signature(CIRCLE[i]);
        const st = svgEl('text', { class: 'cf-sig', x: Math.sin(am) * r, y: -Math.cos(am) * r + 18, 'text-anchor': 'middle' });
        st.textContent = i === 6 ? '6♯/6♭' : s ? `${Math.abs(s)}${s > 0 ? '♯' : '♭'}` : '';
        g.append(st);
      }
      const pick = (e) => {
        e.preventDefault();
        const alt = i === 6 && sel.spot === 6 && sel.minor === minor ? !sel.alt : i === 6 && sel.alt;
        sel = { spot: i, minor, alt };
        draw();
        const tonic = minor ? mod(CIRCLE[i] + 9) : CIRCLE[i];
        chord(tonic, minor ? 'm' : '');
      };
      g.addEventListener('pointerdown', pick);
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') pick(e); });
      svg.append(g);
      keys.push({ g, i, minor });
    }
  }
  const middle = svgEl('g', { class: 'cf-middle' });
  const big = svgEl('text', { y: 12, 'text-anchor': 'middle', 'font-size': 34 });
  middle.append(big);
  svg.append(middle);

  const staff = el('div', { class: 'cf-staff' });
  const chords = el('div', { class: 'cf-chords' });
  box.append(svg, staff, chords);

  async function draw() {
    const { spot, minor, alt } = sel;
    const name = minor ? (alt && ALT[spot] ? ALT[spot][1] : MIN[spot]) : alt && ALT[spot] ? ALT[spot][0] : MAJ[spot];
    // the key's own chords sit next to it: IV and V either side, and their minors
    for (const k of keys) {
      const near = [mod(spot - 1), spot, mod(spot + 1)].includes(k.i);
      k.g.classList.toggle('sel', k.i === spot && k.minor === minor);
      k.g.classList.toggle('near', near && !(k.i === spot && k.minor === minor));
    }
    big.textContent = name + (minor ? 'm' : '');
    const tonic = minor ? mod(CIRCLE[spot] + 9) : CIRCLE[spot];
    const flats = spot === 6 ? alt : keyUsesFlats(tonic, minor);
    chords.replaceChildren(...(minor ? MINOR_CHORDS : MAJOR_CHORDS).map(([numeral, d, q]) => {
      const root = mod(tonic + d);
      const nm = (d === 0 ? name : nameOf(root, flats)) + (q === 'm' ? 'm' : q === 'dim' ? '°' : '');
      return el('button', { type: 'button', class: 'cf-chord', onclick: () => chord(root, q) }, [nm, el('small', {}, numeral)]);
    }));
    const VF = await vexflow().catch(() => null);
    if (!VF || sel.spot !== spot || sel.minor !== minor || sel.alt !== alt) return;
    staff.replaceChildren();
    const r = new VF.Renderer(staff, VF.Renderer.Backends.SVG);
    r.resize(240, 150);
    const ctx = r.getContext();
    ctx.setFillStyle('#2F4A3A');
    ctx.setStrokeStyle('#2F4A3A');
    const vfKey = VF_KEY(name) + (minor ? 'm' : '');
    new VF.Stave(10, 0, 220).addClef('treble').addKeySignature(vfKey).setContext(ctx).draw();
    new VF.Stave(10, 70, 220).addClef('bass').addKeySignature(vfKey).setContext(ctx).draw();
    const s = staff.querySelector('svg');
    s.setAttribute('viewBox', '0 0 240 150');
    s.removeAttribute('width');
    s.removeAttribute('height');
  }
  draw();
}
