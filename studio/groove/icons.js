/* Groove Lab's small drawings, for its buttons. */

const line = (d) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
const ARROWS = {
  wider: 'M7 8l-4 4 4 4M3 12h18M17 8l4 4-4 4',
  narrower: 'M2 12h7M6 8.5 9.5 12 6 15.5M22 12h-7M18 8.5 14.5 12l3.5 3.5',
};
const turned = (d) => `<g transform="rotate(90 12 12)">${line(d)}</g>`;
// Notes: a head, its stem, and flags.
const note = (flags, open = false) => `<ellipse cx="9" cy="19" rx="4.4" ry="3.2" transform="rotate(-22 9 19)" ${open ? 'fill="none" stroke="currentColor" stroke-width="1.8"' : ''}/>
  <path d="M12.2 2.5h1.5V18h-1.5z"/>${Array.from({ length: flags }, (_, k) => `<path d="M13 ${2.5 + k * 4.2}c.8 4 5.6 4 4 8.8 0-2.4-1.6-4-4-4.8z"/>`).join('')}`;

const ICONS = {
  play: '<path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l10.6-6.8a.8.8 0 0 0 0-1.4L9.2 4.5a.8.8 0 0 0-1.2.7z"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  undo: line('M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11'),
  redo: line('M15 14l5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13'),
  more: '<circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/>',
  plus: line('M12 5v14M5 12h14'),
  remove: line('M7 7l10 10M17 7 7 17'),
  earlier: line('M6 15l6-6 6 6'),
  later: line('M6 9l6 6 6-6'),
  up: line('M12 19V5M6 11l6-6 6 6'),
  down: line('M12 5v14M6 13l6 6 6-6'),
  wider: line(ARROWS.wider),
  narrower: line(ARROWS.narrower),
  taller: turned(ARROWS.wider),
  shorter: turned(ARROWS.narrower),
  '16th': note(2),
  '8th': note(1),
  Quarter: note(0),
  'Dotted quarter': `${note(0)}<circle cx="18" cy="18.5" r="1.8"/>`,
  Half: note(0, true),
};

export function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('class', 'i');
  s.innerHTML = ICONS[name]; // only the fixed drawings above
  return s;
}
