/* Slow-Downer: a recording from this device, slower (or faster) with its pitch kept, and a
   stretch of it looped. The file is opened here and played here: it's never sent anywhere. */

import { el, stepper, choices, pref, setPref } from './ui.js';
import { audio, output } from './audio.js';

let ready = null; // the worklet's module, added once per page

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function mount(box) {
  let node = null;
  let duration = 0;
  let pos = 0;
  let playing = false;
  let speed = pref('slowSpeed', 75);
  let loop = null; // [a, b] seconds
  let looping = false;
  let peaks = null;
  let gone = false;

  const input = el('input', { type: 'file', accept: 'audio/*,video/*,.mp3,.m4a,.wav,.ogg,.flac,.aac,.mp4,.mov' });
  const open = el('label', { class: 'sd-open' }, [el('span', { 'aria-hidden': 'true', style: 'font-size:40px' }, '🎧'), el('span', {}, 'Open a recording'), input]);
  const name = el('div', { class: 'sd-name' });
  const canvas = el('canvas');
  const band = el('div', { class: 'sd-loop', hidden: true });
  const head = el('div', { class: 'sd-head' });
  const wave = el('div', { class: 'sd-wave', role: 'slider', 'aria-label': 'Place in the recording', tabindex: 0 }, [canvas, band, head]);
  const now = el('span');
  const total = el('span');
  const go = el('button', { type: 'button', class: 'big-btn', onclick: () => (playing ? pause() : play()) }, 'Play');
  const back = el('button', { type: 'button', class: 'mid-btn', 'aria-label': 'Back to the start', onclick: () => seek(looping && loop ? loop[0] : 0) }, '⏮');
  const loopBtn = el('button', { type: 'button', class: 'toggle-btn', 'aria-pressed': 'false', disabled: true, onclick: () => setLooping(!looping) }, 'Loop');
  const speedBox = stepper(speed, { min: 25, max: 150, step: 5, label: 'Speed', format: (v) => `${v}%`, change: (v) => setSpeed(v) });
  const presets = choices([[50, '50%'], [75, '75%'], [100, '100%']], speed, (v) => { speedBox.set(Number(v)); });
  const player = el('div', { class: 'tool', hidden: true, style: 'width:100%' }, [
    name, wave, el('div', { class: 'sd-time' }, [now, total]),
    el('div', { class: 'btn-row' }, [back, go]),
    el('div', { class: 'tool-settings sd-speed' }, [speedBox, presets, el('div', { class: 'setting-row' }, [loopBtn])]),
  ]);
  box.append(open, player);

  function setSpeed(v) {
    speed = v;
    setPref('slowSpeed', v);
    presets.set(v);
    if (playing) { pause(); play(); }
  }

  function setLooping(on) {
    looping = on && !!loop;
    loopBtn.setAttribute('aria-pressed', String(looping));
    node?.port.postMessage({ loop: looping ? loop : null });
    band.hidden = !loop;
    band.style.opacity = looping ? '1' : '.45';
  }

  async function engine() {
    if (node) return node;
    const c = audio();
    ready ||= c.audioWorklet.addModule(new URL('./slow-worklet.js', import.meta.url));
    await ready;
    node = new AudioWorkletNode(c, 'tools-slow', { numberOfInputs: 0, numberOfOutputs: 2, outputChannelCount: [1, 1] });
    const merge = c.createChannelMerger(2);
    node.connect(merge, 0, 0);
    node.connect(merge, 1, 1);
    merge.connect(output());
    node.port.onmessage = ({ data }) => {
      if (data.at != null && playing) { pos = data.at; paint(); }
      if (data.end) { playing = false; pos = duration; go.textContent = 'Play'; paint(); }
    };
    return node;
  }

  async function openFile(file) {
    if (!file) return;
    pause();
    name.textContent = file.name;
    open.querySelector('span:nth-child(2)').textContent = 'Opening…';
    try {
      const c = audio();
      const n = await engine();
      const bytes = await file.arrayBuffer();
      const buf = await new Promise((ok, fail) => c.decodeAudioData(bytes, ok, fail));
      if (gone) return;
      const left = buf.getChannelData(0).slice();
      const right = buf.numberOfChannels > 1 ? buf.getChannelData(1).slice() : left.slice();
      duration = buf.duration;
      peaks = peaksOf(left, right, 1200);
      n.port.postMessage({ load: [left, right], loop: null }, [left.buffer, right.buffer]);
      pos = 0;
      loop = null;
      setLooping(false);
      loopBtn.disabled = true;
      player.hidden = false;
      total.textContent = fmt(duration);
      open.querySelector('span:nth-child(2)').textContent = 'Open another';
      drawWave();
      paint();
    } catch {
      open.querySelector('span:nth-child(2)').textContent = 'That file won’t play here. Try another.';
    }
  }

  function peaksOf(l, r, n) {
    const out = new Float32Array(n);
    const per = Math.max(1, Math.floor(l.length / n));
    for (let i = 0; i < n; i++) {
      let m = 0;
      for (let j = i * per, e = Math.min(l.length, j + per); j < e; j += 4) m = Math.max(m, Math.abs(l[j]), Math.abs(r[j]));
      out[i] = m;
    }
    const top = Math.max(...out) || 1;
    return out.map((v) => v / top);
  }

  function drawWave() {
    if (!peaks) return;
    const dpr = devicePixelRatio || 1;
    const w = wave.clientWidth, h = wave.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const g = canvas.getContext('2d');
    g.scale(dpr, dpr);
    g.fillStyle = getComputedStyle(box).getPropertyValue('--c') || '#2E8FA3';
    const bars = Math.floor(w / 3);
    for (let i = 0; i < bars; i++) {
      const v = peaks[Math.floor((i / bars) * peaks.length)];
      const bh = Math.max(2, v * (h - 16));
      g.fillRect(i * 3, (h - bh) / 2, 2, bh);
    }
  }

  function paint() {
    const x = duration ? pos / duration : 0;
    head.style.left = `calc(${(x * 100).toFixed(3)}% - 1px)`;
    now.textContent = fmt(pos);
    wave.setAttribute('aria-valuetext', fmt(pos));
    if (loop) {
      band.style.left = `${(loop[0] / duration) * 100}%`;
      band.style.width = `${((loop[1] - loop[0]) / duration) * 100}%`;
    }
  }

  async function play() {
    if (!duration) return;
    const n = await engine();
    if (pos >= duration - 0.05) pos = looping ? loop[0] : 0;
    if (looping && (pos < loop[0] || pos >= loop[1])) pos = loop[0];
    n.port.postMessage({ loop: looping ? loop : null, play: { pos, speed: speed / 100 } });
    playing = true;
    go.textContent = 'Pause';
  }

  function pause() {
    node?.port.postMessage({ stop: true });
    playing = false;
    go.textContent = 'Play';
  }

  function seek(t) {
    pos = Math.max(0, Math.min(duration, t));
    paint();
    if (playing) { pause(); play(); }
  }

  // On the waveform: a tap moves there, a drag marks a stretch to loop.
  let down = null;
  const timeAt = (e) => {
    const r = wave.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * duration;
  };
  wave.addEventListener('pointerdown', (e) => {
    if (!duration) return;
    wave.setPointerCapture(e.pointerId);
    down = { x: e.clientX, t: timeAt(e), moved: false };
  });
  wave.addEventListener('pointermove', (e) => {
    if (!down) return;
    if (Math.abs(e.clientX - down.x) > 8) down.moved = true;
    if (down.moved) {
      const t = timeAt(e);
      loop = [Math.min(down.t, t), Math.max(down.t, t)];
      band.hidden = false;
      band.style.opacity = '1';
      paint();
    }
  });
  wave.addEventListener('pointerup', (e) => {
    if (!down) return;
    if (down.moved && loop && loop[1] - loop[0] > 0.3) {
      loopBtn.disabled = false;
      setLooping(true);
      seek(loop[0]);
    } else if (!down.moved) seek(timeAt(e));
    else { loop = null; setLooping(false); }
    down = null;
  });
  wave.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); seek(pos - 5); }
    if (e.key === 'ArrowRight') { e.preventDefault(); seek(pos + 5); }
  });

  input.addEventListener('change', () => openFile(input.files[0]));
  for (const ev of ['dragenter', 'dragover']) open.addEventListener(ev, (e) => { e.preventDefault(); open.classList.add('drag'); });
  for (const ev of ['dragleave', 'drop']) open.addEventListener(ev, () => open.classList.remove('drag'));
  open.addEventListener('drop', (e) => { e.preventDefault(); openFile(e.dataTransfer.files[0]); });
  const keys = (e) => { if (e.key === ' ' && duration && !e.target.closest('input, textarea, select, button')) { e.preventDefault(); playing ? pause() : play(); } };
  addEventListener('keydown', keys);
  const resize = () => drawWave();
  addEventListener('resize', resize);

  return () => {
    gone = true;
    pause();
    node?.port.postMessage({ load: [] });
    node?.disconnect();
    node = null;
    removeEventListener('keydown', keys);
    removeEventListener('resize', resize);
  };
}
