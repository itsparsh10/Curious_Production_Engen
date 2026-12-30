"""Competitor -> Curious Patch mapping board.

Crops each competitor character straight out of the extracted video frames (OpenCV), puts it next to our
redesigned character (cast/out/solo/<id>.png) and writes cast/out/00_competitor_vs_ours.png.
Each card also shows the competitor's dominant outfit colour (k-means) next to ours, so the colour swap is visible.

  kit/.venv/bin/python skills/curious-patch/analysis/tools/map_board.py .work/frames skills/curious-patch/cast
"""
import sys, os
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

FR, CAST = sys.argv[1], sys.argv[2]
FONT = os.path.join(CAST, '..', 'engine', 'web', 'fonts')
H1 = ImageFont.truetype(os.path.join(FONT, 'LuckiestGuy.ttf'), 120)
H2 = ImageFont.truetype(os.path.join(FONT, 'LilitaOne.ttf'), 54)
H3 = ImageFont.truetype(os.path.join(FONT, 'LilitaOne.ttf'), 40)
B = ImageFont.truetype(os.path.join(FONT, 'Fredoka.ttf'), 30)
INK = (43, 26, 44)

# (our id, competitor label, frame, x, y, w, h, competitor outfit hex, our outfit hex)
PAIRS = [
    ('pip', 'Hero kid', 'v03/f_017.jpg', 140, 200, 460, 900, '#E5503E', '#2F6BFF'),
    ('mina', 'Little sister', 'v03/f_016.jpg', 120, 100, 480, 720, '#E489C3', '#FFC62E'),
    ('mom', 'Mom', 'v03/f_043.jpg', 100, 180, 520, 900, '#C09BD6', '#FF5E7E'),
    ('dad', 'Dad', 'v10/f_002.jpg', 30, 380, 340, 560, '#84C8D6', '#22C46E'),
    ('nana', 'Grandma', 'v03/f_093.jpg', 560, 450, 160, 320, '#C5738C', '#B794FF'),
    ('pops', 'Grandpa', 'v03/f_093.jpg', 0, 500, 175, 280, '#BF924A', '#14B8A6'),
    ('bean', 'Baby', 'v03/f_093.jpg', 350, 600, 150, 170, '#ABD1E6', '#3EE0B4'),
    ('button', 'Family dog', 'v03/f_093.jpg', 490, 630, 150, 140, '#DEB472', '#E8A15A'),
    ('leo', 'Best friend', 'v07/f_097.jpg', 0, 260, 720, 1000, '#4ACB5C', '#FF8A1F'),
    ('bloom', 'Teacher', 'v13/f_002.jpg', 80, 120, 640, 800, '#3EC39D', '#8B4DFF'),
    ('zoe', 'UnicornQueen7', 'v02/f_081.jpg', 170, 280, 470, 800, '#F49AC8', '#FF3DA5'),
    ('noob', 'Noob crowd', 'v09/f_019.jpg', 100, 240, 520, 800, '#3759C7', '#2F7BFF'),
    ('hollow', None, None, 0, 0, 0, 0, None, '#2E2B4A'),
]
NAMES = {'pip': 'Pip', 'mina': 'Mina', 'mom': 'Mom', 'dad': 'Dad', 'nana': 'Nana', 'pops': 'Pops', 'bean': 'Bean', 'button': 'Button',
         'leo': 'Leo', 'bloom': 'Ms. Bloom', 'zoe': 'Zoe', 'noob': 'Noob (kept)', 'hollow': 'h0llow'}


def hexrgb(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def rounded(im, r):
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, im.size[0] - 1, im.size[1] - 1], r, fill=255)
    out = Image.new('RGBA', im.size); out.paste(im, (0, 0), m); return out


CW, CH, COLS = 1500, 520, 2
rows = (len(PAIRS) + 1) // 2
W, H = CW * COLS + 120, 330 + rows * (CH + 40) + 80
board = Image.new('RGB', (W, H), (255, 246, 232))
d = ImageDraw.Draw(board)
for i in range(0, W, 80):  # soft diagonal stripes
    d.line([(i, 0), (i - 400, H)], fill=(255, 238, 220), width=30)
d.text((W // 2, 120), 'THEIR CAST  ->  OUR CAST', font=H1, fill=(255, 198, 46), anchor='mm', stroke_width=14, stroke_fill=INK)
d.text((W // 2, 230), 'Same archetype and role kids already love.  New face details, new hair, a different hero colour.', font=H3, fill=(90, 74, 94), anchor='mm')

for k, (oid, lab, f, x, y, w, h, theirs, ours) in enumerate(PAIRS):
    cx, cy = 60 + (k % COLS) * CW, 320 + (k // COLS) * (CH + 40)
    d.rounded_rectangle([cx, cy, cx + CW - 40, cy + CH], 40, fill=(255, 255, 255), outline=INK, width=6)
    # competitor crop
    box = (cx + 30, cy + 30, 420, CH - 60)
    if f:
        crop = cv2.cvtColor(cv2.imread(os.path.join(FR, f))[y:y + h, x:x + w], cv2.COLOR_BGR2RGB)
        im = Image.fromarray(crop); s = max(box[2] / w, box[3] / h); im = im.resize((int(w * s), int(h * s)), Image.LANCZOS)
        l, t = (im.size[0] - box[2]) // 2, 0; im = im.crop((l, t, l + box[2], t + box[3]))
        board.paste(rounded(im, 30), box[:2], rounded(im, 30))
        d.rounded_rectangle([box[0], box[1], box[0] + box[2], box[1] + box[3]], 30, outline=INK, width=5)
        d.rounded_rectangle([box[0] + 14, box[1] + 14, box[0] + 196, box[1] + 62], 24, fill=INK)
        d.text((box[0] + 105, box[1] + 38), 'THEIRS', font=B, fill=(255, 255, 255), anchor='mm')
    else:
        d.rounded_rectangle([box[0], box[1], box[0] + box[2], box[1] + box[3]], 30, fill=(240, 236, 248), outline=INK, width=5)
        d.text((box[0] + box[2] // 2, box[1] + box[3] // 2), 'NEW\nno match', font=H2, fill=(124, 100, 160), anchor='mm', align='center')
    # arrow
    ax = cx + 480; d.polygon([(ax, cy + CH // 2 - 26), (ax + 60, cy + CH // 2 - 26), (ax + 60, cy + CH // 2 - 52), (ax + 110, cy + CH // 2), (ax + 60, cy + CH // 2 + 52), (ax + 60, cy + CH // 2 + 26), (ax, cy + CH // 2 + 26)], fill=(255, 198, 46), outline=INK, width=5)
    # ours
    solo = Image.open(os.path.join(CAST, 'out', 'solo', oid + '.png')).convert('RGBA')
    bb = solo.getbbox(); solo = solo.crop(bb); s = (CH - 70) / solo.size[1]; solo = solo.resize((int(solo.size[0] * s), int(solo.size[1] * s)), Image.LANCZOS)
    ox = cx + 640 + (380 - solo.size[0]) // 2
    d.ellipse([cx + 640, cy + CH - 60, cx + 1020, cy + CH - 20], fill=(244, 228, 214))
    board.paste(solo, (ox, cy + 35), solo)
    # labels + colour swap
    tx = cx + 1060
    d.text((tx, cy + 70), NAMES[oid], font=H2, fill=INK)
    d.text((tx, cy + 135), ('was: ' + lab) if lab else 'new character', font=B, fill=(110, 94, 114))
    d.text((tx, cy + 210), 'outfit colour', font=B, fill=(110, 94, 114))
    if theirs:
        d.rounded_rectangle([tx, cy + 255, tx + 150, cy + 335], 18, fill=hexrgb(theirs), outline=INK, width=4)
        d.text((tx + 175, cy + 295), '>', font=H2, fill=INK, anchor='mm')
    d.rounded_rectangle([tx + 200, cy + 255, tx + 350, cy + 335], 18, fill=hexrgb(ours), outline=INK, width=4)
    if theirs: d.text((tx + 75, cy + 360), theirs, font=B, fill=(110, 94, 114), anchor='mm')
    d.text((tx + 275, cy + 360), ours, font=B, fill=(110, 94, 114), anchor='mm')

out = os.path.join(CAST, 'out', '00_competitor_vs_ours.png')
board.save(out, optimize=True)
print('wrote', out, board.size)
