/* The piece player, in these modes:
   - 'teach' (studio): everything. Kyle tries a piece, marks sections (bars named
     with a letter or a title), types fingerings, and saves the student's settings.
   - 'sheet' (student): the score full screen with a cursor and a hopping ball,
     play/pause, speed within Kyle's range, his sections and the parts.
   - 'keys' (student): a keyboard that lights up as the music plays, no score.
   - 'both' (student): the score with the lit keyboard under it.
   - 'listen' (student): a small window with no score: speed, back, play/pause,
     forward, sections, parts.
   Students never see the settings. Notes play on the sampled piano when it
   loads (assets/sounds), otherwise on the built-in tone. */

import { loadOSMD, parseXML } from './score.js';
import { letterName, solfege } from './names.js';
import { keyboard } from './keyboard.js';
import * as snd from './sound.js';
import { activeClock } from './active.js';
import { strikes } from '../notation/sounds.js';

const BOOMWHACKER = ['#E5243B', '#F47B20', '#F5C400', '#7DC242', '#11A38B', '#7F4FA3', '#E0569B', '#2F4A3A'];
const PIANO = /piano|keyboard|organ|harpsichord|celest|clavi/i;

function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k in e) e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...kids.flat().filter((x) => x != null && x !== false));
  return e;
}

/* ---------- The music as a list of timed events ---------- */

/* The staves that are only struck (drums, rhythms), whose notes have no pitch: those with a percussion clef. */
const PERCUSSION = 3;                      // as OpenSheetMusicDisplay numbers clefs
const struckStaves = (osmd) => new Set((osmd.Sheet.SourceMeasures[0]?.FirstInstructionsStaffEntries || []).flatMap((se, si) => (se?.Instructions?.some((x) => x.ClefType === PERCUSSION) ? [si] : [])));
/* What one of their notes sounds like, by which of its part's instruments it's on. */
function hitOf(n) {
  const ins = n.ParentStaff.ParentInstrument, all = ins.SubInstruments || [], on = all.find((x) => x.idString === n.PlaybackInstrumentId) || all[0];
  return strikes(on?.fixedKey > 0 ? on.fixedKey - 1 : 0, ins.Name || '', all.length > 1);          // a file counts MIDI's drums from 1
}

function buildTimeline(osmd) {
  const it = osmd.Sheet.MusicPartManager.getIterator();
  const struck = struckStaves(osmd);
  const steps = [];
  const notes = [];
  const measures = [];
  const tempo = [];
  let prevM = -1;
  while (!it.EndReached) {
    const t = it.CurrentEnrolledTimestamp.RealValue;
    const m = it.CurrentMeasureIndex;
    const bpm = it.CurrentBpm || 100;
    if (!tempo.length || tempo[tempo.length - 1].bpm !== bpm) tempo.push({ t, bpm });
    if (m !== prevM) {
      const sm = osmd.Sheet.SourceMeasures[m];
      const sig = sm.ActiveTimeSignature;
      measures.push({ m, t: t - it.CurrentRelativeInMeasureTimestamp.RealValue, len: sm.Duration.RealValue, num: sig ? sig.Numerator : 4, den: sig ? sig.Denominator : 4 });
      prevM = m;
    }
    const step = { t, m, src: it.CurrentSourceTimestamp.RealValue, notes: [] };
    for (const ve of it.CurrentVoiceEntries) {
      if (ve.IsGrace) continue;
      for (const n of ve.Notes) {
        if (n.isRest() || !n.Pitch) continue;
        const tie = n.NoteTie;
        if (tie && tie.StartNote !== n) continue;
        const ins = n.ParentStaff.ParentInstrument;
        const staff = n.ParentStaff.idInMusicSheet;
        const ev = { t, dur: tie ? tie.Duration.RealValue : n.Length.RealValue, midi: n.halfTone + 12 + (ins.PlaybackTranspose || 0), staff, hit: struck.has(staff) ? hitOf(n) : null };
        notes.push(ev);
        step.notes.push(ev);
      }
    }
    steps.push(step);
    it.moveToNext();
  }
  // A tempo marked in the first full bar also covers the pickup before it.
  if (tempo.length > 1 && measures[1] && tempo[1].t < measures[1].t + measures[1].len - 1e-9) { tempo.shift(); tempo[0].t = 0; }
  const last = measures[measures.length - 1];
  const end = last ? last.t + last.len : 0;
  // Seconds at each tempo change, at full speed (bpm counts quarter notes).
  let sec = 0;
  tempo.forEach((seg, i) => {
    if (i) sec += (seg.t - tempo[i - 1].t) * 240 / tempo[i - 1].bpm;
    seg.sec = sec;
  });
  const clicks = [];
  for (const ms of measures) {
    const compound = ms.den === 8 && ms.num % 3 === 0 && ms.num > 3;
    const beat = compound ? 3 / 8 : 1 / ms.den;
    for (let k = 0, b = 0; b < ms.len - 1e-9; k++, b += beat) clicks.push({ t: ms.t + b, accent: k === 0 });
  }
  return { steps, notes, measures, tempo, end, clicks };
}

function segAt(tl, t) {
  let s = tl.tempo[0];
  for (const seg of tl.tempo) { if (seg.t <= t + 1e-9) s = seg; else break; }
  return s;
}
const secAt = (tl, t) => { const s = segAt(tl, t); return s.sec + (t - s.t) * 240 / s.bpm; };
function tAtSec(tl, sec) {
  let s = tl.tempo[0];
  for (const seg of tl.tempo) { if (seg.sec <= sec + 1e-9) s = seg; else break; }
  return s.t + (sec - s.sec) * s.bpm / 240;
}


/* ---------- The player ---------- */

const TICKS = 960;   // section pickups and cuts are kept in 960ths of a whole note

/* Bar numbers as printed -> measure index. */
function indexOfBar(osmd, bar) {
  const i = osmd.Sheet.SourceMeasures.findIndex((sm) => sm.MeasureNumber === bar);
  return i < 0 ? null : i;
}

/* The buttons a student can get for a piece: [bit in setup.v, mode, icon, what it is]. */
export const PIECE_MODES = [[1, 'listen', '👂🎶', 'Listen'], [4, 'keys', '🎹', 'Keyboard'], [2, 'sheet', '🎼', 'Sheet music'], [8, 'both', '🎼🎹', 'Sheet music and keyboard']];
export const KEYBOARD_MODES = 12;

/* Where a fingering belongs: measure, staff, and time in the measure. */
const fingerKey = (mi, si, se) => `${mi}.${si}.${Math.round(se.sourceStaffEntry.Timestamp.RealValue * 960)}`;

export async function openPlayer(host, { xml, title = '', setup = {}, mode = 'teach', onSave, onClose, onFinish, onPlaying }) {
  const O = await loadOSMD();
  const teach = mode === 'teach';
  const listen = mode === 'listen';
  const keysOnly = mode === 'keys';
  const withKeys = keysOnly || mode === 'both';
  const noScore = listen || keysOnly;
  const range = Array.isArray(setup.sp) ? setup.sp : [20, 200];
  const lo = teach ? 20 : Math.max(20, Math.min(...range));
  const hi = teach ? 200 : Math.min(200, Math.max(...range));
  const st = {
    speed: Math.max(lo, Math.min(hi, setup.s || 100)), transpose: setup.k || 0, names: setup.n || 0, colors: !!setup.c,
    click: !!setup.x, countIn: setup.ci === 1, zoom: 0, fingers: { ...(setup.f || {}) }, fo: { ...(setup.fo || {}) },
    muted: new Set(setup.m || []), hidden: new Set(setup.h || []),
    loop: null, picking: null, section: -1,
    lead: 0, trim: 0,   // the loop starts this much before its first bar (a pickup) and ends this much before its last bar ends (whole notes)
  };
  // Sections: [name, first bar, last bar, pickup, cut from the end] (the last two in TICKS of a whole note).
  const sections = (Array.isArray(setup.sec) ? setup.sec : []).filter((x) => Array.isArray(x) && (x.length === 3 || x.length === 5))
    .map(([n, a, b, l = 0, t = 0]) => [n, a, b, l, t]);
  const pianoP = snd.instrument('piano', { lo: 21, hi: 108 });
  let piano = null;
  pianoP.then((p) => { piano = p; });

  const sheet = el('div', { class: 'psheet' });
  const layer = el('div', { class: 'player-layer' });
  const ball = el('div', { class: 'ball', hidden: true });
  layer.append(ball);
  const stage = el('div', { class: 'pstage' }, sheet, layer);
  const scroller = el('div', { class: 'pscore' }, stage);
  const playBtn = el('button', { class: 'play', 'aria-label': 'Play', onclick: () => (playing ? pause() : play()) }, '▶');
  const speedOut = el('output', { class: 'speed' });
  const speedIn = teach && el('input', { type: 'range', min: lo, max: hi, step: 5, value: st.speed, 'aria-label': 'Speed', oninput: () => setSpeed(+speedIn.value) });
  const loopBtn = el('button', { class: 'loop', 'aria-label': 'Loop', onclick: toggleLoop }, '🔁');
  const moreBtn = teach && el('button', { 'aria-label': 'More', onclick: () => { more.hidden = !more.hidden; } }, '⚙');
  const more = el('div', { class: 'pmore', hidden: true });
  const chips = el('div', { class: 'pchips' });
  const progress = el('div', { class: 'pprog' }, el('span'));
  const barOut = el('output', { class: 'pbarnum' });
  const toStart = () => restartIfPlaying(() => seekT(loopRange()?.[0] ?? 0));
  const byBar = (d) => restartIfPlaying(() => {
    const i = tl.measures.findIndex((ms) => ms.t <= pos + 1e-9 && ms.t + ms.len > pos + 1e-9);
    const j = Math.max(0, Math.min(tl.measures.length - 1, (i < 0 ? 0 : i) + d));
    seekT(tl.measures[j].t);
  });
  const speedBox = el('div', { class: 'speedbox' },
    el('button', { class: 'small', 'aria-label': 'Slower', onclick: () => setSpeed(st.speed - 5) }, '−'),
    speedIn,
    el('button', { class: 'small', 'aria-label': 'Faster', onclick: () => setSpeed(st.speed + 5) }, '+'),
    speedOut);
  const bar = listen
    ? el('div', { class: 'pbar' },
      el('button', { 'aria-label': 'Back', onclick: () => byBar(-1) }, '⏪'), playBtn,
      el('button', { 'aria-label': 'Forward', onclick: () => byBar(1) }, '⏩'), speedBox)
    : el('div', { class: 'pbar' },
      el('button', { 'aria-label': 'Back to start', onclick: toStart }, '⏮'), playBtn, speedBox,
      teach && loopBtn, teach && el('button', { class: 'addsec', hidden: true, onclick: () => {
        if (!st.loop) return;
        const nums = st.loop.map((i) => osmd.Sheet.SourceMeasures[i].MeasureNumber);
        const used = new Set(sections.map((x) => x[0]));
        let n = 0;
        while (used.has(String.fromCharCode(65 + (n % 26)))) n++;
        sections.push([String.fromCharCode(65 + (n % 26)), Math.min(...nums), Math.max(...nums), Math.round(st.lead * TICKS), Math.round(st.trim * TICKS)]);
        st.section = sections.length - 1;
        drawLayer();
        fillMore();
        more.hidden = false;
        more.querySelector('.secs input:last-of-type')?.focus();
      } }, '＋ Section'), moreBtn);
  const addSec = bar.querySelector('.addsec');
  const saveBtn = onSave && el('button', { class: 'primary', onclick: () => { onSave(currentSetup()); saveBtn.textContent = 'Saved'; setTimeout(() => { saveBtn.textContent = 'Save settings'; }, 1500); } }, 'Save settings');
  const top = el('div', { class: 'ptop' },
    el('button', { class: 'close', 'aria-label': 'Close', onclick: () => close() }, '✕'),
    el('h2', { textContent: title }),
    saveBtn);
  const kbdBox = withKeys && el('div', { class: 'pkeys' });
  const root = listen
    ? el('div', { class: 'player listen' }, el('div', { class: 'lcard' }, top, el('div', { class: 'lprog' }, progress, barOut), chips, bar))
    : el('div', { class: `player ${mode}` }, top, keysOnly ? null : scroller, kbdBox, more, chips, bar);
  if (listen) root.addEventListener('click', (e) => { if (e.target === root) close(); });
  host.append(root);
  document.body.classList.add('playing-piece');

  const osmd = new O.OpenSheetMusicDisplay(sheet, {
    autoResize: false, backend: 'svg', drawTitle: true, drawComposer: true, drawPartNames: true,
    drawCredits: false, followCursor: false, pageBackgroundColor: '#FFFFFF',
    cursorsOptions: [{ type: 0, color: '#E0A458', alpha: 0.55, follow: false }],
  });
  osmd.TransposeCalculator = new O.IntervalTransposeCalculator();
  try {
    const doc = parseXML(xml);
    // No title in the file: leave it off rather than show "Untitled Score".
    if (![...doc.querySelectorAll('work-title, movement-title, credit-words')].some((e) => e.textContent.trim())) osmd.setOptions({ drawTitle: false });
    await osmd.load(doc);
  } catch {
    (noScore ? chips : sheet).append(el('p', { class: 'perr', textContent: '⚠' }));
    return { close };
  }

  const staves = [];
  for (const ins of osmd.Sheet.Instruments) {
    ins.Staves.forEach((s, i) => {
      let name = ins.Name || `Part ${staves.length + 1}`;
      if (ins.Staves.length === 2 && PIANO.test(ins.Name || 'Piano')) name = i ? 'Left hand' : 'Right hand';
      else if (ins.Staves.length > 1) name += ` ${i + 1}`;
      staves.push({ id: s.idInMusicSheet, staff: s, name });
    });
  }
  const buses = {};
  const busFor = (id) => {
    if (!buses[id]) buses[id] = snd.bus(st.muted.has(id) ? 0 : 1);
    return buses[id];
  };
  const voice = (midi, t, dur, opts) => (piano ? piano.note(midi, t, dur, opts) : snd.note(midi, t, dur, opts));
  /* A note of the piece: its pitch on the piano, or what it's struck on. */
  const hits = new Map();
  const sound = (e, t, dur, opts) => {
    if (!e.hit) return voice(e.midi + st.transpose, t, dur, opts);
    const on = hits.get(e.hit.file);
    return on ? on.hit(t, { ...opts, vol: opts.vol * 4 * e.hit.level, rate: e.hit.rate }) : snd.block(t, opts.vol * 2, opts.dest);
  };

  // Key signature (as written) for each measure and staff, for solfege.
  const keys = [];
  {
    const cur = {};
    osmd.Sheet.SourceMeasures.forEach((sm, mi) => {
      sm.FirstInstructionsStaffEntries.forEach((se, si) => {
        const k = se?.Instructions?.find((x) => 'Key' in x && 'Mode' in x);
        if (k) cur[si] = k.keyTypeOriginal ?? k.Key;
      });
      keys[mi] = { ...cur };
    });
  }

  const struck = struckStaves(osmd);
  const tl = buildTimeline(osmd);
  for (const file of new Set(tl.notes.map((n) => n.hit?.file).filter(Boolean))) snd.instrument(file).then((on) => { if (on) hits.set(file, on); });
  const startBpm = tl.tempo[0]?.bpm || 100;

  /* The keyboard that lights up: the piece's range, at least two octaves. */
  let kbd = null;
  function makeKeys() {
    if (!kbdBox) return;
    const ms = tl.notes.filter((n) => !n.hit).map((n) => n.midi + st.transpose);
    let lo = ms.length ? Math.min(...ms) : 60;
    let hi = ms.length ? Math.max(...ms) : 72;
    while (hi - lo < 24) { lo--; if (hi - lo < 24) hi++; }
    kbd = keyboard({ lo, hi, onKey: (m) => voice(m, snd.now() + 0.01, 0.6, { vol: 0.22 }) });
    kbdBox.replaceChildren(kbd.el);
  }
  const litClass = (staff) => (staves.findIndex((x) => x.id === staff) > 0 ? 'lit2' : 'lit');

  /* ---------- drawing ---------- */

  function render() {
    if (noScore) { drawProgress(); return; }
    // The music fits the width of the screen it's on.
    const w = scroller.clientWidth;
    st.zoom = w < 520 ? 0.5 : w < 820 ? 0.75 : Math.min(1.3, w / 1000);
    osmd.zoom = st.zoom;
    for (const s of staves) s.staff.Visible = !st.hidden.has(s.id);
    osmd.Sheet.Transpose = st.transpose;
    roomForNames();
    osmd.setOptions({ coloringEnabled: st.colors, coloringMode: st.colors ? O.ColoringModes.CustomColorSet : O.ColoringModes.XML, coloringSetCustom: BOOMWHACKER, colorStemsLikeNoteheads: st.colors });
    osmd.updateGraphic();
    // What's only struck has no color.
    if (st.colors && struck.size) for (const row of osmd.GraphicSheet.MeasureList) for (const gm of row) if (gm && struck.has(gm.ParentStaff.idInMusicSheet)) for (const se of gm.staffEntries) for (const gve of se.graphicalVoiceEntries) gve.color = () => {};
    osmd.render();
    osmd.cursor.show();
    seekT(pos, true);
    drawLayer();
  }

  /* Note names go under the lowest note of each staff: leave room for them, chords included. */
  const rules = osmd.EngravingRules;
  const base = { st: rules.MinSkyBottomDistBetweenStaves, sy: rules.MinSkyBottomDistBetweenSystems, ly: rules.LyricsYMarginToBottomLine };
  let chord = 1;
  for (const sm of osmd.Sheet.SourceMeasures) {
    for (const c of sm.VerticalSourceStaffEntryContainers) {
      for (const se of c.StaffEntries) {
        if (!se) continue;
        const n = se.VoiceEntries.reduce((k, ve) => k + ve.Notes.filter((x) => !x.isRest()).length, 0);
        chord = Math.max(chord, n);
      }
    }
  }
  chord = Math.min(chord, 4);
  const nameFont = () => Math.max(10, 13 * osmd.zoom);
  function roomForNames() {
    const r = st.names && st.names !== 3 ? (chord * nameFont() * 1.1) / unit() + 0.8 : 0;
    rules.MinSkyBottomDistBetweenStaves = base.st + r;
    rules.MinSkyBottomDistBetweenSystems = base.sy + r;
    rules.LyricsYMarginToBottomLine = base.ly + r;
  }
  /* The lowest point of each staff line's notes and stems (or the bottom of the staff). */
  function lowestByLine() {
    const low = new Map();
    for (const row of osmd.GraphicSheet.MeasureList) {
      for (const gm of row || []) {
        const sl = gm?.ParentStaffLine;
        if (!sl) continue;
        let y = low.get(sl) ?? gm.PositionAndShape.AbsolutePosition.y + 4;
        for (const se of gm.staffEntries) {
          for (const gve of se.graphicalVoiceEntries) {
            if (gve.notes.every((gn) => gn.sourceNote.isRest())) continue;
            y = Math.max(y, gve.PositionAndShape.AbsolutePosition.y + gve.PositionAndShape.BorderBottom);
          }
        }
        low.set(sl, y);
      }
    }
    return low;
  }

  const unit = () => 10 * osmd.zoom;
  function origin() {
    const svg = sheet.querySelector('svg');
    if (!svg) return { x: 0, y: 0 };
    const a = svg.getBoundingClientRect();
    const b = stage.getBoundingClientRect();
    return { x: a.left - b.left, y: a.top - b.top };
  }

  function measureBoxes() {
    const u = unit();
    const o = origin();
    return osmd.GraphicSheet.MeasureList.map((row) => {
      let box = null;
      for (const gm of row || []) {
        if (!gm || !gm.ParentStaff?.isVisible?.()) continue;
        const p = gm.PositionAndShape;
        const r = { x: p.AbsolutePosition.x, y: p.AbsolutePosition.y + p.BorderTop, x2: p.AbsolutePosition.x + p.Size.width, y2: p.AbsolutePosition.y + p.BorderBottom };
        box = box ? { x: Math.min(box.x, r.x), y: Math.min(box.y, r.y), x2: Math.max(box.x2, r.x2), y2: Math.max(box.y2, r.y2) } : r;
      }
      return box && { x: o.x + box.x * u, y: o.y + box.y * u, w: (box.x2 - box.x) * u, h: (box.y2 - box.y) * u, gms: row };
    });
  }

  function drawLayer() {
    drawChips();
    if (noScore) return;
    layer.replaceChildren(ball);
    const boxes = measureBoxes();
    const sel = st.picking != null ? [st.picking, st.picking] : st.loop;
    if (sel) {
      const [i0, i1] = [Math.min(...sel), Math.max(...sel)];
      const lead = st.picking != null ? 0 : st.lead;
      const trim = st.picking != null ? 0 : st.trim;
      const marks = [];
      const paint = (b, x1, x2) => {
        const box = el('div', { class: `loopbox${st.picking != null ? ' picking' : ''}`, style: `left:${x1}px;top:${b.y - 6}px;width:${Math.max(4, x2 - x1)}px;height:${b.h + 12}px` });
        layer.append(box);
        marks.push({ b, x1, x2 });
      };
      if (lead > 0 && boxes[i0 - 1]) { const b = boxes[i0 - 1]; paint(b, xAtSrc(boxes, i0 - 1, smEnd(i0 - 1) - lead), b.x + b.w); }
      for (let i = i0; i <= i1; i++) {
        const b = boxes[i];
        if (b) paint(b, b.x, i === i1 && trim > 0 ? xAtSrc(boxes, i, smEnd(i) - trim) : b.x + b.w);
      }
      if (teach && st.picking == null && marks.length) {
        const first = marks[0];
        const last = marks[marks.length - 1];
        layer.append(handle('start', first.x1, first.b), handle('end', last.x2, last.b));
      }
    }
    if (st.names === 3) drawFingers(boxes);
    else if (st.names) drawNames(boxes);
    drawSectionMarks(boxes);
    loopBtn.classList.toggle('on', !!st.loop || st.picking != null);
    if (addSec) addSec.hidden = !(st.loop && st.section < 0);
  }

  /* Each section's name over where it starts (its pickup, when it has one). */
  function drawSectionMarks(boxes) {
    for (const [name, a, , l] of sections) {
      const i = indexOfBar(osmd, a);
      if (i == null || !name) continue;
      const before = l > 0 && boxes[i - 1];
      const b = before || boxes[i];
      if (b) layer.append(el('div', { class: 'secmark', style: `left:${before ? xAtSrc(boxes, i - 1, smEnd(i - 1) - l / TICKS) : b.x}px;top:${b.y - 30}px`, textContent: name }));
    }
  }

  /* ---------- the loop's ends, dragged to a note (studio) ---------- */

  const smStart = (i) => osmd.Sheet.SourceMeasures[i].AbsoluteTimestamp.RealValue;
  const smEnd = (i) => smStart(i) + osmd.Sheet.SourceMeasures[i].Duration.RealValue;
  const barOf = (i) => osmd.Sheet.SourceMeasures[i].MeasureNumber;

  /* Where a moment of bar i sits across the page: at its note, else the bar's end. */
  function xAtSrc(boxes, i, src) {
    const b = boxes[i];
    if (!b) return 0;
    if (src >= smEnd(i) - 1e-6) return b.x + b.w;
    if (src <= smStart(i) + 1e-6) return b.x;
    const u = unit();
    const o = origin();
    let x = b.x + b.w;
    let d = Infinity;
    for (const gm of b.gms) {
      if (!gm) continue;
      for (const se of gm.staffEntries) {
        const e = Math.abs(smStart(i) + se.sourceStaffEntry.Timestamp.RealValue - src);
        if (e < d - 1e-9) { d = e; x = o.x + se.PositionAndShape.AbsolutePosition.x * u - 0.6 * u; }
      }
    }
    return x;
  }

  let dragEnded = 0;
  function handle(which, x, b) {
    const hd = el('div', { class: `loophandle ${which}`, style: `left:${x}px;top:${b.y - 10}px;height:${b.h + 20}px`, 'aria-hidden': 'true' });
    hd.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      hd.setPointerCapture(e.pointerId);
      hd.classList.add('dragging');
      const sr = stage.getBoundingClientRect();
      const move = (m) => { hd.style.left = `${m.clientX - sr.left}px`; hd.style.top = `${m.clientY - sr.top - (b.h + 20) / 2}px`; };
      const up = (m) => {
        hd.removeEventListener('pointermove', move);
        hd.removeEventListener('pointerup', up);
        hd.removeEventListener('pointercancel', up);
        dragEnded = performance.now();
        const h = m.type === 'pointerup' ? hit(m, true) : null;
        if (h) moveLoopEnd(which, h);
        drawLayer();
      };
      hd.addEventListener('pointermove', move);
      hd.addEventListener('pointerup', up);
      hd.addEventListener('pointercancel', up);
    });
    return hd;
  }

  /* A start on a note partway through a bar is a pickup into the next bar; an end on a
     note stops just before it. */
  function moveLoopEnd(which, h) {
    let [i0, i1] = [Math.min(...st.loop), Math.max(...st.loop)];
    let { lead, trim } = st;
    const count = osmd.Sheet.SourceMeasures.length;
    if (which === 'start') {
      if (h.src <= smStart(h.m) + 1e-6 || h.m + 1 >= count) { i0 = h.m; lead = 0; }
      else if (h.src >= smEnd(h.m) - 1e-6) { i0 = h.m + 1; lead = 0; }
      else { i0 = h.m + 1; lead = smEnd(h.m) - h.src; }
    } else if (h.src >= smEnd(h.m) - 1e-6) { i1 = h.m; trim = 0; }
    else if (h.src <= smStart(h.m) + 1e-6) { i1 = Math.max(0, h.m - 1); trim = 0; }
    else { i1 = h.m; trim = smEnd(h.m) - h.src; }
    if (smStart(i0) - lead >= smEnd(i1) - trim - 1e-6) return;
    st.loop = [i0, i1];
    st.lead = lead;
    st.trim = trim;
    if (st.section >= 0) {
      const x = sections[st.section];
      sections[st.section] = [x[0], barOf(i0), barOf(i1), Math.round(lead * TICKS), Math.round(trim * TICKS)];
      fillMore();
    }
    restartIfPlaying(() => seekT(loopRange()[0]));
  }

  /* Fingerings Kyle types (they aren't in most files): above the top staff of a part,
     below the others, centred on the note. In the studio each is a box to type in,
     and dragging it moves it (kept as an offset in tenths of a staff space). */
  function drawFingers(boxes) {
    const u = unit();
    const o = origin();
    boxes.forEach((b, mi) => {
      if (!b) return;
      b.gms.forEach((gm, si) => {
        if (!gm || !gm.ParentStaff?.isVisible?.()) return;
        const below = gm.ParentStaff.ParentInstrument.Staves.indexOf(gm.ParentStaff) > 0;
        const y = o.y + (gm.PositionAndShape.AbsolutePosition.y + (below ? 5.2 : -2.6)) * u;
        for (const se of gm.staffEntries) {
          const heads = se.graphicalVoiceEntries.flatMap((g) => g.notes).filter((gn) => !gn.sourceNote.isRest());
          if (!heads.length) continue;
          const key = fingerKey(mi, si, se);
          const ps = heads[0].PositionAndShape;
          const cx = o.x + (ps.AbsolutePosition.x + ((ps.BorderLeft || 0) + (ps.BorderRight || 0)) / 2) * u;
          const size = Math.max(11, 14 * osmd.zoom);
          const [dx, dy] = st.fo[key] || [0, 0];
          const at = (ox, oy) => `left:${cx + ox * u / 10}px;top:${y + oy * u / 10}px;font-size:${size}px`;
          if (teach) {
            const box = el('input', { class: 'finger edit', value: st.fingers[key] || '', maxLength: 8, 'aria-label': 'Fingering', style: at(dx, dy) });
            box.addEventListener('click', (e) => e.stopPropagation());
            box.addEventListener('input', () => {
              const v = box.value.replace(/[^0-9a-zA-Z,\-/ ]/g, '').slice(0, 8);
              if (v !== box.value) box.value = v;
              if (v.trim()) st.fingers[key] = v.trim(); else delete st.fingers[key];
            });
            box.addEventListener('pointerdown', (e) => {
              const sx = e.clientX;
              const sy = e.clientY;
              let moved = false;
              let off = [dx, dy];
              const move = (m) => {
                if (!moved && Math.hypot(m.clientX - sx, m.clientY - sy) < 4) return;
                if (!moved) { moved = true; box.setPointerCapture(e.pointerId); box.classList.add('dragging'); }
                m.preventDefault();
                off = [dx + Math.round((m.clientX - sx) / u * 10), dy + Math.round((m.clientY - sy) / u * 10)].map((n) => Math.max(-60, Math.min(60, n)));
                box.style.cssText = at(...off);
              };
              const up = () => {
                box.removeEventListener('pointermove', move);
                box.removeEventListener('pointerup', up);
                box.removeEventListener('pointercancel', up);
                if (!moved) return;
                box.classList.remove('dragging');
                if (off[0] || off[1]) st.fo[key] = off; else delete st.fo[key];
                drawLayer();
              };
              box.addEventListener('pointermove', move);
              box.addEventListener('pointerup', up);
              box.addEventListener('pointercancel', up);
            });
            layer.append(box);
          } else if (st.fingers[key]) {
            layer.append(el('div', { class: 'finger', style: at(dx, dy), textContent: st.fingers[key] }));
          }
        }
      });
    });
  }

  function drawNames(boxes) {
    const u = unit();
    const o = origin();
    const low = lowestByLine();
    boxes.forEach((b, mi) => {
      if (!b) return;
      b.gms.forEach((gm, si) => {
        if (!gm || !gm.ParentStaff?.isVisible?.() || struck.has(si)) return;
        const fifths = keys[mi]?.[si] ?? 0;
        const y = o.y + (low.get(gm.ParentStaffLine) ?? gm.PositionAndShape.AbsolutePosition.y + 4) * u + 3;
        for (const se of gm.staffEntries) {
          const names = [];
          let x = null;
          for (const gve of se.graphicalVoiceEntries) {
            for (const gn of gve.notes) {
              const n = gn.sourceNote;
              if (n.isRest() || !n.Pitch || (n.NoteTie && n.NoteTie.StartNote !== n)) continue;
              if (x == null) x = gn.PositionAndShape.AbsolutePosition.x;
              const p = st.names === 1 ? (n.TransposedPitch || n.Pitch) : n.Pitch;
              const letter = Math.max(0, [0, 2, 4, 5, 7, 9, 11].indexOf(p.FundamentalNote));
              const alter = Math.round(p.AccidentalHalfTones || 0);
              names.push({ h: n.halfTone, s: st.names === 1 ? letterName(letter, alter) : solfege(letter, alter, fifths) });
            }
          }
          if (!names.length) continue;
          names.sort((a, c) => c.h - a.h);
          const uniq = [...new Set(names.map((nm) => nm.s))];
          layer.append(el('div', { class: 'nname', style: `left:${o.x + x * u + 5 * osmd.zoom}px;top:${y}px;font-size:${nameFont()}px`, textContent: uniq.join('\n') }));
        }
      });
    });
  }

  /* Sections and parts the student can choose. */
  function drawChips() {
    const kids = [];
    if (sections.length) {
      kids.push(el('button', { 'aria-pressed': String(st.section < 0 && !st.loop), onclick: () => pickSection(-1) }, '∞'));
      sections.forEach(([name], i) => kids.push(el('button', { 'aria-pressed': String(st.section === i), onclick: () => pickSection(i) }, name || String(i + 1))));
    }
    if (staves.length > 1 && !teach) {
      if (kids.length) kids.push(el('span', { class: 'gap' }));
      staves.forEach((s) => kids.push(el('button', { class: 'part', 'aria-pressed': String(!st.muted.has(s.id)), onclick: () => toggleMute(s.id) }, s.name)));
    }
    chips.replaceChildren(...kids);
    chips.hidden = !kids.length;
  }

  function pickSection(i) {
    st.section = i;
    st.lead = 0;
    st.trim = 0;
    if (i < 0) st.loop = null;
    else {
      const [, a, b, l, t] = sections[i];
      const ia = indexOfBar(osmd, a);
      const ib = indexOfBar(osmd, b);
      st.loop = ia == null || ib == null ? null : [ia, ib];
      if (st.loop) {
        st.lead = ia > 0 ? Math.min(l / TICKS, smEnd(ia - 1) - smStart(ia - 1)) : 0;
        st.trim = Math.min(t / TICKS, smEnd(ib) - smStart(ib));
      }
    }
    drawLayer();
    restartIfPlaying(() => seekT(loopRange()?.[0] ?? 0));
  }

  function toggleMute(id) {
    if (st.muted.has(id)) st.muted.delete(id);
    else if (st.muted.size < staves.length - 1 || teach) st.muted.add(id);
    if (buses[id]) buses[id].gain.setTargetAtTime(st.muted.has(id) ? 0 : 1, snd.now(), 0.02);
    drawChips();
    if (teach) fillMore();
  }

  /* ---------- cursor (or progress bar when listening) ---------- */

  let pos = 0;        // where we are, in whole notes along the played order
  let stepIdx = 0;    // the cursor's step

  function stepAtT(t) {
    let i = 0;
    while (i + 1 < tl.steps.length && tl.steps[i + 1].t <= t + 1e-9) i++;
    return i;
  }

  function drawProgress() {
    if (!listen) return;
    progress.firstChild.style.width = `${tl.end ? (pos / tl.end) * 100 : 0}%`;
    const ms = tl.measures.find((x) => x.t <= pos + 1e-9 && x.t + x.len > pos + 1e-9) || tl.measures[0];
    barOut.textContent = ms ? String(osmd.Sheet.SourceMeasures[ms.m].MeasureNumber) : '';
  }

  function moveCursorTo(i, force) {
    if (noScore) { drawProgress(); return; }
    if (!force && i === stepIdx) return;
    const c = osmd.cursor;
    if (force || i < stepIdx) { c.reset(); stepIdx = 0; }
    while (stepIdx < i && !c.Iterator.EndReached) { c.Iterator.moveToNext(); stepIdx++; }
    c.update();
    placeBall();
  }

  function seekT(t, force) {
    pos = Math.max(0, Math.min(t, tl.end));
    moveCursorTo(stepAtT(pos), force);
  }

  let followPaused = 0;
  scroller.addEventListener('wheel', () => { followPaused = performance.now(); }, { passive: true });
  scroller.addEventListener('touchmove', () => { followPaused = performance.now(); }, { passive: true });

  function placeBall() {
    const ce = osmd.cursor.cursorElement;
    if (!ce || ce.style.display === 'none') { ball.hidden = true; return; }
    const cr = ce.getBoundingClientRect();
    const sr = stage.getBoundingClientRect();
    ball.hidden = false;
    ball.style.left = `${cr.left - sr.left + cr.width / 2}px`;
    ball.style.top = `${cr.top - sr.top - 16}px`;
    ball.classList.remove('hop');
    void ball.offsetWidth;
    ball.classList.add('hop');
    if (performance.now() - followPaused < 2500) return;
    const vr = scroller.getBoundingClientRect();
    if (cr.top < vr.top + 30 || cr.bottom > vr.bottom - 20) {
      scroller.scrollTo({ top: scroller.scrollTop + (cr.top - vr.top) - vr.height * 0.25, behavior: 'smooth' });
    }
  }

  /* ---------- playback ---------- */

  let playing = false;
  let timer = null;
  let raf = 0;
  let anchors = [];   // { from: audio time it applies from, ctx: audio time of t0, t0 }
  let ni = 0;         // next note to schedule
  let ci = 0;         // next click to schedule
  let voices = [];
  const LOOK = 0.25;

  const loopRange = () => {
    if (!st.loop) return null;
    const [a, b] = [Math.min(...st.loop), Math.max(...st.loop)];
    const first = tl.measures.find((ms) => ms.m === a);
    if (!first) return null;
    const lastM = tl.measures.find((ms) => ms.m === b && ms.t >= first.t) || tl.measures[tl.measures.length - 1];
    const from = Math.max(0, first.t - st.lead);
    return [from, Math.max(from + 1e-3, lastM.t + lastM.len - st.trim)];
  };
  // Only a loop the teacher draws with the loop button repeats; a section, or the whole piece, plays once.
  const repeats = () => !!st.loop && st.section < 0;

  const sp = () => st.speed / 100;
  const whenOf = (a, t) => a.ctx + (secAt(tl, t) - secAt(tl, a.t0)) / sp();

  function posNow() {
    const n = snd.now();
    let a = anchors[0];
    for (const x of anchors) if (x.from <= n) a = x;
    if (!a || n < a.ctx) return a ? a.t0 : pos;
    return tAtSec(tl, secAt(tl, a.t0) + (n - a.ctx) * sp());
  }

  const clock = activeClock();   // practice time of this run of playing
  async function play(countIn = st.countIn) {
    if (playing || !tl.steps.length) return;
    playing = true;
    clock.start();
    // Give the piano a moment to arrive the first time.
    if (!piano) await Promise.race([pianoP, new Promise((r) => setTimeout(r, 2500))]);
    if (!playing) return;
    const range = loopRange();
    if (pos >= tl.end - 1e-6 || (range && (pos < range[0] - 1e-6 || pos >= range[1] - 1e-6))) pos = range ? range[0] : 0;
    playBtn.textContent = '⏸';
    playBtn.setAttribute('aria-label', 'Pause');
    let t0 = snd.now() + 0.12;
    if (countIn) {
      const ms = tl.measures.find((x) => x.t <= pos + 1e-9 && x.t + x.len > pos) || tl.measures[0];
      const full = ms.num / ms.den;
      const compound = ms.den === 8 && ms.num % 3 === 0 && ms.num > 3;
      const beat = compound ? 3 / 8 : 1 / ms.den;
      const beatSec = beat * 240 / segAt(tl, pos).bpm / sp();
      const n = Math.round(full / beat);
      for (let k = 0; k < n; k++) snd.click(t0 + k * beatSec, k === 0);
      t0 += n * beatSec;
    }
    anchors = [{ from: 0, ctx: t0, t0: pos }];
    ni = tl.notes.findIndex((e) => e.t >= pos - 1e-9);
    if (ni < 0) ni = tl.notes.length;
    ci = tl.clicks.findIndex((e) => e.t >= pos - 1e-9);
    if (ci < 0) ci = tl.clicks.length;
    schedule();
    timer = setInterval(schedule, 40);
    raf = requestAnimationFrame(frame);
  }

  function schedule() {
    if (!clock.tick()) { pause(); return; }
    const horizon = snd.now() + LOOK;
    for (;;) {
      const a = anchors[anchors.length - 1];
      const range = loopRange();
      const stopAt = range ? range[1] : tl.end;
      const nextNote = tl.notes[ni];
      const nextClick = st.click ? tl.clicks[ci] : null;
      const nextT = Math.min(nextNote ? nextNote.t : Infinity, nextClick ? nextClick.t : Infinity);
      if (nextT >= stopAt - 1e-9 || nextT === Infinity) {
        const endWhen = whenOf(a, stopAt);
        if (!range || !repeats() || endWhen > horizon) return;
        // Wrap the loop: the next lap starts where this one ends.
        anchors.push({ from: endWhen, ctx: endWhen, t0: range[0] });
        if (anchors.length > 4) anchors.shift();
        ni = tl.notes.findIndex((e) => e.t >= range[0] - 1e-9);
        ci = tl.clicks.findIndex((e) => e.t >= range[0] - 1e-9);
        if (ni < 0) ni = tl.notes.length;
        if (ci < 0) ci = tl.clicks.length;
        continue;
      }
      const when = whenOf(a, nextT);
      if (when > horizon) return;
      if (nextNote && nextNote.t === nextT) {
        const d = secAt(tl, Math.min(nextNote.t + nextNote.dur, tl.end)) - secAt(tl, nextNote.t);
        const len = Math.max(0.08, d / sp() - 0.02);
        voices.push({ when, end: when + len, midi: nextNote.hit ? null : nextNote.midi + st.transpose, staff: nextNote.staff, stop: sound(nextNote, Math.max(when, snd.now()), len, { vol: 0.22, dest: busFor(nextNote.staff) }) });
        ni++;
      } else {
        snd.click(Math.max(when, snd.now()), nextClick.accent);
        ci++;
      }
      if (voices.length > 400) voices = voices.slice(-200);
    }
  }

  function frame() {
    if (!playing) return;
    const t = posNow();
    const range = loopRange();
    if (!repeats() && t >= (range ? range[1] : tl.end) - 1e-6) {
      pause();
      seekT(range ? range[0] : 0);
      if (!range && onFinish) onFinish();
      return;
    }
    pos = t;
    moveCursorTo(stepAtT(t));
    if (kbd) {
      const n = snd.now();
      const lit = new Map();
      for (const v of voices) if (v.midi !== null && v.when <= n && v.end > n && !st.muted.has(v.staff)) lit.set(v.midi, litClass(v.staff));
      kbd.light(lit);
    }
    raf = requestAnimationFrame(frame);
  }

  function pause() {
    if (!playing) return;
    pos = anchors.length ? Math.min(posNow(), tl.end) : pos;
    playing = false;
    const secs = clock.stop();
    if (onPlaying) onPlaying(secs);
    clearInterval(timer);
    cancelAnimationFrame(raf);
    voices.forEach((v) => v.stop());
    voices = [];
    if (kbd) kbd.light(new Map());
    playBtn.textContent = '▶';
    playBtn.setAttribute('aria-label', 'Play');
  }

  function restartIfPlaying(fn) {
    const was = playing;
    pause();
    fn();
    if (was) play(false);
  }

  function setSpeed(v) {
    v = Math.max(lo, Math.min(hi, Math.round(v / 5) * 5));
    restartIfPlaying(() => { st.speed = v; });
    if (speedIn) speedIn.value = v;
    speedOut.textContent = `♩ ${Math.round(startBpm * v / 100)}`;
    speedOut.title = `${v}%`;
    speedOut.dataset.pct = `${v}%`;
  }

  /* ---------- tapping the music ---------- */

  function hit(ev, ends = false) {
    const sr = stage.getBoundingClientRect();
    const x = ev.clientX - sr.left;
    const y = ev.clientY - sr.top;
    const boxes = measureBoxes();
    let best = -1;
    let bestD = Infinity;
    boxes.forEach((b, i) => {
      if (!b) return;
      const dx = x < b.x ? b.x - x : x > b.x + b.w ? x - b.x - b.w : 0;
      const dy = y < b.y - 20 ? b.y - 20 - y : y > b.y + b.h + 20 ? y - b.y - b.h - 20 : 0;
      const d = dx + dy * 3;
      if (d < bestD) { bestD = d; best = i; }
    });
    if (best < 0 || bestD > 60) return null;
    // The nearest beat in that bar.
    const u = unit();
    const o = origin();
    let src = null;
    let dBest = Infinity;
    for (const gm of boxes[best].gms) {
      if (!gm) continue;
      for (const se of gm.staffEntries) {
        const sx = o.x + se.PositionAndShape.AbsolutePosition.x * u;
        const d = Math.abs(sx - x);
        if (d < dBest) { dBest = d; src = gm.parentSourceMeasure.AbsoluteTimestamp.RealValue + se.sourceStaffEntry.Timestamp.RealValue; }
      }
    }
    // Dragging a loop's end: the barlines count too.
    if (ends) {
      const b = boxes[best];
      if (Math.abs(b.x - x) < dBest) { dBest = Math.abs(b.x - x); src = smStart(best); }
      if (Math.abs(b.x + b.w - x) < dBest) src = smEnd(best);
    }
    return { m: best, src };
  }

  stage.addEventListener('click', (ev) => {
    if (performance.now() - dragEnded < 400) return;
    const h = hit(ev);
    if (!h) return;
    if (st.picking != null) {
      st.loop = [st.picking, h.m].sort((a, b) => a - b);
      st.lead = 0;
      st.trim = 0;
      st.picking = null;
      st.section = -1;
      drawLayer();
      restartIfPlaying(() => seekT(loopRange()[0]));
      return;
    }
    if (loopBtn.classList.contains('arming')) {
      loopBtn.classList.remove('arming');
      st.picking = h.m;
      drawLayer();
      return;
    }
    const i = tl.steps.findIndex((s) => s.m === h.m && s.src >= h.src - 1e-9);
    if (i < 0) return;
    const range = loopRange();
    if (range && (tl.steps[i].t < range[0] || tl.steps[i].t >= range[1])) { st.loop = null; st.section = -1; drawLayer(); }
    restartIfPlaying(() => {
      seekT(tl.steps[i].t);
      if (!playing) {
        const n = snd.now() + 0.02;
        tl.steps[i].notes.forEach((e) => {
          if (st.muted.has(e.staff)) return;
          sound(e, n, 0.5, { vol: 0.2 });
          if (!e.hit) kbd?.flash(e.midi + st.transpose, litClass(e.staff), 500);
        });
      }
    });
  });

  function toggleLoop() {
    if (st.loop || st.picking != null || loopBtn.classList.contains('arming')) {
      st.loop = null;
      st.picking = null;
      st.section = -1;
      loopBtn.classList.remove('arming');
      drawLayer();
      return;
    }
    loopBtn.classList.add('arming');
  }

  /* ---------- the settings panel (studio only) ---------- */

  function seg(label, options, value, set) {
    return el('div', { class: 'prow' }, el('span', {}, label), el('div', { class: 'seg' }, options.map((o, i) =>
      el('button', { 'aria-pressed': String(value() === i), onclick: () => { set(i); fillMore(); } }, o))));
  }
  function stepper(label, show, change) {
    return el('div', { class: 'prow' }, el('span', {}, label), el('div', { class: 'seg' },
      el('button', { onclick: () => { change(-1); fillMore(); } }, '−'),
      el('output', { textContent: show() }),
      el('button', { onclick: () => { change(1); fillMore(); } }, '+')));
  }

  /* Sections: a name (a letter or anything) and the first and last bar. */
  function sectionEditor() {
    const nums = osmd.Sheet.SourceMeasures.map((m) => m.MeasureNumber);
    const first = Math.min(...nums);
    const last = Math.max(...nums);
    const bar = (x, j) => el('input', { type: 'number', min: first, max: last, value: x[j], class: 'barnum', 'aria-label': j === 1 ? 'First bar' : 'Last bar',
      onchange: (e) => {
        x[j] = Math.max(first, Math.min(last, Math.round(+e.target.value) || x[j]));
        if (x[1] > x[2]) [x[1], x[2]] = [x[2], x[1]];
        st.section = -1; st.loop = null; drawLayer(); fillMore();
      } });
    return el('div', { class: 'secs' },
      el('div', { class: 'prow' }, el('span', {}, 'Sections'), el('button', { class: 'small', onclick: () => {
        const used = new Set(sections.map((x) => x[0]));
        let n = 0;
        while (n < 26 && used.has(String.fromCharCode(65 + n))) n++;
        const from = sections.length ? Math.min(last, Math.max(...sections.map((x) => x[2])) + 1) : first;
        const range = st.loop ? st.loop.map((i) => osmd.Sheet.SourceMeasures[i].MeasureNumber) : [from, last];
        sections.push([String.fromCharCode(65 + (n % 26)), Math.min(...range), Math.max(...range), st.loop ? Math.round(st.lead * TICKS) : 0, st.loop ? Math.round(st.trim * TICKS) : 0]);
        drawLayer(); fillMore();
        more.querySelector('.secs .prow:last-child input')?.focus();
      } }, '＋')),
      sections.map((x, i) => el('div', { class: 'prow' },
        el('input', { value: x[0], maxLength: 30, 'aria-label': 'Section name', oninput: (e) => { x[0] = e.target.value; drawLayer(); } }),
        bar(x, 1), el('span', { class: 'bars' }, '–'), bar(x, 2),
        el('button', { 'aria-label': 'Remove section', onclick: () => { sections.splice(i, 1); st.section = -1; st.loop = null; drawLayer(); fillMore(); } }, '×'))));
  }

  function fillMore() {
    if (!teach) return;
    more.replaceChildren(...[
      seg('Click', ['Off', 'On'], () => +st.click, (i) => restartIfPlaying(() => { st.click = !!i; })),
      seg('Count in', ['Off', 'On'], () => +st.countIn, (i) => { st.countIn = !!i; }),
      seg('Names', ['Off', 'ABC', 'Do re mi', 'Fingers'], () => st.names, (i) => { const room = !st.names !== !i || st.names === 3 || i === 3; st.names = i; if (room) render(); else drawLayer(); }),
      seg('Colours', ['Off', 'On'], () => +st.colors, (i) => { st.colors = !!i; restartIfPlaying(render); }),
      stepper('Transpose', () => (st.transpose > 0 ? `+${st.transpose}` : String(st.transpose)), (d) => {
        st.transpose = Math.max(-12, Math.min(12, st.transpose + d));
        restartIfPlaying(render);
      }),
      sectionEditor(),
      staves.length > 1 ? el('div', { class: 'parts' }, staves.map((s) => el('div', { class: 'prow' },
        el('span', { textContent: s.name }),
        el('div', { class: 'seg' },
          el('button', { 'aria-label': 'Sound', 'aria-pressed': String(!st.muted.has(s.id)), onclick: () => toggleMute(s.id) }, st.muted.has(s.id) ? '🔇' : '🔊'),
          el('button', { 'aria-label': 'Show', 'aria-pressed': String(!st.hidden.has(s.id)), onclick: () => {
            if (st.hidden.has(s.id)) st.hidden.delete(s.id);
            else if (st.hidden.size < staves.length - 1) st.hidden.add(s.id);
            restartIfPlaying(render);
            fillMore();
          } }, '👁'))))) : null,
    ].filter(Boolean));
  }

  /* The settings the student starts with (sections, speed range and the
     rest are edited beside the piece in the studio). */
  function currentSetup() {
    const out = { ...setup };
    for (const k of ['s', 'k', 'n', 'c', 'x', 'ci', 'm', 'h', 'f', 'fo', 'sec', 'iso']) delete out[k];
    if (st.speed !== 100) out.s = st.speed;
    if (st.transpose) out.k = st.transpose;
    if (st.names) out.n = st.names;
    if (st.colors) out.c = 1;
    if (st.click) out.x = 1;
    if (st.countIn) out.ci = 1;
    if (st.muted.size) out.m = [...st.muted];
    if (st.hidden.size) out.h = [...st.hidden];
    if (Object.keys(st.fingers).length) out.f = { ...st.fingers };
    const fo = Object.entries(st.fo).filter(([k]) => st.fingers[k]);
    if (fo.length) out.fo = Object.fromEntries(fo);
    const sec = sections.filter((x) => x[0].trim());
    if (sec.length) out.sec = sec.map(([n, a, b, l, t]) => (l || t ? [n.trim(), a, b, l, t] : [n.trim(), a, b]));
    return out;
  }

  /* ---------- open and close ---------- */

  function onKey(ev) {
    if (ev.key === ' ' && !/INPUT|TEXTAREA|BUTTON/.test(ev.target.tagName)) { ev.preventDefault(); if (playing) pause(); else play(); }
    if (ev.key === 'Escape') close();
  }
  document.addEventListener('keydown', onKey);
  const touch = () => clock.touch();
  root.addEventListener('pointerdown', touch);
  document.addEventListener('keydown', touch);
  const onHide = () => { if (document.hidden) pause(); };
  document.addEventListener('visibilitychange', onHide);

  let lastW = 0;
  let resizeTimer = null;
  const ro = new ResizeObserver(() => {
    const w = scroller.clientWidth;
    if (Math.abs(w - lastW) < 4) return;
    lastW = w;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => restartIfPlaying(render), 150);
  });

  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    pause();
    ro.disconnect();
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('keydown', touch);
    document.removeEventListener('visibilitychange', onHide);
    Object.values(buses).forEach((b) => b && b.disconnect());
    root.remove();
    document.body.classList.remove('playing-piece');
    if (onClose) onClose(currentSetup());
  }

  setSpeed(st.speed);
  fillMore();
  makeKeys();
  lastW = scroller.clientWidth;
  render();
  drawLayer();
  if (!noScore) ro.observe(scroller);
  return { close, play, pause, bars: () => osmd.Sheet.SourceMeasures.map((sm) => sm.MeasureNumber) };
}
