#!/usr/bin/env python3
"""Word-timed transcript of a long reference video (Parakeet via kit/words.py, in ~20 s chunks).

    transcribe.py <audio.wav> [more.wav ...]

Writes <audio>.words.json ([{"w", "s", "e"}]) and <audio>.txt (one sentence per line, with times).
Chunks are cut at the quietest point near every 20 s so no word is split.
"""
import json
import os
import sys

import numpy as np

KIT = os.path.realpath(os.path.join(os.path.dirname(__file__), '..', '..', '..', '..', 'kit'))
sys.path.insert(0, KIT)
import words as kw  # noqa: E402

SR = kw.SR


def chunks(a, target=20.0, search=3.0):
    hop = SR // 50
    n = len(a) // hop
    e = np.sqrt(np.mean(a[:n * hop].reshape(n, hop) ** 2, axis=1) + 1e-12)
    cuts = [0]
    while True:
        t = cuts[-1] / SR + target
        if t >= len(a) / SR - 2:
            break
        lo, hi = int((t - search) * 50), int((t + search) * 50)
        k = lo + int(np.argmin(e[lo:hi]))
        cuts.append(k * hop)
    cuts.append(len(a))
    return list(zip(cuts[:-1], cuts[1:]))


def main():
    rec = kw.recognizer()
    for path in sys.argv[1:]:
        a = kw.load(path)
        words = []
        for s0, s1 in chunks(a):
            st = rec.create_stream()
            st.accept_waveform(SR, a[s0:s1])
            rec.decode_stream(st)
            r = st.result
            cur = []
            for tok, ts in zip(r.tokens, r.timestamps):
                if tok.startswith((' ', '▁')) or not cur:
                    cur.append([tok.strip(' ▁'), float(ts) + s0 / SR])
                else:
                    cur[-1][0] += tok
            words += [w for w in cur if w[0]]
        dur = len(a) / SR
        out = []
        for i, (w, t) in enumerate(words):
            e = words[i + 1][1] if i + 1 < len(words) else dur
            out.append({'w': w, 's': round(t, 3), 'e': round(min(e, t + 1.2), 3)})
        base = os.path.splitext(path)[0]
        json.dump(out, open(base + '.words.json', 'w'))
        lines, cur, t0 = [], [], None
        for w in out:
            if t0 is None:
                t0 = w['s']
            cur.append(w['w'])
            if w['w'].endswith(('.', '?', '!')):
                lines.append(f"[{t0:7.2f}] {' '.join(cur)}")
                cur, t0 = [], None
        if cur:
            lines.append(f"[{t0:7.2f}] {' '.join(cur)}")
        open(base + '.txt', 'w').write('\n'.join(lines) + '\n')
        wpm = len(out) / (dur / 60)
        print(f'{path}: {len(out)} words, {wpm:.0f} wpm, {len(lines)} sentences')


if __name__ == '__main__':
    main()
