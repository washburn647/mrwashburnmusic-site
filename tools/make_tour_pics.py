"""Draws the homepage tour's pictures of adding a page as an app (home/tour/*.svg):
three steps each for iPhone or iPad, Android, and a computer or Chromebook.

    python tools/make_tour_pics.py

Plain drawings, not screenshots: each shows where to tap, ringed in wheat, with arrows between
the steps. They are <img>s, so the words use the device's own font."""

from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'home' / 'tour'

FOREST = '#2F4A3A'
CREAM = '#F6F1E4'
WHEAT = '#D9B26F'
SAGE = '#9DB58C'
MUTED = '#8A968C'
LINE = '#D8D2C2'
FONT = 'font-family="ui-rounded, \'Segoe UI\', system-ui, -apple-system, sans-serif"'

W, H = 600, 280


def svg(body):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" {FONT}>\n'
            f'<rect width="{W}" height="{H}" rx="18" fill="{CREAM}"/>\n{body}</svg>\n')


def text(x, y, s, size=13, fill=FOREST, weight=500, anchor='start'):
    return f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}">{s}</text>\n'


def ring(cx, cy, r):
    return f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="{WHEAT}" stroke-width="4"/>\n'


def ring_box(x, y, w, h):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="9" fill="none" stroke="{WHEAT}" stroke-width="4"/>\n'


def arrow(x, y):
    return (f'<path d="M{x} {y}h22" stroke="{FOREST}" stroke-width="4" stroke-linecap="round"/>'
            f'<path d="M{x + 14} {y - 9}l10 9-10 9" fill="none" stroke="{FOREST}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>\n')


def number(x, y, n):
    return (f'<circle cx="{x}" cy="{y}" r="13" fill="{FOREST}"/>'
            + text(x, y + 5, n, 14, CREAM, 600, 'middle'))


def phone(x, y, w=130, h=236):
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="22" fill="{FOREST}"/>'
            f'<rect x="{x + 6}" y="{y + 6}" width="{w - 12}" height="{h - 12}" rx="17" fill="#fff"/>\n')


def page_lines(x, y, w, n=4):
    out = f'<rect x="{x}" y="{y}" width="{w}" height="34" rx="6" fill="{SAGE}"/>'
    for i in range(n):
        out += f'<rect x="{x}" y="{y + 44 + i * 14}" width="{w - (i % 2) * 26}" height="6" rx="3" fill="{LINE}"/>'
    return out + '\n'


def app_icon(cx, cy, label):
    return (f'<rect x="{cx - 19}" y="{cy - 19}" width="38" height="38" rx="10" fill="{FOREST}"/>'
            + text(cx, cy + 7, '♪', 22, CREAM, 600, 'middle')
            + text(cx, cy + 34, label, 10, FOREST, 500, 'middle'))


def home_screen(x, y):
    """A phone's home screen with the new app among the others."""
    out = phone(x, y)
    for r in range(3):
        for c in range(3):
            if (r, c) == (1, 1):
                continue
            out += f'<rect x="{x + 22 + c * 34}" y="{y + 40 + r * 52}" width="24" height="24" rx="7" fill="{LINE}"/>'
    out += app_icon(x + 65, y + 104, 'Radio')
    out += ring_box(x + 41, y + 80, 48, 48)
    return out


def share_icon(cx, cy, color=FOREST):
    return (f'<path d="M{cx - 7} {cy - 3}h-3v14h20v-14h-3" fill="none" stroke="{color}" stroke-width="2.2" stroke-linejoin="round"/>'
            f'<path d="M{cx} {cy + 4}v-15M{cx - 5} {cy - 6}l5-5 5 5" fill="none" stroke="{color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>\n')


def iphone():
    b = ''
    # 1. Safari, with Share in the bar at the bottom (or under ··· on newer iPhones).
    x, y = 24, 26
    b += phone(x, y)
    b += page_lines(x + 18, y + 22, 94)
    b += f'<rect x="{x + 12}" y="{y + 160}" width="106" height="26" rx="13" fill="{CREAM}"/>' + text(x + 65, y + 177, 'mrwashburnmusic.com', 8.5, MUTED, 500, 'middle')
    b += share_icon(x + 40, y + 207)
    b += text(x + 90, y + 212, '···', 18, FOREST, 700, 'middle')
    b += ring(x + 40, y + 206, 17)
    b += number(x + 8, y + 8, '1')
    b += arrow(170, 140)
    # 2. The share sheet: Add to Home Screen.
    x = 218
    b += phone(x, y)
    b += f'<rect x="{x + 6}" y="{y + 70}" width="118" height="160" rx="16" fill="{CREAM}"/>'
    rows = ['Copy', 'Add to Bookmarks', 'Add to Home Screen', 'Find on Page']
    for i, s in enumerate(rows):
        ry = y + 84 + i * 34
        b += f'<rect x="{x + 12}" y="{ry}" width="106" height="28" rx="7" fill="#fff"/>' + text(x + 18, ry + 18, s, 9, FOREST, 600 if i == 2 else 500)
    b += ring_box(x + 9, y + 151, 112, 34)
    b += number(x + 8, y + 8, '2')
    b += arrow(364, 140)
    # 3. On the home screen.
    x = 412
    b += home_screen(x, y)
    b += number(x + 8, y + 8, '3')
    return svg(b)


def android():
    b = ''
    x, y = 24, 26
    # 1. Chrome's ⋮ menu, at the top right.
    b += phone(x, y)
    b += f'<rect x="{x + 12}" y="{y + 16}" width="88" height="24" rx="12" fill="{CREAM}"/>' + text(x + 56, y + 32, 'mrwashburnmusic…', 8.5, MUTED, 500, 'middle')
    for i in range(3):
        b += f'<circle cx="{x + 112}" cy="{y + 21 + i * 6}" r="2.2" fill="{FOREST}"/>'
    b += ring(x + 112, y + 28, 14)
    b += page_lines(x + 18, y + 56, 94, 6)
    b += number(x + 8, y + 8, '1')
    b += arrow(170, 140)
    # 2. The menu: Add to home screen.
    x = 218
    b += phone(x, y)
    b += f'<rect x="{x + 12}" y="{y + 14}" width="108" height="170" rx="8" fill="#fff" stroke="{LINE}" stroke-width="1.5"/>'
    rows = ['New tab', 'History', 'Bookmarks', 'Share…', 'Add to home screen', 'Settings']
    for i, s in enumerate(rows):
        b += text(x + 20, y + 36 + i * 26, s, 9, FOREST, 600 if i == 4 else 500)
    b += ring_box(x + 14, y + 126, 104, 26)
    b += number(x + 8, y + 8, '2')
    b += arrow(364, 140)
    # 3. Install.
    x = 412
    b += phone(x, y)
    b += f'<rect x="{x + 6}" y="{y + 6}" width="118" height="224" rx="17" fill="{FOREST}" opacity=".35"/>'
    b += f'<rect x="{x + 14}" y="{y + 72}" width="102" height="96" rx="12" fill="#fff"/>'
    b += text(x + 24, y + 94, 'Install app?', 11, FOREST, 600)
    b += app_icon(x + 40, y + 120, '')
    b += text(x + 64, y + 124, 'Radio', 10, FOREST, 500)
    b += f'<rect x="{x + 64}" y="{y + 140}" width="44" height="20" rx="10" fill="{FOREST}"/>' + text(x + 86, y + 154, 'Install', 9.5, CREAM, 600, 'middle')
    b += ring_box(x + 60, y + 136, 52, 28)
    b += number(x + 8, y + 8, '3')
    return svg(b)


def window(x, y, w, h):
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="#fff" stroke="{FOREST}" stroke-width="3"/>'
            f'<path d="M{x} {y + 30}h{w}" stroke="{LINE}" stroke-width="1.5"/>'
            + ''.join(f'<circle cx="{x + 12 + i * 10}" cy="{y + 15}" r="3" fill="{LINE}"/>' for i in range(3)) + '\n')


def install_icon(cx, cy):
    return (f'<rect x="{cx - 8}" y="{cy - 7}" width="16" height="11" rx="2" fill="none" stroke="{FOREST}" stroke-width="1.8"/>'
            f'<path d="M{cx - 4} {cy + 7}h8M{cx} {cy - 4}v5M{cx - 3} {cy - 1}l3 3 3-3" fill="none" stroke="{FOREST}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>\n')


def computer():
    b = ''
    y = 46
    # 1. The install icon at the right end of the address bar.
    x, w = 16, 170
    b += window(x, y, w, 190)
    b += f'<rect x="{x + 42}" y="{y + 7}" width="{w - 52}" height="17" rx="8.5" fill="{CREAM}"/>' + text(x + 50, y + 19, 'mrwashburnmusic…', 8.5, MUTED)
    b += install_icon(x + w - 22, y + 16)
    b += ring(x + w - 22, y + 16, 14)
    b += page_lines(x + 14, y + 42, w - 28, 6)
    b += number(x + 2, y - 2, '1')
    b += arrow(192, 140)
    # 2. Install.
    x = 222
    b += window(x, y, w, 190)
    b += page_lines(x + 14, y + 42, w - 28, 6)
    b += f'<rect x="{x + 40}" y="{y + 6}" width="126" height="96" rx="10" fill="#fff" stroke="{LINE}" stroke-width="1.5"/>'
    b += text(x + 50, y + 28, 'Install app?', 11, FOREST, 600)
    b += app_icon(x + 66, y + 54, '')
    b += text(x + 90, y + 58, 'Radio', 10, FOREST, 500)
    b += f'<rect x="{x + 106}" y="{y + 74}" width="48" height="20" rx="10" fill="{FOREST}"/>' + text(x + 130, y + 88, 'Install', 9.5, CREAM, 600, 'middle')
    b += ring_box(x + 102, y + 70, 56, 28)
    b += number(x + 2, y - 2, '2')
    b += arrow(398, 140)
    # 3. Its own window, and an icon to open it again.
    x = 428
    b += f'<rect x="{x}" y="{y}" width="156" height="150" rx="10" fill="#fff" stroke="{FOREST}" stroke-width="3"/>'
    b += f'<path d="M{x} {y + 26}h156" stroke="{LINE}" stroke-width="1.5"/>' + text(x + 12, y + 18, '♪ Radio', 10, FOREST, 600)
    b += page_lines(x + 14, y + 38, 128, 5)
    b += f'<rect x="{x + 10}" y="{y + 162}" width="136" height="32" rx="12" fill="{LINE}"/>'
    for i in range(4):
        if i == 2:
            continue
        b += f'<rect x="{x + 22 + i * 30}" y="{y + 168}" width="20" height="20" rx="6" fill="#fff"/>'
    b += f'<rect x="{x + 82}" y="{y + 168}" width="20" height="20" rx="6" fill="{FOREST}"/>' + text(x + 92, y + 183, '♪', 13, CREAM, 600, 'middle')
    b += ring(x + 92, y + 178, 17)
    b += number(x + 2, y - 2, '3')
    return svg(b)


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    for name, make in [('install-iphone', iphone), ('install-android', android), ('install-computer', computer)]:
        (OUT / f'{name}.svg').write_text(make(), encoding='utf-8')
        print('wrote', OUT / f'{name}.svg')
