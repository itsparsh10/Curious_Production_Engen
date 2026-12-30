#!/usr/bin/env python3
"""Validate a V11 production plan (plan.json, schema "cp-plan/11") before any shot is written or rendered.

  plan_check.py <episode | plan.json> [--quiet]

Checks what the plan promises against what exists: the script and voice revisions it was written for, the approved
lines (locked text), speakers, sets, assets, scene and beat IDs, rules, cause and consequence, continuity, camera intent
and purpose, repetition, and every story requirement's capability resolution (capabilities.py check). It does not judge
creative quality; that is the review's job. Exit 1 on any error. A v10.2 plan (no schema) gets the legacy check only.
Writes <episode>/plan_check.md next to the plan.
"""
import hashlib, json, os, re, sys

TOOLS = os.path.dirname(os.path.realpath(__file__))
sys.path.insert(0, TOOLS)
import capabilities as CAPS  # noqa: E402

INTENTS = {'establish', 'action', 'walk', 'comedy', 'dialogue', 'twoShot', 'emotion', 'reaction', 'insert', 'foot', 'pov',
           'ots', 'track', 'push', 'pull', 'reveal', 'hold', 'topDown', 'graphic', 'transition', 'montage', 'split'}
MOVES = {'push', 'pull', 'reveal', 'track'}
IMPORTANCE = {'critical', 'major', 'minor'}


def sha(p):
    return hashlib.sha256(open(p, 'rb').read()).hexdigest()


def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    if not a:
        sys.exit(__doc__)
    p = os.path.abspath(a[0])
    ep = p if os.path.isdir(p) else os.path.dirname(p)
    pp = os.path.join(p, 'plan.json') if os.path.isdir(p) else p
    E, W, OK = [], [], []
    try:
        P = json.load(open(pp))
    except Exception as e:  # noqa
        print(f'ERROR plan.json does not parse: {e}')
        return 1
    if not isinstance(P, dict) or not isinstance(P.get('episode', {}), dict):
        return report(ep, ['plan and episode must be JSON objects'], [], [])
    if P.get('schema') != 'cp-plan/11':
        for k in ('episode', 'scenes'):
            if k not in P:
                E.append(f'plan.json needs {k}')
        if P.get('episode', {}).get('format') not in ('short', 'long'):
            E.append('episode.format must be short or long')
        return report(ep, E, W, ['legacy v10.2 plan: structure only (add "schema": "cp-plan/11" for the full check)'])
    # structure against schemas/production_plan.schema.json (jsonschema; reported UNVERIFIED if the library is missing)
    try:
        import jsonschema
        sch = json.load(open(os.path.join(os.path.dirname(os.path.dirname(TOOLS)), 'schemas', 'production_plan.schema.json')))
        for er in sorted(jsonschema.Draft202012Validator(sch).iter_errors(P), key=lambda e: list(e.path))[:20]:
            E.append('schema: ' + '/'.join(str(x) for x in er.path) + ': ' + er.message[:160])
        OK.append('schema production_plan.schema.json checked')
    except ImportError:
        W.append('UNVERIFIED: jsonschema not installed, schema check skipped')
    reg = CAPS.load(CAPS.REG)
    api = CAPS.load(CAPS.API, {'ns': {}, 'globals': {}})
    cast = set((api.get('ns', {}).get('CP.CAST') or {}).keys()) | {'narrator', 'dog', 'button'}
    sets = set((api.get('ns', {}).get('SETS') or {}).keys())
    epi = P.get('episode') or {}
    fmt = epi.get('format')
    if fmt not in ('short', 'long'):
        E.append('episode.format must be "short" or "long" (one format per production; make the other format as its own episode)')
    ej = os.path.join(ep, 'web', 'episode.js')
    if os.path.exists(ej) and fmt:
        m = re.search(r"format\s*:\s*['\"](short|long)['\"]", open(ej).read())
        if m and m.group(1) != fmt:
            E.append(f'plan format {fmt} but web/episode.js says {m.group(1)}')
    for k in ('premise', 'objective'):
        if not P.get(k):
            E.append(f'missing {k}')
    # script and voice revisions
    sp = os.path.join(ep, 'script.json')
    S = None
    if os.path.exists(sp):
        with open(sp) as stream:
            S = json.load(stream)
        if not isinstance(S, list) or not all(isinstance(line, str) or
                (isinstance(line, dict) and isinstance(line.get('text'), str)) for line in S):
            return report(ep, E + ['script.json must be a list of strings or objects with text'], W, OK)
        rev = epi.get('script_revision')
        if not rev:
            W.append('episode.script_revision missing: the plan cannot prove which script it was written for')
        elif rev != sha(sp):
            E.append('episode.script_revision does not match script.json: the plan was written for another script')
        else:
            OK.append('script revision matches')
    else:
        W.append('no script.json next to the plan (Mode A drafts may not have one yet)')
    voice = epi.get('voice') or {}
    if voice.get('mode') == 'external':
        xp = os.path.join(ep, 'audio', 'external.json')
        if not os.path.exists(xp):
            W.append('voice.mode external but audio/external.json does not exist yet (run voice_ingest.py ingest)')
        else:
            X = json.load(open(xp))
            if X.get('tts_used') or X.get('status') != 'OK':
                E.append(f'external voice status {X.get("status")}, tts_used {X.get("tts_used")}')
            if voice.get('revision') and voice['revision'] not in (X.get('vo_sha256'), X.get('manifest_sha256')):
                E.append('episode.voice.revision does not match the ingested voice (external.json)')
            OK.append('external voice ingested')
    elif voice.get('mode') == 'pending':
        OK.append('voice pending: recordings not made yet (Mode A/B); set "external" after ingest')
    elif voice.get('mode') not in (None, 'kokoro', 'none', 'external'):
        E.append('episode.voice.mode must be pending, external, kokoro or none')
    # approved lines are locked
    lines = []
    if S is not None:
        lines = [(L if isinstance(L, dict) else {'text': L, 'who': 'narrator'}) for L in S]
        for e in P.get('script', []):
            i = e.get('line')
            if not isinstance(i, int) or not (0 <= i < len(lines)):
                E.append(f'script entry line {i}: not a line of script.json')
                continue
            if 'text' in e and e['text'] != lines[i]['text']:
                E.append(f'script line {i}: plan text differs from the approved script ("{e["text"][:40]}" vs "{lines[i]["text"][:40]}"). The plan must not rewrite dialogue')
            if e.get('who') and e['who'] != lines[i].get('who', 'narrator'):
                E.append(f'script line {i}: plan speaker {e["who"]} differs from script.json {lines[i].get("who")}')
    # V12 Phase 1 additive guard: script density for Shorts (words per minute, planned gaps, length); density_check.py
    if lines:
        import density_check  # noqa: E402
        dE, dW, dOK = density_check.check(fmt, lines, P, ep)
        E += dE; W += dW; OK += dOK
        # V12 Phase 5 additive guard: the story engine (Day structure or free shape, craft devices, counter); story_check.py
        import story_check  # noqa: E402
        try:
            sE, sW, sOK = story_check.check(fmt, lines, P, ep)
        except (KeyError, TypeError, ValueError, AttributeError, IndexError) as exc:
            E.append(f'invalid story or timing data: {exc}')
        else:
            E += sE; W += sW; OK += sOK
    assets = {x.get('id'): x for x in P.get('assets', [])}
    creatures = {i for i, x in assets.items() if x.get('kind') == 'creature'}
    for L in lines:
        who = L.get('who', 'narrator')
        if who not in cast and who not in creatures:
            E.append(f'speaker "{who}" is not in the cast and not a declared creature asset')
    for i, x in assets.items():
        if not i:
            E.append('an asset has no id')
        if x.get('kind') not in ('prop', 'creature', 'set', 'ui', 'fx', 'graphic', 'light'):
            E.append(f'asset {i}: kind must be prop, creature, set, ui, fx, graphic or light')
        if not x.get('purpose'):
            W.append(f'asset {i}: no purpose (what the story needs it for)')
    env_ids = {e.get('id') or e.get('set') for e in P.get('environments', [])}
    new_sets = {i for i, x in assets.items() if x.get('kind') == 'set'}
    # concept and visual brief
    c = P.get('concept') or {}
    if not c.get('selected'):
        W.append('concept.selected missing: record the creative direction and why it was chosen')
    elif not c.get('reasons'):
        W.append('concept.reasons missing')
    vb = c.get('visual_brief') or {}
    missing_vb = [k for k in ('theme', 'shape_language', 'color_progression', 'motifs', 'camera_approach', 'lighting_progression', 'final_impression') if not vb.get(k)]
    if missing_vb:
        W.append('concept.visual_brief missing: ' + ', '.join(missing_vb))
    # scenes and beats
    scenes = P.get('scenes') or []
    if not scenes:
        E.append('no scenes')
    sids, bids, used_lines, intents = set(), set(), set(), []
    total = 0.0
    for k, sc in enumerate(scenes):
        sid = sc.get('id')
        if not sid:
            E.append(f'scene {k}: no id')
        elif sid in sids:
            E.append(f'scene {sid}: duplicate id')
        sids.add(sid)
        loc = sc.get('location')
        if not loc:
            E.append(f'{sid}: no location')
        elif loc not in sets and loc not in new_sets and loc not in env_ids:
            E.append(f'{sid}: location "{loc}" is not an engine set, a declared environment or a set asset')
        elif loc not in sets and loc in env_ids and loc not in new_sets:
            env = next(e for e in P.get('environments', []) if (e.get('id') or e.get('set')) == loc)
            if env.get('set') and env['set'] not in sets and env['set'] not in new_sets:
                E.append(f'{sid}: environment {loc} uses set {env["set"]}, which does not exist (declare a set asset)')
        try:
            total += float(sc.get('dur') or 0)
        except (TypeError, ValueError):
            E.append(f'{sid}: dur must be a number of seconds')
        for key in ('cause', 'consequence'):
            if not sc.get(key):
                (W if k == 0 and key == 'cause' else E).append(f'{sid}: no {key} (what makes this scene happen / what it changes)')
        if not sc.get('continuity'):
            W.append(f'{sid}: no continuity (positions, props, room state the next scene starts from)')
        for who, ch in (sc.get('characters') or {}).items():
            if who not in cast and who not in creatures:
                E.append(f'{sid}: character {who} is not in the cast or a creature asset')
            if isinstance(ch, dict) and not ch.get('wants'):
                W.append(f'{sid}: {who} has no "wants"')
        beats = sc.get('beats') or []
        if not beats:
            E.append(f'{sid}: no beats')
        for b in beats:
            bid = b.get('id')
            if not bid:
                E.append(f'{sid}: a beat has no id (use {sid}.B1, {sid}.B2 ...)')
            elif bid in bids:
                E.append(f'{bid}: duplicate beat id')
            bids.add(bid)
            if not b.get('what'):
                E.append(f'{bid}: no "what" (what happens)')
            for ln in ([b['line']] if isinstance(b.get('line'), int) else b.get('lines', []) or []):
                if lines and not (0 <= ln < len(lines)):
                    E.append(f'{bid}: line {ln} is not in script.json')
                used_lines.add(ln)
            cam = b.get('camera')
            if isinstance(cam, dict):
                it = cam.get('intent')
                if it not in INTENTS:
                    W.append(f'{bid}: camera intent "{it}" is not a known intent ({", ".join(sorted(INTENTS))})')
                if (it in MOVES or cam.get('move')) and not cam.get('why'):
                    E.append(f'{bid}: camera move without "why" (what the viewer learns or feels because of it)')
                intents.append((bid, it))
            elif isinstance(cam, str):
                intents.append((bid, cam.split()[0] if cam else ''))
            else:
                W.append(f'{bid}: no camera intent')
    for r in P.get('rules', []):
        if r.get('established_in') and r['established_in'] not in sids:
            E.append(f'rule "{r.get("rule", "")[:30]}": established_in {r["established_in"]} is not a scene')
        if not r.get('shown_by'):
            W.append(f'rule "{r.get("rule", "")[:30]}": no shown_by (how the audience sees the rule)')
    if lines:
        unplaced = [i for i in range(len(lines)) if i not in used_lines]
        if unplaced:
            E.append(f'script lines not placed in any beat: {unplaced}')
    # repetition: the same intent on many consecutive beats
    run, prev = 0, None
    for bid, it in intents:
        run = run + 1 if it == prev else 1
        prev = it
        if run == 5:
            W.append(f'{bid}: five beats in a row on camera intent "{it}" (camera repetition)')
    tgt = epi.get('target_s')
    if tgt and total and abs(total - float(tgt)) > .25 * float(tgt):
        W.append(f'scene durations add to {total:.1f} s, target {tgt} s')
    if fmt == 'short' and total > 180:
        E.append(f'a Short runs {total:.0f} s: over 3 minutes')
    # requirements and capability resolution
    reqs = P.get('requirements') or []
    if not reqs:
        E.append('no requirements: list the story events and what realises each one (capability registry)')
    for r in reqs:
        if r.get('importance') not in IMPORTANCE:
            E.append(f'requirement {r.get("id")}: importance must be critical, major or minor')
        if r.get('scene') and r['scene'] not in sids:
            E.append(f'requirement {r.get("id")}: scene {r["scene"]} does not exist')
        if r.get('resolution') == 'episode_asset' and r.get('asset') and r['asset'] not in assets:
            E.append(f'requirement {r.get("id")}: asset {r["asset"]} is not declared in assets')
    print('== capability resolution')
    got = {}
    rc = CAPS.check(pp, got) if reqs else 0
    E.extend('capability: ' + m for m in got.get('errors', []))
    W.extend('capability: ' + m for m in got.get('warnings', []))
    if rc and not got.get('errors'):
        E.append('capability resolution has errors (see above)')
    if not P.get('verification'):
        W.append('no verification list (what must be checked on the render for this story)')
    OK.append(f'{len(scenes)} scenes, {len(bids)} beats, {total:.1f} s planned')
    return report(ep, E, W, OK)


def report(ep, E, W, OK):
    out = ['# plan_check', '']
    for m in E:
        print('ERROR', m)
        out.append(f'- ERROR {m}')
    for m in W:
        print('WARN ', m)
        out.append(f'- WARN {m}')
    for m in OK:
        print('OK   ', m)
        out.append(f'- OK {m}')
    print(f'plan_check: {len(E)} errors, {len(W)} warnings')
    out.append(f'\n{len(E)} errors, {len(W)} warnings')
    try:
        open(os.path.join(ep, 'plan_check.md'), 'w').write('\n'.join(out) + '\n')
    except OSError:
        pass
    return 1 if E else 0


if __name__ == '__main__':
    sys.exit(main())
