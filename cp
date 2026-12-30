#!/usr/bin/env python3
"""cp : the Curious Patch V16 runner. One command for every step; it remembers where each episode is
(reels/<slug>/state.json), so any AI agent or person can pick up an episode in a new chat.

  ./cp new <slug> [--idea "one line"] [--script draft.json]   start an episode (brief.md; your draft if you have one)
  ./cp next <slug>                                            what to do now, who does it, and the exact command
  ./cp status <slug>                                          every stage with its state
  ./cp voice <slug> <recording.mp3>                           attach your ElevenLabs voice (after you approve the script)
  ./cp check <slug>                                           plan rules on studio.json
  ./cp board <slug>                                           stills, OpenCV layout gate, scorecard (the scene review)
  ./cp frames <slug>                                          V16 numbered PNGs after the board
  ./cp layout <slug> | ./cp score <slug>                      one gate again
  ./cp render <slug>                                          the final video (voice only; silent.mp4 = picture only)
  ./cp approve <slug> script|scenes|video [--note "..."]      YOUR approvals (gates A, B, C). Only a person runs this.
  ./cp verify-v16                                             verify V16 extensions against their lock
  ./cp roles                                                  the AI roles and the instruction file each one reads

Stages: brief -> research -> script -> [A: you approve the script] -> voice -> scenes -> cards -> check -> board
-> critic -> [B: you approve the scenes] -> render -> [C: you approve the video] -> learn.
"""
import json, os, subprocess, sys, time
ROOT = os.path.dirname(os.path.abspath(__file__))
SK = os.path.join(ROOT, 'skills', 'curious-patch'); STUDIO = os.path.join(SK, 'studio', 'tools', 'studio.py')
sys.path.insert(0, os.path.dirname(STUDIO))
import profile16
ROLES = os.path.join('skills', 'curious-patch', 'studio', 'roles')
ROLE = {   # role -> (instruction file, what it writes)
    'researcher': (f'{ROLES}/researcher.md', 'research.md'),
    'writer': (f'{ROLES}/writer.md', 'hooks.md + script.json'),
    'scene-artist': (f'{ROLES}/scene_artist.md', 'studio.json "scenes"'),
    'director': (f'{ROLES}/director.md', 'studio.json "cards"'),
    'critic': (f'{ROLES}/critic.md', 'review/critic.json'),
}
STAGES = ['brief', 'research', 'script', 'approve_script', 'voice', 'scenes', 'cards', 'check', 'board', 'critic', 'approve_scenes', 'render', 'approve_video', 'learn']

def ep_dir(slug): return os.path.join(ROOT, 'reels', slug)
def state(slug):
    p = os.path.join(ep_dir(slug), 'state.json')
    return json.load(open(p)) if os.path.exists(p) else {'episode': slug, 'stages': {}, 'log': []}
def save(slug, s): os.makedirs(ep_dir(slug), exist_ok=True); json.dump(s, open(os.path.join(ep_dir(slug), 'state.json'), 'w'), indent=1)
def mark(slug, stage, status='done', note=''):
    s = state(slug); s['stages'][stage] = {'status': status, 'time': time.strftime('%Y-%m-%d %H:%M:%S'), 'note': note}
    s['log'].append([time.strftime('%Y-%m-%d %H:%M:%S'), stage, status, note]); save(slug, s)
def has(slug, rel): return os.path.exists(os.path.join(ep_dir(slug), rel))
def plan(slug):
    p = os.path.join(ep_dir(slug), 'studio.json')
    return json.load(open(p)) if os.path.exists(p) else {}
def studio(*a): return subprocess.run([sys.executable, STUDIO, *a], cwd=ROOT).returncode

def detect(slug):
    """the real state of each stage, read from the files (state.json only stores approvals and notes)"""
    s = state(slug)['stages']; P = plan(slug); ok = lambda k: s.get(k, {}).get('status') == 'done'
    v16 = 'v16' in P
    d = {
        'brief': has(slug, 'brief.md'), 'research': has(slug, 'research.md'), 'script': has(slug, 'script.json') and has(slug, 'hooks.md'),
        'approve_script': ok('approve_script'), 'voice': has(slug, 'audio/words.json'), 'scenes': bool(P.get('scenes')), 'cards': bool(P.get('cards')),
        'check': ok('check'), 'board': has(slug, 'review/scorecard.json') and has(slug, 'review/layout.json') and (not v16 or has(slug, 'review/v16/acting.json')), 'critic': has(slug, 'review/critic.json'),
        'approve_scenes': ok('approve_scenes'), 'render': has(slug, f'{slug}.{profile16.version(ep_dir(slug))}.mp4'), 'approve_video': ok('approve_video'), 'learn': ok('learn')}
    return d

def nxt(slug):
    d = detect(slug); E = f'reels/{slug}'
    if not os.path.isdir(ep_dir(slug)): return f'no episode {slug}: ./cp new {slug} --idea "..."'
    steps = {
        'brief': ('you or any agent', f'write {E}/brief.md (idea, audience, length 55 s Short or 3-10 min long, tone, the one question the video answers)'),
        'research': ('AI: researcher', f'read {ROLE["researcher"][0]} and write {E}/research.md'),
        'script': ('AI: writer', f'read {ROLE["writer"][0]}; write {E}/hooks.md (3 hooks, scored) and {E}/script.json'),
        'approve_script': ('YOU', f'read {E}/hooks.md and {E}/script.json. If you like it: ./cp approve {slug} script'),
        'voice': ('YOU', f'record script.json in ElevenLabs, then: ./cp voice {slug} path/to/voice.mp3'),
        'scenes': ('AI: scene-artist', f'read {ROLE["scene-artist"][0]}; write the "scenes" of {E}/studio.json (V15 palettes and parts)'),
        'cards': ('AI: director', f'read {ROLE["director"][0]}; write the "cards" of {E}/studio.json'),
        'check': ('runner', f'./cp check {slug}   (fix every FAIL line, then run it again)'),
        'board': ('runner', f'./cp board {slug}   (stills, OpenCV layout gate, 10-point scorecard)'),
        'critic': ('AI: critic (needs a model that can see images)', f'read {ROLE["critic"][0]}; review {E}/stills and {E}/review/layout_sheet.jpg; write {E}/review/critic.json'),
        'approve_scenes': ('YOU', f'look at {E}/stills/_snaps.jpg, {E}/review/layout_sheet.jpg and {E}/review/scorecard.md. If you like them: ./cp approve {slug} scenes'),
        'render': ('runner', f'./cp render {slug}'),
        'approve_video': ('YOU', f'watch {E}/{slug}.{profile16.version(ep_dir(slug))}.mp4. If you approve it: ./cp approve {slug} video'),
        'learn': ('you + any agent', f'after upload, add retention notes to {E}/lessons.md and run ./cp approve {slug} learn'),
    }
    for st in STAGES:
        if not d[st]:
            who, what = steps[st]; return f'NEXT [{st}]  who: {who}\n  {what}'
    return 'done: every stage is complete'

def main():
    a = sys.argv[1:]
    if not a or a[0] in ('-h', '--help', 'help'): print(__doc__); return
    cmd, slug = a[0], (a[1] if len(a) > 1 else None)
    arg = lambda k: a[a.index(k) + 1] if k in a else None
    if cmd == 'verify-v16':
        profile16.verify_modules()
        return
    if cmd == 'roles':
        for r, (f, w) in ROLE.items(): print(f'  {r:<13} reads {f:<48} writes {w}')
        return
    if not slug: sys.exit('usage: ./cp <command> <slug>')
    E = ep_dir(slug)
    if cmd in ('check', 'board', 'frames', 'render') and state(slug).get('engine') == 'v16' and profile16.version(E) != 'v16':
        sys.exit('FAIL: restore the v16 configuration in studio.json for this V16 episode')
    if cmd == 'new':
        os.makedirs(os.path.join(E, 'web'), exist_ok=True)
        if not has(slug, 'brief.md'): open(os.path.join(E, 'brief.md'), 'w').write(f'# Brief: {slug}\n\nIdea: {arg("--idea") or "(write the idea here)"}\nFormat: Short, 9:16, about 55 s\nAudience: kids 6-12 and their families\nTone: funny, warm, a twist and a payoff\n')
        if arg('--script'): import shutil; shutil.copy(arg('--script'), os.path.join(E, 'draft_script.json'))
        profile16.initialize(E)
        current = state(slug)
        current.setdefault('engine', profile16.version(E))
        save(slug, current)
        print(nxt(slug))
    elif cmd == 'next': print(nxt(slug))
    elif cmd == 'status':
        d = detect(slug)
        if has(slug, 'studio.json'):
            print('Studio profile:', profile16.version(E).upper())
        for st in STAGES: print(('  [x] ' if d[st] else '  [ ] ') + st)
        print(nxt(slug))
    elif cmd == 'approve':
        what = a[2] if len(a) > 2 else ''
        key = {'script': 'approve_script', 'scenes': 'approve_scenes', 'video': 'approve_video', 'learn': 'learn'}.get(what)
        if not key: sys.exit('./cp approve <slug> script|scenes|video|learn')
        if key == 'approve_video' and not detect(slug)['render']: sys.exit('no rendered video yet: ./cp render ' + slug)
        if not sys.stdin.isatty() and '--yes' not in a: sys.exit('approvals are for a person at a terminal (add --yes only if you are that person)')
        mark(slug, key, 'done', arg('--note') or '')
        if key == 'approve_video': studio('approve', slug)
        print(f'approved: {what}'); print(nxt(slug))
    elif cmd == 'voice':
        if not detect(slug)['approve_script']: sys.exit('approve the script first: ./cp approve ' + slug + ' script')
        if len(a) < 3: sys.exit('./cp voice <slug> <recording>')
        rc = studio('new', slug, '--voice', os.path.abspath(a[2]), '--script', os.path.join(E, 'script.json'))
        print(nxt(slug)); sys.exit(rc)
    elif cmd == 'check':
        rc = studio('check', slug); mark(slug, 'check', 'done' if rc == 0 else 'failed'); sys.exit(rc)
    elif cmd == 'frames':
        if not detect(slug)['approve_script']:
            sys.exit('Script approval required before building frames.')
        if not has(slug, 'review/v16/acting.json'):
            sys.exit('Run ./cp board ' + slug + ' first.')
        sys.exit(studio('frames16', slug))
    elif cmd in ('board', 'layout', 'score', 'render'):
        if cmd == 'render' and not detect(slug)['approve_scenes'] and '--force' not in a: sys.exit('approve the scenes first (./cp approve ' + slug + ' scenes) or add --force for a test render')
        rc = studio(cmd, slug)
        if cmd == 'board' and rc:
            mark(slug, 'check', 'failed', 'board incomplete')
        if cmd == 'board' and rc == 0: mark(slug, 'check', 'done', 'board passed the plan check')
        print(nxt(slug)); sys.exit(rc)
    else: print(__doc__)

if __name__ == '__main__':
    main()
