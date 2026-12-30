/* The Tune widget (widgets.js, kind 'tune'): a tune from Notation Station that plays in Present, with its
   settings. It keeps { piece (the tune's id), name, tune (a copy, for the sub view, a device without
   his tunes, or offline), set }. set has only what's different from the tune itself:
     speed (1 as written), again (loop), quicker (faster each time), click, count (a measure of clicks first);
     key (as tune.js has it), swing (0 to 2), low and high (parts to add: accompany.js);
     chords (whether they're played), by (who plays them), style and twice (how, and in double time: backing.js);
     sounds, levels and off, by whose they are: a staff's (staffKey) or 'chords'.
   The settings box in the editor and the player along the bottom in Present are the same controls; what's
   changed in Present is for then only. Notation Station does the playing (notation/play.js). */

import { play as playTune, wake } from '/notation/play.js';
import { transpose, tonic, lastUsed, barName, timeAt } from '/notation/tune.js';
import { staves, setSound, keyless } from '/notation/staves.js';
import { LEVEL } from '/notation/sounds.js';
import { PLAYERS, playerOf, STYLES, styleOf } from '/notation/backing.js';
import { accompany, PARTS } from '/notation/accompany.js';
import { harmonize, PART } from '/notation/harmony.js';
import { sounds, controls } from '/notation/mix.js';
import { h, choices } from '/notation/parts.js';

const LOW = ['bass', 'bordun', 'broken'], HIGH = ['above', 'below'];
const CHORDS = 'chords';
const hasChords = (tune) => tune.measures.some((M) => M.chords.length);

/* The staves there are to turn on and off, a piano's two as one: [{ v, key, name, … }]. */
function parts(tune) {
  const list = staves(tune).filter((s) => !s.brace), bare = list.filter((s) => !s.name).length, seen = new Map();
  return list.map((s) => {
    const n = (seen.get(s.name) || 0) + 1;
    seen.set(s.name, n);
    return { ...s, key: s.name + '|' + n, name: s.name || (bare > 1 ? 'Staff ' + n : 'Tune') };
  });
}

/* How loud everyone is. */
function level(it, tune, set) {
  const at = (key, usual) => (set.off?.includes(key) ? 0 : set.levels?.[key] ?? usual);
  const own = new Map(parts(tune).map((p) => [p.key, p.level]));
  for (const p of parts(it)) setSound(it, p.v, { level: at(p.key, own.get(p.key) ?? LEVEL) });
  it.chordsLevel = playsChords(tune, set) ? at(CHORDS, tune.chordsLevel ?? LEVEL) : 0;
}
const playsChords = (tune, set) => set.chords ?? (hasChords(tune) && playerOf(tune) !== 'none');

/** The tune as it's set to be played. */
export function arrange(tune, set) {
  const it = structuredClone(tune);
  if (set.key !== undefined && !keyless(it)) transpose(it, set.key);
  if (playsChords(tune, set) && !hasChords(it)) harmonize(it);
  for (const what of [set.low, set.high]) if (what && PARTS[what] && !keyless(it)) accompany(it, 0, what);
  const by = set.by || (playerOf(it) === 'none' ? 'guitar' : playerOf(it));
  if (by === 'guitar') delete it.chordsBy; else it.chordsBy = by;
  const style = set.style || styleOf(it);
  if (style === 'boom') delete it.chordsStyle; else it.chordsStyle = style;
  if (set.twice ?? it.chordsTwice) it.chordsTwice = true; else delete it.chordsTwice;
  if (set.swing) it.swing = set.swing; else if (set.swing === 0) delete it.swing;
  for (const p of parts(it)) if (set.sounds?.[p.key]) setSound(it, p.v, { sound: set.sounds[p.key] });
  level(it, tune, set);
  return it;
}

const button = (says, title, act, cls = '') => h('button', { type: 'button', class: 'wg-dbtn ' + cls, title, 'aria-label': title, onclick: act }, says);
const loud = (v) => 1.6 * v * v;           // the slider's middle is about half as loud

/** Its controls: { top, more, chips (their rows), playing(), start(), stop(), set(), paint }. from: its settings
    to begin with; volume: 0 to 1. */
function player(tune, from, volume) {
  const set = structuredClone(from || {}), last = lastUsed(tune), state = { a: null, b: null };
  let it = arrange(tune, set), now = null, turn = 0, at = 0, waiting = false;

  /* Keeps a setting, or lets go of it when it's the usual. */
  const keep = (key, value, usual) => { if (value === usual) delete set[key]; else set[key] = value; };
  const keepIn = (box, key, value) => { set[box] = { ...set[box], [key]: value }; };

  async function start(m = at, count = false) {
    stop();
    wake();
    const mine = ++turn, low = state.a ?? 0, high = state.b ?? last, held = state.a !== null || state.b !== null;
    at = held ? Math.min(high, Math.max(low, m)) : Math.min(last, m);
    waiting = true;
    paint();
    const made = await playTune(it, at, { ...(held && { bars: [low, high] }), speed: how.speed, again: how.again, lap: how.lap, click: how.click, count, volume: loud(volume),
      at: (x) => { if (mine === turn && !x.voice && !x.over && x.m !== at) { at = x.m; paint(); } },
      done: () => { if (mine === turn) { now = null; at = low; paint(); } } });
    if (mine !== turn) { made.stop(); return; }
    waiting = false;
    now = made;
    paint();
  }
  function stop() { turn++; waiting = false; now?.stop(); now = null; paint(); }
  const playing = () => !!now || waiting;
  /* The notes are different: it goes on with them from this measure. */
  function again() { it = arrange(tune, set); if (playing()) start(); fill(); }
  function louder() { level(it, tune, set); now?.mix(); }

  const ctl = controls((x) => {
    if (x.speed) keep('speed', x.speed, 1);
    for (const k of ['again', 'quicker', 'click', 'count']) if (k in x) keep(k, x[k], false);
    now?.set(x);
  }, Object.fromEntries(['speed', 'again', 'quicker', 'click', 'count'].filter((k) => k in set).map((k) => [k, set[k]])));
  const { how } = ctl;

  // The first row: play, where it is, and looping some of it.
  const go = button('▶', 'Play', () => (playing() ? stop() : start(at, how.count)), 'wg-dplay');
  const back = button('⏮', 'Back to the start', () => { at = state.a ?? 0; if (playing()) start(); else paint(); });
  const where = h('span', { class: 'wg-dtime' });
  const seek = h('input', { type: 'range', class: 'wg-dseek', min: 0, max: Math.max(1, last), step: 1, value: 0, 'aria-label': 'Measure',
    onchange: () => { at = Math.min(last, Number(seek.value)); if (playing()) start(); else paint(); }, oninput: () => { where.textContent = barName(tune, Math.min(last, Number(seek.value))); } });
  const end = (k, says, title) => button(says, title, () => {
    state[k] = state[k] === null ? at : null;
    if (state.a !== null && state.b !== null && state.a > state.b) [state.a, state.b] = [state.b, state.a];
    if (state[k] !== null && !how.again) ctl.loop.click();
    if (playing()) start(); else paint();
  });
  const A = end('a', 'A', 'Loop from this measure'), B = end('b', 'B', 'Loop to this measure');
  const top = h('div', { class: 'wg-drow' }, go, back, where, seek, A, B, h('span', { class: 'wg-tset' }, ctl.loop), h('span', { class: 'wg-tset' }, ctl.rate));

  // What's under ⚙.
  const pick = (label, list, on, act) => h('label', {}, label, h('select', { 'aria-label': label, onchange: (e) => { act(e.target.value); again(); } }, choices(list, on)));
  const taken = new Set(staves(tune).map((s) => s.name)), pitched = !keyless(tune);
  const extra = (list, names) => (pitched && !names.some((n) => taken.has(n)) ? [['', 'None'], ...list.map((k) => [k, PARTS[k]])] : null);
  const low = extra(LOW, [PART.bass, PART.bordun]), high = extra(HIGH, [PART.harmony]);
  const keys = pitched ? [0, 7, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5].filter((k) => k === tune.key || transpose(structuredClone(tune), k)) : [];
  if (pitched && !keys.includes(tune.key)) keys.unshift(tune.key);
  const double = button('Double time', 'Chords in double time', () => { const on = !(set.twice ?? !!tune.chordsTwice); keep('twice', on, !!tune.chordsTwice); double.setAttribute('aria-pressed', String(on)); again(); });
  double.setAttribute('aria-pressed', String(set.twice ?? !!tune.chordsTwice));
  const more = h('div', { class: 'wg-drow wg-tset wg-tmore' },
    (pitched || hasChords(tune)) && [pick('Chords', Object.entries(STYLES), set.style || styleOf(tune), (v) => keep('style', v, styleOf(tune))), double],
    pitched && pick('Key', keys.map((k) => [k, tonic(k, tune.mode)]), set.key ?? tune.key, (v) => keep('key', Number(v), tune.key)),
    low && pick('Bass', low, set.low || '', (v) => keep('low', v, '')),
    high && pick('Harmony', high, set.high || '', (v) => keep('high', v, '')),
    tune.measures.some((M, m) => timeAt(tune, m)[1] <= 4) && pick('Eighths', [[0, 'Even'], [1, 'A little swing'], [2, 'Swing']], set.swing ?? tune.swing ?? 0, (v) => keep('swing', Number(v), tune.swing || 0)),
    ctl.quicker, ctl.clicks);

  // Who's playing: each on or off, on what, and how loud.
  const chips = h('div', { class: 'wg-dlayers' });
  function chip(key, name, on, options, value, flip, sound) {
    const b = button(name, name, () => { flip(!on); }, 'wg-dlname');
    b.setAttribute('aria-pressed', String(on));
    return h('div', { class: 'wg-dlayer' + (on ? ' on' : '') }, b,
      h('select', { 'aria-label': name + ': instrument', onchange: (e) => { sound(e.target.value); again(); } }, options),
      h('input', { type: 'range', class: 'wg-dlevel', min: 0, max: 100, step: 5, value, 'aria-label': name + ': level', oninput: (e) => { keepIn('levels', key, Number(e.target.value)); louder(); } }));
  }
  function fill() {
    const off = (key) => !!set.off?.includes(key);
    const flip = (key) => (on) => { const rest = (set.off || []).filter((k) => k !== key); if (!on) rest.push(key); if (rest.length) set.off = rest; else delete set.off; louder(); fill(); };
    const own = new Map(parts(tune).map((p) => [p.key, p.level]));
    chips.replaceChildren(...parts(it).map((p) => chip(p.key, p.name, !off(p.key), sounds(p.sound, p.kit), set.levels?.[p.key] ?? own.get(p.key) ?? LEVEL, flip(p.key), (v) => keepIn('sounds', p.key, v))));
    if (!hasChords(tune) && !pitched) return;
    const on = playsChords(tune, set);
    chips.append(chip(CHORDS, 'Chords', on, choices(Object.entries(PLAYERS).map(([k, x]) => [k, x.name]), playerOf(it)), set.levels?.[CHORDS] ?? tune.chordsLevel ?? LEVEL,
      (want) => { keep('chords', want, hasChords(tune) && playerOf(tune) !== 'none'); if (hasChords(it)) { louder(); fill(); } else again(); }, (v) => { set.by = v; }));
  }

  function paint() {
    go.textContent = waiting ? '…' : now ? '■' : '▶';
    go.title = playing() ? 'Stop' : 'Play';
    go.setAttribute('aria-label', go.title);
    where.textContent = barName(tune, at);
    seek.value = String(at);
    for (const [b, k] of [[A, 'a'], [B, 'b']]) b.classList.toggle('on', state[k] !== null);
    const share = (m) => m / Math.max(1, last) * 100 + '%';
    seek.style.setProperty('--a', share(state.a ?? 0));
    seek.style.setProperty('--b', share(state.b ?? last));
    seek.classList.toggle('looping', how.again);
  }
  // Space and the arrows are Present's again after a press.
  for (const row of [top, more, chips]) {
    row.addEventListener('click', (e) => e.target.closest('button')?.blur());
    row.addEventListener('change', (e) => e.target.blur());
  }
  fill();
  paint();
  return { top, more, chips, playing, start: () => start(at, how.count), stop, paint, settings: () => structuredClone(set),
    volume: (v) => { volume = v; now?.set({ volume: loud(v) }); } };
}

/** The player along the bottom in Present, playing: { node, paint, mixer: { playing, dispose() } } as widgets.js has a
    recording's. vol: its volume slider, in its label; hide(): ✕; paint(): how it is may have changed. */
export function dock(el, tune, { vol, hide }) {
  const slider = vol.querySelector('input'), p = player(tune, el.set, Number(slider.value));
  slider.addEventListener('input', () => p.volume(Number(slider.value)));
  p.more.hidden = true;
  const gear = button('⚙', 'More', () => { p.more.hidden = !p.more.hidden; gear.classList.toggle('on', !p.more.hidden); gear.blur(); });
  p.top.append(gear, button('✕', 'Hide (keeps playing)', hide, 'wg-dhide'));
  const node = h('div', { class: 'wg-dock' }, p.top, p.more, h('div', { class: 'wg-drow' }, h('span', { class: 'wg-dtitle' }, tune.title || el.name || ''), p.chips, vol));
  for (const t of ['click', 'touchstart', 'touchend', 'pointerdown']) node.addEventListener(t, (e) => e.stopPropagation(), { passive: t !== 'click' });
  p.start();
  return { node, paint: () => {}, mixer: { get playing() { return p.playing(); }, dispose: p.stop } };
}

/** In the editor: which tune a Tune widget plays, and how. The slide's song's come first: { mine, rest }
    (pieces.js). Resolves to what the widget keeps, or null when backed out. */
export function setUpTune(el, { mine, rest }) {
  return new Promise((resolve) => {
    // The one it has stays, even if it isn't here now.
    const all = [...mine, ...rest], here = el.piece && !all.some((r) => r.id === el.piece) ? [{ id: el.piece, tune: el.tune }] : [];
    const list = [...here, ...all], name = (r) => [r.id, r.tune.title || 'Untitled'];
    const which = h('select', { class: 'wg-names-title', 'aria-label': 'Tune', onchange: () => show({}) },
      list.length ? choices(mine.length && rest.length ? [...here.map(name), [mine[0].song.name, mine.map(name)], ['All', rest.map(name)]] : list.map(name), el.piece || list[0].id) : h('option', { value: '' }, 'No tunes yet'));
    const body = h('div', { class: 'wg-tune-set' }), chosen = () => list.find((r) => r.id === which.value);
    let p = null;
    const show = (set) => { p?.stop(); const r = chosen(); if (!r) return; p = player(r.tune, set, 0.8); body.replaceChildren(p.top, p.more, p.chips); };
    const done = (ok) => {
      p?.stop();
      box.remove();
      const r = chosen(), set = p?.settings();
      resolve(ok && r ? { piece: r.id, name: r.tune.title || 'Untitled', tune: structuredClone(r.tune), ...(Object.keys(set).length && { set }) } : null);
    };
    const box = h('div', { class: 'wg-names', onkeydown: (e) => { e.stopPropagation(); if (e.key === 'Escape') done(false); } },
      h('div', { class: 'wg-names-box wg-dialog wg-tune-box', role: 'dialog', 'aria-label': 'Tune' }, which, body,
        h('div', { class: 'wg-names-row' }, h('span', { class: 'spacer' }),
          h('button', { class: 'btn quiet', onclick: () => done(false) }, 'Cancel'), h('button', { class: 'btn', disabled: !list.length, onclick: () => done(true) }, 'Done'))));
    which.disabled = !list.length;
    (document.fullscreenElement || document.body).append(box);
    show(el.set || {});
    which.focus();
  });
}
