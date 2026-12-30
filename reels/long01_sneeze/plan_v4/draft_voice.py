#!/usr/bin/env python3
"""draft_voice.py <episode dir> : a temporary Kokoro voice placed on the V4 timeline (each line starts at its CSV cue
and is re-spoken faster until it fits). Writes <episode>/audio/vo.wav (265.5 s, 44.1 kHz mono) and audio/lines.json.
Replace with the ElevenLabs recording later: the plan is timed to the CSV, not to this voice."""
import json, os, sys
import numpy as np, soundfile as sf

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'skills', 'curious-patch', 'engine2', 'tools'))
import tts  # noqa: E402  (VOICES, PITCH, espeak, KIT)
from kokoro_onnx import Kokoro  # noqa: E402

SR = 44100
VO = dict(tts.VOICES, pip2='af_sky', mina2='af_nova', crowd='af_sky', device='af_alloy')
PITCH = dict(tts.PITCH, pip2=1.08, mina2=1.16, crowd=1.08)
TOTAL = 265.5
# lines whose parts must land on the picture's beats: (text, offset from the cue start). S18: "widen before the
#   sneeze", so ACHOO! lands on the wide shot's poof at 0:50.8, not 0.3 s after "Ah..."
SPLIT = {'S18': [('Ah...', .06), ('ACHOO!', 1.8)]}


def resample(x, sr0, sr1):
    n = int(len(x) * sr1 / sr0)
    return np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x).astype(np.float32)


def say(k, text, who, speed):
    s, sr = k.create(text, voice=VO.get(who, VO['narrator']), speed=speed, lang='en-us')
    a = np.abs(s); idx = np.where(a > .01)[0]
    if len(idx): s = s[max(0, idx[0] - int(.02 * sr)): idx[-1] + int(.05 * sr)]
    p = PITCH.get(who, 1)
    if abs(p - 1) > 1e-6: s = resample(s, len(s), len(s) / p) if False else np.interp(np.linspace(0, len(s) - 1, int(len(s) / p)), np.arange(len(s)), s).astype(np.float32)
    return resample(s, sr, SR)


def main():
    ep = sys.argv[1]
    cues = json.load(open(os.path.join(os.path.dirname(__file__), 'cues.json')))
    k = Kokoro(os.path.join(tts.KIT, 'models/kokoro-v1.0.onnx'), os.path.join(tts.KIT, 'models/voices-v1.0.bin'), espeak_config=tts.espeak())
    out = np.zeros(int(TOTAL * SR), np.float32); meta = []
    for c in cues:
        if c['line'] is None: continue
        if c['id'] in SPLIT:
            parts = []
            for j, (txt, off) in enumerate(SPLIT[c['id']]):
                end = SPLIT[c['id']][j + 1][1] - .05 if j + 1 < len(SPLIT[c['id']]) else c['t1'] - c['t0'] - .06
                p = say(k, txt, c['who'], 1.0)
                if len(p) / SR > end - off: p = p[:int((end - off) * SR)]
                st = c['t0'] + off; i = int(st * SR); out[i:i + len(p)] += p[:len(out) - i]
                parts.append({'text': txt, 'start': round(st, 3), 'dur': round(len(p) / SR, 3)})
            meta.append({'i': c['line'], 'who': c['who'], 'text': c['text'], 'start': parts[0]['start'],
                         'dur': round(parts[-1]['start'] + parts[-1]['dur'] - parts[0]['start'], 3), 'speed': 1.0, 'parts': parts})
            continue
        slot = c['t1'] - c['t0'] - .12
        speed = .95 if c['who'] in ('narrator', 'device') else 1.0
        s = say(k, c['text'], c['who'], speed)
        while len(s) / SR > slot and speed < 1.9:
            speed += .1; s = say(k, c['text'], c['who'], speed)
        if len(s) / SR > slot: s = s[:int(slot * SR)]
        if c['who'] == 'crowd':                       # a crowd: the same line from many mouths, slightly apart
            mix = s.copy()
            for d, g in ((.025, .8), (.05, .7), (.08, .6)):
                o = int(d * SR); mix[o:] += s[:len(s) - o] * g
            s = mix / 2.2
        st = c['t0'] + .06
        if c['id'] == 'S77': st = max(c['t0'], 238.0 - len(s) / SR)   # "Bless you!" ends exactly at 3:58 (00:02)
        i = int(st * SR); out[i:i + len(s)] += s[:len(out) - i]
        meta.append({'i': c['line'], 'who': c['who'], 'text': c['text'], 'start': round(st, 3), 'dur': round(len(s) / SR, 3), 'speed': round(speed, 2)})
    pk = np.abs(out).max(); out = out / max(pk, 1e-6) * .89
    os.makedirs(os.path.join(ep, 'audio'), exist_ok=True)
    sf.write(os.path.join(ep, 'audio', 'vo.wav'), out, SR)
    json.dump(meta, open(os.path.join(ep, 'audio', 'lines.json'), 'w'), indent=1)
    print(f'{len(meta)} lines placed, {len(out) / SR:.2f} s, fastest speed {max(m["speed"] for m in meta)}')


if __name__ == '__main__':
    main()
