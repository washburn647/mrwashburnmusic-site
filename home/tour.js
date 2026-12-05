/* The grown-ups' tour of the homepage: a Tour button by Sound on, on the grown-ups side only.
   It never opens by itself. Each stop lights up one thing on the page with a short card; a stop
   whose thing isn't on the page is passed by. Esc, ×, or a click outside the card ends it.
   Nothing is kept or sent. */

const STOPS = [
  { at: '[data-place="videos"]', title: 'Song Videos', say: ['Sing and move along with Mr. Washburn. Some videos listen for your child to sing back.'] },
  { title: 'Microphone', say: [
    'When the browser asks to use the microphone, choose Allow. The singing is checked on this device as it happens, and never sent anywhere.',
    'Chose Don’t Allow? Click the icon at the left of the address bar to change it. On iPhone or iPad: Settings › Apps › Safari › Microphone.'
  ] },
  { at: '[data-place="radio"]', title: 'Radio', say: ['Turn the dial to find a station, or add your own. The kids side’s radio plays only stations picked for kids.'] },
  { at: '[data-place="museum"]', title: 'Instrument Museum', say: ['Play every instrument in the hall, or take the audio tour together.'] },
  { at: '#switch', title: 'Kids side', say: ['Your child’s own page, with their games, videos and radio.'] },
  { at: '#bulletin', title: 'Email updates', say: ['News from Mr. Washburn. Every email has a link to unsubscribe.'] }
];

const $ = (id) => document.getElementById(id);
const button = $('tour');
const still = matchMedia('(prefers-reduced-motion: reduce)');

let stops = [];
let at = -1;
let parts = null;   // { shade, ring, card, title, text, count, back, next }

function el(tag, cls, ...kids) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  n.append(...kids);
  return n;
}

function shown(sel) {
  const n = sel && document.querySelector(sel);
  return n && n.getClientRects().length ? n : null;
}

function build() {
  const shade = el('div', 'tour-shade');
  const ring = el('div', 'tour-ring');
  const title = el('h2', 'tour-title');
  title.id = 'tour-title';
  const text = el('div', 'tour-text');
  const count = el('span', 'tour-count');
  const back = el('button', 'tour-back', 'Back');
  const next = el('button', 'tour-next');
  const close = el('button', 'tour-close', '×');
  for (const b of [back, next, close]) b.type = 'button';
  close.setAttribute('aria-label', 'Close tour');
  const card = el('div', 'tour-card', close, title, text, el('div', 'tour-foot', count, back, next));
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-labelledby', 'tour-title');
  shade.addEventListener('click', end);
  close.addEventListener('click', end);
  back.addEventListener('click', () => go(at - 1));
  next.addEventListener('click', () => (at === stops.length - 1 ? end() : go(at + 1)));
  document.body.append(shade, ring, card);
  return { shade, ring, card, title, text, count, back, next };
}

function start() {
  stops = STOPS.filter((s) => !s.at || shown(s.at));
  if (!stops.length) return;
  parts ||= build();
  document.body.classList.add('touring');
  addEventListener('keydown', key);
  addEventListener('resize', place);
  addEventListener('scroll', place, { passive: true });
  go(0);
}

function end() {
  if (at < 0) return;
  at = -1;
  document.body.classList.remove('touring');
  removeEventListener('keydown', key);
  removeEventListener('resize', place);
  removeEventListener('scroll', place);
  button.focus();
}

function key(e) {
  if (e.key === 'Escape') end();
  else if (e.key === 'ArrowRight' && at < stops.length - 1) go(at + 1);
  else if (e.key === 'ArrowLeft' && at > 0) go(at - 1);
}

function go(i) {
  at = Math.max(0, Math.min(stops.length - 1, i));
  const s = stops[at];
  parts.title.textContent = s.title;
  parts.text.replaceChildren(...s.say.map((t) => el('p', '', t)));
  parts.count.textContent = `${at + 1} of ${stops.length}`;
  parts.back.hidden = at === 0;
  parts.next.textContent = at === stops.length - 1 ? 'Done' : 'Next';
  const target = shown(s.at);
  if (target) target.scrollIntoView({ block: 'center', behavior: still.matches ? 'auto' : 'smooth' });
  place();
  parts.next.focus({ preventScroll: true });
}

/* The ring around the stop's thing, and the card under it, or over it if there's no room;
   on its own, the card sits in the middle. */
function place() {
  if (at < 0) return;
  const { ring, card } = parts;
  const target = shown(stops[at].at);
  ring.hidden = !target;
  card.classList.toggle('alone', !target);
  if (!target) { card.style.left = card.style.top = ''; return; }
  const r = target.getBoundingClientRect();
  const pad = 8;
  Object.assign(ring.style, { left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` });
  const w = card.offsetWidth;
  const h = card.offsetHeight;
  const gap = 18;
  const below = r.bottom + pad + gap;
  const top = below + h <= innerHeight - 8 || r.top - pad - gap - h < 8 ? below : r.top - pad - gap - h;
  const left = Math.max(10, Math.min(innerWidth - w - 10, r.left + r.width / 2 - w / 2));
  card.style.left = `${left}px`;
  card.style.top = `${Math.max(8, Math.min(innerHeight - h - 8, top))}px`;
}

button.addEventListener('click', start);
