/* Help (/help/): the how-tos, as tiles, and the questions and answers under them. A tile opens
   its guide (#<id>); ‹ Help, or the browser's back, comes back. The words are in help.json, or
   what Kyle published from the studio's Help tool (/studio/help/, /api/live/help.json), which
   comes first; clean.js says what they may hold. ?preview shows the studio's unpublished draft,
   kept in this browser. Nothing here is kept or sent; a YouTube video loads only when its play
   button is tapped, in YouTube's no-cookie player. */
import { cleanHelp } from './clean.js';
import { readLink } from '../videos/links.js';

const COLORS = ['#E0A800', '#5E9E2E', '#0E9384', '#6B4FA8', '#D2468C', '#DC3B30', '#EC7F1A'];
const main = document.getElementById('main');
let C = { guides: [], faq: [] };

function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null) continue;
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v);
  }
  n.append(...kids.flat().filter((k) => k != null));
  return n;
}

async function load() {
  if (new URLSearchParams(location.search).has('preview')) {
    try {
      const d = cleanHelp(JSON.parse(localStorage.getItem('studio-help-draft') || 'null'));
      if (typeof d !== 'string') return d;
    } catch { /* none */ }
  }
  for (const u of ['/api/live/help.json', 'help.json']) {
    try {
      const r = await fetch(u, { cache: 'no-cache' });
      if (!r.ok) continue;
      const d = cleanHelp(await r.json());
      if (typeof d !== 'string') return d;
    } catch { /* next */ }
  }
  return null;
}

/* Words: a blank line starts a paragraph; lines starting "- " make a list. */
function words(text) {
  return (text || '').trim().split(/\n\s*\n/).filter((b) => b.trim()).map((b) => {
    const lines = b.trim().split('\n').map((l) => l.trim());
    if (lines.every((l) => l.startsWith('- '))) return el('ul', {}, lines.map((l) => el('li', {}, l.slice(2).trim())));
    return el('p', {}, lines.join('\n'));
  });
}

function video(link, title) {
  const v = readLink(link);
  if (!v) return null;
  if (v.kind === 'file') return el('video', { class: 'media', src: v.src, controls: '', preload: 'metadata', playsinline: '' });
  if (v.kind !== 'yt') return null;
  const box = el('div', { class: 'media yt' });
  box.append(el('button', { class: 'yt-play', type: 'button', 'aria-label': title ? `Play: ${title}` : 'Play the video', onclick: () => {
    const q = new URLSearchParams({ autoplay: '1', rel: '0', modestbranding: '1', playsinline: '1' });
    if (v.start) q.set('start', String(v.start));
    box.replaceChildren(el('iframe', {
      src: `https://www.youtube-nocookie.com/embed/${v.id}?${q}`, title: title || 'Video',
      allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: '', referrerpolicy: 'strict-origin-when-cross-origin'
    }));
  } }, el('i')));
  return box;
}

function hub() {
  document.title = 'Help · Mr. Washburn Music';
  const tiles = C.guides.map((g, i) => el('li', {},
    el('a', { class: 'tile', href: `#${g.id}`, style: `--c:${COLORS[(i * 3 + 5) % COLORS.length]}` },
      g.icon ? el('span', { class: 'tile-icon', 'aria-hidden': 'true' }, g.icon) : null,
      el('span', { class: 'tile-name' }, g.title))));
  const qa = (f, cls) => el('details', { class: cls, id: `q-${f.id}` },
    el('summary', {}, f.q), el('div', { class: 'answer' }, words(f.a), (f.more || []).map((m) => qa(m, 'qa more'))));
  const faq = C.faq.map((f) => qa(f, 'qa'));
  main.replaceChildren(
    ...(tiles.length ? [el('ul', { class: 'tiles', 'aria-label': 'How-tos' }, tiles)] : []),
    ...(faq.length ? [el('section', { class: 'faq', 'aria-labelledby': 'faq-title' }, el('h2', { id: 'faq-title' }, 'Questions'), faq)] : []));
}

function guide(g) {
  document.title = `${g.title} · Help · Mr. Washburn Music`;
  const i = C.guides.indexOf(g);
  main.replaceChildren(el('article', { class: 'guide', style: `--c:${COLORS[(i * 3 + 5) % COLORS.length]}` },
    el('a', { class: 'back', href: '#' }, '‹ Help'),
    el('h1', {}, g.icon ? el('span', { class: 'tile-icon', 'aria-hidden': 'true' }, g.icon) : null, g.title),
    g.parts.map((p) => el('section', { class: 'part' },
      p.title ? el('h2', {}, p.title) : null,
      words(p.text),
      p.pic ? el('img', { class: 'pic', src: p.pic, alt: '', loading: 'lazy' }) : null,
      p.video ? video(p.video, p.title || g.title) : null))));
}

function route() {
  const id = decodeURIComponent(location.hash.slice(1));
  const g = C.guides.find((x) => x.id === id);
  if (g) { guide(g); scrollTo(0, 0); return; }
  hub();
  const at = id && document.getElementById(id);
  // A follow-up opens with the question it follows.
  if (at) { for (let d = at.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; at.scrollIntoView(); }
}

C = (await load()) || C;
addEventListener('hashchange', route);
route();
