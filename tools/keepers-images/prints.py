#!/usr/bin/env python3
"""The ten photographs of the model house in A Murder in Miniature, printed from the painting of the model.

    python3 tools/keepers-images/prints.py <folder with nutshell/closeups/model.png> <folder for the prints>

Each shows one little room of closeups/model.png in black and white, with a white edge, so that a photograph and the
model never tell two stories. Put the prints into the game with build.py. Needs Pillow.
"""
import json
import os
import sys

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
ROOMS = {'workshop': 'm_shop', 'passage': 'm_passage', 'landing': 'm_landing', 'blue': 'm_blue', 'hall': 'm_hall', 'dining': 'm_dining',
         'study': 'm_study', 'garden': 'm_garden', 'kitchen': 'm_kitchen', 'cellar': 'm_cellar'}
LEAN = [-3, 2, -2, 3, -2, 2, -3, 2, 3, -2]


def main(src, out):
    model = Image.open(os.path.join(src, 'nutshell', 'closeups', 'model.png')).convert('RGB')
    with open(os.path.join(HERE, 'spots', 'nutshell.json'), encoding='utf8') as f:
        spots = json.load(f)['closeups/model']['things']
    folder = os.path.join(out, 'nutshell', 'things')
    os.makedirs(folder, exist_ok=True)
    for n, (room, spot) in enumerate(ROOMS.items()):
        x, y, w, h = spots[spot]
        W, H = model.size
        part = model.crop((round(x * W / 100) + 3, round(y * H / 100) + 3, round((x + w) * W / 100) - 3, round((y + h) * H / 100) - 3))
        k = 840 / max(part.size)
        part = part.resize((round(part.width * k), round(part.height * k)), Image.LANCZOS)
        gray = ImageOps.autocontrast(ImageOps.grayscale(part), cutoff=(1, 1))
        gray = ImageEnhance.Contrast(gray).enhance(1.05).filter(ImageFilter.UnsharpMask(2, 60, 2))
        photo = ImageOps.colorize(gray, (24, 21, 20), (244, 238, 226), (128, 121, 112))      # the warm black of an old print
        edge = 34
        card = Image.new('RGBA', (photo.width + 2 * edge, photo.height + 2 * edge), (246, 242, 233, 255))
        card.paste(photo, (edge, edge))
        d = ImageDraw.Draw(card)
        d.rectangle((0, 0, card.width - 1, card.height - 1), outline=(172, 162, 146, 255), width=3)
        d.rectangle((edge - 1, edge - 1, edge + photo.width, edge + photo.height), outline=(120, 112, 100, 255), width=2)
        card = card.rotate(LEAN[n], Image.BICUBIC, expand=True)
        card.save(os.path.join(folder, 'ph_' + room + '.png'))
        print('ph_' + room, card.size)


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
