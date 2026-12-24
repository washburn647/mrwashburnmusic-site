/* Chord Finder: any chord's shapes on guitar, ukulele and banjo (shapes.js), or its keys on
   the piano, to see and hear. */

import { el, choices, pref, setPref } from './ui.js';
import { instrument, audio } from './audio.js';
import { NAMES, QUALITIES, chordPcs, keyUsesFlats, nameOf, symbol } from './theory.js';
import { shapes, shapeNotes, pianoNotes } from './shapes.js';
import { fretboard, keyboard } from './diagram.js';

const KINDS = [['guitar', 'Guitar'], ['ukulele', 'Ukulele'], ['banjo', 'Banjo'], ['piano', 'Piano']];
const SAMPLE = { guitar: 'guitar', ukulele: 'ukulele', banjo: 'banjo', piano: 'piano' };

/* Strums (or plays) notes, low to high. */
export async function strum(kind, notes) {
  const inst = await instrument(SAMPLE[kind] || 'piano', { lo: Math.min(...notes), hi: Math.max(...notes) }).catch(() => null);
  if (!inst) return;
  const t = audio().currentTime + 0.03;
  const gap = kind === 'piano' ? 0.012 : 0.035;
  notes.forEach((m, i) => inst.note(m, t + i * gap, kind === 'piano' ? 1.6 : 2.2, { vol: 0.22 }));
}

export function mount(box) {
  let kind = pref('chordInst', 'guitar');
  let root = pref('chordRoot', 0);
  let q = pref('chordQ', '');
  let which = 0;
  let inversion = 0;
  let list = [];

  const name = el('div', { class: 'ch-name' });
  const spelled = el('div', { class: 'ch-notes' });
  const pic = el('button', { type: 'button', class: 'ch-pic', 'aria-label': 'Play', onclick: () => play() });
  const count = el('span', { class: 'ch-count' });
  const prev = el('button', { type: 'button', class: 'round-btn', 'aria-label': 'Other shape', onclick: () => { which = (which + list.length - 1) % list.length; draw(); play(); } }, '‹');
  const next = el('button', { type: 'button', class: 'round-btn', 'aria-label': 'Other shape', onclick: () => { which = (which + 1) % list.length; draw(); play(); } }, '›');
  const flip = el('button', { type: 'button', class: 'mid-btn', onclick: () => { inversion = (inversion + 1) % chordPcs(root, q).length; draw(); play(); } }, 'Inversion');

  const notesNow = () => (kind === 'piano' ? pianoNotes(root, q, 60, inversion) : list[which] ? shapeNotes(kind, list[which]) : []);
  const play = () => { const n = notesNow(); if (n.length) strum(kind, n); };

  function draw() {
    const minor = q.startsWith('m') && !q.startsWith('maj');
    const flats = NAMES[root].includes('♭') || (!NAMES[root].includes('♯') && keyUsesFlats(root, minor)) || q.includes('dim') || q === 'm7b5';
    name.textContent = NAMES[root] + symbol(q);
    spelled.textContent = chordPcs(root, q).map((p, i) => (i ? nameOf(p, flats) : NAMES[root])).join('  ');
    if (kind === 'piano') {
      pic.innerHTML = keyboard(notesNow(), 60);
      prev.hidden = next.hidden = true;
      count.textContent = '';
      flip.hidden = false;
    } else {
      list = shapes(kind, root, q);
      which = Math.min(which, Math.max(0, list.length - 1));
      pic.innerHTML = list.length ? fretboard(kind, list[which]) : '';
      prev.hidden = next.hidden = list.length < 2;
      count.textContent = list.length > 1 ? `${which + 1} / ${list.length}` : '';
      flip.hidden = true;
    }
    box.dataset.kind = kind;
  }

  box.append(
    choices(KINDS, kind, (v) => { kind = v; setPref('chordInst', v); which = 0; draw(); }, { label: 'Instrument', cls: 'tabs' }),
    el('div', { class: 'ch-stage' }, [name, el('div', { class: 'ch-row' }, [prev, pic, next]), count, spelled, el('div', { class: 'btn-row' }, [el('button', { type: 'button', class: 'big-btn', onclick: play }, 'Play'), flip])]),
    el('div', { class: 'tool-settings' }, [
      choices(NAMES.map((n, i) => [i, n]), root, (v) => { root = Number(v); setPref('chordRoot', root); which = 0; inversion = 0; draw(); play(); }, { label: 'Root', cls: 'note-grid' }),
      choices(QUALITIES.map((x) => [x.id, x.name]), q, (v) => { q = v; setPref('chordQ', v); which = 0; inversion = 0; draw(); play(); }, { label: 'Chord', cls: 'q-grid' }),
    ]),
  );
  draw();
}
