#!/usr/bin/env python3
"""Story engine check (V12 Phase 5, mistakes.txt M10 / M17 / M32 / M34). Called by plan_check.py for cp-plan/11 plans;
also on its own:  story_check.py <episode dir with plan.json + script.json>

A Short plan declares plan.story (schemas/production_plan.schema.json):
  structure "days": the competitor's engine, measured on S1-S8 (mistakes.txt PART C M10, PART R):
     rule stated by 5 s; 4-6 labelled days, each a NEW location; the last day at least 1.8x a normal day (S4 ~21 s,
     S5 ~13 s, S6 ~17 s); a twist after the last day starts that turns the power against the hero; one warm beat;
     mid-roll subscribe gag at 54-66 % of the runtime; comment CTA at 85-95 %, then a button.
  structure "free": rule stated by 5 s, at least 2 escalations, a turn and a payoff (our own shapes, 04_story.md).
Craft devices (both): kickers, plant -> payoff, a catchphrase that repeats, a list montage, a silence gag, a twist
recolour; the story counter (plan.dress.counter) must step on real lines in time order, monotone unless "monotone": false.
Times: the recordings (web/words.js LINE_EVENTS) when they exist, else spoken words spread over target_s.
Production builds FAIL on errors; MODE=diagnostic reports them.
"""
import json, os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from density_check import spoken_words  # noqa: E402


def line_times(lines, target, ep):
    p = os.path.join(ep, 'web', 'words.js')
    if os.path.exists(p):
        m = re.search(r'LINE_EVENTS\s*=\s*(\[.*?\]);?\s*(?:\n|$)', open(p).read(), re.S)
        if m:
            LE = {L['i']: L['s'] for L in json.loads(m.group(1))}
            if len(LE) >= len(lines) * .8:
                return [LE.get(i) for i in range(len(lines))], 'recordings'
    w = [max(1, len(spoken_words(L.get('text')))) if spoken_words(L.get('text')) else 1.5 for L in lines]
    tot, acc, out = sum(w), 0, []
    for x in w:
        out.append(target * acc / tot); acc += x
    return out, 'estimate (spoken words over target_s)'


def _check(fmt, lines, P, ep):
    E, W, OK = [], [], []
    epi = P.get('episode') or {}
    target = epi.get('target_s')
    S = P.get('story')
    if fmt != 'short' or not isinstance(target, (int, float)) or target < 30:
        if S:
            OK.append('story: present (checked for Shorts of 30 s and more)')
        return E, W, OK
    if not S:
        E.append('story: plan.story missing; declare "structure": "days" (the competitor engine) or "free" with rule, '
                 'escalations, turn and payoff (mistakes.txt M10, references/04_story.md)')
        return E, W, OK
    n = len(lines)
    T, src = line_times(lines, target, ep)
    ok_line = lambda i: isinstance(i, int) and 0 <= i < n and T[i] is not None
    pct = lambda i: T[i] / target * 100
    def need(key, what):
        v = S.get(key)
        if not v or not ok_line(v.get('line')):
            E.append(f'story: {key} missing or not on a script line ({what})')
            return None
        return v['line']
    r = need('rule', 'the one changed rule, said or shown in the first 5 s')
    if r is not None:
        (OK if T[r] <= 5.0 else E).append(f'story: rule at {T[r]:.1f} s (by 5 s)')
    st = S.get('structure')
    if st == 'days':
        days = S.get('days') or []
        if not 4 <= len(days) <= 6:
            E.append(f'story: {len(days)} days; the competitor runs 4-6 labelled days (S1-S8 all 5)')
        bad = [d for d in days if not ok_line(d.get('line'))]
        if bad:
            E.append(f'story: day {bad[0].get("day")} is not on a script line')
        else:
            starts = [T[d['line']] for d in days]
            if starts != sorted(starts):
                E.append('story: days are not in time order')
            locs = [d.get('location') for d in days]
            rep = [i for i in range(1, len(locs)) if not locs[i] or locs[i] == locs[i - 1]]
            if rep:
                E.append(f'story: day {days[rep[0]].get("day")} has no location or repeats the previous one (each day is a NEW place)')
            noesc = [d.get('day') for d in days[1:] if not d.get('escalates')]
            if noesc:
                E.append(f'story: day {noesc[0]} has no "escalates" (how it is bigger than the day before)')
            if len(starts) >= 2:
                ends = starts[1:] + [T[S['cta']['line']] if ok_line((S.get('cta') or {}).get('line')) else target]
                lens = [b - a for a, b in zip(starts, ends)]
                normal = sum(lens[:-1]) / max(1, len(lens) - 1)
                (OK if lens[-1] >= 1.8 * normal else E).append(
                    f'story: last day {lens[-1]:.1f} s vs a normal day {normal:.1f} s (>= 1.8x; S4 ~21 s, S5 ~13 s, S6 ~17 s)')
            if len({d.get("location") for d in days}) >= 4:
                OK.append(f'story: {len(days)} days in {len({d.get("location") for d in days})} places')
        tw = need('twist', 'turns the power against the hero')
        if tw is not None and days and ok_line(days[-1].get('line')):
            (OK if T[tw] >= T[days[-1]['line']] else E).append(f'story: twist at {T[tw]:.1f} s (after the last day starts)')
            if not S['twist'].get('reverses'):
                E.append('story: twist.reverses missing (what of the hero\'s power it turns around)')
        need('warm', 'one warm / emotional beat (S1 "sweetie", S3 the cookie)')
        mr = need('midroll', 'in-world subscribe gag')
        if mr is not None:
            (OK if 54 <= pct(mr) <= 66 else E).append(f'story: mid-roll at {pct(mr):.0f} % (54-66 %)')
        ct = need('cta', '"Comment [WORD] if ..." acted in a comments panel')
        if ct is not None:
            (OK if 85 <= pct(ct) <= 95 else E).append(f'story: comment CTA at {pct(ct):.0f} % (85-95 %)')
            if not S['cta'].get('word'):
                E.append('story: cta.word missing (the word viewers type)')
            b = S.get('button')
            if not b or not ok_line(b.get('line')) or T[b['line']] <= T[ct]:
                W.append('story: no button after the CTA (S5 relapse, S8 rematch)')
        if not S.get('kickers'):
            W.append('story: no day kickers (a dry line that undercuts each win, S1 0:15.8, 0:21.5)')
    elif st == 'free':
        esc = [e for e in S.get('escalations', []) if ok_line(e)]
        (OK if len(esc) >= 2 else E).append(f'story: {len(esc)} escalations (>= 2, each bigger in kind)')
        need('turn', 'the moment the story turns')
        need('payoff', 'the button the viewer remembers')
    else:
        E.append('story: structure must be "days" or "free"')
    # craft devices
    for p in S.get('plants', []):
        a, b = p.get('line'), p.get('payoff_line')
        if not (ok_line(a) and ok_line(b)) or T[b] <= T[a]:
            E.append(f'story: plant "{p.get("what", "")[:30]}" must be on a line before its payoff line')
        else:
            OK.append(f'story: plant "{p.get("what", "")[:24]}" {T[a]:.1f} s -> payoff {T[b]:.1f} s')
    cp = S.get('catchphrase')
    if cp:
        hits = [i for i, L in enumerate(lines) if cp.lower() in (L.get('text') or '').lower()]
        (OK if len(hits) >= 2 else E).append(f'story: catchphrase "{cp}" said {len(hits)} times (>= 2)')
    C = (P.get('dress') or {}).get('counter')
    if C:
        stp = [s for s in C.get('steps', []) if ok_line(s.get('line'))]
        if len(stp) != len(C.get('steps', [])):
            E.append('story: a counter step is not on a script line')
        tt = [T[s['line']] for s in stp]
        if tt != sorted(tt):
            E.append('story: counter steps are not in time order')
        vals = [s['value'] for s in stp]
        if C.get('monotone', True) and vals != sorted(vals) and vals != sorted(vals, reverse=True):
            E.append(f'story: counter values {vals} are not monotone (set "monotone": false if the story spends them)')
        else:
            OK.append(f'story: counter {C.get("label", "")} {vals[0] if vals else "-"} -> {vals[-1] if vals else "-"}')
    OK.append(f'story: timing from the {src}')
    return E, W, OK


def check(fmt, lines, P, ep):
    E, W, OK = _check(fmt, lines, P, ep)
    if E and os.environ.get('MODE') == 'diagnostic':
        W = [e + ' [diagnostic build: not enforced]' for e in E] + W
        E = []
    return E, W, OK


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    ep = os.path.abspath(sys.argv[1])
    P = json.load(open(os.path.join(ep, 'plan.json')))
    lines = [(L if isinstance(L, dict) else {'text': L, 'who': 'narrator'}) for L in json.load(open(os.path.join(ep, 'script.json')))]
    E, W, OK = check((P.get('episode') or {}).get('format'), lines, P, ep)
    for k, xs in (('ERROR', E), ('WARN', W), ('OK', OK)):
        for x in xs:
            print(k, x)
    sys.exit(1 if E else 0)
