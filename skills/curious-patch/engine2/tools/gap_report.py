#!/usr/bin/env python3
"""Competitor scorecard (V12 Phase 0). Measures one of our videos with the SAME tools that measured the competitor
(analysis/tools/study.py every frame at 30 fps + kit/words.py word timings) and prints it against the right competitor
group, with gates.

    gap_report.py benchmark                    rebuild analysis/data/benchmark.json from the stored studies (.work/study)
    gap_report.py <video.mp4> --format short|long-sitcom|long-game
                  [--out DIR] [--episode DIR] [--reuse] [--strict] [--no-words]
    gap_report.py selftest                     recompute every stored competitor study and compare with benchmark.json

--episode DIR  an episode folder (07_animation or an engine2 episode): reads audio/caption_qa.json for the caption
               share from our own caption log (the pixel detector only reads 50-80 % of frame height in portrait)
--reuse        reuse DIR/study if it exists (no re-study)
--strict       a missed gate is FAIL (exit 1). Default: WARN (exit 0), as Phase 0 asks: warn first, then fail.
Reference mode: the competitor files are 720p; this tool measures any size (qa.py's 1080p guard is for deliveries).
Needs numpy + OpenCV: run with kit/.venv/bin/python (the tool re-runs itself there when they are missing).
"""
import json, os, statistics as st, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
SKILL = os.path.dirname(os.path.dirname(HERE))
ROOT = os.path.dirname(os.path.dirname(SKILL))
VENV = os.path.join(ROOT, 'kit', '.venv', 'bin', 'python')
STUDY = os.path.join(SKILL, 'analysis', 'tools', 'study.py')
WORDS = os.path.join(ROOT, 'kit', 'words.py')
STORE = os.path.join(ROOT, '.work', 'study')
BENCH = os.path.join(SKILL, 'analysis', 'data', 'benchmark.json')
GROUPS = {'short': [f'S{i}' for i in range(1, 9)], 'long-sitcom': ['L1', 'L2'], 'long-game': ['L3', 'L4', 'L5', 'L6']}

try:
    import numpy as np
except ImportError:
    if os.path.exists(VENV) and os.path.realpath(sys.executable) != os.path.realpath(VENV):
        os.execv(VENV, [VENV] + sys.argv)
    sys.exit('gap_report needs numpy: run with kit/.venv/bin/python')

# metric: (label, higher_is_better, decimals)
METRICS = {
    'duration': ('length (s)', None, 1), 'cuts_per_min': ('cuts per minute', None, 1),
    'median_shot': ('median shot (s)', False, 2), 'share_over_2_5s': ('shots over 2.5 s', False, 2),
    'moving': ('shots with a camera move', True, 2), 'push_med': ('median push per shot', True, 3),
    'punches_per_min': ('zoom punches per minute', True, 1), 'punch_p90': ('punch size p90', True, 2),
    'shake': ('shots with shake', True, 2), 'blur': ('shots with motion blur', True, 2),
    'motion_median': ('MOTION per frame in a shot', True, 2), 'wpm': ('words per minute', True, 1),
    'gaps05_min': ('speech gaps > 0.5 s per minute', False, 1), 'speech_share': ('speech share', True, 2),
    'caption_on': ('captions on (pixel detector)', True, 3), 'caption_log': ('captions on (our caption log)', True, 3),
    'cap_chg_min': ('caption changes per minute', True, 1), 'hook_cuts': ('cuts in the first 3 s', True, 0),
    'first_word': ('first spoken word (s)', False, 2), 'last_shot': ('last shot (s)', False, 2),
    'onsets_per_min': ('sound hits per minute', True, 1), 'lufs': ('loudness LUFS', None, 1),
    'lra': ('loudness range LU', False, 1), 'quiet': ('near-silent 100 ms windows', False, 3),
    'luma': ('brightness', None, 1), 'sat': ('saturation', None, 1)}

# gates: metric -> (op, value). From mistakes.txt PART D Phase 0.4 (Shorts) and the PART B ranges (longs).
GATES = {
    'short': {'motion_median': ('>=', 5.5), 'wpm': ('>=', 135), 'gaps05_min': ('<=', 1.0), 'lra': ('<=', 3.5),
              'quiet': ('<=', 0.05), 'moving': ('>=', 0.85), 'share_over_2_5s': ('<=', 0.12), 'hook_cuts': ('>=', 3),
              'duration': ('range', (52, 59)), 'cuts_per_min': ('range', (55, 70)), 'punch_p90': ('>=', 7.0),
              'shake': ('>=', 0.40), 'lufs': ('range', (-14.3, -13.7)), 'caption_best': ('>=', 0.45),
              'first_word': ('<=', 0.40), 'last_shot': ('<=', 0.70)},
    'long-sitcom': {'motion_median': ('>=', 1.2), 'wpm': ('>=', 110), 'gaps05_min': ('<=', 3.8), 'lra': ('<=', 3.5),
                    'quiet': ('<=', 0.15), 'moving': ('>=', 0.82), 'cuts_per_min': ('range', (10, 16)),
                    'lufs': ('range', (-14.3, -13.7)), 'caption_best': ('>=', 0.40)},
    'long-game': {'motion_median': ('>=', 2.4), 'wpm': ('>=', 125), 'gaps05_min': ('<=', 2.5), 'lra': ('<=', 3.8),
                  'quiet': ('<=', 0.09), 'moving': ('>=', 0.79), 'cuts_per_min': ('range', (24, 40)),
                  'median_shot': ('<=', 1.8), 'lufs': ('range', (-14.3, -13.7)), 'caption_best': ('>=', 0.40)}}


def metrics(d, episode=None):
    """every number of mistakes.txt PART B from one study.py output folder (+ audio.words.json if present)"""
    s = json.load(open(os.path.join(d, 'shots.json')))
    m, sh = s['meta'], s['shots']
    z = np.load(os.path.join(d, 'frames.npz'))
    a = json.load(open(os.path.join(d, 'audio.json')))
    dur, n = m['duration'], len(s['shots'])
    durs = [x['dur'] for x in sh]
    cuts = set(int(c) for c in z['cuts'])
    dp = z['dp']
    ins = np.array([dp[i] for i in range(1, len(dp)) if i not in cuts and (i - 1) not in cuts])
    pm = [p for x in sh for p in x['punch_mag']]
    env = np.array(a['env_db_10hz'])
    r = dict(duration=dur, shots=n, cuts_per_min=n / (dur / 60), median_shot=st.median(durs),
             share_over_2_5s=sum(x > 2.5 for x in durs) / n,
             moving=1 - sum(1 for x in sh if x['move'][:1] == ['static']) / n,
             push_med=st.median([abs(x['zoom'] - 1) for x in sh]),
             punches_per_min=len(pm) / (dur / 60), punch_p90=float(np.percentile(pm, 90)) if pm else 0.0,
             shake=sum(1 for x in sh if x['shake'] > 0.6) / n, blur=sum(1 for x in sh if x['blur_frames'] > 0) / n,
             motion_median=float(np.median(ins)) if len(ins) else 0.0,
             caption_on=m['caption_on_ratio'], cap_chg_min=m['caption_changes'] / (dur / 60),
             hook_cuts=sum(1 for x in sh if 0 < x['t0'] < 3.0), last_shot=sh[-1]['dur'],
             onsets_per_min=a['onsets_per_min'], lufs=a['lufs'], lra=a.get('lra'), quiet=float((env < -35).mean()),
             luma=float(np.median(z['luma'])), sat=float(np.median(z['sat'])))
    wp = os.path.join(d, 'audio.words.json')
    if os.path.exists(wp):
        w = json.load(open(wp))
        gaps = [w[i + 1]['s'] - w[i]['e'] for i in range(len(w) - 1)]
        r.update(words=len(w), wpm=len(w) / (dur / 60), speech_share=sum(max(0, x['e'] - x['s']) for x in w) / dur,
                 gaps05_min=sum(g > 0.5 for g in gaps) / (dur / 60), first_word=w[0]['s'] if w else None)
    if episode:
        cq = os.path.join(episode, 'audio', 'caption_qa.json')
        if os.path.exists(cq):
            c = json.load(open(cq)).get('checks', {}).get('COVERAGE', {})
            if isinstance(c.get('value'), (int, float)):
                r['caption_log'] = float(c['value'])
    caps = [r[k] for k in ('caption_on', 'caption_log') if isinstance(r.get(k), (int, float))]
    r['caption_best'] = max(caps) if caps else None
    return r


def group_stats(rows):
    out = {}
    for k in METRICS:
        v = [r[k] for r in rows if isinstance(r.get(k), (int, float))]
        if v:
            out[k] = {'mean': st.mean(v), 'min': min(v), 'max': max(v)}
    return out


def build_benchmark():
    vids = {}
    for g, ids in GROUPS.items():
        for i in ids:
            d = os.path.join(STORE, i)
            if not os.path.exists(os.path.join(d, 'shots.json')):
                sys.exit(f'missing stored study {d}')
            r = metrics(d)
            r['video'] = json.load(open(os.path.join(d, 'shots.json')))['meta']['video']
            r['group'] = g
            vids[i] = r
    B = {'schema': 'cp-benchmark/1', 'tool': 'analysis/tools/study.py + kit/words.py (same settings as gap_report.py)',
         'built': time.strftime('%Y-%m-%d %H:%M'), 'videos': vids,
         'groups': {g: group_stats([vids[i] for i in ids]) for g, ids in GROUPS.items()}, 'gates': GATES}
    os.makedirs(os.path.dirname(BENCH), exist_ok=True)
    json.dump(B, open(BENCH, 'w'), indent=1, default=float)
    print(f'benchmark -> {BENCH} ({len(vids)} videos: ' + ', '.join(f'{g} {len(i)}' for g, i in GROUPS.items()) + ')')
    return B


def gate(op, val, v):
    if v is None:
        return 'N/A'
    if op == '>=':
        return 'PASS' if v >= val else 'MISS'
    if op == '<=':
        return 'PASS' if v <= val else 'MISS'
    return 'PASS' if val[0] <= v <= val[1] else 'MISS'


def fmt(v, dec):
    if v is None:
        return '-'
    return f'{v:.{dec}f}' if isinstance(v, (int, float)) else str(v)


def report(r, grp, B, strict, out):
    G = B['groups'][grp]
    gates = GATES[grp]
    lines = [f'COMPETITOR SCORECARD  format {grp}  (competitor = {", ".join(GROUPS[grp])}; same tools, same settings)', '',
             f'{"measure":34s} {"competitor mean (min-max)":28s} {"ours":>9s}  gate']
    res, miss = {}, 0
    for k, (lab, _, dec) in METRICS.items():
        g = G.get(k)
        comp = f'{fmt(g["mean"], dec)} ({fmt(g["min"], dec)}-{fmt(g["max"], dec)})' if g else '-'
        gk = 'caption_best' if k in ('caption_on', 'caption_log') else k
        verdict = ''
        if gk in gates and (k != 'caption_on' or r.get('caption_log') is None) and (k != 'caption_log' or r.get('caption_log') is not None):
            op, val = gates[gk]
            st_ = gate(op, val, r.get(gk))
            if st_ == 'MISS':
                st_ = 'FAIL' if strict else 'WARN'
                miss += 1
            want = f'{op} {val}' if op != 'range' else f'{val[0]}..{val[1]}'
            verdict = f'{st_} ({want})'
            res[gk] = {'status': st_, 'value': r.get(gk), 'want': want}
        lines.append(f'{lab:34s} {comp:28s} {fmt(r.get(k), dec):>9s}  {verdict}')
    status = ('FAIL' if strict else 'WARN') if miss else 'PASS'
    lines += ['', f'RESULT {status}: {len(res) - miss} of {len(res)} gates met' +
              ('' if r.get('caption_log') is not None else ' (caption share from the pixel detector only; give --episode for the caption log)')]
    txt = '\n'.join(lines)
    open(os.path.join(out, 'gap_report.txt'), 'w').write(txt + '\n')
    json.dump({'format': grp, 'status': status, 'metrics': r, 'gates': res}, open(os.path.join(out, 'gap_report.json'), 'w'),
              indent=1, default=float)
    print(txt)
    return 1 if (strict and miss) else 0


def run(argv):
    video = argv[0]
    grp = argv[argv.index('--format') + 1] if '--format' in argv else 'short'
    if grp not in GROUPS:
        sys.exit('--format must be short, long-sitcom or long-game')
    out = os.path.abspath(argv[argv.index('--out') + 1]) if '--out' in argv else os.path.splitext(os.path.abspath(video))[0] + '_gap'
    ep = os.path.abspath(argv[argv.index('--episode') + 1]) if '--episode' in argv else None
    os.makedirs(out, exist_ok=True)
    sd = os.path.join(out, 'study')
    t0 = time.time()
    py = VENV if os.path.exists(VENV) else sys.executable
    if not ('--reuse' in argv and os.path.exists(os.path.join(sd, 'shots.json'))):
        subprocess.run([py, STUDY, video, sd], check=True, stdout=subprocess.DEVNULL)
    if '--no-words' not in argv and not os.path.exists(os.path.join(sd, 'audio.words.json')):
        subprocess.run([py, WORDS, os.path.join(sd, 'audio.wav')], check=True, stdout=subprocess.DEVNULL)
    B = json.load(open(BENCH)) if os.path.exists(BENCH) else build_benchmark()
    r = metrics(sd, ep)
    r['measure_seconds'] = round(time.time() - t0, 1)
    code = report(r, grp, B, '--strict' in argv, out)
    print(f'measured in {r["measure_seconds"]} s -> {out}/gap_report.txt')
    return code


def selftest():
    B = json.load(open(BENCH)) if os.path.exists(BENCH) else build_benchmark()
    bad = 0
    for i, ref in B['videos'].items():
        r = metrics(os.path.join(STORE, i))
        for k in METRICS:
            a, b = r.get(k), ref.get(k)
            if isinstance(a, (int, float)) and isinstance(b, (int, float)) and abs(a - b) > 1e-6:
                bad += 1
                print(f'DIFF {i} {k}: {a} vs {b}')
    print(f'selftest: {len(B["videos"])} competitor videos recomputed, {bad} differences')
    return 1 if bad else 0


if __name__ == '__main__':
    a = sys.argv[1:]
    if not a:
        sys.exit(__doc__)
    if a[0] == 'benchmark':
        build_benchmark()
    elif a[0] == 'selftest':
        sys.exit(selftest())
    else:
        sys.exit(run(a))
