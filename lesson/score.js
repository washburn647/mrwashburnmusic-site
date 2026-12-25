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
  }
  return drawer;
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
