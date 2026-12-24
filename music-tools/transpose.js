/* Transposer & Capo: chords (a list, a chord chart, or [C]hords in lyrics) moved to another
   key, and where a capo goes so they're easy shapes on the guitar. */

import { el, choices, pref, setPref } from './ui.js';
import { NAMES, guessKey, keyName, keyUsesFlats, transposeText, chordsIn, chordName } from './theory.js';
import { shapes, shapeNotes } from './shapes.js';
import { fretboard } from './diagram.js';
import { strum } from './chords.js';

const mod = (n) => ((n % 12) + 12) % 12;
/* Keys with easy open shapes on the guitar, best first. */
const EASY = { major: [7, 0, 2, 4, 9], minor: [4, 9, 2] };

export function mount(box) {
  const text = el('textarea', { class: 'tp-text', spellcheck: 'false', 'aria-label': 'Chords', placeholder: 'G  C  D  Em' });
  text.value = pref('tpText', 'G  C  D  Em\nC  D  G');
  const from = el('select', { 'aria-label': 'From key' });
  const to = el('select', { 'aria-label': 'To key' });
  const out = el('pre', { class: 'tp-out', 'aria-live': 'polite' });
  const capoRow = el('div', { class: 'tp-capo' });
  const shapesBox = el('div', { class: 'tp-shapes' });
  let key = { root: 7, minor: false };
  let move = pref('tpMove', 0); // semitones from the song's key to the new one
  let capo = 0;

  const fill = (sel, minor, value) => {
    sel.replaceChildren(...NAMES.map((_, pc) => el('option', { value: pc }, keyName(pc, minor))));
    sel.value = String(value);
  };

  function update(guess = true) {
    setPref('tpText', text.value);
    const chords = chordsIn(text.value);
    if (guess) {
      key = guessKey(chords);
      fill(from, key.minor, key.root);
      fill(to, key.minor, mod(key.root + move));
    }
    const tgt = Number(to.value);
    const n = mod(tgt - Number(from.value));
    out.textContent = transposeText(text.value, n, keyUsesFlats(tgt, key.minor));
    capos(chordsIn(out.textContent), tgt);
  }

  /* The capo spots, each with the key its shapes are in; the easy ones marked. */
  function capos(chords, sounding) {
    const rows = [];
    for (let k = 0; k <= 7; k++) {
      const shapeKey = mod(sounding - k);
      const easy = (key.minor ? EASY.minor : EASY.major).includes(shapeKey);
      rows.push([k, el('span', {}, [k ? `Capo ${k}` : 'No capo', el('small', {}, keyName(shapeKey, key.minor) + (easy ? ' ★' : ''))])]);
    }
    if (!rows.some(([k]) => k === capo)) capo = 0;
    capoRow.replaceChildren(el('h2', { class: 'section-title' }, 'Guitar capo'), choices(rows, capo, (v) => { capo = Number(v); drawShapes(chords); }, { label: 'Capo' }), shapesBox);
    drawShapes(chords);
  }

  function drawShapes(chords) {
    const seen = new Set();
    const flats = keyUsesFlats(mod(Number(to.value) - capo), key.minor);
    const list = [];
    for (const c of chords) {
      const root = mod(c.root - capo);
      const nm = chordName(root, c.quality, flats);
      if (seen.has(nm)) continue;
      seen.add(nm);
      list.push({ nm, sounds: chordName(c.root, c.quality, keyUsesFlats(Number(to.value), key.minor)), root, q: c.quality });
    }
    shapesBox.replaceChildren(...list.slice(0, 16).map((c) => {
      const sh = shapes('guitar', c.root, c.q, { max: 1 })[0];
      const b = el('button', { type: 'button', class: 'tp-shape', onclick: () => sh && strum('guitar', shapeNotes('guitar', sh).map((m) => m + capo)) });
      b.innerHTML = sh ? fretboard('guitar', sh) : '';
      b.prepend(el('span', {}, c.nm));
      if (capo) b.append(el('small', {}, c.sounds));
      return b;
    }));
  }

  text.addEventListener('input', () => update(true));
  from.addEventListener('change', () => { to.value = String(mod(Number(from.value) + move)); update(false); });
  const moved = () => { move = mod(Number(to.value) - Number(from.value)); setPref('tpMove', move); update(false); };
  to.addEventListener('change', moved);
  const shift = (d) => { to.value = String(mod(Number(to.value) + d)); moved(); };

  box.append(
    text,
    el('div', { class: 'tp-keys' }, [from, el('span', { 'aria-hidden': 'true' }, '→'), to,
      el('button', { type: 'button', class: 'round-btn', 'aria-label': 'Down a half step', onclick: () => shift(-1) }, '−'),
      el('button', { type: 'button', class: 'round-btn', 'aria-label': 'Up a half step', onclick: () => shift(1) }, '+')]),
    out,
    capoRow,
  );
  update(true);
}

