"""Hear what the Music Library's musicians move to (library/stage.js).

  pip install librosa
  python tools/library_moves.py            the recordings that have none yet (new.json's too)
  python tools/library_moves.py --all      every recording
  python tools/library_moves.py <id> ...   only these

Listens to each recording in library/audio/ and writes library/moves/<track id>.json:
  - beats: where the beats fall, each as hundredths of a second since the one before
  - level: how loud it is ten times a second, 0 to 9 then a to z, against its own louds
  - hits:  where notes start, as the beats are
  - how:   a letter a hit: a to o, five strengths, three letters each (low, middle, high notes)
Also deletes the moves of recordings that are gone. Needs ffmpeg."""

import json
import os
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'library')
MOVES = os.path.join(ROOT, 'moves')
SR = 22050
HOP = 512
DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz'


def deltas(times):
    cs = [round(float(t) * 100) for t in times]
    return [b - a for a, b in zip([0] + cs, cs)]


def listen(track):
    import librosa
    import numpy as np
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(ROOT, 'audio', track['file']),
                          '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    y = np.frombuffer(raw, dtype=np.float32)
    S = np.abs(librosa.stft(y, n_fft=2048, hop_length=HOP))
    mel = librosa.power_to_db(librosa.feature.melspectrogram(S=S ** 2, sr=SR, n_mels=96), top_db=70)
    env = librosa.onset.onset_strength(S=mel, sr=SR, hop_length=HOP)
    # Against the music around it, so a quiet opening's notes count as much as a loud ending's,
    # and an old record's needle thump doesn't drown them all out.
    env = np.minimum(env, np.percentile(env, 98))
    around = np.convolve(np.pad(env, 129, mode='edge'), np.ones(259) / 259, mode='valid')
    env = env / (around + 0.15 * env.mean() + 1e-9)
    _, beats = librosa.beat.beat_track(onset_envelope=env, sr=SR, hop_length=HOP, trim=False)
    hits = librosa.onset.onset_detect(onset_envelope=env, sr=SR, hop_length=HOP, delta=0.06, wait=4)

    # How strong each hit is among the recording's own, and which notes start it: low, middle or high.
    flux = np.maximum(0, np.diff(mel, axis=1, prepend=mel[:, :1]))
    mids = librosa.mel_frequencies(n_mels=96, fmin=0, fmax=SR / 2)
    bands = [mids < 260, (mids >= 260) & (mids < 800), (mids >= 800) & (mids < 5000)]
    each = np.array([flux[b].mean(axis=0) for b in bands])
    each /= each.mean(axis=1, keepdims=True) + 1e-9
    peak = np.array([env[max(0, h - 1):h + 2].max() for h in hits]) if len(hits) else np.array([])
    rank = peak.argsort().argsort() / max(1, len(peak) - 1) if len(peak) else peak
    how = ''.join('abcdefghijklmno'[min(4, int(r * 5)) * 3 + int(each[:, max(0, h - 1):h + 2].max(axis=1).argmax())]
                  for h, r in zip(hits, rank))

    rms = librosa.feature.rms(S=S, frame_length=2048, hop_length=HOP)[0]
    db = 20 * np.log10(rms + 1e-6)
    top = np.percentile(db, 97)
    at = np.arange(0, len(y) / SR, 0.1)
    level = np.interp(at, np.arange(len(db)) * HOP / SR, np.clip((db - (top - 32)) / 32, 0, 1))
    out = {
        'beats': deltas(librosa.frames_to_time(beats, sr=SR, hop_length=HOP)),
        'level': ''.join(DIGITS[int(round(v * 35))] for v in level),
        'hits': deltas(librosa.frames_to_time(hits, sr=SR, hop_length=HOP)),
        'how': how,
    }
    with open(os.path.join(MOVES, track['id'] + '.json'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(json.dumps(out, separators=(',', ':')) + '\n')
    return f"{track['id']}: {len(out['beats'])} beats, {len(how)} notes"


def main():
    tracks = []
    # new.json: recordings waiting in the studio, not on the site yet.
    for name in ('library.json', 'new.json'):
        if os.path.exists(os.path.join(ROOT, name)):
            with open(os.path.join(ROOT, name), encoding='utf-8') as f:
                tracks += json.load(f)['tracks']
    os.makedirs(MOVES, exist_ok=True)
    ids = {t['id'] for t in tracks}
    for name in os.listdir(MOVES):
        if name.removesuffix('.json') not in ids:
            os.remove(os.path.join(MOVES, name))
            print(f'removed {name}')
    asked = [a for a in sys.argv[1:] if not a.startswith('-')]
    todo = [t for t in tracks if (t['id'] in asked if asked else
            '--all' in sys.argv or not os.path.exists(os.path.join(MOVES, t['id'] + '.json')))]
    with ProcessPoolExecutor() as pool:
        for line in pool.map(listen, todo):
            print(line)


if __name__ == '__main__':
    main()
