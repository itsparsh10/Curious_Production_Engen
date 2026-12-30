#!/usr/bin/env python3
"""check_long.py <episode dir> : the plan gate for LONG-form (16:9) episodes. Runs instead of check_plan.py + check_v16.py
when web/episode.js says format 'long' (those two are measured on Shorts and fail every long-form pace).

Every threshold is measured on 1,189 labelled shots of four competitor long-form "What If" videos (8:25-9:39,
.work/long_study/<video>/labels.json, summary in reels/long01_sneeze/plan/shot_plan.md). Prints FAIL / WARN lines with
the fix; exit 1 on any FAIL.
  completeness  every card has id, start, template, place, purpose, picture, change; known templates, purposes, places
  pace          24-48 shots per minute (competitor 28.3-40.3), median shot 1.0-2.2 s (1.3-1.7), <= 25 % over 3 s (5-21 %)
  hook          >= 6 cuts in the first 10 s (6-11), a face or the hero object in the first card
  shot mix      face close-ups (giant_face, face_cu) <= 25 % (0-15 %), inserts and screens 6-26 % (7-19 %),
                >= 12 templates (16-18), two or more characters on >= 30 % (39-48 %)
  places        >= 2 places per minute (2.4-4.8), one place holds <= 40 % of shots, <= 30 shots in a row in one place (14-30)
  graphics      a graphic (or the persistent HUD) on >= 50 % of shots (52-72 %), a vfx on >= 20 % (21-46 %)
  structure     an act marker (chapter / day card) at least every 80 s; a subscribe gag between 40 % and 75 %; a payoff
                card in the last 30 %; a rewind or a loop card at the end
  editing       cuts on content words (same rule as check_plan.py), starts in time order, no shot under 0.2 s
"""
import glob, json, os, statistics as st, sys

T = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, T)
import check_plan as CPL  # noqa: E402  (shared vocabularies and the word resolver)

FACE = {'giant_face', 'face_cu'}
INSERT = {'insert_object', 'screen_ui', 'pov_hands', 'showcase', 'split_screen'}


def main():
    ep = os.path.abspath(sys.argv[1])
    plan, scenes = CPL.load(ep)
    cards = plan.get('cards', [])
    F, Wn = [], []
    n = len(cards)
    if n < 20:
        F.append(f'only {n} cards: a long video needs one card per shot (about 30-40 per minute)')
    for c in cards:
        cid = c.get('id', '?')
        for k in ('id', 'start', 'template', 'place', 'purpose', 'picture', 'change'):
            if not c.get(k) and c.get(k) != 0: F.append(f'card {cid}: missing "{k}"')
        if c.get('template') not in CPL.TEMPLATES: F.append(f'card {cid}: template "{c.get("template")}" unknown ({", ".join(CPL.TEMPLATES)})')
        if c.get('purpose') not in CPL.PURPOSES: F.append(f'card {cid}: purpose "{c.get("purpose")}" unknown ({", ".join(CPL.PURPOSES)})')
        if c.get('place') not in scenes and not str(c.get('place', '')).startswith('backdrop'): F.append(f'card {cid}: place "{c.get("place")}" has no scene spec')
        if c.get('template') in ('insert_object', 'showcase') and not c.get('object'): F.append(f'card {cid}: {c["template"]} needs an "object"')
        if c.get('template') not in ('screen_ui', 'showcase', 'insert_object') and not c.get('cast'): F.append(f'card {cid}: {c.get("template")} needs "cast"')
    ids = [c.get('id') for c in cards]
    if len(ids) != len(set(ids)): F.append('duplicate card ids')
    if F: return report(F, Wn)
    # V15 room scenes keep their own rules (palette, parts, 3+ back objects)
    for sid, s in scenes.items():
        if s.get('kind', 'room') == 'room':
            if len(s.get('back', [])) < 3: F.append(f'scene {sid}: only {len(s.get("back", []))} back-wall parts (3-6 readable objects)')
            if s.get('style') == 'v15': CPL.v15_scene(sid, s, F.append, Wn.append)
    # ---- timing
    R, err = CPL.resolve(ep, cards)
    if err: F.append('EDIT: ' + err); return report(F, Wn)
    if not R: Wn.append('no audio/words.json: timing rules skipped (record the voice, or build a draft voice workprint)'); return report(F, Wn, n=n)
    ts = [t for t, _, _ in R]; ts[0] = 0.0
    bad = [cards[i + 1]['id'] for i in range(n - 1) if ts[i + 1] <= ts[i]]
    if bad: F.append('EDIT: card starts are not in time order: ' + ', '.join(bad[:8])); return report(F, Wn)
    Wd = R[0][2]; end = (Wd[-1]['e'] + .3) if Wd else ts[-1] + 1
    du = [b - a for a, b in zip(ts, ts[1:] + [end])]
    spm = n / end * 60; md = st.median(du); over3 = [c['id'] for c, d in zip(cards, du) if d > 3 and not c.get('hold')]
    if not 24 <= spm <= 48: F.append(f'pace: {spm:.1f} shots / min (competitor 28.3-40.3): {"split long cards on the next content word" if spm < 24 else "merge cards where one gesture carries the line"}')
    if not 1.0 <= md <= 2.2: F.append(f'pace: median shot {md:.2f} s (competitor 1.3-1.7 s)')
    if len(over3) > .25 * n: F.append(f'pace: {len(over3)} shots over 3 s without "hold" ({", ".join(over3[:6])}): split them or mark "hold": true')
    elif over3: Wn.append(f'pace: shots over 3 s without "hold": {", ".join(over3[:8])}')
    for c, d in zip(cards, du):
        if d < .2: F.append(f'EDIT: {c["id"]} lasts {d:.2f} s: too short to read (merge it with a neighbour)')
    first10 = sum(1 for t in ts[1:] if t < 10)
    if first10 < 6: F.append(f'hook: {first10} cuts in the first 10 s (competitor 6-11): show each idea of the hook as its own picture')
    if cards[0]['template'] not in FACE | {'mcu', 'ms', 'showcase', 'insert_object', 'wide_establish'}: Wn.append('hook: the first card is neither a face nor the hero object')
    # ---- mix
    tpl = [c['template'] for c in cards]
    face = sum(t in FACE for t in tpl) / n; ins = sum(t in INSERT for t in tpl) / n
    two = sum(len(c.get('cast') or []) >= 2 or bool((c.get('setO') or {}).get('clones')) for c in cards) / n
    if face > .25: F.append(f'shot mix: face close-ups on {face:.0%} (competitor 0-15 %): turn some into MCU or two-shots')
    if not .06 <= ins <= .26: F.append(f'shot mix: inserts / screens on {ins:.0%} (competitor 7-19 %)')
    if len(set(tpl)) < 12: F.append(f'shot mix: {len(set(tpl))} templates (competitor 16-18)')
    if two < .30: F.append(f'shot mix: two or more characters on {two:.0%} (competitor 39-48 %): show cause and reaction in one frame')
    rep = sum(a == b for a, b in zip(tpl, tpl[1:])) / max(1, n - 1)
    if rep > .32: F.append(f'shot mix: same template back to back on {rep:.0%} of cuts (competitor 23-26 %)')
    # ---- places
    key = lambda p: scenes.get(p, {}).get('redress_of') or p
    plc = [key(c['place']) for c in cards]; real = [p for p in plc if scenes.get(p, {}).get('kind') != 'backdrop']
    places = set(real); ppm = len(set(c['place'] for c in cards)) / end * 60
    if ppm < 2: F.append(f'places: {ppm:.1f} places per minute (competitor 2.4-4.8): give each act its own place')
    if real:
        top = max(places, key=real.count)
        if real.count(top) / n > .40: F.append(f'places: "{top}" holds {real.count(top) / n:.0%} of shots (keep <= 40 %)')
    run = best = 1; who = plc[0]
    for a, b in zip(plc, plc[1:]):
        run = run + 1 if a == b else 1
        if run > best: best, who = run, b
    if best > 30: F.append(f'places: {best} shots in a row in "{who}" (competitor max 30): cut away to an insert or another place')
    # ---- graphics
    hud = bool(plan.get('counter') or plan.get('hud'))
    gr = sum(bool(c.get('graphics')) or hud for c in cards) / n; vf = sum(bool(c.get('vfx') or c.get('fx18') or c.get('shield')) for c in cards) / n
    gr_own = sum(bool(c.get('graphics')) for c in cards) / n
    if gr < .5: F.append(f'graphics on {gr:.0%} (competitor 52-72 %)')
    if gr_own < .35: Wn.append(f'graphics: only {gr_own:.0%} of cards carry their own graphic (not counting the HUD)')
    if vf < .2: F.append(f'vfx on {vf:.0%} (competitor 21-46 %)')
    # ---- structure
    marks = [ts[i] for i, c in enumerate(cards) if any(g.get('type') == 'day' or (g.get('type') == 'ui' and g.get('fn') in ('dayCard', 'levelPatch')) for g in c.get('graphics') or [])]
    gaps = [b - a for a, b in zip([0] + marks, marks + [end])]
    SP = plan.get('structure') or {}
    if SP.get('chapterCards') is False:   # the owner removed chapter cards: acts are carried by place and light changes
        if marks: F.append('structure: plan.structure.chapterCards is false but a chapter / day card is used')
        pl_t = [ts[i] for i in range(1, n) if key(cards[i]['place']) != key(cards[i - 1]['place'])]
        gaps2 = [b - a for a, b in zip([0] + pl_t, pl_t + [end])]
        if max(gaps2) > 80: F.append(f'structure: {max(gaps2):.0f} s in one place without a chapter card (change place or light at least every 80 s)')
        gaps = gaps2
    elif not marks: F.append('structure: no act marker (a dayCard / chapter card per act, competitor every 45-90 s)')
    elif max(gaps) > 80: F.append(f'structure: {max(gaps):.0f} s without an act marker (keep a chapter card at least every 80 s)')
    sub = [ts[i] / end for i, c in enumerate(cards) if any(g.get('type') == 'subscribe' for g in c.get('graphics') or [])]
    if not sub and SP.get('subscribeGag') is False: pass
    elif not sub: Wn.append('structure: no subscribe gag (3 of 4 competitor videos tell one inside the story, at 61-68 %)')
    elif not .40 <= sub[0] <= .75: Wn.append(f'structure: subscribe gag at {sub[0]:.0%} (competitor 61-68 %)')
    if not any(c['purpose'] == 'payoff' and ts[i] > .7 * end for i, c in enumerate(cards)): F.append('structure: no payoff card in the last 30 % (deliver what the hook promised)')
    if not plan.get('rewind') and cards[-1]['purpose'] != 'loop': F.append('structure: end on a rewind (plan.rewind) or a loop card (all four competitor videos rewind to frame 0)')
    # ---- editing (content words)
    badw = []
    for c, (t, w, Wl) in zip(cards, R):
        if not w: continue
        i = Wl.index(w); first = i == 0 or Wl[i - 1]['w'].rstrip()[-1:] in '.?!,' or Wl[i - 1].get('line') != w.get('line')
        if not first and w['w'].lower().strip('.,!?\'"') in CPL.FUNC: badw.append(f'{c["id"]} on "{w["w"]}"')
    if len(badw) > .15 * n: F.append(f'EDIT: {len(badw)} cuts land on a small word mid-sentence ({", ".join(badw[:6])})')
    elif badw: Wn.append('EDIT: cuts on small words: ' + ', '.join(badw[:8]))
    print(f'LONG: {n} shots, {end / 60:.1f} min, {spm:.1f}/min, median {md:.2f} s, over 3 s {len(over3)}, first 10 s {first10} cuts, '
          f'face CU {face:.0%}, inserts {ins:.0%}, 2+ characters {two:.0%}, templates {len(set(tpl))}, places {ppm:.1f}/min, '
          f'graphics {gr:.0%} (own {gr_own:.0%}), vfx {vf:.0%}, act markers {len(marks)} (max gap {max(gaps) if gaps else 0:.0f} s)')
    return report(F, Wn, n=n)


def report(F, Wn, **kw):
    for w in Wn: print('WARN ', w)
    for f in F: print('FAIL ', f)
    print(('LONG PLAN FAIL' if F else 'LONG PLAN PASS') + f': {len(F)} failures, {len(Wn)} warnings ' + ' '.join(f'{k}={v}' for k, v in kw.items()))
    sys.exit(1 if F else 0)


if __name__ == '__main__':
    main()
