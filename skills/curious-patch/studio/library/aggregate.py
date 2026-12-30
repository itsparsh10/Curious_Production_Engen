import json, collections as C, statistics as st, sys
S = ['S1','S2','S3','S4','S5','S6','S7','S8']
D = {s: json.load(open(f'{s}.json')) for s in S}
if len(sys.argv) > 1: D.update({k: json.load(open(f'{k}.json')) for k in sys.argv[1:]})
FACE = {'giant_face', 'face_cu'}
def story(sh): return [x for x in sh if x.get('purpose') != 'loop' and x.get('place') not in ('rewind_montage', 'vhs_rewind')]
def stats(shots):
    n = len(shots); tc = C.Counter(x['template'] for x in shots); ac = C.Counter(x['angle'] for x in shots)
    pc = C.Counter(x['place'] for x in shots); real = {p: c for p, c in pc.items() if p not in ('abstract', 'phone_ui', 'youtube_ui')}
    rep_t = sum(1 for a, b in zip(shots, shots[1:]) if a['template'] == b['template']) / max(1, n - 1)
    rep_p = sum(1 for a, b in zip(shots, shots[1:]) if a['place'] == b['place']) / max(1, n - 1)
    streak, best = 1, 1
    for a, b in zip(shots, shots[1:]):
        streak = streak + 1 if a['place'] == b['place'] else 1; best = max(best, streak)
    g = sum(1 for x in shots if [v for v in x['graphic'] if v != 'none']) / n
    v = sum(1 for x in shots if [w for w in x['vfx'] if w != 'none']) / n
    fg = sum(1 for x in shots if x['background'].get('foreground_object')) / n
    bt = C.Counter(x['background']['type'] for x in shots)
    sc = C.Counter(x['character_scale'] for x in shots)
    return dict(n=n, templates_used=len(tc), places=len(pc), real_places=len(real), top_place_share=round(max(pc.values()) / n, 2),
                face_share=round(sum(tc[k] for k in FACE) / n, 2), eye_level=round(ac['eye'] / n, 2),
                repeat_template=round(rep_t, 2), repeat_place=round(rep_p, 2), longest_place_run=best,
                graphic_share=round(g, 2), vfx_share=round(v, 2), foreground_share=round(fg, 2),
                non_room_bg=round(1 - (bt['room_interior']) / n, 2), tc=tc, ac=ac, pc=pc, bt=bt, sc=sc)
rows = {s: stats(story(d['shots'])) for s, d in D.items()}
keys = ['n','templates_used','real_places','top_place_share','longest_place_run','face_share','eye_level','repeat_template','repeat_place','graphic_share','vfx_share','foreground_share','non_room_bg']
comp = [rows[s] for s in S]
print('%-18s' % 'measure' + ''.join('%7s' % s for s in rows) + '   comp-median')
for k in keys: print('%-18s' % k + ''.join('%7s' % rows[s][k] for s in rows) + '   %s' % round(st.median(r[k] for r in comp), 2))
allc = [x for s in S for x in story(D[s]['shots'])]; A = stats(allc)
print('\nTEMPLATES (all 8):', ', '.join(f'{k} {v/A["n"]:.0%}' for k, v in A['tc'].most_common()))
print('ANGLES:', ', '.join(f'{k} {v/A["n"]:.0%}' for k, v in A['ac'].most_common()))
print('BACKGROUND TYPES:', ', '.join(f'{k} {v/A["n"]:.0%}' for k, v in A['bt'].most_common()))
print('CHARACTER SCALE:', ', '.join(f'{k} {v/A["n"]:.0%}' for k, v in A['sc'].most_common()))
vf = C.Counter(w for x in allc for w in x['vfx'] if w != 'none'); gr = C.Counter(w for x in allc for w in x['graphic'] if w != 'none')
print('VFX per 100 shots:', ', '.join(f'{k} {v*100//A["n"]}' for k, v in vf.most_common()))
print('GRAPHICS per 100 shots:', ', '.join(f'{k} {v*100//A["n"]}' for k, v in gr.most_common()))
pu = C.Counter(x['purpose'] for x in allc); print('PURPOSE:', ', '.join(f'{k} {v/A["n"]:.0%}' for k, v in pu.most_common()))
json.dump({s: {k: rows[s][k] for k in keys} for s in rows}, open('stats.json', 'w'), indent=1)
