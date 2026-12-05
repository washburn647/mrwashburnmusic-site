/* For the site's installable parts (each has a manifest.webmanifest and these icons).
   - Chrome is kept from offering to install by itself: the homepage's tour says how.
   - In an installed app there is no back button or address bar, so a page with no way home of
     its own asks for one with data-home on this script, and gets a small round button, top
     left, there only (not when a Song Videos player already shows its way back, /videos/back.js):
       <script src="/assets/app/app.js" data-home="/home/" defer></script>
   data-home-at="right" puts it top right instead (the video players, whose own buttons are on the left).
   Nothing is kept or sent. */
(() => {
  addEventListener('beforeinstallprompt', (e) => e.preventDefault());

  const home = document.currentScript?.dataset.home;
  const side = document.currentScript?.dataset.homeAt === 'right' ? 'right' : 'left';
  const app = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
  if (!home || !app) return;

  const css = document.createElement('style');
  css.textContent = `
.app-home{position:fixed;top:max(10px,env(safe-area-inset-top));${side}:max(10px,env(safe-area-inset-${side}));z-index:2147482000;display:block;width:44px;height:44px;
  border-radius:50%;box-shadow:0 3px 0 rgba(0,0,0,.25);transition:transform .15s}
.app-home:hover{transform:translateY(-2px)}
.app-home img{display:block;width:100%;height:100%;border-radius:50%}
@media print{.app-home{display:none}}`;
  const a = document.createElement('a');
  a.className = 'app-home';
  a.href = home;
  a.setAttribute('aria-label', 'Mr. Washburn Music');
  const img = document.createElement('img');
  img.src = '/assets/app/icon-192.png';
  img.alt = '';
  a.append(img);
  const add = () => setTimeout(() => {
    if (document.querySelector('.videos-back')) return;
    document.head.append(css);
    document.body.append(a);
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add();
})();
