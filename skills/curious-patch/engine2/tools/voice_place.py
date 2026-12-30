#!/usr/bin/env python3
"""Voice placement (v10.2): put each spoken line at the time the scene needs it.

  voice_place.py lines        -> web/lines.js  (const LINES = [{i, who, text, dur}]) from audio/lines.json, so a
                                  shots file can size its blocks around the real line lengths
  voice_place.py place        -> audio/vo.wav from audio/vo_raw.wav, audio/lines.json and audio/voice_at.json
                                  ([[line, t], ...] written by render.js voiceplan from window.VOICE_AT) + the
                                  picture length audio/voice_at.json "dur"; lines never overlap (a late line is pushed)
Run from the episode folder. The original line audio is not changed, only moved (no time stretch)."""
import json, sys, numpy as np, soundfile as sf

mode = sys.argv[1] if len(sys.argv) > 1 else 'place'
L = json.load(open('audio/lines.json'))
if mode == 'lines':
    open('web/lines.js', 'w').write('const LINES = ' + json.dumps([{k: l[k] for k in ('i', 'who', 'text', 'dur')} for l in L]) + ';\n')
    print(len(L), 'lines -> web/lines.js'); sys.exit(0)
raw, sr = sf.read('audio/vo_raw.wav'); raw = raw if raw.ndim == 1 else raw.mean(1)
P = json.load(open('audio/voice_at.json')); at = {int(i): float(t) for i, t in P['at']}; dur = float(P['dur'])
if len(at)!=len(P['at']) or set(at)!={l['i'] for l in L} or not all(np.isfinite(t) and t>=0 for t in at.values()): raise ValueError('Require one nonnegative placement per line')
out = np.zeros(int(round(dur * sr)), dtype=np.float32); end = 0.0; placed = []
for l in L:
    if l['i'] not in at: continue
    a = int(round(l['start'] * sr)); n = int(round(l['dur'] * sr)); seg = raw[a:a + n]
    # V11: an approved interruption (lines.json "overlap", from the external voice manifest) may start that much
    # before the previous line ends; every other line still waits for the previous one (+0.04 s)
    ov = float(l.get('overlap', 0) or 0)
    t = max(at[l['i']], end + .04 - ov)
    b = int(round(t * sr))
    if not len(seg) or b + len(seg)>len(out): raise ValueError(f"Line {l['i']} missing or outlasts picture, extend the authored scene")
    out[b:b+len(seg)] += seg
    end = max(end, t + len(seg) / sr); placed.append({'i': l['i'], 'who': l['who'], 'asked': at[l['i']], 'placed': round(t, 3), 'end': round(t + len(seg) / sr, 3), **({'overlap': ov} if ov else {})})
out = out[:int(round(dur * sr))]
if sr != 44100:
    n = int(round(len(out) * 44100 / sr)); out = np.interp(np.linspace(0, len(out) - 1, n), np.arange(len(out)), out).astype(np.float32); sr = 44100
sf.write('audio/vo.wav', out, sr)
json.dump(placed, open('audio/voice_placed.json', 'w'), indent=1)
late = [p for p in placed if p['placed'] - p['asked'] > .02]
print(f'{len(placed)} lines placed over {dur:.2f} s' + (f'; {len(late)} pushed later: ' + ', '.join(f"#{p['i']} +{p['placed'] - p['asked']:.2f}s" for p in late) if late else ''))
