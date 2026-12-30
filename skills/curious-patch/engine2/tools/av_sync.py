#!/usr/bin/env python3
"""Lip-sync check (v10.2): the mouths the engine drew (trace) against the voice track (wav) and the word timings.

  av_sync.py <trace.json> <vo.wav> [--words audio/words.json] [--lines audio/lines.json] [--out report.json]

Measures, all from the render's own trace (tools/trace.js) and the audio actually muxed:
  LIP_SYNC_LAG      the lag (frames) that best lines up "a mouth is open" with "the voice is loud" (cross-correlation
                    over -8..+8 frames); 0-1 frame = PASS, 2 = minor, more = FAIL
  MOUTH_COVERAGE    share of spoken-word frames on which the speaking character's mouth is moving
  SILENT_MOUTH      frames where a mouth moves while that character has no word within 0.2 s
"""
import argparse, json, math, wave
import numpy as np

ap = argparse.ArgumentParser(); ap.add_argument('trace'); ap.add_argument('wav'); ap.add_argument('--words'); ap.add_argument('--lines'); ap.add_argument('--out')
a = ap.parse_args()
T = json.load(open(a.trace)); fps = T['meta']['fps']
frames = [f for f in T['frames'] if 'cast' in f]
nF = max(f['f'] for f in frames) + 1
CLOSED = {None, 'm', 'rest', 'smile', 'flat', 'smirk'}
openK = np.zeros(nF); anyM = {}
for fr in frames:
    for c in fr['cast']:
        m = c.get('mouth')
        if m is not None:
            anyM.setdefault(c['id'], set()).add(fr['f'])
        if m not in CLOSED:
            openK[fr['f']] = 1
# voice envelope per frame
w = wave.open(a.wav); sr = w.getframerate(); ch = w.getnchannels(); raw = w.readframes(w.getnframes()); w.close()
x = np.frombuffer(raw, dtype=np.int16).astype(np.float32)
if ch > 1: x = x.reshape(-1, ch).mean(1)
hop = sr / fps
env = np.array([math.sqrt(float(np.mean(x[int(i * hop):int((i + 1) * hop)] ** 2))) if int(i * hop) < len(x) else 0.0 for i in range(nF)])
loud = (env > max(200.0, .12 * np.percentile(env, 98))).astype(float)
best, lagB = -2, 0
for lag in range(-8, 9):
    # lag > 0: the mouth opens AFTER the voice
    if lag >= 0: aa, bb = openK[lag:], loud[:nF - lag]
    else: aa, bb = openK[:nF + lag], loud[-lag:]
    if aa.std() == 0 or bb.std() == 0: continue
    r = float(np.corrcoef(aa, bb)[0, 1])
    if r > best: best, lagB = r, lag
res = {'fps': fps, 'frames': int(nF)}
st = 'PASS' if abs(lagB) <= 1 else 'PASS WITH MINOR ISSUES' if abs(lagB) <= 2 else 'FAIL'
res['LIP_SYNC_LAG'] = {'status': st, 'lag_frames': lagB, 'correlation': round(best, 3), 'detail': f'mouth-open vs voice-loud best aligned at {lagB:+d} frames (r = {best:.2f}; + = mouth late)'}
if a.words and a.lines:
    W = json.load(open(a.words)); L = {l['i']: l['who'] for l in json.load(open(a.lines))}
    spoken, cov, words_by = 0, 0, {}
    for wd in W:
        who = L.get(wd['line']);
        if who is None: continue
        # V11: a sound that does not come from the character's mouth (stomach growl, offscreen line, narration
        # token; words.json "mouth": false, tools/voice_ingest.py) is not speech the mouth must show
        if wd.get('mouth') is False: continue
        words_by.setdefault(who, []).append((wd['s'], wd['e']))
        for f in range(int(math.ceil(wd['s'] * fps)), int(wd['e'] * fps)):
            spoken += 1; cov += f in anyM.get(who, set())
    sil = []
    for who, fs in anyM.items():
        spans = words_by.get(who, [])
        for f in sorted(fs):
            t = f / fps
            if not any(s - .2 <= t <= e + .2 for s, e in spans): sil.append((who, f))
    c = cov / max(1, spoken)
    res['MOUTH_COVERAGE'] = {'status': 'PASS' if c >= .9 else 'PASS WITH MINOR ISSUES' if c >= .75 else 'FAIL', 'share': round(c, 3), 'detail': f'{cov} of {spoken} spoken-word frames show the speaker\'s mouth moving ({100 * c:.0f} %)'}
    res['SILENT_MOUTH'] = {'status': 'PASS' if len(sil) <= 3 else 'PASS WITH MINOR ISSUES' if len(sil) <= 12 else 'FAIL', 'frames': len(sil), 'examples': sil[:10], 'detail': f'{len(sil)} frames with a moving mouth and no word of that character within 0.2 s'}
if a.out: json.dump(res, open(a.out, 'w'), indent=1)
for k, v in res.items():
    if isinstance(v, dict): print(f"{k:16s} {v['status']:24s} {v['detail']}")
