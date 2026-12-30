#!/usr/bin/env python3
"""measure.py : one measurement for every source (competitor Shorts, our renders, frame folders), identical conditions.

  python3 measure.py <name> <video.mp4 | frames_dir> --spans spans.json [--out .work/v16/measure] [--caption-band .595,.695]

spans.json: {"spans": [[t0, t1], ...]} (our builds: tools/spans.js; competitor: .work/study/S*/shots.json, "shots"[].t0/t1).
Every frame is resized to 360x640 (portrait) first, so a 720p source and a 1080p render are measured the same way.

Per frame (within a shot; the first frame of a shot is skipped, so cuts never count as motion):
  change    % of pixels changing by > 15/255 between adjacent frames at 144x256 grey (same method as comparison_EP03)
  camera    global similarity transform from sparse optical flow (Shi-Tomasi corners + pyramidal Lucas-Kanade +
            RANSAC): zoom (scale), roll (deg), pan (px)
  residual  % of pixels still changing after the previous frame is warped by the camera transform (180x320, > 18/255):
            movement INDEPENDENT of the camera (characters, props, effects, text); also reported with the caption band
            masked out ("residual_nocap"), which is the closest automatic proxy for character / prop motion
  blobs     separate moving regions (connected components >= 0.25 % of the frame, caption band masked): how many
            things move at the same time
  spread    cells of a 4x6 grid with >= 3 % residual motion: how much of the picture is alive
  tilt      dominant line angle (Canny + probabilistic Hough, near-horizontal / near-vertical lines, length-weighted),
            every 6th frame: the absolute camera roll of the drawing
Per shot: duration, medians, held fraction (residual_nocap < 0.3 %), motion events per second (peaks of
residual_nocap), push-in (zoom over the shot), roll range, motion centroid (attention position).
Writes <out>/<name>.json and <out>/<name>_heat.png (where the picture moves, accumulated residual).
"""
import json, math, os, sys
import numpy as np, cv2

def arg(k, d=None):
    return sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d

def frames_iter(src):
    if os.path.isdir(src):
        meta = json.load(open(os.path.join(src, 'frames.json')))
        fps = meta['fps']; ext = meta.get('fmt', 'jpg')
        names = sorted(f for f in os.listdir(src) if f.startswith('f_') and f.endswith('.' + ext))
        def gen():
            for n in names:
                yield int(n[2:8]), cv2.imread(os.path.join(src, n))
        return fps, len(names), gen()
    cap = cv2.VideoCapture(src); fps = cap.get(cv2.CAP_PROP_FPS) or 30; n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    def gen():
        i = 0
        while True:
            ok, f = cap.read()
            if not ok: break
            yield i, f; i += 1
    return fps, n, gen()

def tilt_of(gray):
    e = cv2.Canny(gray, 60, 150)
    L = cv2.HoughLinesP(e, 1, np.pi / 360, 50, minLineLength=60, maxLineGap=4)
    if L is None: return None
    num = den = 0.0; devs = []
    for x1, y1, x2, y2 in L.reshape(-1, 4).tolist():
        a = math.degrees(math.atan2(y2 - y1, x2 - x1)); ln = math.hypot(x2 - x1, y2 - y1)
        a = (a + 180) % 180
        for ref in (0, 90, 180):
            d = a - ref
            if abs(d) <= 12: devs.append((d, ln)); break
    if len(devs) < 3: return None
    d = np.array(devs); w = d[:, 1]; v = d[:, 0]
    order = np.argsort(v); cw = np.cumsum(w[order]); med = v[order][np.searchsorted(cw, cw[-1] / 2)]
    return float(med)

def main():
    name, src = sys.argv[1], sys.argv[2]
    out = arg('--out', '.work/v16/measure'); os.makedirs(out, exist_ok=True)
    sp = json.load(open(arg('--spans')))
    spans = sp['spans'] if 'spans' in sp else [[s['t0'], s['t1']] for s in sp['shots']]
    cb = [float(v) for v in arg('--caption-band', '.595,.695').split(',')]
    fps, n, gen = frames_iter(src)
    W, H = 360, 640; w2, h2 = 180, 320
    cap_mask = np.ones((h2, w2), np.uint8); cap_mask[int(cb[0] * h2):int(cb[1] * h2), :] = 0
    heat = np.zeros((h2, w2), np.float64)
    shot_of = lambda t: next((i for i, (a, b) in enumerate(spans) if a - 1e-6 <= t < b), len(spans) - 1)
    per = [dict(i=i, t0=a, t1=b, dur=b - a, change=[], res=[], resnc=[], blobs=[], spread=[], zoom=[], roll=[], panx=[], pany=[], tilt=[], cx=[], cy=[]) for i, (a, b) in enumerate(spans)]
    prev = None; prev_shot = -1; ft = cv2.GFTTDetector_create(400, .01, 8)
    for fi, img in gen:
        t = fi / fps; si = shot_of(t)
        im = cv2.resize(img, (W, H), interpolation=cv2.INTER_AREA); g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
        g2 = cv2.resize(g, (w2, h2), interpolation=cv2.INTER_AREA); gs = cv2.resize(g, (144, 256), interpolation=cv2.INTER_AREA)
        S = per[si]
        if fi % 6 == 0:
            tl = tilt_of(g)
            if tl is not None: S['tilt'].append(tl)
        if prev is not None and si == prev_shot:
            pg, pg2, pgs = prev
            S['change'].append(float((cv2.absdiff(gs, pgs) > 15).mean() * 100))
            M = None
            kp = ft.detect(pg, None)
            if len(kp) >= 12:
                p0 = np.float32([k.pt for k in kp]).reshape(-1, 1, 2)
                p1, st, _ = cv2.calcOpticalFlowPyrLK(pg, g, p0, None, winSize=(21, 21), maxLevel=3)
                ok = st.ravel() == 1
                if ok.sum() >= 10: M, inl = cv2.estimateAffinePartial2D(p0[ok], p1[ok], method=cv2.RANSAC, ransacReprojThreshold=2.0)
            if M is None: M = np.float32([[1, 0, 0], [0, 1, 0]])
            s = math.hypot(M[0, 0], M[1, 0]); r = math.degrees(math.atan2(M[1, 0], M[0, 0]))
            S['zoom'].append(s); S['roll'].append(r); S['panx'].append(float(M[0, 2])); S['pany'].append(float(M[1, 2]))
            M2 = M.copy(); M2[:, 2] *= w2 / W
            warped = cv2.warpAffine(pg2, M2, (w2, h2), borderMode=cv2.BORDER_REPLICATE)
            rm = (cv2.absdiff(g2, warped) > 18).astype(np.uint8)
            rm[:3, :] = rm[-3:, :] = 0; rm[:, :3] = rm[:, -3:] = 0          # warp borders
            S['res'].append(float(rm.mean() * 100))
            rn = rm * cap_mask; S['resnc'].append(float(rn.mean() * 100 / max(1e-6, cap_mask.mean())))
            heat += rn
            cl = cv2.morphologyEx(rn, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
            k, lab, stt, cen = cv2.connectedComponentsWithStats(cl, 8)
            S['blobs'].append(int(sum(1 for j in range(1, k) if stt[j, 4] >= .0025 * w2 * h2)))
            cells = 0
            for gy in range(6):
                for gx in range(4):
                    if rn[gy * h2 // 6:(gy + 1) * h2 // 6, gx * w2 // 4:(gx + 1) * w2 // 4].mean() >= .03: cells += 1
            S['spread'].append(cells)
            if rn.sum() > 40:
                ys, xs = np.nonzero(rn); S['cx'].append(float(xs.mean() / w2)); S['cy'].append(float(ys.mean() / h2))
        prev = (g, g2, gs); prev_shot = si
    med = lambda a: float(np.median(a)) if len(a) else None
    shots = []
    for S in per:
        rs = np.array(S['resnc']) if S['resnc'] else np.zeros(0)
        ev = 0
        if len(rs) > 4:
            thr = max(.8, 2 * float(np.median(rs))); last = -9
            for j in range(1, len(rs) - 1):
                if rs[j] >= thr and rs[j] >= rs[j - 1] and rs[j] >= rs[j + 1] and j - last >= 4: ev += 1; last = j
        z = float(np.prod(S['zoom'])) if S['zoom'] else 1.0
        cr = np.cumsum(S['roll']) if S['roll'] else np.zeros(1)
        shots.append(dict(i=S['i'], t0=S['t0'], t1=S['t1'], dur=round(S['dur'], 3), change=med(S['change']), residual=med(S['res']), residual_nocap=med(S['resnc']),
                          residual_mean=float(rs.mean()) if len(rs) else None, held=float((rs < .3).mean()) if len(rs) else None, events_per_s=ev / max(.2, S['dur']),
                          blobs=med(S['blobs']), blobs_max=int(max(S['blobs'])) if S['blobs'] else 0, spread=med(S['spread']),
                          zoom_total=z, zoom_per_s=math.log(z) / max(.2, S['dur']), roll_range=float(cr.max() - cr.min()), pan=float(np.hypot(sum(S['panx']), sum(S['pany']))),
                          tilt=med([abs(v) for v in S['tilt']]), centroid=[med(S['cx']), med(S['cy'])]))
    allv = lambda k: [s[k] for s in shots if s[k] is not None]
    pct = lambda a, q: float(np.percentile(a, q)) if len(a) else None
    durs = [s['dur'] for s in shots]; total = spans[-1][1] - spans[0][0]
    tilts = [abs(v) for S in per for v in S['tilt']]
    summ = dict(name=name, source=src, fps=fps, frames=n, duration=total, shots=len(shots), shots_per_min=len(shots) / total * 60,
                dur_median=pct(durs, 50), dur_p10=pct(durs, 10), dur_p90=pct(durs, 90), share_under_05=float(np.mean([d < .5 for d in durs])), share_over_25=float(np.mean([d > 2.5 for d in durs])))
    for k in ('change', 'residual', 'residual_nocap', 'held', 'events_per_s', 'blobs', 'spread', 'zoom_per_s', 'roll_range', 'tilt'):
        a = allv(k); summ[k] = dict(median=pct(a, 50), p10=pct(a, 10), p90=pct(a, 90), mean=float(np.mean(a)) if a else None)
    zps = allv('zoom_per_s')
    summ['camera'] = dict(push_in=float(np.mean([z > .02 for z in zps])), pull_out=float(np.mean([z < -.02 for z in zps])), static=float(np.mean([abs(z) <= .02 for z in zps])),
                          roll_any=float(np.mean([r > 1.0 for r in allv('roll_range')])))
    summ['tilt_frames'] = dict(n=len(tilts), le2=float(np.mean([v <= 2 for v in tilts])) if tilts else None, le5=float(np.mean([v <= 5 for v in tilts])) if tilts else None)
    summ['frozen_shots'] = float(np.mean([h > .8 for h in allv('held')]))       # shots where almost nothing moves (beyond the camera)
    json.dump(dict(summary=summ, shots=shots), open(os.path.join(out, name + '.json'), 'w'), indent=1)
    hm = heat / max(1, heat.max()); hm = (np.power(hm, .5) * 255).astype(np.uint8)
    cv2.imwrite(os.path.join(out, name + '_heat.png'), cv2.applyColorMap(cv2.resize(hm, (360, 640)), cv2.COLORMAP_INFERNO))
    print(f"{name}: {len(shots)} shots, {summ['shots_per_min']:.1f}/min, median {summ['dur_median']:.2f}s, change {summ['change']['median']:.2f}%, residual(no caption) {summ['residual_nocap']['median']:.2f}%, held {summ['held']['median']:.2f}, blobs {summ['blobs']['median']}, tilt<=2 {summ['tilt_frames']['le2']}")

if __name__ == '__main__':
    main()
