/* The planner: a grade's year as classes x slots, the song catalog beside it.
   Drag a song from the catalog onto a slot of its category, or drag between
   slots to move or swap. Shift-click a song to hold it one more class.
   Placing a song past its Max raises the Max to match. Each class can be
   built into a deck for the library. Everything saves to this device. */

import * as store from './store.js';
import * as sync from './sync.js';
import { el } from './ui.js';
import { readWorkbook } from './xlsx.js';
import { fromWorkbook, schoolYear, nextYearLabel, newYear, SPECIALS, KIDS_CHOICE, NULL_SLOT, isSpecial,
         songInfo, slotsOf, playCount, gradeHint, normName, songTimes, classDates, classDays, classesInWeek,
         mondayOf, readClass } from './plans.js';
import { buildClass, titleLook, blankTitle, applyLook } from './builder.js';
import { renderCalendar } from './calendar.js';
import { renderLists } from './lists.js';

const LONG_CLASS = 30;                      // minutes; a class planned longer shows red
const r1 = (n) => Math.round((Number(n) || 0) * 10) / 10;

const remember = (k, v) => { try { localStorage.setItem('class.' + k, v); } catch (e) { /* private window */ } };
const recall = (k) => { try { return localStorage.getItem('class.' + k); } catch (e) { return null; } };

let undoStack = [];
let keyHandler = null;
const expanded = new Set();                 // catalog categories opened; the rest stay folded
const sticky = {};                          // category -> the column a shift-clicked song keeps to
let saving = Promise.resolve(), pending = 0;
window.addEventListener('beforeunload', (e) => { if (pending) { e.preventDefault(); e.returnValue = ''; } });

const VIEWS = [['plan', 'Planner', '#/plan'], ['calendar', 'Calendar', '#/plan/calendar'], ['lists', 'Lists', '#/plan/lists']];

/** view: 'plan', 'calendar' or 'lists'. */
export async function showPlanner(main, view = 'plan') {
  document.title = VIEWS.find((v) => v[0] === view)[1] + ' · Class';
  if (keyHandler) document.removeEventListener('keydown', keyHandler);
  const years = await store.listPlans();
  const rec = years.find((y) => y.year === recall('year')) || years[years.length - 1];
  if (!rec) { main.replaceChildren(emptyView(main)); return; }
  const grade = rec.grades.includes(recall('grade')) ? recall('grade') : rec.grades[0];
  const decks = await store.listDecks();
  const times = songTimes(await store.listTimings());
  undoStack = [];
  const ctx = { rec, years, grade, decks, times, main, view };
  ctx.reload = () => showPlanner(main, view);
  // Saves run one after another. Each checks the stored plan is still the one
  // this screen loaded: if another tab or a sync changed it, nothing is
  // overwritten and the screen reloads.
  let base = rec.updated, stale = false;
  ctx.save = () => {
    pending++;
    saving = saving.then(async () => {
      if (stale) return;
      const now = await store.getPlan(rec.year);
      if (now && now.updated !== base) {
        stale = true;
        window.alert('This plan was changed somewhere else. Nothing was overwritten. Reloading.');
        ctx.reload();
        return;
      }
      store.setGradeHint(gradeHint(rec));
      await store.putPlan(rec);
      base = rec.updated;
    }).catch((err) => { stale = true; console.error(err); window.alert('Not saved: ' + err.message); ctx.reload(); })
      .finally(() => { pending--; });
    return saving;
  };
  ctx.build = (g, no) => buildAndOpen(ctx, g, no);
  if (view === 'calendar') renderCalendar(main, ctx, header(ctx));
  else if (view === 'lists') renderLists(main, ctx, header(ctx));
  else render(main, ctx);
}

/** Planner, Calendar and Lists share this bar: which view, which year, plus the view's own tools. */
function header(ctx, ...extra) {
  const { rec, main } = ctx;
  const yearSel = el('select', { class: 'pl-select', 'aria-label': 'Year' },
    ctx.years.map((y) => el('option', { value: y.year, selected: y.year === rec.year }, y.year)),
    el('option', { value: '__new' }, 'New year…'),
    el('option', { value: '__import' }, 'Import workbook…'));
  yearSel.addEventListener('change', async () => {
    const v = yearSel.value;
    yearSel.value = rec.year;
    if (v === '__import') { importWorkbook(main, ctx.years); return; }
    if (v === '__new') {
      const label = (window.prompt('Name the new year:', nextYearLabel(rec.year)) || '').trim();
      if (!label) return;
      if (ctx.years.some((y) => y.year === label)) { window.alert('There is already a year called ' + label + '.'); return; }
      if (!window.confirm('Start ' + label + ' from ' + rec.year + '? The catalog carries over; the plans and calendar are emptied and every Max goes back to 0. ' + rec.year + ' stays as it is.')) return;
      await store.putPlan(newYear(rec, label));
      remember('year', label);
      ctx.reload();
      return;
    }
    remember('year', v);
    ctx.reload();
  });
  return el('div', { class: 'pl-head' }, yearSel, ...extra);
}

/** Build a class's deck into the library (replacing the last build) and open it. */
async function buildAndOpen(ctx, grade, no) {
  await saving;                             // build from the plan on screen, once it is saved
  const id = await saveBuild(ctx.rec, grade, no);
  if (!id) return false;
  location.hash = '#/deck/' + id;
  return true;
}

/** Build a class's deck into the library, replacing the last build of it (same id, so its
    timings stay with it) and keeping the background Kyle gave its title slide. The deck's id,
    or null when it could not be built. */
export async function saveBuild(plan, grade, no) {
  try {
    const decks = await store.listDecks();
    const { deck, name, missing } = buildClass(plan, grade, no, decks);
    const old = decks.find((d) => d.deck.built && d.deck.built.year === plan.year && d.deck.built.grade === grade && d.deck.built.no === no);
    const sent = plan.looks && plan.looks[grade + ' ' + no];
    if (old && old.deck.slides[0] && !blankTitle(old.deck.slides[0], decks)) applyLook(deck.slides[0], titleLook(old.deck.slides[0]));
    else if (sent) applyLook(deck.slides[0], sent);
    else if (old && old.deck.slides[0] && old.deck.slides[0].bg) deck.slides[0].bg = structuredClone(old.deck.slides[0].bg);
    const now = Date.now();
    const id = old ? old.id : now.toString(36) + Math.random().toString(36).slice(2, 8);
    await store.putDeck({ id, name, created: old ? old.created : now, updated: now, source: 'planner ' + plan.year, deck });
    if (missing.length) window.alert('Built ' + name + ' without: ' + missing.join(', ') + '.');
    return id;
  } catch (err) {
    console.error(err);
    window.alert(err.message);
    return null;
  }
}

/** Send a built class's title look (background, box colors) to the other classes in its week
    whose title slides are blank; classes not built yet get it when they are. Returns the
    names it went to. */
export async function sendLook(year, rec) {
  const plan = await store.getPlan(year);
  if (!plan) return [];
  const { grade, no } = rec.deck.built;
  const days = classDays(plan, grade, no).sort();
  if (!days.length) return [];
  const monday = mondayOf(days[0]);
  const look = titleLook(rec.deck.slides[0]);
  const decks = await store.listDecks();
  const out = [];
  let planChanged = false;
  for (const g of plan.grades) {
    for (const n of classesInWeek(plan, g, monday)) {
      if (g === grade && n === no) continue;
      const key = g + ' ' + n;
      const d = decks.find((x) => x.deck.built && x.deck.built.year === plan.year && x.deck.built.grade === g && x.deck.built.no === n);
      if (d) {
        if (!d.deck.slides[0] || !blankTitle(d.deck.slides[0], decks)) continue;
        applyLook(d.deck.slides[0], look);
        await store.putDeck(d);
        out.push(key);
      } else if (readClass(plan, g, n)) {
        plan.looks = { ...(plan.looks || {}), [key]: look };
        planChanged = true;
        out.push(key);
      }
    }
  }
  if (planChanged) await store.putPlan(plan);
  return out;
}

function emptyView(main) {
  if (sync.getStatus() === 'signin') return el('div', { class: 'empty' }, el('p', {}, el('a', { class: 'btn', href: '/api/class/login' }, 'Sign in')));
  if (sync.getStatus() === 'syncing') return el('div', { class: 'empty' }, el('h2', {}, 'Syncing…'));
  return el('div', { class: 'empty' },
    el('h2', {}, 'No plan on this device yet'),
    el('p', {}, el('button', { class: 'btn', onclick: () => importWorkbook(main, []) }, 'Import DATABASE.xlsx')));
}

async function importWorkbook(main, years) {
  const input = el('input', { type: 'file', accept: '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  input.addEventListener('change', async () => {
    const f = input.files && input.files[0];
    if (!f) return;
    const label = (window.prompt('Which school year is this?', schoolYear()) || '').trim();
    if (!label) return;
    if (years.some((y) => y.year === label) && !window.confirm('Replace the ' + label + ' plan with this workbook?')) return;
    try {
      const rec = fromWorkbook(await readWorkbook(await f.arrayBuffer()), label);
      await store.putPlan(rec);
      remember('year', label);
      store.setGradeHint(gradeHint(rec));
      showPlanner(main, location.hash.startsWith('#/plan/') ? location.hash.slice(7) : 'plan');
    } catch (err) {
      console.error(err);
      window.alert('That workbook could not be read: ' + err.message);
    }
  });
  input.click();
}

function render(main, ctx) {
  const { rec, grade } = ctx;
  const classes = () => rec.plan[grade] || (rec.plan[grade] = []);
  const classByNo = (no) => classes().find((c) => c.no === no) || null;
  let drag = null;
  let built = builtMap();
  const when = classDates(rec, grade);

  function builtMap() {
    const m = new Map();
    for (const d of ctx.decks) {
      const b = d.deck.built;
      if (b && b.year === rec.year && b.grade === grade) m.set(b.no, d);
    }
    return m;
  }

  const status = el('span', { class: 'pl-status' });
  let statusTimer = null;
  const say = (msg) => {
    status.textContent = msg || '';
    clearTimeout(statusTimer);
    if (msg) statusTimer = setTimeout(() => { status.textContent = ''; }, 2500);
  };

  const save = ctx.save;

  const tabs = el('span', { class: 'grades' }, rec.grades.map((g) => el('button', {
    class: 'chip' + (g === grade ? ' on' : ''),
    onclick: () => { remember('grade', g); ctx.reload(); }
  }, g)));

  const undoBtn = el('button', { class: 'btn quiet', disabled: true, onclick: () => undo() }, 'Undo');
  const bgSel = el('select', { class: 'pl-select', title: 'Title slide background on built decks', 'aria-label': 'Title background' },
    el('option', { value: 'blank', selected: rec.titleBg !== 'template' }, 'Blank title'),
    el('option', { value: 'template', selected: rec.titleBg === 'template' }, 'Template title'));
  bgSel.addEventListener('change', () => { rec.titleBg = bgSel.value; save(); });

  const search = el('input', { class: 'pl-search', placeholder: 'Filter songs', autocomplete: 'off', 'aria-label': 'Filter songs' });
  search.addEventListener('input', () => renderCatalog());
  const catList = el('div', { class: 'pl-catlist' });
  const table = el('table', { class: 'pl-grid' });
  const introList = el('datalist', { id: 'pl-intro' }, (rec.intro || []).map((m) => el('option', { value: m.name })));

  main.replaceChildren(el('div', { class: 'planner' },
    header(ctx, tabs, el('span', { class: 'spacer' }), status, bgSel, undoBtn),
    el('div', { class: 'pl-body' },
      el('aside', { class: 'pl-catalog' }, search, catList),
      el('div', { class: 'pl-gridwrap' }, table)), introList));

  keyHandler = (e) => {
    if (!document.body.contains(table)) { document.removeEventListener('keydown', keyHandler); return; }
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'z' || e.code === 'KeyZ')) { e.preventDefault(); undo(); }
  };
  document.addEventListener('keydown', keyHandler);

  // ---- lookups --------------------------------------------------------------

  const catClass = (category) => 'cat' + rec.categories.indexOf(category);
  const plays = (category, name, through) => playCount(rec, grade, category, name, through);

  /** The class a song was last in before its current run: 0 for a debut, -1 inside a run. */
  function lastSeen(category, name, no, slot) {
    const prev = classByNo(no - 1);
    if (prev && prev.slots[slot] === name) return -1;
    const idx = slotsOf(rec, category);
    let best = 0;
    for (const c of classes()) {
      if (c.no >= no) continue;
      for (const i of idx) if (c.slots[i] === name) best = Math.max(best, c.no);
    }
    return best;
  }
  function runStart(name, no, slot) {
    let prev;
    while ((prev = classByNo(no - 1)) && prev.slots[slot] === name) no--;
    return no;
  }
  function runLength(name, no, slot) {
    let n = 0, c = classByNo(no);
    while (c && c.slots[slot] === name) { n++; c = classByNo(c.no + 1); }
    return n;
  }

  function rollup(cls) {
    let min = 0, y = 0, n = 0, rug = 0, score = 0, scored = 0;
    cls.slots.forEach((name, i) => {
      if (!name || isSpecial(name)) return;
      const info = songInfo(rec, rec.slots[i], name);
      if (!info) return;
      min += info.min;
      if (info.turns === 'Y') y++; else if (info.turns === 'N') n++;
      if (info.loc === 'Rug') rug++;
      if (info.eng || info.cmf) { score += (info.eng + info.cmf) / 2; scored++; }
    });
    return { min, y, n, rug, avg: scored ? score / scored : 0 };
  }

  // ---- catalog --------------------------------------------------------------

  function renderCatalog() {
    const q = search.value.trim().toLowerCase();
    const out = [];
    if (!q) {
      out.push(el('div', { class: 'pl-cat-head' }, 'Placeholders'));
      for (const s of SPECIALS) {
        const chip = el('div', { class: 'pl-chip special', draggable: 'true',
          title: s === KIDS_CHOICE ? 'The class picks a song from the category'
            : s === NULL_SLOT ? 'Leave this slot empty on purpose: no slide in the deck' : 'Concert prep: an empty slide' }, s);
        chip.addEventListener('dragstart', (e) => { drag = { from: 'catalog', category: null, song: s }; e.dataTransfer.setData('text/plain', s); });
        out.push(chip);
      }
    }
    for (const category of rec.categories) {
      const all = rec.catalog[category] || [];
      const songs = all.filter((s) => !q || s.name.toLowerCase().includes(q));
      if (!songs.length) continue;
      const cc = catClass(category);
      const folded = !q && !expanded.has(category);
      out.push(el('div', { class: 'pl-cat-head ' + cc + (folded ? ' folded' : ''), role: 'button', tabindex: '0',
        onclick: () => { if (expanded.has(category)) expanded.delete(category); else expanded.add(category); renderCatalog(); } },
        el('span', { class: 'caret' }, '▾'), category, el('span', { class: 'count' }, String(songs.length))));
      if (folded) continue;
      for (const s of songs) out.push(catalogChip(category, s, all, cc));
    }
    catList.replaceChildren(...out);
  }

  function catalogChip(category, s, all, cc) {
    const used = plays(category, s.name);
    const max = s.max[grade] || 0;
    const chip = el('div', { class: 'pl-chip ' + cc + (s.shelf ? ' shelf' : '') + (max ? '' : ' nomax'), draggable: 'true' });
    const maxBtn = el('span', { class: 'maxbtn', title: 'Max for ' + grade }, max ? String(max) : '–');
    maxBtn.addEventListener('click', (e) => { e.stopPropagation(); editMax(s, maxBtn); });
    const bar = el('div', { class: 'bar' + (max && used > max ? ' over' : max && used === max ? ' full' : '') }, el('i'));
    bar.firstChild.style.width = max ? Math.min(100, used / max * 100) + '%' : '0';
    const pos = all.indexOf(s);
    const arrow = (label, d, title) => {
      const blocked = d < 0 ? pos <= 0 : pos >= all.length - 1;
      const b = el('b', { class: blocked ? 'off' : '', title }, label);
      b.addEventListener('click', (e) => { e.stopPropagation(); if (!blocked) moveSong(all, pos, d); });
      return b;
    };
    chip.append(
      el('div', { class: 'body' },
        el('div', { class: 'row1' }, el('span', { class: 'nm' }, s.name),
          el('span', { class: 'meta' }, r1(s.min) + ' min · ' + used + '/', maxBtn)),
        bar),
      el('div', { class: 'arrows' }, arrow('▲', -1, 'Move up'), arrow('▼', 1, 'Move down')));
    const timed = ctx.times.get(normName(s.name));
    chip.title = [s.pos, s.loc, 'Eng ' + s.eng, 'Cmf ' + s.cmf].filter(Boolean).join(' · ') +
      (timed ? ' · timed ' + r1(timed.min) + ' min (' + timed.n + ')' : '');
    chip.addEventListener('dragstart', (e) => { drag = { from: 'catalog', category, song: s.name }; e.dataTransfer.setData('text/plain', s.name); });
    chip.addEventListener('click', (e) => {
      if (!e.shiftKey) return;
      e.preventDefault();
      const to = shiftTarget(category, s.name);
      if (!to) { say('No open ' + category + ' slot left'); return; }
      sticky[category] = { song: s.name, slot: to.slot, no: to.no, grade, year: rec.year };
      apply([{ no: to.no, slot: to.slot, value: s.name }]);
      say('Added to class ' + to.no);
    });
    return chip;
  }

  /** Shift-click: the first empty slot, then the same song keeps to that column, class after class. */
  function shiftTarget(category, song) {
    const st = sticky[category];
    if (st && st.song === song && st.grade === grade && st.year === rec.year) {
      const c = classes().find((x) => x.no > st.no && !x.slots[st.slot]);
      return c ? { no: c.no, slot: st.slot } : null;
    }
    const idx = slotsOf(rec, category);
    for (const c of classes()) for (const i of idx) if (!c.slots[i]) return { no: c.no, slot: i };
    return null;
  }

  function editMax(s, span) {
    const input = el('input', { type: 'number', min: '0', class: 'maxin', value: String(s.max[grade] || 0) });
    span.replaceWith(input);
    input.focus();
    input.select();
    let done = false;
    const commit = (keep) => {
      if (done) return;
      done = true;
      const v = Math.max(0, parseInt(input.value, 10) || 0);
      if (keep && v !== (s.max[grade] || 0)) { s.max[grade] = v; save(); say('Max ' + v); }
      redraw();
    };
    input.addEventListener('blur', () => commit(true));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') commit(true);
      if (e.key === 'Escape') commit(false);
    });
  }

  // Songs past SUMMARY are the shelf; a song can't be moved across it.
  function moveSong(all, i, d) {
    const j = i + d;
    if (all[i].shelf !== all[j].shelf) { say('The shelf stays below'); return; }
    [all[i], all[j]] = [all[j], all[i]];
    save();
    renderCatalog();
  }

  // ---- grid -----------------------------------------------------------------

  function renderGrid() {
    const head = el('tr', {},
      el('th', { class: 'cls' }, 'Class'),
      el('th', { class: 'meta' }, 'Intro music'),
      el('th', { class: 'meta' }, 'Special'),
      rec.slots.map((c) => el('th', { class: catClass(c) }, c)),
      el('th', { class: 'roll' }, 'Totals'),
      el('th', { class: 'build' }));
    table.replaceChildren(el('thead', {}, head), el('tbody', {}, classes().map(renderRow)));
  }

  function renderRow(cls) {
    const r = rollup(cls);
    const deck = built.get(cls.no);
    const b = el('button', { class: 'btn quiet small', onclick: () => build(cls.no, b) }, 'Build');
    return el('tr', {},
      el('td', { class: 'cls' }, el('div', {}, String(cls.no)),
        when.has(cls.no) ? el('span', { class: 'when' }, when.get(cls.no)) : null,
        deck ? el('a', { class: 'built', href: '#/deck/' + deck.id }, 'built') : null),
      metaCell(cls, 'intro'),
      metaCell(cls, 'special'),
      rec.slots.map((category, i) => renderCell(cls, i, category)),
      el('td', { class: 'roll' },
        el('b', { class: r.min > LONG_CLASS ? 'long' : '' }, String(r1(r.min))), ' min · ',
        el('b', {}, String(r.y)), 'Y/', el('b', {}, String(r.n)), 'N · rug ', el('b', {}, String(r.rug)),
        ' · e/c ', el('b', {}, r.avg ? String(r1(r.avg)) : '–')),
      el('td', { class: 'build' }, b));
  }

  function metaCell(cls, field) {
    const input = el('input', { class: 'metain', value: cls[field] || '', spellcheck: 'false',
      list: field === 'intro' ? 'pl-intro' : null,
      'aria-label': (field === 'intro' ? 'Intro music' : 'Special') + ', class ' + cls.no });
    let committed = input.value;
    input.addEventListener('blur', () => {
      const v = input.value.trim();
      if (v === committed) return;
      committed = v;
      cls[field] = v;
      save();
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') input.blur();
      if (e.key === 'Escape') { input.value = committed; input.blur(); }
    });
    return el('td', { class: 'meta' }, input);
  }

  function renderCell(cls, slot, category) {
    const td = el('td', { class: 'slot' });
    const name = cls.slots[slot];
    const div = el('div', { class: 'cell ' + catClass(category) + (name ? '' : ' empty') });
    if (name) {
      const special = isSpecial(name);
      const info = special ? null : songInfo(rec, category, name);
      if (!info && !special) div.classList.add('missing');
      if (name === NULL_SLOT) div.classList.add('nullslot');
      const n = special ? 0 : plays(category, name, cls.no);
      const max = info ? info.max[grade] || 0 : 0;
      const first = !!info && n === 1;
      const last = !!info && max > 0 && n >= max;
      const label = first ? '*' + name + '*' : name;
      div.append(el('span', { class: 'nm' }, last ? el('u', {}, label) : label));
      const seen = special ? -1 : lastSeen(category, name, cls.no, slot);
      div.append(el('div', { class: 'foot' },
        el('span', {}, info ? r1(info.min) + ' min · ' + n + '/' + (max || '–') + (info.loc ? ' · ' + info.loc : '')
          : name === NULL_SLOT ? 'left empty' : special ? '' : 'not in catalog'),
        seen > 0 ? el('span', { class: 'last' }, 'last ' + seen) : seen === 0 ? el('span', { class: 'last' }, 'new') : null));

      const start = runStart(name, cls.no, slot);
      const len = runLength(name, start, slot);
      if (len > 1) {
        const part = cls.no === start ? 'run-start' : cls.no === start + len - 1 ? 'run-end' : 'run-mid';
        div.classList.add('run', part);
        td.classList.add(part);
        if (part === 'run-start') div.append(el('span', { class: 'runbadge' }, '×' + len));
      }
      const x = el('span', { class: 'x', title: 'Clear' }, '×');
      x.addEventListener('click', (e) => { e.stopPropagation(); apply([{ no: cls.no, slot, value: '' }]); });
      div.append(x);
      div.draggable = true;
      div.title = 'Shift-click to hold for another class';
      div.addEventListener('dragstart', (e) => {
        drag = { from: 'cell', category, song: name, no: cls.no, slot };
        e.dataTransfer.setData('text/plain', name);
      });
      div.addEventListener('click', (e) => { if (e.shiftKey) { e.preventDefault(); extendRun(name, cls.no, slot); } });
    }
    div.addEventListener('dragover', (e) => {
      if (!drag || (drag.category && drag.category !== category)) return;
      e.preventDefault();
      div.classList.add('over');
    });
    div.addEventListener('dragleave', () => div.classList.remove('over'));
    div.addEventListener('drop', (e) => {
      e.preventDefault();
      div.classList.remove('over');
      if (drag) drop(cls.no, slot);
    });
    td.append(div);
    return td;
  }

  function extendRun(name, no, slot) {
    const start = runStart(name, no, slot);
    const end = start + runLength(name, start, slot) - 1;
    const next = classByNo(end + 1);
    if (!next) { say('No class after ' + end); return; }
    const there = next.slots[slot];
    if (there && there !== name && !window.confirm('Class ' + next.no + ' has ' + there + ' there. Replace it with ' + name + '?')) return;
    apply([{ no: next.no, slot, value: name }]);
  }

  function drop(no, slot) {
    const d = drag;
    drag = null;
    if (d.category && d.category !== rec.slots[slot]) return;
    if (d.from === 'catalog') { apply([{ no, slot, value: d.song }]); return; }
    if (d.no === no && d.slot === slot) return;
    const existing = classByNo(no).slots[slot];
    apply([{ no, slot, value: d.song }, { no: d.no, slot: d.slot, value: existing || '' }]);
  }

  function apply(edits) {
    const before = edits.map((e) => ({ no: e.no, slot: e.slot, value: classByNo(e.no).slots[e.slot] }));
    for (const e of edits) classByNo(e.no).slots[e.slot] = e.value;
    undoStack.push({ slots: before, maxes: raiseLimits(edits) });
    undoBtn.disabled = false;
    save();
    redraw();
  }

  // Placing a song it has no room for lifts its Max to match: 5/5 becomes 6/6.
  function raiseLimits(edits) {
    const seen = new Set(), previous = [];
    for (const e of edits) {
      if (!e.value || isSpecial(e.value)) continue;
      const category = rec.slots[e.slot];
      if (seen.has(category + ' ' + e.value)) continue;
      seen.add(category + ' ' + e.value);
      const s = songInfo(rec, category, e.value);
      if (!s) continue;
      const n = plays(category, e.value);
      if ((s.max[grade] || 0) >= n) continue;
      previous.push({ s, max: s.max[grade] || 0 });
      s.max[grade] = n;
    }
    return previous;
  }

  function undo() {
    const step = undoStack.pop();
    if (!step) return;
    for (const m of step.maxes) m.s.max[grade] = m.max;
    for (const e of step.slots) classByNo(e.no).slots[e.slot] = e.value;
    undoBtn.disabled = !undoStack.length;
    save();
    redraw();
    say('Undone');
  }

  function redraw() {
    const wrap = table.parentNode;
    const top = wrap.scrollTop, left = wrap.scrollLeft;
    renderGrid();
    renderCatalog();
    wrap.scrollTop = top;
    wrap.scrollLeft = left;
  }

  // ---- decks ----------------------------------------------------------------

  async function build(no, btn) {
    btn.disabled = true;
    if (!(await ctx.build(grade, no))) btn.disabled = false;
  }

  redraw();
}
