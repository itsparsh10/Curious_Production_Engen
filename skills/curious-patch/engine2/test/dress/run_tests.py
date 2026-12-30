#!/usr/bin/env python3
"""direction_pass.py tests (V12 Phase 2):  python3 run_tests.py <new output dir>
Fixture = CP-S-0001 (script, plan with the dress counter, delivery sheet). Exit 1 on any FAIL."""
import json, os, shutil, subprocess, sys
T = os.path.dirname(os.path.abspath(__file__)); TOOL = os.path.join(os.path.dirname(os.path.dirname(T)), 'tools', 'direction_pass.py')
out = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else sys.exit(__doc__)
if os.path.exists(out): sys.exit(f'{out} exists')
res = []
def case(name, mutate=None, check=None):
    d = os.path.join(out, name); shutil.copytree(os.path.join(T, 'fixture'), d)
    os.makedirs(os.path.join(d, 'voice')); shutil.move(os.path.join(d, 'delivery_sheet.csv'), os.path.join(d, 'voice', 'delivery_sheet.csv'))
    if mutate:
        P = json.load(open(os.path.join(d, 'plan.json'))); mutate(P); json.dump(P, open(os.path.join(d, 'plan.json'), 'w'))
    r = subprocess.run([sys.executable, TOOL, d], capture_output=True, text=True)
    src = open(os.path.join(d, 'web', 'dress_data.js')).read() if r.returncode == 0 else ''
    D = json.loads(src[src.index('=') + 1:].strip().rstrip(';')) if src else None
    ok, why = (False, r.stderr[-300:]) if D is None else check(D)
    res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ') + name + ': ' + why)
def base(D):
    k = [s['kind'] for s in D['symbols']]
    if len(k) < 8: return False, f'{len(k)} symbols'
    if D['symbols'][0] != {'line': 0, 'kind': 'question', 'who': 'pip'}: return False, f'first symbol {D["symbols"][0]}'
    amazed = [s for s in D['symbols'] if s['line'] == 8]
    if not amazed or amazed[0]['kind'] != 'exclaim': return False, f'"amazed, a little scared" -> {amazed}'
    if not D.get('counter') or [s['value'] for s in D['counter']['steps']] != [1, 2, 3, 4]: return False, 'counter steps'
    if D.get('energy', {}).get('push') != 2.0: return False, 'energy default'
    if len(D['words']) != 7: return False, f'{len(D["words"])} sheet words'
    return True, f'{len(k)} symbols ({", ".join(sorted(set(k)))}), counter 1-4, 7 SFX words from the sheet, energy on'
case('fixture', None, base)
case('energy_off', lambda P: P['dress'].update(energy=False), lambda D: ('energy' not in D, 'energy off when the plan says false'))
case('symbols_off', lambda P: P['dress'].update(symbols=False), lambda D: (D['symbols'] == [], 'no symbols when the plan says false'))
case('no_counter', lambda P: P.pop('dress'), lambda D: ('counter' not in D and bool(D.get('energy')), 'no plan dress: no counter, energy default'))
print(f'{sum(res)} of {len(res)} direction_pass tests passed'); sys.exit(0 if all(res) else 1)
