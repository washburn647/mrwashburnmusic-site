"""Cuts A Sailor Went to Sea's packed clips (videos/sailor/clips/) from the green-screen take,
puts Kyle's guitar under the sung verses, and finds where his motions land (for the splashes).

  python tools/sailor_clips.py "A Sailor Went to Sea.MP4" "A Sailor Went to Sea.wav" [name ...]

One camera file for every take, filmed on its side (head to the left); the sound is the
recorder's WAV, OFF seconds behind the camera's (an event at t in the WAV is at t + OFF in the
camera's file). Times below are seconds into the camera's file. Each clip is keyed (green out,
the wall at the top cut off) and written as Kyle on top and his cut-out underneath, 540 x 1920,
like Closet Key's (videos/closet-key/README.md).

The guitar: Kyle played one verse (GTR main, the second of three tries) and one jumble verse (GTR
jumble, the first try of the second take) to the same click he sang to, so each sung verse gets
the guitar verse laid in from its first strum, at the click's tempo, nudged a hair faster or
slower to line up with that verse (VERSES: where the first strum goes, and how much to stretch
it). The waiting loops get the main guitar verse round and round.

Writes the clips, and videos/sailor/song.js (what's in each, and where the motions land). Needs ffmpeg (with rubberband),
numpy, scipy and soundfile.
"""
import sys, os, json, subprocess, tempfile, numpy as np, soundfile as sf
from scipy import ndimage, signal
FPS = 30000 / 1001; W, H = 540, 960; OFF = 5.95
OUT = os.path.join(os.path.dirname(__file__), '..', 'videos', 'sailor', 'clips')
SRC = AUD = SR = None

# name: ('plain', start, end) or ('wait', first, last): a still moment played there and back
CLIPS = {
  'intro': ('plain', 22.2, 57.6),
  'step': ('plain', 92.6, 196.0),
  'choice1': ('plain', 223.2, 245.6),
  'wait1': ('wait', 245.6, 247.2),
  'fast': ('plain', 322.8, 386.3),
  'jumble': ('plain', 421.0, 453.0),
  'choice2': ('plain', 533.6, 544.4),      # the second take
  'wait2': ('wait', 544.4, 546.0),
  'outro': ('plain', 575.8, 582.0),
}
GTR = {'main': (682.28, 693.40), 'jumble': (770.54, 786.00)}    # first strum, end of the ring
GTR_GAIN = {'main': 1.6, 'jumble': 1.3}                          # about 5 dB under his voice
BEATS20 = 20 * 0.5791                                             # one verse at the click, for the wait loop
# verse: (clip, guitar, first strum in the camera's time, stretch, motion)
VERSES = [
  ('step', 'main', 108.305, 0.995, 'sea'), ('step', 'main', 126.305, 0.975, 'chop'),
  ('step', 'main', 145.799, 0.985, 'knee'), ('step', 'main', 163.099, 0.98, 'tap'),
  ('step', 'main', 185.262, 1.0, 'uchiwa'),
  ('fast', 'main', 328.323, 0.99, 'sea'), ('fast', 'main', 339.89, 0.99, 'chop'),
  ('fast', 'main', 351.572, 1.015, 'knee'), ('fast', 'main', 362.874, 0.995, 'tap'),
  ('fast', 'main', 374.554, 0.98, 'uchiwa'),
  ('jumble', 'jumble', 436.695, 1.0, 'all'),
]

def frames(a, b):
  """Kyle's frames from a to b, one at a time (a long take doesn't fit in memory at once)."""
  p = subprocess.Popen(['ffmpeg', '-v', 'error', '-ss', f'{a:.4f}', '-i', SRC, '-t', f'{b-a:.4f}', '-vf', f'transpose=1,scale={W}:{H}:flags=bicubic,format=rgb24', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE)
  n = W * H * 3
  while True:
    buf = p.stdout.read(n)
    if len(buf) < n: break
    yield np.frombuffer(buf, np.uint8).reshape(H, W, 3)
  p.wait()

def alpha(f):
  f = f.astype(np.float32)
  r, g, b = f[..., 0], f[..., 1], f[..., 2]
  a = np.clip((38 - (g - np.maximum(r, b))) / (38 - 12), 0, 1)
  a[:58] = 0
  solid = a > 0.5
  lab, n = ndimage.label(solid)
  if n:
    sizes = ndimage.sum(solid, lab, range(1, n + 1))
    keep = np.isin(lab, 1 + np.nonzero(sizes > 600)[0])
    keep = ndimage.binary_closing(keep, iterations=2)
    keep = ndimage.binary_dilation(keep, iterations=2)
    a = np.where(keep, np.maximum(a, ndimage.binary_erosion(keep, iterations=4) * 1.0), 0)
  else:
    a[:] = 0
  return a

def key(f, a):
  f = f.astype(np.float32)
  r, g, b = f[..., 0], f[..., 1], f[..., 2]
  g2 = np.minimum(g, np.maximum(r, b))
  rgb = np.stack([r, g2, b], -1)
  e = ((a > 0) & (a < 0.98))[..., None]
  lum = (0.3 * r + 0.59 * g2 + 0.11 * b)[..., None]
  rgb = np.where(e, rgb * 0.4 + lum * 0.6, rgb)
  m = np.repeat((a * 255)[..., None], 3, -1)
  return np.concatenate([rgb, m], 0).clip(0, 255).astype(np.uint8)

def wav_at(t, n):
  s = int(round((t - OFF) * SR))
  return AUD[s:s + n].copy()

def stretched(name, ratio):
  """The guitar take, from a hair before its first strum, at ratio times its length."""
  a, b = GTR[name]
  x = wav_at(a - 0.06, int((b - a + 0.06) * SR))
  if abs(ratio - 1) < 1e-4: return x
  d = tempfile.mkdtemp()
  sf.write(f'{d}/in.wav', x, SR)
  subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{d}/in.wav', '-af', f'rubberband=tempo={1/ratio:.5f}:transients=crisp', f'{d}/out.wav'], check=True)
  return sf.read(f'{d}/out.wav', dtype='float32')[0]

def fade(x, i, o):
  x = x.copy(); n = len(x)
  ni, no = min(n, int(i * SR)), min(n, int(o * SR))
  if ni: x[:ni] *= np.linspace(0, 1, ni)
  if no: x[-no:] *= np.linspace(1, 0, no)
  return x

def audio(name, a, n):
  y = wav_at(a, n)
  for clip, g, at, ratio, _ in VERSES:
    if clip != name: continue
    gx = fade(stretched(g, ratio), 0.03, 0.8) * GTR_GAIN[g]
    s = int(round((at - 0.06 * ratio - a) * SR))
    e = min(n, s + len(gx))
    y[s:e] += gx[:e - s]
  return y

def encoder(name, aud):
  wav = os.path.join(tempfile.gettempdir(), f'sailor-{name}.wav'); sf.write(wav, aud, SR)
  out = os.path.join(OUT, f'{name}.mp4')
  p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{2*H}', '-r', '30000/1001', '-i', '-', '-i', wav,
    '-af', 'highpass=f=70,volume=10dB,alimiter=limit=0.89:level=false', '-ac', '1',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-pix_fmt', 'yuv420p', '-g', '48', '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
  return out, p

class Motion:
  """How much of Kyle moves from one frame to the next, and where (not his face: he's singing)."""
  def __init__(self): self.prev = None; self.mv = []; self.at = []
  def add(self, f, al):
    g = f.astype(np.float32).mean(-1); m = al > 0.5
    if self.prev is not None:
      d = (np.abs(g - self.prev[0]) > 22) & (m | self.prev[1])
      d[:170] = False
      ys, xs = np.nonzero(d)
      self.mv.append(float(len(xs))); self.at.append((xs.mean() / W, ys.mean() / H) if len(xs) else (0.5, 0.5))
    self.prev = (g, m)

def hits(name, a, mo):
  """Where Kyle's motions land in each sung verse: the peaks of how much of him moves."""
  mv = np.convolve(np.array(mo.mv, np.float32), np.hanning(5) / np.hanning(5).sum(), 'same')
  out = []
  for clip, g_, at, ratio, motion in VERSES:
    if clip != name: continue
    i0 = max(0, int((at - 0.2 - a) * FPS)); i1 = int((at + (14.6 if g_ == 'jumble' else 10.2) - a) * FPS)
    seg = mv[i0:i1]
    pk, _ = signal.find_peaks(seg, distance=int(0.36 * FPS), prominence=max(150, seg.max() * 0.18))
    for k in pk:
      x, y = mo.at[i0 + k]
      out.append([round((i0 + k + 1) / FPS, 2), motion, round(float(x), 3), round(float(y), 3)])
  return out

def plain(name, a, b):
  n = int(round((b - a) * SR))
  out, p = encoder(name, audio(name, a, n))
  mo = Motion(); count = 0
  for f in frames(a, b):
    al = alpha(f); mo.add(f, al); p.stdin.write(key(f, al).tobytes()); count += 1
  p.stdin.close(); p.wait()
  return out, hits(name, a, mo), count / FPS

def wait(name, a, b):
  """A still moment, there and back, round and round for one guitar verse; the guitar under it."""
  fr = [key(f, alpha(f)) for f in frames(a, b)]
  idx = list(range(len(fr))) + list(range(len(fr) - 2, 0, -1))
  N = int(round(BEATS20 * FPS))
  seq = [idx[i % len(idx)] for i in range(N)]
  seq += seq[:6]                                 # a moment past the end, the same as the start
  L = int(round(BEATS20 * SR))
  g = stretched('main', 1.0) * GTR_GAIN['main'] * 1.25
  y = np.zeros(L + int(0.2 * SR), np.float32)
  y[:min(len(g), len(y))] += g[:len(y)]
  tail = g[L:]                                   # the last strum rings into the next time round
  y[:len(tail)] += tail[:len(y)]
  y[L:] = y[:len(y) - L]
  out, p = encoder(name, y)
  for i in seq: p.stdin.write(fr[i].tobytes())
  p.stdin.close(); p.wait()
  return out, [], len(seq) / FPS

SONG = os.path.join(OUT, '..', 'song.js')
HEAD = """/* A Sailor Went to Sea: Kyle's clips, and where things happen in them (seconds into each clip).
   Written by tools/sailor_clips.py; don't edit by hand. Each is a packed clip (Kyle on top, his
   cut-out underneath: see README.md).
   verses: each sung verse, from its first strum (at) to its end, and its motion.
   hits:   where a motion lands: [time, motion, x, y], x and y in his frame (0 to 1), for a splash.
   wait1, wait2: loops while they choose, from first to last (the guitar verse round and round). */
window.SAILOR = """

def write_song(info):
  old = {}
  if os.path.exists(SONG):
    t = open(SONG).read()
    old = json.loads(t[t.index('window.SAILOR = ') + 16:t.rindex(';')])
  for name, (kind, a, b) in CLIPS.items():
    if name not in info: continue
    e = {'file': f'clips/{name}.mp4', 'dur': info[name]['dur']}
    if kind == 'wait': e.update(first=0, last=round(BEATS20, 3))
    vs = [v for v in VERSES if v[0] == name]
    if vs:
      e['verses'] = [{'at': round(at - a, 2), 'end': round(at - a + (14.8 if g == 'jumble' else 10.0), 2), 'motion': m} for _, g, at, _, m in vs]
      e['hits'] = info[name]['hits']
    old[name] = e
  out = {n: old[n] for n in CLIPS if n in old}
  body = ',\n  '.join(f'{json.dumps(n)}: {json.dumps(v, separators=(",", ":"))}' for n, v in out.items())
  open(SONG, 'w').write(HEAD + '{\n  ' + body + '\n};\n')

if __name__ == '__main__':
  SRC = sys.argv[1]
  AUD, SR = sf.read(sys.argv[2], dtype='float32', always_2d=True); AUD = AUD[:, 0]
  os.makedirs(OUT, exist_ok=True)
  info = {}
  for name in sys.argv[3:] or CLIPS:
    kind, a, b = CLIPS[name]
    out, h, dur = (wait if kind == 'wait' else plain)(name, a, b)
    info[name] = {'dur': round(dur, 2), 'hits': h}
    write_song(info)
    print(out, round(dur, 2), len(h), 'hits', flush=True)
