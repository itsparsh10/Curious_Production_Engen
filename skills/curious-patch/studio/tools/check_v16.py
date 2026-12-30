#!/usr/bin/env python3
"""check_v16.py <episode> : the V16 plan gate (runs after check_plan.py). Every threshold is the measured competitor
range from .work/v16/report/compare.md (8 Shorts, OpenCV + per-shot visual labels) or the opening / ending study
(.work/v16/labels/open_end.md). Prints FAIL / WARN lines with the fix; exit 1 on any FAIL.

  pace         shots per minute inside the competitor range 38.5-70.7 (median 61)
  shot mix     face close-ups <= 30 % (competitor median 17 %), inserts + screens + showcases 5-20 % (median 15 %),
               two or more characters in >= 25 % of shots (median 34 %)
  faces        star / symbol eyes on <= 2 shots per character and <= 6 % of shots (competitor 4 %); no character
               repeats the same expression sequence in two consecutive appearances
  continuity   every hero object has one owner at a time: it changes hands only through object.handoff (on screen)
               or object.until (taken away); an object shown resting at a spot must not be in someone's hand, unless
               object.owner names that person (they put it there: Pip's stolen eggs on his own stash stands)
  consequence  a power shot (purpose power, a beam, a shield) is followed within 3 shots by an effect that lands on
               somebody (effects beamHit / shieldHit / push / knockback / recoil / duck / spin)
  opening      first cut 0.75-1.2 s (competitor median 0.87), a face (giant_face / face_cu / mcu) by 1.8 s, frame 0 in a
               real place (8 of 8 competitor openings), not an abstract backdrop
  ending       the warm payoff before the CTA is a 2+ character shot held >= 2.0 s; the last card repeats the first
               card's place and template (the loop lands on the frame-0 composition); rewind 0.8-1.0 s
"""
import json, os, sys
FACE = {'giant_face', 'face_cu', 'mcu'}; INSERT = {'insert_object', 'screen_ui', 'showcase', 'pov_hands'}
STARS = ('starstruck', 'greed', 'greedy', 'starry')
EXTREME = {'jawdrop', 'scream', 'rage', 'greed', 'lovestruck', 'starstruck', 'busted', 'smugmax', 'roar', 'sob'}
TARGETED = {'beamHit', 'shieldHit', 'push', 'knockback', 'recoil', 'duck', 'spin'}

def main():
    ep = os.path.abspath(sys.argv[1]); P = json.load(open(os.path.join(ep, 'studio.json'))); C = P.get('cards', [])
    W = json.load(open(os.path.join(ep, 'audio', 'words.json'))) if os.path.exists(os.path.join(ep, 'audio', 'words.json')) else []
    scenes = {s['id']: s for s in P.get('scenes', [])}
    def tm(r):
        if isinstance(r, (int, float)): return float(r)
        if isinstance(r, dict) and 'line' in r:
            ws = [w for w in W if w['line'] == r['line']]; i = r.get('word', 0); return ws[i]['s'] if ws else 0
        if isinstance(r, str):
            ws = [w for w in W if w['w'].strip('!?.,').lower() == r.strip('!?.,').lower()]; return ws[0]['s'] if ws else 0
        return 0
    st = [tm(c['start']) for c in C]; st[0] = 0
    end = W[-1]['e'] + .2 if W else st[-1] + 2
    du = [(st[i + 1] if i + 1 < len(C) else end) - st[i] for i in range(len(C))]
    F, Wn = [], []
    n = max(1, len(C)); total = end
    spm = n / total * 60
    if not 38.5 <= spm <= 70.7: F.append(f'pace: {spm:.1f} shots / min (competitor 38.5-70.7, median 61): merge cards where one gesture carries the line')
    fc = sum(c['template'] in FACE for c in C) / n; ins = sum(c['template'] in INSERT for c in C) / n; two = sum(len(c.get('cast') or []) >= 2 for c in C) / n
    if fc > .30: F.append(f'shot mix: face close-ups on {fc:.0%} of shots (competitor median 17 %, max 45 %): turn isolated close-ups into two-shots or in-shot pushes')
    if not .05 <= ins <= .20: (F if ins > .25 or ins < .03 else Wn).append(f'shot mix: inserts / screens / showcases on {ins:.0%} (competitor 3-32 %, median 15 %)')
    if two < .25: F.append(f'shot mix: two or more characters on {two:.0%} of shots (competitor median 34 %): show cause and reaction in one frame')
    # faces
    stars = {}; seq = {}
    for i, c in enumerate(C):
        for m in c.get('cast') or []:
            fs = [m.get('face', 'happy')] + [f for _, f in (m.get('faces') or [])]
            if any(any(s in f for s in STARS) for f in fs): stars.setdefault(m['id'], []).append(c['id'])
            key = tuple(fs)
            prev = seq.get(m['id'])
            if prev and prev[1] == key and any(f in EXTREME for f in key): F.append(f'faces: {m["id"]} repeats {list(key)} in {prev[0]} and {c["id"]}: let the expression progress')
            seq[m['id']] = (c['id'], key)
    for who, ids in stars.items():
        if len(ids) > 2: F.append(f'faces: {who} has star / symbol eyes on {len(ids)} shots ({", ".join(ids)}): keep them for the 1-2 biggest beats')
    tot_star = sum(len(v) for v in stars.values()) / n
    if tot_star > .06: F.append(f'faces: star eyes on {tot_star:.0%} of shots (competitor 4 %)')
    # continuity: one owner per object identity
    owner = {}
    def oid(ob): o = ob.get('opts') or {}; return f"{ob.get('prop')}:{o.get('rarity') or o.get('col') or ''}" + (':' + o['eggOpts'].get('rarity', '') if isinstance(o.get('eggOpts'), dict) else '')
    for ci, c in enumerate(C):
        ob = c.get('object')
        if not ob or not ob.get('prop'): continue
        if ci == len(C) - 1 and c.get('purpose') == 'loop' and c['place'] == C[0]['place']: continue   # the loop re-stages frame 0 on purpose
        k = oid(ob)
        if ob.get('at') == 'follow': owner[k] = (ob.get('who'), c['id']); continue
        if ob.get('at') == 'hand':
            h0 = ob.get('holder') or ((c.get('cast') or [{}])[0].get('id'))
            if k in owner and owner[k][0] not in (None, h0) and not ob.get('from') is not None:
                F.append(f'continuity: {k} is in {owner[k][0]}\'s hand since {owner[k][1]} but {c["id"]} starts it in {h0}\'s: show the handoff (object.handoff) or keep the holder')
            h = h0
            for _, who in ob.get('handoff') or []: h = who
            owner[k] = (None if ob.get('until') is not None else h, c['id'])
        elif ob.get('at') and k in owner and owner[k][0] and c['template'] != 'showcase' and ob.get('owner') != owner[k][0]:   # object.owner: the holder put it there
            F.append(f'continuity: {c["id"]} shows {k} resting at {ob["at"]} but {owner[k][0]} took it in {owner[k][1]}')
    # consequence of powers
    for i, c in enumerate(C):
        power = c.get('purpose') == 'power' or any(v.get('type') == 'beam' for v in c.get('vfx') or []) or any(e.get('type') == 'beamHit' for e in c.get('effects') or [])
        if not power: continue
        nxt = C[i:i + 4]
        if not any(e.get('type') in TARGETED and (e.get('to') or e.get('who')) for x in nxt for e in x.get('effects') or []) and not any(x.get('shield', {}).get('hits') for x in nxt):
            Wn.append(f'consequence: {c["id"]} shows a power but nobody is affected within 3 shots (add effects: beamHit / shieldHit / push with a target)')
    # opening
    if len(st) > 1 and not .75 <= st[1] <= 1.2: Wn.append(f'opening: first cut at {st[1]:.2f} s (competitor 0.33-2.27, median 0.87; 5 of 8 at 0.77-1.17)')
    ff = next((st[i] for i, c in enumerate(C) if c['template'] in FACE), 99)
    if ff > 1.8: F.append(f'opening: first face close-up at {ff:.2f} s (7 of 8 competitor Shorts by 1.8 s)')
    if (scenes.get(C[0]['place']) or {}).get('kind') == 'backdrop': F.append('opening: frame 0 is an abstract backdrop; the competitor opens in the home place with the premise object (8 of 8)')
    # ending
    cta = next((i for i, c in enumerate(C) if any(g.get('type') == 'comments' for g in c.get('graphics') or []) or (c.get('purpose') == 'cta' and st[i] > .75 * total)), None)
    if cta is not None and any(g.get('type') == 'comments' for g in C[cta].get('graphics') or []) and len(C[cta].get('cast') or []) >= 2 and C[cta].get('purpose') == 'payoff': cta += 1   # the card over which the comment card sits IS the warm shot
    if cta is not None:
        warm = [i for i in range(cta + 1) if C[i].get('purpose') == 'payoff' and len(C[i].get('cast') or []) >= 2]
        if not warm or du[warm[-1]] < 2.0: F.append(f'ending: the warm payoff before the comment CTA must be a two-character shot held >= 2.0 s (competitor 2.1-3.2 s); now {du[warm[-1]]:.2f} s' if warm else 'ending: no two-character payoff before the CTA')
    if C and (C[-1]['place'] != C[0]['place'] or C[-1]['template'] != C[0]['template']): F.append(f'ending: the last card ({C[-1]["place"]}, {C[-1]["template"]}) does not repeat frame 0 ({C[0]["place"]}, {C[0]["template"]}): the loop must land on the opening composition')
    rw = (P.get('rewind') or {}).get('dur', 0)
    if not .8 <= rw <= 1.0: Wn.append(f'ending: rewind {rw:.2f} s (competitor montage 0.9-1.0 s)')
    for x in Wn: print('WARN ', x)
    for x in F: print('FAIL ', x)
    print(f'V16: {n} shots, {spm:.1f}/min, face CU {fc:.0%}, inserts {ins:.0%}, 2+ characters {two:.0%}, star eyes {tot_star:.0%}, median shot {sorted(du)[len(du) // 2]:.2f} s, under 0.5 s {sum(d < .5 for d in du) / n:.0%}')
    print('V16 PLAN FAIL' if F else 'V16 PLAN PASS'); sys.exit(1 if F else 0)

if __name__ == '__main__':
    main()
