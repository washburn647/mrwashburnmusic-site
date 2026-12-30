/* The Old Time Corner's tunes, as the studio publishes them (/studio/oldtime/ →
   /api/live/oldtime.json) and the Worker checks them (cleanOldTime). The page and the studio read
   the same shape:
     { tunes: [{ id, title, key?, bpm, beats, start, reps?, bars?, secs, stems, mix?, parts, form, score?, from?, hidden? }] }
   - stems: one recording per instrument (INSTRUMENTS), all the same length and starting together.
     A file is one of the repo's (oldtime/audio/<name>.mp3) or one Kyle uploaded from the studio
     (/api/live/oldtime/<id>.mp3).
   - mix: where each instrument's slider starts, 0 to 1 (DEFAULT_LEVEL when left out).
   - bpm and beats (a measure's beats) and start (seconds to the first downbeat of the form) say
     where each measure falls. bars, if Kyle tapped them in the studio, are the measures' start
     times themselves (timing.js).
   - reps: a tune Kyle recorded in the studio, rep by rep to the click (studio/oldtime/record.js),
     { len (seconds in one time through), gap, tail (seconds the last one rings on), keep: { inst: how many },
     off?: { inst: [the keepers taken out, by their place] } }.
     Each recording is its intro rep (from the start, its first downbeat at start), then that many
     keepers, then its outro rep and the tail, each len long and (but the outro) gap seconds more of
     what came after it, to fade across. The page plays the intro, then each
     instrument's keepers in an order of its own, till End brings the outros (reps.js). form is
     once through.
   - parts: { name (A, B, C, A2...), chords (one per measure, as timing.js measureOf() reads it:
     "D G" for two in one, "D / / A" a beat a mark, "3/4 D" a measure of its own length), rows?,
     score? }. rows: how many measures are on each line of the chart, when Kyle wrote the part's
     phrases on lines of their own ([4, 5]). score: the part's measures in the sheet music
     ("1-8", "1-7, 9"), when they aren't simply the next ones.
   - form: the parts in the order they're played (["A", "A", "B", "B", ...]).
   - score: the sheet music (MusicXML), the repo's (oldtime/scores/<name>.musicxml) or uploaded
     (/api/live/oldtime/<id>.musicxml). from: the tune of Kyle's in Notation Station it's from,
     for the studio (notation/from.js).
   - hidden: published but not shown on the page. */

import { measureOf } from './timing.js';
import { cleanFrom } from '../notation/from.js';

export const INSTRUMENTS = ['fiddle', 'guitar', 'banjo', 'bass', 'dulcimer'];
export const NAMES = { fiddle: 'Fiddle', guitar: 'Guitar', banjo: 'Banjo', bass: 'Bass', dulcimer: 'Dulcimer' };
export const DEFAULT_LEVEL = 0.7;
export const TRY = 'oldtime-try';   // the studio's draft, for its Try (localStorage)
export const TUNE = /^[a-z0-9-]{1,60}$/;
export const UPLOAD = /^[0-9a-f]{16,32}$/;
export const PART = /^[A-Z][0-9']?$/;
export const BEATS = [2, 3, 4, 6];
const REPO_AUDIO = /^[\w-]+\.mp3$/;
const REPO_SCORE = /^[\w-]+\.musicxml$/;
const LIVE = /^\/api\/live\/oldtime\/([0-9a-f]{16,32})\.(mp3|musicxml)$/;
const RANGE = /^[\d\s,-]*$/;
export const CHORD_LEN = 32;
export const MOST_REPS = 24;    // keepers an instrument can have

/* The note a tune's key starts on, as the list groups them ("A mixolydian" and "Am" are A's), or ''. */
export function tonicOf(key) {
  const m = /^\s*([A-Ga-g])\s*([#♯b♭]?)/.exec(key || '');
  return m ? m[1].toUpperCase() + ({ '#': '♯', '♯': '♯', b: '♭', '♭': '♭' }[m[2]] || '') : '';
}
/* The tunes by key, A to G (flats before, sharps after each letter), in Kyle's order within each; those
   with no key last: [{ key, tunes }]. */
export function byKey(tunes) {
  const groups = new Map();
  for (const t of tunes) {
    const k = tonicOf(t.key);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(t);
  }
  const rank = (k) => (k ? 'ABCDEFG'.indexOf(k[0]) * 3 + (k[1] === '♭' ? 0 : k[1] === '♯' ? 2 : 1) : 99);
  return [...groups].sort((a, b) => rank(a[0]) - rank(b[0])).map(([key, list]) => ({ key, tunes: list }));
}

/* The upload id a file names, or null when it's one of the repo's. */
export function uploadOf(file) {
  const m = LIVE.exec(file || '');
  return m ? m[1] : null;
}

/* Where the page (/oldtime/) gets a file from. */
export const fileSrc = (file) => (uploadOf(file) ? file : /\.musicxml$/.test(file) ? `/oldtime/scores/${file}` : `/oldtime/audio/${file}`);

/* The parts a form names, in order: "AABB A2" → A A B B A2. */
export const formOf = (text) => String(text || '').toUpperCase().match(/[A-Z][0-9']?/g) || [];

/* The measures a part's score range names: "1-7, 9" → [1..7, 9]. [] when it says none. */
export function rangeOf(text) {
  const out = [];
  for (const bit of String(text || '').split(',')) {
    const m = /^\s*(\d{1,4})\s*(?:-\s*(\d{1,4}))?\s*$/.exec(bit);
    if (!m) continue;
    const a = Number(m[1]), b = m[2] ? Number(m[2]) : a;
    for (let n = a; n <= b && out.length < 256; n++) out.push(n);
  }
  return out;
}

const str = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');
const num = (v, lo, hi) => {
  const n = Number(v);
  return typeof v !== 'boolean' && v !== '' && v != null && Number.isFinite(n) && n >= lo && n <= hi ? n : null;
};
const round = (n, k = 1000) => Math.round(n * k) / k;

/* The cleaned tunes, or what is wrong with them. */
export function cleanOldTime(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.tunes)) return 'no tunes';
  if (data.tunes.length > 300) return 'too many tunes';
  const ids = new Set();
  const tunes = [];
  for (const t of data.tunes) {
    if (!t || typeof t !== 'object' || !TUNE.test(t.id) || ids.has(t.id)) return 'bad tune id';
    ids.add(t.id);
    const title = str(t.title, 80);
    if (!title) return 'a tune has no title';
    const secs = num(t.secs, 0.5, 3600);
    if (secs === null) return `no recording: ${title}`;
    const stems = {};
    for (const inst of INSTRUMENTS) {
      const f = str(t.stems?.[inst], 80);
      if (!f) continue;
      if (!(REPO_AUDIO.test(f) || (uploadOf(f) && f.endsWith('.mp3')))) return `bad recording: ${title}`;
      stems[inst] = f;
    }
    if (!Object.keys(stems).length) return `no recording: ${title}`;
    const bpm = num(t.bpm, 30, 320);
    if (bpm === null) return `no tempo: ${title}`;
    const beats = BEATS.includes(Number(t.beats)) ? Number(t.beats) : null;
    if (!beats) return `no beats: ${title}`;
    const start = num(t.start, 0, secs);
    if (start === null) return `no start: ${title}`;
    if (!Array.isArray(t.parts) || !t.parts.length || t.parts.length > 12) return `no parts: ${title}`;
    const parts = [];
    const names = new Set();
    for (const p of t.parts) {
      if (!p || typeof p !== 'object' || !PART.test(p.name) || names.has(p.name)) return `bad part: ${title}`;
      names.add(p.name);
      if (!Array.isArray(p.chords) || !p.chords.length || p.chords.length > 64) return `bad part: ${title}`;
      const o = { name: p.name, chords: p.chords.map((c) => str(c, CHORD_LEN)) };
      if (o.chords.some((c) => !measureOf(c, 4))) return `bad chords: ${title}, part ${p.name}`;
      if (Array.isArray(p.rows) && p.rows.length > 1) {
        const rows = p.rows.map((n) => num(n, 1, 64));
        if (rows.some((n) => n === null || !Number.isInteger(n)) || rows.reduce((a, b) => a + b, 0) !== o.chords.length) return `bad part: ${title}`;
        o.rows = rows;
      }
      const score = str(p.score, 40);
      if (score && RANGE.test(score) && rangeOf(score).length) o.score = score;
      parts.push(o);
    }
    const form = (Array.isArray(t.form) ? t.form : []).filter((n) => typeof n === 'string');
    if (!form.length || form.length > 200 || !form.every((n) => names.has(n))) return `bad form: ${title}`;
    const o = { id: t.id, title };
    const key = str(t.key, 12);
    if (key) o.key = key;
    o.bpm = round(bpm, 100);
    o.beats = beats;
    o.start = round(start);
    if (t.reps != null) {
      const r = t.reps;
      const len = num(r?.len, 1, 600), tail = num(r?.tail ?? 0, 0, 20), gap = num(r?.gap ?? 0, 0, 0.5);
      if (len === null || tail === null || gap === null || !r.keep || typeof r.keep !== 'object' || start > 30) return `bad reps: ${title}`;
      const keep = {};
      for (const inst of Object.keys(stems)) {
        const n = num(r.keep[inst], 1, MOST_REPS);
        if (n === null || !Number.isInteger(n)) return `bad reps: ${title}`;
        keep[inst] = n;
      }
      // Keepers Kyle took out (their place among the instrument's keepers): never all of them.
      const off = {};
      for (const inst of Object.keys(keep)) {
        const list = r.off?.[inst];
        if (list == null) continue;
        if (!Array.isArray(list) || list.some((x) => !Number.isInteger(x) || x < 0 || x >= keep[inst]) || new Set(list).size !== list.length || list.length >= keep[inst]) return `bad reps: ${title}`;
        if (list.length) off[inst] = [...list].sort((a, b) => a - b);
      }
      o.reps = { len: round(len, 10000), gap: round(gap), tail: round(tail, 100), keep };
      if (Object.keys(off).length) o.reps.off = off;
    }
    if (Array.isArray(t.bars) && t.bars.length >= 2 && !o.reps) {
      const bars = t.bars.map((b) => num(b, 0, secs));
      if (bars.length > 2000 || bars.some((b, i) => b === null || (i && b <= bars[i - 1]))) return `bad measures: ${title}`;
      o.bars = bars.map((b) => round(b));
    }
    o.secs = round(secs, 100);
    o.stems = stems;
    const mix = {};
    for (const inst of Object.keys(stems)) {
      const v = num(t.mix?.[inst], 0, 1);
      if (v !== null && v !== DEFAULT_LEVEL) mix[inst] = round(v, 100);
    }
    if (Object.keys(mix).length) o.mix = mix;
    o.parts = parts;
    o.form = form;
    const score = str(t.score, 80);
    if (score) {
      if (!(REPO_SCORE.test(score) || (uploadOf(score) && score.endsWith('.musicxml')))) return `bad sheet music: ${title}`;
      o.score = score;
      const from = cleanFrom(t.from);
      if (from) o.from = from;
    }
    if (t.hidden === true) o.hidden = true;
    tunes.push(o);
  }
  return { tunes };
}

/* Every upload the tunes use, as the Worker keeps them: <id>.mp3, <id>.musicxml. */
export const uploadsOf = (clean) => clean.tunes.flatMap((t) => [...Object.values(t.stems), t.score || ''])
  .map((f) => LIVE.exec(f)).filter(Boolean).map((m) => `${m[1]}.${m[2]}`);
