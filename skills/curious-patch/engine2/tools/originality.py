#!/usr/bin/env python3
"""Episode originality record (V11): compare a new production with earlier Curious Patch productions, by picture and
by plan. Run with kit/.venv/bin/python (OpenCV).

  originality.py <episode> [--against <episode|mp4> ...] [--every 1.0]

Picture: one frame every --every seconds from <episode>/<name>.mp4 (or the storyboard stills when there is no render
yet) is reduced to a 64-bit difference hash and a colour layout, then matched with the frames of every earlier
production. A close pair (hash distance <= 10 of 64 and a similar colour layout) is a SIMILARITY REQUIRING REVIEW, not a
verdict: the same sofa in a new composition is fine, the same composition with a new colour is not.
Plan: locations, props, assets, camera-intent sequences (3-grams), transitions and beat text are compared with every
earlier plan.json.
Default "earlier productions": the regression fixtures and every production with a plan.json or MP4 under reels/,
.work/v10_*/episodes and .work/v11/productions (shallow).
Writes <episode>/review/originality.json and ORIGINALITY.md (with a side-by-side sheet of the flagged pairs).
The record lists what the plan says is intentionally recurring (concept.recurring_motifs) apart from accidental repeats.
"""
import glob, json, os, re, sys, difflib
import numpy as np
import cv2

TOOLS = os.path.dirname(os.path.realpath(__file__))
E2 = os.path.dirname(TOOLS)
CPDIR = os.path.dirname(E2)
ROOT = os.path.dirname(os.path.dirname(CPDIR))
HASH_CLOSE, COLOR_CLOSE = 10, .12


def frames_of(path, every):
    """[(t, bgr small)] from an mp4, or from a folder of stills"""
    out = []
    if os.path.isdir(path):
        for f in sorted(glob.glob(os.path.join(path, 's_*.jpg')))[:80]:
            im = cv2.imread(f)
            if im is not None:
                m = re.search(r's_([\d.]+)', f)
                out.append((float(m.group(1)) if m else len(out), im))
        return out
    cap = cv2.VideoCapture(path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30
    n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    step = max(1, int(round(every * fps)))
    for k in range(int(.2 * fps), n, step):
        cap.set(cv2.CAP_PROP_POS_FRAMES, k)
        ok, im = cap.read()
        if ok:
            out.append((round(k / fps, 2), cv2.resize(im, (im.shape[1] // 4, im.shape[0] // 4), interpolation=cv2.INTER_AREA)))
    cap.release()
    return out


def dhash(im):
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    g = cv2.resize(g, (9, 8), interpolation=cv2.INTER_AREA)
    return (g[:, 1:] > g[:, :-1]).flatten()


def layout(im):
    """4x4 grid of mean Lab colours, scaled 0..1"""
    lab = cv2.cvtColor(cv2.resize(im, (4, 4), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2LAB).astype(np.float32) / 255
    return lab.flatten()


def sig(frames):
    return [(t, dhash(im), layout(im), im) for t, im in frames]


def mp4_of(ep):
    if ep.endswith('.mp4'):
        return ep
    name = os.path.basename(os.path.normpath(ep))
    for c in [os.path.join(ep, 'deliver', name + '.mp4'), os.path.join(ep, name + '.mp4')] + sorted(glob.glob(os.path.join(ep, '*.mp4'))):
        if os.path.exists(c) and not c.endswith(('silent.mp4', '.part.mp4')):
            return c
    st = os.path.join(ep, 'stills')
    return st if os.path.isdir(st) else None


def default_against(ep):
    c = set()
    for g in ['reels/*', '.work/v10_*/episodes/*', '.work/v11/productions/*', '.work/v11/productions/*/*', '.work/v11/phase0/regression_baseline/*']:
        for d in glob.glob(os.path.join(ROOT, g)):
            if os.path.isdir(d) and os.path.realpath(d) != os.path.realpath(ep) and (glob.glob(os.path.join(d, '*.mp4')) or os.path.exists(os.path.join(d, 'plan.json'))):
                c.add(d)
    for d in glob.glob(os.path.join(E2, 'test', 'story_*')):
        c.add(d)
    return sorted(c)


def plan_feats(d):
    p = os.path.join(d, 'plan.json') if os.path.isdir(d) else None
    if not p or not os.path.exists(p):
        return None
    P = json.load(open(p))
    sc = P.get('scenes') or []
    intents = []
    for s in sc:
        for b in s.get('beats') or []:
            cam = b.get('camera')
            it = cam.get('intent') if isinstance(cam, dict) else (cam.split()[0] if isinstance(cam, str) and cam else '')
            intents.append(re.sub(r'[^A-Za-z]', '', it or ''))
    return {
        'title': (P.get('episode') or {}).get('title', os.path.basename(d)),
        'locations': {s.get('location') for s in sc if s.get('location')},
        'props': {re.sub(r'\W', '', (x.get('draw') or x.get('id') or '')) for x in P.get('props', [])},
        'assets': {x.get('id') for x in P.get('assets', [])},
        'grams': {tuple(intents[i:i + 3]) for i in range(max(0, len(intents) - 2))},
        'beats': ' '.join(b.get('what', '') for s in sc for b in s.get('beats') or []).lower(),
        'premise': (P.get('premise') or '').lower(),
        'motifs': set((P.get('concept') or {}).get('recurring_motifs', [])),
        'opening': intents[:3],
    }


def jac(a, b):
    return round(len(a & b) / len(a | b), 2) if (a or b) else 0.0


def main():
    args = sys.argv[1:]
    if not args:
        sys.exit(__doc__)
    ep = os.path.abspath(args[0])
    every = float(args[args.index('--every') + 1]) if '--every' in args else 1.0
    against = []
    if '--against' in args:
        k = args.index('--against') + 1
        while k < len(args) and not args[k].startswith('--'):
            against.append(os.path.abspath(args[k]))
            k += 1
    else:
        against = default_against(ep)
    out_dir = os.path.join(ep, 'review')
    os.makedirs(out_dir, exist_ok=True)
    src = mp4_of(ep)
    new = sig(frames_of(src, every)) if src else []
    pf_new = plan_feats(ep)
    examined, flagged, plan_cmp = [], [], []
    for d in against:
        m = mp4_of(d)
        rec = {'production': os.path.relpath(d, ROOT), 'media': os.path.relpath(m, ROOT) if m else None}
        if m and new:
            old = sig(frames_of(m, max(every, 1.0)))
            close = 0
            for t, h, lay, im in new:
                best = None
                for t2, h2, lay2, im2 in old:
                    dist = int(np.count_nonzero(h != h2))
                    col = float(np.mean(np.abs(lay - lay2)))
                    if best is None or (dist, col) < (best[0], best[1]):
                        best = (dist, col, t2, im2)
                if best and best[0] <= HASH_CLOSE and best[1] <= COLOR_CLOSE:
                    close += 1
                    flagged.append({'t': t, 'production': rec['production'], 't_other': best[2], 'hash_distance': best[0],
                                    'colour_distance': round(best[1], 3), '_a': im, '_b': best[3]})
            rec['frames_compared'] = [len(new), len(old)]
            rec['close_share'] = round(close / max(1, len(new)), 3)
        pf = plan_feats(d)
        if pf and pf_new:
            c = {'production': rec['production'], 'title': pf['title'], 'locations': jac(pf_new['locations'], pf['locations']),
                 'props': jac(pf_new['props'], pf['props']), 'camera_3grams': jac(pf_new['grams'], pf['grams']),
                 'beat_text': round(difflib.SequenceMatcher(a=pf_new['beats'], b=pf['beats'], autojunk=False).ratio(), 2),
                 'premise': round(difflib.SequenceMatcher(a=pf_new['premise'], b=pf['premise']).ratio(), 2),
                 'same_opening': pf_new['opening'] == pf['opening'] and bool(pf['opening']),
                 'shared_locations': sorted(pf_new['locations'] & pf['locations']), 'shared_props': sorted(pf_new['props'] & pf['props'])}
            plan_cmp.append(c)
        examined.append(rec)
    # side-by-side sheet of the flagged pairs (at most 12, the closest first)
    flagged.sort(key=lambda f: (f['hash_distance'], f['colour_distance']))
    sheet = None
    if flagged:
        rows = []
        for f in flagged[:12]:
            a, b = f['_a'], f['_b']
            h = 240
            a = cv2.resize(a, (int(a.shape[1] * h / a.shape[0]), h))
            b = cv2.resize(b, (int(b.shape[1] * h / b.shape[0]), h))
            row = np.hstack([a, np.full((h, 8, 3), 40, np.uint8), b])
            cv2.putText(row, f"new {f['t']}s | {os.path.basename(f['production'])} {f['t_other']}s  d={f['hash_distance']}", (6, 18),
                        cv2.FONT_HERSHEY_SIMPLEX, .45, (40, 220, 255), 1, cv2.LINE_AA)
            rows.append(row)
        w = max(r.shape[1] for r in rows)
        rows = [np.hstack([r, np.zeros((r.shape[0], w - r.shape[1], 3), np.uint8)]) for r in rows]
        sheet = os.path.join(out_dir, 'originality_pairs.jpg')
        cv2.imwrite(sheet, np.vstack(rows))
    for f in flagged:
        f.pop('_a', None)
        f.pop('_b', None)
    motifs = sorted(pf_new['motifs']) if pf_new else []
    repeated = []
    for c in plan_cmp:
        if c['camera_3grams'] >= .5:
            repeated.append(f"camera pattern overlaps {c['camera_3grams']:.0%} with {c['title']}")
        if c['same_opening']:
            repeated.append(f"same opening camera sequence as {c['title']}")
        if c['beat_text'] >= .45:
            repeated.append(f"beat descriptions {c['beat_text']:.0%} similar to {c['title']}")
        if c['premise'] >= .6:
            repeated.append(f"premise {c['premise']:.0%} similar to {c['title']}")
    new_ideas = []
    if pf_new:
        seen_assets = set().union(*[plan_feats(d)['assets'] for d in against if plan_feats(d)] or [set()])
        new_ideas = sorted(a for a in pf_new['assets'] - seen_assets if a)
    rec = {'episode': os.path.relpath(ep, ROOT), 'media': os.path.relpath(src, ROOT) if src else None, 'frames': len(new),
           'examined': examined, 'plan_comparison': plan_cmp, 'similar_frames': flagged[:60], 'flagged_total': len(flagged),
           'new_assets': new_ideas, 'intentional_motifs': motifs, 'repeated_episode_elements': repeated, 'sheet': sheet and os.path.relpath(sheet, ROOT),
           'method': f'dHash 64-bit + 4x4 Lab layout, close = distance <= {HASH_CLOSE} and colour <= {COLOR_CLOSE}; plan Jaccard and text ratios. Automated: it flags places to look.'}
    json.dump(rec, open(os.path.join(out_dir, 'originality.json'), 'w'), indent=1)
    o = ['# Originality record', '', f"Episode `{rec['episode']}`, media `{rec['media']}`, {len(new)} frames sampled every {every} s.", '',
         '> Automated comparison. Flagged pairs need a person or an AI reviewer to look at them; this file is not a verdict.', '',
         '## Previous productions examined', '']
    o += [f"- `{e['production']}`" + (f": {e['close_share']:.0%} of new frames have a close match" if 'close_share' in e else ' (plan only)') for e in examined] or ['- none']
    o += ['', '## New visual ideas (assets not in any earlier plan)', ''] + ([f'- {a}' for a in new_ideas] or ['- none declared'])
    o += ['', '## Intentional recurring motifs (from the plan)', ''] + ([f'- {m}' for m in motifs] or ['- none declared'])
    o += ['', '## Repeated episode-specific elements', ''] + ([f'- {r}' for r in repeated] or ['- none above the thresholds'])
    o += ['', '## Plan comparison', '', '| production | locations | props | camera 3-grams | beat text | premise | shared locations |', '| --- | --- | --- | --- | --- | --- | --- |']
    o += [f"| {c['title']} | {c['locations']} | {c['props']} | {c['camera_3grams']} | {c['beat_text']} | {c['premise']} | {', '.join(c['shared_locations'])} |" for c in plan_cmp]
    o += ['', f'## Similarities requiring review ({len(flagged)} frames)', '']
    o += [f"- new {f['t']} s ~ `{f['production']}` {f['t_other']} s (hash {f['hash_distance']}, colour {f['colour_distance']})" for f in flagged[:20]] or ['- none']
    if sheet:
        o += ['', f'Sheet: `{os.path.relpath(sheet, ROOT)}`']
    o += ['', '## Meaningful differences (reviewer)', '', '- (write what is new in story, staging, camera and look, and why the repeats above are acceptable)']
    open(os.path.join(out_dir, 'ORIGINALITY.md'), 'w').write('\n'.join(o) + '\n')
    print(f"originality: {len(new)} frames vs {len(examined)} productions, {len(flagged)} close frame pairs, {len(repeated)} repeated plan elements -> review/ORIGINALITY.md")


if __name__ == '__main__':
    main()
