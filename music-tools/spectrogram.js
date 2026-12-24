/* Spectrogram: sound as a picture, scrolling by. Listen shows the microphone; drawing on it plays
   a tone that follows your finger (higher up, higher note) and shows up too.
   Privacy: the microphone is measured in memory, on this device, one column at a time, and
   nothing is recorded, kept or sent. It closes when stopped, left or hidden. */

import { el, choices, pref, setPref } from './ui.js';
import { audio, output, hold } from './audio.js';
import { NAMES } from './theory.js';

const LO = 55, HI = 4400; // Hz, bottom and top of the picture
const SOUNDS = [['pure', 'Pure'], ['organ', 'Organ'], ['reed', 'Reed']];

/* A colour for each level, 0..255: night blue through purple and orange to pale yellow. */
const STOPS = [[0, [14, 18, 40]], [70, [40, 30, 110]], [130, [160, 40, 130]], [190, [240, 110, 50]], [255, [255, 240, 170]]];
const PALETTE = Array.from({ length: 256 }, (_, v) => {
  let i = 0;
  while (STOPS[i + 1][0] < v) i++;
  const [a, ca] = STOPS[i], [b, cb] = STOPS[i + 1];
  const t = (v - a) / (b - a || 1);
  return ca.map((c, k) => Math.round(c + (cb[k] - c) * t));
});

export const hzAt = (y, h) => LO * (HI / LO) ** (1 - y / h);
export const yAt = (hz, h) => h * (1 - Math.log(hz / LO) / Math.log(HI / LO));

export function mount(box) {
  let voice = pref('spectroVoice', 'pure');
  let stream = null, mic = null, an = null, tap = null, data = null, raf = 0, tone = null;

  const canvas = el('canvas', { class: 'sp-canvas', 'aria-label': 'Spectrogram' });
  const marks = el('div', { class: 'sp-marks', 'aria-hidden': 'true' });
  const stage = el('div', { class: 'sp-stage' }, [canvas, marks]);
  const listen = el('button', { type: 'button', class: 'big-btn', onclick: () => (stream ? stopMic() : startMic()) }, 'Listen');
  box.append(stage, listen, el('div', { class: 'tool-settings' }, [
    choices(SOUNDS, voice, (v) => { voice = v; setPref('spectroVoice', v); }, { label: 'Drawing sound' }),
  ]));

  function engine() {
    if (an) return;
    const c = audio();
    an = c.createAnalyser();
    an.fftSize = 8192;
    an.smoothingTimeConstant = 0.2;
    an.minDecibels = -95;
    an.maxDecibels = -25;
    data = new Uint8Array(an.frequencyBinCount);
    // what's drawn goes to the speakers and into the picture
    tap = c.createGain();
    tap.connect(output());
    tap.connect(an);
    raf = requestAnimationFrame(frame);
  }

  function size() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = Math.round(stage.clientWidth * dpr), h = Math.round(stage.clientHeight * dpr);
    if (canvas.width === w && canvas.height === h) return;
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext('2d');
    g.fillStyle = `rgb(${PALETTE[0]})`;
    g.fillRect(0, 0, w, h);
    // a faint line at each C, to read the notes by
    marks.replaceChildren();
    for (let m = 36; m <= 108; m += 12) {
      const hz = 440 * 2 ** ((m - 69) / 12);
      if (hz < LO || yAt(hz, 1) < 0.04) continue;
      marks.append(el('span', { style: `top:${(yAt(hz, 1) * 100).toFixed(2)}%` }, `${NAMES[0]}${m / 12 - 1}`));
    }
  }

  function frame() {
    size();
    const g = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    const step = Math.max(1, Math.round(w / 500)); // about 8 seconds across
    g.drawImage(canvas, -step, 0);
    an.getByteFrequencyData(data);
    const col = g.createImageData(step, h);
    const per = an.context.sampleRate / an.fftSize;
    for (let y = 0; y < h; y++) {
      // the loudest bin in this row's stretch of pitch
      const b0 = Math.floor(hzAt(y + 0.5, h) / per), b1 = Math.max(b0, Math.floor(hzAt(y - 0.5, h) / per));
      let v = 0;
      for (let b = b0; b <= b1 && b < data.length; b++) v = Math.max(v, data[b]);
      const c = PALETTE[v];
      for (let x = 0; x < step; x++) {
        const i = (y * step + x) * 4;
        col.data[i] = c[0]; col.data[i + 1] = c[1]; col.data[i + 2] = c[2]; col.data[i + 3] = 255;
      }
    }
    g.putImageData(col, w - step, 0);
    raf = requestAnimationFrame(frame);
  }

  async function startMic() {
    engine();
    const c = audio();
    try {
      try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch { /* older browsers */ }
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } catch {
      stream = null;
      box.classList.add('no-mic');
      return;
    }
    box.classList.remove('no-mic');
    mic = c.createMediaStreamSource(stream);
    mic.connect(an); // never to the speakers
    listen.textContent = 'Stop';
    box.classList.add('on');
  }

  function stopMic() {
    try { mic?.disconnect(); } catch { /* gone */ }
    for (const t of stream?.getTracks() || []) t.stop();
    stream = mic = null;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older browsers */ }
    listen.textContent = 'Listen';
    box.classList.remove('on');
  }

  // Drawing: a tone while the finger is down, its pitch where the finger is.
  const hzOf = (e) => {
    const r = stage.getBoundingClientRect();
    return hzAt(Math.max(0, Math.min(r.height, e.clientY - r.top)), r.height);
  };
  stage.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    engine();
    stage.setPointerCapture(e.pointerId);
    tone?.stop(0.05);
    tone = hold(hzOf(e), { voice, vol: 0.25, attack: 0.02, dest: tap });
  });
  stage.addEventListener('pointermove', (e) => { if (tone) tone.set(hzOf(e), 0.01); });
  const lift = () => { tone?.stop(0.12); tone = null; };
  stage.addEventListener('pointerup', lift);
  stage.addEventListener('pointercancel', lift);

  const hidden = () => { if (document.hidden) { stopMic(); lift(); } };
  document.addEventListener('visibilitychange', hidden);
  addEventListener('pagehide', stopMic);
  requestAnimationFrame(size);
  return () => {
    document.removeEventListener('visibilitychange', hidden);
    removeEventListener('pagehide', stopMic);
    stopMic();
    lift();
    cancelAnimationFrame(raf);
    try { tap?.disconnect(); an?.disconnect(); } catch { /* gone */ }
  };
}
