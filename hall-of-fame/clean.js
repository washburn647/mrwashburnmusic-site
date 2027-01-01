/* The Hall of Fame's content (fame.json, or what Kyle publishes from the studio's Hall of Fame
   tool), cleaned: only the fields the page reads, in range. The Worker checks each publish with
   it, the page reads through it and the studio's editor checks with it. cleanFame returns the
   content, or what is wrong with it (a string).

   - classes: one a year, newest first. Each has its year, when it is revealed (reveal, an ISO
     time; '' for not set yet) and its inductees, in order.
   - An inductee: id, name, role (what they are: "Composer"), years ("1685–1750"), a picture (one
     uploaded from the studio, or on this site), where it sits in its frames (fit: fameFit) and
     who it's by (credit, creditHref), the blurb
     (a blank line starts a new paragraph), stats (label and value), links (https) and their
     music: a few tunes, each a few bars of MusicXML (the studio keeps a file's first part's first
     bars, slimmed: music.js), its title and how many of its bars show; and from, when it's from
     one of Kyle's tunes in Notation Station, for the studio (notation/from.js).

   Until its reveal, a class's inductees are Kyle's secret: the Worker sends the public only
   sealed(), which keeps the year, the reveal and how many (sealed: true, count). A sealed class
   passes cleanFame too, since that is what the repo's copy holds before a reveal. */
import { readPic } from '../videos/links.js';
import { LIVE_PIC } from '../home/clean.js';
import { cleanFrom } from '../notation/from.js';

export const MAX_CLASSES = 60;
export const MAX_INDUCTEES = 10;
export const MAX_BLURB = 4000;
export const MAX_STATS = 8;
export const MAX_LINKS = 8;
export const MAX_TUNES = 3;
export const MAX_BARS = 8;
export const MAX_XML = 48000;

const ID = /^[a-z0-9-]{1,40}$/;
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/* A picture: uploaded from the studio or on this site; '' for none, null when neither. */
export function famePic(v) {
  const s = str(v, 300);
  if (!s) return '';
  return LIVE_PIC.test(s) ? s : readPic(s);
}

/* Where a picture sits in its frames (frame.js): { x, y, zoom } in percent, each kept in bounds,
   or null for the usual (FIT) or for nothing that's a fit. */
export const FIT = { x: 50, y: 20, zoom: 100 };
export function fameFit(f) {
  if (!f || typeof f !== 'object') return null;
  const n = (v, lo, hi, usual) => { const x = Math.round(Number(v)); return Number.isFinite(x) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, x)) : usual; };
  const out = { x: n(f.x, 0, 100, FIT.x), y: n(f.y, 0, 100, FIT.y), zoom: n(f.zoom, 50, 200, FIT.zoom) };
  return out.x === FIT.x && out.y === FIT.y && out.zoom === FIT.zoom ? null : out;
}

/* An https link, or '' for none, null when it isn't one. */
export function fameLink(v) {
  const s = str(v, 500);
  if (!s) return '';
  try {
    const u = new URL(s);
    return u.protocol === 'https:' && !u.username && !u.password ? u.href : null;
  } catch { return null; }
}

/* A reveal time as an ISO string, '' for none, null when it isn't a time. */
export function revealOf(v) {
  const s = str(v, 40);
  if (!s) return '';
  const t = Date.parse(s);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

/* An id from a name: "Johann Sebastian Bach" → "johann-sebastian-bach". */
export function slug(name) {
  return String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '') || 'inductee';
}

/* A tune: { title, xml, bars?, from? }, or null when its xml isn't a MusicXML score (as the studio
   slims it: no doctype) or is too long. */
export function fameTune(t) {
  if (!t || typeof t !== 'object') return null;
  const xml = typeof t.xml === 'string' ? t.xml.trim() : '';
  if (!xml || xml.length > MAX_XML || !/<score-partwise[\s>]/.test(xml) || /<!(DOCTYPE|ENTITY)/i.test(xml)) return null;
  const out = { title: str(t.title, 80), xml };
  const bars = Number(t.bars);
  if (Number.isInteger(bars) && bars >= 1 && bars <= MAX_BARS) out.bars = bars;
  const from = cleanFrom(t.from);
  if (from) out.from = from;
  return out;
}

/* What is wrong with an inductee, or ''. */
export function inducteeProblem(p) {
  const name = str(p?.name, 80);
  if (!name) return 'An inductee has no name';
  if (famePic(p.pic) === null) return `${name}'s picture is not one on this site`;
  if (fameLink(p.creditHref) === null) return `${name}'s picture credit link is not an https link`;
  for (const l of Array.isArray(p.links) ? p.links : []) {
    if (!l || typeof l !== 'object') return `${name} has a bad link`;
    if ((str(l.label, 60) || str(l.href, 500)) && !fameLink(l.href)) return `${name}'s link "${str(l.label, 60) || l.href}" is not an https link`;
  }
  const music = Array.isArray(p.music) ? p.music : [];
  if (music.length > MAX_TUNES) return `${name} has more than ${MAX_TUNES} tunes`;
  for (const t of music) {
    if (fameTune(t)) continue;
    const what = `${name}'s music${str(t?.title, 80) ? ` "${str(t.title, 80)}"` : ''}`;
    return typeof t?.xml === 'string' && t.xml.length > MAX_XML ? `${what} is too long: a few bars, please` : `${what} is not a MusicXML score`;
  }
  return '';
}

function inductee(p) {
  const out = { id: p.id, name: str(p.name, 80) };
  for (const [k, max] of [['role', 60], ['years', 40]]) { const v = str(p[k], max); if (v) out[k] = v; }
  const pic = famePic(p.pic);
  if (pic) {
    out.pic = pic;
    const credit = str(p.credit, 200);
    const href = fameLink(p.creditHref);
    if (credit) out.credit = credit;
    if (href) out.creditHref = href;
    const fit = fameFit(p.fit);
    if (fit) out.fit = fit;
  }
  const blurb = str(p.blurb, MAX_BLURB);
  if (blurb) out.blurb = blurb;
  const stats = (Array.isArray(p.stats) ? p.stats : []).filter((s) => s && typeof s === 'object')
    .map((s) => ({ label: str(s.label, 40), value: str(s.value, 60) })).filter((s) => s.label && s.value);
  if (stats.length) out.stats = stats.slice(0, MAX_STATS);
  const links = (Array.isArray(p.links) ? p.links : []).filter((l) => l && typeof l === 'object')
    .map((l) => ({ label: str(l.label, 60), href: fameLink(l.href) })).filter((l) => l.href)
    .map((l) => ({ label: l.label || new URL(l.href).hostname.replace(/^www\./, ''), href: l.href }));
  if (links.length) out.links = links.slice(0, MAX_LINKS);
  const music = (Array.isArray(p.music) ? p.music : []).map(fameTune).filter(Boolean);
  if (music.length) out.music = music.slice(0, MAX_TUNES);
  return out;
}

export function cleanFame(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.classes)) return 'no classes';
  if (data.classes.length > MAX_CLASSES) return 'too many classes';
  const years = new Set();
  const classes = [];
  for (const c of data.classes) {
    if (!c || typeof c !== 'object') return 'bad class';
    const year = Number(c.year);
    if (!Number.isInteger(year) || year < 2000 || year > 2200) return 'A class has no year';
    if (years.has(year)) return `Two classes of ${year}`;
    years.add(year);
    const reveal = revealOf(c.reveal);
    if (reveal === null) return `The class of ${year}'s reveal is not a time`;
    if (c.sealed === true) {
      const count = Number(c.count);
      classes.push({ year, reveal, sealed: true, count: Number.isInteger(count) && count >= 0 && count <= MAX_INDUCTEES ? count : 0 });
      continue;
    }
    const list = Array.isArray(c.inductees) ? c.inductees : [];
    if (list.length > MAX_INDUCTEES) return `Too many inductees in the class of ${year}`;
    const ids = new Set();
    const inductees = [];
    for (const p of list) {
      if (!p || typeof p !== 'object') return `bad inductee in the class of ${year}`;
      const why = inducteeProblem(p);
      if (why) return why;
      if (!ID.test(p.id) || ids.has(p.id)) return `bad inductee id: ${str(p.name, 80)}`;
      ids.add(p.id);
      inductees.push(inductee(p));
    }
    classes.push({ year, reveal, inductees });
  }
  classes.sort((a, b) => b.year - a.year);
  return { classes };
}

/* The studio's draft as it would be published: inductees with nothing in them left out, and each
   given an id from its name (unique in its class). The Hall of Fame's ?preview reads it this way too. */
export function fromEditor(draft) {
  const out = JSON.parse(JSON.stringify(draft || {}));
  for (const c of Array.isArray(out.classes) ? out.classes : []) {
    if (!c || !Array.isArray(c.inductees)) continue;
    c.inductees = c.inductees.filter((p) => p && (str(p.name, 80) || str(p.blurb, MAX_BLURB) || p.pic || p.music?.length));
    const ids = new Set();
    for (const p of c.inductees) {
      let id = ID.test(p.id) && !ids.has(p.id) ? p.id : slug(p.name);
      for (let n = 2; ids.has(id); n++) id = `${slug(p.name).slice(0, 36)}-${n}`;
      ids.add(p.id = id);
    }
  }
  return out;
}

/* Is the class shown yet? Revealed once its time has come; one with no time stays sealed. */
export const isOpen = (c, now = Date.now()) => !c.sealed && !!c.reveal && Date.parse(c.reveal) <= now;

/* What the public may see now: every class whose reveal has come, and of the others only the
   year, the reveal and how many. */
export function sealed(clean, now = Date.now()) {
  return {
    classes: clean.classes.map((c) => (isOpen(c, now) ? c
      : { year: c.year, reveal: c.reveal, sealed: true, count: c.sealed ? c.count : c.inductees.length })),
  };
}

/* A publish (clean) whose class comes sealed keeps that year's inductees from what was published
   before (old, cleaned, or anything else for nothing), so a sealed copy never wipes them. */
export function keepSealed(clean, old) {
  const was = old && Array.isArray(old.classes) ? old.classes : [];
  return { classes: clean.classes.map((c) => (c.sealed && was.find((o) => o.year === c.year && !o.sealed)) || c) };
}

/* The pictures uploaded from the studio that it shows (their ids). */
export function famePics(clean) {
  const out = [];
  for (const c of clean.classes) for (const p of c.inductees || []) {
    const m = LIVE_PIC.exec(p.pic || '');
    if (m) out.push(m[1]);
  }
  return out;
}
