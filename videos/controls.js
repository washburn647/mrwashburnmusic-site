/* The controls every song video has, the same on every player (videos/CONTROLS.md is the standard):
     - Volume: a slider, top left of the stage, for everything the page plays (its videos and its
       Web Audio sounds), kept on this device (videos.volume in localStorage).
     - Mic (a player that listens): its #mic button moves in beside the slider, fills green with
       what the mic hears, and gets a ? beside it with tips for getting the mic to work.
   Skip intro and End are in controls.css; the way back is back.js.

   Load it in the head, after controls.css and before the player's own scripts, so the volume
   reaches every video and every sound the player makes:
     <link rel="stylesheet" href="/videos/controls.css">
     <script src="/videos/controls.js"></script>
   A player that listens keeps its own #mic button (its own click: on and off) and opens the mic
   with /videos/echo/listen.js, which tells this script what it hears (EchoListen.live.level).

   Privacy: the level is read on this device, drawn, and forgotten. Nothing is kept or sent. */
(() => {
  'use strict';
  const KEY = 'videos.volume';
  let vol = 1;
  try { const s = localStorage.getItem(KEY); if (s != null && isFinite(+s)) vol = Math.max(0, Math.min(1, +s)); } catch { /* private window */ }

  // ---- the volume, for every video and audio element (where the browser lets a page set it)
  const real = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'volume');
  // iPads ignore a video's volume (it stays 1): the players test for that, so there it's left
  // alone, and the slider reaches only the Web Audio sounds (and videos the player plays through it).
  const canVol = (() => { const a = document.createElement('audio'); real.set.call(a, 0.5); return real.get.call(a) === 0.5; })();
  const wanted = new WeakMap();
  const media = new Set();
  if (canVol) {
    Object.defineProperty(HTMLMediaElement.prototype, 'volume', {
      configurable: true, enumerable: true,
      get() { return wanted.has(this) ? wanted.get(this) : real.get.call(this); },
      set(v) { wanted.set(this, v); media.add(this); real.set.call(this, Math.max(0, Math.min(1, v * vol))); },
    });
    // a video that never had its volume set still follows the slider
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (!wanted.has(this)) this.volume = real.get.call(this);
      return play.call(this);
    };
  }

  // ---- and every Web Audio sound: what goes to the speakers goes through one gain first
  const masters = new WeakMap();
  const contexts = new Set();
  const connect = AudioNode.prototype.connect, disconnect = AudioNode.prototype.disconnect;
  const masterOf = (ctx) => {
    let g = masters.get(ctx);
    if (!g) {
      g = ctx.createGain();
      g.gain.value = vol;
      connect.call(g, ctx.destination);
      masters.set(ctx, g);
      contexts.add(ctx);
    }
    return g;
  };
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to && to === this.context?.destination && to instanceof AudioDestinationNode) {
      connect.call(this, masterOf(this.context), ...rest);
      return to;
    }
    return connect.call(this, to, ...rest);
  };
  AudioNode.prototype.disconnect = function (to, ...rest) {
    if (to && to === this.context?.destination && to instanceof AudioDestinationNode) return disconnect.call(this, masterOf(this.context), ...rest);
    return disconnect.call(this, ...(to === undefined ? [] : [to, ...rest]));
  };

  function setVolume(v) {
    vol = Math.max(0, Math.min(1, v));
    try { localStorage.setItem(KEY, String(vol)); } catch { /* private window */ }
    if (canVol) for (const m of media) real.set.call(m, Math.max(0, Math.min(1, wanted.get(m) * vol)));
    for (const ctx of contexts) {
      if (ctx.state === 'closed') { contexts.delete(ctx); continue; }
      const g = masters.get(ctx).gain;
      g.cancelScheduledValues(ctx.currentTime);
      g.setTargetAtTime(vol, ctx.currentTime, 0.03);
    }
    bar?.classList.toggle('vc-muted', vol === 0);
  }

  // ---- the bar, top left of the stage
  let bar = null;
  const SPEAKER = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1 3.5h2l2.5-2v7L3 6.5H1z" fill="#fff"/><path class="vc-w1" d="M7 3a3 3 0 0 1 0 4" stroke="#fff" stroke-width=".7" fill="none" stroke-linecap="round"/><path class="vc-w2" d="M8.2 2a4.5 4.5 0 0 1 0 6" stroke="#fff" stroke-width=".7" fill="none" stroke-linecap="round"/></svg>';
  const TIPS = [
    ['Tap the mic button', 'and when the browser asks to use the microphone, choose <b>Allow</b>.'],
    ['Blocked before?', 'Tap the lock or settings icon by the web address, set <b>Microphone</b> to <b>Allow</b>, then reload the page.'],
    ['On an iPad', 'open <b>Settings → Apps → Safari → Microphone</b> (or Settings → Safari on older iPads) and pick <b>Ask</b> or <b>Allow</b>, then reload.'],
    ['On a Chromebook or computer', 'check the sound settings: the right microphone is picked, and it isn\'t muted or turned all the way down.'],
    ['Only one at a time', 'close other tabs and apps that use the mic (video calls, recorders), then try again.'],
    ['Sing close by', 'and watch the mic button fill up green. If it stays empty, the mic isn\'t hearing you.'],
  ];

  function build() {
    const stage = document.getElementById('stage') || document.body;
    bar = document.createElement('div');
    bar.className = 'vc-bar';
    bar.classList.toggle('vc-muted', vol === 0);
    const box = document.createElement('label');
    box.className = 'vc-vol';
    box.innerHTML = SPEAKER;
    const range = document.createElement('input');
    Object.assign(range, { type: 'range', min: '0', max: '1', step: '0.05', value: String(vol) });
    range.setAttribute('aria-label', 'Volume');
    range.addEventListener('input', () => setVolume(+range.value));
    box.append(range);
    bar.append(box);
    // a player's own button that belongs up here too (Closet Key's way back to its menu)
    for (const el of document.querySelectorAll('[data-vc-bar]')) bar.append(el);

    const mic = document.getElementById('mic');
    if (mic) {
      mic.classList.add('vc-mic');
      if (!mic.querySelector('.vc-lv')) mic.insertAdjacentHTML('afterbegin', '<span class="vc-lv" aria-hidden="true"></span>');
      const help = document.createElement('button');
      help.type = 'button';
      help.className = 'vc-help';
      help.setAttribute('aria-label', 'Help with the microphone');
      help.setAttribute('aria-expanded', 'false');
      help.innerHTML = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M3.4 3.7a1.7 1.7 0 1 1 2.4 1.5c-.5.3-.8.6-.8 1.2v.3" stroke="#fff" stroke-width="1" fill="none" stroke-linecap="round"/><circle cx="5" cy="8.1" r=".65" fill="#fff"/></svg>';
      const tips = document.createElement('div');
      tips.className = 'vc-tips';
      tips.hidden = true;
      tips.setAttribute('role', 'dialog');
      tips.setAttribute('aria-label', 'Getting the mic to work');
      tips.innerHTML = '<button type="button" class="vc-x" aria-label="Close"><svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2.5 2.5l5 5M7.5 2.5l-5 5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg></button>'
        + '<h2>Getting the mic to work</h2><ol>' + TIPS.map(([a, b]) => `<li><b>${a}</b> ${b}</li>`).join('') + '</ol>';
      const open = (on) => { tips.hidden = !on; help.setAttribute('aria-expanded', String(on)); };
      // the player's own clicks (on the stage) never hear these
      for (const n of [help, tips]) n.addEventListener('pointerdown', (e) => e.stopPropagation());
      help.addEventListener('click', (e) => { e.stopPropagation(); open(tips.hidden); });
      tips.addEventListener('click', (e) => { e.stopPropagation(); if (e.target.closest('.vc-x')) open(false); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !tips.hidden) open(false); });
      bar.append(mic, help);
      stage.append(tips);
      // the level: what the mic hears, about 30 times a second
      let shown = -1;
      const meter = () => {
        const L = window.EchoListen?.live;
        const lv = L && L.isOpen && !mic.classList.contains('off') ? L.level : 0;
        const q = Math.round(lv * 40) / 40;
        if (q !== shown) { shown = q; mic.style.setProperty('--vc-lv', String(q)); mic.classList.toggle('vc-hearing', q > 0.2); }
        requestAnimationFrame(meter);
      };
      requestAnimationFrame(meter);
    }
    stage.append(bar);
    // sizes follow the stage's width (1u = 1% of it), as Skip and End do
    const size = () => stage.style.setProperty('--vc-u', `${Math.max(stage.clientWidth, 320) / 100}px`);
    size();
    new ResizeObserver(size).observe(stage);
  }
  // ---- watched: once this device has played a player past its intro, the intro is skipped
  // (its #skip tapped as soon as it shows), unless the page was opened with ?intro (the card's
  // Play intro). Song Videos marks the cards it hasn't. The list stays on this device.
  const SEEN = 'videos.seen';
  const here = location.pathname.replace(/index\.html$/, '');
  const wantIntro = new URLSearchParams(location.search).has('intro');
  const seenList = () => { try { const a = JSON.parse(localStorage.getItem(SEEN) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
  const markSeen = () => {
    const a = seenList();
    if (!a.includes(here)) try { localStorage.setItem(SEEN, JSON.stringify([...a, here].slice(-300))); } catch { /* private window */ }
  };
  function watchIntro() {
    const skip = document.getElementById('skip');
    if (!skip) return;
    const up = () => !skip.hidden && !skip.classList.contains('hide');
    let was = up();
    // Only the first Skip after a tap on Play is the intro's (Closet Key's Hide has its own warm-up).
    let armed = false;
    document.addEventListener('click', (e) => { if (e.target.closest?.('#play')) armed = true; }, true);
    // A microtask after the change: still inside Play's tap, so the song's video may start.
    new MutationObserver(() => {
      const now = up();
      if (now && !was) {
        const go = armed && !wantIntro && seenList().includes(here);
        armed = false;
        if (go) skip.click();
      } else if (!now && was) markSeen();   // the intro is over (or skipped): watched
      was = up();
    }).observe(skip, { attributes: true, attributeFilter: ['class', 'hidden'] });
    document.addEventListener('videos:done', markSeen);
  }

  const ready = () => { build(); watchIntro(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();

  window.VideoControls = { get volume() { return vol; }, setVolume };
})();
