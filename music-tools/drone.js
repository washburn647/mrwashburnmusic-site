/* Drone: a note held as long as you like, to tune and sing against. */

import { el, choices, stepper, pref, setPref } from './ui.js';
import { hold } from './audio.js';
import { NAMES, hzOf } from './theory.js';

const VOICES = [['strings', 'Strings'], ['organ', 'Organ'], ['pure', 'Pure']];

export function mount(box) {
  let pc = pref('dronePc', 2);
  let octave = pref('droneOct', 3);
  let voice = pref('droneVoice', 'strings');
  let fifth = pref('droneFifth', false);
  let vol = pref('droneVol', 0.6);
  let tones = null;

  const midi = () => 12 * (octave + 1) + pc;
  const level = () => 0.32 * vol * vol;
  const play = () => {
    const a4 = pref('a4', 440);
    tones = [hold(hzOf(midi(), a4), { voice, vol: level(), attack: 0.4 })];
    if (fifth) tones.push(hold(hzOf(midi() + 7, a4), { voice, vol: level() * 0.7, attack: 0.4 }));
    go.textContent = 'Stop';
    box.classList.add('on');
  };
  const stop = () => {
    for (const t of tones || []) t.stop(0.4);
    tones = null;
    go.textContent = 'Start';
    box.classList.remove('on');
  };
  const again = () => { if (tones) { stop(); play(); } };
  const glide = () => {
    if (!tones) return;
    const a4 = pref('a4', 440);
    tones[0].set(hzOf(midi(), a4), 0.05);
    tones[1]?.set(hzOf(midi() + 7, a4), 0.05);
  };

  const big = el('div', { class: 'dr-note' }, NAMES[pc]);
  const notes = choices(NAMES.map((n, i) => [i, n]), pc, (v) => {
    pc = Number(v);
    setPref('dronePc', pc);
    big.textContent = NAMES[pc];
    if (tones) glide(); else play();
  }, { label: 'Note', cls: 'note-grid' });
  const go = el('button', { type: 'button', class: 'big-btn', onclick: () => (tones ? stop() : play()) }, 'Start');
  const volume = el('input', { type: 'range', min: 0, max: 1, step: 0.01, value: vol, class: 'vol', 'aria-label': 'Volume', oninput: () => {
    vol = Number(volume.value);
    setPref('droneVol', vol);
    tones?.[0].level(level());
    tones?.[1]?.level(level() * 0.7);
  } });

  box.append(big, notes, go, el('div', { class: 'tool-settings' }, [
    el('div', { class: 'setting-row' }, [
      el('span', { class: 'setting-label' }, 'Octave'),
      stepper(octave, { min: 1, max: 5, label: 'Octave', change: (v) => { octave = v; setPref('droneOct', v); glide(); } }),
      el('button', { type: 'button', class: 'toggle-btn', 'aria-pressed': String(fifth), onclick: (e) => {
        fifth = !fifth;
        setPref('droneFifth', fifth);
        e.currentTarget.setAttribute('aria-pressed', String(fifth));
        again();
      } }, '+ Fifth'),
    ]),
    choices(VOICES, voice, (v) => { voice = v; setPref('droneVoice', v); again(); }, { label: 'Sound' }),
    el('label', { class: 'setting-row' }, [el('span', { class: 'setting-label', 'aria-hidden': 'true' }, '🔈'), volume]),
  ]));
  return stop;
}
