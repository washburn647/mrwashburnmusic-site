/* Record, in the Old Time Corner's studio: Kyle plays the tune that's open along with the computer's
   chords (and the tune, when its sheet music is once through the form), a click, and what he has
   recorded on the other instruments, each as loud as he likes, at the tempo he sets, after as many
   beats of count-in as he likes, and as many times through as he plays before Stop. Each take is cut
   into reps on the beat (cut.js), and kept on this device (takes.js). He listens to any rep with the
   others, and picks each instrument's intro, keepers and outro; Use these takes makes each
   instrument's recording of them, uploads it, and gives it to the tune (done()), for him to check and
   publish (oldtime/reps.js plays it). Only Kyle's own playing is recorded, and only here. */
import { h, confirmButton } from '../dom.js';
import { render as renderTune, hush } from '/notation/play.js';
import { soundMp3 } from '/notation/mp3.js';
import * as snd from '/lesson/sound.js';
import { INSTRUMENTS, NAMES } from '/oldtime/clean.js';
import { gainOf } from '/oldtime/player.js';
import { repOf, fits, repsIn, repAt, firstPicks, toggle, has, usable, whole, cut } from './cut.js';
import * as store from './takes.js';

const LINE_UP = 'studio-record-lineup';     // ms this device's takes are moved by to line up (localStorage)
const BOOST = 'studio-record-boost';        // dB the microphone is turned up by on this device (localStorage)
const LEAD = 4;                             // beats of the count-in kept on a take (his bow coming in), as many as there are
const HEAR = { chords: 'Chords', tune: 'Tune', click: 'Click' };
const COUNT = [1, 2, 3, 4, 6, 8, 12, 16];
const ROLES = { intro: 'Intro', keep: 'Keep', outro: 'Outro' };

let me = null;         // the recorder that's open

/** Opens it for a tune: { id (the Old Time Corner's), title, tune (Notation Station's, to play
    along with: once through), melody (whether its notes are the tune's, or it's only chords),
    prev ({ len, start } of the reps it has, or none), done({ merge, stems, reps, start, bpm, secs })
    (once the picks are uploaded; merge: they go with the instruments it has, which they don't replace) }. */
export async function recorder(rec) {
  if (me) return;
  hush();
  const tune = rec.tune;
  const bar = repOf(tune, tune.tempo || 100);
  const desk = Object.assign({ tune: rec.id, inst: 'fiddle', tempo: tune.tempo || 100, count: 2 * Math.max(1, Math.round(bar.bar / bar.beat)), hear: { chords: 0.7, tune: 0.4, click: 0.5 }, picks: {} }, await store.deskOf(rec.id).catch(() => null));
  const takes = await store.takesOf(rec.id).catch(() => []);
  me = new Recorder(rec, desk, takes);
  me.open();
}

class Recorder {
  constructor(rec, desk, takes) {
    Object.assign(this, { rec, desk, takes, say: '', bad: false, sending: false });
    this.ctx = snd.ac();
    this.out = this.ctx.createGain();
    this.out.connect(this.ctx.destination);
    this.buses = {};
    for (const k of [...Object.keys(HEAR), ...INSTRUMENTS, 'take', 'count']) {
      this.buses[k] = this.ctx.createGain();
      this.buses[k].connect(this.out);
    }
    this.backing = null;      // { key, chords, tune } (AudioBuffers) at the tempo
    this.bufs = new Map();    // each take's AudioBuffer
    this.playing = null;      // what's playing: { stop(), take?, k? }
    this.recording = null;
    this.mic = null;
    this.lineUp = Number(localStorage.getItem(LINE_UP)) || 0;
    this.boost = this.ctx.createGain();       // the microphone, turned up or down (Mic level)
    this.db = Number(localStorage.getItem(BOOST)) || 0;
    this.boost.gain.value = 10 ** (this.db / 20);
    this.levels();
  }

  get shift() { return this.lineUp / 1000; }
  get leadIn() { return LEAD * 60 / this.desk.tempo; }
  get rep() { return repOf(this.rec.tune, this.desk.tempo); }
  keep() { store.keepDesk(this.desk).catch(() => {}); }

  levels() {
    for (const [k, g] of Object.entries(this.buses)) {
      const v = k === 'take' || k === 'count' ? 0.7 : this.desk.hear[k] ?? 0.7;
      g.gain.setTargetAtTime(gainOf(v), this.ctx.currentTime, 0.02);
    }
  }

  /* ---------- the page ---------- */

  open() {
    this.dlg = h('dialog', { class: 'rec-dlg', 'aria-label': 'Record', oncancel: (e) => { e.preventDefault(); this.close(); }, onkeydown: (e) => this.key(e) });
    document.body.append(this.dlg);
    this.dlg.showModal();
    this.draw();
    this.startMic();
    this.ready();
  }

  /* The space bar records, and stops, wherever he is but typing a number. */
  key(e) {
    if (e.code !== 'Space' || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.target.matches?.('input[type=number], input[type=text], textarea')) return;
    e.preventDefault();
    if (e.repeat) return;
    if (this.recording) this.stop();
    else if (this.mic && this.backing) this.record();
  }

  close() {
    this.stopAll();
    this.mic?.getTracks().forEach((t) => t.stop());
    cancelAnimationFrame(this.meterFrame);
    this.out.disconnect();
    this.dlg.remove();
    me = null;
  }

  status(text, bad = false) {
    this.say = text;
    this.bad = bad;
    const el = this.dlg?.querySelector('.rec-say');
    if (el) { el.textContent = text; el.classList.toggle('bad', bad); }
  }

  draw() {
    const d = this.desk, L = this.rep.len, busy = !!this.recording;
    const heard = INSTRUMENTS.filter((i) => i !== d.inst && this.takes.some((t) => t.inst === i && fits(t, L)));
    const slider = (k, name) => h('label', { class: 'rec-hear' }, h('span', {}, name),
      h('input', { type: 'range', min: '0', max: '1', step: '0.01', value: String(d.hear[k] ?? 0.7), 'aria-label': `${name} volume`,
        oninput: (e) => { d.hear[k] = Number(e.target.value); this.levels(); }, onchange: () => this.keep() }));
    const groups = INSTRUMENTS.filter((i) => this.takes.some((t) => t.inst === i)).sort((a, b) => (a === d.inst ? -1 : b === d.inst ? 1 : 0));
    const send = this.sendable(), hear = Object.entries(HEAR).filter(([k]) => k !== 'tune' || this.rec.melody);
    this.dlg.replaceChildren(
      h('div', { class: 'bar' }, h('h2', { class: 'grow' }, this.rec.title || 'Untitled'), h('button', { onclick: () => this.close() }, 'Close')),
      h('div', { class: 'rec-set' },
        field('Instrument', h('select', { disabled: busy, onchange: (e) => { d.inst = e.target.value; this.keep(); this.draw(); } },
          INSTRUMENTS.map((i) => h('option', { value: i, selected: i === d.inst }, NAMES[i])))),
        field('Tempo', h('input', { type: 'number', min: '30', max: '320', step: '1', value: String(d.tempo), disabled: busy, 'aria-label': 'Tempo',
          onchange: (e) => { d.tempo = Math.max(30, Math.min(320, Math.round(Number(e.target.value)) || d.tempo)); this.keep(); this.ready(); this.draw(); } })),
        field('Count-in', h('select', { disabled: busy, 'aria-label': 'Count-in', onchange: (e) => { d.count = Number(e.target.value); this.keep(); } },
          [...new Set([...COUNT, d.count])].sort((a, b) => a - b).map((n) => h('option', { value: String(n), selected: n === d.count }, `${n} ${n === 1 ? 'beat' : 'beats'}`)))),
        field('Microphone', h('select', { class: 'rec-mics', disabled: busy, 'aria-label': 'Microphone', onchange: (e) => { localStorage.setItem('studio-record-mic', e.target.value); this.startMic(); } }),
          h('span', { class: 'rec-meter' }, h('i'))),
        field('Mic level', h('input', { type: 'range', min: '-12', max: '30', step: '1', value: String(this.db), 'aria-label': 'Mic level',
          oninput: (e) => { this.db = Number(e.target.value); this.boost.gain.setTargetAtTime(10 ** (this.db / 20), this.ctx.currentTime, 0.02); e.target.nextSibling.textContent = dbText(this.db); },
          onchange: () => localStorage.setItem(BOOST, String(this.db)) }), h('small', { class: 'rec-db' }, dbText(this.db)))),
      h('div', { class: 'rec-mix' }, hear.map(([k, n]) => slider(k, n)), heard.map((i) => slider(i, NAMES[i]))),
      h('div', { class: 'rec-go' },
        h('button', { class: 'rec-btn' + (busy ? ' on' : ''), disabled: !this.backing || (!this.mic && !busy), 'aria-label': busy ? 'Stop' : 'Record', onclick: () => (busy ? this.stop() : this.record()) }, busy ? '■ Stop' : '● Record'),
        h('span', { class: 'rec-big', 'aria-live': 'off' }),
        h('p', { class: 'rec-say' + (this.bad ? ' bad' : ''), role: 'status' }, this.say)),
      h('div', { class: 'rec-takes' }, groups.map((i) => this.group(i))),
      h('div', { class: 'bar rec-foot' },
        field('Line up', h('input', { type: 'number', step: '5', value: String(this.lineUp), 'aria-label': 'Line up (ms)',
          onchange: (e) => { this.lineUp = Math.round(Number(e.target.value)) || 0; localStorage.setItem(LINE_UP, String(this.lineUp)); this.draw(); } }), h('small', {}, 'ms')),
        h('span', { class: 'grow' }),
        h('button', { class: 'primary', disabled: !send.length || this.sending || busy, title: send.length ? send.map((i) => NAMES[i]).join(', ') : 'Each instrument needs an intro, a keeper and an outro', onclick: () => this.send() },
          this.sending ? 'Sending…' : 'Use these takes')));
    this.mics();
  }

  /* An instrument's takes, with what's picked. */
  group(inst) {
    const L = this.rep.len, mine = this.takes.filter((t) => t.inst === inst);
    const p = usable(this.desk.picks[inst], mine, L, this.shift);
    const said = [p.intro ? 'intro' : 'no intro', `${p.keep.length} ${p.keep.length === 1 ? 'keeper' : 'keepers'}`, p.outro ? 'outro' : 'no outro'].join(' · ');
    return h('section', { class: 'rec-group', dataset: { inst } },
      h('h3', {}, NAMES[inst], h('small', { class: whole(p) ? '' : 'short' }, said)),
      mine.map((t, n) => this.takeRow(t, n + 1)).reverse());
  }

  takeRow(t, n) {
    const L = this.rep.len, ok = fits(t, L), reps = ok ? repsIn(t, this.shift) : 0;
    const on = this.playing?.take === t;
    return h('div', { class: 'rec-take' + (ok ? '' : ' other'), dataset: { take: t.id } },
      h('div', { class: 'rec-take-head' },
        h('span', { class: 'grow' }, `Take ${n}`, h('small', {}, ok ? `${reps} ${reps === 1 ? 'rep' : 'reps'}` : `at ${t.bpm}`)),
        ok && reps ? h('button', { disabled: !!this.recording, 'aria-label': `${on && this.playing.k === undefined ? 'Stop' : 'Play'} take ${n}`, onclick: () => (on && this.playing.k === undefined ? this.stopAll() : this.hear(t, 0, reps - 1, true)) }, on && this.playing.k === undefined ? '■' : '▶') : null,
        confirmButton('Delete', 'Sure?', () => this.drop(t))),
      ok ? h('div', { class: 'rec-reps' }, Array.from({ length: reps }, (_, k) => this.repChip(t, n, k))) : null);
  }

  repChip(t, n, k) {
    const inst = t.inst, rep = [t.id, k], on = this.playing?.take === t && this.playing.k === k;
    // The first rep has the count-in's last beats before it, as the intro plays them.
    const n0 = t.len * t.rate, lead = k ? 0 : Math.max(0, Math.min(this.leadIn * t.rate, repAt(t, 0, this.shift)));
    const wave = h('canvas', { width: Math.round(96 * (1 + lead / n0)), height: 28 });
    wave.style.width = `${wave.width}px`;
    drawWave(wave, t, repAt(t, k, this.shift) - lead, n0 + lead, lead);
    return h('div', { class: 'rec-rep' + (on ? ' on' : '') },
      h('button', { class: 'rec-rep-play', disabled: !!this.recording, 'aria-label': `${on ? 'Stop' : 'Play'} take ${n}, rep ${k + 1}`, onclick: () => (on ? this.stopAll() : this.hear(t, k, k)) }, h('b', {}, String(k + 1)), wave),
      h('div', { class: 'rec-roles' }, Object.entries(ROLES).map(([role, name]) => {
        const is = has(this.desk.picks[inst], role, rep);
        return h('button', { class: 'pill' + (is ? ' on' : ''), 'aria-pressed': String(is), 'aria-label': `${name}, take ${n}, rep ${k + 1}`,
          onclick: () => { this.desk.picks[inst] = toggle(this.desk.picks[inst], role, rep); this.keep(); this.draw(); } }, name);
      })));
  }

  /* ---------- the microphone ---------- */

  async startMic() {
    this.mic?.getTracks().forEach((t) => t.stop());
    this.mic = null;
    // The one he picked, exactly (an ideal one is only a wish, and Windows gives the default instead);
    // the default when that one's gone.
    const id = localStorage.getItem('studio-record-mic') || '';
    const open = (deviceId) => navigator.mediaDevices.getUserMedia({ audio: { deviceId: deviceId ? { exact: deviceId } : undefined, channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    try {
      try { this.mic = await open(id); } catch (e) { if (!id || (e.name !== 'OverconstrainedError' && e.name !== 'NotFoundError')) throw e; this.mic = await open(''); }
      this.devices = (await navigator.mediaDevices.enumerateDevices()).filter((x) => x.kind === 'audioinput');
    } catch (e) {
      this.status(e.name === 'NotAllowedError' ? 'Microphone blocked: allow it in the address bar' : e.name === 'NotFoundError' ? 'No microphone found' : `Microphone: ${e.message}`, true);
    }
    if (!this.dlg.isConnected) { this.mic?.getTracks().forEach((t) => t.stop()); return; }
    this.meter();
    this.draw();
  }

  mics() {
    const sel = this.dlg.querySelector('.rec-mics');
    if (!sel) return;
    const now = this.mic?.getAudioTracks()[0]?.getSettings().deviceId;
    sel.replaceChildren(...(this.devices || []).map((x, i) => h('option', { value: x.deviceId, selected: x.deviceId === now }, x.label || `Microphone ${i + 1}`)));
  }

  meter() {
    cancelAnimationFrame(this.meterFrame);
    this.src?.disconnect();
    this.boost.disconnect();
    if (!this.mic) return;
    this.src = this.ctx.createMediaStreamSource(this.mic);
    this.src.connect(this.boost);
    const an = this.ctx.createAnalyser();
    an.fftSize = 1024;
    this.boost.connect(an);
    const d = new Float32Array(an.fftSize);
    const tick = () => {
      an.getFloatTimeDomainData(d);
      let top = 0;
      for (const v of d) top = Math.max(top, Math.abs(v));
      const bar = this.dlg.querySelector('.rec-meter i');
      if (bar) { bar.style.width = `${Math.min(100, Math.sqrt(top) * 100)}%`; bar.classList.toggle('hot', top > 0.95); }
      this.live();
      this.meterFrame = requestAnimationFrame(tick);
    };
    tick();
  }

  /* While recording: the count-in's beats, then the rep he's on. */
  live() {
    const big = this.dlg.querySelector('.rec-big');
    if (!big) return;
    const r = this.recording;
    if (!r) { big.textContent = ''; return; }
    const now = this.ctx.currentTime, beat = 60 / this.desk.tempo;
    big.textContent = now < r.at ? String(Math.max(1, Math.ceil((r.at - now) / beat))) : `Rep ${Math.floor((now - r.at) / r.len) + 1}`;
    // From the count-in's last beats on, it's on the take.
    big.classList.toggle('rolling', now >= r.at - Math.min(LEAD, r.count) * beat);
  }

  /* ---------- the chords and the tune, at the tempo ---------- */

  async ready() {
    const tune = this.rec.tune, key = `${this.desk.tempo}`;
    if (this.backing?.key === key) return;
    this.backing = null;
    this.status('Getting the chords ready…');
    this.draw();
    try {
      const speed = this.desk.tempo / (tune.tempo || 100);
      const chords = JSON.parse(JSON.stringify(tune)), melody = JSON.parse(JSON.stringify(tune));
      chords.level = 0;
      for (const l of chords.lines || []) l.level = 0;
      melody.chordsLevel = 0;
      const [a, b] = await Promise.all([renderTune(chords, { speed }), this.rec.melody ? renderTune(melody, { speed }) : null]);
      if (`${this.desk.tempo}` !== key || !this.dlg.isConnected) return;
      this.backing = { key, chords: this.buffer(a.samples, a.rate), tune: b && this.buffer(b.samples, b.rate) };
      this.status('');
    } catch (e) {
      this.status(`Couldn’t get the chords ready: ${e.message}`, true);
    }
    this.draw();
  }

  buffer(samples, rate) {
    const b = this.ctx.createBuffer(1, samples.length, rate);
    b.copyToChannel(samples, 0);
    return b;
  }

  takeBuffer(t) {
    if (!this.bufs.has(t.id)) {
      const b = this.ctx.createBuffer(1, t.pcm.length, t.rate), x = b.getChannelData(0);
      for (let i = 0; i < x.length; i++) x[i] = t.pcm[i] / 32768;
      this.bufs.set(t.id, b);
    }
    return this.bufs.get(t.id);
  }

  /* What instrument inst plays on rep k: its picks (the intro, then its keepers in turn), or else its
     latest take's reps. [take, rep], or null. */
  sourceFor(inst, k) {
    const L = this.rep.len, mine = this.takes.filter((t) => t.inst === inst && fits(t, L));
    const p = usable(this.desk.picks[inst], mine, L, this.shift);
    const find = (r) => r && [mine.find((t) => t.id === r[0]), r[1]];
    if (whole(p)) return find(k ? p.keep[(k - 1) % p.keep.length] : p.intro);
    const t = mine.at(-1), n = t ? repsIn(t, this.shift) : 0;
    return n ? [t, k % n] : null;
  }

  /* ---------- playing: the chords, the tune, the click and the other instruments, rep by rep ----------
     at: when (the audio clock) rep k0's downbeat sounds; count: beats of count-in before it; to: the
     last rep (or for ever); take: one of his to hear along, from rep k0 to the end of rep to. */
  play({ at, count = 0, k0 = 0, to = Infinity, take = null, but = null }) {
    const ctx = this.ctx, { len: L, pick, beat, bar } = this.rep, perBar = Math.max(1, Math.round(bar / beat));
    const lane = {}, nodes = [];
    for (const [k, g] of Object.entries(this.buses)) { lane[k] = ctx.createGain(); lane[k].connect(g); }
    const start = (buf, dest, when, offset = 0, dur, fade = false) => {
      const s = ctx.createBufferSource();
      s.buffer = buf;
      let into = dest;
      if (fade) {
        // In and out in a moment: one rep's take after another's.
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, Math.max(ctx.currentTime, when));
        g.gain.linearRampToValueAtTime(1, when + 0.006);
        g.gain.setValueAtTime(1, when + dur - 0.02);
        g.gain.linearRampToValueAtTime(0, when + dur);
        g.connect(dest);
        into = g;
      }
      s.connect(into);
      const late = Math.max(0, ctx.currentTime - when);
      if (offset + late < buf.duration) s.start(when + late, Math.max(0, offset + late), dur !== undefined ? Math.max(0.01, dur - late) : undefined);
      nodes.push(s);
    };
    for (let i = 0; i < count; i++) snd.click(at - (count - i) * beat, (count - i) % perBar === 0, undefined, lane.count);
    if (take) {
      const lead = k0 === 0 ? Math.max(0, Math.min(this.leadIn, repAt(take, 0, this.shift) / take.rate)) : 0, from = repAt(take, k0, this.shift) / take.rate - lead;
      start(this.takeBuffer(take), lane.take, at - lead, from, (to - k0 + 1) * L + lead + (to + 1 >= repsIn(take, this.shift) ? 4 : 0.02));
    }
    let k = k0, timer = 0;
    const stop = () => {
      clearInterval(timer);
      for (const s of nodes) { try { s.stop(); } catch (e) { /* not started */ } }
      for (const g of Object.values(lane)) g.disconnect();
      if (this.playing?.stop === stop) { this.playing = null; this.draw(); }
    };
    const ahead = () => {
      const now = ctx.currentTime;
      for (; k <= to && at + (k - k0) * L - pick < now + 1; k++) {
        const D = at + (k - k0) * L;
        if (this.backing) for (const w of ['chords', 'tune']) if (this.backing[w]) start(this.backing[w], lane[w], D - pick - 0.05);
        for (let i = 0, n = Math.round(L / beat); i < n; i++) snd.click(D + i * beat, i % perBar === 0, undefined, lane.click);
        for (const inst of INSTRUMENTS) {
          if (inst === but) continue;
          const got = this.sourceFor(inst, k);
          if (!got) continue;
          const [t, r] = got, lead = k === 0 ? Math.max(0, Math.min(this.leadIn, repAt(t, r, this.shift) / t.rate)) : 0;
          start(this.takeBuffer(t), lane[inst], D - lead, repAt(t, r, this.shift) / t.rate - lead, L + lead + 0.02, true);
        }
      }
      if (k > to && now > at + (to - k0 + 1) * L + 4) stop();
    };
    timer = setInterval(ahead, 50);
    ahead();
    return stop;
  }

  stopAll() {
    this.playing?.stop();
    this.playing = null;
  }

  /* One of his takes from rep k0 to rep to, with the others as he hears them. */
  hear(t, k0, to, all = false) {
    this.stopAll();
    snd.ac().resume?.();
    const stop = this.play({ at: this.ctx.currentTime + 0.2 + (k0 === 0 ? this.leadIn : 0), k0, to, take: t, but: t.inst });
    this.playing = { stop, take: t, k: all ? undefined : k0 };
    this.draw();
  }

  /* ---------- recording ---------- */

  async record() {
    if (this.recording || !this.mic || !this.backing) return;
    this.stopAll();
    const ctx = this.ctx;
    try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch (e) { /* older browsers */ }
    await ctx.resume?.();
    try {
      this.capture ||= ctx.audioWorklet.addModule('/studio/record/capture-worklet.js');
      await this.capture;
    } catch (e) {
      this.status(`Couldn’t start recording: ${e.message}`, true);
      return;
    }
    const node = new AudioWorkletNode(ctx, 'capture', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' });
    const sink = ctx.createGain();
    sink.gain.value = 0;
    this.boost.connect(node).connect(sink).connect(ctx.destination);
    const chunks = [];
    let flushed;
    const ended = new Promise((ok) => { flushed = ok; });
    node.port.onmessage = (e) => { if (e.data === 'done') flushed(); else chunks.push(e.data); };
    const beat = 60 / this.desk.tempo, at = ctx.currentTime + 0.4 + this.desk.count * beat;
    const stop = this.play({ at, count: this.desk.count, but: this.desk.inst });
    this.recording = { node, sink, chunks, ended, at, len: this.rep.len, stop, inst: this.desk.inst, tempo: this.desk.tempo, count: this.desk.count };
    this.status('');
    this.draw();
  }

  async stop() {
    const r = this.recording;
    if (!r) return;
    this.recording = null;
    r.stop();
    r.node.port.postMessage('stop');
    await r.ended;
    r.node.disconnect();
    r.sink.disconnect();
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older browsers */ }
    this.status('Saving…');
    this.draw();
    try {
      const take = this.takeOf(r);
      if (!take) return;
      await store.keepTake(take);
      this.takes.push(take);
      if (!usable(this.desk.picks[take.inst], this.takes, take.len, this.shift).intro) this.desk.picks[take.inst] = firstPicks(take, this.shift);
      this.keep();
      const n = repsIn(take, this.shift);
      this.status(`Kept: ${n} ${n === 1 ? 'rep' : 'reps'}`);
    } catch (e) {
      this.status(`Couldn’t keep the take: ${e.message}`, true);
    }
    this.draw();
  }

  /* The take from what came in: from a little before the count-in's end, its downbeat where it was
     heard (the speakers' and the microphone's delay taken off). */
  takeOf(r) {
    if (!r.chunks.length) { this.status('Nothing came from the microphone', true); return null; }
    const rate = this.ctx.sampleRate, first = r.chunks[0].frame, last = r.chunks.at(-1);
    const all = new Float32Array(last.frame - first + last.data.length);
    for (const c of r.chunks) all.set(c.data, c.frame - first);
    const inLag = Number(this.mic?.getAudioTracks()[0]?.getSettings().latency) || 0;
    const lag = (this.ctx.outputLatency || 0) + (this.ctx.baseLatency || 0) + inLag;
    const down = Math.round((r.at + lag) * rate) - first, from = Math.max(0, down - Math.round(Math.min(LEAD, r.count) * 60 / r.tempo * rate));
    const x = all.subarray(from);
    let top = 0;
    for (const v of x) top = Math.max(top, Math.abs(v));
    const take = { id: crypto.randomUUID(), tune: this.rec.id, inst: r.inst, created: Date.now(), rate, down: down - from, len: r.len, bpm: r.tempo, pcm: Int16Array.from(x, (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32767)))) };
    if (!repsIn(take, this.shift)) { this.status('Not a whole rep: nothing kept', true); return null; }
    if (top < 0.003) { this.status('Too quiet, nothing kept. Check the microphone.', true); return null; }
    return take;
  }

  async drop(t) {
    if (this.playing?.take === t) this.stopAll();
    await store.dropTake(t.id).catch(() => {});
    this.takes = this.takes.filter((x) => x !== t);
    this.bufs.delete(t.id);
    this.draw();
  }

  /* ---------- to the tune ---------- */

  sendable() {
    const L = this.rep.len;
    return INSTRUMENTS.filter((i) => whole(usable(this.desk.picks[i], this.takes.filter((t) => t.inst === i), L, this.shift)));
  }

  async send() {
    if (this.sending) return;
    this.stopAll();
    // With the tune's other recorded instruments, when its reps are as long: from the same start.
    const prev = this.rec.prev, fixed = !!prev && Math.abs(prev.len - this.rep.len) < 0.001;
    const made = cut(this.desk.picks, this.takes, this.rep.len, { shift: this.shift, pre: fixed ? prev.start : this.leadIn, fixed });
    if (!made) { this.status('Takes recorded on another device or microphone can’t go together', true); return; }
    this.sending = true;
    this.draw();
    try {
      const stems = {};
      let secs = 0;
      for (const inst of Object.keys(made.stems)) {
        this.status(`Sending the ${NAMES[inst].toLowerCase()}…`);
        const x = made.stems[inst];
        secs = Math.max(secs, x.length / made.rate);
        stems[inst] = await upload(await soundMp3(x, made.rate));
      }
      this.sending = false;
      this.close();
      this.rec.done({ merge: fixed, stems, reps: { len: made.len, gap: made.gap, tail: made.tail, keep: made.keep }, start: made.pre, bpm: this.desk.tempo, secs: Math.round(secs * 100) / 100 });
      return;
    } catch (e) {
      this.status(e.message, true);
    }
    this.sending = false;
    this.draw();
  }
}

/* An upload to the Old Time Corner (as oldtime.js uploads): the file it will be on the site. */
async function upload(blob) {
  if (blob.size > 30 * 1024 * 1024) throw new Error('A recording is over 30 MB: pick fewer reps');
  const id = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const r = await fetch(`/studio/api/live/oldtime/${id}.mp3`, { method: 'PUT', headers: { 'Content-Type': 'audio/mpeg' }, body: blob });
  if (!r.ok) throw new Error(r.status === 401 ? 'Sign in again' : `Couldn’t send (${r.status})`);
  return `/api/live/oldtime/${id}.mp3`;
}

const field = (name, ...kids) => h('label', { class: 'rec-field' }, h('span', {}, name), ...kids);

const dbText = (db) => `${db > 0 ? '+' : ''}${db} dB`;

/* A rep's sound, as a row of bars (its lead-in, the samples before it, in another colour). */
function drawWave(c, t, from, n, lead = 0) {
  const g = c.getContext('2d'), w = c.width, hh = c.height, step = Math.max(1, Math.floor(n / w));
  for (let x = 0; x < w; x++) {
    g.fillStyle = x * step < lead ? '#C08A4A' : '#2F4A3A';
    let top = 0;
    const a = Math.round(from + x * step);
    for (let i = a; i < a + step && i < t.pcm.length; i += 8) if (i >= 0) top = Math.max(top, Math.abs(t.pcm[i]));
    const y = Math.max(1, Math.sqrt(top / 32768) * hh);
    g.fillRect(x, (hh - y) / 2, 1, y);
  }
}
