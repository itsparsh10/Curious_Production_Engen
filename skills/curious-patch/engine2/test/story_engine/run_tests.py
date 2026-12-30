#!/usr/bin/env python3
"""story_check.py tests (V12 Phase 5):  python3 run_tests.py <new output dir>
The three stories must pass; each mutation of CP-S-0002 must fail with the named error. Exit 1 on any FAIL."""
import json, os, shutil, subprocess, sys
T = os.path.dirname(os.path.abspath(__file__)); TOOL = os.path.join(os.path.dirname(os.path.dirname(T)), 'tools', 'story_check.py')
out = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else sys.exit(__doc__)
if os.path.exists(out): sys.exit(f'{out} exists')
res = []
def run(d): r = subprocess.run([sys.executable, TOOL, d], capture_output=True, text=True, env={k: v for k, v in os.environ.items() if k != 'MODE'}); return r.returncode, r.stdout
for sid in ('CP-S-0002_sticky-notes', 'CP-S-0003_early-shadow', 'CP-S-0004_nana-pause'):
    c, o = run(os.path.join(T, sid)); ok = c == 0; res.append(ok); print(('PASS ' if ok else 'FAIL ') + f'{sid} passes' + ('' if ok else '\n' + o))
def mutated(name, fn, expect):
    d = os.path.join(out, name); shutil.copytree(os.path.join(T, 'CP-S-0002_sticky-notes'), d)
    P = json.load(open(os.path.join(d, 'plan.json'))); fn(P); json.dump(P, open(os.path.join(d, 'plan.json'), 'w'))
    c, o = run(d); ok = c == 1 and expect in o; res.append(ok)
    print(('PASS ' if ok else 'FAIL ') + f'{name}: ' + (f'refused with "{expect}"' if ok else o[-400:]))
mutated('no_story', lambda P: P.pop('story'), 'plan.story missing')
mutated('late_rule', lambda P: P['story']['rule'].update(line=10), 'story: rule at')
mutated('three_days', lambda P: P['story'].update(days=P['story']['days'][:3]), '3 days')
mutated('repeated_place', lambda P: P['story']['days'][2].update(location=P['story']['days'][1]['location']), 'repeats the previous one')
mutated('short_last_day', lambda P: P['story']['days'][4].update(line=24), 'last day')
mutated('early_midroll', lambda P: P['story']['midroll'].update(line=5), 'mid-roll at')
mutated('no_twist', lambda P: P['story'].pop('twist'), 'twist missing')
mutated('early_cta', lambda P: P['story']['cta'].update(line=15), 'comment CTA at')
mutated('payoff_before_plant', lambda P: P['story']['plants'][0].update(line=24, payoff_line=1), 'before its payoff')
mutated('counter_not_monotone', lambda P: P['dress']['counter']['steps'][2].update(value=0), 'not monotone')
print(f'{sum(res)} of {len(res)} story_check tests passed'); sys.exit(0 if all(res) else 1)
