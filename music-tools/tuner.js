/* Tuner: the note the microphone hears and how far off it is, in cents.
   Privacy: the sound is measured in memory, on this device, a few numbers at a time (pitch.js),
   and the samples are overwritten by the next read. Nothing is recorded, kept or sent, and the
   microphone closes when the tuner does (or the page is hidden). */

import { el, svgEl, choices, stepper, pref, setPref } from './ui.js';
import { audio, tone } from './audio.js';
import { pitchOf, rms } from './pitch.js';
import { NAMES, midiOfHz, hzOf } from './theory.js';

/* Strings from low to high, sounding. */
export const STRINGS = {
  chromatic: { name: 'Chromatic', notes: [] },
  guitar: { name: 'Guitar', notes: [40, 45, 50, 55, 59, 64] },
  bass: { name: 'Bass', notes: [28, 33, 38, 43] },
  ukulele: { name: 'Ukulele', notes: [67, 60, 64, 69] },
  banjo: { name: 'Banjo', notes: [67, 50, 55, 59, 62] },
  violin: { name: 'Violin', notes: [55, 62, 69, 76] },
  viola: { name: 'Viola', notes: [48, 55, 62, 69] },
  cello: { name: 'Cello', notes: [36, 43, 50, 57] },
};
/* Written notes for a transposing instrument: semitones above the sounding note. */
const TRANSPOSE = [[0, 'C'], [2, 'B♭'], [9, 'E♭'], [7, 'F']];
const IN_TUNE = 5; // cents

const name = (m) => NAMES[((Math.round(m) % 12) + 12) % 12];
const oct = (m) => Math.floor(Math.round(m) / 12) - 1;

export function mount(box) {
  let a4 = pref('a4', 440);
  let inst = STRINGS[pref('tunerInst', 'chromatic')] ? pref('tunerInst', 'chromatic') : 'chromatic';
  let shift = pref('tunerShift', 0);
  let stream = null, src = null, an = null, buf = null, timer = 0, raf = 0;
  const recent = [];
  let heard = null; // { midi } smoothed
  let lastAt = 0;
  let needle = 0;

  const note = el('div', { class: 'tn-note' }, '–');
  const octave = el('span', { class: 'tn-oct' });
  const cents = el('div', { class: 'tn-cents' }, '');
  const hzOut = el('div', { class: 'tn-hz' }, '');
  const gauge = svgEl('svg', { viewBox: '-120 -112 240 128', class: 'tn-gauge', 'aria-hidden': 'true' });
  for (let c = -50; c <= 50; c += 5) {
    const r1 = c % 25 ? 92 : 86, r2 = 100;
    const a = (c / 50) * (Math.PI / 2.6);
    gauge.append(svgEl('line', { x1: Math.sin(a) * r1, y1: -Math.cos(a) * r1, x2: Math.sin(a) * r2, y2: -Math.cos(a) * r2, class: c === 0 ? 'tick zero' : 'tick' }));
  }
  const zoneA = (Math.abs(IN_TUNE) / 50) * (Math.PI / 2.6);
  gauge.append(svgEl('path', { class: 'zone', d: `M ${-Math.sin(zoneA) * 104} ${-Math.cos(zoneA) * 104} A 104 104 0 0 1 ${Math.sin(zoneA) * 104} ${-Math.cos(zoneA) * 104}` }));
  const hand = svgEl('line', { x1: 0, y1: 0, x2: 0, y2: -96, class: 'hand' });
  gauge.append(hand, svgEl('circle', { r: 7, class: 'hub' }));
  gauge.append(svgEl('text', { x: -100, y: 14, class: 'flat-sharp' }));
  gauge.lastChild.textContent = '♭';
  gauge.append(svgEl('text', { x: 100, y: 14, class: 'flat-sharp' }));
  gauge.lastChild.textContent = '♯';

  const go = el('button', { type: 'button', class: 'big-btn', onclick: () => (stream ? stop() : start()) }, 'Start');
  const strings = el('div', { class: 'tn-strings' });
  const readout = el('div', { class: 'tn-readout' }, [gauge, el('div', { class: 'tn-name' }, [note, octave]), cents, hzOut]);

  const drawStrings = () => {
    strings.replaceChildren(...STRINGS[inst].notes.map((m, i) => el('button', {
      type: 'button', class: 'tn-string', 'data-i': i, 'data-midi': m,
      onclick: () => tone(hzOf(m, a4), 1.6, { voice: 'reed', vol: 0.22 }),
    }, [name(m + shift), el('sub', {}, String(oct(m + shift)))])));
  };

  const settings = el('div', { class: 'tool-settings' }, [
    choices(Object.entries(STRINGS).map(([k, v]) => [k, v.name]), inst, (v) => { inst = v; setPref('tunerInst', v); drawStrings(); }, { label: 'Instrument' }),
    el('div', { class: 'setting-row' }, [
      el('span', { class: 'setting-label' }, 'A ='),
      stepper(a4, { min: 415, max: 466, label: 'A', format: (v) => `${v} Hz`, change: (v) => { a4 = v; setPref('a4', v); } }),
    ]),
    el('div', { class: 'setting-row' }, [
      choices(TRANSPOSE.map(([n, l]) => [n, l]), shift, (v) => { shift = Number(v); setPref('tunerShift', shift); drawStrings(); }, { label: 'Key of instrument' }),
    ]),
  ]);

  box.append(readout, go, strings, settings);
  drawStrings();
  paint();

  async function start() {
    const c = audio();
    try {
      try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch { /* older browsers */ }
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } catch {
      stream = null;
      go.textContent = 'Start';
      box.classList.add('no-mic');
      return;
    }
    box.classList.remove('no-mic');
    src = c.createMediaStreamSource(stream);
    an = c.createAnalyser();
    an.fftSize = 4096;
    src.connect(an); // never to the speakers
    buf = new Float32Array(an.fftSize);
    go.textContent = 'Stop';
    box.classList.add('on');
    timer = setInterval(listen, 50);
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    clearInterval(timer);
    cancelAnimationFrame(raf);
    try { src?.disconnect(); } catch { /* gone */ }
    for (const t of stream?.getTracks() || []) t.stop();
    stream = src = an = null;
    buf?.fill(0);
    buf = null;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older browsers */ }
    go.textContent = 'Start';
    box.classList.remove('on');
    heard = null;
    recent.length = 0;
    paint();
  }

  function listen() {
    if (!an) return;
    an.getFloatTimeDomainData(buf);
    const p = rms(buf) > 0.004 ? pitchOf(buf, an.context.sampleRate) : null;
    if (p && p.clarity > 0.8) {
      const m = midiOfHz(p.hz, a4);
      // an octave slip next to what's been heard: fold it back
      let mm = m;
      if (heard) for (const o of [-12, 12, -24, 24]) if (Math.abs(m + o - heard.midi) < 0.6 && Math.abs(m - heard.midi) > 6) mm = m + o;
      recent.push(mm);
      if (recent.length > 5) recent.shift();
      const sorted = [...recent].sort((x, y) => x - y);
      const med = sorted[sorted.length >> 1];
      heard = { midi: med, hz: hzOf(med, a4) };
      lastAt = performance.now();
    } else if (performance.now() - lastAt > 900) {
      recent.length = 0;
      heard = null;
    }
  }

  function frame() {
    paint();
    raf = requestAnimationFrame(frame);
  }

  function paint() {
    const h = heard;
    let target = 0;
    if (h) {
      const near = Math.round(h.midi);
      const c = (h.midi - near) * 100;
      target = c;
      note.textContent = name(near + shift);
      octave.textContent = String(oct(near + shift));
      cents.textContent = (c > 0.5 ? '+' : c < -0.5 ? '−' : '') + Math.abs(Math.round(c));
      hzOut.textContent = `${h.hz.toFixed(1)} Hz`;
      box.classList.toggle('in-tune', Math.abs(c) <= IN_TUNE);
      // the string nearest what's heard
      const ns = STRINGS[inst].notes;
      let best = -1;
      ns.forEach((m, i) => { if (best < 0 || Math.abs(m - h.midi) < Math.abs(ns[best] - h.midi)) best = i; });
      for (const b of strings.children) b.classList.toggle('near', Number(b.dataset.i) === best && Math.abs(ns[best] - h.midi) < 3);
    } else {
      note.textContent = '–';
      octave.textContent = '';
      cents.textContent = '';
      hzOut.textContent = '';
      box.classList.remove('in-tune');
      for (const b of strings.children) b.classList.remove('near');
    }
    needle += (target - needle) * 0.25;
    hand.setAttribute('transform', `rotate(${(Math.max(-50, Math.min(50, needle)) / 50) * (180 / 2.6)})`);
  }

  const hidden = () => { if (document.hidden && stream) stop(); };
  document.addEventListener('visibilitychange', hidden);
  addEventListener('pagehide', stop);
  return () => {
    document.removeEventListener('visibilitychange', hidden);
    removeEventListener('pagehide', stop);
    stop();
  };
}
