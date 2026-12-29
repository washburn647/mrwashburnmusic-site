/* What the editor's page is built from: an element, and the pictures on its buttons; and what it
   remembers. */

export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...kids.flat().filter((x) => x != null && x !== false));
  return el;
}

/** What there is in a list to choose from: [[value, what it says]], or for a group of them [its name, [[value, …]]].
    on: the one that's chosen. */
export const choices = (list, on) => list.map(([k, says]) => (Array.isArray(says) ? h('optgroup', { label: k }, choices(says, on)) : h('option', { value: k, selected: String(k) === String(on) }, says)));

/** The same for something that's drawn, with only what's set on it (has) and what's in it. */
export function drawn(name, has, ...kids) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [k, v] of Object.entries(has)) el.setAttribute(k, v);
  el.append(...kids);
  return el;
}

/** What this device remembers for the editor (nothing, in a private window). */
export const remember = (name, value) => { try { localStorage.setItem(name, value); } catch { /* private window */ } };
export const recall = (name) => { try { return localStorage.getItem(name); } catch { return null; } };

/** Scrolls the page to keep something in sight, above the tools along the bottom (foot) and a
    tablet's own keyboard. */
export function keepInSight(el, foot) {
  const r = el.getBoundingClientRect(), view = window.visualViewport;
  const low = Math.min(foot.getBoundingClientRect().top, view.offsetTop + view.height);
  if (r.bottom > low - 10) scrollBy({ top: r.bottom - low + 40 });
  else if (r.top < 10) scrollBy({ top: r.top - 40 });
}

/** The bands that go along with the voices of a round after the first (round.js). */
export const voices = () => [2, 3, 4].map((k) => h('div', { class: `ns-voice v${k}`, hidden: true }));

/** After a press on a button or a menu, Space and Enter are the music's again rather than pressing it twice. */
export const letGoOf = (root) => root.addEventListener('pointerup', () => setTimeout(() => { const on = document.activeElement; if (root.contains(on) && on.matches('button:not(.ns-grip), summary') && !on.closest('dialog')) on.blur(); }));

/** Menus (<details>) that close when something else is pressed, or once something's chosen from them;
    those in stay have more than one thing to choose. Returns a function that closes them: true when
    any was open. */
export function menus(root, list, stay = []) {
  let inside = null;            // the menu that's being pressed in
  const away = (e) => { inside = list.find((x) => x.contains(e.target)); for (const x of list) if (x !== inside) x.open = false; }, onButton = (e) => !!e.target.closest('button');
  root.addEventListener('pointerdown', away);
  // From the keyboard; and before the button that's pressed opens one of its own.
  root.addEventListener('click', (e) => { if (onButton(e)) away(e); }, true);
  root.addEventListener('click', (e) => { if (inside && onButton(e) && !stay.includes(inside)) inside.open = false; });
  // Where the tools slide along, a menu that opens over them is told where they are; and one that would go off a side
  // of the screen moves back onto it.
  for (const x of list) x.addEventListener('toggle', () => {
    const [box] = x.querySelectorAll(':scope > div');
    x.style.setProperty('--up', `${innerHeight - x.getBoundingClientRect().top + 6}px`);
    box.style.translate = '';
    const { left, right } = box.getBoundingClientRect(), by = Math.min(0, Math.floor(document.documentElement.clientWidth - 8 - right)) || Math.max(0, Math.ceil(8 - left));
    if (x.open && by) box.style.translate = `${by}px`;
  });
  return () => { const open = list.filter((x) => x.open); for (const x of open) x.open = false; return open.length > 0; };
}

/** A box with something in it, over the page: resolves with what's chosen (choose(what)), or null. */
export function box(name, build, long) {
  return new Promise((done) => {
    let got = null;
    const el = h('dialog', { class: `ns-pick${long ? ' long' : ''}`, 'aria-label': name, onclick: (e) => { if (e.target === el) el.close(); }, onclose: () => { el.remove(); done(got); } });
    el.append(...build((what) => { got = what; el.close(); }), h('button', { type: 'button', class: 'ns-x', 'aria-label': 'Close', onclick: () => el.close() }, '×'));
    document.body.append(el);
    el.showModal();
    // A keyboard would come up over the list on a phone or tablet, before anyone has looked at it.
    if (long && matchMedia('(pointer: coarse)').matches) document.activeElement?.blur();
  });
}

/* ---- Pictures for the buttons ---- */
export function svg(box, body) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', box);
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = body;         // fixed drawings only, below
  return s;
}
const OPEN = 'fill="none" stroke="currentColor" stroke-width="2"', STEM = '<path d="M13.4 4h1.6v21h-1.6z"/>';
/* Its head: an ordinary one, an x or a strum's slash. */
const HEADED = {
  '': (open) => `<ellipse cx="9" cy="27" rx="5.6" ry="4" transform="rotate(-22 9 27)" ${open ? OPEN : ''}/>`,
  x: () => `<path d="M4.6 22.4l9.2 9.2M13.8 22.4l-9.2 9.2" ${OPEN}/>`,
  slash: (open) => (open ? `<path d="M3.6 32L10.4 21.8H14L7.2 32z" ${OPEN}/>` : '<path d="M2.6 32.6l7.8-11.8H15L7.2 32.6z"/>'),
};
const flags = (n) => Array.from({ length: n }, (_, k) => `<path d="M14.2 ${4 + k * 5}c1 5 7 5 5 11 0-3-2-5-5-6z"/>`).join('');
const FLAGS = { 24: 1, 12: 2, 6: 3 };
const note = (d, is = '') => (is === 'stick' ? (d < 96 ? `<path d="M13.2 4h2v27h-2z"/>${flags(FLAGS[d] || 0)}` : note(d)) : d < 192 ? `${HEADED[is](d === 96)}${STEM}${flags(FLAGS[d] || 0)}` : is ? `<g transform="translate(2 -7)">${HEADED[is](true)}</g>` : '<ellipse cx="11" cy="20" rx="7" ry="4.4" fill="none" stroke="currentColor" stroke-width="2.6"/>');
export const noteIcon = (d, dots = 0) => svg('0 0 22 34', `${note(d)}${dots ? '<circle cx="20" cy="27" r="2"/>' : ''}`);
/* A rest as long as each. */
const DOT = '<circle cx="8" cy="14" r="2.8"/><path d="M8 16.8c3.4.9 6.4-.9 8-3.6L11.5 29H9.8l3.4-11.2c-1.7.9-3.6 1-5.2.4z"/>';
const RESTS = { 192: '<path d="M4 13h14v6H4z"/>', 96: '<path d="M4 15h14v6H4z"/>', 48: '<path d="M7 4l7 9c-4 4-3 7 1 12-6-3-9 0-5 5-7-4-5-11 1-9l-6-7c4-4 4-6 2-10z"/>', 24: DOT, 12: `<g transform="translate(1.5 -7)">${DOT}</g>${DOT}` };
/** A few notes as a small picture, stems up: ev, as tune.js has them; beams, as beams.js has them; and names, what
    each is said like, under it. as: 'strums' or 'sticks', if that's how they're written. */
export function figure(ev, beams, names, as) {
  const x = [], stem = (k) => x[k] + 14.2;
  let wide = 0, body = '';
  // Longer ones have more room after them, but not in a whole measure of strums.
  for (const e of ev) { x.push(wide); wide += 9 + 5 * Math.log2(e.len / 6) + (e.dots ? 4 : 0) + (names ? 3 : 0); }
  const kind = { strums: 'slash', sticks: 'stick' }[as] || '';
  wide = x.at(-1) + (ev.at(-1).dots ? 25 : 21);
  ev.forEach((e, k) => {
    const { d, p } = e, beamed = beams[k].some((b) => /begin|continue|end/.test(b));
    body += `<g transform="translate(${x[k]} 0)">${!p.length ? RESTS[d] : note(beamed ? 48 : d, e.marks?.includes('x') ? 'x' : kind)}${e.dots ? `<circle cx="${p.length ? 18.5 : 19}" cy="${p.length ? 25 : 16}" r="1.9"/>` : ''}</g>`;
    beams[k].forEach((b, l) => {
      const y = 4 + 6.5 * l, to = b === 'begin' || b === 'continue' ? stem(k + 1) + 0.8 : b === 'forward hook' ? stem(k) + 8 : b === 'backward hook' ? stem(k) - 8 : 0;
      if (to) body += `<path d="M${Math.min(stem(k) - 0.8, to)} ${y}h${Math.abs(to - stem(k)) + (to > stem(k) ? 0.8 : 0)}v4h${-Math.abs(to - stem(k)) - (to > stem(k) ? 0.8 : 0)}z"/>`;
    });
    if (e.tup === 'm') body += `<text x="${stem(k)}" y="0" text-anchor="middle" font-size="13" font-weight="600">3</text>`;
    if (names?.[k]) body += `<text x="${kind === 'stick' && p.length && d < 96 ? stem(k) : x[k] + 9}" y="46" text-anchor="middle" font-size="12.5">${names[k]}</text>`;
  });
  return svg(`-2 -11 ${wide + 4} ${names ? 62 : 45}`, body);
}
export const TIE = '<path d="M4 12q12 11 24 0q-12 7-24 0z"/><ellipse cx="4" cy="7" rx="4" ry="3"/><ellipse cx="28" cy="7" rx="4" ry="3"/>';
export const TRIPLET = '<path d="M3 13V8h9M20 8h9v5" fill="none" stroke="currentColor" stroke-width="1.6"/><text x="16" y="13" text-anchor="middle" font-size="13" font-weight="600">3</text><ellipse cx="5" cy="29" rx="4" ry="3"/><ellipse cx="16" cy="29" rx="4" ry="3"/><ellipse cx="27" cy="29" rx="4" ry="3"/><path d="M8 17h1.4v12H8zM19 17h1.4v12H19zM30 17h1.4v12H30z"/>';
/* Any other number of them. */
export const TUPLET = '<path d="M3 17V10h8M21 10h8v7" fill="none" stroke="currentColor" stroke-width="2"/><text x="16" y="16" text-anchor="middle" font-size="17" font-weight="600">5</text>';
/* Two notes, joined. */
export const BEAM = '<path d="M10.4 4h16.8v4H12v10h-1.6zM25.6 8h1.6v10h-1.6z"/><ellipse cx="8" cy="18.5" rx="4.4" ry="3.3" transform="rotate(-20 8 18.5)"/><ellipse cx="23.2" cy="18.5" rx="4.4" ry="3.3" transform="rotate(-20 23.2 18.5)"/>';
export const REST = RESTS[48];
/* Two pages, one over the other: a copy. */
export const TWO = '<path d="M7 2.5h8.5a2 2 0 0 1 2 2V13M4.5 6h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>';
export const repeat = (flip) => `<g ${flip ? 'transform="translate(24 0) scale(-1 1)"' : ''}><path d="M3 4h4v24H3zM9.5 4h1.6v24H9.5z"/><circle cx="16" cy="12" r="2.3"/><circle cx="16" cy="20" r="2.3"/></g>`;
export const FIND = '<path d="M4 10.5a6.5 6.5 0 1 1 13 0a6.5 6.5 0 1 1-13 0M15.4 15.4L21 21" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>';
export const DOUBLE = '<path d="M8.5 4h1.8v24H8.5zM13.7 4h1.8v24h-1.8z"/>';
/* Play the last measure again: the sign for it in a part. */
export const SAME = '<path d="M22 4h4L10 28H6z"/><circle cx="9" cy="10" r="2.6"/><circle cx="23" cy="22" r="2.6"/>';
export const SLUR = '<path d="M3 13Q14 0 29 7Q15 4 3 13z"/><ellipse cx="4.5" cy="20" rx="4" ry="3" transform="rotate(-20 4.5 20)"/><ellipse cx="27.5" cy="14" rx="4" ry="3" transform="rotate(-20 27.5 14)"/>';
/* The marks a note can have (marks.js), how loud, and a grace note. */
const line = (d, more = '') => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" ${more}/>`;
/* How loud, as it's written: mf. */
export const word = (t) => `<text x="16" y="17.5" text-anchor="middle" font-family="Times New Roman, Times, serif" font-style="italic" font-weight="700" font-size="${t.length > 2 ? 19 : 21}">${t}</text>`;
const TURN = 'M6 12c0-6 6-6 10 0s10 6 10 0M6 12a1 1 0 1 0 2 1M26 12a1 1 0 1 0-2-1';
const strokes = (...list) => `<path d="M15.1 1h1.8v22h-1.8z"/>${list.map((y) => `<path d="M9 ${y + 2.7}l14-4.8v3.2l-14 4.8z"/>`).join('')}`;
export const MARK = {
  staccato: '<circle cx="16" cy="12" r="2.8"/>', tenuto: line('M8 12h16'), accent: line('M8 6l16 6-16 6'), 'strong-accent': line('M10 19l6-14 6 14'),
  'down-bow': '<path d="M8 4h16v16h-2.4V9.5H10.4V20H8z"/>', 'up-bow': line('M10 4l6 16 6-16'),
  'trill-mark': word('tr'), mordent: line('M5 14l4-5 5 6 4-6 5 6 4-5M16 4v17'), turn: line(TURN),
  fermata: `${line('M5 18a11 11 0 0 1 22 0')}<circle cx="16" cy="16.5" r="2.4"/>`,
  scoop: `<ellipse cx="22" cy="9" rx="5" ry="3.7" transform="rotate(-20 22 9)"/>${line('M5 21l9-7.5')}`,
  staccatissimo: '<path d="M12.4 4h7.2L16 20z"/>', 'detached-legato': `${line('M8 7.5h16')}<circle cx="16" cy="15.5" r="2.8"/>`,
  'inverted-mordent': line('M5 14l4-5 5 6 4-6 5 6 4-5'), 'inverted-turn': line(`${TURN}M16 3v18`),
  harmonic: '<circle cx="16" cy="12" r="4.8" fill="none" stroke="currentColor" stroke-width="2.2"/>',
  arpeggiate: `${line('M9 1.5c-4.5 2.6 4.5 4.4 0 7s4.5 4.4 0 7 4.5 4.4 0 7')}${[5, 12, 19].map((y) => `<ellipse cx="21" cy="${y}" rx="4.6" ry="3.2" transform="rotate(-20 21 ${y})"/>`).join('')}`,
  'tremolo-1': strokes(12), 'tremolo-2': strokes(9, 15), 'tremolo-3': strokes(6.5, 12, 17.5),
  x: line('M11 7l10 10M21 7L11 17'), slash: '<path d="M10.5 18.5L17 5.5h4.5L15 18.5z"/>', diamond: line('M16 5.5l7 6.5-7 6.5L9 12z'),
  parens: `<ellipse cx="16" cy="12" rx="4.6" ry="3.4" transform="rotate(-20 16 12)"/>${line('M8.5 4.5c-3.4 4.6-3.4 10.4 0 15M23.5 4.5c3.4 4.6 3.4 10.4 0 15')}`,
  'breath-mark': '<path d="M16 4a3.9 3.9 0 0 1 4 4.2c0 4.7-2.7 8.7-6.5 11.3l-1-1.2c2.3-1.9 3.5-4 3.8-6.5A3.9 3.9 0 1 1 16 4z"/>', caesura: line('M9 21l6-18M17 21l6-18'),
};
export const SLIDE = `<ellipse cx="5.5" cy="18" rx="4.6" ry="3.4" transform="rotate(-20 5.5 18)"/><ellipse cx="26.5" cy="6" rx="4.6" ry="3.4" transform="rotate(-20 26.5 6)"/>${line('M12 15l8.5-5.5')}`;
export const FINGERS = '<text x="16" y="11" text-anchor="middle" font-size="14" font-weight="600">3</text><ellipse cx="16" cy="18.5" rx="5" ry="3.7" transform="rotate(-20 16 18.5)"/>';
/* The signs a D.S. goes back to, and that one after it goes on to (form.js). */
export const SIGN = {
  segno: `${line('M21 7.5c-1.5-4.5-10-4-10 .5 0 4 10 4 10 8.3 0 4.3-8.5 4.7-10 .2M22.5 2.5L9.5 21.5')}<circle cx="9.3" cy="12.8" r="1.7"/><circle cx="22.7" cy="11.2" r="1.7"/>`,
  coda: '<ellipse cx="16" cy="12" rx="6" ry="7.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M15.2 1h1.6v22h-1.6zM6.5 11.2h19v1.6h-19z"/>',
};
export const HAIR = { '<': line('M28 5L4 12l24 7'), '>': line('M4 5l24 7-24 7') };
export const GRACE = `<ellipse cx="12" cy="19" rx="4.4" ry="3.2" transform="rotate(-22 12 19)"/><path d="M15.2 3h1.5v15h-1.5zM15.5 3c1 4 6 4 4.5 9 0-2.5-2-4-4.5-4.5z"/>${line('M9 13l13-7', 'style="stroke-width:1.5"')}`;
