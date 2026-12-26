/* Sharing a tune: a link that has all of it (link.js), to copy, send or scan with a phone; a picture of
   it (picture.js); an MP3 (mp3.js); and the MusicXML or MIDI (midifile.js) file, or ABC (abc.js), for other programs and sites; and its chords, or its words
   with them, as text (astext.js). A link opens in view.js,
   on the public page (page.js). */
import { pack } from './link.js';
import { toXML } from './xml.js';
import { toABC } from './abc.js';
import { toMidi } from './midifile.js';
import { chartText, wordsText } from './astext.js';
import { chordsIn } from './chords.js';
import { singer } from './song.js';
import { picture } from './picture.js';
import { mp3, seconds } from './mp3.js';
import { hush } from './play.js';
import { controls } from './mix.js';
import { loadScript } from '/lesson/score.js';
import { QR_SRC } from '/lesson/paths.js';
import { h, svg } from './parts.js';

/* The longest link that makes a QR code a phone can read off a screen. */
const MOST_QR = 1200;

/** A link to a tune; or with a task, to an activity (task.js). */
export const linkTo = async (tune, task) => `${location.origin}/notation/#t=${await pack(tune, task)}`;

const nameOf = (tune) => (tune.title || 'Tune').replace(/[\\/:*?"<>|\s]+/g, ' ').trim() || 'Tune';
function save(blob, name) {
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
/** Saves the tune as a file. */
export const saveFile = (tune) => save(new Blob([toXML(tune)], { type: 'application/vnd.recordare.musicxml+xml' }), `${nameOf(tune)}.musicxml`);
const saveMidi = (tune) => save(new Blob([toMidi(tune)], { type: 'audio/midi' }), `${nameOf(tune)}.mid`);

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

/** Where a link's QR code goes: { el, show(link) }. Pressed, it fills the screen, for a room to scan. */
export function codeBox() {
  const el = h('button', { type: 'button', class: 'ns-qr', 'aria-label': 'QR code: make it fill the screen', onclick: () => el.classList.toggle('big') });
  return { el, async show(link) {
    const squares = await qrCode(link).catch(() => null);
    el.hidden = !squares;
    el.replaceChildren(squares || '');
  } };
}

export const button = (label, act, more = {}) => h('button', { type: 'button', onclick: act, ...more }, label);
/** A box with something to look at, and what to do with it. */
export function open(name, look, ...does) {
  const box = h('dialog', { class: 'ns-share', 'aria-label': name, onclick: (e) => { if (e.target === box) box.close(); }, onclose: () => box.remove() },
    look, h('div', { class: 'ns-share-by' }, does, button('×', () => box.close(), { class: 'ns-x', 'aria-label': 'Close' })));
  document.body.append(box);
  box.showModal();
  return box;
}
/** A button that copies: what() starts it, and it says how that went. */
export function copier(label, what, more = {}) {
  let t = 0;
  const b = button(label, () => what().then(() => 'Copied', () => 'Couldn’t copy').then((said) => { b.textContent = said; clearTimeout(t); t = setTimeout(() => { b.textContent = label; }, 2500); }), more);
  return b;
}
const letGo = () => { /* they thought better of it */ };
/** A button that sends link() with whatever the device sends things with, where there's something. */
export const linkSender = (title, link, more) => navigator.share && button('Send', () => navigator.share({ title, url: link() }).catch(letGo), more);
/* A button that sends a file with whatever the device sends things with, where there's something: what() is the file. */
const sender = (type, what) => navigator.canShare?.({ files: [new File([''], 'a', { type })] }) && button('Send', () => navigator.share({ files: [what()] }).catch(letGo), { disabled: true });

/** Opens the box to share it from. bars: the first and last measure of what's selected, for the
    picture and the MP3; how: how fast it's playing, and with what clicks (mix.js's controls); activity():
    opens the box to make one of it (activity.js), where it can be. */
export async function share(tune, bars, how, activity) {
  const code = codeBox();
  let link = '';
  const copyB = copier('Copy link', () => navigator.clipboard.writeText(link), { class: 'primary', disabled: true });
  const sendB = linkSender(tune.title || 'A tune', () => link, { disabled: true });
  const pair = (...two) => h('div', { class: 'ns-pair' }, two), file = (kind, act) => button(kind, () => act(tune), { title: 'Download', 'aria-label': `Download ${kind}` });
  const chorded = chordsIn(tune).length > 0, copies = (label, as) => copier(label, () => navigator.clipboard.writeText(as(tune)));
  const lookB = button(bars ? 'Picture of what’s selected' : 'Picture', () => { box.close(); sharePicture(tune, bars); }), soundB = button(bars ? 'MP3 of what’s selected' : 'MP3', () => { box.close(); shareSound(tune, bars, how); });
  const box = open('Share', code.el, copyB, sendB,
    activity && button('Make an activity', () => { box.close(); activity(); }),
    ...(bars ? [lookB, soundB] : [pair(lookB, soundB)]),
    pair(file('MusicXML', saveFile), file('MIDI', saveMidi)),
    copies('Copy ABC', toABC), chorded && copies('Copy chart', chartText), singer(tune) !== null && copies(chorded ? 'Copy words and chords' : 'Copy words', wordsText),
    h('p', {}, `The link has the tune as it is now${tune.found ? ', and how much of it is right' : ''}.`));
  link = await linkTo(tune);
  for (const b of [copyB, sendB]) if (b) b.disabled = false;
  await code.show(link);
}

/** Opens a box with a picture of it, or of some measures, to copy, save or send. */
export async function sharePicture(tune, bars = []) {
  const look = h('div', { class: 'ns-picture' });
  let made = null;
  const copyB = copier('Copy', () => navigator.clipboard.write([new ClipboardItem({ 'image/png': made })]), { class: 'primary', disabled: true });
  const saveB = button('Download', () => save(made, `${nameOf(tune)}.png`), { disabled: true }), sendB = sender('image/png', () => new File([made], `${nameOf(tune)}.png`, { type: 'image/png' }));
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

const LONGEST = 12 * 60;       // seconds in an MP3 of something more than once through
/** Opens a box with it as an MP3, or some measures of it, to hear, save or send: as fast as it's
    playing and with the same clicks, or as they choose there. */
export function shareSound(tune, bars, { speed = 1, click = false, count = false } = {}) {
  const look = h('div', { class: 'ns-heard' }), once = seconds(tune, bars);
  let made = null, name = '', stop = null, wait = 0, src = '';
  const saveB = button('Download', () => save(made, name), { class: 'primary' }), sendB = sender('audio/mpeg', () => new File([made], name, { type: 'audio/mpeg' }));
  const { how, rate, clicks } = controls(again, { speed, click, count });
  const times = h('select', { 'aria-label': 'Times through', onchange: () => again() }, ['Once', 'Twice', '3 times', '4 times', '5 times', '6 times'].map((said, k) => h('option', { value: k + 1 }, said)));
  function forget() { stop?.abort(); clearTimeout(wait); URL.revokeObjectURL(src); }
  /* Made again a moment after the last change. */
  function again() {
    forget();
    for (const o of times.options) o.disabled = o.index > 0 && (o.index + 1) * once / how.speed > LONGEST;
    while (times.selectedOptions[0].disabled) times.selectedIndex--;
    for (const b of [saveB, sendB]) if (b) b.disabled = true;
    if (!once) { look.textContent = 'There’s nothing to hear in it yet'; return; }
    look.replaceChildren(h('progress', { 'aria-label': 'Making it', max: 1, value: 0 }));
    wait = setTimeout(make, 400);
  }
  async function make() {
    const { signal } = stop = new AbortController(), bar = look.firstChild;
    try {
      const file = await mp3(tune, bars, { ...how, times: Number(times.value) }, { progress: (part) => { bar.value = part; }, signal });
      if (signal.aborted) return;
      made = file;
      name = `${nameOf(tune)}${how.speed === 1 ? '' : ` ${Math.round(how.speed * 100)}%`}.mp3`;
      src = URL.createObjectURL(file);
      look.replaceChildren(h('audio', { controls: true, src, onplay: hush }));
      for (const b of [saveB, sendB]) if (b) b.disabled = false;
    } catch (e) { if (!signal.aborted) { console.error(e); look.textContent = 'That MP3 couldn’t be made'; } }
  }
  open('MP3', h('div', { class: 'ns-heard-as' }, look, h('div', { class: 'ns-how' }, rate, times, clicks)), saveB, sendB).addEventListener('close', forget);
  again();
}
