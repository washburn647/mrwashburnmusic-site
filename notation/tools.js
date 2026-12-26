/* The box that finds any of the editor's tools by what it's called (called.js), and does it; and till something's typed, the keys. What there is comes from
   the editor's own buttons, lists and boxes each time it's opened, so a new one is in it by itself. One whose button says too little without its menu has
   its whole name in data-tool (Split the measure), and one that's there twice has nothing in it. */
import { h } from './parts.js';
import { seeker } from './called.js';

const MOST = 40, FEW = 12;            // how many there are to see, at most; and how many there are to choose in a list that's short
const label = (el) => el.dataset.tool ?? el.getAttribute('aria-label') ?? el.textContent.trim();
/* What a button's title says: its key, as in Slur (S), and anything else that isn't its name. */
function titled(el) {
  const [, says = '', key = ''] = el.title.match(/^(.*?) ?(?:\((.+)\))?$/) || [];
  return { also: says === label(el) ? '' : says, key: key.length > 1 ? key.split(',')[0] : key };
}

/* Every tool in some parts of the page: { name, also, key, place, menu (it's in one, or in a row that can be put away), pic, on, off, does(), some (what there is to choose, for a list) }. */
function gather(parts, show) {
  const out = [];
  for (const el of parts.flatMap((x) => (x.matches('textarea') ? [x] : [...x.querySelectorAll('button, select, input, textarea, summary')]))) {
    if (el.hidden || el.dataset.tool === '') continue;
    const name = label(el), kind = el.tagName, bar = el.closest('[role="toolbar"]'), top = el.closest('details')?.querySelector('summary'), of = top && top !== el ? label(top).replace('More marks', 'Marks') : '';
    const place = of || bar?.getAttribute('aria-label') || 'Tune', it = { ...titled(el), name, place, menu: !!of || /^(Marks|Form)$/.test(place), on: el.getAttribute('aria-pressed') === 'true', off: el.disabled };
    if (kind === 'SELECT') {
      const some = [...el.options].map((o) => ({ name: o.textContent, also: o.parentNode.label || '', key: '', place, of: name, on: o.selected, does() { el.value = o.value; el.dispatchEvent(new Event('change', { bubbles: true })); } }));
      out.push({ ...it, some }, ...some);
    } else {
      const pic = kind === 'BUTTON' && (el.querySelector('svg')?.cloneNode(true) || (el.textContent.length < 5 && el.textContent !== name && el.textContent));
      out.push({ ...it, pic, top: kind === 'SUMMARY', does: kind === 'BUTTON' ? () => el.click() : () => { show(el); if (kind !== 'SUMMARY') { el.focus(); el.select?.(); } } });
    }
  }
  return out;
}

/** The box. parts(): what the tools are in, in order; unseen(): those with no button, [{ name, also, key, does() }]; numbered(typed): what that is as a number, the
    same way; show(el): gets out the row or the menu that one's in; keys: [{ of (when it's only on something), list: [[key, what it does, whether no button does]] }].
    Returns { el, open({ pressed: with a finger or the mouse, keyed: there's a keyboard }) }. */
export function toolbox({ parts, unseen, numbered, show, keys }) {
  let every = [], find = null, found = [], at = 0, inside = null, byHand = false, touch = false;       // inside: the list that he's choosing from; touch: with no keyboard
  const box = h('input', { type: 'search', class: 'find', role: 'combobox', 'aria-label': 'Find a tool', 'aria-expanded': 'true', 'aria-controls': 'ns-does', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, enterKeyHint: 'go', oninput: () => look() });
  const list = h('ul', { id: 'ns-does', role: 'listbox', 'aria-label': 'Tools' });
  const sheet = h('div', { class: 'ns-keylist' }, keys.map(({ list }) => h('dl', {}, list.map(([k, what]) => h('div', {}, h('dt', {}, k), h('dd', {}, what))))));
  const el = h('dialog', { class: 'ns-finder', 'aria-label': 'Find a tool', onclick: (e) => { if (e.target === el) shut(); }, onclose: closed },
    h('div', { class: 'ns-findbox' }, box, h('button', { type: 'button', class: 'ns-x', 'aria-label': 'Close', onclick: () => shut() }, '×')), h('div', { class: 'ns-findin' }, list, sheet));
  const all = { name: 'All the keys', also: 'keyboard shortcuts, help, hotkeys', key: '', place: 'Tune', sheet: true }, plain = keys.flatMap(({ of = '', list }) => list.filter(([, , only]) => only).map(([key, name]) => ({ name, key, place: of, menu: !!of, info: true })));

  const row = ({ tool: t, by }, k) => h('li', t.info ? { class: 'info' } : { role: 'option', id: `ns-do-${k}`, 'aria-selected': 'false', 'aria-disabled': t.off ? 'true' : null, class: t.on ? 'on' : null, onpointermove: () => mark(k), onclick: () => choose(t) },
    h('span', { class: 'pic' }, t.pic), h('strong', {}, t.name), by && h('span', {}, by), (t.of || t.menu) && h('small', {}, t.of || t.place), t.key && !touch && h('kbd', {}, t.key));
  /* The keys are the music's again, unless he came by the button with one, and is going back there. Some browsers leave them with the box till they next draw. */
  const letGo = () => { if (byHand || el.contains(document.activeElement)) document.activeElement?.blur(); }, shut = () => { el.close(); letGo(); };
  /* It's told a moment later, when it may be open again. */
  function closed() {
    if (el.open) return;
    for (const what of ['resize', 'scroll']) visualViewport.removeEventListener(what, fit);
    letGo();
  }
  /* What's found ends over a tablet's own keyboard, which covers the bottom of the page. */
  function fit() { el.style.setProperty('--tall', `${visualViewport.height}px`); el.style.setProperty('--down', `${visualViewport.offsetTop}px`); }
  const rows = () => list.querySelectorAll('[role="option"]');
  function mark(k, move) {
    at = k;
    for (const x of rows()) x.setAttribute('aria-selected', x.id === `ns-do-${k}`);
    const on = list.querySelector(`#ns-do-${k}`);
    if (on) box.setAttribute('aria-activedescendant', on.id); else box.removeAttribute('aria-activedescendant');
    if (move) on?.scrollIntoView({ block: 'nearest' });
  }
  const can = (k) => found[k] && !found[k].tool.info && !found[k].tool.off;
  function step(by) {
    let k = at + by;
    while (found[k] && !can(k)) k += by;
    if (can(k)) mark(k, true);
  }
  const each = (tools) => tools.map((tool) => ({ tool }));
  /* What some typing finds. When that's a short list first of all, what there is to choose in it is there already. */
  function founds(typed) {
    const all = [...each(numbered(typed)), ...find(typed)], [{ tool } = {}] = all, some = tool?.some?.length <= FEW ? tool.some : [];
    return (some.length ? [all[0], ...each(some), ...all.filter((x) => x !== all[0] && !some.includes(x.tool))] : all).slice(0, MOST);
  }
  /* Everything, by where it is. */
  function whole() {
    const at = new Map();
    for (const t of every) if (!t.of && !t.top) at.set(t.place, [...(at.get(t.place) || []), t]);
    return [...at.values()].flat();
  }
  function look() {
    const typed = box.value.trim();
    // With nothing typed there are the keys; or without a keyboard to press them on, everything there is, by where it is.
    if (inside?.sheet && typed) inside = null;
    found = inside?.some ? (typed ? seeker(inside.some)(typed) : each(inside.some)) : typed ? founds(typed) : touch && !inside ? each(whole()) : [];
    sheet.hidden = !!(typed || inside?.some || (touch && !inside));
    list.hidden = !sheet.hidden;
    let was = null;
    list.replaceChildren(...found.flatMap((x, k) => {
      const { place } = x.tool, head = !typed && !inside && place !== was && h('li', { class: 'of', role: 'presentation' }, place);
      was = place;
      return head ? [head, row(x, k)] : [row(x, k)];
    }), ...(found.length || list.hidden ? [] : [h('li', { class: 'none', role: 'presentation' }, 'No tool like that')]));
    list.scrollTop = 0;
    box.placeholder = inside?.some ? inside.name : 'Slur, pickup, 3/4, measure 12';
    mark(typed || inside ? Math.max(0, found.findIndex((_, k) => can(k))) : -1);
  }
  function choose(t) {
    if (!t || t.off || t.info) return;
    if (t.some || t.sheet) { inside = t; box.value = ''; look(); box.focus(); return; }
    byHand = true;
    shut();
    t.does();
  }
  box.addEventListener('keydown', (e) => {
    const by = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (by) { e.preventDefault(); step(by); } else if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); if (can(at)) choose(found[at].tool); }
    // Escape would only empty the box, the first time.
    else if (e.key === 'Escape') { e.preventDefault(); shut(); } else if (e.key === 'Backspace' && inside && !box.value) { inside = null; look(); }
  });
  return { el, open({ pressed = false, keyed = true }) {
    byHand = pressed;
    touch = !keyed;
    every = [...gather(parts(), show), ...unseen().map((t) => ({ place: 'Tune', key: '', ...t })), all];
    find = seeker([...every, ...plain]);
    inside = null;
    box.value = '';
    look();
    fit();
    for (const what of ['resize', 'scroll']) visualViewport.addEventListener(what, fit);
    el.showModal();
    box.focus();
  } };
}
