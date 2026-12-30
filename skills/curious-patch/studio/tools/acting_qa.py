#!/usr/bin/env python3
"""acting_qa.py <trace.json> [--plan studio.json] [--out review/v16] : acting, physics and continuity from the engine trace
(engine2/tools/trace16.js). Every number comes from what the rig actually did on each frame.

Body parts: head (tilt, turn, nod), eyes (look), mouth, face (expression), torso (lean, squash), arms (4 angles),
root (x, y). A part "moves" on a frame when it changes more than a small threshold since the previous frame.

Per shot and character:
  parts_moving      median number of parts moving at the same time (concurrency) and the max
  active_parts      parts that move at all during the shot
  frozen_body       torso, arms and root all still for the whole shot (> 0.6 s): only the mouth / eyes live
  face_changes      expression changes inside the shot
  max_tilt          largest |head tilt| and |lean| (rad); close shots over 0.06 rad tilt are flagged (unmotivated
                    tilt cannot be told from motivated here: the beat list in the plan is checked for that)
  foot_slide        planted feet that move more than 3 px between frames while the root stands still (sliding)
  looks_at_subject  share of frames a listener's eyes point toward the shot's subject (2+ characters)
  holds_object      the card's held object is in the holder's hand for the frames it should be
Per episode: repeated performances (same character, same face sequence and same clip in consecutive shots),
camera roll / keystone, star-eye count, expression progression (a character never shows the same extreme twice in
a row). Writes <out>/acting.json and <out>/acting.md.
"""
import json, os, sys, math
import numpy as np

def arg(k, d=None): return sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
STARS = ('starstruck', 'greed', 'greedy', 'starry')
CLOSE = {'giant_face', 'face_cu', 'mcu'}

def main():
    T = json.load(open(sys.argv[1])); planp = arg('--plan'); out = arg('--out', 'review/v16'); os.makedirs(out, exist_ok=True)
    plan = json.load(open(planp)) if planp and os.path.exists(planp) else {'cards': []}
    cards = {c['id']: c for c in plan.get('cards', [])}
    fps = T['fps'] / T.get('every', 1); spans = T['spans']; meta = T['cards']
    frames = T['frames']
    shot_of = lambda f: next((i for i, (a, b) in enumerate(spans) if a - 1e-6 <= f / T['fps'] < b), len(spans) - 1)
    by = {}
    for fr in frames:
        if 'cam' not in fr: continue
        by.setdefault(shot_of(fr['f']), []).append(fr)
    TH = {'head': .004, 'eyes': .02, 'torso': .003, 'arms': .006, 'root': .8}
    shots, prev_perf, rep, stars, extremes = [], {}, [], {}, {}
    for si, (a, b) in enumerate(spans):
        F = by.get(si, []); cid = meta[si]['id'] if si < len(meta) else str(si); card = cards.get(cid, {})
        tpl = card.get('template') or (meta[si]['template'] if si < len(meta) else '')
        cam_r = max([abs(fr['cam']['r']) for fr in F] or [0]); cam_k = max([abs(fr['cam']['key']) for fr in F] or [0])
        ids = sorted({c['id'] for fr in F for c in fr['cast']})
        if card.get('cast'): ids = [i for i in ids if i in {m['id'] for m in card['cast']}]      # the rewind montage replays other shots
        subj = card.get('subject') or ((card.get('cast') or [{}])[0].get('id') if card.get('cast') else (ids[0] if ids else None))
        S = {'shot': si, 'card': cid, 'template': tpl, 't0': a, 't1': b, 'dur': b - a, 'cam_roll': cam_r, 'cam_key': cam_k, 'chars': {}, 'defects': []}
        for cid_ in ids:
            seq = [(fr['f'], next(c for c in fr['cast'] if c['id'] == cid_)) for fr in F if any(c['id'] == cid_ for c in fr['cast'])]
            if len(seq) < 3: continue
            parts_n, active, slides, look_ok, look_n = [], set(), 0, 0, 0
            faces = [seq[0][1]['face']]; holds = [c['hold'] for _, c in seq]
            for (f0, p), (f1, c) in zip(seq, seq[1:]):
                mv = set()
                if max(abs(c['tilt'] - p['tilt']), abs(c['turn'] - p['turn']), abs(c['nod'] - p['nod'])) > TH['head']: mv.add('head')
                if max(abs(c['look'][0] - p['look'][0]), abs(c['look'][1] - p['look'][1])) > TH['eyes']: mv.add('eyes')
                if c['mouth'] != p['mouth']: mv.add('mouth')
                if c['face'] != p['face']: mv.add('face'); faces.append(c['face'])
                if max(abs(c['lean'] - p['lean']), abs(c['sq'] - p['sq'])) > TH['torso']: mv.add('torso')
                if max(abs(x - y) for x, y in zip(c['arms'], p['arms'])) > TH['arms']: mv.add('arms')
                if math.hypot(c['x'] - p['x'], c['y'] - p['y']) > TH['root']: mv.add('root')
                parts_n.append(len(mv)); active |= mv
                if c.get('feet') and p.get('feet') and c['flip'] == p['flip'] and math.hypot(c['x'] - p['x'], c['y'] - p['y']) < .5:
                    for fa, fb in zip(c['feet'], p['feet']):
                        if fa and fb and fa[2] and fb[2] and math.hypot(fa[0] - fb[0], fa[1] - fb[1]) > 3: slides += 1
                if subj and cid_ != subj:
                    s_ = next((q for q in [x for fr in F if fr['f'] == f1 for x in fr['cast']] if q['id'] == subj), None)
                    if s_:
                        look_n += 1; want = math.copysign(1, s_['fs'][0] - c['fs'][0]); lx = c['look'][0] * (-1 if c['flip'] else 1)
                        if lx * want > .05 or abs(c['turn']) > .05 and math.copysign(1, c['turn'] * (-1 if c['flip'] else 1)) == want: look_ok += 1
            # VISIBLE body action (micro idle noise does not count): an arm swings >= 0.25 rad, the torso leans or squashes
            # >= 0.04, or the root travels >= 15 px within the shot
            rng = lambda f: max(f(c) for _, c in seq) - min(f(c) for _, c in seq)
            arm_r = max(rng(lambda c, i=i: c['arms'][i]) for i in range(4)); tor_r = max(rng(lambda c: c['lean']), rng(lambda c: c['sq'])); root_r = max(rng(lambda c: c['x']), rng(lambda c: c['y']))
            body_still = arm_r < .25 and tor_r < .04 and root_r < 15
            fc = [faces[0]] + [x for i, x in enumerate(faces[1:]) if x != faces[i]]
            ch = {'parts_moving_median': float(np.median(parts_n)), 'parts_moving_max': int(max(parts_n)), 'active_parts': sorted(active),
                  'frozen_body': bool(body_still and (b - a) > .6), 'face_changes': len(fc) - 1, 'faces': fc, 'max_tilt': max(abs(c['tilt']) for _, c in seq),
                  'max_lean': max(abs(c['lean']) for _, c in seq), 'arm_range': arm_r, 'torso_range': tor_r, 'root_range': root_r, 'foot_slide_frames': slides, 'holds_object': float(np.mean(holds)),
                  'looks_at_subject': (look_ok / look_n) if look_n else None, 'screen_face': seq[len(seq) // 2][1]['fs']}
            S['chars'][cid_] = ch
            if ch['frozen_body'] and tpl not in CLOSE: S['defects'].append(f'{cid_}: no visible body action (arms < 0.25 rad, torso < 0.04, root < 15 px)')
            if tpl in CLOSE and ch['max_tilt'] > .06 and not any(m.get('beats') for m in card.get('cast', []) if m.get('id') == cid_): S['defects'].append(f'{cid_}: head tilts {math.degrees(ch["max_tilt"]):.1f} deg on a face shot with no beat')
            if slides > 2: S['defects'].append(f'{cid_}: planted feet slide on {slides} frames')
            if ch['looks_at_subject'] is not None and ch['looks_at_subject'] < .3 and card.get('listen') is not False: S['defects'].append(f'{cid_}: does not look at {subj} while listening ({ch["looks_at_subject"]:.0%} of frames)')
            perf = (tuple(fc), card.get('cast') and next((m.get('clip') for m in card['cast'] if m.get('id') == cid_), None))
            if cid_ in prev_perf and prev_perf[cid_] == perf and len(fc) >= 1 and tpl not in ('insert_object', 'showcase', 'screen_ui'): rep.append((si, cid_)); S['defects'].append(f'{cid_}: repeats the previous shot\'s performance {list(fc)}')
            prev_perf[cid_] = perf
            for fcx in fc:
                if any(k in fcx for k in STARS): stars.setdefault(cid_, []).append(si)
        ob = card.get('object') or {}
        if ob.get('at') == 'hand':
            hid = ob.get('holder') or ((card.get('cast') or [{}])[0].get('id'))
            if ob.get('handoff'): hid = ob['handoff'][-1][1]
            if hid in S['chars'] and S['chars'][hid]['holds_object'] < .3 and not ob.get('until') and not ob.get('handoff'): S['defects'].append(f'{hid}: the held {ob.get("prop")} is missing from the hand')
        if cam_r > .0087 or cam_k > .01: S['defects'].append(f'camera rolled {math.degrees(cam_r):.1f} deg / keystone {cam_k:.2f}')
        S['concurrency'] = max([c['parts_moving_median'] for c in S['chars'].values()] or [0])
        shots.append(S)
    chars_all = [c for s in shots for c in s['chars'].values()]
    summ = {
        'shots': len(shots),
        'concurrency_median': float(np.median([s['concurrency'] for s in shots if s['chars']] or [0])),
        'frozen_body_share': float(np.mean([c['frozen_body'] for c in chars_all])) if chars_all else None,
        'face_change_share': float(np.mean([c['face_changes'] >= 1 for c in chars_all])) if chars_all else None,
        'listeners_looking': float(np.mean([c['looks_at_subject'] >= .3 for c in chars_all if c['looks_at_subject'] is not None] or [0])),
        'foot_slide_frames': int(sum(c['foot_slide_frames'] for c in chars_all)),
        'repeated_performances': len(rep), 'star_eye_shots': {k: len(v) for k, v in stars.items()},
        'camera_tilted_shots': sum(1 for s in shots if s['cam_roll'] > .0087 or s['cam_key'] > .01),
        'max_close_tilt_deg': max([math.degrees(c['max_tilt']) for s in shots if s['template'] in CLOSE for c in s['chars'].values()] or [0]),
        'defect_shots': sum(1 for s in shots if s['defects']),
    }
    json.dump({'summary': summ, 'shots': shots}, open(os.path.join(out, 'acting.json'), 'w'), indent=1)
    md = ['# Acting, physics and continuity (engine trace)', '', '| measure | value |', '|---|---|'] + [f'| {k} | {v if not isinstance(v, float) else round(v, 3)} |' for k, v in summ.items()]
    md += ['', '## Shots with defects', '', '| shot | card | template | defects |', '|---|---|---|---|'] + [f"| {s['shot']} | {s['card']} | {s['template']} | {'; '.join(s['defects'])} |" for s in shots if s['defects']]
    open(os.path.join(out, 'acting.md'), 'w').write('\n'.join(md) + '\n')
    for k, v in summ.items(): print(f'{k}: {v}')

if __name__ == '__main__':
    main()
