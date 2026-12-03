/* The homepage's content (home.json, or what Kyle publishes from the studio), cleaned: only the
   fields the page reads, in range, every link on this site's public pages. The Worker checks each
   publish with it and the homepage reads through it. cleanHome returns the content, or what is
   wrong with it (a string).

   - places: the site's sections, for the grid under the tune maker. A place with a link is open;
     without one it says "Coming soon".
   - kids, grownups: each side's words, and which places its grid shows, in order.
   - tunes: the tune maker's songs. A note's n is its place on the staff (0 the bottom line, 1 the
     space above it, and so on, from middle C at -2 to the A at 10); beats is its length.
   - posts: the news column, newest first. A post shows on both sides, or on one (who).
   - photos: which of /home/photos/ show behind the top, and which part of each stays in view. */
import { readLink, readPic, PRIVATE } from '../videos/links.js';

export const LOW = -2;
export const HIGH = 10;
export const LENGTHS = [0.5, 1, 1.5, 2];
export const MAX_NOTES = 32;
export const WHO = ['all', 'kids', 'grownups'];

const ID = /^[a-z0-9-]{1,30}$/;
const PHOTO = /^[a-z0-9-]{1,40}\.(jpg|png|webp)$/;
const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/* A page on this site, '' for none, or null when it may not be linked. */
export function pageLink(v) {
  const s = str(v, 200);
  if (!s) return '';
  if (!s.startsWith('/') || s.startsWith('//') || /[\s\\<>"'`]/.test(s) || PRIVATE.test(s)) return null;
  return s;
}

/* A post's video: YouTube (played in its no-cookie player) or a video file on this site. */
export function postVideo(v) {
  const l = readLink(v);
  return l && (l.kind === 'yt' || l.kind === 'file') ? l : null;
}

export function goodDay(v) {
  const m = DAY.exec(typeof v === 'string' ? v : '');
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

export function cleanNotes(list) {
  if (!Array.isArray(list)) return 'no notes';
  if (list.length > MAX_NOTES) return 'too many notes';
  const notes = [];
  for (const x of list) {
    const n = Math.round(Number(x && x.n));
    if (!(n >= LOW && n <= HIGH)) return 'a note is too high or low';
    notes.push({ n, beats: LENGTHS.includes(Number(x.beats)) ? Number(x.beats) : 1 });
  }
  return notes;
}

export function cleanHome(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.places)) return 'no places';
  if (data.places.length > 60) return 'too many places';

  const places = [];
  const ids = new Set();
  for (const p of data.places) {
    if (!p || typeof p !== 'object' || !ID.test(p.id) || ids.has(p.id)) return 'bad place id';
    const name = str(p.name, 40);
    if (!name) return `a place has no name`;
    const o = { id: p.id, name, icon: str(p.icon, 16), about: str(p.about, 200) };
    for (const k of ['href', 'extraHref']) {
      const l = pageLink(p[k]);
      if (l === null) return `link must be a public page on this site: ${name}`;
      if (l) o[k] = l;
    }
    const label = str(p.extraLabel, 30);
    if (label && o.extraHref) o.extraLabel = label;
    else delete o.extraHref;
    ids.add(p.id);
    places.push(o);
  }

  // A side lists its places; an older file listed them as notes on a staff.
  const side = (s, name) => {
    if (!s || typeof s !== 'object') return `no ${name} side`;
    const list = Array.isArray(s.places) ? s.places : Array.isArray(s.notes) ? s.notes.map((x) => x && x.place) : [];
    const mine = [...new Set(list.filter((id) => ids.has(id)))].slice(0, 60);
    return { headline: str(s.headline, 80), lede: str(s.lede, 200), switch: str(s.switch, 20), places: mine };
  };
  const kids = side(data.kids, 'kids');
  if (typeof kids === 'string') return kids;
  const grownups = side(data.grownups, 'grown-ups');
  if (typeof grownups === 'string') return grownups;

  const tunes = [];
  const tuneIds = new Set();
  const tuneList = Array.isArray(data.tunes) ? data.tunes : [];
  if (tuneList.length > 12) return 'too many tunes';
  for (const t of tuneList) {
    if (!t || typeof t !== 'object' || !ID.test(t.id) || tuneIds.has(t.id)) return 'bad tune id';
    const name = str(t.name, 30);
    if (!name) return 'a tune has no name';
    const notes = cleanNotes(t.notes);
    if (typeof notes === 'string') return `${notes}: ${name}`;
    if (!notes.length) return `a tune has no notes: ${name}`;
    tuneIds.add(t.id);
    tunes.push({ id: t.id, name, notes });
  }

  const posts = [];
  const postIds = new Set();
  const postList = Array.isArray(data.posts) ? data.posts : [];
  if (postList.length > 60) return 'too many posts';
  for (const p of postList) {
    if (!p || typeof p !== 'object' || !ID.test(p.id) || postIds.has(p.id)) return 'bad post id';
    const title = str(p.title, 80);
    const text = str(p.text, 4000);
    if (!title && !text) return 'a post has no title or words';
    const what = title || text.slice(0, 30);
    if (!goodDay(p.date)) return `a post has no date: ${what}`;
    const o = { id: p.id, date: p.date, who: WHO.includes(p.who) ? p.who : 'all', title, text };
    if (str(p.video, 300)) {
      const v = postVideo(p.video);
      if (!v) return `not a YouTube link or a video on this site: ${what}`;
      o.video = v.link;
    }
    const pic = readPic(p.pic);
    if (pic === null) return `not a picture on this site: ${what}`;
    if (pic) o.pic = pic;
    postIds.add(p.id);
    posts.push(o);
  }

  const photos = [];
  for (const p of (Array.isArray(data.photos) ? data.photos : []).slice(0, 8)) {
    if (!p || !PHOTO.test(p.file)) return 'bad photo';
    photos.push({ file: p.file, y: Math.max(0, Math.min(100, Math.round(Number(p.y) || 0))) });
  }

  return {
    question: str(data.question, 80), kidButton: str(data.kidButton, 30), grownButton: str(data.grownButton, 30),
    sign: str(data.sign, 40), newsTitle: str(data.newsTitle, 40),
    places, kids, grownups, tunes, posts, photos
  };
}
