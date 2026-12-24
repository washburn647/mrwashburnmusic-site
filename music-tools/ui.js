/* Small helpers the tools share: making elements, a row of choices, and settings kept on this
   device (localStorage), never sent. */

export function el(tag, attrs = {}, kids = []) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of [].concat(kids)) if (k != null && k !== false) e.append(k);
  return e;
}

export const svgEl = (tag, attrs = {}) => {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v);
  return e;
};

/* A row of buttons, one of them on: choose(value) when one is pressed. */
export function choices(items, value, choose, { label, cls = '' } = {}) {
  const row = el('div', { class: 'choices ' + cls, role: 'group', 'aria-label': label });
  const set = (v) => {
    for (const b of row.children) b.setAttribute('aria-pressed', String(b.dataset.v === String(v)));
  };
  for (const it of items) {
    const [v, text, title] = Array.isArray(it) ? it : [it, it];
    row.append(el('button', { type: 'button', 'data-v': v, title, onclick: () => { set(v); choose(v); } }, text));
  }
  set(value);
  row.set = set;
  return row;
}

/* A number with − and + (held down, it keeps going). */
export function stepper(value, { min, max, step = 1, format = String, change, label }) {
  let v = value;
  const out = el('output', { class: 'step-value', 'aria-live': 'polite' }, format(v));
  const set = (n, tell = true) => {
    v = Math.max(min, Math.min(max, Math.round(n / step) * step));
    out.textContent = format(v);
    if (tell) change(v);
  };
  const hold = (d) => {
    let timer = null;
    const stop = () => clearTimeout(timer);
    return {
      onpointerdown: (e) => {
        e.preventDefault();
        set(v + d);
        const again = (wait) => { timer = setTimeout(() => { set(v + d); again(60); }, wait); };
        again(400);
      },
      onpointerup: stop, onpointerleave: stop, onpointercancel: stop,
      onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); set(v + d); } },
    };
  };
  const box = el('div', { class: 'stepper', role: 'group', 'aria-label': label }, [
    el('button', { type: 'button', class: 'step-btn', 'aria-label': 'Down', ...hold(-step) }, '−'),
    out,
    el('button', { type: 'button', class: 'step-btn', 'aria-label': 'Up', ...hold(step) }, '+'),
  ]);
  box.set = set;
  box.get = () => v;
  return box;
}

const KEY = 'mwm-music-tools';
let all = null;
function load() {
  if (!all) { try { all = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { all = {}; } }
  return all;
}
export const pref = (k, d) => (load()[k] ?? d);
export function setPref(k, v) {
  load()[k] = v;
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* private mode */ }
}

const scripts = new Map();
/* A plain script from this site, loaded once (VexFlow, for the notation). */
export function script(src) {
  if (!scripts.has(src)) scripts.set(src, new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = ok;
    s.onerror = fail;
    document.head.append(s);
  }));
  return scripts.get(src);
}
export const vexflow = () => script('/assets/vendor/vexflow/vexflow-bravura.js').then(() => window.Vex.Flow);
