#!/usr/bin/env python3
"""Script density gate (V12 Phase 1, mistakes.txt M4 / M31 / M32). Called by plan_check.py for cp-plan/11 plans;
also runs on its own:
    density_check.py <episode dir with plan.json + script.json>
Competitor Shorts (S1-S8, analysis/data/benchmark.json): 53.5-58.3 s, ~150 words per minute, 0 speech gaps over 0.5 s.
Rules for a Short (FAIL): target_s 52-59; 130-155 spoken words (above 165 is a warning: too fast to act);
planned gaps over 0.5 s at most 1 per minute. Hook line (first spoken line): 6-14 words (warning).
Long form (warnings only): >= 110 spoken words per minute (family sitcom L1/L2 112-114; game adventure L3-L6 125-147).
Spoken words = the line text without (stage directions); creature and nonverbal lines count as sound, not words.
Planned gaps come from the voice manifest: gap + pause_after (+0.14 s after ? and !, the ingest's house pacing).
"""
import json, os, re, sys

QMARK = 0.14


def spoken_words(text):
    t = re.sub(r'\([^)]*\)', ' ', text or '')
    return [w for w in re.findall(r"[A-Za-z0-9']+", t)]


def planned_gaps(man, lines):
    """seconds of air after each line except the last, from the voice manifest (lines mode)"""
    if not man or man.get('mode', 'lines') != 'lines':
        return None
    g0 = float(man.get('gap', .12))
    by = {m.get('line'): m for m in man.get('lines', [])}
    out = []
    for i, L in enumerate(lines[:-1]):
        m = by.get(i, {})
        if m.get('overlap'):
            out.append(0.0)
            continue
        g = g0 + (QMARK if i == 0 or (L.get('text') or '').rstrip().endswith(('?', '!')) else 0) + float(m.get('pause_after', 0) or 0)
        out.append(g)
    return out


def _check(fmt, lines, plan, ep):
    E, W, OK = [], [], []
    target = (plan.get('episode') or {}).get('target_s')
    words = sum(len(spoken_words(L.get('text'))) for L in lines)
    sp = [L for L in lines if spoken_words(L.get('text'))]
    man = None
    for p in ('voice/manifest.json', '02_voice/manifest.json', 'manifest.json'):
        if os.path.exists(os.path.join(ep, p)):
            man = json.load(open(os.path.join(ep, p)))
            break
    gaps = planned_gaps(man, lines)
    if fmt == 'short':
        if not isinstance(target, (int, float)):
            E.append('density: episode.target_s missing (a Short is 52-59 s; competitor 53.5-58.3 s)')
            return E, W, OK
        if target < 30:
            W.append(f'density: target_s {target} s is a test clip, not a deliverable Short; density not checked')
            return E, W, OK
        if not 52 <= target <= 59:
            E.append(f'density: target_s {target} s; a Short is 52-59 s (competitor 53.5-58.3 s, mistakes.txt M32)')
        wpm = words / (target / 60)
        if words < 130:
            E.append(f'density: {words} spoken words for {target} s = {wpm:.0f} words/min; a Short needs 130-155 '
                     f'(competitor ~150 words/min, mistakes.txt M4)')
        elif words > 165:
            W.append(f'density: {words} spoken words for {target} s = {wpm:.0f} words/min; above 165 the acting has no room')
        else:
            OK.append(f'density: {words} spoken words = {wpm:.0f} words/min at {target} s')
        if sp:
            n0 = len(spoken_words(sp[0].get('text')))
            if not 6 <= n0 <= 14:
                W.append(f'density: hook line has {n0} words; state the premise in 8-12 words (S1, S5, S6 hooks)')
        if gaps is not None:
            big = [i for i, g in enumerate(gaps) if g > 0.5]
            per_min = len(big) / (target / 60)
            if per_min > 1.0:
                E.append(f'density: {len(big)} planned gaps over 0.5 s ({per_min:.1f} per minute) after lines '
                         f'{", ".join(str(i) for i in big[:8])}; at most 1 per minute (competitor 0, mistakes.txt M31)')
            else:
                OK.append(f'density: planned gaps over 0.5 s: {len(big)} (max planned gap {max(gaps or [0]):.2f} s)')
        else:
            W.append('density: no voice manifest in lines mode; planned gaps not checked')
    elif fmt == 'long' and isinstance(target, (int, float)) and target > 0:
        wpm = words / (target / 60)
        (OK if wpm >= 110 else W).append(f'density: {words} spoken words = {wpm:.0f} words/min at {target} s '
                                         f'(long form >= 110; L1/L2 112-114, L3-L6 125-147)')
    return E, W, OK


def check(fmt, lines, plan, ep):
    """production builds FAIL on density; a diagnostic build (make.sh MODE=diagnostic, a test or experiment) reports it"""
    E, W, OK = _check(fmt, lines, plan, ep)
    if E and os.environ.get('MODE') == 'diagnostic':
        W = [e + ' [diagnostic build: not enforced]' for e in E] + W
        E = []
    return E, W, OK


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    ep = os.path.abspath(sys.argv[1])
    P = json.load(open(os.path.join(ep, 'plan.json')))
    S = json.load(open(os.path.join(ep, 'script.json')))
    lines = [(L if isinstance(L, dict) else {'text': L, 'who': 'narrator'}) for L in S]
    E, W, OK = check((P.get('episode') or {}).get('format'), lines, P, ep)
    for k, xs in (('ERROR', E), ('WARN', W), ('OK', OK)):
        for x in xs:
            print(k, x)
    sys.exit(1 if E else 0)
