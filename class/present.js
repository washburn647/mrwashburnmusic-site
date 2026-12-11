/* Present mode: one slide at a time, filling the screen.

   Keys: Right, Down, Space, Page Down, Enter = next (clickers send Page Down)
         Left, Up, Page Up, Backspace = previous
         Home / End = first / last   F = full screen   N = notes
         M = menu   Esc = leave
   Swipe left or right on a touch screen. Clicking a linked shape follows its
   link; clicking anywhere else only shows the controls, because slides hold
   things to play with. Widgets (widgets.js) work here, and only here.

   Each slide's timer box counts up only while that slide is on screen, and
   every stretch on screen is saved, so songs can be timed on average later.
   A built class deck shown from start to finish also saves the whole run (its
   songs' times and the total) when Present closes; the deck page lists them. */

import { renderSlide } from './render.js';
import { logTiming, TIMING_V, classMs } from './store.js';
import { forGrade, taggedFor, GRADES } from './marks.js';
import { spinnerOverlay } from './widgets.js';

const ASLEEP = 10 * 60e3;                  // no tick for this long: the device slept, and that time isn't counted

const SPINNER_URL = /spinthewheel\.app|wheelofnames\.com|pickerwheel\.com|classtools\.net\/random-name/i;

export const MENU = -1;                    // the index Present gives a grade's built menu

/** opts.grade: show only that grade's slides. opts.menu: a built menu slide (see menus.js).
    opts.openDeck(link): another library deck for a { deck } link, as { deck, media, deckId,
    deckName, index } or with menu (a built menu) to open on. opts.menuFor(deckId, grade, { only,
    title }): a built menu, for links to a deck's own menu slides. opts.strict: a grade shows
    only the slides tagged for it. opts.noTimings: keep no record of time on screen (the sub view).
    opts.group(i): the next and previous keys stay among slides of the same group (a sub song's).
    opts.subNotes: a slide's sub note (slide.subNote) shows behind a ? button (the sub view). */
export function present(record, startAt, media, onClose, findGoogle, opts = {}) {
  const { grade, menu, openDeck, menuFor, strict, noTimings, group, subNotes } = opts;
  let deck = record.deck;
  let deckId = record.id;
  let deckName = record.name;
  const menus = new Map(menu ? [[record.id, menu]] : []);   // deck id -> its built menu
  const curMenu = () => menus.get(deckId);
  const root = document.createElement('div');
  root.className = 'present';
  root.tabIndex = -1;
  const frame = document.createElement('div');
  frame.className = 'frame';
  root.appendChild(frame);

  const notes = document.createElement('div');
  notes.className = 'notes';
  notes.hidden = true;
  root.appendChild(notes);

  // The sub note: a ? in a circle on slides that have one, opening the note over the slide.
  const subBtn = document.createElement('button');
  subBtn.className = 'sub-q';
  subBtn.textContent = '?';
  subBtn.title = 'Sub note';
  subBtn.setAttribute('aria-label', 'Sub note');
  subBtn.setAttribute('aria-expanded', 'false');
  subBtn.hidden = true;
  const subPop = document.createElement('div');
  subPop.className = 'sub-pop';
  subPop.setAttribute('role', 'dialog');
  subPop.setAttribute('aria-label', 'Sub note');
  subPop.hidden = true;
  const toggleSub = (open = subPop.hidden) => {
    subPop.hidden = !open || subBtn.hidden;
    subBtn.setAttribute('aria-expanded', String(!subPop.hidden));
  };
  subBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleSub(); });
  subPop.addEventListener('click', (e) => e.stopPropagation());
  if (subNotes) root.append(subBtn, subPop);

  const bar = document.createElement('div');
  bar.className = 'bar';
  const btn = (label, title, fn) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.title = title;
    b.setAttribute('aria-label', title);
    b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
    bar.appendChild(b);
    return b;
  };
  const backBtn = btn('↩', 'Back to where the link was', () => back());
  btn('‹', 'Previous slide', () => step(-1));
  const num = document.createElement('span');
  num.className = 'num';
  bar.appendChild(num);
  btn('›', 'Next slide', () => step(1));
  const menuBtn = btn('▦', 'Menu (M)', () => show(MENU));
  btn('☰', 'Speaker notes (N)', () => toggleNotes());
  btn('⛶', 'Full screen (F)', () => toggleFull());
  btn('✕', 'Leave (Esc)', () => close());
  root.appendChild(bar);

  let index = startAt === MENU && menu ? MENU : clamp(startAt || 0);
  const trail = [];                       // { deck, media, index } a link jumped away from
  let hideTimer = null;

  // Time on screen, per deck and slide, for this sitting.
  const onScreen = new Map();               // deckId:index -> ms before the current stretch
  let since = null;                         // when the current stretch began
  const slideKey = () => deckId + ':' + index;
  const elapsed = () => (onScreen.get(slideKey()) || 0) + (since == null ? 0 : performance.now() - since);

  // A built class deck presented start to finish keeps its times as one run (classRun).
  // Time spent in a deck a slide links to counts for that slide.
  const runMs = new Map();                  // slide index of the class deck -> ms
  const isClass = !!(record.deck.built && !noTimings);
  let lastRun = null;                       // a run saved before Present closes (see show)

  // Ticks run every 250 ms on screen and at least once a minute behind another app. A longer
  // gap means the device was asleep (or Present sat suspended): skip it, as if the clock stopped.
  let lastTick = performance.now();
  function catchUp() {
    const now = performance.now();
    if (now - lastTick > ASLEEP && since != null) since = Math.min(now, since + (now - lastTick));
    lastTick = now;
  }

  function pause() {
    catchUp();
    if (since == null) return;
    const ms = performance.now() - since;
    since = null;
    if (isClass) {
      const from = deckId === record.id ? index : (trail.find((t) => t.deckId === record.id) || {}).index;
      if (from != null && from !== MENU) runMs.set(from, (runMs.get(from) || 0) + ms);
    }
    if (index === MENU) return;
    onScreen.set(slideKey(), (onScreen.get(slideKey()) || 0) + ms);
  }

  function resume() {
    if (since == null) since = performance.now();
  }

  function paintTimers() {
    catchUp();
    const t = clock(elapsed());
    for (const v of frame.querySelectorAll('.timer-val')) if (v.textContent !== t) v.textContent = t;
  }
  const ticker = setInterval(paintTimers, 250);

  // Keep the screen awake while presenting: a song can sit on one slide for minutes.
  let lock = null;
  function keepAwake() {
    if (lock || document.hidden || !navigator.wakeLock) return;
    navigator.wakeLock.request('screen').then((l) => {
      lock = l;
      l.addEventListener('release', () => { if (lock === l) lock = null; });
      if (!root.isConnected) { lock = null; l.release().catch(() => {}); }
    }).catch(() => {});
  }

  // A slide keeps its time while Present is behind another tab or app (a game, Google Earth):
  // only showing another slide stops it.
  function onVisibility() {
    if (!document.hidden) keepAwake();
  }

  function clamp(i) { return Math.max(0, Math.min(deck.slides.length - 1, i)); }

  function show(i) {
    pause();
    const was = index;
    index = i === MENU && curMenu() ? MENU : clamp(i);
    // Back to the title slide from the exit slide (the next group, same deck): save the class
    // just finished, and time the next one on its own.
    if (isClass && deckId === record.id && was !== index && index === shownIdx()[0] && was === shownIdx().slice(-1)[0]) {
      lastRun = classRun() || lastRun;
      runMs.clear();
    }
    resume();
    const slide = index === MENU ? curMenu() : deck.slides[index];
    const stage = renderSlide(slide, deck, { media, onLink: follow, timer: () => clock(elapsed()), live: true });
    frame.replaceChildren(stage);
    fit();
    num.textContent = index === MENU ? '▦' : (index + 1) + ' / ' + deck.slides.length;
    notes.textContent = slide.notes || 'No notes on this slide.';
    const sub = subNotes && index !== MENU ? (slide.subNote || '').trim() : '';
    subPop.textContent = sub;
    subBtn.hidden = !sub;
    toggleSub(false);
    backBtn.hidden = !trail.length;
    menuBtn.hidden = !curMenu();
  }

  function fit() {
    const W = window.innerWidth, H = window.innerHeight;
    const s = Math.min(W / deck.w, H / deck.h);
    frame.style.width = deck.w + 'px';
    frame.style.height = deck.h + 'px';
    frame.style.left = (W - deck.w * s) / 2 + 'px';
    frame.style.top = (H - deck.h * s) / 2 + 'px';
    frame.style.transformOrigin = '0 0';
    frame.style.transform = 'scale(' + s + ')';
  }

  // Sequential moves skip hidden slides, as in Google Slides, and slides for
  // other grades (and the old menu slides) when showing one grade.
  const skip = (s) => s.hidden || !(strict ? taggedFor : forGrade)(s, grade) || (grade && s.menu);
  function step(dir) {
    if (index === MENU && dir < 0) return;
    let i = index + dir;
    while (i >= 0 && i < deck.slides.length && skip(deck.slides[i])) i += dir;
    if (i < 0 || i >= deck.slides.length) return;
    if (group && deckId === record.id && group(i) !== group(index)) return;
    show(i);
  }

  async function follow(link) {
    if (link.deck && openDeck) {
      const hit = await openDeck(link);
      if (hit) {
        trail.push({ deck, media, index, deckId, deckName });
        pause();
        ({ deck, media, deckId, deckName } = hit);
        if (hit.menu) menus.set(deckId, hit.menu);
        show(hit.menu ? MENU : hit.index);
        return;
      }
    }
    if (link.submenu && menuFor) {
      const g = curMenu() && curMenu().grade || grade;
      const m = g && await menuFor(deckId, g, { part: link.submenu });
      if (m) { trail.push({ deck, media, index, deckId, deckName, menu: curMenu() }); menus.set(deckId, m); show(MENU); }
      return;
    }
    if (link.slide != null) {
      const m = await ownMenu(deck.slides[link.slide]);
      trail.push({ deck, media, index, deckId, deckName });
      if (m) { menus.set(deckId, m); show(MENU); } else show(link.slide);
      return;
    }
    if (link.gdoc && findGoogle) {
      // A link into another Google deck: open our copy of it if we have one.
      const hit = await findGoogle(link.gdoc, link.gslide);
      if (hit) {
        trail.push({ deck, media, index, deckId, deckName });
        pause();
        ({ deck, media, deckId, deckName } = hit);
        show(hit.index);
        return;
      }
    }
    if (link.jump === 'next') step(1);
    else if (link.jump === 'previous') step(-1);
    else if (link.jump === 'first') show(0);
    else if (link.jump === 'last') show(deck.slides.length - 1);
    else if (link.jump === 'menu') { if (curMenu()) show(MENU); }
    else if (link.url && SPINNER_URL.test(link.url)) spinnerOverlay(root);
    else if (link.url) window.open(link.url, '_blank', 'noopener');
  }

  /* A deck's own menu slide, built fresh from the plan: one titled for a grade
     ("K Mvmt. ...") is that grade's menu; another (its dances, say) keeps its
     songs, those for the grade showing. */
  async function ownMenu(target) {
    if (!target || !target.menu || !menuFor) return null;
    const named = /^(PK|K|1)\s+\S/i.exec((target.title || '').trim());
    if (named) return menuFor(deckId, GRADES.find((g) => g === named[1].toUpperCase()));
    if (!grade) return null;
    const only = new Set(target.els.filter((e) => e.link && e.link.slide != null).map((e) => e.link.slide));
    return menuFor(deckId, grade, { only, title: (target.title || '').trim() });
  }

  function back() {
    if (!trail.length) return;
    const t = trail.pop();
    pause();
    ({ deck, media, deckId, deckName } = t);
    if (t.menu) menus.set(deckId, t.menu);
    show(t.index);
  }

  function toggleNotes() { notes.hidden = !notes.hidden; }

  function toggleFull() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else root.requestFullscreen().catch(() => {});
  }

  function wake() {
    root.classList.add('show-ui');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => root.classList.remove('show-ui'), 2500);
  }

  function onKey(e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const k = e.key;
    if (['ArrowRight', 'ArrowDown', ' ', 'PageDown', 'Enter'].includes(k)) step(1);
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) step(-1);
    else if (k === 'Home') show(0);
    else if (k === 'End') show(deck.slides.length - 1);
    else if (k === 'f' || k === 'F') toggleFull();
    else if (k === 'n' || k === 'N') toggleNotes();
    else if (k === 'b' || k === 'B') back();
    else if ((k === 'm' || k === 'M') && curMenu()) show(MENU);
    else if (k === 'Escape' && !subPop.hidden) toggleSub(false);
    else if (k === 'Escape') { if (!document.fullscreenElement) close(); return; }
    else return;
    e.preventDefault();
  }

  /** The class deck's slides this sitting shows, in order. */
  function shownIdx() {
    const slides = record.deck.slides;
    return slides.map((sl, i) => i).filter((i) => !skip(slides[i]));
  }

  /** Every slide of the class shown, the last one included: save the run. */
  function classRun() {
    const slides = record.deck.slides;
    const shown = shownIdx();
    if (!isClass || !shown.length || !shown.every((i) => runMs.has(i))) return null;
    const songs = [];
    for (const i of shown) {
      const p = slides[i].plan;
      if (!p) continue;
      const name = p.song || p.category + ' ?';
      const last = songs[songs.length - 1];
      if (last && last.song === name) last.ms += runMs.get(i);
      else songs.push({ song: name, category: p.category, ms: runMs.get(i) });
    }
    for (const x of songs) x.ms = Math.round(x.ms);
    const row = { kind: 'run', v: TIMING_V, deck: record.id, deckName: record.name, built: record.deck.built,
                  at: Date.now(), songs, slides: slides.map((sl, i) => (shown.includes(i) ? Math.round(runMs.get(i)) : 0)) };
    row.ms = classMs(row);
    if (row.ms < 60e3) return null;           // clicked through, not taught
    return logTiming(row).catch(() => null);
  }

  function close() {
    pause();
    const saved = classRun() || lastRun;
    clearInterval(ticker);
    document.removeEventListener('visibilitychange', onVisibility);
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', fit);
    clearTimeout(hideTimer);
    if (lock) { lock.release().catch(() => {}); lock = null; }
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    root.remove();
    if (onClose) onClose(index, saved);
  }

  // Swipe on a touch screen.
  let touchX = null;
  root.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
  root.addEventListener('touchend', (e) => {
    if (touchX == null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    touchX = null;
    if (Math.abs(dx) > 60) { step(dx < 0 ? 1 : -1); e.preventDefault(); }
  });

  root.addEventListener('click', wake);
  root.addEventListener('mousemove', wake);
  document.addEventListener('visibilitychange', onVisibility);
  document.addEventListener('keydown', onKey);
  window.addEventListener('resize', fit);

  document.body.appendChild(root);
  root.requestFullscreen().catch(() => {});
  root.focus();
  keepAwake();
  show(index);
  wake();
  return { show, close };
}

/** 75 seconds -> "1:15"; an hour or more -> "1:02:03". */
function clock(ms) {
  const t = Math.floor(ms / 1000);
  const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, sec = t % 60;
  const ss = String(sec).padStart(2, '0');
  return h ? h + ':' + String(m).padStart(2, '0') + ':' + ss : m + ':' + ss;
}
