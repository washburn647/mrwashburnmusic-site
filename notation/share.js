/* Sharing a tune: a link that has all of it (link.js), to copy, send, or scan with a phone, and the
   MusicXML file for other programs. A link opens in view.js, on the public page (page.js). */
import { pack } from './link.js';
import { toXML } from './xml.js';
import { loadScript } from '/lesson/score.js';
import { QR_SRC } from '/lesson/paths.js';
import { h, svg } from './parts.js';

/* The longest link that makes a QR code a phone can read off a screen. */
const MOST_QR = 1200;

export const linkTo = async (tune) => `${location.origin}/notation/#t=${await pack(tune)}`;

/** Saves the tune as a file. */
export function saveFile(tune) {
  const a = h('a', { href: URL.createObjectURL(new Blob([toXML(tune)], { type: 'application/vnd.recordare.musicxml+xml' })),
    download: `${(tune.title || 'Tune').replace(/[\\/:*?"<>|\s]+/g, ' ').trim() || 'Tune'}.musicxml` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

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

/** Opens the box to share it from. */
export async function share(tune) {
  const code = h('div', { class: 'ns-qr' });
  const copyB = h('button', { type: 'button', class: 'primary', disabled: true }, 'Copy link');
  const sendB = navigator.share && h('button', { type: 'button', disabled: true }, 'Send');
  const box = h('dialog', { class: 'ns-share', 'aria-label': 'Share', onclick: (e) => { if (e.target === box) box.close(); }, onclose: () => box.remove() },
    code, h('div', { class: 'ns-share-by' }, copyB, sendB,
      h('button', { type: 'button', onclick: () => saveFile(tune) }, 'Download MusicXML'),
      h('p', {}, 'The link has the tune as it is now.'),
      h('button', { type: 'button', class: 'ns-x', 'aria-label': 'Close', onclick: () => box.close() }, '×')));
  document.body.append(box);
  box.showModal();
  const link = await linkTo(tune);
  const copied = (yes) => { copyB.textContent = yes ? 'Copied' : 'Couldn’t copy'; clearTimeout(copied.t); copied.t = setTimeout(() => { copyB.textContent = 'Copy link'; }, 2500); };
  copyB.onclick = () => navigator.clipboard.writeText(link).then(() => copied(true), () => copied(false));
  copyB.disabled = false;
  if (sendB) {
    sendB.onclick = () => navigator.share({ title: tune.title || 'A tune', url: link }).catch(() => { /* let go of */ });
    sendB.disabled = false;
  }
  const picture = await qrCode(link).catch(() => null);
  if (picture) code.append(picture); else code.hidden = true;
}
