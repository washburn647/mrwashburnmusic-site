/* Secret codes: a tune on the homepage's staff that holds a code's notes sets off what the code
   does (clean.js says what a code may hold, and the studio's homepage editor writes them).
   - A code is heard when its notes come one after another anywhere in the tune: by pitch, or with
     anyKey by the steps between them (so starting on any note), and with rhythm by length too.
   - "written": as soon as the tune holds it and did not before. "played": when the tune that
     holds it has played to its end.
   - What it does, in order: words pop up, notes fly everywhere, a tune plays, another page of this
     site opens (after the rest).
   Nothing here is sent anywhere. */
import { COLORS } from './tune.js';

const BEAT = 0.5;   // seconds, as the tune maker plays

function same(a, b, i, j, code) {
  if (code.rhythm && a[i].beats !== b[j].beats) return false;
  if (!code.anyKey) return a[i].n === b[j].n;
  return j === 0 || a[i].n - a[i - 1].n === b[j].n - b[j - 1].n;
}

/* Whether the notes hold the code's notes, one after another. */
export function heard(code, notes) {
  const k = code.notes.length;
  for (let s = 0; s + k <= notes.length; s++) {
    let ok = true;
    for (let j = 0; j < k && ok; j++) ok = same(notes, code.notes, s + j, j, code);
    if (ok) return true;
  }
  return false;
}

/* The codes the notes hold that the notes before did not. */
export function newlyHeard(codes, notes, before = []) {
  return codes.filter((c) => heard(c, notes) && !heard(c, before));
}

/* ---------- What a code does ---------- */

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
}

function message(text) {
  document.querySelector('.code-msg')?.remove();
  const box = el('div', 'code-msg', text);
  box.setAttribute('role', 'status');
  box.addEventListener('click', () => box.remove());
  document.body.append(box);
  setTimeout(() => box.classList.add('gone'), 4200);
  setTimeout(() => box.remove(), 4800);
}

function party(maker) {
  const sky = el('div', 'code-party');
  sky.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 36; i++) {
    const n = el('span', '', i % 3 ? '♪' : '♫');
    n.style.cssText = `--x:${(Math.random() * 100).toFixed(1)}vw;--dx:${(Math.random() * 30 - 15).toFixed(1)}vw;` +
      `--r:${Math.round(Math.random() * 720 - 360)}deg;--d:${(Math.random() * 0.8).toFixed(2)}s;--s:${(0.8 + Math.random() * 1.4).toFixed(2)};color:${COLORS[i % COLORS.length]}`;
    sky.append(n);
  }
  document.body.append(sky);
  setTimeout(() => sky.remove(), 3600);
  // The notes on the staff jump, one after another.
  maker?.get().forEach((_, i) => setTimeout(() => maker.ping(i), i * 70));
}

function tune(t, ring) {
  let at = 0;
  for (const x of t.notes) {
    setTimeout(() => ring(x.n, 0, Math.max(0.35, x.beats * BEAT * 1.6)), at + 60);
    at += x.beats * BEAT * 1000;
  }
  return at + 200;
}

/* Does what the code does. ctx: { maker, ring, tunes, go(href) }. */
export function act(code, { maker = null, ring = () => {}, tunes = [], go = (href) => { location.href = href; } } = {}) {
  let wait = 0;
  for (const x of code.do) {
    if (x.kind === 'message') message(x.text);
    else if (x.kind === 'party') party(maker);
    else if (x.kind === 'tune') {
      const t = tunes.find((y) => y.id === x.tune);
      if (t) wait = Math.max(wait, tune(t, ring));
    }
  }
  const page = code.do.find((x) => x.kind === 'go');
  if (page) setTimeout(() => go(page.href), Math.max(wait, code.do.length > 1 ? 1800 : 300));
}
