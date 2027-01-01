/* A picture in its frame, a notehead on the Hall of Fame's staff or the big oval on an inductee's
   page, moved and zoomed as Kyle set it in the studio (fit: { x, y, zoom }, in percent; fameFit in
   clean.js). x and y are the point of the picture that stays put as the frame crops it (50 and 20
   as the page has always had it), in both frames. zoom is the note's: 100 fills it, less shows more
   of the picture, over a blurred copy of itself (a portrait crops hardest in a note, which is wider
   than it's tall); the big oval is always filled. The studio's preview uses this too. Styles: frame.css. */
import { FIT } from './clean.js';

/** The picture, as a span.pic to put in a frame; zoomed: whether the fit's zoom is for this frame (a note). */
export function framed(src, fit, zoomed = false) {
  const box = document.createElement('span');
  if (zoomed) box.dataset.zoomed = '';
  const img = document.createElement('img');
  box.className = 'pic';
  img.alt = '';
  img.loading = 'lazy';
  img.decoding = 'async';
  const shape = () => { if (img.naturalWidth) box.style.setProperty('--a', String(img.naturalWidth / img.naturalHeight)); };
  img.addEventListener('load', shape);
  img.src = src;
  box.append(img);
  shape();
  refit(box, fit);
  return box;
}

/** Moves and zooms a picture framed() made. */
export function refit(box, fit) {
  const f = { ...FIT, ...fit };
  box.style.setProperty('--fx', String(f.x / 100));
  box.style.setProperty('--fy', String(f.y / 100));
  const zoom = 'zoomed' in box.dataset ? f.zoom : 100;
  box.style.setProperty('--z', String(zoom / 100));
  const out = zoom < 100;
  box.classList.toggle('out', out);
  if (out) box.style.setProperty('--pic', `url("${box.querySelector('img').src}")`);
  else box.style.removeProperty('--pic');
}
