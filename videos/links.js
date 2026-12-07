/* What an item's link is, for the video pages, the studio's editor and the Worker alike:
   - a YouTube link (any of its shapes; t= or start= keeps a start time) plays in YouTube's
     no-cookie player on the page;
   - a video file on this site (/videos/....mp4) plays on the page;
   - any other page on this site (an interactive player, /videos/echo/) opens on its own.
   Anything else, or a private page, is null. */

const YT_ID = /^[A-Za-z0-9_-]{11}$/;
export const PRIVATE = /^\/(studio|class|sub|api|songburner\/account)(\/|$)/;

function sitePath(s) {
  if (!s.startsWith('/') || s.startsWith('//') || s.length > 300 || /[\s\\<>"'`]/.test(s) || PRIVATE.test(s)) return null;
  return s;
}

function seconds(t) {
  if (!t) return 0;
  if (/^\d+s?$/.test(t)) return parseInt(t, 10);
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(t);
  return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0;
}

export function readLink(raw) {
  const s = String(raw == null ? '' : raw).trim();
  if (!s) return null;
  if (s.startsWith('/')) {
    const p = sitePath(s);
    if (!p) return null;
    if (/\.(mp4|webm|m4v)$/i.test(p.split(/[?#]/)[0])) return { kind: 'file', src: p, link: p };
    return { kind: 'page', href: p, link: p };
  }
  let u;
  try { u = new URL(s); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.replace(/^(www|m|music)\./, '');
  let id = '';
  if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (u.pathname === '/watch') id = u.searchParams.get('v') || '';
    else {
      const m = /^\/(embed|shorts|live|v)\/([^/]+)/.exec(u.pathname);
      if (m) id = m[2];
    }
  }
  if (!YT_ID.test(id)) return null;
  const start = seconds(u.searchParams.get('t') || u.searchParams.get('start') || '');
  return { kind: 'yt', id, start, link: `https://www.youtube.com/watch?v=${id}` + (start ? `&t=${start}` : '') };
}

/* A picture for an item's card: an image on this site. */
export function readPic(raw) {
  const s = String(raw == null ? '' : raw).trim();
  if (!s) return '';
  const p = sitePath(s);
  return p && /\.(png|jpe?g|webp|gif|svg)$/i.test(p.split(/[?#]/)[0]) ? p : null;
}

/* Where the song starts (seconds, to a tenth), for the fast-forward button over the intro:
   0 for none, null if it isn't a time. Takes a number, or text like 20.5, 0:20.5 or 1:05. */
export function readSkip(raw) {
  if (raw == null || raw === '' || raw === 0) return 0;
  let t = NaN;
  if (typeof raw === 'number') t = raw;
  else if (typeof raw === 'string') {
    const m = /^\s*(?:(\d{1,2}):)?(\d{1,4}(?:\.\d+)?)\s*$/.exec(raw);
    if (m && (!m[1] || +m[2] < 60)) t = (+m[1] || 0) * 60 + +m[2];
  }
  if (!Number.isFinite(t) || t < 0 || t > 3600) return null;
  return Math.round(t * 10) / 10;
}

/* The whole file, cleaned: only the fields the pages read, in range. Returns it, or what is
   wrong with it (a string). The Worker checks every publish with this. */
const ID = /^[a-z0-9-]{1,30}$/;
const COLOR = /^#[0-9a-fA-F]{6}$/;
export function cleanVideos(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.categories) || !data.categories.length) return 'no categories';
  if (data.categories.length > 16) return 'too many categories';
  const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const cats = [];
  const catIds = new Set();
  const itemIds = new Set();
  for (const c of data.categories) {
    if (!c || typeof c !== 'object' || !ID.test(c.id) || catIds.has(c.id)) return 'bad category id';
    catIds.add(c.id);
    const name = str(c.name, 40);
    if (!name) return `a category has no name`;
    const items = [];
    if (!Array.isArray(c.items || [])) return `bad items: ${name}`;
    if ((c.items || []).length > 300) return `too many items: ${name}`;
    for (const it of c.items || []) {
      if (!it || typeof it !== 'object' || !ID.test(it.id) || itemIds.has(it.id)) return `bad item id: ${name}`;
      itemIds.add(it.id);
      const title = str(it.title, 60);
      if (!title) return `an item has no title: ${name}`;
      const link = readLink(it.link);
      if (!link) return `not a YouTube link or a page on this site: ${title}`;
      const pic = readPic(it.pic);
      if (pic === null) return `not a picture on this site: ${title}`;
      const o = { id: it.id, title, link: link.link };
      const song = str(it.song, 60);
      if (song && song !== title) o.song = song;   // its name on the Class app's planner (progress.js)
      if (pic) o.pic = pic;
      if (it.hidden === true) o.hidden = true;   // not shown on Song Videos for now
      if (it.open === true) o.open = true;       // never locked for a grade (progress.js)
      const skip = readSkip(it.skip);
      if (skip === null) return `not a time in the video: ${title}`;
      if (skip && link.kind !== 'page') o.skip = skip;
      items.push(o);
    }
    cats.push({ id: c.id, name, icon: str(c.icon, 16), color: COLOR.test(c.color) ? c.color : '#5E7D4F', items });
  }
  return { categories: cats };
}
