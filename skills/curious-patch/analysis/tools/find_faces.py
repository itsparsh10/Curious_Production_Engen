"""Find character close-ups in competitor frames with OpenCV.

Roblox-style faces are flat, square, skin-coloured blocks with a dark outline. For every frame this script
builds an HSV skin mask, keeps blobs that are roughly square and solid, and scores the frame by the largest
face. It writes the best close-up crops per video plus a contact sheet, so the cast can be read off quickly.

  kit/.venv/bin/python skills/curious-patch/analysis/tools/find_faces.py .work/frames .work/faces
"""
import sys, os, glob, json
import cv2
import numpy as np

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)

# skin bands (OpenCV HSV: H 0-180). light peach, tan and brown faces.
BANDS = [((3, 35, 150), (22, 140, 255)), ((5, 60, 90), (20, 190, 200))]


def faces(img):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    m = np.zeros(hsv.shape[:2], np.uint8)
    for lo, hi in BANDS:
        m |= cv2.inRange(hsv, np.array(lo), np.array(hi))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    out = []
    H, W = m.shape
    for i in range(1, n):
        x, y, w, h, a = st[i]
        if a < 900 or w < 30 or h < 30:
            continue
        ar = w / h
        fill = a / (w * h)
        if not (0.75 < ar < 1.5) or fill < 0.55:
            continue
        # a face has dark features (eyes / mouth) inside its box
        roi = cv2.cvtColor(img[y:y + h, x:x + w], cv2.COLOR_BGR2GRAY)
        dark = (roi < 70).mean()
        if dark < 0.01:
            continue
        out.append((int(a), int(x), int(y), int(w), int(h)))
    return sorted(out, reverse=True)


index = {}
for vid in sorted(glob.glob(os.path.join(SRC, 'v*'))):
    name = os.path.basename(vid)
    rows = []
    for f in sorted(glob.glob(os.path.join(vid, '*.jpg'))):
        img = cv2.imread(f)
        fs = faces(img)
        if fs:
            rows.append((fs[0][0], f, fs))
    rows.sort(reverse=True)
    picked, seen = [], []
    for a, f, fs in rows:
        k = int(os.path.basename(f)[2:5])
        if any(abs(k - s) < 4 for s in seen):  # spread picks across the video
            continue
        seen.append(k)
        picked.append((f, fs))
        if len(picked) == 12:
            break
    crops = []
    for f, fs in picked:
        img = cv2.imread(f)
        a, x, y, w, h = fs[0]
        # face + body: extend down 2.6 face heights, sideways 0.9 face widths
        x0, x1 = max(0, x - int(.9 * w)), min(img.shape[1], x + w + int(.9 * w))
        y0, y1 = max(0, y - int(.6 * h)), min(img.shape[0], y + h + int(2.6 * h))
        c = cv2.resize(img[y0:y1, x0:x1], (300, 400))
        cv2.putText(c, os.path.basename(f), (6, 20), cv2.FONT_HERSHEY_SIMPLEX, .55, (255, 255, 255), 2)
        crops.append(c)
    index[name] = [os.path.basename(f) for f, _ in picked]
    if crops:
        while len(crops) % 6:
            crops.append(np.zeros_like(crops[0]))
        sheet = np.vstack([np.hstack(crops[i:i + 6]) for i in range(0, len(crops), 6)])
        cv2.imwrite(os.path.join(OUT, name + '_faces.jpg'), sheet, [cv2.IMWRITE_JPEG_QUALITY, 85])
    print(name, len(rows), 'frames with faces; picked', index[name])
json.dump(index, open(os.path.join(OUT, 'picks.json'), 'w'), indent=1)
