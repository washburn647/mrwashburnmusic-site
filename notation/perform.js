/* What a tune sounds like: when each note starts, how long and how loud it is, with the repeats
   taken and the marks played, every line of music and the chords together. Pure, like tune.js. */
import { Q, lastUsed, midi, isRest, keyAlter, keyAt, timeAt, pace, before, starts, moments, evOf, count, phase, beatOf, compound, group, drumAt, chordOn, into, unpitched } from './tune.js';
import { order } from './form.js';
import { staves } from './staves.js';
import { flows, STRUM } from './sounds.js';
import { strums, strummer, strummedIn, strumAt, hands } from './backing.js';
import { together } from './round.js';
import { easing, eased, paceIn } from './easing.js';

const LOUD = { ppp: 0.33, pp: 0.45, p: 0.6, mp: 0.8, mf: 1, f: 1.3, ff: 1.6, fff: 1.9, fp: 0.6, sfp: 0.6 };
const SWELL = 1.4;                          // how much a hairpin changes when no dynamic says
const STRONG = { accent: 1.3, 'strong-accent': 1.45 };
/* How much louder the note with one of these begins than what comes after it; and those that are soft at once. */
const STRUCK = { sf: 1.4, sfz: 1.4, fz: 1.4, fp: 1.3 / 0.6, sfp: 1.5 / 0.6 }, DROPS = 0.15;

/* How loud a line is, as written: (t, in ticks from the tune's start) → 1 as usual. A dynamic holds
   till the next, and a hairpin goes to the one that follows it. */
function loudness(tune, v) {
  const list = tune.measures.flatMap((M) => evOf(M, v)), turns = [{ t: 0, end: 1, from: 1, to: 1 }];
  let now = 1, t = 0;
  for (let i = 0; i < list.length;) {
    const { dyn, hair } = list[i], start = t;
    if (LOUD[dyn]) now = LOUD[dyn];
    if (LOUD[dyn] && !hair) turns.push({ t, end: t + 1, from: now, to: now });
    if (!hair) { t += list[i++].len; continue; }
    do t += list[i++].len; while (list[i]?.hair === hair && !LOUD[list[i].dyn]);
    const to = LOUD[list[i]?.dyn] || (hair === '<' ? now * SWELL : now / SWELL);
    turns.push({ t: start, end: t, from: now, to });
    now = to;
  }
  return (at) => { const x = turns.findLast((y) => y.t <= at + 0.01); return x.from + (x.to - x.from) * Math.min(1, (at - x.t) / (x.end - x.t)); };
}
/* Every line's. One with no dynamics of its own goes by the line above it, if they're one
   instrument's: a staff's second voice, or a piano's other hand. */
function balance(tune) {
  const out = [];
  for (let v = 0; v < count(tune); v++) {
    const own = tune.measures.some((M) => evOf(M, v).some((e) => e.dyn || e.hair)), what = v && tune.lines[v - 1];
    out.push(own || !(what.voice || what.brace) ? loudness(tune, v) : out[v - 1]);
  }
  return out;
}

/* An ornament's quick notes on a pitch in a key, in ticks: [{ midi, dur }], the last held for the rest of
   it. On a drum (key null) they're all the same. */
function ornament(key, x, mark, dur) {
  const by = (k) => midi(k && key !== null ? { n: x.n + k, a: keyAlter(key, x.n + k) } : x);
  const q = Math.min(6, dur / 6), way = mark.startsWith('inverted') ? -1 : 1;
  if (mark.endsWith('mordent')) return [[0, q], [-way, q], [0, dur - 2 * q]].map(([k, d]) => ({ midi: by(k), dur: d }));
  if (mark.endsWith('turn')) return [[way, q], [0, q], [-way, q], [0, dur - 3 * q]].map(([k, d]) => ({ midi: by(k), dur: d }));
  const n = Math.max(3, Math.floor(dur / q / 2) * 2 - 1);                 // back on the note itself at the end
  return Array.from({ length: n }, (_, k) => ({ midi: by(k % 2), dur: k < n - 1 ? q : dur - (n - 1) * q }));
}

const SCOOP = 8;                             // a slide up into a note, in ticks
/* How much of its length a short note sounds for. */
const SHORT = { staccato: 0.5, staccatissimo: 0.3, 'detached-legato': 0.8 };
/* In seconds: from one note of a rolled chord to the next, from one stroke of a roll to the next, and a breath. */
const ROLL = 0.045, SHAKE = 1 / 13, BREATH = 0.3;
/* How loud a note in parentheses is; how long a strum that's muted is, in seconds; and what claps or says one with no pitch. */
const GHOST = 0.5, THUD = 0.045, claps = (e) => (e.ly?.some(Boolean) ? 'claves' : 'clap');
/** What plays a note on line v when that isn't who plays its staff, for the note by itself: { by (its sound), and for a strum
    what strumAt() says }, or null. On a staff of strums that's what a rest's place would have, too. */
export function playedBy(tune, v, { m, i }) {
  const { sound } = staves(tune).findLast((s) => s.v <= v), by = strummer(tune, sound), ev = evOf(tune.measures[m], v), all = sound === STRUM;
  const hand = hands(tune, m, v, by, all)[i] || (all && strumAt(tune, by, m, starts({ ev })[i]));
  return hand ? { by, ...hand } : unpitched(ev[i]) && sound !== 'clap' ? { by: claps(ev[i]) } : null;
}
/* How long a slide takes at the end of a note, in ticks: quicker to somewhere near. */
const glide = (long, by) => Math.min(long / 2, 10 + 2 * Math.abs(by));
/* The notes a piano goes through on its way from one to another: those of the key, or else the one next to where it's going. */
function between(key, a, b) {
  const up = Math.sign(midi(b) - midi(a)), out = [];
  for (let n = a.n + up; (b.n - n) * up > 0; n += up) out.push(midi({ n, a: keyAlter(key, n) }));
  const some = out.filter((x) => (x - midi(a)) * up > 0 && (midi(b) - x) * up > 0);
  return some.length || Math.abs(midi(b) - midi(a)) < 2 ? some : [midi(b) - up];
}

/** How much of a beat its first eighth takes, by the tune's swing: straight, a little, or a lot. */
export const SWING = [1 / 2, 3 / 5, 2 / 3];
/* Where a measure's times fall as it's played: ticks → ticks at the tune's first tempo, from 0 at its
   start. Eighths swing, if the tune does, but not in a triplet (from a to b), and its fermatas are
   held, for everyone, who all wait a beat after a caesura: ends() is when something stops, before that.
   list: each line's events; ease: where it slows down or speeds up in it (easing.js). */
const HELD = 0.75;
function timing(tune, m, list, ease) {
  const ph = phase(tune, m), first = timeAt(tune, m)[1] > 4 ? 1 / 2 : SWING[tune.swing || 0], rate = pace(tune) / pace(tune, m), held = [], waits = new Set();
  const swung = (t) => { const beat = Math.floor(t / Q), f = t / Q - beat; return Q * (beat + (f < 0.5 ? 2 * f * first : 2 * f * (1 - first) + 2 * first - 1)); };
  for (const ev of list) {
    let t = 0;
    for (const e of ev) { if (e.marks?.includes('fermata')) held.push([t, t + e.len]); t += e.len; if (e.marks?.includes('caesura')) waits.add(t); }
  }
  held.sort((x, y) => x[0] - y[0]);
  /* t can be a little off where a triplet's notes fall between ticks. */
  const at = (t, a, b, still) => {
    let more = 0, to = 0;
    for (const [x, y] of held) { more += Math.max(0, Math.min(t, y) - Math.max(x, to)); to = Math.max(to, y); }
    const from = swung(ph + a), wait = [...waits].filter((x) => x < t + still).length;
    return rate * (eased(ease, from + (a === b ? 0 : (swung(ph + b) - from) * (t - a) / (b - a)) - swung(ph)) + HELD * more + Q * wait);
  };
  return Object.assign((t, a = t, b = t) => at(t, a, b, 1), { ends: (t, a = t, b = t) => at(t, a, b, -1) });
}
/** A tune with nothing in it that players stop, wait or slow down for: only as long as it's written. */
export function steady(tune) {
  const out = structuredClone(tune);
  for (const M of out.measures) if (M.texts) M.texts = M.texts.filter((x) => !paceIn(x.text));
  for (const M of out.measures) for (const e of [M.ev, ...(M.lines || [])].flat()) if (e.marks) e.marks = e.marks.filter((x) => x !== 'fermata' && x !== 'caesura');
  return out;
}

/** What a metronome clicks in a measure: the beat, or in 5/8 and the like each eighth. */
export const pulse = (tune, m) => (timeAt(tune, m)[1] > 4 && !compound(tune, m) ? Q / 2 : beatOf(tune, m));

const run = (a, b) => Array.from({ length: b - a + 1 }, (_, k) => a + k);
/* The measures from a to b as they're played the first time from one to the other, without any that aren't
   between them (a D.C. on the way); from is the one to begin with. all: the tune's, as they're played. */
function within(all, [a, b], from) {
  const start = all.indexOf(a), end = all.indexOf(b, start), list = start < 0 || end < 0 ? run(a, b) : all.slice(start, end + 1).filter((m) => m >= a && m <= b);
  return list.slice(Math.max(0, list.indexOf(from)));
}

/** What to play: { notes: [{ t, dur, gate, vol, midi, m, i, v }], steps: [{ t, m, at (ticks into the
    measure) }], chords: [{ t, name }], beats: [{ t, strong }], length }, in quarter notes (as long as
    the tune's first tempo has them) from the start of measure `from`, to the last one that has any
    music; or just the stretch only: [a, b] of one line (tune is that line then), once, without the
    chords; or no further than the measures bars, [first, last]. from and bars can be places in the music, too, { m, at },
    as lines of words begin and end (songsheet.js): bars is [first, the place that's gone back from, where the line of
    music stops if that's sooner]. Tied notes are one; gate is how much
    of its length a note sounds for, and vol how loud it is (1 as usual). One that slides has bend, [[t from its start, by
    how many half steps]], and one that's slid or slurred into is soft, not struck again; but on a piano and the like, a
    slide is a run of quick notes. One that gets louder or softer while it's held has swell, [[t from its start, how many
    times as loud as it began]]. The chords' notes have late,
    how many seconds after t they are, instead of a line; and an open hi-hat's has ring, how long till
    the hi-hat's played again. One that isn't played by who plays its staff has by, the sound (sounds.js): a clap, or a
    strum's strings, which are late too, and dead when they're muted. All of it's a round, if the tune is (round.js). */
export function performance(tune, from = 0, only = null, bars = null) {
  if (typeof from === 'object') return tune.round && !bars ? performance(tune, from.m) : some(tune, from, bars || []);
  if (!tune.round || only || bars) return once(tune, from, only, bars);
  // Nothing's held in one, or the voices would part.
  const even = steady(tune);
  return together(even, once(even), once(even, 0, null, null, true), from);
}
/* From one place in a tune to another. What's held from before it isn't there, and what's still going at the end is cut off. */
function some(tune, from, [, to, stop]) {
  const all = once(tune, from.m, null, to && [from.m, Math.max(from.m, to.m - (to.at ? 0 : 1))]), near = 1e-6;
  const time = ({ m, at }) => (all.steps.find((x) => x.m === m && x.at >= at - near) || all.played.find((x) => x.m > m))?.t ?? all.length;
  const a = time(from), b = to ? time(to) : all.length, c = stop ? time(stop) : b, cut = (list, till = b) => list.filter((x) => x.t > a - near && x.t < till - near).map((x) => ({ ...x, t: Math.max(0, x.t - a), ...(x.dur ? { dur: Math.min(x.dur, till - x.t) } : {}) }));
  const [sung, others] = [all.notes.filter((x) => x.v !== undefined), all.notes.filter((x) => x.v === undefined)], on = all.chords.findLast((x) => x.t <= a + near);
  return { notes: [...cut(sung, c), ...cut(others)].sort((x, y) => x.t - y.t), steps: cut(all.steps, c), chords: [...(on ? [{ ...on, t: 0 }] : []), ...cut(all.chords).filter((x) => x.t > near)], beats: cut(all.beats), length: b - a };
}
/* The tune by itself; played: when each of its measures starts, [{ m, t }]. more: there's more after it, so the
   last chord isn't left to ring. */
function once(tune, from = 0, only = null, bars = null, more = false) {
  const whole = tune.whole || tune, first = tune.v || 0, all = order(whole).filter((m) => m <= lastUsed(whole)), loud = balance(whole), eases = easing(whole), notes = [], steps = [], chords = [], beats = [], played = [];
  const lines = only ? [first] : Array.from({ length: count(whole) }, (_, v) => v), begins = [], parts = staves(whole), staffAt = (v) => parts.findLast((s) => s.v <= v), written = strummedIn(whole);
  whole.measures.reduce((t, M, m) => { begins[m] = t; return t + M.ev.reduce((s, e) => s + e.len, 0); }, 0);
  const secs = (s) => s * pace(whole) / 60, began = new Map();       // began: how loud each that's held started
  let t = 0, held = new Map(), joined = new Map(), was = -1;     // by line: what's held from the note before, and which pitches of this one it slides or slurs into
  const list = only ? run(only[0].m, only[1].m) : bars ? within(all, bars, from) : all.slice(Math.max(0, all.indexOf(from)));
  for (const [nth, m] of list.entries()) {
    if (m !== was + 1) { held = new Map(); joined = new Map(); }       // a tie doesn't follow a repeat back
    was = m;
    played.push({ m, t: t / Q });
    const M = whole.measures[m], when = timing(whole, m, lines.map((v) => evOf(M, v)), eases[m]), times = new Map(), size = M.ev.reduce((s, e) => s + e.len, 0);
    // Only what's selected: from where that starts, to where it ends.
    let a = 0, b = size;
    if (only) {
      const ev = evOf(M, first), s = starts({ ev });
      if (m === only[0].m) a = s[only[0].i];
      if (m === only[1].m) b = s[only[1].i] + ev[only[1].i].len;
    }
    for (const v of lines) {
      let by = null;                       // what plays this one, when it isn't who plays the staff
      const sound = (at, dur, gate, vol, key, i) => notes.push({ t: at / Q, dur: dur / Q, gate, vol, midi: key, m, i, v, ...(by && { by }) }) && notes.at(-1);
      const ev = evOf(M, v), on = starts({ ev }), real = [...moments({ ev }), size], { rhythm, struck, sound: is } = staffAt(v), flow = flows(is);
      const guitar = strummer(whole, is), hand = hands(whole, m, v, guitar, is === STRUM);
      /* The end of a note (h, of pitch x) slides on to y, the next one; on a piano and the like, through the notes between. */
      const slideOn = (h, x, y, i) => {
        const by = midi(y) - h.midi, len = glide(h.dur * Q, by) / Q, end = h.t + h.dur;
        if (flow) { (h.bend ||= []).push([h.dur - len, 0], [h.dur, by]); return; }
        const run = between(keyAt(whole, m), x, y);
        if (run.length) h.dur -= len;
        run.forEach((key, n) => sound((end - len * (1 - n / run.length)) * Q, len / run.length * Q, 1, h.vol * 0.8, key, i));
      };
      /* It's slid up into: from its grace note, or from a whole step under it. */
      const slideIn = (h, grace, long) => {
        if (grace) { grace.bend = [[grace.dur / 3, 0], [grace.dur, h.midi - grace.midi]]; h.soft = true; } else h.bend = [[0, -2], [Math.min(SCOOP, long / 3) / Q, 0]];
      };
      ev.forEach((e, i) => {
        const tied = held.get(v) || new Map(), start = on[i];
        if (only && (before({ m, i }, only[0]) || before(only[1], { m, i }))) return;
        const [x, y] = group({ ev }, i) || [], even = e.tup ? [on[x], on[y] + ev[y].len] : [];
        const begin = when(real[i], ...even), end = (e.tie ? when : when.ends)(real[i + 1], ...even);
        if (!times.has(start)) times.set(start, begin);
        const at = t + begin - when(a), long = end - begin, now = new Map();
        const next = only && !before({ m, i }, only[1]) ? null : ev[i + 1] || (list[nth + 1] === m + 1 ? evOf(whole.measures[m + 1], v)[0] : null);
        const onto = (e.slide || e.slur) && !struck ? into(e, next) : [], soft = joined.get(v) || [], scoop = !struck && e.marks?.includes('scoop');
        const has = (k) => !!e.marks?.includes(k), short = Object.keys(SHORT).find(has), breath = has('breath-mark') && Math.min(secs(BREATH), long / 3) / Q;
        const gate = (h) => (breath ? 1 - breath / h.dur : e.slide && onto.length ? 1 : SHORT[short] || (e.slur ? 1 : 0.96));
        // How loud: at a time in it, and as it's struck.
        const loudAt = (x) => loud[v](begins[m] + x), hit = STRUCK[e.dyn] || 1, vol = loudAt(start) * hit * (e.marks || []).reduce((x, k) => x * (STRONG[k] || 1), has('parens') ? GHOST : 1);
        const roll = has('arpeggiate') && Math.min(secs(ROLL), long / 2 / e.p.length), strokes = Number(e.marks?.find((k) => k.startsWith('tremolo'))?.at(-1)) || 0;
        by = hand[i] ? guitar : unpitched(e) && is !== 'clap' ? claps(e) : null;
        if (hand[i]) {
          const { keys, vol: each, apart, dead } = hand[i], slow = has('arpeggiate') ? ROLL : apart;
          const strum = (at, dur, list, vol) => list.map((key, k) => Object.assign(sound(at, dur, dead ? Math.min(1, secs(THUD) / dur) : SHORT[short] || 1, vol * each, key, i), { late: k * slow }, dead && { dead }));
          // One that's tied rings on; and a roll goes down and up as fast as it says.
          const many = strokes && Math.max(2, Math.round(long / Math.max(strokes > 2 ? 0 : Q / 2 ** strokes / Math.max(1, Q / e.d), secs(SHAKE))));
          if (many) for (let j = 0; j < many; j++) strum(at + j * long / many, long / many, j % 2 ? [...keys].reverse() : keys, j ? 0.85 * vol : vol);
          else if (tied.size) for (const h of tied.values()) h.dur += long / Q;
          held.set(v, !e.tie || many ? now : tied.size ? tied : new Map(strum(at, long, keys, vol).map((h) => [h.midi, h])));
          if (!e.tie && !many && !tied.size) strum(at, long, keys, vol);
          joined.set(v, []);
          return;
        }
        // Grace notes take their time from the note they lead to.
        const graces = isRest(e) ? [] : e.grace?.map(midi) || (scoop && !flow ? [midi(e.p.at(-1)) - 1] : []), quick = Math.min(6, long / 2 / graces.length), lead = graces.length && quick * graces.length;
        const grace = graces.map((key, k) => sound(at + k * quick, quick, 1, vol * 0.85, key, i)).at(-1);
        const turn = e.marks?.find((k) => /^trill|mordent$|turn$/.test(k));
        // A rhythm is tapped once, however many notes are there; and so's a clap.
        (rhythm || by ? e.p.slice(-1) : e.p).forEach((x, k, p) => {
          const from = at + lead + k * roll, all = at + long - from;
          let h = tied.get(midi(x));
          if (strokes) {
            // As fast as it says, an eighth being half as long as a quarter would be; and three are as fast as hands go.
            const each = strokes > 2 ? 0 : pace(whole) / pace(whole, m) * Q / 2 ** strokes / Math.max(1, Q / e.d), many = Math.max(2, Math.round(all / Math.max(each, secs(SHAKE))));
            for (let j = 0; j < many; j++) h = sound(from + j * all / many, all / many, 1, j ? 0.85 * loudAt(start + e.len * j / many) : vol, midi(x), i);
          } else if (h) h.dur += long / Q; else if (turn && k === p.length - 1) {
            let on = from;
            for (const y of ornament(struck ? null : keyAt(whole, m), x, turn, all)) { h = sound(on, y.dur, 1, vol, y.midi, i); on += y.dur; }
          } else {
            h = sound(from, all, 1, vol, midi(x), i);
            if (soft.includes(k)) h.soft = true;
            if (scoop && flow && k === p.length - 1) slideIn(h, grace, long);
          }
          if (!strokes && !(turn && h.t > from / Q)) h.gate = gate(h);
          if (!began.has(h)) began.set(h, loudAt(start) * hit);
          // One that's bowed, blown or sung gets louder and softer as it goes.
          if (flow === 'held' && !strokes && (e.hair || LOUD[e.dyn] && hit > 1)) {
            const since = Math.max(0, h.dur - long / Q), as = (y) => y / began.get(h), list = h.swell ||= [[0, 1]];
            if (since) list.push([since, list.at(-1)[1]]);
            if (LOUD[e.dyn] && hit > 1) list.push([since + Math.min(secs(DROPS) / Q, h.dur / 3), as(loudAt(start))]);
            list.push([h.dur, as(loudAt(start + e.len - 0.02))]);
          }
          if (e.tie) now.set(midi(x), h);
          const to = e.slide && onto.find(([j]) => j === k);
          if (to) slideOn(h, x, next.p[to[1]], i);
        });
        held.set(v, now);
        joined.set(v, flow ? onto.map(([, k]) => k) : []);
      });
    }
    for (const [at, played] of [...times].sort((x, y) => x[0] - y[0])) steps.push({ t: (t + played - when(a)) / Q, m, at });
    if (!only) {
      const is = chordOn(whole, m);
      for (const c of [...(is ? [{ t: 0, name: is }] : []), ...M.chords.filter((x) => x.t)]) chords.push({ t: (t + when(c.t)) / Q, name: c.name });
      const sung = nth === list.length - 1 && !bars && !more ? M.ev.findLastIndex((e) => !isRest(e)) : -1;
      for (const { t: at, len, midi: key, vol, late } of written.has(m) ? [] : strums(whole, m, sung < 0 ? null : starts(M)[sung])) notes.push({ t: (t + when(at)) / Q, dur: (when.ends(at + len) - when(at)) / Q, gate: 1, vol, midi: key, m, late });
    }
    const beat = pulse(whole, m), ph = phase(whole, m);
    for (let k = Math.ceil((ph + a) / beat) * beat; k < ph + b; k += beat) beats.push({ t: (t + when(k - ph) - when(a)) / Q, strong: k === 0 });
    t += when(b) - when(a);
  }
  notes.sort((x, y) => x.t - y.t);
  const hats = notes.map((x) => { const on = x.v !== undefined && staffAt(x.v); return on && on.sound === 'drums' && /hat/.test(drumAt(x.midi)?.file) && { x, on, open: /open/.test(drumAt(x.midi).file) }; }).filter(Boolean);
  hats.forEach(({ x, on, open }, k) => { const next = open && hats.slice(k + 1).find((y) => y.on === on && y.x.t > x.t); if (next) x.ring = next.x.t - x.t; });
  return { notes, steps, chords, beats, played, length: t / Q };
}
