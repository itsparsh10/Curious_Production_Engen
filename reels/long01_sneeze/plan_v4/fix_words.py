#!/usr/bin/env python3
"""fix_words.py <episode dir> : keep every word inside the window where its line was placed (audio/lines.json).
The aligner drifts on short shouted lines; a line whose first word is > .25 s from its placement is respaced inside
[start, start + dur] by syllable weight. Rewrites audio/words.json and web/words.js (same format as align.py).
VO_DUR is 265.1 so the engine (DUR = max(picture end, VO_DUR + .4)) renders exactly 265.5 s = 7,965 frames."""
import json, os, re, sys

ep = sys.argv[1]
W = json.load(open(os.path.join(ep, 'audio', 'words.json')))
L = {m['i']: m for m in json.load(open(os.path.join(ep, 'audio', 'lines.json')))}
by = {}
for w in W: by.setdefault(w['line'], []).append(w)
fixed = 0
for i, ws in by.items():
    m = L[i]; a, b = m['start'], m['start'] + m['dur']
    if m.get('parts'):                       # a split line: each part's words inside that part's own window
        k0 = 0
        for P in m['parts']:
            n = len(P['text'].split()); grp = ws[k0:k0 + n]; k0 += n
            wt = [max(1, len(re.findall(r'[aeiouy]+', w['w'].lower()))) + .3 for w in grp]; tot = sum(wt); t = P['start']
            for w, kk in zip(grp, wt):
                d = P['dur'] * kk / tot; w['s'], w['e'] = round(t, 3), round(t + d * .92, 3); t += d
        fixed += 1; continue
    if abs(ws[0]['s'] - a) <= .25 and ws[-1]['s'] < b:
        continue
    wt = [max(1, len(re.findall(r'[aeiouy]+', w['w'].lower()))) + .3 for w in ws]; tot = sum(wt); t = a
    for w, k in zip(ws, wt):
        d = (b - a) * k / tot; w['s'], w['e'] = round(t, 3), round(t + d * .92, 3); t += d
    fixed += 1
json.dump(W, open(os.path.join(ep, 'audio', 'words.json'), 'w'), indent=0)
script = json.load(open(os.path.join(ep, 'script.json')))
speakers = {str(i): (x.get('who', 'narrator') if isinstance(x, dict) else 'narrator') for i, x in enumerate(script)}
open(os.path.join(ep, 'web', 'words.js'), 'w').write('const WORDS=' + json.dumps(W) + ';\nconst VO_DUR=265.1;\nconst SPEAKERS=' + json.dumps(speakers) + ';\n')
print(f'{len(W)} words, {fixed} lines respaced inside their placement')
