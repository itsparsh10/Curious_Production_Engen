#!/usr/bin/env python3
"""Pattern summary across every studied video (reads .work/study/<id>/shots.json + audio.json).

    summarize.py <study_dir> [out.json]

Prints a table per video plus pooled short-form / long-form norms, and writes them as JSON
(the numbers the engine's QA gate compares a render against).
"""
import json
import os
import sys
from collections import Counter

import numpy as np


def stats(v):
    v = np.array(v, float)
    if not len(v):
        return {}
    return dict(n=int(len(v)), mean=round(float(v.mean()), 3), median=round(float(np.median(v)), 3),
                p10=round(float(np.percentile(v, 10)), 3), p25=round(float(np.percentile(v, 25)), 3),
                p75=round(float(np.percentile(v, 75)), 3), p90=round(float(np.percentile(v, 90)), 3))


def one(d):
    j = json.load(open(f'{d}/shots.json'))
    a = json.load(open(f'{d}/audio.json'))
    m, S = j['meta'], j['shots']
    dur = m['duration']
    durs = [s['dur'] for s in S]
    moves = Counter()
    for s in S:
        for k in s['move']:
            moves[k.rstrip('0123456789') if k.startswith('punch') else k] += 1
    punches = [p for s in S for p in s['punch_mag']]
    decay = [p for s in S for p in s['punch_decay']]
    drift = [s['drift'] for s in S if s['dur'] > .6]
    out = dict(
        video=m['video'], duration=dur, portrait=m['portrait'], shots=len(S),
        cuts_per_min=round(len(S) / dur * 60, 1), shot_len=stats(durs),
        share_under_1s=round(float(np.mean(np.array(durs) < 1)), 3),
        share_over_3s=round(float(np.mean(np.array(durs) > 3)), 3),
        moves={k: round(v / len(S), 3) for k, v in moves.most_common()},
        punches_per_min=round(len(punches) / dur * 60, 1), punch_mag=stats(punches), punch_decay_frames=stats(decay),
        drift_pct_per_s=stats(drift),
        settle_share=round(float(np.mean([bool(s['settle']) for s in S])), 3),
        flash_shots=int(sum(1 for s in S if s['flash_frames'] > 0)),
        blur_shots=int(sum(1 for s in S if s['blur_frames'] > 1)),
        luma=stats([s['luma'] for s in S]), sat=stats([s['sat'] for s in S]), warm=stats([s['warm'] for s in S]),
        lufs=a['lufs'], lra=a['lra'], onsets_per_min=a['onsets_per_min'],
        caption_on=m['caption_on_ratio'], caption_changes_per_min=round(m['caption_changes'] / dur * 60, 1),
    )
    wj = f'{d}/audio.words.json'
    if os.path.exists(wj):
        ws = json.load(open(wj))
        out['words'] = len(ws)
        out['wpm'] = round(len(ws) / dur * 60, 1)
        gaps = [ws[i + 1]['s'] - ws[i]['e'] for i in range(len(ws) - 1)]
        out['speech_gaps_over_0.5s'] = int(sum(1 for g in gaps if g > .5))
        out['first_words'] = ' '.join(w['w'] for w in ws[:14])
    return out


def pool(rows):
    keys = ['cuts_per_min', 'share_under_1s', 'share_over_3s', 'punches_per_min', 'settle_share', 'lufs',
            'onsets_per_min', 'caption_on', 'caption_changes_per_min', 'wpm']
    p = {k: round(float(np.mean([r[k] for r in rows if r.get(k) is not None])), 3) for k in keys
         if any(r.get(k) is not None for r in rows)}
    p['shot_len_median'] = round(float(np.median([r['shot_len']['median'] for r in rows])), 3)
    p['punch_mag_median'] = round(float(np.median([r['punch_mag'].get('median', 0) for r in rows])), 3)
    p['drift_median'] = round(float(np.median([r['drift_pct_per_s'].get('median', 0) for r in rows])), 3)
    mv = Counter()
    for r in rows:
        for k, v in r['moves'].items():
            mv[k] += v / len(rows)
    p['moves'] = {k: round(v, 3) for k, v in mv.most_common()}
    return p


def main():
    root = sys.argv[1]
    ids = sorted(d for d in os.listdir(root) if os.path.exists(f'{root}/{d}/shots.json'))
    rows = {i: one(f'{root}/{i}') for i in ids}
    print(f"{'id':4} {'dur':>7} {'shots':>5} {'cut/m':>6} {'med':>5} {'<1s':>5} {'>3s':>5} {'pun/m':>6} {'pmag':>5} "
          f"{'drift':>6} {'flash':>5} {'blur':>5} {'luma':>5} {'LUFS':>6} {'ons/m':>6} {'cap':>5} {'wpm':>5}")
    for i, r in rows.items():
        print(f"{i:4} {r['duration']:7.1f} {r['shots']:5d} {r['cuts_per_min']:6.1f} {r['shot_len']['median']:5.2f} "
              f"{r['share_under_1s']:5.2f} {r['share_over_3s']:5.2f} {r['punches_per_min']:6.1f} "
              f"{r['punch_mag'].get('median', 0):5.2f} {r['drift_pct_per_s'].get('median', 0):6.2f} {r['flash_shots']:5d} "
              f"{r['blur_shots']:5d} {r['luma']['median']:5.0f} {r['lufs'] or 0:6.1f} {r['onsets_per_min']:6.1f} "
              f"{r['caption_on']:5.2f} {r.get('wpm', 0):5.0f}")
    short = [r for r in rows.values() if r['portrait']]
    long_ = [r for r in rows.values() if not r['portrait']]
    res = dict(videos=rows, short=pool(short) if short else {}, long=pool(long_) if long_ else {})
    print('\nSHORT norms:', json.dumps(res['short']))
    print('\nLONG norms:', json.dumps(res['long']))
    if len(sys.argv) > 2:
        json.dump(res, open(sys.argv[2], 'w'), indent=1)


if __name__ == '__main__':
    main()
