#!/usr/bin/env python3
"""make_cut_sheets.py : one row per CUT (last frame of shot A | first frame of shot B | middle of B), with the words
spoken around the cut ('|' marks the cut), for labelling the competitor's editing grammar.
Writes .work/study/library/cuts/<S>_NN.jpg (8 cuts per sheet) and cuts/<S>.json (cut index -> words, times)."""
import json, os
from PIL import Image, ImageDraw, ImageFont

ST = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..', '..', '.work', 'study'))
OUT = os.path.join(ST, 'library', 'cuts'); os.makedirs(OUT, exist_ok=True)
fw, fh, per = 180, 320, 8
try: font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf', 15)
except Exception: font = ImageFont.load_default()
for s in ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8']:
    S = json.load(open(f'{ST}/{s}/shots.json'))['shots']; Wd = json.load(open(f'{ST}/{s}/audio.words.json'))
    cuts = []
    for i in range(1, len(S)):
        t = S[i]['t0']
        before = ' '.join(w['w'] for w in Wd if t - 1.0 <= w['s'] < t)[-38:]
        after = ' '.join(w['w'] for w in Wd if t <= w['s'] < t + 1.0)[:38]
        cuts.append({'cut': i, 't': t, 'from_shot': i - 1, 'to_shot': i, 'words': f'{before} | {after}', 'dur_a': S[i - 1]['dur'], 'dur_b': S[i]['dur']})
    json.dump(cuts, open(f'{OUT}/{s}.json', 'w'), indent=1)
    for k in range(0, len(cuts), per):
        grp = cuts[k:k + per]; cols = 2
        rows = (len(grp) + cols - 1) // cols
        im = Image.new('RGB', (cols * (fw * 3 + 24), rows * (fh + 28)), (18, 18, 26)); d = ImageDraw.Draw(im)
        for j, c in enumerate(grp):
            x0, y0 = (j % cols) * (fw * 3 + 24), (j // cols) * (fh + 28)
            A, B = S[c['from_shot']]['keys'], S[c['to_shot']]['keys']
            for m, key in enumerate([A[-1], B[0], B[1] if len(B) > 1 else B[0]]):
                p = f'{ST}/{s}/keys/{key}'
                if os.path.exists(p): im.paste(Image.open(p).convert('RGB').resize((fw, fh)), (x0 + m * fw + (8 if m else 0), y0 + 28))
            d.rectangle([x0 + fw + 1, y0 + 28, x0 + fw + 6, y0 + 28 + fh], fill=(255, 60, 60))
            d.text((x0 + 4, y0 + 5), f"cut {c['cut']} {c['t']:.2f}s  \"{c['words']}\"", fill=(255, 230, 80), font=font)
        im.save(f'{OUT}/{s}_{k // per:02d}.jpg', quality=82)
    print(s, len(cuts), 'cuts')
