#!/usr/bin/env python3
"""find_refs.py <words...> [--template t] [--purpose p] [-n 8] : search the 425 labelled competitor shots.

Matches words against each shot's picture fields (subject, action, hero object, place, change, note) and prints the
best hits with their Short, time, template and what made the shot work. Use it before designing a beat:
  python3 find_refs.py reveal egg --purpose reveal
  python3 find_refs.py giant face shock
The sheets with the actual frames are in .work/study/library/sheets/<Short>_NN.jpg (12 shots per sheet).
"""
import json, os, sys, glob

LIB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'library')
a = sys.argv[1:]
def opt(k, d=None):
    if k in a: i = a.index(k); v = a[i + 1]; del a[i:i + 2]; return v
    return d
tpl, pur, n = opt('--template'), opt('--purpose'), int(opt('-n', 8))
words = [w.lower() for w in a]
hits = []
for f in sorted(glob.glob(os.path.join(LIB, 'S?.json'))):
    s = os.path.basename(f)[:-5]
    for x in json.load(open(f))['shots']:
        if tpl and x.get('template') != tpl: continue
        if pur and x.get('purpose') != pur: continue
        text = ' '.join(str(x.get(k) or '') for k in ('template', 'subject', 'action', 'hero_object', 'place', 'change', 'note', 'purpose')).lower()
        score = sum(text.count(w) for w in words) if words else 1
        if score: hits.append((score, s, x))
hits.sort(key=lambda h: -h[0])
for sc, s, x in hits[:n]:
    print(f"{s} #{x['i']:>2} {x['t0']:5.1f}s {x['template']:<14} {x['purpose']:<11} sheet {s}_{x['i'] // 12:02d}.jpg")
    print(f"     {x.get('subject')} | {x.get('action')} | object: {x.get('hero_object')} | place: {x.get('place')}")
    print(f"     change: {x.get('change')} | why it works: {x.get('note')}")
if not hits: print('no match; try fewer words or drop --template / --purpose')
