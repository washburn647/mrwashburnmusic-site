/* Sharing a tune: a link that has all of it (link.js), to copy, send, scan with a phone or print on a
   page of the music; a picture of it (picture.js); and the MusicXML file or ABC (abc.js) for other
   programs and sites. A link opens in view.js, on the public page (page.js). */
import { pack } from './link.js';
import { toXML } from './xml.js';
import { toABC } from './abc.js';
import { printTune } from './print.js';
import { picture } from './picture.js';
import { loadScript } from '/lesson/score.js';
import { QR_SRC } from '/lesson/paths.js';
import { h, svg } from './parts.js';

/* The longest link that makes a QR code a phone can read off a screen. */
const MOST_QR = 1200;

export const linkTo = async (tune) => `${location.origin}/notation/#t=${await pack(tune)}`;

const nameOf = (tune) => (tune.title || 'Tune').replace(/[\\/:*?"<>|\s]+/g, ' ').trim() || 'Tune';
function save(blob, name) {
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
/** Saves the tune as a file. */
export const saveFile = (tune) => save(new Blob([toXML(tune)], { type: 'application/vnd.recordare.musicxml+xml' }), `${nameOf(tune)}.musicxml`);

/** A link as a QR code, or null when it's too long for one. */
export async function qrCode(link) {
  if (link.length > MOST_QR) return null;
  await loadScript(QR_SRC);
  const q = window.qrcode(0, 'L');
  q.addData(link);
  q.make();
  const n = q.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return svg(`-3 -3 ${n + 6} ${n + 6}`, `<path d="${d}"/>`);
}

const button = (label, act, more = {}) => h('button', { type: 'button', onclick: act, ...more }, label);
/* A box with something to look at, and what to do with it. */
function open(name, look, ...does) {
  const box = h('dialog', { class: 'ns-share', 'aria-label': name, onclick: (e) => { if (e.target === box) box.close(); }, onclose: () => box.remove() },
    look, h('div', { class: 'ns-share-by' }, does, button('×', () => box.close(), { class: 'ns-x', 'aria-label': 'Close' })));
  document.body.append(box);
  box.showModal();
  return box;
}
/* A button that copies: what() starts it, and it says how that went. */
function copier(label, what, more = {}) {
  let t = 0;
  const b = button(label, () => what().then(() => 'Copied', () => 'Couldn’t copy').then((said) => { b.textContent = said; clearTimeout(t); t = setTimeout(() => { b.textContent = label; }, 2500); }), more);
  return b;
}
const letGo = () => { /* they thought better of it */ };

/** Opens the box to share it from. bars: the first and last measure of what's selected, for the
    picture. */
export async function share(tune, bars) {
  const code = h('div', { class: 'ns-qr' });
  let link = '';
  const copyB = copier('Copy link', () => navigator.clipboard.writeText(link), { class: 'primary', disabled: true });
  const sendB = navigator.share && button('Send', () => navigator.share({ title: tune.title || 'A tune', url: link }).catch(letGo), { disabled: true });
  const printB = button('Print with the code', () => printTune(tune, code.firstChild.cloneNode(true)), { hidden: true });
  const box = open('Share', code, copyB, sendB, printB,
    button(bars ? 'Picture of what’s selected' : 'Picture', () => { box.close(); sharePicture(tune, bars); }),
    button('Download MusicXML', () => saveFile(tune)),
    copier('Copy ABC', () => navigator.clipboard.writeText(toABC(tune))),
    h('p', {}, 'The link has the tune as it is now.'));
  link = await linkTo(tune);
  for (const b of [copyB, sendB]) if (b) b.disabled = false;
  const squares = await qrCode(link).catch(() => null);
  if (squares) code.append(squares); else code.hidden = true;
  printB.hidden = !squares;
}

/** Opens a box with a picture of it, or of some measures, to copy, save or send. */
export async function sharePicture(tune, bars = []) {
  const look = h('div', { class: 'ns-picture' });
  let made = null;
  const copyB = copier('Copy', () => navigator.clipboard.write([new ClipboardItem({ 'image/png': made })]), { class: 'primary', disabled: true });
  const saveB = button('Download', () => save(made, `${nameOf(tune)}.png`), { disabled: true });
  const sendB = navigator.canShare?.({ files: [new File([''], 'a.png', { type: 'image/png' })] })
    && button('Send', () => navigator.share({ files: [new File([made], `${nameOf(tune)}.png`, { type: 'image/png' })] }).catch(letGo), { disabled: true });
  const box = open('Picture', look, copyB, saveB, sendB);
  try {
    const { blob, width } = await picture(tune, ...bars);
    made = blob;
    const img = h('img', { src: URL.createObjectURL(blob), alt: 'The music' });
    box.addEventListener('close', () => URL.revokeObjectURL(img.src));
    look.style.width = `${width}px`;
    look.append(img);
    for (const b of [copyB, saveB, sendB]) if (b) b.disabled = false;
  } catch (e) { console.error(e); look.textContent = 'That picture couldn’t be made'; }
}
