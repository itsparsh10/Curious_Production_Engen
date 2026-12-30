#!/usr/bin/env python3
"""check_plan.py <episode dir> [--part] : validate a studio plan (studio.json + scenes) against the shot rules.

The thresholds come from the reference library (studio/library/stats.json: 425 labelled shots of 8 competitor
Shorts). Every failure prints the card or scene it is about and how to fix it, so any model can repair the plan.
  --part   a partial plan (a pilot or one act): skips the whole-Short rules (hook, counts scaled to the length)
Exit 0 = PASS (warnings allowed), 1 = FAIL.
"""
import json, math, os, sys, glob

STUDIO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEMPLATES = ['giant_face', 'face_cu', 'mcu', 'ms', 'full_body', 'two_shot', 'group', 'wide_establish', 'high_overview',
             'low_angle', 'ots', 'pov_hands', 'insert_object', 'screen_ui', 'split_screen', 'crowd_ews', 'chase_track',
             'transformation', 'title_card', 'showcase']
PURPOSES = ['hook', 'premise', 'setup', 'escalation', 'joke', 'reaction', 'reveal', 'cta', 'payoff', 'loop', 'transition',
            'power', 'threat', 'sad', 'shock', 'chase']
FACE = {'giant_face', 'face_cu'}
INSERT = {'insert_object', 'screen_ui', 'pov_hands', 'showcase', 'split_screen'}
NON_EYE = {'low_angle', 'high_overview', 'crowd_ews'}
NO_FG_NEEDED = {'giant_face', 'face_cu', 'insert_object', 'screen_ui', 'pov_hands', 'showcase', 'split_screen', 'title_card'}


def load(ep):
    p = os.path.join(ep, 'studio.json')
    plan = json.load(open(p))
    scenes = {s['id']: s for s in plan.get('scenes', [])}
    for f in glob.glob(os.path.join(ep, 'scenes', '*.json')):
        s = json.load(open(f)); scenes[s['id']] = s
    return plan, scenes


def main():
    ep = sys.argv[1]; part = '--part' in sys.argv
    plan, scenes = load(ep)
    cards = plan.get('cards', [])
    fails, warns = [], []
    F = lambda m: fails.append(m)
    Wn = lambda m: warns.append(m)
    n = len(cards)
    if n < 3: F(f'only {n} cards: a plan needs one card per shot (a 55 s Short has ~55)')
    # ---- every card is complete ----
    for c in cards:
        cid = c.get('id', '?')
        for k in ('id', 'start', 'template', 'place', 'purpose', 'picture', 'change'):
            if not c.get(k) and c.get(k) != 0: F(f'card {cid}: missing "{k}"')
        if c.get('template') and c['template'] not in TEMPLATES: F(f'card {cid}: template "{c["template"]}" unknown (use one of: {", ".join(TEMPLATES)})')
        if c.get('purpose') and c['purpose'] not in PURPOSES: F(f'card {cid}: purpose "{c["purpose"]}" unknown ({", ".join(PURPOSES)})')
        if c.get('place') and c['place'] not in scenes and not c['place'].startswith('backdrop') and c['place'] not in plan.get('engine_sets', []):
            F(f'card {cid}: place "{c["place"]}" has no scene spec (add it to plan.scenes or scenes/{c["place"]}.json)')
        if c.get('template') in ('insert_object', 'showcase') and not c.get('object'): F(f'card {cid}: {c["template"]} needs an "object" (the hero object the shot shows)')
        if c.get('template') not in ('screen_ui', 'showcase', 'insert_object') and not c.get('cast'): F(f'card {cid}: template {c.get("template")} needs "cast" (who is in the shot)')
        if not (c.get('graphics') or c.get('vfx') or c.get('shield')): Wn(f'card {cid}: no graphic and no vfx (competitor: 80 % of shots carry a graphic, 55 % a vfx)')
        if len(str(c.get('change', '')).split()) < 3: Wn(f'card {cid}: "change" is too vague; say what visibly changes inside the shot')
    if fails and any('missing "start"' in f for f in fails):
        report(fails, warns); return
    # ---- sequence rules ----
    # a re-dress ("redress_of": id) is the same place in a new state: it counts as one place
    key = lambda pid: scenes.get(pid, {}).get('redress_of') or pid
    if n == 0:
        scene_rules(plan, scenes, [], F, Wn, ep); report(fails, warns, n=0); return
    tpl = [c['template'] for c in cards]; plc = [key(c['place']) for c in cards]
    rep_t = sum(a == b for a, b in zip(tpl, tpl[1:])) / max(1, n - 1)
    if rep_t > .25: F(f'same template back to back on {rep_t:.0%} of cuts (competitor median 18 %, max 31 %): vary the shot size or type')
    for i in range(n - 2):
        if tpl[i] == tpl[i + 1] == tpl[i + 2]: F(f'cards {cards[i]["id"]}-{cards[i+2]["id"]}: three "{tpl[i]}" shots in a row')
    used = len(set(tpl)); need = min(10, max(3, math.ceil(n * .22)))
    if used < need: F(f'{used} templates used, need >= {need} (competitor: 11-16 per Short)')
    real = [p for p in plc if not (scenes.get(p, {}).get('kind') == 'backdrop' or p.startswith('backdrop'))]
    places = set(real); need_p = min(8, max(1, math.ceil(n / 6.5)))
    if len(places) < need_p: F(f'{len(places)} real places, need >= {need_p} (competitor: 9-10 places per Short, about one per 6 shots)')
    if real:
        top = max(places, key=real.count); share = real.count(top) / n
        if share > .45: (F if not part else Wn)(f'place "{top}" holds {share:.0%} of shots (competitor median 40 %, keep <= 45 %): move some beats to a new place')
    run, best, who = 1, 1, plc[0] if plc else ''
    for a, b in zip(plc, plc[1:]):
        run = run + 1 if a == b else 1
        if run > best: best, who = run, b
    if best > 13: F(f'{best} shots in a row in "{who}" (competitor max 13): cut away to an insert, a screen or another place')
    face = sum(t in FACE for t in tpl) / n
    if not .08 <= face <= .35: (F if not part else Wn)(f'face close-ups on {face:.0%} of shots (competitor 8-33 %, median 14 %)')
    ins = sum(t in INSERT for t in tpl) / n
    if ins < .12: (F if not part else Wn)(f'inserts / screens / showcases on {ins:.0%} of shots (competitor ~17 %): show the hero object, a phone, a UI')
    # V15: the camera is always level (86 % of competitor shots tilt <= 2 deg). low_angle / high_overview / crowd_ews are
    # kept as SIZES (a lower or wider flat camera); a roll needs camera.allowTilt and is reported here
    tilted = [c['id'] for c in cards if (c.get('camera') or {}).get('dutch') and not (c.get('camera') or {}).get('allowTilt')]
    if tilted: F(f'cards {", ".join(tilted[:6])} roll the camera (camera.dutch): V15 is flat; remove it (or set camera.allowTilt for one comic beat)')
    if any((c.get('scene') or {}).get('angle') not in (None, 'eye') for c in cards): F('a card sets scene.angle: V15 shoots at eye level only')
    counter = bool(plan.get('counter'))
    gr = sum(bool(c.get('graphics')) or counter for c in cards) / n
    if gr < .75: F(f'graphics on {gr:.0%} of shots (competitor median 80 %): add a counter, tag, label, comic word or symbol')
    vf = sum(bool(c.get('vfx') or c.get('shield')) for c in cards) / n
    if vf < .45: F(f'vfx on {vf:.0%} of shots (competitor median 55 %)')
    def has_fg(c):
        s = scenes.get(c['place'], {})
        return bool(s.get('front') or s.get('foreground') or c.get('foreground'))
    need_fg = [c for c in cards if c['template'] not in NO_FG_NEEDED]
    fg = sum(has_fg(c) for c in need_fg) / max(1, len(need_fg))
    if fg < .6: F(f'only {fg:.0%} of body shots have an object in front of the cast (competitor 60 % of ALL shots): give scenes a "front" piece (desk, counter, bed, table)')
    # ---- hook (whole Shorts only) ----
    if not part:
        def t0(c): return c['start'] if isinstance(c['start'], (int, float)) else None
        early = [c for c in cards if t0(c) is not None and t0(c) < 3]
        if len(early) and len(early) < 3: F(f'{len(early)} cuts in the first 3 s (competitor 3): split the hook into 3+ cards')
        if cards and cards[0]['template'] not in FACE | {'mcu', 'ms', 'insert_object', 'showcase'}: Wn('first card is not a face or the hero object')
    scene_rules(plan, scenes, plc, F, Wn, ep)
    edit_rules(ep, plan, cards, scenes, F, Wn, part, key)
    report(fails, warns, n=n, used=used, places=len(places))


# ---------------------------------------------------------------- V15 scenes (palette + V15 parts)
def _engine_parts():
    import glob as _g, re as _re
    web = os.path.join(STUDIO, '..', 'engine2', 'web'); names = set()
    for f in _g.glob(os.path.join(web, 'sets_studio.js')) + _g.glob(os.path.join(web, 'sets_v15*.js')):
        t = open(f).read(); names |= set(_re.findall(r"^\s{4}(\w+): \(c, R, it", t, _re.M)) | set(_re.findall(r"(?:add|PARTS\.add)\('(\w+)'", t))
    return names
def v15_scene(sid, s, F, Wn):
    pal = json.load(open(os.path.join(STUDIO, 'palettes.json'))) if os.path.exists(os.path.join(STUDIO, 'palettes.json')) else {}
    P = pal.get(s.get('palette'))
    if not P: F(f'scene {sid}: unknown palette "{s.get("palette")}" (one of: {", ".join(sorted(pal))})'); return
    known = _engine_parts()
    def walk(v, where):
        if isinstance(v, str) and v.startswith('@') and v[1:] not in P: F(f'scene {sid}: colour role {v} in {where} is not in the palette ({", ".join(k for k in P if k != "mood")})')
        elif isinstance(v, dict): [walk(x, where) for x in v.values()]
        elif isinstance(v, list): [walk(x, where) for x in v]
    walk(s, 'the spec')
    for layer in ('back', 'mid', 'front', 'foreground'):
        for it in s.get(layer, []):
            if known and it.get('part') not in known: F(f'scene {sid}: part "{it.get("part")}" in {layer} does not exist (studio/tools/parts.py lists them); describe it in missing_parts')
    if not s.get('mid'): Wn(f'scene {sid}: no midground furniture (the room\'s signature piece: bed, fridge, sofa, bookcase)')
    if (s.get('wall') or {}).get('pattern', 'dots') == 'plain' and (s.get('band') or {}).get('kind', 'none') == 'none': Wn(f'scene {sid}: plain wall and no band: give it a pattern or a tile / wainscot band')
def scene_rules(plan, scenes, plc, F, Wn, ep):
    n = max(1, len(plc))
    reg = os.path.join(STUDIO, 'registry', 'places.json')
    seen = json.load(open(reg)) if os.path.exists(reg) else {}
    epid = plan.get('episode', os.path.basename(os.path.abspath(ep)))
    for sid, s in scenes.items():
        if s.get('kind', 'room') == 'room':
            if len(s.get('back', [])) < 3: F(f'scene {sid}: only {len(s.get("back", []))} back-wall parts; give it 3-6 readable objects (window, sign, shelf, poster ...)')
            if not (s.get('front') or s.get('foreground')): Wn(f'scene {sid}: no front / foreground piece (the competitor puts a desk, bed or counter between camera and cast)')
            if s.get('style') == 'v15': v15_scene(sid, s, F, Wn)
            elif not (s.get('wall') or {}).get('color'): F(f'scene {sid}: wall.color missing (or use "style": "v15" with a "palette")')
        prev = [e for e in seen.get(sid, []) if e != epid]
        if prev and not s.get('home'): F(f'scene {sid} was already used in {", ".join(prev)}: design a new place, or mark it "home": true (home sets: <= 45 % of shots)')
    home = sum(scenes.get(p, {}).get('home', False) for p in plc) / n
    if home > .45: F(f'home sets hold {home:.0%} of shots (<= 45 %)')


# ---------------------------------------------------------------- EDITING (376 labelled competitor cuts)
SIZE = {'giant_face': 0, 'face_cu': 1, 'mcu': 2, 'ms': 3, 'low_angle': 3, 'ots': 2.5, 'two_shot': 3.5, 'transformation': 3, 'full_body': 4,
        'chase_track': 4, 'group': 4.5, 'title_card': 5, 'wide_establish': 5, 'high_overview': 5.5, 'crowd_ews': 6}
FUNC = set('a an the of to and or but for in on at by with from is are was were be been am it its it\'s this that these those my your his her our their i you he she we they me him us them if so as than then just very really do does did not no'.split())


def relation(a, b, key=lambda p: p):
    if key(b['place']) != key(a['place']): return 'new_place'
    if b['template'] in INSERT and a['template'] not in INSERT: return 'to_insert'
    if a['template'] in INSERT and b['template'] not in INSERT: return 'from_insert'
    ca, cb = (a.get('cast') or [{}])[0].get('id'), (b.get('cast') or [{}])[0].get('id')
    if ca and cb and ca != cb: return 'reverse'
    sa, sb = SIZE.get(a['template'], 3), SIZE.get(b['template'], 3)
    return 'size_in' if sb < sa - .4 else 'size_out' if sb > sa + .4 else 'same_frame'


def resolve(ep, cards):
    wp = os.path.join(ep, 'audio', 'words.json')
    if not os.path.exists(wp): return None, None
    W = json.load(open(wp)); out, prev = [], 0.0
    for c in cards:
        r = c['start']
        if isinstance(r, (int, float)): t, w = float(r), None
        else:
            ws = [x for x in W if x.get('line') == r.get('line')]
            if not ws: return None, f'card {c["id"]}: line {r.get("line")} has no words'
            k = r.get('word', 0); k = len(ws) + k if k < 0 else k
            if k >= len(ws): return None, f'card {c["id"]}: line {r["line"]} has only {len(ws)} words (word {k} asked)'
            w = ws[k]; t = w['s']
        out.append((t, w, W)); prev = t
    return out, None


def edit_rules(ep, plan, cards, scenes, F, Wn, part, key=lambda p: p):
    n = len(cards)
    if n < 4: return
    rel = [relation(a, b, key) for a, b in zip(cards, cards[1:])]; m = len(rel)
    sh = lambda k: sum(r == k for r in rel) / m
    if sh('new_place') > .4: F(f'EDIT: {sh("new_place"):.0%} of cuts change place (competitor 21 %): stay in a place for 3-6 shots and cut inside it (size in / out, insert, reverse)')
    if sh('size_in') + sh('size_out') < .15: F(f'EDIT: only {sh("size_in") + sh("size_out"):.0%} of cuts change shot size on the same subject (competitor 30 %): cut in to a face on the key word, out to show the result')
    ins = sh('to_insert')
    if not .06 <= ins <= .3: (F if not part else Wn)(f'EDIT: {ins:.0%} of cuts go to an insert / screen (competitor 14 %): prove each claim with the object, then cut back to a face')
    big = sum(abs(SIZE.get(b['template'], 3) - SIZE.get(a['template'], 3)) >= 2.5 for a, b in zip(cards, cards[1:]) if key(b['place']) == key(a['place'])) / m
    if big > .5: Wn(f'EDIT: {big:.0%} of cuts are big size jumps (competitor 27 %): most cuts are a small step so the eye does not jump')
    same = sh('same_frame')
    if same > .3: F(f'EDIT: {same:.0%} of cuts keep the same size and subject (competitor 8 %, used for a time jump or a state change): change size or subject')
    R, err = resolve(ep, cards)
    if err: F('EDIT: ' + err); return
    if not R: Wn('EDIT: no audio/words.json, timing rules skipped'); return
    ts = [t for t, _, _ in R]
    if any(b <= a for a, b in zip(ts, ts[1:])): F('EDIT: card starts are not in time order: ' + ', '.join(f'{cards[i+1]["id"]}' for i in range(n - 1) if ts[i + 1] <= ts[i])); return
    W = R[0][2]; end = (W[-1]['e'] + .3) if W else ts[-1] + 1
    du = [b - a for a, b in zip(ts, ts[1:] + [end])]
    import statistics as st
    md = st.median(du)
    if not .55 <= md <= 1.15: F(f'EDIT: median shot {md:.2f} s (competitor 0.81 s, range 0.6-1.03): split long cards on the next content word, merge cards under 0.3 s')
    long_ = [c['id'] for c, d in zip(cards, du) if d > 2.6 and not c.get('hold')]
    if len(long_) > max(1, .1 * n): F(f'EDIT: {len(long_)} shots over 2.6 s with nothing moving ({", ".join(long_[:6])}): split them, or mark "hold": true when an action or counter plays inside')
    for c, d in zip(cards, du):
        if c['purpose'] == 'reaction' and d > 1.0: Wn(f'EDIT: reaction {c["id"]} lasts {d:.2f} s (competitor 0.45 s): cut back on the next word')
        if c['template'] in INSERT and d > 1.6 and not c.get('hold'): Wn(f'EDIT: insert {c["id"]} lasts {d:.2f} s (competitor 0.75 s)')
        if d < .2: F(f'EDIT: {c["id"]} lasts {d:.2f} s: too short to read (merge it with a neighbour)')
    short = sum(d < .5 for d in du) / n
    if short < .08: Wn(f'EDIT: {short:.0%} of shots are under 0.5 s (competitor ~20 %): use quick reaction or insert cuts in lists and after reveals')
    alt = sum((a < .65) != (b < .65) for a, b in zip(du, du[1:])) / max(1, n - 1)
    if alt < .2: Wn(f'EDIT: short and long shots alternate on {alt:.0%} of cuts (competitor 32 %): vary the rhythm')
    # what a cut lands on: a content word or a sentence start, not "the" / "a" / "of" in the middle of a sentence
    bad = []
    for c, (t, w, W) in zip(cards, R):
        if not w: continue
        i = W.index(w); first = i == 0 or W[i - 1]['w'].rstrip()[-1:] in '.?!,' or W[i - 1].get('line') != w.get('line')
        if not first and w['w'].lower().strip('.,!?\'"') in FUNC: bad.append(f'{c["id"]} on "{w["w"]}"')
    if len(bad) > .15 * n: F(f'EDIT: {len(bad)} cuts land on a small word mid-sentence ({", ".join(bad[:6])}): cut on the noun / verb / number the picture shows (competitor: 87 % of cuts show what is said)')
    elif bad: Wn('EDIT: cuts on small words: ' + ', '.join(bad[:6]))
    print(f'EDIT: cuts {m}, new place {sh("new_place"):.0%}, size in/out {sh("size_in") + sh("size_out"):.0%}, to insert {ins:.0%}, reverse {sh("reverse"):.0%}, same {same:.0%}; median shot {md:.2f} s, under 0.5 s {short:.0%}, rhythm {alt:.0%}')


def report(fails, warns, **kw):
    for w in warns: print('WARN ', w)
    for f in fails: print('FAIL ', f)
    print(('PLAN FAIL' if fails else 'PLAN PASS') + f': {len(fails)} failures, {len(warns)} warnings ' + ' '.join(f'{k}={v}' for k, v in kw.items()))
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
