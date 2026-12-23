/* The site's own counts: a small note to /api/count when the page opens, and when a video or
   game on it is played to the end (countPost in worker/index.js; Kyle sees the totals at
   /studio/stats/). Every public page loads it, beside feedback.js:
     <script src="/assets/count.js" defer></script>
   A visit says only the page, whether it is this device's first page today (and if so, whether
   it came on an earlier day too), phone, tablet or computer, and whether the site was opened as
   an app. No id: the device keeps the day it last
   counted itself and sends only yes or no. Kyle's studio sign-in goes along, so he isn't counted.
   A page counts a play or an ending with
     document.dispatchEvent(new CustomEvent('mwm:count', { detail: { kind, key } }))
   kind 'play' or 'done' (key: a Song Videos card's id, or none for the page itself), 'grade'
   (key: the grade picked on Song Videos, or guest), 'class' (key: Music Class's start, stepN or
   end). A player's videos:done counts too. */
(() => {
  if (window.mwmCounted) return;
  window.mwmCounted = true;
  const page = location.pathname;

  const send = (note) => {
    try {
      fetch('/api/count', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ page, ...note }), keepalive: true }).catch(() => {});
    } catch (e) { /* counting never gets in the way */ }
  };

  const day = () => {
    const d = new Date();
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  };
  // back: this device's first page today, and it came on an earlier day too.
  let fresh = false, back = false;
  try {
    const last = localStorage.getItem('mwm.counted');
    if (last !== day()) {
      localStorage.setItem('mwm.counted', day());
      fresh = true;
      back = last != null;
    }
  } catch (e) { /* private window: not counted as a visitor */ }

  const coarse = matchMedia('(pointer: coarse)').matches;
  const small = Math.min(screen.width, screen.height) < 600;
  const device = coarse ? (small ? 'phone' : 'tablet') : 'computer';
  const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  send({ kind: 'v', fresh, back, device, app });

  // The same ending twice in a row (a player saying so again) counts once.
  let last = '', lastAt = 0;
  const count = (kind, key) => {
    const k = kind + '|' + (key || '');
    if (k === last && Date.now() - lastAt < 5000) return;
    last = k;
    lastAt = Date.now();
    send(key ? { kind, key: String(key) } : { kind });
  };
  document.addEventListener('mwm:count', (e) => {
    const { kind, key } = e.detail || {};
    if (['play', 'done', 'grade', 'class'].includes(kind)) count(kind, key);
  });
  let ended = false;
  document.addEventListener('videos:done', () => { if (!ended) { ended = true; count('done'); } });
})();
