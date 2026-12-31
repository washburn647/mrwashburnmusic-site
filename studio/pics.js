/* A picture from this device, for the live site: drawn afresh as a JPEG at most `side` px across,
   which leaves out what a camera or phone keeps in the file (the time, the place, the device),
   then uploaded (/studio/api/live/pic/, see worker/index.js). Resolves to its address on the
   site, or throws an Error saying what went wrong. News posts and the homepage editor use it. */

/* The JPEG without its APP1 and APP13 segments (Exif, XMP, IPTC: what a camera or phone keeps).
   Safari writes an Exif segment into every JPEG a canvas makes, so a picture drawn afresh on an
   iPhone or iPad still needs this before the Worker takes it (plainJpeg in worker/index.js). */
export function bare(b) {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return b;
  const keep = [b.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= b.length && b[i] === 0xff) {
    const marker = b[i + 1];
    if (marker === 0xff) { i += 1; continue; }
    if (marker === 0xda) break;
    const end = i + 2 + ((b[i + 2] << 8) | b[i + 3]);
    if (marker !== 0xe1 && marker !== 0xed) keep.push(b.subarray(i, end));
    i = end;
  }
  keep.push(b.subarray(i));
  const out = new Uint8Array(keep.reduce((n, k) => n + k.length, 0));
  let at = 0;
  for (const k of keep) { out.set(k, at); at += k.length; }
  return out;
}

/* A canvas as a JPEG of at most 1.4 MB, with nothing a camera would keep. */
export async function canvasJpeg(canvas) {
  for (const q of [0.85, 0.75, 0.6, 0.45]) {
    const blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', q));
    if (blob && blob.size <= 1.4 * 1024 * 1024) return new Blob([bare(new Uint8Array(await blob.arrayBuffer()))], { type: 'image/jpeg' });
  }
  throw new Error('That picture is too big');
}

async function decode(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) {}
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } catch (e) {
    throw new Error('Could not read that picture');
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function shrink(file, side) {
  const bmp = await decode(file);
  const bw = bmp.naturalWidth || bmp.width;
  const bh = bmp.naturalHeight || bmp.height;
  const scale = Math.min(1, side / Math.max(bw, bh));
  const w = Math.max(1, Math.round(bw * scale));
  const ht = Math.max(1, Math.round(bh * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = ht;
  const g = canvas.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, w, ht);
  g.drawImage(bmp, 0, 0, w, ht);
  return canvasJpeg(canvas);
}

export async function uploadPicture(file, side = 1600) {
  const id = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const r = await fetch(`/studio/api/live/pic/${id}.jpg`, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: await shrink(file, side) });
  if (!r.ok) {
    let why = '';
    try { why = (await r.json()).error || ''; } catch (e) {}
    throw new Error(r.status === 401 ? 'Sign in again' : `Could not add the picture (${why || r.status})`);
  }
  return `/api/live/pic/${id}.jpg`;
}
