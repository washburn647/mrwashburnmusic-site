/* The Worker's half of Song Videos' locks (see progress.js): what this year's plan in the Class
   app has reached, by grade, as of a date. Only song names and categories leave the plan. */

import { normName, classAsOf, isSpecial, indexSongs } from '../class/plans.js';
import { markDeck } from '../class/marks.js';

const key = (category, song) => normName(category) + '|' + normName(song);

/** Every song slated in any grade's class this year, or with a Max in one (not shelved). */
function plannedKeys(rec) {
  const out = new Set();
  for (const classes of Object.values(rec.plan || {})) {
    for (const c of classes || []) {
      (c.slots || []).forEach((song, i) => { if (song && !isSpecial(song) && rec.slots[i]) out.add(key(rec.slots[i], song)); });
    }
  }
  for (const [category, list] of Object.entries(rec.catalog || {})) {
    for (const s of list || []) if (!s.shelf && Object.values(s.max || {}).some((n) => n > 0)) out.add(key(category, s.name));
  }
  return out;
}

/** "2026-27" for a YYYY-MM-DD from August on, else the year before. */
export function yearOf(iso) {
  const y = Number(iso.slice(0, 4)), m = Number(iso.slice(5, 7));
  const a = m >= 8 ? y : y - 1;
  return a + '-' + String((a + 1) % 100).padStart(2, '0');
}

export function reached(rec, iso) {
  const out = { year: rec && rec.year || yearOf(iso) };
  if (!rec || !Array.isArray(rec.grades) || !Array.isArray(rec.slots) || !rec.plan) return out;
  const planned = new Set();
  const done = {};
  for (const g of rec.grades) {
    const through = classAsOf(rec, g, iso);
    if (through == null) return out;
    const mine = new Set();
    for (const c of rec.plan[g] || []) {
      (c.slots || []).forEach((song, i) => {
        if (!song || isSpecial(song) || !rec.slots[i]) return;
        if (c.no <= through) mine.add(key(rec.slots[i], song));
      });
    }
    done[g] = [...mine];
  }
  // Songs with a Max in a grade: a student in a later grade had them last year (the Class
  // app's lockedSlides rule), so they're open from the next grade up.
  const max = Object.fromEntries(rec.grades.map((g) => [g, []]));
  for (const [category, list] of Object.entries(rec.catalog || {})) {
    for (const s of list || []) {
      const k = key(category, s.name);
      for (const g of rec.grades) if ((s.max || {})[g] > 0) max[g].push(k);
    }
  }
  for (const k of plannedKeys(rec)) planned.add(k);
  return { ...out, grades: [...rec.grades], planned: [...planned], done, max };
}


/** key -> the song's icon (a picture hash) from its category deck: the first slide naming the
    song that has one, found the way the class builder finds song slides. Every song in the
    catalog, planned this year or not. decks: [{ name, deck }], each deck a synced record
    ({ id, name, deck: { slides } }) or the slides' deck itself. The slides are marked again
    (marks.js) on a copy, as the Class app does when a deck loads, in case the stored copy
    predates a rule. */
export function songIcons(rec, decks) {
  const out = {};
  if (!rec || !Array.isArray(rec.categories) || !rec.catalog) return out;
  for (const category of rec.categories) {
    const found = decks.find((d) => normName(d.name) === normName(category));
    const stored = found && (found.deck && found.deck.deck ? found.deck.deck : found.deck);
    if (!stored || !Array.isArray(stored.slides)) continue;
    let marked = null;
    try { marked = markDeck(structuredClone(stored)); } catch { /* the stored marks only */ }
    const list = (rec.catalog[category] || []).map((s) => s.name);
    let index;
    try { index = indexSongs(stored, list); } catch { continue; }
    for (const name of list) {
      for (const i of index.get(normName(name)) || []) {
        const icon = [marked && marked.slides[i], stored.slides[i]].map((sl) => sl && sl.song && sl.song.icon).find((h) => /^[0-9a-f]{16,128}$/.test(h || ''));
        if (icon) { out[key(category, name)] = icon; break; }
      }
    }
  }
  return out;
}
