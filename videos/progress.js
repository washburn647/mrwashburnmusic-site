/* Which songs Kyle's students have reached this school year, from the Class app's planner, so
   Song Videos can lock the ones a grade hasn't had yet.

   The Worker reads this year's plan (private, in the Class app's bucket) and sends only this
   (`reached` in reached.js, /api/videos/progress):
     { year, grades: ['PK', 'K', '1'], planned: [key], done: { PK: [key], K: [key], 1: [key] } }
   key = category|song, both as normName gives them. `planned`: every song slated in any
   grade's class this year, or with a Max in one. `done`: for each grade, the songs slated in
   the classes it has reached by today (calendar; PK by week). `max`: for each grade, the songs
   with a Max there this year. `icons`: key -> every catalog song's icon (a picture hash) from its
   slide in the category deck, served at /api/videos/icon/<hash>. No calendar or no plan: { year }.

   The page (`lockedFor`): a student picks a grade; a video is open when its song is done in
   that grade or a lower one this year, when a lower grade has it on the plan (a Max: they had it
   there last year, as the Class app's menus count it), or when it isn't on this year's plan. Everyone else, or
   with nothing from the planner, sees everything. */

/* The same as the Class app's normName (class/plans.js), which this page doesn't load. */
export function normName(s) {
  return String(s || '').toLowerCase()
    .replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
    .replace(/[^a-z0-9']+/g, ' ').trim();
}

/** This year's planner keys a video's song matches: its own `song`, else its title, in its
    category first, then by name in any category. None: the song isn't on this year's plan. */
export function plannerKeys(progress, categoryName, item) {
  const name = normName(item.song || item.title);
  const planned = (progress && progress.planned) || [];
  if (!name) return [];
  const here = planned.filter((k) => k === normName(categoryName) + '|' + name);
  return here.length ? here : planned.filter((k) => k.slice(k.indexOf('|') + 1) === name);
}

export function lockedFor(progress, grade, categoryName, item) {
  if (!progress || !Array.isArray(progress.grades) || !progress.done) return false;
  const at = progress.grades.indexOf(grade);
  if (at < 0) return false;
  const keys = plannerKeys(progress, categoryName, item);
  if (!keys.length) return false;
  const max = progress.max || {};
  const open = new Set([...progress.grades.slice(0, at + 1).flatMap((g) => progress.done[g] || []),
    ...progress.grades.slice(0, at).flatMap((g) => max[g] || [])]);
  return !keys.some((k) => open.has(k));
}

/** The video's song icon from the Class app's slides (/api/videos/icon/<hash>), or '': every
    song in the catalog has one, planned this year or not. Matched like plannerKeys. */
export function iconFor(progress, categoryName, item) {
  const icons = progress && progress.icons;
  const name = normName(item.song || item.title);
  if (!icons || !name) return '';
  const keys = Object.keys(icons);
  const here = keys.filter((k) => k === normName(categoryName) + '|' + name);
  const hash = (here.length ? here : keys.filter((k) => k.slice(k.indexOf('|') + 1) === name)).map((k) => icons[k])
    .find((h) => /^[0-9a-f]{16,128}$/.test(h || ''));
  return hash ? '/api/videos/icon/' + hash : '';
}
