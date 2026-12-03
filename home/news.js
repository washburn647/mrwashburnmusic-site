/* A news post as the homepage shows it: its date, title, picture or video, and words. The studio's
   News posts tool shows the same, to see a post before it goes up.
   A YouTube video waits behind a play button, so nothing is asked of YouTube until it is pressed,
   and then it plays in YouTube's no-cookie player. */
import { postVideo } from './clean.js';

function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  node.append(...kids);
  return node;
}

export function day(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  if (!y || !m || !d) return '';
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

function video(link, title) {
  const v = postVideo(link);
  if (!v) return null;
  if (v.kind === 'file') return el('video', { class: 'post-video', src: v.src, controls: '', preload: 'metadata', playsinline: '' });
  const box = el('div', { class: 'post-video yt' });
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

/* p: { date, title, text, video?, pic? } */
export function postCard(p) {
  const words = p.text ? p.text.trim().split(/\n\s*\n/).map((t) => el('p', {}, t.trim())) : [];
  const media = [];
  if (p.pic) media.push(el('img', { class: 'post-pic', src: p.pic, alt: '', loading: 'lazy' }));
  if (p.video) { const v = video(p.video, p.title); if (v) media.push(v); }
  return el('article', { class: 'post' },
    el('time', { datetime: p.date }, day(p.date)),
    ...(p.title ? [el('h3', {}, p.title)] : []),
    ...media,
    ...words);
}
