"""Cuts Miss White's packed clips (videos/miss-white/clips/) from the green-screen take, and finds
where each line of each verse is, so the player can leave out the lines the class thinks.

  python tools/miss_white_clips.py "Miss White.MP4" "Miss White.wav" [name ...]

One camera file for every take, filmed on its side (head to the left), slated with a clapboard:
Intro takes 1 to 4, Verses takes 1 and 2, Outro take 1. The sound is the recorder's WAV, which
runs 3.569 s ahead of the camera's (an event at t in the WAV is at t + OFF in the camera's file;
the same within a millisecond from start to end). Times below are seconds into the camera's file.

What's used:
  intro  Intro take 4, the last one
  v1-v7  Verses take 2: the verse said seven times, a click in his ear at 120 a minute, patting
         the beat on his legs. (Verses take 1 left lines out on purpose; it isn't used: the
         player leaves lines out instead.) Each clip starts LEAD before his first word (Kyle
         still, for the count-in) and ends TAIL after it.
  wait   Kyle standing still between the first two verses, looking up, as a loop: its last
         BLEND seconds blend into the BLEND before its start.
  outro  Outro take 1, from when he's settled.

Each clip is keyed (green out, the wall at the top cut off) on the full 1080 x 1920 frame, its
edges softened, then scaled down and written as Kyle on top and his cut-out underneath, 720 x 2560,
like Closet Key's (videos/closet-key/README.md); the key is A Sailor Went to Sea's.

The lines: the verse has four, one for each picture (Miss White had a fright / in the middle of
the night / saw a ghost eating toast / halfway up the lamppost), each four beats long. Between
two lines his voice dips almost to the room's hush for a moment just before the next line's
first sound (the "s" of saw included): that dip is where one line hands over to the next. Found
on his voice alone (250 to 3500 Hz, a 90 ms median so the pats drop out), within half a beat of
where the line should start. The beat: his pats, fitted as evenly spaced. Both go in song.js.

Writes the clips and videos/miss-white/song.js. Needs ffmpeg, numpy, scipy, opencv and soundfile.
"""
import sys, os, json, subprocess, tempfile, numpy as np, soundfile as sf, cv2
from scipy import ndimage
from scipy.signal import butter, sosfilt, medfilt

FPS = 30000 / 1001; FW, FH = 1080, 1920; W, H = 720, 1280
OFF = -3.569                 # the WAV is 3.569 s ahead of the camera
WALL = 160                   # rows of wall above the green screen, cut off
GAIN = 19                    # dB: the recorder was set low (about -35 LUFS); this brings him to about -16
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'videos', 'miss-white', 'clips')
SRC = AUD = SR = None

LEAD, TAIL = 2.3, 8.3        # a verse clip: from LEAD before his first word to TAIL after it
BLEND = 0.4
# name: ('plain', start, end), ('verse', first word) or ('loop', first, last)
CLIPS = {
  'intro': ('plain', 220.98, 271.53),
  'v1': ('verse', 501.46), 'v2': ('verse', 513.46), 'v3': ('verse', 525.48), 'v4': ('verse', 537.48),
  'v5': ('verse', 548.44), 'v6': ('verse', 559.42), 'v7': ('verse', 570.45),
  'wait': ('loop', 509.95, 512.55),
  'outro': ('plain', 606.23, 615.03),
}

# What Kyle shows in the intro, seconds into it, where he says it (found on his words, roughly):
# "thinking and speaking", the pictures "pop up", the speaking line ("out loud"), "on the
# bottom" (we think it), "back and forth", "the whole thing" (all thought), and back to the start.
INTRO_CUES = [
  [13.4, 'rows'], [16.1, 'pics'], [20.7, 'say'], [31.6, 'down', 1], [35.4, 'up', 1], [36.4, 'down', 2],
  [38.1, 'all-down'], [44.5, 'all-up'], [49.6, 'hide'],
]


def frames(a, b):
  """Kyle's full-size frames from a to b, one at a time."""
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
  a[:WALL] = 0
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


def fade(x, i, o):
  x = x.copy(); n = len(x)
  ni, no = min(n, int(i * SR)), min(n, int(o * SR))
  if ni: x[:ni] *= np.linspace(0, 1, ni)
  if no: x[-no:] *= np.linspace(1, 0, no)
  return x


def span(name):
  kind, *v = CLIPS[name]
  if kind == 'verse': return v[0] - LEAD, v[0] + TAIL
  if kind == 'loop': return v[0], v[1]
  return v[0], v[1]


# ---- where the lines are
_voice = None
def voice():
  """His voice's loudness, dB every 10 ms, on the camera's clock: 250 to 3500 Hz, with a 90 ms
  median so the pats (short thumps) drop out."""
  global _voice
  if _voice is None:
    v = sosfilt(butter(4, [250, 3500], 'bp', fs=SR, output='sos'), AUD)
    hop = int(SR * 0.01); n = len(v) // hop
    e = 20 * np.log10(np.sqrt((v[:n * hop].reshape(n, hop) ** 2).mean(1)) + 1e-7)
    _voice = medfilt(e, 9)
  return _voice

_pats = None
def pats():
  """Sharp thumps on the camera's clock (his pats on his legs, and claps)."""
  global _pats
  if _pats is None:
    hp = sosfilt(butter(4, 2000, 'hp', fs=SR, output='sos'), AUD)
    hop = int(SR * 0.005); n = len(hp) // hop
    db = 20 * np.log10(np.sqrt((hp[:n * hop].reshape(n, hop) ** 2).mean(1)) + 1e-7)
    out = []
    for i in range(40, n - 10):
      if db[i] - np.median(db[i - 40:i - 2]) > 22 and db[i] == db[i - 2:i + 6].max() and db[i] > -45:
        t = i * hop / SR + OFF
        if out and t - out[-1] < 0.3: continue
        out.append(t)
    _pats = np.array(out)
  return _pats


def lines(t0):
  """For the verse whose first word is at t0 (camera time): its beat (from the pats), where his
  first word starts, the hand-overs between lines, and where his voice ends. Camera seconds."""
  e = voice(); T = lambda s: int(round((s - OFF) / 0.01)); at = lambda i: i * 0.01 + OFF
  fl = np.percentile(e[T(t0 - 1):T(t0 + 10)], 10); pk = np.percentile(e[T(t0):T(t0 + 8)], 95)
  thr = fl + 0.5 * (pk - fl)
  i = T(t0 - 0.4)
  while e[i] < thr: i += 1
  first = at(i)
  ps = pats(); ps = ps[(ps > first - 0.15) & (ps < first + 7.8)]
  k = np.round((ps - first) / 0.495)
  P, b0 = np.polyfit(k, ps, 1)
  cuts = []
  for n in (1, 2, 3):
    a, b = T(b0 + 4 * n * P - 0.5), T(b0 + 4 * n * P + 0.15)
    cuts.append(at(a + int(np.argmin(e[a:b]))))
  q = [j for j in range(T(t0 + 7), T(t0 + 10)) if e[j] > fl + 12]
  return dict(beat=float(P), b0=float(b0), first=first, cuts=cuts, end=at(q[-1]))


# ---- the clips
def encoder(name, aud):
  wav = os.path.join(tempfile.gettempdir(), f'miss-white-{name}.wav'); sf.write(wav, aud, SR)
  out = os.path.join(OUT, f'{name}.mp4')
  p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{2*H}', '-r', '30000/1001', '-i', '-', '-i', wav,
    '-af', f'highpass=f=70,volume={GAIN}dB,alimiter=limit=0.89:attack=1:release=15:level=false', '-ac', '1',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-pix_fmt', 'yuv420p', '-g', '48', '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
  return out, p


def plain(name):
  a, b = span(name)
  n = int(round((b - a) * SR))
  out, p = encoder(name, fade(wav_at(a, n), 0.05, 0.25))
  count = 0
  for f in frames(a, b):
    p.stdin.write(key(f, alpha(f)).tobytes()); count += 1
  p.stdin.close(); p.wait()
  return out, count / FPS


def loop(name):
  """The cycle a .. b, its last BLEND seconds blended into the BLEND before a, so its end runs
  on into its start. No sound."""
  a, b = span(name)
  fr = [key(f, alpha(f)) for f in frames(a - BLEND, b)]
  nb = int(round(BLEND * FPS)); cyc = fr[nb:]
  for i in range(nb):
    w = (i + 1) / (nb + 1)
    j = len(cyc) - nb + i
    cyc[j] = (cyc[j].astype(np.float32) * (1 - w) + fr[i].astype(np.float32) * w).astype(np.uint8)
  out, p = encoder(name, np.zeros(int(round(len(cyc) / FPS * SR)) + SR // 10, np.float32))
  for f in cyc: p.stdin.write(f.tobytes())
  p.stdin.close(); p.wait()
  return out, len(cyc) / FPS


SONG = os.path.join(OUT, '..', 'song.js')
HEAD = """/* Miss White: Kyle's clips, and where things happen in them (seconds into each clip).
   Written by tools/miss_white_clips.py; don't edit by hand. Each is a packed clip (Kyle on top,
   his cut-out underneath: see README.md).
   verses:  the seven takes of the verse. beat: one beat (s); first: the first beat (his first
            word, and the pat with it; the count-in's four ticks come before it); lines: each
            line's stretch [from, to], Miss White, the moon, the ghost, the lamppost: from one
            hand-over to the next (the first from just before his first word, the last till
            after his voice ends). Patting the beat, so a thought line is quiet, pats and all.
   wait:    Kyle still, looping from first to last while the class moves the pictures.
   cues:    what the intro shows, [time, what, picture]. */
window.MISS_WHITE = """


def write_song(info):
  old = {}
  if os.path.exists(SONG):
    t = open(SONG).read()
    old = json.loads(t[t.index('window.MISS_WHITE = ') + 20:t.rindex(';')])
  old.setdefault('verses', [None] * 7)
  for name in CLIPS:
    if name not in info: continue
    kind = CLIPS[name][0]
    e = {'file': f'clips/{name}.mp4', 'dur': info[name]['dur']}
    if kind == 'verse':
      a, _ = span(name); L = info[name]['lines']
      r = lambda t: round(t - a, 3)
      bounds = [r(min(L['first'], L['b0']) - 0.12)] + [r(c) for c in L['cuts']] + [r(L['end'] + 0.3)]
      e.update(beat=round(L['beat'], 4), first=r(L['b0']), lines=[[bounds[i], bounds[i + 1]] for i in range(4)])
      old['verses'][int(name[1:]) - 1] = e
      continue
    if kind == 'loop': e.update(first=0, last=round(info[name]['dur'] - 0.04, 3))
    if name == 'intro': e['cues'] = INTRO_CUES
    old[name] = e
  out = {k: old[k] for k in ('intro', 'verses', 'wait', 'outro') if k in old}
  def fmt(k, v):
    if k == 'verses': return '"verses": [\n    ' + ',\n    '.join(json.dumps(x, separators=(',', ':')) for x in v) + '\n  ]'
    return f'{json.dumps(k)}: {json.dumps(v, separators=(",", ":"))}'
  open(SONG, 'w').write(HEAD + '{\n  ' + ',\n  '.join(fmt(k, v) for k, v in out.items()) + '\n};\n')


if __name__ == '__main__':
  SRC = sys.argv[1]
  AUD, SR = sf.read(sys.argv[2], dtype='float32', always_2d=True); AUD = AUD[:, 0]
  os.makedirs(OUT, exist_ok=True)
  info = {}
  for name in sys.argv[3:] or CLIPS:
    kind = CLIPS[name][0]
    if kind == 'loop': out, dur = loop(name)
    else: out, dur = plain(name)
    info[name] = {'dur': round(dur, 2)}
    if kind == 'verse': info[name]['lines'] = lines(CLIPS[name][1])
    write_song(info)
    print(out, round(dur, 2), info[name].get('lines', ''), flush=True)
