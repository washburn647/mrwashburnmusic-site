"""Copy what Kyle published from the studio back into the repo.

  python tools/pull_live.py [https://mrwashburnmusic.com]

Groove Lab's, the game workshop's, the shop editor's, the voice recorder's, the radio editor's,
the homepage editor's, the news posts tool's, the Song Videos editor's, the Music Library tool's, the Museum tool's, Game options', the Name That Tune tool's, the Help tool's, the Donation Station's, the Old Time Corner's and the Hall of Fame's "Publish to site" put grooves, the workshop's options,
the avatar shop, voice takes, units, radio stations, the homepage, its news, Song Videos, the museum's words, the games page's options, Name That Tune's songs, Help, the Donation Station, the old time tunes and the Hall of Fame on the live site
(/api/live/, see worker/index.js), and the site plays those ahead of the repo's files. This brings the repo up to date with them, so a later change starts from what
is live and the repo stays a full copy:
  - grooves → musician-maker/grooves.json (checked by tools/add_grooves.py)
  - the game workshop's options → musician-maker/games.json (checked by tools/add_games.py)
  - the avatar shop → musician-maker/shop.json (checked by tools/add_shop.py)
  - each voice's takes → assets/sounds/voice/<voice>/<take id>.mp3, listed in index.json
  - units → assets/patterns/units.json
  - radio stations → radio/stations.json
  - the homepage → home/home.json, each photo added from the studio → home/photos/<id>.jpg
  - its news → home/news.json, each post's picture → home/pics/<id>.jpg
  - Song Videos → videos/videos.json
  - the Music Library → library/library.json, each recording uploaded from the studio →
    library/audio/<track id>.mp3; a file in library/audio/ it no longer plays is deleted (git
    keeps it), unless it's waiting in library/new.json, which drops what has been
    published or removed from the studio's New tab. Add each new recording's row to library/README.md by hand.
  - the museum's words → museum/museum.json, each placard's picture → museum/pics/<id>.jpg
  - Help → help/help.json, each how-to's picture → help/pics/<id>.jpg
  - the games page's options → games/options.json
  - Name That Tune's songs → games/name-that-tune/tunes.json
  - the Donation Station's months → donate/donate.json
  - the Old Time Corner → oldtime/oldtime.json, each recording uploaded from the studio →
    oldtime/audio/<tune>-<instrument>-<upload>.mp3 and its sheet music →
    oldtime/scores/<tune>-<upload>.musicxml (<upload>: the start of the upload's id, so a file
    is fetched once); a file in those folders no tune uses is deleted (git keeps it).
  - the courses → courses/courses.json, each lesson's picture → courses/pics/<id>.jpg
  - the Hall of Fame → hall-of-fame/fame.json, each inductee's picture → hall-of-fame/pics/<id>.jpg
    (only the classes already revealed: the site sends the others sealed, without who is in them)
Anything not published is left as it is. Each part is backed up on its own (PARTS): one that
fails is named at the end and the script exits with an error, but the others are still written.
"""

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.error
import urllib.request

ROOT = os.path.join(os.path.dirname(__file__), '..')
SOUNDS = os.path.join(ROOT, 'assets', 'sounds')
VOICES = ['kyle']
FILE = re.compile(r'^/api/live/voice/([a-z0-9]+)/([0-9a-f-]{8,40})\.mp3$')
PIC = re.compile(r'^/api/live/pic/([0-9a-f]{16,32})\.jpg$')
LIB_AUDIO = re.compile(r'^/api/live/library/([0-9a-f]{16,32})\.mp3$')
OT_FILE = re.compile(r'^/api/live/oldtime/([0-9a-f]{16,32})\.(mp3|musicxml)$')


def get(base, path):
    req = urllib.request.Request(base + path, headers={'User-Agent': 'mrwashburnmusic-site pull_live'})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.read()
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise


def size(base, path):
    """The length of a file on the live site, from a HEAD request, or None."""
    req = urllib.request.Request(base + path, method='HEAD', headers={'User-Agent': 'mrwashburnmusic-site pull_live'})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            n = r.headers.get('Content-Length')
            return int(n) if n and n.isdigit() else None
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise


def keep_new_places(data):
    """A place added in the repo (NEW_PLACES in home/clean.js) that the live homepage hasn't been
    published with yet stays in home/home.json, where the homepage and the studio take it from."""
    clean = open(os.path.join(ROOT, 'home', 'clean.js'), encoding='utf-8').read()
    m = re.search(r"export const NEW_PLACES = \[([^\]]*)\]", clean)
    ids = re.findall(r"'([\w-]+)'", m.group(1)) if m else []
    try:
        repo = json.load(open(os.path.join(ROOT, 'home', 'home.json'), encoding='utf-8'))
    except (OSError, ValueError):
        return
    for pid in ids:
        place = next((p for p in repo.get('places', []) if p.get('id') == pid), None)
        if not place or any(p.get('id') == pid for p in data.get('places', [])):
            continue
        data.setdefault('places', []).append(place)
        for side in ('kids', 'grownups'):
            have = repo.get(side, {}).get('places', [])
            mine = data.get(side, {}).get('places')
            if pid in have and isinstance(mine, list) and pid not in mine:
                mine.insert(min(have.index(pid), len(mine)), pid)
        print(f'home: kept {pid}, not published yet')


def keep_new_games(data):
    """A game (or an option of one) added in the repo that the live options haven't been published
    with yet keeps the repo's in games/options.json, which has every game (games/options.js)."""
    try:
        repo = json.load(open(os.path.join(ROOT, 'games', 'options.json'), encoding='utf-8'))
    except (OSError, ValueError):
        return data
    for gid, options in repo.items():
        if gid not in data:
            print(f'game options: kept {gid}, not published yet')
        mine = data.setdefault(gid, {})
        for key, value in options.items():
            if isinstance(value, dict) and isinstance(mine.get(key), dict):
                mine[key] = {**value, **mine[key]}
            else:
                mine.setdefault(key, value)
    return {gid: data[gid] for gid in [*repo, *(g for g in data if g not in repo)]}


def pull_tool(base, name, tool):
    """Grooves, the game workshop's options and the shop, each checked by its own tool."""
    data = get(base, f'/api/live/{name}.json')
    if not data:
        print(f'{name}: none published')
        return
    with tempfile.NamedTemporaryFile('wb', suffix='.json', delete=False) as f:
        f.write(data)
    try:
        subprocess.run([sys.executable, os.path.join(ROOT, 'tools', tool), f.name], check=True)
    finally:
        os.unlink(f.name)


def pull_radio(base):
    radio = get(base, '/api/live/radio.json')
    if radio:
        with open(os.path.join(ROOT, 'radio', 'stations.json'), 'w', encoding='utf-8', newline='\n') as f:
            json.dump(json.loads(radio), f, indent=1, ensure_ascii=False)
            f.write('\n')
        print('radio: radio/stations.json')
    else:
        print('radio: none published')


def pull_game_options(base):
    options = get(base, '/api/live/game-options.json')
    if options:
        options = keep_new_games(json.loads(options))
        with open(os.path.join(ROOT, 'games', 'options.json'), 'w', encoding='utf-8', newline='\n') as f:
            json.dump(options, f, indent=1, ensure_ascii=False)
            f.write('\n')
        print('game options: games/options.json')
    else:
        print('game options: none published')


def pull_tunes(base):
    tunes = get(base, '/api/live/tunes.json')
    if tunes:
        with open(os.path.join(ROOT, 'games', 'name-that-tune', 'tunes.json'), 'w', encoding='utf-8', newline='\n') as f:
            json.dump(json.loads(tunes), f, indent=1, ensure_ascii=False)
            f.write('\n')
        print('name that tune: games/name-that-tune/tunes.json')
    else:
        print('name that tune: none published')


def pull_donate(base):
    donate = get(base, '/api/live/donate.json')
    if donate:
        with open(os.path.join(ROOT, 'donate', 'donate.json'), 'w', encoding='utf-8', newline='\n') as f:
            json.dump(json.loads(donate), f, indent=1, ensure_ascii=False)
            f.write('\n')
        print('donation station: donate/donate.json')
    else:
        print('donation station: none published')


def pull_videos(base):
    videos = get(base, '/api/live/videos.json')
    if videos:
        with open(os.path.join(ROOT, 'videos', 'videos.json'), 'w', encoding='utf-8', newline='\n') as f:
            json.dump(json.loads(videos), f, indent=1, ensure_ascii=False)
            f.write('\n')
        print('videos: videos/videos.json')
    else:
        print('videos: none published')


def pull_library(base):
    library = get(base, '/api/live/library.json')
    if library:
        data = json.loads(library)
        audio = os.path.join(ROOT, 'library', 'audio')
        for t in data.get('tracks', []):
            if not LIB_AUDIO.match(t.get('file', '')):
                continue
            name = t['id'] + '.mp3'
            path = os.path.join(audio, name)
            # Saved on an earlier night: the live library keeps pointing at the upload, so the
            # same recording comes round again. Its size says whether it is the one saved.
            if os.path.exists(path) and os.path.getsize(path) == size(base, t['file']):
                t['file'] = name
                continue
            mp3 = get(base, t['file'])
            if mp3 is None:
                raise SystemExit(f'Missing {t["file"]}')
            with open(path, 'wb') as f:
                f.write(mp3)
            t['file'] = name
            print(f'library: new recording library/audio/{name}')
        # New recordings wait in new.json until they're published; their audio stays till then.
        new_path = os.path.join(ROOT, 'library', 'new.json')
        with open(new_path, encoding='utf-8') as f:
            new = json.load(f)
        published = {t['id'] for t in data.get('tracks', [])}
        # Ones Kyle removed from New go too; the list of them is only for this.
        passed = set(data.pop('passed', []))
        waiting = [t for t in new['tracks'] if t['id'] not in published | passed]
        if len(waiting) != len(new['tracks']):
            with open(new_path, 'w', encoding='utf-8', newline='\n') as f:
                json.dump({'tracks': waiting}, f, indent=1, ensure_ascii=False)
                f.write('\n')
            print('library: library/new.json')
        for t in new['tracks']:
            moves = os.path.join(ROOT, 'library', 'moves', t['id'] + '.json')
            if t['id'] in passed - published and os.path.exists(moves):
                os.remove(moves)
                print(f'library: removed library/moves/{t["id"]}.json')
        playing = {t['file'] for t in data.get('tracks', []) + waiting}
        for name in sorted(os.listdir(audio)):
            if name.endswith('.mp3') and name not in playing:
                os.remove(os.path.join(audio, name))
                print(f'library: removed library/audio/{name}')
        with open(os.path.join(ROOT, 'library', 'library.json'), 'w', encoding='utf-8', newline='\n') as f:
            json.dump(data, f, indent=1, ensure_ascii=False)
            f.write('\n')
        print('library: library/library.json')
    else:
        print('library: none published')


def pull_oldtime(base):
    oldtime = get(base, '/api/live/oldtime.json')
    if oldtime:
        data = json.loads(oldtime)
        folders = {'mp3': os.path.join(ROOT, 'oldtime', 'audio'), 'musicxml': os.path.join(ROOT, 'oldtime', 'scores')}
        used = set()

        def pull(file, stem):
            m = OT_FILE.match(file)
            if not m:
                used.add(file)
                return file
            name = f'{stem}-{m.group(1)[:8]}.{m.group(2)}'
            path = os.path.join(folders[m.group(2)], name)
            if not os.path.exists(path):
                body = get(base, file)
                if body is None:
                    raise SystemExit(f'Missing {file}')
                os.makedirs(folders[m.group(2)], exist_ok=True)
                with open(path, 'wb') as f:
                    f.write(body)
                print(f'oldtime: new file {os.path.relpath(path, ROOT)}')
            used.add(name)
            return name

        for t in data.get('tunes', []):
            for inst, file in list(t.get('stems', {}).items()):
                t['stems'][inst] = pull(file, f'{t["id"]}-{inst}')
            if t.get('score'):
                t['score'] = pull(t['score'], t['id'])
        for ext, folder in folders.items():
            for name in sorted(os.listdir(folder)) if os.path.isdir(folder) else []:
                if name.endswith('.' + ext) and name not in used:
                    os.remove(os.path.join(folder, name))
                    print(f'oldtime: removed {os.path.relpath(os.path.join(folder, name), ROOT)}')
        with open(os.path.join(ROOT, 'oldtime', 'oldtime.json'), 'w', encoding='utf-8', newline='\n') as f:
            json.dump(data, f, indent=1, ensure_ascii=False)
            f.write('\n')
        print('oldtime: oldtime/oldtime.json')
    else:
        print('oldtime: none published')


def pull_home(base):
    home = get(base, '/api/live/home.json')
    if home:
        data = json.loads(home)
        for old in ('posts', 'newsTitle'):   # the news, before it had a file of its own
            data.pop(old, None)
        # Photos added from the studio come into home/photos/ (and its list) under their ids.
        listed_path = os.path.join(ROOT, 'home', 'photos', 'photos.json')
        listed = json.load(open(listed_path))
        for photo in data.get('photos', []):
            m = PIC.match(photo.get('file', ''))
            if not m:
                continue
            name = m.group(1) + '.jpg'
            path = os.path.join(ROOT, 'home', 'photos', name)
            if not os.path.exists(path):
                pic = get(base, photo['file'])
                if pic is None:
                    raise SystemExit(f'Missing {photo["file"]}')
                with open(path, 'wb') as f:
                    f.write(pic)
            photo['file'] = name
            if name not in listed['files']:
                listed['files'].append(name)
        with open(listed_path, 'w') as f:
            json.dump(listed, f)
            f.write('\n')
        keep_new_places(data)
        with open(os.path.join(ROOT, 'home', 'home.json'), 'w', encoding='utf-8', newline='\n') as f:
            json.dump(data, f, indent=1, ensure_ascii=False)
            f.write('\n')
        print('home: home/home.json')
    else:
        print('home: none published')


def pull_courses(base):
    courses = get(base, '/api/live/courses.json')
    if courses:
        data = json.loads(courses)
        pics = os.path.join(ROOT, 'courses', 'pics')
        for step in (s for c in data['courses'] for t in c['tiles'] for s in t.get('steps', [])):
            m = PIC.match(step.get('pic', ''))
            if not m:
                continue
            path = os.path.join(pics, m.group(1) + '.jpg')
            if not os.path.exists(path):
                pic = get(base, step['pic'])
                if pic is None:
                    raise SystemExit(f'Missing {step["pic"]}')
                os.makedirs(pics, exist_ok=True)
                with open(path, 'wb') as f:
                    f.write(pic)
            step['pic'] = f'/courses/pics/{m.group(1)}.jpg'
        with open(os.path.join(ROOT, 'courses', 'courses.json'), 'w', encoding='utf-8', newline='\n') as f:
            json.dump(data, f, indent=1, ensure_ascii=False)
            f.write('\n')
        print('courses: courses/courses.json')
    else:
        print('courses: none published')


def pull_news(base):
    news = get(base, '/api/live/news.json')
    if news:
        data = json.loads(news)
        pics = os.path.join(ROOT, 'home', 'pics')
        for post in data.get('posts', []):
            m = PIC.match(post.get('pic', ''))
            if not m:
                continue
            path = os.path.join(pics, m.group(1) + '.jpg')
            if not os.path.exists(path):
                pic = get(base, post['pic'])
                if pic is None:
                    raise SystemExit(f'Missing {post["pic"]}')
                os.makedirs(pics, exist_ok=True)
                with open(path, 'wb') as f:
                    f.write(pic)
            post['pic'] = f'/home/pics/{m.group(1)}.jpg'
        with open(os.path.join(ROOT, 'home', 'news.json'), 'w', encoding='utf-8', newline='\n') as f:
            json.dump(data, f, indent=1, ensure_ascii=False)
            f.write('\n')
        print(f'news: home/news.json, {len(data.get("posts", []))} posts')
    else:
        print('news: none published')


def pull_museum(base):
    museum = get(base, '/api/live/museum.json')
    if museum:
        data = json.loads(museum)
        pics = os.path.join(ROOT, 'museum', 'pics')
        for ex in data.get('exhibits', {}).values():
            m = PIC.match(ex.get('pic', ''))
            if not m:
                continue
            path = os.path.join(pics, m.group(1) + '.jpg')
            if not os.path.exists(path):
                pic = get(base, ex['pic'])
                if pic is None:
                    raise SystemExit(f'Missing {ex["pic"]}')
                os.makedirs(pics, exist_ok=True)
                with open(path, 'wb') as f:
                    f.write(pic)
            ex['pic'] = f'/museum/pics/{m.group(1)}.jpg'
        with open(os.path.join(ROOT, 'museum', 'museum.json'), 'w', encoding='utf-8', newline='\n') as f:
            json.dump(data, f, indent=1, ensure_ascii=False)
            f.write('\n')
        print('museum: museum/museum.json')
    else:
        print('museum: none published')


def pull_help(base):
    help_ = get(base, '/api/live/help.json')
    if help_:
        data = json.loads(help_)
        pics = os.path.join(ROOT, 'help', 'pics')
        for g in data.get('guides', []):
            for part in g.get('parts', []):
                m = PIC.match(part.get('pic', ''))
                if not m:
                    continue
                path = os.path.join(pics, m.group(1) + '.jpg')
                if not os.path.exists(path):
                    pic = get(base, part['pic'])
                    if pic is None:
                        raise SystemExit(f'Missing {part["pic"]}')
                    os.makedirs(pics, exist_ok=True)
                    with open(path, 'wb') as f:
                        f.write(pic)
                part['pic'] = f'/help/pics/{m.group(1)}.jpg'
        with open(os.path.join(ROOT, 'help', 'help.json'), 'w', encoding='utf-8', newline='\n') as f:
            json.dump(data, f, indent=1, ensure_ascii=False)
            f.write('\n')
        print('help: help/help.json')
    else:
        print('help: none published')


def pull_fame(base):
    fame = get(base, '/api/live/fame.json')
    if fame:
        data = json.loads(fame)
        pics = os.path.join(ROOT, 'hall-of-fame', 'pics')
        for c in data.get('classes', []):
            for p in c.get('inductees', []):
                m = PIC.match(p.get('pic', ''))
                if not m:
                    continue
                path = os.path.join(pics, m.group(1) + '.jpg')
                if not os.path.exists(path):
                    pic = get(base, p['pic'])
                    if pic is None:
                        raise SystemExit(f'Missing {p["pic"]}')
                    os.makedirs(pics, exist_ok=True)
                    with open(path, 'wb') as f:
                        f.write(pic)
                p['pic'] = f'/hall-of-fame/pics/{m.group(1)}.jpg'
        with open(os.path.join(ROOT, 'hall-of-fame', 'fame.json'), 'w', encoding='utf-8', newline='\n') as f:
            json.dump(data, f, indent=1, ensure_ascii=False)
            f.write('\n')
        print('hall of fame: hall-of-fame/fame.json')
    else:
        print('hall of fame: none published')


def pull_units(base):
    units = get(base, '/api/live/units.json')
    if units:
        data = json.loads(units)
        with open(os.path.join(ROOT, 'assets', 'patterns', 'units.json'), 'w') as f:
            json.dump({'units': data['units']}, f, indent=1, ensure_ascii=False)
            f.write('\n')
        print(f'{len(data["units"])} units')
    else:
        print('units: none published')


def pull_voices(base):
    index_path = os.path.join(SOUNDS, 'index.json')
    index = json.load(open(index_path))
    for voice in VOICES:
        spec = get(base, f'/api/live/voice/{voice}.json')
        if not spec:
            print(f'{voice}: no takes published')
            continue
        spec = json.loads(spec)
        folder = os.path.join(SOUNDS, 'voice', voice)
        fresh = folder + '.new'
        shutil.rmtree(fresh, ignore_errors=True)
        os.makedirs(fresh)
        count = 0
        for group in ('patterns', 'cues'):
            for options in spec.get(group, {}).values():
                for o in options:
                    m = FILE.match(o['file'])
                    if not m or m.group(1) != voice:
                        raise SystemExit(f'Unexpected file {o["file"]}')
                    data = get(base, o['file'])
                    if data is None:
                        raise SystemExit(f'Missing {o["file"]}')
                    with open(os.path.join(fresh, m.group(2) + '.mp3'), 'wb') as f:
                        f.write(data)
                    o['file'] = f'voice/{voice}/{m.group(2)}.mp3'
                    count += 1
        shutil.rmtree(folder, ignore_errors=True)
        os.rename(fresh, folder)
        index.setdefault('voices', {})[voice] = {
            'label': spec.get('label', voice),
            'patterns': dict(sorted(spec.get('patterns', {}).items())),
            'cues': dict(sorted(spec.get('cues', {}).items())),
        }
        print(f'{voice}: {len(spec.get("patterns", {}))} patterns, {count} takes')
    with open(index_path, 'w') as f:
        json.dump(index, f, indent=1)
        f.write('\n')


# Each part is backed up on its own: one that fails (a file missing on the site, a network
# error) is named at the end, and the others are still written, for the nightly job to commit.
PARTS = [
    ('grooves', lambda base: pull_tool(base, 'grooves', 'add_grooves.py')),
    ('games', lambda base: pull_tool(base, 'games', 'add_games.py')),
    ('shop', lambda base: pull_tool(base, 'shop', 'add_shop.py')),
    ('radio', pull_radio),
    ('game options', pull_game_options),
    ('name that tune', pull_tunes),
    ('donation station', pull_donate),
    ('videos', pull_videos),
    ('library', pull_library),
    ('oldtime', pull_oldtime),
    ('home', pull_home),
    ('courses', pull_courses),
    ('news', pull_news),
    ('museum', pull_museum),
    ('help', pull_help),
    ('hall of fame', pull_fame),
    ('units', pull_units),
    ('voice takes', pull_voices),
]


def main():
    base = (sys.argv[1] if len(sys.argv) > 1 else 'https://mrwashburnmusic.com').rstrip('/')
    failed = []
    for name, part in PARTS:
        try:
            part(base)
        except (Exception, SystemExit) as e:
            failed.append(name)
            print(f'{name}: NOT backed up: {e}', file=sys.stderr)
    if failed:
        raise SystemExit('Not backed up: ' + ', '.join(failed))



if __name__ == '__main__':
    main()
