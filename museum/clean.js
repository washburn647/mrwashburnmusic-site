/* Kyle's changes to the museum (museum.json, or what he publishes from the studio's Museum
   tool), cleaned: only what differs from data.js, tour.js and quiz.js, only for rooms,
   instruments, families, tour stops and questions the museum has, every field plain text in
   range. The Worker checks each publish with it and the museum reads through it (custom.js).
   cleanMuseum returns the changes, or what is wrong with them (a string).

   - title, tagline: over the floor plan.
   - rooms[id]: name, intro (the wall text as you walk in), hue (#rrggbb).
   - exhibits[id]: name, facts (the placard's list), note (a line of Kyle's own under them), pic
     (a picture of his own for the placard, uploaded from the studio) and alt (what it shows).
   - families[id]: name, short (on the lobby's buttons), about.
   - tour[exhibit id]: say, listen (the docent's card at that stop).
   - quiz[room id]: ask, why (the question, and what it says once answered). */
import { ROOMS, EXHIBITS, GROUPS } from './data.js';
import { LIVE_PIC } from '../home/clean.js';

export const REPO_PIC = /^\/museum\/pics\/([0-9a-f]{16,32})\.jpg$/;
export const MAX_FACTS = 8;
export const LIMITS = {
  title: 60, tagline: 120,
  room: { name: 40, intro: 400 },
  exhibit: { name: 40, fact: 240, note: 400, alt: 200 },
  family: { name: 60, short: 30, about: 400 },
  tour: { say: 500, listen: 300 },
  quiz: { ask: 150, why: 300 },
};
const HUE = /^#[0-9a-f]{6}$/i;
const ROOM_IDS = new Set(ROOMS.map((r) => r.id));
const EX_IDS = new Set(EXHIBITS.map((e) => e.id));
const FAMILY_IDS = new Set(GROUPS.map((g) => g.id));

/* Plain text: no tags, no control characters, spaces tidied. */
export function text(v) {
  if (typeof v !== 'string') return '';
  return v.replace(/[\u0000-\u0008\u000b-\u001f\u007f<>]/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

function words(src, fields, limits, what) {
  const out = {};
  for (const f of fields) {
    if (src[f] == null) continue;
    const t = text(src[f]);
    if (t.length > limits[f]) return `${what}: too long`;
    if (t) out[f] = t;
  }
  return out;
}

function each(src, ids, fn, what) {
  if (src == null) return {};
  if (typeof src !== 'object' || Array.isArray(src)) return `${what}: not a list`;
  const out = {};
  for (const [id, v] of Object.entries(src)) {
    if (!ids.has(id) || !v || typeof v !== 'object') continue;
    const c = fn(v, id);
    if (typeof c === 'string') return c;
    if (Object.keys(c).length) out[id] = c;
  }
  return out;
}

export const museumPic = (v) => (typeof v === 'string' && (LIVE_PIC.test(v) || REPO_PIC.test(v)) ? v : null);

export function cleanMuseum(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return 'not museum changes';
  const out = {};
  for (const f of ['title', 'tagline']) {
    const t = text(data[f]);
    if (t.length > LIMITS[f]) return `${f === 'title' ? 'The title' : 'The tagline'} is too long`;
    if (t) out[f] = t;
  }
  const parts = {
    rooms: each(data.rooms, ROOM_IDS, (v, id) => {
      const c = words(v, ['name', 'intro'], LIMITS.room, `Room ${id}`);
      if (typeof c === 'string') return c;
      if (v.hue != null && v.hue !== '') {
        if (!HUE.test(v.hue)) return `Room ${id}: not a colour`;
        c.hue = v.hue.toUpperCase();
      }
      return c;
    }, 'rooms'),
    exhibits: each(data.exhibits, EX_IDS, (v, id) => {
      const c = words(v, ['name', 'note', 'alt'], LIMITS.exhibit, id);
      if (typeof c === 'string') return c;
      if (v.facts != null) {
        if (!Array.isArray(v.facts)) return `${id}: facts are not a list`;
        const facts = v.facts.map(text).filter(Boolean);
        if (facts.length > MAX_FACTS) return `${id}: at most ${MAX_FACTS} facts`;
        if (facts.some((t) => t.length > LIMITS.exhibit.fact)) return `${id}: a fact is too long`;
        if (facts.length) c.facts = facts;
      }
      if (v.pic) {
        if (!museumPic(v.pic)) return `${id}: the picture is not one uploaded from the studio`;
        c.pic = v.pic;
      } else delete c.alt;
      return c;
    }, 'exhibits'),
    families: each(data.families, FAMILY_IDS, (v, id) => words(v, ['name', 'short', 'about'], LIMITS.family, `Family ${id}`), 'families'),
    tour: each(data.tour, EX_IDS, (v, id) => words(v, ['say', 'listen'], LIMITS.tour, `Tour stop ${id}`), 'tour'),
    quiz: each(data.quiz, ROOM_IDS, (v, id) => words(v, ['ask', 'why'], LIMITS.quiz, `Question ${id}`), 'quiz'),
  };
  for (const [k, v] of Object.entries(parts)) {
    if (typeof v === 'string') return v;
    if (Object.keys(v).length) out[k] = v;
  }
  return out;
}

/* The pictures the changes show, by upload id. */
export function museumPics(c) {
  return Object.values((c && c.exhibits) || {}).map((e) => LIVE_PIC.exec(e.pic || '')).filter(Boolean).map((m) => m[1]);
}
