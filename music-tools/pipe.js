/* Pitch Pipe: the twelve notes round a ring, like the real thing. A tap plays the note, or
   do mi so (la do mi in minor) to start a song on. */

import { el, svgEl, choices, pref, setPref } from './ui.js';
import { tone, instrument, audio } from './audio.js';
import { NAMES, hzOf } from './theory.js';

const MODES = [['note', 'Note'], ['major', 'Do mi so'], ['minor', 'La do mi']];
const SOUNDS = [['reed', 'Pipe'], ['piano', 'Piano']];

export function mount(box) {
  let mode = pref('pipeMode', 'note');
  let sound = pref('pipeSound', 'reed');
  let piano = null;

  async function sing(pc) {
    // the note itself sits from F3 up to E4, around where voices start
    const root = 60 + pc - (pc > 4 ? 12 : 0);
    const steps = mode === 'major' ? [0, 4, 7] : mode === 'minor' ? [0, 3, 7] : [0];
    if (sound === 'piano') {
      piano ||= await instrument('piano', { lo: 52, hi: 76 }).catch(() => null);
      if (piano) {
        const t = audio().currentTime + 0.03;
        steps.forEach((d, i) => piano.note(root + d, t + i * 0.45, i === steps.length - 1 ? 1.4 : 0.45, { vol: 0.35 }));
        return;
      }
    }
    const a4 = pref('a4', 440);
    steps.forEach((d, i) => setTimeout(() => tone(hzOf(root + d, a4), i === steps.length - 1 ? 1.4 : 0.42, { voice: 'reed', vol: 0.22, attack: 0.03 }), i * 450));
  }

  const ring = svgEl('svg', { viewBox: '-150 -150 300 300', class: 'pp-ring', role: 'group', 'aria-label': 'Notes' });
  ring.append(svgEl('circle', { r: 144, class: 'pp-body' }), svgEl('circle', { r: 60, class: 'pp-hub' }));
  NAMES.forEach((n, pc) => {
    const a = (pc / 12) * 2 * Math.PI;
    const x = Math.sin(a) * 108, y = -Math.cos(a) * 108;
    const g = svgEl('g', { class: 'pp-hole', tabindex: 0, role: 'button', 'aria-label': n, 'data-pc': pc });
    g.append(svgEl('circle', { cx: x, cy: y, r: 25 }));
    const t = svgEl('text', { x, y: y + 7, 'text-anchor': 'middle' });
    t.textContent = n;
    g.append(t);
    const press = (e) => {
      e.preventDefault();
      g.classList.remove('lit'); void g.getBoundingClientRect(); g.classList.add('lit');
      sing(pc);
    };
    g.addEventListener('pointerdown', press);
    g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') press(e); });
    ring.append(g);
  });

  box.append(ring, el('div', { class: 'tool-settings' }, [
    choices(MODES, mode, (v) => { mode = v; setPref('pipeMode', v); }, { label: 'Play' }),
    choices(SOUNDS, sound, (v) => { sound = v; setPref('pipeSound', v); }, { label: 'Sound' }),
  ]));
}
