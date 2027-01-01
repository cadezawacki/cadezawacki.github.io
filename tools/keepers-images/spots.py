"""The painted rooms with a grid on them, to read off where things are, or with their spots marked.

    python3 tools/keepers-images/spots.py grid  <story> <room> [room ...] -o out.png    lines every 10 percent
    python3 tools/keepers-images/spots.py marks <story> <room> [room ...] -o out.png    the spots of spots/<story>.json

A room can be one of its changed pictures (stalls-show) or a thing from close to (closeups/model).

Two rooms side by side in a picture at most; more go on more pictures (out.png, out-2.png ...).
"""
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.join(HERE, "..", "..", "txt", "widgets", "keepers", "img")
W, H = 900, 600
INKS = ["#ffd84a", "#7fe3ff", "#ff9d8a", "#a8ff9a", "#e2b0ff", "#ffffff"]


def font(size):
    for name in ("DejaVuSans-Bold.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default()


def label(d, x, y, text, ink, size=13):
    f = font(size)
    box = d.textbbox((x, y), text, font=f)
    d.rectangle((box[0] - 2, box[1] - 1, box[2] + 2, box[3] + 1), fill=(0, 0, 0, 190))
    d.text((x, y), text, font=f, fill=ink)


def painting(story, room):
    """The file of a picture, also of one that is borrowed from another story (img/index.json knows)."""
    key = story + "/" + ("" if "/" in room else "scenes/") + room
    with open(os.path.join(IMG, "index.json"), encoding="utf-8") as f:
        got = json.load(f)["files"].get(key)
    return os.path.join(IMG, *(got.split("?")[0] if got else key + ".webp").split("/"))


def picture(story, room, marks):
    im = Image.open(painting(story, room)).convert("RGB").resize((W, H), Image.LANCZOS)
    d = ImageDraw.Draw(im, "RGBA")
    if marks is None:
        for i in range(1, 20):
            big = i % 2 == 0
            ink = (255, 255, 255, 150 if big else 55)
            d.line((W * i / 20, 0, W * i / 20, H), fill=ink, width=1)
            d.line((0, H * i / 20, W, H * i / 20), fill=ink, width=1)
        for i in range(1, 10):
            for y in (2, H - 18):
                label(d, W * i / 10 - 9, y, str(i * 10), "#ffd84a")
            for x in (2, W - 22):
                label(d, x, H * i / 10 - 8, str(i * 10), "#ffd84a")
    else:
        for i, (thing, q) in enumerate(sorted(marks.get("things", {}).items(), key=lambda t: -t[1][2] * t[1][3])):
            ink = INKS[i % len(INKS)]
            x, y, w, h = q[0] * W / 100, q[1] * H / 100, q[2] * W / 100, q[3] * H / 100
            d.rectangle((x, y, x + w, y + h), outline=ink, width=2)
            label(d, x + 3, y + 3, thing.replace("w_" + room + "_", ""), ink, 12)
        for way, q in marks.get("ways", {}).items():
            x, y = q[0] * W / 100, q[1] * H / 100
            d.ellipse((x - 13, y - 13, x + 13, y + 13), fill=(20, 32, 29, 220), outline="#74d1b6", width=2)
            label(d, x - 8, y - 8, way.upper(), "#74d1b6", 12)
    label(d, 6, 22, story + " / " + room, "#ffffff", 14)
    return im


def main():
    a = sys.argv[1:]
    out = "spots.png"
    if "-o" in a:
        i = a.index("-o")
        out = a[i + 1]
        del a[i:i + 2]
    if len(a) < 3 or a[0] not in ("grid", "marks"):
        sys.exit(__doc__)
    spots = {}
    if a[0] == "marks":
        with open(os.path.join(HERE, "spots", a[1] + ".json"), encoding="utf-8") as f:
            spots = json.load(f)
        for r, q in list(spots.items()):   # "like": that picture's spots, with what is different (as in spots.js)
            if "like" in q:
                of = spots[q["like"]]
                spots[r] = {k: {t: v for t, v in {**of.get(k, {}), **q.get(k, {})}.items() if v is not None} for k in ("things", "ways")}
        for r in a[2:]:
            spots.setdefault(r, spots.get(r.split("-")[0], {}))
    rooms, n = a[2:], 0
    while rooms:
        two, rooms, n = rooms[:2], rooms[2:], n + 1
        sheet = Image.new("RGB", (W * len(two) + 8 * (len(two) - 1), H), "#ffffff")
        for i, r in enumerate(two):
            sheet.paste(picture(a[1], r, None if a[0] == "grid" else spots.get(r, {})), (i * (W + 8), 0))
        path = out if n == 1 else os.path.splitext(out)[0] + "-" + str(n) + ".png"
        sheet.save(path)
        print(path)


if __name__ == "__main__":
    main()
