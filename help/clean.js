/* The Help page's content (help.json, or what Kyle publishes from the studio's Help tool),
   cleaned: only the fields the page reads, in range. The Worker checks each publish with it, the
   page reads through it and the studio's editor checks with it. cleanHelp returns the content, or
   what is wrong with it (a string).

   - guides: the how-tos, in order. Each has an icon, a title and parts. A part may have a title,
     words (a blank line starts a new paragraph; lines starting "- " are a list), a picture (one
     on this site, or one uploaded from the studio) and a video (YouTube, played in its no-cookie
     player, or a video file on this site).
   - faq: questions and their answers (words as above). A question may have follow-up
     questions (more), each with its own answer, shown under its answer. */
import { readLink, readPic } from '../videos/links.js';
import { LIVE_PIC } from '../home/clean.js';

export const MAX_GUIDES = 24;
export const MAX_PARTS = 12;
export const MAX_FAQ = 60;
export const MAX_TEXT = 2000;
export const MAX_MORE = 12;   // follow-ups under one question

const ID = /^[a-z0-9-]{1,30}$/;
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/* A part's picture: uploaded from the studio or on this site; '' for none, null when neither. */
export function helpPic(v) {
  const s = str(v, 300);
  if (!s) return '';
  return LIVE_PIC.test(s) ? s : readPic(s);
}

/* A part's video: YouTube or a video file on this site; '' for none, null when neither. */
export function helpVideo(v) {
  const s = str(v, 300);
  if (!s) return '';
  const l = readLink(s);
  return l && (l.kind === 'yt' || l.kind === 'file') ? l.link : null;
}

/* What is wrong with a part, or ''. */
export function partProblem(p) {
  if (!str(p.title, 80) && !str(p.text, MAX_TEXT) && !str(p.pic, 300) && !str(p.video, 300)) return 'A part is empty';
  if (helpPic(p.pic) === null) return 'The picture is not one on this site';
  if (helpVideo(p.video) === null) return 'The video is not a YouTube link or a video on this site';
  return '';
}

export function cleanHelp(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.guides)) return 'no guides';
  if (data.guides.length > MAX_GUIDES) return 'too many guides';
  const guides = [];
  const ids = new Set();
  for (const g of data.guides) {
    if (!g || typeof g !== 'object' || !ID.test(g.id) || ids.has(g.id)) return 'bad guide id';
    const title = str(g.title, 60);
    if (!title) return 'a guide has no title';
    const list = Array.isArray(g.parts) ? g.parts : [];
    if (list.length > MAX_PARTS) return `too many parts: ${title}`;
    const parts = [];
    for (const p of list) {
      if (!p || typeof p !== 'object') return `bad part: ${title}`;
      const bad = partProblem(p);
      if (bad) return `${bad}: ${title}`;
      const o = {};
      if (str(p.title, 80)) o.title = str(p.title, 80);
      if (str(p.text, MAX_TEXT)) o.text = str(p.text, MAX_TEXT);
      if (helpPic(p.pic)) o.pic = helpPic(p.pic);
      if (helpVideo(p.video)) o.video = helpVideo(p.video);
      parts.push(o);
    }
    ids.add(g.id);
    guides.push({ id: g.id, icon: str(g.icon, 16), title, parts });
  }
  const faq = [];
  const qIds = new Set();
  const qs = Array.isArray(data.faq) ? data.faq : [];
  if (qs.length > MAX_FAQ) return 'too many questions';
  const one = (f) => {
    if (!f || typeof f !== 'object' || !ID.test(f.id) || qIds.has(f.id)) return 'bad question id';
    const q = str(f.q, 200);
    const a = str(f.a, MAX_TEXT);
    if (!q) return 'a question is empty';
    if (!a) return `no answer: ${q}`;
    qIds.add(f.id);
    return { id: f.id, q, a };
  };
  for (const f of qs) {
    const o = one(f);
    if (typeof o === 'string') return o;
    const more = Array.isArray(f.more) ? f.more : [];
    if (more.length > MAX_MORE) return `too many follow-ups: ${o.q}`;
    const list = [];
    for (const m of more) {
      const x = one(m);
      if (typeof x === 'string') return x;
      list.push(x);
    }
    if (list.length) o.more = list;
    faq.push(o);
  }
  return { guides, faq };
}

/* Every uploaded picture the content shows: their ids. */
export function helpPics(c) {
  return c.guides.flatMap((g) => g.parts.map((p) => LIVE_PIC.exec(p.pic || ''))).filter(Boolean).map((m) => m[1]);
}
