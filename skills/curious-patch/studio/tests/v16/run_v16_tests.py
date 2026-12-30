#!/usr/bin/env python3
"""run_v16_tests.py [episode] : the V16 regression suite. Run from the project root after studio.py board16 <episode>.

  1 engine unit tests in the episode page (tests/v16/test_v16.js): beats, stability, handoff, listening, level camera,
    hand inserts
  2 the V16 plan gate (check_v16.py) passes
  3 the OpenCV layout gate (review/layout.json) has no FAIL
  4 the acting trace (review/v16/acting.json) meets the V16 floor: no camera roll, face-shot tilt <= 3 deg, no foot
    sliding, listeners look at the subject >= 70 %, bodies frozen on <= 15 % (competitor 15 %), no repeated performance
  5 a V15 plan (reels/ep03_v15) still passes its own plan check (V16 must not change V15 behaviour)
Exit 1 on any failure.
"""
import json, os, subprocess, sys
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..', '..', '..'))
T = os.path.join(ROOT, 'skills', 'curious-patch', 'studio', 'tools')
ep = os.path.join(ROOT, sys.argv[1] if len(sys.argv) > 1 else 'reels/ep03_v16')
env = dict(os.environ, NODE_PATH=os.path.join(ROOT, 'kit', 'node_modules'))
res = []
def check(name, ok, info=''):
    res.append(ok); print(('PASS  ' if ok else 'FAIL  ') + name + (f'  ({info})' if info else ''))
r = subprocess.run(['node', os.path.join(os.path.dirname(__file__), 'test_v16.js'), ep], env=env, capture_output=True, text=True); print(r.stdout.strip())
check('engine unit tests', r.returncode == 0)
r = subprocess.run([sys.executable, os.path.join(T, 'check_v16.py'), ep], capture_output=True, text=True)
check('V16 plan gate', r.returncode == 0, r.stdout.strip().splitlines()[-2] if r.stdout.strip() else '')
L = json.load(open(os.path.join(ep, 'review', 'layout.json')))
check('OpenCV layout: no FAIL', L['fails'] == 0, f"{L['fails']} FAIL, {L['warns']} WARN")
A = json.load(open(os.path.join(ep, 'review', 'v16', 'acting.json')))['summary']
check('no camera roll / keystone', A['camera_tilted_shots'] == 0, A['camera_tilted_shots'])
check('face-shot head tilt <= 3 deg', A['max_close_tilt_deg'] <= 3, f"{A['max_close_tilt_deg']:.2f} deg")
check('no foot sliding', A['foot_slide_frames'] == 0, A['foot_slide_frames'])
check('listeners look at the subject >= 70 %', A['listeners_looking'] >= .7, f"{A['listeners_looking']:.0%}")
check('frozen bodies <= 15 %', A['frozen_body_share'] <= .15, f"{A['frozen_body_share']:.0%}")
check('no repeated performance', A['repeated_performances'] == 0, A['repeated_performances'])
r = subprocess.run([sys.executable, os.path.join(T, 'check_plan.py'), os.path.join(ROOT, 'reels', 'ep03_v15')], capture_output=True, text=True)
check('V15 plan still passes its plan check', 'PLAN PASS' in r.stdout)
print('V16 REGRESSION PASS' if all(res) else f'V16 REGRESSION FAIL ({res.count(False)})'); sys.exit(0 if all(res) else 1)
