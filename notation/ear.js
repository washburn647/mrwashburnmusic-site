/* Hears a real instrument, or a voice, as somebody plays along with a tune that waits for them (along.js). Musician Maker's
   listener (musician-maker/mic.js) measures the microphone as it comes: how high the sound is, and when there's a new one.
   What's plucked or struck rings on into the next note, and a class plays all at once, so there may be no one pitch to
   find; then it's what got louder as the new one began. It's all in memory, on this device: nothing is recorded, kept
   or sent, and the microphone closes as soon as it isn't needed.
   How far it can be trusted was tried on the site's own recordings, played in tunes. */
import * as mic from '../musician-maker/mic.js';

/* How sure of a pitch it has to be (0 to 1), and how sure to say that it's another one; how far off it can be, in half
   steps, as beginners are; how many in a row, 20 ms apart, make it the right one, or some other; how long there can
   be between two of them, in seconds; and how soon after they've played one there can be another. */
const CLEAR = 0.8, CERTAIN = 0.93, NEAR = 0.6, LONG = 3, ODD = 7, GAP = 0.07, AGAIN = 0.08;
/* Half steps between two pitches, in whatever octaves: a recorder sounds one over what's written and a guitar one under
   it, and a child sings where it's comfortable. */
const apart = (a, b) => { const x = Math.abs(a - b) % 12; return Math.min(x, 12 - x); };
const same = (a, b) => apart(a, b) < 0.5;

/** What they've played since the music began to wait. heard: the pitches, [{ t, midi, clarity }], and begun: when each
    sound did, as mic.js has them; rose: which of the twelve notes got louder as it did, [{ t, key }]. need: the pitches it
    waits for, any one of which will do; was: the one they've just played, which has to begin anew to be right again, or
    null when whatever it is has to; at: how high they really played that, when it was heard. Returns { right, t, at } once
    they've played it, { other } while it's something else, or {}. */
export function judge(heard, begun, { need, was = null, at = null, since, now, rose = [] }) {
  const clear = heard.filter((x) => x.clarity >= CLEAR && x.t >= since), wrong = (x) => need.every((key) => apart(key, x.midi) > NEAR);
  const anew = (key) => was === null || same(was, key), after = (key) => since + (anew(key) ? AGAIN : 0);
  for (const key of need) {
    const again = anew(key), from = again ? Math.min(...begun.filter((t) => t > after(key))) : since;
    // An octave away from the last one, it's another note, however smoothly they go there.
    const leap = again && at !== null && key !== was ? at + key - was : Infinity;
    let many = 0, last = -1;
    for (const { t, midi } of clear) {
      if (t < from && Math.abs(midi - leap) > NEAR) continue;
      // One that's as near to the last note may be only that, still sounding.
      many = apart(midi, key) > NEAR || (!again && apart(midi, was) <= apart(midi, key)) ? 0 : t - last < GAP ? many + 1 : 1;
      last = t;
      if (many === LONG) return { right: key, t, at: midi };
    }
  }
  const up = rose.find((x) => x.t > after(x.key) && need.some((key) => same(key, x.key)) && clear.filter((y) => y.t > x.t && y.clarity >= CERTAIN && wrong(y)).length < LONG);
  if (up) return { right: need.find((key) => same(key, up.key)), t: up.t + 0.05 };
  const end = clear.slice(-ODD), all = end.map((x) => x.midi).sort((a, b) => a - b), midi = all[ODD >> 1];
  const held = end.length === ODD && now - end.at(-1).t < 0.12 && end.every((x, k) => !k || x.t - end[k - 1].t < GAP) && all.at(-1) - all[0] < 1;
  return held && wrong({ midi }) && (was === null || apart(was, midi) > NEAR) ? { other: midi } : {};
}

const LOW = 150, HIGH = 3200, QUIET = -95;
/** How much of each of the twelve notes there is in a sound, from its peaks: loud is an AnalyserNode's, in dB, hz apart. The
    low ones count for more, so that a note does for more than its own overtones. */
export function notesIn(loud, hz) {
  const out = new Array(12).fill(0);
  for (let i = Math.ceil(LOW / hz); i < HIGH / hz; i++) {
    const [a, b, c] = [loud[i - 1], loud[i], loud[i + 1]];
    if (b < QUIET || a >= b || c > b) continue;
    const f = (i + 0.5 * (a - c) / (a - 2 * b + c)) * hz;
    out[((Math.round(69 + 12 * Math.log2(f / 440)) % 12) + 12) % 12] += 10 ** (b / 20) * 500 / f;
  }
  return out;
}
const SURE = 1.5;
/** The one that rose the most from one of those to another, or null when none did by a good deal more than the rest. */
export function risen(from, to) {
  const [first, second] = to.map((x, k) => [x - from[k], k]).sort((a, b) => b[0] - a[0]);
  return first[0] > SURE * Math.max(second[0], 1e-6) ? first[1] : null;
}

/* In dB: how far a sound has to drop and come up again to have begun anew. */
const DROP = 6, RISE = 5;
/* Finds when it does, a hundredth of a second at a time: (now, wave: an AnalyserNode's, its last samples; rate: how many a second) => [t]. */
function dips() {
  let peak = -Infinity, low = 0, at = null, last = 0;
  return (now, wave, rate) => {
    const size = Math.round(rate / 100), out = [];
    for (let k = Math.min(Math.ceil((now - last) * 100), Math.floor(wave.length / size)); k > 0; k--) {
      const some = wave.subarray(wave.length - k * size, wave.length - (k - 1) * size), level = 10 * Math.log10(some.reduce((sum, x) => sum + x * x, 0) / size + 1e-10);
      if (at === null) peak = Math.max(peak, level);
      if (at === null ? level < peak - DROP : level < low) { at = now - k / 100; low = level; }
      else if (at !== null && level > low + RISE) { out.push(at); at = null; peak = level; }
    }
    last = now;
    return out;
  };
}

/* In seconds: how long a new sound takes to be as loud as it gets, to an AnalyserNode; and how far back it's compared with
   to see that the same note's struck again, which is when it swells by so much. */
const SETTLE = 0.1, BACK = 0.15, SWELL = 1.42;
/** Somebody who's being followed. waits(need, was, since): what the music waits for now, as judge() has it, or null for
    nothing; began(t): there's a new sound; look(now, heard, { loud, wave, rate }): what they've played, as judge() says it, from what
    mic.js has heard in the last few seconds and what an AnalyserNode has now, its peaks and its samples. */
export function follower() {
  let need = null, was = null, at = null, since = 0, begun = [], rose = [], shots = [], sung = null;      // sung: how high they really played the last one
  const dipped = dips();
  return {
    waits(keys, last = null, from = 0) { need = keys; was = last; at = last === null ? null : sung; since = from; },
    began(t) { begun.push({ t }); },
    look(now, heard, { loud, wave, rate }) {
      const notes = notesIn(loud, rate / 2 / loud.length), swells = (list) => list[was % 12] + list[(was + 1) % 12] + list[(was + 11) % 12];       // sung, it wavers into the ones beside it
      shots = [...shots.filter((x) => x.t > now - 0.5), { t: now, notes }];
      begun = [...begun.filter((x) => x.t > now - 4), ...dipped(now, wave, rate).map((t) => ({ t }))];
      rose = rose.filter((x) => x.t > now - 4);
      const from = Math.max(since, begun.at(-1)?.t || 0) + SETTLE, before = shots.filter((x) => x.t > Math.max(from, now - BACK) && x.t < now - 0.05);
      if (was !== null && before.length && swells(notes) > SWELL * Math.min(...before.map((x) => swells(x.notes)))) begun.push({ t: now - 0.05 });
      for (const x of begun) {
        if (x.done || now < x.t + SETTLE) continue;
        x.done = true;
        const key = risen((shots.findLast((y) => y.t <= x.t) || shots[0]).notes, notes);
        if (key !== null) rose.push({ t: x.t, key });
      }
      const got = need ? judge(heard, begun.map((x) => x.t), { need, was, at, since, now, rose }) : {};
      if (got.right !== undefined) sung = got.at ?? null;
      return got;
    },
  };
}

/** Whether there's any microphone to ask for, and whether they've already said yes, so it won't ask. */
export const here = () => !!(navigator.mediaDevices?.getUserMedia && window.AudioWorkletNode);
export const allowed = async () => { try { return (await navigator.permissions.query({ name: 'microphone' })).state === 'granted'; } catch { return false; } };

const EVERY = 30, REST = 0.35;        // how often it looks, in ms; and how long till what the page itself has just played has died away, in seconds
/** Opens the microphone, which throws when it can't, and follows them on that AudioContext. right(key) is called when they've
    played one of what it waits for; other(midi) when it's something else, and with null once it isn't; level(how loud, 0 to 1) all
    the time. Returns { waits(need, was): as judge() has them, need null for nothing, stop() }. */
export async function listen(ctx, { right, other, level }) {
  // An iPad has to be told that the page listens as well as plays, and when it's done.
  const session = () => { if (navigator.audioSession) navigator.audioSession.type = mic.on() ? 'play-and-record' : 'playback'; };
  if (navigator.audioSession) navigator.audioSession.type = 'play-and-record';
  // What takes the echo out of a call takes the sound out of an instrument.
  mic.setEcho(false);
  try { await mic.start(ctx); } catch (e) { session(); throw e; }
  const an = ctx.createAnalyser(), them = follower();
  let from = null, odd = null, last = 0;
  an.fftSize = 4096;
  an.smoothingTimeConstant = 0;
  mic.tap(an);
  mic.listen((t) => them.began(t));
  const loud = new Float32Array(an.frequencyBinCount), wave = new Float32Array(an.fftSize);
  const say = (midi) => { if (midi !== odd) other(odd = midi); };
  const timer = setInterval(() => {
    const now = ctx.currentTime;
    an.getFloatFrequencyData(loud);
    an.getFloatTimeDomainData(wave);
    level(mic.getLevel());
    const got = them.look(now, mic.pitches(now - 3, now), { loud, wave, rate: ctx.sampleRate });
    if (got.other !== undefined) { last = now; say(Math.round(got.other)); } else if (now - last > 0.15 || got.right !== undefined) say(null);
    if (got.right !== undefined) { from = got.t; right(got.right); from = null; }
  }, EVERY);
  return {
    waits(need, was = null) { them.waits(need, was, from ?? ctx.currentTime + REST); },
    stop() { clearInterval(timer); say(null); level(0); mic.stop(); session(); },
  };
}
