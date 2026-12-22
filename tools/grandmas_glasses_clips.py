"""Cuts Grandma's Glasses' packed clips (videos/grandmas-glasses/clips/) from the green-screen take,
and writes song.js: where each line of each take is.

  python tools/grandmas_glasses_clips.py "Grandma's Glasses.MP4" "Grandma's Glasses.wav" [name ...]

One camera file for every take, filmed on its side (head to the left): Intro take 1, the rhyme four
times (his voice higher each time), "bigger or smaller?" asked three times, Outro take 1. The sound
is the recorder's WAV. Every time below is seconds into the WAV; the camera's file runs OFF behind.

Each clip is a list of stretches [from, to], played one straight after another (the pauses between
them cut out), the picture blended over BLEND frames at each cut so he doesn't jump.

  intro  the stories and the motions; it stops before its "Here we go", since every take starts
         with "Ready? Here we go"
  v1-v4  the rhyme, lowest voice (biggest glasses) to highest (teeny tiny)
  q1-q3  "Should we make the glasses bigger or smaller?"
  wait   Kyle waiting, hands together, after q2, as a loop
  outro  goodbye

The keying (Kyle on top, his cut-out underneath, 720 x 2560) is Miss White's
(tools/miss_white_clips.py). Only the wall is different: here his hands reach nearly to the top of
the green screen (Grandpa's hat), so the wall is cut along the screen's own edge (EDGE).

Needs ffmpeg, numpy, scipy, opencv and soundfile.
"""
import sys, os, json, subprocess, tempfile, numpy as np, soundfile as sf
import miss_white_clips as mw

FPS = mw.FPS
OFF = 2.768                   # an event at t in the WAV is at t - OFF in the camera's file
EDGE = [(0, 57), (150, 63), (300, 68), (600, 78), (1080, 82)]   # the top of the green screen (x, row)
FLOOR = 1860                  # below here is the floor past the green screen, cut off
LOUD = -16                    # LUFS, every clip
BLEND = 4                     # frames, at each cut
HERE = os.path.dirname(os.path.abspath(__file__))
DIR = os.path.join(HERE, '..', 'videos', 'grandmas-glasses')

CLIPS = {
  'intro': [
    [26.50, 30.80], [31.12, 32.05], [32.46, 35.50], [36.05, 38.78], [39.05, 41.60], [42.08, 44.42],
    [45.64, 46.48], [46.95, 47.75], [48.22, 53.68], [54.58, 55.16], [55.95, 57.55], [57.90, 58.94],
    [59.55, 61.34], [61.98, 64.50], [65.14, 68.40], [68.86, 70.36], [71.50, 73.30], [74.00, 75.66],
    [76.50, 83.98], [84.38, 88.32], [88.80, 92.72], [93.92, 95.62], [96.05, 99.42], [99.70, 101.36],
  ],
  'v1': [[146.72, 163.35]],
  'v2': [[168.38, 185.60]],
  'v3': [[191.98, 209.70]],
  'v4': [[213.86, 227.85], [228.40, 237.45]],
  'q1': [[270.15, 272.95]], 'q2': [[279.95, 283.05]], 'q3': [[289.02, 291.90]],
  'wait': [[284.0, 288.3]],
  'outro': [[317.85, 324.25]],
}

# When Kyle starts each motion of each take: Grandma's glasses, her hat, her arms folded, on her
# lap; Grandpa's glasses, his hat, his arms folded, "just like that".
MOTIONS = {
  'v1': [147.85, 150.35, 152.05, 154.40, 156.05, 157.75, 159.55, 161.65],
  'v2': [170.25, 172.25, 174.05, 176.05, 178.05, 179.95, 181.75, 183.85],
  'v3': [193.75, 195.70, 197.45, 199.75, 201.65, 204.10, 205.80, 207.95],
  'v4': [220.10, 222.20, 224.10, 226.55, 228.70, 231.50, 233.30, 235.45],
}
# The words "bigger" and "smaller" in each question.
ASKS = {'q1': [271.58, 272.19], 'q2': [281.64, 282.20], 'q3': [290.60, 291.38]}
# What the room does in the intro, as Kyle says it.
CUES = [
  [27.7, 'arrive'], [33.6, 'g', 'glasses'], [36.3, 'tiny'], [42.1, 'size', 1], [42.6, 'g', 'glasses'], [48.4, 'g', 'glasses'],
  [51.2, 'g', 'hat'], [54.6, 'g', 'fold'], [57.9, 'g', 'lap'], [60.3, 'p', 'look'], [62.6, 'p', 'glasses'],
  [67.0, 'p', 'hat'], [71.9, 'p', 'fold'], [74.1, 'p', 'that'], [79.9, 'big'], [80.4, 'small'],
  [82.0, 'smaller'], [84.6, 'smaller'], [90.0, 'tiny'], [94.3, 'big'], [94.9, 'small'], [99.9, 'off'],
]
# Outro: "good job", "show that one to your grandma or grandpa", "I hope they'll love it", "another song".
BYE = [[317.99, 'cheer'], [320.0, 'wave'], [321.7, 'love'], [322.8, 'bye']]


_alpha = mw.alpha
def alpha(f):
  f = f.copy()
  top = np.interp(np.arange(f.shape[1]), *zip(*EDGE))
  rows = np.arange(100)[:, None] < top[None]
  f[:100][rows] = (30, 160, 90)
  f[FLOOR:] = (30, 160, 90)
  return _alpha(f)


def frames(name):
  """The clip's packed frames, its cuts blended. Yields them; a cut's frames come from both sides."""
  held = []
  for i, (a, b) in enumerate(CLIPS[name]):
    last = i == len(CLIPS[name]) - 1
    n = count(a, b)
    out = []
    for k, f in enumerate(mw.frames(a - OFF, b - OFF + (0 if last else BLEND / FPS))):
      if k >= n + (0 if last else BLEND): break
      f = mw.key(f, alpha(f))
      if k < len(held):
        w = (k + 1) / (len(held) + 1)
        f = (held[k].astype(np.float32) * (1 - w) + f.astype(np.float32) * w).astype(np.uint8)
      if k < n: yield f
      else: out.append(f)
    held = out


def count(a, b): return int(round((b - a) * FPS))


def sound(name):
  """The clip's sound: each stretch as long as its frames, crossfaded over 30 ms at the cuts."""
  x = 0.015; parts = []
  sr = mw.SR; nx = int(x * sr)
  total = sum(count(a, b) for a, b in CLIPS[name])
  out = np.zeros(int(total / FPS * sr) + sr // 5, np.float32)
  at = 0
  for a, b in CLIPS[name]:
    n = int(round(count(a, b) / FPS * sr)); s = int(round(a * sr)); p = int(round(at / FPS * sr))
    lo = nx if p else 0
    seg = mw.AUD[s - lo:s + n + nx].copy()
    if lo: seg[:2 * nx] *= np.linspace(0, 1, 2 * nx)
    seg[-2 * nx:] *= np.linspace(1, 0, 2 * nx)
    out[p - lo:p - lo + len(seg)] += seg
    at += count(a, b)
  return mw.fade(out[:int(total / FPS * sr)], 0.03, 0.15)


def loudness(wav):
  r = subprocess.run(['ffmpeg', '-hide_banner', '-i', wav, '-af', 'highpass=f=70,ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
  return float(r.rsplit('I:', 1)[1].split()[0])


def where(name, t):
  """Seconds into the clip where the WAV's time t is."""
  at = 0
  for a, b in CLIPS[name]:
    if t <= b: return round(at + max(0, t - a), 2)
    at += count(a, b) / FPS
  return round(at, 2)


def make(name):
  aud = sound(name)
  wav = os.path.join(tempfile.gettempdir(), f'glasses-{name}.wav'); sf.write(wav, aud, mw.SR)
  mw.GAIN = 0 if name == 'wait' else round(LOUD - loudness(wav), 1)
  if name == 'wait': aud = np.zeros_like(aud)
  mw.OUT = os.path.join(DIR, 'clips')
  if name == 'wait':
    # a loop: its last BLEND * 3 frames blend into the ones before its start
    a, b = CLIPS[name][0]; nb = BLEND * 3
    fr = [mw.key(f, alpha(f)) for f in mw.frames(a - OFF - nb / FPS, b - OFF)]
    cyc = fr[nb:]
    for i in range(nb):
      w = (i + 1) / (nb + 1); j = len(cyc) - nb + i
      cyc[j] = (cyc[j].astype(np.float32) * (1 - w) + fr[i].astype(np.float32) * w).astype(np.uint8)
  else: cyc = frames(name)
  out, p = mw.encoder('gg-' + name, aud)
  n = 0
  for f in cyc: p.stdin.write(f.tobytes()); n += 1
  p.stdin.close(); p.wait()
  to = os.path.join(mw.OUT, f'{name}.mp4'); os.replace(out, to)
  return to, n


HEAD = """/* Grandma's Glasses: Kyle's clips, and where things happen in them (seconds into each clip).
   Written by tools/grandmas_glasses_clips.py; don't edit by hand. Each is a packed clip (Kyle on
   top, his cut-out underneath: see README.md).
   verses:  the rhyme, biggest glasses and lowest voice first, teeny tiny and highest last.
            moves: when Kyle starts each motion: Grandma's glasses, hat, arms folded, on her lap;
            Grandpa's glasses, hat, arms folded, just like that.
   asks:    "bigger or smaller?"; words: when he says bigger, and smaller.
   wait:    Kyle waiting, looping from first to last.
   cues:    what the room does in the intro and the outro, [time, what, ...]. */
window.GRANDMAS_GLASSES = """


def write_song():
  dur = lambda n: round((sum(count(a, b) for a, b in CLIPS[n])) / FPS, 2)
  e = lambda n, **k: {'file': f'clips/{n}.mp4', 'dur': dur(n), **k}
  cues = lambda n, L: [[where(n, c[0]), *c[1:]] for c in L]
  js = lambda x: json.dumps(x, separators=(',', ':'))
  row = lambda L: '[\n    ' + ',\n    '.join(map(js, L)) + '\n  ]'
  open(os.path.join(DIR, 'song.js'), 'w').write(HEAD + '{\n' + ',\n'.join([
    '  "intro": ' + js(e('intro', cues=cues('intro', CUES))),
    '  "verses": ' + row([e(n, moves=[where(n, t) for t in MOTIONS[n]]) for n in MOTIONS]),
    '  "asks": ' + row([e(n, words=[where(n, t) for t in ASKS[n]]) for n in ASKS]),
    '  "wait": ' + js(e('wait', first=0, last=round(dur('wait') - 0.04, 2))),
    '  "outro": ' + js(e('outro', cues=cues('outro', BYE))),
  ]) + '\n};\n')


if __name__ == '__main__':
  mw.SRC = sys.argv[1]; mw.OFF = -OFF; mw.WALL = 0
  os.makedirs(os.path.join(DIR, 'clips'), exist_ok=True)
  write_song()
  if sys.argv[3:] != ['song']:
    AUD, mw.SR = sf.read(sys.argv[2], dtype='float32', always_2d=True); mw.AUD = AUD[:, 0]
    for name in sys.argv[3:] or CLIPS:
      print(*make(name), mw.GAIN, flush=True)
