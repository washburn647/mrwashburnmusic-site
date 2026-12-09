"""Cuts Closet Key's packed clips (videos/closet-key/clips/) from the green-screen take.

  python tools/closet_key_clips.py "Closet Key.MP4" "Closet Key.wav" [name ...]

The take was filmed with the camera on its side (head to the left), one file for all nine takes;
the sound comes from the Zoom's WAV, OFF seconds ahead of the camera's. Each frame is keyed at the
camera's full size (green out, the wall at the top cut off, soft edges, green spill taken out),
then made smaller: Kyle on top and his cut-out underneath, 720 x 2560. A loop clip ends with a
short blend back into its own start (see song.js). Times are seconds into the camera's file.
Needs ffmpeg, numpy, opencv-python-headless and soundfile.
"""
import sys, os, subprocess, tempfile
import numpy as np, soundfile as sf, cv2

FPS = 30000 / 1001
FW, FH = 1080, 1920          # the camera's frame, turned upright
W, H = 720, 1280             # each half of a packed clip
OFF = 4.888                  # the WAV is this far ahead of the camera
TOP = 112                    # rows of wall above the green, cut off
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'videos', 'closet-key', 'clips')
SRC = AUD = SR = None

# name: ('plain', start, end) or ('loop', first, length, starts_at)
# A loop's cycle runs first .. first+length; the clip starts starts_at into it (on a line's start).
CLIPS = {
  'intro': ('plain', 14.4, 65.6),
  'wait': ('loop', 157.92, 17.28, 0),
  'loop': ('loop', 337.71, 28.73, 3.0),      # the second of three tries, 3 verses; starts on a line
  'found1': ('plain', 447.0, 449.6), 'found2': ('plain', 459.6, 462.8),
  'found3': ('plain', 472.4, 474.5), 'found4': ('plain', 477.7, 481.0),
  'found5': ('plain', 493.1, 497.4), 'found6': ('plain', 499.6, 504.6),
  'found7': ('plain', 507.0, 512.6), 'found8': ('plain', 516.4, 519.0),
  'bye': ('plain', 579.1, 585.2),
  'hide-intro': ('plain', 628.1, 645.2),
  'warmup': ('plain', 681.8, 714.5),
  'banjo': ('loop', 782.96, 19.19, 0),
  'nudge1': ('plain', 901.9, 906.0), 'nudge2': ('plain', 908.5, 915.3), 'nudge3': ('plain', 918.4, 927.4),
}


def frames(a, b):
  """The camera's frames from a to b, upright, full size."""
  p = subprocess.Popen(['ffmpeg', '-v', 'error', '-ss', f'{a:.4f}', '-i', SRC, '-t', f'{b - a:.4f}',
                        '-vf', 'transpose=1,format=rgb24', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE)
  n = FW * FH * 3
  while True:
    buf = p.stdout.read(n)
    if len(buf) < n: break
    yield np.frombuffer(buf, np.uint8).reshape(FH, FW, 3)
  p.wait()


K3 = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))


def key(f):
  """One frame: (colour, cut-out) at W x H, floats 0-255 and 0-1."""
  f = f.astype(np.float32)
  r, g, b = f[..., 0], f[..., 1], f[..., 2]
  mx = np.maximum(r, b)
  gr = g - mx
  a = np.clip((32 - gr) / (32 - 8), 0, 1)
  a[:TOP] = 0
  # Clean-up on a small copy: keep only the big pieces (Kyle, his banjo), close little gaps.
  sm = cv2.resize(a, (FW // 4, FH // 4), interpolation=cv2.INTER_AREA)
  solid = (sm > 0.5).astype(np.uint8)
  n, lab, stats, _ = cv2.connectedComponentsWithStats(solid, 8)
  keep = np.zeros_like(solid)
  for i in range(1, n):
    if stats[i, cv2.CC_STAT_AREA] > 150: keep[lab == i] = 1
  keep = cv2.morphologyEx(keep, cv2.MORPH_CLOSE, K3)
  keep = cv2.dilate(keep, K3)
  keep = cv2.resize(keep.astype(np.float32), (FW, FH), interpolation=cv2.INTER_LINEAR)
  a = a * np.clip(keep * 2 - 0.5, 0, 1)
  a = cv2.GaussianBlur(a, (0, 0), 1.1)
  # Green spill: green no higher than the larger of red and blue; edges a little greyer.
  g2 = np.minimum(g, mx)
  rgb = np.stack([r, g2, b], -1)
  edge = ((a > 0.02) & (a < 0.97))[..., None]
  lum = (0.3 * r + 0.59 * g2 + 0.11 * b)[..., None]
  rgb = np.where(edge, rgb * 0.5 + lum * 0.5, rgb)
  return (cv2.resize(rgb, (W, H), interpolation=cv2.INTER_AREA),
          cv2.resize(a, (W, H), interpolation=cv2.INTER_AREA))


def pack(rgb, a):
  m = np.repeat((a * 255)[..., None], 3, -1)
  return np.concatenate([rgb, m], 0).clip(0, 255).astype(np.uint8)


def encode(name, packed, aud):
  wav = os.path.join(tempfile.gettempdir(), f'ck-{name}.wav')
  sf.write(wav, aud, SR)
  out = os.path.join(OUT, f'{name}.mp4')
  p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{2 * H}',
                        '-r', '30000/1001', '-i', '-', '-i', wav,
                        '-af', 'highpass=f=70,volume=10dB,alimiter=limit=0.89:level=false', '-ac', '1',
                        '-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-pix_fmt', 'yuv420p', '-g', '48',
                        '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
  for fr in packed: p.stdin.write(fr.tobytes())
  p.stdin.close()
  p.wait()
  return out


def at(t):
  return int(round((t + OFF) * SR))


def plain(name, a, b):
  n = 0
  def gen():
    nonlocal n
    for f in frames(a, b):
      n += 1
      yield pack(*key(f))
  out = encode(name, gen(), AUD[at(a):at(b) + SR])
  return out


def loop(name, t1, L, start=0.0, D=0.4, tail=0.2):
  """The cycle t1 .. t1+L, its last D seconds blended into the D before t1; starting `start` in."""
  base = t1 - D - 0.1
  small = lambda c, a: (c.clip(0, 255).astype(np.uint8), (a * 255).astype(np.uint8))
  keyed = [small(*key(f)) for f in frames(base, t1 + L + 0.1)]  # kept small: uint8
  idx = lambda t: min(len(keyed) - 1, int(round((t - base) * FPS)))
  N = int(round(L * FPS))
  cyc = []
  for i in range(N):
    tau = i / FPS
    if tau < L - D:
      c, a = keyed[idx(t1 + tau)]
      cyc.append((c, a))
    else:
      w = (tau - (L - D)) / D
      w = w * w * (3 - 2 * w)
      (c1, a1), (c2, a2) = keyed[idx(t1 + tau)], keyed[idx(t1 + tau - L)]
      cyc.append(((c1 * (1 - w) + c2 * w).astype(np.uint8), (a1 * (1 - w) + a2 * w).astype(np.uint8)))
  s = int(round(start * FPS))
  T = int(round(tail * FPS))
  order = [cyc[(s + i) % N] for i in range(N + T)]
  # the sound, the same way
  Ls, Ds, s1 = int(round(L * SR)), int(round(D * SR)), at(t1)
  c = AUD[s1:s1 + Ls].copy()
  k = np.arange(Ds)
  w = np.sin(k / Ds * np.pi / 2) ** 2
  c[Ls - Ds:] = AUD[s1 + Ls - Ds:s1 + Ls] * np.sqrt(1 - w) + AUD[s1 - Ds:s1] * np.sqrt(w)
  ss = int(round(s / FPS * SR))
  aud = np.concatenate([c[ss:], c[:ss], c[ss:ss + int(round(T / FPS * SR))]])
  return encode(name, (pack(c.astype(np.float32), a / 255) for c, a in order), aud)


if __name__ == '__main__':
  SRC = sys.argv[1]
  AUD, SR = sf.read(sys.argv[2], dtype='float32', always_2d=True)
  AUD = AUD[:, 0]
  for name in sys.argv[3:] or CLIPS:
    kind, *args = CLIPS[name]
    print((loop if kind == 'loop' else plain)(name, *args), flush=True)
