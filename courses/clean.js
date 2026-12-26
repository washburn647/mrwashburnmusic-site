/* What a course may hold, for the course pages, the studio's editor and the Worker alike.
   cleanCourses returns the file with only the fields the pages read, or what is wrong with it (a
   string).

   A course is a map of tiles:
   - Its place: x and w count half columns (a tile is 2 wide, so a song can sit across two
     branches), y counts rows.
   - kind: 'lesson', 'song' (filled in on the map) or 'label' (a branch's name: nothing to open).
   - next: the tiles its lines go to. The lines suggest an order; nothing is ever locked.
   - branch: one of the course's branches, which gives the tile its colour.
   - soon: on the map, dashed, but not open yet.
   - steps: what the lesson goes through, in order (STEPS below).
   A lesson's id never changes once it's published: a student's stars are kept by it. */
import { readLink, readPic, PRIVATE } from '../videos/links.js';
import { cleanFrom } from '../notation/from.js';

export const KINDS = ['lesson', 'song', 'label'];
export const STEPS = ['video', 'words', 'question', 'neck', 'music', 'mic', 'page'];
export const MIC = ['tune', 'notes', 'strum', 'chord'];
export const COLS = 16;   // half columns
export const ROWS = 80;
export const MAX = { courses: 12, tiles: 200, branches: 12, steps: 30, answers: 6, next: 12 };
/* A tune, as the text of its link (notation/link.js), and what a student plays along on (notation/along.js): 'own' is
   whatever it has tab or fingerings for. */
const TUNE = /^[az][\w-]{8,24000}$/;
export const ALONG = ['own', 'piano', 'bars'];

const ID = /^[a-z0-9-]{1,40}$/;
const NOTES = 200;   // characters of notes
const COLOR = /^#[0-9a-fA-F]{6}$/;
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/* Notes to play, one after another with spaces between ("E2 A2 D3"), or together with + between
   ("C3+E3+G3"): a list of groups of MIDI numbers, [] for none, null when it isn't notes. */
const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function readNotes(raw) {
  const s = str(raw, NOTES);
  if (!s) return [];
  const out = [];
  for (const group of s.split(/[\s,]+/)) {
    const notes = group.split('+').map((w) => {
      const m = /^([A-Ga-g])([#b]?)([1-6])$/.exec(w);
      return m ? 12 * (+m[3] + 1) + LETTER[m[1].toUpperCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) : null;
    });
    if (notes.includes(null) || notes.length > 6) return null;
    out.push(notes);
  }
  return out.length <= 32 ? out : null;
}

/* Places on the neck, one for each string from the low E, as chord books write them: x32010.
   Six of x (not used), 0 (open) or a fret. Null when it isn't. */
export const FRETS = 5;
export const readShape = (raw) => (typeof raw === 'string' && /^[x0-5]{6}$/.test(raw) ? [...raw].map((c) => (c === 'x' ? -1 : +c)) : null);

/* A page on this site a step opens, or null. */
export function sitePage(raw) {
  const l = readLink(raw);
  return l && l.kind === 'page' && !PRIVATE.test(l.href) ? l.href : null;
}

/* What a step still needs before it can go on the site, '' for nothing. A video may wait for its
   link: the lesson says it's coming. */
export function stepProblem(s) {
  if (!s || !STEPS.includes(s.type)) return 'Not a step';
  if (s.type === 'video' && str(s.link, 300)) {
    const l = readLink(s.link);
    if (!l || l.kind === 'page') return 'A YouTube link, or a video on this site';
  }
  if (s.type === 'words') {
    if (!str(s.text, 2000) && !str(s.pic, 300)) return 'Needs words or a picture';
    if (readPic(s.pic) === null) return 'Not a picture on this site';
  }
  if (s.type === 'question') {
    if (!str(s.text, 300)) return 'Needs a question';
    if (readNotes(s.play) === null) return 'Notes look like E2 A2, or C3+E3+G3 together';
    const a = Array.isArray(s.answers) ? s.answers : [];
    if (a.length < 2) return 'Needs two answers';
    if (a.some((x) => !x || (!str(x.text, 80) && !str(x.play, NOTES)))) return 'An answer is empty';
    if (a.some((x) => readNotes(x.play) === null)) return 'Notes look like E2 A2, or C3+E3+G3 together';
    if (a.filter((x) => x.right === true).length !== 1) return 'Pick the right answer';
  }
  if (s.type === 'neck') {
    const at = readShape(s.shape);
    if (!at || at.every((f) => f < 0)) return 'Tap the right places on the neck';
  }
  if (s.type === 'music' && !TUNE.test(s.tune)) return 'Pick a tune';
  if (s.type === 'mic') {
    if (!MIC.includes(s.check)) return 'Pick what to listen for';
    const n = readNotes(s.notes);
    if (s.check === 'notes' && !(n && n.length)) return 'Notes look like E2 A2, or C3+E3+G3 together';
    if (s.check === 'chord' && !(readShape(s.shape) || []).some((f) => f >= 0)) return 'Tap the chord on the neck';
  }
  if (s.type === 'page' && !sitePage(s.link)) return 'A page on this site, starting with /';
  return '';
}

function cleanStep(s) {
  const o = { type: s.type };
  const put = (k, v) => { if (v) o[k] = v; };
  put('title', str(s.title, 80));
  if (s.type === 'video') put('link', readLink(s.link)?.link);
  if (s.type === 'words') { put('text', str(s.text, 2000)); put('pic', readPic(s.pic)); }
  if (s.type === 'question') {
    o.text = str(s.text, 300);
    put('play', str(s.play, NOTES));
    o.answers = s.answers.slice(0, MAX.answers).map((a) => {
      const x = {};
      if (str(a.text, 80)) x.text = str(a.text, 80);
      if (str(a.play, NOTES)) x.play = str(a.play, NOTES);
      if (a.right === true) x.right = true;
      return x;
    });
  }
  if (s.type === 'neck') { put('text', str(s.text, 300)); o.shape = s.shape; }
  if (s.type === 'music') {
    put('text', str(s.text, 300));
    o.tune = s.tune;
    put('from', cleanFrom(s.from));
    if (s.song === true) o.song = true;
    else if (s.chart === true) o.chart = true;
    if (ALONG.includes(s.on)) { o.on = s.on; if (s.wait === true) o.wait = true; }
  }
  if (s.type === 'mic') {
    o.check = s.check;
    put('text', str(s.text, 300));
    if (s.check === 'notes') o.notes = str(s.notes, NOTES);
    if (s.check === 'chord') o.shape = s.shape;
    if (s.check === 'strum') o.bpm = Math.min(200, Math.max(40, Math.round(Number(s.bpm)) || 80));
  }
  if (s.type === 'page') { put('text', str(s.text, 300)); o.link = sitePage(s.link); }
  return o;
}

export function cleanCourses(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.courses)) return 'no courses';
  if (data.courses.length > MAX.courses) return 'too many courses';
  const courses = [];
  const ids = new Set();
  for (const c of data.courses) {
    if (!c || typeof c !== 'object' || !ID.test(c.id) || ids.has(c.id)) return 'bad course id';
    ids.add(c.id);
    const name = str(c.name, 40);
    if (!name) return 'a course has no name';
    const course = { id: c.id, name, icon: str(c.icon, 16) };
    if (c.soon === true) course.soon = true;

    const list = Array.isArray(c.branches) ? c.branches : [];
    if (list.length > MAX.branches) return `too many branches: ${name}`;
    const branches = new Set();
    course.branches = [];
    for (const b of list) {
      if (!b || !ID.test(b.id) || branches.has(b.id)) return `bad branch id: ${name}`;
      if (!str(b.name, 30)) return `a branch has no name: ${name}`;
      branches.add(b.id);
      course.branches.push({ id: b.id, name: str(b.name, 30), color: COLOR.test(b.color) ? b.color : '#5E7D4F' });
    }

    const tiles = Array.isArray(c.tiles) ? c.tiles : [];
    if (tiles.length > MAX.tiles) return `too many lessons: ${name}`;
    const have = new Set();
    for (const t of tiles) {
      if (!t || !ID.test(t.id) || have.has(t.id)) return `bad lesson id: ${name}`;
      have.add(t.id);
    }
    course.tiles = [];
    for (const t of tiles) {
      const title = str(t.title, 60);
      if (!title) return `a lesson has no name: ${name}`;
      const whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
      if (!whole(t.w, 2, COLS) || !whole(t.x, 0, COLS - t.w) || !whole(t.y, 0, ROWS - 1)) return `off the map: ${title}`;
      const o = { id: t.id, title, kind: KINDS.includes(t.kind) ? t.kind : 'lesson', x: t.x, y: t.y, w: t.w };
      if (str(t.icon, 16)) o.icon = str(t.icon, 16);
      if (branches.has(t.branch)) o.branch = t.branch;
      if (t.soon === true) o.soon = true;
      o.next = [...new Set(Array.isArray(t.next) ? t.next : [])].filter((id) => id !== t.id && have.has(id)).slice(0, MAX.next);
      if (o.kind !== 'label') {
        const steps = Array.isArray(t.steps) ? t.steps : [];
        if (steps.length > MAX.steps) return `too many steps: ${title}`;
        for (const s of steps) {
          const bad = stepProblem(s);
          if (bad) return `${title}: ${bad}`;
        }
        o.steps = steps.map(cleanStep);
      }
      course.tiles.push(o);
    }
    courses.push(course);
  }
  return { courses };
}

/* The ids of the uploaded pictures it shows (/api/live/pic/). */
export function coursePics(data) {
  const out = [];
  for (const c of data.courses) for (const t of c.tiles) for (const s of t.steps || []) {
    const m = /^\/api\/live\/pic\/([0-9a-f]{16,32})\.jpg$/.exec(s.pic || '');
    if (m) out.push(m[1]);
  }
  return [...new Set(out)];
}

/* The lessons that come before a tile, through any branch name between them. */
export function before(tiles, id, seen = new Set()) {
  const out = [];
  for (const t of tiles) {
    if (!(t.next || []).includes(id) || seen.has(t.id)) continue;
    seen.add(t.id);
    if (t.kind === 'label') out.push(...before(tiles, t.id, seen));
    else out.push(t);
  }
  return out;
}

/* The lessons to do next: open, not done, with every open lesson before them done. */
export function upNext(tiles, done) {
  return tiles.filter((t) => t.kind !== 'label' && !t.soon && !done.has(t.id)
    && before(tiles, t.id).every((b) => b.soon || done.has(b.id)));
}
