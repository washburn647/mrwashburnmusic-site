/* Kyle's changes to the museum, put in place before the first page shows: what he published
   from the studio (/api/live/museum.json), or else museum.json; with ?preview, the studio's
   unpublished draft in this browser. clean.js says what they may hold. The museum's own words
   (data.js, tour.js, quiz.js) stand wherever he changed nothing. */
import { ROOMS, GROUPS, byId } from './data.js';
import { STOPS } from './tour.js';
import { QUESTIONS } from './quiz.js';
import { cleanMuseum } from './clean.js';

export let NAME = 'Instrument Museum';

async function read() {
  if (new URLSearchParams(location.search).has('preview')) {
    try {
      const d = cleanMuseum(JSON.parse(localStorage.getItem('studio-museum-draft') || 'null'));
      if (typeof d !== 'string') return d;
    } catch { /* none */ }
  }
  for (const u of ['/api/live/museum.json', 'museum.json']) {
    try {
      const r = await fetch(u, { cache: 'no-cache' });
      if (!r.ok) continue;
      const d = cleanMuseum(await r.json());
      if (typeof d !== 'string') return d;
    } catch { /* next */ }
  }
  return {};
}

export function apply(c) {
  if (c.title) {
    NAME = c.title;
    const h1 = document.querySelector('.hall-top h1');
    if (h1) h1.textContent = c.title;
  }
  if (c.tagline) {
    const p = document.querySelector('.hall-top .tagline');
    if (p) p.textContent = c.tagline;
  }
  for (const [id, v] of Object.entries(c.rooms || {})) Object.assign(ROOMS.find((r) => r.id === id), v);
  for (const [id, v] of Object.entries(c.exhibits || {})) Object.assign(byId[id], v);
  for (const [id, v] of Object.entries(c.families || {})) Object.assign(GROUPS.find((g) => g.id === id), v);
  for (const [id, v] of Object.entries(c.tour || {})) {
    const st = STOPS.find((s) => s.id === id);
    if (st) Object.assign(st, v);
  }
  for (const [room, v] of Object.entries(c.quiz || {})) {
    const q = QUESTIONS.find((x) => x.room === room);
    if (q) Object.assign(q, v);
  }
}

export async function load() {
  apply(await read());
}
