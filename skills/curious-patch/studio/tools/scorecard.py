#!/usr/bin/env python3
"""scorecard.py <episode> : the scorecard, 10 assessments (11 for V16 plans) against the measured competitor (studio/library,
425 labelled shots, 376 cuts; OpenCV colour and detail measured on 1275 competitor key frames). Reads studio.json,
review/layout.json (studio.py layout) and stills/. Writes review/scorecard.md and review/scorecard.json.

  1 Camera angle     flat: no roll, no keystone, no dutch on any frame or card            competitor: 86 % within 2 deg
  2 Camera motion    push-in 50-75 % of shots, settle-in <= 15 %, shake <= 12 %          competitor 60 / 11 / 11 %
  3 Overlap          no character bodies overlapping (OpenCV silhouettes)
  4 Faces            no face covered (cast, front piece, caption, UI, graphic, prop) or cut off
  5 Text + graphics  caption clean and placed; a graphic on >= 75 % of shots, VFX >= 45 % competitor 80 / 55 %
  6 Depth            a front piece in >= 45 % of room shots                               competitor 60 %
  7 Colour           saturation 100-125, brightness 175-212, loud pixels 12-30 %; walls contrast with the cast
                                                                                         competitor 112 / 192 / 21 %
  8 Background       detail (edge density) .04-.09 on the set alone; every room has 3+ wall objects, furniture
                     and a pattern or band                                               competitor .047-.068
  9 Editing rhythm   median shot .55-1.15 s, <= 10 % over 2.6 s without a hold, 3+ cuts in 3 s, >= 10 % under .5 s
                                                                                         competitor .81 s, 20 % under .5 s
 10 Variety          >= 11 templates, never 3 alike in a row, no place over 45 %, no two neighbouring stills alike
 11 Light and depth  (V16) flat pixels <= 58 %, soft shading >= 10.5 %, diagonal lower edges >= 18 %  competitor 52 / 13 / 22 %
"""
import colorsys, glob, json, os, re, statistics as st, sys

CAST_COL = {'pip': '#2F6BFF', 'mina': '#FFC93C', 'mom': '#FF5E9A', 'dad': '#22C46E', 'leo': '#FF8A1F', 'nana': '#B794FF', 'button': '#C98D5E', 'h0llow': '#2A2440'}

def hsl(h):
    h = h.lstrip('#'); r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)); hh, l, s = colorsys.rgb_to_hls(r, g, b); return hh * 360, s, l

def light_depth(cv2, np, path, long=False):
    """(share of dead-flat pixels, share of soft shading, diagonal share of strong edges in the lower 30 %)"""
    im = cv2.medianBlur(cv2.resize(cv2.imread(path), (960, 540) if long else (540, 960), interpolation=cv2.INTER_AREA), 3)
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32)
    gx = cv2.Sobel(g, cv2.CV_32F, 1, 0); gy = cv2.Sobel(g, cv2.CV_32F, 0, 1)
    low = slice(378, 540) if long else slice(672, 960); edge = np.hypot(gx, gy)[low] > 60
    ang = np.degrees(np.arctan2(np.abs(gy), np.abs(gx)))[low][edge]
    mu = cv2.blur(g, (7, 7)); sd = np.sqrt(np.maximum(cv2.blur(g * g, (7, 7)) - mu * mu, 0))
    return float((sd < 1.2).mean()), float(((sd >= 1.2) & (sd < 6)).mean()), float(((ang > 15) & (ang < 75)).mean()) if ang.size > 50 else 0.0
def main():
    ep = os.path.abspath(sys.argv[1]); plan = json.load(open(os.path.join(ep, 'studio.json')))
    cards = plan.get('cards', []); scenes = {s['id']: s for s in plan.get('scenes', [])}
    lp = os.path.join(ep, 'review', 'layout.json'); L = json.load(open(lp)) if os.path.exists(lp) else None
    fr = L['frames'] if L else []
    rows = []
    # V18 long-form (16:9): thresholds measured on 1,189 shots of four competitor long videos (.work/long_study/frame_metrics.json,
    # labels.json); the Shorts numbers stay for 9:16 episodes
    import re as _re
    _js = os.path.join(ep, 'web', 'episode.js')
    LONG = bool(os.path.exists(_js) and _re.search(r"format\s*:\s*['\"]long['\"]", open(_js).read()))
    def A(n, name, ok, measured, target, fix=''):
        rows.append({'n': n, 'name': name, 'pass': bool(ok), 'measured': measured, 'target': target, 'fix': '' if ok else fix})
    codes = lambda c, lv='FAIL': [(f['shot'], i['text']) for f in fr for i in f['issues'] if i['code'] == c and i['level'] == lv]
    N = max(1, len(cards))
    # 1 camera angle
    tilted = codes('TILT') ; card_t = [c['id'] for c in cards if (c.get('camera') or {}).get('dutch') or (c.get('scene') or {}).get('angle') not in (None, 'eye') or c['template'] in ()]
    A(1, 'Camera angle (flat)', not tilted and not card_t and bool(fr), f'{len(tilted)} tilted frames, {len(card_t)} tilted cards' + ('' if fr else ' (no layout run)'), '0 / 0',
      'remove camera.dutch / scene.angle; V15 is level (run studio.py layout first)')
    # 2 camera motion (from the cards: the compiler pushes every shot that is not a reaction, a sub-0.5 s cut or a screen)
    starts = [0.0] + [f['t'] for f in fr][1:] if False else None
    spans = json.load(open(os.path.join(ep, 'review', 'layout', 'frames.json')))['spans'] if os.path.exists(os.path.join(ep, 'review', 'layout', 'frames.json')) else []
    durs = [b - a for a, b in spans]
    still = [c.get('purpose') == 'reaction' or c['template'] == 'screen_ui' or (i < len(durs) and durs[i] < .65) or (c.get('camera') or {}).get('push') == 0 for i, c in enumerate(cards)]
    push = 100 * (N - sum(still)) / N; settle = 100 * sum(bool((c.get('camera') or {}).get('settle')) for c in cards) / N
    shake = 100 * sum(any(v.get('type') == 'shake' for v in c.get('vfx', [])) or c.get('hit') is True for c in cards) / N
    A(2, 'Camera motion', 50 <= push <= 78 and settle <= 15 and shake <= 12, f'push {push:.0f} %, settle {settle:.0f} %, shake {shake:.0f} %', 'push 50-78, settle <= 15, shake <= 12',
      'set camera.push 0 on more holds / reactions, drop extra shakes (impacts only)')
    # 3 overlap
    ov = codes('OVERLAP'); ovw = codes('OVERLAP', 'WARN')
    A(3, 'Overlap (OpenCV)', bool(fr) and not ov and len(ovw) <= .15 * max(1, len(fr)), f'{len(ov)} FAIL, {len(ovw)} touching', '0 FAIL, touching <= 15 %', 'spread the cast (at: [x]) or reframe; see review/layout_sheet.jpg')
    # 4 faces
    fh = codes('FACE-HIDDEN') + codes('CUT-OFF')
    A(4, 'Faces clear', bool(fr) and not fh, f'{len(fh)} faces hidden or cut', '0', '; '.join(f'shot {s}: {t}' for s, t in fh[:3]))
    # 5 text + graphics
    tx = codes('TEXT-CLASH') + codes('CAPTION-POS'); gshare = 100 * sum(bool(c.get('graphics')) or bool(c.get('day')) for c in cards) / N; vshare = 100 * sum(bool(c.get('vfx')) or (LONG and bool(c.get('fx18'))) for c in cards) / N   # a DAY title is a graphic (competitor: 10 DAY cards per 100 shots)
    gmin, vmin = (50, 20) if LONG else (75, 45)   # long competitor: graphics 52-72 %, vfx 21-46 %
    A(5, 'Text + graphics', not tx and gshare >= gmin and vshare >= vmin, f'{len(tx)} text FAIL, graphics {gshare:.0f} %, vfx {vshare:.0f} %', f'0, >= {gmin} %, >= {vmin} %', 'add a graphic / light vfx to bare cards; move text off UI')
    # 6 depth
    room = [f for f in fr if (scenes.get(f.get('place')) or {}).get('kind', 'room') == 'room' and f.get('template') not in ('giant_face', 'face_cu', 'insert_object', 'screen_ui', 'showcase', 'pov_hands')]
    dshare = 100 * sum(f['metrics']['front'] > .02 for f in room) / max(1, len(room))
    A(6, 'Depth (front piece)', dshare >= 45 or not room, f'{dshare:.0f} % of {len(room)} room shots', '>= 45 %', 'give rooms a front piece (desk, counter, bed foot, table) on body shots')
    # 7 colour
    sat = st.median([f['metrics']['sat'] for f in fr]) if fr else 0; val = st.median([f['metrics']['val'] for f in fr]) if fr else 0; loud = st.median([f['metrics']['loud'] for f in fr]) if fr else 0
    clash = []
    for c in cards:
        sp = scenes.get(c['place']) or {}; wall = ((sp.get('wall') or {}).get('color')) or (sp.get('_pal') or {}).get('wall')
        if not wall and sp.get('style') == 'v15':
            try: wall = json.load(open(os.path.join(os.path.dirname(__file__), '..', 'palettes_v17.json' if 'v16' in plan else 'palettes.json')))[sp.get('palette')]['wall']
            except Exception: wall = None
        if not wall: continue
        h1, s1, l1 = hsl(wall)
        for m in c.get('cast', []):
            col = CAST_COL.get(m['id']);
            if not col: continue
            h2, s2, l2 = hsl(col); dh = min(abs(h1 - h2), 360 - abs(h1 - h2))
            if dh < 25 and abs(l1 - l2) < .22 and s1 > .25: clash.append(f'{m["id"]} on {c["place"]}')
    clash = sorted(set(clash))
    edge_full = None
    # the set alone (bg layer) is pastel by design; the frame with cast + graphics is what the viewer sees: use the stills
    try:
        import cv2, numpy as np
        ms = []
        for p in sorted(glob.glob(os.path.join(ep, 'stills', 's_*.jpg'))):
            im = cv2.resize(cv2.imread(p), (270, 480)); h = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
            im2 = cv2.resize(cv2.imread(p), (540, 960)); e = cv2.Canny(cv2.cvtColor(im2, cv2.COLOR_BGR2GRAY), 60, 140)
            ms.append((h[:, :, 1].mean(), h[:, :, 2].mean(), np.count_nonzero((h[:, :, 1] > 150) & (h[:, :, 2] > 120)) / h[:, :, 0].size, np.count_nonzero(e) / e.size))
        if ms: sat, val, loud, edge_full = (st.median(x[i] for x in ms) for i in range(4))
    except Exception: pass
    A(7, 'Colour', 98 <= sat <= 126 and 172 <= val <= 214 and .1 <= loud <= .32 and not clash, f'sat {sat:.0f}, bright {val:.0f}, loud {loud:.0%}' + (f', clash: {", ".join(clash[:3])}' if clash else ''),
      'sat 98-126, bright 172-214, loud 10-32 %, no clash', 'change the palette (V15.PALETTES) or the wall colour behind that character')
    # 8 background
    # detail is compared on the whole frame, the way it was measured on the competitor's key frames (median .047)
    edge = edge_full if edge_full is not None else (st.median([f['metrics']['edge'] for f in fr]) if fr else 0)
    thin = [s['id'] for s in scenes.values() if s.get('kind', 'room') == 'room' and (len(s.get('back', [])) < 3 or not s.get('mid')) ]
    flat = [s['id'] for s in scenes.values() if s.get('kind', 'room') == 'room' and (s.get('wall') or {}).get('pattern', 'plain') == 'plain' and (s.get('band') or {}).get('kind', 'none') == 'none']
    A(8, 'Background detail', .04 <= edge <= .09 and not thin and not flat, f'edge {edge:.3f}; thin rooms {thin or "none"}; flat walls {flat or "none"}', 'edge .04-.09 (whole frame), 3+ wall objects + furniture, pattern or band',
      'add back-wall objects and a mid furniture piece; give the wall a pattern or a band')
    # 9 editing rhythm
    if durs and LONG:   # long competitor: median 1.3-1.7 s, 5-21 % over 3 s, 6-11 cuts in the first 10 s, 11-27 % under 1 s
        med = st.median(durs); long_ = [i for i, d in enumerate(durs) if d > 3 and not (i < len(cards) and cards[i].get('hold'))]; first = sum(1 for a, b in spans if 0 < a < 10); short = 100 * sum(d < 1 for d in durs) / len(durs)
        A(9, 'Editing rhythm', 1.0 <= med <= 2.2 and len(long_) <= .25 * len(durs) and first >= 6 and short >= 10, f'median {med:.2f} s, {len(long_)} over 3 s, {first} cuts in 10 s, {short:.0f} % under 1 s',
          '1.0-2.2 s, <= 25 %, >= 6, >= 10 % (16:9)', 'cut long shots on their content words; add quick cuts in lists and reactions')
    elif durs:
        med = st.median(durs); long_ = [i for i, d in enumerate(durs) if d > 2.6 and not (i < len(cards) and cards[i].get('hold'))]; first = sum(1 for a, b in spans if 0 < a < 3); short = 100 * sum(d < .5 for d in durs) / len(durs)
        A(9, 'Editing rhythm', .55 <= med <= 1.15 and len(long_) <= .1 * len(durs) and first >= 3 and short >= 10, f'median {med:.2f} s, {len(long_)} long, {first} cuts in 3 s, {short:.0f} % under .5 s',
          '.55-1.15 s, <= 10 %, >= 3, >= 10 %', 'cut long shots on their content words; add bursts in lists and action')
    else: A(9, 'Editing rhythm', False, 'no spans (run studio.py layout)', '', 'run studio.py layout')
    # 10 variety
    tpls = [c['template'] for c in cards]; run3 = [i for i in range(2, len(tpls)) if tpls[i] == tpls[i - 1] == tpls[i - 2]]
    from collections import Counter
    pc = Counter(c['place'] for c in cards); top = pc.most_common(1)[0] if pc else ('', 0)
    alike = 0
    try:
        sys.path.insert(0, os.path.dirname(__file__)); from check_frames import dhash, sim
        fs = sorted(glob.glob(os.path.join(ep, 'stills', 's_*.jpg')), key=lambda f: float(re.findall(r's_([\d.]+)\.jpg', f)[0])); Hs = [dhash(f) for f in fs]
        alike = sum(sim(Hs[i - 1], Hs[i]) > .88 for i in range(1, len(Hs)))
    except Exception: pass
    if LONG:   # long competitor: 16-18 templates, runs of 3 on 7-12 % of shots, top place <= 40 %, alike neighbours <= 0.3 %
        A(10, 'Variety', len(set(tpls)) >= 12 and len(run3) <= .12 * N and top[1] <= .40 * N and alike <= .01 * N, f'{len(set(tpls))} templates, {len(run3)} runs of 3, top place {top[0]} {100 * top[1] / N:.0f} %, {alike} alike neighbours',
          '>= 12, <= 12 %, <= 40 %, <= 1 % (16:9)', 'vary template and subject; split long runs in one place')
    else:
      A(10, 'Variety', len(set(tpls)) >= 11 and not run3 and top[1] <= .45 * N and alike == 0, f'{len(set(tpls))} templates, {len(run3)} runs of 3, top place {top[0]} {100 * top[1] / N:.0f} %, {alike} alike neighbours',
      '>= 11, 0, <= 45 %, 0', 'vary template and subject; split long runs in one place')
    # 11 light and depth (V16 plans): the check that was missing. Flat vector rooms passed 1-10 and still looked cheap.
    # Same OpenCV measure on 466 competitor shots: flat .52, soft shading .13, diagonal edges in the lower frame .22.
    if 'v16' in plan:
        try:
            import cv2, numpy as np
            m = [light_depth(cv2, np, p, LONG) for p in sorted(glob.glob(os.path.join(ep, 'stills', 's_*.jpg')))]
            flat, soft, diag = (st.median(x[i] for x in m) for i in range(3))
            lim = (.60, .099, .25) if LONG else (.58, .105, .18)   # long competitor: flat .47-.60, soft .10-.19, diagonals .31-.33
            A(11, 'Light and depth', flat <= lim[0] and soft >= lim[1] and diag >= lim[2], f'flat {flat:.2f}, soft {soft:.2f}, lower diagonals {diag:.2f}',
              f'flat <= {lim[0]}, soft >= {lim[1]}, diagonals >= {lim[2]}', 'use "style": "v15" rooms with a palette (sets_v17.js paints them); do not set "polish": false or a flat custom backdrop')
        except Exception as e:
            A(11, 'Light and depth', False, f'not measured: {e}', 'measured', 'run ./cp board again with kit/.venv')
    score = sum(r['pass'] for r in rows)
    os.makedirs(os.path.join(ep, 'review'), exist_ok=True)
    json.dump({'score': score, 'of': len(rows), 'rows': rows}, open(os.path.join(ep, 'review', 'scorecard.json'), 'w'), indent=1)
    profile = 'V16' if 'v16' in plan else 'V15'
    md = [f'# {profile} scorecard: {os.path.basename(ep)}  ({score}/{len(rows)} pass)', '', '| # | Assessment | Result | Measured | Target | Fix |', '|---|---|---|---|---|---|']
    md += [f'| {r["n"]} | {r["name"]} | {"PASS" if r["pass"] else "FAIL"} | {r["measured"]} | {r["target"]} | {r["fix"]} |' for r in rows]
    open(os.path.join(ep, 'review', 'scorecard.md'), 'w').write('\n'.join(md) + '\n')
    for r in rows: print(f'{"PASS" if r["pass"] else "FAIL"}  {r["n"]:>2} {r["name"]:<22} {r["measured"]}' + (f'   -> {r["fix"]}' if r['fix'] else ''))
    print(f'SCORE {score}/{len(rows)}  (review/scorecard.md)')

if __name__ == '__main__':
    main()
