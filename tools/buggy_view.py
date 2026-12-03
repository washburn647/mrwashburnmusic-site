"""Riding in a Buggy: make a place's view and its menu card from a 360° picture.

    python tools/buggy_view.py <picture> <id> [--yaw DEGREES] [--pitch DEGREES]

views/<id>.jpg is the picture at 4096 x 2048; views/<id>-card.jpg (480 x 360) is the part of it
the view first faces (yaw: degrees right of the picture's middle, as in places.js). Needs Pillow.
"""
import argparse
import pathlib
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
OUT = pathlib.Path(__file__).resolve().parent.parent / 'videos' / 'buggy' / 'views'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('picture')
    ap.add_argument('id')
    ap.add_argument('--yaw', type=float, default=0)
    ap.add_argument('--pitch', type=float, default=0)
    a = ap.parse_args()
    im = Image.open(a.picture)
    im.draft('RGB', (4096, 2048))
    im = im.convert('RGB')
    w, h = im.size
    if abs(w / h - 2) > 0.02:
        raise SystemExit(f'{a.picture} is {w} x {h}, not 2:1')
    im = im.resize((4096, 2048), Image.LANCZOS)
    OUT.mkdir(parents=True, exist_ok=True)
    for q in (82, 76, 70, 64, 58):  # a busy picture (leaves) gets a little more squeezed
        im.save(OUT / f'{a.id}.jpg', quality=q, optimize=True, progressive=True)
        if (OUT / f'{a.id}.jpg').stat().st_size < 2_500_000:
            break
    # the card: 72° across, centred where the view faces (wrapping round the back)
    cx = int((0.5 + a.yaw / 360) * 4096) % 4096
    cy = int((0.5 - a.pitch / 180) * 2048)
    cw, ch = 820, 615
    wide = Image.new('RGB', (4096 * 2, 2048))
    wide.paste(im, (0, 0))
    wide.paste(im, (4096, 0))
    x0 = cx - cw // 2 + (4096 if cx - cw // 2 < 0 else 0)
    y0 = max(0, min(2048 - ch, cy - ch // 2))
    card = wide.crop((x0, y0, x0 + cw, y0 + ch)).resize((480, 360), Image.LANCZOS)
    card.save(OUT / f'{a.id}-card.jpg', quality=80, optimize=True, progressive=True)
    print(OUT / f'{a.id}.jpg', (OUT / f'{a.id}.jpg').stat().st_size, 'bytes')


if __name__ == '__main__':
    main()
