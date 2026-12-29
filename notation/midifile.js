/* A MIDI file as a tune, and a tune as a MIDI file (smf.js has the bytes). A file only says when each key goes down and comes up,
   so how that's written is worked out: where each note is meant to be and how long (dictation.js), which hand it's for, what's held while
   something else moves, and the key, when the file doesn't say. Pure, like tune.js. */
import { Q, CLEFS, valueOf, midi, spell, keyAlter, pace, timeAt, keyAt, modeAt, full, cap, ownTime, beatOf, drumAt } from './tune.js';
import { beatsOf, settleOn, asWritten, lastBy } from './dictation.js';
import { performance as perform, steady, SWING } from './perform.js';
import { easing, eased } from './easing.js';
import { staves, staffOf } from './staves.js';
import { tuneFrom, takeDrums } from './read.js';
import { SOUNDS, HITS, LEVEL, STRUM, BODY, soundFrom, soundCalled, soundName as nameOf } from './sounds.js';
import { PLAYERS, playerOf } from './backing.js';
import { readMidi, writeMidi, saying } from './smf.js';

const DRUMS = 9;                             // the channel that's drums
const MOST_BARS = 2000;                      // as many measures as a link can have (link.js)
const same = (a, b) => String(a) === String(b);
const median = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
const furthest = (list, of) => list.reduce((so, x) => Math.max(so, of(x)), 0);
/* Names that say nothing of what's in a track. */
const PLAIN = /^((midi|track|staff|part|channel|inst(rument)?|untitled|new|conductor|control|tempo|master|score|seq(uence)?|voice|chan)\b[\s\d]*(track|out|midi|name)?[\s\d]*|[\s\d]*)$/i, plain = (name) => PLAIN.test(name.replace(/[^\p{L}\d]+/gu, ' ').trim());

/* ---- When, and in which measure ---- */

/* The measures from the one a first note is in up to a time: [{ t, len, size (a whole one's length), time }]. */
function barsOf(times, first, end) {
  // One beat in a measure, on and on, is from a program that doesn't know how many there are.
  const out = [], said = times.filter(({ time: [n, d] }) => n > 0 && n * 4 * Q / d >= 12 && d <= 32).map((x, k, all) => (x.time[0] === 1 && (all[k + 1]?.t ?? end) - x.t > 4 * Q ? { ...x, time: [4, 4] } : x));
  let time = [4, 4], k = 0;
  for (let t = 0; t < end && out.length < MOST_BARS;) {
    while (said[k]?.t <= t + 1) ({ time } = said[k++]);
    const size = time[0] * 4 * Q / time[1], len = Math.min(size, Math.round((said[k]?.t ?? Infinity) - t));
    if (t <= first + 3) out.length = 0;
    out.push({ t, len, size, time });
    t += len;
  }
  return out;
}

/* How much of a beat its first eighth takes (one of SWING), going by the beats with something inside them: what's there would be even if they swung,
   or it's even already. Whole triplets say nothing either way. */
function swingOf(times, beats, exact) {
  const late = [], near = (x, y) => Math.abs(x - y) < 0.02;
  let even = 0, k = 0;
  for (const b of beats) {
    const on = [];
    for (; times[k] < b.t + b.size - 1; k++) { const f = (times[k] - b.t) / 48; if (f > (on.at(-1) ?? 0) + (exact ? 0.02 : 0.07)) on.push(f); }
    if (b.beat !== 48 || !b.whole || !on.length) continue;
    const part = exact ? SWING.slice(1).find((p) => on.every((x) => [p / 2, p, (1 + p) / 2].some((y) => near(x, y))) && !near(on.at(-1), p / 2)) : on.length === 1 && on[0] > 0.57 && on[0] < 0.72 && on[0];
    if (part) { if (!(on.length === 2 && near(on[0], 1 / 3) && near(on[1], 2 / 3))) late.push(part); } else if (exact ? on.some((x) => [0.25, 0.5, 0.75].some((y) => near(x, y))) : on.some((x) => x > 0.4 && x < 0.85)) even++;
  }
  return late.length > (exact ? 3 : 7) && late.length > 8 * even ? (median(late) > 0.635 ? 2 : 1) : 0;
}

/* Was it played to the file's own beat? Then there are places in a beat its notes gather at, and with no click to play to they're just as likely anywhere. */
const kept = (times) => times.length < 16 || [12, 16, 24].some((by) => Math.hypot(...[Math.cos, Math.sin].map((f) => times.reduce((sum, t) => sum + f(2 * Math.PI * t / by), 0))) > 0.3 * times.length);

/* The key that has the most of the notes, when none's said, or only C, which some programs always say. */
function keyOf(notes, said) {
  const much = new Array(12).fill(0);
  for (const { key, t, end } of notes) much[key % 12] += Math.min(96, end - t) + 6;
  const all = much.reduce((a, b) => a + b, 0), out = (key) => much.reduce((sum, x, pc) => sum + ([0, 1, 2, 3, 4, 5, 6].some((n) => (([0, 2, 4, 5, 7, 9, 11][n] + keyAlter(key, n)) + 12) % 12 === pc) ? 0 : x), 0);
  const best = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6].reduce((a, b) => (out(b) < out(a) - 0.02 * all ? b : a));
  if (said && (said.key || said.mode === 'minor' || out(0) - out(best) < 0.04 * all)) return said;
  // It ends on its own first note, or in minor on the one that's a third under it.
  const last = furthest(notes, (x) => x.t), low = Math.min(...notes.filter((x) => x.t > last - 1).map((x) => x.key)), home = ((best * 7) % 12 + 12) % 12;
  return { key: best, mode: low % 12 === (home + 9) % 12 ? 'minor' : 'major' };
}

/* ---- What's written for a part ---- */

/* One to four very quick notes just before a longer one are its grace notes, when they're too quick to be written, or take the beat from it.
   Any others are just quick. */
function takeGraces(groups) {
  const off = (t, by = 12) => Math.abs(t - by * Math.round(t / by));
  for (let k = groups.length - 1; k > 0; k--) {
    const main = groups[k];
    let from = k;
    while (from > 0 && groups[from].t - groups[from - 1].t < 6.6) from--;
    const quick = groups.slice(from, k), [first] = quick, gaps = quick.map((g, j) => (quick[j + 1] || main).t - g.t);
    if (!first || quick.length > 4 || !main.notes.some((x) => x.end - x.t >= 12) || quick.some((g) => g.notes.some((x) => x.end > main.t + 1.5))) continue;
    if (gaps.some((x) => x > 4.5) && off(first.t) > off(main.t) - 2 && Math.min(off(first.t, 6), off(first.t, 8)) < 0.7) continue;
    main.grace = quick.flatMap((g) => g.notes);
    if (off(first.t) < off(main.t)) main.t = first.t;
    groups.splice(from, k - from);
    k = from;
  }
}
/* Beats in eighths, except those in three, for notes that are just where they're written: each has its own sixteenths, or three in the time of two. */
function inParts(beats, times) {
  let k = 0;
  return beats.flatMap((b) => {
    const inside = [];
    for (; times[k] < b.t + b.size - 1; k++) if (times[k] > b.t + 1) inside.push(times[k] - b.t);
    const three = b.beat === 48 && b.whole && inside.length > 0 && inside.every((x) => Math.abs(x - 16 * Math.round(x / 16)) < 1.5);
    return three || b.size % 24 ? [b] : Array.from({ length: b.size / 24 }, (_, j) => ({ ...b, t: b.t + 24 * j, size: 24, at: b.at + 24 * j, whole: false }));
  });
}

/* A part's notes in groups that start together, each where it's meant to be: [{ at, t, notes, grace? }], in order. */
function settled(notes, beats, exact, tick) {
  const near = exact ? 1.5 : 45 / tick, groups = [];
  for (const x of notes) {
    const last = groups.at(-1), there = last && x.t - last.t < near && last.notes.find((y) => y.key === x.key);
    if (there) there.end = Math.max(there.end, x.end); else if (last && x.t - last.t < near) last.notes.push(x); else groups.push({ t: x.t, notes: [x] });
  }
  if (exact) takeGraces(groups);
  const times = groups.map((g) => Math.max(0, g.t));
  const ways = exact ? [settleOn(times, inParts(beats, times), { fine: true, threes: true, finest: true }, 0.8)]
    : [[false, false], [true, false], [false, true], [true, true]].map(([fine, threes]) => { const way = settleOn(times, beats, { fine, threes }, Math.hypot(26 / tick, 2)); return { ...way, cost: way.cost + 3 * fine + 3 * threes }; });
  const { at } = ways.reduce((a, b) => (b.cost < a.cost ? b : a)), out = [];
  groups.forEach((g, k) => { if (out.at(-1)?.at === at[k]) out.at(-1).notes.push(...g.notes); else out.push({ ...g, at: at[k] }); });
  return out;
}

/* How long each note is, as it's written: of the places it could end, the likeliest, going by how long it sounds, how much of a note is usually
   held, and where a rest could start. grain: how finely the file says when. */
function measured(groups, beats, exact, struck, grain) {
  const beatAt = (t) => beats[lastBy(beats, t)];
  // Beats in three, and eighths in three.
  const threes = new Map();
  for (const { at } of groups) { const b = beatAt(at), t = at - b.t; if (t % 6 === 0) continue; if (b.beat === 48 && t % 16 === 0 && !threes.has(b.t)) threes.set(b.t, 16); else if (t % 16 || threes.get(b.t) !== 16) { threes.delete(b.t); threes.set(b.t + 24 * Math.floor(t / 24), 8); } }
  // Programs let go of a note a little before the next, by as much every time: with few to go by, by whatever leaves them all a length there is. Fingers do
  // when they like, and a little after it too.
  const long = (x) => x.end - x.t, near = (x) => Math.abs(x - 12 * Math.max(1, Math.round(x / 12)));
  const off = (part) => groups.reduce((sum, { notes }) => sum + notes.reduce((so, x) => so + Math.min(near(long(x) / part), near(2 * long(x)) + 0.3), 0), 0);
  const parts = groups.slice(0, -1).flatMap((g, k) => g.notes.map((x) => long(x) / (groups[k + 1].t - g.t))), most = parts.filter((x) => x > 0.6 && x < 1.15), few = most.length < 4;
  const gate = !few ? median(most) : exact ? [1, 0.99, 0.98, 0.97, 0.96, 0.95, 0.9].reduce((a, b) => (off(b) < off(a) - 1e-6 ? b : a)) : 1;
  const spread = Math.min(0.15, Math.max(exact ? 0.01 : 0.08, few ? 0 : 1.5 * median(most.map((x) => Math.abs(Math.log(x / gate)))))), loose = !exact || spread > 0.05 || gate > 1.005;
  // A drum's hits are often all as long, whatever comes after: that says nothing.
  const hit = median(groups.flatMap((g) => g.notes.map(long))), apart = groups.slice(0, -1).filter((g, k) => groups[k + 1].t - g.t > 1.9 * hit);
  const vague = struck && (loose || (apart.length > 2 && apart.filter((g) => Math.abs(long(g.notes[0]) - hit) < 1.5).length > 0.6 * apart.length));
  const blur = exact ? 0.15 + 0.7 * grain : 1.5, wide = Math.max(spread, 0.12);
  /* How unlikely it is that a note so long was held for that: { cost, short (it's a staccato one) }. */
  function heldFor(sounds, len) {
    const miss = (part, by) => Math.log(sounds / len / part) ** 2 / 2 / (by ** 2 + (blur / sounds) ** 2), cost = Math.min(miss(gate, spread), 3 + miss(gate, wide)), short = exact && !struck ? 4.5 + miss(0.5, spread) : Infinity;
    return short < cost ? { cost: short, short: true } : { cost };
  }
  /* Where a note ends, by when the next one starts: { to, short }. */
  function endOf(at, sounds, next) {
    let best = { to: Math.min(next, at + 48), cost: Infinity };
    for (let k = lastBy(beats, at); k < beats.length && beats[k].t < Math.min(next, at + 3 * sounds + 48); k++) {
      const b = beats[k], end = b.t + b.size;
      for (let t = b.t; t < end;) {
        t = Math.min(end, t + (threes.get(b.t) === 16 ? 16 : threes.get(b.t + 24 * Math.floor((t - b.t) / 24)) || (exact ? 12 : 24)));
        if (t <= at) continue;
        // A rest starts best with a measure, then with a beat, then with half of one.
        const to = Math.min(t, next), rest = to === next ? 0 : (to === end ? (beats[k + 1]?.m === b.m ? 1.5 : 0.5) : (to - b.t) % 24 ? 6 : 3.5) + (next - to < 24 ? 2 : 0);
        const { cost, short } = heldFor(sounds, to - at);
        if (cost + rest < best.cost) best = { to, short, cost: cost + rest };
        if (to === next) break;
      }
    }
    return best;
  }
  groups.forEach((g, k) => {
    // Fingers let go a little after the next note too, so there it's only held when it goes on through some of that one.
    const next = groups[k + 1]?.at ?? Infinity, sounds = groups[k + 1]?.t ?? Infinity, on = loose ? Math.max(8, Math.min(24, ((groups[k + 2]?.t ?? Infinity) - sounds) / 2)) : 1.5;
    let short = most.length > parts.length / 2;
    for (const x of g.notes) {
      // What's struck is over by the end of the beat, unless its length means something.
      if (vague) { const b = beatAt(g.at); x.to = Math.min(next, b.t + b.size); continue; }
      // Only one that's still going when the next one starts goes on past that.
      const past = x.end > sounds + on, end = endOf(g.at, long(x), past ? Infinity : next);
      x.to = !past ? end.to : struck ? next : Math.max(next, end.to);
      short &&= end.short;
    }
    // One that's let go of halfway is a short one, unless that's how they all are.
    if (short) g.marks = ['staccato'];
  });
  return Object.assign(groups, { loose });
}

/* A staff's notes as one line of music, or as two where something's held while something else moves: each [{ at, end, notes, … }]. When how long they are
   is only roughly known, one that's held now and then isn't another line. */
function linesOf(groups, loose) {
  const held = groups.filter(({ notes }, k) => notes.some((x) => x.to > groups[k + 1]?.at));
  if (loose && held.length < groups.length / 10) groups.forEach(({ notes }, k) => { for (const x of notes) x.to = Math.min(x.to, groups[k + 1]?.at ?? Infinity); });
  const lines = [[], []], high = ({ notes }) => notes.reduce((sum, x) => sum + x.key, 0) / notes.length, last = (v) => lines[v].at(-1), free = (v, t) => !last(v) || last(v).end <= t;
  const put = (v, one) => { if (!free(v, one.at)) last(v).end = one.at; lines[v].push(one); };
  /* One that's held goes to the other line, if there was nothing in that. */
  const swap = (from, to) => { const held = last(from); if (!free(to, held.at)) return false; lines[from].pop(); lines[to].push(held); return true; };
  groups.forEach(({ notes, ...g }, k) => {
    const next = groups[k + 1]?.at ?? Infinity, long = Math.max(...notes.map((x) => x.to)), chord = (some, more) => ({ ...more, t: g.t, at: g.at, end: Math.max(...some.map((x) => x.to)), notes: some });
    // Those that go on past what's next, or of those the ones that go on the longest, by themselves.
    const some = notes.some((x) => x.to <= next) ? next : long - 1, held = notes.filter((x) => x.to > some), rest = notes.filter((x) => x.to <= some);
    if (long > next && held.length && rest.length) {
      const [a, b] = [chord(held), chord(rest)].sort((x, y) => high(y) - high(x));
      put(0, { ...g, ...a });
      put(1, b);
      return;
    }
    const one = chord(notes, g), up = high(one), [a, b] = [free(0, g.at), free(1, g.at)];
    if (!a && b) { if (up < high(last(0))) put(1, one); else { swap(0, 1); put(0, one); } }
    else if (a && !b) { if (up < high(last(1)) && swap(1, 0)) put(1, one); else put(0, one); }
    else put(a || Math.abs(up - high(last(0))) <= Math.abs(up - high(last(1))) ? 0 : 1, one);
  });
  return lines.filter((x) => x.length);
}

/* A pianist's two hands, from what they play together: [right, left], groups each, or one when one hand could play it all. */
function handsOf(groups) {
  const keys = groups.flatMap((g) => g.notes.map((x) => x.key)), low = keys.filter((x) => x < 60).length / keys.length;
  let going = [];
  const far = groups.filter(({ at, notes }) => { going = [...going.filter((x) => x.to > at), ...notes]; const all = going.map((x) => x.key); return Math.max(...all) - Math.min(...all) > 14; }).length;
  if (far < groups.length / 8 || low < 0.08 || low > 0.92) return [groups];
  const at = [Math.max(67, median(keys.filter((x) => x >= 60))), Math.min(53, median(keys.filter((x) => x < 60)))], hands = [[], []];
  for (const g of groups) {
    const notes = [...g.notes].sort((a, b) => a.key - b.key), all = notes.map((x) => x.key), wide = all.at(-1) - all[0] > 12;
    // Where one hand ends: at the widest gap, the nearer middle C the better; or all in the hand that's nearer.
    let cut = all.findIndex((x) => x >= 60);
    if (cut < 0) cut = all.length;
    if (cut > 0 && cut < all.length) {
      if (wide) cut = all.slice(1).map((x, k) => [x - all[k] - Math.abs((x + all[k]) / 2 - 60) / 3, k + 1]).reduce((a, b) => (b[0] > a[0] ? b : a))[1];
      else { const mean = all.reduce((a, b) => a + b, 0) / all.length; cut = Math.abs(mean - at[0]) < Math.abs(mean - at[1]) ? 0 : all.length; }
    }
    [notes.slice(cut), notes.slice(0, cut)].forEach((some, k) => {
      if (!some.length) return;
      at[k] += (some.reduce((sum, x) => sum + x.key, 0) / some.length - at[k]) / 4;
      hands[k].push({ ...g, notes: some, ...(g.grace && (k === 0) === (g.grace[0].key >= 60) ? {} : { grace: undefined }) });
    });
  }
  return hands;
}

/* The clef that keeps the most of some notes on the staff: a bass's is an octave down if it can be, as it's written. */
function clefOf(keys, sound) {
  if (/guitar|banjo/.test(sound) && median(keys) < 67) return 'treble8';
  const off = (clef) => { const { top } = CLEFS[clef]; return keys.reduce((sum, key) => { const { n } = spell(key, 0); return sum + Math.max(0, n - top - 2, top - 10 - n); }, 0); };
  return [...(sound === 'violas' ? ['alto'] : /bass$|^bass-/.test(sound) ? ['bass8'] : []), 'treble', 'bass'].reduce((a, b) => (off(b) < off(a) ? b : a));
}

/* ---- The words ---- */

/* The syllables there are to sing: [{ t, ly }]. A word goes on when there's a hyphen, or no space where others have one. A line of them
   starts with a slash, as karaoke files have it, or after a line break. */
function sung(tracks) {
  const lyrics = tracks.flatMap((x) => x.words.filter((w) => !w.said)), list = lyrics.length ? lyrics : tracks.filter((x) => /words|lyric/i.test(x.name)).flatMap((x) => x.words.filter((w) => !w.text.startsWith('@')));
  const spaced = list.some(({ text }) => /^[\\/\s]|\s$/.test(text));
  let broken = false;
  const out = list.map(({ t, text }, k) => {
    const said = text.replace(/^[\\/]/, '').trim(), next = list[k + 1]?.text, on = /[^-]-$/.test(said) || (spaced && next && !/\s$/.test(text) && !/^[\\/\s]/.test(next));
    broken ||= /^[\\/\r\n]/.test(text);
    const ly = { t: said.replace(/([^-])-$/, '$1'), ...(on ? { to: '-' } : {}), ...(broken ? { nl: true } : {}) };
    broken = /[\r\n]$/.test(text) || (broken && !said);
    return { t, ly };
  }).filter(({ ly }) => ly.t && ly.t !== '-');
  if (out.some(({ ly }) => ly.nl)) out[0].ly.nl = true;
  return out;
}

/* ---- A tune ---- */

/* Who plays what: a channel of a track each, but for drums, which are one part whatever tracks they're on, and an instrument with a channel for each of its
   strings: [{ track, ch, drums, name, sound, level, notes }]. What a track that has all of them is called, the tune is. */
const its = (track) => [...new Set(track.notes.map((x) => x.ch))].sort((a, b) => a - b), clean = (name, most) => (plain(name) ? '' : name.replace(/\s+/g, ' ').slice(0, most));
function partsOf(file) {
  const per = Q / file.per, several = file.tracks.filter((x) => x.notes.length).length > 1, out = [];
  file.tracks.forEach((x, track) => {
    const chans = its(x), name = several || chans.length < 2 ? x.name : '', called = soundCalled(name);
    const sounds = new Map(chans.map((ch) => {
      const program = x.sounds.get(ch) ?? file.tracks.map((y) => y.sounds.get(ch)).find((y) => y !== undefined);
      // Any of the strings can be set to sound like all of them.
      return [ch, ch === DRUMS ? 'drums' : !program ? called || 'piano' : program > 47 && program < 52 && /^(violin|viola|cello|bass)/.test(called) ? called.replace('bass-pizz', 'bass') : soundFrom('', program + 1, name)];
    }));
    for (const [ch, sound] of sounds) {
      const drums = ch === DRUMS, notes = x.notes.filter((y) => y.ch === ch).map((y) => ({ key: y.key, t: y.t * per, end: y.end * per })), like = [...sounds.values()].filter((y) => y === sound).length;
      const on = drums ? out.find((y) => y.drums) : several && like > (SOUNDS[sound].group === 'Keys' ? 2 : 1) && out.find((y) => y.track === track && y.sound === sound);
      if (on) { on.notes = on.notes.concat(notes); if (on.track !== track) on.name = ''; } else out.push({ track, ch, drums, name: clean(name, 60), sound, level: Math.round((x.loud.get(ch) ?? 100) / 1.27), notes });
    }
  });
  for (const x of out) x.notes.sort((a, b) => a.t - b.t || a.key - b.key);
  return out;
}
const soundName = (x) => (x.drums ? 'Drums' : SOUNDS[x.sound].name);
/** The parts in a MIDI file, or none when it isn't one: [{ name, sound: what plays it, in words }]. */
export function midiParts(bytes) {
  const file = readMidi(bytes);
  return file ? partsOf(file).map((x) => ({ name: x.name || soundName(x), sound: soundName(x) })) : [];
}

/* Is a part the left hand of the one before it? When they say so, or there are just the two of them by one name on a keyboard, or on one track. */
const HANDS = /\W*\b(right|left|treble|bass|upper|lower|hi(gh)?|low?|[rl]\.?h)\b\W*(hand|clef|staff)?\W*/i;
function paired(parts, k) {
  const [a, b] = [parts[k], parts[k + 1]], alike = (x) => !x.drums && x.name === a.name && x.sound === a.sound && (x.ch === a.ch || x.track === a.track);
  if (!b || [a, b].some((x) => x.drums || SOUNDS[x.sound].group !== 'Keys') || median(a.notes.map((x) => x.key)) < median(b.notes.map((x) => x.key)) + 5) return false;
  return (HANDS.test(a.name) && HANDS.test(b.name)) || (a.name ? b.name === a.name && parts.filter((x) => x.name === a.name).length === 2 : alike(b) && parts.filter(alike).length === 2);
}

/** { tune, lost } from a MIDI file's bytes, as read.js gives them: all of it, or only some of its parts (places in midiParts()). Throws, in words, when it
    isn't one, or there's nothing in it. */
export function fromMidi(bytes, only) {
  const file = readMidi(bytes), lost = new Set();
  if (!file) throw new Error('It isn’t a MIDI file');
  const per = Q / file.per, at = (list) => list.map((x) => ({ ...x, t: x.t * per })), all = partsOf(file);
  let parts = only ? only.map((k) => all[k]) : [...all];
  if (!parts.length) throw new Error('There’s no music in that file');

  // The measures, from the first with a note in it. When that starts late in it, or has a time of its own that's shorter, it's a pickup.
  const first = Math.min(...parts.map((x) => x.notes[0].t));
  let bars = barsOf(at(file.times), first, furthest(parts, (x) => furthest(x.notes, (y) => Math.max(y.t + 1, y.end))));
  if (bars.length === MOST_BARS) {
    const end = bars.at(-1).t + bars.at(-1).len - 3, much = (list) => list.reduce((n, x) => n + x.notes.length, 0), had = much(parts);
    for (const x of all) x.notes = x.notes.filter((y) => y.t < end);
    if (much(parts) < had) lost.add('everything after measure 2,000');
    parts = parts.filter((x) => x.notes.length);
  }
  const [head, next] = bars, late = first + 3 - head.t >= head.size / 2 && bars.length > 1 ? 12 * Math.floor((first + 3 - head.t) / 12) : 0, zero = head.t + late;
  if (next && !same(head.time, next.time) && head.len < next.size && (head.len <= next.size / 2 || same(next.time, (bars[2] || next).time))) Object.assign(head, { time: next.time, size: next.size });
  head.len -= late;
  bars = bars.map((b, m) => ({ ...b, t: m ? b.t - zero : 0 }));
  const from = (list) => { const all = at(list).map((x) => ({ ...x, t: x.t - zero })), before = all.findLast((x) => x.t <= 1); return [...(before ? [{ ...before, t: 0 }] : []), ...all.filter((x) => x.t > 1)]; };
  for (const { notes } of all) for (const x of notes) { x.t -= zero; x.end -= zero; }
  const tempos = from(file.tempos), quick = tempos[0]?.t === 0 ? tempos[0].q : 120, tick = 60000 / quick / Q;
  // One short measure with a time of its own, with the same before it and after, is a part of one of those.
  const counted = bars.map((b, m) => { const was = bars[m - 1], next = bars[m + 1]; return was && b.size < was.size && same(was.time, (next || was).time) ? was : b; });
  const frame = { time: head.time, pickup: head.len < head.size ? head.len : 0, measures: bars.map((b, m) => ({ ev: [], ...(m && !same(counted[m].time, counted[m - 1].time) ? { time: counted[m].time } : {}), ...(b.len === counted[m].size ? {} : { len: b.len }) })) };
  const beats = beatsOf(frame, 0, bars.at(-1).t + bars.at(-1).len + 4 * Q);

  // Eighths that swing are written even.
  // Notes that are nearly all just where they would be written come from a program, and any others from somebody's hands.
  const made = (times, more = []) => times.filter((t) => { const f = t - beats[lastBy(beats, t)].t; return [8, 6].some((by) => Math.abs(f - by * Math.round(f / by)) < 0.7) || more.some((x) => Math.abs(f - 48 * x) < 0.7); }).length > 0.9 * times.length;
  const on = all.flatMap((x) => x.notes.map((y) => y.t)).sort((a, b) => a - b), swing = swingOf(on, beats, made(on, [SWING[1] / 2, SWING[1], (1 + SWING[1]) / 2])), part = SWING[swing];
  if (swing) {
    const evenly = (t) => { const b = beats[lastBy(beats, t)], f = (t - b.t) / 48; return f >= 0 && b.beat === 48 && b.whole ? b.t + 24 * (f < part ? f / part : 1 + (f - part) / (1 - part)) : t; };
    for (const { notes } of all) for (const x of notes) { x.t = evenly(x.t); x.end = evenly(x.end); }
  }
  for (const x of parts) x.exact = made(x.notes.map((y) => y.t));
  const byHand = parts.filter((x) => !x.exact).flatMap((x) => x.notes.map((y) => y.t));

  // The key, where it changes, and the tempo.
  const barAt = (t) => lastBy(bars, t + 3), keys = from(file.keys), tuned = all.filter((x) => !x.drums).flatMap((x) => x.notes);
  head.key = tuned.length ? keyOf(tuned, keys[0]?.t === 0 && keys.length === 1 ? keys[0] : keys.length ? { key: 1, ...keys[0] } : null) : { key: 0, mode: 'major' };
  bars[0].key = { key: head.key.key, mode: head.key.mode };
  for (const { t, key, mode } of keys) if (t > 1) bars[barAt(t)].key = { key, mode };
  let was = quick;
  const changes = [];
  bars.forEach((b, m) => { const q = tempos.findLast((x) => x.t <= b.t + 3)?.q; if (m && q && Math.abs(q / was - 1) > 0.05) { changes.push([b, q]); was = q; } });
  if (changes.length <= Math.max(4, bars.length / 8)) for (const [b, q] of changes) b.tempo = q; else lost.add('changes of tempo');
  const keyIn = (m) => bars.slice(0, m + 1).findLast((b) => b.key).key;

  // The words go with the part whose notes they start with.
  const words = sung(file.tracks.map((x) => ({ ...x, words: at(x.words).map((w) => ({ ...w, t: w.t - zero })) })));
  const sings = (x) => { const list = x.notes.map((y) => y.t); return words.filter((w) => list.some((t) => Math.abs(t - w.t) < 3)).length; };
  const singer = words.length && !swing ? parts.filter((x) => !x.drums).reduce((a, b) => (sings(b) > sings(a) ? b : a), parts[0]) : null;
  if (words.length && !(singer && sings(singer) > 0.6 * words.length)) lost.add('the words');

  /* What a note is called: as it's in the key, or else by where it goes next, and the chord it makes with what's beside it and what else is sounding. */
  const during = new Map();
  for (const x of tuned) for (let k = Math.floor(x.t / Q); k <= Math.min(x.end / Q, x.t / Q + 8); k++) { if (during.has(k)) during.get(k).push(x); else during.set(k, [x]); }
  const lately = new Map();
  function nameOf(key, m, t, then, was) {
    const now = keyIn(m), usual = spell(key, now.key, now.mode);
    if (keyAlter(now.key, usual.n) === usual.a) return usual;
    const by = (x) => ((x - key) % 12 + 12) % 12, third = (x) => [8, 3].includes(by(x.key)) - [4, 9].includes(by(x.key)), has = (x, up) => x?.notes.some((y) => y.key === key + up);
    const chord = (during.get(Math.floor((t + 3) / Q)) || []).reduce((sum, x) => sum + (x.t < t + 3 && x.end > t + 3 ? third(x) : 0), 0);
    // E sharp, C flat and those are for a chord that needs one, or for a moment under or over a note, in a key that's nearly there.
    if (![1, 3, 6, 8, 10].includes(key % 12)) {
      const plain = spell(key, 0), a = Math.sign(chord || has(then, 1) - has(then, -1)), near = a * now.key > 2, n = plain.n - a;
      return a && midi({ n, a }) === key && (Math.abs(chord) > (near ? 0 : 1) || (near && has(was, a) && has(then, a))) ? { n, a } : plain;
    }
    // Going up it's sharp, and going down it's flat, but for a major key's raised fourth and what a minor one raises. A measure keeps to the one it started with.
    let sharp = 1.2 * chord + 1.5 * has(then, 1) - 1.5 * (has(then, -1) && now.mode !== 'minor' && by(now.key * 7) !== 6) + 0.5 * Math.sign(usual.a);
    for (const x of [was, then]) for (const [k, y] of (x?.notes || []).entries()) sharp += (0.5 * third(y) + 0.6 * ([2, 10].includes(by(y.key)) && spell(y.key, now.key, now.mode).a)) / (k + 1);
    const last = lately.get(key % 12);
    if (last && m - last.m < 2) sharp += (m === last.m ? 1.5 : 0.7) * last.a;
    const a = Math.sign(sharp) || usual.a;
    lately.set(key % 12, { m, a });
    return a === usual.a ? usual : { n: usual.n - a, a };
  }

  /* A line of music, in measures, as readPart in read.js has them. */
  function lineIn(line, staff, voice, drums) {
    const heads = new Map(line.map((x) => [x.at, x])), pitch = (key, m, x, then, was) => (drums ? { n: 0, a: 0, id: String(key) } : nameOf(key, m, x.t, then, was));
    const keysOf = line.map((x) => [...new Set(x.notes.map((y) => y.key))].sort((a, b) => a - b));
    /* What's before or after some notes, past any that are the same. */
    const beside = (k, by) => { let j = k + by; while (line[j] && same(keysOf[j], keysOf[k])) j += by; return line[j]; };
    const notes = line.map((x, k) => ({ at: x.at, end: Math.min(x.end, end), p: keysOf[k].map((key) => pitch(key, barAt(x.at - 3), x, beside(k, 1), beside(k, -1))) }));
    const out = { staff, voice, bars: [], open: new Map(), graces: [] };
    let t = 0, m = 0;
    for (const e of asWritten(notes, beats, frame).ev) {
      while (m < bars.length - 1 && t >= bars[m + 1].t) m++;
      const one = heads.get(t), { len, d, dots, p, tie, tup } = e;
      (out.bars[m] ||= []).push({ t: t - bars[m].t, len, d, dots, p, ...(tie && !drums ? { tie } : {}), ...(tup ? { tup: 'm', of: [3, 2], opens: tup === 's', shuts: tup === 'e' } : {}), ...(one?.grace ? { grace: one.grace.map((y) => pitch(y.key, m, one, one)) } : {}), ...(one?.ly ? { ly: [one.ly] } : {}), ...(one?.marks ? { marks: one.marks } : {}) });
      t += len;
    }
    return out;
  }
  const played = [];
  for (let k = 0; k < parts.length; k++) {
    const x = parts[k], pair = paired(parts, k) ? parts[++k] : null;
    const hands = [x, ...(pair ? [pair] : [])].map(({ notes, exact }) => measured(settled(notes, beats, exact, tick), beats, exact, x.drums, per));
    if (x === singer || pair === singer) for (const g of hands.flat()) { const w = words.find((y) => Math.abs(y.t - g.t) < 3); if (w) g.ly = w.ly; }
    played.push({ ...x, loose: hands.some((g) => g.loose), name: pair ? x.name.replace(HANDS, ' ').trim() : x.name, hands: !pair && SOUNDS[x.sound]?.group === 'Keys' ? handsOf(hands[0]) : hands });
  }
  // As many measures as there are notes in.
  const over = furthest(played.flatMap((x) => x.hands.flat().flatMap((g) => g.notes)), (y) => y.to);
  bars.length = Math.max(1, bars.findLastIndex((b) => b.t < over) + 1);
  const end = bars.at(-1).t + bars.at(-1).len, read = [];
  for (const { hands, loose, drums: struck, ...x } of played) {
    const out = { name: x.name, plays: { sound: x.sound, level: Math.abs(x.level - LEVEL) < 2 ? LEVEL : x.level }, bars: bars.map((b, m) => ({ ...b, number: m + 1, chords: [], texts: [] })), lines: new Map(), clefs: new Map(), strung: new Map(), staves: hands.length, moved: null, loud: [], wedges: [], slurs: [], slides: [], hammers: [] };
    hands.forEach((groups, j) => {
      const staff = String(j + 1), lines = struck ? [groups.map((g) => ({ ...g, end: Math.max(...g.notes.map((y) => y.to)) }))] : linesOf(groups, loose);
      out.clefs.set(staff, struck ? 'drums' : hands.length > 1 ? ['treble', 'bass'][j] : clefOf(groups.flatMap((g) => g.notes.map((y) => y.key)), x.sound));
      lines.forEach((line, v) => out.lines.set(`${staff} ${v + 1}`, lineIn(line, staff, v + 1, struck)));
    });
    read.push(takeDrums(out, new Map(struck ? x.notes.map(({ key }) => [String(key), { key, xml: '', name: (/\bbody\b/i.test(x.name) && BODY.find((y) => y.key === key)?.name) || '' }]) : []), lost));
  }

  // What it's called: what a karaoke file says it is, or what the first track is, unless that's who plays.
  const [top] = file.tracks, alone = file.tracks.filter((x) => x.notes.length).length < 2, says = file.tracks.flatMap((x) => x.words).find((x) => /^@T\s*\S/.test(x.text));
  const title = says ? clean(says.text.slice(2).trim(), 100) : !top.notes.length || (alone && (its(top).length > 1 || !soundCalled(top.name))) ? clean(top.name, 100) : '';
  for (const x of read) x.name = read.length < 2 ? '' : x.name && x.name !== title ? x.name : x.plays.sound === 'drums' ? 'Drums' : SOUNDS[x.plays.sound].name;
  if (!kept(byHand)) lost.add('its exact rhythms, as it wasn’t played to a click');
  return tuneFrom(read, { title, composer: '', tempo: quick, ...(swing ? { swing } : {}), time: head.time }, lost);
}

const PER = 480;                             // ticks in a quarter note, in a file from here
/** A tune as a MIDI file's bytes, as it plays: its repeats taken and its eighths swung, with a track for each staff, and for what else plays on it
    (claps, or a guitar's strums), and one for whoever plays the chords (all of each at once: one string after another is only something to hear). */
export function toMidi(tune) {
  // How long to hold a fermata is up to whoever plays it.
  const eases = easing(tune), even = steady(tune), list = staves(tune), by = PLAYERS[playerOf(tune)];
  const { notes, played = [{ m: 0, t: 0 }] } = perform(even), bars = [];
  let n = 0;
  for (const { m, t } of played) { bars.push({ m, t, n, rate: pace(tune, m) / pace(tune) }); n += cap(tune, m); }
  const tick = (t) => { const b = bars.findLast((x) => x.t <= t + 1e-6) || bars[0]; return Math.round((b.n / Q + (t - b.t) * b.rate) * PER); };
  // What's so of all of it, wherever that changes.
  const head = [['title', 0x03], ['composer', 0x01], ['rights', 0x02]].filter(([k]) => tune[k]).map(([k, type]) => [0, saying(type, tune[k])]), now = {};
  for (const { m, n } of bars) {
    const time = played.length > 1 && cap(tune, m) !== full(tune, m) ? ownTime(tune, m) : timeAt(tune, m), us = Math.round(60e6 * Q / pace(tune, m));
    const say = (type, data, t = 0) => { if (same(now[type], data)) return; now[type] = data; head.push([Math.round((n + t) / Q * PER), saying(type, data)]); };
    say(0x58, [time[0], Math.log2(time[1]), 24, 8]);
    say(0x59, [keyAt(tune, m) & 255, modeAt(tune, m) === 'minor' ? 1 : 0]);
    // Where it slows down or speeds up, another tempo for every beat, as fast as that is on the whole.
    const beat = beatOf(tune, m), of = eases[m];
    for (let t = 0; t < (of ? cap(tune, m) : 1); t += beat) {
      const to = Math.min(cap(tune, m), t + beat), is = of ? Math.round(us * (eased(of, to) - eased(of, t)) / (to - t)) : us;
      say(0x51, [is >> 16, (is >> 8) & 255, is & 255], t);
    }
  }
  // A staff each; or a voice each, of one that's a round; and the chords.
  const singers = Math.max(0, ...notes.map((x) => x.voice + 1 || 0)), called = ({ name, rhythm, struck, sound, kit }) => name || (sound === STRUM ? 'Strums' : rhythm ? 'Rhythm' : kit ? 'Body percussion' : struck ? 'Drums' : SOUNDS[sound].name);
  const who = [...list.flatMap((s, k) => (k || !singers ? [{ ...s, name: called(s), its: (x) => staffOf(tune, x.v) === k }] : Array.from({ length: singers }, (_, j) => ({ ...s, name: `${called(s)} ${j + 1}`, its: (x) => x.voice === j })))),
    ...(by ? [{ name: 'Chords', sound: by.sound, level: tune.chordsLevel ?? LEVEL, its: (x) => x.v === undefined }] : [])];
  let free = 0;
  const others = (x) => [...new Set(notes.filter(x.its).map((y) => y.by).filter(Boolean))].map((by) => ({ ...x, name: x.sound === STRUM ? x.name : `${x.name}: ${nameOf(by).toLowerCase()}`, sound: by, rhythm: !!HITS[by], struck: !!HITS[by], its: (y) => x.its(y) && y.by === by }));
  const tracks = who.flatMap((x) => [{ ...x, its: (y) => x.its(y) && !y.by }, ...others(x)]).map(({ name, sound, level, rhythm, struck, its: is }) => {
    const its = notes.filter(is);
    if (!its.length) return null;
    const ch = struck ? DRUMS : free === DRUMS ? (free += 2) - 1 : free++;
    const keyOn = (key) => (rhythm ? HITS[sound].key : struck ? drumAt(key).key : key), offs = [], ons = [];
    for (const x of its) {
      const on = tick(x.t), off = Math.max(on + 10, tick(x.t + x.dur * x.gate)), key = keyOn(x.midi);
      offs.push([off, [0x80 | ch, key, 0]]);
      ons.push([on, [0x90 | ch, key, Math.max(1, Math.min(127, Math.round(80 * x.vol)))]]);
    }
    return [[0, saying(0x03, name)], ...(struck ? [] : [[0, [0xC0 | ch, SOUNDS[sound].program - 1]]]), [0, [0xB0 | ch, 7, Math.round(level * 1.27)]], ...offs, ...ons];
  }).filter(Boolean);
  return writeMidi(PER, [head, ...tracks]);
}
