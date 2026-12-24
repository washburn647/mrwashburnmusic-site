/* What this device has heard, and the recordings starred on it: two lists of track ids in
   localStorage (library.heard, library.stars). They stay in this browser; nothing is sent.
   A track Kyle takes away keeps its place in the lists, so it comes back as it was. */

const KEYS = { heard: 'library.heard', stars: 'library.stars' };

function read(name) {
  try {
    const a = JSON.parse(localStorage.getItem(KEYS[name]) || '[]');
    return new Set(Array.isArray(a) ? a.filter((id) => typeof id === 'string') : []);
  } catch { return null; }
}

const lists = { heard: read('heard') || new Set(), stars: read('stars') || new Set() };

function change(name, id, on) {
  lists[name] = read(name) || lists[name];   // another tab may have added some
  if (on) lists[name].add(id); else lists[name].delete(id);
  try { localStorage.setItem(KEYS[name], JSON.stringify([...lists[name]])); } catch { /* private window: kept for this visit */ }
}

export const isHeard = (id) => lists.heard.has(id);
export const isStarred = (id) => lists.stars.has(id);
export const setHeard = (id) => change('heard', id, true);
export const setStar = (id, on) => change('stars', id, on);

/** Calls back when another tab changes the lists. */
export function onOtherTab(fn) {
  addEventListener('storage', (e) => {
    const name = Object.keys(KEYS).find((k) => KEYS[k] === e.key);
    if (!name && e.key !== null) return;
    for (const k of name ? [name] : Object.keys(KEYS)) lists[k] = read(k) || lists[k];
    fn();
  });
}

/** How much has to play before a recording counts as heard: 30 seconds, or half of a short one. */
export const enough = (secs) => Math.min(30, (secs || 60) / 2);

/** Adds up what really played: skipping ahead doesn't count, and neither does a pause. Measured
    by the clock as well as the recording, since a locked screen can report only now and then. */
export function listener(clock = () => performance.now() / 1000) {
  let total = 0, pos = 0, at = clock();
  const from = (p) => { pos = p; at = clock(); };
  return {
    from,
    restart() { total = 0; from(0); },
    to(p) {
      total += Math.max(0, Math.min(p - pos, clock() - at));
      from(p);
      return total;
    },
  };
}
