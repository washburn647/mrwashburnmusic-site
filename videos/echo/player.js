/* Echo player: plays a song made of clips, and after each call listens for the student's echo
   (listen.js) to pick the next clip: great, louder or again.

   The song is window.ECHO_SONG (see demo.js):
     clips: { name: { file, dur, tones, beat } }
       file   the video. A clip with no file plays as a stand-in (a coloured card for dur
              seconds, singing its tones), for trying a song before it is filmed.
     steps: [{ clip, echo, great, louder, again, onward, tries }]
       echo   the sing-back after this clip (see listen.js). echo.at: seconds into the clip
              when the echo starts (Kyle's clip carries on underneath it); with no at, the
              clip holds its last frame while the student sings.
       great, louder, again   the clip to play for each outcome (any can be left out).
       tries  how many goes before moving on (default 2). onward: the clip for the last miss.
   With the mic off or refused, every echo still gets its time to sing, and the song plays
   straight through. ?debug shows what each echo heard. */
(function () {
  'use strict';
  const SONG = window.ECHO_SONG;
  const L = window.EchoListen;
  const $ = (id) => document.getElementById(id);
  const stage = $('stage');
  const vids = $('vids');
  const card = $('card');
  const ring = $('ring');
  const micBtn = $('mic');
  const playBtn = $('play');
  const againBtn = $('again');
  const debug = new URLSearchParams(location.search).has('debug') ? $('debug') : null;

  const listener = L.createListener();
  let ctx = null;
  let micWanted = true;
  let running = 0; // bumps on every start, so an old run stops
  let shown = null;

  const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));

  /* One <video> per clip file, made when first needed and kept to replay without a reload. */
  const videos = {};
  function videoFor(name) {
    const c = SONG.clips[name];
    if (!c?.file) return null;
    if (!videos[name]) {
      const v = document.createElement('video');
      v.src = c.file;
      v.preload = 'auto';
      v.playsInline = true;
      vids.appendChild(v);
      videos[name] = v;
    }
    return videos[name];
  }
  /* Gets the clips a step can lead to loading before they are needed. */
  function preload(step) {
    if (!step) return;
    for (const k of ['clip', 'great', 'louder', 'again', 'onward']) if (step[k]) videoFor(step[k]);
  }

  function show(el) {
    if (shown && shown !== el) shown.classList.remove('on');
    el?.classList.add('on');
    shown = el;
  }

  /* A filmed clip: plays it through; at (s) calls atFn when the clip reaches that time. */
  function playVideo(v, run, at, atFn) {
    return new Promise((resolve) => {
      v.currentTime = 0;
      show(v);
      let fired = at == null;
      const check = () => {
        if (!fired && v.currentTime >= at) { fired = true; atFn(); }
        if (run !== running) { v.pause(); end(); }
      };
      const end = () => {
        clearInterval(t);
        v.removeEventListener('ended', end);
        if (!fired) { fired = true; atFn(); }
        resolve();
      };
      const t = setInterval(check, 30);
      v.addEventListener('ended', end);
      v.play().catch(end);
    });
  }

  /* A stand-in: a card with the clip's name for dur seconds, singing its tones. */
  async function playStandIn(name, run, at, atFn) {
    const c = SONG.clips[name] || {};
    card.textContent = name;
    card.style.setProperty('--hue', [...name].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 360, 7));
    show(card);
    const beat = c.beat || 0.5;
    (c.tones || []).forEach((n, i) => n != null && tone(L.midiOf(n), i * beat, beat * 0.9));
    if (at != null) setTimeout(() => run === running && atFn(), at * 1000);
    await wait(c.dur || Math.max(1.5, (c.tones || []).length * beat + 0.4));
    if (at == null) atFn();
  }

  function tone(midi, when, len) {
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = 440 * 2 ** ((midi - 69) / 12);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.3, t + 0.03);
    g.gain.setTargetAtTime(0, t + len - 0.08, 0.03);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + len + 0.2);
  }

  function playClip(name, run, at = null, atFn = () => {}) {
    const v = videoFor(name);
    return v ? playVideo(v, run, at, atFn) : playStandIn(name, run, at, atFn);
  }

  /* Listens for one echo, with the ring showing what the mic hears. null: no mic. */
  async function hear(echo, run) {
    stage.classList.add('listening');
    const meter = setInterval(() => ring.style.setProperty('--lv', listener.level.toFixed(2)), 50);
    let res;
    if (micWanted && listener.isOpen) res = await listener.listen(echo);
    else await wait(L.lengthOf(echo));
    clearInterval(meter);
    stage.classList.remove('listening');
    ring.style.setProperty('--lv', 0);
    if (debug && res) debug.textContent = JSON.stringify(res);
    return run === running ? res : null;
  }

  async function playStep(step, run) {
    if (!step.echo) return playClip(step.clip, run);
    for (let tries = 1; run === running; tries++) {
      let heard;
      await playClip(step.clip, run, step.echo.at ?? null, () => { heard = hear(step.echo, run); });
      const res = await heard;
      if (!res || run !== running) return;
      const last = res.outcome !== 'great' && tries >= (step.tries ?? 2);
      const next = last ? step.onward : step[res.outcome];
      if (next) await playClip(next, run);
      if (res.outcome === 'great' || last) return;
    }
  }

  async function start() {
    const run = ++running;
    ctx ||= new AudioContext();
    if (ctx.state === 'suspended') ctx.resume();
    playBtn.classList.add('hide');
    againBtn.classList.add('hide');
    if (micWanted) setMic(await listener.open(ctx));
    for (let i = 0; i < SONG.steps.length && run === running; i++) {
      preload(SONG.steps[i + 1]);
      await playStep(SONG.steps[i], run);
    }
    if (run !== running) return;
    listener.close();
    setMic(micWanted);
    againBtn.classList.remove('hide');
    document.dispatchEvent(new Event('videos:done'));   // Song Videos' button back (/videos/back.js)
  }

  function setMic(on) {
    micWanted = on;
    micBtn.classList.toggle('off', !on);
    micBtn.setAttribute('aria-pressed', String(on));
  }

  micBtn.addEventListener('click', async () => {
    if (micWanted) {
      listener.close();
      setMic(false);
    } else {
      setMic(true);
      // Mid-song, open the mic now (this tap lets the browser ask); otherwise at Play.
      if (running && againBtn.classList.contains('hide')) setMic(await listener.open(ctx));
    }
  });
  playBtn.addEventListener('click', start);
  againBtn.addEventListener('click', start);
  // Leaving the page always lets go of the mic.
  addEventListener('pagehide', () => listener.close());

  preload(SONG.steps[0]);
  preload(SONG.steps[1]);
})();
