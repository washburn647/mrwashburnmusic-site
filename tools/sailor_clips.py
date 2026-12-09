"""Cuts A Sailor Went to Sea's packed clips (videos/sailor/clips/) from the green-screen take,
puts Kyle's guitar under the sung verses, and finds where his motions land (for the splashes).

  python tools/sailor_clips.py "A Sailor Went to Sea.MP4" "A Sailor Went to Sea.wav" [name ...]

One camera file for every take, filmed on its side (head to the left); the sound is the
recorder's WAV, OFF seconds behind the camera's (an event at t in the WAV is at t + OFF in the
camera's file). Times below are seconds into the camera's file, each clip starting just before
his first word. Each clip is keyed (green out, the wall at the top cut off) on the full 1080 x 1920
frame, its edges softened, then scaled down and written as Kyle on top and his cut-out underneath,
720 x 2560, like Closet Key's (videos/closet-key/README.md).

The guitar: Kyle played one verse (GTR main, the second of three tries) and one jumble verse (GTR
jumble, the first try of the second take) to the same click he sang to, so each sung verse gets
the guitar verse laid in from its first strum, nudged a hair faster or slower to line up with
that verse (VERSES: where the first strum goes, and how much to stretch it). Those were found by
lining each sung verse up against every other one (his singing has the same rhythm every time,
which the guitar's even strumming doesn't show) and taking the middle of what they say. The
waiting loops get the main guitar verse round and round, under a still of Kyle.

The motions land on the sung "sea, sea, sea" (his knee slaps give the times exactly): HITS, in
the guitar verse's time, so each verse's own placement carries them. Where: the hand (or both
hands) that just moved there, found by a pose model (MediaPipe's pose landmarker: pip install
mediapipe, and the pose_landmarker_heavy.task model file named by SAILOR_POSE).

Writes the clips, and videos/sailor/song.js (what's in each, and where the motions land). Needs ffmpeg (with rubberband),
numpy, scipy, opencv, soundfile and mediapipe.
"""
import sys, os, json, subprocess, tempfile, numpy as np, soundfile as sf, cv2
from scipy import ndimage
FPS = 30000 / 1001; FW, FH = 1080, 1920; W, H = 720, 1280; OFF = 5.95
OUT = os.path.join(os.path.dirname(__file__), '..', 'videos', 'sailor', 'clips')
SRC = AUD = SR = None

# name: ('plain', start, end) or ('wait', at, at): Kyle held still at that moment (the end of
# the choice before it), the guitar round and round under him
CLIPS = {
  'intro': ('plain', 25.2, 57.6),
  'step': ('plain', 101.5, 196.0),
  'choice1': ('plain', 225.8, 245.0),
  'wait1': ('wait', 245.0, 245.0),
  'fast': ('plain', 325.8, 386.3),
  'jumble': ('plain', 426.6, 453.0),
  'choice2': ('plain', 537.2, 542.9),      # the second take
  'wait2': ('wait', 542.9, 542.9),
  'outro': ('plain', 576.5, 582.0),
}
CRF = {}                                   # any that would be over 25 MiB at 22
GTR = {'main': (682.28, 693.40), 'jumble': (770.54, 786.00)}    # first strum, end of the ring
GTR_GAIN = {'main': 1.6, 'jumble': 1.3}                          # about 5 dB under his voice
BEATS20 = 20 * 0.5791                                             # one verse at the click, for the wait loop
# verse: (clip, guitar, first strum in the camera's time, stretch, motion)
VERSES = [
  ('step', 'main', 108.312, 0.9915, 'sea'), ('step', 'main', 126.28, 0.9782, 'chop'),
  ('step', 'main', 145.808, 0.9847, 'knee'), ('step', 'main', 163.139, 0.9729, 'tap'),
  ('step', 'main', 185.0, 0.9934, 'uchiwa'),
  ('fast', 'main', 328.316, 0.9918, 'sea'), ('fast', 'main', 339.856, 0.9967, 'chop'),
  ('fast', 'main', 351.347, 1.0019, 'knee'), ('fast', 'main', 362.90, 0.9937, 'tap'),
  ('fast', 'main', 374.565, 0.9818, 'uchiwa'),
  ('jumble', 'jumble', 436.695, 1.0, 'all'),
]
# the sung "sea, sea, sea" of each line, seconds after the guitar verse's first strum
HITS = {
  'main': [2.421, 2.708, 2.990, 4.727, 5.014, 5.291, 7.103, 7.385, 7.676, 9.353, 9.650, 9.932],
  'jumble': [2.76, 3.05, 3.30, 6.22, 6.49, 6.73, 9.68, 9.95, 10.20, 13.09, 13.38, 13.64],
}
JUMBLE = ['chop', 'knee', 'tap'] * 4         # what he does on each of the jumble's (the rest, between)

def frames(a, b):
  """Kyle's full-size frames from a to b, one at a time (a long take doesn't fit in memory at once)."""
  p = subprocess.Popen(['ffmpeg', '-v', 'error', '-ss', f'{a:.4f}', '-i', SRC, '-t', f'{max(b-a, 0.04):.4f}', '-vf', 'transpose=1,format=rgb24', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE)
  n = FW * FH * 3
  while True:
    buf = p.stdout.read(n)
    if len(buf) < n: break
    yield np.frombuffer(buf, np.uint8).reshape(FH, FW, 3)
  p.wait()

def alpha(f):
  """How much of each pixel is Kyle, on the full frame: soft edges from the colour, the specks
  and the wall cleaned off on a half-size mask (only where it's clearly screen)."""
  f = f.astype(np.float32)
  r, g, b = f[..., 0], f[..., 1], f[..., 2]
  a = np.clip((38 - (g - np.maximum(r, b))) / (38 - 12), 0, 1)
  a[:116] = 0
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

def key(f, a):
  """Kyle on top (green spill out, his edges greyed), his cut-out underneath, scaled down."""
  f = f.astype(np.float32)
  r, g, b = f[..., 0], f[..., 1], f[..., 2]
  g2 = np.minimum(g, np.maximum(r, b))
  rgb = np.stack([r, g2, b], -1)
  e = (a < 0.98)[..., None]
  lum = (0.3 * r + 0.59 * g2 + 0.11 * b)[..., None]
  rgb = np.where(e, rgb * 0.4 + lum * 0.6, rgb)
  rgb = cv2.resize(rgb, (W, H), interpolation=cv2.INTER_AREA)
  m = np.repeat(cv2.resize(a * 255, (W, H), interpolation=cv2.INTER_AREA)[..., None], 3, -1)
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
    '-c:v', 'libx264', '-preset', 'slow', '-crf', str(CRF.get(name, 22)), '-pix_fmt', 'yuv420p', '-g', '48', '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
  return out, p

def hit_times(name, a):
  """Each motion in this clip: (seconds into it, motion)."""
  return [(at - a + h * ratio, JUMBLE[i] if m == 'all' else m)
          for clip, g, at, ratio, m in VERSES if clip == name for i, h in enumerate(HITS[g])]

BEFORE = 5                                  # frames: where his hands were a moment before

_pose = None
def hands(f, f0, motion):
  """Where the motion is in frame f, 0 to 1 across and down: the raised hand for sea (at his brow)
  and uchiwa (at his chest), both hands for knee and tap, and the hand that just moved for chop
  (both, if both did)."""
  global _pose
  import mediapipe as mp
  from mediapipe.tasks.python import vision, BaseOptions
  if _pose is None:
    _pose = vision.PoseLandmarker.create_from_options(vision.PoseLandmarkerOptions(
      base_options=BaseOptions(model_asset_path=os.environ['SAILOR_POSE']), running_mode=vision.RunningMode.IMAGE))
  def wrists(x):
    r = _pose.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(x)))
    return [np.array([r.pose_landmarks[0][i].x, r.pose_landmarks[0][i].y]) for i in (15, 16)] if r.pose_landmarks else None
  now = wrists(f)
  if now is None: return []
  if motion in ('sea', 'uchiwa'): return [min(now, key=lambda p: p[1])]
  if motion in ('knee', 'tap'): return now
  then = wrists(f0)
  if then is None: return [min(now, key=lambda p: p[1])]
  mv = [np.linalg.norm((now[i] - then[i]) * [W, H]) for i in (0, 1)]
  k = int(mv[1] > mv[0])
  return [now[k]] + ([now[1 - k]] if mv[1 - k] > 0.6 * mv[k] else [])

def plain(name, a, b):
  n = int(round((b - a) * SR))
  out, p = encoder(name, audio(name, a, n))
  want = {}
  for t, m in hit_times(name, a):
    i = int(round(t * FPS)); want.setdefault(i, []); want.setdefault(i - BEFORE, [])
  seen = {}; count = 0
  for f in frames(a, b):
    al = alpha(f); k = key(f, al); p.stdin.write(k.tobytes())
    if count in want: seen[count] = k[:H].copy()
    count += 1
  p.stdin.close(); p.wait()
  hits = []
  for t, m in hit_times(name, a):
    i = int(round(t * FPS))
    if i in seen and i - BEFORE in seen:
      for x, y in hands(seen[i], seen[i - BEFORE], m):
        hits.append([round(t, 2), m, round(float(x), 3), round(float(y), 3)])
  return out, hits, count / FPS

def wait(name, a, b):
  """Kyle held still (the frame at a) for one guitar verse, the guitar under him round and round."""
  f = list(frames(a, a + 0.03))[0]
  still = key(f, alpha(f))
  fr = [still]
  seq = [0] * (int(round(BEATS20 * FPS)) + 6)    # a moment past the end, the same as the start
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
   hits:   where a motion lands: [time, motion, x, y], x and y in his frame (0 to 1), for a splash
           (two at once where both hands land).
   wait1, wait2: loops while they choose, from first to last (Kyle still, the guitar verse round
           and round). */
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
