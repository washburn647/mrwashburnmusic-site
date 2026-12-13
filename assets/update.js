/* New version: when the site has been deployed since this page loaded, a pop-up asks to refresh.
     <script src="/assets/update.js" defer></script>     (in every page's <head>; tests/update.test.mjs checks)
   /api/version answers the Worker's deploy id (CF_VERSION_METADATA), which changes with every
   deploy, so nothing needs bumping by hand. The page notes the id it started with, then asks
   again when it comes back into view (an app on a home screen, a tab), when it goes back online,
   and every few minutes while it is open. Only that id is fetched; nothing is sent.
   It waits while the page is full screen (Class's Present mode) or a video or sound is playing.
   Refresh also asks the page's service worker (Class, Song Burner) for its newest copy first. */
(() => {
  if (window.mwmUpdate) return;
  const URL_ = '/api/version';
  const EVERY = 5 * 60 * 1000;     // ask this often while the page is open and in view
  const MIN_GAP = 20 * 1000;       // and never more often than this
  const SNOOZE = 30 * 60 * 1000;   // "Later" puts it off this long, or until the page comes back into view
  let start = '', latest = '', last = 0, asking = false, shown = null, snoozed = 0, waiting = 0;

  async function check(force) {
    if (asking || shown || (!force && Date.now() - last < MIN_GAP)) return;
    asking = true;
    last = Date.now();
    try {
      const res = await fetch(URL_, { cache: 'no-store', credentials: 'same-origin' });
      const v = res.ok ? String((await res.json()).v || '') : '';
      if (v) {
        if (!start) start = v;
        else if (v !== start) { latest = v; offer(); }
      }
    } catch (e) { /* offline: ask again later */ }
    asking = false;
  }

  const busy = () => !!document.fullscreenElement || !!document.webkitFullscreenElement ||
    [...document.querySelectorAll('video,audio')].some((m) => !m.paused && !m.ended);

  function offer() {
    if (!latest || shown || document.visibilityState !== 'visible' || Date.now() < snoozed) return;
    if (busy()) { clearTimeout(waiting); waiting = setTimeout(offer, 3000); return; }
    show();
  }

  const css = `
:host{all:initial}
*{box-sizing:border-box;font-family:"Fredoka",ui-rounded,"Segoe UI",system-ui,sans-serif}
.up-bg{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:16px;background:rgba(30,40,33,.45)}
.up-box{width:min(340px,100%);padding:22px 20px 18px;border-radius:20px;background:#F6F1E4;color:#2F4A3A;text-align:center;
  box-shadow:0 14px 40px rgba(0,0,0,.3),0 0 0 1px rgba(47,74,58,.12)}
.up-msg{margin:0 0 16px;font-size:20px;line-height:1.35}
.up-go{display:block;width:100%;padding:12px 18px;border:0;border-radius:999px;background:#2F4A3A;color:#F6F1E4;font-size:19px;cursor:pointer}
.up-go:disabled{opacity:.6;cursor:default}
.up-later{margin-top:8px;padding:6px 12px;border:0;background:transparent;color:#5B6B5F;font-size:15px;cursor:pointer}
.up-go:focus-visible,.up-later:focus-visible{outline:2px solid #2F4A3A;outline-offset:2px}
@media print{.up-bg{display:none}}`;

  function show() {
    const host = document.createElement('div');
    host.id = 'mwm-update';
    const root = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = css;
    const bg = document.createElement('div');
    bg.className = 'up-bg';
    const box = document.createElement('div');
    box.className = 'up-box';
    box.setAttribute('role', 'alertdialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-labelledby', 'up-msg');
    const msg = document.createElement('p');
    msg.className = 'up-msg';
    msg.id = 'up-msg';
    msg.textContent = 'A new version is ready.';
    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'up-go';
    go.textContent = 'Refresh';
    go.addEventListener('click', () => { go.disabled = true; refresh(); });
    const later = document.createElement('button');
    later.type = 'button';
    later.className = 'up-later';
    later.textContent = 'Later';
    later.addEventListener('click', () => {
      host.remove();
      shown = null;
      snoozed = Date.now() + SNOOZE;
    });
    box.append(msg, go, later);
    bg.append(box);
    root.append(style, bg);
    document.body.append(host);
    shown = host;
    go.focus();
  }

  async function refresh() {
    try {
      const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
      if (reg) await Promise.race([reg.update(), new Promise((r) => setTimeout(r, 2000))]);
    } catch (e) { /* reload anyway */ }
    location.reload();
  }

  const back = () => {
    if (document.visibilityState !== 'visible') return;
    snoozed = 0;
    if (latest) offer(); else check(false);
  };
  document.addEventListener('visibilitychange', back);
  window.addEventListener('focus', back);
  window.addEventListener('online', () => check(true));
  // A page brought back from the browser's back-forward cache is the old one.
  window.addEventListener('pageshow', (e) => { if (e.persisted) check(true); });
  setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    if (latest) offer(); else check(false);
  }, EVERY);
  check(true);

  // For tests: ask now.
  window.mwmUpdate = { check: () => check(true) };
})();
