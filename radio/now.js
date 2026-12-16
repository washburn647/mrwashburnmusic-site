/* What a station is playing, for both radios (the Worker's radioNow in worker/index.js asks the
   station; this file says where to ask and what may be shown).
   A few stations say it best on their own sites, album too (SomaFM, Radio Paradise, KEXP); the
   rest put "Artist - Title" in their stream (Icecast's StreamTitle). Students see this, so a
   song whose title, artist or album holds a rude word (games/scores.js's lists), is marked
   explicit or has a word starred out shows nothing at all. */
import { rude } from '../games/scores.js';

const MAX = 100;

/** Where a stream's own station says what's on: { kind, id } or null (read the stream). */
export function nowSource(url) {
  let u;
  try { u = new URL(url); } catch { return null; }
  const soma = /^ice\d*\.somafm\.com$/.test(u.hostname) && /^\/([a-z0-9]+)-\d+-/.exec(u.pathname);
  if (soma) return { kind: 'soma', id: soma[1] };
  if (u.hostname === 'stream.radioparadise.com') {
    const name = u.pathname.slice(1).split('-')[0];
    const chan = { aac: 0, mp3: 0, flac: 0, mellow: 1, rock: 2, global: 3 }[name];
    if (chan != null) return { kind: 'rp', id: chan };
  }
  if (/^kexp[\w-]*\.streamguys1\.com$/.test(u.hostname)) return { kind: 'kexp' };
  return null;
}

/** Icecast's StreamTitle split into artist and title (most send "Artist - Title"). */
export function splitTitle(s) {
  const t = String(s || '').trim();
  const i = t.indexOf(' - ');
  if (i > 0) return { artist: t.slice(0, i), title: t.slice(i + 3) };
  return { title: t };
}

/* Words that are never all right, however they are joined to others (written one letter on, as
   scores.js writes its lists): so a compound or an ending can't slip one past. */
const STEMS = ['GVDL', 'TIJU', 'DVOU', 'OJHH', 'NPUIFSG', 'DPDLTVDL']
  .map((w) => w.replace(/[A-Z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 66 + 26) % 26) + 65)));
const ENDINGS = /(S|ES|ED|ER|ERS|IN|ING|INGS|Y|Z|HEAD|FACE)$/;

/** Whether this text holds a word students shouldn't see. */
export function unfit(text) {
  const s = String(text || '');
  if (/\bexplicit\b|parental advisory|\bnsfw\b/i.test(s)) return true;
  if (/[a-z]\*+[a-z]?|\*{2,}/i.test(s)) return true;               // f**k, s***
  const flat = s.toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  for (const word of flat.split(/[^A-Z]+/)) {
    if (word.length < 3) continue;
    if (STEMS.some((w) => word.includes(w))) return true;
    if (rude(word)) return true;
    const stem = word.replace(ENDINGS, '');
    if (stem !== word && stem.length >= 3 && rude(stem)) return true;
  }
  return false;
}

// a station's own words, not a song: its name and web address, an ad, a show between songs
const JUNK = /https?:|www\.|\.(com|org|net|fm|ch|de|uk)\b|^\s*(unknown|advert|commercial|station id|spot block)/i;

/** What can be shown: { title, artist, album } with only the parts there are, or {}. */
export function cleanNow(o) {
  const tidy = (v) => String(v || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX);
  const out = {};
  for (const k of ['title', 'artist', 'album']) {
    const v = tidy(o && o[k]);
    if (v && !JUNK.test(v)) out[k] = v;
  }
  if (!out.title) return {};
  if (Object.values(out).some(unfit)) return {};
  return out;
}
