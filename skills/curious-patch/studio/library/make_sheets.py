import json, os, sys
from PIL import Image, ImageDraw, ImageFont
fw, fh, cols, rows = 168, 299, 3, 4          # one frame; a shot = 3 frames (start, middle, end)
try: font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf', 15)
except Exception: font = ImageFont.load_default()
out = {}
for s in ['S1','S2','S3','S4','S5','S6','S7','S8']:
    d = json.load(open(f'{s}/shots.json')); shots = d['shots']; per = cols * rows; out[s] = []
    for k in range(0, len(shots), per):
        grp = shots[k:k + per]
        S = Image.new('RGB', (cols * fw * 3 + (cols - 1) * 10, rows * (fh + 24)), (20, 20, 28)); dr = ImageDraw.Draw(S)
        for j, sh in enumerate(grp):
            cx, cy = (j % cols) * (fw * 3 + 10), (j // cols) * (fh + 24)
            for m, key in enumerate(sh['keys'][:3]):
                p = f'{s}/keys/{key}'
                if os.path.exists(p): S.paste(Image.open(p).convert('RGB').resize((fw, fh)), (cx + m * fw, cy + 24))
            dr.text((cx + 4, cy + 4), f"#{sh['i']}  {sh['t0']:.1f}s  {sh['dur']:.1f}s  {','.join(sh.get('move') or [])}  z{sh['zoom']:.2f}", fill=(255, 230, 80), font=font)
        p = f'library/sheets/{s}_{k // per:02d}.jpg'; S.save(p, quality=82); out[s].append(p)
    print(s, len(shots), 'shots ->', len(out[s]), 'sheets')
json.dump(out, open('library/sheets/index.json', 'w'), indent=1)
