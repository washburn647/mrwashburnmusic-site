/* The studio's hub: each section (sections.js) with its apps and tools. A section with new page
   feedback (/studio/feedback/) shows how many in a bubble by its name, and the Feedback section
   shows them all. */
import { SECTIONS, toolHref, FEEDBACK_PARTS } from './sections.js';
import { h } from './dom.js';

const list = document.getElementById('sections');
list.replaceChildren(...SECTIONS.map((s) => {
  const sec = h('section', { class: 'sec', id: s.id, 'aria-labelledby': `${s.id}-name` },
    h('h2', { id: `${s.id}-name` }, s.name),
    h('ul', {},
      (s.apps || []).map((a) => h('li', {}, h('a', { class: 'app', href: a.href },
        a.img ? h('img', { src: a.img, alt: '' }) : h('span', { class: 'glyph', 'aria-hidden': 'true' }, a.icon),
        h('span', { class: 'name' }, a.name),
        h('span', { class: 'go', 'aria-hidden': 'true' }, '↗')))),
      s.tools.map((t) => h('li', {}, h('a', { class: 'tool', href: toolHref(t) },
        h('span', { class: 'glyph', 'aria-hidden': 'true' }, t.icon),
        h('span', { class: 'name' }, t.name))))));
  sec.style.setProperty('--tint', s.tint);
  return sec;
}));
if (location.hash) {
  const id = location.hash.slice(1);
  const to = SECTIONS.find((s) => s.id === id || (s.was || []).includes(id))?.id || id;
  document.getElementById(to)?.scrollIntoView({ block: 'start' });
}

/* New page feedback, per section. */
fetch('/studio/api/feedback/counts').then((r) => (r.ok ? r.json() : null)).then((j) => {
  const counts = j?.counts || {};
  const bubble = (id, n, to) => {
    const name = document.getElementById(`${id}-name`);
    if (!name || !n) return;
    name.append(h('a', { class: 'fb-bubble', href: to, title: `${n} new feedback`, 'aria-label': `${n} new feedback` }, String(n)));
  };
  let all = 0;
  for (const p of FEEDBACK_PARTS) {
    const n = counts[p] || 0;
    all += n;
    if (p !== 'other') bubble(p, n, `/studio/feedback/#${p}`);
  }
  bubble('feedback', all, '/studio/feedback/');
}).catch(() => {});
