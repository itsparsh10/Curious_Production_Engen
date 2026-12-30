#!/usr/bin/env python3
"""Quality gate: measure a rendered episode with the same OpenCV study used on the reference
videos, and compare it with the reference norms (engine2/norms.json).

    qa.py <episode.mp4> [--format short|long]

Prints PASS / WARN / FAIL lines and writes <episode>.qa.json. Exit code 1 only on hard failures
(wrong size, black or frozen picture, silent or clipped audio, missing captions).

Format guard (bible/09 section 0): the episode's format comes from --format, else from the reel's
web/episode.js (EPISODE.format, next to the mp4). short must be 1080x1920 (9:16), long 1920x1080 (16:9);
any other size fails at once, before the study runs.
"""
import json
import os
import re
import subprocess
import sys
import tempfile

import numpy as np

HERE = os.path.dirname(os.path.realpath(__file__))
STUDY = os.path.realpath(os.path.join(HERE, '..', '..', 'analysis', 'tools', 'study.py'))
NORMS = os.path.join(HERE, '..', 'norms.json')
SIZE = {'short': (1080, 1920), 'long': (1920, 1080)}


def episode_format(path):
    """--format, else EPISODE.format in <reel>/web/episode.js (core.js default 'short'), else None."""
    if '--format' in sys.argv:
        return sys.argv[sys.argv.index('--format') + 1], '--format'
    ep = os.path.join(os.path.dirname(os.path.abspath(path)), 'web', 'episode.js')
    if os.path.exists(ep):
        m = re.search(r"format\s*:\s*['\"](short|long)['\"]", open(ep).read())
        return (m.group(1) if m else 'short'), ep
    return None, None


def probe_size(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height',
                          '-of', 'csv=p=0', path], capture_output=True, text=True, check=True).stdout.strip()
    w, h = out.split('\n')[0].split(',')[:2]
    return int(w), int(h)


def main():
    path = sys.argv[1]
    want_fmt, src = episode_format(path)
    pw, ph = probe_size(path)
    if want_fmt is not None:
        if want_fmt not in SIZE:
            print(f"FAIL  format                         {want_fmt!r} is not 'short' or 'long' ({src})"); sys.exit(1)
        ew, eh = SIZE[want_fmt]
        print(f"QA format {want_fmt} ({'9:16' if want_fmt == 'short' else '16:9'}, {ew}x{eh}) from {src}; video {pw}x{ph}")
        if (pw, ph) != (ew, eh):
            print(f"FAIL  resolution                     {pw}x{ph}   ref {ew}x{eh} for a {want_fmt} episode (never mix formats)")
            json.dump({'format': want_fmt, 'results': [{'check': 'resolution', 'status': 'FAIL', 'value': f'{pw}x{ph}', 'reference': f'{ew}x{eh}'}]},
                      open(os.path.splitext(path)[0] + '.qa.json', 'w'), indent=1)
            sys.exit(1)
    tmp = tempfile.mkdtemp(prefix='qa_')
    subprocess.run([sys.executable, STUDY, path, tmp], check=True, capture_output=True)
    j = json.load(open(f'{tmp}/shots.json'))
    a = json.load(open(f'{tmp}/audio.json'))
    F = np.load(f'{tmp}/frames.npz')
    m, S = j['meta'], j['shots']
    fmt = want_fmt or ('short' if m['portrait'] else 'long')
    N = json.load(open(NORMS))[fmt]
    dur = m['duration']
    durs = np.array([s['dur'] for s in S])
    res = []

    def check(name, ok, val, want, hard=False):
        res.append({'check': name, 'status': 'PASS' if ok else ('FAIL' if hard else 'WARN'), 'value': val, 'reference': want})

    W, H = m['width'], m['height']
    check('resolution', (W, H) == SIZE[fmt], f'{W}x{H}', '%dx%d (%s)' % (SIZE[fmt] + (fmt,)), True)
    cpm = len(S) / dur * 60
    lo, hi = (40, 80) if fmt == 'short' else (15, 40)
    check('cuts per minute', lo <= cpm <= hi, round(cpm, 1), f"{N['cuts_per_min']} ({lo}-{hi})")
    med = float(np.median(durs))
    check('median shot length (s)', med <= N['shot_len_median'] * 1.8, round(med, 2), N['shot_len_median'])
    longest = float(durs.max())
    check('longest shot (s)', longest <= (4.0 if fmt == 'short' else 9.0), round(longest, 2), '<= 4 s short / 9 s long')
    pm = sum(len(s['punch_mag']) for s in S) / dur * 60
    check('punch-ins per minute', pm >= N['punches_per_min'] * .5, round(pm, 1), N['punches_per_min'])
    moving = np.mean([s['move'] != ['static'] for s in S])
    check('shots with camera motion', moving >= .7, round(float(moving), 2), round(1 - N['moves'].get('static', .13), 2))
    lum = F['luma']
    black = int((lum < 8).sum())
    check('black frames', black <= 2, black, 0, True)
    dp = F['dp']
    still, run = 0, 0
    for v in dp[1:]:
        run = run + 1 if v < .05 else 0
        still = max(still, run)
    check('longest frozen stretch (s)', still / 30 <= 1.0, round(still / 30, 2), '<= 1.0 s', True)
    check('loudness (LUFS)', a['lufs'] is not None and abs(a['lufs'] - N['lufs']) <= 1.5, a['lufs'], N['lufs'], True)
    check('sound events per minute', a['onsets_per_min'] >= N['onsets_per_min'] * .5, a['onsets_per_min'], N['onsets_per_min'])
    check('caption coverage', m['caption_on_ratio'] >= .3, m['caption_on_ratio'], N['caption_on'], True)
    hook_cuts = sum(1 for s in S if s['t0'] < 3.0)
    check('hook: cuts in first 3 s', hook_cuts >= 2, hook_cuts, '>= 2')
    env = np.array(a['env_db_10hz'])
    check('audio not silent', float(np.percentile(env, 90)) > -40, round(float(np.percentile(env, 90)), 1), '> -40 dBFS', True)
    for r in res:
        print(f"{r['status']:4}  {r['check']:30} {r['value']!s:>10}   ref {r['reference']}")
    hard = [r for r in res if r['status'] == 'FAIL']
    warn = [r for r in res if r['status'] == 'WARN']
    print(f"QA {fmt}: {len(res) - len(hard) - len(warn)} pass, {len(warn)} warn, {len(hard)} fail")
    json.dump({'format': fmt, 'results': res}, open(os.path.splitext(path)[0] + '.qa.json', 'w'), indent=1)
    sys.exit(1 if hard else 0)


if __name__ == '__main__':
    main()
