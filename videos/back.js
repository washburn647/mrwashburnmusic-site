/* For a player page opened from Song Videos (/videos/): a round button back to it, top right.
   In Music Class it points on (→) and coming back counts that category as done; a player can
   say it has ended with document.dispatchEvent(new Event('videos:done')), and the button calls.
   Opened any other way, the page shows no button. Add it to a player with
     <script src="/videos/back.js"></script> */
(() => {
  let from = null;
  try { from = sessionStorage.getItem('videos.from'); } catch { /* private window */ }
  if (!from || !from.startsWith('/videos/')) return;
  const inClass = from.includes('#/class');
  const css = document.createElement('style');
  css.textContent = `
.videos-back{position:fixed;top:14px;right:14px;z-index:2147483000;display:grid;place-items:center;width:56px;height:56px;border-radius:50%;
  background:rgba(246,241,228,.95);color:#2F4A3A;box-shadow:0 5px 0 rgba(0,0,0,.3);transition:transform .15s}
.videos-back:hover{transform:translateY(-2px)}
.videos-back svg{width:56%;height:56%}
.videos-back.done{background:#F2C14E;width:78px;height:78px;animation:videos-call 1.2s ease-in-out infinite}
@keyframes videos-call{50%{transform:scale(1.12);box-shadow:0 5px 0 rgba(0,0,0,.3),0 0 0 16px rgba(242,193,78,0)}}
@media (prefers-reduced-motion:reduce){.videos-back.done{animation:none}}`;
  const a = document.createElement('a');
  a.className = 'videos-back';
  a.href = from;
  a.setAttribute('aria-label', inClass ? 'Next' : 'Back');
  a.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${inClass ? 'M5 12h13M12 5l7 7-7 7' : 'M19 12H6M12 5l-7 7 7 7'}" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  // Replace this page in the tab's history, so the browser's back button doesn't come back here.
  a.addEventListener('click', (e) => { e.preventDefault(); location.replace(from); });
  document.addEventListener('videos:done', () => a.classList.add('done'));
  const add = () => { document.head.append(css); document.body.append(a); };
  if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
})();
