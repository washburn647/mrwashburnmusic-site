/* A tune's earlier versions (the Worker keeps them, see sync.js): by when each was left, one of them
   drawn, and Go back to it. */
import { h } from '../dom.js';
import { sheet } from '/notation/draw.js';
import { sync } from './sync.js';

const day = (t) => new Date(t).setHours(0, 0, 0, 0);
export function when(u, now = Date.now()) {
  const d = new Date(u), days = Math.round((day(now) - day(u)) / 864e5);
  const date = { weekday: 'short', month: 'short', day: 'numeric', year: d.getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric' };
  return `${days === 0 ? 'Today' : days === 1 ? 'Yesterday' : d.toLocaleDateString([], date)}, ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
}

/** Opens them for the tune with this id. use(tune) goes back to one. */
export async function showVersions(id, use) {
  const list = h('div', { class: 'nt-whens', role: 'group', 'aria-label': 'Versions' });
  const paper = h('div', { class: 'nt-paper' });
  const said = h('p', { class: 'status', role: 'status' }, 'Loading…');
  const back = h('button', { class: 'primary', disabled: true, onclick: () => { dlg.close(); use(chosen); } }, 'Go back to this one');
  const dlg = h('dialog', { class: 'nt-past', 'aria-label': 'Earlier versions', onclose: () => dlg.remove(), onclick: (e) => { if (e.target === dlg) dlg.close(); } },
    h('div', { class: 'bar' }, h('h2', { class: 'grow' }, 'Earlier versions'), back, h('button', { onclick: () => dlg.close() }, 'Close')),
    list, said, paper);
  document.body.append(dlg);
  dlg.showModal();
  let chosen = null, page = null;
  async function show(u) {
    for (const b of list.children) b.setAttribute('aria-pressed', String(Number(b.dataset.u) === u));
    chosen = null;
    back.disabled = true;
    try {
      const rec = await sync.version('tunes', id, u);
      page ||= await sheet(paper);
      if (!dlg.open || list.querySelector('[aria-pressed="true"]')?.dataset.u !== String(u)) return;
      await page.draw(rec.tune);
      chosen = rec.tune;
      back.disabled = false;
      said.textContent = '';
    } catch (e) { said.textContent = e.message; }
  }
  try {
    const past = await sync.versions('tunes', id);
    said.textContent = past.length ? '' : 'None yet';
    list.append(...past.map((u) => h('button', { dataset: { u }, 'aria-pressed': 'false', onclick: () => show(u) }, when(u))));
    if (past.length) await show(past[0]);
  } catch (e) { said.textContent = e.message; }
}
