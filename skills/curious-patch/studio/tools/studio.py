#!/usr/bin/env python3
"""studio.py : the Curious Patch studio pipeline, one command per step. Plain code, no AI: it runs each step in order
and stops at every gate with the exact reason. The creative steps (cards, scenes, critique) are done by the agents
cp-director, cp-scene-artist and cp-critic, which only ever write JSON.

  python3 studio.py new <slug> --voice <file> --script <script.json> [--words-from <episode>]   create reels/<slug>, align the voice
  python3 studio.py check <episode> [--part]                            gate 1: the plan rules (check_plan.py)
  python3 studio.py board <episode>                                     generate shots.js, one still per shot, gate 2 (check_frames.py)
  python3 studio.py layout <episode>                                    V15 OpenCV layout gate (overlaps, faces, text, tilt) + sheet
  python3 studio.py score <episode>                                     V15 scorecard: the 10 assessments against the competitor
  python3 studio.py render <episode> [--workers 3]                      full render; the deliverable is VOICE ONLY (no music, no SFX)
  python3 studio.py approve <episode>                                   after YOUR yes: register places and frames (no reuse next time)
  python3 studio.py status <episode>                                    where the episode is

Order: new -> [cp-scene-artist + cp-director write studio.json] -> check -> board -> [cp-critic] -> (fix, board again,
max 3 rounds) -> render -> you watch it -> approve.
"""
import json, os, shutil, subprocess, sys
import profile16

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..', '..'))
SK = os.path.join(ROOT, 'skills', 'curious-patch'); E2 = os.path.join(SK, 'engine2'); T = os.path.join(SK, 'studio', 'tools')
PY = os.path.join(ROOT, 'kit', '.venv', 'bin', 'python'); ENV = dict(os.environ, NODE_PATH=os.path.join(ROOT, 'kit', 'node_modules'))


def run(cmd, cwd=ROOT, check=True, env=ENV):
    print('$', ' '.join(cmd) if isinstance(cmd, list) else cmd)
    r = subprocess.run(cmd, cwd=cwd, env=env, shell=isinstance(cmd, str))
    if check and r.returncode: sys.exit(f'STOP: step failed ({r.returncode}). Fix the reason printed above and run the step again.')
    return r.returncode


def ep_path(a): p = os.path.abspath(a if os.path.isdir(a) else os.path.join(ROOT, 'reels', a)); return p
def fmt(ep):
    # 'long' (16:9) or 'short' (9:16): web/episode.js decides (the engine reads it), studio.json "format" seeds it
    js = os.path.join(ep, 'web', 'episode.js')
    if os.path.exists(js):
        import re
        m = re.search(r"format\s*:\s*['\"](short|long)['\"]", open(js).read())
        if m: return m.group(1)
    sp = os.path.join(ep, 'studio.json')
    return json.load(open(sp)).get('format', 'short') if os.path.exists(sp) else 'short'


def new(slug, voice, script):
    ep = os.path.join(ROOT, 'reels', slug); os.makedirs(os.path.join(ep, 'web'), exist_ok=True)
    profile16.initialize(ep)
    if os.path.abspath(script) != os.path.abspath(os.path.join(ep, 'script.json')): shutil.copy(script, os.path.join(ep, 'script.json'))
    if not os.path.exists(os.path.join(ep, 'web', 'episode.js')):
        open(os.path.join(ep, 'web', 'episode.js'), 'w').write("const EPISODE = { format: '" + fmt(ep) + "', look: 'C', captionProtect: false, speakerColors: { pip: '#5CC8FF', mom: '#FF7EB6', dad: '#4CEB7A', mina: '#FFD23F' } };\n")
    for f in ('char_views.js', 'motion_life.js'):
        shutil.copy(os.path.join(E2, 'web', f), os.path.join(ep, 'web', f))
    dd = os.path.join(ep, 'web', 'dress_data.js')
    if not os.path.exists(dd):
        open(dd, 'w').write("window.DRESS = { symbols: [], words: [], auto: { lines: false, cues: false }, energy: { push: 1.7, punch: 1.0, punchMax: .09, minPush: .05, pushMax: 1.16, float: true, wordPunch: 0, hitShake: 0, drift: .012 }, life: { k: 1.6, arms: true }, extremes: [] };\n")
    src = sys.argv[sys.argv.index('--words-from') + 1] if '--words-from' in sys.argv else None
    if src:   # reuse a checked alignment (voice, word timings, lip-sync loudness) of an earlier build of the same recording
        src = ep_path(src); os.makedirs(os.path.join(ep, 'audio'), exist_ok=True)
        for f in ('audio/vo.wav', 'audio/words.json', 'web/words.js', 'web/amp.js'): shutil.copy(os.path.join(src, f), os.path.join(ep, f))
        run(f'MODE=diagnostic STAGE=prepare bash "{E2}/make.sh" "{ep}" keep')
        print(f'NEXT: ask cp-scene-artist and cp-director to write {ep}/studio.json, then: studio.py check {slug}'); 
        return
    run(f'MODE=diagnostic STAGE=align bash "{E2}/make.sh" "{ep}" "{os.path.abspath(voice)}"')
    # raw transcript as a second opinion: alignment drifts of > 0.35 s are reported for a human to check
    run([PY, os.path.join(ROOT, 'kit', 'words.py'), os.path.join(ep, 'audio', 'vo.wav')], check=False)
    a = json.load(open(os.path.join(ep, 'audio', 'words.json'))); bp = os.path.join(ep, 'audio', 'vo.words.json')
    if os.path.exists(bp):
        b = json.load(open(bp)); bad = [(x['w'], x['s'], y['s']) for x, y in zip(a, b) if abs(x['s'] - y['s']) > .35]
        print(f'alignment: {len(a)} words; {len(bad)} drifted > 0.35 s' + (': ' + ', '.join(f'{w} {s:.2f}/{t:.2f}' for w, s, t in bad[:8]) if bad else ''))
    print(f'NEXT: ask cp-scene-artist and cp-director to write {ep}/studio.json, then: studio.py check {slug}')


def board(ep):
    run(['node', os.path.join(T, 'export_palettes.js')])
    run([sys.executable, os.path.join(T, 'check_plan.py'), ep] + (['--part'] if '--part' in sys.argv else []))
    run([sys.executable, os.path.join(T, 'plan_to_web.py'), ep])
    run(f'DRESS=keep MODE=diagnostic STAGE=compile bash "{E2}/make.sh" "{ep}" keep')
    st = os.path.join(ep, 'stills'); shutil.rmtree(st, ignore_errors=True)
    run(['node', os.path.join(E2, 'tools', 'render.js'), 'stills', 'shots'], cwd=ep)
    run([sys.executable, os.path.join(T, 'check_frames.py'), ep], check=False)
    layout(ep)
    run([PY, os.path.join(T, 'scorecard.py'), ep], check=False)
    print(f'NEXT: ask cp-critic to review {ep}/stills against {ep}/studio.json (writes review/critic.json)')


def check(ep, partial=False):
    if not partial:
        profile16.validate(ep)
    if fmt(ep) == 'long':   # V18: long-form thresholds (check_plan / check_v16 are measured on Shorts)
        run([sys.executable, os.path.join(T, 'check_long.py'), ep]); return
    run([sys.executable, os.path.join(T, 'check_plan.py'), ep] + (['--part'] if partial else []))
    if not partial and profile16.version(ep) == 'v16':
        run([sys.executable, os.path.join(T, 'check_v16.py'), ep])


def board16(ep):
    if profile16.version(ep) != 'v16':
        sys.exit('FAIL: board16 requires a V16 plan')
    check(ep)
    rv = os.path.join(ep, 'review', 'v16')
    os.makedirs(rv, exist_ok=True)
    run(['node', os.path.join(T, 'export_palettes.js')])
    run([sys.executable, os.path.join(T, 'plan_to_web.py'), ep])
    run(f'DRESS=keep MODE=diagnostic STAGE=compile bash "{E2}/make.sh" "{ep}" keep')
    st = os.path.join(ep, 'stills'); shutil.rmtree(st, ignore_errors=True)
    run(['node', os.path.join(E2, 'tools', 'render.js'), 'stills', 'shots'], cwd=ep)
    run([sys.executable, os.path.join(T, 'check_frames.py'), ep], check=False)
    layout(ep, check=False)
    run(['node', os.path.join(E2, 'tools', 'trace16.js'), '--out', os.path.join(rv, 'trace.json')], cwd=ep)
    run([PY, os.path.join(T, 'acting_qa.py'), os.path.join(rv, 'trace.json'), '--plan', os.path.join(ep, 'studio.json'), '--out', rv], check=False)
    run([PY, os.path.join(T, 'scorecard.py'), ep], check=False)
    print(f'NEXT: look at {ep}/stills/_snaps.jpg, review/layout_sheet.jpg, review/v16/acting.md; then studio.py frames16 {os.path.basename(ep)}')
def frames16(ep, workers='4'):
    # V16 frame package: every frame as a numbered PNG (no video, no sound), measured like the competitor, plus strips
    if profile16.version(ep) != 'v16':
        sys.exit('FAIL: frames16 requires a V16 plan')
    check(ep)
    from pathlib import Path
    root = Path(ep)
    compiled = root / 'web/shots.js'
    inputs = [root / 'studio.json', *root.glob('scenes/*.json')]
    if not compiled.exists() or any(p.stat().st_mtime_ns > compiled.stat().st_mtime_ns for p in inputs):
        sys.exit('FAIL: missing or stale shots.js. Run ./cp board ' + root.name + ' first.')
    out = os.path.join(ep, 'frames_v16')
    if os.path.exists(out):
        import tempfile
        backup = tempfile.mkdtemp(prefix='previous_frames_', dir=ep)
        shutil.move(out, backup)
        print('Previous frames saved in', backup)
    run(['node', os.path.join(E2, 'tools', 'frames16.js'), out, '--fmt', 'png', '--workers', workers], cwd=ep)
    name = os.path.basename(ep); mdir = os.path.join(ep, 'review', 'v16', 'measure')
    run([PY, os.path.join(T, 'measure.py'), 'V16', out, '--spans', os.path.join(out, 'frames.json'), '--out', mdir])
    run([PY, os.path.join(T, 'shot_strips.py'), 'V16', out, '--spans', os.path.join(out, 'frames.json'), '--out', os.path.join(ep, 'review', 'v16', 'strips')])
    print(f'NEXT: look at {ep}/review/v16/strips, then ./cp render {name}')
def layout(ep, check=True):
    # V15: every shot rendered with each layer hidden; OpenCV marks every element and refuses overlaps (layout_qa.py)
    run(['node', os.path.join(E2, 'tools', 'layout.js')], cwd=ep)
    return run([PY, os.path.join(T, 'layout_qa.py'), ep], check=check)
def render(ep, workers='3'):
    version = profile16.version(ep)
    if version == 'v16':
        check(ep)
    crit = os.path.join(ep, 'review', 'critic.json')
    if os.path.exists(crit):
        fix = [s['card'] for s in json.load(open(crit)).get('shots', []) if s.get('verdict') == 'FIX']
        if fix: print(f'WARNING: the last critic review still has {len(fix)} FIX shots: {", ".join(fix)}')
    # A final V16 render must pass the production lock. Keep legacy preview behavior.
    mode = 'production' if version == 'v16' else 'diagnostic'
    env = dict(ENV, DRESS='keep', MODE=mode, WORKERS=str(workers), STAGE='render',
               QA_SOFT='0', PREP='0', AUDIO_ONLY='0')
    run(['bash', os.path.join(E2, 'make.sh'), ep, 'keep'], env=env)
    name = os.path.basename(ep); af = open(os.path.join(E2, 'tools', 'master_v12.af')).readline().strip()
    vd = subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'format=duration', '-of', 'csv=p=0', 'silent.mp4'], cwd=ep).decode().strip()
    # V15 sound policy: the picture is silent (no music, no SFX, no physical-event sounds). The only audio is the
    # recorded voice, levelled with the V12 master chain. silent.mp4 (picture only) is kept next to it.
    plan = json.load(open(os.path.join(ep, 'studio.json'))) if os.path.exists(os.path.join(ep, 'studio.json')) else {}
    src = 'audio/mix.wav' if plan.get('sound') == 'on' and os.path.exists(os.path.join(ep, 'audio', 'mix.wav')) else 'audio/vo.wav'
    out = f'{name}.{version}.mp4'
    if os.path.exists(os.path.join(ep, src)):
        run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', 'silent.mp4', '-i', src, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', af + ',apad', '-t', vd,
             '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', out], cwd=ep)
    else: shutil.copy(os.path.join(ep, 'silent.mp4'), os.path.join(ep, out))
    print(f'audio: {"voice only" if src.endswith("vo.wav") else "voice + music + SFX (sound: on)"}')
    run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', out, '-vf', 'fps=1/2,scale=270:-1,tile=8x4', '-frames:v', '1', f'{name}.{version}.sheet.jpg'], cwd=ep, check=False)
    run([PY, os.path.join(E2, 'tools', 'gap_report.py'), os.path.join(ep, out), '--format', fmt(ep), '--out', os.path.join(ep, 'review', 'gap')], check=False)
    print(f'NEXT: watch {ep}/{out} (picture only: {ep}/silent.mp4). If you approve it: studio.py approve {name}')


def main():
    a = sys.argv[1:]
    if not a: print(__doc__); return
    cmd = a[0]
    if cmd == 'new':
        slug = a[1]; voice = a[a.index('--voice') + 1] if '--voice' in a else None; script = a[a.index('--script') + 1]; new(slug, voice, script)
    elif cmd == 'check': check(ep_path(a[1]), '--part' in a)
    elif cmd == 'board':
        ep = ep_path(a[1])
        (board16 if profile16.version(ep) == 'v16' else board)(ep)
    elif cmd == 'board16': board16(ep_path(a[1]))
    elif cmd == 'frames16': frames16(ep_path(a[1]), a[a.index('--workers') + 1] if '--workers' in a else '4')
    elif cmd == 'layout': layout(ep_path(a[1]))
    elif cmd == 'score': run([PY, os.path.join(T, 'scorecard.py'), ep_path(a[1])], check=False)
    elif cmd == 'render': render(ep_path(a[1]), a[a.index('--workers') + 1] if '--workers' in a else '3')
    elif cmd == 'approve': run([sys.executable, os.path.join(T, 'check_frames.py'), ep_path(a[1]), '--register'])
    elif cmd == 'status':
        ep = ep_path(a[1]); has = lambda p: os.path.exists(os.path.join(ep, p))
        for label, ok in [('voice aligned', has('audio/words.json')), ('studio.json cards', has('studio.json') and bool(json.load(open(os.path.join(ep, 'studio.json'))).get('cards'))),
                          ('storyboard stills', has('stills/_snaps.jpg')), ('critic review', has('review/critic.json')), ('rendered', has(os.path.basename(ep) + '.' + profile16.version(ep) + '.mp4'))]:
            print(('  [x] ' if ok else '  [ ] ') + label)
    else: print(__doc__)


if __name__ == '__main__':
    main()
