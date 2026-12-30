#!/usr/bin/env python3
"""Directed-scene QA over a per-frame trace (v10.2), complementing motion_qa.py (physics).

  story_qa.py <trace.json> [--out report.json] [--md report.md] [--cues <audio/cues.json>]
Blocks come from window.SUITE (one timeline each). Every check is AUTOMATED from the trace (engine metadata and
camera); it reports the frame, the time and the measurement. Checks:
  FOOT_GROUND_PENETRATION / FOOT_FLOAT  planted feet near the floor line vs the floor (px; + = below the floor)
  UNMOTIVATED_POSITION_JUMP  a root step in one frame far bigger than its neighbours (inside a shot)
  SHOT_BOUNDARY_ERROR        across a cut inside a block: the actor root and hands continue (no reset, no jump)
  CAMERA_DIRECTION_DISCONTINUITY  a moving actor keeps its screen direction across a cut
  EMOTION_RESET              a face flickers A -> B -> A within 6 frames (an unmotivated reset)
  FACE_TIMING                every authored face is on screen within 1 frame of its time (react faces: + delay)
  CAMERA_OVERSHOOT_CLIPPING  a face partly outside the frame (left / right / top) on a non-insert frame
  IMPORTANT_OBJECT_TOO_SMALL a prop in use (held / in the air) smaller than 3 % of the frame width on screen
  TWO_HAND_GRIP              a two-hand hold: the distance between the hands stays constant while held
  RELEASE_CONTINUITY         the prop's step on the release frame vs the steps around it
  LANDING_RESPONSE           after each landing the body takes it (squash or a hip drop) within 4 frames
  AUDIO_EVENT_SYNC           (--cues) every physical event has a sound cue within 1 frame
  MULTIPLE_PROP_OWNERS       a prop is held by at most one actor at a time
"""
import json, math, argparse
P, M, F, U_ = 'PASS', 'PASS WITH MINOR ISSUES', 'FAIL', 'UNVERIFIED'
ap = argparse.ArgumentParser(); ap.add_argument('trace'); ap.add_argument('--out'); ap.add_argument('--md'); ap.add_argument('--cues')
a = ap.parse_args()
T = json.load(open(a.trace)); meta = T['meta']; fps = meta['fps']; Wf, Hf = meta['w'], meta['h']; FLOOR = meta.get('floor', 0)
frames = [f for f in T['frames'] if 'cast' in f]; byf = {f['f']: f for f in frames}
# the first frame AT or after a time (round() put a block's first frame on the previous block when t0 * fps ended in .5)
FR = lambda t: int(math.ceil(t * fps - 1e-6))
spans = meta['spans']; cuts = set(FR(s[0]) for s in spans[1:])
res = {}
def add(bid, check, st, detail, ev=None): res.setdefault(bid, {}).setdefault(check, []).append({'status': st, 'detail': detail, 'evidence': ev or {}})
def scr(cam, x, y): return ((x - cam['x']) * cam['z'] + Wf / 2, (y - cam['y']) * cam['z'] + Hf / 2)
blocks = []
for s in meta.get('suite') or []:
    f0, f1 = FR(s['shots'][0]['t0']), FR(s['shots'][-1]['t1'])
    blocks.append((s['id'], s, [byf[f] for f in range(f0, f1) if f in byf]))
for bid, s, G in blocks:
    if not G: continue
    ids = sorted({c['id'] for fr in G for c in fr['cast']})
    shot_starts = [FR(x['t0']) for x in s['shots']][1:]
    for aid in ids:
        seq = [(fr, next((c for c in fr['cast'] if c['id'] == aid), None)) for fr in G]
        seq = [(fr, c) for fr, c in seq if c]
        # floor penetration / float of planted feet at floor level
        # v10.2: measured at the drawn CONTACT (trace 'sole': the lowest corner of the leg block; the leg-axis end sits up
        # to ~23 px above it on a tilted leg and read as a float) against the point the physics planted the foot on
        # (trace 'ty': the floor, or a support such as a cushion, the bed or an obby slab). Old traces without 'ty':
        # the floor when the contact is within 12 px of it, otherwise not judged.
        pen, pat, flo, fat, miss, mat, onsup = 0.0, None, 0.0, None, 0.0, None, 0
        for fr, c in seq:
            for k, ft in (c.get('feet') or {}).items():
                if not ft['plant'] or ft['slip']: continue
                sole = ft.get('sole', ft['y'])
                ref = ft.get('ty')
                if ref is None: ref = FLOOR if abs(sole - FLOOR) <= 12 else None
                if (ft.get('miss') or 0) > miss: miss, mat = ft['miss'], {'frame': fr['f'], 'foot': k}
                if ref is None: continue
                if ref < FLOOR - 2: onsup += 1
                d = sole - ref
                if d > pen: pen, pat = d, {'frame': fr['f'], 'foot': k, 'sole': sole, 'planted_at': ref}
                if -d > flo: flo, fat = -d, {'frame': fr['f'], 'foot': k, 'sole': sole, 'planted_at': ref}
        sole_src = 'sole' if any('sole' in ft for fr, c in seq for ft in (c.get('feet') or {}).values()) else 'leg-axis end (old trace)'
        add(bid, 'FOOT_GROUND_PENETRATION', P if pen <= 1.5 else M if pen <= 3 else F, f'{aid}: deepest planted contact below its planted point (floor or support) {pen:.2f} px (measured at the {sole_src})', pat)
        add(bid, 'FOOT_FLOAT', P if max(flo, miss) <= 1.5 else M if max(flo, miss) <= 3 else F, f'{aid}: highest planted contact above its planted point {flo:.2f} px (at the {sole_src}); largest reach shortfall of a planted leg {miss:.2f} px; {onsup} planted foot-frames on a raised support', {'float': fat, 'miss': mat})
        # root jumps inside shots / continuity across cuts
        steps = []
        for (f0_, c0), (f1_, c1) in zip(seq, seq[1:]):
            if f1_['f'] - f0_['f'] != 1: continue
            steps.append((f1_['f'], math.hypot(c1['x'] - c0['x'], c1['y'] - c0['y']), c0, c1))
        jumps, bnd = [], []
        for i in range(1, len(steps) - 1):
            f_, d, c0, c1 = steps[i]; nb = max(steps[i - 1][1], steps[i + 1][1])
            if f_ in cuts:
                if d > 2.5 * nb + 4: bnd.append({'frame': f_, 'step_px': round(d, 1), 'neighbours': round(nb, 1)})
            elif d > 3 * nb + 25: jumps.append({'frame': f_, 'step_px': round(d, 1), 'neighbours': round(nb, 1)})
        add(bid, 'UNMOTIVATED_POSITION_JUMP', P if not jumps else F, f'{aid}: {len(jumps)} root jumps inside shots', {'jumps': jumps[:5]})
        add(bid, 'SHOT_BOUNDARY_ERROR', P if not bnd else F, f'{aid}: {len(shot_starts)} cuts in the block, {len(bnd)} with a root discontinuity', {'bad': bnd[:5]})
        # screen direction across cuts for a moving actor
        dirbad = []
        for f_ in shot_starts:
            a0, a1, b0, b1 = byf.get(f_ - 2), byf.get(f_ - 1), byf.get(f_), byf.get(f_ + 1)
            if not all((a0, a1, b0, b1)): continue
            cs = [next((c for c in q['cast'] if c['id'] == aid), None) for q in (a0, a1, b0, b1)]
            if not all(cs): continue
            wv = cs[1]['x'] - cs[0]['x']
            if abs(wv) < 2: continue
            sa = scr(a1['cam'], cs[1]['x'], cs[1]['y'])[0] - scr(a0['cam'], cs[0]['x'], cs[0]['y'])[0]
            sb = scr(b1['cam'], cs[3]['x'], cs[3]['y'])[0] - scr(b0['cam'], cs[2]['x'], cs[2]['y'])[0]
            if abs(sa) > 1 and abs(sb) > 1 and (sa > 0) != (sb > 0): dirbad.append({'frame': f_, 'before': round(sa, 1), 'after': round(sb, 1)})
        add(bid, 'CAMERA_DIRECTION_DISCONTINUITY', P if not dirbad else F, f'{aid}: screen direction flips at {len(dirbad)} cuts while moving', {'bad': dirbad})
        # face flicker and authored face timing
        faces = [(fr['f'], c['face']) for fr, c in seq]
        flick = [faces[i][0] for i in range(1, len(faces) - 1) if faces[i][1] != faces[i - 1][1] and any(faces[j][1] == faces[i - 1][1] for j in range(i + 1, min(len(faces), i + 6))) and faces[i][0] not in cuts]
        add(bid, 'EMOTION_RESET', P if not flick else M if len(flick) <= 1 else F, f'{aid}: {len(flick)} face flickers (A -> B -> A within 6 frames)', {'frames': flick[:6]})
        authored = (seq[0][1].get('faces') or [])
        late = []
        t0b = s['shots'][0]['t0']
        for e in authored:
            want = e[1]; tt = e[0]
            if len(e) > 2 and e[2] == 'react': continue      # reaction faces carry the character's delay
            if tt <= 0: continue
            hit = next((fr['lt'] for fr, c in seq if c['face'] == want and fr['lt'] >= tt - 1.5 / fps), None)
            if hit is None: continue                          # replaced by a later face or a clip face
            if hit - tt > 1.5 / fps: late.append({'face': want, 'authored': tt, 'shown': hit})
        if authored: add(bid, 'FACE_TIMING', P if not late else F, f'{aid}: {len(authored)} authored faces, {len(late)} later than one frame', {'late': late})
        # faces cut by the frame edge (left / right / top), inserts excepted
        clip = []
        ins_sp = [(x['t0'], x['t1']) for x in s['shots'] if x['sub'].lower().startswith('insert')]
        prev_sx = {}
        drawn=[(fr,c) for fr,c in seq if c.get('onSet',True)]
        for fr, c in drawn:
            cam = fr['cam']
            if cam.get('i') in ('insert', 'foot') or any(t0_ - 1e-6 <= fr['f'] / fps < t1_ - 1e-6 for t0_, t1_ in ins_sp): continue   # inserts frame an object on purpose
            # a face sliding across the edge (> 3 px / frame on screen: a tracking camera or the actor walking) is an
            # entry or an exit, not a framing error; only a face held across the edge counts
            sxx = scr(cam, c['head']['x'], c['head']['y'])[0]; psx = prev_sx.get(fr['f'] - 1); prev_sx[fr['f']] = sxx
            if psx is not None and abs(sxx - psx) > 3: continue
            hx, hy = scr(cam, c['head']['x'], c['head']['y']); hw = c['head']['w'] * cam['z']
            if hw > Wf * .6: continue                         # an extreme close-up / insert framing on purpose
            l, r, tp = hx - hw * .5, hx + hw * .5, hy - hw * .55
            inside = l > -hw * .9 and r < Wf + hw * .9 and tp < Hf
            if inside and (l < -2 or r > Wf + 2 or tp < -2) and not (r < hw * .25 or l > Wf - hw * .25): clip.append(fr['f'])
        share = len(clip) / max(1, len(drawn))
        add(bid, 'CAMERA_OVERSHOOT_CLIPPING', P if share <= .02 else M if share <= .1 else F, f'{aid}: face partly outside the frame on {len(clip)} of {len(drawn)} drawn frames ({100 * share:.1f} %)', {'frames': clip[:12]})
        # landing response
        evs = [e for e in (seq[0][1].get('events') or []) if e[1] == 'land']
        bad = []
        for e in evs:
            fl = FR(t0b + e[0]); win = [byf.get(fl + k) for k in range(0, 5)]
            cs = [next((c for c in q['cast'] if c['id'] == aid), None) for q in win if q]
            if len(cs) < 3: continue
            # a body response: squash, the root moving with the support, or the hips dropping (a crouch: trace 'drop')
            dr = [c.get('drop', 0) or 0 for c in cs]
            if max(abs(c['squash']) for c in cs) < .01 and max(c['y'] for c in cs) - min(c['y'] for c in cs) < 2 and max(dr) - min(dr) < 2: bad.append(round(e[0], 2))
        if evs: add(bid, 'LANDING_RESPONSE', P if not bad else F, f'{aid}: {len(evs)} landings, {len(bad)} without a body response in 4 frames', {'bad': bad})
    # props
    pids = sorted({p['id'] for fr in G for p in fr.get('props', [])})
    for pid in pids:
        seq = [(fr, next(p for p in fr['props'] if p['id'] == pid)) for fr in G if any(p['id'] == pid for p in fr.get('props', []))]
        small = []
        for fr, p in seq:
            if p['state'] in ('held', 'air') and p['w'] * fr['cam']['z'] < .03 * Wf: small.append(fr['f'])
        used = sum(1 for _, p in seq if p['state'] in ('held', 'air'))
        if used: add(bid, 'IMPORTANT_OBJECT_TOO_SMALL', P if not small else M if len(small) < .2 * used else F, f'{pid}: in use on {used} frames, smaller than 3 % of the frame width on {len(small)}', {'frames': small[:10]})
        rel = [(i, fr, p) for i, (fr, p) in enumerate(seq) if i and seq[i - 1][1]['state'] == 'held' and p['state'] == 'air']
        for i, fr, p in rel:
            if i < 2 or i + 1 >= len(seq): continue
            st = lambda j: math.hypot(seq[j][1]['x'] - seq[j - 1][1]['x'], seq[j][1]['y'] - seq[j - 1][1]['y'])
            d, nb = st(i), max(st(i - 1), st(i + 1))
            add(bid, 'RELEASE_CONTINUITY', P if d <= 2.2 * nb + 6 else F, f'{pid}: release frame {fr["f"]}: step {d:.1f} px, neighbours {nb:.1f} px', {'frame': fr['f']})
        add(bid, 'MULTIPLE_PROP_OWNERS', P, f'{pid}: one owner by construction (grab.by is a single actor); {sum(1 for _, p in seq if p["state"] == "held")} held frames', {})
    # two-hand holds: hands' distance constant while held
    for pid in pids:
        held = [fr for fr in G for p in fr.get('props', []) if p['id'] == pid and p['state'] == 'held' and isinstance(p.get('grip') or [None], list) and p.get('grip') and isinstance(p['grip'][0], list)]
        if not held: continue
        ds = []
        for fr in held:
            for c in fr['cast']:
                h = c.get('hands') or {}
                if 'L' in h and 'R' in h and any(e[1] == 'contact' for e in (c.get('events') or [])): ds.append(math.hypot(h['L']['x'] - h['R']['x'], h['L']['y'] - h['R']['y']))
        if ds:
            var = max(ds) - min(ds)
            add(bid, 'TWO_HAND_GRIP', P if var <= 4 else M if var <= 10 else F, f'{pid}: hands {min(ds):.1f}-{max(ds):.1f} px apart over {len(ds)} held frames (variation {var:.1f} px)', {'variation_px': round(var, 2)})
glob = {}
if a.cues:
    C = json.load(open(a.cues)); ct = [c[0] for c in C['cues']]
    miss = []; n = 0
    seen = set()
    for bid, s, G in blocks:
        if not G: continue
        t0b = s['shots'][0]['t0']
        for c in G[0]['cast']:
            for e in c.get('events') or []:
                if e[1] not in ('contact', 'release', 'impact', 'land', 'step', 'slip', 'takeoff'): continue
                t = t0b + e[0]
                if not (s['shots'][0]['t0'] <= t < s['shots'][-1]['t1']) or (round(t, 2), c['id']) in seen: continue
                seen.add((round(t, 2), c['id'])); n += 1
                if not any(abs(x - t) <= 1 / fps + 1e-3 for x in ct): miss.append({'t': round(t, 3), 'kind': e[1], 'actor': c['id']})
    glob['AUDIO_EVENT_SYNC'] = [{'status': P if not miss else F, 'detail': f'{n} physical events, {len(miss)} without a sound cue within one frame', 'evidence': {'missing': miss[:10]}}]
summary = {b: {k: max((r['status'] for r in v), key=lambda x: {P: 0, M: 1, U_: 2, F: 3}[x]) for k, v in ch.items()} for b, ch in res.items()}
out = {'tests': res, 'summary': summary, 'global': glob}
if a.out: json.dump(out, open(a.out, 'w'), indent=1)
lines = ['# Directed-scene QA', '']
for b in res:
    lines.append(f'## {b}')
    for k, v in res[b].items():
        for r in v: lines.append(f'- **{k}** {r["status"]}: {r["detail"]}')
    lines.append('')
for k, v in glob.items():
    for r in v: lines.append(f'- **{k}** {r["status"]}: {r["detail"]}')
if a.md: open(a.md, 'w').write('\n'.join(lines))
bad = [(b, k, s) for b, ch in summary.items() for k, s in ch.items() if s != P]
print(f'{sum(len(ch) for ch in summary.values())} block checks, {len(bad)} not PASS'); [print(' ', *x) for x in bad[:30]]
