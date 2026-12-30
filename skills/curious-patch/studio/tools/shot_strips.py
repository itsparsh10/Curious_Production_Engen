#!/usr/bin/env python3
"""shot_strips.py : per-shot progression strips for visual labelling and review (same layout for every source).

  python3 shot_strips.py <name> <video.mp4 | frames_dir> --spans spans.json --out DIR [--per 4] [--k 5] [--w 200]

For every shot, k frames at evenly spaced moments (5 % .. 95 % of the shot: beginning, anticipation, action, reaction,
end) are put side by side under a label "<name> #<shot> <t0>-<t1>s". `per` shots are stacked per image.
Writes DIR/<name>_strip_000.jpg ... and DIR/<name>_strips.json (which shots are on which image, and the times).
"""
import json, os, sys
import numpy as np, cv2

def arg(k, d=None): return sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d

def main():
    name, src = sys.argv[1], sys.argv[2]
    sp = json.load(open(arg('--spans'))); spans = sp['spans'] if 'spans' in sp else [[s['t0'], s['t1']] for s in sp['shots']]
    out = arg('--out'); os.makedirs(out, exist_ok=True)
    per, k, w = int(arg('--per', 4)), int(arg('--k', 5)), int(arg('--w', 200)); h = int(w * 16 / 9); lab = 26
    if os.path.isdir(src):
        meta = json.load(open(os.path.join(src, 'frames.json'))); fps = meta['fps']; ext = meta.get('fmt', 'jpg')
        get = lambda f: cv2.imread(os.path.join(src, f'f_{int(f):06d}.{ext}'))
        last = meta['to'] - 1
    else:
        cap = cv2.VideoCapture(src); fps = cap.get(cv2.CAP_PROP_FPS) or 30; last = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) - 1
        def get(f):
            cap.set(cv2.CAP_PROP_POS_FRAMES, int(f)); ok, im = cap.read(); return im if ok else None
    index = []; rows = []; page = 0
    def flush():
        nonlocal rows, page
        if not rows: return
        img = np.vstack(rows + [np.full_like(rows[0], 24)] * 0)
        cv2.imwrite(os.path.join(out, f'{name}_strip_{page:03d}.jpg'), img, [cv2.IMWRITE_JPEG_QUALITY, 85]); rows = []; page += 1
    for i, (a, b) in enumerate(spans):
        ts = [a + (b - a) * (.05 + .9 * j / (k - 1)) for j in range(k)]
        row = np.full((h + lab, w * k + 4 * (k - 1), 3), 24, np.uint8)
        for j, t in enumerate(ts):
            f = min(last, max(0, round(t * fps))); im = get(f)
            if im is None: continue
            row[lab:, j * (w + 4):j * (w + 4) + w] = cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA)
            cv2.putText(row, f'{t:.2f}', (j * (w + 4) + 4, lab - 7), cv2.FONT_HERSHEY_SIMPLEX, .45, (180, 180, 180), 1, cv2.LINE_AA)
        cv2.putText(row, f'{name} #{i}', (w * k - 140, lab - 7), cv2.FONT_HERSHEY_SIMPLEX, .5, (80, 220, 255), 1, cv2.LINE_AA)
        rows.append(row); index.append({'shot': i, 't0': a, 't1': b, 'image': f'{name}_strip_{page:03d}.jpg', 'times': ts})
        if len(rows) == per: flush()
    flush()
    json.dump({'name': name, 'source': src, 'shots': index}, open(os.path.join(out, f'{name}_strips.json'), 'w'), indent=1)
    print(f'{name}: {len(index)} shots on {page} strip images -> {out}')

if __name__ == '__main__':
    main()
