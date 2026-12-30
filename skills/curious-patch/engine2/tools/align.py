#!/usr/bin/env python3
"""Word timings + lip-sync loudness for a reel folder (run from the reel folder).
    align.py [audio/vo.wav]
Reads script.json (one entry per line: a string, or {"text", "who"} for a character line), writes:
  audio/words.json   [{w, s, e, line}]   word starts/ends in seconds
  web/words.js       const WORDS = [...]
  web/amp.js         const AMP = [...]    voice loudness per frame (30 fps), 0..1, drives mouths
Long audio is recognised in ~20 s chunks cut at quiet points, so long-form episodes align too.
"""
import json, os, re, sys
import numpy as np
KIT = os.path.realpath(os.path.join(os.path.dirname(os.path.realpath(__file__)), '..', '..', '..', '..', 'kit'))
sys.path.insert(0, KIT)
import words as kw  # noqa: E402

src = sys.argv[1] if len(sys.argv) > 1 else 'audio/vo.wav'
lines = json.load(open('script.json'))
speakers = {i: L['who'] for i, L in enumerate(lines) if isinstance(L, dict) and L.get('who', 'narrator') != 'narrator'}
lines = [L if isinstance(L, str) else L['text'] for L in lines]
a = kw.load(src)


def recognise_long(a, target=20.0, search=3.0):
    if len(a) / kw.SR < 28:
        return kw.recognise(a)
    hop = kw.SR // 50
    n = len(a) // hop
    e = np.sqrt(np.mean(a[:n * hop].reshape(n, hop) ** 2, axis=1) + 1e-12)
    cuts = [0]
    while cuts[-1] / kw.SR + target < len(a) / kw.SR - 2:
        t = cuts[-1] / kw.SR + target
        lo, hi = int((t - search) * 50), int((t + search) * 50)
        cuts.append((lo + int(np.argmin(e[lo:hi]))) * hop)
    cuts.append(len(a))
    words = []
    for s0, s1 in zip(cuts[:-1], cuts[1:]):
        words += [[w, t + s0 / kw.SR] for w, t in kw.recognise(a[s0:s1])]
    return words


heard = recognise_long(a)
script_words, line_of = [], []
for li, L in enumerate(lines):
    for w in L.split():
        script_words.append(w); line_of.append(li)
timed = kw.follow_script(heard, ' '.join(script_words))
dur = len(a) / kw.SR
out = []
for i, (w, t) in enumerate(timed):
    e = timed[i + 1][1] if i + 1 < len(timed) else dur
    out.append({'w': w, 's': round(t, 3), 'e': round(min(e, t + 1.0), 3), 'line': line_of[i]})
os.makedirs('audio', exist_ok=True); os.makedirs('web', exist_ok=True)
json.dump(out, open('audio/words.json', 'w'), indent=0)
open('web/words.js', 'w').write('const WORDS=' + json.dumps(out) + ';\nconst VO_DUR=' + str(round(dur, 3)) + ';\nconst SPEAKERS=' + json.dumps(speakers) + ';\n')

# loudness per video frame for lip sync
FPS = 30; hop = kw.SR // FPS
n = int(np.ceil(len(a) / hop))
rms = np.array([np.sqrt(np.mean(a[i * hop:(i + 1) * hop] ** 2) + 1e-12) for i in range(n)])
db = 20 * np.log10(rms + 1e-9)
amp = np.clip((db + 42) / 26, 0, 1)            # -42 dB -> closed, -16 dB -> fully open
amp = np.convolve(amp, [.25, .5, .25], 'same')
open('web/amp.js', 'w').write('const AMP=[' + ','.join(f'{x:.2f}' for x in amp) + '];\n')

print(f'{len(out)} words, {dur:.2f} s')
cur = []
for w in out:
    cur.append(f"{w['w']}@{w['s']:.2f}")
    if re.search(r'[.?!]$', w['w']):
        print(' '.join(cur)); cur = []
if cur: print(' '.join(cur))
