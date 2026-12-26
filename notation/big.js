/* The big screen: a tune with nothing else round it, for a class to read off a projector or a board. It's a shared
   tune's page (view.js) over the whole screen, as big as fits, and awake. */
import { view } from './view.js';
import { h } from './parts.js';
import { lastUsed } from './tune.js';

/** Shows it. as: whose part they read and what for (readers.js), to begin with; another: there are more of them (view.js); closed(): once they're done. */
export function present(tune, as = { v: '', is: '' }, another = undefined, closed = () => {}) {
  const it = structuredClone(tune), from = document.querySelector(':focus-visible'), stage = h('div', { class: 'ns-stage', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Present' });
  it.measures.length = lastUsed(it) + 1;
  // Nothing under it can be pressed or tabbed to.
  const under = [...document.body.children].filter((x) => !x.inert);
  for (const x of under) x.inert = true;
  document.body.append(stage);
  const page = view(stage, it, { from: as, close, another });

  /* A screen that goes dark in the middle of a song is no use to a class. */
  let lock = null;
  const awake = () => { if (!lock && !document.hidden) navigator.wakeLock?.request('screen').then((l) => { if (!stage.isConnected) { l.release(); return; } lock = l; l.addEventListener('release', () => { lock = null; }); }).catch(() => { /* a low battery, say */ }); };
  document.addEventListener('visibilitychange', awake);
  awake();
  // On an iPad, scrolling would leave the full screen.
  const mouse = matchMedia('(any-pointer: fine)').matches;
  const full = () => { if (document.fullscreenElement) document.exitFullscreen(); else stage.requestFullscreen?.().catch(() => { /* it has the window, then */ }); };
  // Escape leaves the full screen and this with it; F only the full screen, as in Class.
  let stays = false;
  const changed = () => { if (!document.fullscreenElement && !stays) close(); stays = false; };
  const key = (e) => { if (/^f$/i.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest?.('input, select')) { stays = !!document.fullscreenElement; full(); } };
  stage.addEventListener('fullscreenchange', changed);
  document.addEventListener('keydown', key);
  // The browser's Back, say.
  addEventListener('hashchange', close);
  if (mouse) full();

  function close() {
    document.removeEventListener('visibilitychange', awake);
    document.removeEventListener('keydown', key);
    removeEventListener('hashchange', close);
    stage.removeEventListener('fullscreenchange', changed);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    lock?.release().catch(() => {});
    page.destroy();
    stage.remove();
    for (const x of under) x.inert = false;
    from?.focus();
    closed();
  }
  return { close };
}
