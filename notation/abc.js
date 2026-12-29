/* ABC (abcnotation.com): the text old-time and Irish tunes are passed around as, to a tune and from
   one. Reading it makes the parts a tune is put together from, as a MusicXML file has them (read.js).
   Pure, like tune.js. */
import { every, Q, strummed, VALUES, MODES, CLEFS, DOWN, MOST_BELOW, KINDS, chordOf, keyAlter, valueOf, line, starts, isRest, cap, lastUsed, crooked, ownTime, perLine, timeAt, keyAt, modeAt, tempoAt, beatOf, tonic, keyName, clefAt, onDrums, timesOf, group, groupStarts, ratio, canGroup } from './tune.js';
import { jumpFrom, signFrom, jumpText, endingFrom } from './form.js';
import { DYNAMICS, headIn, marksFrom } from './marks.js';
import { LEVEL, SOUNDS, HITS, STRUM, BODY, soundFrom, soundCalled, drumsIn } from './sounds.js';
import { staves, keyless, nothing } from './staves.js';
import { tuneFrom, takeDrums } from './read.js';
import { beams } from './beams.js';
import { chartIn } from './chart.js';

const LETTERS = 'CDEFGAB', WHOLE = 4 * Q;

/* ---- What its fields say ---- */

/* Accents, as TeX has them: \'e. */
const ACCENTS = { "'": '\u0301', '`': '\u0300', '^': '\u0302', '"': '\u0308', '~': '\u0303', '=': '\u0304', c: '\u0327', v: '\u030c', u: '\u0306' };
const OTHERS = { ss: 'ß', ae: 'æ', AE: 'Æ', oe: 'œ', OE: 'Œ', aa: 'å', AA: 'Å', '/o': 'ø', '/O': 'Ø' };
const plain = (s) => s.replace(/\\(ss|ae|AE|oe|OE|aa|AA|\/o|\/O)/g, (all, x) => OTHERS[x]).replace(/\\(['`^"~=cvu])([A-Za-z])/g, (all, x, letter) => (letter + ACCENTS[x]).normalize('NFC'))
  .replace(/\\u([0-9a-f]{4})/gi, (all, x) => String.fromCharCode(parseInt(x, 16))).replace(/\\([%&\\])/g, '$1').replace(/\s+/g, ' ').trim();
/* "Soldier's Joy, The" */
const titled = (s) => plain(s).replace(/^(.+), (The|A|An)$/i, '$2 $1');

/* How many fewer sharps a mode has than its major, by its first letters, and what it's called here
   if it is. */
const FEWER = { maj: 0, ion: 0, mix: 1, dor: 2, min: 3, aeo: 3, m: 3, phr: 4, loc: 5, lyd: -1 };
/* A key ("Ador", "D mix", "Gm ^f"): { key, mode ('' when it isn't one of ours), alter(n) }. */
function keyFrom(text) {
  if (/^hp/i.test(text)) return keyFrom('Amix');
  const [said = '', tonic, bent, name = 'maj'] = /^([A-G])([#♯b♭]?)\s*(maj|ion|mix|dor|min|aeo|phr|loc|lyd|m(?![a-z]))?[a-z]*/i.exec(text) || [];
  const fewer = FEWER[name.toLowerCase()], way = tonic ? 'FCGDAEB'.indexOf(tonic.toUpperCase()) - 1 + (bent ? (/[#♯]/.test(bent) ? 7 : -7) : 0) - fewer : 0;
  let key = way > 7 ? way - 12 : way < -7 ? way + 12 : way;
  const rest = text.slice(said.length).replace(/\w+=("[^"]*"|\S*)/g, ''), own = new Map([...rest.matchAll(/(\^{1,2}|_{1,2}|=)([A-Ga-g])/g)].map(([, a, x]) => [LETTERS.indexOf(x.toUpperCase()), bend(a)]));
  const only = /\bexp\b/.test(rest), alter = (n) => own.get(n % 7) ?? (only ? 0 : keyAlter(key, n));
  if (!own.size) return { key, mode: tonic ? Object.keys(MODES).find((k) => MODES[k] === fewer) || '' : '', alter };
  // One of its own making can still be a key there is.
  const same = Array.from({ length: 15 }, (_, k) => k - 7).find((k) => [0, 1, 2, 3, 4, 5, 6].every((n) => keyAlter(k, n) === alter(n))), notes = [0, 1, 2, 3, 4, 5, 6].map(alter);
  key = same ?? (only ? 0 : key);
  return { key, mode: '', alter: (n) => notes[n % 7] };
}
const bend = (a) => ({ '^': 1, '^^': 2, _: -1, __: -2 }[a] || 0);

/* A time signature: "C|", "6/8", "2+3/8", or null for none. */
function timeFrom(text) {
  if (/^C\|/.test(text)) return [2, 2];
  if (/^C/.test(text)) return [4, 4];
  const [, beats, unit] = /^\(?([\d+\s]+)\)?\s*\/\s*(\d+)/.exec(text) || [], sum = beats?.split('+').reduce((t, x) => t + Number(x), 0);
  return sum > 0 && [1, 2, 4, 8, 16, 32].includes(Number(unit)) ? [sum, Number(unit)] : null;
}
const fraction = (text) => { const [, a, b = 1] = /(\d+)(?:\s*\/\s*(\d+))?/.exec(text) || []; return a ? a / b : 0; };
/* How fast, in quarter notes a minute (0 when it only says it in words), and those words. unit: what
   a note without a length is, as part of a whole. */
function tempoFrom(text, unit) {
  const said = /"([^"]*)"/.exec(text)?.[1] || '', [beat, pace] = text.replace(/"[^"]*"/g, '').split('=').map((x) => x.trim());
  const by = pace === undefined ? unit : (beat.match(/\d+\s*\/\s*\d+/g) || []).reduce((t, x) => t + fraction(x), 0) || unit * (fraction(beat) || 1);
  return { said: plain(said), quarters: fraction(pace ?? beat) * by * 4 };
}
/* How fast a kind of tune goes when it doesn't say, the same way. */
const PACES = [[/reel|breakdown|hoedown/i, 180], [/hornpipe|clog/i, 150], [/jig|slide/i, 165], [/waltz|polka|mazurka/i, 120], [/strathspey/i, 110]];
function paceOf(rhythm, [beats, unit]) {
  const pace = PACES.find(([is]) => is.test(rhythm))?.[1] || 0;
  // In 2/4 it's written twice as fast.
  return unit === 4 && beats === 2 && pace > 120 ? pace / 2 : pace;
}

/* What's said of a voice, or with a key: { clef, single (its staff is one line), up (lines and spaces
   from what's written to what it is), name, … }. */
function voiceFrom(text, lost) {
  const out = {}, bare = text.replace(/\w+="[^"]*"/g, ''), say = (key) => new RegExp(`(?:^|\\s)(?:${key})=(?:"([^"]*)"|(\\S+))`).exec(text)?.slice(1).find((x) => x !== undefined);
  const [, clef, , by] = /(?:^|\s)(?:clef=)?(treble|bass|alto|tenor|perc)(\d?)([-+_^]8)?(?=\s|$)/i.exec(bare) || /\sclef=([GCF])(\d?)([-+_^]8)?/i.exec(` ${bare}`) || [];
  if (clef) {
    const is = { g: 'treble', c: 'alto', f: 'bass' }[clef.toLowerCase()] || clef.toLowerCase(), down = /[-_]/.test(by || ''), under = down && DOWN[is];
    out.clef = is === 'perc' ? 'drums' : under || (Object.hasOwn(CLEFS, is) ? is : 'treble');
    out.up = by ? (down ? -7 : 7) : 0;
    if (by && !under) lost.add('the 8 on the clef');
  }
  if (say('stafflines') === '1') out.single = true;
  if (say('octave')) out.up = (out.up || 0) + 7 * (Number(say('octave')) || 0);
  if (say('transpose|t')) out.moved = Number(say('transpose|t')) || 0;
  if (say('name|nm')) out.name = plain(say('name|nm').replace(/\\n/g, ' '));
  if (say('style')) out.style = say('style');
  return out;
}

/* ---- What a note has ---- */

/* Marks, by what they're called between two !s, and by the letters that are short for some of them. */
const MARK = {
  accent: 'accent', '>': 'accent', emphasis: 'accent', marcato: 'strong-accent', '^': 'strong-accent', staccato: 'staccato', tenuto: 'tenuto', upbow: 'up-bow', downbow: 'down-bow',
  trill: 'trill-mark', mordent: 'mordent', lowermordent: 'mordent', turn: 'turn', turnx: 'turn', roll: 'turn', fermata: 'fermata', invertedfermata: 'fermata', slide: 'scoop',
  uppermordent: 'inverted-mordent', pralltriller: 'inverted-mordent', invertedturn: 'inverted-turn', invertedturnx: 'inverted-turn', wedge: 'staccatissimo', open: 'harmonic', arpeggio: 'arpeggiate',
  '/': 'tremolo-1', '//': 'tremolo-2', '///': 'tremolo-3', breath: 'breath-mark', caesura: 'caesura',
  'style=x': 'x', 'style=rhythm': 'slash', 'style=harmonic': 'diamond', ghost: 'parens',
};
const SHORT = { '.': 'staccato', '~': 'roll', H: 'fermata', L: 'accent', M: 'lowermordent', O: 'coda', P: 'uppermordent', S: 'segno', T: 'trill', u: 'upbow', v: 'downbow', J: 'slide', R: 'roll' };
const JUMP = { 'D.C.': 'dc', dacapo: 'dc', 'D.S.': 'ds', fine: 'fine', dacoda: 'to' };
const WEDGE = { '<': '<', crescendo: '<', '>': '>', diminuendo: '>' }, SLIDE = /^(~|-|glissando)([()])$/;

/* A chord symbol as we have it, or null. One we have no name for goes by the nearest that begins it. */
function chordFrom(text, lost) {
  const said = text.replace(/^\((.*)\)$/, '$1').trim(), whole = chordOf(said);
  if (whole) return whole.name;
  const [, root, kind = '', bass = ''] = /^([A-Ga-g][#♯b♭]?)((?:maj|min|dim|aug|sus|add|alt|omit|no|[-mMo+°ø^#♯b♭()\d,])*)(\/[A-Ga-g][#♯b♭]?)?$/.exec(said) || [];
  if (!root) return null;
  lost.add('added notes in chord symbols');
  const near = KINDS.flatMap(([, ways]) => ways).filter((x) => kind.startsWith(x)).sort((a, b) => b.length - a.length)[0] || '';
  return chordOf(root + near + bass)?.name || null;
}

/* Which voices are on a staff together, and which staves are joined: [[[id, …], …], …], from a score
   directive ("{(1 2) 3} 4"), or each by itself. */
function arrange(score, ids) {
  const out = [], left = new Set(ids);
  let part = null, staff = null;
  for (const x of score.match(/[{}()]|[^\s{}()[\]|*]+/g) || []) {
    if (x === '{') part = []; else if (x === '(') staff = [];
    else if (x === '}') { if (part?.length) out.push(part); part = null; } else if (x === ')') { if (staff?.length) (part || out).push(part ? staff : [staff]); staff = null; } else if (left.delete(x)) { if (staff) staff.push(x); else (part || out).push(part ? [x] : [[x]]); }
  }
  // One that isn't in it isn't shown, unless that leaves nothing.
  return out.length ? out : ids.map((id) => [[id]]);
}

/* What's said of where a tune is from, which goes under the music. */
const NOTES = { S: 'Source', B: 'Book', N: 'Notes', H: 'History', Z: 'Transcription' }, ALSO = 'Also called';
const CREDITS = { lyricist: /^(?:words|lyrics)(?: by:?|\s*:)\s*(\S.*)$/i, arranger: /^arr(?:\.|anged(?: by)?)\s*:?\s*(\S.*)$/i, rights: /^((?:copyright|©|\(c\)).*)$/i };

/* ---- A tune's text ---- */

const LENGTH = '(\\d*)(\\/*)(\\d*)', PITCH = "(\\^{1,2}|_{1,2}|=)?([A-Ga-g])([,']*)";
const is = (source) => new RegExp(source, 'y');
const TOKENS = {
  space: is('[\\s`\\\\$*;?@#]+|y[\\d/]*'), field: is('\\[([A-Za-z]):([^\\]]*)\\]'), quoted: is('"((?:[^"\\\\]|\\\\.)*)"'), called: is('!([^!|\\[\\]\\s]+)!|\\+([^+|\\s]+)\\+'),
  grace: is('\\{([^}]*)\\}'), bar: is(':*(?:\\.?\\||\\[\\|)(?:[|\\]:]|\\[(?=\\|))*(\\d[\\d,-]*)?|::+(\\d[\\d,-]*)?'), ending: is('\\[(\\d[\\d,-]*)'), chord: is(`\\[([^\\]|]*)\\]${LENGTH}`),
  group: is('\\((\\d)(?::(\\d*))?(?::(\\d*))?'), over: is('\\(?&\\)?'), tie: is('\\.?-'), slur: is('\\.?\\('), slurred: is('\\)'), bent: is('>+|<+'),
  note: is(PITCH + LENGTH), rest: is(`[zx]${LENGTH}`), rests: is('[ZX](\\d*)'), short: is('[.~H-Wh-w]'), nth: is('[12](?=\\s)'),
};
const lengthOf = (many, halves, by) => (many ? Number(many) : 1) / (by ? Number(by) : 2 ** halves.length);
/* A note's line or space, and how one is written. */
const lineOf = (letter, octave) => 28 + LETTERS.indexOf(letter.toUpperCase()) + (letter > 'Z' ? 7 : 0) + [...octave].reduce((t, x) => t + (x === ',' ? -7 : 7), 0);
const letterOf = (n) => { const high = Math.floor(n / 7) - 4, letter = LETTERS[n % 7]; return high > 0 ? letter.toLowerCase() + "'".repeat(high - 1) : letter + ','.repeat(-high); };

/** { tune, lost } from the text of one tune, as fromXML gives them (read.js). long: the measures with
    barlines left out, which it finds for itself and then reads again. */
export function fromABC(text, long = null) {
  const lost = new Set(), found = new Set(), said = { title: '', composer: '', tempo: 0 }, notes = [], verses = [], voices = new Map(), user = new Map(), drums = new Map();
  /* What there is before the first note is for every voice. */
  const head = { time: [4, 4], unit: 0, key: keyFrom(''), first: {} };
  let v = null, score = '', rhythm = '', on = false, last = '', beamed = false;        // beamed: are the notes that are written together beamed, and no others; v: the voice being written; on: past the header; last: the field before this line

  /* ---- Voices and their measures ---- */

  /* The measure to come: what's said of it goes with its first note. */
  const blank = (more = {}) => ({ layers: [[]], t: 0, len: 0, chords: [], texts: [], ...more });
  function voice(id) {
    if (!voices.has(id)) voices.set(id, { id, time: head.time, unit: head.unit, key: head.key, bars: [], bar: blank(voices.size ? {} : head.first), reads: new Map(), next: {}, more: {}, open: [], loud: [], turns: [], wedges: [], slurs: [], lines: [[]], words: 0, sang: [], ending: 0, added: 0 });
    return voices.get(id);
  }
  const now = () => (v ||= voice([...voices.keys()][0] || '1'));
  /* What's said of a voice, by itself or else by the tune's key. */
  const about = (it, what) => it[what] ?? head.about?.[what] ?? head[what];
  const begun = ({ bar }) => bar.layers.some((x) => x.length);
  /* Another clef for a voice that has music already is only from here on: clef0 is the one it began in. */
  function turn(it, { clef }) {
    const was = about(it, 'clef') || 'treble';
    if (!clef || clef === was || !(it.bars.length || begun(it))) return;
    it.clef0 ||= was;
    it.turns.push({ bar: it.bar, t: it.bar.t, clef });
  }
  /* Says something of the measure this comes before. */
  const say = (what) => { if (on && (v || voices.size)) Object.assign(begun(now()) ? v.next : v.bar, what); else Object.assign(head.first, what); };

  /* Which measure of the text this is, whatever barlines were added. */
  const place = () => `${v.id} ${v.bars.length - v.added}`, free = () => v.free ?? head.free;
  /* How many whole measures a time in one is, or 0 when it's in the middle of one. */
  const wholes = (t) => { const k = Math.round(t / measure(v.time)); return Math.abs(t - k * measure(v.time)) < 0.5 ? k : 0; };
  /* Two measures or more, with the barlines between them left out? */
  const isLong = ({ len, layers: [ev, more] }) => !free() && !more && wholes(len) > 1 && new Set(ev.map((e) => wholes(e.t))).size === wholes(len);
  /* A barline: what it does to the measure before it and to the one after. */
  function barline(sign, more = {}) {
    now();
    const back = /:[|[]|^::/.test(sign), forth = sign.endsWith(':'), thick = /\|\||[[\]]/.test(sign), apart = back || forth || thick;
    const was = begun(v) ? v.bar : v.bars.at(-1), more2 = /^(:{2,8})[|[]/.exec(sign)?.[1].length;
    if (was) { if (back) was.re = true; if (more2) was.x = more2 + 1; if (thick && !back && !forth) was.dbl = true; if (apart) was.shut = true; }
    if (begun(v)) {
      was.len = Math.max(...was.layers.map((x) => (x.length ? x.at(-1).t + x.at(-1).len : 0)));
      if (isLong(was)) found.add(place());
      v.bars.push(was);
      v.bar = blank(v.next);
      Object.assign(v, { next: {}, reads: new Map(), closing: null });
    }
    if (apart) { v.bar.apart = true; v.ending = 0; delete v.bar.end; }
    if (forth) v.bar.rs = true;
    Object.assign(v.bar, more);
    if (v.ending) v.bar.end = v.ending;
  }
  function ending(text) {
    const n = endingFrom(text);
    if (begun(v)) barline('|');
    if (!n) lost.add('endings after the ninth');
    v.ending = n;
    v.bar.apart = true;
    if (v.ending) v.bar.end = n; else delete v.bar.end;
  }

  /* ---- Notes ---- */

  function pitch(bent, letter, octave) {
    const n = lineOf(letter, octave) + (about(v, 'up') || 0);
    const held = !v.reads.has(n) && v.before?.tie && v.before.p.find((q) => q.n === n);
    if (bent) v.reads.set(n, bend(bent));
    if (about(v, 'clef') !== 'drums') return { n, a: !bent && held ? held.a : v.reads.get(n) ?? v.key.alter(n) };
    const a = !bent && held ? held.a : v.reads.get(n) ?? 0;
    return { n, a, id: `${n} ${a}` };
  }
  /* A note (or a rest: no pitches) as many of the unit long. */
  function add(p, many) {
    const style = MARK[`style=${about(v, 'style')}`];                // how all of the voice's heads are
    if (style && p.length && !v.more.plain && !headIn(v.more)) v.more.marks = marksFrom([...(v.more.marks || []), style]);
    delete v.more.plain;
    const { bar, more } = v, layer = bar.layers.at(-1), { group } = v, by = (group ? group.by : 1) * (v.bent || 1), e = { t: bar.t, len: WHOLE * v.unit * many * by, p, ...(p.length ? more : {}) };
    if (beamed) e.beam = v.before && !v.before.apart ? 'continue' : 'begin';
    if (group) {
      if (group.of) Object.assign(e, { tup: 'm', of: group.of, opens: group.fresh });
      group.fresh = false;
      if (!--group.left) { v.group = null; e.shuts = true; }
    }
    if (p.length) {
      v.more = {};
      v.lines.at(-1).push({ e, bar });
      for (const x of v.open) x.from ||= e;
      // A tie from a note to another one is how some write a slur.
      const { before } = v;
      if (before?.tie && !before.p.some((x) => p.some((y) => y.n === x.n && y.a === x.a))) {
        delete before.tie;
        if (v.dashes?.[1] === before) v.dashes[1] = e; else v.slurs.push(v.dashes = [before, e]);
      }
    }
    if (v.before) delete v.before.apart;
    v.bent = 0;
    layer.push(e);
    bar.t += e.len;
    v.before = e;
    if (v.closing) { v.closing.to = { bar, t: bar.t }; v.closing = null; }
  }
  /* A note as a tune has it, once its length is known. */
  function done(e) {
    if (e.fingers) { e.fing = e.fingers.slice(0, e.p.length); delete e.fingers; }
    if (!e.tup) return e;
    const as = valueOf(Math.round(e.len * e.of[0] / e.of[1]));
    if (as) Object.assign(e, as); else delete e.tup;
    return e;
  }
  /* A > or a <: the note before is so much longer or shorter, and the next one makes up for it. */
  function broken(sign) {
    const less = 1 / 2 ** sign.length, more = 2 - less, e = v.before;
    if (!e || !v.bar.layers.at(-1).includes(e)) return;
    const by = sign[0] === '>' ? more : less;
    v.bar.t += e.len * (by - 1);
    e.len *= by;
    v.bent = 2 - by;
  }
  /* A sign on a note is at the start of its measure. A second segno, at the end of the music, sends players back to the first. */
  function sign(name) { if (name === 'segno' && begun(v) && v.bars.some((b) => b.sign === name)) v.bar.jump = 'ds'; else v.bar.sign = name; }
  function decorate(name) {
    const { more, bar } = v, wedge = /^(.+)([()])$/.exec(name), way = wedge && WEDGE[wedge[1]];
    const jump = JUMP[name] || jumpFrom(name.replace(/al(coda|fine)$/i, ' al $1'));
    if (MARK[name]) more.marks = marksFrom([...(more.marks || []), MARK[name]]);
    else if (name === 'style=normal') more.plain = true;
    else if (/^[0-5]$/.test(name) || name === 'thumb') (more.fingers ||= []).push(name === 'thumb' ? 'T' : name);
    else if (DYNAMICS.includes(name)) v.loud.push({ bar, t: bar.t, how: name });
    // It slides to the next note, which has the end of it.
    else if (SLIDE.test(name)) { if (name.endsWith('(')) more.slide = true; }
    else if (way) {
      // It reaches to the end of the note that closes it.
      if (wedge[2] === '(') v.wedges.push({ bar, t: bar.t, way });
      else { v.closing = v.wedges.findLast((x) => x.way === way && !x.to); if (v.closing) v.closing.to = { bar, t: bar.t }; }
    } else if (jump) bar.jump = jump; else if (signFrom(name)) sign(signFrom(name)); else lost.add(/^[pfsmz]+$/.test(name) ? 'some dynamics' : 'some marks on notes');
  }
  /* Something in quotes: how loud (an f is that, and an F the chord), a chord symbol, a finger, or words over the staff. */
  function quoted(text) {
    const { bar } = v, words = plain(text.replace(/^(?:[\^_<>]|@-?[\d.]+,-?[\d.]+)/, '').replace(/\\n/g, ' '));
    if (DYNAMICS.includes(words)) { decorate(words); return; }
    const chord = !/^[\^_<>@]/.test(text) && chordFrom(words, lost);
    if (chord) bar.chords.push({ t: Math.round(bar.t), name: chord });
    else if (/^[0-5]$/.test(words)) (v.more.fingers ||= []).push(words);
    else if (jumpFrom(words)) bar.jump = jumpFrom(words);
    else if (signFrom(words)) sign(signFrom(words));
    else if (words) bar.texts.push({ t: Math.round(bar.t), text: words.slice(0, 80).trim() });
  }

  const compound = ([beats, unit]) => unit === 8 && beats % 3 === 0, measure = ([beats, unit]) => beats * WHOLE / unit;
  const DO = {
    space() { if (v.before) v.before.apart = true; },
    field: ([, letter, x]) => field(letter, x.trim()),
    quoted: ([, x]) => quoted(x),
    called: ([, a, b]) => { if (a || MARK[b] || JUMP[b] || DYNAMICS.includes(b) || /^[0-5]$/.test(b)) decorate(a || b); },
    grace: ([, x]) => { v.more.grace = [...(v.more.grace || []), ...[...x.matchAll(new RegExp(PITCH, 'g'))].map(([, ...y]) => pitch(...y))]; },
    bar: ([sign, a, b]) => { const n = a || b; barline(n ? sign.slice(0, -n.length) : sign); if (n) ending(n); },
    ending: ([, x]) => ending(x),
    chord([, inside, ...by]) {
      const p = [], fingers = [];
      let len = 0, tied = false;
      for (const [all, finger, bent, letter, octave, ...long] of inside.matchAll(new RegExp(`!([^!]*)!|"[^"]*"|${PITCH}${LENGTH}|-`, 'g'))) {
        if (all === '-') tied = true; else if (finger !== undefined) { if (/^[0-5]$/.test(finger)) fingers.push(finger); else decorate(finger); } else if (letter) {
          const q = pitch(bent, letter, octave);
          len ||= lengthOf(...long);
          if (!p.some((y) => y.n === q.n && y.a === q.a)) p.push(q);
        }
      }
      if (!p.length) return;
      if (fingers.length) v.more.fingers = [...(v.more.fingers || []), ...fingers];
      add(p.sort((a, b) => a.n - b.n), len * lengthOf(...by));
      if (tied) v.before.tie = true;
      const [uneven] = /[<>]+/.exec(inside) || [];
      if (uneven) broken(uneven);
    },
    group([, p, q, r]) {
      const many = Number(p), time = Number(q) || { 2: 3, 3: 2, 4: 3, 6: 2, 8: 3 }[many] || (compound(v.time) ? 3 : 2), plain = Math.log2(time / many) % 1 === 0;
      if (many < 2) return;
      // Five of them in the time of two are written half as long, five in the time of four; and four in the time of two are only half as long.
      let of = time;
      while (many >= 2 * of) of *= 2;
      if (!plain && !canGroup([many, of])) throw new Error(`Measure ${v.bars.length + (v.bars[0]?.len < measure(v.time) ? 0 : 1)} has ${many} notes in the time of ${time}, which can’t be written here yet`);
      v.group = { by: time / many, left: Number(r) || many, of: plain ? null : [many, of], fresh: true };
    },
    over() { if (begun(v)) { v.bar.layers.push([]); v.bar.t = 0; v.before = null; } },
    tie() { if (v.before?.p.length) v.before.tie = true; },
    slur() { v.open.push({}); },
    slurred() {
      // One that starts on the note where another ends is after it.
      const k = v.open.length - 1, one = v.open.splice(k > 0 && v.open[k].from === v.before ? k - 1 : k, 1)[0];
      if (one?.from && one.from !== v.before) v.slurs.push([one.from, v.before]);
    },
    bent: ([x]) => broken(x),
    note([, bent, letter, octave, ...long]) { add([pitch(bent, letter, octave)], lengthOf(...long)); },
    rest([, ...long]) { add([], lengthOf(...long)); },
    rests([, many]) {
      for (let k = 0; k < Math.min(200, Number(many) || 1); k++) { if (k || begun(v)) barline('|'); add([], v.time[0] / v.time[1] / v.unit); }
    },
    short: ([x]) => { const name = user.has(x) ? user.get(x) : SHORT[x]; if (name) decorate(name); },
    // An ending's number by itself, once its barline was on the line before.
    nth: ([x]) => { if (!begun(v) && v.bars.length) ending(x); },
  };
  function music(s) {
    now();
    if (v.words) { v.lines = [[]]; v.words = 0; } else if (v.lines.at(-1).length) v.lines.push([]);
    for (let i = 0; i < s.length;) {
      const kind = Object.keys(TOKENS).find((k) => { TOKENS[k].lastIndex = i; return TOKENS[k].test(s); });
      if (!kind) { i++; continue; }
      const to = TOKENS[kind].lastIndex;
      TOKENS[kind].lastIndex = i;
      if (long?.has(place()) && !/^(space|tie|slurred|bent|bar|ending|over)$/.test(kind) && wholes(v.bar.t) === 1) { v.added++; barline('|'); }
      DO[kind](TOKENS[kind].exec(s));
      i = to;
    }
    // The barline at the end of a line is often left out: there's one if the measure's full, or where
    // there's no time signature, if there were none all along the line.
    if (begun(v) && !/\\$/.test(s) && (free() ? !s.includes('|') : wholes(v.bar.t))) barline('|');
  }

  /* ---- Words under the notes ---- */

  function sing(line) {
    if (!v) return;
    const list = [];                 // each syllable, or nothing for a note without one; '|' the next measure
    for (const [, word, mark] of line.matchAll(/((?:\\-|[^\s|*_-])+)|([|*_-])/g)) {
      const before = list.at(-1);
      if (word) list.push({ t: plain(word.replace(/~/g, ' ').replace(/\\-/g, '-')) });
      else if (mark === '-' && before?.t && !before.to) before.to = '-';
      else {
        // It can go on from the line before.
        const held = mark === '_' && (list.findLast((y) => y.t) || v.sang[v.words]);
        if (held) held.to ||= '_';
        list.push(mark === '|' ? '|' : {});
      }
    }
    const lines = v.lines.filter((x) => x.length), many = list.filter((x) => x !== '|').length;
    if (!v.words) v.sung = many > (lines.at(-1)?.length || 0) ? lines.flat() : lines.at(-1) || [];
    const verse = v.words++;
    let k = 0;
    for (const x of list) {
      if (x === '|') { const { bar } = v.sung[k - 1] || {}; while (k && v.sung[k]?.bar === bar) k++; continue; }
      const e = v.sung[k++]?.e;
      if (!e || !x.t) continue;
      e.ly ||= [];
      while (e.ly.length < verse) e.ly.push(null);
      e.ly[verse] = v.sang[verse] = x;
    }
  }

  /* ---- Fields ---- */

  function field(letter, x) {
    const to = v || head;
    if (letter === '+') { if (last === 'w') return; letter = last; } else last = letter;
    if (letter === 'T') { if (on) say({ sec: titled(x).slice(0, 30) }); else if (!said.title) said.title = titled(x); else if (x) notes.push(`${ALSO} ${titled(x)}`); }
    else if (letter === 'C') {
      // Some say here who wrote the words too, who arranged it, or whose copyright it is.
      const its = plain(x), [k, , is] = Object.entries(CREDITS).map(([k, says]) => [k, ...(says.exec(its) || [])]).find((y) => y[2]) || [];
      if (k) said[k] = [said[k], is.replace(/^copyright:\s*/i, '')].filter(Boolean).join(', ').slice(0, 200); else said.composer = [said.composer, its].filter(Boolean).join(', ');
    }
    else if (letter === 'R') rhythm = x;
    else if (letter === 'W') verses.push(plain(x));
    else if (NOTES[letter]) { const t = plain(x).replace(/\s*[<(]?[\w.+-]+@[\w.-]*\w[>)]?/g, '').replace(/"\s*"/g, ', ').replace(/\s+/g, ' ').replace(/^[",\s]+|[",\s]+$/g, ''); if (t) notes.push(`${NOTES[letter]}: ${t}`); }
    else if (letter === 'M') { to.free = /^none/i.test(x); to.time = timeFrom(x) || [4, 4]; say({ time: to.time }); }
    else if (letter === 'L') to.unit = fraction(x) || to.unit;
    else if (letter === 'Q') { const { said: words, quarters } = tempoFrom(x, to.unit || 1 / 8); if (quarters) say({ tempo: quarters }); if (words) say({ words }); }
    else if (letter === 'P') { if (on) say({ sec: plain(x).slice(0, 30) }); }
    else if (letter === 'U') { const [, a, b] = /^(\S)\s*=\s*[!+]?([^!+]*)[!+]?/.exec(x) || []; if (a) user.set(a, /^(nil|none)$/.test(b) ? '' : b); }
    else if (letter === 'V') {
      const [, id, rest] = /^(\S+)(.*)$/.exec(x) || [];
      if (!id) return;
      const it = voice(id), is = voiceFrom(rest, lost);
      turn(it, is);
      Object.assign(it, is);
      if (on) v = it;
    } else if (letter === 'K') {
      const is = voiceFrom(` ${x}`, lost);
      if (!/^(treble|bass|alto|tenor|perc|(clef|middle|m|octave|transpose|t|staff\w*|name|nm)=)/i.test(x)) { const { key, mode } = to.key = keyFrom(x); say({ key: { key, mode } }); }
      if (on) { turn(now(), is); Object.assign(now(), is); return; }
      on = true;
      head.about = is;
      head.unit ||= !head.free && head.time[0] / head.time[1] < 0.75 ? 1 / 16 : 1 / 8;
      for (const it of voices.values()) Object.assign(it, { time: head.time, unit: head.unit, key: head.key });
      if (voices.size) [...voices.values()][0].bar = blank(head.first);
    }
  }
  function directive(x) {
    const [, name, rest] = /^(\w+)\s*(.*)$/.exec(x) || [];
    if (/^(score|staves)$/.test(name)) score = rest;
    if (name === 'beamed') beamed = true;
    // Which of MIDI's drums a note is; or where hands and feet have it, that.
    const [, bent, letter, octave, drum] = new RegExp(`^(?:drummap\\s+)?${PITCH}\\s+(\\d+)`).exec(/^(midi|percmap)$/i.test(name) ? rest : '') || [];
    if (letter) {
      const n = lineOf(letter, octave), id = `${n} ${bend(bent)}`, is = { key: Number(drum), name: (!bent && BODY.find((x) => x.n === n && x.key === Number(drum))?.name) || '' };
      drums.set(id, is);
      if (v) (v.drums ||= new Map()).set(id, is);
      return;
    }
    if (!/^midi$/i.test(name)) return;
    const [, what, n] = /^(program|transpose|channel)\s+(?:\d+\s+)?(-?\d+)/.exec(rest) || [];
    if (what === 'program') (v || head).program = Number(n) + 1; else if (what === 'transpose') (v || head).moved = Number(n); else if (what && v && Number(n) === 10) v.clef = 'drums';
  }

  let skipping = false, gap = false;           // gap: there's been an empty line, which a tune ends with
  const keyed = /^\s*K:/m.test(text);
  for (const raw of text.split(/\r\n?|\n/).map((x) => x.replace(/\p{Cc}/gu, ' '))) {
    if (/^%%(begin|end)/.test(raw)) { skipping = raw.startsWith('%%begin'); continue; }
    if (skipping) continue;
    if (/^%%/.test(raw)) { directive(raw.slice(2).trim()); continue; }
    if (!on && /^T:.*[^\\]% subtitle$/.test(raw)) { said.subtitle = titled(raw.slice(2).replace(/% subtitle$/, '')).slice(0, 200); continue; }
    const line = raw.replace(/(^|[^\\])%.*$/, '$1').trimEnd(), [, letter, x] = /^\s*([A-Za-z+]):(.*)$/.exec(line) || [];
    if (!raw.trim()) gap = on;
    if (letter === 'X' || !line.trim() || (!letter && (on ? gap : keyed) && !(on && line.includes('|')))) continue;
    if (letter === 'w' || (letter === '+' && last === 'w')) { last = 'w'; sing(x.replace(/\\$/, '')); } else if (letter === 'I') directive(x.trim());
    // In the music, a line can start with a note and a repeat: "d:|".
    else if (letter && (!on || /[KLMNPQRTUVWZs+]/.test(letter))) field(letter, x.trim()); else { if (!on) field('K', ''); music(line); }
  }

  /* ---- The parts ---- */

  const all = [...voices.values()];
  for (const it of all) {
    v = it;
    if (begun(it)) barline('|');
    // What's said after the last barline is of the measure before it.
    const end = it.bars.at(-1);
    if (end && it.bar.jump) end.jump = it.bar.jump;
  }
  if (!long && found.size) { try { return fromABC(text, found); } catch { /* it wasn't that */ } }
  const playing = all.filter((x) => x.bars.length);
  if (!playing.some((x) => x.bars.some((b) => b.layers.some((l) => l.some((e) => e.p.length))))) throw new Error('There’s no music in it');
  // Each measure as it is for every voice: how long, its repeats and what else is said of it.
  const many = Math.max(...playing.map((x) => x.bars.length)), frame = [];
  let time = head.time, began = 0;
  for (let m = 0; m < many; m++) {
    const here = playing.map((x) => x.bars[m]).filter(Boolean), any = (k) => here.map((x) => x[k]).find((x) => x !== undefined);
    time = any('time') || time;
    const size = measure(time), len = Math.round(Math.max(...here.map((x) => x.len))), was = frame[m - 1];
    const bar = { time, size, len, began, number: m + (frame[0] && frame[0].len < frame[0].size ? 0 : 1), chords: [], texts: [] };
    for (const k of ['key', 'tempo', 'rs', 're', 'x', 'dbl', 'end', 'sec', 'sign', 'jump', 'shut']) if (any(k) !== undefined) bar[k] = any(k);
    if (any('words')) bar.texts.push({ t: 0, text: any('words').slice(0, 80), staff: '1' });
    // Two short ones on either side of a repeat are one measure, split in two.
    if (was && !was.implicit && any('apart') && was.len < was.size && was.len + len === size) bar.implicit = true;
    if (was && bar.rs) delete was.dbl;
    began += len || size;
    frame.push(bar);
  }
  // The last ending, when nothing ends it, is as long as the one before.
  for (let m = 0; m < many; m++) {
    const { end } = frame[m], before = frame[m - 1]?.end;
    if (!end || end === before || timesOf(end).includes(1)) continue;
    let one = 0, two = m;
    while (before && frame[m - 1 - one]?.end === before) one++;
    while (!frame[two].shut && frame[two + 1]?.end === end) two++;
    if (!frame[two].shut) for (let k = m + Math.max(1, one); k <= two; k++) delete frame[k].end;
  }
  frame[0].key ||= { key: head.key.key, mode: head.key.mode };
  const at = ({ bar, t }, it) => frame[it.bars.indexOf(bar)]?.began + t;
  const read = arrange(score, playing.map((x) => x.id)).map((list, k) => {
    const part = { bars: frame.map((b) => (k ? { ...b, chords: [], texts: [], key: undefined } : b)), lines: new Map(), clefs: new Map(), turns: [], strung: new Map(), staves: list.length, moved: null, loud: [], wedges: [], slides: [], hammers: [], slurs: [] };
    const [one] = list.flat().map((id) => voices.get(id));
    list.forEach((ids, s) => ids.forEach((id, j) => {
      const it = voices.get(id), staff = String(s + 1), number = (n) => 4 * j + n + 1, on1 = { staff, voice: String(number(0)) };
      const clef = it.clef0 || about(it, 'clef') || 'treble', moved = (clef !== 'drums' && about(it, 'moved')) || 0, by = moved % 12 ? 0 : moved / 12 * 7;
      // Played octaves from where it's written, it's written where it's played.
      const down = (is) => (by === -7 && DOWN[is]) || is;
      if (!j) part.clefs.set(staff, down(clef));
      for (const x of it.turns) if (it.bars.includes(x.bar)) part.turns.push({ staff, m: it.bars.indexOf(x.bar), t: x.t, clef: down(x.clef) });
      if (about(it, 'single')) part.strung.set(staff, { lines: 1 });
      if (by) for (const b of it.bars) for (const e of b.layers.flat()) for (const q of [...e.p, ...(e.grace || [])]) q.n += by; else if (moved) part.moved = { steps: Math.round(moved * 7 / 12), semis: moved };
      it.bars.forEach((b, m) => {
        part.bars[m].chords.push(...b.chords);
        part.bars[m].texts.push(...b.texts.map((x) => ({ ...x, staff })));
        b.layers.forEach((layer, n) => {
          const key = `${staff} ${number(n)}`;
          if (!part.lines.has(key)) part.lines.set(key, { staff, voice: number(n), bars: [] });
          part.lines.get(key).bars[m] = layer.map(done);
        });
      });
      part.loud.push(...it.loud.map((x) => ({ t: at(x, it), how: x.how, ...on1 })));
      part.wedges.push(...it.wedges.map((x) => ({ t: at(x, it), ...(x.to ? { to: at(x.to, it) } : {}), way: x.way, ...on1 })));
      part.slurs.push(...it.slurs);
    }));
    const program = about(one, 'program') || 0, mine = list.flat().flatMap((id) => [...(voices.get(id).drums || [])]);
    return takeDrums(Object.assign(part, { name: about(one, 'name') || '', plays: { sound: program || soundCalled(one.name) ? soundFrom('', program, one.name) : undefined, level: LEVEL } }), mine.length ? new Map(mine) : drums, lost);
  });
  // A first measure longer than the rest isn't what the time is.
  if (frame[0].len > measure(head.time) && frame.some((x, m) => m && String(x.time) === String(head.time))) said.time = head.time;
  said.tempo = paceOf(rhythm, frame[0].time);
  const below = [notes, verses].map((x) => x.join('\n').trim()).filter(Boolean).join('\n\n');
  if (below) said.below = below.slice(0, MOST_BELOW);
  return tuneFrom(read, said, lost);
}

/* ---- A text with tunes in it ---- */

/* Is a line music, in a text that doesn't say it's ABC? */
function musical(line) {
  const bare = line.replace(/"[^"]*"|![^!|]*!|\[[A-Za-z]:[^\]]*\]/g, '');
  return bare.includes('|') && (bare.match(/[A-Ga-g]/g) || []).length > 3 && /^[\sA-GHLMOPSTa-guvxyzRZ\d|:[\](){}<>/,'^_=~.\-&`*\\!]+$/.test(bare);
}
/** The tunes in a file of ABC, or in something pasted: [{ title, about (its key and time), text (for
    fromABC) }]. None when it isn't ABC. */
export function tunesIn(all) {
  const text = all.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n'), numbered = /^[ \t]*X:/m.test(text);
  // With no key it could be a chart of chords.
  if (!/^[ \t]*K:/m.test(text)) return !numbered && text.split('\n').some(musical) && !chartIn(text) ? [{ title: '', about: '', text }] : [];
  // One starts at each X:, or where those are left out, at each title after an empty line.
  const parts = text.split(numbered ? /^(?=[ \t]*X:)/m : /\n[ \t]*\n(?=[ \t]*T:)/), keyed = (x) => /^[ \t]*K:/m.test(x);
  // What's said before the first is for them all, but for titles.
  const first = numbered && !keyed(parts[0]) ? parts.shift().split('\n').filter((x) => /^(%%|[A-JL-OQ-SU-Z]:)/.test(x)).map((x) => `${x}\n`).join('') : '';
  return parts.filter(keyed).map((part) => {
    const said = (letter) => { const is = new RegExp(`^[ \\t]*${letter}:(.*)$`, 'm'); return (is.exec(part) || is.exec(first))?.[1].replace(/%.*/, '').trim() || ''; }, { key, mode } = keyFrom(said('K')), time = timeFrom(said('M'));
    return { title: titled(said('T')), about: [mode && keyName(key, mode), time?.join('/')].filter(Boolean).join(', '), text: first + part };
  });
}

/* ---- A tune as ABC ---- */

const MARKED = { staccato: '.', tenuto: '!tenuto!', accent: 'L', 'strong-accent': '!marcato!', 'down-bow': 'v', 'up-bow': 'u', 'trill-mark': 'T', mordent: 'M', turn: '!turn!', fermata: 'H', scoop: '!slide!',
  staccatissimo: '!wedge!', 'detached-legato': '.!tenuto!', 'inverted-mordent': 'P', 'inverted-turn': '!invertedturn!', harmonic: '!open!', arpeggiate: '!arpeggio!', 'tremolo-1': '!/!', 'tremolo-2': '!//!', 'tremolo-3': '!///!', 'breath-mark': '!breath!', caesura: '!caesura!',
  x: '!style=x!', slash: '!style=rhythm!', diamond: '!style=harmonic!', parens: '!ghost!' };
/* The dynamics that ABC has no sign for are words under the staff, which everyone shows. */
const UNSAID = ['fp', 'sfp', 'sf', 'fz'];
const BENT = { '-2': '__', '-1': '_', 0: '=', 1: '^', 2: '^^' }, TAP = 'B';           // TAP: the one line of a rhythm

const words = (s) => String(s).replace(/[\\%]/g, '\\$&').replace(/\s+/g, ' '), inQuotes = (s) => `"${words(s).replace(/"/g, '”')}"`;
/* A length, as so many of the unit: '', '2', '/', '3/2'. */
function many(len, unit) {
  let by = 1;
  while (len * by % unit) by *= 2;
  const n = len * by / unit;
  return by === 1 ? (n === 1 ? '' : String(n)) : `${n === 1 ? '' : n}/${by === 2 ? '' : by}`;
}
const clefText = (clef) => clef.replace('8', '-8');
const keyText = (key, mode) => tonic(key, mode).replace('♯', '#').replace('♭', 'b') + { major: '', minor: 'm', dorian: 'dor', mixolydian: 'mix' }[mode];
const tempoText = (tune, m) => { const beat = beatOf(tune, m); return `${{ 48: '1/4', 72: '3/8', 96: '1/2' }[beat]}=${tempoAt(tune, m)}`; };

/* Writes a line of music, a measure after another: { notes, late (what comes in the middle of a note:
   [{ t, says }]) }. clef: the one it begins in, or '' when it's struck; first: it's the
   tune's first, with what's over the staff; over: whose words go over this one. For each measure,
   last: is it the last one, and on: does it go on from the one before, with no barline between them? strums: it's all
   strummed. */
function writer(tune, { unit, clef, first, over, strums, asBeamed }) {
  const { rhythm } = tune, drums = onDrums(tune), turns = !!clef && tune.measures.some((M) => M.clefs);
  let before = null, open = false, reads, says;          // open: is there a slur now?
  return (m, { last, on } = {}) => {
    const M = tune.measures[m], s = starts(M), beamed = beams(tune, m);
    if (!on) { reads = new Map(); says = new Map(); }
    // Written whenever it's needed by those who take an accidental to be for its own line, or for that note in every octave.
    const pitch = ({ n, a }) => {
      if (rhythm) return TAP;
      if (drums && tune.kit) return letterOf(n);
      const key = drums ? 0 : keyAlter(keyAt(tune, m), n), plain = (reads.get(n) ?? key) === a && (says.get(n % 7) ?? key) === a;
      if (!plain) { reads.set(n, a); says.set(n % 7, a); }
      // One for what sounds an octave down has its notes where they're written.
      return (plain ? '' : BENT[a]) + letterOf(n + (CLEFS[clef]?.octave ? 7 : 0));
    };
    // What's strummed is in the middle of the staff.
    const heads = (e) => (rhythm || !strummed(e) ? e.p.map(pitch) : [letterOf(CLEFS[clef].top - 4 + (CLEFS[clef].octave ? 7 : 0))]);
    // Every voice says the clef for itself, but not in a measure where it isn't there.
    const inClef = s.map((t) => (turns && (!tune.v || over !== undefined || !nothing(M.ev)) ? clefAt(tune, tune.v || 0, m, t) : clef));
    const above = [...(first ? M.chords.map(({ t, name }) => ({ t, says: `"${name}"` })) : []), ...(M.texts || []).filter((x) => (x.v || 0) === over).map(({ t, text }) => ({ t, says: inQuotes(`^${text}`) }))].sort((a, b) => a.t - b.t);
    const close = (i) => (asBeamed ? /begin|continue/.test(beamed[i][0]) : (M.ev[i].tup && M.ev[i].tup !== 'e') || /begin|continue/.test(beamed[i][0]));
    let notes = '', led = false;              // led: is this one the short half of a pair, or the long one after it?
    M.ev.forEach((e, i) => {
      const next = M.ev[i + 1], following = next || (last ? null : tune.measures[m + 1]?.ev[0]);
      const ends = open && e.slur !== true, begins = e.slur && (!open || e.slur === 's');
      // What a note has comes in this order in ABC.
      let x = inClef[i] === clef ? '' : `[K:clef=${clefText(clef = inClef[i])}]`;
      x += e.grace ? `{${e.grace.length < 2 ? '/' : ''}${e.grace.map(pitch).join('')}}` : '';
      x += above.filter(({ t }) => t === s[i]).map((y) => y.says).join('');
      if (first && !i && M.sign) x += `!${M.sign}!`;
      if (first && i === M.ev.length - 1 && M.jump) x += inQuotes(`^${jumpText(tune.whole || tune, m)}`);
      if (begins) x += '(';
      if (groupStarts(e)) {
        const inside = M.ev.slice(i, group(M, i)[1] + 1);
        x += e.tup === 's' && inside.length === 3 && inside.every((y) => y.len === e.len) ? '(3' : `(${ratio(e).join(':')}:${inside.length}`;
      }
      if (e.dyn) x += UNSAID.includes(e.dyn) ? `"_${e.dyn}"` : `!${e.dyn}!`;
      if (e.hair && before?.hair !== e.hair) x += `!${e.hair}(!`;
      if (e.hair && following?.hair !== e.hair) x += `!${e.hair})!`;
      if (before?.slide && !rhythm) x += '!~)!';
      if (e.slide && !rhythm) x += '!~(!';
      x += (e.marks || []).map((y) => MARKED[y]).join('') + (strums && !isRest(e) && !headIn(e) ? MARKED.slash : '') + ((!rhythm && !drums && e.fing) || []).map((f) => (/^[0-5]$/.test(f) ? `!${f}!` : f === 'T' ? '!thumb!' : '')).join('');
      // A dotted note and a short one that fill a beat are A>B, when there's nothing between them.
      const pair = !led && !!next && !(asBeamed && !close(i)) && !e.tup && !next.tup && !!e.p.length && !!next.p.length && s[i] % unit === 0 && e.len + next.len === 2 * unit && (e.len === 3 * next.len || next.len === 3 * e.len);
      const leads = pair && !e.tie && !ends && !(next.slur && (!e.slur || next.slur === 's')) && !e.slide && !['grace', 'marks', 'dyn', 'hair', 'fing', 'slide'].some((k) => next[k]) && !above.some(({ t }) => t === s[i + 1]) && inClef[i + 1] === clef && !(first && M.jump && i + 2 === M.ev.length);
      const len = leads || led ? '' : many(e.full ? e.len : e.d * (e.dots ? 1.5 : 1), unit);
      // A silent measure is one rest, unless that's shorter than a whole one and no length there is (five eighths).
      const rest = !e.full || e.len >= WHOLE || [1, 1.5, 1.75].some((x) => VALUES.includes(e.len / x)) ? `z${len}` : unseen(e.len, unit).replace(/x/g, 'z');
      x += (isRest(e) ? rest : (e.p.length > 1 && !rhythm && !strummed(e) ? `[${heads(e).join('')}]` : heads(e)[0]) + len) + (e.tie ? '-' : '') + (ends ? ')' : '') + (leads ? (e.len > next.len ? '>' : '<') : '');
      led = leads;
      open = !!e.slur;
      before = e;
      notes += x + (next && !leads && !close(i) ? ' ' : '');
    });
    return { notes, late: above.filter(({ t }) => !s.includes(t)) };
  };
}
/* Rests that aren't seen: each as long as a note can be. */
function unseen(len, unit) {
  const one = Math.max(...VALUES.map((d) => (d * 1.5 <= len ? d * 1.5 : d <= len ? d : 0)));
  return `x${many(one || len, unit)}${one && one < len ? ` ${unseen(len - one, unit)}` : ''}`;
}
/* What comes in the middle of a note goes over those, in another voice, to the nearest 32nd. */
function overRests(late, len, unit) {
  let out = '', t = 0;
  for (const { t: when, says } of late) { const at = Math.min(len - 6, Math.round(when / 6) * 6); out += `${at > t ? ` ${unseen(at - t, unit)}` : ''} ${says}`; t = at; }
  return late.length ? ` &${out}${unseen(len - t, unit)}` : '';
}

/* The words of a line of music in a verse, or ''. A note goes without one by a *, or - or _ when the
   one before goes on over it; on: which, as the line starts. */
function wordsOf(events, verse, on = '*') {
  let out = '';
  for (const e of events) {
    const w = e.ly?.[verse];
    if (w) out += `${out && !/[-\s]$/.test(out) ? ' ' : ''}${w.t.replace(/[|*_\\]/g, '').replace(/-/g, '\\-').replace(/\s+/g, '~')}${w.to === '-' ? '-' : ''}`; else out += on === '*' ? ' *' : on;
    if (w) on = w.to || '*';
  }
  return /[^\s*]/.test(out) ? out.trim().replace(/[\s*]+$/, '') : '';
}

/** A tune as ABC, to paste into a tune site or another program. Tab, and what only shows here, don't
    go along. */
export function toABC(tune) {
  // In eighths or in sixteenths, whichever is less to read.
  const [a, b] = [24, 12].map((unit) => written(tune, unit));
  return b.length < a.length ? b : a;
}
function written(all, unit) {
  const last = lastUsed(all), bars = all.measures.slice(0, last + 1), tune = { ...all, measures: bars }, list = staves(tune), alone = list.length === 1 && !list[0].two, bare = keyless(tune);
  const asBeamed = every(tune).some((L) => L.measures.some((M) => M.ev.some((e) => e.beam)));
  const voices = list.flatMap((s) => (s.two ? [0, 1] : [0]).map((j) => ({ ...s, j, v: s.v + j })));
  // sang: how the last word of each verse goes on.
  voices.forEach((x, k) => { x.id = k + 1; x.sang = []; x.line = line(tune, x.v); x.write = writer(x.line, { unit, clef: x.struck ? '' : x.clef, first: !x.v, over: x.j ? undefined : x.v, strums: x.sound === STRUM, asBeamed }); });
  const clef = (x) => ` clef=${x.struck ? `perc${x.rhythm ? ' stafflines=1' : ''}` : clefText(x.clef)}`, usual = (x) => x.clef === 'treble' && !x.struck;
  const called = (x) => `${usual(x) && alone ? '' : clef(x)}${x.name && !x.j ? ` name=${inQuotes(x.name)}` : ''}`;
  // Which are on a staff together, and which staves are a piano's.
  const score = [];
  for (const s of list) { const is = voices.filter((x) => x.v === s.v || x.v === s.v + (s.two ? 1 : 0)).map((x) => x.id).join(' '), text = s.two ? `(${is})` : is; if (s.brace) score.at(-1).push(text); else score.push([text]); }

  // What's under it goes at the top as far as it says where the tune is from, and the rest at the end.
  const under = (tune.below || '').split('\n'), about = under.map((x) => { const [, name, said] = /^(Also called|\w+:) (.+)$/.exec(x) || [], letter = name === ALSO ? 'T' : Object.keys(NOTES).find((k) => `${NOTES[k]}:` === name); return letter && `${letter}:${words(said)}`; });
  const top = [...about, ''].findIndex((x) => !x), rest = under.slice(top).join('\n').trim();
  const out = ['X:1', `T:${words(tune.title)}`, ...(tune.subtitle ? [`T:${words(tune.subtitle)} % subtitle`] : []), ...(tune.composer ? [`C:${words(tune.composer)}`] : []),
    ...(tune.lyricist ? [`C:Words: ${words(tune.lyricist)}`] : []), ...(tune.arranger ? [`C:Arr. ${words(tune.arranger)}`] : []), ...(tune.rights ? [`C:Copyright: ${words(tune.rights)}`] : []), ...about.slice(0, top), `M:${tune.time.join('/')}`, `L:1/${192 / unit}`, `Q:${tempoText(tune, 0)}`];
  // Where he's put beams of his own, what's written together is beamed, and nothing else.
  if (asBeamed) out.push('%%beamed');
  if (!alone) out.push(`%%score ${score.map((x) => (x.length > 1 ? `{${x.join(' ')}}` : x[0])).join(' ')}`);
  if (!alone || list[0].name) out.push(...voices.map((x) => `V:${x.id}${called(x)}`));
  out.push(`K:${bare ? 'C' : keyText(tune.key, tune.mode)}${alone && !list[0].name && !usual(list[0]) ? clef(list[0]) : ''}`);
  // What plays each, when it isn't a piano or its name says otherwise; and which of MIDI's drums a note is.
  const sounds = voices.filter((x) => !x.j && x.sound !== STRUM && (x.sound !== 'piano' || (soundCalled(x.name) || 'piano') !== 'piano'));
  for (const x of sounds) {
    const hits = x.rhythm ? [[TAP, HITS[x.sound].key]] : x.kit ? BODY.map(({ n, key }) => [letterOf(n), key]) : x.struck && drumsIn(voices.filter((y) => y.v - y.j === x.v).flatMap((y) => y.line.measures.flatMap((M) => M.ev))).map(({ n, a, key }) => [(a ? BENT[a] : '') + letterOf(n), key]);
    out.push(...(alone ? [] : [`V:${x.id}`]), ...(hits ? ['%%MIDI channel 10', ...hits.flatMap(([note, key]) => [`%%MIDI drummap ${note} ${key}`, `%%percmap ${note} ${key}`])] : [`%%MIDI program ${SOUNDS[x.sound].program - 1}`]));
  }

  // So many measures to a line, and a section or a coda on a line of its own.
  const rows = [];
  let on = 0;
  bars.forEach((M, m) => {
    const part = (!m && !!tune.pickup) || !!M.cont;
    if (!m || M.nl || M.sec || M.sign === 'coda' || (!part && on === perLine(tune))) { rows.push([]); on = 0; }
    rows.at(-1).push(m);
    if (!part) on++;
  });
  /* Is a measure the rest of the one before, with nothing between them? */
  const whole = (m) => !!bars[m]?.cont && !bars[m - 1].re && !bars[m - 1].dbl && !bars[m].rs && !bars[m].sec && bars[m].sign !== 'coda' && bars[m].end === bars[m - 1].end;
  /* What's said of a measure before its notes, in the voice that says how fast or in another. */
  const fields = (m, first) => {
    const M = bars[m], own = (k) => (k >= 0 && crooked(tune, k) ? ownTime(tune, k) : timeAt(tune, Math.max(0, k))), time = own(m);
    return (String(time) !== String(own(m - 1)) ? `[M:${time.join('/')}]` : '') + (m && !bare && M.key !== undefined ? `[K:${keyText(keyAt(tune, m), modeAt(tune, m))}]` : '') + (m && M.tempo && first ? `[Q:${tempoText(tune, m)}]` : '');
  };
  // A repeat has a colon for each time it's played but the first, where it starts too.
  const colons = ({ re, x = 2 }) => (re ? ':'.repeat(x - 1) : ''), leads = (m) => { let k = m; while (k < last && !bars[k].re && !bars[k + 1].rs) k++; return colons(bars[k]) || ':'; };
  const nth = (end) => { const list = timesOf(end); return list.length > 2 && list.at(-1) - list[0] === list.length - 1 ? `${list[0]}-${list.at(-1)}` : list.join(); };
  for (const row of rows) {
    if (bars[row[0]].sec) out.push(`P:${words(bars[row[0]].sec)}`);
    for (const x of voices) {
      const { measures } = x.line;
      let text = '', late = [], len = 0;
      row.forEach((m, k) => {
        const M = bars[m], N = bars[m + 1], begins = M.end && bars[m - 1]?.end !== M.end, wrote = x.write(m, { last: m === last, on: whole(m) });
        if (!k && M.rs) text += `|${leads(m)}`;
        if (begins) text += / :?\|$/.test(text) ? `${nth(M.end)} ` : `${k ? ' ' : ''}[${nth(M.end)} `; else if (k) text += ' ';
        text += fields(m, !x.v) + (x.j && nothing(measures[m].ev) ? unseen(cap(tune, m), unit) : wrote.notes);
        late.push(...wrote.late.map(({ t, says }) => ({ t: t + len, says })));
        len += cap(tune, m);
        if (whole(m + 1)) return;
        text += overRests(late, len, unit);
        late = [];
        len = 0;
        // An ending with no repeat after it is over at a double bar, so there isn't one inside an ending.
        const more = !!M.end && N?.end === M.end, back = colons(M), forth = N?.rs && k < row.length - 1 ? leads(m + 1) : '';
        text += ` ${back === ':' && forth === ':' ? '::' : back || forth ? `${back}|${forth}` : m === last ? '|]' : (M.dbl || M.end) && !more ? '||' : '|'}`;
      });
      out.push(...(alone ? [] : [`V:${x.id}`]), text);
      const sung = row.flatMap((m) => measures[m].ev).filter((e) => e.p.length);
      for (let k = 0; k < Math.max(0, ...sung.map((e) => e.ly?.length || 0)); k++) out.push(`w: ${wordsOf(sung, k, x.sang[k]) || '*'}`);
      for (const e of sung) e.ly?.forEach((w, k) => { if (w) x.sang[k] = w.to; });
    }
  }
  return [...out, ...(rest ? rest.split('\n') : []).map((x) => `W:${words(x)}`)].join('\n') + '\n';
}
