"""Cuts Chop Chop Chippity Chop's packed clips (videos/chop-chop/clips/) from the green-screen take,
and the food names from the end of the recording, and says where everything happens in them.

  python tools/chop_chop_clips.py "Chop Chop Chippity Chop.MP4" "Chop Chop Chippity Chop.wav" [name ...]

One camera file for every take, filmed on its side (head to the left). The sound is the recorder's
WAV, which starts 3.4278 s after the camera (an event at t in the WAV is at t + OFF in the
camera's file; the same from start to end) and runs on after the camera stops: that's where Kyle
says all the foods. Times below are seconds into the camera's file, except the foods'.

What's used:
  intro       the one take of the intro, where he teaches the motions
  r1-r8       the rhyme's eight takes. 7 is the quick one and 8 the slow one, each with Kyle
              saying so first. Each starts LEAD before the first chop (7 and 8 before he says so)
              and ends TAIL after the last.
  ask1-ask7   "what do we put in next", seven ways, cut close to the words
  wait        Kyle standing still, as a loop: its last BLEND seconds blend into the BLEND before
              its start
  good, bad   the two outros, with the long pauses taken out where he's still (each cut is a
              short dissolve, so it doesn't show)
  names       the 44 foods, as MP3 in names.js

Each clip is keyed (green out) on the camera's own pixels, from above his hands to below his belt
(he stands behind the kitchen counter, so the rest never shows), then scaled down and written as
Kyle on top and his cut-out underneath, 864 x 1440, like Closet Key's (videos/closet-key/README.md).
The key is Miss White's (tools/miss_white_clips.py). Every clip is brought to the same loudness.

Where things happen: the rhyme's sixteen beats in each take, from his chopping hand (its lowest
points) and his voice; the moment his hands throw the pieces in the pot; and his hands' way
through the two outros (tools/chop_chop_hands.json: his fists, tracked once with MediaPipe),
so the player can put a spoon in them.

Writes the clips, videos/chop-chop/song.js and names.js. Needs ffmpeg, numpy, scipy, opencv and
soundfile.
"""
import sys, os, json, re, base64, subprocess, tempfile, numpy as np, soundfile as sf, cv2
from scipy import ndimage

FPS = 30000 / 1001; FW = 1080; TOP, BOTTOM = 230, 1130      # the rows kept, of the camera's 1920
FH = BOTTOM - TOP; W, H = 864, 720
OFF = 3.4278                 # the camera is 3.4278 s ahead of the WAV
LOUD = -16                   # LUFS, every clip and every name
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'videos', 'chop-chop')
SRC = AUD = SR = None

LEAD, TAIL = 0.62, 0.47
BLEND = 0.4                  # the waiting loop's
CUT = 0.2                    # a cut inside a clip

# the sixteen beats of each take: chop, chop, chippity, chop, cut, bottom, cut, top, what, left,
# we'll, pot, chop, chop, chippity, chop; and when his hands throw the pieces down into the pot
RHYMES = [
  ([91.79, 92.27, 92.74, 93.26, 93.78, 94.25, 94.72, 95.19, 95.68, 96.30, 96.75, 97.28, 97.85, 98.27, 98.76, 99.24], 96.94),
  ([103.37, 103.84, 104.35, 104.86, 105.36, 105.82, 106.31, 106.75, 107.24, 107.84, 108.35, 108.90, 109.54, 110.00, 110.46, 110.95], 108.55),
  ([114.28, 114.76, 115.26, 115.73, 116.20, 116.67, 117.10, 117.56, 117.98, 118.62, 119.26, 119.90, 120.53, 120.98, 121.46, 121.93], 119.50),
  ([125.38, 125.93, 126.44, 126.97, 127.54, 128.01, 128.57, 129.10, 129.62, 130.26, 130.90, 131.60, 132.30, 132.75, 133.22, 133.69], 131.21),
  ([137.35, 137.82, 138.31, 138.82, 139.30, 139.76, 140.23, 140.73, 141.25, 141.68, 142.12, 142.62, 143.20, 143.65, 144.09, 144.57], 142.30),
  ([148.62, 149.10, 149.60, 150.10, 150.57, 151.05, 151.50, 151.98, 152.50, 152.96, 153.38, 153.88, 154.47, 154.91, 155.35, 155.82], 153.51),
  ([163.03, 163.37, 163.67, 163.98, 164.30, 164.60, 164.90, 165.20, 165.56, 165.88, 166.15, 166.50, 166.83, 167.12, 167.44, 167.70], 166.15),
  ([172.70, 173.30, 173.83, 174.40, 174.98, 175.53, 176.05, 176.60, 177.20, 178.08, 178.90, 179.72, 180.46, 181.08, 181.62, 182.20], 179.17),
]
SAYS = {7: 161.50, 8: 170.84}      # "Let's go quick for this one", "Let's do this one slow"

# name: the stretches of the camera's file it's made of, end to end
CLIPS = {
  'intro': [(22.50, 59.35)],
  **{f'r{i}': [(SAYS.get(i, b[0] - LEAD), b[15] + TAIL)] for i, (b, _) in enumerate(RHYMES, 1)},
  'ask1': [(215.88, 218.00)],      # What should we put in the soup next?
  'ask2': [(221.90, 224.35)],      # Okay, what do you want to add to the soup now? Pick one.
  'ask3': [(228.20, 230.75)],      # All right, what do we put in next?
  'ask4': [(234.62, 237.00)],      # What else should we add to the soup?
  'ask5': [(243.02, 244.95)],      # All right, what do you want to put in now?
  'ask6': [(249.78, 253.05)],      # What, pray tell, will we put in the soup now?
  'ask7': [(257.66, 259.50)],      # All right, what do you want to put in the soup?
  'wait': [(225.00, 227.90)],
  'good': [(290.62, 298.52), (299.22, 302.75), (304.25, 311.60)],
  'bad': [(317.98, 334.20), (336.05, 342.20)],
}

# what the kitchen does while he teaches, on the camera's clock (the player's cue() knows them)
INTRO = [
  [23.42, 'tummy'], [24.70, 'pot'], [25.90, 'help'], [28.98, 'knife'], [30.32, 'board'], [31.85, 'food'],
  [33.90, 'chop', 0], [34.48, 'chop', 1], [35.00, 'chop', 2], [35.60, 'chop', 3], [36.40, 'hush'],
  [36.70, 'point', 'bottom'], [38.22, 'chop', 4], [38.68, 'chop', 5], [39.40, 'hush'],
  [39.60, 'point', 'top'], [40.92, 'chop', 6], [41.42, 'chop', 7], [42.10, 'hush'],
  [42.20, 'lift', 1], [43.80, 'say', 8], [44.55, 'say', 9], [44.70, 'lift', 2], [45.50, 'say', 10], [45.85, 'toss'], [46.30, 'say', 11], [47.20, 'hush'],
  [48.68, 'chop', 12], [49.12, 'chop', 13], [49.64, 'chop', 14], [50.08, 'chop', 15], [50.90, 'hush'],
  [51.45, 'pantry'], [53.45, 'shut'], [54.00, 'tap'], [54.32, 'tap'], [55.05, 'full'], [57.40, 'yum'],
]

# the foods, where he says each in the WAV (after the camera was off): id, from, to
NAMES = [
  ('cucumber', 398.30, 399.02), ('onion', 400.66, 401.23), ('carrot', 402.89, 403.58), ('beef', 405.35, 405.90),
  ('chicken', 407.84, 408.36), ('strawberries', 409.89, 411.48), ('blueberries', 412.64, 413.88), ('radish', 415.09, 416.14),
  ('kale', 419.16, 419.83), ('lettuce', 421.45, 422.26), ('cupcake', 423.75, 424.87), ('lobster', 426.74, 427.56),
  ('chocolate-sauce', 433.31, 434.59), ('ice-cream', 436.40, 437.53), ('banana', 440.14, 440.83), ('hair', 449.94, 450.83),
  ('taco', 460.46, 461.57), ('cheeseburger', 463.66, 464.97), ('birthday-cake', 466.79, 468.29), ('metal', 474.71, 475.94),
  ('poison', 478.03, 478.80), ('chocolate-chips', 482.72, 483.95), ('spaghetti', 502.17, 503.98), ('socks', 509.04, 510.17),
  ('sludge', 519.86, 521.61), ('radioactive', 525.51, 527.12), ('hot-cross-buns', 534.92, 536.60), ('peppers', 543.57, 544.41),
  ('spicy-peppers', 546.11, 547.92), ('cheese', 552.87, 553.94), ('moldy-cheese', 556.09, 557.58), ('rotten-meat', 561.32, 562.75),
  ('guitar', 565.35, 566.49), ('car', 569.57, 570.65), ('drum', 574.02, 574.99), ('mr-washburn', 577.33, 578.98),
  ('potato', 607.32, 608.41), ('rice', 610.61, 611.42), ('dunno', 622.92, 624.51), ('sneakers', 638.13, 639.75),
  ('candy', 641.52, 642.19), ('pepperoni', 649.73, 650.66), ('pizza', 653.37, 653.96), ('grapefruit', 661.21, 662.21),
]


# ---- the picture
def frames(first, n):
  """n of Kyle's frames from the camera's frame number first, the kept rows only."""
  p = subprocess.Popen(['ffmpeg', '-v', 'error', '-ss', f'{max(0, first - 0.5) / FPS:.5f}', '-i', SRC, '-frames:v', str(n),
    '-vf', f'transpose=1,crop={FW}:{FH}:0:{TOP},format=rgb24', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE)
  size = FW * FH * 3
  while True:
    buf = p.stdout.read(size)
    if len(buf) < size: break
    yield np.frombuffer(buf, np.uint8).reshape(FH, FW, 3)
  p.wait()


def alpha(f):
  """How much of each pixel is Kyle: soft edges from the colour, the specks cleaned off on a
  half-size mask (only where it's clearly screen)."""
  f = f.astype(np.float32)
  r, g, b = f[..., 0], f[..., 1], f[..., 2]
  a = np.clip((38 - (g - np.maximum(r, b))) / (38 - 12), 0, 1)
  small = cv2.resize(a, (FW // 2, FH // 2), interpolation=cv2.INTER_AREA)
  solid = small > 0.5
  lab, n = ndimage.label(solid)
  if not n: return np.zeros_like(a)
  sizes = ndimage.sum(solid, lab, range(1, n + 1))
  keep = np.isin(lab, 1 + np.nonzero(sizes > 600)[0])
  keep = ndimage.binary_closing(keep, iterations=2)
  inner = ndimage.binary_erosion(keep, iterations=4)
  keep = ndimage.binary_dilation(keep, iterations=3)
  up = lambda m: cv2.resize(m.astype(np.uint8), (FW, FH), interpolation=cv2.INTER_NEAREST).astype(bool)
  a = np.where(up(keep), np.maximum(a, up(inner)), 0).astype(np.float32)
  return cv2.GaussianBlur(a, (0, 0), 1.1)


def key(f):
  """Kyle on top (green spill out, his edges greyed), his cut-out underneath, scaled down."""
  a = alpha(f)
  f = f.astype(np.float32)
  r, g, b = f[..., 0], f[..., 1], f[..., 2]
  g2 = np.minimum(g, np.maximum(r, b))
  rgb = np.stack([r, g2, b], -1)
  e = (a < 0.98)[..., None]
  lum = (0.3 * r + 0.59 * g2 + 0.11 * b)[..., None]
  rgb = np.where(e, rgb * 0.4 + lum * 0.6, rgb)
  rgb = np.where(a[..., None] > 0, rgb, 0)      # nothing under the cut-out: smaller files
  rgb = cv2.resize(rgb, (W, H), interpolation=cv2.INTER_AREA)
  m = np.repeat(cv2.resize(a * 255, (W, H), interpolation=cv2.INTER_AREA)[..., None], 3, -1)
  return np.concatenate([rgb, m], 0).clip(0, 255).astype(np.uint8)


# ---- the sound
def wav_at(t, n):
  s = int(round((t - OFF) * SR))
  return AUD[s:s + n].copy()


def fade(x, i, o):
  x = x.copy(); n = len(x)
  ni, no = min(n, int(i * SR)), min(n, int(o * SR))
  if ni: x[:ni] *= np.linspace(0, 1, ni)
  if no: x[-no:] *= np.linspace(1, 0, no)
  return x


def tmp(name): return os.path.join(tempfile.gettempdir(), f'chop-chop-{name}')


def gain(name, x):
  """dB to bring x to LOUD."""
  p = tmp(name + '-loud.wav')
  pad = np.zeros(SR // 2, np.float32)
  sf.write(p, np.concatenate([pad, x, pad]), SR)
  log = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', p, '-af', 'highpass=f=70,ebur128=framelog=quiet', '-f', 'null', '-'], capture_output=True, text=True).stderr
  os.remove(p)
  return LOUD - float(re.findall(r'I:\s*(-?[\d.]+) LUFS', log)[-1])


def louder(db): return f'highpass=f=70,volume={db:.2f}dB,alimiter=limit=0.89:attack=1:release=15:level=false'


# ---- the clips
def parts(name):
  """The clip's stretches as (first frame, how many)."""
  return [(int(round(a * FPS)), int(round((b - a) * FPS))) for a, b in CLIPS[name]]


def at(name, t):
  """A camera time as seconds into the clip (None if it was cut out)."""
  k = 0
  for f, n in parts(name):
    i = t * FPS - f
    if -0.01 <= i <= n: return round((k + i) / FPS, 3)
    k += n
  return None


def mixed(tail, head):
  """tail dissolving into head, frame by frame."""
  n = len(tail)
  return [(a.astype(np.float32) * (1 - (i + 1) / (n + 1)) + b.astype(np.float32) * (i + 1) / (n + 1)).astype(np.uint8) for i, (a, b) in enumerate(zip(tail, head))]


def clip(name):
  ps = parts(name)
  loops = name == 'wait'
  nb = int(round((BLEND if loops else CUT) * FPS))
  # the sound: the stretches end to end, each cut a short crossfade; the loop is silent
  total = sum(n for _, n in ps)
  aud = np.zeros(int(round(total / FPS * SR)), np.float32)
  if not loops:
    k = 0
    for i, (f, n) in enumerate(ps):
      m = int(round(n / FPS * SR)); x = wav_at(f / FPS, m)
      if i + 1 < len(ps):
        c = int(nb / FPS * SR); w = np.linspace(0, 1, c)
        x[-c:] = x[-c:] * (1 - w) + wav_at(ps[i + 1][0] / FPS - c / SR, c) * w
      aud[k:k + m] = x[:len(aud) - k]; k += m
    aud = fade(aud, 0.04, 0.12)
  wav = tmp(name + '.wav'); sf.write(wav, aud, SR)
  out = os.path.join(OUT, 'clips', f'{name}.mp4')
  sound = ['-an'] if loops else ['-af', louder(gain(name, aud)), '-ac', '1', '-c:a', 'aac', '-b:a', '112k']
  p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{2 * H}', '-r', '30000/1001', '-i', '-', '-i', wav, *sound,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-pix_fmt', 'yuv420p', '-g', '48', '-threads', '2', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
  for i, (f, n) in enumerate(ps):
    nxt = ps[i + 1][0] if i + 1 < len(ps) else f if loops else None      # what the end dissolves into
    held = []
    for j, fr in enumerate(frames(f, n)):
      k = key(fr)
      if nxt is not None and j >= n - nb: held.append(k)
      else: p.stdin.write(k.tobytes())
    if held:
      for k in mixed(held, [key(x) for x in frames(nxt - len(held), len(held))]): p.stdin.write(k.tobytes())
  p.stdin.close(); p.wait(); os.remove(wav)
  return out, total / FPS


# ---- his fists in the outros, for the spoon: on the clip's clock, in the stage's em (Kyle is 45 wide)
def hands(name, t0, t1, which, step=2):
  raw = json.load(open(os.path.join(HERE, 'chop_chop_hands.json')))[name]
  out = []
  for t, *v in raw[::step]:
    c = at(name, t)
    if c is None or not t0 <= t <= t1: continue
    pts = {'right': v[:2], 'left': v[2:4], 'both': v[:4]}[which]
    out.append([c] + [round(p * 45, 2) if i % 2 == 0 else round((p * 1920 - TOP) * 45 / FW, 2) for i, p in enumerate(pts)])
  return out


# ---- the foods' names
def names():
  got = {}
  for id, a, b in NAMES:
    x = fade(AUD[int((a - 0.05) * SR):int((b + 0.14) * SR)], 0.03, 0.10)
    w, m = tmp(id + '.wav'), tmp(id + '.mp3'); sf.write(w, x, SR)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w, '-af', louder(gain(id, x)), '-ac', '1', '-ar', '32000', '-c:a', 'libmp3lame', '-b:a', '48k', '-write_xing', '0', '-id3v2_version', '0', m], check=True)
    got[id] = (round(b - a + 0.09, 2), base64.b64encode(open(m, 'rb').read()).decode())
    os.remove(w); os.remove(m)
  with open(os.path.join(OUT, 'names.js'), 'w') as f:
    f.write("""/* Chop Chop Chippity Chop: Kyle saying each food (MP3), and how long he takes (seconds).
   Written by tools/chop_chop_clips.py; don't edit by hand. */
window.CHOP_NAMES = {
""" + ',\n'.join(f"  '{k}': [{d}, '{s}']" for k, (d, s) in got.items()) + '\n};\n')
  return sum(d for d, _ in got.values())


HEAD = """/* Chop Chop Chippity Chop: Kyle's clips, and where things happen in them (seconds into each clip).
   Written by tools/chop_chop_clips.py; don't edit by hand. Each is a packed clip (Kyle on top,
   his cut-out underneath: see README.md).
   intro:   cues: what the kitchen does while he teaches, [time, what, beat].
   rhymes:  the eight takes. beats: the rhyme's sixteen (chop, chop, chippity, chop, cut, bottom,
            cut, top, what, left, we'll, pot, chop, chop, chippity, chop); toss: his hands throw
            the pieces down. The quick and the slow one start with him saying so (say: until).
   asks:    "what do we put in next", seven ways (the last is for the first food).
   wait:    Kyle still, looping while they pick.
   good, bad: the outros. stir: his two fists round the big spoon, [time, x, y, x, y], the upper
            one first; taste: the fist with the tasting spoon, [time, x, y]; in the stage's em
            from Kyle's top left corner. The rest: where he does what. */
window.CHOP = """


def write_song():
  dur = lambda name: round(sum(n for _, n in parts(name)) / FPS, 3)
  clip_of = lambda name, **k: {'file': f'clips/{name}.mp4', 'dur': dur(name), **k}
  song = {
    'intro': clip_of('intro', cues=[[at('intro', t), *c] for t, *c in INTRO]),
    'rhymes': [clip_of(f'r{i}', beats=[at(f'r{i}', b) for b in bs], toss=at(f'r{i}', toss), **({'say': at(f'r{i}', SAYS[i] + 1.1), 'pace': {7: 'quick', 8: 'slow'}[i]} if i in SAYS else {})) for i, (bs, toss) in enumerate(RHYMES, 1)],
    'asks': [clip_of(f'ask{i}') for i in range(1, 8)],
    'wait': clip_of('wait'),
    'good': clip_of('good', stir=hands('good', 292.75, 296.30, 'both'), taste=hands('good', 299.80, 305.15, 'right'), dip=at('good', 300.28), sip=[at('good', 301.05), at('good', 302.30)], yum=at('good', 304.95), cheer=at('good', 306.40)),
    'bad': clip_of('bad', stir=hands('bad', 321.30, 327.75, 'both'), taste=hands('bad', 328.85, 337.55, 'right'), dip=at('bad', 330.38), sip=[at('bad', 330.85), at('bad', 332.30)], smell=at('bad', 324.30), funny=at('bad', 325.45), uhoh=at('bad', 337.85), fall=at('bad', 339.45), thump=at('bad', 340.35)),
  }
  j = lambda v: json.dumps(v, separators=(',', ':'))
  def fmt(k, v): return f'"{k}": [\n    ' + ',\n    '.join(map(j, v)) + '\n  ]' if isinstance(v, list) else f'"{k}": {j(v)}'
  open(os.path.join(OUT, 'song.js'), 'w').write(HEAD + '{\n  ' + ',\n  '.join(fmt(k, v) for k, v in song.items()) + '\n};\n')


if __name__ == '__main__':
  SRC = sys.argv[1]
  AUD, SR = sf.read(sys.argv[2], dtype='float32', always_2d=True); AUD = AUD[:, 0]
  os.makedirs(os.path.join(OUT, 'clips'), exist_ok=True)
  want = sys.argv[3:] or [*CLIPS, 'names', 'song']
  for name in want:
    if name == 'song': write_song(); print('song.js')
    elif name == 'names': print('names.js', round(names(), 1), 'seconds')
    else: print(*clip(name), flush=True)
