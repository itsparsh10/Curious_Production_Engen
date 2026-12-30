"""Scrape each competitor character's colour palette with k-means (OpenCV).

Each entry in SPEC is (label, frame, x, y, w, h) in native 720x1280 frame pixels. The script clusters the crop
into K colours, drops the outline/black and near-white clusters' tiny shares, and writes:
  <out>/palette.json     label -> [[hex, share], ...]
  <out>/palette.jpg      crop + swatch strip per character, with HSV numbers, for reading by eye

  kit/.venv/bin/python skills/curious-patch/analysis/tools/palette.py .work/frames skills/curious-patch/analysis/palette
"""
import sys, os, json
import cv2
import numpy as np

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
K = 7
# family photo (v03 f_093) holds nearly the whole cast in one frame; the rest are close-ups
SPEC = [
    ('hero (kid)',      'v03/f_017.jpg', 160, 240, 420, 1000),
    ('hero (red fit)',  'v02/f_004.jpg', 160, 300, 400, 700),
    ('mom',             'v03/f_043.jpg', 120, 200, 480, 900),
    ('mom (close)',     'v04/f_030.jpg', 0, 0, 720, 900),
    ('sister',          'v03/f_016.jpg', 120, 120, 480, 700),
    ('dad',             'v10/f_002.jpg', 60, 420, 330, 520),
    ('grandma',         'v03/f_093.jpg', 570, 470, 150, 290),
    ('grandpa',         'v03/f_093.jpg', 0, 520, 165, 240),
    ('best friend',     'v07/f_097.jpg', 0, 280, 720, 1000),
    ('teacher',         'v13/f_002.jpg', 120, 160, 600, 700),
    ('baby',            'v03/f_093.jpg', 355, 620, 140, 140),
    ('dog',             'v03/f_093.jpg', 500, 640, 130, 120),
]


def hexs(c):
    b, g, r = [int(v) for v in c]
    return '#%02X%02X%02X' % (r, g, b)


res, rows = {}, []
for label, f, x, y, w, h in SPEC:
    img = cv2.imread(os.path.join(SRC, f))
    crop = img[y:y + h, x:x + w]
    px = crop.reshape(-1, 3).astype(np.float32)
    crit = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 1.0)
    _, lab, cen = cv2.kmeans(px, K, None, crit, 3, cv2.KMEANS_PP_CENTERS)
    share = np.bincount(lab.ravel(), minlength=K) / len(lab)
    order = np.argsort(-share)
    pal = [(hexs(cen[i]), round(float(share[i]), 3), cen[i]) for i in order]
    res[label] = [[p[0], p[1]] for p in pal]
    # strip
    th = cv2.resize(crop, (int(260 * w / h), 260)) if h >= w else cv2.resize(crop, (260, int(260 * h / w)))
    canvas = np.full((280, 1500, 3), 255, np.uint8)
    canvas[10:10 + th.shape[0], 10:10 + th.shape[1]] = th
    cv2.putText(canvas, label, (300, 34), cv2.FONT_HERSHEY_SIMPLEX, .9, (40, 30, 30), 2)
    for j, (hx, s, c) in enumerate(pal):
        x0 = 300 + j * 170
        cv2.rectangle(canvas, (x0, 50), (x0 + 160, 200), [int(v) for v in c], -1)
        cv2.rectangle(canvas, (x0, 50), (x0 + 160, 200), (60, 50, 50), 2)
        hv = cv2.cvtColor(np.uint8([[c]]), cv2.COLOR_BGR2HSV)[0, 0]
        cv2.putText(canvas, hx, (x0 + 4, 226), cv2.FONT_HERSHEY_SIMPLEX, .6, (40, 30, 30), 2)
        cv2.putText(canvas, '%d%%  S%d V%d' % (s * 100, int(hv[1]) * 100 // 255, int(hv[2]) * 100 // 255), (x0 + 4, 252), cv2.FONT_HERSHEY_SIMPLEX, .5, (90, 80, 80), 1)
    rows.append(canvas)
    print(label, ' '.join('%s:%d%%' % (p[0], p[1] * 100) for p in pal))
cv2.imwrite(os.path.join(OUT, 'palette.jpg'), np.vstack(rows), [cv2.IMWRITE_JPEG_QUALITY, 88])
json.dump(res, open(os.path.join(OUT, 'palette.json'), 'w'), indent=1)
