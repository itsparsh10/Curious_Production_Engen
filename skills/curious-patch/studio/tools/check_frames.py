#!/usr/bin/env python3
"""check_frames.py <episode dir> [--register] : the picture-level repetition gate (after the storyboard stills).

  1. Consecutive shots must not look alike: a 16x16 difference hash of each storyboard still (stills/s_*.jpg,
     one per shot from `render.js stills shots`); two neighbours over 88 % alike FAIL (a cut that shows nothing new).
  2. Nothing may look like a previous episode: every still is compared with studio/registry/frames.json; over 92 %
     alike FAIL (the same room, from the same place, again). --register adds this episode's stills and places
     to the registry once it is approved, so the next episode is checked against it.
  3. Reports brightness and saturation against the competitor means (gap_report: 142 / 114).
"""
import glob, json, os, re, sys
from PIL import Image, ImageStat

STUDIO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REG = os.path.join(STUDIO, 'registry')


def dhash(p, n=16):
    im = Image.open(p).convert('L').resize((n + 1, n))
    px = list(im.getdata()); bits = 0
    for y in range(n):
        for x in range(n):
            bits = (bits << 1) | (px[y * (n + 1) + x] > px[y * (n + 1) + x + 1])
    return bits


def sim(a, b, n=256): return 1 - bin(a ^ b).count('1') / n


def main():
    ep = sys.argv[1]; register = '--register' in sys.argv
    fs = sorted(glob.glob(os.path.join(ep, 'stills', 's_*.jpg')), key=lambda f: float(re.findall(r's_([\d.]+)\.jpg', f)[0]))
    if not fs: print('no stills: run  node engine2/tools/render.js stills shots  in the episode folder first'); sys.exit(1)
    H = [dhash(f) for f in fs]; fails = []
    for i in range(1, len(fs)):
        s = sim(H[i - 1], H[i])
        if s > .88: fails.append(f'shots at {os.path.basename(fs[i-1])} and {os.path.basename(fs[i])} are {s:.0%} alike: change the size, angle, place or subject')
    epid = os.path.basename(os.path.abspath(ep))
    os.makedirs(REG, exist_ok=True)
    fr = os.path.join(REG, 'frames.json'); prev = json.load(open(fr)) if os.path.exists(fr) else {}
    for f, h in zip(fs, H):
        for other, hs in prev.items():
            if other == epid: continue
            best = max((sim(h, int(x)) for x in hs), default=0)
            if best > .92: fails.append(f'{os.path.basename(f)} is {best:.0%} like a frame of {other}: this picture was already made'); break
    lum = sat = 0
    for f in fs:
        im = Image.open(f).convert('RGB').resize((90, 160))
        lum += ImageStat.Stat(im.convert('L')).mean[0]; sat += ImageStat.Stat(im.convert('HSV')).mean[1]
    lum /= len(fs); sat /= len(fs)
    print(f'{len(fs)} stills; brightness {lum:.0f} (competitor 142), saturation {sat:.0f} (competitor 114)')
    for m in fails: print('FAIL ', m)
    if register:
        prev[epid] = [str(h) for h in H]; json.dump(prev, open(fr, 'w'))
        pl = os.path.join(REG, 'places.json'); P = json.load(open(pl)) if os.path.exists(pl) else {}
        plan = os.path.join(ep, 'studio.json')
        if os.path.exists(plan):
            for c in json.load(open(plan)).get('cards', []):
                P.setdefault(c['place'], []); epid in P[c['place']] or P[c['place']].append(epid)
            json.dump(P, open(pl, 'w'), indent=1)
        print('registered', epid)
    print('FRAMES FAIL' if fails else 'FRAMES PASS'); sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
