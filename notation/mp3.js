/* A tune, or some of it, as an MP3: what Play plays (play.js), made by LAME
   (assets/vendor/lame) in a worker (mp3-worker.js). Nothing leaves the device. */
import { render, lasts } from './play.js';
import { excerpt } from './tune.js';

/* What's in one: all of a tune, its measures bars, [from, to], by themselves; or from one place in it to another, as play.js plays them. */
const some = (tune, bars) => (typeof bars?.[0] === 'number' ? [excerpt(tune, ...bars)] : [tune, bars]);
/** How long that is, in seconds, once through at full speed. */
export const seconds = (tune, bars) => lasts(...some(tune, bars));

/* What a music app shows for it, at the front of the file (ID3v2.3). */
function tag(list) {
  const frames = list.filter(([, text]) => text).map(([id, text]) => {
    // UTF-16, the byte order said first.
    const said = new Uint8Array(3 + 2 * text.length), at = new DataView(said.buffer);
    at.setUint8(0, 1);
    at.setUint16(1, 0xFFFE);
    for (let k = 0; k < text.length; k++) at.setUint16(3 + 2 * k, text.charCodeAt(k), true);
    const head = new Uint8Array(10);
    head.set(new TextEncoder().encode(id));
    new DataView(head.buffer).setUint32(4, said.length);
    return [head, said];
  }).flat();
  const size = frames.reduce((n, x) => n + x.length, 0), seven = (k) => (size >> (7 * k)) & 127;
  return size ? [new Uint8Array([0x49, 0x44, 0x33, 3, 0, 0, seven(3), seven(2), seven(1), seven(0)]), ...frames] : [];
}

/** Some sound (samples, one channel, at rate) as an MP3 as loud as it is, all of it: a recording that goes with others. */
export function soundMp3(samples, rate, { progress = () => {} } = {}) {
  const worker = new Worker(new URL('./mp3-worker.js', import.meta.url));
  return new Promise((yes, no) => {
    worker.onmessage = ({ data }) => (data.made ? yes(new Blob(data.made, { type: 'audio/mpeg' })) : progress(data.part));
    worker.onerror = (e) => no(new Error(e.message || 'the encoder didn’t start'));
    worker.postMessage({ samples, rate, level: 1 });
  }).finally(() => worker.terminate());
}

/** Makes one. how: { speed, click, count, times }, and on: { progress(part), signal }, are play.js's render's. Returns a Blob. */
export async function mp3(tune, bars, how = {}, { progress = () => {}, signal } = {}) {
  const [its, places] = some(tune, bars), { samples, rate } = await render(its, { ...how, bars: places }, { progress: (part) => progress(part / 4), signal });
  const worker = new Worker(new URL('./mp3-worker.js', import.meta.url));
  try {
    const made = await new Promise((yes, no) => {
      worker.onmessage = ({ data }) => (data.made ? yes(data.made) : progress((1 + 3 * data.part) / 4));
      worker.onerror = (e) => no(new Error(e.message || 'the encoder didn’t start'));
      signal?.addEventListener('abort', () => no(new DOMException('Stopped', 'AbortError')));
      worker.postMessage({ samples, rate });
    });
    return new Blob([...tag([['TIT2', tune.title], ['TPE1', tune.composer]]), ...made], { type: 'audio/mpeg' });
  } finally { worker.terminate(); }
}
