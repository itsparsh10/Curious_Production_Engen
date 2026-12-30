#!/usr/bin/env python3
"""edit_study.py [extra study dirs as NAME=path ...] : measure the competitor's EDITING from the study data.

For each Short: shots.json (cuts, in-shot moves, punches), audio.words.json (word timings), audio.json (sound onsets),
and the labelled library (purpose per shot). Prints the editing grammar and writes edit_stats.json:
  where cuts fall against words (on the word, before it, mid-word, in a pause), cuts per sentence, words per shot,
  shot length by purpose, push / settle / punch use, punch timing against words, sound hits on cuts, rhythm.
  python3 edit_study.py EP03=/path/to/study   compares one of ours (a study folder from gap_report.py)
"""
import json, os, sys, statistics as st, collections as C

HERE = os.path.dirname(os.path.abspath(__file__))
STUDY = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..', '.work', 'study'))
F = 1 / 30
SRC = {s: os.path.join(STUDY, s) for s in ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8']}
for a in sys.argv[1:]:
    k, v = a.split('='); SRC[k] = v


def med(x): return round(st.median(x), 3) if x else None
def share(x): return round(sum(x) / len(x), 2) if x else None


def study(name, d):
    S = json.load(open(os.path.join(d, 'shots.json')))['shots']
    Wd = json.load(open(os.path.join(d, 'audio.words.json')))
    A = json.load(open(os.path.join(d, 'audio.json')))
    lib = os.path.join(HERE, f'{name}.json'); L = json.load(open(lib))['shots'] if os.path.exists(lib) else None
    on = [w['s'] for w in Wd]
    sent_start = [Wd[0]['s']] + [Wd[i]['s'] for i in range(1, len(Wd)) if Wd[i - 1]['w'].rstrip()[-1:] in '.?!']
    cuts = [s['t0'] for s in S[1:]]
    def near(t, xs): return min(xs, key=lambda x: abs(x - t)) if xs else None
    off, kinds = [], C.Counter()
    for t in cuts:
        w = near(t, on); dt = t - w; off.append(dt)
        inside = any(x['s'] + .02 < t < x['e'] - .02 for x in Wd)
        gap = not any(x['s'] - .05 <= t <= x['e'] + .05 for x in Wd)
        if abs(dt) <= 2 * F: kinds['on_word'] += 1
        elif -8 * F <= dt < -2 * F: kinds['just_before_word'] += 1
        elif gap: kinds['in_pause'] += 1
        elif inside: kinds['mid_word'] += 1
        else: kinds['other'] += 1
    nc = len(cuts)
    on_sent = sum(1 for t in cuts if abs(t - near(t, sent_start)) <= 4 * F)
    # words per shot, shots per sentence
    wps = [sum(1 for w in Wd if s['t0'] <= w['s'] < s['t1']) for s in S]
    n_sent = len(sent_start)
    # punches against words
    pun = [s['t0'] + p for s in S for p in s.get('punches', [])]
    pun_off = [p - near(p, on) for p in pun]
    # sound onsets on cuts
    ons = [o[0] for o in A.get('onsets', [])]
    hit = sum(1 for t in cuts if any(abs(o - t) <= 2 * F for o in ons))
    mv = C.Counter(m for s in S for m in s.get('move', []))
    durs = [s['dur'] for s in S]
    rh = sum(1 for a, b in zip(durs, durs[1:]) if (a < .6) != (b < .6)) / max(1, len(durs) - 1)   # short/long alternation
    out = dict(shots=len(S), cuts_per_min=round(nc / (S[-1]['t1'] / 60), 1), median_shot=med(durs),
               cut_on_word=share([abs(x) <= 2 * F for x in off]), cut_within_4f=share([abs(x) <= 4 * F for x in off]),
               cut_before_word=share([x < -F for x in off]), cut_offset_frames_median=round(med(off) / F, 1),
               cut_kinds={k: round(v / nc, 2) for k, v in kinds.items()}, cut_at_sentence_start=round(on_sent / nc, 2),
               cuts_per_sentence=round(nc / max(1, n_sent), 2), words_per_shot=med(wps), shots_without_words=share([w == 0 for w in wps]),
               push_in=share(['push-in' in s.get('move', []) for s in S]), settle_in=share(['settle-in' in s.get('move', []) for s in S]),
               pull_out=share(['pull-out' in s.get('move', []) for s in S]), punch_shots=share([bool(s.get('punches')) for s in S]),
               punches_per_shot=round(len(pun) / len(S), 2), punch_on_word=share([abs(x) <= 3 * F for x in pun_off]),
               punch_offset_frames=round(med(pun_off) / F, 1) if pun_off else None, punch_mag_median=med([m for s in S for m in s.get('punch_mag', [])]),
               zoom_median=med([s['zoom'] for s in S]), big_zoom_shots=share([abs(s['zoom'] - 1) > .25 for s in S]),
               sound_hit_on_cut=round(hit / max(1, nc), 2), rhythm_alternation=round(rh, 2),
               shake_shots=share([s.get('shake', 0) > 2.5 for s in S]), blur_shots=share([s.get('blur_frames', 0) > 0 for s in S]))
    if L and len(L) == len(S):
        bp = C.defaultdict(list)
        for s, l in zip(S, L): bp[l['purpose']].append(s['dur'])
        out['dur_by_purpose'] = {k: med(v) for k, v in sorted(bp.items(), key=lambda kv: -len(kv[1]))}
        bt = C.defaultdict(list)
        for s, l in zip(S, L): bt[l['template']].append(s['dur'])
        out['dur_by_template'] = {k: med(v) for k, v in sorted(bt.items(), key=lambda kv: -len(kv[1])) if len(v) >= 3}
        out['place_change_cut_on_sentence'] = share([abs(S[i]['t0'] - near(S[i]['t0'], sent_start)) <= 4 * F for i in range(1, len(S)) if L[i]['place'] != L[i - 1]['place']])
    return out


R = {k: study(k, v) for k, v in SRC.items() if os.path.exists(os.path.join(v, 'shots.json'))}
keys = ['shots', 'cuts_per_min', 'median_shot', 'cut_on_word', 'cut_within_4f', 'cut_before_word', 'cut_offset_frames_median', 'cut_at_sentence_start',
        'cuts_per_sentence', 'words_per_shot', 'shots_without_words', 'push_in', 'settle_in', 'pull_out', 'punch_shots', 'punches_per_shot',
        'punch_on_word', 'punch_offset_frames', 'punch_mag_median', 'big_zoom_shots', 'sound_hit_on_cut', 'rhythm_alternation', 'shake_shots', 'blur_shots']
comp = [R[s] for s in R if s.startswith('S')]
print('%-26s' % 'measure' + ''.join('%7s' % k for k in R) + '  comp-med')
for k in keys:
    vals = [r[k] for r in comp if r.get(k) is not None]
    print('%-26s' % k + ''.join('%7s' % R[s].get(k) for s in R) + '  %s' % (round(st.median(vals), 2) if vals else '-'))
print()
for s in R:
    if 'cut_kinds' in R[s]: print(s, 'cut kinds', R[s]['cut_kinds'])
agg = C.defaultdict(list); aggt = C.defaultdict(list)
for s in comp:
    for k, v in (s.get('dur_by_purpose') or {}).items(): agg[k].append(v)
    for k, v in (s.get('dur_by_template') or {}).items(): aggt[k].append(v)
print('\nshot length by purpose (median of medians):', {k: round(st.median(v), 2) for k, v in agg.items()})
print('shot length by template:', {k: round(st.median(v), 2) for k, v in aggt.items()})
json.dump(R, open(os.path.join(HERE, 'edit_stats.json'), 'w'), indent=1)
