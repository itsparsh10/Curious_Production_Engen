#!/usr/bin/env python3
"""plan_check.py tests (V11 Phase 1):  python3 run_tests.py <new output dir>
The fixture (fixture/) must pass; each mutation must fail with the named error. Exit 1 on any FAIL."""
import copy, json, os, shutil, subprocess, sys

T = os.path.dirname(os.path.realpath(__file__))
CHECK = os.path.join(os.path.dirname(os.path.dirname(T)), 'tools', 'plan_check.py')
results = []


def run(d):
    r = subprocess.run([sys.executable, CHECK, d], capture_output=True, text=True)
    return r.returncode, r.stdout + r.stderr


def case(name, ok, out=''):
    results.append((name, ok))
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '\n     ' + out.strip().replace('\n', '\n     ')[:1200]))


def main():
    out = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else sys.exit(__doc__)
    if os.path.exists(out):
        sys.exit(f'{out} exists')
    base = os.path.join(out, 'fixture')
    shutil.copytree(os.path.join(T, 'fixture'), base)
    rc, o = run(base)
    case('fixture plan passes', rc == 0, o)
    P0 = json.load(open(os.path.join(base, 'plan.json')))

    def mutated(name, fn, expect, script=None):
        d = os.path.join(out, name)
        shutil.copytree(base, d)
        P = copy.deepcopy(P0)
        fn(P)
        json.dump(P, open(os.path.join(d, 'plan.json'), 'w'), indent=1)
        if script:
            S = json.load(open(os.path.join(d, 'script.json')))
            script(S)
            json.dump(S, open(os.path.join(d, 'script.json'), 'w'), indent=1)
        rc, o = run(d)
        case(f'{name}: refused with "{expect}"', rc == 1 and expect in o, o)

    mutated('rewritten_dialogue', lambda P: P['script'][1].update(text='Dinner is ready NOW.'), 'must not rewrite dialogue')
    mutated('script_changed', lambda P: None, 'does not match script.json', script=lambda S: S[2].update(text='Plenty of time.'))
    mutated('unknown_set', lambda P: P['scenes'][1].update(location='spaceship'), 'is not an engine set')
    mutated('missing_consequence', lambda P: P['scenes'][1].pop('consequence'), 'S2: no consequence')
    mutated('unknown_capability', lambda P: P['requirements'][0]['uses'].append('char.moonwalk'), 'unknown capability char.moonwalk')
    mutated('short_too_sparse', lambda P: P['episode'].update(target_s=55), 'a Short needs 130-155')
    mutated('existing_but_missing', lambda P: P['requirements'].append({'id': 'R4', 'event': 'the camera looks straight down on the jar', 'importance': 'major',
            'scene': 'S2', 'resolution': 'existing', 'uses': ['cam.top_down']}), 'is not available')
    mutated('omitted_major_event', lambda P: P['requirements'].append({'id': 'R5', 'event': 'the jar runs away', 'importance': 'major',
            'scene': 'S2', 'resolution': 'blocker', 'needs': 'a creature rig', 'omitted': True}), 'cannot be omitted')
    mutated('move_without_why', lambda P: P['scenes'][1]['beats'][0]['camera'].pop('why'), 'camera move without "why"')
    mutated('unplaced_line', lambda P: P['scenes'][1]['beats'][0].pop('line'), 'script lines not placed in any beat: [2]')
    mutated('unknown_speaker', lambda P: None, 'speaker "grandpa_joe" is not in the cast', script=lambda S: S[0].update(who='grandpa_joe'))
    mutated('asset_not_declared', lambda P: P['requirements'][2].update(asset='cookieMonster'), 'asset cookieMonster is not declared')
    n = sum(1 for _, ok in results if not ok)
    print(f'\n{len(results) - n} of {len(results)} plan_check tests passed')
    json.dump([{'test': a, 'pass': b} for a, b in results], open(os.path.join(out, 'results.json'), 'w'), indent=1)
    sys.exit(1 if n else 0)


if __name__ == '__main__':
    main()
