#!/usr/bin/env python3
"""Voiceover with Kokoro (free, on this computer). Run from a reel folder.

    tts.py [speed]

Reads script.json: a list of lines, each a string (narrator) or {"text": "...", "who": "mom"}.
Each speaker gets its own voice (VOICES below, override with "voice" on a line), lines are joined
with the reference pacing: ~0.12 s of air, a beat after the hook and after ? and !.
Writes audio/vo_raw.wav and audio/lines.json ([{i, who, text, start, dur}]).
Reference pacing: 150 wpm short-form, 130 wpm long-form (analysis/tools/summarize.py).
"""
import json
import os
import shutil
import sys
import tempfile

import numpy as np
import soundfile as sf

KIT = os.path.realpath(os.path.join(os.path.dirname(os.path.realpath(__file__)), '..', '..', '..', '..', 'kit'))
from kokoro_onnx import Kokoro, EspeakConfig  # noqa: E402
import espeakng_loader  # noqa: E402

VOICES = {
    'narrator': 'am_puck', 'pip': 'af_sky', 'mina': 'af_nova', 'bean': 'af_sky', 'mom': 'af_heart',
    'dad': 'am_michael', 'nana': 'bf_emma', 'pops': 'bm_george', 'leo': 'am_echo', 'bloom': 'af_sarah',
    'zoe': 'af_bella', 'hollow': 'am_onyx', 'noob': 'am_eric', 'device': 'af_alloy',
}
PITCH = {'pip': 1.08, 'mina': 1.12, 'bean': 1.16, 'zoe': 1.05}   # small kid lift (resample)


def espeak():
    data = espeakng_loader.get_data_path()
    if len(data) > 100:                      # espeak-ng fails on long data paths
        short = os.path.join(tempfile.gettempdir(), 'kokoro-espeak-ng-data')
        if not os.path.exists(os.path.join(short, 'phontab')):
            shutil.rmtree(short, ignore_errors=True)
            shutil.copytree(data, short)
        data = short
    return EspeakConfig(lib_path=espeakng_loader.get_library_path(), data_path=data)


def main():
    speed = float(sys.argv[1]) if len(sys.argv) > 1 else 1.12
    k = Kokoro(os.path.join(KIT, 'models/kokoro-v1.0.onnx'), os.path.join(KIT, 'models/voices-v1.0.bin'), espeak_config=espeak())
    lines = json.load(open('script.json'))
    os.makedirs('audio', exist_ok=True)
    out, meta, t, sr0 = [], [], 0.0, None
    for i, L in enumerate(lines):
        if isinstance(L, str):
            L = {'text': L, 'who': 'narrator'}
        who = L.get('who', 'narrator')
        voice = L.get('voice') or VOICES.get(who, VOICES['narrator'])
        samples, sr = k.create(L['text'], voice=voice, speed=L.get('speed', speed), lang='en-us')
        sr0 = sr0 or sr
        a = np.abs(samples)
        idx = np.where(a > 0.01)[0]
        if len(idx):
            samples = samples[max(0, idx[0] - int(0.02 * sr)): idx[-1] + int(0.05 * sr)]
        p = PITCH.get(who,1) * L.get('inflection',1)
        if abs(p-1)>1e-6:                       # pitch up by playing faster, then stretch back is not needed: kids talk fast
            n = int(len(samples) / p)
            samples = np.interp(np.linspace(0, len(samples) - 1, n), np.arange(len(samples)), samples).astype(np.float32)
        meta.append({'i': i, 'who': who, 'text': L['text'], 'start': round(t, 3), 'dur': round(len(samples) / sr, 3)})
        out.append(samples)
        gap = 0.12 + (0.14 if i == 0 or L['text'].rstrip().endswith(('?', '!')) else 0) + L.get('pause', 0)
        out.append(np.zeros(int(gap * sr), dtype=samples.dtype))
        t += len(samples) / sr + gap
    vo = np.concatenate(out)
    sf.write('audio/vo_raw.wav', vo, sr0)
    json.dump(meta, open('audio/lines.json', 'w'), indent=1)
    words = sum(len(m['text'].split()) for m in meta)
    print(f'{len(meta)} lines, {len(vo) / sr0:.2f} s, {words / (len(vo) / sr0) * 60:.0f} wpm')


if __name__ == '__main__':
    main()
