/* Metronome: a beat on the audio clock, with each beat's rhythm, tap tempo and accents. */

import { el, choices, stepper, pref, setPref } from './ui.js';
import { audio, output, instrument } from './audio.js';
import { PATTERNS, drawPattern, tempoWord, tapTempo } from './rhythm.js';

const SOUNDS = [['click', 'Click'], ['wood', 'Wood'], ['claves', 'Claves'], ['cowbell', 'Cowbell']];
const SAMPLE = { wood: ['log-drum-high', 'log-drum-low'], claves: ['claves', 'claves'], cowbell: ['cowbell', 'cowbell'] };
const LOOK = 0.12;

export function mount(box) {
  let bpm = pref('bpm', 100);
  let beats = pref('beats', 4);
  let pat = PATTERNS.find((p) => p.id === pref('pattern', 'q')) || PATTERNS[0];
  let sound = pref('metSound', 'click');
  let accent = pref('accent', true);
  let playing = false, timer = 0, raf = 0;
  let next = 0, beat = 0;
  const queue = [];
  const hits = {};
  const taps = [];

  const loadSound = async (s) => {
    if (!SAMPLE[s]) return;
    for (const n of new Set(SAMPLE[s])) hits[n] ||= await instrument(n).catch(() => null);
  };

  function click(t, level) {
    // level 2: the bar's first beat, 1: a beat, 0: in between
    const samp = SAMPLE[sound];
    if (samp) {
      const h = hits[samp[level === 2 ? 1 : 0]];
      if (h) { h.hit(t, { vol: [0.35, 0.8, 1][level] }); return; }
    }
    const c = audio();
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'triangle';
    o.frequency.value = [1250, 1600, 2400][level];
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime([0.25, 0.6, 0.8][level], t + 0.001);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    o.connect(g);
    g.connect(output());
    o.start(t);
    o.stop(t + 0.06);
  }

  function schedule() {
    const c = audio();
    const spb = 60 / bpm;
    while (next < c.currentTime + LOOK) {
      pat.at.forEach((at, k) => click(next + at * spb, k ? 0 : accent && beat === 0 && beats > 1 ? 2 : 1));
      queue.push({ t: next, beat });
      next += spb;
      beat = (beat + 1) % beats;
    }
  }

  async function start() {
    const c = audio();
    await loadSound(sound);
    playing = true;
    next = c.currentTime + 0.08;
    beat = 0;
    queue.length = 0;
    schedule();
    timer = setInterval(schedule, 25);
    raf = requestAnimationFrame(frame);
    go.textContent = 'Stop';
    box.classList.add('on');
  }

  function stop() {
    playing = false;
    clearInterval(timer);
    cancelAnimationFrame(raf);
    queue.length = 0;
    go.textContent = 'Start';
    box.classList.remove('on');
    for (const d of dots.children) d.classList.remove('now');
  }

  function frame() {
    const c = audio();
    const late = (c.outputLatency || 0) + (c.baseLatency || 0);
    while (queue.length && queue[0].t <= c.currentTime - late) {
      const q = queue.shift();
      [...dots.children].forEach((d, i) => d.classList.toggle('now', i === q.beat));
      face.classList.remove('pulse');
      void face.offsetWidth;
      face.classList.add('pulse');
    }
    raf = requestAnimationFrame(frame);
  }

  const word = el('div', { class: 'mt-word' }, tempoWord(bpm));
  const setBpm = (v) => {
    bpm = v;
    setPref('bpm', v);
    word.textContent = tempoWord(v);
  };
  const tempo = stepper(bpm, { min: 30, max: 260, label: 'Beats per minute', change: (v) => { setBpm(v); slider.value = v; } });
  tempo.classList.add('mt-tempo');
  const slider = el('input', { type: 'range', min: 30, max: 260, value: bpm, class: 'mt-slider', 'aria-label': 'Beats per minute', oninput: () => { tempo.set(Number(slider.value), false); setBpm(Number(slider.value)); } });
  const face = el('div', { class: 'mt-face' }, [tempo, el('div', { class: 'mt-bpm' }, 'BPM'), word]);
  const dots = el('div', { class: 'mt-dots' });
  const drawDots = () => dots.replaceChildren(...Array.from({ length: beats }, (_, i) => el('span', { class: 'mt-dot' + (i === 0 && accent && beats > 1 ? ' first' : '') })));
  drawDots();

  const go = el('button', { type: 'button', class: 'big-btn', onclick: () => (playing ? stop() : start()) }, 'Start');
  const tap = el('button', { type: 'button', class: 'mid-btn', onpointerdown: (e) => {
    e.preventDefault();
    const now = performance.now();
    if (taps.length && now - taps[taps.length - 1] > 2000) taps.length = 0;
    taps.push(now);
    const v = tapTempo(taps);
    if (v) { const b = Math.max(30, Math.min(260, v)); tempo.set(b, false); slider.value = b; setBpm(b); }
    tap.classList.remove('pulse'); void tap.offsetWidth; tap.classList.add('pulse');
  } }, 'Tap');

  const pats = el('div', { class: 'choices mt-patterns', role: 'group', 'aria-label': 'Rhythm' });
  for (const p of PATTERNS) {
    const b = el('button', { type: 'button', 'data-v': p.id, title: p.name, 'aria-label': p.name, 'aria-pressed': String(p === pat), onclick: () => {
      pat = p;
      setPref('pattern', p.id);
      for (const x of pats.children) x.setAttribute('aria-pressed', String(x === b));
    } });
    b.innerHTML = drawPattern(p);
    pats.append(b);
  }

  const settings = el('div', { class: 'tool-settings' }, [
    pats,
    el('div', { class: 'setting-row' }, [
      el('span', { class: 'setting-label' }, 'Beats'),
      stepper(beats, { min: 1, max: 12, label: 'Beats in a bar', change: (v) => { beats = v; setPref('beats', v); beat %= beats; drawDots(); } }),
      el('button', { type: 'button', class: 'toggle-btn', 'aria-pressed': String(accent), onclick: (e) => {
        accent = !accent;
        setPref('accent', accent);
        e.currentTarget.setAttribute('aria-pressed', String(accent));
        drawDots();
      } }, 'Accent 1'),
    ]),
    choices(SOUNDS, sound, (v) => { sound = v; setPref('metSound', v); loadSound(v); }, { label: 'Sound' }),
  ]);
  box.append(face, slider, dots, el('div', { class: 'btn-row' }, [go, tap]), settings);

  const keys = (e) => {
    if (e.target.closest('input, textarea, select')) return;
    if (e.key === ' ') { e.preventDefault(); playing ? stop() : start(); }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { e.preventDefault(); tempo.set(bpm + 1); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { e.preventDefault(); tempo.set(bpm - 1); }
  };
  addEventListener('keydown', keys);
  const hidden = () => { if (document.hidden) stop(); };
  document.addEventListener('visibilitychange', hidden);
  return () => { stop(); removeEventListener('keydown', keys); document.removeEventListener('visibilitychange', hidden); };
}
