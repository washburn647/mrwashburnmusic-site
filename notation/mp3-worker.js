/* Makes an MP3 of some sound (mp3.js asks), off to the side so the page doesn't stop for it. */
importScripts('/assets/vendor/lame/lame.min.js');

const KBPS = 128, FRAME = 1152;            // samples in each frame of an MP3
const TOP = 0.9, QUIET = 0.0005;           // how loud its loudest moment is, and what's as good as silence

/* level: as loud as it is (1), not made as loud as it can be, and all of it: a recording that goes with others. */
onmessage = ({ data: { samples, rate, level } }) => {
  let top = 0, end = samples.length;
  for (let i = 0; i < samples.length; i++) top = Math.max(top, Math.abs(samples[i]));
  if (!level) while (end && Math.abs(samples[end - 1]) < QUIET) end--;
  const to = level ? 32767 * level : top ? 32767 * TOP / top : 0, mp3 = new self.lamejs.Mp3Encoder(1, rate, KBPS), made = [];
  for (let i = 0; i < end; i += FRAME) {
    const part = mp3.encodeBuffer(Int16Array.from(samples.subarray(i, Math.min(i + FRAME, end)), (x) => Math.max(-32768, Math.min(32767, x * to))));
    if (part.length) made.push(part);
    if (i / FRAME % 100 === 0) postMessage({ part: i / end });
  }
  made.push(mp3.flush());
  postMessage({ made });
};
