#!/usr/bin/env python3
"""Plan-to-shots compiler (V11 Phase 6): a cp-plan/11 production plan -> an executable Engine 2 edit.
    plan_compile.py <episode> [--out web/shots.js] [--check]

The plan carries the creative decisions; the compiler executes them the same way every time. It reads, per scene:
  location (an engine set), setO, cast: { id: { at: 'spot:<name>' | x, flip } }, beats[...]
and per beat (structured fields; free text alone is reported as "needs authored choreography"):
  id, t (scene time), what, line | lines (0-based script lines placed at the beat start + line_offset),
  camera: { intent, on: [ids], points: ['spot:x' | [x, y]], angle, side, lead, zMul, why },
  do: [{ actor, clip, to: 'spot:x' | x, style, target, at }]   (clip: any ACT.CLIPS name),  faces: { id: face },
  look: { id: 'id' | 'spot:x' }, sound: [[offset, sfx, gain]], override: { camera: {...}, dur }  (director overrides)
Checks (actionable errors, nothing is silently dropped): unknown set, clip, face, spot, actor, camera intent; a line
placed on a beat whose scene ends before the line can finish (with the real recorded length when web/lines.js exists);
beats out of order or past the scene end; requirements resolved as episode_asset without the asset file; speakers of
placed lines that are not in the scene. Writes the edit (default web/shots.js; existing file backed up) and
plan_compile.md with the share of beats compiled automatically vs. needing authored work (manual intervention).
--check: report only.
"""
import json, os, re, sys, shutil, time

TOOLS = os.path.dirname(os.path.realpath(__file__))
CPDIR = os.path.dirname(os.path.dirname(TOOLS))
API = json.load(open(os.path.join(CPDIR, 'capabilities', 'api_index.json')))
CLIPS = set(API['ns']['ACT.CLIPS'])
FACES = set(API['ns']['CP.FACES'])
SETS = set(API['ns']['SETS'])
CAST = set(API['ns']['CP.CAST']) | {'button'}
INTENTS = set((API['ns'].get('CAMDIR', {}).get('SIZE', {}) or {}).get('keys') or []) | {'insert', 'foot', 'track'}
SPOTS = {'kitchen': {'center', 'left', 'right', 'sink', 'stove', 'fridge', 'seatL', 'seatR', 'door'},
         'livingRoom': {'sofa', 'sofaL', 'sofaR', 'center', 'left', 'right', 'door', 'tv', 'lamp', 'window'}}


def js(v):
    return json.dumps(v)


def main():
    a = sys.argv[1:]
    if not a:
        sys.exit(__doc__)
    ep = os.path.abspath(a[0])
    out = os.path.join(ep, a[a.index('--out') + 1]) if '--out' in a else os.path.join(ep, 'web', 'shots.js')
    P = json.load(open(os.path.join(ep, 'plan.json')))
    S = json.load(open(os.path.join(ep, 'script.json'))) if os.path.exists(os.path.join(ep, 'script.json')) else []
    lines_len = {}
    lj = os.path.join(ep, 'web', 'lines.js')
    if os.path.exists(lj):
        m = re.search(r'=\s*(\[.*\])', open(lj).read(), re.S)
        if m:
            lines_len = {l['i']: l['dur'] for l in json.loads(m.group(1))}
    E, W = [], []
    auto = manual = 0
    blocks = []
    if P.get('schema') != 'cp-plan/11':
        sys.exit('plan_compile: needs a cp-plan/11 plan')
    for r in P.get('requirements', []):
        if r.get('resolution') == 'episode_asset':
            asset = next((x for x in P.get('assets', []) if x.get('id') == r.get('asset')), None)
            f = asset and asset.get('file')
            if not f or not os.path.exists(os.path.join(ep, f)) and not os.path.exists(os.path.join(os.path.dirname(ep), f)):
                W.append(f"{r['id']}: episode asset {r.get('asset')} has no built file yet ({f}): the beats that need it stay authored")
    for sc in P['scenes']:
        sid, loc, dur = sc['id'], sc.get('location'), float(sc.get('dur') or 0)
        setname = next((e.get('set') for e in P.get('environments', []) if e.get('id') == loc), loc)
        if setname not in SETS:
            E.append(f'{sid}: set "{setname}" does not exist in the engine (declare a set asset and author it)')
        spots = SPOTS.get(setname, set())
        cast = sc.get('cast') or {k: {} for k in (sc.get('characters') or {}) if k in CAST}
        def where(v, ctx):
            if isinstance(v, str) and v.startswith('spot:'):
                k = v[5:]
                if spots and k not in spots:
                    E.append(f'{ctx}: spot "{k}" is not a spot of {setname} ({", ".join(sorted(spots))})')
                return f"SP_.{k}[0]"
            if isinstance(v, (int, float)):
                return f'{v} * U'
            if isinstance(v, list):
                return f'[{v[0]} * U, {v[1]} * U]'
            return None
        def wherept(v, ctx):
            if isinstance(v, str) and v.startswith('spot:'):
                where(v, ctx); return f"SP_.{v[5:]}"
            if isinstance(v, list):
                return f'[{v[0]} * U, {v[1]} * U]'
            return None
        actors = {}
        for aid, c in cast.items():
            if aid not in CAST:
                E.append(f'{sid}: actor "{aid}" is not in the cast')
                continue
            actors[aid] = {'x': where(c.get('at', 'spot:center'), f'{sid} cast {aid}') or 'CX', 'do': [[0, 'idle', {}]], 'faces': [], 'looks': [], 'flip': bool(c.get('flip'))}
        beats = sc.get('beats') or []
        shots, lines, cues = [], [], []
        prev_t = -1
        for k, b in enumerate(beats):
            bid = b.get('id', f'{sid}.B{k + 1}')
            ov = b.get('override') or {}
            t0 = float(b.get('t', 0))
            t1 = float(beats[k + 1]['t']) if k + 1 < len(beats) else dur
            if 'dur' in ov:
                t1 = t0 + float(ov['dur'])
            if t0 < prev_t:
                E.append(f'{bid}: beat time {t0} is before the previous beat')
            if t0 >= dur:
                E.append(f'{bid}: beat time {t0} is at or after the scene end ({dur} s)')
            prev_t = t0
            structured = bool(b.get('do') or b.get('faces') or (isinstance(b.get('camera'), dict) and b['camera'].get('on')))
            auto += structured
            manual += not structured
            if not structured:
                W.append(f'{bid}: free-text beat ("{b.get("what", "")[:50]}") needs authored choreography (no do / faces / camera.on)')
            for d in b.get('do') or []:
                aid, clip = d.get('actor'), d.get('clip')
                if aid not in actors:
                    E.append(f'{bid}: action for "{aid}", who is not in the scene cast')
                    continue
                if clip not in CLIPS:
                    E.append(f'{bid}: unsupported action "{clip}" for {aid} (ACT.CLIPS has: {", ".join(sorted(CLIPS)[:12])} ...): resolve it in requirements')
                    continue
                p = {}
                if 'to' in d:
                    p['to'] = where(d['to'], bid)
                if 'style' in d:
                    p['style'] = js(d['style'])
                if 'target' in d:
                    p['target'] = wherept(d['target'], bid)
                if 'dir' in d:
                    p['dir'] = js(d['dir'])
                actors[aid]['do'].append([t0 + float(d.get('at', 0)), clip, p])
            for aid, face in (b.get('faces') or {}).items():
                if aid not in actors:
                    E.append(f'{bid}: face for "{aid}", who is not in the scene cast'); continue
                if face not in FACES:
                    E.append(f'{bid}: face "{face}" is not a cast face')
                actors[aid]['faces'].append([t0, face])
            for aid, tgt in (b.get('look') or {}).items():
                if aid in actors:
                    actors[aid]['looks'].append([t0, js(tgt) if tgt in actors else (wherept(tgt, bid) or 'null')])
            ls = [b['line']] if isinstance(b.get('line'), int) else (b.get('lines') or [])
            for j, ln in enumerate(ls):
                if not (0 <= ln < len(S)):
                    E.append(f'{bid}: line {ln} not in script.json'); continue
                off = t0 + float(b.get('line_offset', .15)) + j * .1
                need = lines_len.get(ln)
                if need is not None and off + need > dur + .01:
                    E.append(f'{bid}: line {ln} ({need:.2f} s recorded) cannot finish inside {sid} ({dur} s): extend the scene or move the line (never speed the voice)')
                who = S[ln].get('who') if isinstance(S[ln], dict) else 'narrator'
                if who not in actors and who != 'narrator' and not (isinstance(S[ln], dict) and S[ln].get('kind') in ('creature', 'sfx', 'nonverbal')) and not S[ln].get('offscreen'):
                    W.append(f'{bid}: line {ln} speaker {who} is not in the scene (offscreen? set "offscreen": true in the script)')
                lines.append([ln, round(off, 3)])
            for c in b.get('sound') or []:
                cues.append([round(t0 + float(c[0]), 3), c[1], c[2] if len(c) > 2 else .4])
            cam = dict(b.get('camera') or {}) if isinstance(b.get('camera'), dict) else {'intent': 'action'}
            cam.update(ov.get('camera') or {})
            it = cam.get('intent', 'action')
            if it not in INTENTS:
                E.append(f'{bid}: camera intent "{it}" is not executable ({", ".join(sorted(INTENTS))})'); it = 'action'
            on = [x for x in (cam.get('on') or list(actors)) if x in actors]
            opts = {'t0': t0, 't1': t1}
            for kk in ('angle', 'side', 'lead', 'zMul', 'frac'):
                if kk in cam:
                    opts[kk] = cam[kk]
            pts = [wherept(p_, bid) for p_ in cam.get('points', [])]
            shots.append((bid, t0, t1, it, on, opts, [p_ for p_ in pts if p_], b.get('what', '')))
        blocks.append((sid, sc.get('name', sid), dur, setname, sc.get('setO') or {}, actors, shots, lines, cues))
    total = auto + manual
    share = 100 * auto / max(1, total)
    rep = ['# plan_compile', '', f'{total} beats: {auto} compiled from structured fields, {manual} need authored choreography '
           f'({100 - share:.0f} % manual intervention).', '']
    rep += [f'- ERROR {e}' for e in E] + [f'- WARN {w}' for w in W]
    open(os.path.join(ep, 'plan_compile.md'), 'w').write('\n'.join(rep) + '\n')
    for e in E:
        print('ERROR', e)
    for w in W:
        print('WARN ', w)
    print(f'plan_compile: {total} beats, {auto} automatic, {manual} manual ({100 - share:.0f} % manual intervention), {len(E)} errors')
    if E or '--check' in a:
        return 1 if E else 0
    o = [f'// GENERATED by engine2/tools/plan_compile.py from plan.json ({time.strftime("%Y-%m-%d %H:%M")}). Edit plan.json',
         '// (beats, do, faces, camera, override) and recompile; hand edits here are overwritten. Beat ids are in the comments.',
         "const A = (id, o) => ACT.make(id, Object.assign({ gesture: false, speaks: 'auto' }, o)), CD = CAMDIR;"]
    for sid, name, dur, setname, setO, actors, shots, lines, cues in blocks:
        o.append(f"BLOCK({js(sid)}, {js(name)}, {dur}, a => {{")
        o.append(f"  const SP_ = SPOTS({js(setname)}), Y = FLOOR;")
        for aid, c in actors.items():
            dl = ', '.join(f"[{t}, {js(cl)}, {{ {', '.join(f'{k}: {v}' for k, v in p.items())} }}]" for t, cl, p in sorted(c['do'], key=lambda x: x[0]))
            fl = ', '.join(f'[{t}, {js(f)}]' for t, f in c['faces'])
            lk = ', '.join(f'[{t}, {v}]' for t, v in c['looks'])
            o.append(f"  const {aid}_ = A({js(aid)}, {{ x: {c['x']}, y: Y, flip: {js(c['flip'])}, do: [{dl}]{', faces: [' + fl + ']' if fl else ''}{', looks: [' + lk + ']' if lk else ''} }});")
        allA = ', '.join(f'{x}_' for x in actors)
        o.append(f"  const base = {{ set: {js(setname)}, setO: {js(setO)}, actors: [{allA}] }};")
        o.append(f"  return {{ lines: {js(lines)}, cues: {js(cues)}, shots: [")
        for bid, t0, t1, it, on, opts, pts, what in shots:
            on_js = ', '.join(f'{x}_' for x in on)
            extra = (f", points: [{', '.join(pts)}]" if pts else '')
            o.append(f"    [{t0}, {t1}, tl => Object.assign({{}}, base, {{ cam: CD.shot({js(it)}, Object.assign({{ actors: [{on_js}] }}, {js(opts)}{', { ' + extra[2:] + ' }' if extra else ''})) }}), {{ sub: {js(bid)} }}],   // {bid} {what[:70]}")
        o.append('  ] };')
        o.append('});')
    o.append('const SHOTS = STORY.shots, CUES = STORY.cues;')
    o.append("if (typeof window !== 'undefined') { window.SUITE = STORY.suite; window.VOICE_AT = STORY.voiceAt; }")
    if os.path.exists(out):
        shutil.copy2(out, out + f'.bak_{time.strftime("%Y%m%d%H%M%S")}')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, 'w').write('\n'.join(o) + '\n')
    print(f'wrote {os.path.relpath(out, ep)}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
