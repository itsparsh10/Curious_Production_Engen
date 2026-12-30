#!/usr/bin/env python3
"""Framing + colour study: how big characters are, where they sit, and how colourful the frame is.

    framing.py <video> <shots.json> <out.json> [--max 300] [--debug dir]

For the middle frame of every shot it finds character eye pairs (dark eye blobs with a white
catchlight, side by side, similar size) and turns the eye spacing into a head width
(eyes sit at +-0.19 head widths, so spacing = 0.38 u). It records, per shot: the main character's
head width as a fraction of the frame width, eye height as a fraction of the frame height, eye x,
number of faces, and colour stats of the whole frame (mean saturation, mean value, Hasler-Susstrunk
colourfulness, share of strongly saturated pixels, number of distinct hue families).
"""
import json
import os
import subprocess
import sys

import cv2
import numpy as np


def frame_at(path, t, w):
    raw = subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-ss', f'{t:.3f}', '-i', path, '-frames:v', '1',
                          '-vf', f'scale={w}:-2', '-f', 'image2pipe', '-vcodec', 'png', '-'], capture_output=True).stdout
    return cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)


def eyes(img):
    h, w = img.shape[:2]
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    v = hsv[..., 2]
    dark = (v < 62).astype(np.uint8)
    k = max(2, int(w / 360))
    dark = cv2.morphologyEx(dark, cv2.MORPH_OPEN, np.ones((k, k), np.uint8))     # drop thin outlines
    white = (v > 225) & (hsv[..., 1] < 50)
    n, lab, st, cen = cv2.connectedComponentsWithStats(dark, 8)
    cand = []
    amin, amax = (w * h) * 1.5e-5, (w * h) * 0.03
    for i in range(1, n):
        x, y, bw, bh, a = st[i]
        if a < amin or a > amax or bw < 3:
            continue
        asp = bh / max(1, bw)
        if not (.75 <= asp <= 2.4):
            continue
        fill = a / (np.pi / 4 * bw * bh)
        if fill < .62:
            continue
        # a catchlight inside (solid eyes) or a white ring around (googly eyes)
        x0, y0, x1, y1 = max(0, x - bw // 2), max(0, y - bh // 2), min(w, x + bw + bw // 2), min(h, y + bh + bh // 2)
        wf = white[y0:y1, x0:x1].mean() if (y1 > y0 and x1 > x0) else 0
        inner = white[y:y + bh, x:x + bw].mean()
        if wf < .04 and inner < .02:
            continue
        cand.append((cen[i][0], cen[i][1], bw, bh, a))
    pairs = []
    for i in range(len(cand)):
        for j in range(i + 1, len(cand)):
            a, b = cand[i], cand[j]
            if b[0] < a[0]:
                a, b = b, a
            dx, dy = b[0] - a[0], abs(b[1] - a[1])
            sz = (a[2] + b[2]) / 2
            if not (1.7 * sz <= dx <= 6.5 * sz) or dy > .45 * max(a[3], b[3]):
                continue
            if max(a[4], b[4]) / max(1, min(a[4], b[4])) > 1.8:
                continue
            pairs.append({'x': (a[0] + b[0]) / 2 / w, 'y': (a[1] + b[1]) / 2 / h, 'head_w': dx / .38 / w, 'eye_w': sz / w})
    # keep non-overlapping pairs, biggest first
    pairs.sort(key=lambda p: -p['head_w'])
    keep = []
    for p in pairs:
        if p['head_w'] > 1.6:
            continue
        if all(abs(p['x'] - q['x']) > q['head_w'] * .5 or abs(p['y'] - q['y']) > q['head_w'] * .5 * w / h for q in keep):
            keep.append(p)
    return keep


def colour(img):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV).astype(np.float32)
    b, g, r = [img[..., i].astype(np.float32) for i in range(3)]
    rg, yb = r - g, .5 * (r + g) - b
    cf = float(np.sqrt(rg.std() ** 2 + yb.std() ** 2) + .3 * np.sqrt(rg.mean() ** 2 + yb.mean() ** 2))
    s, v = hsv[..., 1] / 255, hsv[..., 2] / 255
    strong = (s > .45) & (v > .45)
    hue = hsv[..., 0][strong]
    fam = 0
    if hue.size:
        hist = np.histogram(hue, bins=12, range=(0, 180))[0] / (img.shape[0] * img.shape[1])
        fam = int((hist > .02).sum())
    return {'sat': round(float(s.mean()), 3), 'val': round(float(v.mean()), 3), 'colourful': round(cf, 1),
            'strong': round(float(strong.mean()), 3), 'hue_families': fam}


def main():
    path, shots_json, out = sys.argv[1:4]
    mx = int(sys.argv[sys.argv.index('--max') + 1]) if '--max' in sys.argv else 300
    dbg = sys.argv[sys.argv.index('--debug') + 1] if '--debug' in sys.argv else None
    S = json.load(open(shots_json))
    shots = S['shots']
    portrait = S['meta']['portrait']
    idx = np.linspace(0, len(shots) - 1, min(mx, len(shots))).astype(int)
    rows = []
    for k in idx:
        s = shots[k]
        t = (s['t0'] + s['t1']) / 2
        img = frame_at(path, t, 720 if portrait else 1280)
        if img is None:
            continue
        P = eyes(img)
        r = {'i': int(k), 't': round(t, 2), 'dur': s['dur'], 'faces': len(P), **colour(img)}
        if P:
            r.update({'head_w': round(P[0]['head_w'], 3), 'eye_y': round(P[0]['y'], 3), 'eye_x': round(P[0]['x'], 3)})
        rows.append(r)
        if dbg and len(rows) <= 24:
            os.makedirs(dbg, exist_ok=True)
            d = img.copy()
            hh, ww = d.shape[:2]
            for p in P:
                cx, cy, hw = int(p['x'] * ww), int(p['y'] * hh), int(p['head_w'] * ww)
                cv2.rectangle(d, (cx - hw // 2, cy - int(hw * .55)), (cx + hw // 2, cy + int(hw * .4)), (0, 0, 255), 3)
            cv2.imwrite(f'{dbg}/{os.path.basename(out)}_{k:04d}.jpg', cv2.resize(d, (ww // 2, hh // 2)))
    json.dump({'video': os.path.basename(path), 'portrait': portrait, 'rows': rows}, open(out, 'w'))
    hw = [r['head_w'] for r in rows if 'head_w' in r]
    print(f"{os.path.basename(path)[:40]:40} n={len(rows)} faces_found={len(hw)} head_w median={np.median(hw) if hw else 0:.2f} "
          f"colourful={np.median([r['colourful'] for r in rows]):.0f} sat={np.median([r['sat'] for r in rows]):.2f}")


if __name__ == '__main__':
    main()
