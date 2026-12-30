#!/usr/bin/env python3
"""Per-test contact sheets for the motion suite: evenly spaced frames plus every physical event (contact, release,
impact, land, step, slip) of the test, rendered from a suite build folder.

  suite_sheets.py <build dir> <trace.json> <out dir> [--n 8] [--tag diag]
Writes <out dir>/<T#>_<tag>.jpg and <out dir>/<T#>_<tag>_times.json (which frame is which event).
"""
import json, os, subprocess, sys, shutil, argparse

ap = argparse.ArgumentParser()
ap.add_argument('build'); ap.add_argument('trace'); ap.add_argument('out')
ap.add_argument('--n', type=int, default=8); ap.add_argument('--tag', default='diag')
a = ap.parse_args()
T = json.load(open(a.trace)); meta = T['meta']; fps = meta['fps']
render = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'render.js')
os.makedirs(a.out, exist_ok=True)
by_f = {fr['f']: fr for fr in T['frames']}
for test in meta['suite']:
    times, labels = [], {}
    for sh in test['shots']:
        t0, t1 = sh['t0'], sh['t1']
        n = max(3, round(a.n / len(test['shots'])))
        for i in range(n):
            t = round(t0 + (t1 - t0) * (i + .5) / n, 3); times.append(t); labels[t] = f'{sh["sub"] or test["id"]} {t - t0:.2f}s'
        fr = by_f.get(int(round((t0 + .05) * fps)))
        if fr:
            for c in fr['cast']:
                for e in c.get('events') or []:
                    if e[1] in ('contact', 'release', 'impact', 'land', 'slip', 'takeoff'):
                        t = round(t0 + e[0], 3)
                        if t0 <= t < t1 and all(abs(t - u) > 1.5 / fps for u in times):
                            times.append(t); labels[t] = f'{e[1]} {e[0]:.2f}s'
    times = sorted(times)[:16]
    shutil.rmtree(os.path.join(a.build, 'stills'), ignore_errors=True)
    subprocess.run(['node', render, 'stills', ','.join(f'{t:.3f}' for t in times)], cwd=a.build, check=True, stdout=subprocess.DEVNULL)
    dst = os.path.join(a.out, f'{test["id"]}_{a.tag}.jpg')
    shutil.copy(os.path.join(a.build, 'stills', '_snaps.jpg'), dst)
    json.dump({'test': test['id'], 'name': test['name'], 'frames': [{'t': t, 'f': int(round(t * fps)), 'label': labels.get(t, '')} for t in times]}, open(dst.replace('.jpg', '_times.json'), 'w'), indent=1)
    print(dst, len(times), 'frames')
