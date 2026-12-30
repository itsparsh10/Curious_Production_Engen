#!/usr/bin/env python3
"""parts.py : list every scene part a scene spec may use, with its default size and options.
Reads the adapters in engine2/web/sets_studio.js, so the list is always the one the engine really supports."""
import os, re

SRC = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'engine2', 'web', 'sets_studio.js')
s = open(SRC).read()
sizes = dict((k, (int(w), int(h))) for k, w, h in re.findall(r"(\w+): \[(\d+), (\d+)\]", s.split('const SIZE = {')[1].split('};')[0]))
wall = re.search(r"const WALL = new Set\(\[(.*?)\]\)", s).group(1).replace("'", '').split(', ')
names = sorted(set(re.findall(r"^\s{4}(\w+): \(c, R, it", s, re.M)))
print(f'{len(names)} parts (x = offset from centre; wall parts take y = centre height above the wall base)\n')
for n in names:
    m = re.search(r"^\s{4}" + n + r": \(c, R, it.*?(?=^\s{4}\w+: \(c, R, it|^  \};|\Z)", s, re.M | re.S); body = m.group(0) if m else ''
    opts = sorted(set(re.findall(r"it\.(\w+)", body)) - {'w', 'h'})
    w, h = sizes.get(n, ('?', '?'))
    print(f"  {n:<12} {'wall ' if n in wall else 'floor'}  default {w}x{h}  options: {', '.join(opts) or '-'}")
# ---- V15 parts (engine2/web/sets_v15_wall.js, sets_v15_floor.js): clean storybook style, palette colours ('@role')
import glob
print('\nV15 parts (use in "style": "v15" scenes; colours default to the palette)\n')
for f in sorted(glob.glob(os.path.join(os.path.dirname(SRC), 'sets_v15_*.js'))):
    t = open(f).read()
    for m in re.finditer(r"(?:^  |^)(?:add|PARTS\.add)\('(\w+)', \(c, R, it, x, (yB|y)[^\n]*?\n(.*?)\n\s*\}, (?:(\d+), (\d+)|\{ size: \[(\d+), (\d+)\] \})", t, re.M | re.S):
        name, ykind, body = m.group(1), m.group(2), m.group(3)
        w = m.group(4) or m.group(6); h = m.group(5) or m.group(7)
        opts = sorted(set(re.findall(r"it\.(\w+)", body)) - {'w', 'h'})
        doc = re.search(r"//\s*" + name + r":([^\n]*)", t)
        print(f"  {name:<14} {'wall ' if ykind == 'y' else 'floor'}  default {w}x{h}  options: {', '.join(opts) or '-'}")
        if doc: print(f"  {'':<14} {doc.group(1).strip()[:150]}")
