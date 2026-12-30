#!/usr/bin/env python3
"""layout_qa.py <episode> [--no-sheet] : the V15 OpenCV layout gate (run tools/layout.js in the episode first; studio.py
layout does both). For every sampled frame it rebuilds each element from the layer renders and marks where it is:

  cast       one silhouette per character (alpha of the character drawn alone)   cyan, labelled
  faces      the head box of every character from the engine's anchors           yellow
  front      front piece + blurred foreground  (full minus 'front' render)        green
  props      held and placed objects            (full minus 'props')             magenta
  caption    the caption                         (full minus 'caption')           white
  ui         UI panels, counter, DAY card       (full minus 'ui')                 orange
  graphics   comic words, emotion symbols        (full minus 'graphics')           red
  vfx        light effects (glow, rings, shield) (full minus 'vfx'; only strong changes count as covering)

Checks (FAIL stops the board; WARN is shown on the sheet):
  OVERLAP      two characters' bodies overlap: > 12 % of the smaller one FAIL, > 4 % WARN
  FACE-HIDDEN  a face is covered by another character (> 15 % FAIL) or the front piece (> 8 %); its eyes and mouth by a
               caption, UI or a graphic (> 8 %), an opaque VFX (> 20 %) or a prop (> 25 %: a hero object is held NEAR
               the face, never over it). A card may allow one on purpose: "allow": { "props-face": "<reason>" }
  CUT-OFF      a face (eyes and mouth) leaves the frame
  TEXT-CLASH   caption on top of UI or a graphic (> 3 % of the caption)
  CAPTION-POS  caption centre outside 58-80 % of the height or off-centre; below 85 % is a FAIL (Shorts title bar)
  SAFE-ZONE    UI or graphics under the Shorts buttons (right 13 %, 50-88 % height) or in the bottom 12 %
  TILT         the camera rolled more than 0.5 deg or keystoned (V15 is flat): FAIL
  EYE-JUMP     the main face moves more than 25 % of the height across a cut: WARN (competitor keeps 75 % in place)
Writes review/layout.json, review/layout/<frame>.jpg (annotated) and review/layout_sheet.jpg (contact sheet).
"""
import json, os, sys
import numpy as np, cv2

COL = {'cast': (255, 220, 0), 'face': (0, 230, 255), 'front': (60, 200, 60), 'props': (255, 60, 255), 'caption': (255, 255, 255),
       'ui': (0, 150, 255), 'graphics': (40, 40, 255), 'vfx': (200, 120, 255), 'bad': (0, 0, 255)}

def load(p, flags=cv2.IMREAD_COLOR):
    im = cv2.imread(p, flags)
    if im is None: sys.exit(f'layout_qa: cannot read {p} (run node engine2/tools/layout.js in the episode first)')
    return im

def diff_mask(full, other, thr=28, k=3):
    d = cv2.absdiff(full, other).astype(np.int32).sum(axis=2)
    m = (d > thr).astype(np.uint8) * 255
    if k: m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((k, k), np.uint8)); m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((k * 3, k * 3), np.uint8))
    return m

def area(m): return int(np.count_nonzero(m))

def boxes(m, min_area=60):
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, 8)
    return [tuple(int(v) for v in st[i][:4]) for i in range(1, n) if st[i][4] >= min_area]

def face_mask(shape, f, part='head'):
    h, w = shape[:2]; m = np.zeros((h, w), np.uint8)
    x, y, s = f['x'], f['y'], f['w']
    if part == 'core': x0, y0, x1, y1 = x - s * .36, y - s * .22, x + s * .36, y + s * .38     # eyes + mouth
    else: x0, y0, x1, y1 = x - s * .46, y - s * .42, x + s * .46, y + s * .46
    cv2.rectangle(m, (int(x0), int(y0)), (int(x1), int(y1)), 255, -1)
    return m, (x0, y0, x1, y1)

def check_frame(ep, fr, prev_face):
    R = os.path.join(ep, 'review', 'layout', 'raw')
    L = {k: load(os.path.join(R, v)) for k, v in fr['layers'].items()}
    full = L['full']; H, W = full.shape[:2]
    M = {k: diff_mask(full, L[k]) for k in ('front', 'props', 'caption', 'ui', 'graphics', 'vfx') if k in L}
    if 'vfx' in L: M['vfx_opaque'] = diff_mask(full, L['vfx'], thr=240)    # a glow tints; a sparkle or a burst replaces
    allow = dict((fr.get('card') or {}).get('allow') or {})
    # tears, blush and sweat are drawn ON the face by design (emotion symbols): they do not hide it
    if any(g.get('type') == 'symbol' and g.get('kind') in ('tears', 'blush', 'sweat') for g in (fr.get('card') or {}).get('graphics', [])): allow.setdefault('graphics-face', 'emotion symbol on the face')
    tpl = (fr.get('card') or {}).get('template') or ''
    chars = []
    for c in fr['cast']:
        a = load(os.path.join(R, c['mask']), cv2.IMREAD_UNCHANGED)
        sil = (a[:, :, 3] > 128).astype(np.uint8) * 255 if a.ndim == 3 and a.shape[2] == 4 else (cv2.cvtColor(a, cv2.COLOR_BGR2GRAY) > 0).astype(np.uint8) * 255
        chars.append(dict(c, sil=sil))
    issues = []   # (level, code, text, mask-or-None)
    add = lambda lv, code, txt, m=None: issues.append((lv, code, txt, m))
    # 1. character overlaps
    for i in range(len(chars)):
        for j in range(i + 1, len(chars)):
            a, b = chars[i]['sil'], chars[j]['sil']; both = cv2.bitwise_and(a, b); na, nb = area(a), area(b)
            if not na or not nb: continue
            pct = 100 * area(both) / min(na, nb)
            if pct > 12: add('FAIL', 'OVERLAP', f'{chars[i]["id"]}+{chars[j]["id"]} bodies overlap {pct:.0f} %: move them apart (at: [x]) or use a two_shot', both)
            elif pct > 4: add('WARN', 'OVERLAP', f'{chars[i]["id"]}+{chars[j]["id"]} touch {pct:.0f} %', both)
    # 2. faces: hidden, cut off
    main = None
    for c in chars:
        fm, (x0, y0, x1, y1) = face_mask(full.shape, c['face']); core, _ = face_mask(full.shape, c['face'], 'core')
        fa = max(1, area(cv2.bitwise_and(fm, c['sil'])) or area(fm))
        inside = area(core) / max(1, (c['face']['w'] * .72) * (c['face']['w'] * .6))
        on_screen = x1 > 0 and x0 < W and y1 > 0 and y0 < H
        if not on_screen: continue
        if inside < .8 and tpl not in ('ots', 'insert_object', 'screen_ui', 'showcase', 'pov_hands'): add('FAIL', 'CUT-OFF', f'{c["id"]}: eyes / mouth leave the frame ({inside:.0%} visible): reframe', core)
        vis = cv2.bitwise_and(fm, c['sil'])
        for o in chars:
            if o is c: continue
            # another character covers this face where its silhouette lies over it AND the pixel shows the other one
            cov = cv2.bitwise_and(vis, o['sil'])
            if area(cov):
                own = load(os.path.join(R, c['mask']), cv2.IMREAD_UNCHANGED)[:, :, :3]
                same = (cv2.absdiff(full, own).astype(np.int32).sum(axis=2) < 40).astype(np.uint8) * 255
                cov = cv2.bitwise_and(cov, cv2.bitwise_not(same))
            pct = 100 * area(cov) / fa
            if pct > 15: add('FAIL', 'FACE-HIDDEN', f'{o["id"]} covers {pct:.0f} % of {c["id"]}\'s face', cov)
        corev = cv2.bitwise_and(core, c['sil']); ca_ = max(1, area(corev))
        for k, lim in (('front', 8), ('caption', 8), ('ui', 8), ('graphics', 8), ('vfx_opaque', 20), ('props', 25)):
            if k not in M or f'{k.split("_")[0]}-face' in allow: continue
            whole = k == 'front'
            cov = cv2.bitwise_and(vis if whole else corev, M[k]); pct = 100 * area(cov) / (fa if whole else ca_)
            if pct > lim: add('FAIL', 'FACE-HIDDEN', f'{k} covers {pct:.0f} % of {c["id"]}\'s face', cov)
            elif pct > lim / 2: add('WARN', 'FACE-HIDDEN', f'{k} touches {c["id"]}\'s face ({pct:.0f} %)', cov)
        if main is None or c['face']['w'] > main['w']: main = dict(c['face'], id=c['id'])
    # 3. text and UI
    if 'caption' in M and area(M['caption']):
        cap = M['caption']; ca = area(cap)
        for k in ('ui', 'graphics', 'vfx_opaque'):
            if k in M:
                pct = 100 * area(cv2.bitwise_and(cap, M[k])) / ca
                if pct > 3: add('FAIL', 'TEXT-CLASH', f'caption runs into the {k} ({pct:.0f} %)', cv2.bitwise_and(cap, M[k]))
        ys, xs = np.nonzero(cap); cy, cx = ys.mean() / H, xs.mean() / W
        if cy > .85: add('FAIL', 'CAPTION-POS', f'caption at {cy:.0%} of the height: under the Shorts title bar')
        elif not .58 <= cy <= .8: add('WARN', 'CAPTION-POS', f'caption at {cy:.0%} of the height (house 64.5 %, inserts 77 %)')
        if abs(cx - .5) > .08: add('WARN', 'CAPTION-POS', f'caption off-centre ({cx:.0%})')
    for k in ('ui', 'graphics'):
        if k not in M: continue
        for (x, y, w, h) in boxes(M[k], 200):
            if x + w > W * .87 and y + h > H * .5 and y < H * .88: add('WARN', 'SAFE-ZONE', f'{k} box under the Shorts buttons (right edge, {y / H:.0%}-{(y + h) / H:.0%})')
            if y + h > H * .88: add('WARN', 'SAFE-ZONE', f'{k} box in the bottom 12 % (title bar)')
    # 4. camera
    cam = fr.get('cam') or {}
    if abs(cam.get('r') or 0) > .0087 or abs(cam.get('key') or 0) > .01 or abs(cam.get('tilt') or 0) > .01:
        add('FAIL', 'TILT', f'camera rolled or keystoned (r {cam.get("r", 0):.3f}, key {cam.get("key", 0):.2f}, tilt {cam.get("tilt", 0):.2f}): V15 is flat')
    if prev_face and main:
        d = ((main['x'] - prev_face['x']) ** 2 + (main['y'] - prev_face['y']) ** 2) ** .5 / H
        if d > .25: add('WARN', 'EYE-JUMP', f'main face jumps {d:.0%} of the height across the cut')
    # background metrics (the set alone): detail and colour, compared with the competitor by scorecard.py
    bg = L['bg']; g = cv2.cvtColor(bg, cv2.COLOR_BGR2GRAY); e = cv2.Canny(g, 60, 140)
    hsv = cv2.cvtColor(bg, cv2.COLOR_BGR2HSV)
    metrics = {'edge': float(np.count_nonzero(e)) / e.size, 'sat': float(hsv[:, :, 1].mean()), 'val': float(hsv[:, :, 2].mean()),
               'loud': float(np.count_nonzero((hsv[:, :, 1] > 150) & (hsv[:, :, 2] > 120))) / e.size,
               'front': area(M.get('front', np.zeros(1))) / (W * H)}
    return issues, M, chars, main, metrics

def draw(fr, full, issues, M, chars, out):
    im = full.copy(); ov = im.copy()
    for k in ('front', 'props', 'ui', 'graphics', 'vfx', 'caption'):
        if k in M and area(M[k]):
            cs, _ = cv2.findContours(M[k], cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            cv2.drawContours(im, [c for c in cs if cv2.contourArea(c) > 80], -1, COL[k], 2)
            for (x, y, w, h) in boxes(M[k], 400)[:3]: cv2.putText(im, k, (x + 3, max(12, y - 4)), cv2.FONT_HERSHEY_SIMPLEX, .42, COL[k], 1, cv2.LINE_AA)
    for c in chars:
        cs, _ = cv2.findContours(c['sil'], cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE); cv2.drawContours(im, cs, -1, COL['cast'], 2)
        _, (x0, y0, x1, y1) = face_mask(full.shape, c['face']); cv2.rectangle(im, (int(x0), int(y0)), (int(x1), int(y1)), COL['face'], 2)
        cv2.putText(im, c['id'], (int(x0), int(y0) - 5), cv2.FONT_HERSHEY_SIMPLEX, .5, COL['face'], 1, cv2.LINE_AA)
        fx, fy = c['feet']; cv2.drawMarker(im, (int(fx), int(fy)), COL['cast'], cv2.MARKER_TRIANGLE_UP, 14, 2)
    for lv, code, txt, m in issues:
        if m is not None and lv == 'FAIL': ov[m > 0] = COL['bad']
    im = cv2.addWeighted(ov, .45, im, .55, 0) if any(m is not None and lv == 'FAIL' for lv, _, _, m in issues) else im
    card = fr.get('card') or {}
    head = f'#{fr["shot"]} {card.get("id", "")} {card.get("template", "")} @{fr["t"]:.2f}s'
    cv2.rectangle(im, (0, 0), (im.shape[1], 22 + 16 * min(6, len(issues))), (20, 16, 24), -1)
    cv2.putText(im, head, (6, 16), cv2.FONT_HERSHEY_SIMPLEX, .5, (255, 255, 255), 1, cv2.LINE_AA)
    for i, (lv, code, txt, _) in enumerate(issues[:6]):
        cv2.putText(im, f'{lv} {code}: {txt}'[:70], (6, 34 + 16 * i), cv2.FONT_HERSHEY_SIMPLEX, .38, (80, 80, 255) if lv == 'FAIL' else (80, 220, 255), 1, cv2.LINE_AA)
    cv2.imwrite(out, im, [cv2.IMWRITE_JPEG_QUALITY, 85]); return im

def main():
    ep = os.path.abspath(sys.argv[1]); J = json.load(open(os.path.join(ep, 'review', 'layout', 'frames.json')))
    rows, ims, prev, nf, nw = [], [], None, 0, 0
    sp = os.path.join(ep, 'studio.json'); CARDS = {c['id']: c for c in json.load(open(sp)).get('cards', [])} if os.path.exists(sp) else {}
    for fr in J['frames']:
        if fr.get('card'): fr['card'] = dict(CARDS.get(fr['card'].get('id'), {}), **fr['card'])
        issues, M, chars, main_face, metrics = check_frame(ep, fr, prev)
        full = load(os.path.join(ep, 'review', 'layout', 'raw', fr['layers']['full']))
        ims.append(draw(fr, full, issues, M, chars, os.path.join(ep, 'review', 'layout', fr['tag'] + '.jpg')))
        prev = main_face or prev
        card = (fr.get('card') or {}).get('id', '')
        rows.append({'shot': fr['shot'], 't': fr['t'], 'card': card, 'template': (fr.get('card') or {}).get('template'), 'place': (fr.get('card') or {}).get('place'),
                     'issues': [{'level': lv, 'code': c, 'text': t} for lv, c, t, _ in issues], 'metrics': metrics, 'cam': fr.get('cam'),
                     'faces': [{'id': c['id'], **c['face']} for c in chars], 'W': fr['W'], 'H': fr['H']})
        for lv, c, t, _ in issues:
            if lv == 'FAIL': nf += 1; print(f'FAIL  shot {fr["shot"]:>3} {card:<6} {c}: {t}')
            else: nw += 1
    json.dump({'frames': rows, 'fails': nf, 'warns': nw}, open(os.path.join(ep, 'review', 'layout.json'), 'w'), indent=1)
    if '--no-sheet' not in sys.argv and ims:
        tw = 270; th = int(ims[0].shape[0] * tw / ims[0].shape[1]); cols = 8
        sheet = np.full(((len(ims) + cols - 1) // cols * th, cols * tw, 3), 24, np.uint8)
        for i, im in enumerate(ims):
            r, c = divmod(i, cols); sheet[r * th:(r + 1) * th, c * tw:(c + 1) * tw] = cv2.resize(im, (tw, th), interpolation=cv2.INTER_AREA)
        cv2.imwrite(os.path.join(ep, 'review', 'layout_sheet.jpg'), sheet, [cv2.IMWRITE_JPEG_QUALITY, 85])
    print(f'layout: {len(rows)} frames, {nf} FAIL, {nw} WARN -> review/layout_sheet.jpg, review/layout.json')
    print('LAYOUT FAIL' if nf else 'LAYOUT PASS'); sys.exit(1 if nf else 0)

if __name__ == '__main__':
    main()
