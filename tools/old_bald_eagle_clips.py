"""Cuts Old Bald Eagle's packed clips (videos/old-bald-eagle/clips/) from the green-screen take,
and the freeze music (music.js), cut into parts the player can shuffle.

  python tools/old_bald_eagle_clips.py "Old Bald Eagle.MP4" "Old Bald Eagle.wav" [name ...]

One camera file for every take, filmed on its side (head to the left), slated with a clapboard:
Intro takes 1 and 2, Song, Hatch, (all hatched), How many, Freeze music and Outro, take 1 each. The
sound is the recorder's WAV; an event at t in the WAV is at t + OFF in the camera's file (the same
within a few milliseconds from start to end). Times below are seconds into the WAV.

What's used:
  intro     Intro take 2
  v0-v12    Song take 1: "Old bald eagle sail around", then one, two ... twelve, one after another
  hatch1-4  Hatch take 1: four ways of asking who's ready to hatch
  ask1-5    How many take 1: five ways of asking how many are flying now
  wait      Kyle standing still between two of the hatch lines, as a loop: its last BLEND seconds
            blend into the BLEND before its start
  all       every egg hatched, and how the freeze game goes
  m0-m7     Freeze music take 1, silent (its sound is music.js): the G vamp he starts with (m0),
            then each part with the vamp after it
  outro     Outro take 1

Each clip is keyed (green out, the wall at the top cut off) on the full 1080 x 1920 frame, its
edges softened, then scaled down and written as Kyle on top and his cut-out underneath, 720 x 2560,
like Closet Key's (videos/closet-key/README.md).

The freeze music: 98 s of banjo, a G vamp (eight beats or so) before and after each part. Every
part starts where a vamp ends, so any part can follow any other (PARTS: the cuts, just before a
beat; found by lining each two beats up with the vamp's). music.js is that stretch of the WAV as
an MP3, written out as text so the page can decode it whole and cut from part to part on the
audio clock, to the sample. It starts with PAD seconds of silence, then the first strum: the
player finds that strum, so it doesn't matter how much silence a browser's MP3 decoder adds.

Writes the clips, song.js and music.js. Needs ffmpeg, numpy, opencv and soundfile.
"""
import sys, os, json, base64, subprocess, tempfile, numpy as np, soundfile as sf, cv2

FPS = 30000 / 1001; FW, FH = 1080, 1920; W, H = 720, 1280
OFF = 3.611                  # the camera started 3.611 s before the recorder
WALL = 150                   # rows of wall above the green screen, cut off
HOME = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'videos', 'old-bald-eagle')
OUT = os.path.join(HOME, 'clips')
SRC = AUD = SR = None
BLEND = 0.4

# where each verse's first word starts, and where the banjo has rung out
VERSES = [(129.20, 139.99), (143.00, 153.79), (156.19, 166.99), (169.50, 180.26), (183.10, 193.62), (196.06, 206.48),
          (208.91, 219.43), (221.44, 232.03), (234.74, 245.62), (247.65, 258.50), (260.56, 271.42), (272.80, 283.82), (285.99, 296.99)]
# the freeze music: its first strum, each part's start (just before its first beat), its end
PARTS = [504.52, 508.63, 519.71, 530.69, 543.52, 560.96, 576.44, 587.03, 602.87]
PAD = 0.25
LOUD = 0.05                  # the first strum is the first sound this loud (band.js looks for the same)

# name: (start, end, dB up)   (each group was recorded a little louder or softer)
CLIPS = {'intro': (58.66, 94.20, 13)}
CLIPS.update({f'v{i}': (a - 0.30, b + 0.10, 9) for i, (a, b) in enumerate(VERSES)})
CLIPS.update({
  'hatch1': (330.00, 332.80, 10.5), 'hatch2': (336.36, 339.05, 10.5), 'hatch3': (342.47, 346.30, 10.5), 'hatch4': (350.50, 354.40, 10.5),
  'wait': (346.90, 349.90, None),
  'ask1': (441.58, 444.75, 11.5), 'ask2': (447.58, 450.10, 11.5), 'ask3': (453.50, 456.80, 11.5), 'ask4': (460.55, 463.00, 11.5), 'ask5': (466.65, 469.40, 11.5),
  'all': (396.62, 408.60, 7.5),
  'outro': (629.02, 634.70, 10.5),
})
CLIPS.update({f'm{i}': (a, b, None) for i, (a, b) in enumerate(zip(PARTS, PARTS[1:]))})

# What the nest shows in the intro, seconds into it (found on his words): "old bald eagle", "ready to hatch",
# "click on those", "how many eagles are flying around", "all hatched", the music, "it stops",
# "catch 'em", "back to the nest", "let's get started".
INTRO_CUES = [[1.6, 'old'], [9.4, 'crack'], [11.9, 'hatch'], [15.9, 'count'], [19.4, 'all'], [27.2, 'freeze'], [30.0, 'catch'], [32.8, 'reset']]
OUTRO_FLY = 3.0              # "let's fly away"


def frames(a, b):
  """Kyle's full-size frames from a to b (WAV seconds), one at a time."""
  p = subprocess.Popen(['ffmpeg', '-v', 'error', '-threads', '1', '-ss', f'{a + OFF:.4f}', '-i', SRC, '-t', f'{max(b - a, 0.04):.4f}', '-vf', 'transpose=1,format=rgb24', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE)
  n = FW * FH * 3
  while True:
    buf = p.stdout.read(n)
    if len(buf) < n: break
    yield np.frombuffer(buf, np.uint8).reshape(FH, FW, 3)
  p.stdout.close(); p.wait()


KERN = cv2.getStructuringElement(cv2.MORPH_CROSS, (3, 3))
LO, HI = 12, 38              # this much greener than red and blue: 12 is all Kyle, 38 all screen
RAMP = np.clip((HI - np.arange(256, dtype=np.float32)) / (HI - LO) * 255, 0, 255).astype(np.uint8)

def key(f):
  """One packed frame: Kyle on top (green spill out, his edges greyed), his cut-out underneath."""
  r, g, b = cv2.split(f)
  rb = cv2.max(r, b)
  a = cv2.LUT(cv2.subtract(g, rb), RAMP)
  a[:WALL] = 0
  # the specks off, on a half-size mask; small holes filled
  small = cv2.resize(a, (FW // 2, FH // 2), interpolation=cv2.INTER_AREA)
  solid = (small > 127).astype(np.uint8)
  n, lab, st, _ = cv2.connectedComponentsWithStats(solid, connectivity=4)
  ok = np.zeros(n, np.uint8); ok[1:] = st[1:, cv2.CC_STAT_AREA] > 600
  keep = cv2.morphologyEx(ok[lab], cv2.MORPH_CLOSE, KERN, iterations=2)
  inner = cv2.erode(keep, KERN, iterations=4)
  keep = cv2.dilate(keep, KERN, iterations=3)
  up = lambda m: cv2.resize(m, (FW, FH), interpolation=cv2.INTER_NEAREST) * 255
  a = cv2.bitwise_and(cv2.max(a, up(inner)), up(keep))
  a = cv2.GaussianBlur(a, (0, 0), 1.1)
  rgb = cv2.merge([r, cv2.min(g, rb), b])
  grey = cv2.cvtColor(cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY), cv2.COLOR_GRAY2RGB)
  soft = cv2.addWeighted(rgb, 0.4, grey, 0.6, 0)
  cv2.copyTo(rgb, cv2.compare(a, 250, cv2.CMP_GE), soft)
  top = cv2.resize(soft, (W, H), interpolation=cv2.INTER_AREA)
  m = cv2.resize(a, (W, H), interpolation=cv2.INTER_AREA)
  return np.concatenate([top, cv2.cvtColor(m, cv2.COLOR_GRAY2RGB)], 0)


def sound(a, b, i=0.04, o=0.2):
  x = AUD[int(a * SR):int(b * SR)].copy()
  ni, no = int(i * SR), int(o * SR)
  x[:ni] *= np.linspace(0, 1, ni); x[-no:] *= np.linspace(1, 0, no)
  return x


def encoder(name, a, b, gain):
  out = os.path.join(OUT, f'{name}.mp4')
  cmd = ['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{2*H}', '-r', '30000/1001', '-i', '-']
  if gain is not None:
    wav = os.path.join(tempfile.gettempdir(), f'old-bald-eagle-{name}.wav'); sf.write(wav, sound(a, b), SR)
    cmd += ['-i', wav, '-af', f'highpass=f=90,volume={gain}dB,alimiter=limit=0.89:attack=1:release=15:level=false', '-ac', '1', '-c:a', 'aac', '-b:a', '128k', '-shortest']
  cmd += ['-c:v', 'libx264', '-preset', 'medium', '-threads', '2', '-crf', '22', '-pix_fmt', 'yuv420p', '-g', '48', '-movflags', '+faststart', out]
  return out, subprocess.Popen(cmd, stdin=subprocess.PIPE)


def clip(name):
  a, b, gain = CLIPS[name]
  out, p = encoder(name, a, b, gain)
  n = 0
  if name == 'wait':
    fr = [key(f) for f in frames(a - BLEND, b)]
    nb = int(round(BLEND * FPS)); cyc = fr[nb:]
    for i in range(nb):
      w = (i + 1) / (nb + 1); j = len(cyc) - nb + i
      cyc[j] = cv2.addWeighted(cyc[j], 1 - w, fr[i], w, 0)
    for f in cyc: p.stdin.write(f.tobytes()); n += 1
  else:
    for f in frames(a, b): p.stdin.write(key(f).tobytes()); n += 1
  p.stdin.close(); p.wait()
  return out, n / FPS


def music():
  """music.js: the freeze music as an MP3, in text."""
  x = np.r_[np.zeros(int(PAD * SR), np.float32), sound(PARTS[0], PARTS[-1], 0.004, 0.3)]
  wav = os.path.join(tempfile.gettempdir(), 'old-bald-eagle-music.wav'); mp3 = wav[:-3] + 'mp3'
  sf.write(wav, x, SR)
  subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-af', 'highpass=f=90,volume=10.5dB,alimiter=limit=0.89:attack=1:release=30:level=false', '-ac', '1', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '96k', mp3], check=True)
  y = subprocess.run(['ffmpeg', '-v', 'error', '-i', mp3, '-f', 'f32le', '-ac', '1', '-ar', '44100', '-'], capture_output=True).stdout
  y = np.frombuffer(y, np.float32); strum = np.argmax(np.abs(y) > LOUD) / 44100 - PAD
  t = base64.b64encode(open(mp3, 'rb').read()).decode()
  open(os.path.join(HOME, 'music.js'), 'w').write('/* Kyle\'s freeze music (an MP3, as text). Written by tools/old_bald_eagle_clips.py; song.js says where\n   its parts are, and the README why it\'s here. STRUM: how far into its\n   first part the first strum is. */\nwindow.OLD_BALD_EAGLE_MUSIC = "' + t + '";\nwindow.OLD_BALD_EAGLE_STRUM = ' + f'{strum:.4f};\n')


HEAD = """/* Old Bald Eagle: Kyle's clips, and where things happen in them (seconds into each clip).
   Written by tools/old_bald_eagle_clips.py; don't edit by hand. Each is a packed clip (Kyle on
   top, his cut-out underneath: see README.md).
   verses:  "Old bald eagle", then one to twelve: verses[n] is n eagles'.
   hatch, ask: the ways he asks who's ready to hatch, and how many are flying.
   wait:    Kyle still, looping from first to last.
   music:   the freeze music. parts: [from, to] of each, counted from its first strum; the first is
            the vamp it starts with, the rest can go in any order. clips: Kyle playing each, silent.
   cues:    what the intro shows, [time, what]. fly: "let's fly away", in the outro. */
window.OLD_BALD_EAGLE = """

def write_song():
  def dur(name):
    r = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=duration', '-of', 'csv=p=0', os.path.join(OUT, f'{name}.mp4')], capture_output=True, text=True)
    return round(float(r.stdout.strip().strip(',')), 2)
  e = lambda name, **k: {'file': f'clips/{name}.mp4', 'dur': dur(name), **k}
  parts = [[round(a - PARTS[0], 3), round(b - PARTS[0], 3)] for a, b in zip(PARTS, PARTS[1:])]
  d = [('intro', e('intro', cues=INTRO_CUES)), ('verses', [e(f'v{i}') for i in range(13)]), ('hatch', [e(f'hatch{i}') for i in range(1, 5)]),
       ('ask', [e(f'ask{i}') for i in range(1, 6)]), ('wait', e('wait', first=0, last=round(dur('wait') - 0.04, 2))), ('all', e('all')),
       ('music', {'parts': parts, 'clips': [e(f'm{i}') for i in range(8)]}), ('outro', e('outro', fly=OUTRO_FLY))]
  J = lambda v: json.dumps(v, separators=(',', ':'))
  def fmt(v):
    if isinstance(v, list): return '[\n    ' + ',\n    '.join(J(x) for x in v) + '\n  ]'
    if 'parts' in v: return '{ "parts": ' + J(v['parts']) + ',\n    "clips": [\n      ' + ',\n      '.join(J(x) for x in v['clips']) + '\n    ] }'
    return J(v)
  open(os.path.join(HOME, 'song.js'), 'w').write(HEAD + '{\n  ' + ',\n  '.join(f'"{k}": {fmt(v)}' for k, v in d) + '\n};\n')


if __name__ == '__main__':
  SRC = sys.argv[1]
  AUD, SR = sf.read(sys.argv[2], dtype='float32', always_2d=True); AUD = AUD[:, 0]
  os.makedirs(OUT, exist_ok=True)
  names = sys.argv[3:] or [*CLIPS, 'music', 'song']
  for name in names:
    if name == 'music': music()
    elif name == 'song': write_song()
    else: print(*clip(name), flush=True)
