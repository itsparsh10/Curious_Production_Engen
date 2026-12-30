#!/usr/bin/env python3
"""Frame-by-frame film study of one reference video (OpenCV + ffmpeg).

    study.py <video> <out_dir>

Reads every frame at 30 fps and writes:
  out_dir/frames.npz    per-frame features: hist distance, pixel diff, luma, saturation, warmth,
                        sharpness, caption-band ink, camera motion (scale, rotation, dx, dy)
  out_dir/shots.json    one entry per shot: start, end, duration, mean light, camera move class,
                        zoom ratio, pan, shake, transition in, flash, motion-blur frames
  out_dir/keys/         3 key frames per shot (25 / 50 / 75 % through the shot)
  out_dir/sheet_NN.jpg  contact sheets: the middle key frame of every shot, labelled
  out_dir/audio.json    loudness envelope (10 Hz), onsets (sound-effect hits), integrated LUFS
  out_dir/audio.wav     16 kHz mono copy for the transcript (kit/words.py)
"""
import json
import os
import re
import subprocess
import sys

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

FPS = 30
SHAKE_T = 0.6   # % of frame width per frame, RMS of the high-passed camera path


def probe(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
                          'stream=width,height:format=duration', '-of', 'json', path],
                         capture_output=True, text=True, check=True).stdout
    j = json.loads(out)
    s = j['streams'][0]
    return s['width'], s['height'], float(j['format']['duration'])


def frames(path, w, h):
    cmd = ['ffmpeg', '-nostdin', '-v', 'error', '-i', path, '-vf', f'fps={FPS},scale={w}:{h}:flags=area',
           '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-']
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE, bufsize=w * h * 3 * 8)
    n = w * h * 3
    while True:
        b = p.stdout.read(n)
        if len(b) < n:
            break
        yield np.frombuffer(b, np.uint8).reshape(h, w, 3)
    p.wait()


_RING = {}


def ring(shape):
    """Mask of the outer border of the frame: mostly set and background, so the estimate
    follows the camera rather than a character moving in the middle of the frame."""
    if shape not in _RING:
        h, w = shape
        m = np.full((h, w), 255, np.uint8)
        m[int(h * .2):int(h * .8), int(w * .2):int(w * .8)] = 0
        _RING[shape] = m
    return _RING[shape]


def motion(g0, g1):
    """Similarity transform g0 -> g1 from tracked corners: (scale, rot, dx, dy) or NaNs."""
    pts = cv2.goodFeaturesToTrack(g0, 160, 0.01, 6, mask=ring(g0.shape))
    if pts is None or len(pts) < 12:
        return (np.nan,) * 4
    nxt, st, _ = cv2.calcOpticalFlowPyrLK(g0, g1, pts, None, winSize=(15, 15), maxLevel=3)
    ok = st.reshape(-1) == 1
    if ok.sum() < 10:
        return (np.nan,) * 4
    M, inl = cv2.estimateAffinePartial2D(pts[ok], nxt[ok], method=cv2.RANSAC, ransacReprojThreshold=1.5)
    if M is None or inl is None or inl.sum() < 8:
        return (np.nan,) * 4
    a, b = M[0, 0], M[1, 0]
    return (float(np.hypot(a, b)), float(np.arctan2(b, a)), float(M[0, 2]), float(M[1, 2]))


def study(path, out):
    W0, H0, dur = probe(path)
    portrait = H0 > W0
    aw, ah = (180, 320) if portrait else (320, 180)
    os.makedirs(f'{out}/keys', exist_ok=True)
    # caption band (captions sit centre-low in both formats)
    by0, by1 = (int(ah * .50), int(ah * .80)) if portrait else (int(ah * .55), int(ah * .97))
    bx0, bx1 = int(aw * .06), int(aw * .94)

    F = {k: [] for k in ['dh', 'dp', 'luma', 'sat', 'warm', 'sharp', 'cap', 'capsig', 'sc', 'rot', 'dx', 'dy']}
    prev_h = prev_g = prev_sig = None
    cuts = [0]
    shot_frames = []          # BGR frames of the current shot (decimated when long)
    step = 1
    keys = []                 # per shot: list of saved key paths
    hist_d = []

    def close_shot(end_f):
        s0 = cuts[-1]
        n = len(shot_frames)
        names = []
        if n:
            for tag, fr in (('a', .25), ('b', .5), ('c', .75)):
                img = shot_frames[min(n - 1, int(n * fr))]
                p = f'{out}/keys/shot_{len(keys):04d}_{tag}.jpg'
                cv2.imwrite(p, img, [cv2.IMWRITE_JPEG_QUALITY, 86])
                names.append(os.path.basename(p))
        keys.append(names)

    f = -1
    for img in frames(path, aw, ah):
        f += 1
        hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
        hist = cv2.calcHist([hsv], [0, 1, 2], None, [16, 4, 4], [0, 180, 0, 256, 0, 256])
        hist = cv2.normalize(hist, None, 1, 0, cv2.NORM_L1).flatten()
        g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        luma = float(g.mean())
        sat = float(hsv[..., 1].mean())
        warm = float(img[..., 2].mean() - img[..., 0].mean())
        sharp = float(cv2.Laplacian(g, cv2.CV_32F).var())
        # caption ink: near-white pixels touching dark stroke pixels in the band
        band = hsv[by0:by1, bx0:bx1]
        white = (band[..., 2] > 225) & (band[..., 1] < 45)
        dark = cv2.dilate((band[..., 2] < 70).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        ink = white & dark
        cap = float(ink.mean())
        sig = cv2.resize(ink.astype(np.float32), (24, 6), interpolation=cv2.INTER_AREA)
        if prev_h is None:
            dh = dp = 0.0
            mo = (np.nan,) * 4
        else:
            dh = float(cv2.compareHist(prev_h, hist, cv2.HISTCMP_BHATTACHARYYA))
            dp = float(np.abs(g.astype(np.int16) - prev_g.astype(np.int16)).mean())
            mo = motion(prev_g, g) if dh < 0.3 else (np.nan,) * 4
        capsig = float(np.abs(sig - prev_sig).mean()) if prev_sig is not None else 0.0
        for k, v in zip(['dh', 'dp', 'luma', 'sat', 'warm', 'sharp', 'cap', 'capsig', 'sc', 'rot', 'dx', 'dy'],
                        [dh, dp, luma, sat, warm, sharp, cap, capsig, *mo]):
            F[k].append(v)
        # online hard-cut rule (adaptive against the recent within-shot level)
        med = float(np.median(hist_d[-15:])) if hist_d else 0.0
        is_cut = f > 0 and (dh > 0.5 or (dh > 0.27 and dp > 14 and dh > 4 * med + 0.05)) and f - cuts[-1] >= 3
        if is_cut:
            close_shot(f)
            cuts.append(f)
            shot_frames.clear()
            step = 1
            hist_d.clear()
        else:
            hist_d.append(dh)
        if (f - cuts[-1]) % step == 0:
            shot_frames.append(img.copy())
            if len(shot_frames) > 240:
                shot_frames[:] = shot_frames[::2]
                step *= 2
        prev_h, prev_g, prev_sig = hist, g, sig
    close_shot(f + 1)
    N = f + 1
    A = {k: np.array(v, dtype=np.float32) for k, v in F.items()}
    np.savez_compressed(f'{out}/frames.npz', **A, cuts=np.array(cuts), aw=aw, ah=ah)

    # ---------- per-shot description ----------
    bounds = cuts + [N]
    shots = []
    for i in range(len(cuts)):
        s0, s1 = bounds[i], bounds[i + 1]
        sl = slice(s0 + 1, s1)
        sc, rot, dx, dy = A['sc'][sl], A['rot'][sl], A['dx'][sl], A['dy'][sl]
        okm = ~np.isnan(sc)
        zoom = float(np.exp(np.nansum(np.log(sc[okm])))) if okm.any() else 1.0
        panx = float(np.nansum(dx) / aw) if okm.any() else 0.0
        pany = float(np.nansum(dy) / ah) if okm.any() else 0.0
        rtot = float(np.degrees(np.nansum(rot))) if okm.any() else 0.0
        shake = 0.0
        if okm.sum() > 8:
            tx = np.nan_to_num(dx)
            ty = np.nan_to_num(dy)
            k = np.ones(5) / 5
            hx = tx - np.convolve(tx, k, 'same')
            hy = ty - np.convolve(ty, k, 'same')
            shake = float(np.sqrt(np.mean(hx ** 2 + hy ** 2)) / aw * 100)   # % of frame width per frame
        lum = A['luma'][s0:s1]
        flash = int(((lum - np.median(lum)) > 45).sum())
        sh = A['sharp'][s0:s1]
        blur = int((sh < 0.35 * max(1e-3, np.median(A['sharp']))).sum())
        d = (s1 - s0) / FPS
        # camera grammar: punch = one-frame scale jump that settles back; settle = shot opens
        # zoomed and eases out; drift = the slow push/pull underneath; shake = alternating jolts
        scp = np.nan_to_num((sc - 1) * 100)
        txp = np.nan_to_num(dx) / aw * 100
        punches = [k for k in range(1, len(scp)) if scp[k] > 1.2 and abs(scp[k - 1]) < 0.7]
        punch_mag = [round(float(scp[k]), 2) for k in punches]
        decay = []
        for k in punches:
            j = k + 1
            while j < len(scp) and abs(scp[j]) > 0.15 and j - k < 20:
                j += 1
            decay.append(j - k)
        settle = float(np.sum(scp[:8])) if len(scp) > 2 and (abs(scp[0]) > 1 or abs(scp[1]) > 1) else 0.0
        quiet = np.ones(len(scp), bool)
        for k in punches:
            quiet[max(0, k - 1):k + 10] = False
        quiet[:8] = quiet[:8] & (settle == 0)
        drift = float(np.median(scp[quiet]) * FPS) if quiet.sum() > 5 else 0.0      # % per second
        flips = sum(1 for k in range(1, len(txp)) if abs(txp[k]) > 0.6 and abs(txp[k - 1]) > 0.6
                    and np.sign(txp[k]) != np.sign(txp[k - 1]))
        panq = float(np.sum(txp[quiet]) / 100) if quiet.sum() > 5 else 0.0
        cls = []
        if settle:
            cls.append('settle-in' if settle < 0 else 'settle-out')
        if drift > 0.6:
            cls.append('push-in')
        elif drift < -0.6:
            cls.append('pull-out')
        if abs(panq) > 0.06 or abs(pany) > 0.06:
            cls.append('pan-' + ('h' if abs(panq) >= abs(pany) else 'v'))
        if abs(rtot) > 2:
            cls.append('rotate')
        if punches:
            cls.append(f'punch{len(punches)}')
        if flips >= 3:
            cls.append('shake')
        shots.append(dict(i=i, f0=int(s0), f1=int(s1), t0=round(s0 / FPS, 3), t1=round(s1 / FPS, 3), dur=round(d, 3),
                          luma=round(float(lum.mean()), 1), sat=round(float(A['sat'][s0:s1].mean()), 1),
                          warm=round(float(A['warm'][s0:s1].mean()), 1), zoom=round(zoom, 3), panx=round(panx, 3),
                          pany=round(pany, 3), rot=round(rtot, 2), shake=round(shake, 3), flash_frames=flash,
                          punches=[round(k / FPS, 3) for k in punches], punch_mag=punch_mag, punch_decay=decay,
                          settle=round(settle, 2), drift=round(drift, 2), shake_flips=flips,
                          blur_frames=blur, cut_strength=round(float(A['dh'][s0]) if i else 0.0, 3),
                          cap_mean=round(float(A['cap'][s0:s1].mean() * 1000), 2), move=cls or ['static'],
                          keys=keys[i] if i < len(keys) else []))
    # caption chunk changes: spikes in the caption signature while ink is present
    cs = A['capsig']
    cap_on = A['cap'] > 0.004
    chunks = [int(i) for i in np.where((cs > 0.008) & cap_on)[0]]
    chunk_t = []
    for c in chunks:
        if not chunk_t or c - chunk_t[-1] > 4:
            chunk_t.append(c)
    meta = dict(video=os.path.basename(path), width=W0, height=H0, duration=round(dur, 3), frames=N,
                portrait=portrait, shots=len(shots), caption_on_ratio=round(float(cap_on.mean()), 3),
                caption_changes=len(chunk_t), caption_change_times=[round(c / FPS, 2) for c in chunk_t])
    json.dump(dict(meta=meta, shots=shots), open(f'{out}/shots.json', 'w'), indent=1)

    # ---------- contact sheets ----------
    cols, rows = (8, 4) if portrait else (6, 8)
    tw, th = aw, ah
    lab = 30
    try:
        font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf', 13)
    except OSError:
        font = ImageFont.load_default()
    per = cols * rows
    for si in range(0, len(shots), per):
        grp = shots[si:si + per]
        sheet = Image.new('RGB', (cols * tw, rows * (th + lab)), (20, 20, 24))
        dr = ImageDraw.Draw(sheet)
        for k, s in enumerate(grp):
            x, y = (k % cols) * tw, (k // cols) * (th + lab)
            if s['keys']:
                im = Image.open(f"{out}/keys/{s['keys'][1]}")
                sheet.paste(im, (x, y + lab))
            m, ss = divmod(s['t0'], 60)
            mv = ','.join(s['move'])
            dr.text((x + 3, y + 1), f"#{s['i']} {int(m)}:{ss:04.1f} {s['dur']:.1f}s", fill=(255, 220, 80), font=font)
            dr.text((x + 3, y + 15), f"{mv} z{s['zoom']:.2f}", fill=(140, 220, 255), font=font)
        sheet.save(f'{out}/sheet_{si // per:02d}.jpg', quality=84)

    # ---------- audio ----------
    subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', path, '-ac', '1', '-ar', '16000', f'{out}/audio.wav'],
                   check=True)
    raw = subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', '22050', '-'],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32)
    sr = 22050
    hop = sr // 100
    nwin = len(x) // hop
    rms = np.sqrt(np.mean(x[:nwin * hop].reshape(nwin, hop) ** 2, axis=1) + 1e-12)
    db = 20 * np.log10(rms + 1e-9)
    from scipy.signal import stft, find_peaks
    _, _, Z = stft(x, sr, nperseg=1024, noverlap=1024 - 256)
    mag = np.log1p(np.abs(Z))
    flux = np.maximum(0, np.diff(mag, axis=1)).sum(0)
    flux = (flux - np.median(flux)) / (np.std(flux) + 1e-9)
    ft = np.arange(len(flux)) * 256 / sr
    pk, pr = find_peaks(flux, height=3.0, distance=int(0.09 * sr / 256))
    onsets = [[round(float(ft[p]), 3), round(float(pr['peak_heights'][j]), 2)] for j, p in enumerate(pk)]
    lufs = None
    lra = None
    r = subprocess.run(['ffmpeg', '-nostdin', '-v', 'info', '-i', path, '-af', 'ebur128', '-f', 'null', '-'],
                       capture_output=True, text=True)
    mI = re.findall(r'I:\s+(-?[\d.]+) LUFS', r.stderr)
    mL = re.findall(r'LRA:\s+([\d.]+) LU', r.stderr)
    if mI:
        lufs = float(mI[-1])
    if mL:
        lra = float(mL[-1])
    env10 = db[: (len(db) // 10) * 10].reshape(-1, 10).mean(1)
    json.dump(dict(lufs=lufs, lra=lra, env_db_10hz=[round(float(v), 1) for v in env10], onsets=onsets,
                   onsets_per_min=round(len(onsets) / (len(x) / sr / 60), 1)), open(f'{out}/audio.json', 'w'))
    print(f'{os.path.basename(path)}: {N} frames, {len(shots)} shots, LUFS {lufs}, {len(onsets)} onsets')


if __name__ == '__main__':
    study(sys.argv[1], sys.argv[2])
