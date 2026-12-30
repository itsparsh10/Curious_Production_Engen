#!/usr/bin/env python3
"""Constrain word timings to the known line windows of a PLACED voice (v10.2).

align.py recognises the words in the finished voice track; when a short line is not heard well (a cartoon
"three, two..." or "Ow.") it spreads the missing words a second apart, past the end of the line, so the captions
and the mouth run late. With a placed voice we know exactly where every line's audio starts and ends
(audio/voice_placed.json). This keeps every recognised word that falls inside its own line window (in order) and
places the others by their length inside the remaining gaps; the voice loudness (amp.js) then refines nothing else.
Rewrites audio/words.json and web/words.js (WORDS, VO_DUR, SPEAKERS kept). Prints how many words moved."""
import json, re, os
W = json.load(open('audio/words.json')); P = {p['i']: p for p in json.load(open('audio/voice_placed.json'))}
js = open('web/words.js').read(); vo = re.search(r'VO_DUR=([\d.]+)', js); sp = re.search(r'SPEAKERS=(\{.*?\});', js)
lines = {}
for i, w in enumerate(W): lines.setdefault(w['line'], []).append(i)
moved = 0
for ln, idx in lines.items():
    p = P.get(ln)
    if not p: continue
    a, b = p['placed'] + .02, p['end'] - .02
    wt = [len(re.sub(r'[^A-Za-z0-9]', '', W[i]['w'])) + 1.5 for i in idx]
    keep = [a <= W[i]['s'] <= b for i in idx]
    # monotonic: drop kept starts that go backwards
    last = a - 1
    for k, i in enumerate(idx):
        if keep[k] and W[i]['s'] <= last: keep[k] = False
        if keep[k]: last = W[i]['s']
    starts = [W[i]['s'] if keep[k] else None for k, i in enumerate(idx)]
    # fill gaps between anchors (line start, kept words, line end) by word length
    anchors = [(-1, a)] + [(k, starts[k]) for k in range(len(idx)) if starts[k] is not None] + [(len(idx), b)]
    for (k0, t0), (k1, t1) in zip(anchors, anchors[1:]):
        gap = list(range(k0 + 1, k1))
        if not gap: continue
        base = t0 + (wt[k0] / sum(wt[k0:k1]) * (t1 - t0) if k0 >= 0 else 0)
        tot = sum(wt[k] for k in gap) + (wt[k0] if k0 >= 0 else 0)
        span = t1 - t0; c = t0 + (wt[k0] / tot * span if k0 >= 0 else 0)
        for k in gap:
            starts[k] = c; c += wt[k] / tot * span
    # Recognition sometimes compresses a whole countdown into a single frame.
    # Re-estimate a collapsed phrase inside its own voice window. Preserve valid anchors otherwise.
    if len(idx)>1:
        step=min(.075,(b-a)/len(idx))
        if any(y-x<step for x,y in zip(starts,starts[1:]+[b])):
            anchors=[0]+[j for j in range(1,len(idx)) if starts[j]-starts[j-1]>=step and b-starts[j]>=(len(idx)-j)*step]+[len(idx)]
            starts[0]=a
            for j,k in zip(anchors,anchors[1:]):
                end=starts[k] if k<len(idx) else b
                if k-j<=1:continue
                available=end-starts[j]
                weights=[v**.5 for v in wt[j:k]]
                for q in range(j+1,k):
                    starts[q]=starts[j]+available*sum(weights[:q-j])/sum(weights)
            for j in range(len(idx)-1,-1,-1):
                starts[j]=min(starts[j],(starts[j+1] if j+1<len(idx) else b)-step)
            for j in range(len(idx)):
                starts[j]=max(starts[j],starts[j-1]+step if j else a)
    for k, i in enumerate(idx):
        s0 = round(starts[k], 3); e0 = round(starts[k + 1] if k + 1 < len(idx) else b, 3)
        if abs(s0 - W[i]['s']) > .05: moved += 1
        W[i]['s'], W[i]['e'] = s0, e0
json.dump(W, open('audio/words.json', 'w'), indent=0)
open('web/words.js', 'w').write('const WORDS=' + json.dumps(W) + ';\nconst VO_DUR=' + (vo.group(1) if vo else '0') + ';\nconst SPEAKERS=' + (sp.group(1) if sp else '{}') + ';\n')
print(f'align_fix: {moved} of {len(W)} words moved into their line windows')
