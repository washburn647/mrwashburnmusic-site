/* MusicXML: reading piece files, slimming them to travel in a link, and
   loading OpenSheetMusicDisplay (lesson/vendor, BSD licence) to draw them. */

import { OSMD_SRC } from './paths.js';
import { inflateRaw } from './inflate.js';

const scripts = {};
export function loadScript(src) {
  if (!scripts[src]) {
    scripts[src] = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = () => { delete scripts[src]; reject(new Error(`could not load ${src}`)); };
      document.head.append(s);
    });
  }
  return scripts[src];
}

let drawer = null;
export async function loadOSMD() {
  await loadScript(OSMD_SRC);
  if (!drawer) {
    drawer = window.opensheetmusicdisplay;
    // It leaves the key signature out in any mode but major and minor, and many fiddle tunes are in
    // others: they're drawn with the one their notes have, as a major key would be.
    const { VexFlowConverter: C, KeyEnum: K } = drawer, own = C.keySignature;
    C.keySignature = (key) => own.call(C, key && key.Mode !== K.minor ? { Key: key.Key, Mode: K.major } : key);
    // Of an ending for several times through it reads only the first, and writes "1" for "1."; and it plays any repeat twice.
    const reading = drawer.RepetitionInstructionReader.prototype, reads = reading.handleLineRepetitionInstructions, drawing = drawer.VexFlowMeasure.prototype, brackets = drawing.addVolta;
    reading.handleLineRepetitionInstructions = function (line) {
      const had = this.repetitionInstructions.length, out = reads.call(this, line), ending = line.element('ending'), times = Number(line.element('repeat')?.attribute('times')?.value), nth = numbers(ending?.attribute('number')?.value);
      for (const x of this.repetitionInstructions.slice(had)) {
        if (x.endingIndices && nth.length) Object.assign(x, { endingIndices: nth, says: ending.value?.trim() });
        if (times > 2) x.Times = times;
      }
      return out;
    };
    // It brackets every triplet on a tab, even where the staff over it has the number.
    const inTime = drawer.Tuplet.prototype, bracketed = inTime.shouldBeBracketed;
    inTime.shouldBeBracketed = function (...rules) { return !(this.ShowNumberNoneGivenInXml && this.BracketedXmlValue === false) && bracketed.apply(this, rules); };
    drawing.addVolta = function (x) { return brackets.call(this, x.endingIndices ? Object.assign(Object.create(x), { endingIndices: [x.says || x.endingIndices.map((n) => `${n}.`).join('')] }) : x); };
    chordsInTime(drawer);
  }
  return drawer;
}
/* A chord that comes in while a note's held is squeezed in beside the one the note began with, whatever its beat. Here it's over its
   own beat: where another staff has a note then, or so far along from the note before it to the next. */
function chordsInTime(O) {
  const reader = O.InstrumentReader.prototype, nextMeasure = reader.readNextXmlMeasure, readChord = O.ChordSymbolReader.readChordSymbol;
  const layout = O.MusicSheetCalculator.prototype, place = layout.calculateChordSymbolsXPositions, widths = O.VexFlowMusicSheetCalculator.prototype, widen = widths.calculateElongationFactorFromStaffEntries;
  let divisions = () => 1;
  reader.readNextXmlMeasure = function (...of) { divisions = () => this.divisions; return nextMeasure.apply(this, of); };
  O.ChordSymbolReader.readChordSymbol = function (xml, ...of) {
    const chord = readChord.call(this, xml, ...of), offset = Number(xml.element('offset')?.value), kind = xml.element('kind');
    // In whole notes, as all its times are.
    if (chord && offset) chord.off = offset / divisions() / 4;
    // One with something added to it, or changed in it, is called what its file says; it would be C(9), and not Cadd9. And a sixth is C6.
    const says = xml.element('degree') || kind?.value === 'major-sixth' ? kind?.attribute('text')?.value : '';
    if (chord && says) Object.defineProperty(chord, 'says', { value: says });
    // And one can be shown by its step in the key (V⁷), in place of its name.
    const step = xml.element('function')?.value;
    if (chord && step) Object.defineProperty(chord, 'step', { value: step });
    return chord;
  };
  const Chord = O.ChordSymbolContainer, called = Chord.calculateChordText;
  Chord.calculateChordText = function (c, ...of) {
    if (c.step) return c.step;
    const its = c.says ? Object.create(c, { ChordDegrees: { value: [] }, getTextFromChordKindEnum: { value: () => c.says } }) : c;
    return called.call(this, its, ...of).replace(/b/g, '♭').replace(/#/g, '♯');
  };
  const chordsOf = (e) => e.graphicalChordContainers || [], time = (e) => e.relInMeasureTimestamp.RealValue, x = (e) => e.PositionAndShape.RelativePosition.x;
  layout.calculateChordSymbolsXPositions = function (measure, index, system) {
    place.call(this, measure, index, system);
    const { rules } = this, gap = rules.ChordSymbolXSpacing, end = measure.PositionAndShape.Size.width - measure.endInstructionsWidth;
    // Those there are, and which aren't with a note: where each is now (x, by what it's on: from), and how wide.
    const list = measure.staffEntries.flatMap((e) => chordsOf(e).map((c) => {
      const off = c.GetChordSymbolContainer.off || 0, { Parent, BorderLeft, BorderRight } = c.PositionAndShape, from = (Parent.DataObject === measure ? 0 : Parent.RelativePosition.x) + BorderLeft;
      return { c, t: Math.max(0, time(e) + off), free: !!off || (time(e) > 0 && !e.graphicalVoiceEntries.length), from, x: from + x(c), wide: BorderRight - BorderLeft };
    })).sort((a, b) => a.t - b.t);
    if (!list.some((w) => w.free)) return;
    // The first with a note is a little higher than any others with it, unless this says so.
    rules.ChordSymbolYPadding = rules.ChordSymbolYOffset + 0.1;
    const notes = new Map([[0, measure.beginInstructionsWidth]]);
    for (const row of system.GraphicalMeasures[index]) for (const e of row?.staffEntries || []) if (e.graphicalVoiceEntries.some((v) => v.notes.some((n) => !n.sourceNote.isWholeRest()))) notes.set(time(e), x(e));
    const cols = [...notes, [measure.parentSourceMeasure.Duration.RealValue, end]].sort((a, b) => a[0] - b[0]);
    const at = (t) => { const k = Math.max(1, cols.findIndex(([s]) => s > t + 1e-4)), [[a, from], [b, to]] = cols.slice(k - 1); return from + (to - from) * Math.max(0, t - a) / (b - a); };
    for (const w of list) if (w.free) w.x = at(w.t) + rules.ChordSymbolRelativeXOffset + (w.wide < rules.ChordSymbolExtraXShiftWidthThreshold ? rules.ChordSymbolExtraXShiftForShortChordSymbols : 0);
    // None over the one before it or after it, or past the barline.
    list.forEach((w, k) => { if (k && w.free) w.x = Math.max(w.x, list[k - 1].x + list[k - 1].wide + gap); });
    list.reverse().forEach((w, k) => { if (w.free) w.x = Math.min(w.x, (k ? list[k - 1].x - gap : end) - w.wide); });
    for (const w of list) if (w.free) w.c.PositionAndShape.RelativePosition.x = w.x - w.from;
  };
  // Room for all of a note's chords before the next note's.
  widths.calculateElongationFactorFromStaffEntries = function (entries, ...of) {
    const out = widen.call(this, entries, ...of), list = entries.filter((e) => chordsOf(e).length), left = (e) => x(e) + chordsOf(e)[0].PositionAndShape.BorderLeft;
    list.slice(1).forEach((next, k) => {
      const all = chordsOf(list[k]), room = left(next) - left(list[k]);
      if (all.length > 1 && room > 0) out.factor = Math.max(out.factor, (all[all.length - 1].PositionAndShape.BorderRight - all[0].PositionAndShape.BorderLeft + this.rules.ChordSymbolXSpacing) / room);
    });
    return out;
  };
}
/* The times through an ending is for: "1", "1, 2", "1-3". */
const numbers = (text = '') => [...text.matchAll(/(\d+)(?:\s*[-–]\s*(\d+))?/g)].flatMap(([, a, b = a]) => Array.from({ length: Math.min(20, Math.max(1, b - a + 1)) }, (_, k) => Number(a) + k));

/* ---------- Reading files: .musicxml / .xml, or compressed .mxl (a zip) ---------- */

const inflate = (bytes) => inflateRaw(bytes);

async function unzip(buf) {
  const v = new DataView(buf);
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) {
    if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('not a zip');
  const count = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const files = {};
  for (let n = 0; n < count; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true);
    const size = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true);
    const extraLen = v.getUint16(p + 30, true);
    const commentLen = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(buf, p + 46, nameLen));
    const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    files[name] = { method, data: new Uint8Array(buf, start, size) };
    p += 46 + nameLen + extraLen + commentLen;
  }
  const read = async (f) => new TextDecoder().decode(f.method === 8 ? await inflate(f.data) : f.data);
  let root = null;
  if (files['META-INF/container.xml']) {
    const c = new DOMParser().parseFromString(await read(files['META-INF/container.xml']), 'application/xml');
    root = c.querySelector('rootfile')?.getAttribute('full-path');
  }
  if (!root || !files[root]) root = Object.keys(files).find((k) => !k.startsWith('META-INF') && /\.(xml|musicxml)$/i.test(k));
  if (!root) throw new Error('no score in zip');
  return read(files[root]);
}

/* A picked file -> MusicXML text. */
export async function readPieceFile(file) {
  const buf = await file.arrayBuffer();
  const head = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
  if (head[0] === 0x50 && head[1] === 0x4b) return unzip(buf);
  let text = new TextDecoder().decode(buf);
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  if (/^\s*<\?xml[^>]*encoding="utf-16/i.test(text) || head[0] === 0xff || head[0] === 0xfe) text = new TextDecoder('utf-16').decode(buf);
  return text;
}

export function parseXML(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.querySelector('parsererror') || doc.documentElement.nodeName !== 'score-partwise') throw new Error('not a MusicXML score');
  return doc;
}

/* Layout hints (default-x and friends) make up most of a file and the player
   lays the music out itself, so they are dropped before a piece goes in a link. */
const DROP_ATTRS = ['default-x', 'default-y', 'relative-x', 'relative-y', 'width', 'color', 'font-family', 'font-size', 'font-style', 'font-weight', 'bezier-x', 'bezier-y', 'print-spacing'];

export function slimXML(text) {
  const doc = parseXML(text);
  const walk = document.createTreeWalker(doc, NodeFilter.SHOW_ALL);
  const drop = [];
  for (let n = walk.currentNode; n; n = walk.nextNode()) {
    if (n.nodeType === Node.COMMENT_NODE || n.nodeType === Node.PROCESSING_INSTRUCTION_NODE || n.nodeType === Node.DOCUMENT_TYPE_NODE) drop.push(n);
    else if (n.nodeType === Node.TEXT_NODE && !n.nodeValue.trim()) drop.push(n);
    else if (n.nodeType === Node.ELEMENT_NODE) {
      for (const a of DROP_ATTRS) n.removeAttribute(a);
      if (n.nodeName === 'encoding' || n.nodeName === 'defaults' || n.nodeName === 'appearance') drop.push(n);
    }
  }
  drop.forEach((n) => n.remove());
  return new XMLSerializer().serializeToString(doc);
}

export function pieceInfo(text) {
  const doc = parseXML(text);
  const pick = (sel) => doc.querySelector(sel)?.textContent.trim() || '';
  const credit = [...doc.querySelectorAll('credit')].find((c) => c.querySelector('credit-type')?.textContent === 'title');
  const title = pick('work > work-title') || pick('movement-title') || credit?.querySelector('credit-words')?.textContent.trim() || '';
  const parts = [...doc.querySelectorAll('part-list > score-part')].map((p) => p.querySelector('part-name')?.textContent.trim() || '');
  const measures = doc.querySelector('part')?.querySelectorAll(':scope > measure').length || 0;
  return { title, parts, measures };
}
