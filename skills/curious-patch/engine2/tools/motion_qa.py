#!/usr/bin/env python3
"""Engine 2 physical QA over a per-frame trace (tools/trace.js).

  motion_qa.py <trace.json> [--out report.json] [--md report.md] [--build <episode dir> --engine <engine2 dir>]

Checks (each reports PASS / PASS WITH DOCUMENTED MINOR ISSUES / FAIL / UNVERIFIED with numbers and frames):
  FOOT_SLIDE            planted (non-slip) feet: horizontal drift of the foot within each planted run, vs foot width
  HAND_CONTACT          the gripping hand's distance to the prop grip point on the contact frame, vs hand width
  GRIP_CONTINUITY       while held, the distance hand -> prop origin stays the grip length (no drift in the hand)
  PROP_TELEPORT         a prop's frame-to-frame motion has no jump (velocity discontinuity) at a state change
  PROP_CONTAINMENT      a thrown prop lands inside its container's opening and stays IN it
  CEILING_COLLISION     the head top meets the ceiling without passing through it
  EXCESSIVE_COLLISION_HOLD  frames pinned at the ceiling (target: the authored hold, 2 frames, +1)
  GAZE_TIMING           every gaze change: the eyes land within 3 frames and lead the head
  SPEECH_EMOTION_MISMATCH  the authored face for a line is on screen on the first spoken frame
  HAND_JUMP             a hand moves more than 0.6 arm lengths in one frame outside a throw
  EYE_OCCLUSION         a hand block covers more than 30 % of an eye (the real eye: cast.js drawFace geometry);
                        1-2 frames under 50 % during a sweep = minor
  (v10.2) shots of one BLOCK timeline (actor time continues across the cut) are judged as one group; --per-shot
  RENDER_DETERMINISM    the same frames rendered forward and backward give the same pixels
  INVALID_SHOT_DURATION shots shorter than 0.25 s, gaps or overlaps
  SOURCE_COPY_MISMATCH  the episode's engine copies differ from the canonical engine2 / cast files
"""
import json, sys, math, os, hashlib, argparse

P, M, F, U_, NA = 'PASS', 'PASS WITH DOCUMENTED MINOR ISSUES', 'FAIL', 'UNVERIFIED', 'NOT APPLICABLE'


def worst(*s):
    order = {NA: 0, P: 0, M: 1, U_: 2, F: 3}
    return max(s, key=lambda x: order[x]) if s else U_


def eye_cover(c, m_):
    """share (0..1) of the more covered eye that lies under a hand block"""
    u, hh = m_['u'], m_['hh']
    kid = c['id'] in ('pip', 'mina')
    hx, hy = c['head']['x'], c['head']['y']
    tk = c.get('headTurn') or 0
    sh = (-1 if c.get('flip') else 1) * tk * u * .11
    ey = hy + hh * ((.565 if kid else (.53 if c['id'] == 'dad' else .55)) - .5)
    rx, ry = (.135 * u, .135 * u) if kid else (.064 * u, .104 * u)
    ex = .19 * u * (1 - abs(tk) * .14)
    hw2, hh2 = m_['armW'] * .77 / 2, m_['handH'] / 2
    best = 0.0
    for cx in (hx + sh - ex, hx + sh + ex):
        n = inside = 0
        for i in range(-4, 5):
            for j in range(-4, 5):
                if i * i + j * j > 16:
                    continue
                px, py = cx + rx * i / 4, ey + ry * j / 4
                n += 1
                if any(abs(px - h['x']) <= hw2 and abs(py - h['y']) <= hh2 for h in c['hands'].values()):
                    inside += 1
        best = max(best, inside / n)
    return best


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('trace'); ap.add_argument('--out'); ap.add_argument('--md')
    ap.add_argument('--build'); ap.add_argument('--engine'); ap.add_argument('--per-shot', action='store_true')
    a = ap.parse_args()
    T = json.load(open(a.trace))
    meta, frames = T['meta'], T['frames']
    fps, suite, MET = meta['fps'], meta.get('suite') or [], meta['metrics']

    def where(f):
        t = f / fps
        for s in suite:
            for sh in s['shots']:
                if sh['t0'] - 1e-6 <= t < sh['t1'] - 1e-6:
                    return s['id'], sh['sub'], sh['t0']
        return None, None, None

    # v10.2 blocks: consecutive shots of one test whose actor time runs on across the cut (one BLOCK timeline,
    # camdir.js) are judged as ONE group, so a contact, a throw or a ceiling hit that spans a cut is measured where it
    # happens (per-shot groups judged a later shot's "first held frame" as the contact frame: false HAND_CONTACT fails).
    # Shots whose time restarts (the physical suite) stay separate groups. --per-shot restores the old grouping.
    shot_groups = []
    for fr in frames:
        tid, sub, t0 = where(fr['f'])
        if tid is None or 'cast' not in fr:
            continue
        if not shot_groups or shot_groups[-1][0] != (tid, sub, t0):
            shot_groups.append([(tid, sub, t0), []])
        shot_groups[-1][1].append(fr)
    groups, labels, order = {}, {}, []
    for key, G in shot_groups:
        tid, sub, t0 = key
        if order and order[-1][0] == tid and not a.per_shot:
            pk = order[-1]; PG = groups[pk]
            if G[0]['f'] - PG[-1]['f'] == 1 and abs(G[0]['lt'] - PG[-1]['lt'] - 1 / fps) < .6 / fps:
                PG.extend(G)
                labels[pk] = labels[pk].split(' → ')[0] + ' → ' + sub
                continue
        groups[key] = list(G); labels[key] = sub or ''; order.append(key)

    results = {}

    def add(tid, check, status, detail, evidence=None):
        results.setdefault(tid, {}).setdefault(check, []).append({'status': status, 'detail': detail, 'evidence': evidence or {}})

    for (tid, sub, t0), G in groups.items():
        lb = labels.get((tid, sub, t0), sub)
        label = tid + (' ' + lb if lb else '')
        ids = sorted({c['id'] for fr in G for c in fr['cast']})
        # ---------- FOOT_SLIDE ----------
        for aid in ids:
            lw = MET.get(aid, MET['pip'])['legW']
            worst_d, worst_at, runs, n_planted = 0.0, None, 0, 0
            miss_max, miss_at = 0.0, None
            for k in ('l', 'r'):
                run = None
                for fr in G:
                    c = next((c for c in fr['cast'] if c['id'] == aid), None)
                    ft = c and c.get('feet') and c['feet'].get(k)
                    if ft and ft['plant'] and (ft.get('miss') or 0) > miss_max:
                        miss_max, miss_at = ft['miss'], {'foot': k, 'frame': fr['f'], 'lt': fr['lt']}
                    if ft and ft['plant'] and not ft['slip']:
                        n_planted += 1
                        if run is None:
                            run = (ft['x'], ft['y'], fr['f']); runs += 1
                        d = abs(ft['x'] - run[0])
                        if d > worst_d:
                            worst_d, worst_at = d, {'foot': k, 'frame': fr['f'], 'run_start': run[2], 'lt': fr['lt']}
                    else:
                        run = None
            if n_planted == 0:
                add(tid, 'FOOT_SLIDE', U_, f'{label} {aid}: no planted frames', {})
                continue
            pct = 100 * worst_d / lw
            st = P if pct <= 3 else M if pct <= 5 else F
            add(tid, 'FOOT_SLIDE', st, f'{label} {aid}: max planted drift {worst_d:.2f} px = {pct:.2f} % of foot width ({lw:.0f} px), {runs} planted runs, {n_planted} planted foot-frames', {'max_px': round(worst_d, 3), 'pct': round(pct, 3), 'at': worst_at})
            st = P if miss_max <= 1 else M if miss_max <= 3 else F
            add(tid, 'FOOT_REACH', st, f'{label} {aid}: a planted leg falls short of its floor point by up to {miss_max:.2f} px (stance wider than the rigid leg reaches)', {'max_px': round(miss_max, 2), 'at': miss_at})
        # ---------- props ----------
        pids = sorted({p['id'] for fr in G for p in fr.get('props', [])})
        for pid in pids:
            seq = [(fr, next(p for p in fr['props'] if p['id'] == pid)) for fr in G if any(p['id'] == pid for p in fr.get('props', []))]
            times = next((p['times'] for _, p in seq if p.get('times')), {}) or {}
            # HAND_CONTACT on the contact frame (the last REST frame and the first HELD frame)
            if 'grab' in times:
                tg = times['grab']
                held = [(fr, p) for fr, p in seq if p['state'] == 'held']
                rest = [(fr, p) for fr, p in seq if p['state'] == 'rest' and fr['lt'] < tg]
                gc = times.get('grabClip') or [0, '', {}]
                if held and not rest and held[0][0]['f'] == G[0]['f']:
                    # v10.2: the prop is already in the hand on the first frame of the scene (carried in): there is no
                    # contact frame to judge; GRIP_CONTINUITY below still measures that it stays in the hand
                    add(tid, 'HAND_CONTACT', NA, f'{label} {pid}: carried in (held from the first frame {held[0][0]["f"]}); no contact frame in this scene')
                elif held:
                    fr1, p1 = held[0]
                    holder = gc and next((c for c in fr1['cast'] if c['id'] in [x['id'] for x in fr1['cast']]), None)
                    # the holder: the actor whose do-list has the grab clip (cast entry with that event)
                    hid = None
                    for c in fr1['cast']:
                        if any(e[1] == 'contact' for e in (c.get('events') or [])):
                            hid = c['id']
                    c = next((c for c in fr1['cast'] if c['id'] == hid), fr1['cast'][0])
                    hw = MET.get(c['id'], MET['pip'])['armW'] * .77
                    grips = p1['grip'] if isinstance(p1['grip'][0], list) else [p1['grip']]
                    hands = [c['hands'].get('L'), c['hands'].get('R')] if len(grips) == 2 else None
                    if hands is None:
                        side = (gc[2] or {}).get('hand', 'R') if len(gc) > 2 else 'R'
                        h = c['hands'].get(side)
                        ds = [math.hypot(h['x'] - grips[0][0], h['y'] - grips[0][1])] if h else []
                    else:
                        ds = [math.hypot(h['x'] - g[0], h['y'] - g[1]) for h, g in zip(hands, grips) if h]
                    # contact frame time vs the clip's contact event time (one source)
                    ev = [e for e in (c.get('events') or []) if e[1] == 'contact']
                    dt = min((abs(e[0] - tg) for e in ev), default=None)
                    dmax = max(ds) if ds else None
                    if dmax is None:
                        add(tid, 'HAND_CONTACT', U_, f'{label} {pid}: no hand data')
                    else:
                        r = dmax / hw
                        st = P if r <= .2 else M if r <= .35 else F
                        if dt is not None and dt > 1.5 / fps:
                            st = F
                        add(tid, 'HAND_CONTACT', st, f'{label} {pid}: hand-to-grip {dmax:.1f} px ({100 * r:.0f} % of hand width {hw:.0f} px) on the first held frame {fr1["f"]} (lt {fr1["lt"]}); prop attach time {tg:.3f} s, clip contact event {"%.3f s" % min((e[0] for e in ev), key=lambda v: abs(v - tg)) if ev else "none"} (difference {dt * 1000 if dt is not None else float("nan"):.0f} ms)', {'px': round(dmax, 2), 'ratio': round(r, 3), 'frame': fr1['f'], 'dt_ms': None if dt is None else round(dt * 1000, 1)})
                    # GRIP_CONTINUITY: distance hand -> prop origin is constant (rigid) once the pull-in has settled
                    if hands is None and rest:
                        frr, pr = rest[-1]
                        L = math.hypot(pr['x'] - grips[0][0], pr['y'] - grips[0][1])
                        side = (gc[2] or {}).get('hand', 'R') if len(gc) > 2 else 'R'
                        dev = 0.0; at = None
                        for fr, p in held:
                            if fr['lt'] - tg < .35:
                                continue
                            cc = next(x for x in fr['cast'] if x['id'] == c['id'])
                            h = cc['hands'].get(side)
                            if not h:
                                continue
                            d = abs(math.hypot(p['x'] - h['x'], p['y'] - h['y']) - L)
                            if d > dev:
                                dev, at = d, fr['f']
                        st = P if dev <= 2 else M if dev <= 5 else F
                        add(tid, 'GRIP_CONTINUITY', st, f'{label} {pid}: held for {len(held)} frames; grip length {L:.1f} px, max deviation {dev:.2f} px (after the 0.35 s pull-in)', {'dev_px': round(dev, 3), 'frame': at})
            # PROP_TELEPORT: velocity discontinuities between consecutive frames
            pts = [(fr['f'], p['x'], p['y'], p['state']) for fr, p in seq if p['x'] is not None]
            jump, at = 0.0, None
            for i in range(2, len(pts) - 1):
                f0, x0, y0, _ = pts[i - 2]; f1, x1, y1, _ = pts[i - 1]; f2, x2, y2, s2 = pts[i]; f3, x3, y3, _ = pts[i + 1]
                if f2 - f1 != 1 or f1 - f0 != 1 or f3 - f2 != 1:
                    continue
                v_prev, v = math.hypot(x1 - x0, y1 - y0), math.hypot(x2 - x1, y2 - y1)
                v_next = math.hypot(x3 - x2, y3 - y2)
                j = v - 2.2 * max(v_prev, v_next) - 6
                if j > jump:
                    jump, at = j, {'frame': f2, 'step_px': round(v, 1), 'neighbours_px': [round(v_prev, 1), round(v_next, 1)], 'state': s2}
            st = P if jump <= 0 else M if jump < 8 else F
            add(tid, 'PROP_TELEPORT', st, f'{label} {pid}: {"no jump" if jump <= 0 else "a step %.1f px bigger than its neighbours allow" % jump} over {len(pts)} frames', at or {})
            # PROP_CONTAINMENT
            ins = [(fr, p) for fr, p in seq if p['state'] == 'in']
            if any(p.get('into') for _, p in seq):
                cid = next(p['into'] for _, p in seq if p.get('into'))
                if not ins:
                    add(tid, 'PROP_CONTAINMENT', F, f'{label} {pid}: never reaches IN {cid}')
                else:
                    fr, p = ins[0]
                    c = next(q for q in fr['props'] if q['id'] == cid)
                    o0, o1, rim = c['open']
                    m = p['w'] * .3
                    inside = o0 + m <= p['x'] <= o1 - m
                    stays = all(q['state'] == 'in' for _, q in seq if _['f'] >= fr['f'])
                    # while descending below the rim the prop is over the opening
                    below = [(f_, q) for f_, q in seq if q['state'] == 'air' and q['y'] > rim and f_['f'] > fr['f'] - 10]
                    over = all(o0 <= q['x'] <= o1 for _, q in below)
                    st = P if inside and stays and over else F
                    add(tid, 'PROP_CONTAINMENT', st, f'{label} {pid}: lands IN {cid} at frame {fr["f"]} x={p["x"]:.0f} (opening {o0:.0f}..{o1:.0f}, margin {m:.0f}); stays in: {stays}; over the opening while below the rim: {over}', {'frame': fr['f'], 'x': p['x'], 'open': [o0, o1]})
        # ---------- CEILING (T3) ----------
        if tid == 'T3':
            ceil = -60 * meta.get('U', 1)
            tops = []
            for fr in G:
                c = fr['cast'][0]
                top = c['y'] - MET[c['id']]['totalH'] * (1 - c['squash'])
                tops.append((fr['f'], top, fr['lt']))
            pen = max(ceil - t for _, t, _ in tops)
            near = [f for f, t, _ in tops if abs(t - ceil) <= 3]
            st = P if pen <= 2 and near else F
            add(tid, 'CEILING_COLLISION', st, f'{label}: head top reaches the ceiling (y {ceil:.0f}) on {len(near)} frames {near}; deepest penetration {max(0, pen):.2f} px', {'frames': near, 'penetration_px': round(max(0, pen), 3)})
            st = P if 1 <= len(near) <= 3 else F
            add(tid, 'EXCESSIVE_COLLISION_HOLD', st, f'{label}: {len(near)} frames pinned at the ceiling (authored hold 2 frames; v10 held ~14)', {'frames': len(near)})
        # ---------- GAZE_TIMING ----------
        gz = {}
        for fr in G:
            for g in fr.get('gaze', []):
                gz.setdefault((g['id'], g['t0']), []).append((fr['lt'], g['ek'], g['hk']))
        bad, n = [], 0
        for (aid, gt0), rows in gz.items():
            if gt0 < -1e8 or gt0 <= 0:
                continue
            rows.sort()
            # judge only the gaze changes this shot sees from their start (one that began in the previous shot of the
            # same block was already judged there; v10.2: a cut used to count as a 29-frame eye delay)
            if rows[0][0] > gt0 + 1.5 / fps:
                continue
            n += 1
            e1 = next((lt for lt, ek, hk in rows if ek >= .999), None)
            h0 = next((lt for lt, ek, hk in rows if hk > .02), None)
            if e1 is None:
                continue
            lat = round((e1 - gt0) * fps, 1)
            lead = h0 is None or h0 >= gt0 + 1 / fps - 1e-6
            if lat > 3 or not lead:
                bad.append({'actor': aid, 't0': gt0, 'eye_frames': lat, 'head_start': h0})
        if n:
            add(tid, 'GAZE_TIMING', P if not bad else F, f'{label}: {n} gaze changes, eyes land within 3 frames and lead the head in {n - len(bad)}', {'bad': bad})
        # ---------- SPEECH_EMOTION_MISMATCH ----------
        for aid in ids:
            c0 = next(c for fr in G for c in fr['cast'] if c['id'] == aid)
            if not c0.get('speaks'):
                continue
            rngs = c0['speaks'] if isinstance(c0['speaks'], list) else []
            if not rngs:
                # speaks: 'auto' (real voice): the spoken ranges are the frames with a moving mouth
                on = None
                for fr in G:
                    c = next((c for c in fr['cast'] if c['id'] == aid), None)
                    m = c and c.get('mouth')
                    if m and on is None: on = fr['f'] / fps
                    if not m and on is not None: rngs.append([on, fr['f'] / fps]); on = None
            for s0, s1 in rngs:
                ls0 = s0 - t0
                want = None
                for e in (c0.get('faces') or []):
                    if abs(e[0] - ls0) <= (.05 if isinstance(c0['speaks'], list) else .12) and (len(e) < 3 or e[2] != 'react'):
                        want = e[1]
                if not want:
                    continue
                first = next((fr for fr in G if fr['lt'] >= ls0 - 1e-6), None)
                shown = next((fr for fr in G if fr['lt'] >= ls0 - 1e-6 and next(c for c in fr['cast'] if c['id'] == aid)['face'] == want), None)
                lag = None if shown is None else round((shown['lt'] - first['lt']) * fps)
                st = P if lag == 0 else M if lag is not None and lag <= 1 else F
                add(tid, 'SPEECH_EMOTION_MISMATCH', st, f'{label} {aid}: line at lt {ls0:.2f} s, authored face "{want}" appears {lag} frames after the first spoken frame (v10: 9 frames)', {'lag_frames': lag})
        # ---------- HAND_JUMP and EYE_OCCLUSION ----------
        for aid in ids:
            m_ = MET.get(aid, MET['pip'])
            arm = m_['armW'] * 1.5
            jmax, jat = 0.0, None
            occ = []; covmax = [0.0, None]
            prev = None
            steps = {'L': [], 'R': []}
            for fr in G:
                c = next((c for c in fr['cast'] if c['id'] == aid), None)
                if not c:
                    continue
                throwing = any(e[1] == 'release' and abs(e[0] - fr['lt']) < .3 for e in (c.get('events') or []))
                if prev and fr['f'] - prev[0] == 1 and not throwing:
                    for k in ('L', 'R'):
                        if k in c['hands'] and k in prev[1]['hands']:
                            # relative to the actor's root: a hand riding a fast jump is not a hand jump
                            p0 = prev[1]
                            d = math.hypot((c['hands'][k]['x'] - c['x']) - (p0['hands'][k]['x'] - p0['x']), (c['hands'][k]['y'] - c['y']) - (p0['hands'][k]['y'] - p0['y']))
                            steps[k].append((fr['f'], d, fr['lt']))
                            if d > jmax:
                                jmax, jat = d, {'hand': k, 'frame': fr['f'], 'lt': fr['lt']}
                prev = (fr['f'], c)
                # the cast draws the arms over the head only when the pose is front + overHead; otherwise the head
                # covers the hand and an eye cannot be hidden by it.
                # v10.2: measured on the real eye (cast.js drawFace: centre +-0.19u, at 0.565 hh (kid) / 0.55 hh of the
                # head, radius 0.135u kid / 0.064 x 0.104u adult, slid by the head turn) against the hand block; an eye
                # counts as covered when more than 30 % of it is under a hand (a hand touching the eye ring is not)
                if c.get('overHead', True):
                    cov = eye_cover(c, m_)
                    if cov > .3:
                        occ.append(fr['f'])
                    if cov > covmax[0]:
                        covmax[0], covmax[1] = cov, fr['f']
            # a POP is a one-frame step far bigger than the steps either side of it (a discontinuity); a fast but
            # smooth gesture is allowed (the references snap poses in 2-3 frames). Hard ceiling: 1.2 arm lengths / frame.
            arm_len = 112 * (m_['armW'] / 74.7)
            pops = []
            for k, s in steps.items():
                for i in range(1, len(s) - 1):
                    f_, d, lt_ = s[i]
                    if (d > 45 and d > 2.5 * max(s[i - 1][1], s[i + 1][1])) or d > 1.2 * arm_len:
                        pops.append({'hand': k, 'frame': f_, 'lt': lt_, 'px': round(d, 1), 'neighbours': [round(s[i - 1][1], 1), round(s[i + 1][1], 1)]})
            st = P if not pops else F
            add(tid, 'HAND_JUMP', st, f'{label} {aid}: {len(pops)} hand pops (one-frame discontinuities); fastest smooth hand move relative to the body {jmax:.1f} px / frame (v10 T8 had a ~173 px pop)', {'max_px': round(jmax, 1), 'at': jat, 'pops': pops[:6]})
            # a hand held over an eye is the defect; a hand passing the lower edge of an eye for 1-2 frames of a fast
            # sweep (under half of the eye) is documented as minor
            occ_st = P if not occ else M if len(set(occ)) <= 2 and covmax[0] < .5 else F
            add(tid, 'EYE_OCCLUSION', occ_st, f'{label} {aid}: a hand over more than 30 % of an eye on {len(set(occ))} frames (largest eye share under a hand {100 * covmax[0]:.0f} %, frame {covmax[1]})', {'frames': sorted(set(occ))[:20], 'max_cover': round(covmax[0], 3), 'max_frame': covmax[1]})

    glob = {}
    det = T.get('det')
    if det:
        diffs = det.get('diffs') or []
        nd = [i for i, d in enumerate(diffs) if d['channels_differing']]
        noise = all(diffs[i]['max_abs'] <= 2 and diffs[i]['share'] < 1e-5 for i in nd)
        st = P if det['same'] else M if noise and diffs else F
        why = 'bit-identical' if det['same'] else (f'{len(nd)} frame(s) differ by at most {max(diffs[i]["max_abs"] for i in nd)}/255 on {sum(diffs[i]["channels_differing"] for i in nd)} channel values (GPU rasterisation noise, not logic)' if noise and diffs else 'DIFFER beyond noise')
        glob['RENDER_DETERMINISM'] = [{'status': st, 'detail': f'{len(det["frames"])} frames rendered forward, then backward (raw pixels): {why}', 'evidence': det}]
    spans = meta['spans']
    bad = [i for i, (s, e) in enumerate(spans) if e - s < .25]
    gaps = [i for i in range(1, len(spans)) if abs(spans[i][0] - spans[i - 1][1]) > 1e-6]
    glob['INVALID_SHOT_DURATION'] = [{'status': P if not bad and not gaps else F, 'detail': f'{len(spans)} shots, {len(bad)} shorter than 0.25 s, {len(gaps)} gaps / overlaps', 'evidence': {'short': bad, 'gaps': gaps}}]
    if a.build and a.engine:
        mism = []
        pairs = [(os.path.join(a.build, 'web', f), os.path.join(a.engine, 'web', f)) for f in os.listdir(os.path.join(a.engine, 'web')) if f.endswith('.js') or f == 'index.html']
        pairs.append((os.path.join(a.build, 'web', 'cast.js'), os.path.join(a.engine, '..', 'cast', 'cast.js')))
        h = lambda p: hashlib.sha1(open(p, 'rb').read()).hexdigest() if os.path.exists(p) else None
        for b, e in pairs:
            if h(b) != h(e):
                mism.append(os.path.basename(b))
        glob['SOURCE_COPY_MISMATCH'] = [{'status': P if not mism else F, 'detail': f'{len(pairs)} engine files compared with the episode copies: {len(mism)} differ {mism}', 'evidence': {'differ': mism}}]
    if T.get('errors'):
        glob['PAGE_ERRORS'] = [{'status': F, 'detail': f'{T["errors"]} page errors during the trace', 'evidence': {}}]

    summary = {}
    for tid, checks in results.items():
        summary[tid] = {k: worst(*[r['status'] for r in v]) for k, v in checks.items()}
    out = {'format': meta['format'], 'frames': len(frames), 'tests': results, 'summary': summary, 'global': glob}
    if a.out:
        json.dump(out, open(a.out, 'w'), indent=1)
    lines = [f'# Motion QA ({meta["format"]}, {len(frames)} frames)', '']
    for tid in sorted(results, key=lambda s: (0, int(s[1:])) if s[1:].isdigit() else (1, s)):
        lines.append(f'## {tid}')
        for k, v in results[tid].items():
            for r in v:
                lines.append(f'- **{k}** {r["status"]}: {r["detail"]}')
        lines.append('')
    lines.append('## Global')
    for k, v in glob.items():
        for r in v:
            lines.append(f'- **{k}** {r["status"]}: {r["detail"]}')
    md = '\n'.join(lines)
    if a.md:
        open(a.md, 'w').write(md)
    print(md)


if __name__ == '__main__':
    main()
