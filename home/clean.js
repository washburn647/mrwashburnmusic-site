/* The homepage's content (home.json and news.json, or what Kyle publishes from the studio),
   cleaned: only the fields the page reads, in range, every link on this site's public pages. The
   Worker checks each publish with it and the homepage reads through it. cleanHome and cleanNews
   return the content, or what is wrong with it (a string).

   - places: the site's sections, for the grid under the tune maker. A place with a link is open;
     without one it says "Coming soon". An open place may wear a tag (TAGS): Alpha or Beta. Tagged
     Coming soon (soon), a place keeps its link for Kyle, signed in to the studio, and says
     "Coming soon" to everyone else.
   - kids, grownups: each side's words, and which places its grid shows, in order.
   - tunes: the tune maker's songs. A note's n is its place on the staff (0 the bottom line, 1 the
     space above it, and so on, from middle C at -2 to the A at 10); beats is its length.
   - photos: which show behind the top (one in /home/photos/, or one uploaded from the studio), and
     which part of each stays in view. shuffle: true shows them in a new order on each visit.
   - tour: the grown-ups' tour (tour.js), its stops in order. Each has a title and words (a blank
     line starts a new paragraph), may point at something on the page (at: a place, the Kids
     button, Sound, Email updates, or nothing), and may show a picture (one of the drawings in
     /home/tour/, or one uploaded from the studio). A file from before the tour has none (undefined).
   - codes: secret codes. A tune written (or played) on the staff that holds a code's notes sets off
     what the code does (codes.js): words, notes flying, a tune, another page of this site.
   News (cleanNews), from the studio's News posts tool:
   - heading: over the news column.
   - posts: newest first. A post shows on both sides, or on one (who), and may have a video
     (YouTube or a video on this site), a picture (uploaded from the studio, or on this site)
     and a button to a page on this site (link, with its words in linkText). */
import { readLink, readPic, PRIVATE } from '../videos/links.js';

export const LOW = -2;
export const HIGH = 10;
export const LENGTHS = [0.5, 1, 1.5, 2];
export const MAX_NOTES = 32;
export const WHO = ['all', 'kids', 'grownups'];
export const TAGS = ['alpha', 'beta', 'soon'];
export const CODE_DOES = ['message', 'party', 'tune', 'go'];
export const CODE_NOTES = [3, 16];   // fewest and most notes in a secret code
export const CODE_STEPS = 4;          // most things one code does
export const TOUR_STOPS = 16;          // most stops in the tour
export const TOUR_AT = ['', 'switch', 'sound', 'bulletin'];   // and 'place:<id>'
export const TOUR_PICS = { '/home/tour/install-iphone.svg': 'iPhone or iPad', '/home/tour/install-android.svg': 'Android', '/home/tour/install-computer.svg': 'Computer or Chromebook' };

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
    if (TAGS.includes(p.tag)) o.tag = p.tag;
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

  const photos = [];
  for (const p of (Array.isArray(data.photos) ? data.photos : []).slice(0, 16)) {
    if (!p || !(PHOTO.test(p.file) || LIVE_PIC.test(p.file))) return 'bad photo';
    photos.push({ file: p.file, y: Math.max(0, Math.min(100, Math.round(Number(p.y) || 0))) });
  }

  const codes = [];
  const codeIds = new Set();
  const codeList = Array.isArray(data.codes) ? data.codes : [];
  if (codeList.length > 24) return 'too many secret codes';
  for (const c of codeList) {
    if (!c || typeof c !== 'object' || !ID.test(c.id) || codeIds.has(c.id)) return 'bad code id';
    const bad = codeProblem(c, tunes);
    if (bad) return `${bad}: ${str(c.name, 30) || 'a secret code'}`;
    codeIds.add(c.id);
    codes.push(cleanCode(c));
  }

  let tour;
  if (Array.isArray(data.tour)) {
    if (data.tour.length > TOUR_STOPS) return 'too many tour stops';
    tour = [];
    const stopIds = new Set();
    for (const t of data.tour) {
      if (!t || typeof t !== 'object' || !ID.test(t.id) || stopIds.has(t.id)) return 'bad tour stop id';
      const bad = tourProblem(t, ids);
      if (bad) return `${bad}: ${str(t.title, 40) || 'a tour stop'}`;
      stopIds.add(t.id);
      const o = { id: t.id, title: str(t.title, 40), text: str(t.text, 600) };
      if (str(t.at, 40)) o.at = str(t.at, 40);
      if (str(t.pic, 300)) o.pic = str(t.pic, 300);
      tour.push(o);
    }
  }

  const out = {
    question: str(data.question, 80), kidButton: str(data.kidButton, 30), grownButton: str(data.grownButton, 30),
    sign: str(data.sign, 40), places, kids, grownups, tunes, codes, photos
  };
  if (data.shuffle === true) out.shuffle = true;
  if (tour) out.tour = tour;
  return out;
}

/* What is wrong with a tour stop, or ''. placeIds: the places it may point at. */
export function tourProblem(t, placeIds) {
  if (!str(t.title, 40)) return 'Needs a title';
  const at = str(t.at, 40);
  if (at && !TOUR_AT.includes(at) && !(at.startsWith('place:') && placeIds.has(at.slice(6)))) return 'Points at something not on the page';
  const pic = str(t.pic, 300);
  if (pic && !(pic in TOUR_PICS) && !LIVE_PIC.test(pic)) return 'The picture is not one of the drawings or an uploaded picture';
  return '';
}

/* What is wrong with a secret code, or ''. tunes: the tunes it may play. */
export function codeProblem(c, tunes) {
  if (!str(c.name, 30)) return 'Needs a name';
  const notes = cleanNotes(c.notes);
  if (typeof notes === 'string') return notes;
  if (notes.length < CODE_NOTES[0]) return `Needs at least ${CODE_NOTES[0]} notes`;
  if (notes.length > CODE_NOTES[1]) return `At most ${CODE_NOTES[1]} notes`;
  const steps = Array.isArray(c.do) ? c.do : [];
  if (!steps.length) return 'Needs something to happen';
  if (steps.length > CODE_STEPS) return `At most ${CODE_STEPS} things`;
  for (const x of steps) {
    const kind = x && x.kind;
    if (!CODE_DOES.includes(kind)) return 'Something it does is unknown';
    if (kind === 'message' && !str(x.text, 120)) return 'The words are empty';
    if (kind === 'tune' && !tunes.some((t) => t.id === x.tune)) return 'Pick a tune';
    if (kind === 'go' && !pageLink(x.href)) return 'Go to a public page on this site';
  }
  return '';
}

/* A secret code with no problem, as the homepage reads it. */
function cleanCode(c) {
  return {
    id: c.id, name: str(c.name, 30), who: WHO.includes(c.who) ? c.who : 'all',
    when: c.when === 'played' ? 'played' : 'written', rhythm: c.rhythm === true, anyKey: c.anyKey === true,
    notes: cleanNotes(c.notes),
    do: c.do.map((x) => (x.kind === 'message' ? { kind: x.kind, text: str(x.text, 120) }
      : x.kind === 'tune' ? { kind: x.kind, tune: x.tune }
      : x.kind === 'go' ? { kind: x.kind, href: pageLink(x.href) } : { kind: x.kind }))
  };
}

/* Places added to the site after a homepage could have been published without them. Where the
   published homepage (c) has none of these, the repo's (repo) stands in, on the same sides, at
   the same spot. Taking one off a side's list keeps it off; deleting it brings it back. */
export const NEW_PLACES = ['help', 'donate', 'tools', 'notation'];
export function addNewPlaces(c, repo) {
  if (!c || !repo) return c;
  for (const id of NEW_PLACES) {
    const p = repo.places.find((x) => x.id === id);
    if (!p || c.places.some((x) => x.id === id)) continue;
    c.places.push(JSON.parse(JSON.stringify(p)));
    for (const side of ['kids', 'grownups']) {
      const at = repo[side].places.indexOf(id);
      if (at >= 0 && !c[side].places.includes(id)) c[side].places.splice(Math.min(at, c[side].places.length), 0, id);
    }
  }
  return c;
}

/* A post's picture: one uploaded from the studio (/api/live/pic/<id>.jpg) or one on this site;
   '' for none, null when it is neither. */
export const LIVE_PIC = /^\/api\/live\/pic\/([0-9a-f]{16,32})\.jpg$/;
export function postPic(v) {
  const s = str(v, 300);
  if (!s) return '';
  return LIVE_PIC.test(s) ? s : readPic(s);
}

export function postProblem(p) {
  const title = str(p.title, 80);
  const text = str(p.text, 4000);
  if (!title && !text) return 'Needs a title or words';
  if (!goodDay(p.date)) return 'Needs a date';
  if (str(p.video, 300) && !postVideo(p.video)) return 'The video is not a YouTube link or a video on this site';
  if (postPic(p.pic) === null) return 'The picture is not one on this site';
  if (pageLink(p.link) === null) return 'The link must be a public page on this site';
  return '';
}

export function cleanNews(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.posts)) return 'no posts';
  if (data.posts.length > 200) return 'too many posts';
  const posts = [];
  const ids = new Set();
  for (const p of data.posts) {
    if (!p || typeof p !== 'object' || !ID.test(p.id) || ids.has(p.id)) return 'bad post id';
    const bad = postProblem(p);
    if (bad) return `${bad}: ${str(p.title, 80) || str(p.text, 30)}`;
    const o = { id: p.id, date: p.date, who: WHO.includes(p.who) ? p.who : 'all', title: str(p.title, 80), text: str(p.text, 4000) };
    if (str(p.video, 300)) o.video = postVideo(p.video).link;
    const pic = postPic(p.pic);
    if (pic) o.pic = pic;
    const link = pageLink(p.link);
    if (link) { o.link = link; o.linkText = str(p.linkText, 40) || 'Have a look'; }
    ids.add(p.id);
    posts.push(o);
  }
  // Newest first; posts from the same day keep their order.
  posts.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return { heading: str(data.heading, 40), posts };
}
