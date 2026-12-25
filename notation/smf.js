/* A MIDI file (a Standard MIDI File): what's in one, and one from what's to be in it. Only its bytes: what they are as music
   is midifile.js's. Pure, like tune.js. */

/* Older ones aren't in UTF-8: those that are mostly more than letters are Japanese. */
function text(bytes) {
  const odd = bytes.reduce((n, b) => n + (b > 127), 0);
  for (const kind of ['utf-8', ...(odd > bytes.length / 3 ? ['shift_jis'] : [])]) { try { return new TextDecoder(kind, { fatal: true }).decode(bytes); } catch { /* it isn't that */ } }
  return new TextDecoder('windows-1252').decode(bytes);
}

/* One of its tracks, from one place in the bytes to another, or as far as it makes sense; says(what, x) is for what it says of all of them, and per how
   many ticks a quarter note has. */
function track(bytes, at, end, per, says) {
  const out = { name: '', notes: [], words: [], sounds: new Map(), loud: new Map() }, open = new Map();
  let t = 0, running = 0;
  const long = () => { let n = 0; for (let k = 0, more = true; more && k < 4 && at < end; k++) { const b = bytes[at++]; n = n * 128 + (b & 127); more = b > 127; } return n; };
  const meta = {
    0x01: (data) => out.words.push({ t, text: text(data), said: true }),
    0x03: (data) => { out.name ||= text(data).replace(/\0/g, '').trim(); },
    0x05: (data) => out.words.push({ t, text: text(data) }),
    0x51: ([a, b, c]) => { const us = (a << 16) + (b << 8) + c; if (us) says('tempos', { t, q: 60e6 / us }); },
    0x58: ([n, d]) => says('times', { t, time: [n, 2 ** d] }),
    0x59: ([sf, minor]) => { const key = sf > 127 ? sf - 256 : sf; if (Math.abs(key) < 8) says('keys', { t, key, mode: minor === 1 ? 'minor' : 'major' }); },
  };
  while (at < end) {
    t += long();
    const b = bytes[at];
    if (b === 0xFF) {
      const type = bytes[at + 1];
      at += 2;
      const size = long(), data = bytes.subarray(at, at += size);
      if (type === 0x2F) break;
      if (Object.hasOwn(meta, type) && data.length === size) meta[type](data);
      continue;
    }
    if (b === 0xF0 || b === 0xF7) { at++; const size = long(); at += size; continue; }
    if (b > 127) { running = b; at++; }
    const kind = running >> 4, ch = running & 15, x = bytes[at++], y = kind === 12 || kind === 13 ? 0 : bytes[at++], id = ch * 128 + x;
    if (!kind || kind === 15 || !(x < 128 && y < 128)) break;
    if (kind === 9 && y) {
      const note = { t, end: null, key: x, loud: y, ch };
      out.notes.push(note);
      if (open.has(id)) open.get(id).push(note); else open.set(id, [note]);
    } else if (kind === 8 || kind === 9) {
      // Of two of the same key, the one just started isn't the one that ends; one that's been going a while is inside the other.
      const list = open.get(id) || [], note = list.length > 1 && t - list.at(-1).t >= per / 8 ? list.pop() : list.shift();
      if (note) note.end = t;
    }
    else if (kind === 12 && !out.sounds.has(ch)) out.sounds.set(ch, x);
    else if (kind === 11 && x === 7 && !out.loud.has(ch)) out.loud.set(ch, y);
  }
  for (const note of out.notes) note.end ??= t;
  return out;
}

/** What's in one: { per (how many of its ticks are in a quarter note), tracks: [{ name, notes: [{ t, end, key, loud, ch }], words: [{ t, text,
    said: it's any text, not a lyric }], sounds and loud: Map(ch → its program from 0, and its volume to 127) }], tempos: [{ t, q (quarter notes a minute) }],
    times: [{ t, time }], keys: [{ t, key, mode }] }, each t in ticks from the start. Null when it isn't one. */
export function readMidi(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), is = (id, k) => [...id].every((c, j) => bytes[k + j] === c.charCodeAt(0));
  // Some are in a wrapper, with this a little way in.
  let at = 0;
  while (at < 64 && !is('MThd', at)) at++;
  if (at + 14 > bytes.length || !is('MThd', at)) return null;
  const split = view.getInt16(at + 12), out = { per: split > 0 ? split : (-(split >> 8) * (split & 255)) / 2 || 480, tracks: [], tempos: [], times: [], keys: [] };
  at += 8 + view.getUint32(at + 4);
  while (at + 8 <= bytes.length) {
    const size = view.getUint32(at + 4), from = at + 8, to = Math.min(bytes.length, from + size);
    if (is('MTrk', at)) out.tracks.push(track(bytes, from, to, out.per, (what, x) => out[what].push(x)));
    at = from + size;
  }
  // In frames a second, a quarter note is half a second.
  if (split < 0) out.tempos = [];
  for (const list of [out.tempos, out.times, out.keys]) list.sort((a, b) => a.t - b.t);
  return out;
}

/* A number in so many bytes, and in as many as it takes. */
const number = (x, many) => Array.from({ length: many }, (_, k) => Math.floor(x / 256 ** (many - 1 - k)) & 255);
function long(x) { const out = [x & 127]; while ((x >>= 7)) out.unshift((x & 127) | 128); return out; }
/** Something a file says, as an event: its type and its bytes, or its text. */
export const saying = (type, data) => { const bytes = typeof data === 'string' ? [...new TextEncoder().encode(data)] : data; return [0xFF, type, ...long(bytes.length), ...bytes]; };
/** One with these tracks, each a list of [t, an event's bytes], those at the same time in the order they're to be in. */
export function writeMidi(per, tracks) {
  const chunk = (id, data) => [...[...id].map((c) => c.charCodeAt(0)), ...number(data.length, 4), ...data];
  const written = tracks.map((list) => {
    const data = [];
    let was = 0;
    for (const [t, event] of [...list].sort((a, b) => a[0] - b[0])) { data.push(...long(t - was), ...event); was = t; }
    return chunk('MTrk', [...data, 0, ...saying(0x2F, [])]);
  });
  return new Uint8Array([...chunk('MThd', [...number(1, 2), ...number(tracks.length, 2), ...number(per, 2)]), ...written.flat()]);
}
