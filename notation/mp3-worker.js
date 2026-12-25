/* Makes an MP3 of some sound (mp3.js asks), off to the side so the page doesn't stop for it. */
importScripts('/assets/vendor/lame/lame.min.js');

const KBPS = 128, FRAME = 1152;            // samples in each frame of an MP3
const TOP = 0.9, QUIET = 0.0005;           // how loud its loudest moment is, and what's as good as silence

onmessage = ({ data: { samples, rate } }) => {
  let top = 0, end = samples.length;
  for (let i = 0; i < samples.length; i++) top = Math.max(top, Math.abs(samples[i]));
  while (end && Math.abs(samples[end - 1]) < QUIET) end--;
  const to = top ? 32767 * TOP / top : 0, mp3 = new self.lamejs.Mp3Encoder(1, rate, KBPS), made = [];
  for (let i = 0; i < end; i += FRAME) {
    const part = mp3.encodeBuffer(Int16Array.from(samples.subarray(i, Math.min(i + FRAME, end)), (x) => x * to));
    if (part.length) made.push(part);
    if (i / FRAME % 100 === 0) postMessage({ part: i / end });
  }
  made.push(mp3.flush());
  postMessage({ made });
};
