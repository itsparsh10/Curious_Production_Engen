#!/usr/bin/env python3
"""Direction pass (V12 Phase 2, mistakes.txt M30 / M16 / M37). Writes <episode>/web/dress_data.js, the data the
dress layer (web/dress.js) draws over every frame: emotion symbols, SFX words and the story counter. The engine had
these tools; productions never called them (CP-S-0001: 0 UI calls, 2 FX calls).

    direction_pass.py <episode dir> [--script <script.json>] [--plan <plan.json>] [--sheet <delivery_sheet.csv>]
                                             (make.sh runs it in the compile stage of a V11 production;
                                              DRESS=keep make.sh keeps a hand-run result, DRESS=0 turns the layer off)

Sources (nothing is invented; every element comes from the script, the plan or the recordings):
  symbols   one per EMOTION CHANGE of a speaker (script.json "emotion" or the plan's script[].emotion), mapped by
            keyword (EMO below), timed at the line's start in the recording (web/words.js LINE_EVENTS). A symbol is
            the competitor's rule: every emotion gets a mark for ~0.9 s (S5 rule 8: S5 0:12.4, 0:20.5, 0:22.6).
  words     automatic in dress.js: nonverbal / creature lines with a caption (EEP!, GRRRMBLE!) and authored physical
            hit cues (impact, thud, crash, plop, spring, splash ...): S5 0:16.2 (DING!), L3 2:05.2 (BONK!).
  counter   plan.json "dress": {"counter": {"icon", "label", "steps": [{"line": i, "value": v}], "from_line": i}}
            -> a persistent UI.counter whose value changes on those lines (S4 0:01.2 to the end, S1 RESPAWNS 1 -> 99).
  energy    camera energy for the competitor's camera (push x2, punch x3 capped at 0.25, shake on hits); on by default,
            plan "dress": {"energy": false} turns it off, {"energy": {...}} sets the factors (see ENERGY).
  plan.json "dress": {"symbols": false} or {"auto": {"cues": false}} turns a part off; "extra_words": [...] adds words.
Writes a report to audio/direction_pass.json.
"""
import json, math, os, re, sys

# V12 Phase 3 camera energy (mistakes.txt M3): push x2 (median push per shot 7 % vs our 3.2-3.7 %), punches x3 capped,
# a shake on physical hits (competitor: shake on 49 % of Short shots vs our 17-20 %). plan "dress": {"energy": false} = off
ENERGY = {'push': 2.0, 'punch': 3.0, 'punchMax': .25, 'minPush': .06, 'pushMax': 1.2, 'float': True, 'wordPunch': .09, 'hitShake': 14,
          'drift': .012}
# V12 Phase 3.1 life layer (characters never still) and 3.3 big-beat faces; plan "dress": {"life": false} = off
LIFE = {'k': 1.0, 'arms': True}
# V12 Phase 4 pace and hook (mistakes.txt M7, M8): in-set reframes so a Short cuts 55-70 times a minute (competitor
# 56.7) with >= 3 cuts in the first 3 s; plan "dress": {"reframes": false} = off
REFRAMES = {'short': {'every': .85, 'minShot': 1.3, 'close': 1.38, 'hook': {'until': 3.0, 'every': .7, 'close': 1.55}},
            'long': {'every': 1.6, 'minShot': 2.6, 'close': 1.3, 'hook': {'until': 3.0, 'every': 1.0, 'close': 1.4}}}
REWIND = {'short': 1.0, 'long': 1.6}   # Phase 4.3: the VHS rewind loop back to frame 1 (8 of 8 competitor Shorts)
XEMO = [  # strong emotion keywords -> an extreme face that snaps on at the line and holds 1.1 s (S4 0:11.1, 0:23.2)
    (('panic', 'scream', 'terrified'), 'scream'), (('shock', 'stunned', 'jaw'), 'jawdrop'),
    (('outrage', 'furious', 'rage'), 'rage'), (('greed',), 'greed'), (('starstruck', 'dazzled'), 'starstruck'),
    (('busted', 'caught', 'guilty'), 'busted'), (('smug',), 'smugmax'), (('lovestruck', 'in love'), 'lovestruck')]

EMO = [  # (keywords in the emotion text, FX.symbol kind); the first match wins
    (('panic', 'scared', 'nervous', 'worried', 'guilty', 'desperate', 'afraid', 'sweat'), 'sweat'),
    (('angry', 'outrage', 'furious', 'mad '), 'anger'),
    (('confused', 'doubt', 'puzzled', 'unsure', 'curious', 'wonder'), 'question'),
    (('surpris', 'shock', 'amazed', 'startled', 'gasp', 'alarm'), 'exclaim'),
    (('love', 'warm', 'kind', 'sweet', 'grateful', 'tender', 'humble'), 'hearts'),
    (('sleep', 'yawn', 'tired', 'bored'), 'zzz'),
    (('idea', 'realiz', 'realis', 'plan'), 'bulb'),
    (('delight', 'gleeful', 'proud', 'excited', 'triumph', 'relieved', 'joy', 'happy'), 'sparkles'),
]


def kind_of(emotion):
    """the symbol of the keyword that appears FIRST in the emotion text ("amazed, a little scared" -> exclaim)"""
    e = (emotion or '').lower()
    best = None
    for keys, k in EMO:
        for x in keys:
            j = e.find(x)
            if j >= 0 and (best is None or j < best[0]):
                best = (j, k)
    return best[1] if best else None


def line_events(ep):
    p = os.path.join(ep, 'web', 'words.js')
    if not os.path.exists(p):
        return None
    m = re.search(r'LINE_EVENTS\s*=\s*(\[.*?\]);?\s*(?:\n|$)', open(p).read(), re.S)
    return json.loads(m.group(1)) if m else None


def main(ep, script=None, plan=None, sheet=None):
    script = script or os.path.join(ep, 'script.json')
    plan = plan or os.path.join(ep, 'plan.json')
    S = json.load(open(script))
    P = json.load(open(plan)) if os.path.exists(plan) else {}
    lines = [(L if isinstance(L, dict) else {'text': L, 'who': 'narrator'}) for L in S]
    pemo = {e.get('line'): e.get('emotion') for e in P.get('script', []) if isinstance(e, dict)}
    D = P.get('dress') or {}
    LE = line_events(ep)
    rep = {'episode': ep, 'line_events': bool(LE), 'symbols': [], 'counter': None, 'skipped': []}
    if not LE:
        rep['skipped'].append('no LINE_EVENTS in web/words.js (no ingested voice yet): timed from the provisional line timing')
    at = {L['i']: L for L in (LE or [])}
    pkind = {e.get('line'): e.get('kind') for e in P.get('script', []) if isinstance(e, dict)}
    # the delivery sheet (voice/delivery_sheet.csv or --sheet) carries each line's kind and its SFX caption (EEP!)
    import csv
    sheet = sheet or next((p for p in (os.path.join(ep, 'voice', 'delivery_sheet.csv'),) if os.path.exists(p)), None)
    rows = {int(r['line']): r for r in csv.DictReader(open(sheet))} if sheet and os.path.exists(sheet) else {}
    for i, r in rows.items():
        pkind.setdefault(i, r.get('kind') or None)
        if not pkind.get(i):
            pkind[i] = r.get('kind') or None
    sheet_words = [] if LE else [{'line': i, 'text': r['caption'], 'who': lines[i].get('who', 'narrator') if i < len(lines) else None}
                                 for i, r in sorted(rows.items()) if r.get('kind') not in (None, '', 'speech') and r.get('caption')]
    syms, last, xs = [], {}, []
    if D.get('symbols', True):
        for i, L in enumerate(lines):
            ev = at.get(i)
            kind = (ev or {}).get('kind') or pkind.get(i) or ('speech' if re.sub(r'\([^)]*\)', '', L.get('text', '')).strip() else 'nonverbal')
            if kind != 'speech':
                continue
            who = L.get('who', 'narrator')
            if who == 'narrator':
                continue
            emo = pemo.get(i) or L.get('emotion')
            k = kind_of(emo)
            if k and last.get(who) != k:
                # timed by the layer from the line: the recording (LINE_EVENTS) or the provisional animatic timing
                syms.append({'line': i, 'kind': k, 'who': who})
                rep['symbols'].append({'line': i, 'who': who, 'emotion': emo, 'kind': k})
            last[who] = k
            xk = next((f for keys, f in XEMO if any(x in (emo or '').lower() for x in keys)), None)
            if xk and D.get('extremes', True) is not False:
                xs.append({'line': i, 'who': who, 'face': xk, 'dur': 1.1})
    counter = None
    C = D.get('counter')
    if C and C.get('steps'):
        counter = {k: C[k] for k in ('icon', 'label', 'steps', 'from_line', 'start', 'gold', 'x', 'y', 'align', 'style') if k in C}
        rep['counter'] = counter
    rep['sheet_words'] = len(sheet_words)
    data = {'symbols': syms, 'words': D.get('extra_words', []) + sheet_words, 'auto': D.get('auto', {'lines': True, 'cues': True}),
            **({'counter': counter} if counter else {}),
            **({'energy': ENERGY if D.get('energy', True) is True else D['energy']} if D.get('energy', True) else {}),
            **({'life': LIFE if D.get('life', True) is True else D['life']} if D.get('life', True) else {}),
            'extremes': (D['extremes'] if isinstance(D.get('extremes'), list) else xs)}
    rep['extremes'] = data['extremes']
    fmt = (P.get('episode') or {}).get('format') or 'short'
    if D.get('reframes', True):
        data['reframes'] = REFRAMES[fmt] if D.get('reframes', True) is True else D['reframes']
    # Phase 4.4 / 5: story devices from plan "story" (days, mid-roll, comment CTA); "dress" values win
    ST = P.get('story') or {}
    days = D['days'] if 'days' in D else [{'line': d['line'], 'day': d['day'], **({'sub': d['sub']} if d.get('sub') else {})} for d in ST.get('days', []) if 'line' in d]
    if days: data['days'] = days
    sub = D.get('subscribe', ST.get('midroll'))
    if sub: data['subscribe'] = {k: sub[k] for k in ('line', 't', 'dur', 'label', 'done', 'press') if k in sub}
    cta = D.get('cta', ST.get('cta'))
    if cta: data['cta'] = {k: cta[k] for k in ('line', 't', 'dur', 'word', 'comments') if k in cta}
    rw = D.get('rewind', ST.get('ending', {}).get('rewind', True) if isinstance(ST.get('ending'), dict) else True)
    rep['rewind'] = rw
    pre = '// written by tools/direction_pass.py (V12 Phase 4.3): the rewind loop back to frame 1, after the last shot.\n'
    if rw or isinstance(rw, dict):
        dur = rw.get('dur', REWIND[fmt]) if isinstance(rw, dict) else REWIND[fmt]
        if type(dur) not in (float, int) or not math.isfinite(dur) or dur <= 0:
            sys.exit('dress.rewind.dur must be a finite positive number')
        pre += ('if (typeof EPISODE !== "undefined" && !EPISODE.rewind) { let _v; EPISODE.rewind = { dur: %s, get at() { '
                'if (_v === undefined) { if (typeof _SH === "undefined" || !_SH.length) return Infinity; _v = _SH[_SH.length - 1].end; } return _v; } }; }\n' % dur)
    os.makedirs(os.path.join(ep, 'web'), exist_ok=True)
    with open(os.path.join(ep, 'web', 'dress_pre.js'), 'w') as stream:
        stream.write(pre)
    open(os.path.join(ep, 'web', 'dress_data.js'), 'w').write(
        '// written by tools/direction_pass.py (V12 Phase 2). Do not edit: change the script emotions or plan.json "dress".\n'
        'window.DRESS = ' + json.dumps(data, ensure_ascii=False) + ';\n')
    os.makedirs(os.path.join(ep, 'audio'), exist_ok=True)
    json.dump(rep, open(os.path.join(ep, 'audio', 'direction_pass.json'), 'w'), indent=1)
    print(f'direction pass: reframes {"on" if data.get("reframes") else "off"}, rewind {"on" if rw or isinstance(rw, dict) else "off"}, '
          f'{len(data.get("days", []))} day cards, subscribe {"on" if data.get("subscribe") else "off"}, cta {"on" if data.get("cta") else "off"}; '
          f'{len(syms)} emotion symbols, {len(data["extremes"])} big-beat faces, life {"on" if data.get("life") else "off"}, counter {"on" if counter else "off"}, '
          f'{len(sheet_words)} SFX words from the delivery sheet, auto SFX words from line events and hit cues -> web/dress_data.js'
          + (f' ({rep["skipped"][0]})' if rep['skipped'] else ''))
    return 0


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    a = sys.argv[1:]
    op = lambda k: os.path.abspath(a[a.index(k) + 1]) if k in a else None
    sys.exit(main(os.path.abspath(a[0]), op('--script'), op('--plan'), op('--sheet')))
