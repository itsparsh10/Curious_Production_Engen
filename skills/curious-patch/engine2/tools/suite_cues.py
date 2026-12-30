#!/usr/bin/env python3
"""Sound cues for a suite / episode build FROM THE PHYSICAL EVENTS of the trace (tools/trace.js), so every sound
sits on the frame of the contact that causes it: grabs, releases, landings in a container, take-offs, ceiling
impacts, landings, footsteps, slips.

  suite_cues.py <trace.json> <build dir>       writes <build>/audio/cues.json (+ a silent vo.wav if there is none)
"""
import json, os, sys
import numpy as np, soundfile as sf

T = json.load(open(sys.argv[1])); B = sys.argv[2]; NOBEATS = '--no-beats' in sys.argv
meta, frames = T['meta'], T['frames']; fps = meta['fps']
SFX = {'contact': ('cloth', .5), 'release': ('whoosh', .45), 'takeoff': ('boing', .45), 'impact': ('impact', .75),
       'land': ('thud', .42), 'step': ('step', .32), 'slip': ('squeak', .6)}
cues, seen = [], set()
shots = {}
for fr in frames:
    if 'cast' not in fr:
        continue
    t0 = round(fr['f'] / fps - fr['lt'], 3)
    shots.setdefault(t0, fr)
for t0, fr in shots.items():
    for c in fr['cast']:
        for e in c.get('events') or []:
            kind = e[1]
            if kind not in SFX:
                continue
            name, g = SFX[kind]
            if kind == 'takeoff' and c['y'] < meta.get('floor', 1e9) - 100:
                name, g = 'spring', .55           # off a mattress / raised surface
            t = round(t0 + e[0], 3)
            key = (round(t * fps), name)
            if key in seen:
                continue
            seen.add(key); cues.append([t, name, g])
# prop transitions: AIR -> IN (into a container), AIR -> REST, REST -> HELD (a pickup / lift, if no contact event)
prev = {}
for fr in frames:
    for p in fr.get('props', []):
        s0 = prev.get(p['id'])
        if s0 == 'air' and p['state'] == 'in':
            cues.append([round(fr['f'] / fps, 3), 'plop', .65])
        if s0 == 'air' and p['state'] == 'rest':
            cues.append([round(fr['f'] / fps, 3), 'thud', .4])
        prev[p['id']] = p['state']
# authored cues from the shots (window CUES: discovery, magic, transformation) are kept as written
cues += [list(c) for c in meta.get('cues') or []]
# shot-specific beats of the MOTION suite only (the double take snap, the collectible's sparkle, the strain)
for s in ([] if NOBEATS else meta.get('suite') or []):
    for sh in s['shots']:
        a = sh['t0']
        if s['id'] == 'T6':
            cues += [[a + .3, 'sparkle', .35], [a + 1.6, 'pop', .5]]
        if s['id'] == 'T9':
            cues += [[a + .95, 'creak', .45]]
        if s['id'] == 'T4':
            cues += [[a + 1.4, 'wobble', .35]]
cues = sorted(c for c in cues if 0 <= c[0] < meta['dur'])
os.makedirs(os.path.join(B, 'audio'), exist_ok=True)
prev = os.path.join(B, 'audio', 'cues.json'); music = [[0, 'silence']]
if '--keep-music' in sys.argv and os.path.exists(prev): music = json.load(open(prev)).get('music') or music
json.dump({'cues': cues, 'dur': meta['dur'], 'shots': len(meta['spans']), 'music': music}, open(prev, 'w'))
vo = os.path.join(B, 'audio', 'vo.wav')
if not os.path.exists(vo):
    sf.write(vo, np.zeros(int(44100 * meta['dur'])), 44100)
print(len(cues), 'cues ->', os.path.join(B, 'audio', 'cues.json'))
