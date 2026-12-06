/* Copy Cat's keyboards: the toy piano (Easy), the keyboard (Medium) and the grand piano (Hard),
   each with more keys than the one before. The player's is buttons (keys()); Mookie's is drawn
   into his own drawing (instrument(), in rig.js's 200 x 222 units), in front of him, so his paws
   come down on its keys. Both have the same keys in the same colours.
   Fixed markup only: nothing a player types goes in here. */

/* A colour for each note (by pitch class), as Musician Maker's do re mi in C. */
const COLORS = {
  0: '#e5484d', 2: '#f2853a', 4: '#f5c518', 5: '#46a758', 7: '#12a5a5', 9: '#3e7be0', 11: '#8e4ec6',
  1: '#d2468c', 3: '#e0703a', 6: '#8fbf3a', 8: '#2fb0d8', 10: '#7a5fd8',
};
const NAMES = ['C', 'C sharp', 'D', 'E flat', 'E', 'F', 'F sharp', 'G', 'A flat', 'A', 'B flat', 'B'];
export const colorOf = (midi) => COLORS[((midi % 12) + 12) % 12];
export const isBlack = (midi) => [1, 3, 6, 8, 10].includes(((midi % 12) + 12) % 12);
export const nameOf = (midi) => NAMES[((midi % 12) + 12) % 12];

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

/* notes: midi, low to high. sound: from /assets/sounds/. */
export const KEYBOARDS = {
  easy: { id: 'easy', name: 'Easy', look: 'toy', sound: 'kalimba', notes: [60, 62, 64, 65, 67] },
  medium: { id: 'medium', name: 'Medium', look: 'keys', sound: 'electric-piano', notes: [60, 62, 64, 65, 67, 69, 71, 72] },
  hard: { id: 'hard', name: 'Hard', look: 'grand', sound: 'piano', notes: range(60, 72) },
};

/* Keys on the computer's keyboard: the white keys along the middle row, the black ones above. */
export const WHITE_KEYS = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k'];
export const BLACK_KEYS = { 61: 'w', 63: 'e', 66: 't', 68: 'y', 70: 'u' };

/* Where each key sits: white keys side by side, a black key over the line between two. */
export function layout(notes) {
  const whites = notes.filter((m) => !isBlack(m));
  const w = 1 / whites.length;
  return notes.map((m, i) => {
    if (!isBlack(m)) {
      const k = whites.indexOf(m);
      return { i, midi: m, black: false, x: k * w, w, mid: (k + 0.5) * w };
    }
    const k = whites.filter((x) => x < m).length;
    const bw = w * 0.62;
    return { i, midi: m, black: true, x: k * w - bw / 2, w: bw, mid: k * w };
  });
}

/* ---- the player's keyboard ---- */

/** Buttons for each note: { el, keys: [button], light(i, on), press(i) }. onPress(i). */
export function keys(kb, onPress) {
  const box = document.createElement('div');
  box.className = `cc-keys look-${kb.look}`;
  const bed = document.createElement('div');
  bed.className = 'cc-bed';
  box.append(bed);
  const list = layout(kb.notes).map((k) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `cc-key ${k.black ? 'black' : 'white'}`;
    b.dataset.i = String(k.i);
    b.setAttribute('aria-label', nameOf(k.midi));
    b.style.setProperty('--c', colorOf(k.midi));
    b.style.left = `${(k.x * 100).toFixed(3)}%`;
    b.style.width = `${(k.w * 100).toFixed(3)}%`;
    const cap = document.createElement('i');
    cap.className = 'cc-cap';
    b.append(cap);
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      onPress(k.i, e);
    });
    // A tap from a screen reader or the keyboard's own Enter comes as a click with no pointer.
    b.addEventListener('click', (e) => { if (e.detail === 0) onPress(k.i, e); });
    bed.append(b);
    return b;
  });
  const timers = new Map();
  return {
    el: box,
    keys: list,
    /** Lights a key for ms (its colour), as it's played. */
    press(i, ms = 260) {
      const b = list[i];
      if (!b) return;
      b.classList.remove('down');
      void b.offsetWidth;
      b.classList.add('down');
      clearTimeout(timers.get(i));
      timers.set(i, setTimeout(() => b.classList.remove('down'), ms));
    },
    /** A soft glow on a key (a hint), or a pulsing ring on the one that was right. */
    hint(i, ms = 260) {
      const b = list[i];
      if (!b) return;
      b.classList.add('hint');
      setTimeout(() => b.classList.remove('hint'), ms);
    },
    show(i) {
      const b = list[i];
      if (!b) return;
      b.classList.remove('right');
      void b.offsetWidth;
      b.classList.add('right');
      setTimeout(() => b.classList.remove('right'), 1400);
    },
  };
}

/* ---- Mookie's keyboard, drawn into his drawing ---- */

const X0 = 40;
const X1 = 160;
const TOP = 181;
const f = (v) => v.toFixed(1);

/** Where key i's middle is, in rig units (for his paws). */
export function keyPoint(kb, i) {
  const k = layout(kb.notes)[i];
  return { x: X0 + k.mid * (X1 - X0), y: k.black ? TOP + 7 : TOP + 14 };
}

function keyMarkup(kb) {
  const W = X1 - X0;
  return layout(kb.notes).map((k) => {
    const x = X0 + k.x * W;
    const w = k.w * W;
    const c = colorOf(k.midi);
    if (k.black) {
      return `<g class="cc-mk black" data-i="${k.i}" style="--c:${c}"><rect class="cc-face" x="${f(x + 0.4)}" y="${TOP}" width="${f(w - 0.8)}" height="13" rx="1.6" fill="#16161a"/></g>`;
    }
    const face = kb.look === 'toy' ? c : '#fbfaf5';
    const band = kb.look === 'keys' ? `<rect x="${f(x + 1.6)}" y="${TOP + 16}" width="${f(w - 3.2)}" height="4" rx="1.4" fill="${c}"/>` : '';
    return `<g class="cc-mk" data-i="${k.i}" style="--c:${c}"><rect class="cc-face" x="${f(x + 0.7)}" y="${TOP}" width="${f(w - 1.4)}" height="22" rx="2.2" fill="${face}" stroke="#1c1c22" stroke-width="1.2"/>${band}</g>`;
  }).join('');
}

/** Mookie's instrument for a keyboard: { front, back } markup (back goes behind him: the
    grand piano's lid). */
export function instrument(kb) {
  const keysG = `<g class="cc-mkeys">${keyMarkup(kb)}</g>`;
  if (kb.look === 'toy') {
    return { back: '', front: `<g class="cc-inst">
      <path d="M52 212 L48 222 M148 212 L152 222" stroke="#6b1015" stroke-width="6.5" stroke-linecap="round"/>
      <rect x="32" y="170" width="136" height="44" rx="8" fill="#c62f37" stroke="#1c1c22" stroke-width="2"/>
      <rect x="32" y="170" width="136" height="9" rx="4.5" fill="#8a151d"/>
      <circle cx="44" cy="174.5" r="2.2" fill="#f2c94c"/><circle cx="156" cy="174.5" r="2.2" fill="#f2c94c"/>
      <rect x="37" y="179" width="126" height="26" rx="3" fill="#2a0709"/>
      ${keysG}
      <path d="M38 209 H162" stroke="#e9b949" stroke-width="2.2"/></g>` };
  }
  if (kb.look === 'keys') {
    return { back: '', front: `<g class="cc-inst">
      <path d="M58 206 L142 222 M142 206 L58 222" stroke="#8d939d" stroke-width="4.5" stroke-linecap="round"/>
      <rect x="26" y="166" width="148" height="42" rx="6" fill="#26262c" stroke="#111" stroke-width="2"/>
      <rect x="30" y="169" width="140" height="9" rx="3" fill="#33343c"/>
      <circle cx="38" cy="173.5" r="2.4" fill="#9aa0aa"/><circle cx="46" cy="173.5" r="2.4" fill="#9aa0aa"/>
      <rect x="54" y="171" width="22" height="5" rx="1.5" fill="#4ed1a5" opacity=".8"/>
      <circle cx="160" cy="173.5" r="2" fill="#e5484d"/>
      <rect x="37" y="179" width="126" height="26" rx="2" fill="#111114"/>
      ${keysG}</g>` };
  }
  // Hard: a white grand piano with gold trim, its lid up behind him.
  return {
    back: `<g class="cc-inst-back">
      <path d="M28 172 L176 172 L182 58 Q120 70 28 172 Z" fill="#f7f3ea" stroke="#2a2a30" stroke-width="2" stroke-linejoin="round"/>
      <path d="M44 166 Q118 82 174 70" stroke="#c9a43a" stroke-width="2.4" fill="none"/>
      <path d="M150 172 L160 96" stroke="#c9a43a" stroke-width="3.4" stroke-linecap="round"/></g>`,
    front: `<g class="cc-inst">
      <path d="M40 210 L36 222 M160 210 L164 222" stroke="#e8e1d0" stroke-width="7" stroke-linecap="round"/>
      <circle cx="36" cy="222" r="3" fill="#c9a43a"/><circle cx="164" cy="222" r="3" fill="#c9a43a"/>
      <rect x="22" y="168" width="156" height="44" rx="7" fill="#f7f3ea" stroke="#2a2a30" stroke-width="2"/>
      <rect x="22" y="205" width="156" height="3" fill="#c9a43a"/>
      <path d="M28 172 H172" stroke="#c9a43a" stroke-width="1.6"/>
      <rect x="37" y="179" width="126" height="26" rx="2" fill="#141418"/>
      ${keysG}</g>`,
  };
}

/** Mookie's toy piano alone, for the games' front page. */
export const toyPiano = () => instrument(KEYBOARDS.easy).front;
