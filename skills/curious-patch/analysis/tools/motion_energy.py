#!/usr/bin/env python3
"""Frame-change measurement (the method in the v10 brief): every frame area-downsampled to 90x160 grey,
mean absolute difference between consecutive frames (0-255). Reports the median and the share of
low-movement frames (diff below LOW). Usage: motion_energy.py video.mp4 [more.mp4 ...] [--json out.json]"""
import sys, json, subprocess, numpy as np
LOW = 3.0
def frames(path, w=90, h=160):
    p = subprocess.Popen(['ffmpeg', '-nostdin', '-v', 'error', '-i', path, '-vf', f'scale={w}:{h}:flags=area,format=gray', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE)
    n = w * h
    while True:
        b = p.stdout.read(n)
        if len(b) < n: break
        yield np.frombuffer(b, np.uint8).astype(np.float32)
def measure(path):
    prev, d = None, []
    for f in frames(path):
        if prev is not None: d.append(float(np.abs(f - prev).mean()))
        prev = f
    d = np.array(d)
    return {'video': path.split('/')[-1], 'frames': len(d) + 1, 'median': round(float(np.median(d)), 2), 'low_share': round(float((d < LOW).mean()), 3),
            'p25': round(float(np.percentile(d, 25)), 2), 'p75': round(float(np.percentile(d, 75)), 2), 'series': [round(x, 2) for x in d.tolist()]}
if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    out = sys.argv[sys.argv.index('--json') + 1] if '--json' in sys.argv else None
    if out: args = [a for a in args if a != out]
    res = [measure(a) for a in args]
    for r in res: print(f"{r['median']:6.2f}  low {100 * r['low_share']:4.0f}%  {r['video']}")
    if out: json.dump(res, open(out, 'w'))
