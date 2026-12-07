/* The Worker's half of Song Videos' locks (see progress.js): what this year's plan in the Class
   app has reached, by grade, as of a date. Only song names and categories leave the plan. */

import { normName, classAsOf, isSpecial } from '../class/plans.js';

const key = (category, song) => normName(category) + '|' + normName(song);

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
        const k = key(rec.slots[i], song);
        planned.add(k);
        if (c.no <= through) mine.add(k);
      });
    }
    done[g] = [...mine];
  }
  for (const [category, list] of Object.entries(rec.catalog || {})) {
    for (const s of list || []) if (!s.shelf && Object.values(s.max || {}).some((n) => n > 0)) planned.add(key(category, s.name));
  }
  return { ...out, grades: [...rec.grades], planned: [...planned], done };
}

