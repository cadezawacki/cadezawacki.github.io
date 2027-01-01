#!/usr/bin/env python3
"""Put pictures made for the Keepers stories into the game.

    python3 tools/keepers-images/build.py <folder or file> [...]
    python3 tools/keepers-images/build.py --index      (only rewrite the list)

Each file is matched to a name in IMAGES.txt, AVATARS.txt, WORLD.txt, SCENES.txt, FIXTURES.txt, MOMENTS.txt or STATES.txt, by its path
(ambry/people/ida.png) or, when that is the only name it can be, by its file
name alone (ida-graphic.png). A thing may also come in other views or states, named
for the thing and what it shows: <name>_single (one of a group), _single_<part> (one part of
it: _single_ticket), _inside, _back, _free or _upright (off its hook or out of its stand),
_open (or _open_<which>), _closed, _empty, _partial, _full, _lit (or _on), _unlit or _off, _spent, _folded, _unfolded,
_collapsed, _extended, _capped, _stretched, _unwrapped, _uncoiled, _unwound, _unrolled, _uncovered, _untied, _tilted
(scales with something on them), _spinning, _erased, _bare, _inked, _blank and _completed (a puzzle on it
not begun, and done), _inside_<part> and <part>_back, _half (half eaten),
_crumpled, _removed (what is left where it was taken from), _off_hook and _cup_empty; the
game shows each when it fits. It is cropped to its shape, scaled to the size
the game shows it at, and saved as WebP under txt/widgets/keepers/img/, and
img/index.json is rewritten to list every picture there. The game uses a
picture wherever the list has one and draws the rest as before. A thing that came
only in other views stands in one of them (STAND: whole, shut, on its own, folded …):
the list names that view's file for the thing itself too. And a story that goes back to
another one's places may borrow its pictures (BORROWED.txt): the list names the same file
for both, until the story has a picture of its own.

Needs Pillow (with WebP).
"""
import hashlib
import io
import json
import os
import re
import sys
from concurrent.futures import ProcessPoolExecutor

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(ROOT, 'txt', 'widgets', 'keepers', 'img')
LISTS = [os.path.join(HERE, 'IMAGES.txt'), os.path.join(HERE, 'AVATARS.txt'), os.path.join(HERE, 'WORLD.txt'), os.path.join(HERE, 'SCENES.txt'), os.path.join(HERE, 'FIXTURES.txt'), os.path.join(HERE, 'MOMENTS.txt'), os.path.join(HERE, 'STATES.txt')]
NAME = re.compile(r'^([a-z]+/(?:[a-z]+/)?[a-z0-9_-]+)\.png — ', re.M)
# a room picture's variant, and when the game shows it: scenes/<room>-night.png — when: time:night — …
# (a close-up and a thing have them too, and may have a condition of their own: a thing's is in STATES.txt)
WHEN = re.compile(r'^([a-z]+/(?:scenes|closeups|things)/[a-z0-9_-]+)\.png — when: ([^—\n]+?) — ', re.M)
WHILE = re.compile(r'^([a-z]+/things/[a-z0-9_]+) while (\S[^\n]*)$', re.M)
INPUT = ('.png', '.jpg', '.jpeg', '.webp')
# another view of a listed thing, or the thing in another state: <name>_<variant>
VARIANT = re.compile(r'^(?:single(?:_[a-z]+)*|inside(?:_[a-z]+)*|[a-z]+_back|back|free|upright|open(?:_[a-z]+)?|closed|empty|partial|full|lit|on|unlit|off|spent|folded|unfolded|collapsed|extended|capped|stretched|unwrapped|uncoiled|unwound|unrolled|uncovered|untied|tilted|spinning|erased|bare|inked|blank|completed|half|crumpled|removed|off_hook|cup_empty|without_[a-z]+)$')
# files that came under another name than the game's
RENAMED = {
    'aurelia/things/w_a_director_paperweight_letters': 'aurelia/things/w_a_director_paperweight_single_letters',
    'linden/things/w_concourse_chocolate_wrapped': 'linden/things/w_concourse_chocolate_full',
    'linden/things/w_parlor_tea_things_jam_inside': 'linden/things/w_parlor_tea_things_inside_jam',
    'numbers/things/w_cottage_pipe_cleaners_bundle': 'numbers/things/w_cottage_pipe_cleaners_single_bundle',
}

# the size each kind is kept at: about twice the largest the game shows it
SIZE = {
    'cover': (384, 384),        # the library's round cards, up to 60 px
    'people': (480, 480),       # the board's pinned photographs and the image editor, up to 240 px
    'avatars': (320, 320),      # the chat and the suspects, 22 to 72 px (and in place of a missing painted one)
    'things': (480, 480),       # the bag at 40 to 56 px, the image editor at 240 px
    'pictures': (960, 720),     # the photographs and postcards, the width of the chat
    'scenes': (960, 640),       # the rooms, in the map's room card, up to 480 px wide
    'moments': (960, 640),      # a chapter's opening and an ending, the width of the story
    'closeups': (1200, 800),    # a thing to lean in to, as big as the stage
}
QUALITY = 82


def names():
    out = []
    for p in LISTS:
        with open(p, encoding='utf-8') as f:
            out += NAME.findall(f.read())
    if len(out) != len(set(out)):
        sys.exit('a name is listed twice in the lists')
    return out


def whens():
    out = {}
    for p in LISTS:
        with open(p, encoding='utf-8') as f:
            t = f.read()
        for k, c in WHEN.findall(t) + WHILE.findall(t):
            out[k] = c.strip()
    return out


LENT = re.compile(r'^([a-z]+/(?:[a-z]+/)?[a-z0-9_-]+) = ([a-z]+/(?:[a-z]+/)?[a-z0-9_-]+)(?: when (\S[^\n]*))?$')


def borrowed():
    """what a story shows of another's: { its name: (the other's name, the condition) }, in the list's order"""
    out = {}
    with open(os.path.join(HERE, 'BORROWED.txt'), encoding='utf-8') as f:
        for n, l in enumerate(f, 1):
            l = l.strip()
            if not l or l[0] == '#':
                continue
            m = LENT.match(l)
            if not m or m.group(1) in out:
                sys.exit('BORROWED.txt, line %d: %s' % (n, 'a name borrows twice' if m else 'is not "name = name [when condition]"'))
            out[m.group(1)] = (m.group(2), (m.group(3) or '').strip())
    return out


def sketches():
    with open(os.path.join(HERE, 'SKETCH.txt'), encoding='utf-8') as f:
        return [l.strip() for l in f if l.strip() and l[0] != '#']


def listed(key, keys):
    """the listed name key is, or is a variant of; else None"""
    if key in keys:
        return key
    head = key
    while '_' in head.rsplit('/', 1)[-1]:
        head, _ = head.rsplit('_', 1)
        if head in keys and VARIANT.match(key[len(head) + 1:]) and kind(head) in ('things', 'pictures'):
            return head
    return None


def kind(key):
    parts = key.split('/')
    return 'cover' if len(parts) == 2 and parts[1] == 'cover' else parts[1]


def match(rel, keys, views=True):
    """rel: the file's path under the folder given, lower case, without its extension"""
    rel = rel.replace(os.sep, '/').lower()
    rel = next((RENAMED[k] for k in RENAMED if rel == k or rel.endswith('/' + k)), rel)
    by_path = [k for k in keys if rel == k or rel.endswith('/' + k)]
    if by_path:
        return by_path[0], None
    base = rel.rsplit('/', 1)[-1]
    by_name = [k for k in keys if k.rsplit('/', 1)[-1] == base]
    if len(by_name) == 1:
        return by_name[0], None
    if len(by_name) > 1:
        return None, 'could be any of ' + ', '.join(by_name) + ' (keep it in its folder, e.g. ' + by_name[0] + '.png)'
    # another view of a listed thing: the same, with _<variant> after its name
    head = rel
    while views and '_' in head.rsplit('/', 1)[-1]:
        head, _ = head.rsplit('_', 1)
        v = rel[len(head) + 1:]
        if not VARIANT.match(v):
            continue
        k, why = match(head, keys, False)
        if k and kind(k) in ('things', 'pictures'):
            return k + '_' + v, None
    return None, 'is not a name in the lists'


def fit(im, w, h):
    """crop to w:h around the middle, then scale to w × h"""
    sw, sh = im.size
    if sw * h > sh * w:
        nw = round(sh * w / h)
        im = im.crop(((sw - nw) // 2, 0, (sw - nw) // 2 + nw, sh))
    elif sw * h < sh * w:
        nh = round(sw * h / w)
        im = im.crop((0, (sh - nh) // 2, sw, (sh - nh) // 2 + nh))
    return im.resize((w, h), Image.LANCZOS) if im.size != (w, h) else im


def snug(im, pad=0.06):
    """a thing on a see-through background: the square around what is drawn, with a little room,
    so that it fills the bag's small tiles"""
    box = im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
    if not box:
        return im
    x0, y0, x1, y1 = box
    side = max(x1 - x0, y1 - y0)
    side = min(max(im.size), round(side * (1 + 2 * pad)))
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    out = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    out.paste(im.crop((round(cx - side / 2), round(cy - side / 2), round(cx - side / 2) + side, round(cy - side / 2) + side)), (0, 0))
    return out


def convert(src, key):
    im = Image.open(src)
    im.load()
    k = kind(key)
    w, h = SIZE[k]
    if k == 'things':
        im = snug(im.convert('RGBA'))   # things keep their see-through background, without the empty margin
    else:
        if im.mode in ('RGBA', 'LA', 'P'):
            im = im.convert('RGBA')
            flat = Image.new('RGBA', im.size, (244, 239, 230, 255))
            flat.alpha_composite(im)
            im = flat
        im = im.convert('RGB')
    im = fit(im, w, h)
    buf = io.BytesIO()
    im.save(buf, 'WEBP', quality=QUALITY, method=5)   # (6 takes some fifty times as long over a cut-out, to save one or two percent)
    dst = os.path.join(OUT, key + '.webp')
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    with open(dst, 'wb') as f:
        f.write(buf.getvalue())
    return dst, len(buf.getvalue())


# the view a thing with no picture of its own is shown in, best first: as it usually is (whole,
# shut, on its own, folded, capped), else opened out, else part used, else one of the set (only
# for a set: one of a dish's or an ashtray's is what was in it, not the dish)
STAND = ['full', 'closed', 'free', 'folded', 'capped', 'upright', 'open', 'unfolded', 'partial', 'blank', 'single']
LABEL = re.compile(r'^([a-z]+/things/[a-z0-9_]+)\.png — ([^:\n]+):', re.M)


def plural(name):
    # a set ("acorns"), not what holds one ("dish of hairpins")
    w = name.strip().split()[-1] if name.strip() else ''
    return ' of ' not in name and w.endswith('s') and not w.endswith(('ss', 'us', 'is'))


def stand(files, keys):
    label = {}
    for path in LISTS:
        if os.path.exists(path):
            with open(path, encoding='utf-8') as f:
                label.update(dict(LABEL.findall(f.read())))
    out = {}
    for k in sorted(keys):
        if k in files or '/things/' not in k:
            continue
        ok = [v for v in STAND if v != 'single' or plural(label.get(k, ''))]
        v = next((v for v in ok if k + '_' + v in files), None)
        if v:
            out[k] = k + '_' + v
    return out


def index(keys):
    files, sizes, stray = {}, {}, []
    for d, _, fs in os.walk(OUT):
        for fn in fs:
            if fn == 'index.json' or not fn.endswith('.webp'):
                continue
            rel = os.path.relpath(os.path.join(d, fn), OUT).replace(os.sep, '/')
            key = rel[:-5]
            if not listed(key, keys):
                stray.append(rel)
                continue
            with open(os.path.join(d, fn), 'rb') as f:
                body = f.read()
            files[key] = rel + '?' + hashlib.sha1(body).hexdigest()[:10]
            sizes[key] = len(body)
    # a thing with only other views: the list gives it one of theirs (the same file, so its
    # bytes are counted once, under the view)
    stood = stand(files, keys)
    for k, v in stood.items():
        files[k] = files[v]
    # what a story borrows, as long as it has none of its own (its bytes are counted for each
    # story that shows it, once: that is what fetching the story takes); what it borrows may still
    # be waiting on its own list, and then so does the borrower
    lent, weigh = borrowed(), {files[k]: n for k, n in sizes.items()}
    paid = {(k.split('/')[0], files[k]) for k in sizes}
    for k, (src, _) in lent.items():
        if src in lent or (src not in files and src not in keys):
            sys.exit('BORROWED.txt: %s is not a picture there is, or will be' % src)
        if k in files or src not in files:
            continue
        files[k] = files[src]
        if (k.split('/')[0], files[k]) not in paid:
            paid.add((k.split('/')[0], files[k]))
            sizes[k] = weigh[files[k]]
    os.makedirs(OUT, exist_ok=True)
    # bytes: what each file weighs, for the download sizes in the game's settings;
    # when: the condition under which a room's variant picture is shown, or a thing's picture is right
    out = {'files': dict(sorted(files.items())), 'bytes': dict(sorted(sizes.items()))}
    w = {k: c for k, c in whens().items() if k in files}
    w.update({k: c for k, (_, c) in lent.items() if c and k in files and k not in w})
    if w:
        # in the lists' order: when two variants' conditions both hold and have as many words,
        # the game shows the one listed first
        out['when'] = w
    # a changed room that has not been painted yet, while the room itself has: the room's own
    # painting stays, but for the ones in SKETCH.txt, which the game draws itself until then
    sketch = set(sketches())
    m = {k: c for k, c in whens().items() if k in sketch and k not in files and k.rsplit('-', 1)[0] in files}
    if m:
        out['miss'] = m
    with open(os.path.join(OUT, 'index.json'), 'w', encoding='utf-8') as f:
        json.dump(out, f, indent=1)
        f.write('\n')
    return files, stray


def work(job):
    try:
        return convert(*job), None
    except Exception as e:  # a file Pillow can't read
        return None, str(e)


def main(args):
    keys = names()
    todo = []
    for a in args:
        if a == '--index':
            continue
        if os.path.isdir(a):
            for d, _, fs in os.walk(a):
                for fn in sorted(fs):
                    if fn.lower().endswith(INPUT):
                        p = os.path.join(d, fn)
                        todo.append((p, os.path.splitext(os.path.relpath(p, a))[0]))
        elif os.path.isfile(a):
            # its whole path: the folders it is in tell one story's desk from another's
            todo.append((a, os.path.splitext(os.path.abspath(a))[0]))
        else:
            sys.exit(a + ': no such file or folder')
    done, skipped, seen, jobs = 0, [], {}, []
    for p, rel in sorted(todo):
        key, why = match(rel, keys)
        if not key:
            skipped.append(p + ' ' + why)
            continue
        if key in seen:
            skipped.append(p + ' is ' + key + ' again (already have ' + seen[key] + ')')
            continue
        seen[key] = p
        jobs.append((p, key))
    # one picture for each of the computer's cores at a time
    with ProcessPoolExecutor(max(1, min(len(jobs), os.cpu_count() or 1))) as pool:
        for (p, key), (got, why) in zip(jobs, pool.map(work, jobs)):
            if not got:
                skipped.append(p + ' could not be read: ' + why)
                continue
            done += 1
            print('%-48s %6.1f KB  %s' % (key, got[1] / 1024, os.path.relpath(p)), flush=True)
    files, stray = index(set(keys))
    lent = [k for k in borrowed() if k in files and not files[k].startswith(k + '.')]
    views = sum(1 for k in files if k not in keys and k not in lent)
    stood = sum(1 for k in files if k in keys and k not in lent and not files[k].startswith(k + '.'))
    print('%d added; the game now has %d of the %d pictures' % (done, len(files) - views - len(lent), len(keys)) + (', and %d other views of them' % views if views else '')
          + ('; %d of those stand in one of their views' % stood if stood else '') + ('; %d are borrowed' % len(lent) if lent else ''))
    for s in skipped:
        print('skipped: ' + s)
    for s in stray:
        print('not listed (left alone, not used): img/' + s)


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1:])
