/* On the audio thread: a recording at any speed, pitch kept (the Old Time Corner's Stretch),
   looping between two points if asked. Messages:
     { load: [left, right] }           the recording's channels (Float32Arrays, moved over)
     { play: { pos, speed } }          from pos seconds at speed
     { loop: [a, b] | null }           go back to a on reaching b (seconds)
     { stop: true }
   It tells the page where it is ({ at }, seconds into the recording) about 30 times a second,
   and { end: true } when it runs out. */

import { Stretch } from '../oldtime/stretch.js';

registerProcessor('tools-slow', class extends AudioWorkletProcessor {
  constructor() {
    super();
    this.engine = new Stretch(sampleRate);
    this.playing = false;
    this.loop = null;
    this.since = 0;
    this.port.onmessage = ({ data }) => {
      if (data.load) { this.engine.load(data.load); this.playing = false; }
      if ('loop' in data) this.loop = data.loop;
      if (data.play) { this.engine.start(data.play.pos, data.play.speed); this.playing = true; }
      if (data.stop) this.playing = false;
    };
  }

  where() {
    const e = this.engine;
    return (e.speed === 1 ? e.read : e.src) / sampleRate;
  }

  process(inputs, outputs) {
    if (!this.playing) return true;
    const outs = outputs.map((o) => o[0] || null);
    const n = outs[0] ? outs[0].length : 128;
    let at = this.where();
    if (this.loop && at >= this.loop[1]) {
      this.engine.start(this.loop[0], this.engine.speed);
      at = this.loop[0];
    }
    this.engine.fill(outs, 0, n);
    if ((this.since += n) >= sampleRate / 30) {
      this.since = 0;
      this.port.postMessage({ at });
    }
    if (!this.loop && at >= this.engine.len / sampleRate) {
      this.playing = false;
      this.port.postMessage({ end: true });
    }
    return true;
  }
});
