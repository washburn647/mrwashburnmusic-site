/* Music Tools: the tiles, and each tool on its own (#tuner, #metronome...).
   A new tool is a module with mount(box) (returning what to do when it closes) and a line in TOOLS. */

import { el } from './ui.js';

export const TOOLS = [
  { id: 'tuner', name: 'Tuner', icon: '🎚️', c: '#3E8E6A' },
  { id: 'metronome', name: 'Metronome', icon: '⏱️', c: '#C8553D' },
  { id: 'drone', name: 'Drone', icon: '🔊', c: '#5B6BB5' },
  { id: 'pipe', name: 'Pitch Pipe', icon: '🎵', c: '#D9A23B' },
  { id: 'chords', name: 'Chord Finder', icon: '🎸', c: '#8A5A9E' },
  { id: 'slow', name: 'Slow-Downer', icon: '🐢', c: '#2E8FA3' },
  { id: 'transpose', name: 'Transposer & Capo', icon: '🔀', c: '#B5577A' },
  { id: 'fifths', name: 'Circle of Fifths', icon: '⭕', c: '#4F7F3A' },
  { id: 'paper', name: 'Printable Paper', icon: '🖨️', c: '#6B6B6B' },
  { id: 'spectrogram', name: 'Spectrogram', icon: '🌈', c: '#E07A2E', href: '/videos/spectrogram/' },
];

const main = document.getElementById('main');
const crumb = document.getElementById('crumb');
let close = null;
let shown = null;

function hub() {
  document.title = 'Music Tools · Mr. Washburn Music';
  crumb.textContent = '';
  main.replaceChildren(el('ul', { class: 'tiles' }, TOOLS.map((t) => el('li', {}, el('a', {
    class: 'tile', href: t.href || '#' + t.id, style: `--c:${t.c}`, 'data-tool': t.id,
  }, [el('span', { class: 'tile-icon', 'aria-hidden': 'true' }, t.icon), el('span', { class: 'tile-name' }, t.name)])))));
}

async function show() {
  const id = location.hash.slice(1);
  const t = TOOLS.find((x) => x.id === id && !x.href);
  if (shown === (t?.id || '')) return;
  shown = t?.id || '';
  try { close?.(); } catch { /* already gone */ }
  close = null;
  if (!t) { hub(); scrollTo(0, 0); return; }
  document.title = `${t.name} · Mr. Washburn Music`;
  crumb.textContent = t.name;
  const box = el('section', { class: 'tool tool-' + t.id, style: `--c:${t.c}`, 'aria-label': t.name });
  main.replaceChildren(box);
  scrollTo(0, 0);
  const mod = await import(`./${t.id}.js`);
  if (shown !== t.id) return;
  close = mod.mount(box) || null;
}

addEventListener('hashchange', show);
show();
