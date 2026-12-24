/* A tune in Notation Station: what one is, and every change the editor makes to it. Pure (no
   page, no sound), so the tests and later a public page use it too.

   A tune:
     { title, composer, key (sharps, or minus flats), mode, time: [beats, unit], tempo (beats a
       minute, a beat being beatOf()), pickup (ticks, 0 for none), measures, clef? (one of CLEFS,
       treble when there's none), name? (the staff's), lines? }
     and what it sounds like: sound? (the staff's: one of SOUNDS, a piano when there's none), level?
       (how loud it is, out of 100), swing? (1 a little, 2 a lot), and who plays along from the chord
       symbols: chordsBy? (one of PLAYERS, or 'none'; a guitar unless it says), chordsLevel?
   A measure: { ev, chords: [{ t, name }], rs?, re? (repeat starts, ends), end? (ending 1 or 2),
       len? (its own length, when it isn't the time signature's), cont? (the second half of a
       measure split in two at a repeat), lines? }
   ev is the first line of music. A tune with more staves, or a second voice on one, has more lines
   (staves.js): its lines says what each is, { clef?, name?, sound?, level?, brace? } for a staff
   (brace: joined to the one above, as a piano's are, and sharing its sound) or { voice: 2 } for a
   second voice on the staff before it, and each measure's lines has their events, in the same order. What changes the notes takes one line,
   which line() gives as if it were a tune by itself; what changes measures takes the tune.
   An event, a note or a rest: { len, d, dots, p, tie?, tup?, full? }
     len: ticks (Q a quarter note); d: the note's own value without its dot; p: its pitches (none:
     a rest), each { n, a }: n counts lines and spaces (C4 is 28), a is -2..2 (flats, sharps);
     tie: held into the next note; tup: 's', 'm' or 'e', the start, middle or end of a triplet;
     full: a rest for the whole measure.
     What else a note can carry (marks.js puts it there): marks: ['staccato', …]; slur: slurred
     into the next one ('s': a new slur starts on it, though another reaches it); dyn: 'mf';
     hair: '<' or '>', louder or softer over it; ly: its syllable in each verse, { t, to? }, to
     being '-' (the word goes on) or '_' (held over the notes after); grace: pitches before it.
   A measure's events always fill it exactly, so writing a note takes the place of what was
   there, and what's left over becomes rests. A place in a tune is { m, i }: measure, event. */

export const Q = 48;
export const TIMES = ['2/4', '3/4', '4/4', '2/2', '6/8', '9/8', '12/8', '3/8', '5/4', '6/4', '7/8'];
export const VALUES = [192, 96, 48, 24, 12, 6];
export const VALUE_NAMES = { 192: 'whole', 96: 'half', 48: 'quarter', 24: 'eighth', 12: '16th', 6: '32nd' };
export const MODES = { major: 0, minor: 3, dorian: 2, mixolydian: 1 };   // how many fewer sharps than its major
/* Each clef: what it's called, how MusicXML has it, and the line or space of its top line. */
export const CLEFS = {
  treble: { name: 'Treble', sign: 'G', line: 2, top: 38 }, bass: { name: 'Bass', sign: 'F', line: 4, top: 26 },
  alto: { name: 'Alto', sign: 'C', line: 3, top: 32 }, tenor: { name: 'Tenor', sign: 'C', line: 4, top: 30 },
  treble8: { name: 'Treble, octave down', sign: 'G', line: 2, octave: -1, top: 31 },
};
/** The top line of a tune's staff, and the lowest and highest a note goes (in treble clef, F3 to C7). */
export const topOf = (tune) => CLEFS[tune.clef || 'treble'].top;
export const range = (tune) => [topOf(tune) - 14, topOf(tune) + 11];
export const within = (tune, n) => n >= topOf(tune) - 14 && n <= topOf(tune) + 11;
/* The octaves (in lines and spaces) that bring these within a staff's range, the fewest that do. */
const octaves = (list, top) => [0, -7, 7, -14, 14, -21, 21].find((k) => list.every(({ n }) => n + k >= top - 14 && n + k <= top + 11));
const STEP_PC = [0, 2, 4, 5, 7, 9, 11];
const TONICS = ['C♭', 'G♭', 'D♭', 'A♭', 'E♭', 'B♭', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'C♯', 'G♯', 'D♯', 'A♯'];
/** A key signature's tonic in a mode ("D"), and with it ("D major"). */
export const tonic = (key, mode) => TONICS[key + 7 + MODES[mode]];
export const keyName = (key, mode) => `${tonic(key, mode)} ${mode}`;
const FIFTHS_ORDER = [3, 0, 4, 1, 5, 2, 6];   // F C G D A E B

export const full = (tune) => tune.time[0] * (4 * Q / tune.time[1]);
export const cap = (tune, m) => tune.measures[m].len || full(tune);
export const compound = (tune) => tune.time[1] === 8 && tune.time[0] % 3 === 0;
/* What the tempo counts: a dotted quarter in 6/8, a half in 2/2, otherwise a quarter. */
export const beatOf = (tune) => (compound(tune) ? 72 : tune.time[1] === 2 ? 96 : Q);
export const isRest = (e) => !e.p.length;
/* Every pitch of an event, its grace notes' too; and each of them changed by fn. */
const pitches = (e) => [...e.p, ...(e.grace || [])];
const repitched = (e, fn) => { e.p = e.p.map(fn); if (e.grace) e.grace = e.grace.map(fn); };
export const midi = ({ n, a }) => (Math.floor(n / 7) + 1) * 12 + STEP_PC[n % 7] + a;
export const keyAlter = (key, n) => {
  const at = FIFTHS_ORDER.indexOf(n % 7);
  return key > 0 && at < key ? 1 : key < 0 && 6 - at < -key ? -1 : 0;
};

/* ---- Lines ---- */

/** How many lines of music it has. */
export const count = (tune) => 1 + (tune.lines?.length || 0);
/** A measure's events in a line. */
export const evOf = (M, v) => (v ? M.lines[v - 1] : M.ev);
/** The line a staff begins with, from any line on it. */
export const headOf = (tune, v) => (v && tune.lines[v - 1].voice ? v - 1 : v);
/** Line v of a tune (0 the first) as a tune with only that line, to change its notes: the same
    measures, but each one's ev is the line's. v and whole say which line it is, and of what. */
export function line(tune, v) {
  if (!v) return tune;
  const bar = (M) => Object.create(M, { ev: { get: () => M.lines[v - 1], set: (ev) => { M.lines[v - 1] = ev; } } });
  const head = headOf(tune, v), { clef } = head ? tune.lines[head - 1] : tune;
  return Object.create(tune, { v: { value: v }, whole: { value: tune }, clef: { value: clef }, bar: { value: bar }, measures: { value: tune.measures.map(bar) } });
}
/** All of them. */
export const every = (tune) => Array.from({ length: count(tune) }, (_, v) => line(tune, v));

const rest = (len) => ({ len, d: 0, dots: 0, p: [], full: true });
/* Nothing in it, not even a triplet of rests. */
export const silent = (ev) => ev.every((e) => isRest(e) && !e.tup);
const blank = (tune, len, own) => ({ ev: [rest(len)], chords: [], ...(tune.lines ? { lines: tune.lines.map(() => [rest(len)]) } : {}), ...(own ? { len } : {}) });
/* One more measure at the end, in every line. */
function grow(tune) {
  const whole = tune.whole || tune;
  whole.measures.push(blank(whole, full(whole)));
  if (tune.whole) tune.measures.push(tune.bar(whole.measures.at(-1)));
}
export const isBlank = (M) => [M.ev, ...(M.lines || [])].every((ev) => ev.every(isRest)) && !M.chords.length;
/** The last measure with anything in it (both halves of it, if it's split): a finished tune leaves
    out the empty ones after it. */
export function lastUsed(tune) {
  let m = tune.measures.length - 1;
  while (m > 0 && isBlank(tune.measures[m]) && !tune.measures[m].re && !tune.measures[m].end && !tune.measures[m].cont) m--;
  return m;
}

export function newTune({ title = '', time = [4, 4], key = 2, mode = 'major', tempo = 100, measures = 8 } = {}) {
  const tune = { title, composer: '', key, mode, time, tempo, pickup: 0, measures: [] };
  for (let k = 0; k < measures; k++) grow(tune);
  return tune;
}

/* Where in a whole measure this one starts (a pickup, or a split measure's second half, starts late). */
export function phase(tune, m) {
  if (m === 0 && tune.pickup) return Math.max(0, full(tune) - tune.pickup);
  return tune.measures[m].cont && m > 0 ? cap(tune, m - 1) : 0;
}

/* When each event of a measure starts. */
export function starts(M) {
  let t = 0;
  return M.ev.map((e) => { const at = t; t += e.len; return at; });
}
/** The event of a measure that's sounding at a time in it. */
export const indexAt = (M, t) => { const s = starts(M); let i = 0; while (i + 1 < s.length && s[i + 1] <= t) i++; return i; };

/* A length as one written note, plain or dotted, or null. */
export function valueOf(len) {
  for (const d of VALUES) {
    if (d === len) return { d, dots: 0 };
    if (d >= 12 && d * 1.5 === len) return { d, dots: 1 };
  }
  return null;
}

/* A stretch of silence as rests that keep to the beat. */
export function restsFor(tune, pos, len) {
  const out = [];
  while (len > 0) {
    let v = null;
    if (compound(tune) && pos % 72 === 0) v = len >= 144 && pos % 144 === 0 ? { d: 96, dots: 1 } : len >= 72 ? { d: 48, dots: 1 } : null;
    if (!v) {
      const room = compound(tune) ? Math.min(len, 72 - pos % 72) : len;
      const from = compound(tune) ? pos % 72 : pos;
      v = { d: VALUES.find((d) => d <= room && from % d === 0) || 6, dots: 0 };
    }
    const n = v.d * (v.dots ? 1.5 : 1);
    out.push({ len: n, ...v, p: [] });
    pos += n; len -= n;
  }
  return out;
}

/* Triplets come and go whole: the first and last event of the group event i is in. */
export function group(M, i) {
  if (!M.ev[i]?.tup) return null;
  let a = i, b = i;
  while (a > 0 && M.ev[a].tup !== 's') a--;
  while (b < M.ev.length - 1 && M.ev[b].tup !== 'e') b++;
  return [a, b];
}

/* Puts events in place of a..b (ticks) of a measure; rests make up for anything cut in two. */
function put(tune, m, a, b, list) {
  const M = tune.measures[m], s = starts(M), size = cap(tune, m), ph = phase(tune, m);
  let first = M.ev.length, last = -1;
  M.ev.forEach((e, i) => {
    if (s[i] >= b || s[i] + e.len <= a) return;
    const g = group(M, i) || [i, i];
    first = Math.min(first, g[0]); last = Math.max(last, g[1]);
  });
  if (last < 0) return;
  // The rests right after are made anew with what's left, so they keep to the beat.
  let end = s[last] + M.ev[last].len;
  if (end > b) while (last + 1 < M.ev.length && isRest(M.ev[last + 1]) && !M.ev[last + 1].tup) end = s[++last] + M.ev[last].len;
  M.ev.splice(first, last - first + 1, ...restsFor(tune, ph + s[first], a - s[first]), ...list, ...restsFor(tune, ph + b, end - b));
  if (silent(M.ev) && !list.length) M.ev = [rest(size)];
}

/* What a note carries besides its pitches and length, to go with it when it's written again; and
   what of it goes on over the notes tied to it. */
const CARRIED = ['marks', 'slur', 'dyn', 'hair', 'ly', 'grace'];
export const carried = (e) => structuredClone(Object.fromEntries(CARRIED.filter((k) => e[k]).map((k) => [k, e[k]])));
export const onward = (e) => ({ ...(e.slur ? { slur: true } : {}), ...(e.hair ? { hair: e.hair } : {}) });

/* A note is tied only into the same pitch, a slur goes from one note to a later one, and a rest
   has nothing to sing or play. */
export function tidy(tune) {
  const list = [];
  tune.measures.forEach((M, m) => M.ev.forEach((e, i) => {
    if (e.tie && !sameNext(tune, { m, i })) delete e.tie;
    if (isRest(e)) for (const k of ['marks', 'ly', 'grace']) delete e[k];
    list.push(e);
  }));
  for (let i = 0; i < list.length;) {
    if (!list[i].slur) { i++; continue; }
    let to = i + 1;
    while (list[to]?.slur === true) to++;
    let a = i, b = Math.min(to, list.length - 1);
    while (b > a && isRest(list[b])) delete list[--b].slur;
    while (a < b && isRest(list[a])) delete list[a++].slur;
    if (a === b) delete list[a].slur; else if (list[a].slur === 's' && !list[a - 1]?.slur) list[a].slur = true;
    i = to;
  }
}
const tidyAll = (tune) => every(tune).forEach(tidy);
export function next(tune, { m, i }) {
  if (i + 1 < tune.measures[m].ev.length) return { m, i: i + 1 };
  return m + 1 < tune.measures.length ? { m: m + 1, i: 0 } : null;
}
export function prev(tune, { m, i }) {
  if (i > 0) return { m, i: i - 1 };
  return m > 0 ? { m: m - 1, i: tune.measures[m - 1].ev.length - 1 } : null;
}
export const at = (tune, pos) => tune.measures[pos.m]?.ev[pos.i];
function sameNext(tune, pos) {
  const e = at(tune, pos), q = next(tune, pos), f = q && at(tune, q);
  return !!f && e.p.some((x) => f.p.some((y) => midi(x) === midi(y)));
}

/** Writes a note (or a rest: no pitches) at a place, over what's there. One too long for its
    measure goes on into the next, tied. In a triplet it takes that slot's length (over: it goes
    over the triplet). more: what it carries.
    Returns { at: where it is, next: the place after it } (a new measure if the tune ran out). */
export function write(tune, pos, what, over = false) {
  const out = lay(tune, pos, what, over);
  tidy(tune);
  return out;
}
function lay(tune, pos, { d, dots = 0, p, ...more }, over) {
  const M = tune.measures[pos.m], e = M.ev[pos.i];
  const heads = p.map((x) => ({ n: x.n, a: x.a }));
  if (e.tup && !over) {
    M.ev[pos.i] = { len: e.len, d: e.d, dots: e.dots, p: heads, tup: e.tup, ...more };
    return { at: pos, next: after(tune, pos) };
  }
  let left = d * (dots ? 1.5 : 1), t = starts(M)[pos.i], m = pos.m, end = null;
  while (left > 0) {
    if (m >= tune.measures.length) grow(tune);
    const take = Math.min(left, cap(tune, m) - t);
    const v = valueOf(take);
    const bits = !heads.length && !v ? restsFor(tune, phase(tune, m) + t, take)
      : v ? [{ len: take, ...v }] : restsFor(tune, phase(tune, m) + t, take);
    left -= take;
    const list = bits.map((x, k) => ({ len: x.len, d: x.d, dots: x.dots, p: heads.map((y) => ({ ...y })),
      ...(heads.length && (left > 0 || k < bits.length - 1) ? { tie: true } : {}), ...(end || k ? onward(more) : more) }));
    put(tune, m, t, t + take, list);
    end = { m, t: t + take };
    m++; t = 0;
  }
  const i = indexAt(tune.measures[end.m], end.t - 1);
  return { at: { ...pos, i: indexAt(tune.measures[pos.m], starts(tune.measures[pos.m])[pos.i]) }, next: after(tune, { m: end.m, i }) };
}
/* The place after this one, in a new measure when it was the tune's last. */
export function after(tune, pos) {
  const q = next(tune, pos);
  if (q) return q;
  grow(tune);
  return { m: tune.measures.length - 1, i: 0 };
}

/** Another length for a note or rest already there. Null for a triplet's (it keeps its length). */
export function setLength(tune, pos, d, dots = 0) {
  const e = at(tune, pos);
  if (e.tup || (dots && d < 12)) return null;
  const tied = e.tie && d * (dots ? 1.5 : 1) === e.len;
  const out = write(tune, pos, { d, dots, p: e.p, ...carried(e) });
  if (tied) at(tune, out.at).tie = true;
  tidy(tune);
  return out;
}

/** A note becomes a rest as long. */
export function erase(tune, { m, i }) {
  const M = tune.measures[m], e = M.ev[i];
  M.ev[i] = { len: e.len, d: e.d, dots: e.dots, p: [], ...(e.tup ? { tup: e.tup } : {}), ...(e.full ? { full: true } : {}), ...onward(e) };
  const g = group(M, i);
  // A triplet with no notes left is let go.
  if (g && M.ev.slice(g[0], g[1] + 1).every(isRest)) {
    const s = starts(M), a = s[g[0]], b = s[g[1]] + M.ev[g[1]].len;
    put(tune, m, a, b, restsFor(tune, phase(tune, m) + a, b - a));
    i = g[0];
  }
  if (silent(M.ev)) { M.ev = [rest(cap(tune, m))]; i = 0; }
  tidy(tune);
  return { m, i };
}

/** Three in the time of two, starting here; what was here stays as its first note. In a triplet
    already, back to its first two notes. False when it doesn't fit in the measure. */
export function triplet(tune, pos, d) {
  const M = tune.measures[pos.m], s = starts(M), e = M.ev[pos.i], g = group(M, pos.i);
  if (g) {
    const a = s[g[0]], b = s[g[1]] + M.ev[g[1]].len, v = valueOf((b - a) / 2);
    if (!v) return false;
    put(tune, pos.m, a, b, [0, 1].map((k) => ({ len: (b - a) / 2, ...v, p: M.ev[g[0] + k].p, ...carried(M.ev[g[0] + k]) })));
    tidy(tune);
    return true;
  }
  const t = s[pos.i];
  if (d < 12 || t + 2 * d > cap(tune, pos.m)) return false;
  put(tune, pos.m, t, t + 2 * d, ['s', 'm', 'e'].map((tup, k) => ({ len: d * 2 / 3, d, dots: 0, p: k ? [] : e.p, tup, ...(k ? {} : carried(e)) })));
  tidy(tune);
  return true;
}

/** Ties a note to the next one, or lets it go. False when the next isn't the same pitch. */
export function tie(tune, pos) {
  const e = at(tune, pos);
  if (e.tie) { delete e.tie; return true; }
  if (isRest(e) || !sameNext(tune, pos)) return false;
  e.tie = true;
  return true;
}

/** How a line or space reads just before a place: the key signature, and any accidental earlier
    in the measure, in either voice of the staff. */
export function readsAs(tune, { m, i }, n) {
  const { whole = tune, v = 0 } = tune, head = headOf(whole, v), now = starts(tune.measures[m])[i];
  let a = keyAlter(tune.key, n), last = -1;
  for (const w of whole.lines?.[head]?.voice ? [head, head + 1] : [head]) {
    let t = 0;
    for (const [k, e] of evOf(whole.measures[m], w).entries()) {
      if (w === v ? k >= i : t >= now) break;
      for (const x of e.p) if (x.n === n && t >= last) { a = x.a; last = t; }
      t += e.len;
    }
  }
  return a;
}

/* Changes a note's pitches, and the notes it's tied to with it. fn: pitches → pitches. */
export function repitch(tune, pos, fn) {
  const chain = [pos];
  for (let q = pos; at(tune, q).tie;) { q = next(tune, q); chain.push(q); }
  for (let q = prev(tune, pos); q && at(tune, q).tie; q = prev(tune, q)) chain.unshift(q);
  const p = fn(at(tune, pos).p.map((x) => ({ ...x })));
  if (!p || !p.every((x) => within(tune, x.n) && Math.abs(x.a) <= 2)) return false;
  for (const q of chain) at(tune, q).p = p.map((x) => ({ ...x }));
  tidy(tune);
  return true;
}
/** Up or down by lines and spaces (7: an octave, which keeps its accidental). */
export const move = (tune, pos, by) => repitch(tune, pos, (p) => p.map((x) => ({ n: x.n + by, a: by % 7 ? readsAs(tune, pos, x.n + by) : x.a })));
/** Sharp (1), flat (-1) or natural (0) on its top note; the same again takes it off. */
export const accidental = (tune, pos, a) => repitch(tune, pos, (p) => {
  const x = p.at(-1);
  x.a = x.a === a && a ? readsAs(tune, pos, x.n) === a ? 0 : readsAs(tune, pos, x.n) : a;
  return p;
});
/** Another pitch at the same time, or takes it out if it's there. */
export const addPitch = (tune, pos, x) => repitch(tune, pos, (p) => {
  const same = p.findIndex((y) => y.n === x.n);
  if (same < 0) p.push(x); else if (p.length > 1) p.splice(same, 1);
  return p.sort((u, v) => u.n - v.n);
});
/** The letter (0 C .. 6 B) nearest a line or space. */
export function nearest(letter, to, tune = {}) {
  const n = to + ((letter - to % 7 + 10) % 7) - 3, [low, high] = range(tune);
  return n < low ? n + 7 : n > high ? n - 7 : n;
}

/* ---- Measures ---- */

/** An empty measure before measure m (after the last, when m is one more). It doesn't come before
    a pickup or between the halves of a split one. Returns where it went. */
export function addMeasure(tune, m) {
  const to = m === 0 && tune.pickup ? 1 : tune.measures[m]?.cont ? m + 1 : m;
  tune.measures.splice(to, 0, blank(tune, full(tune)));
  tidyAll(tune);
  return to;
}
export function deleteMeasure(tune, m) {
  if (m === 0) tune.pickup = 0;
  delete tune.measures[m + 1]?.cont;
  tune.measures.splice(m, 1);
  if (!tune.measures.length) grow(tune);
  tidyAll(tune);
}

/** A measure's own length (ticks); the time signature's again when it's the same. */
export function resize(tune, m, len) {
  const M = tune.measures[m], was = cap(tune, m), ph = phase(tune, m);
  if (len < 6 || len === was) return;
  for (const L of every(tune)) {
    const N = L.measures[m];
    if (len > was && !silent(N.ev)) { N.ev.push(...restsFor(tune, ph + was, len - was)); continue; }
    put(L, m, len, was, []);
    let t = 0;
    N.ev = N.ev.filter((e) => { t += e.len; return t <= len; });
    if (silent(N.ev)) N.ev = [rest(len)];
  }
  M.chords = M.chords.filter((c) => c.t < len);
  if (len === full(tune)) delete M.len; else M.len = len;
  tidyAll(tune);
}

/** The notes before the first full measure: ticks, or 0 for none. */
export function setPickup(tune, len) {
  if (len === tune.pickup) return;
  if (!tune.pickup) tune.measures.unshift(blank(tune, len, true));
  else if (!len) {
    if (isBlank(tune.measures[0]) && tune.measures.length > 1) tune.measures.shift();
    else resize(tune, 0, full(tune));
  } else resize(tune, 0, len);
  tune.pickup = len;
  tidyAll(tune);
}

/* Is a time in a measure inside a triplet? */
const inTriplet = (M, t) => { const i = indexAt(M, t), g = group(M, i); return !!g && starts(M)[g[0]] !== t; };
/** Makes something begin at a time in a measure: a note that's held over it goes on from there, tied. */
export function cut(tune, m, t) {
  const M = tune.measures[m], i = indexAt(M, t), from = starts(M)[i], e = M.ev[i];
  if (from === t) return;
  const bits = [[from, t - from], [t, from + e.len - t]].flatMap(([a, len]) => restsFor(tune, phase(tune, m) + a, len));
  M.ev.splice(i, 1, ...bits.map((b, k) => ({ ...b, p: e.p.map((x) => ({ ...x })), ...(!isRest(e) && (e.tie || k < bits.length - 1) ? { tie: true } : {}), ...(k ? onward(e) : carried(e)) })));
}

/** Splits a measure in two before an event of a line, for a repeat in the middle of it (its repeat
    back and ending stay with the first half), or joins the two halves again. False when it can't. */
export function split(from, { m, i }) {
  const tune = from.whole || from, M = tune.measures[m];
  const first = M.cont ? m - 1 : tune.measures[m + 1]?.cont ? m : -1;
  if (first >= 0) {
    const A = tune.measures[first], la = cap(tune, first), lb = cap(tune, first + 1), [B] = tune.measures.splice(first + 1, 1);
    const join = (a, b) => {
      const list = [[a, la, 0], [b, lb, la]].flatMap(([ev, l, ph]) => (ev.some((e) => !e.full) ? ev : restsFor(tune, ph, l)));
      return list.every(isRest) ? [rest(la + lb)] : list;
    };
    A.ev = join(A.ev, B.ev);
    if (A.lines) A.lines = A.lines.map((ev, k) => join(ev, B.lines[k]));
    A.chords.push(...B.chords.map((c) => ({ ...c, t: c.t + la })));
    if (la + lb === full(tune)) delete A.len; else A.len = la + lb;
    if (B.re) A.re = true;
    if (B.end) A.end ||= B.end;
    tidyAll(tune);
    return true;
  }
  const t = starts(from.measures[m])[i], size = cap(tune, m), lines = every(tune);
  if (!t || (m === 0 && tune.pickup) || lines.some((L) => inTriplet(L.measures[m], t))) return false;
  const B = blank(tune, size - t, true);
  B.cont = true;
  B.chords = M.chords.filter((c) => c.t >= t).map((c) => ({ ...c, t: c.t - t }));
  M.chords = M.chords.filter((c) => c.t < t);
  lines.forEach((L, v) => {
    cut(L, m, t);
    const N = L.measures[m], ev = N.ev.splice(indexAt(N, t));
    if (silent(N.ev)) N.ev = [rest(t)];
    if (silent(ev)) return;
    if (v) B.lines[v - 1] = ev; else B.ev = ev;
  });
  M.len = t;
  tune.measures.splice(m + 1, 0, B);
  return true;
}

export function toggleRepeat(tune, m, which) {
  const M = tune.measures[m];
  if (M[which]) delete M[which]; else M[which] = true;
}
/** Marks a measure as in the first or second ending (or neither, the same again). A first ending
    goes back: it gets the repeat, moved along as the ending grows. */
export function setEnding(tune, m, n) {
  const M = tune.measures[m];
  if (M.end === n) delete M.end; else M.end = n;
  if (n !== 1) return;
  let b = m;
  while (tune.measures[b + 1]?.end === 1) b++;
  if (M.end === 1) {
    for (let k = m; k >= 0 && tune.measures[k].end === 1; k--) delete tune.measures[k].re;
    tune.measures[b].re = true;
  } else {
    delete M.re;
    if (tune.measures[m - 1]?.end === 1) tune.measures[m - 1].re = true;
  }
}

/* A measure a player counts as short because the pickup makes up for it (before a repeat, at an
   ending or at the end), or one half of a split one. The rest with their own length are crooked,
   and written with a time signature. */
export function crooked(tune, m) {
  const M = tune.measures[m], N = tune.measures[m + 1];
  if (!M.len || M.cont || N?.cont || (m === 0 && tune.pickup)) return false;
  return !((M.re || !N || (M.end && M.end !== N.end)) && M.len + tune.pickup === full(tune));
}

/* Writes a run of events from a place on, over what's there, barred again. Returns the place after.
   What's tied or slurred into the next one isn't yet, along the way, so it's tidied when it's done. */
function pour(tune, pos, stream) {
  for (let k = 0; k < stream.length; k++) {
    const e = stream[k];
    if (e.tup === 's') {
      let j = k, len = 0;
      do len += stream[j].len; while (stream[j++].tup !== 'e' && j < stream.length);
      const t0 = starts(tune.measures[pos.m])[pos.i];
      if (t0 + len <= cap(tune, pos.m)) {
        put(tune, pos.m, t0, t0 + len, stream.slice(k, j).map((x) => ({ ...x, p: x.p.map((y) => ({ ...y })) })));
        pos = after(tune, { m: pos.m, i: indexAt(tune.measures[pos.m], t0 + len - 1) });
        k = j - 1;
        continue;
      }
      // A triplet a barline would cut is let go as two notes.
      for (const x of stream.slice(k, k + 2)) pos = lay(tune, pos, { ...(valueOf(len / 2) || { d: 24, dots: 0 }), p: x.p, ...carried(x) }, true).next;
      k = j - 1;
      continue;
    }
    const bits = e.full ? restsFor(tune, 0, e.len) : [e];
    for (const b of bits) {
      const w = lay(tune, pos, { d: b.d, dots: b.dots, p: b.p, ...carried(b) }, true);
      if (b.tie) at(tune, prev(tune, w.next)).tie = true;
      pos = w.next;
    }
  }
  return pos;
}

/** Another time signature: the notes stay as long and are barred again; repeats stay where a
    barline still falls. */
export function setTime(tune, time) {
  if (String(time) === String(tune.time)) return;
  const old = tune.measures.slice(), pickup = tune.pickup, streams = every(tune).map((L) => L.measures.flatMap((M) => M.ev));
  const ends = [], chords = [];
  let t = 0;
  old.forEach((M, m) => {
    const len = cap(tune, m);
    ends.push({ a: t, b: t + len, M });
    M.chords.forEach((c) => chords.push({ t: t + c.t, name: c.name }));
    t += len;
  });
  const total = t;
  tune.time = time;
  tune.pickup = pickup && pickup < full(tune) ? pickup : 0;
  tune.measures = tune.pickup ? [blank(tune, tune.pickup, true)] : [];
  const many = Math.max(1, Math.ceil((total - tune.pickup) / full(tune)));
  // A tune with nothing in it keeps its number of measures.
  const empty = old.every(isBlank);
  for (let k = 0; k < (empty ? old.length - (pickup ? 1 : 0) : many); k++) grow(tune);
  if (empty) { old.forEach((M, m) => { for (const k of ['rs', 're', 'end']) if (M[k] && tune.measures[m]) tune.measures[m][k] = M[k]; }); return; }
  streams.forEach((stream, v) => pour(line(tune, v), { m: 0, i: 0 }, stream));
  while (tune.measures.length > 1 && tune.measures.length > many + (tune.pickup ? 1 : 0) && isBlank(tune.measures.at(-1))) tune.measures.pop();
  tidyAll(tune);
  t = 0;
  const lines = every(tune);
  tune.measures.forEach((M, m) => {
    const a = t, b = t + cap(tune, m);
    M.chords = chords.filter((c) => c.t >= a && c.t < b).map((c) => ({ t: c.t - a, name: c.name }));
    for (const { measures: { [m]: N } } of lines) {
      if (silent(N.ev)) { N.ev = [rest(cap(tune, m))]; continue; }
      // Rests made anew, to keep to the new beat.
      const s = starts(N), out = [];
      for (let i = 0; i < N.ev.length; i++) {
        const from = i;
        while (i < N.ev.length && isRest(N.ev[i]) && !N.ev[i].tup) i++;
        if (i > from) out.push(...restsFor(tune, phase(tune, m) + s[from], (s[i] ?? cap(tune, m)) - s[from]));
        if (N.ev[i]) out.push(N.ev[i]);
      }
      N.ev = out;
    }
    if (ends.some((x) => x.M.rs && x.a === a)) M.rs = true;
    if (ends.some((x) => x.M.re && x.b === b)) M.re = true;
    const e = ends.find((x) => x.M.end && x.a <= a && x.b > a);
    if (e) M.end = e.M.end;
    t = b;
  });
}

/* ---- A stretch of a tune: from one place to another, the last one included ---- */

export const before = (p, q) => p.m < q.m || (p.m === q.m && p.i < q.i);
/** From one place to another, whichever comes first, with any triplet at an end whole: [first, last]. */
export function stretch(tune, p, q) {
  const [a, b] = before(q, p) ? [q, p] : [p, q];
  return [{ m: a.m, i: group(tune.measures[a.m], a.i)?.[0] ?? a.i }, { m: b.m, i: group(tune.measures[b.m], b.i)?.[1] ?? b.i }];
}
/** Every place in it. */
export function places(tune, a, b) {
  const out = [];
  for (let q = a; q; q = next(tune, q)) { out.push(q); if (!before(q, b)) break; }
  return out;
}
/** All of a measure. */
export const measureAt = (tune, m) => [{ m, i: 0 }, { m, i: tune.measures[m].ev.length - 1 }];
/* A pickup, or half of a measure split in two. */
const half = (tune, m) => (m === 0 && !!tune.pickup) || !!tune.measures[m].cont || !!tune.measures[m + 1]?.cont;
/** Is it whole measures? */
export const isWhole = (tune, a, b) => a.i === 0 && b.i === tune.measures[b.m].ev.length - 1;

/* Its ticks in each of its measures: [{ m, from, to }]. */
function ticks(tune, a, b) {
  const out = [];
  for (let m = a.m; m <= b.m; m++) {
    const M = tune.measures[m], s = starts(M), j = m === b.m ? b.i : M.ev.length - 1;
    out.push({ m, from: s[m === a.m ? a.i : 0], to: s[j] + M.ev[j].len });
  }
  return out;
}

/** It as plain data, to paste: { time, len, ev, chords: [{ t, name }] }, and when it's whole
    measures, bars: each one's { ev, chords, len? }. The chords go with the first line only. */
export function copy(tune, a, b) {
  const ev = [], chords = [], span = ticks(tune, a, b);
  let len = 0;
  for (const { m, from, to } of span) {
    const M = tune.measures[m], s = starts(M);
    M.ev.forEach((e, i) => { if (s[i] >= from && s[i] < to) ev.push(e); });
    M.chords.forEach((c) => { if (c.t >= from && c.t < to) chords.push({ t: len + c.t - from, name: c.name }); });
    len += to - from;
  }
  const with1 = (x) => (tune.whole ? {} : { chords: x });
  const out = structuredClone({ time: tune.time, len, ev, ...with1(chords) }), lasts = [out.ev.at(-1)];
  if (isWhole(tune, a, b) && !span.some(({ m }) => half(tune, m))) {
    out.bars = structuredClone(tune.measures.slice(a.m, b.m + 1).map((M) => ({ ev: M.ev, ...with1(M.chords), ...(M.len ? { len: M.len } : {}) })));
    lasts.push(out.bars.at(-1).ev.at(-1));
  }
  // A tie or a slur doesn't reach out of it.
  for (const e of lasts) { delete e.tie; delete e.slur; }
  return out;
}

/** Puts a copy at a place, over what's there; whole measures at the start of a measure go over
    whole measures. Notes off this staff's range move by octaves. Returns { a, b, next }: where it is,
    and the place after it. */
export function paste(tune, pos, clip) {
  if (!clip.ev.every((e) => pitches(e).every((x) => within(tune, x.n)))) {
    clip = structuredClone(clip);
    const list = [...clip.ev, ...(clip.bars || []).flatMap((x) => x.ev)], all = octaves(list.flatMap(pitches), topOf(tune));
    for (const e of list) repitched(e, (x) => ({ n: x.n + (all ?? octaves([x], topOf(tune))), a: x.a }));
  }
  const bars = !pos.i && String(clip.time) === String(tune.time) ? clip.bars : null;
  if (bars?.every((x, k) => pos.m + k >= tune.measures.length || !half(tune, pos.m + k))) {
    bars.forEach((x, k) => {
      if (pos.m + k >= tune.measures.length) grow(tune);
      resize(tune.whole || tune, pos.m + k, x.len || full(tune));
      const M = tune.measures[pos.m + k];
      M.ev = structuredClone(x.ev);
      if (x.chords && !tune.whole) M.chords = structuredClone(x.chords);
    });
    tidy(tune);
    const b = measureAt(tune, pos.m + bars.length - 1)[1];
    return { a: { m: pos.m, i: 0 }, b, next: after(tune, b) };
  }
  const M = tune.measures[pos.m], i = group(M, pos.i)?.[0] ?? pos.i, from = starts(M)[i];
  const end = pour(tune, { m: pos.m, i }, clip.ev);
  for (let m = pos.m, t = from, done = 0; clip.chords && !tune.whole && done < clip.len; m++, t = 0) {
    const N = tune.measures[m], a = t, was = done, take = Math.min(clip.len - done, cap(tune, m) - t);
    const here = clip.chords.filter((c) => c.t >= was && c.t < was + take).map((c) => ({ t: c.t - was + a, name: c.name }));
    N.chords = [...N.chords.filter((c) => c.t < a || c.t >= a + take), ...here].sort((x, y) => x.t - y.t);
    done += take;
  }
  tidy(tune);
  return { a: { m: pos.m, i: indexAt(M, from) }, b: prev(tune, end), next: end };
}

/** Empties it: rests as long, and in whole measures no chords either. Returns where it begins. */
export function clear(tune, a, b) {
  const whole = isWhole(tune, a, b);
  let first = null;
  for (const { m, from, to } of ticks(tune, a, b)) {
    const M = tune.measures[m];
    if (whole) M.ev = [rest(cap(tune, m))]; else put(tune, m, from, to, restsFor(tune, phase(tune, m) + from, to - from));
    if (whole && !tune.whole) M.chords = [];
    if (silent(M.ev)) M.ev = [rest(cap(tune, m))];
    first ??= { m, i: indexAt(M, from) };
  }
  tidy(tune);
  return first;
}

/** Up or down by lines and spaces, sharps and flats kept as they were to the key. False when it
    would go off the page. */
export function moveAll(tune, a, b, by) {
  const list = places(tune, a, b).map((q) => at(tune, q)).filter((e) => !isRest(e));
  const to = (x) => { const n = x.n + by, bent = x.a - keyAlter(tune.key, x.n), k = keyAlter(tune.key, n); return { n, a: Math.abs(k + bent) > 2 ? k : k + bent }; };
  if (!list.length || !list.every((e) => pitches(e).every((x) => within(tune, x.n + by)))) return false;
  for (const e of list) repitched(e, to);
  tidy(tune);
  return true;
}

/** Another clef for the staff line v is on. The notes sound as they did, or octaves from it if that
    would be off its page. False when nothing fits. */
export function setClef(tune, clef, v = 0) {
  const head = headOf(tune, v), on = head ? tune.lines[head - 1] : tune;
  const list = every(tune).filter((L, k) => headOf(tune, k) === head).flatMap((L) => L.measures.flatMap((M) => M.ev)), by = octaves(list.flatMap(pitches), CLEFS[clef].top);
  if (by === undefined) return false;
  if (clef === 'treble') delete on.clef; else on.clef = clef;
  for (const e of list) repitched(e, (x) => ({ n: x.n + by, a: x.a }));
  return true;
}

/* ---- Another key ---- */

/** Another key signature: what's written stays on its lines and spaces, and reads as the new key
    does. A note that had its own sharp, flat or natural keeps it. */
export function setKey(tune, key, mode) {
  for (const L of every(tune)) for (const M of L.measures) for (const e of M.ev) for (const x of pitches(e)) if (x.a === keyAlter(tune.key, x.n)) x.a = keyAlter(key, x.n);
  tune.key = key;
  tune.mode = mode;
  tidyAll(tune);
}

/* A pitch or chord letter moved by steps (letters) and semis (semitones), spelled again if that
   takes more than a double sharp or flat. */
export function shift({ n, a }, steps, semis) {
  const to = midi({ n, a }) + semis;
  const [as, ...other] = [0, 1, -1, 2, -2].map((k) => ({ n: n + steps + k, a: to - midi({ n: n + steps + k, a: 0 }) }));
  return Math.abs(as.a) <= 2 ? as : other.sort((x, y) => Math.abs(x.a) - Math.abs(y.a))[0];
}

/** The whole tune in another key, chords too: the nearer way, unless only the other keeps it near
    the staff (in treble clef, G3 to G6: a fiddle's). False when neither fits on the page. */
export function transpose(tune, key) {
  const f = key - tune.key;
  if (!f) return true;
  const semis = ((7 * f) % 12 + 12) % 12, steps = ((4 * f) % 7 + 7) % 7;
  const ways = [[steps, semis], [steps - 7, semis - 12]].sort((u, v) => Math.abs(u[1]) - Math.abs(v[1]));
  const lines = every(tune).map((L) => ({ list: L.measures.flatMap((M) => M.ev), range: range(L) }));
  const fits = ([by], under, over) => lines.every(({ list, range: [low, high] }) => list.flatMap(pitches).every(({ n }) => n + by >= low + under && n + by <= high - over));
  const way = ways.find((w) => fits(w, 1, 3)) || ways.find((w) => fits(w, 0, 0));
  if (!way) return false;
  for (const { list } of lines) for (const e of list) repitched(e, (x) => shift(x, ...way));
  for (const M of tune.measures) {
    for (const c of M.chords) {
      c.name = c.name.replace(/^([A-G])([#b]?)|\/([A-G])([#b]?)$/g, (all, r, ra, b, ba) => {
        const x = shift({ n: 28 + 'CDEFGAB'.indexOf(r || b), a: { '#': 1, b: -1 }[ra || ba] || 0 }, ...way);
        // Chords are named plainly: Bb, not A#; E, not Fb.
        const plain = Math.abs(x.a) > 1 || 'E#B#FbCb'.includes('CDEFGAB'[x.n % 7] + (x.a > 0 ? '#' : x.a < 0 ? 'b' : ' ')) ? spell(midi(x), key, tune.mode) : x;
        return `${b ? '/' : ''}${'CDEFGAB'[plain.n % 7]}${plain.a > 0 ? '#' : plain.a < 0 ? 'b' : ''}`;
      });
    }
  }
  tune.key = key;
  tidyAll(tune);
  return true;
}
/** A semitone (midi) as a key would spell it: in C, C# Eb F# Ab Bb; in A minor G#; in D, F and C natural. */
export function spell(m, key, mode = 'major') {
  // Around the circle of fifths (C 0, G 1, F -1), from what's flatter than the key to what's sharper.
  let q = key - (mode === 'minor' || mode === 'dorian' ? 3 : 4);
  while ((q * 7 - m) % 12) q++;
  const a = Math.floor((q + 1) / 7), k = ((q * 4) % 7 + 7) % 7;
  // A double sharp or flat is plainer as a natural.
  if (Math.abs(a) > 1) return { n: STEP_PC.indexOf(((m % 12) + 12) % 12) + (Math.floor(m / 12) - 1) * 7, a: 0 };
  return { n: k + ((m - a - STEP_PC[k]) / 12 - 1) * 7, a };
}

/* ---- Chord symbols ---- */

/* What a chord can be: how it's typed (the first way is how it's shown) → its MusicXML kind and its notes. */
export const KINDS = [
  ['major', ['', 'maj', 'M'], [0, 4, 7]], ['minor', ['m', 'min', '-'], [0, 3, 7]],
  ['dominant', ['7'], [0, 4, 7, 10]], ['major-seventh', ['maj7', 'M7'], [0, 4, 7, 11]], ['minor-seventh', ['m7', 'min7', '-7'], [0, 3, 7, 10]],
  ['diminished', ['dim', 'o', '°'], [0, 3, 6]], ['diminished-seventh', ['dim7', 'o7', '°7'], [0, 3, 6, 9]], ['half-diminished', ['m7b5', 'ø'], [0, 3, 6, 10]],
  ['augmented', ['aug', '+'], [0, 4, 8]], ['suspended-fourth', ['sus4', 'sus'], [0, 5, 7]], ['suspended-second', ['sus2'], [0, 2, 7]],
  ['major-sixth', ['6'], [0, 4, 7, 9]], ['minor-sixth', ['m6'], [0, 3, 7, 9]], ['dominant-ninth', ['9'], [0, 4, 7, 10, 14]], ['power', ['5'], [0, 7]],
];
/** A chord as typed ("d", "Bbm7", "D/F#") → { name, root, kind, bass }, or null. */
export function chordOf(text) {
  const m = /^([A-Ga-g])([#♯b♭]?)([^/]*)(?:\/([A-Ga-g])([#♯b♭]?))?$/.exec(String(text).trim().replace(/\s+/g, ''));
  if (!m) return null;
  const alter = (s) => (s ? /[#♯]/.test(s) ? 1 : -1 : 0);
  const kind = KINDS.find(([, ways]) => ways.includes(m[3]));
  if (!kind) return null;
  const root = { step: m[1].toUpperCase(), alter: alter(m[2]) };
  const bass = m[4] ? { step: m[4].toUpperCase(), alter: alter(m[5]) } : null;
  const say = (x) => x.step + (x.alter > 0 ? '#' : x.alter < 0 ? 'b' : '');
  return { name: say(root) + kind[1][0] + (bass ? `/${say(bass)}` : ''), root, kind: kind[0], bass };
}
/** Puts a chord at a time (ticks) in a measure ('' takes it off). False when it isn't one. */
export function setChord(tune, { m, t }, text) {
  const M = tune.measures[m], c = text.trim() ? chordOf(text) : null;
  if (text.trim() && !c) return false;
  M.chords = M.chords.filter((x) => x.t !== t);
  if (c) M.chords.push({ t, name: c.name });
  M.chords.sort((a, b) => a.t - b.t);
  return true;
}
export const chordAt = (tune, { m, t }) => tune.measures[m].chords.find((c) => c.t === t)?.name || '';
/** The beat after a time in a measure, for the next chord (null at the end of the tune). */
export function nextBeat(tune, { m, t }) {
  const beat = beatOf(tune), ph = phase(tune, m), to = (Math.floor((t + ph) / beat) + 1) * beat - ph;
  if (to < cap(tune, m)) return { m, t: to };
  return m + 1 < tune.measures.length ? { m: m + 1, t: 0 } : null;
}

/* ---- Playing ---- */

/** The measures in the order they're played, repeats and endings taken. */
export function order(tune) {
  const out = [];
  let start = 0, pass = 1;
  const M = tune.measures;
  for (let m = 0; m < M.length && out.length < 4000;) {
    if (M[m].rs && start !== m) { start = m; pass = 1; }
    if (M[m].end && M[m].end !== pass) { m++; continue; }
    out.push(m);
    if (M[m].re && pass === 1) { pass = 2; m = start; continue; }
    if (M[m].re || (M[m].end === 2 && M[m + 1]?.end !== 2)) { start = m + 1; pass = 1; }
    m++;
  }
  return out;
}
