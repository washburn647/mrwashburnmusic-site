/* One step of a lesson, drawn from what Kyle set in the studio (clean.js has what each may hold).
   drawStep(step) gives the element, and leave() stops whatever the one on show is doing. */
import { readLink } from '../videos/links.js';
import { readNotes, readShape } from './clean.js';
import { makeNeck, matches, sounds } from './neck.js';
import { hush, play } from './sound.js';

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && k !== 'class') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid) el.append(kid);
  return el;
}
const listen = (raw, label = 'Listen') => h('button', { type: 'button', class: 'listen', 'aria-label': label, onclick: () => play(readNotes(raw) || []) }, '🔊');

function video(s) {
  const l = readLink(s.link);
  if (!l) return h('div', { class: 'screen wait' }, h('span', {}, '🎬'), h('p', {}, 'Video coming soon'));
  if (l.kind === 'file') return h('div', { class: 'screen' }, h('video', { src: l.src, controls: true, playsInline: true, preload: 'metadata' }));
  const q = new URLSearchParams({ rel: '0', playsinline: '1' });
  if (l.start) q.set('start', String(Math.floor(l.start)));
  return h('div', { class: 'screen' }, h('iframe', { src: `https://www.youtube-nocookie.com/embed/${l.id}?${q}`, title: s.title || 'Video',
    allow: 'encrypted-media; fullscreen; picture-in-picture', allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin' }));
}

/* The line under an exercise that says how it went; read out when it changes. */
const result = () => h('p', { class: 'result', role: 'status' });

function question(s) {
  const out = result();
  const answers = s.answers.map((a) => {
    const pick = h('button', { type: 'button', class: 'answer', onclick: () => {
      if (a.play && !a.text) play(readNotes(a.play) || []);
      for (const b of box.querySelectorAll('.answer')) b.classList.remove('right', 'wrong');
      pick.classList.add(a.right ? 'right' : 'wrong');
      out.textContent = a.right ? 'That’s it!' : 'Not that one. Try again.';
    } }, a.text || '🎵');
    return h('div', { class: 'choice' }, a.play ? listen(a.play, `Listen to ${a.text || 'this one'}`) : null, pick);
  });
  const box = h('div', { class: 'answers' }, answers);
  return [h('p', { class: 'ask' }, s.play ? listen(s.play) : null, h('span', {}, s.text)), box, out];
}

function neck(s) {
  const out = result();
  const n = makeNeck('xxxxxx', (now, midi) => { out.textContent = ''; if (midi != null) play([[midi]]); });
  return [s.text ? h('p', { class: 'ask' }, h('span', {}, s.text)) : null, n.el,
    h('button', { type: 'button', class: 'check', onclick: () => {
      const ok = matches(n.shape(), s.shape);
      n.mark(ok);
      out.textContent = ok ? 'That’s it!' : 'Not yet. Try again.';
      if (ok) play([sounds(s.shape)]);
    } }, 'Check'), out];
}

/* A tune from Notation Station, to read, to hear at any speed and to play along with, as in one that's been shared
   (notation/view.js). What draws it is only loaded once there's one to draw. */
let open = null;
export function leave() { hush(); open?.destroy(); open = null; }
const styled = (href) => document.querySelector(`link[href="${href}"]`) || new Promise((done, no) => { document.head.append(h('link', { rel: 'stylesheet', href, onload: done, onerror: no })); });
function music(s) {
  const host = h('div', { class: 'tune' }), me = open = { destroy() {} };
  Promise.all([import('/notation/view.js'), import('/notation/link.js').then(({ unpack }) => unpack(s.tune)), styled('/notation/editor.css')]).then(([{ view }, tune]) => {
    if (open === me) open = view(host, tune, { step: true, from: { v: '', is: '', on: s.on, wait: s.wait, song: s.song, chart: s.chart } });
  }).catch(() => host.replaceChildren(h('p', { class: 'result', role: 'status' }, 'The music couldn’t be loaded. Check the connection and open it again.')));
  return [s.text ? h('p', { class: 'ask' }, h('span', {}, s.text)) : null, host];
}

/* The listening itself isn't here yet: it will come from the site's tuner and metronome, so a mic
   step shows what to play and can be heard, and the student goes on. */
function mic(s) {
  const shape = s.check === 'chord' && readShape(s.shape) ? makeNeck(s.shape) : null;
  if (shape) shape.el.setAttribute('inert', '');
  const hear = s.check === 'chord' ? [sounds(s.shape)] : s.check === 'notes' ? readNotes(s.notes) || [] : null;
  return [h('p', { class: 'ask' }, hear ? h('button', { type: 'button', class: 'listen', 'aria-label': 'Listen', onclick: () => play(hear) }, '🔊') : null, h('span', {}, s.text || MIC_WORDS[s.check])),
    shape?.el, h('div', { class: 'mic-wait' }, h('span', {}, '🎤'), h('p', {}, 'Mic check coming soon'))];
}
export const MIC_WORDS = { tune: 'Tune all six strings.', notes: 'Play these notes.', strum: 'Strum on every beat.', chord: 'Play this chord.' };

export function drawStep(s) {
  leave();
  const kind = {
    video: () => video(s),
    words: () => [s.pic ? h('img', { class: 'pic', src: s.pic, alt: '' }) : null, ...(s.text || '').split(/\n{2,}/).filter((p) => p.trim()).map((p) => h('p', { class: 'para' }, p))],
    question: () => question(s),
    neck: () => neck(s),
    music: () => music(s),
    mic: () => mic(s),
    page: () => [s.text ? h('p', { class: 'para' }, s.text) : null, h('a', { class: 'check', href: s.link }, s.title || 'Open')],
  }[s.type];
  return h('section', { class: `step ${s.type}` }, s.title && s.type !== 'page' ? h('h2', {}, s.title) : null, kind());
}
